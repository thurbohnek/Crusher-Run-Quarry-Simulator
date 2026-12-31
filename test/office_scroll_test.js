// The office keeps its place: buying something or changing a setting must not throw the page back to the top
// (Ørjan 15.12.2026: "when you buy new belts the window jumps up again"). A new tab starts at the top.
// node test/office_scroll_test.js   (needs rock-crusher.html: node build.js)
const { chromium } = require('playwright'); const fs = require('fs');
const { openTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
const s = Career.newGame('Scroll Co'); s.econ = 1; s.whatsNew6 = 'kept'; s.tier = 2; s.up.sikt = true; s.money = 9e6; s.day = 30; s.stats.days = 29; s.prodAvg = 1100; s.vbelt = 0.3;
s.hist = [{ day: 29, t: 1100, net: 30000, money: 9e6 }]; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now();
for (const g of Career.GOALS) if (!g.only && g.id !== 'grand') s.goals.done[g.id] = 2;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 360, height: 640 } });
  await ctx.addInitScript((sv) => { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('x')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('x', 1); } window.RC_NOTOUR = 1; }, JSON.stringify(s));
  await ctx.route(/fonts\./, r => r.abort());
  await ctx.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://test.local/'); await p.waitForTimeout(800); await p.click('#bCont'); await p.waitForTimeout(500);
  if (await p.$('#adCardOk')) await p.click('#adCardOk');
  const top = () => p.$eval('#ovMain', e => e.scrollTop);
  // scroll the button into the middle of the screen, tap it, see where the page is
  async function tapKeeps(tab, sel, what, group) {
    await p.click('[data-t="overview"]'); await p.waitForTimeout(100); if (/^(bank|set|looks)$/.test(tab)) { await p.click('[data-t="more"]'); await p.waitForTimeout(100); await p.click(`[data-go2="${tab}"]`); } else await p.click(`[data-t="${tab}"]`); await p.waitForTimeout(150); if (group) { await p.click(`[data-g="${group}"]`); await p.waitForTimeout(100); }
    ok(await top() === 0, `${what}: the tab opens at the top`);
    const el = await p.$(sel); if (!ok(!!el, `${what}: button ${sel} is there`)) return;
    // as far down as the page goes while the button is still on screen
    await p.$eval(sel, e => { const ov = document.getElementById('ovMain'); e.scrollIntoView({ block: 'start' }); ov.scrollTop -= 120; }); await p.waitForTimeout(100);
    const t0 = await top(); await p.waitForTimeout(400);   // past the double-tap guard
    if (t0 < 50) { console.log(`     ${what}: the page is too short to scroll here (scrollTop ${t0}), nothing to keep`); return; }
    await p.click(sel); await p.waitForTimeout(300);
    const t1 = await top();
    ok(t0 > 50 && Math.abs(t1 - t0) <= 2, `${what}: stays where it was (${t0} → ${t1})`);
  }
  await tapKeeps('workshop', '#bBelts', 'new V-belts (Workshop)');
  await tapKeeps('workshop', '#bGrease', 'grease (Workshop)');
  await tapKeeps('equipment', '[data-buy="lights"]', 'buy a tool (Shop)', 'to');
  await tapKeeps('equipment', '[data-buy="sales"]', 'buy for the plant (Shop)', 'pl');
  await tapKeeps('equipment', '[data-more="cone2"]', 'unfold a crusher (Shop)', 'cr');
  await tapKeeps('looks', '[data-paint="yellow"]', 'paint (More, Paint and name)');
  await tapKeeps('bank', '#bL1', 'take a loan (Bank)');
  await tapKeeps('set', '#sHap', 'vibration on/off (Settings)');
  // the settings page from the pause menu
  await openTab(p, 'overview'); await p.click('#bShift'); await p.waitForTimeout(1200);
  await p.click('#bPause'); await p.waitForTimeout(200);
  const setBtn = await p.$('#bSetP'); if (setBtn) {
    await setBtn.click(); await p.waitForTimeout(200);
    await p.$eval('#sHap', e => { const ov = document.getElementById('ovMain'); e.scrollIntoView({ block: 'start' }); ov.scrollTop -= 120; }); const t0 = await top();
    await p.click('#sHap'); await p.waitForTimeout(200); const t1 = await top();
    if (t0 < 20) console.log('     pause → Settings: too short to scroll'); else ok(Math.abs(t1 - t0) <= 2, `Settings from the pause menu: a toggle keeps the place (${t0} → ${t1})`);
  } else ok(false, 'Settings button in the pause menu');
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
