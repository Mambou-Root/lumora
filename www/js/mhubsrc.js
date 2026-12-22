// Extensions mHub (Addon Protocol v2 et v1), lues avec la bibliotheque officielle MIT copiee dans js/mhub/.
import { NV, xhr, enc, S, alive, put, now, host } from './core.js';
import { createClient } from './mhub/index.js';
import { createMhubAdapter } from './mhub/v1.js';

/** fetch minimal au-dessus du coeur natif : pas de CORS, en-tetes libres. */
async function nfetch(url, o) {
  o = o || {}; const h = {}; if (o.headers) for (const k in o.headers) if (o.headers[k] != null) h[k] = String(o.headers[k]);
  let q = (NV.base || 'https://lumora.local') + '/net?u=' + enc(String(url)) + '&c=0&h=' + enc(JSON.stringify(h)); if (o.body != null) q += '&b=' + enc(o.body);
  const t = await xhr('GET', q), i = t.indexOf('\n'), r = JSON.parse(i < 0 ? t : t.slice(0, i)), text = i < 0 ? '' : t.slice(i + 1); if (!r.status) throw new TypeError(r.error || 'network');
  const hd = Object.assign({ 'content-type': r.type }, r.h || {});
  return { ok: r.status >= 200 && r.status < 300, status: r.status, url: r.url, headers: { get: k => { const v = hd[k.toLowerCase()]; return v == null ? null : v; }, forEach: f => Object.keys(hd).forEach(k => f(hd[k], k)) }, text: async () => text, json: async () => JSON.parse(text), arrayBuffer: async () => { const u = new Uint8Array(text.length); for (let j = 0; j < text.length; j++) u[j] = text.charCodeAt(j) & 255; return u.buffer; } };
}
const adapterV1 = createMhubAdapter({ fetch: nfetch, getLocale: () => 'fr' });
const cfgOf = id => alive(S.sources).filter(s => s.type === 'mhub' && s.aid === id)[0];
export const mh = createClient({ fetch: nfetch, adapter: adapterV1, language: 'fr', getConfig: id => { const s = cfgOf(id); return s && s.cfg; }, setConfig: (id, v) => { const s = cfgOf(id); if (s) put(S.sources, s.id, Object.assign({}, s, { cfg: v })); } });
const say = e => e && (e.code === 'IDENTITY_REQUIRED' || e.message === 'IDENTITY_REQUIRED') ? 'Cette extension exige un compte de l’app mHub officielle' : e && (e.code === 'CONFIG_REQUIRED' || e.message === 'CONFIG_REQUIRED') ? 'Cette extension demande un réglage (clé ou compte)' : e && /Failed|network|Connect|Unknown|Timeout/i.test(e.message) ? 'L’extension ne répond pas' : (e && e.message) || 'Extension illisible';
/** Que trouve-t-on a cette adresse ? null, une extension, ou une liste d'extensions. */
export async function look(u) {
  u = u.trim().replace(/\/(mhub-addon|mediahubmx|mediaurl)\.json(\?.*)?$/i, '').replace(/\/+$/, ''); let d; try { d = await mh.detect(u); } catch (e) { throw new Error(say(e)); }
  if (!d) return null; if (d.kind === 'addon') return { addon: { url: d.baseUrl, name: d.manifest.name, ic: d.manifest.icon || '', aid: d.manifest.id, fields: (d.manifest.config && d.manifest.config.fields) || [] } };
  const E = ((d.repository && d.repository.addons) || []); return { name: (d.repository && d.repository.name) || host(u), list: d.addons.map((a, i) => ({ url: a.url, on: a.enabled, name: (E[i] && E[i].name) || a.url.split('/').filter(Boolean).pop(), ic: (E[i] && E[i].icon) || '', desc: (E[i] && E[i].description) || '' })) };
}
const im = i => i || {}, first = a => Array.isArray(a) ? a[0] : a;
const names = a => (Array.isArray(a) ? a : a ? [a] : []).map(x => typeof x === 'string' ? x : x && x.name).filter(Boolean).slice(0, 5).join(', ');
const T = d => Math.floor(Date.parse(d) / 1000) || 0;
function conv(s, e, cat) {
  const I = im(e.images), g = cat ? cat.name : 'mHub', r = e.ratings ? e.ratings.imdb || e.ratings.tmdb || e.ratings[Object.keys(e.ratings)[0]] : 0, k = e.type === 'live' ? 'live' : e.type === 'series' ? 'series' : 'movie';
  const it = { k, id: s.id + ':' + e.type + ':' + e.id, sid: s.id, n: e.name || '?', p: I.poster || I.thumbnail || I.logo || first(I.backdrops) || '', g, mt: e.type, mi: e.id, ids: e.ids || {}, y: e.year ? String(e.year) : '', r: r > 10 ? r / 10 : r || 0, plot: e.description || '', genre: (e.genres || []).slice(0, 3).join(', ') };
  if (I.backdrops && I.backdrops[0]) it.bg = I.backdrops[0]; if (e.sources && e.sources.length) it.so = e.sources.slice(0, 12); if (e.url) it.so = [{ url: e.url, headers: e.headers }].concat(it.so || []);
  if (k === 'live') { it.p = I.logo || it.p; it.num = 0; it.epg = ''; if (e.epg) it._pg = e.epg.map(x => [T(x.start), T(x.end || x.stop), x.title || x.name || '', x.description || '']).filter(x => x[0] && x[1]); } return it;
}
const inst = {};
async function ready(s) { if (inst[s.id]) return mh.getAddon(inst[s.id]); const L = await mh.collect(s.url); if (!L.length) throw new Error('Aucune extension à cette adresse'); mh.install(L); const m = L.filter(x => x.baseUrl === s.url)[0] || L[0]; inst[s.id] = m.manifest.id; return m.manifest; }
/** Rubriques rangees par type, trois pages au plus par rubrique : la suite vient avec la recherche. */
export const mhub = {
  async load(s) {
    try {
      delete inst[s.id]; const m = await ready(s), o = { live: [], movies: [], series: [], epg: '', cats: m.catalogs || [], aid: m.id }, seen = {}; if (m.id !== s.aid) put(S.sources, s.id, Object.assign({}, S.sources[s.id], { aid: m.id })); let err = null, ok = 0;
      if (!(m.catalogs || []).length) { o.helper = true; return o; } // extension qui fournit seulement des liens ou des sous-titres
      for (const c of m.catalogs.filter(c => /^(video|series|live|audio)$/.test(c.type)).slice(0, 16)) try { let cur; for (let p = 0; p < 3; p++) { const r = await mh.catalog(m.id, c.type, c.id, cur ? { cursor: cur } : {}); ok++; ((r && r.items) || []).forEach(e => { if (!e || !e.id || e.type === 'page' || e.type === 'image') return; const it = conv(s, e, c); if (seen[it.id]) return; seen[it.id] = 1; if (it.k === 'live') it.num = o.live.length + 1; o[it.k === 'live' ? 'live' : it.k === 'series' ? 'series' : 'movies'].push(it); }); cur = r && r.nextCursor; if (!cur) break; } } catch (e) { err = err || e; }
      if (!ok && err) throw err; return o;
    } catch (e) { const x = new Error(say(e)); if (/réglage/.test(x.message)) { x.state = 'cfg'; } throw x; }
  },
  async full(s, it) { const m = await ready(s); let d = null; if (m.resources.indexOf('item') >= 0) try { d = await mh.itemById(m.id, it.mt, it.mi); } catch (e) { } if (!d && Object.keys(it.ids || {}).length) try { d = await mh.item({ type: it.mt, ids: it.ids }, { prefer: m.id }); } catch (e) { } return d; },
  async info(s, it) { const d = await this.full(s, it); if (!d) return {}; it._full = d; if (d.ids) it.ids = Object.assign({}, d.ids, it.ids); if (d.sources && d.sources.length) it.so = d.sources; const I = im(d.images), v = d.videos && d.videos.filter(x => /youtu/.test(x.url))[0], y = v && /(?:v=|youtu\.be\/|embed\/)([\w-]{11})/.exec(v.url); return { plot: d.description, cast: names(d.cast), dir: names(d.director), genre: (d.genres || []).slice(0, 3).join(', '), y: d.year ? String(d.year) : '', len: d.runtime || 0, bg: first(I.backdrops), tr: y && y[1] }; },
  async seasons(s, it) {
    const d = await this.full(s, it) || {}, o = {}, m = await ready(s), add = (e, sn) => { if (e.episode == null && sn == null) return; const se = e.season != null ? e.season : sn || 1; (o[se] = o[se] || []).push(Object.assign(conv(s, e), { k: 'episode', se, ep: e.episode || (o[se].length + 1), show: it.n, shid: it.id, len: e.runtime || 0, p: im(e.images).thumbnail || im(e.images).poster || it.p, sids: it.ids })); };
    (d.children || []).forEach(e => add(e)); for (const c of (d.catalogs || [])) { if (c.season == null && !(c.items || []).some(e => e.episode != null)) continue; let L = c.items || [], cur = c.nextCursor; if (!L.length || cur) for (let p = 0; p < 6; p++) { try { const r = await mh.catalog(m.id, c.type, c.id, cur ? { cursor: cur } : {}); L = L.concat(r.items || []); cur = r.nextCursor; } catch (e) { break; } if (!cur) break; } L.forEach(e => add(e, c.season)); }
    for (const k in o) { const q = {}; o[k] = o[k].filter(e => q[e.id] ? 0 : q[e.id] = 1).sort((a, b) => a.ep - b.ep); } return o;
  },
  async resolve(s, it) {
    await ready(s); await Promise.all(alive(S.sources).filter(x => x.type === 'mhub' && x.id !== s.id).map(x => ready(x).catch(() => 0))); if (!it.so && it.k !== 'episode') await this.info(s, it); let ids = it.ids || {}; if (it.k === 'episode' && it.sids) { ids = Object.assign({}, ids); for (const k in it.sids) if (!ids[k]) ids[k] = it.sids[k] + ':' + it.se + ':' + it.ep; }
    const L = await mh.sources({ type: it.mt, ids, sources: it.so || [] }).catch(() => it.so || []), out = []; let web = null;
    for (const x of L) { if (!x || !x.url) continue; if (x.kind === 'website') { web = web || x.url; continue; } if (mh.canResolve(x.url)) { const r = await mh.resolve(x.url); if (r && r.url) { out.push({ url: r.url, headers: r.headers, name: x.name || r.name || host(x.url), subs: r.subtitles }); if (out.length) break; } else web = web || x.url; } else if (/\.(m3u8|mpd|mp4|mkv|webm|ts|mov|m4v|mp3|aac)(\?|$)/i.test(x.url) || x.headers || it.k === 'live') { out.push({ url: x.url, headers: x.headers, name: x.name }); break; } else { out.push({ url: x.url, name: x.name, maybe: 1 }); web = web || x.url; break; } }
    if (out.length) return Object.assign(out[0], { web, all: L.length }); if (web) return { web }; throw new Error('Aucun lien de lecture fourni par cette extension');
  },
  replay() { throw new Error('Replay indisponible'); }
};
/** Recherche dans les extensions qui l'acceptent. */
export async function mhSearch(q) {
  const out = []; await Promise.all(alive(S.sources).filter(s => s.type === 'mhub').map(async s => { try { const m = await ready(s); for (const c of (m.catalogs || []).filter(c => c.features && c.features.search).slice(0, 4)) { const r = await mh.catalog(m.id, c.type, c.id, { search: q }); ((r && r.items) || []).slice(0, 30).forEach(e => { if (e && e.id && e.type !== 'page') out.push(conv(s, e, c)); }); } } catch (e) { } })); const z = {}; return out.filter(x => z[x.id] ? 0 : z[x.id] = 1);
}
