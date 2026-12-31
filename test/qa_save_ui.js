// Save/load QA in the browser (Android phone size): close and reopen the game at awkward moments and check that
// nothing disappears or is paid twice. Each "reopen" is a new page in the same browser context (localStorage carries
// over exactly as between app starts). Run: node build.js && node test/qa_save_ui.js   (prints ok/FAIL, exits 1 on failure)
const { chromium } = require('playwright');
const { openTab } = require('./nav');
const path = require('path'); const fs = require('fs');
// served as http://localhost (developer mode by host name) from the built file; file:// pages lost their localStorage
// now and then in headless Chromium when one page closed and the next opened, which a real app restart never does
const HTML = path.resolve(__dirname, '..', 'rock-crusher.html');
const URL = 'http://localhost:4719/?nointro';
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const ONLY = process.argv[2] || '';

function base(day) {
  const s = Career.newGame('Save QA Ltd'); s.econ = 1; s.whatsNew6 = 'kept'; s.seed = 4711; s.day = day || 20; s.money = 600000; s.prodAvg = 140;
  s.stats.days = s.day - 1; s.stats.totalT = 2000; s.hist = [{ day: s.day - 1, t: 140, net: 9000, money: 600000 }];
  s.lastHist = [0.05, 0.05, 0.1, 0.1, 0.2, 0.2, 0.2, 0.1, 0, 0, 0, 0]; s.lastCss = 70; s.up.autogrease = true;
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = { tip1: 1, crush5: 1, feed: 1, sledge: 1, shift1: 1, grease: 1, order1: 1 };
  return s;
}

