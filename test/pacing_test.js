// Even motion: whatever the screen's rhythm, things move the same distance in every picture (no 1-2-1-2 physics steps), a phone that
// is too slow gets slower plant time and no pile-up of steps, and the clock of the shift follows. Frames come by hand.
// node test/pacing_test.js   (needs a built rock-crusher.html)
const { chromium } = require('playwright'), fs = require('fs'); const { Career } = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], s = Career.newGame('P'); s.seed = 7; s.day = 12; s.tier = 2; s.css = 150; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 11;
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await c.addInitScript((sv) => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; window.__q = []; window.__t = 0; window.__hand = false; const raf = window.requestAnimationFrame.bind(window), pn = performance.now.bind(performance); performance.now = () => window.__hand ? window.__t : pn(); window.requestAnimationFrame = f => { if (window.__hand) { window.__q.push(f); return 1; } return raf(f); }; }, JSON.stringify(s));
  await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://test.local/'); await p.waitForTimeout(1000); await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('#bShift'); await p.waitForTimeout(300);
  await p.evaluate(() => { __t = performance.now(); __hand = true; window.__at = []; window.__steps = 0; window.__cost = 0; Render.frame = (sim, sv, w, o) => { __at.push(sim.time - (o.back || 0)); }; Sim.prototype.step = function (dt) { this.time += dt; __steps++; __t += __cost; }; }); await p.waitForTimeout(100);
  // period of the screen (ms), jitter (± ms), cost of a physics step (ms); the pictures' times come late when the page is slow
  const run = (o) => p.evaluate(({ hz, jit, cost, n }) => { const T = 1000 / hz; let r = 5, base = __t; __cost = 0; const go = (k) => { for (let i = 0; i < k; i++) { r = (r * 16807) % 2147483647; const due = Math.max(base + T, __t > base + T ? base + Math.ceil((__t - base) / T) * T : 0); base = due; __t = due; const q = __q; __q = []; for (const f of q) f(due + (r / 2147483647 - 0.5) * 2 * jit); } }; go(120); __cost = cost; go(60); __at.length = 0; __steps = 0; const t0 = __t; go(n); __cost = 0;
    const d = __at.slice(1).map((x, i) => x - __at[i]), m = d.reduce((a, x) => a + x, 0) / d.length; return { m: m * 1000, worst: Math.max(...d.map(x => Math.abs(x / m - 1))), back: Math.min(...d), pics: d.length, steps: __steps / d.length, speed: (__at[__at.length - 1] - __at[0]) / (__t - t0) * 1000 }; }, Object.assign({ jit: 0.8, cost: 0, n: 240 }, o));
  const f = (r) => `${r.m.toFixed(2)} ms a picture, at most ${(r.worst * 100).toFixed(1)} % off, ${r.steps.toFixed(2)} steps, plant time × ${r.speed.toFixed(2)}`;
  let full = 0; for (const hz of [60, 90, 120]) { const r = await run({ hz }); if (hz === 60) full = r.speed; ok(r.worst < 0.03 && Math.abs(r.speed / full - 1) < 0.01, `${hz} Hz with jitter: ${f(r)}`); }
  let r = await run({ hz: 60, cost: 2 }); ok(r.worst < 0.03 && Math.abs(r.speed / full - 1) < 0.01, `60 Hz, 2 ms a step: ${f(r)}`);
  r = await run({ hz: 60, cost: 15 }); ok(r.steps <= 2.01 && r.speed < full && r.speed > full * 0.3 && r.back >= 0, `far too slow (15 ms a step): slower plant time, no pile-up: ${f(r)}`);
  r = await run({ hz: 60 }); ok(r.worst < 0.03 && Math.abs(r.speed / full - 1) < 0.01, `and back at full speed at once: ${f(r)}`);
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
