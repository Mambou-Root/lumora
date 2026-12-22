// Ecran 6 : TV en direct, guide des programmes, replay, favoris.
import { h, $, icon, img, TV, S, hm, now, isFav, toggleFav, favs, pr, toast } from './core.js';
import { open, back, menu, focus, focusFirst, focused, top } from './nav.js';
import { keyOf } from './cats.js';
import { C, G, groups, programs, onAir, onChange } from './catalog.js';
import { play } from './player.js';
import { regie, tabsBar } from './regie.js';
import { chan, itemMenu, replays, sourcesView } from './views.js';
let last = { tab: 'guide', g: null };

export function showLive(tab, it, src, rep) {
  if (tab === 'channels' || tab === 'fav' || (!tab && !it)) return regie('live', src, tab === 'fav' ? '*fav' : null, rep);
  const sid = src && src.id;
  if (tab) last.tab = tab; if (it || src) last.g = null;
  const body = h('div.lbody'), tabs = h('div.ltabs.row'), ck = h('span.pck'), el = h('div.view.live', null, h('div.lhead', null, src ? h('div.ib.bk', { on: () => back() }, icon('back')) : null, h('div.tag', null, '● '), h('b', null, src ? src.name.toUpperCase() : 'TV EN DIRECT'), tabs, ck), body);
  let L = [], r = 0, t0 = Math.floor(now() / 1800) * 1800 - 1800, tc = now(), box, panel, off = false, SPAN = TV ? 10800 : 5400, tick;
  const list = () => { let a = last.tab === 'fav' ? favs().filter(x => S.sources[x.sid] && !S.sources[x.sid].del) : last.tab === 'replay' ? C.live.filter(x => x.cu) : C.live; if (sid) a = a.filter(x => x.sid === sid); if (last.g && last.tab !== 'fav') a = a.filter(x => keyOf('live', x) === last.g); return a; };
  const cellAt = (ch, t) => { const p = programs(ch); for (let i = 0; i < p.length; i++) if (p[i][0] <= t && p[i][1] > t) return p[i]; return null; };
  const act = (ch, p) => { const n = now(); if (p && p[1] <= n) return ch.cu ? play({ item: ch, prog: p }) : toast('Cette chaîne ne propose pas de replay'); if (p && p[0] > n) toast('Ce programme commence à ' + hm(p[0]) + ' — ouverture du direct'); play({ item: ch, list: L }); };
  const drawTabs = () => {
    const had = focused() && tabs.contains(focused()) ? [].indexOf.call(tabs.children, focused()) : -1; tabs.textContent = '';
    tabsBar(last.tab, src).forEach(t => tabs.appendChild(t));
    if (last.tab !== 'fav') tabs.appendChild(h('div.lt.gr', { on: () => menu('Catégories', [['Toutes les catégories', () => { last.g = null; r = 0; draw(true); }, !last.g, (sid ? C.live.filter(x => x.sid === sid) : C.live).length + ' chaînes']].concat(groups('live').filter(g => g[1].length && (!sid || g[2].sid === sid)).map(g => [g[0], () => { last.g = g[2].key; last.gn = g[0]; r = 0; draw(true); }, last.g === g[2].key, g[1].length + ' chaînes']))) }, ((last.g && last.gn) || 'Toutes les catégories') + ' ▾')); if (had >= 0) focus(tabs.children[Math.min(had, tabs.children.length - 1)], true);
  };
  const info = (ch, p) => {
    panel.textContent = ''; if (!ch) return; const n = now(), live = p && p[0] <= n && p[1] > n, past = p && p[1] <= n;
    panel.appendChild(h('div.pi', null, h('div.tag', null, (live ? 'EN DIRECT' : past ? 'TERMINÉ' : p ? 'À VENIR' : 'EN DIRECT') + (p ? ' • ' + hm(p[0]) + ' – ' + hm(p[1]) : '')), h('b', null, ch.n + (p ? ' — ' + p[2] : '')), h('small', null, [p && p[3], live ? 'Commencé il y a ' + Math.round((n - p[0]) / 60) + ' min' : null, ch.cu ? 'Replay ' + ch.cu + ' jours disponible' : null].filter(Boolean).join(' • ') || ch.g)));
    panel.appendChild(h('div.btns.row', null, h('div.btn.pri', { on: () => past ? act(ch, p) : play({ item: ch, list: L }) }, past ? 'Voir le replay' : 'Regarder'), ch.cu ? h('div.btn', { on: () => replays(ch) }, 'Replay ' + ch.cu + ' j') : null, h('div.btn', { on: e => { e.textContent = toggleFav(ch) ? '★ Favori' : '+ Favori'; } }, isFav(ch.id) ? '★ Favori' : '+ Favori')));
  };
  const N = () => TV ? 7 : 40;
  const grid = () => {
    const from = TV ? Math.max(0, Math.min(r - 3, L.length - N())) : 0, sel = L[r]; box.textContent = ''; const hd = h('div.gh', null, h('div.gc'), h('div.gt')); for (let t = t0; t < t0 + SPAN; t += 1800) hd.lastChild.appendChild(h('span', { style: 'left:' + (t - t0) / SPAN * 100 + '%' }, hm(t))); box.appendChild(hd);
    const sp = sel && cellAt(sel, tc), rows = h('div.grs');
    L.slice(from, from + (TV ? N() : box._n || N())).forEach((ch, i) => {
      const me = from + i === r, P = programs(ch).filter(p => p[1] > t0 && p[0] < t0 + SPAN), gt = h('div.gt');
      P.forEach(p => { const a = Math.max(p[0], t0), b = Math.min(p[1], t0 + SPAN); gt.appendChild(h('div.gp', { style: 'left:' + (a - t0) / SPAN * 100 + '%;width:calc(' + (b - a) / SPAN * 100 + '% - .3rem)', cls: (me && p === sp ? 'cur ' : '') + (p[1] <= now() ? 'old' : ''), on: TV ? null : () => { r = from + i; tc = Math.max(p[0], t0) + 1; info(ch, p); rows.querySelectorAll('.cur').forEach(x => x.classList.remove('cur')); gt.children[P.indexOf(p)].classList.add('cur'); } }, p[2])); });
      if (!P.length) gt.appendChild(h('div.gp.none', { style: 'left:0;width:calc(100% - .3rem)', cls: me ? 'cur' : '', on: TV ? null : () => { r = from + i; info(ch, null); } }, G.state[ch.sid] === 'wait' ? 'Chargement du guide…' : 'Pas de programme dans le guide'));
      rows.appendChild(h('div.gr', { cls: me ? 'sel' : '' }, h('div.gc', TV ? null : { on: () => play({ item: ch, list: L }), hold: () => itemMenu(ch, L) }, img(ch.p, ch.n, 'logo'), h('div', null, h('b', null, ch.n), h('small', null, (isFav(ch.id) ? '★ ' : '') + ch.num))), gt));
    });
    const x = (now() - t0) / SPAN; if (x > 0 && x < 1) rows.appendChild(h('div.nowl', { style: 'left:calc(' + (TV ? 17 : 12) * (1 - x) + 'rem + ' + x * 100 + '%)' })); box.appendChild(rows);
    if (!TV && L.length > (box._n || N())) box.appendChild(h('div.btn.wide', { on: () => { box._n = (box._n || N()) + 40; grid(); } }, 'Afficher plus de chaînes')); if (TV) info(sel, sp);
  };
  const draw = keep => {
    drawTabs(); L = list(); body.textContent = ''; ck.textContent = hm(now()); if (r >= L.length) r = 0; const oldBox = keep ? null : 1;
    if (!L.length) { box = null; body.appendChild(h('div.empty.sm', null, h('p.dim', null, C.live.length ? (last.tab === 'fav' ? 'Aucune chaîne favorite. Appui long sur une chaîne pour l’ajouter.' : last.tab === 'replay' ? 'Aucune de tes chaînes ne propose de replay.' : 'Ce groupe est vide.') : C.loading ? 'Chargement des chaînes…' : 'Aucune chaîne pour l’instant.'), C.live.length || C.loading ? null : h('div.btn.pri', { on: () => sourcesView() }, 'Ajouter une source'))); if (!keep || !focused() || !document.contains(focused())) focusFirst(el); return; }
    if (last.tab === 'guide') {
      panel = h('div.gpan'); box = h('div.gbox', TV ? { on: () => act(L[r], cellAt(L[r], tc)), hold: () => focus(panel.querySelector('.btn')) } : null); if (!TV) body.appendChild(h('div.gnav', null, h('div.btn', { on: () => { t0 -= 3600; grid(); } }, '‹ Avant'), h('div.btn', { on: () => { t0 = Math.floor(now() / 1800) * 1800 - 1800; grid(); } }, 'Maintenant'), h('div.btn', { on: () => { t0 += 3600; grid(); } }, 'Après ›')));
      body.appendChild(h('div.gsc' + (TV ? '' : '.scroll'), null, box)); body.appendChild(panel); grid(); if (!TV) info(L[r], cellAt(L[r], now())); if (TV) focus(oldBox ? box : focused() && tabs.contains(focused()) ? focused() : box, true);
    } else {
      box = null; const g = h('div.clist'), s = h('div.scroll.csc', null, g); let n = 0; const rp = last.tab === 'replay';
      const more = () => L.slice(n, n + 50).forEach(ch => { const i = n++, a = onAir(ch); g.appendChild(h('div.cl', { on: () => rp ? replays(ch) : play({ item: ch, list: L }), hold: () => itemMenu(ch, L), focus: () => { if (i > n - 15) more(); } }, h('span.cn', null, ch.num), img(ch.p, ch.n, 'logo'), h('div.cx', null, h('b', null, (isFav(ch.id) ? '★ ' : '') + ch.n), h('small', null, rp ? 'Replay ' + ch.cu + ' jours' : a.cur ? hm(a.cur[0]) + '  ' + a.cur[2] : ch.g), a.cur && !rp ? h('div.bar', null, h('i', { style: 'width:' + (now() - a.cur[0]) / (a.cur[1] - a.cur[0]) * 100 + '%' })) : null), a.next && !rp ? h('small.nx', null, hm(a.next[0]) + '  ' + a.next[2]) : null)); });
      s.addEventListener('scroll', () => { if (s.scrollTop + s.clientHeight * 2 > s.scrollHeight && n < L.length) more(); }); more(); body.appendChild(s); if (it) { r = Math.max(0, L.findIndex(x => x.id === it.id)); } if (!keep) focus(g.children[r] || g.firstChild, true);
    }
  };
  const v = { el, iptv: 1, side: src ? null : 'tv', draw: () => draw(false), show() { if (it) { L = list(); r = Math.max(0, L.findIndex(x => x.id === it.id)); } draw(false); it = null; clearInterval(tick); tick = setInterval(() => { ck.textContent = hm(now()); }, 10000); }, hide() { clearInterval(tick); }, close() { off = true; },
    back() { if (box && TV && focused() && panel && panel.contains(focused())) { focus(box, true); return true; } return false; },
    key(k, n) {
      if (/^\d$/.test(k) && n === 1 && TV) { v.num = (v.num || '') + k; toast('Chaîne ' + v.num); clearTimeout(v.nt); v.nt = setTimeout(() => { const i = L.findIndex(x => x.num === +v.num); v.num = ''; if (i >= 0) { r = i; box ? grid() : play({ item: L[i], list: L }); } }, 1300); return true; }
      if (!n || !box || focused() !== box) { return false; }
      if (k === 'up') { if (r === 0) return false; r--; } else if (k === 'down') { if (r < L.length - 1) r++; else { focus(panel.querySelector('.btn')); return true; } } else if (k === 'chdown') r = Math.min(L.length - 1, r + 7); else if (k === 'chup') r = Math.max(0, r - 7);
      else if (k === 'left' || k === 'right') { const c = cellAt(L[r], tc), nt = k === 'left' ? (c ? c[0] - 1 : tc - 1800) : (c ? c[1] + 1 : tc + 1800); if (k === 'left' && (nt < now() - 5.5 * 3600 || (tc <= now() && !programs(L[r]).some(p => p[1] <= (c ? c[0] : tc))))) return false; if (nt > now() + 35 * 3600) return true; tc = nt; while (tc < t0) t0 -= 1800; while (tc > t0 + SPAN * 0.75) t0 += 1800; } else return false;
      grid(); return true;
    } };
  onChange(() => { if (off) return false; if (top() === v && !$('.modal')) { const f = focused(); draw(true); if (f && !document.contains(f)) focus(box || body.querySelector('[data-f]') || tabs.firstChild, true); } }); open(v, { replace: rep && top() && top().iptv });
}
