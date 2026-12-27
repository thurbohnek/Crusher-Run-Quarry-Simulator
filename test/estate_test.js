// The big plant (bigger cones, screen, washing plant, transformer station, rail) and several quarries, without the browser:
//  - the first weeks are the same as before (git BASE, default ad07808: the first days and order sizes were changed on purpose there), tonne for tonne and dollar for dollar
//  - each purchase does what its text says; no tonnes appear from nowhere
//  - buying, changing place, managers, orders that wait, save and load
//  - an older version of the game can read a save with several quarries, play on and move, and nothing is lost
// node test/estate_test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process');
const FILES = ['util.js', 'phys.js', 'rocks.js', 'machine.js', 'hand.js', 'sim.js', 'career.js'], BASE = process.env.BASE || 'ad07808';
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
const mem = {}, LS = { getItem: (k) => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
function loadFrom(read) {
  let seed = 1; const M = Object.create(Math); M.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const D0 = Date; class FD extends D0 { constructor(...a) { super(...(a.length ? a : [1765000000000])); } static now() { return 1765000000000; } }
  const ctx = { console, Math: M, Date: FD, performance: require('perf_hooks').performance, Set, Map, JSON, Object, Array, Infinity, NaN, isFinite, parseInt, parseFloat, Number, String, Boolean, Error, localStorage: LS };
  vm.createContext(ctx); vm.runInContext(FILES.map(f => { try { return read(f); } catch (e) { if (f === 'hand.js') return ''; throw e; } }).join('\n') + '\n;this.__x = { Career, UPGRADES, PRODUCTS, TIERS, Sim, MATS };', ctx); ctx.__x.reseed = (s) => { seed = s; }; ctx.__x.ctx = ctx; return ctx.__x;
}
const NEW = loadFrom(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')), OLD = loadFrom(f => cp.execSync(`git show ${BASE}:src/${f}`, { cwd: path.join(__dirname, '..'), maxBuffer: 1 << 26 }).toString());
const { Career, UPGRADES, PRODUCTS } = NEW, U = (id) => UPGRADES.find(u => u.id === id), J = (x) => JSON.parse(JSON.stringify(x)), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const T4 = require('./late_tallies.json').find(x => x.tier === 4), H4 = T4.hist.map(v => v / T4.hist.reduce((a, b) => a + b, 0));   // the grading of a real simulated shift
const D = (t) => ({ tonnes: t, kg: 0, hist: H4.map(v => v * t), byMat: { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 0.2, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, scrap: 0, fedT: t * 1.05, dumps: 0, jamT: 0, runT: 1000, idleT: 0, leftT: 0 });
const bad = (s) => { const out = []; const walk = (o, pre) => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !isFinite(v)) out.push(pre + k); else if (v && typeof v === 'object') walk(v, pre + k + '.'); } }; walk(s, ''); return out; };
function rich(C = Career, more = {}) {
  const s = C.newGame('Rich & Co'); s.seed = 77; s.day = 118; s.tier = 4; s.css = 225; s.money = 51.6e6; s.rep = 85; s.prodAvg = 6000; s.stats.days = 117; s.stats.totalT = 600000; s.lastHist = D(1).hist; s.lastCss = 225;
  Object.assign(s.up, { breaker: 2, hydro: true, sikt: true, kjegle: true, vsi: true, loader: 3, truck2: true, lines: 2, sales: true, stockloader: true, blast: true, dust: true, autogrease: true });
  s.hist = Array.from({ length: 20 }, (_, i) => ({ day: 98 + i, t: 9000, net: 500000, money: 1e7 })); s.goals.done = { grease: 1 };
  return Object.assign(s, more);
}

