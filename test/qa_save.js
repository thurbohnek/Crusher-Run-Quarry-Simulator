// Save/load QA without a browser: old save formats, corrupt data, the away-production clock and the shift checkpoint.
// node test/qa_save.js   (prints ok/FAIL, exits 1 on failure)
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// a localStorage for the module's context (its global object)
const G = Career.load.constructor('return this')();
let mem = {}, broken = null;
G.localStorage = {
  getItem: (k) => { if (broken === 'all') throw new Error('SecurityError'); return k in mem ? mem[k] : null; },
  setItem: (k, v) => { if (broken) throw new Error('QuotaExceededError'); mem[k] = String(v); },
  removeItem: (k) => { if (broken === 'all') throw new Error('SecurityError'); delete mem[k]; }
};
const bad = (s) => { const out = []; const walk = (o, pre) => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !isFinite(v)) out.push(pre + k); else if (v && typeof v === 'object') walk(v, pre + k + '.'); } }; walk(s, ''); return out; };
const D = () => ({ tonnes: 120, kg: 0, hist: Float64Array.from([6, 6, 12, 12, 24, 24, 24, 12, 0, 0, 0, 0]), byMat: { marmor: 70, skifer: 50 }, kWh: 400, crushes: 900, blows: 20, spalls: 2, splits: 1, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: 126, dumps: 14, jamT: 3, oversizeIn: 0, leftT: 4 });

// ---------- old saves ----------
const first = { v: 5, company: 'Old Timer Ltd', day: 14, money: 251234, loan: 50000, rep: 47, seed: 31337, tier: 0, css: 70, plates0: 0.34, wearM: null, wearF: null,
  up: { breaker: 1, vfd: true, loader: 0, lines: 0 }, spareToggle: 1, bearing: 0.9, vbelt: 0.7, lastGrease: 13,
  stock: { k090: 40.5 }, contracts: [{ id: 131234, cust: 'County Highways', job: 'road widening', key: 'k090', t: 300, price: 160, days: 4, due: 16, need: false, made: 120 }],
  offers: [{ id: 141, cust: 'Valley Council', job: 'footpath', key: 'k063', t: 200, price: 150, days: 3, need: false, made: 0 }], offersDay: 14,
  stats: { totalT: 1800, totalKr: 300000, bestDay: 170, days: 13, crushes: 9000, blows: 200, ordersDone: 2 }, goals: { done: { tip1: 1, shift1: 1 }, flags: {} },
  hist: [{ day: 13, t: 160, net: 12000, money: 251234 }], prodAvg: 150, tut: { coachOffice: 1 } };
for (const v of [1, 2, 3, 4, 5]) {
  mem = { rc_save_v5: JSON.stringify(Object.assign({}, first, { v })) };
  const s = Career.load();
  ok(s && s.money === 251234 && s.day === 14 && s.loan === 50000 && s.contracts.length === 1 && s.stock.k090 === 40.5, `v${v} save loads with money, day, loan, orders and stock`);
  ok(s.up.lines === 0 && s.up.sikt === false && s.stats.upgrades === 0 && s.stats.ordersDone === 2 && s.goals.flags && s.tut.coachOffice === 1, `v${v}: missing upgrade/stat fields filled in, existing kept`);
  Career.genOffers(s); const rep = Career.endDay(s, D(), null);
  ok(s.day === 15 && !bad(s).length && !bad(rep).length && typeof rep.netDay === 'number', `v${v}: a day can be settled on it, no NaN ${bad(s).concat(bad(rep)).join(',')}`);
  Career.store(s); const back = Career.load();
  ok(back.day === 15 && Math.round(back.money) === Math.round(s.money), `v${v}: stored and loaded again`);
}
// a save with only a version and a company (fields from the first release missing too)
mem = { rc_save_v5: JSON.stringify({ v: 1, company: 'Bare Ltd' }) };
{ const s = Career.load(); const rep = Career.endDay(s, D(), null); ok(s && s.money > 0 && !bad(s).length && rep.day === 1, 'bare v1 save: defaults fill in, a day settles without NaN'); }
// newer or unknown versions and junk are not loaded (the game offers New company), and do not throw
for (const [name, raw] of [['v6', JSON.stringify(Object.assign({}, first, { v: 6 }))], ['no v', JSON.stringify({ company: 'x' })], ['truncated', '{"v":5,"money":1'], ['junk', 'abc'], ['array', '[1,2]'], ['string', '"x"']]) {
  mem = { rc_save_v5: raw }; let s, err = null; try { s = Career.load(); } catch (e) { err = e; }
  ok(!err && s === null, `${name}: not loaded, no exception`);
}
// storage that throws (private mode, quota): load gives null, store/wipe/checkpoint don't throw
broken = 'all'; { let err = null; try { ok(Career.load() === null, 'storage unavailable: load returns null'); Career.store(Career.newGame('x')); Career.wipe(); Career.storeShift(Career.newGame('x'), { t: 0.2, D: D() }); Career.loadShift(Career.newGame('x')); Career.clearShift(); } catch (e) { err = e; } ok(!err, 'storage unavailable: store, wipe and the checkpoint never throw ' + (err || '')); }
broken = 'quota'; { let err = null; mem = {}; try { Career.store(Career.newGame('x')); } catch (e) { err = e; } ok(!err && !mem.rc_save_v5, 'quota exceeded: store fails quietly'); }
broken = null;

