// Ecrans 1 a 4, 7, 9, 11, 12 : profils, accueil, fiche, sources, reglages, sites, recherche, listes.
import * as c from './core.js';
import { open, back, menu, modal, ask, prompt1, pin, guard, adult, focus, focusFirst, focused, top, edit, move, keep } from './nav.js';
import { C, G, onChange, groups, search, details, seasons, loadSource, loadAll, rebuild, onAir, srcOf, past, resolve, resync, syncedAt } from './catalog.js';
import { KIND, guess, parseM3U } from './sources.js';
import { play } from './player.js';
import { openSite, siteCache, beauOff, setBeau } from './browser.js';
import { orbite, worlds, bubble, hue, X, goHome } from './orbite.js';
import { regie, sortInto, editor } from './regie.js';
import { look, mhSearch } from './mhubsrc.js';
import { showLive } from './live.js';
import { showPair, showPhoneRemote } from './pairing.js';
import { supportMenu, supportName, mailSupport, openLinkedIn, AUTHOR, EDITOR, MAIL, LINKEDIN } from './support.js';
import { checkUpdate } from './update.js';
const { h, $, icon, img, art, S, TV, NV, INFO, toast, alive, put, drop, save, hm, now, dur, norm, host, uid, pr } = c;
const adultGate = f => adult(alive(S.profiles), f);

// ---------- cartes
export function card(it, o) {
  o = o || {}; const p = c.progOf(it.id), w = o.wide;
  const e = h('div.card', { cls: w ? 'wide' : '', key: it.id, on: () => o.go ? o.go(it) : openItem(it), hold: () => itemMenu(it), focus: o.focus ? () => o.focus(it) : null },
    img(it.p, it.k === 'episode' ? it.show : it.n), o.rank ? h('span.rank', null, o.rank) : null, h('div.cap', null, it.k === 'episode' ? it.show : it.n, it.k === 'episode' ? h('small', null, 'S' + it.se + ':E' + it.ep) : null));
  if (p && p.dur && it.k !== 'live') e.appendChild(h('div.bar', null, h('i', { style: 'width:' + Math.min(100, p.pos / p.dur * 100) + '%' })));
  return e;
}
export function chan(it, list) {
  const a = onAir(it), f = c.isFav(it.id);
  return h('div.chan', { key: it.id, on: () => play({ item: it, list }), hold: () => itemMenu(it, list), focus: null }, h('div.ch1', null, img(it.p, it.n, 'logo'), h('b', null, it.n), h('i.live')), h('small', null, a.cur ? a.cur[2] : (f ? '★ ' : '') + it.g),
    h('div.bar', null, h('i', { style: 'width:' + (a.cur ? (now() - a.cur[0]) / (a.cur[1] - a.cur[0]) * 100 : 0) + '%' })));
}
export function section(name, kids, all) { return h('div.sec', null, h('div.sh', null, h('h3', null, name), all ? h('span.all', TV ? null : { on: all }, 'Tout voir ›') : null), h('div.row', null, kids, all && TV ? h('div.card.more', { on: all }, h('span', null, 'Tout voir')) : null)); }
export function openItem(it, list) {
  if (it.k === 'live') return play({ item: it, list: list || C.live.filter(x => x.g === it.g && x.sid === it.sid) });
  if (it.k === 'site') return openSite(it.u, it); if (it.k === 'file') return play({ item: it }); detail(it);
}
export function itemMenu(it, list) {
  const L = it.k === 'live', p = c.progOf(it.id), base = it.k === 'episode' ? { k: 'series', id: it.shid, sid: it.sid, n: it.show, p: it.p, xid: undefined } : it;
  menu(it.k === 'episode' ? it.show : it.n, [[L ? 'Regarder' : 'Ouvrir', () => openItem(it, list), 0], L ? [c.isFav(it.id) ? 'Retirer des favoris' : 'Ajouter aux favoris', () => { c.toggleFav(it); refresh(); }] : [c.inList(base.id) ? 'Retirer de Ma liste' : 'Ajouter à Ma liste', () => { c.toggleList(base); refresh(); }],
    it.k === 'episode' || it.k === 'site' || it.k === 'link' ? null : ['Mettre dans ma catégorie', () => sortInto(it)], L && it.cu ? ['Replay', () => replays(it)] : null, L ? ['Voir dans le guide', () => showLive('guide', it)] : null, !L && p ? ['Retirer de « Continuer à regarder »', () => { c.delProg(it.id); refresh(); }] : null, dlOk(it) ? ['Télécharger', () => download(it)] : null]);
}
export async function replays(it) {
  toast('Recherche des programmes…'); let p = []; try { p = await past(it); } catch (e) { } if (!p.length) return toast('Aucun replay dans le guide pour cette chaîne');
  modal('Replay — ' + it.n, p.slice(0, 150).map(x => h('div.mi', { on: () => play({ item: it, prog: x }) }, x[2] || 'Programme', h('small', null, new Date(x[0] * 1000).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }) + ' • ' + hm(x[0]) + ' – ' + hm(x[1])))), { cls: 'menu wide' });
}
export const refresh = () => { const v = top(); if (v && v.draw) v.draw(); };

