// Ecran 8 : la TV affiche un QR code ; le telephone s'y connecte et la pilote.
import qrcode from './qrcode.mjs';
import { h, $, icon, NV, TV, INFO, S, save, alive, toast, call, syncIn, syncOut, uid } from './core.js';
import { open, back, modal, menu, prompt1, top, focusFirst, ask } from './nav.js';
import { newCode, H, post, pad } from './remote.js';
import { C, loadSource, rebuild } from './catalog.js';

export function showPair() {
  S.set.serve = true; NV.serve(true); const w = h('div.pairc'), el = h('div.view.pairv', null, h('div.blob2'), w); let t;
  const v = { el, draw() {
    const code = newCode(), i = JSON.parse(NV.info()), url = 'http://' + i.ip + ':' + i.port + '/?c=' + code; w.textContent = '';
    if (!i.ip || !i.port) { w.appendChild(h('div', null, h('h1', null, 'Pas de réseau local'), h('p.dim', null, 'Connecte la TV au même Wi-Fi que ton téléphone.'), h('div.btns', null, h('div.btn.pri', { on: () => v.draw() }, 'Réessayer'), h('div.btn', { on: () => back() }, 'Retour')))); focusFirst(el); return; }
    const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z'; s.setAttribute('viewBox', '-3 -3 ' + (n + 6) + ' ' + (n + 6)); p.setAttribute('d', d); s.appendChild(p);
    w.appendChild(h('div', null, h('p.dim', null, h('i.dot.ok'), ' ' + INFO.model + ' • en attente de connexion'), h('div.qr', null, s), h('h1', null, 'Contrôle avec ton téléphone'), h('p.dim', null, 'Scanne le QR code avec l’app Lumora ou l’appareil photo, sur le même Wi-Fi.'), h('div.code', null, code), h('p.dim', null, 'Ou saisis ce code sur ton téléphone • ' + i.ip + ':' + i.port), h('div.btns', null, h('div.btn', { on: () => back() }, 'Retour'), h('div.btn', { on: () => v.draw() }, 'Nouveau code')))); clearTimeout(t); t = setTimeout(() => v.draw(), 295000); focusFirst(el);
  }, show() { v.draw(); }, hide() { clearTimeout(t); } };
  H.paired = n => { if (top() !== v) return; if (!n) return v.draw(); toast(n + ' est connecté'); back(); }; open(v);
}

export async function syncTv(tv, quiet) {
  try { const r = await post(tv.base, { a: 'sync', token: tv.token, v: syncOut() }); if (r.error) throw new Error(r.error); syncIn(r.v || {}); afterSync(); if (!quiet) toast('Synchronisé avec ' + tv.name); return true; } catch (e) { if (!quiet) toast('Synchronisation impossible : ' + (/fetch|network/i.test(e.message) ? 'la TV ne répond pas' : e.message)); return false; }
}
export function afterSync() { alive(S.sources).forEach(s => { if (!C.by[s.id] && !(s.file && !NV.get('m3u_' + s.id))) loadSource(s); }); for (const id in C.by) if (!S.sources[id] || S.sources[id].del) delete C.by[id]; rebuild(); }

