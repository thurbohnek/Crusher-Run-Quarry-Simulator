// Shared by i18n_scan.js and i18n_test.js: companies at different stages, a page with a language, and a tour of the screens.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const HTML = path.join(__dirname, '..', 'rock-crusher.html');

function mid(name = 'Granite & Co') {
  const s = Career.newGame(name); s.seed = 7; s.day = 30; s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.css = 110; s.prodAvg = 900; s.stats.days = 29; s.stats.totalT = 30000;
  s.hist = [{ day: 28, t: 850, net: 30000, money: 460000 }, { day: 29, t: 900, net: 40000, money: 500000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; s.lastCss = 110; s.money = 500000; s.lastMain = 'f816'; s.lastFI = 19;
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = { tip1: 3, crush5: 3, feed: 3, sledge: 3, shift1: 1, order1: 2, deliver1: 4, week: 10, tier1: 12, sikt: 14, t5000: 15, tier2: 20, kjegle: 25 };
  s.stock = { f816: 120, f04: 2400.4 }; s.spareToggle = 1; s.wearM = [0.1, 0.4, 0.8]; s.wearF = [0.2, 0.3, 0.5]; s.vbelt = 0.2;
  s.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: 30, bid: null };
  s.offers = [{ id: 1, cust: 'Baker & Sons Builders', job: 'Frame agreement: 400 t every week for 4 weeks', key: 'f816', t: 1600, price: 160, days: 20, made: 0, frameOf: { tw: 400, weeks: 4 } },
    { id: 2, cust: 'City Asphalt Works', job: 'aggregate for asphalt', key: 'f48', t: 600, price: 220, days: 5, made: 0, fi: 20 }];
  s.contracts = [{ id: 11, cust: 'Riverside Council', job: 'water main trench', key: 'f1632', t: 1200, price: 190, days: 3, due: 31, made: 300 },
    { id: 12, cust: 'Valley Council', job: 'footpath and cycle track', key: 'f04', t: 300, price: 120, days: 2, due: 30, made: 10 }, { id: 13, cust: 'Private customer', job: 'car park', key: 'k090', t: 500, price: 120, days: 2, due: 28, made: 10 }];
  s.frames = [{ id: 99, cust: 'Stonebridge Construction', key: 'f816', tw: 300, price: 165, weeks: 4, left: 3, done: 1, week: 2, next: 33 }];
  return s;
}
function late() {
  const s = mid(); s.day = 140; s.tier = 3; s.css = 200; s.prodAvg = 2400; s.stats.days = 139; s.stats.totalT = 330000; s.money = 3500000; s.loan = 400000; s.rep = 80;
  Object.assign(s.up, { breaker: 2, hydro: true, magnet: true, vfd: true, early: true, autogrease: true, lights: true, sales: true, stockloader: true, loader: 2, blast: true, dust: true, lines: 2, truck2: true, scalper: true, mobile: true, vsi: true, grapple: true });
  s.feedMm = 250; s.bench = 'hard'; s.quarry = 1; s.quarryT0 = 260000; s.quarriesDone = [0]; s.grand = { state: 'active', day: 135, lots: 3, done: 0, start: 135 };
  const G = Career.QUARRIES[1].grand, N = ['Lot 1: asphalt chippings', 'Lot 2: base course', 'Lot 3: sub-base and embankment'];
  s.contracts = [1, 2, 3].map(i => ({ id: 1350777 + i, cust: G.cust, job: G.job + ' · ' + N[i - 1], key: ['f816', 'f1632', 'f63120'][i - 1], t: 9000, price: 250, days: 24, due: 159, made: 1000 * i, grand: true }));
  s.offers.push({ id: 5, cust: 'Port Authority', job: 'armourstone for the breakwater toe', key: 'armour', t: 800, price: 260, days: 9, need: false, made: 0 });
  s.investor = { share: 0.2, until: 170 }; s.cos = { own: ['factory', 'yellow'], paint: 'yellow', decal: true, decalOn: true };
  for (const g of Career.GOALS) if (!/^(grand|tier4|armour1)/.test(g.id)) s.goals.done[g.id] = s.goals.done[g.id] || 100;
  s.goals.done.grand = 120; s.finalShown = 1; return s;
}
function finale() {
  const s = late(); s.quarry = 0; s.quarryT0 = 0; s.quarriesDone = []; s.investor = null; s.stats.totalT = 2100000;
  s.grand = { state: 'active', day: 120, lots: 3, done: 2, start: 120 };
  s.contracts = [{ id: 1200779, cust: Career.QUARRIES[0].grand.cust, job: Career.QUARRIES[0].grand.job + ' · Lot 3: sub-base and embankment', key: 'f63120', t: 3000, price: 200, days: 24, due: 144, made: 2999.8, grand: true }];
  delete s.goals.done.grand; delete s.finalShown; return s;
}
function moves() { const s = finale(); s.contracts = []; s.grand = { state: 'done', day: 120, lots: 3, done: 3, start: 100, end: 140 }; s.goals.done.grand = 140; s.finalShown = 1; return s; }
function over() { const s = mid(); s.money = -260000; s.over = true; s.neg = 5; s.up.breaker = 1; s.up.magnet = true; return s; }
function old1() { const s = mid(); s.econ = 1; delete s.whatsNew6; return s; }   // a company from before the longer economy: What's new
function small() { const s = Career.newGame('Rockside Ltd'); s.seed = 11; s.day = 6; s.stats.days = 5; s.stats.bestDay = 90; s.money = 4000000; s.prodAvg = 80; s.lastMain = 'k0120'; s.tut = { coachOffice: 1, coachShift: 1 };
  s.offers = [{ id: 1, cust: 'Private customer', job: 'driveway and drainage', key: 'k063', t: 80, price: 160, days: 3, made: 0 }, { id: 2, cust: 'Rail Network', job: 'level crossing', key: 'f032', t: 300, price: 160, days: 9, made: 0, need: true }]; return s; }

async function open(b, save, o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: true, locale: o.locale || 'en-US' });
  await ctx.addInitScript(([sv, ex, lang, tour]) => {
    try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_kit.dev', '1'); if (sv) localStorage.setItem('rc_save_v5', sv); if (ex) localStorage.setItem('rc_shift', ex); if (lang) localStorage.setItem('rc_lang', lang); sessionStorage.setItem('seeded', '1'); } } catch (e) {}
    if (!tour) window.RC_NOTOUR = 1;
    Math.random = () => 0.37;   // the same weather and offers every time
    window.__canvas = new Set(); const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.__canvas.add(String(t)); return f.call(this, t, ...a); };
  }, [save ? JSON.stringify(save) : null, o.shift ? JSON.stringify(o.shift) : null, o.lang || null, !!o.tour]);
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  const body = fs.readFileSync(o.html || HTML, 'utf8');
  await p.route('**/*', r => r.abort());   // nothing leaves the machine
  await p.route(/^http:\/\/test\.local\//, r => r.fulfill({ contentType: 'text/html', body }));
  await p.goto('http://test.local/?nointro'); await p.waitForTimeout(700);
  if (o.track) await p.evaluate(() => { I18N.track = true; I18N.set(I18N.lang); });
  p.close2 = () => ctx.close();
  p.cards = async () => { for (let i = 0; i < 3; i++) if (await p.$('#adCardOk')) { await p.click('#adCardOk'); await p.waitForTimeout(80); } };
  return p;
}
// every screen that can be reached without waiting; see(name, page) is called on each of them
async function tour(b, o, see) {
  const T = async (save, fn, x = {}) => { const p = await open(b, save, Object.assign({}, o, x)); try { await fn(p); } finally { if (p.errs.length) console.log('PAGE ERRORS', p.errs); await p.close2(); } };
  const tabs = async (p, n) => {
    for (const t of ['overview', 'orders', 'workshop', 'equipment', 'bank', 'hb', 'set']) { await p.click(`[data-t="${t}"]`); await p.waitForTimeout(90); await see(n + '-' + t, p); }
    await p.click('[data-t="orders"]'); const ids = await p.$$eval('[data-od]', els => els.map(e => e.dataset.od));
    for (const id of ids) { await p.click(`[data-od="${id}"] .t`); await p.waitForTimeout(60); await see(n + '-order' + id, p); if (await p.$('#bOdCan')) { await p.click('#bOdCan'); await see(n + '-cancel' + id, p); } await p.click('#bOdBack'); }
  };
  const quit = async (p) => { await p.click('#bPause'); await p.waitForTimeout(100); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500); };
  await T(null, async (p) => { await see('title', p); await p.click('#bBook'); await see('handbook', p); await p.click('#bBk'); await p.click('#bSet'); await p.waitForTimeout(60); await see('settings', p); await p.click('#bSetBk');
    await p.click('#bNew'); await p.waitForTimeout(60); await see('newcompany', p); await p.click('#bGo'); await p.waitForTimeout(700);
    for (let i = 0; i < 2; i++) { await see('tour-office' + i, p); await p.click('#coachNext'); await p.waitForTimeout(80); } await see('tour-office2', p); await p.click('#coachNext'); await p.waitForTimeout(1700);
    for (let i = 0; i < 4; i++) { await see('tour-shift' + i, p); await p.click('#coachNext'); await p.waitForTimeout(80); }
    await p.click('#tPry'); await p.waitForTimeout(100); await see('shift-pry', p); await p.click('#bPause'); await p.waitForTimeout(80); await see('pause', p); await p.click('#bSetP'); await p.waitForTimeout(80); await see('pause-settings', p); await p.click('#bSetBk'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500); await see('report1', p); await p.click('#bOff'); await p.waitForTimeout(300); await p.cards(); await tabs(p, 'day2'); }, { tour: true });
  await T(small(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await tabs(p, 'small'); });
  await T(Object.assign(mid(), { lastSeen: Date.now() - 6 * 3.6e6 }), async (p) => { await see('title-company', p); await p.click('#bCont'); await p.waitForTimeout(400); await see('away', p); await p.cards(); await tabs(p, 'mid');
    await p.click('#bShift'); await p.waitForTimeout(1500); await p.click('#tFeed'); await p.waitForTimeout(3500); await see('mid-shift', p); await p.click('#bView'); await p.waitForTimeout(900); await see('mid-shift-all', p); await p.click('#tMotor'); await p.waitForTimeout(400); await see('mid-shift-stop', p); await quit(p); await see('mid-report', p); });
  await T(late(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await tabs(p, 'late'); await p.click('#bShift'); await p.waitForTimeout(1500); await p.click('#tFeed'); await p.waitForTimeout(2500); await p.click('#cPlus'); await p.waitForTimeout(200); await see('late-shift', p);
    await p.evaluate(() => window.__rcSkip(8)); await p.waitForSelector('#bOtNo', { timeout: 15000 }); await see('overtime', p); if (await p.$('#bOtYes')) { await p.click('#bOtYes'); await p.waitForTimeout(600); await see('overtime-shift', p); await p.click('#bOT'); } else await p.click('#bOtNo'); await p.waitForTimeout(400); await see('late-report', p); });
  await T(finale(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await p.click('#bShift'); await p.waitForTimeout(1000); await quit(p); await see('finale-report', p); await p.click('#bOff'); await p.waitForTimeout(2500); await see('finale-cap', p); await p.waitForTimeout(o.quick ? 0 : 5500); await see('finale-cap2', p);
    await p.mouse.click(180, 400); await p.waitForTimeout(1500); await see('finale-roll', p); await p.mouse.click(180, 400); await p.waitForTimeout(700); await see('finale-end', p); });
  await T(over(), async (p) => { await see('title-bankrupt', p); await p.click('#bResc'); await p.waitForTimeout(100); await see('rescue', p); });
  await T(moves(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await see('quarries', p); await p.click('[data-mv]:not([disabled])').catch(() => {}); await see('quarries-armed', p); });
  await T(old1(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(1400); await p.cards(); await p.waitForTimeout(900); await see('whatsnew', p); });
  { const s = mid(); s.contracts = []; await T(s, async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await see('interrupted', p); await p.click('#bLeftEnd'); await p.waitForTimeout(400); await see('interrupted-report', p); },
    { shift: { v: 1, day: s.day, seed: s.seed, t: 0.4, carry0: 0, D: { tonnes: 1, dumps: 1, fedT: 1, hist: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], byMat: { marmor: 1 }, kWh: 3, crushes: 3, blows: 0, splits: 0, spalls: 0, toggles: 0, trips: 0, jamT: 0, idleT: 0, runT: 10 } } }); }
}
// many shift reports with everything that can happen in them, run by Career inside the page: the texts, in English
const reports = (p) => p.evaluate((saves) => {
  const out = new Set(), add = (t) => { if (t) out.add(String(t)); };
  const D0 = (t, k) => ({ tonnes: t, kg: t * 1000, hist: Float64Array.from([0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0].map(v => v * t)), byMat: k % 3 ? { granitt: t * 0.6, gneis: t * 0.2, jord: t * 0.2 } : { marmor: t }, kWh: t * 1.2, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: k % 4, toggles: k % 5 ? 0 : 1, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0,
    scrap: k % 3, overspill: k % 4, beltDmgKr: k % 4 ? 5000 : 0, toggleKr: k % 5 ? 0 : 900, claimKr: k % 6 ? 0 : 900, guardHits: k % 9, maxAmps: 0, fedT: t * 1.05, dumps: 1, jamT: k % 7 ? 0 : 300, oversizeIn: 0, runT: 1000, idleT: k % 8 ? 0 : 500, leftT: k % 2 ? 9 : 0, fillT: k % 2, darkT: 1, otHours: k % 3, armourT: 2, armourFaceT: 2 });
  for (const j of saves) for (let r = 0; r < 24; r++) {
    const s = JSON.parse(j); s.seed += r * 7; s.day += r;
    if (r % 3 === 1) { s.strip = true; s.vbelt = 0.1; s.bearing = 0.1; s.plates0 = 0.9; s.guard = 0; } if (r % 4 === 2) s.up.hsi = !(s.up.kjegle = false); if (r % 5 === 0) s.up.lights = s.up.sales = s.up.stockloader = s.up.early = true; if (r % 6 === 0) { s.grand = null; s.tier = 3; s.quarry = r % 4; }
    if (r % 2) { s.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: s.day, bid: 'low' }; s.up.dust = false; } if (r % 4 === 3) s.frames = [];
    if (r % 6 === 5) { s.grand = { state: 'done' }; s.grand2 = { target: 10, active: r % 12 === 5 }; }
    for (let d = 0; d < 12; d++) {
      Career.genOffers(s); for (const w of Career.wornParts(s)) add(w.text); s.offers.slice().forEach((o, i) => { add(o.cust); add(o.job); if ((i + d) % 2) Career.acceptOffer(s, o.id); });
      for (const c of s.contracts.slice(0, 8)) { const a = Career.advise(s, c.key); add(a.note); a.needs.forEach(add); add(c.job); if (d % 3 === 0) c.made = c.t; if (d % 3 === 1 && c.frame) c.due = s.day - 5; }
      const D = D0([0, 30, 300, 2500][(d + r) % 4], d + r), R = Career.endDay(s, D, null); Career.goalsAfterShift(s, R);
      R.lines.concat(R.costs).forEach(x => add(x[0])); R.events.forEach(e => add(e.text)); add(Career.advice(s, R, D)); add(R.date);
      if (!s.tender && s.tier) s.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: s.day, bid: d % 2 ? 'high' : 'low' };
      s.money = 3e6; s.neg = 0; s.over = false; if (s.contracts.length > 9) s.contracts.length = 3;
    }
  }
  return [...out];
}, [small(), mid(), late(), finale()].map(s => JSON.stringify(s)));
module.exports = { chromium, L, Career, HTML, open, tour, reports, saves: { mid, late, finale, moves, over, old1, small } };
