'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   sim.js — the crusher world: physics, rocks, fines, feeding,
   the operator's tools, delivery and the day's measurements.
   No DOM here, so it runs headless in tests.
   Time: the physics runs in real time; a day's accounting is a
   time-lapse (TL) of the 8-hour shift.
   ============================================================ */
const DAY_LEN = 150;                      // seconds of play per shift
const TL = 8 * 3600 / DAY_LEN;            // real seconds of plant time per played second

// What a stone is, apart from its body. Every field any code gives it is named here, so all stones have one layout: with fields added as
// they come (and a getter of its own on each stone) every line that reads a stone was several times slower
class Rock {
  constructor(b) {
    this.body = b; this.mat = null; this.poly = null; this.A = 0.5; this.th = 0.5; this.mass = 0.5; this.De = 0.5; this.minW = 0.5; this.rad = 0.5; this.tex = null; this.tox = 0.5; this.toy = 0.5;
    this.cracks = null; this.dmg = 0.5; this.hp = 0.5; this.crushT = 0.5; this.stage = 0; this.nipped = 0.5; this.fresh = 0.5; this.passed = false; this.dirty = true; this.cv = null; this.id = 0; this.born = 0.5; this.steel = false;
    this.rub = 0; this.archT = 0; this.jam = 0; this.riding = 0; this.over = false; this.born2 = 0; this.raw = undefined; this.still = false; this.rx = 1e9; this.ry = 0.5;
    // the renderer's
    this.cvk = 0; this.cvWet = undefined; this.cvLook = undefined; this.cvn = 0; this.vpoly = undefined; this.fromLoad = false; this.pcv = null; this.pcvk = 0; this.pox = 0.5; this.poy = 0.5; this.cell = null; this.scell = null; this.pf = -1; this.gl = null; this.glP = null; this._in = null; this._inP = null;
  }
  get folW() { return this.body.a + this.tex.fol; }   // foliation direction in world
}
class Sim {
  constructor(save, opt = {}) {
    this.save = save;                     // machine part of the career save (tier, css, wear, upgrades)
    this.rng = makeRng(opt.seed ?? (Date.now() & 0xffffff));
    this.tier = (typeof Career !== 'undefined' && Career.tierLook) ? Career.tierLook(save) : TIERS[save.tier];   // the chosen paint, if any
    this.mmpx = Machine.mmpxOf(this.tier);
    // the side view shows one slice of the chamber: a wider jaw (600, 900, 1200, 1500 mm) has more slices side by side
    this.W = [1, 1.15, 1.3, 1.45, 1.6][save.tier] || 1; this.TLm = TL * this.W;
    this.g = 9810 / this.mmpx;            // real gravity in px/s²
    this.beltV = 1250 / this.mmpx;        // 1.25 m/s belt
    this.world = new Phys.World({ gy: this.g, velIters: 8, posIters: 3 });
    this.world.sleepLin = 0.012 * 1000 / this.mmpx;   // 12 mm/s
    this.m = { pendingJ: 0 };
    const up = save.up || {};
    this.up = Object.create(up, { loader: { value: truckFor(save), writable: true, enumerable: true, configurable: true } });   // (what he owns, with the truck that belongs to this jaw)
    this.health = (0.75 + 0.25 * (save.bearing ?? 1)) * (0.82 + 0.18 * (save.vbelt ?? 1));
    this.rocks = []; this.parts = []; this.fx = []; this.time = 0; this.stepN = 0;
    this.weather = opt.weather || { wet: 0 };
    this.tool = null; this.sledge = null; this.pry = null; this.lift = null; this.breaker = null;
    this.loader = { queue: [], t: 0, busy: false, cd: 0 };
    this.D = this.newDay();
    Machine.build(this);
    Machine.initDrive(this);
    this.grid = new Map(); this.gridT = 0;
    this.listeners = [];
  }
  newDay() {
    return { tonnes: 0, kg: 0, hist: new Float64Array(12), byMat: {}, kWh: 0, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0,
      rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: 0, dumps: 0, jamT: 0, oversizeIn: 0 };
  }
  emit(t, o = {}) { o.t = t; this.fx.push(o); if (this.fx.length > 400) this.fx.splice(0, 100); }
  on(fn) { this.listeners.push(fn); }
  event(type, o = {}) {
    const M = this.m; let fired = true;
    if (type === 'trip' && M.state === 'run') {
      M.state = 'trip'; M.timer = 150 / TL; /* thermal relay cools ~2½ min */ this.D.trips++; this.motorTrip(); this.emit('trip');
    } else if (type === 'toggle' && (M.state === 'run' || M.state === 'relief') && !M.toggleBroken) {
      M.toggleBroken = true; M.phiFree = M.phi; M.phiOpen = M.phi + 0.14; M.state = 'broken'; this.D.toggles++;
      // with a spare on the shelf it is a quarter of an hour's job; without, someone drives to Mo for one
      if ((this.save.spareToggle || 0) > 0) { this.save.spareToggle--; M.timer = 40 * 60 / TL; /* spare on the shelf: ~40 min */ this.D.toggleKr = (this.D.toggleKr || 0) + 2500; }
      else { M.timer = 3 * 3600 / TL; /* no spare: fetch one from town, ~3 h */ this.D.toggleKr = (this.D.toggleKr || 0) + this.tier.toggle * 1.25 + 2500; }
      this.emit('toggle', { x: Machine.G.FX - 80, y: Machine.G.BOT });
    } else if (type === 'relief' && M.state === 'run') {
      M.state = 'relief'; M.timer = 0.9; this.D.reliefs++; this.emit('relief', o);
    } else if (type === 'cleared') this.emit('cleared');
    else if (type === 'guardBroken' || type === 'overspill') this.emit(type, o);
    else if (type !== 'heap' && type !== 'motorCool') fired = false;   // (these two are only told to the listeners)
    if (fired) for (const f of this.listeners) f(type, o);
  }

  // ---------- rocks ----------
  static sieveSize(minW, De, thMm) { const v = [minW, De * 1.1, thMm].sort((p, q) => p - q); return v[1]; }
  addRock(poly, x, y, a, mat, o = {}) {
    const b = this.newBody(poly, x, y, a, mat, o); if (b) { this.world.add(b); this.rocks.push(b); } return b;
  }
  // the body of a stone, not yet in any world (the load of a tipper: callLoader)
  newBody(poly, x, y, a, mat, o = {}) {
    poly = Poly.simplify(poly, 2.4, 0.015);
    if (poly.length < 3) return null;
    if (Poly.area(poly) < 0) poly.reverse();
    const pr = Rocks.props(poly, mat, this.mmpx, o.thick);
    const b = new Phys.Body(Phys.DYNAMIC, x, y, a);
    b.addShape(poly, { friction: mat.steel ? 0.38 : (this.weather.wet ? 0.62 : 0.72), restitution: mat.steel ? 0.25 : 0.12 });
    const Iu = Poly.inertia(poly);
    b.setMass(pr.mass, pr.mass * Iu);
    b.linDamp = 0.08; b.angDamp = 1.2;
    const r = new Rock(b), rad = Poly.radius(poly);
    r.mat = mat; r.poly = poly; r.A = pr.A; r.th = pr.th; r.mass = pr.mass; r.De = pr.De; r.minW = pr.minW; r.rad = rad;
    r.tex = o.tex || Rocks.genTex(mat, rad, this.rng, o.fol ?? this.rng() * Math.PI); r.tox = o.tox || 0; r.toy = o.toy || 0;
    r.cracks = o.cracks || []; r.dmg = o.dmg || 0; r.hp = Rocks.hpJ(mat, pr.De); r.crushT = 0; r.go = 0; r.nipped = 0; r.fresh = Poly.freshFrac(poly); r.passed = !!o.passed; r.id = b.id; r.born = this.time; r.steel = !!mat.steel;
    b.rock = r;
    if (o.passed) b.cat = 2;
    return b;
  }
  removeRock(b) { const R = b.rock.mat.soil ? 0 : b.rock.rad;
    for (const q of this.rocks) { if (!q.awake) q.wake(); if (R) { const d = 3 * (R + q.rock.rad), dx = q.x - b.x, dy = q.y - b.y; if (dx * dx + dy * dy < d * d) { q.rock.still = false; q.rock.rx = 1e9; } } }   // (what lay on it falls: see `still` in step)
    this.world.remove(b);
    const i = this.rocks.indexOf(b); if (i >= 0) this.rocks.splice(i, 1);
    if (this.pry && this.pry.b === b) this.pry = null;
    if (this.lift && this.lift.b === b) this.lift = null;
  }
  // mm: the smallest piece that stays a body, and so the biggest that is among the chips
  chipTop(minA) { return 2 * Math.sqrt(minA / Math.PI) * this.mmpx; }
  // replace a rock by fragments (cells in its local frame)
  fragment(b, cells, o = {}) {
    const r = b.rock; if (b.dead || !cells || cells.length < 2) return null;
    const c = Math.cos(b.a), s = Math.sin(b.a), vx = b.vx, vy = b.vy, w = b.w;
    this.removeRock(b);
    const minA = this.rocks.length > 110 ? 1100 : this.rocks.length > 80 ? 800 : 560;
    const top = this.chipTop(minA); if (o.chips) o = Object.assign({}, o, { finesKg: r.mass * (o.share || 1) * Rocks.chipShare(o.finesKg / r.mass / (o.share || 1), top, o.chips === true ? undefined : o.chips) });
    const out = []; let massOut = 0;
    cells.sort((p, q) => Math.abs(Poly.area(q)) - Math.abs(Poly.area(p)));
    // the pieces can never weigh more than the stone (minus the fines it gives)
    let geo = 0;
    for (const cell of cells) { const A = Math.abs(Poly.area(cell)); if (A >= 2) geo += Rocks.props(cell, r.mat, this.mmpx, Math.min(r.th, 2.2 * Math.sqrt(A))).mass; }
    const kf = geo > 0 ? Math.min(1, Math.max(0, r.mass - (o.finesKg || 0)) / geo) : 1;
    cells.forEach((cell, idx) => {
      const A = Math.abs(Poly.area(cell)); if (A < 2) return;
      const cen = Poly.centroid(cell);
      const loc = cell.map(q => ({ x: q.x - cen.x, y: q.y - cen.y, f: q.f }));
      const rx = cen.x * c - cen.y * s, ry = cen.x * s + cen.y * c;
      const wx = b.x + rx, wy = b.y + ry;
      let cvx = vx - w * ry, cvy = vy + w * rx;
      if (o.from) {
        const dx = wx - o.from.x, dy = wy - o.from.y, d = Math.hypot(dx, dy) || 1;
        const k = (o.kick || 0) * (0.6 + this.rng() * 0.8) / (1 + A / 9000);
        cvx += dx / d * k; cvy += dy / d * k + (o.lift || 0) * k;
      }
      const thick = Math.min(r.th, 2.2 * Math.sqrt(A));
      const minW = Poly.minWidth(loc);
      if (A < minA || minW < 7) {
        const pr = Rocks.props(loc, r.mat, this.mmpx, thick);
        this.toParticles(wx, wy, cvx, cvy, pr.mass * kf, Math.max(2, Sim.sieveSize(pr.minW, pr.De, thick * this.mmpx)), r.mat, r.passed, Math.sqrt(A) * 0.5);
        massOut += pr.mass * kf; return;
      }
      const keep = o.keep && idx === 0;
      const nb = this.addRock(loc, wx, wy, b.a, r.mat, {
        tex: r.tex, tox: r.tox + cen.x, toy: r.toy + cen.y, thick, passed: r.passed,
        // the piece that keeps the body keeps its cracks; another piece keeps a big crusher crack that runs through it
        cracks: (keep ? r.cracks : r.cracks.filter(cr => cr.len == null && !cr.done && (cr.grow || 0) >= 0.5 && Poly.contains(cell, cr.x, cr.y))).map(cr => Object.assign({}, cr, { x: cr.x - cen.x, y: cr.y - cen.y, prog: keep ? cr.prog : undefined })), dmg: keep ? r.dmg * 0.85 : 0
      });
      if (!nb) return;
      nb.rock.mass *= kf;
      if (keep && r.go) { nb.rock.go = 1; nb.rock.crushT = r.crushT; nb.rock.nipped = r.nipped; }   // (it was giving when a flake went)
      // until the piece has its own sprite, it is drawn cut out of the parent's (no flash of flat colour)
      if (r.cv) { nb.rock.pcv = r.cv; nb.rock.pcvk = r.cvk; nb.rock.pox = cen.x; nb.rock.poy = cen.y; }
      nb.vx = cvx; nb.vy = cvy; nb.w = w + (this.rng() - 0.5) * (o.spin || 0);
      massOut += nb.rock.mass; out.push(nb);
    });
    // mass the 2D cells cannot hold: the block broke in the third dimension too → pieces of similar size
    let rest = r.mass - massOut - (o.finesKg || 0);
    // the fines come out of the stone: if the pieces already hold all the mass, take it from them
    if (rest < 0) {
      let mk = 0; for (const k of out) mk += k.rock.mass;
      if (mk > 0) { const f = Math.max(0, 1 + rest / mk); for (const k of out) k.rock.mass *= f; }
      rest = 0;
    }
    const fx = o.fz ? o.fz.x : b.x, fy = o.fz ? o.fz.y : b.y;
    if (rest > 0.0005) {
      let sz = 0; for (const k of out) sz += Sim.sieveSize(k.rock.minW, k.rock.De, k.rock.th * this.mmpx); sz = out.length ? sz / out.length : r.minW * 0.5;
      const n = clamp(Math.round(rest / Math.max(r.mass, 0.01) * 12) + 1, 1, 8);
      for (let i = 0; i < n; i++) this.addPart(fx + (this.rng() - .5) * r.rad * 0.7, fy + (this.rng() - .5) * r.rad * 0.7, vx * 0.6 + (this.rng() - .5) * 200, vy * 0.6 - this.rng() * 150, rest / n, sz * this.rng.range(0.35, 1), r.mat, r.passed);
    }
    // true fines (dust and grit) from the crushed zone
    if (o.finesKg > 0) {
      for (let i = 0; i < 5; i++) this.addPart(fx + (this.rng() - .5) * 16, fy + (this.rng() - .5) * 16, (this.rng() - .5) * 300, -this.rng() * 200, o.finesKg / 5, o.chips ? Rocks.chipMm(this.rng, top) : this.rng.range(0.3, 6), r.mat, r.passed);
    }
    return out;
  }
  crackRock(b, angW) {
    if (b.rock.mat.soil) return;
    const r = b.rock, lp = { x: (this.rng() - .5) * r.rad * 0.3, y: (this.rng() - .5) * r.rad * 0.3 };
    this.addCrack(r, lp.x, lp.y, angW - b.a + (this.rng() - .5) * 0.5, 0.9);
    this.emit('crackle', { x: b.x, y: b.y, size: r.De });
  }
  // The crack of a stone being squeezed: one, along the load. It only ever grows, and it is where the stone parts (Ørjan, 30.12.2026: cracks right
  // across came and went and the stone did not break there). grow 0.2: still inside the stone; 0.6: right through
  mainCrack(r) { return r.cracks.find(c => c.main && !c.done); }
  workCrack(b, angW, grow) {
    const r = b.rock; if (r.mat.soil || r.steel || r.rad < 22) return;
    const c = this.mainCrack(r);
    if (!c) { const q = this.addCrack(r, (this.rng() - .5) * r.rad * 0.25, (this.rng() - .5) * r.rad * 0.25, angW - b.a + (this.rng() - .5) * 0.4, grow); q.main = true; this.emit('crackle', { x: b.x, y: b.y, size: r.De }); }
    else if (grow > c.grow + 0.07) { c.grow = grow; r.dirty = true; }
  }
  // the stone parted along its crack; n > 2: the halves break once more across. null: no crack, or it runs too near the edge
  crackCells(r, n) {
    const c = this.mainCrack(r); if (!c) return null;
    let cells = Rocks.lineCells(r.poly, [{ x: c.x, y: c.y, a: c.a }]); if (cells.length !== 2 || cells.some(q => Math.abs(Poly.area(q)) < r.A * 0.1)) return null;
    cells.sort((p, q) => Math.abs(Poly.area(q)) - Math.abs(Poly.area(p)));
    cells = cells.flatMap((q, i) => { if (i + 3 > n) return [q]; const m = Poly.centroid(q); return Rocks.lineCells(q, [{ x: m.x, y: m.y, a: c.a + Math.PI / 2 + (this.rng() - .5) * 0.7 }]); });
    c.done = true; return cells;
  }
  addCrack(r, x, y, a, grow = 0, oneSided = false) {
    const n = r.rad * 2.4, pts = [];
    let o = 0;
    for (let t = oneSided ? 0 : -n; t <= n; t += 5) { o += (this.rng() - 0.5) * 3.4; o *= 0.82; pts.push(t, oneSided ? o * Math.min(1, t / 12) : o); }
    const c = { x, y, a, pts, grow }; if (oneSided) c.len = 0;
    r.cracks.push(c); r.dirty = true;
    // at most 6: the faintest one goes, never the crack just made and never a big one in favour of a hairline
    // (before, the oldest crusher crack went: the crack right across the block vanished at the next sledge blow)
    if (r.cracks.length > 6) { let i = -1, lo = Infinity; r.cracks.forEach((q, k) => { if (q === c) return; const w = this.crackSize(r, q); if (w < lo) { lo = w; i = k; } }); r.cracks.splice(i >= 0 ? i : 0, 1); }
    return c;
  }
  // how far a crack has run, as a share of the block (0..1): what is drawn, so the biggest are the ones kept
  crackSize(r, q) {
    if (q.len != null) return q.len / Math.max(1, q.chord || r.rad * 2);
    return Math.max(q.prog || 0, Math.min(2.4, 0.25 + 1.9 * Math.max(clamp(r.dmg / r.hp, 0, 1), q.grow || 0)) / 2.4);
  }
  // distance from a point inside the block, along direction a, to where it leaves the block
  chordFrom(r, x, y, a) {
    const ca = Math.cos(a), sa = Math.sin(a), R = r.rad * 2.2;
    let t = 0; while (t < R && Poly.contains(r.poly, x + ca * (t + 2), y + sa * (t + 2))) t += 2;
    return Math.max(4, t);
  }
  // Soil does not fracture like rock: it crumbles. A lump that is hit, squeezed or dropped hard falls
  // apart into a few smaller rounded lumps and a heap of loose crumbs and grit. share = how much of it goes.
  crumble(b, x, y, share = 1, kick = 60) {
    // the lump falls apart into smaller lumps that keep its volume (real bodies that pile up), and some loose crumbs
    if (b.dead) return null;
    const r = b.rock, mat = r.mat, vx = b.vx, vy = b.vy, cx = b.x, cy = b.y;
    const M = r.mass, R = r.rad, A = r.A;
    this.removeRock(b); this._src = this._src || 'crush';
    const kids = [];
    let nSoil = 0; for (const o of this.rocks) if (o.rock.mat.soil) nSoil++;
    const crumbShare = R < 16 || nSoil > 60 ? 1 : R < 28 ? 0.45 : 0.25;   // small lumps (and a crowded plant) go to crumbs
    let bodyMass = 0;
    if (crumbShare < 1) {
      // piece sizes: with a light blow one big piece stays; a hard squeeze breaks it into several
      const n = R < 28 || share < 0.55 ? 2 : 3;
      const w = []; for (let k = 0; k < n; k++) w.push(k === 0 && share < 0.55 ? (1 - share) * 3 : 0.5 + this.rng());
      const ws = w.reduce((a, c) => a + c, 0);
      const a0 = this.rng() * TAU;
      for (let k = 0; k < n; k++) {
        const fA = (1 - crumbShare) * w[k] / ws, Rk = Math.sqrt(A * fA / Math.PI) * 1.02;
        const ang = a0 + k / n * TAU, d = n === 1 ? 0 : Math.max(0, R - Rk) * 0.85;
        let poly = Rocks.genLumpPoly(Rk, this.rng); { const sc = Math.sqrt(A * fA / Math.max(1, Math.abs(Poly.area(poly)))); poly = poly.map(q => ({ x: q.x * sc, y: q.y * sc, f: false })); }   // same area as its share
        const nb = this.addRock(poly, cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, this.rng() * TAU, mat, { tex: Rocks.genTex(mat, Poly.radius(poly), this.rng, 0), passed: r.passed });
        if (!nb) continue;
        const dx = Math.cos(ang), dy = Math.sin(ang), kk = kick * (0.2 + 0.3 * this.rng());
        nb.vx = vx + dx * kk; nb.vy = vy + dy * kk - kk * 0.3; nb.w = (this.rng() - 0.5) * 2;
        bodyMass += nb.rock.mass; kids.push(nb);
      }
      // the pieces carry exactly their share of the mass
      const want = M * (1 - crumbShare);
      if (bodyMass > 0) { const f = want / bodyMass; for (const k of kids) k.rock.mass *= f; bodyMass = want; }
    }
    // crumbs: as many as it takes to show the rest of the volume
    const left = M - bodyMass, Ac = A * (left / M), rp = clamp(R * 0.14, 2.2, 6), n = clamp(Math.round(Ac / (Math.PI * rp * rp)), 3, 60);
    for (let i = 0; i < n; i++) {
      const a = this.rng() * TAU, d = Math.sqrt(this.rng()) * R * 0.8, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
      const dx = px - x, dy = py - y, l = Math.hypot(dx, dy) || 1, kk = kick * (0.2 + 0.6 * this.rng());
      this.addPart(px, py, vx + dx / l * kk, vy + dy / l * kk - kk * 0.3, left / n, this.rng.range(2, 20), mat, r.passed);
      const q = this.parts[this.parts.length - 1]; if (q) { q.soil = true; q.r = rp * (0.7 + this.rng() * 0.6); q.c = mat.soilC[(this.rng() * mat.soilC.length) | 0]; }
    }
    this.emit('dust', { x, y, amount: 0.25 + Math.min(1.5, M * 0.02), mat: mat.key });
    this.emit('crumble', { x, y, mass: M });
    this._src = null;
    return kids;
  }
  // jaw crushing: Voronoi fragments, seeds bunched at the two contacts (fines there), one split along the load
  crushRock(b, info) {
    if (b.dead) return null;
    if (b.rock.mat.soil) { this.D.crushes++; return this.crumble(b, (info.cm.x + info.cf.x) / 2, (info.cm.y + info.cf.y) / 2, 1, 40); }
    this._src = 'crush';
    const r = b.rock, mat = r.mat;
    const loc = (p) => b.toLocal(p.x, p.y);
    const a = loc(info.cm), f = loc(info.cf);
    const ratio = clamp(info.Fav / info.wF, 1, 6);
    const gapHere = Machine.gapAtY(this, (info.cm.y + info.cf.y) / 2);
    const low = clamp(((info.cm.y + info.cf.y) / 2 - Machine.G.TOP) / (Machine.G.BOT - Machine.G.TOP), 0, 1), K = clamp(Math.round(1.2 + (2 * r.rad) / Math.max(20, gapHere) * 0.9 + (ratio - 1) * 0.15), 2, low < 0.6 ? 3 : 5);   // (it splits in two or three, and those are worked on further down)
    const R = r.rad;
    // Most nips do not break a block straight through: the teeth bite into the corners and edges at
    // the two contacts, chips and grit come off, the block rounds and sinks a little. Only when it is
    // already damaged, thin, or about the size of the gap does it fracture through.
    const relSize = (2 * R) / Math.max(20, gapHere);
    const pBreak = clamp(0.14 + 0.55 * r.dmg + (r.minW < 0.45 * r.De ? 0.2 : 0) + (relSize < 1.25 ? 0.35 : 0) + (ratio - 1) * 0.06, 0.08, 0.92);
    if (R > 9 && !r.go && this.rng() > pBreak) {
      const chipped = this.chipRock(b, a, f, info, ratio);
      if (chipped) { this._src = null; return chipped; }
    }
    // it gives: first the crack runs through it, then it parts there
    if (!r.go && this.mainCrack(r)) { r.go = 1; r.crushT = 0.6; this._src = null; return null; }
    // well-spaced seeds give blocky fragments (no slivers); two sit near the contacts where the fines come from
    const dmin = 0.62 * Math.sqrt(r.A / K);
    const seeds = [];
    const tryAdd = (x, y) => { if (!Poly.contains(r.poly, x, y)) return false; for (const q of seeds) if ((q.x - x) ** 2 + (q.y - y) ** 2 < dmin * dmin) return false; seeds.push({ x, y }); return true; };
    tryAdd(a.x * 0.7, a.y * 0.7); tryAdd(f.x * 0.7, f.y * 0.7);
    for (let tries = 0; seeds.length < K && tries < 80; tries++) tryAdd((this.rng() * 2 - 1) * R * 0.85, (this.rng() * 2 - 1) * R * 0.85);
    if (seeds.length < 2) { seeds.length = 0; seeds.push({ x: a.x * 0.5, y: a.y * 0.5 }, { x: f.x * 0.5, y: f.y * 0.5 }); }
    const cells = this.crackCells(r, K) || Rocks.voronoiCells(r.poly, seeds);
    { const c = this.mainCrack(r); if (c) c.done = true; }   // (it ran too near the edge to part there: the stone has given all the same, no piece keeps it)
    // energy out of the flywheel (Bond), wear on the teeth that did it
    const P80 = r.De * 0.5;
    const E = 0.6 * Rocks.bondJ(mat, r.mass, r.De, P80);   // a single nip is more efficient than grinding
    this.m.pendingJ += E;
    const realT = r.mass * this.TLm / 1000;
    Machine.addWear(this, info.cm.tooth, info.cf.tooth, realT, mat.ai);
    this.D.crushes++;
    const fines = 0.012 + 0.025 * (1 - mat.is50 / 12);
    const fz = { x: (info.cm.x + info.cf.x) / 2, y: (info.cm.y + info.cf.y) / 2 };
    this.emit('crush', { x: b.x, y: b.y, size: r.De, mass: r.mass, mat: mat.key, E });
    this.emit('dust', { x: fz.x, y: fz.y, amount: 0.4 + r.mass * fines * 2, mat: mat.key });
    const kids = this.fragment(b, cells, { from: fz, kick: 20 + 6 * ratio, lift: 0.1, spin: 1, fz, finesKg: r.mass * fines, chips: true }); this._src = null; return kids;
  }

