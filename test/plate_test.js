// The PLATE and SLITASJE buttons on a beta phone (tools/platetest.js): other plates while the jaw runs; the save's own plates and the players see nothing of it.
// node test/plate_test.js [picture folder]   (needs a built rock-crusher.html)
const { chromium } = require('playwright'), path = require('path'), { Career } = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), out = process.argv[2];
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], s = Career.newGame('M'); s.seed = 7; s.day = 12; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 11; s.autoFeed = true;
  for (const beta of [false, true]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); await c.addInitScript(([sv, beta]) => { if (beta) { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_kit.channel', 'beta'); } else localStorage.setItem('rc_plates', '{"kind":3,"wear":2}'); localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; }, [JSON.stringify(s), beta]);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.resolve(__dirname, '../rock-crusher.html')); await p.waitForTimeout(2500); await p.click('#bCont'); await p.waitForTimeout(500); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.waitForTimeout(3500);
    ok(!await p.isVisible('#rcPlateK').catch(() => false), 'not in the office'); await p.click('#bShift'); await p.waitForTimeout(3500); const st = () => p.evaluate(() => [__rcPlates.kind, __rcPlates.wear].join('.'));
    if (!beta) { ok(!await p.$('#rcPlateK') && await st() === '1.0', 'a player has no button and his own plates'); await c.close(); continue; }
    const seen = []; ok(await p.isVisible('#rcPlateK'), 'the buttons are there while the jaw runs');
    for (let k = 0; k < 4; k++) { for (let w = 0; w < 3; w++) { await p.waitForTimeout(1200); seen.push(await st()); if (out) await p.screenshot({ path: `${out}/btn_${await st()}.png` }); await p.click('#rcPlateW'); } await p.click('#rcPlateK'); }
    ok(seen.join() === '1.0,1.1,1.2,2.0,2.1,2.2,3.0,3.1,3.2,4.0,4.1,4.2', 'every plate, new to worn out: ' + seen); ok(await st() === '1.0', 'and round to the first');
    const mx = await p.evaluate(() => { const k = Object.keys(localStorage).filter(k => /^rc_(save|shift)/.test(k)).map(k => localStorage[k]).join(); return Math.max(...[...k.matchAll(/"wear[MF]":\[([^\]]+)\]/g)].flatMap(m => m[1].split(',').map(Number)), 0); }); ok(mx < 0.45, `the plates in the save are as they were (${mx.toFixed(2)})`); await c.close();
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
})();
