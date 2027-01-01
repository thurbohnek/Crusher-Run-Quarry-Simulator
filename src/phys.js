'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   phys.js — a small 2D rigid body engine for convex polygons
   Box2D-style: SAT + reference-face clipping manifolds, persistent
   contacts with warm starting, sequential impulses with speculative
   contacts (no tunnelling at quarry speeds), non-linear Gauss-Seidel
   position correction, surface velocity for conveyor belts,
   kinematic bodies for the swing jaw, island-free sleeping.
   Units: px, s, kg.
   ============================================================ */
const Phys = (() => {
  const STATIC = 0, DYNAMIC = 1, KINEMATIC = 2;
  let shapeSeq = 1, bodySeq = 1;

  class Shape {
    constructor(body, verts, o = {}) {
      this.id = shapeSeq++;
      this.body = body;
      this.friction = o.friction ?? 0.6;
      this.restitution = o.restitution ?? 0.1;
      this.surfaceVel = o.surfaceVel || null;   // {x,y} surface motion (conveyor)
      this.tag = o.tag || null;
      this.user = o.user || null;
      this.only = null;   // (body) => whether the shape meets it at all
      this.wv = []; this.wn = []; this.wcx = 0; this.wcy = 0; this.lcx = 0; this.lcy = 0; this.lr = 0; this.lv = null; this.ln = null;
      this.wf = null;     // the corners and normals once more as plain numbers (x y x y … nx ny nx ny …), for the collision tests
      this.arbs = [];     // contact pairs with shapes of a lower id (a handful: quicker to look through than a table of all pairs)
      this.aabb = { x0: 0, y0: 0, x1: 0, y1: 0 };
      this.setVerts(verts);
    }
    setVerts(verts) {
      const v = verts.map(p => ({ x: p.x, y: p.y }));
      if (Poly.area(v) < 0) v.reverse();
      this.lv = v; this.ln = [];
      for (let i = 0; i < v.length; i++) {
        const a = v[i], b = v[(i + 1) % v.length], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        this.ln.push({ x: dy / l, y: -dx / l });
      }
      const c = Poly.centroid(v); this.lcx = c.x; this.lcy = c.y;
      let r = 0; for (const q of v) r = Math.max(r, Math.hypot(q.x - c.x, q.y - c.y)); this.lr = r;
      while (this.wv.length < v.length) { this.wv.push({ x: 0, y: 0 }); this.wn.push({ x: 0, y: 0 }); }
      this.wv.length = v.length; this.wn.length = v.length; this.wf = new Float64Array(v.length * 4);
      if (this.body) this.body.dirty = true;
    }
  }

  class Body {
    constructor(type, x = 0, y = 0, a = 0) {
      this.id = bodySeq++;
      this.type = type;
      this.x = x; this.y = y; this.a = a;
      this.vx = 0; this.vy = 0; this.w = 0;
      this.fx = 0; this.fy = 0; this.tq = 0;
      this.m = 0; this.invM = 0; this.I = 0; this.invI = 0;
      this.shapes = [];
      this.linDamp = 0.1; this.angDamp = 1.5;
      this.gravityScale = 1;
      this.cat = 1; this.mask = 0xFFFF;
      this.awake = true; this.sleepT = 0; this.canSleep = true;
      this.world = null; this.dead = false;
      this.c = 1; this.s = 0;
      this.user = null;
      // per-step contact summary (filled by the solver)
      this.impX = 0; this.impY = 0; this.impAbs = 0; this.touch = [];
      this.dirty = true;
      // every field any code adds later is named here, so all bodies keep one layout (fast property access)
      this.rock = undefined; this.tag = undefined; this._over = undefined; this.load = false; this._block = false; this._i = 0; this._ord = 0;
    }
    addShape(verts, o) { const s = new Shape(this, verts, o); this.shapes.push(s); if (this.world) this.world._addProxy(s); return s; }
    setMass(m, I) {
      if (this.type !== DYNAMIC) { this.m = this.invM = this.I = this.invI = 0; return; }
      this.m = m; this.invM = m > 0 ? 1 / m : 0; this.I = I; this.invI = I > 0 ? 1 / I : 0;
    }
    wake() { if (this.type === DYNAMIC && !this.awake) { this.awake = true; this.sleepT = 0; } else this.sleepT = 0; }
    applyImpulse(px, py, wx, wy) {
      if (this.type !== DYNAMIC) return;
      this.wake();
      this.vx += px * this.invM; this.vy += py * this.invM;
      this.w += this.invI * ((wx - this.x) * py - (wy - this.y) * px);
    }
    applyForce(fx, fy, wx, wy) {
      if (this.type !== DYNAMIC) return;
      this.wake();
      this.fx += fx; this.fy += fy;
      if (wx !== undefined) this.tq += (wx - this.x) * fy - (wy - this.y) * fx;
    }
    velAt(px, py) { return { x: this.vx - this.w * (py - this.y), y: this.vy + this.w * (px - this.x) }; }
    toLocal(px, py) { const c = Math.cos(this.a), s = Math.sin(this.a), dx = px - this.x, dy = py - this.y; return { x: dx * c + dy * s, y: -dx * s + dy * c }; }
    toWorld(lx, ly) { const c = Math.cos(this.a), s = Math.sin(this.a); return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c }; }
  }

  function updateShape(s, margin) {
    const b = s.body, c = b.c, sn = b.s, lv = s.lv, ln = s.ln, wv = s.wv, wn = s.wn, wf = s.wf, n2 = lv.length * 2, bx = b.x, by = b.y;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < lv.length; i++) {
      const p = lv[i], q = wv[i];
      const px = p.x, py = p.y, x = bx + px * c - py * sn, y = by + px * sn + py * c;
      q.x = x; q.y = y; wf[i * 2] = x; wf[i * 2 + 1] = y;
      const n = ln[i], m = wn[i], lx = n.x, ly = n.y, nx = lx * c - ly * sn, ny = lx * sn + ly * c;
      m.x = nx; m.y = ny; wf[n2 + i * 2] = nx; wf[n2 + i * 2 + 1] = ny;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    s.wcx = b.x + s.lcx * c - s.lcy * sn; s.wcy = b.y + s.lcx * sn + s.lcy * c;
    const a = s.aabb;
    // expand along the motion so speculative contacts see what is coming
    const ex = Math.abs(b.vx) * margin + 2, ey = Math.abs(b.vy) * margin + 2, er = Math.abs(b.w) * margin * 30;
    a.x0 = x0 - ex - er; a.x1 = x1 + ex + er; a.y0 = y0 - ey - er; a.y1 = y1 + ey + er;
  }

  // ---------- narrow phase ----------
  let _msI = 0, _msS = 0;
  const _ub = new Float64Array(256);
  // the smallest distance of B's corners (bf, m numbers) outside the line through (vx, vy) with normal (nx, ny)
  function edgeSep(nx, ny, vx, vy, bf, m) {
    let mn = Infinity; for (let j = 0; j < m; j += 2) { const d = nx * (bf[j] - vx) + ny * (bf[j + 1] - vy); if (d < mn) mn = d; } return mn;
  }
  // the edge of A with the largest separation to B. The distance to B's centre is never less than the distance to its
  // nearest corner, so only the few edges whose centre distance can still win are tested corner by corner
  function maxSep(A, B, lim) {
    const af = A.wf, bf = B.wf, m = bf.length >> 1, h = af.length >> 1, na = h >> 1, cx = B.wcx, cy = B.wcy;
    let bi = 0, bu = -Infinity;
    for (let i = 0; i < na; i++) { const k = i * 2, u = af[h + k] * (cx - af[k]) + af[h + k + 1] * (cy - af[k + 1]); _ub[i] = u; if (u > bu) { bu = u; bi = i; } }
    const first = bi; let best = edgeSep(af[h + bi * 2], af[h + bi * 2 + 1], af[bi * 2], af[bi * 2 + 1], bf, m);
    if (best <= lim) for (let i = 0; i < na; i++) {
      if (i === first || _ub[i] + 1e-6 < best) continue;
      const k = i * 2, d = edgeSep(af[h + k], af[h + k + 1], af[k], af[k + 1], bf, m);
      if (d > best || (d === best && i < bi)) { best = d; bi = i; if (best > lim) break; }
    }
    _msI = bi; _msS = best;
  }
  const _c = [{ x: 0, y: 0, id: 0 }, { x: 0, y: 0, id: 0 }, { x: 0, y: 0, id: 0 }];
  const _o = [{ x: 0, y: 0, id: 0 }, { x: 0, y: 0, id: 0 }, { x: 0, y: 0, id: 0 }];
  function clipSeg(inp, out, nx, ny, off) {
    let n = 0;
    const p0 = inp[0], p1 = inp[1];
    const d0 = nx * p0.x + ny * p0.y - off, d1 = nx * p1.x + ny * p1.y - off;
    if (d0 <= 0) { out[n].x = p0.x; out[n].y = p0.y; out[n].id = p0.id; n++; }
    if (d1 <= 0) { out[n].x = p1.x; out[n].y = p1.y; out[n].id = p1.id; n++; }
    if (d0 * d1 < 0) {
      const t = d0 / (d0 - d1);
      out[n].x = p0.x + t * (p1.x - p0.x); out[n].y = p0.y + t * (p1.y - p0.y); out[n].id = d0 > 0 ? p0.id : p1.id; n++;
    }
    return n;
  }
  // manifold scratch
  const M = { nx: 0, ny: 0, flip: false, rnx: 0, rny: 0, v11x: 0, v11y: 0, n: 0, pts: [{}, {}] };
  // prefFlip: the reference choice used last step (hysteresis keeps warm starting intact)
  function collide(A, B, margin, prefFlip) {
    const cdx = A.wcx - B.wcx, cdy = A.wcy - B.wcy, rr = A.lr + B.lr + margin;
    if (cdx * cdx + cdy * cdy > rr * rr) return null;
    maxSep(A, B, margin); const ea = _msI, sa = _msS; if (sa > margin) return null;
    maxSep(B, A, margin); const eb = _msI, sb = _msS; if (sb > margin) return null;
    let flip;
    if (prefFlip === true) flip = !(sa > sb + 0.1);
    else if (prefFlip === false) flip = sb > sa + 0.1;
    else flip = sb > sa + 0.05;
    const ref = flip ? B : A, inc = flip ? A : B, edge = flip ? eb : ea;
    const rf = ref.wf, inf = inc.wf, rh = rf.length >> 1, ih = inf.length >> 1, rnx = rf[rh + edge * 2], rny = rf[rh + edge * 2 + 1];
    let ie = 0, mind = Infinity;
    for (let k = ih; k < inf.length; k += 2) { const d = rnx * inf[k] + rny * inf[k + 1]; if (d < mind) { mind = d; ie = (k - ih) >> 1; } }
    const i1 = ie * 2, i2 = i1 + 2 === ih ? 0 : i1 + 2, r1 = edge * 2, r2 = r1 + 2 === rh ? 0 : r1 + 2;
    const v11x = rf[r1], v11y = rf[r1 + 1], v12x = rf[r2], v12y = rf[r2 + 1];
    let tx = v12x - v11x, ty = v12y - v11y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    _c[0].x = inf[i1]; _c[0].y = inf[i1 + 1]; _c[0].id = ie;
    _c[1].x = inf[i2]; _c[1].y = inf[i2 + 1]; _c[1].id = i2 >> 1;
    if (clipSeg(_c, _o, -tx, -ty, -(tx * v11x + ty * v11y)) < 2) return null;
    if (clipSeg(_o, _c, tx, ty, tx * v12x + ty * v12y) < 2) return null;
    let n = 0;
    for (let k = 0; k < 2; k++) {
      const p = _c[k];
      const sep = rnx * (p.x - v11x) + rny * (p.y - v11y);
      if (sep <= margin) {
        const o = M.pts[n++];
        o.x = p.x - rnx * sep * 0.5; o.y = p.y - rny * sep * 0.5; o.px = p.x; o.py = p.y; o.sep = sep;
        o.id = (edge << 12) | (p.id & 0xfff) | (flip ? 0x80000 : 0);
      }
    }
    if (!n) return null;
    M.n = n; M.flip = flip; M.ref = ref; M.inc = inc;
    M.nx = flip ? -rnx : rnx; M.ny = flip ? -rny : rny; M.rnx = rnx; M.rny = rny; M.v11x = v11x; M.v11y = v11y;
    return M;
  }

  // a contact pair and its points: all fields from the start, one layout for all of them
  class Arb {
    constructor(A, B) {
      this.A = A; this.B = B; this.gone = false; this.pts = []; this.pts2 = []; this.fresh = true; this.stamp = 0;
      this.nx = 0.5; this.ny = 0.5; this.mu = 0.5; this.e = 0.5; this.refIsA = true;
      this.lnx = 0.5; this.lny = 0.5; this.lpx = 0.5; this.lpy = 0.5; this.touching = false; this.imp = 0.5;
    }
  }
  class Pt {
    constructor() { this.x = 0.5; this.y = 0.5; this.sep = 0.5; this.id = 0; this.lix = 0.5; this.liy = 0.5; this.Pn = 0.5; this.Pt = 0.5; this.vn0 = 0.5; this.Pn = 0; this.Pt = 0; this._used = true; this.isNew = true; }
  }
  // the solver works on flat number arrays, not on the objects: contacts are copied in, solved, and the impulses copied back
  const RS = 24, PS = 14;             // numbers per contact pair, per contact point
  let RI = new Int32Array(4 * 512), RF = new Float64Array(RS * 512), PF = new Float64Array(PS * 1024);
  let BV = new Float64Array(5 * 512), BP = new Float64Array(5 * 512), UF = new Int32Array(512), GM = new Float64Array(512), GB = new Uint8Array(512);
  const grow = (a, n) => { if (a.length >= n) return a; const b = new a.constructor(Math.max(n, a.length * 2)); b.set(a); return b; };

  // ---------- world ----------
  // does a driven body (the jaw) move? (one that stands still had 1e-15 left, and kept the whole heap awake)
  const moves = (b) => Math.abs(b.vx) + Math.abs(b.vy) > 1e-6 || Math.abs(b.w) > 1e-9;
  class World {
    constructor(o = {}) {
      this.gx = o.gx ?? 0; this.gy = o.gy ?? 900;
      this.velIters = o.velIters ?? 10; this.posIters = o.posIters ?? 4;
      this.slop = 0.6; this.baumgarte = 0.25; this.maxCorr = 6;
      this.restThreshold = 60;
      this.bodies = []; this.proxies = []; this.arbs = []; this.active = [];
      this.events = []; this.stepCount = 0;
      this.sleepLin = 9; this.sleepAng = 0.12; this.sleepTime = 0.5;
      this.maxImpulse = Infinity;
    }
    add(b) { b.world = this; this.bodies.push(b); for (const s of b.shapes) this._addProxy(s); b.dirty = true; return b; }
    _addProxy(s) { this.proxies.push(s); s.body.dirty = true; }
    remove(b) {
      if (b.dead) return; b.dead = true;
      const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1);
      const ids = new Set(b.shapes.map(s => s.id));
      this.proxies = this.proxies.filter(s => !ids.has(s.id));
      this._drop((arb) => { if (arb.A.body !== b && arb.B.body !== b) return false; (arb.A.body === b ? arb.B.body : arb.A.body).wake(); return true; });
      this.active = this.active.filter(a => a.A.body !== b && a.B.body !== b);
    }
    removeShape(s) {
      const b = s.body; const i = b.shapes.indexOf(s); if (i >= 0) b.shapes.splice(i, 1);
      this.proxies = this.proxies.filter(p => p !== s);
      this._drop((arb) => arb.A === s || arb.B === s);
      this.active = this.active.filter(a => a.A !== s && a.B !== s);
    }

    // a pair is let go: out of its shape's list now, out of the world's list at the next sweep
    _free(arb) { arb.gone = true; const l = arb.B.arbs, i = l.indexOf(arb); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } }
    _drop(f) { const L = this.arbs; let w = 0; for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.gone) continue; if (f(a)) this._free(a); else L[w++] = a; } L.length = w; }

    step(dt) {
      this.stepCount++;
      const bodies = this.bodies;
      // 1. integrate velocities
      for (const b of bodies) {
        if (b.type !== DYNAMIC || !b.awake) { b.fx = b.fy = b.tq = 0; continue; }
        b.vx += (this.gx * b.gravityScale + b.fx * b.invM) * dt;
        b.vy += (this.gy * b.gravityScale + b.fy * b.invM) * dt;
        b.w += b.tq * b.invI * dt;
        b.vx /= 1 + dt * b.linDamp; b.vy /= 1 + dt * b.linDamp; b.w /= 1 + dt * b.angDamp;
        // speed limit keeps a pinched body from being shot out at absurd speed
        const sp = b.vx * b.vx + b.vy * b.vy, lim = 6000;
        if (sp > lim * lim) { const k = lim / Math.sqrt(sp); b.vx *= k; b.vy *= k; }
        if (b.w > 40) b.w = 40; else if (b.w < -40) b.w = -40;
        b.fx = b.fy = b.tq = 0;
      }
      // 2. transforms
      for (const b of bodies) {
        if (b.type === STATIC && !b.dirty) continue;
        if (b.type === DYNAMIC && !b.awake && !b.dirty) continue;
        b.c = Math.cos(b.a); b.s = Math.sin(b.a);
        for (const s of b.shapes) updateShape(s, dt);
        b.dirty = false;
      }
      // 3. broad + narrow phase
      this._collide(dt);
      // 4-5. contacts into flat arrays, warm start, velocity iterations
      this._load(dt);
      this._solveVel();
      // 6. integrate positions
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.type === STATIC) continue;
        if (b.type === DYNAMIC && !b.awake) continue;
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
        b.c = Math.cos(b.a); b.s = Math.sin(b.a); b.dirty = true;
      }
      // 7. position correction
      this._solvePos();
      // 8. post: contact summary, events, sleep
      this._post(dt);
    }

    _collide(dt) {
      const P = this.proxies;
      // insertion sort by aabb.x0 (nearly sorted frame to frame)
      for (let i = 1; i < P.length; i++) {
        const s = P[i]; let k = s.aabb.x0, j = i - 1;
        if (k !== k) { s.aabb.x0 = s.aabb.x1 = k = -1e9; }   // (a body without a place broke the sorting, and then other pairs were never found: big stones fell through the gap, in the tests, 1.1.2027)
        while (j >= 0 && P[j].aabb.x0 > k) { P[j + 1] = P[j]; j--; }
        P[j + 1] = s;
      }
      const stamp = this.stepCount, nP = P.length, BX = this._bx = grow(this._bx || new Float64Array(1024), nP * 4 + 4);
      for (let i = 0; i < nP; i++) { const a = P[i].aabb, o = i * 4; BX[o] = a.x0; BX[o + 1] = a.x1; BX[o + 2] = a.y0; BX[o + 3] = a.y1; }
      const act = this._act2 || []; act.length = 0;
      for (let i = 0; i < nP; i++) {
        const A = P[i], ba = A.body, ax1 = BX[i * 4 + 1], ay0 = BX[i * 4 + 2], ay1 = BX[i * 4 + 3];
        for (let j = i + 1, o = j * 4; j < nP; j++, o += 4) {
          if (BX[o] > ax1) break;
          if (BX[o + 2] > ay1 || BX[o + 3] < ay0) continue;
          const B = P[j], bbd = B.body;
          if (ba === bbd) continue;
          if (ba.type !== DYNAMIC && bbd.type !== DYNAMIC) continue;
          if (!(ba.cat & bbd.mask) || !(bbd.cat & ba.mask)) continue;
          if (A.only !== null && !A.only(bbd) || B.only !== null && !B.only(ba)) continue;
          const aAw = ba.type === DYNAMIC ? ba.awake : false, bAw = bbd.type === DYNAMIC ? bbd.awake : false;
          if (!aAw && !bAw) {
            // a sleeping body touching a moving kinematic one must wake
            const kin = ba.type === KINEMATIC ? ba : bbd.type === KINEMATIC ? bbd : null;
            if (!kin || !moves(kin)) continue;
          }
          const S1 = A.id < B.id ? A : B, S2 = A.id < B.id ? B : A;
          const b1 = S1.body, b2 = S2.body;
          // far apart even with the widest possible margin: the same answer as collide() gives, without the square roots
          const ox = S1.wcx - S2.wcx, oy = S1.wcy - S2.wcy, or = S1.lr + S2.lr + 1.51 + (Math.abs(b1.vx - b2.vx) + Math.abs(b1.vy - b2.vy) + (Math.abs(b1.w) + Math.abs(b2.w)) * 30) * dt * 1.001;
          const L = S2.arbs; let arb = null; for (let q = 0; q < L.length; q++) if (L[q].A === S1) { arb = L[q]; break; }
          if (ox * ox + oy * oy > or * or) { if (arb) this._free(arb); continue; }
          const margin = 1.5 + (Math.hypot(b1.vx - b2.vx, b1.vy - b2.vy) + (Math.abs(b1.w) + Math.abs(b2.w)) * 30) * dt;
          const man = collide(S1, S2, margin, arb && arb.pts.length ? !arb.refIsA : undefined);
          if (!man) { if (arb) this._free(arb); continue; }
          // wake sleeping partner if an awake body (or moving kinematic) touches it
          if (b1.type === DYNAMIC && !b1.awake) b1.wake();
          if (b2.type === DYNAMIC && !b2.awake) b2.wake();
          if (!arb) { arb = new Arb(S1, S2); L.push(arb); this.arbs.push(arb); }
          else arb.fresh = false;
          this._update(arb, man);
          arb.stamp = stamp;
          act.push(arb);
        }
      }
      // drop arbiters that are no longer overlapping (unless both asleep — keep them for wake-up)
      { const L = this.arbs; let w = 0;
        for (let i = 0; i < L.length; i++) {
          const arb = L[i]; if (arb.gone) continue; if (arb.stamp === stamp) { L[w++] = arb; continue; }
          const a = arb.A.body, b = arb.B.body, sleeping = (a.type !== DYNAMIC || !a.awake) && (b.type !== DYNAMIC || !b.awake);
          if (sleeping) L[w++] = arb; else this._free(arb);
        }
        L.length = w; }
      this._act2 = this.active; this.active = act;   // (the two lists take turns)
    }
    _update(arb, man) {
      const old = arb.pts;
      const A = arb.A, B = arb.B;
      arb.nx = man.nx; arb.ny = man.ny;
      arb.mu = Math.sqrt(A.friction * B.friction);
      arb.e = Math.max(A.restitution, B.restitution);
      const ref = man.ref, inc = man.inc, rb = ref.body, ib = inc.body;
      arb.refIsA = !man.flip;
      const rc = rb.c, rs = rb.s;   // cos and sin of the angle, set earlier in this step
      arb.lnx = man.rnx * rc + man.rny * rs; arb.lny = -man.rnx * rs + man.rny * rc;
      const dx = man.v11x - rb.x, dy = man.v11y - rb.y;
      arb.lpx = dx * rc + dy * rs; arb.lpy = -dx * rs + dy * rc;
      const ic = ib.c, is = ib.s;
      const pts = arb.pts2;
      pts.length = 0;
      for (let k = 0; k < man.n; k++) {
        const p = man.pts[k];
        const ex = p.px - ib.x, ey = p.py - ib.y;
        let cp = null;
        // warm start: same feature id, else the nearest old point (survives reference flips)
        for (let m = 0; m < old.length; m++) if (old[m].id === p.id) { cp = old[m]; break; }
        if (!cp) { let bd = 9; for (let m = 0; m < old.length; m++) { const o = old[m], d = (o.x - p.x) * (o.x - p.x) + (o.y - p.y) * (o.y - p.y); if (d < bd && !o._used) { bd = d; cp = o; } } }
        let q;
        if (cp && !cp._used) { q = cp; q._used = true; q.isNew = false; }
        else q = new Pt();
        q.x = p.x; q.y = p.y; q.sep = p.sep; q.id = p.id;
        q.lix = ex * ic + ey * is; q.liy = -ex * is + ey * ic;
        pts.push(q);
      }
      for (let k = 0; k < pts.length; k++) pts[k]._used = false;
      arb.pts2 = old; arb.pts = pts;
    }
    // contact pair k: RI[4k] = first body*5, [1] = second body*5, [2] = first point*PS, [3] = points | block solver << 2
    // RF: 0 nx 1 ny 2 mu 3 svx 4 svy 5 k11 6 k22 7 k12 8 i11 9 i22 10 i12 11 mA 12 mB 13 iA 14 iB 15 lnx 16 lny 17 lpx 18 lpy 19 refIsA
    // PF: 0 rax 1 ray 2 rbx 3 rby 4 nm 5 tm 6 target 7 Pn 8 Pt 9 lix 10 liy
    // BV: vx vy w; BP: x y a cos sin
    _load(dt) {
      const act = this.active, bodies = this.bodies, nb = bodies.length, na = act.length;
      BV = grow(BV, nb * 5); BP = grow(BP, nb * 5); RI = grow(RI, na * 4); RF = grow(RF, na * RS); PF = grow(PF, na * 2 * PS);
      for (let i = 0; i < nb; i++) { const b = bodies[i], o = i * 5; b._i = o; BV[o] = b.vx; BV[o + 1] = b.vy; BV[o + 2] = b.w; }
      let q = 0;
      for (let k = 0; k < na; k++) {
        const arb = act[k], A = arb.A, B = arb.B, a = A.body, b = B.body, nx = arb.nx, ny = arb.ny, tx = ny, ty = -nx, pts = arb.pts, np = pts.length;
        const mA = a.invM, mB = b.invM, iA = a.invI, iB = b.invI, svA = A.surfaceVel, svB = B.surfaceVel, r = k * RS, h = k * 4;
        RI[h] = a._i; RI[h + 1] = b._i; RI[h + 2] = q;
        RF[r] = nx; RF[r + 1] = ny; RF[r + 2] = arb.mu;
        RF[r + 3] = (svB ? svB.x : 0) - (svA ? svA.x : 0); RF[r + 4] = (svB ? svB.y : 0) - (svA ? svA.y : 0);
        RF[r + 11] = mA; RF[r + 12] = mB; RF[r + 13] = iA; RF[r + 14] = iB;
        RF[r + 15] = arb.lnx; RF[r + 16] = arb.lny; RF[r + 17] = arb.lpx; RF[r + 18] = arb.lpy; RF[r + 19] = arb.refIsA ? 1 : 0;
        const avx = a.vx, avy = a.vy, aw = a.w, bvx = b.vx, bvy = b.vy, bw = b.w;
        for (let m = 0; m < np; m++, q += PS) {
          const p = pts[m], rax = p.x - a.x, ray = p.y - a.y, rbx = p.x - b.x, rby = p.y - b.y;
          PF[q] = rax; PF[q + 1] = ray; PF[q + 2] = rbx; PF[q + 3] = rby;
          const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
          const kN = mA + mB + iA * rnA * rnA + iB * rnB * rnB;
          PF[q + 4] = kN > 0 ? 1 / kN : 0;
          const rtA = rax * ty - ray * tx, rtB = rbx * ty - rby * tx;
          const kT = mA + mB + iA * rtA * rtA + iB * rtB * rtB;
          PF[q + 5] = kT > 0 ? 1 / kT : 0;
          const dvx = bvx - bw * rby - avx + aw * ray, dvy = bvy + bw * rbx - avy - aw * rax;
          const vn = dvx * nx + dvy * ny;
          p.vn0 = vn;
          PF[q + 6] = p.sep > 0 ? -p.sep / dt : vn < -this.restThreshold ? -arb.e * vn : 0;
          PF[q + 7] = p.Pn; PF[q + 8] = p.Pt; PF[q + 9] = p.lix; PF[q + 10] = p.liy;
        }
        // 2-point block solver (solves both normal impulses together — needed for stable stacks)
        let block = 0;
        if (np === 2) {
          const p1 = q - 2 * PS, p2 = q - PS;
          const rn1A = PF[p1] * ny - PF[p1 + 1] * nx, rn1B = PF[p1 + 2] * ny - PF[p1 + 3] * nx;
          const rn2A = PF[p2] * ny - PF[p2 + 1] * nx, rn2B = PF[p2 + 2] * ny - PF[p2 + 3] * nx;
          const k11 = mA + mB + iA * rn1A * rn1A + iB * rn1B * rn1B;
          const k22 = mA + mB + iA * rn2A * rn2A + iB * rn2B * rn2B;
          const k12 = mA + mB + iA * rn1A * rn2A + iB * rn1B * rn2B;
          const det = k11 * k22 - k12 * k12;
          if (k11 * k11 < 1000 * det && det > 0) {
            block = 4; RF[r + 5] = k11; RF[r + 6] = k22; RF[r + 7] = k12;
            const id = 1 / det; RF[r + 8] = k22 * id; RF[r + 9] = k11 * id; RF[r + 10] = -k12 * id;
          }
        }
        RI[h + 3] = np | block;
      }
    }
    _solveVel() {
      const act = this.active, na = act.length, V = BV, R = RF, P = PF, I = RI, maxImp = this.maxImpulse, noBlock = !!this.noBlock;
      // warm start
      for (let k = 0; k < na; k++) {
        const h = k * 4, r = k * RS, a = I[h], b = I[h + 1], np = I[h + 3] & 3, nx = R[r], ny = R[r + 1], tx = ny, ty = -nx, mA = R[r + 11], mB = R[r + 12], iA = R[r + 13], iB = R[r + 14];
        for (let m = 0, p = I[h + 2]; m < np; m++, p += PS) {
          const Pn = P[p + 7], Pt = P[p + 8], Px = Pn * nx + Pt * tx, Py = Pn * ny + Pt * ty;
          V[a] -= mA * Px; V[a + 1] -= mA * Py; V[a + 2] -= iA * (P[p] * Py - P[p + 1] * Px);
          V[b] += mB * Px; V[b + 1] += mB * Py; V[b + 2] += iB * (P[p + 2] * Py - P[p + 3] * Px);
        }
      }
      for (let it = 0; it < this.velIters; it++) for (let k = 0; k < na; k++) {
        const h = k * 4, r = k * RS, a = I[h], b = I[h + 1], p0 = I[h + 2], fl = I[h + 3], np = fl & 3;
        const nx = R[r], ny = R[r + 1], tx = ny, ty = -nx, mu = R[r + 2], svx = R[r + 3], svy = R[r + 4], mA = R[r + 11], mB = R[r + 12], iA = R[r + 13], iB = R[r + 14];
        let avx = V[a], avy = V[a + 1], aw = V[a + 2], bvx = V[b], bvy = V[b + 1], bw = V[b + 2];
        // friction first, then normal (Box2D order)
        for (let m = 0, p = p0; m < np; m++, p += PS) {
          const rax = P[p], ray = P[p + 1], rbx = P[p + 2], rby = P[p + 3], Pt = P[p + 8];
          const dvx = bvx - bw * rby - avx + aw * ray + svx, dvy = bvy + bw * rbx - avy - aw * rax + svy;
          const vt = dvx * tx + dvy * ty, maxF = mu * P[p + 7];
          let t = Pt - P[p + 5] * vt; t = t < -maxF ? -maxF : t > maxF ? maxF : t;
          const lam = t - Pt; P[p + 8] = t;
          const Px = lam * tx, Py = lam * ty;
          avx -= mA * Px; avy -= mA * Py; aw -= iA * (rax * Py - ray * Px);
          bvx += mB * Px; bvy += mB * Py; bw += iB * (rbx * Py - rby * Px);
        }
        if (fl & 4 && !noBlock) {
          const p1 = p0, p2 = p0 + PS, r1ax = P[p1], r1ay = P[p1 + 1], r1bx = P[p1 + 2], r1by = P[p1 + 3], r2ax = P[p2], r2ay = P[p2 + 1], r2bx = P[p2 + 2], r2by = P[p2 + 3];
          const vn1 = (bvx - bw * r1by - avx + aw * r1ay) * nx + (bvy + bw * r1bx - avy - aw * r1ax) * ny;
          const vn2 = (bvx - bw * r2by - avx + aw * r2ay) * nx + (bvy + bw * r2bx - avy - aw * r2ax) * ny;
          const ax = P[p1 + 7], ay = P[p2 + 7], k11 = R[r + 5], k22 = R[r + 6], k12 = R[r + 7], i12 = R[r + 10];
          const bx = vn1 - P[p1 + 6] - (k11 * ax + k12 * ay), by = vn2 - P[p2 + 6] - (k12 * ax + k22 * ay);
          // case 1: both points active; 2: only point 1; 3: only point 2; 4: none; else (degenerate) leave the impulses as they were
          let x1 = -(R[r + 8] * bx + i12 * by), x2 = -(i12 * bx + R[r + 9] * by);
          if (!(x1 >= 0 && x2 >= 0)) {
            x1 = -bx / k11; x2 = 0;
            if (!(x1 >= 0 && k12 * x1 + by >= 0)) {
              x1 = 0; x2 = -by / k22;
              if (!(x2 >= 0 && k12 * x2 + bx >= 0)) { x1 = 0; x2 = 0; if (!(bx >= 0 && by >= 0)) { x1 = ax; x2 = ay; } }
            }
          }
          const d1 = x1 - ax, d2 = x2 - ay;
          P[p1 + 7] = x1; P[p2 + 7] = x2;
          const P1x = d1 * nx, P1y = d1 * ny, P2x = d2 * nx, P2y = d2 * ny;
          avx -= mA * (P1x + P2x); avy -= mA * (P1y + P2y);
          aw -= iA * (r1ax * P1y - r1ay * P1x + r2ax * P2y - r2ay * P2x);
          bvx += mB * (P1x + P2x); bvy += mB * (P1y + P2y);
          bw += iB * (r1bx * P1y - r1by * P1x + r2bx * P2y - r2by * P2x);
        } else for (let m = 0, p = p0; m < np; m++, p += PS) {
          const rax = P[p], ray = P[p + 1], rbx = P[p + 2], rby = P[p + 3], Pn = P[p + 7];
          const vn = (bvx - bw * rby - avx + aw * ray) * nx + (bvy + bw * rbx - avy - aw * rax) * ny;
          let t = Pn - P[p + 4] * (vn - P[p + 6]); if (!(t > 0)) t = 0; if (t > maxImp) t = maxImp;
          const lam = t - Pn; P[p + 7] = t;
          const Px = lam * nx, Py = lam * ny;
          avx -= mA * Px; avy -= mA * Py; aw -= iA * (rax * Py - ray * Px);
          bvx += mB * Px; bvy += mB * Py; bw += iB * (rbx * Py - rby * Px);
        }
        V[a] = avx; V[a + 1] = avy; V[a + 2] = aw; V[b] = bvx; V[b + 1] = bvy; V[b + 2] = bw;
      }
      // back to the objects
      for (let k = 0; k < na; k++) { const pts = act[k].pts; for (let m = 0, p = I[k * 4 + 2]; m < pts.length; m++, p += PS) { pts[m].Pn = P[p + 7]; pts[m].Pt = P[p + 8]; } }
      const B = this.bodies;
      for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.type !== DYNAMIC || !b.awake) continue; const o = i * 5; b.vx = V[o]; b.vy = V[o + 1]; b.w = V[o + 2]; }
    }
    _solvePos() {
      const na = this.active.length, B = this.bodies, X = BP, R = RF, P = PF, I = RI, slop = this.slop, bg = this.baumgarte, maxC = this.maxCorr;
      for (let i = 0; i < B.length; i++) { const b = B[i], o = i * 5; X[o] = b.x; X[o + 1] = b.y; X[o + 2] = b.a; X[o + 3] = b.c; X[o + 4] = b.s; }
      for (let it = 0; it < this.posIters; it++) {
        let minSep = 0;
        for (let k = 0; k < na; k++) {
          const h = k * 4, r = k * RS, mA = R[r + 11], mB = R[r + 12]; if (mA === 0 && mB === 0) continue;
          const a = I[h], b = I[h + 1], np = I[h + 3] & 3, iA = R[r + 13], iB = R[r + 14], refA = R[r + 19] === 1, ref = refA ? a : b, inc = refA ? b : a;
          const rc = X[ref + 3], rs = X[ref + 4], ic = X[inc + 3], is = X[inc + 4], lnx = R[r + 15], lny = R[r + 16], lpx = R[r + 17], lpy = R[r + 18];
          let ta = false;
          for (let m = 0, p = I[h + 2]; m < np; m++, p += PS) {
            let nx = lnx * rc - lny * rs, ny = lnx * rs + lny * rc;
            const lix = P[p + 9], liy = P[p + 10];
            const ppx = X[ref] + lpx * rc - lpy * rs, ppy = X[ref + 1] + lpx * rs + lpy * rc;
            const cx = X[inc] + lix * ic - liy * is, cy = X[inc + 1] + lix * is + liy * ic;
            const sep = (cx - ppx) * nx + (cy - ppy) * ny;
            if (!refA) { nx = -nx; ny = -ny; }
            if (sep < minSep) minSep = sep;
            let C = bg * (sep + slop); if (C >= 0) continue; if (C < -maxC) C = -maxC;
            const rax = cx - X[a], ray = cy - X[a + 1], rbx = cx - X[b], rby = cy - X[b + 1];
            const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
            const K = mA + mB + iA * rnA * rnA + iB * rnB * rnB, imp = K > 0 ? -C / K : 0, Px = imp * nx, Py = imp * ny;
            X[a] -= mA * Px; X[a + 1] -= mA * Py; X[a + 2] -= iA * (rax * Py - ray * Px);
            X[b] += mB * Px; X[b + 1] += mB * Py; X[b + 2] += iB * (rbx * Py - rby * Px);
            ta = true;
          }
          if (ta) { if (iA !== 0) { X[a + 3] = Math.cos(X[a + 2]); X[a + 4] = Math.sin(X[a + 2]); } if (iB !== 0) { X[b + 3] = Math.cos(X[b + 2]); X[b + 4] = Math.sin(X[b + 2]); } }
        }
        if (minSep > -slop * 3) break;
      }
      for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.type !== DYNAMIC || !b.awake) continue; const o = i * 5; b.x = X[o]; b.y = X[o + 1]; b.a = X[o + 2]; }
    }
    _post(dt) {
      for (const b of this.bodies) { b.impX = 0; b.impY = 0; b.impAbs = 0; b.touch.length = 0; }
      const ev = this.events;
      for (const arb of this.active) {
        const a = arb.A.body, b = arb.B.body;
        let tot = 0, any = false;
        for (const p of arb.pts) {
          if (p.sep > 0.5 && p.Pn === 0) continue;
          any = true;
          tot += p.Pn;
          const ix = p.Pn * arb.nx + p.Pt * arb.ny, iy = p.Pn * arb.ny - p.Pt * arb.nx;
          // impulse on B is +I, on A is -I
          b.impX += ix; b.impY += iy; b.impAbs += p.Pn;
          a.impX -= ix; a.impY -= iy; a.impAbs += p.Pn;
          if (p.isNew && p.vn0 < -40) ev.push({ type: 'impact', x: p.x, y: p.y, speed: -p.vn0, imp: p.Pn, A: arb.A, B: arb.B });
          p.isNew = false;
        }
        if (any) { arb.touching = true; a.touch.push(arb); b.touch.push(arb); arb.imp = tot; } else { arb.touching = false; arb.imp = 0; }
      }
      // island sleeping: bodies joined by contacts sleep together once every one of them has been still;
      // an island touching a moving kinematic body or a conveyor stays awake
      const ls = this.sleepLin * this.sleepLin, B = this.bodies, n = B.length;
      UF = grow(UF, n); GM = grow(GM, n); GB = grow(GB, n);
      const U = UF, find = (i) => { while (U[i] !== i) { U[i] = U[U[i]]; i = U[i]; } return i; };
      for (let i = 0; i < n; i++) {
        const b = B[i]; b._ord = i; U[i] = -1;
        if (b.type !== DYNAMIC || !b.awake) continue;
        U[i] = i; b._block = false;
        const still = b.canSleep && b.vx * b.vx + b.vy * b.vy < ls && Math.abs(b.w) < this.sleepAng;
        b.sleepT = still ? b.sleepT + dt : 0;
      }
      const act = this.active;
      for (let k = 0; k < act.length; k++) {
        const arb = act[k]; if (!arb.touching) continue;
        const a = arb.A.body, b = arb.B.body;
        const da = a.type === DYNAMIC && a.awake, db = b.type === DYNAMIC && b.awake;
        if (da && db && U[a._ord] >= 0 && U[b._ord] >= 0) { const ra = find(a._ord), rb = find(b._ord); if (ra !== rb) U[ra] = rb; }
        const svA = arb.A.surfaceVel, svB = arb.B.surfaceVel, sv = (svA && (svA.x || svA.y)) || (svB && (svB.x || svB.y));   // a stopped feeder does not keep rocks awake
        // a moving kinematic body (the swing jaw) or a running conveyor wakes whatever sleeps against it
        const kb = b.type === KINEMATIC && moves(b), ka = a.type === KINEMATIC && moves(a);
        if (a.type === DYNAMIC && !a.awake && (kb || sv)) { a.awake = true; a.sleepT = 0; }
        if (b.type === DYNAMIC && !b.awake && (ka || sv)) { b.awake = true; b.sleepT = 0; }
        if (da && (sv || kb)) a._block = true;
        if (db && (sv || ka)) b._block = true;
      }
      for (let i = 0; i < n; i++) { GM[i] = Infinity; GB[i] = 0; }
      for (let i = 0; i < n; i++) if (U[i] >= 0) { const r = find(i), b = B[i]; if (b.sleepT < GM[r]) GM[r] = b.sleepT; if (b._block || !b.canSleep) GB[r] = 1; }
      for (let i = 0; i < n; i++) if (U[i] >= 0) { const r = find(i); if (GB[r] || GM[r] < this.sleepTime) continue; const b = B[i]; b.awake = false; b.vx = b.vy = b.w = 0; }
    }

    // ---------- queries ----------
    pointQuery(x, y, filter) {
      const out = [];
      for (const s of this.proxies) {
        const a = s.aabb; if (x < a.x0 || x > a.x1 || y < a.y0 || y > a.y1) continue;
        if (filter && !filter(s)) continue;
        if (s.body.dirty) { const b = s.body; b.c = Math.cos(b.a); b.s = Math.sin(b.a); updateShape(s, 0); }
        if (Poly.contains(s.wv, x, y)) out.push(s);
      }
      return out;
    }
    // first hit along the segment (Cyrus–Beck against each convex shape)
    rayCast(x1, y1, x2, y2, filter) {
      let best = null, bt = 1;
      const dx = x2 - x1, dy = y2 - y1;
      const mnx = Math.min(x1, x2), mxx = Math.max(x1, x2), mny = Math.min(y1, y2), mxy = Math.max(y1, y2);
      for (const s of this.proxies) {
        const a = s.aabb; if (mxx < a.x0 || mnx > a.x1 || mxy < a.y0 || mny > a.y1) continue;
        if (filter && !filter(s)) continue;
        let tE = 0, tL = bt, en = null;
        const v = s.wv, n = s.wn;
        let ok = true;
        for (let i = 0; i < v.length; i++) {
          const num = n[i].x * (v[i].x - x1) + n[i].y * (v[i].y - y1), den = n[i].x * dx + n[i].y * dy;
          if (den === 0) { if (num < 0) { ok = false; break; } continue; }
          const t = num / den;
          if (den < 0) { if (t > tE) { tE = t; en = n[i]; } } else { if (t < tL) tL = t; }
          if (tE > tL) { ok = false; break; }
        }
        if (ok && en && tE < bt) { bt = tE; best = { shape: s, t: tE, x: x1 + dx * tE, y: y1 + dy * tE, nx: en.x, ny: en.y }; }
      }
      return best;
    }
    // shapes whose aabb overlaps
    queryAABB(x0, y0, x1, y1, filter) {
      const out = [];
      for (const s of this.proxies) { const a = s.aabb; if (x1 < a.x0 || x0 > a.x1 || y1 < a.y0 || y0 > a.y1) continue; if (!filter || filter(s)) out.push(s); }
      return out;
    }
  }

  return { STATIC, DYNAMIC, KINEMATIC, Body, Shape, World, collide };
})();
