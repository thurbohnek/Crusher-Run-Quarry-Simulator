// In the beta the impact crusher always has stone, and the stock is not touched by it. Nothing of it for the others. node test/hsi_stone_test.js
const load = require('./load'), L = load(load.all()), { Career } = L; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const mk = (z) => { const s = Career.newGame('T'); s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.up.cone = z; s.at = 'cone'; s.stock = {}; return s; };
const was = L.Stations.beta;
for (const beta of [true, false]) { L.Stations.beta = () => beta;
  for (const z of [0, 1, 2, 3, 4, 5]) { const s = mk(z), want = beta && z > 2, m = JSON.stringify(s.stock), a = Career.machineToday(s); ok((a === 'cone') === want, `${beta ? 'beta' : 'everybody'}, size ${z}, empty piles: ${a}, ${Career.pilesFor(s).map(p => p.key + ' ' + p.t).join(', ') || Career.coneNo(s)}`);
    ok(JSON.stringify(s.stock) === m, '  the stock is as it was'); } }
L.Stations.beta = was; console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
