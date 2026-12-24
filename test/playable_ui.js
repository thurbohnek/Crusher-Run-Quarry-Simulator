// node test/playable_ui.js [outdir]: the built test page in a browser: every button and slider, both stages, all views, sound, no errors, big enough to touch
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  for (const [w, h] of [[390, 844], [360, 640], [1280, 800]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w > 500 ? 1 : 2, hasTouch: w < 500, offline: true }), p = await c.newPage(), err = [], net = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('request', r => !/^(file|data|blob):/.test(r.url()) && net.push(r.url()));
    await p.goto('file://' + path.join(__dirname, '../playable/index.html?seed=7')); await p.waitForTimeout(2500); const tag = `${w}x${h} `;
    for (const stage of ['cone', 'tower']) {
      await p.click('#tab-' + stage); await p.waitForTimeout(1500);
      const m = await p.evaluate(() => { const r = []; for (const e of document.querySelectorAll('button,input')) { const q = e.getBoundingClientRect(); if (q.width) r.push([e.textContent || e.ariaLabel, q.width, q.height, q.left, q.right, q.bottom, e.scrollWidth > e.clientWidth + 1]); } return { r, W: document.getElementById('wrap').getBoundingClientRect().toJSON(), over: [...document.querySelectorAll('#hud .val,.lab,#rows .v')].filter(e => e.scrollWidth > e.clientWidth + 2 && e.clientWidth).map(e => e.textContent) }; });
      ok(m.r.every(e => e[2] >= 36 && e[1] >= 36), tag + stage + ': buttons at least 36 px'); const cut = m.r.filter(e => e[6] || e[3] < m.W.left - 1 || e[4] > m.W.right + 1 || e[5] > m.W.bottom + 1).map(e => e[0]); ok(!cut.length, tag + stage + ': no button cut off ' + cut); ok(!m.over.length, tag + stage + ': no text cut off ' + m.over);
      for (const v of await p.$$eval('#views button', l => l.map(e => e.id))) { await p.click('#' + v); await p.waitForTimeout(900); if (out) await p.screenshot({ path: `${out}/${w}_${stage}_${v.slice(5)}.jpg`, type: 'jpeg', quality: 86 }); }
      const n = await p.$$eval('#btns button', l => l.length); for (let i = 1; i < n; i++) { await p.click(`#btns button:nth-child(${i + 1})`); await p.waitForTimeout(250); }
      for (const r of await p.$$eval('#rows .row', l => l.map(e => e.id))) { const v0 = await p.textContent(`#${r} .v`); await p.click(`#${r} .p`); await p.waitForTimeout(200); const q = await (await p.$(`#${r} input`)).boundingBox(); await p.mouse.click(q.x + q.width * 0.8, q.y + q.height / 2); await p.waitForTimeout(250); const v1 = await p.textContent(`#${r} .v`); ok(v0 !== v1, tag + stage + `: ${r} ${v0} -> ${v1}`); }
      await p.waitForTimeout(3600); if ((await p.textContent('#state')) === 'Running') { await p.click('#btns button:nth-child(1)'); await p.waitForTimeout(500); ok((await p.textContent('#state')) === 'Stopped', tag + stage + ': stop'); await p.click('#btns button:nth-child(1)'); await p.waitForTimeout(500); ok((await p.textContent('#state')) !== 'Stopped', tag + stage + ': start'); }
      const box = await (await p.$('#cv')).boundingBox(), C0 = await p.evaluate(() => ({ ...PLAY.C })); await p.mouse.move(box.x + 60, box.y + 260); await p.mouse.down(); await p.mouse.move(box.x + 130, box.y + 300, { steps: 4 }); await p.mouse.up(); await p.mouse.wheel(0, -300); await p.waitForTimeout(300); const C1 = await p.evaluate(() => ({ ...PLAY.C })); ok(C1.Z > C0.Z && C1.ox !== C0.ox, tag + stage + ': drag and zoom');
    }
    await p.click('#snd'); await p.waitForFunction(() => Sound.ready, null, { timeout: 20000 }).catch(() => {}); ok(await p.evaluate(() => Sound.state === 'running' && Sound.ready), tag + 'sound: ' + await p.evaluate(() => Sound.state + ' ' + Sound.ready));
    ok(!err.length, tag + 'no errors ' + err.slice(0, 3)); ok(!net.length, tag + 'nothing loaded from the net ' + net.slice(0, 2)); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
})();