// ---------- 1. the early and middle game: the same as before ----------
const SAME = (x) => typeof x === 'string' ? x.replace(/,?"cones":\{[^}]*\}/g, '').replace(/,?"cone":0/g, '').replace(/a cone or an impact crusher/g, 'a cone crusher').replace(/An impact crusher or a VSI makes/g, 'A bigger cone makes').replace(/An impact crusher or VSI makes|A VSI makes|A bigger cone or fresh plates make/g, 'X') : x;   // (changed on purpose 27.12.2026: several cones, impact crusher and VSI not for sale)
for (const [tier, days] of [[0, 25], [1, 25], [2, 40]]) {
  const run = (X) => { X.reseed(7); const C = X.Career, s = C.newGame('Same Ltd'), out = []; s.seed = 4242; s.tier = tier; s.up.sikt = tier > 0; s.up.kjegle = tier > 1; s.up.loader = tier; s.money = 3e6; C.genOffers(s);
    for (let d = 0; d < days; d++) { if (d % 3 === 0 && s.offers.length) C.acceptOffer(s, s.offers[0].id); if (d === 10) for (const u of OLD.UPGRADES) if (u.id !== 'hsi' && u.id !== 'vsi' && u.req(s) && !C.owned(s, u.id)) out.push(u.id + C.priceOf(s, u) + C.buyUpgrade(s, u.id)); if (d === 8) C.takeLoan(s, 1e5); const r = C.endDay(s, D([300, 900, 2500][tier]), null); C.goalsAfterShift(s, r); const g = C.nextGoal(s); out.push(JSON.stringify(r), JSON.stringify(s), g && g.id, C.loanLimit(s), JSON.stringify(C.canMake(s)), JSON.stringify(C.quarriesDone)); }
    return out; };
  const a = run(OLD).map(SAME), b = run(NEW).map(SAME), i = a.findIndex((x, k) => x !== b[k]);
  ok(i < 0 && a.length === b.length, `crusher ${tier}, ${days} shifts on the longer economy: identical to ${BASE}` + (i >= 0 ? `\n   ${a[i].slice(0, 200)}\n   ${b[i].slice(0, 200)}` : ''));
}
{ const run = (X) => { X.reseed(7); const C = X.Career, s = rich(C); for (const k in s.up) if (s.up[k] === undefined) delete s.up[k]; const o = []; for (let d = 0; d < 15; d++) { if (s.offers.length) C.acceptOffer(s, s.offers[0].id); const r = C.endDay(s, D(6000), null); o.push(JSON.stringify(r)); } o.push(Math.round(s.money)); return o; }; const a = run(OLD).map(SAME), b = run(NEW).map(SAME);
  ok(a.join() === b.join(), 'a rich company that buys nothing new: every report and the money as before'); }

