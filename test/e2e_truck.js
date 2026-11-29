const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 2 }); await p.addInitScript(() => { try { localStorage.setItem('rc_kit.dev', '1'); } catch (e) {} }); if (!process.env.TOUR) await p.addInitScript(() => { window.RC_NOTOUR = 1; }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.route(/fonts/, r => r.abort());
  await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset=utf-8></head><body>' + fs.readFileSync('rock-crusher.html', 'utf8') + '</body></html>' }));
  await p.goto('http://test.local/'); await p.waitForTimeout(400); await p.click('#bNew'); await p.click('#bGo'); await p.evaluate(() => { const s = Career.load(); s.tut = { coachOffice: 1, coachShift: 1 }; Career.store(s); }); await p.click('#coachSkip').catch(() => {}); await p.click('#bShift');
  await p.click('#bView'); await p.waitForTimeout(500);
  await p.click('#tFeed');
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(1400); await p.screenshot({ path: `shots/tr_${i}.png` }); }
  await p.click('#bView'); await p.waitForTimeout(6000); await p.screenshot({ path: 'shots/tr_def.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
