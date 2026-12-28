// The pile and the belt (Ørjan 28.12.2026): only the stones that were crushed ride on the belt, the pile grows as they land, and no tonne is lost on the way.
// node test/pile_test.js
const load = require('./load'), { Career: C, Sim, TIERS, MATS, Machine } = load(load.all()); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const [tier, sikt] of [[0, 0], [1, 0], [2, 0], [1, 1]]) {
  const s = C.newGame('T'); Object.assign(s, { tier, day: 30, seed: 12, css: (TIERS[tier].css[0] + TIERS[tier].css[1]) / 2, feedLv: 3 }); Object.assign(s.up, { loader: Math.min(tier, 1), breaker: 2, hydro: tier > 0, sikt: !!sikt });
  const q = new Sim(s, { seed: 5, weather: { kind: 'sun', wet: 0, wind: 0.3 } }), pick = () => MATS.gneis, G = Machine.G, dt = 1 / 120; q.haul = Sim.haulTime(s); q.start(); let most = 0, k = 0, next = 9, blow = 0; const out = [], log = [];
  while (q.time < 90) {
    if (q.m.state === 'run' && !q.loader.busy && q.loader.cd <= 0 && q.feederRoom()) { const it = q.truckLoad(pick, Sim.blastSpec(s)); if (it.length) q.callLoader(it, false); }
    if (q.m.state === 'trip' && q.m.timer <= 0) q.clearChamber(); if (q.m.state === 'stop') q.start();
    const b = q.bridging() || q.rocks.find(x => !x.rock.steel && !x.rock.passed && x.y < G.TOP + 60 && x.rock.De > TIERS[tier].feed * 0.95 && q.breakerReach(x.x, x.y)); if (b) { blow += dt; if (blow > 1.12) { blow = 1; k++; q.breakerBlow(b.x + ((k * 7) % 5 - 2) * b.rock.rad * 0.12, b.y - 4); } } else blow = 0;
    q.step(dt); q.fx.length = 0; if (q.stepN % 60 === 0) log.push([q.time, q.D.tonnes]);
    if (q.time >= next) { next *= 1.4; const P = q.pileShape(), m = q.mmpx / 1000, R = P.R * m, T = P.top * m, H = P.H * m, V = Math.PI * H / 3 * (R * R + R * T + T * T), f = sikt ? q.pileShare()[2] : 1; let ride = 0, land = 0; for (const p of q.parts) if (p.counted && p.st > 1 && p.st < 4) ride += p.kg; ride *= q.TLm / 1000; out.push({ t: q.time, made: q.D.tonnes, sum: (q.pileT || 0) + ride, sign: q.pileTons(), drawn: V * 1.6 / Math.max(f, 1e-6), want: q.pileDrawn(), cap: T > 0, W: 2 * R, n: q.parts.length }); most = Math.max(most, q.parts.length); }
  }
  console.log(`${TIERS[tier].name}${sikt ? ' with a screen' : ''}: ` + out.map(o => `${o.t.toFixed(0)} s: ${o.made.toFixed(0)} t, sign ${o.sign.toFixed(0)}, ${o.W.toFixed(1)} m wide`).join(' · ') + ` · at most ${most} pieces`);
  ok(out.every(o => Math.abs(o.sum - o.made) < 0.02 * o.made + 0.1), '  what rides on the belt and what lies on the pile are the tonnes weighed: ' + out.map(o => (o.sum - o.made).toFixed(1)).join(' ')); ok(out.every(o => o.cap || Math.abs(o.drawn - o.want) < 0.05 * o.want + 0.05), '  the pile is drawn as big as what has landed'); ok(out[out.length - 1].sign > 0.8 * out[out.length - 1].made && out.every((o, i) => !i || o.W >= out[i - 1].W), '  and it grows all the time');
}
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