// ---------- ecran 1 : profils
const COL = ['#ff3b5c', '#8b5cf6', '#f5b942', '#2ed573', '#2080d0', '#e0673a'];
export function profiles(first) {
  const el = h('div.view.profs', null, h('div.blob1'), h('div.blob2')); const v = { el, back: () => first ? (NV.quit(), true) : false, draw() {
    el.querySelectorAll('.pw').forEach(e => e.remove()); const L = alive(S.profiles);
    const w = h('div.pw', null, h('img.plogo', { src: 'logo.svg' }), h('div.brand', null, 'LUMORA'), h('h1', null, L.length ? 'Qui regarde ?' : 'Bienvenue'),
      h('div.plist.row', null, L.map(p => h('div.prof', { on: () => pick(p), hold: () => guard(p, () => editProfile(p, () => v.draw())), 'data-first': p.id === S.pid ? '' : null }, h('div.av', { style: 'background:' + p.color }, p.name[0].toUpperCase()), h('span', null, p.name, p.pin ? icon('lock') : null))),
        L.length < 4 ? h('div.prof', { on: () => { const go = () => editProfile(null, () => v.draw()); S.pid && pr().kid ? adultGate(go) : go(); } }, h('div.av.plus', null, '+'), h('span', null, 'Ajouter')) : null),
      h('p.dim', null, L.length ? (TV ? 'Choisis ton profil avec la télécommande (OK)' : 'Touche ton profil') : 'Crée ton premier profil pour commencer'), L.length ? h('p.dim', null, 'Chaque profil garde son historique et sa liste. Appui long : modifier.') : null);
    el.appendChild(w); focusFirst(el);
  } };
  const pick = p => guard(p, () => { S.pid = p.id; save(); rebuild(); home(); }); v.draw(); open(v, { root: true });
}
// ---------- Mes univers : chaque source et chaque site a sa tuile sur l'accueil
export function dock() {
  const W = worlds(), t = W.map(w => { const c2 = hue(w); return h('div.uni', { key: 'u' + w.id, on: w.go, hold: () => worldMenu(w), style: 'background:linear-gradient(135deg,' + c2[0] + ',' + c2[1] + ')' }, h('i.o1'), h('i.o2'), h('div.ut', null, bubble(w), h('span.ty', null, w.t)), h('b', null, w.name), h('small', null, h('i.dot', { cls: w.st }), w.sub), syncDot(w.o)); });
  const e = section('Mes univers', t.concat(h('div.uni.plus', { key: 'uplus', on: () => addAny() }, h('div.bub', null, '+'), h('b', null, 'Ajouter'), h('small', null, 'IPTV, site ou mHub')))); e.classList.add('dock'); return e;
}
/** Petit cercle « actualiser » sur la tuile d'une source IPTV : la seule facon de la resynchroniser. */
const syncDot = s => !s || !S.sources[s.id] ? null : h('div.usync' + ((C.state[s.id] || {}).s === 'wait' ? '.turn' : ''), { on: () => resync(s), title: 'Actualiser ' + s.name }, icon('sync'));
const since = t => { if (!t) return 'jamais synchronisée'; const d = (Date.now() - t) / 60000; return 'actualisée ' + (d < 2 ? 'à l’instant' : d < 60 ? 'il y a ' + Math.round(d) + ' min' : d < 1440 ? 'il y a ' + Math.round(d / 60) + ' h' : 'le ' + new Date(t).toLocaleDateString('fr-FR')); };
const worldMenu = w => w.t === 'Site' || (w.t === 'mHub' && S.sites[w.id]) ? siteMenu(w.o) : menu(w.name, [['Ouvrir', w.go], ['Ses catégories', () => editor('live', w.o)], ['Actualiser', () => loadSource(w.o, true)], ['Modifier', () => addSource(w.o.type, w.o)], ['Supprimer', () => delSource(w.o)], ['Gérer mes sources', () => sourcesView()]]);
/** Page d'une source : son propre accueil, a ses couleurs. */
export function univers(s) {
  const c2 = hue(s), body = h('div.rows'), hd = h('div.uh', { style: 'background:linear-gradient(120deg,' + c2[0] + ',' + c2[1] + ' 60%,#0b0d14)' }), el = h('div.view.scroll.pg.univ', null, hd, body); let off = 0;
  const v = { el, draw() { keep(el, paint); }, show() { v.draw(); }, close() { off = 1; } };
  const paint = () => {
    s = S.sources[s.id] || s; const d = C.by[s.id] || { live: [], movies: [], series: [] }, x = C.state[s.id] || { s: 'wait' }, mine = L => L.filter(i => i.sid === s.id), lv = mine(C.live), mv = mine(C.movies), se = mine(C.series); hd.textContent = ''; body.textContent = '';
    hd.appendChild(h('i.o1')); hd.appendChild(h('i.o2')); hd.appendChild(h('div.uhb', null, h('div.ib', { on: () => back() }, icon('back')), h('div.ib', { on: () => goHome(), hold: () => orbite() }, icon('home')), h('div.ib', { on: () => orbite() }, h('img', { src: 'logo.svg' }))));
    hd.appendChild(h('div.uhi', null, bubble(worlds().filter(w => w.id === s.id)[0] || s), h('div', null, h('h1', null, s.name), h('small', null, x.s === 'ok' ? [lv.length ? lv.length + ' chaînes' : 0, mv.length ? mv.length + ' films' : 0, se.length ? se.length + ' séries' : 0, x.exp ? 'expire le ' + new Date(x.exp * 1000).toLocaleDateString('fr-FR') : 0].filter(Boolean).join(' • ') || (x.helper ? 'Cette extension fournit des liens aux autres' : '') : x.m || 'Analyse en cours…'))));
    hd.appendChild(h('div.btns.row', null, lv.length ? h('div.btn.wh', { on: () => showLive('channels', null, s), 'data-first': '' }, icon('tv'), 'Toutes les chaînes') : null, lv.length ? h('div.btn', { on: () => showLive('guide', null, s) }, 'Guide TV') : null, mv.length ? h('div.btn', { on: () => regie('movies', s) }, 'Films') : null, se.length ? h('div.btn', { on: () => regie('series', s) }, 'Séries') : null, h('div.btn', { on: () => loadSource(s, true) }, x.s === 'ok' || x.s === 'wait' ? 'Actualiser' : 'Réessayer'), x.s === 'ok' || x.s === 'wait' ? null : h('div.btn', { on: () => addSource(s.type, s) }, 'Modifier')));
    const add = z => body.appendChild(z), res = c.resume().filter(i => i.item.sid === s.id); if (x.s === 'wait' && !lv.length && !mv.length) add(h('div.spin.in', null, h('i')));
    if (res.length) add(section('Reprendre', res.slice(0, 20).map(i => card(i.item, { go: quick })))); if (lv.length) { const on = lv.filter(i => onAir(i).cur), L = (on.length ? on : lv).slice(0, 18); add(section('En direct maintenant', L.map(i => chan(i, lv)), () => showLive('channels', null, s))); }
    const by = L => { const m = new Map(); L.forEach(i => { const a = m.get(i.g); a ? a.push(i) : m.set(i.g, [i]); }); return Array.from(m); }; by(mv).concat(by(se)).slice(0, 24).forEach(g => add(section(g[0], g[1].slice(0, 20).map(i => card(i)), g[1].length > 20 ? () => grid(g[0], g[1]) : null)));
  };
  onChange(() => { if (off) return false; if (top() === v && !$('.modal')) v.draw(); }); open(v); }
/** Un seul champ pour tout : Lumora reconnait playlist, compte Xtream, extension mHub, flux ou site. */
export function addAny() { adultGate(() => {
  const st = h('p.dim', null, 'Playlist M3U, compte IPTV, extension mHub, flux ou site : Lumora reconnaît le lien toute seule.'), i = h('input', { placeholder: 'Colle ton lien ici', type: 'url', 'data-f': '', autocomplete: 'off', autocapitalize: 'off', spellcheck: false }); let busy = 0;
  const go = async () => {
    let u = i.value.trim(); if (!u || busy) return; if (!/^https?:\/\//i.test(u)) u = (/^(localhost|\d+\.\d+\.\d+\.\d+)/.test(u) || /:\d+/.test(u) ? 'http://' : 'https://') + u; if (!host(u)) return toast('Adresse incomplète'); const p = u.split('?')[0], g = guess(u);
    if (g) { m._close(true); return saveSource(Object.assign(g, { name: '' })); } if (/\.m3u$/i.test(p) || /[?&](type|output)=m3u/i.test(u)) { m._close(true); return saveSource({ type: 'm3u', url: u, name: '' }); } if (/\.(m3u8|mpd|mp4|mkv|webm|ts)$/i.test(p)) { m._close(true); return saveSource({ type: 'link', url: u, name: decodeURIComponent(p.split('/').slice(-1)[0]) }); }
    busy = 1; st.textContent = 'Je regarde ce qu’il y a à cette adresse…'; let r = null, er = ''; try { r = await look(u); } catch (e) { er = e.message; } busy = 0; if (!document.contains(m)) return; if (r) { m._close(true); return pickMhub(r); } if (er) toast(er);
    m._close(true); if (!alive(S.sites).some(x => host(x.u) === host(u))) put(S.sites, uid(), { name: /^[\d.]+$/.test(host(u)) ? host(u) : host(u).split('.').slice(-2)[0].replace(/^./, x => x.toUpperCase()), auto: 1, u, ic: '', at: Date.now() }); openSite(u);
  };
  i._enter = go; const m = modal('Ajouter un univers', [i, st, h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: go }, 'Ajouter')), h('div.lab', null, 'Ou choisis le type'), h('div.chips.tight', null, [['Xtream Codes', 'xtream'], ['Portail Stalker', 'stalker'], ['Fichier M3U', 'm3u'], ['Extension mHub', 'mhub']].map(t => h('div.chip', { on: () => { m._close(true); addSource(t[1]); } }, t[0])))]); if (!TV) setTimeout(() => edit(i), 80);
}); }
/** Une adresse mHub peut donner une extension, ou une liste ou l'utilisateur choisit. */
export function pickMhub(r) {
  const addOne = a => { if (alive(S.sources).some(s => s.type === 'mhub' && s.url === a.url)) return; saveSource({ type: 'mhub', url: a.url, name: a.name, ic: a.ic || '' }); };
  if (r.addon) { const f = r.addon.fields.filter(x => !x.optional); return f.length ? mhubCfg(r.addon, f, addOne) : addOne(r.addon); }
  if (!r.list.length) return toast('Cette liste mHub est vide'); const on = {}; r.list.forEach((a, i) => { if (a.on) on[i] = 1; });
  const m = modal(r.name, [h('p.dim', null, 'Choisis les extensions à ajouter.'), r.list.map((a, i) => tog(a.name, a.desc, !!on[i], v => { on[i] = v; })), h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: () => { const L = r.list.filter((a, i) => on[i]); if (!L.length) return toast('Coche au moins une extension'); m._close(true); L.forEach(addOne); } }, 'Ajouter'))]);
}
function mhubCfg(a, f, ok) { const I = f.map(x => h('input', { placeholder: x.name, type: x.type === 'secret' ? 'password' : 'text', 'data-f': '', autocomplete: 'off' })); const m = modal('Réglages de ' + a.name, [f.map((x, i) => [h('div.lab', null, x.name + (x.help ? ' — ' + x.help : '')), I[i]]), h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: () => { const v = {}; f.forEach((x, i) => { if (I[i].value.trim()) v[x.id] = I[i].value.trim(); }); m._close(true); saveSource({ type: 'mhub', url: a.url, name: a.name, ic: a.ic || '', aid: a.aid, cfg: v }); } }, 'Enregistrer'))]); }

