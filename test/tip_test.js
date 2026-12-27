// The truck tips real stones (sim.js: updateLoader): they lie in the bed, slide out over the tail when it is steep enough, and are the same bodies all the way.
// node test/tip_test.js [tiers]
const load = require('./load'), L = load(load.all()), { Sim, Career, MATS, TIERS, Rocks, Machine, Phys } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const make = (tier, plan = 'normal', lv = Math.min(3, tier), feedLv = 3) => { const s = Career.newGame('T'); Object.assign(s, { tier, seed: 12, day: 30, css: (TIERS[tier].css[0] + TIERS[tier].css[1]) / 2, blastPlan: plan, feedLv }); s.up.loader = lv; return new Sim(s, { seed: 7, weather: { kind: 'sun', wet: 0, wind: 0.3 } }); };
for (const [tier, plan, lv] of [[0, 'normal', 0], [0, 'fine', 1], [1, 'normal', 1], [2, 'normal', 2], [3, 'coarse', 3], [4, 'normal', 3]].filter(q => !process.argv[2] || process.argv[2].includes(q[0]))) {
  const q = make(tier, plan, lv), T = `${TIERS[tier].name}, truck ${q.up.loader}, ${plan}: `, F = Machine.G.FEED; q.start(); q.callLoader(q.truckLoad(() => MATS.gneis, Sim.blastSpec(q.save)), tier === 2);
  const g = q.trGeom(), I = q.loader.items, n = I.length; let kg = 0; for (const it of I) if (!it.mat.steel) kg += Rocks.props(L.Poly.simplify(it.poly, 2.4, 0.015), it.mat, q.mmpx).mass;
  const want = (kg + q.loader.estMass * 0.06 + q.loader.gritKg + q.loader.soilFinesKg) * q.TLm / 1000;
  let jump = 0, far = 0, deep = 0, into = 0, slide = 0, first = 0, left = 0, behind = 0, sum = 0, steps = 0, crown = null, old = new Map(), was = new Set();
  while (q.loader.busy && q.time < 40) {
    const t0 = performance.now(); q.step(1 / 120); const d = performance.now() - t0; q.fx.length = 0; steps++; sum += d;
    const po = q.trPose(q.loader.t), H = g.hinge, c = Math.cos(po.tilt), s = Math.sin(po.tilt), bodies = I.filter(it => it.b && !it.b.dead).map(it => it.b);
    if (!crown && q.loader.t > g.T1 - 0.3) { const h = (a, b) => Math.max(0, ...I.filter(it => it.lx > a * g.Lb && it.lx < b * g.Lb).map(it => it.rad * 0.7 - it.ly)) / g.Hb; crown = [h(0.12, 0.35), h(0.35, 0.65)]; }
    if (!q.loader.w) for (const b of bodies) { const o = old.get(b); if (o && !b.rock.passed && b.x > F.x0) jump = Math.max(jump, Math.hypot(b.x - o[0], b.y - o[1]) - Math.max(o[2], Math.hypot(b.vx, b.vy)) / 120); old.set(b, [b.x, b.y, Math.hypot(b.vx, b.vy)]); }
    for (const it of I) if (it.out && !was.has(it)) { was.add(it); const x = it.lx; far = Math.max(far, Math.abs(x)); if (!first && was.size > n * 0.1) first = po.tilt; }
    if (!slide && !q.loader.w) { let m = 0; for (const it of I) if (it.out || it._x !== undefined && it._x - it.lx > it.rad * 0.7) m++; if (m > n * 0.3) slide = po.tilt; } if (!q.loader.w) for (const it of I) if (it._x === undefined) it._x = it.lx;
    if (q.loader.t > g.T2) left = Math.max(left, I.filter(it => !it.out).length);
    for (const a of q.world.active) for (const p of a.pts) { const A = a.A.body, B = a.B.body; if (p.sep < -12 && A.rock && B.rock && Math.min(A.y, B.y) < F.y0 - 20) into++; if (p.sep < deep && (I.some(it => it.b === A) && I.some(it => it.b === B)) && Math.min(A.y, B.y) < F.y0 - 20) deep = p.sep; }
  }
  const S = I.filter(it => it.b.rock && !it.b.dead && !it.b.rock.passed).map(it => it.b); for (const b of S) if (b.x > F.x1 || b.x > F.x0 && b.y > F.y0 + 90) behind++;
  ok(crown[0] > (n < 90 ? 0.9 : 1.05) && crown[1] > 1.2, T + `it comes heaped: ${crown.map(v => v.toFixed(2)).join(' and ')} of the height of the sideboards towards the tail and in the middle`);
  ok(was.size === n && left === 0, T + `all ${n} stones out of the bed before it goes down`); ok(far < 60, T + `each is handed over at the edge of the tail (at most ${far.toFixed(0)} px past it)`); ok(jump < 16, T + `no stone jumps (${jump.toFixed(1)} px more than its speed)`);
  ok(deep > -50 && into / steps < 3, T + `no stones inside each other (in a hard knock ${(-deep).toFixed(0)} px for a moment; ${(into / steps).toFixed(2)} pairs a step deeper than 12 px)`); ok(slide > 0.2 && slide < g.spec.tilt * 0.95, T + `the load slides at ${(slide * 57.3).toFixed(0)}°, a tenth is out at ${(first * 57.3).toFixed(0)}° of ${(g.spec.tilt * 57.3).toFixed(0)}°`);
  ok(behind === 0, T + 'nothing beside or behind the feeder'); ok(Math.abs(q.D.fedT - want) < want * 1e-6, T + `${q.D.fedT.toFixed(1)} t fed, ${want.toFixed(1)} t loaded`); ok(q.time < 10.5 && sum / steps < 12, T + `the tip takes ${q.time.toFixed(1)} s, ${(sum / steps).toFixed(2)} ms a step`);
  ok(!q.world.bodies.some(b => b.tag === 'truck' || b.load) && q.loader.fell.length === 0 && q.D.dumps === 1, T + 'no trace of the truck left');
}
// the crusher stands and the feeder is full: the truck waits with its bed up, the stones come to rest, and it gets rid of the rest when the feeder runs
{ const q = make(1); q.stop(); const it = () => q.truckLoad(() => MATS.gneis, Sim.blastSpec(q.save)); let t = 0; const run = (e) => { for (const x = q.time + e; q.time < x;) { q.step(1 / 60); q.fx.length = 0; } };
  for (let i = 0; i < 4; i++) { q.callLoader(it(), false); run(14); if (q.loader.busy) break; } const n = q.loader.gone; ok(q.loader.busy && n < q.loader.items.length, 'feeder stopped and full: the truck waits'); run(20); const aw = q.world.bodies.filter(b => b.rock && b.awake).length; ok(aw < 12, `everything at rest meanwhile (${aw} awake)`);
  q.start(); for (; q.loader.busy && t < 60; t++) { run(1); if (q.m.state !== 'run' && q.m.timer <= 0) q.start(); } ok(!q.loader.busy, `feeder on: empty and away after ${t} s`); ok(q.leftNow() <= q.D.fedT, 'the books agree'); }
{ const q = make(0); q.start(); q.callLoader([], false); q.loader.items.length = 0; while (q.time < 12) { q.step(1 / 120); q.fx.length = 0; } ok(!q.loader.busy, 'a truck with no stones in it goes away again'); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
