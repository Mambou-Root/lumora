import './old.js';
import * as c from './core.js';
import { firstRun } from './support.js';
import { checkUpdate } from './update.js';
c.applyMarge();
import { open, top, focusFirst, menu, back } from './nav.js';
import { C, loadAll, loadEpg, srcOf } from './catalog.js';
import { home, profiles, searchView, listView, dlView, sitesView, sourcesView, settings, saveSource } from './views.js';
import { showLive } from './live.js';
import { openSite } from './browser.js';
import { play, active } from './player.js';
import { H } from './remote.js';
import { X, orbite } from './orbite.js';
import { univers, addAny, detail } from './views.js';
import { afterSync, syncTv, showPhoneRemote } from './pairing.js';
const { h, icon, S, NV, TV, alive, $, toast, host } = c;
const TABS = TV ? [['home', 'Accueil', home], ['search', 'Recherche', searchView], ['tv', 'TV en direct', showLive, 'tv'], ['list', 'Ma liste', listView], ['sites', 'Mes sites', sitesView, 'sites'], ['src', 'Sources', sourcesView, 'plus'], ['gear', 'Réglages', settings]] : [['home', 'Accueil', home], ['search', 'Recherche', searchView], ['tv', 'TV en direct', showLive], ['list', 'Ma liste', listView], ['dl', 'Téléch.', dlView]];
const go = f => { while (top() && top().side !== 'home') if (!back()) break; f(); };
const side = $('#side'); if (TV) side.appendChild(h('div.tab.lg', { on: () => orbite() }, h('img.slogo', { src: 'logo.svg' }), h('span', null, 'Orbite')));
TABS.forEach(t => side.appendChild(h('div.tab', { on: () => { if (top().side === t[0] && t[0] !== 'home') return focusFirst(top().el); go(() => t[2]()); }, 'data-tab': t[0] }, icon(t[3] || t[0]), h('span', null, t[1]))));

Object.assign(X, { home, source: univers, site: s => openSite(s.u, s), all: () => sitesView(), add: addAny, live: () => go(() => showLive()), list: () => go(listView), search: () => go(searchView), settings: () => go(settings) });
window.onLists = () => { }; window.onVpn = () => { };
window.onApp = (e, pip) => { if (e === 'pause' || e === 'stop') { c.flush(); if (active && !pip) { active.keep(); if (active.eng && !active.live) active.toggle(false); else if (active.eng && !TV) active.eng.pause(); } if (active) document.body.classList.toggle('pip', !!pip); } if (e === 'pipOn') document.body.classList.add('pip'); if (e === 'pipOff') document.body.classList.remove('pip'); if (e === 'resume') { document.body.classList.remove('pip'); if (active && active.live && active.eng) active.eng.play(); } };
/** Lien recu d'une autre app, du telephone ou d'un QR code. */
export function receive(u) {
  u = (/https?:\/\/\S+/i.exec(u) || [])[0]; if (!u) return toast('Aucun lien dans ce partage'); if (!S.pid) return toast('Choisis d’abord un profil'); const p = u.split('?')[0]; if (active) back();
  if (/\.m3u$/i.test(p) || /\/get\.php/i.test(p)) return saveSource({ type: 'm3u', url: u, name: '' }); if (/\.(m3u8|mpd|mp4|mkv|webm|ts)$/i.test(p)) return play({ item: { k: 'link', id: 'link:' + c.hashN(u), n: decodeURIComponent(p.split('/').pop()), g: host(u), u } }); openSite(u);
}
window.onShared = u => setTimeout(() => receive(u), 600);
Object.assign(H, { url: receive, home: () => S.pid ? home() : profiles(true), source: s => { if (c.pr().kid) return; const o = { type: s.type, name: String(s.name || '') };['url', 'user', 'pass', 'mac'].forEach(k => { if (s[k]) o[k] = String(s[k]); }); saveSource(o); }, synced: () => afterSync(), search: q => { if (!S.pid) return; const v = top(); if (v.side === 'search' && v._s) return v._s.set(q); go(() => { const s = searchView(q); top()._s = s; }); }, status: () => active ? { title: active.title, sub: active.subt } : {} });

c.pushFilter(); if (S.set.serve && TV) NV.serve(true); document.body.classList.toggle('big', !!S.set.big);
const L = alive(S.profiles); if (S.pid && (!S.profiles[S.pid] || S.profiles[S.pid].del)) S.pid = null;
if (L.length === 1 && !L[0].pin && S.pid) home(); else profiles(true);
setTimeout(firstRun, 900);
// Mise a jour disponible sur GitHub ? (une fois par jour au plus, apres le demarrage)
setTimeout(() => { if (!document.querySelector('.modal')) checkUpdate(false); }, 8000);
if (alive(S.sources).length) loadAll();
if (!TV) { const k = Object.keys(S.tvs); if (k.length) setTimeout(() => syncTv(S.tvs[k[k.length - 1]], true), 4000); }
// Aucune connexion automatique pour les sources ni le guide : toutes les 6 h, le guide est seulement relu depuis la copie enregistree (programmes du moment).
setInterval(() => { if (!active) alive(S.sources).forEach(s => { if (C.by[s.id]) loadEpg(s); }); }, 6 * 3600 * 1000);
window.Lumora = { S, C, play, top, detail };
