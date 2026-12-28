// The pile shows the tonnes delivered (Ørjan 28.12.2026: "the piles do not show how much you crush"). From the drawn shape: volume × 1.6 t/m³ against the counter, through a shift, and with a screening plant the three piles together.
// node test/pile_test.js
const load = require('./load'), { Career: C, Sim, TIERS, MATS, Machine } = load(load.all()); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const [tier, sikt] of [[0, 0], [1, 0], [2, 0], [1, 1]]) {
  const s = C.newGame('T'); Object.assign(s, { tier, day: 30, seed: 12, css: (TIERS[tier].css[0] + TIERS[tier].css[1]) / 2, feedLv: 3 }); Object.assign(s.up, { loader: Math.min(tier, 1), breaker: 2, hydro: tier > 0, sikt: !!sikt });
  const q = new Sim(s, { seed: 5, weather: { kind: 'sun', wet: 0, wind: 0.3 } }), pick = () => MATS.gneis, G = Machine.G, dt = 1 / 120; q.haul = Sim.haulTime(s); q.start(); let k = 0, next = 9, blow = 0; const out = [], log = [];
  while (q.time < 90) {
    if (q.m.state === 'run' && !q.loader.busy && q.loader.cd <= 0 && q.feederRoom()) { const it = q.truckLoad(pick, Sim.blastSpec(s)); if (it.length) q.callLoader(it, false); }
    if (q.m.state === 'trip' && q.m.timer <= 0) q.clearChamber(); if (q.m.state === 'stop') q.start();
    const b = q.bridging() || q.rocks.find(x => !x.rock.steel && !x.rock.passed && x.y < G.TOP + 60 && x.rock.De > TIERS[tier].feed * 0.95 && q.breakerReach(x.x, x.y)); if (b) { blow += dt; if (blow > 1.12) { blow = 1; k++; q.breakerBlow(b.x + ((k * 7) % 5 - 2) * b.rock.rad * 0.12, b.y - 4); } } else blow = 0;
    q.step(dt); q.fx.length = 0; if (q.stepN % 60 === 0) log.push([q.time, q.D.tonnes]);
    if (q.time >= next) { next *= 1.3; const P = q.pileShape(), m = q.mmpx / 1000, R = P.R * m, T = P.top * m, H = P.H * m, S = P.stock, V = Math.PI * H / 3 * (R * R + R * T + T * T), f = sikt ? q.pileShare()[2] : 1, sr = S.R * m, st = S.top * m, sh = S.H * m; out.push({ t: q.time, made: q.D.tonnes, ago: (log.filter(l => l[0] <= q.time - 5).pop() || [0, 0])[1], pile: V * 1.6 / Math.max(f, 1e-6), cap: T > 0 || sh > 0, W: 2 * R }); }
  }
  const full = out.filter(o => o.made > 20 && !o.cap); ok(out.some(o => o.made > 5), `${TIERS[tier].name}${sikt ? ' with a screen' : ''}: ` + out.map(o => `${o.made.toFixed(0)} t → ${o.pile.toFixed(0)} t${o.cap ? '+' : ''} (${o.W.toFixed(1)} m)`).join(', ')); ok(full.every(o => o.pile >= o.ago * 0.9 - 1 && o.pile < o.made * 1.1 + 1), '  the pile is what was weighed at most 5 seconds ago, until it reaches the belt head');
}
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
