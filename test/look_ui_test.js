// Settings → Graphics (24.12.2026): Classic from the start, New from Settings also in the middle of a shift, kept on the
// phone and not in the save. node test/look_ui_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), s = Career.newGame('Look'); s.seed = 7; s.day = 12; s.tier = 1; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 11;
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await c.addInitScript(sv => { localStorage.setItem('rc_kit.dev', '1'); if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; }, JSON.stringify(s));
  await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  const start = async () => { await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); if (await p.isVisible('#bLeftRedo').catch(() => false)) { await p.click('#bLeftRedo'); await p.waitForTimeout(500); } if (await p.isVisible('#bShift').catch(() => false)) await p.click('#bShift'); await p.waitForTimeout(1800); if (await p.isVisible('#bRes').catch(() => false)) await p.click('#bRes'); };
  await p.goto('http://test.local/'); await p.waitForTimeout(1200); ok(await p.evaluate(() => !Look.on && localStorage.getItem('rc_look') === null), 'nothing chosen: Classic');
  await start(); const shot = () => p.evaluate(() => { const v = document.getElementById('cv'), d = v.getContext('2d').getImageData(0, v.height * 0.8 | 0, v.width, 8).data; let r = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; b += d[i + 2]; } return [r, b].map(x => Math.round(x / d.length * 4)); });
  const a = await shot(), cam = () => p.evaluate(() => { const c = Render.camFor(__rcSim()); return [c.Z, c.ox, c.oy].join(); }), c0 = await cam();
  const choose = async (v) => { await p.click('#bPause'); await p.waitForTimeout(300); await p.click('#bSetP'); await p.waitForTimeout(300); const mark = await p.evaluate(v => document.querySelector(`[data-look="${v}"]`).classList.contains('pri'), v); await p.click(`[data-look="${v}"]`); await p.waitForTimeout(1200); const now = await p.evaluate(v => document.querySelector(`[data-look="${v}"]`).classList.contains('pri'), v), pic = await shot(); await p.click('#bSetBk'); await p.waitForTimeout(300); await p.click('#bRes'); await p.waitForTimeout(700); return [mark, now, pic]; };
  const m0 = await p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5')).money);
  let [m, n, pic] = await choose('new'); ok(!m && n, 'New is marked after the press'); ok(Math.abs(pic[0] - a[0]) + Math.abs(pic[1] - a[1]) > 6, `the picture changes at once, also while paused (${a} → ${pic})`);
  ok(await p.evaluate(() => Look.on && localStorage.getItem('rc_look') === 'new'), 'New is on and kept on the phone'); ok(await p.evaluate(() => !/rc_look|"look"/.test(localStorage.getItem('rc_save_v5'))), 'not in the save');
  ok(await cam() === c0, 'the camera is the same, so touches land where they did'); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5')).money) === m0, 'the money is the same');
  await p.click('#bView'); await p.waitForTimeout(900); await p.mouse.move(200, 400); for (let i = 0; i < 20; i++) { await p.mouse.wheel(0, i < 12 ? -120 : 160); await p.waitForTimeout(30); } await p.waitForTimeout(400); if (/close/i.test(await p.innerText('#bView'))) await p.click('#bView');
  [m, n] = await choose('classic'); ok(!m && n && await p.evaluate(() => !Look.on), 'and back to Classic in the same shift'); await choose('new');
  await p.reload(); await p.waitForTimeout(1500); ok(await p.evaluate(() => Look.on), 'still New after a restart'); await start(); await p.waitForTimeout(800); ok(await p.evaluate(() => !!__rcSim()), 'a shift starts in New');
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
