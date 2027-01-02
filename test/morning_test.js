// What lies on the feeder at 07:00 (a player, 2.1.2027): a fair share of the load the blast plan gives, and yesterday's stones as they were. node test/morning_test.js
const load = require('./load'), L = load(load.all()), { Sim, Career, MATS, TIERS, Machine } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = (tier, lv, plan, seed) => { const s = Career.newGame('S'); Object.assign(s, { tier, blastPlan: plan, day: 9, css: Math.round((TIERS[tier].css[0] + TIERS[tier].css[1]) / 2) }); s.up.loader = lv; return [s, new Sim(s, { seed, weather: { kind: 'sun', wet: 0, wind: 0.3 } })]; };
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
for (const [tier, lv] of [[0, 0], [0, 1], [1, 1], [2, 1], [4, 3]]) { const M = {}; for (const plan of ['fine', 'normal']) {
  const A = [], B = []; let ka = 0, kb = 0, ba = 0, bb = 0, t = 0, trips = 0, away = 0; const f = TIERS[tier].feed;
  for (let seed = 1; seed <= 24; seed++) { const [s, q] = mk(tier, lv, plan, seed), x = Sim.blastSpec(s), items = []; for (let i = 0; i < Sim.buckets(s); i++) items.push(...q.makeLoad(() => MATS.gneis, x));
    q.preload(items); for (const it of items) { const d = it.mm * 0.87, w = d ** 3; B.push(d); kb += w; if (d > f) bb += w; } for (const b of q.rocks) { const d = b.rock.De, w = d ** 3; A.push(d); ka += w; t += b.rock.mass * q.TLm / 1000; if (d > f) ba += w; }
    if (seed <= 8) { const em = q.emit.bind(q); q.emit = (k, o) => { if (k === 'trip') trips++; em(k, o); }; q.start(); for (let i = 0; i < 120 * 15; i++) q.step(1 / 120); for (const b of q.rocks) if (!b.rock.passed && (b.y < -2500 || b.x > Machine.G.FEED.x1 + 400 || !isFinite(b.x))) away++; } }
  M[plan] = med(A); const pa = ba / ka, pb = bb / kb;
  ok(med(A) < med(B) * 1.25 && med(A) > med(B) * 0.8 && Math.abs(pa - pb) < 0.13, `${TIERS[tier].name}, truck ${lv}, ${plan}: middle stone ${med(A).toFixed(0)} mm (load ${med(B).toFixed(0)}), too big ${(pa * 100).toFixed(0)} % (load ${(pb * 100).toFixed(0)} %), ${(t / 24).toFixed(0)} t`); ok(!away && trips <= 3, `   ${trips} trips in 8 mornings, no stone thrown away`); }
  ok(M.fine < M.normal, '   a fine blast gives finer stones in the morning'); }
// yesterday's stones
for (const tier of [0, 2, 4]) { const [s, q] = mk(tier, 1, 'fine', 5); q.preload(q.makeLoad(() => MATS.granitt, Sim.blastSpec(s)).concat(q.makeLoad(() => MATS.marmor, Sim.blastSpec(s)))); for (let i = 0; i < 240; i++) q.step(1 / 120);
  const S = JSON.parse(JSON.stringify(q.leftStones())), [, p] = mk(tier, 1, 'coarse', 77); p.preload(S.map(z => ({ de: z[0], mm: z[0], mat: MATS[z[1]] }))); const T = p.leftStones(), same = S.length === T.length && S.every((z, i) => Math.abs(z[0] - T[i][0]) <= 2 + z[0] * 0.03);
  ok(S.length > 3 && same && p.leftStones().filter(z => z[1] === 'marmor').length === S.filter(z => z[1] === 'marmor').length, `${TIERS[tier].name}: the ${S.length} stones from yesterday are there, same sizes and rock, whatever the plan today`); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
