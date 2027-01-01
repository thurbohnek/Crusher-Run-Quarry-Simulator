'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   sizer.js — twin-shaft sizer: two slow shafts with big teeth that
   turn against each other. A tooth takes a stone, presses it
   against the teeth on the other shaft and snaps it. What is small
   already falls straight through between the teeth.
   Great torque and hardly any speed: each bite is seen on the
   motor. A stone too strong for the teeth slows the shafts, and
   stops them if they cannot break it: then they are turned back
   to let go of it, and bite again. Steel stops them too, and
   has to be lifted out. Nothing is held, moved or stopped by the
   code: only the stones, the teeth and the load (docs/PRIMARY.md).
   ============================================================ */
const Sizer = (() => {
  const T = { id: 'sizer', name: 'TS-2×950', title: 'Twin-shaft sizer', mmpx: 2.4, slices: 1.4, kw: 400, weight: 27, year: 2025, rust: 0.04, paint: [[206, 122, 24], [142, 76, 12]],
    feeder: 4200, feed: 800, feedMm: [110, 640, 330], loadA: 2.4e6, maxCurrent: 1.72, cap: 600, goodTph: 430, rpm: 16 };
  const CX = 330, SY = 560, RB = 104, RT = 196, NT = 4, STEP = TAU / NT, V0 = 0.8, VMAX = 1.4, LOSS = 26, LIFE = 160000, FAV = 900e3, BRIM = 0.95;   // LOSS: how much of a tooth is gone when it is worn out
  const HOUSE = [[-70, -80], [-70, 130], [25, 403], [-52, 560], [-95, 640], [-95, 960], [60, 1075], [10, 1090], [10, 1200], [566, 1200], [566, 1102], [602, 1075], [755, 960], [755, 640], [712, 560], [638, 398], [790, 146], [790, -80]], OUT_Y = 1072;
  const v2 = (p) => p.map(([x, y]) => ({ x, y }));
  function layout(G) { G.FEED.x0 = 800; G.FEED.y0 = 134; G.BELT_X0 = 110; G.BELT_X1 = 566; }
  function inside(sim, x, y, m) { if (y > 280 && y < 965 && x > -125 && x < 785) return true; let c = false; for (let i = 0, j = HOUSE.length - 1; i < HOUSE.length; j = i++) { const [xi, yi] = HOUSE[i], [xj, yj] = HOUSE[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c || (x > 740 && x < 830 && y < 170 && y > -1400) || (x > -90 && x < 830 && y <= -70 && y > -1400); }
  const half = (gapPx) => (RB + RT + gapPx) / 2, tipR = (w) => RT - LOSS * clamp(w, 0, 1.1);
  // a tooth of shaft sg (−1 left, 1 right) in the shaft's own frame; it leans the way it moves. o: another ring of teeth (for the picture)
  function tooth(i, sg, w, o = 0) { const t = clamp(w, 0, 1.1), r = tipR(w), a0 = i * STEP + (sg > 0 ? STEP / 2 : 0) + o; return [[-0.4, RB - 10], [-0.17, RB + 30], [0.02, r - 6], [0.075 + 0.02 * t, r], [0.17 + 0.015 * t, r - 8 - 12 * t], [0.19, RB + 34], [0.3, RB - 10]].map(([a, q]) => { const b = sg > 0 ? Math.PI - a0 - a : a0 + a; return { x: q * Math.cos(b), y: q * Math.sin(b) }; }); }
  // the physics wants convex shapes: root and hook
  const hulls = (i, sg, w) => { const p = tooth(i, sg, w); return [[p[0], p[1], p[5], p[6]], [p[1], p[2], p[3], p[4], p[5]]]; };
  function build(sim, o0 = {}) {
    const M = sim.m, W = sim.world, mm = T.mmpx; M.wR = V0 * 1000 / (RT * mm); M.T0 = T.kw * 1000 / (VMAX * 1000 / (RT * mm)); M.I = M.T0 * 0.5; M.wear = clamp(+o0.wear || 0, 0, 1.1); M.gap = sim.set.gap / mm; M.a = 0; M.back = 0; M.peak = 0; M.overT = 0; M.cnt = { snap: 0, stall: 0 };
    M.rolls = [-1, 1].map((sg) => { const b = new Phys.Body(Phys.KINEMATIC, CX + sg * half(M.gap), SY, 0), o = { friction: 0.55, restitution: 0.04, tag: 'roll', user: { roll: sg } }; b.tag = 'roll'; b.addShape(Array.from({ length: 20 }, (_, i) => ({ x: RB * Math.cos(i / 20 * TAU), y: RB * Math.sin(i / 20 * TAU) })), o); b.th = []; for (let i = 0; i < NT; i++) for (const h of hulls(i, sg, M.wear)) b.th.push(b.addShape(h, { ...o, user: { roll: sg, tooth: i } })); W.add(b); return b; }); M.wk = Math.round(M.wear * 12);
    const hs = new Phys.Body(Phys.STATIC); hs.tag = 'house'; const o = { friction: 0.3, restitution: 0.1, tag: 'liner' };
    for (const p of [[[-70, -700], [-70, 130], [-150, 130], [-150, -700]], [[790, 146], [638, 398], [664, 430], [840, 300], [840, 146]], [[638, 398], [690, 470], [790, 470], [790, 300]], [[690, 470], [712, 560], [790, 560], [790, 470]], [[712, 560], [755, 640], [830, 640], [790, 560]],
      [[-70, 130], [25, 403], [-60, 440], [-150, 130]], [[25, 403], [-95, 470], [-95, 520], [-30, 474]], [[25, 403], [-30, 474], [-52, 560], [-20, 474]], [[-95, 520], [-30, 474], [-52, 560], [-95, 640]], [[-95, 640], [-95, 960], [-170, 960], [-170, 640]], [[755, 640], [755, 960], [830, 960], [830, 640]],
      [[-95, 960], [60, 1075], [40, 1090], [-170, 1090]], [[755, 960], [602, 1075], [622, 1100], [830, 1090]], [[566, 1102], [602, 1075], [640, 1075], [640, 1200], [566, 1200]]]) hs.addShape(v2(p), o);
    W.add(hs);
  }
  function drive(sim, dt) {
    const M = sim.m, S = sim.set, set = S.v * 1000 / (RT * T.mmpx);
    if (M.back > 0) { M.back -= dt; if (M.back <= 0) { M.w = 0; sim.tell('note', { say: 'The shafts turn inwards again.' }); } }
    // stone heaped over the shafts lies heavy on the teeth, the longer the heavier
    M.overT = clamp(M.overT + (M.hop > BRIM ? dt : -2 * dt), 0, 30); if (M.state === 'run' && !(M.back > 0) && M.hop > BRIM - 0.06) M.pendingJ += M.T0 * M.w * dt * (0.5 + 1.6 * clamp(M.hop - BRIM + 0.06, 0, 0.5)) * (1 + M.overT * 0.1);
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * 0.05, 1.9); if (M.back > 0) M.stallT = 0;
    // the needle: what the motor gives, and the peak of each bite on top of it
    M.peak *= Math.exp(-dt * 5); M.vTip = M.w * RT * T.mmpx / 1000; M.amps = M.state === 'run' ? (0.22 + 0.62 * M.ir + 0.75 * M.peak) * T.kw * T.maxCurrent : 0;
    if (M.state === 'run' && (M.heat > 1 || M.stallT > 1.6)) sim.trip(M.heat > 1 ? 'heat' : 'stall');
    let hop = 0; for (const b of sim.rocks) if (b.x < 780 && b.x > 0 && b.y < SY - 60) hop += b.rock.A; M.hop = hop / 165000; M.feedOk = true;   // (nobody holds the feeder for him, however full the hopper is. It hangs on the motor's switch)
    M.gap += clamp(S.gap / T.mmpx - M.gap, -16 * dt, 16 * dt); const k = Math.round(M.wear * 12);
    if (k !== M.wk) { M.wk = k; for (const b of M.rolls) { const sg = b.th[0].user.roll; for (let i = 0; i < NT; i++) hulls(i, sg, M.wear).forEach((h, j) => b.th[i * 2 + j].setVerts(h)); } }
    const sp = M.w * (M.back > 0 ? -1 : 1), h = half(M.gap); M.a += sp * dt;
    for (const [i, b] of M.rolls.entries()) { const sg = i ? 1 : -1; b.vx = (CX + sg * h - b.x) / dt; b.vy = 0; b.w = -sg * sp; }
  }
  // Reverse: the shafts turn outwards for a moment and lift what sits between the teeth
  function reverse(sim) {
    const M = sim.m; if (M.back > 0 || sim.fitT > 0) return false; if (M.state === 'trip' && M.timer > 1) return false; M.state = 'run'; M.tripWhy = null; M.heat = Math.min(M.heat, 0.4); M.stallT = M.overT = 0; M.starting = false; M.w = 0; M.back = 1.8; sim.emit('start'); return true;
  }
  function after(sim, dt) {
    const M = sim.m, run01 = clamp(M.w / M.wR, 0, 1.6), [L, Rr] = M.rolls, tl = new Map(), tr = new Map(); M.ride = 0;
    for (const b of sim.rocks) { const r = b.rock; if (r.passed || r.up || r.held) continue;
      if (Math.abs(b.y - SY) > RT + r.rad || b.x > 760) continue; for (const arb of b.touch) { const o = arb.A.body === b ? arb.B : arb.A; if (o.body !== L && o.body !== Rr) continue; const q = arb.pts[0], m = o.body === L ? tl : tr, e = m.get(b), tt = o.user.tooth; if (!e || (tt !== undefined) > (e.tooth !== undefined) || q.y > e.y) m.set(b, { x: q.x, y: q.y, tooth: tt }); } }
    if (M.w > 0.05 && !(M.back > 0) && M.state === 'run') {
      const done = new Set();
      for (const [b0, cl] of tl) {
        if (b0.dead || done.has(b0)) continue; const prev = new Map([[b0, null]]); let q = [b0], end = null;
        for (let d = 0; d < 3 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tr.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || prev.has(o)) continue; prev.set(o, b); nq.push(o); } } q = nq; }
        if (!end) continue; const ch = []; for (let b = end; b; b = prev.get(b)) { ch.push(b); done.add(b); } const cr = tr.get(end), ang = Math.atan2(cr.y - cl.y, cr.x - cl.x), low = Math.max(cl.y, cr.y), st = ch.find(b => b.rock.steel);
        // it lies across the tips: the teeth cannot get hold of it. They scratch at it, and it stays there until they have worn it down, or somebody breaks it or lifts it out
        if (low < SY - tipR(M.wear) * 0.86 && !st) { for (const b of ch) { const r = b.rock; if (r.steel) continue; M.ride++; r.riding = 0.3; r.rideT = (r.rideT || 0) + dt; r.rub = (r.rub || 0) + dt * run01 * 3; if (r.rub > 1) { r.rub = 0; sim.grindRock(b, tl.get(b) || cl, tr.get(b) || cr); break; } } continue; }
        if (st) { sim.emit('toggle', { x: st.x, y: st.y }); sim.emit('sparks', { x: cl.x, y: cl.y }); M.w = 0; M.peak = 1.4; M.wear = Math.min(1.1, M.wear + 0.02); sim.shake = 9; st.rock.jamT = 1; sim.trip('steel'); sim.metal = st; return; }
        let w = null, wF = Infinity; for (const b of ch) { if (sim.time - b.rock.born < 0.05) continue; const F = b.rock.mat.soil ? 1 : Rocks.Fcrit(b.rock, ang) * 0.42 * (1 + 0.45 * M.wear); if (F < wF) { wF = F; w = b; } } if (!w) continue; const r = w.rock; r.nipped = 2;
        if (r.mat.soil) { sim.crumble(w, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 1, 40); continue; }
        const u = wF / FAV; if (u > 1) { r.jamT = (r.jamT || 0) + dt; M.pendingJ += Math.min(4, u) * 3 * M.T0 * M.w * dt; M.w *= Math.exp(-dt * 12 * Math.min(3, u)); M.peak = Math.max(M.peak, 1); if (sim.rng() < dt * 4) sim.emit('sparks', { x: cl.x, y: cl.y }); continue; }
        M.peak = Math.max(M.peak, 0.75 * u); r.crushT += dt * clamp((1 / u - 1) * 8 + 9, 9, 40) * (0.5 + 0.5 * run01); if (r.crushT > 0.3 && r.stage === 0 && r.De > 120) { r.stage = 1; sim.crackRock(w, ang); } if (r.crushT < 1) continue;
        snap(sim, w, cl.tooth !== undefined ? cl : cr, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, u);
      }
    }
    for (const b of sim.rocks) if (b.x < 800 && b.vy < -650 && !b.rock.up) b.vy = -650;
  }
  // Has a stone come to lie still over the teeth of a machine that runs? Seen, not decided (msim.js, stillStep): it gets the advice and nothing else
  const stillAt = (sim, b) => b.x > -40 && b.x < 760 && b.y > SY - RT - b.rock.rad - 60 && b.y < SY + 40 && b.rock.De > 380 ? 'block' : null, says = () => ['A block rides on the teeth. Press Reverse to turn it over, or stop and lift it out with the chain.', 'A block rides on the teeth. Pick Breaker and hold your finger on it, or press Reverse.'];
  const jamAt = () => {}, sticky = () => null, jamPose = () => {}, jamFree = () => {};
  // the bite: the stone cracks where the tooth stands in it, in two, or three when it is long
  function snap(sim, b, at, x, y, u) {
    const M = sim.m, r = b.rock, g = M.gap * T.mmpx, big = r.De > 210, m = r.mass, K = clamp(Math.round(r.De / (g + 110)) + 1, 2, 4), mat = r.mat.key, sz = r.De; M.cnt.snap++;
    M.pendingJ += 0.071 * Rocks.bondJ(r.mat, m, r.De, r.De * 0.5) * T.slices; M.wear = Math.min(1.1, M.wear + m * sim.TLm / 1000 * (r.mat.ai + 0.02) / LIFE * 3.2);
    sim.shatter(b, K, lerp(at.x, x, 0.4), lerp(at.y, y, 0.4), { fines: 0.012, chips: true, kick: big ? 110 : 50, spin: 3, lift: 0, dust: 0.2 });
    if (big) { M.w *= 1 - 0.12 * u; M.peak = Math.max(M.peak, 0.5 + 0.7 * u); sim.emit('snap', { x: at.x, y: at.y, mass: m, size: sz, mat }); sim.emit('split', { x: at.x, y: at.y, mass: Math.min(m, 60), size: sz, mat }); sim.shake = Math.max(sim.shake || 0, Math.min(3.2, 0.6 + m / 60)); }
  }
  function grain() {}
  function info(sim) { const M = sim.m; return { amps: M.amps, speed: M.vTip || 0, wear: M.wear, hop: M.hop, ride: M.ride || 0 }; }
  function newTeeth(sim) { sim.m.wear = 0; }
  function quality(sim) { if (sim.winKg < 20) return 0.7; return clamp((sim.under(250) - 0.5) / 0.4, 0, 1); }
  function auto(sim) { const M = sim.m; return Math.min(clamp((0.8 - sim.lv) * 70, -40, 16), clamp((0.95 - sim.avgLoad) * 90, -60, 16)) - (M.heat > 0.4 ? 60 : 0); }
  const sound = (sim) => { const M = sim.m, u = clamp((M.vTip || 0) / V0, 0, 1.6), l = clamp(M.peak || 0, 0, 1.2); return { g: 0.025 * u + 0.08 * l, f: 170 + 90 * u + 120 * l, l: Math.max(1, NT * 2 * M.w / TAU), o: 46 + 22 * u - 10 * l, og: 0.035 * u + 0.03 * l }; };

  // ============ the picture (called only with a screen; X: what bench_draw.js lends out) ============
  function art(X) {
    const { rgb, mixc, lin, poly, nut, slab, pocketBox, cut, plates, bar } = X, BX = { x: -210, y: -210, w: 1310, h: 1480 };
    const IN = [[-70, -80], [-70, 130], [-95, 300], [-95, 960], [60, 1075], [60, 1092], [602, 1092], [602, 1075], [755, 960], [755, 640], [712, 560], [690, 470], [638, 398], [790, 146], [790, -80]];
    function back(g) {
      if (X.on) X.Look.concrete(g, -230, 60, 1086, 1130); else { g.fillStyle = '#77736b'; g.fillRect(-230, 1086, 290, 44); }
      X.wall(g, IN, -80, 1092, { sun: [120, 600], more: (q) => { q.fillStyle = lin(q, CX - 200, 0, CX + 200, 0, [0, 'rgba(226,218,200,0)'], [0.5, 'rgba(226,218,200,.2)'], [1, 'rgba(226,218,200,0)']); q.fillRect(CX - 200, -80, 400, 1172); for (const s of [-1, 1]) X.shadow(q, CX + s * half(46) + 18, SY + 30, RB * 0.9, RT * 1.16, 0.72); } });
      X.pit(g);
    }
    function front(g) {
      const P = X.paint(T), ru = T.rust;
      const body = [[800, 156], [1100, 156], [1100, 1090], [602, 1090], [602, 1075], [755, 960], [755, 640], [712, 560], [690, 470], [638, 398], [786, 156]]; slab(g, body, P, { w: 12 });
      for (const [y0, y1, x0] of [[210, 340, 830], [374, 500, 800], [534, 660, 830], [694, 820, 830], [854, 980, 830]]) for (const [a, b] of [[x0, 950], [980, 1086]]) pocketBox(g, a, y0, b, y1, P);
      const left = [[-70, -80], [-70, 130], [25, 403], [-30, 474], [-128, 420], [-128, -80]]; slab(g, left, P, { w: 8 });
      const low = [[25, 403], [-30, 474], [-52, 560], [-95, 640], [-95, 960], [60, 1075], [60, 1090], [-60, 1090], [-172, 990], [-172, 518]]; slab(g, low, P, { w: 11 }); for (const [y0, y1] of [[660, 790], [822, 952]]) pocketBox(g, -162, y0, -132, y1, P, 7);
      cut(g, [[790, 146], [638, 398], [690, 470], [712, 560], [755, 640], [755, 960], [602, 1075]], 30); cut(g, [[60, 1075], [-95, 960], [-95, 640], [-52, 560], [-30, 474], [25, 403]], 30);
      plates(g, [-70, 130], [-70, -80], 15); plates(g, [25, 403], [-70, 130], 15, 1); plates(g, [790, 146], [638, 398], 17, 3); plates(g, [638, 398], [690, 470], 13, 1); plates(g, [690, 470], [712, 560], 13, 1); plates(g, [712, 560], [755, 640], 13, 1); plates(g, [-95, 640], [-52, 560], 13, 1); plates(g, [-52, 560], [-30, 474], 13, 1); plates(g, [-95, 960], [-95, 640], 13); plates(g, [755, 640], [755, 960], 13); plates(g, [60, 1075], [-95, 960], 15); plates(g, [755, 960], [602, 1075], 15);
      for (let y = -50; y < 110; y += 74) nut(g, -106, y, 7, ru); for (const [x, y] of [[772, 420], [776, 520], [802, 677], [802, 837], [802, 985]]) nut(g, x, y, 10, ru); X.foot(g, 612, 1100, 1090, P, ru, [660, 720, 830, 890, 1000, 1060], [800, 170]); X.chips(g, [810, 176], [1090, 176], 11, 5); X.chips(g, [-164, 540], [-164, 960], 7, 17); for (let y = 550; y < 640; y += 60) nut(g, -147, y, 6.5, ru);
      X.plate(g, 836, 224, 0.56, [T.name, `${T.kw} kW · 2 shafts`, 'Feed 640 mm', `${T.weight} t · built ${T.year}`]); X.button(g, 990, 226, 0.56); X.stripes(g, 800, 156, 1100, 170);
    }
    // a shaft: a ring of teeth further in, the drum, and the ring in front of it
    function shaft(g, sg, wear) {
      const ring = (o, dark) => { for (let i = 0; i < NT; i++) { const p = tooth(i, sg, wear, o).map(q => [q.x, q.y]), tip = p[3], root = [(p[0][0] + p[6][0]) / 2, (p[0][1] + p[6][1]) / 2];
        poly(g, p); const k = (a, b) => rgb(mixc(a, [16, 19, 28], dark ? 0.62 : 0)); g.fillStyle = lin(g, root[0], root[1], tip[0], tip[1], [0, k([84, 88, 95])], [0.45, k([128, 131, 134])], [0.8, k([186, 186, 182])], [1, k([242, 240, 232])]); g.fill(); g.strokeStyle = '#0e1014'; g.lineWidth = 2.4; g.stroke(); if (dark) continue;
        // hard facing on the leading side, a cap bolted on, scratches from the stone
        g.strokeStyle = 'rgba(255,255,248,.95)'; g.lineWidth = 3.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...p[2]); g.lineTo(...p[3]); g.lineTo(...p[4]); g.lineTo(...p[5]); g.stroke(); const d = Math.atan2((p[1][1] + p[5][1]) / 2, (p[1][0] + p[5][0]) / 2), q = [Math.cos(d), Math.sin(d)];
        if (X.on) { g.save(); poly(g, p); g.clip(); const N = X.makeNoise(3 + i); g.strokeStyle = 'rgba(14,16,24,.34)'; g.lineWidth = 1.2; g.beginPath(); for (let j = 0; j < 16; j++) { const r = 130 + N.r() * 62, a = d + (N.r() - 0.5) * 0.5; g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + 0.03) * (r + 16), Math.sin(a + 0.03) * (r + 16)); } g.stroke(); g.restore(); }
        nut(g, q[0] * (RB + 24), q[1] * (RB + 24), 7); } };
      ring(STEP / 2, true); g.fillStyle = 'rgba(4,7,18,.5)'; g.beginPath(); g.arc(0, 0, RB + 5, 0, TAU); g.fill(); ring(0, false);
      const b = g.createRadialGradient(0, 0, 10, 0, 0, RB); b.addColorStop(0, '#6d737b'); b.addColorStop(0.7, '#575d66'); b.addColorStop(0.93, '#8b9199'); b.addColorStop(1, '#2c3037'); g.fillStyle = b; g.beginPath(); g.arc(0, 0, RB, 0, TAU); g.fill(); g.save(); g.clip(); X.noise(g, -RB, -RB, RB, RB); g.restore(); g.strokeStyle = '#0e1014'; g.lineWidth = 2.5; g.stroke();
      // hub in the machine's paint, a ring of nuts, the splined end of the shaft
      const P = X.paint(T); g.fillStyle = '#15171c'; g.beginPath(); g.arc(0, 0, 76, 0, TAU); g.fill(); const h = g.createRadialGradient(-20, -24, 6, 0, 0, 74); h.addColorStop(0, rgb(mixc(P, [255, 244, 220], X.on ? 0.45 : 0.15))); h.addColorStop(0.6, rgb(P)); h.addColorStop(1, rgb(mixc(P, [10, 12, 24], 0.5))); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 72, 0, TAU); g.fill();
      for (let i = 0; i < 8; i++) nut(g, Math.cos(i / 8 * TAU) * 57, Math.sin(i / 8 * TAU) * 57, 6); g.fillStyle = '#14161b'; g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.fill(); g.fillStyle = '#a9adb2'; g.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 34 : 28; g.lineTo(Math.cos(i / 24 * TAU) * r, Math.sin(i / 24 * TAU) * r); } g.closePath(); g.fill(); g.fillStyle = '#23262b'; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.fillStyle = '#ffc52e'; g.fillRect(80, -7, 20, 14);
    }
    return { BX, lit: [200, 130, 1200, 1180], back, front,
      behind(g, sim) { const M = sim.m, n = RT + 8; for (const [i, b] of M.rolls.entries()) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); X.part('shaft' + i, String(M.wk), -n, -n, n * 2, n * 2, (c) => shaft(c, i ? 1 : -1, M.wear), { finish: false }); g.restore(); X.sheen(b.x, b.y, RB); } },
      before() {},
      over(g, sim) { const M = sim.m;
        // a lamp on the wall: green forwards, amber in reverse, red when it has tripped
        const c = M.state === 'trip' ? '#ff4a30' : M.back > 0 ? '#ffb52e' : M.state === 'run' ? '#7dea62' : '#5a5f66', on = M.state !== 'trip' && !(M.back > 0) || sim.time * 3 % 1 < 0.6; g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(-99, -112, 19, 0, TAU); g.fill(); g.fillStyle = on ? c : '#3a3d43'; g.beginPath(); g.arc(-99, -112, 14, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(-103, -117, 4, 0, TAU); g.fill(); } };
  }
  return { art, sound, T, HOUSE, OUT_Y, BRIM, feedK: 0.75 /* its feeder is wider and slower than a jaw's */, home: { x: 330, y: 200 }, layout, inside, build, drive, after, grain, info, reverse, newTeeth, quality, auto, tooth, free: reverse, soft: true, defaults: { feed: 220, v: 0.8, gap: 140 }, sliders: [['feed', 0, 420], ['v', 0.4, 1.4], ['gap', 80, 200]], tools: ['hammer', 'lift'], jamFind() {}, jamAt, sticky, wearOut: (sim) => { sim.m.wear = 1; }, out: [5, 150], full: [{ n: 11, x0: 90, x1: 600, y0: 40, y1: 370, mm: [150, 430], ok: (x, y, r) => y < 372 - r * 0.6 - Math.abs(x - CX) * 0.25 }], jamPose, jamFree, mouth: { x0: -60, x1: 780, y: 300 }, stillAt, says, deep: [330, 480], bareFeed: 170, feedMin: 40,
    keep: (sim) => ({ wear: +sim.m.wear.toFixed(3) }), worn: (sim) => sim.m.wear, level: (sim) => sim.m.hop || 0 };
})();
if (typeof Stations !== 'undefined') Stations.add({ id: 'sizer', name: 'Twin-shaft sizer', short: 'Sizer', kind: 'line', blurb: 'Two slow shafts with huge teeth bite big blocks in half. Little dust, great force.',
  owned: (s) => !!(s.up && s.up.sizer), KIT: MachineSim.KIT, RATE: {}, SAY: { block: 'A block rides on the teeth.' },
  // the machine at the face: his trucks, his blast plan (primOpt in game.js). The tooth gap is the setting
  make: (s, o = {}) => new MachineSim(s, { ...o, machine: Sizer, face: { blast: o.blast, truck: o.truck, magnet: o.magnet, steel: o.steel, carry: o.carry, sortMm: o.sortMm } }),
  ui: { views: { Machine: [-220, -150, 930, 1222], Teeth: [-90, 130, 760, 860], Plant: [-1700, -900, 2300, 1330] },
    rows: (m) => [m.feedRow('Feeder', 20), { id: 'gap', lab: 'Tooth gap', min: 80, max: 200, step: 10, get: () => m.gap('gap'), set: (v) => m.setGap('gap', v), show: (v) => `${Math.round(v)}<small> mm</small>` },
      { id: 'v', lab: 'Shaft speed', min: 0.4, max: 1.4, step: 0.1, get: () => m.set.v, set: (v) => { m.set.v = clamp(v, 0.4, 1.4); }, show: (v) => `${v.toFixed(1)}<small> m/s</small>` }],
    btns: (m) => [m.goBtn(), { t: 'Reverse', small: 'let it go', icon: 'back', cls: () => m.m.state === 'trip' && !(m.m.timer > 1) || m.jam ? 'call now' : '', on: () => Sizer.reverse(m) ? 'The shafts turn back and let go.' : ['Give it a moment first.', 'warn'] },
      { t: 'New teeth', small: () => m.fitT > 0 ? 'being fitted' : `${Math.round(m.m.wear * 100)}% worn`, parts: true, cls: () => m.m.wear > 0.85 ? 'call' : '', on: () => m.change(() => Sizer.newTeeth(m), 'New teeth on both shafts.') }],
    gauges: (m) => [{ lab: 'Motor', sub: '', get: () => m.load, max: 1.6, hot: 1.15 }, { lab: 'Hopper', sub: '', get: () => m.level, max: 1.3, band: [0.25, 0.9], hot: Sizer.BRIM }, { lab: 'Output', sub: () => `${Math.round(m.tphNow)} t/h`, get: () => m.tphNow / 800, max: 1 }, { lab: 'Teeth', sub: '', get: () => clamp(1 - m.m.wear, 0, 1), max: 1, band: [0.15, 1] }],
    tip: (m) => {
      const M = m.m, A = m.set.auto && m.kit.auto, st = m.metal && !m.metal.dead && m.rocks.includes(m.metal);
      if (M.back > 0) return ['The shafts turn back and let go.', 'warn'];
      if (M.state === 'trip') return [M.tripWhy === 'steel' || st ? 'Steel between the teeth! Tap More, then Reverse. Stop, and lift it out with the chain.' : m.lv > Sizer.BRIM - 0.05 ? 'Too much stone on the teeth. Set Feeder to 0, tap More, then Reverse.' : 'A stone too strong for the teeth. Tap More, then Reverse.', 'bad'];
      const jt = m.jamTip(); if (jt) return jt; if (M.state === 'stop') return ['Stopped. Press Start.', 'warn'];
      if (m.lv > Sizer.BRIM) return ['The hopper is heaped up. Slow the feeder, or the shafts stop.', 'bad'];
      if (m.load > 1.15) return ['Heavy work for the motor. Slow the feeder a little.', 'warn'];
      if (m.lv > Sizer.BRIM - 0.1) return ['Nearly too full. Slow the feeder a little.', 'warn'];
      if (M.wear > 0.85) return ['Blunt teeth grip badly. Change them in the Workshop after the shift, or run it empty and do it now.', 'warn'];
      if (m.time > 8 && m.lv < 0.12) return [m.loader.busy ? 'Running low. The next load is coming.' : A || m.deck > 4e4 ? 'Room for more. Speed up the feeder.' : 'Running low. Tap Tip load.', m.loader.busy ? '' : 'warn'];
      return m.zone > 0.6 ? ['Well fed. It bites all the time.', ''] : ['It bites well.', ''];
    },
    help: ['Two slow shafts bite the blocks and snap them. Small stone falls straight through.', 'A hard block can stop the teeth. Reverse lets it go, and they take a new bite. Blocks bigger than 80 cm: split them on the feeder, with the feeder at 0.', 'Fill the hopper, but do not heap it up. Hard rock wears the teeth fast.'] } });
