// The start of a shift: from the whole machine in to the ordinary view in about 2 s; a tap hurries it; nothing with reduced motion; not after a pause. node test/intro_test.js
const { chromium } = require('playwright'), fs = require('fs'), load = require('./load'), { Career } = load(load.all()), TC = require('../tools/testcompanies.cjs'); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(process.env.HTML || 'rock-crusher.html', 'utf8');
  for (const [it, how] of [['j4', ''], ['j0', 'tap'], ['j2', 'reduce'], ['c0', ''], ['c2', 'tap'], ['c1', 'reduce']]) {
    const k = +it[1], cone = it[0] === 'c', s = cone ? JSON.parse(JSON.stringify(TC['cone' + k])) : Career.newGame('Intro Co'); if (cone) s.sta = { set: {}, seen: { cone: 1 } }; else { s.money = 3e8; s.day = 30; s.stats.days = 29; if (k) Career.buyTier(s, k, true); } s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now();
    const c = await b.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, reducedMotion: how === 'reduce' ? 'reduce' : 'no-preference' }); await c.addInitScript((v) => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_look', 'new'); localStorage.setItem('rc_look_card', '1'); if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', v); }, JSON.stringify(s));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route('**/*', r => r.request().url().startsWith('http://t.local/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await p.goto('http://t.local/'); await p.waitForSelector('#bCont'); await p.evaluate(() => bCont.click()); await p.waitForTimeout(600);
    const Z = () => p.evaluate(() => { const S = __rcSta(); return S.id === 'jaw' ? Render.camFor(S.jaw).Z : S.C.Z; }), T = it + ' ' + (how || 'left alone') + ': ';
    const z0 = await p.evaluate(() => { for (const i of ['lookOk', 'adCardOk', 'newsOk']) document.getElementById(i)?.click(); bShift.click(); const S = __rcSta(); return S.id === 'jaw' ? Render.camFor(S.jaw).Z : S.C.Z; });
    if (how === 'tap') { await p.waitForTimeout(100); await p.touchscreen.tap(190, 640); await p.waitForTimeout(1500); } else await p.waitForTimeout(5000);
    const z1 = await Z(), want = cone ? [0.34, 0.37, 0.39][k] : [0.5, 0.63, 0.72, 0.8, 0.84][k]; ok(Math.abs(z1 - want) < 0.003, T + `ends in the ordinary view (${z0.toFixed(3)} -> ${z1.toFixed(3)})`); ok(how === 'reduce' ? Math.abs(z0 - z1) < 0.003 : z0 < z1 * 0.8, T + (how === 'reduce' ? 'no movement' : 'begins wide'));
    await p.evaluate(() => bPause.click()).catch(() => p.evaluate(() => document.querySelector('.pause:last-child').click())); await p.waitForTimeout(300); await p.evaluate(() => { const r = [...document.querySelectorAll('button')].find(x => x.offsetParent && /^(Resume|Continue|Back to work)/i.test(x.textContent.trim())); if (r) r.click(); }); await p.waitForTimeout(80); ok(Math.abs(await Z() - want) < 0.003, T + 'the view stands still after a pause'); ok(!errs.length, T + 'no page errors ' + errs.join()); await c.close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
})();