function editProfile(p, done) {
  const n = p || { name: '', color: COL[alive(S.profiles).length % 6], kid: false, pin: '', age: 0 }, id = p ? p.id : uid(), d = Object.assign({}, n); let m;
  const i = h('input', { value: d.name, placeholder: 'Prénom', maxLength: 14, 'data-f': '', autocomplete: 'off' });
  const cols = h('div.cols.row', null, COL.map(x => h('div.col', { style: 'background:' + x, cls: x === d.color ? 'sel' : '', on: e => { d.color = x; cols.querySelectorAll('.col').forEach(y => y.classList.toggle('sel', y === e)); } })));
  const kid = tog('Profil enfant', 'Masque les catégories pour adultes, protège sources et réglages', d.kid, v => d.kid = v), pb = h('div.set', { on: () => d.pin ? (d.pin = '', lab()) : pin('Nouveau code à 4 chiffres', x => { d.pin = NV.sha(id + ':' + x); lab(); }) }), lab = () => { pb.textContent = ''; pb.appendChild(h('div', null, h('b', null, d.pin ? 'Retirer le code' : 'Protéger par un code'), h('small', null, d.pin ? 'Code actif' : 'Demandé à l’ouverture du profil'))); }; lab();
  const ok = () => { d.name = i.value.trim(); if (!d.name) return toast('Donne un nom au profil'); put(S.profiles, id, d); m._close(true); done(); };
  m = modal(p ? 'Modifier le profil' : 'Nouveau profil', [i, h('div.lab', null, 'Couleur'), cols, kid, pb, h('div.btns', null, p && alive(S.profiles).length > 1 ? h('div.btn', { on: () => { m._close(true); ask('Supprimer ' + p.name + ' ?', 'Son historique et sa liste seront effacés.', 'Supprimer', () => { drop(S.profiles, id); ['prog', 'list', 'fav'].forEach(k => delete S[k][id]); if (S.pid === id) S.pid = null; save(); done(); }); } }, 'Supprimer') : h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: ok }, 'Enregistrer'))]);
}
export function tog(n, sub, val, f) { const e = h('div.set', { on: () => { val = !val; e.classList.toggle('yes', val); const r = f(val); if (r === false) { val = !val; e.classList.toggle('yes', val); } }, cls: val ? 'yes' : '' }, h('div', null, h('b', null, n), sub ? h('small', null, sub) : null), h('i.sw')); return e; }

// ---------- ecran 2, 3, 12 : accueil
export function home() {
  const hero = h('div.hero'), rows = h('div.rows'), el = h('div.view.home.scroll', null, TV ? null : h('div.mtop', null, h('div.ml', { on: () => orbite() }, h('img', { src: 'logo.svg' }), h('b', null, 'LUMORA')), h('span.flex'), h('div.ib', { on: () => showPhoneRemote() }, icon('phone')), h('div.avs', { on: () => menu(pr().name, [['Changer de profil', () => profiles()], ['Mes sites', () => sitesView()], ['Sources', () => sourcesView()], ['Télécommande TV', () => showPhoneRemote()], ['Réglages', () => settings()]]), style: 'background:' + pr().color }, pr().name[0].toUpperCase())), TV ? null : h('div.fake', { on: () => searchView() }, icon('search'), 'Rechercher un film, une série…'), hero, rows);
  let hot = null, ht, ver = -1, rv = -1;
  if (window.LumoraDev) window.LumoraHero = it => setHero(it);
  const heroItems = () => { const r = c.resume()[0], L = [], lv = c.favs()[0] || (c.recentLive()[0] || {}).item || C.live.filter(x => onAir(x).cur)[0]; const best = C.movies.filter(m => m.p && m.r >= 6).slice(0, 400).sort((a, b) => (b.ad || 0) - (a.ad || 0)); if (r) L.push(r.item); if (lv) L.push(lv); best.slice(0, 4).forEach(x => L.push(x)); if (!L.length) L.push(C.movies[0] || C.series[0] || C.live[0]); return L.filter(Boolean); };
  const heroName = n => String(n || '').replace(/^\s*(\[[A-Z]{2,4}\]|\(?[A-Z]{2,4}\)?\s*[|┃])\s*/, '');
  const setHero = async it => {
    hot = it; hero.textContent = ''; if (!it) return; const live = it.k === 'live', a = live ? onAir(it).cur : null, p = c.progOf(it.id);
    const bg = h('div.hbg', null, img(it.bg || it.p, it.n)), pl = h('p.plot', null, live ? '' : it.plot || ''), meta = h('div.meta', null, live ? (a ? hm(a[0]) + ' – ' + hm(a[1]) + (it.cu ? ' • Replay ' + it.cu + ' jours' : '') : it.g) : [it.y, it.k === 'series' ? 'Série' : null, it.genre || it.g, it.r ? 'Note ' + (+it.r).toFixed(1).replace('.', ',') : null].filter(Boolean).join(' • '));
    hero.appendChild(bg); hero.appendChild(h('div.hin', null, h('div.tag', null, live ? '● EN DIRECT • MAINTENANT' : p ? 'REPRENDRE' : it.k === 'series' ? 'SÉRIE' : it.k === 'site' ? 'MES SITES' : 'FILM'), (() => { const t = heroName(it.k === 'episode' ? it.show : it.n); return h('h1' + (t.length > 34 ? '.long' : ''), null, t); })(), live && a ? h('p.plot', null, a[2]) : null, meta, pl,
      live && a ? h('div.bar', null, h('i', { style: 'width:' + (now() - a[0]) / (a[1] - a[0]) * 100 + '%' })) : null,
      h('div.btns.row', null, h('div.btn.pri', { on: () => live ? openItem(it) : quick(it), 'data-first': '' }, icon('play'), live ? 'Regarder' : 'Lecture'), live ? h('div.btn', { on: () => showLive('guide', it) }, 'Guide TV') : it.k === 'site' ? null : h('div.btn', { on: e => { const s = it.k === 'episode' ? { k: 'series', id: it.shid, sid: it.sid, n: it.show, p: it.p } : it; e.textContent = c.toggleList(s) ? '✓ Ma liste' : '+ Ma liste'; } }, c.inList(it.shid || it.id) ? '✓ Ma liste' : '+ Ma liste'), live ? h('div.btn', { on: e => e.textContent = c.toggleFav(it) ? '★ Favori' : '+ Favori' }, c.isFav(it.id) ? '★ Favori' : '+ Favori') : it.k === 'site' ? null : h('div.btn', { on: () => detail(it) }, 'Infos'))));
    if (!live && it.k === 'movie' && !it._d) { it._d = 1; const d = await details(it); if (d.plot) it.plot = d.plot.slice(0, 400); if (d.bg) it.bg = d.bg; if (d.y) it.y = d.y; if (hot === it) { pl.textContent = it.plot || ''; if (d.bg) { bg.textContent = ''; bg.appendChild(img(d.bg, it.n)); } } }
  };
  const foc = it => { if (!S.set.preview) return; clearTimeout(ht); ht = setTimeout(() => { if (top() === v && focused() && focused().closest('.rows')) setHero(it); }, 700); };
  const v = { el, side: 'home', draw() { const em = !!el.querySelector('.empty'), k0 = keep(el, paint); if (em && !el.querySelector('.empty')) return focusFirst(el); if (!k0 && (!focused() || !document.contains(focused()))) focusFirst(el); }, show(b) { if (!b || ver !== C.ver || rv !== c.rev.n) v.draw(); }, close() { clearTimeout(ht); off = true; } };
  const paint = () => {
    rv = c.rev.n; const inRows = focused() && rows.contains(focused()) && focused().closest('.sec'), any = C.live.length + C.movies.length + C.series.length + alive(S.sites).length; ver = C.ver;
    rows.textContent = ''; const add = x => rows.appendChild(x), src = alive(S.sources);
    if (!any) {
      hero.textContent = ''; const w = C.loading || src.some(s => (C.state[s.id] || {}).s === 'wait'), bad = src.filter(s => /err|exp/.test((C.state[s.id] || {}).s));
      add(h('div.empty', null, h('img', { src: 'logo.svg' }), h('h1', null, w ? 'Chargement de tes sources…' : bad.length ? 'Source indisponible' : 'Ton écran, tes sources.'), h('p.dim', null, w ? 'La première analyse peut prendre une minute.' : bad.length ? bad.map(s => s.name + ' : ' + C.state[s.id].m).join(' • ') : 'Lumora est un lecteur : ajoute ta playlist, ton compte IPTV ou un site que tu utilises déjà.'),
        w ? h('div.spin.in', null, h('i')) : h('div.btns', null, h('div.btn.pri', { on: () => bad.length ? sourcesView() : addAny(), 'data-first': '' }, icon('plus'), bad.length ? 'Gérer les sources' : 'Ajouter un lien'), h('div.btn', { on: () => bad.length ? addAny() : sourcesView() }, bad.length ? 'Ajouter un lien' : 'Autres types de source')))); return;
    }
    if (!hot || (hot.sid && S.sources[hot.sid] && S.sources[hot.sid].del) || !hero.firstChild || (hot.k === 'live' && !inRows)) { const L = heroItems(); setHero(L[Math.floor(Date.now() / 3.6e6) % Math.min(L.length, 3)] || L[0]); }
    const res = c.resume(), F = { focus: TV ? foc : null }, lv = c.favs().filter(x => S.sources[x.sid] && !S.sources[x.sid].del);
    add(dock());
    if (res.length) add(section('Continuer à regarder', res.slice(0, 20).map(x => card(x.item, { wide: !TV, go: quick, focus: F.focus }))));
    if (C.live.length) { const s = {}, L = lv.concat(c.recentLive().map(x => x.item), C.live.filter(x => onAir(x).cur), C.live).filter(x => S.sources[x.sid] && !S.sources[x.sid].del && !s[x.id] && (s[x.id] = 1)).slice(0, 18); add(section('En direct maintenant', L.map(x => chan(x, L)), () => showLive('channels'))); }
    const ml = c.myList(); if (ml.length) add(section('Ma liste', ml.slice(0, 20).map(x => card(x, F)), ml.length > 20 ? () => listView() : null));
    alive(S.sites).forEach(s => { const k = beauOff(s.u) || s.mh ? [] : siteCache(s); if (k.length) add(section('Sur ' + s.name, k.slice(0, 20).map(x => card(x, F)), () => openSite(s.u, s))); });
    const nw = C.movies.concat(C.series).filter(x => x.ad); if (nw.length) { nw.sort((a, b) => b.ad - a.ad); add(section('Ajouts récents', nw.slice(0, 20).map(x => card(x, F)), () => grid('Ajouts récents', nw.slice(0, 500)))); }
    if (S.set.top10) { const t = C.movies.concat(C.series).filter(x => x.r > 0 && x.p); if (t.length >= 10) { t.sort((a, b) => b.r - a.r); add(section('Top 10 de tes sources', t.slice(0, 10).map((x, i) => card(x, { rank: i + 1, focus: F.focus })))); } }
    const gs = []; const A = groups('movies'), B = groups('series'); for (let i = 0; i < Math.max(A.length, B.length) && gs.length < 14; i++) { if (A[i]) gs.push(A[i]); if (B[i]) gs.push(B[i]); }
    gs.forEach(g => add(section(g[0], g[1].slice(0, 20).map(x => card(x, F)), g[1].length > 20 ? () => regie(g[2].key.split('|')[0], null, g[2].key) : null)));
    if (A.length + B.length > gs.length) add(section('Toutes les catégories', A.concat(B).slice(gs.length, 60).map(g => h('div.chip', { on: () => grid(g[0], g[1]) }, g[0]))));
  };
  let off = false, dt; onChange(() => { if (off) return false; if (top() !== v) return; clearTimeout(dt); dt = setTimeout(() => { if (!off && top() === v && ver !== C.ver) v.draw(); }, 300); });
  open(v, { root: true });
}
/** Lecture directe : reprend un film, ou l'episode en cours d'une serie. */
async function quick(it) {
  if (it.k === 'episode') { let q = [it]; try { const s = await seasons({ k: 'series', id: it.shid, sid: it.sid, n: it.show, xid: (C.series.filter(x => x.id === it.shid)[0] || {}).xid }); q = flat(s); } catch (e) { } return play({ item: q.filter(x => x.id === it.id)[0] || it, queue: q }); }
  if (it.k === 'series') return detail(it); if (it.k === 'live') return openItem(it); if (it.k === 'site') return it.v ? play({ item: it, direct: { url: it.v } }) : openSite(it.u, it); play({ item: it });
}
const flat = s => [].concat(...Object.keys(s).map(Number).sort((a, b) => a - b).map(k => s[k]));

