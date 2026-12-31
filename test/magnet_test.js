// The overband magnet: what the shop says, the message when it takes steel, and why the toggle plate still breaks.
// node test/magnet_test.js [screenshot dir]   (needs playwright and a built index.html)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), DIR = path.join(__dirname, '..'), OUT = process.argv[2];
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career: C } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const save = (tier, up) => { const s = C.newGame('Rock Ltd'); Object.assign(s, { day: 20, tier, money: 9e6, lastSeen: 0, whatsNew6: 'kept', tut: { coachOffice: 1, coachShift: 1 } }); Object.assign(s.up, up); return s; };
(async () => {
  { const tip = (tier) => { const s = save(tier, { magnet: true }); return C.advice ? C.advice(s, {}, { toggles: 1, runT: 100, trips: 0, jamT: 0 }) : ''; };
    ok(/after the jaw/.test(tip(0)) && !/ydraulic/.test(tip(0)), 'foreman, PE-400: the magnet sits after the jaw, no word of hydraulics'); ok(/Hydraulic/.test(tip(1)), 'foreman, PE-600: hydraulics are mentioned'); }
  const b = await chromium.launch({ args: ['--mute-audio'] });
  for (const [tier, look] of [[0, 'classic'], [0, 'new'], [1, 'new']]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), errs = [];
    await c.addInitScript(([s, l]) => { if (!localStorage.getItem('zz')) { localStorage.setItem('zz', '1'); localStorage.setItem('rc_save_v5', s); localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_look_card', '1'); localStorage.setItem('rc_look', l); } }, [JSON.stringify(save(tier, { magnet: true })), look]);
    const html = fs.readFileSync(DIR + '/index.html', 'utf8').replace('window.__rcSim = () => DEV() ?', 'window.__rcSim = () => true ?');
    await c.route('**/*', r => r.request().url().startsWith('http://t.local/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); const T = `PE ${tier} ${look}: `;
    await p.goto('http://t.local/'); await p.waitForTimeout(2000); await p.click('#bCont'); await p.waitForTimeout(800); await p.evaluate(() => { const e = document.getElementById('adCardOk'); if (e) e.click(); });
    await p.evaluate(() => { document.querySelector('[data-t="equipment"]').click(); document.querySelector('[data-g="to"]').click(); document.querySelector('[data-more="magnet"]').click(); }); await p.waitForTimeout(300);
    const card = await p.$eval('[data-item="magnet"]+.smore', e => e.innerText); ok(/over the belt/.test(card) && /cannot stop steel/.test(card) && /hydraulic/.test(card) === (tier > 0), T + 'the shop says where it hangs and what it does not do' + (tier ? ', and names the hydraulics' : ''));
    if (OUT) { await p.$eval('[data-item="magnet"]', e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/magshop_${tier}_${look}.png` }); }
    await p.click('#bShift'); await p.waitForTimeout(3000);
    await p.evaluate(() => { const s = __rcSim(); s.emit('magnet', { x: Machine.G.BELT_X0 + 80, y: Machine.G.BELT_Y - 60 }); });
    let saw = false; for (let i = 0; i < 40 && !saw; i++) { await p.waitForTimeout(200); saw = await p.evaluate(() => /pulled steel off the belt/.test(document.getElementById('toast').innerText)); if (saw && OUT) await p.screenshot({ path: `${OUT}/magfx_${tier}_${look}.png` }); } ok(saw, T + 'a message when it takes steel');
    await p.evaluate(() => { const s = __rcSim(); if (s.m.state !== 'run') s.start(); }); await p.waitForTimeout(4000); await p.evaluate(() => { __rcSim().m.state = 'run'; __rcSim().event('toggle'); });
    let why = false; for (let i = 0; i < 90 && !why; i++) { await p.waitForTimeout(200); why = await p.evaluate(() => /after the jaw: it cannot stop this/.test(document.getElementById('toast').innerText)); } ok(why, T + 'a broken toggle plate is explained to the owner of a magnet'); if (why && OUT) await p.screenshot({ path: `${OUT}/magtog_${tier}_${look}.png` });
    ok(!errs.length, T + 'no errors ' + errs.join(' | ')); await c.close();
  }
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
