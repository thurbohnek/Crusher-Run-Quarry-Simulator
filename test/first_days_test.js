// The first two shifts: an ordinary beginner ends them with a small profit; nothing changes from day 3 on. node test/first_days_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career: C } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
// a real first shift's grading and rock (PE-400×600, CSS 70), scaled to the tonnes
const H = [47, 12, 20, 81, 85, 32, 9, 4, 0, 0, 0, 0].map(v => v / 290), M = { jord: 0.22, marmor: 0.48, gneis: 0.12, skifer: 0.18 };
const D = (t) => ({ tonnes: t, hist: Float64Array.from(H.map(v => v * t)), byMat: Object.fromEntries(Object.entries(M).map(([k, v]) => [k, v * t])), kWh: t * 0.25, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t, jamT: 0, scrap: 0, runT: 100 });
const fresh = (seed) => { const s = C.newGame('F'); s.seed = seed; C.genOffers(s); return s; }, net = (r) => r.netDay - (r.grants || 0);
let low = 1e9, high = -1e9;
for (let seed = 1; seed <= 40; seed++) for (const t of [120, 200, 300, 400, 500]) { const s = fresh(seed * 7), a = net(C.endDay(s, D(t), null)); low = Math.min(low, a); high = Math.max(high, a); if (t <= 300) { const b = net(C.endDay(s, D(t), null)); low = Math.min(low, b); high = Math.max(high, b); } }
ok(low > 0 && high < 45000, `120–500 t on day 1 (and up to 300 t on day 2, no other order taken) pays: ${Math.round(low)} to ${Math.round(high)}`);
{ const s = fresh(5); ok(s.contracts.length === 1 && s.contracts[0].opening && C.bookUsed(s) === 0, 'day 1 starts with the opening order, on top of the order book'); C.genOffers(s); ok(s.contracts.length === 1, 'only once');
  ok(!C.GOALS.find(g => g.id === 'order1').check(s, null, {}), 'it does not tick off "Accept an order"');
  const rep0 = s.rep; C.endDay(s, D(200), null); ok(s.contracts.length === 1 && s.contracts[0].due === 4, 'day 2: the second one'); ok(s.stats.ordersDone === 0 && s.rep === rep0, 'no reputation and no count for it');
  C.endDay(s, D(200), null); ok(!s.contracts.length, 'day 3: none'); }
{ const s = C.newGame('Old'); s.day = 3; C.genOffers(s); const z = C.newGame('Old2'); z.day = 60; C.genOffers(z); ok(!s.contracts.length && !z.contracts.length, 'a save on day 3 or later never gets one'); }
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
