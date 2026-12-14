// QA regressions for the shift simulation (plant, physics, shift flow)
// node test/qa_sim.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Sim, MATS, Machine, Career, TIERS } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };

// 1. Changing the hydraulic CSS while the jaw is held open (clearing / relief) must not snap the jaw shut:
//    the jump shot the stones in the chamber out at the physics speed limit.
for (const tier of [0, 2]) {
  const s = Career.newGame('qa'); s.tier = tier; s.css = TIERS[tier].css[0]; s.up.hydro = true;
  const sim = new Sim(s, { seed: 5 });
  for (let k = 0; k < 4; k++) { const items = []; for (let i = 0; i < 4; i++) items.push(...sim.makeLoad(() => MATS.granitt, { f: 0.5 })); sim.dump(items, false); for (let i = 0; i < 120; i++) sim.step(1 / 120); }
  sim.stop(); for (let i = 0; i < 60; i++) sim.step(1 / 120);
  sim.clearChamber();
  for (let i = 0; i < 120; i++) sim.step(1 / 120);
  const M = sim.m, open = M.Sset - M.S.x;
  ok(open > 40, `tier ${tier}: clearing holds the jaw open (${open.toFixed(0)} px)`);
  const S0 = M.S.x; Machine.setCSS(sim, s.css + 10);
  ok(Math.abs(M.S.x - S0) < 0.01, `tier ${tier}: CSS change during clearing leaves the open seat where it is`);
  let mx = 0; for (let i = 0; i < 30; i++) { sim.step(1 / 120); for (const b of sim.rocks) mx = Math.max(mx, Math.hypot(b.vx, b.vy)); }
  ok(mx < 4000, `tier ${tier}: no stones shot out after the change (max ${mx.toFixed(0)} px/s)`);
  for (let i = 0; i < 1200 && M.state === 'clearing'; i++) sim.step(1 / 120);
  for (let i = 0; i < 120; i++) sim.step(1 / 120);
  ok(M.state === 'stop' && Math.abs(M.S.x - M.Sset) < 0.5, `tier ${tier}: after clearing the seat sits at the new setting`);
  const c = Machine.measure(sim).css * sim.mmpx;
  ok(Math.abs(c - (s.css + 10)) < 1.5, `tier ${tier}: CSS now ${c.toFixed(1)} mm (wanted ${s.css + 10})`);
  // running: the setting still takes effect at once
  sim.start(); for (let i = 0; i < 30; i++) sim.step(1 / 120);
  Machine.setCSS(sim, s.css); ok(Math.abs(M.S.x - M.Sset) < 0.01, `tier ${tier}: CSS change while running applies at once`);
}

// 2. A stone or soil lump that gets under the feeder pan (squeezed out at the back plate by a heaped load,
//    seed 460 tier 1) fell under the plant and was counted as product without passing the jaw.
//    It is shovelled back onto the feeder; a stone under the jaw still passes and is counted.
{
  const { Rocks, Poly } = L;
  const s = Career.newGame('qa'); s.tier = 1; s.css = TIERS[1].css[0];
  const sim = new Sim(s, { seed: 460 }); const F = Machine.G.FEED, G = Machine.G;
  const deckY = (x) => F.y0 + (F.y1 - F.y0) * (x - F.x0) / (F.x1 - F.x0);
  const mk = (mat, d, x, y) => { const poly = mat.soil ? Rocks.genLumpPoly(d / 2 / sim.mmpx, sim.rng) : Rocks.genBlockPoly(d / 2 / sim.mmpx, mat, sim.rng, 0); return sim.addRock(poly, x, y, 0, mat, {}); };
  const lump = mk(MATS.jord, 60, F.x1 + 11, F.y1 + 160);       // just past the end of the pan, under the back plate (x 3007 in the fuzz run)
  const stone = mk(MATS.granitt, 120, 700, 640);               // in the frame right of the fixed jaw
  const t0 = sim.D.tonnes;
  for (let i = 0; i < 240; i++) sim.step(1 / 120);
  ok(sim.D.tonnes === t0 && !(sim.D.byMat.jord > 0), `nothing under the feeder counted as product (${(sim.D.tonnes - t0).toFixed(4)} t)`);
  ok(!lump.dead && !lump.rock.passed && lump.y < deckY(lump.x) + 10, `the soil lump is back on the feeder, not passed (@${lump.x.toFixed(0)},${lump.y.toFixed(0)})`);
  ok(!stone.dead && !stone.rock.passed && stone.y < deckY(stone.x) + 10, `the stone in the frame is back on the feeder (@${stone.x.toFixed(0)},${stone.y.toFixed(0)})`);
  // control: a stone dropping out under the jaw passes and reaches the product
  const s2 = Career.newGame('qa'); s2.tier = 1; s2.css = TIERS[1].css[0];
  const sim2 = new Sim(s2, { seed: 1 }); sim2.start();
  const u2 = sim2.addRock(Rocks.genBlockPoly(60 / 2 / sim2.mmpx, MATS.granitt, sim2.rng, 0), (G.BELT_X0 + G.BELT_X1) / 2, G.BOT + 20, 0, MATS.granitt, {});
  for (let i = 0; i < 120 * 20 && !(sim2.D.tonnes > 0); i++) sim2.step(1 / 120);
  ok(u2.rock.passed && sim2.D.tonnes > 0, `a stone under the jaw still passes and is counted (${sim2.D.tonnes.toFixed(4)} t)`);
}

