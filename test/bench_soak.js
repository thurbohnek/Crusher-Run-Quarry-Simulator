// Soak of the impact crusher, the four-roll crusher and the sizer, on AUTO, a stuck stone freed after 7 s.
// node test/bench_soak.js [ids] [seconds] [seeds] [quarry]
const B = require('./bench_lib'), { performance: P } = require('perf_hooks');
const [ids = 'hsi,rolls,sizer', sec = 600, seeds = '3,7,21', q] = process.argv.slice(2), mods = { hsi: B.Impactor, rolls: B.Rolls, sizer: B.Sizer };
let bad = 0; const no = (t) => { bad++; console.log('   FAIL ' + t); };
for (const id of ids.split(',')) for (const seed of seeds.split(',').map(Number)) {
  const s = B.Career.newGame('T'); s.seed = 9; if (q) { s.quarry = +q; }
  const G0 = JSON.stringify(B.Machine.G), s0 = JSON.stringify(s), M0 = JSON.stringify(B.MATS), sim = new B.MachineSim(s, { machine: mods[id], seed }); const c0 = process.cpuUsage(), n = sec * 120, t = new Float64Array(n), ev = {}; sim.on((e) => { ev[e] = (ev[e] || 0) + 1; });
  let g = 0, tp = 0, gn = 0, rk = 0, lo = 0, lv = 0, bal = 0, line = [];
  for (let i = 0; i < n; i++) { const a = P.now(); sim.step(1 / 120); if (sim.jam && sim.jam.t > 7) sim.jam.p = 1; t[i] = P.now() - a; sim.fx.length = 0; if (i % 120 === 0) { if (i > 1800) { g += sim.good; tp += sim.tphNow; lo += sim.load; lv += sim.level; gn++; } rk = Math.max(rk, sim.rocks.length); const b = sim.balance(); bal = Math.max(bal, Math.abs(b.err) / Math.max(1, b.fed)); } if (i % 7200 === 7199) line.push(`${sim.tphNow.toFixed(0)}/${sim.set.feed.toFixed(0)}/${sim.mod.worn(sim).toFixed(2)}`); }
  const cu = process.cpuUsage(c0), mean = (cu.user + cu.system) / 1000 / n, w = t.slice().sort(), c = sim.balance();
  console.log(`${id} seed ${seed}: t/h ${(tp / gn).toFixed(0)} good ${(g / gn).toFixed(2)} load ${(lo / gn).toFixed(2)} level ${(lv / gn).toFixed(2)} | trips ${sim.D.trips} leaks ${sim.leaks} pressed ${sim.pressed || 0} jolts ${sim.jolts || 0} balance ${(bal * 100).toFixed(3)} % rej ${c.rej.toFixed(0)} of ${c.fed.toFixed(0)} kg | stones max ${rk}, grains ${sim.parts.length} | step ${mean.toFixed(2)} ms CPU, wall p95 ${w[n * 0.95 | 0].toFixed(2)}, p99.9 ${w[n * 0.999 | 0].toFixed(1)} | <63 ${(sim.under(63) * 100).toFixed(0)}% | ${JSON.stringify(ev)}\n   t/h / feed / wear each minute: ${line.join('  ')}${sim.leakAt ? ' leaks at ' + JSON.stringify(sim.leakAt.slice(0, 4)) : ''}`);
  if (sim.leaks) no('leaks'); if (bal > 0.002) no('mass balance'); if (mean > 2.5) no('slow'); if (g / gn < 0.6) no('AUTO does not run it well');
  const st = JSON.parse(JSON.stringify(sim.settings())); sim.dispose(); sim.dispose(); if (JSON.stringify(B.Machine.G) !== G0) no('Machine.G not restored'); if (JSON.stringify(s) !== s0) no('the save was changed'); if (JSON.stringify(B.MATS) !== M0) no('MATS changed');
  const b = new B.MachineSim(s, { machine: mods[id], seed, set: st }); if (Math.abs(b.set.feed - st.feed) > 0.01 || Math.abs(b.mod.worn(b) - mods[id].worn(sim)) > 0.01) no('settings lost'); b.dispose();
}
console.log(bad ? bad + ' FAILED' : 'ok'); process.exit(bad ? 1 : 0);
