'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   game.js — screens, operator controls, the shift loop.
   ============================================================ */
(() => {
  const $ = (id) => document.getElementById(id);
  const wrap = $('wrap'), cv = $('cv');
  const W = 720, STEP = 1 / 120; let H = 1280;   // H: the board's height in units, set by resize (tall phones: up to 1656)
  let save = Career.load();
  const studioEv = (k, d) => { try { if (window.Studio && Studio.stats) Studio.stats.event(k, d); } catch (e) {} };
  const GV = '2027-01-02k';   // which build is running: sent with the stats, and shown in the pause menu of the beta. Up by a letter with every push
  const PAY_PID = 'crusher_pay2x';
  const ownPay = () => { try { return localStorage.getItem('rc_pay2x') === '1'; } catch (e) { return false; } };
  // Head Start (docs/HEAD-START.md): machines and Double Pay in one. Two products, since a store cannot take off what was paid before: HSU is for those who have Double Pay
  const HS_PID = 'crusher_headstart', HSU_PID = 'crusher_headstart_up', HS_KEY = 'rc_headstart';
  const ownHs = () => { try { return localStorage.getItem(HS_KEY) === '1'; } catch (e) { return false; } };
  // what can be sold to him now, or null: not in the first three shifts, not when he has a PE-900, and never without a price from the store
  const hsOffer = () => { const k = kitIap(); if (!k || ownHs() || !save || save.over || save.hs || !(save.stats.days >= 3) || !Career.headLacks(save).includes('T2')) return null; const id = ownPay() ? HSU_PID : HS_PID, price = k.iap.price(id); return price ? { id, price } : null; };
  let hsNow = false, hsSeen = false;   // hsNow: bought just now, and the machines are brought in as soon as he is in the office
  function hsUse() {
    hsNow = false; if (!save || !ownHs() || Career.headStart(save) !== 'ok') return false; Career.store(save); studioEv('hs-use', { day: save.day }); Sound.ui('cash');
    adCard('Head Start', '', 'The PE-900, the screening plant and the 25 t dump truck are yours. You start the next shift with the PE-900.', true); return true;
  }
  const hsText = () => ownPay() ? 'The PE-900, the screening plant and the 25 t dump truck, at once.' : 'The PE-900, the screening plant and the 25 t dump truck, at once. Every shift pays twice, for good, and no more full-screen ads.';
  function hsCard() {
    if (ownHs()) return save.hs === undefined && Career.headLacks(save).length ? '<div class="card hs"><div class="t">Head Start: yours</div><div class="d">The PE-900, the screening plant and the 25 t dump truck are waiting for this company.</div><div class="row"><button class="btn sm pri" id="bHsUse">Bring in the machines</button></div></div>' : '';
    const o = hsOffer(); if (!o) return ''; if (!hsSeen) { hsSeen = true; studioEv('hs-card', { id: o.id, day: save.day }); }
    return `<div class="card hs"><div class="t">Head Start</div><div class="d">${hsText()}</div><div class="d">Bought once. You can also earn every machine by playing.</div><div class="row"><button class="btn sm pri" id="bHsBuy">Get Head Start · ${o.price}</button></div></div>`;
  }
  globalThis.rcPayMul = () => ownPay() ? 2 : 1;   // read by Career.endDay
  const kitAds = () => (window.Studio && Studio.ads && Studio.ads.ready && Studio.ads.ready()) ? Studio : null;
  const kitIap = () => (window.Studio && Studio.iap && Studio.iap.ready && Studio.iap.ready()) ? Studio : null;
  let sim = null, weather = { kind: 'sun', wet: 0, wind: 0.3, temp: 12 }, mode = 'title';
  let lastLoadT = 0, sndWarn = false, shiftT = 0, otAsked = false, otOn = false, paused = false, autoFeed = false, tool = null, shake = 0, panP = null, simTime = 0;
  let st = null;   // the machine the player runs instead of the jaw (stations.js): { id, def, sim, C, … }, or null at the jaw
  let sl = null, br = null, hudT = 0, cssCache = null, cssT = 0, toastT = 0, lastReport = null;
  let tab = 'overview';

  I18N.start();   // the language (src/i18n.js): every text below is English and is translated as it reaches the page
  Render.init(cv);
  // The keyboard for a name field makes the web view shorter; the board must not shrink and jump under the finger
  // while you type (Ørjan 20.12.2026). It keeps its size until the field is left.
  let stillT = 0, stillK = '';   // the paused picture: when it was first drawn, and of what view
  let lastVW = 0, lastVH = 0;
  const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  function resize() {
    const vw = document.documentElement.clientWidth, vh = document.body.clientHeight || innerHeight;
    // ... and does not move either: it is centred in the page, so it stays at the old centre (not the new, higher one)
    if (typing() && vw === lastVW && vh < lastVH) { wrap.style.top = (lastVH / 2) + 'px'; document.documentElement.scrollTop = document.body.scrollTop = 0; return; }
    wrap.style.top = '';
    lastVW = vw; lastVH = vh;
    // the board fills a tall phone (up to 2.3 : 1); a tablet or a computer keeps 9:16
    const w = Math.min(vw, vh * 9 / 16), h = clamp(vh, w * 16 / 9, w * 2.3);
    H = Math.round(W * h / Math.max(1, w));
    // Android web views may report no inset although the camera hole reaches into the picture: keep the HUD under it
    const native = !!(window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === 'android');
    wrap.style.setProperty('--sat0', native && vh / vw > 1.9 ? Math.max(0, 34 - (vh - h) / 2) + 'px' : '0px');
    wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; wrap.style.setProperty('--u', (w / W) + 'px');
    // the board's distance from the top/bottom of the screen: the HUD and tool bar only move in by the part of a
    // notch / status bar / gesture bar (safe-area inset) that reaches into the board (none on a tall phone)
    wrap.style.setProperty('--bt', Math.max(0, (vh - h) / 2) + 'px');
    wrap.classList.toggle('narrow', w < 600);   // phone-sized board: tool sub-labels in small letters, may wrap
    // a big tablet starts at ~2 Mpx (1080×1920) instead of 3.7 (its canvases took ~110 MB); it steps up if it is fast
    if (!qInit && w > 0) { qInit = true; qStart(clamp(Math.floor(Math.sqrt(2.1e6 / (w * h)) * 4) / 4, 1, 2)); }
    Render.resize(w, h, Math.min(qRatio, qMax(), window.devicePixelRatio || 1));
    insets(); stillT = 0; if (st) staSize();
  }
  // the safe area as it reaches into the board (--sat/--sab, measured on a hidden box): the picture and the gauges move with it
  function insets() {
    const e = $('safeP'), u = wrap.clientWidth / W; if (!e || !(u > 0)) return;
    const d = Render.setInsets(e.offsetHeight / u, e.offsetWidth / u);
    wrap.style.setProperty('--xh', (H - 1280) / 2 + d);
  }
  if (window.ResizeObserver) new ResizeObserver(insets).observe($('safeP'));   // some phones report it a moment after the start
  // adaptive resolution: if the phone cannot keep up, draw fewer pixels (the canvas is scaled up)
  // Battery saver (Settings, kept on this device): 30 pictures a second and fewer pixels
  let saver = false; try { saver = localStorage.getItem('rc_saver') === '1'; } catch (e) {}
  const qMax = () => saver ? 1.25 : 2;
  // (25.12.2026) Every change of the resolution paints all layers again, which is a hitch in itself. So:
  // - at most two changes a shift. Down when the pictures come too slowly for four seconds, in one bigger step when it is far off;
  //   up while nothing is drawn (office, report, pause), and in a shift only when the picture is really soft and the phone has
  //   had room to spare for a long time.
  // - what the phone can do is measured, not assumed: qBase is the time between frames while nothing is drawn (office, pause).
  //   A phone in power saving gives 30 or 48 frames a second whatever we draw, and fewer pixels would only blur it. Before a step
  //   down in a shift the drawing is held for a few frames to see whether the phone itself is that slow (qHold).
  // - the last good level and the levels that failed are kept on this phone, for each look (rc_q, not in the cloud backup).
  let qRatio = 2, qInit = false, qLook = '', qMem = {}, qBase = 16.7, qIdle = [], qHold = 0, qHeld = [];
  let qAcc = 0, qN = 0, qWork = 0, qT = 0, qWait = 0, qSlow = 0, qRoom = 0, qSteps = 0, qLate = 0, qRest = true, qDrawn = 0;
  const Q_DAY = 864e5, Q_VER = 3; let qMs = [];   // Q_VER: up by one when the drawing has become cheaper, so that a phone is not kept soft by what an older version cost (27.12.2026: the freeze in the Android app)
  try { qMem = JSON.parse(localStorage.getItem('rc_q')) || {}; } catch (e) {} if (!qMem || typeof qMem !== 'object' || qMem.v !== Q_VER) qMem = { v: Q_VER };
  try { if (window.Studio && Studio.cloud && Studio.cloud.skip) Studio.cloud.skip.push('q'); } catch (e) {}
  const qStore = () => { try { localStorage.setItem('rc_q', JSON.stringify(qMem)); } catch (e) {} };
  const qOf = () => { const k = Look.on ? 'new' : 'classic', m = qMem[k]; return m && typeof m === 'object' ? m : (qMem[k] = {}); };
  // the highest level to try now: under one that failed, for an hour the first time, then a day, then three
  const qTop = () => { const m = qOf(), top = Math.min(qMax(), window.devicePixelRatio || 1); return m.bad && Date.now() < m.until && Date.now() > m.until - 8 * Q_DAY ? Math.min(top, Math.max(0.75, m.bad - 0.25)) : top; };
  function qStart(def) { qLook = Look.tag; const g = qOf().good; qRatio = Math.max(0.75, Math.min(g >= 0.75 && g <= 2 ? g : def, qTop())); qReset(); }
  // how it runs on his phone, sent with feedback and the play stats he has said yes to: a player wrote that all went at half speed, and nothing told why (1.1.2027)
  // fps and ms: pictures a second and our own work for each, the last two seconds of a shift. tempo: how much of the time the clock should have gone it went, 1 = all of it
  const fpsNow = { ms: 0, wk: 0, want: 0, got: 0 };
  function fpsInfo() { const f = fpsNow; return f.ms > 0 ? { fps: Math.round(1000 / f.ms), ms: +f.wk.toFixed(1), tempo: f.want > 1 ? +(f.got / f.want).toFixed(2) : 1, px: qRatio, hz: Math.round(1000 / qBase), spd: save && save.speed === 2 ? 2 : 1, ...(saver ? { saver: 1 } : {}) } : {}; }
  function qReset() { qMs = []; qLate = 0; qAcc = qN = qT = qWork = qSlow = qRoom = 0; qWait = 1500; qHold = 0; }
  function qSet(v) { qRatio = v; qReset(); resize(); qFresh = true; }   // (a canvas that gets a new size is empty: it is painted at once, or one picture is blank)
  let qFresh = false;
  // a new shift: two changes again. The first seconds are not measured
  function qShift() { qSteps = 0; qReset(); }
  // nothing is drawn: learn the phone's own pace, and use the pause to go up a step
  function qualityRest(ms) {
    if (Look.tag !== qLook) { const r = qRatio; qStart(r); if (qRatio !== r) resize(); }
    if (ms > 4 && ms < 70) { qIdle.push(ms); if (qIdle.length >= 30) { qBase = qIdle.sort((a, b) => a - b)[7]; qIdle = []; } }
    if (qRest) return; qRest = true;
    if (qRoom >= 20000 && qRatio < qTop()) { const pre = mode !== 'shift'; qSet(Math.min(qTop(), qRatio + 0.5)); if (pre && save) Render.prewarm(save, Career.weather(save, save.day)); }
  }
  // ms: since the last picture, work: our own time in it
  function qualityTick(ms, work) {
    qRest = false; qIdle.length = 0; if (Render.probe && Render.probe.lock) return;   // (the measuring page on a phone holds the resolution: tools/perfpage.js)
    // a gap (tab hidden, resume) is not counted; a slow frame counts as 100 ms, so one hitch barely moves the average
    if (!(ms > 0) || ms > 1000) return;
    if (Look.tag !== qLook) { const r = qRatio; qStart(r); if (qRatio !== r) resize(); return; }
    if (qWait > 0) { qWait -= ms; return; }
    ms = Math.min(ms, 100); qMs.push(ms); qAcc += ms; qN++; qT += ms; qWork += work;
    if (qT < 2000) return;
    const wk = qWork / qN; qMs.sort((a, b) => a - b); const keep = Math.max(1, Math.ceil(qMs.length * 0.88)); let avg = 0; for (let i = 0; i < keep; i++) avg += qMs[i] / keep;   // without the slowest eighth: a few hitches (a load, a layer painted) say nothing about the size of the picture
    const goal = Math.max(16.7, qBase, saver ? 33.4 : 0), miss = qMs.filter(x => x > goal * 1.6 && x < goal * 4).length / qMs.length;   // miss: the share of pictures that came a frame or two late (a long stop is something else than too many pixels)
    fpsNow.ms = avg; fpsNow.wk = wk;
    qMs = []; qAcc = qN = qT = qWork = 0;
    if (avg < qBase * 0.9) qBase = avg;                                      // power saving is over
    const over = avg / goal;   // 60 pictures a second are enough, on any screen
    if (over > 1.26) {   // (when nearly all of it is our own work and not the graphics chip's, fewer pixels hardly help: not under 1.5)
      qRoom = 0;
      if (qRatio > (wk > avg * 0.75 && over < 1.8 ? 1.5 : 0.75) && qSteps < 2 && ++qSlow >= 2) { qSlow = 0; qHold = 7; qHeld = []; qDrawn = over; }
      return;
    }
    // steady small hitches: the average is fine, but every eighth picture or more is late for ten seconds and it is not our own work. One small step
    // down (2 → 1.75), which is hardly seen on a phone, and never under 1.5
    qSlow = 0; qLate = miss > 0.12 && wk < goal * 0.6 && !saver ? qLate + 1 : 0;
    if (qLate >= 5 && qRatio > 1.5 && qSteps < 2) { qLate = 0; qRoom = 0; qHold = 7; qHeld = []; qDrawn = over; return; }
    qRoom = over < 1.08 && miss < 0.06 && wk < goal * 0.6 ? qRoom + 2000 : 0;
    const m = qOf(); if (!saver && over < 1.15 && miss <= 0.12 && m.good !== qRatio) { m.good = qRatio; qStore(); }
    if (qRoom >= 45000 && qSteps < 2 && qRatio <= qTop() - 0.5) { qSteps++; qSet(qRatio + 0.5); }
  }
  // the drawing is held: are the frames of the phone itself this far apart? (the first two still carry the last pictures)
  function qualityHold(ms) {
    if (--qHold < 5) qHeld.push(ms); if (qHold) return;
    const own = qHeld.sort((a, b) => a - b)[2], goal = Math.max(16.7, qBase, saver ? 33.4 : 0);
    if (own > goal * 1.2 && own < 70) { qBase = own; qWait = 300; return; }   // power saving: the picture stays sharp
    const from = Math.min(qRatio, window.devicePixelRatio || 1), known = qOf().good < from ? qOf().good : 0;   // back to the level that worked, else down by how far off it is
    const to = Math.max(known, qDrawn > 1.8 ? 0.75 : Math.min(1, from), Math.min(from - 0.25, qDrawn > 1.8 ? from - 0.5 : 9));
    if (to >= from) { qWait = 300; return; }
    if (!saver) { const m = qOf(), again = m.bad && Date.now() < m.until + 7 * Q_DAY; m.n = again ? Math.min(3, (m.n || 1) + 1) : 1; m.bad = from; m.until = Date.now() + [1 / 24, 1, 3][m.n - 1] * Q_DAY; m.good = to; qStore(); }
    qSteps++; qSet(to);
  }
  addEventListener('resize', resize); resize();
  document.addEventListener('focusout', () => setTimeout(resize, 250));   // keyboard closed: the real size again
  // the game is a fixed board: no page zoom in the menus (pinch, double tap, ctrl + wheel)
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

  // ---------- helpers ----------
  // toasts queue up instead of overwriting each other; the same message is never shown twice in a row
  const tq = []; let tCur = null;
  // two choices of his own (Settings; Ørjan, 1.1.2027): no tips during the shift (warnings, orders and answers to his own taps still come), and the simulator
  // view: nothing over the picture but the crusher's controls and the pause button
  const own = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } }, setOwn = (k, on) => { try { localStorage.setItem(k, on ? '1' : '0'); } catch (e) {} };
  let tipsOff = own('rc_notips'), simView = own('rc_simview');
  function simUi(on) { const v = !!on && simView; wrap.classList.toggle('simv', v); Render.setPanel({ clean: v }); }
  function toast(msg, ms = 3200, kind = '', own = false) { if (mode === 'shift' && (simView || tipsOff && kind !== 'bad' && !own)) return;
    if ((tCur && tCur.msg === msg) || tq.some(t => t.msg === msg)) return;
    tq.push({ msg, ms, kind }); if (tq.length > 3) tq.shift();
    if (!tCur && !nCur) nextToast();
  }
  // A notice: something the player must not miss (an order is finished, no more orders). One at a time in the toasts' place;
  // the toasts wait behind it. It counts down only while the shift runs, so a pause or the overtime question keeps it.
  let nCur = null; const nq = [];
  function notice(n) { if (simView && mode === 'shift') return; nq.push(n); if (!nCur) nextNotice(); }
  function nextNotice() {
    const el = $('notice'); nCur = nq.shift() || null;
    if (!nCur) { el.classList.add('hidden'); clearTimeout(toastT); nextToast(); return; }
    if (tCur) { tq.unshift(tCur); tCur = null; } clearTimeout(toastT); $('toast').classList.remove('show');
    const n = nCur; n.left = n.ms;
    el.className = 'notice ' + (n.kind || '');
    el.innerHTML = `<b class="nt">${esc(n.title)}</b>${n.text.map(x => `<p>${esc(x)}</p>`).join('')}${n.btns ? `<div class="row">${n.btns.map((b, i) => `<button class="btn sm${b.pri ? ' pri' : ''}" data-n="${i}">${b.t}</button>`).join('')}</div>` : ''}`;
    el.onclick = (e) => { const b = e.target.closest('[data-n]'); if (n !== nCur || (n.btns && !b)) return; nextNotice(); if (n.tap) n.tap(); else if (b && n.btns[+b.dataset.n].fn) n.btns[+b.dataset.n].fn(); };
    if (n.snd) { Sound.ui(n.snd); buzz([40, 40, 80]); }
  }
  function noticeTick(dt) { if (nCur && (nCur.left -= dt) <= 0) nextNotice(); }
  function clearNotices() { nq.length = 0; nCur = null; $('notice').classList.add('hidden'); }
  // in the office above the choice of the day and Start shift, not on top of them (renderOffice calls it too: its foot has another height on every tab)
  function toastPlace() { const f = mode === 'office' && document.querySelector('#ovMain:not(.hidden) .foot'); $('toast').style.bottom = f ? f.offsetHeight + 8 + 'px' : ''; }
  function nextToast() {
    const el = $('toast'); if (nCur) { tCur = null; el.classList.remove('show'); return; }   // a notice is up: the toasts wait
    tCur = tq.shift() || null;
    if (!tCur) { el.classList.remove('show'); return; }
    el.textContent = tCur.msg; el.className = 'toast show ' + tCur.kind + (mode === 'shift' ? '' : ' pass');   // off the shift, taps go through a toast to the buttons under it
    toastPlace();
    clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('show'); setTimeout(nextToast, 220); }, Math.min(tCur.ms, tq.length ? (tCur.kind === 'bad' ? 4500 : 2600) : tCur.ms));
  }
  // a toast never takes a tap from what is under it (tools, the hopper, the report's buttons): it lets every tap through
  // (pointer-events:none) and a tap on it only dismisses it on the way
  addEventListener('pointerdown', (e) => { const el = $('toast'); if (!el.classList.contains('show')) return; const r = el.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { clearTimeout(toastT); el.classList.remove('show'); setTimeout(nextToast, 120); } }, true);
  // a toast that must show now (e.g. "Press back again to leave"): in front of the queue, the current one waits behind it
  function toastNow(msg, ms, kind = '') {
    if (tCur && tCur.msg === msg) return;
    const q = tq.filter(t => t.msg !== msg); tq.length = 0; tq.push({ msg, ms, kind }, ...(tCur ? [tCur] : []), ...q.slice(0, 2));
    clearTimeout(toastT); nextToast();
  }
  // what the crusher itself just did (tripped, clearing, ready): at once, in front of the tips, and in place of what it said before. In the
  // queue behind the tips "tripped" came many seconds late, and "slackening the shims" after the crusher stood ready again
  let stMsg = '';
  function toastState(msg, ms, kind) { for (let i = tq.length - 1; i >= 0; i--) if (tq[i].msg === stMsg) tq.splice(i, 1); if (tCur && tCur.msg === stMsg && msg !== stMsg) tCur = null; stMsg = msg; toastNow(msg, ms, kind); }
  const buzz = (pat) => { try { if (save && save.haptics !== false && navigator.vibrate) navigator.vibrate(pat); } catch (e) { /* ignore */ } };
  // saving: a write that fails (storage full, private mode) is told once per session; a save that could not be read
  // (Career.load: kept in a backup key) is told on the title, and a fallback to the daily backup with a toast
  let saveWarned = false;
  Career.onFail(() => { if (saveWarned) return; saveWarned = true; toast('Progress can\'t be saved on this device right now: the storage is full or blocked.', 6000, 'bad'); });
  let lostNote = Career.loadInfo.lost && !save ? (Career.loadInfo.kept ? 'Your saved company could not be read. A copy is kept on this device, so a new company won\'t delete it.' : 'Your saved company could not be read, and a new company replaces it.') : '';
  if (save && Career.loadInfo.prevDay) setTimeout(() => toast(`Your save could not be read, so the backup from day ${save.day} was loaded.`, 6000, 'bad'), 600);
  const hint = (key, msg, ms = 5200) => { if (!save || save.tut[key] || mode !== 'shift' || paused || st) return; save.tut[key] = 1; toast(msg, ms); };
  const kr = (v) => fmt.kr(v), pt = (v) => fmt.pt(v), tt = (v) => fmt.t(v), pl = fmt.pl;
  function pickMat() {
    const d = Career.deposit(save); let t = 0; for (const k in d) t += d[k];
    let r = sim.rng() * t; for (const k in d) { r -= d[k]; if (r <= 0) return MATS[k]; } return MATS.marmor;
  }
  function show(id, on) { $(id).classList.toggle('hidden', !on); if (id === 'hud') simUi(on); }

  // ---------- sims ----------
  const jawOnly = (s) => isPrim(s.tier) ? Object.assign({}, s, { tier: Math.floor(s.tier), css: TIERS[Math.floor(s.tier)].css[0], wearM: null, wearF: null, plates0: 0 }) : s;   // (the gyratory and the sizer: Sim builds only jaws, and at them it only keeps the day's books)
  function newSim(s, seed) {
    const sm = new Sim(jawOnly(s), { seed, weather });
    if (!s.company || s.company !== 'demo') sm.haul = Sim.haulTime(s);
    sm.on((type, o) => onEvent(type, o));
    cssCache = null; cssT = 0;
    return sm;
  }
  function demoSim() {
    const s = Career.newGame('demo'); s.plates0 = 0.2;
    weather = Career.weather(s, 3);
    const sm = newSim(s, 4242); sm.demo = true;
    return sm;
  }
  function onEvent(type, o) {
    if (!sim || sim.demo) return;
    if (type === 'trip') { buzz(160); const worn = Career.wornParts(save)[0], heat = sim.m.tripWhy === 'heat';
      const hot = sim.m.cool > 0, warm = !hot && sim.m.warm >= Sim.MOTOR.warn; if (hot) studioEv('motor-hot', { tier: save.tier });
      toastState(hot ? 'The motor is too hot and has stopped. It needs 15 minutes to cool. Tap Clear meanwhile, and slow the feeder with −.' : warm ? 'The motor has tripped again and is getting hot. Tap Clear before you start, and slow the feeder with −.'
        : sim.steelIn(true) ? 'The motor has tripped: steel in the jaw. Lift it out with the chain, then Start.'
        : heat && worn ? `The motor has tripped. ${worn.text} Tap Clear, then Start. Fix it in the Workshop after the shift.`
          : heat ? 'The motor has tripped: too much rock at once. Tap Clear, then Start, and slow the feeder with −.'
            : 'The motor has tripped: a block is stuck. Tap Clear, then Start. Or take the block out with the pry bar or the chain.', 6500, 'bad'); shake = 6; }
    else if (type === 'toggle') { buzz([120, 60, 220]); toast(sim.m.timer * TL < 3600 ? 'Steel in the jaw snapped the toggle plate! Fitting the spare and taking the steel out: about 40 minutes.' : 'Steel in the jaw snapped the toggle plate! No spare in stock: someone has to drive to town for a new one, about three hours. Buy a spare in the Workshop.', 6500, 'bad'); if (sim.up.magnet) toast('The magnet hangs over the belt, after the jaw: it cannot stop this. Lift steel out with the chain, or pry it out, before it reaches the jaw.', 6500); shake = 14; }
    else if (type === 'motorCool') toastState('The motor has cooled down. Clear the jaw if there is stone in it, then Start.', 3600, 'good');
    else if (type === 'heap') { toast('Too much rock over the jaw. Slow the feeder with −, or the motor trips.', 4200, 'bad'); }
    else if (type === 'guardBroken') { toast('The guard plate over the flywheel is smashed! Rock can now roll over behind the swing jaw. Slow the feeder down.', 6000, 'bad'); shake = 8; }
    else if (type === 'overspill') { toast('Rock went over the edge behind the swing jaw! It hit the eccentric shaft and dropped onto the belt.', 5000, 'bad'); shake = 6; }
    else if (type === 'relief') toast(o && o.steel ? 'The hydraulics opened the jaws and let the steel through.' : 'Overload: the hydraulics opened the jaws for a moment.', 2800);
    else if (type === 'cleared') { cleared = true; toastState(sim.steelIn(true) ? 'The stone is out, but the steel is still in the jaw. Lift it out with the chain, then Start.' : sim.up.hydro ? 'The setting is back at the set CSS. Start the crusher.' : 'Shims are back in and the tension rod is tightened. Start the crusher.', 3600, sim.steelIn(true) ? 'bad' : 'good'); }
  }

  // ---------- goals (milestones) ----------
  function goalCard() {
    const el = $('goal'); if (!save || mode !== 'shift') { el.classList.add('hidden'); placeGoal(); return; }
    ordOnly = false;
    const g = st ? null : Career.nextGoal(save), A = ordA && !(g && LEARN.includes(g.id)) ? ordA : null;   // the first goals teach the controls: nothing over them
    el.classList.toggle('ord', !!A);
    if (A) {
      el.classList.remove('hidden', 'done'); $('ordRow').classList.add('hidden'); el.classList.remove('oo'); $('goalLab').textContent = 'Order'; $('goalName').textContent = A.text; $('goalHow').textContent = A.how; placeGoal();
      if (goalShown !== A.text) { goalShown = A.text; goalOpen(7000); }
      return;
    }
    const P = ordP; $('ordRow').classList.toggle('hidden', !P);
    if (!g || otOn || !g.live) {
      if (!P) { el.classList.add('hidden'); placeGoal(); return; }
      el.classList.remove('hidden', 'done'); ordOnly = true; el.classList.add('oo'); $('goalLab').textContent = 'Order'; goalOrd(); $('goalHow').textContent = P.how; $('ordRow').classList.add('hidden'); placeGoal();
      if (goalShown !== P.id) { goalShown = P.id; goalOpen(5000); }
      return;
    }
    el.classList.remove('hidden', 'done', 'oo');
    $('goalLab').textContent = `Goal ${Career.goalsDone(save) + 1}/${Career.goalsOf(save).length}`;
    const nm = g.name; $('goalName').textContent = nm; $('goalHow').textContent = g.how;
    placeGoal();
    if (goalShown !== nm) { goalShown = nm; goalOpen(6000); }   // a new goal (or a new shift): the tip shows for a few seconds
  }
  // the strip with nothing but the order: product · customer, how far it is, and the bar
  function goalOrd() { const P = ordP; if (I18N.srcOf($('goalName')) !== P.one) $('goalName').textContent = P.one; if (I18N.srcOf($('goalAmt')) !== P.amt) $('goalAmt').textContent = P.amt; const w = $('ordBar').style.width, c = $('goal').classList, n = P.id === 'none'; if ($('goalBar').style.width !== w) $('goalBar').style.width = w; if (c.contains('none') !== n) c.toggle('none', n); }
  // the strip sits right under the HUD; the pills go under the strip
  let goalShown = null, goalOpenT = 0;
  function placeGoal() {
    $('goal').classList.toggle('two', !$('ordRow').classList.contains('hidden'));
    I18N.flush();   // the sizes below are those of the translated text
    const el = $('goal'), w = $('wrap').getBoundingClientRect(), h = $('hud').getBoundingClientRect();
    if (!el.classList.contains('hidden') && h.height) el.style.top = (h.bottom - w.top) + 'px'; staPlace();
  }
  function goalOpen(ms, tap) { const el = $('goal'); if (tipsOff && !tap) { placeGoal(); return; } if (el.classList.contains('list')) { placeGoal(); return; } el.classList.add('open'); placeGoal(); clearTimeout(goalOpenT); goalOpenT = setTimeout(() => { el.classList.remove('open'); placeGoal(); }, ms); }
  addEventListener('resize', () => setTimeout(placeGoal, 50));
  // all the orders under the strip, in the order they are filled (Career.fillOrders goes from the top of the book)
  let ordB = [], ordHTML = '';
  function ordList() {
    const on = $('goal').classList.contains('list'), box = $('ordAll'); box.classList.toggle('hidden', !on); if (!on) { ordHTML = ''; return; }
    const h = ordB.map(x => `<div class="oa${x.full ? ' full' : ordP && ordP.id === 'o' + x.c.id ? ' now' : ''}"><div><span><b>${x.full ? '✓ ' : ''}${esc(x.c.cust)}</b></span><span>${fmt.n(Math.floor(x.made))} / ${fmt.n(x.c.t)} t</span></div><div class="ob"><span>${PRODUCTS[x.c.key].name}</span><span>due day ${x.c.due}</span></div>${!x.full && !x.fits && sim.D.tonnes > 5 ? '<div class="ow"><span>Not from what you make now</span></div>' : ''}<p><u style="width:${Math.min(100, x.made / x.c.t * 100)}%"></u></p></div>`).join('');
    if (h !== ordHTML) { ordHTML = h; const y = box.scrollTop; box.innerHTML = h; box.scrollTop = y; I18N.flush(); }
  }
  // the stockpile (a tap on Delivered today, or Pause → Stockpile): what lies there, what today has added, what the open orders still lack
  let stockShown = '';
  function stockHTML(B) {
    const R = Career.stockBook(save, sim.D, B); if (!R.length) return '<p class="muted">Nothing in stock, and nothing made yet today.</p>';
    return `<table class="st stock"><thead><tr><th>Product</th><th>In stock</th><th>Today</th><th>Orders need</th></tr></thead><tbody>${R.map(r => `<tr><td>${PRODUCTS[r.key].name}</td><td>${r.stock > 0.05 ? tt(r.stock) + ' t' : '–'}</td><td>${r.today > 0.05 ? '+' + tt(r.today) + ' t' : '–'}</td><td${r.order ? ` class="${r.need ? 'lack' : 'full'}"` : ''}>${r.need ? tt(r.need) + ' t' : r.order ? '✓' : '–'}</td></tr>`).join('')}</tbody></table>${R.some(r => r.order) ? '<p class="stockn">Orders need: what is missing after stock and today are counted.</p>' : ''}`;
  }
  const stockOpen = () => $('hStock').getAttribute('aria-expanded') === 'true';
  function stockTick(B) { if (!stockOpen()) return; const h = stockHTML(B); if (h !== stockShown) $('stockB').innerHTML = stockShown = h; }   // every 2 s with the orders, and only while it is open
  function stockSet(on) { if (on === stockOpen()) return; for (const i of ['hStock', 'bStock']) $(i).setAttribute('aria-expanded', on); $('stockP').classList.toggle('hidden', !on); if (on) { ordListSet(false); stockShown = ''; stockTick(); $('stockP').scrollTop = 0; } }
  const stockTap = () => { if (mode !== 'shift' || paused) return; Sound.ui('click'); stockSet(!stockOpen()); };
  $('hStock').onclick = stockTap; $('hStock').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); stockTap(); } };
  $('bStock').onclick = stockTap;
  $('bStockX').onclick = () => stockSet(false);
  function ordListSet(on) { const el = $('goal'); clearTimeout(goalOpenT); el.classList.remove('open'); el.classList.toggle('list', on); ordList(); placeGoal(); }
  $('goal').onclick = () => { if ($('goal').classList.contains('list')) { ordListSet(false); return; } if (ordB.length > 1) { Sound.ui('click'); ordListSet(true); return; }
    if ($('goal').classList.contains('open')) { clearTimeout(goalOpenT); $('goal').classList.remove('open'); placeGoal(); } else goalOpen(6000, true); };
  let goalT = 0, ordT = 0, ordA = null, ordP = null, ordSeen = {}, spotT = 0, ordOnly = false;
  const LEARN = ['tip1', 'crush5', 'feed', 'sledge', 'shift1'];
  const prodShort = (k) => (/\d+\/\d+/.exec(PRODUCTS[k].name) || [PRODUCTS[k].name])[0];   // 0/120, not Crusher run 0/120
  // how far the order being filled is: a line in the strip, also under the goal
  function orderProgress(B) {
    ordB = B; { const n = B.length - 1; for (const k of ['ordMoreA', 'ordMoreB']) { if (n > 0) $(k).textContent = '+' + n; $(k).classList.toggle('hidden', !(n > 0)); } if (n < 1 && $('goal').classList.contains('list')) ordListSet(false); }
    const o = B.find(x => !x.full && x.fits) || B.filter(x => !x.full).sort((a, b) => a.c.due - b.c.due)[0], was = ordP;
    ordP = o ? { id: 'o' + o.c.id, name: `${o.c.cust} · ${fmt.n(Math.floor(o.made))} / ${fmt.n(o.c.t)} t`, one: `${prodShort(o.c.key)} · ${o.c.cust}`, amt: `${fmt.n(Math.floor(o.made))} / ${fmt.n(o.c.t)} t`, how: `${fmt.n(o.c.t)} t of ${PRODUCTS[o.c.key].name}, due day ${o.c.due}. It is delivered by itself after the shift.`, f: o.made / o.c.t }
      : { id: 'none', name: 'No open orders', one: 'No open orders', amt: '', how: 'What you make now is sold at spot price, or goes to stock.', f: 0 };
    const row = $('ordRow'); if (I18N.srcOf($('ordName')) !== ordP.name) $('ordName').textContent = ordP.name; $('ordBar').style.width = Math.min(100, ordP.f * 100) + '%'; row.classList.toggle('none', !o);
    ordList();
    if (!was || was.id !== ordP.id) goalCard();
    else if (ordOnly) goalOrd();
  }
  const liveD = () => Object.assign({}, sim.D, { hist: Array.from(sim.D.hist), leftT: sim.leftNow() });
  const endBtns = () => [{ t: 'End shift', pri: true, fn: () => { if (mode === 'shift') endShift(shiftT < DAY_LEN); } }, { t: 'Keep crushing' }];
  // an order is finished the moment what is made (with the stock) fills it: said once per order. When that was the last one,
  // or there never was one: what the market takes, and that more costs money, when endDay's own sums say so
  function orderNews(B) {
    const S = ordSeen, now = []; for (const x of B) if (x.full && !S[x.c.id]) { if (x.c.id in S) now.push(x); else S[x.c.id] = 0; }   // seen full twice in a row (2 s apart): the grading can still move
    for (const x of B) if (!x.full && S[x.c.id] === 0) delete S[x.c.id];
    const none = !B.some(x => !x.full), D = now.length || (none && !S.spot && (spotT += 1) % 3 === 0) ? liveD() : null; if (!D) return;
    const spot = none ? Career.spotNow(save, D) : null, text = [], lose = !!(spot && spot.loses && D.tonnes > 5), P = spot && PRODUCTS[spot.key].name;
    if (!now.length && !lose) return;
    if (now.length) {
      const pay = new Map(Career.dryDay(save, D).deliveries.map(d => [d.c.id, d.kr])), sum = now.reduce((a, x) => a + (pay.get(x.c.id) || 0), 0); for (const x of now) S[x.c.id] = 1;
      if (now.length > 1) text.push(now.slice(0, 3).map(x => `${x.c.cust}, ${fmt.n(x.c.t)} t`).join(' · ') + (now.length > 3 ? ' · …' : ''));
      text.push(`${kr(sum)} is paid at the end of the shift.`);
    }
    if (none && spot) {
      text.push((now.length ? 'You have no more orders. ' : 'You have no orders. ') + `The rest is sold at spot, and the market takes only about ${tt(Math.round(spot.takes / 5) * 5)} t of ${P} a day.`);
      if (lose) { S.spot = 1; text.push('More crushing now loses money today. End the shift and pick a new order in the office.'); }
    }
    notice({ title: now.length > 1 ? `${now.length} orders finished` : now.length ? `Order finished: ${now[0].c.cust}, ${fmt.n(now[0].c.t)} t` : 'More crushing loses money', text, kind: now.length ? 'good' : 'warn', snd: now.length ? 'goal' : 'click', ms: lose ? 25 : now.length ? 10 : 12, btns: lose ? endBtns() : null });
  }
  // the first two days start with an order in the book: say so (on the very first shift the tour does, see shiftCoach)
  const newOpening = () => save.contracts.find(c => c.opening && !c.made && c.due - c.days === save.day);
  function sayOpening() { const o = newOpening(); if (o) notice({ title: `${save.day === 1 ? 'Your first order' : 'New order'}: ${fmt.n(o.t)} t for ${o.cust}`, text: ['It is in your book already. Crush it, and it is delivered by itself after the shift. The bar at the top shows how far you are.'], ms: 9, kind: 'good' }); }
  function orderTick() {
    const B = Career.orderBook(save, sim.D); orderProgress(B); orderNews(B); stockTick(B);
    const D = sim.D, a = D.tonnes > Career.paceT(save) * 0.08 ? Career.orderAlert(save, D, shiftT / DAY_LEN) : null;   // a first few tonnes, so the grading means something
    const k = (x) => x ? x.k + x.c.id : ''; if (k(a) === k(ordA)) { if (a && ordA && a.text !== ordA.text && $('goal').classList.contains('ord')) { goalShown = a.text; $('goalName').textContent = a.text; } ordA = a; return; }
    ordA = a; if (!$('goal').classList.contains('done')) goalCard();
  }
  function goalsTick(D) {
    const got = Career.checkGoals(save, D);
    if (!got.length) return;
    Career.store(save);
    for (const g of got) {
      Sound.ui('goal'); buzz([40, 40, 40]);
      toast(`Milestone: ${g.name}${g.rep ? ' · +' + g.rep + ' reputation' : ''}${g.grant ? ' · ' + kr(g.grant) + ' start-up grant paid out' : ''}`, 4200, 'good');
      if (g.final) save.finalSeen = save.finalSeen || 0;
    }
    if (mode === 'shift') { const el = $('goal'); el.classList.add('done'); $('goalLab').textContent = 'Done'; $('goalName').textContent = got[got.length - 1].name; $('goalHow').textContent = 'Nice work.'; setTimeout(goalCard, 2600); }
  }
  // ---------- standing still: when nothing happens and nothing on the screen says why, one clear line and the button to use ----------
  // A block across the mouth stops everything while the motor hums along in the green: no overload, no relay, no message.
  let help = null, helpT = 0;
  function callTool(id) { for (const k of ['tHammer', 'tPry', 'tLift', 'tFeed', 'tMotor', 'fMinus']) { const e = $(k), on = k === id; if (e.classList.contains('now') !== on) e.classList.toggle('now', on); } }
  // the button that puts right what is wrong now, or '' (docs/KNUSER-STANDARD.md 5). It goes by the machine as it is, so it stops blinking when that is solved
  let cleared = false;
  function jawCall() {
    const M = sim.m, S = M.state, H = help; if (S !== 'stop') cleared = false; if (sim.lift) return '';
    if (S === 'trip') return sim.steelIn(true) ? 'tLift' : 'tFeed';
    if (S === 'stop') return M.cool > 0 || tool === 'pry' || tool === 'lift' ? '' : cleared ? sim.steelIn(true) ? 'tLift' : 'tMotor' : H && H.on === 'start' ? sim.steelIn(true) ? 'tLift' : sim.across() ? 'tFeed' : 'tMotor' : '';
    if (S !== 'run') return ''; if (sim.metal && !sim.metal.passed && (M.feedV || 0) === 0 && Sim.feedMm(save) > 0) return 'tLift';
    if (H && H.on === 'stall') return sim.bridging() || !(Sim.feedMm(save) > 250) ? 'tHammer' : 'fMinus';
    if ((sim.heapT || 0) > Sim.WARN && Sim.feedMm(save) > 250) return 'fMinus';
    return H && H.on === 'empty' ? 'tFeed' : '';
  }
  // what he is told about it goes away when it is no longer true
  let said = '', bigT = 0, bigN = 0, bigB = null;
  function jawSay(t, ms, kind) { said = t; toast(t, ms, kind); }
  function sayGone() { for (let i = tq.length - 1; i >= 0; i--) if (tq[i].msg === said) tq.splice(i, 1); if (said && tCur && tCur.msg === said) { clearTimeout(toastT); $('toast').classList.remove('show'); setTimeout(nextToast, 120); } said = ''; }
  // a block too big for the jaw comes down the feeder: it can be split up there, before it makes trouble. Now and then, not for every block
  function bigTick(dt) {
    bigT -= dt; const b = sim.m.state === 'run' && !sim.lift ? sim.bigOn : null; if (!b || b === bigB || bigT > 0 || bigN > 3 || save.day < 2 || (help && help.on) || tCur || nCur) return; bigB = b; bigT = 40; bigN++;
    if ((sim.m.feedV || 0) > 0 && !tipsOff) jawSay(sim.up.breaker ? 'A big block is coming. Set Feeder to 0 and hold Breaker on it until it splits.' : 'A big block is coming. Set Feeder to 0 and split it with the sledge before it drops.', 4600, 'bad');
  }
  function helpTick(dt) {   // dt in game seconds
    const M = sim.m, D = sim.D; if (!help) { help = { t: 0, q: [], k: '', said: {}, on: '' }; bigT = 8; bigN = 0; bigB = null; }
    const H = help; H.q.push(D.tonnes); if (H.q.length > 13) H.q.shift(); bigTick(dt);
    const b = M.state === 'run' ? sim.bridging() : null, n1 = b && b === H.b ? 6 : 13; H.b = b;   // (with a block across the opening it is plain after three seconds)
    const flows = H.q.length < 13 || D.tonnes - H.q[Math.max(0, H.q.length - n1)] > 1.2 * n1 / 13 || (D.tonnes < 2 && shiftT < 20);   // over the last 6 s; the first load needs time to get there
    const lock = !(M.cool > 0) && (M.state === 'stop' || (M.state === 'trip' && M.timer <= 0));
    const k = lock ? (tool === 'pry' || tool === 'lift' || sim.lift ? '' : 'start') : M.state !== 'run' ? '' : sim.hopperLoad() > 1 || b ? (flows ? '' : 'stall') : !autoFeed && !sim.loader.busy && sim.loader.cd <= 0 && sim.feederRoom() ? 'empty' : '';
    if (k !== H.k) { H.k = k; H.t = 0; H.on = ''; sayGone(); return; }
    if (!k) return;
    H.t += dt; if (k === 'stall') D.stallT = (D.stallT || 0) + dt;
    const n = H.said[k] || 0;
    if (H.t < { start: 7, stall: 2, empty: 5 }[k] || (H.on && H.t < 25) || (k !== 'stall' && M.state !== 'trip' && save.day > 5) || (H.on = k, n >= (k === 'stall' ? 3 : 2))) return;
    H.said[k] = n + 1; H.t = 0; callTool(jawCall());
    if (k === 'stall') jawSay(b ? `Nothing comes out: a block lies across the opening. ${sim.up.breaker ? 'Pick Breaker and hold your finger on it.' : 'Pick Sledge and hit the top of it until it splits.'}` : `Nothing comes out: the jaw is packed. Slow the feeder with −${sim.up.breaker ? ', and break the biggest stones' : ', and hit the biggest stone on top with the sledge'}.`, 5200, 'bad');
    else if (k === 'empty') jawSay('The jaw is empty. Tap Tip load for more rock, or turn on Auto next to it to keep the loads coming.', 5000);
    else jawSay(sim.steelIn(true) ? 'There is steel in the jaw. Lift it out with the chain, then Start.' : M.state === 'trip' || sim.across() ? 'The jaw is full of rock. Tap Clear, then Start.' : 'The crusher stands still. Tap Start.', 5000);
  }
  // coach marks: a spotlight on one control and a short line, for the first office visit and the first shift
  // o.tour: a tour the player has asked for (tourStart): steps may open a tab (pre), carry a picture (pic), and go back; a tap beside the buttons does nothing
  function coach(steps, done, o = {}) {
    const ov = $('coach'), hole = $('coachHole'), bub = $('coachBub'); let i = -1, cur = null;
    const place = () => {
      const st = steps[i]; if (st.pre) st.pre();
      const el = !st.el ? null : typeof st.el === 'function' ? st.el() : $(st.el), wr = wrap.getBoundingClientRect();
      $('coachPic').innerHTML = st.pic || ''; $('coachPrev').classList.toggle('hidden', !o.tour || !i); $('coachNo').textContent = o.tour ? `${i + 1}/${steps.length}` : '';
      if (o.tour) {
        $('coachTxt').textContent = st.text; $('coachNext').textContent = i === steps.length - 1 ? 'Got it' : 'Next'; I18N.flush(); cur = null;
        const bh = bub.offsetHeight, H = wr.height, m = 10, s = $('ovMain'), head = s.querySelector('.sticktop'), foot = s.querySelector('.foot'), inFoot = el && foot && foot.contains(el), inHead = el && head && head.contains(el);
        bub.style.top = ''; bub.style.bottom = ''; ov.classList.toggle('dim', !el); $('coachSkip').classList.toggle('hidden', i === steps.length - 1);
        if (!el) { hole.style.display = 'none'; bub.style.top = Math.max(m, (H - bh) / 2) + 'px'; return; }
        // the thing itself goes right under the money and the tabs, and the words below it: nothing covers what they are about
        if (!inFoot && !inHead) s.scrollTop += el.getBoundingClientRect().top - (head ? head.getBoundingClientRect().bottom : wr.top) - 16;
        const r = el.getBoundingClientRect(), top = r.top - wr.top - 8, low = inFoot ? H - 2 : Math.min(H - bh - m * 2 - 6, r.bottom - wr.top + 8), y0 = Math.max(2, top), y1 = Math.max(y0 + 44, Math.min(H - 2, low, r.bottom - wr.top + 8)), x0 = Math.max(2, r.left - wr.left - 8), x1 = Math.min(wr.width - 2, r.right - wr.left + 8);
        Object.assign(hole.style, { display: 'block', left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
        if (y1 + bh + m * 2 <= H) bub.style.top = y1 + m + 'px'; else if (y0 - bh - m >= 0) bub.style.top = y0 - bh - m + 'px'; else bub.style.bottom = m + 'px';
        return;
      }
      if (el && !el.classList.contains('hidden')) {
        const r = el.getBoundingClientRect(), pad = 8;
        // the frame stays inside the board, so its border is not cut off at the screen edge (gauges, tools, tab bar)
        const x0 = Math.max(2, r.left - wr.left - pad), y0 = Math.max(2, r.top - wr.top - pad), x1 = Math.min(wr.width - 2, r.right - wr.left + pad), y1 = Math.min(wr.height - 2, r.bottom - wr.top + pad);
        hole.style.display = 'block'; hole.style.left = x0 + 'px'; hole.style.top = y0 + 'px'; hole.style.width = (x1 - x0) + 'px'; hole.style.height = (y1 - y0) + 'px';
        cur = { el, r: { x0, y0, x1, y1 } };
        const below = (r.top - wr.top) < wr.height * 0.5;
        bub.style.top = below ? (r.bottom - wr.top + 18) + 'px' : ''; bub.style.bottom = below ? '' : (wr.height - (r.top - wr.top) + 18) + 'px';
      } else { hole.style.display = 'none'; cur = null; bub.style.top = ''; bub.style.bottom = '12%'; }
      $('coachTxt').textContent = st.text; $('coachNext').textContent = st.btn || (i === steps.length - 1 ? 'Got it' : 'Next');
    };
    const holdClock = mode === 'shift', wasPaused = paused; if (holdClock) paused = true; // PTL M-05
    let skipped = -1;
    const next = () => { i++; if (i >= steps.length) { ov.classList.add('hidden'); ov.classList.remove('dim'); $('coachSkip').classList.remove('hidden'); ov.onclick = null; if (holdClock && mode === 'shift') paused = wasPaused; done && done(skipped); return; } ov.classList.remove('hidden'); place(); };
    ov.onclick = (e) => {
      if (e.target.id === 'coachSkip') { skipped = i + 1; i = steps.length; next(); return; }
      if (e.target.id === 'coachPrev') { i -= 2; next(); return; }
      if (e.target.id === 'coachNext') { const go = steps[i] && steps[i].go; next(); if (go) go(); return; }
      if (o.tour) return;
      if (cur) { const wr = wrap.getBoundingClientRect(), x = e.clientX - wr.left, y = e.clientY - wr.top; if (x >= cur.r.x0 && x <= cur.r.x1 && y >= cur.r.y0 && y <= cur.r.y1) { const el = cur.el; next(); el.click(); return; } }
      next();
    };
    next();
  }
  function officeCoach() {
    if (!save || mode !== 'office' || save.tut.coachOffice || (save.day > 2 && !save.tut.again) || (window.RC_NOTOUR && DEV())) return;
    save.tut.coachOffice = 1; Career.store(save); studioEv('tutorial', { step: 'office' });
    coach([
      { el: null, text: `Welcome to ${save.company}. This is your office: between shifts you plan, maintain and invest here.` },
      { el: 'tabsBar', text: 'Today shows what to do. Orders is what customers want. Workshop is wear and the gap. Shop is where you buy. The rest is under More.' },
      save.hist.length ? { el: 'bShift', text: 'Start the shift when you are ready. The first shift is a training shift: a goal card in the top left corner tells you what to do next.' }
        : { el: 'bShift', text: 'Next step: your first shift. It is a short training shift, and a goal card in the top left corner tells you what to do. The office can wait until after.', btn: 'Start first shift', go: () => { if (mode === 'office') startShift(); } }
    ], told('office'));
  }
  function shiftCoach() {
    if (!save || mode !== 'shift' || paused || save.tut.coachShift || (window.RC_NOTOUR && DEV())) return;
    save.tut.coachShift = 1; Career.store(save); studioEv('tutorial', { step: 'shift' });
    const op = newOpening();
    coach([
      ...(op ? [{ el: 'goal', text: `Your first order: ${fmt.n(op.t)} t for ${op.cust}. Crush it, and it is delivered by itself after the shift. The bar at the top shows how far you are.` }] : []),
      { el: 'tFeed', text: 'Tip load calls the tractor with a load of shot rock. Tap it to start. The Auto switch next to it keeps the loads coming by itself.' },
      { el: 'gauges', text: 'The ammeter shows how hard the motor works. Green is fine, red is overload: slow the feeder with −. Below it: the teeth and the feeder speed.' },
      { el: 'tHammer', text: 'Tools. The sledgehammer breaks blocks that are too big for the opening: pick it, hold your finger on top of the block, let go. Pry bar and chain are for a stopped machine.' },
      { el: 'goal', text: 'The goal card. Follow it through the first shifts; tap it to read the whole tip. Drag with one finger to look around, pinch to zoom.' }
    ], told('shift'));
  }
  // how a tour ended, for the play stats: seen to the end, or left at a step
  const told = (id) => (n) => studioEv('tutorial', n > 0 ? { step: id + '-skip', n } : { step: id + '-done' });

  // ---------- the tours of the screening plant and of the secondary crusher (src/learn.js; Ørjan, 30.12.2026). Asked once, when he has one and has not seen
  // the tour, also if he bought it long ago; always there in the Handbook. All of it on his own orders and numbers ----------
  const mixBars = (L) => { const mx = Math.max(...L.map(x => x[1])); return `<div class="lbar">${L.slice(0, 5).map(([k, t]) => `<span>${PRODUCTS[k].name}</span><i style="width:${Math.max(3, t / mx * 100)}%;background:${Learn.COLOR[k] || '#9a9184'}"></i><b>${tt(t)} t</b>`).join('')}</div>`; };
  function tourSteps(id) {
    const sikt = id === 'sikt', T = TIERS[save.tier], go = (t) => () => { if (tab !== t) { tab = t; renderOffice(); } }, card = (o) => () => document.querySelector(`[data-od="${o.id}"]`), S = [];
    S.push({ el: null, pic: `<span class="lab">Before, each shift</span>${mixBars(Learn.before(save, id))}<span class="lab">Now, each shift</span>${mixBars(Learn.after(save, id))}`,
      text: sikt ? 'The same stone, sold in another way. The screen splits it by size, and each size is a product of its own.' : 'The coarse stone is crushed once more. The fine stone is split too, so you no longer make 0/32.' });
    if (!sikt && Career.hasCone(save)) { const m = Career.coarseMode(save); S.push({ pre: go('overview'), el: 'today', text: m === 'crew' ? 'The crew runs this crusher while you run the jaw. You can also save the coarse stone, and crush it yourself another day.' : m === 'save' ? 'The coarse stone is saved on a pile now. When there is enough, choose the crusher here and crush it yourself.' : 'The coarse stone is sold as it is now. Choose Save it for me, and you can crush it yourself.' }); }
    const mix = sikt && save.contracts.find(c => Career.ALLIN.includes(c.key) && Career.checklist(save, c).past), bad = Learn.lost(save), b = mix || bad[0], good = save.contracts.find(c => !bad.includes(c)) || save.offers.find(o => Career.checklist(save, o).state !== 'cant');
    if (mix) S.push({ pre: go('orders'), el: card(mix), text: `${PRODUCTS[mix.key].name} is not screened. For a shift on this order, choose All in one pile at the Start button.` });
    else if (b) { const C = Career.cancelTerms(save, b.id); S.push({ pre: go('orders'), el: card(b), text: `You no longer make ${PRODUCTS[b.key].name}. ${bad.length > 1 ? `${bad.length} of your orders ask for stone you no longer make.` : 'This order asks for it.'} Only what lies in stock can be delivered. ${C.fee ? `To cancel this one costs ${kr(C.fee)} and some reputation.` : 'You can cancel this one for free.'}${b.key === 'f032' && Career.hasCone(save) ? ' Or choose Sell it for a shift: then you make 0/32 again.' : ''}` }); }
    else S.push({ pre: go('orders'), el: 'hReq', text: sikt ? 'Your orders are fine. From now on, take requests for 0/32, 32/63 and 63/120. For a shift of 0/63 to 0/250, choose All in one pile at the Start button.' : 'Your orders are fine. From now on, take requests for 0/4, 4/8, 8/16 and 16/32.' });
    const fi = !sikt && save.contracts.concat(save.offers).find(o => o.fi && o !== b), flat = fi && `FI ≤ ${fi.fi} is a limit for flat stones. Flatter ones are paid 20% less.`;
    if (good) S.push({ pre: go('orders'), el: card(good), text: (save.contracts.includes(good) ? 'The last line says how the order goes. If something is wrong, the button beside it puts it right. Tap the order to see all it needs.' : 'You can make this one. Tap a request, and you see all it needs before you accept it.') + (fi === good && flat ? ' ' + flat : '') });
    if (fi && fi !== good) S.push({ pre: go('orders'), el: card(fi), text: flat });
    const pct = (c) => Math.round(Learn.share(Learn.alone(save), c, 'f032') * 100);
    S.push({ pre: go('workshop'), el: 'gapSet', text: sikt ? `The gap still sets the size. At ${T.css[0]} mm about ${pct(T.css[0])}% of your stone becomes 0/32, at ${T.css[1]} mm about ${pct(T.css[1])}%. The rest is coarser.` : 'The gap of the jaw still counts. A big gap gives more tonnes, but coarser stone and more work for the next crusher.' });
    S.push({ pre: () => { tab = 'workshop'; wsOpen = 'gap'; renderOffice(); }, el: 'gapWant', text: Career.gapNeeds(save).length ? 'Here you see which gap your orders need. When one has ✕, tap Set and it is right.' : 'When you have accepted an order that depends on the gap, you see here what to set.' });
    S.push({ el: () => document.querySelector('#tabsBar [data-t="more"]'), text: 'That was it. This tour is in the Handbook, under More, with short lessons on the rest of the quarry.' });
    return S;
  }
  function tourStart(id) {
    if (!save || mode !== 'office') return; const back = tab, end = told(id); save.tut['tour_' + id] = 1; Career.store(save); studioEv('tutorial', { step: id }); clearNotices(); tq.length = 0; $('toast').classList.remove('show'); tCur = null;
    coach(tourSteps(id), (n) => { end(n); if (mode !== 'office') return; tab = back; renderOffice(); setTimeout(tourCheck, 900); }, { tour: true });
  }
  function tourCheck() {
    if (!save || mode !== 'office' || fin || $('tourCard') || (window.RC_NOTOUR && DEV())) return; const L = Learn.waiting(save); if (!L.length) return;
    if ($('adCard') || $('wnCard') || $('lookCard') || $('newsCard') || $('tourCard') || !$('coach').classList.contains('hidden')) { setTimeout(tourCheck, 1000); return; }
    const d = document.createElement('div'), t = L[0], sikt = t.id === 'sikt', shut = () => d.remove(); d.id = 'tourCard'; $('ovMain').parentNode.appendChild(d);
    d.innerHTML = `<div class="pad"><h2>${t.name}</h2>${sikt ? Learn.PIC.screen() : Learn.PIC.cone()}<p class="lead">${sikt ? 'It changes what you make and which orders you can take. Want to see how, on your own orders?' : 'It turns coarse stone into chippings, and you get new orders to choose from. Want to see how?'}</p><button class="btn pri" id="tourGo">Show me (1 minute)</button><button class="btn" id="tourNo">No thanks</button><p class="muted">You find it under Handbook whenever you want.</p></div>`;
    studioEv('tutorial', { step: t.id + '-offer' }); I18N.flush();
    $('tourGo').onclick = () => { shut(); tourStart(t.id); };
    $('tourNo').onclick = () => { for (const x of L) save.tut['tour_' + x.id] = 2; Career.store(save); studioEv('tutorial', { step: t.id + '-no' }); shut(); };
  }

  // ---------- title ----------
  // (the Studio.grane intro comes from the studio kit, studio-kit/runtime/05-intro.js – the game has none of its own)
  // a second tap within 350 ms on a redrawn office (same spot, new button) is not a second purchase
  let lastTap = 0;
  function tapOk() { const n = performance.now(); if (n - lastTap < 350) return false; lastTap = n; return true; }
  function title() {
    clearNotices(); mode = 'title'; paused = false; Render.resetView();
    $('goal').classList.add('hidden'); $('bOT').classList.add('hidden'); tq.length = 0; clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null;   // (a toast still current here blocked every later toast)
    if (!sim || !sim.demo) sim = demoSim();
    show('hud', false); show('gauges', false); show('tools', false); show('bView', false); show('bStock', false);
    const ov = $('ovMain'); ov.className = 'ov clear'; ov.classList.remove('hidden');
    const cont = save && !save.over;
    ov.innerHTML = `<div class="pad" style="margin-top:auto">
      <div class="credit">studio.grane</div>
      <h1 class="title">Crusher<br>Run</h1>
      <div class="subtitle">Quarry Simulator</div>
      <div class="haz" aria-hidden="true"></div>
      <p class="lead">Your own aggregate quarry. A used jaw crusher with a vibrating feeder, a tractor with a tipping trailer and a quarry in the mountains. Crush shot rock, keep the machine alive, deliver orders and grow the plant.</p>
      <div class="row">
        ${cont ? `<button class="btn pri" id="bCont">Continue · ${esc(save.company)}, day ${save.day}</button>` : ''}${save && save.over ? `<button class="btn pri" id="bResc">${esc(save.company)}: rescue offer</button>` : ''}
        <button class="btn ${cont ? '' : 'pri'}" id="bNew">New company</button>
        <button class="btn" id="bBook">Handbook</button>
        <button class="btn" id="bSet">Settings</button>
        <button class="btn sm snd" id="bSnd">${sndLabel(soundOn())}</button>
        <button class="btn sm" id="bLang" translate="no" aria-label="Language">🌐 ${langName()}</button>
      </div>${lostNote && !save ? `<p class="muted" id="lostNote">${lostNote}</p>` : ''}
      <div class="copy">© 2026 Studio.grane. All rights reserved.</div></div>`;
    if ($('bResc')) $('bResc').onclick = () => { Sound.init(); Sound.setOn(save.sound); gameOver(true); };
    if (cont) $('bCont').onclick = () => { Sound.init(); Sound.setOn(save.sound); const cp = Career.loadShift(save); if (cp) shiftLeft(cp); else if (save.goals && save.goals.done.grand && !save.finalShown) finale(); else { const seen = save.lastSeen; office(); awayCheck(seen); } };   // office() may store (a milestone) and move lastSeen: the time away counts from before
    $('bNew').onclick = () => { Sound.init(); newCompany(); };
    $('bBook').onclick = () => { Sound.init(); handbook(() => title()); };
    $('bSet').onclick = () => { Sound.init(); settings(() => title()); };
    $('bSnd').onclick = () => { const v = !soundOn(); setSound(v); $('bSnd').textContent = sndLabel(v); };
    $('bLang').onclick = () => { Sound.init(); langCard(); };
  }
  // the languages, each by its own name: on the title screen, on the card after the update and in Settings
  const langName = () => (I18N.list.find(([k]) => k === I18N.lang) || ['en', 'English'])[1];
  const langRow = () => `<div class="row" translate="no">${I18N.list.map(([k, n]) => `<button class="btn sm ${I18N.lang === k ? 'pri' : ''}" data-lang="${k}">${n}</button>`).join('')}</div>`;
  function wireLang(el, then) { el.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { I18N.set(b.dataset.lang); stillT = 0; studioEv('lang', { k: b.dataset.lang }); then(); }); }
  function langCard() {   // from the title screen
    if ($('langCard')) return; const d = document.createElement('div'); d.id = 'langCard'; $('ovMain').parentNode.appendChild(d);
    const shut = () => { d.remove(); title(); };
    const draw = () => { d.innerHTML = `<div class="pad"><h2>🌐 Language</h2><p class="lead">Tap your language. You can change it any time, here or in Settings.</p>${langRow()}<button class="btn pri" id="langOk">Continue</button></div>`; wireLang(d, draw); $('langOk').onclick = shut; I18N.flush(); }; draw();
  }
  // the head start after the finale ("New company with a head start") waits in storage until a company is started,
  // so closing the app before Start company does not lose it; it is used once
  const LEGACY_KEY = 'rc_legacy';
  const legacyGet = () => { let n = legacyNext; try { n = n || +localStorage.getItem(LEGACY_KEY) || 0; } catch (e) {} return n > 0 ? Math.floor(n) : 0; };
  const legacySet = (n) => { legacyNext = n; try { if (n) localStorage.setItem(LEGACY_KEY, String(n)); else localStorage.removeItem(LEGACY_KEY); } catch (e) {} };
  function newCompany() {
    const ov = $('ovMain'); ov.className = 'ov'; ov.classList.remove('hidden');
    const lg = legacyGet();
    ov.innerHTML = `<div class="pad">
      <h2>New company</h2>
      <p class="lead">You have bought a used 1998 PE-400×600, hired a tractor with a tipping trailer and a driver, and got permission to take rock from a bench in the quarry. The plates are half worn. There is ${kr(140000 + (lg ? 100000 : 0))} in the account${lg ? ', with your head start: customers know your name' : ''}.</p>
      <label for="iName" class="lab">Company name</label>
      <input type="text" id="iName" maxlength="28" value="Rockside Ltd" autocomplete="off">
      <h3>How a day works</h3>
      <ul style="padding-left:1.1em;display:grid;gap:calc(var(--u)*8)">
        <li>A shift is 07–15. The tractor tips shot rock onto the feeder, the feeder shakes it forward to the jaw, and the jaw crushes whatever fits.</li>
        <li>Blocks that are too big get stuck in the feed opening. Hit the top of them with the sledgehammer, never down in the jaw.</li>
        <li>Watch the ammeter. Overload trips the motor overload relay, steel snaps the toggle plate.</li>
        <li>Has the motor tripped? Tap Clear before you start again. If it trips time after time, it gets too hot and must cool for 15 minutes.</li>
        <li>After the shift: deliver orders, pay the bills, maintain and invest.</li>
      </ul>
      ${ownHs() ? '<div class="card hs"><div class="t">Head Start: yours</div><div class="d" id="hsSay"></div><div class="row"><button class="btn sm" id="bHsNew"></button></div></div>' : ''}
      ${save && !save.over ? '<p class="muted">A new company deletes the one you have now.</p>' : lostNote && !save ? `<p class="muted">${lostNote}</p>` : ''}
      <div class="row"><button class="btn pri" id="bGo">Start company</button><button class="btn" id="bBack">Back</button></div></div>`;
    let armed = !(save && !save.over), hsOn = ownHs();
    const hsDraw = () => { if (!$('bHsNew')) return; $('hsSay').textContent = hsOn ? 'You begin with the PE-900, the screening plant and the 25 t dump truck.' : 'You begin with the PE-400 and work your way up.'; $('bHsNew').textContent = hsOn ? 'Begin from the bottom instead' : 'Begin with Head Start'; };
    hsDraw(); if ($('bHsNew')) $('bHsNew').onclick = () => { hsOn = !hsOn; Sound.ui('click'); hsDraw(); };
    $('bGo').onclick = () => {
      if (!armed) { armed = true; $('bGo').textContent = 'Yes, delete the old company and start over'; $('bGo').classList.remove('pri'); $('bGo').style.borderColor = 'var(--red)'; return; }
      const n = ($('iName').value || 'Rockside Ltd').trim().slice(0, 28) || 'Rockside Ltd';
      const lg = legacyGet();
      Career.clearShift(); lostNote = ''; save = Career.newGame(n); save.sound = (() => { try { return localStorage.getItem(SND_KEY) !== '0'; } catch (e) { return true; } })(); if (lg) { save.money += 100000; save.rep = Math.min(100, save.rep + 20); save.legacy = lg; } if (ownHs()) { if (hsOn) { Career.headStart(save); studioEv('hs-use', { day: 1 }); } else save.hs = false; } Career.genOffers(save); Career.store(save); if (lg) legacySet(0); studioEv('new-company', { legacy: save.legacy || 0 }); tab = 'overview'; office();
    };
    $('bBack').onclick = title;
  }

  // ---------- office ----------
  function office() {
    mode = 'office'; paused = false; Render.resetView();
    if (!sim || !sim.demo) sim = demoSim();
    show('hud', false); show('gauges', false); show('tools', false); show('bView', false); show('bStock', false);
    if (hsNow) hsUse();
    if (save.offersDay !== save.day && save.offers.length < 2) Career.genOffers(save);
    Career.ensureOffer(save);
    goalsTick(null);
    renderOffice();
    Render.prewarm(save, Career.weather(save, save.day));   // the next shift's sky, quarry face and tiles, in idle time
    setTimeout(officeCoach, 350); setTimeout(() => idleDo(prepIdle), 1500);
    setTimeout(lookCheck, 500); setTimeout(whatsNewCheck, 700); setTimeout(newsCheck, 900); setTimeout(tourCheck, 1300);
  }
  // A redraw after a purchase or a setting keeps the place you were at; only a new tab starts at the top.
  // (Setting innerHTML empties the scroller for a moment, and the browser snaps it back to the top.)
  let roTab = null;
  // what lies under More: [tab, name]
  const MORE = [['bank', 'Bank'], ['quarries', 'Quarries'], ['goals', 'Goals'], ['stats', 'Statistics'], ['looks', 'Paint and name'], ['hb', 'Handbook'], ['set', 'Settings']];
  function renderOffice() {
    const ov = $('ovMain'), keep = roTab === tab && !ov.classList.contains('hidden') && !!$('tabsBar') ? ov.scrollTop : 0;
    ov.className = 'ov'; ov.classList.remove('hidden');
    if (tab === 'quarries' && !quarriesOn() && !Career.quarryMoves(save).length) tab = 'more';
    const w = Career.weather(save, save.day), sub = MORE.find(m => m[0] === tab), worn = Career.wornParts(save).length || save.up.kjegle && Career.coneState(save, save.up.cone || 0) < 0.2;
    const wIcon = { sun: 'Sunny', clear: 'Clear', overcast: 'Overcast', rain: 'Rain', snow: 'Snow', frost: 'Frost', fog: 'Fog' }[w.kind];
    // five tabs, all of them on the screen; the rest lies under More (31.12.2026: eight tabs ran out of the screen)
    const tabs = [['overview', 'Today'], ['orders', 'Orders', save.offers.length], ['workshop', 'Workshop', worn ? '!' : 0], ['equipment', 'Shop'], ['more', 'More']], td = todayHTML();
    ov.innerHTML = `
      <div class="sticktop">
        <div class="ofh"><div><b class="ofd">Day ${save.day}</b><span>${cap(Career.dateStr(save.day))} · ${wIcon}, ${w.temp} °C</span></div><div class="ofm"><b class="${save.money < 0 ? 'neg' : ''}">${kr(save.money)}</b><span>Reputation ${Math.round(save.rep)}</span></div></div>
        <div class="tabs" role="tablist" id="tabsBar">${tabs.map(([k, n, x]) => { const on = tab === k || k === 'more' && !!sub; return `<button role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-t="${k}"><span>${n}</span>${x ? `<i class="${x === '!' ? 'al' : ''}">${x}</i>` : ''}</button>`; }).join('')}</div>
      </div>
      ${sub ? `<button class="subh" id="bSub"><span aria-hidden="true">‹</span><b>${sub[1]}</b></button>` : ''}
      <div class="pad" id="tabBody"></div>
      <div class="foot${td ? ' td' : ''}">${td}${tab === 'overview' || tab === 'workshop' ? '' : gapNowHTML()}<button class="btn pri" id="bShift">${save.hist.length ? 'Start shift' : 'Start first shift'}${Career.hasCone(save) || save.jaws ? ` · ${runName(Career.machineToday(save))}` : ''}</button></div>`;
    I18N.flush();
    ov.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; renderOffice(); }); if ($('bSub')) $('bSub').onclick = () => { tab = 'more'; renderOffice(); };
    toastPlace();
    $('bShift').onclick = startShift; wireToday(ov);
    const body = $('tabBody');
    ({ overview: tabOverview, orders: tabOrders, workshop: tabWorkshop, equipment: tabUpgrades, quarries: tabQuarries, bank: tabBank, goals: tabGoals, stats: tabStats, looks: tabLooks, more: tabMore, hb: tabBook, set: (el) => { el.innerHTML = settingsHTML(); wireSettings(() => renderOffice()); } })[tab](body);
    if ($('bGapNow')) $('bGapNow').onclick = () => { if (!tapOk()) return; Career.setCss(save, save.css); Career.store(save); Sound.ui('click'); renderOffice(); };
    if ($('bJawNow')) $('bJawNow').onclick = () => { if (tapOk()) goShop('T' + save.tier, true); };
    if ($('bReq')) $('bReq').onclick = () => { if (tapOk()) goRequests(); };
    I18N.flush(); ov.scrollTop = keep; roTab = tab;
  }
  // ---------- today: the jaw or the cone, what happens to the coarse stone, which pile (docs/CONE-SHIFT.md). Only with a cone ----------
  const COARSE = [['crew', 'Crew crushes it', 'The crew runs the cone while you run the jaw.', 'The crew runs your other crusher while you run the jaw.'], ['save', 'Save it for me', 'Stone your cone can take goes on the piles, for a shift at the cone.', 'Stone your other crusher can take goes on the piles, for a shift there.'], ['sell', 'Sell it', 'The coarse stone is sold as it is.']];
  // the screens or past them: every owner of a screening plant has this choice for his days at the jaw (Career.past)
  const PASTT = 'All in one pile', pastNote = () => { const m = Object.entries(Career.outlook(save)).filter(([k]) => k !== 'armour').sort((a, b) => b[1] - a[1])[0]; return `Nothing is screened. At this gap you make ${PRODUCTS[m[0]].name}.`; };
  const pastBtn = (on) => `<button class="btn sm ${on ? 'pri' : ''}" id="tdPast" data-past="1" aria-pressed="${on}">${PASTT}</button>`;
  let tdOpen = false;
// the machine of the day by its own name, the same on the two choices, on Start shift and in the shop (it said Jaw on the button with a gyratory at the face. Ørjan, 1.1.2027)
  const runName = (at) => at !== 'cone' ? TIERS[save.tier].name : { mill: 'Hammer mill', rolls: 'Four-roll' }[Career.secKind(save)] || secOf(save.up.cone || 0).name;
  function todayHTML() {
    if (tab !== 'overview' || !save.up.sikt) return ''; const by = Career.past(save);
    const row = (t, v, opts, note) => `<button class="tdm" id="tdMore" aria-expanded="${tdOpen}"><span>${t}: <b>${v}</b></span><em>${tdOpen ? 'Close' : 'Change'}</em></button>${tdOpen ? `<div class="tds four" id="tdCoarse">${opts}</div>${note ? `<span class="tdn">${note}</span>` : ''}` : ''}`;
    if (!Career.hasCone(save)) return `<div class="today" id="today">${row('Your stone', by ? 'all in one pile' : 'screened', `<button class="btn sm ${by ? '' : 'pri'}" data-past="0" aria-pressed="${!by}">Screen it</button>${pastBtn(by)}`, by ? pastNote() : 'The screens split your stone into sizes.')}</div>`;
    const at = Career.machineToday(save), no = Career.coneNo(save), P = Career.pilesFor(save), big = Career.piles(save).filter(p => !p.fits && p.t >= 20), c = Career.coneDay(save), m = Career.coarseMode(save), crew = Career.kitOf(save, 'cone').auto;
    const pick = (k, t, d, off) => `<button class="tdb ${at === k ? 'on' : ''}" data-at="${k}" ${off ? 'aria-disabled="true"' : ''} aria-pressed="${at === k}"><b>${t}</b><span>${d}</span></button>`;
    return `<div class="today" id="today"><div class="tdr">${pick('jaw', runName('jaw'), 'Rock from the face')}${pick('cone', runName('cone'), no ? P.length || big.length ? 'Your stone is too coarse' : 'No stone yet' : `${tt(c.t)} t waits`, !!no)}</div>`
      + (at === 'cone' ? `<div class="tds" id="tdPile">${Career.piles(save).filter(p => P.some(q => q.key === p.key)).map(p => `<button class="btn sm ${p.key === P[0].key ? 'pri' : ''}" aria-pressed="${p.key === P[0].key}" data-pile="${p.key}">${PNAME[p.key]} · ${tt(p.t)} t</button>`).join('')}</div>` + (big.length ? `<span class="tdn">${big.map(p => `${tt(p.t)} t ${PNAME[p.key]}: needs ${Career.isHsi(save) ? 'HSI-1212' : CONES3[p.need]}`).join(' · ')}</span>` : '')
        : row('Coarse stone', by ? 'all in one pile' : { crew: 'the crew crushes it', save: 'saved for you', sell: 'sold as it is' }[m], COARSE.map(([k, t]) => `<button class="btn sm ${!by && m === k ? 'pri' : ''}" data-coarse="${k}" ${k === 'crew' && !crew ? 'aria-disabled="true"' : ''}>${t}</button>`).join('') + pastBtn(by), by ? pastNote() : (q => Career.coneSize(save) > 5 && q[3] || Career.said(save, q[2]))(COARSE.find(x => x[0] === m)))) + '</div>';
  }
  const setPast = (on) => { if (Career.past(save) !== on) studioEv('past-screens', { on: on ? 1 : 0 }); Career.setPast(save, on); };
  function wireToday(ov) {
    const go = () => { Career.store(save); Sound.ui('click'); renderOffice(); setTimeout(prepIdle, 300); }; if ($('tdMore')) $('tdMore').onclick = () => { tdOpen = !tdOpen; Sound.ui('click'); renderOffice(); };
    ov.querySelectorAll('[data-at]').forEach(b => b.onclick = () => { const k = b.dataset.at, no = k === 'cone' ? Career.coneNo(save) : ''; if (no) { toastNow(no, 4200, 'bad'); return; } if (k === 'cone') save.at = 'cone'; else delete save.at; go(); });
    ov.querySelectorAll('[data-pile]').forEach(b => b.onclick = () => { save.pile = b.dataset.pile; go(); });
    ov.querySelectorAll('[data-coarse]').forEach(b => b.onclick = () => { const k = b.dataset.coarse; if (k === 'crew' && !Career.kitOf(save, 'cone').auto) { toastNow(Career.coneSize(save) > 5 ? 'The crew needs feed control on the crusher. Buy it in the Shop, or run it yourself.' : Career.said(save, 'The crew needs feed control on the cone. Buy it in the Shop, or run the cone yourself.'), 4200, 'bad'); return; } save.coarse = k; Career.setPast(save, false); go(); });
    ov.querySelectorAll('[data-past]').forEach(b => b.onclick = () => { if (!tapOk()) return; setPast(b.dataset.past === '1'); go(); });
  }
  // with several jaws: which one runs today, and with which truck
  // the day runs fast, so one tip on the screen stands for many trips: said as trips × what the truck carries
  function tripText() { const c = [15, 25, 40, 60][truckFor(save)], n = Math.max(1, Math.round(lastLoadT / c)); return n + ' × ' + c + ' t'; }
  const TRUCKS = ['Tractor with trailer', 'Dump truck 25 t', 'Dump truck 40 t', 'Rigid hauler 60 t'], truckNow = () => TRUCKS[truckFor(save)];
  function jawNowHTML() { return save.jaws && Career.machineToday(save) !== 'cone' ? `<div class="jawnow" id="jawNow"><span><b>${Career.prim(save) ? 'In use' : 'Jaw in use'}: ${TIERS[save.tier].name}</b><small>${truckNow()}</small></span><button class="btn sm" id="bJawNow">Change</button></div>` : ''; }
  // the teeth have worn the gap open: said at the Start button, with the one tap that puts it right
  function gapNowHTML() { const g = Career.machineToday(save) !== 'cone' && Career.gapOff(save); return g ? `<div class="jawnow" id="gapNow"><span><b>Worn open to ${Math.round(save.css + g)} mm</b></span><button class="btn sm pri" id="bGapNow">Set back to ${save.css} mm</button></div>` : ''; }
  const splits = () => save.up.sikt && !Career.past(save);   // his jaw's stone goes through the screens today
  // in the shift: the product has become coarser than yesterday's with the same setting, because of that (lastCss: with what the wear had opened it by. No wider than it was then, as after it has been set back: something else made it coarser)
  function gapTold(main) {
    const a = PRODUCTS[save.lastMain], b = PRODUCTS[main], g = Machine.opened(save); if (sim.D.gapTold || splits() || save.up.hydro || !a || !b || !(b.top > a.top) || !(Math.abs(save.lastCss - save.css) <= g + 0.5) || g < 1.5 || save.css + g <= save.lastCss || sim.D.tonnes < Career.paceT(save) * 0.2) return;
    sim.D.gapTold = 1; notice({ title: b.name, text: [`The teeth have worn and the gap has opened to ${Math.round(save.css + g)} mm. It was set to ${save.css} mm.`], kind: 'warn', snd: 'click', ms: 9 });
  }
  // another jaw into use, and what that means for the orders he has taken
  function takeJaw(id) {
    const told = ordersLost(); if (save.tier !== id && Career.useJaw(save, id) !== 'ok') return; delete save.at; $('toast').classList.remove('show'); Sound.ui('click');   // (what he takes into use is what he runs next) tq.length = 0; tCur = null; toastNow(`${TIERS[save.tier].name} is in use from the next shift, with this truck: ${truckNow()}.`, 3400, 'good');
    told(); Career.store(save); renderOffice(); idleDo(prepIdle);
  }
  // asked before the change, told after it: orders he could fill with the jaw he had, and not with this one
  function ordersLost() {
    const can = () => save.contracts.filter(c => Career.canFinish(save, c)), was = can();
    return () => { const now = can(), n = was.filter(c => !now.includes(c)).length; if (n) toast(`${fmt.pl(n, 'order')} you have taken cannot be done with this jaw. See Orders.`, 5200, 'bad'); };
  }
  // no order in the book that can be finished: said at the Start button, with what an ordinary shift would leave
  function noOrderHTML() {
    if (Career.hasOrder(save)) return '';
    const v = Career.forecast(save), r = CURRENCIES[fmt.cur].rate, x = Math.abs(v) * r, st = Math.max(10, Math.pow(10, Math.floor(Math.log10(Math.max(1, x))) - 1)), a = kr(Math.max(st, Math.round(x / st) * st) / r);   // two figures: it is a guess
    return `<div class="noord" id="noOrd"><span>${save.contracts.length ? 'No order you can finish.' : 'No orders.'} ${v < 0 ? `You will probably lose about ${a} today.` : `You will probably make only about ${a} today.`}</span>${tab === 'orders' ? '' : '<button class="btn sm" id="bReq">See requests</button>'}</div>`;
  }
  // Orders, at the first request that can be delivered
  function goRequests() {
    Career.ensureOffer(save); Career.store(save); tab = 'orders'; renderOffice();
    const o = save.offers.find(x => !x.need && canAccept(x) && Career.canFinish(save, x)), c = o ? document.querySelector(`[data-od="${o.id}"]`) : $('hReq'), ov = $('ovMain'); if (!c) return;
    ov.scrollTop += c.getBoundingClientRect().top - ov.querySelector('.sticktop').getBoundingClientRect().bottom - 12; if (o) c.classList.add('spot');
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));   // also ' : safe in any attribute
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function meter(v, label) { const c = v > 0.5 ? '' : v > 0.25 ? 'w' : 'b'; return `<div class="row" style="justify-content:space-between"><span>${label}</span><b>${Math.round(v * 100)} %</b></div><div class="meter"><i class="${c}" style="width:${clamp(v, 0, 1) * 100}%"></i></div>`; }
  // where an order stands, for Today and for Orders alike. c: ok | do | bad; t: the few words on Today; x: the line on its card; b: [data-fix, words] of the button that puts it right.
  // o: an order he has, an offer or the tender (then: whether he can make it)
  function ordSay(k, o) {
    const mine = save.contracts.includes(o), a = k.next.act || {}, n = k.shifts < 99 ? k.shifts : 'over 60', miss = k.rows.filter(r => r.k === 'kit' && !r.ok).map(r => r.text.replace(/^Missing: /, '')), flat = k.rows.some(r => r.k === 'fi' && !r.ok);
    const S = (c, t, x, b) => ({ c, t, x: x || t, b: mine ? b : null }), have = `takes ${n} shifts, you have ${k.days}`;
    if (k.next.jaw !== undefined) return S('do', 'Needs another jaw', `Your ${TIERS[k.next.jaw].name} can do this one`, ['jaw:' + k.next.jaw, 'Use it']);
    if (k.state === 'cant') return S('bad', 'Not with this plant', k.kit && k.kit.length ? 'Needs: ' + miss.join(', ') : k.kit ? '' : 'You do not make this stone now', a.buy && ['buy:' + a.buy, 'See it ›']);
    if (k.big && k.days > 0) return S('bad', 'Too big', 'Too big: ' + have);
    if (!mine) {
      const how = a.css ? `, gap ${a.css} mm` : a.past !== undefined ? a.past ? ', all in one pile' : ', screened' : k.own ? ', at the cone' : a.sort ? ', with the grapple' : '';
      if (k.state === 'late') return S('do', 'Tight on time', k.ot ? 'Tight: work overtime to make it' : 'Tight: ' + have);
      return S('ok', 'You can make it', (k.fromStock ? 'You have it in stock' : o.frameOf ? 'You can make it' : `You can make it in ${n} shift${n === 1 ? '' : 's'}`) + how + (flat ? ', but too flat: paid 20% less' : ''));
    }
    if (a.css) { const t = a.css < save.css ? 'The gap is too wide' : 'The gap is too narrow'; return S('do', t, `${t}: ${save.css} mm`, ['css:' + a.css, `Set ${a.css} mm`]); }
    if (a.past !== undefined) return S('do', a.past ? 'Wants unscreened stone' : 'Wants screened stone', '', ['past:' + (a.past ? 1 : 0), a.past ? PASTT : 'Screen it']);
    if (a.at) return S('do', 'Made at the cone', 'The cone makes it, and its stone waits', ['at:cone', 'Run the cone']);
    if (a.sort) return S('do', 'Set the sorting grapple', '', ['sort:' + a.sort, 'Fix it']);
    if (k.days < 1) return S('bad', 'Late', `Late: costs ${kr(lateCost(o))} a day`);
    if (k.state === 'do') return Career.coarseMode(save) === 'sell' ? S('do', 'Save the coarse stone', 'Save the coarse stone for the cone, under Today') : S('do', 'Run the jaw first', 'Run the jaw first, then the cone');
    if (k.state === 'late') return S('do', 'Tight on time', k.ot ? 'Tight: work overtime to make it' : 'Tight: ' + have);
    return k.fromStock ? S('ok', 'In stock', 'In stock: delivered after the shift') : S('ok', 'On time', flat ? 'On time, but too flat: paid 20% less' : k.own ? 'On time. Keep the cone full.' : 'On time. Keep the jaw full.');
  }
  const lateCost = (o) => o.t * o.price * (o.grand ? 0.01 : 0.04);   // a day
  // the days on the cards: today counts, as in the checklist
  const dueShort = (c) => { const n = shiftsLeft(c); return n > 1 ? `${n} days left` : n === 1 ? 'Last day' : `${1 - n} day${n === 0 ? '' : 's'} late`; };
  let ovOpen = '';
  function tabOverview(el) {
    // what to do before the shift, the most important first; nothing is said when nothing is wrong
    const todo = [], W = Career.wornParts(save).filter(w => w.id !== 'gap'), g0 = gapNowHTML(), stock = Object.entries(save.stock).filter(([, t]) => t > 0.5), tot = stock.reduce((a, [, t]) => a + t, 0), g = Career.nextGoal(save);
    if (g0) todo.push(g0); if (save.jaws) todo.push(jawNowHTML()); const no = noOrderHTML(); if (no) todo.push(no.replace('noord', 'jawnow noord'));
    if (W.length || save.up.kjegle && Career.coneState(save, save.up.cone || 0) < 0.2) todo.push(`<div class="jawnow"><span><b>${W.length > 1 ? 'Parts are worn' : 'A part is worn'}</b></span><button class="btn sm pri" data-go2="workshop">Workshop</button></div>`);
    if (save.investor) todo.push(`<div class="jawnow"><span>The investor takes ${Math.round(save.investor.share * 100)}% of your income until day ${save.investor.until}.</span></div>`);
    const sv = Career.coarseMode(save) === 'save', loose = stock.reduce((a, [k, t]) => a + (sv && Career.PILE[k] ? 0 : t), 0);
    { const m = Career.month(save.day), a = Render.sunrise(m), b = Render.sunset(m), hm = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.round((h % 1) * 60)).padStart(2, '0'); if (a > 7.2 || b < 17) todo.push(`<div class="jawnow" style="background:none;border-color:var(--line)"><span>Daylight ${hm(a)}–${hm(b)}</span></div>`); }
    if (loose > Math.max(300, (save.prodAvg || 0) * 2)) todo.push('<div class="jawnow"><span>The stockpile is growing. Take more orders, or make more products.</span></div>');
    const rows = save.contracts.slice().sort((a, b) => a.due - b.due).map(c => { const q = ordSay(Career.checklist(save, c), c); return `<button class="orow" data-go2="orders"><span class="l"><b>${PRODUCTS[c.key].name}</b><em class="${q.c}">${q.t}</em></span><span class="meter"><i style="width:${clamp(c.made / c.t, 0, 1) * 100}%" class="${q.c === 'ok' ? '' : 'w'}"></i></span><span class="l s"><span>${fmt.n(Math.floor(c.made))} / ${fmt.n(c.t)} t</span><span>${dueShort(c)}</span></span></button>`; }).join('');
    el.innerHTML = `${todo.length ? `<div class="stack">${todo.join('')}</div>` : ''}
      ${rows ? `<div class="list">${rows}</div>` : ''}
      <div class="list"><button class="lrow" id="bStockO" aria-expanded="${ovOpen === 'stock'}"><span><b>Stockpile</b><small>${stock.length ? `${tt(tot)} t` : 'Empty'}</small></span><em>${stock.length ? kr(stock.reduce((a, [k, t]) => a + t * Career.spotPrice(save, k, save.day), 0)) : ''}</em></button>
        ${ovOpen === 'stock' && stock.length ? `<table class="st"><tbody>${stock.map(([k, t]) => `<tr><td>${PRODUCTS[k].name}</td><td>${tt(t)} t</td><td>${pt(Career.spotPrice(save, k, save.day))}</td></tr>`).join('')}</tbody></table>` : ''}
        <button class="lrow" data-go2="goals"><span><b>${g ? g.name : 'All goals done'}</b><small>${g ? g.how : 'A real quarry'}</small></span><em>${Career.goalsDone(save)}/${Career.goalsOf(save).length}</em></button></div>`;
    $('bStockO').onclick = () => { ovOpen = ovOpen === 'stock' ? '' : 'stock'; renderOffice(); }; goTabs(el);
  }
  const goTabs = (el) => el.querySelectorAll('[data-go2]').forEach(b => b.onclick = () => { tab = b.dataset.go2; renderOffice(); });
  // the list under More: a name, and the one number or fact that tells whether he needs to go in
  function tabMore(el) {
    const n = Career.ownCount(save), line = { bank: save.loan > 0 ? `Loan ${kr(save.loan)}` : `You can borrow ${kr(Career.loanLimit(save))}`, quarries: `You have ${n} of ${Career.QUARRIES.length}`, goals: `${Career.goalsDone(save)} of ${Career.goalsOf(save).length} done`, stats: `${tt(save.stats.totalT)} t since the start`, looks: Career.PAINTS.find(p => p.id === Career.cos(save).paint).name, hb: 'Short lessons, and words explained', set: 'Sound, language, graphics, controls' };
    el.innerHTML = `<p class="muted" style="margin:0">${esc(save.company)}${save.veteran ? ' <span class="vet" title="Played since the first version">★ Veteran</span>' : ''} · ${Career.QUARRIES[save.quarry || 0].name}</p><div class="list">${MORE.filter(([k]) => k !== 'quarries' || quarriesOn() || Career.quarryMoves(save).length).map(([k, t]) => `<button class="lrow" data-go2="${k}"><span><b>${t}</b><small>${line[k]}</small></span><em aria-hidden="true">›</em></button>`).join('')}</div>`; goTabs(el);
  }
  function tabStats(el) {
    const h = save.hist.slice(-14);
    let chart = '<p class="muted">No shifts yet. Day one starts when you press Start shift.</p>';
    if (h.length) {
      const mx = Math.max(1, ...h.map(d => d.t)), W2 = 640, H2 = 160, bw = W2 / 14;
      const mn = Math.min(0, ...h.map(d => d.net)), mxn = Math.max(1, ...h.map(d => d.net));
      chart = `<svg class="chart" viewBox="0 0 ${W2} ${H2 + 20}" role="img" aria-label="Output and result for recent days">
        ${h.map((d, i) => `<rect x="${i * bw + 4}" y="${H2 - d.t / mx * (H2 - 20)}" width="${bw - 8}" height="${d.t / mx * (H2 - 20)}" fill="#6b6457"/><text x="${i * bw + bw / 2}" y="${H2 + 16}" fill="#a59f92" font-size="13" text-anchor="middle">${d.day}</text>`).join('')}
        <polyline fill="none" stroke="#ffd000" stroke-width="3" points="${h.map((d, i) => `${i * bw + bw / 2},${H2 - (d.net - mn) / (mxn - mn) * (H2 - 30) - 10}`).join(' ')}"/>
      </svg><div class="row muted" style="font-size:max(12.5px,calc(var(--u)*18))"><span>Bars: tonnes delivered</span><span style="color:#ffd000">Line: result per day</span></div>`;
    }
    el.innerHTML = `${chart}${statsHTML()}<p class="muted">The rock here is mostly ${Career.depositName(save)}. It gets harder and wears more the deeper you go.</p>`;
  }
  function tabGoals(el) { el.innerHTML = goalsHTML(); }
  function wireMoves(el) {
    el.querySelectorAll('[data-mv]').forEach(b => { let armed = false; b.onclick = () => {
      // first tap: say what the move ends (frame agreements, the open tender) and ask again
      if (!armed) { armed = true; const lost = moveLossText(); b.textContent = lost ? 'Yes, move and end them' : 'Yes, move the company'; if (lost) { const w = document.createElement('div'); w.className = 'spec'; w.id = 'mvLoss'; w.style.color = 'var(--amber)'; w.textContent = 'Moving ends ' + lost + '.'; b.parentNode.after(w); } return; }
      const r = Career.moveQuarry(save, +b.dataset.mv); Career.store(save);
      if (r === 'ok') { studioEv('quarry', { q: save.quarry }); Sound.ui('goal'); toast('Welcome to ' + Career.QUARRIES[save.quarry].name + '. New rock, new customers, and one day a new grand project.', 4200, 'good'); }
      else toast(r === 'orders' ? 'Finish or cancel your orders first.' : 'Not enough money in the account.', 2600, 'bad');
      renderOffice(); }; });
  }
  // a grand project's title inside a sentence: 'The Ridge Rail Link: track ballast' → 'the Ridge Rail Link (track ballast)'
  const grandName = (job) => job.replace(/^The /, 'the ').replace(/: (.+)$/, ' ($1)');
  // what a move ends, in words ('' when nothing): the frame agreements with the weeks still to come, and the open tender
  function moveLossText() {
    const L = Career.moveLosses(save), out = L.frames.map(f => `the frame agreement with ${f.cust} (${f.left} week${f.left === 1 ? '' : 's'} left, no bonus)`);
    if (L.tender) out.push(L.tender.bid ? `your bid on the ${L.tender.cust} tender` : `the open tender from ${L.tender.cust}`);
    return out.length > 1 ? out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1] : out[0] || '';
  }
  function quarriesHTML() {
    const mv = Career.quarryMoves(save); if (!mv.length) return '';
    const lost = moveLossText(), n = save.contracts.length;
    return `<h3>New quarries</h3><p class="muted">Your name is made. Landowners offer you the rights to new quarries. You take the machines, the stockpile and your reputation with you; moving costs money, and you cannot have active orders when you go.${Career.ek(save) > 1 ? ' You can also buy a quarry and keep this one running under a manager: see Quarries.' : ''}</p>
      ${mv.map(({ i, q }) => `<div class="card"><div class="t">${q.name}</div><div class="d">${q.desc}</div><div class="spec">Prices ×${q.price.toFixed(2)} · market ×${q.demand.toFixed(2)} · haulage ×${q.haul.toFixed(2)} · its own grand project: ${esc(grandName(q.grand.job))}</div>
        <div class="row"><button class="btn sm pri" data-mv="${i}" ${save.money < Career.moveCost(save, q) || n ? 'disabled' : ''}>Move here · ${kr(Career.moveCost(save, q))}</button></div>${n ? `<div class="spec">Finish or cancel your ${n === 1 ? 'active order' : n + ' active orders'} first${save.contracts.some(c => c.frame) ? ' (a frame agreement week counts)' : ''}.</div>` : save.money < Career.moveCost(save, q) ? '<div class="spec">Not enough money in the account.</div>' : ''}</div>`).join('')}
      ${lost && !n ? `<p class="muted">Moving ends ${esc(lost)}.</p>` : ''}`;
  }
  // ---------- the company's quarries: the one you run, the ones under a manager, and the ones for sale (econ 6) ----------
  function quarriesOn() { return !!save && Career.ek(save) > 1; }   // from the first day: what is missing is listed there
  // a small picture of each quarry: the benches in the colour of its rock, and what stands around it
  function quarryArt(i, s, dim) {
    const dep = Career.deposit(s); let t = 0, c = [0, 0, 0]; for (const k in dep) { const m = MATS[k]; if (!m || m.soil || m.steel) continue; c = c.map((v, j) => v + (m.base[j] * 0.6 + m.fresh[j] * 0.4) * dep[k]); t += dep[k]; }
    c = c.map(v => v / (t || 1)); if (i === 3) c = c.map(v => v * 0.62); if (i === 1) c = [c[0] * 1.06, c[1] * 0.99, c[2] * 0.97];
    const col = (k) => `rgb(${c.map(v => Math.round(Math.max(0, Math.min(255, v * k)))).join(',')})`, L = Career.siteLook(save, i).tier, R = [['#8fb4d6', '#dfe8ec'], ['#7f9cbd', '#e6ebee'], ['#78add0', '#e4eef0'], ['#8a90a0', '#d8cfc4']][i];
    const back = [
      '<path d="M0 62 70 38 130 52 210 30 300 54 390 36 480 56 640 40V90H0z" fill="#8b9a93"/>',
      '<path d="M0 60 60 26 96 44 158 8 214 46 262 22 330 50 402 12 470 48 540 24 640 56V90H0z" fill="#6d7f95"/><path d="M158 8 136 24 150 22 160 30 172 20 182 26zM402 12 380 26 396 24 408 32 420 22 430 26zM60 26 46 34 60 34 74 36zM540 24 526 32 542 32 556 34z" fill="#f2f5f7"/>',
      '<rect y="50" width="640" height="40" fill="#3f7690"/><path d="M0 58H640M40 66H600M0 74H640" stroke="#6ea2b6" stroke-width="2" stroke-dasharray="46 22"/><path d="M420 54h118l-12 14H436zM452 54V40h26v14M500 54V34h8v20" fill="#a33b2c"/><path d="M60 58V20h7v38M60 24h62M60 24 40 34M120 24v14" stroke="#e0a21d" stroke-width="5" fill="none"/>',
      '<path d="M0 58 90 34 180 42 260 16 380 12 470 34 560 30 640 50V90H0z" fill="#4d5361"/><path d="M260 16 380 12 372 24 300 26z" fill="#626a7a"/>'][i];
    const bench = [0, 1, 2].map(j => { const y = 74 + j * 24, x = 46 - j * 23; return `<path d="M${x} ${y} H640 V${y + 24} H${x - 23} z" fill="${col(0.98 - j * 0.1)}"/><path d="M${x} ${y} H640 v5 H${x - 5}z" fill="${col(1.28 - j * 0.06)}"/>` + Array.from({ length: 13 }, (_, k) => `<path d="M${x + 20 + ((k * 47 + j * 29 + i * 13) % 13) * 45} ${y + 6}v${10 + (k * 7) % 9}" stroke="${col(0.72)}" stroke-width="3"/>`).join(''); }).join('');
    const h = 26 + L * 9, pc = TIERS[L].paint[0].join(','), x0 = 300;   // the plant: its crusher grows with the size bought, a secondary stands beside it
    const plant = `<path d="M${x0} 146h${h}l6 ${-h}h${-h * 0.8}z" fill="rgb(${pc})"/><circle cx="${x0 + 3}" cy="${146 - h * 0.62}" r="${h * 0.34}" fill="#26282b"/><circle cx="${x0 + 3}" cy="${146 - h * 0.62}" r="${h * 0.13}" fill="rgb(${pc})"/><path d="M${x0 + h * 0.5} ${146 - h}l${h * 1.3} -8v9l${-h * 1.3} 8z" fill="#d9a21c"/><path d="M${x0 - 4} 144 230 ${120 - L * 3}" stroke="#2c2e31" stroke-width="5"/><path d="M${190 - L * 6} 146 230 ${122 - L * 3} ${270 + L * 4} 146z" fill="${col(0.8)}"/>`
      + (s.up.kjegle || s.up.hsi ? `<path d="M126 146l6 -${22 + (s.up.cone || 0) * 6}h26l6 ${22 + (s.up.cone || 0) * 6}z" fill="#8d979c"/><path d="M130 ${122 - (s.up.cone || 0) * 6}h30l-7 -9h-16z" fill="#e0a21d"/>` : '') + (s.up.rail ? '<path d="M420 146h200" stroke="#b9bec2" stroke-width="4"/><path d="M440 142l4 -20h64l4 20zM524 142l4 -20h64l4 20z" fill="#8c4a33"/>' : '') + Array.from({ length: s.up.lines || 0 }, (_, k) => `<path d="M${470 + k * 74} ${k ? 74 : 98}h22v-20h-22zm-20 -14h20v-7h-20z" fill="${k ? '#4a7a54' : '#3a6896'}"/>`).join('');
    return `<svg viewBox="0 0 640 152" style="display:block;width:100%;border-radius:calc(var(--u)*6)${dim ? ';filter:saturate(.45) brightness(.75)' : ''}" role="img" aria-label="${Career.QUARRIES[i].name}"><defs><linearGradient id="qs${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R[0]}"/><stop offset=".6" stop-color="${R[1]}"/></linearGradient></defs><rect width="640" height="152" fill="url(#qs${i})"/>${back}<path d="M46 74H640V152H0V98z" fill="${col(0.9)}"/>${bench}<rect y="146" width="640" height="6" fill="${col(0.62)}"/>${dim ? '' : plant}</svg>`;
  }
  const pctOf = (v) => (v >= 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '%';
  function quarryFacts(q) {   // its character in a few words; what is as at home is left out
    const o = []; if (q.price !== 1) o.push(`Prices ${pctOf(q.price)}`); if (q.demand !== 1) o.push(`Market ${pctOf(q.demand)}`); if (q.haul !== 1) o.push(`Haulage ${pctOf(q.haul)}`); return o.map(x => `<span>${x}</span>`).join('');
  }
  function plantText(s) {
    const up = s.up, o = [TIERS[s.tier].name]; if (up.kjegle) o.push(up.cone > 2 ? Career.secName(s) : up.cone ? ['', '250 kW cone', '600 kW cone'][up.cone] : 'cone crusher'); else if (up.hsi) o.push('impact crusher'); else if (up.sikt) o.push('screening plant'); if (up.lines) o.push(up.lines + 1 + ' lines'); return o.join(', ');
  }
  function tabQuarries(el) {
    if (!quarriesOn()) { el.innerHTML = quarriesHTML(); wireMoves(el); return; }
    const here = save.quarry || 0, M = Career.MANAGERS, mine = Career.managed(save), sale = Career.quarriesForSale(save), pay = mine.reduce((a, x) => a + x.pay, 0), needs = Career.needsForQuarry(save), can = Career.developed(save) || mine.some(x => x.site.dev), myPay = Career.netAvg(Career.estateOf(Object.assign({}, save)).net);   // (a copy: looking changes nothing)
    const crew = (i, lv) => { const n = M[lv + 1], p = n && Career.managerPrice(save, i); return n ? `<button class="btn sm ${save.money >= p ? 'pri' : ''}" data-mgr="${i}" ${save.money >= p ? '' : 'disabled'}>${n.name} (${Math.round(n.share * 100)}%) · ${kr(p)}</button>` : ''; };
    const lvH = save.estate ? save.estate.mgr || 0 : 0;
    el.innerHTML = `
      ${mine.length ? `<div class="card goalbox"><span class="lab">Your quarries: ${mine.length + 1} of ${Career.QUARRIES.length}</span><div class="t">Your managers earn ${kr(pay)} a day</div><div class="d">It is paid with every shift you work, wherever you work it.</div></div>`
        : `<div class="card goalbox"><span class="lab">Your quarries: 1 of ${Career.QUARRIES.length}</span><div class="t">${can ? 'Ready for a second quarry' : 'A second quarry'}</div><div class="d">Buy one and build it up. A manager keeps this one running and pays you a share of what you earn here yourself. You can change place any day.</div>${can ? '' : `<div class="lab">What it takes first</div><div class="needs">${needs.map(([n, d]) => `<div class="${d ? 'y' : ''}">${d ? '✓' : '○'} ${cap(n)}</div>`).join('')}</div>`}</div>`}
      <h3>You run this one</h3>
      <div class="card qc on">${quarryArt(here, save)}<div class="hd"><div><div class="t">${Career.QUARRIES[here].name}</div><div class="d">${plantText(save)}</div></div><span class="chip run">You are here</span></div>
        <div class="spec">Mostly ${Career.depositName(save)}${myPay > 0 ? ` · you earn about ${kr(myPay)} a day here` : ''}${Career.QUARRIES[here].known ? `<br>${Career.QUARRIES[here].known}` : ''}</div>
        <div class="d">When you work at another quarry: <b>${M[lvH].name.toLowerCase()}, ${Math.round(M[lvH].share * 100)}%</b> of that${myPay > 0 ? `, about ${kr(myPay * M[lvH].share)} a day` : ''}.</div>${can || mine.length ? `<div class="row">${crew(here, lvH)}</div>` : ''}</div>
      ${mine.length ? `<h3>Under a manager</h3>${mine.map(({ i, site, pay }) => { const v = Career.siteLook(save, i), n = site.contracts.length; return `<div class="card qc">${quarryArt(i, v)}<div class="hd"><div><div class="t">${Career.QUARRIES[i].name}</div><div class="d">${plantText(site)}</div></div><div style="text-align:right;flex-shrink:0"><b class="qpay">${pay > 0 ? kr(pay) : '$0'}</b><div class="spec">a day</div></div></div>
        <div class="spec">Mostly ${Career.depositName(v)} · ${M[site.mgr || 0].name.toLowerCase()}, ${Math.round(M[site.mgr || 0].share * 100)}%${n ? ` · ${fmt.pl(n, 'order')} waiting for you` : ''}${Career.QUARRIES[i].known ? `<br>${Career.QUARRIES[i].known}` : ''}</div>
        ${(site.net || []).length < 10 ? `<div class="spec" style="color:var(--amber)">${pay > 0 ? 'It earns little yet: work more shifts there and build it up.' : 'It earns nothing yet: work there yourself and build it up.'}</div>` : ''}
        <div class="row"><button class="btn sm ${mine.length && pay <= 0 ? 'pri' : ''}" data-go="${i}">Work here yourself</button>${crew(i, site.mgr || 0)}</div></div>`; }).join('')}` : ''}
      ${sale.length ? `<h3>For sale</h3>${sale.map(({ i, q }) => { const p = Career.buyPrice(save, i); return `<div class="card qc">${quarryArt(i, Career.siteLook(save, i), !can)}<div class="t">${q.name}</div><div class="qf">${quarryFacts(q)}</div><div class="d">${i ? q.desc : 'Where it all started. The rights are for sale again.'}</div><div class="spec">${q.known ? q.known + '<br>' : ''}Comes with: ${q.plant}</div>
        <div class="row"><button class="btn sm ${can && save.money >= p ? 'pri' : ''}" data-qb="${i}" ${can && save.money >= p ? '' : 'disabled'}>Buy · ${kr(p)}</button>${!can ? '<span class="spec">Build up your first quarry first</span>' : save.money < p ? `<span class="spec">${kr(p - save.money)} short</span>` : ''}</div></div>`; }).join('')}` : ''}
      ${quarriesHTML()}
      <p class="muted">Each quarry has its own machines, stockpile and orders. Money, loan and reputation belong to the company. When you leave a quarry its orders wait: the deadlines move by the days you are away. A manager's share follows your last ${20} shifts there.</p>`;
    const twice = (b, text, fn) => { let armed = false; b.onclick = () => { if (!tapOk()) return; if (!armed) { armed = true; b.textContent = text; b.classList.add('pri'); return; } fn(); }; };
    wireMoves(el);
    el.querySelectorAll('[data-qb]').forEach(b => twice(b, 'Yes, buy it', () => { const i = +b.dataset.qb, r = Career.buyQuarry(save, i); Career.store(save); if (r === 'ok') { studioEv('quarry-buy', { q: i, money: Math.round(save.money) }); Sound.ui('goal'); toast(Career.QUARRIES[i].name + ' is yours. Tap Work here yourself to start building it up.', 4600, 'good'); goalsTick(null); } else toast('Not enough money in the account.', 2400, 'bad'); renderOffice(); }));
    el.querySelectorAll('[data-go]').forEach(b => { const i = +b.dataset.go; twice(b, 'Yes, go to ' + Career.QUARRIES[i].name, () => { const r = Career.switchQuarry(save, i); Career.store(save); if (r === 'ok') { studioEv('quarry-go', { q: i }); Sound.ui('shiftStart'); toast('Welcome to ' + Career.QUARRIES[i].name + '. ' + Career.QUARRIES[here].name + ' is with its manager now.', 3600, 'good'); Render.prewarm(save, Career.weather(save, save.day)); goalsTick(null); $('ovMain').scrollTop = 0; } renderOffice(); }); });
    el.querySelectorAll('[data-mgr]').forEach(b => b.onclick = () => { if (!tapOk()) return; const i = +b.dataset.mgr, r = Career.hireManager(save, i); Career.store(save); if (r === 'ok') { studioEv('quarry-crew', { q: i }); Sound.ui('cash'); toast('Hired at ' + Career.QUARRIES[i].name + '.', 2200, 'good'); } renderOffice(); });
  }
  // one order, the same for those he has, the offers and the tender: product and tonnes, (how far), customer and days, and ONE line with what matters
  const fiTag = (o) => o.fi ? ` <small>FI ≤ ${o.fi}</small>` : '', gName = (o) => o.grand ? '<div class="lab">★ Grand project</div>' : '';
  function orderCard(o, right, sub, say, btns, { meter = '', more = '', attr = `data-od="${o.id}" role="button" tabindex="0"` } = {}) {
    return `<div class="card oc${attr.includes('data-od') ? ' tap' : ''}${o.grand ? ' grand' : ''}" ${attr}>${gName(o)}<div class="ol"><b>${PRODUCTS[o.key].name}${fiTag(o)}</b><b>${right}</b></div>${meter}<div class="ol os"><span>${esc(o.cust)}</span><span>${sub}</span></div>${say ? `<div class="ol on"><span class="${say.c}">${esc(say.x)}</span>${btns}</div>` : ''}${more}</div>`;
  }
  // the week of a weekly agreement: in the order's own name (Career.framesTick)
  const weekOf = (c) => { const m = /week (\d+) of (\d+)$/.exec(c.job); return m ? `Week ${m[1]} of ${m[2]}` : 'Weekly'; };
  function mineHTML(c) {
    const q = ordSay(Career.checklist(save, c), c);
    return orderCard(c, `${fmt.n(Math.floor(c.made))} / ${fmt.n(c.t)} t`, (c.frame ? weekOf(c) + ' · ' : '') + dueShort(c), q, q.b ? `<button class="btn sm pri" data-fix="${q.b[0]}">${q.b[1]}</button>` : '<em>Details</em>', { meter: `<div class="meter"><i style="width:${Math.min(100, c.made / c.t * 100)}%" class="${q.c === 'ok' ? '' : 'w'}"></i></div>` });
  }
  function overSpot(o) { const p = Math.round((o.price / Career.spotPrice(save, o.key, save.day) - 1) * 100); return p > 0 ? `pays ${p}% over spot` : p < 0 ? `pays ${-p}% under spot` : 'pays spot price'; }
  // Accept is always there, as before; yellow when he can make it, plain when it is tight or he cannot
  function offerHTML(o) {
    const k = Career.checklist(save, o), q = ordSay(k, o);
    return orderCard(o, `${fmt.n(o.t)} t · ${kr(o.t * o.price)}`, `${o.frameOf ? `${o.frameOf.weeks} weeks` : `${o.days + 1} days`} · ${overSpot(o)}`, q, `<span class="ob"><button class="btn sm" data-dec="${o.id}" aria-label="Decline">No</button><button class="btn sm${q.c === 'ok' ? ' pri' : ''}" data-acc="${o.id}" ${!canAccept(o) ? 'disabled' : ''}>${o.grand ? 'Accept all 3' : o.frameOf ? 'Sign' : 'Accept'}</button></span>`);
  }
  function tabOrders(el) {
    const held = Career.bookHeld(save), max = Career.bookMax(save), between = (save.frames || []).filter(f => f.left > 0 && !save.contracts.some(c => c.frame === f.id));   // a weekly agreement between two weeks
    el.innerHTML = `
      <div class="ogr"><h3>Yours, ${Career.bookUsed(save)} of ${max}${held ? ' · 1 place held for your tender bid' : ''}</h3>
      ${save.contracts.map(mineHTML).join('') || (between.length ? '' : '<p class="muted">No orders. Without one you sell at spot price, and demand is limited.</p>')}
      ${between.map(f => orderCard(f, `${fmt.n(f.tw)} t`, `Week ${f.week + 1} of ${f.weeks} · ${pt(f.price)}`, { c: 'ok', x: `The next week starts on day ${f.next}` }, '', { attr: '', more: `<div class="os">${f.done} of ${f.weeks} weeks delivered · 5% bonus when all are in · a week three days late ends the agreement</div>` })).join('')}</div>
      ${tenderHTML()}
      <div class="ogr"><h3 id="hReq">Offers today</h3>
      ${Career.bookFull(save) && save.offers.some(o => !o.grand && !o.frameOf) ? `<p class="muted">Order book full (${max}/${max}): finish or cancel an order${held ? ', or withdraw your tender bid,' : ''} to accept a new one.</p>` : ''}
      ${save.offers.map(offerHTML).join('') || '<p class="muted">No new requests today.</p>'}</div>
      ${save.lastMain ? `<p class="os">Last shift you made mostly ${PRODUCTS[save.lastMain].name}.</p>` : ''}
      <button class="lnk" id="bHowTo">How orders work ›</button>`;
    $('bHowTo').onclick = () => howTo(el, () => { tabOrders(el); $('ovMain').scrollTop = 0; });
    if ($('tender')) $('tender').onclick = (e) => { if (e.target.closest('button')) return; tenderOpen = !tenderOpen; renderOffice(); };
    wireNeeds(el, () => renderOffice());
    el.querySelectorAll('[data-od]').forEach(c => c.onclick = (e) => { if (e.target.closest('button')) return; orderDetail(el, +c.dataset.od); });
    el.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { if (!tapOk()) return; if (Career.acceptOffer(save, +b.dataset.acc) === 'ok') { save.goals.flags.order = 1; Sound.ui('click'); } Career.store(save); goalsTick(null); renderOffice(); });
    el.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { Career.declineOffer(save, +b.dataset.dec); Career.store(save); renderOffice(); });
    el.querySelectorAll('[data-bid]').forEach(b => b.onclick = () => { if (!tapOk()) return; const k = b.dataset.bid === 'none' ? null : b.dataset.bid, r = Career.placeBid(save, k);
      if (r === 'full') { toast('Order book full: finish or cancel an order to bid.', 2600, 'bad'); return; }
      Career.store(save); Sound.ui('click'); studioEv('tender-bid', { b: b.dataset.bid }); renderOffice(); });
  }
  const lastFI = () => save.lastFI || null;
  // Deadlines: an order is due on day c.due and counts as delivered on time if it is filled by the end of that day's
  // shift (Career.endDay), so an order taken today with o.days has o.days + 1 shifts, today included. Every place that
  // shows a deadline says it that way.
  const shiftsLeft = (c) => c.due - save.day + 1;
  function dueLeft(c) { const n = shiftsLeft(c); return n < 1 ? `late by ${1 - n} working day${1 - n > 1 ? 's' : ''}` : n === 1 ? 'due today: the last shift' : `${n} working days left, today included`; }
  // order book: four ordinary orders; the grand project and frame agreements (at most two) come on top
  function canAccept(o) { return o.grand ? true : o.frameOf ? (save.frames || []).length < 2 : !Career.bookFull(save); }
  let tenderOpen = false;
  function tenderHTML() {
    const T = save.tender; if (!T) return '';
    const full = !T.bid && Career.bookFull(save), o = { cust: T.cust, key: T.key, t: T.t, days: T.days, made: 0 }, q = ordSay(Career.checklist(save, o), o);   // a bid needs a free place in the order book
    const more = `<div class="bids">${Career.BIDS.map(b => `<button class="btn sm two${T.bid === b.k ? ' on' : ''}" data-bid="${b.k}" aria-pressed="${T.bid === b.k}" ${full ? 'disabled' : ''}>${pt(Math.round(T.base * b.m))}<small>${b.name} · ${Math.round(Career.bidChance(save, b.k) * 100)}%</small></button>`).join('')}</div>`
      + (full ? '<div class="os do" id="bidFull">Order book full: finish or cancel an order to bid.</div>' : T.bid ? '<div class="ol on"><span class="os">Your bid is in. It holds a place in your order book until the result comes after the shift.</span><button class="btn sm" data-bid="none">Withdraw bid</button></div>' : '<div class="os">Tap a price to bid. The % is your chance to win.</div>')
      + (tenderOpen ? `<div class="os">${esc(T.job)}</div><div class="os">If you win, it is due on day ${T.closes + 1 + T.days}: ${T.days + 1} working days, starting tomorrow. The buyer's guide price is ${pt(T.base)}: bid lower and you are more likely to win.</div>` : '');
    return `<div class="ogr"><h3>Tender, open until this shift ends</h3>${orderCard(o, `${fmt.n(T.t)} t · ${kr(T.t * T.base)}`, `${T.days + 1} days if you win`, q, `<em>${tenderOpen ? 'Close' : 'Details'}</em>`, { more, attr: `id="tender" role="button" tabindex="0" aria-expanded="${tenderOpen}"` })}</div>`;
  }
  // ---------- what an order needs: the checklist from Career.checklist, green or red, with a button that fixes it ----------
  function needsHTML(k) {
    const btn = (a) => !a ? '' : `<button class="btn sm" data-fix="${a.at ? 'at:' + a.at : a.buy ? 'buy:' + a.buy : a.css ? 'css:' + a.css : a.past !== undefined ? 'past:' + (a.past ? 1 : 0) : 'sort:' + a.sort}">${a.at ? Career.said(save, 'Run the cone') : a.buy ? 'See it ›' : a.css ? 'Set ' + a.css + ' mm' : a.past !== undefined ? a.past ? PASTT : 'Screen it' : 'Fix it'}</button>`;
    return `<div class="need"><div class="lab">What you need</div>${k.rows.map(r => `<div class="nr ${r.ok ? 'ok' : 'no'}"><i aria-label="${r.ok ? 'in order' : 'missing'}">${r.ok ? '✓' : '✕'}</i><span>${esc(r.text)}</span>${btn(r.act)}</div>`).join('')}
      <div class="nx"><b>Next</b><span>${esc(k.next.text)}</span></div>${k.next.jaw !== undefined ? `<div class="row"><button class="btn sm pri" data-fix="jaw:${k.next.jaw}">Use the ${TIERS[k.next.jaw].name}</button></div>` : ''}</div>`;
  }
  function wireNeeds(el, redraw) {
    el.querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { if (!tapOk()) return; if (b.dataset.fix === 'at:cone') { save.at = 'cone'; Career.store(save); Sound.ui('click'); renderOffice(); return; }
      const [a, v] = b.dataset.fix.split(':'); studioEv('order-fix', { k: b.dataset.fix });
      if (a === 'buy') { Sound.ui('click'); goShop(v); return; }
      if (a === 'jaw') { takeJaw(+v); return; }
      if (a === 'past') { setPast(v === '1'); Career.store(save); Sound.ui('click'); renderOffice(); return; }
      if (a === 'css') { Career.setCss(save, +v); toast(save.up.hydro ? `Gap set to ${v} mm.` : `Shims changed: CSS ${v} mm.`, 2400, 'good'); } else { save.armourSort = v; toast('The sorting grapple is on.', 2400, 'good'); }
      Sound.ui('click'); Career.store(save); redraw(); });
  }
  // the Shop, in the group of one item, unfolded and scrolled to it, and it blinks. list: only shown among the others (he comes to choose between his jaws)
  function goShop(id, list) {
    if (FINE[id] && Career.fineOpen()) return goShop(FINE[id].id, list); if (FINE_IDS.includes(id) && !Career.fineOpen()) return goShop(id.slice(0, -1), list);
    if (Career.PRIM_T[id] && Career.offer(save, 'T' + Career.PRIM_T[id]).state !== 'soon') return goShop('T' + Career.PRIM_T[id], list);   // (for sale: a row of its own among the jaws)
    const soon = Career.offer(save, id).state === 'soon'; if (soon && HSI_IDS.includes(id)) id = 'hsi'; else if (soon && id === 'hsi') return goShop('hsi1', list);   // (the three sizes have one card while they are coming soon, and rows of their own after that)
    tab = 'equipment'; shopG = shopGroup(id); shopOpen = list ? '' : id; if (soon || SOON.some(x => x[0] === id)) shopFold = 'soon'; renderOffice();
    const c = document.querySelector(`#tabBody [data-item="${id}"]`), ov = $('ovMain'); if (!c) return;
    ov.scrollTop += c.getBoundingClientRect().top - ov.querySelector('.sticktop').getBoundingClientRect().bottom - 12; c.classList.add('spot');
  }
  // the handbook's page on orders
  function howTo(el, back) {
    const ex = `<div class="need"><div class="lab">What you need</div>
      <div class="nr ok"><i>✓</i><span>You have the equipment</span></div><div class="nr no"><i>✕</i><span>Gap (CSS) 90 mm makes Crusher run 0/120. Set it to 70 mm</span></div><div class="nr ok"><i>✓</i><span>300 t left: about 2 shifts</span></div><div class="nr ok"><i>✓</i><span>4 shifts left, today included</span></div></div>`;
    el.innerHTML = `<button class="btn sm odback" id="bOdBack">‹ Back</button><h2>Contracts: how to</h2>
      <ol class="how"><li><b>Read the last line of the order.</b> Green is fine. If something is wrong, it says what, often with a button that puts it right. Tap the order for the whole checklist.</li>
        <li><b>Accept only green ones at first.</b> Tap Accept under Orders. You can hold four.</li>
        <li><b>Set the gap (CSS).</b> It decides the stone size: smaller gap, finer product. Finer than asked is fine, coarser is not.</li>
        <li><b>Crush.</b> There is nothing to deliver by hand. After each shift the right product goes to your orders by itself, from the top of the list.</li>
        <li><b>Watch the deadline.</b> Late costs 4% a day, and three days late cancels the order. Overtime counts for the same day.</li></ol>
      <h3>Example</h3><div class="card"><div class="t">County Highways</div><div class="row" style="justify-content:space-between"><span>Crusher run 0/90</span><b>300 t</b></div>${ex}
        <div class="d">0/90 means stones up to 90 mm. At 90 mm this crusher makes 0/120: too coarse. Set 70 mm, crush two normal shifts, and it is delivered.</div></div>
      <h3>Good to know</h3>
      <div class="card"><div class="d"><b>A screening plant changes what you sell.</b> 0/63 to 0/250 are then split into 0/32, 32/63 and 63/120. A cone crusher turns those into chippings. For a shift of 0/63 to 0/250, choose All in one pile at the Start button.</div>
        <div class="d"><b>FI</b> is how flat the chippings are. Too flat is paid 20% less, but still counts.</div></div>`;
    const st = document.querySelector('#ovMain .sticktop'); $('bOdBack').style.top = (st ? st.offsetHeight : 0) + 'px'; $('bOdBack').onclick = back; $('ovMain').scrollTop = 0;
  }
  // one order in full: what you need for it first, then the terms
  function orderDetail(el, id) {
    const c = save.contracts.find(x => x.id === id), o = c || save.offers.find(x => x.id === id);
    if (!o) { tabOrders(el); return; }
    const P = PRODUCTS[o.key], k = Career.checklist(save, o);
    const spot = Career.spotPrice(save, o.key, save.day), val = o.t * o.price, f = c && (save.frames || []).find(x => x.id === c.frame);
    const range = P.top ? `0–${P.top} mm, unscreened (top size D95 ≤ ${P.top} mm)` : P.spec;
    el.innerHTML = `
      <button class="btn sm odback" id="bOdBack">‹ Orders</button>
      <div class="card oc${o.grand ? ' grand' : ''}">${gName(o)}<div class="ol"><b class="t">${P.name}${fiTag(o)}</b><b>${c ? fmt.n(Math.floor(c.made)) + ' / ' : ''}${fmt.n(o.t)} t</b></div>
        <div class="os"><span>${esc(o.cust)}</span> · <span>${esc(o.job)}</span></div>
        ${needsHTML(k)}</div>
      ${!c ? `<div class="row"><button class="btn${ordSay(k, o).c === 'ok' ? ' pri' : ''}" id="bOdAcc" ${!canAccept(o) ? 'disabled' : ''}>${o.grand ? 'Accept the ' + Career.grandInfo(save).short + ' (all 3 lots)' : o.frameOf ? 'Sign the frame agreement' : 'Accept order'}</button><button class="btn" id="bOdDec">Decline</button></div>` : ''}
      <h3>The order</h3>
      <div class="card">
        <div class="ledger"><span>Grading</span><span>${range}</span>
        <span>Price</span><span>${pt(o.price)} · spot today ${pt(spot)}</span><span>Order value</span><span>${kr(val)}</span>
        <span>Deadline</span><span>${c ? 'day ' + c.due + (c.due < save.day ? ' (late: a penalty every day)' : ' (' + dueLeft(c) + ')') : o.frameOf ? `${tt(o.frameOf.tw)} t every week for ${o.frameOf.weeks} weeks` : `day ${save.day + o.days} if you accept today (${o.days + 1} working days, today included)`}</span>
        ${o.fi ? `<span>Shape</span><span>Flakiness index FI ≤ ${o.fi}${lastFI() ? ' (your last chippings: FI ' + lastFI() + ')' : ''}. Flakier chippings are paid 20% less.</span>` : ''}
        <span>If late</span><span>${o.grand ? kr(lateCost(o)) + ' per day per lot; the consortium waits, but your reputation drops' : kr(lateCost(o)) + ' per day; cancelled after 3 days late, and your reputation drops'}</span></div>
        ${f ? `<div class="spec">${f.done} of ${f.weeks} weeks delivered · 5% bonus when all are in · a week three days late ends the agreement</div>` : ''}</div>
      ${c ? (() => { const T = Career.cancelTerms(save, id); return `<h3>Cancel</h3><div class="card"><div class="d">${T.fee ? `The customer charges ${kr(T.fee)} (10% of what is still undelivered)${T.set.length > 1 ? ' for all three lots' : ''}, and your reputation drops by ${T.rep}.` : 'You took it today and nothing is delivered yet: cancelling is free.'}${c.grand ? ` The ${Career.grandInfo(save).short} is cancelled as a whole; ${esc(Career.grandInfo(save).cust)} asks again in ten days.` : ''} What you have already delivered stays paid.</div><div class="row"><button class="btn sm" id="bOdCan" style="border-color:var(--red)">${c.grand ? 'Cancel the ' + Career.grandInfo(save).short : 'Cancel order'}</button></div></div>`; })() : ''}

      <p class="muted">Estimates come from your average output and last shift's grading. Rock type, worn plates and how full you keep the jaw change it a little.</p>`;
    $('bOdBack').onclick = () => tabOrders(el); I18N.flush();
    { const st = document.querySelector('#ovMain .sticktop'), bb = $('bOdBack'); if (st && bb) bb.style.top = st.offsetHeight + 'px'; }   // stays on screen under the money and the tabs
    wireNeeds(el, () => orderDetail(el, id));
    if ($('bOdAcc')) $('bOdAcc').onclick = () => { if (!tapOk()) return; if (Career.acceptOffer(save, id) === 'ok') { save.goals.flags.order = 1; Sound.ui('click'); } Career.store(save); goalsTick(null); renderOffice(); };
    if ($('bOdDec')) $('bOdDec').onclick = () => { Career.declineOffer(save, id); Career.store(save); renderOffice(); };
    if ($('bOdCan')) { let armed = false; $('bOdCan').onclick = () => {
      if (!armed) { armed = true; $('bOdCan').textContent = 'Yes, cancel it'; $('bOdCan').classList.add('pri'); Sound.ui('click'); return; }
      const T = Career.cancelContract(save, id); Career.store(save); studioEv('order-cancel', { fee: T ? T.fee : 0, grand: !!(c && c.grand) });
      toast(T && T.fee ? `Order cancelled. ${kr(T.fee)} paid to the customer.` : 'Order cancelled.', 2800); renderOffice(); }; }
    el.scrollIntoView && el.parentElement && (el.parentElement.scrollTop = 0);
  }
  function wearBars(arr) { if (!arr) return '<p class="muted">Unknown until the first shift.</p>'; return `<div class="wear" aria-label="Wear per tooth, top on the left">${arr.map(w => `<i style="height:${clamp(1 - w, 0.02, 1) * 100}%;background:${w > 0.75 ? '#e1412a' : w > 0.45 ? '#ffd000' : '#8fc46a'}"></i>`).join('')}</div>`; }
  // ---------- rows that open: a name, one fact and one button; a tap on the name opens the explanation and the other choices. One open at a time ----------
  let wsOpen = '', setOpen = '';
  const lineBtn = (at, k, open, body, cls = '') => `<button class="wsl ${cls}" data-${at}="${k}" aria-expanded="${open}">${body}</button>`;
  const partRow = (k, name, v, state, cls, btn, more) => `<div class="wsr${btn ? '' : ' one'}" id="ws_${k}">${lineBtn('ws', k, wsOpen === k, `<span class="l"><b>${name}</b><span class="st ${cls}">${state}</span></span>${v === null ? '' : `<span class="meter"><i class="${cls === 'due' ? v < 0.25 ? 'b' : 'w' : ''}" style="width:${clamp(v, 0, 1) * 100}%"></i></span>`}`)}${btn}</div>${wsOpen === k ? `<div class="wsx">${more}</div>` : ''}`;
  const lineRow = (k, name, now, more, em) => { const on = wsOpen === k; return `${lineBtn('ws', k, on, `<span><b>${name}</b><small>${now}</small></span><em>${on ? 'Close' : em || 'Change'}</em>`, 'lrow')}${on ? `<div class="wsx">${more}</div>` : ''}`; };
  const partBtn = (id, t, price, now, off) => `<button class="btn sm two ${now ? 'pri' : ''}" id="${id}" ${off ? 'disabled' : ''}><span>${t}</span>${price ? `<small>${kr(price)}</small>` : ''}</button>`;
  function tabWorkshop(el) {
    const T = TIERS[save.tier], t = save.tier, PR = Career.prim(save), pct = (v) => Math.round(v * 100) + ' %';
    // the same forecast as the order checklist (Career.outlook), so the two never disagree
    // the orders beside the gap: what each needs, and whether it gets it now (Ørjan, 29.12.2026: hard to know what to set)
    const needs = Career.gapNeeds(save), gapBar = () => { const q = needs[0], [a, b] = T.css, p = (v) => (v - a) / (b - a) * 100; return q ? `<div class="gzone"><i style="left:${p(q.lo).toFixed(1)}%;right:${(100 - p(q.hi)).toFixed(1)}%"></i></div>` : ''; };
    const all = needs.length > 1 && Math.max(...needs.map(q => q.lo)) <= Math.min(...needs.map(q => q.css)) ? Math.min(...needs.map(q => q.css)) : 0;   // one setting for every order
    const fits = (q) => { const w = save.css + Machine.opened(save) * (save.up.hydro ? 0 : 1); return w >= q.lo - 2 && w <= q.hi + 2; };
    const gapRows = () => needs.length ? needs.map(q => { const ok = fits(q); return `<div class="nr ${ok ? 'ok' : 'no'}"><i>${ok ? '✓' : '✕'}</i><span><b>${PRODUCTS[q.c.key].name}</b> <span class="spec">${q.c.cust}</span><br>${q.lo === q.hi ? `Gap ${q.lo} mm` : `Gap from ${q.lo} to ${q.hi} mm`}</span>${ok ? '' : `<button class="btn sm" data-gap="${q.css}">Set ${q.css} mm</button>`}</div>`; }).join('') + (all && Math.abs(save.css - all) > 2 && needs.some(q => save.css > q.hi + 2 || save.css < q.lo - 2) ? `<div class="nr"><span><b>${all} mm suits all of them</b></span><button class="btn sm" data-gap="${all}">Set ${all} mm</button></div>` : '') : `<div class="spec">${save.contracts.length ? 'None of your orders depend on the gap now.' : 'Accept an order, and you see here what to set.'}</div>`;
    const makes = () => { const m = Object.entries(Career.outlook(save)).filter(([k]) => k !== 'armour').sort((a, b) => b[1] - a[1])[0]; return splits() ? 'makes mostly ' + PRODUCTS[m[0]].name : 'makes ' + PRODUCTS[m[0]].name; };
    // whether it fits the orders, in a few words, and the one button that sets it right: for all of them, or for the one that is due first; or back to where it was, when the teeth have worn it open
    const gapSay = () => { const n = needs.length, k = needs.filter(fits).length; return !n ? '' : k === n ? `<span class="ok">${n > 1 ? 'Fits your orders' : 'Fits your order'}</span>` : k ? `<span class="due">Fits ${k} of ${n} orders</span>` : `<span class="due">${n > 1 ? 'Does not fit your orders' : 'Does not fit your order'}</span>`; };
    const gapFix = () => { const off = Career.gapOff(save), to = needs.every(fits) ? 0 : all || (needs[0] && !fits(needs[0]) ? needs[0].css : 0); return (off ? `<span class="due" id="cssOpen">Worn open to ${Math.round(save.css + off)} mm</span>` : '') + (to && to !== save.css ? `<button class="btn sm pri" data-gap="${to}">Set ${to} mm</button>` : off ? `<button class="btn sm pri" id="bShim">Set back to ${save.css} mm</button>` : ''); };
    // ---------- the parts: what should be done now comes first ----------
    const rows = [], add = (due, k, name, v, state, btn, more) => rows.push({ due, last: k === 'grease', h: (hot) => partRow(k, name, v, state, due ? 'due' : 'ok', btn(due && hot), more) });
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, third = (a, end) => a.slice(end ? -Math.ceil(a.length / 3) : 0, end ? undefined : Math.ceil(a.length / 3)), dull = Career.plateLife(save) < 0.22;
    if (PR) { const v = Career.plateLife(save), low = v < 0.25; add(low, 'prim', T.part, v, low ? 'Change now' : pct(v), (now) => partBtn('bParts', PR === 'gyr' ? 'New liners' : 'New teeth', T.plates, now, v > 0.995), `<div class="d">${PR === 'gyr' ? 'Manganese steel on the mantle and in the bowl.' : 'Hard-faced caps on the teeth of both shafts.'} Changed between shifts, no time is lost. In a shift the crusher must stand empty and locked out for about 40 minutes.</div>`); }
    else {   // the jaw
    add(!save.up.autogrease && !save.greased, 'grease', 'Grease the bearings', null, save.up.autogrease ? 'Automatic' : save.greased ? 'Greased' : 'Not yet', (now) => save.up.autogrease || save.greased ? '' : partBtn('bGrease', 'Grease', 0, now),
      `<div class="d">${save.up.autogrease ? 'The automatic lubrication system does this for you every day.' : 'The eccentric bearings need grease every day. Without it, the temperature rises and the bearings wear.'}</div>`);
    for (const [k, name, arr, turned] of [['M', 'Teeth, swing jaw', save.wearM, save.turnedM], ['F', 'Teeth, fixed jaw', save.wearF, save.turnedF]]) {
      const w = arr || [save.plates0 || 0], v = 1 - Math.min(1, Math.max(...w)), top = 1 - Math.min(1, mean(third(w))), low = 1 - Math.min(1, mean(third(w, true))), turn = !!arr && !turned && low <= 0.65 && top - low > 0.1, worn = dull && v < 0.22 && !turn;
      add(turn || worn, 'teeth' + k, name, v, turn ? 'Turn now' : worn ? 'Change now' : pct(v), (now) => turned ? partBtn('bNew' + k, 'Fit new', T.plates, now) : partBtn('bTurn' + k, 'Turn', 0, now && turn, !arr),
        `${arr ? `${wearBars(arr)}<div class="ends"><span>Top ${pct(top)}</span><span>Bottom ${pct(low)}</span></div>` : wearBars(arr)}${turned ? '<div class="spec">This plate has been turned.</div>' : ''}
        <div class="d">Teeth wear most where the crushing happens, usually at the bottom. Turn a plate upside down when the bottom is about 30–50% worn, and you get fresh teeth where they're needed. Each plate can be turned once.</div>
        <div class="spec">${save.hiMn ? 'Fitted now: high-manganese (22% Mn) plates, about 40% longer life.' : 'Fitted now: standard 14% Mn plates. The 22% Mn plates cost 60% more and last about 40% longer: worth it in hard, abrasive rock.'}</div>
        <div class="spec">New plates come as a pair, for both jaws.</div>
        <div class="row"><button class="btn sm" id="bPlates">New plates · ${kr(T.plates)}</button><button class="btn sm" id="bPlatesMn">22% Mn plates · ${kr(Math.round(T.plates * 1.6))}</button></div>`);
    }
    add(!save.spareToggle && !save.up.hydro, 'toggle', 'Toggle plate', null, save.spareToggle ? `${save.spareToggle} in stock` : 'No spare', (now) => partBtn('bTog', 'Buy', T.toggle, now),
      '<div class="d">The toggle plate is the crusher\'s fuse and breaks when steel gets into the jaw. With one in stock, a swap takes about 40 minutes. Without, someone has to fetch one and the plant stands for about three hours.</div>');
    add(save.vbelt < 0.3, 'belts', 'V-belts', save.vbelt, save.vbelt < 0.3 ? 'Change now' : pct(save.vbelt), (now) => partBtn('bBelts', 'Fit new', [3200, 5400, 11800, 19600, 28000][t], now), '<div class="d">Worn belts slip and squeal when the jaw is full, and the crusher loses power.</div>');
    add(save.bearing < 0.3, 'bear', 'Bearings', save.bearing, save.bearing < 0.3 ? 'Service now' : pct(save.bearing), (now) => partBtn('bBear', 'Service', [18000, 34000, 72000, 140000, 210000][t], now), '<div class="d">The bearings carry the full crushing force. Bad bearings mean heat, friction and in the end a breakdown.</div>');
    const gd = save.guard ?? 1; add(gd < 0.5, 'guard', 'Guard plate', gd, gd < 0.5 ? 'Change now' : pct(gd), (now) => partBtn('bGuard', 'Fit new', [9000, 16000, 30000, 52000, 76000][t], now, gd >= 1), "<div class=\"d\">Stops rock tipping over behind the swing jaw. It takes the blows when the hopper is overfilled. If it's smashed, rock can fall onto the shaft and the belt.</div>");
    }
    let hot = 0; const parts = rows.filter(r => r.due).concat(rows.filter(r => !r.due && !r.last), rows.filter(r => !r.due && r.last)).map(r => r.h(r.due && hot++ < 2)).join('');   // two yellow buttons at most
    // ---------- the cone or the impact crusher, and the jaws that stand by ----------
    let cone = ''; if (save.up.kjegle) { const i = save.up.cone || 0, v = Career.coneState(save, i), low = v < 0.2, hsi = Career.isHsi(save), rest = Object.keys(save.up.cones || {}).map(Number).filter(j => j !== i && save.up.cones[j]);
      cone = `<div class="list">${partRow('cone', secOf(i).name, v, low ? 'Change now' : pct(v), low ? 'due' : 'ok', partBtn('bLiners', { cone: 'New liners', hsi: 'New bars and liners', mill: 'New hammers and grate', rolls: 'New teeth' }[Career.secKind(save)], 0, low && hot < 2, v > 0.995), `<div class="d">Changed between shifts, no time is lost. In a shift the crusher must stand empty and locked out for about 40 minutes. The liners are paid for by the tonne you crush.</div>${rest.length ? `<div class="ledger">${rest.map(j => `<span>${secOf(j).name}</span><span>${pct(Career.coneState(save, j))}</span>`).join('')}</div>` : ''}`)}</div>`; }
    const jaws = Object.keys(save.jaws || {}).map(Number).filter(j => save.jaws[j]).map(j => { const J = save.jaws[j], p = Career.plateLife(J); return lineRow('jaw' + String(j).replace('.', '_'), TIERS[j].name, TIERS[j].prim ? pct(p) : `Teeth ${pct(p)}`, `<div class="ledger"><span>Gap</span><span>${J.css} mm</span>${TIERS[j].prim ? `<span>${TIERS[j].part}</span><span>${pct(p)}</span>` : `<span>Jaw plates</span><span>${pct(p)}</span><span>V-belts</span><span>${pct(J.vbelt)}</span><span>Bearings</span><span>${pct(J.bearing)}</span><span>Spare toggle plate</span><span>${J.spareToggle || 0}</span>`}</div><div class="d">${PR ? 'Your other crushers keep their own wear parts.' : 'Your other jaws keep their own plates, belts and spare parts.'}</div><div class="row"><button class="btn sm" data-wsjaw="${j}">Change</button></div>`, 'Open'); }).join('');
    const jawPart = `<h3 class="wsh"><span>${T.name}, in use</span><span>${truckNow()}</span></h3>
      <div class="list gbox"><div id="gapSet"><div class="gtop">${lineBtn('ws', 'gap', wsOpen === 'gap', '<b>Gap</b>')}<button class="btn gstep" id="gapM" aria-label="Smaller gap">−</button><b id="cssV">${save.css} mm</b><button class="btn gstep" id="gapP" aria-label="Wider gap">+</button></div>
        ${wsOpen === 'gap' ? `${gapBar()}<input type="range" id="iCss" min="${T.css[0]}" max="${T.css[1]}" step="5" value="${save.css}" aria-label="CSS in millimetres">` : ''}<div class="gsay"><span id="cssP">${makes()}</span><span id="gapFit">${gapSay()}</span></div></div>
        <div class="gfix" id="gapFix">${gapFix()}</div>
        ${wsOpen === 'gap' ? `<div class="gneed" id="gapWant"><div class="lab">What your orders need</div><div id="gapNeed">${gapRows()}</div></div><div class="spec">Small gap: fine stone, fewer tonnes. Big gap: coarse stone, more tonnes.${save.up.kjegle || save.up.hsi ? ` A wide setting gives more tonnes but coarser stone, and more work for the ${save.up.kjegle ? 'cone' : 'impact crusher'} behind it; a tight one gives it spare room.` : ''}</div>` : ''}</div>
      <h3>Parts</h3><div class="list" id="wsParts">${parts}</div>`;
    const atCone = Career.machineToday(save) === 'cone';
    el.innerHTML = `${atCone ? cone : ''}${jawPart}${atCone ? '' : cone}${jaws ? `<div class="list">${jaws}</div>` : ''}<h3>Quarry</h3><div class="list">${quarryCard()}</div>`;
    el.querySelectorAll('[data-ws]').forEach(b => b.onclick = () => { wsOpen = wsOpen === b.dataset.ws ? '' : b.dataset.ws; Sound.ui('click'); renderOffice(); });
    el.querySelectorAll('[data-wsjaw]').forEach(b => b.onclick = () => { if (tapOk()) goShop('T' + b.dataset.wsjaw, true); });
    // the gap: the slider, − and +, and the buttons that set it. Only the words are drawn again, so that the finger keeps the slider
    const set = (v) => { Career.setCss(save, clamp(v, T.css[0], T.css[1])); $('cssV').textContent = save.css + ' mm'; $('cssP').textContent = makes(); $('gapFit').innerHTML = gapSay(); $('gapFix').innerHTML = gapFix(); if ($('gapNeed')) $('gapNeed').innerHTML = gapRows(); const e = $('iCss'); if (e && +e.value !== save.css) e.value = save.css; Career.store(save); };
    if ($('iCss')) $('iCss').oninput = () => set(+$('iCss').value);
    $('gapM').onclick = () => { set(save.css - 5); Sound.ui('click'); }; $('gapP').onclick = () => { set(save.css + 5); Sound.ui('click'); };
    el.querySelector('.gbox').addEventListener('click', (e) => { const b = e.target.closest('[data-gap],#bShim'); if (!b) return; if (b.id) { if (!tapOk()) return; set(save.css); Sound.ui('click'); return; } set(+b.dataset.gap); toast(`Gap set to ${b.dataset.gap} mm.`, 2000, 'good'); });
    const act = (id, fn) => { const b = $(id); if (b) b.onclick = () => { if (!tapOk()) return; const r = fn(); if (r === 'money') toast('Not enough money in the account.', 2400, 'bad'); else Sound.ui('click'); Career.store(save); goalsTick(null); renderOffice(); }; };
    const plates = (hi) => () => { const r = Career.newPlates(save, hi); if (r === 'ok') save.goals.flags.plates = 1; return r; }, turn = (k) => () => { const r = Career.turnPlates(save, k); if (r === 'ok') save.goals.flags.plates = 1; return r; };
    act('bLiners', () => Career.newLiners(save)); act('bGrease', () => { save.goals.flags.grease = 1; return Career.grease(save); }); act('bTurnM', turn('M')); act('bTurnF', turn('F'));
    for (const k in Sim.BLAST) act('bBl_' + k, () => { save.blastPlan = k; return 'ok'; });
    for (const o of Career.SORTS) act('bSort_' + o.k, () => { save.armourSort = o.k; return 'ok'; });
    act('bStrip', () => { save.strip = !save.strip; return 'ok'; });
    for (const k of ['soft', 'mixed', 'hard']) act('bBench_' + k, () => { save.bench = k; return 'ok'; });
    for (const id of ['bPlates', 'bNewM', 'bNewF']) act(id, plates(false)); act('bParts', () => Career.newPlates(save)); act('bPlatesMn', plates(true)); act('bBelts', () => Career.newBelts(save)); act('bBear', () => Career.bearingService(save)); act('bTog', () => Career.buySpareToggle(save)); act('bGuard', () => Career.newGuard(save));
  }
  // blast plan, overburden and bench: the rock the truck brings. One row each, with what is chosen now
  function quarryCard() {
    const T = TIERS[save.tier], bl = Sim.blastSpec(save), x50 = 0.3 * Sim.QUARRY * bl.f, xc = x50 / Math.pow(Math.LN2, 1 / bl.n);
    const over = Math.exp(-Math.pow(T.feed / xc, bl.n)), big = save.tier >= 2, pick = (id, on, t, off) => `<button class="btn sm ${on ? 'sel' : ''}" id="${id}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${t}</button>`;
    const P = Sim.BLAST[save.blastPlan || 'normal'], S = Career.SORTS.find(o => o.k === (save.armourSort || 'over')), B = [['soft', 'Upper (soft)'], ['mixed', 'Mixed'], ['hard', 'Deep (hard)']];
    let h = lineRow('blast', 'Blast plan', P.name, `<div class="row">${Object.keys(Sim.BLAST).map(k => pick('bBl_' + k, (save.blastPlan || 'normal') === k, Sim.BLAST[k].name, save.tier < Sim.BLAST_FOR[k])).join('')}</div>
      <div class="spec">${P.desc} Typical block ${Math.round(x50 / 10) * 10} mm · about ${Math.round(over * 100)}% too big for your feed opening (${T.feed} mm) · ${bl.kr >= 0 ? '+' : '−'}${pt(Math.abs(bl.kr))} drilling and blasting${save.up.blast ? ' · electronic detonators: even sizes' : ''}</div>${big ? '' : save.tier ? '<div class="spec">Big holes needs a PE-900 or bigger.</div>' : '<div class="spec">Coarse needs a PE-600 or bigger, Big holes a PE-900 or bigger.</div>'}
      <div class="d">The drill pattern and the explosive set how big the shot rock is, whatever crusher stands below. A small jaw wants fine rock; a big jaw eats coarse rock, which is cheaper to blast but brings blocks for the breaker. The truck sets the biggest block: it never carries more than its load.</div>`);
    h += lineRow('strip', 'Strip the overburden', save.strip ? 'On' : 'Off', `<div class="d">An excavator scrapes the soil and loose gravel off the top of the bench before it is drilled. Far fewer dirty loads. Costs ${pt(4)}.</div><div class="row">${pick('bStrip', !!save.strip, save.strip ? 'On' : 'Off')}</div>`);
    if (save.up.grapple) h += lineRow('sort', 'Sorting grapple', S ? S.name : '', `<div class="row">${Career.SORTS.map(o => pick('bSort_' + o.k, o === S, o.name)).join('')}</div>
      <div class="spec">About ${Math.round(Career.armourShare(save) * 100)}% of the blasted rock is sorted out with this setting and this blast plan · in stock ${tt(save.stock.armour || 0)} t</div><div class="d">Which blocks the grapple takes out of each load at the face and stacks as armourstone 1–6 t. Sorted blocks never reach the jaw: fewer blocks for the breaker, but less crushed product.</div>`);
    if (save.up.mobile) h += lineRow('bench', 'Bench', B.find(b => b[0] === (save.bench || 'mixed'))[1], `<div class="row">${B.map(([k, n]) => pick('bBench_' + k, (save.bench || 'mixed') === k, n)).join('')}</div><div class="d">The tracked crusher walks to the face you choose. The upper bench is soft marble and schist: easy on the plates, ideal for an impact crusher. The deep bench is hard gneiss, granite and gabbro: better paid, hard wearing.</div>`);
    return h;
  }
  // the jaws side by side at true scale, with a 1.8 m person, so the sizes can be compared
  const DIMS = [{ L: 1.7, H: 1.55, fw: 0.95, t: 6.5 }, { L: 2.3, H: 2.25, fw: 1.25, t: 16 }, { L: 3.4, H: 3.05, fw: 1.75, t: 50 }, { L: 4.2, H: 3.55, fw: 2.25, t: 100 }, { L: 5.1, H: 4.3, fw: 2.75, t: 165 }];
  const sizeDims = () => DIMS.filter((d, i) => !TIERS[i].econ || Career.ek(save) >= TIERS[i].econ);   // the PE-1500 only in the longer economy
  const sizeS = (dims) => Math.min(34, 600 / (dims.reduce((a, d) => a + d.L, 0) + 0.55 * (dims.length - 1) + 0.9));   // one scale for every row of the drawing
  function sizeSVG(cur) {
    const dims = sizeDims();
    const S = sizeS(dims), gap = 0.55, base = 205, x0 = 14;
    let x = x0 + 0.9 * S, g = '';
    // person (scale figure, 1.8 m)
    const px = x0 + 0.35 * S, ph = 1.8 * S;
    g += `<g fill="#cfc8b9"><circle cx="${px}" cy="${base - ph + 0.12 * S}" r="${0.12 * S}"/><rect x="${px - 0.2 * S}" y="${base - ph + 0.27 * S}" width="${0.4 * S}" height="${0.75 * S}" rx="${0.08 * S}"/><rect x="${px - 0.18 * S}" y="${base - ph + 1.0 * S}" width="${0.15 * S}" height="${0.8 * S}"/><rect x="${px + 0.03 * S}" y="${base - ph + 1.0 * S}" width="${0.15 * S}" height="${0.8 * S}"/></g>`;
    g += `<text x="${px}" y="${base + 18}" text-anchor="middle" fill="#a59f92" font-size="13">1.8 m</text>`;
    dims.forEach((d, i) => {
      const w = d.L * S, h = d.H * S, on = i === cur, mine = !on && !!(save.jaws && save.jaws[i]), nxt = i === Career.topJaw(save) + 1;
      const col = on ? '#3d6d9a' : nxt ? '#5b5f66' : '#3a3d42', st = on ? '#ffd000' : mine ? '#c9a94a' : nxt ? '#a59f92' : '#55585e';
      const fr = d.fw * S / 2, fx = x + fr * 0.9, fy = base - h * 0.62;
      // frame with the feed opening cut in at the top, flywheel on the near side
      g += `<path d="M${x + w * 0.12} ${base} L${x + w * 0.12} ${base - h * 0.78} L${x + w * 0.42} ${base - h} L${x + w * 0.5} ${base - h * 0.86} L${x + w * 0.58} ${base - h} L${x + w} ${base - h} L${x + w} ${base} Z" fill="${col}" stroke="${st}" stroke-width="${on ? 3 : 1.5}"/>`;
      g += `<circle cx="${fx}" cy="${fy}" r="${fr}" fill="none" stroke="${st}" stroke-width="${on ? 3 : 2}"/><circle cx="${fx}" cy="${fy}" r="${Math.max(2, fr * 0.14)}" fill="${st}"/>`;
      g += `<text x="${x + w / 2}" y="${base + 18}" text-anchor="middle" fill="${on ? '#ffd000' : '#d8d2c4'}" font-size="13" font-weight="${on ? 700 : 400}">${TIERS[i].name.replace('PE-', '')}</text>`;
      g += `<text x="${x + w / 2}" y="${base + 34}" text-anchor="middle" fill="#a59f92" font-size="12">${d.H.toFixed(1)} m · ${d.t} t</text>`;
      if (on || mine) g += `<text x="${x + w / 2}" y="${base - h - 8}" text-anchor="middle" fill="${st}" font-size="12" font-weight="700">${on && save.jaws ? 'IN USE' : 'YOURS'}</text>`;
      x += w + gap * S;
    });
    g += `<line x1="4" y1="${base}" x2="636" y2="${base}" stroke="#6b6457" stroke-width="2"/>`;
    return `<svg viewBox="0 0 640 250" role="img" aria-label="The crushers drawn to the same scale next to a 1.8 m person" style="width:100%;height:auto;font-family:Barlow Condensed, Arial Narrow, sans-serif">${g}</svg>`;
  }
  // the other crushers at the scale of the jaws above. Sizes in metres, weights in tonnes, of real machines of the same power
  // (cones HP100/HP300/HP800 class, gyratory 54-67, impact crusher 13-13, VSI with a 900 mm rotor; the rest from their rotors and rolls).
  // p: outlines, r: moving parts as circles [x, y, radius], l: lines. Origin at the foot, y up
  const poly = (...a) => a, sym = (w, ...R) => [...R.map(([x, y]) => [w / 2 + x, y]), ...R.slice().reverse().map(([x, y]) => [w / 2 - x, y])];   // half an outline, bottom to top
  const coneArt = (w, h) => ({ w, h, p: [sym(w, [.3 * w, 0], [.3 * w, .3 * h], [.4 * w, .36 * h], [.5 * w, .5 * h], [.5 * w, .58 * h], [.36 * w, .8 * h], [.44 * w, h], [.36 * w, h], [.2 * w, .76 * h])], l: [sym(w, [.38 * w, .42 * h], [.05 * w, .78 * h]), poly([0, .5 * h], [w, .5 * h])], r: [] });
  const OTHERS = [[['kjegle', 7, coneArt(1.7, 1.9)], ['cone1', 18, coneArt(2.4, 2.5)], ['cone2', 69, coneArt(3.9, 4)],
      ['gyr', 175, { w: 4.8, h: 6.2, p: [sym(4.8, [1.2, 0], [1.2, 1.5], [1.7, 1.7], [1.7, 2.9], [2.4, 5.6], [2.4, 6.2], [2, 6.2], [1.1, 3.1])], l: [sym(4.8, [1, 2.4], [.28, 5.4], [.28, 5.9]), poly([.4, 5.6], [4.4, 5.6]), poly([.7, 2.9], [4.1, 2.9])], r: [] }]],
    [['hsi', 18, { w: 2.9, h: 2.9, p: [poly([.2, 0], [.2, 1.5], [.5, 2.5], [1.3, 2.9], [1.9, 2.8], [2.2, 2.2], [2.9, 2.3], [2.9, 1.6], [2.6, 1.3], [2.6, 0])], l: [], r: [[1.45, 1.15, .65], [1.45, 1.15, .1]] }],
      ['vsi', 14, { w: 2.6, h: 2.5, p: [sym(2.6, [1.05, 0], [1.05, .5], [1.3, .6], [1.3, 1.7], [.7, 1.9], [.9, 2.5], [.7, 2.5], [.3, 1.95])], l: [poly([0, .6], [2.6, .6]), poly([.85, 1.45], [1.75, 1.45], [1.75, 1.1], [.85, 1.1], [.85, 1.45]), poly([1.3, 1.1], [1.3, 0])], r: [] }],
      ['mill', 20, { w: 2.9, h: 2.9, p: [poly([.2, 0], [.1, 1], [.3, 2], [.1, 2.9], [1.7, 2.9], [1.8, 2.1], [2.6, 1.9], [2.8, 1], [2.7, 0])], l: [], r: [[1.45, 1.05, .8], [1.45, 1.05, .32]] }],
      ['sizer', 27, { w: 3.1, h: 2.1, p: [sym(3.1, [1.2, 0], [1.25, .3], [1.5, .5], [1.5, 1.2], [1.3, 1.4], [1.55, 2.1], [1.4, 2.1], [1.1, 1.4])], l: [], r: [[1.05, .85, .42], [2.05, .85, .42], [1.05, .85, .1], [2.05, .85, .1]] }],
      ['rolls', 22, { w: 2.9, h: 3, p: [sym(2.9, [1.1, 0], [1.1, .2], [1.4, .4], [1.4, 2.4], [1.15, 2.5], [1.3, 3], [1.1, 3], [.8, 2.5])], l: [poly([.05, 1.35], [2.85, 1.35])], r: [[.88, .85, .42], [2.02, .85, .42], [.88, 1.9, .42], [2.02, 1.9, .42]] }]]];
  function othersHTML() {
    const S = sizeS(sizeDims()), gap = 0.6;
    return OTHERS.map((row) => {
      const m = row.filter(([id]) => Career.offer(save, id).state !== 'no'); if (!m.length) return '';
      const H = Math.max(...m.map(x => x[2].h)) * S + 24, W = 640, tot = m.reduce((a, x) => a + x[2].w, 0) * S, sp = Math.min(gap * 2.2 * S, (W - 50 - tot) / m.length), base = H - 2;
      let x = 44, g = `<g fill="#cfc8b9"><circle cx="22" cy="${base - 1.68 * S}" r="${0.12 * S}"/><rect x="${22 - 0.2 * S}" y="${base - 1.53 * S}" width="${0.4 * S}" height="${0.75 * S}" rx="3"/><rect x="${22 - 0.18 * S}" y="${base - 0.8 * S}" width="${0.15 * S}" height="${0.8 * S}"/><rect x="${22 + 0.03 * S}" y="${base - 0.8 * S}" width="${0.15 * S}" height="${0.8 * S}"/></g>`, lab = `<i style="width:${44 / 6.4}%"></i>`;
      for (const [id, t, A] of m) {
        const on = Career.offer(save, Career.PRIM_T[id] ? 'T' + Career.PRIM_T[id] : id).state === 'own', c = sp + A.w * S, x0 = x + sp / 2, X = (v) => (x0 + v * S).toFixed(1), Y = (v) => (base - v * S).toFixed(1), st = on ? '#ffd000' : '#7c7a74', d = (P) => 'M' + P.map(([a, b]) => X(a) + ' ' + Y(b)).join('L');
        g += A.p.map(P => `<path d="${d(P)}Z" fill="${on ? '#3d6d9a' : '#3f4247'}" stroke="${st}" stroke-width="${on ? 2.6 : 1.5}" stroke-linejoin="round"/>`).join('') + A.l.map(P => `<path d="${d(P)}" fill="none" stroke="${st}" stroke-width="1.5" stroke-linejoin="round"/>`).join('') + A.r.map(([a, b, r]) => `<circle cx="${X(a)}" cy="${Y(b)}" r="${(r * S).toFixed(1)}" fill="${r > 0.2 ? '#2a2c30' : st}" stroke="${st}" stroke-width="${on ? 2.4 : 1.6}"/>`).join('');
        lab += `<span class="${on ? 'on' : ''}" style="width:${(c / 6.4).toFixed(2)}%"><b>${crName(id)}</b><small>${A.h.toFixed(1)} m · ${t} t</small>${on ? '<em>YOURS</em>' : ''}</span>`; x += c;
      }
      return `<div class="szr"><svg viewBox="0 0 640 ${H.toFixed(0)}" role="img" aria-label="The crushers drawn to the same scale next to a 1.8 m person">${g}<line x1="4" y1="${base}" x2="636" y2="${base}" stroke="#6b6457" stroke-width="2"/></svg><div>${lab}</div></div>`;
    }).join('');
  }
  // ---------- the crushers in one line-up, from the first day: picture, two numbers, one line, the price on a button (docs/PLANT.md 1) ----------
  // [id, kind, name, two key numbers, one line]. The rules are in Career.offer, the pictures in shop_pics.js (tools/shop_pics.cjs)
  const jawRow = (i, line) => [`T${i}`, 'Jaw', TIERS[i].name, `${TIERS[i].kw} kW`, `${fmt.n(TIERS[i].cap[1])} t/h`, line];
  const CRUSHERS = [jawRow(0, 'The one you start with.'), jawRow(1, 'More than double the work.'), jawRow(2, 'For a proper quarry.'), jawRow(3, 'Eats metre-sized blocks.'), jawRow(4, 'The biggest jaw there is.')];
  // an impact crusher and a VSI from before go on with their crew; whoever has none sees them under Coming soon (27.12.2026)
  // the other two that stand at the face (TIERS[4.5], TIERS[2.5]; docs/PRIMARY.md): for sale in the beta, coming soon for the others
  const PRIM_ROWS = [['T2.5', 'Rolls', TIERS[2.5].name, `${TIERS[2.5].kw} kW`, `${fmt.n(TIERS[2.5].cap[1])} t/h`, 'Snaps soft and medium rock. Wet, sticky stone goes straight through.'], ['T4.5', 'Gyratory', TIERS[4.5].name, `${TIERS[4.5].kw} kW`, `${fmt.n(TIERS[4.5].cap[1])} t/h`, 'Trucks tip right into it. The most tonnes of all.']],
    primRows = () => PRIM_ROWS.filter(x => !['soon', 'no'].includes(Career.offer(save, x[0]).state));
  // stands in the jaw's place. What he still lacks for it is said here, before he pays
  function primNote(o, id) { const L = o.state === 'buy' ? Career.primNeeds(save, id) : []; return o.state === 'buy' ? `<div class="with">Works in the jaw's place, one of them a shift. Your jaw stays yours.</div>${L.map(x => `<div class="with need">${x}</div>`).join('')}` : ''; }
  const CREWED = [['hsi', 'Impact', 'Impact crusher', '315 kW', '220 t/h', 'Throws stone to bits. Cubical chippings.'], ['vsi', 'Impact', 'VSI sand crusher', '160 kW', '180 t/h', 'Stone against stone: makes sand.']];
  const SOON = [['mill', 'Hammers', 'Hammer mill', '', '', 'Soft stone to garden gravel and lime.'], ['sizer', 'Rolls', 'Twin-shaft sizer', '', '', 'Big teeth snap the rock. Little dust.'], ['rolls', 'Rolls', 'Four-roll crusher', '', '', 'Two pairs of rolls: an even grain.'],
    ['gyr', 'Gyratory', 'Gyratory crusher', '', '', 'The giant. Trucks tip right into it.']];
  // the cone: one machine in three sizes (CONES in cone.js), which stone each takes and the jaw it keeps up with
  const CONE_IDS = ['kjegle', 'cone1', 'cone2'], CONE_FOR = ['Takes 32/63. Goes with a PE-400 or PE-600.', 'Takes 32/63 and 63/120. Goes with a PE-900.', 'Takes all coarse stone. Goes with a PE-1200 or PE-1500.'];
  // the impact crusher in its three sizes: it stands in the cone's place (Career, sizes 3 to 5)
  const HSI_FOR = ['Takes 32/63 and 63/120. Goes with a PE-400 or PE-600.', 'Takes all coarse stone. Goes with a PE-900.', 'Takes all coarse stone. Goes with a PE-1200 or PE-1500.'], secOf = (i) => i > 6 ? Rolls.T : i > 5 ? Hammers.T : i > 2 ? Impactor.SIZES[i - 3] : CONES[i];
  // the two that make finer stone, one size each (sizes 6 and 7; docs/FINE.md)
  const FINE = { mill: { id: 'mill1', name: 'Hammer mill', tag: 'Hammers', d: 'Beats the stone through a grate: fine stone in one go. Cheap to buy, but the hammers wear fast, and steel breaks them.', f: 'Takes 32/63 and 63/120. Goes with a PE-400 or PE-600.' }, rolls: { id: 'rolls1', name: 'Four-roll crusher', tag: 'Rolls', d: 'Squeezes the stone twice: an even grain and little dust. The rolls wear slowly.', f: 'Takes 32/63 and 63/120. Goes with a PE-600 or PE-900.' } };
  const crName = (id) => FINE_IDS.includes(id) ? secOf(6 + FINE_IDS.indexOf(id)).name : HSI_IDS.includes(id) ? Impactor.SIZES[HSI_IDS.indexOf(id)].name : CONE_IDS.includes(id) ? CONES[CONE_IDS.indexOf(id)].name : [...CRUSHERS, ...PRIM_ROWS, ...CREWED, ...SOON].find(x => x[0] === id)[2];
  const PART = { sikt: 'the screening plant', kjegle: 'a cone crusher', power: 'the transformer station', screen2: 'the large screen', stockloader: 'the wheel loader', T1: 'a PE-600×900' };
  const listed = (L) => L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0];
  // what comes along or goes away with a purchase, in plain words
  function offerNote(o) {
    const p = o.parts.slice(0, -1).map(x => PART[x.id]), T = o.trade && !/^T/.test(o.trade.id);
    return (p.length ? `<div class="with">Needs ${listed(p)}: included.</div>` : '') + (T ? `<div class="with">Your ${o.trade.id === 'hsi' ? 'impact crusher' : 'cone'} goes in part exchange.</div>` : '') + (FINE_IDS.includes(o.id) && !['f3263', 'f63120'].some(k => (save.stock[k] || 0) >= 20) ? '<div class="with">You have no stone for it yet. Run the jaw first: it crushes the 32/63 and 63/120 you make.</div>' : '');
  }
  function offerBtn(o, wide) {
    const c = wide ? ' wide' : '';
    if (o.state === 'econ') return `<button class="btn sm${c}" data-econ="1">Longer economy ›</button>`;
    return `<button class="btn sm buy${c} ${save.money >= o.price ? 'pri' : 'short'}" ${/^T/.test(o.id) ? `data-tier="${o.id.slice(1)}"` : `data-buy="${o.id}"`}>${kr(o.price)}</button>`;
  }
  // a machine of its own is sold bare or fully equipped (Career.KIT_OF). With parts he has already, 'bare' brings those along
  function crusherBtns(id, o) {
    const pt = /^T/.test(id) && TIERS[id.slice(1)].prim; if (pt && o.state === 'buy') { const b = Career.offer(save, id, true), B = (x, bare, lab) => `<button class="btn sm buy wide two ${save.money >= x.price ? bare ? '' : 'pri' : 'short'}" data-tier="${id.slice(1)}" ${bare ? 'data-barejaw="1"' : ''}><small>${lab}</small>${kr(x.price)}</button>`; return B(b, 1, 'Crusher only') + B(o, 0, 'Fully equipped'); }
    const b = Career.kitId(id) && o.state === 'buy' ? Career.offer(save, id, true) : null; if (!b || b.price >= o.price) return offerBtn(o, true);
    const now = save.up.kjegle ? 'cone' : save.up.hsi ? 'hsi' : '', some = now && ['cone', 'hsi'].includes(Career.kitId(id)) && Career.kitMissing(save, now).length < Career.KIT_OF[now].length;
    const B = (x, bare, lab) => `<button class="btn sm buy wide two ${save.money >= x.price ? bare ? '' : 'pri' : 'short'}" ${bare ? `data-bare="${id}"` : `data-buy="${id}"`}><small>${lab}</small>${kr(x.price)}</button>`;
    return B(b, 1, some ? 'With the parts you have' : 'Crusher only') + B(o, 0, 'Fully equipped');
  }
  // a bigger jaw: the one in use goes in part exchange, or he keeps both
  function jawBtns(o) {
    const B = (price, keep, lab) => `<button class="btn sm buy wide two ${save.money >= price ? keep ? '' : 'pri' : 'short'}" data-tier="${o.id[1]}" ${keep ? 'data-keep="1"' : ''}><small>${lab}</small>${kr(price)}${keep ? '' : `<small>You get ${kr(o.trade.kr)} for it</small>`}</button>`;
    return B(o.price, 0, `Trade in the ${TIERS[save.tier].name}`) + B(o.keep, 1, 'Keep both');
  }
  // the parts still missing on a machine he owns, each with its price
  function kitHTML(id) {
    const L = Career.kitMissing(save, id); if (!L.length) return '';
    return `<div class="kit"><div class="t">${id === 'gyr' ? 'Upgrades for your gyratory' : id === 'sizer' ? 'Upgrades for your sizer' : { cone: 'Upgrades for your cone', hsi: 'Upgrades for your impact crusher', mill: 'Upgrades for your hammer mill', rolls: 'Upgrades for your four-roll crusher' }[Career.secKind(save)]}</div>${L.includes('auto') && !Career.PRIM_T[id] ? '<div class="d">Without feed control there is no crew for it: you run it yourself.</div>' : ''}${L.map(p => { const k = Career.kitOffer(save, id, p); return `<div class="kr"><div><b>${k.name}</b><div class="d">${k.text}</div></div><button class="btn sm buy ${save.money >= k.price ? 'pri' : 'short'}" data-kit="${k.id}:${p}">${kr(k.price)}</button></div>`; }).join('')}</div>`;
  }
  let shopOpen = '';   // the item whose details are open
  // ---------- the shop: four groups; in each what he can buy, then what he has (docs/UI-STANDARD.md) ----------
  const SHOPG = [['cr', 'Crushers'], ['to', 'Tools'], ['qu', 'Quarry'], ['pl', 'Plant']];
  // id: [group, short name, one line that says what it does for him]. The full name and text are in UPGRADES, shown when the row is unfolded
  const SHOP = {
    breaker: ['to', 'Hydraulic breaker', 'Breaks big blocks while the jaw runs'], breaker2: ['to', 'Heavy breaker', 'Hits twice as hard, for the biggest blocks'], hydro: ['to', 'Hydraulic setting', 'Clears steel and overloads by itself'],
    vfd: ['to', 'Feeder slider', 'Set any feed rate, not just five steps'], early: ['to', 'Early start', 'The feeder is loaded when you arrive'], autogrease: ['to', 'Auto grease', 'Greases the bearings every day'], lights: ['to', 'Floodlights', 'Light for dark mornings and overtime'],
    magnet: ['to', 'Overband magnet', 'Takes steel off the belt after the jaw'], detector: ['to', 'Metal detector', 'Stops the feeder when steel comes'], dust: ['to', 'Water spray', 'Less dust, and no complaints about it'],
    loader2: ['qu', 'Dump truck 25 t', 'Bigger loads than the tractor'], truck2: ['qu', 'Second truck', 'One tips while the other is loading'],
    loader3: ['qu', 'Dump truck 40 t', () => Career.topJaw(save) < 2 ? 'Needs the PE-900 or bigger' : 'Bigger loads for the PE-900 and up'], loader4: ['qu', 'Rigid hauler 60 t', () => Career.topJaw(save) < 3 ? 'Needs the PE-1200 or the PE-1500' : 'Keeps the biggest jaws fed'],
    grapple: ['qu', 'Sorting grapple', () => Sim.blastSpec(save).maxMm <= 750 ? 'Your truck brings no blocks that big' : 'Sells the biggest blocks as armourstone'], blast: ['qu', 'New blast plan', 'Fewer blocks too big for the jaw'],
    scalper: ['qu', 'Scalper', 'Keeps soil and sand out of your product'], mobile: ['qu', 'Crawler tracks', '40% cheaper haulage, pick your bench'],
    sales: ['pl', 'Sales office', 'One more request a day, paid 6% better'], stockloader: ['pl', 'Wheel loader', 'Sell half as much again at spot price'], sikt: ['pl', 'Screening plant', 'Sorts your stone into sizes that pay better'], screen2: ['pl', 'Large screen', 'Screened stone pays 5% more'],
    line: ['pl', 'Extra line', () => `A crew makes ${save.up.power ? 75 : 60}% of what you make`], power: ['pl', 'Transformer station', 'Electricity costs 40% less'], wash: ['pl', 'Washing plant', 'Turns 0/4 into sand 0/2, which pays best'], rail: ['pl', 'Rail siding', 'Sell 60% more at spot price'] };
  const shopGroup = (id) => id === 'lines' ? 'pl' : SHOP[id] ? SHOP[id][0] : 'cr';   // ('lines': the extra lines he has, while one more is for sale)
  let shopG = 'cr', shopFold = ''; try { const g = localStorage.getItem('rc_shop'); if (SHOPG.some(x => x[0] === g)) shopG = g; } catch (e) { /* ignore */ }   // the group he was in last; the folded row that is open
  // the crushers: [kind, stone and tonnes on the row, what it goes with]
  function crusherSay(id) {
    { const x = PRIM_ROWS.find(q => q[0] === id); if (x) { const T = TIERS[+id.slice(1)]; return [x[1], `${fmt.n(T.cap[1])} t/h`, x[5], x[3]]; } }
    if (/^T/.test(id)) { const T = TIERS[+id[1]], C = CRUSHERS[+id[1]]; return ['Jaw', `${fmt.n(T.cap[1])} t/h · Stone up to ${Math.round(T.feed / 10)} cm`, C[5], C[3]]; }
    const i = CONE_IDS.indexOf(id), h = HSI_IDS.indexOf(id), fn = Object.values(FINE).find(q => q.id === id); if (fn) { const C = secOf(6 + FINE_IDS.indexOf(id)); return [fn.tag, `${fn.name} · Stone up to ${Math.round(C.feedMm[1] / 10)} cm`, fn.f, `${C.kw} kW`]; } if (i < 0 && h < 0) { const x = CREWED.find(q => q[0] === id); return [x[1], x[4], x[5], x[3]]; }
    const C = h < 0 ? CONES[i] : Impactor.SIZES[h]; return [h < 0 ? 'Cone' : 'Impact', `${fmt.n(h < 0 ? C.tph[1] : C.cap)} t/h · Stone up to ${Math.round(C.feedMm[1] / 10)} cm`, (h < 0 ? CONE_FOR[i] : HSI_FOR[h]), `${C.kw} kW`];
  }
  // everything in one group, each item in one list only: buy, have, not (not for him now), soon
  function shopLists(g) {
    const L = { buy: [], have: [], not: [], soon: [] }, soonIds = SOON.map(x => x[0]);
    for (const id of g === 'cr' ? [...CRUSHERS.map(x => x[0]), ...primRows().map(x => x[0]), ...CONE_IDS, ...HSI_IDS, ...FINE_IDS, 'hsi', 'vsi', ...soonIds.filter(k => !(FINE[k] && Career.fineOpen()) && ( !Career.PRIM_T[k] || Career.offer(save, 'T' + Career.PRIM_T[k]).state === 'soon'))] : Object.keys(SHOP).filter(k => SHOP[k][0] === g)) {
      const o = Career.offer(save, id), st = o.state, x = { id, o };
      if (st === 'soon' && (HSI_IDS.includes(id) || FINE_IDS.includes(id) || id === 'hsi')) continue;   // the same machine is shown in the other way
      if (st === 'own' || st === 'have' || st === 'small' && Career.bought(save, id)) L.have.push(x); else if (st === 'soon' || soonIds.includes(id) && st !== 'buy') L.soon.push(x);
      else if (st === 'buy' || st === 'econ') { const b = (Career.kitId(id) || /^T/.test(id) && TIERS[id.slice(1)].prim) && st === 'buy' ? Career.offer(save, id, true) : null; x.two = !!o.keep || !!b && b.price < o.price; x.min = b ? Math.min(b.price, o.price) : o.price; L.buy.push(x); if (id === 'line' && save.up.lines) L.have.push({ id: 'lines', o }); }
      else if (st !== 'no' || g !== 'cr') L.not.push(x);
    }
    const rank = (x) => x.o.state === 'econ' ? 2 : save.money >= x.min ? 0 : 1; L.buy.sort((a, b) => rank(a) - rank(b) || a.min - b.min);
    // (the crushers he has keep their places: they used to change order at every tap, so the one he had just chosen was gone from under his finger. Ørjan, 1.1.2027)
    return L;
  }
  const shopName = (id) => id === 'lines' ? `Extra line${save.up.lines > 1 ? 's' : ''}: ${save.up.lines}` : id === 'line' ? save.up.lines && Career.offer(save, 'line').state === 'own' ? `Extra lines: ${save.up.lines}` : save.up.lines ? 'Second extra line' : SHOP.line[1] : SHOP[id] ? SHOP[id][1] : crName(id);
  // a crusher's picture on its row; nothing is decoded before the row is on the screen
  const thumb = (id) => shopGroup(id) === 'cr' ? `<span class="sth">${picOf(HSI_IDS.includes(id) ? 'hsi' : FINE_IDS.includes(id) ? id.slice(0, -1) : id).replace('<img', '<img loading="lazy"')}</span>` : '';
  function shopRow({ id, o, two, min }, where) {
    const cr = !SHOP[id], open = shopOpen === id, say = cr ? crusherSay(id) : null, own = o.state === 'own', pre = o.state === 'buy' ? o.parts.slice(0, -1).map(x => PART[x.id]) : [], needs = pre.length ? `Needs ${pre.length > 1 ? pre.length + ' other things' : pre[0]}: included.` : '';
    const line = cr ? say[1] : needs || (typeof SHOP[id][2] === 'function' ? SHOP[id][2]() : SHOP[id][2]), pt = /^T/.test(id) && TIERS[id.slice(1)].prim, miss = own && (Career.kitId(id) || pt) ? Career.kitMissing(save, pt || id).length : 0;
    const runs = cr && (/^T/.test(id) || CONE_IDS.concat(HSI_IDS, FINE_IDS).includes(id)), next = own && runs && /^T/.test(id) === (Career.machineToday(save) !== 'cone');   // next: the one machine he runs when he starts the shift
    const right = where === 'have' ? own && (!cr || next || !runs) ? `<span class="chip run">${next ? 'Next shift' : 'In use'}</span>` : `<button class="btn sm" ${/^T/.test(id) ? `data-usejaw="${id.slice(1)}"` : `data-usecone="${CONE_IDS.concat(HSI_IDS, FINE_IDS).indexOf(id)}"`}>Use this one</button>` : where === 'not' ? `<em>${notNow(o)}</em>`
      : two ? open ? '' : `<button class="btn sm buy two ${save.money >= min ? 'pri' : 'short'}" data-more="${id}"><small>From</small>${kr(min)}</button>` : offerBtn(o);
    return `<div class="srow ${open ? 'open' : ''}${next ? ' next' : ''}" data-item="${id}"><div class="srh"><button class="srm" data-more="${id}" aria-expanded="${open}">${thumb(id)}<span><b>${shopName(id)}</b><small>${line}</small>${cr && needs ? `<small class="with">${needs}</small>` : ''}${own && runs && !next ? '<small class="with">Ready in the plant</small>' : ''}${miss && !open ? `<small class="with">Parts you can add: ${miss}</small>` : ''}</span></button>${right}</div>${open ? shopMore(id, o, two) : ''}</div>`;
  }
  const notNow = (o) => o.state === 'jaw' ? 'Not for this jaw' : o.state === 'no' ? 'Too heavy a jaw' : 'Bigger one owned';
  // what is behind a row or a chip: all there is to know about it, and the choices
  function shopMore(id, o, two) {
    const cr = shopGroup(id) === 'cr', u = UPGRADES.find(x => x.id === (id === 'lines' ? 'line' : id)), T = /^T/.test(id) ? TIERS[+id.slice(1)] : null, pt = T && T.prim, say = cr ? crusherSay(id) : null, own = o.state === 'own', note = u && u.note && u.note(save), i = CONE_IDS.concat(HSI_IDS, FINE_IDS).indexOf(id);
    const tr = own || o.state === 'have' ? Career.trialOf(save, id) : null;
    const end = id === 'lines' ? '' : tr ? `<button class="btn sm wide two" data-giveback="${id}"><small>Return it</small>${kr(tr.back)}</button>` : o.state === 'have' ? T && Career.jawKept(save, T.id) ? '' : `<button class="btn sm wide two" ${T ? `data-selljaw="${id.slice(1)}"` : `data-sellcone="${i}"`}><small>Sell it</small>${kr(T ? Career.jawWorth(save, T.id) : Career.coneWorth(save, i))}</button>` : two ? T && !pt ? jawBtns(o) : crusherBtns(id, o) : '';
    return `<div class="smore">${cr ? `<div class="mcp">${picOf(HSI_IDS.includes(id) ? 'hsi' : FINE_IDS.includes(id) ? id.slice(0, -1) : id)}<em>${say[0]}</em></div>` : ''}${u && u.name !== shopName(id) ? `<div class="t">${u.name}</div>` : ''}${say ? `<div class="d">${say[2]}</div>` : ''}<div class="d">${u ? u.desc : T.note || ''}</div>${i >= 0 ? `<div class="d">${i > 5 ? Object.values(FINE).find(q => q.id === id).d : i > 2 ? 'Throws the coarse stone to bits. Cheaper than a cone, but the bars wear fast, and steel breaks them.' : 'Crushes the coarse stone you have made into chippings that pay better.'}</div>` : ''}
      ${note ? `<div class="d note">${note}</div>` : ''}${o.state === 'jaw' ? '<div class="with">It goes on a PE-600 or bigger. Take that jaw into use first.</div>' : ''}${CREWED.some(x => x[0] === id) && (own || o.state === 'small') ? '<div class="spec">Run it yourself: coming soon</div>' : ''}
      ${T ? `<div class="spec">Feed opening ${fmt.n(T.gape)} mm · max block ${fmt.n(T.feed)} mm · CSS ${T.css[0]}–${T.css[1]} mm · ${fmt.n(T.cap[0])}–${fmt.n(T.cap[1])} t/h · ${T.kw} kW · ${T.rpm} rpm · ${T.weight} t</div>` : say ? `<div class="spec">${say[3]}</div>` : ''}
      ${id !== 'lines' && o.state === 'buy' ? offerNote(o) + (two && !T ? i > 5 ? '<div class="spec">Pry bar and chain come with it.</div>' : '<div class="spec">Sledge, pry bar and chain come with it.</div>' : '') + sumHTML(o) : ''}${o.state === 'buy' && Career.trialOpen(save, id) ? '<div class="spec">Not happy with it? Return it after one shift and lose only 5% of the price.</div>' : ''}${tr ? `<div class="d note">${tr.fee ? `On trial: you can return it now, before the next shift. The fee is ${kr(tr.fee)}.` : 'On trial: run one shift with it. If you are not happy, return it and lose only 5% of the price.'}</div>${tr.old !== null ? `<div class="d note">You get your ${TIERS[tr.old].name} back.</div>` : ''}` : ''}${pt ? primNote(o, T.id) : ''}${own && i >= 0 ? kitHTML(id) : own && pt ? kitHTML(pt) : ''}${end ? `<div class="end">${end}</div>` : ''}</div>`;
  }
  // the price, part by part
  function sumHTML(o) {
    if (o.parts.length < 2 && !o.trade) return '';
    return `<div class="sum">${o.parts.map(p => { const v = UPGRADES.find(x => x.id === p.id), last = p === o.parts[o.parts.length - 1], back = last && o.trade ? o.trade.kr : 0; return `<span>${v ? v.name : TIERS[p.id.slice(1)].name}</span><b>${kr(p.price + back)}</b>${back ? `<span>Part exchange</span><b>−${kr(back)}</b>` : ''}`; }).join('')}<span>Price</span><b>${kr(o.price)}</b></div>`;
  }
  const picOf = (id) => { const p = typeof SHOP_PICS !== 'undefined' && SHOP_PICS[/^T\d\.5/.test(id) ? TIERS[id.slice(1)].prim : id]; return p ? `<img src="${p[Look.on ? 'new' : 'classic']}" alt="" decoding="async">` : ''; };
  // the company's own colours, under More
  function tabLooks(el) {
    const C = Career.cos(save);
    el.innerHTML = `<div class="card"><div class="d">Paint the crusher and the plant in your own colours. Paid with what you earn; it changes nothing but the look.</div>
      <div class="row" style="flex-wrap:wrap">${Career.PAINTS.filter(p => !p.veteran || save.veteran).map(p => { const own = C.own.includes(p.id), on = C.paint === p.id, col = p.rgb || TIERS[save.tier].paint[0];
        return `<button class="btn sm ${on ? 'pri' : ''}" data-paint="${p.id}" ${!own && save.money < p.price ? 'disabled' : ''}><span style="display:inline-block;width:1em;height:1em;border-radius:50%;vertical-align:-.15em;margin-right:.4em;background:rgb(${col.join(',')});border:1px solid rgba(255,255,255,.4)"></span>${p.name}${own ? '' : ' · ' + kr(p.price)}</button>`; }).join('')}</div>
      <div class="row"><button class="btn sm ${C.decalOn ? 'pri' : ''}" id="bDecal" ${!C.decal && save.money < Career.DECAL_PRICE ? 'disabled' : ''}>${C.decal ? (C.decalOn ? 'Company name on the crusher: on' : 'Company name on the crusher: off') : 'Company name on the crusher · ' + kr(Career.DECAL_PRICE)}</button></div></div>`;
    el.querySelectorAll('[data-paint]').forEach(b => b.onclick = () => { if (!tapOk()) return; const r = Career.buyPaint(save, b.dataset.paint); if (r === 'money') toast('Not enough money in the account.', 2400, 'bad'); else { Sound.ui('click'); studioEv('paint', { p: b.dataset.paint }); } Career.store(save); renderOffice(); });
    if ($('bDecal')) $('bDecal').onclick = () => { if (!tapOk()) return; const r = Career.buyDecal(save); if (r === 'money') toast('Not enough money in the account.', 2400, 'bad'); else Sound.ui('click'); Career.store(save); renderOffice(); };
  }
  function tabUpgrades(el) {
    const cr = shopG === 'cr', L = shopLists(shopG), can = L.buy.filter(x => x.o.state === 'buy' && save.money >= x.min).length, fold = (k, t, n, html) => `<button class="lrow" data-fold="${k}" aria-expanded="${shopFold === k}"><span><b>${t}</b></span><em>${n} ${shopFold === k ? '−' : '+'}</em></button>${shopFold === k ? `<div class="sfold">${html()}</div>` : ''}`;
    const head = (t, r) => `<div class="shh"><h3>${t}</h3><span>${r}</span></div>`, rows = (A, w) => `<div class="list">${A.map(x => shopRow(x, w)).join('')}</div>`;
    let html = `<div class="seg" role="tablist">${SHOPG.map(([k, t]) => `<button role="tab" data-g="${k}" aria-selected="${k === shopG}" class="${k === shopG ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    if (cr) html += hsCard();
    html += head('You can buy', L.buy.length ? `${can} of ${L.buy.length} you can afford` : '0') + (L.buy.length ? rows(L.buy, 'buy') : '<p class="muted">You have it all.</p>');
    html += head('You have', L.have.length) + (!L.have.length ? '<p class="muted">Nothing here yet.</p>' : cr ? [L.have.filter(x => /^T/.test(x.id)), L.have.filter(x => !/^T/.test(x.id))].map((A, i) => A.length ? `<div class="shk">${i ? 'Crushes the coarse stone again' : 'Rock from the face'}</div>` + rows(A, 'have') : '').join('') : `<div class="chips">${L.have.map(({ id, o }) => `<button class="hch ${shopOpen === id ? 'open' : ''}" data-more="${id}" data-item="${id}" aria-expanded="${shopOpen === id}">${shopName(id)}</button>${shopOpen === id ? shopMore(id, o) : ''}`).join('')}</div>`);
    if (L.not.length) html += head('Not for sale now', L.not.length) + rows(L.not, 'not');
    if (cr) html += `<div class="list folds">${L.soon.length ? fold('soon', 'Coming soon', L.soon.length, () => `<div class="mcs">${CREWED.concat(SOON).filter(x => L.soon.some(q => q.id === x[0])).map(([id, kind, name, , , line]) => `<div class="card mc soon" data-item="${id}"><div class="mcp">${picOf(id)}<em>${kind}</em><span class="chip warn">Coming soon</span></div><div class="t">${name}</div><div class="d">${line}</div></div>`).join('')}</div>`) : ''}
      ${fold('sizes', 'Compare sizes', '', () => `${sizeSVG(save.tier)}${othersHTML()}<div class="spec">All crushers drawn to the same scale. Height and weight under each. The figure is a 1.8 m person.</div>`)}</div>`;
    if (Career.ek(save) === 1 && !save.over) html += `<div class="card"><div class="d">A bigger jaw, bigger cones, a washing plant, a rail siding and more quarries are in the longer economy.</div><div class="row"><button class="btn sm" id="bMoreEcon">See the upgrade</button></div></div>`;
    html += `<p class="muted">Short of money? Borrow from the bank with the machines as security.</p>`;
    el.innerHTML = html;
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { shopG = b.dataset.g; try { localStorage.setItem('rc_shop', shopG); } catch (e) { /* ignore */ } Sound.ui('click'); renderOffice(); });
    el.querySelectorAll('[data-fold]').forEach(b => b.onclick = () => { shopFold = shopFold === b.dataset.fold ? '' : b.dataset.fold; Sound.ui('click'); renderOffice(); });
    if ($('bHsUse')) $('bHsUse').onclick = () => { if (tapOk() && hsUse()) renderOffice(); };
    if ($('bHsBuy')) $('bHsBuy').onclick = async () => {
      const k = kitIap(), o = hsOffer(), b = $('bHsBuy'); if (!k || !o || b.disabled) return; b.disabled = true; b.textContent = 'Opening store…';
      try { await k.iap.buy(o.id); } catch (e) {} if (mode === 'office') renderOffice();
    };
    if ($('bMoreEcon')) $('bMoreEcon').onclick = () => upgradeDialog('equipment');
    el.querySelectorAll('[data-econ]').forEach(b => b.onclick = () => { if (tapOk()) upgradeDialog('equipment'); });
    el.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { shopOpen = shopOpen === b.dataset.more ? '' : b.dataset.more; Sound.ui('click'); renderOffice(); });
    // too dear: say how much is missing. A machine that takes the place of another asks once more
    const short = (o) => { if (save.money >= o.price) return false; const lend = Math.max(0, Career.loanLimit(save) - save.loan); toast(`${kr(Math.ceil(o.price - save.money))} short.${lend > 0 ? ` The bank lends you up to ${kr(lend)}.` : ''}`, 2800); return true; };
    const sure = (b, o) => { if (!o.trade || /^T/.test(o.trade.id) || b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = 'Yes, swap'; toast(`It takes the place of your ${o.trade.id === 'hsi' ? 'impact crusher' : 'cone'}. Tap again to swap.`, 3600); return false; };
    el.querySelectorAll('[data-tier]').forEach(b => b.onclick = () => { const keep = !!b.dataset.keep, bareJ = !!b.dataset.barejaw, o = Career.offer(save, 'T' + b.dataset.tier, bareJ); if (!tapOk() || short(keep ? { price: o.keep } : o)) return; const was = save.tier, told = ordersLost(); if (Career.buyTier(save, +b.dataset.tier, keep, bareJ) === 'ok') { studioEv('tier', { tier: save.tier }); Sound.ui('cash'); if (save.jaws && save.jaws[was]) toast(`${TIERS[save.tier].name} delivered and in use. Your ${TIERS[was].name} stays in the yard: choose between them here.`, 5200, 'good'); else toast(`${TIERS[save.tier].name} delivered and installed. The plates are new. It swallows the rock the old one choked on, and eats it faster: a bigger truck or a second one keeps it fed, and a coarser blast plan (Workshop → Quarry) makes the rock cheaper.`, 7000, 'good'); told(); Career.store(save); goalsTick(null); renderOffice(); } });
    el.querySelectorAll('[data-usejaw]').forEach(b => b.onclick = () => { if (tapOk()) takeJaw(+b.dataset.usejaw); });
    el.querySelectorAll('[data-usecone]').forEach(b => b.onclick = () => {
      const k = +b.dataset.usecone; if (!tapOk() || (save.up.cone || 0) !== k && Career.useCone(save, k) !== 'ok') return; $('toast').classList.remove('show'); Sound.ui('click'); tq.length = 0; tCur = null; const no = Career.coneNo(save);
      if (no) { delete save.at; toastNow(no, 4200, 'bad'); } else { save.at = 'cone'; toastNow(`${secOf(k).name} is in use from the next shift.`, 3000, 'good'); }
      studioEv('usecone', { size: save.up.cone || 0 }); Career.store(save); renderOffice(); idleDo(prepIdle);
    });
    el.querySelectorAll('[data-sellcone]').forEach(b => b.onclick = () => {
      if (!tapOk()) return; const i = +b.dataset.sellcone, name = secOf(i).name, v = Career.coneWorth(save, i);
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, sell it'; toast(`The ${name} is in ${Math.round(Career.coneState(save, i) * 100)}% condition. Tap again to sell it.`, 3600); return; }
      if (Career.sellCone(save, i) === 'ok') { studioEv('sellcone', { size: i }); Sound.ui('cash'); tq.length = 0; tCur = null; toastNow(`${name} sold for ${kr(v)}.`, 3000, 'good'); }
      Career.store(save); renderOffice();
    });
    el.querySelectorAll('[data-giveback]').forEach(b => b.onclick = () => {
      if (!tapOk()) return; const id = b.dataset.giveback, t = Career.trialOf(save, id), name = shopName(id); if (!t) return;
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, return it'; if (/^T/.test(id)) { const L = Career.jawLoss(save, +id.slice(1)); if (L.orders && save.tier !== +id.slice(1)) toast(`${fmt.pl(L.orders, 'order')} you have taken can only be done with it.`, 4200, 'bad'); } return; }
      if (Career.giveBack(save, id) === 'ok') { studioEv('giveback', { k: id, used: t.used }); Sound.ui('cash'); tq.length = 0; tCur = null; toastNow(`${name} returned. You got ${kr(t.back)} back.`, 3600, 'good'); }
      Career.store(save); renderOffice(); idleDo(prepIdle);
    });
    // sold for good: asked once more, with its condition and what goes with it
    el.querySelectorAll('[data-selljaw]').forEach(b => b.onclick = () => {
      if (!tapOk()) return; const id = +b.dataset.selljaw, name = TIERS[id].name, v = Career.jawWorth(save, id);
      if (!b.dataset.sure) {
        const L = Career.jawLoss(save, id); b.dataset.sure = 1; b.textContent = 'Yes, sell it';
        toast(id ? `The ${name} is in ${Math.round(Career.jawState(save, id) * 100)}% condition. Tap again to sell it.` : `Tap again to sell the ${name}.`, 3600);
        if (L.orders) toast(`${fmt.pl(L.orders, 'order')} you have taken can only be done with it.`, 4200, 'bad'); if (L.lines) toast('Your extra lines crush less without it.', 3600, 'bad'); return;
      }
      if (Career.sellJaw(save, id) === 'ok') { studioEv('selljaw', { tier: id }); Sound.ui('cash'); tq.length = 0; tCur = null; toastNow(`${name} sold for ${kr(v)}.`, 3000, 'good'); }
      Career.store(save); renderOffice();
    });
    el.querySelectorAll('[data-kit]').forEach(b => b.onclick = () => { if (!tapOk()) return; const [id, part] = b.dataset.kit.split(':'), o = Career.kitOffer(save, id, part); if (!o || short(o)) return; if (Career.buyKit(save, id, part) === 'ok') { studioEv('kit', { k: id, p: part }); Sound.ui('cash'); toast(`${o.name} fitted.`, 2200, 'good'); } Career.store(save); goalsTick(null); renderOffice(); idleDo(prepIdle); });
    el.querySelectorAll('[data-buy],[data-bare]').forEach(b => b.onclick = () => { if (!tapOk()) return; const bare = !!b.dataset.bare, id = b.dataset.buy || b.dataset.bare, o = Career.offer(save, id, bare); if (short(o) || !sure(b, o)) return; const r = Career.buyUpgrade(save, id, bare); if (r === 'ok') { studioEv(bare ? 'upgrade-bare' : 'upgrade', { k: id, money: Math.round(save.money) }); { const mk = Career.canMake(save).concat(Career.ALLIN), lost = save.contracts.filter(c => !mk.includes(c.key) && !(save.stock[c.key] >= c.t - c.made)); if (lost.length) setTimeout(() => toast(`With the new plant you no longer make ${[...new Set(lost.map(c => PRODUCTS[c.key].name))].join(', ')}. ${lost.length === 1 ? 'That order' : 'Those orders'} can only be filled from stock; cancel under Orders if needed.`, 6000), 400); } Sound.ui('cash'); toast(CONE_IDS.includes(id) ? 'Delivered and installed. To run it yourself, choose Cone before you start a shift.' : 'Delivered and installed.', CONE_IDS.includes(id) ? 3600 : 2200, 'good'); } Career.store(save); goalsTick(null); renderOffice(); idleDo(prepIdle); if (r === 'ok') setTimeout(tourCheck, 900); });
  }
  const statsHTML = () => `<div class="ledger"><span>Days worked</span><span>${save.stats.days}</span><span>Total tonnes delivered</span><span>${tt(save.stats.totalT)} t</span><span>Total revenue</span><span>${kr(save.stats.totalKr)}</span><span>Best day</span><span>${tt(save.stats.bestDay)} t</span><span>Orders delivered</span><span>${save.stats.ordersDone || 0}${save.stats.ordersLate ? ` (${save.stats.ordersLate} lost)` : ''}</span><span>Rocks crushed in the jaw</span><span>${fmt.n(save.stats.crushes)}</span><span>Sledgehammer blows</span><span>${fmt.n(save.stats.blows)}</span><span>Blocks split by hand</span><span>${fmt.n(save.stats.splits || 0)}</span></div>`;
  // what is left first, then what is done
  const goalsHTML = () => { const L = (Career.nextGoal(save), Career.goalsOf(save)), dn = (g) => save.goals && save.goals.done[g.id]; return `<div class="ms">${L.filter(g => !dn(g)).concat(L.filter(dn)).map(g => { const d = dn(g); return `<div class="msi ${d ? 'ok' : ''}"><span class="tick">${d ? '✓' : '○'}</span><div><b>${g.name}</b>${d ? `<span class="spec">day ${d}</span>` : `<span class="spec">${g.how}</span>`}</div></div>`; }).join('')}</div>`; };
  function tabBank(el) {
    const lim = Career.loanLimit(save);
    // PTL M-02: never offer more than the bank will lend (takeLoan caps at the limit)
    const room = Math.max(0, lim - save.loan), room1 = Math.min(100000, room), room5 = Math.min(500000, room);
    const pay = Career.repayable(save);   // the repay buttons show what is really repaid: never more than the account holds
    el.innerHTML = `
      <div class="card"><div class="t">Investment loan</div>
        <div class="d">Interest ${Math.round(Career.LOAN_RATE * 100)}% a year, and ${Math.round(Career.LOAN_FEE * 100)}% of each new loan. Your machines are the security.</div><div class="d">Never stay below ${kr(-100000)} for five days: that is bankruptcy.</div>
        <div class="ledger"><span>Current loan</span><span>${kr(save.loan)}</span><span>Loan limit</span><span>${kr(lim)}</span><span>Interest per day</span><span>${kr(save.loan * Career.LOAN_RATE / 250)}</span>${save.investor ? `<span>Investor</span><span>${Math.round(save.investor.share * 100)}% of income until day ${save.investor.until}</span>` : ''}</div>
        <div class="row"><button class="btn sm" id="bL1" ${room1 > 0 ? '' : 'disabled'}>Borrow ${kr(Math.max(room1, 0) || 100000)}</button>${room5 > room1 ? `<button class="btn sm" id="bL5">Borrow ${kr(room5)}</button>` : ''}${pay > 100000 ? `<button class="btn sm" id="bR1">Repay ${kr(100000)}</button>` : ''}<button class="btn sm" id="bRA" ${pay ? '' : 'disabled'}>${pay && pay >= save.loan ? 'Repay all · ' + kr(pay) : pay ? 'Repay ' + kr(pay) + ' (all in the account)' : 'Repay'}</button></div>
        ${save.loan > 0 && !pay ? '<div class="spec">Nothing to repay with: the account is empty.</div>' : ''}
      </div>`;
    const a = (id, fn) => $(id).onclick = () => { if (!tapOk()) return; const r = fn(); if (r === 'limit') toast('The bank says no: loan limit reached.', 2600, 'bad'); Career.store(save); renderOffice(); };
    a('bL1', () => Career.takeLoan(save, room1)); if ($('bL5')) a('bL5', () => Career.takeLoan(save, room5)); if ($('bR1')) a('bR1', () => Career.repay(save, 100000)); a('bRA', () => Career.repay(save, save.loan));
  }
  // the words of the trade: a list of names, a tap on one opens what it means. All of it is in the page, so that the search finds words in the explanations too
  const bookWords = () => [
      ['Jaw crusher', 'The swing jaw hangs from an eccentric shaft. The bottom is held by the toggle plate. Each revolution, the jaw squeezes the rock against the fixed jaw and lets it drop a little further.'],
      ['Nip angle', 'The angle between the jaws, about 19–23°. Too steep and the rock “boils”: it bounces up instead of being crushed.'],
      ['CSS / OSS', 'Closed and open side setting at the bottom. CSS sets the top size of the product. Stroke = OSS − CSS.'],
      ['Choke feeding', 'Keep the crushing chamber full. Rock then crushes against rock, shape improves and capacity peaks. Overfilled means overload.'],
      ['Toggle plate', 'The fuse. If steel gets into the jaw, it breaks instead of the frame. Keep a spare in stock.'],
      ['Hydraulics', 'Cylinders instead of toggle and shims: opens the setting on steel and overload, and empties the chamber in seconds.'],
      ['Jaw plates', 'Manganese steel that work-hardens in use. Wears most at the bottom. Turned once, then replaced.'],
      ['Oversize blocks', 'Bigger than about 85% of the feed opening. They bridge over the opening. Break them with a sledgehammer on top of the block, or with a boom-mounted hydraulic breaker.'],
      ['Time-lapse', 'An 8-hour shift runs in about 2½ minutes, so you see a sample of the rock: every stone on screen stands for about 190 real stones. The tonnes are real: a PE-400×600 makes 130–500 t a day, a PE-600×900 400–1,400 t. The figure under Tip load shows what one tip counts as.'],
      ['Safety', 'Never a sledgehammer or hands down in the jaw while it runs. Lock out before you work with the pry bar. Lift jammed blocks out with the chain: the hoist lifts the block clear of the mouth and holds it there until you set it aside or drop it: it falls back from where it hangs.'],
      ['Point load', 'The force needed to break a rock, F ≈ Is50 · D². Granite and gabbro are tough; marble and mica schist give way more easily.'],
      ['Energy', 'Bond\'s law: work index Wi in kWh/t. Every crush takes energy from the flywheel, and the speed dips.'],
      ['Products', 'Unscreened 0/63, 0/90, 0/120 and 0/250 by top size (D95). With a screen: 0/32, 32/63, 63/120, 120/250. With a cone crusher: 0/4, 4/8, 8/16, 16/32.'],
      ['Blast plan', 'The rock size comes from the bench, not from the crusher. Fine blasting costs more explosive but gives rock a small jaw can take; coarse blasting is cheaper but makes blocks a small jaw chokes on. A big jaw pays for itself on cheap, coarse rock.'],
      ['Haulage', 'The truck sets the load: a tractor with a tipping trailer, a dump truck of 25 or 40 t, or a 60 t hauler. A bigger crusher eats a load faster, so a bigger truck or a second one keeps it fed.'],
      ['Soil and fill', 'The top of the bench brings soil and gravel. Stripping the overburden keeps it out of the loads; a scalper under the grizzly takes what still comes and makes cheap fill of it, so it does not spoil your product.'],
      ['Secondary crushers', 'Cone crusher: compressive, little wear in hard rock. Impact crusher (HSI): cubical chippings that pay more, but the blow bars wear fast in hard, abrasive rock. VSI: rock-on-rock, makes manufactured sand.'],
      ['Running the cone', 'With a cone of your own you choose before each shift: run the jaw, or run the cone. The cone eats the coarse stone you have made with the jaw (32/63, 63/120 and coarser) and turns it into chippings that pay better. A bigger cone takes bigger stone.'],
      ['Mobile crusher', 'On crawler tracks the jaw walks to the face: a short haul, less diesel, and you choose the bench: soft rock on top, hard rock deep down.'],
      ['Seasons', 'Short days in winter: without floodlight masts the plant is dark in the morning and overtime ends at sunset. Rain makes the rock slippery, frost and snow slow the market down.'],
      ['Flakiness (FI)', 'The share of flat, slabby stones in the chippings. Asphalt and concrete want cubical stones, FI 20–25 or less. A jaw alone makes flat stones; a cone is better, an impact crusher or VSI best. Schist and gneiss split flat, and worn plates make it worse.'],
      ['Frame agreements', 'A regular customer takes a set amount every week for four weeks at a fixed price. Deliver every week for a 5% bonus; a week three days late ends the agreement.'],
      ['Tenders', 'On Mondays a big job may go out to tender. Bid sharp, at list or at a premium: the lower the price, the better your chance. Reputation helps. The result comes after the next shift.'],
      ['While you are away', 'A small crew keeps one line going, up to 14 hours: the output goes to the stockpile. Extra lines make it more.'],
      ['Bankruptcy', 'Five days below the overdraft limit and the bank pulls the plug. An investor can rescue the company on hard terms: equipment sold at half price, more loan, and a share of your income for a while.'],
      ['New quarries', 'After the first grand project, landowners offer you new quarries with other rock, prices and markets, each with its own grand project.']
  ].concat(save && Career.ek(save) > 1 ? [
      ['Several quarries', 'With a PE-1200, a secondary crusher, two trucks and an extra line you can buy a second quarry (Quarries). You work at one of them; managers run the others and pay you 15–30% of what you earned there on your last shifts. Change place any day: orders at the quarry you leave wait for you.'],
      ['The big plant', 'From the PE-1200 on (Shop). Most of what a big jaw makes is coarse, and a small secondary cone cannot take it all: the rest is sold as 63/120. Bigger cones turn it into chippings. A large screen, a washing plant, a transformer station and a rail siding make more of every tonne.'],
      ['Armourstone', 'Big blocks for breakwaters, sea walls and river banks (EN 13383, heavy gradings 1–3 t and 3–6 t). With the sorting grapple, an excavator at the face takes the blocks out of each load before the truck leaves: only the ones too big for your jaw, or every block of a tonne or more. Sorted blocks are never crushed, so they cost no plates and no breaker time, but they are not crushed product either. Blocks you set aside with the chain go to the stack too.'],
      ['The 60 t hauler and the PE-1500', 'The PE-1500×2000 takes blocks up to 1.3 m, but only a 60 t rigid hauler brings rock fast enough to keep it fed. The big face shovel that loads it also loads bigger blocks: with Big holes up to about 1.8 m. Break them, or sort them out as armourstone.'],
      ['Grand Project II', 'After the first grand project, the same client comes back for the next phase, a million tonnes on (at 2,000,000 t in total for a company that upgraded after its first). Three big lots at a premium and a completion bonus.']
  ] : []);
  function bookHTML() {
    const row = (n, more) => `<div class="hw"><button class="lrow" data-word aria-expanded="false"><span><b>${n}</b></span><em aria-hidden="true">+</em></button><div class="wsx">${more}</div></div>`;
    return `<h3>Words and rules</h3><input type="text" id="bookQ" placeholder="Search" aria-label="Search" autocomplete="off" maxlength="30">
      <div class="list hb" id="bookL">${row('The parts of a jaw crusher', `
      <svg viewBox="0 0 640 520" role="img" aria-label="Cross-section of a single-toggle jaw crusher with the parts named">
        <circle cx="120" cy="90" r="78" fill="none" stroke="#5a7fa0" stroke-width="10"/>
        <circle cx="120" cy="90" r="16" fill="#2a2c2f" stroke="#888" stroke-width="2"/>
        <polygon points="110,100 160,110 300,440 230,450 120,140" fill="#3d6d9a" stroke="#1a2a3a" stroke-width="2"/>
        <polygon points="160,110 300,440 312,436 172,106" fill="#7a7a76"/>
        <polygon points="420,90 440,90 440,450 420,450" fill="#7a7a76"/>
        <polygon points="440,70 600,70 600,470 440,470" fill="#3d6d9a" stroke="#1a2a3a" stroke-width="2"/>
        <line x1="250" y1="445" x2="170" y2="475" stroke="#ccc" stroke-width="10" stroke-linecap="round"/>
        <rect x="120" y="455" width="40" height="40" fill="#2c4e70"/>
        <line x1="230" y1="460" x2="80" y2="500" stroke="#b13b1c" stroke-width="4"/>
        <path d="M172 110 L420 110" stroke="#ffd000" stroke-dasharray="6 6"/>
        <path d="M305 438 L420 438" stroke="#8fc46a" stroke-width="3"/>
        <g fill="#f1ece2" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-size="17">
          <text x="212" y="48">Flywheel + eccentric shaft</text>
          <text x="166" y="190" transform="rotate(69 166 190)">Swing jaw (pitman)</text>
          <text x="452" y="250">Fixed jaw</text>
          <text x="250" y="102">Feed opening (gape)</text>
          <text x="318" y="430">CSS</text>
          <text x="96" y="515">Toggle plate · shims · tension rod</text>
          <text x="300" y="190">Chamber</text>
          <text x="300" y="210">nip angle ≈ 20°</text>
        </g>
      </svg>`)}${bookWords().map(([a, b]) => row(a, `<p>${b}</p>`)).join('')}</div><p class="muted hidden" id="bookNo">No word like that.</p>`;
  }
  // the lessons: a list with what he has read ticked off, and one page for each (src/learn.js)
  const lessonsRead = () => Learn.LESSONS.filter(l => save && save.tut['l_' + l.id]).length;
  function learnHTML() {
    const tours = save && mode === 'office' ? Learn.TOURS.filter(t => t.has(save)) : [];
    const row = (at, mark, name, end, cls = '') => `<button class="lrow lless ${cls}" ${at}><i>${mark}</i><b>${name}</b><em>${end}</em></button>`;
    return `<h3>Learn it step by step${save ? ` · ${lessonsRead()}/${Learn.LESSONS.length}` : ''}</h3><div class="list">${tours.map(t => row(`data-tour="${t.id}"`, '▶', t.name, 'Tour')).join('')}
      ${Learn.LESSONS.map(l => { const d = save && save.tut['l_' + l.id]; return row(`data-lesson="${l.id}"`, d ? '✓' : '○', l.name, '›', d ? 'ok' : ''); }).join('')}${row('id="bHowTo"', '○', 'Contracts: how to', '›', 'how')}</div>`;
  }
  function wireLearn(el, redraw) {
    el.querySelectorAll('[data-lesson]').forEach(b => b.onclick = () => lesson(el, Learn.LESSONS.findIndex(l => l.id === b.dataset.lesson), redraw));
    el.querySelectorAll('[data-tour]').forEach(b => b.onclick = () => { if (tapOk()) tourStart(b.dataset.tour); });
    el.querySelectorAll('[data-word]').forEach(b => b.onclick = () => { const on = b.parentNode.classList.toggle('open'); b.setAttribute('aria-expanded', on); b.lastElementChild.textContent = on ? '−' : '+'; });
    const q = $('bookQ'); if (q) q.oninput = () => { const t = q.value.trim().toLowerCase(); let n = 0; el.querySelectorAll('.hw').forEach(w => { const on = !t || w.textContent.toLowerCase().includes(t); w.classList.toggle('hidden', !on); n += on; }); $('bookNo').classList.toggle('hidden', n > 0); };
  }
  function lesson(el, i, back) {
    const L = Learn.LESSONS, l = L[i], own = save && l.own ? l.own(save) : null, st = document.querySelector('#ovMain .sticktop'); if (save) { save.tut['l_' + l.id] = 1; Career.store(save); } studioEv('tutorial', { step: 'lesson-' + l.id });
    el.innerHTML = `<button class="btn sm odback" id="bOdBack">‹ Back</button><div class="lesson"><h2>${l.name}</h2>${Learn.PIC[l.id]()}${l.lines.map(t => `<p>${t}</p>`).join('')}
      ${own ? `<div class="card"><div class="lab">${own[0]}</div><div class="ledger">${own[1].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div></div>` : ''}
      ${i + 1 < L.length ? `<span class="lab">Next lesson</span><button class="btn pri" id="bLsNext">${L[i + 1].name}</button>` : '<button class="btn pri" id="bLsNext">Done</button>'}</div>`;
    $('bOdBack').style.top = (st ? st.offsetHeight : 0) + 'px'; $('bOdBack').onclick = back; $('bLsNext').onclick = () => i + 1 < L.length ? lesson(el, i + 1, back) : back(); I18N.flush(); $('ovMain').scrollTop = 0;
  }
  function tabBook(el) { el.innerHTML = learnHTML() + bookHTML(); wireLearn(el, () => { tabBook(el); $('ovMain').scrollTop = 0; }); $('bHowTo').onclick = () => howTo(el, () => { tabBook(el); $('ovMain').scrollTop = 0; }); }
  // ---------- settings ----------
  // Shop (studio kit runtime/40-ads.js, 45-iap.js): hidden until the server switches store_*/ads_* are on (admins see them)
  // and the app build has the RevenueCat/AdMob plugins. Products without a store price are never shown.
  /* Privacy choices also when the player has not given ad consent yet (the kit's ads.privacy() then shows Google's form) */
  const adChoices = () => { const k = window.Studio; return !!(k && k.ads && k.ads.privacy && (k.ads.ready() || k.ads.why === 'no ad consent')); };
  function shopHTML() {
    const ads = kitAds(), iap = kitIap(), ch = adChoices(); if (!ads && !iap && !ch) return '';
    const pr = iap && iap.iap.price(PAY_PID), own = ownPay();
    if (!own && !pr && !ads && !ch) return '';
    const dp = own || pr;   // Double Pay is only described when it can be bought or is owned
    return `<h3>${dp ? 'Double Pay' : 'Ads'}</h3>
      <div class="row">${own ? '<button class="btn sm pri" disabled>Double Pay: yours</button>' : pr ? `<button class="btn sm pri" id="sBuy">Double Pay forever · ${esc(pr)}</button>` : ''}${iap ? '<button class="btn sm" id="sRest">Restore purchases</button>' : ''}${ch ? '<button class="btn sm" id="sPriv">Privacy choices (ads)</button>' : ''}</div>
      ${dp ? '<p class="muted">Double Pay: every shift pays twice, for good, and no more full-screen ads. Bought once; on a new phone, tap Restore purchases.</p>' : ''}${own && ads ? '<p class="muted">With Double Pay no ad comes by itself. The bonus video after a shift is your own choice.</p>' : ''}`;
  }
  // the sound choice: the company's, or before there is one, remembered on its own (before, with no company the
  // button could only ever turn the sound off: it read "on" from a default that never changed)
  const SND_KEY = 'rc_sound';
  function soundOn() { if (save) return save.sound !== false; try { return localStorage.getItem(SND_KEY) !== '0'; } catch (e) { return true; } }
  function setSound(v) { if (save) { save.sound = v; Career.store(save); } try { localStorage.setItem(SND_KEY, v ? '1' : '0'); } catch (e) {} Sound.init(); Sound.setOn(v); }
  const sndLabel = (v) => v ? '🔊 Sound on' : '🔇 Sound off', manLabel = (v) => v ? '👷 Operator on' : '👷 Operator off';
  const setMan = (v) => { Render.man.set(v); stillT = 0; studioEv('man', { on: v ? 1 : 0 }); };
  // the two looks side by side, and switching between them: in Settings, on the one-time card and in the pause menu, any time
  const lookRow = () => `<div class="row lookrow">${['new', 'classic'].map(k => { const on = Look.on === (k === 'new'); return `<button class="btn sm look ${on ? 'pri' : ''}" data-look="${k}" aria-pressed="${on}"><i style="background-image:url(${Look.thumb[k]})"></i><span>${on ? '✓ ' : ''}${k === 'new' ? 'New' : 'Classic'}</span></button>`; }).join('')}</div>`;
  function setLook(v) {
    Look.told(); Look.set(v); try { localStorage.setItem('rc_look', v); } catch (e) {} stillT = 0; studioEv('look', { k: v, at: $('lookCard') ? 'card' : mode === 'shift' ? 'pause' : 'settings' });
    if (mode === 'office' && save) Render.prewarm(save, Career.weather(save, save.day));
  }
  // ---------- What's new: from Settings any time, and from the one-time card after an update. The newest update first; add the next one on top ----------
  // The newest update first. NEWS_ID: change it with every update that is worth a card; those who played before then see that part once (newsCheck)
  const NEWS_ID = '2027-01-02d';
  const NEWS = [
    { when: 'New in this update', items: [
      ['Chat with us in the game', 'Write to us in Settings, under Chat with Studio.grane. Tell us everything on your mind, praise and criticism alike. We take it all with an open heart. When we answer, the game pauses and our message comes up on the screen.'],
      ['Switch the operator on and off', 'The button is in the pause menu, under Sound.', 'man'],
      ['The motor can get too hot', 'Has the motor tripped? Tap Clear before you start again. If it trips time after time, it must cool for 15 minutes.'],
      ['Teeth last longer', 'The teeth of the jaw crush well until they are nearly worn out.'],
      ['The morning load fits your blast plan', 'A fine blast now gives fine stone at the start of the day too, and what was left yesterday is the same stone today.'],
      ['A quieter quarry', 'The rain no longer hisses, and it is silent in the office and during a pause.']
    ] },
    { when: '1 January 2027', items: [
      ['New machine: impact crusher', 'It throws the stone against steel plates until it breaks. Three sizes. The smallest costs less than half as much as the smallest cone crusher.'],
      ['Cheaper first steps', 'The PE-600 and the screening plant cost half of what they did. So do six of the small upgrades. What you own already keeps its value.'],
      ['Try a crusher for a shift', 'Not happy with a new crusher? Return it after one shift and lose only 5% of the price. If you traded in the old one, you get it back. Once for each crusher.'],
      ['Stone of every size', 'The crushers now make chippings of every size, not only dust and coarse stone. The grading follows real crushers.'],
      ['Lift stones from deep down', 'Is there no room for a chain? Then a hole is drilled, a bolt goes in, and the hoist lifts the stone out. Stop the crusher first.'],
      ['New sounds', 'Stones, tools and every crusher sound more like the real thing.']
    ] },
    { when: 'January 2027', items: [
      ['Auto has a switch of its own', 'It stands beside Tip load. Green means that the loads keep coming by themselves.'],
      ['Told when the gap has worn open', 'Worn teeth open the gap and make coarser stone. Now you are told before the shift, and one tap sets it back.'],
      ['Screening pays better', 'Stone from 120 to 250 mm is now sold as Rock fill 120/250. Orders for screened stone pay a little more with the smaller jaws.'],
      ['All in one pile', 'With a screening plant you can make 0/63 to 0/250 again. Choose it above the Start button.'],
      ['See the stockpile during a shift', 'Tap Delivered today. You see what lies there, and what your orders still need.'],
      ['Panels where you want them', 'Beside the crusher or under it, on the left or on the right. You choose in Settings.']
    ] },
    { when: 'December 2026', items: [
      ['Stones break like real ones', 'The jaw squeezes a stone for a few strokes. One crack grows, and the stone parts along it. Big stones catch on the teeth, and small ones slide down between them.'],
      ['Watch the jaw plates wear', 'The teeth wear down until they are gone. Worn plates crush more slowly and the gap opens, so change them in time. New plates last a little longer than before.'],
      ['Help with the gap', 'The Workshop shows the gap each order needs, and one tap sets it.'],
      ['Tours and lessons', 'The screening plant and the secondary crusher can now show you round. The Handbook has seven short lessons with pictures.'],
      ['A control booth', 'On the big crushers the operator now sits in a booth and looks down into the crusher.'],
      ['See all your orders', 'Tap the order at the top during a shift, and every order you have folds out.'],
      ['The cone stays in the picture', 'It could disappear when the pile under its belt grew. That is fixed.'],
      ['Larger text', 'Buttons, gauges and labels are easier to read in the whole game.'],
      ['Signs on the piles', 'They tell you what lies in the pile and how many tonnes.'],
      ['Your own stone on the belt', 'The belt carries the stone that comes out of the crusher, and the pile grows as it lands.'],
      ['New liners in the cone', 'The cone must stand empty and stopped for about 40 minutes. In the Workshop between shifts it takes no time.'],
      ['More than one jaw', 'Keep the old jaw when you buy a new one, and choose between them under Equipment. Each has its own truck, plates and settings.'],
      ['Used jaws are worth more', 'A well kept jaw fetches up to 60% of its price. Trade it in, or sell it later under Equipment.'],
      ['Run the cone crusher yourself', 'Choose Jaw or Cone before a shift. The cone crushes the coarse stone you have made into chippings that pay better. Three sizes, under Equipment: own one or all, and choose which to use.'],
      ['More languages', 'German, Spanish, French, Italian, Polish, Portuguese, Russian and Turkish. Change language in Settings or on the title screen.'],
      ['A new look', 'Daylight, shadows and more depth. Prefer the old one? Switch between New and Classic in Settings or in the pause menu.'],
      ['See how big the crusher is', 'An operator, 1.8 m tall, stands beside it. You can switch him off in Settings.'],
      ['Easier orders', 'Every order shows what it needs, and you are told in the shift when one is finished.'],
      ['Magnet and metal detector', 'The game now explains what each of them does, and shows it when the magnet takes steel.'],
      ['Fuller loads with Big holes', 'More stone in every load, and less dust in front of the jaw.'],
      ['Keep an eye on the jaw', 'Fill it too high for too long and the motor trips. You get a warning first.'],
      ['Coming soon', 'Impact crusher, VSI sand crusher, hammer mill, twin-shaft sizer, four-roll crusher and gyratory crusher.']
    ] }
  ];
  // a picture of the pause menu made of its own buttons, so that it is right in every language and always looks like the menu; nothing in it can be tapped
  const NEWS_PIC = { man: () => `<div class="wnpic" aria-hidden="true"><em>Pause</em><div class="pgrid"><i>Stockpile</i><i>Handbook</i><i>Settings</i><i>${sndLabel(true)}</i><i class="wide on">${manLabel(true)}</i></div></div>` };
  function newsCard(last) {
    if ($('newsCard')) return; const d = document.createElement('div'); d.id = 'newsCard'; $('ovMain').parentNode.appendChild(d);
    d.innerHTML = `<div class="pad"><h2>What's new</h2>${(last === true ? NEWS.slice(0, 1) : NEWS).map(n => `<p class="lab">${n.when}</p><ul class="wn">${n.items.map(([a, b, pic]) => `<li><b>${a}</b><br><span>${b}</span>${pic ? NEWS_PIC[pic]() : ''}</li>`).join('')}</ul>`).join('')}${last === true ? '<button class="btn" id="newsAll">Earlier news</button>' : ''}<button class="btn pri" id="newsOk">${last === true ? 'Continue' : 'Back'}</button></div>`;
    $('newsOk').onclick = () => d.remove(); if ($('newsAll')) $('newsAll').onclick = () => { d.remove(); newsCard(); }; studioEv('news', last === true ? { k: NEWS_ID } : {}); I18N.flush();
  }
  // once for everybody who has had the card about languages and looks (that one leads to all the news itself)
  function newsCheck() {
    let seen = true; try { seen = localStorage.getItem('rc_news') === NEWS_ID; } catch (e) {}
    if (seen || !save || mode !== 'office' || fin || !(save.stats.days >= 1) || (window.RC_NOTOUR && DEV())) return;
    if ($('adCard') || $('wnCard') || $('lookCard') || $('newsCard') || $('tourCard') || !$('coach').classList.contains('hidden')) { setTimeout(newsCheck, 1000); return; }
    let had = false; try { had = localStorage.getItem('rc_look_card') === '1'; if (had) localStorage.setItem('rc_news', NEWS_ID); } catch (e) {} if (had) newsCard(true);
  }
  let lookSeen = false;
  function lookCheck() {   // once for everybody who played before: there are two looks, and one can switch any time
    let seen = lookSeen; try { seen = seen || localStorage.getItem('rc_look_card') === '1'; } catch (e) {}
    if (seen || !save || mode !== 'office' || fin || !(save.stats.days >= 1) || (window.RC_NOTOUR && DEV())) return;
    if ($('adCard') || $('wnCard') || $('lookCard') || $('newsCard') || $('tourCard') || !$('coach').classList.contains('hidden')) { setTimeout(lookCheck, 1000); return; }
    lookSeen = true; try { localStorage.setItem('rc_look_card', '1'); localStorage.setItem('rc_news', NEWS_ID); } catch (e) {}
    const d = document.createElement('div'); d.id = 'lookCard'; $('ovMain').parentNode.appendChild(d);
    const draw = () => {
      d.innerHTML = `<div class="pad"><h2>🌐 Language</h2><p class="lead">New: the game speaks more languages. Tap yours.</p>${langRow()}<h2>Two looks</h2><p class="lead">Choose how the quarry looks. Tap a picture to switch.</p>${lookRow()}<p class="muted">You can switch any time: in Settings, or in the pause menu in the middle of a shift.</p><button class="btn" id="lookNews">What's new</button><button class="btn pri" id="lookOk">Continue</button></div>`;
      $('lookNews').onclick = () => newsCard();
      d.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { setLook(b.dataset.look); draw(); }); wireLang(d, draw);
      $('lookOk').onclick = () => { studioEv('look-card', { k: Look.on ? 'new' : 'classic', lang: I18N.lang }); Look.told(); d.remove(); if (mode === 'office') renderOffice(); }; I18N.flush();
    }; draw();
  }
  // one row for each setting: a tap on the name opens what it means, the button at the right end switches it
  function settingsHTML() {
    const snd = soundOn(), two = save && save.speed === 2, kit = window.Studio, S = [];
    const priv = 'See the <a href="https://studio.grane.app/crusher/privacy.html" target="_blank" rel="noopener" style="color:inherit">privacy policy</a>.';
    const row = (k, name, btn, more) => `<div class="wsr">${lineBtn('set', k, setOpen === k, `<b>${name}</b>`)}${btn}</div>${setOpen === k ? `<div class="wsx">${more}</div>` : ''}`;
    const sw = (id, on, say) => `<button class="btn sm ${on ? 'sel' : ''}" id="${id}" aria-pressed="${!!on}" aria-label="${say}">${on ? 'On' : 'Off'}</button>`, go = (id, t) => `<button class="btn sm" id="${id}">${t}</button>`;
    const opens = (k, name, now, more) => { const on = setOpen === k; return `${lineBtn('set', k, on, `<span><b>${name}</b></span><em>${on ? 'Close' : now}</em>`, 'lrow')}${on ? `<div class="wsx">${more}</div>` : ''}`; };
    const pick = (at, on, t) => `<button class="btn sm ${on ? 'sel' : ''}" ${at} aria-pressed="${!!on}">${t}</button>`, vib = !(save && save.haptics === false), stat = kit && kit.stats && kit.stats.enabled(), POS = [['auto', 'Automatic'], ['side', 'On the side'], ['under', 'Under the crusher']];
    return `<div class="list">
      ${kit && kit.ui && kit.ui.feedback ? '<button class="lrow" id="sFb"><span><b><span translate="no">💬 </span><span>Chat with Studio.grane</span></b></span><em aria-hidden="true">›</em></button>' : ''}
      ${row('snd', 'Sound', sw('sSnd', snd, snd ? 'Sound on' : 'Sound off'), '<div class="row"><button class="btn sm" id="sTest">Test sound</button></div><p id="sndSt2"></p>')}
      ${opens('lang', '🌐 Language', `<span translate="no">${(I18N.list.find(l => l[0] === I18N.lang) || ['', ''])[1].replace(/ \(.*/, '')}</span>`, langRow())}
      ${save ? opens('speed', 'Game speed', two ? '2× speed' : 'Normal', `<div class="row">${pick('data-sp="1"', !two, 'Normal')}${pick('data-sp="2"', two, '2× speed')}</div><p>You can also switch with the 1×/2× button at the top during a shift.</p>`) : ''}
      ${opens('look', 'Graphics', Look.on ? 'New' : 'Classic', `${lookRow()}<p>Tap to switch. Only the picture changes: New has daylight, shadows and more depth. The machines, the stones and the money are the same.</p>`)}
      ${row('man', 'Operator beside the crusher', sw('sMan', Render.man.on, Render.man.on ? 'Operator beside the crusher: on' : 'Operator beside the crusher: off'), '<p>He is 1.8 m tall and shows how big the crusher is.</p>')}
      ${row('notip', 'Tips during the shift', sw('sTips', !tipsOff, tipsOff ? 'Tips during the shift: off' : 'Tips during the shift: on'), '<p>Off: you only get warnings and news about your orders.</p>')}
      ${row('simv', 'Simulator view', sw('sSimv', simView, simView ? 'Simulator view: on' : 'Simulator view: off'), '<p>Only the crusher, its controls and the pause button. No orders, money, clock or messages on the screen.</p>')}
      ${opens('ctl', 'Controls', POS.find(p => p[0] === PNL.pos)[1], `<div class="row">${POS.map(([k, t]) => pick(`data-panel="${k}"`, PNL.pos === k, t)).join('')}</div><div class="row">${[['left', 'Left side'], ['right', 'Right side']].map(([k, t]) => pick(`data-hand="${k}"`, PNL.hand === k, t)).join('')}</div>
      <p>${PNL.pos === 'under' ? 'The motor and the feeder always stand in a row under the crusher.' : PNL.pos === 'side' ? 'The motor and the feeder always stand on the side you choose.' : 'The motor and the feeder move by themselves, depending on the crusher and how close you are.'}</p>`)}
      <div class="wsr"><b class="nm">Vibration</b>${sw('sHap', vib, vib ? 'Vibration on' : 'Vibration off')}</div>
      ${row('save', 'Battery saver', sw('sSave', saver, saver ? 'Battery saver on' : 'Battery saver off'), '<p>Battery saver draws 30 pictures a second and a slightly softer picture. The phone stays cooler and the battery lasts longer.</p>')}
      ${document.fullscreenEnabled && !(kit && kit.native) ? `<div class="wsr"><b class="nm">Full screen</b>${sw('sFull', document.fullscreenElement, document.fullscreenElement ? 'Leave full screen' : 'Full screen')}</div>` : ''}</div>
      ${shopHTML()}
      <div class="list">
      <button class="lrow" id="sNews"><span><b>What's new</b></span><em aria-hidden="true">›</em></button>
      ${save ? row('tips', 'Tips and guided tour', go('sTut', 'Show again'), '<p>Resets the one-time tips and the guided tour. Your milestones stay.</p>') : ''}
      ${save ? econSettingsHTML(opens) : ''}
      ${kit && kit.ui && kit.ui.cloud && kit.cloud && kit.cloud.on ? row('cloud', 'Backup', go('sCloud', 'Open'), '<p>Your company is backed up with a restore code, so you can move it to a new phone.</p>') : ''}
      ${kit && kit.stats ? row('stats', 'Share anonymous play stats', sw('sStats', stat, stat ? 'Share anonymous play stats: on' : 'Share anonymous play stats: off'), `<p>The anonymous play stats (no name) help us balance the game. ${priv}</p>`) : ''}
      ${opens('about', 'About', GAME_VERSION, `<p id="sAbout">Crusher Run: Quarry Simulator · version ${GAME_VERSION}${betaOn() ? ' · beta' : ''}<br>© 2026 Studio.grane. All rights reserved.<br>Code, graphics, sound and text may not be copied, modified or distributed without written permission. Contact: studio.grane@gmail.com</p><p>${priv}</p>`)}
      ${save ? opens('del', 'Delete company', '›', `<p id="sDelTxt">Removes ${esc(save.company)} and everything it owns. Cannot be undone.</p><div class="row"><button class="btn sm" id="sDel" style="border-color:var(--red)">Delete company</button></div>`) : ''}</div>`;
  }
  // the shop needs the kit's ads/store to be ready (they start after the server switches load): when they get ready
  // while Settings is open, it is redrawn so the shop appears at once
  let setRedraw = null, setShop = '', ownN = 0;
  const shopRefresh = () => { if (!setRedraw || !$('sSnd') || shopHTML() === setShop) return; const ov = $('ovMain'), top = ov.scrollTop; setRedraw(); ov.scrollTop = top; };
  if (window.Studio && Studio.on) { Studio.on('adsReady', shopRefresh); Studio.on('iapReady', shopRefresh); }
  // the developer's own phone: seven quick taps on the version in Settings switch this phone to the beta channel (the branch main) and back. The save is the same
  // the hammer mill, the four-roll, the sizer and the gyratory are for the beta phones until they are released (Career.fineOpen, Stations.beta); in a test: localStorage rc_hsi
  setTimeout(() => { let t = false; try { t = DEV() && localStorage.getItem('rc_hsi') === '1'; } catch (e) {} Stations._beta = betaOn() || t; });
  const betaOn = () => { try { return !!window.Studio && Studio.store.get('kit.channel', '') === 'beta'; } catch (e) { return false; } };
  let abN = 0, abT = 0;
  function aboutTap() {
    const L = window.Studio && Studio.live, n = performance.now(); if (!L || !L.channel) return; abN = n - abT < 700 ? abN + 1 : 1; abT = n; if (abN < 7) return; abN = 0;
    const on = !betaOn(), el = $('sAbout'); if (!el || $('sBeta')) return;
    const d = document.createElement('div'); d.className = 'row'; d.innerHTML = `<button class="btn sm pri" id="sBeta">${on ? 'Use the beta version on this phone' : 'Back to the normal version'}</button>`; el.after(d);
    $('sBeta').onclick = () => { $('sBeta').disabled = true; $('sBeta').textContent = 'Loading …'; if (save) Career.store(save); if (!on && window.__rcOwn) __rcOwn(); /* a test company with test money stays in the beta (tools/betatest.js) */ Studio.dev(on); L.channel(on ? 'beta' : ''); setTimeout(() => { if (betaOn() !== on) Studio.dev(!on); if ($('sBeta')) $('sBeta').parentNode.remove(); }, 25000); };
  }
  function wireSettings(redraw) {
    if ($('sAbout')) $('sAbout').onclick = aboutTap;
    document.querySelectorAll('#ovMain [data-set]').forEach(b => b.onclick = () => { setOpen = setOpen === b.dataset.set ? '' : b.dataset.set; redraw(); });
    $('sTips').onclick = () => { tipsOff = !tipsOff; setOwn('rc_notips', tipsOff); studioEv('tips', { on: tipsOff ? 0 : 1 }); redraw(); };
    $('sSimv').onclick = () => { simView = !simView; setOwn('rc_simview', simView); if (mode === 'shift') { simUi(true); if (simView) { clearNotices(); tq.length = 0; tCur = null; $('toast').classList.remove('show'); } } studioEv('simview', { on: simView ? 1 : 0 }); redraw(); };
    $('sNews').onclick = () => newsCard();
    $('sSnd').onclick = () => { setSound(!soundOn()); redraw(); };
    if ($('sTest')) $('sTest').onclick = () => { Sound.test(); setTimeout(() => { const el = $('sndSt2'); if (el) el.textContent = Sound.state === 'running' ? 'You should hear two short notes. If not, turn up the media volume.' : 'Sound is blocked (' + Sound.state + '). Tap the screen once more, or open the game in your web browser.'; }, 400); };
    document.querySelectorAll('#ovMain [data-panel]').forEach(b => b.onclick = () => { setPanel('pos', b.dataset.panel); redraw(); }); document.querySelectorAll('#ovMain [data-hand]').forEach(b => b.onclick = () => { setPanel('hand', b.dataset.hand); redraw(); });
    document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { I18N.set(b.dataset.lang); stillT = 0; redraw(); });
    document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { save.speed = +b.dataset.sp; Career.store(save); spdUi(); redraw(); });
    if ($('sFull')) $('sFull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); setTimeout(redraw, 400); };
    $('sSave').onclick = () => { saver = !saver; try { localStorage.setItem('rc_saver', saver ? '1' : '0'); } catch (e) {} if (!saver) qStart(Math.max(qRatio, 1.5)); resize(); redraw(); };
    document.querySelectorAll('#ovMain [data-look]').forEach(b => b.onclick = () => { setLook(b.dataset.look); redraw(); });
    $('sMan').onclick = () => { setMan(!Render.man.on); redraw(); };
    $('sHap').onclick = () => { if (save) { save.haptics = save.haptics === false; Career.store(save); buzz(30); } redraw(); };
    if ($('sFb')) $('sFb').onclick = () => Studio.ui.feedback();
    if ($('sCloud')) $('sCloud').onclick = () => Studio.ui.cloud();
    setRedraw = redraw; setShop = shopHTML();
    // the buy button says the store is opening while the purchase sheet loads; settings are redrawn afterwards only if
    // they are still on screen (the player may have gone on)
    const still = (b) => b.isConnected && setRedraw === redraw;
    if ($('sBuy')) $('sBuy').onclick = async () => {
      const k = kitIap(), b = $('sBuy'); if (!k || b.disabled) return;
      const txt = b.textContent; b.disabled = true; b.textContent = 'Opening store…';
      try { await k.iap.buy(PAY_PID); } catch (e) {}
      if (still(b)) redraw(); else { b.disabled = false; b.textContent = txt; }
    };
    if ($('sRest')) $('sRest').onclick = async () => {
      const k = kitIap(), b = $('sRest'); if (!k || b.disabled) return;
      b.disabled = true; const n0 = kitMsgN, o0 = ownN;
      try { await k.iap.restore(); } catch (e) {}
      if (ownN === o0 && !kitSaid(n0)) toast('No purchases to restore.', 2600);   // the kit says "Purchases restored" or "Could not reach the store" itself
      if (still(b)) redraw(); else b.disabled = false;
    };
    if ($('sPriv')) $('sPriv').onclick = () => { const k = window.Studio; if (adChoices()) k.ads.privacy(); };
    if ($('sStats')) $('sStats').onclick = () => { Studio.stats.setEnabled(!Studio.stats.enabled()); redraw(); };
    if ($('sEcon')) $('sEcon').onclick = () => upgradeDialog('settings');
    if ($('sTut')) $('sTut').onclick = () => { { const read = {}; for (const k in save.tut) if (/^l_/.test(k)) read[k] = 1; save.tut = Object.assign({ again: 1 }, read); } Career.store(save); toast('The tips and the guided tour will show again.', 2600, 'good'); };
    if ($('sDel')) { let armed = false; $('sDel').onclick = () => { if (!armed) { armed = true; $('sDel').textContent = 'Really delete?'; $('sDelTxt').textContent = 'Tap again to delete the company for good.'; return; } Career.wipe(); save = null; title(); }; }
  }
  function settings(back) {
    const ov = $('ovMain'); ov.className = 'ov'; ov.classList.remove('hidden');
    let first = true;   // a toggle redraws the page where you are; only opening it starts at the top
    const draw = () => { const top = first ? 0 : ov.scrollTop; first = false; ov.innerHTML = `<div class="pad"><h2>Settings</h2>${settingsHTML()}</div><div class="foot"><div class="row"><button class="btn pri" id="bSetBk">Back</button></div></div>`; wireSettings(draw); $('bSetBk').onclick = back; I18N.flush(); ov.scrollTop = top; };
    draw();
  }
  function handbook(back) {
    const ov = $('ovMain'); ov.className = 'ov'; ov.classList.remove('hidden');
    ov.innerHTML = `<div class="pad" id="bookP"><h2>Handbook</h2>${learnHTML()}${bookHTML()}</div><div class="foot"><div class="row"><button class="btn pri" id="bBk">Back</button></div></div>`;   // Back stays on screen
    $('bBk').onclick = back; $('bHowTo').onclick = () => howTo($('bookP'), () => handbook(back)); wireLearn($('bookP'), () => handbook(back));
  }

  // ---------- shift ----------
  function startShift() { shiftAt(Career.machineToday(save)); }
  // one machine a shift: the jaw, or the cone on the stone the jaw has made (docs/CONE-SHIFT.md). At the cone `sim` only keeps the day's tallies (sim.D):
  // the jaw is neither stepped nor drawn
  function shiftAt(at) {
    const atCone = at === 'cone'; qWait = 2500;
    armBack();
    Sound.init(); Sound.setOn(save.sound);
    weather = Career.weather(save, save.day);
    sim = newSim(save, save.seed + save.day * 101);
    shiftT = 0; lastLoadT = 0; otAsked = false; otOn = false; otEnd = OT_MAX; $('bOT').classList.add('hidden'); paused = false; sl = null; br = null; autoFeed = !!save.autoFeed && !!save.tut.coachShift; tool = null;
    if (simView || tipsOff) { for (let i = tq.length - 1; i >= 0; i--) if (tq[i].kind !== 'bad') tq.splice(i, 1); if (tCur && tCur.kind !== 'bad') { clearTimeout(toastT); nextToast(); } }
    mode = 'shift'; qShift(); toastPlace();   // (a toast from the office keeps to its place over the tools)
    $('ovMain').classList.add('hidden');
    show('hud', true); show('gauges', true); show('tools', true); show('bView', true); show('bStock', true);
    st = null; coneRun = null; primRun = null; const pr = !atCone && Career.prim(save); if (!atCone && !pr) prepDrop();
    if (pr) { try { primOpen(); } catch (e) { console.error(e); studioEv('error', { m: String(e && e.message || e).slice(0, 120), w: pr + ' shift' }); if (st) { st.broken = true; staClose(true); staHome(); } Career.useJaw(save, Career.spareJaw(save)); toast('It is being serviced today. You run the jaw.', 4200, 'bad'); shiftAt('jaw'); return; } }
    if (atCone) { sim.D.at = 'cone'; try { coneOpen(); } catch (e) { console.error(e); studioEv('error', { m: String(e && e.message || e).slice(0, 120), w: 'cone shift' }); if (st) { st.broken = true; staClose(true); staHome(); } toast('The cone is being serviced today. You run the jaw.', 4200, 'bad'); shiftAt('jaw'); return; } }
    if (!st) setTool(null); updateTools(); feedUi(); spdUi(); ordListSet(false); stockSet(false); goalShown = null; ordA = null; ordT = 2; ordP = null; ordSeen = {}; spotT = 0; clearNotices(); orderProgress(Career.orderBook(save, sim.D)); help = null; helpT = 0; callTool(''); goalCard(); updateHud();   // (the help card may stop the clock before the first picture: never yesterday's numbers)
    Sound.ui('shiftStart');
    if (atCone || pr) sayOpening(); else { const tour = !save.tut.coachShift && !(window.RC_NOTOUR && DEV()); if (tour) setTimeout(shiftCoach, 1200); else sayOpening(); }
    if (!pr) cssNow = cssWant = save.css; $('cssCtl').classList.toggle('hidden', !sim.up.hydro); $('gHyd').classList.toggle('hidden', !sim.up.hydro); wrap.style.setProperty('--gd', save.tier ? 0 : 70); introStart();
    if (atCone) { carry0 = save.carryT || 0; carryS0 = save.carryS; } else if (pr) { carry0 = save.carryT || 0; carryS0 = undefined; save.carryT = 0; delete save.carryS; if (carry0 > 1) setTimeout(() => toast(`Yesterday's rock is still in the hopper (${fmt.n(carry0)} t).`, 3000), 1200); } else { // rock left on the feeder yesterday is still there; with an early start the driver has added a load
      const items = [], carry = save.carryT || 0, x50 = Sim.blastSpec(save);
      const mine = (Array.isArray(save.carryS) ? save.carryS : []).filter(q => Array.isArray(q) && q[0] > 0 && q[0] < 4000 && MATS[q[1]] && !MATS[q[1]].steel);
      if (carry > 1 && mine.length) for (const q of mine) items.push({ de: q[0], mm: q[0], mat: MATS[q[1]] });   // the very stones that lay there
      else if (carry > 1) { let est = 0; const kg = (it) => Math.pow(it.mm / 1000, 3) * 0.55 * 2700 * sim.TLm / 1000; for (let i = 0; i < 40 && est < Math.min(carry, 160); i++) for (const it of sim.makeLoad(pickMat, x50)) { items.push(it); est += kg(it); } }
      if (save.up.early) { const e = []; for (let i = 0; i < Sim.buckets(save) * (save.up.truck2 ? 2 : 1); i++) e.push(...sim.makeLoad(pickMat, x50)); sortAtFace(e); items.push(...e); }
      if (items.length) sim.preload(items);
      if (save.up.early) setTimeout(() => toast('The driver started early: the feeder is loaded and ready.', 3000, 'good'), 1200);
      else if (carry > 1) setTimeout(() => toast(`Yesterday's rock is still on the feeder (${fmt.n(carry)} t). Start crushing.`, 3000), 1200);
      carry0 = save.carryT || 0; carryS0 = save.carryS; save.carryT = 0; delete save.carryS;
    }
    Career.clearShift(); checkpoint(); cpT = 0;
    if (sim.up.hydro && !atCone && !pr) setTimeout(() => hint('hyd', 'Hydraulic setting: the CSS can be changed with − and + under Teeth while you run. On steel or overload the cylinders open the jaw (RELIEF) instead of breaking the toggle plate.', 6500), 4000);
    $('hDate').textContent = Career.dateStr(save.day).split(' ').slice(0, 3).map((w, i) => i === 1 ? w : w.slice(0, 3)).join(' ') + ' · ' + ({ sun: 'sunny', clear: 'clear', overcast: 'overcast', rain: 'rain', snow: 'snow', frost: 'frost', fog: 'fog' }[weather.kind] || '') + ' ' + weather.temp + ' °C';
    setTimeout(() => hint('tSpd', 'Pinch with two fingers to zoom in and out and look around. Use the 1×/2× button at the top for double speed.'), 12000);
    { const m = Career.month(save.day), dk = Render.darkness(7, m); if (dk > 0.3 && !save.up.lights) setTimeout(() => hint('dark', 'Dark mornings this time of year. The crusher\'s own work light is weak: floodlight masts (Shop) light up the hopper and the belt.', 6000), 3000); }
    { const worn = atCone ? [] : Career.wornParts(save); if (worn.length) setTimeout(() => toast(worn.map(w => w.text).slice(0, 2).join(' ') + ' See the Workshop.', 6000, 'bad'), 1800); }
    if (weather.kind === 'rain' && !atCone && !pr) setTimeout(() => toast('Rain today: wet rock slides more easily, and the fines clump.', 3600), 2600);
  }
  // 15:00 — the shift is over, but you may stay on overtime (e.g. to get a stuck block out)
  const OT_MAX = 1.5;   // until 19:00
  let otEnd = OT_MAX;   // today's limit (sunset without floodlights), as a fraction of the shift
  function otRate() { return Math.round((3400 / 8 + [4400, 6900, 11200, 15800][truckFor(save)] / 8) * 1.5); }
  function askOvertime() {
    staHelp(false); staTapEnd();
    otAsked = true; paused = true; tq.length = 0; clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null;
    const stuck = st ? !!staTrouble(st.sim) : sim.m.state !== 'run' || sim.m.block > 0.5;
    Sound.ui('shiftEnd');
    // without floodlights the day ends when it gets dark
    const sunset = Render.sunset(Career.month(save.day)), lastH = save.up.lights ? 19 : Math.min(19, sunset + 0.4);
    otEnd = clamp((lastH - 7) / 8, 1, OT_MAX);
    const hm = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.round((h % 1) * 60)).padStart(2, '0');
    const canOT = otEnd > 1.02;
    const ov = $('ovMain'); ov.className = 'ov clear'; ov.classList.remove('hidden');
    ov.innerHTML = `<div class="pad" style="margin-top:auto"><span class="lab">It's 15:00</span><h2>Shift over</h2>
      <p class="lead">${stuck ? 'There is still rock in the crusher. ' : ''}${canOT ? `Want to work overtime? The clock runs on until you finish, ${hm(lastH)} at the latest${lastH < 19 ? ' (it gets dark then; floodlight masts would let you work until 19:00)' : ''}.` : 'It is already getting dark. Without floodlight masts there is no overtime this time of year.'}</p>
      ${canOT ? `<p class="muted">Overtime costs ${kr(otRate())} per hour (50% extra for you and the driver). What you crush on overtime counts towards today's delivery.</p>` : ''}
      <div class="row">${canOT ? '<button class="btn pri" id="bOtYes">Work overtime</button>' : ''}<button class="btn ${canOT ? '' : 'pri'}" id="bOtNo">End shift</button></div></div>`;
    if ($('bOtYes')) $('bOtYes').onclick = () => { otOn = true; paused = false; ov.classList.add('hidden'); $('bOT').classList.remove('hidden'); goalCard(); staPlace(); toast('Overtime. Tap “End shift” when you\'re done.', 3200); };
    $('bOtNo').onclick = () => { paused = false; endShift(false); };
  }
  $('bOT').onclick = () => { if (mode === 'shift') endShift(false); };
  function endShift(early, note) {
    if (mode !== 'shift') return;
    if (st) { coneBooks(); primBooks(true); staClose(true); staHome(); prepDrop(); } sim.D.dayF = Math.min(1, shiftT / DAY_LEN);
    mode = 'report'; clearNotices();
    tq.length = 0; clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null;
    $('bOT').classList.add('hidden');
    sim.D.otHours = otOn ? Math.max(0, (shiftT - DAY_LEN) / DAY_LEN * 8) : 0;
    // a block still on the hoist is settled before the books: hanging clear it is set aside (steel: scrap), still in the mouth it is let go
    sim.pry = null; sim.liftResolve(); hoistUi();
    if (!primRun) { sim.flushTransit(); if (sim.D.at !== 'cone') sim.D.leftS = sim.leftStones(); } primRun = null;
    closeDay(sim.D, early, note || null);
  }
  // the books for one shift: from endShift, or on the next start for a shift the player left (shiftLeft)
  function closeDay(D, early, note) {
    const rep = Career.endDay(save, D, sim);
    if (rep.fi) save.lastFI = rep.fi;
    if (D.at !== 'cone') { save.carryT = D.leftT || 0; if (save.carryT && Array.isArray(D.leftS) && D.leftS.length) save.carryS = D.leftS; else delete save.carryS; }   // (the rock on the jaw's feeder waits through a day at the cone)
    lastReport = rep; repOpen = false;
    if (note) rep.events.unshift(note);
    const got = Career.goalsAfterShift(save, rep);   // a milestone grant becomes a report line, and rep.money the new balance
    try { rep.tip = Career.advice(save, rep, D); } catch (e) { rep.tip = null; }
    for (const g of got) rep.events.push({ good: true, text: `Milestone reached: ${g.name}.${g.rep ? ' Reputation +' + g.rep + '.' : ''}${g.grant ? ' The regional business fund pays out a ' + kr(g.grant) + ' start-up grant.' : ''}` });
    if (got.length) Sound.ui('goal');
    if (rep.income > 0) setTimeout(() => Sound.ui('cash'), 500);
    Career.store(save); Career.clearShift();   // in this order: the day has moved on before the checkpoint goes
    show('hud', false); show('gauges', false); show('tools', false); show('bView', false); show('bStock', false); $('goal').classList.add('hidden');
    studioEv('shift', { day: rep.day || save.day, t: Math.round(rep.tonnes * 10) / 10, net: Math.round(rep.netDay - (rep.grants || 0)), money: Math.round(save.money), early: early ? 1 : 0, left: note ? 1 : 0, ot: Math.round((rep.otHours || 0) * 10) / 10, goals: got.map(g => g.id), over: save.over ? 1 : 0 });
    showReport(rep, early);
    /* only on good shifts (Ørjan 5.12): never after a loss-making day or the day the bank pulled the plug, never over a card */
    if ((got.length || rep.newBest) && rep.netDay - (rep.grants || 0) >= 0 && !save.over && window.Studio && Studio.goodMoment) setTimeout(() => { if (mode === 'report' && lastReport === rep && !adUp() && !$('adCard')) Studio.goodMoment(got.length ? 'goal' : 'best'); }, 1500);
    if (got.some(g => g.final) && !save.finalShown) pendingFinale = true;   // finalShown is stored when it plays (closed on the report, it plays on Continue)
  }
  // ---------- the finale ----------
  // When the last milestone falls: the player's own plant at dusk, the camera pulling out from the
  // jaw to the whole quarry, the story in four lines, rolling credits with the company's numbers,
  // and a rank. Tap to skip ahead. Afterwards the quarry runs on, or a new company starts with a bonus.
  let fin = null, legacyNext = 0, pendingFinale = false;
  function finale() {
    mode = 'finale'; paused = false; pendingFinale = false;
    if (!save.finalShown) { save.finalShown = 1; Career.store(save); }
    show('hud', false); show('gauges', false); show('tools', false); show('bView', false); show('bStock', false); $('goal').classList.add('hidden');
    tq.length = 0; clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null;
    const s2 = JSON.parse(JSON.stringify(save));
    let d = save.day; for (let i = 0; i < 90; i++) { const w = Career.weather(save, save.day + i); if (w.kind === 'sun' || w.kind === 'clear') { d = save.day + i; break; } }
    weather = Career.weather(save, d);
    sim = newSim(s2, 2027); sim.demo = true; sim.finale = true;
    Render.resetView();
    const st = save.stats, T = TIERS[Career.topJaw(save)], lines = save.up.lines || 0;
    // the stars are set once, when the grand project is delivered, and kept (also through the upgrade to the longer economy)
    const SD = Career.starDays(save), days = save.finalDays || st.days, stars = save.finalStars || (days <= SD[0] ? 3 : days <= SD[1] ? 2 : 1), rank = ['Quarry Foreman', 'Quarry Manager', 'Quarry Master'][stars - 1];
    fin = { t: 0, stage: 0, cap: -1, stars, rank, caps: [
      [1.0, 'Day 1', `A used PE-400×600, a tractor with a tipping trailer and ${kr(140000)}.`],
      [6.0, `Day ${days}`, `${T.name.replace('PE-', 'A PE-')}${lines ? `, ${lines + 1} crushing lines` : ''}${save.up.kjegle ? ', a cone crusher' : save.up.hsi ? ', an impact crusher' : ''}${save.up.sikt ? ' and a screening plant' : ''}.`],
      [11.0, `${tt(st.totalT)} tonnes`, 'of crushed rock out of one mountain.'],
      [16.0, Career.grandInfo(save).name, Career.grandInfo(save).opens]   // the grand project of the quarry where it was delivered
    ] };
    const ov = $('ovMain'); ov.className = 'ov clear finale'; ov.classList.remove('hidden');
    const row = (a, b) => `<span>${a}</span><span>${b}</span>`;
    ov.innerHTML = `<div class="fincap" id="finCap"><div class="fc1" id="fc1"></div><div class="fc2" id="fc2"></div></div>
      <div class="finroll hidden" id="finRoll"><div class="finrollIn" id="finRollIn">
        <div class="credit">studio.grane presents</div>
        <h1 class="title">Crusher<br>Run</h1><div class="subtitle">Quarry Simulator</div>
        <h3 translate="no">${esc(save.company)}</h3>
        <div class="ledger">${row('Working days', days)}${row('Delivered', tt(st.totalT) + ' t')}${row('Best day', tt(st.bestDay) + ' t')}${row('Orders filled', st.ordersDone || 0)}${row('Blocks split', st.splits || 0)}${row('Revenue', kr(st.totalKr || 0))}${row('In the bank', kr(save.money))}</div>
        <h3>Made by</h3>
        <p>Game design, code and physics<br><b>Studio.grane</b></p>
        <p>Sound, synthesised in your phone<br><b>Studio.grane</b></p>
        <p>Rock strengths, crusher dimensions and wear<br><b>from real quarries</b></p>
        <h3>Thank you for playing</h3>
        <p class="muted">© 2026 Studio.grane. All rights reserved.</p>
      </div></div>
      <div class="finend hidden" id="finEnd"><div class="pad" style="margin-top:auto;text-align:center;align-items:center">
        <span class="lab">Final rank</span>
        <div class="stars">${'★'.repeat(stars)}<span style="opacity:.25">${'★'.repeat(3 - stars)}</span></div>
        <h2>${rank}</h2>
        <p class="lead">${esc(save.company)} built the quarry in ${days} working days. ${stars < 3 ? `${stars === 1 ? SD[1] : SD[0]} working days or fewer gives ${stars === 1 ? 'two' : 'three'} stars.` : 'Nobody does it faster.'}</p>
        <div class="row" style="justify-content:center"><button class="btn pri" id="bFinGo">Keep running the quarry</button><button class="btn" id="bFinNew">New company with a head start</button></div>
        <p class="muted">The head start: ${kr(100000)} more in the bank and a better reputation with the customers.</p>${finNextHTML()}</div></div>
      <div class="finskip" id="finSkip">Tap to skip</div>`;
    ov.onclick = (e) => { if (e.target.closest('button')) return; finSkip(); };
    if (!save.finalStars) { save.finalStars = stars; save.finalDays = days; Career.store(save); }
    $('bFinGo').onclick = () => { fin = null; $('ovMain').onclick = null; tab = 'overview'; office(); };
    if ($('bFinUp')) $('bFinUp').onclick = () => { fin = null; $('ovMain').onclick = null; tab = 'overview'; office(); upgradeDialog('finale'); };
    $('bFinNew').onclick = () => { fin = null; $('ovMain').onclick = null; legacySet((save.legacy || 0) + 1); newCompany(); };
    Sound.ui('shiftEnd'); setTimeout(() => Sound.ui('shiftEnd'), 1800);
    studioEv('finale', { days, stars });
  }
  // what comes next, after the credits: only what the game has
  function finNextHTML() {
    if (Career.ek(save) === 1 && !save.over) return `<div class="card" style="text-align:left;margin-top:calc(var(--u)*16);border-color:var(--amber)"><span class="lab" style="color:var(--amber)">Not done yet?</span><div class="t">Take ${esc(save.company)} to the big league</div>
      <div class="d">Upgrade to the longer economy and keep everything you have: the PE-1500×2000, a 60 t hauler, armourstone from the sorting grapple, and Grand Project II at 2,000,000 t in total. You keep this grand project and its stars, and get a Veteran badge.</div>
      <div class="row"><button class="btn pri" id="bFinUp">See the upgrade</button></div></div>`;
    const g2 = save.grand2; if (!g2 || g2.done) return '';
    const left = Math.max(0, g2.target - save.stats.totalT), news = [Career.topJaw(save) < 4 && 'the PE-1500×2000', save.up.loader < 3 && 'a 60 t hauler', !save.up.grapple && 'the sorting grapple for armourstone'].filter(Boolean);
    return `<div class="card" style="text-align:left;margin-top:calc(var(--u)*16);border-color:var(--amber)"><span class="lab" style="color:var(--amber)">Next</span><div class="t">Grand Project II: ${esc(Career.PHASE2[save.quarry || 0].job.split(': ')[1])}</div>
      <div class="d">${Career.grandInfo(save).cust} comes back at ${tt(g2.target)} t delivered in total${left > 0 ? `, ${tt(left)} t from now` : ''}. Three big lots at a premium, and a completion bonus.${news.length ? ' Waiting in the Shop: ' + news.join(', ') + '.' : ''}</div>
</div>`;   // "Keep running the quarry" above takes you there
  }
  function finSkip() {
    if (!fin) return;
    if (fin.stage === 0) { fin.t = 21; } else if (fin.stage === 1) { fin.t = 42; }
  }
  function finaleTick(dt) {
    if (!fin) return;
    fin.t += dt; const t = fin.t;
    Render.pullOut(sim, (t - 2.5) / 10);
    if (fin.stage === 0) {
      let k = -1; for (let i = 0; i < fin.caps.length; i++) if (t >= fin.caps[i][0]) k = i;
      if (k !== fin.cap) {
        fin.cap = k; const c = $('finCap');
        if (k >= 0) { c.classList.remove('show'); void c.offsetWidth; $('fc1').textContent = fin.caps[k][1]; $('fc2').textContent = fin.caps[k][2]; c.classList.add('show'); if (k === 2) Sound.ui('cash'); if (k === 3) { Sound.ui('goal'); setTimeout(() => Sound.ui('shiftStart'), 700); } }
      }
      if (t >= 21) { fin.stage = 1; $('finCap').classList.add('hidden'); $('finRoll').classList.remove('hidden'); fin.roll0 = t; }
    } else if (fin.stage === 1) {
      const el = $('finRollIn'), H = el.offsetHeight, vh = $('finRoll').offsetHeight, u = Math.min(1, (t - fin.roll0) / 20);
      el.style.transform = `translateY(${vh - u * (H + vh * 0.15)}px)`;
      if (t >= 42) { fin.stage = 2; $('finRoll').classList.add('hidden'); $('finSkip').classList.add('hidden'); $('finEnd').classList.remove('hidden'); Sound.ui('goal'); }
    }
  }
  // (1.0.7, 9.12) a video ad hides the page on iPhone (visibilitychange/pagehide). The video is only offered on the shift
  // report, where that never pauses, checkpoints or interrupts anything (those only act in mode 'shift'); adOn also
  // keeps a full-screen ad from following straight after the video. After the video a clear card shows what was added
  // (before, only a toast).
  let adOn = false;
  const adUp = () => adOn || !!(window.Studio && Studio.ads && Studio.ads.busy);
  // a rewarded video, but first wait for a full-screen ad that goodMoment may still be loading or showing (max ~50 s)
  // Resolves true (watched to the end), false (not watched; kitSaid() tells whether the kit has already said why) or
  // 'late': a last way out, longer than all the kit's own limits together: after VID_MAX without an answer the game gives up. That attempt
  // never pays, even if its answer comes later (the caller has moved on by then).
  const VID_MAX = () => (DEV() && window.__rcVidMax) || 330000;   // (28.12) was 60 s: a long video that was watched to the end said "The video did not load". The kit (1.4.15) has its own limits: 15 s to load, 4 min to show
  // (28.12) why no video came: Google's own answer (3: none to show right now, 2: no net, 1: asked too often) goes to the statistics, and the button waits a little before the next try
  // the player is told why, too (Ørjan 28.12). The same numbers on iPhone and Android for these two, but not for 1 and 0/11: those get the general words
  let vidCode = NaN; const vidWhy = () => navigator.onLine === false || vidCode === 2 ? 'The phone could not reach Google\'s ads. Check the connection, and turn off a VPN or an ad blocker.' : vidCode === 3 || vidCode === 1 && Studio.ios ? 'Google has no video for you just now. That happens when you have seen many, or when few are on offer where you live.' : 'The video could not be loaded. It is not your fault. Try again later.';
  let adHear = false; function hearAds() { if (adHear) return; try { const A = Studio.plugin && Studio.plugin('AdMob'); if (!A || !A.addListener) return; adHear = true; for (const [n, w] of [['FailedToLoad', 'load'], ['FailedToShow', 'show']]) { const h = A.addListener('onRewardedVideoAd' + n, (e) => { vidCode = +(e && e.code); studioEv('ad-fail', { w, c: e && e.code, m: String(e && e.message || '').slice(0, 100) }); }); if (h && h.catch) h.catch(() => {}); } } catch (e) { /* the video goes on without */ } }
  const VID_WAIT = 20; function vidWait(b) { const t0 = b.textContent, src = I18N.srcOf(b) || t0; let n = VID_WAIT; b.disabled = true; const tick = () => { if (!b.isConnected) return; if (n <= 0) { b.textContent = src; b.disabled = false; return; } b.textContent = `No video right now. Try again in ${n--} s`; setTimeout(tick, 1000); }; tick(); }
  // (28.12, Ørjan: "terrible that they get no ad when they want one") Google does not always have a video. Then the game looks again, three times in all, and if there still is none
  // the player gets the bonus without it ('gift'): he did what was asked of him. GIFTS times a day, so that a phone that blocks ads does not live on it
  const GIFTS = 3; let hush = false;
  function gift() { const d = new Date().toDateString(); let g = null; try { g = JSON.parse(localStorage.getItem('rc_gift')); } catch (e) {} if (!g || g.d !== d) g = { d, n: 0 }; if (g.n >= GIFTS) return false; g.n++; try { localStorage.setItem('rc_gift', JSON.stringify(g)); } catch (e) { return false; } return true; }
  async function watchVideo(k, b) {
    hearAds(); for (let i = 0; i < 200 && Studio.ads && Studio.ads.busy; i++) await new Promise(r => setTimeout(r, 250));
    let tm = 0; const t0 = performance.now(), late = new Promise(r => { tm = setTimeout(() => r('late'), VID_MAX()); }), src = b && I18N.srcOf(b.firstChild || b);
    try {
      for (let n = 1; ; n++) {
        const n0 = kitMsgN; hush = true; vidCode = NaN; let ok; try { ok = await Promise.race([Promise.resolve(k.ads.rewarded()).then(x => !!x), late]); } finally { hush = false; }
        if (ok || !kitSaid(n0, /No video/)) return ok;
        if (n >= 3 || performance.now() - t0 > 20000) break;
        if (b && b.isConnected) b.textContent = 'Looking for a video …'; await new Promise(r => setTimeout(r, 4000));
      }
      if (gift()) { studioEv('ad', { what: 'gift' }); return 'gift'; }
      toast(vidWhy(), 6000); return false;
    } finally { clearTimeout(tm); if (b && b.isConnected && src) b.textContent = src; }
  }
  // what the kit itself has told the player (its own toast: "No video is ready right now", "Purchases restored" …), so
  // the game does not say it a second time. The kit's toast is still the one shown.
  let kitMsgN = 0, kitMsg = '';
  const kitSaid = (n0, re) => kitMsgN !== n0 && (!re || re.test(kitMsg));
  // ---------- the longer economy for companies started before it (econ 6): told once, chosen freely, one way ----------
  function econSettingsHTML(opens) {
    if (Career.ek(save) > 1) return save.veteran ? opens('econ', 'Economy', '★ Veteran', `<p>${esc(save.company)} runs on the longer economy since day ${save.veteran.day}. <span class="vet">★ Veteran</span></p>`) : '';
    return opens('econ', 'Economy', '›', `<p>${esc(save.company)} runs on the original economy. The upgrade brings the PE-1500×2000, a 60 t hauler, armourstone and Grand Project II, and a longer game. It is optional and one way.</p>
      ${mode === 'shift' ? '<p>You can upgrade from the office, between shifts.</p>' : `<div class="row"><button class="btn sm" id="sEcon">See the upgrade</button></div>`}`);
  }
  let wnTries = 0;
  function whatsNewCheck() {
    if (!save || !Career.whatsNewDue(save)) return;
    if (mode !== 'office' || fin) return;   // never in a shift, on the report or in the finale
    if ($('adCard') || $('wnCard') || $('lookCard') || $('newsCard') || $('tourCard') || !$('coach').classList.contains('hidden')) { if (wnTries++ < 60) setTimeout(whatsNewCheck, 1000); return; }   // after the card that is open now
    save.whatsNew6 = 'seen'; Career.store(save); studioEv('whatsnew', { day: save.day });
    upgradeDialog('new');
  }
  function upgradeDialog(from) {
    if (!save || Career.ek(save) > 1) return;
    const old = $('wnCard'); if (old) old.remove();
    const done = !!(save.goals && save.goals.done.grand), G = save.grand, held = G && (G.state === 'offered' || G.state === 'declined') && save.stats.totalT - (save.quarryT0 || 0) < (save.quarry ? 1200000 : 2000000);
    const SD = Career.starDays({ econ: 6 });
    const d = document.createElement('div'); d.id = 'wnCard';
    d.style.cssText = 'position:absolute;inset:0;z-index:7;display:flex;align-items:center;justify-content:center;padding:calc(var(--u)*24);background:rgba(8,8,10,.78);overflow:auto';
    d.innerHTML = `<div class="pad" style="background:#17191c;border-left:calc(var(--u)*8) solid var(--amber);border-radius:calc(var(--u)*10);max-width:calc(var(--u)*640);width:100%;box-sizing:border-box;max-height:100%;overflow:auto">
      <span class="lab" style="color:var(--amber)">What's new</span><h2>The big league</h2>
      <p class="lead">New machines and a longer game, for ${esc(save.company)} too. You choose: upgrade, or keep the company as it is.</p>
      <ul class="wn">
        <li><b>PE-1500×2000.</b> The biggest jaw yet: 400 kW, blocks up to 1.3 m, hydraulic setting as standard.</li>
        <li><b>Rigid hauler 60 t.</b> Loaded by a big face shovel: bigger loads and bigger blocks.</li>
        <li><b>Sorting grapple and armourstone.</b> Sort the biggest blocks out at the face and sell them as armourstone 1–6 t. New orders from harbours and river works.</li>
        <li><b>A bigger plant and more quarries.</b> Cone crushers up to 600 kW, a washing plant for sand and a rail siding. Buy other quarries and let a manager run the ones you are not working at.</li>
        <li><b>${done ? 'Grand Project II.' : 'A longer road to the grand project.'}</b> ${done ? `You keep the grand project you delivered and its stars. At 2,000,000 t in total the client comes back for phase II. You have ${tt(save.stats.totalT)} t.` : `It needs 2,000,000 t instead of 200,000, and everything you have delivered counts: you have ${tt(save.stats.totalT)} t.`}</li>
        <li><b>★ Veteran.</b> A Veteran badge and the Founder's bronze paint, as thanks for playing from the start.</li>
      </ul>
      <div class="card"><div class="lab">What changes</div><div class="d">Everything you own and have earned stays: machines, equipment, money, loan, orders, reputation, quarries and tonnes. New purchases cost six times as much, as for every new company. The grand project needs 2,000,000 t${save.quarry ? ' (1,200,000 t at a new quarry)' : ''}, and the stars follow the longer game: ${SD[0]} and ${SD[1]} working days.${held ? ' The grand project offer you have now is withdrawn until you reach the new tonnes.' : ''}</div></div>
      <p class="muted"><b>Close to buying something?</b> Buy it first: after the upgrade it costs six times as much, and you may not have the money for a while.</p>
      <p class="muted"><b>One way:</b> once upgraded, the company cannot go back to the original economy.</p>
      <p class="muted">Not now? The offer stays under Settings. A new company always starts on the new economy.</p>
      <div class="row" style="position:sticky;bottom:0;background:#17191c;padding:calc(var(--u)*10) 0;margin:0"><button class="btn pri" id="wnUp">Upgrade my company</button><button class="btn" id="wnKeep">Keep it as it is</button></div>
      <button class="hidden" id="wnLater"></button></div>`;
    $('ovMain').parentNode.appendChild(d);
    let armed = false;
    $('wnUp').onclick = () => {
      if (!armed) { armed = true; $('wnUp').textContent = 'Yes, upgrade for good'; return; }
      if (Career.upgradeEcon(save) !== 'ok') return;
      Career.store(save); d.remove(); studioEv('econ-up', { from, day: save.day, t: Math.round(save.stats.totalT) }); Sound.ui('goal');
      if (mode === 'office') renderOffice();
      toast('Welcome to the big league, Veteran. The new machines are in the Shop.', 4200, 'good');
    };
    const keep = () => { Career.keepEcon(save); Career.store(save); d.remove(); studioEv('econ-keep', { from }); toast('Nothing changes. The upgrade stays under Settings if you change your mind.', 3600); if (mode === 'office') renderOffice(); };
    $('wnKeep').onclick = keep; $('wnLater').onclick = keep;
  }
  function adCard(title, big, text, good, more) {
    const old = $('adCard'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'adCard';
    d.style.cssText = 'position:absolute;inset:0;z-index:7;display:flex;align-items:center;justify-content:center;padding:calc(var(--u)*30);background:rgba(8,8,10,.7)';
    d.innerHTML = `<div class="pad" style="background:#17191c;border-left:calc(var(--u)*8) solid ${good ? 'var(--green)' : 'var(--amber)'};border-radius:calc(var(--u)*10);max-width:calc(var(--u)*600);width:100%;box-sizing:border-box">
      <h2>${esc(title)}</h2>${big ? `<b style="font-family:var(--disp);font-weight:400;font-size:calc(var(--u)*64);line-height:1;color:var(--green)">${esc(big)}</b>` : ''}
      ${more ? `<p class="lead"><b>${esc(more)}</b></p>` : ''}<p class="lead">${esc(text)}</p><div class="row"><button class="btn pri" id="adCardOk">OK</button></div></div>`;
    $('ovMain').parentNode.appendChild(d);
    $('adCardOk').onclick = () => { d.remove(); if (awayPend && mode === 'office' && !$('adCard')) awayCheck(awayPend); };   // time away that came while the card was open
  }
  let repOpen = false;   // the books under the report
  function showReport(rep, early) {
    const ov = $('ovMain'); ov.className = 'ov'; ov.classList.remove('hidden');
    const prod = Object.entries(rep.prod).filter(([, t]) => t > 0.05), noBook = !save.over && !pendingFinale && !Career.hasOrder(save);
    const row = (a, b, cls = '') => `<span>${a}</span><span class="${cls}">${b}</span>`;
    // what counts first; the news of the day (at most three, the bad first); one tip; the books folded away
    const fin1 = rep.finished || [], E = rep.events.filter(e => !e.k).sort((a, b) => !!a.good - !!b.good), rest = E.slice(3).concat(rep.events.filter(e => e.k)), ev = (e) => `<p class="rev${e.good ? '' : ' bad'}">${esc(e.text)}</p>`;
    ov.innerHTML = `<div class="pad" id="rep">
      <span class="lab">${cap(rep.date)}${early ? ' · ended early' : ''}${rep.otHours > 0.05 ? ' · overtime ' + rep.otHours.toFixed(1) + ' h' : ''}</span>
      <h2>Shift over${rep.newBest ? ' · best day so far' : ''}</h2>
      <div class="kpis"><div class="kpi"><span class="lab">Result</span><b class="${rep.netDay < 0 ? 'neg' : 'pos'}">${kr(rep.netDay)}</b></div><div class="kpi"><span class="lab">Delivered</span><b>${tt(rep.tonnes)} t${rep.prevT != null ? `<small class="${rep.tonnes >= rep.prevT ? 'pos' : 'neg'}"> ${rep.tonnes >= rep.prevT ? '▲' : '▼'} ${tt(Math.abs(rep.tonnes - rep.prevT))}</small>` : ''}</b></div><div class="kpi"><span class="lab">Orders filled</span><b>${fin1.length}</b></div></div>
      ${fin1.map(x => `<div class="card fin"><i>✓</i><div><div class="t">Order finished: ${esc(x.c.cust)}</div><div class="d">${tt(x.c.t)} t of ${PRODUCTS[x.c.key].name}${x.kr ? ` · ${kr(x.kr)} today` : ''}</div></div></div>`).join('')}
      ${E.slice(0, 3).map(ev).join('')}
      ${noBook ? `<p class="noord">${save.contracts.length ? 'You have no order you can finish.' : 'You have no orders left.'} ${Career.forecast(save) < 0 ? 'Without a new one you will probably lose money tomorrow.' : 'Without a new one you will earn little tomorrow.'}</p>` : ''}
      ${rep.tip ? `<div class="card" id="repTip"><div class="lab">Foreman's tip</div><div class="d">${esc(rep.tip)}</div></div>` : ''}
      <button class="tdm" id="bRepAll" aria-controls="repAll" aria-expanded="${repOpen}"><span>All costs and income</span><em>${repOpen ? 'Close' : 'Show'}</em></button>
      <div id="repAll" class="ogr${repOpen ? '' : ' hidden'}">
      ${rep.at === 'cone' ? `<h3>${{ cone: 'Fed to the cone', hsi: 'Fed to the impact crusher', mill: 'Fed to the hammer mill', rolls: 'Fed to the four-roll crusher' }[Career.secKind(save)]}</h3><div class="ledger" id="repFed">${Object.entries(rep.fed || {}).map(([k, t]) => row(PRODUCTS[k].name, tt(t) + ' t')).join('')}${rep.spillT > 0.5 ? row('Spilled over the rim', tt(rep.spillT) + ' t', 'neg') : ''}</div>` : ''}
      <h3>Produced</h3>
      <div class="ledger">${prod.length ? prod.map(([k, t]) => row(PRODUCTS[k].name, tt(t) + ' t')).join('') : row('Nothing came out of the crusher', '')}${rep.linesT ? row('From extra lines', tt(rep.linesT) + ' t') : ''}${rep.d95 && rep.d95 < 9999 ? row('Top size', rep.d95 + ' mm') : ''}</div>
      ${rep.deliveries.length ? `<h3>Delivered on orders</h3><div class="ledger">${rep.deliveries.map(d => row(`${esc(d.c.cust)}: ${tt(d.take)} t`, kr(d.kr), 'pos')).join('')}</div>` : ''}
      ${rep.sales.length ? `<h3>Sold at spot price</h3><div class="ledger">${rep.sales.map(s => row(`${PRODUCTS[s.k].name}: ${tt(s.t)} t @ ${pt(s.price)}`, kr(s.t * s.price), 'pos')).join('')}</div>` : ''}
      ${rep.lines.length ? `<h3>Other income</h3><div class="ledger">${rep.lines.map(l => row(esc(l[0]), kr(l[1]), 'pos')).join('')}</div>` : ''}
      <h3>Costs</h3>
      <div class="ledger">${rep.costs.map(c => row(c[0], kr(c[1]), 'neg')).join('')}
        <span class="tot">Result</span><span class="tot ${rep.netDay < 0 ? 'neg' : 'pos'}">${kr(rep.netDay)}</span><span>In the account</span><span>${kr(rep.money)}</span></div>
      ${rep.fi ? `<p class="muted">Chippings shape: flakiness index FI ${rep.fi} (lower is more cubical).</p>` : ''}
      ${rest.length ? `<h3>Events</h3>${rest.map(ev).join('')}` : ''}
      ${(() => { const w = Career.weather(save, save.day), m = Career.month(save.day), hm = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.round((h % 1) * 60)).padStart(2, '0'); const dl = Render.sunrise(m) > 7.2 || Render.sunset(m) < 17 ? ` · daylight ${hm(Render.sunrise(m))}–${hm(Render.sunset(m))}` : ''; return `<h3>Tomorrow</h3><p class="muted">${cap(Career.dateStr(save.day))}: ${{ sun: 'sunny', clear: 'clear', overcast: 'overcast', rain: 'rain', snow: 'snow', frost: 'frost', fog: 'fog' }[w.kind]}, ${w.temp} °C${w.wet ? ' · wet rock slides more easily' : ''}${w.wind > 0.72 && !w.wet && !save.up.dust && save.day > 2 ? ' · windy: dust complaints likely without water spray' : ''}${dl}</p>`; })()}
      </div>
      </div><div class="foot"><div class="row">${kitAds() && rep.income > 0 && !rep.vid ? `<button class="btn" id="bVid">${ownPay() ? `▶ Bonus video: +${kr(rep.baseIncome ?? rep.income)}` : `▶ Watch a video: double today's pay (+${kr(rep.baseIncome ?? rep.income)})`}</button>` : ''}${noBook ? '<button class="btn pri half" id="bNewOrd">Get new orders</button><button class="btn half" id="bOff">To the office</button>' : '<button class="btn pri" id="bOff">To the office</button>'}</div></div>`;   // the buttons stay at the bottom: no scrolling to find them
    $('bRepAll').onclick = () => { repOpen = !repOpen; Sound.ui('click'); $('repAll').classList.toggle('hidden', !repOpen); $('bRepAll').setAttribute('aria-expanded', repOpen); $('bRepAll').querySelector('em').textContent = repOpen ? 'Close' : 'Show'; };
    if ($('bVid')) $('bVid').onclick = async () => {
      const k = kitAds(); if (!k || rep.vid || adOn) return;
      const add = rep.baseIncome ?? rep.income, own = ownPay();   // the amount the button offered. With Double Pay the pay is doubled already: the video is a bonus of one ordinary pay
      $('bVid').disabled = true; adOn = true;
      const n0 = kitMsgN; let ok = false; try { ok = await watchVideo(k, $('bVid')); } catch (e) {} finally { setTimeout(() => { adOn = false; }, 1000); }
      const free = ok === 'gift'; if (ok !== true && !free || rep.vid) {
        if ($('bVid')) { if (!rep.vid && kitSaid(n0, /No video/)) vidWait($('bVid')); else $('bVid').disabled = false; }
        if (!rep.vid && mode === 'report' && lastReport === rep && (ok === 'late' || !kitSaid(n0))) adCard('No bonus this time', '', ok === 'late' ? 'The video did not load, so nothing was added. Today\'s pay is already in the account, and you can try the video again.' : 'The video did not finish, so nothing was added. Today\'s pay is already in the account, and you can try the video again.', false);   // when the kit has already said "No video is ready", that is the one message
        return;
      }
      rep.vid = 1; save.money += add; rep.money = save.money; rep.netDay += add; rep.lines.push([own || free ? 'Video bonus' : 'Video bonus: pay doubled', add]);
      Career.store(save); Sound.ui('cash'); if (!free) studioEv('ad', { what: 'shift-pay' });
      if (mode === 'report' && lastReport === rep) { const top = $('ovMain').scrollTop; showReport(rep, early); $('ovMain').scrollTop = top; }   // not when the player has left the report while the video loaded
      adCard(own ? 'Bonus added' : 'Pay doubled', '+' + kr(add), free ? vidWhy() : 'Added to the account. You now have ' + kr(save.money) + '.', true, free ? 'You get the bonus anyway.' : '');
    };
    if ($('bNewOrd')) $('bNewOrd').onclick = () => { $('bOff').click(); if (mode === 'office') goRequests(); };
    $('bOff').onclick = () => { if (pendingFinale) { pendingFinale = false; finale(); return; } if (save.over) gameOver(); else { const seen = save.lastSeen; tab = 'overview'; office(); $('ovMain').scrollTop = 0; awayCheck(seen); } };   // awayCheck: the app may have waited in the background on the report
  }
  // ---------- while you were away: a small crew kept a line going (idea 6); a video doubles it ----------
  // Back in the office while a card is open (the away card, Pay doubled): that time away is not lost, it is kept in
  // awayPend and counted when the card closes. Kept in memory only (stores move lastSeen on meanwhile), and claimed once.
  let awayPend = 0;
  function awayCheck(since) {
    since = since || save && save.lastSeen;
    if (!save || save.over || mode !== 'office' || !since || $('bLeftEnd')) return;   // not over the 'Shift interrupted' choice (it would re-render the office and lose it)
    if ($('adCard')) { awayPend = awayPend ? Math.min(awayPend, since) : since; return; }
    if (awayPend) { since = Math.min(since, awayPend); awayPend = 0; }
    const hours = (Date.now() - since) / 3.6e6, a = Career.awayProduction(save, hours);
    // claimed once, whatever happens next: store() moves lastSeen on to now (never back, if the clock was turned back)
    if (!a) { Career.store(save); return; }
    Career.addStock(save, a.prod); Career.store(save); studioEv('away', { h: Math.round(a.hours), t: a.t });
    const prodTxt = Object.entries(a.prod).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k, t]) => tt(t) + ' t ' + PRODUCTS[k].name).join(' and ');
    adCard('While you were away', '+' + tt(a.t) + ' t', `${save.up.lines ? 'Your extra lines' : 'A small crew'} kept crushing for ${Math.round(a.hours)} h: ${prodTxt}. It is in the stockpile and goes to orders and the market after your next shift.`, true);
    if (kitAds()) {
      const b = document.createElement('button'); b.className = 'btn'; b.id = 'bAwayVid'; b.textContent = '▶ Watch a video: twice the tonnes (+' + tt(a.t) + ' t)';
      $('adCardOk').parentNode.insertBefore(b, $('adCardOk'));
      b.onclick = async () => {
        const k = kitAds(); if (!k || adOn || a.vid) return;
        b.disabled = true; adOn = true; let ok = false;
        try { ok = await watchVideo(k, b); } catch (e) {} finally { setTimeout(() => { adOn = false; }, 1000); }
        const free = ok === 'gift'; if (ok !== true && !free || a.vid) { b.disabled = false; b.textContent = ok === 'late' ? 'The video did not load. Try again?' : 'The video did not finish. Try again?'; return; }
        a.vid = 1; Career.addStock(save, a.prod); Career.store(save); Sound.ui('cash'); if (!free) studioEv('ad', { what: 'away' });
        adCard('Tonnes doubled', '+' + tt(a.t * 2) + ' t', free ? vidWhy() : 'The crew\'s output is doubled. It is all in the stockpile.', true, free ? 'You get the bonus anyway.' : '');
        if (mode === 'office') renderOffice();
      };
    }
    if (tab === 'overview') renderOffice();
  }
  function gameOver(fromTitle) {
    const ov = $('ovMain'); ov.className = 'ov'; ov.classList.remove('hidden');
    const R = Career.rescueTerms(save);
    ov.innerHTML = `<div class="pad"><h2>Bankrupt</h2><p class="lead">The bank has closed the overdraft. ${esc(save.company)} ran for ${pl(save.stats.days, 'working day')} and delivered ${tt(save.stats.totalT)} tonnes.</p>
      <div class="card" style="border-color:var(--amber)"><div class="lab" style="color:var(--amber)">Rescue offer</div><div class="t">An investor will keep the quarry going</div>
        <div class="d">On hard terms: equipment is sold at half price to clear the overdraft, the rest becomes a loan, and the investor takes a share of your income for a while.</div>
        <div class="ledger"><span>Overdraft to clear</span><span>${kr(R.debt)}</span>
          <span>Equipment sold</span><span>${R.sold.length ? R.sold.map(x => esc(x.u.name) + ' for ' + kr(x.v)).join(', ') : 'nothing'}</span>
          <span>Added to the loan</span><span>${kr(R.loan)} (incl. ${kr(40000)} working capital)</span>
          <span>Investor's share</span><span>${Math.round(R.share * 100)}% of income for ${pl(R.days, 'working day')}</span>
          <span>Reputation</span><span>−${R.rep}</span><span>Orders</span><span>all active orders are lost</span></div>
        <div class="row"><button class="btn pri" id="bResc2">Accept the rescue</button></div></div>
      <div class="row"><button class="btn" id="bNew2">Start a new company instead</button></div></div>${fromTitle ? '<div class="foot"><div class="row"><button class="btn" id="bBack">Back</button></div></div>' : ''}`;
    $('bNew2').onclick = newCompany;
    if ($('bBack')) $('bBack').onclick = () => title();
    $('bResc2').onclick = () => { if (!tapOk()) return; const r = Career.rescue(save); Career.store(save); studioEv('rescue', { n: save.rescues, sold: r.sold.length }); Sound.ui('cash'); tab = 'overview'; office(); toast('The investor is in. The quarry runs again: keep the account above the overdraft limit.', 4200, 'good'); };
  }
  // PTL M-04: the phone's Back button (Android WebView history) opens the pause menu during a shift instead of closing the app
  const armBack = () => { try { if (!(history.state && history.state.rcShift)) history.pushState({ rcShift: 1 }, ''); } catch (e) { /* no history API */ } };
  // the browser's own Back (web / PWA) during a shift does what the phone's Back does (one level: pause, close the
  // sub-screen, continue). Outside a shift the game keeps no history entries, so Back there is the browser's own.
  window.addEventListener('popstate', () => { if (mode === 'shift') { androidBack(); armBack(); } });
  function pauseMenu() { idleDo(mendIdle);
    if (mode !== 'shift') return;
    staHelp(false); staTapEnd();
    paused = true; tq.length = 0; clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null;
    const ov = $('ovMain'); ov.className = 'ov clear'; ov.classList.remove('hidden');
    // the HUD shortens the date and may cut the weather with … next to a long state chip: here it is in full
    const wName = { sun: 'Sunny', clear: 'Clear', overcast: 'Overcast', rain: 'Rain', snow: 'Snow', frost: 'Frost', fog: 'Fog' }[weather.kind] || '';
    ov.innerHTML = `<div class="pad pmenu"><h2>Pause</h2>
      <span class="lab" id="pDate">${cap(Career.dateStr(save.day))} · ${wName}${wName ? ', ' : ''}${weather.temp} °C</span>
      <button class="btn pri" id="bRes">Continue</button>
      <div class="pgrid"><button class="btn" id="bStockM">Stockpile</button><button class="btn" id="bHB">Handbook</button><button class="btn" id="bSetP">Settings</button><button class="btn" id="bSnd2">${sndLabel(soundOn())}</button><button class="btn wide" id="bMan2">${manLabel(Render.man.on)}</button></div>
      ${st && kitParts(st.id).length ? `<span class="lab">Parts for the ${shortOf(st.id)}</span><div class="pgrid" id="pKit">${kitParts(st.id).map(o => `<button class="btn sm" data-kit="${o.part}" ${save.money >= o.price ? '' : 'disabled'}>${o.name} · ${kr(o.price)}</button>`).join('')}</div>` : ''}
      <button class="btn pend" id="bEnd">End shift now</button>
      <p class="muted">If you end the shift early, what you've delivered so far counts, but fixed costs run for the whole day.</p>${betaOn() ? `<p class="muted" id="pBeta">beta ${GV}</p>` : ''}</div>`;   // (the look, the test sound and the rest are in Settings; the speed is the button beside Pause)
    $('bRes').onclick = () => { paused = false; ov.classList.add('hidden'); };
    { let armed = false; $('bEnd').onclick = () => { if (!armed) { armed = true; $('bEnd').textContent = 'Yes, end the shift'; return; } paused = false; endShift(shiftT < DAY_LEN); }; }   // after 15:00 (overtime) it did not end early
    $('bStockM').onclick = () => { ov.innerHTML = `<div class="pad" style="margin-top:auto"><h2>Stockpile</h2>${stockHTML()}<div class="row"><button class="btn pri" id="bBk">Back</button></div></div>`; ov.scrollTop = 0; $('bBk').onclick = pauseMenu; };
    $('bHB').onclick = () => handbook(() => pauseMenu());
    $('bSetP').onclick = () => settings(() => pauseMenu());
    ov.querySelectorAll('[data-kit]').forEach(x => x.onclick = () => { if (!st || !tapOk() || Career.buyKit(save, st.id, x.dataset.kit) !== 'ok') return; Sound.ui('cash'); Career.store(save); st.sim.kit = kitOf(st.id); kitUp(st.sim); staBuild(); I18N.flush(); pauseMenu(); });
    $('bSnd2').onclick = () => { const v = !soundOn(); setSound(v); $('bSnd2').textContent = sndLabel(v); };
    $('bMan2').onclick = () => { setMan(!Render.man.on); $('bMan2').textContent = manLabel(Render.man.on); };
  }
  // Android back button (studio kit 70-app.js calls hooks.back; false = the app is minimised). One level back on every
  // screen: a running shift pauses, the pause menu continues, cards and sub-screens close. Only the root screens (the
  // title screen, the office overview, the bankrupt screen, "Shift interrupted" and the finale's rank screen) let the app
  // go to the background, and only on a second press within 2 s: the first one says "Press back again to leave".
  const kitDlg = () => ['studioCloud', 'studioReply', 'studioFeedback', 'studioStatsAsk', 'studioCompare', 'studioTiny'].some(id => { const e = $(id); return e && e.style.display !== 'none'; });
  let backT = 0, leaveT = 0, leaveK = '';
  const LEAVE_MS = 2000;
  function androidBack() {
    const now = performance.now(); if (now - backT < 250) return true; backT = now;   // a double press is one press
    if (window.Studio && Studio.kitBack && Studio.kitBack()) return true;   // the kit's own dialogs (feedback, stats, backup code, update bars) close first
    if (backStep()) { leaveT = 0; return true; }
    const h = document.querySelector('#ovMain h2'), k = mode + ':' + (h ? h.textContent : '') + ':' + ($('finEnd') && !$('finEnd').classList.contains('hidden') ? 'fin' : '');   // the same root screen
    if (leaveT && now - leaveT < LEAVE_MS && k === leaveK) { leaveT = 0; return false; }
    leaveT = now; leaveK = k; toastNow('Press back again to leave', LEAVE_MS);
    return true;
  }
  function backStep() {   // true = back was used on this screen; false = a root screen (the app may go to the background)
    if (kitDlg()) return true;   // a studio kit dialog is open: leave the game as it is
    if ($('newsOk')) { $('newsOk').click(); return true; }
    if ($('langOk')) { $('langOk').click(); return true; }
    if ($('tourNo')) { $('tourNo').click(); return true; }
    if ($('lookOk')) { $('lookOk').click(); return true; }
    if ($('wnLater')) { $('wnLater').click(); return true; }
    if ($('adCardOk')) { $('adCardOk').click(); return true; }
    if (!$('coach').classList.contains('hidden')) { $('coachSkip').click(); return true; }
    const ovOn = !$('ovMain').classList.contains('hidden');
    if (mode === 'shift') {
      if (!$('stHelp').classList.contains('hidden')) { staHelp(false); return true; }
      if (!paused && stockOpen()) { stockSet(false); return true; }
      if (!paused || !ovOn) { if (nCur) nextNotice(); else if (!paused) pauseMenu(); return true; }
      const b = $('bOdBack') || $('bBk') || $('bSetBk') || $('bRes'); if (b) b.click();   // handbook / settings -> pause menu -> continue
      return true;                                                         // the overtime question waits for an answer
    }
    if (mode === 'finale') { if (fin && fin.stage < 2) { finSkip(); return true; } if (!$('bBack')) return false; }
    if (!ovOn) return false;
    const sub = $('bOdBack') || $('bBk') || $('bSetBk') || $('bBack'); if (sub) { sub.click(); return true; }
    if (mode === 'office' && $('tabsBar') && tab !== 'overview') { tab = MORE.some(m => m[0] === tab) ? 'more' : 'overview'; renderOffice(); $('ovMain').scrollTop = 0; return true; }
    if (mode === 'report' && $('bOff')) { $('bOff').click(); return true; }
    if (mode === 'title' && $('bResc2')) { title(); return true; }   // the rescue offer opened from the title screen
    return false;
  }
  const SPEEDS = [[1, 'Normal'], [2, '2× speed']];
  function spdUi() { const two = save && save.speed === 2; $('bSpd').textContent = two ? '2×' : '1×'; $('bSpd').classList.toggle('on', two); }
  $('bSpd').onclick = () => { if (!save) return; save.speed = save.speed === 2 ? 1 : 2; Career.store(save); spdUi(); };
  $('bPause').onclick = pauseMenu;
  // put away: keep everything (the shift as a checkpoint); back: the time away (awayCheck pays once: it moves lastSeen on).
  // Some Android web views fire only Capacitor's App 'pause'/'resume', not visibilitychange: both lead here (as in audio.js)
  function bgSave() { if (!save) return; if (mode === 'shift') checkpoint(); else if (mode === 'office' || mode === 'report') Career.store(save); }
  function fgBack() { if (mode === 'office') awayCheck(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { bgSave(); if (mode === 'shift' && !paused) pauseMenu(); } else fgBack(); });
  try { const AP = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App; if (AP && AP.addListener) { AP.addListener('pause', bgSave); AP.addListener('resume', fgBack); } } catch (e) {}

  // ---------- leaving mid-shift ----------
  // The company save holds the morning; the shift itself lives in memory until endShift. When the app is swapped out,
  // closed or killed mid-shift, the shift's tally so far is kept as a checkpoint (Career.storeShift, key rc_shift):
  // when the page is hidden, on pagehide and every 15 s of a shift (for a crash or a kill without either). On the next
  // start Continue opens "Shift interrupted": end the shift where it was left (the same books as End shift now), or
  // start the day again (today's crushing is dropped; money, upgrades and wear stay as they are). Either way the
  // checkpoint is used once, so nothing is paid twice.
  let carry0 = 0, carryS0, cpT = 0;
  function checkpoint() {
    if (mode !== 'shift' || !sim || sim.demo || !save) return;
    try {
      staKeep(); coneBooks(); primBooks();
      const D = JSON.parse(JSON.stringify(Object.assign({}, sim.D, { dayF: Math.min(1, shiftT / DAY_LEN), hist: Array.from(sim.D.hist), leftT: primRun ? sim.D.leftT : sim.leftNow(), leftS: primRun || sim.D.at === 'cone' ? undefined : sim.leftStones(), otHours: otOn ? Math.max(0, (shiftT - DAY_LEN) / DAY_LEN * 8) : 0 })));
      Career.store(save);   // first the save (wear, goals so far), then the checkpoint that belongs to it
      Career.storeShift(save, { t: shiftT / DAY_LEN, carry0, carryS0, D });
    } catch (e) {}
  }
  addEventListener('pagehide', checkpoint);
  setInterval(() => { if (mode === 'shift' && !document.hidden && ++cpT >= 15) { cpT = 0; checkpoint(); } }, 1000);
  function shiftLeft(cp) {
    mode = 'office'; paused = false; Render.resetView();
    const ov = $('ovMain'); ov.className = 'ov'; ov.classList.remove('hidden');
    const little = (cp.D.tonnes || 0) < 1;   // next to nothing crushed: starting over is the better default
    const h = 7 + 8 * Math.min(Math.max(0, cp.t || 0), OT_MAX), at = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
    ov.innerHTML = `<div class="pad"><span class="lab">${esc(save.company)} · day ${save.day}</span><h2>Shift interrupted</h2>
      <p class="lead">You left the quarry at ${at}, with ${tt(cp.D.tonnes || 0)} t crushed ${cp.D.at === 'cone' ? Career.said(save, 'at the cone ') : ''}so far.</p>
      <p class="muted">End the shift there and what you crushed counts, but the fixed costs run for the whole day, just like End shift now. Or start the day again from 07:00: today's crushing is dropped, and money and equipment stay as they are.</p>
      <div class="row"><button class="btn${little ? '' : ' pri'}" id="bLeftEnd">End the shift at ${at}</button><button class="btn${little ? ' pri' : ''}" id="bLeftRedo">Start the day again</button></div></div>`;
    $('bLeftEnd').onclick = () => {
      const cur = Career.loadShift(save); if (!cur) { office(); return; }   // used already (another tab)
      mode = 'report'; Sound.ui('shiftEnd');
      const back = Career.shiftJaw(save, cur); closeDay(cur.D, cur.t < 1, { good: false, text: `You left the quarry at ${at}, and the shift ended there.` }); back(); Career.store(save);
    };
    $('bLeftRedo').onclick = () => { const cur = Career.loadShift(save); if (cur) { const back = Career.shiftJaw(save, cur); save.carryT = cp.carry0 || 0; if (save.carryT && Array.isArray(cp.carryS0)) save.carryS = cp.carryS0; else delete save.carryS; back(); Career.store(save); Career.clearShift(); } studioEv('shift-redo', { day: save.day }); tab = 'overview'; office(); };
  }

  // ---------- tools & controls ----------
  // the machine the tools work on: the one on the screen (hand.js)
  const act = () => st ? st.sim : sim, handy = () => !st || !!st.sim.hand;
  // tools are picked from the bar; tap the active one again to put it down (then a finger pans the view)
  function setTool(t) {
    if (t && st && st.plant) staPlant(false);   // (a tool in the hand: back to the machine it is for)
    tool = (t && tool === t) ? null : t;
    const tt = tool;
    if (tt === 'pry') hint('pry', 'Put the tip of the bar between two stones (or between a stone and the steel) and drag the way you want to push. A bar is a lever: it moves a stone a hand\'s width at a time. Let go and take a new bite.', 6500);
    $('tHammer').classList.toggle('on', tt === 'hammer'); $('tPry').classList.toggle('on', tt === 'pry'); $('tLift').classList.toggle('on', tt === 'lift'); for (const e of document.querySelectorAll('#stTools [data-tool]')) e.classList.toggle('on', e.dataset.tool === tt);
  }
  $('tHammer').onclick = () => { Sound.ui('click'); setTool('hammer'); };
  $('tPry').onclick = () => { Sound.ui('click'); setTool('pry'); };
  $('tLift').onclick = () => { Sound.ui('click'); setTool('lift'); };
  $('tAuto').onclick = () => { if (mode !== 'shift') return; autoFeed = !autoFeed; if (save) { save.autoFeed = autoFeed; Career.store(save); } Sound.ui('click'); toastNow(autoSays(autoFeed), 2600, ''); updateTools(); };
  const autoSays = (on) => on ? 'Auto is on. The loads keep coming by themselves.' : 'Auto is off. Tap Tip load for each load.';
  $('tFeed').onclick = () => {
    if (mode !== 'shift') return;
    const st = sim.m.state;
    if (st === 'stop' || st === 'trip') { if (sim.clearChamber()) toastState(sim.up.hydro ? 'The hydraulics pull the jaw back.' : 'Slackening the tension rod and knocking out the shims. The jaw drops back and the chamber empties.', 4200); return; }
    feed();
  };
  // econ 6: the sorting grapple takes the big blocks out of the load at the face; they are stacked as armourstone
  function sortAtFace(items) {
    const x = Career.sortMm(save); if (!isFinite(x)) return;
    for (let i = items.length - 1; i >= 0; i--) if (items[i].mm >= x && !(items[i].mat && (items[i].mat.soil || items[i].mat.steel))) {
      const t = Career.blockT(items[i].mm); sim.D.armourT = (sim.D.armourT || 0) + t; sim.D.armourFaceT = (sim.D.armourFaceT || 0) + t; items.splice(i, 1);
    }
  }
  let tipAnyway = 0;
  function feed() {
    if (sim.loader.busy) return false;
    if (sim.loader.cd > 0) { if (!autoFeed) toast(`The truck is on its way back from the bench (${plantMin(sim.loader.cd)}).` + (save.up.truck2 ? '' : ' A second truck keeps the loads coming.'), 1800, '', true); return false; }
    // a full feeder: AUTO waits for room, he may tip on top of it. The first tap says what it leads to
    if (!sim.feederRoom()) { if (sim.loader.busy) return false; const t = performance.now(); if (t - (tipAnyway || -1e9) > 5000) { tipAnyway = t; toast('The feeder is full. Tap again to tip on top: it can overfill the jaw.', 3400, '', true); return false; } tipAnyway = 0; }
    // a full tipper: the tractor trailer carries ~6 bucket loads, the dump trucks 10 and 16; the blast plan sets the rock size
    const bl = Sim.blastSpec(save), items = sim.truckLoad(pickMat, bl);
    sortAtFace(items);
    const steel = sim.rng() < 0.016 && save.day > 2;   // tramp metal: a broken bucket tooth now and then (not in the first two shifts, which teach the rest)
    sim.callLoader(items, steel);
    return true;
  }
  $('tMotor').onclick = () => {
    if (mode !== 'shift') return;
    const st = sim.m.state;
    if (st === 'run' || st === 'relief') { sim.stop(); toast('Crusher stopped and locked out. You can now go in with the pry bar and chain.', 3200, '', true); }
    else if (sim.m.cool > 0) toastNow(`The motor is too hot. It can start again in ${plantMin(sim.m.cool)}.`, 2400, 'bad');
    else if (st === 'trip' && sim.m.timer > 0) toast('The overload relay needs to cool down. Wait a moment.', 1800, '', true);
    else if (sim.liftBusy()) { toast('A block is on the chain over the mouth. Wait until it hangs clear, or until it is set down.', 3200, 'bad'); sim.emit('deny'); }
    else { sim.start(); if (sim.m.again && sim.m.warm > 0) toastNow('There is still stone in the jaw. Tap Clear before you start, or the motor gets hot.', 3600, 'bad'); }
    updateTools();
  };
  addEventListener('keydown', (e) => {
    if (mode !== 'shift' || e.ctrlKey || e.metaKey || e.altKey) return;
    // nothing reaches the plant while a menu, the overtime question, a card, the guided tour or a kit dialog is up
    const modal = paused || !$('ovMain').classList.contains('hidden') || !!$('adCard') || !$('coach').classList.contains('hidden') || kitDlg();
    if (!$('stHelp').classList.contains('hidden')) { if (e.key === 'Escape') staHelp(false); return; }
    if (e.key === 'Escape' && !modal && stockOpen()) { stockSet(false); return; }
    if (e.key === 'p' || e.key === 'Escape') { if (paused) { if ($('bRes')) $('bRes').click(); } else if (!modal) pauseMenu(); return; }
    if (mapKey && !modal && /^Arrow/.test(e.key)) { const to = Stations.next(save, here(), e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0); if (to) staGo(to); return; }
    if (st && !modal) { if (e.key === 's' || e.key === 'S') $('stPower') && $('stPower').click(); else if (e.key === 'a' || e.key === 'A') $('stAuto') && $('stAuto').click(); return; }
    if (modal) return;   // (Space then presses the focused menu button, as usual)
    if (e.key === '1') setTool('hammer'); else if (e.key === '2') setTool('pry'); else if (e.key === '3') setTool('lift');
    else if ((e.key === 'd' || e.key === 'D') && !paused && sim.lift) $('bLower').click(); else if ((e.key === 'r' || e.key === 'R') && !paused && sim.lift) $('bAside').click();
    else if (e.key === ' ') { e.preventDefault(); $('tFeed').click(); } else if (e.key === 'a' || e.key === 'A') $('tAuto').click();
    else if (e.key === 's' || e.key === 'S') $('tMotor').click();
  });
  // remaining time shown on the shift clock's scale (plant time), not in game seconds
  function plantMin(t) { const m = Math.ceil(t * TL / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min'; }
  function updateTools() {
    if (!sim) return;
    const st = sim.m.state;
    put('tHamName', sim.up.breaker ? 'Breaker' : 'Sledge');
    put('tHamSub', sim.up.breaker ? 'hydraulic' : 'hold & release');
    { const a = $('tAuto'); if (a.classList.contains('on') !== !!autoFeed) { a.classList.toggle('on', !!autoFeed); a.setAttribute('aria-pressed', !!autoFeed); } put('tAutoSub', autoFeed ? 'loads: on' : 'loads: off'); }
    const stopped = st === 'stop' || st === 'trip';
    put('tFeedName', stopped ? 'Clear' : 'Tip load');
    put('tFeedSub', stopped ? (sim.up.hydro ? 'open setting' : 'remove shims') : sim.loader.busy ? 'tipping …' : sim.loader.cd > 0 ? 'hauling …' : lastLoadT ? tripText() : 'tipper');
    const m = $('tMotor');
    m.classList.toggle('green', st === 'run' || st === 'relief'); m.classList.toggle('red', st === 'trip' || st === 'broken');
    put('tMotorName', st === 'run' || st === 'relief' ? 'Stop' : st === 'broken' ? 'Replacing' : st === 'clearing' ? 'Clearing' : 'Start');
    put('tMotorSub', sim.m.cool > 0 && (st === 'stop' || st === 'trip') ? 'wait ' + plantMin(sim.m.cool) : st === 'run' ? 'running' : st === 'relief' ? 'hydraulics' : st === 'stop' ? 'locked out' : st === 'trip' ? (sim.m.timer > 0 ? 'wait ' + plantMin(sim.m.timer) : 'overload relay') : st === 'broken' ? 'toggle · ' + plantMin(sim.m.timer) : st === 'clearing' ? plantMin(sim.m.timer) : '');
  }
  // ---------- the hoist: a block hanging on the chain ----------
  // The chain lifts the block clear of the mouth and holds it. The card over the tool bar offers the choice:
  // set it aside (steel goes in the scrap skip) or drop it: the hook opens and it falls back from where it hangs.
  function hoistUi() {
    const L = sim && mode === 'shift' && handy() ? act().lift : null, on = !!(L && L.ph === 'hang');
    $('hoist').classList.toggle('hidden', !on); $('wrap').classList.toggle('hoisting', on);
    if (!on) return;
    const st = L.b.rock.steel, kg = L.b.rock.mass;
    const lab = st ? 'Steel on the hoist' : 'Block on the hoist · ' + (kg >= 1000 ? (kg / 1000).toFixed(1) + ' t' : (kg < 50 ? Math.max(1, Math.round(kg)) : Math.round(kg / 10) * 10) + ' kg');
    if (I18N.srcOf($('hoistLab')) !== lab) $('hoistLab').textContent = lab;
    const a = st ? 'Scrap it' : 'Set aside'; if (I18N.srcOf($('bAside')) !== a) $('bAside').textContent = a;
  }
  $('bLower').onclick = () => {
    if (mode !== 'shift' || paused || !act().lift) return;
    Sound.ui('click');
    act().liftLower(); hoistUi();
  };
  $('bAside').onclick = () => {
    if (mode !== 'shift' || paused || !act().lift) return;
    Sound.ui('click');
    act().liftRemove(); hoistUi();
  };
  function liftFx(e) {
    if (e.t === 'hang') { hint('hang', 'The block hangs clear on the hoist. Set it aside, or drop it: it falls back from where it hangs.', 5200); hoistUi(); }
    else if (e.t === 'liftStuck') toast('The block is wedged fast: the chain could not pull it free. Break it, or lever it loose with the pry bar first.', 4200, '', true);
    else if (e.t === 'setAside') toast(e.armour ? 'Block set aside: on the armourstone stack.' : 'Block set aside.', 1600);
    else if (e.t === 'scrap' && e.hoist) toast('Steel in the scrap skip.', 1600, 'good');
  }
  // while a block goes up (and just after) the view is eased so that the block on the hook is not hidden under
  // the panel at the top; once it hangs the camera is left alone (pan and zoom as usual)
  function hoistView(dt) {
    const L = sim.lift; if (!L || !(L.ph === 'up' || (L.ph === 'hang' && L.hangT < 0.8))) return;
    const B = sim.liftBox(), c = Render.camFor(sim), r = cv.getBoundingClientRect(); if (!r.height) return;
    const u = H / r.height, g = $('goal'), gr = g.classList.contains('hidden') ? null : g.getBoundingClientRect();
    let top = ($('hud').getBoundingClientRect().bottom - r.top) * u + 16;
    if (gr && gr.height && c.ox + B.x0 * c.Z < (gr.right - r.left) * u) top = Math.max(top, (gr.bottom - r.top) * u + 12);
    const bot = ($('tools').getBoundingClientRect().top - r.top) * u - 12;
    const sy0 = c.oy + B.y0 * c.Z, sy1 = c.oy + B.y1 * c.Z, step = 900 * dt;
    // the hook and the block come first; the mouth below stays in sight when there is room
    const dy = sy0 < top ? top - sy0 : sy1 > bot && sy0 - (sy1 - bot) >= top ? bot - sy1 : 0;
    if (Math.abs(dy) > 0.5) Render.panBy(sim, 0, Math.sign(dy) * Math.min(step, Math.abs(dy)));
  }
  // a machine that says itself why a tool cannot be used there (text): that, and nothing else
  const refuse = (t, ms, c) => st ? toastNow(t, ms, c) : toast(t, ms, c, true);   // (at a machine at once, not after what the machine is saying)
  const noTool = (Q, r) => { if (!r.text) return false; toastNow(r.text, 3800, 'bad'); Q.emit('deny', { why: 'tool' }); return true; };
  // the start of a shift: the whole machine with the operator beside it, then in to the ordinary view. Longer when it is another crusher than last time.
  // A finger anywhere hurries it to the end (the tap itself counts where it landed); nothing with reduced motion
  let intro = null;
  function introStart() {
    intro = null; try { if (matchMedia('(prefers-reduced-motion: reduce)').matches || (window.RC_NOINTRO || window.RC_NOTOUR) && DEV()) return; } catch (e) { /* old web view */ }
    const id = st ? 'c' + st.sim.tier.id : 'j' + save.tier; let last = ''; try { last = localStorage.getItem('rc_intro_m'); localStorage.setItem('rc_intro_m', id); } catch (e) { /* no storage */ }
    if (st && !(st.id === 'cone' && st.view === 'near')) return;
    intro = { t: 0, hold: last === id ? 0.15 : 0.6, len: last === id ? 1 : 1.4 }; if (st) { const V = staViews().near, A = staFit(V), Z = Math.max(0.24, A.Z * 0.66); intro.A = A; intro.S = { Z, ox: 1700 * Z, oy: A.oy + 1130 * (A.Z - Z) }; } introStep(0);
  }
  function introStep(dt) {
    const I = intro; if (!I) return; if (!sim || mode !== 'shift' || (st && !I.A) || (!st && I.A)) { intro = null; return; }
    I.t += Math.min(dt, 0.05); let u = clamp((I.t - I.hold) / I.len, 0, 1); if (paused) u = 1; if (I.fast !== undefined) u = Math.max(u, I.fast = Math.min(1, I.fast + dt / 0.25)); I.u = u; if (u >= 1) intro = null;
    if (!I.A) { Render.introView(sim, u); return; }
    if (u >= 1) { staView('near', true); return; } const e = u * u * (3 - 2 * u), Z = Math.exp(Math.log(I.S.Z) * (1 - e) + Math.log(I.A.Z) * e), k = (Z - I.S.Z) / (I.A.Z - I.S.Z); st.goal = null; st.C = { Z, ox: I.S.ox + (I.A.ox - I.S.ox) * k, oy: I.S.oy + (I.A.oy - I.S.oy) * k };
  }
  addEventListener('pointerdown', () => { if (intro && intro.fast === undefined) intro.fast = intro.u || 0; }, true); addEventListener('wheel', () => { if (intro) { intro.fast = 1; introStep(0); } }, { capture: true, passive: true });
  function toWorld(e) { const r = cv.getBoundingClientRect(), c = st ? st.C : Render.camFor(sim); const sx = (e.clientX - r.left) / r.width * W, sy = (e.clientY - r.top) / r.height * H; return { x: (sx - c.ox) / c.Z, y: (sy - c.oy) / c.Z }; }
  // two fingers (or the mouse wheel) zoom and move the view; a tool action in progress is cancelled
  const touches = new Map(); let pinching = false, pinch = null;
  const scr = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  // the two most recent fingers make the pinch (a stale entry can never join it)
  const pinchState = () => { const v = [...touches.values()].slice(-2), a = v[0], b = v[1]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
  cv.addEventListener('pointerdown', (e) => {
    // a new gesture starts with no fingers down: forget any finger whose lift we never saw
    if (e.isPrimary) { touches.clear(); pinching = false; pinch = null; }
    touches.set(e.pointerId, scr(e));
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    if (st && tool && handy()) { flick = null; if (touches.size >= 2) { if (sl && sl.state === 'charge') sl = null; br = null; act().pry = null; pid = null; panP = null; } return; }   // (a tool in the hand; two fingers put it down and zoom)
    if (st) { staDown(e); if (touches.size === 1 && !st.tap && !paused && mode === 'shift') flickStart(scr(e)); else flick = null; return; }
    if (touches.size >= 2 && sim && mode === 'shift') {
      pinching = true; pinch = pinchState();
      if (sl && sl.state === 'charge') sl = null;
      br = null; sim.pry = null;
      pid = null; panP = null;
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    if (st && tool && handy() && touches.size === 1) { touches.set(e.pointerId, scr(e)); return; }
    if (st) { if (flick) flick.q = scr(e); staMove(e); return; }
    touches.set(e.pointerId, scr(e));
    if (pinching && touches.size >= 2 && sim && mode === 'shift') {
      const n = pinchState();
      if (!pinch) { pinch = n; return; }
      // one move event never zooms or pans by much: a glitchy touch cannot throw the camera away
      const f = clamp(n.d / pinch.d, 0.85, 1.18), dx = clamp(n.mx - pinch.mx, -90, 90), dy = clamp(n.my - pinch.my, -90, 90);
      Render.zoomAt(sim, n.mx, n.my, f); Render.panBy(sim, dx, dy);
      pinch = n; if (f > 1) yardInto(n.mx, n.my);
    }
  });
  const tEnd = (e) => { if (!touches.has(e.pointerId)) return; if (st && st.tap && st.tap.id === e.pointerId) staTapEnd(); touches.delete(e.pointerId); if (st && flick) { flick.q = scr(e); if (e.type !== 'pointercancel') flickEnd(); flick = null; } if (touches.size < 2) pinch = null; if (touches.size === 0) pinching = false; };
  cv.addEventListener('pointerup', tEnd); cv.addEventListener('pointercancel', tEnd); cv.addEventListener('lostpointercapture', tEnd);
  addEventListener('pointerup', tEnd); addEventListener('pointercancel', tEnd);
  cv.addEventListener('wheel', (e) => { if (!sim || mode !== 'shift') { e.preventDefault(); return; } e.preventDefault(); const p = scr(e); if (st) { staZoom(p.x, p.y, Math.exp(-e.deltaY * 0.0015)); return; } Render.zoomAt(sim, p.x, p.y, Math.exp(-e.deltaY * 0.0015)); if (e.deltaY < 0) yardInto(p.x, p.y); }, { passive: false });
  $('bView').onclick = () => { if (!sim) return; if (intro) { intro = null; if (!st) Render.resetView(); } if (st) { if (st.plant) staPlant(false); else if (st.view === 'far' || staIsFar()) staPlant(true); else staView('far'); return; } if (Render.isZoomed()) Render.resetView(); else Render.showAll(sim); };
  // feeder speed (vibrating feeder in front of the mouth): 0 = off … 5 = full
  const FEEDV = [0, 100, 170, 250, 330, 420];
  const vfd = () => save && save.up && save.up.vfd;
  function feedUi() {
    if (!save) return;
    const lv = save.feedLv ?? 3;
    if (vfd() && save.feedMm == null) save.feedMm = FEEDV[lv];
    const v = Sim.feedMm(save);
    $('fSlW').classList.toggle('hidden', !vfd());
    if (vfd()) { $('fSl').value = v; $('fLv').textContent = Math.round(v / 4.2) + ' %'; }
    else $('fLv').textContent = lv + ' / 5';
    $('fSpd').textContent = v ? v + ' mm/s' : 'off';
  }
  $('fSl').oninput = () => { if (!save) return; feedFlag(); if (sim && +$('fSl').value > (save.feedMm || 0)) sim.metalPass(); save.feedMm = +$('fSl').value; feedUi(); };
  $('fSl').onchange = () => { if (save) Career.store(save); };
  // the whole slider strip takes the finger: touch anywhere on it (or slide in from above or below the knob)
  // and the knob jumps to the finger and follows it
  {
    const box = $('fSlW'), sl = $('fSl');
    let drag = null;
    const setFrom = (e) => {
      const r = sl.getBoundingClientRect(), pad = Math.min(8, r.width * 0.08);   // about half the knob at each end of the track
      const t = clamp((e.clientX - r.left - pad) / Math.max(1, r.width - 2 * pad), 0, 1);
      const v = Math.round(t * 420 / 5) * 5;
      if (+sl.value !== v || drag.first) { drag.first = false; sl.value = v; sl.oninput(); }
    };
    box.addEventListener('pointerdown', (e) => { if (!save || !vfd()) return; e.preventDefault(); e.stopPropagation(); drag = { id: e.pointerId, first: true }; try { box.setPointerCapture(e.pointerId); } catch (_) {} setFrom(e); });
    box.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; e.preventDefault(); setFrom(e); });
    const end = (e) => { if (!drag || e.pointerId !== drag.id) return; drag = null; sl.onchange(); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  }
  const feedFlag = () => { if (save && mode === 'shift' && save.goals) save.goals.flags.feed = 1; };
  $('fMinus').onclick = () => { if (!save) return; feedFlag(); if (vfd()) { save.feedMm = Math.max(0, Sim.feedMm(save) - 10); feedUi(); return; } save.feedLv = Math.max(0, (save.feedLv ?? 3) - 1); feedUi(); hint('feed', 'The feeder sets how fast rock goes into the jaw. Keep the chamber full without the ammeter going into the red.'); };
  $('fPlus').onclick = () => { if (!save) return; feedFlag(); if (sim && sim.metalPass()) { feedUi(); return; }   // steel under the detector: the press lets it through, the speed stays
    if (vfd()) { save.feedMm = Math.min(420, Sim.feedMm(save) + 10); feedUi(); return; } save.feedLv = Math.min(5, (save.feedLv ?? 3) + 1); feedUi(); hint('feed', 'The feeder sets how fast rock goes into the jaw. Keep the chamber full without the ammeter going into the red.'); };
  // hydraulic setting: change the CSS from the panel while the crusher runs (a few mm per second)
  let cssNow = 0, cssWant = 0, cssStepT = 0, gapT = null;
  const cssStep = (d) => { if (!sim || !sim.up.hydro) return; const T = sim.tier; cssWant = clamp(cssWant + d, T.css[0], T.css[1]); save.css = cssWant; Career.store(save); hint('hyd2', 'The cylinders move the jaw a few millimetres a second. The CSS reading follows.', 3000); };
  $('cMinus').onclick = () => cssStep(-5); $('cPlus').onclick = () => cssStep(5);
  function cssTick(dt) {
    if (!sim || !sim.up.hydro || cssNow === cssWant) return;
    cssStepT -= dt; if (cssStepT > 0) return; cssStepT = 0.12;
    cssNow += Math.sign(cssWant - cssNow) * Math.min(1, Math.abs(cssWant - cssNow));
    Machine.setCSS(sim, cssNow); save.gap0 = Machine.wornGap(save); cssCache = null; cssT = 0;
  }
  let pid = null;
  const capture = (e) => { try { cv.setPointerCapture(e.pointerId); } catch (er) { /* the pointer can already be gone */ } };
  cv.addEventListener('pointerdown', (e) => {
    Sound.init();
    // a primary pointerdown starts a new gesture with no fingers down: a pointer whose pointerup/pointercancel was lost
    // (WebView interruptions, system gestures) must not keep every tool dead for the rest of the session
    if (e.isPrimary && pid !== null) { pid = null; panP = null; }
    if (mode !== 'shift' || paused || stBusy || st && !(tool && handy()) || pid !== null || pinching || touches.size > 1) return;
    if (!tool) { panP = scr(e); flickStart(panP); pid = e.pointerId; capture(e); return; }
    const p = toWorld(e), Q = act();
    if (tool === 'hammer') {
      if (Q.up.breaker) {
        if (!Q.breakerReach(p.x, p.y)) { toast('The hydraulic breaker can\'t reach there.', 1600, '', true); return; }
        br = { x: p.x, y: p.y, on: true, t: 0 };
      } else {
        if (sl) return;
        sl = { state: 'charge', x: p.x, y: p.y, t: 0, charge: 0, sx0: scr(e).x, wx0: p.x };
      }
    } else if (tool === 'pry') {
      const r = Q.pryStart(p.x, p.y);
      if (!r.ok) { if (noTool(Q, r)) return; if (r.why === 'running') { refuse(`Stop and lock out the crusher before going into ${st ? 'the machine' : 'the jaw'} with the pry bar.`, 3400, 'bad'); Q.emit('deny'); } return; }
    } else if (tool === 'lift') {
      const r = Q.liftStart(p.x, p.y);
      if (!r.ok) {
        if (noTool(Q, r)) { /* the machine has said why */ }
        else if (r.why === 'running') { refuse(st ? 'Never lift out of a running machine. Stop it first.' : 'Never lift out of a running jaw. Stop the crusher first.', 3400, 'bad'); Q.emit('deny'); }
        else if (r.why === 'deep') { refuse(st ? 'Too deep for a chain: there is no room to get it round the block down there. Break it, or lever it with the pry bar.' : 'Too deep for a chain: there is no room to get it round a block down between the plates. Break it' + (Q.up.breaker ? ' with the breaker' : ' with the sledge') + ', lever it with the pry bar, or stop and ' + (Q.up.hydro ? 'open the setting' : 'take out the shims') + ' so the chamber drops.', 4800, 'bad'); Q.emit('deny'); }
        else if (r.why === 'covered') { refuse('Another stone lies on top of it. Lift the top one first.', 2600); Q.emit('deny'); }
        else if (r.why === 'busy') { refuse('The hoist already holds a block. Set it aside or drop it first.', 2800); Q.emit('deny'); }
        else if (r.why === 'heavy') { refuse(`Too heavy for the hoist: about ${(r.kg / 1000).toFixed(1)} t, and it takes ${r.cap / 1000} t. Break it first.`, 4200, 'bad'); Q.emit('deny'); }
      }
      else if (r.bolt) toastNow('No room for a chain round it. Drilling a hole for a lifting bolt …', 3600);
      else hint('lift', 'The chain hooks the block onto the hoist and lifts it clear of the mouth. Then set it aside, or drop it. Take the top ones first so the rest don\'t lock up.', 6000);
      return;
    }
    pid = e.pointerId; capture(e);
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || pinching) return; const Q = act();
    if (panP) { if (pinching) { panP = null; return; } const q = scr(e); if (flick) { flick.q = q; flick.far = Math.max(flick.far, Math.hypot(q.x - flick.p.x, q.y - flick.p.y)); } Render.panBy(sim, clamp(q.x - panP.x, -120, 120), clamp(q.y - panP.y, -120, 120)); panP = q; return; }
    const p = toWorld(e);
    if (sl && sl.state === 'charge') { sl.x = p.x; sl.y = p.y; }
    if (br) { if (Q.breakerReach(p.x, p.y)) { br.x = p.x; br.y = p.y; } }
    if (Q && Q.pry) { Q.pry.tx = p.x; Q.pry.ty = p.y; }
  });
  const up = (e) => {
    if (e.pointerId !== pid) return; pid = null; const Q = act();
    if (panP) { panP = null; const F = flick; if (e.type === 'pointercancel') flick = null; else if (F && F.far < 12 && performance.now() - F.t < 400) { flick = null; yardTap(F.p); } else flickEnd(); return; }
    if (sl && sl.state === 'charge') {
      const c = Q.sledgeCheck(sl.x, sl.y);
      if (c.ok) { sl.state = 'swing'; sl.t = 0; }
      else {
        if (noTool(Q, c)) { /* the machine has said why */ }
        else if (c.why === 'feeder') { refuse('The feeder runs. Set Feeder to 0 first, then split the block.', 3600, 'bad'); Q.emit('deny'); }
        else if (c.why === 'running') { refuse(st ? 'Deadly! Never swing a sledgehammer into a machine that runs. Only on top of blocks sticking up in the feed opening.' : 'Deadly! Never swing a sledgehammer down in the jaw while it runs. Only on top of blocks sticking up in the feed opening.', 4200, 'bad'); Q.emit('deny'); }
        else if (c.why === 'deep') refuse('You can\'t reach down there with the sledgehammer. Use the pry bar or chain.', 2800);
        else if (c.why === 'reach') refuse('You can\'t reach that from the walkway.', 2200);
        sl = null;
      }
    }
    br = null;
    if (Q) Q.pry = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // ---------- HUD ----------
  // ten times a second: a text that is the same is not written again (each write is a new layout, and work for the translator)
  const put = (id, t) => { const e = $(id); if (I18N.srcOf(e) !== t) e.textContent = t; };
  const viewPill = (far, more) => { const t = more ? '⤢ Whole plant' : far ? '⤡ Close-up' : '⤢ Show all'; if (I18N.srcOf($('bView')) !== t) { $('bView').textContent = t; staPlace(); } };
  function updateHud() {
    const M = sim.m, T = sim.tier;
    if (sim.up.hydro) { const el = $('gHyd'); put('gHyd', M.state === 'relief' ? 'RELIEF · OPEN' : cssNow !== cssWant ? 'SETTING → ' + cssWant + ' mm' : 'HYDRAULIC'); el.classList.toggle('hot', M.state === 'relief'); }
    const hour = 7 + 8 * shiftT / DAY_LEN, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    put('hClock', String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'));
    const cn = atSta() && !primRun; if (cn) coneBooks(); else primBooks(); const prod = Career.made(save, sim.D), now = cn ? Career.plantNow(save, sim.D, prod, 1) : { other: 0, t: 0 }, tonnes = sim.D.tonnes;
    if (I18N.srcOf($('hTon')) !== tt(tonnes) + ' ') $('hTon').innerHTML = `${tt(tonnes)} <small>t</small>`;
    const d95 = Career.d95(Array.from(sim.D.hist));
    const main = Object.entries(prod).sort((a, b) => b[1] - a[1])[0];
    // straight from the jaw: the product and its D95. With a screening plant: the product you make most of and its share
    // of the day (the D95 is the jaw's, it says nothing about a screened product)
    const share = main ? Math.round(100 * main[1] / Math.max(1e-6, Object.values(prod).reduce((a, b) => a + b, 0))) : 0;
    sim.pileName = main && !splits() ? (/0\/\d+/.exec(PRODUCTS[main[0]].name) || [''])[0] : '';   // the sign at the pile (render.js)
    if (main && !cn && !primRun) gapTold(main[0]);
    put('hProd', !main ? 'waiting for rock …' : prodShort(main[0]) + (cn || splits() ? (share < 100 ? ' · ' + share + ' %' : '') : d95 && d95 < 9999 ? ' · D95 ' + d95 : ''));
    let val = 0; const qm = Career.quality(sim.D.byMat); for (const k in prod) val += prod[k] * Career.spotPrice(save, k, save.day) * qm;
    put('hKr', kr(val + now.other));
    if (atSta()) { staHud(); return; }
    const st = M.state, chip = $('hState');
    const map = { run: ['Running', 'run'], relief: ['Hydraulics', 'warn'], stop: ['Locked out', 'stop'], trip: ['Overload relay', 'bad'], broken: ['Toggle broken', 'bad'], clearing: ['Clearing', 'warn'] };
    let [txt, cls] = map[st] || ['', ''];
    if (st === 'run' && M.block > 0.6) { txt = 'Overload'; cls = 'bad'; } else if (st === 'run' && M.amps > T.kw * 1.72 * 1.05) { txt = 'High load'; cls = 'warn'; }
    if (M.cool > 0 && st !== 'clearing') { txt = 'Motor too hot'; cls = 'bad'; } else if (st === 'run' && cls !== 'bad' && M.warm >= Sim.MOTOR.warn) { txt = 'Motor is hot'; cls = 'warn'; }
    if (st === 'broken' || st === 'clearing' || (st === 'trip' && M.timer > 0) && !(M.cool > 0)) txt += ' ⏩';
    put('hState', txt); if (chip.className !== 'chip ' + cls) chip.className = 'chip ' + cls;
    // ammeter: full scale 2.5 × rated current
    const rated = T.kw * 1.72, f = clamp(M.amps / (rated * 2.5), 0, 1), th = Math.PI + f * Math.PI;
    const n = $('gNeedle'); n.setAttribute('x2', 46 + Math.cos(th) * 34); n.setAttribute('y2', 62 + Math.sin(th) * 34);
    $('gMotor').classList.toggle('hot', st === 'run' && f > 0.72);
    put('gAmp', Math.round(M.amps) + ' A');
    put('gRpm', st === 'run' && f > 0.72 ? '▲ Overload' : st === 'run' && f > 0.55 ? '▲ High' : Math.round(M.w * 60 / TAU) + ' rpm');   // words as well as colour
    put('gPlate', Math.round(Career.plateLife(save) * 100) + ' %');
    cssT -= 0.1; if (cssT <= 0 || !cssCache) { cssCache = Machine.measure(sim); cssT = 8; }
    { const mm = Math.round(cssCache.css * sim.mmpx); put('gCss', `Gap ${mm} mm`); const gk = cssCache.css + '|' + (main ? main[0] : '') + '|' + Math.floor(tonnes / 10); if (gapT !== gk) { gapT = gk; const q = Career.gapNeeds(save)[0], ok = q && mm >= q.lo - 2 && mm <= q.hi + 2, off = ok && tonnes > Career.paceT(save) * 0.05 && !(Career.usable(prod, q.c.key) > 0.5), e = $('gWant'); e.classList.toggle('hidden', !q); e.classList.toggle('hot', !!q && (!ok || off)); if (q) put('gWant', off ? 'Too coarse now' : ok ? '✓ Fits order' : `Order: ${q.css} mm`); } }   // (off: the gap is right, and still too many big stones come out. It said Fits order over a pile of 0/250)
    { const far = Render.isFar(sim) && !wrap.classList.contains('hoisting'); if (far !== wrap.classList.contains('far')) wrap.classList.toggle('far', far); panel(); }
    viewPill(Render.isZoomed() && !intro);
    updateTools(); hoistUi(); callTool(jawCall());
    $('tFeedBar').style.width = (sim.loader.busy ? Math.min(1, sim.loader.t / (sim.loader.exT3 || 3.5)) * 100 : sim.loader.cd > 0 ? (1 - sim.loader.cd / (sim.loader.cd0 || 1)) * 100 : 0) + '%';
  }

  // ---------- the plant: every machine the player owns (stations.js, docs/PLANT.md) ----------
  // One machine at a time is simulated: the one on the screen. At another machine the jaw stands still in memory and goes on as a rate
  // (Sim.rateStep); all the others are states with a problem now and then (Plant). The shift clock, the orders and the money run as usual.
  // The screen is the same everywhere: the HUD and the strip on top, panels at the right, five tools at the bottom, Show all, toasts.
  // st.C is the picture's camera, in the board's units (720 wide).
  let stBusy = false, stPayT = 0, stLoops = [], plant = null, fixing = null, stTipT = 0;
  const val = (v) => typeof v === 'function' ? v() : v, atSta = () => !!st, here = () => st ? st.id : 'jaw';   // (updateHud has an st of its own)
  // the gyratory or the sizer as the machine at the face today (Career.prim), or the machines beside the jaw
  const mine = () => !save ? [] : primDef() ? [primDef()] : Stations.owned(save), primDef = () => Career.machineToday(save) !== 'cone' && Career.prim(save) ? Stations.get(Career.prim(save)) : null;
  // the purchase that belongs to a machine
  const staOf = (buy) => Stations.get({ kjegle: 'cone', cone1: 'cone', cone2: 'cone' }[buy] || buy);
  const staName = (id) => id === 'jaw' ? 'Jaw crusher' : (Stations.get(id) || {}).name || '';
  function staSpec(buy) {
    const d = staOf(buy); if (!d) return '';
    return Career.LINES[buy] ? `<div class="spec">Earns about ${kr(Career.crewDay(save, buy))} a shift with its crew, up to ${Math.round(Career.RUN.line * 100)}% more when you run it well.${Career.lineShare(save, buy) < 1 ? ` With a bigger jaw the quarry gives it more stone: up to ${kr(Career.lineDay(save, buy) / Career.lineShare(save, buy))}.` : ''}</div>`
      : Career.owned(save, buy) ? `<div class="spec">You can run it yourself in a shift: up to ${Math.round(Career.RUN.second * 100)}% more for what it makes.</div>` : '';
  }
  // stone comes out of the jaw: it turns, and no slab lies across it. (Not bridging(): while he is away the jaw's stones stand still, and one that rests in the mouth means nothing)
  const jawGives = () => jawLive() && !sim.wedge && !(sim.rate && sim.rate.hold);
  const jawLive = () => sim.m.state === 'run' || sim.m.state === 'relief';
  const staState = (m, clearing, fit) => fit ? ['Locked out', 'stop'] : m.state === 'trip' || m.state === 'broken' ? ['Tripped', 'bad'] : m.state === 'stop' ? ['Stopped', 'stop'] : clearing || m.state === 'clearing' ? ['Clearing', 'warn'] : ['Running', 'run'];
  // what is wrong with a simulated machine right now, whatever its author calls it: null | { kind, text }
  function staTrouble(s) { const p = s.problem !== undefined ? s.problem : s.jam || null; return p ? { kind: p.kind || 'stuck', text: p.text || '', x: p.x, y: p.y } : null; }

  // ---------- the map of the plant, always under the strip: where the machines stand, each with a lamp. Tap = go there ----------
  const ICON = {
    jaw: '<path d="M4 3l5 18M20 3v18M20 3l-3 2 3 2-3 2 3 2-3 2"/>', cone: '<path d="M3 5l4 12M21 5l-4 12M12 5l5 13H7z"/>', gyr: '<path d="M2 3l5 18M22 3l-5 18M12 2v5M12 7l3.5 14h-7z"/>',
    hsi: '<circle cx="12" cy="13" r="5"/><path d="M12 8V4M12 22v-4M7 13H3M21 13h-4M4 3h7"/>', vsi: '<path d="M4 6h5M15 6h5M4 6v14M20 6v14M12 3v8M7 13h10M7 13l-1-3M17 13l1 3"/>',
    mill: '<circle cx="12" cy="12" r="9"/><path d="M12 12l5-4M12 12l-5 4M12 12l-4-5M12 12l4 5"/>', sizer: '<circle cx="7" cy="12" r="3"/><circle cx="17" cy="12" r="3"/><path d="M7 9V6M7 18v-3M4 12H1M10 12h4M17 9V6M17 18v-3M20 12h3"/>',
    rolls: '<circle cx="7.5" cy="7" r="4"/><circle cx="16.5" cy="7" r="4"/><circle cx="7.5" cy="17" r="4"/><circle cx="16.5" cy="17" r="4"/>'
  };
  let mapKey = '';
  function mapBuild() {
    const el = $('plantMap'), on = mode === 'shift' && mine().length > 0 && !primRun; el.classList.toggle('hidden', !on); if (!on) { mapKey = ''; return; }
    const P = Stations.places(save), ids = Object.keys(P), key = JSON.stringify(P); if (key === mapKey) { mapUi(); return; } mapKey = key;
    // one row in the order they stand in the yard, fine to the left and coarse to the right, in at most three groups; the stone runs to the left
    const S = Stations.STAGE, NAME = ['', 'Coarse', 'Medium', 'Fine'], G = [3, 2, 1].map(k => [k, ids.filter(q => S[q] === k)]).filter(g => g[1].length);
    el.innerHTML = '<div class="pmr">' + G.map(([k, L]) => `<div class="pmg"><div>${L.map(q => `<button data-go="${q}" aria-label="${staName(q)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[q] || ''}</svg><i></i><s><u></u></s></button>`).join('')}</div><em>${NAME[k]}</em></div>`).join('<b class="pma" aria-hidden="true"></b>') + '</div><div class="pmt"><span id="mapName"></span><span id="mapStone"></span></div>';
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (paused || stBusy || mode !== 'shift') return; if (b.dataset.go !== here()) { Sound.ui('click'); staGo(b.dataset.go); } });
    mapUi();
  }
  const lampOf = (id) => {
    if (id !== here()) return id === 'jaw' && !jawLive() ? 'red' : Plant.lamp(plant, id);
    if (id === 'jaw') return jawLive() ? sim.m.block > 0.6 ? 'amber' : 'green' : 'red';
    const s = st.sim; return s.m.state !== 'run' ? 'red' : staTrouble(s) || s.feed && s.feed.empty ? 'amber' : 'green';
  };
  let yard = null;   // for the yard: { id: { state: 'run' | 'warn' | 'stop', tph: what it gives now, mm: how big } }
  function mapUi() { const el = $('plantMap'); if (!mapKey) { yard = null; return; } yard = yard || {}; for (const id of Object.keys(Stations.places(save))) { const y = yard[id] = yard[id] || {}, x = plant && Plant.of(plant, id); y.state = { red: 'stop', amber: 'warn' }[lampOf(id)] || 'run'; if (x) { y.tph = x.out ? x.tph : 0; y.mm = topOf(id); } } for (const b of el.querySelectorAll('[data-go]')) { const c = lampOf(b.dataset.go) + (b.dataset.go === here() ? ' on' : ''); if (b.className !== c) b.className = c; } put('mapName', staName(here()));
    for (const b of el.querySelectorAll('[data-go]')) { const v = Math.round((loads[b.dataset.go] || 0) * 100), u = b.querySelector('u'); if (u._v !== v) { u._v = v; u.style.width = Math.min(100, v) + '%'; u.className = v > 105 ? 'over' : ''; } }
    const F = st && plant ? Plant.of(plant, st.id).feed : null, m = $('mapStone'); put('mapStone', !F || !F.from.length ? '' : F.empty ? 'Waiting for stone from the ' + F.from.map(q => shortOf(q)).join(' and the ') : `Stone from: ${F.from.map(staName).join(' + ')} · ${F.top} mm · bin\u00a0${Math.round(F.bin * 100)}\u00a0%`); klass(m, F && F.empty ? 'wait' : '');
    const g = $('gLoad'), on = !st && loads.jaw > 0; g.classList.toggle('hidden', !on); if (on) put('gLoad', loadText('jaw')); }
  // ---------- the balance between the stages (Career.stageLoad): in the panels, on the map, and one calm tip ----------
  let loads = {}, loadT = 0;
  const shortOf = (id) => id === 'cone' && Career.coneSize(save) > 2 ? Career.secName(save) : ({ jaw: 'jaw', gyr: 'gyratory', cone: 'cone', hsi: 'impact crusher', sizer: 'sizer', vsi: 'VSI', mill: 'hammer mill', rolls: 'four-roll' })[id];
  const loadText = (id) => `Load ${Math.round((loads[id] || 0) * 100)} %`;
  const setOf = (id) => { if (st && st.id === id) return st.sim.set; const k = Object.values(kept).find(k => k.id === id); return k ? k.sim.set : save.sta && save.sta.set[id]; };
  const topOf = (id) => Stations.top(id, setOf(id), save);
  function balance(clock) {
    if ((loadT -= clock) > 0) return; loadT = 0.5; const gap = {}; for (const d of mine()) gap[d.id] = Stations.gapK(d.id, setOf(d.id), save); loads = Career.stageLoad(save, save.css, gap);
    // once a shift each: a stage that cannot keep up, and one with a lot of room. Only where a gap can do something about it
    if (shiftT < 25 || nCur || tCur || paused || !jawLive()) return; const T = TIERS[save.tier].css, sec = loads.hsi !== undefined ? 'hsi' : loads.cone !== undefined ? 'cone' : '', small = Career.topJaw(save) > save.tier /* a small jaw never fills the plant of the big one: opening it does not help */, told = plant.told = plant.told || {}, tip = (k, t) => { if (!told[k]) { told[k] = 1; toast(t, 4600); return true; } };
    if (sec && loads[sec] > 1.05 && save.css > T[0]) { if (tip('over', `The ${shortOf(sec)} cannot keep up. Close the jaw a little, or open the ${shortOf(sec)}.`)) return; }
    else if (sec && loads[sec] < 0.5 && !small && save.css < T[1] && save.prodAvg > 0) { if (tip('room', `The ${shortOf(sec)} has room for more. Open the jaw a little.`)) return; }
    if (sec && loads.vsi > 1.05) { if (tip('over3', `The VSI cannot keep up. Close the ${shortOf(sec)} a little.`)) return; }
    else if (sec && loads.vsi < 0.4 && !small && save.prodAvg > 0 && !told.room) tip('room3', `The VSI has room for more. Open the ${shortOf(sec)} a little.`);
  }
  // bare or fully equipped (docs/PLANT.md, C): { auto, vfd, hydro, guard }; missing = has it
  const FULLKIT = { auto: true, vfd: true, hydro: true, guard: true }, partsOf = (id) => Career.KIT_OF && Career.KIT_OF[id] || [],
    kitOf = (id) => { if (!Career.kitOf) return FULLKIT; const K = Object.assign({}, Career.kitOf(save, id)); if (!partsOf(id).includes('breaker')) K.breaker = false; return K; },   // (a machine that never sees big blocks has no breaker, however well equipped)
    kitOffer = (id, part) => Career.kitOffer ? Career.kitOffer(save, id, part) : null;
  const kitUp = (s) => { if (s.hand) { s.up = s.up || {}; s.up.breaker = s.kit && s.kit.breaker === true ? s.up.breaker || 1 : 0; } };
  const kitParts = (id) => ['breaker', 'auto', 'vfd', 'hydro', 'guard'].map(p => kitOffer(id, p)).filter(Boolean), GAPS = /^(css|gap)/;
  // the stone a machine is given: kept up to date by the plant in a shift, made up beforehand in the office
  const feedOf = (id) => { if (plant && mode === 'shift') return Plant.of(plant, id).feed; const f = Stations.from(Object.keys(Stations.places(save)), id); return { top: f.length ? Math.max(...f.map(topOf)) : 0, tph: 0, empty: false, bin: 0.8, from: f }; };
  // the pills and the map of the plant, under the strip
  function staPlace() {
    const w = wrap.getBoundingClientRect(), u = w.width / 720, bot = (id) => { const e = $(id); return e.getClientRects().length ? e.getBoundingClientRect().bottom - w.top : 0; }, P = $('pills'), top = Math.max(bot('hud'), bot('goal')) + 8 * u; P.style.top = Math.max(top, bot('ordAll') + 8 * u) + 'px';   // (the list of all orders open: under it, so that they can still be used)
    const b = $('plantMap'); if (b.classList.contains('hidden')) { if (st) staLayout(); return; }
    // the map beside the pills when there is room for both, else under them
    I18N.flush(); const m = b.querySelector('.pmr').lastElementChild.getBoundingClientRect().right, l = Math.min(...[...P.children].map(e => e.getClientRects().length ? e.getBoundingClientRect().left : 1e9));
    b.style.top = (m + 10 * u < l ? top : bot('pills') + 8 * u) + 'px'; if (st) staLayout();
  }
  // ---------- problems on the machines that are not on the screen ----------
  const buddy = () => st ? !!staTrouble(st.sim) : !!(sl || br || sim.pry || sim.lift || sim.bridging());   // in the middle of a problem already
  function plantTick(clock) {
    if (!plant || !mapKey) return;
    if (fixing) { const F = fixing; if (F.id !== here()) fixing = null; else { F.t += clock; const bad = F.id === 'jaw' ? !!sim.bridging() || !jawLive() : !!staTrouble(st.sim) || st.sim.m.state !== 'run'; F.ok = bad ? 0 : F.ok + clock; if (bad) F.seen = 1; if (!F.seen && F.ok > 8) fixing = null;   // (it can take a moment before it shows)
      if (F.seen && F.ok > 1) { fixing = null; Plant.credit(sim.D, F.id, F.t); Sound.ui('fixed'); toast(`${staName(F.id)}: fixed. It runs again.`, 2200, 'good'); } } }
    balance(clock);
    const E = Plant.tick(plant, clock, { at: here(), ids: ['jaw', ...mine().map(d => d.id)], save, busy: buddy() || !!fixing, jaw: jawGives(), run: st ? st.sim.m.state === 'run' : jawGives(), tph: Career.paceT(save) / 8, load: (id) => loads[id] || 0.8, top: topOf, bare: (id) => id !== 'jaw' && !!Career.kitMissing && Career.kitMissing(save, id).length > 0 });
    for (const e of E) {
      if (e.id === 'jaw' && sim.rate) sim.rateHold(e.what === 'new');
      if (e.what === 'crew') { dropNotice(e.id); const k = kept[famOf(e.id)]; if (k && k.id === e.id) k.mend = true; if (nCur || tCur) continue; toast(`${staName(e.id)}: the crew has fixed it.`, 2200); continue; }
      const go = e.id; notice({ id: go, title: staName(go), text: [Plant.say(go, e.kind) + ' Tap to go there.'], kind: 'warn trouble', snd: 'alarm', ms: 9, tap: () => { if (!paused && mode === 'shift') staGo(go); } });
    }
  }
  function dropNotice(id) { for (let i = nq.length - 1; i >= 0; i--) if (nq[i].id === id) nq.splice(i, 1); if (nCur && nCur.id === id) nextNotice(); }
  // he has come to a machine: a problem the map showed is made real, one the crew has dealt with is gone, and it is not standing empty
  function plantArrive(id) {
    const x = Plant.of(plant, id), p = x.prob; dropNotice(id); fixing = null; x.prob = null;
    if (id === 'jaw') { if (p) { if (!p.real) sim.wedgeIn(); fixing = { id, t: p.t, ok: 0 }; } x.crewed = false; return; }
    const s = st.sim, was = staTrouble(s) || s.m.state !== 'run', call = (f, ...a) => { try { return typeof s[f] === 'function' ? s[f](...a) : undefined; } catch (e) { console.error(e); } };
    if (p) { fixing = { id, t: p.t, ok: 0 }; if (!p.real) { if (typeof s.cause === 'function') call('cause', p.kind); else if (p.kind === 'trip' && s.trip) call('trip', 'jam'); else if ('jamDue' in s) s.jamDue = 0; else fixing = null; } }
    else if (x.crewed && was) { if (s.settle) call('settle'); else { if (s.m.state === 'trip') call('clear'); call('start'); } }
    x.crewed = false;
  }
  function plantLeave(id) {   // what he leaves unsolved goes on: the crew gets to it after a while
    if (!plant) return; const f = fixing && fixing.id === id ? fixing : null; fixing = null;
    const t = id === 'jaw' ? jawLive() ? sim.bridging() ? 'wedge' : '' : '' : staTrouble(st.sim) ? staTrouble(st.sim).kind : st.sim.m.state === 'trip' ? 'trip' : st.sim.m.state !== 'run' ? 'stop' : '';
    if (t) Plant.left(plant, id, t, f ? f.t : 0);
  }
  // ---------- going from one machine to another: the picture slides the way the machines stand ----------
  $('stHelpOk').onclick = () => staHelp(false);
  // the three sentences: on the first visit, and on the Help button. The clock waits
  function staHelp(on) {
    const el = $('stHelp'), was = !el.classList.contains('hidden');
    if (!on) { if (was) { el.classList.add('hidden'); if (mode === 'shift') paused = false; } return; }
    if (!st || was) return;
    $('stHelpT').textContent = st.def.name; $('stHelpL').innerHTML = (st.def.ui.help || []).map(x => `<li>${esc(x)}</li>`).join('');
    el.classList.remove('hidden'); paused = true;
  }
  const SLIDE = 260; let slideT = 0;
  // all: back to the jaw's picture, but the whole yard with the machine he comes from in the middle
  function staGo(id, dir, all) {
    const from = here(); if (stBusy || mode !== 'shift' || id === from || (id !== 'jaw' && !mine().some(d => d.id === id))) return;
    stBusy = true; staTapEnd(); help = null; callTool('');
    const P = Stations.places(save); if (!dir) dir = [Math.sign((P[id] || [0])[0] - (P[from] || [0])[0]) || 1, 0];
    // the old picture stays on the screen while the new one is made ready behind it, then both move
    const old = $('stSlide'), g = old.getContext('2d'); if (old.width !== cv.width || old.height !== cv.height) { old.width = cv.width; old.height = cv.height; } g.drawImage(cv, 0, 0);
    old.style.transition = cv.style.transition = 'none'; old.style.transform = 'none'; old.classList.remove('hidden');
    try { plantLeave(from); if (st) staClose(id !== 'jaw'); if (id !== 'jaw') staOpen(id); else plantArrive('jaw'); if (all && !st) Render.showAround(sim, from); }
    catch (e) { console.error(e); studioEv('error', { m: String(e && e.message || e).slice(0, 120), w: 'station ' + id }); if (st) { st.broken = true; staClose(); } else staHome(); }
    if (!st) { stillT = 0; Render.frame(sim, save, weather, { dt: 0.001, hour: 7 + 8 * shiftT / DAY_LEN, time: simTime, back: 0, shake: 0, plant: yard }); }
    cv.style.transform = `translate(${dir[0] * 100}%,${dir[1] * 100}%)`; void cv.offsetWidth; mapUi();
    const go = () => { const t = `transform ${SLIDE}ms cubic-bezier(.25,.7,.3,1)`; old.style.transition = cv.style.transition = t; old.style.transform = `translate(${-dir[0] * 100}%,${-dir[1] * 100}%)`; cv.style.transform = 'none'; };
    const end = () => { clearTimeout(slideT); old.classList.add('hidden'); old.style.transform = cv.style.transform = old.style.transition = cv.style.transition = ''; stBusy = false; };
    requestAnimationFrame(() => requestAnimationFrame(go)); clearTimeout(slideT); slideT = setTimeout(end, SLIDE + 80);   // (one picture later: what the new machine had to paint is on the graphics chip first)
  }
  // a flick: from the edge of the screen, or when the picture is at its limit and cannot follow the finger. true = it went somewhere
  let flick = null;
  const camNow = () => { const c = st ? st.C : Render.camFor(sim); return [c.ox, c.oy, c.Z]; };
  function flickStart(p) { flick = { p, q: p, t: performance.now(), c: camNow(), far: 0 }; }
  function flickEnd() {
    const F = flick; flick = null; if (!F || stBusy || paused || !mapKey) return false;
    const dx = F.q.x - F.p.x, dy = F.q.y - F.p.y, d = Math.hypot(dx, dy), ms = performance.now() - F.t, side = Math.abs(dx) > Math.abs(dy) * 1.4;
    if (d < 90 || ms > 700 || !side || d / ms < 0.35) return false;
    const moved = Math.abs(camNow()[0] - F.c[0]), edge = F.p.x < 46 || F.p.x > 674;
    if (!edge && moved > Math.abs(dx) * 0.45) return false;
    const to = Stations.next(save, here(), -Math.sign(dx)); if (!to) return false;
    staGo(to, [-Math.sign(dx), 0]); return true;
  }
  // the panels stand along the right edge: a flick may start on one too, beside its buttons
  for (const id of ['gauges', 'stG']) {
    const el = $(id); let pt = null;
    el.addEventListener('pointerdown', (e) => { if (pt !== null || !mapKey || paused || e.target.closest('button,.fslw')) return; pt = e.pointerId; try { el.setPointerCapture(pt); } catch (_) {} flickStart(scr(e)); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === pt && flick) flick.q = scr(e); });
    el.addEventListener('pointerup', (e) => { if (e.pointerId !== pt) return; pt = null; if (flick) { flick.q = scr(e); flickEnd(); } }); el.addEventListener('pointercancel', (e) => { if (e.pointerId === pt) { pt = null; flick = null; } });
  }
  // a tap on a machine in the yard (Show all at the jaw): go to it. Render.yardHit(x, y): in the picture's units (720 wide) -> id
  function yardTap(p) {
    if (st || !mapKey || typeof Render.yardHit !== 'function' || !Render.isFar(sim)) return false;
    let id = null; try { id = Render.yardHit(p.x, p.y); } catch (e) { console.error(e); }
    if (!id || id === 'jaw') { if (id) Render.resetView(); return !!id; } Sound.ui('click'); staGo(id); return true;
  }
  // pinching in on a machine in the yard is going to it: when it fills this much of the width its own picture takes over. The fingers
  // that are still down do nothing more until they have been lifted (staOpen and staClose forget them).
  const INTO = 0.55, OUT = 0.86;
  function yardInto(x, y) {
    if (st || stBusy || paused || !mapKey || typeof Render.yardNear !== 'function') return; let q = null; try { q = Render.yardNear(x, y); } catch (e) { console.error(e); }
    if (q && q.part >= INTO) staGo(q.id);
  }
  // Machine.G is the layout of the jaw. A machine built on sim.js lays it out for itself while it runs and puts it back (dispose):
  // checked here, the jaw must find it exactly as it was
  const putBack = (a, b) => { for (const k in a) if (!(k in b)) delete a[k]; for (const k in b) if (b[k] && typeof b[k] === 'object' && a[k] && typeof a[k] === 'object') putBack(a[k], b[k]); else if (a[k] !== b[k]) a[k] = b[k]; };
  // ---------- machines are made ready beforehand, so that they open at once ----------
  // In the office in idle time, and what is left in the shift a picture now and then (Render.stationPrep). A machine that is left is kept as
  // it stands, so the way back is just as short. The pictures of a machine are many megabytes, and each kind of drawing has room for
  // one machine's: so at most one of each family is kept
  const FAM = { cone: 'plant', gyr: 'plant', mill: 'mill', vsi: 'vsi' }, famOf = (id) => FAM[id] || 'bench', kept = {}; let prepN = 0;
  const copyG = () => JSON.parse(JSON.stringify(Machine.G));
  const withG = (p, f) => { const g = copyG(); putBack(Machine.G, p.G); try { return f(); } finally { putBack(Machine.G, g); } };   // (its own layout while its code runs)
  const prepKey = (id) => [id, save.css, save.carryT || 0, save.blastPlan, conePlan().map(p => p.key + Math.round(p.t)).join(), save.seed, save.day, save.quarry || 0, JSON.stringify(save.up)].join('|'), lookKey = () => Look.tag + H + Render.RS;
  function prepDrop(f) { for (const k in kept) if (!f || k === f) { const p = kept[k]; delete kept[k]; try { withG(p, () => p.sim.dispose && p.sim.dispose()); } catch (e) { console.error(e); } if (k === 'mill' && kept.vsi) kept.vsi.done = false; if (k === 'vsi' && kept.mill) kept.mill.done = false; } }
  const staMake = (def, w, P = conePlan()) => { const s2 = def.make(JSON.parse(JSON.stringify(save)), {   // a copy: a machine built on sim.js must not wear the jaw's plates or use its spare parts
    seed: (save.seed + save.day * 131 + Math.round(shiftT * 7)) >>> 0, weather: w, set: Career.PRIM_T[def.id] ? Object.assign({}, save.sta && save.sta.set[def.id], { css: save.css, gap: save.css }) : save.sta && save.sta.set[def.id],   // (the setting of the machine at the face is the one in the Workshop)
      plant: ['jaw'], pile: P.length ? { mm: P[0].mm.slice(), left: P[0].t } : { mm: [32, 63], left: 0 }, scale: TL, kit: kitOf(def.id), ...(Career.PRIM_T[def.id] ? primOpt() : {}) }); s2.step(STEP); return s2; };   // (one step, so that every gauge has something to show)
  function staPrep() {   // one more machine, if there is a family without: the ones he ran last first
    if (!save || saver) return; const L = Career.machineToday(save) === 'cone' || primDef() ? mine() : [], last = (save.sta && save.sta.last) || ''; for (const f in kept) if (!L.some(d => d.id === kept[f].id) || kept[f].key !== prepKey(kept[f].id)) prepDrop(f);
    const def = L.slice().sort((a, b) => (b.id === last) - (a.id === last)).find(d => !kept[famOf(d.id)] && !(st && famOf(st.id) === famOf(d.id))); if (!def) return;
    const g = copyG(), w = mode === 'shift' ? weather : Career.weather(save, save.day);
    try { const s2 = staMake(def, w); kept[famOf(def.id)] = { id: def.id, key: prepKey(def.id), def, sim: s2, w, G: copyG(), look: '', done: false }; } catch (e) { console.error(e); } finally { putBack(Machine.G, g); }
  }
  function prepStep() {
    if (st || stBusy) return false; const look = lookKey(), p = Object.values(kept).find(p => !p.done || p.look !== look); if (!p) return false; p.look = look;
    try { p.done = withG(p, () => Render.stationPrep(p.sim, staFit(viewsOf(p.def, p.sim).near, stFit0 && stFit0.H === H ? stFit0 : { top: 190, bot: H - 140 }), p.w, { dt: 1e-9, hour: mode === 'shift' ? 7 + 8 * shiftT / DAY_LEN : 7, time: 0 })); } catch (e) { console.error(e); prepDrop(famOf(p.id)); }
    return true;
  }
  const idleDo = (f) => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 600 }) : setTimeout(f, 40);
  function prepIdle() { if (mode !== 'office' || document.hidden) return; const n = Object.keys(kept).length; if (prepStep()) { idleDo(prepIdle); return; } staPrep(); if (Object.keys(kept).length > n) idleDo(prepIdle); }
  // at the jaw: one picture every half second at most, until it is ready
  // the crew has put right a machine he left in trouble: filling it again takes a moment, so it is done while the pause menu is up if there
  // is a chance, else when he comes, before the picture slides
  function mendIdle() {
    if (!paused || st && stBusy) return; const p = Object.values(kept).find(p => p.mend); if (!p) return; p.mend = false; const s = p.sim;
    if (s.settle && (staTrouble(s) || s.m.state !== 'run')) try { withG(p, () => s.settle()); } catch (e) { console.error(e); }
    idleDo(mendIdle);
  }
  function prepTick() { if (!paused && !stBusy && ++prepN % 30 === 0 && Object.values(kept).some(p => !p.done)) prepStep(); }
  let stFit0 = null;
  function staOpen(id, P) {
    const def = mine().find(d => d.id === id); if (!def) return;
    if (tCur || tq.length) { tq.length = 0; clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null; }
    setTool(null); brVis = null; sl = null; br = null; sim.pry = null; pid = null; panP = null; pinching = false; touches.clear(); callTool(''); help = null; helpT = 0;
    const G = copyG(), f = famOf(id); let s2 = null, heard = false; if (kept[f] && kept[f].key !== prepKey(id)) prepDrop(f);
    try { if (kept[f]) { const p = kept[f]; delete kept[f]; s2 = p.sim; heard = p.heard; putBack(Machine.G, p.G); } else s2 = staMake(def, weather, P); }
    catch (e) { putBack(Machine.G, G); toast('This machine is being serviced today. Try again tomorrow.', 3200, 'bad'); throw e; }
    s2.kit = kitOf(id); if (!s2.kit.auto && s2.set) s2.set.auto = false; kitUp(s2); st = { id, def, sim: s2, G, C: { Z: 1, ox: 0, oy: 0 }, goal: null, view: '', acc: 0, time: 0, rows: [], btns: [], tips: {}, said: {}, gone: 0, tip: '', tipAt: 0, back: heard };
    if (s2.on && !heard) s2.on((t) => { const k = { trip: 6, tramp: 7, bounce: 5, relief: 5 }[t]; if (k) shake = Math.max(shake, k); if (t === 'trip') buzz(160); });
    studioEv('station', { k: id, day: save.day });
    wrap.classList.add('sta'); wrap.classList.remove('far'); wrap.classList.toggle('prow', PNL.pos !== 'side'); show('stG', true); show('stTools', true);
    staBuild(); I18N.flush(); staLayout();
    const V = viewsOf(def, s2); st.k = def.timeK || clamp(Math.sqrt((V.near[2] - V.near[0]) * s2.mmpx / 3000), 0.6, 1);   // time as at the jaw: slower the closer the picture is
    staView('near', true); panel(true); hudT = 0; stillT = 0; staDraw(0.016); acc = 0;
    if (!(save.sta && save.sta.seen[seenOf(def)]) && !(window.RC_NOTOUR && DEV())) { staMem().seen[seenOf(def)] = 1; staHelp(true); }
  }
  const seenOf = (def) => ['hsi', 'mill', 'rolls'].includes(def.kind) ? def.kind : def.id;   // (what stands in the cone's place is itself here)
  const staMem = () => save.sta || (save.sta = { set: {}, seen: {} });
  function staKeep() { if (!st) return; const q = Stations.settings(st.sim); if (q) staMem().set[st.id] = q; }
  function staClose(more) {   // more: straight to another machine
    const s0 = st; if (!s0) return; staTapEnd(); sl = null; br = null; pid = null; if (s0.sim.hand) { s0.sim.pry = null; if (s0.sim.lift) s0.sim.liftResolve(); hoistUi(); } stLoops.forEach(f => f()); stLoops = [];
    staHelp(false); staKeep(); sim.yardId = undefined; st = null;
    if (mode === 'shift' && !s0.broken) { const f = famOf(s0.id); if (kept[f]) prepDrop(f); kept[f] = { id: s0.id, key: prepKey(s0.id), def: s0.def, sim: s0.sim, w: weather, G: copyG(), look: lookKey(), done: true, heard: true }; }   // kept as he left it
    else try { if (s0.sim.dispose) s0.sim.dispose(); } catch (e) { console.error(e); }
    putBack(Machine.G, s0.G);
    touches.clear(); shake = 0; show('stG', false); show('stTools', false); show('stMore', false); show('stMoreB', false); if (tCur && tCur.sta) { clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null; if (!nCur) nextToast(); }
    if (!more) staHome();
  }
  function staHome() {
    if (mode === 'shift') { setTool(null); brVis = null; }
    sim.rateEnd(); sim.fx.length = 0; Render.resetView(); wrap.classList.remove('sta', 'far'); setTimeout(() => panel(true)); acc = 0; hudT = 0; stillT = 0; cssT = 0; help = null; helpT = 0;
    if (mode === 'shift') { goalCard(); staPlace(); updateTools(); }
  }
  // ---------- panels and tools, from the machine's own description, in the jaw's style ----------
  const TOOL = {
    lock: '<rect x="9" y="18" width="22" height="16" rx="3" fill="currentColor"/><path d="M14 18v-5a6 6 0 0 1 12 0v5" fill="none" stroke="currentColor" stroke-width="4"/>',
    fix: '<path d="M27 6a9 9 0 0 0-10 12L6 29l5 5 11-11A9 9 0 0 0 34 13l-6 5-6-1-1-5z" fill="currentColor"/>', clear: '<path d="M20 5v18M12 16l8 8 8-8M8 33h24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    hammer: '<rect x="5" y="4" width="22" height="11" rx="1.5" transform="rotate(-32 16 9)" fill="currentColor"/><path d="M18 13 L33 36" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>', load: '<path d="M3 13h26l-5 16H8z" fill="currentColor"/><g fill="currentColor"><circle cx="11" cy="9" r="3"/><circle cx="19" cy="7" r="3.4"/><circle cx="26" cy="9" r="2.6"/><path d="M30 13l7-7v7z"/></g>',
    back: '<path d="M8 20a12 12 0 1 1 4 9M8 32v-9h9" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', slow: '<circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="4"/><path d="M20 12v9l6 4" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
    help: '<path d="M13 14a7 7 0 1 1 10 6c-2 1-3 2-3 5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="33" r="2.6" fill="currentColor"/>', auto: '<path d="M6 26a14 14 0 0 1 24-14M30 5v8h-8M34 16a14 14 0 0 1-24 13M10 36v-8h8" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
    motor: '<circle cx="20" cy="21" r="13" fill="none" stroke="currentColor" stroke-width="4"/><path d="M20 6v14" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'
  };
  const iconOf = (b) => { if (b.icon) return TOOL[b.icon] || b.icon; const t = String(val(b.t)); return TOOL[/breaker/i.test(t) ? 'hammer' : /truck|load/i.test(t) ? 'load' : /reverse/i.test(t) ? 'back' : /slow/i.test(t) ? 'slow' : /clear|clean|lower/i.test(t) ? 'clear' : 'fix']; };
  const DIAL = '<svg viewBox="0 0 92 70" aria-hidden="true"><path d="M10 62 A38 38 0 0 1 82 62" fill="none" stroke="#2c2f33" stroke-width="9"/><path d="M10 62 A38 38 0 0 1 66 30" fill="none" stroke="#6fa94e" stroke-width="9"/><path d="M66 30 A38 38 0 0 1 82 62" fill="none" stroke="#c9462e" stroke-width="9"/><line id="stNeedle" x1="46" y1="62" x2="14" y2="58" stroke="#f1ece2" stroke-width="3.5" stroke-linecap="round"/><circle cx="46" cy="62" r="5" fill="#f1ece2"/></svg>';
  function staBuild() {
    const U = st.def.ui, s = st.sim, box = $('stCol'), R = (U.rows ? U.rows(s) : []).slice(0, 3), B = U.gauges ? U.gauges(s) : [], find = (re) => B.find(b => re.test(val(b.lab) + ' ' + (val(b.sub) || '')) && !/motor|torque/i.test(val(b.lab)));
    const kit = kitOf(st.id); st.wear = find(/wear|worn|liner|teeth|bars|tips/i) || null; st.level = find(/level|hopper|inlet/i) || null; stPayT = 0;
    box.innerHTML = `<div class="gauge" id="stMotor">${DIAL}<div class="gv"><span class="lab">${B[0] ? val(B[0].lab) : 'Motor'}</span><b id="stAmp">0 A</b><span class="lab" id="stRpm">0 rpm</span></div></div>`; st.rows = [];
    for (const i of [1, 0, 2]) {   // the setting where the jaw has its plates, then the feeder, then the speed
      const r0 = R[i]; if (!r0) continue; const r = { ...r0 }, steps = i === 0 && !kit.vfd, byHand = !kit.hydro && GAPS.test(r0.id); if (steps) r.big = r.step = (r.max - r.min) / 5;   // (without the variable speed: five fixed steps)
      const d = document.createElement('div'); d.className = 'gauge feedctl'; d.dataset.row = r.id;
      d.innerHTML = `<div class="gv"><div class="gh"><span class="lab"></span><b class="v"></b></div>${i === 0 && !steps ? `<div class="fslw"><input type="range" class="fsl" aria-label="${r.lab}" min="${r.min}" max="${r.max}" step="${r.step}"></div>` : ''}<div class="fc"><button class="m" aria-label="Less">−</button><button class="p" aria-label="More">+</button></div>${i === 0 && st.level ? '<s class="lv"><u></u><i></i></s>' : ''}<span class="lab sub"></span></div>`; box.append(d); if (r.only) for (const q of d.querySelectorAll('.fslw,.fc')) q.classList.add('hidden');   // (only: something to read, nothing to set)
      r.lab0 = r.lab; r.l = d.querySelector('.lab'); r.v = d.querySelector('.v'); r.sub = d.querySelector('.sub'); r.inp = d.querySelector('input'); r.i = i; r.drag = 0; write(r.l, r.lab);
      const set = (v) => { if (!st || st.sim !== s) return; if (byHand && s.m.state === 'run') { staSay(['Stop the machine first. Without hydraulics the gap is changed by hand.', 'warn']); return; } r.set(clamp(Math.round((v - r.min) / r.step) * r.step + r.min, r.min, r.max)); r.drag = 0.6; staUi(); };
      const hold = (b, k) => { let t = 0, n = 0; const end = () => { clearTimeout(t); t = 0; }, go = () => { set(r.get() + (r.big || r.step) * k); n++; t = setTimeout(go, n < 2 ? 380 : 110); }; b.onpointerdown = (e) => { e.preventDefault(); if (paused) return; end(); n = 0; go(); }; b.onpointerup = b.onpointerleave = b.onpointercancel = end; stLoops.push(end); };
      hold(d.querySelector('.m'), -1); hold(d.querySelector('.p'), 1);
      if (r.inp) {   // the whole strip takes the finger, as on the jaw's feeder
        const sb = d.querySelector('.fslw'); let id = null; const at = (e) => { const q = r.inp.getBoundingClientRect(), pad = Math.min(8, q.width * 0.08); r.inp.value = r.min + clamp((e.clientX - q.left - pad) / Math.max(1, q.width - 2 * pad), 0, 1) * (r.max - r.min); set(+r.inp.value); };
        sb.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); if (paused) return; id = e.pointerId; try { sb.setPointerCapture(id); } catch (_) {} at(e); }; sb.onpointermove = (e) => { if (e.pointerId === id) at(e); }; sb.onpointerup = sb.onpointercancel = () => { id = null; }; stLoops.push(() => { id = null; });   // (the machine is closed: the finger that is still there lets go)
        if (st.level && st.level.band) { const u = d.querySelector('.lv u'); u.style.left = st.level.band[0] / st.level.max * 100 + '%'; u.style.width = (st.level.band[1] - st.level.band[0]) / st.level.max * 100 + '%'; } r.bar = d.querySelector('.lv i');
      }
      st.rows.push(r);
    }
    // five tools, Start / Stop at the far right as at the jaw
    // a machine with hand tools (hand.js) has the jaw's bar; what else it has unfolds with More
    const L = (U.btns ? U.btns(s) : []).slice(0, 5).map(b => ({ ...b })), pw = L.shift(), au = st.rows.find(r => r.auto), fr = st.rows.find(r => r.i === 0), hand = !!s.hand, extra = hand ? L : [], all = hand ? [] : L.slice(0, 3), offer = au && !kit.auto ? kitOffer(st.id, 'auto') : null;
    const help = { t: 'Help', small: 'how to run it', icon: 'help', help: true, on: () => staHelp(true) }, power = pw && { ...pw, icon: 'motor', cls: () => { const c = s.m.state; return c === 'run' ? 'green' : c === 'trip' ? 'red' : ''; }, on: () => { if (hand && s.m.state !== 'run' && s.liftBusy()) return ['A block is on the chain over the mouth. Wait until it hangs clear, or until it is set down.', 'bad']; return pw.on(); } };
    const buyAuto = () => [offer && offer.hint || 'Feed control is not fitted. Buy it in the office or in the pause menu.', 'warn'];
    if (hand) {
      for (const [k, id] of [['hammer', 'tHammer'], ['pry', 'tPry'], ['lift', 'tLift']]) if (!s.tools || s.tools.includes(k)) if (!U.tools || U.tools.includes(k)) all.push({ tool: k, svg: $(id).querySelector('svg').innerHTML, t: k === 'hammer' ? () => s.up && s.up.breaker ? 'Breaker' : 'Sledge' : k === 'pry' ? 'Pry bar' : 'Chain', small: k === 'hammer' ? () => s.up && s.up.breaker ? 'hydraulic' : 'hold & release' : k === 'pry' ? 'drag' : 'lift out', on: () => setTool(k) });
      // as at the jaw: a tap on Tip load is a load, and Auto next to it is the driver who keeps coming (feed control)
      if (au) all.push({ t: 'Tip load', feed: true, icon: 'load', small: () => s.pile && !(s.pile.left > 1e-6) ? 'pile used up' : s.loader.busy ? s.loader.ph === 'tip' ? 'tipping …' : 'on its way' : 'dumper', on: () => { if (s.pile && !(s.pile.left > 1e-6)) return ['There is no more stone on your piles.', 'warn']; if (!s.callLoad()) return ['The dumper is on its way.', '']; } });
      if (au) all.push(kit.auto ? { t: 'Auto', small: () => au.auto.get() ? 'loads: on' : 'loads: off', auto: true, sw: true, cls: () => au.auto.get() ? 'sw on' : 'sw', on: () => { const m = au.auto.tog(); return m || autoSays(au.auto.get()); } }
        : { t: 'Auto', small: offer ? kr(offer.price).replace(/[^\d]\d{3}(?=\D*$)/, 'k') : 'not fitted', icon: 'lock', auto: true, cls: () => 'locked', on: buyAuto });
      extra.push(help);
    } else {
      while (all.length < 3 && !all.some(b => b.help)) all.push(help);
      if (au && !kit.auto) all.push({ t: 'Auto', small: offer ? kr(offer.price) : 'not fitted', icon: 'lock', auto: true, cls: () => 'locked', on: buyAuto });
      else if (au) all.push({ t: 'Auto', small: () => au.auto.get() ? 'feed: on' : 'feed: off', icon: 'auto', cls: () => au.auto.get() ? 'on' : '', on: () => au.auto.tog(), auto: true });
    }
    if (power) all.push(power);
    const row = (T, all, more) => { T.innerHTML = ''; const six = !more && hand && all.length === 6; T.classList.toggle('six', six); T.style.gridTemplateColumns = six ? '' : `repeat(${all.length},1fr)`; return all.map(b => {
      const e = document.createElement('button'); e.className = 'tb'; if (b.auto) e.id = 'stAuto'; if (b.feed) e.id = 'stFeed'; if (b.icon === 'motor') e.id = 'stPower'; if (b.help) e.id = 'stQ'; if (b.tool) { e.dataset.tool = b.tool; b.cls = () => tool === b.tool ? 'on' : ''; }
      e.innerHTML = (b.sw ? $('tAuto').querySelector('svg').outerHTML : `<svg viewBox="0 0 40 40" ${b.tool && b.tool !== 'hammer' ? 'fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"' : ''}>${b.svg || iconOf(b)}</svg>`) + '<span></span><small></small>';
      e.onclick = () => { if (paused || !st) return; Sound.ui('click'); if (more) staMore(false); const f0 = st.sim.fitT > 0; staSay(b.on()); if (b.parts && primRun && !f0 && st && st.sim.fitT > 0) { const p = TIERS[Career.PRIM_T[primRun.id]].plates; primRun.parts = (primRun.parts || 0) + p; toast(`New wear parts: ${kr(p)} on today's report.`, 3400); } staUi(); }; T.append(e); b.e = e; return b; }); };
    st.btns = row($('stTools'), all).concat(extra.length ? row($('stMore'), extra, true) : []); st.auto = au; staMore(false); show('stMoreB', extra.length > 0);
    staUi();
  }
  function staMore(on) { show('stMore', !!on); const b = $('stMoreB'); b.classList.toggle('on', !!on); b.setAttribute('aria-expanded', !!on); }
  $('stMoreB').onclick = () => { if (paused || !st) return; Sound.ui('click'); staMore($('stMore').classList.contains('hidden')); };
  const write = (e, t) => { if (I18N.srcOf(e) !== t) e.textContent = t; }, klass = (e, c) => { if (e.className !== c) e.className = c; };
  // what the machine says: a message after a button at once, its own warnings when they have lasted a moment and not over and over
  // a tip about the machine goes as soon as it is no longer true: the machine has said something else, or nothing, for a third of a second
  function tipGone(t, dt) {
    for (let i = tq.length - 1; i >= 0; i--) if (st.said[tq[i].msg] && tq[i].msg !== t) tq.splice(i, 1);
    if (!tCur || !st.said[tCur.msg] || tCur.msg === t) { st.gone = 0; return; }
    if ((st.gone += dt) > 0.35) { st.gone = 0; st.tipAt = Math.min(st.tipAt, st.time + 0.5); clearTimeout(toastT); $('toast').classList.remove('show'); tCur = null; if (!nCur) nextToast(); }
  }
  function staSay(m) { const [t, c] = Array.isArray(m) ? m : [m, '']; if (typeof t !== 'string' || !t || !st) return; st.tips[t] = st.time; st.tipAt = st.time + 2; toastNow(t, 3400, c === 'bad' ? 'bad' : ''); if (tCur) tCur.sta = true; }
  function staTips(dt) {
    const U = st.def.ui; if (!U.tip) return; const [t, c] = U.tip(st.sim) || ['', '']; tipGone(t, dt); if (t !== st.tip) { st.tip = t; stTipT = 0; return; } if (!c || !t) return;
    if ((stTipT += dt) < 1.1 || st.time < st.tipAt || nCur || (tCur && tCur.msg === t)) return; if (st.tips[t] !== undefined && st.time - st.tips[t] < (c === 'bad' ? 14 : 40)) return;
    st.tips[t] = st.time; st.tipAt = st.time + 4; toast(t, 3600, c === 'bad' ? 'bad' : ''); st.said[t] = 1; if (tCur) tCur.sta = true;
  }
  function staUi() {
    if (!st) return;   // (a finger still on the panel when the shift ended)
    const s = st.sim, M = s.m, load = +s.load || 0, f = clamp(load / 2.2, 0, 1), th = Math.PI + f * Math.PI, n = $('stNeedle'); n.setAttribute('x2', 46 + Math.cos(th) * 34); n.setAttribute('y2', 62 + Math.sin(th) * 34);
    const hot = M.state === 'run' && load > 1.12, rpm = Math.round((M.w || 0) * 60 / TAU); $('stMotor').classList.toggle('hot', hot); put('stAmp', Math.round(M.amps || 0) + ' A'); put('stRpm', hot ? '▲ High' : rpm + ' rpm');
    for (const r of st.rows) {
      const v = r.get(), h = r.show ? r.show(v) : String(Math.round(v)); if (r.h !== h) { r.h = h; r.v.innerHTML = h; }
      if (r.drag > 0) r.drag -= 0.1; else if (r.inp && Math.abs(+r.inp.value - v) >= r.step) r.inp.value = v;
      if (r.i === 0) { write(r.sub, Math.round(Stations.tph(s)) + ' t/h out'); if (r.bar) { const b = st.level, x = +b.get() || 0; r.bar.style.transform = `scaleX(${clamp(x / b.max, 0, 1).toFixed(3)})`; r.bar.style.background = x > b.hot ? '#ff6a50' : b.band && x < b.band[0] ? '#ffb52e' : ''; } }
      else if (r.i === 1 && st.wear) { const b = st.wear, x = clamp((+b.get() || 0) / b.max, 0, 1), worn = /wear|worn|liner/i.test(val(b.lab) + (val(b.sub) || '')) && !b.band ? 1 - x : x; write(r.sub, 'Wear parts ' + Math.round(worn * 100) + ' %'); klass(r.sub, 'lab sub' + (worn < 0.2 ? ' low' : '')); }
      else write(r.sub, '');
    }
    for (const b of st.btns) { write(b.e.querySelector('span'), String(val(b.t))); write(b.e.querySelector('small'), val(b.small) || ''); klass(b.e, 'tb ' + (val(b.cls) || '')); }
    { const b = $('stMoreB'); b.classList.toggle('now', !b.classList.contains('on') && !!$('stMore').querySelector('.tb.now')); }   // the button he needs lies under More: More blinks until it is opened
  }
  const vis1 = (id) => $(id).getClientRects().length > 0;
  function staHud() {
    if (!st) return; staUi(); staTips(0.1);
    const [t, c] = staState(st.sim.m, st.sim.clearing > 0, st.sim.fitT > 0); put('hState', t); klass($('hState'), 'chip ' + c);
    {   // More: over the scale bar, in Show all over the row of panels; the toasts over it
      const b = $('stMoreB'); if (b.getClientRects().length) {
        const w = wrap.getBoundingClientRect(), u = w.width / 720, base = $(wrap.classList.contains('prow') ? 'stG' : 'stTools'), y = Math.round(w.bottom - base.getBoundingClientRect().top + (base.id === 'stG' ? 6 : 128 * u)), h = b.getBoundingClientRect().height;
        if (b._y !== y) { b._y = y; b.style.bottom = y + 'px'; $('stMore').style.bottom = y + h + 6 + 'px'; }
        const T = y + h + 8 + ($('stMore').offsetHeight || -6) + 6; if (b._t !== T) { b._t = T; wrap.style.setProperty('--mt', T + 'px'); }   // (the messages stand over the open row, not on its buttons)
      }
    }
    viewPill(st.plant, !st.plant && (st.view === 'far' || staIsFar())); { const far = st.plant || staIsFar() || st.view === 'far'; if (far !== wrap.classList.contains('far')) { wrap.classList.toggle('far', far); } panel();
      if (far) { const g = $(vis1('bView') ? 'bView' : vis1('goal') ? 'goal' : 'hud').getBoundingClientRect(), y = Math.round(g.bottom - wrap.getBoundingClientRect().top) + 8; if (st.gt !== y) wrap.style.setProperty('--gt', (st.gt = y) + 'px'); } }   // (Show all: messages in the open sky under the order, off the machine, its belt and the panels)
    const R = coneRun, q = R && R.P[R.i]; if (q) put('hProd', st.sim.pile.left > 0.5 ? `${tt(st.sim.pile.left)} t of ${PNAME[q.key]} left` : 'Pile used up');
  }
  // ---------- its picture ----------
  // near: the machine's first view, close up like the jaw. far: its widest one
  function viewsOf(def, s) { const V = val2(def.ui.views, s), K = Object.keys(V), area = (v) => (v[2] - v[0]) * (v[3] - v[1]); return { near: V[K[0]], far: V[K.slice().sort((a, b) => area(V[b]) - area(V[a]))[0]] }; }
  const val2 = (v, s) => typeof v === 'function' ? v(s) : v, staViews = () => viewsOf(st.def, st.sim);
  function staLayout() {
    const w = wrap.getBoundingClientRect(), k = 720 / (w.width || 1), bot = (id) => { const e = $(id); return e.getClientRects().length ? (e.getBoundingClientRect().bottom - w.top) * k : 0; };
    st.top = Math.max(bot('hud'), bot('goal')) + 6; st.bot = ($('stTools').getBoundingClientRect().top - w.top) * k - 4; { const g = $('stG').getBoundingClientRect(); if (wrap.classList.contains('prow') && g.height) st.row = clamp(g.height * k + 18, 150, 420); else st.row = st.row || 230; } stFit0 = { top: st.top, bot: st.bot, row: st.row, H }; $('stG').style.setProperty('--tb', w.bottom - $('stTools').getBoundingClientRect().top + 'px');   // (a tool with a long name makes the bar taller)
  }
  // Where the panels stand (Settings, Controls; Ørjan 31.12). auto: at the jaw beside it, and in a row under it when the picture is far away, as always. At the cone and the
  // impact crusher, which fill the width, in a row under them, and over the side of the picture when he goes closer than the whole machine. side and under: always there.
  // hand: which side. In localStorage: it goes with the phone, not with the company
  const PNL = { pos: 'auto', hand: 'right' }; try { const p = localStorage.getItem('rc_panel'), h = localStorage.getItem('rc_hand'); if (['side', 'under'].includes(p)) PNL.pos = p; if (h === 'left') PNL.hand = h; } catch (e) {}
  function panel(force) {
    const c = wrap.classList, was = c.contains('prow'), left = PNL.hand === 'left';
    const row = PNL.pos === 'under' || PNL.pos === 'auto' && (st ? st.plant || st.C.Z < staFit(staViews().near).Z * (was ? 1.35 : 1.2) : c.contains('far'));   // (two limits, so that it does not go to and fro)
    if (!force && row === was && left === c.contains('pleft')) return; c.toggle('prow', row); c.toggle('pleft', left); Render.setPanel({ row, left, low: PNL.pos === 'under' }); if (st) staLayout();
  }
  function setPanel(k, v) { PNL[k] = v; try { localStorage.setItem(k === 'pos' ? 'rc_panel' : 'rc_hand', v); } catch (e) {} studioEv('panel', { k: PNL.pos, h: PNL.hand }); if (st) st.goal = null; panel(true); if (st) { staLayout(); staView('near', true); } stillT = 0; }
  const SIDE = 96;   // on the side they stand over the edge of the machine: the picture gives way by this much
  function staFit([x0, y0, x1, y1], F = st) {
    const R = PNL.pos === 'side' ? SIDE : 0, bot = F.bot - (R ? 0 : F.row || 230), h = Math.max(100, bot - F.top), Z = Math.min((716 - R) / (x1 - x0), h / (y1 - y0));
    return { Z, ox: (720 + (PNL.hand === 'left' ? R : -R)) / 2 - (x0 + x1) / 2 * Z, oy: F.top + h / 2 - (y0 + y1) / 2 * Z };
  }
  const staIsFar = () => st.C.Z < staFit(staViews().near).Z * 0.62;
  function staView(k, now) { const V = staViews(); if (!st || !V[k]) return; st.view = k; st.goal = staFit(V[k]); if (now) { st.C = { ...st.goal }; st.goal = null; } }
  // ---------- the whole plant, from any machine (Ørjan, 1.1.2027) ----------
  // The jaw has always shown the whole quarry with Show all. From another machine it is the same picture, with that machine on its bench behind the jaw, which stands still.
  // The machine goes on working meanwhile; only the picture is another. Machine.G is the jaw's while it is drawn
  const YARD_ID = ['cone', 'cone', 'cone', 'hsi', 'hsi', 'hsi', 'mill', 'rolls'], yardIdOf = (id) => id === 'cone' ? YARD_ID[Career.coneSize(save)] || 'cone' : id;
  function staPlant(on, view) {
    if (!st || !!st.plant === !!on) return; if (on && (stBusy || st.sim.lift || tool)) { if (tool) setTool(null); if (st.sim.lift || stBusy) return; }
    staTapEnd(); flick = null; pinch = null; st.plant = !!on; st.goal = null; st.view = ''; sim.yardId = on ? yardIdOf(st.id) : undefined;
    if (on) { st.C0 = { ...st.C }; panel(true); withG({ G: st.G }, () => Render.showAll(sim)); } else { Render.resetView(); panel(true); staLayout(); staView(view || 'near', true); }
    stillT = 0; hudT = 0;
  }
  const plantOpt = () => ({ jaw: { state: 'stop' }, [sim.yardId]: { state: staTrouble(st.sim) ? 'warn' : st.sim.m.state === 'run' ? 'run' : 'stop' } });
  function staPlantMove(f) { withG({ G: st.G }, f); stillT = 0; if (!withG({ G: st.G }, () => Render.isFar(sim))) staPlant(false, 'far'); }   // (pinched in: the machine itself again)
  function staFree() { st.goal = null; st.view = ''; }
  function staSize() { if (!st) return; if (st.plant) { withG({ G: st.G }, () => Render.showAll(sim)); stillT = 0; } staLayout(); if (st.view) staView(st.view, true); else staClamp(); }
  // the picture's edge is the edge of the widest view; closer in it can be moved about inside that
  function staClamp() {
    const V = staViews(), v = [0, 1, 2, 3].map(i => (i < 2 ? Math.min : Math.max)(V.near[i], V.far[i])), C = st.C, top = st.def.ui.top; if (top !== undefined && top > v[1]) { const Zf = staFit(V.far).Z; v[1] += (top - v[1]) * clamp((C.Z / Zf - 1) / 0.5, 0, 1); }   // (closer in there is nothing to see in the sky)
    const one = (o, a, b, lo, hi) => { const p = o + a * C.Z, q = o + b * C.Z; if (q - p <= hi - lo) return o + (lo + hi) / 2 - (p + q) / 2; return p > lo ? o + lo - p : q < hi ? o + hi - q : o; };
    const side = !wrap.classList.contains('prow'), l = side && PNL.hand === 'left' ? SIDE : 0, bot = st.bot - (side ? 0 : st.row || 230), near = C.Z > staFit(V.near).Z * 0.9;
    C.ox = one(C.ox, v[0], v[2], l, side && !l ? 720 - SIDE : 720); C.oy = one(C.oy, v[1], v[3] + (near ? 0.35 * (bot - st.top) / C.Z : 0), st.top, bot);   // (close up the camera can go on down, so that what comes out at the bottom can stand well clear of the panels)
  }
  function staZoom(x, y, f) {
    if (st.plant) { staPlantMove(() => Render.zoomAt(sim, x, y, f)); return; }
    const V = staViews(), C = st.C, lo = staFit(V.far).Z * 0.85, Z = clamp(C.Z * f, lo, staFit(V.near).Z * 3.5);
    // pinched out past the widest view: back to the whole yard, with this machine in the middle
    st.out = C.Z * f < lo ? (st.out || 1) * C.Z * f / lo : 1; if (st.out < 0.8) { st.out = 1; staPlant(true); return; }
    f = Z / C.Z;
    st.C = { Z, ox: x - (x - C.ox) * f, oy: y - (y - C.oy) * f }; staFree(); staClamp();
  }
  // A finger on the machine: its own tap(x, y, phase) is asked first (world px, 'down' | 'move' | 'hold' | 'up'). When 'down' returns true
  // the finger belongs to the machine until 'up' and does not move the picture; a second finger ends it and zooms. 'hold' comes with
  // every picture while the finger has been still for 0.25 s
  const staWorld = (p) => [(p.x - st.C.ox) / st.C.Z, (p.y - st.C.oy) / st.C.Z];
  function staCallTap(p, phase) { try { return st.sim.tap(...staWorld(p), phase) === true; } catch (er) { if (!st.tapErr) { st.tapErr = 1; console.error(er); } return false; } }
  function staTapEnd() { const T = st && st.tap; if (!T) return; st.tap = null; staCallTap(T.p, 'up'); }
  function staDown(e) {
    staTapEnd(); if (st.plant || touches.size !== 1 || paused || stBusy || mode !== 'shift' || typeof st.sim.tap !== 'function') return;
    const p = scr(e); if (staCallTap(p, 'down')) st.tap = { id: e.pointerId, p, at: p, t: 0 };
  }
  function staHold(dt) {
    const T = st && st.tap; if (!T) return; if (paused) { staTapEnd(); return; }
    T.t += dt; if (T.t > 0.25) staCallTap(T.p, 'hold');
  }
  function staMove(e) {   // one finger moves the picture, two zoom and move it
    const p = touches.get(e.pointerId), n = scr(e); touches.set(e.pointerId, n); if (stBusy) return;
    if (st.tap) { const T = st.tap; if (T.id !== e.pointerId) return; T.p = n; if (Math.hypot(n.x - T.at.x, n.y - T.at.y) > 14) { T.at = n; T.t = 0; } staCallTap(n, 'move'); return; }
    const o = [...touches.entries()].filter(([k]) => k !== e.pointerId).pop(), k = o ? 0.5 : 1;
    if (o) { const q = o[1]; staZoom((n.x + q.x) / 2, (n.y + q.y) / 2, clamp((Math.hypot(n.x - q.x, n.y - q.y) || 1) / (Math.hypot(p.x - q.x, p.y - q.y) || 1), 0.85, 1.18)); if (!st || stBusy) return; }
    else if (Math.hypot(n.x - p.x, n.y - p.y) < 0.5) return;
    if (st.plant) { withG({ G: st.G }, () => Render.panBy(sim, clamp(n.x - p.x, -120, 120) * k, clamp(n.y - p.y, -120, 120) * k)); stillT = 0; return; }
    st.C.ox += clamp(n.x - p.x, -120, 120) * k; st.C.oy += clamp(n.y - p.y, -120, 120) * k; staFree(); staClamp();
  }
  // a block on its way up: the view eases down until it hangs in sight under the map, and back when the hoist is empty
  function staHoist(dt) {
    const s = st.sim, L = s.hand && s.lift; if (!L) { if (st.hoisted) { st.hoisted = false; staView('near'); } return; }
    if (L.ph !== 'up' && !(L.ph === 'hang' && L.hangT < 0.8)) return; const w = wrap.getBoundingClientRect(), top = st.top + 14, d = top - (st.C.oy + s.liftBox().y0 * st.C.Z);
    if (d > 0) { st.hoisted = true; staFree(); st.C.oy += Math.min(d, 900 * dt); }
  }
  function staCam(dt) {   // eased towards the chosen view
    staHoist(dt);
    const g = st.goal, C = st.C; if (!g || st.plant) return; const k = 1 - Math.exp(-dt * 8), Z = Math.exp(Math.log(C.Z) + (Math.log(g.Z) - Math.log(C.Z)) * k), f = Math.abs(g.Z - C.Z) > 1e-5 ? (Z - C.Z) / (g.Z - C.Z) : k;
    C.Z = Z; C.ox += (g.ox - C.ox) * f; C.oy += (g.oy - C.oy) * f; if (Math.abs(Z / g.Z - 1) < 0.002 && Math.abs(C.ox - g.ox) + Math.abs(C.oy - g.oy) < 0.6) { st.C = { ...g }; st.goal = null; }
  }
  // returns the seconds of the shift this picture was: the clock follows the machine, so its tonnes and the time can never drift apart
  function staStep(dt) {
    staHold(dt); sim.skip = 1; const s = st.sim, spd = st.k * (save.speed === 2 ? 2 : 1); st.acc += dt * spd;
    // the steps are cut to fill the picture exactly (never longer than STEP), so the movement is even from picture to picture;
    // a phone that cannot keep up gets a slower machine and a slower clock, not a growing pile of steps
    const cap = Math.max(1, Math.min(Math.ceil(spd * 0.05 / STEP) + 1, Math.floor(STEPS_MS / (st.ms || 1)))), n = Math.min(cap, Math.ceil(st.acc / STEP - 1e-3)), h = Math.min(STEP, st.acc / Math.max(1, n)), t0 = performance.now();
    st.acc = 0; if (!(n > 0 && h > 1e-5)) return 0;
    const tools = s.hand && (s.pry || s.lift); for (let i = 0; i < n; i++) { if (tools) s.handStep(h); s.step(h); } if (s.hand) for (const e of s.fx) if (!e._h) { e._h = 1; liftFx(e); } st.ms = (st.ms || 1) + ((performance.now() - t0) / n - (st.ms || 1)) * 0.1;
    st.time += n * h; coneTally(n * h); primTally(n * h); return n * h;
  }
  // ---------- a day at the gyratory or the sizer (docs/PRIMARY.md) ----------
  // It eats rock from the face, so the day is the jaw's day in every way (the products by Career.classify, blasting, haul, royalty): only the tallies come from another machine.
  // The simulation counts what is tipped in and weighs what comes out: D.fedKg, D.madeKg, leftKg(), grading() (the sieves of the report), byMat
  let primRun = null;
  const primOpt = () => ({ truck: truckFor(save), truck2: !!save.up.truck2, blast: Sim.blastSpec(save), magnet: !!save.up.magnet, steel: save.day > 2, css: save.css, carry: mode === 'shift' ? carryIn : save.carryT || 0, sortMm: Career.sortMm(save), early: !!save.up.early });
  let carryIn = 0;
  function primOpen() { carryIn = save.carryT || 0; const id = Career.prim(save); primRun = { id, t: 0 }; staOpen(id); }
  function primTally(dt) {
    if (!primRun) return; const s = st.sim, D = sim.D, run = s.m.state === 'run'; D.runT = (D.runT || 0) + dt; D.dayF = Math.min(1, shiftT / DAY_LEN);
    if (run) { D.workT = (D.workT || 0) + dt; D.kWh += s.tier.kw * clamp(+s.loadS || +s.load || 0, 0.15, 1.6) * dt * TL / 3600; if (!(s.level > 0.06)) D.idleT = (D.idleT || 0) + dt; }
    if (s.jam) D.jamT = (D.jamT || 0) + dt;
  }
  function primBooks(end) {
    if (!st || !primRun) return; const s = st.sim, D = sim.D, g = s.grading(), k = s.leftKg() / 1000;
    D.prim = primRun.id; D.hist = Float64Array.from(g.t); D.tonnes = g.total; D.fedT = s.D.fedKg / 1000; D.leftT = Math.max(0, k); D.spillT = s.D.spillKg / 1000; D.trips = s.D.trips; D.crushes = s.D.crushes; D.blows = s.D.blows; D.splits = s.D.splits || 0; D.dumps = s.D.loads; D.scrap = s.D.scrap; D.steelOut = s.D.steelOut; D.claimKr = s.D.steelOut * 6000; D.armourT = s.D.armourT || 0; D.armourFaceT = D.armourT; D.partsKr = primRun.parts || 0; D.byMat = {}; for (const q in s.byMat) D.byMat[q] = s.byMat[q] / 1000;
    save.css = clamp(Math.round((s.set.css ?? s.set.gap) / 5) * 5, ...TIERS[save.tier].css); if (end) staKeep();
  }
  // ---------- the cone's day ----------
  // coneRun: { P: his piles in the order they are used [{ key, t, mm }], i: the one that is being fed }. The machine itself counts what goes in and comes out (cone.js: pile.left,
  // D.fedKg, D.madeKg, D.spillKg, grading()); here it becomes the tallies of the shift
  let coneRun = null;
  const PNAME = { f3263: '32/63', f63120: '63/120', spreng: 'over 120 mm' }, CONES3 = ['Cone 800', 'Cone 1200', 'Cone 1800'];
  const conePlan = () => Career.pilesFor(save).map(p => ({ key: p.key, t: p.t, mm: Career.PILE[p.key].mm }));
  function coneOpen() { const P = conePlan(); if (!P.length) throw new Error('no pile'); staOpen('cone', P); coneRun = { P, i: 0, fed0: P.map(() => 0) }; }
  function coneTally(dt) {
    const s = st.sim, D = sim.D, R = coneRun, run = s.m.state === 'run'; if (!R) return; D.runT = (D.runT || 0) + dt; D.dayF = Math.min(1, shiftT / DAY_LEN);
    if (run) { D.workT = (D.workT || 0) + dt; D.kWh += s.tier.kw * clamp(+s.loadS || +s.load || 0, 0.15, 1.6) * dt * TL / 3600; if (!(s.level > 0.12) && !(Career.coneSize(save) > 5 && Stations.tph(s) > 0.12 * s.tier.cap)) D.idleT = (D.idleT || 0) + dt; }   // (the mill and the rolls stand nearly empty when all is well: there the tonnes that come out count)
    if (s.pile && !(s.pile.left > 1e-6) && !R.out) {   // this pile is used up: the next one that fits, or the last load is in
      const q = R.P[R.i + 1]; if (q) { const was = R.P[R.i]; R.i++; s.pile.mm = q.mm.slice(); s.pile.left = q.t; s._empty = false; toast(`The ${PNAME[was.key]} is used up. The dumper brings ${PNAME[q.key]} now.`, 4200); }
      else { R.out = 1; toast('The last load is in: your piles are used up. Run the machine empty, then end the shift.', 5200); }
    }
    if (R.out === 1 && s.D.fedKg > 0 && (R.chk = (R.chk || 0) - dt) <= 0) { R.chk = 1; if (s.leftKg() < s.D.fedKg * 0.02 + 300) { R.out = 2; notice({ title: 'The piles are used up', text: [Career.isHsi(save) ? 'There is no more stone for the impact crusher. Run the jaw to make some.' : Career.coneSize(save) > 5 ? 'There is no more stone for this machine. Run the jaw to make some.' : 'There is no more stone for the cone. Run the jaw to make some.'], kind: 'warn', snd: 'click', ms: 25, btns: endBtns() }); } }
  }
  // what the machine has weighed so far, as the day's tallies. What is still in it goes back on the pile
  function coneBooks() {
    if (!st || !coneRun) return; if (sim.D.fed && !(st.sim.m.w > 0.1) && st.sim.m.state !== 'run') return;   // the machine stands: so do its tonnes and its value. What still trickles off the belt is counted when it runs again
    const s = st.sim, D = sim.D, g = s.grading(), all = coneRun.P.reduce((a, p) => a + p.t, 0); let eaten = clamp((s.D.fedKg - s.leftKg()) / 1000, 0, all);
    D.hist = Array.from(g.t); D.tonnes = g.total; D.spillT = s.D.spillKg / 1000; D.trips = s.D.trips; D.crushes = s.D.crushes; D.fedT = 0; D.dumps = s.D.loads || 0; D.fed = {};
    if (D.tonnes + D.spillT > all) { const k = all / (D.tonnes + D.spillT); D.hist = D.hist.map(v => v * k); D.tonnes *= k; D.spillT *= k; } eaten = Math.max(eaten, D.tonnes + D.spillT);
    for (const p of coneRun.P) { const q = Math.min(p.t, eaten); if (q > 0) { D.fed[p.key] = q; eaten -= q; } }
    const dep = Career.deposit(save), W = Object.values(dep).reduce((a, b) => a + b, 0) || 1; D.byMat = {}; for (const k in dep) D.byMat[k] = D.tonnes * dep[k] / W;
  }
  function staDraw(dt) {
    const s = st.sim, hour = 7 + 8 * shiftT / DAY_LEN; staCam(dt);
    if (st.plant) { if (!still()) withG({ G: st.G }, () => Render.frame(sim, save, weather, { dt: sdt || dt * 0.5, hour, time: simTime, back: 0, shake: 0, plant: plantOpt() })); }
    else if (!still()) Render.station(s, st.C, weather, { dt, hour, time: st.time, shake, sledge: sl && sl.tg ? sl : null, aim: sl && sl.state === 'charge' && sl.tg ? { x: sl.tg.x, y: sl.tg.y, ok: sl.ok, charge: sl.charge } : null, breaker: s.hand ? brPose(dt) : null });
    Sound.update(s.soundSim ? s.soundSim() : s, { hour, beltLoad: clamp(Stations.tph(s) / 20, 0, 15), active: !paused, station: seenOf(st.def) }, dt);
    if (s.trimFx) s.trimFx(); else if (s.fx.length > 60) s.fx.splice(0, s.fx.length - 60);
    sim.fx.length = 0;
  }

  // ---------- loop ----------
  let last = performance.now(), acc = 0, sdt = 0, actK = 0;
  // the breaker boom swings out over the mouth when it is picked, and folds up out of the way when not
  let brVis = null;
  function brPose(dt) {
    const q = act(), h = q && handy() ? q.hand.blow : null; if (!h || !q.up.breaker) return null;
    if (br) { brVis = { x: br.x, y: br.y }; return br; }
    const T = tool === 'hammer' ? { x: h.x - 130, y: h.y + 180 } : { x: h.x + 210, y: h.y - 410 };
    if (!brVis) brVis = { x: T.x, y: T.y };
    const k = 1 - Math.pow(0.002, dt); brVis.x += (T.x - brVis.x) * k; brVis.y += (T.y - brVis.y) * k;
    return { x: brVis.x, y: brVis.y, on: false };
  }
  // the next frame is asked for first, so one error cannot freeze the game for good
  let frameErr = 0;
  let lastRaf = 0;
  // the picture stands still while the shift is paused: it is drawn for half a second, then only when the view changes
  function still() {
    if (mode !== 'shift' || !paused || !sim) { stillK = ''; return false; }
    const c = st ? st.plant ? { Z: 'p' } : st.C : Render.camFor(sim), k = [c.Z, c.ox, c.oy, H, st ? st.id : ''].join(), t = performance.now();
    if (k !== stillK) { stillK = k; stillT = 0; }
    if (!stillT) stillT = t;
    return t - stillT > 500;
  }
  document.addEventListener('visibilitychange', () => { stillT = 0; });   // the phone may have thrown the picture away meanwhile
  // Even motion. The time between two pictures comes with a little jitter (15.9, 17.4, 16.6 ms …) though the screen shows them evenly, so
  // it is rounded to a whole number of the screen's own periods; what that leaves over is paid back a little at a time.
  // The physics runs in fixed steps of 1/120 s, which never fit the pictures (1-2-1-2 steps), so the renderer is told how far
  // behind the last step the picture lies (back) and draws everything where it was then.
  // A phone that cannot keep up gets fewer steps, and the plant's clock goes just as much slower: STEPS_MS is the most a picture may use.
  const STEPS_MS = 22, rafs = new Float32Array(31); let rafN = 0, period = 0, drift = 0, stepMs = 1, back = 0;
  function rhythm(raf) { if (raf > 4 && raf < 45) { rafs[rafN++] = raf; if (rafN === 31) { rafN = 0; rafs.sort(); period = rafs[15]; } } }
  function pace(ms) {
    if (!period || ms > 45) { drift = 0; return ms; }
    const n = Math.max(1, Math.round(ms / period)), even = n * period; if (Math.abs(ms - even) > period * 0.3) { drift = 0; return ms; }
    drift += ms - even; const give = drift * 0.05; drift -= give; return even + give;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    // behind an opaque office or report the scene cannot be seen: no physics, no drawing (battery)
    const ov = $('ovMain');
    if (mode !== 'shift' && mode !== 'finale' && !ov.classList.contains('hidden') && !ov.classList.contains('clear')) { Sound.rest(Math.min(0.1, (now - lastRaf) / 1000)); last = now; qualityRest(now - lastRaf); lastRaf = now; return; }
    // battery: at most 60 pictures a second in a shift (a 120 Hz screen would double the work), 30 behind the title and
    // with Battery saver on. The physics keeps its own fixed step either way.
    const raf = now - lastRaf; lastRaf = now; rhythm(raf);
    if (qHold > 0) { if (mode === 'shift' && !paused) { qualityHold(raf); if (!qFresh) return; } qHold = 0; }
    const gap = saver || (mode !== 'shift' && mode !== 'finale') ? 30 : 10;
    if (now - last < (period ? (Math.ceil(gap / period - 0.1) - 0.5) * period : gap) && now >= last) return;   // (a whole number of the screen's periods, with room for the jitter)
    const since = now - last, t0 = performance.now();
    try { frameBody(now); } catch (e) { if (frameErr++ < 3) { console.error(e); studioEv('error', { m: String(e && e.message || e).slice(0, 120), w: 'frame' }); } }
    // measured in a shift only; a paused picture that stands still is not drawn, so the frames are the phone's own
    if (mode === 'shift' && paused) { if (stillT && now - stillT > 700) qualityRest(raf); } else if (mode === 'shift') qualityTick(since, performance.now() - t0);
    if (qFresh) { qFresh = false; if (mode === 'shift') { const p = last; try { frameBody(now); } catch (e) { /* the next picture */ } last = p; } }
  }
  function frameBody(now) {
    const gone = (now - last) / 1000, dt = Math.min(0.05, pace(now - last) / 1000); last = now; if (mode === 'shift' && !paused && gone < 1) { const f = fpsNow, k = Math.exp(-gone / 20); f.want = f.want * k + gone; f.got = f.got * k + dt; }
    if (sim && !(mode === 'shift' && paused)) {
      // real time (1×) or 2×; while the plant stands waiting for a repair, time is spooled forward
      const waiting = mode === 'shift' && !st && (sim.m.state === 'broken' || (sim.m.state === 'clearing' && !sim.m.emptying) || (sim.m.state === 'trip' && sim.m.timer > 0));
      // the view is a close-up of a small machine; at true clock speed it reads like a miniature film
      // (everything looks too fast). Like miniature filming, time is slowed by √(true size / perceived size).
      const timeK = clamp(Math.sqrt(720 * sim.mmpx / 3000), 0.45, 1);
      const spd = timeK * (mode === 'shift' ? (save.speed === 2 ? 2 : 1) : 1);
      sim.skip = sim.m.cool > 0 && sim.m.state !== 'clearing' && !st && mode === 'shift' ? Math.max(1, 1 / spd) : waiting ? 14 : 1;   // (a motor that cools: 15 minutes are five seconds, so he sees what it cost. Else the clock and the repair run ahead, everything you see moves at its own pace)
      sdt = dt * spd;
      if (st) sdt = staStep(dt); else {
      acc += sdt; let n = 0;
      const maxN = Math.max(2, Math.min(Math.ceil(spd * 0.05 / STEP) + 1, Math.floor(STEPS_MS / stepMs))), t0 = performance.now();
      while (acc >= STEP && n < maxN) { sim.step(STEP); acc -= STEP; n++; simTime += STEP; }
      if (n) stepMs += ((performance.now() - t0) / n - stepMs) * 0.1;
      if (acc >= STEP) { const lost = Math.floor(acc / STEP) * STEP; acc -= lost; sdt = Math.max(0, sdt - lost); if (spd > 0) fpsNow.got -= lost / spd; }
      back = STEP - acc;
      }
      // demo: keep the hopper fed on the title and office screens
      if (sim.demo) { if (sim.feederRoom() && sim.loader.cd <= 0) { save0Feed(); } if (sim.m.state !== 'run') { if (sim.m.state === 'stop' || (sim.m.state === 'trip' && sim.m.timer <= 0)) sim.start(); } }
      if (mode === 'finale' && fin) { finaleTick(Math.min(0.25, (now - (fin.wall || now)) / 1000)); fin.wall = now; }
      if (mode === 'shift') {
        shiftT += sdt * (sim.skip || 1);
        if (!st && autoFeed && sim.m.state === 'run' && !sim.loader.busy && sim.loader.cd <= 0 && sim.feederRoom()) feed();
        // sledge timing
        if (sl) {
          sl.t += dt;
          if (sl.state === 'charge') { sl.charge = Math.min(1, sl.t / 1.0); const c = act().sledgeCheck(sl.x, sl.y); sl.tg = c.tg; sl.ok = c.ok; }
          else if (sl.state === 'swing' && sl.t >= 0.32) { const r = act().sledgeHit(sl.x, sl.charge, sl.y); buzz(18 + Math.round(sl.charge * 22)); shake = Math.max(shake, 2 + 3 * sl.charge); sl.state = 'recover'; sl.t = 0; if (r && r.tg) sl.tg = r.tg; hint('t3', 'Blows on corners and edges knock off flakes. The block only splits once the cracks have grown. Strike along the crack.'); }
          else if (sl.state === 'recover' && sl.t > 0.55) sl = null;
        }
        if (br) { br.t -= sdt; if (br.t <= 0) { br.t = 0.125; act().breakerBlow(br.x, br.y); shake = Math.max(shake, 1.5); } }
        // contextual hints
        if (sim.D.oversizeIn > 0) hint('t2', sim.up.breaker ? 'A block is bigger than the feed opening. Pick Breaker: the boom swings out. Hold your finger on the block and the hammer works on it.' : 'A block is bigger than the feed opening. Pick Sledge, hold your finger on top of the block and release to strike.');
        if (sim.m.block > 0.5) hint('t4', 'The ammeter is spiking: the jaw is getting more than it can handle. Slow the feeder (−), or the overload relay will trip.');
        for (const e of sim.fx) { if (e.t === 'dump') lastLoadT = e.mass * sim.TLm / 1000 * 1.1; if (e.t === 'dirty') toast(sim.up.scalper ? 'Dirty load: the scalper sends the soil and fines to the fill heap.' : e.share > 0.27 ? 'Dirty load: a lot of soil and gravel from the top of the bench. It lowers the quality of the product. A scalper (Shop) or stripping the overburden (Workshop) helps.' : 'This load has more soil and gravel than usual.', 3600); if (e.t === 'steelIn') hint('t5', 'Steel in the load! A broken bucket tooth. Pry it over the left edge with the pry bar, into the scrap skip on the platform, before it reaches the jaw.', 6000); if (e.t === 'metal') { toast('Metal detector: steel on the feeder. Lift it out with the chain, and the feeder starts again.', 6000, 'bad'); if (e.first) buzz([80, 60, 80]); } if (e.t === 'metalOk') toast('The steel is out. The feeder is running again.', 2600, 'good'); if (e.t === 'magnet') toast('The magnet pulled steel off the belt.', 2800, 'good'); if (e.t === 'steelOut') toast('Steel went out with the aggregate. The customer complains.', 3200, 'bad'); if (e.t === 'repaired') { cleared = true; toast('New toggle plate fitted and the steel removed. Start the crusher.', 3600, 'good'); } liftFx(e); }
        if (!st) cssTick(sdt);
        hudT -= dt; if (hudT <= 0) { updateHud(); hudT = 0.1; }
        if (save.sound && !sndWarn && shiftT > 3 && Sound.state !== 'running') { sndWarn = true; Sound.unlock(); toast('No sound? Tap the screen, and check that your phone\'s media volume is turned up.', 4200); }
        if (shiftT >= DAY_LEN && !otAsked) askOvertime();
        else if (otAsked && shiftT >= DAY_LEN * otEnd) { endShift(false, { good: true, text: otEnd < OT_MAX - 0.01 ? 'It got dark, so the crew went home.' : 'It was 19:00, so the crew went home.' }); }
        if (mode === 'shift') {   // (not when it has just ended)
        { const dk = Render.darkness(7 + 8 * shiftT / DAY_LEN, Career.month(save.day)); if (dk > 0.3) sim.D.darkT = (sim.D.darkT || 0) + sdt * (sim.skip || 1) * 8 / DAY_LEN; }
        goalT -= dt; if (goalT <= 0) { goalT = 0.5; if (!st) goalsTick(sim.D); }
        if (!st) helpT += sdt * (sim.skip || 1); if (helpT >= 0.5) { helpTick(helpT); helpT = 0; }
        noticeTick(dt); ordT -= dt; if (ordT <= 0) { ordT = 2; orderTick(); }
        }
      }
    }
    if (sim) Render.setAction({ k: 0, box: null });   // the camera never moves by itself
    if (sim && mode === 'shift' && !paused && !st) hoistView(dt);
    introStep(dt);
    if (st) staDraw(dt);
    else if (sim) {
      const hour = mode === 'shift' ? 7 + 8 * shiftT / DAY_LEN : mode === 'finale' && fin ? Math.min(19.2, 13.5 + fin.t * 0.14) : 10.5;
      const aim = sl && sl.state === 'charge' && sl.tg ? { x: sl.tg.x, y: sl.tg.y, ok: sl.ok, charge: sl.charge } : null;
      if (!still()) Render.frame(sim, mode === 'shift' || mode === 'report' ? save : (save || null), weather, { dt: sdt || dt * 0.5, hour, time: simTime - back, back, shake, sledge: sl && sl.tg ? sl : null, aim, breaker: brPose(dt) });
      const beltLoad = sim.parts.reduce((a, p) => a + (p.st === 1 ? 1 : 0), 0);
      Sound.update(sim, { hour, beltLoad, active: (mode === 'shift' && !paused) || mode === 'finale' }, dt);
      sim.fx.length = 0;
    }
    shake *= Math.pow(0.001, dt);
  }
  function save0Feed() {
    const mats = () => [MATS.marmor, MATS.gneis, MATS.skifer][(sim.rng() * 3) | 0];
    if (sim.finale) { const bl = Sim.blastSpec({ up: sim.save.up, blastPlan: 'normal' }), it = []; for (let i = 0; i < Sim.buckets(sim.save); i++) it.push(...sim.makeLoad(mats, bl)); sim.callLoader(it, false); return; }
    sim.callLoader(sim.makeLoad(mats, 0.22), false);
  }
  // the machine that is run instead of the jaw, for tests: { id, def, sim, C, go(id), step(n), view(name) } · go('jaw') goes back
  window.__rcSta = () => DEV() ? { C: st && st.C, id: st ? st.id : 'jaw', busy: stBusy, kept: Object.values(kept).map(p => ({ id: p.id, done: p.done, left: !!p.heard })), plant, fixing: fixing && { ...fixing }, trouble: st ? staTrouble(st.sim) : null, flat: st && st.view, def: st && st.def, sim: st && st.sim, C: st && st.C, jaw: sim, go: staGo, view: staView, step: (n) => { for (let i = 0; i < n && st; i++) st.sim.step(STEP); } } : undefined;
  window.__rcShop = (id) => { if (DEV()) goShop(id); };
  window.__rcSim = () => DEV() ? sim : undefined;   // for automated tests (developer mode only)
  // for automated tests (developer mode only): run the shift clock on by some hours, e.g. __rcSkip(8) → 15:00 and the overtime
  // question on the next frame. Returns the new clock hour, or undefined outside developer mode or a shift.
  window.__rcSkip = (h) => { if (!DEV() || mode !== 'shift' || !(h > 0)) return undefined; shiftT = Math.min(shiftT + h / 8 * DAY_LEN, DAY_LEN * OT_MAX); return 7 + 8 * shiftT / DAY_LEN; };
  requestAnimationFrame(frame);
  sim = demoSim();
  // ---------- studio kit: anonymous play stats, Send feedback (studio-kit/runtime/25-stats.js) ----------
  // Money (Ørjan 5.12): no forced ads. A video can double one shift's pay (shift report); full-screen ads only on
  // good shifts once the player is hooked (Studio.goodMoment in endShift); one purchase, crusher_pay2x "Double Pay",
  // doubles every shift's income for good and removes the full-screen ads. Kept outside the company save (rc_pay2x)
  // so a new or deleted company keeps it, and out of the cloud backup (purchases come back with Restore purchases).
  // The save's two backup copies (Career.load/store: .bak and .prev) stay on this phone as well.
  if (window.Studio && Studio.hooks) {
    try { if (Studio.cloud && Studio.cloud.skip) Studio.cloud.skip.push('pay2x', 'headstart', 'kit.noads', 'save_v5.bak', 'save_v5.prev'); } catch (e) {}
    // (kit 1.4.12, Ørjan 14.12) Double Pay is offered now and then on a good shift (kit rules: hooked, once a day, max 5)
    // (every other day the Head Start, for those it is meant for; both then sell, and it can be seen which does)
    Studio.hooks.offer = () => { const h = save && save.day % 2 ? hsOffer() : null; return h ? { product: h.id, title: 'Head Start', text: hsText() } : ownPay() ? null : { product: PAY_PID, title: 'Double Pay', text: 'Every shift pays twice, for good – and no more full-screen ads. Bought once.' }; };
    try { if (ownPay() && Studio.store && Studio.store.get('kit.noads', '') !== '1') Studio.store.set('kit.noads', '1'); } catch (e) {}   // e.g. lost in a cloud restore
    const own = (thanks) => { try { localStorage.setItem('rc_pay2x', '1'); Studio.store.set('kit.noads', '1'); } catch (e) {}
      if (thanks) { toast('Double Pay – thank you! Every shift now pays twice.', 4000, 'good'); Sound.ui('cash'); studioEv('buy', { id: PAY_PID }); } };
    const hsOwn = () => { try { localStorage.setItem(HS_KEY, '1'); } catch (e) {} own(false); };
    Studio.hooks.grant = (id) => { ownN++; if (id === PAY_PID) own(true); if (id === HS_PID || id === HSU_PID) { hsOwn(); studioEv('buy', { id }); hsNow = true; if (mode === 'office' && save && hsUse()) renderOffice(); else if (mode === 'shift') toast('Head Start: thank you! The machines are ready when the shift is over.', 4200, 'good', true); } };
    Studio.hooks.owned = (id) => { ownN++; if (id === PAY_PID) own(false); if (id === HS_PID || id === HSU_PID) hsOwn(); };
    // the kit's own toast stays as it is (its look, above the kit's dialogs); the game only notes that the kit said something
    Studio.hooks.toast = (text, ms) => { kitMsgN++; kitMsg = String(text || ''); if (hush && /No video/.test(kitMsg)) return; const h = Studio.hooks.toast; Studio.hooks.toast = null; try { Studio.toast(text, ms); } finally { Studio.hooks.toast = h; } };
    Studio.hooks.audioReset = () => { try { Sound.reset(); } catch (e) {} };   // iOS can leave the old AudioContext silent after a full-screen ad
    Studio.hooks.isPlaying = () => mode === 'shift' && !paused;
    Studio.hooks.canReload = () => mode !== 'shift' && mode !== 'report' && mode !== 'finale';   // a quiet live update never cuts off a paused shift or its report
    Studio.hooks.pause = () => { if (mode === 'shift') { checkpoint(); if (!paused) pauseMenu(); } };   // the app goes to the background (Capacitor 'pause') or an ad shows
    // a reply to the player's feedback may come in the middle of a shift (Ørjan 2.1.2027): everything stands still behind the card, and goes on with OK.
    // Not over the report or the finale. A shift that was paused already, or has a question open, stays as it was.
    let held = false; Studio.hooks.canShowReply = () => mode !== 'report' && mode !== 'finale' && !adOn;
    Studio.hooks.replyHold = (on) => { if (on) { held = mode === 'shift' && !paused; if (held) { checkpoint(); staHelp(false); staTapEnd(); paused = true; } } else if (held) { held = false; paused = false; } };
    Studio.hooks.back = androidBack;
    /* (12.12) gv = which live build is running (the app version alone does not tell) */
    const now = () => ({ mode, gv: GV, at: st ? st.id : save ? Career.machineToday(save) : '', ...fpsInfo(), look: Look.on ? 'new' : 'classic', gl: I18N.lang });   // look, gl: the graphics and the language in use, so one can see who plays with what
    Studio.hooks.statsInfo = () => save ? { day: save.day, money: Math.round(save.money), tier: save.tier, rep: save.rep, ...now() } : now();
  }
  title();
})();
