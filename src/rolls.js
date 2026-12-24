'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   rolls.js — four-roll crusher: a toothed pair on top breaks the
   stone coarsely and drops it straight into a finer pair that
   breaks it again.
   A pair can only take a stone it can grip: the angle between the
   roll and the stone where they touch must be smaller than the
   friction (and the teeth) can hold. A bigger stone rides on top
   and is only worn down by the teeth.
   The right roll of each pair is held by a hydraulic spring: a
   stone (or steel) that needs more force pushes it back and goes
   through. So this machine is for soft and medium rock.
   ============================================================ */
const Rolls = (() => {
  const T = { id: 'rolls', name: 'DR-4×660', title: 'Four-roll crusher', mmpx: 2.2, slices: 1.6, kw: 150, weight: 19, year: 2024, rust: 0.05, paint: [[34, 104, 112], [20, 70, 78]],
    feeder: 3600, feedMm: [60, 300, 150], loadA: 0.78e6, maxCurrent: 1.72, cap: 250 };
  const CX = 330, V0 = 1.5, VR = 2.6;                      // m/s at the roll face: as delivered, and the fastest
  // id, height of the shafts, radius of the body, height and number of teeth, nip angle it can hold (degrees), spring force (kN per slice)
  const PAIR = [{ y: 430, R: 150, h: 24, n: 10, nip: 33, F: 150e3, life: 26000 }, { y: 830, R: 150, h: 9, n: 26, nip: 27, F: 52e3, life: 22000 }];
  const HOUSE = [[-70, -80], [-70, 150], [-95, 292], [-95, 960], [60, 1075], [10, 1090], [10, 1200], [566, 1200], [566, 1075], [602, 1075], [755, 960], [755, 292], [730, 190], [766, 140], [766, -80]], OUT_Y = 1072;
  const v2 = (p) => p.map(([x, y]) => ({ x, y }));
  function layout(G) { G.FEED.x0 = 772; G.FEED.y0 = 134; G.BELT_X0 = 110; G.BELT_X1 = 566; }
  function inside(sim, x, y) { if (y > 292 && y < 960 && x > -125 && x < 785) return true; let c = false; for (let i = 0, j = HOUSE.length - 1; i < HOUSE.length; j = i++) { const [xi, yi] = HOUSE[i], [xj, yj] = HOUSE[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c || (x > 755 && x < 800 && y < 160 && y > -500) || (x > -90 && y <= -80 && y > -500 && x < 800); }
  const half = (P, gapPx) => (2 * P.R + P.h + gapPx) / 2;    // the gap is from the tips of one roll to the body of the other
  function toothPoly(P, i, off, w) { const a = (i + off) / P.n * TAU, H = P.R + P.h * (1 - 0.8 * w), da = TAU / P.n, b = [[-0.3, P.R - 6], [-0.1 - 0.05 * w, H], [0.08 + 0.09 * w, H], [0.3, P.R - 6]]; return b.map(([t, r]) => ({ x: r * Math.cos(a + t * da), y: r * Math.sin(a + t * da) })); }
  function build(sim) {
    const M = sim.m, W = sim.world, mm = T.mmpx;
    M.wR = V0 * 1000 / (150 * mm); M.T0 = T.kw * 1000 / (VR * 1000 / (150 * mm)); M.I = 2600; M.vib = 0; M.cnt = { nip: 0, ride: 0, spring: 0 };
    M.pairs = PAIR.map((P, k) => {
      const p = { P, k, open: 0, ov: 0, wear: 0, cake: 0, ride: 0, gap: 0, a: 0, rolls: [] };
      for (const sg of [-1, 1]) { const b = new Phys.Body(Phys.KINEMATIC, CX + sg * half(P, 40), P.y, 0); b.tag = 'roll'; const u = { roll: sg, pair: k }, o = { friction: 0.62, restitution: 0.05, tag: 'roll', user: u }, big = P.h > 15, n = big ? 26 : 32, r = big ? P.R : P.R + P.h * 0.6;
        b.addShape(Array.from({ length: n }, (_, i) => ({ x: r * Math.cos(i / n * TAU), y: r * Math.sin(i / n * TAU) })), o); if (big) for (let i = 0; i < P.n; i++) b.addShape(toothPoly(P, i, sg > 0 ? 0.5 : 0, 0), o); W.add(b); p.rolls.push(b); }
      return p; });
    const hs = new Phys.Body(Phys.STATIC); hs.tag = 'house'; const o = { friction: 0.35, restitution: 0.12, tag: 'liner' };
    for (const p of [ [[-70, -80], [-70, 150], [-150, 150], [-150, -80]], [[-70, 150], [40, 296], [16, 316], [-150, 200]], [[766, 140], [622, 290], [646, 312], [790, 200]],          // hopper
      [[-95, 292], [-95, 960], [-170, 960], [-170, 292]], [[755, 292], [755, 960], [830, 960], [830, 292]], [[-150, 190], [-60, 270], [-95, 300], [-170, 300]], [[790, 190], [710, 262], [755, 300], [830, 300]],
      [[-95, 590], [72, 706], [60, 726], [-95, 660]], [[755, 590], [592, 706], [604, 726], [755, 660]],                                                                        // plates that lead the stone to the lower pair
      [[-95, 960], [60, 1075], [40, 1090], [-170, 1090]], [[755, 960], [602, 1075], [622, 1100], [830, 1090]], [[566, 1075], [640, 1075], [640, 1200], [566, 1200]] ]) hs.addShape(v2(p), o);
    W.add(hs); setGaps(sim, true);
  }
  function setGaps(sim, snap) { sim.m.pairs.forEach((p, i) => { p.want = sim.set[i ? 'gap2' : 'gap1'] / T.mmpx; if (snap) p.gap = p.want; }); }
  function drive(sim, dt) {
    const M = sim.m, S = sim.set, set = S.v * 1000 / (150 * T.mmpx) * (M.back > 0 ? 0.5 : 1);
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * 0.06, 1.9); M.vRoll = M.w * 150 * T.mmpx / 1000; M.amps = M.state === 'run' ? (0.26 + 0.74 * M.ir) * T.kw * T.maxCurrent : 0;
    if (M.back > 0) { M.back -= dt; if (M.back <= 0) sim.tell('note', { say: 'Rolls turn inwards again.' }); }
    if (M.state === 'run' && (M.heat > 1 || M.stallT > 1.5)) sim.trip(M.heat > 1 ? 'heat' : 'stall');
    // the hopper over the rolls is full: the feeder waits
    let hop = 0, mid = 0; for (const b of sim.rocks) if (b.x < 760) { if (b.y < PAIR[0].y - 60) hop += b.rock.A; else if (b.y > PAIR[0].y + 60 && b.y < PAIR[1].y) mid += b.rock.A; } M.mid = mid / 60000; M.hop = Math.max(hop / 90000, M.mid); S.hold = M.hop > (M.held ? 0.7 : 0.9); M.held = S.hold;
    M.feedOk = M.w > 0.8 * set && !(M.back > 0); setGaps(sim);
    for (const p of M.pairs) {
      const P = p.P; p.gap += clamp(p.want - p.gap, -30 * dt, 30 * dt); if (p.ov > 0) { p.open = Math.min(42, p.open + p.ov * dt); p.ov = 0; } else p.open = Math.max(0, p.open - (p.open > 25 ? 60 : 34) * dt);
      const h = half(P, p.gap), sp = M.w * (M.back > 0 ? -1 : 1) * (p.k ? 1.06 : 1);
      p.a += sp * dt; for (const [i, b] of p.rolls.entries()) { const sg = i ? 1 : -1, x = CX + sg * h + (i ? p.open : 0); b.vx = (x - b.x) / dt; b.vy = 0; b.w = -sg * sp; }
    }
  }
  // stones between the two rolls of a pair, straight or through each other
  function after(sim, dt) {
    const M = sim.m; if (M.w < 0.15) return; const run01 = clamp(M.w / M.wR, 0, 1.3);
    for (const p of M.pairs) {
      const P = p.P, [L, Rr] = p.rolls, tl = new Map(), tr = new Map(), crit = (P.nip - 9 * p.cake - 5 * p.wear) * Math.PI / 180; p.ride = 0;
      for (const b of sim.rocks) { if (Math.abs(b.y - P.y) > P.R * 1.7) continue; for (const arb of b.touch) { const o = arb.A.body === b ? arb.B : arb.A; if (o.body === L || o.body === Rr) { const q = arb.pts[0], m = o.body === L ? tl : tr, e = m.get(b); if (!e || q.y > e.y) m.set(b, { x: q.x, y: q.y, tooth: undefined }); } } }
      const done = new Set();
      for (const [b0, cl] of tl) {
        if (b0.dead || done.has(b0)) continue; const prev = new Map([[b0, null]]); let q = [b0], end = null;
        for (let d = 0; d < 3 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tr.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || prev.has(o)) continue; prev.set(o, b); nq.push(o); } } q = nq; }
        if (!end) continue; const ch = []; for (let b = end; b; b = prev.get(b)) { ch.push(b); done.add(b); } const cr = tr.get(end), ang = Math.atan2(cr.y - cl.y, cr.x - cl.x);
        // the nip angle: how far above the shafts the rolls touch it
        const na = (Math.asin(clamp((P.y - cl.y) / Math.max(P.R, Math.hypot(cl.x - L.x, cl.y - L.y)), -1, 1)) + Math.asin(clamp((P.y - cr.y) / Math.max(P.R, Math.hypot(cr.x - Rr.x, cr.y - Rr.y)), -1, 1))) / 2;
        const steel = ch.find(b => b.rock.steel);
        if (na > crit) {   // too steep: it rides on top, turning, and the teeth pick at it
          for (const b of ch) { const r = b.rock; if (r.steel) continue; p.ride++; M.cnt.ride += dt; r.riding = 0.3; if (r.mat.soil) { sim.crumble(b, b.x, b.y, 0.6, 20); break; } r.rub = (r.rub || 0) + dt * run01 * (P.h > 15 ? 5 : 2.4) * (4 / (r.mat.is50 + 1.5)) * (1 - 0.6 * p.wear); if (r.rub > 1) { r.rub = 0; for (let k = 0; k < (P.h > 15 ? 2 : 1) && !b.dead; k++) sim.grindRock(b, tl.get(b) || cl, tr.get(b) || cr); wear(sim, p, r.mass * 0.05, r.mat.ai); break; } if (sim.rng() < dt * 5) { b.vy -= 90; b.w += (sim.rng() - 0.5) * 3; } }
          continue;
        }
        if (steel) { p.ov = 340; if (!steel.rock.told) { steel.rock.told = 1; sim.tell('steelPass'); sim.emit('toggle', { x: steel.x, y: steel.y }); p.wear = Math.min(1.1, p.wear + 0.03); } if (sim.rng() < dt * 14) sim.emit('sparks', { x: steel.x, y: steel.y }); M.pendingJ += 9000 * dt * T.slices; for (const b of ch) if (b.vy < 200) b.vy += 1400 * dt; continue; }
        let w = null, wF = Infinity; for (const b of ch) { if (sim.time - b.rock.born < 0.07) continue; const F = b.rock.mat.soil ? 1 : Rocks.Fcrit(b.rock, ang) * (P.h > 15 ? 0.55 : 0.8) * (1 + 0.5 * p.wear); if (F < wF) { wF = F; w = b; } } if (!w) continue; const r = w.rock; r.nipped = 2;
        if (r.mat.soil) { p.cake = Math.min(1, p.cake + r.mass * 0.006); sim.crumble(w, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 1, 40); continue; }
        if (wF > P.F) {   // harder than the spring can hold: the roll goes back
          p.ov = Math.max(p.ov, 70 + 160 * (wF / P.F - 1)); M.cnt.spring += dt; r.crushT += dt * 1.6 * run01; M.pendingJ += 5000 * dt * T.slices; wear(sim, p, r.mass * dt * 1.2, r.mat.ai); if (sim.rng() < dt * 5) sim.emit('grind', { x: cl.x, y: cl.y, mass: 0.3 }); if (r.crushT < 1) continue;
        } else r.crushT += dt * run01 * clamp((P.F / wF - 1) * 14 + 7, 7, 45);
        if (r.crushT > 0.4 && r.stage === 0 && r.De > 110) { r.stage = 1; sim.crackRock(w, ang); }
        if (r.crushT < 1) continue;
        const g = (p.gap + p.open) * T.mmpx, K = clamp(Math.round(0.9 + r.De / Math.max(20, g) * 1.15), 2, 6); M.cnt.nip++; M.pendingJ += 0.6 * Rocks.bondJ(r.mat, r.mass, r.De, r.De * 0.5) * T.slices; wear(sim, p, r.mass, r.mat.ai);
        sim.shatter(w, K, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, { fines: 0.012 + 0.008 * (p.k ? 1 : 0), kick: 45, spin: 2, lift: 0, dust: 0.3 });
      }
      p.cake = Math.max(0, p.cake - dt * 0.012 * run01);   // the scrapers keep at it
    }
    // nothing lies still on the plates: the whole machine shakes a little
    for (const b of sim.rocks) if (b.x < 755 && !b.rock.passed) { const v = Math.abs(b.vx) + Math.abs(b.vy); b.rock.lazy = v < 40 ? (b.rock.lazy || 0) + dt : 0; if (b.rock.lazy > 0.8) { b.rock.lazy = 0.3; b.vx += (CX - b.x) * 0.35 + (sim.rng() - 0.5) * 90; b.vy -= 40 + sim.rng() * 70; } }
  }
  function wear(sim, p, kg, ai) { p.wear = Math.min(1.1, p.wear + kg * sim.TLm / 1000 * (ai + 0.012) / (p.P.life * 0.56) * 2.2); }
  // grains go through; the lower pair knocks the biggest of them smaller
  function grain(sim, p, dt) {
    for (const q of sim.m.pairs) { const P = q.P; if (Math.abs(p.y - P.y) > 14 || p['n' + q.k]) continue; const L = q.rolls[0].x + P.R, g = (q.gap + q.open + P.h * 0.5) * T.mmpx; if (Math.abs(p.x - L) > g / T.mmpx + 40) continue; p['n' + q.k] = 1; if (p.soil) { q.cake = Math.min(1, q.cake + p.kg * 0.006); continue; } if (p.size > g * 0.85 && !p.mat.steel) { sim.m.pendingJ += 0.6 * Rocks.bondJ(p.mat, p.kg, p.size, p.size * 0.6) * T.slices; p.size = g * (0.35 + 0.5 * sim.rng()); p.r = clamp(p.size / T.mmpx * 0.5, 0.8, 5.5); wear(sim, q, p.kg, p.mat.ai); if (sim.rng() < 0.2) sim.emit('dust', { x: p.x, y: p.y, amount: 0.05, mat: p.mat.key }); } }
    void dt;
  }
  function info(sim) { const M = sim.m; return { amps: M.amps, ampsMax: T.kw * T.maxCurrent, speed: M.vRoll || 0, speedMax: VR, wear: Math.max(...M.pairs.map(p => p.wear)), ride: M.pairs.map(p => p.ride), cake: Math.max(...M.pairs.map(p => p.cake)), hop: M.hop }; }
  function newTeeth(sim) { for (const p of sim.m.pairs) p.wear = p.cake = 0; }
  const nipMax = (k, gapMm) => { const P = PAIR[k], R = (P.R + P.h / 2) * T.mmpx; return 2 * ((R + gapMm / 2) / Math.cos(P.nip * Math.PI / 180) - R); };   // the biggest stone a pair can grip
  const sound = (sim) => { const M = sim.m, u = clamp((M.vRoll || 0) / V0, 0, 1.6), l = clamp(M.power / (T.kw * 1000), 0, 1.5); return { g: 0.02 * u + 0.05 * l, f: 240 + 120 * u, l: Math.max(1, 10 * M.w / TAU), o: 58 + 34 * u, og: 0.03 * u }; };

  // ============ the picture (called only with a screen; X: what render.js lends out) ============
  function art(X) {
    const { off, painted, bolt, tex, rgb, mixc } = X, BX = { x: -300, y: -210, w: 1400, h: 1480 }, spr = {};
    const poly = (g, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); }, noise = (g) => g.createPattern(tex.noise, 'repeat');
    const shade = (g, x0, y0, x1, y1, a0, a1) => { const c = g.createLinearGradient(x0, y0, x1, y1); c.addColorStop(0, `rgba(8,10,18,${a0})`); c.addColorStop(1, `rgba(8,10,18,${a1})`); return c; };
    function plate(g, ax, ay, bx, by, th, n) {
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), k = n || Math.max(1, Math.round(L / 110)); g.save(); g.translate(ax, ay); g.rotate(Math.atan2(dy, dx));
      for (let i = 0; i < k; i++) { const x = i * L / k, w = L / k - 3, c = g.createLinearGradient(0, 0, 0, -th); c.addColorStop(0, '#a9a69e'); c.addColorStop(0.22, '#7f7e7a'); c.addColorStop(1, '#4a4a4a'); g.fillStyle = c; g.fillRect(x + 1, -th, w, th); g.fillStyle = noise(g); g.fillRect(x + 1, -th, w, th); g.fillStyle = 'rgba(255,250,236,.4)'; g.fillRect(x + 2, -1.8, w - 2, 1.8); g.fillStyle = 'rgba(20,16,14,.6)'; g.fillRect(x + w, -th, 3, th); bolt(g, x + w / 2, -th / 2, Math.min(4.6, th * 0.3)); } g.restore();
    }
    function back(sim, k) {
      const c = off(BX.w * k, BX.h * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -BX.x * k, -BX.y * k);
      X.Look.concrete(g, -230, 60, 1086, 1130);
      const IN = [[-70, -80], [-70, 150], [-95, 292], [-95, 960], [60, 1075], [60, 1090], [602, 1090], [602, 1075], [755, 960], [755, 292], [766, 140], [766, -80]];
      painted(g, IN.map(p => p.slice()), [68, 72, 76], 0.8, 0.12); g.save(); poly(g, IN); g.clip();
      for (let y = -60, j = 0; y < 1090; y += 128, j++) { g.fillStyle = 'rgba(6,8,12,.42)'; g.fillRect(-100, y, 880, 3); g.fillStyle = 'rgba(255,250,236,.08)'; g.fillRect(-100, y + 3, 880, 2); for (let x = -90 + (j % 2) * 74; x < 760; x += 148) { g.fillStyle = 'rgba(6,8,12,.36)'; g.fillRect(x, y, 3, 128); for (const [a, b] of [[22, 26], [126, 26], [22, 104], [126, 104]]) bolt(g, x + a, y + b, 4); } }
      // slots in the far wall where the shafts of the right rolls slide
      for (const P of PAIR) { const x = CX + half(P, 40); g.fillStyle = '#0c0e12'; g.beginPath(); g.roundRect(x - 60, P.y - 46, 190, 92, 14); g.fill(); g.strokeStyle = 'rgba(255,250,236,.14)'; g.lineWidth = 3; g.stroke(); }
      const s = g.createLinearGradient(CX - 170, 0, CX + 170, 0); s.addColorStop(0, 'rgba(214,204,184,0)'); s.addColorStop(0.5, 'rgba(214,204,184,.2)'); s.addColorStop(1, 'rgba(214,204,184,0)'); g.fillStyle = s; g.fillRect(CX - 170, 160, 340, 930);
      g.fillStyle = shade(g, 0, -40, 0, 1090, 0, 0.6); g.fillRect(-110, -90, 900, 1200); g.fillStyle = shade(g, -95, 0, 50, 0, 0.5, 0); g.fillRect(-95, 292, 150, 800);
      for (const P of PAIR) for (const sg of [-1, 1]) { const x = CX + sg * half(P, 40) + 14, y = P.y + 24, r = g.createRadialGradient(x, y, P.R * 0.8, x, y, P.R * 1.35); r.addColorStop(0, 'rgba(6,8,14,.7)'); r.addColorStop(1, 'rgba(6,8,14,0)'); g.fillStyle = r; g.beginPath(); g.arc(x, y, P.R * 1.35, 0, TAU); g.fill(); }
      g.restore(); X.Look.pit(g); X.Look.finish(c, k, { light: 0, rimA: 0.35 }); return c;
    }
    function front(sim, k) {
      const c = off(BX.w * k, BX.h * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -BX.x * k, -BX.y * k); const P = T.paint[0], D = T.paint[1];
      const ribs = (poly2, x0, x1, ys) => { g.save(); poly(g, poly2); g.clip(); for (const y of ys) { const s = g.createLinearGradient(0, y + 14, 0, y + 46); s.addColorStop(0, 'rgba(12,14,24,.42)'); s.addColorStop(1, 'rgba(12,14,24,0)'); g.fillStyle = s; g.fillRect(x0, y + 14, x1 - x0, 32); g.fillStyle = 'rgba(12,14,24,.16)'; g.fillRect(x0, y, x1 - x0, 14); g.fillStyle = 'rgba(255,244,218,.4)'; g.fillRect(x0, y - 3, x1 - x0, 4); } g.restore(); };
      // right: the welded body under the feeder, with the hydraulic springs in it
      const body = [[772, 156], [1100, 156], [1100, 1090], [602, 1090], [602, 1075], [755, 960], [755, 292], [622, 292], [766, 140]]; painted(g, body, P, 1, T.rust); ribs(body, 600, 1100, [330, 560, 720, 960]);
      // left side wall and the hopper's side
      const left = [[-70, -80], [-70, 150], [40, 296], [-95, 296], [-95, 960], [60, 1075], [60, 1090], [-60, 1090], [-172, 990], [-172, 210], [-128, 150], [-128, -80]]; painted(g, left, P, 1, T.rust); ribs(left, -180, -95, [330, 560, 720, 940]);
      // the pocket over the left roll and the plates between the pairs are cut: their steel shows
      painted(g, [[-95, 590], [72, 706], [60, 726], [-95, 668]], D, 0.8, 0.2); painted(g, [[755, 590], [592, 706], [604, 726], [755, 668]], D, 0.8, 0.2);
      for (let y = 250; y < 960; y += 110) bolt(g, -134, y, 8); for (let y = -40; y < 150; y += 80) bolt(g, -99, y, 6.5); for (let y = 340; y < 960; y += 110) bolt(g, 780, y, 8);
      plate(g, -70, 150, -70, -80, 14); plate(g, 40, 296, -70, 150, 16, 2); plate(g, 766, 140, 622, 292, 16, 2); plate(g, -95, 960, -95, 296, 12); plate(g, 755, 296, 755, 960, 12); plate(g, 72, 706, -95, 590, 13, 2); plate(g, 755, 590, 592, 706, 13, 2); plate(g, 60, 1075, -95, 960, 14); plate(g, 755, 960, 602, 1075, 14);
      g.save(); g.translate(660, 996); g.scale(0.62, 0.62); g.fillStyle = '#d6cfbe'; g.fillRect(0, 0, 150, 92); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(3, 3, 144, 86); g.fillStyle = '#2a2721'; g.font = '700 23px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'left'; g.fillText(T.name, 12, 28); g.font = '600 16px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(`${T.kw} kW · 4 rolls`, 12, 48); g.fillText('For soft rock', 12, 66); g.fillText(`${T.weight} t · built ${T.year}`, 12, 83); g.restore();
      g.save(); g.beginPath(); g.rect(772, 156, 330, 12); g.clip(); for (let i = -2; i < 34; i++) { g.fillStyle = i & 1 ? '#1b1b1b' : '#e9b11c'; g.beginPath(); g.moveTo(772 + i * 12, 156); g.lineTo(784 + i * 12, 156); g.lineTo(772 + i * 12, 168); g.lineTo(760 + i * 12, 168); g.fill(); } g.restore();
      X.Look.finish(c, k, { light: 0.7, box: [(-180 - BX.x) * k, (-90 - BX.y) * k, 1150 * k, 1180 * k] }); return c;
    }
    function rollArt(g, p, sg) {
      const P = p.P, w = p.wear, big = P.h > 15, off2 = sg > 0 ? 0.5 : 0;
      const steel = (r) => { const b = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r); b.addColorStop(0, '#555a61'); b.addColorStop(0.8, '#6d7278'); b.addColorStop(1, '#43474d'); return b; };
      // teeth: cast manganese, bright where they bite
      for (let i = 0; i < P.n; i++) { const q = toothPoly(P, i, off2, clamp(w, 0, 1)).map(v => [v.x, v.y]); poly(g, q); const a = (i + off2) / P.n * TAU, m = g.createLinearGradient(Math.cos(a) * (P.R - 8), Math.sin(a) * (P.R - 8), Math.cos(a) * (P.R + P.h), Math.sin(a) * (P.R + P.h)); m.addColorStop(0, '#5a5b5b'); m.addColorStop(0.55, '#9b9891'); m.addColorStop(1, '#e6e2d7'); g.fillStyle = m; g.fill(); g.strokeStyle = '#1d1e20'; g.lineWidth = big ? 2 : 1.2; g.stroke(); }
      g.fillStyle = steel(P.R); g.beginPath(); g.arc(0, 0, P.R - 2, 0, TAU); g.fill(); g.fillStyle = noise(g); g.fill(); g.strokeStyle = 'rgba(14,16,20,.75)'; g.lineWidth = 2.5; g.stroke();
      // the shell is made of segments bolted to the drum
      const n = big ? 5 : 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.2; g.strokeStyle = 'rgba(10,12,16,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * P.R * 0.76, Math.sin(a) * P.R * 0.76); g.lineTo(Math.cos(a) * P.R, Math.sin(a) * P.R); g.stroke(); for (const d of [-0.18, 0.18]) bolt(g, Math.cos(a + d) * P.R * 0.86, Math.sin(a + d) * P.R * 0.86, 5); }
      g.fillStyle = '#2b2e33'; g.beginPath(); g.arc(0, 0, P.R * 0.74, 0, TAU); g.fill(); const d = g.createRadialGradient(-20, -24, 10, 0, 0, P.R * 0.7); d.addColorStop(0, rgb(mixc(T.paint[0], [255, 244, 220], 0.2))); d.addColorStop(1, rgb(T.paint[1])); g.fillStyle = d; g.beginPath(); g.arc(0, 0, P.R * 0.7, 0, TAU); g.fill(); g.fillStyle = noise(g); g.fill();
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, h = P.R * 0.47; g.fillStyle = '#15171b'; g.beginPath(); g.arc(Math.cos(a) * h, Math.sin(a) * h, P.R * 0.125, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,244,220,.25)'; g.lineWidth = 2; g.stroke(); }
      if (p.cake > 0.04) { const N = 46; g.fillStyle = 'rgba(96,72,44,.95)'; for (let i = 0; i < N; i++) { const a = i / N * TAU + Math.sin(i * 7.3) * 0.05, u = 0.5 + 0.5 * Math.sin(i * 12.9); if (u > p.cake * 1.4) continue; g.beginPath(); g.ellipse(Math.cos(a) * (P.R + P.h * 0.3), Math.sin(a) * (P.R + P.h * 0.3), 13 + u * 8, 5 + P.h * 0.3 * p.cake + u * 4, a + Math.PI / 2, 0, TAU); g.fill(); } }
    }
    let sheen = null;
    function roll(g, p, i, k) {
      const b = p.rolls[i], P = p.P, key = [k.toFixed(2), Math.round(p.wear * 12), Math.round(p.cake * 8)].join('|'), id = p.k + '' + i; let S = spr[id]; const n = (P.R + P.h + 8) * 2;
      if (!S || S.key !== key) { const c = off(n * k, n * k), q = c.getContext('2d'); q.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); rollArt(q, p, i ? 1 : -1); if (S) X.drop(S.c); S = spr[id] = { key, c }; }
      if (!sheen) { sheen = off(200, 200); const s = sheen.getContext('2d'); s.setTransform(100, 0, 0, 100, 100, 100); const l = s.createLinearGradient(-0.7, -0.75, 0.7, 0.75); l.addColorStop(0, 'rgba(255,240,206,.36)'); l.addColorStop(0.42, 'rgba(255,240,206,0)'); l.addColorStop(0.55, 'rgba(8,12,26,0)'); l.addColorStop(1, 'rgba(8,12,26,.6)'); s.fillStyle = l; s.beginPath(); s.arc(0, 0, 0.99, 0, TAU); s.fill(); }
      g.save(); g.translate(b.x, b.y); g.save(); g.rotate(b.a); g.drawImage(S.c, -n / 2, -n / 2, n, n); g.restore(); g.drawImage(sheen, -P.R, -P.R, P.R * 2, P.R * 2); g.restore();
    }
    // the bearing blocks in front of the shafts; the right ones slide, held by a hydraulic spring
    function block(g, x, y, sg) {
      g.fillStyle = 'rgba(6,8,14,.35)'; g.beginPath(); g.roundRect(x - 40 + 8, y - 40 + 10, 80, 80, 12); g.fill(); const c = g.createLinearGradient(x - 40, y - 40, x + 40, y + 40); c.addColorStop(0, rgb(mixc(T.paint[0], [255, 244, 220], 0.34))); c.addColorStop(1, rgb(T.paint[1])); g.fillStyle = c; g.beginPath(); g.roundRect(x - 40, y - 40, 80, 80, 12); g.fill(); g.strokeStyle = 'rgba(10,12,18,.65)'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = 'rgba(255,244,220,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 38, y + 28); g.lineTo(x - 38, y - 30); g.quadraticCurveTo(x - 38, y - 38, x - 30, y - 38); g.lineTo(x + 28, y - 38); g.stroke();
      for (const [a, b] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) bolt(g, x + a, y + b, 5); g.fillStyle = '#24272c'; g.beginPath(); g.arc(x, y, 24, 0, TAU); g.fill(); void sg;
    }
    function blocks(g, sim) {
      for (const p of sim.m.pairs) { const [L, Rr] = p.rolls, y = p.P.y;
        // rail, spring pack and cylinder between the right block and the wall
        const x1 = 764, x0 = Rr.x + 40; g.fillStyle = '#23262b'; g.fillRect(Rr.x - 60, y + 40, x1 - Rr.x + 60, 12); g.fillStyle = 'rgba(255,250,236,.25)'; g.fillRect(Rr.x - 60, y + 40, x1 - Rr.x + 60, 2.5);
        const w = Math.max(10, x1 - x0), hot = clamp(p.open / 30, 0, 1); { const c = g.createLinearGradient(0, y - 9, 0, y + 9); c.addColorStop(0, '#f4f4ee'); c.addColorStop(0.5, '#b9bab6'); c.addColorStop(1, '#5b5e61'); g.fillStyle = c; g.fillRect(x0, y - 9, w, 18); }
        g.strokeStyle = '#17181b'; g.lineWidth = 11; const N = 6; const coil = () => { g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(x0 + 4 + (w - 8) * i / N, y + (i % 2 ? 24 : -24)); g.stroke(); }; g.lineJoin = 'round'; coil(); g.strokeStyle = rgb(mixc([214, 160, 34], [232, 66, 36], hot)); g.lineWidth = 7; coil(); g.lineJoin = 'miter';
        for (const [b, sg] of [[L, -1], [Rr, 1]]) { block(g, b.x, y, sg); g.save(); g.translate(b.x, y); g.rotate(b.a); const h = g.createRadialGradient(-5, -6, 2, 0, 0, 20); h.addColorStop(0, '#c9c6bd'); h.addColorStop(1, '#565a60'); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill(); g.fillStyle = '#1a1c1f'; g.fillRect(-4, -18, 8, 9); g.fillStyle = '#ffc23a'; g.fillRect(-2.5, 6, 5, 9); g.restore(); }
      }
    }
    return { BX, view: { x0: -196, x1: 852, y0: -96, y1: 1222 }, back, front, behind(g, sim, k) { for (const p of sim.m.pairs) for (const i of [0, 1]) roll(g, p, i, k); }, before() {}, over(g, sim) { blocks(g, sim); } };
  }
  // what the test page shows for it
  const page = (mm) => ({ mod: api, tab: 'Four-roll crusher', fix: 'New teeth', need: 'Stop the rolls first.', rocks: [['kalk', 'Limestone'], ['granitt', 'Granite'], ['dirt', 'With clay']], rockSay: { dirt: 'Dirty limestone. Clay packs between the teeth.', granitt: 'Granite: too hard for rolls. Watch the springs.' },
    ctl: [['feed', 'Feeder', 0, 420, 20, (v) => v ? v + ' mm/s' : 'Off'], ['v', 'Roll speed', 0.6, 2.6, 0.1, (v) => v.toFixed(1) + ' m/s'], ['gap1', 'Upper gap', 50, 130, 5, mm], ['gap2', 'Lower gap', 20, 80, 5, mm]], gauges: ['Motor A', 'Rolls m/s', 'Output t/h', 'Teeth left'],
    hello: 'Press Start. It cracks the stone twice, top and below.', fixIt(s) { newTeeth(s); return 'New teeth on all four rolls.'; },
    advice(s, I) { const M = s.m; if (I.wear > 0.95) return ['The teeth are worn off. Stop and fit new teeth.', 'bad']; if (M.state !== 'run' || M.starting) return null;
      if (I.cake > 0.55) return ['Clay between the teeth: the rolls lose their grip.', 'bad']; const sp = M.pairs.find(p => p.open > 18); if (sp) return [`Too hard: the ${sp.k ? 'lower' : 'upper'} roll is pushed back.`, 'bad'];
      if (M.amps > I.ampsMax * 1.05) return ['Motor overloaded. Feed less.', 'bad']; if (I.ride[1] > 1) return ['Too big for the lower pair. Close the upper gap.', 'bad']; if (M.held && M.mid > 0.6) return ['The lower pair cannot keep up. The feeder waits.', 'bad']; if (M.held) return ['The hopper is full. The feeder waits.', '']; if (I.ride[0] > 0) return [`Over ${Math.round(nipMax(0, s.set.gap1) / 10) * 10} mm is too big to grip. It rides on top.`, '']; return null; } });
  const api = { art, T, PAIR, HOUSE, OUT_Y, CX, V0, half, home: { x: 330, y: 120 }, layout, inside, build, drive, after, grain, info, setGaps, nipMax, newTeeth, sound, page, toothPoly, defaults: { feed: 340, v: 1.5, gap1: 100, gap2: 35 } };
  return api;
})();
