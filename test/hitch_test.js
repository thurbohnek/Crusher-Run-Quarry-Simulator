// The longest picture (our own processor time, physics and drawing) when something happens: a truck tips, the view moves, the light or
// the resolution changes, a new day begins. Without a browser (fake_canvas.js): the graphics chip's part is not in it, look_hitch.js has
// the raster. Time of this thread only, so other work on the machine counts little. node test/hitch_test.js [tiers] [looks] [only]
const { load } = require('./fake_canvas'), vm = require('vm'); const [tiers = '2,4', looks = 'classic,new', only = ''] = process.argv.slice(2);
const DRAW = 20, ALL = 50;   // ms: the drawing part, and the whole picture (two steps of physics with ~400 stones are 8–15 ms here)
const w = load(); w.cpu = process.threadCpuUsage ? () => { const c = process.threadCpuUsage(); return (c.user + c.system) / 1000; } : () => performance.now(); w.ONLY = only; let fails = 0;
const run = (tier, look) => { w.full({ tier, view: 'near', look, warm: 200 }); return vm.runInThisContext(`(() => {
  const sim = FULL.sim, out = []; let hour = 10; const pn = performance.now; performance.now = cpu;   // (the budgets of the game go by the same clock)
  const one = (f, i) => { __t += 16.7; let a = cpu(); tick(FULL); tick(FULL); const s = cpu() - a; a = cpu(); if (f) f(i); draw(1 / 60); return [s, cpu() - a]; };
  const many = (n, f) => { const A = []; for (let i = 0; i < n; i++) A.push(one(f, i)); return A; };
  const go = (name, f) => { if (ONLY && !name.startsWith(ONLY)) return; const A = f(), T = A.map(r => r[0] + r[1]).sort((a, b) => a - b), D = A.map(r => r[1]).sort((a, b) => a - b); out.push({ name, all: T[T.length - 1], p95: T[T.length * 0.95 | 0], med: T[T.length >> 1], draw: D[D.length - 1], dmed: D[D.length >> 1] }); };
  const come = () => { let k = 0; while (sim.loader.busy && k++ < 1200) one(); return many(420); };
  go('standing still', () => many(150)); go('a truck comes and tips', come);
  go('the same, Show all', () => { Render.showAll(sim); many(100); const A = come(); Render.resetView(); many(100); return A; });
  go('moving the view', () => many(80, () => Render.panBy(sim, 7, 2))); go('it comes to rest', () => many(60));
  go('pinching', () => many(80, i => Render.zoomAt(sim, 330, 800, i % 40 < 20 ? 0.95 : 1 / 0.95))); go('zooming in', () => many(30, () => Render.zoomAt(sim, 330, 800, 1 / 0.97))); go('after a zoom', () => many(110));
  go('Show all opens', () => many(110, i => { if (!i) Render.showAll(sim); })); go('Show all closes', () => many(110, i => { if (!i) Render.resetView(); }));
  go('the light moves', () => many(240, () => { S.o.hour = (hour += 8 / 150 / 60 * 4); }));
  go('another resolution', () => many(120, i => { if (i % 60 === 0) Render.resize(parseFloat(cv.style.width), parseFloat(cv.style.height), i ? 2 : 1.5); }));
  go('the heaps grow', () => { Render.showAll(sim); many(80); return many(160, () => { sim.pileT *= 1.004; }); });
  go('a new day', () => { S.w = Object.assign({}, S.w, { kind: 'overcast' }); FULL.s.day++; return many(80); });
  performance.now = pn; return out; })()`); };
for (const t of tiers.split(',').map(Number)) for (const l of looks.split(',')) {
  console.log(`PE-${[400, 600, 900, 1200, 1500][t]}, ${l}:                longest  95 %  median | drawing: longest  median (ms)`);
  for (const r of run(t, l)) { const bad = r.draw > DRAW || r.all > ALL; if (bad) fails++; const f = (x, n) => x.toFixed(1).padStart(n); console.log(`${bad ? 'FAIL' : 'ok  '} ${r.name.padEnd(28)} ${f(r.all, 6)} ${f(r.p95, 6)} ${f(r.med, 6)}  | ${f(r.draw, 8)} ${f(r.dmed, 12)}`); }
}
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
