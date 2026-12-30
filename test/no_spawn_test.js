// No stone turns up anywhere out of nothing: it only moves as fast as it goes, and new ones come off a truck or out of a stone that broke. Those that a heap
// pushes over the edge fall to the ground and go up again with the next truck. The heap is far too high here. node test/no_spawn_test.js
const load = require('./load'), L = load(load.all()), { Sim, Machine, MATS, TIERS } = L; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const tier of [0, 1, 2]) {
  const T = TIERS[tier], S = new Sim({ tier, css: Math.round((T.css[0] + T.css[1]) / 10) * 5, plates0: 0, feed: 420, up: { breaker: 0, hydro: false, magnet: true, loader: tier ? 1 : 0 } }, { seed: 7 + tier }), G = Machine.G, at = new Map(); let jumps = 0, out = 0, back = 0, most = 0, src = null;
  const mats = () => MATS.gneis; S.start && S.m.state !== 'run' && S.start(); const seen = new Set();
  for (let i = 0; i < 120 * 150; i++) {
    if (i % 60 === 0 && !S.loader.busy) { const n = S.rocks.filter(b => b.rock.down).length; if (S.callLoader(S.truckLoad(mats, { f: 1.2 }), false)) back += n - S.rocks.filter(b => b.rock.down).length; }
    for (const b of S.rocks) { at.set(b, [b.x, b.y]); }
    if (i === 120 * 5) { // blocks across the mouth, as in the video
      const P = L.Rocks.genBlockPoly(G.GAPE * 1.0, MATS.granitt, S.rng, 0); S.addRock(P, 90, -200, 0, MATS.granitt, { fol: 0 }); for (const b of S.rocks) at.set(b, [b.x, b.y]); }
    S.step(1 / 120);
    for (const b of S.rocks) { const p = at.get(b); if (p && Math.hypot(b.x - p[0], b.y - p[1]) > 60) { jumps++; src = src || `${p.map(Math.round)} -> ${Math.round(b.x)},${Math.round(b.y)} t ${S.time.toFixed(1)}`; } if (b.rock.out && !seen.has(b)) { seen.add(b); out++; } }
    most = Math.max(most, S.rocks.filter(b => b.rock.down).length); at.clear();
  }
  ok(!jumps, `${T.name}: no stone jumps (${jumps}${src ? ', first ' + src : ''})`); console.log(`       ${out} over the edge, ${back} back with a truck, at most ${most} on the ground, ${S.D.fedT.toFixed(0)} t fed, ${S.D.tonnes.toFixed(0)} t made, over the shaft ${S.D.overspill || 0}`);
  ok(S.D.tonnes <= S.D.fedT * 1.02, '  no more comes out than was fed');
}
// one stone, one rider: the stone that comes off the belt under the jaw goes up the next one as itself, from the place where it lay
{ const S = new Sim({ tier: 2, css: 150, plates0: 0, feed: 250, up: { loader: 1 } }, { seed: 4 }); if (S.m.state !== 'run') S.start(); const on = new Set(); let n = 0, jump = 0, other = 0, late = 0; const was = new Map();
  for (let i = 0; i < 120 * 60; i++) {
    if (i % 60 === 0 && S.feederRoom()) S.callLoader(S.truckLoad(() => MATS.gneis, { f: 1 }), false); const pre = new Map(S.rocks.map(b => [b.rock, [b.x, b.y]])); S.step(1 / 120);
    for (const p of S.parts) if (p.chunk) { const q = was.get(p); if (q && p.st === 2 && Math.hypot(p.x - q[0], p.y - q[1]) > 30) late++; was.set(p, [p.x, p.y]); if (on.has(p)) continue; on.add(p); n++; const o = p.rb && pre.get(p.rb.rock); if (!o || p.poly !== p.rb.rock.poly) other++; else if (Math.hypot(p.x - o[0], p.y - o[1]) > 25) jump++; } }
  ok(n > 20 && !other && !jump && !late, `${n} stones went up the belt, each as itself (${other} others, ${jump} from another place, ${late} jumped on the way)`); }
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
