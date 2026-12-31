// Shared by i18n_scan.js and i18n_test.js: companies at different stages, a page with a language, and a tour of the screens.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { openTab, hasTab } = require('./nav');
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

// orders in every state of the checklist: wrong setting, missing equipment, late, too big, from stock, armourstone, too flat
const O = (id, key, t, x) => Object.assign({ id, cust: 'County Highways', job: 'road widening', key, t, made: 0, price: 150, days: 4, due: 8 }, x);
function orders1() { const s = Career.newGame('Rockside Ltd'); s.seed = 9; s.day = 4; s.stats.days = 3; s.offersDay = 4; s.tut = { coachOffice: 1, coachShift: 1, tSpd: 1, t2: 1, t4: 1 }; for (const g of ['tip1', 'crush5', 'feed', 'sledge', 'shift1', 'grease', 'order1']) s.goals.done[g] = 1; s.prodAvg = 260; s.lastHist = [.14, .04, .07, .28, .29, .1, .05, .03, 0, 0, 0, 0]; s.lastCss = 70; s.lastMain = 'k090';
  s.contracts = [O(1, 'k063', 300), O(2, 'k0120', 4000, { due: 5 }), O(3, 'k0250', 60, { due: 2 })]; s.offers = [O(4, 'f816', 500, { need: true }), O(5, 'k090', 200), O(6, 'f02', 9000), O(7, 'f032', 90000)]; return s; }
function orders2() { const s = mid(); s.up.grapple = true; s.armourSort = 'off'; s.tender = null; s.frames = []; s.up.kjegle = false; s.up.hsi = true; s.lastFI = 31; s.wearM = [0.9]; s.contracts = [O(1, 'armour', 200, { due: 40 }), O(2, 'k090', 300, { due: 32 }), O(3, 'f816', 90, { due: 33, fi: 20 }), O(4, 'f63120', 500, { due: 34 })]; s.offers = [O(5, 'f48', 90000), O(6, 'f04', 100, { fi: 25 }), O(7, 'spreng', 100)]; return s; }
// late: a company that can buy a second quarry, and one that owns three
function rich() { const s = Career.newGame('Granite & Co'); s.seed = 7; s.day = 118; s.tier = 4; s.css = 225; s.money = 90e6; s.rep = 85; s.prodAvg = 6000; s.stats.days = 117; s.stats.totalT = 600000; s.tut = { coachOffice: 1, coachShift: 1 }; s.whatsNew6 = 'kept'; s.lastHist = [0.05, 0.05, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0]; s.lastCss = 225;
  Object.assign(s.up, { breaker: 2, hydro: true, sikt: true, kjegle: true, vsi: true, loader: 3, truck2: true, lines: 2, sales: true, stockloader: true }); s.hist = Array.from({ length: 20 }, (_, i) => ({ day: 98 + i, t: 9000, net: 500000, money: 1e7 }));
  for (const g of Career.GOALS) if (!g.only && !['grand', 'quarry'].includes(g.id)) s.goals.done[g.id] = 2;
  s.contracts = [O(1, 'f816', 5000, { due: 121, made: 100 })]; return s; }
function estate() { const s = rich(); Career.buyQuarry(s, 1); Career.buyQuarry(s, 2); Career.hireManager(s, 0); Object.assign(s.up, { cone: 2, power: true, screen2: true, wash: true, rail: true }); return s; }

// every machine that has a place of its own on the map
function plantAll() { const s = rich(); Object.assign(s.up, { kjegle: true, cone: 1, hsi: false, vsi: true, mill: true, sizer: true, rolls: true, gyr: true }); return s; }

