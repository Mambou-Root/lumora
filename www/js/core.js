// Outils de base : DOM, pont natif, etat enregistre.
export const NV = window.LumoraNative || window.LumoraDev;
export const INFO = JSON.parse(NV.info());
export const TV = INFO.tv;
export const VERSION = '1.1.3';
document.documentElement.className = TV ? 'tv' : 'phone';
/* TV : la taille du texte suit l'ecran (96 x 54 unites), en largeur ET en hauteur. Certaines TV « smart » gardent une barre
   systeme ou n'ont pas un format 16/9 exact : sans la hauteur, le bas des ecrans sortait de l'image. Le clavier a l'ecran
   reduit la hauteur pendant la saisie : on garde alors la taille d'avant. */
if (TV) { let H0 = 0; const fit = () => { const a = document.activeElement, typing = a && a.tagName === 'INPUT'; let hh = window.innerHeight; if (typing && H0) hh = Math.max(hh, H0); else H0 = hh; document.documentElement.style.fontSize = Math.min(window.innerWidth / 96, hh / 54) + 'px'; document.documentElement.classList.toggle('kb', typing && window.innerHeight < H0 * 0.85); }; fit(); window.addEventListener('resize', fit); document.addEventListener('focusin', () => setTimeout(fit, 300)); document.addEventListener('focusout', () => setTimeout(fit, 300)); }

