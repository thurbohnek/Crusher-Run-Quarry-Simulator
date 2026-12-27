// The measuring page for a phone (tools/perfpage.js on the test page): runs through all its settings and leaves the game as it was.
// node test/perfpage_test.js   (needs a built rock-crusher.html)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { Career } = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], s = Career.newGame('M'); s.seed = 7; s.day = 12; s.tier = 1; s.css = 90; s.whatsNew6 = 'kept'; s.lastSeen = Date.now(); s.tut = { coachOffice: 1, coachShift: 1 }; s.stats.days = 11; s.autoFeed = true; Object.assign(s.up, { cone: 2, hsi: true });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); await c.addInitScript((sv) => { if (window.NODEV) return; localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; window.RC_PERF_MS = 500; }, JSON.stringify(s));
  const game = fs.readFileSync(path.join(__dirname, '../rock-crusher.html'), 'utf8'); { const h = require('fs').readFileSync('rock-crusher.html', 'utf8'), i = h.indexOf('rcMeas'), g = h.lastIndexOf('<script>', i), q = await b.newContext(), v = await q.newPage();
    ok(h.slice(g, g + 130).includes("if(localStorage.getItem('rc_kit.channel')==='beta'&&localStorage.getItem('rc_kit.dev')==='1'){"), 'in the game itself the button is only for a phone on the beta channel');
    await v.goto('file://' + require('path').resolve('rock-crusher.html')); await v.waitForTimeout(3000); ok(!await v.$('#rcMeas'), 'and a player does not see it'); await q.close(); }
  await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: game + `<script>${fs.readFileSync(path.join(__dirname, '../tools/perfpage.js'), 'utf8')}</script>` })); await c.route(/fonts\./, r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://test.local/'); await p.waitForTimeout(1000); await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('#bShift'); await p.waitForTimeout(2500);
  const st = () => p.evaluate(() => [document.getElementById('cv').width, Look.on, JSON.stringify(Render.probe).replace(/"\w+":false,?/g, '')].join('|')), a = await st(); await p.click('#rcMeas', { force: true }); await p.waitForSelector('#rcRes', { timeout: 90000 }); const r = await p.evaluate(() => RC_PERF);
  ok(r.rows.length === 8 && r.rows.every(x => +x[1] > 0 && +x[4] > 0), 'eight settings measured: ' + r.rows.map(x => `${x[0]} ${x[1]}/s ${x[4]}+${x[5]} ms`).join(' · ')); ok(r.info.length > 20, r.info); ok(r.list.length === 5 && r.list.every(l => /ms · .+tegning .+fysikk/.test(l)), 'the five longest pictures:\n     ' + r.list.join('\n     '));
  const z = await st(); ok(a === z, `the game is as it was (${a} → ${z})`);
  // the same at another machine (asleep in this release: ASLEEP=1)
  if (process.env.ASLEEP) {
  await p.evaluate(() => { document.getElementById('rcRes').remove(); __rcSta().go('hsi'); }); await p.waitForFunction(() => __rcSta().id === 'hsi' && !__rcSta().busy, null, { timeout: 60000 }); await p.waitForTimeout(600); await p.click('#rcMeas', { force: true }); await p.waitForSelector('#rcRes', { timeout: 120000 }); const q = await p.evaluate(() => RC_PERF);
  ok(q.rows.length === 8 && q.rows.every(x => +x[1] > 0 && +x[4] > 0 && +x[5] > 0) && /maskin hsi /.test(q.info), 'at the HSI: ' + q.rows.map(x => `${x[0]} ${x[1]}/s ${x[4]}+${x[5]} ms`).join(' · ') + '\n     ' + q.list.join('\n     '));
  await p.evaluate(() => __rcSta().go('jaw')); await p.waitForFunction(() => __rcSta().id === 'jaw' && !__rcSta().busy, null, { timeout: 60000 }); await p.waitForTimeout(400);
  }
 ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
