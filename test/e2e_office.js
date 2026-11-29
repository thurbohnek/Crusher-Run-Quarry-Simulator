const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 2 }); await p.addInitScript(() => { try { localStorage.setItem('rc_kit.dev', '1'); } catch (e) {} }); if (!process.env.TOUR) await p.addInitScript(() => { window.RC_NOTOUR = 1; }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts/, r => r.abort());
  await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset=utf-8></head><body>' + fs.readFileSync('rock-crusher.html', 'utf8') + '</body></html>' }));
  await p.goto('http://test.local/');
  await p.evaluate(() => { const s = Career.newGame('Test Ltd'); s.tut = Object.assign({ coachOffice: 1, coachShift: 1 }, s.tut); s.tier = 1; Career.genOffers(s); Career.store(s); });
  await p.reload(); await p.waitForTimeout(400); await p.screenshot({ path: 'shots/of_title.png' }); await p.click('#bCont');
  await p.screenshot({ path: 'shots/of_over.png' });
  await p.click('[data-t="orders"]'); await p.screenshot({ path: 'shots/of_orders.png' });
  await p.click('[data-t="equipment"]'); await p.screenshot({ path: 'shots/of_equip.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