export function h(tag, p, ...kids) {
  const m = tag.split('.'), e = document.createElement(m[0] || 'div');
  if (m.length > 1) e.className = m.slice(1).join(' ');
  if (p) for (const k in p) {
    const v = p[k]; if (v == null || v === false) continue;
    if (k === 'on') { e._ok = v; e.tabIndex = -1; e.setAttribute('data-f', ''); }
    else if (k === 'hold') e._hold = v;
    else if (k === 'focus') e._focus = v;
    else if (k === 'cls') e.className += ' ' + v;
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'key') e._id = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  add(e, kids); return e;
}
function add(e, k) { for (const c of k) { if (c == null || c === false) continue; if (Array.isArray(c)) add(e, c); else e.appendChild(typeof c === 'object' ? c : document.createTextNode(c)); } }
const P = {
  ball: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4.200 4 2.900-1.500 4.700h-5L8 9.100zM4.200 11l2 1.400-.8 2.500-1 .1a8 8 0 0 1-.2-4zm15.600 0a8 8 0 0 1-.2 4l-1-.1-.8-2.500zM9.500 16h5l.8 2.400-1 1.200a8 8 0 0 1-4.600 0l-1-1.200z',
  news: 'M3 4h15v14a1.500 1.500 0 0 0 3 0V8h1.500v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm3 3v5h5V7zm7 0v1.800h3V7zm0 3.200V12h3v-1.800zM6 14v1.800h10V14zm0 3v1.500h10V17z',
  kid: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.500 8a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zm7 0a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zM6.500 13.500h11a5.600 5.600 0 0 1-11 0z',
  note: 'M20 3v13.500a3.500 3.500 0 1 1-2.200-3.200V7.600l-8 1.900v9a3.500 3.500 0 1 1-2.200-3.200V6z', film: 'M3 4h18v16H3zm2 2v2.500h2.500V6zm0 4.700v2.600h2.500v-2.600zm0 4.800V18h2.500v-2.500zM16.500 6v2.500H19V6zm0 4.700v2.600H19v-2.600zm0 4.800V18H19v-2.500z',
  mask: 'M3 4c6 2 12 2 18 0v8c0 5-4 8.500-9 9.500C7 20.500 3 17 3 12zm4 5.500c0 1.500 3.500 1.500 3.500 0-1-1-2.500-1-3.500 0zm6.500 0c0 1.500 3.500 1.500 3.500 0-1-1-2.500-1-3.500 0zM8 14c1.500 4 6.500 4 8 0z', leaf: 'M20.500 3.500C10 3 4 7.500 4 14c0 1.500.4 2.700 1 3.700L3 20l1.500 1.500 2.200-2.200c1.200.7 2.500 1.100 4 1.100 7 0 10-7 9.800-16.900zM7.500 16.500C9 12.500 12 9.500 16 8c-3 2.500-5.500 5.200-7 9z',
  eye: 'M12 5C6 5 2.500 9.500 1.500 12c1 2.500 4.500 7 10.500 7s9.500-4.500 10.500-7C21.500 9.500 18 5 12 5zm0 2.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zm0 2.200a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z', pin: 'M8 2h8v2l-1.300 1v5.500L18 14v2h-5v6h-2v-6H6v-2l3.300-3.500V5L8 4z', clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1.100 5v4.600l3.700 2.200-1.100 1.900-4.800-2.900V7z', tune: 'M3 6h9.200a3 3 0 0 1 5.600 0H21v2h-3.200a3 3 0 0 1-5.600 0H3zm0 10h3.200a3 3 0 0 1 5.600 0H21v2h-9.200a3 3 0 0 1-5.600 0H3z', up: 'm12 6 8 8-1.800 1.800L12 9.600l-6.200 6.200L4 14z', down: 'm12 18-8-8 1.800-1.800 6.200 6.200 6.200-6.200L20 10z', sort: 'M4 5h12v2H4zm0 6h9v2H4zm0 6h6v2H4zM18 9h2v7h2.500L19 20l-3.500-4H18z',
  home: 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z', search: 'M10 3a7 7 0 1 0 4.3 12.5l5.1 5.1 1.6-1.6-5.1-5.1A7 7 0 0 0 10 3zm0 2.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6z',
  edit: 'M4 17.2V20h2.8l8.3-8.3-2.8-2.8zM19.7 7a1 1 0 0 0 0-1.4l-1.3-1.3a1 1 0 0 0-1.4 0l-1.1 1.1 2.8 2.8z',
  sync: 'M12 4V1L8 5l4 4V6c3.3 0 6 2.7 6 6 0 1-.3 2-.7 2.8l1.5 1.5C19.5 15 20 13.6 20 12c0-4.4-3.6-8-8-8zm0 14c-3.3 0-6-2.7-6-6 0-1 .3-2 .7-2.8L5.2 7.7C4.5 9 4 10.4 4 12c0 4.4 3.6 8 8 8v3l4-4-4-4v3z',
  mail: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2.6V17h16V7.6l-8 5.2zM5.4 7l6.6 4.3L18.6 7z', user: 'M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 10.5c4.4 0 8 2.2 8 5V21H4v-2.5c0-2.8 3.6-5 8-5z',
  tv: 'M3 5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm5 15h8v1.6H8z', list: 'M6 3h12v18l-6-4.5L6 21z', sites: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  dl: 'M10.8 3h2.4v9h4L12 17.5 6.800 12h4zM4 19h16v2H4z', gear: 'M10 2h4l.6 2.700 1.700.7 2.400-1.500 2.800 2.800-1.500 2.400.7 1.700 2.700.6v4l-2.700.6-.7 1.700 1.500 2.400-2.800 2.800-2.400-1.500-1.700.7L14 24h-4l-.6-2.700-1.700-.7-2.400 1.500-2.800-2.800 1.500-2.400-.7-1.700L.6 14.600v-4l2.700-.6.7-1.700-1.500-2.400 2.800-2.800 2.400 1.500 1.700-.7zM12 8.500a3.800 3.800 0 1 0 0 7.600 3.800 3.800 0 0 0 0-7.600z',
  prev: 'M5 5h2.600v14H5zM20 5v14L9 12z', next: 'M16.400 5H19v14h-2.600zM4 5l11 7-11 7z',
  play: 'M7 4v16l13-8z', pause: 'M6 4h4.500v16H6zM13.500 4H18v16h-4.500z', back: 'M15.500 4 7.500 12l8 8 1.700-1.700L10.900 12l6.300-6.300z', plus: 'M10.700 4h2.600v6.700H20v2.600h-6.700V20h-2.600v-6.700H4v-2.600h6.700z',
  check: 'm9.500 18.500-6-6 1.900-1.900 4.100 4.100 9.100-9.100 1.900 1.900z', phone: 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm1 3v12h8V5zm4 13.300a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3h1.500v11h-13V10zm2.200 0h5.600V7a2.800 2.800 0 0 0-5.600 0z', more: 'M5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  star: 'm12 3 2.700 5.900 6.300.7-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7z', globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.900 9h-3a15 15 0 0 0-1.300-5.500A8 8 0 0 1 18.900 11zM12 4.200c.8 1 1.700 3.300 1.900 6.800h-3.800c.2-3.500 1.100-5.800 1.900-6.800zM9.400 5.500A15 15 0 0 0 8.100 11h-3a8 8 0 0 1 4.300-5.500zM5.100 13h3c.1 2.200.6 4.100 1.300 5.500A8 8 0 0 1 5.100 13zM12 19.800c-.8-1-1.700-3.300-1.900-6.800h3.800c-.2 3.500-1.100 5.800-1.900 6.800zm2.600-1.300c.7-1.400 1.200-3.300 1.300-5.500h3a8 8 0 0 1-4.300 5.500z'
};
export function icon(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); p.setAttribute('d', P[n] || P.play); s.appendChild(p); return s;
}
export const $ = (s, r) => (r || document).querySelector(s);
export const now = () => Date.now() / 1000;
export const pad = n => (n < 10 ? '0' : '') + n;
export const hm = t => { const d = new Date(t * 1000); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export function dur(s) { s = Math.max(0, Math.floor(s || 0)); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }
export function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
export function hashN(s) { let x = 7; s = String(s); for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
export const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const enc = encodeURIComponent;
const GR = [['#3a1f5c', '#b0185a'], ['#0f3d4a', '#22a08e'], ['#2a2a6a', '#5b52e0'], ['#7a3a10', '#e0a030'], ['#4a1524', '#e03a58'], ['#0a2a4a', '#2080d0'], ['#4a2a10', '#e08a18'], ['#103a24', '#28b060'], ['#2a1a4a', '#8a4ab0']];
/** Affiche de remplacement : paysage degrade, comme sur la maquette. */
export function art(name) {
  const g = GR[hashN(name) % GR.length], id = 'g' + hashN(name);
  const e = h('div.art'); e.style.background = 'linear-gradient(135deg,' + g[0] + ',' + g[1] + ')';
  e.appendChild(h('div.sun')); e.appendChild(h('div.mt')); return e;
}
export function img(src, name, cls) {
  const b = h('div.pic', { cls: cls || '' }, art(name));
  if (src && /^(https?:|data:image|file:)/.test(src)) {
    const i = new Image(); i.loading = 'lazy'; i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.alt = '';
    i.onload = () => { b.classList.add('ok'); }; i.onerror = () => i.remove(); i.src = src; b.appendChild(i);
  }
  return b;
}
let tt;
export function toast(m) { let t = $('#toast'); t.textContent = m; t.className = 'show'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 3200); }
window.toast = toast;

// ---- rappels natifs
const cbs = {};
window.L_cb = (id, v) => { const f = cbs[id]; delete cbs[id]; if (f) f(v); };
export function call(name, ...a) { return new Promise(r => { const id = uid(); cbs[id] = r; NV[name](id, ...a); }); }

export const xhr = (m, u, b, ms) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open(m, u); if (ms) x.timeout = ms; x.onload = () => ok(x.responseText); x.onerror = x.ontimeout = () => no(new Error('network')); x.send(b || null); });
/** Requete via le coeur natif. o : {headers, cache (heures), path, extra, keep (id de source : copie permanente)} */
export async function net(url, o) {
  o = o || {};
  let q = (NV.base || 'https://lumora.local') + '/' + (o.path || 'net') + '?u=' + enc(url) + '&c=' + (o.cache || 0);
  if (o.headers) q += '&h=' + enc(JSON.stringify(o.headers));
  if (o.keep) q += '&k=' + enc(o.keep);
  if (o.extra) q += '&' + o.extra;
  const t = await xhr('GET', q), i = t.indexOf('\n'), r = JSON.parse(i < 0 ? t : t.slice(0, i));
  r.text = i < 0 ? '' : t.slice(i + 1); return r;
}
export async function json(url, o) {
  const r = await net(url, o);
  if (r.status !== 200) throw new Error(why(r));
  try { return JSON.parse(r.text); } catch (e) { throw new Error('Réponse illisible du serveur'); }
}
export function why(r) {
  if (r.status === 401 || r.status === 403) return 'Accès refusé (' + r.status + ') : vérifie tes identifiants';
  if (r.status === 404) return 'Adresse introuvable (404)';
  if (r.status) return 'Le serveur répond ' + r.status;
  return /UnknownHost/.test(r.error || '') ? 'Serveur introuvable : vérifie l’adresse et la connexion' : /Timeout/.test(r.error || '') ? 'Le serveur ne répond pas' : 'Connexion impossible';
}

