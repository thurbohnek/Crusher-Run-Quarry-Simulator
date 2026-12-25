// Pictures of the machines of msim.js in both looks: node test/bench_shot.js <outdir> <ids> [views] [looks] [weather] [seconds]
// Also counts path fills and strokes a picture, and times the drawing (ms of script a picture).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const b = fs.readFileSync(root + '/build.js', 'utf8'), order = eval(/const order = (\[[\s\S]*?\])/.exec(b)[1]).filter(n => n !== 'audio' && n !== 'game'), DRAW = eval(/const DRAW = (\[[\s\S]*?\])/.exec(b)[1]);
const rd = (n) => { const f = `${root}/src/${n}.js`; return !fs.existsSync(f) ? '' : fs.readFileSync(f, 'utf8').replace(/^'use strict';\n/, '').replace('  /*PLANTS*/\n', () => DRAW.map(rd).join('\n')); };
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><canvas id="cv"></canvas><script>'use strict';\n${order.map(rd).join('\n').replace(/<\/script/gi, '<\\/script')}
const cv = document.getElementById('cv'); let S = null; Render.init(cv);
window.make = (id, look, w, sec, o) => { if (S) S.sim.dispose(); Look.set(look); const s = Career.newGame('Rockside'); s.seed = 9; s.day = 100; Object.assign(s, o && o.save); const D = Stations.get(id), W = { kind: w, wet: w === 'rain' ? 1 : 0, wind: 0.3 }, sim = D.make(s, { seed: 7, weather: W, set: o && o.set, plant: o && o.plant }); if (o && o.settle) { sim.settle(); for (let i = 0; i < 240; i++) sim.step(1 / 120); } if (o && o.stop) sim.stop(); if (o && o.jam) { sim.jamDue = 1e9; sim.steelDue = 1e9; }
  if (o && o.jam && sim.m) { for (let i = 0; i < 12 * 120; i++) sim.step(1 / 120); if (o.jam === 'steel') { sim.steelDue = 0; for (let i = 0; i < 40 * 120 && !(sim.scrap && sim.scrap.seen); i++) sim.step(1 / 120); } else { if (o.jam === 'lump') sim.m.jk = 1; if (o.jam === 'slab') sim.m.jk = 0; sim.jamDue = 0; for (let i = 0; i < 60 * 120 && !sim.jam; i++) sim.step(1 / 120); if (sim.jam) sim.jam.p = 0.35; } }
  for (let i = 0; i < sec * 120; i++) { if (o && o.steel === i) sim.steel(); sim.step(1 / 120); if (sec * 120 - i > 80) sim.fx.length = 0; } S = { sim, D, W, hour: o && o.hour || 10 }; Render.resize(o && o.w || 390, o && o.h || 844, 2); };
const camera = (v) => { const V = typeof S.D.ui.views === 'function' ? S.D.ui.views(S.sim) : S.D.ui.views, b = V[v] || Object.values(V)[0], h = Math.min(1080, 720 / cv.width * cv.height - 480), Z = Math.min(720 / (b[2] - b[0]), h / (b[3] - b[1])); return { Z, ox: 360 - (b[0] + b[2]) / 2 * Z, oy: 150 + h / 2 - (b[1] + b[3]) / 2 * Z }; };
window.shoot = (v, n = 40, move = true) => { const C = v === null ? S.C : S.C = typeof v === 'string' ? camera(v) : v, a = [], g = cv.getContext('2d'); for (let i = 0; i < n; i++) { if (move) for (let k = 0; k < 2; k++) S.sim.step(1 / 120); const t = performance.now(); Render.bench.frame(S.sim, C, S.W, { dt: 1 / 60, hour: S.hour, time: S.sim.time }); a.push(performance.now() - t); } return { first: a[0], a: a.slice(1).sort((x, y) => x - y), max: Math.max(...a.slice(1)) }; };
window.fills = () => { const P = CanvasRenderingContext2D.prototype, o = {}, n = { fill: 0, stroke: 0, fillRect: 0, drawImage: 0 }; for (const k in n) { o[k] = P[k]; P[k] = function () { if (this.canvas === cv) n[k]++; return o[k].apply(this, arguments); }; } shoot(null, 1); for (const k in n) P[k] = o[k]; return n; };
window.views = () => Object.keys(typeof S.D.ui.views === 'function' ? S.D.ui.views(S.sim) : S.D.ui.views);
</script>`;
module.exports = { html };
if (require.main === module) (async () => {
  const [out, ids, views = '', looks = 'new,classic', weather = 'sun', sec = '14', opt = '{}'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 400, height: 860 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
  await p.setContent(html);
  for (const id of ids.split(',')) for (const look of looks.split(',')) {
    await p.evaluate(([i, l, w, s, o]) => make(i, l, w, s, o), [id, look, weather, +sec, JSON.parse(opt)]);
    for (const v of views ? views.split(',') : await p.evaluate(() => views())) { const r = await p.evaluate((v) => { const q0 = shoot(v, 50); const q = shoot(null, 60); q.first = q0.first; q.max0 = q0.max; return { f: q.first, m: q.a[q.a.length >> 1], x: q.max, y: q.max0, n: fills() }; }, v);
      const u = await p.evaluate(() => cv.toDataURL('image/jpeg', 0.9)); fs.writeFileSync(`${out}/${id}_${v}_${look}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log(id, v, look, `first ${r.f.toFixed(0)} ms, median ${r.m.toFixed(1)}, worst ${r.x.toFixed(0)} (first second ${r.y.toFixed(0)})`, JSON.stringify(r.n)); }
  }
  await br.close();
})();
