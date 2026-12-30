// The chain at the cone: steel and stones are pulled up through the stones on top of them, not past them. node test/cone_chain_test.js
const load = require('./load'), { Career, Stations } = load(load.all()); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; }, DT = 1 / 120;
const inPoly = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) k = !k; return k; };
const world = (b) => { const c = Math.cos(b.a), s = Math.sin(b.a); return b.rock.poly.map(q => ({ x: b.x + q.x * c - q.y * s, y: b.y + q.x * s + q.y * c })); };
let out = 0, held = 0, n = 0, worst = 0, moved = 0;
for (const size of [0, 1, 2]) for (const kind of ['steel', 'slab']) for (const seed of [1, 2, 3]) {
  const s = Career.newGame('C'); s.up.sikt = s.up.kjegle = true; s.up.cone = size; const m = Stations.get('cone').make(s, { seed, pile: { mm: [32, 63], left: 1e6 }, scale: 58, kit: { breaker: false, auto: false, vfd: false, hydro: false, guard: false } }), step = (k) => { for (let i = 0; i < k * 120; i++) { m.handStep(DT); m.step(DT); } };
  m.set.auto = false; m.settle(); m.cause(kind); m.stop(); step(1.5); const b = kind === 'steel' ? m.metal : m.stuck && m.stuck.b; if (!b) { ok(false, 'no ' + kind); continue; }
  const near = m.rocks.filter(o => o !== b && Math.hypot(o.x - b.x, o.y - b.y) < 260).map(o => [o, o.x, o.y]), r = m.liftStart(b.x, b.y); if (!r.ok) { ok(['covered', 'deep'].includes(r.why), `cone ${size} ${kind}: ${r.why}: the stones on top first`); continue; } n++;
  let t = 0; for (; t < 30 && m.lift && m.lift.ph !== 'hang'; t += 0.1) { step(0.1); const W = world(b); let c = 0; for (const o of m.rocks) if (o !== b && !o.dead) { const p = world(o), deep = W.some(q => inPoly(p, q.x, q.y)) && inPoly(W, o.x, o.y); if (deep) c++; } worst = Math.max(worst, c); }
  if (m.lift) { out++; for (const [o, x, y] of near) if (!o.dead && Math.hypot(o.x - x, o.y - y) > 8) { moved++; break; } const st = m.m.state; if (kind === 'steel') { ok(m.liftRemove(), `cone ${size} steel, seed ${seed}: out after ${t.toFixed(1)} s`); void st; } } else held++;
}
ok(worst === 0, 'never through the middle of another stone (' + worst + ')'); ok(out >= n * 0.6, `${out} of ${n} come up, ${held} stay wedged`); ok(moved > 0, `the stones on top are pushed aside (${moved})`);
// steel deep in a full chamber: the motor has stalled on it, and more stone has come down on top
{ let up = 0, no = 0, push = 0, bad = 0, T = []; for (const size of [0, 1, 2]) for (const seed of [4, 5, 6]) {
  const s = Career.newGame('D'); s.up.sikt = s.up.kjegle = true; s.up.cone = size; const m = Stations.get('cone').make(s, { seed, pile: { mm: [32, 63], left: 1e6 }, scale: 58, kit: { breaker: false, auto: false, vfd: false, hydro: false, guard: false } }), step = (k) => { for (let i = 0; i < k * 120; i++) { m.handStep(DT); m.step(DT); } };
  m.set.auto = false; m.settle(); m.nextJam = 1e9; m.cause('steel'); const b = m.metal; for (let i = 0; i < 60 && m.m.state === 'run'; i++) step(0.25); for (let i = 0; i < 26; i++) { const q = m.offer(m.tier.feedMm[0] * 1.4, b.x + (i % 5 - 2) * 22, -400 - (i % 6) * 22, 0, 200); void q; step(0.06); } step(1.5);
  if (b.dead) continue; const top = m.rocks.filter(o => o !== b && Math.abs(o.x - b.x) < 130 && o.y < b.y).map(o => [o, o.x, o.y]), r = m.liftStart(b.x, b.y); if (!r.ok) { console.log('     cone ' + size + ': ' + r.why); continue; }
  let t = 0; for (; t < 40 && m.lift && m.lift.ph !== 'hang'; t += 0.1) { step(0.1); const W = world(b); for (const o of m.rocks) if (o !== b && !o.dead && inPoly(W, o.x, o.y)) bad++; }
  if (top.filter(([o, x, y]) => o.dead || Math.hypot(o.x - x, o.y - y) > 15).length > 2) push++; if (m.lift) { up++; T.push(t.toFixed(1)); } else no++; ok(m.m.state === (m.lift ? 'stop' : 'trip') || m.m.state === 'stop', `cone ${size}, seed ${seed}: ${top.length} stones above it, ${m.lift ? 'out after ' + t.toFixed(1) + ' s' : 'wedged fast, the machine is still tripped'}`); }
  ok(bad <= 1, `buried steel: no stone goes through it (${bad} glimpse)`); ok(push > 0 && up > 0, `buried: ${up} up (${T.join(', ')} s), ${no} wedged fast, stones pushed aside in ${push}`); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
