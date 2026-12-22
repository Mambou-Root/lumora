// Type d'appareil (TV ou telephone) et contact de l'auteur.
import { h, icon, NV, TV, INFO, flush, toast, VERSION } from './core.js';
import { modal, menu } from './nav.js';
import qrcode from './qrcode.mjs';

/** Coordonnees affichees dans « À propos ». LINKEDIN vide = ligne masquee. */
export const AUTHOR = 'André Christ Bienvenu Mambou', EDITOR = 'MTIACORE Congo', MAIL = 'sales.mtiacore@gmail.com', LINKEDIN = 'https://www.linkedin.com/in/andre-christ-bienvenu-mambou-79aa5b365';

const asked = k => NV.get('ask_' + k), mark = k => NV.set('ask_' + k, '1');
export const supportName = v => v === 'tv' ? 'TV ou box' : v === 'tel' ? 'Téléphone ou tablette' : 'Automatique';
/** Change de mode : l'ecran redemarre aussitot dans le bon affichage. */
export function setSupport(v) { mark('support'); if (v === INFO.sup) return; flush(); toast('Changement de mode…'); setTimeout(() => NV.support(v), 250); }

/** Choix en deux grands boutons, utilisables au doigt comme a la telecommande. */
function choose(title, text, then) {
  const pick = v => { m._close(true); mark('support'); then && then(); if ((v === 'tv') !== TV) setSupport(v); };
  const big = (v, ic, t, s) => h('div.btn.sup' + (((v === 'tv') === TV) ? '.pri' : ''), { on: () => pick(v), 'data-first': (v === 'tv') === TV ? '' : null }, icon(ic), h('b', null, t), h('small', null, s));
  const m = modal(title, [h('p.dim', null, text), h('div.sups', null, big('tv', 'tv', 'TV ou box', 'Avec une télécommande'), big('tel', 'phone', 'Téléphone ou tablette', 'Au doigt, sur l’écran'))], { cancel: () => mark('support') });
}

/** Premier demarrage : on ne demande que si l'appareil ne se declare pas clairement
 *  (grand ecran en paysage qui se dit tactile : souvent une box Android vendue comme tablette). */
export function firstRun() {
  if (INFO.sure || INFO.sup !== 'auto' || asked('support')) return;
  if (window.innerWidth > window.innerHeight && window.innerHeight >= 500) choose('Comment utilises-tu Lumora ?', 'Lumora s’adapte à ton appareil. Tu pourras changer ce choix dans Réglages › Affichage.');
}

/** Touches de telecommande alors que l'app est en mode telephone : on propose une fois le mode TV. */
let seen = 0;
window.onRemoteKey = () => { if (TV || INFO.sup === 'tel' || asked('dpad') || ++seen < 3) return; mark('dpad'); choose('Télécommande détectée', 'Tu sembles utiliser une télécommande. Le mode TV est fait pour elle : grandes cartes, déplacement avec les flèches.'); };

/** Ligne de reglage « Type d'appareil ». */
export function supportMenu(after) {
  menu('Type d’appareil', [['Automatique', () => setSupport('auto'), INFO.sup === 'auto', 'Reconnu : ' + (INFO.det ? 'TV ou box' : 'téléphone ou tablette')], ['TV ou box', () => setSupport('tv'), INFO.sup === 'tv', 'Télécommande, plein écran paysage'], ['Téléphone ou tablette', () => setSupport('tel'), INFO.sup === 'tel', 'Tactile, portrait ou paysage']]);
}

function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z'; s.setAttribute('viewBox', '-3 -3 ' + (n + 6) + ' ' + (n + 6)); p.setAttribute('d', d); s.appendChild(p); return h('div.qr.sm', null, s);
}
/** Sur TV, pas d'app mail ni de navigateur pratique : un QR code a scanner avec le telephone. */
function reach(title, url, label) { if (!TV && NV.outside(url)) return; modal(title, [h('p.dim', null, TV ? 'Scanne ce code avec ton téléphone.' : 'Aucune app ne peut ouvrir ce lien sur cet appareil.'), qr(url), h('p.c', null, label)]); }
export function mailSupport() {
  const sub = 'Support Lumora ' + VERSION, body = '\n\n—\nLumora ' + VERSION + ' • ' + (INFO.model || '') + ' • Android API ' + (INFO.sdk || '') + ' • mode ' + (TV ? 'TV' : 'téléphone');
  // Sur TV le QR code reste court (lisible de loin) : objet seulement
  reach('Écrire au support', 'mailto:' + MAIL + '?subject=' + encodeURIComponent(sub) + (TV ? '' : '&body=' + encodeURIComponent(body)), MAIL);
}
export const openLinkedIn = () => reach('LinkedIn', LINKEDIN, LINKEDIN.replace(/^https:\/\/(www\.)?/, ''));