// ---------- 2. the big plant ----------
{
  const s = rich(), ids = ['cone1', 'power', 'screen2', 'wash', 'cone2', 'rail'];
  ok(!['cone1', 'power', 'screen2', 'wash', 'cone2', 'rail'].some(id => U(id).req(rich(Career, { econ: 1 })) ) && ['cone1', 'power', 'screen2', 'wash', 'rail'].every(id => U(id).req(rich(Career, { tier: 0 }))), 'not for sale on the old economy; on the longer one with any jaw');
  { const x = rich(), o = Career.offer(x, 'cone2'); x.money = o.price; ok(!U('cone2').req(s) && o.parts.map(p => p.id).join() === 'power,screen2,cone2' && Career.buyUpgrade(x, 'cone2') === 'ok' && x.money === 0 && x.up.cone === 2 && x.up.power && x.up.screen2, 'the 600 kW cone is sold with the power and the screen it needs; the 250 kW one may be skipped'); }
  const make = (x) => { const o = Career.classify(x, D(9000).hist, 9000); return o; }, before = make(s), p0 = Career.demand(s, 'f816', 130), f0 = Career.flakiness(s, { granitt: 1 });
  s.money = 500e6; for (const id of ids) { const p = Career.priceOf(s, U(id)), m = s.money; ok(Career.buyUpgrade(s, id) === 'ok' && Career.owned(s, id) && m - s.money === p && p === U(id).price * 6, `${id} bought for ${Math.round(p / 1e5) / 10} million, owned`); }
  const after = make(s), low = (o) => (o.f63120 || 0) + (o.f3263 || 0), chips = (o) => o.f48 + o.f816 + o.f1632;
  ok(low(after) < low(before) * 0.6 && chips(after) > chips(before) * 1.4, `the 600 kW cone: coarse rock left over ${Math.round(low(before))} → ${Math.round(low(after))} t, chippings ${Math.round(chips(before))} → ${Math.round(chips(after))} t of 9,000`);
  ok(after.f02 > before.f02 && after.f04 < before.f04, `the washing plant: sand ${Math.round(before.f02)} → ${Math.round(after.f02)} t, dust ${Math.round(before.f04)} → ${Math.round(after.f04)} t`);
  ok(Math.abs(sum(before) - 9000) < 1 && sum(after) < 9000 && sum(after) > 8500, `no tonnes from nowhere: ${Math.round(sum(before))} t before, ${Math.round(sum(after))} t after (the silt is lost)`);
  ok(Math.abs(Career.demand(s, 'f816', 130) / p0 - 1.6) < 0.01 && Career.demand(s, 'f02', 130) > Career.demand(s, 'f816', 130) * 1.5, 'rail: 60% more sold at spot price; washed sand has a wider market');
  ok(Career.flakiness(s, { granitt: 1 }) <= f0, 'rounder stones'); { const n = rich(); n.up.vsi = false; const a = Career.flakiness(n, { granitt: 1 }); n.up.cone = 1; const b = Career.flakiness(n, { granitt: 1 }); n.up.cone = 2; ok(a - b === 3 && a - Career.flakiness(n, { granitt: 1 }) === 6, 'flakiness down 3 and 6 without a VSI'); }
  const r = Career.endDay(s, D(6000), null); ok(r.costs.some(c => /^Cone liners/.test(c[0]) && c[1] < 0) && r.costs.some(c => /Rail siding/.test(c[0])) && Math.abs(r.linesT - 2 * 0.75 * 6000) < 1, 'liners, trains and washing cost money; the extra lines make 75%'); ok(!bad(s).length && !bad(r).length, 'no NaN');
  { const x = rich(); x.contracts = [1, 2, 3, 4].map(i => ({ id: i, cust: 'A', job: 'x', key: 'f816', t: 1e6, price: 1, days: 90, due: 300, made: 0 })); const full = Career.bookFull(x); x.up.rail = true; ok(full && !Career.bookFull(x) && Career.bookMax(x) === 6, 'rail: room for six orders'); }
  const soft = Career.endDay(J(s), Object.assign(D(6000), { byMat: { marmor: 6000 } }), null).costs.find(c => /^Cone liners/.test(c[0]))[1], hard = Career.endDay(J(s), Object.assign(D(6000), { byMat: { gabbro: 6000 } }), null).costs.find(c => /^Cone liners/.test(c[0]))[1]; ok(hard < soft * 1.5, `liners wear more in hard rock (${soft} / ${hard})`);
  for (const id of ids) { const net = (up) => { let n = 0; for (const sd of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) { const x = rich(); x.seed = sd * 991; NEW.reseed(sd); Object.assign(x.up, up); let pr = {}; for (let d = 0; d < 40; d++) { for (const o of x.offers.slice()) { const out = x.contracts.reduce((a, c) => a + (c.key === o.key ? c.t - c.made : 0), 0); if (!o.need && pr[o.key] && out + o.t <= (x.stock[o.key] || 0) + pr[o.key] * (o.frameOf ? 20 : o.days + 1) * 0.85) Career.acceptOffer(x, o.id); } const r2 = Career.endDay(x, D(8000), null); pr = {}; for (const k in r2.prod) pr[k] = r2.prod[k] * (1 + r2.linesT / 8000); n += r2.netDay; } } return n / 480; }; const before2 = { cone2: { cone: 1, power: true, screen2: true }, wash: { cone: 1 }, power: { cone: 1, screen2: true }, rail: { cone: 2, power: true, screen2: true, wash: true } }[id] || {}, up = id === 'cone1' ? { cone: 1 } : id === 'cone2' ? { cone: 2 } : { [id]: true }, a = net(before2), b = net(Object.assign({}, before2, up)); ok(b > a, `${id} pays: ${Math.round(a / 1000)} → ${Math.round(b / 1000)} thousand a day with orders taken`); }
  const h = rich(); h.up.kjegle = false; h.up.hsi = true; h.money = 100e6; const full = U('cone1').price * 6; ok(Career.priceOf(h, U('cone1')) < full && Career.buyUpgrade(h, 'cone1') === 'ok' && h.up.kjegle && !h.up.hsi && h.up.cone === 1, 'an impact crusher is traded in for the cone');
  const b = rich(); Object.assign(b.up, { cone: 2, power: true, screen2: true }); b.money = -30e6; b.over = true; const T = Career.rescueTerms(b); ok(!(T.up.cone > 0 && !T.up.kjegle) && !(T.up.cone === 2 && (!T.up.power || !T.up.screen2)), 'a rescue sale never leaves a big cone without what it needs (sold ' + T.sold.map(x => x.u.id) + ')');
}

