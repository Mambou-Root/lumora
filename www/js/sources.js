// Lecture des sources de l'utilisateur : M3U, Xtream Codes, portail Stalker/Ministra. Aucune source n'est fournie.
import { mhub } from './mhubsrc.js';
import { net, json, why, norm, enc, hashN, now, NV, host, pad } from './core.js';

export function parseM3U(text, sid) {
  const out = { live: [], movies: [], series: [], epg: '' }, shows = {}, seen = {};
  let cur = null, hd = {}, grp = '', i = 0;
  const L = text.length;
  while (i < L) {
    let j = text.indexOf('\n', i); if (j < 0) j = L;
    const s = text.slice(i, j).trim(); i = j + 1; if (!s) continue;
    if (s.charCodeAt(0) === 0xFEFF || s.startsWith('#EXTM3U')) { const m = /(?:x-tvg-url|url-tvg)="([^"]+)"/i.exec(s); if (m) out.epg = m[1].split(',')[0].trim(); if (s.indexOf('#EXTM3U') >= 0) continue; }
    if (s.startsWith('#EXTINF')) {
      const a = {}, re = /([\w-]+)="([^"]*)"/g; let m, last = 0;
      while ((m = re.exec(s))) { a[m[1].toLowerCase()] = m[2]; last = re.lastIndex; }
      const c = s.indexOf(',', last); cur = { a, n: (c < 0 ? a['tvg-name'] || '' : s.slice(c + 1)).trim() };
    } else if (s.startsWith('#EXTGRP:')) grp = s.slice(8).trim();
    else if (s.startsWith('#EXTVLCOPT:')) { const m = /^#EXTVLCOPT:http-(user-agent|referrer)=(.*)$/i.exec(s); if (m) hd[/user/i.test(m[1]) ? 'User-Agent' : 'Referer'] = m[2]; }
    else if (s[0] === '#') continue;
    else if (/^(https?|rtmp|rtsp):/i.test(s)) {
      const a = cur ? cur.a : {}, n = (cur && cur.n) || decodeURIComponent(s.split('/').pop().split('?')[0]) || 'Sans titre';
      const path = s.split('?')[0], ext = (/\.(\w{2,5})$/.exec(path) || [])[1] || '', g = a['group-title'] || grp || 'Sans groupe';
      let key = hashN(s).toString(36) + hashN(n).toString(36); if (seen[key]) key += '_' + (++seen[key]); else seen[key] = 1;
      const it = { k: 'live', id: sid + ':' + key, sid, n, p: a['tvg-logo'] || '', g, u: s, x: ext.toLowerCase() };
      if (hd['User-Agent'] || hd.Referer) it.hd = hd;
      const vod = /^(mp4|mkv|avi|mov|webm|m4v|flv|wmv)$/i.test(ext) || /\/(movie|series)\//.test(path), ep = /^(.*?)[\s._-]*S(\d{1,2})[\s._-]*E(\d{1,3})\b[\s._:-]*(.*)$/i.exec(n);
      if (vod && ep && ep[1].trim()) {
        const sn = ep[1].trim(), k = norm(sn); let sh = shows[k];
        if (!sh) { sh = shows[k] = { k: 'series', id: sid + ':s' + hashN(k).toString(36), sid, n: sn, p: it.p, g, _ep: {} }; out.series.push(sh); }
        const se = +ep[2]; (sh._ep[se] = sh._ep[se] || []).push(Object.assign(it, { k: 'episode', se, ep: +ep[3], n: ep[4] || 'Épisode ' + +ep[3], show: sn, shid: sh.id }));
      } else if (vod) { it.k = 'movie'; const y = /\((\d{4})\)|\b((?:19|20)\d{2})$/.exec(n); if (y) it.y = y[1] || y[2]; out.movies.push(it); }
      else {
        it.num = +a['tvg-chno'] || out.live.length + 1; it.epg = (a['tvg-id'] || '').toLowerCase(); if (a['tvg-name']) it.en = a['tvg-name'];
        const cu = a.catchup || a['catchup-type']; if (cu) { it.cu = +(a['catchup-days'] || a['tvg-rec'] || 7) || 7; it.cut = cu; it.cus = a['catchup-source'] || ''; } else if (+a['tvg-rec'] > 0) { it.cu = +a['tvg-rec']; it.cut = 'shift'; it.cus = ''; }
        out.live.push(it);
      }
      cur = null; hd = {};
    }
  }
  for (const s of out.series) for (const k in s._ep) s._ep[k].sort((a, b) => a.ep - b.ep);
  return out;
}

