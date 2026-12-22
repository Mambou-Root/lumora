import './old.js';
// Page servie par la TV : fait d'un telephone quelconque (iPhone compris) une telecommande, sans installer l'app.
import { h } from './core.js'; import { pad, post } from './remote.js';
const root = document.getElementById('app'); let tv = null; try { tv = JSON.parse(localStorage.lumora || 'null'); } catch (e) { }
function show() { root.textContent = ''; if (!tv) return form(); tv.base = ''; root.appendChild(pad(tv, { lost: () => { tv = null; localStorage.removeItem('lumora'); show(); } })); }
function form(err) {
  const i = h('input', { placeholder: 'Code à 6 caractères', maxLength: 7, 'data-f': '', autocapitalize: 'characters', autocomplete: 'off' }); const go = async c => { try { const r = await post('', { a: 'pair', code: c, name: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : 'Téléphone (web)' }); if (r.ok) { tv = { token: r.token, name: r.tv }; localStorage.lumora = JSON.stringify(tv); history.replaceState(0, '', '/'); show(); } else { root.textContent = ''; form(r.error); } } catch (e) { root.textContent = ''; form('La TV ne répond pas'); } };
  i._enter = go; root.appendChild(h('div.pairw', null, h('h1', null, 'LUMORA'), h('p.dim', null, 'Saisis le code affiché sur la TV.'), i, h('div.btn.pri.wide', { on: () => go(i.value) }, 'Connecter'), err ? h('p.err', null, err) : null)); const c = new URLSearchParams(location.search).get('c'); if (c && !err) go(c);
}
show();
