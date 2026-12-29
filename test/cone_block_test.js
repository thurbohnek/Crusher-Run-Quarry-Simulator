// The slabs on the cone's feeder (it gets no big blocks: the stone has been through the jaw, 29.12.2026): none stays there while the feeder runs, and the sledge splits one that lies on a feeder that stands. node test/cone_block_test.js
const load = require('./load'), { Career, Stations } = load(load.all()); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; }, DT = 1 / 120; let gave = 0;
const make = (size, seed, mm = [63, 120]) => { const s = Career.newGame('B'); s.up.sikt = s.up.kjegle = true; s.up.cone = size; const m = Stations.get('cone').make(s, { seed, pile: { mm, left: 1e6 }, scale: 58 }); if (m.m.state !== 'run') m.start(); m.set.tph = m.tier.tph[1] * 0.6; return m; };
for (const [size, seed] of [[0, 3], [1, 2], [1, 3], [1, 5], [2, 1], [2, 4]]) {
  const m = make(size, seed), t0 = new Map(); let worst = 0, n = 0, flap = 0;
  for (let i = 0; i < 120 * 90; i++) { m.step(DT); flap = Math.max(flap, m.flap); if (m.jam && i % 700 === 0) m.clear(); if (m.m.state !== 'run' && !(m.clearing > 0)) { m.clear(); m.start(); } for (const b of m.hop) if (b.user.long && !b.user.down && b.x > -930) { if (!t0.has(b)) t0.set(b, m.time); worst = Math.max(worst, m.time - t0.get(b)); } }
  n = t0.size; ok(n > 0 && worst < 25, `cone ${size}, seed ${seed}: ${n} slabs, the slowest ${worst.toFixed(1)} s along the feeder, the plate gave way ${flap.toFixed(2)}`); gave = Math.max(gave, flap);
}
for (const size of [0, 1, 2]) {
  const m = make(size, 11), f0 = m.stoneOf.bind(m); m.stoneOf = (k) => k ? f0(k) : m.loader.load.length === 12 ? m.flatOf() : f0(); let i = 0; for (; i < 120 * 60 && !(m.bigOn && m.bigOn.x > -520); i++) m.step(DT); m.stoneOf = f0; for (const q of m.hop) if (q.user.rock && q !== m.bigOn) { q.user.big = 0; q.user.other = 1; } for (const q of m.loader.load) if (q.long) { q.big = 0; q.other = 1; } const b = m.bigOn; ok(!!b, `cone ${size}: a slab on the feeder`); if (!b) continue;
  ok(m.sledgeCheck(b.x, b.y).why === 'feeder', '   while the feeder runs: no'); const set = m.set.tph; m.set.tph = 0; for (i = 0; i < 240; i++) m.step(DT);
  const all = () => m.inside() + 0, k0 = all(), c = m.sledgeCheck(b.x, b.y); ok(c.ok && c.tg.y < b.y, '   the feeder stands: the sledge reaches the top of it'); const away = m.sledgeCheck(0, 0); ok(!away.ok, '   in the chamber it is as before');
  let n = 0, last = 0, grew = true, L = [], r0 = b.user.rock; for (; n < 40 && m.hop.includes(b); n++) { m.sledgeHit(b.x, 0.9, b.y); const c = r0.hand, k = c ? c.len / c.chord : 0; L.push((k * 100).toFixed(0)); if (k <= last && last < 1) grew = false; last = k; for (i = 0; i < 40; i++) m.step(DT); }
  ok(n >= 3 && n <= 14 && !m.hop.includes(b), `   broken after ${n} good blows`); ok(grew && last === 1 && r0.cracks.length === 1, `   one crack, longer every time: ${L.join(', ')} %`);
  const two = m.hop.filter(q => q.user.rock && !q.user.other && q.user.mat === r0.mat); ok(two.length === 2 && Math.abs(two.reduce((a, q) => a + q.user.kg, 0) - b.user.kg) < 0.01 * b.user.kg, `   in two (${two.map(q => q.user.r.toFixed(0)).join(' and ')} px), and they weigh what the block did`); void k0;
  const steady = Math.abs(m.bal.in - m.bal.out - m.bal.spill - m.inside()) / m.bal.in; m.set.tph = set; let jams = m.D.jams || 0; for (i = 0; i < 120 * 25; i++) m.step(DT); ok((m.D.jams || 0) === jams && m.m.state === 'run', '   and it goes through without trouble'); void steady;
}
// the same in the opening, on a block and a slab that are stuck
for (const size of [0, 1, 2]) for (const kind of ['slab']) { const m = make(size, 7, [32, 63]); m.settle(); m.set.tph = 0; m.set.auto = false; m.cause(kind); for (let i = 0; i < 120; i++) m.step(DT); const S = m.stuck; if (!S) { ok(false, 'no ' + kind); continue; }
  const b = S.b, r = b.rock; let n = 0, last = 0, grew = true, had = m.rocks.length, res = ''; for (; n < 40 && !b.dead && res !== 'split'; n++) { had = m.rocks.filter(q => q !== b).length; res = m.strike(b, b.x, b.y - 30, 300, 'sledge'); const k = r.hand ? r.hand.len / r.hand.chord : 0; if (k < last) grew = false; last = k; if (res !== 'split') for (let i = 0; i < 30; i++) m.step(DT); }
  const now = m.rocks.filter(q => q !== b && !q.dead).length; ok(res === 'split' && grew && r.cracks.length === 1 && now - had === 2, `cone ${size}, stuck ${kind}: ${n} blows, one crack, in ${now - had}`); m.set.tph = m.tier.tph[1] * 0.5; for (let i = 0; i < 120 * 20; i++) m.step(DT); ok(!m.jam && m.m.state === 'run' && m.tphOut > 0, '   and the machine runs on'); }
// nothing is scripted (Ørjan, 29.12.2026): no clock makes a stone stick, every stone is moved by the physics alone, and one that lies still is only seen
for (const size of [0, 1]) { const m = make(size, 5); let held = 0, n = 0, jams = 0; m.on((t) => { if (t === 'jam') jams++; }); const f0 = m.toCone.bind(m); m.toCone = (b, p) => { if (p.long) n++; f0(b, p); };
  for (let i = 0; i < 120 * 90; i++) { m.step(DT); if (i % 60 === 0) for (const b of m.rocks) if (b.invM === 0 || b.rock.jam) held++; if (m.stuck && !m.stuck.free) held++; } ok(n > 5 && !held, `cone ${size}: ${n} long stones, ${jams} lay across for a while, none held by the code`);
 }
{ const m = make(1, 5); m.set.tph = 0; for (let i = 0; i < 120 * 30; i++) m.step(DT); ok(!m.jam, 'no stone fed, nothing sticks'); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