// a cone of his own (docs/CONE-SHIFT.md): bare or fully equipped, with piles of coarse stone or without
function cone(bare, stock, o = {}) { const s = mid(); s.econ = 6; s.whatsNew6 = 'kept'; s.money = 9e6; s.up.loader = 2; s.contracts = [O(1, 'f816', 300, { due: 40 })]; s.offers = []; s.tender = null; s.frames = []; Object.assign(s.stock, stock); if (bare) s.up.kit = { cone: { breaker: false, auto: false, vfd: false, hydro: false, guard: false } }; return Object.assign(s, o); }

async function open(b, save, o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: true, locale: o.locale || 'en-US' });
  await ctx.addInitScript(([sv, ex, lang, tour, card, news]) => {
    try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_kit.dev', '1'); if (sv) localStorage.setItem('rc_save_v5', sv); if (ex) localStorage.setItem('rc_shift', ex); if (lang) localStorage.setItem('rc_lang', lang); if (!card) { localStorage.setItem('rc_look_card', '1'); localStorage.setItem('rc_news', news); } sessionStorage.setItem('seeded', '1'); } } catch (e) {}
    if (!tour) window.RC_NOTOUR = 1;
    Math.random = () => 0.37;   // the same weather and offers every time
    window.__canvas = new Set(); const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.__canvas.add(String(t)); return f.call(this, t, ...a); };
  }, [save ? JSON.stringify(save) : null, o.shift ? JSON.stringify(o.shift) : null, o.lang || null, !!o.tour, !!o.card, /NEWS_ID = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../src/game.js'), 'utf8'))[1]]);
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
    for (const t of ['overview', 'orders', 'quarries', 'workshop', 'equipment', 'more', 'bank', 'goals', 'stats', 'hb', 'set']) { if (!await hasTab(p, t)) continue; await openTab(p, t); await p.waitForTimeout(90); await see(n + '-' + t, p); }
    await openTab(p, 'orders'); const ids = await p.$$eval('[data-od]', els => els.map(e => e.dataset.od));
    for (const id of ids) { await p.click(`[data-od="${id}"] .ol`); await p.waitForTimeout(60); await see(n + '-order' + id, p); if (await p.$('#bOdCan')) { await p.click('#bOdCan'); await see(n + '-cancel' + id, p); } await p.click('#bOdBack'); }
  };
  const quit = async (p) => { await p.click('#bPause'); await p.waitForTimeout(100); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500); };
  const office = async (s, n, fn) => T(s, async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await p.cards(); await tabs(p, n); if (fn) await fn(p); });
  // the jaw or the cone: the choice in the office, the shop's cone card, the shift with its warnings, the report   (o.cone: only this)
  const coneScenes = async () => {
    const some = (s, n, L, fn) => T(s, async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await p.cards(); for (const t of L) { await openTab(p, t); await p.waitForTimeout(90); await see(n + '-' + t, p); } if (L.includes('orders')) { await p.click('[data-od="1"] .ol'); await p.waitForTimeout(60); await see(n + '-order', p); await p.click('#bOdBack'); } await fn(p); });
    await some(cone(true, {}), 'cone-none', ['equipment', 'orders'], async (p) => { await openTab(p, 'overview'); await p.click('[data-at="cone"]', { force: true }); await p.waitForTimeout(100); await see('cone-none-tap', p); await p.click('[data-coarse="crew"]', { force: true }); await p.waitForTimeout(100); await see('cone-none-crew', p); await p.click('[data-coarse="sell"]'); await p.waitForTimeout(100); await see('cone-none-sell', p); });
    await some(cone(true, { f63120: 700, spreng: 90 }), 'cone-coarse', [], async (p) => { await openTab(p, 'overview'); await p.click('[data-at="cone"]', { force: true }); await p.waitForTimeout(100); await see('cone-coarse-tap', p); });
    await some(cone(false, { f3263: 1240, f63120: 700 }, { coarse: 'save' }), 'cone-piles', ['overview', 'equipment', 'orders'], async (p) => { await openTab(p, 'overview'); await p.click('[data-coarse="crew"]', { force: true }); await p.waitForTimeout(100); await see('cone-crew', p); });
    if (!(o.quick && o.w === 390)) for (const bare of [true, false]) { const s = cone(bare, { f3263: 6000, f63120: 700, spreng: 90 }, { at: 'cone' }); s.up.cone = bare ? 0 : 1; await T(s, async (p) => { const N = bare ? 'conebare' : 'conefull'; await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await see(N + '-office', p); await p.click('#bShift'); await p.waitForFunction(() => document.querySelectorAll('#stTools .tb').length > 2, null, { timeout: 30000 }); await p.waitForTimeout(600); if (!await p.$('#stHelp:not(.hidden)')) { await p.click('#stMoreB'); await p.waitForTimeout(150); await p.click('#stQ'); await p.waitForTimeout(150); } await see(N + '-help', p); await p.click('#stHelpOk'); await p.waitForTimeout(500); await see(N + '-start', p);
      const run = (f, max = 6000) => p.evaluate(`(() => { const x = __rcSta(), s = x.sim, f = ${f}; for (let i = 0; i < ${max} && !f(s); i++) x.step(1); })()`), tip = async (n) => { await p.waitForTimeout(700); await see(N + n, p); };
      await p.click('#stPower').catch(() => {}); await tip('-power'); if (await p.evaluate(() => __rcSta().sim.m.state) !== 'run') await p.click('#stPower');
      await p.click('#stFeed'); await run('(s) => !s.loader.busy'); await tip('-run'); if (await p.$('#stMoreB:not(.hidden)')) { await p.click('#stMoreB'); await tip('-more'); await p.click('#stMoreB'); }
      const warned = () => p.waitForFunction(() => document.querySelector('#toast.show.bad'), null, { timeout: 15000 }).catch(() => console.log('no warning: ' + N));
    await run('(s) => { s.set.tph = ConeSim.maxTph(s.tier); if (s.waiting() < 1.2) s.callLoad(); return s.m.state === "run" && s.level > 1; }', 9000); await warned(); await see(N + '-over', p); await run('(s) => { if (s.waiting() < 1.2) s.callLoad(); return s.m.state === "trip"; }', 12000); await tip('-trip');
      await p.click('#bView'); await p.waitForTimeout(900); await see(N + '-all', p); await p.click('#bPause'); await p.waitForTimeout(100); await see(N + '-pause', p); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500); await see(N + '-report', p); }); }
    await T(small(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await p.cards(); await openTab(p, 'set'); await p.click('#sNews'); await p.waitForSelector('#newsCard'); await see('news-page', p); });
    // the card about the two looks, once for a company that has played before
    await T(small(), async (p) => { await p.click('#bCont'); await p.waitForSelector('#lookCard', { timeout: 15000 }); await see('look-card', p); await p.click('#lookOk'); }, { tour: true, card: true });
  };
  if (o.cone) { await coneScenes(); return; }
  await T(null, async (p) => { await see('title', p); await p.click('#bBook'); await see('handbook', p); await p.click('#bBk'); await p.click('#bSet'); await p.waitForTimeout(60); await see('settings', p); await p.click('#bSetBk');
    await p.click('#bNew'); await p.waitForTimeout(60); await see('newcompany', p); await p.click('#bGo'); await p.waitForTimeout(700);
    for (let i = 0; i < 2; i++) { await see('tour-office' + i, p); await p.click('#coachNext'); await p.waitForTimeout(80); } await see('tour-office2', p); await p.click('#coachNext'); await p.waitForTimeout(1700);
    for (let i = 0; i < 9 && await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden')); i++) { await see('tour-shift' + i, p); await p.click('#coachNext'); await p.waitForTimeout(80); }
    await p.click('#tPry'); await p.waitForTimeout(100); await see('shift-pry', p); await p.click('#bPause'); await p.waitForTimeout(80); await see('pause', p); await p.click('#bSetP'); await p.waitForTimeout(80); await see('pause-settings', p); await p.click('#bSetBk'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500); await see('report1', p); await p.click('#bOff'); await p.waitForTimeout(300); await p.cards(); await tabs(p, 'day2'); }, { tour: true });
  await T(small(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await tabs(p, 'small'); });
  // the tours of the screening plant and of the cone, and the lessons
  await T(mid(), async (p) => { await p.click('#bCont'); for (const k of ['sikt', 'sec']) { await p.waitForSelector('#tourGo', { timeout: 9000 }); await see('tour-offer-' + k, p); await p.click('#tourGo'); await p.waitForTimeout(150); for (let i = 0; i < 12 && await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden')); i++) { await see(`tour-${k}${i}`, p); await p.click('#coachNext'); await p.waitForTimeout(120); } }
    await openTab(p, 'hb'); await see('learn', p); await p.click('[data-lesson="gap"]'); for (let i = 0; i < 7; i++) { await p.waitForTimeout(80); await see('lesson' + i, p); await p.click('#bLsNext'); } }, { tour: true });
  await T(Object.assign(mid(), { lastSeen: Date.now() - 6 * 3.6e6 }), async (p) => { await see('title-company', p); await p.click('#bCont'); await p.waitForTimeout(400); await see('away', p); await p.cards(); await tabs(p, 'mid');
    await p.click('#bShift'); await p.waitForTimeout(1500); await p.click('#tFeed'); await p.waitForTimeout(3500); await see('mid-shift', p); await p.click('#bView'); await p.waitForTimeout(900); await see('mid-shift-all', p); await p.click('#tMotor'); await p.waitForTimeout(400); await see('mid-shift-stop', p); await quit(p); await see('mid-report', p); });
  await T(late(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await tabs(p, 'late'); await p.click('#bShift'); await p.waitForTimeout(1500); await p.click('#tFeed'); await p.waitForTimeout(2500); await p.click('#cPlus'); await p.waitForTimeout(200); await see('late-shift', p);
    await p.evaluate(() => window.__rcSkip(8)); await p.waitForSelector('#bOtNo', { timeout: 15000 }); await see('overtime', p); if (await p.$('#bOtYes')) { await p.click('#bOtYes'); await p.waitForTimeout(600); await see('overtime-shift', p); await p.click('#bOT'); } else await p.click('#bOtNo'); await p.waitForTimeout(400); await see('late-report', p); });
  await T(finale(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await p.click('#bShift'); await p.waitForTimeout(1000); await quit(p); await see('finale-report', p); await p.click('#bOff'); await p.waitForTimeout(2500); await see('finale-cap', p); await p.waitForTimeout(o.quick ? 0 : 5500); await see('finale-cap2', p);
    await p.mouse.click(180, 400); await p.waitForTimeout(1500); await see('finale-roll', p); await p.mouse.click(180, 400); await p.waitForTimeout(700); await see('finale-end', p); });
  await office(orders1(), 'orders1', async (p) => { await openTab(p, 'hb'); await p.click('#bHowTo'); await p.waitForTimeout(60); await see('howto', p); await p.click('#bOdBack'); });
  // the shift: an empty jaw, the order strip, a block across the mouth
  await T(Object.assign(orders1(), { contracts: [O(1, 'k063', 300)], offers: [] }), async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await p.cards(); await p.click('#bShift'); const said = async (re) => { for (let i = 0; i < 160; i++) { if (re.test(await p.evaluate(() => document.getElementById('toast').classList.contains('show') ? I18N.srcOf(document.getElementById('toast')) : ''))) return true; await p.waitForTimeout(250); } console.log('did not come: ' + re); return false; };
    if (await p.evaluate(() => typeof I18N === 'undefined')) return;   // an earlier build
    await said(/^The jaw is empty/); await see('help-empty', p);
    await p.click('#tFeed'); await p.evaluate(() => { const s = __rcSim(); s.D.tonnes += 30; s.D.hist[8] += 30; s.D.byMat.gneis = 30; s.addRock([[-270, -60], [270, -60], [270, 60], [-270, 60]].map(([x, y]) => ({ x, y })), 280, 130, 0, MATS.gabbro, {}); });
    await said(/^Nothing comes out: a block/); await see('help-block', p); await p.waitForSelector('#goal.ord', { timeout: 15000 }).catch(() => console.log('no order strip')); await p.click('#goal', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(150); await see('order-strip', p);
    await p.click('#tMotor'); await said(/^The crusher stands still/); await see('help-start', p); });
  await office(orders2(), 'orders2');
  // the shop: a machine opened, one in part exchange, too little money
  await office(Object.assign(mid(), { econ: 6, money: 9e6 }), 'shop', async (p) => { await p.click('[data-t="equipment"]'); for (const f of ['soon', 'sizes']) { await p.click(`[data-fold="${f}"]`); await p.waitForTimeout(80); await see('shop-' + f, p); } for (const g of ['to', 'qu', 'pl', 'cr']) { await p.click(`[data-g="${g}"]`); await p.waitForTimeout(80); await see('shop-' + g, p); for (const id of await p.$$eval('#tabBody [data-item]', E => E.map(e => e.dataset.item))) { await p.evaluate(id => document.querySelector(`#tabBody [data-more="${id}"]`).click(), id); await p.waitForTimeout(60); await see('shop-' + id, p); } }
    for (const id of ['cone1', 'gyr']) if (await p.$(`[data-buy="${id}"]`)) { await p.click(`[data-buy="${id}"]`); await p.waitForTimeout(120); await see('shop-tap-' + id, p); } });
  // every machine the player can run himself: running, stopped, and its help
  await T(plantAll(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await p.click('#bShift'); await p.waitForTimeout(1200);
    if (o.quick && o.w === 390) return;   // (one phone size is enough: it takes a while)
    for (const id of await p.$$eval('#plantMap [data-go]', L => L.map(e => e.dataset.go).filter(k => k !== 'jaw'))) {
      await p.click(`#plantMap [data-go="${id}"]`, { timeout: 20000 }); await p.waitForFunction(() => document.querySelectorAll('#stTools .tb').length > 2 && !document.getElementById('stG').classList.contains('hidden'), null, { timeout: 30000 }); await p.waitForTimeout(1500); await see('station-' + id, p);
      if (await p.$('#stQ')) { await p.click('#stQ'); await p.waitForTimeout(100); await see('station-help-' + id, p); await p.click('#stHelpOk'); }
      await p.click('#stPower'); await p.waitForTimeout(700); await see('station-stop-' + id, p); await p.waitForTimeout(500); } }, { track: true });
  await coneScenes();
  // an order finished in the shift, the last one, none left
  const crush = (p, t) => p.evaluate((t) => { const D = __rcSim().D; [.16, .04, .07, .28, .3, .11, .04].forEach((v, i) => { D.hist[i] += v * t; }); D.tonnes += t; D.fedT += t; D.byMat.gneis = (D.byMat.gneis || 0) + t; }, t);
  const news = async (book, n, t) => T(Object.assign(orders1(), { contracts: book, offers: [] }), async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await p.cards(); await see(n + '-office', p); await p.click('#bShift'); await p.waitForTimeout(500); await crush(p, t); await p.waitForSelector('#notice:not(.hidden)', { timeout: 30000 }).catch(() => console.log('no notice: ' + n)); await see(n, p); await p.click('#goal', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(150); await see(n + '-strip', p); await quit(p); await see(n + '-report', p); });
  await news([O(1, 'k0120', 120)], 'news-last', 420); await news([O(1, 'k0120', 60), O(2, 'k0120', 60), O(3, 'k0120', 9000, { due: 30 })], 'news-two', 200); await news([], 'news-none', 420);
  await office(rich(), 'rich', async (p) => { await openTab(p, 'quarries'); await p.click('[data-qb="1"]'); await see('quarry-buy', p); });
  await office(estate(), 'estate', async (p) => { await openTab(p, 'quarries'); await p.click('[data-go="1"]'); await see('quarry-go', p); await p.waitForTimeout(400); await p.click('[data-go="1"]'); await p.waitForTimeout(400); await see('quarry-went', p); await p.click('#bShift'); await p.waitForTimeout(1200); await quit(p); await see('estate-report', p); });
  await T(over(), async (p) => { await see('title-bankrupt', p); await p.click('#bResc'); await p.waitForTimeout(100); await see('rescue', p); });
  await T(moves(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(400); await p.cards(); await see('quarries', p); await p.click('[data-mv]:not([disabled])').catch(() => {}); await see('quarries-armed', p); });
  await T(old1(), async (p) => { await p.click('#bCont'); await p.waitForTimeout(1400); await p.cards(); await p.waitForTimeout(900); await see('whatsnew', p); });
  { const s = mid(); s.contracts = []; await T(s, async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); await see('interrupted', p); await p.click('#bLeftEnd'); await p.waitForTimeout(400); await see('interrupted-report', p); },
    { shift: { v: 1, day: s.day, seed: s.seed, t: 0.4, carry0: 0, D: { tonnes: 1, dumps: 1, fedT: 1, hist: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], byMat: { marmor: 1 }, kWh: 3, crushes: 3, blows: 0, splits: 0, spalls: 0, toggles: 0, trips: 0, jamT: 0, idleT: 0, runT: 10 } } }); }
}
// texts that are cut off or run out of their box on the page now. The date, and the product beside a long status, are shortened on purpose
const cuts = (p) => p.evaluate(() => { const W = document.getElementById('wrap').getBoundingClientRect(), r = new Set();
  for (const e of document.querySelectorAll('#wrap *')) { if (!e.firstChild || e.closest('svg') || e.closest('.hidden') || e.id === 'hDate' || (e.id === 'hProd' && !document.querySelector('#hState.run'))) continue;
    if ([...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim())) { const cs = getComputedStyle(e), b = e.getBoundingClientRect(); if (cs.visibility === 'hidden' || !b.width) continue; const t = (e.id || e.className || e.tagName) + ': ' + e.textContent.trim().slice(0, 60);
      if (!e.closest('.tabs') && (b.right > W.right + 1 || b.left < W.left - 1)) r.add('outside ' + t); if (e.scrollWidth > e.clientWidth && e.clientWidth > 0 && cs.display !== 'inline') r.add('cut ' + t); }
    if (e.matches('.card,.btn,.tb,.kpi,.gauge') && e.scrollWidth > e.clientWidth) r.add('box ' + (e.id || e.className) + ': ' + e.textContent.trim().slice(0, 60)); }
  return [...r]; });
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
      for (const c of s.contracts.slice(0, 8)) { add(c.job); if (d % 3 === 0) c.made = c.t; if (d % 3 === 1 && c.frame) c.due = s.day - 5; }
      const D = D0([0, 30, 300, 2500][(d + r) % 4], d + r), R = Career.endDay(s, D, null); Career.goalsAfterShift(s, R);
      R.lines.concat(R.costs).forEach(x => add(x[0])); R.events.forEach(e => add(e.text)); add(Career.advice(s, R, D)); add(R.date);
      if (!s.tender && s.tier) s.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: s.day, bid: d % 2 ? 'high' : 'low' };
      s.money = 3e6; s.neg = 0; s.over = false; if (s.contracts.length > 9) s.contracts.length = 3;
    }
  }
  // days at the cone: the report, what the foreman says, and what an order says about the cone
  for (const j of saves) for (let r = 0; r < 12; r++) for (const coarse of ['save', 'sell']) {
    const s = JSON.parse(j); s.up.kjegle = s.up.sikt = true; s.up.hsi = false; s.up.cone = r % 3; s.estate = undefined; s.coarse = coarse; s.lastFI = 30; s.up.vsi = r % 4 === 0; s.stock = r % 4 === 1 ? {} : { f3263: 1500, f63120: 900, spreng: 400 }; add(Career.coneNo(s));
    for (const key of ['f816', 'f04']) for (const at of ['jaw', 'cone']) { s.at = at; const k = Career.checklist(s, { id: 9, cust: 'River Board', job: 'car park', key, t: 500, price: 100, days: 9, due: s.day + 9, made: 0 }); k.rows.forEach(x => add(x.text)); add(k.next.text); }
    s.at = 'cone'; const t = [900, 40, 300, 0][r % 4], D = Object.assign(D0(t, 1), { at: 'cone', hist: [0.2, 0.2, 0.2, r % 3 ? 0.3 : 0.05, r % 3 ? 0.1 : 0.35, 0, 0].map(v => v * t), fed: { f3263: Math.min(t, s.stock.f3263 || 0) }, trips: r % 5 ? 0 : 1 + r % 4, spillT: r % 6 === 2 ? 40 : 0, idleT: r % 7 === 3 ? 900 : 0, fedT: 0, sta: { cone: { t: 600, g: 500, kg: t * 1000 } } });
    const R = Career.endDay(s, D, null); R.lines.concat(R.costs).forEach(x => add(x[0])); R.events.forEach(e => add(e.text)); add(Career.advice(s, R, D)); s.at = 'jaw'; const D2 = D0(900, 1), R2 = Career.endDay(s, D2, null); add(Career.advice(s, R2, D2));
  }
  // the checklist and the strip during a shift, for every product with many plants
  for (const j of saves) for (let v = 0; v < 40; v++) for (const key of Object.keys(PRODUCTS)) {
    const s = JSON.parse(j), u = s.up; s.estate = undefined; s.tier = v % 5; s.css = v % 2 ? TIERS[s.tier].css[0] : TIERS[s.tier].css[1]; u.sikt = v % 3 > 0; u.kjegle = v % 6 === 1 || v % 6 === 4; u.hsi = !u.kjegle && v % 6 === 2; u.vsi = (u.kjegle || u.hsi) && v % 7 === 1; u.grapple = v % 4 > 1; s.armourSort = ['off', 'over', 'big'][v % 3]; u.wash = v % 9 === 4 && u.kjegle; u.hydro = v % 2 > 0; s.lastFI = v % 2 ? 30 : 12; s.lastMain = null; s.stock = v % 8 === 7 ? { [key]: 9999 } : {};
    const o = { id: 1, cust: 'River Board', job: 'car park', key, t: [50, 900, 20000, 9e5][v % 4], price: 100, days: 3, due: s.day + [3, 0, -2, 9][(v >> 2) % 4], made: 0, fi: v % 2 ? 20 : undefined }, o2 = Object.assign({}, o, { id: 2 });
    for (const mine of [true, false]) { s.contracts = mine ? [o2, o] : []; const k = Career.checklist(s, o); k.rows.forEach(r => add(r.text)); add(k.next.text); }
    const D = D0([30, 900, 6000][v % 3], v); if (v % 2) D.hist = Float64Array.from([0, 0, 0, 0, 0, 0, 0, 0, 400, 400, 0, 0]); s.contracts = [o]; const A = Career.orderAlert(s, D, 0.9); if (A) { add(A.text); add(A.how); }
  }
  return [...out];
}, [small(), mid(), late(), finale(), rich(), estate()].map(s => JSON.stringify(s)));
module.exports = { chromium, L, Career, HTML, open, tour, reports, cuts, saves: { mid, late, finale, moves, over, old1, small, orders1, orders2, rich, estate, plantAll, cone } };