/** Duree de vie de la copie d'une source : illimitee. La source ne se resynchronise que sur demande (cercle sur sa tuile). */
export const KEEP = 1e6;
const m3u = {
  async load(s, fresh) {
    let t;
    if (s.file) { t = NV.get('m3u_' + s.id); if (!t) throw new Error('Fichier à réimporter sur cet appareil'); }
    else { const r = await net(s.url, { cache: fresh ? 0.001 : KEEP, keep: s.id }); if (r.status !== 200) throw new Error(why(r)); t = r.text; }
    if (!/#EXT(M3U|INF)/.test(t.slice(0, 5000)) && !/^https?:/m.test(t.slice(0, 5000))) throw new Error('Ce lien ne contient pas de playlist M3U');
    const o = parseM3U(t, s.id); o.epg = s.epg || o.epg; return o;
  },
  async resolve(s, it) { return { url: it.u, headers: it.hd }; },
  async info(s, it) { return {}; },
  async seasons(s, it) { return it._ep || {}; },
  replay(s, it, p) {
    const len = Math.round(p[1] - p[0]), at = Math.floor(p[0]), utc = String(at), d = new Date(at * 1000);
    let src = it.cus || '';
    if (it.cut === 'append' || (src && !/^https?:/.test(src))) src = it.u + src;
    if (!src) src = /xc|xtream/.test(it.cut) ? it.u : it.u + (it.u.indexOf('?') < 0 ? '?' : '&') + 'utc={utc}&lutc={lutc}';
    return { url: src.replace(/\$?\{(utc|start|timestamp)\}/g, utc).replace(/\$?\{(lutc|now)\}/g, Math.floor(now())).replace(/\$?\{(duration)\}/g, len).replace(/\$?\{(utcend|end)\}/g, at + len)
      .replace(/\{Y\}/g, d.getUTCFullYear()).replace(/\{m\}/g, pad(d.getUTCMonth() + 1)).replace(/\{d\}/g, pad(d.getUTCDate())).replace(/\{H\}/g, pad(d.getUTCHours())).replace(/\{M\}/g, pad(d.getUTCMinutes())).replace(/\{S\}/g, pad(d.getUTCSeconds())), headers: it.hd };
  }
};

const xb = s => s.url.replace(/\/+$/, '');
const xapi = (s, a, c, f, k) => json(xb(s) + '/player_api.php?username=' + enc(s.user) + '&password=' + enc(s.pass) + (a ? '&action=' + a : ''), { cache: f ? 0.001 : c, keep: k ? s.id : 0 });
const arr = x => Array.isArray(x) ? x : x && typeof x === 'object' ? Object.keys(x).map(k => x[k]) : [];
const xtream = {
  async load(s, f) {
    const u = await xapi(s, '', KEEP, f, 1);
    if (!u.user_info || +u.user_info.auth === 0) throw new Error('Identifiants refusés par le serveur');
    const ui = u.user_info, si = u.server_info || {};
    if (ui.status && !/active|trial/i.test(ui.status)) { const e = new Error('Compte ' + ({ Expired: 'expiré', Banned: 'bloqué', Disabled: 'désactivé' }[ui.status] || ui.status)); e.state = 'expired'; throw e; }
    const fm = ui.allowed_output_formats || ['m3u8', 'ts'], off = si.time_now && si.timestamp_now ? Math.round((Date.parse(si.time_now.replace(' ', 'T') + 'Z') / 1000 - si.timestamp_now) / 900) * 900 : 0;
    const x = { fmt: fm.indexOf('m3u8') >= 0 ? 'm3u8' : 'ts', off, exp: +ui.exp_date || 0, max: +ui.max_connections || 1 };
    const part = (a) => xapi(s, a, KEEP, f, 1).catch(() => []);
    const [lc, l, vc, v, sc, se] = await Promise.all(['get_live_categories', 'get_live_streams', 'get_vod_categories', 'get_vod_streams', 'get_series_categories', 'get_series'].map(part));
    const cat = c => { const m = {}; arr(c).forEach(e => m[e.category_id] = e.category_name); return m; }, LC = cat(lc), VC = cat(vc), SC = cat(sc);
    return {
      meta: x, epg: s.epg || xb(s) + '/xmltv.php?username=' + enc(s.user) + '&password=' + enc(s.pass),
      live: arr(l).map((e, i) => ({ k: 'live', id: s.id + ':l' + e.stream_id, sid: s.id, xid: e.stream_id, n: e.name || '?', p: e.stream_icon || '', g: LC[e.category_id] || 'Autres', num: +e.num || i + 1, epg: (e.epg_channel_id || '').toLowerCase(), cu: +e.tv_archive ? +e.tv_archive_duration || 7 : 0 })),
      movies: arr(v).map(e => ({ k: 'movie', id: s.id + ':m' + e.stream_id, sid: s.id, xid: e.stream_id, n: e.name || '?', p: e.stream_icon || '', g: VC[e.category_id] || 'Autres', x: e.container_extension || 'mp4', r: +e.rating || 0, ad: +e.added || 0, y: e.year || (/\((\d{4})\)/.exec(e.name) || [])[1] })),
      series: arr(se).map(e => ({ k: 'series', id: s.id + ':s' + e.series_id, sid: s.id, xid: e.series_id, n: e.name || '?', p: e.cover || '', g: SC[e.category_id] || 'Autres', r: +e.rating || 0, ad: +e.last_modified || 0, plot: e.plot, cast: e.cast, dir: e.director, genre: e.genre, y: (e.releaseDate || e.release_date || '').slice(0, 4), bg: arr(e.backdrop_path)[0] }))
    };
  },
  async resolve(s, it, meta, alt) {
    const p = enc(s.user) + '/' + enc(s.pass) + '/' + it.xid, b = xb(s);
    if (it.k === 'live') { const f = (meta && meta.fmt) || 'm3u8'; return { url: b + '/live/' + p + '.' + f, alt: b + '/live/' + p + '.' + (f === 'ts' ? 'm3u8' : 'ts') }; }
    return { url: b + (it.k === 'movie' ? '/movie/' : '/series/') + p + '.' + (it.x || 'mp4') };
  },
  async info(s, it) {
    const d = await xapi(s, 'get_vod_info&vod_id=' + it.xid, 48, 0, 1), i = (d && d.info) || {};
    return { plot: i.plot || i.description, cast: i.cast || i.actors, dir: i.director, genre: i.genre, y: (i.releasedate || i.release_date || '').slice(0, 4), len: +i.duration_secs || 0, r: +i.rating || 0, bg: arr(i.backdrop_path)[0], tr: i.youtube_trailer, age: i.mpaa_rating || i.age,
      v: i.video && i.video.height ? (i.video.height >= 2000 ? '4K' : i.video.height >= 1000 ? 'HD 1080p' : i.video.height + 'p') : '', a: i.audio && i.audio.channels ? (i.audio.channels >= 6 ? 'Audio 5.1' : 'Stéréo') : '' };
  },
  async seasons(s, it) {
    const d = await xapi(s, 'get_series_info&series_id=' + it.xid, 6, 0, 1), o = {}, e = d.episodes || {};
    it._info = d.info; 
    Object.keys(e).forEach(k => { arr(e[k]).forEach(x => { const se = +x.season || +k || 1; (o[se] = o[se] || []).push({ k: 'episode', id: s.id + ':e' + x.id, sid: s.id, xid: x.id, x: x.container_extension || 'mp4', se, ep: +x.episode_num || 0, n: String(x.title || 'Épisode ' + x.episode_num).replace(/^.*?S\d+\s?E\d+\s*[-:.]*\s*/i, '') || 'Épisode ' + x.episode_num, show: it.n, shid: it.id, p: (x.info && x.info.movie_image) || it.p, len: +(x.info && x.info.duration_secs) || 0, plot: x.info && x.info.plot }); }); });
    return o;
  },
  replay(s, it, p, meta) {
    const d = new Date((p[0] + ((meta && meta.off) || 0)) * 1000), st = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + ':' + pad(d.getUTCHours()) + '-' + pad(d.getUTCMinutes());
    const b = xb(s) + '/timeshift/' + enc(s.user) + '/' + enc(s.pass) + '/' + Math.ceil((p[1] - p[0]) / 60) + '/' + st + '/' + it.xid, f = (meta && meta.fmt) || 'm3u8';
    return { url: b + '.' + f, alt: b + '.' + (f === 'ts' ? 'm3u8' : 'ts') };
  }
};

// Portail Stalker / Ministra : l'adresse MAC est celle que le fournisseur a enregistree pour l'utilisateur.
const tok = {};
async function st(s, q, cache) {
  const go = async (base, t) => net(base + '?' + q + '&JsHttpRequest=1-xml', { cache: cache || 0, headers: Object.assign({ 'User-Agent': 'Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 250 Safari/533.3', 'X-User-Agent': 'Model: MAG250; Link: WiFi', Cookie: 'mac=' + enc(s.mac) + '; stb_lang=fr; timezone=Europe/Paris' }, t ? { Authorization: 'Bearer ' + t } : {}) });
  const js = r => { try { return JSON.parse(r.text).js; } catch (e) { return undefined; } };
  if (!tok[s.id]) {
    const b = s.url.replace(/\/c\/?$/, '').replace(/\/+$/, ''), tries = /\.php$/.test(b) ? [b] : [b + '/portal.php', b + '/server/load.php', b + '/stalker_portal/server/load.php'];
    let err = 'Portail introuvable à cette adresse';
    for (const u of tries) {
      const r = await net(u + '?type=stb&action=handshake&token=&JsHttpRequest=1-xml', { headers: { Cookie: 'mac=' + enc(s.mac) + '; stb_lang=fr; timezone=Europe/Paris', 'X-User-Agent': 'Model: MAG250; Link: WiFi' } }), j = js(r);
      if (j && j.token) { tok[s.id] = { u, t: j.token }; break; } else if (!r.status) err = why(r);
    }
    if (!tok[s.id]) throw new Error(err);
    const prof = js(await net(tok[s.id].u + '?type=stb&action=get_profile&JsHttpRequest=1-xml', { headers: { Cookie: 'mac=' + enc(s.mac) + '; stb_lang=fr; timezone=Europe/Paris', Authorization: 'Bearer ' + tok[s.id].t } }));
    if (prof && +prof.status === 1 && prof.block_msg) { delete tok[s.id]; const e = new Error('Appareil non autorisé par le portail'); e.state = 'expired'; throw e; }
  }
  const t = tok[s.id], j = js(await go(t.u, t.t));
  if (j === undefined) { delete tok[s.id]; throw new Error('Le portail a refusé la demande'); }
  return j;
}
const spage = async (s, type, cat, sid, pages) => { let out = []; for (let p = 1; p <= pages; p++) { const d = await st(s, 'type=' + type + '&action=get_ordered_list&category=' + enc(cat) + (sid ? '&movie_id=' + enc(sid) : '') + '&sortby=added&p=' + p, sid ? 0 : 12); const a = arr(d && d.data); out = out.concat(a); if (!a.length || out.length >= +d.total_items) break; } return out; };
const stalker = {
  async load(s, f) {
    const kk = 'stk_' + s.id; if (!f) { const old = NV.get(kk); if (old) try { return JSON.parse(old); } catch (e) { } }
    delete tok[s.id];
    const g = {}; arr(await st(s, 'type=itv&action=get_genres')).forEach(x => g[x.id] = x.title);
    const ch = arr((await st(s, 'type=itv&action=get_all_channels')).data), b = tok[s.id].u.replace(/\/[^/]*$/, '');
    const pic = x => !x ? '' : /^https?:/.test(x) ? x : new URL(x[0] === '/' ? x : '/stalker_portal/misc/logos/320/' + x, tok[s.id].u).href;
    const o = { live: ch.map((e, i) => ({ k: 'live', id: s.id + ':l' + e.id, sid: s.id, xid: e.id, cmd: e.cmd, n: e.name || '?', p: pic(e.logo), g: g[e.tv_genre_id] || 'Autres', num: +e.number || i + 1, epg: (e.xmltv_id || '').toLowerCase(), cu: +e.enable_tv_archive ? Math.max(1, Math.round((+e.tv_archive_duration || 168) / 24)) : 0 })), movies: [], series: [], epg: s.epg || '' };
    for (const [type, k, key] of [['vod', 'movie', 'movies'], ['series', 'series', 'series']]) try {
      const cats = arr(await st(s, 'type=' + type + '&action=get_categories')).filter(c => c.id !== '*').slice(0, 12);
      for (const c of cats) (await spage(s, type, c.id, '', 2)).forEach(e => o[key].push({ k, id: s.id + ':' + k[0] + e.id, sid: s.id, xid: e.id, cmd: e.cmd, n: e.name || '?', p: pic(e.screenshot_uri), g: c.title, plot: e.description, cast: e.actors, dir: e.director, genre: e.genres_str, y: String(e.year || '').slice(0, 4), r: +e.rating_imdb || 0 }));
    } catch (e) { /* portail sans VOD */ }
    try { NV.set(kk, JSON.stringify(o)); } catch (e) { } return o;
  },
  async link(s, type, cmd, ex) { const j = await st(s, 'type=' + type + '&action=create_link&cmd=' + enc(cmd) + (ex || '')); const u = String((j && j.cmd) || '').replace(/^\w+\s+(?=https?:)/, ''); if (!/^https?:/.test(u)) throw new Error('Le portail n’a pas donné de flux'); return { url: u }; },
  async resolve(s, it) { return this.link(s, it.k === 'live' ? 'itv' : 'vod', it.cmd, it.k === 'episode' ? '&series=' + it.ep : ''); },
  async info() { return {}; },
  async seasons(s, it) {
    const o = {}; (await spage(s, 'series', '*', it.xid, 5)).forEach((e, i) => { const se = +(/(\d+)/.exec(e.name) || [])[1] || i + 1; o[se] = arr(e.series).map(n => ({ k: 'episode', id: it.id + ':' + se + 'x' + n, sid: s.id, cmd: e.cmd, se, ep: +n, n: 'Épisode ' + n, show: it.n, shid: it.id, p: it.p })); }); return o;
  },
  async replay(s, it, p) {
    const d = new Date(p[0] * 1000), day = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    let hit; for (let n = 0; n < 12 && !hit; n++) { const j = await st(s, 'type=epg&action=get_simple_data_table&ch_id=' + it.xid + '&date=' + day + '&p=' + n), a = arr(j && j.data); if (!a.length) break; hit = a.filter(x => Math.abs(+x.start_timestamp - p[0]) < 120)[0]; }
    if (!hit) throw new Error('Replay indisponible pour ce programme'); return this.link(s, 'tv_archive', 'auto /media/' + hit.id + '.mpg');
  }
};
export const KIND = { mhub: ['Extension mHub', mhub], m3u: ['Playlist M3U', m3u], xtream: ['Xtream Codes', xtream], stalker: ['Portail Stalker', stalker], link: ['Lien direct', { async load(s) { const v = /\.(mp4|mkv|webm|avi|mov)(\?|$)/i.test(s.url), it = { k: v ? 'movie' : 'live', id: s.id + ':1', sid: s.id, n: s.name || host(s.url), g: 'Liens directs', u: s.url, p: '', num: 900, epg: '', x: (/\.(\w{2,5})(?:\?|$)/.exec(s.url) || [])[1] || '' }; return { live: v ? [] : [it], movies: v ? [it] : [], series: [], epg: '' }; }, resolve: m3u.resolve, info: m3u.info, seasons: m3u.seasons }] };
export const adapter = s => KIND[s.type][1];
/** Un lien M3U fourni par un panneau Xtream est traite comme un compte complet (replay, fiches, series). */
export function guess(url) {
  const m = /^(https?:\/\/[^/]+)\/get\.php\?(.*)$/i.exec(url.trim());
  if (m) { const q = new URLSearchParams(m[2]); if (q.get('username') && q.get('password')) return { type: 'xtream', url: m[1], user: q.get('username'), pass: q.get('password') }; }
  return null;
}
