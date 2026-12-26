// node test/plant_count.js: the pictures of the cones and the gyratory without a browser: a canvas that draws nothing. What one picture asks for
// (path fills and strokes, copies) and the time our own code takes, while running and through a zoom; and that no view throws in any look or weather
const fs = require('fs'), os = require('os'), path = require('path'), { html } = require('./plant_page');
class CanvasRenderingContext2D {
  constructor(c) { this.canvas = c; this.m = [1, 0, 0, 1, 0, 0]; this.st = []; this.globalAlpha = 1; this.font = '10px x'; }
  save() { this.st.push(this.m.slice()); } restore() { const s = this.st.pop(); if (s) this.m = s; }
  setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; if (!this.m.every(isFinite)) throw new Error('bad transform ' + this.m); }
  getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  translate(x, y) { const m = this.m; if (!isFinite(x + y)) throw new Error('bad translate'); m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; } scale(x, y) { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(r) { const c = Math.cos(r), s = Math.sin(r), [a, b, C, d] = this.m; if (!isFinite(r)) throw new Error('bad angle'); this.m = [a * c + C * s, b * c + d * s, C * c - a * s, d * c - b * s, this.m[4], this.m[5]]; }
  transform(a, b, c, d, e, f) { const [A, B, C, D, E, F] = this.m; this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; }
  createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } getImageData(x, y, w, h) { return this.createImageData(w, h); } measureText(t) { return { width: String(t).length * 5 }; }
}
const P = CanvasRenderingContext2D.prototype, G = { addColorStop(t, c) { if (!(t >= 0 && t <= 1) || /NaN|undefined/.test(c)) throw new Error('bad stop ' + t + ' ' + c); }, setTransform() {} }, N = { fill: 0, stroke: 0, img: 0, off: 0 }; let screen = null;
for (const n of ['createLinearGradient', 'createRadialGradient', 'createPattern']) P[n] = (...a) => { if (n !== 'createPattern' && !a.every(isFinite)) throw new Error('bad gradient ' + a); return G; };
for (const n of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'rect', 'clip', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'putImageData', 'setLineDash', 'roundRect']) P[n] = function () {};
P.fill = function () { if (this.canvas === screen) N.fill++; else N.off++; }; P.stroke = function () { if (this.canvas === screen) N.stroke++; else N.off++; }; P.drawImage = function (c, ...a) { if (!c || !a.every(isFinite)) throw new Error('bad drawImage ' + a); if (this.canvas === screen) N.img++; };
class Canvas { constructor() { this.width = 300; this.height = 150; this.style = {}; } getContext() { return this.g || (this.g = new CanvasRenderingContext2D(this)); } }
screen = new Canvas(); const el = (t) => t === 'canvas' ? new Canvas() : { style: {}, appendChild() {}, setAttribute() {}, classList: { add() {}, remove() {} } };
Object.assign(global, { CanvasRenderingContext2D, DOMMatrix: class { constructor(m) { [this.a, this.b, this.c, this.d, this.e, this.f] = m || [1, 0, 0, 1, 0, 0]; } }, document: { createElement: el, getElementById: () => screen, addEventListener() {}, body: el(), documentElement: el() }, location: { protocol: 'file:', hostname: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, devicePixelRatio: 2, addEventListener() {}, window: global });
const js = [...html().matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n').replace(/'use strict';/g, '').replace(/performance\.now = \(\) => __t;/, ''), f = path.join(os.tmpdir(), `pc_${process.pid}.js`), rnd = Math.random; fs.writeFileSync(f, js); require(f); fs.unlinkSync(f);
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; }, med = (a, q = 0.5) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
for (const o of [{ id: 'cone', size: 0 }, { id: 'cone', size: 1, wear: 0.6 }, { id: 'cone', size: 2 }, { id: 'gyr' }, { id: 'cone', size: 1, plant: ['vsi'] }, { id: 'gyr', plant: ['sizer'] }].filter(o => !process.argv[2] || o.plant)) for (const look of ['new', 'classic']) {
  const views = scene(Object.assign({ look, secs: 25, frames: 2 }, o));
  for (const view of views) {
    scene(Object.assign({ look, secs: 25, frames: 60, view }, o)); const t = [], c = [], im = []; const S = st(); S.o.live = 1;
    for (let i = 0; i < 240; i++) { S.s.step(1 / 120); S.s.step(1 / 120); S.o.live = 0; N.fill = N.stroke = N.img = 0; const a = process.hrtime.bigint(); draw(); t.push(Number(process.hrtime.bigint() - a) / 1e6); c.push(N.fill + N.stroke); im.push(N.img); }
    const z = zoomMs(60); ok(med(c) <= 150 && med(t) <= 4, `${o.id}${o.size ?? ''} ${look} ${view}: paths ${med(c)} (95 % ${med(c, 0.95)}), copies ${med(im)}, our code ${med(t).toFixed(2)} ms (95 % ${med(t, 0.95).toFixed(2)}); zooming: worst ${z.worst.toFixed(1)} ms, paths on hidden canvases in one picture at most ${z.off}`);
  }
  for (const weather of ['rain', 'snow', 'fog', 'overcast']) { scene(Object.assign({ look, secs: 25, frames: 3, weather }, o)); }
}
function zoomMs(n) { const S = st(), C0 = S.C; let worst = 0, off = 0; for (let i = 0; i < n + 40; i++) { const f = i < n ? Math.exp(Math.sin(i / n * Math.PI * 1.5) * 1.1) : Math.exp(-1.1), H = 1558, C = { Z: C0.Z * f, ox: 360 - (360 - C0.ox) * f, oy: H / 2 - (H / 2 - C0.oy) * f }; N.off = 0; const a = process.hrtime.bigint(); draw(C); worst = Math.max(worst, Number(process.hrtime.bigint() - a) / 1e6); off = Math.max(off, N.off); } return { worst, off }; }
void rnd; ok(true, 'every view in both looks and in rain, snow, fog and overcast without an error'); console.log(bad ? bad + ' over the budget' : 'all ok'); process.exit(bad ? 1 : 0);
