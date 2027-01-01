// Every jaw can be overfilled when nobody looks (docs/CONE-SHIFT.md 3): AUTO, the feeder at full, no tool used: a warning in good time, then the relay trips. At feeder 3 the heap
// over the mouth does nothing. node test/heap_test.js [tiers]
const load = require('./load'), L = load(load.all()), { Sim, Career, MATS, TIERS } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
function shift(tier, lv, plan, secs, tend) {
  const s = Career.newGame('T'); Object.assign(s, { tier, day: 30, seed: 12, css: (TIERS[tier].css[0] + TIERS[tier].css[1]) / 2, feedLv: lv, blastPlan: plan }); s.up.loader = Math.min(3, tier); s.up.truck2 = tier > 1;
  const q = new Sim(s, { seed: 7, weather: { kind: 'sun', wet: 0, wind: 0.3 } }), dep = Career.deposit(s), W = Object.values(dep).reduce((a, b) => a + b), pick = () => { let r = q.rng() * W; for (const k in dep) if ((r -= dep[k]) <= 0) return MATS[k]; return MATS.gneis; };
  let warn = 0, trip = 0, press = 0; q.on((t) => { if (t === 'heap' && !warn) warn = q.time; if (t === 'trip' && !trip) trip = q.time; }); q.start();
  while (q.time < secs && !trip) { if (q.m.state === 'run' && !q.loader.busy && q.loader.cd <= 0 && q.feederRoom()) { const it = q.truckLoad(pick, Sim.blastSpec(s)); if (it.length) q.callLoader(it, false); } if (tend && q.stepN % 1200 === 0) q.tended = q.time; q.step(1 / 120); q.fx.length = 0; press = Math.max(press, q.m.press || 0); }
  return { warn, trip, press };
}
for (const t of (process.argv[2] || '0,1,2,3,4').split(',').map(Number)) {
  const r = shift(t, 5, t < 2 ? 'fine' : 'normal', 160); ok(r.trip > 18 && r.trip < 60 && r.warn > 0 && r.trip - r.warn > 10, `${TIERS[t].name}: feeder at full: warning at ${r.warn.toFixed(0)} s, trips at ${r.trip.toFixed(0)} s`);
  const n = shift(t, 3, t < 2 ? 'fine' : 'normal', 40); ok(n.press === 0 && !n.warn, `${TIERS[t].name}: feeder at 3: the heap does nothing`);
}
// one step below full: a big heap that is left alone does it too, later, and told long before; a blow with a tool now and then starts the time again (Ørjan, 2.1.2027)
{ const r = shift(0, 4, 'normal', 160); ok(r.trip > 35 && r.warn > 0 && r.trip - r.warn > 20, `PE-400 at 4, left alone: warning at ${r.warn.toFixed(0)} s, trips at ${r.trip.toFixed(0)} s`); const q = shift(0, 4, 'normal', 160, true); ok(!q.trip, 'PE-400 at 4, somebody sees to it every ten seconds: no trip'); }
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
