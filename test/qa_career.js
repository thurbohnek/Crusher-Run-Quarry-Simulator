// QA regressions for the career & economy flow (no physics): node test/qa_career.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career, PRODUCTS } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const fakeD = (t) => ({ tonnes: t, kg: t * 1000, hist: Float64Array.from([0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0].map(v => v * t)), byMat: { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 1.2,
  crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: t * 1.05, dumps: 0, jamT: 0, oversizeIn: 0, runT: 1000, idleT: 0, leftT: 0 });
const uniq = (a) => new Set(a).size === a.length;

// --- contract ids are unique: two frame agreements started the same day used to get the same weekly id ---
{
  let dups = 0, checked = 0;
  for (let fid = 1; fid <= 14; fid++) {
    const s = Career.newGame('T'); s.seed = 5; s.stats.days = 10; s.prodAvg = 300;
    // frame A signed a week earlier (week 2 comes today), frame B signed today (week 1): ids day*100+71+week+(id%7)
    s.frames = [{ id: fid, cust: 'A', key: 'k090', tw: 100, price: 130, weeks: 4, left: 3, done: 1, week: 1, next: s.day }];
    s.offers = [{ id: fid + 1, cust: 'B', job: 'x', key: 'k090', t: 400, price: 130, days: 20, made: 0, frameOf: { tw: 100, weeks: 4 } }];
    Career.acceptOffer(s, fid + 1);
    s.offers = [];
    // acceptOffer ticks all frames: A gets week 2, B week 1
    const ids = s.contracts.map(c => c.id); checked++; if (!uniq(ids)) dups++;
  }
  ok(dups === 0, `frame week contracts get unique ids (${checked} cases, ${dups} duplicates)`);
}

// --- rescue during the grand project: the lots are lost, the project must come back (was stuck 'active' for ever) ---
{
  const D0 = fakeD(0);
  const s = Career.newGame('T'); s.seed = 9; s.tier = 3; s.up.sikt = true; s.up.kjegle = true; s.stats.totalT = 205000; s.stats.days = 180; s.money = 5e6; s.prodAvg = 2500;
  Career.endDay(s, D0, null);
  const g = s.offers.find(o => o.grand); ok(g && Career.acceptOffer(s, g.id) === 'ok' && s.grand.state === 'active', 'grand project accepted');
  s.money = -500000; s.over = true; const R = Career.rescue(s);
  ok(R.sold.some(x => x.u.id === 'kjegle'), 'the rescue sold the cone crusher');
  ok(s.grand.state !== 'active' && !s.contracts.length, 'grand project not left active without lots (state ' + s.grand.state + ')');
  ok(!s.offers.some(o => !o.need && !Career.canMake(s).some(k => Career.fits(k, o.key))), 'no ordinary request left that the sold plant cannot make');
  s.up.kjegle = true; s.money = 5e6; let back = false;
  for (let i = 0; i < 14 && !back; i++) { s.money = 5e6; Career.endDay(s, D0, null); back = s.grand && s.grand.state === 'offered' && s.offers.some(o => o.grand); }
  ok(back, 'with a cone crusher again the grand project is offered again');
}
// --- rescue while the grand project is only offered, and the plant can no longer make it ---
{
  const s = Career.newGame('T'); s.seed = 11; s.tier = 3; s.up.sikt = true; s.up.kjegle = true; s.stats.totalT = 205000; s.money = 5e6; s.prodAvg = 2500;
  Career.endDay(s, fakeD(0), null);
  ok(s.grand && s.grand.state === 'offered', 'grand offered');
  s.money = -1500000; s.over = true; Career.rescue(s);
  const can = Career.canMake(s), gOffers = s.offers.filter(o => o.grand);
  ok(gOffers.every(o => can.includes(o.key)) && (gOffers.length ? s.grand.state === 'offered' : s.grand.state === 'declined'), 'grand offers either still makeable or withdrawn (declined, comes back) · ' + s.grand.state);
}
// --- investor share ends on time even on a day without income ---
{
  const s = Career.newGame('T'); s.investor = { share: 0.2, until: s.day - 1 };
  Career.endDay(s, fakeD(0), null);
  ok(!s.investor, 'investor gone after the last day although nothing was sold');
}

// --- tender: created for Monday, 'bids close after today's shift': decided by the very next endDay ---
{
  const s = Career.newGame('T'); s.seed = 4; s.tier = 1; s.up.sikt = true; s.prodAvg = 300; s.rep = 80;
  let created = null, decidedAfter = null;
  for (let d = 0; d < 12 && decidedAfter === null; d++) {
    const rep = Career.endDay(s, fakeD(300), null);
    if (created !== null && rep.events.some(e => /tender from|gave the tender/.test(e.text))) decidedAfter = d - created;
    if (created === null && s.tender) { created = d; ok(Career.dateOf(s.day).getUTCDay() === 1, 'tender opens on a Monday'); Career.placeBid(s, 'mid'); }
  }
  ok(decidedAfter === 1, 'tender decided after the first shift with the bid in (after ' + decidedAfter + ' shifts)');
  ok(!s.tender || s.tender.bid === null, 'no stale tender left');
}

// --- a frame agreement whose weekly delivery was cancelled must not hold a frame slot for ever ---
{
  const s = Career.newGame('T'); s.seed = 3; s.tier = 1; s.up.sikt = true; s.prodAvg = 300; s.stats.days = 10;
  s.offers = [{ id: 99, cust: 'Reg', job: 'x', key: 'f032', t: 400, price: 140, days: 20, made: 0, frameOf: { tw: 100, weeks: 4 } }];
  Career.acceptOffer(s, 99);
  for (let d = 0; d < 30; d++) {
    const wk = s.contracts.find(c => c.frame === 99);
    if (wk && /week 2 of/.test(wk.job)) Career.cancelContract(s, wk.id);   // the player cancels week 2
    Career.endDay(s, fakeD(500), null);
  }
  ok(!(s.frames || []).some(f => f.id === 99), 'frame agreement with a cancelled week is gone once all weeks are issued (frames: ' + JSON.stringify((s.frames || []).map(f => f.done + '/' + f.weeks + ' left ' + f.left)) + ')');
}

console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