export function showPhoneRemote() {
  const el = h('div.view.scroll.pg.rmt'); let mine = null;
  const connect = async (base, code) => { try { const r = await post(base, { a: 'pair', code, name: INFO.model }); if (r.error) { toast(r.error); return false; } const tv = S.tvs[base] = { base, name: r.tv, token: r.token }; save(); toast('Connecté à ' + r.tv); show(tv); syncTv(tv, true); return true; } catch (e) { toast('TV injoignable à cette adresse'); return false; } };
  const head = (t, x) => h('div.vh', null, h('div.ib.bk', { on: () => back() }, icon('back')), h('h1', null, t), x);
  const show = tv => { mine = tv; el.textContent = ''; el.appendChild(head('Télécommande', h('div.ib', { on: () => menu(tv.name, [['Synchroniser maintenant', () => syncTv(tv)], ['Autre TV', () => find()], ['Oublier cette TV', () => { delete S.tvs[tv.base]; save(); find(); }]]) }, icon('more')))); el.appendChild(pad(tv, { lost: () => { delete S.tvs[tv.base]; save(); toast('Appairage retiré sur la TV'); find(); }, extra: h('div', null, h('div.set', { on: () => syncTv(tv) }, h('div', null, h('b', null, 'Synchroniser'), h('small', null, 'Profils, sources, listes et reprises, dans les deux sens')))) })); };
  const find = async () => {
    mine = null; el.textContent = ''; el.appendChild(head('Connecter une TV')); const L = h('div.lst'), st = h('p.dim', null, 'Recherche sur le Wi-Fi…');
    const code = base => prompt1('Code affiché sur la TV', '', c => c && connect(base, c), { ph: 'K7M2XQ' });
    el.appendChild(h('p.dim', null, 'Sur la TV : Réglages › Compte et profils › Appairer un téléphone.')); el.appendChild(h('div.btns', null, h('div.btn.pri', { on: scan }, 'Scanner le QR code'))); el.appendChild(h('h3.st', null, 'TV trouvées')); el.appendChild(L); el.appendChild(st);
    Object.keys(S.tvs).forEach(k => L.appendChild(h('div.ep.src', { on: () => show(S.tvs[k]) }, h('div.sico', null, icon('tv')), h('div', null, h('b', null, S.tvs[k].name), h('small', null, 'Déjà appairée')))));
    const r = await call('discover') || []; if (mine) return; r.filter(x => !S.tvs[x.base]).forEach(x => L.appendChild(h('div.ep.src', { on: () => code(x.base) }, h('div.sico', null, icon('tv')), h('div', null, h('b', null, x.name), h('small', null, 'Toucher pour saisir le code'))))); st.textContent = L.children.length ? '' : 'Aucune TV trouvée. Vérifie que Lumora est ouverte sur la TV et que les deux appareils utilisent le même Wi-Fi.'; el.appendChild(h('div.btns', null, h('div.btn', { on: find }, 'Chercher encore'), h('div.btn', { on: () => prompt1('Adresse de la TV', '', a => a && code('http://' + a.replace(/^https?:\/\//, '').replace(/\/.*$/, '')), { ph: '192.168.1.20:8787' }) }, 'Saisir l’adresse')));
  };
  const scan = async () => {
    let str; try { str = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { return toast('Caméra indisponible : saisis le code à la place'); }
    if (!window.jsQR) await new Promise(r => { const s = document.createElement('script'); s.src = 'lib/jsQR.js'; s.onload = s.onerror = r; document.head.appendChild(s); });
    const vd = h('video', { muted: true, playsInline: true }), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }); let on = true; vd.srcObject = str; const stop = () => { on = false; str.getTracks().forEach(t => t.stop()); }, m = modal('Vise le QR code de la TV', [h('div.scan', null, vd)], { cancel: stop }); vd.play();
    const loop = () => { if (!on) return; if (vd.videoWidth) { const w = cv.width = Math.min(640, vd.videoWidth), hh = cv.height = Math.round(w * vd.videoHeight / vd.videoWidth); x.drawImage(vd, 0, 0, w, hh); const q = window.jsQR(x.getImageData(0, 0, w, hh).data, w, hh, { inversionAttempts: 'dontInvert' }), z = q && /^(http:\/\/[\d.]+:\d+)\/\?c=(\w{6})$/.exec(q.data); if (z) { stop(); m._close(true); connect(z[1], z[2]); return; } } setTimeout(loop, 160); }; loop();
  };
  open({ el, show(b) { if (b) return; const k = Object.keys(S.tvs); k.length ? show(S.tvs[k[k.length - 1]]) : find(); } });
}
