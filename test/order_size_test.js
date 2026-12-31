// Requests are sized by what the plant makes of that product: 80–90 % can be delivered on time, a few are too big on purpose,
// and a careful player (accepts what the checklist calls possible) earns what he did before, days 10–155. node test/order_size_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career: C } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const seq = (x) => { x = x * 7919 + 13; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
const AVG = [330, 1000, 2300, 4200, 6500], CSS = [70, 110, 150, 225, 255], N = 4, S = { sikt: true }, K = { sikt: true, kjegle: true }, I = { sikt: true, hsi: true };
// [tier, plant, name, income a day (same seeds, game money), 31.12.2026 when screening was made to pay (screen_pays_test.js)]
const PLANTS = [[0, {}, 'no screen', 50047], [0, S, 'screen', 51531], [1, {}, 'no screen', 151800], [1, S, 'screen', 162902], [1, K, 'cone', 193534], [2, {}, 'no screen', 348020], [2, S, 'screen', 421235], [2, K, 'cone', 466969], [2, I, 'impact', 510051], [2, { ...K, lines: 2 }, 'cone, 2 lines', 1032403], [3, S, 'screen', 673928], [3, K, 'cone', 778528], [3, { ...K, lines: 2, sales: true }, 'cone, 2 lines, sales', 1739199], [4, K, 'cone', 1116045], [4, { ...K, lines: 2 }, 'cone, 2 lines', 2407773]];
function career(tier, up, seed) {
  const r = seq(seed), real = Math.random; Math.random = seq(seed + 99); const s = C.newGame('x'); s.seed = seed * 101; s.day = 10; s.stats.days = 9; s.rep = 60; s.tier = tier; s.css = CSS[tier]; s.up.dust = true; Object.assign(s.up, up); s.up.loader = Math.min(tier, 3); s.prodAvg = AVG[tier]; s.stats.totalT = 20000; s.grand = { state: 'declined', day: 1e6 };
  const o = { inc: 0, off: 0, can: 0, min: 1e9 }, seen = new Set();
  while (s.day <= 155) {
    s.money = 1e8; s.neg = 0; s.tender = null; s.wearM = s.wearF = null; s.plates0 = 0.3; s.bearing = s.vbelt = 1; C.grease(s); if (s.offersDay !== s.day && s.offers.length < 2) C.genOffers(s);
    for (const f of s.offers) if (!seen.has(f.id) && !f.need && f.key !== 'armour' && !f.frameOf) { seen.add(f.id); const k = C.checklist(Object.assign({}, s, { contracts: [] }), f); o.off++; if (k.shifts <= k.days) o.can++; o.min = Math.min(o.min, f.t / s.prodAvg); }
    for (const f of s.offers.slice()) { if (f.need || f.grand || C.runAs(s, f.key) !== s) continue; const k = C.checklist(s, f); if (k.state === 'ok' || (k.state === 'do' && !f.frameOf)) C.acceptOffer(s, f.id); }
    if (!s.up.sikt) { const w = s.contracts.find(c => C.checklist(s, c).css !== s.css); if (w) s.css = C.checklist(s, w).css; }
    const t = AVG[tier] * (0.75 + r() * 0.5), H = C.gradingAt(Object.assign({}, s, { lastHist: null }), s.css).map(v => v * t), dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0);
    const rep = C.endDay(s, { tonnes: t, hist: Float64Array.from(H), byMat: Object.fromEntries(Object.entries(dep).map(([k, v]) => [k, v / W * t])), kWh: t, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t * 1.05, jamT: 0, scrap: 0, runT: 100 }, null);
    if (rep.fi) s.lastFI = rep.fi; o.inc += rep.income + rep.costs.filter(c => /penalty/.test(c[0])).reduce((a, c) => a + c[1], 0);
  }
  Math.random = real; return o;
}
const byTier = {}, base = [];
for (const [tier, up, name, was] of PLANTS) {
  const R = Array.from({ length: N }, (_, i) => career(tier, up, i + 1)), sum = (k) => R.reduce((a, o) => a + o[k], 0), can = sum('can') / sum('off'), inc = sum('inc') / N / 146, min = Math.min(...R.map(o => o.min)), T = L.TIERS[tier].name + ' ' + name; base.push(Math.round(inc));
  if (up.sikt) ok(can >= 0.8 && can < 0.97, `${T}: ${Math.round(can * 100)}% of the requests can be delivered on time, the rest are stretch goals`); else ok(can >= 0.95, `${T}: ${Math.round(can * 100)}% can be delivered on time`);
  ok(min > 0.1, `${T}: the smallest is ${Math.round(min * 100)}% of a shift`);
  (byTier[tier] = byTier[tier] || []).push(inc / was - 1);
}
if (process.env.BASE) console.log(JSON.stringify(base));
for (const t in byTier) { const m = byTier[t].reduce((a, b) => a + b, 0) / byTier[t].length; ok(Math.abs(m) <= 0.05 && byTier[t].every(x => Math.abs(x) <= 0.1), `${L.TIERS[t].name}: income a day ${(m * 100).toFixed(1)}% from before (by plant: ${byTier[t].map(x => (x * 100).toFixed(1)).join(', ')})`); }
// requests and orders already in a save stay as they are
{ const s = C.newGame('Old'); s.day = 155; s.tier = 2; s.css = 150; s.prodAvg = 1800; Object.assign(s.up, K); s.offers = [{ id: 1, cust: 'A', job: 'x', key: 'f3263', t: 5000, price: 170, days: 3, made: 0 }]; s.contracts = [{ id: 2, cust: 'B', job: 'y', key: 'f48', t: 6400, price: 240, days: 4, due: 157, made: 120 }]; const a = JSON.stringify([s.offers, s.contracts]); C.genOffers(s); ok(JSON.stringify([s.offers.slice(0, 1), s.contracts]) === a && s.offers.length > 1, 'requests and orders already in a save are untouched'); }
// a company on the original economy keeps its big requests (per-product sizes are for econ 6)
{ const g = (econ) => { let t = 0, n = 0; for (let i = 1; i < 60; i++) { const s = C.newGame('E'); s.econ = econ; s.seed = i; s.day = 100; s.tier = 2; s.css = 150; s.prodAvg = 2300; Object.assign(s.up, K); C.genOffers(s); for (const o of s.offers) if (!o.need) { t += o.t; n++; } } return t / n; }; ok(g(1) > 2 * g(6), 'the original economy (econ 1) keeps its requests as they were'); }
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
