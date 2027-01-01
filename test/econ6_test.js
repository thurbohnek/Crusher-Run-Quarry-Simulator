// The upgrade to the longer economy (econ 6) and the new machines, without the browser:
//  - new machines: PE-1500×2000, rigid hauler 60 t, sorting grapple and armourstone (econ 6 only)
//  - the upgrade keeps everything (machines, equipment, money, loan, orders, reputation, quarry, tonnes), only new
//    purchases pay the new prices, no windfall in loans, trade-in or rescue
//  - old saves that do not upgrade behave exactly as before this change: the same days run on the code before it
//    (git BASE, default a34f647) and on this code give the same save, report and goal texts
//  - the grand project's target and the stars: 200,000 t → 2,000,000 t, everything delivered counts, stars kept,
//    Grand Project II
//  - "What's new" is due once, only for companies started before the longer economy
// node test/econ6_test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process');
const FILES = ['util.js', 'phys.js', 'rocks.js', 'machine.js', 'hand.js', 'sim.js', 'career.js'];
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
// a context of its own per source set, with a seeded Math.random and a fixed clock, so two runs can be compared
function loadFrom(read) {
  let seed = 1; const M = Object.create(Math); M.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const D0 = Date; class FD extends D0 { constructor(...a) { super(...(a.length ? a : [1765000000000])); } static now() { return 1765000000000; } }
  const ctx = { console, Math: M, Date: FD, performance: require('perf_hooks').performance, Set, Map, JSON, Object, Array, Infinity, NaN, isFinite, parseInt, parseFloat, Number, String, Boolean, Error };
  vm.createContext(ctx);
  const code = FILES.map(f => { try { return read(f); } catch (e) { if (f === 'hand.js') return ''; throw e; } }).join('\n') + '\n;this.__x = { Career, UPGRADES, PRODUCTS, TIERS, Sim, MATS };';
  vm.runInContext(code, ctx, { filename: 'bundle.js' });
  ctx.__x.reseed = (s) => { seed = s; };
  ctx.__x.storage = {};
  return ctx.__x;
}
const NEW = loadFrom(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'));
const BASE = process.env.BASE || 'a34f647';
let OLD = null; try { OLD = loadFrom(f => cp.execSync(`git show ${BASE}:src/${f}`, { cwd: path.join(__dirname, '..'), maxBuffer: 1 << 26 }).toString()); } catch (e) { console.log('     (no git baseline ' + BASE + ': ' + e.message.split('\n')[0] + ')'); }
const { Career, UPGRADES, PRODUCTS, TIERS } = NEW; for (const u of UPGRADES.concat(TIERS)) if (u.was) u.price = u.was;   // (the first steps are at half price since 1.1.2027: trial_test.js. Here the rest of the books is compared)

const fakeD = (t, more) => Object.assign({ tonnes: t, kg: t * 1000, hist: [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0].map(v => v * t), byMat: { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 1.2,
  crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: t * 1.05, dumps: 0, jamT: 0, oversizeIn: 0, runT: 1000, idleT: 0, leftT: 0 }, more || {});
// a company started before the longer economy: no 'econ' in the stored save
function oldSave(C, tier = 2) {
  const s = C.newGame('Granite & Co'); delete s.econ; s.seed = 4242; s.day = 40; s.tier = tier; s.up.sikt = true; s.up.kjegle = tier >= 2; s.up.breaker = 1; s.up.magnet = true; s.up.loader = 1;
  s.money = 900000; s.loan = 150000; s.rep = 62; s.css = 120; s.prodAvg = [120, 380, 1100, 2200][tier]; s.stats.days = 39; s.stats.totalT = 60000; s.stats.totalKr = 5e6;
  s.hist = [{ day: 39, t: s.prodAvg, net: 30000, money: 900000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0];
  s.stock = { f816: 300, f032: 120 }; s.goals.done = { shift1: 2, order1: 3, deliver1: 4, week: 6, tier1: 10, sikt: 12, t5000: 14, tier2: 30, kjegle: 31, t50000: 38 };
  return s;
}
const load = (C, s) => { const raw = JSON.stringify(s); return C.parseSave ? C.parseSave(raw) : JSON.parse(raw); };

// ---------- 1. old saves that do not upgrade: exactly as before ----------
if (OLD) {
  const run = (X) => {
    X.reseed(99); const C = X.Career, out = [];
    // through the real load path (no 'econ' → 1)
    const store = {}; const s0 = oldSave(C);
    const s = (C.validate || ((x) => x))(JSON.parse(JSON.stringify(s0)));
    if (!('econ' in s)) s.econ = 1;
    for (let d = 0; d < 45; d++) {
      if (d % 4 === 0 && s.offers.length) C.acceptOffer(s, s.offers[0].id);
      if (d === 10) for (const u of OLD.UPGRADES) if (!['detector', 'hsi', 'vsi'].includes(u.id) && u.req(s) && !C.owned(s, u.id)) out.push(u.id + ':' + C.priceOf(s, u) + ':' + C.buyUpgrade(s, u.id));
      if (d === 20) { s.money += 30e6; out.push('tier:' + JSON.stringify(C.tierOffer(s) && { n: C.tierOffer(s).next.name, list: C.tierPrice(s, C.tierOffer(s).next) })); C.buyTier(s); s.money = 20e6; }   // (what the old crusher fetches was changed on purpose, 27.12.2026)
      if (d === 30) { s.stats.totalT = 260000; }
      const rep = C.endDay(s, fakeD(s.prodAvg * (0.8 + (d % 5) * 0.1)), null);
      C.checkGoals(s, null);
      const g = C.nextGoal(s);
      out.push(JSON.stringify(rep), JSON.stringify(s), g && g.id, g && g.name, g && g.how, C.goalsDone(s), C.loanLimit(s), C.machineValue(s), JSON.stringify(C.canMake(s)), JSON.stringify(C.quarryMoves(s).map(x => x.i)), JSON.stringify(C.tierOffer(s) && C.tierOffer(s).next.name));
    }
    return out;
  };
  const SAME = (x) => typeof x === 'string' ? (x[0] === '{' && /"trial":/.test(x) ? (() => { const o = JSON.parse(x); delete o.trial; return JSON.stringify(o); })() : x).replace(/,"k":"done"(?=\})/g, '').replace(/,?"cones":\{[^}]*\}/g, '').replace(/,?"cone":0/g, '').replace(/"cut":1,/g, '').replace(/a cone or an impact crusher/g, 'a cone crusher').replace(/An impact crusher or a VSI makes/g, 'A bigger cone makes').replace(/An impact crusher or VSI makes|A VSI makes|A bigger cone or fresh plates make/g, 'X') : x;   // (changed on purpose 27.12.2026: several cones, impact crusher and VSI not for sale)
  const a = run(OLD).map(SAME), b = run(NEW).map(SAME);
  let diff = -1; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { diff = i; break; }
  ok(diff < 0, `old save, 45 shifts with orders, purchases, a new crusher and the grand project: identical to the code before (${BASE})` + (diff >= 0 ? `\n       first difference at ${diff}:\n       before ${String(a[diff]).slice(0, 300)}\n       now    ${String(b[diff]).slice(0, 300)}` : ''));
  // the goal list and its count for an old save
  const so = oldSave(OLD.Career), sn = oldSave(Career); so.econ = sn.econ = 1;
  ok(Career.goalsOf(sn).length === OLD.Career.GOALS.length && Career.goalsOf(sn).map(g => g.id).join() === OLD.Career.GOALS.map(g => g.id).join(), `old save: the same ${OLD.Career.GOALS.length} milestones as before`);
  ok(JSON.stringify(Career.SORTS) && !Career.nextTier(Object.assign(oldSave(Career, 3), { econ: 1 })), 'old save with the PE-1200: no PE-1500 offered');
} else ok(false, 'baseline for the old-save comparison');
{ const s = oldSave(Career, 3); s.econ = 1; s.up.loader = 2;
  ok(!UPGRADES.filter(u => ['loader4', 'grapple'].includes(u.id)).some(u => u.req(s)), 'old save: the 60 t hauler and the grapple are not for sale');
  ok(!Career.canMake(s).includes('armour') && Career.whatsNewDue(s), 'old save: no armourstone; What\'s new is due'); }

// ---------- 2. the new machines (econ 6) ----------
{
  const s = Career.newGame('New Co'); s.tier = 3; s.money = 200e6; s.up.loader = 2; s.up.sikt = s.up.kjegle = true;
  ok(s.econ === 6 && !Career.whatsNewDue(s), 'a new company is on econ 6 and gets no What\'s new');
  const to = Career.tierOffer(s); ok(to && to.next.name === 'PE-1500×2000', 'econ 6 with the PE-1200: the PE-1500×2000 is offered at ' + (to && to.price));
  ok(Career.buyTier(s) === 'ok' && s.tier === 4 && s.up.hydro, 'PE-1500 bought: hydraulic setting as standard');
  ok(!Career.tierOffer(s), 'nothing bigger after the PE-1500');
  ok(['mill', 'sizer', 'rolls', 'gyr'].every(id => Career.offer(s, id).state !== 'buy' && Career.buyUpgrade(s, id) === 'no'), 'the machines that are coming are not for sale');
  const L4 = UPGRADES.find(u => u.id === 'loader4'), G = UPGRADES.find(u => u.id === 'grapple');
  ok(L4.req(s) && Career.priceOf(s, L4) === 2400000 * 6 && Career.buyUpgrade(s, 'loader4') === 'ok' && s.up.loader === 3 && Career.owned(s, 'loader3') && Career.owned(s, 'loader4'), '60 t hauler bought (needs the 40 t first)');
  ok(NEW.Sim.truckBuckets(3) > NEW.Sim.truckBuckets(2) && NEW.Sim.blastSpec({ tier: 4, up: { loader: 3 }, blastPlan: 'xcoarse' }).maxMm > NEW.Sim.blastSpec({ tier: 4, up: { loader: 2 }, blastPlan: 'xcoarse' }).maxMm, 'the 60 t hauler: bigger loads and bigger blocks');
  ok(Career.armourShare(s) === 0 && Career.advise(s, 'armour').needs.includes('sorting grapple'), 'no grapple: no armourstone, the order says what it needs');
  ok(G.req(s) && Career.buyUpgrade(s, 'grapple') === 'ok' && Career.canMake(s).includes('armour'), 'sorting grapple bought: armourstone can be made');
  s.blastPlan = 'xcoarse'; s.armourSort = 'over'; const a1 = Career.armourShare(s); s.armourSort = 'big'; const a2 = Career.armourShare(s); s.armourSort = 'off'; const a3 = Career.armourShare(s);
  ok(a2 > a1 && a1 > 0 && a3 === 0, `sorting: every block of a tonne (${(a2 * 100).toFixed(1)}%) > only blocks that do not fit (${(a1 * 100).toFixed(1)}%) > off (0)`);
  ok(Math.abs(Career.blockT(1000) - 1.485) < 0.01 && Career.sortMm(Object.assign({}, s, { armourSort: 'big' })) === 880, 'a 1 m block is ~1.5 t; "a tonne or more" sorts from 0.88 m');
  // armourstone into stock, sold, goal
  s.armourSort = 'over'; s.prodAvg = 4000; const t0 = s.stats.totalT;
  const rep = Career.endDay(s, fakeD(4000, { armourT: 220, armourFaceT: 200 }), null);
  ok(rep.armourT === 220 && s.stats.totalT - t0 >= 4000 + 220 - 1, 'armourstone sorted at the face goes into stock and counts as delivered');
  ok(rep.costs.some(c => /Drilling and blasting/.test(c[0])), 'the sorted blocks were blasted too (in the blasting cost)');
  for (let d = 0; d < 12; d++) Career.endDay(s, fakeD(4000, { armourT: 150, armourFaceT: 150 }), null);
  ok((s.stats.armourT || 0) > 0, 'armourstone sold: ' + Math.round(s.stats.armourT || 0) + ' t');
  Career.checkGoals(s, null); ok(Career.goalsOf(s).some(g => g.id === 'armour1') && Career.goalsOf(s).some(g => g.id === 'tier4'), 'econ 6 has the milestones for the PE-1500 and armourstone');
  // orders that need the new machines
  const n = Career.newGame('Ord Co'); n.tier = 3; n.up.sikt = n.up.kjegle = true; n.prodAvg = 4000; let need = 0, have = 0;
  for (let d = 0; d < 60; d++) { n.offers = []; n.day = 50 + d; Career.genOffers(n); const o = n.offers.find(o => o.key === 'armour'); if (o) o.need ? need++ : have++; }
  n.up.grapple = true; for (let d = 0; d < 60; d++) { n.offers = []; n.day = 200 + d; Career.genOffers(n); const o = n.offers.find(o => o.key === 'armour'); if (o) o.need ? need++ : have++; }
  ok(need > 3 && have > 3, `armourstone orders: ${need} that need the grapple (before it), ${have} after`);
  const o1 = Career.newGame('Old'); o1.econ = 1; o1.tier = 3; o1.up.sikt = o1.up.kjegle = true; let any = 0; for (let d = 0; d < 60; d++) { o1.offers = []; o1.day = 50 + d; Career.genOffers(o1); if (o1.offers.some(o => o.key === 'armour')) any++; }
  ok(!any, 'no armourstone orders on the old economy');
}

// ---------- 3. the upgrade keeps everything ----------
{
  const s = oldSave(Career, 3); s.econ = 1; s.up.loader = 2; s.up.hydro = true; s.quarry = 0; s.money = 3333333; s.loan = 444444; s.rep = 71;
  s.contracts = [{ id: 1, cust: 'A', job: 'x', key: 'f816', t: 500, price: 160, days: 5, due: 45, made: 120 }]; s.stats.totalT = 123456; s.stock = { f816: 300 };
  const keep = ['tier', 'up', 'money', 'loan', 'rep', 'contracts', 'stock', 'quarry', 'quarriesDone', 'stats', 'goals', 'css', 'wearM', 'wearF', 'frames', 'cos'];
  const before = JSON.parse(JSON.stringify(s)), lim = Career.loanLimit(s), mv = Career.machineValue(s), to = Career.tierOffer(s);
  const res = Career.rescueTerms(Object.assign(JSON.parse(JSON.stringify(s)), { money: -400000 }));
  ok(Career.upgradeEcon(s) === 'ok' && s.econ === 6, 'upgraded to econ 6');
  for (const k of keep) if (k !== 'cos') ok(JSON.stringify(s[k]) === JSON.stringify(before[k]), 'kept: ' + k);
  ok(Career.loanLimit(s) === lim && Career.machineValue(s) === mv, 'no windfall: the machines are worth what they cost (loan limit ' + lim + ')');
  const res2 = Career.rescueTerms(Object.assign(JSON.parse(JSON.stringify(s)), { money: -400000 }));
  ok(JSON.stringify(res2.sold.map(x => x.v)) === JSON.stringify(res.sold.map(x => x.v)), 'no windfall in a rescue sale');
  const to2 = Career.tierOffer(s); ok(to2 && to2.next.id === 4 && to2.trade > TIERS[3].price * 0.34 && to2.trade < TIERS[3].price * 0.8, 'trade-in of the PE-1200 at what it cost; the PE-1500 is offered');
  const u = UPGRADES.find(u => u.id === 'vfd'); ok(Career.priceOf(s, u) === u.price * 6, 'a new purchase pays the new price (×6)');
  s.up.vfd = true; ok(Career.machineValue(s) > mv + u.price * 0.6 * 5, 'something bought after the upgrade is worth its new price');
  ok(s.veteran && s.veteran.totalT === 123456 && s.cos.own.includes('bronze'), 'Veteran badge and Founder\'s bronze');
  ok(Career.upgradeEcon(s) === 'no' && s.econ === 6, 'one way: a second upgrade does nothing');
  ok(!Career.whatsNewDue(s), 'no What\'s new after the upgrade');
  ok(Career.buyPaint(s, 'bronze') === 'ok' && s.cos.paint === 'bronze', 'the bronze paint is free for a Veteran');
  const o = oldSave(Career); o.econ = 1; ok(Career.buyPaint(o, 'bronze') === 'no', 'and not for sale to anyone else');
}

// ---------- 4. the grand project and the stars ----------
{
  const s = oldSave(Career, 3); s.econ = 1; s.stats.totalT = 150000;
  ok(Career.grandT(s) === 200000 && Career.starDays(s).join() === '220,320', 'old economy: 200,000 t, stars 220/320');
  Career.upgradeEcon(s);
  ok(Career.grandT(s) === 2000000 && Career.grandT(s, true) === 1200000 && Career.starDays(s).join() === '360,520', 'upgraded: 2,000,000 t (1,200,000 at a new quarry), stars 360/520');
  s.stats.totalT = 1999999; Career.endDay(s, fakeD(0.1), null); ok(!s.grand, 'not offered under 2,000,000 t (everything delivered counts)');
  s.stats.totalT = 2000000; Career.endDay(s, fakeD(0.1), null); ok(s.grand && s.grand.state === 'offered', 'offered at 2,000,000 t in total');
  // offered before the upgrade, under the new target: withdrawn until the tonnes are there
  const w = oldSave(Career, 3); w.econ = 1; w.stats.totalT = 210000; Career.endDay(w, fakeD(10), null);
  ok(w.grand && w.grand.state === 'offered' && w.offers.some(o => o.grand), 'old economy: offered at 210,000 t');
  Career.upgradeEcon(w); ok(!w.grand && !w.offers.some(o => o.grand), 'upgraded under 2,000,000 t: the offer is withdrawn');
  // active (accepted) before the upgrade: stays
  const a = oldSave(Career, 3); a.econ = 1; a.stats.totalT = 210000; Career.endDay(a, fakeD(10), null); Career.acceptOffer(a, a.offers.find(o => o.grand).id);
  Career.upgradeEcon(a); ok(a.grand.state === 'active' && a.contracts.filter(c => c.grand).length === 3, 'a grand project in progress stays');
  // delivered before the upgrade: kept with its stars, Grand Project II at 2,000,000 t
  const d = oldSave(Career, 3); d.econ = 1; d.stats.totalT = 400000; d.grand = { state: 'done', end: 151 }; d.goals.done.grand = 151; d.finalShown = 1; d.day = 300; d.stats.days = 299;
  const SD0 = Career.starDays(d), stars0 = 150 <= SD0[0] ? 3 : 150 <= SD0[1] ? 2 : 1;
  Career.upgradeEcon(d);
  ok(d.goals.done.grand === 151 && d.finalStars === stars0 && d.finalDays === 150, `delivered grand project kept, with its ${stars0} stars (150 working days on the old limits)`);
  ok(d.grand2 && d.grand2.target === 2000000 && Career.goalsOf(d).some(g => g.id === 'grand2') && Career.nextGoal(d).id !== 'grand', 'Grand Project II is the new goal, at 2,000,000 t');
  ok(Career.quarryMoves(d).length > 0, 'new quarries are still open');
  Career.endDay(d, fakeD(10), null); ok(!d.grand2.active, 'Grand Project II not offered under 2,000,000 t');
  d.stats.totalT = 2000000; Career.endDay(d, fakeD(10), null);
  ok(d.grand2.active && d.offers.filter(o => o.grand).length === 3 && d.offers.some(o => /phase II/.test(o.job)), 'Grand Project II offered at 2,000,000 t: three lots, phase II');
  ok(Career.quarryMoves(d).length > 0, 'quarries stay open while phase II runs');
  Career.acceptOffer(d, d.offers.find(o => o.grand).id);
  for (const c of d.contracts.filter(c => c.grand)) c.made = c.t;
  const rep = Career.endDay(d, fakeD(10), null);
  ok(d.grand2.done && d.grand.state === 'done' && rep.lines.some(l => /Grand Project II/.test(l[0])), 'phase II delivered: done, with a completion bonus');
  Career.checkGoals(d, null); ok(d.goals.done.grand2, 'the Grand Project II milestone is reached');
  // econ 6 company that delivers its first grand project: phase II a million tonnes on
  const n = Career.newGame('N'); n.tier = 3; n.up.sikt = n.up.kjegle = true; n.stats.totalT = 2000000; Career.endDay(n, fakeD(10), null); Career.acceptOffer(n, n.offers.find(o => o.grand).id);
  for (const c of n.contracts.filter(c => c.grand)) c.made = c.t; Career.endDay(n, fakeD(10), null);
  ok(n.grand.state === 'done' && n.grand2 && n.grand2.target === 3000000, 'econ 6: after the first grand project, phase II at 3,000,000 t');
}

// ---------- 5. What's new: once, only for old companies ----------
{
  const s = oldSave(Career); s.econ = 1;
  ok(Career.whatsNewDue(s), 'old company that has played: due');
  s.whatsNew6 = 'seen'; ok(!Career.whatsNewDue(s), 'not again once seen');
  const k = oldSave(Career); k.econ = 1; Career.keepEcon(k); ok(!Career.whatsNewDue(k) && k.econ === 1 && !k.veteran, '"Keep it as it is": nothing changes, not shown again');
  const z = oldSave(Career); z.econ = 1; z.stats.days = 0; ok(!Career.whatsNewDue(z), 'an old company that never played a shift: not due');
  const b = oldSave(Career); b.econ = 1; b.over = true; ok(!Career.whatsNewDue(b) && Career.upgradeEcon(b) === 'no', 'a bankrupt company: not due, cannot upgrade');
}
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
