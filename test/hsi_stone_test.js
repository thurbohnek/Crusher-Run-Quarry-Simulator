// In the beta the impact crusher always has stone, and the stock is not touched by it. Nothing of it for the others. node test/hsi_stone_test.js
const load = require('./load'), L = load(load.all()), { Career } = L; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const mk = (z) => { const s = Career.newGame('T'); s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.up.cone = z; s.at = 'cone'; s.stock = {}; return s; };
const was = L.Stations.beta;
for (const beta of [true, false]) { L.Stations.beta = () => beta;
  for (const z of [0, 1, 2, 3, 4, 5]) { const s = mk(z), want = beta && z > 2, m = JSON.stringify(s.stock), a = Career.machineToday(s); ok((a === 'cone') === want, `${beta ? 'beta' : 'everybody'}, size ${z}, empty piles: ${a}, ${Career.pilesFor(s).map(p => p.key + ' ' + p.t).join(', ') || Career.coneNo(s)}`);
    ok(JSON.stringify(s.stock) === m, '  the stock is as it was'); } }
// a day at the jaw for the one who owns an impact crusher: its electricity is a number (it was not, and the money and the save were lost with it)
for (const z of [0, 1, 2, 3, 4, 5]) { const s = mk(z), t = 900, H = [0.06, 0.06, 0.1, 0.16, 0.2, 0.14, 0.1, 0.1, 0.05, 0.03, 0, 0]; delete s.at; const r = Career.endDay(s, { tonnes: t, fedT: t, kWh: 500, hist: H.map(v => v * t), byMat: Career.deposit(s), crushes: 0, blows: 0, trips: 0, toggles: 0, slipT: 0, runT: 100 }, null); ok(Number.isFinite(r.netDay) && Number.isFinite(s.money), `size ${z}: a day at the jaw, ${Math.round(r.netDay)}`); }
L.Stations.beta = was; console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
