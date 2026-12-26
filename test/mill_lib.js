// Shared by the tests of the hammer mill and the VSI: the sources as one plain node module (fast, not vm), and a picture page.
const fs = require('fs'), path = require('path'), os = require('os'), root = path.join(__dirname, '..');
const bj = fs.readFileSync(path.join(root, 'build.js'), 'utf8'), order = eval(/const order = (\[[\s\S]*?\]);/.exec(bj)[1]), DRAW = eval(/const DRAW = (\[[\s\S]*?\]);/.exec(bj)[1]);
const has = (n) => fs.existsSync(path.join(root, 'src', n + '.js')), rd = (n) => fs.readFileSync(path.join(root, 'src', n + '.js'), 'utf8').replace(/^'use strict';\n/, '');
function sim() {
  const f = path.join(os.tmpdir(), `mill_bundle_${process.pid}.js`), names = order.filter(n => has(n) && !['audio', 'look', 'look_machine', 'render', 'game', 'i18n'].includes(n));
  fs.writeFileSync(f, `'use strict';\n${names.map(rd).join('\n')}\nmodule.exports = { Stations, Career, MATS, Rocks, Phys, Machine, HammerMill: typeof HammerMill !== 'undefined' ? HammerMill : null, VsiSim: typeof VsiSim !== 'undefined' ? VsiSim : null, HM: typeof HM !== 'undefined' ? HM : null };`);
  try { return require(f); } finally { fs.unlinkSync(f); }
}
function page() {
  const src = (n) => n !== 'render' ? rd(n) : rd(n).replace('  /*PLANTS*/\n', () => DRAW.filter(has).map(rd).join('\n')), js = order.filter(n => has(n) && n !== 'audio' && n !== 'game').map(src).join('\n');
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><canvas id="cv"></canvas><script>window.requestIdleCallback=()=>0;</script><script>'use strict';\n${js.replace(/<\/script/gi, '<\\/script')}
const cv = document.getElementById('cv'); Render.init(cv); let P = null;
window.open_ = (o) => { Look.set(o.look || 'new'); const s = Career.newGame('Rockside'); s.seed = 9; const w = { kind: o.weather || 'sun', wet: o.weather === 'rain' ? 1 : 0, wind: 0.3 }, D = Stations.get(o.id); P = { D, sim: D.make(s, { seed: o.seed || 7, weather: w, set: o.set, plant: o.plant, kit: o.kit }), w, t: 0, C: null }; Render.resize(o.w || 390, o.h || 700, o.dpr || 2); return Object.keys(views()); };
const views = () => typeof P.D.ui.views === 'function' ? P.D.ui.views(P.sim) : P.D.ui.views;
window.look_ = (v) => Look.set(v);
window.run_ = (sec) => { for (let i = 0; i < sec * 120; i++) { P.sim.step(1 / 120); if (i < sec * 120 - 40) P.sim.fx.length = 0; } return P.sim.m.state; };
window.view_ = (v) => { const b = typeof v === 'string' ? views()[v] : v, W = 720, H = Render.plant.H || W * cv.height / cv.width, Z = Math.min(W / (b[2] - b[0]), H / (b[3] - b[1])); P.C = { Z, ox: W / 2 - (b[0] + b[2]) / 2 * Z, oy: H / 2 - (b[1] + b[3]) / 2 * Z }; P.C.cx = (360 - P.C.ox) / Z; P.C.cy = (H / 2 - P.C.oy) / Z; };
window.frame_ = (dt = 1 / 60) => { P.t += dt; Render.plant.frame(P.sim, P.C, P.w, { dt, hour: 9.5, time: P.t, shake: 0 }); };
window.live_ = (n) => { for (let i = 0; i < n; i++) { P.sim.step(1 / 120); P.sim.step(1 / 120); frame_(); if (P.sim.fx.length > 60) P.sim.fx.splice(0, P.sim.fx.length - 60); } };
window.sim_ = (f) => (new Function('s', 'P', 'return ' + f))(P.sim, P);
// ms per picture (script only, then with the raster forced out) and the number of path fills and strokes
window.time_ = (n) => { const X = CanvasRenderingContext2D.prototype, c = { fill: 0, stroke: 0, drawImage: 0, fillRect: 0 }, own = {}; for (const k in c) { own[k] = X[k]; X[k] = function (...a) { c[k]++; return own[k].apply(this, a); }; } live_(4); for (const k in c) c[k] = 0; live_(20); const one = {}; for (const k in c) one[k] = Math.round(c[k] / 20); for (const k in own) X[k] = own[k];
  const a = [], st = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); P.sim.step(1 / 120); P.sim.step(1 / 120); const t1 = performance.now(); frame_(); a.push(performance.now() - t1); st.push((t1 - t0) / 2); cv.getContext('2d').getImageData(0, 0, 1, 1); P.sim.fx.splice(0, Math.max(0, P.sim.fx.length - 60)); } const q = (v, p) => +v.sort((x, y) => x - y)[Math.floor(v.length * p)].toFixed(2); return { draw50: q(a, .5), draw95: q(a, .95), drawMax: q(a, .999), step50: q(st, .5), step95: q(st, .95), one }; };
</script>`;
}
module.exports = { sim, page };
