// What belongs to which crusher: a company that owns everything goes from the PE-1500 down to the PE-400 and back, and all it sees fits the jaw in use.
// Then real shifts, untouched on AUTO with the feeder at 3 and a man at the breaker: no jaw starves, none is flooded, the trucks never stand waiting for nothing.
// Nothing to crush: no stone on the feeder or in the jaw (the report counts the same). Chamber empty: none between the plates; only the truck made for the jaw is held to that,
// and with the coarsest rock a quarter is allowed: blocks lean on each other over the mouth, with a full feeder behind them, until the breaker has them.
// node test/fit_test.js          the books, and each jaw with each truck on its finest and its coarsest plan (some minutes)
// FULL=1 every plan · BOOKS=1 only the books · node test/fit_test.js 0,1 only these jaws · SECS=150 a whole shift each
const load = require('./load'), L = load(load.all()), { Career: C, Sim, Machine, TIERS, UPGRADES, MATS } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const J = (x) => JSON.parse(JSON.stringify(x)), AVG = [330, 800, 2400, 4000, 6500], n = (v) => Math.round(v).toLocaleString('en-US');
const day = (s, t, o) => Object.assign({ tonnes: t, hist: C.gradingAt(s, s.css).map(v => v * t), byMat: { gneis: t }, kWh: t * 0.25, crushes: 9, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: t, jamT: 0, scrap: 0, runT: 140, dumps: 9, leftT: 0 }, o);
function rich(lines = 2) {
  const s = C.newGame('Rich & Co'); Object.assign(s, { day: 118, seed: 77, rep: 90 }); s.stats.totalT = 1e6; s.stats.days = 117; s.grand = { state: 'done', day: 90 };
  for (let t = 1; t < 5; t++) { s.money = 1e10; if (C.buyTier(s, t, true) !== 'ok') throw Error('tier ' + t); }
  for (const u of UPGRADES) if (!['hsi', 'line'].includes(u.id)) C.buyUpgrade(s, u.id); for (let i = 0; i < lines; i++) C.buyUpgrade(s, 'line');
  s.prodAvg = AVG[4]; for (const k in s.jaws) s.jaws[k].prodAvg = AVG[k]; s.money = 5e7; return s;
}
if (!process.argv[2] || process.env.BOOKS) {
  const s = rich(), WALK = [3, 2, 1, 0, 1, 2, 3, 4], loan = C.loanLimit(s), dem = C.demand(s, 'f816', s.day), left = { 4: s.offers.map(o => o.t) }, fc = { 4: C.forecast(s) }, F = s.up.lines; let e = [];
  s.css = 300; s.carryT = 60; s.lastMain = 'f816'; s.vbelt = 0.61; s.spareToggle = 3; s.armourSort = 'over';
  for (const t of WALK) { const from = s.tier, offers = s.offers.length; if (C.useJaw(s, t) !== 'ok') e.push('no ' + t);
    if (C.loanLimit(s) !== loan) e.push(`loan limit ${from}→${t}`); if (C.demand(s, 'f816', s.day) !== dem) e.push('market ' + t); if (s.up.lines !== F) e.push('lines');
    if (Sim.truck(s) !== [0, 1, 2, 3, 3][t]) e.push('truck ' + t); if (t < 4 && (s.carryT || s.vbelt === 0.61)) e.push('wear or rock of the big one on ' + t); if (!(s.css >= TIERS[t].css[0] && s.css <= TIERS[t].css[1])) e.push('css ' + t);
    for (const o of s.offers) { if (o.need || o.key === 'armour') continue; const k = C.checklist(s, o); if (!s.up.lines && o.t > C.paceT(s) * (o.days + 1) * 3) e.push(`request of ${o.t} t on ${TIERS[t].name}`); void k; }
    const ids = s.offers.concat(s.contracts).map(o => o.id); if (new Set(ids).size !== ids.length) e.push('two with the same number'); if (left[t] && s.offers.map(o => o.t).slice(0, left[t].length).join() !== left[t].join()) e.push('other requests the second time ' + t); left[t] = s.offers.map(o => o.t); fc[t] = C.forecast(s); void offers; }
  ok(!e.length, 'down and up again: the loan limit, the market and the lines stay, each jaw has its own truck, wear, rock on the feeder and requests ' + [...new Set(e)].slice(0, 5).join(' | '));
  ok(s.css === 300 && s.carryT === 60 && s.lastMain === 'f816' && s.vbelt === 0.61 && s.spareToggle === 3, 'the PE-1500 is as he left it');
  ok([0, 1, 2, 3].every(t => fc[t] <= fc[t + 1]) && fc[0] > 0, 'an ordinary day with two lines, small to big: $' + [0, 1, 2, 3, 4].map(t => n(fc[t])).join(' · $'));
  const q = rich(0), f0 = []; for (const t of [4, 3, 2, 1, 0]) { C.useJaw(q, t); f0[t] = C.forecast(q); } ok([0, 1, 2, 3].every(t => f0[t] < f0[t + 1]), 'and without them: $' + f0.map(n).join(' · $'));
  // requests of a size this jaw can do
  { const r = rich(0), sz = []; for (const t of [4, 3, 2, 1, 0]) { C.useJaw(r, t); r.day++; r.offers = []; C.genOffers(r); const L = r.offers.filter(o => !o.need && !o.frameOf); sz[t] = Math.max(...L.map(o => o.t)); if (!r.offers.some(o => C.canFinish(r, o))) e.push('nothing he can do on ' + t); r.day--; } ok(!e.length && sz[0] < sz[4] / 4, 'the biggest request by jaw: ' + sz.map(n).join(' · ') + ' t ' + e); }
}
if (!process.argv[2] || process.env.BOOKS) {
  // goals, the grand project, a second quarry: what he owns counts, not what he uses today
  const s = C.newGame('Goals'); s.money = 1e10; C.buyTier(s, 4); C.buyTier(s, 0 + 1); C.useJaw(s, 1); const g = C.checkGoals(s, null).map(x => x.id); ok(['tier1', 'tier2', 'tier3', 'tier4'].every(x => g.includes(x)), 'the PE-1500 in the yard ticks off the crusher goals'); C.useJaw(s, 4); ok(!C.checkGoals(s, null).some(x => /^tier/.test(x.id)), '   once');
  const r = rich(), big = J(r); C.useJaw(r, 0); r.stats.totalT = big.stats.totalT = 3e6; ok(C.developed(r) && C.needsForQuarry(r).every(x => x[1]), 'ready for a second quarry with the PE-400 in use');
  r.grand = null; const D = day(r, 300); C.endDay(r, D, null); const lots = r.offers.filter(o => o.grand); ok(lots.length === 3 && lots.every(o => o.t > 5000) && r.tier === 0, 'the grand project comes, in the size of the company: ' + lots.map(o => n(o.t)).join(', ') + ' t'); C.useJaw(r, 4); ok(r.offers.filter(o => o.grand).length === 3, '   and stays on the desk when the jaw is changed');
  // extra lines: on with the size of the big one, with its truck and power, and the bill for them
  const a = rich(), b = J(a), one = (x, t) => { const m = x.money; const rep = C.endDay(x, day(x, t), null); return { l: rep.linesT, net: rep.netDay, m }; }; const A = one(a, AVG[4]); C.useJaw(b, 0); const B = one(b, AVG[0]); ok(B.l > A.l * 0.7 && B.l < A.l && B.net < A.net && B.net > 0, `two lines: ${n(A.l)} t beside the PE-1500, ${n(B.l)} t beside the PE-400; the day $${n(A.net)} and $${n(B.net)}`);
  // a day at the cone does not know which jaw stands in the pit
  const cone = (t) => { const x = rich(); x.stock.f63120 = 9000; if (t !== 4) C.useJaw(x, t); x.at = 'cone'; return C.coneDay(x).prod; }; ok(JSON.stringify(cone(4)) === JSON.stringify(cone(0)), 'the same day at the cone with the PE-400 as with the PE-1500 in use');
}
if (!process.argv[2] || process.env.BOOKS) {
  // the shop
  const s = C.newGame('Shop'); s.money = 1e10; const U = (id) => UPGRADES.find(u => u.id === id); ok(/do not have/.test(U('loader4').note(s)) && /do not have/.test(U('loader3').note(s)), 'a 60 t hauler with only a PE-400: told before he buys'); C.buyTier(s, 4, true); ok(!U('loader4').note(s), '   with the PE-1500 in use: nothing to say'); C.useJaw(s, 0); ok(/A smaller crusher/.test(U('loader4').note(s)), '   with the PE-400 in use: told which it works with');
  ok(C.offer(s, 'hydro').state === 'jaw' && C.offer(s, 'mobile').state === 'jaw' && C.buyUpgrade(s, 'hydro') === 'no' && !s.up.hydro, 'hydraulics and tracks are not sold to a PE-400 for nothing'); C.buyTier(s, 1, true); ok(C.offer(s, 'hydro').price === 240000 * 6, '   the PE-600 pays its own price'); C.buyUpgrade(s, 'hydro'); C.buyUpgrade(s, 'mobile'); C.useJaw(s, 0); ok(!s.up.hydro && !s.up.mobile, '   and keeps them'); C.useJaw(s, 1); ok(s.up.hydro && s.up.mobile, '   when it comes back');
  C.useJaw(s, 0); C.buyUpgrade(s, 'loader4'); C.buyUpgrade(s, 'grapple'); ok(/Nothing to do/.test(U('grapple').note(s)) && /tractor/.test(U('loader2').note(s)), 'the grapple and the 25 t truck say that they stand still');
  const f = C.offer(s, 'T2'); ok(f.trade && f.trade.id === 'T0', 'the part exchange is for the jaw in use');
}
if (!process.argv[2] || process.env.BOOKS) {
  // orders he has taken: the other jaw that can do them; a kept shift; grease; the day before; a damaged save; the upgrade
  const s = C.newGame('Orders'); s.money = 1e10; s.day = 40; s.stats.days = 39; s.prodAvg = 330; C.buyTier(s, 3, true); s.prodAvg = 4000; s.contracts = [{ id: 6, cust: 'A', job: 'b', key: 'k063', t: 300, price: 150, days: 4, due: 44, made: 0 }, { id: 5, cust: 'A', job: 'b', key: 'k0250', t: 9000, price: 150, days: 4, due: 44, made: 0 }];
  let k = C.checklist(s, s.contracts[0]); ok(k.next.jaw === 0, '0/63 with the PE-1200: ' + k.next.text); C.useJaw(s, 0); k = C.checklist(s, s.contracts[1]); ok(k.next.jaw === 3 && C.checklist(s, s.contracts[0]).next.jaw === undefined, '9,000 t with the PE-400: ' + k.next.text);
  const cp = { D: day(s, 100), t: 0.5, carry0: 0 }; cp.jaw = 3; const back = C.shiftJaw(s, cp); ok(s.tier === 3, 'a shift left with the PE-1200 is settled with it'); C.endDay(s, cp.D, null); back(); ok(s.tier === 0 && s.prodAvg === 330 && s.jaws[3].prodAvg < 4000, '   and the PE-400 is back, with its own average'); ok(C.shiftJaw(s, { D: {} })() === undefined && s.tier === 0, '   one from before says nothing about the jaw');
  s.lastGrease = s.day - 1; s.greased = true; const lg = s.day - s.lastGrease; C.useJaw(s, 3); ok(!s.greased, 'grease on one is not grease on the other'); s.day += 10; C.useJaw(s, 0); ok(s.day - s.lastGrease === lg && s.greased, 'ten days in the yard: still greased'); const rep = C.endDay(s, day(s, 200), null); ok(rep.prevT === null || rep.prevT < 1000, 'the arrow in the report compares with the same jaw');
  const t = J(s); t.jaws[3].offers = 'x'; t.jaws[3].carryT = 'q'; t.jaws[3].bench = 5; t.jaws[7] = {}; t.estate = { cur: 0, net: [], mgr: 0, parked: { 1: J(Object.assign({}, s, { estate: undefined })) } }; t.estate.parked[1].jaws = { 9: {}, 3: 5 }; const store = {}; globalThis.localStorage = { getItem: (a) => a in store ? store[a] : null, setItem: (a, v) => { store[a] = String(v); }, removeItem: (a) => { delete store[a]; } }; store[C.KEY] = JSON.stringify(t);
  const h = C.load(); ok(h && h.jaws[3] && !h.jaws[3].offers && !h.jaws[3].carryT && !h.jaws[7] && !h.estate.parked[1].jaws && C.useJaw(h, 3) === 'ok' && h.offers.length > 0, 'a damaged yard is put right, here and in the other quarries');
  const old = C.newGame('Old'); old.econ = 1; old.money = 1e9; old.stats.days = 30; C.buyTier(old, 2, true); const l1 = C.loanLimit(old); C.upgradeEcon(old); ok(C.loanLimit(old) === l1, 'the upgrade to the longer economy makes no jaw in the yard worth more'); C.useJaw(old, 0); ok(C.loanLimit(old) === l1, '   whichever is in use');
}
// ---------- shifts ----------
const TOP = [230, 370, 560, 560, 560];
function shift(tier, own, plan, secs, seed) {
  const s = C.newGame('T'); Object.assign(s, { tier, day: 30, seed: 12, css: (TIERS[tier].css[0] + TIERS[tier].css[1]) / 2, feedLv: 3, blastPlan: plan }); Object.assign(s.up, { loader: own, truck2: true, blast: true, breaker: 2, hydro: tier > 0 });
  const q = new Sim(s, { seed, weather: { kind: 'sun', wet: 0, wind: 0.3 } }), dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b), pick = () => { let r = q.rng() * W; for (const k in dep) if ((r -= dep[k]) <= 0) return MATS[k]; return MATS.gneis; }, G = Machine.G, dt = 1 / 120;
  q.haul = Sim.haulTime(s); q.start(); let run = 0, empty = 0, idle = 0, max = 0, wait = 0, worst = 0, loads = 0, blow = 0, k = 0, c = 0, low = false, hollow = 0;
  while (q.time < secs) {
    if (q.m.state === 'run' && !q.loader.busy && q.loader.cd <= 0 && q.feederRoom()) { const it = q.truckLoad(pick, Sim.blastSpec(s)); if (it.length) { q.callLoader(it, false); loads++; } }
    if (q.m.state === 'trip' && q.m.timer <= 0) q.clearChamber(); if (q.m.state === 'stop') q.start();
    // the man at the breaker: what lies across the mouth, and what is too big for it
    let b = q.bridging(); if (!b) { let m = TIERS[tier].feed * 0.95; for (const x of q.rocks) if (!x.rock.steel && !x.rock.passed && x.y < G.TOP + 60 && x.rock.De > m && q.breakerReach(x.x, x.y)) { m = x.rock.De; b = x; } }
    // and an arch: nothing in the chamber for three seconds, with stones leaning on each other over the mouth
    if (++c % 12 === 0) { let A = 0; for (const x of q.rocks) if (!x.rock.passed && x.x < G.FX + 10 && x.y > G.TOP - 80 && x.y < G.BOT - 60) A += x.rock.A; low = !A; hollow = A < G.GAPE * G.GAPE * 0.04 ? hollow + dt * 12 : 0; }
    if (!b && hollow > 3) for (const x of q.rocks) if (!x.rock.steel && !x.rock.passed && x.x > G.FX - G.GAPE && x.x < G.FEED.x0 + 60 && x.y < G.TOP + 60 && (!b || x.y > b.y)) b = x;
    if (b) { blow += dt; if (blow > 1.12) { blow = 1; k++; q.breakerBlow(b.x + ((k * 7) % 5 - 2) * b.rock.rad * 0.12, b.y - 4 - (k % 3) * b.rock.rad * 0.15); } } else blow = 0;
    q.step(dt); q.fx.length = 0; max = Math.max(max, q.rocks.length);
    if (q.time > 12 && q.m.state === 'run') { run++; if (low) empty++; if (!q.loader.busy && !q.rocks.some(b => !b.rock.passed && !b.rock.steel)) idle++; wait = !q.loader.busy && q.rocks.length < (Sim.ROOM[tier] || 260) * 0.6 ? wait + dt : 0; worst = Math.max(worst, wait); }
  }
  return { empty: empty / Math.max(1, run), idle: idle / Math.max(1, run), max, worst, loads, t: q.D.tonnes, trips: q.D.trips };
}
if (!process.env.BOOKS) for (const t of (process.argv[2] || '0,1,2,3,4').split(',').map(Number)) {
  const plans = Object.keys(Sim.BLAST).filter(p => Sim.BLAST_FOR[p] <= t), use = process.env.FULL ? plans : [plans[0], plans[plans.length - 1]], seen = {};
  for (let own = 0; own < 4; own++) { const tr = Sim.truck({ tier: t, up: { loader: own } }); if (seen[tr]) continue; seen[tr] = 1;   // (what a bigger one he owns gives this jaw is the same shift)
    for (const p of use) { const r = shift(t, own, p, +(process.env.SECS || (t ? 80 : 150)), +(process.env.SEED || 7)); const best = own === [0, 1, 2, 3, 3][t]; ok(r.idle < 0.08 && (!best || r.empty < (/coarse/.test(p) ? 0.25 : 0.08)) && r.max <= TOP[t] && r.worst < 25 && r.loads > 1, `${TIERS[t].name}, ${['tractor', '25 t', '40 t', '60 t'][tr]}, ${p}: nothing to crush ${(r.idle * 100).toFixed(1)} %, chamber empty ${(r.empty * 100).toFixed(1)} %, at most ${r.max} stones, ${r.loads} loads, longest wait with room ${r.worst.toFixed(0)} s, ${n(r.t)} t, ${r.trips} trips`); } }
}
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
