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
  const T = { id: 'rolls', name: 'DR-4×660', title: 'Four-roll crusher', size: 7, mmpx: 2.2, slices: 3.4, work: 4.9, kw: 220, weight: 19, year: 2024, rust: 0.05, paint: [[34, 104, 112], [20, 70, 78]],
    feeder: 3600, feedMm: [40, 130, 80], loadA: 0.58e6, maxCurrent: 1.72, cap: 140, goodTph: 130, rpm: 60 };
  const CX = 330, V0 = 1.5, VR = 2.6;                      // m/s at the roll face: as delivered, and the fastest
  // id, height of the shafts, radius of the body, height and number of teeth, nip angle it can hold (degrees), spring force (kN per slice)
  const PAIR = [{ y: 430, R: 150, h: 24, n: 10, nip: 33, F: 150e3, life: 26000 }, { y: 830, R: 150, h: 9, n: 26, nip: 27, F: 52e3, life: 22000 }];
  const HOUSE = [[-70, -80], [-70, 150], [-95, 292], [-95, 960], [60, 1075], [10, 1090], [10, 1200], [566, 1200], [566, 1075], [602, 1075], [755, 960], [755, 292], [730, 190], [766, 140], [766, -80]], OUT_Y = 1072;
  const v2 = (p) => p.map(([x, y]) => ({ x, y }));
  function layout(G) { G.FEED.x0 = 772; G.FEED.y0 = 134; G.BELT_X0 = 110; G.BELT_X1 = 566; }
  function inside(sim, x, y) { if (y > 292 && y < 960 && x > -125 && x < 785) return true; let c = false; for (let i = 0, j = HOUSE.length - 1; i < HOUSE.length; j = i++) { const [xi, yi] = HOUSE[i], [xj, yj] = HOUSE[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c || (x > 755 && x < 800 && y < 160 && y > -1400) || (x > -90 && y <= -80 && y > -1400 && x < 800); }
  const half = (P, gapPx) => (2 * P.R + P.h + gapPx) / 2;    // the gap is from the tips of one roll to the body of the other
  function toothPoly(P, i, off, w) { const a = (i + off) / P.n * TAU, H = P.R + P.h * (1 - 0.8 * w), da = TAU / P.n, b = [[-0.3, P.R - 6], [-0.1 - 0.05 * w, H], [0.08 + 0.09 * w, H], [0.3, P.R - 6]]; return b.map(([t, r]) => ({ x: r * Math.cos(a + t * da), y: r * Math.sin(a + t * da) })); }
  function build(sim, o0 = {}) {
    const M = sim.m, W = sim.world, mm = T.mmpx;
    M.wR = V0 * 1000 / (150 * mm); M.T0 = T.kw * 1000 / (VR * 1000 / (150 * mm)); M.I = 12000; M.vib = 0; M.weld = o0.weld ? 1 : 0; M.cnt = { nip: 0, ride: 0, spring: 0 };
    M.pairs = PAIR.map((P, k) => {
      const p = { P, k, open: 0, ov: 0, wear: clamp(+(Array.isArray(o0.shells) && o0.shells[k]) || 0, 0, 1.1), cake: 0, ride: 0, gap: 0, a: 0, rolls: [] };
      for (const sg of [-1, 1]) { const b = new Phys.Body(Phys.KINEMATIC, CX + sg * half(P, 40), P.y, 0); b.tag = 'roll'; b.cat = 8; const u = { roll: sg, pair: k }, o = { friction: 0.62, restitution: 0.05, tag: 'roll', user: u }, big = P.h > 15, n = big ? 26 : 32, r = big ? P.R : P.R + P.h * 0.6;
        b.addShape(Array.from({ length: n }, (_, i) => ({ x: r * Math.cos(i / n * TAU), y: r * Math.sin(i / n * TAU) })), o); if (big) for (let i = 0; i < P.n; i++) b.addShape(toothPoly(P, i, sg > 0 ? 0.5 : 0, 0), o); W.add(b); p.rolls.push(b); }
      return p; });
    const hs = new Phys.Body(Phys.STATIC); hs.tag = 'house'; hs.cat = 8; hs.mask = 0xFFFD; const o = { friction: 0.35, restitution: 0.12, tag: 'liner' };
    for (const p of [ [[-70, -700], [-70, 150], [-150, 150], [-150, -700]], [[-70, 150], [40, 296], [16, 316], [-150, 200]], [[766, 140], [622, 290], [646, 312], [790, 200]],          // hopper
      [[-95, 292], [-95, 960], [-170, 960], [-170, 292]], [[755, 292], [755, 960], [830, 960], [830, 292]], [[-150, 190], [-60, 270], [-95, 300], [-170, 300]], [[790, 190], [710, 262], [755, 300], [830, 300]],
      [[-95, 590], [72, 706], [60, 726], [-95, 660]], [[755, 590], [592, 706], [604, 726], [755, 660]],                                                                        // plates that lead the stone to the lower pair
      [[-95, 960], [60, 1075], [40, 1090], [-170, 1090]], [[755, 960], [602, 1075], [622, 1100], [830, 1090]], [[566, 1075], [640, 1075], [640, 1200], [566, 1200]] ]) hs.addShape(v2(p), o);
    W.add(hs); setGaps(sim, true);
  }
  function setGaps(sim, snap) { sim.m.pairs.forEach((p, i) => { p.want = (i ? sim.set.gap2 : clamp(sim.set.gap2 * 1.6 + 44, 76, 130)) / T.mmpx; if (snap) p.gap = p.want; }); }
  function drive(sim, dt) {
    const M = sim.m, S = sim.set, set = S.v * 1000 / (150 * T.mmpx) * (1);
    if (M.w > 0.05) M.pendingJ += M.T0 * M.w * dt * Math.min(1.1, 1.6 * clamp((Math.max(M.hop || 0, M.mid || 0) - 0.35) / 0.4, 0, 1));
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * 0.06, M.starting ? 2.6 : 1.5); M.vRoll = M.w * 150 * T.mmpx / 1000; M.amps = M.state === 'run' ? (0.26 + 0.74 * M.ir) * T.kw * T.maxCurrent : 0;
    if (M.state === 'run' && (M.heat > 1 || M.stallT > 1.5)) sim.trip(M.heat > 1 ? 'heat' : 'stall');
    // how full the hopper and the room between the pairs are. Nobody stops the feeder for him: what lies on the rolls rubs on them, and when it is deep the motor cannot turn them (EST)
    let hop = 0, mid = 0; for (const b of sim.rocks) if (b.x < 760) { if (b.y < PAIR[0].y - 60) hop += b.rock.A; else if (b.y > PAIR[0].y + 60 && b.y < PAIR[1].y) mid += b.rock.A; } M.mid = mid / 60000; { const e = (M.due || 0) * Math.min(1, M.w * 0.5 * dt); M.due = (M.due || 0) - e; M.pendingJ += e; }   // (the work of a crack is spread over the third of a turn the stone is on its way through)
    M.hop = Math.max(hop / 62000, M.mid * 0.8);
    M.feedOk = M.w > (sim.pile && !M.starting ? 0.05 : 0.8) * set; setGaps(sim); if (M.state === 'trip' && sim.kit.hydro) { M.due = 0; for (const p of M.pairs) p.ov = 90; }   // (the cylinders let go of a packed crusher: the rolls go apart, and what lay between them falls through. He starts it himself)
    for (const p of M.pairs) {
      const P = p.P; p.gap += clamp(p.want - p.gap, -30 * dt, 30 * dt); if (p.ov > 0) { p.open = Math.min(42, p.open + p.ov * dt); p.ov = 0; } else p.open = Math.max(0, p.open - (p.open > 25 ? 60 : 34) * dt);
      const h = half(P, p.gap), sp = M.w * (p.k ? 1.06 : 1);
      p.a += sp * dt; for (const [i, b] of p.rolls.entries()) { const sg = i ? 1 : -1, x = CX + sg * h + (i ? p.open : 0); b.vx = (x - b.x) / dt; b.vy = 0; b.w = -sg * sp; }
    }
  }
  // stones between the two rolls of a pair, straight or through each other
  function after(sim, dt) {
    const M = sim.m; if (M.w < 0.15) return; const run01 = clamp(M.w / M.wR, 0, 1.3);
    for (const p of M.pairs) {
      const P = p.P, [L, Rr] = p.rolls, tl = new Map(), tr = new Map(), crit = (P.nip - 9 * p.cake - 5 * p.wear) * Math.PI / 180; p.ride = 0;
      for (const b of sim.rocks) { if (Math.abs(b.y - P.y) > P.R * 1.7  ) continue; for (const arb of b.touch) { const o = arb.A.body === b ? arb.B : arb.A; if (o.body === L || o.body === Rr) { const q = arb.pts[0], m = o.body === L ? tl : tr, e = m.get(b); if (!e || q.y > e.y) m.set(b, { x: q.x, y: q.y, tooth: undefined }); } } }
      const done = new Set();
      for (const [b0, cl] of tl) {
        if (b0.dead || done.has(b0)) continue; const prev = new Map([[b0, null]]); let q = [b0], end = null;
        for (let d = 0; d < 3 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tr.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || prev.has(o)) continue; prev.set(o, b); nq.push(o); } } q = nq; }
        if (!end) continue; const ch = []; for (let b = end; b; b = prev.get(b)) { ch.push(b); done.add(b); } const cr = tr.get(end), ang = Math.atan2(cr.y - cl.y, cr.x - cl.x);
        // the nip angle: how far above the shafts the rolls touch it
        const na = (Math.asin(clamp((P.y - cl.y) / Math.max(P.R, Math.hypot(cl.x - L.x, cl.y - L.y)), -1, 1)) + Math.asin(clamp((P.y - cr.y) / Math.max(P.R, Math.hypot(cr.x - Rr.x, cr.y - Rr.y)), -1, 1))) / 2;
        const steel = ch.find(b => b.rock.steel);
        if (na > crit && !ch.some(b => b.rock.eased)) {   // too steep: it rides on top, turning, and the teeth pick at it
          for (const b of ch) { const r = b.rock; if (r.steel) continue; p.ride++; M.cnt.ride += dt; r.riding = 0.3; if (r.mat.soil) { sim.crumble(b, b.x, b.y, 0.6, 20); break; } r.rub = (r.rub || 0) + dt * run01 * (P.h > 15 ? 5 : 2.4) * (4 / (r.mat.is50 + 1.5)) * (1 - 0.6 * p.wear); if (r.rub > 1) { r.rub = 0; for (let k = 0; k < (P.h > 15 ? 2 : 1) && !b.dead; k++) sim.grindRock(b, tl.get(b) || cl, tr.get(b) || cr); wear(sim, p, r.mass * 0.05, r.mat.ai); break; } }
          continue;
        }
        if (steel) { p.ov = 340; if (!steel.rock.told) { steel.rock.told = 1; sim.tell('steelPass'); sim.emit('toggle', { x: steel.x, y: steel.y }); p.wear = Math.min(1.1, p.wear + 0.03); } if (sim.rng() < dt * 14) sim.emit('sparks', { x: steel.x, y: steel.y }); M.pendingJ += 9000 * dt * T.slices; continue; }
        let w = null, wF = Infinity; for (const b of ch) { if (sim.time - b.rock.born < 0.07) continue; const F = b.rock.mat.soil ? 1 : Rocks.Fcrit(b.rock, ang) * (P.h > 15 ? 0.55 : 0.8) * (1 + 0.5 * p.wear) * (b.rock.eased ? 0.4 : 1); if (F < wF) { wF = F; w = b; } } if (!w) continue; const r = w.rock; r.nipped = 2;
        if (r.mat.soil) { p.cake = Math.min(1, p.cake + r.mass * 0.006); sim.crumble(w, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 1, 40); continue; }
        if (wF > P.F) {   // harder than the spring can hold: the roll goes back
          p.ov = Math.max(p.ov, 70 + 160 * (wF / P.F - 1)); M.cnt.spring += dt; r.crushT += dt * 1.6 * run01; M.pendingJ += 5000 * dt * T.slices; wear(sim, p, r.mass * dt * 1.2, r.mat.ai); if (sim.rng() < dt * 5) sim.emit('grind', { x: cl.x, y: cl.y, mass: 0.3 }); if (r.crushT < 1) continue;
        } else r.crushT += dt * run01 * (p.k ? clamp((P.F / wF - 1) * 16 + 9, 9, 50) : clamp((P.F / wF - 1) * 5 + 3.2, 3.2, 14));
        if (r.crushT > 0.4 && r.stage === 0 && r.De > 110) { r.stage = 1; sim.crackRock(w, ang); }
        if (r.crushT < 1) continue;
        const g = (p.gap + p.open) * T.mmpx, K = clamp(Math.round((p.k ? 1.7 : 0.9) + r.De / Math.max(20, g) * 1.15), 2, 7); M.cnt.nip++; M.due = (M.due || 0) + 0.6 * T.work * Rocks.bondJ(r.mat, r.mass, r.De, r.De * 0.5) * T.slices; wear(sim, p, r.mass, r.mat.ai);
        if (r.De > 170) { sim.shake = Math.max(sim.shake || 0, Math.min(2, r.De / 190)); sim.emit('snap', { x: (cl.x + cr.x) / 2, y: (cl.y + cr.y) / 2, mass: r.mass * 0.5, mat: r.mat.key }); if (r.De > 215) sim.emit('split', { x: cl.x, y: cl.y, mass: 30, mat: r.mat.key }); }
        sim.shatter(w, K, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, { fines: p.k ? 0.16 : 0.03, chips: 0.34, kick: 45, spin: 2, lift: 0, dust: 0.3 });
      }
      p.cake = Math.max(0, p.cake - dt * 0.012 * run01);   // the scrapers keep at it
    }
    for (const b of sim.rocks) if (b.x < 790 && b.vy < -650 && !b.rock.up) b.vy = -650;   // (a stone squeezed by the teeth hops, it does not fly)
  }
  function wear(sim, p, kg, ai) { p.wear = Math.min(1.1, p.wear + kg * sim.TLm / 1000 * (ai + 0.012) / (p.P.life * 0.56) * 2.2); }
  // grains go through; the lower pair knocks the biggest of them smaller
  function grain(sim, p, dt) {
    for (const q of sim.m.pairs) { const P = q.P; if (Math.abs(p.y - P.y) > 14 || p['n' + q.k]) continue; const L = q.rolls[0].x + P.R, g = (q.gap + q.open + P.h * 0.5) * T.mmpx; if (Math.abs(p.x - L) > g / T.mmpx + 40) continue; p['n' + q.k] = 1; if (p.soil) { q.cake = Math.min(1, q.cake + p.kg * 0.006); continue; } if (p.size > g * 0.85 && !p.mat.steel) { sim.m.pendingJ += 0.6 * Rocks.bondJ(p.mat, p.kg, p.size, p.size * 0.6) * T.slices; p.size = g * (0.35 + 0.5 * sim.rng()); p.r = clamp(p.size / T.mmpx * 0.5, 0.8, 5.5); wear(sim, q, p.kg, p.mat.ai); if (sim.rng() < 0.2) sim.emit('dust', { x: p.x, y: p.y, amount: 0.05, mat: p.mat.key }); } }
    void dt;
  }
  function info(sim) { const M = sim.m; return { amps: M.amps, ampsMax: T.kw * T.maxCurrent, speed: M.vRoll || 0, speedMax: VR, wear: Math.max(...M.pairs.map(p => p.wear)), ride: M.pairs.map(p => p.ride), cake: Math.max(...M.pairs.map(p => p.cake)), hop: M.hop }; }
  // worn teeth are welded up again and ground where they stand, once; after that the shells are too thin and get new ones
  function weldTeeth(sim) { for (const p of sim.m.pairs) p.wear = p.cake = 0; sim.m.weld = 1; }
  function newTeeth(sim) { for (const p of sim.m.pairs) p.wear = p.cake = 0; sim.m.weld = 0; }
  const teethJob = (sim) => sim.m.weld ? sim.change(() => newTeeth(sim), 'New shells on all four rolls.') : sim.change(() => weldTeeth(sim), 'The teeth are welded up and ground: like new.');
  const nipMax = (k, gapMm) => { const P = PAIR[k], R = (P.R + P.h / 2) * T.mmpx; return 2 * ((R + gapMm / 2) / Math.cos(P.nip * Math.PI / 180) - R); };   // the biggest stone a pair can grip
  const sound = (sim) => { const M = sim.m, u = clamp((M.vRoll || 0) / V0, 0, 1.6), l = clamp(M.power / (T.kw * 1000), 0, 1.5); return { g: 0.02 * u + 0.05 * l, f: 240 + 120 * u, l: Math.max(1, 10 * M.w / TAU), o: 58 + 34 * u, og: 0.03 * u }; };

  // ============ the picture (called only with a screen; X: what bench_draw.js lends out) ============
  function art(X) {
    const { rgb, mixc, lin, poly, nut, slab, pocketBox, cut, plates, bar } = X, BX = { x: -300, y: -210, w: 1400, h: 1480 };
    const IN = [[-70, -80], [-70, 150], [40, 296], [-95, 296], [-95, 960], [60, 1075], [60, 1092], [602, 1092], [602, 1075], [755, 960], [755, 292], [622, 292], [766, 140], [766, -80]];
    function back(g) {
      if (X.on) X.Look.concrete(g, -230, 60, 1086, 1130); else { g.fillStyle = '#77736b'; g.fillRect(-230, 1086, 290, 44); }
      X.wall(g, IN, -80, 1092, { sun: [120, 560], more: (q) => {
        // slots in the far wall where the shafts of the right rolls slide
        for (const P of PAIR) { const x = CX + half(P, 40); q.fillStyle = '#0b0d11'; q.beginPath(); q.roundRect(x - 60, P.y - 46, 190, 92, 14); q.fill(); q.strokeStyle = 'rgba(255,250,236,.2)'; q.lineWidth = 3; q.stroke(); }
        q.fillStyle = lin(q, CX - 170, 0, CX + 170, 0, [0, 'rgba(226,218,200,0)'], [0.5, 'rgba(226,218,200,.22)'], [1, 'rgba(226,218,200,0)']); q.fillRect(CX - 170, -80, 340, 1172);
        for (const P of PAIR) for (const s of [-1, 1]) X.shadow(q, CX + s * half(P, 40) + 14, P.y + 24, P.R * 0.8, P.R * 1.38, 0.72); } });
      X.pit(g);
    }
    function front(g) {
      const P = X.paint(T), ru = T.rust;
      const body = [[772, 156], [1100, 156], [1100, 1090], [602, 1090], [602, 1075], [755, 960], [755, 292], [622, 292], [766, 140]]; slab(g, body, P, { w: 12 });
      for (const [y0, y1] of [[204, 330], [364, 490], [524, 650], [684, 810], [844, 970]]) for (const [a, b] of [[822, 950], [980, 1086]]) pocketBox(g, a, y0, b, y1, P);
      const left = [[-70, -80], [-70, 150], [40, 296], [-95, 296], [-95, 960], [60, 1075], [60, 1090], [-60, 1090], [-172, 990], [-172, 210], [-128, 150], [-128, -80]]; slab(g, left, P, { w: 11 }); for (const [y0, y1] of [[330, 470], [500, 640], [670, 810], [840, 960]]) pocketBox(g, -163, y0, -131, y1, P, 7);
      // the pocket over the rolls and the plates between the pairs are cut: their steel shows
      cut(g, [[766, 140], [622, 292], [755, 292], [755, 590]], 28); cut(g, [[755, 660], [755, 960], [602, 1075]], 28); cut(g, [[60, 1075], [-95, 960], [-95, 660]], 28); cut(g, [[-95, 590], [-95, 296], [40, 296], [-70, 150]], 28);
      slab(g, [[-95, 590], [72, 706], [60, 726], [-95, 668]], mixc(P, [40, 44, 52], 0.4), { w: 5 }); slab(g, [[755, 590], [592, 706], [604, 726], [755, 668]], mixc(P, [40, 44, 52], 0.4), { w: 5 });
      plates(g, [-70, 150], [-70, -80], 15); plates(g, [40, 296], [-70, 150], 16, 2); plates(g, [766, 140], [622, 292], 16, 2); plates(g, [-95, 960], [-95, 296], 13); plates(g, [755, 296], [755, 960], 13); plates(g, [72, 706], [-95, 590], 13, 2); plates(g, [755, 590], [592, 706], 13, 2); plates(g, [60, 1075], [-95, 960], 15); plates(g, [755, 960], [602, 1075], 15);
      for (let y = -46; y < 150; y += 80) nut(g, -102, y, 7, ru); for (let y = 240; y < 300; y += 60) nut(g, -140, y, 7, ru); for (const y of [200, 347, 507, 667, 827, 985]) nut(g, 799, y, 10, ru); X.foot(g, 612, 1100, 1090, P, ru, [660, 720, 830, 890, 1000, 1060], [786, 170]); X.chips(g, [790, 176], [1090, 176], 11, 5); X.chips(g, [-164, 240], [-164, 960], 8, 17); X.chips(g, [-120, -70], [-120, 130], 4, 9);
      X.plate(g, 826, 216, 0.56, [T.name, `${T.kw} kW · 4 rolls`, 'For softer rock', `${T.weight} t · built ${T.year}`]); X.button(g, 988, 218, 0.56); X.stripes(g, 772, 156, 1100, 170);
    }
    function rollArt(g, p, sg) {
      const P = p.P, w = clamp(p.wear, 0, 1), big = P.h > 15, off2 = sg > 0 ? 0.5 : 0;
      // teeth: cast manganese, bright where they bite. The coarse roll has another row further in
      if (big) for (let i = 0; i < P.n; i++) { poly(g, toothPoly(P, i, off2 + 0.5, w).map(v => [v.x, v.y])); g.fillStyle = '#3a3e45'; g.fill(); g.strokeStyle = '#0e1014'; g.lineWidth = 2; g.stroke(); }
      for (let i = 0; i < P.n; i++) { const q = toothPoly(P, i, off2, w).map(v => [v.x, v.y]), a = (i + off2) / P.n * TAU; poly(g, q); g.fillStyle = lin(g, Math.cos(a) * (P.R - 8), Math.sin(a) * (P.R - 8), Math.cos(a) * (P.R + P.h), Math.sin(a) * (P.R + P.h), [0, '#565a5f'], [0.5, '#a2a19c'], [1, '#f6f4ec']); g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = big ? 2 : 1.2; g.stroke(); g.strokeStyle = 'rgba(255,255,248,.9)'; g.lineWidth = big ? 2.6 : 1.6; g.beginPath(); g.moveTo(...q[1]); g.lineTo(...q[2]); g.stroke(); }
      const s = g.createRadialGradient(0, 0, P.R * 0.5, 0, 0, P.R); s.addColorStop(0, '#5a6068'); s.addColorStop(0.75, '#646a73'); s.addColorStop(0.93, '#959ba2'); s.addColorStop(1, '#33373e'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, P.R - 2, 0, TAU); g.fill(); g.save(); g.clip(); X.noise(g, -P.R, -P.R, P.R, P.R); g.restore(); g.strokeStyle = 'rgba(10,12,18,.85)'; g.lineWidth = 2.5; g.stroke();
      // the shell is made of segments bolted to the drum
      const n = big ? 5 : 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.2; for (const [c, o, l] of [['rgba(8,10,16,.75)', 0, 3.4], ['rgba(255,250,236,.3)', 0.018, 1.6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(Math.cos(a + o) * P.R * 0.76, Math.sin(a + o) * P.R * 0.76); g.lineTo(Math.cos(a + o) * P.R * 0.97, Math.sin(a + o) * P.R * 0.97); g.stroke(); } for (const d of [-0.18, 0.18]) nut(g, Math.cos(a + d) * P.R * 0.86, Math.sin(a + d) * P.R * 0.86, 5.4); }
      const c = X.paint(T); g.fillStyle = '#15171c'; g.beginPath(); g.arc(0, 0, P.R * 0.74, 0, TAU); g.fill(); const d = g.createRadialGradient(-20, -24, 10, 0, 0, P.R * 0.7); d.addColorStop(0, rgb(mixc(c, [255, 244, 220], X.on ? 0.4 : 0.15))); d.addColorStop(0.6, rgb(c)); d.addColorStop(1, rgb(mixc(c, [10, 12, 24], 0.5))); g.fillStyle = d; g.beginPath(); g.arc(0, 0, P.R * 0.7, 0, TAU); g.fill();
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, h = P.R * 0.47, x = Math.cos(a) * h, y = Math.sin(a) * h; g.fillStyle = '#0d0f13'; g.beginPath(); g.arc(x, y, P.R * 0.125, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,244,220,.4)'; g.lineWidth = 2; g.stroke(); }
      if (p.cake > 0.04) { g.fillStyle = 'rgba(96,72,44,.95)'; for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + Math.sin(i * 7.3) * 0.05, u = 0.5 + 0.5 * Math.sin(i * 12.9); if (u > p.cake * 1.4) continue; for (let j = 0; j < 5; j++) { const q = a + (j - 2) * 0.03, r = P.R + P.h * (0.05 + 0.5 * Math.abs(Math.sin(i * 5.1 + j * 2.3)) * p.cake), z = 2.6 + 3 * Math.abs(Math.sin(i * 3.7 + j)); g.fillStyle = ['#6b5338', '#5a4630', '#7a6142', '#4e3d2a'][(i + j) & 3]; g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(Math.cos(q) * r + Math.cos(i + j + k * 1.257) * z, Math.sin(q) * r + Math.sin(i + j + k * 1.257) * z * 0.8); g.closePath(); g.fill(); } } }   // (crumbs of the clay itself, not a painted layer)
    }
    function blockArt(g) {
      const P = X.paint(T); if (X.on) { g.fillStyle = 'rgba(4,7,18,.4)'; g.beginPath(); g.roundRect(-34, -30, 82, 82, 12); g.fill(); } const q = [[-32, -40], [32, -40], [40, -32], [40, 32], [32, 40], [-32, 40], [-40, 32], [-40, -32]]; slab(g, q, P, { w: 6 }); for (const [a, b] of [[-27, -27], [27, -27], [-27, 27], [27, 27]]) nut(g, a, b, 5); g.fillStyle = '#14161b'; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.fill();
    }
    function blocks(g, sim) {
      for (const p of sim.m.pairs) { const [L, Rr] = p.rolls, y = p.P.y, x1 = 764, x0 = Rr.x + 40, w = Math.max(10, x1 - x0), hot = clamp(p.open / 30, 0, 1);
        // rail, spring pack and cylinder between the right block and the wall
        g.fillStyle = '#1d2025'; g.fillRect(Rr.x - 60, y + 40, x1 - Rr.x + 60, 12); g.fillStyle = 'rgba(255,250,236,.35)'; g.fillRect(Rr.x - 60, y + 40, x1 - Rr.x + 60, 2.5); bar(g, x0, y - 9, w, 18, [186, 190, 194]);
        g.lineJoin = 'round'; for (const [c, l, o] of [['#101216', 17, 0], [rgb(mixc([226, 166, 30], [236, 62, 34], hot)), 12, 0], ['rgba(255,250,224,.55)', 3, -3]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); for (let i = 0; i <= 7; i++) g.lineTo(x0 + 8 + (w - 16) * i / 7 + o, y + (i % 2 ? 26 : -26) + o); g.stroke(); } g.lineJoin = 'miter';
        for (const b of [L, Rr]) { g.save(); g.translate(b.x, y); X.part('block', '', -44, -44, 96, 100, blockArt); g.rotate(b.a); X.part('axle', '', -20, -20, 40, 40, (c) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, v = Math.pow(Math.abs(Math.cos(a - 0.93)), 5); c.fillStyle = rgb(mixc([92, 98, 106], [240, 240, 234], v)); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 19, a, a + TAU / 24 + 0.02); c.fill(); } c.fillStyle = '#14161b'; c.fillRect(-4, -19, 8, 10); c.fillStyle = '#ffc52e'; c.fillRect(-2.5, 6, 5, 9); }, { finish: false }); g.restore(); } }
    }
    return { BX, lit: [120, 120, 1150, 1180], back, front, before() {}, over: blocks,
      behind(g, sim) { for (const p of sim.m.pairs) for (const i of [0, 1]) { const b = p.rolls[i], n = p.P.R + p.P.h + 8; g.save(); g.translate(b.x, b.y); g.rotate(b.a); X.part('roll' + p.k + i, Math.round(p.wear * 10) + '|' + Math.round(p.cake * 6), -n, -n, n * 2, n * 2, (c) => rollArt(c, p, i ? 1 : -1), { finish: false }); g.restore(); X.sheen(b.x, b.y, p.P.R); } } };
  }
  // sized stone: under the lower gap and a bit, with little dust
  function quality(sim) { if (sim.winKg < 20) return 0.7; return clamp((sim.under(63) - 0.4) / 0.4, 0, 1) * (1 - 0.5 * Math.max(...sim.m.pairs.map(p => p.cake))) * (sim.m.pairs.some(p => p.open > 18) ? 0.6 : 1); }
  const api = { art, T, PAIR, HOUSE, OUT_Y, CX, V0, half, home: { x: 330, y: 120 }, teethJob, weldTeeth, layout, inside, build, drive, after, grain, info, setGaps, nipMax, newTeeth, sound, toothPoly, defaults: { feed: 200, v: 1.2, gap2: 30 }, sliders: [['feed', 0, 420], ['v', 0.6, 2.6], ['gap2', 20, 80]], wearOut: (sim) => { for (const p of sim.m.pairs) p.wear = 1; }, out: [4, 45], full: [{ n: 16, x0: 60, x1: 600, y0: 60, y1: 290, mm: [90, 230], ok: (x, y, r) => y < 280 - Math.abs(x - CX) * 0.3 }, { n: 34, x0: 40, x1: 620, y0: 600, y1: 720, mm: [50, 95], ok: (x, y, r) => y < 700 - Math.abs(x - CX) * 0.28 && y > 612 }], sticky: () => null, auto: () => 0, mouth: { x0: -60, x1: 760, y: 290 }, deep: [120, 1000], cover: true, dropY: 90, noOver: true, noBreaker: true, deckK: 0.8, loadN: 105, bareFeed: 170, feedMin: 60,
    soft: true, keep: (sim) => ({ size: 7, wear: +clamp(Math.max(...sim.m.pairs.map(p => p.wear)), 0, 1).toFixed(4), shells: sim.m.pairs.map(p => +p.wear.toFixed(4)), weld: sim.m.weld }), worn: (sim) => Math.max(...sim.m.pairs.map(p => p.wear)), level: (sim) => sim.m.hop || 0, quality };
  return api;
})();
if (typeof Stations !== 'undefined') Stations.add({ id: 'rolls', name: 'Four-roll crusher', short: 'Rolls', kind: 'line', blurb: 'Two pairs of toothed rolls crack the stone twice, with little dust.',
  owned: (s) => !!(s.up && s.up.rolls), KIT: MachineSim.KIT.filter(k => k !== 'breaker'), RATE: { steel: 0.15, trip: 0.06 }, make: (s, o = {}) => { const q = o.set; return new MachineSim(s, { ...o, set: q && (q.size === undefined || q.size === 7) ? q : {}, machine: Rolls }); },
  ui: { tools: ['pry', 'lift'], views: { Machine: [-190, -110, 1130, 1222], 'Upper pair': [-100, 90, 780, 720], 'Lower pair': [-100, 560, 780, 1200], Plant: [-1800, -900, 2300, 1330] },
    rows: (m) => [m.feedRow('Feeder', 20), { id: 'v', lab: 'Roll speed', min: 0.6, max: 2.6, step: 0.1, get: () => m.set.v, set: (v) => { m.set.v = clamp(v, 0.6, 2.6); }, show: (v) => `${v.toFixed(1)} m/s` },
      { id: 'gap2', lab: 'Lower gap', min: 20, max: 80, step: 5, get: () => m.gap('gap2'), set: (v) => m.setGap('gap2', v), show: (v) => `${Math.round(v)} mm` }],
    btns: (m) => [m.goBtn(), { t: () => m.m.weld ? 'New rolls' : 'Weld teeth', small: () => m.fitT > 0 ? 'locked out' : `${Math.round(clamp(Rolls.info(m).wear, 0, 1) * 100)}% worn`, cls: () => Rolls.info(m).wear > 0.85 ? 'call' : '', on: () => Rolls.teethJob(m) }],
    gauges: (m) => [{ lab: 'Motor', get: () => m.avgLoad, max: 1.5, band: [0.45, 1], hot: 1.08 }, { lab: 'Hopper', sub: 'level', get: () => m.level, max: 0.9, band: [0.05, 0.32], hot: 0.35 }, { lab: 'Output', sub: () => `${Math.round(m.tphNow)} t/h`, get: () => m.tphNow / 300, max: 1 }, { lab: 'Teeth', get: () => clamp(1 - Rolls.info(m).wear, 0, 1), max: 1, band: [0.15, 1] }],
    tip: (m) => { const jt = m.jamTip(); if (jt) return jt; const M = m.m, I = Rolls.info(m); if (M.state === 'trip') return [m.kit.hydro ? 'Packed with stone. The rolls have opened. Set Feeder to 0, and press Start.' : 'Packed with stone. Set Feeder to 0, press Start, and let it run empty.', 'bad']; if (M.state === 'stop') return ['Press Start. It cracks the stone twice.', '']; if (I.wear > 0.95) return [M.weld ? 'The rolls are worn thin. Stop, and fit new ones.' : 'The teeth are worn off. Stop, and weld them up.', 'bad'];
      if (M.w < 0.8 * M.w0 && !M.starting || M.hop > 0.6) return ['It is filling up and the rolls slow down. Feed less now!', 'bad']; if (I.cake > 0.55) return ['Clay between the teeth. Feed less until the scrapers have cleaned them.', 'warn']; if (M.mid > 0.5) return ['The lower pair cannot keep up. Feed less, or open the lower gap.', 'warn']; if (M.hop > 0.35) return ['The stone builds up on the rolls. Feed less.', 'warn']; if (m.avgLoad > 1.05) return ['The motor is overloaded. Feed less.', 'warn'];
      const sp = M.pairs.find(p => p.open > 18); if (sp) return [sp.k ? 'Hard stone pushes the lower roll back.' : 'Hard stone pushes the upper roll back.', '']; if (m.avgLoad < 0.35) return ['The rolls could take more stone. Feed more.', '']; return ['It runs well.', '']; },
    help: ['The upper pair cracks the stone, and the lower pair cracks it again. The lower gap sets the size.', 'Too much stone, and it builds up on the rolls until the motor cannot turn them. AUTO is only the driver who keeps coming with loads.', 'Steel pushes a roll back and goes through, but it hurts the teeth. Lift it off the feeder with the chain. The pry bar loosens stone that sits tight.'] } });
