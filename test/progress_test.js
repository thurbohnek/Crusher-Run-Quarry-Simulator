// How many shifts to each bigger jaw, the screen and the first cone, for a careful, an average and a sloppy player, and the longest stretch without anything new.
// The books of the game with an average shift's tonnes; prices, orders, wear, repairs and grants as they are. node test/progress_test.js [seeds] [days]
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C, TIERS } = L, [, , N = 4, DAYS = 700] = process.argv; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const seq = (x) => { x = x * 7919 + 13; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; }, AVG = [330, 1000, 2300, 4200, 6500];
// t: tonnes against the average player; order: share of the good requests he takes; gap: sets the best gap (or leaves it); loan: borrows for the big things; steel: how often it goes through
const WHO = { careful: { t: 1.3, order: 1, gap: 1, loan: 1, steel: 0.2 }, average: { t: 1, order: 0.6, gap: 0.6, loan: 0.5, steel: 0.6 }, sloppy: { t: 0.6, order: 0.35, gap: 0.2, loan: 0, steel: 1 } };
// in this order: the big thing he saves for; the small ones when they cost under a third of what he has
const BIG = ['T1', 'sikt', 'T2', 'kjegle', 'T3', 'cone1', 'loader3', 'line', 'T4', 'loader4'], SMALL = ['vfd', 'autogrease', 'early', 'lights', 'detector', 'dust', 'magnet', 'scalper', 'blast', 'sales', 'loader2', 'breaker', 'stockloader', 'grapple'];
function play(who, seed) {
  const W = WHO[who], r = seq(seed), real = Math.random; Math.random = seq(seed + 77); const s = C.newGame('P'), when = {}, buys = [1]; s.seed = seed * 317; C.genOffers(s); let i = 0, over = 0;
  for (let d = 0; d < +DAYS && i < BIG.length; d++) {
    if (s.over) { over++; C.rescue(s); } if (who !== 'sloppy' || d % 2) C.grease(s); if (C.plateLife(s) < 0.1) C.newPlates(s); if (s.vbelt < 0.4) C.newBelts(s); if (s.bearing < 0.5) C.bearingService(s);
    while (i < BIG.length && (/^T/.test(BIG[i]) ? s.tier >= +BIG[i][1] : BIG[i] === 'line' ? s.up.lines > 0 : C.owned(s, BIG[i]))) i++;
    const id = BIG[i], keep = Math.max(30000, (s.prodAvg || 0) * 40), o = id && C.offer(s, id); let bought = false;
    if (o && o.state === 'buy') { const lack = o.price + keep - s.money; if (lack > 0 && W.loan && lack < (C.loanLimit(s) - s.loan) * 0.9 * W.loan) C.takeLoan(s, lack * 1.05); if (s.money >= o.price + keep) { if ((/^T/.test(id) ? C.buyTier(s, +id[1]) : C.buyUpgrade(s, id)) === 'ok') { when[id] = s.day; bought = true; } } }
    if (!bought) for (const x of SMALL) { const q = C.offer(s, x); if (q.state === 'buy' && q.price < (s.money - keep) * 0.33 && (x !== 'loader2' || s.tier >= 2) && (x !== 'stockloader' || s.tier >= 2)) { C.buyUpgrade(s, x); bought = true; break; } }
    if (bought) buys.push(s.day); if (s.loan && s.money > keep * 3) C.repay(s, s.money - keep * 3);
    const T = TIERS[s.tier]; for (const f of s.offers.slice()) if (!f.need && !f.grand && C.runAs(s, f.key) === s && r() < W.order && ['ok', 'do'].includes(C.checklist(s, f).state)) C.acceptOffer(s, f.id);
    const cap = (c) => T.cap[0] + (T.cap[1] - T.cap[0]) * (c - T.css[0]) / (T.css[1] - T.css[0]), mid = cap((T.css[0] + T.css[1]) / 2), k = (0.75 + r() * 0.5) * W.t * Math.min(1, 0.6 + d * 0.04);
    const day = (c) => { const t = AVG[s.tier] * k * cap(c) / mid, dep = C.deposit(s), Z = Object.values(dep).reduce((a, b) => a + b, 0), soil = s.up.scalper ? 0.01 : 0.12; return { tonnes: t, hist: Array.from(C.gradingAt(Object.assign({}, s, { lastHist: null, css: c }), c).map(v => v * t)), byMat: Object.assign({ jord: t * soil }, Object.fromEntries(Object.entries(dep).map(([q, v]) => [q, v / Z * t * (1 - soil)]))), kWh: t * 0.25, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t * 1.05, fillT: s.up.scalper ? t * 0.1 : 0, jamT: 0, scrap: 0, runT: 100 }; };
    if (r() < W.gap) { let b = null; for (let c = T.css[0]; c <= T.css[1]; c += Math.ceil((T.css[1] - T.css[0]) / 5 / 5) * 5) { const n = C.dryDay(Object.assign({}, s, { css: c }), day(c)).netDay; if (!b || n > b[0]) b = [n, c]; } s.css = b[1]; }
    const D = day(s.css); if (r() < 0.15 * W.steel && !s.up.hydro) { D.toggles = 1; D.toggleKr = T.toggle + 2500; } const w = D.tonnes / (T.plateLife * 0.5); s.plates0 = Math.min(1, (s.plates0 || 0) + w); s.wearM = s.wearF = null;
    const rep = C.endDay(s, D, null); C.goalsAfterShift(s, rep);
  }
  Math.random = real; let gap = 0, at = 0; for (let j = 1; j < buys.length; j++) if (buys[j] - buys[j - 1] > gap) { gap = buys[j] - buys[j - 1]; at = buys[j - 1]; } return { when, gap, at, over, waits: buys.slice(1).map((b, j) => [buys[j], b - buys[j]]).filter(x => x[1] > 15).map(x => `day ${x[0]}: ${x[1]}`) };
}
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const who in WHO) { const R = []; for (let q = 1; q <= +N; q++) R.push(play(who, q)); console.log('     ' + who.padEnd(8) + BIG.map(b => { const a = R.map(x => x.when[b]).filter(Boolean); return a.length * 2 > R.length ? `${b} ${med(a)}` : `${b} -`; }).join('  ') + `   longest wait ${med(R.map(x => x.gap))} (from day ${R.map(x => x.at).join('/')}); waits over 15 shifts, first company: ${R[0].waits.join(', ') || 'none'}; bankrupt ${R.reduce((a, x) => a + x.over, 0)}`);
  if (who !== 'sloppy') ok(R.every(x => x.when.T1 && x.when.T1 < 60), `${who}: the PE-600 within 60 shifts`); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
