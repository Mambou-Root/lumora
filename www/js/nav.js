// Pile d'ecrans, focus D-pad, appui long, menus et saisie.
import { h, $, NV, TV, toast, pr, pinOk } from './core.js';
const stack = []; let cur = null, downT = 0, held = false, downB = 0, longB = false;
if (window.LumoraDev) window.__nav = { stack };
export const app = () => $('#app');
export const top = () => stack[stack.length - 1];
export const focused = () => cur;

/** view : {el, key(k,phase), back(), show(), hide(), side (nom d'onglet)} */
export function open(view, o) {
  o = o || {}; let old = top();
  if (o.replace && stack.length > 1) { const x = stack.pop(); close1(x); old = null; }
  if (o.root) while (stack.length) { const v = stack.pop(); close1(v); }
  else if (old) { old._f = cur; old.el.style.display = 'none'; old.hide && old.hide(); }
  stack.push(view); app().appendChild(view.el); document.body.classList.toggle('noside', !view.side); mark(view.side);
  view.show && view.show(); if (!cur || !view.el.contains(cur) || !vis(cur)) focusFirst(view.el);
}
function close1(v) { v.hide && v.hide(); v.dead = true; v.close && v.close(); v.el.remove(); }
export function back() {
  if (stack.length < 2) return false;
  close1(stack.pop()); const v = top(); v.el.style.display = ''; document.body.classList.toggle('noside', !v.side); mark(v.side);
  if (v._f && document.contains(v._f)) focus(v._f, true); v.show && v.show(true); if (!cur || !document.contains(cur) || !vis(cur) || (v.el !== cur && !v.el.contains(cur))) focusFirst(v.el); return true;
}
function mark(n) { [].forEach.call(document.querySelectorAll('[data-tab]'), e => e.classList.toggle('sel', e.getAttribute('data-tab') === n)); }

