// the new office features in the browser: away card, tender, frame agreement, FI chips, new quarries, rescue
// node test/features_ui.js   (screenshots in shots/feat_*.png)
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
fs.mkdirSync('shots', { recursive: true });
function baseSave() {
  const s = Career.newGame('Granite & Co'); s.econ = 1; s.whatsNew6 = 'kept'; s.seed = 7; s.day = 30; s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.css = 110; s.prodAvg = 900; s.stats.days = 29; s.stats.totalT = 30000;
  s.hist = [{ day: 29, t: 900, net: 40000, money: 500000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; s.lastCss = 110; s.money = 500000;
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = { shift1: 1, order1: 1, deliver1: 1, week: 1, tier1: 1, sikt: 1, t5000: 1, tier2: 1, kjegle: 1 };
  return s;
}
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  async function page(save) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 } });
    await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(save));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) p.errs.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset=utf-8></head><body>' + fs.readFileSync('rock-crusher.html', 'utf8') + '</body></html>' }));
    await p.goto('http://test.local/'); await p.waitForTimeout(900);
    return p;
  }
  // 1: away card + orders (tender, frame offer, FI offer)
  {
    const s = baseSave(); s.lastSeen = Date.now() - 6 * 3.6e6;
    s.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: 30, bid: null };
    s.offers = [{ id: 1, cust: 'Baker & Sons Builders', job: 'Frame agreement: 400 t every week for 4 weeks', key: 'f816', t: 1600, price: 160, days: 20, made: 0, frameOf: { tw: 400, weeks: 4 } },
      { id: 2, cust: 'City Asphalt Works', job: 'aggregate for asphalt', key: 'f48', t: 600, price: 220, days: 5, made: 0, fi: 20 }];
    const p = await page(s);
    await p.click('#bCont'); await p.waitForTimeout(600);
    ok(await p.$('#adCard'), 'away card shown after 6 h'); await p.screenshot({ path: 'shots/feat_away.png' });
    const st = await p.evaluate(() => Object.values(Career.load().stock).reduce((a, b) => a + b, 0)); ok(st > 0, 'away output in stock: ' + Math.round(st) + ' t');
    await p.click('#adCardOk');
    await openTab(p, 'orders'); await p.waitForTimeout(200); await p.screenshot({ path: 'shots/feat_orders.png', fullPage: false });
    ok(await p.$('[data-bid="mid"]'), 'tender bids shown');
    await p.click('[data-bid="mid"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => Career.load().tender.bid === 'mid'), 'bid stored');
    await p.click('[data-acc="1"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => Career.load().frames.length === 1 && Career.load().contracts.some(c => c.frame)), 'frame agreement signed, week 1 on the list');
    await p.screenshot({ path: 'shots/feat_orders2.png' });
    // reload in the office: no second away card
    await p.reload(); await p.waitForTimeout(800); await p.click('#bCont'); await p.waitForTimeout(500);
    ok(!(await p.$('#adCard')), 'no away card right after a reload');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
  }
  // 2: new quarries after the grand project
  {
    const s = baseSave(); s.tier = 3; s.money = 2000000; s.stats.totalT = 260000; s.grand = { state: 'done', end: 29 }; s.finalShown = 1; s.goals.done.grand = 29;
    const p = await page(s);
    await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    ok(await p.$('[data-mv="1"]'), 'quarries offered on Overview');
    await p.$eval('[data-mv="1"]', e => e.scrollIntoView()); await p.screenshot({ path: 'shots/feat_quarry.png' });
    await p.click('[data-mv="1"]'); await p.click('[data-mv="1"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => Career.load().quarry === 1), 'moved to Northern Ridge');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
  }
  // 3: bankrupt company: rescue from the title screen
  {
    const s = baseSave(); s.money = -260000; s.over = true; s.neg = 5; s.up.breaker = 1; s.up.magnet = true;
    const p = await page(s);
    ok(await p.$('#bResc'), 'rescue offer on the title screen');
    await p.click('#bResc'); await p.waitForTimeout(300); await p.screenshot({ path: 'shots/feat_rescue.png' });
    await p.click('#bResc2'); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const s = Career.load(); return { over: s.over, money: s.money, inv: s.investor }; });
    ok(!r.over && r.money >= 0 && r.inv, 'rescued: ' + JSON.stringify(r));
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
  }
  await b.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
