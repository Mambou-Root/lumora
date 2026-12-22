// Ecran 10 : navigateur integre et Mode Beau.
import { h, $, icon, img, NV, TV, S, alive, put, save, uid, host, hashN, toast, call, wait, toggleList, inList, progOf } from './core.js';
import { open, back, menu, modal, prompt1, focus, focusFirst, focused, top, edit } from './nav.js';
import { play } from './player.js';
import { sniff, kindKey, known, remember } from './engine.js';
import { card, section, refresh } from './views.js';
import { H } from './remote.js';
import { logo, orbite, goHome } from './orbite.js';
const mem = {};
const cineCall = on => call('siteCine', on);
export function siteCache(s) { if (!mem[s.id]) { try { mem[s.id] = JSON.parse(NV.get('site_' + s.id) || '[]'); } catch (e) { mem[s.id] = []; } } return mem[s.id]; }
const same = (a, b) => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');
/** Le choix Mode Beau actif ou coupe est retenu pour chaque site. */
export const beauOff = u => S.set.beau === false || !!(S.set.noBeau || {})[host(u)];
export function setBeau(u, on) { const m = S.set.noBeau = Object.assign({}, S.set.noBeau); if (on) delete m[host(u)]; else m[host(u)] = 1; if (on && S.set.beau === false) S.set.beau = true; save(); }
let cur = null; window.onSite = (e, d) => { if (cur) cur.on(e, d); };