  // slow wear by rubbing against the plates: a thin skin comes off at the contact(s) as grit
  grindRock(b, cM, cF) {
    if (b.dead || (!cM && !cF)) return null;
    if (b.rock.mat.soil) { const c = cM || cF; return this.crumble(b, c.x, c.y, 1, 20); }
    const cA = cM || cF, cB = cM ? cF : null;
    const r = b.rock, mat = r.mat, R = r.rad;
    let core = r.poly; let capA = 0; const cells = [];
    for (const c of [cA, cB]) {
      if (!c) continue;
      const p = b.toLocal(c.x, c.y);
      const l = Math.hypot(p.x, p.y) || 1, ux = p.x / l, uy = p.y / l;
      // the most exposed corner near the contact goes first
      let far = 0; for (const q of core) far = Math.max(far, q.x * ux + q.y * uy);
      const depth = clamp(R * (0.06 + 0.04 * this.rng()) * (6 / (mat.is50 + 3)), 1.2, 7);
      const ta = (this.rng() - 0.5) * 0.9, nx = ux * Math.cos(ta) - uy * Math.sin(ta), ny = ux * Math.sin(ta) + uy * Math.cos(ta);
      const P = { x: ux * (far - depth), y: uy * (far - depth) };
      const keep = Poly.clip(core, P.x, P.y, nx, ny), cap = Poly.clip(core, P.x, P.y, -nx, -ny);
      if (keep.length < 3 || cap.length < 3) continue;
      const ak = Math.abs(Poly.area(keep)), ac = Math.abs(Poly.area(cap));
      if (ac < 1.5 || ak < ac * 3) continue;
      core = keep; cells.push(cap); capA += ac;
    }
    if (!cells.length) return null;
    this._src = 'crush';
    const share = capA / Math.max(1, r.A);
    this.m.pendingJ += 0.5 * Rocks.bondJ(mat, r.mass * share, r.De * 0.2, r.De * 0.03);
    Machine.addWear(this, cM && cM.tooth, cF && cF.tooth, r.mass * share * this.TLm / 1000, mat.ai);
    this.D.grinds = (this.D.grinds || 0) + 1;
    this.emit('dust', { x: cA.x, y: cA.y, amount: 0.08 + r.mass * share * 2, mat: mat.key });
    this.emit('grind', { x: cA.x, y: cA.y, mass: r.mass * share });
    const kids = this.fragment(b, [core, ...cells], { keep: true, from: { x: cA.x, y: cA.y }, kick: 8, lift: 0, spin: 0.3, fz: { x: cA.x, y: cA.y }, finesKg: r.mass * share * 0.3 });
    if (kids && kids[0]) { kids[0].rock.born -= 1; kids[0].rock.rub = 0; }
    this._src = null;
    return kids;
  }

  // attrition at the jaw contacts: cut a cap off at each contact point (local coords a, f)
  chipRock(b, a, f, info, ratio) {
    const r = b.rock, mat = r.mat, R = r.rad;
    let core = r.poly; const caps = [];
    for (const p of [a, f]) {
      const l = Math.hypot(p.x, p.y) || 1, ux = p.x / l, uy = p.y / l;
      // how far the teeth bite in: deeper for weak stone and a strong nip
      const depth = clamp(R * (0.1 + 0.08 * this.rng()) * (1 + (ratio - 1) * 0.12) * (6 / (mat.is50 + 3)) * 1.6, 2.5, R * 0.35);
      const P = { x: p.x - ux * depth, y: p.y - uy * depth };
      // the cut is a little tilted, so faces do not come out parallel
      const ta = (this.rng() - 0.5) * 0.7, nx = ux * Math.cos(ta) - uy * Math.sin(ta), ny = ux * Math.sin(ta) + uy * Math.cos(ta);
      const keep = Poly.clip(core, P.x, P.y, nx, ny), cap = Poly.clip(core, P.x, P.y, -nx, -ny);
      if (keep.length < 3 || cap.length < 3) continue;
      const ak = Math.abs(Poly.area(keep)), ac = Math.abs(Poly.area(cap));
      if (ac < 3 || ak < ac * 2.5) continue;
      core = keep; caps.push(cap);
    }
    if (!caps.length) return null;
    // caps crumble into a few chips
    const cells = [core];
    for (const cap of caps) {
      const A = Math.abs(Poly.area(cap)), cen = Poly.centroid(cap), n = A > 900 ? 3 : A > 250 ? 2 : 1;
      if (n === 1) { cells.push(cap); continue; }
      const seeds = []; for (let i = 0; i < n * 3 && seeds.length < n; i++) { const sx = cen.x + (this.rng() - .5) * Math.sqrt(A), sy = cen.y + (this.rng() - .5) * Math.sqrt(A); if (Poly.contains(cap, sx, sy)) seeds.push({ x: sx, y: sy }); }
      if (seeds.length < 2) cells.push(cap); else cells.push(...Rocks.voronoiCells(cap, seeds));
    }
    let capA = 0; for (let i = 1; i < cells.length; i++) capA += Math.abs(Poly.area(cells[i]));
    const share = capA / Math.max(1, r.A);
    // energy and wear for the part actually crushed
    this.m.pendingJ += 0.6 * Rocks.bondJ(mat, r.mass * share, r.De * 0.25, r.De * 0.06) + 0.25 * Rocks.bondJ(mat, r.mass, r.De, r.De * 0.9);
    Machine.addWear(this, info.cm.tooth, info.cf.tooth, r.mass * share * this.TLm / 1000, mat.ai);
    this.D.crushes++;
    const fines = (0.03 + 0.05 * (1 - mat.is50 / 12)) * r.mass * share;
    const fz = { x: (info.cm.x + info.cf.x) / 2, y: (info.cm.y + info.cf.y) / 2 };
    this.emit('chip', { x: info.cm.x, y: info.cm.y, size: r.De * Math.sqrt(share), mass: r.mass * share, mat: mat.key });
    this.emit('dust', { x: info.cm.x, y: info.cm.y, amount: 0.2 + fines * 3, mat: mat.key });
    this.emit('dust', { x: info.cf.x, y: info.cf.y, amount: 0.15 + fines * 2, mat: mat.key });
    const kids = this.fragment(b, cells, { keep: true, from: fz, kick: 25, lift: 0.2, spin: 1, fz, finesKg: fines, chips: true, share });
    if (kids && kids[0]) {
      const nr = kids[0].rock; nr.dmg = Math.min(1.5, r.dmg * 0.85 / 0.85 + 0.18 + 0.1 * this.rng());
    }
    return kids;
  }

