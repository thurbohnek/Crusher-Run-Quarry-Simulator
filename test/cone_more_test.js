// A stone stuck in the cone, or a tripped motor: More blinks, then Clear, and Clear puts it right. SHOT=prefix saves pictures. node test/cone_more_test.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), load = require('./load'), { Career } = load(load.all()); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'), out = process.env.SHOT;
  for (const bare of [false, true]) {
    const s = Career.newGame('More Ltd'); s.money = 3e8; s.day = 30; s.stats.days = 29; s.tut = { coachOffice: 1, coachShift: 1 }; Career.buyTier(s, 2, true); Career.buyUpgrade(s, 'cone1', bare); s.stock.f3263 = 9000; s.stock.f63120 = 9000; s.at = 'cone'; s.lastSeen = Date.now(); s.sta = { set: {}, seen: { cone: 1 } };
    const c = await b.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, deviceScaleFactor: 1.5 }); await c.addInitScript(v => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', v); window.RC_NOTOUR = 1; localStorage.setItem('rc_look', 'new'); }, JSON.stringify(s));
    const p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message)); await p.route('**/*', r => r.request().url().startsWith('http://localhost/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await p.goto('http://localhost/'); await p.waitForSelector('#bCont'); await p.evaluate(() => bCont.click()); await p.waitForTimeout(2500); await p.evaluate(() => { for (const i of ['lookOk', 'newsOk', 'adCardOk']) { const e = document.getElementById(i); if (e) e.click(); } bShift.click(); });
    await p.waitForFunction(() => window.__rcSta && __rcSta() && __rcSta().id === 'cone' && !__rcSta().busy, null, { timeout: 60000 }); await p.waitForTimeout(2500);
    const q = () => p.evaluate(() => ({ more: stMoreB.classList.contains('now'), clear: !!document.querySelector('#stMore .tb.now'), jam: !!__rcSta().sim.jam, m: __rcSta().sim.m.state, say: toast.innerText })), T = bare ? 'bare: ' : '';
    ok(await p.evaluate(() => { const a = document.querySelector('#stAuto svg').getBoundingClientRect(), b = document.querySelector('#stAuto .auto').getBoundingClientRect(); return !document.querySelector('#stAuto .price') || a.right <= b.left + 1; }), T + 'the price does not cover the icon of Tip load');
    let r = await q(); ok(!r.more && !r.clear, T + 'nothing wrong: More is quiet');
    for (const kind of ['block', 'slab', 'trip']) {
      await p.evaluate(k => __rcSta().sim.cause(k), kind); await p.waitForTimeout(3500); r = await q();
      if (bare) { ok(!r.more, T + kind + ': no Clear on this machine, so More is quiet'); break; }
      ok(r.more && r.clear, `${kind}: More blinks (${r.say.trim()})`); if (out) await p.screenshot({ path: `${out}-${kind}1.png` });
      await p.tap('#stMoreB'); await p.waitForTimeout(400); r = await q(); ok(!r.more && r.clear, '   opened: Clear blinks instead'); if (out) await p.screenshot({ path: `${out}-${kind}2.png` });
      await p.tap('#stMore .tb.now'); await p.waitForTimeout(6500); r = await q(); ok(!r.more && !r.jam && r.m !== 'trip', '   Clear puts it right, and the blinking stops'); await p.evaluate(() => { if (__rcSta().sim.m.state === 'stop') stPower.click(); }); await p.waitForTimeout(1500);
    }
    if (!bare) {   // a big block on the feeder: feeder to 0, then the sledge, as a player does it with a finger
      await p.evaluate(() => { const m = __rcSta().sim; m.nextJam = 0; m.loader.big = 0; m.bigOf = () => Object.getPrototypeOf(m).bigOf.call(m, 'block'); }); const big = await p.waitForFunction(() => { const m = __rcSta().sim; m.nextJam = Math.min(m.nextJam, 0); if (m.jam) m.clear(); if (m.m.state === 'stop' && !(m.clearing > 0)) m.start(); const b = m.bigOn; return b && b.x > -330; }, null, { timeout: 90000 }).then(() => true, () => false); ok(big, 'a big block comes along the feeder');
      const at = () => p.evaluate(() => { const b = __rcSta().sim.bigOn, C = __rcSta().C, r = cv.getBoundingClientRect(); return b ? [(b.x * C.Z + C.ox) * r.width / 720 + r.left, (b.y * C.Z + C.oy) * r.width / 720 + r.top] : null; });
      await p.evaluate(() => { __rcSta().sim.set.tph = 0; }); await p.waitForTimeout(1500); const told = await p.waitForFunction(() => /big block/.test(toast.innerText), null, { timeout: 12000 }).then(() => true, () => false); ok(told, 'he is told what to do: ' + (await q()).say.trim()); await p.click('[data-tool=hammer]'); if (out) await p.screenshot({ path: `${out}-big1.png` });
      let n = 0; for (; n < 14; n++) { const q = await at(); if (!q) break; await p.mouse.move(q[0], q[1]); await p.mouse.down(); await p.waitForTimeout(900); if (out && n < 4) await p.screenshot({ path: `${out}-hit${n}.png` }); await p.mouse.up(); await p.waitForTimeout(1100); }
      ok(n > 1 && n < 14 && !await at(), `the sledge splits it on the feeder (${n} blows)`); if (out) await p.screenshot({ path: `${out}-big3.png` });
    }
    ok(!er.length, T + 'no errors ' + er); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
})();
