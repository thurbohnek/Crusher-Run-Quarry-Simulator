// The first stones of a shift get their light at once, also when nothing else has a lit picture yet (the driver started early, the belt is empty)
// node test/first_light_test.js
const { chromium } = require('playwright'), fs = require('fs'), S = require('../tools/testcompanies.cjs'); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(process.argv[2] || 'rock-crusher.html', 'utf8');
  for (const app of [false, true]) {
    const s = JSON.parse(JSON.stringify(S.money)); s.lastSeen = Date.now(); s.up.early = true; s.up.loader = 1; s.tut = { coachOffice: 1, coachShift: 1 };
    const c = await b.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, deviceScaleFactor: 2 });
    await c.addInitScript(([s, app]) => { if (!localStorage.getItem('rc_save_v5')) localStorage.setItem('rc_save_v5', s); localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_look', 'new'); localStorage.setItem('rc_look_card', '1'); localStorage.setItem('rc_soft', app ? '1' : '0'); }, [JSON.stringify(s), app]);
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route('**/*', r => r.request().url().startsWith('http://t.local/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await p.goto('http://t.local/'); await p.waitForTimeout(1200); await p.evaluate(() => bCont.click()); await p.waitForTimeout(700); await p.evaluate(() => { for (const i of ['lookOk', 'adCardOk', 'newsOk']) document.getElementById(i)?.click(); bShift.click(); }); await p.waitForTimeout(500);
    await p.waitForFunction(() => window.__rcSim && __rcSim() && __rcSim().rocks.some(x => x.rock.rad > 20 && x.x < 1000), null, { timeout: 20000 }); await p.waitForTimeout(1500);
    const q = await p.evaluate(() => { const R = __rcSim().rocks.filter(x => x.rock.rad > 20 && x.x < 1000), n = R.filter(x => x.rock.cell && x.rock.cell.own === x.rock).length; return [n, R.length]; });
    ok(q[1] > 0 && q[0] === q[1], `${app ? 'in the Android app' : 'in a browser'}: ${q[0]} of ${q[1]} stones have their light 1.5 s after the load`); ok(!errs.length, 'no page errors ' + errs.join()); if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}-${app}.png` }); await c.close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
})();
