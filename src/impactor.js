'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   impactor.js — horizontal shaft impact crusher.
   A rotor with four blow bars throws the stone against two hung
   aprons. Coarse breaking in the first chamber, then again in the
   second, until it is small enough for the gap between the last
   apron and the bars.
   The bars move up to 28 degrees a physics step, far too fast for
   bodies: each step the sector a bar sweeps is tested against
   every stone (sweep), and a stone found in it is struck with the
   bar's true speed. Energy: Bond's law, out of the rotor.
   Seen from the side; the feed comes from the right, the top of
   the rotor turns to the left.
   ============================================================ */
const Impactor = (() => {
  const T = { id: 'hsi', name: 'HSI-1212', title: 'Impact crusher', mmpx: 2, slices: 2.5, kw: 315, weight: 14, year: 2024, rust: 0.05, paint: [[158, 46, 26], [104, 28, 18]],
    feeder: 3600, feedMm: [70, 340, 185], loadA: 0.6e6, maxCurrent: 1.72, tip: [20, 45], tipRated: 35, cap: 250, goodTph: 200, rpm: 400, life: 1.55, inertia: 900 };
  // three sizes of the same machine: the rotor is 300 units in the picture, and mmpx says how big it really is. Only one is alive at a time (MachineSim), so size() sets T
  const SIZES = [{ size: 3, name: 'HSI-1010', mmpx: 1.67, kw: 200, weight: 9.5, feedMm: [58, 285, 155], goodTph: 125, cap: 160, slices: 2.9, work: 1.8, loadA: 0.44e6, feeder: 3000, rpm: 480, life: 1, inertia: 500 }, { size: 4, name: 'HSI-1212', mmpx: 2, kw: 315, weight: 14, feedMm: [70, 340, 185], goodTph: 200, cap: 250, slices: 3.95, work: 1.64, loadA: 0.6e6, feeder: 3600, rpm: 400, life: 1.55, inertia: 900 }, { size: 5, name: 'HSI-1416', mmpx: 2.35, kw: 560, weight: 24, feedMm: [82, 400, 217], goodTph: 330, cap: 420, slices: 4.6, work: 1.5, loadA: 1.05e6, feeder: 4200, rpm: 340, life: 3, inertia: 1500 }];   // life: a bigger machine has thicker bars and liners
  const size = (i) => Object.assign(T, SIZES.find(q => q.size === i) || SIZES[1]);
  const C = { x: 330, y: 690 }, R = 300, R0 = 245, NB = 4, STEP = TAU / NB, BARLIFE = 7600, LINLIFE = 3500;   // EST, shortened to a playing time: one side of the bars lasts about eight shifts, the liners about five (docs/HSI.md)
  const WEARPX = 34;                                     // how much of a bar's height is gone when it is worn out
  const H1 = { x: 455, y: 118 }, H2 = { x: -14, y: 372 }, A1 = -112 * Math.PI / 180, A2 = 176 * Math.PI / 180;
  // the inside of the housing: hood, roof, left wall, funnel to the belt, right wall, feed plate, inlet
  const HOUSE = [[700, 10], [560, 10], [-90, 392], [-90, 880], [96, 1075], [20, 1090], [20, 1200], [566, 1200], [566, 1062], [672, 890], [672, 645], [618, 565], [560, 440], [700, 252]];
  const v2 = (...p) => p.map(([x, y]) => ({ x, y }));
  function layout(G) { G.FEED.x0 = 706; G.FEED.y0 = 246; G.BELT_X0 = 110; G.BELT_X1 = 566; }
  function inside(sim, x, y, m) {
    let c = false; for (let i = 0, j = HOUSE.length - 1; i < HOUSE.length; j = i++) { const [xi, yi] = HOUSE[i], [xj, yj] = HOUSE[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
    return c || (x >= 690 && x < 760 && y < 262 && y > -400);     // (over the lip of the feeder)
  }

  function build(sim, o0 = {}) {
    const M = sim.m, W = sim.world, num = (a, hi) => Array.isArray(a) && a.length === NB ? a.map(v => clamp(+v || 0, 0, hi)) : [0, 0, 0, 0];
    M.R = R; M.wear = num(o0.bars, 1.1); M.broken = num(o0.broken, 1).map(Math.round); M.side = o0.side ? 1 : 0; M.lin = clamp(+o0.lin || 0, 0, 1.1); M.rot = clamp(+o0.rot || 0, 0, 1);   // side: the bars have been turned once; lin: wear of the liners in the housing; rot: of the rotor itself
    M.vib = 0; M.hits = 0; M.cnt = { bar: 0, apron: 0, wall: 0 };
    M.wR = T.tipRated * 1000 / (R * T.mmpx); M.T0 = T.kw * 1000 / M.wR; M.I = T.inertia; M.th = 0; M.spray = 0;
    const hub = new Phys.Body(Phys.KINEMATIC, C.x, C.y, 0); hub.tag = 'rotor';
    hub.addShape(Array.from({ length: 28 }, (_, i) => ({ x: R0 * Math.cos(i / 28 * TAU), y: R0 * Math.sin(i / 28 * TAU) })), { friction: 0.3, restitution: 0.1, tag: 'rotor' }); W.add(hub); M.hub = hub;
    // the bars as real bodies: only while the rotor turns slowly or stands still
    const bars = new Phys.Body(Phys.KINEMATIC, C.x, C.y, 0); bars.tag = 'rotor'; M.barS = [];
    for (let i = 0; i < NB; i++) M.barS.push(bars.addShape(barPoly(i, 0), { friction: 0.4, restitution: 0.1, tag: 'rotor' })); W.add(bars); M.bars = bars;
    const hs = new Phys.Body(Phys.STATIC); hs.tag = 'house'; hs.mask = 0xFFFD;   // (what lies on the belt, cat 2, goes out under the edge of the housing: a big stone wedged there and stopped the whole plant, 29.12)
    { const g = new Phys.Body(Phys.STATIC); g.tag = 'wall'; g.addShape(v2([690, -1400], [712, -1400], [712, -70], [690, -70]), { friction: 0.1, restitution: 0.1, tag: 'wall' }); W.add(g); }   // the end plate of the hopper: no stone lands on the roof
    const o = { friction: 0.38, restitution: 0.2, tag: 'liner' };
    for (const p of [
      [[700, 10], [560, 10], [540, -70], [712, -70]], [[560, 10], [-90, 392], [-140, 310], [530, -80]], [[-90, 392], [-90, 880], [-170, 900], [-170, 350]],
      [[-90, 880], [96, 1075], [84, 1090], [-20, 1090], [-170, 960]], [[566, 1062], [672, 890], [760, 900], [640, 1100]], [[566, 1200], [566, 1062], [640, 1062], [640, 1200]],
      [[672, 890], [672, 645], [760, 645], [760, 900]], [[672, 645], [618, 565], [700, 500], [760, 645]], [[618, 565], [560, 440], [706, 440], [706, 565]], [[560, 440], [700, 252], [780, 330], [780, 440]],
      [[H1.x - 26, H1.y - 60], [H1.x + 30, H1.y - 90], [H1.x + 24, H1.y + 6], [H1.x - 20, H1.y + 6]], [[H2.x - 40, H2.y - 40], [H2.x + 20, H2.y - 66], [H2.x + 14, H2.y + 6], [H2.x - 30, H2.y + 6]]]) hs.addShape(v2(...p), o);
    W.add(hs); M.house = hs;
    M.ap = [mkApron(sim, 0, H1, A1, R + 55, 46), mkApron(sim, 1, H2, A2, R + 25, 44)];
    setGaps(sim, true);
  }
  // a bar in the rotor's own frame. The rotor turns against the clock, so the striking face is on the side of smaller angles
  function barPoly(i, w) {
    const a = i * STEP, c = Math.cos(a), s = Math.sin(a), t = clamp(w, 0, 1.1) * WEARPX, top = R - t * 0.45, f = Math.min(30, t * 0.95 + 3);
    return [[R0 - 50, -1], [top - f * 0.9, -1], [top, f], [top + 0.5, 42], [R0 - 50, 42]].map(([r, q]) => ({ x: c * r - s * q, y: s * r + c * q }));
  }
  const barR = (w) => R - clamp(w, 0, 1.1) * WEARPX;
  function mkApron(sim, id, H, ang, r, th) {
    const tip = { x: C.x + Math.cos(ang) * r - H.x, y: C.y + Math.sin(ang) * r - H.y }, L = Math.hypot(tip.x, tip.y), u = { x: tip.x / L, y: tip.y / L }, n = { x: u.y, y: -u.x }, b = new Phys.Body(Phys.KINEMATIC, H.x, H.y, 0);
    if ((C.x - H.x - tip.x) * n.x + (C.y - H.y - tip.y) * n.y < 0) { n.x = -n.x; n.y = -n.y; }                 // n: towards the rotor
    const at = (s, d) => ({ x: u.x * L * s + n.x * d, y: u.y * L * s + n.y * d });
    b.tag = 'apron'; b.addShape([at(-0.02, 0), at(1, 0), at(1.02, -th * 0.7), at(0.9, -th), at(-0.05, -th * 0.8)], { friction: 0.42, restitution: 0.18, tag: 'apron', user: { apron: id } });
    b.friction = 0.4; sim.world.add(b); return { id, b, H, ang, L, u, n, th, a: 0, tgt: 0, open: 0, v: 0, tip };
  }
  const gapOf = (A, a) => { const c = Math.cos(a), s = Math.sin(a), x = A.H.x + A.tip.x * c - A.tip.y * s, y = A.H.y + A.tip.x * s + A.tip.y * c; return Math.hypot(x - C.x, y - C.y) - R; };
  function setGaps(sim, snap) {
    const M = sim.m, want = [sim.set.gap1 ?? gap1Of(sim.set.gap), sim.set.gap];
    M.ap.forEach((A, i) => { let lo = -0.35, hi = 0.35; const g = want[i] / T.mmpx, up = gapOf(A, 0.2) > gapOf(A, -0.2);   // which way opens it
      for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if ((gapOf(A, m) > g) === up) hi = m; else lo = m; } A.tgt = (lo + hi) / 2; A.up = up ? 1 : -1; if (snap) { A.a = A.tgt; A.b.a = A.a; A.b.dirty = true; } });
  }
  const gap1Of = (g) => Math.round(clamp((380 + g) / 4 + 10, g * 1.25, 180));   // the usual rule for the first apron: a quarter of the feed size and the last gap, and a bit

  // ---------- before the physics step ----------
  function drive(sim, dt) {
    clearStep(sim, dt);
    const M = sim.m, S = sim.set, set = S.tip * 1000 / (R * T.mmpx) * (M.creep ? 0.05 : 1);
    M.barsLeft = M.broken.filter(b => !b).length;
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * (0.03 + 0.05 * (M.w / M.wR) ** 2), 1.25);
    M.amps = M.state === 'run' ? (0.28 + 0.72 * M.ir) * T.kw * T.maxCurrent : 0;
    if (M.state !== 'run') { M.w *= Math.exp(-dt * 0.9); if (M.w < 0.3) M.w = 0; }   // the brake: it stands after about six seconds
    M.tipV = M.w * R * T.mmpx / 1000; M.feedOk = M.w > (sim.pile && !M.starting ? 0.05 : 0.8) * set && !M.creep;   // (in his own shift nothing stops the feeder for him once the rotor is up to speed)
    // It stops for one thing only: that it has gone tight. Too much stone, and the rotor loses speed (the converter gives no more than 1.25 times the torque), breaks
    // worse, and is packed in at last. No counter stops a rotor that turns and crushes (Ørjan 31.12: the thermal relay did, with the rotor at 80 % and good stone coming out)
    M.heat = 0; const tight = M.state === 'run' && !M.creep && M.w < 0.16 * set && (!M.starting || M.runT > 8); M.runT = M.state === 'run' ? (M.runT || 0) + dt : 0; M.packT = tight ? (M.packT || 0) + dt : 0; if (M.packT > 2) { M.packT = 0; sim.trip('stall'); }   // (a rotor that all but stands: the housing then holds 30 stones and more, against 5 to 15)
    // a broken or uneven set of bars throws the rotor out of balance
    const mean = M.wear.reduce((a, b) => a + b, 0) / NB; let un = 0; M.wear.forEach((w, i) => { un += Math.abs(w - mean) * 0.6 + M.broken[i] * 1.2; });
un += 0.35 * clamp((M.rot - 0.5) / 0.5, 0, 1); M.vib += (un * (M.w / M.wR) ** 2 - M.vib) * Math.min(1, dt * 3);   // (nothing stops it for him: it shakes until he does, and the rotor is what it costs)
    M.rot = Math.min(1, M.rot + dt * (0.004 * M.vib + (M.w > 3 && mean > 0.97 ? 0.002 : 0)));   // run with a broken bar or bars worn down to the rotor, the rotor itself is worn
    // slow: the bars are bodies and carry the stones round. Fast: only the sweep below strikes
    const slow = M.tipV < 2.6; M.slow = slow; M.bars.mask = slow ? 0xFFFF : 0; M.bars.w = slow ? -M.w : 0; M.bars.shapes.forEach((s, i) => { s.off = !slow || M.broken[i]; });
    if (!slow) { M.bars.a = -M.th; M.bars.dirty = true; } else M.th = -M.bars.a;
    // aprons: set by their cylinders, pushed back by steel or a stone that will not break
    for (const A of M.ap) {
      const back = A.v > 0 ? A.v : -1.2; A.open = clamp(A.open + back * dt, 0, 0.3); A.v = Math.max(0, A.v - dt * 22);
      const want = A.tgt + A.up * (A.open + 0.1 * clamp((M.lin - 0.7) / 0.3, 0, 1)) + (sim.clearing > 0 ? A.up * 0.26 : 0), d = clamp(want - A.a, -2.4 * dt, 2.4 * dt) * (A.open > 0.004 ? 3 : 0.25); A.a += d;
      A.b.w = d / dt; A.b.vx = A.b.vy = 0;
    }
    if (!slow) sweep(sim, dt);
    if (S.gap !== M._g || S.gap1 !== M._g1) { M._g = S.gap; M._g1 = S.gap1; setGaps(sim); }
  }
  // the first point of a stone that a bar would meet: rel = how far the bar still has to turn, r = distance from the shaft
  const _q = { rel: 0, r: 0, x: 0, y: 0, rmin: 0, rmax: 0, amin: 0 };
  function firstTouch(M, b) {
    const v = b.shapes[0].wv, n = v.length; let best = Infinity, rmin = Infinity, rmax = 0;
    const see = (x, y) => { const dx = x - C.x, dy = y - C.y, r = Math.hypot(dx, dy); let rel = (-M.th - Math.atan2(dy, dx)) % STEP; if (rel < 0) rel += STEP; if (rel < best) { best = rel; _q.r = r; _q.x = x; _q.y = y; } if (r < rmin) rmin = r; };
    for (let i = 0; i < n; i++) {
      const a = v[i], c = v[(i + 1) % n], ax = a.x - C.x, ay = a.y - C.y, dx = c.x - a.x, dy = c.y - a.y, ra = Math.hypot(ax, ay); if (ra > rmax) rmax = ra; if (ra < M.R) see(a.x, a.y);
      // where the edge crosses the circle of the bar tips
      const A = dx * dx + dy * dy, B = 2 * (ax * dx + ay * dy), D = B * B - 4 * A * (ra * ra - M.R * M.R); if (D <= 0 || !A) continue; const s = Math.sqrt(D);
      for (const t of [(-B - s) / (2 * A), (-B + s) / (2 * A)]) if (t > 0 && t < 1) see(a.x + dx * t, a.y + dy * t);
      const tm = clamp(-B / (2 * A), 0, 1), mx = ax + dx * tm, my = ay + dy * tm, rm = Math.hypot(mx, my); if (rm < rmin) rmin = rm;
    }
    _q.rel = best; _q.rmin = rmin; _q.rmax = rmax; return best < Infinity;
  }
  function sweep(sim, dt) {
    const M = sim.m, dth = M.w * dt, period = STEP / M.w; let left = 14;
    M.R = R - Math.min(...M.wear.map((w, i) => M.broken[i] ? 9 : w)) * WEARPX;
    for (const b of sim.rocks.slice()) {
      if (b.dead || b.rock.held || b.y > OUT_Y || b.x > 760) continue; const dx = b.x - C.x, dy = b.y - C.y, rr = b.rock.rad + M.R; if (dx * dx + dy * dy > rr * rr) continue;
      if (sim.time < (b.rock.freeT || 0) || !firstTouch(M, b) || _q.rel > dth) continue;
      // which bar?
      const ang = Math.atan2(_q.y - C.y, _q.x - C.x); let i = Math.round((ang + M.th + _q.rel) / STEP) % NB; if (i < 0) i += NB; if (M.broken[i] || _q.r > barR(M.wear[i]) + 1) continue;
      strike(sim, b, i, _q, period); if (--left <= 0) break;
    }
    M.th += dth;
  }
  const BOND = 0.35;   // so that what comes out follows a maker's table (docs/KNUSER-STANDARD.md): hard rock, 33 m/s and 38 mm, gives 28 % under 4.75, 63 % under 16, 88 % under 32 mm. It was 0.6: too coarse
  const VMAX = 4600;                                       // px/s a stone may fly in the picture (the engine stops at 6000)
  function throwAt(b, vt, tx, ty, nx, ny, out) { const v = vt * 1000 / T.mmpx, e = Math.min(v, VMAX); b.vx = (tx + nx * out) * e; b.vy = (ty + ny * out) * e; b.rock.vk = v / e; }
  function strike(sim, b, i, q, period) {
    const M = sim.m, r = b.rock, dx = q.x - C.x, dy = q.y - C.y, l = Math.hypot(dx, dy) || 1, nx = dx / l, ny = dy / l, tx = ny, ty = -nx;   // the way the bar moves
    const mm = T.mmpx, vb = M.w * l * mm / 1000, x = q.x, y = q.y, vs = (b.vx * tx + b.vy * ty) * mm / 1000 * (r.vk || 1), dv = vb - vs; r.freeT = sim.time + period * 0.55;
    if (dv < 0.8) return;
    const pen = clamp((barR(M.wear[i]) - q.rmin) / 26, 0.12, 1), m = r.mass, eff = 0.35 + 0.65 * pen;
    M.pendingJ += 0.8 * T.work * m * vb * dv * eff * T.slices;   // (work: what a stone costs the motor, so that a full feeder is too much: he has to find the right one)
    M.hits++; M.cnt.bar++;
    const t = m * sim.TLm / 1000, k = (dv / 35) ** 2 * eff;
    const g = dv * m; if (g > 25) { sim.emit('impact', { x, y, v: Math.min(16, dv * 0.5), m: Math.min(m, 60), steel: true, mat: r.mat.key }); if (m > 12) { sim.shake = Math.max(sim.shake || 0, Math.min(2.6, m * dv / 420)); sim.emit('dust', { x, y, amount: 0.7, mat: r.mat.key }); } }
    if (r.steel) { steelHit(sim, b, i, x, y, dv, nx, ny, tx, ty, vb); return; }
    M.wear[i] = Math.min(1.1, M.wear[i] + t * (r.mat.ai + 0.012) / (BARLIFE / NB * 0.56 * T.life) * k * 0.55);
    if (r.mat.soil) { b.vx = tx * 1800 + nx * 700; b.vy = ty * 1800 + ny * 700; sim.crumble(b, x, y, 1, 200); return; }
    // a stone between a bar and the lip of an apron has nowhere to go: it is sheared off there
    let need = 1; for (const A of M.ap) { const c = Math.cos(A.b.a), s = Math.sin(A.b.a), px = A.H.x + A.tip.x * c - A.tip.y * s, py = A.H.y + A.tip.x * s + A.tip.y * c, gap = Math.hypot(px - C.x, py - C.y); if (q.rmax > gap - 3 && Math.hypot(b.x - px, b.y - py) < r.rad + 46) { need = 0.45; r.lip = A; } }
    const out = 0.22 + 0.3 * sim.rng(); throwAt(b, vb * (0.86 + 0.2 * sim.rng()) * (0.55 + 0.45 * pen), tx, ty, nx, ny, out); b.w = (sim.rng() - 0.6) * 26;
    const E = 0.5 * m * dv * dv * 0.45 * eff;
    if (!hurt(sim, b, E, x, y, need, 1 + 0.02 * dv) && need < 1 && E < 12 * m) r.lip.v = Math.max(r.lip.v, 3);   // cannot break it: the apron gives way
  }
  // blow energy adds up in a stone until it is enough to halve it (Bond); a hard blow gives more and smaller pieces
  function hurt(sim, b, E, x, y, need, dust) {
    const r = b.rock; r.dmgJ = (r.dmgJ || 0) + E; const N = BOND * need * clamp(r.De / 130, 0.4, 1) * Rocks.bondJ(r.mat, r.mass, r.De, r.De * 0.5);   // (many small blows to a small stone that is not followed one by one)
    if (r.dmgJ < N) { if (r.dmgJ > N * 0.45 && r.stage === 0 && r.De > 90) { r.stage = 1; sim.crackRock(b, Math.atan2(b.y - y, b.x - x)); } return false; }
    const big = clamp(r.De / 150, 0.6, 1.6), K = clamp(Math.round(1.6 + Math.sqrt(r.dmgJ / N) * 1.25 * big), 2, 7), vk = r.vk;
    const kids = sim.shatter(b, K, x, y, { fines: clamp((0.018 + 0.012 * Math.min(4, r.dmgJ / N)) * (dust || 1), 0.01, 0.16), kick: 260, spin: 14, lift: 0 });
    if (kids) for (const k of kids) { k.rock.vk = vk; k.rock.freeT = r.freeT; k.w = clamp(k.w, -22, 22); } return true;
  }
  function steelHit(sim, b, i, x, y, dv, nx, ny, tx, ty, vb) {
    const M = sim.m; sim.emit('sparks', { x, y }); sim.emit('sparks', { x, y }); throwAt(b, vb * 0.8, tx, ty, nx, ny, 0.2 + 0.4 * sim.rng()); b.w = (sim.rng() - 0.5) * 30;
    for (const A of M.ap) A.v = Math.max(A.v, 5);                                  // the aprons are thrown back so it can get out
    if (dv < 6) return; const k = (dv / 35) ** 2; M.wear[i] = Math.min(1.1, M.wear[i] + 0.05 * k); M.steelHits = (M.steelHits || 0) + 1;
    if (sim.rng() < 0.16 * k * (1 + M.rot)) { M.broken[i] = 1; sim.emit('toggle', { x, y }); sim.tell('barBroken', { i }); } else sim.tell('steelHit');
  }
  // a stone that lands on an apron or the liners: here the speed it really had counts (vk), not the one in the picture
  function impact(sim, e, b, other) {
    const r = b.rock; if (!r || b.dead || r.passed) return; const tag = other.tag; if (tag !== 'apron' && tag !== 'liner') { if (r.vk > 1 && other.body.rock) r.vk = 1 + (r.vk - 1) * 0.5; return; }
    const M = sim.m, v = e.speed * T.mmpx / 1000 * (r.vk || 1); r.vk = 1 + ((r.vk || 1) - 1) * 0.35;
    if (v < 5) return; M.cnt[tag === 'apron' ? 'apron' : 'wall']++;
    if (r.steel) { sim.emit('sparks', { x: e.x, y: e.y }); if (tag === 'apron') M.ap[other.user.apron].v = 4; return; }
    if (!r.mat.soil) { M.lin = Math.min(1.1, M.lin + r.mass * sim.TLm / 1000 * (r.mat.ai + 0.012) / (LINLIFE * T.life) * (v / 25) ** 2); hurt(sim, b, 0.5 * r.mass * v * v * 0.62 * (1 - 0.45 * clamp((M.lin - 0.7) / 0.3, 0, 1)), e.x, e.y, 1, 1.2); }
  }
  // ---------- after the physics step ----------
  function after(sim, dt) {
    const M = sim.m;
    for (const A of M.ap) { A.b.a = A.a; A.b.w = 0; }
    for (const b of sim.rocks) {
      if (b.x > 690 || b.rock.passed || b.rock.held) continue; const r = b.rock;
      // the chains in the inlet let the feed in and stop what is thrown back at it
      if (b.x > 600 && b.y < 250 && b.vx > 60) { b.vx *= 0.35; r.vk = 1; M.chain = Math.min(1, (M.chain || 0) + 0.25); }
    }
    M.chain = (M.chain || 0) * Math.exp(-dt * 3);
  }
  // grains: the bars throw them round too, and the hard ones are knocked smaller
  function grain(sim, p, dt) {
    const dx = p.x - C.x, dy = p.y - C.y, r2 = dx * dx + dy * dy, M = sim.m; if (r2 > R * R || p.y > OUT_Y) { if (p.x > 600 && p.x < 700 && p.y < 250 && p.vx > 0) p.vx *= 0.5; return; }
    const r = Math.sqrt(r2) || 1, nx = dx / r, ny = dy / r; if (r < R0) { p.x = C.x + nx * R0; p.y = C.y + ny * R0; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; } }
    if (M.slow || r > M.R || sim.rng() > dt * M.w / STEP * 2.2) return;
    const v = Math.min(2300, M.tipV * 1000 / T.mmpx) * (0.6 + 0.4 * sim.rng()), o = 0.3 + 0.4 * sim.rng(); p.vx = (ny + nx * o) * v; p.vy = (-nx + ny * o) * v; M.pendingJ += 0.6 * p.kg * M.tipV * M.tipV * T.slices;
    if (!p.mat.steel && !p.soil) { const e = 1.1 * M.tipV * M.tipV * (1 - 0.45 * clamp((M.lin - 0.7) / 0.3, 0, 1)), n = Rocks.bondJ(p.mat, 1, Math.max(2, p.size), Math.max(1, p.size * 0.5)); if (sim.rng() < e / n * 0.9) { p.size *= 0.38 + 0.34 * sim.rng(); p.r = Math.max(0.9, p.r * 0.74); } }   // (the blow of the bar, and the apron it is thrown against at the same speed)
  }
  // chippings for asphalt and concrete are wanted: most of it under 63 mm, not too much of it dust
  function quality(sim) { if (sim.winKg < 20) return 0.7; return clamp((sim.under(63) - 0.35) / 0.4, 0, 1) * clamp(1.6 - sim.under(4) * 2.4, 0.3, 1); }
  // AUTO: feeds up to about 80 % of the motor, and at once less when the rotor slows down
  function auto(sim) { const M = sim.m; return M.w < 0.9 * M.w0 ? -120 : clamp((0.96 - sim.avgLoad) * 90, -30, 18); }
  // where a stone has no business standing still: in the inlet, or between the last apron and the rotor
  const stillAt = (sim, b) => b.x > 560 && b.x < 716 && b.y > 40 && b.y < 262 && b.rock.rad > 26 ? 'slab' : b.x < 330 && b.x > -70 && b.y < C.y - 20 && b.y > 150 && b.rock.rad > 16 ? 'lump' : null;
  // what he is told about it: only the advice, nothing holds the stone
  const says = (k, sim) => k === 'slab' ? sim.kit.breaker ? 'A block is stuck in the inlet. Use the breaker, or pull it out with the chain.' : 'A block is stuck in the inlet. Hit it with the sledge, or pull it out with the chain.'
    : sim.kit.hydro ? 'A lump is wedged under the apron. Tap More, then Clear.' : 'A lump is wedged under the apron. Stop, open the gap, and use the pry bar.';
  // Clear (docs/HSI.md): the rotor stops, the cylinders draw both aprons right back, and the rotor is turned slowly until the housing is empty
  const inside1 = (b) => b.x < 690 && !b.rock.passed && !b.rock.out && !b.rock.up;
  const held = (sim) => { let n = 0; for (const b of sim.rocks) if (inside1(b) && !sim.onHook(b)) n++; return n; };
  function clear(sim) {
    const M = sim.m; if (!sim.kit.hydro || sim.fitT > 0 || sim.clearing > 0 || sim.lift && sim.liftBusy()) return false;
    if (M.state === 'run') sim.stop(); M.state = 'stop'; M.timer = 0; sim.clearing = 26; M.clr = 0; M.none = 0; sim.emit('stop'); return true;
  }
  function clearStep(sim, dt) {
    const M = sim.m; if (!(sim.clearing > 0)) return; sim.clearing -= dt;
    if (!M.creep) { if (M.w < 0.4) { M.clr += dt; if (M.clr > 1.6) { M.creep = true; M.state = 'run'; M.starting = true; M.runT = 0; } } }   // (the aprons first, then the rotor)
    else { M.none = held(sim) ? 0 : M.none + dt; }
    if (M.none > 0.8 || sim.clearing <= 0) { sim.clearing = 0; M.creep = false; M.state = 'stop'; M.none = 0; sim.emit('cleared'); const n = held(sim); sim.say(n ? 'Not all of it came out. Break or lift the block in the inlet, then Clear again.' : 'The housing is empty. Press Start.', n ? 'warn' : 'good'); }
  }
  const restart = (sim) => { if (!sim.m.broken.some(b => b)) sim.start(); };   // (nobody starts it again with a broken bar)
  function newBars(sim) { const M = sim.m; M.rot = 0; M.wear = [0, 0, 0, 0]; M.broken = [0, 0, 0, 0]; M.vib = 0; M.side = 0; }
  // a bar has two edges: worn on one, it is turned round once. A broken one cannot be
  const canTurn = (sim) => !sim.m.side && !sim.m.broken.some(b => b);
  function turnBars(sim) { const M = sim.m; M.wear = [0, 0, 0, 0]; M.side = 1; M.vib = 0; }
  function newLiners(sim) { sim.m.lin = 0; }
  const barJob = (sim) => canTurn(sim) ? sim.change(() => turnBars(sim), 'The bars are turned: a fresh edge.') : sim.change(() => newBars(sim), sim.m.rot > 0.3 ? 'Four new blow bars, and the rotor is welded up.' : 'Four new blow bars.', sim.m.rot > 0.3 ? 1.5 : 1);
  const linJob = (sim) => sim.change(() => newLiners(sim), 'New liners in the housing.');
  const OUT_Y = 1072;
  function info(sim) {
    const M = sim.m, w = Math.max(...M.wear); return { amps: M.amps, ampsMax: T.kw * T.maxCurrent, speed: M.tipV, speedTxt: M.tipV.toFixed(0) + ' m/s', rpm: M.w * 60 / TAU, wear: M.barsLeft < NB ? 1.1 : w, load: sim.rocks.reduce((a, b) => a + (b.x < 700 && !b.rock.passed && !b.rock.out ? b.rock.A : 0), 0) / 1.1e5 };
  }

  // ============ the picture (called only with a screen; X: what bench_draw.js lends out) ============
  function art(X) {
    const { off, drop, rgb, mixc, lin, poly, nut, slab, pocketBox, cut, plates, bar } = X, BX = { x: -300, y: -130, w: 1400, h: 1400 }; let rot = null, vis = 0, lastTh = 0;
    function back(g) {
      if (X.on) X.Look.concrete(g, -230, 60, 1086, 1130); else { g.fillStyle = '#77736b'; g.fillRect(-230, 1086, 290, 44); }
      // the motor stands on a platform of its own beside the housing, seen from its end; the V-belts run behind a guard to the shaft on the far side
      { const mx = -262, my = 640, P = X.paint(T); for (const x of [-338, -204]) bar(g, x, my + 74, 16, 1090 - my - 74, [92, 98, 106], true); bar(g, -352, my + 62, 178, 16, [120, 126, 134]); g.strokeStyle = '#d8a81e'; g.lineWidth = 6; g.beginPath(); g.moveTo(-348, my + 62); g.lineTo(-348, my - 70); g.moveTo(-348, my - 68); g.lineTo(-318, my - 68); g.stroke();
        poly(g, [[mx - 8, my - 58], [C.x, C.y - 96], [C.x, C.y + 96], [mx - 8, my + 58]]); g.fillStyle = rgb(mixc(P, [20, 24, 30], 0.45)); g.fill(); g.strokeStyle = '#15171b'; g.lineWidth = 3; g.stroke(); for (let x = -210; x < -150; x += 16) { g.fillStyle = 'rgba(6,8,14,.4)'; g.fillRect(x, my - 44, 6, 92); }
        const m = g.createRadialGradient(mx - 20, my - 24, 6, mx, my, 62); m.addColorStop(0, '#6f9bd0'); m.addColorStop(1, '#1d3f6c'); g.fillStyle = m; g.beginPath(); g.arc(mx, my, 60, 0, TAU); g.fill(); g.strokeStyle = '#14233a'; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(8,16,30,.5)'; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.beginPath(); g.arc(mx + Math.cos(a) * 46, my + Math.sin(a) * 46, 4, 0, TAU); g.fill(); } g.fillStyle = '#23262c'; g.beginPath(); g.arc(mx, my, 24, 0, TAU); g.fill(); nut(g, mx, my, 8); g.fillStyle = '#2b2e34'; g.fillRect(mx - 56, my + 50, 112, 14); }
      const IN = HOUSE.slice(0, 5).concat([[96, 1092], [566, 1092]], HOUSE.slice(8, 12), [[568, 448], [722, 272], [722, 10]]);
      X.wall(g, IN, 0, 1092, { sun: [380, 700], more: (q) => {
        // scoured lighter in a ring where the stone flies, shade under the rotor and in the sun's lee of the roof
        const s = q.createRadialGradient(C.x, C.y, R * 0.98, C.x, C.y, R * 1.55); s.addColorStop(0, 'rgba(226,218,200,.26)'); s.addColorStop(0.4, 'rgba(226,218,200,.12)'); s.addColorStop(1, 'rgba(226,218,200,0)'); q.fillStyle = s; q.fillRect(-100, 0, 820, 1100);
        X.shadow(q, C.x + 16, C.y + 28, R * 0.82, R * 1.16, 0.8); } });
      X.pit(g);
    }
    function front(g) {
      const P = X.paint(T), ru = T.rust;
      // right: one welded frame under the feeder, with pockets between the ribs
      const body = [[706, 268], [1100, 268], [1100, 1090], [566, 1090], [566, 1062], [672, 890], [672, 645], [618, 565], [560, 440]]; slab(g, body, P, { w: 12 });
      for (const [y0, y1, x0] of [[322, 440, 752], [474, 590, 752], [624, 740, 752], [774, 890, 752], [924, 1040, 752]]) for (const [a, b] of [[x0, 912], [942, 1086]]) pocketBox(g, a, y0, b, y1, P);
      // roof and left wall, a shell with bolted ribs
      const shell = [[712, 10], [560, 10], [-90, 392], [-90, 880], [96, 1075], [84, 1090], [-60, 1090], [-176, 950], [-176, 338], [528, -76], [712, -76]]; slab(g, shell, P, { w: 11 });
      for (const [y0, y1] of [[430, 560], [590, 720], [750, 880]]) pocketBox(g, -166, y0, -130, y1, P, 7);
      cut(g, [[96, 1075], [-90, 880], [-90, 392], [560, 10], [712, 10]], 34); cut(g, [[706, 268], [560, 440], [618, 565], [672, 645], [672, 890], [566, 1062]], 34);
      plates(g, [560, 10], [708, 10], 15); plates(g, [-90, 392], [560, 10], 15); plates(g, [-90, 880], [-90, 392], 15); plates(g, [96, 1075], [-90, 880], 15); plates(g, [672, 890], [566, 1062], 15, 2); plates(g, [672, 645], [672, 890], 15); plates(g, [618, 565], [672, 645], 15, 1); plates(g, [560, 440], [618, 565], 19, 1); plates(g, [706, 268], [560, 440], 19, 2);
      const row = (ax, ay, bx, by, n, r = 7) => { for (let i = 0; i <= n; i++) nut(g, ax + (bx - ax) * i / n, ay + (by - ay) * i / n, r, ru); }; row(692, -50, 552, -50, 2); row(498, -30, -110, 327, 8); row(-128, 402, -154, 402, 1, 5.5); row(-90, 1066, 10, 1066, 2);
X.foot(g, 580, 1100, 1090, P, ru, [630, 690, 800, 860, 980, 1040], [716, 282]); for (const y of [300, 446, 596, 746, 896]) nut(g, 726, y, 10, ru); X.chips(g, [720, 286], [1090, 286], 12, 5); X.chips(g, [-80, 340], [520, -40], 9, 11); X.chips(g, [-168, 350], [-168, 930], 7, 17);
      // the hinge blocks of the aprons on the outside
      for (const H of [H1, H2]) { g.save(); g.translate(H.x, H.y); g.rotate(H === H1 ? -0.53 : -Math.PI / 2); slab(g, [[-44, -74], [44, -74], [30, -34], [-30, -34]], P, { w: 6 }); g.restore(); }
      X.plate(g, 762, 330, 0.62, [T.name, `${T.kw} kW · 4 bars`, 'Feed 340 mm', `${T.weight} t · built ${T.year}`]); X.button(g, 862, 332, 0.56); X.stripes(g, 706, 268, 1100, 282);
    }
    // ---------- the rotor: painted once for each amount of blur, then only turned ----------
    function rotorArt(g, wear, broken) {
      // body: a cast disc with a pocket in front of each bar (the pockets make the turning visible)
      const b = g.createRadialGradient(0, 0, 20, 0, 0, R0); if (X.on) { b.addColorStop(0, '#7b828b'); b.addColorStop(0.5, '#565c65'); b.addColorStop(0.9, '#767d86'); b.addColorStop(1, '#31353c'); } else { b.addColorStop(0, '#5d6269'); b.addColorStop(1, '#4a4f56'); }
      g.fillStyle = b; g.beginPath(); for (let i = 0; i < NB; i++) for (let j = 0; j <= 14; j++) { const u = j / 14, q = i * STEP + 0.2 + u * (STEP - 0.2), rr = u > 0.62 ? R0 - 62 * Math.pow((u - 0.62) / 0.38, 1.3) : R0; g.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } g.closePath(); g.fill(); g.save(); g.clip(); X.noise(g, -R, -R, R, R);
      if (X.on) { const N = X.makeNoise(12); for (let i = 0; i < 70; i++) { const r = 70 + N.r() * 175, a = N.r() * TAU; g.strokeStyle = N.r() < 0.5 ? 'rgba(255,250,236,.09)' : 'rgba(6,8,16,.16)'; g.lineWidth = 1 + N.r() * 2; g.beginPath(); g.arc(0, 0, r, a, a + 0.2 + N.r() * 0.9); g.stroke(); } } g.restore(); g.strokeStyle = '#101216'; g.lineWidth = 3; g.stroke();
      for (const [r, w, col] of [[R0 * 0.8, 4, 'rgba(8,10,16,.55)'], [R0 * 0.785, 2, 'rgba(255,248,230,.25)'], [R0 * 0.5, 5, 'rgba(8,10,16,.55)'], [R0 * 0.483, 2, 'rgba(255,248,230,.28)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < NB; i++) {
        g.save(); g.rotate(i * STEP); poly(g, [[R0 - 78, -18], [R0 + 4, -12], [R0 + 6, 66], [R0 - 78, 78]]); g.fillStyle = '#1d2025'; g.fill();
        poly(g, [[R0 - 66, 46], [R0 + 2, 46], [R0 + 2, 61], [R0 - 66, 68]]); g.fillStyle = X.on ? lin(g, 0, 46, 0, 68, [0, '#e8bf5a'], [1, '#8a6414']) : '#8a7038'; g.fill(); nut(g, R0 - 26, 57, 5);
        const hx = 150 * Math.cos(0.8), hy = 150 * Math.sin(0.8), h = g.createRadialGradient(hx - 6, hy - 6, 4, hx, hy, 30); h.addColorStop(0, '#08090c'); h.addColorStop(1, '#23262c'); g.fillStyle = h; g.beginPath(); g.arc(hx, hy, 27, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,.32)'; g.lineWidth = 2.4; g.stroke(); g.restore();
        if (broken[i]) { g.save(); g.rotate(i * STEP); poly(g, [[R0 - 50, 0], [R0 - 8, 0], [R0 + 6, 12], [R0 - 6, 22], [R0 + 10, 34], [R0 - 2, 42], [R0 - 50, 42]]); g.fillStyle = '#8d8a84'; g.fill(); g.restore(); continue; }
        const p = barPoly(i, wear[i]).map(q => [q.x, q.y]), a = i * STEP, sn = -Math.sin(a), cs = Math.cos(a); poly(g, p); g.fillStyle = lin(g, sn * -4, cs * -4, sn * 44, cs * 44, [0, '#fbf9f2'], [0.16, '#c4c3bd'], [0.5, '#8b8c8b'], [1, '#55585c']); g.fill(); g.strokeStyle = '#15171a'; g.lineWidth = 2; g.stroke();
        g.strokeStyle = 'rgba(255,255,248,.95)'; g.lineWidth = 3; g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineTo(...p[2]); g.stroke();
      }
      g.fillStyle = '#1c1f24'; g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,.3)'; g.lineWidth = 2; g.stroke(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, v = Math.pow(Math.abs(Math.cos(a - 0.93)), 5); g.fillStyle = rgb(mixc([88, 94, 102], [240, 240, 234], v)); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 42, a, a + TAU / 24 + 0.02); g.fill(); }
      for (let i = 0; i < 8; i++) nut(g, Math.cos(i / 8 * TAU) * 54, Math.sin(i / 8 * TAU) * 54, 4.6); g.fillStyle = '#15171b'; g.fillRect(-7, -42, 14, 17); g.fillStyle = '#ffc52e'; g.fillRect(86, -6, 30, 12);
    }
    const BL = [0, 7, 16, 32, 52];                          // degrees of blur
    function rotorSprite(M, lv) {
      const key = [M.wear.map(w => Math.round(w * 10)).join(), M.broken.join()].join('|'); if (!rot || rot.key !== key) { if (rot) rot.s.forEach(drop); rot = { key, s: [] }; }
      if (rot.s[lv]) return rot.s[lv]; const n = R * 2 + 24, bk = Math.min(1.45, X.k), k = lv ? bk * 0.6 : bk, base = lv ? rotorSprite(M, 0) : null, c = off(n * k, n * k), g = c.getContext('2d'), w = c.width;
      if (!lv) { g.setTransform(k, 0, 0, k, w / 2, w / 2); rotorArt(g, M.wear, M.broken); }
      else {   // smear: average the picture with itself turned by half, a quarter, an eighth … of the angle (adding halves keeps the colours true)
        let a = base; const tmp = off(w, w), t = tmp.getContext('2d'), turn = (q, img, r) => { q.setTransform(1, 0, 0, 1, w / 2, w / 2); q.rotate(r); q.globalAlpha = 0.5; q.globalCompositeOperation = 'lighter'; q.drawImage(img, -w / 2, -w / 2, w, w); };
        for (let i = 1; i <= 6; i++) { const q = i % 2 ? t : g, o = i % 2 ? tmp : c; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, w); turn(q, a, 0); turn(q, a, BL[lv] * Math.PI / 180 / 2 ** i); a = o; } drop(tmp);
        g.setTransform(1, 0, 0, 1, w / 2, w / 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.45; g.drawImage(base, -w / 2, -w / 2, w, w); }   // (the front of the smear stays crisp enough to follow)
      return rot.s[lv] = c;
    }
    function rotor(g, sim) {
      const M = sim.m, th = M.th; let d = th - lastTh; lastTh = th; if (d < 0 || d > 40) d = 0; const deg = d * 57.3; let lv = 0; while (!X.slow && lv < 4 && deg * 0.6 > (BL[lv] + BL[lv + 1]) / 2) lv++;
      if (d < 0.3) vis = th; else vis += 0.2; const n = R * 2 + 24; g.save(); g.translate(C.x, C.y); g.rotate(-vis); g.drawImage(rotorSprite(M, lv), -n / 2, -n / 2, n, n); g.restore(); X.sheen(C.x, C.y, R0);
    }
    // ---------- the aprons ----------
    function apronArt(g, A, wn = 0) {
      const { u, n, L, th } = A, at = (s, d) => [u.x * L * s + n.x * d, u.y * L * s + n.y * d], P = mixc(X.paint(T), [70, 60, 58], 0.25);
      slab(g, [at(-0.03, -10), at(0.99, -12), at(0.9, -th), at(0.62, -th - 20), at(0.34, -th - 18), at(-0.05, -th * 0.8)], P, { w: 7 });
      for (const s of [0.13, 0.38, 0.62, 0.84]) X.pocket(g, [at(s - 0.075, -23), at(s + 0.075, -23), at(s + 0.06, -th - 6), at(s - 0.06, -th - 6)], P, 12);
      // the face: thick wear plates, polished and grooved by the stone
      const N = 4; for (let i = 0; i < N; i++) { const a = at(i / N + 0.006, 0), b = at((i + 1) / N - 0.006, 0), c = at((i + 1) / N - 0.006, -18), d = at(i / N + 0.006, -18); poly(g, [a, b, c, d]); g.fillStyle = lin(g, a[0], a[1], d[0], d[1], [0, '#efede5'], [0.25, '#a3a39f'], [1, '#4b4d51']); g.fill(); g.strokeStyle = '#15171b'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,255,248,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); if (wn) { const q = 12 * wn; g.fillStyle = 'rgba(18,20,26,.92)'; poly(g, [at(i / N + 0.012, 1), at((i + 0.3) / N, -q), at((i + 0.72) / N, -q * 0.8), at((i + 1) / N - 0.012, 1)]); g.fill(); }   // worn: hollowed out between the joints
        nut(g, ...at((i + 0.5) / N, -9), 4.6); }
      { const a = at(0.985, 2), b = at(1.02, -th * 0.72); g.strokeStyle = '#1a1c20'; g.lineWidth = 12; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.strokeStyle = '#d6d3ca'; g.lineWidth = 8; g.stroke(); }
      const h = g.createRadialGradient(-8, -9, 2, 0, 0, 25); h.addColorStop(0, rgb(mixc(P, [255, 244, 220], 0.6))); h.addColorStop(1, rgb(mixc(P, [10, 12, 24], 0.35))); g.fillStyle = '#17191d'; g.beginPath(); g.arc(0, 0, 27, 0, TAU); g.fill(); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 23, 0, TAU); g.fill(); nut(g, 0, 0, 10);
    }
    function aprons(sim) {
      const g = X.g; for (const A of sim.m.ap) { let q = [1e9, 1e9, -1e9, -1e9]; for (const s of [-0.1, 0.34, 0.62, 1.05]) for (const d of [6, -A.th - 24]) { const x = A.u.x * A.L * s + A.n.x * d, y = A.u.y * A.L * s + A.n.y * d; q = [Math.min(q[0], x - 8, -34), Math.min(q[1], y - 8, -34), Math.max(q[2], x + 8, 34), Math.max(q[3], y + 8, 34)]; }
        g.save(); g.translate(A.H.x, A.H.y); g.rotate(A.b.a); X.part('apron' + A.id, String(Math.round(sim.m.lin * 5)), q[0], q[1], q[2] - q[0], q[3] - q[1], (c) => apronArt(c, A, Math.round(sim.m.lin * 5) / 5)); g.restore(); }
    }
    // each apron is held by a hydraulic cylinder that stands outside on the housing: [grip along the apron, where the rod goes through the shell, direction out]
    const cyl = [[0.66, [176, 196], [-0.507, -0.862]], [0.36, [-133, 500], [-1, 0.02]]];
    const rodEnd = (A) => { const s = cyl[A.id][0], d = -A.th - 14, lx = A.u.x * A.L * s + A.n.x * d, ly = A.u.y * A.L * s + A.n.y * d, ca = Math.cos(A.b.a), sa = Math.sin(A.b.a); return [A.H.x + lx * ca - ly * sa, A.H.y + lx * sa + ly * ca]; };
    function rods(g, sim) { for (const A of sim.m.ap) { const e = cyl[A.id][1], [px, py] = rodEnd(A), D = Math.hypot(px - e[0], py - e[1]); g.save(); g.translate(e[0], e[1]); g.rotate(Math.atan2(py - e[1], px - e[0])); bar(g, 0, -8, D, 16, [186, 190, 194]); g.restore(); g.fillStyle = '#23262b'; g.beginPath(); g.arc(px, py, 13, 0, TAU); g.fill(); g.fillStyle = '#c9ccd0'; g.beginPath(); g.arc(px - 1, py - 1, 6, 0, TAU); g.fill(); } }
    function barrels(g, sim) {
      const L = 118; for (const A of sim.m.ap) { const [, e, o] = cyl[A.id], [px, py] = rodEnd(A), D = Math.hypot(px - e[0], py - e[1]); g.save(); g.translate(e[0], e[1]); g.rotate(Math.atan2(o[1], o[0]));
        X.part('barrel', '', 0, -44, L + 40, 88, (c) => { c.fillStyle = 'rgba(6,8,18,.35)'; c.fillRect(26, 12, L, 20); bar(c, 20, -32, 16, 64, [96, 102, 110]); nut(c, 28, -23, 4.6); nut(c, 28, 23, 4.6); bar(c, 36, -21, L - 22, 42, [236, 170, 30]); c.fillStyle = 'rgba(40,24,4,.45)'; c.fillRect(56, -21, 5, 42); c.fillRect(L - 4, -21, 5, 42); bar(c, L + 12, -24, 14, 48, [92, 98, 106]); });
        // a rod out of the end shows how far the apron is set: longer = tighter
        g.fillStyle = '#e4e4de'; g.fillRect(L + 26, -5, clamp(150 - D, 20, L) * 0.35, 10); g.restore(); }
      g.lineCap = 'round'; for (const [c, w] of [['#101114', 9], ['#3d4148', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [a, b, q, d, e2, f] of [[108, 70, 10, 60, -60, 190], [-226, 482, -240, 400, -176, 372]]) { g.moveTo(a, b); g.quadraticCurveTo(q, d, e2, f); } g.stroke(); } g.lineCap = 'butt';
    }
    // grains that fly fast are seen as streaks
    function streaks(g, sim, k) { g.strokeStyle = 'rgba(228,216,190,.26)'; g.lineWidth = 2.6; g.beginPath(); for (const p of sim.parts) { if (p.st !== 0 || p.passed || p.x > 700) continue; const v2 = p.vx * p.vx + p.vy * p.vy; if (v2 < 1.1e6) continue; g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.014 * k, p.y - p.vy * 0.014 * k); } g.stroke(); }
    // ---------- chains over the inlet ----------
    const sw = Array.from({ length: 6 }, () => ({ a: 0, v: 0 })); let ct = 0;
    function chains(g, sim, near, dt) {
      const M = sim.m; dt = Math.min(dt, 0.03); if (!near) { ct += dt; for (let i = 0; i < 6; i++) { const s = sw[i]; let f = Math.sin(ct * 3 + i * 1.7) * 0.6 * (M.w / M.wR); const x = 600 + i * 15; for (const b of sim.rocks) { if (b.x > 560 && b.x < 740 && b.y < 260 && Math.abs(b.x - x) < b.rock.rad) { const lim = clamp((x - (b.x - b.rock.rad)) / 150, 0, 0.9) * (b.vx < 0 ? 1 : -1); f += lim * 26; } } f += (M.chain || 0) * 20; s.v += (-s.a * 40 - s.v * 3.4 + f) * dt; s.a = clamp(s.a + s.v * dt, -0.9, 0.9); } }
      g.beginPath(); for (let i = near ? 3 : 0; i < (near ? 6 : 3); i++) { const s = sw[i], L = 178 + (i * 37 % 22), n = 8; let x = 612 + (i % 3) * 26 + (near ? 9 : 0), y = 10; g.moveTo(x, y); for (let j = 0; j < n; j++) { const a = s.a * (0.35 + 0.65 * j / n); x += Math.sin(a) * L / n; y += Math.cos(a) * L / n; g.lineTo(x, y); } }
      g.lineCap = 'round'; g.strokeStyle = near ? '#101215' : '#0a0b0e'; g.lineWidth = 11; g.setLineDash([9, 9]); g.stroke(); g.strokeStyle = near ? '#b9bcbe' : '#6a6d70'; g.lineWidth = 6.5; g.stroke(); g.strokeStyle = near ? '#565a60' : '#303337'; g.lineWidth = 4; g.lineDashOffset = 9; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; g.lineCap = 'butt';
    }
    return { BX, lit: [120, 50, 1150, 1170], back, front, streaks, reset() { if (rot) rot.s.forEach(drop); rot = null; },
      behind(g, sim, dt) { rotor(g, sim); chains(g, sim, false, dt); }, before(g, sim, dt) { rods(g, sim); aprons(sim); chains(g, sim, true, dt); }, over(g, sim) { barrels(g, sim); } };
  }
  // worn bars: a duller, uneven beat; a bar with a piece gone: one heavy knock a turn (that is how the ground man hears it)
  const sound = (sim) => { const M = sim.m, u = clamp(M.w / M.wR, 0, 1.4), l = clamp(M.power / (T.kw * 1000), 0, 1.6), w = clamp(Math.max(...M.wear), 0, 1), v = clamp(M.vib, 0, 1); return { g: 0.09 * u * u + 0.03 * u * l + 0.05 * v + 0.02 * w * w * u, f: 180 + 620 * u * (1 - 0.35 * w * w), l: Math.max(1, (v > 0.12 ? 1 : w > 0.75 ? NB / 2 : NB) * M.w / TAU), o: Math.max(20, 2 * NB * M.w / TAU), og: 0.035 * u + 0.03 * v }; };
  return { art, sound, T, SIZES, size, C, R, R0, NB, HOUSE, H1, H2, OUT_Y, home: { x: 600, y: 120 }, layout, inside, build, drive, after, impact, grain, info, setGaps, gap1Of, gapOf, barPoly, newBars, turnBars, canTurn, newLiners, barJob, linJob, WEARPX,
    defaults: { feed: 220, tip: 38, gap: 30 }, sliders: [['feed', 0, 420], ['tip', 20, 45], ['gap', 25, 120]], stillAt, says, real: true, clear, held, wearOut: (sim) => { sim.m.wear = [1, 1, 1, 1]; }, out: [4, 70], full: [{ n: 9, x0: -30, x1: 600, y0: 150, y1: 420, mm: [60, 230], vy: 100, ok: (x, y, r) => Math.hypot(x - C.x, y - C.y) > R + r + 6 && y > 300 - x * 0.4 }, { n: 14, x0: -70, x1: 60, y0: 480, y1: 860, mm: [45, 100], vy: 300, ok: (x, y, r) => Math.hypot(x - C.x, y - C.y) > R + r + 4 }], mouth: { x0: 568, x1: 706, y: 250 }, deep: [262, 440], bareFeed: 170, feedMin: 60, lipY: 0, dropY: 110, noOver: true, deckK: 0.62, free: restart,
    keep: (sim) => ({ size: T.size, wear: +clamp(Math.max(sim.m.barsLeft < NB ? 1 : Math.max(...sim.m.wear), sim.m.lin), 0, 1).toFixed(4), bars: sim.m.wear.map(w => +w.toFixed(4)), broken: sim.m.broken.slice(), side: sim.m.side, lin: +sim.m.lin.toFixed(4), rot: +sim.m.rot.toFixed(4) }), worn: (sim) => sim.m.barsLeft < NB ? 1 : Math.max(...sim.m.wear),
    level: (sim) => sim.rocks.reduce((a, b) => a + (b.x < 770 && !b.rock.passed && !b.rock.out ? b.rock.A : 0), 0) / 6e4, quality, auto };
})();
if (typeof Stations !== 'undefined') Stations.add({ id: 'hsi', name: 'Impact crusher', short: 'Impact', kind: 'secondary', blurb: 'Four bars throw the stone against two aprons. Fast, fierce and good for chippings.',
  owned: (s) => !!(s.up && s.up.hsi && !s.up.kjegle), KIT: MachineSim.KIT, RATE: { steel: 0.15, trip: 0.08 }, make: (s, o = {}) => { const z = s.up && s.up.kjegle && s.up.cone > 2 ? s.up.cone : 4, q = o.set; Impactor.size(z); return new MachineSim(s, { ...o, set: q && (q.size === undefined || q.size === z) ? q : {}, machine: Impactor }); },   // (another size since last time: its own settings)
  ui: { views: { Machine: [-170, -100, 1230, 1222], Rotor: [-60, 60, 720, 1010], Plant: [-1900, -900, 2300, 1330] },
    rows: (m) => [m.feedRow('Feeder', 20), { id: 'tip', lab: 'Rotor speed', min: 20, max: 45, step: 1, get: () => m.set.tip, set: (v) => { m.set.tip = clamp(v, 20, 45); }, show: (v) => `${Math.round(v)} m/s` },
      { id: 'gap', lab: 'Apron gap', min: 25, max: 120, step: 5, get: () => m.gap('gap'), set: (v) => m.setGap('gap', v), show: (v) => `${Math.round(v)} mm` }],
    btns: (m) => [m.goBtn(), ...(m.kit.hydro ? [{ t: 'Clear', small: () => m.clearing > 0 ? 'emptying' : 'open the aprons', cls: () => !(m.clearing > 0) && (m.m.state === 'trip' || m.jam && m.jam.kind === 'lump') ? 'call now' : '', on: () => Impactor.clear(m) ? ['The aprons open, and the rotor turns slowly until it is empty.', 'warn'] : null }] : []), { t: () => Impactor.canTurn(m) ? 'Turn bars' : 'New bars', small: () => m.fitT > 0 ? 'locked out' : `${Math.round(clamp(Impactor.info(m).wear, 0, 1) * 100)}% worn`, cls: () => Impactor.info(m).wear > 0.85 ? 'call' : '', on: () => Impactor.barJob(m) },
      { t: 'New liners', small: () => m.fitT > 0 ? 'locked out' : `${Math.round(clamp(m.m.lin, 0, 1) * 100)}% worn`, cls: () => m.m.lin > 0.85 ? 'call' : '', on: () => Impactor.linJob(m) }, ...(m.pile ? [] : [m.loadBtn(), m.slowBtn()])],
    gauges: (m) => [{ lab: 'Motor', get: () => m.avgLoad, max: 1.5, band: [0.5, 1], hot: 1.08 }, { lab: 'Rotor speed', sub: () => `${Math.round(m.m.tipV || 0)} m/s`, get: () => (m.m.tipV || 0) / 45, max: 1 }, { lab: 'Output', sub: () => `${Math.round(m.tphNow)} t/h`, get: () => m.tphNow / (m.tier.goodTph * 1.5), max: 1 }, { lab: 'Blow bars', get: () => clamp(1 - Impactor.info(m).wear, 0, 1), max: 1, band: [0.15, 1] }, { lab: 'Liners', get: () => clamp(1 - m.m.lin, 0, 1), max: 1, band: [0.15, 1] }],
    tip: (m) => { const jt = m.jamTip(); if (jt) return jt; const M = m.m, w = Impactor.info(m).wear, S = m.set;
      if (m.clearing > 0) return ['The aprons are open. The housing empties.', 'warn']; if (M.broken.some(b => b)) return ['A bar is broken and the whole crusher shakes. It wears the rotor out. Stop it, and fit new bars.', 'bad']; if (M.state === 'trip') return [m.kit.hydro ? 'It is packed with stone and has stopped. Tap More, then Clear. Then Start.' : 'It is packed with stone and has stopped. Set Feeder to 0, then press Start.', 'bad']; if (M.rot > 0.6 && M.vib > 0.05) return ['The rotor is worn and shakes. Fit new bars: the rotor is welded up at the same time.', 'bad']; if (M.state === 'stop') return ['Press Start. The feeder waits until the rotor is up to speed.', '']; if (w > 0.95) return [Impactor.canTurn(m) ? 'The blow bars are worn on this side. Stop, and turn them.' : 'The blow bars are worn on both sides. Stop, and fit new ones.', 'bad']; if (M.lin > 0.95) return ['The liners are worn through, and the stone breaks badly. Stop, and fit new ones.', 'bad']; if (M.starting) return ['The rotor is speeding up. The feeder waits.', ''];
      if (w > 0.8 && w <= 0.95) return [Impactor.canTurn(m) ? 'The blow bars are nearly worn on this side. Turn them after the shift in the Workshop, or stop and do it now.' : 'The blow bars are nearly worn out. Change them after the shift in the Workshop, or stop and do it now.', 'warn']; if (M.lin > 0.8 && M.lin <= 0.95) return ['The liners in the housing are nearly worn out. Change them after the shift in the Workshop, or stop and do it now.', 'warn'];
      if (M.tipV < S.tip * 0.88) return ['The rotor is losing speed. Feed less.', 'bad']; if (m.avgLoad > 1.05) return ['The motor is overloaded. Feed less.', 'warn']; if (m.winKg > 60 && m.under(4) > 0.4) return ['A lot of dust. Slow the rotor or open the gap.', 'warn']; if (m.winKg > 60 && w > 0.6 && m.under(63) < 0.75) return ['Worn bars hit softer: fewer amps and coarser stone. Close the gap a little.', 'warn']; if (m.winKg > 60 && m.under(63) < 0.55) return ['Coarse stone. Close the gap or speed up the rotor.', 'warn']; if (m.avgLoad < 0.45) return ['The motor has power to spare. Feed more.', '']; return m.zone > 0.6 ? ['Well fed! This pays best.', ''] : ['It runs well.', '']; },
    help: ['You set the feeder, and nobody stops it for you: too much stone, and the rotor slows down until it is packed. AUTO is only the driver who keeps coming with loads.', 'More speed and a smaller gap make finer stone, but wear the bars faster.', 'A block in the inlet: hit it with the sledge, or pull it out with the chain. The chain takes steel off the feeder too. Stone inside: stop, and open the aprons with Clear, or open the gap and use the pry bar.'] } });
