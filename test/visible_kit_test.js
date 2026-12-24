// Every purchase shows somewhere in the picture (22.12.2026): node test/visible_kit_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const look of ['classic', 'new']) for (const tier of [0, 2, 4]) {
    const s = Career.newGame('Test & Co'); s.seed = 9; s.day = 5; s.tier = tier; s.up.loader = Math.min(tier, 2); s.stats.days = 4; s.lastSeen = Date.now(); s.whatsNew6 = 'kept'; s.tut = { coachOffice: 1, coachShift: 1 };
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await c.addInitScript(l => localStorage.setItem('rc_look', l), look);
    await c.addInitScript(sv => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); window.RC_NOTOUR = 1; }, JSON.stringify(s));
    await c.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') })); await c.route(/fonts\./, r => r.abort());
    await p.goto('http://test.local/'); await p.waitForTimeout(800); await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await p.click('#bShift'); await p.waitForTimeout(2500);
    // near: only the motor plinth (the wheel and the stones move); Show all: the middle of the screen
    let near = true;
    const snap = () => p.evaluate((near) => { const c = document.getElementById('cv'), g = c.getContext('2d'), C = Render.camFor(window.__rcSim()), k = c.width / 720;
      const R = near ? [C.ox * k, (C.oy + 700 * C.Z) * k, 116 * C.Z * k, 156 * C.Z * k] : [0, c.height * 0.2, c.width, c.height * 0.6];
      const x = Math.max(0, Math.round(R[0]));
      return Array.from(g.getImageData(x, Math.round(R[1]), Math.round(R[0] + R[2]) - x, Math.round(R[3])).data.filter((v, i) => i % 4 === 1)); }, near);
    // the camera shake and the running wheel change pixels too: a pixel counts when it differs from both pictures without the thing
    const diff = (a, a2, n) => { let k = 0; for (let i = 0; i < a.length; i++) if (Math.abs(n[i] - a[i]) > 14 && Math.abs(n[i] - a2[i]) > 14) k++; return k; };
    const check = async (ids, where) => { for (const id of ids) {
      const a = await snap(); await p.waitForTimeout(350); const a2 = await snap(); await p.waitForTimeout(350); const a3 = await snap();
      await p.evaluate(i => { window.__rcSim().up[i] = i === 'lines' ? 1 : true; }, id); await p.waitForTimeout(700); const n = await snap();
      await p.evaluate(i => { window.__rcSim().up[i] = i === 'lines' ? 0 : false; }, id); await p.waitForTimeout(700);
      const noise = diff(a, a2, a3), d = diff(a, a2, n); ok(d > noise + 60, `${look}, tier ${tier} ${id} shows ${where} (${d} px, noise ${noise})`);
    } };
    await check(['vfd', 'autogrease'], 'on the crusher');
    near = false; await p.click('#bView'); await p.waitForTimeout(1200);
    await check(['early', 'sales', 'stockloader', 'blast'].concat(tier ? ['truck2', 'grapple', 'lines'] : []), 'in Show all');
    if (tier === 4) {   // the big plant (24.12.2026): each step changes the picture, and the 600 kW cone looks different from the 250 kW one
      await p.evaluate(() => { const u = window.__rcSim().up; u.sikt = u.kjegle = u.stockloader = true; }); await p.waitForTimeout(700);
      await check(['screen2', 'power', 'wash', 'rail'], 'in Show all');
      const cone = async (from, to) => { await p.evaluate(v => { window.__rcSim().up.cone = v; }, from); await p.waitForTimeout(700); const a = await snap(); await p.waitForTimeout(350); const a2 = await snap(); await p.waitForTimeout(350); const a3 = await snap(); await p.evaluate(v => { window.__rcSim().up.cone = v; }, to); await p.waitForTimeout(700); const n = await snap(), noise = diff(a, a2, a3), d = diff(a, a2, n); ok(d > noise + 200, `${look}, tier 4 cone ${from} → ${to} shows in Show all (${d} px, noise ${noise})`); };
      await cone(0, 1); await cone(1, 2);
    }
    ok(!errs.length, `${look}, tier ${tier} no page errors ${errs}`); await c.close();
  }
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