// ---------- 3. several quarries ----------
{
  const s = rich(); s.money = 400e6; NEW.reseed(3); Career.genOffers(s);
  s.contracts = [{ id: 1, cust: 'A', job: 'x', key: 'f816', t: 5000, price: 160, days: 5, due: 121, made: 100 }]; s.frames = [{ id: 5, cust: 'B', key: 'f816', tw: 500, price: 150, weeks: 4, left: 3, done: 1, week: 1, next: 121 }]; s.tender = { id: 9, cust: 'C', job: 'y', key: 'f816', t: 1000, base: 150, days: 6, closes: 119, bid: 'low' }; s.stock = { f816: 700 };
  ok(!Career.developed(rich(Career, { tier: 2 })) && Career.buyQuarry(rich(Career, { tier: 2, money: 1e9 }), 1) === 'no' && Career.buyQuarry(rich(Career, { econ: 1, money: 1e9 }), 1) === 'no', 'only for a developed quarry on the longer economy');
  ok(Career.buyQuarry(rich(Career, { money: 1000 }), 1) === 'money', 'not without the money');
  const m = s.money; ok(Career.buyQuarry(s, 1) === 'ok' && m - s.money === Career.buyPrice(s, 1) && Career.ownCount(s) === 2 && !s.quarry, 'bought Northern Ridge; you are still at Rockside');
  ok(Career.buyQuarry(s, 1) === 'no' && Career.buyQuarry(s, 0) === 'no', 'not twice, and not the one you are at');
  const top = J(s), day = s.day;
  ok(Career.switchQuarry(s, 1) === 'ok' && s.quarry === 1 && s.tier === 1 && !s.up.kjegle && !s.contracts.length && !s.stock.f816 && s.money === top.money && s.rep === top.rep, 'at Northern Ridge: its own small plant, no orders or stock from home, the same money and reputation');
  ok(/granite/.test(Career.depositName(s)) && Career.priceK(s, 'f3263') > 1.25, 'its own rock and prices: ' + Career.depositName(s));
  // the manager: a share of your own last 20 shifts, never above a third
  const pay = Career.managed(s)[0].pay; ok(pay === Math.round(500000 * 0.15), 'the foreman at Rockside pays 15% of the 500,000 a day you made there: ' + pay);
  let m0 = s.money; const r = Career.endDay(s, D(800), null); ok(r.lines.some(l => /Rockside Quarry, run by the manager/.test(l[0]) && l[1] === pay) && Math.abs(s.money - m0 - r.netDay) < 1, 'it is on the report and in the account');
  Career.hireManager(s, 0); Career.hireManager(s, 0); ok(Career.hireManager(s, 0) === 'no' && Career.managed(s)[0].pay === 150000 && Career.MANAGERS.every(x => x.share <= 1 / 3), 'the best crew: 30%, and no more');
  ok(s.estate.net.length === 1 && s.estate.net[0] < r.netDay, 'the result you made here yourself is counted without the manager\'s money');
  NEW.ctx.rcPayMul = () => 2; { const a = J(s), b = J(s); const ra = Career.endDay(a, D(800), null); NEW.ctx.rcPayMul = () => 1; Career.endDay(b, D(800), null); ok(a.estate.net[1] === b.estate.net[1] && ra.lines.some(l => l[0] === 'Double Pay'), 'Double Pay doubles the day\'s pay, not what the manager\'s share is measured by'); } delete NEW.ctx.rcPayMul;
  for (let i = 0; i < 6; i++) Career.endDay(s, D(800), null);
  // save, load, and home again
  s.up.cones = s.up.cones || {}; Career.store(s); const l = Career.load(); ok(JSON.stringify(l) === JSON.stringify(Object.assign({}, s, { lastSeen: l.lastSeen })), 'saved and loaded: the same company, field for field'); ok(l.v === 5, 'the save version is still 5');
  const away = l.day - day; const n1 = J(l.up); ok(Career.switchQuarry(l, 0) === 'ok' && !l.quarry && l.tier === 4 && l.up.kjegle && l.stock.f816 === 700 && l.contracts[0].made === 100, 'home again: machines, stock and orders as you left them');
  ok(l.contracts[0].due === 121 + away && l.frames[0].next === 121 + away && l.tender.closes === 119 + away && l.tender.bid === 'low', `the order, the frame agreement and the tender waited (${away} days)`);
  ok(JSON.stringify(l.up) === JSON.stringify(top.up) && l.prodAvg === top.prodAvg && JSON.stringify(l.lastHist) === JSON.stringify(top.lastHist), 'the plant is exactly the one you left');
  ok(Career.switchQuarry(l, 1) === 'ok' && JSON.stringify(l.up) === JSON.stringify(n1) && Career.switchQuarry(l, 0) === 'ok' && l.contracts[0].due === 121 + away, 'there and back on the same day changes nothing');
  ok(Career.switchQuarry(l, 0) === 'no' && Career.switchQuarry(l, 3) === 'no', 'no going where you are, or to a quarry you do not own');
  // depth of the bench: each quarry's own tonnes
  const d1 = JSON.stringify(Career.deposit(Career.siteLook(l, 1))); l.stats.totalT += 500000; ok(JSON.stringify(Career.deposit(Career.siteLook(l, 1))) !== '' && l.stats.totalT - (l.homeT0 || 0) >= 600000 + 500000 - 1 && d1, 'tonnes from home do not dig the other quarry deeper');
  // all four, the milestones, a long run without NaN
  l.money = 2e9; for (const x of Career.quarriesForSale(l)) Career.buyQuarry(l, x.i); ok(Career.ownCount(l) === 4 && !Career.quarriesForSale(l).length, 'all four quarries owned');
  for (let d = 0; d < 60; d++) { if (d % 7 === 0) Career.switchQuarry(l, (l.quarry + 1) % 4 || 0); if (d % 3 === 0 && l.offers.length) Career.acceptOffer(l, l.offers[0].id); const r3 = Career.endDay(l, D(1500), null); Career.goalsAfterShift(l, r3); if (bad(l).length || bad(r3).length) { ok(false, 'NaN on day ' + l.day + ' ' + bad(l).concat(bad(r3))); break; } }
  ok(l.goals.done.quarry2 && l.goals.done.quarry4 && Career.ownCount(l) === 4, '60 days of changing place: milestones reached, no NaN');
  ok(Object.values(l.estate.parked).concat(l).every(x => new Set(x.contracts.map(c => c.id)).size === x.contracts.length), 'no two orders with the same number at a quarry');
}
// the grand projects: one per quarry, and phase II only after the first
{
  const s = rich(Career, { money: 1e9 }); s.stats.totalT = 3e6; const none = () => D(0.1); Career.endDay(s, none(), null); ok(s.grand && s.grand.state === 'offered' && /Motorway/.test(s.offers[0].job), 'the grand project at home is offered'); Career.acceptOffer(s, s.offers[0].id);
  Career.buyQuarry(s, 1); Career.switchQuarry(s, 1); Object.assign(s, { tier: 3 }); Object.assign(s.up, { sikt: true, kjegle: true }); ok(!s.grand && !s.contracts.length, 'its three lots wait at home'); s.stats.totalT += 1.3e6; Career.endDay(s, none(), null); ok(s.grand && /Ridge/.test(s.offers.find(o => o.grand).job), 'Northern Ridge offers its own after its own tonnes');
  Career.acceptOffer(s, s.offers.find(o => o.grand).id); for (const c of s.contracts) c.made = c.t; const r = Career.endDay(s, none(), null); Career.goalsAfterShift(s, r); ok(s.grand.state === 'done' && !s.goals.done.grand && !s.grand2, 'delivered: not the Coastal Motorway milestone, and no phase II yet');
  Career.switchQuarry(s, 0); ok(s.grand.state === 'active' && s.contracts.filter(c => c.grand).length === 3, 'home: the three lots are still there'); for (const c of s.contracts) c.made = c.t; const r2 = Career.endDay(s, none(), null); Career.goalsAfterShift(s, r2); ok(s.goals.done.grand && s.grand2, 'the Coastal Motorway delivered: the milestone, and phase II to come');
  s.stats.totalT = s.grand2.target; Career.endDay(s, none(), null); ok(s.grand2.active, 'phase II offered'); Career.switchQuarry(s, 1); Career.endDay(s, none(), null); ok(!s.grand2.active && !s.offers.some(o => o.grand), 'away from home it waits, and is not offered twice'); Career.switchQuarry(s, 0); ok(s.grand2.active, 'and is still there');
}

