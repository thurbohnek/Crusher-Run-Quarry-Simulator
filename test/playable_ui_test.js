// the test page in a real browser: starts, all controls, both machines, no errors. node test/playable_ui_test.js (after node playable/build.js)
const { chromium } = require('/opt/npm-tools/node_modules/playwright'), path = require('path');
(async () => { const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, offline: true }), p = await c.newPage(); let bad = 0; const ck = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL ') + t); if (!ok) bad++; };
  p.on('pageerror', e => { ck(false, 'page error: ' + e.message); }); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) ck(false, 'network: ' + r.url()); });
  await p.goto('file://' + path.join(__dirname, '../playable/index.html')); await p.waitForFunction(() => window.PG && PG.sim, null, { timeout: 60000 });
  const S = (f) => p.evaluate(f), txt = (q) => p.textContent(q);
  for (const [m, name] of [[0, 'Impact'], [1, 'Four-roll']]) {
    await p.click(`#mach button:nth-child(${m + 1})`); await p.click('#go'); await p.waitForTimeout(500); ck(await S(() => PG.sim.m.state === 'run'), name + ': starts'); ck((await txt('#go')) === 'Stop', name + ': button says Stop');
    await p.click('#fix'); ck(/first/.test(await txt('#say p')), name + ': new wear parts refused while running');
    for (let i = 1; i <= 4; i++) { const q = `#ct .st:nth-child(${i})`, a = await txt(q + ' b'); await p.click(q + ' button:last-child'); const d = await txt(q + ' b'); await p.click(q + ' button:first-child'); const e = await txt(q + ' b'); ck(a !== d && a === e, `${name}: control ${i} ${a} → ${d} → ${e}`); }
    await p.click('#rock button:nth-child(2)'); ck(await S(() => PG.sim.set.mat === 'granitt'), name + ': granite'); await p.click('#steel'); ck(await S(() => PG.sim.rocks.some(b => b.rock.steel)), name + ': steel dropped');
    await S(() => PG.run(20)); ck(await S(() => PG.sim.outKg > 50), name + ': makes product'); await p.click('#slow'); const t0 = await S(() => PG.sim.time); await p.waitForTimeout(800); const t1 = await S(() => PG.sim.time); ck(t1 > t0 && t1 - t0 < 0.4, `${name}: slow motion (${(t1 - t0).toFixed(2)} s in 0.8 s)`); await p.click('#slow');
    await p.click('#all'); await p.waitForTimeout(400); await p.click('#all'); if (await S(() => PG.sim.m.state === 'run')) await p.click('#go'); await S(() => PG.run(12)); ck(await S(() => PG.sim.m.w < 0.5), name + ': stops'); await p.click('#fix'); ck(await S(() => PG.sim.mod.info(PG.sim).wear === 0), name + ': new wear parts');
    const small = await S(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).map(b => b.textContent + b.getBoundingClientRect().height)); ck(!small.length, name + ': all buttons at least 40 px ' + small);
  }
  console.log(bad ? 'FAILED ' + bad : 'OK'); await b.close(); process.exit(bad ? 1 : 0); })();
