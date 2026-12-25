// The picture-test page (look_page.js) in node, without a browser: canvases that draw nothing but keep the size and the transform.
// Good for counting what is drawn and for the time our own code takes; not for pictures. load(ref) -> the page's window
const vm = require('vm'); const { html } = require('./look_page'); const { inPage } = require('./draw_page');
class CanvasRenderingContext2D {
  constructor(c) { this.canvas = c; this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0; this.st = []; this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.font = '10px x'; }
  save() { this.st.push([this.a, this.b, this.c, this.d, this.e, this.f, this.globalAlpha, this.globalCompositeOperation, this.fillStyle, this.strokeStyle, this.lineWidth]); }
  restore() { const s = this.st.pop(); if (s) [this.a, this.b, this.c, this.d, this.e, this.f, this.globalAlpha, this.globalCompositeOperation, this.fillStyle, this.strokeStyle, this.lineWidth] = s; }
  setTransform(a, b, c, d, e, f) { if (typeof a === 'object') ({ a, b, c, d, e, f } = a); this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f; }
  resetTransform() { this.setTransform(1, 0, 0, 1, 0, 0); }
  getTransform() { return { a: this.a, b: this.b, c: this.c, d: this.d, e: this.e, f: this.f }; }
  transform(a, b, c, d, e, f) { const t = this; t.setTransform(t.a * a + t.c * b, t.b * a + t.d * b, t.a * c + t.c * d, t.b * c + t.d * d, t.a * e + t.c * f + t.e, t.b * e + t.d * f + t.f); }
  translate(x, y) { this.e += this.a * x + this.c * y; this.f += this.b * x + this.d * y; }
  scale(x, y) { this.a *= x; this.b *= x; this.c *= y; this.d *= y; }
  rotate(r) { const c = Math.cos(r), s = Math.sin(r), { a, b, c: C, d } = this; this.a = a * c + C * s; this.b = b * c + d * s; this.c = C * c - a * s; this.d = d * c - b * s; }
  createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
  getImageData(x, y, w, h) { return this.createImageData(w, h); }
  measureText(t) { return { width: String(t).length * (parseFloat(/(\d+(\.\d+)?)px/.exec(this.font)?.[1]) || 10) * 0.45 }; }
}
const stops = () => ({ addColorStop() {}, setTransform() {} });
for (const n of ['createLinearGradient', 'createRadialGradient', 'createPattern', 'createConicGradient']) CanvasRenderingContext2D.prototype[n] = function () { return stops(); };
for (const n of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'fill', 'stroke', 'clip', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'putImageData', 'setLineDash']) CanvasRenderingContext2D.prototype[n] = function () {};
class Canvas { constructor() { this._w = 300; this._h = 150; this.style = {}; } get width() { return this._w; } set width(v) { this._w = v | 0; if (this.g) this.g.resetTransform(); } get height() { return this._h; } set height(v) { this._h = v | 0; if (this.g) this.g.resetTransform(); } getContext() { return this.g || (this.g = new CanvasRenderingContext2D(this)); } toDataURL() { return ''; } }
// (one page in a process: it takes over this one's global names. A context of its own from vm would make our code several times slower)
function load(ref = null) {
  const cv = new Canvas(), el = (t) => t === 'canvas' ? new Canvas() : { style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, setAttribute() {}, getContext() { return null; } };
  class DOMMatrix { constructor(m) { [this.a, this.b, this.c, this.d, this.e, this.f] = m || [1, 0, 0, 1, 0, 0]; } }
  const real = performance.now.bind(performance);
  const w = { window: globalThis, performance: { now: () => real() }, document: { createElement: el, getElementById: () => cv, addEventListener() {}, body: el('div'), documentElement: el('html') }, location: { protocol: 'file:', hostname: '' }, navigator: { userAgent: 'node', language: 'en' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, CanvasRenderingContext2D, DOMMatrix, Path2D: class { }, Image: class { }, addEventListener() {}, devicePixelRatio: 2, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  for (const k in w) Object.defineProperty(globalThis, k, { value: w[k], writable: true, configurable: true });
  const js = [...html(ref).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1].replace(/<\\\/script/g, '</script')); vm.runInThisContext(js.join('\n').replace(/'use strict';/g, '') + '\n' + inPage, { filename: 'page.js' }); return globalThis;
}
module.exports = { load };