// ---- focus
const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const scope = () => $('.modal') || top().el;
export function focus(e, quiet) {
  if (!e) return; [].forEach.call(document.querySelectorAll('.on'), x => x !== e && x.classList.remove('on')); if (cur && cur !== e && cur.blur) cur.blur();
  cur = e; if (!TV) return; e.classList.add('on');
  const row = e.closest('.row'); if (row) row._last = e;
  if (e.closest('#side')) document.body.classList.add('sideopen'); else document.body.classList.remove('sideopen');
  reveal(e); if (!quiet && e._focus) e._focus();
}
function reveal(e) {
  const row = e.closest('.row'), r = e.getBoundingClientRect();
  if (row && row.scrollWidth > row.clientWidth) { const b = row.getBoundingClientRect(), m = b.width * 0.06; if (r.left < b.left + m) row.scrollLeft += r.left - b.left - m; else if (r.right > b.right - m) row.scrollLeft += r.right - b.right + m; }
  const s = e.closest('.scroll'); if (!s) return;
  const b = s.getBoundingClientRect(), t = (e.closest('.sec,.hero,.dinfo') || e).getBoundingClientRect(), tt = t.height < b.height * 0.8 ? t : r;
  if (tt.top < b.top + b.height * 0.05) s.scrollTop += tt.top - b.top - b.height * 0.05; else if (tt.bottom > b.bottom - b.height * 0.05) s.scrollTop += tt.bottom - b.bottom + b.height * 0.05;
}
export function focusFirst(el) { const a = (el || scope()).querySelector('[data-first]') || [].filter.call((el || scope()).querySelectorAll('[data-f]'), vis)[0]; if (a) focus(a); else cur = null; }
export function move(d) {
  if (!cur || !document.contains(cur) || !vis(cur)) { focusFirst(); return true; }
  const inSide = cur.closest('#side'), sc = inSide ? $('#side') : scope(), a = cur.getBoundingClientRect(), hz = d === 'left' || d === 'right';
  const row = cur.closest('.row');
  if (hz && row) { // dans une rangee : voisin direct
    const L = [].filter.call(row.querySelectorAll('[data-f]'), vis), i = L.indexOf(cur) + (d === 'right' ? 1 : -1);
    if (L[i]) { focus(L[i]); return true; } if (d === 'right') return false;
  }
  let best = null, bs = 1e9; const cx = (a.left + a.right) / 2, cy = (a.top + a.bottom) / 2;
  [].forEach.call(sc.querySelectorAll('[data-f]'), e => {
    if (e === cur || (row && e.closest('.row') === row)) return; const r = e.getBoundingClientRect(); if (!r.width) return;
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; let p, q;
    if (d === 'down') { p = r.top - a.bottom; if (y <= cy + 2 || p < -r.height * 0.6) return; q = Math.max(0, r.left - a.right, a.left - r.right); }
    else if (d === 'up') { p = a.top - r.bottom; if (y >= cy - 2 || p < -r.height * 0.6) return; q = Math.max(0, r.left - a.right, a.left - r.right); }
    else if (d === 'right') { p = r.left - a.right; if (x <= cx + 2) return; q = Math.max(0, r.top - a.bottom, a.top - r.bottom) * 4; if (q > a.height * 4) return; }
    else { p = a.left - r.right; if (x >= cx - 2) return; q = Math.max(0, r.top - a.bottom, a.top - r.bottom) * 4; if (q > a.height * 4) return; }
    const s = Math.max(0, p) * (hz ? 1 : 3) + q + (hz ? Math.abs(y - cy) * 0.5 : Math.abs(x - cx) * 0.05); if (s < bs) { bs = s; best = e; }
  });
  if (best) { const r2 = best.closest('.row'); if (!hz && r2 && r2._last && r2._last !== cur && document.contains(r2._last) && vis(r2._last)) best = r2._last; focus(best); return true; }
  if (d === 'left' && !inSide && !$('.modal') && top().side) { focus($('#side .sel') || $('#side [data-f]')); return true; }
  if (d === 'right' && inSide) { const v = top().el, l = cur; focusFirst(v); return l !== cur; }
  return false;
}
export function press(e, long) {
  if (!e) return; const inp = e.tagName === 'INPUT' ? e : null;
  if (inp) { edit(inp); return; }
  if (long && e._hold) e._hold(); else if (e._ok) e._ok(e);
}
// ---- saisie
export function edit(i) { NV.typing(true); i.focus(); NV.ime(true); }
document.addEventListener('focusout', e => { if (e.target.tagName === 'INPUT') NV.typing(false); });
document.addEventListener('focusin', e => { if (e.target.tagName === 'INPUT') { NV.typing(true); if (cur !== e.target) focus(e.target, true); } });
// Clavier a l'ecran ouvert : le champ en cours reste visible au-dessus (la fenetre defile toute seule).
const showInput = a => { if (a.scrollIntoViewIfNeeded) a.scrollIntoViewIfNeeded(true); else a.scrollIntoView(false); };
window.addEventListener('resize', () => { const a = document.activeElement; if (a && a.tagName === 'INPUT') setTimeout(() => showInput(a), 150); });
document.addEventListener('focusin', e => { if (e.target.tagName === 'INPUT') setTimeout(() => showInput(e.target), 450); });
document.addEventListener('keydown', e => {
  if (e.target.tagName !== 'INPUT') return;
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); NV.ime(false); if (e.target._enter) e.target._enter(e.target.value); else move('down'); }
  else if (TV && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); e.target.blur(); NV.ime(false); move(e.key === 'ArrowDown' ? 'down' : 'up'); }
});
// ---- touches
window.onKey = (k, n) => {
  if (n === 1 && !TV && /^(up|down|left|right|ok)$/.test(k) && window.onRemoteKey) window.onRemoteKey();
  const v = top(); if (!v) return; const m = $('.modal');
  if (k === 'back') { if (n) { if (n === 1) { downB = Date.now(); longB = false; } else if (!longB && Date.now() - downB > 600) { longB = true; if (!m && window.onOrbite) window.onOrbite(); } return; } if (longB) { longB = false; return; } const a = document.activeElement; if (a && a.tagName === 'INPUT') { a.blur(); NV.ime(false); return; } if (m) { m._close(); return; } if (v.back && v.back()) return; if (!back()) exit(); return; }
  if (k === 'ok') {
    if (!m && v.key && v.key('ok', n)) return;
    if (n === 1) { held = false; downT = Date.now(); } else if (n > 1) { if (!held && Date.now() - downT > 550) { held = true; press(cur, true); } } else if (!held && downT) { downT = 0; press(cur); } return;
  }
  if (!n) { if (!m && v.key) v.key(k, 0); return; }
  if (!m && v.key && v.key(k, n)) return;
  if (k === 'menu') return press(cur, true);
  if (/^(up|down|left|right)$/.test(k)) move(k);
};
let ex = 0;
function exit() { if (Date.now() - ex < 2500) NV.quit(); else { ex = Date.now(); toast('Appuie encore sur Retour pour quitter'); } }
// ---- tactile et souris
let lp = 0, lpDone = false, sx = 0, sy = 0;
document.addEventListener('pointerdown', e => { const f = e.target.closest('[data-f]'); lpDone = false; clearTimeout(lp); sx = e.clientX; sy = e.clientY; if (f && f._hold) lp = setTimeout(() => { lpDone = true; f._hold(); }, 550); });
document.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 14) clearTimeout(lp); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => clearTimeout(lp)));
document.addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
document.addEventListener('click', e => {
  if (lpDone) { lpDone = false; e.stopPropagation(); e.preventDefault(); return; }
  const f = e.target.closest('[data-f]'); if (!f || f.tagName === 'INPUT') return; if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur(); focus(f, true); if (f._ok) f._ok(f);
}, true);

