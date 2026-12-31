// The impact crushers against the cones over 60 days of books, at every jaw from PE-600: the crew runs it beside the jaw, or he saves the stone and takes his own shifts at it. The method of
// screen_pays_test.js: the same seeds, the best gap each day, all orders that can be made. node test/hsi_pays_test.js [seeds] [from jaw] [to jaw]
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C, TIERS } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const SRC = require('fs').readFileSync(__dirname + '/../src/career.js', 'utf8');
const N = +process.argv[2] || 2, T0 = +(process.argv[3] ?? 1), T1 = +(process.argv[4] ?? 4), DAYS = 60, AVG = [330, 1000, 2300, 4200, 6500], IDS = ['kjegle', 'cone1', 'cone2', 'hsi1', 'hsi2', 'hsi3'], NAME = ['cone 800', 'cone 1200', 'cone 1800', 'HSI-1010', 'HSI-1212', 'HSI-1416'];
const PRICE = IDS.map(id => +SRC.match(new RegExp(`id: '${id}',.*?price: (\\d+)`))[1]);
const seq = (x) => { x = x * 7919 + 13; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
function career(tier, z, own, seed) {
  const r = seq(seed), real = Math.random; Math.random = seq(seed + 99); const s = C.newGame('x'), T = TIERS[tier]; Object.assign(s, { seed: seed * 101, day: 10, rep: 60, tier, css: Math.round((T.css[0] + T.css[1]) / 10) * 5, prodAvg: AVG[tier] }); s.stats.days = 9; s.stats.totalT = 20000; s.grand = { state: 'declined', day: 1e6 }; Object.assign(s.up, { dust: true, sikt: true, loader: Math.min(tier, 3) }); if (z >= 0) Object.assign(s.up, { kjegle: true, cone: z, cones: {} }); if (own) s.coarse = 'save';
  const cap = (c) => T.cap[0] + (T.cap[1] - T.cap[0]) * (c - T.css[0]) / (T.css[1] - T.css[0]), mid = cap((T.css[0] + T.css[1]) / 2), step = Math.ceil((T.css[1] - T.css[0]) / 4 / 5) * 5; let net = 0, at = 0;
  const day = (css, k) => { const t = AVG[tier] * k * cap(css) / mid, dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0); return { tonnes: t, hist: Array.from(C.gradingAt(Object.assign({}, s, { lastHist: null, css }), css).map(v => v * t)), byMat: Object.fromEntries(Object.entries(dep).map(([q, v]) => [q, v / W * t])), kWh: t, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t * 1.05, jamT: 0, scrap: 0, runT: 100 }; };
  for (let d = 0; d < DAYS; d++) {
    Object.assign(s, { money: 1e8, neg: 0, tender: null, wearM: null, wearF: null, plates0: 0.3, bearing: 1, vbelt: 1 }); C.grease(s); if (s.offersDay !== s.day && s.offers.length < 2) C.genOffers(s);
    for (const f of s.offers.slice()) { if (f.need || f.grand || C.runAs(s, f.key) !== s) continue; const k = C.checklist(s, f); if (k.state === 'ok' || k.state === 'do' && !f.frameOf) C.acceptOffer(s, f.id); }
    const k = 0.75 + r() * 0.5; if (own && C.pilesFor(s).reduce((a, p) => a + p.t, 0) >= C.coneT(s) * 0.8) { s.at = 'cone'; const c = C.coneDay(s), W = Object.values(C.deposit(s)).reduce((a, b) => a + b, 0), D = Object.assign({ crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: 0, jamT: 0, scrap: 0, spillT: 0, runT: 150, workT: 140, kWh: c.t * 1.2, byMat: Object.fromEntries(Object.entries(C.deposit(s)).map(([q, v]) => [q, v / W * c.t])) }, c.D); net += C.endDay(s, D, null).netDay; at++; continue; }
    delete s.at; let best = null; for (let c = T.css[0]; c <= T.css[1]; c += step) { const n = C.dryDay(Object.assign({}, s, { css: c }), day(c, k)).netDay; if (!best || n > best[0]) best = [n, c]; } s.css = best[1]; net += C.endDay(s, day(s.css, k), null).netDay;
  }
  Math.random = real; return [net / DAYS / N, at / N];
}
for (let t = T0; t <= T1; t++) { const run = (z, own) => { let x = 0, a = 0; for (let i = 1; i <= N; i++) { const [n, k] = career(t, z, own, i); x += n; a += k; } return [x, a]; }, [base] = run(-1), R = {}; console.log(`${TIERS[t].name}: screens only ${Math.round(base / 1000)}k a day`); 
  for (let z = 0; z < 6; z++) { const [crew] = run(z), [own, at] = run(z, true); R[z] = [crew - base, own - base]; const p = PRICE[z] * 6 / 1000; R[z].days = p * 1000 / Math.max(1, Math.max(crew, own) - base); console.log(`   ${NAME[z].padEnd(9)} ${String(p / 1000).padStart(6)}M  crew +${Math.round((crew / base - 1) * 100)} %, own shifts +${Math.round((own / base - 1) * 100)} % (${at} of 60)  paid back in ${Math.round(R[z].days)} days`); }
  ok([3, 4, 5].every(z => R[z][0] > base * 0.05), 'run by the crew every size pays');
  ok(R[4].days < R[1].days && R[4].days > R[1].days * 0.4 && R[5].days < R[2].days && R[5].days > R[2].days * 0.4, 'cheaper than the cone of its place, and no gift: paid back in 40 to 100 % of its time');
  ok(R[4][1] > R[0][1] - base * 0.06 && R[5][1] > R[1][1] - base * 0.06, 'his own shifts at it pay like those at the cone that takes as many tonnes'); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
