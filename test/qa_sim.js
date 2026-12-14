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

console.log(fail ? `${fail} FAILED` : 'all ok');
process.exit(fail ? 1 : 0);
