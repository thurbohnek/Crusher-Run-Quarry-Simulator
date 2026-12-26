// Players of today meet the new version: a company made and played IN THE LIVE BUILD, closed in the middle of a shift, opened in this build.
// node test/upgrade_test.js <index.html of the live build> [shots dir]   (needs rock-crusher.html: node build.js; the live build: git show origin/live:index.html > /tmp/live.html)
const { chromium } = require('playwright'), fs = require('fs'), L = require('./load')(require('./load').all()), { Career } = L;
const LIVE = fs.readFileSync(process.argv[2], 'utf8'), NEW = fs.readFileSync('rock-crusher.html', 'utf8'), DIR = process.argv[3]; if (DIR) fs.mkdirSync(DIR, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = (n, o, up, oldEcon) => { const s = Career.newGame(n); Object.assign(s, { lastSeen: 0, tut: { coachOffice: 1, coachShift: 1 }, prodAvg: 400, autoFeed: true, lastHist: [.1, .1, .15, .2, .2, .15, .1, 0, 0, 0, 0, 0], lastCss: o.css }, o); Object.assign(s.up, up); for (const k of ['cone', 'mill', 'sizer', 'rolls', 'gyr', 'detector', 'skip']) if (!(k in up)) delete s.up[k]; s.stats.days = s.day - 1; s.stats.totalT = o.day * 300; if (oldEcon) { delete s.econ; s.whatsNew6 = 'kept'; } Career.genOffers(s); return s; };
const CASES = [
  ['new player, PE-400', mk('Small Ltd', { seed: 3, day: 5, tier: 0, css: 70, money: 61000 }, {}), false],
  ['first economy, PE-1200 with everything, Double Pay', mk('Old Ltd', { seed: 4, day: 90, tier: 3, css: 180, money: 4.4e6 }, { breaker: 2, hydro: true, vfd: true, sikt: true, kjegle: true, vsi: true, loader: 3, truck2: true, lines: 2, sales: true, blast: true, dust: true, autogrease: true, magnet: true, lights: true }, true), true],
  ['first economy, PE-600, impact crusher', mk('Imp Ltd', { seed: 6, day: 30, tier: 1, css: 90, money: 300000, loan: 90000 }, { breaker: 1, loader: 1, sikt: true, hsi: true }, true), false],
  ['long economy, PE-900 and cone, Double Pay', mk('Long Ltd', { seed: 5, day: 60, tier: 2, css: 150, money: 2.2e6, econ: 6 }, { breaker: 2, vfd: true, loader: 2, sikt: true, kjegle: true, autogrease: true }), true]];
(async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  for (const [name, save, pay] of CASES) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); let html = LIVE;
    await c.addInitScript(([s, pay]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', 1); localStorage.setItem('rc_save_v5', s); localStorage.setItem('rc_kit.dev', '1'); if (pay) localStorage.setItem('rc_pay2x', '1'); } }, [JSON.stringify(save), pay]);
    await c.route('**/*', r => r.request().url().startsWith('http://t.local/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_|load/i.test(m.text()) && errs.push(m.text()));
    const js = (sel) => p.evaluate(s => document.querySelector(s)?.click(), sel), ls = () => p.evaluate(() => ({ save: JSON.parse(localStorage.getItem('rc_save_v5')), cp: JSON.parse(localStorage.getItem('rc_shift')), pay: localStorage.getItem('rc_pay2x'), noads: localStorage.getItem('rc_kit.noads'), look: localStorage.getItem('rc_look') }));
    const cards = async () => { for (let i = 0; i < 5; i++) await p.evaluate(() => [...document.querySelectorAll('#adCard button,#wnCard button,#lookCard button')].filter(x => /got it|continue|ok|keep|later|not now/i.test(x.textContent)).pop()?.click()); };
    // the live build: a shift, closed in the middle
    await p.goto('http://t.local/'); await p.waitForTimeout(1200); await js('#bCont'); await p.waitForTimeout(500); await cards(); await js('#bShift'); await p.waitForTimeout(22000);
    await p.evaluate(() => { window.dispatchEvent(new Event('pagehide')); }); const A = await ls(); const e0 = errs.length;
    ok(A.cp && A.cp.D.tonnes >= 0, `${name}: closed in the middle of a shift in the live build (${A.cp ? A.cp.D.tonnes.toFixed(1) : '-'} t, look ${A.look})`);
    html = NEW; await p.goto('http://t.local/?n'); await p.waitForTimeout(1500); const B = await ls();
    for (const k of ['company', 'day', 'money', 'loan', 'rep', 'tier', 'css']) if (A.save[k] !== B.save[k]) ok(false, `${name}: ${k} ${A.save[k]} → ${B.save[k]}`);
    await js('#bCont'); await p.waitForTimeout(1200); if (DIR) await p.screenshot({ path: `${DIR}/${save.seed}_1.png` });
    const C = await ls(), T = await p.evaluate(() => document.body.innerText);
    ok(C.save.money >= A.save.money && C.save.tier === A.save.tier && C.save.day >= A.save.day && Object.keys(A.save.up).every(k => JSON.stringify(A.save.up[k]) === JSON.stringify(C.save.up[k])), `${name}: company, machines and money kept (day ${A.save.day} → ${C.save.day}, ${Math.round(A.save.money)} → ${Math.round(C.save.money)})`);
    ok(['cone', 'hsi', 'vsi'].every(m => !Career.kitMissing(C.save, m).length) && !C.save.up.kit, `${name}: his machines are fully equipped`);
    ok(JSON.stringify(A.save.contracts) === JSON.stringify(C.save.contracts) || C.save.day > A.save.day, `${name}: orders kept`);
    ok((C.save.econ || 1) === (A.save.econ || 1), `${name}: the same economy (${C.save.econ || 1})`);
    ok(C.pay === (pay ? '1' : null) && (!pay || C.noads === '1'), `${name}: Double Pay ${pay ? 'still owned, no ads' : 'not given away'}`);
    console.log('     on the screen: ' + T.replace(/\s+/g, ' ').slice(0, 260));
    // on with it: a shift, to the report
    ok(await p.evaluate(() => !!document.getElementById('bLeftEnd')), `${name}: the interrupted shift is offered`); await js('#bLeftEnd'); await p.waitForTimeout(3500); const E = await ls(); if (DIR) await p.screenshot({ path: `${DIR}/${save.seed}_1b.png` });
    ok(E.save.day === A.save.day + 1 && !E.cp, `${name}: what he crushed today is settled (${Math.round(A.save.money)} → ${Math.round(E.save.money)}, day ${E.save.day})`);
    for (let i = 0; i < 3; i++) { await p.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.getClientRects().length && !x.closest('#lookCard')).find(x => /to the office|office|continue|next day/i.test(x.textContent))?.click()); await p.waitForTimeout(900); } for (let i = 0; i < 12 && !(await p.$('#lookCard')); i++) { await p.evaluate(() => [...document.querySelectorAll('#adCard button,#wnCard button')].pop()?.click()); await p.waitForTimeout(700); } ok(await p.evaluate(() => document.querySelectorAll('#lookCard [data-lang]').length >= 8 && document.querySelectorAll('#lookCard [data-look]').length === 2), `${name}: the card after the update offers the languages and the two looks`);
    await p.evaluate(() => document.querySelector('#lookCard [data-lang="de"]')?.click()); await p.waitForTimeout(400); ok(await p.evaluate(() => localStorage.getItem('rc_lang') === 'de' && /Sprache/.test(document.getElementById('lookCard').textContent)), `${name}: one tap and it is in German`); if (DIR) await p.screenshot({ path: `${DIR}/${save.seed}_lang.png` }); await p.evaluate(() => document.querySelector('#lookCard [data-lang="en"]')?.click()); for (let i = 0; i < 4; i++) { await cards(); await p.waitForTimeout(700); } await js('#bShift'); await p.waitForTimeout(6000); if (DIR) await p.screenshot({ path: `${DIR}/${save.seed}_2.png` });
    const m = await p.evaluate(() => ({ map: document.querySelectorAll('[data-go]').length, hud: document.getElementById('hClock').getClientRects().length > 0, look: localStorage.getItem('rc_look') }));
    ok(m.hud, `${name}: a shift runs (machines on the map: ${m.map}, look ${m.look})`); await p.evaluate(() => window.__rcSkip && __rcSkip(9)); await p.waitForTimeout(1500); await p.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.getClientRects().length).find(x => /^end shift/i.test(x.textContent))?.click()); await p.waitForTimeout(3500); const D = await ls(); if (DIR) await p.screenshot({ path: `${DIR}/${save.seed}_3.png` });
    ok(D.save.day === A.save.day + 2, `${name}: the day is settled (day ${D.save.day}, ${Math.round(D.save.money)})`);
    ok(errs.length === e0, `${name}: no errors ${errs.slice(e0).join(' | ').slice(0, 300)}`); await c.close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
