// The order checklist (Career.checklist) must say what Career.endDay does: over many random companies, orders and stocks,
// what it promises is compared with real endDay runs. node test/checklist_test.js [companies]
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career: C, TIERS, PRODUCTS, UPGRADES, makeRng } = L;
const N = +(process.argv[2] || 1500), r = makeRng(20261224), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = (a) => a[Math.floor(r() * a.length)], clone = (o) => JSON.parse(JSON.stringify(o));
let fail = 0; const bad = (m, s, o) => { if (fail++ < 3) console.log('FAIL ' + m, JSON.stringify({ tier: s.tier, css: s.css, up: Object.keys(s.up).filter(k => s.up[k]), avg: s.prodAvg, stock: s.stock, o: [o.key, o.t, o.made, o.due - s.day], n: s.contracts.length })); };
// a shift with exactly the output the checklist reckons with: the average tonnes, graded as expected at the setting
function D(s) {
  const t = C.paceT(s), H = C.gradingAt(s, s.css).map(v => v * t), dep = C.deposit(s), sum = Object.values(dep).reduce((a, b) => a + b, 0), byMat = {}; for (const k in dep) byMat[k] = t * dep[k] / sum;
  return { tonnes: t, kg: t * 1000, hist: Float64Array.from(H), byMat, kWh: t, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t, dumps: 0, jamT: 0, scrap: 0, runT: 100, armourT: t * C.armourShare(s) };
}
function company(i) {
  const s = C.newGame('T' + i); s.seed = i * 13 + 1; s.econ = r() < 0.8 ? 6 : 1; s.tier = int(0, s.econ > 1 ? 4 : 3); const T = TIERS[s.tier], u = s.up;
  s.css = T.css[0] + 5 * int(0, (T.css[1] - T.css[0]) / 5); s.day = int(1, 200); s.stats.days = s.day - 1; s.money = 1e9; s.rep = int(5, 100);
  if (r() < 0.55) { u.sikt = true; if (r() < 0.65) { u[pick(['kjegle', 'hsi'])] = true; if (r() < 0.4) u.vsi = true; } if (i % 3 === 0) s.bypass = true; }
  u.loader = int(0, 3); if (r() < 0.4) s.blastPlan = pick(['fine', 'coarse', 'xcoarse']);
  if (s.tier >= 2) { u.lines = int(0, 2); if (s.econ > 1 && r() < 0.4) { u.grapple = true; s.armourSort = pick(['over', 'big', 'off']); } }
  if (r() < 0.8) { s.prodAvg = Math.round([200, 700, 1800, 3500, 6000][s.tier] * (0.3 + r() * 1.4)); }
  if (r() < 0.7) { const top = 0.6 + r() * 0.6, css = T.css[0] + 5 * int(0, (T.css[1] - T.css[0]) / 5), cum = [4, 8, 16, 32, 63, 90, 120, 180, 250, 400, 600, 9999].map(d => 1 - Math.exp(-Math.pow(d / (css * top), 1.6 + r() * 0.1))); let a = 0; s.lastHist = cum.map((v, j) => { v = j === 11 ? 1 : Math.max(a, v); const x = v - a; a = v; return x; }); s.lastCss = css; }
  const keys = Object.keys(PRODUCTS).filter(k => k !== 'spreng' && k !== 'fill');
  for (const k of keys) if (r() < 0.12) s.stock[k] = Math.round(r() * C.paceT(s));
  for (let j = int(1, 4); j > 0; j--) { const t = Math.max(30, Math.round(C.paceT(s) * (0.1 + r() * 3))); s.contracts.push({ id: j, cust: 'Customer ' + j, job: 'x', key: pick(r() < 0.7 ? C.canMake(s) : keys), t, made: r() < 0.3 ? Math.round(t * r() * 0.9) : 0, price: 100, days: 5, due: s.day + int(-1, 8), fi: r() < 0.2 ? 20 : undefined }); }
  return s;
}
// runs real shifts until the order is full (or 12 are gone); lateness is switched off, it is checked on its own
function run(s, id, max = 12) { let first = null; for (let n = 1; n <= max; n++) { for (const c of s.contracts) c.due = 1e6; s.offers = []; s.tender = null; s.frames = []; s.money = 1e9; const c = s.contracts.find(x => x.id === id), m0 = c.made; C.endDay(s, D(s), null); if (first === null) first = c.made - m0; if (!s.contracts.includes(c)) return { n, first }; } return { n: 99, first }; }
const seen = { ok: 0, do: 0, late: 0, cant: 0 }, count = { shifts: 0, css: 0, buy: 0, cant: 0, fi: 0, late: 0, offers: 0 };
for (let i = 0; i < N; i++) {
  const s = company(i), o = pick(s.contracts), before = JSON.stringify(s), k = C.checklist(s, o); seen[k.state]++;
  if (JSON.stringify(s) !== before) bad('the checklist changed the save', s, o);
  if (!k.rows.length || !k.next.text || /undefined|NaN|null/.test(JSON.stringify(k.rows.map(x => x.text)) + k.next.text)) bad('text: ' + JSON.stringify(k), s, o);
  const set = k.rows.find(x => x.k === 'set'), kit = k.rows.find(x => x.k === 'kit');
  // 1. the shifts it promises (at the advised setting) are the shifts it takes. The average holds still when every day is alike
  if (k.state !== 'cant') {
    const a = clone(s); if (k.past !== undefined) C.setPast(a, k.past); if (k.sort) a.armourSort = k.sort; if (k.css !== a.css) { const h = C.gradingAt(a, k.css); a.lastHist = h; a.lastCss = k.css; a.css = k.css; }
    if (!a.prodAvg) a.prodAvg = C.paceT(a); if (!a.lastHist) { a.lastHist = C.gradingAt(a, a.css); a.lastCss = a.css; }
    const R = run(a, o.id); count.shifts++;
    if ((k.shifts <= 12 ? k.shifts : 99) !== R.n) bad(`says ${k.shifts} shifts, endDay took ${R.n}`, s, o);
    if (k.state === 'ok' !== (k.shifts <= o.due - s.day + 1 && k.css === s.css && !k.sort && k.past === undefined && (!set || set.ok))) bad('state ' + k.state, s, o);
  }
  // 2. a red setting: what it makes now gives (nearly) nothing for the order, or a good deal less than the advised one
  if (set && !set.ok && set.act && set.act.css) { count.css++; const a = C.usable(C.outlook(C.runAs(s, o.key)), o.key), b = C.usable(C.outlook(C.runAs(s, o.key), set.act.css), o.key); if (!(b > a * 1.1 && b > 0.5)) bad(`advises ${set.act.css} mm: ${a} → ${b} t`, s, o); }
  // 3. "you can't": alone in the book, real shifts give the order nothing but what is in stock, at any setting
  if (k.state === 'cant') { count.cant++; for (const css of [TIERS[s.tier].css[0], s.css, TIERS[s.tier].css[1]]) { const a = clone(s); a.css = css; if (!a.prodAvg) a.prodAvg = C.paceT(a); a.contracts = a.contracts.filter(c => c.id === o.id); const c = a.contracts[0], m0 = c.made; run(a, o.id, 1); const stock = Object.keys(s.stock).filter(x => C.fits(x, o.key)).reduce((x, y) => x + s.stock[y], 0); if (c.made - m0 > stock + 1) bad(`says no, but endDay delivered ${c.made - m0 - stock} t at ${css} mm`, s, o); } }
  // 4. missing equipment: buying the list, in order, is possible in the shop and makes the product
  if (k.kit && k.kit.length) { count.buy++; const a = clone(s); if (k.kit.includes('grapple')) { a.tier = Math.max(2, a.tier); a.econ = 6; a.armourSort = 'over'; }
    for (const id of k.kit) if (C.buyUpgrade(a, id) !== 'ok') bad('the shop does not sell ' + id, a, o);
    const q = C.checklist(a, a.contracts.find(c => c.id === o.id)); if (q.rows.find(x => x.k === 'kit').ok !== true) bad('still missing after buying ' + k.kit, a, o); }
  // 5. late and cancelled: the same day as in endDay
  if (k.state !== 'cant') { const a = clone(s), c = a.contracts.find(x => x.id === o.id); a.contracts = [c]; c.t = 1e9; let n = 0; const Lt = C.LATE_MAX; while (a.contracts.includes(c) && n < 40) { a.offers = []; a.money = 1e9; C.endDay(a, D(a), null); n++; } count.late++; if (n !== Math.max(1, o.due - s.day + Lt)) bad(`cancelled after ${n} shifts`, s, o); }
  // 6. the shape: red exactly when endDay pays less
  if (o.fi) { const q = k.rows.find(x => x.k === 'fi'); if (q && !k.state.includes('cant') && k.css === s.css) { const a = clone(s); a.lastFI = undefined; const w = C.checklist(a, a.contracts.find(c => c.id === o.id)).rows.find(x => x.k === 'fi'); a.contracts = a.contracts.filter(c => c.id === o.id); const rep = C.endDay(a, D(a), null), d = rep.deliveries[0]; if (d && rep.fi) { count.fi++; if (!!d.bad === w.ok) bad(`shape says ${w.text}, endDay FI ${rep.fi}`, s, o); } } }
  // 7. a request is judged as the last in the book, as acceptOffer puts it
  { const a = clone(s); a.contracts = a.contracts.slice(0, 3); const of = { id: 99, cust: 'New', job: 'x', key: o.key, t: o.t, days: 4, price: 100, made: 0 }; a.offers = [of]; const q = C.checklist(a, of); C.acceptOffer(a, 99); const w = C.checklist(a, a.contracts[a.contracts.length - 1]); count.offers++; if (q.state !== w.state || q.shifts !== w.shifts || q.days !== w.days) bad(`request ${q.state} ${q.shifts}/${q.days}, accepted ${w.state} ${w.shifts}/${w.days}`, s, o); }
}
console.log('states', JSON.stringify(seen), 'checked', JSON.stringify(count));
if (Object.values(seen).some(v => v < N * 0.02) || Object.values(count).some(v => v < 20)) { fail++; console.log('FAIL the random companies do not cover every case'); }
console.log(fail ? fail + ' FAILED' : `ok   the checklist and endDay agree for ${N} random companies`); process.exit(fail ? 1 : 0);
