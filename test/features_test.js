// career features without physics: frame agreements, tenders, flakiness, rescue, away production, quarries, advice
// node test/features_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career, PRODUCTS } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const fakeD = (t, byMat) => ({ tonnes: t, kg: t * 1000, hist: Float64Array.from([0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0].map(v => v * t)), byMat: byMat || { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 1.2,
  crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: t * 1.05, dumps: 0, jamT: 0, oversizeIn: 0, runT: 1000, idleT: 0, leftT: 0 });

// --- frame agreement ---
{
  const s = Career.newGame('T'); s.seed = 3; s.tier = 1; s.up.sikt = true; s.prodAvg = 300; s.stats.days = 10;
  s.offers = [{ id: 99, cust: 'Reg', job: 'x', key: 'f032', t: 400, price: 140, days: 20, made: 0, frameOf: { tw: 100, weeks: 4 } }];
  ok(Career.acceptOffer(s, 99) === 'ok', 'frame offer accepted');
  ok(s.frames.length === 1 && s.contracts.length === 1 && s.contracts[0].frame === 99, 'week 1 is on the order list');
  let weeks = 0;
  for (let d = 0; d < 26; d++) { const rep = Career.endDay(s, fakeD(500), null); weeks = s.frames.length ? s.frames[0].done : weeks; if (rep.lines.some(l => l[0].startsWith('Bonus, frame'))) { ok(true, 'frame completed with bonus on day ' + rep.day); break; } }
  ok(!s.frames.length, 'frame finished and removed');
}
// --- tender ---
{
  const s = Career.newGame('T'); s.seed = 4; s.tier = 1; s.up.sikt = true; s.prodAvg = 300; s.rep = 80;
  let saw = false, decided = false;
  for (let d = 0; d < 12 && !decided; d++) {
    const rep = Career.endDay(s, fakeD(300), null);
    if (s.tender && !s.tender.bid) { saw = true; ok(Career.placeBid(s, 'low') === 'ok', 'bid placed on ' + s.tender.cust); }
    if (rep.events.some(e => /tender from|gave the tender/.test(e.text))) { decided = true; ok(true, 'tender decided: ' + rep.events.find(e => /tender from|gave the tender/.test(e.text)).text); }
  }
  ok(saw && decided, 'tender appeared and was decided');
}
// --- flakiness ---
{
  const s = Career.newGame('T'); s.tier = 2; s.up.sikt = true;
  const sch = { skifer: 100 }, gab = { gabbro: 100 };
  s.up.kjegle = false; const jaw = Career.flakiness(s, sch);
  s.up.kjegle = true; const cone = Career.flakiness(s, sch), coneG = Career.flakiness(s, gab);
  s.up.kjegle = false; s.up.hsi = true; const hsi = Career.flakiness(s, sch);
  console.log('     FI jaw/schist', jaw, 'cone/schist', cone, 'cone/gabbro', coneG, 'hsi/schist', hsi);
  ok(jaw > cone && cone > hsi && cone > coneG, 'FI order: jaw > cone > impactor; schist flakier than gabbro');
}
// --- rescue ---
{
  const s = Career.newGame('T'); s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.up.breaker = 1; s.up.magnet = true; s.money = -350000; s.over = true; s.loan = 200000;
  const R = Career.rescueTerms(s);
  console.log('     sold', R.sold.map(x => x.u.id + ' ' + x.v).join(', '), 'loan+', R.loan, 'share', R.share);
  const r = Career.rescue(s);
  ok(!s.over && s.money >= 0 && s.investor && s.investor.share === 0.2, 'rescue: company runs again with an investor');
  ok(!(s.up.sikt === false && s.up.kjegle), 'never keeps a cone without its screen');
  const rep = Career.endDay(s, fakeD(800), null);
  ok(rep.costs.some(c => c[0].startsWith("Investor's share")), 'investor share charged');
}
// --- away production ---
{
  const s = Career.newGame('T'); s.prodAvg = 400; s.hist = [{ day: 1, t: 400 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0];
  const a = Career.awayProduction(s, 30), b = Career.awayProduction(s, 0.5);
  ok(a && a.hours === 14 && a.t > 0 && !b, 'away: capped at 14 h, nothing under 1 h (' + (a && a.t) + ' t)');
  s.up.lines = 2; ok(Career.awayProduction(s, 8).t > a.t * 0.5, 'extra lines produce more while away');
}
// --- quarries ---
{
  const s = Career.newGame('T'); s.tier = 3; s.up.sikt = s.up.kjegle = true; s.money = 2e6 * Career.ek(s); s.stats.totalT = Career.grandT(s) + 50000; s.grand = { state: 'done' };
  const mv = Career.quarryMoves(s); ok(mv.length === 3, 'three quarries offered after the grand project');
  ok(Career.moveQuarry(s, 1) === 'ok' && s.quarry === 1 && s.grand === null, 'moved to ' + Career.QUARRIES[1].name);
  const d = Career.deposit(s); ok(d.granitt > 0 && !d.marmor, 'new deposit: ' + Career.depositName(s));
  ok(Career.spotPrice(s, 'f816', s.day) > PRODUCTS.f816.price, 'harder rock pays more');
  s.stats.totalT += Career.grandT(s, true) + 10000; Career.endDay(s, fakeD(800), null);
  ok(s.grand && s.grand.state === 'offered' && s.offers.some(o => o.grand && o.cust === Career.QUARRIES[1].grand.cust), 'new grand project at the new quarry');
}
// --- advice ---
{
  const s = Career.newGame('T'); s.prodAvg = 300; const D = fakeD(200); D.trips = 3;
  const rep = Career.endDay(s, D, null); const a = Career.advice(s, rep, D);
  ok(/overload relay tripped 3/.test(a), 'advice: ' + a);
  const D2 = fakeD(200); D2.idleT = 600; const rep2 = Career.endDay(s, D2, null);
  ok(/ran empty/.test(Career.advice(s, rep2, D2)), 'advice idle: ' + Career.advice(s, rep2, D2));
}
// --- loan fee ---
{ const s = Career.newGame('T'); const m = s.money; Career.takeLoan(s, 100000); ok(s.loan === 100000 && s.money === m + 98000, 'loan: 2% arrangement fee'); }
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
