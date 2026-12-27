// The resolution (24.12 and 25.12.2026): simulated phones. Every change paints all layers again, so there are at most two in a
// shift, never up to a level that failed, and power saving (a steady 30 or 48 Hz) does not make the picture soft.
// node test/quality_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], s = Career.newGame('Q'); s.seed = 7; s.day = 12; s.tier = 0; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 11;
  // The game's frames come by hand. A phone: hz (of the screen), cap (of the phone itself: power saving) and cost(width), the ms a
  // picture takes, of which the part `cpu` is our own work and the rest the graphics chip's. Nothing is really drawn.
  const phone = async (o, keep) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
    await c.addInitScript(([sv, keep]) => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); for (const k in keep) localStorage.setItem(k, keep[k]); window.RC_NOTOUR = 1; window.__q = []; window.__t = 0; window.__hand = false; const raf = window.requestAnimationFrame.bind(window), pn = performance.now.bind(performance); performance.now = () => window.__hand ? window.__t : pn(); window.requestAnimationFrame = f => { if (window.__hand) { window.__q.push(f); return 1; } return raf(f); };
      window.__ph = {}; window.__w = [];
      const cv = () => document.getElementById('cv').width;
      window.__run = (sec) => { const P = __ph, tick = 1000 / Math.min(P.hz, P.cap || 999), end = __t + sec * 1000; while (__t < end) { const q = __q, t0 = __t; __q = []; window.__drew = 0; for (const f of q) f(t0); const need = Math.max(__t - t0, __drew ? P.ms(cv()) : 0); __t = t0 + Math.max(1, Math.ceil(need / tick - 0.02)) * tick; if (cv() !== __w[__w.length - 1]) __w.push(cv()); } return cv(); }; }, [JSON.stringify(s), keep || {}]);
    await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://test.local/'); await p.waitForTimeout(1000); await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    const set = (o) => p.evaluate(o => { __ph = Object.assign(__ph, { cap: 0, cpu: 0.4 }, o); __ph.ms = new Function('w', 'return ' + o.cost); }, o);
    await set(o); await p.evaluate(() => { __t = performance.now(); __hand = true; Render.frame = () => { __drew = 1; __t += __ph.ms(document.getElementById('cv').width) * __ph.cpu; }; Sim.prototype.step = () => {}; }); await p.waitForTimeout(250);
    const run = (sec) => p.evaluate(s => __run(s), sec);
    const start = async () => { await run(2); await p.evaluate(() => document.getElementById('bShift').click()); await p.evaluate(() => { __w = [document.getElementById('cv').width]; }); };
    await start();
    return { p, run, set, start, steps: () => p.evaluate(() => __w.length - 1), mem: () => p.evaluate(() => JSON.parse(localStorage.getItem('rc_q') || '{}')), store: () => p.evaluate(() => ({ rc_q: localStorage.getItem('rc_q') })),
      pause: async () => { await p.evaluate(() => document.getElementById('bPause').click()); await run(3); }, resume: async () => { await p.evaluate(() => document.getElementById('bRes').click()); }, close: () => c.close() };
  };
  let P, w;
  P = await phone({ hz: 120, cost: '4' }); w = await P.run(100); ok(w === 780 && await P.steps() === 0, `fast, 120 Hz: full size all shift, no changes (${w})`); await P.close();
  P = await phone({ hz: 90, cost: '8' }); w = await P.run(60); ok(w === 780 && await P.steps() === 0, `90 Hz: the same (${w})`); await P.close();
  P = await phone({ hz: 60, cost: '8' }); w = await P.run(30); await P.set({ hz: 60, cost: '60' }); await P.run(1.5); await P.set({ hz: 60, cost: '8' }); w = await P.run(20); ok(w === 780 && await P.steps() === 0, 'a hitch of a second and a half changes nothing'); await P.close();
  // the middle phone keeps 60 at 1.5 and not at 2 (the graphics chip is the limit)
  P = await phone({ hz: 60, cost: 'w > 600 ? 20 : 12', cpu: 0.3 }); w = await P.run(140); let n = await P.steps(); ok(w === 585 && n === 1, `60 Hz, too much at full size: down to what it keeps up with (${w}), ${n} changes`);
  await P.pause(); await P.resume(); ok(await P.run(40) === 585 && await P.steps() <= 3, 'a pause: the step in between is tried once, and it goes back to the level that worked');
  n = await P.steps(); await P.run(30); await P.pause(); await P.resume(); ok(await P.run(30) === 585 && await P.steps() === n, 'the next pause does not try again what failed'); let kept = await P.store(); await P.close();
  P = await phone({ hz: 60, cost: 'w > 600 ? 20 : 12', cpu: 0.3 }, kept); w = await P.run(100); ok(w === 585 && await P.steps() === 0, `the next day the game starts there: no changes at all (${w})`); await P.close();
  { const m = JSON.parse(kept.rc_q); for (const k in m) m[k].until = Date.now() - 1000; P = await phone({ hz: 60, cost: '6', cpu: 0.5 }, { rc_q: JSON.stringify(m) }); await P.run(40); ok(await P.steps() === 0, 'when that has run out, not in the middle of a shift'); await P.pause(); w = await P.run(1); ok(w > 585, `but in the pause, one step (${w})`); await P.resume(); await P.close(); }
  P = await phone({ hz: 60, cost: '6' }, { rc_q: JSON.stringify({ new: { good: 1, bad: 1.25, until: Date.now() + 1e9, n: 3 }, classic: { good: 1, bad: 1.25, until: Date.now() + 1e9, n: 3 } }) }); ok(await P.run(5) === 780, 'what an older, slower version noted is forgotten: full size'); await P.close();
  P = await phone({ hz: 60, cost: 'Math.random() < (w > 700 ? 0.2 : 0.02) ? 30 : 8' }); w = await P.run(60); ok(w >= 660 && w < 780 && await P.steps() === 1, `every fifth picture late, all the time: one small step down (${w})`); await P.close();
  P = await phone({ hz: 60, cost: 'Math.random() < 0.06 ? 160 : 8' }); w = await P.run(100); ok(w === 780 && await P.steps() === 0, `hitches now and then: the picture stays sharp (${w})`); await P.close();
  // slow: far down in one step, and no more than two
  P = await phone({ hz: 60, cost: 'w / 780 * 60', cpu: 0.5 }); w = await P.run(140); n = await P.steps(); ok(w <= 390 && n <= 2, `slow: ${w} after ${n} change(s)`); await P.close();
  P = await phone({ hz: 60, cost: '70', cpu: 0.9 }); w = await P.run(140); n = await P.steps(); ok(w >= 292 && n <= 2, `slow whatever the size: ${w}, ${n} change(s)`); await P.close();
  // power saving from the start, and switched on in the middle of a shift
  for (const cap of [30, 48]) { P = await phone({ hz: 60, cap, cost: '9' }); w = await P.run(100); ok(w === 780 && await P.steps() === 0, `power saving, ${cap} Hz: stays sharp (${w})`); await P.close(); }
  P = await phone({ hz: 120, cost: '9' }); await P.run(30); await P.set({ hz: 120, cap: 30, cost: '9' }); w = await P.run(60); ok(w === 780 && await P.steps() === 0, `power saving begins in a shift: stays sharp (${w})`); ok(!Object.values(await P.mem()).some(m => m.bad), 'and nothing is noted as failed');
  await P.set({ hz: 120, cost: 'w > 600 ? 34 : 10' }); await P.pause(); await P.resume(); w = await P.run(40); ok(w < 780, `power saving is over (seen in a pause) and the phone is really slow: fewer pixels (${w})`); await P.close();
  // a slow start (hot, downloading): soft, and it comes back without a jump up and down
  P = await phone({ hz: 60, cost: '34' }); w = await P.run(20); ok(w <= 585, `a slow spell: fewer pixels (${w})`); await P.set({ hz: 60, cost: '7' }); await P.run(70); await P.pause(); await P.resume(); n = await P.steps(); await P.run(40); ok(n <= 3, `never more than two changes in play (${n} with the pause)`); await P.close();
  // each look has its own level
  P = await phone({ hz: 60, cost: '6' }, { rc_look: 'classic', rc_q: JSON.stringify({ v: 3, new: { good: 1, bad: 1.25, until: Date.now() + 1e7, n: 1 }, classic: { good: 2 } }) }); ok(await P.run(5) === 780, 'Classic starts at its own level'); await P.pause(); await P.p.evaluate(() => Look.set('new')); ok(await P.run(2) === 390, 'New at its own'); await P.close();
  P = await phone({ hz: 60, cost: '6' }, { rc_q: '{"new":5,"classic":{"good":"x","bad":null}}' }); ok(await P.run(5) === 780, 'a broken note is ignored'); await P.close();
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
