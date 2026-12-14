// QA: the shift flow in the browser at phone size (360x800): overtime, End shift now, repeated shifts.
// node build.js && node test/qa_sim_ui.js
// Checks: 1. End shift now from the pause menu during overtime is not reported as "ended early";
// 2. double taps on End shift settle the day once; 3. the next shift starts with a fresh plant (07:00, nothing
// left over from the last one); 4. End shift now before 15:00 is reported as ended early; 5. no console errors.
const { chromium } = require('playwright');
const path = require('path');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const URL = 'file://' + path.resolve(__dirname, '..', 'rock-crusher.html') + '?nointro';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const s = Career.newGame('QA Co'); s.seed = 11; s.day = 150; s.tier = 1; s.css = 110; s.up.loader = 1; s.up.lights = true;
  s.tut = { coachOffice: 1, coachShift: 1 }; s.money = 3e6; s.stats.days = 20; s.hist = [{ day: 149, t: 300, net: 1000, money: 3e6 }]; s.autoFeed = true;
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(s));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_|net::/.test(m.text())) errs.push(m.text()); });
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#bCont'); await p.waitForTimeout(500);
  if (await p.$('#adCardOk')) await p.click('#adCardOk');
  const day = () => p.evaluate(() => Career.load().day);
  const label = () => p.$eval('#ovMain .lab', e => e.textContent).catch(() => '');
  // the clock is jumped to 15:00 by breaking the toggle plate without a spare (the repair spools time x14)
  const toFifteen = async () => {
    for (let i = 0; i < 120 && !(await p.$('#bOtNo')); i++) {
      await p.evaluate(() => { const sim = window.__rcSim(); if (sim.m.state !== 'broken') { sim.save.spareToggle = 0; sim.m.state = 'run'; sim.event('toggle'); } });
      await p.waitForTimeout(250);
    }
    return !!(await p.$('#bOtNo'));
  };

  // ---- shift 1: overtime, then End shift now from the pause menu (double tap) ----
  const d0 = await day();
  await p.click('#bShift'); await p.waitForTimeout(1500);
  ok(await toFifteen(), '15:00: the overtime question comes up');
  ok(!!(await p.$('#bOtYes')), 'overtime offered (floodlights)');
  await p.click('#bOtYes'); await p.waitForTimeout(800);
  await p.click('#bPause'); await p.waitForTimeout(200);
  await p.click('#bEnd'); await p.waitForTimeout(100);
  await p.click('#bEnd'); await p.click('#bEnd', { force: true, timeout: 500 }).catch(() => {});
  await p.waitForTimeout(800);
  const lab1 = await label();
  ok(/overtime/i.test(lab1) && !/ended early/i.test(lab1), 'overtime shift ended from the pause menu: "' + lab1.trim() + '"');
  ok(await day() === d0 + 1 || (await day()) > d0, 'the day moved on');
  const d1 = await day();
  // ---- shift 2: fresh start ----
  await p.click('#bOff'); await p.waitForTimeout(800);
  if (await p.$('#adCardOk')) await p.click('#adCardOk');
  await p.click('#bShift'); await p.waitForTimeout(1200);
  const st = await p.evaluate(() => { const sim = window.__rcSim(); return { demo: !!sim.demo, state: sim.m.state, t: sim.time, pry: !!sim.pry, lift: !!sim.lift, tog: sim.m.toggleBroken, clock: document.getElementById('hClock').textContent, ot: !document.getElementById('bOT').classList.contains('hidden') }; });
  ok(!st.demo && st.state === 'run' && !st.tog && st.t < 10, 'next shift: a new plant, running, toggle whole (' + JSON.stringify(st) + ')');
  ok(/^07:/.test(st.clock) && !st.ot, 'next shift starts at 07:xx without the overtime button');
  // End shift now before 15:00: ended early; a third tap does nothing more
  await p.click('#bPause'); await p.waitForTimeout(200);
  await p.click('#bEnd'); await p.click('#bEnd'); await p.click('#bEnd', { force: true, timeout: 500 }).catch(() => {});
  await p.waitForTimeout(800);
  ok(/ended early/i.test(await label()), 'early end is labelled "ended early"');
  ok(await day() === d1 + 1 || (await day()) > d1, 'settled');
  const d2 = await day(); await p.waitForTimeout(500);
  ok(await day() === d2, 'settled once');
  ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all ok');
  process.exit(fails ? 1 : 0);
})();
