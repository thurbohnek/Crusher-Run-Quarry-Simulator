// The Quarries screen in the browser: what is missing, buying (two taps), changing place, a shift at the new quarry, the
// managers' money on the report, orders that wait, a reload; nothing of it on the old economy or before the PE-900.
// node test/estate_ui.js   (needs rock-crusher.html: node build.js)
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab, hasTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L; const HTML = fs.readFileSync('rock-crusher.html', 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
function rich(more = {}) {
  const s = Career.newGame('Granite & Co'); s.seed = 7; s.day = 118; s.tier = 4; s.css = 225; s.money = 90e6; s.rep = 85; s.prodAvg = 6000; s.stats.days = 117; s.stats.totalT = 600000; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.whatsNew6 = 'kept';
  Object.assign(s.up, { breaker: 2, hydro: true, sikt: true, kjegle: true, vsi: true, loader: 3, truck2: true, lines: 2, sales: true, stockloader: true }); s.hist = Array.from({ length: 20 }, (_, i) => ({ day: 98 + i, t: 9000, net: 500000, money: 1e7 }));
  for (const g of Career.GOALS) if (!g.only && !['grand', 'quarry'].includes(g.id)) s.goals.done[g.id] = 2;
  s.contracts = [{ id: 1, cust: 'City Asphalt Works', job: 'aggregate for asphalt', key: 'f816', t: 5000, price: 160, days: 5, due: 121, made: 100 }]; return Object.assign(s, more);
}
(async () => {
  const b = await chromium.launch();
  const page = async (save, vw = 390, vh = 844) => { const c = await b.newContext({ viewport: { width: vw, height: vh } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await c.addInitScript(sv => { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('x')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('x', '1'); } window.RC_NOTOUR = 1; }, JSON.stringify(save));
    await c.route(u => u.hostname !== 'test.local', r => r.abort()); await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: HTML })); await p.goto('http://test.local/'); await p.waitForTimeout(700); await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); return p; };
  const S = (p) => p.evaluate(() => Career.load()), txt = (p) => p.$eval('#ovMain', e => e.innerText), tap = async (p, sel) => { await p.evaluate(q => document.querySelector(q).click(), sel); await p.waitForTimeout(450); };
  { const p = await page(rich({ econ: 1 })); await tap(p, '[data-t="more"]'); ok(!await p.$('[data-go2="quarries"]'), 'old economy: no Quarries under More'); await tap(p, '[data-t="equipment"]'); ok(await p.$('[data-item="cone2"] [data-econ]') && !await p.$('[data-buy="cone2"]') && await p.$('#bMoreEcon'), 'old economy: Equipment points to the upgrade, nothing new for sale'); await tap(p, '#bMoreEcon'); ok(await p.$('#wnCard') && /more quarries/i.test(await p.$eval('#wnCard', e => e.innerText)), 'and it opens the upgrade'); ok(!p.errs.length, 'no errors ' + p.errs); await p.context().close(); }
  { const p = await page(rich({ tier: 1, css: 110 })); await tap(p, '[data-t="more"]'); ok(await p.$('[data-go2="quarries"]'), 'PE-600: Quarries is there'); await tap(p, '[data-t="equipment"]'); await tap(p, '[data-g="pl"]'); ok(/Transformer station[\s\S]*Rail siding/.test(await txt(p)), 'PE-600: and the big plant, with its prices'); await p.context().close(); }
  { const p = await page(rich({ tier: 2, css: 150 })); await tap(p, '[data-t="more"]'); await tap(p, '[data-go2="quarries"]'); const t = await txt(p); ok(/○ A PE-1200/.test(t) && /✓ Two trucks/.test(t) && await p.$$eval('[data-qb]', e => e.length === 3 && e.every(x => x.disabled)), 'PE-900: the screen says what is missing, nothing can be bought'); await p.context().close(); }
  {
    const p = await page(rich()); await tap(p, '[data-t="more"]'); await tap(p, '[data-go2="quarries"]'); ok(await p.$$eval('[data-qb]', e => e.length) === 3 && /Ready for a second quarry/.test(await txt(p)), 'three quarries for sale');
    await tap(p, '[data-qb="1"]'); let s = await S(p); ok(!s.estate || !s.estate.parked[1], 'one tap asks first'); await tap(p, '[data-qb="1"]'); s = await S(p); ok(s.estate.parked[1] && Math.abs(90e6 - s.money - Career.buyPrice(s, 1)) < 1, 'the second tap buys Northern Ridge');
    await tap(p, '[data-go="1"]'); await tap(p, '[data-go="1"]'); s = await S(p); ok(s.quarry === 1 && s.tier === 1 && !s.contracts.length, 'you work at Northern Ridge now'); const t = await txt(p); ok(/Northern Ridge/i.test(await p.$eval('.sticktop', e => e.innerText)) && /1 order waiting/.test(t) && /Your managers earn/.test(t), 'the screen shows where you are, the order that waits and what the manager earns');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#tabBody .card')].every(c => c.scrollWidth <= c.clientWidth + 2)), 'nothing wider than the screen');
    await p.click('#bShift'); await p.waitForTimeout(2500); ok(await p.evaluate(() => window.__rcSim().save.tier === 1), 'the shift runs with the PE-600×900 at the new quarry');
    await p.evaluate(() => { const D = window.__rcSim().D; D.tonnes = 700; D.fedT = 740; D.hist.set([20, 20, 40, 80, 160, 180, 130, 70, 0, 0, 0, 0]); D.byMat = { granitt: 700 }; }); await p.click('#bPause').catch(() => {}); await p.waitForTimeout(400);
    const end = await p.evaluate(() => { const e = [...document.querySelectorAll('button')].find(x => /End shift now/i.test(x.textContent)); if (e) e.click(); return !!e; }); await p.waitForTimeout(500); await p.evaluate(() => { const e = [...document.querySelectorAll('button')].find(x => /Yes|End shift/i.test(x.textContent) && x.offsetParent); if (e && !document.querySelector('#bOff')) e.click(); }); await p.waitForTimeout(700);
    ok(end && /Rockside Quarry, run by the manager/.test(await txt(p)), 'the report has the manager\'s money'); await p.reload(); await p.waitForTimeout(700); await p.click('#bCont'); await p.waitForTimeout(700); s = await S(p); ok(s.quarry === 1 && s.day === 119 && Career.ownCount(s) === 2, 'after a reload: still at Northern Ridge, two quarries');
    if (await p.$('#adCardOk')) await p.click('#adCardOk'); await openTab(p, 'quarries'); await tap(p, '[data-go="0"]'); await tap(p, '[data-go="0"]'); s = await S(p); ok(!s.quarry && s.tier === 4 && s.contracts[0] && s.contracts[0].due === 122, 'home again: the order waited a day'); ok(!p.errs.length, 'no errors ' + p.errs); await p.context().close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
