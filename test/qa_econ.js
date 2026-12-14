// QA: the longer economy (14.12.2026). A new company pays 6× for crushers, equipment and moving quarry and needs
// 2,000,000 t for the grand project; a company saved before that (no 'econ' in the save) keeps the old prices,
// 200,000 t and the old star limits. Plus a quick economy run: an ordinary player reaches the finale in roughly
// 350–650 working days (it was about 100). node test/qa_econ.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career, TIERS, UPGRADES } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };

// a localStorage for load()/store() (in the module's own context)
const mem = {}; Career.load.constructor('return this')().localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };

const fresh = Career.newGame('New Co'), cone = UPGRADES.find(u => u.id === 'kjegle'), q1 = Career.QUARRIES[1];
ok(fresh.econ === 6, 'a new company starts on the longer economy (econ ' + fresh.econ + ')');
ok(Career.priceOf(fresh, cone) === cone.price * 6, 'new company: the cone crusher costs 6× (' + Career.priceOf(fresh, cone) + ')');
ok(Career.tierOffer(fresh).price === Math.round(TIERS[1].price * 6 - 180000 * 6 * 0.32), 'new company: the PE-600 costs 6× less a 6× trade-in');
ok(Career.moveCost(fresh, q1) === q1.move * 6, 'new company: moving quarry costs 6×');
ok(Career.grandT(fresh) === 2000000 && Career.grandT(fresh, true) === 1200000, 'new company: the grand project needs 2,000,000 t (1,200,000 at a later quarry)');
ok(Career.starDays(fresh).join() === '360,520', 'new company: stars for ≤360 / ≤520 working days');
Career.nextGoal(fresh); ok(/2,000,000 t/.test(Career.GOALS.find(g => g.id === 'grand').how), 'the grand goal text says 2,000,000 t for a new company');

// an old save: no econ field
const old = JSON.parse(JSON.stringify(Career.newGame('Old Co'))); delete old.econ; old.day = 80; old.tier = 2; old.money = 900000;
mem.rc_save_v5 = JSON.stringify(old);
const o = Career.load();
ok(o && o.econ === 1, 'a save from before the change loads with econ 1');
ok(Career.priceOf(o, cone) === cone.price && Career.tierOffer(o).price === Math.round(TIERS[3].price - TIERS[2].price * 0.32), 'old save: old prices for equipment and the next crusher');
ok(Career.moveCost(o, q1) === q1.move && Career.grandT(o) === 200000 && Career.starDays(o).join() === '220,320', 'old save: old moving cost, 200,000 t and old star limits');
Career.nextGoal(o); ok(/200,000 t/.test(Career.GOALS.find(g => g.id === 'grand').how), 'the grand goal text says 200,000 t for an old save');
Career.store(o); const o2 = Career.load();
ok(o2.econ === 1, 'it stays on the old economy after it is saved and loaded again');
mem.rc_save_v5 = JSON.stringify(fresh); ok(Career.load().econ === 6, 'a new company stays on the new economy after saving');

// the grand project is offered at the threshold of the save's economy
for (const s of [Career.newGame('A'), Object.assign(Career.newGame('B'), { econ: 1 })]) {
  s.tier = 3; s.up.sikt = s.up.kjegle = true; s.prodAvg = 2500; s.stats.days = 100;
  s.stats.totalT = Career.grandT(s) - 1000; Career.endDay(s, fakeD(500), null);
  const early = !!(s.grand);
  s.stats.totalT = Career.grandT(s) + 1000; Career.endDay(s, fakeD(500), null);
  ok(!early && s.grand && s.grand.state === 'offered', `econ ${s.econ}: no grand project under ${Career.grandT(s)} t, offered above it`);
}

// a quick economy run with the career bot's buying policy: an ordinary player (75 % of a good player's tonnes)
// who watches the pay video every other shift reaches the finale in roughly 350–650 working days
function fakeD(t, coarse) {
  return { tonnes: t, kg: t * 1000, hist: Float64Array.from((coarse ? [0, 0, 0, 0.04, 0.06, 0.1, 0.14, 0.16, 0.16, 0.14, 0.1, 0.1] : [0.08, 0.08, 0.12, 0.15, 0.15, 0.12, 0.1, 0.08, 0.07, 0.05, 0, 0]).map(v => v * t)),
    byMat: { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 1.2, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0,
    maxAmps: 0, fedT: t * 1.05, dumps: 0, jamT: 0, oversizeIn: 0, runT: 1000, idleT: 0, leftT: 0 };
}
const prio = ['blast', 'magnet', 'dust', 'scalper', 'TIER', 'sikt', 'hydro', 'breaker', 'loader2', 'truck2', 'TIER', 'kjegle', 'breaker2', 'TIER', 'loader3', 'vsi', 'line', 'line'];
function career(seed, f, extra, econ) {
  const s = Career.newGame('E'); s.seed = seed; if (econ) s.econ = econ; Career.genOffers(s); let r = seed * 9301 + 49297;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  for (let d = 1; d <= 2500 && !s.goals.done.grand; d++) {
    if (s.over) Career.rescue(s);
    Career.grease(s);
    if (s.offersDay !== s.day && s.offers.length < 2) Career.genOffers(s);
    for (const of of s.offers.slice()) { if (of.grand) { Career.acceptOffer(s, of.id); continue; } const com = s.contracts.reduce((a, c) => a + c.t - c.made, 0); if (!(s.grand && s.grand.state === 'active') && !of.need && s.contracts.length < 4 && com + of.t <= Math.max(60, s.prodAvg || 100) * of.days * 0.75) Career.acceptOffer(s, of.id); }
    if (Career.plateLife(s) < 0.2) Career.newPlates(s);
    if (s.vbelt < 0.5) Career.newBelts(s); if (s.bearing < 0.6) Career.bearingService(s);
    if (s.spareToggle < 1 && s.money > 60000) Career.buySpareToggle(s);
    let nth = 0; const k = Career.ek(s);
    for (const id of prio) {
      if (id === 'TIER' && s.tier >= ++nth) continue;
      if (id === 'TIER') { const t = Career.tierOffer(s); if (t && s.money > t.price + 200000 * k) Career.buyTier(s); break; }
      const u = UPGRADES.find(u => u.id === id); if (!u || Career.owned(s, id) || !u.req(s)) continue;
      if (s.money > Career.priceOf(s, u) + 150000 * k) Career.buyUpgrade(s, id);
      break;
    }
    const coarse = s.contracts.some(c => c.grand && c.key === 'f63120' && c.made < c.t) && !s.contracts.some(c => c.grand && c.key !== 'f63120' && c.made < c.t);
    const rep = Career.endDay(s, fakeD([680, 1700, 3700, 5800][s.tier] * f * (0.85 + 0.3 * rnd()), coarse), null); Career.goalsAfterShift(s, rep);
    if (extra && rep.income > 0) s.money += rep.income * extra;
  }
  return s.goals.done.grand ? s.stats.days : 9999;
}
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
const ord = med([1, 2, 3].map(seed => career(seed, 0.75, 0.5)));
const oldEcon = med([1, 2, 3].map(seed => career(seed, 0.75, 0.5, 1)));
ok(ord >= 350 && ord <= 650, `an ordinary player with a pay video every other shift: finale after ${ord} working days (target about 470)`);
ok(oldEcon < ord / 3, `the same player on the old economy: ${oldEcon} days (the new one is more than 3× as long)`);
const fast = med([1, 2, 3].map(seed => career(seed, 1, 2)));
ok(fast >= 180, `a good player with every video and Double Pay still needs ${fast} working days`);
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