export function openSite(url, ref) {
  while (cur && back()); // un seul navigateur a la fois : la page native est partagee
  let site = ref && (S.sites[ref.si] || S.sites[ref.id]); if (site && site.del) site = null; if (!site) site = alive(S.sites).filter(s => host(s.u) === host(url))[0] || null;
  if (site && site.raw) { setBeau(site.u, false); site = put(S.sites, site.id, Object.assign({}, site, { raw: false })); }
  let mode = beauOff(url) ? 'raw' : 'beau', mhub = false, dpad = false, idle, tries = {}, page = null, media = [], state = 'load', n = 0, first = url, dead = false, cx = innerWidth / 2, cy = innerHeight / 2, err = '', hist = 0, fresh = true;
  const bar = h('div.bbar'), body = h('div.bbody.scroll'), curs = h('div.curs'), el = h('div.view.brw', null, bar, body, curs);
  const item = p => ({ k: 'site', id: 'web:' + hashN(p.u).toString(36), n: p.n, p: p.p || '', u: p.u, g: host(p.u), si: site ? site.id : null });
  const go = u => { fresh = true; url = u; state = 'load'; page = null; media = []; err = ''; hist++; NV.siteOpen(u); draw(); };
  const best = () => { // manifestes d'abord, puis fichiers ; les segments et extraits de pub sont ignores
    const all = media.concat(page ? page.vids.map(v => v.src).filter(Boolean) : [], page && page.ldurl ? [page.ldurl] : []), s = {}; return all.filter(u => !s[u] && (s[u] = 1) && !/\/(ads?|preroll|vast)\//i.test(u)).sort((a, b) => rk(b) - rk(a)); };
  const rk = u => (/\.m3u8/i.test(u) ? 3 : /\.mpd/i.test(u) ? 2 : 1) + (/master|index|playlist/i.test(u) ? 0.5 : 0);
  /** Pendant la lecture de la page : le format de la video est reconnu d'avance, le bouton Lire demarre sans attente. */
  const warm = () => { const u = best()[0], k = u && kindKey(null, u); if (k && !known(k)) sniff(u).then(x => remember(k, x), () => 0); };
  /** Lecture : flux direct dans le lecteur Lumora ; s'il refuse, le lecteur du site prend tout l'ecran. */
  const watch = i => {
    const v = best(); if (page.drm || !v.length || tries[page.url]) return cine();
    NV.sitePause(); play({ item: item({ u: page.url, n: page.title, p: page.image }), direct: { url: v[i || 0] }, quick: true, fallback: () => { tries[page.url] = 1; cine(); }, closed: () => 0 });
  };
  const cine = async () => { mode = 'cine'; draw(); apply(); NV.video(true); if (TV) curF(); const r = await cineCall(true); if (dead || mode !== 'cine') return; if (r === 'none') toast('Lecteur introuvable : lance la vidéo sur la page'); clearTimeout(idle); idle = setTimeout(hideBar, 5000); };
  const hideBar = () => { if (mode !== 'cine' || $('.modal') || top() !== v) return; if (cur1()) curF(); bar.style.display = 'none'; NV.siteMode(TV ? 'cursor' : 'touch', 0); curs.style.opacity = 0; };
  const showBar = () => { bar.style.display = ''; curs.style.opacity = 1; NV.siteMode(TV ? 'cursor' : 'touch', bar.getBoundingClientRect().height); clearTimeout(idle); idle = setTimeout(hideBar, 5000); };
  const endCine = () => { clearTimeout(idle); bar.style.display = ''; curs.style.opacity = 1; NV.video(false); NV.sitePause(); cineCall(false); mode = beauOff(url) ? 'raw' : 'beau'; fresh = true; draw(); apply(); };
  const read = async k => { const me = ++n; await wait(k ? 2200 : 700); if (dead || me !== n) return; const r = await call('siteRead'); if (dead || me !== n || !r) return; if (r.page && !r.page.error) { page = r.page; url = page.url; } media = r.media || []; state = 'done'; warm(); mhub = !!(page && page.mhub); dpad = !!(page && page.dpad); if (site && site.auto && page && page.site) site = put(S.sites, site.id, Object.assign({}, site, { name: page.site, auto: 0, mh: mhub ? 1 : 0 })); if (mode === 'cine') return; if (site && page && !mhub && same(page.url, site.u)) learn(); if (mhub && mode === 'beau') { mode = 'raw'; draw(); apply(); } else if (page && page.login && !page.count && mode === 'beau') setMode('raw', true); else { draw(); if (mode === 'raw') apply(); } if (!k) read(1); };
  const learn = () => { const s = {}, L = []; page.secs.forEach(x => x.i.forEach(i => { if (!s[i.u] && L.length < 60) { s[i.u] = 1; L.push(item(i)); } })); if (L.length) { mem[site.id] = L; NV.set('site_' + site.id, JSON.stringify(L)); } if (!site.ic && page.icon) { site = put(S.sites, site.id, Object.assign({}, site, { ic: page.icon })); } };
  const addHome = () => prompt1('Nom sur l’accueil', (page && page.site) || host(url), nm => { if (!nm) return; const u = page && page.count ? url : new URL(url).origin + '/'; site = put(S.sites, uid(), { name: nm, u, ic: (page && page.icon) || '', at: Date.now(), mh: mhub ? 1 : 0 }); if (page && same(page.url, u)) learn(); toast(nm + ' est sur ton accueil'); draw(); });
  const raw = () => mode !== 'beau', keys = () => mode === 'raw' && TV && dpad;
  const apply = () => { if (dead || top() !== v) return; const r = raw(); document.body.classList.toggle('clear', r && TV); el.classList.toggle('raw', r); el.classList.toggle('keys', keys()); NV.siteMode(!r ? 'hidden' : $('.modal') ? 'over' : keys() ? 'keys' : TV ? 'cursor' : 'touch', r ? bar.getBoundingClientRect().height : 0); H.cursor = r && TV && !keys() ? moveC : null; if (r) place(); };
  /** auto : passage ponctuel (page de connexion), sans changer le choix de l'utilisateur. */
  const setMode = (m, auto) => { if (!auto) setBeau(url, m === 'beau'); mode = m; fresh = true; draw(); apply(); if (m === 'raw' && TV) { curF(); toast(auto ? 'Connecte-toi sur le site, puis réactive le mode Beau' : 'Mode Beau désactivé • Menu : barre du haut'); } };
  const cur1 = () => focused() && bar.contains(focused());
  const place = () => { curs.style.transform = 'translate(' + cx + 'px,' + cy + 'px)'; };
  const moveC = (dx, dy, tap) => { if (tap) return NV.siteTap(cx, cy); const b = bar.getBoundingClientRect().height; cx = Math.max(2, Math.min(innerWidth - 4, cx + dx)); const y = cy + dy; if (y > innerHeight - 8) NV.siteScroll(y - innerHeight + 40); else if (y < b + 4) NV.siteScroll(y - b - 40); cy = Math.max(b + 4, Math.min(innerHeight - 8, y)); place(); };
  const draw = () => {
    const fb = cur1() ? [].indexOf.call(bar.querySelectorAll('[data-f]'), focused()) : -1, fy = focused() && body.contains(focused()) ? [].indexOf.call(body.querySelectorAll('[data-f]'), focused()) : -1; bar.textContent = ''; const R = raw(), vid = best();
    (mode === 'cine' ? [h('div.ib', { on: () => endCine() }, icon('back')), h('div.url.ttl', null, page ? page.title : host(url)), h('div.pill', { on: () => endCine() }, 'Quitter la lecture')] :
      [h('div.ib', { on: () => v.back() || back() }, icon('back')), h('div.ib', { on: () => goHome(), hold: () => orbite() }, icon('home')), h('div.url', { on: () => prompt1('Adresse', url, u => u && go(/^https?:/.test(u) ? u : 'https://' + u), { type: 'url' }) }, h('i.dot', { cls: /^https/.test(url) ? 'ok' : 'mid' }), host(url)),
      mhub ? h('div.pill.mh', null, 'mHub') : h('div.pill.sws', { cls: R ? '' : 'yes', on: () => setMode(R ? 'beau' : 'raw') }, TV || innerWidth > 420 ? 'Mode Beau' : 'Beau', h('i.sw')), h('div.ib', { on: more }, icon('more'))]).forEach(x => x && bar.appendChild(x));
    if (!R) beau(vid); else body.textContent = '';
    if (!R && fresh && state !== 'load' && body.querySelector('[data-f]')) { fresh = false; if (!$('.modal')) focusFirst(body); return; }
    if (R && TV) { if (fb >= 0) focus(bar.querySelectorAll('[data-f]')[fb], true); } else if (fb >= 0) focus(bar.querySelectorAll('[data-f]')[fb], true); else if (fy >= 0 && body.querySelectorAll('[data-f]')[fy]) focus(body.querySelectorAll('[data-f]')[fy], true); else focusFirst(body.querySelector('[data-f]') ? body : bar);
  };
  const more = () => menu(host(url), [['Aller à l’accueil', () => goHome()], ['Orbite : changer d’univers', () => orbite()], site ? null : ['Ajouter à l’accueil', addHome], mhub ? null : [raw() ? 'Activer le mode Beau' : 'Désactiver le mode Beau', () => setMode(raw() ? 'beau' : 'raw')], raw() || !page || !(best().length || page.vids.length || page.frames.length) ? null : ['Lire avec le lecteur du site', () => cine()], ['Actualiser', () => { state = 'load'; page = null; media = []; NV.siteReload(); draw(); }], ['Accueil du site', () => go(new URL(url).origin + '/')], [S.set.allow.indexOf(host(url)) < 0 ? 'Couper le filtre pubs sur ce site' : 'Remettre le filtre pubs', () => { const x = host(url), i = S.set.allow.indexOf(x); S.set.allow = i < 0 ? S.set.allow.concat(x) : S.set.allow.filter(y => y !== x); save(); NV.filterSet(S.set.ads, S.set.log, JSON.stringify(S.set.allow), JSON.stringify(S.set.extra)); NV.siteReload(); }], TV ? null : ['Ouvrir dans le navigateur du téléphone', () => NV.browse(url)]]);
  const beau = vid => {
    const y = body.scrollTop; body.textContent = ''; const A = x => body.appendChild(x);
    if (state === 'error') { A(h('div.empty', null, h('h1', null, 'Page inaccessible'), h('p.dim', null, err), h('div.btns', null, h('div.btn.pri', { on: () => go(url), 'data-first': '' }, 'Réessayer'), h('div.btn', { on: () => back() }, 'Retour')))); return; }
    if (state === 'load' || !page) { A(h('div.empty', null, h('div.spin.in', null, h('i')), h('h1', null, host(url)), h('p.dim', null, 'Lumora met la page en forme…'))); return; }
    const known = page.count > 1 || vid.length || page.vids.length || page.frames.length || page.eps.length, home = page.secs.length && !vid.length && !page.vids.length && !page.frames.length && !page.eps.length, f = home ? page.secs[0].i[0] : null, me = item({ u: page.url, n: page.title, p: page.image });
    if (!known) { A(h('div.empty', null, h('h1', null, page.title || host(url)), h('p.dim', null, 'Ce site n’a pas été reconnu. Sa page s’ouvre normalement, avec le filtre pubs.'), h('div.btns', null, h('div.btn.pri', { on: () => setMode('raw', true), 'data-first': '' }, 'Ouvrir la page'), site ? null : h('div.btn', { on: addHome }, 'Ajouter à l’accueil')))); return; }
    const can = vid.length || page.vids.length || page.frames.length, p = progOf(me.id);
    A(h('div.hero', null, h('div.hbg', null, img(f ? f.p : page.image || (page.vids[0] && page.vids[0].poster), f ? f.n : page.title)), h('div.hin', null, h('div.tag', null, 'SUR ' + page.host.toUpperCase() + (vid.length > 1 ? ' • ' + vid.length + ' SOURCES' : '')), h('h1', null, f ? f.n : page.title), h('div.meta', null, f ? 'Mis en avant par le site' : [page.year, page.genre].filter(Boolean).join(' • ')), h('p.plot', null, f ? '' : page.desc),
      h('div.btns.row', null, f ? h('div.btn.pri', { on: () => go(f.u), 'data-first': '' }, icon('play'), 'Voir') : can ? h('div.btn.pri', { on: () => watch(), 'data-first': '' }, icon('play'), p && p.pos > 20 && vid.length ? 'Reprendre' : 'Lecture') : null, f ? null : h('div.btn', { on: () => { toggleList(me); draw(); } }, inList(me.id) ? '✓ Ma liste' : '+ Ma liste'), vid.length > 1 ? h('div.btn', { on: () => menu('Sources vidéo', vid.slice(0, 12).map((u, i) => ['Source ' + (i + 1), () => watch(i), 0, host(u) + ' • ' + ((/\.(m3u8|mpd|mp4|webm)/i.exec(u) || [])[1] || 'vidéo')])) }, 'Source 2') : null, h('div.btn', { on: () => setMode('raw') }, 'Désactiver le mode Beau'), site ? null : h('div.btn', { on: addHome }, 'Ajouter à l’accueil')))));
    if (page.nav.length || page.search) A(h('div.sec', null, h('div.row.nv', null, page.search ? h('div.chip', { on: () => prompt1('Rechercher sur ' + page.host, '', q => { if (q) { const a = page.search.a.split('#')[0]; go(a + (a.indexOf('?') < 0 ? '?' : '&') + encodeURIComponent(page.search.n) + '=' + encodeURIComponent(q)); } }) }, '⌕ Rechercher') : null, page.nav.map(x => h('div.chip', { on: () => go(x.u) }, x.n)))));
    if (page.eps.length) A(h('div.sec', null, h('div.sh', null, h('h3', null, 'Épisodes')), h('div.chips', null, page.eps.slice(0, 80).map(e => h('div.chip', { on: () => go(e.u) }, e.n)))));
    page.secs.forEach((s, i) => A(section(s.n || (i ? 'Plus de titres' : 'Sur ce site'), s.i.map(x => { const it = item(x); return card(it, { go: () => go(x.u) }); })))); body.scrollTop = y;
  };
  const v = { el, on(e, d) { if (e === 'start') { if (mode === 'cine') { NV.video(false); bar.style.display = ''; mode = beauOff(d) ? 'raw' : 'beau'; apply(); } fresh = true; url = d; state = 'load'; page = null; media = []; n++; draw(); } else if (e === 'done') read(0); else if (e === 'error') { if (raw()) { mode = 'beau'; apply(); } state = 'error'; err = d; n++; draw(); } else if (e === 'noback') back(); },
    back() { if (mode === 'cine') { endCine(); return true; } if (raw() && cur1() && TV) { curF(); return true; } if (hist > 1 || (raw() && page && !same(page.url, first))) { hist = Math.max(1, hist - 1); NV.siteBack(); return true; } return false; },
    key(k, x) {
      if (!raw() || !TV) return false; if (mode === 'cine' && x === 1 && bar.style.display === 'none') { showBar(); if (k === 'ok') NV.siteTap(cx, cy); if (k === 'menu') focusFirst(bar); return true; }
      if (cur1()) { if (x && k === 'down') { focused().classList.remove('on'); curF(); return true; } return false; } if (k === 'ok') { if (x === 1) NV.siteTap(cx, cy); return true; } if (!x) return true; if (mode === 'cine') { clearTimeout(idle); idle = setTimeout(hideBar, 5000); }
      const s = 14 + Math.min(46, x * 4), M = { up: [0, -s], down: [0, s], left: [-s, 0], right: [s, 0] }[k]; if (M) { if (k === 'up' && x === 1 && cy < bar.getBoundingClientRect().height + 8) { focusFirst(bar); return true; } moveC(M[0], M[1]); return true; } if (k === 'menu') { focusFirst(bar); return true; } if (k === 'chdown' || k === 'ff') { NV.siteScroll(300); return true; } if (k === 'chup' || k === 'rew') { NV.siteScroll(-300); return true; } return false; },
    /** Les fenetres (menus, Orbite) s'affichent par-dessus la page du site. */
    over(on) { if (!raw()) return; if (on) { document.body.classList.add('clear'); NV.siteMode('over', bar.getBoundingClientRect().height); } else { document.body.classList.toggle('clear', TV); apply(); } },
    immersive(b) { bar.style.display = b ? 'none' : ''; apply(); NV.video(b); }, home() { goHome(); },
    show() { cur = v; if (mode === 'cine') { mode = 'beau'; } fresh = !raw(); draw(); apply(); }, hide() { clearTimeout(idle); H.cursor = null; document.body.classList.remove('clear'); NV.siteMode('hidden', 0); }, close() { if (mode === 'cine') NV.video(false); dead = true; n++; cur = null; NV.siteClose(); } };
  const curF = () => { document.querySelectorAll('.on').forEach(e => e.classList.remove('on')); focus(curs, true); };
  open(v); go(url); if (raw()) apply();
}

/** Evenements des sites mHub (API publique window.mhub). */
window.onMhub = (op, a) => {
  if (op === 'ask') { const ok = S.set.mhubOk = S.set.mhubOk || {}; if (ok[a]) return NV.mhubAllow(a, true); let said = 0; const m = modal('Accès réseau pour ' + a, [h('p', null, 'Ce site mHub demande à charger du contenu depuis d’autres serveurs. Autorise-le seulement si tu lui fais confiance. Ton réseau local et tes sources restent hors de portée.'), h('div.btns', null, h('div.btn', { on: () => { said = 1; m._close(true); NV.mhubAllow(a, false); } }, 'Refuser'), h('div.btn.pri', { on: () => { said = 1; m._close(true); ok[a] = 1; save(); NV.mhubAllow(a, true); }, 'data-first': '' }, 'Autoriser'))], { cancel: () => said || NV.mhubAllow(a, false) }); return; }
  if (!cur) return; if (op === 'immersive') cur.immersive(!!a); else if (op === 'exit') cur.home(); else if (op === 'opensearch') prompt1('Rechercher', '', q => q && NV.siteEvent('__lumoraSearch', JSON.stringify(q)));
};
