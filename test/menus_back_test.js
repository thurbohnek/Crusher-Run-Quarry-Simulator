// Every menu has its way back on screen, the sound button on the title screen turns the sound on AND off and stays
// where it is, and Android back (Studio.hooks.back) goes one level back in every menu (Ørjan 20.12.2026).
// node test/menus_back_test.js   (needs rock-crusher.html: node build.js)
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
const HTML = fs.readFileSync('rock-crusher.html', 'utf8');
(async () => {
  const b = await chromium.launch();
  async function page(save, vw = 360, vh = 640) {
    const ctx = await b.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript((sv) => { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('x')) { if (sv) localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('x', 1); } window.RC_NOTOUR = 1; }, save ? JSON.stringify(save) : null);
    await ctx.route(/fonts\./, r => r.abort());
    await ctx.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: HTML }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto('http://test.local/'); await p.waitForTimeout(800); return p;
  }
  // the element is on the screen (not scrolled away, not under something else)
  const onScreen = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); if (r.bottom > innerHeight + 1 || r.top < -1 || !r.width) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); }, sel);
  const toEnd = (p) => p.$eval('#ovMain', e => { e.scrollTop = 0; }).then(() => p.$eval('#ovMain', e => { e.scrollTop = 1e6; }));
  const toTop = (p) => p.$eval('#ovMain', e => { e.scrollTop = 0; });
  const back = async (p) => { await p.waitForTimeout(300); return p.evaluate(() => window.Studio && Studio.hooks && Studio.hooks.back ? Studio.hooks.back() : 'no hook'); };   // two presses within 250 ms count as one
  const h2 = (p) => p.evaluate(() => { const h = document.querySelector('#ovMain h2'); return h ? h.textContent : ''; });
  // 1. title screen without a company: the sound button turns the sound on and off, and does not move
  {
    const p = await page(null);
    const box = () => p.$eval('#bSnd', e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(','); });
    const lab = () => p.$eval('#bSnd', e => e.textContent);
    const b0 = await box(), l0 = await lab();
    await p.click('#bSnd'); await p.waitForTimeout(100); const b1 = await box(), l1 = await lab();
    await p.click('#bSnd'); await p.waitForTimeout(100); const b2 = await box(), l2 = await lab();
    const st = await p.evaluate(() => localStorage.getItem('rc_sound'));
    ok(/on/i.test(l0) && /off/i.test(l1) && /on/i.test(l2) && st === '1', `title, no company: sound ${l0} → ${l1} → ${l2}`);
    ok(b0 === b1 && b1 === b2, `the button stays where it is (${b0} / ${b1} / ${b2})`);
    await p.click('#bSnd'); await p.waitForTimeout(100);   // off, then start a company: it keeps the choice
    await p.click('#bNew'); await p.waitForTimeout(200); const name = await p.$('#iName'); if (name) await name.fill('Quiet Ltd');
    const go = await p.$('#bGo'); if (go) { await go.click(); await p.waitForTimeout(500); }
    ok(await p.evaluate(() => { const s = Career.load(); return s && s.sound === false; }), 'a new company keeps "sound off" from the title screen');
    // settings and handbook from the title: Back always on screen; Android back goes back to the title
    await p.evaluate(() => { location.reload(); }); await p.waitForTimeout(900);
    for (const [btn, bk, name] of [['#bSet', '#bSetBk', 'Settings'], ['#bBook', '#bBk', 'Handbook']]) {
      await p.click(btn); await p.waitForTimeout(200);
      await toTop(p); const a = await onScreen(p, bk); await toEnd(p); const z = await onScreen(p, bk);
      ok(a && z, `${name} (title): Back on screen at the top and at the bottom`);
      const r = await back(p); await p.waitForTimeout(200);
      ok(r === true && await p.$('#bNew'), `${name} (title): Android back goes to the title screen`);
    }
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 2. office: an order's details, the tabs; the pause menu's Settings and Handbook
  {
    const s = Career.newGame('Back Co'); s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now(); s.stats.days = 3; s.day = 4; s.hist = [{ day: 3, t: 100, net: 100, money: 100000 }];
    const p = await page(s);
    await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await openTab(p, 'orders'); await p.waitForTimeout(200);
    const card = await p.$('[data-od]'); if (card) { await card.click(); await p.waitForTimeout(200); }
    if (ok(!!(await p.$('#bOdBack')), 'an order\'s details open')) {
      await toEnd(p); await p.waitForTimeout(100); ok(await onScreen(p, '#bOdBack'), '‹ Orders stays on screen when the details are scrolled');
      const r = await back(p); await p.waitForTimeout(200); ok(r === true && !(await p.$('#bOdBack')) && await p.$('[data-t="orders"].on'), 'Android back: from the details to the order list');
    }
    let r = await back(p); await p.waitForTimeout(200); ok(r === true && await p.$('[data-t="overview"].on'), 'Android back: from a tab to Overview');
    r = await back(p); ok(r === true && await p.$('#tabsBar'), 'Android back on Overview: stays ("Press back again to leave")');
    await p.waitForTimeout(2200);
    await p.click('#bShift'); await p.waitForTimeout(1000);
    r = await back(p); await p.waitForTimeout(200); ok(r === true && await p.$('#bRes'), 'Android back in a shift: the pause menu');
    for (const [btn, bk, name] of [['#bSetP', '#bSetBk', 'Settings'], ['#bHB', '#bBk', 'Handbook']]) {
      await p.click(btn); await p.waitForTimeout(200);
      await toTop(p); const a = await onScreen(p, bk); await toEnd(p); const z = await onScreen(p, bk);
      ok(a && z, `${name} (pause menu): Back on screen at the top and at the bottom`);
      r = await back(p); await p.waitForTimeout(200); ok(r === true && await p.$('#bRes'), `${name} (pause menu): Android back to the pause menu`);
    }
    const s2 = await p.$eval('#bSnd2', e => e.textContent); await p.click('#bSnd2'); const s3 = await p.$eval('#bSnd2', e => e.textContent); await p.click('#bSnd2'); const s4 = await p.$eval('#bSnd2', e => e.textContent);
    ok(s2 !== s3 && s2 === s4, `pause menu sound button: ${s2} → ${s3} → ${s4}`);
    r = await back(p); await p.waitForTimeout(300); ok(r === true && !(await p.evaluate(() => !document.getElementById('ovMain').classList.contains('hidden'))), 'Android back in the pause menu: the shift continues');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 3. a bankrupt company opened from the title screen: Back to the title
  {
    const s = Career.newGame('Broke Co'); s.over = true; s.money = -300000; s.neg = 5; s.stats.days = 20; s.day = 21; s.tut = { coachOffice: 1, coachShift: 1 };
    const p = await page(s);
    await p.click('#bResc'); await p.waitForTimeout(200); await toEnd(p);
    ok(await onScreen(p, '#bBack'), 'rescue offer from the title: Back on screen');
    await p.click('#bBack'); await p.waitForTimeout(200); ok(!!(await p.$('#bResc')), 'Back returns to the title screen');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 4. typing a company name: the keyboard makes the view shorter, but the board keeps its size (no jump)
  {
    const p = await page(null, 360, 760);
    await p.click('#bNew'); await p.waitForTimeout(200);
    const u = () => p.evaluate(() => getComputedStyle(document.getElementById('wrap')).getPropertyValue('--u'));
    const top = () => p.evaluate(() => Math.round(document.getElementById('iName').getBoundingClientRect().top));
    const u0 = await u(), y0 = await top(); await p.click('#iName'); await p.setViewportSize({ width: 360, height: 430 }); await p.waitForTimeout(300);
    const u1 = await u(), y1 = await top(); await p.keyboard.type('Granite');
    ok(u0 === u1, `keyboard open (view 760 → 430 px high): the menu keeps its size (--u ${u0} → ${u1})`);
    ok(Math.abs(y1 - y0) <= 1, `... and stays where it was: the name field at ${y0} px → ${y1} px from the top`);
    await p.setViewportSize({ width: 360, height: 760 }); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(400);
    { const u2 = await u(), v = await p.$eval('#iName', e => e.value); ok(u2 === u0 && /Granite/.test(v), `keyboard closed: the same size (${u2}), the name kept (${v})`); }
    await p.setViewportSize({ width: 360, height: 500 }); await p.waitForTimeout(300);
    ok(await u() !== u0, 'a real resize without typing still rescales the board');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
