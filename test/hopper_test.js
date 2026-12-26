// The jaw's own stones and the hopper under its belt: every one of them falls inside the rim and is seen until it is there, for every jaw.
// Without a browser. node test/hopper_test.js
if (!process.env.ASLEEP) { console.log("asleep: the plant of many machines is not in this release (docs/CONE-SHIFT.md). ASLEEP=1 runs it"); process.exit(0); }
const { load } = require('./fake_canvas'); const w = load(); let fails = 0, k0 = 0;
for (const t of [0, 1, 2, 3, 4]) {
  if (!t) w.full({ tier: 0, view: 'all', look: 'new', secs: 40, warm: 10 }); else   // (the smallest jaw gets its loads broken up by the crew)
  w.scene({ tier: t, css: [70, 90, 150, 200, 255][t], up: { sikt: true, kjegle: true, loader: Math.min(3, t) }, look: 'new', view: 'all', secs: 30, frames: 3, pile: 200, weather: 'sun' }); const sim = w.S().sim; Object.assign(sim.up, { sikt: true, kjegle: true }); w.draw(1 / 60); const mm = sim.mmpx, feed = () => { const it = []; for (let i = 0; i < Sim.truckBuckets(sim.up.loader); i++) it.push(...sim.makeLoad(() => MATS.marmor, Sim.blastSpec(sim.save))); sim.callLoader(it, false); }, step = () => { if (++k0 % 600 === 0 && sim.bridging()) sim.clearChamber(); if (sim.m.state !== 'run' && sim.m.timer <= 0) sim.start(); if (sim.feederRoom() && sim.loader.cd <= 0 && !sim.loader.busy) feed(); for (let k = 0; k < 2; k++) sim.step(1 / 120); sim.fx.length = 0; };
  const L = Render.yardLayout(sim), h = L.parts.find(p => p.k === 'hopper'), rim = 1130 - h.in[2] / mm; let n = 0, beside = 0, early = 0, vis = 0; const was = new Map();
  for (let i = 0; i < 2100; i++) { if (t) step(); else w.pic(); const now = new Set(sim.parts); for (const p of sim.parts) if (p.st === 3) { was.set(p, [p.x, p.y]); if (p.y < rim) vis++; } for (const [p, [x, y]] of was) if (p.st !== 3 || !now.has(p)) { was.delete(p); if (!now.has(p) && p.st === 3) continue;   // (merged into a neighbour: the simulation keeps to 1700 grains)
        n++; if (x * mm < h.in[0] || x * mm > h.in[1]) beside++; if (y < rim - 260 / mm - p.r) early++; } }
  const ok = n > 20 && !beside && !early; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} PE${t}: ${n} stones into the hopper, ${beside} beside it, ${early} gone before the rim, ${(vis / 2100).toFixed(1)} falling in a picture`);
}
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