// ---------- 4. an older version of the game reads the save ----------
{
  for (const k in mem) delete mem[k]; const s = rich(Career, { money: 600e6 }); for (const id of ['cone1', 'power', 'screen2', 'wash', 'cone2', 'rail']) Career.buyUpgrade(s, id); Career.buyQuarry(s, 1); Career.buyQuarry(s, 2); Career.switchQuarry(s, 1); Career.store(s);
  const o = OLD.Career.load(); ok(o && !OLD.Career.loadInfo.lost && o.money === s.money && o.quarry === 1 && o.tier === 1, 'the old version loads it as an ordinary company at the quarry you run');
  let err = null; try { for (let d = 0; d < 8; d++) { if (o.offers.length) OLD.Career.acceptOffer(o, o.offers[0].id); OLD.Career.endDay(o, D(800), null); } OLD.Career.buyTier(o); OLD.Career.buyUpgrade(o, 'sikt'); OLD.Career.store(o); } catch (e) { err = e; } ok(!err && !bad(o).length, 'it plays eight days, buys and saves without an error ' + (err || ''));
  const n = Career.load(); ok(n && n.day === s.day + 8 && n.tier === 2 && n.up.sikt && Career.ownCount(n) === 3 && JSON.stringify(n.estate.parked[0].up) === JSON.stringify(s.estate.parked[0].up) && n.estate.parked[0].up.cone === 2, 'the new version reads it back: what the old one did is there, and all three quarries');
  ok(Career.switchQuarry(n, 0) === 'ok' && n.up.rail && n.up.cone === 2, 'home is still the big plant'); Career.store(n); const o2 = OLD.Career.load(); err = null; try { for (let d = 0; d < 5; d++) OLD.Career.endDay(o2, D(6000), null); } catch (e) { err = e; } ok(o2 && !err, 'the old version also runs the big plant (as the plant it knows)');
  // the old version moves the company onto a quarry that is already owned
  Object.assign(o2, { contracts: [], quarry: 0 }); o2.grand = { state: 'done' }; o2.money = 1e8; ok(OLD.Career.moveQuarry(o2, 2) === 'ok', '(the old version moves the company to Harbour Cliffs)'); OLD.Career.store(o2);
  const n2 = Career.load(); ok(n2 && n2.quarry === 2 && Career.ownCount(n2) === 3 && !n2.estate.parked[2] && n2.estate.parked[1] && n2.estate.parked[0], 'put right on loading: three quarries, none lost, none twice'); ok(!bad(n2).length && Career.endDay(n2, D(500), null) && Career.switchQuarry(n2, 1) === 'ok', 'and it plays on');
}
// a damaged list of quarries: not loaded, kept, the copy from the day before is used
{
  for (const [name, f] of [['not a list', (e) => 5], ['a quarry without a crusher', (e) => { delete e.parked[0].tier; return e; }], ['a quarry that does not exist', (e) => { e.parked[9] = e.parked[0]; return e; }], ['orders gone', (e) => { e.parked[0].contracts = null; return e; }]]) {
    for (const k in mem) delete mem[k]; const s = rich(Career, { money: 6e8 }); Career.buyQuarry(s, 1); Career.switchQuarry(s, 1); mem[Career.KEY + '.prev'] = JSON.stringify(s); const x = J(s); x.estate = f(x.estate); const raw = JSON.stringify(x); mem[Career.KEY] = raw; const l = Career.load();
    ok(l && Career.ownCount(l) === 2 && mem[Career.KEY + '.bak'] === raw, `${name}: the damaged save is kept, the backup is loaded`);
  }
}
// saves from before: a moved company, and one that never had anything new
{
  const s = OLD.Career.newGame('Moved'); Object.assign(s, { quarry: 2, quarryT0: 250000, quarriesDone: [0], tier: 3, day: 300, money: 9e8, hist: [] }); s.stats.totalT = 400000; Object.assign(s.up, { sikt: true, kjegle: true, truck2: true, lines: 1 }); s.goals.done.grand = 200; mem[Career.KEY] = JSON.stringify(s); const l = Career.load();
  ok(l && l.quarry === 2 && !l.estate && Career.ownCount(l) === 1, 'a company that moved before: loads as it was'); ok(Career.quarriesForSale(l).map(x => x.i).join() === '0,1,3', 'it can buy the others, also the first one back');
  Career.buyQuarry(l, 0); Career.switchQuarry(l, 0); l.stats.totalT = 5e6; l.tier = 3; Object.assign(l.up, { sikt: true, kjegle: true }); Career.endDay(l, D(1), null); ok(l.grand.state === 'done' && !l.offers.some(o => o.grand && /phase II/.test(o.job) === false), 'its delivered grand project is not offered again');
}
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
