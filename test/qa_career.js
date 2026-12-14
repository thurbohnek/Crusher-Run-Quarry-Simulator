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
  const s = Career.newGame('T'); s.seed = 9; s.tier = 3; s.up.sikt = true; s.up.kjegle = true; s.stats.totalT = Career.grandT(s) + 5000; s.stats.days = 180; s.money = 5e6; s.prodAvg = 2500;
  Career.endDay(s, D0, null);
  const g = s.offers.find(o => o.grand); ok(g && Career.acceptOffer(s, g.id) === 'ok' && s.grand.state === 'active', 'grand project accepted');
  s.money = -500000 * Career.ek(s); s.over = true; const R = Career.rescue(s);
  ok(R.sold.some(x => x.u.id === 'kjegle'), 'the rescue sold the cone crusher');
  ok(s.grand.state !== 'active' && !s.contracts.length, 'grand project not left active without lots (state ' + s.grand.state + ')');
  ok(!s.offers.some(o => !o.need && !Career.canMake(s).some(k => Career.fits(k, o.key))), 'no ordinary request left that the sold plant cannot make');
  s.up.kjegle = true; s.money = 5e6; let back = false;
  for (let i = 0; i < 14 && !back; i++) { s.money = 5e6; Career.endDay(s, D0, null); back = s.grand && s.grand.state === 'offered' && s.offers.some(o => o.grand); }
  ok(back, 'with a cone crusher again the grand project is offered again');
}
// --- rescue while the grand project is only offered, and the plant can no longer make it ---
{
  const s = Career.newGame('T'); s.seed = 11; s.tier = 3; s.up.sikt = true; s.up.kjegle = true; s.stats.totalT = Career.grandT(s) + 5000; s.money = 5e6; s.prodAvg = 2500;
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


// --- round 2: the order book holds four ordinary orders, a tender bid holds a place (a won tender showed 5/4) ---
{
  const mk = (s, n) => { s.contracts = []; for (let i = 0; i < n; i++) s.contracts.push({ id: 900 + i, cust: 'C' + i, job: 'j', key: 'f032', t: 100, price: 140, days: 5, due: s.day + 5, made: 0 }); };
  const tender = (s) => { s.tender = { id: s.day * 1000 + 313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 1000, base: 170, days: 10, closes: s.day, bid: null }; };
  const s = Career.newGame('T'); s.seed = 4; s.tier = 1; s.up.sikt = true; s.prodAvg = 300; s.rep = 100;
  mk(s, 4); tender(s);
  ok(Career.bookFull(s) && Career.placeBid(s, 'mid') === 'full' && s.tender.bid === null, 'no bid with four orders open');
  mk(s, 3); ok(Career.placeBid(s, 'low') === 'ok' && Career.bookHeld(s) === 1 && Career.bookFull(s), 'a bid with three orders holds the fourth place');
  ok(Career.placeBid(s, 'mid') === 'ok' && s.tender.bid === 'mid', 'changing the bid keeps its place');
  s.offers = [{ id: 77, cust: 'X', job: 'j', key: 'f032', t: 100, price: 140, days: 4, made: 0 }];
  ok(Career.acceptOffer(s, 77) === 'full' && s.contracts.length === 3, 'no fourth order while the bid holds the place');
  ok(Career.placeBid(s, null) === 'ok' && !s.tender.bid && Career.acceptOffer(s, 77) === 'ok', 'withdrawing the bid frees the place');
  // a won tender never makes 5/4: bid with three orders, then the tender is decided
  let wins = 0, over = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const t = Career.newGame('T'); t.seed = seed; t.tier = 1; t.up.sikt = true; t.prodAvg = 300; t.rep = 100; t.day = 6;
    mk(t, 3); t.contracts.forEach(c => { c.due = t.day + 20; }); tender(t); Career.placeBid(t, 'low');
    const rep = Career.endDay(t, fakeD(0), null);
    if (t.contracts.some(c => c.tender)) wins++;
    if (Career.bookUsed(t) > 4) over++;
    void rep;
  }
  ok(wins > 10 && over === 0, `won tenders fit the order book (${wins} wins, ${over} over 4)`);
  // a save from before the rule: bid in with four orders open: the tender is not added, and the report says why
  {
    let seen = false;
    for (let seed = 1; seed <= 20 && !seen; seed++) {
      const t = Career.newGame('T'); t.seed = seed; t.tier = 1; t.up.sikt = true; t.prodAvg = 300; t.rep = 100; t.day = 6;
      mk(t, 4); t.contracts.forEach(c => { c.due = t.day + 20; }); tender(t); t.tender.bid = 'low';
      const rep = Career.endDay(t, fakeD(0), null);
      if (Career.bookUsed(t) > 4) { ok(false, 'old save: tender pushed the book over 4'); break; }
      seen = rep.events.some(e => /order book was full/.test(e.text));
    }
    ok(seen, 'old save with a bid and a full book: the tender is not added, the report says the book was full');
  }
}
// --- round 2: moving quarry lists what it ends (frame agreements, tender); an open frame week still blocks ---
{
  const s = Career.newGame('T'); s.money = 5e6; s.grand = { state: 'done' };
  s.frames = [{ id: 5, cust: 'Reg A', key: 'f032', tw: 100, price: 140, weeks: 4, left: 2, done: 2, week: 2, next: s.day + 3 }];
  s.tender = { id: 1, cust: 'County Highways', job: 'x', key: 'f032', t: 1000, base: 170, days: 10, closes: s.day, bid: 'low' };
  const L1 = Career.moveLosses(s);
  ok(L1.frames.length === 1 && L1.frames[0].left === 2 && L1.frames[0].cust === 'Reg A' && L1.tender && L1.tender.bid, 'moveLosses lists the frame agreement (2 weeks left) and the tender bid');
  s.contracts = [{ id: 8, cust: 'Reg A', job: 'Frame agreement, week 3 of 4', key: 'f032', t: 100, price: 140, days: 5, due: s.day + 4, made: 0, frame: 5 }];
  ok(Career.moveQuarry(s, 1) === 'orders' && s.frames.length === 1, 'an open frame week blocks the move');
  s.contracts = []; ok(Career.moveQuarry(s, 1) === 'ok' && !s.frames.length && !s.tender, 'without open orders the move goes ahead');
}
// --- round 2: milestone grants are report lines: Result + old balance = In the account ---
{
  const s = Career.newGame('T'); s.seed = 2; Career.genOffers(s);
  const m0 = s.money, rep = Career.endDay(s, fakeD(80), null), got = Career.goalsAfterShift(s, rep);
  const line = rep.lines.find(l => /grant/i.test(l[0]));
  ok(got.some(g => g.id === 'shift1') && line && line[1] === 15000, 'first shift: the start-up grant is a report line');
  ok(Math.abs(m0 + rep.netDay - s.money) < 1 && rep.money === s.money, 'Result + old balance = In the account with the grant');
  const sum = rep.deliveries.reduce((a, x) => a + x.kr, 0) + rep.sales.reduce((a, x) => a + x.t * x.price, 0) + rep.lines.reduce((a, l) => a + l[1], 0) + rep.costs.reduce((a, c) => a + c[1], 0);
  ok(Math.abs(sum - rep.netDay) < 1, 'report lines add up to the result');
  ok(s.hist[s.hist.length - 1].money === Math.round(s.money), 'the day in the history has the balance after the grant');
}
// --- round 2: deadlines: an order taken today with N days has N+1 shifts, today included; it is late after that ---
{
  for (const N of [2, 4, 6]) {
    const s = Career.newGame('T'); s.seed = 3; s.day = 10; s.offers = [{ id: 5, cust: 'C', job: 'j', key: 'k090', t: 100, price: 140, days: N, made: 0 }];
    Career.acceptOffer(s, 5); const c = s.contracts[0];
    let pen = 0; for (let i = 0; i < N; i++) { const rep = Career.endDay(s, fakeD(0), null); pen += rep.costs.filter(x => /penalty/.test(x[0])).length; }
    s.stock = { k090: 100 }; const rep = Career.endDay(s, fakeD(0), null);
    ok(pen === 0 && c.due === 10 + N && rep.events.some(e => /is delivered/.test(e.text)) && !rep.costs.some(x => /penalty/.test(x[0])), `days ${N}: delivered on shift ${N + 1} (day ${c.due}) is on time`);
    const s2 = Career.newGame('T'); s2.seed = 3; s2.day = 10; s2.offers = [{ id: 5, cust: 'C', job: 'j', key: 'k090', t: 100, price: 140, days: N, made: 0 }];
    Career.acceptOffer(s2, 5); let last = null; for (let i = 0; i <= N; i++) last = Career.endDay(s2, fakeD(0), null);
    ok(last.costs.some(x => /penalty/.test(x[0])), `days ${N}: not delivered after shift ${N + 1}: the penalty starts`);
  }
}
// --- round 2: repayments and the rescue in whole dollars ---
{
  const s = Career.newGame('T'); s.loan = 200000; s.money = 50000.73;
  ok(Career.repayable(s) === 50000 && Career.repayable(s, 100000) === 50000, 'repayable: only the whole dollars in the account');
  Career.repay(s, 100000); ok(s.loan === 150000 && Math.abs(s.money - 0.73) < 1e-9, 'repay takes what the account holds');
  s.money = -10; ok(Career.repayable(s) === 0 && Career.repay(s, 1e9) === 'no', 'nothing to repay from an overdraft');
  s.money = 1e6; ok(Career.repayable(s) === 150000, 'repay all = the loan');
  const r = Career.newGame('T'); r.money = -123456.78; r.loan = 10000; r.over = true; r.up.vfd = true; Career.rescue(r);
  ok(Number.isInteger(r.loan) && Number.isInteger(r.money), `rescue leaves whole dollars (loan ${r.loan}, money ${r.money})`);
  const t = Career.newGame('T'); t.loan = 1000.5; Career.takeLoan(t, 33333.7); ok(Number.isInteger(t.loan - 0.5), 'takeLoan lends whole dollars');
}
// --- round 2: the grand project names come from the quarry data ---
{
  const G = Career.GOALS.find(g => g.id === 'grand');
  ok(G.name === Career.QUARRIES[0].grand.name && G.how.includes(Career.QUARRIES[0].grand.cust), 'grand milestone named from the first quarry: ' + G.name);
  ok(Career.QUARRIES.every(q => q.grand.name && q.grand.opens && q.grand.what), 'every quarry has a grand project name and finale line');
  ok(Career.QUARRIES.slice(1).every(q => !/motorway/i.test(q.grand.name + q.grand.opens + q.grand.what + q.grand.job + q.grand.done)), 'no motorway words in the other quarries');
}

