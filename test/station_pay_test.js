// The money of the machines the player runs himself (docs/STATIONS.md): nobody loses, old and damaged saves are safe, purchases.
// The same companies run on the code before (git BASE, default 353a970) and on this code: every report and save must be byte-identical
// for a player who never opens a machine. node test/station_pay_test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process'), load = require('./load');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
const BASE = process.env.BASE || '353a970', FILES = ['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js'];
function loadFrom(files, read) {
  let seed = 1; const M = Object.create(Math); M.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const D0 = Date; class FD extends D0 { constructor(...a) { super(...(a.length ? a : [1765000000000])); } static now() { return 1765000000000; } }
  const store = {}, ctx = { console, Math: M, Date: FD, performance: { now: () => 0 }, Set, Map, JSON, Object, Array, Infinity, NaN, isFinite, parseInt, parseFloat, Number, String, Boolean, Error, localStorage: { getItem: (k) => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } } };
  vm.createContext(ctx); vm.runInContext(files.map(read).join('\n') + '\n;this.__x = { Career, UPGRADES, TIERS, Stations: typeof Stations === "undefined" ? null : Stations };', ctx);
  return Object.assign(ctx.__x, { reseed: (n) => { seed = n; }, store });
}
const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
const NEW = loadFrom(load.all(), src), OLD = loadFrom(FILES, f => cp.execSync(`git show ${BASE}:src/${f}`, { cwd: path.join(__dirname, '..'), maxBuffer: 1 << 26 }).toString());
const { Career, UPGRADES, Stations } = NEW;
const H = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0];
const fakeD = (t, more) => Object.assign({ tonnes: t, kg: t * 1000, hist: H.map(v => v * t), byMat: { granitt: t * 0.6, gneis: t * 0.35, jord: t * 0.05 }, kWh: t * 1.2, crushes: 9, blows: 1, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: t * 1.05, dumps: 3, jamT: 0, oversizeIn: 0, runT: 100, idleT: 0, leftT: 0 }, more || {});
const KITS = [{}, { sikt: true }, { sikt: true, kjegle: true }, { sikt: true, hsi: true, vsi: true }, { sikt: true, kjegle: true, cone: 1, power: true, screen2: true, wash: true, vsi: true, lines: 2 }, { sikt: true, kjegle: true, cone: 2, power: true, screen2: true, rail: true, stockloader: true, grapple: true, lines: 2 }];
function company(C, econ, tier, kit) { const s = C.newGame('Granite & Co'); s.econ = econ; s.seed = 4242 + tier; s.day = 40; s.tier = tier; Object.assign(s.up, { breaker: 1, loader: 1 }, kit); s.money = 9e5; s.rep = 62; s.css = [70, 110, 150, 200, 225][tier]; s.prodAvg = [300, 800, 2400, 4000, 7000][tier]; s.stats.days = 39; s.stats.totalT = 60000; s.lastHist = H.slice(); return s; }
function days(X, econ, tier, kit, n = 12) {
  const out = [], s = company(X.Career, econ, tier, kit); X.reseed(77); X.Career.genOffers(s);
  for (let d = 0; d < n; d++) { for (const o of s.offers.slice(0, 2)) X.Career.acceptOffer(s, o.id); X.Career.grease(s); const t = s.prodAvg * (0.8 + 0.1 * (d % 5)); out.push(X.Career.forecast(s)); const D = fakeD(t); D.dayF = d % 3 ? 1 : 0.4; const r = X.Career.endDay(s, D, null); X.Career.goalsAfterShift(s, r); out.push(JSON.stringify(r), X.Career.advice(s, r, fakeD(t))); }
  out.push(JSON.stringify(s), X.Career.loanLimit(s), JSON.stringify(X.Career.rescueTerms(s))); return out.join('\n');
}
{ let n = 0, bad = 0; for (const econ of [1, 6]) for (let tier = 0; tier < (econ > 1 ? 5 : 4); tier++) for (let kit of KITS) { n++; if (tier < 2) { kit = Object.assign({}, kit); delete kit.grapple; }   /* no grapple before the PE-900 then */ if (days(NEW, econ, tier, kit) !== days(OLD, econ, tier, kit)) bad++; } ok(!bad, `${n} companies, 12 shifts each, no machine opened: reports, saves, forecasts and tips byte-identical with ${BASE}`); }
{ // opened, but hardly run: the same money
  const a = company(Career, 6, 2, KITS[2]), b = company(Career, 6, 2, KITS[2]); NEW.reseed(5); const ra = Career.endDay(a, fakeD(2000), null); NEW.reseed(5); const rb = Career.endDay(b, fakeD(2000, { sta: { cone: { t: 30, g: 0, kg: 10 } } }), null);
  ok(JSON.stringify(ra) === JSON.stringify(rb), 'a cone that was opened but not run well costs nothing');
}
{ // the bonus of a secondary
  for (const [name, id, kit] of [['cone 800', 'cone', KITS[2]], ['impact crusher', 'hsi', KITS[3]], ['VSI', 'vsi', KITS[3]], ['cone 600 kW', 'cone', KITS[5]]]) {
    const run = (g) => { const s = company(Career, 6, 2, kit); s.stock = { f816: 900 }; NEW.reseed(5); const m = s.money, D = fakeD(2000, g == null ? {} : { sta: { [id]: { t: g, g, kg: 1 } } }), p = Career.stationPay(s, D), r = Career.endDay(s, D, null); return { net: s.money - m, r, p }; };
    const z = run(null), h = run(37.5), f = run(75), o = run(5000), line = f.r.lines.find(l => /run well by you/.test(l[0]));
    ok(z.p.length === 0 && line && Math.abs(f.net - z.net - line[1]) < 0.01 && f.p[0].bonus === line[1] && Math.abs(h.p[0].bonus * 2 - line[1]) <= 2 && o.p[0].bonus === line[1], `${name}: ${line && line[0]} +${line && line[1]} (${(100 * line[1] / z.r.income).toFixed(1)} % of the income that day), half of it for half the time, never more`);
    ok(line[1] <= z.r.income * 0.1, '   and within a tenth of the day');
  }
}
{ // damaged tallies
  let bad = 0; const want = JSON.stringify((() => { const s = company(Career, 6, 2, KITS[2]); NEW.reseed(5); return Career.endDay(s, fakeD(2000), null); })());
  for (const sta of [null, 5, 'x', [], { cone: null }, { cone: 7 }, { cone: { t: 'a', g: 'b' } }, { cone: { t: NaN, g: Infinity } }, { cone: { g: 60 } }, { cone: { t: 50, g: -9 } }, { gyr: { t: 60, g: 60 } }, { __x: { t: 60, g: 60 } }]) { const s = company(Career, 6, 2, KITS[2]); NEW.reseed(5); if (JSON.stringify(Career.endDay(s, fakeD(2000, { sta }), null)) !== want) { bad++; console.log('  ', JSON.stringify(sta)); } }
  ok(!bad, 'damaged tallies, or tallies of a machine that is not owned, pay nothing and stop nothing');
}
// ---------- lines ----------
const IDS = Object.keys(Career.LINES);
ok(IDS.every(id => Stations.get(id) || Career.offer(company(Career, 6, 4, KITS[5]), id).state === 'no'), 'machines that are not in this build are not for sale: ' + (IDS.filter(id => !Stations.get(id)).join(', ') || 'all are in'));
ok(IDS.every(id => !Stations.get(id) || Career.offer(company(Career, 6, 4, KITS[5]), id).state === 'soon'), 'and those that are in it are not open yet'); Stations.OPEN = ['cone', 'hsi', 'vsi', ...IDS];   // from here as in a release where they are
for (const id of IDS) if (!Stations.get(id)) Stations.add({ id, owned: (s) => !!s.up[id] });
{
  const buyable = (e, t) => { const s = company(Career, e, t, {}); return IDS.filter(id => UPGRADES.find(u => u.id === id).req(s)).join(' '); };
  ok([0, 1, 2, 3, 4].every(t => buyable(6, t) === 'mill sizer rolls gyr') && [0, 1, 2, 3].every(t => buyable(1, t) === 'mill'), 'for sale: all four with any jaw, from the first day; on the original economy only the mill'); let last = 99;
  for (const [id, tier, econ] of [['mill', 2, 1], ['mill', 2, 6], ['sizer', 3, 6], ['rolls', 3, 6], ['gyr', 4, 6]]) {
    const s = company(Career, econ, tier, {}), u = UPGRADES.find(x => x.id === id), p = Career.priceOf(s, u); s.money = p - 1; ok(Career.buyUpgrade(s, id) === 'money' && !s.up[id], `${id}: ${p} (econ ${econ})`);
    s.money = p + 5; const v0 = Career.machineValue(s); ok(Career.buyUpgrade(s, id) === 'ok' && s.money === 5 && Career.owned(s, id) && Career.buyUpgrade(s, id) === 'no' && Career.machineValue(s) > v0, '   bought once, and worth something to the bank');
    const c = company(Career, econ, tier, {}); s.money = c.money; const D = (x) => fakeD(1000, x);
    const day = (s0, x) => { const q = JSON.parse(JSON.stringify(s0)); NEW.reseed(5); const m = q.money; Career.endDay(q, D(x), null); return Math.round(q.money - m); };
    const n0 = day(c), n1 = day(s), n2 = day(s, { sta: { [id]: { t: 150, g: 150 } } }), n3 = day(s, { dayF: 0.02 });
    ok(p / (n1 - n0) >= 40 && p / (n1 - n0) <= Math.min(55, last + 0.1) && (last = p / (n1 - n0)) && Math.abs((n2 - n0) / (n1 - n0) - 1.4) < 0.01, `   pays ${n1 - n0} a shift by itself (${(p / (n1 - n0)).toFixed(1)} shifts to pay it back), ${n2 - n0} when run well (${(p / (n2 - n0)).toFixed(1)})`);
    ok(n3 - n0 <= (n1 - n0) * 0.03, '   a shift ended at once earns no day of it');
  }
}
{ // the upgrade of the economy: no windfall
  const s = company(Career, 1, 1, {}); s.tier = 2; s.up.mill = true; const d1 = Career.lineDay(s, 'mill'); s.whatsNew6 = 'kept'; Career.upgradeEcon(s); ok(s.econ === 6 && Career.lineDay(s, 'mill') === d1, `a mill bought on the old economy earns ${d1} after the upgrade too`);
  delete s.up.mill; s.money = 1e7; Career.buyUpgrade(s, 'mill'); ok(Career.lineDay(s, 'mill') === d1 * 6, 'one bought at the new price earns the new income');
}
{ // rescue
  const s = company(Career, 6, 3, KITS[5]); for (const id of IDS) s.up[id] = true; s.money = -9e6; s.over = true; const R = Career.rescueTerms(s); Career.rescue(s); ok(R.sold.length && R.sold.every(x => !Career.owned(s, x.u.id) || x.u.id === 'line'), `rescue sells ${R.sold.map(x => x.u.id).join(', ')}`); Career.endDay(s, fakeD(500), null);
}
// ---------- saves ----------
{
  const put = (s) => { NEW.store.rc_save_v5 = typeof s === 'string' ? s : JSON.stringify(s); delete NEW.store['rc_save_v5.prev']; return Career.load(); };
  const s = company(Career, 6, 2, KITS[2]); let l = put(s); ok(l && !('sta' in l) && Career.VERSION === 5, 'a save without machines run stays without; version 5');
  s.sta = { set: { cone: { size: 0, css: 18 } }, seen: { cone: 1 } }; l = put(s); ok(JSON.stringify(l.sta) === JSON.stringify(s.sta), 'settings come back');
  let bad = 0; for (const v of [null, 3, 'x', [], {}, { set: 4 }, { set: [], seen: 'x' }, { set: { cone: 5, x: null, 'a b': {} }, seen: { cone: 1, '<b>': 1 } }, { set: { cone: { a: 'x'.repeat(5000) } } }]) { s.sta = v; l = put(s); if (!l || (l.sta && (Array.isArray(l.sta.set) || Object.values(l.sta.set).some(x => typeof x !== 'object' || !x) || JSON.stringify(l.sta).length > 100))) { bad++; console.log('  ', JSON.stringify(v).slice(0, 80), JSON.stringify(l && l.sta)); } }
  ok(!bad, 'damaged machine settings are dropped, the company is kept');
  // two quarries
  s.sta = { set: { cone: { size: 0, css: 18 } }, seen: { cone: 1 } }; s.up.mill = true; s.tier = 3; s.up.lines = 1; s.up.truck2 = true; s.money = 1e9; s.contracts = []; ok(Career.buyQuarry(s, 1) === 'ok' && Career.switchQuarry(s, 1) === 'ok' && !s.up.mill && !s.sta.set.cone && s.sta.seen.cone === 1, 'another quarry: its own machines and settings, the help is not shown again');
  l = put(s); ok(l && l.estate.parked[0].sta.set.cone.css === 18, 'the settings wait at the first one'); Career.switchQuarry(l, 0); ok(l.up.mill && l.sta.set.cone.css === 18, 'and are there on return'); l.estate.parked[1].sta = 'x'; ok(put(l) && true, 'damaged at a parked quarry: still readable');
  const D = fakeD(100, { sta: { mill: { t: 5, g: 4, kg: 9 } }, dayF: 0.5 }); Career.storeShift(l, { t: 0.5, D }); const cp1 = Career.loadShift(l); ok(cp1 && cp1.D.sta.mill.g === 4 && cp1.D.dayF === 0.5, 'the checkpoint of a shift keeps the time at the machines');
}
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
