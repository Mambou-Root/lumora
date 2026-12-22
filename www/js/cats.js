// Categories de l'utilisateur : masquer, epingler, renommer, colorer, verrouiller, ordonner, creer. Reglage propre a chaque profil.
import { S, save, uid, slim, pr, NV, rev, hashN } from './core.js';
const box = k => { S[k] = S[k] || {}; return S[k][S.pid] || (S[k][S.pid] = {}); };
export const keyOf = (k, it) => k + '|' + it.sid + '|' + it.g;
export const cfg = key => { const x = box('cats')[key]; return x && !x.del ? x : {}; };
export function setCat(key, o) { box('cats')[key] = Object.assign({}, cfg(key), o, { id: key, t: Date.now() }); rev.n++; save(); }
export function resetCats(k, sid) { const b = box('cats'); Object.keys(b).forEach(x => { const p = x.split('|'); if (p[0] === k && (!sid || p[1] === sid)) b[x] = { id: x, t: Date.now(), del: 1 }; }); rev.n++; save(); }
const open = {}; export const unlocked = key => !!open[S.pid + key]; export const unlock = key => { open[S.pid + key] = 1; };
export const COLS = ['#ff4a68', '#ff8a3d', '#f5b942', '#2fc98a', '#22b8c9', '#4a8dff', '#8b5cf6', '#e056b0'];
// Pictogramme devine d'apres le nom ; l'utilisateur peut le changer.
const G = [['ball', /sport|foot|ligue|bein|nba|ufc|match|racing|tennis|rmc/i], ['news', /info|news|actu|24/i], ['kid', /kids|enfant|jeunesse|cartoon|anim|disney|junior/i], ['note', /music|musique|radio|clip|mtv/i], ['film', /cin[eé]|film|movie|action|com[eé]die|drame|horreur|thriller|science|vod/i], ['mask', /s[eé]rie|show|divert|novela|turk/i], ['leaf', /doc|d[eé]couv|nature|discovery|voyage/i], ['globe', /afri|congo|world|inter|arab|monde|pays|[eé]tran/i], ['lock', /adult|xxx|18\+/i]];
export const ICONS = ['tv', 'ball', 'news', 'kid', 'note', 'film', 'mask', 'leaf', 'globe', 'star', 'home'];
export const iconOf = (name, c) => (c && c.icon) || (G.filter(g => g[1].test(name))[0] || ['tv'])[0];
export const colorOf = (key, c) => (c && c.color) || COLS[hashN(clean(key.split('|').slice(2).join('|'))) % COLS.length];
/** Trie : epinglees, ordre choisi, puis ordre du fournisseur. */
export function order(L) { return L.map((x, i) => [x, i]).sort((a, b) => (b[0].c.pin ? 1 : 0) - (a[0].c.pin ? 1 : 0) || (a[0].c.ord == null ? 1e6 + a[1] : a[0].c.ord) - (b[0].c.ord == null ? 1e6 + b[1] : b[0].c.ord)).map(x => x[0]); }
/** Nom sans prefixe de pays : "FR | Sport" devient "Sport", le pays passe en petit dessous. */
export const clean = n => { const p = prefix(n); if (!p) return n; const r = n.replace(/^\s*[\[(|]?\s*[A-Z]{2,4}\s*[\])|:\-–•┃]+\s*/, '').trim(); return r || n; };
/** Prefixe de langue ou de pays : "FR| Sport", "[EN] News", "AR - Films". */
export function prefix(n) { const m = /^\s*[\[(|]?\s*([A-Z]{2,4})\s*[\])|:\-–•┃]/.exec(n); return m ? m[1] : ''; }
// ---- categories creees par l'utilisateur
export const mine = k => Object.keys(box('mycats')).map(x => box('mycats')[x]).filter(x => !x.del && x.k === k);
export const allMine = () => Object.keys(box('mycats')).map(x => box('mycats')[x]).filter(x => !x.del);
export function saveMine(o) { const id = o.id || uid(); box('mycats')[id] = Object.assign({ items: [] }, o, { id, t: Date.now() }); rev.n++; save(); return box('mycats')[id]; }
export function dropMine(id) { box('mycats')[id] = { id, t: Date.now(), del: 1 }; rev.n++; save(); }
export function toggleIn(m, it) { const has = m.items.some(x => x.id === it.id); saveMine(Object.assign({}, m, { items: has ? m.items.filter(x => x.id !== it.id) : m.items.concat(slim(it)) })); return !has; }
