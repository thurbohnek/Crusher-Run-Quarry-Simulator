// QA regressions for the office UI flow (bank, orders): node test/qa_career_ui.js   (needs node build.js first)
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const html = '<!doctype html><html><head><meta charset=utf-8></head><body>' + fs.readFileSync(__dirname + '/../rock-crusher.html', 'utf8') + '</body></html>';
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  async function page(save) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(save));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route(/^http:\/\/test\.local\//, r => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto('http://test.local/?nointro'); await p.waitForTimeout(700);
    await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    return p;
  }
  const s = Career.newGame('Broke'); s.seed = 5; s.day = 20; s.stats.days = 19; s.money = -60000; s.loan = 380000; s.prodAvg = 110;
  s.hist = [{ day: 19, t: 100, net: -5000, money: -60000 }]; s.tut = { coachOffice: 1, coachShift: 1 };
  for (const g of Career.GOALS.slice(0, 8)) s.goals.done[g.id] = 1;
  s.contracts = [{ id: 501, cust: 'Late Customer', job: 'j', key: 'k090', t: 300, price: 140, days: 3, due: 18, made: 40 }, { id: 502, cust: 'Today Customer', job: 'j', key: 'k090', t: 300, price: 140, days: 3, due: 20, made: 0 }];
  const p = await page(s);
  // bank: in overdraft there is nothing to repay with, so the repay buttons must not look usable
  await p.click('[data-t="bank"]'); await p.waitForTimeout(200);
  ok(await p.$eval('#bR1', e => e.disabled) && await p.$eval('#bRA', e => e.disabled), 'repay buttons disabled while the account is overdrawn');
  // orders: an overdue order says so instead of "due today"
  await p.click('[data-t="orders"]'); await p.waitForTimeout(200);
  const late = await p.$eval('[data-od="501"]', e => e.textContent), today = await p.$eval('[data-od="502"]', e => e.textContent);
  ok(/late by 2 working days/.test(late) && !/due today/.test(late), 'overdue order shows "late by 2 working days"');
  ok(/due today/.test(today), 'order due today still says "due today"');
  await p.click('[data-od="501"]'); await p.waitForTimeout(200);
  ok(/late: a penalty every day/.test(await p.$eval('#tabBody', e => e.textContent)), 'order detail marks the deadline as passed');
  const txt = await p.$eval('#ovMain', e => e.innerText); ok(!/NaN|Infinity|undefined/.test(txt), 'no NaN/undefined in the office');
  ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