// ---- etat : chaque element porte sa date (t) pour la synchronisation TV / telephone
export const S = { profiles: {}, sources: {}, sites: {}, prog: {}, list: {}, fav: {}, cats: {}, mycats: {}, set: {}, paired: {}, tvs: {}, dls: {}, pid: null };
const DEF = { maj: true, marge: 0, pvw: 'auto', pvs: true, ads: true, link: 'auto', bw: 0, sort: 'std', log: false, allow: [], extra: [], quality: 'auto', buffer: 'normal', engine: 'auto', tmdb: '', big: false, top10: true, subSize: 1, lang: 'fr', sub: '', serve: TV, beau: true, dns: false, preview: true };
try { const o = JSON.parse(NV.get('state') || '{}'); for (const k in o) S[k] = o[k]; } catch (e) { }
S.set = Object.assign({}, DEF, S.set);
let sv;
export function flush() { clearTimeout(sv); sv = 0; if (!NV.set('state', JSON.stringify(S))) toast('Enregistrement impossible : mémoire pleine ?'); }
export function save() { if (!sv) sv = setTimeout(flush, 400); }
export const rev = { n: 0 };
export const alive = m => Object.keys(m || {}).map(k => m[k]).filter(x => !x.del);
export function put(m, id, v) { m[id] = Object.assign({}, v, { id, t: Date.now() }); rev.n++; save(); return m[id]; }
export function drop(m, id) { m[id] = { id, t: Date.now(), del: 1 }; rev.n++; save(); }
export const pr = () => S.profiles[S.pid] || {};
const box = k => S[k][S.pid] || (S[k][S.pid] = {});
export const progOf = id => { const x = box('prog')[id]; return x && !x.del ? x : null; };
export const resume = () => alive(box('prog')).filter(x => x.dur && x.pos > 20 && x.pos < x.dur * 0.95).sort((a, b) => b.t - a.t);
export const recentLive = () => alive(box('prog')).filter(x => x.item && x.item.k === 'live').sort((a, b) => b.t - a.t);
export const setProg = (it, pos, d) => put(box('prog'), it.id, { item: slim(it), pos: Math.floor(pos), dur: Math.floor(d || 0) });
export const delProg = id => drop(box('prog'), id);
export const inList = id => { const x = box('list')[id]; return !!x && !x.del; };
export const myList = () => alive(box('list')).sort((a, b) => b.t - a.t).map(x => x.item);
export const isFav = id => { const x = box('fav')[id]; return !!x && !x.del; };
export const favs = () => alive(box('fav')).sort((a, b) => a.t - b.t).map(x => x.item);
export const slim = it => { const o = {}; for (const k in it) if (k[0] !== '_') o[k] = it[k]; return o; };
export function toggleList(it) { const on = inList(it.id); on ? drop(box('list'), it.id) : put(box('list'), it.id, { item: slim(it) }); toast(on ? 'Retiré de Ma liste' : 'Ajouté à Ma liste'); return !on; }
export function toggleFav(it) { const on = isFav(it.id); on ? drop(box('fav'), it.id) : put(box('fav'), it.id, { item: slim(it) }); toast(on ? 'Retiré des favoris' : 'Ajouté aux favoris'); return !on; }

