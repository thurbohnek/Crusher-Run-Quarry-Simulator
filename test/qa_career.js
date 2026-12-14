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
      if (strat === 'rich') { s.money = Math.max(s.money, 8e6); for (const id of ['sikt', 'kjegle', 'vsi', 'line', 'line', 'loader2', 'truck2']) Career.buyUpgrade(s, id); while (Career.buyTier(s) === 'ok'); for (const o of s.offers.filter(o => o.grand)) Career.acceptOffer(s, o.id); }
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
      const m0 = s.money, rep = Career.endDay(s, D, null);
      const sum = rep.deliveries.reduce((a, x) => a + x.kr, 0) + rep.sales.reduce((a, x) => a + x.t * x.price, 0) + rep.lines.reduce((a, l) => a + l[1], 0) + rep.costs.reduce((a, c) => a + c[1], 0);
      if (Math.abs(sum - rep.netDay) > 1 || Math.abs(s.money - m0 - rep.netDay) > 1) note('report lines / money change != result', strat + ' day ' + rep.day);
      const nf = []; walk(s, 's', nf); walk(rep, 'rep', nf); if (nf.length) note('non-finite numbers', nf.slice(0, 3).join(','));
      if (Object.values(s.stock).some(v => v < -1e-6)) note('negative stock', JSON.stringify(s.stock));
      if (!uniq(s.contracts.map(c => c.id)) || !uniq(s.offers.map(o => o.id))) note('duplicate ids', strat + ' day ' + s.day);
      if ((s.frames || []).length > 2) note('more than two frames', '');
      if ((s.frames || []).some(f => f.left <= 0 && !s.contracts.some(c => c.frame === f.id))) note('frame that can never finish', '');
      if (s.rep < 0 || s.rep > 100 || s.loan < 0) note('rep/loan range', s.rep + ' ' + s.loan);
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
