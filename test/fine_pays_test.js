// What the hammer mill and the four-roll earn against the cones and the impact crusher (docs/FINE.md): 60 days of books by the method of screen_pays_test.js, the same seeds, the best gap each day,
// all orders that can be made. crew: fully equipped, the crew runs it beside the jaw. own: bare, the coarse stone saved, a shift at it when there is one's work on the piles. node test/fine_pays_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C, TIERS } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const seq = (x) => { x = x * 7919 + 13; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; }, AVG = [330, 1000, 2300, 4200, 6500], DAYS = 60, N = +process.argv[2] || 4, ALL = ['util', 'phys', 'rocks', 'machine', 'hand', 'sim', 'career'];
const BARE = { cone: { breaker: false, auto: false, vfd: false, hydro: false, guard: false } };
function career(tier, up, seed) {
  const r = seq(seed), real = Math.random; Math.random = seq(seed + 99); const s = C.newGame('x'), T = TIERS[tier]; Object.assign(s, { seed: seed * 101, day: 10, rep: 60, tier, css: Math.round((T.css[0] + T.css[1]) / 10) * 5, prodAvg: AVG[tier] }); s.stats.days = 9; s.stats.totalT = 20000; s.grand = { state: 'declined', day: 1e6 }; Object.assign(s.up, { dust: true }, up, { loader: Math.min(tier, 3) });
  const cap = (c) => T.cap[0] + (T.cap[1] - T.cap[0]) * (c - T.css[0]) / (T.css[1] - T.css[0]), mid = cap((T.css[0] + T.css[1]) / 2), step = Math.ceil((T.css[1] - T.css[0]) / 6 / 5) * 5; let net = 0;
  // stone saved for his own crusher is worth what a shift with it brings, by the tonne
  const kw = [90, 250, 600, 200, 315, 560, 250, 220][s.up.cone || 0], shift = (v, t) => { const c = C.coneDay(v, t); return Object.assign({ byMat: Object.fromEntries(Object.entries(C.deposit(v)).map(([q, x]) => [q, x * c.t])), kWh: kw * 0.8 * 8, crushes: 0, blows: 0, trips: 0, toggles: 0, fedT: 0, runT: 150, workT: 150, spillT: 0 }, c.D); };
  let per = null; const worth = (v) => { if (!up.kit || C.coarseMode(s) !== 'save') return 0; if (per === null) { const w = Object.assign({}, s, { stock: { f63120: 1e5 }, contracts: [] }); per = C.dryDay(w, shift(w)).netDay / C.coneT(w); } return per * C.pilesFor(v).reduce((a, p) => a + p.t, 0); };
  const day = (css, k) => { const t = AVG[tier] * k * cap(css) / mid, dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0); return { tonnes: t, hist: Array.from(C.gradingAt(Object.assign({}, s, { lastHist: null, css }), css).map(v => v * t)), byMat: Object.fromEntries(Object.entries(dep).map(([q, v]) => [q, v / W * t])), kWh: t, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t * 1.05, jamT: 0, scrap: 0, runT: 100 }; };
  for (let d = 0; d < DAYS; d++) {
    delete s.at;
    Object.assign(s, { money: 1e8, neg: 0, tender: null, wearM: null, wearF: null, plates0: 0.3, bearing: 1, vbelt: 1 }); C.grease(s); if (s.offersDay !== s.day && s.offers.length < 2) C.genOffers(s);
    for (const f of s.offers.slice()) { if (f.need || f.grand || C.runAs(s, f.key) !== s) continue; const k = C.checklist(s, f); if (k.state === 'ok' || k.state === 'do' && !f.frameOf) C.acceptOffer(s, f.id); }
    if (up.kit && C.coarseMode(s) === 'save') { const P = C.pilesFor(s).reduce((a, p) => a + p.t, 0); if (P >= C.coneT(s) * 0.8) { s.at = 'cone'; net += C.endDay(s, shift(s, P), null).netDay; continue; } }
    const k = 0.75 + r() * 0.5; let best = null; for (let c = T.css[0]; c <= T.css[1]; c += step) { const D = day(c, k), n = C.dryDay(Object.assign({}, s, { css: c }), D).netDay + worth(Object.assign({}, s, { stock: C.made(Object.assign({}, s, { css: c }), D) })); if (!best || n > best[0]) best = [n, c]; } s.css = best[1]; net += C.endDay(s, day(s.css, k), null).netDay;
  }
  Math.random = real; return (net + worth(s)) / DAYS / N;
}
const M = { 'Cone 800': [0, 1450], 'HSI-1010': [3, 640], 'Hammer mill': [6, 480], 'Four-roll': [7, 1100], 'Cone 1200': [1, 3500] }, avg = (t, up) => { let x = 0; for (let i = 1; i <= N; i++) x += career(t, up, i); return x; }, R = {};
for (const t of [0, 1, 2]) { const b = avg(t, { sikt: true }); console.log(`${TIERS[t].name}: screens only ${Math.round(b / 1000)}k a day`); R[t] = {};
  for (const n in M) { const [cone, price] = M[n], crew = avg(t, { sikt: true, kjegle: true, cone, cones: {} }) - b, own = avg(t, { sikt: true, kjegle: true, cone, cones: {}, kit: JSON.parse(JSON.stringify(BARE)) }) - b; R[t][n] = { crew, own }; console.log(`   ${n.padEnd(12)} crew +${Math.round(crew / 1000)}k, own +${Math.round(own / 1000)}k a day more; pays itself back in ${Math.round(price * 6000 / Math.max(1, Math.max(crew, own)))} days`); } }
for (const t of [0, 1]) for (const n of ['Hammer mill', 'Four-roll']) { ok(R[t][n].crew > 0 && R[t][n].own > Math.min(0, R[t]['Cone 800'].own), `${TIERS[t].name}: a ${n.toLowerCase()} pays with the crew, and run by himself it does no worse than a Cone 800`); }
for (const n of ['Hammer mill', 'Four-roll']) ok(Math.max(R[2][n].crew, R[2][n].own) < Math.max(R[2]['Cone 1200'].crew, R[2]['Cone 1200'].own), `PE-900: a Cone 1200 earns more than a ${n.toLowerCase()}`);
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