  // ---------- fines / gravel particles ----------
  addPart(x, y, vx, vy, kg, sizeMm, mat, passed) {
    if (this.parts.length > 1700) {
      // the oldest grain already on the stacker or the pile makes room; raw material is never counted as product
      const j = this.parts.findIndex(q => q.st >= 2 && q.st <= 4);
      if (j >= 0) { const q = this.parts[j]; if (q.st < 4) { if (q.counted) this.pileT = (this.pileT || 0) + q.kg * this.TLm / 1000; else this.deliver(q.kg, q.size, q.mat, q.src); } q.st = 9; this.parts.splice(j, 1); }   // (9: gone, so that no more grain is bundled with it)
      else if (passed) { this.deliver(kg, sizeMm, mat, this._src || 'other'); return; }
      else if (this.parts.length > 1800) this.mergeGrains(1600);
    }
    const r = clamp(sizeMm / this.mmpx * 0.5, 0.8, 5.5);
    this.parts.push({ src: this._src || 'other', x, y, vx, vy, r, kg, size: sizeMm, mat, c: mat.grav ? mat.grav[(this.rng() * mat.grav.length) | 0] : '#999', st: 0, passed: !!passed, rot: this.rng() * 3 });
  }
  // Soil crumbs and grit lying on a heaped feeder are not yet product and cannot be counted out. Over the
  // cap (2500 crumbs were seen on a dirty heaped load) the oldest of them are merged into a like grain close by
  // (same material, source, size class and kind): the mass stays in the plant and is counted when it passes.
  mergeGrains(target) {
    const P = this.parts, cs = 12, H = new Map(), key = (x, y) => Math.floor(x / cs) * 8192 + Math.floor(y / cs);
    const like = (p) => p.st === 0 && !(p.hid > 0) && !p.passed && !p.grizzly && !p.chunk;
    for (const p of P) if (like(p)) { const k = key(p.x, p.y); let a = H.get(k); if (!a) H.set(k, a = []); a.push(p); }
    let n = P.length;
    for (const p of P) {   // oldest first
      if (n <= target) break;
      if (!like(p) || p.gone) continue;
      const cx = Math.floor(p.x / cs), cy = Math.floor(p.y / cs), bin = Sim.sieveBin(p.size); let best = null, bd = cs * cs * 4;
      for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iy = cy - 1; iy <= cy + 1; iy++) {
        const a = H.get(ix * 8192 + iy); if (!a) continue;
        for (const q of a) {
          if (q === p || q.gone || q.mat !== p.mat || q.src !== p.src || !q.soil !== !p.soil || !q.fine !== !p.fine || Sim.sieveBin(q.size) !== bin) continue;
          const d = (q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y); if (d < bd) { bd = d; best = q; }
        }
      }
      if (!best) continue;
      best.kg += p.kg; p.gone = true; n--;
    }
    if (n < P.length) { let w = 0; for (let i = 0; i < P.length; i++) if (!P[i].gone) P[w++] = P[i]; P.length = w; }
  }
  toParticles(x, y, vx, vy, kg, sizeMm, mat, passed, spread) {
    const n = clamp(Math.round(sizeMm / 6) + 1, 1, 6);
    for (let i = 0; i < n; i++) this.addPart(x + (this.rng() - .5) * spread, y + (this.rng() - .5) * spread, vx + (this.rng() - .5) * 60, vy + (this.rng() - .5) * 60, kg / n, sizeMm * (0.6 + this.rng() * 0.4), mat, passed);
  }
  buildGrid() {
    const G = this.grid, free = this._cellL || (this._cellL = []); let used = 0; G.clear();   // (the lists of the cells are used again: thousands a second otherwise)
    const cs = 48, big = this._big || (this._big = []); big.length = 0;
    for (const s of this.world.proxies) {
      const a = s.aabb;
      if (s.body.dirty) { const b = s.body; b.c = Math.cos(b.a); b.s = Math.sin(b.a); }
      const x0 = Math.floor(a.x0 / cs), x1 = Math.floor(a.x1 / cs), y0 = Math.floor(a.y0 / cs), y1 = Math.floor(a.y1 / cs);
      if ((x1 - x0) * (y1 - y0) > 400) { big.push(s); continue; }   // long shapes (the feeder pan, the belt) are tested directly
      for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx * 4096 + gy; let l = G.get(k); if (!l) { l = free[used] || (free[used] = []); used++; l.length = 0; G.set(k, l); } l.push(s); }
    }
  }
  static chuteT(h, g) { return Math.sqrt(2 * Math.max(20, h) / g) * 1.3; }   // s: down a steep chute, h units
  partStep(dt) {
    const G = this.grid, cs = 48, g = this.g, MG = Machine.G;
    this.buildGrid();
    const bx0 = MG.BELT_X0, bx1 = MG.BELT_X1;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (p.hid > 0) { if ((p.hid -= dt) <= 0) [p.st, p.x, p.y, p.vx, p.vy] = p.to; continue; }   // on its way down the chute behind the front wall, out of sight: it takes the time the fall takes
      if (p.st === 1) {   // riding the crusher belt towards the stacker
        p.x -= this.beltV * dt;
        if (p.x < bx0 + 10) {
          // weighed by the belt scale as it goes onto the stacker; grains travel on in small bundles
          this.deliver(p.kg, p.size, p.mat, p.src, false); p.counted = true;
          const lt = this._lastT;
          if (lt && lt.st === 2 && lt.s < 30 && !lt.chunk && lt.mat === p.mat && lt.kg < 3 && this.parts.length > 450) { lt.kg += p.kg; lt.r = Math.min(6, Math.max(lt.r, p.r) * 1.04); this.parts.splice(i, 1); continue; }
          p.st = 2; p.s = 0; p.lift = p.y - MG.BELT_Y; this._lastT = p;
        }
        continue;
      }
      if (p.st === 5) {   // down the scalper chute onto the fill pile beside the feeder
        p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y > this.fillY(p.x)) { this.deliver(p.kg, p.size, p.mat, 'scalp'); this.parts.splice(i, 1); }
        continue;
      }
      if (p.st >= 2) { if (this.stackerStep(p, dt)) this.parts.splice(i, 1); continue; }
      p.vy += g * dt; p.vx *= 0.995;
      const py0 = p.y;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > MG.BOT + 12) p.passed = true;
      // swept test against the belt surface so fast grains cannot tunnel through it
      if (py0 <= MG.BELT_Y && p.y >= MG.BELT_Y - 1 && p.x > bx0 - 10 && p.x < bx1 + 20) { p.st = 1; p.y = MG.BELT_Y - p.r - this.rng() * 2; p.passed = true; continue; }
      // collide with shapes (point pushed out of convex polygons)
      const l0 = G.get(Math.floor(p.x / cs) * 4096 + Math.floor(p.y / cs)), big = this._big;
      let l = big; if (l0) { if (big.length) { const b2 = this._lb || (this._lb = []); b2.length = 0; for (const q of l0) b2.push(q); for (const q of big) b2.push(q); l = b2; } else l = l0; }
      if (l) for (const s of l) {
        const a = s.aabb; if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1) continue;
        const wv = s.wv, wn = s.wn; let best = -Infinity, bi = -1;
        const rr = (p.fine || p.soil) && p.y < MG.TOP ? p.r * 0.7 : 0;   // crumbs sit on surfaces; in the jaw they squash and pass
        for (let k = 0; k < wv.length; k++) { const d = wn[k].x * (p.x - wv[k].x) + wn[k].y * (p.y - wv[k].y); if (d > rr) { best = 1; bi = -1; break; } if (d > best) { best = d; bi = k; } }
        if (bi < 0) continue;
        const n = wn[bi], pen = rr - best;
        p.x += n.x * (pen + 0.3); p.y += n.y * (pen + 0.3);
        // velocity relative to the surface (moving jaw / belt / falling rock)
        const b = s.body; let sx = 0, sy = 0;
        if (b.type !== Phys.STATIC) { sx = b.vx - b.w * (p.y - b.y); sy = b.vy + b.w * (p.x - b.x); }
        if (s.surfaceVel) { sx += s.surfaceVel.x; sy += s.surfaceVel.y; }
        const rvx = p.vx - sx, rvy = p.vy - sy, vn = rvx * n.x + rvy * n.y;
        if (vn < 0) {
          const tx = rvx - vn * n.x, ty = rvy - vn * n.y;
          p.vx = sx + tx * 0.6 - vn * n.x * 0.18; p.vy = sy + ty * 0.6 - vn * n.y * 0.18;
        }
        // grizzly bars at the discharge end of the feeder: fines drop through and bypass the jaw onto the belt
        if (s.tag === 'feeder' && p.x < MG.FEED.x0 + 160 && this.up.scalper) {
          // scalper: the grizzly fines (soil, sand, grit) go down a chute to their own pile instead of into the product
          p.hid = Sim.chuteT(880 - p.y, g); p.x = p.y = -1e5; p.to = [5, 1150 + this.rng() * 30, 880, 120 + this.rng() * 160, 60]; p.passed = true; p.src = 'scalp'; break;
        }
        if (s.tag === 'feeder' && p.x < MG.FEED.x0 + 160) { p.hid = Sim.chuteT(MG.BELT_Y - 60 - p.y, g); p.x = p.y = -1e5; p.to = [0, MG.BELT_X1 - 30 + this.rng() * 20, MG.BELT_Y - 60, -20, 180]; p.passed = true; p.grizzly = true; break; }
        if (s.tag === 'belt' && n.y < -0.7) { p.st = 1; p.y = MG.BELT_Y - p.r - this.rng() * 2; p.passed = true; break; }
      }
      { // grains that slipped off behind or under the feeder are shovelled back onto it
        const F = MG.FEED;
        if (!p.passed && p.x > F.x0 + 250 && p.x < F.x1 + 400) { const yd = F.y0 + (F.y1 - F.y0) * (p.x - F.x0) / (F.x1 - F.x0); if (p.y > yd + 150) { this.outKg = (this.outKg || 0) + p.kg; this.parts.splice(i, 1); continue; } }
      }
      if (p.y > 1400) { this.deliver(p.kg, p.size, p.mat, p.src); this.parts.splice(i, 1); }
      else if (p.x < -80 || p.x > Machine.G.FEED.x1 + 400) { if (p.passed) { this.deliver(p.kg, p.size, p.mat, p.src); this.parts.splice(i, 1); } else { this.outKg = (this.outKg || 0) + p.kg; this.parts.splice(i, 1); } }   // grit over the edge goes up again with the next truck
    }
  }
  // grains touch each other: they heap up on the feeder and in the hopper instead of passing through one another
  grainContacts() {
    const cs = 10, H = this._gh || (this._gh = new Map()); H.clear();
    const list = this._gl || (this._gl = []), free = this._ghL || (this._ghL = []); list.length = 0; let used = 0;
    for (const p of this.parts) if (p.st === 0 && !p.grizzly) { list.push(p); const k = Math.floor(p.x / cs) * 8192 + Math.floor(p.y / cs); let a = H.get(k); if (!a) { a = free[used] || (free[used] = []); used++; a.length = 0; H.set(k, a); } a.push(p); }
    if (list.length < 2) return;
    for (const p of list) {
      const cx = Math.floor(p.x / cs), cy = Math.floor(p.y / cs);
      for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iy = cy - 1; iy <= cy + 1; iy++) {
        const a = H.get(ix * 8192 + iy); if (!a) continue;
        for (const q of a) {
          if (q === p || q.x < p.x || (q.x === p.x && q.y <= p.y)) continue;
          const dx = q.x - p.x, dy = q.y - p.y, R = (p.r + q.r) * 0.85, d2 = dx * dx + dy * dy;
          if (d2 >= R * R || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = (R - d) * 0.5;
          p.x -= nx * pen; p.y -= ny * pen; q.x += nx * pen; q.y += ny * pen;
          const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (rv < 0) { const j = rv * 0.6; p.vx += nx * j; p.vy += ny * j; q.vx -= nx * j; q.vy -= ny * j;
            // friction between grains: a heap holds its slope
            const tx = -ny, ty = nx, rt = (q.vx - p.vx) * tx + (q.vy - p.vy) * ty, jt = rt * 0.25; p.vx += tx * jt; p.vy += ty * jt; q.vx -= tx * jt; q.vy -= ty * jt; }
        }
      }
    }
  }

  // ---------- stacker conveyor and stockpile ----------
  // The stacker belt carries everything up to its head; it is thrown off and lands on the pile.
  // Delivery (tonnes, gradation) is counted when it lands. Each grain stands for TL grains of the
  // time-lapsed shift, so the pile grows with the day's tonnes.
  stacker() {
    if (!this._st) {
      const G = Machine.G, mm = this.mmpx, a = 21 * Math.PI / 180, L = 11000 / mm;   // a radial stacker: head about 4 m up
      const p0 = { x: G.BELT_X0 - 30, y: G.BELT_Y + 8 }, dir = { x: -Math.cos(a), y: -Math.sin(a) };
      const head = { x: p0.x + dir.x * L, y: p0.y + dir.y * L };
      this._st = { a, L, p0, dir, head, cx: head.x - 1300 / mm, ground: 1130 };
    }
    return this._st;
  }
  // The pile is made of the stones that ride up the belt, and of nothing else (Ørjan 28.12): a stone in the chamber stands for some 200 like it, so the pile grows by the
  // tonnes of them all when it lands. It is drawn to a scale of its own: the stones on the screen could never build a pile of all the tonnes in seconds, so a full shift
  // of this jaw (80 t of it drawn) fills it up. The sign says the tonnes
  pileTons() { const t = this.pileT || 0, v = this.pileSee; return v === undefined || v > t || t - v > 60 ? t : v; }
  pileDrawn() { return this.pileTons() * Math.min(1, 80 / ((Array.isArray(this.tier.cap) ? this.tier.cap[1] : this.tier.cap || 250) * 8)); }
  get past() { return !!(this.save && this.save.bypass && this.up.sikt); }   // his choice in the office: past the screens, all in one pile (Career.past)
  pileShare() { if (this.past) return [0, 0, 1]; const h = this.D.hist, a = h[0] + h[1] + h[2] + h[3], b = h[4]; let c = 0; for (let i = 5; i < h.length; i++) c += h[i]; const n = a + b + c; return n > 1e-6 ? [a / n, b / n, c / n] : [1 / 3, 1 / 3, 1 / 3]; }   // 0/32, 32/63, over 63
  pileGrow(dt) { const t = this.pileT || 0, v = this.pileTons(); this.pileSee = v + (t - v) * Math.min(1, dt * 2); }
  pileShape() {
    const st = this.stacker(), mm = this.mmpx, V = this.pileDrawn() * (this.up.sikt ? this.pileShare()[2] : 1) / 1.6;   // m³ (bulk 1.6 t/m³). With a screening plant the smaller sizes lie in piles of their own (render.js)
    const tan = Math.tan(36 * Math.PI / 180), hMax = Math.max(0.3, (st.ground - st.head.y) * mm / 1000 - 0.5) * (this.up.stockloader ? 0.7 : 1);   // a wheel loader keeps the pile low and wide
    let h = Math.cbrt(3 * V * tan * tan / Math.PI), r = h / tan, top = 0;
    // a full stockpile does not grow over the plant: a loader keeps pushing it back into the stock area
    let stockV = 0;
    if (h > hMax) {
      // at the head of the stacker the cone stops growing: the wheel loader takes from the toe and
      // pushes it back onto the stock heap behind, which grows instead
      h = hMax; const rf = h / tan; const Vc = Math.PI * rf * rf * h / 3;
      r = Math.min(Math.sqrt(3 * V / (Math.PI * h)), rf * 1.08); top = Math.max(0, r - rf); stockV = Math.max(0, V - Vc * 1.2);
    }
    // the stock heap: a long, low windrow behind and left of the cone
    const sh = Math.min(hMax * 1.15, Math.cbrt(3 * stockV * tan * tan / Math.PI)), sr = sh > 0 && (!this.up.sikt || this.past) ? Math.max(sh / tan, Math.min(stockV / Math.max(0.1, sh) / 2.2, sh / tan * 1.6)) : 0;
    return { cx: st.cx, R: r * 1000 / mm, H: h * 1000 / mm, top: top * 1000 / mm, stock: { cx: st.cx - (r + sr * 0.8 + 1.5) * 1000 / mm, R: sr * 1000 / mm, H: sh * 1000 / mm, top: Math.max(0, sr - sh / tan) * 1000 / mm } };
  }
  // the scalpings heap beside the crusher (soil and fines from the scalper chute): soil stands steeper
  fillShape() {
    const mm = this.mmpx, V = (this.fillPileT || 0) / 1.7, tan = Math.tan(38 * Math.PI / 180), hMax = Math.min(1, 190 * mm / 1000);   // (it stays under the mouth of the chute: a metre reached the feeder of a PE-400) a loader keeps the scalpings heap low and carts it to the fill stock
    let h = Math.cbrt(3 * V * tan * tan / Math.PI), r = h / tan, top = 0;
    if (h > hMax) { h = hMax; const rf = h / tan; r = Math.min(Math.sqrt(3 * V / (Math.PI * h)), rf * 1.2); top = Math.max(0, r - rf); }
    return { cx: 1240, R: r * 1000 / mm, H: h * 1000 / mm, top: top * 1000 / mm };
  }
  fillY(x) { const P = this.fillShape(), d = Math.abs(x - P.cx); if (P.R <= 0 || d >= P.R) return Sim.GROUND; if (d <= P.top) return Sim.GROUND - P.H; return Sim.GROUND - P.H * (P.R - d) / Math.max(1, P.R - P.top); }
  pileY(x) {
    const P = this.pileShape(), st = this.stacker(), d = Math.abs(x - P.cx);
    if (P.R <= 0 || d >= P.R) return st.ground;
    if (d <= P.top) return st.ground - P.H;
    return st.ground - P.H * (P.R - d) / Math.max(1, P.R - P.top);
  }
  // The stone goes up the belt as itself: its own picture, size and side down, from the place where it lay (Ørjan 30.12). It used to become six to eleven grey copies.
  // rb is what the renderer draws, h how high its middle lies over the belt, h0 how high it lies when it rests on it
  rider(b, o) {
    const r = b.rock, c = Math.cos(b.a), s = Math.sin(b.a), st = this.stacker(); let h0 = 0; for (const q of r.poly) h0 = Math.max(h0, q.x * s + q.y * c);
    return Object.assign({ x: b.x, y: b.y, vx: 0, vy: 0, r: Math.max(2, r.rad * 0.8), mat: r.mat, st: 2, s: (b.x - st.p0.x) / st.dir.x, h: Math.max(h0, Machine.G.BELT_Y - b.y), h0, passed: true, rot: b.a, a0: b.a, chunk: true, poly: r.poly, counted: !r.mat.steel,
      rb: { x: b.x, y: b.y, a: b.a, vx: 0, vy: 0, w: 0, rock: r } }, o);
  }
  stackerStep(p, dt) { const e = this.stackMove(p, dt), b = p.rb; if (b) { b.x = p.x; b.y = p.y; b.a = p.rot; const st = this._st, v = this.beltV * Sim.STACK, up = p.st === 2; b.vx = up ? st.dir.x * v : p.vx; b.vy = up ? st.dir.y * v : p.st === 3 ? p.vy : 0; b.w = p.st === 3 ? 4 : 0; } return e; }
  stackMove(p, dt) {
    const st = this.stacker();
    if (p.st === 2) {                     // riding up the incline
      p.s += this.beltV * Sim.STACK * dt;
      if (p.rb) {   // over the bend it leans back with the belt
        const y0 = Machine.G.BELT_Y, t = st.a * clamp(0.5 + p.s / (p.r * 2 + 10), 0, 1); p.h += (p.h0 - p.h) * Math.min(1, dt * 6); p.rot = p.a0 + t;
        p.x = st.p0.x + st.dir.x * p.s + Math.sin(t) * p.h; p.y = Math.min(y0, st.p0.y + st.dir.y * p.s) - Math.cos(t) * p.h;
        if (p.s >= st.L) { p.st = 3; p.vx = st.dir.x * this.beltV; p.vy = st.dir.y * this.beltV; } return false;
      }
      const lift = Math.min(-p.r, p.lift ?? -p.r);
      p.x = st.p0.x + st.dir.x * p.s - st.dir.y * 0; p.y = st.p0.y + st.dir.y * p.s + lift;
      if (p.s >= st.L) { p.st = 3; p.vx = st.dir.x * this.beltV; p.vy = st.dir.y * this.beltV; }
      return false;
    }
    if (p.st === 3) {                     // thrown off the head pulley
      p.vy += this.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4;
      const gy = this.pileY(p.x);
      if (p.y + p.r * 0.5 >= gy) {
        // lands: it is delivered now and becomes part of the pile, then rolls a little way down the face
        if (p.counted) this.pileT = (this.pileT || 0) + p.kg * this.TLm / 1000; else this.deliver(p.kg, p.size, p.mat, p.src);
        this.pileHits = (this.pileHits || 0) + 1;
        p.st = 4; p.y = gy - p.r * 0.5; p.t = 0; p.dirX = p.x < this.pileShape().cx ? -1 : 1; p.vx = p.dirX * (60 + Math.random() * 120);
      }
      return false;
    }
    // rolling down the face, then it settles into the heap
    p.t += dt; p.x += p.vx * dt; p.vx *= 0.97; p.y = this.pileY(p.x) - p.r * 0.5; p.rot += p.vx * dt * 0.05;
    return p.t > 0.9 || Math.abs(p.vx) < 8;
  }
  // at the end of the shift what is still on the belts is run off onto the pile
  flushTransit() {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if ((p.st >= 1 && p.st <= 3) || (p.st === 0 && p.passed)) { if (p.counted) this.pileT = (this.pileT || 0) + p.kg * this.TLm / 1000; else this.deliver(p.kg, p.size, p.mat, p.src); this.parts.splice(i, 1); }
      else if (p.st === 5) { this.deliver(p.kg, p.size, p.mat, 'scalp'); this.parts.splice(i, 1); }
    }
    for (const b of this.rocks.slice()) if (b.rock.passed) { this.removeRock(b); if (b.rock.steel && this.up.magnet) { this.D.scrap++; continue; } this.deliver(b.rock.mass, Sim.sieveSize(b.rock.minW, b.rock.De, b.rock.th * this.mmpx), b.rock.mat); }
    this.D.leftT = this.leftNow();
  }
  // what is still lying in the hopper and the chamber is crushed first thing tomorrow: not charged for today
  // (also read mid-shift, without changing anything, for the checkpoint when the app is left: game.js)
  leftNow() {
    let left = this.outKg || 0; for (const b of this.rocks) if (!b.rock.passed && !b.rock.steel) left += b.rock.mass;
    for (const p of this.parts) if (!p.passed && p.st === 0) left += p.kg;
    for (const it of (this.loader.busy && this.loader.items) || []) if (!it.out && !it.mat.steel) left += Rocks.props(it.poly, it.mat, this.mmpx).mass;
    return Math.min(this.D.fedT, left * this.TLm / 1000);
  }

  // the same stones as they are, [size in mm, rock], for tomorrow morning: fine rock in the evening is fine rock at 07:00 (a player, 2.1.2027)
  leftStones() {
    const L = [], put = (De, mat) => { if (!mat.steel) L.push([Math.round(De), mat.key]); };
    for (const b of this.rocks) if (!b.rock.passed) put(b.rock.De, b.rock.mat);
    for (const it of (this.loader.busy && this.loader.items) || []) if (!it.out) put(Rocks.props(it.poly, it.mat, this.mmpx).De, it.mat);
    return L.sort((p, q) => q[0] - p[0]).slice(0, 160);
  }

  // ---------- delivery & measurement ----------
  // feeder speed in mm/s: five fixed steps, or any speed with a frequency converter
  static feedMm(save) {
    const lv = save.feedLv ?? 3, steps = [0, 100, 170, 250, 330, 420];
    if (save.up && save.up.vfd && save.feedMm != null) return clamp(save.feedMm, 0, 420);
    return steps[clamp(lv, 0, 5)];
  }
  static STACK = 2;   // the stacker belt against the belt under the jaw: 2.5 m/s
  static sieveBin(mm) { const S = [4, 8, 16, 32, 63, 90, 120, 180, 250, 400, 600]; for (let i = 0; i < S.length; i++) if (mm <= S[i]) return i; return S.length; }
  deliver(kg, sizeMm, mat, src = 'rock', toPile = true) {
    if (mat.steel) { this.D.steelOut++; this.D.claimKr = (this.D.claimKr || 0) + 6000; this.emit('steelOut'); return; }
    const realT = kg * this.TLm / 1000;
    if (src === 'scalp') {   // scalpings: sold as cheap fill, kept out of the product and its grading
      this.D.fillT = (this.D.fillT || 0) + realT; this.fillPileT = (this.fillPileT || 0) + realT;
      return;
    }
    if (toPile) this.pileT = (this.pileT || 0) + realT;   // everything delivered ends up on the stockpile
    const D = this.D;
    D.kg += kg; D.tonnes += realT;
    D.hist[Sim.sieveBin(sizeMm)] += realT;
    D.byMat[mat.key] = (D.byMat[mat.key] || 0) + realT;
    const bs = D.bySrc[src] || (D.bySrc[src] = { t: 0, h: new Float64Array(12) }); bs.t += realT; bs.h[Sim.sieveBin(sizeMm)] += realT;
  }

  // ---------- feeding (wheel loader) ----------
  // blasted rock: Rosin–Rammler sizes, x50 ≈ 0.28 × gape, about 1 in 10 blocks oversize for the jaw
  // Shot rock from the bench. Its size is set by the quarry and the blast plan, never by the crusher:
  // the same bench feeds a small jaw and a big one, so a bigger machine swallows the blocks a small one chokes on.
  // bl = { f: size factor of the blast plan, n: Rosin-Rammler uniformity (electronic detonators give a narrower curve) }
  // a whole truck for this jaw: as many bucket loads as it carries, but no more stones at once than the hopper of a small jaw can take (a fine blast put
  // three hundred on the PE-400 in one go and it choked). The rest comes with the next truck
  truckLoad(mats, bl) {
    const max = Sim.MAXN[this.save.tier || 0] || 300, grit = Math.max(14 * this.mmpx, (this.save.css || 80) * 0.7), out = []; let n = 0;
    for (let i = Sim.buckets(this.save); i > 0 && n < max; i--) for (const it of this.makeLoad(mats, bl)) { if (it.mm >= grit) n++; out.push(it); }
    return out;
  }
  makeLoad(mats, bl) {
    if (typeof bl === 'number') bl = { f: bl / 0.3 };
    bl = bl || {};
    const Q = Sim.QUARRY * (bl.f || 1), n = bl.n || 1.4, x50 = 0.3 * Q, xc = x50 / Math.pow(Math.LN2, 1 / n);
    // a bucket holds a volume, not a number of stones: fill to a target (in mm², side view)
    const target = (0.8 + 0.4 * this.rng()) * 4.5 * Math.pow(0.36 * Sim.QUARRY, 2), items = [];   // a bucket holds the same tonnes whatever the blast: coarse rock is fewer, bigger stones
    // a block bigger than a bucket is a bucket (or several) on its own: carry the overshoot to the next ones
    let fill = this._fillDebt || 0;
    if (fill >= target) { this._fillDebt = fill - target; return items; }
    while (fill < target && items.length < 16) {
      let x = xc * Math.pow(-Math.log(1 - this.rng() * 0.999), 1 / n);
      x = clamp(x, 0.08 * Q, Math.min(1.7 * Q, bl.maxMm || 2400));   // a block never weighs more than the truck carries: bigger ones are broken on the bench
      items.push({ mm: x, mat: mats() }); fill += Math.pow(x, 2.5) / Sim.FILLREF;
    }
    this._fillDebt = Math.max(0, fill - target);
    return items;
  }
  static blastSpec(save) {
    const P = Sim.BLAST[save.blastPlan || 'normal'] || Sim.BLAST.normal, el = save.up && save.up.blast;
    const n = P.n || 1.4; return { f: P.f * (el ? 0.92 : 1), n: el ? n + 0.5 : n, kr: P.kr + (el ? 3 : 0), maxMm: Math.pow(Sim.truckBuckets(truckFor(save)) * 4.5 * Math.pow(0.36 * Sim.QUARRY, 2) * Sim.FILLREF * 0.3, 0.4) };   // (maxMm: one block is at most three tenths of a load: with 0.6 two or three giants were the whole load and the jaw ran empty)
  }
  static truckBuckets(lv) { return [24, 60, 96, 144][lv || 0]; }
  static buckets(save) { return Sim.truckBuckets(truckFor(save)); }
  // minutes of haul from the bench and back, as game seconds; a second truck waits ready while the first is away
  static haulTime(save) { const u = save.up || {}; let h = [2.6, 3.0, 3.4, 3.8][truckFor(save)]; if (u.truck2) h *= 0.3; if (save.plant === 'mobile') h *= 0.55; return h; }
  dump(items, steel) {
    this._src = 'blast';
    const MG = Machine.G;
    let y = 40, tot = 0;
    for (const it of items) {
      const R = it.mm / 2 / this.mmpx;
      const fol = this.rng() * Math.PI;
      const poly = Rocks.genBlockPoly(R, it.mat, this.rng, fol);
      const rad = Poly.radius(poly);
      const x = this.rng.range(200, 620 - rad * 0.4);
      const b = this.addRock(poly, clamp(x, 120 + rad * 0.5, 680 - rad * 0.5), y - rad, this.rng() * TAU, it.mat, { fol });
      if (b) { b.vx = this.rng.range(-120, -20) * (1000 / this.mmpx) / 900; b.vy = 200; b.w = this.rng.range(-2, 2); tot += b.rock.mass; if (it.mm > this.tier.feed) this.D.oversizeIn++; }
      y -= rad * 2 + 20;
    }
    if (steel) {
      const poly = Rocks.genSteelPoly(this.rng, this.mmpx);
      const b = this.addRock(poly, this.rng.range(300, 520), y - 60, this.rng() * TAU, MATS.steel, {});
      if (b) this.emit('steelIn');
    }
    // fines that come with blasted rock
    const fm = tot * 0.1, mat = items[0].mat;
    for (let i = 0; i < 16; i++) this.addPart(this.rng.range(220, 600), this.rng.range(-20, 60), this.rng.range(-60, 30), 300, fm / 16, 0.08 * this.tier.gape * Math.pow(this.rng(), 0.7), mat, false);
    this.D.fedT += (tot + fm) * this.TLm / 1000; this.D.dumps++;
    this.emit('dump', { mass: tot }); this._src = null;
    void MG;
  }
  // the back part of the feeder is free: room for the next tipper load
  feederRoom() { let n = 0; for (const b of this.rocks) if (!b.rock.out) n++; if (n > (Sim.ROOM[this.save.tier || 0] || 260)) return false; const F = Machine.G.FEED, xm = F.x0 + (F.x1 - F.x0) * 0.68; for (const b of this.rocks) if (b.x > xm && b.y < F.y0 + 40) return false; return !this.loader.busy; }
  // Overfilled when nobody looks after it (docs/CONE-SHIFT.md 3): how high the rock lies over the mouth, in half squares of the gape. How much is too much goes by the feeder: at 3 and
  // under it a heap does nothing (all is as before), at full speed the pan pushes hard on a small one. Over it for WARN seconds: a warning ('heap'). For PRESS
  // seconds: the rock is packed into the mouth and drags on the jaw, the motor climbs and the relay trips. All five sizes, with AUTO or without
  // k: 0 just over the usual pace, 1 at full. At full the pan pushes hard on a small heap. A step below it (4 of 5) a big heap, left alone for some 25 s, does the same:
  // there it is neglect that counts, and a blow, the bar or the chain starts the time again (tended). The heap is as high at 3 as at 5, so at 3 it must never count (measured 2.1.2027)
  heapK() { const v = Sim.feedMm(this.save); return v < 300 ? -1 : clamp((v - 300) / 120, 0, 1); }
  heapMax() { const k = this.heapK(); return k < 0 ? Infinity : lerp(Sim.HEAP4, Sim.HEAP, k); }
  heapWait() { return lerp(Sim.PRESS4, Sim.PRESS, Math.max(0, this.heapK())); }
  mouthHeap() { const G = Machine.G; let A = 0; for (const b of this.rocks) if (!b.rock.passed && !b.rock.out && b.x < G.FEED.x0 - 20 && b.x > -400 && b.y < G.TOP + 10) A += b.rock.A; return A / (G.GAPE * G.GAPE * 0.5); }
  heapStep(dt) {
    const M = this.m; if (M.state !== 'run' || this.demo) { M.press = 0; this.heapT = 0; return; }
    const h = this.mouthHeap(), k = this.heapK(), W = this.heapWait(), busy = !!this.pry || !!this.lift || this.time - (this.tended ?? -9) < 0.5; this.heapT = k < 0 || k < 1 && busy ? 0 : clamp((this.heapT || 0) + (h > this.heapMax() ? dt : -dt), 0, W + 3);
    if (this.heapT > Sim.WARN && this.time - (this.heapSaid ?? -99) > 20) { this.heapSaid = this.time; this.event('heap', { h }); }
    M.press = (M.press || 0) + clamp((this.heapT > W ? 1.5 : 0) - (M.press || 0), -0.5 * dt, 0.2 * dt);   // (1.1.2027: it took 45 to 60 s from the first heap to the trip, and Ørjan never got there. Full feed shall overload a jaw in 20 to 45 s)
  }
  // the block that lies across the feed opening and holds everything back, if any: in the mouth, resting, nearly as wide as the gape
  bridging() {
    const G = Machine.G; let best = null; const w = this.wedge;
    if (w) { if (w.dead || w.rock.passed || this.onHook(w) || w.x > G.FX + 200 || w.x < G.E0.x - 60) this.wedge = null; else return w; }   // (the slab of wedgeIn rocks with the jaw)
    for (const b of this.rocks) if (!b.rock.steel && !b.rock.passed && b.x > G.E0.x && b.x < G.FX + 60 && b.y > G.TOP - 260 && b.y < G.TOP + 120 && b.rock.rad * 2 > G.GAPE * 0.8 && Math.hypot(b.vx, b.vy) < 120 && (!best || b.rock.De > best.rock.De)) best = b;
    if (best) return best;
    // an arch higher up: nothing in the chamber, and big stones that hold each other over it. The lowest of them is the one to hit
    for (const b of this.rocks) if (!b.rock.steel && !b.rock.passed && !b.load && !this.onHook(b)) {
      if (b.y > G.TOP + 60 && b.x < G.FX && b.rock.rad > 20) return null; if (Math.hypot(b.vx, b.vy) > 60) { if (b.x < G.FX && b.y > G.TOP - 500 && b.rock.rad * 2 > G.GAPE * 0.3) return null; continue; }
      if (b.x > G.E0.x - 60 && b.x < G.FX + 150 && b.y > -400 && b.rock.rad * 2 > G.GAPE * 0.5 && (!best || b.y + b.rock.rad > best.y + best.rock.rad)) best = b;
    }
    return best;
  }
  hopperLoad() { let a = 0; const G = Machine.G; for (const b of this.rocks) if (b.y < G.BOT - 40 && !b.rock.steel && !b.rock.passed && (b.y < G.TOP + 20 || b.x > G.FX - Machine.gapAtY(this, b.y) - this.m.toothPx - 40)) a += b.rock.A; return a / (Machine.G.GAPE * (Machine.G.BOT - Machine.G.TOP) * 0.6); }

  // ---------- operator tools ----------
  // energy E (J) delivered at a surface point: bruise, crack, spall or split
  strike(b, x, y, E, kind) {
    if (b.dead) return 'none';
    this._src = 'hammer'; try { return this._strike(b, x, y, E, kind); } finally { this._src = null; }
  }
  _strike(b, x, y, E, kind) {
    const r = b.rock, lp = b.toLocal(x, y), mat = r.mat;
    // soil: the hammer just smashes a lump apart
    if (mat.soil) { this.D.blows++; const sh = clamp(E / (Rocks.hpJ(mat, r.De) * 0.6), 0.35, 1); this.crumble(b, x, y, sh, 90 + E / 4); this.D.spalls++; return 'split'; }
    // Fracture by repeated blows: each blow drives a crack in from the struck face. The crack front
    // advances by the share of the blow energy that reaches it, against the energy the rock needs to
    // split across that section (∝ Is50 · D²). Blows on the crack, or on its mouth, drive it further.
    // When it has run across the block, the block splits along it. Cracks never close again.
    const eff = kind === 'breaker' ? 0.85 : 0.7;
    let near = null, nd = Infinity;
    const df = clamp(r.dmg / r.hp, 0, 1);
    for (const c of r.cracks) {
      const ca = Math.cos(c.a), sa = Math.sin(c.a), rx = lp.x - c.x, ry = lp.y - c.y;
      // a crack from the crusher runs both ways from its middle, as far as it is drawn (rocks.js)
      const t0 = c.len != null ? 0 : -r.rad * Math.min(2.4, 0.25 + 1.9 * Math.max(df, c.grow || 0)), t1 = c.len != null ? c.len : -t0;
      const t = clamp(rx * ca + ry * sa, t0, t1), d = Math.hypot(rx - ca * t, ry - sa * t);
      if (d < nd) { nd = d; near = c; }
    }
    const onCrack = near && nd < Math.max(10, r.rad * 0.22);
    const bonus = onCrack ? 1.9 : 1;
    r.dmg += E * eff * bonus;
    r.dirty = true;
    // brittleness: marble and granite crack readily, gabbro is tough; schist and gneiss split along the foliation
    const brit = { skifer: 1.25, marmor: 1.2, gneis: 1.0, granitt: 1.1, gabbro: 0.75 }[mat.key] || 1;
    const along = (a) => mat.fol < 1 ? 1 + (1 / mat.fol - 1) * Math.pow(Math.abs(Math.cos(a - (r.tex.fol || 0))), 2) : 1;
    const drive = (c) => {
      const sh = this.chordFrom(r, c.x, c.y, c.a); c.chord = sh;
      const need = Rocks.hpJ(mat, Math.max(30, sh * this.mmpx));       // energy to split across this section
      const da = sh * clamp(E * eff * bonus / need, 0, 1) * 1.15 * brit * along(c.a) * (0.75 + 0.5 * this.rng());
      c.len = Math.min(sh, c.len + da);
      if (!c.br && c.len > sh * 0.4 && this.rng() < 0.4) c.br = 0.3 + this.rng() * 0.5;
      return c.len >= sh * 0.97;
    };
    // a crack from the crusher across the block: a blow on it drives it on through the block, both ways at once
    const driveBoth = (c) => {
      const sh = this.chordFrom(r, c.x, c.y, c.a) + this.chordFrom(r, c.x, c.y, c.a + Math.PI); c.chord = sh;
      if (c.prog == null) c.prog = Math.min(0.9, this.crackSize(r, c) * 0.9);   // what was already cracked counts
      const need = Rocks.hpJ(mat, Math.max(30, sh * this.mmpx));
      // the blow lands on an open crack and wedges it apart: far more of it goes into the crack front than for a fresh crack
      c.prog = Math.min(1, c.prog + clamp(4 * E * eff * bonus / need, 0, 1) * 1.15 * brit * along(c.a) * (0.75 + 0.5 * this.rng()));
      c.grow = Math.max(c.grow || 0, c.prog);   // drawn at least as far as it has run
      return c.prog >= 0.97;
    };
    let through = false, cut = null;
    if (onCrack) { through = near.len != null ? drive(near) : driveBoth(near); cut = near; }
    else if (r.cracks.filter(c => c.len != null).length < 4 && this.rng() < (kind === 'breaker' ? 0.75 : 0.45 + 0.4 * Math.min(1, E / 360))) {
      // a new crack from the struck face, roughly towards the middle (or along the foliation)
      let a = Math.atan2(-lp.y, -lp.x) + (this.rng() - .5) * 0.6;
      if (mat.fol < 1 && this.rng() < 0.6) { const f = r.tex.fol || 0, f2 = Math.abs(Math.cos(a - f)) > Math.abs(Math.cos(a - f - Math.PI)) ? f : f + Math.PI; a = a + (f2 - a) * 0.6; }
      const c = this.addCrack(r, lp.x * 0.94, lp.y * 0.94, a, 0, true);
      through = drive(c); cut = c;
    }
    if (through && cut) {
      cut.done = true;   // it is the new face now, not a crack in either piece
      const cells = Rocks.lineCells(r.poly, [{ x: cut.x, y: cut.y, a: cut.a }]).filter(c => Poly.minWidth(c) > 0.12 * Math.sqrt(Math.abs(Poly.area(c))));
      const kids = cells.length >= 2 ? this.fragment(b, cells, { from: { x, y }, kick: 50 + E / 6, spin: 1.5, fz: { x, y } }) : null;
      if (kids) { this.D.splits++; this.emit('split', { x, y, size: r.De, mat: mat.key }); this.emit('dust', { x, y, amount: 1.2, mat: mat.key }); this.emit('dust', { x, y, amount: 0.8, mat: mat.key }); return 'split'; }
    }
    this.emit('dust', { x, y, amount: 0.15 + E / 2000, mat: mat.key });
    for (let i = 0; i < 2 + E / 150; i++) this.addPart(x, y - 2, (this.rng() - .5) * 500, -150 - this.rng() * 400, 0.0004, this.rng.range(1, 6), mat, false);
    // a block splits along its cracks once it has taken enough
    if (r.dmg >= r.hp) {
      const lines = r.cracks.slice(-3).map(c => ({ x: c.x, y: c.y, a: c.a }));
      if (!lines.length) lines.push({ x: lp.x * 0.85, y: lp.y * 0.85, a: Math.atan2(-lp.y, -lp.x) + (this.rng() - .5) * 0.5 });
      if (r.mat.fol < 1 && this.rng() < 0.6) lines.push({ x: (this.rng() - .5) * r.rad * 0.4, y: (this.rng() - .5) * r.rad * 0.4, a: r.tex.fol + (this.rng() - .5) * 0.15 });
      const cells = Rocks.lineCells(r.poly, lines.slice(0, 2)).filter(c => Poly.minWidth(c) > 0.18 * Math.sqrt(Math.abs(Poly.area(c))));
      const kids = cells.length >= 2 ? this.fragment(b, cells, { from: { x, y }, kick: 60 + E / 6, spin: 1.5, fz: { x, y } }) : null;
      if (kids) { this.D.splits++; this.emit('split', { x, y, size: r.De, mat: mat.key }); this.emit('dust', { x, y, amount: 1.2, mat: mat.key }); return 'split'; }
    }
    // spalls: flakes off edges and corners; corners go easily, flat faces rarely
    let nearV = Infinity; for (const q of r.poly) nearV = Math.min(nearV, Math.hypot(q.x - lp.x, q.y - lp.y));
    const cornerPx = 40 / this.mmpx * 1.11;
    const pSp = (nearV < cornerPx ? 0.85 : 0.32) * (kind === 'breaker' ? 0.5 : 1);
    if (r.A > 900 && this.rng() < pSp) {
      const chipKg = E * 0.0026 / (mat.is50 / 6);
      const Lmm = Math.cbrt(chipKg / mat.rho) * 1000 * 1.7;
      const L = clamp(Lmm / this.mmpx, 8, r.rad * 1.1);
      const pp = Poly.perimParam(r.poly, lp.x, lp.y);
      const cells = Rocks.spallCells(r.poly, pp.s, L, (1 + 3 * this.rng()) * Math.min(1.5, E / 200));
      if (cells) {
        const kids = this.fragment(b, cells, { from: { x, y }, kick: 140 + E / 3, spin: 6, keep: true, fz: { x, y } });
        if (kids) { this.D.spalls++; this.emit('spall', { x, y, mat: mat.key }); return 'spall'; }
      }
    }
    return 'hit';
  }
  // A block that lies on the feeder pan (not yet out over the mouth) can be split there, from the walkway beside it, when the pan stands still
  onPan(b) { const F = Machine.G.FEED; return !!b && !!b.rock && !b.rock.passed && !b.load && b.x - b.rock.rad * 0.5 > Machine.G.FX && b.x < F.x1 && b.y < F.y0 + 20; }
  sledgeCheck(x) {
    const tg = this.topHit(x); if (!tg || !this.onPan(tg.b)) return HandTools.prototype.sledgeCheck.call(this, x);
    return (this.m.feedV || 0) > 0 ? { ok: false, why: 'feeder', tg } : { ok: true, tg };
  }
  // the biggest block on the pan that is too big for the jaw, on its way to the mouth
  get bigOn() { let w = null; for (const b of this.rocks) if (!b.rock.steel && !b.rock.mat.soil && b.rock.rad * 2 > Machine.G.GAPE * 1.05 && this.onPan(b) && b.x < Machine.G.FX + Machine.G.GAPE * 2.2 && (!w || b.x < w.x)) w = b; return w; }
  jawStill() { const st = this.m.state; return st === 'stop' || st === 'trip' || st === 'broken'; }
  // where the tools of hand.js can work on the jaw: over the mouth from the walkway, in the chamber when it stands
  get hand() {
    if (this._hand) return this._hand; const q = this, G = () => Machine.G, m = () => this.m;
    return this._hand = {
      get mouth() { return { x0: G().E0.x, x1: G().FX, y: G().TOP }; }, solid: (b) => b === m().pit || b === m().fix || b === m().hop,
      worker: (x) => ({ x: clamp(x - 300, -460, -200), y: G().PLAT_L - 10 }),   // both feet on the platform (it ends at x = −40)
      get reach() { return Math.max(1350, 760 * q.mmpx); },   // over the whole opening of the big ones too: the game sends him to a block there with the sledge, and it could not be reached from 900 mm up
      get blow() { return { x: 690, y: 150, r: 640, x0: 90, low: G().TOP + (G().BOT - G().TOP) * 0.38 }; }, inside: (x, y) => q.inChamber(x, y), get running() { return m().state === 'run'; },
      get kg() { return [3000, 5000, 9000, 14000][q.up.loader || 0]; }, inMouth: (b) => b.x < G().FX + 30 && b.y > G().TOP - 40, get sling() { return G().TOP + (G().BOT - G().TOP) * 0.28; }, free: (b) => q.unwedge(b), over: (b) => b.x - (b.rock.rad || 30) < G().FX + 40,
      // the underside of a hanging block stays above this line: well clear of the operator platform, the mouth and the feeder pan
      hang(b) {
        const F = G().FEED, xr = b.x + (b.rock.rad || 30); let top = G().PLAT_L;
        if (xr > F.x0) { const xx = Math.min(xr, F.x1); top = Math.min(top, F.y0 + (F.y1 - F.y0) * (xx - F.x0) / (F.x1 - F.x0) - 60); }
        return top - 110;
      },
      aside(b, L) {
        if (b.rock.steel) { q.D.scrap++; q.emit('scrap', { x: L.ax, y: L.ay, hoist: true }); return; }
        const t = b.rock.mass * q.TLm / 1000; if (q.up.grapple && t >= 1) { q.D.armourT = (q.D.armourT || 0) + t; q.emit('setAside', { x: L.ax, y: L.ay, armour: true }); } else { q.D.rejectT += t; q.emit('setAside', { x: L.ax, y: L.ay }); }   // with the sorting grapple a block of a tonne or more is armourstone
      }
    };
  }
  inChamber(x, y) {
    const G = Machine.G;
    if (y < G.TOP + 20 || y > G.BOT + 20) return false;
    const pit = this.m.pit, c = Math.cos(pit.a), s = Math.sin(pit.a);
    const ft = { x: pit.x + this.m.Ft.x * c - this.m.Ft.y * s, y: pit.y + this.m.Ft.x * s + this.m.Ft.y * c };
    const fb = { x: pit.x + this.m.Fb.x * c - this.m.Fb.y * s, y: pit.y + this.m.Fb.x * s + this.m.Fb.y * c };
    const lx = ft.x + (fb.x - ft.x) * (y - ft.y) / (fb.y - ft.y);
    return x > lx - 20 && x < G.FX + 10;
  }
  // a chain only pulls: it never pushes a block down

  // ---------- controls ----------
  stop() { const M = this.m; if (M.state === 'run' || M.state === 'relief') { M.state = 'stop'; this.emit('stop'); return true; } return false; }
  // ---------- the motor remembers (Ørjan 1.1.2027: only careless driving may do this, docs/KNUSER-STANDARD.md) ----------
  // M.warm: 0 cold, 1 too hot. A trip warms it, more so when it was started again on a jaw that had not been cleared. One trip alone is never told. Not cleared: the second within a minute or so is too hot; cleared each time: the third.
  // (A full feeder trips a jaw every 40 to 70 seconds, measured 1.1.2027: with a faster cooling nobody ever got there.) It cools by itself in some minutes of play.
  // At 1 it stops until it has cooled (M.cool). Stopping and starting does nothing, and steel or worn parts are not the driver's fault. The first three shifts are free
  static MOTOR = { trip: 0.5, again: 0.25, high: 0.03, warn: 0.55, out: 1 / 300, left: 0.3, cool: 15 * 60 / TL };
  motorFree() { return this.demo || !(typeof window !== 'undefined' && typeof Stations !== 'undefined' && Stations.beta()) &&   // (the beta phones: from the first shift, so that it can be tried in a new company)
    !((this.save.stats && this.save.stats.days) >= 3); }
  motorTrip() {
    const M = this.m, H = Sim.MOTOR; if (this.motorFree() || this.steelIn()) return;
    if (!M.again && typeof Career !== 'undefined' && Career.wornParts && Career.wornParts(this.save).some(w => w.id !== 'gap')) return;
    if (!(M.press > 0.3) && !M.again) return;   // (a block that wedged itself is bad luck. To start again on it is not)
    M.warm = (M.warm || 0) + H.trip; if (M.warm < 1) return;
    M.warm = 1; M.cool = H.cool; M.tripWhy = 'hot'; this.D.motorHot = (this.D.motorHot || 0) + 1;
  }
  motorStep(dt, sk) {
    const M = this.m, H = Sim.MOTOR; if (!M.warm) return; if (!(M.warm > 0)) { M.warm = M.cool = 0; return; }
    if (M.cool > 0) { M.cool -= dt * sk; M.warm = H.left + (1 - H.left) * Math.max(0, M.cool / H.cool); if (M.cool <= 0) { M.cool = 0; M.warm = H.left; this.event('motorCool'); } }
    else { const ir = M.state === 'run' && !(M.runup > 0) ? (M.amps / (this.tier.kw * 1.72) - 0.3) / 0.7 : 0; M.warm = ir > 1.54 ? Math.min(0.95, M.warm + (ir - 1.54) * H.high * dt) : Math.max(0, M.warm - H.out * dt * sk); }
    if (!this.up.mobile && this.stepN % (M.cool > 0 ? 14 : 40) === 0 && M.warm >= H.warn) this.emit('motorSmoke', { x: 28, y: 858, hot: M.cool > 0 });
  }
  start() {
    const M = this.m; if (M.cool > 0) return false;
    { const un = M.state === 'trip' && !this.steelIn() && this.rocks.some(b => this.inJaw(b)); if (M.state === 'trip' || M.state === 'stop') M.again = un; if (un && M.timer <= 0 && !this.liftBusy() && !this.motorFree()) { M.warm = Math.min(0.95, (M.warm || 0) + Sim.MOTOR.again); } }
    if (this.liftBusy()) return false;   // a block on its way up or down over the mouth: the jaw stays locked out
    if (M.state === 'stop' || (M.state === 'trip' && M.timer <= 0)) { M.state = 'run'; M.heat = Math.min(M.heat, 0.5); M.stallT = 0; M.runup = 1 + 0.75 * M.I * Math.max(0, M.w0 - M.w) / M.T0; this.emit('start'); return true; }
    return false;
  }
  clearChamber() {
    const M = this.m; if (M.state !== 'stop' && !(M.state === 'trip')) return false;
    M.state = 'clearing'; M.emptyT = M.emptyQ = 0; M.emptying = false; M.clearDur = this.up.hydro ? 8 * 60 / TL : 30 * 60 / TL; M.clearOpenAt = this.up.hydro ? 0.3 : 2.4; M.clearCloseAt = this.up.hydro ? 0.6 : 2.6; /* hydraulic ~8 min, shims and tension rod ~30 min */ M.timer = M.clearDur;
    this.D.clears++; this.emit('clearing', { hydro: !!this.up.hydro });
    return true;
  }

  // in the chamber, or so low in the opening that it is held between the jaws or lies across them. Steel is not counted: that must out with the chain
  inJaw(b) { const G = Machine.G, r = b.rock; return !r.passed && !r.steel && !this.onHook(b) && b.x < G.FX + 10 && b.x > G.E0.x - 40 && b.y < G.BOT + 14 && (b.y > G.TOP + 20 || !(this.m.emptyT > 9 && this.m.state === 'clearing') && (b.y + r.rad * 0.8 > G.TOP + 10 && r.rad * 2 > G.GAPE * 0.45 || b.x < G.FX - 20 && b === this.across())); }   // (after nine seconds of clearing only what is down in it: the heap on the feeder must not run through as well)
  across() { if (this._acN !== this.stepN) { this._acN = this.stepN; this._ac = this.bridging(); } return this._ac && !this._ac.dead ? this._ac : null; }
  // steel in the jaw. chain: only where the chain gets round it; further down it is Clear that lets it out (with the jaw drawn back it falls through)
  steelIn(chain) { const G = Machine.G; return this.rocks.some(b => b.rock.steel && !b.rock.passed && !this.onHook(b) && b.x < G.FX + 10 && b.y > G.TOP - 40 && b.y < G.BOT + 14 && (!chain || b.y - b.rock.rad <= this.hand.sling)); }
  // Clear with the jaw drawn right back: what still hangs (a block wider than the opening, an arch of stones) is broken up by the crew, the lowest first,
  // blow by blow, and runs out like the rest. It was left there, and the jaw jammed on it again as soon as it was started
  clearHelp(dt) {
    const M = this.m, C = M.help || (M.help = new Map()); if (M.emptyT <= dt * 1.5) { C.clear(); M.helpT = 0.7; } if ((M.helpT -= dt) > 0) return; M.helpT = 0.16;
    const L = []; for (const b of this.rocks) if (this.inJaw(b)) { const q = C.get(b), still = q && Math.hypot(b.x - q.x, b.y - q.y) < 6; C.set(b, { x: b.x, y: b.y, n: still ? q.n + 1 : 0 }); if (still && q.n >= 1) L.push(b); }
    const D = this.D, was = [D.blows, D.splits, D.spalls];   // (the crew's blows are not the player's)
    for (const w of L.sort((a, b) => b.y + b.rock.rad - a.y - a.rock.rad).slice(0, 4)) {
      const h = this.world.rayCast(w.x, w.y - w.rock.rad - 20, w.x, w.y + w.rock.rad, (s) => s.body === w), x = w.x, y = h ? h.y : w.y;
      this.unwedge(w); w.wake(); this.emit('breaker', { x, y, hit: true }); this.strike(w, x, y, Math.max(500, w.rock.hp * 1.1), 'breaker');
    }
    [D.blows, D.splits, D.spalls] = was;
  }

  // A stone that a heaped hopper has pushed over the edge falls to the ground beside the machine and lies there until it goes up again with the next truck
  // (callLoader). It used to turn up in the mouth, out of nowhere.
  outside(b) {
    const r = b.rock, y = Sim.GROUND - r.rad * 0.6;
    if (!r.out) { r.out = true; b.mask = 0; b.cat = 0; b.canSleep = false; }
    if (r.down || b.y >= y) { r.down = true; b.y = y; b.vx = b.vy = b.w = 0; b.wake(); }
  }
  // ---------- main step ----------
  // The weight of a full hopper could squeeze a stone right through the guard plate, or a piece into the swing jaw: once its
  // centre was past the middle of the plate the contact pushed it out at the back. A stone that came from the front stays there.
  // Over the top of the guard, and over the stump of a broken one, stones still go.
  keepInFront() {
    const M = this.m, pit = M.pit, G = Machine.G, c = Math.cos(pit.a), s = Math.sin(pit.a);
    const nx = M.fn.x * c - M.fn.y * s, ny = M.fn.x * s + M.fn.y * c;                  // the plate's normal, into the chamber
    const px = pit.x + M.Ft.x * c - M.Ft.y * s, py = pit.y + M.Ft.x * s + M.Ft.y * c;  // the top of the plate
    for (const b of this.rocks) {
      if (b.dead || b.rock.passed) continue;
      const r = b.rock.rad;
      if (b.x < 40 && b.y < 312) {
        if (b.x > -18) b._over = false;
        else if (!M.guard || b.y < -150) b._over = true;     // on or over the rim (or no guard): free to go
        else if (!b._over) { b.x = -18 + 0.3 * r; if (b.vx < 0) b.vx = 0; }
      }
      if (b._over || b.y < py || b.y > G.BOT) continue;
      const d = (b.x - px) * nx + (b.y - py) * ny, min = 0.3 * r;
      if (d >= min || d < -90) continue;
      const k = min - d; b.x += nx * k; b.y += ny * k;
      const v = pit.velAt(b.x, b.y), vn = (b.vx - v.x) * nx + (b.vy - v.y) * ny;
      if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
    }
  }
  step(dt) {
    this.time += dt; this.stepN++; if (this.stepN % 12 === 0) this.pileGrow(dt * 12);
    const M = this.m, G = Machine.G;
    // repair and cool-down time can be spooled (skip > 1) without speeding up the physics
    const sk = this.skip || 1;
    if (M.state === 'trip' && M.timer > 0) M.timer -= dt * sk;
    this.motorStep(dt, sk);
    if (M.state === 'broken') { M.timer -= dt * sk; if (M.timer <= 0) { M.toggleBroken = false; M.state = 'stop'; M.phiFrom = M.phiFree; M.returnT = 1.6; for (const b of this.rocks.slice()) if (b.rock.steel && b.y > G.TOP - 40 && b.y < G.BELT_Y) { this.removeRock(b); this.D.scrap++; } this.emit('repaired'); } }
    Machine.drive(this, dt);
    this.handStep(dt);   // tools that pull on bodies (hand.js)
    if (this.stepN % 30 === 0) this.heapStep(30 * dt);
    // feeder: vibration walks the stones down the pan; speed set by the operator (0 = off)
    { const F = G.FEED, on = (M.state === 'run' || M.state === 'relief') && !(M.runup > 0 && M.w < 0.7 * M.w0);   // interlocked with the crusher, and after a start it waits until the flywheel is up (a heap that ran into a jaw at walking pace stalled it at once)
      const v = (on && !this.metalStop(dt) ? Sim.feedMm(this.save) : 0) / this.mmpx, dx = F.x0 - F.x1, dy = F.y0 - F.y1, l = Math.hypot(dx, dy);
      // stones that fell asleep on a stopped pan are not woken by the pan starting again (a sleeping pair has no
      // contact to see it), so starting the feeder wakes every stone that sleeps on the feeder side of the mouth
      if (v && !M.feedV) for (const b of this.rocks) if (!b.awake && b.x > F.x0 - 60 && b.y < G.TOP + 40) { b.awake = true; b.sleepT = 0; }
      M.feedDeck.surfaceVel.x = v * dx / l; M.feedDeck.surfaceVel.y = v * dy / l; M.feedV = v; }
    // stones in the crushing chamber never doze off: the jaw keeps them moving
    { const top = G.TOP - 80, bot = G.BOT + 30, mu0 = this.weather.wet ? 0.62 : 0.72, muC = M.emptying ? 0.2 : Sim.CHAMBER_MU ?? mu0;   // (emptied by Clear: helped down with the bar)
      // (but when the crusher stands still they may, and a heap that only creeps comes to rest: it was worked out anew in every picture)
      if (this.pry || this.lift) this.toolT = 2; else if (this.toolT > 0) this.toolT -= dt;   // (and not while a tool pulls on a stone)
      const rest = !(this.toolT > 0) && M.state !== 'run' && M.state !== 'relief' && M.state !== 'clearing' && Math.abs(M.w) < 0.05; this.world.sleepLin = (rest ? 0.05 : 0.012) * 1000 / this.mmpx; this.world.sleepAng = rest ? 0.4 : 0.12; const slow = Math.pow(0.5 * 1000 / this.mmpx, 2); let calm = rest, some = false;
      // held at rest is only a stone that has been seen to lie: moved less than 15 mm in half a second. One that has lost what it lay on falls as it should
      if (!rest) this.stillT = this.calmT = 0; else if ((this.stillT = (this.stillT || 0) + dt) >= 0.5 || this.stillT === dt) { const all = this.stillT === dt, e = 15 / this.mmpx; this.stillT = Math.max(dt / 2, this.stillT % 0.5); for (const b of this.rocks) { const r = b.rock, dx = b.x - r.rx, dy = b.y - r.ry; r.still = !all && dx * dx + dy * dy < e * e; r.rx = b.x; r.ry = b.y; } }
      for (const b of this.rocks) { const inCh = b.y > top && b.y < bot && b.x < G.FX + 30 && !b.rock.passed; b.canSleep = !inCh || (rest && b.rock.still); if (inCh && !rest && !b.awake) b.wake(); if (rest && b.awake) { some = true; if (b.rock.still && b.vx * b.vx + b.vy * b.vy < slow) { b.vx *= 0.7; b.vy *= 0.7; b.w *= 0.6; } else if (b.vx * b.vx + b.vy * b.vy >= slow) calm = false; }
        // every stroke of the jaw shakes the packed chamber: the stones slip past each other instead of arching
        if (!b.rock.steel) { const mu = inCh && b.y > G.TOP ? muC : mu0; for (const sh of b.shapes) sh.friction = mu; } }
      // a big heap is never quite still, all of it at once: when nothing in it has moved faster than a creep for three seconds, it lies
      if ((this.calmT = calm && some ? (this.calmT || 0) + dt : 0) > 3) { this.calmT = 0; for (const b of this.rocks) if (b.awake && b.rock.still) { b.awake = false; b.vx = b.vy = b.w = 0; } } }
    this.world.step(dt);
    this.keepInFront();
    Machine.crushStep(this, dt);
    // soil lumps shaken on the feeder pan, or pressed against stones, fall apart bit by bit
    if (this.stepN % 30 === 0) {
      const deck = M.feedDeck, on = (M.feedV || 0) > 0;
      for (const b of this.rocks.slice()) {
        const r = b.rock; if (!r.mat.soil || b.dead || this.time - r.born < 0.5) continue;
        let shake = 0, press = 0;
        for (const arb of b.touch) { const o = arb.A.body === b ? arb.B : arb.A; if (o === deck && on) shake = 1; else if (o.body.rock && !o.body.rock.mat.soil) press += 1; }
        const rate = 0.25 * shake + 0.12 * Math.min(3, press);   // per second
        if (rate > 0 && this.rng() < rate * 0.25 * (r.rad > 12 ? 1 : 0.6)) this.crumble(b, b.x, b.y - r.rad * 0.3, 0.45, 12);
      }
    }
    // impacts → sound/visual events
    const ev = this.world.events;
    for (const e of ev) {
      if (e.speed < 120) continue;
      const a = e.A.body, b = e.B.body;
      if (a.load || b.load) continue;   // (still in the bed of the truck: heard as the load that slides)
      const steel = (a.rock && a.rock.steel) || (b.rock && b.rock.steel) || (!a.rock && a.tag !== 'chute') || (!b.rock && b.tag !== 'chute');
      const belt = e.A.tag === 'belt' || e.B.tag === 'belt';
      const m = Math.min(a.rock ? a.rock.mass : 1e9, b.rock ? b.rock.mass : 1e9);
      this.emit('impact', { x: e.x, y: e.y, v: e.speed * this.mmpx / 1000, m, steel, belt, mat: (a.rock || b.rock || {}).mat?.key });
      // a soil lump that lands hard, or is hit by a falling stone, breaks up
      for (const bb of [a, b]) if (bb.rock && bb.rock.mat.soil && !bb.dead && !bb.rock.born2) {
        const v = e.speed * this.mmpx / 1000, other = bb === a ? b : a, stone = other.rock && !other.rock.mat.soil;
        const mo = stone ? Math.min(other.rock.mass, 400) + bb.rock.mass : bb.rock.mass;
        // loose moist soil: a knock from a stone or a drop of about a metre is enough to break a lump
        const E = 0.5 * mo * v * v, need = stone ? Math.max(Rocks.hpJ(bb.rock.mat, bb.rock.De) * 0.25, bb.rock.mass * 9.81 * 0.35) : Math.max(Rocks.hpJ(bb.rock.mat, bb.rock.De) * 0.6, bb.rock.mass * 9.81 * 1.0);
        if (E > need && this.time - bb.rock.born > 0.12) { bb.rock.born2 = 1; this.crumble(bb, e.x, e.y, clamp(E / need * 0.35, 0.3, 1), 30); }
      }
      // stones striking the guard plate dent it: impact energy in J against a plate good for ~25 kJ of blows
      if ((e.A.tag === 'guard' || e.B.tag === 'guard') && this.m.guard && m < 1e8) {
        const v = e.speed * this.mmpx / 1000, E = 0.5 * m * v * v;
        if (E > 40) {
          this.save.guard = Math.max(0, (this.save.guard ?? 1) - E / 25000 * (this.tier.gape / 400));
          this.D.guardHits = (this.D.guardHits || 0) + 1;
          this.emit('guardHit', { x: e.x, y: e.y, E });
          if (this.save.guard <= 0) { this.world.removeShape(this.m.guard); this.m.guard = null; this.event('guardBroken'); }
        }
      }
    }
    ev.length = 0;
    // rocks: passing, delivery, scrap, magnet
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const b = this.rocks[i], r = b.rock;
      if (r.out) { this.outside(b); continue; }
      if (r.nipped > 0) r.nipped -= dt; else if (r.crushT > 0) r.crushT = Math.max(0, r.crushT - dt * 0.5);
      if (r.archT > 0) r.archT = Math.max(0, r.archT - dt * 0.25);
      // a stone that got under the feeder pan (squeezed out past the back plate by a heaped load) or into the
      // frame never went through the jaw: it lies on the ground until the next truck; only stones under the jaw pass
      const F = G.FEED;
      if (!r.passed && b.x > G.BELT_X1 + 40 && b.y > F.y0 + (F.y1 - F.y0) * clamp((b.x - F.x0) / (F.x1 - F.x0), 0, 1) + 150) { this.outside(b); continue; }
      // passed: below the jaw, or resting on the belt under the jaw lip (it must be free to ride out)
      if (!r.passed && b.x < G.BELT_X1 + 40 && (b.y > G.BOT + 14 || (b.y > G.BOT - 40 && b.y + r.rad * 0.75 > G.BELT_Y - 6))) {
        r.passed = true; b.cat = 2;
        if (!r.steel && r.A < Sim.GRAIN) { this.removeRock(b); this._src = 'smallRock'; this.toParticles(b.x, b.y, b.vx, b.vy, r.mass, Sim.sieveSize(r.minW, r.De, r.th * this.mmpx), r.mat, true, r.rad); this._src = null; continue; }
      }
      // stone spilt onto the operator platform is shovelled back off it
      if (!r.passed && !r.over && r.mass > 4 && b.x < -30 && b.y > 120 && b.y < 900) {
        // over the rim: it falls down past the eccentric shaft and flywheel and lands on the belt below
        r.over = true;
        const hit = Math.min(1, r.mass / 60);
        this.save.bearing = Math.max(0, (this.save.bearing ?? 1) - 0.04 * hit);
        this.D.beltDmgKr = (this.D.beltDmgKr || 0) + Math.round(1500 + 9000 * hit * (this.tier.gape / 400));
        this.D.overspill = (this.D.overspill || 0) + 1;
        this.event('overspill', { mass: r.mass, x: b.x, y: b.y });
      }
      if (r.steel) {
        if (b.x < -60 && b.y < Machine.G.PLAT_L) { this.removeRock(b); this.D.scrap++; this.emit('scrap', { x: b.x, y: b.y }); continue; }
        if (this.up.magnet && r.passed && b.x < G.BELT_X0 + 150 && b.y > G.BELT_Y - (b.x < G.BELT_X0 + 10 ? 200 : 120)) {   // (to the very end of the belt: steel that fell on its last bit went out to the customer, 2 of 62)
          this.removeRock(b); this.D.scrap++; this.emit('magnet', { x: b.x, y: b.y }); continue; }
        if (r.passed && b.y < G.BELT_Y - 160 && b.x > G.FX + 40) { this.removeRock(b); this.D.scrap++; this.emit('scrap', { x: b.x, y: b.y }); continue; }
      }
      if (r.passed && b.x < G.BELT_X0 + 10 && b.y > G.BELT_Y - 200) {
        // onto the stacker belt: the stone rides on as one chunk, same size, same colour
        this.removeRock(b);
        const sz = Sim.sieveSize(r.minW, r.De, r.th * this.mmpx);
        const c = r.mat.grav ? r.mat.grav[1] : '#999';
        if (!r.mat.steel) this.deliver(r.mass, sz, r.mat, 'rock', false);
        this.parts.push(this.rider(b, { src: 'rock', kg: r.mass, size: sz, c }));
        continue;
      }
      // a stone left lying on the ramp behind the pan goes up again with the next truck (it counted as a full pan: no truck came again and the crusher ran empty)
      if (!r.passed && b.x > Machine.G.FEED.x1 - 20 && !this.loader.busy && b.vx * b.vx + b.vy * b.vy < 900 && !(this.lift && this.lift.b === b)) { this.outside(b); continue; }
      if (!r.passed && b.x > Machine.G.FEED.x1 + 20 && b.y > Machine.G.FEED.y1 + 120) { this.outside(b); continue; }
      if (!r.passed && b.y <= 1360 && (b.x < -100 || b.x > Machine.G.FEED.x1 + 400)) { this.outside(b); continue; }
      if (b.y > 1360 || b.x < -100 || b.x > Machine.G.FEED.x1 + 400) {
        this.removeRock(b);
        if (r.steel && this.up.magnet) this.D.scrap++; else if (r.passed || b.y > 1360) this.deliver(r.mass, Sim.sieveSize(r.minW, r.De, r.th * this.mmpx), r.mat);
      }
    }
    // fines move at 60 Hz
    if (dt > 1 / 90) this.partStep(dt); else if (this.stepN % 2 === 0) this.partStep(dt * 2);
    // keep tooth geometry in step with wear
    if (this.stepN % 20 === 0) { Machine.updateTeeth(this); M.dull = Machine.dullness(this); }
    // loader
    this.updateLoader(dt);
    const D = this.D;
    D.kWh = M.energyJ / 3.6e6 * this.TLm;
    D.maxAmps = Math.max(D.maxAmps, M.amps);
    if (M.block > 0.5) D.jamT += dt;
    // time the jaw ran with nothing to crush (for the advice after the shift)
    if (this.stepN % 20 === 0 && M.state === 'run') { D.runT = (D.runT || 0) + dt * 20; if (!this.loader.busy && !this.rocks.some(b => !b.rock.passed && !b.rock.steel)) D.idleT = (D.idleT || 0) + dt * 20; }
    if (M.beltSlip > 0) D.slipT = (D.slipT || 0) + dt;
    if (this.stepN % 60 === 0 && (M.state === 'run' || M.state === 'relief') && !this.demo) this.rateNote();
  }
  // ---------- the jaw as a rate: while the player runs another machine (stations.js, game.js) ----------
  // No physics then: every stone stays where it lies, and what the jaw makes goes on at the average of its last 20 s of running.
  // What goes in is what comes out, so the hopper is as full when he comes back and tonnes, costs and wear add up.
  rateSum() { const D = this.D; return { v: [D.tonnes, D.kg, D.fillT || 0, this.pileT || 0, this.fillPileT || 0, this.m.energyJ, D.armourFaceT || 0, D.crushes, D.grinds || 0, D.slipT || 0], h: Array.from(D.hist), m: Object.assign({}, D.byMat), wM: this.save.wearM.slice(), wF: this.save.wearF.slice() }; }
  rateNote() { const R = this._rate || (this._rate = []); R.push(this.rateSum()); if (R.length > 41) R.shift(); }   // two a second
  // base: an ordinary shift, for the seconds the jaw has not run yet today: { tps, hist: [shares], byMat: {shares} } or null
  rateBegin(base) {
    const M = this.m, R = this._rate || [], on = M.state === 'run' || M.state === 'relief', r = this.rate = { on, acc: 0, tps: 0, from: this.rateSum() };
    if (!on) return r;
    const n = Math.max(0, R.length - 1), T = n / 2, miss = base && base.tps > 0 ? (20 - T) / 20 : 0, per = miss ? 1 / 20 : T ? 1 / T : 0, a = R[0], b = R[R.length - 1];   // per second
    const d = (f, g) => n ? (f - g) * per : 0; r.v = n ? b.v.map((x, i) => d(x, a.v[i])) : new Array(10).fill(0); r.h = n ? b.h.map((x, i) => d(x, a.h[i])) : new Array(12).fill(0); r.m = {};
    if (n) for (const k in b.m) r.m[k] = d(b.m[k], a.m[k] || 0);
    r.wM = n ? b.wM.map((x, i) => Math.max(0, d(x, a.wM[i]))) : null; r.wF = n ? b.wF.map((x, i) => Math.max(0, d(x, a.wF[i]))) : null;
    // no better than the day has been: a short good spell cannot be stretched over a whole shift
    const best = Math.max(base ? base.tps : 0, R.length ? D_(this) : 0) * 1.1, k = r.v[0] > best && best > 0 ? best / r.v[0] : 1;
    if (k < 1) { r.v = r.v.map(x => x * k); r.h = r.h.map(x => x * k); for (const q in r.m) r.m[q] *= k; if (r.wM) { r.wM = r.wM.map(x => x * k); r.wF = r.wF.map(x => x * k); } }
    if (miss) {
      const t = base.tps * miss; r.v[0] += t; r.v[1] += t * 1000 / this.TLm; r.v[3] += t; r.v[5] += t * 0.25 * 3.6e6 / this.TLm; r.v[7] += t * 0.5;
      base.hist.forEach((x, i) => { r.h[i] += t * x; }); for (const q in base.byMat) r.m[q] = (r.m[q] || 0) + t * base.byMat[q];
    }
    r.tps = r.v[0]; return r;
    function D_(s) { return s.D.tonnes / Math.max(5, s.D.runT || 0); }
  }
  // a block has wedged while he is away (on), or the crew has got it out: nothing comes out meanwhile
  rateHold(on) { if (this.rate) this.rate.hold = !!on; }
  unwedge(b) { if (!b || b !== this.wedge || b.dead) return; this.wedge = null; if (b.type === Phys.KINEMATIC) { b.type = Phys.DYNAMIC; b.setMass(b.rock.mass, b.rock.mass * Poly.inertia(b.rock.poly)); b.wake(); } }
  // lay the slab down on what carries it: the rim over the swing jaw at one end, the edge of the feeder at the other, turned so that it touches both (it was
  // left where it was made, a hand's breadth over the steel, and looked as if it floated)
  layAcross(b) {
    const M = this.m, W = this.world, on = (s) => s.body === M.hop || s.body === M.feeder || s.body === M.fix || s.body === M.pit, P = b.rock.poly;
    const gap = (a) => {   // the free fall left under each half
      const c = Math.cos(a), n = Math.sin(a), V = P.map(q => ({ x: b.x + q.x * c - q.y * n, y: b.y + q.x * n + q.y * c })), G2 = [Infinity, Infinity]; let x0 = Infinity, x1 = -Infinity; for (const q of V) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); }
      for (let x = x0 + 1; x < x1; x += 4) {
        let low = -Infinity; for (let i = 0; i < V.length; i++) { const p = V[i], q = V[(i + 1) % V.length]; if ((p.x <= x) !== (q.x <= x)) low = Math.max(low, p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x)); }
        const h = W.rayCast(x, -100, x, 900, on), k = x < b.x ? 0 : 1; if (h) G2[k] = Math.min(G2[k], h.y - low);
      }
      return G2;
    };
    let lo = -0.5, hi = 0.5; for (let i = 0; i < 14; i++) { const a = (lo + hi) / 2, [l, r] = gap(a); if (l > r) hi = a; else lo = a; }
    const a = (lo + hi) / 2, d = Math.min(...gap(a)); if (!isFinite(d)) return; b.a = a; b.y += d; b.dirty = true;
  }
  // he comes to it: a real block lies across the mouth, on both jaws, and what lay there before has gone through. Broken with the ordinary tools
  wedgeIn() {
    const G = Machine.G, mats = Object.keys(this.D.byMat).filter(k => MATS[k] && !MATS[k].soil && !MATS[k].steel), mat = MATS[mats.sort((a, b) => this.D.byMat[b] - this.D.byMat[a])[0]] || MATS.gneis;
    // a slab, wider than the mouth and a good deal thinner
    const w = G.GAPE * 0.64, h = G.GAPE * 0.38, q = () => 0.86 + this.rng() * 0.18, P = [[-1, 0.25], [-0.8, -0.8], [-0.1, -1.05], [0.62, -0.9], [1, -0.15], [0.86, 0.75], [0.1, 1], [-0.7, 0.85]].map(([a, c]) => ({ x: a * w * q(), y: c * h * q(), f: false }));
    const x = G.FX - G.GAPE * 0.5, y = G.TOP - h * 1.5; this._src = 'blast'; const b = this.addRock(P, x, y, 0.05, mat, { fol: 0 }); this._src = null; if (!b) return null; b.vx = b.vy = b.w = 0;
    this.layAcross(b);
    // its weight comes from the stones that lay there and on the feeder: the plant holds as much stone as before
    let kg = b.rock.mass; const near = (o) => o.x > G.E0.x - 40 && o.x - o.rock.rad * 0.6 < x + w * 1.05 && o.y > y - h * 4;
    const L = this.rocks.filter(o => o !== b && !o.rock.passed && !this.onHook(o)).sort((a, c) => near(c) - near(a) || a.x - c.x);
    for (const o of L) { if (!near(o) && kg <= 0) break; if (o.rock.steel) { if (near(o)) { this.removeRock(o); this.D.scrap++; } continue; } this.removeRock(o); kg -= o.rock.mass; }
    if (kg < 0) this.deliver(-kg, (this.save.css || 80) * 0.7, mat); else this.D.fedT += kg * this.TLm / 1000;
    this.wedge = b;
    b.type = Phys.KINEMATIC; b.invM = b.invI = 0;   // it sits fast on the edges of the mouth until it is broken, levered loose or lifted
    this.emit('impact', { x: b.x, y: b.y, v: 3, m: 200, mat: mat.key }); return b;
  }
  rateStep(dt) {
    const r = this.rate, M = this.m, D = this.D; if (M.cool > 0) M.cool = Math.max(1e-3, M.cool - dt); else if (M.warm > 0) M.warm = Math.max(0, M.warm - Sim.MOTOR.out * dt); if (!r || r.hold) return;
    if ((M.state === 'broken' || M.state === 'trip') && M.timer > 0) { M.timer = Math.max(1e-3, M.timer - dt); return; }   // the repair goes on; it is finished with the first step when he is back
    if (!r.on) return;
    const v = r.v; D.tonnes += v[0] * dt; D.kg += v[1] * dt; if (v[2]) D.fillT = (D.fillT || 0) + v[2] * dt; this.pileT = (this.pileT || 0) + v[3] * dt; if (v[4]) this.fillPileT = (this.fillPileT || 0) + v[4] * dt;
    M.energyJ += v[5] * dt; D.kWh = M.energyJ / 3.6e6 * this.TLm; if (v[6]) { D.armourFaceT = (D.armourFaceT || 0) + v[6] * dt; D.armourT = (D.armourT || 0) + v[6] * dt; }
    r.acc += v[7] * dt; { const c = Math.floor(r.acc); r.acc -= c; D.crushes += c; } if (v[9]) D.slipT = (D.slipT || 0) + v[9] * dt;
    D.fedT += (v[0] + v[2]) * dt; D.runT = (D.runT || 0) + dt;
    for (let i = 0; i < r.h.length; i++) D.hist[i] += r.h[i] * dt; for (const k in r.m) D.byMat[k] = (D.byMat[k] || 0) + r.m[k] * dt;
    const wM = this.save.wearM, wF = this.save.wearF; if (r.wM && wM.length === r.wM.length) for (let i = 0; i < wM.length; i++) { wM[i] += r.wM[i] * dt; wF[i] += r.wF[i] * dt; }
  }
  // back at the jaw. The notes of before still count (a jaw that stood blocked does not get a fresh start by a visit to another machine):
  // they are moved up by what the rate has added
  rateEnd() {
    const r = this.rate; if (!r) return; this.rate = null; if (!this._rate) return;
    const a = r.from, b = this.rateSum(), up = (L, f) => L.forEach((x, i) => { L[i] += b[f][i] - a[f][i]; });
    for (const n of this._rate) { for (const f of ['v', 'h', 'wM', 'wF']) up(n[f], f); for (const k in b.m) n.m[k] = (n.m[k] || 0) + b.m[k] - (a.m[k] || 0); }
  }
  // early start: the driver has already tipped a load; the stones lie on the feeder pan at 07:00
  preload(items) {
    const F = Machine.G.FEED, mm = this.mmpx;
    const dx = F.x1 - F.x0, dy = F.y1 - F.y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux;
    // More than the pan holds: a fair share of the load, whatever the size. It took the biggest stones first and left the rest out, so that a fine blast started the
    // day with the coarsest of it (a player, 2.1.2027). it.de: a stone that lay here yesterday, its size as it was
    const all = items.map(it => ({ mm: it.de ? it.de / 0.87 : it.mm, de: it.de, mat: it.mat })), A0 = L * 0.3, A1 = L * 0.97;
    for (let i = all.length - 1; i > 0; i--) { const j = (this.rng() * (i + 1)) | 0, t = all[i]; all[i] = all[j]; all[j] = t; }
    // rows from the back of the pan, the biggest at the bottom, each row on top of the biggest stone in the one under it
    const lay = (list) => { let at = A1, up = 0, top = 0, row = 0; const out = [];
      for (const it of list.slice().sort((p, q) => q.mm - p.mm)) { const r = it.mm / 2 / mm * 1.08; if (at - r < A0) { at = A1 - L * Math.min(0.3, ++row * 0.05); up += top * 1.8; top = 0; }   // (a heap leans in from the back, so that nothing rolls off it)
        at -= r; top = Math.max(top, r); out.push({ it, s: at, h: up + r + 6 }); at -= r * 0.9; }
      return { out, high: up + top * 2 }; };
    // as full as before: the room that three rows of the biggest stones in the load take, no more stones at once than the hopper can take
    let room = 0; { let at = A1, row = 0; for (const it of all.slice().sort((p, q) => q.mm - p.mm)) { const r = it.mm / 2 / mm; if (at - r < A0) { at = A1; if (++row > 2) break; } at -= r * 1.9; room += it.mm ** 2.5; } }
    let n = 0, used = 0; const cap = Sim.MAXN[this.save.tier || 0] || 300;
    while (n < all.length && n < cap && used < room) { const a = all[n].mm ** 2.5; if (used + a > room && this.rng() > (room - used) / a) break; used += a; n++; }   // (the last one by chance, or the big ones would be left out)
    let est = 0; this._src = 'blast';
    for (const o of lay(all.slice(0, n)).out) {
      const it = o.it, fol = this.rng() * Math.PI; let poly = Rocks.genBlockPoly(it.mm / 2 / mm, it.mat, this.rng, fol);
      if (it.de) { const k = it.de / Rocks.props(poly, it.mat, mm).De; poly = poly.map(q => Object.assign({}, q, { x: q.x * k, y: q.y * k })); }
      const b = this.addRock(poly, F.x0 + ux * o.s + nx * o.h, F.y0 + uy * o.s + ny * o.h, this.rng() * TAU, it.mat, { fol, tex: Rocks.genTex(it.mat, Poly.radius(poly), this.rng, fol) });
      if (b) { b.vx = b.vy = 0; est += b.rock.mass; this.D.fedT += b.rock.mass * this.TLm / 1000; }
    }
    this._src = null;
    // and the soil and grit that came with it, on the pan
    const fm = est * 0.08;
    for (let i = 0; i < 16; i++) { const t = this.rng.range(0.35, 0.95); this.addPart(F.x0 + dx * t, F.y0 + dy * t - 20, 0, 0, fm / 16, this.rng.range(2, 40), all[0] ? all[0].mat : MATS.gneis, false); }
    this.D.fedT += fm * this.TLm / 1000;
  }
  // ---------- feeding: a tipper backs up the ramp and tips onto the back of the vibrating feeder ----------
  // (as in small plants: tractor with tipping trailer, later dump trucks). Shared with the renderer.
  trGeom() {
    const lv = this.up.loader || 0, mm = this.mmpx, F = Machine.G.FEED, P = (v) => v / mm;
    const spec = [
      { L: 4200, H: 900, axle: 900, wheel: 560, drop: 700, tilt: 1, kind: 'tractor' },
      { L: 5200, H: 1250, axle: 1150, wheel: 760, drop: 1000, tilt: 1.05, kind: 'dumper' },
      { L: 6400, H: 1600, axle: 1400, wheel: 900, drop: 1400, tilt: 1.05, kind: 'dumper' },
      { L: 7600, H: 1950, axle: 1700, wheel: 1120, drop: 1500, tilt: 1.05, kind: 'dumper' }][lv];   // rigid hauler 60 t (econ 6)
    const hinge = { x: F.x1 - P(250), y: F.y1 - P(spec.drop) };          // tail of the bed over the back of the feeder, so high that the load has room under it
    const rampY = hinge.y + P(spec.axle + spec.wheel * 0.2);       // top of the earth ramp the tipper stands on
    return { spec, rampY, hinge, Lb: P(spec.L), Hb: P(spec.H), T1: 1.5, T2: 3.5, T3: 4.4, T4: 5.6 };   // (at T2, the bed fully up, its clock stands until the bed is empty)
  }
  trPose(t) {
    const g = this.trGeom(), mm = this.mmpx;
    let off = 0, tilt = 0;
    if (t < g.T1) { const k = 1 - smooth(clamp(t / g.T1, 0, 1)); off = k * 9000 / mm; }
    else if (t < g.T2) tilt = g.spec.tilt * smooth((t - g.T1) / (g.T2 - g.T1));
    else if (t < g.T3) tilt = g.spec.tilt * (1 - smooth((t - g.T2) / (g.T3 - g.T2)));
    else { const k = smooth(clamp((t - g.T3) / (g.T4 - g.T3), 0, 1)); off = k * 9000 / mm; }
    return { H: { x: g.hinge.x + off, y: g.hinge.y }, tilt, off, g };
  }
  // The load is real stones all the way. While the truck backs up they lie and settle in a small world of their own (L.w, as if the truck already stood
  // at the feeder; the drawing adds how far off it is). When the bed starts to rise they and the bed go over into the world of the plant with their contacts.
  // The bed is a driven body (floor and front wall) that turns about the hinge at the tail. A stone belongs to the plant when its middle passes the edge.
  updateLoader(dt) {
    const L = this.loader;
    if (L.cd > 0) L.cd -= dt;
    if (!L.busy) return;
    const g = this.trGeom(), done = L.gone >= L.items.length && !(L.fq && L.fq.nR + L.fq.nS > 0);
    if (L.t + dt < g.T2 || done || L.t > g.T2) L.t += dt; else { L.t = g.T2; L.hold += dt; }   // (the bed stands at full tilt until the last stone is over the edge)
    if (L.t < g.T1) { this.settleLoad(dt, g); return; }
    if (L.w) this.loadOver();
    const p1 = this.trPose(L.t);
    if (L.bed) this.tipLoad(dt, p1);
    if (L.fell.length) this.clearTail(g, p1);
    if (!L.dumped && p1.tilt > 0.3) { L.dumped = true; this.D.dumps++; this.emit('dump', { mass: L.estMass }); }
    if (L.t > g.T3 && L.bed) this.dropBed();
    if (L.t > L.trT4) { L.busy = false; L.cd = Math.max(0.2, (this.haul ?? 0.4) - Math.max(0, L.hold - 0.4)); L.cd0 = L.cd; }   // (a tip that took longer than six seconds comes off the wait for the next one: as many loads an hour as before)
  }
  // the stones in the bed, in its own frame (the hinge at the tail, x towards the cab, y down)
  inBed(b, g, tilt, o) { const c = Math.cos(tilt), s = Math.sin(tilt), dx = b.x - g.hinge.x, dy = b.y - g.hinge.y; o.lx = dx * c - dy * s; o.ly = dx * s + dy * c; o.la = b.a + tilt; return o; }
  settleLoad(dt, g) {
    const L = this.loader, w = L.w; if (!w || L.still) return;
    if (L.put) { for (let k = Math.ceil(L.items.length * dt * 5); k > 0 && L.nPut < L.items.length; k--) L.put(L.items[L.nPut++]); if (L.nPut >= L.items.length) L.put = null; }   // (a few in each step, in the first fifth of a second while the truck is far off: all at once was a hitch)
    w.step(dt); w.events.length = 0; let up = 0;
    for (const it of L.items) { if (!it.b) continue; if (it.b.awake) up++; this.inBed(it.b, g, 0, it); }
    if (!up && !L.put) L.still = true;
    // what lies at the back of the feeder, higher than the tail, is pushed in as the truck backs up to it
    const po = this.trPose(L.t), v = (this.trPose(L.t + 0.01).off - po.off) * 100, x = g.hinge.x + po.off;
    for (const b of this.rocks) if (!b.rock.passed && b.x + b.rock.rad > x && b.y - b.rock.rad < g.hinge.y && b.x > g.hinge.x - b.rock.rad) { b.wake(); if (b.vx > v - 40) b.vx = v - 40; }
  }
  // out of the small world, into the plant's, with every contact as it is
  loadOver() {
    const L = this.loader, w = L.w, W = this.world; while (L.put) { L.put(L.items[L.nPut++]); if (L.nPut >= L.items.length) L.put = null; } L.w = null;
    for (const b of w.bodies) { b.world = W; W.bodies.push(b); if (b.type === Phys.DYNAMIC) { b.wake(); b.canSleep = false; } }
    for (const s of w.proxies) W.proxies.push(s); for (const a of w.arbs) if (!a.gone) W.arbs.push(a);
    w.bodies = []; w.proxies = []; w.arbs = []; w.active = [];
  }
  tipLoad(dt, p1) {
    const L = this.loader, g = p1.g, bed = L.bed, fill = L.fill, tl = p1.tilt; let flow = 0, nf = 0, deep = 0, calm = true; const slow = Math.pow(0.5 * 1000 / this.mmpx, 2);
    // the tailgate (the raised tail of the dump trucks) holds the load until the bed is a third of the way up
    if (L.gate && tl > 0.36) { this.world.removeShape(L.gate); L.gate = null; for (const it of L.items) it.b.wake(); }
    // a heap that has grown up to the tail holds the rest back until the feeder has taken some of it: the driver waits with the bed up, and jerks it when a
    // block has jammed there. With the feeder stopped the stones may lie still meanwhile
    const run = (this.m.feedV || 0) > 0, lie = L.hold > 3 && !run; L.wait = run && L.hold > 1 && L.gone === L.was ? L.wait + dt : 0; L.was = L.gone; const jerk = L.wait > 1.5 ? 420 / this.mmpx : 0; if (jerk) L.wait = 0;
    const next = L.t + dt < g.T2 || L.t > g.T2 ? this.trPose(L.t + dt).tilt : tl;
    bed.w = (-next - bed.a) / dt;
    if (fill) {   // the gravel under the stones runs out with them: the layer sinks through the floor
      const want = L.fillH * clamp(L.gone / Math.max(1, L.items.length) * 1.5, 0, 1); L.sunk = Math.min(want, L.sunk + dt * 1600 / this.mmpx);
      const s = L.sunk, X = g.hinge.x + Math.sin(next) * s, Y = g.hinge.y + Math.cos(next) * s; fill.w = bed.w; fill.vx = (X - fill.x) / dt; fill.vy = (Y - fill.y) / dt;
    }
    for (const it of L.items) {
      if (it.out) continue;
      const b = it.b; b.canSleep = lie; if (!lie) { if (!b.awake) b.wake(); } else if (b.awake) { if (b.vx * b.vx + b.vy * b.vy < slow) { b.vx *= 0.7; b.vy *= 0.7; b.w *= 0.6; } else calm = false; } this.inBed(b, g, tl, it); if (jerk) { b.vx -= Math.cos(tl) * jerk; b.vy += Math.sin(tl) * jerk; }
      if (it.lx < 3 * it.rad && it.lx < g.Lb * 0.2) { flow += Math.hypot(b.vx, b.vy); nf++; deep = Math.max(deep, -it.ly + it.rad * 0.5); }
      if (it.lx < 0) this.overTail(it);
    }
    if ((L.calmT = lie && calm ? (L.calmT || 0) + dt : 0) > 3) { L.calmT = 0; for (const b of this.rocks) if (b.awake && b.vx * b.vx + b.vy * b.vy < slow) { b.awake = false; b.vx = b.vy = b.w = 0; } for (const it of L.items) if (!it.out && it.b.awake) { const b = it.b; b.awake = false; b.vx = b.vy = b.w = 0; } }   // (as the heap in step())
    this.finesOut(dt, p1, nf ? flow / nf : 0, deep);
  }
  // the middle of a stone has passed the edge of the bed: from now on it is a stone of the plant, the same body
  overTail(it) {
    const L = this.loader, b = it.b, r = b.rock; it.out = true; L.gone++; b.load = false; b.canSleep = true; L.fell.push(b);
    // the stone keeps the look it had in the bed: the renderer's sprite of it (same outline, texture and wetness)
    if (it.cv) { r.cv = it.cv; r.cvk = it.cvk; r.cvWet = it.cvWet; r.vpoly = it.vpoly; r.dirty = false; r.cvLook = it.cvLook; r.cvn = it.cvn; r.fromLoad = true; it.cv = null; if (it.cell && it.cell.own === it) { r.cell = it.cell; r.cell.own = r; } it.cell = null; }
    this.tipIn(b);
    if (it.mat.steel) this.emit('steelIn');
    else { this.D.fedT += r.mass * this.TLm / 1000; L.mass += r.mass; if (it.mm > this.tier.feed) this.D.oversizeIn++; }
    if (L.fines) return;
    // the fines of the load: crushed-rock gravel and grit, plus soil and gravel from the top of the bench. They run out over the tail with the stones, as real grains
    L.fines = true; const share = L.soil ?? 0.1, rockF = L.estMass * 0.06 + (L.gritKg || 0), soilF = L.soilFinesKg || 0;
    const nR = Math.round(clamp(40 + (L.gritKg || 0) / Math.max(1, L.estMass) * 300, 40, 140)), nS = soilF > 0 ? Math.round(clamp(share * 500, 10, 200)) : 0;
    L.fq = { mat: L.rockMat || MATS.gneis, rockKg: rockF / nR, soilKg: nS ? soilF / nS : 0, nR, nS, nR0: nR, nS0: nS, due: 0 };
    this.D.fedT += (rockF + soilF) * this.TLm / 1000;
    if (share > 0.14) { this.D.dirty = (this.D.dirty || 0) + 1; this.emit('dirty', { share }); }
  }
  tipIn(b) { b.rock.born = this.time; this.rocks.push(b); }
  // grit, sand and soil run out over the edge between the stones, as fast as they do and as deep as the flow is there
  finesOut(dt, p1, v, deep) {
    const L = this.loader, f = L.fq; if (!f || f.nR + f.nS <= 0) return;
    const tot = f.nR0 + f.nS0, all = L.gone >= L.items.length, left = f.nR + f.nS, want = all ? 0 : tot * (1 - Math.min(1, L.gone / L.items.length)) * 0.9;
    f.due = Math.min(6, f.due + Math.min(tot * dt / 0.7, Math.max(0, left - want))); const c = Math.cos(p1.tilt), s = Math.sin(p1.tilt); v = clamp(v, 600 / this.mmpx, 2600 / this.mmpx); deep = clamp(deep, 30, p1.g.Hb * 0.7);
    for (; f.due >= 1 && f.nR + f.nS > 0; f.due--) {
      const soil = f.nS > 0 && (f.nR <= 0 || this.rng() < f.nS / (f.nR + f.nS)), lx = this.rng.range(-4, 26), ly = -3 - deep * Math.pow(this.rng(), 1.6), u = v * this.rng.range(0.8, 1.15);
      const x = p1.H.x + lx * c + ly * s, y = p1.H.y - lx * s + ly * c, vx = -c * u, vy = s * u;
      if (soil) { f.nS--; const gravel = this.rng() < 0.35; this.addPart(x, y, vx, vy, f.soilKg, gravel ? this.rng.range(6, 30) : this.rng.range(0.3, 4), MATS.jord, false); const q = this.parts[this.parts.length - 1];
        if (q) { q.soil = true; q.r = clamp(q.r, 1.3, 3.2); if (!gravel) q.c = MATS.jord.soilC[(this.rng() * MATS.jord.soilC.length) | 0]; } }
      else { f.nR--; this.addPart(x, y, vx, vy, f.rockKg, 0.08 * Sim.QUARRY * Math.pow(this.rng(), 0.7), f.mat, false); const q = this.parts[this.parts.length - 1]; if (q) q.r = Math.max(q.r, 1.8); }
    }
  }
  // stones that are over the edge touch the bed until they are clear of it, and the plate at the back of the feeder only when they are in front of it
  clearTail(g, p1) {
    const L = this.loader, x1 = Machine.G.FEED.x1 - 4, o = this._tl || (this._tl = {});
    for (let i = L.fell.length - 1; i >= 0; i--) {
      const b = L.fell[i]; if (b.dead) { L.fell.splice(i, 1); continue; }
      const R = b.rock.rad, free = b.x + R < x1; this.inBed(b, g, p1.tilt, o);
      if (free && (!L.bed || o.lx < -R)) { b.cat = 1; L.fell.splice(i, 1); }
      else if (!free && (!L.bed || o.lx < 0) && b.vx > -60) { b.wake(); b.vx = -60; }
    }
  }
  // a load that is broken off (only the tests do it): nothing of it stays behind
  dropLoad() { const L = this.loader; if (!L.w && L.bed) { for (const it of L.items) if (!it.out && it.b && !it.b.dead) this.world.remove(it.b); this.dropBed(); } L.w = L.bed = L.fill = L.put = L.gate = null; for (const b of L.fell || []) b.cat = 1; }
  dropBed() { const L = this.loader; for (const b of [L.bed, L.fill]) if (b) this.world.remove(b); L.bed = L.fill = null; }
  // The excavator has filled the bed: every stone is let down where the heap is lowest, measured from the shape of a heaped load (a slope at the tail, a crown, a
  // slope to the front wall), on a layer of gravel that fills the bottom of the bed. Then they settle by themselves (settleLoad)
  fillBed(all, g) {
    const L = this.loader, Lb = g.Lb, Hb = g.Hb, H = g.hinge, w = L.w = new Phys.World({ gy: this.g, velIters: 6, posIters: 3 }); w.sleepLin = 0.05 * 1000 / this.mmpx; w.sleepAng = 0.4; w.sleepTime = 0.25;
    let A = 0; for (const it of all) { it.A = Math.abs(Poly.area(it.poly)); it.rr = 0.5 * (it.rad + Math.sqrt(it.A / Math.PI)); A += it.A; }
    // top: how high the heap is to stand at x, crowned over the sideboards nearer the tail than the cab; the gravel underneath is as high as it takes for these stones to reach it
    const top = (x) => Hb * Math.min(0.78 + x / Hb * 0.5, 1.62, 1.62 - (x / Lb - 0.5) * 1.3), xa = Lb * 0.03, k = 0.48, at = (x, h) => clamp((x - xa) * k, 0, h);
    let h0 = Hb * 0.95; for (; h0 > 0; h0 -= Hb * 0.05) { let v = 0; for (let i = 0; i < 20; i++) { const x = (i + 0.5) / 20 * Lb; v += Math.max(0, top(x) - at(x, h0)) * Lb / 20; } if (v * 0.8 > A) break; }
    h0 = Math.max(0, h0); const xb = xa + h0 / k, floor = (x) => at(x, h0);
    const bed = L.bed = new Phys.Body(Phys.KINEMATIC, H.x, H.y, 0), q = (...p) => p.map(([x, y]) => ({ x, y })); bed.tag = 'truck'; bed.mask = Sim.LOADCAT;
    bed.addShape(q([0, 0], [Lb + 80, 0], [Lb + 80, 46], [0, 46]), { friction: 0.45, restitution: 0.08, tag: 'truck' }); bed.addShape(q([Lb, 0], [Lb, -Hb * 4], [Lb + 80, -Hb * 4], [Lb + 80, 0]), { friction: 0.4, tag: 'truck' });
    L.gate = bed.addShape(q([-60, 0], [-60, -Hb * 3], [0, -Hb * 3], [0, 0]), { friction: 0.4, tag: 'truck' }); w.add(bed); L.fill = null; L.fillH = h0; L.sunk = 0; L.still = false;
    if (h0 > 4) { const f = L.fill = new Phys.Body(Phys.KINEMATIC, H.x, H.y, 0); f.tag = 'truck'; f.mask = Sim.LOADCAT; f.addShape(q([xa, 0], [xb, -h0], [Lb, -h0], [Lb, 40], [xa, 40]), { friction: 0.8, tag: 'truck' }); w.add(f); }
    const P = [];
    for (let i = all.length - 1; i > 0; i--) { const j = (this.rng() * (i + 1)) | 0, t = all[i]; all[i] = all[j]; all[j] = t; }
    const rest = (x, r) => { let h = floor(x) + r; for (let i = 0; i < P.length; i++) { const o = P[i], d = o.x - x, s = r + o.r; if (o.h + s > h && d < s && d > -s) { const t = o.h + Math.sqrt(s * s - d * d); if (t > h) h = t; } } return h; };
    L.put = (it) => {
      const r = it.rr, a = Math.min(Lb * 0.5, it.rad + 6), b = Math.max(Lb * 0.5, Lb - it.rad - 6); let x = 0, h = 0, s = Infinity;
      for (let k = 0; k < 12; k++) { const X = a + (b - a) * (k + this.rng()) / 12, t = rest(X, r), v = t + r * 0.4 - top(X); if (v < s) { s = v; x = X; h = t; } }
      for (let d = r * 0.5; d > r * 0.1; d *= 0.6) for (const X of [x - d, x + d]) if (X > a && X < b) { const t = rest(X, r); if (t < h) { h = t; x = X; } }   // it rolls down into the hollow next to it
      P.push({ x, h, r }); it.lx = x; it.ly = -h; it.la = it.a; it.out = false;
      it.b = this.newBody(it.poly, H.x + x, H.y - h, it.a, it.mat, { fol: it.fol, tex: it.tex }); it.b.cat = Sim.LOADCAT; it.b.load = true; w.add(it.b);
    }; L.nPut = 0;
  }
  // metal detector: a coil around the feeder. Steel on the deck from the coil to the lip stops the feeder until it is out
  static get COIL() { const F = Machine.G.FEED; return 175 / (F.x1 - F.x0); }   // where on the deck, 0 = the lip at the jaw, 1 = the far end: near enough to be in the picture close up
  metalStop(dt) {
    if (!this.up.detector) return false;
    const F = Machine.G.FEED, xc = F.x0 + (F.x1 - F.x0) * Sim.COIL;
    // on the deck: past the coil, and not yet fallen into the mouth. A piece the player has let through is left alone
    const b = this.rocks.find(b => b.rock.steel && !b.rock.passed && !b.rock.pass && b.x < xc + b.rock.rad && b.x > F.x0 - 10 && b.y < F.y0 + (F.y1 - F.y0) * Sim.COIL + 30);
    if (b) { if (!this.metal) { this.metal = { t: 0 }; this.emit('metal', { x: b.x, y: b.y, first: true }); } else if ((this.metal.t += dt) > 12) { this.metal.t = 0; this.emit('metal', { x: b.x, y: b.y }); } this.metal.b = b; return true; }
    if (this.metal) { const let_ = this.metal.b && this.metal.b.rock && this.metal.b.rock.pass; this.metal = null; if (!let_) this.emit('metalOk'); }
    return false;
  }
  // the operator turns the feeder up while it is stopped for steel: he wants it through
  metalPass() { if (!this.metal || !this.metal.b || !this.metal.b.rock) return false; this.metal.b.rock.pass = true; return true; }
  callLoader(items, steel) {
    const L = this.loader; if (L.busy || L.cd > 0) return false;
    this.dropLoad(); const g = this.trGeom(), mm = this.mmpx;
    // stones under ~14 px across are too small to matter as bodies here: they ride along as grit in the fines stream
    let gritKg = 0;
    const all = [], back = this.rocks.filter(b => b.rock.down).slice(0, 40); if (back.length) items = items.slice(0, Math.max(4, items.length - back.length));   // (instead of as many new ones: the load is no bigger)
    const gritMm = Math.max(14 * mm, (this.save.css || 80) * 0.7);   // these pass the jaw without being touched
    for (const it of items) { if (it.mm < gritMm && !it.mat.steel) gritKg += Rocks.props(Rocks.genBlockPoly(it.mm / 2 / mm, it.mat, this.rng, 0), it.mat, mm).mass; else all.push({ mm: it.mm, mat: it.mat }); }
    for (const b of back) { const r = b.rock; this.removeRock(b); if (r.steel) { this.D.scrap++; continue; } this.D.fedT -= r.mass * this.TLm / 1000; all.push({ mm: r.De, mat: r.mat, poly: r.poly }); }   // what lay on the ground beside the machine
    if (this.outKg) { gritKg += this.outKg; this.D.fedT -= this.outKg * this.TLm / 1000; this.outKg = 0; }
    if (steel) all.push({ mm: 0, mat: MATS.steel });
    for (const it of all) {
      if (it.mat.steel) it.poly = Rocks.genSteelPoly(this.rng, mm);
      else { it.fol = this.rng() * Math.PI; if (!it.poly) it.poly = Rocks.genBlockPoly(it.mm / 2 / mm, it.mat, this.rng, it.fol); }
      it.rad = Poly.radius(it.poly); it.tex = Rocks.genTex(it.mat, it.rad, this.rng, it.fol ?? 0); it.a = this.rng() * TAU;
    }
    // how much soil and gravel comes with it: usually a little, now and then a dirty load from the top of the bench
    { const u = this.rng(); L.soil = this.forceSoil || (u < 0.7 ? this.rng.range(0.07, 0.12) : u < 0.92 ? this.rng.range(0.15, 0.24) : this.rng.range(0.28, 0.4));
      // overburden stripped off the bench before blasting: the dirty top layer never reaches the truck
      if (this.save.strip && !this.forceSoil) L.soil = u < 0.93 ? this.rng.range(0.03, 0.07) : this.rng.range(0.1, 0.16); }
    // the soil comes as lumps (real bodies that lie between the stones and crumble in the jaw) and as loose fines
    let estRock = 0; for (const it of all) if (!it.mat.steel) estRock += Rocks.props(it.poly, it.mat, mm).mass;
    const soilTot = estRock * L.soil / (1 - L.soil), soilLumps = soilTot * 0.65;
    let lumpKg = 0;
    for (let n = 0; n < 24 && lumpKg < soilLumps; n++) {
      const d = Math.max(16 * mm, (0.07 + 0.42 * Math.pow(this.rng(), 1.7)) * Sim.QUARRY), it = { mm: d, mat: MATS.jord, fol: 0 };   // many small, a few big
      it.poly = Rocks.genLumpPoly(d / 2 / mm, this.rng); it.rad = Poly.radius(it.poly); it.tex = Rocks.genTex(MATS.jord, it.rad, this.rng, 0); it.a = this.rng() * TAU;
      lumpKg += Rocks.props(it.poly, MATS.jord, mm).mass; all.push(it);
    }
    L.soilFinesKg = Math.max(0, soilTot - lumpKg) * 0.6;
    let est = 0; for (const it of all) if (!it.mat.steel) est += Rocks.props(it.poly, it.mat, mm).mass;
    this.fillBed(all, g);
    L.busy = true; L.t = 0; L.hold = L.wait = 0; L.gone = L.was = 0; L.fell = []; L.exT3 = g.T4; L.trT4 = g.T4; L.dumped = false; L.rockMat = (all.find(i => i.mat && !i.mat.steel && !i.mat.soil) || {}).mat; L.items = all; L.steel = steel; L.fines = false; L.mass = 0; L.estMass = est; L.gritKg = gritKg;
    this.emit('loaderCome');
    return true;
  }


}
Sim.LOADCAT = 4;     // collision group of the stones in a truck's bed, until they are clear of its tail and of the plate behind the feeder
Sim.GROUND = 1130;   // y of the yard in world px (as drawn)
Sim.CHAMBER_MU = 0.3;   // friction between stones in the working chamber (the strokes keep the pack loose)
Sim.GRAIN = 700;     // px²: a stone under the jaw that is smaller than this goes on as grit; the others lie on the belt as they are
Sim.QUARRY = 400;
Sim.FILLREF = 16.2;   // fill measure per bucket: x^2.5 / FILLREF (between the volume and the side-view area of the stones)   // mm: the reference scale of the bench (blast holes, bucket) — fixed, whatever crusher stands below it
// stones on the feeder and in the jaw before the next truck is let up, and stones in one load, for the two smallest jaws (the bigger ones: 260 and 300)
Sim.ROOM = [85, 150]; Sim.MAXN = [80, 130]; Sim.truck = truckFor;
Sim.BLAST = {
  fine: { f: 0.75, kr: 7, name: 'Fine', desc: 'Tight pattern, more explosive. Small rock, few blocks, costs more per tonne.' },
  normal: { f: 1.0, kr: 0, name: 'Normal', desc: 'Standard pattern for the bench.' },
  coarse: { f: 1.8, n: 1.25, kr: -5, name: 'Coarse', desc: 'Wider pattern, less explosive. Cheaper, but many blocks need breaking: for a big jaw.' },
  xcoarse: { f: 2.4, n: 1.45, kr: -6, name: 'Big holes', desc: 'Large-diameter rig, wide pattern. The cheapest rock per tonne, metre-sized blocks. Only for the biggest crushers.' }
};
Sim.BLAST_FOR = { fine: 0, normal: 0, coarse: 1, xcoarse: 2 };   // the smallest jaw each plan is offered for: coarse rock lies across the mouth of a PE-400 most of the day
Hand.give(Sim);
Sim.HEAP = 0.9; Sim.WARN = 3; Sim.PRESS = 9; Sim.HEAP4 = 4.3; Sim.PRESS4 = 28;   // (HEAP: with the feeder at full)
