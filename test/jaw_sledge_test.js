// The sledge at the jaw: a block on the feeder can be split when the feeder stands still, and a block across the opening can be reached on every size. node test/jaw_sledge_test.js
const load = require('./load'), L = load(load.all()), { Sim, Career, MATS, Machine, TIERS, Rocks } = L, G = Machine.G, F = G.FEED, DT = 1 / 120; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
for (const tier of [0, 1, 2, 3, 4]) for (const seed of [1, 2]) {
  const c = TIERS[tier].css, s = Career.newGame('S'); Object.assign(s, { tier, css: Math.round((c[0] + c[1]) / 2), feedLv: 3 }); const q = new Sim(s, { seed, weather: { kind: 'sun', wet: 0, wind: 0.3 } }), run = (t) => { for (const e = q.time + t; q.time < e;) { q.step(DT); q.fx.length = 0; } }; q.start();
  const R = G.GAPE * 0.6, b = q.addRock(Rocks.genBlockPoly(R, MATS.gneis, q.rng, 0), G.FX + R * 2.2, F.y0 - R * 1.3, 0, MATS.gneis, {}); run(0.6);
  ok(q.bigOn === b, `${TIERS[tier].name}: a big block on the feeder`); let r = q.sledgeCheck(b.x); ok(r.why === 'feeder', '   while the feeder runs: no');
  s.feedLv = 0; run(1.2); const x0 = b.x; run(1.5); ok(Math.abs(b.x - x0) < 5, '   the feeder at 0: it lies still'); r = q.sledgeCheck(b.x); ok(r.ok && r.tg.b === b && r.tg.y < b.y && q.m.state === 'run', '   the sledge reaches the top of it, the crusher may run');
  const kg = () => q.rocks.reduce((a, o) => a + o.rock.mass, 0) + q.parts.filter(p => p.src === 'hammer' || p.src === 'blast').reduce((a, p) => a + p.kg, 0), m0 = kg(); let n = 0; for (; n < 400 && q.D.splits < 1; n++) { const t = q.rocks.filter(o => q.onPan(o)).sort((a, o) => o.rock.rad - a.rock.rad)[0]; if (!t) break; q.sledgeHit(t.x + (n % 3 - 1) * t.rock.rad * 0.2, 1); run(0.25); }
  ok(q.D.splits >= 1, `   split after ${n} blows`); ok(Math.abs(kg() - m0) < m0 * 0.05, `   the pieces weigh what it did (${m0.toFixed(0)} / ${kg().toFixed(0)} kg)`);
  // across the opening
  const w = q.wedgeIn(); run(0.3); let hit = 0; for (const k of [-0.6, 0, 0.6]) if (q.sledgeCheck(w.x + k * w.rock.rad).ok) hit++; ok(hit === 3, `   the block across the opening is reached at ${hit} of 3 places while it runs`);
}
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
