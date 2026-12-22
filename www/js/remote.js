// Telecommande : cote TV (appairage, commandes) et cote telephone. Tout reste sur le reseau local.
import { xhr, h, $, NV, TV, INFO, S, save, uid, toast, call, syncIn, syncOut, alive, drop, icon, wait } from './core.js';
import { open, back, modal, menu, prompt1, top, focus } from './nav.js';

// ---------- cote TV
const CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let code = '', codeT = 0, bad = 0;
export function newCode() { const r = new Uint32Array(6); crypto.getRandomValues(r); code = [].map.call(r, x => CH[x % CH.length]).join(''); codeT = Date.now(); bad = 0; return code; }
export const codeOk = () => code && Date.now() - codeT < 5 * 60000;
export const H = { url: null, search: null, paired: null, synced: null, cursor: null, status: () => ({}) };
window.onApi = async (id, body, ip) => { let r; try { r = await api(JSON.parse(body), ip); } catch (e) { r = { error: 'Demande invalide' }; } NV.reply(id, JSON.stringify(r)); };
async function api(q, ip) {
  if (q.a === 'pair') {
    if (!codeOk()) return { error: 'Code expiré : affiche un nouveau code sur la TV' };
    if (String(q.code || '').toUpperCase().replace(/\s/g, '') !== code) { if (++bad >= 5) { newCode(); if (H.paired) H.paired(null); return { error: 'Trop d’essais : un nouveau code est affiché sur la TV' }; } return { error: 'Code incorrect' }; }
    const r = new Uint32Array(6); crypto.getRandomValues(r); const tk = [].map.call(r, x => x.toString(36)).join(''); code = '';
    S.paired[NV.sha(tk)] = { name: String(q.name || 'Téléphone').slice(0, 40), t: Date.now() }; save(); if (H.paired) H.paired(q.name || 'Téléphone'); return { ok: 1, token: tk, tv: S.set.tvName || INFO.model };
  }
  const d = S.paired[NV.sha(String(q.token || ''))]; if (!d) return { error: 'Appareil non appairé', auth: 0 };
  if (q.a === 'key') { const k = String(q.k); if (!/^(up|down|left|right|ok|back|toggle|play|pause|ff|rew|next|chup|chdown|menu|\d)$/.test(k)) return { error: 'Touche inconnue' }; if (q.long) { onKey(k, 1); await wait(620); onKey(k, 2); onKey(k, 0); } else { onKey(k, 1); onKey(k, 0); } return { ok: 1 }; }
  if (q.a === 'vol') { NV.vol(q.d > 0 ? 1 : -1); return { ok: 1 }; }
  if (q.a === 'home') { H.home(); return { ok: 1 }; }
  if (q.a === 'move') { if (H.cursor) H.cursor(+q.x || 0, +q.y || 0, q.tap); return { ok: 1, cur: !!H.cursor }; }
  if (q.a === 'text') { const i = document.activeElement; if (i && i.tagName === 'INPUT') { i.value = String(q.v); i.dispatchEvent(new Event('input')); if (q.go) { i.blur(); NV.ime(false); if (i._enter) i._enter(i.value); } } else if (H.cursor) NV.siteType(String(q.v), !!q.go); else H.search(String(q.v)); return { ok: 1 }; }
  if (q.a === 'url') { const u = String(q.v || '').trim(); if (!/^https?:\/\//i.test(u)) return { error: 'Le lien doit commencer par http:// ou https://' }; H.url(u); return { ok: 1 }; }
  if (q.a === 'source') { const s = q.v || {}; if (!/^(m3u|xtream|stalker|link)$/.test(s.type) || !/^https?:\/\//i.test(s.url || '')) return { error: 'Source incomplète' }; H.source(s); return { ok: 1 }; }
  if (q.a === 'status') return Object.assign({ ok: 1, cur: !!H.cursor }, H.status());
  if (q.a === 'sync') { syncIn(q.v || {}); H.synced(); return { ok: 1, v: syncOut() }; }
  return { error: 'Commande inconnue' };
}

// ---------- cote telephone (application et page web de secours)
export async function post(base, o) { return JSON.parse(await xhr('POST', base + '/api', JSON.stringify(o), 15000)); }
/** Panneau de telecommande, identique dans l'app et dans le navigateur du telephone. */
export function pad(tv, o) {
  o = o || {}; let busy = 0, q = null, down; const st = h('div.rst', null, h('i.dot.ok'), h('b', null, tv.name + ' • connecté'));
  const send = async m => { m.token = tv.token; try { const r = await post(tv.base, m); if (r.auth === 0) o.lost && o.lost(); else if (r.error) toast(r.error); set(true); return r; } catch (e) { set(false); return {}; } };
  const set = ok => { st.firstChild.className = 'dot ' + (ok ? 'ok' : 'ko'); st.lastChild.textContent = tv.name + (ok ? ' • connecté' : ' • injoignable'); };
  const K = (n, k, c) => { const e = h('div.rk', { on: () => send({ a: 'key', k }), hold: () => send({ a: 'key', k, long: 1 }), cls: c || '' }, n); return e; };
  const t = h('div.touch', null, h('div.ring2', null, h('i')), h('small', null, 'Glisse pour te déplacer, touche pour valider')); let x, y, sx, sy, mv, cur = false, t0;
  t.addEventListener('pointerdown', e => { t.setPointerCapture(e.pointerId); x = sx = e.clientX; y = sy = e.clientY; mv = false; t0 = Date.now(); });
  t.addEventListener('pointermove', e => {
    if (x == null) return; const dx = e.clientX - x, dy = e.clientY - y; t.firstChild.style.transform = 'translate(' + Math.max(-60, Math.min(60, e.clientX - sx)) + 'px,' + Math.max(-40, Math.min(40, e.clientY - sy)) + 'px)';
    if (cur) { if (Math.abs(dx) + Math.abs(dy) < 3) return; mv = true; if (Date.now() - busy < 45) return; busy = Date.now(); x = e.clientX; y = e.clientY; send({ a: 'move', x: dx * 1.8, y: dy * 1.8 }).then(r => cur = !!r.cur); return; }
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 42) { mv = true; x = e.clientX; y = e.clientY; send({ a: 'key', k: Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up' }); }
  });
  t.addEventListener('pointerup', () => { if (x == null) return; x = null; t.firstChild.style.transform = ''; if (!mv) cur ? send({ a: 'move', tap: 1 }) : send({ a: 'key', k: 'ok', long: Date.now() - t0 > 600 ? 1 : 0 }); });
  const link = h('input', { placeholder: 'Coller un lien https://…', type: 'url', 'data-f': '', autocomplete: 'off' }), txt = h('input', { placeholder: 'Écrire ou rechercher sur la TV', 'data-f': '', autocomplete: 'off', autocapitalize: 'off' });
  txt._enter = v => v && send({ a: 'text', v, go: 1 }); txt.addEventListener('input', () => { clearTimeout(q); q = setTimeout(() => txt.value && send({ a: 'text', v: txt.value }), 450); });
  const go = async () => { const r = await send({ a: 'url', v: link.value.trim() }); if (r.ok) { link.value = ''; toast('Envoyé sur la TV'); } }; link._enter = go;
  const tabs = [h('div.rp', null, t, h('div.rg', null, K('Retour', 'back'), K('OK', 'ok', 'pri'), h('div.rk', { on: () => send({ a: 'home' }) }, 'Accueil'), K('Lecture / Pause', 'toggle'), h('div.rk', { on: () => send({ a: 'vol', d: -1 }) }, 'Vol −'), h('div.rk', { on: () => send({ a: 'vol', d: 1 }) }, 'Vol +'), K('Chaîne −', 'chdown'), K('Menu', 'menu'), K('Chaîne +', 'chup'))),
    h('div.rp', null, h('p.dim', null, 'Ce que tu écris ici apparaît dans le champ actif de la TV, ou lance une recherche.'), txt, h('div.rg', null, '123456789'.split('').map(n => K(n, n)), h('div'), K('0', '0'), h('div'))),
    h('div.rp', null, h('p.dim', null, 'Envoie une page, une vidéo ou une playlist : la TV l’ouvre aussitôt.'), link, h('div.btn.pri.wide', { on: go }, 'Envoyer sur la TV'), o.extra || null)];
  const bar = h('div.rtabs', null, ['Télécommande', 'Clavier', 'Liens'].map((n, i) => h('div', { on: () => pick(i) }, n))), pick = i => { tabs.forEach((e, j) => e.style.display = i === j ? '' : 'none'); [].forEach.call(bar.children, (e, j) => e.className = i === j ? 'sel' : ''); };
  const el = h('div.pad', null, st, tabs, bar); pick(0); const poll = async () => { if (!document.contains(el)) return; if (!document.hidden) { const r = await send({ a: 'status' }); cur = !!r.cur; } setTimeout(poll, 5000); }; setTimeout(poll, 300);
  el.send = send; return el;
}