/** Anneau de progression autour d'un logo : meme trait que l'Orbite. */
export function ring(p, color) { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', '0 0 44 44'); s.setAttribute('class', 'rng'); [['#2b3248', 125.7], [color || '#ff3b5c', 125.7 * Math.max(0, Math.min(1, p || 0))]].forEach(a => { const c = document.createElementNS(N, 'circle'); c.setAttribute('cx', 22); c.setAttribute('cy', 22); c.setAttribute('r', 20); c.setAttribute('fill', 'none'); c.setAttribute('stroke', a[0]); c.setAttribute('stroke-width', 2.6); c.setAttribute('stroke-dasharray', a[1] + ' 126'); c.setAttribute('transform', 'rotate(-90 22 22)'); s.appendChild(c); }); return s; }
/** Connexion faible : choix de l'utilisateur, ou debit mesure pendant les lectures precedentes. */
export const weak = () => { const n = navigator.connection || {}; return S.set.link === 'faible' || (S.set.link === 'auto' && ((S.set.bw > 0 && S.set.bw < 1.8e6) || n.saveData === true || /2g|3g/.test(n.effectiveType || ''))); };
export const mbs = b => b >= 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' Mb/s' : Math.round(b / 1000) + ' kb/s';
/** Fusion : la version la plus recente de chaque element gagne. */
export function merge(a, b, depth) {
  for (const k in b) {
    if (k === '__proto__' || !b[k] || typeof b[k] !== 'object') continue;
    if (depth) { a[k] = a[k] || {}; merge(a[k], b[k], depth - 1); }
    else if (!a[k] || (b[k].t || 0) > (a[k].t || 0)) a[k] = b[k];
  }
}
export const syncOut = () => ({ profiles: S.profiles, sources: S.sources, sites: S.sites, prog: S.prog, list: S.list, fav: S.fav, cats: S.cats, mycats: S.mycats });
export function syncIn(o) { ['profiles', 'sources', 'sites'].forEach(k => merge(S[k], o[k] || {}, 0)); ['prog', 'list', 'fav', 'cats', 'mycats'].forEach(k => merge(S[k], o[k] || {}, 1)); rev.n++; save(); }
export const ADULT = /\b(xxx|adult[es]?|18\s?\+|\+\s?18|porn|erotic|erotique)\b/i;
export const pinOk = (p, code) => p.pin === NV.sha(p.id + ':' + code);
export const pushFilter = () => NV.filterSet(S.set.ads, S.set.log, JSON.stringify(S.set.allow), JSON.stringify(S.set.extra));

/** TV qui rognent les bords de l'image (overscan) : l'ecran entier est reduit et centre, avec une marge de securite. */
export function applyMarge() { if (!TV) return; const m = +(S.set && S.set.marge) || 0, b = document.body; if (!b) return; const v = m ? 'scale(' + (1 - 2 * m / 100) + ')' : ''; b.style.webkitTransform = v; b.style.transform = v; b.style.webkitTransformOrigin = b.style.transformOrigin = '50% 50%'; }
