const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 2, hasTouch: true }); await p.addInitScript(() => { try { localStorage.setItem('rc_kit.dev', '1'); } catch (e) {} }); await p.addInitScript(() => { window.RC_NOTOUR = 1; }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts/, r => r.abort());
  await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset=utf-8></head><body>' + fs.readFileSync('rock-crusher.html', 'utf8') + '</body></html>' }));
  await p.goto('http://test.local/');
  await p.evaluate(() => { const s = Career.newGame('T'); s.tut = { coachOffice: 1, coachShift: 1 }; s.up.vfd = true; s.feedMm = 100; Career.store(s); });
  await p.reload(); await p.waitForTimeout(400); await p.click('#bCont'); await p.click('#bShift'); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const b = document.getElementById('fSlW').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  const val = () => p.evaluate(() => document.getElementById('fSl').value);
  // the slider runs across the feeder panel: a tap near its right end (off the knob, at the strip's lower edge) jumps to
  // full speed, a drag to the left end goes to 0, a drag to the middle (and off the strip) gives half, and it is saved
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  await p.mouse.move(r.x + r.w - 3, r.y + r.h - 2); await p.mouse.down(); const a = +(await val());
  await p.mouse.move(r.x + 2, r.y + r.h * 0.5, { steps: 5 }); const z = +(await val());
  await p.mouse.move(r.x + r.w / 2, r.y + r.h + 40, { steps: 5 }); const m = +(await val());
  await p.mouse.up(); const sv = await p.evaluate(() => Career.load().feedMm);
  ok(r.w > r.h && a >= 400 && z <= 20 && Math.abs(m - 210) <= 20 && sv === m, `feeder slider: tap right ${a}, drag left ${z}, middle ${m}, saved ${sv} ${JSON.stringify(r)}`);
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); process.exit(fail ? 1 : 0);
})();
