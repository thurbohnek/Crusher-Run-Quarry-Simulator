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
  const T = { id: 'hsi', name: 'HSI-1212', title: 'Impact crusher', mmpx: 2, slices: 2.5, kw: 250, weight: 14, year: 2024, rust: 0.05, paint: [[158, 46, 26], [104, 28, 18]],
    feeder: 3600, feedMm: [70, 340, 180], loadA: 0.6e6, maxCurrent: 1.72, tip: [20, 45], tipRated: 35, cap: 250 };
  const C = { x: 330, y: 690 }, R = 300, R0 = 245, NB = 4, STEP = TAU / NB, BARLIFE = 9000;   // tonnes of granite a set of bars lasts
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

  function build(sim) {
    const M = sim.m, W = sim.world, S = sim.set;
    M.R = R; M.wear = S.wear ? S.wear.slice() : [0, 0, 0, 0]; M.broken = [0, 0, 0, 0]; M.vib = 0; M.hits = 0; M.cnt = { bar: 0, apron: 0, wall: 0 };
    M.wR = T.tipRated * 1000 / (R * T.mmpx); M.T0 = T.kw * 1000 / M.wR; M.I = 900; M.th = 0; M.spray = 0;
    const hub = new Phys.Body(Phys.KINEMATIC, C.x, C.y, 0); hub.tag = 'rotor';
    hub.addShape(Array.from({ length: 28 }, (_, i) => ({ x: R0 * Math.cos(i / 28 * TAU), y: R0 * Math.sin(i / 28 * TAU) })), { friction: 0.3, restitution: 0.1, tag: 'rotor' }); W.add(hub); M.hub = hub;
    // the bars as real bodies: only while the rotor turns slowly or stands still
    const bars = new Phys.Body(Phys.KINEMATIC, C.x, C.y, 0); bars.tag = 'rotor'; M.barS = [];
    for (let i = 0; i < NB; i++) M.barS.push(bars.addShape(barPoly(i, 0), { friction: 0.4, restitution: 0.1, tag: 'rotor' })); W.add(bars); M.bars = bars;
    const hs = new Phys.Body(Phys.STATIC); hs.tag = 'house'; const o = { friction: 0.38, restitution: 0.2, tag: 'liner' };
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
    const M = sim.m, S = sim.set, set = S.tip * 1000 / (R * T.mmpx) * (M.creep ? 0.05 : 1);
    M.barsLeft = M.broken.filter(b => !b).length;
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * (0.03 + 0.05 * (M.w / M.wR) ** 2), 1.25);
    M.amps = M.state === 'run' ? (0.28 + 0.72 * M.ir) * T.kw * T.maxCurrent : 0;
    M.tipV = M.w * R * T.mmpx / 1000; M.feedOk = M.w > 0.8 * set && !M.creep;
    if (M.state === 'run' && (M.heat > 1 || M.stallT > 1.5)) sim.trip(M.heat > 1 ? 'heat' : 'stall');
    // a broken or uneven set of bars throws the rotor out of balance
    const mean = M.wear.reduce((a, b) => a + b, 0) / NB; let un = 0; M.wear.forEach((w, i) => { un += Math.abs(w - mean) * 0.6 + M.broken[i] * 1.2; });
    M.vib += (un * (M.w / M.wR) ** 2 - M.vib) * Math.min(1, dt * 3); if (M.vib > 0.8) { M.vibT = (M.vibT || 0) + dt; if (M.vibT > 1.6) { M.vibT = 0; sim.trip('vibration'); } } else M.vibT = 0;
    // slow: the bars are bodies and carry the stones round. Fast: only the sweep below strikes
    const slow = M.tipV < 2.6; M.slow = slow; M.bars.mask = slow ? 0xFFFF : 0; M.bars.w = slow ? -M.w : 0; M.bars.shapes.forEach((s, i) => { s.off = !slow || M.broken[i]; });
    if (!slow) { M.bars.a = -M.th; M.bars.dirty = true; } else M.th = -M.bars.a;
    // aprons: set by their cylinders, pushed back by steel or a stone that will not break
    for (const A of M.ap) {
      const back = A.v > 0 ? A.v : -1.2; A.open = clamp(A.open + back * dt, 0, 0.3); A.v = Math.max(0, A.v - dt * 22);
      const want = A.tgt + A.up * A.open + (S.clear || M.state === 'stop' && S.openUp ? A.up * 0.26 : 0), d = clamp(want - A.a, -2.4 * dt, 2.4 * dt) * (A.open > 0.004 ? 3 : 0.25); A.a += d;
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
      if (b.dead || b.y > OUT_Y || b.x > 760) continue; const dx = b.x - C.x, dy = b.y - C.y, rr = b.rock.rad + M.R; if (dx * dx + dy * dy > rr * rr) continue;
      if (sim.time < (b.rock.freeT || 0) || !firstTouch(M, b) || _q.rel > dth) continue;
      // which bar?
      const ang = Math.atan2(_q.y - C.y, _q.x - C.x); let i = Math.round((ang + M.th + _q.rel) / STEP) % NB; if (i < 0) i += NB; if (M.broken[i] || _q.r > barR(M.wear[i]) + 1) continue;
      strike(sim, b, i, _q, period); if (--left <= 0) break;
    }
    M.th += dth;
  }
  const VMAX = 4600;                                       // px/s a stone may fly in the picture (the engine stops at 6000)
  function throwAt(b, vt, tx, ty, nx, ny, out) { const v = vt * 1000 / T.mmpx, e = Math.min(v, VMAX); b.vx = (tx + nx * out) * e; b.vy = (ty + ny * out) * e; b.rock.vk = v / e; }
  function strike(sim, b, i, q, period) {
    const M = sim.m, r = b.rock, dx = q.x - C.x, dy = q.y - C.y, l = Math.hypot(dx, dy) || 1, nx = dx / l, ny = dy / l, tx = ny, ty = -nx;   // the way the bar moves
    const mm = T.mmpx, vb = M.w * l * mm / 1000, x = q.x, y = q.y, vs = (b.vx * tx + b.vy * ty) * mm / 1000 * (r.vk || 1), dv = vb - vs; r.freeT = sim.time + period * 0.55;
    if (dv < 0.8) return;
    const pen = clamp((barR(M.wear[i]) - q.rmin) / 26, 0.12, 1), m = r.mass, eff = 0.35 + 0.65 * pen;
    M.pendingJ += 0.8 * m * vb * dv * eff * T.slices; M.hits++; M.cnt.bar++;
    const t = m * sim.TLm / 1000, k = (dv / 35) ** 2 * eff;
    const g = dv * m; if (g > 25) sim.emit('impact', { x, y, v: Math.min(16, dv * 0.5), m: Math.min(m, 60), steel: true, mat: r.mat.key });
    if (r.steel) { steelHit(sim, b, i, x, y, dv, nx, ny, tx, ty, vb); return; }
    M.wear[i] = Math.min(1.1, M.wear[i] + t * (r.mat.ai + 0.012) / (BARLIFE / NB * 0.56) * k * 0.55);
    if (r.mat.soil) { b.vx = tx * 1800 + nx * 700; b.vy = ty * 1800 + ny * 700; sim.crumble(b, x, y, 1, 200); return; }
    // a stone between a bar and the lip of an apron has nowhere to go: it is sheared off there
    let need = 1; for (const A of M.ap) { const c = Math.cos(A.b.a), s = Math.sin(A.b.a), px = A.H.x + A.tip.x * c - A.tip.y * s, py = A.H.y + A.tip.x * s + A.tip.y * c, gap = Math.hypot(px - C.x, py - C.y); if (q.rmax > gap - 3 && Math.hypot(b.x - px, b.y - py) < r.rad + 46) { need = 0.3; r.lip = A; } }
    const out = 0.22 + 0.3 * sim.rng(); throwAt(b, vb * (0.86 + 0.2 * sim.rng()) * (0.55 + 0.45 * pen), tx, ty, nx, ny, out); b.w = (sim.rng() - 0.6) * 26;
    const E = 0.5 * m * dv * dv * 0.6 * eff;
    if (!hurt(sim, b, E, x, y, need, 1 + 0.02 * dv) && need < 1 && E < 60 * m) r.lip.v = Math.max(r.lip.v, 3);   // cannot break it: the apron gives way
  }
  // blow energy adds up in a stone until it is enough to halve it (Bond); a hard blow gives more and smaller pieces
  function hurt(sim, b, E, x, y, need, dust) {
    const r = b.rock; r.dmgJ = (r.dmgJ || 0) + E; const N = 0.6 * need * Rocks.bondJ(r.mat, r.mass, r.De, r.De * 0.5);
    if (r.dmgJ < N) { if (r.dmgJ > N * 0.45 && r.stage === 0 && r.De > 90) { r.stage = 1; sim.crackRock(b, Math.atan2(b.y - y, b.x - x)); } return false; }
    const big = clamp(r.De / 150, 0.6, 1.6), K = clamp(Math.round(1.6 + Math.sqrt(r.dmgJ / N) * 1.25 * big), 2, 7), vk = r.vk;
    const kids = sim.shatter(b, K, x, y, { fines: clamp((0.018 + 0.012 * Math.min(4, r.dmgJ / N)) * (dust || 1), 0.01, 0.16), kick: 260, spin: 14, lift: 0 });
    if (kids) for (const k of kids) { k.rock.vk = vk; k.rock.freeT = r.freeT; k.w = clamp(k.w, -22, 22); } return true;
  }
  function steelHit(sim, b, i, x, y, dv, nx, ny, tx, ty, vb) {
    const M = sim.m; sim.emit('sparks', { x, y }); sim.emit('sparks', { x, y }); throwAt(b, vb * 0.8, tx, ty, nx, ny, 0.2 + 0.4 * sim.rng()); b.w = (sim.rng() - 0.5) * 30;
    for (const A of M.ap) A.v = Math.max(A.v, 5);                                  // the aprons are thrown back so it can get out
    if (dv < 6) return; const k = (dv / 35) ** 2; M.wear[i] = Math.min(1.1, M.wear[i] + 0.05 * k); M.steelHits = (M.steelHits || 0) + 1;
    if (sim.rng() < 0.16 * k) { M.broken[i] = 1; sim.emit('toggle', { x, y }); sim.tell('barBroken', { i }); } else sim.tell('steelHit');
  }
  // a stone that lands on an apron or the liners: here the speed it really had counts (vk), not the one in the picture
  function impact(sim, e, b, other) {
    const r = b.rock; if (!r || b.dead || r.passed) return; const tag = other.tag; if (tag !== 'apron' && tag !== 'liner') { if (r.vk > 1 && other.body.rock) r.vk = 1 + (r.vk - 1) * 0.5; return; }
    const M = sim.m, v = e.speed * T.mmpx / 1000 * (r.vk || 1); r.vk = 1 + ((r.vk || 1) - 1) * 0.35;
    if (v < 5) return; M.cnt[tag === 'apron' ? 'apron' : 'wall']++;
    if (r.steel) { sim.emit('sparks', { x: e.x, y: e.y }); if (tag === 'apron') M.ap[other.user.apron].v = 4; return; }
    if (!r.mat.soil) hurt(sim, b, 0.5 * r.mass * v * v * 0.62, e.x, e.y, 1, 1.2);
  }
  // ---------- after the physics step ----------
  function after(sim, dt) {
    const M = sim.m;
    for (const A of M.ap) { A.b.a = A.a; A.b.w = 0; }
    for (const b of sim.rocks) {
      if (b.x > 690 || b.rock.passed) continue; const r = b.rock;
      // the chains in the inlet let the feed in and stop what is thrown back at it
      if (b.x > 600 && b.y < 250 && b.vx > 60) { b.vx *= 0.35; r.vk = 1; M.chain = Math.min(1, (M.chain || 0) + 0.25); }
      // nothing may lie still in the housing while the rotor runs: the whole machine shakes
      if (M.w > 3) { const v = Math.abs(b.vx) + Math.abs(b.vy); r.lazy = v < 70 ? (r.lazy || 0) + dt : 0; if (r.lazy > 0.7) { r.lazy = 0.3; b.vx += (C.x - b.x) * 0.5 + (sim.rng() - 0.5) * 160; b.vy -= 60 + sim.rng() * 140; } }
    }
    M.chain = (M.chain || 0) * Math.exp(-dt * 3);
  }
  // grains: the bars throw them round too, and the hard ones are knocked smaller
  function grain(sim, p, dt) {
    const dx = p.x - C.x, dy = p.y - C.y, r2 = dx * dx + dy * dy, M = sim.m; if (r2 > R * R || p.y > OUT_Y) { if (p.x > 600 && p.x < 700 && p.y < 250 && p.vx > 0) p.vx *= 0.5; return; }
    const r = Math.sqrt(r2) || 1, nx = dx / r, ny = dy / r; if (r < R0) { p.x = C.x + nx * R0; p.y = C.y + ny * R0; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; } }
    if (M.slow || r > M.R || sim.rng() > dt * M.w / STEP) return;
    const v = Math.min(2300, M.tipV * 1000 / T.mmpx) * (0.6 + 0.4 * sim.rng()), o = 0.3 + 0.4 * sim.rng(); p.vx = (ny + nx * o) * v; p.vy = (-nx + ny * o) * v; M.pendingJ += 0.6 * p.kg * M.tipV * M.tipV * T.slices;
    if (!p.mat.steel && !p.soil) { const e = 0.3 * M.tipV * M.tipV, n = Rocks.bondJ(p.mat, 1, Math.max(2, p.size), Math.max(1, p.size * 0.5)); if (sim.rng() < e / n * 0.7) { p.size *= 0.5 + 0.3 * sim.rng(); p.r = Math.max(0.9, p.r * 0.8); } }
  }
  function newBars(sim) { const M = sim.m; M.wear = [0, 0, 0, 0]; M.broken = [0, 0, 0, 0]; M.vib = 0; }
  const OUT_Y = 1072;
  function info(sim) {
    const M = sim.m, w = Math.max(...M.wear); return { amps: M.amps, ampsMax: T.kw * T.maxCurrent, speed: M.tipV, speedTxt: M.tipV.toFixed(0) + ' m/s', rpm: M.w * 60 / TAU, wear: M.barsLeft < NB ? 1.1 : w, load: sim.rocks.reduce((a, b) => a + (b.x < 700 && !b.rock.passed ? b.rock.A : 0), 0) / 1.1e5 };
  }

  // ============ the picture (called only with a screen; X: what render.js lends out) ============
  function art(X) {
    const { off, painted, bolt, tex, rgb, mixc } = X, BX = { x: -300, y: -130, w: 1400, h: 1400 }; let rot = null, apS = [], vis = 0, lastTh = 0;
    const poly = (g, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
    const noise = (g) => g.createPattern(tex.noise, 'repeat');
    const mix = (a, b, t) => rgb(mixc(a, b, t));
    // manganese steel: worn bright where the stone hits, brown in the joints
    function liner(g, ax, ay, bx, by, th, n) {
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), k = n || Math.max(1, Math.round(L / 104)); g.save(); g.translate(ax, ay); g.rotate(Math.atan2(dy, dx));
      for (let i = 0; i < k; i++) { const x = i * L / k, w = L / k - 3, c = g.createLinearGradient(0, 0, 0, -th); c.addColorStop(0, '#a9a69e'); c.addColorStop(0.22, '#7f7e7a'); c.addColorStop(1, '#4a4a4a'); g.fillStyle = c; g.beginPath(); g.moveTo(x + 2, 0); g.lineTo(x + w, 0); g.lineTo(x + w, -th); g.lineTo(x + 2, -th); g.fill(); g.fillStyle = noise(g); g.fill();
        g.fillStyle = 'rgba(255,250,236,.4)'; g.fillRect(x + 3, -1.8, w - 4, 1.8); g.fillStyle = 'rgba(20,16,14,.6)'; g.fillRect(x + w, -th, 4, th); g.fillStyle = 'rgba(110,64,34,.4)'; g.fillRect(x + w - 3, -th, 3, th);
        bolt(g, x + w / 2, -th / 2, Math.min(4.6, th * 0.3)); }
      g.restore();
    }
    // the shadow a thing throws down and to the right on what is behind it
    const soft = (g, x0, y0, x1, y1, a0, a1) => { const c = g.createLinearGradient(x0, y0, x1, y1); c.addColorStop(0, `rgba(8,10,18,${a0})`); c.addColorStop(1, `rgba(8,10,18,${a1})`); return c; };
    function back(sim, k) {
      const c = off(BX.w * k, BX.h * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -BX.x * k, -BX.y * k);
      // concrete under the left foot, and the motor on the plinth beside the housing
      X.Look.concrete(g, -230, 60, 1086, 1130);
      { g.fillStyle = '#26282b'; g.fillRect(-300, 676, 130, 16); const m = g.createLinearGradient(0, 560, 0, 676); m.addColorStop(0, '#7ba0bf'); m.addColorStop(0.45, '#4c7397'); m.addColorStop(1, '#22384d'); g.fillStyle = m; g.fillRect(-300, 562, 112, 114); g.fillStyle = 'rgba(0,0,0,.3)'; for (let x = -294; x < -192; x += 9) g.fillRect(x, 566, 3, 106); }
      // the far side wall inside the housing: wear plates with bolts, darker the deeper
      const IN = HOUSE.slice(0, 5).concat([[96, 1090], [566, 1090]], HOUSE.slice(8));
      painted(g, IN.map(p => p.slice()), [66, 70, 75], 0.8, 0.12); g.save(); poly(g, IN); g.clip();
      for (let y = 70, j = 0; y < 1090; y += 122, j++) { g.fillStyle = 'rgba(6,8,12,.42)'; g.fillRect(-90, y, 800, 3); g.fillStyle = 'rgba(255,250,236,.08)'; g.fillRect(-90, y + 3, 800, 2);
        for (let x = -90 + (j % 2) * 70; x < 700; x += 140) { g.fillStyle = 'rgba(6,8,12,.36)'; g.fillRect(x, y, 3, 122); g.fillStyle = 'rgba(255,250,236,.07)'; g.fillRect(x + 3, y, 2, 122); for (const [a, b] of [[22, 26], [118, 26], [22, 100], [118, 100]]) bolt(g, x + a, y + b, 4); } }
      // scoured lighter in a ring where the stone flies
      const s = g.createRadialGradient(C.x, C.y, R * 0.98, C.x, C.y, R * 1.55); s.addColorStop(0, 'rgba(214,204,184,.24)'); s.addColorStop(0.35, 'rgba(214,204,184,.12)'); s.addColorStop(1, 'rgba(214,204,184,0)'); g.fillStyle = s; g.fillRect(-100, 0, 820, 1100);
      g.fillStyle = soft(g, 0, 60, 0, 1090, 0.02, 0.62); g.fillRect(-100, 0, 820, 1100); g.fillStyle = soft(g, -90, 0, 60, 60, 0.5, 0); g.fillRect(-90, 300, 170, 800); g.fillStyle = soft(g, 250, 90, 290, 220, 0.55, 0); g.beginPath(); g.moveTo(560, 10); g.lineTo(-90, 392); g.lineTo(-90, 560); g.lineTo(700, 130); g.lineTo(700, 10); g.fill();
      // shade under the rotor
      const r = g.createRadialGradient(C.x + 14, C.y + 26, R * 0.82, C.x + 14, C.y + 26, R * 1.12); r.addColorStop(0, 'rgba(6,8,14,.75)'); r.addColorStop(1, 'rgba(6,8,14,0)'); g.fillStyle = r; g.beginPath(); g.arc(C.x + 14, C.y + 26, R * 1.12, 0, TAU); g.fill();
      g.restore(); X.Look.pit(g); X.Look.finish(c, k, { light: 0, rimA: 0.35 }); return c;
    }
    function front(sim, k) {
      const c = off(BX.w * k, BX.h * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -BX.x * k, -BX.y * k); const P = T.paint[0], D = T.paint[1];
      // right: one welded body under the feeder, as on the jaw crushers
      const body = [[706, 268], [1100, 268], [1100, 1090], [566, 1090], [566, 1062], [672, 890], [672, 645], [618, 565], [560, 440]]; painted(g, body, P, 1, T.rust);
      g.save(); poly(g, body); g.clip(); for (const y of [420, 570, 720, 870, 1020]) { const s = g.createLinearGradient(0, y + 14, 0, y + 46); s.addColorStop(0, 'rgba(12,14,24,.42)'); s.addColorStop(1, 'rgba(12,14,24,0)'); g.fillStyle = s; g.fillRect(560, y + 14, 540, 32); g.fillStyle = 'rgba(12,14,24,.16)'; g.fillRect(560, y, 540, 14); g.fillStyle = 'rgba(255,244,218,.4)'; g.fillRect(560, y - 3, 540, 4); }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; const cut = [[706, 268], [560, 440], [618, 565], [672, 645], [672, 890], [566, 1062]]; g.lineWidth = 58; g.strokeStyle = 'rgba(12,14,24,.2)'; g.beginPath(); cut.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore();
      // roof and left wall: a thick shell cut open, a flange with bolts all the way round
      const shell = [[712, 10], [560, 10], [-90, 392], [-90, 880], [96, 1075], [84, 1090], [-60, 1090], [-176, 950], [-176, 338], [528, -76], [712, -76]]; painted(g, shell, P, 1, T.rust);
      g.save(); poly(g, shell); g.clip(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 2; g.beginPath(); for (let i = -1300; i < 1300; i += 12) { g.moveTo(i, 1100); g.lineTo(i + 1200, -100); } g.save(); g.lineWidth = 2; const inn = new Path2D(); [[712, 10], [560, 10], [-90, 392], [-90, 880], [96, 1075]].forEach((q, i) => i ? inn.lineTo(q[0], q[1]) : inn.moveTo(q[0], q[1])); g.restore(); g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1; g.strokeStyle = rgb(P, 0.9); g.lineWidth = 0; 
      // the outer half of the shell is whole (not cut): paint it over the hatching
      g.fillStyle = X.steelFill(g, P, -176, -76, 560, 1090, 0.2); const outer = [[712, -20], [544, -20], [-120, 370], [-120, 896], [40, 1090], [-300, 1090], [-300, 200], [500, -300], [712, -300]]; poly(g, outer); g.fill(); g.fillStyle = noise(g); g.fill(); g.strokeStyle = 'rgba(10,8,12,.5)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,240,214,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(712, -23); g.lineTo(543, -23); g.lineTo(-123, 368); g.stroke(); g.restore();
      const bolts = (ax, ay, bx, by, n) => { for (let i = 0; i <= n; i++) bolt(g, ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 6.5); }; bolts(690, -46, 560, -46, 2); bolts(500, -26, -126, 342, 9); bolts(-148, 420, -148, 900, 7);
      // wear plates, bolted on all round
      liner(g, 560, 10, 706, 10, 14); liner(g, -90, 392, 560, 10, 14); liner(g, -90, 880, -90, 392, 14); liner(g, 96, 1075, -90, 880, 14); liner(g, 672, 890, 566, 1062, 14, 2); liner(g, 672, 645, 672, 890, 14); liner(g, 618, 565, 672, 645, 14, 1); liner(g, 560, 440, 618, 565, 18, 2); liner(g, 706, 262, 560, 440, 18, 2);
      // type plate and control box
      g.save(); g.translate(690, 664); g.scale(0.6, 0.6); g.fillStyle = '#d6cfbe'; g.fillRect(0, 0, 150, 92); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(3, 3, 144, 86); g.fillStyle = '#2a2721'; g.font = '700 23px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'left'; g.fillText(T.name, 12, 28); g.font = '600 16px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(`${T.kw} kW · 4 bars`, 12, 48); g.fillText('Feed 340 mm', 12, 66); g.fillText(`${T.weight} t · built ${T.year}`, 12, 83); for (const [x, y] of [[8, 8], [142, 8], [8, 84], [142, 84]]) bolt(g, x, y, 3); g.restore();
      g.save(); g.translate(704, 776); g.scale(0.55, 0.55); g.fillStyle = '#c9c4b6'; g.fillRect(0, 0, 84, 92); g.strokeStyle = '#4b483f'; g.lineWidth = 2; g.strokeRect(0, 0, 84, 92); g.fillStyle = '#f2c919'; g.beginPath(); g.arc(42, 50, 23, 0, TAU); g.fill(); g.fillStyle = '#d4211a'; g.beginPath(); g.arc(42, 50, 16, 0, TAU); g.fill(); g.restore();
      // warning stripes on the lip of the feed plate
      g.save(); g.beginPath(); g.rect(706, 268, 394, 12); g.clip(); for (let i = -2; i < 42; i++) { g.fillStyle = i & 1 ? '#1b1b1b' : '#e9b11c'; g.beginPath(); g.moveTo(706 + i * 12, 268); g.lineTo(718 + i * 12, 268); g.lineTo(706 + i * 12, 280); g.lineTo(694 + i * 12, 280); g.fill(); } g.restore();
      X.Look.finish(c, k, { light: 0.7, box: [(-180 - BX.x) * k, (-80 - BX.y) * k, 1150 * k, 1170 * k] }); return c;
    }
    // ---------- the rotor: drawn once for each amount of blur, then only turned ----------
    function rotorArt(g, wear, broken) {
      // body: a cast disc with a pocket in front of each bar (the pockets make the turning visible)
      const b = g.createRadialGradient(0, 0, 20, 0, 0, R0); b.addColorStop(0, '#5d6269'); b.addColorStop(0.55, '#4a4f56'); b.addColorStop(0.92, '#5a6067'); b.addColorStop(1, '#34383d');
      g.fillStyle = b; g.beginPath();
      for (let i = 0; i < NB; i++) { const a = i * STEP; for (let j = 0; j <= 14; j++) { const u = j / 14, q = a + 0.2 + u * (STEP - 0.2), rr = u > 0.62 ? R0 - 62 * Math.pow((u - 0.62) / 0.38, 1.3) : R0; g.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } }
      g.closePath(); g.fill(); g.fillStyle = noise(g); g.fill(); g.strokeStyle = '#16181b'; g.lineWidth = 3; g.stroke();
      for (const [r, w, col] of [[R0 * 0.8, 3, 'rgba(10,12,16,.5)'], [R0 * 0.79, 2, 'rgba(255,248,230,.14)'], [R0 * 0.5, 4, 'rgba(10,12,16,.5)'], [R0 * 0.485, 2, 'rgba(255,248,230,.16)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < NB; i++) {
        g.save(); g.rotate(i * STEP);
        // the wedge that holds the bar
        g.fillStyle = '#23262a'; g.beginPath(); g.moveTo(R0 - 74, -16); g.lineTo(R0 + 4, -12); g.lineTo(R0 + 6, 66); g.lineTo(R0 - 74, 74); g.fill(); g.fillStyle = '#6d5b34'; g.beginPath(); g.moveTo(R0 - 62, 46); g.lineTo(R0 + 2, 46); g.lineTo(R0 + 2, 60); g.lineTo(R0 - 62, 66); g.fill(); bolt(g, R0 - 26, 56, 5);
        // where the round holes lighten the disc
        const h = g.createRadialGradient(150 * Math.cos(0.8) - 4, 150 * Math.sin(0.8) - 4, 4, 150 * Math.cos(0.8), 150 * Math.sin(0.8), 30); h.addColorStop(0, '#0d0f12'); h.addColorStop(1, '#25282d'); g.fillStyle = h; g.beginPath(); g.arc(150 * Math.cos(0.8), 150 * Math.sin(0.8), 27, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,.2)'; g.lineWidth = 2; g.stroke();
        g.restore();
        if (broken[i]) { g.save(); g.rotate(i * STEP); g.fillStyle = '#8d8a84'; g.beginPath(); g.moveTo(R0 - 50, 0); g.lineTo(R0 - 8, 0); g.lineTo(R0 + 6, 12); g.lineTo(R0 - 6, 22); g.lineTo(R0 + 10, 34); g.lineTo(R0 - 2, 42); g.lineTo(R0 - 50, 42); g.fill(); g.restore(); continue; }
        const p = barPoly(i, wear[i]).map(q => [q.x, q.y]); poly(g, p); const a = i * STEP, m = g.createLinearGradient(-Math.sin(a) * -4, Math.cos(a) * -4, -Math.sin(a) * 44, Math.cos(a) * 44); m.addColorStop(0, '#ece8de'); m.addColorStop(0.18, '#bdb9b0'); m.addColorStop(1, '#77756f'); g.fillStyle = m; g.fill(); g.fillStyle = noise(g); g.fill(); g.strokeStyle = '#1d1e20'; g.lineWidth = 2; g.stroke();
        g.strokeStyle = 'rgba(255,252,240,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.stroke();
      }
      g.fillStyle = '#22252a'; g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fill(); const h = g.createRadialGradient(-16, -18, 4, 0, 0, 54); h.addColorStop(0, '#b9b6ad'); h.addColorStop(0.5, '#74777b'); h.addColorStop(1, '#3b3f44'); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.fill(); for (let i = 0; i < 8; i++) bolt(g, Math.cos(i / 8 * TAU) * 53, Math.sin(i / 8 * TAU) * 53, 4.5); g.fillStyle = '#1a1c1f'; g.fillRect(-7, -40, 14, 16); g.fillStyle = '#ffc23a'; g.fillRect(86, -6, 30, 12);
    }
    const BL = [0, 7, 16, 32, 52];                          // degrees of blur
    function rotorSprite(M, k, lv) {
      const key = [k.toFixed(2), M.wear.map(w => Math.round(w * 12)).join(), M.broken.join()].join('|'); if (!rot || rot.key !== key) { if (rot) rot.s.forEach(c => X.drop(c)); rot = { key, s: [] }; }
      if (rot.s[lv]) return rot.s[lv]; const n = R * 2 + 24, base = lv ? rotorSprite(M, k, 0) : null, c = off(n * k, n * k), g = c.getContext('2d');
      if (!lv) { g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); rotorArt(g, M.wear, M.broken); }
      else {   // smear: average the picture with itself turned by half, a quarter, an eighth … of the angle (adding halves keeps the colours true)
        let a = base, tmp = off(c.width, c.height), t = tmp.getContext('2d'); const turn = (q, img, r) => { q.setTransform(1, 0, 0, 1, c.width / 2, c.height / 2); q.rotate(r); q.globalAlpha = 0.5; q.globalCompositeOperation = 'lighter'; q.drawImage(img, -c.width / 2, -c.height / 2); };
        for (let i = 1; i <= 6; i++) { const q = i % 2 ? t : g, o = i % 2 ? tmp : c; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); turn(q, a, 0); turn(q, a, BL[lv] * Math.PI / 180 / 2 ** i); a = o; } X.drop(tmp);
        // the front of the smear stays crisp enough to follow
        g.setTransform(1, 0, 0, 1, c.width / 2, c.height / 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.5; g.drawImage(base, -c.width / 2, -c.height / 2); }
      return rot.s[lv] = c;
    }
    let sheen = null;
    function rotor(g, sim, k) {
      const M = sim.m, th = M.th; let d = th - lastTh; lastTh = th; if (d < 0 || d > 40) d = 0; const deg = d * 57.3; let lv = 0; while (!X.slow && lv < 4 && deg * 0.6 > (BL[lv] + BL[lv + 1]) / 2) lv++;
      if (d < 0.3) vis = th; else vis += 0.2; const c = rotorSprite(M, k, lv), n = c.width / k;
      g.save(); g.translate(C.x, C.y); g.save(); g.rotate(-vis); g.drawImage(c, -n / 2, -n / 2, n, n); g.restore();
      if (!sheen) { sheen = off(R + 8, R + 8); const s = sheen.getContext('2d'), o = (R + 8) / 2; s.setTransform(0.5, 0, 0, 0.5, o, o); const l = s.createLinearGradient(-R * 0.7, -R * 0.75, R * 0.7, R * 0.75); l.addColorStop(0, 'rgba(255,240,206,.3)'); l.addColorStop(0.45, 'rgba(255,240,206,0)'); l.addColorStop(0.55, 'rgba(8,12,26,0)'); l.addColorStop(1, 'rgba(8,12,26,.5)'); s.fillStyle = l; s.beginPath(); s.arc(0, 0, R0, 0, TAU); s.fill(); }
      g.drawImage(sheen, -R - 8, -R - 8, R * 2 + 16, R * 2 + 16); g.restore();
    }
    // ---------- the aprons ----------
    function apronArt(g, A) {
      const { u, n, L, th } = A, at = (s, d) => [u.x * L * s + n.x * d, u.y * L * s + n.y * d], P = T.paint[0];
      painted(g, [at(-0.03, -10), at(0.99, -12), at(0.9, -th), at(0.62, -th - 20), at(0.34, -th - 18), at(-0.05, -th * 0.8)], mixc(P, [70, 60, 58], 0.35), 1, 0.12);
      for (const s of [0.24, 0.5, 0.74]) { const a = at(s, -12), b = at(s, -th - 8); g.strokeStyle = 'rgba(12,10,16,.4)'; g.lineWidth = 7; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.strokeStyle = 'rgba(255,240,214,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(a[0] - 4, a[1]); g.lineTo(b[0] - 4, b[1]); g.stroke(); }
      // the face: thick wear plates, polished and grooved by the stone
      const N = 4; for (let i = 0; i < N; i++) { const a = at(i / N + 0.006, 0), b = at((i + 1) / N - 0.006, 0), c = at((i + 1) / N - 0.006, -17), d = at(i / N + 0.006, -17); poly(g, [a, b, c, d]); const m = g.createLinearGradient(a[0], a[1], d[0], d[1]); m.addColorStop(0, '#d2cec4'); m.addColorStop(0.3, '#99968f'); m.addColorStop(1, '#5a5a59'); g.fillStyle = m; g.fill(); g.fillStyle = noise(g); g.fill(); g.strokeStyle = '#1c1d1f'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,252,240,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); const m2 = at((i + 0.5) / N, -9); bolt(g, m2[0], m2[1], 4.5); }
      { const a = at(0.985, 2), b = at(1.02, -th * 0.72); g.strokeStyle = '#c9c5bb'; g.lineWidth = 9; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.strokeStyle = 'rgba(20,20,22,.6)'; g.lineWidth = 1.5; g.stroke(); }
      g.fillStyle = '#26292d'; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.fill(); g.fillStyle = rgb(mixc(P, [255, 240, 214], 0.12)); g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill();
    }
    // each apron hangs in a hydraulic cylinder that stands outside on the housing: [grip along the apron, where the rod goes through the shell, direction out]
    const cyl = [[0.66, [176, 196], [-0.507, -0.862]], [0.36, [-133, 500], [-1, 0.02]]];
    const rodEnd = (A) => { const s = cyl[A.id][0], d = -A.th - 14, lx = A.u.x * A.L * s + A.n.x * d, ly = A.u.y * A.L * s + A.n.y * d, ca = Math.cos(A.b.a), sa = Math.sin(A.b.a); return [A.H.x + lx * ca - ly * sa, A.H.y + lx * sa + ly * ca]; };
    function rods(g, sim) {
      for (const A of sim.m.ap) { const [, e] = cyl[A.id], [px, py] = rodEnd(A), D = Math.hypot(px - e[0], py - e[1]); g.save(); g.translate(e[0], e[1]); g.rotate(Math.atan2(py - e[1], px - e[0])); g.fillStyle = 'rgba(6,8,14,.45)'; g.fillRect(0, 6, D, 12); const b = g.createLinearGradient(0, -8, 0, 8); b.addColorStop(0, '#f4f4ee'); b.addColorStop(0.5, '#b9bab6'); b.addColorStop(1, '#5b5e61'); g.fillStyle = b; g.fillRect(0, -8, D, 16); g.restore(); g.fillStyle = '#2a2d31'; g.beginPath(); g.arc(px, py, 13, 0, TAU); g.fill(); bolt(g, px, py, 6); }
    }
    function barrels(g, sim) {
      for (const A of sim.m.ap) { const [, e, o] = cyl[A.id], [px, py] = rodEnd(A), D = Math.hypot(px - e[0], py - e[1]), L = 118, top = clamp(150 - D, 20, L) ; g.save(); g.translate(e[0], e[1]); g.rotate(Math.atan2(o[1], o[0]));
        // the gland on the shell, the barrel, its cap and the two hoses
        g.fillStyle = 'rgba(10,8,14,.35)'; g.fillRect(26, 14, L, 18); g.fillStyle = '#3a3e43'; g.fillRect(20, -30, 16, 60); bolt(g, 28, -22, 4.5); bolt(g, 28, 22, 4.5); const b = g.createLinearGradient(0, -20, 0, 20); b.addColorStop(0, '#ffe08a'); b.addColorStop(0.35, '#e0a51d'); b.addColorStop(1, '#7a540a'); g.fillStyle = b; g.fillRect(36, -20, L - 22, 40); g.fillStyle = noise(g); g.fillRect(36, -20, L - 22, 40); g.fillStyle = '#54585e'; g.fillRect(L + 12, -23, 14, 46); g.fillStyle = 'rgba(20,14,4,.35)'; g.fillRect(56, -20, 5, 40); g.fillRect(L - 4, -20, 5, 40);
        // a rod out of the end shows how far the apron is set: longer = tighter
        g.fillStyle = '#d9d9d2'; g.fillRect(L + 26, -5, top * 0.35, 10); g.restore(); }
      g.strokeStyle = '#17181b'; g.lineWidth = 8; g.lineCap = 'round'; for (const [a, b, c, d, e2, f] of [[108, 70, 10, 60, -60, 190], [128, 52, 0, 20, -90, 210], [-226, 482, -240, 400, -176, 372]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c, d, e2, f); g.stroke(); } g.lineCap = 'butt';
    }
    // grains that fly fast are seen as streaks
    function streaks(g, sim, k) { g.strokeStyle = 'rgba(236,226,202,.5)'; g.lineWidth = 2.4; g.beginPath(); for (const p of sim.parts) { if (p.st !== 0 || p.passed || p.x > 700) continue; const v2 = p.vx * p.vx + p.vy * p.vy; if (v2 < 6e5) continue; g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.014 * k, p.y - p.vy * 0.014 * k); } g.stroke(); }
    function aprons(g, sim, k) {
      for (const A of sim.m.ap) {
        const kk = k.toFixed(2); let S = apS[A.id]; if (!S || S.k !== kk) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of [-0.1, 0.34, 0.62, 1.05]) for (const d of [6, -A.th - 24]) { const x = A.u.x * A.L * s + A.n.x * d, y = A.u.y * A.L * s + A.n.y * d; x0 = Math.min(x0, x - 8); x1 = Math.max(x1, x + 8); y0 = Math.min(y0, y - 8); y1 = Math.max(y1, y + 8); } x0 = Math.min(x0, -32); x1 = Math.max(x1, 32); y0 = Math.min(y0, -32); y1 = Math.max(y1, 32);
          const c = off((x1 - x0) * k, (y1 - y0) * k), q = c.getContext('2d'); q.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); apronArt(q, A); X.Look.finish(c, k, { light: 0.5, rimA: 0.45 }); if (S) X.drop(S.c); S = apS[A.id] = { k: kk, c, x0, y0, w: x1 - x0, h: y1 - y0 }; }
        g.save(); g.translate(A.H.x, A.H.y); g.rotate(A.b.a); g.fillStyle = 'rgba(6,8,14,.35)'; g.drawImage(S.c, S.x0, S.y0, S.w, S.h); g.restore(); bolt(g, A.H.x, A.H.y, 11);
      }
    }
    // ---------- chains over the inlet ----------
    const sw = Array.from({ length: 6 }, () => ({ a: 0, v: 0 })); let ct = 0;
    function chains(g, sim, near, dt) {
      const M = sim.m; if (!near) { ct += dt; for (let i = 0; i < 6; i++) { const s = sw[i]; let f = Math.sin(ct * 3 + i * 1.7) * 0.6 * (M.w / M.wR); const x = 600 + i * 15; for (const b of sim.rocks) { if (b.x > 560 && b.x < 740 && b.y < 260 && Math.abs(b.x - x) < b.rock.rad) { const lim = clamp((x - (b.x - b.rock.rad)) / 150, 0, 0.9) * (b.vx < 0 ? 1 : -1); f += lim * 26; } } f += (M.chain || 0) * 20; s.v += (-s.a * 40 - s.v * 3.4 + f) * dt; s.a = clamp(s.a + s.v * dt, -0.9, 0.9); } }
      for (let i = near ? 3 : 0; i < (near ? 6 : 3); i++) { const x0 = 612 + (i % 3) * 26 + (near ? 9 : 0), y0 = 10, s = sw[i], L = 178 + (i * 37 % 22), n = 8; g.beginPath(); let x = x0, y = y0; g.moveTo(x, y); for (let j = 0; j < n; j++) { const a = s.a * (0.35 + 0.65 * j / n); x += Math.sin(a) * L / n; y += Math.cos(a) * L / n; g.lineTo(x, y); }
        g.lineCap = 'round'; g.strokeStyle = near ? '#15171a' : '#0c0d10'; g.lineWidth = 11; g.setLineDash([9, 9]); g.stroke(); g.strokeStyle = near ? '#a3a49f' : '#6a6d70'; g.lineWidth = 6.5; g.stroke(); g.strokeStyle = near ? '#4d5054' : '#303337'; g.lineWidth = 4; g.lineDashOffset = 9; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; g.lineCap = 'butt'; }
    }
    return { BX, view: { x0: -236, x1: 772, y0: -88, y1: 1222 }, back, front, key: () => '',
      behind(g, sim, k, dt) { rotor(g, sim, k); chains(g, sim, false, dt); },
      before(g, sim, k, dt) { streaks(g, sim, X.slow ? 0.125 : 1); rods(g, sim); aprons(g, sim, k); chains(g, sim, true, dt); }, over(g, sim) { barrels(g, sim); } };
  }
  const sound = (sim) => { const M = sim.m, u = clamp(M.w / M.wR, 0, 1.4), l = clamp(M.power / (T.kw * 1000), 0, 1.6); return { g: 0.09 * u * u + 0.03 * u * l, f: 180 + 620 * u, l: Math.max(1, NB * M.w / TAU), o: Math.max(20, 2 * NB * M.w / TAU), og: 0.035 * u }; };
  return { art, sound, T, C, R, R0, NB, HOUSE, H1, H2, OUT_Y, home: { x: 600, y: 120 }, layout, inside, build, drive, after, impact, grain, info, setGaps, gap1Of, gapOf, barPoly, newBars, WEARPX,
    defaults: { feed: 240, tip: 35, gap: 60 } };
})();
