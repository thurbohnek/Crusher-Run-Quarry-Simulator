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
   motor. A stone too strong for the teeth stops the shafts: they
   have to be turned back to let go of it. The teeth stand in a
   screw along the shafts, so what cannot be broken (steel too) is
   carried off to the side and drops in a skip.
   ============================================================ */
const Sizer = (() => {
  const T = { id: 'sizer', name: 'TS-2×950', title: 'Twin-shaft sizer', mmpx: 2.4, slices: 1.5, kw: 300, weight: 27, year: 2025, rust: 0.04, paint: [[206, 122, 24], [142, 76, 12]],
    feeder: 4200, feedMm: [110, 640, 330], loadA: 1.5e6, maxCurrent: 1.72, cap: 700, goodTph: 420, rpm: 16 };
  const CX = 330, SY = 560, RB = 104, RT = 196, NT = 4, STEP = TAU / NT, V0 = 0.8, VMAX = 1.4, LOSS = 26, LIFE = 42000, FAV = 420e3;   // LOSS: how much of a tooth is gone when it is worn out
  const HOUSE = [[-70, -80], [-70, 130], [25, 403], [-52, 560], [-95, 640], [-95, 960], [60, 1075], [10, 1090], [10, 1200], [566, 1200], [566, 1075], [602, 1075], [755, 960], [755, 640], [712, 560], [638, 398], [790, 146], [790, -80]], OUT_Y = 1072;
  const SKIP = { x0: -352, x1: -204, y0: 640, y1: 812 }, v2 = (p) => p.map(([x, y]) => ({ x, y }));
  function layout(G) { G.FEED.x0 = 800; G.FEED.y0 = 134; G.BELT_X0 = 110; G.BELT_X1 = 566; }
  function inside(sim, x, y, m) { if (y > 280 && y < 965 && x > -125 && x < 785) return true; if (m === 0 && x < 40 && x > -420 && y > 60 && y < 980) return true; let c = false; for (let i = 0, j = HOUSE.length - 1; i < HOUSE.length; j = i++) { const [xi, yi] = HOUSE[i], [xj, yj] = HOUSE[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c || (x > 740 && x < 830 && y < 170 && y > -1400) || (x > -90 && x < 830 && y <= -70 && y > -1400); }
  const half = (gapPx) => (RB + RT + gapPx) / 2, tipR = (w) => RT - LOSS * clamp(w, 0, 1.1);
  // a tooth of shaft sg (−1 left, 1 right) in the shaft's own frame; it leans the way it moves. o: another ring of teeth (for the picture)
  function tooth(i, sg, w, o = 0) { const t = clamp(w, 0, 1.1), r = tipR(w), a0 = i * STEP + (sg > 0 ? STEP / 2 : 0) + o; return [[-0.4, RB - 10], [-0.17, RB + 30], [0.02, r - 6], [0.075 + 0.02 * t, r], [0.17 + 0.015 * t, r - 8 - 12 * t], [0.19, RB + 34], [0.3, RB - 10]].map(([a, q]) => { const b = sg > 0 ? Math.PI - a0 - a : a0 + a; return { x: q * Math.cos(b), y: q * Math.sin(b) }; }); }
  // the physics wants convex shapes: root and hook
  const hulls = (i, sg, w) => { const p = tooth(i, sg, w); return [[p[0], p[1], p[5], p[6]], [p[1], p[2], p[3], p[4], p[5]]]; };
  function build(sim, o0 = {}) {
    const M = sim.m, W = sim.world, mm = T.mmpx; M.wR = V0 * 1000 / (RT * mm); M.T0 = T.kw * 1000 / (VMAX * 1000 / (RT * mm)); M.I = M.T0 * 0.5; M.wear = clamp(+o0.wear || 0, 0, 1.1); M.gap = sim.set.gap / mm; M.a = 0; M.back = 0; M.jam = 0; M.peak = 0; M.skipN = 0; M.cnt = { snap: 0, scroll: 0, jam: 0 };
    M.rolls = [-1, 1].map((sg) => { const b = new Phys.Body(Phys.KINEMATIC, CX + sg * half(M.gap), SY, 0), o = { friction: 0.55, restitution: 0.04, tag: 'roll', user: { roll: sg } }; b.tag = 'roll'; b.addShape(Array.from({ length: 20 }, (_, i) => ({ x: RB * Math.cos(i / 20 * TAU), y: RB * Math.sin(i / 20 * TAU) })), o); b.th = []; for (let i = 0; i < NT; i++) for (const h of hulls(i, sg, M.wear)) b.th.push(b.addShape(h, { ...o, user: { roll: sg, tooth: i } })); W.add(b); return b; }); M.wk = Math.round(M.wear * 12);
    const hs = new Phys.Body(Phys.STATIC); hs.tag = 'house'; const o = { friction: 0.3, restitution: 0.1, tag: 'liner' };
    for (const p of [[[-70, -700], [-70, 130], [-150, 130], [-150, -700]], [[790, 146], [638, 398], [664, 430], [840, 300], [840, 146]], [[638, 398], [690, 470], [790, 470], [790, 300]], [[690, 470], [712, 560], [790, 560], [790, 470]], [[712, 560], [755, 640], [830, 640], [790, 560]],
      [[25, 403], [-95, 470], [-95, 520], [-30, 474]], [[25, 403], [-30, 474], [-52, 560], [-20, 474]], [[-95, 520], [-30, 474], [-52, 560], [-95, 640]], [[-95, 640], [-95, 960], [-170, 960], [-170, 640]], [[755, 640], [755, 960], [830, 960], [830, 640]],
      [[-95, 960], [60, 1075], [40, 1090], [-170, 1090]], [[755, 960], [602, 1075], [622, 1100], [830, 1090]], [[566, 1075], [640, 1075], [640, 1200], [566, 1200]]]) hs.addShape(v2(p), o);
    W.add(hs);
  }
  function drive(sim, dt) {
    const M = sim.m, S = sim.set, set = S.v * 1000 / (RT * T.mmpx);
    if (M.back > 0) { M.back -= dt; if (M.back <= 0) { M.w = 0; M.jam = 0; sim.tell('note', { say: 'The shafts turn inwards again.' }); } }
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * 0.05, 1.9); if (M.back > 0) M.stallT = 0;
    // the needle: what the motor gives, and the peak of each bite on top of it
    M.peak *= Math.exp(-dt * 5); M.vTip = M.w * RT * T.mmpx / 1000; M.amps = M.state === 'run' ? (0.22 + 0.62 * M.ir + 0.75 * M.peak) * T.kw * T.maxCurrent : 0;
    if (M.state === 'run' && (M.heat > 1 || M.stallT > 1.6)) sim.trip(M.heat > 1 ? 'heat' : 'stall');
    let hop = 0; for (const b of sim.rocks) if (b.x < 780 && b.x > 0 && b.y < SY - 60 && !b.rock.scroll) hop += b.rock.A; M.hop = hop / 120000; S.hold = M.hop > (M.held ? 0.7 : 0.95); M.held = S.hold; M.feedOk = (sim.jam || M.w > 0.6 * set) && !(M.back > 0);
    M.gap += clamp(S.gap / T.mmpx - M.gap, -16 * dt, 16 * dt); const k = Math.round(M.wear * 12);
    if (k !== M.wk) { M.wk = k; for (const b of M.rolls) { const sg = b.th[0].user.roll; for (let i = 0; i < NT; i++) hulls(i, sg, M.wear).forEach((h, j) => b.th[i * 2 + j].setVerts(h)); } }
    const J = sim.jam; if (J && M.state === 'run') { M.w = 0; M.peak = 0.9 + 0.25 * Math.sin(sim.time * 31); M.heat = Math.min(M.heat, 0.5); M.stallT = 0; }
    const trn = J ? J.p * 0.62 + (1 - J.p) * 0.012 * Math.sin(sim.time * 44) : 0, back = J ? (trn - (J.trn || 0)) / dt : 0; if (J) J.trn = trn;
    const sp = M.w * (M.back > 0 ? -1 : 1) - back, h = half(M.gap); M.a += sp * dt;
    for (const [i, b] of M.rolls.entries()) { const sg = i ? 1 : -1; b.vx = (CX + sg * h - b.x) / dt; b.vy = 0; b.w = -sg * sp; }
  }
  // Reverse: the shafts turn outwards for a moment, lift what sits between the teeth, and what they could not break is screwed away
  function reverse(sim) {
    const M = sim.m; if (sim.jam && M.state === 'run') { sim.jam.p = 1; sim.jam.hand = true; return true; } if (M.back > 0 || sim.fitT > 0) return false; if (M.state === 'trip' && M.timer > 1.5) return false; M.state = 'run'; M.tripWhy = null; M.heat = Math.min(M.heat, 0.4); M.stallT = 0; M.starting = false; M.w = 0; M.back = 1.5; sim.emit('start');
    for (const b of sim.rocks) if (b.x < 760 && b.y > SY - RT - 160 && b.y < SY + 150 && !b.rock.passed && (b.rock.steel || (b.rock.tries = (b.rock.tries || 0) + (b.rock.jamT > 0 ? 1 : 0)) > 1)) scroll(sim, b);
    return true;
  }
  function scroll(sim, b) { const r = b.rock; if (r.scroll) return; r.scroll = 1; r.sv = 60; b.mask = 0; b.cat = 0; b.gravityScale = 0; b.canSleep = false; sim.m.cnt.scroll++; sim.tell('scroll', { steel: r.steel }); }
  function after(sim, dt) {
    const M = sim.m, run01 = clamp(M.w / M.wR, 0, 1.6), [L, Rr] = M.rolls, tl = new Map(), tr = new Map(); M.ride = 0;
    for (const b of sim.rocks) { const r = b.rock; if (r.scroll) { carry(sim, b, dt); continue; } if (r.passed || r.up || r.held) continue;
      if (b.x < 5 && b.y > 200 && b.y < 640) { scroll(sim, b); continue; }        // rolled over the sill by itself
      if (Math.abs(b.y - SY) > RT + r.rad || b.x > 760) continue; for (const arb of b.touch) { const o = arb.A.body === b ? arb.B : arb.A; if (o.body !== L && o.body !== Rr) continue; const q = arb.pts[0], m = o.body === L ? tl : tr, e = m.get(b), tt = o.user.tooth; if (!e || (tt !== undefined) > (e.tooth !== undefined) || q.y > e.y) m.set(b, { x: q.x, y: q.y, tooth: tt }); } }
    if (M.w > 0.12 && !(M.back > 0) && M.state === 'run' && !sim.jam) {
      const done = new Set(); let jam = false;
      for (const [b0, cl] of tl) {
        if (b0.dead || done.has(b0)) continue; const prev = new Map([[b0, null]]); let q = [b0], end = null;
        for (let d = 0; d < 3 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tr.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || prev.has(o) || o.rock.scroll || o.rock.held) continue; prev.set(o, b); nq.push(o); } } q = nq; }
        if (!end) continue; if (sim.jamDue <= 0 && b0 === end && !b0.rock.eased && b0.rock.De > 330 * clamp(1 + sim.jamDue * 0.03, 0.6, 1) && !b0.rock.steel && !b0.rock.mat.soil) { sim.stick(b0, 'block', 'part', SAY); return; } const ch = []; for (let b = end; b; b = prev.get(b)) { ch.push(b); done.add(b); } const cr = tr.get(end), ang = Math.atan2(cr.y - cl.y, cr.x - cl.x), low = Math.max(cl.y, cr.y), st = ch.find(b => b.rock.steel);
        // it lies across the tips: the teeth cannot get hold of it. They scratch at it, and in the end it goes to the side
        if (low < SY - tipR(M.wear) * 0.86 && !st) { for (const b of ch) { const r = b.rock; if (r.steel) continue; M.ride++; r.riding = 0.3; r.rideT = (r.rideT || 0) + dt; r.rub = (r.rub || 0) + dt * run01 * 3; if (r.rub > 1) { r.rub = 0; sim.grindRock(b, tl.get(b) || cl, tr.get(b) || cr); break; } if (r.rideT > 11) scroll(sim, b); } continue; }
        if (st) { sim.emit('toggle', { x: st.x, y: st.y }); sim.emit('sparks', { x: cl.x, y: cl.y }); M.w = 0; M.peak = 1.4; M.wear = Math.min(1.1, M.wear + 0.02); sim.shake = 9; st.rock.jamT = 1; sim.trip('steel'); return; }
        let w = null, wF = Infinity; for (const b of ch) { if (sim.time - b.rock.born < 0.05) continue; const F = b.rock.mat.soil ? 1 : Rocks.Fcrit(b.rock, ang) * 0.42 * (1 + 0.45 * M.wear) * (b.rock.eased ? 0.35 : 1); if (F < wF) { wF = F; w = b; } } if (!w) continue; const r = w.rock; r.nipped = 2;
        if (r.mat.soil) { sim.crumble(w, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 1, 40); continue; }
        const u = wF / FAV; if (u > 1) { jam = true; M.jamB = w; r.jamT = (r.jamT || 0) + dt; M.w *= Math.exp(-dt * 30); M.peak = Math.max(M.peak, 1); if (sim.rng() < dt * 4) sim.emit('sparks', { x: cl.x, y: cl.y }); continue; }
        M.peak = Math.max(M.peak, 0.75 * u); r.crushT += dt * clamp((1 / u - 1) * 8 + 9, 9, 40) * (0.5 + 0.5 * run01); if (r.crushT > 0.3 && r.stage === 0 && r.De > 120) { r.stage = 1; sim.crackRock(w, ang); } if (r.crushT < 1) continue;
        snap(sim, w, cl.tooth !== undefined ? cl : cr, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, u);
      }
      M.jam = jam ? M.jam + dt : Math.max(0, M.jam - dt * 2);
      if (M.jam > 0.7) { M.jam = 0; M.cnt.jam++; if (M.jamB && !M.jamB.dead) sim.stick(M.jamB, 'block', 'part', SAY); }
    }
    for (const b of sim.rocks) if (b.x < 800 && b.vy < -650 && !b.rock.up) b.vy = -650;
    for (const b of sim.rocks) { const r = b.rock; if (b.x > 780 || r.passed || r.scroll || r.held || r.up) continue; const v = Math.abs(b.vx) + Math.abs(b.vy); r.lazy = v < 40 ? (r.lazy || 0) + dt : 0; if (r.lazy > 0.9 && M.w > 0.1) { r.lazy = 0.3; b.vx += (CX - b.x) * 0.3 + (sim.rng() - 0.5) * 90; b.vy -= 40 + sim.rng() * 70; } }
  }
  const SAY = ['A block has stopped the teeth. Press Reverse, or stop and use the pry bar.', 'A block has stopped the teeth. Press Reverse, or use the breaker.'];
  // a block that stands in the teeth and stops them: turned back a little it tips over, and then it is bitten
  const jamAt = (sim, kind, b) => sim.stick(b, 'block', 'part', SAY), sticky = (sim, kind) => kind === 'block' ? { De: 430, x: CX - 10, y: SY - 175 } : null;
  function jamPose(sim, J) { J.dx = J.dy = 0; const q = Math.sin(sim.time * 44) * (1 - J.p); J.ox = q * 1.5; J.oy = -J.p * 40 + q; J.oa = J.p * 1.05 + q * 0.01; if (sim.rng() < 0.02) sim.emit('grind', { x: J.b.x, y: J.b.y, mass: 0.5 }); }
  function jamFree(sim, J) { const b = J.b, x = b.x, y = b.y + b.rock.rad * 0.4; sim.m.w = sim.m.wR * 0.8; sim.m.jam = 0; sim.m.peak = 1.2; sim.emit('snap', { x, y, mass: b.rock.mass, mat: b.rock.mat.key }); sim.emit('split', { x, y, mass: 60, mat: b.rock.mat.key }); sim.shatter(b, 4, x, y, { fines: 0.02, kick: 150, spin: 3, lift: 0 }); }
  // the bite: the stone cracks where the tooth stands in it, in two, or three when it is long
  function snap(sim, b, at, x, y, u) {
    const M = sim.m, r = b.rock, g = M.gap * T.mmpx, big = r.De > 210, m = r.mass, K = clamp(Math.round(r.De / (g + 110)) + 1, 2, 4), mat = r.mat.key, sz = r.De; M.cnt.snap++;
    M.pendingJ += 0.22 * Rocks.bondJ(r.mat, m, r.De, r.De * 0.5) * T.slices; M.wear = Math.min(1.1, M.wear + m * sim.TLm / 1000 * (r.mat.ai + 0.02) / LIFE * 3.2);
    sim.shatter(b, K, lerp(at.x, x, 0.4), lerp(at.y, y, 0.4), { fines: 0.012, kick: big ? 110 : 50, spin: 3, lift: 0, dust: 0.2 });
    if (big) { M.w *= 1 - 0.3 * u; M.peak = Math.max(M.peak, 0.5 + 0.7 * u); sim.emit('snap', { x: at.x, y: at.y, mass: m, size: sz, mat }); sim.emit('split', { x: at.x, y: at.y, mass: Math.min(m, 60), size: sz, mat }); sim.shake = Math.max(sim.shake || 0, Math.min(3.2, 0.6 + m / 60)); }
  }
  // along the screw: over the left shaft at the height of the tips, down the chute, into the skip
  function carry(sim, b, dt) {
    const r = b.rock, M = sim.m; if (r.scroll === 3) return; if (r.scroll === 1) {
      const top = SY - RT - r.rad * 0.85 - 6; r.sv = Math.min(230, r.sv + 260 * dt); b.vx = -r.sv; b.vy = clamp((top - b.y) * 5, -420, 420); b.w = -r.sv / Math.max(20, r.rad) * 0.5; if (b.y > top + 60) b.vx *= 0.25; if (b.x < 40) r.scroll = 2; return; }
    const line = 403 + (25 - b.x) * 0.558 - r.rad * 0.95; if (b.x > SKIP.x0 + 90 && b.x > -205) { r.sv += 620 * dt; b.vx = -r.sv * 0.87; b.vy = clamp((line - b.y) * 9 + r.sv * 0.49, -500, 900); b.w = -r.sv / Math.max(20, r.rad); }
    else { b.vx += (((SKIP.x0 + SKIP.x1) / 2 - b.x) * 3 - b.vx) * Math.min(1, dt * 6); b.vy += sim.g * dt; const n = M.skipN, rest = SKIP.y1 - 26 - Math.min(r.rad, 60) - Math.min(3, n) * 34; if (b.y > rest) { b.y = rest; b.x = (SKIP.x0 + SKIP.x1) / 2 + (n % 2 ? 26 : -24); b.vx = b.vy = b.w = 0; r.scroll = 3; M.skipN++; sim.world.remove(b); sim.emit('impact', { x: b.x, y: b.y, v: 5, m: Math.min(60, r.mass), steel: true, mat: r.mat.key });
      // the skip is emptied from the bottom as it fills, so it never runs over
      const S = sim.rocks.filter(q => q.rock.scroll === 3); if (S.length > 4) { const o = S[0]; sim.removeRock(o); M.skipN--; if (!o.rock.steel) sim.rejKg = (sim.rejKg || 0) + o.rock.mass; for (const q of S) if (q !== o) q.y = Math.min(q.y + 34, SKIP.y1 - 26 - Math.min(q.rock.rad, 60)); } } }
  }
  function grain(sim, p, dt) { if (p.x < 30 && p.y > 330 && p.y < 500 && !p.passed) p.vx += 900 * dt; }
  function info(sim) { const M = sim.m; return { amps: M.amps, speed: M.vTip || 0, wear: M.wear, hop: M.hop, ride: M.ride || 0 }; }
  function newTeeth(sim) { sim.m.wear = 0; }
  function quality(sim) { if (sim.winKg < 20) return 0.7; return clamp((sim.under(250) - 0.5) / 0.4, 0, 1); }
  function auto(sim) { const M = sim.m; return Math.min(clamp((0.8 - sim.lv) * 70, -40, 16), clamp((0.95 - sim.avgLoad) * 90, -60, 16)) - (M.heat > 0.4 ? 60 : 0); }
  const sound = (sim) => { const M = sim.m, u = clamp((M.vTip || 0) / V0, 0, 1.6), l = clamp(M.peak || 0, 0, 1.2); return { g: 0.025 * u + 0.08 * l, f: 170 + 90 * u + 120 * l, l: Math.max(1, NT * 2 * M.w / TAU), o: 46 + 22 * u - 10 * l, og: 0.035 * u + 0.03 * l }; };

  // ============ the picture (called only with a screen; X: what bench_draw.js lends out) ============
  function art(X) {
    const { rgb, mixc, lin, poly, nut, slab, pocketBox, cut, plates, bar } = X, BX = { x: -380, y: -210, w: 1480, h: 1480 };
    const IN = [[-70, -80], [-70, 130], [-95, 300], [-95, 960], [60, 1075], [60, 1092], [602, 1092], [602, 1075], [755, 960], [755, 640], [712, 560], [690, 470], [638, 398], [790, 146], [790, -80]];
    function back(g) {
      if (X.on) X.Look.concrete(g, -230, 60, 1086, 1130); else { g.fillStyle = '#77736b'; g.fillRect(-230, 1086, 290, 44); }
      X.wall(g, IN, -80, 1092, { sun: [120, 600], more: (q) => { q.fillStyle = lin(q, CX - 200, 0, CX + 200, 0, [0, 'rgba(226,218,200,0)'], [0.5, 'rgba(226,218,200,.2)'], [1, 'rgba(226,218,200,0)']); q.fillRect(CX - 200, -80, 400, 1172); for (const s of [-1, 1]) X.shadow(q, CX + s * half(46) + 18, SY + 30, RB * 0.9, RT * 1.16, 0.72); } });
      // the chute to the skip: its far side
      const P = mixc(X.paint(T), [30, 34, 44], 0.3), ch = [[-128, 96], [-60, 96], [25, 403], [-215, 537], [-215, 300]]; slab(g, ch, P, { w: 8 });
      X.pocket(g, [[-112, 128], [-74, 128], [-8, 384], [-104, 440]], [70, 76, 86], 22); X.pocket(g, [[-202, 310], [-142, 214], [-126, 450], [-202, 494]], [70, 76, 86], 22); for (const y of [340, 400, 460]) nut(g, -122 + (y - 340) * 0.09, y, 5.5);
      X.pit(g);
      // skip: legs and the inside
      for (const x of [SKIP.x0 + 16, SKIP.x1 - 30]) bar(g, x, SKIP.y1, 16, 1130 - SKIP.y1, [92, 98, 108], true);
      g.fillStyle = X.on ? lin(g, 0, SKIP.y0, 0, SKIP.y1, [0, '#4a5058'], [1, '#181a20']) : '#3b3e42'; g.fillRect(SKIP.x0 - 4, SKIP.y0 + 48, SKIP.x1 - SKIP.x0 + 8, 60); bar(g, SKIP.x0 - 10, SKIP.y0 + 42, SKIP.x1 - SKIP.x0 + 20, 9, [150, 112, 30]);
    }
    function front(g) {
      const P = X.paint(T), ru = T.rust;
      const body = [[800, 156], [1100, 156], [1100, 1090], [602, 1090], [602, 1075], [755, 960], [755, 640], [712, 560], [690, 470], [638, 398], [786, 156]]; slab(g, body, P, { w: 12 });
      for (const [y0, y1, x0] of [[210, 340, 830], [374, 500, 800], [534, 660, 830], [694, 820, 830], [854, 980, 830]]) for (const [a, b] of [[x0, 950], [980, 1086]]) pocketBox(g, a, y0, b, y1, P);
      const left = [[-70, -80], [-70, 130], [-128, 130], [-128, -80]]; slab(g, left, P, { w: 8 });
      const low = [[25, 403], [-30, 474], [-52, 560], [-95, 640], [-95, 960], [60, 1075], [60, 1090], [-60, 1090], [-172, 990], [-172, 518]]; slab(g, low, P, { w: 11 }); for (const [y0, y1] of [[660, 790], [822, 952]]) pocketBox(g, -162, y0, -132, y1, P, 7);
      cut(g, [[790, 146], [638, 398], [690, 470], [712, 560], [755, 640], [755, 960], [602, 1075]], 30); cut(g, [[60, 1075], [-95, 960], [-95, 640], [-52, 560], [-30, 474], [25, 403]], 30);
      // the chute: a plate with an edge, bright where the stones slide
      poly(g, [[30, 396], [36, 412], [-212, 550], [-220, 534]]); g.fillStyle = X.on ? lin(g, 0, 396, 10, 420, [0, '#e6e4dc'], [0.4, '#8b8f94'], [1, '#3b3f46']) : '#8d908f'; g.fill(); g.strokeStyle = 'rgba(8,10,18,.7)'; g.lineWidth = 2; g.stroke();
      plates(g, [-70, 130], [-70, -80], 15); plates(g, [790, 146], [638, 398], 17, 3); plates(g, [638, 398], [690, 470], 13, 1); plates(g, [690, 470], [712, 560], 13, 1); plates(g, [712, 560], [755, 640], 13, 1); plates(g, [-95, 640], [-52, 560], 13, 1); plates(g, [-52, 560], [-30, 474], 13, 1); plates(g, [-95, 960], [-95, 640], 13); plates(g, [755, 640], [755, 960], 13); plates(g, [60, 1075], [-95, 960], 15); plates(g, [755, 960], [602, 1075], 15);
      for (let y = -50; y < 110; y += 74) nut(g, -106, y, 7, ru); for (const [x, y] of [[772, 420], [776, 520], [802, 677], [802, 837], [802, 985]]) nut(g, x, y, 10, ru); X.foot(g, 612, 1100, 1090, P, ru, [660, 720, 830, 890, 1000, 1060], [800, 170]); X.chips(g, [810, 176], [1090, 176], 11, 5); X.chips(g, [-164, 540], [-164, 960], 7, 17); for (let y = 550; y < 640; y += 60) nut(g, -147, y, 6.5, ru);
      X.plate(g, 836, 224, 0.56, [T.name, `${T.kw} kW · 2 shafts`, 'Feed 640 mm', `${T.weight} t · built ${T.year}`]); X.button(g, 990, 226, 0.56); X.stripes(g, 800, 156, 1100, 170);
    }
    function skipFront(g) { const S = SKIP, c = X.on ? [222, 168, 34] : [190, 146, 40]; slab(g, [[S.x0 - 6, S.y0 + 74], [S.x1 + 6, S.y0 + 74], [S.x1 - 8, S.y1 + 8], [S.x0 + 8, S.y1 + 8]], c, { w: 8 }); bar(g, S.x0 - 12, S.y0 + 64, S.x1 - S.x0 + 24, 14, c); for (const x of [S.x0 + 34, (S.x0 + S.x1) / 2, S.x1 - 34]) bar(g, x - 5, S.y0 + 80, 10, S.y1 - S.y0 - 78, c, true); }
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
    return { BX, storey: { id: 'gyr', up: true }, lit: [200, 130, 1200, 1180], back, front,
      behind(g, sim) { const M = sim.m, n = RT + 8; for (const [i, b] of M.rolls.entries()) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); X.part('shaft' + i, String(M.wk), -n, -n, n * 2, n * 2, (c) => shaft(c, i ? 1 : -1, M.wear), { finish: false }); g.restore(); X.sheen(b.x, b.y, RB); } },
      before() {},
      over(g, sim) { const M = sim.m; X.part('skip', '', SKIP.x0 - 20, SKIP.y0 + 40, SKIP.x1 - SKIP.x0 + 40, SKIP.y1 - SKIP.y0 - 20, skipFront);
        // a lamp on the wall: green forwards, amber in reverse, red when it has tripped
        const c = M.state === 'trip' ? '#ff4a30' : M.back > 0 ? '#ffb52e' : M.state === 'run' ? '#7dea62' : '#5a5f66', on = M.state !== 'trip' && !(M.back > 0) || sim.time * 3 % 1 < 0.6; g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(-99, -112, 19, 0, TAU); g.fill(); g.fillStyle = on ? c : '#3a3d43'; g.beginPath(); g.arc(-99, -112, 14, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(-103, -117, 4, 0, TAU); g.fill(); } };
  }
  return { art, sound, T, HOUSE, OUT_Y, SKIP, home: { x: 330, y: 200 }, layout, inside, build, drive, after, grain, info, reverse, newTeeth, quality, auto, tooth, free: reverse, soft: true, defaults: { feed: 260, v: 0.7, gap: 100 }, sliders: [['feed', 0, 420], ['v', 0.4, 1.4], ['gap', 60, 160]], jamFind() {}, jamAt, sticky, wearOut: (sim) => { sim.m.wear = 1; }, out: [5, 150], full: [{ n: 11, x0: 90, x1: 600, y0: 40, y1: 370, mm: [150, 430], ok: (x, y, r) => y < 372 - r * 0.6 - Math.abs(x - CX) * 0.25 }], jamPose, jamFree, mouth: { x0: -60, x1: 780, y: 300 }, deep: [330, 480], bareFeed: 170, feedMin: 40,
    keep: (sim) => ({ wear: +sim.m.wear.toFixed(3) }), worn: (sim) => sim.m.wear, level: (sim) => sim.m.hop || 0 };
})();
if (typeof Stations !== 'undefined') Stations.add({ id: 'sizer', name: 'Twin-shaft sizer', short: 'Sizer', kind: 'line', blurb: 'Two slow shafts with huge teeth bite big blocks in half. Little dust, great force.',
  owned: (s) => !!(s.up && s.up.sizer), KIT: MachineSim.KIT, RATE: { block: 0.45, steel: 0.15, trip: 0.05 }, make: (s, o = {}) => new MachineSim(s, { ...o, machine: Sizer }),
  ui: { views: { Machine: [-220, -150, 930, 1222], Teeth: [-90, 130, 760, 860], Plant: [-1700, -900, 2300, 1330] },
    rows: (m) => [m.feedRow('Feeder', 20), { id: 'v', lab: 'Shaft speed', min: 0.4, max: 1.4, step: 0.1, get: () => m.set.v, set: (v) => { m.set.v = clamp(v, 0.4, 1.4); }, show: (v) => `${v.toFixed(1)} m/s` },
      { id: 'gap', lab: 'Tooth gap', min: 60, max: 160, step: 10, get: () => m.gap('gap'), set: (v) => m.setGap('gap', v), show: (v) => `${Math.round(v)} mm` }],
    btns: (m) => [m.goBtn(), { t: 'Reverse', small: 'clear a jam', cls: () => m.m.state === 'trip' ? 'call' : '', on: () => Sizer.reverse(m) ? 'The shafts turn back and let go.' : ['Give it a moment first.', 'warn'] }, { t: 'New teeth', small: 'both shafts', on: () => m.change(() => Sizer.newTeeth(m), 'New teeth on both shafts.') }, m.loadBtn()],
    gauges: (m) => [{ lab: 'Torque', get: () => m.load, max: 1.6, hot: 1.15 }, { lab: 'Hopper', get: () => m.level, max: 1.2, band: [0.25, 0.9], hot: 0.98 }, { lab: 'Output', sub: () => `${Math.round(m.tphNow)} t/h`, get: () => m.tphNow / 800, max: 1 }, { lab: 'Teeth', get: () => clamp(1 - m.m.wear, 0, 1), max: 1, band: [0.15, 1] }],
    tip: (m) => { const jt = m.jamTip(); if (jt) return jt; const M = m.m; if (M.state === 'trip') return [M.tripWhy === 'steel' ? 'Steel between the teeth! Press Reverse to lift it out.' : 'A stone too strong for the teeth. Press Reverse to let it go.', 'bad']; if (M.back > 0) return ['The shafts turn back and let go. What they cannot break goes to the skip.', 'warn']; if (M.state === 'stop') return ['Press Start and watch the teeth bite.', '']; if (M.wear > 0.95) return ['The teeth are worn down. Fit new teeth.', 'bad']; 
      if (M.held) return ['The hopper is full. The feeder waits.', '']; if (m.rocks.some(b => b.rock.scroll === 1)) return ['Too big or too strong: the teeth carry it to the skip.', '']; if (m.lv < 0.2) return ['The teeth are waiting for stone. Feed more.', '']; if (M.wear > 0.7) return ['Blunt teeth grip badly. Think about a new set.', 'warn']; return m.zone > 0.6 ? ['Well fed! This pays best.', ''] : ['It bites well.', '']; },
    help: ['Two slow shafts bite big blocks and snap them. Small stone falls straight through.', 'A block can stop the teeth. Press Reverse, or stop the machine and use the pry bar or the chain.', 'A full hopper pays best. Steel and stone it cannot break go to the skip on the left.'] } });
