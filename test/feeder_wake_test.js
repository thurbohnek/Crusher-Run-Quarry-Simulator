// The feeder turned off and on again: the stones lying on the pan must move again.
// (Bug 15.12.2026: with the feeder off, the stones on the pan fall asleep; when the feeder started again nothing woke
//  them, so the pan stood full and the jaw ran empty until the pry bar disturbed them.)
// node test/feeder_wake_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js']);
const { Sim, MATS, TIERS, Machine } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
for (const tier of [0, 3]) {
  const T = TIERS[tier], save = { tier, css: Math.round((T.css[0] + T.css[1]) / 2 / 5) * 5, plates0: 0.15, feedLv: 5, up: { breaker: 0, hydro: false, magnet: false, loader: tier ? 2 : 0 } };
  const sim = new Sim(save, { seed: 5 }), dt = 1 / 120, G = Machine.G;
  const onPan = () => sim.rocks.filter(b => !b.rock.passed && b.x > G.FEED.x0 + 20 && b.y < G.TOP);
  let t = 0;
  const run = (secs, load) => { const end = t + secs; let next = t; while (t < end) { if (load && t >= next) { sim.callLoader(sim.makeLoad(() => MATS.granitt)); next += 3; } if (sim.m.state === 'stop') sim.start(); if (sim.m.state === 'trip' && sim.m.timer <= 0) sim.clearChamber(); sim.step(dt); t += dt; } };
  run(12, true);                     // fill the pan
  save.feedLv = 0; run(30, false);   // feeder off: the stones settle and fall asleep
  const asleep = onPan().filter(b => !b.awake).length, n0 = onPan().length, x0 = new Map(onPan().map(b => [b, b.x])), fed0 = sim.D.fedT, t0 = sim.D.tonnes;
  save.feedLv = 5; run(15, false);   // feeder on again, no new loads
  const moved = [...x0.keys()].filter(b => b.dead || !sim.rocks.includes(b) || Math.abs(b.x - x0.get(b)) > 20).length;
  console.log(`     ${T.name}: ${n0} stones on the pan, ${asleep} asleep; after 15 s on: ${moved} moved, +${(sim.D.tonnes - t0).toFixed(1)} t crushed`);
  ok(n0 > 0 && moved >= Math.ceil(n0 * 0.6) && sim.D.tonnes - t0 > 0.05, `${T.name}: the pan empties again after the feeder was off`);
}
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
