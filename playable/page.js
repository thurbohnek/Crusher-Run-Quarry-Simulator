/* page.js — the test page: runs one machine at a time in the game's own quarry, with the operator's controls. */
(() => {
  const X = Render.X, $ = (id) => document.getElementById(id), W = 720, wrap = $('wrap'), Q = new URLSearchParams(location.search);
  I18N.use && I18N.use('en'); Look.set('new');
  const mm = (v) => Math.round(v) + ' mm', MACH = [];
  // ---------- what the operator can do with each machine ----------
  MACH.push({ mod: Impactor, tab: 'Impact crusher', fix: 'New bars', need: 'Stop the rotor first.',
    ctl: [['feed', 'Feeder', 0, 420, 20, (v) => v ? v + ' mm/s' : 'Off'], ['tip', 'Rotor speed', 20, 45, 1, (v) => v + ' m/s'], ['gap1', 'First apron gap', 60, 200, 5, mm], ['gap', 'Last apron gap', 25, 120, 5, mm]],
    init: { gap1: 125 }, gauges: ['Motor A', 'Bar tip m/s', 'Output t/h', 'Bars left'],
    hello: 'Press Start. The bars throw the stone at the aprons until it fits the last gap.',
    fixIt(s) { Impactor.newBars(s); return 'Four new blow bars fitted.'; },
    advice(s, I) { const M = s.m;
      if (M.vib > 0.3) return ['Bar broken: the rotor shakes. Stop and fit new bars.', 'bad']; if (I.wear > 0.95) return ['The bars are worn out. Stop and fit new bars.', 'bad'];
      if (M.state !== 'run' || M.starting) return null; if (M.tipV < s.set.tip * 0.88) return ['Overfed: the rotor is losing speed. Feed less.', 'bad'];
      if (M.amps > I.ampsMax * 1.05) return ['Motor overloaded. Feed less, or slow the rotor.', 'bad']; if (s.set.tip >= 41 && s.winKg > 60) return ['High speed: fine stone, but more dust and bar wear.', ''];
      if (s.set.tip <= 24 && s.winKg > 60) return ['Low speed: coarse stone. The bars last longer.', '']; if (s.set.mat === 'granitt' && I.wear > 0.25) return ['Granite eats the bars. Limestone hardly wears them.', '']; return null; } });
  if (typeof Rolls !== 'undefined') MACH.push(Rolls.page(mm));

  let cur = 0, sim = null, A = null, sims = [], slow = false, snd = true, far = false, lay = {}, FREE = [90, 1000], user = null, shake = 0, ratio = Math.min(2, window.devicePixelRatio || 1);
  const save = Career.newGame('Rockside'); save.seed = 9; save.day = 160; save.tier = 1; save.up = { loader: 1 }; save.strip = true;
  const weather = { kind: 'sun', wet: 0, wind: 0.3 }, HOUR = 9.2;
  function use(i, keep) {
    cur = i; const D = MACH[i]; if (!sims[i] || !keep) { const old = sims[i]; sims[i] = new MachineSim(Object.assign({}, save, { up: { loader: 1 } }), { seed: +Q.get('seed') || 7, machine: D.mod, set: Object.assign({}, D.mod.defaults, D.init, old && old.set) }); sims[i].haul = 0.8; sims[i].on((t, e) => told(D, sims[i], t, e)); }
    sim = sims[i]; D.mod.layout(Machine.G); { const F = Machine.G.FEED, L = sim.tier.feeder / sim.mmpx; F.x1 = Math.round(F.x0 + L); F.y1 = Math.round(F.y0 - Math.tan(4 * Math.PI / 180) * L); }
    for (const k of ['back', 'front']) { X.drop(lay[k]); lay[k] = null; } A = D.mod.art(X); X.fresh(); user = null; far = false; ui(); say(D.hello, '', 6);
  }
  // ---------- controls ----------
  function seg(el, names, on, pick) { el.innerHTML = ''; names.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.className = i === on ? 'on' : ''; b.setAttribute('aria-pressed', i === on); b.onclick = () => { Sound.ui('click'); pick(i); }; el.appendChild(b); }); }
  const G = [];
  function ui() {
    const D = MACH[cur], S = sim.set, RK = D.rocks || [['kalk', 'Limestone'], ['granitt', 'Granite']];
    seg($('mach'), MACH.map(m => m.tab), cur, (i) => { if (i !== cur) { use(i, true); } });
    seg($('rock'), RK.map(r => r[1]), RK.findIndex(r => r[0] === (S.dirt ? 'dirt' : S.mat)), (i) => { const k = RK[i][0]; S.dirt = k === 'dirt'; sim.forceSoil = S.dirt ? 0.34 : 0; S.mat = k === 'dirt' ? 'kalk' : k; ui(); say(D.rockSay && D.rockSay[k] || `The next loads are ${RK[i][1].toLowerCase()}.`, '', 3); });
    const ct = $('ct'); ct.innerHTML = '';
    for (const [k, lab, lo, hi, step, f] of D.ctl) {
      const el = document.createElement('div'); el.className = 'st'; el.innerHTML = `<button aria-label="${lab}: less">−</button><div><b></b><span>${lab}</span><i></i></div><button aria-label="${lab}: more">+</button>`; ct.appendChild(el);
      const show = () => { el.querySelector('b').textContent = f(S[k]); el.querySelector('i').style.width = (S[k] - lo) / (hi - lo) * 100 + '%'; }, set = (v) => { S[k] = clamp(Math.round(v / step) * step, lo, hi); show(); };
      [...el.querySelectorAll('button')].forEach((b, j) => { let t = 0; const go = () => set(S[k] + (j ? step : -step)), end = () => { clearInterval(t); t = 0; };
        b.onpointerdown = (e) => { e.preventDefault(); go(); Sound.ui('click'); clearInterval(t); let n = 0; t = setInterval(() => { if (++n > 3) go(); }, 90); try { b.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } }; b.onpointerup = b.onpointercancel = end; b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
      const mid = el.querySelector('div'); mid.onpointerdown = (e) => { mid.setPointerCapture(e.pointerId); mid._d = [e.clientX, S[k]]; }; mid.onpointermove = (e) => { if (mid._d) set(mid._d[1] + (e.clientX - mid._d[0]) / 110 * (hi - lo)); }; mid.onpointerup = mid.onpointercancel = () => { mid._d = null; }; show();
    }
    const gs = $('gs'); gs.innerHTML = ''; G.length = 0;
    D.gauges.forEach((n) => { const d = document.createElement('div'); d.className = 'g'; d.innerHTML = `<svg viewBox="0 0 60 32" preserveAspectRatio="xMidYMax meet"><path d="M6 30A24 24 0 0 1 54 30" fill="none" stroke="#3a3e44" stroke-width="6"/><path class="a" d="M6 30A24 24 0 0 1 54 30" fill="none" stroke="#8fc46a" stroke-width="6" pathLength="100" stroke-dasharray="0 200"/><path class="n" d="M30 30L30 10" stroke="#f1ece2" stroke-width="2.5" stroke-linecap="round"/></svg><b></b><span>${n}</span>`; gs.appendChild(d); G.push({ d, a: d.querySelector('.a'), n: d.querySelector('.n'), b: d.querySelector('b'), v: 0, t: '' }); });
    const c = document.createElement('div'); c.className = 'g'; c.innerHTML = '<canvas id="curve"></canvas><span id="cap">Stone size</span>'; gs.appendChild(c);
    $('fix').textContent = D.fix; layout();
  }
  function gauge(i, u, txt, col) { const g = G[i]; if (!g) return; g.v += (clamp(u, 0, 1.02) - g.v) * 0.35; const p = (g.v * 100).toFixed(0); if (g.p !== p) { g.p = p; g.a.setAttribute('stroke-dasharray', `${p} 200`); g.n.setAttribute('transform', `rotate(${(g.v * 180 - 90).toFixed(0)} 30 30)`); } if (g.t !== txt) g.b.textContent = g.t = txt; if (g.c !== col) { g.c = col; g.a.setAttribute('stroke', col); g.d.classList.toggle('hot', col === '#e1412a'); } }
  const OK = '#8fc46a', WA = '#ffd000', BAD = '#e1412a';
  function meters() {
    const D = MACH[cur], I = D.mod.info(sim), M = sim.m, a = I.amps / I.ampsMax;
    gauge(0, a / 1.7, String(Math.round(I.amps)), a > 1.15 ? BAD : a > 0.9 ? WA : OK); gauge(1, I.speed / (I.speedMax || 45), I.speed < 10 ? I.speed.toFixed(1) : I.speed.toFixed(0), M.state === 'run' && !M.starting && M.w < 0.85 * M.w0 ? BAD : OK);
    gauge(2, sim.tph / (sim.tier.cap * 1.3), String(Math.round(sim.tph)), OK); const w = clamp(1 - I.wear, 0, 1); gauge(3, w, Math.round(w * 100) + '%', w < 0.1 ? BAD : w < 0.35 ? WA : OK);
    const chip = $('chip'), t = M.state === 'trip' ? ['Tripped', 'bad'] : M.state === 'stop' ? [M.w > 0.5 ? 'Stopping' : 'Stopped', ''] : M.starting ? ['Starting', 'warn'] : ['Running', 'run']; if (chip.textContent !== t[0]) { chip.textContent = t[0]; chip.className = t[1]; }
    const go = $('go'), run = M.state === 'run'; if (go._r !== run) { go._r = run; go.textContent = run ? 'Stop' : 'Start'; go.className = run ? 'stop' : ''; }
    curve(); const ad = D.advice(sim, I); if (ad) { if (saidT <= 0 || said !== ad[0] && !hold) say(ad[0], ad[1], 1.2, true); }
  }
  const BINS = ['4', '8', '16', '32', '63', '90', '120', '180', '250'];
  function curve() {
    const c = $('curve'); if (!c) return; const w = c.clientWidth, h = c.clientHeight, k = 2; if (c.width !== w * k) { c.width = w * k; c.height = h * k; } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    const n = BINS.length, bw = w / n, hh = h - 12; let mx = 0.3; for (let i = 0; i < n; i++) mx = Math.max(mx, sim.win[i] / Math.max(1, sim.winKg)); g.textAlign = 'center'; g.font = '600 11px "Barlow Condensed",sans-serif';
    for (let i = 0; i < n; i++) { const v = sim.winKg > 1 ? sim.win[i] / sim.winKg : 0, y = v / mx * (hh - 1); g.fillStyle = '#2b2e33'; g.fillRect(i * bw + 1, 0, bw - 2, hh); g.fillStyle = i < 2 ? '#c9b48a' : '#ffd000'; g.fillRect(i * bw + 1, hh - y, bw - 2, y); g.fillStyle = '#b0a99b'; if (w > 125 || i % 2 === 0) g.fillText(BINS[i], (i + 0.5) * bw, h - 2); }
    const t = sim.winKg > 5 ? `Largest about ${Math.round(sim.sizeAt(0.97) / 5) * 5} mm` : 'Stone size, mm'; if ($('cap').textContent !== t) $('cap').textContent = t;
  }
  let said = '', saidT = 0, hold = false;
  function say(t, kind, sec, soft) { const p = $('say').firstElementChild; if (said !== t) p.textContent = said = t; p.className = 'on ' + (kind || ''); saidT = sec || 3; hold = !soft; }
  function told(D, s, t, e) {
    if (s !== sim) return;
    if (t === 'trip') say(e.why === 'vibration' ? 'Vibration switch tripped. Fit new bars before you start again.' : e.why === 'stall' ? 'The machine stalled. Press Start to try again, with less feed.' : 'Motor overload tripped. Let it cool, then start again.', 'bad', 6);
    else if (t === 'barBroken') { say('CRACK! The steel broke a blow bar.', 'bad', 5); shake = 14; } else if (t === 'steelHit') { say('Steel in the rotor! The aprons swing back to let it out.', 'bad', 3); shake = Math.max(shake, 8); } else if (t === 'steelPass') { say('Steel in the rolls! The roll springs back and lets it through.', 'bad', 3); shake = Math.max(shake, 5); } else if (e && e.say) say(e.say, e.kind, e.sec || 3);
  }
  $('go').onclick = () => { Sound.init(); const M = sim.m; if (M.state === 'run') { sim.stop(); say('Stopping.', '', 2); } else if (sim.start()) say('Starting. The feeder waits until the speed is up.', 'ok', 3); else say(M.why || 'Wait a moment before you start it again.', 'bad', 3); };
  $('steel').onclick = () => { Sound.init(); sim.dropSteel(); say('A bucket tooth lies on the feeder lip…', '', 2); };
  $('slow').onclick = () => { slow = !slow; $('slow').className = slow ? 'on' : ''; $('slow').setAttribute('aria-pressed', slow); };
  $('fix').onclick = () => { const D = MACH[cur], M = sim.m; if (D.fixNow) { say(D.fixIt(sim), 'ok', 3); return; } if (M.state === 'run' || M.w > 0.5) { say(D.need, 'bad', 3); Sound.ui('deny'); return; } say(D.fixIt(sim), 'ok', 3); sim.emit('repaired'); };
  $('snd').onclick = () => { snd = !snd; Sound.init(); Sound.setOn(snd); $('snd').classList.toggle('off', !snd); $('wav').style.display = snd ? '' : 'none'; };
  $('all').onclick = () => { far = !far; user = null; $('all').textContent = far ? 'Close up' : 'Show all'; };
  // ---------- camera ----------
  function layout() { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w) return; const u = W / w; Render.resize(w, h, ratio); FREE = [$('top').offsetHeight * u, (h - $('bot').offsetHeight) * u]; $('say').style.bottom = $('bot').offsetHeight + 8 + 'px'; $('all').style.top = $('top').offsetHeight + 8 + 'px'; }
  const C = { Z: 0, ox: 0, oy: 0 };
  function target() {
    let b = A.view; if (far) { const st = sim.stacker(), F = Machine.G.FEED, t = sim.trGeom(); b = { x0: st.head.x - 600, x1: Math.max(F.x1, t.hinge.x + t.Lb) + 400, y0: Math.min(st.head.y, t.rampY - 3200 / sim.mmpx) - 100, y1: 1330 }; }
    const h = FREE[1] - FREE[0], Z = Math.min(W / (b.x1 - b.x0), h / (b.y1 - b.y0)), o = { Z, ox: W / 2 - (b.x0 + b.x1) / 2 * Z, oy: FREE[0] + h / 2 - (b.y0 + b.y1) / 2 * Z };
    if (user) { o.Z = user.Z; o.ox = user.ox; o.oy = user.oy; } return o;
  }
  function camera(dt) { const t = target(); if (!C.Z || user) Object.assign(C, t); else { const k = 1 - Math.exp(-dt * 9), d = Math.abs(t.Z / C.Z - 1) + Math.abs(t.ox - C.ox) / 700 + Math.abs(t.oy - C.oy) / 700; if (d < 0.0015) Object.assign(C, t); else { C.Z += (t.Z - C.Z) * k; C.ox += (t.ox - C.ox) * k; C.oy += (t.oy - C.oy) * k; } } C.cx = (360 - C.ox) / C.Z; C.cy = (X.H / 2 - C.oy) / C.Z; C.Z0 = 0.75; return C; }
  { const P = new Map(), cv = $('cv'), at = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.width * W }; }; let tap = 0;
    const zoom = (x, y, f) => { if (!user) user = { Z: C.Z, ox: C.ox, oy: C.oy }; const Z = clamp(user.Z * f, 0.06, 3); f = Z / user.Z; user.ox = x - (x - user.ox) * f; user.oy = y - (y - user.oy) * f; user.Z = Z; };
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); const n = performance.now(); if (P.size === 1 && n - tap < 300) user = null; tap = n; };
    cv.onpointermove = (e) => { if (!P.has(e.pointerId)) return; const p = P.get(e.pointerId), q = at(e), o = [...P.entries()].find(([k]) => k !== e.pointerId); if (!o) { if (user || Math.hypot(q.x - p.x, q.y - p.y) > 5) { if (!user) user = { Z: C.Z, ox: C.ox, oy: C.oy }; user.ox += q.x - p.x; user.oy += q.y - p.y; P.set(e.pointerId, q); } return; } const c = o[1]; user = user || { Z: C.Z, ox: C.ox, oy: C.oy }; const m = { x: (q.x + c.x) / 2, y: (q.y + c.y) / 2 }; user.ox += (q.x - p.x) / 2; user.oy += (q.y - p.y) / 2; zoom(m.x, m.y, Math.hypot(q.x - c.x, q.y - c.y) / Math.max(20, Math.hypot(p.x - c.x, p.y - c.y))); P.set(e.pointerId, q); };
    cv.onpointerup = cv.onpointercancel = (e) => P.delete(e.pointerId); cv.onwheel = (e) => { e.preventDefault(); const p = at(e); zoom(p.x, p.y, Math.exp(-e.deltaY * 0.0012)); }; }
  // ---------- one picture ----------
  let zq = 0, zT = 0;
  function ensure() {
    const q = clamp(Math.ceil(C.Z * 4) / 4, 0.5, 1.5); if (q !== zq && (zT > 0.35 || !zq)) { zq = q; zT = 0; X.QK = X.RS * q; } const L = X.layers, key = X.RS + '|' + X.H;
    if (L.pgKey !== key) { L.pgKey = key; for (const k of ['bgA', 'bgB', 'range']) X.drop(L[k]); L.bgA = X.buildBg(save, weather, HOUR, X.RS / 2); L.bgB = L.bgA; L.range = X.buildRange(save, weather, X.lightAt(10, weather), X.RS * 0.6); if (!L.face) { L.face = X.buildFace(save, weather); L.gravel = X.buildGravel(weather); L.ext = X.off(2, 2); } X.fresh(); }
    const k = Math.min(X.QK, Math.sqrt(4.2e6 / (A.BX.w * A.BX.h))); if (!lay.back || lay.k !== k) { X.drop(lay.back); X.drop(lay.front); lay.k = k; lay.back = A.back(sim, k); lay.front = A.front(sim, k); }
  }
  function frame(dt) {
    zT += dt; const c = camera(dt); X.view.hour = HOUR; X.view.month = 6; X.view.camZ = c.Z; ensure(); X.tick(6); const g = X.ctx, RS = X.RS, L = X.lightAt(HOUR, weather);
    X.consumeFx(sim, L); X.sweepSprites(sim, dt); { const m = 24 / c.Z, s = X.seen; s.x0 = -c.ox / c.Z - m; s.x1 = (W - c.ox) / c.Z + m; s.y0 = -c.oy / c.Z - m; s.y1 = (X.H - c.oy) / c.Z + m; }
    shake = Math.max(0, shake * Math.exp(-dt * 6) - 0.02); const sh = shake + (sim.m.vib || 0) * 5 + Math.min(1, (sim.m.w / (sim.m.wR || 1e9))) * 0.25, sx = (Math.random() - 0.5) * sh * RS, sy = (Math.random() - 0.5) * sh * RS;
    const WT = () => g.setTransform(RS * c.Z, 0, 0, RS * c.Z, c.ox * RS + sx, c.oy * RS + sy), B = A.BX;
    X.drawSceneCached(sim, weather, c, 0, 0, L, dt); WT(); X.drawStacker(sim, L); g.drawImage(lay.back, B.x, B.y, B.w, B.h);
    X.drawFeeder(sim, sim.time, false); X.drawBelt(sim, sim.time); A.behind(g, sim, X.QK, slow ? dt / 8 : dt); X.drawRockShadows(sim, L); for (const b of sim.rocks) X.drawRock(b, L, weather); X.drawParts(sim, L);
    A.before(g, sim, X.QK, dt); g.drawImage(lay.front, B.x, B.y, B.w, B.h); X.drawFeeder(sim, sim.time, true); X.drawFxBack(L); X.drawTruck(sim, weather); X.drawFxFront(L, slow ? dt / 8 : dt);
    g.setTransform(1, 0, 0, 1, 0, 0); const cv = X.cv, vk = cv.width + 'x' + cv.height; if (lay.vk !== vk) { lay.vk = vk; X.drop(lay.vig); const v = lay.vig = X.off(cv.width, cv.height), q = v.getContext('2d'); q.fillStyle = X.rgb(L.col, 0.05); q.fillRect(0, 0, v.width, v.height); const r = q.createRadialGradient(v.width / 2, v.height * 0.45, v.height * 0.3, v.width / 2, v.height * 0.5, v.height * 0.78); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(10,12,24,.32)'); q.fillStyle = r; q.fillRect(0, 0, v.width, v.height); }
    g.drawImage(lay.vig, 0, 0); scale(g, c, RS);
  }
  function scale(g, c, RS) { const per = 1000 / sim.mmpx * c.Z; let m = 0.2; for (const v of [0.2, 0.5, 1, 2, 5, 10, 20]) { m = v; if (v * per >= 80) break; } const len = m * per, x = 22, y = FREE[0] + 56; g.setTransform(RS, 0, 0, RS, 0, 0); g.fillStyle = 'rgba(14,15,17,.6)'; g.fillRect(x - 8, y - 36, len + 16, 50); g.fillStyle = '#f1ece2'; g.fillRect(x, y, len, 4); g.fillRect(x, y - 6, 2, 14); g.fillRect(x + len - 2, y - 6, 2, 14); g.font = '700 24px "Barlow Condensed",sans-serif'; g.textAlign = 'left'; g.fillText(m < 1 ? m * 100 + ' cm' : m + ' m', x, y - 9); }
  // ---------- the machine's own sound, on top of the game's (motor, feeder, belt, stone on steel) ----------
  let V = null;
  function hum(dt) {
    const ac = Sound.ctx, out = Sound.out; if (!ac || !out || !Sound.ready) return; if (V && V.ac !== ac) V = null;
    if (!V) { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9; const g = ac.createGain(); g.gain.value = 0; const m = ac.createGain(); m.gain.value = 0.7; const lfo = ac.createOscillator(), lg = ac.createGain(); lg.gain.value = 0.3; lfo.connect(lg).connect(m.gain); lfo.start(); n.connect(f).connect(m).connect(g).connect(out); n.start(); const o = ac.createOscillator(); o.type = 'triangle'; const og = ac.createGain(); og.gain.value = 0; o.connect(og).connect(out); o.start(); V = { ac, f, g, lfo, o, og }; }
    const S = MACH[cur].mod.sound ? MACH[cur].mod.sound(sim) : { g: 0, f: 200, l: 1, o: 40, og: 0 }, t = ac.currentTime, on = snd && !document.hidden ? 1 : 0; V.g.gain.setTargetAtTime(S.g * on, t, 0.08); V.f.frequency.setTargetAtTime(S.f, t, 0.08); V.lfo.frequency.setTargetAtTime(S.l, t, 0.08); V.o.frequency.setTargetAtTime(S.o, t, 0.08); V.og.gain.setTargetAtTime(S.og * on, t, 0.08); void dt;
  }
  // ---------- the loop ----------
  let last = 0, acc = 0, mt = 0, fr = 0, slowN = 0; const ST = window.PG = { step: 0, draw: 0, n: 0, frames: 0, get sim() { return sim; }, get cam() { return C; }, use, frame, run(sec, dt = 1 / 120) { for (let i = 0; i < sec / dt; i++) { sim.step(dt); if (i % 4 === 0) X.consumeFx(sim, X.lightAt(HOUR, weather)); } meters(); }, pause: false, set user(v) { user = v; }, setFar(v) { far = v; }, X, meters, say };
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (ST.pause || document.hidden) return; const t0 = performance.now(); let n = 0;
    if (slow) { acc += dt / 8; while (acc >= 1 / 480 && n < 4) { sim.step(1 / 480); acc -= 1 / 480; n++; } } else { acc += dt; while (acc >= 1 / 120 && n < 5) { sim.step(1 / 120); acc -= 1 / 120; n++; } } if (acc > 0.05) acc = 0;
    const t1 = performance.now(); Sound.update(sim, { active: true, hour: HOUR, beltLoad: Math.min(8, sim.tph / 40) }, dt); hum(dt); frame(dt); const t2 = performance.now(); ST.step += t1 - t0; ST.draw += t2 - t1; ST.n += n; ST.frames++;
    if ((mt += dt) > 0.12) { mt = 0; meters(); } if ((saidT -= dt) <= 0 && said) { $('say').firstElementChild.className = ''; said = ''; }
    // a phone that cannot keep up gets a coarser picture
    fr += (dt - fr) * 0.03; if (fr > 0.03 && ratio > 1 && !Q.has('fix') && ++slowN > 120) { slowN = 0; fr = 0.016; ratio = Math.max(1, ratio - 0.35); layout(); } 
  }
  addEventListener('resize', () => { layout(); C.Z = 0; }); document.addEventListener('contextmenu', (e) => e.preventDefault());
  Render.init($('cv')); Sound.setOn(true); const go = () => { use(Math.min(MACH.length - 1, +Q.get('m') || 0)); requestAnimationFrame(tick); }; (document.fonts && document.fonts.ready ? Promise.race([document.fonts.load('700 20px "Barlow Condensed"'), new Promise(r => setTimeout(r, 800))]) : Promise.resolve()).then(go, go);
})();
