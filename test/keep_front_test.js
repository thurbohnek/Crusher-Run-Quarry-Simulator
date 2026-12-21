// Stones may not be squeezed through the guard plate or into the swing jaw (21.12.2026); over the rim they still go.
// node test/keep_front_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career, Sim, Machine, MATS, Rocks, TIERS } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const put = (tier, x, y, guard = 1, R = 35) => {
  const s = Career.newGame('T'); s.tier = tier; s.guard = guard; s.css = Math.round((TIERS[tier].css[0] + TIERS[tier].css[1]) / 2);
  const sim = new Sim(s, { seed: 3, weather: Career.weather(s, 1) }); s.autoFeed = false;
  const b = sim.addRock(Rocks.genBlockPoly(R, MATS.gneis, sim.rng, 0), x, y, 0, MATS.gneis); return { sim, b };
};
const run = (o, sec) => { for (let i = 0; i < sec * 120; i++) o.sim.step(1 / 120); return o; };
for (const tier of [0, 1, 2, 3, 4]) {
  let o = run(put(tier, -45, 0), 0.3);
  ok(o.b.x > -18 && !o.sim.D.overspill, `tier ${tier}: a stone pressed past the middle of the guard comes back in front (x ${o.b.x.toFixed(0)})`);
  o = run(put(tier, -80, -230), 0.1);
  ok(o.b.x < -18, `tier ${tier}: a stone over the rim is not pulled back (x ${o.b.x.toFixed(0)}, y ${o.b.y.toFixed(0)})`);
  o = put(tier, 0, 0); const G = Machine.G, y = (G.TOP + G.BOT) / 2, fx = G.FX - Machine.gapAtY(o.sim, y) - o.sim.m.toothPx;
  o.b.x = fx - 20; o.b.y = y; run(o, 0.4);
  const f2 = G.FX - Machine.gapAtY(o.sim, o.b.y) - o.sim.m.toothPx;
  ok(o.b.dead || o.b.y > G.BOT || o.b.x > f2 - 2, `tier ${tier}: a piece inside the swing jaw comes out into the chamber`);
}
{ const o = run(put(0, -70, 0, 0), 0.1); ok(o.b.x < -18, 'a broken guard: the stone is free to fall out behind'); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
