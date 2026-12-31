// The upgrade to the longer economy in the browser: the What's new card (once, in the office only, not for new
// companies, not in a shift), Keep it as it is, the upgrade from Settings (two taps, one way), the Veteran badge and
// paint, the new crusher in Equipment, the sorting grapple at the face, and the end screen after the grand project.
// node test/econ6_ui.js   (needs rock-crusher.html: node build.js; screenshots in shots/econ6_*.png)
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
fs.mkdirSync('shots', { recursive: true });
const HTML = fs.readFileSync('rock-crusher.html', 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
function oldSave(tier = 3) {   // a company from before the longer economy: no 'econ' stored
  const s = Career.newGame('Granite & Co'); delete s.econ; s.seed = 7; s.day = 60; s.tier = tier; s.up.sikt = true; s.up.kjegle = true; s.up.loader = 2; s.css = 200;
  s.money = 2500000; s.prodAvg = 2200; s.stats.days = 59; s.stats.totalT = 150000; s.lastSeen = Date.now();
  s.hist = [{ day: 59, t: 2200, net: 40000, money: 2500000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0];
  s.tut = { coachOffice: 1, coachShift: 1 };
  for (const g of Career.GOALS) if (!g.only && !['grand', 'quarry'].includes(g.id)) s.goals.done[g.id] = 2;
  return s;
}
(async () => {
  const b = await chromium.launch();
  async function page(save, vw = 390, vh = 800) {
    const ctx = await b.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(save));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) p.errs.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('http://test.local/'); await p.waitForTimeout(800);
    return p;
  }
  const S = (p) => p.evaluate(() => Career.load());
  // 1: the old company sees What's new once in the office; Keep it as it is changes nothing
  {
    const p = await page(oldSave());
    await p.click('#bCont'); await p.waitForTimeout(1500);
    ok(await p.$('#wnCard'), 'old company: What\'s new in the office');
    const txt = await p.$eval('#wnCard', e => e.innerText);
    ok(/Upgrade my company/i.test(txt) && /Keep it as it is/i.test(txt), 'both choices on the card');
    ok(/One way/i.test(txt) && /cannot go back/.test(txt), 'it says the upgrade is one way');
    ok(/stays under Settings/.test(txt) && /new company always starts on the new economy/.test(txt), 'it says the offer stays in Settings and a new company gets it anyway');
    ok(/Close to buying something\? Buy it first/.test(txt), 'it says to buy what you are close to before upgrading');
    ok(/PE-1500×2000/.test(txt) && /60 t/.test(txt) && /armourstone/i.test(txt) && /2,000,000 t/.test(txt), 'it tells about the new machines and the longer game');
    await p.screenshot({ path: 'shots/econ6_whatsnew.png' });
    await p.click('#wnKeep'); await p.waitForTimeout(300);
    let s = await S(p); ok(!await p.$('#wnCard') && s.econ === 1 && !s.veteran && s.whatsNew6 === 'kept', 'Keep it as it is: card gone, still the old economy');
    await p.reload(); await p.waitForTimeout(800); await p.click('#bCont'); await p.waitForTimeout(1800);
    ok(!await p.$('#wnCard'), 'not shown again after a reload');
    await openTab(p, 'equipment'); await p.waitForTimeout(200);
    ok(!/PE-1500/.test(await p.$eval('#ovMain', e => e.innerText)), 'old economy: no PE-1500 in Equipment');
    // the upgrade from Settings
    await p.click('[data-t="more"]'); await p.click('[data-go2="set"]'); await p.waitForTimeout(200); await p.click('[data-set="econ"]'); await p.waitForTimeout(100);
    ok(await p.$('#sEcon'), 'Settings has the upgrade');
    await p.click('#sEcon'); await p.waitForTimeout(200); ok(await p.$('#wnCard'), 'Settings opens the card');
    await p.click('#wnUp'); await p.waitForTimeout(200);
    s = await S(p); ok(s.econ === 1 && /for good/.test(await p.$eval('#wnUp', e => e.textContent)), 'first tap asks again ("Yes, upgrade for good")');
    await p.click('#wnUp'); await p.waitForTimeout(400);
    s = await S(p); ok(s.econ === 6 && s.veteran && s.money === 2500000 && s.tier === 3 && s.stats.totalT === 150000, 'upgraded: econ 6, money, crusher and tonnes kept');
    ok(/veteran/i.test(await p.$eval('.ofhead', e => e.innerText)), 'Veteran badge in the office');
    await openTab(p, 'equipment'); await p.waitForTimeout(200);
    const eq = await p.$eval('#ovMain', e => e.innerText);
    ok(/PE-1500×2000/i.test(eq) && /Founder's bronze/i.test(eq) && /All five/i.test(eq), 'Equipment: the PE-1500, the bronze paint and five crushers in the size chart');
    await p.screenshot({ path: 'shots/econ6_equipment.png', fullPage: true });
    await p.click('[data-t="more"]'); await p.click('[data-go2="set"]'); await p.waitForTimeout(200); await p.click('[data-set="econ"]'); await p.waitForTimeout(100);
    ok(!await p.$('#sEcon') && /longer economy since day/.test(await p.$eval('#ovMain', e => e.innerText)), 'Settings: no second upgrade, it says since when');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 2: a new company never sees it
  {
    const s = Career.newGame('New Co'); s.stats.days = 5; s.day = 6; s.hist = [{ day: 5, t: 100, net: 1000, money: 140000 }]; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now();
    const p = await page(s); await p.click('#bCont'); await p.waitForTimeout(1800);
    ok(!await p.$('#wnCard'), 'new company: no What\'s new');
    await openTab(p, 'set'); await p.waitForTimeout(200); ok(!await p.$('#sEcon'), 'new company: nothing about it in Settings');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 3: never in a shift: straight into a shift, then the card comes back in the office afterwards
  {
    const p = await page(oldSave());
    await p.evaluate(() => { document.getElementById('bCont').click(); document.getElementById('bShift').click(); }); await p.waitForTimeout(2500);   // into the shift before the card's moment
    ok(!await p.$('#wnCard'), 'not during the shift');
    await p.click('#bPause'); await p.waitForTimeout(200); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(800);
    ok(!await p.$('#wnCard'), 'not on the shift report');
    await p.click('#bOff'); await p.waitForTimeout(1800);
    ok(await p.$('#wnCard'), 'shown in the office after the shift');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 4: the end screen after the grand project: old company → upgrade offer; upgraded → Grand Project II
  for (const up of [false, true]) {
    const s = oldSave(); s.stats.totalT = 260000; s.grand = { state: 'done', end: 59 }; s.goals.done.grand = 59; s.goals.done.quarry = 59; s.finalShown = 0;
    if (up) { Career.upgradeEcon(Object.assign(s, { econ: 1 })); s.whatsNew6 = 'upgraded'; } else s.whatsNew6 = 'kept';
    const p = await page(s); await p.click('#bCont'); await p.waitForTimeout(1500);
    for (let i = 0; i < 2; i++) { await p.mouse.click(200, 400); await p.waitForTimeout(300); }
    await p.waitForTimeout(1500);
    const vis = await p.evaluate(() => !document.getElementById('finEnd').classList.contains('hidden'));
    const t = vis ? await p.$eval('#finEnd', e => e.innerText) : '';
    if (!up) {
      ok(vis && await p.$('#bFinUp') && /big league/.test(t) && /Grand Project II/.test(t), 'old company, end screen: the upgrade offer with what is new');
      await p.screenshot({ path: 'shots/econ6_finale_old.png' });
      await p.click('#bFinUp'); await p.waitForTimeout(500); ok(await p.$('#wnCard'), 'See the upgrade opens the card');
    } else {
      ok(vis && /Grand Project II/.test(t) && /2,000,000/.test(t) && !await p.$('#bFinUp'), 'upgraded company, end screen: Grand Project II at 2,000,000 t');
      ok(/PE-1500/.test(t), 'and what waits under Equipment');
      await p.screenshot({ path: 'shots/econ6_finale_up.png' });
      const st = await S(p); ok(st.finalStars === s.finalStars, 'the stars stay as they were');
    }
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  // 5: the sorting grapple at the face with the PE-1500 and the 60 t hauler
  {
    const s = Career.newGame('Big Co'); s.tier = 4; s.up.hydro = true; s.up.loader = 3; s.up.grapple = true; s.up.sikt = true; s.up.kjegle = true; s.css = 250; s.blastPlan = 'xcoarse'; s.armourSort = 'big';
    s.stats.days = 5; s.day = 6; s.hist = [{ day: 5, t: 100, net: 1000, money: 140000 }]; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now();
    for (const g of Career.goalsOf(s)) if (g.id !== 'grand') s.goals.done[g.id] = 1;
    const p = await page(s);
    await p.click('#bCont'); await p.waitForTimeout(400); await p.click('[data-t="workshop"]'); await p.waitForTimeout(200); await p.click('[data-ws="sort"]'); await p.waitForTimeout(100);
    ok(await p.$('#bSort_big') && /Sorting grapple/.test(await p.$eval('#ovMain', e => e.innerText)), 'Workshop: the sorting grapple setting');
    await openTab(p, 'overview'); await p.click('#bShift'); await p.waitForTimeout(1200);
    for (let i = 0; i < 3; i++) { await p.click('#tFeed'); await p.waitForTimeout(4500); }
    const D = await p.evaluate(() => { const m = window.__rcSim(); return { a: m.D.armourT || 0, fed: m.D.fedT }; });
    ok(D.a > 0 && D.fed > 0, `blocks sorted out at the face: ${D.a.toFixed(1)} t armourstone, ${Math.round(D.fed)} t to the jaw`);
    await p.screenshot({ path: 'shots/econ6_pe1500.png' });
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  await b.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
