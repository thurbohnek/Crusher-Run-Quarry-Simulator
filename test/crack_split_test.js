// The crack of a stone being squeezed never goes away, and the stone parts where it ran. node test/crack_split_test.js
const load = require('./load'), { Sim, Career, MATS, TIERS, ConeSim, Poly } = load(load.all()); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
for (const tier of [0, 1]) {
  let shrunk = 0, many = 0, across = 0, along = 0, other = 0, grown = 0;
  for (const seed of [1, 2, 3]) {
    const s = Career.newGame('C'); s.tier = tier; s.css = Math.round((TIERS[tier].css[0] + TIERS[tier].css[1]) / 2); s.feedLv = 5; const q = new Sim(s, { seed, weather: { kind: 'sun', wet: 0 } }); q.start();
    const crush = q.crushRock.bind(q); q.crushRock = (b, i) => { const r = b.rock, c = q.mainCrack(r), go = r.go, g = c && c.grow, k = crush(b, i); if (go && c) { if (c.done) along++; else other++; if (g >= 0.5) grown++; } return k; };
    const seen = new Map();
    for (let i = 0; i < 60 * 120; i++) {
      q.step(1 / 120); q.fx.length = 0; if (q.feederRoom() && q.loader.cd <= 0 && !q.loader.busy) q.callLoader(q.truckLoad(() => MATS.gneis, Sim.blastSpec(s)), false);
      if (i % 6 === 0) for (const b of q.rocks) { const M = b.rock.cracks.filter(c => c.main); if (M.length > 1) many++; for (const c of M) { if (seen.get(b) > c.grow) shrunk++; seen.set(b, c.grow); if (c.grow > 0.3 && !b.rock.go && !c.done) across++; } }
    }
  }
  ok(!shrunk && !many, `tier ${tier}: one crack a stone, and it never gets shorter (${shrunk}, ${many})`); ok(!across, `        never right across without the stone giving (${across})`);
  ok(along > 10 && other <= along * 0.1, `        ${along} parted along the crack, ${other} elsewhere`); ok(grown >= along * 0.8, `        and it had run through before (${grown})`);
}
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
