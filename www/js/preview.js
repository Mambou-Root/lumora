// Apercu en direct dans la Regie (TV). Une seule connexion a la fois : beaucoup d'abonnements n'en autorisent qu'une.
import { h, S, weak } from './core.js';
import { make, sniff } from './engine.js';
import { resolve } from './catalog.js';
let live = null;
export const stopPreview = () => { if (live) live.stop(); };
export const previewOn = () => S.set.pvw === 'on' || (S.set.pvw !== 'off' && !weak());
export class Preview {
  constructor() { this.v = h('video', { playsInline: true }); this.v.setAttribute('playsinline', ''); this.logo = h('div.pvl'); this.st = h('small.pvs'); this.box = h('div.pvb', null, this.logo, this.v, this.st); }
  /** Lance la chaine apres une courte pause sur elle : parcourir la liste ne consomme rien. */
  at(it, logo, go) {
    if (this.it === it && this.eng) return; this.stop(); this.it = it; this.logo.textContent = ''; this.logo.appendChild(logo); this.box.classList.remove('on2'); if (!go) return; if (!previewOn()) { this.st.textContent = S.set.pvw === 'off' ? '' : 'Aperçu en pause : connexion faible'; return; }
    this.t = setTimeout(() => this.run(it), 1100);
  }
  async run(it) {
    live = this; const me = this.me = {}; this.st.textContent = 'Aperçu…';
    try {
      const r = await resolve(it); if (me !== this.me || !r.url) return; const k = await sniff(r.url, r.headers); if (me !== this.me) return; if (/^(http|page|other|unknown)/.test(k) || r.headers) { this.st.textContent = 'Aperçu indisponible'; return; }
      const e = this.eng = make('web', this.v), bad = () => { if (me === this.me) { this.stop(); this.st.textContent = 'Aperçu indisponible'; } }; this.v.muted = !S.set.pvs; this.v.volume = 0.6; this.to = setTimeout(bad, 15000);
      await e.open(r.url, k, { live: true, mini: true }, { play: () => { if (me !== this.me) return; clearTimeout(this.to); this.st.textContent = ''; this.box.classList.add('on2'); }, wait() { }, end: bad, fail: bad });
    } catch (x) { if (me === this.me) this.st.textContent = 'Aperçu indisponible'; }
  }
  stop() { clearTimeout(this.t); clearTimeout(this.to); this.me = null; this.it = null; if (this.eng) { this.eng.close(); this.eng = null; } this.box.classList.remove('on2'); this.st.textContent = ''; if (live === this) live = null; }
}
