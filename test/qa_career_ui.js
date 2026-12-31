// QA regressions for the office UI flow (bank, orders): node test/qa_career_ui.js   (needs node build.js first)
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const html = '<!doctype html><html><head><meta charset=utf-8></head><body>' + fs.readFileSync(__dirname + '/../rock-crusher.html', 'utf8') + '</body></html>';
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  async function page(save, keepCard, noCheck) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(save));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route(/^http:\/\/test\.local\//, r => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto('http://test.local/?nointro'); await p.waitForTimeout(700);
    await p.click('#bCont'); await p.waitForTimeout(400); if (!keepCard && !noCheck && await p.$('#adCardOk')) await p.click('#adCardOk');
    return p;
  }
  const s = Career.newGame('Broke'); s.econ = 1; s.whatsNew6 = 'kept'; s.seed = 5; s.day = 20; s.stats.days = 19; s.money = -60000; s.loan = 380000; s.prodAvg = 110;
  s.hist = [{ day: 19, t: 100, net: -5000, money: -60000 }]; s.tut = { coachOffice: 1, coachShift: 1 };
  for (const g of Career.GOALS.slice(0, 8)) s.goals.done[g.id] = 1;
  s.contracts = [{ id: 501, cust: 'Late Customer', job: 'j', key: 'k090', t: 300, price: 140, days: 3, due: 18, made: 40 }, { id: 502, cust: 'Today Customer', job: 'j', key: 'k090', t: 300, price: 140, days: 3, due: 20, made: 0 }];
  const p = await page(s);
  // bank: in overdraft there is nothing to repay with, so the repay buttons must not look usable
  await openTab(p, 'bank'); await p.waitForTimeout(200);
  ok((!(await p.$('#bR1')) || await p.$eval('#bR1', e => e.disabled)) && await p.$eval('#bRA', e => e.disabled), 'repay buttons disabled while the account is overdrawn');
  // orders: an overdue order says so instead of "due today"
  await openTab(p, 'orders'); await p.waitForTimeout(200);
  const late = await p.$eval('[data-od="501"]', e => e.textContent), today = await p.$eval('[data-od="502"]', e => e.textContent);
  ok(/2 days late/.test(late) && !/Last day/.test(late), 'overdue order shows "2 days late"');
  ok(/Last day/.test(today), 'order due today says "Last day"');
  ok(!/working day left|1 working days/.test(late + today), 'no "N working day left" that disagrees with the rule');
  await p.click('[data-od="501"]'); await p.waitForTimeout(200);
  ok(/late: a penalty every day/.test(await p.$eval('#tabBody', e => e.textContent)), 'order detail marks the deadline as passed');
  const txt = await p.$eval('#ovMain', e => e.innerText); ok(!/NaN|Infinity|undefined/.test(txt), 'no NaN/undefined in the office');
  ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
  // 'Shift interrupted' choice must survive coming back to the app after hours (away production used to re-render the office over it)
  {
    const s2 = Career.newGame('Left'); s2.econ = 1; s2.whatsNew6 = 'kept'; s2.seed = 8; s2.day = 5; s2.stats.days = 4; s2.prodAvg = 100; s2.tut = { coachOffice: 1, coachShift: 1 };
    s2.hist = [{ day: 4, t: 100, net: 1000, money: 140000 }]; s2.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; s2.lastCss = 70;
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((a) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('x')) { const sv = JSON.parse(a.sv); sv.lastSeen = Date.now() - 5 * 3.6e6; localStorage.setItem('rc_save_v5', JSON.stringify(sv)); localStorage.setItem('rc_shift', JSON.stringify({ v: 1, day: sv.day, seed: sv.seed, t: 0.5, D: { tonnes: 40, hist: [4, 4, 6, 8, 8, 6, 4, 0, 0, 0, 0, 0], byMat: { marmor: 40 }, fedT: 42, kWh: 50, crushes: 0, blows: 0 } })); sessionStorage.setItem('x', '1'); } } catch (e) {} window.RC_NOTOUR = 1; }, { sv: JSON.stringify(s2) });
    const p2 = await ctx.newPage(); const errs = []; p2.on('pageerror', e => errs.push(e.message));
    await p2.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p2.route(/^http:\/\/test\.local\//, r => r.fulfill({ contentType: 'text/html', body: html }));
    await p2.goto('http://test.local/?nointro'); await p2.waitForTimeout(700); await p2.click('#bCont'); await p2.waitForTimeout(300);
    ok(await p2.$('#bLeftEnd'), 'shift interrupted screen shown');
    // back in the app (the save was last seen 5 hours ago)
    await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p2.waitForTimeout(300);
    ok(await p2.$('#bLeftEnd'), 'still on the shift interrupted screen after returning to the app');
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- round 2 ----------
  const base = (name) => { const t = Career.newGame(name); t.econ = 1; t.whatsNew6 = 'kept'; t.seed = 7; t.day = 30; t.tier = 1; t.up.sikt = true; t.prodAvg = 400; t.stats.days = 29; t.money = 300000;
    t.hist = [{ day: 29, t: 400, net: 1000, money: 300000 }]; t.tut = { coachOffice: 1, coachShift: 1 }; for (const g of Career.GOALS.slice(0, 8)) t.goals.done[g.id] = 1; t.goals.done.spare = 1; return t; };
  // 1: a full order book: the tender's bid buttons are disabled with the reason, and nothing is bid
  {
    const t = base('Full'); t.contracts = [0, 1, 2, 3].map(i => ({ id: 600 + i, cust: 'C' + i, job: 'j', key: 'f032', t: 300, price: 140, days: 5, due: 33, made: 0 }));
    t.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: 30, bid: null };
    t.offers = [{ id: 1, cust: 'Baker & Sons Builders', job: 'house plot', key: 'f032', t: 300, price: 150, days: 4, made: 0 }];
    let q = await page(t); await openTab(q, 'orders'); await q.waitForTimeout(200);
    ok(await q.$$eval('[data-bid]', a => a.length === 3 && a.every(e => e.disabled)), 'tender bid buttons disabled with four orders open');
    ok(/Order book full: finish or cancel an order to bid/.test(await q.$eval('#tabBody', e => e.textContent)), 'the tender card says why');
    ok(/Yours, 4 of 4/.test(await q.$eval('#tabBody', e => e.textContent)) && await q.$eval('[data-acc="1"]', e => e.disabled), 'order book 4/4, Accept disabled');
    ok(/5 days · pays/.test(await q.$eval('[data-od="1"]', e => e.textContent)), 'request card: due day and working days, today included');
    ok(/11 days if you win/.test(await q.$eval('#tender', e => e.textContent)), 'tender card: the days if won'); await q.click('#tender .ol'); await q.waitForTimeout(200);
    ok(/due on day 41: 11 working days, starting tomorrow/.test(await q.$eval('#tabBody', e => e.textContent)), 'tender card: the due day if won');
    ok(/4 days left/.test(await q.$eval('[data-od="600"]', e => e.textContent)), 'active order: working days left, today included (due day 33, day 30)');
    await q.click('[data-od="1"]'); await q.waitForTimeout(200);
    ok(/day 34 if you accept today \(5 working days, today included\)/.test(await q.$eval('#tabBody', e => e.textContent)), 'order detail deadline agrees');
    await q.click('#bOdBack'); await q.waitForTimeout(100);
    // three orders: a bid holds the fourth place
    await q.context().close(); t.contracts.pop(); q = await page(t);
    await openTab(q, 'orders'); await q.waitForTimeout(200); await q.click('[data-bid="mid"]'); await q.waitForTimeout(300);
    ok(await q.evaluate(() => Career.load().tender.bid === 'mid'), 'bid placed with three orders');
    ok(/3 of 4 · 1 place held for your tender bid/.test(await q.$eval('#tabBody', e => e.textContent)) && await q.$eval('[data-acc="1"]', e => e.disabled), 'the bid holds the fourth place: Accept disabled');
    await q.click('[data-bid="none"]'); await q.waitForTimeout(300);
    ok(await q.evaluate(() => Career.load().tender.bid === null) && !(await q.$eval('[data-acc="1"]', e => e.disabled)), 'Withdraw bid frees the place');
    ok(!q.errs.length, 'no page errors ' + q.errs.join(' | '));
    await q.context().close();
  }
  // 2: moving quarry: the confirmation lists the frame agreement and the tender bid
  {
    const t = base('Mover'); t.tier = 3; t.up.kjegle = true; t.money = 2e6; t.grand = { state: 'done', end: 29 }; t.finalShown = 1; t.goals.done.grand = 29;
    t.frames = [{ id: 5, cust: 'Regular Roads', key: 'f032', tw: 100, price: 140, weeks: 4, left: 2, done: 2, week: 2, next: 33 }];
    t.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: 30, bid: 'low' };
    const q = await page(t); await openTab(q, 'quarries'); await q.waitForTimeout(200);
    ok(/Moving ends the frame agreement with Regular Roads \(2 weeks left, no bonus\) and your bid on the County Highways tender/.test(await q.$eval('#tabBody', e => e.textContent)), 'Quarries says what a move ends');
    await q.click('[data-mv="1"]'); await q.waitForTimeout(100);
    ok(await q.evaluate(() => Career.load().quarry || 0) === 0 && /Yes, move and end them/.test(await q.$eval('[data-mv="1"]', e => e.textContent)) && await q.$('#mvLoss'), 'first tap asks again and lists the losses');
    await q.click('[data-mv="1"]'); await q.waitForTimeout(300);
    ok(await q.evaluate(() => Career.load().quarry === 1), 'second tap moves');
    ok(!q.errs.length, 'no page errors ' + q.errs.join(' | '));
    await q.context().close();
  }
  // 3: repay buttons say what is really repaid
  {
    const t = base('Payer'); t.loan = 380000; t.money = 50000.6;
    let q = await page(t); await openTab(q, 'bank'); await q.waitForTimeout(200);
    const lab = await q.$eval('#bRA', e => e.textContent);
    ok(!(await q.$('#bR1')) && /Repay \$4,650 \(all in the account\)/.test(lab) && !(await q.$eval('#bRA', e => e.disabled)), 'repay button shows the amount the account holds: ' + lab);
    await q.click('#bRA'); await q.waitForTimeout(200);
    ok(await q.evaluate(() => { const s = Career.load(); return s.loan === 330000; }), 'repaid exactly that');
    ok(await q.$eval('#bRA', e => e.disabled), 'nothing left to repay with: disabled');
    await q.context().close(); t.loan = 330000; t.money = 1e6; q = await page(t);
    await openTab(q, 'bank'); await q.waitForTimeout(200);
    ok(/Repay \$9,300/.test(await q.$eval('#bR1', e => e.textContent)) && /Repay all · \$30,690/.test(await q.$eval('#bRA', e => e.textContent)), 'with money: Repay $9,300 (100,000) and Repay all · $30,690 (330,000)');
    await q.context().close();
  }
  // 4: a milestone toast never blocks the Buy one button under it
  {
    const t = base('Toast'); delete t.goals.done.spare; t.up.hydro = false;
    const q = await page(t); await openTab(q, 'workshop'); await q.waitForTimeout(200);
    await q.$eval('#bTog', e => e.scrollIntoView({ block: 'end' })); await q.waitForTimeout(100);
    await q.click('#bTog'); await q.waitForTimeout(300);
    ok(await q.$eval('#toast', e => e.classList.contains('show') && /Milestone/.test(e.textContent)), 'milestone toast shown');
    // put the button under the toast and tap there
    const hit = await q.evaluate(() => { const tr = document.getElementById('toast').getBoundingClientRect(), b = document.getElementById('bTog'), body = document.getElementById('ovMain'); body.style.paddingBottom = '600px';   // room to scroll either way
      const br = b.getBoundingClientRect(); body.scrollTop += br.top + br.height / 2 - (tr.top + tr.height / 2); const r2 = b.getBoundingClientRect();
      const x = r2.left + r2.width / 2, y = r2.top + r2.height / 2, under = y > tr.top && y < tr.bottom && x > tr.left && x < tr.right, el = document.elementFromPoint(x, y);
      return { under, onBtn: !!(el && el.closest('#bTog')), x, y }; });
    ok(hit.under && hit.onBtn, 'the button under the toast gets the tap (under ' + hit.under + ', hit ' + hit.onBtn + ')');
    const n0 = await q.evaluate(() => Career.load().spareToggle); await q.waitForTimeout(400); const still = await q.evaluate(([x, y]) => document.getElementById('toast').classList.contains('show') && !!document.elementFromPoint(x, y).closest('#bTog'), [hit.x, hit.y]); await q.touchscreen.tap(hit.x, hit.y); await q.waitForTimeout(300);
    { const n1 = await q.evaluate(() => Career.load().spareToggle); ok(n1 === n0 + 1, 'Buy one bought a second plate through the toast (' + n0 + ' -> ' + n1 + ', at ' + Math.round(hit.x) + ',' + Math.round(hit.y) + ')'); }
    ok(still, 'the toast was still showing over the button when it was tapped');
    await q.context().close();
  }
  // 5: away time that comes while a card is open counts after the card closes, once
  {
    const t = base('Away'); t.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; t.lastCss = 70; t.lastSeen = Date.now() - 5 * 3.6e6;
    const q = await page(t, true);
    ok(await q.$('#adCard') && /While you were away/.test(await q.$eval('#adCard', e => e.textContent)), 'away card for the first 5 h');
    const st = () => q.evaluate(() => Object.values(Career.load().stock).reduce((a, b) => a + b, 0));
    const s1 = await st();
    // with the card still open: the app goes to the background, six hours pass, it comes back
    await q.evaluate(() => { let h = true; Object.defineProperty(document, 'hidden', { get: () => h, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
      const now = Date.now, off = 6 * 3.6e6; Date.now = () => now() + off; h = false; document.dispatchEvent(new Event('visibilitychange')); });
    await q.waitForTimeout(200);
    ok(await st() === s1, 'nothing counted while the card is open');
    await q.click('#adCardOk'); await q.waitForTimeout(300);
    const txt = await q.$eval('#adCard', e => e.textContent).catch(() => '');
    ok(/While you were away/.test(txt) && /for 6 h/.test(txt), 'the six hours count when the card closes: ' + txt.slice(0, 80));
    const s2 = await st(); ok(s2 > s1, 'stock grew');
    await q.click('#adCardOk'); await q.waitForTimeout(300);
    await q.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await q.waitForTimeout(200);
    ok(!(await q.$('#adCard')) && await st() === s2, 'counted once');
    ok(!q.errs.length, 'no page errors ' + q.errs.join(' | '));
    await q.context().close();
  }
  // 6: the finale names the grand project of its quarry, and the head start survives closing the app
  {
    const t = base('Finale'); t.tier = 3; t.up.kjegle = true; t.quarry = 2; t.quarriesDone = [0, 1]; t.grand = { state: 'done', end: 29 }; t.goals.done.grand = 29; t.stats.totalT = 300000;
    const q = await page(t, true, true);
    await q.waitForFunction(() => /Outer Breakwater/.test((document.getElementById('fc1') || {}).textContent || ''), null, { timeout: 30000 }).catch(() => {});
    ok(/The Outer Breakwater/.test(await q.$eval('#fc1', e => e.textContent)) && /holds back the sea/.test(await q.$eval('#fc2', e => e.textContent)), 'finale caption names the quarry\'s grand project: ' + await q.$eval('#fc1', e => e.textContent));
    for (let i = 0; i < 3 && !(await q.$('#finEnd:not(.hidden)')); i++) { await q.click('#finSkip', { force: true }).catch(() => {}); await q.waitForTimeout(600); }
    await q.waitForSelector('#finEnd:not(.hidden)', { timeout: 10000 });
    await q.click('#bFinNew'); await q.waitForTimeout(300);
    ok(await q.evaluate(() => localStorage.getItem('rc_legacy')) === '1', 'head start stored before Start company');
    // the app is closed here and opened again
    await q.reload(); await q.waitForTimeout(700); await q.click('#bNew'); await q.waitForTimeout(200);
    ok(/\$22,320 in the account, with your head start/.test(await q.$eval('#ovMain', e => e.textContent)), 'New company still shows the head start after a restart');
    await q.click('#bGo'); await q.click('#bGo'); await q.waitForTimeout(400);
    ok(await q.evaluate(() => { const s = Career.load(); return s.money === 240000 && s.legacy === 1 && s.company === 'Rockside Ltd'; }), 'the new company got the head start');
    ok(await q.evaluate(() => localStorage.getItem('rc_legacy')) === null, 'used once');
    ok(!q.errs.length, 'no page errors ' + q.errs.join(' | '));
    await q.context().close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
