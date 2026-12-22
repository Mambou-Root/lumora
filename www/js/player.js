// Ecran 5 : lecteur video (VOD, direct, replay) avec bascule de moteur.
import { weak, mbs, ring, h, $, icon, NV, TV, S, save, toast, dur, hm, now, setProg, delProg, progOf, toggleFav, isFav, net, why, img, slim } from './core.js';
import { open, back, menu, modal, prompt1, top, focus, focusFirst, focused } from './nav.js';
import { make, plan, sniff, parseSubs, kindKey, known, remember, forget } from './engine.js';
import { stopPreview } from './preview.js';
import { goHome, orbite } from './orbite.js';
import { openSite } from './browser.js';
import { resolve, replayUrl, onAir, srcOf, variants, lighter, C } from './catalog.js';

export let active = null;
/** o : {item, prog (replay), queue (episodes), list (chaines), at, direct:{url,headers}} */
export function play(o) { stopPreview(); new Player(o); }

class Player {
  constructor(o) {
    Object.assign(this, { o, item: o.item, live: o.item.k === 'live' && !o.prog, tries: 0, num: '', sp: 1, asp: 'fit', cues: null, shift: 0 });
    // Chaine ouverte seule (recherche, favoris, lien) : on zappe dans sa categorie
    if (this.live && !o.direct && (!o.list || o.list.length < 2)) o.list = C.live.filter(x => x.sid === o.item.sid && x.g === o.item.g);
    const zap = this.live && o.list && o.list.length > 1, B = (n, f, c) => h('div.pb', { on: f, cls: c || '' }, n);
    this.video = h('video', { playsInline: true }); this.video.setAttribute('playsinline', ''); this.fz = h('canvas.freeze'); this.fz.style.display = 'none'; this.pre = {};
    this.el = h('div.player', null, this.video, this.fz, this.sub = h('div.cue'), this.gest = h('div.gest'),
      this.spin = h('div.spin', null, h('i'), this.pct = h('b')), this.msg = h('div.perr'), this.numEl = h('div.pnum'), this.zap = h('div.pzap'),
      this.ui = h('div.pui', null,
        h('div.ptop', null, h('div.pb.sq', { on: () => back() }, icon('back')), h('div', null, this.ti = h('b'), this.su = h('small')), h('div.pb.sq', { on: () => goHome(), hold: () => orbite() }, icon('home')), this.nb = h('span.pnb'), this.ck = h('span.pck')),
        h('div.pbot', null,
          this.barw = h('div.pbarw', null, this.t1 = h('span'), this.bar = h('div.pbar', { on: () => { }, id: 'pbar' }, this.bf = h('i.b'), this.pf = h('i.p'), this.kn = h('i.kn')), this.t2 = h('span')),
          h('div.pbtns.row', null,
            this.pp = h('div.pb.sq', { on: () => this.toggle(), 'data-first': '' }, icon('pause')),
            this.live ? null : [h('div.pb.sq.ring', { on: () => this.skip(-10) }, '10'), h('div.pb.sq.ring', { on: () => this.skip(30) }, '30')],
            this.live ? [zap ? [h('div.pb.sq', { on: () => this.zapTo(-1), 'aria-label': 'Chaîne précédente' }, icon('prev')), h('div.pb.sq', { on: () => this.zapTo(1), 'aria-label': 'Chaîne suivante' }, icon('next')), B('Chaînes', () => this.drawer(), 'pill')] : null, B('Favori', () => { toggleFav(this.item); this.head(); }), B('Dernière chaîne', () => this.last())] : null,
            h('span.flex'), B('Audio', () => this.mAudio()), B('Sous-titres', () => this.mSubs()), B('Qualité', () => this.mQual()), B('Écran', () => this.mAspect()), B('Plus', () => this.mMore()),
            this.nx = o.queue ? B('Épisode suivant', () => this.next(), 'pill') : null))),
      this.unl = h('div.unlock', { on: () => this.setLock(false) }, icon('lock'), ' Déverrouiller'));
    this.unl.style.display = 'none'; this.sub.style.fontSize = 2.4 * S.set.subSize + 'rem';
    active = this; NV.video(true); this.gestures(); open(this); this.start(); this.tick = setInterval(() => this.upd(), 500);
  }
  get title() { const i = this.item; return i.k === 'episode' ? i.show : this.o.prog ? this.o.prog[2] : i.n; }
  get subt() { const i = this.item; if (i.k === 'episode') return 'S' + i.se + ':E' + i.ep + ' — ' + i.n; if (this.o.prog) return 'Replay • ' + i.n + ' • ' + new Date(this.o.prog[0] * 1000).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }) + ' ' + hm(this.o.prog[0]); if (this.live) { const a = onAir(i).cur; return a ? a[2] + ' • ' + hm(a[0]) + ' – ' + hm(a[1]) : i.g || ''; } return i.g || ''; }
  head() { this.ti.textContent = (this.live && isFav(this.item.id) ? '★ ' : '') + this.title; this.su.textContent = this.subt; if (this.nx) this.nx.style.display = this.o.queue[this.qi() + 1] ? '' : 'none'; }
  async start(alt, again) {
    // Connexion faible : on part directement sur la version la plus legere de la chaine, sauf choix manuel.
    if (!alt && this.live && !this.manual && !this.o.direct && weak()) { const V = variants(this.item), l = V[V.length - 1]; if (V.length > 1 && l.id !== this.item.id) { this.item = l; toast('Connexion faible : ' + l.n); } }
    const run = this.run = {}; this.grab(); this.stop(); this.head(); this.fail0 = null; this.msg.style.display = 'none'; this.spin.style.display = ''; this.pct.textContent = ''; this.showUi(); this.t0 = Date.now();
    try {
      if (!alt) { const c = this.pre[this.item.id], r = this.o.direct || (this.o.prog ? await replayUrl(this.item, this.o.prog) : c && Date.now() - c.t < 60000 ? c.r : await resolve(this.item)); delete this.pre[this.item.id]; if (run !== this.run) return; if (!r.url && r.web) { back(); return this.toSite(r.web); } if (r.web && !this.o.fallback) this.o.fallback = () => this.toSite(r.web); if (r.subs && r.subs[0]) this.srcSubs = r.subs; this.src = r; this.url = r.url; this.alt = r.alt;
        // Deux adresses pour la meme chaine (Xtream m3u8 / ts) : on prend celle qui demarre le plus vite chez cet utilisateur
        const tt = S.set.tt || {}, a = tt[kindKey(this.item, this.alt)], b = tt[kindKey(this.item, this.url)]; if (this.alt && a && b && a < b * 0.7) { this.url = r.alt; this.alt = r.url; } }
      // Format deja connu pour cette source : pas de requete d'essai
      const kk = this.kk = kindKey(this.o.direct ? null : this.item, this.url), mem = !again && known(kk), kind = mem || await sniff(this.url, this.src.headers); if (run !== this.run) return; this.mem = !!mem;
      if (kind === 'page') throw new Error('Cette adresse est une page web : ouvre-la dans le navigateur'); if (/^http/.test(kind)) { if (this.alt && !alt) { this.url = this.alt; return this.start(true); } throw new Error(why({ status: +kind.slice(4) })); }
      const p = progOf(this.item.id); if (this.at == null) this.at = this.live || this.o.prog ? 0 : this.o.at != null ? this.o.at : p && p.pos < p.dur * 0.95 ? p.pos : 0;
      this.kind = kind; this.plan = plan(kind, { headers: this.src.headers, engine: (S.set.eng || {})[this.item.sid] || (S.set.ae || {})[kk] }); this.pi = 0; this.go();
    } catch (e) { if (run === this.run) this.error(e.message); }
  }
  /** Derniere image de la chaine precedente, gardee a l'ecran pendant le changement : jamais d'ecran noir. */
  grab() { const v = this.video, z = this.fz, e = this.eng; if (!e || e.name !== 'web' || v.readyState < 2 || !v.videoWidth) return; try { const w = Math.min(640, v.videoWidth); z.width = w; z.height = Math.round(w * v.videoHeight / v.videoWidth); z.getContext('2d').drawImage(v, 0, 0, z.width, z.height); z.style.display = ''; } catch (x) { } }
  unfreeze() { this.fz.style.display = 'none'; }
  /** Chaines voisines : adresse preparee a l'avance (aucune video chargee, un seul flux a la fois). */
  ready() { const L = this.o.list; if (!this.live || !L || L.length < 2 || this.o.direct) return; const i = L.findIndex(x => x.id === this.item.id); if (i < 0) return; const run = this.run, so = srcOf(this.item);
    // Stalker et mHub : la preparation demande un lien au serveur, ce qui peut couper le flux en cours sur certains portails
    if (!so || !/^(m3u|xtream)$/.test(so.type)) return;
    [1, -1].forEach(d => { const it = L[(i + d + L.length) % L.length]; if (this.pre[it.id] && Date.now() - this.pre[it.id].t < 50000) return; resolve(it).then(r => { if (run === this.run && r && r.url) this.pre[it.id] = { r, t: Date.now() }; }, () => 0); }); }
  async go() {
    const n = this.plan[this.pi], run = this.run; this.grab(); this.closeE(); const e = this.eng = make(n, this.video); this.spin.style.display = ''; clearTimeout(this.to);
    const fail = m => { if (this.eng !== e || run !== this.run) return; clearTimeout(this.to); this.fail0 = this.fail0 || m; if (this.ok) { if (!this.live) this.at = this.lastPos; } this.down(m); };
    this.ok = false; this.to = setTimeout(() => fail('Le flux ne démarre pas'), weak() ? (this.o.quick ? 30000 : 60000) : this.o.quick ? 9000 : 20000);
    try { await e.open(this.url, this.kind, { at: this.at, live: this.live, weak: this.lowNet, headers: this.src.headers }, { slow: n => this.eng === e && this.slow(n), play: () => { if (this.eng !== e) return; clearTimeout(this.to); const first = !this.ok; this.ok = true; this.tries = 0; this.held = false; this.spin.style.display = 'none'; this.unfreeze(); this.dog(); if (first && !this.everOk) this.learn(n); this.pct.textContent = ''; if (this.sp !== 1) e.rate(this.sp); e.aspect(this.asp); this.hideSoon(); if (this.live) setProg(this.item, 0, 0); }, wait: p => { if (this.eng !== e) return; if (p > 3) clearTimeout(this.to); this.spin.style.display = ''; this.pct.textContent = p ? 'Mise en réserve ' + p + ' %' : ''; }, end: () => this.eng === e && this.end(), fail }); }
    catch (x) { fail(x.message); }
  }
  down(m) {
    if (this.mem && !this.wasOk()) { this.mem = false; forget(this.kk); this.start(true, true); return; }
    if (this.wasOk() && this.tries++ < 3) { this.spin.style.display = ''; setTimeout(() => this.eng && this.run && this.go(), 1500 * this.tries); return; }
    if (this.pi < this.plan.length - 1) { this.pi++; this.go(); return; }
    if (this.alt && this.url !== this.alt) { this.url = this.alt; this.start(true); return; }
    this.error(this.fail0 || m);
  }
  learn(n) { const k = this.kk; if (!k) return; remember(k, this.kind); const ae = S.set.ae || (S.set.ae = {}); if (this.pi > 0) ae[k] = n; else if (ae[k] && ae[k] !== n) delete ae[k]; const tt = S.set.tt || (S.set.tt = {}), ms = Date.now() - this.t0; tt[k] = Math.round(tt[k] ? tt[k] * 0.6 + ms * 0.4 : ms); const K = Object.keys(tt); if (K.length > 150) delete tt[K[0]]; save(); setTimeout(() => this.eng && this.ok && this.ready(), 1200); }
  /** La connexion ne suit pas : version plus legere de la chaine si la source en propose une. */
  slow(n) { this.lowNet = true; if (!this.live) { if (!TV && n === 2) toast('Connexion lente : télécharge ce titre pour le regarder sans coupure'); return; } const l = lighter(this.item); if (l && S.set.link !== 'rapide') { toast('Connexion lente : passage à ' + l.n); this.load(l); } }
  wasOk() { return this.everOk || (this.everOk = this.ok); }
  error(m) {
    if (this.o.fallback) { const f = this.o.fallback; this.o.fallback = null; back(); toast('Lecture avec le lecteur du site'); setTimeout(f, 80); return; }
    this.stop(); this.unfreeze(); this.spin.style.display = 'none'; this.msg.textContent = ''; this.msg.style.display = 'flex'; this.ui.classList.add('off');
    const u = this.url, b = h('div.btns', null, h('div.btn.pri', { on: () => { this.tries = 0; this.start(); }, 'data-first': '' }, 'Réessayer'), u ? h('div.btn', { on: () => NV.ext(u, this.title) }, 'Ouvrir avec VLC') : null, h('div.btn', { on: () => back() }, 'Retour'));
    this.msg.appendChild(h('div', null, h('h2', null, 'Lecture impossible'), h('p', null, m || 'Le flux ne répond pas.'), b)); if (top() === this) focus(b.firstChild);
  }
  toSite(u) { openSite(u); }
  closeE() { const e = this.eng; this.eng = null; if (e) e.close(); }
  stop() { clearTimeout(this.to); clearInterval(this.wd); this.keep(); this.closeE(); this.ok = this.everOk = false; }
  keep() { if (this.live || this.o.prog || !this.eng || !this.ok || this.item.k === 'file') return; const s = this.eng.st; if (s.pos > 5 && s.dur) setProg(this.item, s.pos, s.dur); }
  close() { this.stop(); clearTimeout(this.zd); clearInterval(this.tick); clearTimeout(this.ht); this.run = null; active = null; NV.video(false); NV.bright(-1); if (this.o.closed) this.o.closed(); }
  /** Chien de garde : image figee alors que rien n'est en pause (flux bloque, horloge du direct remise a zero, serveur muet).
   *  Le moteur ne s'en rend pas compte ; on relance le flux en douceur, au direct ou a la meme position. */
  dog() { clearInterval(this.wd); let last = -1, t = Date.now(); this.revs = this.revs || [];
    this.wd = setInterval(() => { const e = this.eng, n = Date.now(); if (!e || !this.ok || this.held) { t = n; return; } const s = e.st; if (Math.abs(s.pos - last) > 0.05) { last = s.pos; t = n; return; }
      if (n - t < (this.live ? (weak() ? 12000 : 6000) : weak() ? 45000 : 25000)) return; t = n; this.revs = this.revs.filter(x => n - x < 180000);
      if (this.revs.length >= 4) { clearInterval(this.wd); return this.down('Le flux ne répond plus'); } this.revs.push(n);
      this.at = this.live ? 0 : s.pos; this.grab(); this.spin.style.display = ''; toast(this.live ? 'Image figée : reprise du direct…' : 'Image figée : reprise…'); this.go(); }, 1000); }
  end() { if (this.live) return this.down('Flux interrompu'); if (!this.o.prog) { const s = this.eng.st; if (s.dur) setProg(this.item, s.dur, s.dur); } this.ok = false; if (this.o.queue && this.o.queue[this.qi() + 1]) this.next(); else back(); }
  qi() { return this.o.queue.findIndex(x => x.id === this.item.id); }
  next() { const n = this.o.queue && this.o.queue[this.qi() + 1]; if (n) this.load(n); else toast('C’est le dernier épisode'); }
  /** Appuis rapproches (telecommande, balayages) : on affiche chaque chaine, on ne charge que la derniere. */
  hop(it) { const t = Date.now(), quick = t - (this.lz || 0) < 650; this.lz = t; clearTimeout(this.zd); if (!quick) return this.load(it);
    if (this.run) { this.grab(); this.run = {}; this.stop(); } this.item = it; this.head(); this.spin.style.display = ''; this.pct.textContent = ''; this.zd = setTimeout(() => this.load(it), 380); }
  load(it) { clearTimeout(this.zd); this.keep(); this.ok = false; this.item = it; this.at = null; this.o.at = null; this.o.direct = null; this.cues = null; this.sub.textContent = ''; this.start(); }
  // --- direct
  zapTo(d) { const L = this.o.list; if (!L || L.length < 2) return; this.manual = false; this.prev = this.item; 
    // Connexion faible : HD et SD d'une meme chaine comptent pour une seule, sinon on tourne en rond.
    const V = weak() ? variants(this.item).map(x => x.id) : [this.item.id]; let i = L.findIndex(x => x.id === this.item.id); if (i < 0) i = Math.max(0, L.findIndex(x => V.indexOf(x.id) >= 0));
    for (let n = 1; n < L.length && V.indexOf(L[(i + d + L.length) % L.length].id) >= 0; n++) i = (i + d + L.length) % L.length; this.hop(L[(i + d + L.length) % L.length]); this.banner(); }
  /** Liste des chaines par-dessus la video, ouverte sur la chaine en cours. */
  drawer() {
    const L = this.o.list, at = Math.max(0, L.findIndex(x => x.id === this.item.id)); let a = Math.max(0, at - 12), b = Math.min(L.length, at + 40), m;
    const row = it => { const p = onAir(it).cur; return h('div.rc', { on: () => { m._close(true); if (it.id !== this.item.id) { this.prev = this.item; this.manual = false; this.load(it); this.banner(); } }, cls: it.id === this.item.id ? 'now' : '', 'data-first': it.id === this.item.id ? '' : null }, h('div.rl', null, img(it.p, it.n, 'logo'), p ? ring((now() - p[0]) / (p[1] - p[0])) : null), h('div.cx', null, h('b', null, it.n), h('small', null, p ? p[2] : 'En direct')), h('span.cn', null, it.num || '')); };
    m = modal(L.length.toLocaleString('fr-FR') + ' chaînes', L.slice(a, b).map(row), { cls: 'drawer', cancel: () => this.hideSoon() }); m.classList.add('drw'); const s = m.querySelector('.mb'), cur = m.querySelector('.now'); if (cur) s.scrollTop = cur.offsetTop - s.clientHeight / 3;
    const grow = () => { if (s.scrollTop + s.clientHeight * 2 > s.scrollHeight && b < L.length) { L.slice(b, b + 40).forEach(x => s.appendChild(row(x))); b = Math.min(L.length, b + 40); } if (s.scrollTop < s.clientHeight && a > 0) { const h0 = s.scrollHeight, f = s.firstChild, n = Math.max(0, a - 30); L.slice(n, a).forEach(x => s.insertBefore(row(x), f)); a = n; s.scrollTop += s.scrollHeight - h0; } }; s.addEventListener('scroll', grow);
  }
  last() { if (!this.prev) return toast('Aucune autre chaîne regardée'); const p = this.prev; this.prev = this.item; this.load(p); this.banner(); }
  banner() { const i = this.item, a = onAir(i), z = this.zap; z.textContent = ''; z.appendChild(h('div', null, img(i.p, i.n, 'logo'), h('div', null, h('b', null, i.num + '  ' + i.n), h('small', null, a.cur ? a.cur[2] : i.g), a.next ? h('small', null, 'Ensuite ' + hm(a.next[0]) + ' : ' + a.next[2]) : null))); z.className = 'pzap show'; clearTimeout(this.zt); this.zt = setTimeout(() => z.className = 'pzap', 4000); }
  digit(d) { this.num += d; this.numEl.textContent = this.num; clearTimeout(this.nt); this.nt = setTimeout(() => { const n = +this.num; this.num = ''; this.numEl.textContent = ''; const c = (this.o.list || []).filter(x => x.num === n)[0]; if (c) { this.prev = this.item; this.load(c); this.banner(); } else toast('Aucune chaîne ' + n); }, 1400); }
  // --- commandes
  toggle(f) { const e = this.eng; if (!e) return; const p = f != null ? f : !e.st.playing; this.held = !p; p ? e.play() : e.pause(); this.showUi(); setTimeout(() => this.upd(), 60); }
  skip(d) { const e = this.eng; if (!e || !this.ok || this.live) return; const s = e.st; if (!s.dur) return; clearTimeout(this.skt); this.acc = (this.acc == null ? s.pos : this.acc) + d; this.acc = Math.max(0, Math.min(s.dur - 2, this.acc)); this.showUi(); this.upd(); this.skt = setTimeout(() => { e.seek(this.acc); this.acc = null; }, 350); }
  upd() {
    const e = this.eng, s = e ? e.st : { pos: 0, dur: 0 }; this.ck.textContent = hm(now()); if (this.dead) return; this.nb.textContent = e && this.ok ? [s.bw ? mbs(s.bw) : 0, s.ah > 1 ? Math.round(s.ah) + ' s d’avance' : 0].filter(Boolean).join(' • ') : '';
    let a = this.acc != null ? this.acc : s.pos, d = s.dur, l = dur(a), r = d ? '-' + dur(d - a) : '';
    if (this.live) { const c = onAir(this.item).cur; if (c) { a = now() - c[0]; d = c[1] - c[0]; l = hm(c[0]); r = hm(c[1]); } else { a = d = 0; l = 'EN DIRECT'; r = ''; } }
    const pc = d ? Math.min(100, a / d * 100) : 0; this.pf.style.width = this.kn.style.left = pc + '%'; this.bf.style.width = !this.live && d ? Math.min(100, (s.buf || 0) / d * 100) + '%' : 0; this.t1.textContent = l; this.t2.textContent = r;
    const w = !!s.playing; if (w !== this._w) { this._w = w; this.pp.textContent = ''; this.pp.appendChild(icon(w ? 'pause' : 'play')); }
    if (this.ok && !this.live) { this.lastPos = s.pos; if (now() - (this.sv || 0) > 15 && s.playing) { this.sv = now(); this.keep(); } }
    if (this.cues) { const t = s.pos - this.shift, c = this.cues.filter(x => x[0] <= t && x[1] >= t).map(x => x[2]).join('\n'); if (c !== this.sub.textContent) this.sub.textContent = c; }
  }
  get shown() { return !this.ui.classList.contains('off'); }
  showUi() { if (this.lock) return; this.ui.classList.remove('off'); this.hideSoon(); }
  hideSoon() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (this.ok && this.eng && this.eng.st.playing && !$('.modal')) this.hideUi(); else this.hideSoon(); }, 4500); }
  hideUi() { this.ui.classList.add('off'); }
  back() { if (this.lock) { toast('Écran verrouillé'); return true; } if (this.shown && TV && this.ok) { this.hideUi(); return true; } return false; }
  key(k, n) {
    if (this.msg.style.display === 'flex') return /^\d|ch/.test(k) ? (n === 1 && this.live && (k === 'chup' ? this.zapTo(1) : k === 'chdown' ? this.zapTo(-1) : this.digit(k)), true) : false;
    if (!n) return !this.shown && k === 'ok';
    if (k === 'toggle') return this.toggle(), true; if (k === 'play') return this.toggle(true), true; if (k === 'pause') return this.toggle(false), true; if (k === 'stop') return back(), true;
    if (k === 'ff') return this.skip(30), true; if (k === 'rew') return this.skip(-10), true; if (k === 'next' && this.o.queue) return this.next(), true;
    if (this.live) { if (k === 'chup') return this.zapTo(1), true; if (k === 'chdown') return this.zapTo(-1), true; if (k === '0' && !this.num) return this.last(), true; if (/^\d$/.test(k)) return this.digit(k), true; }
    if (!this.shown) {
      if (k === 'ok') { if (n === 1) { this.showUi(); focus(this.pp, true); } return true; }
      if (this.live) { if (k === 'up') return this.zapTo(1), true; if (k === 'down') return this.zapTo(-1), true; if (k === 'left' || k === 'right') { this.banner(); return true; } }
      else { if (k === 'left') return this.skip(-10), true; if (k === 'right') return this.skip(30), true; if (k === 'up' || k === 'down') { this.showUi(); focus(this.pp, true); return true; } }
      return true;
    }
    this.hideSoon(); if (focused() === this.bar && (k === 'left' || k === 'right')) { this.skip(k === 'left' ? -10 : 30); return true; }
    if (k === 'menu') { this.mMore(); return true; } return false;
  }
  // --- menus
  mAudio() { const a = this.eng ? this.eng.audio() : []; if (a.length < 2) return toast('Une seule piste audio dans ce flux'); menu('Audio', a.map(t => [t.n, t.set, t.on])); }
  mSubs() {
    const t = this.eng ? this.eng.subs() : [], on = t.some(x => x.on);
    menu('Sous-titres', [['Désactivés', () => { this.cues = null; this.sub.textContent = ''; t.forEach(x => x.off()); }, !on && !this.cues]].concat(t.map(x => [x.n, () => { this.cues = null; x.set(); }, x.on]), (this.srcSubs || []).map(x => [x.name || x.language, () => this.addSubs(x.url)]), [['Ajouter un lien (SRT, VTT, ASS)', () => prompt1('Lien des sous-titres', '', u => this.addSubs(u), { ph: 'https://…/film.srt' })], ['Ouvrir un fichier', () => this.fileSubs()],
      this.cues ? ['Avancer de 0,5 s', () => this.sh(-0.5), 0, 'Décalage : ' + this.shift + ' s'] : null, this.cues ? ['Retarder de 0,5 s', () => this.sh(0.5)] : null]));
  }
  sh(d) { this.shift += d; toast('Décalage : ' + this.shift + ' s'); }
  setSubs(t) { const c = parseSubs(t); if (!c.length) return toast('Sous-titres illisibles'); this.cues = c; this.shift = 0; toast(c.length + ' sous-titres chargés'); }
  async addSubs(u) { if (!u) return; const r = await net(u); r.status === 200 ? this.setSubs(r.text) : toast(why(r)); }
  fileSubs() { const i = h('input', { type: 'file' }); i.onchange = () => { const f = new FileReader(); f.onload = () => this.setSubs(f.result); if (i.files[0]) f.readAsText(i.files[0]); }; i.click(); }
  mQual() { const V = this.live ? variants(this.item) : [], l = (this.eng ? this.eng.levels() : []).concat(V.length > 1 ? V.map(x => ({ n: x.n, on: x.id === this.item.id, set: () => { this.manual = true; if (x.id !== this.item.id) this.load(x); } })) : []); if (!l.length) return toast('Ce flux n’a qu’une seule qualité'); menu('Qualité', l.map(x => [x.n, x.set, x.on])); }
  mAspect() { menu('Écran', [['fit', 'Adapter'], ['zoom', 'Remplir (recadré)'], ['fill', 'Étirer']].map(a => [a[1], () => { this.asp = a[0]; this.eng && this.eng.aspect(a[0]); }, this.asp === a[0]])); }
  mMore() {
    const cur = this.eng && this.eng.name, setE = n => { const m = S.set.eng = S.set.eng || {}; m[this.item.sid] = n; save(); if (this.eng && this.ok && !this.live) this.at = this.eng.st.pos; this.start(); };
    menu('Plus', [this.live ? null : ['Vitesse : ' + this.sp + '×', () => menu('Vitesse', [0.5, 0.75, 1, 1.25, 1.5, 2].map(r => [r + '×', () => { this.sp = r; this.eng && this.eng.rate(r); }, r === this.sp]))],
      ['Moteur web', () => setE('web'), cur === 'web', 'Retenu pour cette source'], ['Moteur Android', () => setE('natif'), cur === 'natif', 'Utile pour le son AC3 ou les fichiers MKV'], ['Ouvrir avec VLC', () => { this.eng && this.eng.pause(); NV.ext(this.url, this.title); }],
      TV ? null : ['Image dans l’image', () => NV.pip()], TV ? null : ['Verrouiller l’écran', () => this.setLock(true)]]);
  }
  setLock(b) { this.lock = b; this.unl.style.display = b ? '' : 'none'; b ? this.hideUi() : this.showUi(); }
  // --- gestes du telephone : luminosite a gauche, volume a droite, avance horizontale
  gestures() {
    if (TV) { this.gest.onclick = () => this.shown ? this.hideUi() : this.showUi(); return; }
    let x, y, mode, acc, br = 0.5, last = 0; const g = this.gest;
    g.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; mode = null; acc = 0; });
    g.addEventListener('pointermove', e => {
      if (x == null || this.lock) return; const dx = e.clientX - x, dy = e.clientY - y;
      if (!mode) { if (Math.abs(dx) > 24) mode = 'seek'; else if (Math.abs(dy) > 18) mode = x < innerWidth / 2 ? 'br' : 'vol'; else return; last = e.clientY; }
      if (mode === 'br') { br = Math.max(0.02, Math.min(1, br + (last - e.clientY) / innerHeight)); last = e.clientY; NV.bright(br); this.numEl.textContent = 'Luminosité ' + Math.round(br * 100) + ' %'; }
      else if (mode === 'vol') { acc += last - e.clientY; last = e.clientY; while (Math.abs(acc) > 22) { NV.vol(acc > 0 ? 1 : -1); acc -= acc > 0 ? 22 : -22; } }
      else if (this.live) { this.gz = dx; this.numEl.textContent = this.o.list && this.o.list.length > 1 && Math.abs(dx) > 60 ? dx < 0 ? 'Chaîne suivante ›' : '‹ Chaîne précédente' : ''; }
      else if (!this.live) { this.gs = Math.round(dx / innerWidth * 120); this.numEl.textContent = (this.gs > 0 ? '+' : '') + this.gs + ' s'; }
    });
    const up = () => { if (x == null) return; x = null; this.numEl.textContent = ''; if (!mode) { if (Date.now() - (this.tapT || 0) < 300 && !this.live) { clearTimeout(this.tapW); this.skip(this.tapX < innerWidth / 2 ? -10 : 30); } else this.tapW = setTimeout(() => this.lock ? 0 : this.shown ? this.hideUi() : this.showUi(), 200); this.tapT = Date.now(); } else if (mode === 'seek' && this.live) { if (Math.abs(this.gz || 0) > 60) this.zapTo(this.gz < 0 ? 1 : -1); this.gz = 0; } else if (mode === 'seek' && this.gs) { this.skip(this.gs); this.gs = 0; } };
    g.addEventListener('pointerdown', e => this.tapX = e.clientX); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', () => { x = null; });
    let drag = false; const at = e => { const r = this.bar.getBoundingClientRect(), s = this.eng && this.eng.st; if (s && s.dur && !this.live) { this.acc = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * s.dur; this.upd(); this.showUi(); } };
    this.barw.addEventListener('pointerdown', e => { drag = true; at(e); }); this.barw.addEventListener('pointermove', e => drag && at(e)); addEventListener('pointerup', () => { if (drag && this.acc != null && this.eng) { this.eng.seek(this.acc); this.acc = null; } drag = false; });
  }
}