// 3. Particle cap: soil crumbs lying on a heaped feeder are not product, so the cap (1700) could not drop
//    them and they grew without bound (2500 seen, seed 461 tier 0). Over the cap the oldest are merged into a
//    like grain close by; the mass in the plant (and so the fines later counted) is unchanged.
{
  const s = Career.newGame('qa'); s.tier = 0; s.css = TIERS[0].css[0];
  const sim = new Sim(s, { seed: 461 }); sim.stop(); const F = Machine.G.FEED;
  const sum = () => { const m = {}; for (const p of sim.parts) { const k = p.mat.key + '|' + p.src + '|' + Sim.sieveBin(p.size) + (p.soil ? 's' : ''); m[k] = (m[k] || 0) + p.kg; } return m; };
  const R = L.makeRng(9); let added = 0;
  for (let i = 0; i < 2600; i++) {
    const t = 0.35 + R() * 0.6, x = F.x0 + (F.x1 - F.x0) * t, y = F.y0 + (F.y1 - F.y0) * t - 4 - R() * 30;
    const gravel = R() < 0.35, kg = 0.002 + R() * 0.01; added += kg;
    sim.addPart(x, y, 0, 0, kg, gravel ? 6 + R() * 24 : 0.3 + R() * 3.7, MATS.jord, false);
    const q = sim.parts[sim.parts.length - 1]; q.soil = true; q.r = 2;
  }
  const by = sum(), tot = Object.values(by).reduce((a, b) => a + b, 0);
  ok(sim.parts.length <= 1801, `unpassed soil crumbs stay within the cap (${sim.parts.length} grains for 2600 added)`);
  ok(Math.abs(tot - added) < 1e-9 && sim.D.kg === 0, `no mass lost or counted by merging (${tot.toFixed(6)} of ${added.toFixed(6)} kg, product ${sim.D.kg})`);
  for (let i = 0; i < 120; i++) sim.step(1 / 120);
  const by2 = sum(); let same = true; for (const k in by) if (Math.abs((by2[k] || 0) - by[k]) > 1e-9) same = false;
  ok(same, 'mass per material, source and size class kept while the grains lie on the stopped feeder');
  // and when it runs, the fines that pass are counted with the right mass: all of it ends up delivered or still in the plant
  sim.start(); s.feedLv = 5;
  for (let i = 0; i < 120 * 60; i++) sim.step(1 / 120);
  let left = 0; for (const p of sim.parts) left += p.kg;
  const deliv = sim.D.kg + (sim.D.fillT || 0) * 1000 / sim.TLm;
  ok(Math.abs(deliv + left - added) < 1e-6 * added + 1e-9, `fines balance after a minute of running: ${deliv.toFixed(4)} kg counted + ${left.toFixed(4)} kg in the plant = ${added.toFixed(4)} kg`);
}

console.log(fail ? `${fail} FAILED` : 'all ok');
process.exit(fail ? 1 : 0);
