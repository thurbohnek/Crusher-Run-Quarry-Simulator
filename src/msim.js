'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   msim.js — a plant with another machine than the jaw crusher.
   Everything round the machine is the game's own: rocks, breaking,
   grains, the tipper, the feeder, the belt, the stacker and the
   pile (sim.js). The machine itself is a module (impactor.js,
   rolls.js) with: T (data), layout(G), build, drive, after,
   grain, inside, info. No DOM here, so it runs headless in tests.
   Not part of the game yet: used by playable/ only.
   ============================================================ */
// limestone: soft, hardly wears steel. (The game has marble; quarries for road stone have this one)
if (!MATS.kalk) {
  const c = (a, al = 1) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`, mx = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const m = MATS.kalk = { key: 'kalk', name: 'Limestone', rho: 2650, is50: 3.6, wi: 11.6, ai: 0.03, fol: 0.9, shape: 'blocky', price: 0.9,
    base: [176, 164, 138], dark: [98, 88, 72], fresh: [220, 212, 192], rind: [164, 138, 98],
    spk: [[226, 220, 204, .6], [140, 128, 104, .5], [120, 108, 88, .4]], spkD: .0035, spkR: [.6, 2], bands: [[150, 136, 108, .4], [204, 196, 174, .35]], bandW: [5, 14], sparkle: 0 };
  m.grav = [c(m.fresh), c(mx(m.base, m.fresh, .5)), c(m.base), c(mx(m.base, m.dark, .35))]; m.spkC = m.spk.map(a => c(a, a[3]));
}

class MachineSim extends Sim {
  constructor(save, opt = {}) {
    super(save, opt);
    const W = this.world, G = Machine.G, mod = this.mod = opt.machine;
    for (const b of W.bodies.slice()) W.remove(b);                    // (the jaw that Sim built)
    const T = this.tier = mod.T; this.mmpx = T.mmpx; this.W = T.slices; this.TLm = TL * T.slices;
    this.g = 9810 / this.mmpx; W.gy = this.g; this.beltV = (T.beltV || 1500) / this.mmpx; W.sleepLin = 12 / this.mmpx;
    this.health = 1; this.rocks.length = 0; this.parts.length = 0; this._st = null; this.fx.length = 0;
    this.m = { pendingJ: 0, state: 'stop', w: 0, w0: 1, theta: 0, amps: 0, power: 0, Prated: T.kw * 1000, heat: 0, stallT: 0, block: 0, beltSlip: 0, feedV: 0, timer: 0 };
    this.set = Object.assign({ feed: 200, auto: true, mat: 'kalk' }, mod.defaults, opt.set);
    this.leaks = 0; this.fedKg = 0; this.outKg = 0; this.outRate = 0; this.feedRate = 0; this.win = new Float64Array(12); this.winKg = 0; this.breaks = 0; this.tops = [];
    mod.layout(G);
    const F = G.FEED, L = T.feeder / this.mmpx; F.x1 = Math.round(F.x0 + L); F.y1 = Math.round(F.y0 - Math.tan(4 * Math.PI / 180) * L);
    const M = this.m, q = (...p) => p.map(([x, y]) => ({ x, y }));
    const fd = new Phys.Body(Phys.STATIC); fd.tag = 'feeder';
    M.feedDeck = fd.addShape(q([F.x0, F.y0], [F.x1, F.y1], [F.x1, F.y1 + 90], [F.x0, F.y0 + 90]), { friction: 0.62, restitution: 0.08, surfaceVel: { x: 0, y: 0 }, tag: 'feeder' });
    fd.addShape(q([F.x1 - 4, F.y1 - 520], [F.x1 + 36, F.y1 - 520], [F.x1 + 36, F.y1 + 26], [F.x1 - 4, F.y1 + 26]), { friction: 0.5 });
    W.add(fd); M.feeder = fd;
    const ch = new Phys.Body(Phys.STATIC); ch.tag = 'chute';
    ch.addShape(q([G.BELT_X1, 1096], [G.BELT_X1 + 16, 1096], [G.BELT_X1 + 16, G.BELT_Y + 2], [G.BELT_X1, G.BELT_Y + 2]), { friction: 0.4 });
    M.beltShape = ch.addShape(q([G.BELT_X0 - 20, G.BELT_Y], [G.BELT_X1 + 20, G.BELT_Y], [G.BELT_X1 + 20, G.BELT_Y + 30], [G.BELT_X0 - 20, G.BELT_Y + 30]), { friction: 0.85, restitution: 0.05, surfaceVel: { x: -this.beltV, y: 0 }, tag: 'belt' });
    W.add(ch); M.chute = ch;
    mod.build(this);
  }
  // ---------- feed ----------
  load() {
    const T = this.tier, items = [], mat = MATS[this.set.mat], [lo, hi, x50] = T.feedMm; let a = 0;
    const want = T.loadA * (0.85 + 0.3 * this.rng()) * clamp(this.set.feed / 300, 0.7, 1.9);   // the faster the feeder, the more the driver brings
    while (a < want && items.length < 60) { const x = clamp(x50 * Math.pow(-Math.log(1 - this.rng() * 0.999) / Math.LN2, 1 / 1.7), lo, hi); items.push({ mm: x, mat }); a += x * x; }
    return items;
  }
  addRock(poly, x, y, a, mat, o) {
    const b = super.addRock(poly, x, y, a, mat, o);
    if (b && this._src === 'blast' && !b.rock.steel) { this.fedKg += b.rock.mass; b.rock.raw = true; }
    return b;
  }
  addPart(x, y, vx, vy, kg, s, mat, passed) {
    if (this._feeding) this.fedKg += kg;
    // these machines break far more stones a second than a jaw: of the finest from one break only every third becomes a grain of its own (the weight goes into it)
    const f = this._pf; if (s < 9 && f && f.n === this.stepN && f.k++ % 3 && f.p.mat === mat && f.p.passed === !!passed && this.parts[this.parts.length - 1] === f.p) { f.p.size = (f.p.size * f.p.kg + s * kg) / (f.p.kg + kg); f.p.kg += kg; return; }
    super.addPart(x, y, vx, vy, kg, s, mat, passed); if (s < 9) this._pf = { n: this.stepN, k: 1, p: this.parts[this.parts.length - 1] };
  }
  updateLoader(dt) { this._feeding = true; const b = this._src; super.updateLoader(dt); this._src = b; this._feeding = false; }
  dropSteel() {
    const F = Machine.G.FEED, p = Rocks.genSteelPoly(this.rng, this.mmpx), b = this.addRock(p, F.x0 + 60, F.y0 - 110, this.rng() * TAU, MATS.steel, {});
    if (b) { b.vx = -300; b.w = 3; this.emit('steelIn'); } return b;
  }
  deliver(kg, mm, mat, src, toPile) {
    super.deliver(kg, mm, mat, src, toPile); if (mat.steel) { this.steelKg = (this.steelKg || 0) + kg; return; }
    this.outKg += kg; this._outAcc = (this._outAcc || 0) + kg; this.win[Sim.sieveBin(mm)] += kg; this.winKg += kg;
  }
  // every kilogram: what came in is in the plant or has gone out
  balance() {
    let inn = 0; for (const b of this.rocks) if (!b.rock.steel) inn += b.rock.mass;
    for (const p of this.parts) if (!p.mat.steel && (p.st === 0 || p.st === 1)) inn += p.kg; else if (!p.mat.steel && !p.counted) inn += p.kg;
    return { fed: this.fedKg, inside: inn, out: this.outKg, err: this.fedKg - inn - this.outKg };
  }
  // size (mm) that a share u of the last ~20 s of product is smaller than
  sizeAt(u) { const S = [2, 4, 8, 16, 32, 63, 90, 120, 180, 250, 400, 600, 800]; let a = 0; const t = this.winKg * u; if (this.winKg < 1) return 0; for (let i = 0; i < 12; i++) { const n = a + this.win[i]; if (n >= t && this.win[i] > 0) return S[i] + (S[i + 1] - S[i]) * (t - a) / this.win[i]; a = n; } return 600; }
  under(mm) { const S = [4, 8, 16, 32, 63, 90, 120, 180, 250, 400, 600]; let a = 0; for (let i = 0; i < 12 && S[i] <= mm; i++) a += this.win[i]; return this.winKg > 1 ? a / this.winKg : 0; }

  // break a stone into about K pieces, the smallest near the blow (x, y); returns the pieces
  shatter(b, K, x, y, o = {}) {
    const r = b.rock, R = r.rad, p = b.toLocal(x, y), seeds = [], dmin = 0.55 * Math.sqrt(r.A / K);
    const add = (sx, sy) => { if (!Poly.contains(r.poly, sx, sy)) return; for (const q of seeds) if ((q.x - sx) ** 2 + (q.y - sy) ** 2 < dmin * dmin) return; seeds.push({ x: sx, y: sy }); };
    add(p.x * 0.72, p.y * 0.72);
    for (let i = 0; seeds.length < K && i < 70; i++) { const t = this.rng() * TAU, d = Math.sqrt(this.rng()) * R * 0.9, near = this.rng() < 0.35 ? 0.45 : 0; add(Math.cos(t) * d * (1 - near) + p.x * near, Math.sin(t) * d * (1 - near) + p.y * near); }
    if (seeds.length < 2) { seeds.length = 0; const t = this.rng() * TAU; seeds.push({ x: Math.cos(t) * R * 0.25, y: Math.sin(t) * R * 0.25 }, { x: -Math.cos(t) * R * 0.25, y: -Math.sin(t) * R * 0.25 }); }
    const cells = Rocks.voronoiCells(r.poly, seeds); if (cells.length < 2) return null;
    const m = r.mass, mat = r.mat; this.breaks++; this.D.crushes++;
    const kids = this.fragment(b, cells, Object.assign({ from: { x, y }, kick: 90, lift: 0.1, spin: 5, fz: { x, y }, finesKg: m * (o.fines ?? 0.03) }, o));
    this.emit('crush', { x, y, size: r.De, mass: m, mat: mat.key }); const d = o.dust ?? 1; if (d < 1) this.fx[this.fx.length - 1]._r = 1; this.emit('dust', { x, y, amount: (0.3 + m * (o.fines ?? 0.03) * 1.5) * d - (1 - d) * 0.3, mat: mat.key });   // (little dust: only a puff, so the nip stays in sight)
    return kids;
  }

  // ---------- step ----------
  step(dt) {
    this.time += dt; this.stepN++;
    const M = this.m, G = Machine.G, F = G.FEED, mod = this.mod;
    mod.drive(this, dt);
    { const on = M.state === 'run' && M.feedOk && !this.set.hold, v = on ? this.set.feed / this.mmpx : 0, dx = F.x0 - F.x1, dy = F.y0 - F.y1, l = Math.hypot(dx, dy);
      if (v && !M.feedV) for (const b of this.rocks) if (!b.awake && b.x > F.x0 - 80) { b.awake = true; b.sleepT = 0; }
      M.feedDeck.surfaceVel.x = v * dx / l; M.feedDeck.surfaceVel.y = v * dy / l; M.feedV = v; }
    for (const b of this.rocks) { b.canSleep = b.x > F.x0 && !b.rock.passed; if (!b.canSleep && !b.awake) b.wake(); }
    this.world.step(dt);
    for (const e of this.world.events) {
      const a = e.A.body, b = e.B.body, ra = a.rock, rb = b.rock;
      mod.impact && mod.impact(this, e, ra ? a : b, ra ? e.B : e.A);
      if (e.speed < 260) continue;
      const m = Math.min(ra ? ra.mass : 1e9, rb ? rb.mass : 1e9), v = e.speed * this.mmpx / 1000, belt = e.A.tag === 'belt' || e.B.tag === 'belt';
      if (m * v * v > 3) this.emit('impact', { x: e.x, y: e.y, v, m, steel: !ra || !rb || ra.steel || rb.steel, belt, mat: ((ra || rb).mat || {}).key });
      for (const bb of [a, b]) if (bb.rock && !bb.dead && bb.rock.mat.soil && this.time - bb.rock.born > 0.12 && v > 2) this.crumble(bb, e.x, e.y, 0.5, 30);
    }
    this.world.events.length = 0;
    mod.after(this, dt);
    // stones: out below, onto the stacker, and nothing gets lost
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const b = this.rocks[i], r = b.rock;
      if (r.nipped > 0) r.nipped -= dt;
      if (!r.passed && b.y > mod.OUT_Y) {
        r.passed = true; b.cat = 2; if (r.raw && !r.steel) { this.rawOut = (this.rawOut || 0) + 1; this.rawMax = Math.max(this.rawMax || 0, r.minW); } this.tops.push(Math.min(r.minW, r.De)); if (this.tops.length > 60) this.tops.shift();
        if (!r.steel && r.A < 1000) { this.removeRock(b); this._src = 'smallRock'; this.toParticles(b.x, b.y, b.vx, b.vy, r.mass, Sim.sieveSize(r.minW, r.De, r.th * this.mmpx), r.mat, true, r.rad); this._src = null; continue; }
      }
      // a stone squeezed into the steel by the load goes back to where it was a moment ago; one that is really outside is a leak (there should be none)
      if (!r.passed && b.x < F.x0 - 10) {
        if (mod.inside(this, b.x, b.y, 0)) { r.ix = b.x; r.iy = b.y; r.outT = 0; }
        else if (r.ix !== undefined && Math.hypot(b.x - r.ix, b.y - r.iy) < 60) { if ((r.outT = (r.outT || 0) + 1) > 2) { this.pressed = (this.pressed || 0) + 1; b.x = r.ix; b.y = r.iy; b.vx = b.vy = 0; r.outT = 0; } }
        else if (r.ix === undefined && mod.inside(this, b.x + (330 - b.x) * 40 / Math.hypot(330 - b.x, 640 - b.y), b.y + (640 - b.y) * 40 / Math.hypot(330 - b.x, 640 - b.y), 0)) { const d = Math.hypot(330 - b.x, 640 - b.y); b.x += (330 - b.x) * 6 / d; b.y += (640 - b.y) * 6 / d; this.pressed = (this.pressed || 0) + 1; }   // (a new piece that broke off right at the wall)
        else { this.leaks++; (this.leakAt || (this.leakAt = [])).push([b.x | 0, b.y | 0, r.De | 0, b.vx | 0, b.vy | 0]); b.x = r.ix = mod.home.x; b.y = r.iy = mod.home.y; b.vx = b.vy = 0; }
      }
      if (!r.passed && b.x > F.x0 + 120 && b.y > F.y0 + 60) { b.x = F.x1 - 200; b.y = F.y1 - 200; b.vx = b.vy = 0; }
      if (r.passed && b.x < G.BELT_X0 + 10 && b.y > G.BELT_Y - 200) {
        this.removeRock(b); const sz = Sim.sieveSize(r.minW, r.De, r.th * this.mmpx);
        if (!r.steel) this.deliver(r.mass, sz, r.mat, 'rock', false); else this.deliver(r.mass, sz, r.mat);
        this.parts.push({ src: 'rock', x: b.x, y: b.y, vx: 0, vy: 0, r: Math.max(2, r.rad * 0.8), kg: r.mass, size: sz, mat: r.mat, c: r.steel ? '#5d656e' : r.mat.grav[1], st: 2, s: 0, lift: -r.rad * 0.6, passed: true, rot: b.a, chunk: true, poly: r.poly, counted: true });
      } else if (b.y > 1420) { this.removeRock(b); this.deliver(r.mass, Sim.sieveSize(r.minW, r.De, r.th * this.mmpx), r.mat); }
    }
    if (this.stepN % 2 === 0) this.partStep(dt * 2);
    this.updateLoader(dt);
    if (this.set.auto && this.set.feed > 0 && !this.loader.busy && this.loader.cd <= 0 && this.stepN % 20 === 0 && this.feederRoom()) this.callLoader(this.load());
    // meters: tonnes an hour over the last seconds, the size curve over the last ~20 s
    const k = 1 - Math.exp(-dt / 3); this.outRate += ((this._outAcc || 0) / dt - this.outRate) * k; this._outAcc = 0;
    if (this.stepN % 24 === 0) { const f = Math.exp(-dt * 24 / 20); this.winKg = 0; for (let i = 0; i < 12; i++) this.winKg += this.win[i] *= f; }
  }
  get tph() { return this.outRate * 3.6 * this.W; }

  // ---------- grains ----------
  partStep(dt) {
    const H = this.grid, cs = 48, g = this.g, G = Machine.G, mod = this.mod, big = this._big || (this._big = []), P = this.parts, F = G.FEED;
    this.buildGrid();
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if (p.st === 1) {
        p.x -= this.beltV * dt;
        if (p.x < G.BELT_X0 + 10) {
          this.deliver(p.kg, p.size, p.mat, p.src, false); p.counted = true; const lt = this._lastT;
          if (lt && lt.st === 2 && lt.s < 60 && !lt.chunk && lt.mat === p.mat && lt.kg < 9) { lt.kg += p.kg; lt.r = Math.min(6, Math.max(lt.r, p.r) * 1.04); P.splice(i, 1); continue; }
          p.st = 2; p.s = 0; p.lift = p.y - G.BELT_Y; this._lastT = p;
        }
        continue;
      }
      if (p.st >= 2) { if (this.stackerStep(p, dt)) P.splice(i, 1); continue; }
      p.vy += g * dt; p.vx *= 0.995; const x0 = p.x, y0 = p.y;
      const sp = Math.hypot(p.vx, p.vy); if (sp > 2600) { p.vx *= 2600 / sp; p.vy *= 2600 / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > mod.OUT_Y) p.passed = true;
      if (y0 <= G.BELT_Y && p.y >= G.BELT_Y - 1 && p.x > G.BELT_X0 - 10 && p.x < G.BELT_X1 + 20) { p.st = 1; p.y = G.BELT_Y - p.r - this.rng() * 2; p.passed = true; continue; }
      mod.grain(this, p, dt);
      const l = H.get(Math.floor(p.x / cs) * 4096 + Math.floor(p.y / cs));
      for (let j = 0, n = (l ? l.length : 0) + big.length; j < n; j++) {
        const s = l && j < l.length ? l[j] : big[j - (l ? l.length : 0)], a = s.aabb; if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1 || s.off) continue;
        const wv = s.wv, wn = s.wn; let best = -Infinity, bi = -1; for (let k = 0; k < wv.length; k++) { const d = wn[k].x * (p.x - wv[k].x) + wn[k].y * (p.y - wv[k].y); if (d > 0) { bi = -1; break; } if (d > best) { best = d; bi = k; } }
        if (bi < 0) continue;
        const nn = wn[bi], b = s.body; p.x += nn.x * (0.3 - best); p.y += nn.y * (0.3 - best);
        let sx = 0, sy = 0; if (b.type !== Phys.STATIC) { const v = b.velAt(p.x, p.y); sx = v.x; sy = v.y; } if (s.surfaceVel) { sx += s.surfaceVel.x; sy += s.surfaceVel.y; }
        const rx = p.vx - sx, ry = p.vy - sy, vn = rx * nn.x + ry * nn.y;
        if (vn < 0) { const tx = rx - vn * nn.x, ty = ry - vn * nn.y; p.vx = sx + tx * 0.8 - vn * nn.x * 0.2; p.vy = sy + ty * 0.8 - vn * nn.y * 0.2; }
      }
      if (!p.passed && x0 < F.x0 && !mod.inside(this, p.x, p.y, 1)) { if (mod.inside(this, x0, y0, 1)) { p.x = x0; p.y = y0; p.vx *= -0.2; p.vy *= -0.2; } else { p.x = mod.home.x + this.rng() * 30; p.y = mod.home.y; p.vx = p.vy = 0; } }
      if (!p.passed && p.x > F.x0 + 60 && p.y > F.y0 + (F.y1 - F.y0) * (p.x - F.x0) / (F.x1 - F.x0) + 100) { p.x = F.x1 - 200; p.y = F.y1 - 120; p.vx = p.vy = 0; }
      if (p.y > 1420) { this.deliver(p.kg, p.size, p.mat, p.src); P.splice(i, 1); }
    }
  }
  start() { const M = this.m; if (M.state === 'stop' || (M.state === 'trip' && M.timer <= 0)) { if (this.mod.canStart && !this.mod.canStart(this)) return false; M.state = 'run'; M.heat = Math.min(M.heat, 0.4); M.stallT = 0; M.starting = true; this.emit('start'); return true; } return false; }
  stop() { const M = this.m; if (M.state === 'run') { M.state = 'stop'; this.emit('stop'); return true; } return false; }
  trip(why) { const M = this.m; if (M.state !== 'run') return; M.state = 'trip'; M.tripWhy = why; M.timer = 2.5; this.D.trips++; this.emit('trip'); for (const f of this.listeners) f('trip', { why }); }
  tell(type, o) { for (const f of this.listeners) f(type, o || {}); }
}
// how a motor on a frequency converter turns a shaft: torque limited to k times rated, brakes when it is to go slower
const vfdDrive = (M, T0, I, set, dt, fric, k = 1.7) => {
  const run = M.state === 'run', tgt = run ? set : 0; let Tm = run ? clamp((tgt - M.w) / Math.max(0.5, set * 0.012), -0.8, k) * T0 : M.w > 0 ? -1.2 * T0 : 0;
  if (run) Tm += fric; Tm = clamp(Tm, -1.2 * T0, k * T0);
  let w = Math.max(0, M.w + (Tm - fric) / I * dt);
  if (M.pendingJ > 0) { w = Math.sqrt(Math.max(0, w * w - 2 * M.pendingJ / I)); M.pendingJ = 0; }
  if (!run && w < 0.15) w = 0;
  const rise = (w - M.w) / dt; M.w = w; M.w0 = Math.max(0.01, set); const ir = run ? Math.max(0, Tm) / T0 : 0; M.ir = (M.ir || 0) + (ir - (M.ir || 0)) * Math.min(1, dt * 2.5);
  M.runup = run && w < 0.93 * set && M.starting ? 1 : 0; if (run && w >= 0.93 * set) M.starting = false; if (!run) M.starting = true;
  M.heat = Math.max(0, M.heat + (M.runup ? Math.min(0, (ir * ir - 1.05) * dt / 9) : (ir * ir - 1.1) * dt / 9));
  M.power = Math.max(0, Tm) * w;
  if (run && w < 0.35 * set && (!M.runup || rise < 0.8)) M.stallT += dt; else M.stallT = 0;
  if (M.state === 'trip' && M.timer > 0) M.timer -= dt;
};
