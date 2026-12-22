// Complements pour les WebView d'Android 6 et 7 (Chrome 44 a 60). Sans effet sur les appareils recents.
/* eslint-disable */
(function () {
  window.LumoraOld = !window.PointerEvent || !window.Reflect;
  function def(o, k, f) { if (!o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); }
  // Tableaux binaires (Chrome 45) : hls.js, mpegts.js et dash.js s'en servent pour decouper la video
  ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array'].forEach(function (n) {
    var C = window[n]; if (!C) return; var P = C.prototype, A = Array.prototype;
    ['indexOf', 'lastIndexOf', 'forEach', 'every', 'some', 'reduce', 'reduceRight', 'join', 'find', 'findIndex'].forEach(function (k) { if (A[k]) def(P, k, function () { return A[k].apply(this, arguments); }); });
    def(P, 'includes', function (v, i) { return A.indexOf.call(this, v, i) >= 0 || (v !== v && A.some.call(this, function (x) { return x !== x; })); });
    def(P, 'fill', function (v, b, e) { var l = this.length; b = b == null ? 0 : b < 0 ? Math.max(l + b, 0) : Math.min(b, l); e = e == null ? l : e < 0 ? Math.max(l + e, 0) : Math.min(e, l); for (var i = b; i < e; i++) this[i] = v; return this; });
    def(P, 'slice', function (b, e) { var s = this.subarray(b == null ? 0 : b, e == null ? this.length : e), r = new this.constructor(s.length); r.set(s); return r; });
    def(P, 'map', function (f, t) { var r = new this.constructor(this.length); for (var i = 0; i < this.length; i++) r[i] = f.call(t, this[i], i, this); return r; });
    def(P, 'filter', function (f, t) { var r = []; for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) r.push(this[i]); return new this.constructor(r); });
    def(P, 'reverse', function () { for (var i = 0, j = this.length - 1; i < j; i++, j--) { var x = this[i]; this[i] = this[j]; this[j] = x; } return this; });
    def(P, 'copyWithin', function (t, b, e) { var s = this.slice(b, e == null ? this.length : e); this.set(s.subarray(0, Math.max(0, Math.min(s.length, this.length - t))), t); return this; });
    def(C, 'from', function (a, f, t) { var L = A.slice.call(a.length != null ? a : Array.from(a)), r = new C(L.length); for (var i = 0; i < L.length; i++) r[i] = f ? f.call(t, L[i], i) : L[i]; return r; });
    def(C, 'of', function () { return C.from(arguments); });
  });
  def(Object, 'assign', function (t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; });
  def(Object, 'getOwnPropertyDescriptors', function (o) { var r = {}; Object.getOwnPropertyNames(o).concat(Object.getOwnPropertySymbols ? Object.getOwnPropertySymbols(o) : []).forEach(function (k) { r[k] = Object.getOwnPropertyDescriptor(o, k); }); return r; });
  def(Object, 'values', function (o) { return Object.keys(o).map(function (k) { return o[k]; }); });
  def(Object, 'entries', function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }); });
  def(Array, 'from', function (a, f) { var r = []; if (a && typeof a.forEach === 'function' && a.size !== undefined) a.forEach(function (v, k) { r.push(a instanceof Map ? [k, v] : v); }); else if (a && a.length !== undefined) r = [].slice.call(a); else if (a && a.next) for (var n = a.next(); !n.done; n = a.next()) r.push(n.value); return f ? r.map(f) : r; });
  def(Array.prototype, 'includes', function (x) { return this.indexOf(x) >= 0; }); def(String.prototype, 'includes', function (x) { return this.indexOf(x) >= 0; });
  def(Array.prototype, 'find', function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i, this)) return this[i]; });
  def(Array.prototype, 'findIndex', function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i, this)) return i; return -1; });
  def(Array.prototype, 'fill', function (v) { for (var i = 0; i < this.length; i++) this[i] = v; return this; });
  def(String.prototype, 'padStart', function (n, c) { var s = String(this); while (s.length < n) s = (c || ' ') + s; return s; });
  def(Number, 'isFinite', function (x) { return typeof x === 'number' && isFinite(x); }); def(Number, 'isNaN', function (x) { return x !== x; });
  def(NodeList.prototype, 'forEach', Array.prototype.forEach);
  def(Promise, 'allSettled', function (a) { return Promise.all([].slice.call(a).map(function (p) { return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; }, function (e) { return { status: 'rejected', reason: e }; }); })); });
  def(Array.prototype, 'flatMap', function (f) { return [].concat.apply([], this.map(f)); }); def(Array.prototype, 'flat', function () { return [].concat.apply([], this); });
  if (!Array.prototype.entries) def(Array.prototype, 'entries', function () { return this.map(function (v, i) { return [i, v]; }); });
  def(Promise.prototype, 'finally', function (f) { return this.then(function (v) { f(); return v; }, function (e) { f(); throw e; }); });
  if (!Element.prototype.closest) Element.prototype.closest = function (s) { var e = this; while (e && e.nodeType === 1) { if ((e.matches || e.webkitMatchesSelector).call(e, s)) return e; e = e.parentElement; } return null; };
  if (!window.URLSearchParams) window.URLSearchParams = function (s) {
    var l = [], d = function (x) { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch (e) { return x; } };
    if (s && typeof s === 'object') Object.keys(s).forEach(function (k) { l.push([k, String(s[k])]); });
    else String(s || '').replace(/^\?/, '').split('&').forEach(function (p) { if (!p) return; var i = p.indexOf('='); l.push([d(i < 0 ? p : p.slice(0, i)), i < 0 ? '' : d(p.slice(i + 1))]); });
    this.get = function (k) { for (var i = 0; i < l.length; i++) if (l[i][0] === k) return l[i][1]; return null; };
    this.has = function (k) { return this.get(k) !== null; };
    this.append = function (k, v) { l.push([String(k), String(v)]); };
    this.set = function (k, v) { l = l.filter(function (x) { return x[0] !== k; }); l.push([String(k), String(v)]); };
    this.forEach = function (f) { l.forEach(function (x) { f(x[1], x[0]); }); };
    this.toString = function () { return l.map(function (x) { return encodeURIComponent(x[0]) + '=' + encodeURIComponent(x[1]); }).join('&'); };
  };
  if (window.URL && !('searchParams' in URL.prototype)) Object.defineProperty(URL.prototype, 'searchParams', { get: function () { return new URLSearchParams(this.search); } });
  // Avant Chrome 50, play() ne renvoie pas de promesse
  var play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return play.apply(this, arguments) || Promise.resolve(); };
  if (!('key' in KeyboardEvent.prototype)) Object.defineProperty(KeyboardEvent.prototype, 'key', { get: function () { var c = this.keyCode || this.which; return { 13: 'Enter', 27: 'Escape', 32: ' ', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' }[c] || String.fromCharCode(c).toLowerCase(); } });
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { var g = navigator.webkitGetUserMedia; if (g) { var md = navigator.mediaDevices || {}; md.getUserMedia = function (c) { return new Promise(function (a, b) { g.call(navigator, { video: c.video && c.video.facingMode ? { optional: [{ facingMode: 'environment' }] } : c.video, audio: !!c.audio }, a, b); }); }; if (!navigator.mediaDevices) try { Object.defineProperty(navigator, 'mediaDevices', { value: md }); } catch (e) { } } }
  // Evenements "pointer" (Chrome 55) recrees a partir du tactile et de la souris
  if (!window.PointerEvent) {
    var last = 0, send = function (t, p, o) { var e = document.createEvent('Event'); e.initEvent(t, true, true); e.clientX = p.clientX; e.clientY = p.clientY; e.pointerId = 1; e.pointerType = 'touch'; o.dispatchEvent(e); return e; };
    var tgt = null; Element.prototype.setPointerCapture = function () { };
    document.addEventListener('touchstart', function (e) { last = Date.now(); tgt = e.target; send('pointerdown', e.touches[0], tgt); }, true);
    document.addEventListener('touchmove', function (e) { last = Date.now(); if (tgt) { send('pointermove', e.touches[0], tgt); if (tgt.closest('.gest,.touch,.pbarw')) e.preventDefault(); } }, true);
    document.addEventListener('touchend', function (e) { last = Date.now(); if (tgt) send('pointerup', e.changedTouches[0], tgt); tgt = null; }, true);
    document.addEventListener('touchcancel', function (e) { last = Date.now(); if (tgt) send('pointercancel', e.changedTouches[0], tgt); tgt = null; }, true);
    [['mousedown', 'pointerdown'], ['mousemove', 'pointermove'], ['mouseup', 'pointerup']].forEach(function (m) { document.addEventListener(m[0], function (e) { if (Date.now() - last > 800) send(m[1], e, e.target); }, true); });
  }
})();
