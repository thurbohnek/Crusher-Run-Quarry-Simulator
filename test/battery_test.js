// Battery (23.12.2026): no drawing while paused, 30 fps behind the title and with Battery saver, never more than ~60 in a
// shift on a 120 Hz screen, nothing drawn outside the picture. node test/battery_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), s = Career.newGame('Bat'); s.seed = 7; s.day = 30; s.tier = 2; s.css = 150; s.autoFeed = true; s.up.loader = 2; s.up.early = true; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 29;
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  // a screen of ~120 Hz: the browser's own frames are replaced by a timer
  await c.addInitScript(sv => { localStorage.setItem('rc_kit.dev', '1'); if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; window.__raf = 0; let next = 0; window.requestAnimationFrame = f => { const t = performance.now(); next = Math.max(t, next + 8.33); return setTimeout(() => { window.__raf++; f(performance.now()); }, next - t); }; }, JSON.stringify(s));
  await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://test.local/'); await p.waitForTimeout(1500);
  // count the pictures; "light" leaves the drawing itself out so this machine's speed does not matter
  const hook = () => p.evaluate(() => { window.__n = 0; if (window.__of) return; window.__of = Render.frame; Render.frame = (...a) => { window.__n++; if (!window.__light) window.__of(...a); }; window.__st = Sim.prototype.step; });
  const fps = async (sec = 2) => { await p.evaluate(() => { __n = 0; __raf = 0; }); const t = Date.now(); await p.waitForTimeout(sec * 1000); return p.evaluate(d => [__n / d, __raf / d], (Date.now() - t) / 1000); };
  await hook(); await p.evaluate(() => { window.__light = true; });
  let [f, raf] = await fps(); ok(raf > 75, `the test screen is faster than 60 Hz (${raf.toFixed(0)})`); ok(f > 15 && f <= 34, `title: about 30 pictures a second (${f.toFixed(0)})`);
  await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); [f] = await fps(1); ok(f === 0, 'office: nothing drawn');
  await p.click('#bShift'); await p.waitForTimeout(1500); [f] = await fps(); ok(f > 25 && f <= 72, `shift on a fast screen: at most about 60 pictures a second (${f.toFixed(0)})`);
  await p.evaluate(() => { window.__light = false; }); await p.waitForTimeout(1500);
  await p.click('#bPause'); await p.waitForTimeout(1200); [f] = await fps(1); ok(f === 0, 'pause: the picture is not drawn again');
  const lit = () => p.evaluate(() => { const v = document.getElementById('cv'), d = v.getContext('2d').getImageData(0, v.height >> 1, v.width, 4).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) k++; return k / (d.length / 4); });
  ok(await lit() > 0.5, 'pause: the picture is there'); await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(1200); ok(await lit() > 0.5, 'pause: drawn again when the screen changes size');
  await p.click('#bSetP'); await p.waitForTimeout(200); const w0 = await p.evaluate(() => document.getElementById('cv').width); await p.click('#sSave'); await p.waitForTimeout(900);
  ok(/saver on/i.test(await p.getAttribute('#sSave', 'aria-label')) && /^on$/i.test(await p.innerText('#sSave')) && await p.evaluate(() => localStorage.getItem('rc_saver')) === '1', 'Battery saver switches on and is remembered'); ok(await lit() > 0.5, 'and the picture stays');
  await p.reload(); await p.waitForTimeout(1500); await hook(); await p.evaluate(() => { window.__light = true; });
  await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); if (await p.$('#bLeftRedo')) { await p.click('#bLeftRedo'); await p.waitForTimeout(500); } if (await p.isVisible('#bShift').catch(() => false)) await p.click('#bShift'); await p.waitForTimeout(1200);

  if (await p.isVisible('#bRes').catch(() => false)) await p.click('#bRes'); await p.waitForTimeout(500);
  const t0 = await p.evaluate(() => __rcSim().time), w = Date.now(); [f] = await fps(3); const dt = await p.evaluate(() => __rcSim().time) - t0, el = (Date.now() - w) / 1000;
  ok(f > 15 && f <= 34, `Battery saver in a shift: about 30 pictures a second (${f.toFixed(0)})`); ok(dt / el > 0.4, `and the plant runs at its normal pace (${(dt / el).toFixed(2)})`);
  ok(!errs.length, 'no page errors ' + errs); void w0;
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
