// Mises a jour de Lumora depuis GitHub : verification (une fois par jour au plus, ou a la demande), proposition, telechargement verifie.
import { h, NV, S, INFO, VERSION, net, toast } from './core.js';
import { modal } from './nav.js';

/** Fichier publie dans le depot GitHub a chaque version : versionCode, versionName, apk, sha256, size, notes, min. */
export const FEED = 'https://github.com/Mambou-Root/lumora/raw/main/version.json';
const DAY = 86400000;

/** Verifie s'il existe une version plus recente. manual : depuis le bouton « Rechercher une mise à jour ». */
export async function checkUpdate(manual) {
  if (!manual) { if (S.set.maj === false || !NV.update) return; if (Date.now() - (+NV.get('maj_t') || 0) < DAY * 0.8) return; }
  NV.set('maj_t', String(Date.now()));
  let v;
  try {
    // le parametre change toutes les 5 min : contourne le cache de GitHub sans le surcharger
    const r = await net((window.LUMORA_FEED || FEED) + '?t=' + Math.floor(Date.now() / 300000), { cache: 0.001 });
    if (r.status && r.status >= 400) throw new Error('GitHub répond ' + r.status);
    v = JSON.parse(r.text);
  } catch (e) { if (manual) toast('Vérification impossible : ' + (e.message || 'pas de connexion')); return; }
  const mine = +INFO.vc || 0;
  if (!v || !(+v.versionCode > mine)) { if (manual) toast('Lumora est à jour (version ' + VERSION + ')'); return; }
  if (v.min && INFO.sdk && INFO.sdk < v.min) { if (manual) toast('Lumora ' + v.versionName + ' demande un Android plus récent'); return; }
  if (!manual && Date.now() - (+NV.get('maj_tard_' + v.versionCode) || 0) < 2 * DAY) return;
  propose(v);
}

const mo = n => (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';

function propose(v) {
  const notes = (v.notes || []).slice(0, 6);
  const m = modal('Lumora ' + v.versionName + ' est disponible', [
    h('p.dim', null, 'Tu as la version ' + VERSION + '.' + (v.size ? ' Téléchargement : ' + mo(v.size) + '.' : '')),
    notes.length ? h('ul.maj', null, notes.map(x => h('li', null, x))) : null,
    h('div.btns', null,
      h('div.btn', { on: () => { NV.set('maj_tard_' + v.versionCode, String(Date.now())); m._close(); } }, 'Plus tard'),
      h('div.btn.pri', { on: () => { m._close(true); go(v); }, 'data-first': '' }, 'Mettre à jour'))]);
}

function go(v) {
  if (!NV.update) return toast('Mise à jour possible seulement dans l’application Android');
  const bar = h('i'), pct = h('span', null, '0 %'), txt = h('p', null, 'Téléchargement depuis GitHub…');
  const again = h('div.btn.pri', { on: () => { m._close(true); go(v); } }, 'Réessayer'); again.style.display = 'none';
  const m = modal('Mise à jour vers ' + v.versionName, [txt, h('div.majbar', null, bar), pct, h('div.btns', null, h('div.btn', { on: () => m._close() }, 'Fermer'), again)]);
  window.onUpdate = o => {
    if (o.etat === 'dl') { const p = o.total > 0 ? Math.min(100, Math.round(o.fait * 100 / o.total)) : 0; bar.style.width = p + '%'; pct.textContent = o.total > 0 ? p + ' % · ' + mo(o.fait) + ' sur ' + mo(o.total) : mo(o.fait); }
    else if (o.etat === 'pret') { bar.style.width = '100%'; txt.textContent = 'Fichier vérifié (empreinte et signature). Ouverture de l’installateur…'; }
    else if (o.etat === 'autoriser') txt.textContent = 'Android demande d’autoriser Lumora à installer des applications : active l’autorisation puis reviens. L’installation reprendra toute seule.';
    else if (o.etat === 'installe') txt.textContent = 'Confirme l’installation sur l’écran d’Android. Tes profils, sources et réglages sont conservés.';
    else if (o.etat === 'erreur') { txt.textContent = o.m || 'La mise à jour a échoué.'; again.style.display = ''; }
  };
  NV.update(v.apk, v.sha256 || '', +v.versionCode || 0);
}
