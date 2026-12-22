// Deux moteurs : lecteur web (hls.js, mpegts.js, dash.js) et lecteur Android natif, avec bascule automatique.
import { NV, S, net, weak, save } from './core.js';
const load = {}; const lib = n => load[n] || (load[n] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/' + n; s.onload = ok; s.onerror = () => { delete load[n]; no(new Error('Module ' + n + ' absent')); }; document.head.appendChild(s); }));
/** Format deja reconnu pour une source : on ne refait pas l'essai a chaque chaine. */
const kc = () => S.set.kc || (S.set.kc = {});
export const kindKey = (it, url) => { try { const u = new URL(url), e = (/\.(\w{2,4})$/.exec(u.pathname) || [, ''])[1]; return (it && it.sid ? it.sid + '|' + it.k : 'x') + '|' + u.host + '|' + e; } catch (e) { return ''; } };
export const known = k => k && kc()[k];
export function remember(k, kind) { if (!k || !/^(hls|ts|dash|file|other)$/.test(kind)) return; const m = kc(); if (m[k] === kind) return; m[k] = kind; const K = Object.keys(m); if (K.length > 150) delete m[K[0]]; save(); }
export function forget(k) { if (k && kc()[k]) { delete kc()[k]; save(); } }
export async function sniff(url, hd) {
  const p = url.split('?')[0].toLowerCase();
  if (/\.m3u8$/.test(p)) return 'hls'; if (/\.mpd$/.test(p)) return 'dash'; if (/\.(mp4|m4v|webm|mov)$/.test(p)) return 'file'; if (/\.(mkv|avi|wmv|flv)$/.test(p)) return 'other'; if (/\.ts$/.test(p)) return 'ts'; if (/^(blob|file):/.test(url)) return 'file';
  try {
    const r = await net(url, { path: 'probe', headers: hd }), b = atob(r.text), t = r.type.toLowerCase();
    if (b.indexOf('#EXTM3U') >= 0 || /mpegurl/.test(t)) return 'hls'; if (/<MPD/.test(b) || /dash/.test(t)) return 'dash'; if (b.charCodeAt(0) === 0x47 || /mp2t|octet/.test(t) && b.charCodeAt(188) === 0x47) return 'ts';
    if (b.slice(4, 8) === 'ftyp' || /video\/(mp4|webm)/.test(t)) return 'file'; if (/matroska|msvideo/.test(t) || b.slice(0, 4) === '\x1aE\xdf\xa3') return 'other';
    if (/text\/html/.test(t)) return 'page'; if (r.status >= 400) return 'http' + r.status;
  } catch (e) { } return 'unknown';
}
const CAP = { auto: 9999, '1080': 1080, '720': 720, '480': 480 };
const BUF = { court: [10, 20], normal: [30, 60], long: [90, 180] };

class Web {
  constructor(v) { this.v = v; this.name = 'web'; }
  async open(url, kind, o, ev) {
    const v = this.v, cap = CAP[S.set.quality] || 9999, lo = this.lo = weak() || !!o.weak, buf = o.mini ? [8, 12] : lo ? [90, 240] : BUF[S.set.buffer] || BUF.normal; this.ev = ev; this.file = kind === 'file'; this.stalls = []; this.need = o.mini ? 0 : lo ? 3 : 0; this.big = o.live ? 8 : 12; this.dead = false; v.style.display = 'block'; this.off();
    const on = (n, f) => { v.addEventListener(n, f); this._l.push([n, f]); };
    on('playing', () => { if (!this.gating) ev.play(); }); on('waiting', () => { if (this.started && !v.seeking && !this.gating) this.stall(); else if (!this.gating) ev.wait(0); }); on('ended', () => ev.end()); on('error', () => { if (!this.dead && v.error && v.src) ev.fail('Format vidéo non pris en charge (' + v.error.code + ')'); });
    const at = o.at || 0;
    if (kind === 'hls') {
      await lib('hls.min.js'); if (this.dead) return; const H = window.Hls; if (!H.isSupported()) throw new Error('HLS non pris en charge');
      const pol = (n, ttfb, tot) => ({ default: { maxTimeToFirstByteMs: ttfb, maxLoadTimeMs: tot, timeoutRetry: { maxNumRetry: n, retryDelayMs: 0, maxRetryDelayMs: 0 }, errorRetry: { maxNumRetry: n, retryDelayMs: 800, maxRetryDelayMs: 8000 } } });
      const x = this.x = new H(Object.assign({ startPosition: at || -1, maxBufferLength: buf[0], maxMaxBufferLength: buf[1], backBufferLength: 20, enableWorker: true, capLevelToPlayerSize: lo, abrEwmaDefaultEstimate: S.set.bw || (lo ? 300000 : 800000), manifestLoadPolicy: pol(lo ? 5 : 2, 20000, lo ? 40000 : 20000), playlistLoadPolicy: pol(lo ? 8 : 4, 20000, lo ? 40000 : 20000), fragLoadPolicy: pol(lo ? 10 : 5, lo ? 30000 : 12000, lo ? 180000 : 90000) },
        lo ? { startLevel: 0, testBandwidth: false, abrBandWidthFactor: 0.7, abrBandWidthUpFactor: 0.5, liveSyncDurationCount: 6, liveMaxLatencyDurationCount: 30, maxBufferHole: 1, maxBufferSize: 40e6 } : {}));
      // Debit reel : octets recus / duree, jamais l'estimation de depart du lecteur
      x.on(H.Events.FRAG_LOADED, (e, d) => { const s = d.frag && d.frag.stats, ms = s ? s.loading.end - s.loading.start : 0; if (!s || !ms || s.total < 30000) return; const r = s.total * 8000 / ms; this.bw = this.bw ? this.bw * 0.7 + r * 0.3 : r; this.nf = (this.nf || 0) + 1; if (this.nf >= 3 && !o.mini && Date.now() - (this.bt || 0) > 10000) { this.bt = Date.now(); S.set.bw = Math.round(S.set.bw ? S.set.bw * 0.5 + this.bw * 0.5 : this.bw); save(); } });
      let net1 = 0, med = 0; x.on(H.Events.ERROR, (e, d) => { if (d.fatal && d.error) console.error('hls', d.details, d.error.message, String(d.error.stack || '').slice(0, 400)); if (!d.fatal) return; if (d.type === 'mediaError' && med++ < 2) x.recoverMediaError(); else if (d.type === 'networkError' && this.started && net1++ < 6) setTimeout(() => !this.dead && x.startLoad(), 1500); else ev.fail(d.response && d.response.code ? 'Le serveur répond ' + d.response.code : 'Flux illisible (' + d.details + ')'); });
      x.on(H.Events.MANIFEST_PARSED, () => { let m = -1; x.levels.forEach((l, i) => { if (!l.height || l.height <= cap) m = i; }); if (o.mini) x.autoLevelCapping = 0; else if (cap < 9999 && m >= 0) x.autoLevelCapping = m; if (lo && cap === 9999 && !o.mini) { let q = 0; x.levels.forEach((l, i) => { if (!l.height || l.height <= 480) q = i; }); x.autoLevelCapping = q; } this.go(); });
      x.loadSource(url); x.attachMedia(v);
    } else if (kind === 'ts') {
      await lib('mpegts.js'); if (this.dead) return; const M = window.mpegts; if (!M.isSupported()) throw new Error('TS non pris en charge');
      const x = this.m = M.createPlayer({ type: 'mpegts', isLive: !!o.live, url }, { enableWorker: false, liveBufferLatencyChasing: false, autoCleanupSourceBuffer: true, enableStashBuffer: lo || !o.live, stashInitialSize: (lo ? 512 : 128) * 1024, lazyLoad: false });
      x.on(M.Events.ERROR, (t, d) => ev.fail('Flux TS interrompu (' + d + ')')); x.on(M.Events.STATISTICS_INFO, i => { if (i && i.speed) this.bw = i.speed * 8000; }); x.attachMediaElement(v); x.load(); this.go();
    } else if (kind === 'dash') {
      await lib('dash.all.min.js'); if (this.dead) return; const x = this.d = window.dashjs.MediaPlayer().create(); x.updateSettings({ debug: { logLevel: 0 }, streaming: { buffer: { bufferTimeDefault: buf[0] } } });
      x.on('error', e => ev.fail('Flux DASH illisible')); x.initialize(v, url, true, at || undefined);
    } else { v.src = url; if (at) on('loadedmetadata', () => { if (at < v.duration - 5) v.currentTime = at; }); this.go(); }
    on('playing', () => { this.started = true; });
  }
  /** Demarrage : sur connexion faible, on remplit d'abord une reserve pour ne pas couper toutes les trois secondes. */
  go() { if (this.need) this.gate(this.need); else this.v.play().catch(() => { }); }
  ahead() { const v = this.v, b = v.buffered; for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime + 1 && b.end(i) > v.currentTime) return b.end(i) - v.currentTime; return 0; }
  gate(sec) {
    const v = this.v; if (this.gating) return; this.gating = true; v.pause(); v.preload = 'auto'; const t0 = Date.now(); let last = -1, same = 0, ta = 0, aa = 0; clearInterval(this.gt);
    this.gt = setInterval(() => { if (this.dead) return clearInterval(this.gt); const a = this.ahead(), left = v.duration && isFinite(v.duration) ? v.duration - v.currentTime - 0.5 : 1e9;
      // Demarrage court seulement si la connexion suit la video ; sinon la vraie reserve, pour ne pas couper aussitot
      if (a > 0 && !ta) { ta = Date.now(); aa = a; }
      if (!this.started && this.lo && sec < this.big && a >= Math.min(sec, left)) { const f = this.fits(a, ta, aa); if (!f && a < this.big) return; if (f && f < 1.15) sec = this.big; } same = a > last + 0.05 ? 0 : same + 1; last = a; if (!this.asked && Date.now() - t0 > 20000 && a < sec / 2) { this.asked = 1; this.ev.slow && this.ev.slow(3); if (this.dead) return; } this.ev.wait(Math.min(99, Math.round(a / Math.min(sec, left) * 100)));
      if (a >= Math.min(sec, left) || (a > 2 && (same > (this.file ? 5 : 16) || Date.now() - t0 > 45000))) { clearInterval(this.gt); this.gating = false; v.play().catch(() => { }); } }, 500);
  }
  /** La connexion suit-elle la video ? debit mesure / debit de la qualite chargee, sinon vitesse de remplissage. 0 = pas encore su. */
  fits(a, ta, aa) { const x = this.x; if (x && this.bw) { const l = x.levels[x.loadLevel >= 0 ? x.loadLevel : x.currentLevel]; if (l && l.bitrate) return this.bw / l.bitrate; } const g = ta ? (Date.now() - ta) / 1000 : 0; return g >= 2 ? Math.max(0.01, (a - aa) / g) : 0; }
  /** Coupure en cours de lecture : reserve plus grande a chaque fois, puis demande d'une version plus legere. */
  stall() { const n = Date.now(); this.stalls = this.stalls.filter(t => n - t < 120000).concat(n); if (this.lo && this.need < this.big) this.need = this.big; if (this.stalls.length >= 2 && !this.lo) { this.lo = true; this.need = this.big; if (this.x) { this.x.config.maxBufferLength = 90; this.x.config.maxMaxBufferLength = 240; } } if (this.stalls.length >= 2 && this.x && this.x.levels.length > 1) { const c = this.x.currentLevel; if (c > 0) this.x.autoLevelCapping = c - 1; } else if (this.stalls.length >= 2) this.ev.slow && this.ev.slow(this.stalls.length); if (!this.dead) this.gate(Math.min(30, Math.max(5, this.need || 5) * (this.stalls.length > 1 ? 1.6 : 1))); }
  off() { clearInterval(this.gt); this.gating = false; (this._l || []).forEach(l => this.v.removeEventListener(l[0], l[1])); this._l = []; }
  close() { this.dead = true; this.started = false; this.off(); try { this.x && this.x.destroy(); this.m && this.m.destroy(); this.d && this.d.destroy(); } catch (e) { } this.x = this.m = this.d = null; this.v.removeAttribute('src'); this.v.load(); this.v.style.display = 'none'; }
  get st() { const v = this.v, b = v.buffered; return { pos: v.currentTime || 0, dur: isFinite(v.duration) ? v.duration : 0, playing: !v.paused, buf: b.length ? b.end(b.length - 1) : 0, ah: this.ahead(), bw: this.bw || 0, h: v.videoHeight }; }
  play() { clearInterval(this.gt); this.gating = false; this.v.play().catch(() => { }); } pause() { this.v.pause(); } seek(t) { this.v.currentTime = t; } rate(r) { this.v.playbackRate = r; }
  aspect(a) { this.v.style.objectFit = { fit: 'contain', fill: 'fill', zoom: 'cover' }[a]; }
  audio() { const x = this.x; if (x) return x.audioTracks.map((t, i) => ({ n: t.name || t.lang || 'Piste ' + (i + 1), on: x.audioTrack === i, set: () => x.audioTrack = i })); const d = this.d; if (d) return d.getTracksFor('audio').map((t, i) => ({ n: t.lang || 'Piste ' + (i + 1), on: d.getCurrentTrackFor('audio') === t, set: () => d.setCurrentTrack(t) })); return []; }
  subs() { const x = this.x; return x ? x.subtitleTracks.map((t, i) => ({ n: t.name || t.lang || 'Sous-titres ' + (i + 1), on: x.subtitleDisplay && x.subtitleTrack === i, set: () => { x.subtitleTrack = i; x.subtitleDisplay = true; }, off: () => { x.subtitleTrack = -1; x.subtitleDisplay = false; } })) : []; }
  levels() { const x = this.x; if (!x || x.levels.length < 2) return []; return [{ n: 'Automatique', on: x.autoLevelEnabled, set: () => x.currentLevel = -1 }].concat(x.levels.map((l, i) => ({ n: (l.height ? l.height + 'p' : Math.round(l.bitrate / 1000) + ' kb/s') + (l.bitrate ? ' • ' + (l.bitrate / 1e6).toFixed(1) + ' Mb/s' : ''), on: !x.autoLevelEnabled && x.currentLevel === i, set: () => { x.autoLevelCapping = -1; x.currentLevel = i; } })).reverse()); }
}
class Native {
  constructor() { this.name = 'natif'; this.s = {}; }
  async open(url, kind, o, ev) {
    this.on = false; this.s = {}; document.body.classList.add('clear'); NV.npOpen(url, JSON.stringify(o.headers || {}), Math.floor(o.at || 0));
    this.t = setInterval(() => { const s = this.s = JSON.parse(NV.npState()); if (s.err) { clearInterval(this.t); ev.fail(s.err); return; } if (s.ended) { clearInterval(this.t); ev.end(); return; } if (s.ready && !s.buffering && (s.playing || !this.on)) { if (!this.on || this.w) ev.play(); this.on = true; this.w = false; } else if (s.buffering && !this.w) { this.w = true; ev.wait(); } }, 400);
  }
  close() { clearInterval(this.t); NV.np('close', ''); document.body.classList.remove('clear'); }
  get st() { const s = this.s; return { pos: s.pos || 0, dur: s.dur || 0, playing: !!s.playing, buf: (s.dur || 0) * (s.buf || 0) / 100, h: s.h }; }
  play() { NV.np('play', ''); } pause() { NV.np('pause', ''); } seek(t) { NV.np('seek', String(t)); } rate(r) { NV.np('rate', String(r)); } aspect(a) { NV.np('aspect', a); }
  audio() { return (this.s.tracks || []).filter(t => t[1] === 2).map((t, i) => ({ n: t[2] && t[2] !== 'und' ? t[2] : 'Piste ' + (i + 1), on: this.a === t[0] || (this.a == null && i === 0), set: () => { this.a = t[0]; NV.np('track', String(t[0])); } })); }
  subs() { return []; } levels() { return []; }
}
export function plan(kind, o) {
  const pref = o.engine || S.set.engine; if (pref === 'web' || pref === 'natif') return pref === 'web' ? ['web', 'natif'] : ['natif', 'web'];
  if (o.headers) return ['natif', 'web']; if (kind === 'dash') return ['web']; if (window.LumoraOld) return ['natif', 'web']; if (kind === 'other' || kind === 'unknown') return ['natif', 'web']; return ['web', 'natif'];
}
export const make = (n, v) => n === 'web' ? new Web(v) : new Native();

// ---- sous-titres externes SRT, VTT, ASS
export function parseSubs(t) {
  const out = [], T = s => { const p = s.trim().replace(',', '.').split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }; t = t.replace(/\r/g, '').replace(/^\uFEFF/, '');
  if (/^\[Script Info\]/m.test(t)) { t.split('\n').forEach(l => { if (!/^Dialogue:/.test(l)) return; const p = l.slice(9).split(','); out.push([T(p[1]), T(p[2]), p.slice(9).join(',').replace(/\{[^}]*\}/g, '').replace(/\\[Nn]/g, '\n')]); }); }
  else t.split(/\n\n+/).forEach(b => { const m = /((?:\d+:)?\d+:\d+[.,]\d+)\s*-->\s*((?:\d+:)?\d+:\d+[.,]\d+)[^\n]*\n([\s\S]+)/.exec(b); if (m) out.push([T(m[1]), T(m[2]), m[3].replace(/<[^>]+>/g, '').trim()]); });
  return out.sort((a, b) => a[0] - b[0]);
}