// ---------- ecran 4 : fiche
export async function detail(it) {
  if (it.k === 'episode') it = C.series.filter(x => x.id === it.shid)[0] || { k: 'series', id: it.shid, sid: it.sid, n: it.show, p: it.p };
  const bg = h('div.dbg', null, img(it.bg || it.p, it.n)), info = h('div.dinfo'), eps = h('div.eps'), el = h('div.view.det', null, bg, h('div.scroll.dsc', null, h('div.bks', null, h('div.ib.bk', { on: () => back() }, icon('back')), h('div.ib.bk', { on: () => goHome(), hold: () => orbite() }, icon('home'))), info, eps)); let d = {}, SS = null, se = null;
  const queue = () => SS ? flat(SS) : null, nextEp = () => { const q = queue() || []; const last = q.filter(e => c.progOf(e.id)).sort((a, b) => c.progOf(b.id).t - c.progOf(a.id).t)[0]; if (!last) return q[0]; const p = c.progOf(last.id); return p.pos >= p.dur * 0.95 ? q[q.indexOf(last) + 1] || last : last; };
  const go = () => { if (it.k === 'movie') return play({ item: it }); const e = nextEp(); e ? play({ item: e, queue: queue() }) : toast('Épisodes en cours de chargement…'); };
  const draw = () => {
    const was = focused() && info.contains(focused()) ? [].indexOf.call(info.querySelectorAll('[data-f]'), focused()) : -1, p = c.progOf(it.id), ne = SS && nextEp(); info.textContent = '';
    [h('h1', null, it.n), h('div.meta', null, [d.y || it.y, d.len ? Math.floor(d.len / 3600) + ' h ' + c.pad(Math.floor(d.len / 60) % 60) : null, d.genre || it.genre || it.g, d.age, d.v, d.a].filter(Boolean).join(' • ')), d.r ? h('div.note', null, 'Note ' + (+d.r).toFixed(1).replace('.', ',') + '/10') : null,
      h('div.btns.row', null, h('div.btn.wh', { on: go, 'data-first': '' }, icon('play'), it.k === 'movie' ? (p && p.pos > 20 ? 'Reprendre à ' + dur(p.pos) : 'Lecture') : ne ? 'S' + ne.se + ':E' + ne.ep + (c.progOf(ne.id) ? ' — Reprendre' : ' — Lecture') : 'Lecture'), p && p.pos > 20 && it.k === 'movie' ? h('div.btn', { on: () => play({ item: it, at: 0 }) }, 'Depuis le début') : null,
        h('div.btn', { on: () => { c.toggleList(it); draw(); } }, c.inList(it.id) ? '✓ Ma liste' : '+ Ma liste'), d.tr ? h('div.btn', { on: () => NV.browse('https://www.youtube.com/watch?v=' + encodeURIComponent(d.tr)) }, 'Bande-annonce') : null, dlOk(it) ? h('div.btn', { on: () => download(it) }, 'Télécharger') : null),
      h('p.plot', null, d.plot || it.plot || ''), h('div.meta', null, [d.dir ? 'Réalisation : ' + d.dir : null, d.cast ? 'Avec : ' + d.cast : null].filter(Boolean).join(' • '))].forEach(x => x && info.appendChild(x));
    if (was >= 0 || !focused() || !document.contains(focused())) focus(info.querySelectorAll('[data-f]')[Math.max(0, was)]);
  };
  const drawE = () => {
    eps.textContent = '';
    if (it.k === 'series') { if (!SS) { eps.appendChild(h('div.spin.in', null, h('i'))); return; } const ks = Object.keys(SS).map(Number).sort((a, b) => a - b); if (!ks.length) { eps.appendChild(h('p.dim', null, 'Aucun épisode dans cette source.')); return; } if (se == null) se = (nextEp() || {}).se || ks[0];
      eps.appendChild(h('div.row.tabs', null, ks.map(k => h('div.chip', { on: () => { se = k; drawE(); focus(eps.querySelector('.chip.sel')); }, cls: k === se ? 'sel' : '' }, 'Saison ' + k))));
      SS[se].forEach(e => { const p = c.progOf(e.id); eps.appendChild(h('div.ep', { on: () => play({ item: e, queue: queue() }), hold: () => menu(e.n, [['Lecture', () => play({ item: e, queue: queue() })], ['Depuis le début', () => play({ item: e, queue: queue(), at: 0 })], dlOk(e) ? ['Télécharger', () => download(e)] : null]) }, img(e.p, e.n + e.ep), h('div', null, h('b', null, e.ep + '. ' + e.n), h('small', null, [e.len ? Math.round(e.len / 60) + ' min' : null, p && p.pos >= p.dur * 0.95 ? 'Vu' : p ? 'Reste ' + Math.ceil((p.dur - p.pos) / 60) + ' min' : null, e.plot].filter(Boolean).join(' • ').slice(0, 160)), p ? h('div.bar', null, h('i', { style: 'width:' + p.pos / p.dur * 100 + '%' })) : null))); }); }
    const sim = (it.k === 'movie' ? C.movies : C.series).filter(x => x.g === it.g && x.id !== it.id).slice(0, 16); if (sim.length) eps.appendChild(section('Similaires', sim.map(x => card(x))));
  };
  const v = { el, draw, show(b) { draw(); drawE(); } }; open(v);
  if (it.k === 'series') seasons(it).then(s => { SS = s; const f = C.series.filter(x => x.id === it.id)[0] || it, i = f._info || {}; Object.assign(d, { r: d.r || +i.rating || 0, cast: d.cast || i.cast, dir: d.dir || i.director, plot: d.plot || i.plot }); if (top() === v) { draw(); drawE(); } }).catch(e => { SS = {}; toast(e.message); if (top() === v) drawE(); });
  details(it).then(x => { d = Object.assign({}, d, x); if (x.bg) { bg.textContent = ''; bg.appendChild(img(x.bg, it.n)); } if (top() === v) draw(); });
}

