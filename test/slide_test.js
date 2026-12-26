// From machine to machine with all of them bought, the way game.js does it: one of each family (FAM) stands ready, the others are
// opened as they are. What the first picture of each costs (our own time and hidden canvases painted), and the worst of the next 60.
// Ready ones must cost next to nothing; a cold one is painted at once, before the slide begins (it is a wait, not a jerk).
// Without a browser. node test/slide_test.js [looks] [x: list what is painted] [rounds]
if (!process.env.ASLEEP) { console.log("asleep: the plant of many machines is not in this release (docs/CONE-SHIFT.md). ASLEEP=1 runs it"); process.exit(0); }
const { load } = require('./fake_canvas'), vm = require('vm'), [looks = 'new,classic', list = '', rounds = '2'] = process.argv.slice(2), w = load(); let fails = 0; if (list) w.LIST = {};
w.cpu = () => { const c = process.threadCpuUsage(); return (c.user + c.system) / 1000; };
for (const look of looks.split(',')) {
  w.full({ tier: 4, view: 'near', every: true, look, warm: 300, secs: 4 });
  const R = vm.runInThisContext(`(() => { const out = [], pn = performance.now, s = FULL.s, F = { top: 205, bot: 1000 }, copy = (o) => JSON.parse(JSON.stringify(o)), put = (a, b) => { for (const k in a) if (!(k in b)) delete a[k]; Object.assign(a, copy(b)); };
    const FAM = { cone: 'plant', gyr: 'plant', mill: 'mill', vsi: 'vsi' }, fam = (id) => FAM[id] || 'bench', fit = ([x0, y0, x1, y1]) => { const h = F.bot - F.top, Z = Math.min(716 / (x1 - x0), h / (y1 - y0)); return { Z, ox: 360 - (x0 + x1) / 2 * Z, oy: F.top + h / 2 - (y0 + y1) / 2 * Z }; };
    const g0 = copy(Machine.G), kept = {}, jaw = () => { __t += 16.7; tick(FULL); tick(FULL); const a = cpu(); draw(1 / 60); return cpu() - a; };
    const make = (id) => { const def = Stations.get(id), a = cpu(); let sim, G; try { sim = def.make(copy(s), { seed: 5, weather: FULL.w }); for (let i = 0; i < 2; i++) sim.step(1 / 120); G = copy(Machine.G); } finally { put(Machine.G, g0); } const V = typeof def.ui.views === 'function' ? def.ui.views(sim) : def.ui.views; return { id, sim, G, C: fit(V[Object.keys(V)[0]]), t: 0, made: cpu() - a }; };
    const withG = (p, f) => { put(Machine.G, p.G); try { return f(); } finally { p.G = copy(Machine.G); put(Machine.G, g0); } };
    const prep = (p) => { let m = 0; for (let i = 0; i < 1500; i++) { let d; const a = cpu(); d = withG(p, () => Render.stationPrep(p.sim, p.C, FULL.w, { dt: 1e-9, hour: 10, time: 0 })); m = Math.max(m, cpu() - a); if (d) break; } return m; };
    const sta = (p) => withG(p, () => { __t += 16.7; p.t += 1 / 60; p.sim.step(1 / 120); p.sim.step(1 / 120); const a = cpu(); Render.station(p.sim, p.C, FULL.w, { dt: 1 / 60, hour: 10 + p.t / 60, time: p.t }); const d = cpu() - a; if (p.sim.trimFx) p.sim.trimFx(); else p.sim.fx.length = 0; return d; });
    for (let i = 0; i < 100; i++) jaw(); performance.now = cpu; for (const id of ['cone', 'mill', 'vsi', 'hsi']) prep(kept[fam(id)] = make(id));
    const order = ['cone', 'gyr', 'hsi', 'rolls', 'sizer', 'mill', 'vsi', 'jaw']; for (let r = 0; r < ${+rounds}; r++) for (const id of order) {
      let p = null, was = 'cold', make0 = 0; if (id !== 'jaw') { p = kept[fam(id)]; if (p && p.id === id) was = 'ready'; else { const a = cpu(); if (p && p.sim.dispose) withG(p, () => p.sim.dispose()); p = kept[fam(id)] = make(id); make0 = cpu() - a; } } else was = 'jaw';
      const one = p ? () => sta(p) : jaw, px = (f) => { recArea(true); srcs = new Set(); on = true; const d = f(); on = false; const q = recArea(false); return [d, q]; }, [d0, p0] = px(one); if (window.LIST) for (const [c, [a, f]] of TOUCH) if (a > 0.08) { const k = id + ' ' + was + ' ' + f; LIST[k] = (LIST[k] || 0) + a; }
      let m = 0, mp = 0, over = 0; for (let i = 0; i < 60; i++) { const [d, q] = px(one); m = Math.max(m, d); mp = Math.max(mp, q); if (q > 0.3) { over++; if (window.LIST) for (const [c, [a, f]] of TOUCH) if (a > 0.08) { const k = 'NEXT ' + id + ' ' + f; LIST[k] = (LIST[k] || 0) + a; } } } out.push({ r, id, was, make: make0, d0, p0, m, mp, over }); }
    performance.now = pn; return out; })()`);
  console.log(look + '\n  round machine state  make ms | first picture ms   Mpx | next 60: longest ms  most Mpx  over 0.3 Mpx');
  for (const q of R) { const bad = q.was !== 'cold' && (q.d0 > 40 || q.p0 > 2.5) || q.p0 > 24 || q.m > 30 || q.mp > 2; if (bad) fails++; console.log(`${bad ? 'FAIL' : 'ok  '} ${q.r + 1}  ${q.id.padEnd(6)} ${q.was.padEnd(6)} ${q.make.toFixed(1).padStart(7)} | ${q.d0.toFixed(1).padStart(10)} ${q.p0.toFixed(2).padStart(11)} | ${q.m.toFixed(1).padStart(12)} ${q.mp.toFixed(2).padStart(12)} ${String(q.over).padStart(8)}`); }
}
if (list) console.log(Object.entries(w.LIST).sort((a, b) => b[1] - a[1]).slice(0, 400).map(([k, v]) => v.toFixed(2) + ' ' + k.slice(0, 150)).join('\n'));
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
