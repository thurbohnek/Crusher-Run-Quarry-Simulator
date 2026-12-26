// A small page with only the machines of cone.js and gyratory.js and their drawing: fixed clock and random numbers. Used by plant_shot.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
function html() {
  const rd = (n) => fs.readFileSync(path.join(root, 'src', n + '.js'), 'utf8').replace(/^'use strict';\n/, ''), b = fs.readFileSync(path.join(root, 'build.js'), 'utf8');
  const order = eval(/const order = (\[[\s\S]*?\])/.exec(b)[1]), DRAW = eval(/const DRAW = (\[[\s\S]*?\])/.exec(b)[1]).filter(n => fs.existsSync(path.join(root, 'src', n + '.js')));
  const js = order.filter(n => n !== 'audio' && n !== 'game' && fs.existsSync(path.join(root, 'src', n + '.js'))).map(n => n === 'render' ? rd(n).replace('  /*PLANTS*/\n', () => DRAW.map(rd).join('\n')) : rd(n)).join('\n');
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><canvas id="cv"></canvas><script>
let __s = 1, __t = 1000; const __seed = (v) => { __s = v; }; Math.random = () => { __s = (__s * 16807) % 2147483647; return __s / 2147483647; };
const __now = performance.now.bind(performance); performance.now = () => __t; window.requestIdleCallback = () => 0;
</script><script>'use strict';
${js.replace(/<\/script/gi, '<\\/script')}
const cv = document.getElementById('cv'), sims = {}; let S = null, H = 1280, cnt = 0;
{ const P = CanvasRenderingContext2D.prototype; for (const k of ['fill', 'stroke']) { const f = P[k]; P[k] = function (...a) { if (this.canvas === cv) cnt++; return f.apply(this, a); }; } }
const MIX = () => [[MATS.gneis, 0.5], [MATS.granitt, 0.3], [MATS.skifer, 0.2]];   // what the first quarry gives
const make = (o) => o.id === 'gyr' ? new GyrSim({ seed: o.seed || 7, mat: o.mat, set: o.set, kit: o.kit, mats: o.mat ? null : MIX() }) : new ConeSim({ size: o.size ?? 1, seed: o.seed || 7, mat: o.mat, wear: o.wear, set: o.set, kit: o.kit, mats: o.mat ? null : MIX(), pile: o.pile, scale: o.scale });
const viewsOf = (s) => { const d = Stations.get(s.isPlant), v = d ? d.ui.views : ConeSim.VIEWS; return typeof v === 'function' ? v(s) : v; };
const fit = (b) => { const t = H * 0.14, h = H * 0.76, Z = Math.min(620 / (b[2] - b[0]), h / (b[3] - b[1])); return { Z, ox: 312 - (b[0] + b[2]) / 2 * Z, oy: t + h / 2 - (b[1] + b[3]) / 2 * Z }; };
// o: id, size, mat, wear, look, view (name or box), secs, until (text of a condition on s), w, h, dpr, weather, hour
window.scene = (o) => {
  __seed(7); __t = 1000; Look.set(o.look || 'new'); if (!window.__init) { Render.init(cv); window.__init = 1; }
  const key = JSON.stringify([o.id, o.size, o.mat, o.wear, o.secs, o.until, o.set, o.seed, o.steel, o.kit, o.cause]); let s = sims[key]; const w = { kind: o.weather || 'sun', wet: o.weather === 'rain' ? 1 : 0, wind: 0.3 };
  if (!s) { s = sims[key] = make(o); s.weather = w; if (o.steel) s.steel(); const N = (o.secs || 20) * 120; for (let i = 0; i < N; i++) { s.step(1 / 120); if (i < N - 200) s.fx.length = 0; } if (o.cause) { s.settle(); s.cause(o.cause); for (let i = 0; i < 60; i++) s.step(1 / 120); } if (o.until) { const f = new Function('s', 'return ' + o.until); for (let i = 0; i < 40000 && !f(s); i++) { s.step(1 / 120); if (i % 100 === 0) s.fx.length = 0; } } }
  const W = o.w || 390, h = o.h || 844; Render.resize(W, h, o.dpr || 2); cv.style.width = W + 'px'; H = Math.max(1280, Math.round(720 * h / W));
  S = { s, w, o, C: fit(typeof o.view === 'object' ? o.view : viewsOf(s)[o.view || Object.keys(viewsOf(s))[0]]) }; for (let i = 0; i < (o.frames || 40); i++) window.draw(); return Object.keys(viewsOf(s));
};
window.st = () => S;
window.draw = (C) => { __t += 16; const s = S.s; if (S.o.live !== 0) { s.step(1 / 120); s.step(1 / 120); } cnt = 0; Render.plant.frame(s, C || S.C, S.w, { dt: 0.016, hour: S.o.hour || 9.5, time: __t / 1000, shake: 0 }); if (s.fx.length > 60) s.fx.splice(0, s.fx.length - 60); return cnt; };
// CPU ms per picture for the drawing alone (the simulation runs in between), median, 95 % and worst; path fills and strokes on the screen
window.timeIt = (n) => { const a = [], c = [], s = S.s; S.o.live = 0; for (let i = 0; i < n; i++) { s.step(1 / 120); s.step(1 / 120); const t = __now(); c.push(window.draw()); a.push(__now() - t); } S.o.live = 1; a.sort((x, y) => x - y); c.sort((x, y) => x - y); return { ms: a[n >> 1], p95: a[Math.floor(n * 0.95)], max: a[n - 1], paths: c[n >> 1], pathsMax: c[n - 1] }; };
// a zoom from the picture's view into its middle and back, every picture forced out: the slowest ones
window.zoomIt = (n) => { const a = [], g = cv.getContext('2d'), C0 = S.C; for (let i = 0; i < n; i++) { const f = Math.exp(Math.sin(i / n * Math.PI) * 1.1), C = { Z: C0.Z * f, ox: 360 - (360 - C0.ox) * f, oy: H / 2 - (H / 2 - C0.oy) * f }; const t = __now(); window.draw(C); g.getImageData(0, 0, 1, 1); a.push(__now() - t); } const b = a.slice().sort((x, y) => y - x); return { worst: b.slice(0, 5).map(v => +v.toFixed(1)), median: +b[n >> 1].toFixed(1) }; };
</script>`;
}
module.exports = { html };