// ---------- the away-production clock (lastSeen) ----------
{
  const H = 3.6e6, now = Date.UTC(2027, 5, 1, 12);
  ok(Career.seenNow(undefined, now) === now && Career.seenNow(now - 5 * H, now) === now, 'seenNow: moves forward to now');
  ok(Career.seenNow(now + 14 * H, now) === now + 14 * H, 'seenNow: a stamp ahead of the clock (clock turned back) is kept, so the paid hours are not paid again');
  ok(Career.seenNow(now + 30 * 24 * H, now) === now, 'seenNow: a stamp weeks ahead (clock was simply wrong) is reset');
  // the whole exploit: clock forward 14 h, claim, back, forward again -> no second claim
  const s = Career.newGame('Clock Ltd'); s.hist = [{ day: 1, t: 100, net: 1, money: 1 }]; s.lastHist = [0.1, 0.1, 0.1, 0.1, 0.2, 0.2, 0.2, 0, 0, 0, 0, 0]; s.prodAvg = 150;
  const realNow = Date.now; let t = now;
  G.Date.now = () => t;
  try {
    s.lastSeen = now; t = now + 14 * H;
    const a1 = Career.awayProduction(s, (t - s.lastSeen) / H); Career.store(s);
    t = now + 0.1 * H; Career.store(s);                                  // clock back to the real time
    t = now + 14 * H; const a2 = Career.awayProduction(s, (t - s.lastSeen) / H);
    ok(a1 && a1.t > 0 && !a2, `clock forward, back and forward again: paid once (${a1 && a1.t} t), not twice`);
    // clock turned back 5 h, then right again: the 5 h that never passed are not paid
    s.lastSeen = now; t = now - 5 * H; Career.store(s); t = now + 0.05 * H;
    ok(!Career.awayProduction(s, (t - s.lastSeen) / H), 'clock turned back and right again: no away pay for time that never passed');
    ok(Career.awayProduction(s, NaN) === null && Career.awayProduction(s, (t - 'x') / H) === null, 'a lastSeen that is not a time (NaN hours): no away pay, no NaN stock');
    // a bankrupt company's stamp is not touched
    s.over = true; s.lastSeen = 5; Career.store(s); ok(s.lastSeen === 5, 'bankrupt: lastSeen untouched'); s.over = false;
  } finally { G.Date.now = realNow; }
}

