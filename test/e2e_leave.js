// Leaving the app in the middle of a shift (app closed / killed / swapped out) must not lose the company or the shift.
// Run: node build.js && NODE_PATH=/opt/npm-tools/node_modules node test/e2e_leave.js
// Opens rock-crusher.html over file:// (developer mode, no Studio intro). Each "relaunch" is a new page in the same
// browser context, so localStorage carries over exactly as it does between app starts.
// Checks: 1. a company that exists shows Continue after a relaunch, also when the first shift was cut off;
// 2. the shift tally so far is kept (End the shift there -> day 2, tonnes counted, money settled once);
// 3. Start the day again -> same day, money untouched, nothing left behind; 4. no second settlement on a later relaunch.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'rock-crusher.html') + '?nointro';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 405, height: 720 } });
  await ctx.addInitScript(() => { window.RC_NOTOUR = 1; });
  const errs = [];
  const open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); await p.waitForTimeout(600); return p; };
  const buttons = (p) => p.$$eval('#ovMain button', bs => bs.map(x => x.textContent.trim()));
  const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5') || 'null'));
  // play part of a shift: start it, AUTO feed, 2x speed, until some rock has been crushed
  const playSome = async (p) => {
    await p.click('#bShift'); await p.waitForTimeout(500);
    await p.click('#tAuto'); await p.click('#bSpd');
    for (let i = 0; i < 60; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => window.__rcSim().D.tonnes) > 3) break; }
    return p.evaluate(() => window.__rcSim().D.tonnes);
  };

  // ---- 1. new company, first shift cut off by "closing the app" (hidden, then the page goes away) ----
  let p = await open();
  await p.click('#bNew'); await p.click('#bGo'); await p.waitForTimeout(300);
  const t1 = await playSome(p);
  ok(t1 > 3, `crushed ${t1.toFixed(1)} t in the first shift before leaving`);
  const money0 = (await saved(p)).money;
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.close({ runBeforeUnload: true });

  p = await open();
  let bt = await buttons(p);
  ok(bt.some(x => /^Continue · .*day 1/.test(x)), 'relaunch after the cut-off first shift shows Continue (day 1): ' + bt.join(' | '));
  await p.click('#bCont'); await p.waitForTimeout(300);
  bt = await buttons(p);
  ok(bt.some(x => /End the shift at/.test(x)) && bt.includes('Start the day again'), 'Continue offers the interrupted shift: ' + bt.join(' | '));
  await p.click('#bLeftEnd'); await p.waitForTimeout(300);
  const repTxt = await p.textContent('#ovMain');
  ok(/Shift over/.test(repTxt) && /You left the quarry at/.test(repTxt), 'the shift report is shown with the note about leaving');
  let s = await saved(p);
  ok(s.day === 2 && s.stats.days === 1 && s.stats.totalT > 3, `the shift counts: day ${s.day}, ${s.stats.totalT.toFixed(1)} t in the books`);
  ok(s.money !== money0 && await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('rc_save_v5')).money; return document.getElementById('ovMain').textContent.includes('In the account' + fmt.kr(m)); }),
    `money settled and shown on the report: ${Math.round(money0)} -> ${Math.round(s.money)}`);
  ok(await p.evaluate(() => localStorage.getItem('rc_shift') === null), 'the checkpoint is used up');
  const moneyAfter = s.money;
  await p.close();

  // ---- 4. relaunch again: no second settlement ----
  p = await open();
  bt = await buttons(p);
  ok(bt.some(x => /^Continue · .*day 2/.test(x)), 'next relaunch: Continue, day 2');
  await p.click('#bCont'); await p.waitForTimeout(300);
  ok(await p.$('#bShift') !== null && await p.$('#bLeftEnd') === null, 'Continue goes straight to the office');
  s = await saved(p); ok(s.day === 2 && s.money === moneyAfter, 'money and day unchanged');

  // ---- 3. cut off a shift with pagehide only (app killed), then Start the day again ----
  const t2 = await playSome(p);
  ok(t2 > 3, `crushed ${t2.toFixed(1)} t on day 2 before leaving`);
  await p.close({ runBeforeUnload: true });   // pagehide, no visibilitychange first
  p = await open();
  await p.click('#bCont'); await p.waitForTimeout(300);
  await p.click('#bLeftRedo'); await p.waitForTimeout(300);
  s = await saved(p);
  ok(s.day === 2 && s.money === moneyAfter && s.stats.days === 1, `Start the day again: day ${s.day}, money ${Math.round(s.money)} (was ${Math.round(moneyAfter)}), ${s.stats.days} shift in the books`);
  ok(await p.$('#bShift') !== null, 'back in the office, ready for the shift');
  ok(await p.evaluate(() => localStorage.getItem('rc_shift') === null), 'the checkpoint is gone');

  // ---- a shift ended the normal way (End shift now) leaves no checkpoint behind ----
  await playSome(p);
  ok(await p.evaluate(() => localStorage.getItem('rc_shift') !== null), 'a checkpoint exists during the shift');
  await p.click('#bPause'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => localStorage.getItem('rc_shift') === null), 'End shift now clears the checkpoint');
  await p.close({ runBeforeUnload: true });
  p = await open();
  await p.click('#bCont'); await p.waitForTimeout(300);
  s = await saved(p);
  ok(await p.$('#bLeftEnd') === null && s.day === 3 && s.stats.days === 2, `after End shift now: straight to the office, day ${s.day}`);
  await p.close();

  // ---- the checkpoint only uses keys with the kit prefix (rc_) so the cloud backup carries it ----
  p = await open();
  const keys = await p.evaluate(() => Object.keys(localStorage));
  ok(keys.every(k => k.startsWith('rc_')), 'all keys use the rc_ prefix: ' + keys.join(', '));
  await p.close();

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' / ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
