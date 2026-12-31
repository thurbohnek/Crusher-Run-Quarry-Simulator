// What each thing in the shop earns a shift, by the books, against its price: 60 days with and without it on the same seeds, the best gap each day and all orders
// that can be made (the method of screen_pays_test.js). The effects the books cannot see (tonnes, steel, dark hours) are given in MORE, measured in the simulator.
// The table in docs/PURCHASES.md comes from here. node test/purchases_pay.js [item,item] [seeds]
// HALF=1: a player who takes only every third order and sells the rest at spot. PLAN=coarse: that blast plan. BENCH=hard: a mobile jaw at that bench. JAW=2: only that jaw
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C, TIERS, UPGRADES } = L;
const seq = (x) => { x = x * 7919 + 13; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; }, AVG = [330, 1000, 2300, 4200, 6500], DAYS = 60, HALF = !!process.env.HALF, PLAN = process.env.PLAN, BENCH = process.env.BENCH, JAW = process.env.JAW;
const [, , only = '', N = 8] = process.argv, PICK = only.split(',').filter(Boolean);
// what a careful company of that size has already
const HAS = [{}, { sikt: true, loader: 1 }, { sikt: true, kjegle: true, loader: 1, truck2: true }, { sikt: true, kjegle: true, cone: 1, loader: 2, truck2: true, stockloader: true }, { sikt: true, kjegle: true, cone: 1, loader: 3, truck2: true, stockloader: true, sales: true, power: true, screen2: true }];
function career(tier, up, seed, k0 = 1) {
  const r = seq(seed), real = Math.random; Math.random = seq(seed + 99); const s = C.newGame('x'), T = TIERS[tier]; Object.assign(s, { seed: seed * 101, day: 10, rep: 60, tier, css: Math.round((T.css[0] + T.css[1]) / 10) * 5, prodAvg: AVG[tier] }); s.stats.days = 9; s.stats.totalT = [2000, 8000, 30000, 80000, 200000][tier]; s.grand = { state: 'declined', day: 1e6 };
  s.up = Object.assign(C.newGame('y').up, { dust: true, autogrease: true }, up); if (T.hydroStd) s.up.hydro = true; if (PLAN) s.blastPlan = PLAN; if (BENCH && s.up.mobile) s.bench = BENCH; if (tier >= 3) s.armourSort = 'big';
  const cap = (c) => T.cap[0] + (T.cap[1] - T.cap[0]) * (c - T.css[0]) / (T.css[1] - T.css[0]), mid = cap((T.css[0] + T.css[1]) / 2), step = Math.ceil((T.css[1] - T.css[0]) / 6 / 5) * 5; let net = 0;
  const day = (css, k) => { const t = AVG[tier] * k * k0 * cap(css) / mid, dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0), soil = s.up.scalper ? 0.01 : 0.12, ar = C.armourShare(s) * t, rock = t * (1 - soil); return { tonnes: t, hist: Array.from(C.gradingAt(Object.assign({}, s, { lastHist: null, css }), css).map(v => v * t)), byMat: Object.assign({ jord: t * soil }, Object.fromEntries(Object.entries(dep).map(([q, v]) => [q, v / W * rock]))), kWh: t * 0.25, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t * 1.05, fillT: s.up.scalper ? t * 0.1 : 0, armourT: ar, armourFaceT: ar, jamT: 0, scrap: 0, runT: 100 }; };
  for (let d = 0; d < DAYS; d++) {
    Object.assign(s, { money: 1e8, neg: 0, tender: null, wearM: null, wearF: null, plates0: 0.3, bearing: 1, vbelt: 1 }); C.grease(s); if (s.offersDay !== s.day && s.offers.length < 2) C.genOffers(s);
    for (const f of s.offers.slice()) { if (f.need || f.grand || C.runAs(s, f.key) !== s || HALF && r() < 0.67) continue; const k = C.checklist(s, f); if (k.state === 'ok' || k.state === 'do' && !f.frameOf) C.acceptOffer(s, f.id); }
    const k = 0.75 + r() * 0.5; let best = null; for (let c = T.css[0]; c <= T.css[1]; c += step) { const n = C.dryDay(Object.assign({}, s, { css: c }), day(c, k)).netDay; if (!best || n > best[0]) best = [n, c]; } s.css = best[1]; net += C.endDay(s, day(s.css, k), null).netDay;
  }
  Math.random = real; return net / DAYS;
}
const mem = {}, avg = (t, up, k = 1) => { const id = t + JSON.stringify(up) + k; if (!(id in mem)) { let x = 0; for (let i = 1; i <= +N; i++) x += career(t, up, i, k); mem[id] = x / +N; } return mem[id]; };
module.exports = { avg, HAS, AVG, C, L }; if (require.main !== module) return;
// item: what it puts in `up`
const PUT = { breaker: { breaker: 1 }, breaker2: { breaker: 2 }, loader2: { loader: 1 }, loader3: { loader: 2 }, loader4: { loader: 3 }, line: { lines: 1 }, cone1: { kjegle: true, cone: 1 }, cone2: { kjegle: true, cone: 2 }, hsi1: { kjegle: true, cone: 3 }, hsi2: { kjegle: true, cone: 4 }, hsi3: { kjegle: true, cone: 5 } }, OFF = { breaker: { breaker: 0 }, breaker2: { breaker: 1 }, loader2: { loader: 0 }, loader3: { loader: 1 }, loader4: { loader: 2 }, line: { lines: 0 }, cone1: { cone: 0 }, cone2: { cone: 1 }, hsi1: { kjegle: false, cone: 0 }, hsi2: { kjegle: false, cone: 0 }, hsi3: { kjegle: false, cone: 0 } };
const kr = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'k'); console.log('60 days, ' + N + ' companies a cell. A shift, and the shifts to pay it back, by jaw. The net of a shift without it: ' + HAS.map((h, t) => JAW && !JAW.includes(t) ? '' : kr(avg(t, h))).join('  '));
for (const u of UPGRADES) {
  if (PICK.length ? !PICK.includes(u.id) : ['mill', 'sizer', 'rolls', 'gyr', 'vfd', 'early', 'autogrease', 'lights', 'magnet', 'detector', 'hydro', 'breaker', 'breaker2', 'loader2', 'loader3', 'loader4', 'truck2', 'blast', 'power'].includes(u.id)) continue; const out = [];
  for (let t = 0; t < 5; t++) {
    if (JAW && !JAW.includes(t)) continue; const b = Object.assign({}, HAS[t], OFF[u.id] || { [u.id]: false }); if (['cone1', 'cone2', 'vsi', 'wash', 'screen2', 'kjegle', 'hsi1', 'hsi2', 'hsi3', 'power', 'rail'].includes(u.id)) { b.sikt = true; if (['cone1', 'cone2', 'vsi', 'wash', 'screen2'].includes(u.id)) b.kjegle = true; } if (u.id === 'kjegle') { b.cone = 0; } if (u.id === 'sikt') { b.kjegle = false; b.screen2 = false; } if (u.id === 'rail') b.stockloader = true; if (u.id === 'cone2') { b.power = b.screen2 = true; }
    const w = Object.assign({}, b, PUT[u.id] || { [u.id]: true }), s = C.newGame('p'); s.tier = t; const p = C.listOf ? C.listOf(s, u) : u.price * 6, a = avg(t, b), g = avg(t, w) - a; out.push(`${kr(g)} (${g > 0 ? Math.round((p || 1) / g) : '-'})`);
  }
  console.log(u.id.padEnd(12) + kr(u.price * 6).padStart(8) + '   ' + out.map(x => x.padStart(15)).join(''));
}
