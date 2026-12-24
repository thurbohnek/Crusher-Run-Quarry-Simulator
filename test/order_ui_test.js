// Orders in the UI: the checklist, its buttons, the how-to page; in the shift: the order strip and the "nothing comes out" help.
// node test/order_ui_test.js (after node build.js). SHOTS=dir keeps pictures
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { Career: C } = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = (f) => { const s = C.newGame('Rockside'); s.seed = 9; s.day = 4; s.stats.days = 3; s.offersDay = 4; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1, tSpd: 1, t2: 1, t4: 1 }; for (const g of ['tip1', 'crush5', 'feed', 'sledge', 'shift1', 'grease', 'order1']) s.goals.done[g] = 1; s.prodAvg = 260; s.lastHist = [.14, .04, .07, .28, .29, .1, .05, .03, 0, 0, 0, 0]; s.lastCss = 70; s.lastMain = 'k090'; f(s); return s; };
const O = (id, key, t, x) => Object.assign({ id, cust: 'Customer ' + id, job: 'job', key, t, made: 0, price: 150, days: 4, due: 8 }, x);
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(path.join(__dirname, '../rock-crusher.html'), 'utf8'), errs = [];
  const open = async (s) => { const c = await b.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await c.addInitScript((sv) => { localStorage.setItem('rc_kit.dev', '1'); if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; }, JSON.stringify(s));
    await c.route('**/*', r => r.request().url() === 'http://test.local/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await p.goto('http://test.local/'); await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk'); return p; };
  const save = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5')));
  const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); };
  let p = await open(mk(s => { s.contracts = [O(1, 'k063', 300)]; s.offers = [O(2, 'f816', 500, { need: true }), O(3, 'k090', 200)]; }));
  await p.click('[data-t=orders]');
  ok(await p.$eval('[data-od="1"]', e => e.querySelectorAll('.nr.no').length === 1 && e.querySelectorAll('.nr.ok').length === 3), 'an order at the wrong setting: one red line, three green');
  await p.click('[data-od="1"] [data-fix]'); await p.waitForTimeout(400);
  ok((await save(p)).css < 70 && await p.$eval('[data-od="1"]', e => !e.querySelector('.nr.no')), 'its button sets the CSS, and every line is green');
  ok(await p.$eval('[data-od="2"] .verd', e => /Not with this plant/.test(e.textContent)) && await p.$eval('[data-od="3"] .verd', e => /You can make it/.test(e.textContent)), 'requests say whether you can make them');
  await p.click('[data-od="2"] .t'); await p.waitForTimeout(450); await p.click('[data-fix="buy:sikt"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => { const r = document.querySelector('[data-item=sikt].spot').getBoundingClientRect(), top = document.querySelector('.sticktop').getBoundingClientRect().bottom, bot = document.querySelector('#bShift').getBoundingClientRect().top; return r.top >= top - 1 && r.bottom <= bot + 1; }), 'the button for missing equipment opens the shop at that item, in full view');
  await p.click('[data-t=hb]'); await p.click('#bHowTo'); ok(await p.$eval('#tabBody h2', e => e.textContent === 'Contracts: how to'), 'the handbook has the page on contracts');
  await p.click('#bOdBack'); ok(!!await p.$('#bHowTo'), 'and Back leads to the handbook');
  await p.context().close();
  // armourstone has no CSS: the order used to offer "Set CSS to null mm" and save it
  p = await open(mk(s => { s.tier = 2; s.up.loader = 2; s.blastPlan = 'coarse'; s.prodAvg = 1800; s.css = null; s.up.grapple = true; s.armourSort = 'off'; s.lastCss = null; s.contracts = [O(1, 'armour', 200)]; }));
  ok((await p.evaluate(() => Career.load().css)) === 150, 'a save with css null loads with a setting in the crusher\'s range');
  await p.click('[data-t=orders]'); await p.click('[data-od="1"] .t'); await p.waitForTimeout(450);
  ok(await p.$eval('#tabBody', e => !/null|NaN|undefined/.test(e.textContent) && !e.querySelector('[data-fix^=css]')), 'an armourstone order offers no CSS');
  await p.click('[data-fix^="sort:"]'); await p.waitForTimeout(300); { const s = await save(p); ok(s.css === 150 && s.armourSort !== 'off', 'its button turns the grapple on and leaves the CSS alone'); }
  await p.context().close();
  // in the shift
  p = await open(mk(s => { s.contracts = [O(1, 'k063', 300)]; s.autoFeed = false; })); await p.click('#bShift'); await p.waitForTimeout(300);
  const toastHas = async (re, s) => { for (let i = 0; i < s * 4; i++) { const t = await p.evaluate(() => document.getElementById('toast').classList.contains('show') ? document.getElementById('toast').textContent : ''); if (re.test(t)) return true; await p.waitForTimeout(250); } return false; };
  ok(await toastHas(/The jaw is empty. Tap Tip load/, 40) && await p.$eval('#tFeed', e => e.classList.contains('call')), 'an empty jaw: one line, and Tip load lights up'); await shot(p, 'help_empty');
  // a slab across the mouth, with rock on the feeder behind it
  await p.click('#tFeed'); await p.evaluate(() => { const s = __rcSim(); s.D.tonnes += 30; s.D.hist[8] += 30; s.D.byMat.gneis = 30; s.addRock([[-270, -60], [270, -60], [270, 60], [-270, 60]].map(([x, y]) => ({ x, y })), 280, 130, 0, MATS.gabbro, {}); });
  ok(await toastHas(/Nothing comes out: a block lies across the opening/, 90), 'a block across the mouth: it says so'); await shot(p, 'help_block');
  ok(await p.$eval('#tHammer', e => e.classList.contains('call')), 'and the sledge lights up');
  ok(await p.$eval('#goal', e => e.classList.contains('ord') && /Customer 1 wants/.test(e.textContent)), 'the strip under the HUD says that the order wants another product'); await shot(p, 'order_strip');
  ok(!errs.length, 'no page errors ' + errs.join('; '));
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