// --- long careers with random / greedy / reckless / rich strategies: invariants every day ---
{
  const { UPGRADES, TIERS, makeRng } = L; const bad = {};
  const note = (k, m) => { if (!bad[k]) bad[k] = m; };
  const walk = (o, path, out) => { if (typeof o === 'number') { if (!isFinite(o)) out.push(path); return; } if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k, out); };
  let quarries = 0, rescues = 0, grands = 0;
  for (const strat of ['random', 'greedy', 'stupid', 'maxloan', 'nodeliver', 'rich']) for (let seed = 1; seed <= 4; seed++) {
    const r = makeRng(seed * 7 + strat.length), s = Career.newGame('F'); s.seed = seed; Career.genOffers(s);
    for (let d = 0; d < (strat === 'rich' ? 700 : 300); d++) {
      if (s.over) { Career.rescue(s); rescues++; if (s.over || s.money < 0) note('rescue', s.money); }
      Career.grease(s);
      if (strat === 'rich') { s.econ = 1; s.money = Math.max(s.money, 8e6); for (const id of ['sikt', 'kjegle', 'vsi', 'line', 'line', 'loader2', 'truck2']) Career.buyUpgrade(s, id); while (Career.buyTier(s) === 'ok'); for (const o of s.offers.filter(o => o.grand)) Career.acceptOffer(s, o.id); }
      if (strat === 'maxloan' || (strat === 'stupid' && r() < 0.3)) Career.takeLoan(s, 1e9);
      for (const o of s.offers.slice()) if (r() < (strat === 'stupid' ? 0.9 : 0.5)) Career.acceptOffer(s, o.id);
      if (s.tender && !s.tender.bid && r() < 0.7) Career.placeBid(s, ['low', 'mid', 'high'][Math.floor(r() * 3)]);
      for (let i = 0; i < 3; i++) if (strat !== 'random' || r() < 0.3) Career.buyUpgrade(s, UPGRADES[Math.floor(r() * UPGRADES.length)].id);
      if ((strat === 'greedy' || strat === 'stupid') && r() < 0.2) Career.buyTier(s);
      if (Career.plateLife(s) < 0.2) Career.newPlates(s, r() < 0.3);
      if (r() < 0.05 && s.contracts.length) Career.cancelContract(s, s.contracts[Math.floor(r() * s.contracts.length)].id);
      const mv = Career.quarryMoves(s);
      if (mv.length && strat === 'rich') { while (s.contracts.length) Career.cancelContract(s, s.contracts[0].id); if (Career.moveQuarry(s, mv[Math.floor(r() * mv.length)].i) === 'ok') quarries++; }
      if (r() < 0.1) { const a = Career.awayProduction(s, r() * 20); if (a) Career.addStock(s, a.prod, r() < 0.5 ? 2 : 1); }
      if (r() < 0.3) { const T = TIERS[s.tier]; s.css = T.css[0] + Math.round(r() * (T.css[1] - T.css[0]) / 5) * 5; }
      const cap = [120, 380, 1100, 2200][s.tier] * (1 + s.up.loader * 0.3);
      const D = fakeD(strat === 'nodeliver' ? 0 : strat === 'rich' ? cap * (1.5 + r()) : cap * r() * 1.3);
      const m0 = s.money, rep = Career.endDay(s, D, null); Career.goalsAfterShift(s, rep);   // as game.js closeDay: grants are on the report
      const sum = rep.deliveries.reduce((a, x) => a + x.kr, 0) + rep.sales.reduce((a, x) => a + x.t * x.price, 0) + rep.lines.reduce((a, l) => a + l[1], 0) + rep.costs.reduce((a, c) => a + c[1], 0);
      if (Math.abs(sum - rep.netDay) > 1 || Math.abs(s.money - m0 - rep.netDay) > 1) note('report lines / money change != result', strat + ' day ' + rep.day);
      const nf = []; walk(s, 's', nf); walk(rep, 'rep', nf); if (nf.length) note('non-finite numbers', nf.slice(0, 3).join(','));
      if (Object.values(s.stock).some(v => v < -1e-6)) note('negative stock', JSON.stringify(s.stock));
      if (!uniq(s.contracts.map(c => c.id)) || !uniq(s.offers.map(o => o.id))) note('duplicate ids', strat + ' day ' + s.day);
      if ((s.frames || []).length > 2) note('more than two frames', '');
      if ((s.frames || []).some(f => f.left <= 0 && !s.contracts.some(c => c.frame === f.id))) note('frame that can never finish', '');
      if (s.rep < 0 || s.rep > 100 || s.loan < 0) note('rep/loan range', s.rep + ' ' + s.loan);
      if (Math.abs(rep.money - s.money) > 1e-6) note('report balance != account', strat + ' day ' + rep.day);
      if (!Number.isInteger(s.loan)) note('loan not in whole dollars', s.loan);
      if (Career.bookUsed(s) > 4) note('order book over 4', strat + ' day ' + rep.day);
      if (s.contracts.some(c => !(c.t > 0) || !(c.price > 0) || c.made > c.t + 1)) note('bad contract', '');
      if (s.grand && s.grand.state === 'active' && !s.contracts.some(c => c.grand)) note('grand active without lots', '');
      if (s.grand && s.grand.state === 'offered' && !s.offers.some(o => o.grand)) note('grand offered without offers', '');
      if (Math.abs(s.money) > 1e10) note('absurd money', s.money);
      Career.checkGoals(s, null);
    }
    if (strat === 'rich' && s.goals.done.grand) grands++;
  }
  for (const k in bad) ok(false, 'career invariant: ' + k + ' (' + bad[k] + ')');
  ok(!Object.keys(bad).length, `long careers keep all invariants (rescues ${rescues}, quarry moves ${quarries}, grand finales ${grands}/4)`);
  ok(quarries >= 8 && grands === 4, 'rich careers finish the grand projects and move through the quarries');
}

console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
