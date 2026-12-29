// The cone stays in the picture for the whole shift, also when the heap under its belt grows: no picture may stop halfway (28.12: pileColor asked the cone's
// stand-in save for the rock of the quarry, and the cone disappeared). node test/cone_heap_test.js [shots dir]   HTML=file tries another build
const { chromium } = require('playwright'), fs = require('fs'), load = require('./load'), { Career } = load(load.all()), SHOTS = process.argv[2] || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; }, HTML = fs.readFileSync(process.env.HTML || 'rock-crusher.html', 'utf8');
const mk = (cone) => { const s = Career.newGame('Cone Co'); Object.assign(s, { seed: 9, day: 60, tier: 2, css: 130, money: 9e6, prodAvg: 1800, lastCss: 130, lastHist: [0.06, 0.06, 0.1, 0.16, 0.2, 0.14, 0.1, 0.1, 0.05, 0.03, 0, 0], autoFeed: true, tut: { coachOffice: 1, coachShift: 1, tSpd: 1, dark: 1, hyd: 1 }, lastSeen: Date.now(), whatsNew6: 'kept', cfgSeen: 1, at: 'cone' });
  Object.assign(s.up, { loader: 2, breaker: true, sikt: true, kjegle: true, cone }); s.stock.f3263 = 4000; s.stats.totalT = 90000; s.stats.days = 59; return s; };
(async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  for (const [look, cone] of [['new', 0], ['new', 1], ['new', 2], ['classic', 1], ['classic', 2]].filter(x => !process.env.ONLY || x.join('') === process.env.ONLY)) {
    const ctx = await b.newContext({ viewport: { width: 440, height: 743 }, hasTouch: true }), T = `${look}, cone ${cone}: `, errs = [];
    await ctx.addInitScript(([sv, l]) => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); localStorage.setItem('rc_look', l); window.RC_NOTOUR = 1; }, [JSON.stringify(mk(cone)), look]);
    await ctx.route('**/*', r => r.request().url() === 'http://test.local/' ? r.fulfill({ contentType: 'text/html', body: HTML }) : r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await p.goto('http://test.local/'); await p.waitForTimeout(600); await p.click('#bCont'); await p.waitForTimeout(500);
    await p.evaluate(() => { for (const i of ['lookCard', 'wnCard', 'adCard', 'newsCard']) { const e = document.getElementById(i); if (e) e.remove(); } }); if (!await p.$('#bShift')) { console.log(await p.evaluate(() => document.body.innerText.slice(0, 600))); }
    await p.click('#bShift', { timeout: 5000 }); await p.waitForTimeout(1200); if (await p.$('#stHelpOk')) await p.tap('#stHelpOk').catch(() => {});
    await p.click('#bView').catch(() => {}); await p.waitForTimeout(600); const R = []; for (let k = 0; k < 6; k++) { R.push(await p.evaluate(() => { const s = __rcSta().sim; if (!s) return null; s.set.tph = s.T ? s.T.tph[0] : 200; if (s.m.state !== 'run' && s.start) s.start(); for (let i = 0; i < 120 * 20; i++) s.step(1 / 120); s.fx.length = 0; return Math.round(s.heap().R); })); await p.waitForTimeout(500); }
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${look}_${cone}.png` });
    ok(R[5] > 40, T + `a heap grows under the belt (${R.join(' ')})`); ok(!errs.length, T + 'every picture is finished ' + [...new Set(errs)].join(' | ')); await ctx.close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
})();
