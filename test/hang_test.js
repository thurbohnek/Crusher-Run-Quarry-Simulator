// Nothing hangs in the air: a stone taken out from under a heap on a crusher that stands still lets what lay on it fall, at its proper speed and all the
// way; and Clear empties the chamber (also of a PE-400, with the clock running ahead as in the game). node test/hang_test.js
const load = require('./load'), L = load(load.all()), { Sim, Career, MATS, Machine } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const G = Machine.G, make = (tier, seed) => { const s = Career.newGame('T'); Object.assign(s, { tier, seed: 12, css: [70, 90, 150][tier], feedMm: 420 }); s.up.vfd = true; const q = new Sim(s, { seed, weather: { kind: 'sun', wet: 0, wind: 0.3 } }); q.start(); q.callLoader(q.truckLoad(() => MATS.gneis, Sim.blastSpec(s)), false); return q; };
const run = (q, t) => { for (const e = q.time + t; q.time < e;) { q.step(1 / 60); q.fx.length = 0; } };
{ let worst = 0, many = 0, n = 0;
  for (const seed of [7, 8]) { const q = make(0, seed); run(q, 8); q.stop(); run(q, 40);
    for (let k = 0; k < 4; k++) { const v = q.rocks.filter(b => !b.rock.passed && !b.rock.mat.soil && b.y < 300 && b.rock.rad > 14).sort((a, b) => b.y - a.y)[k * 2]; if (!v) break; q.removeRock(v); run(q, 9);
      const at = new Map(q.rocks.map(b => [b, [b.x, b.y]])); q.toolT = 1e9; for (const b of q.rocks) { b.awake = true; b.sleepT = 0; } run(q, 0.7); q.toolT = 0;   // let go of everything: what was held up falls now
      const mv = q.rocks.filter(b => at.has(b) && !b.rock.mat.soil).map(b => Math.hypot(b.x - at.get(b)[0], b.y - at.get(b)[1]) * q.mmpx); worst = Math.max(worst, ...mv); many += mv.filter(d => d > 60).length; n += mv.length; run(q, 6); } }
  ok(many <= 1, `a stone taken away eight times: ${many} of ${n} stones were left hanging (the worst fell ${Math.round(worst)} mm when let go)`); }
{ const q = make(0, 7); q.rocks.slice().forEach(b => q.removeRock(b)); q.loader.busy = false; q.loader.queue.length = 0; q.stop(); q.m.w = 0; run(q, 5); const b = q.addRock([{ x: -30, y: -25 }, { x: 30, y: -25 }, { x: 30, y: 25 }, { x: -30, y: 25 }], 260, -300, 0, MATS.gneis, {}); const y = b.y; run(q, 0.35);
  const m = (b.y - y) * q.mmpx / 1000; ok(m > 0.45, `a stone let go over a crusher at rest falls ${m.toFixed(2)} m in 0.35 s`); }
{ let left = [];
  for (const [t, seed] of [[0, 1], [0, 2], [0, 5], [1, 1], [1, 3], [2, 1]]) { const q = make(t, seed); run(q, 9); q.event('trip'); run(q, 2); q.clearChamber(); let T = 0; while (q.m.state === 'clearing' && T < 20) { q.skip = q.m.emptying ? 1 : 14; q.step(1 / 60); q.fx.length = 0; T += 1 / 60; } q.skip = 1; run(q, 1.5); left.push(q.rocks.filter(b => !b.rock.passed && b.y > G.TOP + 40 && b.x < G.FX + 20).length); if (T > 8) left.push('slow'); }
  ok(left.every(n => n < 3), `after Clear: ${left} stones left in the chamber`); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