// ---------- listes
export function grid(title, items, o) {
  const g = h('div.grid'), el = h('div.view.scroll.pg', null, h('div.vh', null, h('div.ib.bk', { on: () => back() }, icon('back')), h('div.ib', { on: () => goHome(), hold: () => orbite() }, icon('home')), h('h1', null, title), h('small', null, items.length + ' titres')), g); let n = 0;
  const more = () => { items.slice(n, n + 60).forEach(x => { const i = n++; g.appendChild(card(x, { focus: () => { if (i > n - 24) more(); } })); }); };
  el.addEventListener('scroll', () => { if (el.scrollTop + el.clientHeight * 2 > el.scrollHeight && n < items.length) more(); }); more(); open({ el, show() { const f = g.querySelector('[data-f]'); if (f && !focused()) focus(f); } }); if (TV) focus(g.querySelector('[data-f]'));
}
export function searchView(q) {
  const i = h('input', { placeholder: 'Film, série, chaîne…', value: q || '', 'data-f': '', 'data-first': TV ? '' : null, autocomplete: 'off' }), out = h('div.rows'); let t;
  const run = () => { const r = search(i.value, 40); out.textContent = ''; const n = r.live.length + r.movies.length + r.series.length; if (!i.value.trim()) { const g = groups('movies').concat(groups('series')).slice(0, 40); if (g.length) out.appendChild(h('div.sec', null, h('div.sh', null, h('h3', null, 'Catégories')), h('div.chips', null, g.map(x => h('div.chip', { on: () => grid(x[0], x[1]) }, x[0]))))); return; } if (!n) { out.appendChild(h('p.dim.pad1', null, 'Aucun résultat dans tes sources pour « ' + i.value.trim() + ' ».')); return; } if (r.live.length) out.appendChild(section('Chaînes', r.live.map(x => chan(x, r.live)))); if (r.movies.length) out.appendChild(section('Films', r.movies.map(x => card(x)))); if (r.series.length) out.appendChild(section('Séries', r.series.map(x => card(x)))); };
  let rt; const far = () => { clearTimeout(rt); const q0 = i.value.trim(); if (q0.length < 3 || !alive(S.sources).some(x => x.type === 'mhub')) return; rt = setTimeout(async () => { const L = await mhSearch(q0); if (i.value.trim() !== q0 || !L.length) return; const e = section('Dans tes extensions mHub', L.slice(0, 40).map(x => x.k === 'live' ? chan(x, [x]) : card(x))); out.appendChild(e); }, 900); };
  i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { run(); far(); }, 250); }); i._enter = () => { run(); const f = out.querySelector('[data-f]'); f && focus(f); };
  const el = h('div.view.scroll.pg', null, h('div.vh', null, h('h1', null, 'Recherche')), h('div.sbox', null, icon('search'), i), out); run(); open({ el, side: 'search' }, { root: false, }); if (!TV && !q) setTimeout(() => edit(i), 80); return { set(v) { i.value = v; run(); } };
}
export function listView() {
  const g = h('div.rows'), el = h('div.view.scroll.pg', null, h('div.vh', null, h('h1', null, 'Ma liste')), g);
  const v = { el, side: 'list', draw() { g.textContent = ''; const L = c.myList(), F = c.favs(); if (!L.length && !F.length) g.appendChild(h('div.empty.sm', null, h('p.dim', null, 'Ta liste est vide. Ajoute un film ou une série avec « + Ma liste », ou une chaîne avec un appui long.'), h('div.btn', { on: () => home() }, 'Retour à l’accueil'))); if (F.length) g.appendChild(section('Chaînes favorites', F.map(x => chan(x, F)))); if (L.length) g.appendChild(h('div.sec', null, h('div.sh', null, h('h3', null, 'Films et séries')), h('div.grid', null, L.map(x => card(x))))); }, show() { v.draw(); } }; open(v);
}

// ---------- telechargements : fichiers des sources de l'utilisateur uniquement, jamais depuis un site
export const dlOk = it => (it.k === 'movie' || it.k === 'episode') && !TV && it.sid && S.sources[it.sid] && !S.sources[it.sid].del && /^(mp4|mkv|avi|mov|m4v|webm)$/i.test(it.x || (S.sources[it.sid].type === 'xtream' ? 'mp4' : ''));
export async function download(it) {
  try { const r = await resolve(it); const name = (it.k === 'episode' ? it.show + ' S' + c.pad(it.se) + 'E' + c.pad(it.ep) : it.n) + '.' + (it.x || 'mp4'), id = NV.dl(r.url, name); if (!id) throw 0; S.dls[id] = { id, item: c.slim(it), name }; save(); toast('Téléchargement lancé'); } catch (e) { toast('Téléchargement impossible'); }
}
export function dlView() {
  const g = h('div.lst'), el = h('div.view.scroll.pg', null, h('div.vh', null, h('h1', null, 'Téléchargements')), g); let t;
  const v = { el, side: 'dl', draw() {
    const st = JSON.parse(NV.dls()), ks = Object.keys(S.dls), sig = JSON.stringify([ks, st]); if (sig === v.sig) return; v.sig = sig; const fi = focused() && g.contains(focused()) ? [].indexOf.call(g.querySelectorAll('[data-f]'), focused()) : -1; g.textContent = '';
    if (!ks.length) g.appendChild(h('p.dim.pad1', null, TV ? 'Les téléchargements se font depuis le téléphone, pour regarder hors connexion.' : 'Aucun téléchargement. Ouvre la fiche d’un film ou d’un épisode de ta source, puis « Télécharger ».'));
    ks.forEach(k => { const d = S.dls[k], s = st[k] || [16, 0, 0], pc = s[2] > 0 ? Math.round(s[1] / s[2] * 100) : 0, ok = s[0] === 8; const mb = n => (n / 1048576).toFixed(0) + ' Mo';
      g.appendChild(h('div.ep', { on: () => ok ? play({ item: { k: 'file', id: 'file:' + k, n: d.item.k === 'episode' ? d.item.show + ' — ' + d.item.n : d.item.n, u: s[3], g: 'Téléchargé' } }) : s[0] === 16 ? (NV.dlDel(k), delete S.dls[k], save(), download(d.item).then(() => v.draw())) : 0, hold: () => rm(k) }, img(d.item.p, d.item.n), h('div', null, h('b', null, d.name.replace(/\.\w+$/, '')), h('small', null, ok ? 'Prêt • ' + mb(s[2]) : s[0] === 16 ? 'Échec — toucher pour relancer' : s[0] === 4 ? 'En pause (réseau)' : pc + ' % • ' + mb(s[1])), ok ? null : h('div.bar', null, h('i', { style: 'width:' + pc + '%' }))), h('div.ib', { on: () => rm(k) }, icon('more')))); }); if (fi >= 0) focus(g.querySelectorAll('[data-f]')[fi], true);
  }, show() { v.draw(); clearInterval(t); t = setInterval(() => v.draw(), 1500); }, hide() { clearInterval(t); } };
  const rm = k => ask('Supprimer ce téléchargement ?', S.dls[k].name, 'Supprimer', () => { NV.dlDel(k); delete S.dls[k]; save(); v.draw(); focusFirst(el); }); open(v);
}