// ---------- the shift checkpoint ----------
{
  mem = {}; const s = Career.newGame('Cp Ltd'); s.day = 7; s.seed = 99;
  Career.storeShift(s, { t: 0.4, carry0: 12, D: Object.assign(D(), { hist: Array.from(D().hist) }) });   // game.js checkpoint() stores hist as an array
  const cp = Career.loadShift(s);
  ok(cp && cp.D.tonnes === 120 && cp.D.hist.length === 12 && cp.D.hist[4] === 24 && cp.carry0 === 12, 'checkpoint round trip (hist back as an array of 12, carry kept)');
  const s2 = JSON.parse(JSON.stringify(s)); const rep = Career.endDay(s2, cp.D, null);
  ok(!bad(s2).length && s2.day === 8, 'a day settles from a checkpoint without NaN');
  ok(Career.loadShift(Object.assign({}, s, { day: 8 })) === null && mem.rc_shift === undefined, 'a checkpoint of another day is dropped');
  Career.storeShift(s, { t: 0.4, D: D() }); ok(Career.loadShift(Object.assign({}, s, { seed: 1 })) === null, 'a checkpoint of another company is dropped');
  Career.storeShift(s, { t: 0.4, D: D() }); ok(Career.loadShift(Object.assign({}, s, { over: true })) === null, 'no checkpoint for a bankrupt company');
  mem.rc_shift = '{"v":1,"day":7'; ok(Career.loadShift(s) === null && !('rc_shift' in mem), 'a corrupt checkpoint is ignored and deleted');
  for (const raw of ['5', 'null', '"x"', '[1]', JSON.stringify({ v: 1, day: 7, seed: 99, D: { tonnes: 3, hist: 'abc' } })]) { mem.rc_shift = raw; ok(Career.loadShift(s) === null && !('rc_shift' in mem), `an unreadable checkpoint (${raw.slice(0, 30)}) is deleted`); }
  mem.rc_shift = JSON.stringify({ v: 1, day: 7, seed: 99, t: 0.3, D: { tonnes: 'x' } }); ok(Career.loadShift(s) === null, 'a checkpoint without a tally is ignored');
  Career.storeShift(s, { t: 0.4, D: D() }); Career.wipe(); ok(!mem.rc_shift && !mem.rc_save_v5, 'wipe removes the save and the checkpoint');
}

