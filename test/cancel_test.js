// cancel an accepted order: free on the day it was taken, 10% of the undelivered value after; the motorway goes as one
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab } = require('./nav');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 405, height: 720 } }); await p.addInitScript(() => { window.RC_NOTOUR = 1; try { localStorage.setItem('rc_kit.dev', '1'); } catch (e) {} }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') }));
  await p.goto('http://test.local/');
  await p.evaluate(() => { const s = Career.newGame('T'); s.tut = { coachOffice: 1, coachShift: 1 }; Career.genOffers(s); const o = s.offers[0]; Career.acceptOffer(s, o.id); Career.store(s); });
  await p.reload(); await p.click('#bCont', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(400);
  await openTab(p, 'orders'); await p.waitForTimeout(300);
  await p.click('.card.tap'); await p.waitForTimeout(300);
  console.log('terms today:', await p.locator('#bOdCan').evaluate(e => e.closest('.card').querySelector('.d').textContent));
  await p.click('#bOdCan'); await p.click('#bOdCan'); await p.waitForTimeout(300);
  console.log('after cancel contracts:', await p.evaluate(() => Career.load().contracts.length), 'money', await p.evaluate(() => Career.load().money));
  const r = await p.evaluate(() => { const s = Career.load(); Career.genOffers(s); const o = s.offers[0]; Career.acceptOffer(s, o.id); s.day += 3; const c0 = s.contracts.find(c => c.id === o.id); c0.made = c0.t / 2; const m = s.money, rp = s.rep; const T = Career.cancelContract(s, o.id); return { fee: T.fee, expected: Math.round(o.t / 2 * o.price * 0.1), moneyDrop: m - s.money, repDrop: rp - s.rep }; });
  console.log('later:', JSON.stringify(r));
  console.log('fullscreen button in browser:', await p.evaluate(() => typeof Studio !== 'undefined' ? 'Studio.native=' + Studio.native : 'no Studio'));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