// ---------- ecran 7 : sources
const STX = { wait: ['Analyse en cours…', 'mid'], err: ['Erreur', 'ko'], expired: ['Compte expiré', 'ko'], cfg: ['Réglage demandé', 'mid'] };
export function sourcesView() { adultGate(() => {
  const g = h('div'), el = h('div.view.scroll.pg', null, h('div.vh', null, TV ? null : h('div.ib.bk', { on: () => back() }, icon('back')), h('div', null, h('h1', null, 'Sources'), h('p.dim', null, 'Lumora est un lecteur : l’application ne fournit aucun contenu. Utilise tes propres sources légales.'))), g);
  const T = [['m3u', '#ff3b5c', 'M3U / M3U8', 'Lien ou fichier .m3u', 'Chaînes, films et séries'], ['xtream', '#8b5cf6', 'Xtream Codes', 'Serveur + identifiants', 'Direct, VOD et séries'], ['stalker', '#f5b942', 'Stalker / Ministra', 'Portail + adresse MAC', 'Direct et VOD'], ['mhub', '#2583e0', 'Extension mHub', 'Adresse d’une extension', 'ou d’une liste mHub'], ['link', '#2ed573', 'Lien direct', 'm3u8, mpd, ts, mp4', 'Un flux à garder']];
  const v = { el, side: 'src', draw() {
    const fi = focused() && g.contains(focused()) ? [].indexOf.call(g.querySelectorAll('[data-f]'), focused()) : -1; g.textContent = ''; const L = alive(S.sources);
    L.forEach(s => { const x = C.state[s.id] || { s: 'wait' }, k = STX[x.s]; g.appendChild(h('div.ep.src', { on: () => srcMenu(s) }, h('div.sico', null, icon('tv')), syncDot(s), h('div', null, h('b', null, s.name), h('small', null, KIND[s.type][0] + ' • ' + (s.file ? 'fichier importé' : host(s.url)) + (s.type === 'stalker' ? ' • ' + s.mac : '') + ' • ' + since(syncedAt(s.id))), h('small', null, k ? (x.m || k[0]) : [x.live ? x.live + ' chaînes' : 0, x.movies ? x.movies + ' films' : 0, x.series ? x.series + ' séries' : 0, x.exp ? 'expire le ' + new Date(x.exp * 1000).toLocaleDateString('fr-FR') : 0, x.helper ? 'fournit des liens aux autres extensions' : 0].filter(Boolean).join(' • '))), h('i.dot', { cls: k ? k[1] : 'ok' }))); });
    g.appendChild(h('h3.st', null, 'Ajouter une source')); g.appendChild(h('div.scards', null, T.map(t => h('div.scard', { on: () => addSource(t[0]) }, h('i', { style: 'background:' + t[1] }), h('b', null, t[2]), h('small', null, t[3]), h('small', null, t[4])))));
    g.appendChild(h('div.ep.src', { on: () => TV ? showPair() : showPhoneRemote() }, h('div.sico', null, icon('phone')), h('div', null, h('b', null, TV ? 'Ou envoie la source depuis ton téléphone' : 'Envoyer mes sources sur la TV'), h('small', null, TV ? 'QR code ou code à 6 caractères, sur le même Wi-Fi' : 'Appaire la TV puis synchronise profils, sources et listes')))); if (fi >= 0 || !focused() || !document.contains(focused())) focus(g.querySelectorAll('[data-f]')[Math.max(0, fi)]);
  }, show() { v.draw(); }, close() { off = 1; } }; let off = 0; onChange(() => { if (off) return false; if (top() === v && !$('.modal')) v.draw(); }); open(v);
  const srcMenu = s => menu(s.name, [['Actualiser', () => loadSource(s, true)], ['Ses catégories', () => editor('live', s)], ['Modifier', () => addSource(s.type, s)], s.type === 'link' || s.type === 'mhub' ? null : ['Adresse du guide TV (XMLTV)', () => prompt1('Guide TV XMLTV', s.epg || '', u => { put(S.sources, s.id, Object.assign({}, s, { epg: u })); loadSource(S.sources[s.id]); }, { ph: 'Automatique si vide' }), 0, G.state[s.id] === 'ok' ? 'Guide chargé' : G.state[s.id] === 'wait' ? 'Chargement…' : G.state[s.id] === 'err' ? 'Guide indisponible' : 'Aucun guide'], ['Supprimer', () => delSource(s)]]);
}); }
/** Supprime une source apres confirmation (ecran Sources et tuiles « Mes univers »). */
export function delSource(s) { ask('Supprimer ' + s.name + ' ?', 'Ses chaînes, films et séries disparaissent de Lumora. Les favoris de cette source ne seront plus lisibles.', 'Supprimer', () => { drop(S.sources, s.id); delete C.by[s.id]; NV.del('m3u_' + s.id); NV.del('stk_' + s.id); rebuild(); toast(s.name + ' supprimée'); }); }
export function addSource(type, s) {
  const o = s || {}, F = {}; let m, file = null; const I = (k, l, ph, t) => [h('div.lab', null, l), F[k] = h('input', { value: o[k] || '', placeholder: ph || '', type: t || 'text', 'data-f': '', autocomplete: 'off', autocapitalize: 'off', spellcheck: false })];
  const mac = () => { const x = NV.sha(INFO.model + (S.set.devId || (save(), S.set.devId = uid()))); return ('00:1A:79:' + x.slice(0, 2) + ':' + x.slice(2, 4) + ':' + x.slice(4, 6)).toUpperCase(); };
  const kids = [I('name', 'Nom (facultatif)', 'Ma playlist')]; if (type === 'm3u') kids.push(I('url', 'Lien de la playlist', 'https://…/playlist.m3u', 'url'), h('div.set', { on: e => { const f = h('input', { type: 'file' }); f.onchange = () => { const z = f.files[0], r = new FileReader(); if (!z) return; r.onload = () => { file = r.result; e.querySelector('small').textContent = z.name; if (!F.name.value) F.name.value = z.name.replace(/\.\w+$/, ''); }; r.readAsText(z); }; f.click(); } }, h('div', null, h('b', null, 'Importer un fichier'), h('small', null, 'Fichier .m3u de cet appareil'))));
  if (type === 'xtream') kids.push(I('url', 'Serveur', 'http://serveur.exemple:8080', 'url'), I('user', 'Utilisateur'), I('pass', 'Mot de passe', '', 'password')); if (type === 'stalker') kids.push(I('url', 'Adresse du portail', 'http://portail.exemple/c/', 'url'), I('mac', 'Adresse MAC enregistrée chez ton fournisseur')); if (type === 'mhub') kids.push(I('url', 'Adresse de l’extension ou de la liste', 'https://exemple.com/extension', 'url')); if (type === 'link') kids.push(I('url', 'Lien du flux', 'https://…/direct.m3u8', 'url')); if (F.mac && !o.mac) F.mac.value = mac();
  const ok = () => {
    let n = { type, name: F.name.value.trim() }; for (const k in F) if (k !== 'name') n[k] = F[k].value.trim(); if (file) { if (!/#EXT|https?:/.test(file)) return toast('Ce fichier n’est pas une playlist M3U'); n.file = true; n.url = ''; } else if (o.file && !n.url) n.file = true; else { if (n.url && !/^https?:\/\//i.test(n.url)) n.url = 'http://' + n.url; if (!host(n.url)) return toast('Adresse incomplète'); }
    if (type === 'xtream' && (!n.user || !n.pass)) return toast('Il manque l’utilisateur ou le mot de passe'); if (type === 'stalker' && !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(n.mac)) return toast('Adresse MAC incorrecte'); if (n.mac) n.mac = n.mac.toUpperCase();
    if (type === 'mhub') { m._close(true); toast('Lecture de l’extension…'); look(n.url).then(r => { if (!r) return toast('Aucune extension mHub à cette adresse'); if (r.addon) { r.addon.name = n.name || r.addon.name; if (o.id) return r.addon.fields.length ? mhubCfg(r.addon, r.addon.fields.filter(x => !x.optional), () => 0) : saveSource({ type: 'mhub', url: r.addon.url, name: r.addon.name, ic: r.addon.ic }, o.id); } pickMhub(r); }).catch(e => toast(e.message)); return; }
    const g = type === 'm3u' && !file && guess(n.url); if (g) n = Object.assign(g, { name: n.name }); m._close(true); saveSource(n, o.id, file);
  };
  m = modal((s ? 'Modifier : ' : 'Ajouter : ') + KIND[type][0], [kids, h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Annuler'), h('div.btn.pri', { on: ok }, 'Enregistrer'))]);
}
export function saveSource(n, id, file) { id = id || uid(); if (file) NV.set('m3u_' + id, file); n.name = n.name || (n.url ? host(n.url) : 'Playlist'); const old = S.sources[id] || {}; const s = put(S.sources, id, Object.assign({ at: old.at || Date.now(), epg: old.epg }, n)); toast('Analyse de ' + s.name + '…'); loadSource(s, true).then(() => { const x = C.state[id] || {}; toast(x.s === 'ok' ? s.name + ' : prête' : s.name + ' : ' + x.m); const n = x.s === 'ok' ? groups('live', true).filter(g => g[2].sid === id).length : 0; if (!old.id && n > 14 && !$('.modal') && !$('.player')) ask(n + ' catégories de chaînes', 'Garde seulement celles que tu regardes : les autres disparaissent de l’accueil, de la recherche et du zapping. Modifiable à tout moment.', 'Choisir', () => editor('live', S.sources[id])); }); }

// ---------- ecran 11 : mes sites
export function sitesView() {
  const g = h('div.sgrid'), el = h('div.view.scroll.pg', null, h('div.vh', null, TV ? null : h('div.ib.bk', { on: () => back() }, icon('back')), h('div', null, h('h1', null, 'Mes sites'), h('p.dim', null, 'Tes sites de streaming, rangés comme des apps. Aucun site n’est fourni.')), (() => { const f = () => { const L = alive(S.sites); if (!L.length) return toast('Aucun site pour l’instant'); menu('Modifier ou supprimer', L.map(x => [x.name, () => siteMenu(x), 0, host(x.u)])); }; return TV ? h('div.btn.vhb', { on: f }, icon('edit'), 'Modifier ou supprimer') : h('div.ib.vhb', { on: f, title: 'Modifier ou supprimer' }, icon('edit')); })()), g);
  const add = () => prompt1('Adresse du site', '', u => { if (!u) return; openSite(/^https?:\/\//i.test(u) ? u : 'https://' + u); }, { ph: 'https://…', type: 'url' });
  const v = { el, side: 'sites', draw() { const fi = focused() && g.contains(focused()) ? [].indexOf.call(g.children, focused()) : 0; g.textContent = ''; g.appendChild(h('div.site.addb', { on: add }, h('div.big', null, '+'), h('b', null, 'Ajouter un site'), h('small', null, 'Colle une adresse')));
    alive(S.sites).sort((a, b) => a.at - b.at).forEach(s => { const n = siteCache(s).length; const ic = h('div.si', { style: 'background:' + COL[c.hashN(s.name) % 6] }, s.name.slice(0, 2).toUpperCase()); if (s.ic) { const im = new Image(); im.onload = () => { ic.textContent = ''; ic.appendChild(im); }; im.src = s.ic; }
      g.appendChild(h('div.site', { on: () => openSite(s.u, s), hold: () => siteMenu(s) }, ic, h('b', null, s.name), h('small', null, n ? n + ' titres repérés' : host(s.u)), h('small', null, h('i.dot', { cls: beauOff(s.u) && !s.mh ? 'mid' : 'ok' }), s.mh ? ' Site mHub' : beauOff(s.u) ? ' Page du site' : ' Mode Beau'))); }); focus(g.children[Math.max(0, Math.min(fi, g.children.length - 1))]); }, show() { v.draw(); } };
  open(v);
}
function siteMenu(s) {
  const up = (s, o) => { put(S.sites, s.id, Object.assign({}, s, o)); refresh(); }; menu(s.name, [['Ouvrir', () => openSite(s.u, s)], ['Renommer', () => prompt1('Nom du site', s.name, n => n && up(s, { name: n, auto: 0 }))], ['Modifier l’adresse', () => prompt1('Adresse du site', s.u, u => { if (!u) return; u = /^https?:\/\//i.test(u) ? u : 'https://' + u; NV.del('site_' + s.id); up(s, { u }); toast('Adresse modifiée'); }, { ph: 'https://…', type: 'url' })], ['Changer l’icône', () => prompt1('Lien d’une image', s.ic || '', n => up(s, { ic: n }), { ph: 'Vide = initiales' })], s.mh ? null : [beauOff(s.u) ? 'Activer le mode Beau' : 'Désactiver le mode Beau', () => { setBeau(s.u, beauOff(s.u)); refresh(); }], ['Supprimer', () => ask('Supprimer ' + s.name + ' ?', 'Le site disparaît de Lumora et de l’accueil.', 'Supprimer', () => { drop(S.sites, s.id); NV.del('site_' + s.id); refresh(); toast(s.name + ' supprimé'); })]]);
}

// ---------- ecran 9 : reglages
export function settings(tab) { adultGate(() => {
  const st = S.set, body = h('div.sbody.scroll'), nav = h('div.snav'), el = h('div.view.sets', null, h('div.vh', null, h('h1', null, 'Réglages')), h('div.swrap', null, nav, body)); let cur = tab || (TV ? 0 : -1);
  const ch = (n, k, o, sub) => { const e = h('div.set', { on: () => menu(n, o.map(x => [x[1], () => { st[k] = x[0]; save(); lab(); if (k === 'big') document.body.classList.toggle('big', st.big); if (k === 'marge') c.applyMarge(); }, st[k] === x[0]])) }), lab = () => { e.textContent = ''; e.appendChild(h('div', null, h('b', null, n), sub ? h('small', null, sub) : null)); e.appendChild(h('span.val', null, (o.filter(x => x[0] === st[k])[0] || o[0])[1])); }; lab(); return e; };
  const tg = (n, sub, k, f) => tog(n, sub, st[k], v => { st[k] = v; save(); f && f(v); }), act = (n, sub, f, val) => h('div.set', { on: f }, h('div', null, h('b', null, n), sub ? h('small', null, sub) : null), val ? h('span.val', null, val) : null);
  const list = (n, k, ph, sub) => act(n, sub, () => menu(n, [['Ajouter…', () => prompt1(n, '', u => { const x = host(/^https?:/.test(u) ? u : 'http://' + u); if (x && st[k].indexOf(x) < 0) { st[k] = st[k].concat(x); save(); c.pushFilter(); draw(); } }, { ph })]].concat(st[k].map(x => ['Retirer ' + x, () => { st[k] = st[k].filter(y => y !== x); save(); c.pushFilter(); draw(); }]))), String(st[k].length));
  const TABS = [['Compte et profils', () => [act('Changer de profil', 'Actuel : ' + pr().name, () => profiles()), act('Modifier ce profil', 'Nom, couleur, code, contrôle parental', () => guard(pr(), () => editProfile(pr(), draw))), act(TV ? 'Appairer un téléphone' : 'Appairer une TV', 'Même Wi-Fi, sans compte ni serveur externe', () => TV ? showPair() : showPhoneRemote())].concat(Object.keys(S.paired).map(k => act(S.paired[k].name, 'Appairé le ' + new Date(S.paired[k].t).toLocaleDateString('fr-FR') + ' • OK pour retirer', () => ask('Retirer cet appareil ?', S.paired[k].name + ' ne pourra plus piloter la TV.', 'Retirer', () => { delete S.paired[k]; save(); draw(); }))))],
    ['Sources', () => [act('Gérer les sources', alive(S.sources).length + ' source(s)', sourcesView), act('Mes catégories', 'Afficher, masquer, renommer, ordonner, créer', () => editor('live')), act('Tout actualiser', 'Playlists, films et guide TV', () => { loadAll(true); toast('Actualisation lancée'); }), act('Clé TMDB (facultatif)', 'Affiches, résumés et bandes-annonces en français. Clé gratuite à créer sur themoviedb.org', () => prompt1('Clé TMDB', st.tmdb, x => { st.tmdb = x; save(); draw(); }), st.tmdb ? 'Active' : 'Aucune')]],
    ['Lecture', () => [ch('Ma connexion', 'link', [['auto', 'Automatique'], ['faible', 'Faible (3G, Wi-Fi partagé)'], ['rapide', 'Rapide']], (st.bw ? 'Débit mesuré : ' + c.mbs(st.bw) + (c.weak() ? ' • mode connexion faible actif' : '') : 'Mesurée pendant les lectures') + '. Faible : réserve d’avance, images légères, version SD si besoin'), TV ? ch('Aperçu des chaînes', 'pvw', [['auto', 'Automatique'], ['on', 'Toujours'], ['off', 'Jamais']], 'Dans TV en direct, la chaîne choisie se lance en petit. Automatique : coupé si la connexion est faible') : null, TV ? tg('Son de l’aperçu', '', 'pvs') : null, ch('Moteur vidéo', 'engine', [['auto', 'Automatique'], ['web', 'Web'], ['natif', 'Android']], 'Automatique : bascule seul si un flux échoue'), ch('Qualité maximale', 'quality', [['auto', 'Automatique'], ['1080', '1080p'], ['720', '720p'], ['480', '480p (économie de données)']], 'Pour les flux à plusieurs qualités'), ch('Mémoire tampon', 'buffer', [['court', 'Courte (démarrage rapide)'], ['normal', 'Normale'], ['long', 'Longue (réseau instable)']]), ch('Taille des sous-titres', 'subSize', [[0.8, 'Petite'], [1, 'Normale'], [1.3, 'Grande'], [1.6, 'Très grande']])]],
    ['Publicités et traqueurs', () => { const f = JSON.parse(NV.filterInfo()); return [h('div.sint', null, h('h2', null, 'Filtre publicités et traqueurs'), h('p.dim', null, 'Bloque les régies publicitaires et les traqueurs dans le navigateur intégré, jamais le contenu.')), tg('Filtre publicités et traqueurs', 'Activé par défaut', 'ads', c.pushFilter), act('Listes de blocage', f.size.toLocaleString('fr-FR') + ' domaines • ' + (f.updated ? 'mises à jour le ' + new Date(f.updated).toLocaleDateString('fr-FR') : 'liste d’origine') + ' • automatique chaque semaine', () => { NV.filterUpdate(); toast('Mise à jour des listes…'); }, 'Actualiser'),
      tog('Filtrage DNS de l’appareil', 'Option avancée (VpnService). Bloque aussi dans les autres apps, sans serveur externe', f.vpn, v => { NV.vpn(v); }), list('Sites sans filtre', 'allow', 'exemple.com', 'Si un site s’affiche mal'), list('Bloquer un domaine', 'extra', 'pub.exemple.com', 'Une pub passe encore ? Ajoute son domaine'), tg('Journal des blocages', f.blocked + ' blocages depuis l’ouverture', 'log', () => { c.pushFilter(); draw(); }), st.log ? h('p.dim.log', null, f.log.slice(0, 40).join(' • ') || 'Journal vide') : null, h('p.dim', null, h('i.dot.ok'), ' Silencieux : aucune fenêtre, aucune coupure. Désactivable ici à tout moment.')]; }],
    ['Réseau', () => [act('Adresse de cet appareil', TV ? 'Utilisée par la télécommande du téléphone' : '', () => 0, JSON.parse(NV.info()).ip || 'Hors ligne'), TV ? tg('Télécommande par téléphone', 'Serveur local, appareils appairés seulement', 'serve', v => NV.serve(v)) : null, act('Vider le cache réseau', 'Playlists et guides téléchargés', () => { NV.clearCache(); toast('Cache vidé'); })]],
    ['Confidentialité', () => [act('Effacer l’historique', 'Profil ' + pr().name, () => ask('Effacer l’historique ?', 'Les reprises de lecture de ce profil seront perdues.', 'Effacer', () => { Object.keys(S.prog[S.pid] || {}).forEach(k => c.delProg(k)); toast('Historique effacé'); })), act('Déconnecter les sites', 'Supprime cookies et sessions du navigateur', () => ask('Déconnecter tous les sites ?', 'Il faudra te reconnecter sur chaque site.', 'Déconnecter', () => { NV.siteForget(); toast('Sessions supprimées'); })), h('p.dim', null, 'Aucune mesure d’audience. Tes identifiants restent sur tes appareils et ne sont envoyés qu’à ton fournisseur.')]],
    ['Affichage', () => [act('Type d’appareil', c.INFO.sup === 'auto' ? 'Reconnu : ' + (c.INFO.det ? 'TV ou box' : 'téléphone ou tablette') : 'Choisi à la main', () => supportMenu(), supportName(c.INFO.sup)), ch('Taille du texte', 'big', [[false, 'Normale'], [true, 'Grande']]), TV ? ch('Marges de l’écran', 'marge', [[0, 'Aucune'], [3, 'Petites'], [6, 'Grandes']], 'Si les bords de l’image sont coupés par ta TV') : null, tg('Mode Beau pour les sites', 'Réorganise les pages. Coupé : les sites s’ouvrent tels quels', 'beau'), tg('Rangée Top 10', 'Les mieux notés de tes sources, avec numéros', 'top10'), TV ? tg('Aperçu au survol', 'Le bandeau suit la carte choisie', 'preview') : null]],
    ['À propos', () => [h('div.about', null, h('img', { src: 'logo.svg' }), h('div', null, h('h2', null, 'Lumora ' + c.VERSION), h('p.dim', null, 'Ton écran, tes sources.'))), act('Rechercher une mise à jour', 'Version installée : ' + c.VERSION + ' • depuis GitHub', () => checkUpdate(true)), tg('Mises à jour automatiques', 'Une vérification par jour au plus ; rien n’est installé sans ton accord', 'maj'), h('div.set.who', null, h('div', null, h('b', null, AUTHOR), h('small', null, 'Conception et développement • ' + EDITOR))), LINKEDIN ? h('div.set', { on: openLinkedIn }, icon('user'), h('div', null, h('b', null, 'LinkedIn'), h('small', null, LINKEDIN.replace(/^https:\/\/(www\.)?/, '')))) : null, h('div.set', { on: mailSupport }, icon('mail'), h('div', null, h('b', null, 'Support'), h('small', null, MAIL + (TV ? ' • QR code pour ton téléphone' : ''))), h('span.val', null, 'Écrire')), h('p', null, 'Lumora est un lecteur et un navigateur. Elle ne fournit, n’héberge et ne recherche aucun contenu. Chaque utilisateur ajoute ses propres sources et reste responsable de leur légalité. Le mode Beau ne contourne ni abonnement, ni paiement, ni verrou technique.'), h('p.dim', null, 'Composants libres : hls.js, mpegts.js et jsQR (Apache 2.0), dash.js (BSD), qrcode-generator (MIT), listes StevenBlack/hosts (MIT), client mHub Addon Protocol (MIT). Lumora n’est pas affiliée à mHub. Ce produit utilise l’API TMDB sans être approuvé ni certifié par TMDB.')]]];
  const draw = () => { const fi = focused() && body.contains(focused()) ? [].indexOf.call(body.querySelectorAll('[data-f]'), focused()) : -1; nav.textContent = ''; TABS.forEach((t, i) => nav.appendChild(h('div.sn', { on: () => { cur = i; draw(); if (TV) focusFirst(body); }, focus: TV ? () => { if (cur !== i) { cur = i; draw(); } } : null, cls: i === cur ? 'sel' : '', 'data-first': i === cur ? '' : null }, t[0]))); body.textContent = ''; el.classList.toggle('open', cur >= 0); if (cur >= 0) { if (!TV) body.appendChild(h('div.vh', null, h('h2', null, TABS[cur][0]))); TABS[cur][1]().forEach(x => x && body.appendChild(x)); } if (TV) focus(fi >= 0 ? body.querySelectorAll('[data-f]')[fi] || nav.children[cur] : nav.children[cur], true); };
  const v = { el, side: 'gear', draw, show(b) { if (!b) draw(); else draw(); }, back() { if (!TV && cur >= 0) { cur = -1; draw(); return true; } if (TV && focused() && body.contains(focused())) { focus(nav.children[cur], true); return true; } return false; }, key(k, n) { if (n && k === 'left' && !$('.modal') && focused() && body.contains(focused())) { focus(nav.children[cur], true); return true; } if (n && k === 'right' && focused() && nav.contains(focused())) { const f = body.querySelector('[data-f]'); if (f) focus(f); return true; } return false; } }; window.onVpn = on => { toast(on ? 'Filtre DNS actif' : 'Filtre DNS arrêté'); if (top() === v) draw(); }; window.onLists = ok => { toast(ok ? 'Listes à jour' : 'Mise à jour impossible'); if (top() === v) draw(); }; open(v);
}); }
