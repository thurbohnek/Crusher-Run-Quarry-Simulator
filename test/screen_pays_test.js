// Screening pays better than one unscreened pile, and a cone better than the screens, at every jaw: 60 days of books, the same seeds, the best gap each day, all orders that can be made.
// The original economy (econ 1) has no 0/250 rock fill and keeps its books. node test/screen_pays_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C, TIERS } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const seq = (x) => { x = x * 7919 + 13; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; }, AVG = [330, 1000, 2300, 4200, 6500], DAYS = 60, N = 6;
function career(tier, up, seed) {
  const r = seq(seed), real = Math.random; Math.random = seq(seed + 99); const s = C.newGame('x'), T = TIERS[tier]; Object.assign(s, { seed: seed * 101, day: 10, rep: 60, tier, css: Math.round((T.css[0] + T.css[1]) / 10) * 5, prodAvg: AVG[tier] }); s.stats.days = 9; s.stats.totalT = 20000; s.grand = { state: 'declined', day: 1e6 }; Object.assign(s.up, { dust: true }, up, { loader: Math.min(tier, 3) });
  const cap = (c) => T.cap[0] + (T.cap[1] - T.cap[0]) * (c - T.css[0]) / (T.css[1] - T.css[0]), mid = cap((T.css[0] + T.css[1]) / 2), step = Math.ceil((T.css[1] - T.css[0]) / 6 / 5) * 5; let net = 0;
  const day = (css, k) => { const t = AVG[tier] * k * cap(css) / mid, dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0); return { tonnes: t, hist: Array.from(C.gradingAt(Object.assign({}, s, { lastHist: null, css }), css).map(v => v * t)), byMat: Object.fromEntries(Object.entries(dep).map(([q, v]) => [q, v / W * t])), kWh: t, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t * 1.05, jamT: 0, scrap: 0, runT: 100 }; };
  for (let d = 0; d < DAYS; d++) {
    Object.assign(s, { money: 1e8, neg: 0, tender: null, wearM: null, wearF: null, plates0: 0.3, bearing: 1, vbelt: 1 }); C.grease(s); if (s.offersDay !== s.day && s.offers.length < 2) C.genOffers(s);
    for (const f of s.offers.slice()) { if (f.need || f.grand || C.runAs(s, f.key) !== s) continue; const k = C.checklist(s, f); if (k.state === 'ok' || k.state === 'do' && !f.frameOf) C.acceptOffer(s, f.id); }
    const k = 0.75 + r() * 0.5; let best = null; for (let c = T.css[0]; c <= T.css[1]; c += step) { const n = C.dryDay(Object.assign({}, s, { css: c }), day(c, k)).netDay; if (!best || n > best[0]) best = [n, c]; } s.css = best[1]; net += C.endDay(s, day(s.css, k), null).netDay;
  }
  Math.random = real; return net / DAYS / N;
}
for (let t = 0; t < 5; t++) { const [a, b, c] = [{}, { sikt: true }, { sikt: true, kjegle: true }].map(up => { let x = 0; for (let i = 1; i <= N; i++) x += career(t, up, i); return x; }), pc = (x) => Math.round((x / a - 1) * 100) + ' %'; ok(b > a * 1.05 && c > b * 1.04, `${TIERS[t].name}: one pile ${Math.round(a / 1000)}k a day, screens +${pc(b)}, with a cone +${pc(c)}`); }
{ const s = C.newGame('Old'); s.econ = 1; s.up.sikt = true; const H = [5, 5, 5, 10, 15, 10, 10, 15, 15, 5, 5, 0], a = C.classify(s, H, 100); ok(!('f120250' in a) && a.spreng === 40 && !C.canMake(s).includes('f120250'), 'the original economy: as before'); s.econ = 6; const b = C.classify(s, H, 100); ok(b.f120250 === 30 && b.spreng === 10, 'above 120 mm: 0–250 is rock fill, the rest shot rock'); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
