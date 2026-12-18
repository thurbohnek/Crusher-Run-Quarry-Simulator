// A crack the crusher has put right across a block stays when it is hit with the sledge, and a blow on it drives
// it through: the block splits along it. (Ørjan 18.12.2026: a big block jammed in the mouth had a crack across
// the whole stone; at the first sledge blow the crack vanished and a new, short one started.)
// node test/crack_keep_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Sim, MATS, Career, Rocks, Poly } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
function block(mk, mm, seed) {
  const s = Career.newGame('x'); s.tier = 3; const sim = new Sim(s, { seed }), m = MATS[mk];
  const poly = Rocks.genBlockPoly(mm / 2 / sim.mmpx, m, sim.rng, 0.3);
  const b = sim.addRock(poly, 400, -400, 0, m, { fol: 0.3, tex: Rocks.genTex(m, Poly.radius(poly), sim.rng, 0.3) });
  return { sim, b };
}
// a point on the block's outline along the crack's line (where the sledge would land on it)
function onCrack(b, c) { const ca = Math.cos(c.a), sa = Math.sin(c.a); let t = 0; while (t < b.rock.rad * 2.2 && Poly.contains(b.rock.poly, c.x + ca * (t + 2), c.y + sa * (t + 2))) t += 2; return b.toWorld ? b.toWorld(c.x + ca * (t - 4), c.y + sa * (t - 4)) : { x: b.x + (c.x + ca * (t - 4)), y: b.y + (c.y + sa * (t - 4)) }; }
function offCrack(b, c) { const a = c.a + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); let t = 0; while (t < b.rock.rad * 2.2 && Poly.contains(b.rock.poly, c.x + ca * (t + 2), c.y + sa * (t + 2))) t += 2; return { x: b.x + c.x + ca * (t - 4), y: b.y + c.y + sa * (t - 4) }; }
const still = (sim) => { for (const r of sim.rocks) { r.vx = r.vy = 0; r.w = 0; } };
for (const [mk, mm] of [['granitt', 1100], ['gabbro', 1200], ['gneis', 900], ['marmor', 1000]]) {
  // 1. the crack from the jaw, then the bites' hairlines and sledge blows away from it: the big crack stays
  { const { sim, b } = block(mk, mm, 11);
    sim.crackRock(b, 0.4); const big = b.rock.cracks[0]; big.grow = 0.95;
    for (let i = 0; i < 5; i++) sim.addCrack(b.rock, (sim.rng() - .5) * 20, (sim.rng() - .5) * 20, sim.rng() * 6, 0.3);
    let lost = false, n = 0;
    for (; n < 6; n++) { const big1 = sim.rocks.slice().sort((a, c) => c.rock.mass - a.rock.mass)[0]; const p = offCrack(big1, big); sim.strike(big1, p.x, p.y, 120, 'sledge'); still(sim);
      const now = sim.rocks.slice().sort((a, c) => c.rock.mass - a.rock.mass)[0]; if (!now.rock.cracks.some(c => c.pts === big.pts)) { lost = true; break; } }
    ok(!lost, `${mk} ${mm} mm: the crack across the block stays through hairlines and ${n} sledge blows beside it`); }
  // 2. blows on the big crack drive it through: the block splits along it within a few sledge blows
  { const { sim, b } = block(mk, mm, 21); sim.crackRock(b, 0.4); const big = b.rock.cracks[0]; big.grow = 0.95; let n = 0, res = '', along = false;
    for (n = 1; n <= 20; n++) { const top = sim.rocks.slice().sort((a, c) => c.rock.mass - a.rock.mass)[0]; const c = top.rock.cracks.find(q => q.pts === big.pts); if (!c) break;
      const p = onCrack(top, c); res = sim.strike(top, p.x, p.y, 360, 'sledge'); still(sim); if (res === 'split') { along = c.prog >= 0.97; break; } }
    ok(res === 'split' && along && n <= (mk === 'gabbro' ? 14 : 8),   // gabbro is tough
       `${mk} ${mm} mm: blows on the crusher's crack split the block along it after ${n} blows`); }
}
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
