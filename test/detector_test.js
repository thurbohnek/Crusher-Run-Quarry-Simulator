// The metal detector on the feeder, and buying a crusher two sizes up. node test/detector_test.js [screenshot dir]
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C, Sim, MATS, Machine, TIERS } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// physics: with steel in every load, does it stop in time, is it let go, and does the toggle plate live
for (const tier of [0, 1]) for (const det of [false, true]) {
  let tog = 0, stops = 0, on = 0, steel = 0, stuck = 0;
  for (const seed of [1, 2]) {
    const s = C.newGame('T'); s.tier = tier; s.css = TIERS[tier].css[1]; s.spareToggle = 99; if (det) s.up.detector = true; if (tier) s.up.loader = 1;
    const sim = new Sim(s, { seed, weather: { wet: 0 } }), m = () => [MATS.marmor, MATS.gneis][(sim.rng() * 2) | 0]; let wait = 0;
    sim.on(t => { if (t === 'metal') stops++; if (t === 'metalOk') on++; }); const em = sim.emit; sim.emit = function (t, o) { if (t === 'metal' && o.first) stops++; if (t === 'metalOk') on++; return em.call(this, t, o); };
    sim.start();
    for (let i = 0; i < 120 * 60; i++) {
      if (sim.m.state === 'stop' || (sim.m.state === 'trip' && sim.m.timer <= 0)) sim.start();
      if (sim.feederRoom() && !sim.loader.busy && sim.loader.cd <= 0) { steel++; sim.callLoader(sim.makeLoad(m, Sim.blastSpec(s)), true); }
      if (sim.metal) { wait += 1 / 120; if (sim.m.feedV) stuck++; if (wait > 3) { const b = sim.metal.b; if (b && sim.rocks.includes(b)) { sim.removeRock(b); } wait = 0; } } else wait = 0;
      sim.step(1 / 120); sim.fx.length = 0;
    }
    tog += sim.D.toggles;
  }
  if (det) { ok(stops > 2 && on > 0 && !stuck, `PE tier ${tier}: ${steel} loads with steel, the feeder stopped ${stops} times and started again ${on} times`); ok(tog <= ok.t * 0.35, `PE tier ${tier}: ${tog} broken toggle plates against ${ok.t} without the detector`); } else ok.t = tog;
}
{ // letting it through, and an old save
  const s = C.newGame('T'); s.up.detector = true; const sim = new Sim(s, { seed: 2, weather: { wet: 0 } }); sim.start(); const F = Machine.G.FEED, k = Sim.COIL;
  sim.addRock([{ x: -12, y: -8 }, { x: 12, y: -8 }, { x: 12, y: 8 }, { x: -12, y: 8 }], F.x0 + (F.x1 - F.x0) * k * 0.7, F.y0 + (F.y1 - F.y0) * k * 0.7 - 20, 0, MATS.steel, {}); for (let i = 0; i < 30; i++) sim.step(1 / 120);
  ok(sim.metal && !sim.m.feedV, 'steel under the coil: the feeder stands'); ok(sim.metalPass(), 'the player turns the feeder up'); for (let i = 0; i < 10; i++) sim.step(1 / 120); ok(!sim.metal && sim.m.feedV > 0, 'and it runs');
  const o = new Sim(C.newGame('O'), { seed: 2, weather: { wet: 0 } }); o.start(); o.step(1 / 120); ok(o.m.feedV > 0 && !o.metalPass(), 'without a detector nothing is different'); }
{ // the shop: from PE-400, and crushers two sizes up
  const s = C.newGame('T'); s.money = 1e9; ok(C.buyUpgrade(s, 'detector') === 'ok' && C.owned(s, 'detector'), 'the detector can be bought with the PE-400');
  const of = C.tierOffers(s); ok(of.length === 4 && of.every((o, i) => o.next.id === i + 1), 'all four bigger crushers are offered'); const m = s.money, o = of[2];
  ok(C.buyTier(s, 3) === 'ok' && s.tier === 3 && Math.abs(m - s.money - o.price) < 1, 'straight from the PE-400 to the PE-1200, at the price on the button'); ok(C.buyTier(s, 2) === 'no' && s.tier === 3, 'never a smaller one');
  const p = C.newGame('P'); p.money = C.tierOffers(p)[1].price - 1; ok(C.buyTier(p, 2) === 'money' && p.tier === 0, 'not without the money'); ok(C.buyTier(p) === 'ok' && p.tier === 1, 'the next size as before');
  const old = C.newGame('Old'); old.econ = 1; old.money = 1e9; ok(C.tierOffers(old).length === 3 && C.buyTier(old, 4) === 'no', 'no PE-1500 in the old economy'); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
