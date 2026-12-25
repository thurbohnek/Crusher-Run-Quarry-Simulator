// Ads, in-app purchase and offline robustness (game side).
// node test/qa_ads.js   (needs node build.js first; loads rock-crusher.html, and builds a kit-less page from src/)
// The kit's real wrappers (Studio.ads.rewarded/moment/busy/noAds, Studio.iap.buy/apply/restore, Studio.goodMoment) run as
// they are; only the native layer (Studio.ads.impl / Studio.iap.impl, what AdMob/RevenueCat would do) is faked, with the
// same signatures as studio-kit/runtime/40-ads.js and 45-iap.js. Modes: ok, fail, cancel, slow, bg (app hidden mid-video).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const ROOT = path.join(__dirname, '..');
const SHOTS = '/tmp/claude-0/s/501786425057/scratchpad/cr/platform'; try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) {}
const KIT_HTML = fs.readFileSync(path.join(ROOT, 'rock-crusher.html'), 'utf8');
// the game alone, without the studio kit (same steps as the first half of build.js, no fonts)
const NOKIT_HTML = (() => {
  const order = fs.readFileSync(path.join(ROOT, 'build.js'), 'utf8').match(/order = \[(.*?)\]/)[1].match(/\w+/g);   // the file list of build.js
  const js = order.map(n => fs.readFileSync(path.join(ROOT, 'src', n + '.js'), 'utf8').replace(/^'use strict';\n/, '')).join('\n');
  return fs.readFileSync(path.join(ROOT, 'src', 'shell.html'), 'utf8').replace('<!--FONTS-->', '') + `\n<script>\n'use strict';\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
})();
function baseSave(f) {
  const s = Career.newGame('Granite & Co'); s.seed = 7; s.day = 30; s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.css = 110; s.prodAvg = 900; s.stats.days = 29; s.stats.totalT = 30000; s.stats.bestDay = 1e9;
  s.hist = [{ day: 29, t: 900, net: 40000, money: 500000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; s.lastCss = 110; s.money = 500000;
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = {}; for (const g of Career.GOALS || []) s.goals.done[g.id] = 1;
  if (!Career.GOALS) s.goals.done = { shift1: 1, order1: 1, deliver1: 1, week: 1, tier1: 1, sikt: 1, t5000: 1, tier2: 1, kjegle: 1 };
  s.finalShown = 1;   // all goals done includes the grand project: the finale was seen (otherwise Continue plays it)
  if (f) f(s);
  return s;
}
// the fake native layer, installed after the page (and the kit) has loaded
function installMock() {
  const S = window.Studio, wait = ms => new Promise(r => setTimeout(r, ms));
  window.__adMode = 'ok'; window.__adDelay = 60; window.__interDelay = 60; window.__rw = 0; window.__inter = []; window.__buyMode = 'ok'; window.__owned = [];
  const pause = () => { const was = !!S.hook('isPlaying'); if (was) S.hook('pause'); return was; };
  const after = was => { try { S.hook('audioReset'); } catch (e) {} S.emit('adClosed'); if (was) S.hook('resume'); };
  const hide = h => { window.__hid = h; document.dispatchEvent(new Event('visibilitychange')); };
  S.ads.impl = {
    askTracking: async () => {}, privacy: async () => {},
    async rewarded() {
      window.__rw++; window.__rwOn = true; const was = pause();
      try {
        const m = window.__adMode; await wait(window.__adDelay);
        if (m === 'bg') { hide(true); await wait(300); hide(false); await wait(50); return true; }
        if (m === 'fail') { S.toast('No video is ready right now. Try again in a moment.', 2200); return false; }
        if (m === 'cancel') return false;
        return true;
      } finally { window.__rwOn = false; after(was); }
    },
    async interstitial() {
      if (S.hook('isPlaying')) return;
      await wait(window.__interDelay);
      if (S.hook('isPlaying')) return;
      window.__inter.push({ report: !!document.getElementById('bOff'), card: !!document.getElementById('adCard'), rw: !!window.__rwOn, n: window.__rw, hud: !document.getElementById('hud').classList.contains('hidden') });
      await wait(100); after(false);
    }
  };
  S.iap.prices = { crusher_pay2x: '$2.99' };
  let n = 0;
  S.iap.impl = {
    async buy(id) {
      await wait(window.__buyDelay || 150);
      if (window.__buyMode === 'cancel') return false;
      if (window.__buyMode === 'offline') { S.toast('Your purchase is safe. It is added when you are back online.', 3200); return false; }
      return S.iap.apply({ grant: [{ tx: 'tx' + (++n), product: id }], owned: [id] }) > 0;
    },
    async restore(quiet) { await wait(80); if (window.__restMode === 'offline') { if (!quiet) S.toast('Could not reach the store. Try again in a moment.', 2400); return; } S.iap.apply({ grant: [], owned: window.__owned }, quiet); }
  };
  // hooked player: 2+ sessions, 20+ min played, past the 3 min grace of this session
  S.play.start = Date.now() - 10 * 60000;
}

(async () => {
  const b = await chromium.launch(); let fail = 0; const run = n => !process.env.ONLY || process.env.ONLY.split(',').includes(String(n)); const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  async function page(save, o = {}) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(([sv, ls]) => {
      try {
        localStorage.setItem('rc_kit.dev', '1');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); for (const k in ls) localStorage.setItem(k, ls[k]); sessionStorage.setItem('seeded', '1'); }
      } catch (e) {}
      window.RC_NOTOUR = 1;
      Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get() { return !!window.__hid; } });
      Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get() { return window.__hid ? 'hidden' : 'visible'; } });
    }, [JSON.stringify(save), Object.assign({ 'rc_kit.ad.play': '5000', 'rc_kit.ad.sess': '5', 'rc_kit.offer.n': '5' }, o.ls || {})]);
    const p = await ctx.newPage(); p.errs = []; p.net = 0;
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    const html = o.nokit ? NOKIT_HTML : KIT_HTML;
    // offline: every other http(s) request is aborted
    // (no kit: served as localhost, where the game's developer hooks work without Studio.dev)
    const url = o.nokit ? 'http://localhost/' : 'http://test.local/';
    await p.route(u => String(u) !== url, r => { p.net++; return r.abort(); });
    await p.route(url, r => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto(url); await p.waitForTimeout(700);
    if (o.mock) await p.evaluate(installMock);
    return p;
  }
  const money = p => p.evaluate(() => Career.load().money);
  // a whole shift: office -> shift -> End shift now -> report. scrap gives income (450 per piece); tonnes for a best day
  async function shift(p, { scrap = 200, tonnes = 0 } = {}) {
    await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await p.click('#bShift'); await p.waitForTimeout(500);
    await p.evaluate(([sc, t]) => { const s = window.__rcSim(); s.D.scrap = sc; if (t) s.D.tonnes = t; }, [scrap, tonnes]);
    await p.click('#bPause'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(300);
  }

  // 1: no studio kit at all, offline: the whole loop works, no ad/shop buttons, no errors
  if (run(1)) {
    const p = await page(baseSave(), { nokit: true });
    ok(await p.evaluate(() => !window.Studio), 'no kit: window.Studio is absent');
    await shift(p);
    ok(await p.$('#bOff') && !(await p.$('#bVid')), 'no kit: report without a video button');
    await p.click('#bOff'); await p.waitForTimeout(200); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    const t = await p.evaluate(() => document.getElementById('ovMain').innerText);
    ok(!/Double Pay|Restore purchases|Privacy choices/.test(t) && !(await p.$('#sBuy')), 'no kit: no shop in Settings');
    await p.click('[data-t="overview"]'); await p.click('#bShift'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!window.__rcSim() && !window.__rcSim().demo), 'no kit: a second shift starts');
    ok(!p.errs.length, 'no kit: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 2: kit present, ads/iap not ready (switches off / web), network blocked
  if (run(2)) {
    const p = await page(baseSave());
    ok(await p.evaluate(() => !!window.Studio && !Studio.ads.ready() && !Studio.iap.ready()), 'kit not ready: ads and iap off (' + await p.evaluate(() => Studio.ads.why + ', ' + Studio.iap.why) + ')');
    await shift(p, { tonnes: 5 });
    ok(!(await p.$('#bVid')), 'kit not ready: no video button on the report');
    await p.waitForTimeout(1800);
    await p.click('#bOff'); await p.waitForTimeout(200); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    const t = await p.evaluate(() => document.getElementById('ovMain').innerText);
    ok(!/Double Pay|Restore purchases|Privacy choices/.test(t), 'kit not ready: no shop in Settings');
    ok(!(await p.$('#studioToast')) || await p.evaluate(() => getComputedStyle(document.getElementById('studioToast')).opacity === '0'), 'kit not ready: no kit toasts');
    ok(!p.errs.length, 'kit not ready: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 3: rewarded video on the report: double tap, reward once, card, reload keeps it
  if (run(3)) {
    const p = await page(baseSave(), { mock: true });
    await shift(p);
    ok(!!(await p.$('#bVid')), 'video button shown when an ad is ready');
    const add = await p.evaluate(() => { const m = /\+([^)]*)\)/.exec(document.getElementById('bVid').textContent); return m && m[1]; });
    const m0 = await money(p);
    await p.evaluate(() => { const b = document.getElementById('bVid'); b.click(); b.click(); b.dispatchEvent(new MouseEvent('click')); });
    await p.waitForTimeout(600);
    const m1 = await money(p);
    ok(await p.evaluate(() => window.__rw) === 1, 'double tap: one video');
    ok(m1 - m0 === 90000, 'reward added once: +' + (m1 - m0) + ' (button said +' + add + ')');
    ok(await p.evaluate(() => /Pay doubled/.test((document.getElementById('adCard') || {}).innerText || '')), 'card shows what was added');
    ok(!(await p.$('#bVid')) && /Video bonus/.test(await p.evaluate(() => document.getElementById('ovMain').innerText)), 'button gone, bonus line on the report');
    await p.click('#adCardOk'); await p.reload(); await p.waitForTimeout(700);
    ok(await money(p) === m1, 'reload: money kept, no second reward');
    ok(!p.errs.length, 'video ok: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 4: video failed / cancelled: nothing added, clear card, button usable again
  if (run(4)) for (const mode of ['fail', 'cancel']) {
    const p = await page(baseSave(), { mock: true });
    await p.evaluate(m => { window.__adMode = m; }, mode);
    await shift(p);
    const m0 = await money(p);
    await p.click('#bVid'); await p.waitForTimeout(500);
    ok(await money(p) === m0, mode + ': nothing added');
    if (mode === 'cancel') { ok(await p.evaluate(() => /No bonus/.test((document.getElementById('adCard') || {}).innerText || '')), mode + ': card says nothing was added'); await p.click('#adCardOk'); }
    else ok(await p.evaluate(() => !document.getElementById('adCard') && /No video is ready/.test((document.getElementById('studioToast') || {}).textContent || '') && getComputedStyle(document.getElementById('studioToast')).opacity === '1'), mode + ': one message only (the kit\'s "No video is ready" toast, no second "No bonus" card)');
    await p.waitForTimeout(1100);
    ok(await p.evaluate(() => !document.getElementById('bVid').disabled), mode + ': button can be tapped again');
    await p.evaluate(() => { window.__adMode = 'ok'; }); await p.click('#bVid');
    await p.waitForFunction(m => Career.load().money !== m, m0, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(1000);   // the video may wait for the ad layer to settle; then make sure it pays only once
    { const dm = await money(p) - m0; ok(dm === 90000, mode + ' then ok: reward once (+' + dm + ')'); }
    ok(!p.errs.length, mode + ': no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 5: slow video, the player leaves the report while it loads: the reward still comes once, the report is not drawn over the office
  if (run(5)) {
    const p = await page(baseSave(), { mock: true });
    await p.evaluate(() => { window.__adDelay = 1500; });
    await shift(p);
    const m0 = await money(p);
    await p.click('#bVid'); await p.waitForTimeout(100); await p.click('#bOff'); await p.waitForTimeout(2200);
    ok(await money(p) - m0 === 90000, 'slow video, report left: reward once');
    ok(!(await p.$('#bOff')) && !!(await p.$('#bShift')), 'slow video, report left: office stays (report not redrawn over it)');
    ok(!p.errs.length, 'slow video: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 6: the app is hidden while the video plays (the ad hides the page): no away card, reward once
  if (run(6)) {
    const p = await page(baseSave(s => { s.lastSeen = Date.now() - 6 * 3.6e6; }), { mock: true });
    await p.evaluate(() => { window.__adMode = 'bg'; });
    await shift(p);
    const m0 = await money(p);
    await p.click('#bVid'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => window.__rw) === 1 && await money(p) > m0 && (await p.evaluate(() => document.getElementById('ovMain').innerText.match(/Video bonus/g) || [])).length === 1, 'hidden during video: reward once');
    ok(await p.evaluate(() => /Pay doubled/.test((document.getElementById('adCard') || {}).innerText || '')), 'hidden during video: pay card, no away card');
    ok(!p.errs.length, 'hidden during video: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 7: away production doubled by a video: once, and nothing on failure
  if (run(7)) for (const mode of ['ok', 'cancel']) {
    const p = await page(baseSave(s => { s.lastSeen = Date.now() - 6 * 3.6e6; }), { mock: true });
    await p.evaluate(m => { window.__adMode = m; }, mode);
    await p.click('#bCont'); await p.waitForTimeout(400);
    const st = () => p.evaluate(() => Object.values(Career.load().stock).reduce((a, b) => a + b, 0));
    const s0 = await st();
    ok(!!(await p.$('#bAwayVid')), mode + ': away card offers the video');
    await p.evaluate(() => { const b = document.getElementById('bAwayVid'); b.click(); b.click(); });
    await p.waitForTimeout(500);
    const s1 = await st();
    if (mode === 'ok') { ok(Math.abs(s1 - 2 * s0) < 0.01 && await p.evaluate(() => window.__rw) === 1, 'away doubled once: ' + Math.round(s0) + ' -> ' + Math.round(s1) + ' t'); ok(await p.evaluate(() => /Tonnes doubled/.test(document.getElementById('adCard').innerText)), 'away: card shows the doubled output'); }
    else { ok(s1 === s0, 'away cancelled: stock unchanged'); ok(await p.evaluate(() => /did not finish/.test(document.getElementById('bAwayVid').textContent) && !document.getElementById('bAwayVid').disabled), 'away cancelled: button says so and can be tapped again'); }
    ok(!p.errs.length, 'away ' + mode + ': no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 8: interstitials only via goodMoment on a good report
  if (run(8)) {
    const p = await page(baseSave(s => { s.stats.bestDay = 0; }), { mock: true });
    await shift(p, { tonnes: 5 });
    await p.waitForTimeout(2000);
    const I = await p.evaluate(() => window.__inter);
    ok(I.length === 1 && I[0].report && !I[0].card && !I[0].rw && !I[0].hud, 'good shift: one interstitial over the report ' + JSON.stringify(I));
    // during a shift (running and paused) nothing, even if goodMoment were called
    await p.click('#bOff'); await p.waitForTimeout(200); await p.click('#bShift'); await p.waitForTimeout(300);
    await p.evaluate(() => { Studio.play.start = 0; Studio.ads.moment('goal'); }); await p.waitForTimeout(300);
    ok((await p.evaluate(() => window.__inter)).length === 1, 'no interstitial during a running shift');
    ok(!p.errs.length, 'interstitial: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  if (run(8)) for (const [name, f, sh] of [
    ['loss-making shift (best day)', s => { s.stats.bestDay = 0; }, { scrap: 0, tonnes: 5 }],
    ['bankruptcy day (best day)', s => { s.stats.bestDay = 0; s.money = -900000; s.neg = 4; }, { scrap: 200, tonnes: 5 }],
    ['Double Pay owner (no ads)', s => { s.stats.bestDay = 0; }, { scrap: 200, tonnes: 5 }, true],
    ['ordinary shift (no milestone, no best day)', null, { scrap: 200 }]]) {
    const p = await page(baseSave(f), { mock: true, ls: name.startsWith('Double') ? { rc_pay2x: '1', 'rc_kit.noads': '1' } : {} });
    await shift(p, sh); await p.waitForTimeout(2000);
    ok((await p.evaluate(() => window.__inter)).length === 0, 'no interstitial after a ' + name);
    ok(!p.errs.length, name + ': no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 9: an interstitial still loading when the player taps the video: never two ads at once
  if (run(9)) {
    const p = await page(baseSave(s => { s.stats.bestDay = 0; }), { mock: true });
    await p.evaluate(() => { window.__interDelay = 1500; });
    await shift(p, { tonnes: 5 });
    await p.waitForTimeout(1700);   // goodMoment has started the interstitial (loading)
    const m0 = await money(p);
    await p.click('#bVid'); await p.waitForTimeout(4500);
    const I = await p.evaluate(() => window.__inter);
    ok(I.length === 1 && !I[0].rw && !I[0].card && I[0].n === 0 && await p.evaluate(() => window.__rw) === 1, 'interstitial and video not at once (video waits for the interstitial) ' + JSON.stringify(I));
    ok(await money(p) - m0 === 90000, 'the video still plays afterwards and pays once');
    ok(!p.errs.length, 'ad collision: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 10: Double Pay purchase: price, cancel, buy, grant once, reload, restore
  if (run(10)) {
    const p = await page(baseSave(), { mock: true });
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    ok(/\$2\.99/.test(await p.evaluate(() => (document.getElementById('sBuy') || {}).textContent || '')), 'buy button shows the store price');
    await p.evaluate(() => { window.__buyMode = 'cancel'; window.__buyDelay = 600; }); await p.click('#sBuy'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => { const b = document.getElementById('sBuy'); return b.disabled && b.textContent === 'Opening store…'; }), 'buy: button disabled and says "Opening store…" while the store sheet loads');
    await p.waitForTimeout(700);
    ok(!!(await p.$('#sBuy')) && await p.evaluate(() => localStorage.getItem('rc_pay2x') !== '1'), 'cancelled: not owned, buy button still there');
    ok(await p.evaluate(() => { const b = document.getElementById('sBuy'); return !b.disabled && /\$2\.99/.test(b.textContent); }), 'cancelled: buy button restored (enabled, price)');
    await p.evaluate(() => { window.__buyDelay = 0; });
    await p.evaluate(() => { window.__buyMode = 'ok'; Studio.iap.buy = (id) => Studio.iap.impl.buy(id); });   // skip the kit's 10 s lock for the second try
    await p.click('#sBuy'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => localStorage.getItem('rc_pay2x') === '1' && localStorage.getItem('rc_kit.noads') === '1'), 'bought: Double Pay owned, no full-screen ads');
    ok(/Double Pay: yours/.test(await p.evaluate(() => document.getElementById('ovMain').textContent)) && !(await p.$('#sBuy')), 'Settings updated at once');
    const n = await p.evaluate(() => Studio.iap.apply({ grant: [{ tx: 'tx1', product: 'crusher_pay2x' }] }, true));
    ok(n === 0, 'the same store transaction is not granted twice');
    await p.reload(); await p.waitForTimeout(700); await p.evaluate(installMock);
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    ok(/Double Pay: yours/.test(await p.evaluate(() => document.getElementById('ovMain').textContent)), 'reload: still owned');
    ok(!p.errs.length, 'purchase: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  if (run(10)) {
    const p = await page(baseSave(), { mock: true });
    await p.evaluate(() => { window.__owned = ['crusher_pay2x']; });
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    await p.click('#sRest'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => localStorage.getItem('rc_pay2x') === '1' && localStorage.getItem('rc_kit.noads') === '1') && /Double Pay: yours/.test(await p.evaluate(() => document.getElementById('ovMain').textContent)), 'restore: owned and shown');
    await shift(p).catch(() => {});
    ok(/Double Pay/.test(await p.evaluate(() => document.getElementById('ovMain').innerText)), 'restored Double Pay doubles the next shift');
    ok(!p.errs.length, 'restore: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 11: store unavailable (no price) but ads on: no buy button and no "Double Pay" sales text that cannot be bought
  if (run(11)) {
    const p = await page(baseSave(), { mock: true });
    await p.evaluate(() => { Studio.iap.impl = null; Studio.iap.prices = {}; });
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    const t = await p.evaluate(() => document.getElementById('ovMain').innerText);
    ok(!(await p.$('#sBuy')) && !(await p.$('#sRest')) && !/Double Pay/.test(t) && !!(await p.$('#sPriv')), 'no store: only Privacy choices, no Double Pay text');
    ok(!p.errs.length, 'no store: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 12: Double Pay owned but the kit's no-ads key lost (e.g. after a cloud restore): put back on start, and kept out of the cloud save
  if (run(12)) {
    const p = await page(baseSave(), { ls: { rc_pay2x: '1' } });
    ok(await p.evaluate(() => localStorage.getItem('rc_kit.noads') === '1' && Studio.ads.noAds()), 'no-ads key restored from rc_pay2x on start');
    ok(await p.evaluate(() => !Object.keys(Studio.cloud.snapshot()).some(k => /noads|pay2x/.test(k))), 'no-ads and Double Pay keys stay out of the cloud save');
    ok(!p.errs.length, 'noads sync: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 13: the report puts the video bonus and Double Pay under income, not under "Costs"
  if (run(13)) {
    const p = await page(baseSave(), { mock: true, ls: { rc_pay2x: '1', 'rc_kit.noads': '1' } });
    await shift(p);
    { const t = await p.$eval('#bVid', e => e.textContent); ok(/^▶ Bonus video: \+\$[\d,]+$/.test(t.trim()), 'an owner of Double Pay is offered a bonus, not doubled pay: ' + t.trim()); }
    await p.click('#bVid'); await p.waitForTimeout(600); ok(/Bonus added/.test(await p.evaluate(() => (document.getElementById('adCard') || {}).innerText || '')), 'the card says Bonus added'); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    ok(!/pay doubled/i.test(await p.evaluate(() => document.getElementById('ovMain').innerText)), 'no "pay doubled" in the report of an owner');
    const sec = await p.evaluate(() => { const o = {}; let cur = ''; for (const el of document.querySelectorAll('#ovMain .pad > *')) { if (el.tagName === 'H3') cur = el.textContent; else if (el.classList.contains('ledger')) o[cur] = (o[cur] || '') + el.innerText; } return o; });
    const inc = sec['Other income'] || '', cost = sec['Costs'] || '';
    ok(/Video bonus/.test(inc) && /Double Pay/.test(inc) && /Scrap iron/.test(inc), 'report: Video bonus, Double Pay and scrap under "Other income"');
    ok(!/Video bonus|Double Pay|Scrap iron/.test(cost) && /Result/.test(cost), 'report: "Costs" holds only costs (and the result)');
    await p.screenshot({ path: SHOTS + '/report_income.png', fullPage: true }).catch(() => {});
    ok(!p.errs.length, 'report sections: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 14: a video that never answers: after the game's time limit the button comes back and nothing is added; the late
  // answer never pays; the next try pays once
  if (run(14)) {
    const p = await page(baseSave(), { mock: true });
    await p.evaluate(() => { window.__rcVidMax = 800; window.__adDelay = 2500; });
    await shift(p);
    const m0 = await money(p);
    await p.click('#bVid'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.getElementById('bVid').disabled), 'slow video: button disabled while waiting');
    await p.waitForTimeout(700);
    ok(await p.evaluate(() => !document.getElementById('bVid').disabled && /did not load/.test((document.getElementById('adCard') || {}).innerText || '')), 'no answer after the limit: button enabled again, card says nothing was added');
    ok(await money(p) === m0, 'no answer after the limit: nothing added');
    await p.click('#adCardOk'); await p.waitForTimeout(2000);   // the late "watched" answer arrives
    ok(await money(p) === m0 && !/Video bonus/.test(await p.evaluate(() => document.getElementById('ovMain').innerText)), 'late answer: never pays');
    await p.evaluate(() => { window.__adDelay = 60; }); await p.click('#bVid');
    await p.waitForFunction(m => Career.load().money !== m, m0, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(800);
    ok(await money(p) - m0 === 90000, 'next try after a timeout: reward once (+' + (await money(p) - m0) + ')');
    ok(!p.errs.length, 'video timeout: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 15: Restore purchases: nothing to restore says so; restored / offline leave the kit's own message alone
  if (run(15)) {
    const p = await page(baseSave(), { mock: true });
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); await p.waitForTimeout(200);
    const gameToast = () => p.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
    const kitToast = () => p.evaluate(() => { const t = document.getElementById('studioToast'); return t && getComputedStyle(t).opacity !== '0' ? t.textContent : ''; });
    await p.click('#sRest'); await p.waitForTimeout(300);
    ok(/No purchases to restore/.test(await gameToast()) && !(await kitToast()), 'restore with nothing owned: "No purchases to restore"');
    ok(!!(await p.$('#sRest')) && await p.evaluate(() => !document.getElementById('sRest').disabled), 'restore: button usable again');
    await p.waitForTimeout(2800);
    await p.evaluate(() => { window.__restMode = 'offline'; }); await p.click('#sRest'); await p.waitForTimeout(300);
    ok(/Could not reach/.test(await kitToast()) && !(await gameToast()), 'restore offline: only the kit\'s "Could not reach the store"');
    await p.waitForTimeout(2600);
    await p.evaluate(() => { window.__restMode = ''; window.__owned = ['crusher_pay2x']; }); await p.click('#sRest'); await p.waitForTimeout(300);
    ok(/Purchases restored/.test(await kitToast()) && !(await gameToast()), 'restore with Double Pay owned: only the kit\'s "Purchases restored"');
    ok(!p.errs.length, 'restore feedback: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // 16: Settings open while the kit's ads/store get ready: the shop appears without reopening the tab
  if (run(16)) for (const where of ['office', 'title']) {
    const p = await page(baseSave());
    if (where === 'office') { await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); }
    else await p.click('#bSet');
    await p.waitForTimeout(200);
    ok(!(await p.$('#sBuy')) && !(await p.$('#sPriv')), where + ' settings: no shop before the kit is ready');
    await p.evaluate(() => { const ov = document.getElementById('ovMain'); ov.scrollTop = 120; window.__top = ov.scrollTop; });
    await p.evaluate(installMock); await p.evaluate(() => { const S = Studio, impl = S.iap.impl; S.iap.impl = null; S.emit('adsReady', true); window.__a = !!document.getElementById('sPriv'); S.iap.impl = impl; S.emit('iapReady', true); });
    await p.waitForTimeout(100);
    ok(await p.evaluate(() => window.__a) && !!(await p.$('#sBuy')) && !!(await p.$('#sRest')), where + ' settings: shop shown when ads-ready / iap-ready fire');
    ok(await p.evaluate(() => document.getElementById('ovMain').scrollTop === window.__top), where + ' settings: scroll position kept');
    if (where === 'office') { await p.click('[data-t="overview"]'); await p.evaluate(() => Studio.emit('iapReady', true)); ok(!!(await p.$('#bShift')) && !(await p.$('#sBuy')), 'office overview: the event does not open Settings'); }
    ok(!p.errs.length, where + ' ready events: no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  await b.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
