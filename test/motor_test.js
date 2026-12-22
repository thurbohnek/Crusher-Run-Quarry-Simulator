// The drive: starting is not an overload, a blocked shaft still trips, the biggest motor carries its load, worn parts are told.
// node test/motor_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career, Sim, Machine, TIERS } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (tier, o = {}) => { const s = Career.newGame('T'); s.tier = tier; s.css = TIERS[tier].css[1]; Object.assign(s, o); return new Sim(s, { seed: 3, weather: { wet: 0 } }); };
const spin = (sim, sec, f) => { for (let i = 0; i < sec * 120 && sim.m.state === 'run'; i++) { if (f) f(i / 120); Machine.drive(sim, 1 / 120); } };
for (const tier of [0, 1, 2, 3, 4]) {
  let sim = mk(tier); sim.stop(); sim.m.w = 0; sim.start(); spin(sim, 15);
  ok(sim.m.state === 'run' && sim.m.w > 0.95 * sim.m.w0, `tier ${tier}: starts from standstill without tripping (${sim.m.state}, ${(sim.m.w / sim.m.w0 * 100).toFixed(0)} % speed)`);
  sim = mk(tier); sim.stop(); sim.m.w = 0; sim.start(); let t = 0; spin(sim, 30, (x) => { t = x; sim.m.block = 3; });
  ok(sim.m.state === 'trip', `tier ${tier}: a blocked shaft still trips (${t.toFixed(1)} s)`);
  sim = mk(tier); spin(sim, 60, () => { sim.m.pendingJ = TIERS[tier].kw * 1000 * 1.6 / 120; });
  ok(sim.m.state === 'trip', `tier ${tier}: a lasting 60 % overload still trips`);
}
// what the biggest crusher took from metre-sized blocks when it tripped with 250 kW (measured 22.12.2026): 225 kW, with peaks of 850 kW
{ const sim = mk(4); let i = 0; spin(sim, 60, () => { sim.m.pendingJ = (i++ % 480 < 60 ? 850e3 : 225e3) / 120; }); ok(sim.m.state === 'run', `tier 4 carries a full chamber of big blocks (heat ${sim.m.heat.toFixed(2)})`); }
{ const top = (v) => { const sim = mk(2, { vbelt: v }); sim.m.w = 0.5 * sim.m.w0; Machine.drive(sim, 1 / 120); return sim.m.amps; }; ok(top(0.05) < top(1) * 0.85 && top(0.4) === top(1), 'worn V-belts pull less, good ones do not'); }
{ const s = Career.newGame('T'); s.vbelt = 0.1; s.bearing = 0.9; ok(Career.wornParts(s).map(w => w.id).join() === 'vbelt', 'worn belts are told'); s.vbelt = 0.8; ok(!Career.wornParts(s).length, 'nothing is told when the machine is fine');
  s.vbelt = 0.1; const D = { runT: 100, trips: 3 }; ok(/tripped 3.*V-belts/.test(Career.advice(s, { netDay: 1 }, D)), 'the tip after the shift names the belts: ' + Career.advice(s, { netDay: 1 }, D)); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
