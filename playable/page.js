/* The test page: one stage at a time, the operator's panel and the camera. Text in English like the game. */
(() => {
  const $ = (id) => document.getElementById(id), wrap = $('wrap'), cv = $('cv'), q = new URLSearchParams(location.search);
  Look.set('new'); Render.init(cv);
  const weather = { kind: 'sun', wet: 0, wind: 0.3 };
  let stage = null, sim = null, S = {}, dprv = 1, cssW = 390, cssH = 844, C = { Z: 0.5, ox: 0, oy: 0 }, goal = null, view = '', time = 0, shake = 0, msgT = 0;

  // ---------- stages ----------
  const STAGES = {
    cone: {
      name: 'Cone crusher', make: () => new ConeSim({ size: S.size ?? 1, seed: S.seed, mat: S.mat, css: S.css }), main: (s) => s,
      views: { Whole: [-790, -760, 850, 1160], Chamber: [-600, -420, 600, 500], Side: [90, -170, 640, 460] },
      rows: (s) => [feedRow(s), cssRow(s, 'Setting'), rpmRow(s)],
      btns: (s) => [startBtn(s), clearBtn(s), { t: 'Steel', small: 'in the feed', on: () => { s.steel(); say('A digger tooth is on the feed belt.', 'warn'); } }, { t: () => ({ gneis: 'Gneiss', gabbro: 'Gabbro', marmor: 'Marble' })[s.mat.key], small: 'stone', on: () => { const k = ['gneis', 'gabbro', 'marmor']; S.mat = k[(k.indexOf(s.mat.key) + 1) % 3]; s.mat = MATS[S.mat]; const n = MATS[S.mat].name; say(n + (S.mat === 'gabbro' ? ': hard stone. It takes more power and lifts the bowl sooner.' : S.mat === 'marmor' ? ': soft stone, easy to crush.' : ': the usual hard rock.')); } },
        { t: () => s.tier.id ? 'Big' : 'Small', small: () => s.tier.name, on: () => { S.size = s.tier.id ? 0 : 1; S.css = undefined; open('cone'); } }],
      tip: coneTip
    }
  };
  if (typeof TowerSim !== 'undefined') STAGES.tower = towerStage();

  function towerStage() {
    return {
      name: 'Two-stage tower', make: () => new TowerSim({ seed: S.seed, ret: S.ret }), main: (t) => t.cone,
      views: { Whole: [-2170, -4060, 1070, 1180], Jaw: [-1800, -3990, -280, -1630], Bin: [-1390, -1800, 200, -470], Cone: [-720, -900, 700, 560] },
      rows: (t) => [{ id: 'jaw', lab: 'Jaw feed', min: 0, max: 400, step: 10, get: () => t.jsave.feedMm, set: (v) => { t.jsave.feedMm = v; }, show: (v) => `${fmtN(v)}<small> mm/s</small>` },
        { id: 'feed', lab: 'Bin feeder', min: 0, max: 160, step: 5, get: () => t.set.auto ? (t.feedNow || 0) : t.set.feed, set: (v) => { t.set.auto = false; t.set.feed = v; }, show: (v) => `${fmtN(v)}<small> t/h</small>`, auto: { get: () => t.set.auto, tog: () => { t.set.auto = !t.set.auto; if (!t.set.auto) t.set.feed = Math.round((t.feedNow || 0) / 5) * 5; say(t.set.auto ? 'Auto: the feeder keeps the cone full, as long as the bin has stone.' : 'Manual: you feed the cone from the bin.'); } } },
        cssRow(t.cone, 'Cone setting')],
      btns: (t) => [{ ...startBtn(t.cone), small: () => t.cone.m.state === 'trip' ? 'clear first' : 'plant', on: () => { const s = t.cone; if (s.m.state === 'run') t.stop(); else if (s.m.state === 'trip') say('The cone has tripped on a full chamber. Press Clear first.', 'bad'); else if (s.clearing > 0) say('Wait until the bowl is down again.', 'warn'); else t.start(); } }, clearBtn(t.cone),
        { t: 'Steel', small: 'in the feed', on: () => { t.steel(); say('A digger tooth is in the feed. It has to get through both crushers.', 'warn'); } },
        { t: 'Return', small: () => t.set.ret ? 'belt on' : 'belt off', cls: () => t.set.ret ? 'green' : '', on: () => { t.setRet(!t.set.ret); S.ret = t.set.ret; say(t.set.ret ? `Return belt on: stones over ${TW.MESH} mm go around again.` : 'Return belt off: everything goes to the pile.'); } },
        { t: () => `Jaw ${t.jsave.css}`, small: 'mm setting', on: () => { const o = [65, 80, 95, 110], c = o[(o.indexOf(t.jsave.css) + 1) % 4]; t.jsave.css = c; Machine.setCSS(t.jaw, c); say(`Jaw setting ${c} mm. ${c < 80 ? 'Smaller stones to the cone, less through the jaw.' : c > 95 ? 'Coarser stones: more work for the cone.' : ''}`); } }],
      tip: (t) => {
        const c = t.cone, j = t.jaw, a = coneTip(c); if (a[1] === 'bad' || c.m.state !== 'run' || c.clearing > 0) return a;
        if (j.m.state === 'trip') return ['The jaw has tripped. It is emptied and starts again.', 'bad'];
        if (j.m.state === 'relief') return ['The jaw opens to let the steel through.', 'warn'];
        if (t.bal.spill > (t._sp || 0)) { t._sp = t.bal.spill; return ['The bin runs over! Stone is lost over the edge.', 'bad']; }
        if (t.jawLoad > 1.02) return ['The jaw is working at its limit. Feed it less or open its setting.', 'warn'];
        if (t.holdJaw) return ['Bin full: the jaw feed has stopped and waits.', 'warn'];
        // the same limits as the green on the gauges, and praise only when both needles are in it
        const [b0, b1] = TowerSim.GREEN.bin, [c0, c1] = TowerSim.GREEN.cone;
        if (t.bin > b1) return ['The bin is filling up. Feed the jaw less, or open the cone.', 'warn'];
        if (t.bin < 0.06) return ['The bin is empty and the cone starves. Feed the jaw more.', 'warn'];
        if (t.bin < b0) return ['The bin is getting low. Feed the jaw more.', 'warn'];
        if (c.level > c1) return ['The cone is over the green. Feed it less from the bin.', 'warn'];
        if (c.level < c0) return t.set.auto ? ['Filling the cone.', ''] : ['The cone is below the green. Feed it more from the bin.', 'warn'];
        if (a[1] === 'warn') return a; return ['Bin and cone are both in the green. Well run.', ''];
      },
      gauges: (t) => [bar2('Jaw', 'motor', () => t.jawLoad || 0, 1.5, null, 1.02), bar2('Cone', 'motor', () => t.cone.load, 1.5, null, 1.02), bar2('Bin', '', () => t.bin, 1.1, TowerSim.GREEN.bin, 1), bar2('Cone', 'level', () => t.cone.level, 1.2, TowerSim.GREEN.cone, 1.1)]
    };
  }
  const bar2 = (lab, sub, get, max, band, hot) => ({ lab, sub, get, max, band, hot, s: get() || 0 });

  const fmtN = (v) => Math.round(v).toString();
  function feedRow(s) { return { id: 'feed', lab: 'Feed', min: 0, max: Math.round(s.tier.tph[1] * 1.1 / 10) * 10, step: 5, get: () => s.set.auto ? (s.feedNow || 0) : s.set.tph, set: (v) => { s.set.auto = false; s.set.tph = v; }, show: (v) => `${fmtN(v)}<small> t/h</small>`, auto: { get: () => s.set.auto, tog: () => { s.set.auto = !s.set.auto; if (!s.set.auto) s.set.tph = Math.round((s.feedNow || 0) / 5) * 5; say(s.set.auto ? 'Auto: the feeder follows the level in the hopper.' : 'Manual feed: keep the level in the green.'); } } }; }
  function cssRow(s, lab) { return { id: 'css', lab, min: s.tier.css[0], max: s.tier.css[1], step: 1, get: () => s.set.css, set: (v) => s.setCss(v), show: (v) => `${fmtN(v)}<small> mm</small>` }; }
  function rpmRow(s) { return { id: 'rpm', lab: 'Speed', min: Math.round(s.tier.rpm * 0.7 / 10) * 10, max: Math.round(s.tier.rpm * 1.25 / 10) * 10, step: 10, get: () => s.set.rpm, set: (v) => s.setRpm(v), show: (v) => `${fmtN(v)}<small> rpm</small>` }; }
  function startBtn(s) { return { t: () => s.m.state === 'run' ? 'Stop' : 'Start', small: () => s.m.state === 'trip' ? 'clear first' : 'crusher', cls: () => s.m.state === 'run' ? 'red' : s.m.state === 'stop' && s.clearing <= 0 ? 'green' : '', on: () => { if (s.m.state === 'run') { s.stop(); } else if (s.m.state === 'trip') say('The motor has tripped on a full chamber. Press Clear first.', 'bad'); else if (s.clearing > 0) say('Wait until the bowl is down again.', 'warn'); else s.start(); } }; }
  function clearBtn(s) { return { t: 'Clear', small: 'lift the bowl', cls: () => s.m.state === 'trip' ? 'call' : '', on: () => { if (s.clear()) say('The cylinders lift the bowl. The chamber empties onto the belt.', 'warn'); } }; }
  // what the machine tells the operator right now
  function coneTip(s) {
    const M = s.m;
    if (M.state === 'trip') return ['Motor tripped: ' + (M.why === 'heat' ? 'too much load for too long.' : 'the head stalled in a packed chamber.') + ' Press Clear, then Start.', 'bad'];
    if (s.clearing > 0) return ['Clearing. Coarse stone falls straight through.', 'warn'];
    if (M.state === 'stop') return ['Standing still. Press Start.', 'warn'];
    if (s.tramp) return ['Steel! The hydraulics let go so it can pass.', 'bad'];
    if (M.w < 0.9 * M.w0 && M.runup > 0) return ['Running up to speed.', ''];
    if (M.w < 0.72 * M.w0) return ['The head is losing speed. Stop the feed or open the setting.', 'bad'];
    if (s.bounceRate > 2) return ['The bowl is jumping (ring bounce). Open the setting or feed less.', 'bad'];
    if (s.load > 1.02) return ['The motor is overloaded. Open the setting or feed less.', 'warn'];
    if (s.holdFeed) return ['Hopper full. The feed waits.', 'warn'];
    if (s.time > 8 && s.level < 0.55) return ['Chamber below the green: stones break one by one, coarse and flat. Feed more.', 'warn'];
    if (s.level > 0.98) return ['Hopper nearly full. Feed less.', 'warn'];
    if (s.level >= 0.55) return ['Chamber full: stone crushes stone. Fine, cubical product.', ''];
    return ['Filling the chamber.', ''];
  }

  // ---------- panel ----------
  let rows = [], btns = [], G2 = null, gM, lastTip = '';
  function panel() {
    const st = STAGES[stage]; $('tabs').innerHTML = ''; for (const k in STAGES) { const b = document.createElement('button'); b.textContent = STAGES[k].name; b.className = k === stage ? 'on' : ''; b.id = 'tab-' + k; b.onclick = () => { if (k !== stage) open(k); }; $('tabs').append(b); }
    { const b = document.createElement('button'); b.id = 'snd'; b.textContent = S.snd ? 'Sound' : 'Mute'; b.onclick = () => { S.snd = !S.snd; if (S.snd) { Sound.init(); Sound.unlock(); } Sound.setOn(S.snd); b.textContent = S.snd ? 'Sound' : 'Mute'; }; $('tabs').append(b); }
    G2 = st.gauges ? st.gauges(sim) : null; if (G2) { const one = (b, i) => `<div class="b2"><span class="lab">${b.lab} ${b.sub}</span><b class="n" id="n${i}">0</b><div class="bar">${b.band ? `<b style="left:${b.band[0] / b.max * 100}%;width:${(b.band[1] - b.band[0]) / b.max * 100}%"></b>` : `<u style="left:${100 / b.max}%"></u>`}<i id="i${i}"></i></div></div>`; $('gauges').innerHTML = `<div class="g">${one(G2[0], 0)}${one(G2[1], 1)}</div><div class="g">${one(G2[2], 2)}${one(G2[3], 3)}</div><div class="g"><div class="lab">Size curve</div><canvas id="curve"></canvas></div>`; } else $('gauges').innerHTML = `<div class="g" id="gM"><div class="lab">Motor</div><div class="val"><span id="mA">0</span><small>A</small> <small id="mP"></small></div><div class="bar"><i id="mB"></i><u id="mU"></u></div></div><div class="g" id="gL"><div class="lab">${st.levLab || 'Chamber level'}</div><div class="val"><span id="lV">0</span><small>%</small></div><div class="bar"><b id="lG"></b><i id="lB"></i></div></div><div class="g"><div class="lab">Size curve <span id="cT"></span></div><canvas id="curve"></canvas></div>`;
    gM = null; if (!G2) $('mU').style.left = 100 / 1.5 + '%'; if (!G2) $('lG').style.left = 55 / 1.2 + '%'; if (!G2) $('lG').style.width = 43 / 1.2 + '%';
    $('rows').innerHTML = ''; rows = st.rows(sim); for (const r of rows) {
      const d = document.createElement('div'); d.className = 'row'; d.innerHTML = `<div><div class="lab">${r.lab}</div><div class="v"></div></div><button class="m" aria-label="${r.lab} down">−</button><input type="range" aria-label="${r.lab}" min="${r.min}" max="${r.max}" step="${r.step}"><button class="p" aria-label="${r.lab} up">+</button>`; d.id = 'row-' + r.id; $('rows').append(d);
      r.v = d.querySelector('.v'); r.inp = d.querySelector('input'); const put = (v) => { r.set(clamp(v, r.min, r.max)); r.inp.value = r.get(); }; r.inp.oninput = () => { r.drag = 0.6; put(+r.inp.value); };
      const inc = r.id === 'feed' ? 20 : r.step; const hold = (b, s) => { let t = 0, n = 0; const go = () => { put(r.get() + inc * s); n++; t = setTimeout(go, n < 2 ? 380 : 110); }, end = () => { clearTimeout(t); t = 0; }; b.onpointerdown = (e) => { e.preventDefault(); end(); n = 0; go(); }; b.onpointerup = b.onpointerleave = b.onpointercancel = end; };
      hold(d.querySelector('.p'), 1);
      const m = d.querySelector('.m'); if (r.auto) { m.className = 'auto'; m.textContent = 'AUTO'; m.setAttribute('aria-label', 'Automatic feed'); m.onclick = r.auto.tog; r.autoB = m; } else hold(m, -1);
    }
    $('btns').innerHTML = ''; btns = st.btns(sim); for (const b of btns) { const e = document.createElement('button'); e.onclick = b.on; $('btns').append(e); b.e = e; }
    $('views').innerHTML = ''; for (const k in st.views) { const e = document.createElement('button'); e.textContent = k; e.id = 'view-' + k; e.onclick = () => setView(k); $('views').append(e); }
  }
  const val = (v) => typeof v === 'function' ? v() : v, txt = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } }, htm = (e, t) => { if (e._t !== t) { e._t = t; e.innerHTML = t; } }, cls = (e, c) => { if (e._c !== c) { e._c = c; e.className = c; } };
  function say(t, c = '') { msgT = 3.4; tip([t, c]); }
  function tip([t, c]) { const k = c + t; if (k !== lastTip) { lastTip = k; $('tip').textContent = t; $('tip').className = c; } }
  let uiT = 0;
  function ui(dt) {
    if ((uiT -= dt) > 0) return; uiT = 0.12; const s = STAGES[stage].main(sim), M = s.m;
    if (msgT > 0) msgT -= 0.12; else tip(STAGES[stage].tip(sim));
    const st = M.state === 'trip' ? ['Tripped', 'bad'] : M.state === 'stop' ? ['Stopped', ''] : s.clearing > 0 ? ['Clearing', 'warn'] : s.load > 1.02 ? ['Overload', 'warn'] : ['Running', 'run']; txt($('state'), st[0]); cls($('state'), 'chip ' + st[1]);
    const d = s.sizeAt(0.95), cu = s.cubic; txt($('hT'), fmtN(s.tphOut)); txt($('hS'), d == null ? '–' : fmtN(d)); txt($('hC'), cu == null ? '–' : fmtN(cu * 100));
    if (G2) G2.forEach((b, i) => { b.s = b.band ? b.get() : b.s + (b.get() - b.s) * 0.35; txt($('n' + i), fmtN(b.s * 100) + '%'); const e = $('i' + i); e.style.transform = `scaleX(${clamp(b.s / b.max, 0, 1)})`; e.style.background = b.s > b.hot ? '#e1412a' : b.band && b.s < b.band[0] ? '#ffb52e' : '#c9c2b2'; }); else {
    txt($('mA'), fmtN(M.amps)); txt($('mP'), fmtN(s.load * 100) + '%'); $('mB').style.transform = `scaleX(${clamp(s.load / 1.5, 0, 1)})`; $('mB').style.background = s.load > 1.02 ? '#e1412a' : s.load > 0.9 ? '#ffb52e' : '#c9c2b2'; cls($('gM'), 'g' + (s.load > 1.1 || M.state === 'trip' ? ' hot' : ''));
    const lv = STAGES[stage].level ? STAGES[stage].level(sim) : s.level; txt($('lV'), fmtN(lv * 100)); $('lB').style.transform = `scaleX(${clamp(lv / 1.2, 0, 1)})`; }
    for (const r of rows) { const v = r.get(); htm(r.v, r.show(v)); if (r.drag > 0) r.drag -= 0.12; else if (+r.inp.value !== v) r.inp.value = v; if (r.autoB) cls(r.autoB, 'auto' + (r.auto.get() ? ' on' : '')); }
    for (const b of btns) { htm(b.e, val(b.t) + `<small>${val(b.small) || ''}</small>`); cls(b.e, val(b.cls) || ''); }
    curve(s);
  }
  function curve(s) {
    const c = $('curve'), w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (!w) return; if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); const lo = Math.log(2), hi = Math.log(125), X = (mm) => 3 + (Math.log(mm) - lo) / (hi - lo) * (w - 6), Y = (p) => h - 11 - p * (h - 14);
    g.strokeStyle = 'rgba(241,236,226,.14)'; g.lineWidth = 1; g.beginPath(); for (const p of [0, 0.5, 1]) { g.moveTo(0, Y(p)); g.lineTo(w, Y(p)); } g.stroke(); g.fillStyle = '#b3ac9e'; g.font = '600 10px "Barlow Condensed"'; g.textAlign = 'center'; for (const m of [4, 16, 63]) g.fillText(m, X(m), h - 1);
    const cx = X(s.set.css); g.strokeStyle = 'rgba(255,208,0,.7)'; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(cx, Y(1)); g.lineTo(cx, Y(0)); g.stroke(); g.setLineDash([]);
    if (s.passing(4) == null) return; g.strokeStyle = '#f1ece2'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 30; i++) { const m = Math.exp(lo + (hi - lo) * i / 30), p = s.passing(m); i ? g.lineTo(X(m), Y(p)) : g.moveTo(X(m), Y(p)); } g.stroke();
  }

  // ---------- camera ----------
  function fit(b) {   // the box between the top bar and the panel
    const u = 720 / cssW, t = ($('top').offsetHeight + $('tip').offsetHeight + 8) * u, h = cssH * u - t - $('panel').offsetHeight * u, Z = Math.min(720 / (b[2] - b[0]), h / (b[3] - b[1])); return { Z, ox: 360 - (b[0] + b[2]) / 2 * Z, oy: t + h / 2 - (b[1] + b[3]) / 2 * Z };
  }
  function setView(k, snap) { view = k; goal = fit(STAGES[stage].views[k]); if (snap) { C = { ...goal }; goal = null; } for (const e of $('views').children) e.className = e.textContent === k ? 'on' : ''; if (sim.look) sim.look(k); }
  function camStep(dt) { if (!goal) return; const k = 1 - Math.exp(-dt * 7), r = Math.exp(Math.log(C.Z) + (Math.log(goal.Z) - Math.log(C.Z)) * k), f = Math.abs(goal.Z - C.Z) > 1e-5 ? (r - C.Z) / (goal.Z - C.Z) : k; C.Z = r; C.ox += (goal.ox - C.ox) * f; C.oy += (goal.oy - C.oy) * f; if (Math.abs(C.Z / goal.Z - 1) < 0.002 && Math.abs(C.ox - goal.ox) + Math.abs(C.oy - goal.oy) < 0.6) { C = { ...goal }; goal = null; } }
  const pts = new Map(); const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * 720 / cssW, y: (e.clientY - r.top) * 720 / cssW }; };
  function zoom(x, y, f) { const Z = clamp(C.Z * f, fit(STAGES[stage].views[Object.keys(STAGES[stage].views)[0]]).Z * 0.55, 2.2); f = Z / C.Z; C = { Z, ox: x - (x - C.ox) * f, oy: y - (y - C.oy) * f }; goal = null; free(); }
  const free = () => { for (const e of $('views').children) e.className = ''; view = ''; };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); });
  cv.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const n = pos(e); if (pts.size === 1) { C = { ...C, ox: C.ox + n.x - p.x, oy: C.oy + n.y - p.y }; if (Math.hypot(n.x - p.x, n.y - p.y) > 1) { goal = null; free(); } } else { const o = [...pts.entries()].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(p.x - o.x, p.y - o.y) || 1, d1 = Math.hypot(n.x - o.x, n.y - o.y); zoom((n.x + o.x) / 2, (n.y + o.y) / 2, d1 / d0); C.ox += (n.x - p.x) / 2; C.oy += (n.y - p.y) / 2; } pts.set(e.pointerId, n); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => pts.delete(e.pointerId));
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); zoom(p.x, p.y, Math.exp(-e.deltaY * 0.0014)); }, { passive: false });

  // ---------- run ----------
  function open(k) {
    stage = k; sim = STAGES[k].make(); if (sim.on) sim.on((t) => { if (t === 'bounce') shake = Math.max(shake, 5); if (t === 'tramp') { shake = 7; } if (t === 'steelOut') say('The steel is out on the belt. The bowl is back on its setting.', ''); if (t === 'trip') shake = 6; if (t === 'relief') shake = 5; }); panel(); resize(true);
    const v = STAGES[k].views, first = Object.keys(v)[0]; setView(S.view && v[S.view] ? S.view : cssH < 720 && v.Chamber ? 'Chamber' : first, true); uiT = 0; window.PLAY = { get sim() { return sim; }, get C() { return C; }, setView, open, S, step: (n) => { for (let i = 0; i < n; i++) sim.step(1 / 120); }, draw, perf: P };
  }
  function resize(keep) {
    const vw = innerWidth, vh = innerHeight; cssH = vh; cssW = Math.min(vw, Math.round(vh * 0.62)); wrap.style.width = cssW + 'px'; wrap.style.height = cssH + 'px'; dprv = Math.min(2, devicePixelRatio || 1); Render.resize(cssW, cssH, dprv); if (!keep && view) setView(view, true);
  }
  addEventListener('resize', () => resize());
  const P = { step: [], frame: [], n: 0 };
  function draw(dt) { const t0 = performance.now(); Render.plant.frame(sim, C, weather, { dt, hour: 9.5, time, shake }); P.frame.push(performance.now() - t0); if (P.frame.length > 600) P.frame.shift(); }
  let last = 0, acc = 0, bench = !!q.get('perf');
  function loop(t) {
    requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t; if (S.pause) return; time += dt; acc = Math.min(acc + dt, 4 / 120);
    while (acc >= 1 / 120) { const t0 = performance.now(); sim.step(1 / 120); P.step.push(performance.now() - t0); if (P.step.length > 1200) P.step.shift(); acc -= 1 / 120; }
    shake *= Math.exp(-dt * 7); if (shake < 0.2) shake = 0; camStep(dt); draw(dt); ui(dt);
    if (S.snd) { const s = STAGES[stage].main(sim); Sound.update(sim.soundSim ? sim.soundSim() : s, { hour: 10, beltLoad: s.tphOut / 20 }, dt); } if (sim.trimFx) sim.trimFx(); else if (sim.fx.length > 60) sim.fx.splice(0, sim.fx.length - 60);
    if (bench && (P.n = (P.n + 1) % 30) === 0) { const m = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)] || 0; $('perf').style.display = 'block'; $('perf').textContent = `step ${m(P.step, .5).toFixed(2)} / ${m(P.step, .95).toFixed(2)} ms\nframe ${m(P.frame, .5).toFixed(1)} / ${m(P.frame, .95).toFixed(1)} ms\nstones ${(sim.rocks || []).length}`; }
  }
  S = { snd: false, size: q.get('size') ? +q.get('size') : 1, seed: q.get('seed') ? +q.get('seed') : undefined, view: q.get('view') || '', pause: !!q.get('pause') };
  const go = () => { open(STAGES[q.get('stage')] ? q.get('stage') : 'cone'); S.view = ''; requestAnimationFrame(loop); };
  (document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 20px "Barlow Condensed"'), document.fonts.load('600 20px "Barlow Condensed"')]) : Promise.resolve()).then(go, go);
})();
