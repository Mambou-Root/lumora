// Orbite : le logo au centre, tes univers autour. Un seul geste pour changer de source, de site ou revenir a l'accueil.
import { h, $, icon, TV, S, alive, hashN, host, pr, toast } from './core.js';
import { open, back, menu, modal, top, focus, focusFirst } from './nav.js';
import { C } from './catalog.js';
export const HUE = [['#ff3b5c', '#8a1f5c'], ['#8b5cf6', '#3b2a8f'], ['#f08a24', '#8a3410'], ['#12a87c', '#0b4a52'], ['#2583e0', '#1c2f86'], ['#d6409f', '#5a1c74'], ['#c79a1c', '#6a3b10']];
export const hue = x => HUE[hashN(x.id || x.name) % HUE.length];
export const X = {}; // actions fournies par les autres ecrans : home, source(s), site(s), add, live, search, settings
export const goHome = () => X.home();
export const logo = () => h('img', { src: 'logo.svg' });
/** Tous les univers de l'utilisateur, dans l'ordre d'ajout. */
export function worlds() {
  const a = alive(S.sources).map(s => { const x = C.state[s.id] || { s: 'wait' }, n = x.s === 'ok' ? [x.live ? x.live.toLocaleString('fr-FR') + (x.live > 1 ? ' chaînes' : ' chaîne') : 0, x.movies ? x.movies.toLocaleString('fr-FR') + ' films' : 0, x.series ? x.series.toLocaleString('fr-FR') + ' séries' : 0].filter(Boolean) : []; return { t: s.type === 'mhub' ? 'mHub' : 'IPTV', id: s.id, name: s.name, ic: s.ic, o: s, at: s.at || 0, sub: x.s === 'wait' ? 'Synchronisation…' : x.s === 'open' ? 'Ouverture…' : x.s === 'ok' ? n[0] || (x.helper ? 'Fournit des liens' : 'Prête') : x.s === 'expired' ? 'Compte expiré' : x.s === 'cfg' ? 'Réglage demandé' : 'À vérifier', st: x.s === 'ok' ? 'ok' : x.s === 'wait' ? 'mid' : 'ko', go: () => X.source(s) }; });
  const b = alive(S.sites).map(s => ({ t: s.mh ? 'mHub' : 'Site', id: s.id, name: s.name, ic: s.ic, o: s, at: s.at || 0, sub: host(s.u), st: 'ok', go: () => X.site(s) }));
  return a.concat(b).sort((x, y) => x.at - y.at);
}
export function bubble(w) { const c = hue(w), e = h('div.bub', { style: 'background:linear-gradient(145deg,' + c[0] + ',' + c[1] + ')' }, w.ini || w.name.replace(/[^A-Za-z0-9À-ÿ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?'); if (w.ic && /^https?:/.test(w.ic)) { const i = new Image(); i.onload = () => { e.textContent = ''; e.appendChild(i); e.classList.add('im'); }; i.src = w.ic; } return e; }
export function orbite() {
  if (!S.pid || $('.orb')) return; const all = worlds(), L = all.slice(0, all.length > 8 ? 7 : 8), n = L.length + 1 + (all.length > 8 ? 1 : 0); let m;
  const go = f => () => { m._close(true); f(); }, items = L.map(w => [w, w.go]); if (all.length > 8) items.push([{ name: 'Tous (' + all.length + ')', ini: '•••', id: 'tous' }, X.all]); items.push([{ name: 'Ajouter', ini: '+', id: 'plus', add: 1 }, X.add]);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), ring = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); ring.setAttribute('cx', 50); ring.setAttribute('cy', 50); ring.setAttribute('rx', 38); ring.setAttribute('ry', 37); svg.appendChild(ring);
  const sky = h('div.sky', null), wide = innerWidth > innerHeight; sky.appendChild(svg);
  items.forEach((x, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n, X0 = 50 + 38 * Math.cos(a), Y0 = 50 + 37 * Math.sin(a), l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', 50); l.setAttribute('y1', 50); l.setAttribute('x2', X0); l.setAttribute('y2', Y0); svg.appendChild(l);
    const b = h('div.on1', { on: go(x[1]), style: 'left:' + X0 + '%;top:' + Y0 + '%;' + (TV ? '' : 'transition-delay:' + i * 18 + 'ms'), cls: x[0].add ? 'plus' : '' }, bubble(x[0]), h('b', null, x[0].name), x[0].t ? h('small', null, x[0].t) : null); sky.appendChild(b); });
  sky.appendChild(h('div.on1.sun0', { on: go(goHome), style: 'left:50%;top:50%', 'data-first': '' }, h('div.bub', null, logo()), h('b', null, 'Accueil')));
  m = modal(null, [sky, h('div.oq', null, [['tv', 'Direct', X.live], ['search', 'Recherche', X.search], ['list', 'Ma liste', X.list], ['gear', 'Réglages', X.settings]].map(q => h('div.chip', { on: go(q[2]) }, icon(q[0]), q[1])))], { cls: 'orb' + (wide ? ' wide' : '') }); m.classList.add('orbm'); m.addEventListener('click', e => { if (e.target === sky || e.target === svg) m._close(); }); setTimeout(() => m.classList.add('in'), 20);
}
window.onOrbite = orbite;