// ---------- round 2: backups, write failures ----------
{
  const K = 'rc_save_v5', BAK = K + '.bak', PREV = K + '.prev';
  const good = (day, seed) => JSON.stringify(Object.assign({}, first, { day, seed: seed || 31337 }));
  // an unreadable save is kept in BAK before anything can overwrite it; the first one kept is never pushed out
  for (const [name, raw] of [['v6', good(14).replace('"v":5', '"v":6')], ['truncated', '{"v":5,"money":1'], ['day as text', JSON.stringify(Object.assign({}, first, { day: 'x' }))],
    ['orders not a list', JSON.stringify(Object.assign({}, first, { contracts: {} }))], ['unknown tier', JSON.stringify(Object.assign({}, first, { tier: 9 }))], ['stock null', JSON.stringify(Object.assign({}, first, { stock: null }))], ['goals.done list', JSON.stringify(Object.assign({}, first, { goals: { done: [] } }))]]) {
    mem = { [K]: raw }; const s = Career.load();
    ok(s === null && mem[BAK] === raw && Career.loadInfo.lost && Career.loadInfo.kept, `${name}: not loaded, kept in ${BAK}`);
    const n = Career.newGame('New Ltd'); Career.store(n);
    ok(mem[BAK] === raw && JSON.parse(mem[K]).company === 'New Ltd', `${name}: a new company overwrites the save, the backup stays`);
  }
  mem = { [K]: 'junk 2', [BAK]: 'junk 1' }; Career.load(); ok(mem[BAK] === 'junk 1' && Career.loadInfo.lost && !Career.loadInfo.kept, 'a later unreadable save does not push out the first backup (and is not reported as kept)');
  mem = { [K]: 'junk 1', [BAK]: 'junk 1' }; Career.load(); ok(Career.loadInfo.kept, 'the same unreadable save again: reported as kept');
  mem = { [K]: good(14) }; Career.load(); ok(!Career.loadInfo.lost && !(BAK in mem), 'a good save: no backup, nothing reported');
  broken = 'quota'; mem = { [K]: 'junk' }; Career.load(); ok(Career.loadInfo.lost && !Career.loadInfo.kept && !(BAK in mem), 'storage full: the backup fails quietly and is not reported as kept'); broken = null;

  // the rolling daily backup (PREV): the save as it was before the day moved on, once a day, same company only
  mem = { [K]: good(14) }; let s = Career.load();
  Career.store(s); Career.store(s); ok(!(PREV in mem), 'same day: no daily backup yet');
  const before = mem[K]; s.day = 15; Career.store(s);
  ok(mem[PREV] === before && JSON.parse(mem[K]).day === 15, 'the day moves on: the save of day 14 becomes the daily backup');
  s.money += 5; Career.store(s); ok(JSON.parse(mem[PREV]).day === 14, 'more stores the same day: the backup is not touched');
  const d15 = mem[K]; s.day = 16; Career.store(s); ok(mem[PREV] === d15, 'next day: the backup moves on one day');
  // the save turns unreadable: the backup is loaded (and the unreadable one is kept too)
  mem[K] = '{"v":5,"day":16,"mon'; s = Career.load();
  ok(s && s.day === 15 && Career.loadInfo.prevDay === 15 && Career.loadInfo.lost && mem[BAK] === '{"v":5,"day":16,"mon', 'unreadable save, good daily backup: the backup is loaded, the bad one kept');
  Career.store(s); ok(JSON.parse(mem[K]).day === 15 && mem[PREV] === d15, 'the loaded backup is saved as the save again, the backup stays');
  // a new company: the old one's daily backup goes; a backup of another company is dropped on load
  mem = { [K]: good(14) }; s = Career.load(); s.day = 15; Career.store(s); ok(PREV in mem, 'backup made');
  Career.store(Career.newGame('Fresh Ltd')); ok(!(PREV in mem), 'a new company drops the old company\'s daily backup');
  mem = { [K]: good(14), [PREV]: good(10, 5) }; Career.load(); ok(!(PREV in mem), 'a daily backup of another company is dropped on load');
  mem = { [K]: good(14), [PREV]: good(13) }; Career.load(); ok(PREV in mem, 'a daily backup of this company stays on load');
  mem = { [K]: good(14), [PREV]: good(13), [BAK]: 'x', rc_shift: '{}' }; Career.wipe(); ok(!(K in mem) && !(PREV in mem) && !('rc_shift' in mem) && mem[BAK] === 'x', 'wipe: save, daily backup and checkpoint gone; the unreadable backup of another save stays');
  mem = { [K]: 'junk' }; ok(Career.load() === null && !Career.loadInfo.prevDay, 'unreadable save, no backup: nothing loaded');

  // storage nearly full: the save is written in place of the daily backup
  const realSet = G.localStorage.setItem; let cap = 0;
  G.localStorage.setItem = (k, v) => { const used = Object.entries(mem).filter(([x]) => x !== k).reduce((a, [x, y]) => a + x.length + y.length, 0); if (used + k.length + String(v).length > cap) throw new Error('QuotaExceededError'); mem[k] = String(v); };
  try {
    mem = { [K]: good(14) }; s = Career.load(); s.day = 15; Career.store(s); const one = mem[K].length + K.length;
    cap = one * 2 + PREV.length + 2000; s.hist = Array.from({ length: 40 }, (_, i) => ({ day: i, t: 100, net: 1, money: 1 })); s.day = 16;
    let fail = 0; Career.onFail(() => fail++);
    ok(Career.store(s) === true && JSON.parse(mem[K]).day === 16 && fail === 0, 'storage nearly full: the save is still written (the daily backup made room)');
    cap = 10; s.money += 1; ok(Career.store(s) === false && fail === 1, 'storage full: store returns false and reports it');
    ok(Career.storeShift(s, { t: 0.1, D: D() }) === false && fail === 2, 'storage full: the checkpoint reports it too');
  } finally { G.localStorage.setItem = realSet; Career.onFail(null); }
  broken = 'all'; { let n = 0; Career.onFail(() => { n++; throw new Error('handler'); }); let err = null; try { Career.store(Career.newGame('x')); } catch (e) { err = e; } ok(!err && n === 1, 'storage unavailable: reported, a throwing handler is swallowed'); Career.onFail(null); } broken = null;
}

console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