(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function context(seed, opts = {}) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(([sv, broken, clock, extra, cap]) => {
      window.RC_NOTOUR = 1;
      // a fake Capacitor App plugin (an Android web view that fires 'pause'/'resume'): window.__cap.fire('pause')
      if (cap) { const L = {}; window.__cap = { fire: (ev) => (L[ev] || []).forEach(f => f()), n: (ev) => (L[ev] || []).length }; window.Capacitor = { Plugins: { App: { addListener: (ev, f) => { (L[ev] = L[ev] || []).push(f); return { remove() {} }; } } } }; }
      // a moved device clock: Date.now() runs ahead/behind by localStorage qa_off (ms)
      if (clock) { const real = Date.now.bind(Date); Date.now = () => real() + (+(localStorage.getItem('qa_off') || 0)); }
      if (broken === 'nostorage') { try { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); } catch (e) {} return; }
      try { localStorage.setItem('rc_kit.dev', '1'); if (sv !== null && !localStorage.getItem('qa_seeded')) { localStorage.setItem('qa_seeded', '1'); if (sv === '__remove__') localStorage.removeItem('rc_save_v5'); else localStorage.setItem('rc_save_v5', sv); for (const k in extra || {}) localStorage.setItem(k, extra[k]); } } catch (e) {}
      // storage full (after the seed save is in place)
      if (broken === 'quota') { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('rc_') === 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return set.call(this, k, v); }; }
    }, [seed === undefined ? null : (typeof seed === 'string' ? seed : JSON.stringify(seed)), opts.broken || null, !!opts.clock, opts.extra || null, !!opts.cap]);
    const html = fs.readFileSync(HTML, 'utf8');
    await ctx.route(/^http:\/\/localhost:4719\//, r => /\/keep$/.test(r.request().url()) ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>keep</title>' }) : r.fulfill({ contentType: 'text/html', body: html }));
    await ctx.route(/fonts\.(googleapis|gstatic)|supabase|googlesyndication|revenuecat/, r => r.abort());
    const keep = await ctx.newPage(); await keep.goto('http://localhost:4719/keep');   // a page of the same origin stays open
    ctx.keep = keep;
    ctx.open = async (ads) => {
      const p = await ctx.newPage();
      p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
      await p.goto(URL); await p.waitForTimeout(700);
      if (ads) await p.evaluate(() => { Studio.ads.ready = () => true; Studio.ads.rewarded = async () => true; });
      return p;
    };
    return ctx;
  }
  const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5') || 'null'));
  const shiftCp = (p) => p.evaluate(() => localStorage.getItem('rc_shift'));
  const btns = (p) => p.$$eval('#ovMain button', bs => bs.map(x => x.id + ':' + x.textContent.trim()));
  const hide = (p) => p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const kill = async (p) => { await p.close({ runBeforeUnload: true }); };   // pagehide, as when the app is swept away
  const cont = async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); };
  // play until some rock has gone through (AUTO feed, 2x speed)
  const playSome = async (p, t = 3) => {
    await p.click('#bShift'); await p.waitForTimeout(400);
    await p.click('#tAuto'); await p.click('#bSpd');
    for (let i = 0; i < 70; i++) { await p.waitForTimeout(700); if (await p.evaluate(() => window.__rcSim().D.tonnes) > t) break; }
    return p.evaluate(() => window.__rcSim().D.tonnes);
  };
  // run the shift clock fast: a tripped relay with a long timer makes the clock run ahead (14x) until 15:00
  const ffTo = async (p, sel) => {
    await p.evaluate(() => { const s = window.__rcSim(); s.m.state = 'trip'; s.m.timer = 1e9; });
    for (let i = 0; i < 320; i++) { await p.waitForTimeout(250); if (await p.$(sel)) break; }
    await p.evaluate(() => { const s = window.__rcSim(); s.m.timer = 0; });
  };
  const endNow = async (p) => { await p.click('#bPause'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(400); };
  const num = (s) => JSON.stringify([Math.round(s.money), s.day, s.loan, s.stats.days, Math.round(s.stats.totalT)]);
  const nanFree = (s) => { const bad = []; const walk = (o, pre) => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !isFinite(v)) bad.push(pre + k); else if (v === null && /money|loan|day|rep$/.test(k)) bad.push(pre + k + '=null'); else if (v && typeof v === 'object') walk(v, pre + k + '.'); } }; walk(s, ''); return bad; };

  // ---------- 1. shift just started, killed; reopen twice on the "interrupted" screen; start the day again ----------
  if (!ONLY || ONLY === '1') {
    const s = base(); s.carryT = 25;
    const ctx = await context(s); let p = await ctx.open();
    await cont(p); const before = await saved(p);
    await p.click('#bShift'); await p.waitForTimeout(500); await kill(p);
    p = await ctx.open(); await cont(p);
    ok((await btns(p)).some(x => /bLeftRedo/.test(x)), '1 just started: interrupted-shift screen after reopen');
    await kill(p); p = await ctx.open(); await cont(p);
    ok((await btns(p)).some(x => /bLeftRedo/.test(x)), '1 reopened on the interrupted screen: still offered');
    await p.click('#bLeftRedo'); await p.waitForTimeout(300);
    const a = await saved(p);
    ok(num(a) === num(before) && a.carryT === 25, `1 start again: money/day/loan/stats unchanged ${num(a)} vs ${num(before)}, rock on the feeder kept (${a.carryT})`);
    ok(await shiftCp(p) === null, '1 checkpoint used up');
    await kill(p); p = await ctx.open(); await cont(p);
    ok(!(await btns(p)).some(x => /bLeftRedo/.test(x)) && await p.$('#bShift'), '1 next reopen goes to the office');
    await ctx.close();
  }

  // ---------- 2. mid-way with rock in the crusher; reopen; end there; reopen on the report, before and after Continue ----------
  if (!ONLY || ONLY === '2') {
    const ctx = await context(base()); let p = await ctx.open(true);
    await cont(p); const before = await saved(p);
    const t = await playSome(p, 4);
    ok(t > 4, `2 crushed ${t.toFixed(1)} t mid-shift`);
    await hide(p); await kill(p);
    p = await ctx.open(true); await cont(p);
    await p.click('#bLeftEnd'); await p.waitForTimeout(500);
    const a = await saved(p);
    ok(a.day === before.day + 1 && a.stats.days === before.stats.days + 1 && a.stats.totalT >= before.stats.totalT + t - 0.01, `2 shift settled once: day ${a.day}, ${(a.stats.totalT - before.stats.totalT).toFixed(1)} t booked`);
    ok(a.carryT >= 0 && nanFree(a).length === 0, '2 no NaN in the save ' + nanFree(a).join(','));
    // on the report: kill before Continue
    await kill(p); p = await ctx.open(true);
    ok((await btns(p)).some(x => new RegExp('day ' + a.day).test(x)), '2 reopened from the report: Continue on day ' + a.day);
    await cont(p);
    let c = await saved(p);
    ok(c.day === a.day && Math.round(c.money) === Math.round(a.money) && c.stats.days === a.stats.days, `2 nothing settled twice ${num(c)} vs ${num(a)}`);
    ok(!(await btns(p)).some(x => /bLeftEnd/.test(x)), '2 no second interrupted-shift screen');
    // a normal shift, then the video on the report; kill after the video
    await playSome(p, 2); await endNow(p);
    const r0 = await saved(p);
    const vid = await p.$('#bVid');
    ok(!!vid, '2 report offers the pay video (stubbed ads)');
    if (vid) {
      const add = await p.evaluate(() => { const m = document.getElementById('bVid').textContent.match(/\+\$([\d,]+)/); return m ? m[1] : null; });
      await p.click('#bVid'); await p.waitForTimeout(600);
      const r1 = await saved(p);
      ok(r1.money > r0.money && r1.day === r0.day, `2 video added ${Math.round(r1.money - r0.money)} (offered $${add}) and was stored`);
      ok(!(await p.$('#bVid')), '2 the video is not offered again on the same report');
      await kill(p); p = await ctx.open(true);
      const r2 = await saved(p);
      ok(Math.round(r2.money) === Math.round(r1.money), '2 reopen after the video: money unchanged');
      await cont(p); ok(!(await p.$('#bVid')), '2 no video after reopening');
      const r3 = await saved(p); ok(Math.round(r3.money) === Math.round(r1.money) && r3.day === r1.day, '2 office after reopen: money/day the same');
    }
    await ctx.close();
  }

  // ---------- 3. paused, killed (pagehide only) ----------
  if (!ONLY || ONLY === '3') {
    const ctx = await context(base()); let p = await ctx.open();
    await cont(p); const before = await saved(p);
    const t = await playSome(p, 2);
    await p.click('#bPause'); await p.waitForTimeout(200); await kill(p);
    p = await ctx.open(); await cont(p);
    const txt = await p.textContent('#ovMain');
    ok(/Shift interrupted/.test(txt), '3 paused shift kept after kill');
    await p.click('#bLeftEnd'); await p.waitForTimeout(400);
    const a = await saved(p);
    ok(a.day === before.day + 1 && a.stats.totalT >= before.stats.totalT + t - 0.5, `3 settled: +${(a.stats.totalT - before.stats.totalT).toFixed(1)} t (crushed ${t.toFixed(1)})`);
    await ctx.close();
  }

  // ---------- 4. 15:00 question and overtime in the dark (December) ----------
  if (!ONLY || ONLY === '4') {
    const s = base(180); s.up.lights = true;
    const ctx = await context(s); let p = await ctx.open();
    await cont(p); const before = await saved(p);
    await playSome(p, 1);
    await ffTo(p, '#bOtYes');
    ok(!!(await p.$('#bOtYes')), '4 reached 15:00 (overtime question)');
    await hide(p); await kill(p);
    p = await ctx.open(); await cont(p);
    ok(/left the quarry at 15:0/.test(await p.textContent('#ovMain')), '4 killed on the 15:00 question: interrupted at 15:00');
    await p.click('#bLeftEnd'); await p.waitForTimeout(400);
    let a = await saved(p);
    ok(a.day === before.day + 1, '4 settled once (day ' + a.day + ')');
    await cont(p).catch(() => {}); if (await p.$('#bOff')) { await p.click('#bOff'); await p.waitForTimeout(300); }
    // overtime: accept, run a while, kill
    const b2 = await saved(p);
    await playSome(p, 1); await ffTo(p, '#bOtYes'); await p.click('#bOtYes');
    await p.waitForTimeout(300);
    await p.evaluate(() => { const s = window.__rcSim(); s.m.state = 'trip'; s.m.timer = 1e9; }); await p.waitForTimeout(1500); await p.evaluate(() => { window.__rcSim().m.timer = 0; });
    await hide(p); await kill(p);
    p = await ctx.open(); await cont(p);
    await p.click('#bLeftEnd'); await p.waitForTimeout(400);
    a = await saved(p);
    const rt = await p.textContent('#ovMain');
    ok(a.day === b2.day + 1 && /Overtime \d/.test(rt), '4 overtime shift killed: settled with the overtime cost on the report');
    await ctx.close();
  }

  // ---------- 5. office actions, killed straight after (no visibilitychange): purchase, loan, repay, order, frame, bid ----------
  if (!ONLY || ONLY === '5') {
    const s = base(); s.tier = 1; s.css = 110; s.prodAvg = 380; s.stats.days = 25;
    s.tender = { id: 20313, cust: 'County Highways', job: 'road widening', key: 'k090', t: 1500, base: 170, days: 10, closes: 20, bid: null };
    s.offers = [{ id: 11, cust: 'Baker & Sons Builders', job: 'Frame agreement: 200 t every week for 4 weeks', key: 'k090', t: 800, price: 150, days: 20, made: 0, frameOf: { tw: 200, weeks: 4 } },
      { id: 12, cust: 'Valley Council', job: 'footpath', key: 'k090', t: 300, price: 160, days: 4, made: 0 }];
    s.offersDay = s.day;
    const ctx = await context(s); let p = await ctx.open();
    await cont(p);
    let m0 = (await saved(p)).money;
    await p.click('[data-t="equipment"]'); await p.waitForTimeout(200); await p.click('[data-g="to"]'); await p.waitForTimeout(400);
    await p.click('[data-buy="vfd"]'); await p.waitForTimeout(100); await kill(p);
    p = await ctx.open(); let a = await saved(p);
    ok(a.up.vfd === true && Math.round(m0 - a.money) === 38000 && a.stats.upgrades === 1, `5 purchase kept after kill, paid once (${Math.round(m0 - a.money)})`);
    await cont(p); await openTab(p, 'bank'); await p.waitForTimeout(200);
    m0 = a.money; await p.click('#bL1'); await p.waitForTimeout(100); await kill(p);
    p = await ctx.open(); a = await saved(p);
    ok(a.loan === 100000 && Math.round(a.money - m0) === 98000, `5 loan kept after kill (loan ${a.loan}, +${Math.round(a.money - m0)})`);
    await cont(p); await openTab(p, 'bank'); await p.waitForTimeout(400);
    m0 = a.money; await p.click('#bRA'); await p.waitForTimeout(100); await kill(p);
    p = await ctx.open(); a = await saved(p);
    ok(a.loan === 0 && Math.round(m0 - a.money) === 100000, '5 repayment kept after kill');
    await cont(p); await openTab(p, 'orders'); await p.waitForTimeout(400);
    await p.click('[data-acc="12"]'); await p.waitForTimeout(400); await p.click('[data-acc="11"]'); await p.waitForTimeout(400); await p.click('[data-bid="low"]'); await p.waitForTimeout(100); await kill(p);
    p = await ctx.open(); a = await saved(p);
    ok(a.contracts.filter(c => c.id === 12).length === 1 && a.frames.length === 1 && a.contracts.filter(c => c.frame).length === 1 && a.tender.bid === 'low' && !a.offers.some(o => o.id === 11 || o.id === 12),
      `5 order, frame (week 1) and bid kept after kill, nothing doubled (contracts ${a.contracts.length}, frames ${a.frames.length})`);
    await cont(p); await kill(p); p = await ctx.open(); await cont(p);
    const a2 = await saved(p);
    ok(a2.contracts.length === a.contracts.length && a2.frames.length === 1 && a2.offers.length === a.offers.length, '5 another reopen: same order book');
    await ctx.close();
  }

  // ---------- 6. bankruptcy: report, rescue screen, rescue ----------
  if (!ONLY || ONLY === '6') {
    const s = base(); s.money = -400000; s.neg = 4; s.up.vfd = true; s.up.magnet = true;
    const ctx = await context(s); let p = await ctx.open();
    await cont(p); await playSome(p, 0.5); await endNow(p);
    let a = await saved(p);
    ok(a.over === true, '6 company went bankrupt at the end of the shift');
    await kill(p); p = await ctx.open();
    ok((await btns(p)).some(x => /bResc:/.test(x)) && !(await btns(p)).some(x => /bCont/.test(x)), '6 reopened from the report: title offers the rescue');
    await p.click('#bResc'); await p.waitForTimeout(300); await kill(p);
    p = await ctx.open(); await p.click('#bResc'); await p.waitForTimeout(300);
    const b0 = await saved(p);
    ok(num(b0) === num(a), '6 reopened on the rescue screen: nothing changed');
    await p.click('#bResc2'); await p.waitForTimeout(300); await kill(p);
    p = await ctx.open(); a = await saved(p);
    ok(a.over === false && a.rescues === 1 && a.money >= 40000 && !!a.investor, `6 rescue kept after kill (money ${Math.round(a.money)}, loan ${a.loan})`);
    await cont(p); ok(!!(await p.$('#bShift')), '6 office after rescue');
    await kill(p); p = await ctx.open(); const a3 = await saved(p);
    ok(a3.rescues === 1 && num(a3) === num(a), '6 rescue not applied twice');
    await ctx.close();
  }

  // ---------- 7. quarry switch; 8. finale (the last lot delivered by this shift), killed on the report ----------
  if (!ONLY || ONLY === '7') {
    const s = base(); s.tier = 3; s.css = 200; s.up.sikt = true; s.up.kjegle = true; s.money = 3000000; s.stats.totalT = 260000; s.prodAvg = 2200;
    s.grand = { state: 'done', end: 19 }; s.finalShown = 1; s.goals.done.grand = 19;
    const ctx = await context(s); let p = await ctx.open();
    await cont(p);
    await p.click('[data-mv="2"]'); await p.click('[data-mv="2"]'); await p.waitForTimeout(200); await kill(p);
    p = await ctx.open(); const a = await saved(p);
    ok(a.quarry === 2 && a.money === 3000000 - 650000 && a.quarriesDone.length === 1, '7 quarry move kept after kill, paid once');
    await cont(p); await kill(p); p = await ctx.open(); const a2 = await saved(p);
    ok(a2.quarry === 2 && a2.money === a.money, '7 reopen: still at Harbour Cliffs, money the same');
    await ctx.close();
  }
  if (!ONLY || ONLY === '8') {
    const s = base(); s.tier = 3; s.css = 200; s.up.sikt = true; s.up.kjegle = true; s.money = 3000000; s.stats.totalT = 210000; s.prodAvg = 2200;
    s.grand = { state: 'active', day: 10, lots: 3, done: 2, start: 10 };
    s.contracts = [{ id: 10777, cust: 'Coastline Motorway Consortium', job: 'Lot 3', key: 'f63120', t: 1000, price: 170, days: 24, due: 34, made: 999.9, grand: true }];
    s.goals.done = Object.fromEntries(Career.GOALS.filter(g => !g.final).map(g => [g.id, 5]));
    const ctx = await context(s); let p = await ctx.open();
    await cont(p); await playSome(p, 0.5); await endNow(p);
    let a = await saved(p);
    ok(a.grand && a.grand.state === 'done' && a.goals.done.grand, '8 last lot delivered: grand project done');
    await kill(p); p = await ctx.open(); await cont(p); await p.waitForTimeout(400);
    const mode = await p.evaluate(() => document.getElementById('ovMain').className);
    ok(/finale/.test(mode), '8 killed on the report of the final shift: the finale still plays after reopening (' + mode + ')');
    if (/finale/.test(mode)) {
      await kill(p); p = await ctx.open(); await cont(p); await p.waitForTimeout(400);
      ok(!/finale/.test(await p.evaluate(() => document.getElementById('ovMain').className)), '8 the finale plays once (not again on the next reopen)');
    }
    a = await saved(p); ok(nanFree(a).length === 0 && a.money > 0, '8 save fine after the finale');
    await ctx.close();
  }

  // ---------- 9. away production: reopen, repeated reopens, clock moved forward and back ----------
  if (!ONLY || ONLY === '9') {
    const s = base(); s.lastSeen = Date.now() - 6 * 3.6e6;
    const ctx = await context(s, { clock: true }); let p = await ctx.open();
    await cont(p);
    ok(!!(await p.$('#adCard')), '9 away card after 6 h');
    const st = (x) => Math.round(Object.values(x.stock).reduce((q, w) => q + w, 0) * 10) / 10;
    const t1 = st(await saved(p));
    for (let i = 0; i < 3; i++) { await kill(p); p = await ctx.open(); await cont(p); }
    ok(!(await p.$('#adCard')) && st(await saved(p)) === t1, '9 three quick reopens: no second away pay');
    // device clock moved back 5 h: no crash, nothing paid
    await kill(p); await ctx.keep.evaluate((v) => localStorage.setItem('qa_off', v), String(-5 * 3.6e6)); p = await ctx.open(); await cont(p);
    ok(!(await p.$('#adCard')) && st(await saved(p)) === t1, '9 clock moved back: nothing paid');
    // and forward to the real time again: the hours already paid or skipped are not paid again
    await kill(p); await ctx.keep.evaluate((v) => localStorage.setItem('qa_off', v), '0'); p = await ctx.open(); await cont(p);
    ok(!(await p.$('#adCard')), '9 clock back to normal after being moved back: no away pay for time that never passed');
    // clock jumped forward 14 h: paid once; back to real time and forward again: not paid again
    await kill(p); await ctx.keep.evaluate((v) => localStorage.setItem('qa_off', v), String(14 * 3.6e6)); p = await ctx.open(); await cont(p);
    const got = !!(await p.$('#adCard')); const t2 = st(await saved(p));
    ok(got && t2 > t1, '9 clock forward 14 h: away pay once');
    await kill(p); await ctx.keep.evaluate((v) => localStorage.setItem('qa_off', v), '0'); p = await ctx.open(); await cont(p);
    await kill(p); await ctx.keep.evaluate((v) => localStorage.setItem('qa_off', v), String(14 * 3.6e6)); p = await ctx.open(); await cont(p);
    ok(!(await p.$('#adCard')) && st(await saved(p)) === t2, '9 clock back and forward again: no second away pay (exploit closed)');
    await ctx.close();
    // away video doubles once
    const s2 = base(); s2.lastSeen = Date.now() - 8 * 3.6e6;
    const ctx2 = await context(s2); p = await ctx2.open(true); await cont(p);
    const v0 = st(await saved(p));
    if (await p.$('#bAwayVid')) { await p.click('#bAwayVid'); await p.waitForTimeout(500); }
    const v1 = st(await saved(p));
    await kill(p); p = await ctx2.open(true); await cont(p);
    ok(v1 > v0 && st(await saved(p)) === v1 && !(await p.$('#bAwayVid')), `9 away video: doubled once (${v0} -> ${v1} t), nothing after reopening`);
    await ctx2.close();
  }

  // ---------- 10. old saves ----------
  if (!ONLY || ONLY === '10') {
    // the fields the first release wrote (no lastSeen, quarry, frames, tender, cos, grand, carryT, investor ...)
    const first = { v: 5, company: 'Old Timer Ltd', day: 14, money: 251234, loan: 50000, rep: 47, seed: 31337, tier: 0, css: 70, plates0: 0.34, wearM: [0.3, 0.32, 0.4, 0.5, 0.55, 0.6], wearF: [0.3, 0.3, 0.35, 0.45, 0.5, 0.52], turnedM: false, turnedF: false,
      up: { breaker: 1, hydro: false, magnet: false, vfd: true, early: false, autogrease: false, lights: false, sales: false, stockloader: false, sikt: false, kjegle: false, loader: 0, blast: false, dust: false, lines: 0 },
      blastPlan: 'normal', strip: false, bench: 'mixed', spareToggle: 1, guard: 1, bearing: 0.9, vbelt: 0.7, greased: false, lastGrease: 13,
      stock: { k090: 40.5 }, contracts: [{ id: 131234, cust: 'County Highways', job: 'road widening', key: 'k090', t: 300, price: 160, days: 4, due: 16, need: false, made: 120 }], offers: [{ id: 141, cust: 'Valley Council', job: 'footpath', key: 'k063', t: 200, price: 150, days: 3, need: false, made: 0 }], offersDay: 14,
      stats: { totalT: 1800, totalKr: 300000, bestDay: 170, days: 13, crushes: 9000, blows: 200, ordersDone: 2, ordersLate: 0, upgrades: 2 },
      goals: { done: { tip1: 1, crush5: 1, feed: 1, sledge: 1, shift1: 1, order1: 3, deliver1: 6, upgrade1: 4, week: 12, spare: 8 }, flags: { feed: 1, order: 1 } }, autoFeed: true, hiMn: false,
      hist: [{ day: 13, t: 160, net: 12000, money: 251234 }], neg: 0, over: false, tut: { coachOffice: 1, coachShift: 1 }, sound: true, speed: 1, feedLv: 3, prodAvg: 150, lastHist: [0.05, 0.05, 0.1, 0.1, 0.2, 0.2, 0.2, 0.1, 0, 0, 0, 0], lastCss: 70, lastMain: 'k090' };
    const variants = [['first release (v5, no new fields)', first],
      ['older version number v3', Object.assign({}, first, { v: 3 })],
      ['v1 with only the basics', { v: 1, company: 'Tiny Ltd', day: 3, money: 120000, seed: 5, tier: 0, hist: [{ day: 2, t: 60, net: -2000, money: 120000 }], stats: { days: 2, totalT: 120 }, tut: { coachOffice: 1, coachShift: 1 } }],
      ['save from before the grand finale existed, with the old bankrupt flag', Object.assign({}, first, { over: true, neg: 5, money: -180000 })]];
    for (const [name, sv] of variants) {
      const ctx = await context(sv); let p = await ctx.open();
      const bt = await btns(p);
      if (sv.over) {
        ok(bt.some(x => /bResc/.test(x)), `10 ${name}: rescue offered`);
        await p.click('#bResc'); await p.waitForTimeout(300); await p.click('#bResc2'); await p.waitForTimeout(400);
      } else {
        ok(bt.some(x => new RegExp('bCont:Continue · ' + sv.company + ', day ' + sv.day).test(x)), `10 ${name}: Continue offered`);
        await cont(p); if (await p.$('#adCardOk')) await p.click('#adCardOk');
      }
      // a company from before the longer economy is told about the upgrade once (econ6_ui.js tests the card): keep it as it is
      await p.waitForTimeout(1300); const wn = !!(await p.$('#wnKeep')); if (wn) { await p.click('#wnKeep'); await p.waitForTimeout(200); }
      ok(wn && (await saved(p)).econ === 1, `10 ${name}: What's new shown once, kept on the old economy`);
      const loaded = await saved(p);
      ok(sv.over || Math.round(loaded.money) === Math.round(sv.money) || (loaded.money > sv.money && sv.v === 1), `10 ${name}: money kept (${Math.round(loaded.money)})`);
      for (const tab of ['overview', 'orders', 'workshop', 'equipment', 'bank']) { await openTab(p, tab); await p.waitForTimeout(80); }
      await openTab(p, 'overview');
      const d0 = (await saved(p)).day;
      await playSome(p, 1); await endNow(p);
      const a = await saved(p);
      ok(a.day === d0 + 1 && nanFree(a).length === 0 && typeof a.money === 'number', `10 ${name}: shift played and settled, no NaN ${nanFree(a).join(',')}`);
      await p.click('#bOff'); await p.waitForTimeout(300);
      ok(!!(await p.$('#bShift')), `10 ${name}: back in the office`);
      await ctx.close();
    }
  }

  // ---------- 11. corrupt / partial saves, broken storage ----------
  if (!ONLY || ONLY === '11') {
    const cases = [['truncated JSON', '{"v":5,"company":"Broken","money":12'], ['not JSON', 'hello'], ['JSON null', 'null'], ['a number', '42'], ['newer version (v99)', JSON.stringify(Object.assign(base(), { v: 99 }))]];
    for (const [name, raw] of cases) {
      const ctx = await context(raw); const p = await ctx.open();
      const bt = await btns(p);
      ok(bt.some(x => /bNew/.test(x)), `11 ${name}: title shows New company (${bt.length} buttons)`);
      await p.click('#bNew'); await p.click('#bGo'); await p.waitForTimeout(300);
      ok(!!(await p.$('#bShift')), `11 ${name}: a new company starts`);
      await ctx.close();
    }
    // corrupt checkpoint next to a good save
    { const ctx = await context(base()); let p = await ctx.open(); await p.evaluate(() => localStorage.setItem('rc_shift', '{"v":1,"day":')); await kill(p); p = await ctx.open(); await cont(p);
      ok(!!(await p.$('#bShift')), '11 corrupt checkpoint: ignored, office opens'); await ctx.close(); }
    // checkpoint of another company/day
    { const ctx = await context(base()); let p = await ctx.open(); await p.evaluate(() => localStorage.setItem('rc_shift', JSON.stringify({ v: 1, day: 3, seed: 1, t: 0.5, D: { tonnes: 50 } }))); await kill(p); p = await ctx.open(); await cont(p);
      ok(!!(await p.$('#bShift')), '11 foreign checkpoint: ignored'); await ctx.close(); }
    for (const broken of ['quota', 'nostorage']) {
      const ctx = await context(undefined, { broken }); const p = await ctx.open();
      const bt = await btns(p);
      ok(bt.some(x => /bNew/.test(x)), `11 storage ${broken}: the game starts`);
      await p.click('#bNew'); await p.click('#bGo'); await p.waitForTimeout(300);
      ok(!!(await p.$('#bShift')), `11 storage ${broken}: new company, office`);
      await p.click('#bShift'); await p.waitForTimeout(600); await p.click('#tFeed'); await p.waitForTimeout(1500);
      await p.click('#bPause'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(400);
      ok(/Shift over/.test(await p.textContent('#ovMain')), `11 storage ${broken}: a shift can be played and ended`);
      await ctx.close();
    }
  }

  // ---------- 12. company deleted from Settings in the pause menu, mid-shift; reopened ----------
  if (!ONLY || ONLY === '12') {
    const ctx = await context(base()); let p = await ctx.open();
    await cont(p); await playSome(p, 1);
    await p.click('#bPause'); await p.click('#bSetP'); await p.waitForTimeout(200);
    await p.click('[data-set="del"]'); await p.click('#sDel'); await p.click('#sDel'); await p.waitForTimeout(500);
    ok((await btns(p)).some(x => /bNew/.test(x)) && !(await btns(p)).some(x => /bCont/.test(x)), '12 deleted mid-shift: title without Continue');
    await hide(p); await kill(p); p = await ctx.open();
    ok(await saved(p) === null && await shiftCp(p) === null && !(await btns(p)).some(x => /bCont/.test(x)), '12 reopened: no save, no checkpoint came back');
    await p.click('#bNew'); await p.click('#bGo'); await p.waitForTimeout(300);
    const a = await saved(p); ok(a && a.day === 1 && a.money === 140000, '12 a new company starts clean');
    await ctx.close();
  }

  // ---------- 13. round 2: backups of an unreadable save, save failures, Capacitor pause/resume, a cloud restore ----------
  const toasts = (p) => p.evaluate(() => window.__toasts || []);
  const watchToasts = (p) => p.evaluate(() => { window.__toasts = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t.classList.contains('show')) window.__toasts.push(t.textContent); }).observe(document.getElementById('toast'), { attributes: true, childList: true }); });
  if (!ONLY || ONLY === '13') {
    // unreadable save (from a newer version): kept, the title and the New company screen say so, a new company leaves it
    { const raw = JSON.stringify(Object.assign(base(), { v: 6 }));
      const ctx = await context(raw); let p = await ctx.open();
      const note = await p.textContent('#ovMain');
      ok(/could not be read\. A copy is kept on this device/.test(note) && !(await btns(p)).some(x => /bCont/.test(x)), '13 unreadable save: title says a copy is kept');
      ok(await p.evaluate(() => localStorage.getItem('rc_save_v5.bak')) === raw, '13 unreadable save: kept in rc_save_v5.bak before anything is written');
      await p.click('#bNew'); ok(/A copy is kept on this device/.test(await p.textContent('#ovMain')), '13 New company screen says it too');
      await p.click('#bGo'); await p.waitForTimeout(300); ok(!!(await p.$('#bShift')), '13 new company starts with one tap (no extra menus)');
      await kill(p); p = await ctx.open();
      ok(await p.evaluate(() => localStorage.getItem('rc_save_v5.bak')) === raw && (await saved(p)).company === 'Rockside Ltd' && !/could not be read/.test(await p.textContent('#ovMain')), '13 reopened: new company loads, the backup is still there, no note');
      await ctx.close(); }
    // unreadable save, good daily backup: the backup loads with a toast; the daily backup is made at the end of a shift
    { const prev = base(19); const ctx = await context('{"v":5,"day":20,"mo', { extra: { 'rc_save_v5.prev': JSON.stringify(prev) } }); let p = await ctx.open(); await watchToasts(p); await p.waitForTimeout(900);
      ok((await btns(p)).some(x => /bCont.*day 19/.test(x)) && /backup from day 19 was loaded/.test(await p.textContent('#toast')), '13 corrupt save + daily backup: Continue on day 19, toast says so');
      await cont(p); await playSome(p, 1); await endNow(p);
      const a = await saved(p), pv = await p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5.prev') || 'null'));
      ok(a && a.day === 20 && pv && pv.day === 19 && pv.seed === a.seed, `13 after a shift: save day ${a && a.day}, daily backup day ${pv && pv.day}`);
      await ctx.close(); }
    // storage full: one warning per session, the game goes on
    { const ctx = await context(base(), { broken: 'quota' }); const p = await ctx.open(); await watchToasts(p);
      await cont(p); await p.click('#bShift'); await p.waitForTimeout(600);
      for (let i = 0; i < 4; i++) { await p.click('#bSpd'); await p.waitForTimeout(100); }
      await hide(p); await p.waitForTimeout(300);
      const w = (await toasts(p)).filter(t => /can't be saved on this device/.test(t));
      ok(w.length === 1, `13 storage full: the warning shows once (${w.length}) though many stores failed`);
      await ctx.close(); }
    // Capacitor pause/resume without visibilitychange: office and report stored on pause, away check on resume, no double pay
    { const s = base(); s.lastSeen = Date.now() - 0.2 * 3.6e6;
      const ctx = await context(s, { cap: true, clock: true }); let p = await ctx.open(); await cont(p);
      ok(await p.evaluate(() => window.__cap.n('pause') >= 1 && window.__cap.n('resume') >= 1), '13 the game listens to Capacitor pause/resume');
      await p.evaluate(() => localStorage.removeItem('rc_save_v5')); await p.evaluate(() => window.__cap.fire('pause'));
      ok(!!(await saved(p)), '13 Capacitor pause in the office: saved');
      await p.evaluate(() => localStorage.setItem('qa_off', String(6 * 3.6e6))); await p.evaluate(() => window.__cap.fire('resume')); await p.waitForTimeout(200);
      const st = (x) => Math.round(Object.values(x.stock).reduce((q, w) => q + w, 0) * 10) / 10;
      const t1 = st(await saved(p));
      ok(!!(await p.$('#adCard')) && t1 > 0, '13 Capacitor resume after 6 h: away card');
      await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.__cap.fire('resume'); }); await p.click('#adCardOk'); await p.waitForTimeout(200);
      await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.__cap.fire('resume'); }); await p.waitForTimeout(200);
      ok(st(await saved(p)) === t1 && !(await p.$('#adCard')), '13 visibilitychange and resume again: no second away pay');
      // a paused shift (the kit only calls hooks.pause while playing): the checkpoint is still stored
      await p.click('#bShift'); await p.waitForTimeout(600); await p.click('#bPause'); await p.waitForTimeout(200);
      await p.evaluate(() => localStorage.removeItem('rc_shift')); await p.evaluate(() => window.__cap.fire('pause'));
      ok(!!(await shiftCp(p)), '13 Capacitor pause with the pause menu open: shift checkpoint stored');
      await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(400);
      ok(/Shift over/.test(await p.textContent('#ovMain')), '13 shift ended, report');
      const ls0 = (await saved(p)).lastSeen; await p.evaluate(() => localStorage.setItem('qa_off', String(7 * 3.6e6))); await p.evaluate(() => window.__cap.fire('pause'));
      const ls1 = (await saved(p)).lastSeen; ok(ls1 > ls0 + 3.6e6, '13 Capacitor pause on the report: saved (lastSeen moved on)');
      await p.evaluate(() => window.__cap.fire('resume')); await p.waitForTimeout(200); ok(!(await p.$('#adCard')), '13 resume on the report: no away card there');
      await ctx.close(); }
    // a save restored from the cloud (what 10-cloud.js restore writes: the game's rc_ keys, page reloaded), Double Pay on this phone
    for (const [name, off, card] of [['old lastSeen (30 days)', -30 * 24, true], ['lastSeen 1 day ahead (other phone\'s clock)', 24, false], ['lastSeen junk', NaN, false]]) {
      const s = base(); s.lastSeen = Number.isNaN(off) ? 'x' : Date.now() + off * 3.6e6;
      const ctx = await context(s, { extra: { rc_pay2x: '1', rc_shift: JSON.stringify({ v: 1, day: 3, seed: 1, t: 0.5, D: { tonnes: 50 } }) } }); let p = await ctx.open(); await cont(p);
      const a = await saved(p), stock = Object.values(a.stock).reduce((q, w) => q + w, 0);
      ok(!!(await p.$('#adCard')) === card && Number.isFinite(stock) && stock <= 14 / 8 * 140 * 0.2 + 1 && !(await shiftCp(p)), `13 restored, ${name}: away pay ${card ? 'capped (' + Math.round(stock) + ' t)' : 'none'}, foreign checkpoint gone`);
      ok(await p.evaluate(() => window.rcPayMul() === 2 && (!window.Studio || !Studio.store || Studio.store.get('kit.noads', '') === '1')), `13 restored, ${name}: Double Pay on, no full-screen ads`);
      if (await p.$('#adCardOk')) await p.click('#adCardOk');
      const m0 = a.money; await playSome(p, 1); await endNow(p);
      const b2 = await saved(p);
      ok(b2.day === 21 && !nanFree(b2).length && /Shift over/.test(await p.textContent('#ovMain')) && Number.isFinite(b2.lastSeen) && Math.abs(b2.lastSeen - Date.now()) < (off > 0 ? 25 : 1) * 3.6e6, `13 restored, ${name}: a shift plays and settles (money ${Math.round(m0)} -> ${Math.round(b2.money)}), lastSeen sane`);
      await ctx.close();
    }
  }

  ok(!errs.length, 'no page errors ' + errs.slice(0, 5).join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'all ok');
  process.exit(fails ? 1 : 0);
})();