// ---- fenetres
export function modal(title, kids, o) {
  o = o || {}; const old = cur;
  const m = h('div.modal', null, h('div.box', { cls: o.cls || '' }, title ? h('h2', null, title) : null, h('div.scroll.mb', null, kids)));
  m._close = ok => { m.remove(); if (old && document.contains(old)) focus(old, true); if (ok !== true && o.cancel) o.cancel(); };
  m.addEventListener('click', e => { if (e.target === m) m._close(); });
  const v = top(), was = document.querySelectorAll('.modal').length; if (!was && v && v.over) { v.over(true); }
  const cl = m._close; m._close = ok => { cl(ok); if (!$('.modal') && v && v.over && !v.dead && top() === v) v.over(false); };
  document.body.appendChild(m); focusFirst(m); return m;
}
export function menu(title, items) { // [[texte, action, actif]]
  const m = modal(title, items.filter(Boolean).map(i => h('div.mi', { on: () => { m._close(true); i[1](); }, cls: i[2] ? 'act' : '', 'data-first': i[2] ? '' : null }, i[0], i[3] ? h('small', null, i[3]) : null)), { cls: 'menu' }); return m;
}
export function ask(title, text, yes, f) { const m = modal(title, [h('p', null, text), h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: () => { m._close(true); f(); } }, yes))]); }
export function prompt1(title, val, f, o) {
  o = o || {}; const i = h('input', { value: val || '', placeholder: o.ph || '', type: o.type || 'text', 'data-f': '', autocomplete: 'off' }); const go = () => { const v = i.value.trim(); m._close(true); f(v); }; i._enter = go;
  const m = modal(title, [i, h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: go }, 'OK'))]); if (!TV) setTimeout(() => edit(i), 60);
}
/** Clavier PIN a l'ecran, utilisable a la telecommande. */
export function pin(title, f) {
  let v = ''; const d = h('div.pin'), draw = () => { d.textContent = ''; for (let i = 0; i < 4; i++) d.appendChild(h('i', { cls: i < v.length ? 'full' : '' })); };
  const tap = n => { if (n === 'x') v = v.slice(0, -1); else if (v.length < 4) v += n; draw(); if (v.length === 4) { const c = v; v = ''; setTimeout(() => { if (f(c) !== false) m._close(true); else { draw(); toast('Code incorrect'); } }, 120); } };
  const m = modal(title, [d, h('div.keys', null, '123456789'.split('').map(n => h('div.k', { on: () => tap(n) }, n)), h('div.k', { on: () => m._close() }, 'Annuler'), h('div.k', { on: () => tap('0') }, '0'), h('div.k', { on: () => tap('x') }, 'Effacer'))]); draw();
}
export function guard(p, f) { if (p && p.pin) pin('Code de ' + p.name, c => pinOk(p, c) ? (f(), true) : false); else f(); }
/** Un profil enfant ne modifie ni sources ni reglages sans le code d'un adulte. */
export function adult(profiles, f) { if (!pr().kid) return f(); const a = profiles.filter(p => !p.kid && p.pin); if (!a.length) return toast('Réservé à un profil adulte'); pin('Code d’un adulte', c => a.some(p => pinOk(p, c)) ? (f(), true) : false); }

/** Redessine sans perdre la place : retrouve la meme carte dans la meme rangee, sinon la meme position. */
export function keep(el, f) {
  const c = cur && el.contains(cur) ? cur : null, sec = c && c.closest('.sec'), nm = x => { const t = x && x.querySelector('h3'); return t ? t.textContent : ''; }, n = nm(sec), id = c && c._id, i = c ? [].indexOf.call((sec || el).querySelectorAll('[data-f]'), c) : 0, y = el.scrollTop, x = sec && sec.querySelector('.row') ? sec.querySelector('.row').scrollLeft : 0;
  f(); if (!c || document.contains(c)) return !!c; el.scrollTop = y; const s2 = n ? [].filter.call(el.querySelectorAll('.sec'), e => nm(e) === n)[0] : null; if (n && !s2) return false; if (s2 && s2.querySelector('.row')) s2.querySelector('.row').scrollLeft = x;
  const L = [].slice.call((s2 || el).querySelectorAll('[data-f]')), t = (id && L.filter(e => e._id === id)[0]) || L[Math.min(i, L.length - 1)]; if (t) focus(t, true); return !!t;
}
