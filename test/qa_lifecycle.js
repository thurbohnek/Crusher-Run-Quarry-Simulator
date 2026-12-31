// Android lifecycle: the hardware Back button on every screen, the app going to the background and coming back,
// sound, the shift clock, production while away, live-update reloads, and window resize / rotation.
// Run: node build.js && node test/qa_lifecycle.js
// Back is pressed the way the studio kit does it (studio-kit/runtime/70-app.js): introBack() || hook('back'); when that
// is false the app would be minimised. Background = document.hidden + visibilitychange (+ pagehide), as the web view does.
const { chromium } = require('playwright');
const { openTab } = require('./nav');
const path = require('path'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
// served from a fake http origin (as features_ui.js): over file:// Chromium sometimes lost localStorage on a reload
const HTML = fs.readFileSync(path.resolve(__dirname, '..', 'rock-crusher.html'), 'utf8'), URL = 'http://test.local/?nointro';
const SHOTS = '/tmp/claude-0/s/501786425057/scratchpad/cr/platform'; try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) {}
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };

function baseSave(f) {
  const s = Career.newGame('Granite & Co'); s.seed = 7; s.day = 30; s.tier = 1; s.prodAvg = 400; s.stats.days = 29;
  s.hist = [{ day: 29, t: 400, net: 4000, money: 300000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0];
  s.money = 300000; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now();
  if (f) f(s); return s;
}

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  async function open(save, vp = { width: 360, height: 800 }) {
    const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript((sv) => {
      try { localStorage.setItem('rc_kit.dev', '1'); if (sv && !sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {}
      window.RC_NOTOUR = 1;
      // count the long-lived sound sources (oscillators and looping buffers) playing in each AudioContext
      const P = (window.BaseAudioContext || window.AudioContext).prototype;
      for (const m of ['createOscillator', 'createBufferSource']) {
        const o = P[m]; P[m] = function () { const n = o.call(this), st = n.start.bind(n), c = this;
          n.start = (...a) => { if (m === 'createOscillator' || n.loop) { c.__loops = (c.__loops || 0) + 1; n.addEventListener('ended', () => { c.__loops--; }); } return st(...a); }; return n; };
      }
    }, save ? JSON.stringify(save) : null);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) p.errs.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route(/^http:\/\/test\.local\//, r => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto(URL); await p.waitForTimeout(700);
    return p;
  }
  const back = (p) => p.evaluate(() => !!(Studio.introBack && Studio.introBack()) || !!Studio.hook('back'));
  const backW = async (p) => { const r = await back(p); await p.waitForTimeout(300); return r; };   // past the double-press guard
  const hide = (p, h) => p.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange')); if (h) window.dispatchEvent(new Event('pagehide')); else window.dispatchEvent(new Event('pageshow'));
  }, h);
  // a root screen: the first back press is used ("Press back again to leave" toast), a second one within 2 s lets the
  // app go to the background (false); after a pause of more than 2 s it asks again
  const toastTxt = (p) => p.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
  const leave = async (p, label) => {
    const r1 = await backW(p), t1 = await toastTxt(p), r2 = await backW(p);
    ok(r1 === true && t1 === 'Press back again to leave' && r2 === false, `${label}: 1st back shows "Press back again to leave" (${r1}, "${t1}"), 2nd back minimises (${r2})`);
  };
  const h2 = (p) => p.evaluate(() => { const e = document.querySelector('#ovMain h2'); return document.getElementById('ovMain').classList.contains('hidden') ? '(hidden)' : e ? e.textContent : ''; });
  const has = (p, id) => p.evaluate((id) => !!document.getElementById(id), id);
  const tabOn = (p) => p.evaluate(() => { const e = document.querySelector('.tabs .on'); return e ? e.dataset.t : null; });
  const playing = (p) => p.evaluate(() => Studio.hook('isPlaying'));
  const clock = (p) => p.textContent('#hClock');

  // ---------- 1. Back on every menu screen ----------
  {
    const p = await open(baseSave());
    await leave(p, 'title'); ok(await has(p, 'bCont'), 'title: the title stays');
    { const r1 = await backW(p); await p.waitForTimeout(2300); const r2 = await backW(p), t = await toastTxt(p);
      ok(r1 === true && r2 === true && t === 'Press back again to leave', 'title: a 2nd press after more than 2 s asks again (does not minimise)'); await p.waitForTimeout(2300); }
    { const r1 = await backW(p); await p.click('#bSet'); const r2 = await backW(p), r3 = await backW(p);
      ok(r1 === true && r2 === true && r3 === true && await has(p, 'bCont'), 'title: back, then Settings, back twice: back to the title, never minimised'); await p.waitForTimeout(2300); }
    await p.click('#bBook'); ok(await backW(p) === true && await has(p, 'bCont'), 'title > handbook: back returns to the title');
    await p.click('#bSet'); ok(await backW(p) === true && await has(p, 'bCont'), 'title > settings: back returns to the title');
    await p.click('#bNew'); ok(await backW(p) === true && await has(p, 'bCont'), 'title > new company: back returns to the title');
    await p.click('#bCont'); await p.waitForTimeout(300);
    for (const t of ['orders', 'workshop', 'equipment', 'bank', 'hb', 'set']) {
      await openTab(p, t); await p.waitForTimeout(80);
      ok(await backW(p) === true && await tabOn(p) === 'overview', `office ${t}: back goes to the overview tab`);
    }
    await leave(p, 'office overview'); ok(await tabOn(p) === 'overview', 'office overview: the office stays');
    await p.waitForTimeout(2300);
    await openTab(p, 'orders'); await p.waitForTimeout(80);
    const card = await p.$('[data-od]');
    if (card) { await card.click(); ok(await has(p, 'bOdBack'), 'order detail open'); ok(await backW(p) === true && !(await has(p, 'bOdBack')) && await tabOn(p) === 'orders', 'order detail: back returns to the order list'); }
    else ok(false, 'no order card to open');
    await openTab(p, 'overview');
    // a card (e.g. "While you were away") closes with back
    await hide(p, true); await p.evaluate(() => { const D0 = Date.now; Date.now = () => D0() + 5 * 3.6e6; }); await hide(p, false); await p.waitForTimeout(300);
    ok(await has(p, 'adCard'), 'away card shown');
    ok(await backW(p) === true && !(await has(p, 'adCard')) && await tabOn(p) === 'overview', 'away card: back closes the card only');
    // the guided tour: back skips it
    await p.reload(); await p.waitForTimeout(400);   // to the title first: leaving the office stores the company over any edit
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('rc_save_v5')); s.tut = { again: 1 }; localStorage.setItem('rc_save_v5', JSON.stringify(s)); });
    await p.reload(); await p.evaluate(() => { window.RC_NOTOUR = 0; }); await p.waitForTimeout(600); await p.click('#bCont'); await p.waitForTimeout(700);
    const coachOn = await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden'));
    if (coachOn) ok(await backW(p) === true && await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')) && await tabOn(p) === 'overview', 'guided tour: back skips it, the office stays');
    else console.log('skip guided tour (not shown with RC_NOTOUR in dev mode)');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 2. Back during a shift, pause menu, sub-screens, overtime, report ----------
  {
    const p = await open(baseSave());
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('#bShift'); await p.waitForTimeout(700);
    ok(await playing(p), 'shift running');
    ok(await backW(p) === true && await h2(p) === 'Pause' && !(await playing(p)), 'shift: back pauses');
    ok(await backW(p) === true && await h2(p) === '(hidden)' && await playing(p), 'pause menu: back continues');
    await backW(p); await p.click('#bHB');
    ok(await backW(p) === true && await h2(p) === 'Pause', 'pause > handbook: back returns to the pause menu (was: app minimised)');
    await p.click('#bSetP');
    ok(await backW(p) === true && await h2(p) === 'Pause', 'pause > settings: back returns to the pause menu (was: app minimised)');
    // rapid presses: a double press counts once, many presses never leave the shift
    await backW(p);   // continue
    const r1 = await back(p), r2 = await back(p);
    ok(r1 && r2 && await h2(p) === 'Pause', 'double press on a running shift: paused once, not paused-and-continued');
    let allTrue = true;
    for (let i = 0; i < 25; i++) { if (await back(p) !== true) allTrue = false; await p.waitForTimeout(i % 3 === 0 ? 260 : 40); }
    ok(allTrue && await p.evaluate(() => Studio.hook('canReload') === false) && ['Pause', '(hidden)'].includes(await h2(p)), '25 quick back presses: all handled, still in the shift (pause menu or running)');
    if (await h2(p) === 'Pause') await backW(p);
    // overtime question: back must not minimise or skip the question
    await p.evaluate(() => { const s = window.__rcSim(); s.m.state = 'trip'; s.m.timer = 1e9; });   // the plant "waits for a repair": the clock runs 14× ahead
    for (let i = 0; i < 60 && !(await has(p, 'bOtNo')); i++) await p.waitForTimeout(500);
    ok(await has(p, 'bOtNo'), 'overtime question reached (' + await clock(p) + ')');
    ok(await backW(p) === true && await has(p, 'bOtNo') && !(await playing(p)), 'overtime question: back is consumed, the question stays');
    await hide(p, true); await p.waitForTimeout(200); await hide(p, false); await p.waitForTimeout(200);
    ok(await has(p, 'bOtNo'), 'overtime question survives background/foreground');
    await p.click('#bOtNo'); await p.waitForTimeout(500);
    ok(/Shift over/.test(await h2(p)), 'report shown');
    ok(await p.evaluate(() => Studio.hook('canReload') === false), 'report: no live-update reload');
    ok(await backW(p) === true && await tabOn(p) === 'overview' && await toastTxt(p) !== 'Press back again to leave', 'report: back goes on to the office (was: app minimised), no "press again" toast');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 3. Background / foreground during a shift: pause, clock, money, sound, checkpoint ----------
  {
    const p = await open(baseSave());
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('#bShift'); await p.waitForTimeout(400);
    await p.click('#tAuto').catch(() => {});
    await p.waitForTimeout(2500);
    const snd0 = await p.evaluate(() => Sound.state);
    ok(snd0 === 'running', 'sound running in the shift: ' + snd0);
    const money0 = await p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5')).money);
    await hide(p, true); await p.waitForTimeout(300);
    const c0 = await clock(p), t0 = await p.evaluate(() => window.__rcSim().D.tonnes);
    ok(await h2(p) === 'Pause' && !(await playing(p)), 'hidden mid-shift: pause menu, not playing');
    ok(await p.evaluate(() => !!localStorage.getItem('rc_shift')), 'hidden mid-shift: checkpoint stored');
    ok(['suspended', 'closed'].includes(await p.evaluate(() => Sound.state)), 'hidden: AudioContext suspended (' + await p.evaluate(() => Sound.state) + ')');
    // three hours "in the background" (headless keeps running frames; the game must not simulate while paused)
    await p.evaluate(() => { const D0 = Date.now, off = 3 * 3.6e6; Date.now = () => D0() + off; });
    await p.waitForTimeout(1500);
    await hide(p, false); await p.waitForTimeout(500);
    ok(await clock(p) === c0 && await p.evaluate(() => window.__rcSim().D.tonnes) === t0, `back after 3 h: clock (${c0}) and tonnes frozen while paused`);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rc_save_v5')).money) === money0, 'back after 3 h: no money from the time away');
    ok(await h2(p) === 'Pause', 'back: pause menu still up (one pause menu, waits for the player)');
    ok(await p.evaluate(() => Sound.state) === 'running', 'visible again: AudioContext running (' + await p.evaluate(() => Sound.state) + ')');
    // hide/show again while paused: no second resume, still paused
    await hide(p, true); await hide(p, false); await hide(p, true); await hide(p, false); await p.waitForTimeout(300);
    ok(await h2(p) === 'Pause' && !(await playing(p)), 'repeated hide/show while paused: stays paused');
    await p.click('#bRes'); await p.waitForTimeout(1500);
    ok(await playing(p) && await clock(p) !== c0, 'continue: the clock runs again (' + await clock(p) + ')');
    // kit "pause" (Capacitor App pause / an ad): pauses and stores a checkpoint
    await p.evaluate(() => localStorage.removeItem('rc_shift'));
    await p.evaluate(() => Studio.hook('pause'));
    ok(await h2(p) === 'Pause' && await p.evaluate(() => !!localStorage.getItem('rc_shift')), 'kit pause hook: pause menu and checkpoint');
    // the sound engine does not pile up loops over many pause/continue and hide/show cycles
    await p.click('#bRes'); await p.waitForTimeout(1500);
    const loops0 = await p.evaluate(() => Sound.ctx.__loops);
    for (let i = 0; i < 12; i++) {
      await hide(p, true); await p.waitForTimeout(60); await hide(p, false); await p.waitForTimeout(1300);   // paused > 1 s: the machine loops stop
      await p.click('#bRes'); await p.waitForTimeout(500);
    }
    await p.waitForTimeout(1200);
    const loops1 = await p.evaluate(() => Sound.ctx.__loops);
    ok(loops1 <= loops0 + 2, `sound loops after 12 hide/show + continue cycles: ${loops0} -> ${loops1}`);
    // audioReset (after a full-screen ad) in the middle of a shift: no errors, sound comes back
    await p.evaluate(() => Studio.hook('audioReset')); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => Sound.ready && Sound.state === 'running'), 'audioReset mid-shift: new sound engine running');
    const loops2 = await p.evaluate(() => Sound.ctx.__loops);
    ok(loops2 <= loops0 + 2, `sound loops after audioReset: ${loops2}`);
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 4. Office: production while away, no double count with a reload, report left in the background ----------
  {
    const p = await open(baseSave());
    await p.click('#bCont'); await p.waitForTimeout(300);
    const stock = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('rc_save_v5')).stock).reduce((a, b) => a + b, 0));
    const s0 = await stock();
    await hide(p, true);
    await p.evaluate(() => { const D0 = Date.now; window.__off = 6 * 3.6e6; Date.now = () => D0() + window.__off; });
    await hide(p, false); await p.waitForTimeout(300);
    const s1 = await stock();
    ok(await has(p, 'adCard') && s1 > s0, `6 h in the background in the office: away card, stock ${Math.round(s0)} -> ${Math.round(s1)} t`);
    await p.click('#adCardOk');
    await hide(p, true); await hide(p, false); await p.waitForTimeout(200);
    ok(!(await has(p, 'adCard')) && await stock() === s1, 'quick hide/show right after: nothing more');
    await p.reload(); await p.waitForTimeout(600); await p.click('#bCont'); await p.waitForTimeout(300);
    ok(!(await has(p, 'adCard')) && await stock() === s1, 'reload (live update) and Continue: not counted twice');
    // a report left in the background for 5 h: the away production comes when the player goes on to the office
    await p.click('#bShift'); await p.waitForTimeout(500); await backW(p); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500);
    ok(/Shift over/.test(await h2(p)), 'shift ended early: report');
    const s2 = await stock();
    await hide(p, true);
    await p.evaluate(() => { const D0 = Date.now; Date.now = () => D0() + 11 * 3.6e6; });   // the reload above dropped the 6 h offset that the save remembers: go 5 h past it (a clock turned back pays nothing)
    await hide(p, false); await p.waitForTimeout(200);
    await p.click('#bOff'); await p.waitForTimeout(300);
    ok(await has(p, 'adCard') && await stock() > s2, `report left 5 h in the background, then To the office: away card (stock ${Math.round(s2)} -> ${Math.round(await stock())} t; was: lost)`);
    ok(await p.evaluate(() => Studio.hook('canReload') === true), 'office: live update may reload');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 5. Bankrupt screen, finale ----------
  {
    const p = await open(baseSave((s) => { s.money = -260000; s.over = true; s.neg = 5; }));
    await p.click('#bResc'); await p.waitForTimeout(200);
    ok(await backW(p) === true && await has(p, 'bResc'), 'rescue offer opened from the title: back returns to the title');
    await p.click('#bResc'); await p.click('#bNew2'); await p.waitForTimeout(100);
    ok(await backW(p) === true && await has(p, 'bResc'), 'rescue > new company: back returns to the title');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  {
    // the last lot of the grand project is in stock: ending a shift completes it and the finale follows the report
    const p = await open(baseSave((s) => { s.tier = 3; s.grand = { state: 'active', lots: 1, done: 0, start: 20 }; s.stock = { k0250: 500 }; s.contracts = [{ id: 99, grand: true, cust: 'Motorway consortium', job: 'last lot', key: 'k0250', t: 50, made: 0, price: 120, due: 40 }]; }));
    await p.click('#bCont'); await p.waitForTimeout(300); if (await has(p, 'adCardOk')) await p.click('#adCardOk');
    await p.click('#bShift'); await p.waitForTimeout(400); await backW(p); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500);
    await p.click('#bOff'); await p.waitForTimeout(500);
    const inFin = await p.evaluate(() => !!document.getElementById('finSkip'));
    ok(inFin, 'finale started');
    if (inFin) {
      ok(await p.evaluate(() => Studio.hook('canReload') === false), 'finale: no live-update reload');
      await hide(p, true); await p.waitForTimeout(200); await hide(p, false);
      ok(await backW(p) === true, 'finale: back skips ahead (captions -> credits)');
      ok(await backW(p) === true, 'finale: back skips ahead (credits -> rank)');
      await p.waitForTimeout(600);
      ok(await p.evaluate(() => !document.getElementById('finEnd').classList.contains('hidden')), 'finale: rank screen');
      await leave(p, 'finale rank screen');
      await p.screenshot({ path: SHOTS + '/back_finale_rank.png' }).catch(() => {});
      await p.click('#bFinNew'); await p.waitForTimeout(100);
      ok(await backW(p) === true && await has(p, 'bCont'), 'finale > new company: back returns to the title');
    }
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 5b. Root screens: bankrupt screen from a report, "Shift interrupted" ----------
  {
    const p = await open(baseSave((s) => { s.money = -900000; s.neg = 4; }));
    await p.click('#bCont'); await p.waitForTimeout(300); if (await has(p, 'adCardOk')) await p.click('#adCardOk');
    await p.click('#bShift'); await p.waitForTimeout(400); await backW(p); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500);
    await p.click('#bOff'); await p.waitForTimeout(300);
    ok(await h2(p) === 'Bankrupt', 'bankrupt screen reached from the report');
    await leave(p, 'bankrupt screen'); ok(await h2(p) === 'Bankrupt', 'bankrupt screen stays');
    await p.screenshot({ path: SHOTS + '/back_bankrupt.png' }).catch(() => {});
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await open(baseSave());
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('#bShift'); await p.waitForTimeout(1500);
    await hide(p, true); await p.waitForTimeout(200);
    await p.reload(); await p.waitForTimeout(700); await p.click('#bCont'); await p.waitForTimeout(400);
    ok(await h2(p) === 'Shift interrupted', '"Shift interrupted" reached (' + await h2(p) + ')');
    await leave(p, '"Shift interrupted"'); ok(await has(p, 'bLeftEnd'), '"Shift interrupted" stays');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 5c. Browser back (web/PWA) in a shift = the phone's back; keyboard shortcuts only on the running plant ----------
  {
    const p = await open(baseSave());
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('#bShift'); await p.waitForTimeout(700);
    await p.evaluate(() => history.back()); await p.waitForTimeout(400);
    ok(await h2(p) === 'Pause' && !(await playing(p)), 'browser back in a shift: pause menu');
    await p.click('#bHB'); await p.waitForTimeout(100);
    await p.evaluate(() => history.back()); await p.waitForTimeout(400);
    ok(await h2(p) === 'Pause', 'browser back in pause > handbook: back to the pause menu');
    await p.evaluate(() => history.back()); await p.waitForTimeout(400);
    ok(await h2(p) === '(hidden)' && await playing(p) && /^http:\/\/test\.local\//.test(p.url()), 'browser back in the pause menu: continue, still on the game page');
    // keys while the pause menu is up
    await p.evaluate(() => { window.__feeds = 0; document.getElementById('tFeed').addEventListener('click', () => window.__feeds++, true); });
    const st = () => p.evaluate(() => ({ m: window.__rcSim().m.state, tool: ['tHammer', 'tPry', 'tLift'].filter(id => document.getElementById(id).classList.contains('on')).join(), feeds: window.__feeds, auto: document.getElementById('tAuto').classList.contains('on') }));
    await p.keyboard.press('p'); await p.waitForTimeout(100);
    ok(await h2(p) === 'Pause', 'key P: pause menu');
    const s0 = await st();
    for (const k of [' ', 's', '1', '2', '3', 'a']) await p.keyboard.press(k === ' ' ? 'Space' : k);
    await p.waitForTimeout(100);
    ok(JSON.stringify(await st()) === JSON.stringify(s0) && await h2(p) === 'Pause', 'pause menu: Space, S, 1/2/3, A do nothing ' + JSON.stringify(s0) + ' -> ' + JSON.stringify(await st()));
    await p.click('#bHB'); for (const k of ['Space', 's', '2']) await p.keyboard.press(k); await p.waitForTimeout(100);
    ok(JSON.stringify(await st()) === JSON.stringify(s0), 'pause > handbook: keys do nothing');
    await p.click('#bBk').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    ok(await h2(p) === '(hidden)' && await playing(p), 'Escape in the pause menu: continue');
    await p.keyboard.press('2'); await p.waitForTimeout(50);
    ok((await st()).tool === 'tPry', 'running shift: key 2 picks the pry bar');
    await p.keyboard.press('2');
    // overtime question
    await p.evaluate(() => { const s = window.__rcSim(); s.m.state = 'trip'; s.m.timer = 1e9; });
    for (let i = 0; i < 60 && !(await has(p, 'bOtNo')); i++) await p.waitForTimeout(500);
    const s1 = await st();
    for (const k of ['Space', 's', '1', 'a', 'p', 'Escape']) await p.keyboard.press(k);
    await p.waitForTimeout(100);
    ok(await has(p, 'bOtNo') && JSON.stringify(await st()) === JSON.stringify(s1), 'overtime question: keys do nothing, the question stays');
    await p.click('#bOtNo'); await p.waitForTimeout(400);
    // the report: keys do nothing (mode report)
    await p.keyboard.press('Space'); await p.keyboard.press('s');
    ok(/Shift over/.test(await h2(p)), 'report: keys do nothing');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 5d. Toasts never take a tap (shift, report) and are drawn above the screens ----------
  {
    const p = await open(baseSave());
    await p.click('#bCont'); await p.waitForTimeout(300); await p.click('#bShift'); await p.waitForTimeout(700);
    await p.keyboard.press('s'); await p.waitForTimeout(400);   // "Crusher stopped and locked out …"
    const T = await p.evaluate(() => { const t = document.getElementById('toast'), r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, under = document.elementFromPoint(x, y);
      return { on: t.classList.contains('show'), pe: getComputedStyle(t).pointerEvents, under: under && (under.id || under.tagName), x, y }; });
    ok(T.on && T.pe === 'none' && T.under !== 'toast', 'shift: a toast lets taps through to what is under it (' + JSON.stringify(T) + ')');
    await p.touchscreen.tap(T.x, T.y); await p.waitForTimeout(300);
    { const t = await toastTxt(p); ok(!/Crusher stopped/.test(t), 'shift: a tap on the toast still dismisses it (' + t + ')'); }
    // the report: a toast over the buttons does not block them
    await backW(p); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(500);
    await p.evaluate(() => { const ov = document.getElementById('ovMain'); ov.scrollTop = ov.scrollHeight; });
    const B = await p.evaluate(() => { const r = document.getElementById('bOff').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.evaluate(() => { const t = document.getElementById('toast'); t.textContent = 'A long message that sits over the buttons of the report for a while'; t.className = 'toast show'; });
    await p.evaluate(([x, y]) => { const t = document.getElementById('toast'); t.style.bottom = 'auto'; t.style.top = (y - 20) + 'px'; }, [B.x, B.y]);
    const z = await p.evaluate(() => +getComputedStyle(document.getElementById('toast')).zIndex > +getComputedStyle(document.getElementById('ovMain')).zIndex);
    ok(z, 'report: the toast is drawn above the report (readable)');
    await p.touchscreen.tap(B.x, B.y); await p.waitForTimeout(400);
    ok(await tabOn(p) === 'overview', 'report: "To the office" under a toast still works');
    await p.evaluate(() => { const t = document.getElementById('toast'); t.style.top = ''; t.style.bottom = ''; });
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- 6. Resize / rotation in each mode ----------
  {
    const p = await open(baseSave());
    const fits = (label) => p.evaluate(() => { const r = document.getElementById('wrap').getBoundingClientRect(); return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; }).then(r => ok(r.w <= r.vw + 1 && r.h <= r.vh + 1 && r.w > 100, `${label}: board fits ${Math.round(r.w)}×${Math.round(r.h)} in ${r.vw}×${r.vh}`));
    const sizes = [[1280, 800], [800, 1280], [320, 568], [360, 800]];
    for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); await fits('title ' + w + '×' + h); }
    await p.click('#bCont'); await p.waitForTimeout(300);
    for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); await fits('office ' + w + '×' + h); }
    await p.click('#bShift'); await p.waitForTimeout(500);
    for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250); await fits('shift ' + w + '×' + h); }
    ok(await playing(p), 'rotation does not pause or break the running shift');
    await backW(p);
    for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); await fits('pause ' + w + '×' + h); }
    ok(await h2(p) === 'Pause', 'pause menu survives rotation');
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  await b.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
