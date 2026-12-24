// The resolution on a 60 Hz phone (24.12.2026): a slow spell lowers it, and it comes back when the phone keeps up again. node test/quality_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), s = Career.newGame('Q'); s.seed = 7; s.day = 12; s.tier = 0; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 11;
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
  // the game's frames come by hand: window.__run(ms per frame, seconds); nothing is drawn, only the sizes are looked at
  await c.addInitScript(sv => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; window.__q = []; window.__t = 0; window.__hand = false; const raf = window.requestAnimationFrame.bind(window), pn = performance.now.bind(performance); performance.now = () => window.__hand ? window.__t : pn(); window.requestAnimationFrame = f => { if (window.__hand) { window.__q.push(f); return 1; } return raf(f); };
    window.__run = (ms, sec) => { for (let t = 0; t < sec * 1000; t += ms) { window.__t += ms; const q = window.__q; window.__q = []; for (const f of q) f(window.__t); } return document.getElementById('cv').width; }; }, JSON.stringify(s));
  await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://test.local/'); await p.waitForTimeout(1200); await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('#bShift'); await p.waitForTimeout(800);
  await p.evaluate(() => { __t = performance.now(); __hand = true; Render.frame = () => {}; Sim.prototype.step = () => {}; }); await p.waitForTimeout(300);
  const run = (ms, sec) => p.evaluate(([a, b]) => __run(a, b), [ms, sec]);
  await run(16.7, 60); const w0 = await run(16.7, 1); ok(w0 === 780, `steady 60 Hz: 2 pixels per CSS pixel (${w0})`);
  ok(await run(60, 1.5) === w0, 'a hitch of a second and a half changes nothing'); await run(16.7, 6);
  const w1 = await run(34, 20); ok(w1 <= 390, `a slow spell: fewer pixels (${w1})`);
  const w2 = await run(16.7, 60); ok(w2 === w0, `60 Hz again: back to full size (${w2})`);
  // a phone that keeps up at 1.5 but not at 1.75: it must not jump up and down
  const seen = await p.evaluate(() => { let ups = 0, last = document.getElementById('cv').width; for (let i = 0; i < 240; i++) { const w = __run(document.getElementById('cv').width > 600 ? 26 : 16.7, 1); if (w > last) ups++; last = w; } return [ups, last]; });
  ok(seen[0] <= 4, `on the edge: tried again only now and then (${seen[0]} times in 4 minutes, ends at ${seen[1]})`);
  ok(!errs.length, 'no page errors ' + errs); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
