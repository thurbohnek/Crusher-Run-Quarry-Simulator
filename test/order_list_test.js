// During the shift: all the orders. The strip says how many more there are, a tap folds out every one of them, another tap closes it.
// node test/order_list_test.js (after node build.js). SHOTS=dir keeps pictures
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { Career: C } = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const O = (id, key, t, made, due) => ({ id, cust: 'Customer ' + id, job: 'job', key, t, made, price: 150, days: 4, due });
const mk = (n, goals) => { const s = C.newGame('Rockside'); s.seed = 9; s.day = 4; s.stats.days = 3; s.offersDay = 4; s.lastSeen = Date.now(); s.autoFeed = false; s.tut = { coachOffice: 1, coachShift: 1, tSpd: 1, t2: 1, t4: 1 };
  for (const g of goals) s.goals.done[g] = 1; s.contracts = [O(1, 'k063', 300, 40, 8), O(2, 'k090', 800, 200, 6), O(3, 'k0120', 500, 0, 9), O(4, 'k063', 1200, 0, 12)].filter(o => C.PRODUCTS ? C.PRODUCTS[o.key] : true).slice(0, n); return s; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(path.join(__dirname, '../rock-crusher.html'), 'utf8'), errs = [];
  const open = async (s, w, h, lang) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await c.addInitScript(([sv, l]) => { localStorage.setItem('rc_kit.dev', '1'); if (l) localStorage.setItem('rc_lang', l); if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; }, [JSON.stringify(s), lang || '']);
    await c.route('**/*', r => r.request().url() === 'http://test.local/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await p.goto('http://test.local/'); await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.evaluate(() => { for (const i of ['newsOk']) { const e = document.getElementById(i); if (e) e.click(); } }); await p.click('#bShift'); await p.waitForTimeout(700); return p; };
  const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); };
  const vis = (p, q) => p.$eval(q, e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  const early = ['tip1', 'crush5', 'feed', 'sledge', 'shift1'];
  for (const [w, h] of [[360, 640], [390, 844], [820, 1180]]) {
    const p = await open(mk(4, early), w, h); await p.waitForTimeout(7000);
    ok(await vis(p, '#ordMoreA') !== await vis(p, '#ordMoreB') && await p.$eval('#ordMoreB', e => e.textContent === '+3'), `${w}x${h}: the strip says +3, once`); await shot(p, `strip_${w}`);
    const h0 = await p.$eval('#goal', e => e.getBoundingClientRect().height); await p.click('#goalName'); await p.waitForTimeout(300);
    const L = await p.$$eval('#ordAll .oa', a => a.map(e => e.textContent)); ok(L.length === 4 && [1, 2, 3, 4].every(i => L[i - 1].includes('Customer ' + i)), 'a tap: all four orders, in the order they are filled');
    ok(/200 \/ 800 t/.test(L[1]) && /due day 6/.test(L[1]), 'with tonnes and the day it is due');
    ok(await p.evaluate(h => { const r = document.getElementById('ordAll').getBoundingClientRect(), g = document.getElementById('goal').getBoundingClientRect(); return Math.abs(g.height - h) < 2 && r.left >= 0 && r.right <= innerWidth + 1 && r.bottom < innerHeight; }, h0), 'over the picture: the strip keeps its height, the list is on the screen');
    ok(await p.evaluate(() => { const r = document.getElementById('ordAll').getBoundingClientRect(); return [.2, .5, .8].every(k => document.getElementById('ordAll').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * k))); }), 'nothing lies over the list'); ok(await p.evaluate(() => { const r = document.getElementById('bView').getBoundingClientRect(); return document.getElementById('bView').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), 'Show all still works beside it'); await shot(p, `list_${w}`);
    await p.waitForTimeout(7500); ok(await vis(p, '#ordAll'), 'it stays until he closes it');
    await p.evaluate(() => { const s = __rcSim(); s.D.tonnes += 60; s.D.hist[6] += 60; s.D.byMat.gneis = 60; }); await p.waitForTimeout(2600);
    ok(await p.evaluate(o => document.getElementById('ordAll').textContent !== o, L.join('')), 'the numbers follow the crushing');
    await p.click('#ordAll .oa'); await p.waitForTimeout(200); ok(!await vis(p, '#ordAll'), 'a tap closes it'); await p.context().close();
  }
  { const p = await open(mk(1, early), 360, 640); await p.waitForTimeout(7000); ok(!await vis(p, '#ordMoreA') && !await vis(p, '#ordMoreB'), 'one order: no number'); await p.click('#goalName'); await p.waitForTimeout(200); ok(!await vis(p, '#ordAll') && await vis(p, '#goalHow'), 'and a tap shows the tip as before'); await p.context().close(); }
  { const p = await open(mk(4, early), 360, 640, 'de'); await p.waitForTimeout(6500); await p.click('#goalName'); await p.waitForTimeout(400); ok(/fällig Tag 6/.test(await p.$eval('#ordAll', e => e.textContent)), 'in German too'); await shot(p, 'list_de'); await p.context().close(); }
  ok(!errs.length, 'no page errors ' + errs.join('; ')); await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
