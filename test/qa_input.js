// QA: a lost pointerup/pointercancel must not leave the shift's input dead (phone size, touch).
// node build.js && node test/qa_input.js
const { chromium } = require('playwright');
const path = require('path');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const URL = 'file://' + path.resolve(__dirname, '..', 'rock-crusher.html') + '?nointro';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const s = Career.newGame('QA Co'); s.seed = 5; s.day = 20; s.tier = 1; s.tut = { coachOffice: 1, coachShift: 1 }; s.money = 1e6;
  s.stats.days = 19; s.hist = [{ day: 19, t: 300, net: 1000, money: 1e6 }];
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(s));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_|net::/.test(m.text())) errs.push(m.text()); });
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#bCont'); await p.waitForTimeout(500);
  if (await p.$('#adCardOk')) await p.click('#adCardOk');
  await p.click('#bShift'); await p.waitForTimeout(1500);
  // the pan gesture with no tool selected: down, move, up on the canvas
  const pan = (id, lose) => p.evaluate(({ id, lose }) => {
    const cv = document.getElementById('cv') || document.querySelector('canvas');
    const r = cv.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const ev = (t, dx) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, isPrimary: true, pointerType: 'touch', clientX: x + dx, clientY: y, bubbles: true }));
    const c0 = Render.camBase(window.__rcSim()).cx;
    ev('pointerdown', 0); for (let i = 1; i <= 6; i++) ev('pointermove', -i * 15); if (!lose) ev('pointerup', -90);
    return Render.camBase(window.__rcSim()).cx - c0;
  }, { id, lose });
  const d1 = await pan(11, false);
  ok(Math.abs(d1) > 1, 'a normal drag pans the view (moved ' + d1.toFixed(1) + ')');
  await pan(12, true);   // its pointerup never arrives
  const d2 = await pan(13, false);
  ok(Math.abs(d2) > 1, 'after a lost pointerup the next drag still pans (moved ' + d2.toFixed(1) + ')');
  ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
})();
