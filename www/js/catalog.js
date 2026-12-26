// Catalogue commun : rassemble les sources, le guide TV et la recherche.
import { S, alive, net, norm, now, pr, ADULT, save, enc, json, why, NV, toast } from './core.js';
import { adapter, KEEP } from './sources.js';
import { cfg, keyOf, unlocked, order, clean, prefix } from './cats.js';

export const C = { by: {}, state: {}, live: [], movies: [], series: [], loading: false, ver: 0, _g: {}, _ix: null };
export const G = { p: {}, names: {}, state: {} };
let subs = [];
export const onChange = f => subs.push(f);
const fire = () => { C.ver++; subs = subs.filter(f => { try { return f() !== false; } catch (e) { console.error(e); return true; } }); };
const kidOk = it => { const p = pr(); return (p.kid || (p.age && p.age < 18)) ? !ADULT.test(it.g + ' ' + it.n) : true; };

export function rebuild() {
  const o = { live: [], movies: [], series: [] };
  alive(S.sources).sort((a, b) => (a.at || 0) - (b.at || 0)).forEach(s => { const d = C.by[s.id]; if (d) for (const k in o) { const memo = {}; for (const it of d[k]) { const g = it.g; if (memo[g] === undefined) { const c = cfg(keyOf(k, it)); memo[g] = !c.hide && (!c.lock || unlocked(keyOf(k, it))); } if (memo[g] && kidOk(it)) o[k].push(it); } } });
  Object.assign(C, o); C._g = {}; C._ix = null; fire();
}
export async function loadSource(s, fresh) {
  // Copie deja enregistree : simple ouverture, sans connexion. « wait » = vraie synchronisation (premiere fois ou cercle).
  C.state[s.id] = { s: fresh || !syncedAt(s.id) ? 'wait' : 'open' }; fire();
  try {
    const d = await adapter(s).load(s, fresh);
    if (S.sources[s.id] && S.sources[s.id].del) return;
    C.by[s.id] = d; const n = d.live.length + d.movies.length + d.series.length; if (fresh || !NV.get('sync_' + s.id)) NV.set('sync_' + s.id, String(Date.now()));
    C.state[s.id] = n || d.helper ? { s: 'ok', helper: d.helper, live: d.live.length, movies: d.movies.length, series: d.series.length, exp: d.meta && d.meta.exp } : { s: 'err', m: 'Aucune chaîne ni vidéo trouvée' };
  } catch (e) { C.state[s.id] = { s: e.state || 'err', m: e.message }; }
  rebuild(); if (C.by[s.id]) loadEpg(s, fresh);
}
/** Date de la derniere synchronisation d'une source (0 = jamais). */
export const syncedAt = id => +NV.get('sync_' + id) || 0;
/** Synchronisation demandee par l'utilisateur (cercle sur la tuile de la source). */
export async function resync(s) { if (/wait|open/.test((C.state[s.id] || {}).s)) return; await loadSource(s, true); const x = C.state[s.id] || {}; toast(x.s === 'ok' ? s.name + ' : à jour' : s.name + ' : ' + (x.m || 'échec de la synchronisation')); }
export async function loadAll(fresh) {
  C.loading = true; const L = alive(S.sources);
  for (const id in C.by) if (!L.some(s => s.id === id)) delete C.by[id];
  await Promise.all(L.map(s => loadSource(s, fresh))); C.loading = false; rebuild();
}
export async function loadEpg(s, fresh) {
  const u = C.by[s.id].epg; if (!u) return; G.state[s.id] = 'wait';
  const t = Math.floor(now());
  try {
    const r = await net(u, { path: 'epg', cache: fresh ? 0.001 : KEEP, keep: s.id, extra: 'f=' + (t - 6 * 3600) + '&t=' + (t + 36 * 3600) });
    if (r.status !== 200) throw new Error(why(r));
    const d = JSON.parse(r.text); G.p[s.id] = d.p; const m = G.names[s.id] = {};
    for (const id in d.c) d.c[id].forEach(n => m[norm(n)] = id);
    G.state[s.id] = 'ok'; fire();
  } catch (e) { G.state[s.id] = 'err'; }
}
const strip = n => norm(n).replace(/\b(fhd|uhd|hd|sd|lq|low|4k|1080p?|720p?|480p?|360p?|hevc|h265|raw|fr|vip)\b/g, '').replace(/\s+/g, ' ').trim();
/** Association automatique : identifiant exact, puis nom de la chaine. */
export function epgId(it) {
  if (it._e !== undefined && it._ev === C.ver) return it._e;
  const p = G.p[it.sid], n = G.names[it.sid]; let r = null;
  if (p) r = it.epg && p[it.epg] ? it.epg : n[norm(it.en || it.n)] || n[norm(it.n)] || n[strip(it.n)] || null;
  it._e = r; it._ev = C.ver; return r;
}
export function programs(it) { if (it._pg) return it._pg; const id = epgId(it); return id ? G.p[it.sid][id] : []; }
export function onAir(it, t) { t = t || now(); const p = programs(it); for (let i = 0; i < p.length; i++) if (p[i][0] <= t && p[i][1] > t) return { cur: p[i], next: p[i + 1] }; return { cur: null, next: p.filter(x => x[0] > t)[0] }; }
export async function past(it) {
  const id = epgId(it), s = S.sources[it.sid]; if (!id) return [];
  const t = Math.floor(now()), r = await net(C.by[it.sid].epg, { path: 'epg', cache: KEEP, keep: it.sid, extra: 'f=' + (t - (it.cu || 7) * 86400) + '&t=' + t + '&ch=' + enc(id) });
  if (r.status !== 200) return []; return (JSON.parse(r.text).p[id] || []).filter(p => p[1] <= t).reverse();
}
/** Categories visibles, dans l'ordre de l'utilisateur : [nom, elements, {key, c, sid}]. all : toutes, meme masquees ou verrouillees. */
export function groups(k, all) {
  const id = k + (all ? '*' : ''); if (C._g[id]) return C._g[id]; const m = new Map(), out = [], names = {};
  alive(S.sources).sort((a, b) => (a.at || 0) - (b.at || 0)).forEach(s => { const d = C.by[s.id]; if (!d) return; for (const it of d[k]) { if (!kidOk(it)) continue; const key = keyOf(k, it); let g = m.get(key); if (!g) { const c = cfg(key); g = { key, c, sid: s.id, raw: it.g, items: [] }; m.set(key, g); out.push(g); } g.items.push(it); } });
  let L = order(out); if (!all) L = L.filter(g => !g.c.hide); L.forEach(g => { g.pre = g.c.name ? '' : prefix(g.raw); g.name = g.c.name || clean(g.raw); names[g.name] = (names[g.name] || 0) + 1; });
  return C._g[id] = L.map(g => [names[g.name] > 1 ? g.name + ' • ' + (g.pre || (S.sources[g.sid] || {}).name || '') : g.name, g.c.lock && !unlocked(g.key) && !all ? [] : g.items, g]);
}
const VAR = n => /\b(4k|uhd|2160)/i.test(n) ? 5 : /\b(fhd|1080)/i.test(n) ? 4 : /\b(hd|720)/i.test(n) ? 3 : /\b(sd|480|576)/i.test(n) ? 1 : /\b(lq|low|360|mobile|3g)\b/i.test(n) ? 0 : 2;
/** Autres versions de la meme chaine (HD, SD...), de la plus lourde a la plus legere. */
export function variants(it) { const b = strip(it.n), all = (C.by[it.sid] || { live: [] }).live; return all.filter(x => strip(x.n) === b).sort((x, y) => VAR(y.n) - VAR(x.n)); }
export const lighter = it => { const v = VAR(it.n), L = variants(it).filter(x => VAR(x.n) < v); return L[0] || null; };
export function search(q, max) {
  const w = norm(q).split(' ').filter(Boolean), r = { live: [], movies: [], series: [] }; if (!w.length) return r;
  if (!C._ix) { C._ix = {}; for (const k in r) C._ix[k] = C[k].map(i => norm(i.n)); }
  for (const k in r) { const ix = C._ix[k], a = []; for (let i = 0; i < ix.length && a.length < (max || 60) * 4; i++) if (w.every(x => ix[i].indexOf(x) >= 0)) a.push([ix[i].indexOf(w[0]), C[k][i]]); r[k] = a.sort((x, y) => x[0] - y[0]).slice(0, max || 60).map(x => x[1]); }
  return r;
}
export const srcOf = it => S.sources[it.sid];
export async function resolve(it) {
  if (it.k === 'site' || it.k === 'link' || it.k === 'file') return { url: it.u };
  const s = srcOf(it); if (!s || s.del) throw new Error('La source de ce titre a été supprimée');
  const d = C.by[it.sid]; return adapter(s).resolve(s, it, d && d.meta);
}
export async function replayUrl(it, p) { const s = srcOf(it), d = C.by[it.sid]; return adapter(s).replay(s, it, p, d && d.meta); }
const full = it => { const d = C.by[it.sid]; return (d && d.series.filter(x => x.id === it.id)[0]) || it; };
export async function seasons(it) { const s = srcOf(it), f = full(it); if (!s || s.del) throw new Error('La source de cette série a été supprimée'); return adapter(s).seasons(s, f); }
export async function details(it) {
  let d = {}; const s = srcOf(it);
  if (it.k === 'movie' && s && !s.del) try { d = await adapter(s).info(s, it); } catch (e) { }
  for (const k of ['plot', 'cast', 'dir', 'genre', 'y', 'bg', 'r']) if (!d[k] && it[k]) d[k] = it[k];
  if (S.set.tmdb && (!d.plot || !d.bg || !d.cast)) try { const m = await tmdb(it); for (const k in m) if (!d[k]) d[k] = m[k]; } catch (e) { }
  return d;
}
/** Fiches enrichies, uniquement si l'utilisateur a saisi sa propre cle TMDB. */
async function tmdb(it) {
  const k = S.set.tmdb, v4 = k.length > 40, o = { cache: 720, headers: v4 ? { Authorization: 'Bearer ' + k } : null }, a = v4 ? '' : '&api_key=' + enc(k), t = it.k === 'movie' ? 'movie' : 'tv';
  const n = it.n.replace(/\(\d{4}\)|\[[^\]]*\]|^\w{2,3}\s*[-|:]\s*|\b(4K|UHD|FHD|HD|VF|VOSTFR|MULTI)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const q = await json('https://api.themoviedb.org/3/search/' + t + '?language=fr-FR&query=' + enc(n) + (it.y ? (t === 'movie' ? '&year=' : '&first_air_date_year=') + it.y : '') + a, o), f = q.results && q.results[0]; if (!f) return {};
  const d = await json('https://api.themoviedb.org/3/' + t + '/' + f.id + '?language=fr-FR&append_to_response=credits,videos' + a, o), I = 'https://image.tmdb.org/t/p/';
  const tr = ((d.videos && d.videos.results) || []).filter(v => v.site === 'YouTube' && v.type === 'Trailer')[0];
  return { plot: d.overview, bg: d.backdrop_path && I + 'w1280' + d.backdrop_path, p: d.poster_path && I + 'w342' + d.poster_path, genre: (d.genres || []).map(g => g.name).slice(0, 3).join(', '), cast: ((d.credits && d.credits.cast) || []).slice(0, 5).map(c => c.name).join(', '), dir: ((d.credits && d.credits.crew) || []).filter(c => c.job === 'Director').map(c => c.name).join(', '), len: (d.runtime || 0) * 60, r: d.vote_average, y: String(d.release_date || d.first_air_date || '').slice(0, 4), tr: tr && tr.key };
}
