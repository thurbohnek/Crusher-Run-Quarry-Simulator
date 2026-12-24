// Graphics: Classic / New (24.12.2026): Classic is the default, the switch works in the middle of a shift without a reload,
// is remembered on the device and never written to the save; no errors in New at any size, zoom or weather. node test/look_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [tier, w, h, kind, day] of [[0, 390, 844, 'sun', 5], [1, 360, 640, 'rain', 20], [2, 390, 844, 'fog', 12], [3, 820, 1180, 'snow', 190], [4, 390, 844, 'clear', 165]]) {
    const s = Career.newGame('Look'); s.seed = 9; s.day = day; s.tier = tier; s.up.loader = Math.min(tier, 3); if (tier === 2) s.up.mobile = true; s.stats.days = day - 1; s.lastSeen = Date.now(); s.whatsNew6 = 'kept'; s.tut = { coachOffice: 1, coachShift: 1 };
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::/.test(m.text())) errs.push(m.text()); });
    await c.addInitScript(sv => { localStorage.setItem('rc_kit.dev', '1'); if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; }, JSON.stringify(s));
    await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
    const start = async () => { await p.goto('http://test.local/'); await p.waitForTimeout(900); await p.evaluate(k => { const o = Career.weather; Career.weather = (s, d) => Object.assign({}, o(s, d), { kind: k, wet: k === 'rain' || k === 'snow' ? 1 : 0 }); }, kind); };
    await start(); ok(await p.evaluate(() => !Render.look), `tier ${tier} ${kind}: Classic when nothing is chosen`);
    await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('#bShift'); await p.waitForTimeout(2500);
    // the picture as 24 × 40 colours
    const pic = () => p.evaluate(() => { const c = document.createElement('canvas'); c.width = 24; c.height = 40; const g = c.getContext('2d'); g.drawImage(document.getElementById('cv'), 0, 0, 24, 40); return Array.from(g.getImageData(0, 0, 24, 40).data); });
    const diff = (a, z) => a.reduce((t, v, i) => t + Math.abs(v - z[i]), 0) / a.length, P0 = await pic(), t0 = await p.evaluate(() => __rcSim().time);
    const pick = async v => { await p.click('#bPause'); await p.click('#bSetP'); await p.waitForTimeout(150); await p.click(`[data-look="${v}"]`); await p.waitForTimeout(700); };
    const close = async () => { for (let i = 0; i < 4 && !(await p.isVisible('#bRes').catch(() => false)); i++) { await p.evaluate(() => { const e = [...document.querySelectorAll('#ovMain button')].find(x => /back|close/i.test(x.innerText)); if (e) e.click(); }); await p.waitForTimeout(150); } await p.click('#bRes'); await p.waitForTimeout(1200); };
    await pick(1); ok(await p.evaluate(() => Render.look && localStorage.getItem('rc_look') === 'new' && document.querySelector('[data-look="1"]').classList.contains('pri')), '  New chosen in the pause menu and remembered'); await close();
    const P1 = await pic(); ok(diff(P0, P1) > 6, `  the picture is another one at once (${diff(P0, P1).toFixed(1)})`); ok(await p.evaluate(() => __rcSim().time) > t0, '  the same shift goes on');
    ok(await p.evaluate(() => !/rc_look|"look"/.test(localStorage.getItem('rc_save_v5'))), '  the choice is not in the save');
    // every zoom level, moving and still
    await p.evaluate(async () => { const S = __rcSim(), w = t => new Promise(r => setTimeout(r, t)); for (let i = 0; i < 30; i++) { Render.zoomAt(S, 360, 700, i < 18 ? 0.8 : 1.35); Render.panBy(S, i % 3 ? 40 : -90, i % 2 ? 30 : -30); await w(50); } await w(400); Render.showAll(S); await w(500); Render.resetView(); await w(400); });
    if (tier === 0) { await p.reload(); await p.waitForTimeout(900); ok(await p.evaluate(() => Render.look), '  still New after a restart'); }
    else { await pick(0); await close(); const P2 = await pic(); ok(await p.evaluate(() => !Render.look), '  and back to Classic'); ok(diff(P0, P2) < diff(P0, P1), `  which looks like before (${diff(P0, P2).toFixed(1)} < ${diff(P0, P1).toFixed(1)})`); }
    ok(!errs.length, '  no page errors ' + errs.slice(0, 3)); await c.close();
  }
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
