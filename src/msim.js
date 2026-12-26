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
   Only one such machine lives at a time: it lays out the shared
   Machine.G, and dispose() puts every number of it back.
   ============================================================ */
// A machine of a "line" lives on the weathered top of the quarry's own rock: the same stone, but weaker the harder it is.
// It keeps the name, look and weight of the rock, and MATS itself is never touched.
const weathered = (() => { const c = {}; return (m) => c[m.key] || (c[m.key] = Object.assign({}, m, { is50: Math.min(m.is50, 2.4 + m.is50 * 0.22), wi: Math.min(m.wi, 12) })); })();

class MachineSim extends Sim {
  // (what must happen before Sim lays out its jaw: the last machine is taken down, Machine.G remembered, and the save copied,
  // since the jaw's own build writes to it)
  static prep(s) {
    if (MachineSim.live) MachineSim.live.dispose();
    const G = Machine.G; MachineSim.G0 = JSON.stringify(G);
    return { seed: s.seed, day: s.day, company: s.company, quarry: s.quarry, cos: s.cos, tier: 1, css: 100, strip: true, feedLv: 3, up: { loader: 1, dust: !!(s.up && s.up.dust) } };
  }
  constructor(save, opt = {}) {
    super(MachineSim.prep(save), opt); this.src = save; this.feed = opt.feed || null; this.plant = new Set(Array.isArray(opt.plant) ? opt.plant : opt.plant instanceof Set ? opt.plant : []); this.G0 = MachineSim.G0; MachineSim.live = this;
    const W = this.world, G = Machine.G, mod = this.mod = opt.machine;
    for (const b of W.bodies.slice()) W.remove(b);                    // (the jaw that Sim built)
    const T = this.tier = mod.T; this.mmpx = T.mmpx; this.W = T.slices; this.TLm = TL * T.slices;
    this.g = 9810 / this.mmpx; W.gy = this.g; this.beltV = (T.beltV || 1500) / this.mmpx; W.sleepLin = 12 / this.mmpx;
    this.health = 1; this.rocks.length = 0; this.parts.length = 0; this._st = null; this.fx.length = 0;
    this.m = { pendingJ: 0, state: 'stop', w: 0, w0: 1, theta: 0, amps: 0, power: 0, Prated: T.kw * 1000, heat: 0, stallT: 0, block: 0, beltSlip: 0, feedV: 0, timer: 0 };
    const S = this.set = Object.assign({ feed: 200, auto: true }, mod.defaults), o = opt.set && typeof opt.set === 'object' ? opt.set : {};
    for (const [id, lo, hi] of mod.sliders) if (Number.isFinite(o[id])) S[id] = clamp(o[id], lo, hi); if (typeof o.auto === 'boolean') S.auto = o.auto;
    this.dep = Object.entries(typeof Career !== 'undefined' && Career.deposit ? Career.deposit(save) : { gneis: 1 }).filter(([k]) => MATS[k] && !MATS[k].soil && !MATS[k].steel); if (!this.dep.length) this.dep = [['gneis', 1]];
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
    mod.build(this, o);
    // it is running when the player comes to it, with a load on the feeder, unless he had stopped it
    this.gs = 0.7; this.zone = 0; this.jam = null; this.fin = null; this.hands = 0; this.freed = 0; this.crewN = 0; this.slowT = 0; this.camZ = 0.7; this.jamDue = 20 + this.rng() * 14; this.steelDue = 75 + this.rng() * 60; this.avgLoad = 0.5; this.lv = 0; this.deck = 0;
    if (o.on !== false) { M.state = 'run'; M.w = (M.wR || 1) * 0.9; M.starting = false; }
    this._feeding = true; const c = this.batch(0.7); this.preload(c); this._feeding = false;
    { let k = 1e9; const w = F.x1 - F.x0, h = F.y1 - F.y0; for (const b of this.rocks) k = Math.min(k, b.x - b.rock.rad - F.x0); k = Math.max(0, k - 40); for (const b of this.rocks) { b.x -= k; b.y -= k * h / w; } for (const p of this.parts) if (p.x - k > F.x0 + 10) { p.x -= k; p.y -= k * h / w; } }   // (its front stones close to the lip)
  }
  // everything this machine changed outside itself is put back
  dispose() {
    if (this.gone) return; this.gone = true; const G = Machine.G, o = JSON.parse(this.G0);
    for (const k in G) if (!(k in o)) delete G[k];
    for (const k in o) if (G[k] && typeof G[k] === 'object') { for (const q in G[k]) if (!(q in o[k])) delete G[k][q]; Object.assign(G[k], o[k]); } else G[k] = o[k];
    if (MachineSim.live === this) MachineSim.live = null; if (this.onGone) this.onGone(); this.listeners.length = 0;
  }
  rock() { let t = 0; for (const [, w] of this.dep) t += w; let r = this.rng() * t; for (const [k, w] of this.dep) if ((r -= w) <= 0) { return this.mod.soft ? weathered(MATS[k]) : MATS[k]; } return this.mod.soft ? weathered(MATS[this.dep[0][0]]) : MATS[this.dep[0][0]]; }
  // the operator's tools (hand.js): the machine's own opening, if it has said where it is
  get hand() { return this._hand !== undefined ? this._hand : this._hand = this.mod && this.mod.hand ? this.mod.hand(this) : null; }
  // ---------- feed ----------
  batch(part = 1, big = 1) {
    const T = this.tier, items = [], mat = this.rock(), [lo, hi, x50] = Stone.fed(T.feedMm, this.feed).map(v => v * big); let a = 0;
    const want = part * T.loadA * (0.85 + 0.3 * this.rng()) * clamp(this.set.feed / 300, 0.7, 1.9);   // the faster the feeder, the more the driver brings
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
  dropSteel(dx = 60) {
    const F = Machine.G.FEED, p = Rocks.genSteelPoly(this.rng, this.mmpx), b = this.addRock(p, F.x0 + dx, F.y0 - 110 - (dx > 60 ? 130 : 0), this.rng() * TAU, MATS.steel, {});
    if (b) { b.vx = dx > 60 ? 0 : -300; b.w = dx > 60 ? 0 : 3; this.emit('steelIn'); } return b;
  }
  deliver(kg, mm, mat, src, toPile) {
    super.deliver(kg, mm, mat, src, toPile); if (mat.steel) { this.steelKg = (this.steelKg || 0) + kg; return; }
    this.outKg += kg; this._outAcc = (this._outAcc || 0) + kg; this.win[Sim.sieveBin(mm)] += kg; this.winKg += kg;
  }
  // every kilogram: what came in is in the plant or has gone out
  balance() {
        let inn = 0; for (const b of this.rocks) if (!b.rock.steel) inn += b.rock.mass;
    for (const p of this.parts) if (!p.mat.steel && (p.st === 0 || p.st === 1)) inn += p.kg; else if (!p.mat.steel && !p.counted && p.st < 4) inn += p.kg;
    const rej = this.rejKg || 0; return { fed: this.fedKg, inside: inn, out: this.outKg + rej, rej, err: this.fedKg - inn - this.outKg - rej };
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
    if (this.slowT > 0) { this.slowT -= dt; dt *= this.slowK; }
    this.time += dt; this.stepN++;
    const M = this.m, G = Machine.G, F = G.FEED, mod = this.mod;
    if (this.fitT > 0 && M.w < 0.4) { this.fitT -= dt; if (this.fitT <= 0) { this.fitDo(); this.fitDo = null; if (M.state === 'trip') { M.state = 'stop'; M.heat = 0; } if (this.fitRun) this.start(); } }
    this.jamStep(dt); mod.drive(this, dt);
    { const on = M.state === 'run' && M.feedOk && !this.stopFeed && !this.set.hold && !(this.feed && this.feed.empty), v = on ? this.set.feed / this.mmpx : 0, dx = F.x0 - F.x1, dy = F.y0 - F.y1, l = Math.hypot(dx, dy);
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
      if (r.up || r.held) continue;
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
    const T0 = this.tier; if (this.set.feed > 0 && !this.loader.busy && this.loader.cd <= 0 && this.stepN % 20 === 0 && this.deck < T0.loadA / this.mmpx ** 2 * (this.extra ? 1 : this.mod.deckK || 0.8) && this.feederRoom()) { this.callLoader(this.batch(this.extra ? 1.25 : 1, this.extra ? 1.35 : 1)); this.extra = false; }
    // meters: tonnes an hour over the last seconds, the size curve over the last ~20 s
    const k = 1 - Math.exp(-dt / 3); this.outRate += ((this._outAcc || 0) / dt - this.outRate) * k; this._outAcc = 0;
    if (this.stepN % 24 === 0) { this.run(dt); const f = Math.exp(-dt * 24 / 20); this.winKg = 0; for (let i = 0; i < 12; i++) this.winKg += this.win[i] *= f; }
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
  // ---------- what the game asks of a station (docs/STATIONS.md) ----------
  get tphNow() { return this.tph; }
  get load() { const T = this.tier; return this.m.state === 'run' ? this.m.amps / (T.kw * T.maxCurrent) : 0; }
  get level() { return clamp(this.lv || 0, 0, 1.2); }
  get good() { return this.gs; }
  steel() { return this.dropSteel(); }
  soundSim() { return this; }
  // pieces of the panel that are the same on every machine
  feedRow(lab, step) { const [id, lo, hi] = this.mod.sliders[0], S = this.set; return { id, lab, min: lo, max: hi, step, get: () => S.feed, set: (v) => { S.feed = clamp(v, lo, hi); S.auto = false; }, show: (v) => v < 1 ? 'Off' : `${Math.round(v)} mm/s`, auto: { get: () => S.auto, tog: () => { S.auto = !S.auto; return S.auto ? 'AUTO sets the feeder.' : 'You set the feeder yourself.'; } } }; }
  goBtn() { const m = this; return { t: () => m.m.state === 'run' ? 'Stop' : 'Start', small: () => m.fitT > 0 ? 'being fitted' : m.m.state === 'trip' ? 'tripped' : m.m.state === 'run' ? 'running' : 'stopped', cls: () => m.m.state === 'run' || m.fitT > 0 ? '' : 'green', on: () => { if (m.fitT > 0) return ['The fitters are still at work.', 'warn']; if (m.m.state === 'run') m.stop(); else if (!m.start()) return ['Give it a moment to cool down.', 'warn']; } }; }
  loadBtn() { return { t: 'Big load', small: () => this.extra ? 'on its way' : this.extraT > this.time ? `in ${Math.ceil(this.extraT - this.time)} s` : 'extra blocks', on: () => { if (this.extra || this.extraT > this.time) return ['The truck needs a moment more.', 'warn']; this.extra = true; this.extraT = this.time + 30; return 'A truck with big blocks is coming.'; } }; }
  slowBtn() { return { t: 'Slow motion', small: () => this.slowT > 0 ? 'on' : 'see it break', cls: () => this.slowT > 0 ? 'on' : '', on: () => { this.slow(this.slowT > 0 ? 0 : 6, 0.2); } }; }
  slow(sec, k) { this.slowT = sec; this.slowK = k; }
  // ---------- stone that gets stuck, and steel on the feeder: the player frees it with his own hands ----------
  // jam: { b: the stone, kind, mode, p: how far it has come (1 = free), t, x, y, a: where it sits }. The machine's own file says where
  // stone sticks (jamFind), how it moves while he works on it (jamPose) and what happens when it lets go (jamFree).
  // mode 'pull': pull or knock the stone · 'press': hold a finger on it · 'part': drag the part of the machine that holds it (grab).
  // The crew does it slowly if nobody else does.
  stick(b, kind, mode, say) {
    if (this.jam || !b || b.dead || b.rock.up) return; const r = b.rock; r.held = true; b.canSleep = false; if (!b.awake) b.wake(); b.gravityScale = 0; b.vx = b.vy = b.w = 0;
    this.jam = { b, kind, mode, say, p: 0, t: 0, x: b.x, y: b.y, a: b.a, knock: 0, dx: 0, dy: 0 }; this.jamN = (this.jamN || 0) + 1; this.emit('impact', { x: b.x, y: b.y, v: 6, m: 60, steel: true, mat: r.mat.key }); this.shake = Math.max(this.shake || 0, 4); this.tell('stuck', { kind });
  }
  loose() { const b = this.jam && this.jam.b; if (b && !b.dead) { b.gravityScale = 1; b.rock.held = false; b.rock.freeT = 0; } this.jam = null; this.jamDue = (this.set.auto ? 46 : 34) + this.rng() * 24; }
  jamStep(dt) {
    const M = this.m, J = this.jam, f = this.fin; this.steelStep(dt);
    if (!J) { if (M.state === 'run' && !M.starting && !(M.back > 0) && !(this.fitT > 0)) { this.jamDue -= dt; if (this.jamDue <= 0 && this.stepN % 6 === 0) this.mod.jamFind(this, clamp(1 + this.jamDue * 0.03, 0.6, 1)); } return; }
    const b = J.b; if (b.dead || !this.rocks.includes(b)) { this.loose(); return; } if (M.state !== 'run') return;   // (stopped or tripped: it stays where it is)
    J.t += dt; J.knock *= Math.exp(-dt * 9); const p0 = J.p;
    if (f && f.on === 'jam') {
      if (J.mode === 'press') J.p += dt / 1.3; else { const l = Math.hypot(f.x - f.x0, f.y - f.y0); J.p = Math.max(J.p, Math.min(J.p + dt * 2.2, f.p0 + l / 150)); const k = Math.min(1, 34 / Math.max(1, l)); J.dx = (f.x - f.x0) * k; J.dy = (f.y - f.y0) * k; }
      if (this.rng() < dt * 9) this.emit('grind', { x: b.x, y: b.y, mass: 0.4 });
    } else { J.dx *= Math.exp(-dt * 10); J.dy *= Math.exp(-dt * 10); if (J.t > 5.5) { J.crew = true; J.p += dt / 4.5; if (this.rng() < dt * 1.6) { J.knock = 1; this.emit('sledge', { x: b.x, y: b.y, E: 120, mat: b.rock.mat.key }); } } }
    if (Math.floor(J.p * 3) > Math.floor(p0 * 3)) { this.emit('chip', { x: b.x, y: b.y, mass: 0.6, mat: b.rock.mat.key }); this.crackRock(b, this.rng() * TAU); }
    if (J.p >= 1) { const crew = !(f && f.on === 'jam') && J.crew && !J.hand; this.loose(); if (crew) this.crewN++; else { this.freed++; this.hands = 14; this.slow(0.5, 0.3); } this.mod.jamFree(this, J, crew); if (!b.dead) this.emit('dust', { x: b.x, y: b.y, amount: 1.5, mat: b.rock.mat.key }); this.shake = Math.max(this.shake || 0, crew ? 3 : 6); this.tell('freed', { kind: J.kind, hand: !crew }); if (f) f.on = 'done'; return; }
    this.mod.jamPose(this, J, dt); const n = J.knock * 7; b.x = J.x + J.ox + J.dx * 0.6 + (this.rng() - 0.5) * n; b.y = J.y + J.oy + J.dy * 0.6 + (this.rng() - 0.5) * n; b.a = J.a + (J.oa || 0); b.vx = b.vy = b.w = 0; b.dirty = true;
  }
  steelStep(dt) {
    const M = this.m, F = Machine.G.FEED; this.stopFeed = false; let s = this.scrap;
    if (!s) { if (M.state === 'run' && !M.starting && !this.jam && (this.steelDue -= dt) <= 0) { this.steelDue = 90 + this.rng() * 70; const b = this.dropSteel(330); if (b) this.scrap = { b, t: 0 }; } return; }
    const b = s.b; if (b.dead || !this.rocks.includes(b)) { this.scrap = null; return; }
    if (s.up) { s.up += dt; b.vx = 0; b.vy = -Math.min(900, 300 + s.up * 900); b.w = 1.2; if (b.y < F.y0 - 1100) { this.removeRock(b); this.scrap = null; this.steelOff = (this.steelOff || 0) + 1; } return; }
    if (b.x < F.x0 - 30) { this.scrap = null; return; }   // it went in
    if (b.x > F.x0 + 44 || s.go) return;
    // the detector over the lip holds the feeder for a while: time enough to pick it off
    s.t += dt; s.seen = true; this.stopFeed = true; if (s.x === undefined) s.x = b.x; b.x = s.x; b.vx = b.w = 0; b.vy = clamp(b.vy, 0, 60); b.dirty = true; if (s.t < dt * 1.5) { this.emit('sparks', { x: b.x, y: b.y }); this.tell('steelSeen'); } if (s.t > 7) { if (this.set.auto) this.pick(false); else s.go = true; }
  }
  pick(hand) { const s = this.scrap; if (!s || s.up) return; const b = s.b; s.up = 0.01; b.rock.up = true; b.mask = 0; b.cat = 0; b.gravityScale = 0; if (!b.awake) b.wake(); this.emit('magnet', { x: b.x, y: b.y }); this.emit('chain', { x: b.x, y: b.y }); if (hand) { this.hands = 14; this.freed++; } this.tell('steelOff', { hand }); }
  // ---------- problems, for the plant's own list (docs/PLANT.md) ----------
  // what is wrong just now, and where; and the same thing made to happen, when the player comes to a machine that had called
  tipNow() { const j = this.jamTip(); if (j) return j[0]; const D = typeof Stations !== 'undefined' && Stations.get(this.mod.T.id); return D ? D.ui.tip(this)[0] : ''; }
  get problem() {
    const J = this.jam, s = this.scrap, M = this.m, h = this.mod.home, at = (kind, x, y, text) => ({ kind, x, y, text: text || this.tipNow() });
    if (this.fitT > 0) return null; if (M.state === 'trip') return at('trip', 330, 560); if (J) return at(J.kind, J.b.x, J.b.y, J.say); if (s && s.seen && !s.up) return at('steel', s.b.x, s.b.y);
    if (M.state === 'run' && this.mod.worn(this) > 0.95) return at('worn', 330, 560); void h; return null;
  }
  cause(kind) {
    const M = this.m, F = Machine.G.FEED; if (this.problem) return false; if (M.state !== 'run') { M.state = 'run'; M.w = Math.max(M.w, (M.wR || 1) * 0.9); } M.starting = false; M.back = 0;
    if (kind === 'steel') { const b = this.dropSteel(30); if (!b) return false; b.y = F.y0 - b.rock.rad * 0.8; b.vx = b.vy = b.w = 0; this.scrap = { b, t: 0 }; this.stepN++; this.steelStep(1 / 120); return true; }
    if (kind === 'trip') { this.trip('heat'); M.timer = 0.5; return true; }
    if (kind === 'worn') { this.mod.wearOut(this); return true; }
    const c = this.mod.sticky(this, kind); if (!c) return false; let b = null, q = 140; for (const r of this.rocks) { const d = Math.hypot(r.x - c.x, r.y - c.y); if (r.rock.De > c.De * 0.75 && r.rock.De < c.De * 1.3 && !r.rock.steel && !r.rock.mat.soil && !r.rock.passed && d < q) { q = d; b = r; } }
    if (!b) { for (const r of this.rocks.slice()) if (!r.rock.steel && !r.rock.passed && Math.hypot(r.x - c.x, r.y - c.y) < c.De / this.mmpx * 0.45 + r.rock.rad * 0.6) { this.fedKg -= r.rock.mass; this.removeRock(r); } b = this.block(c.De, c.x, c.y); }
    if (!b) return false; this.jam = null; b.x = c.x; b.y = c.y; this.mod.jamAt(this, kind, b); return !!this.jam;
  }
  // a stone of the quarry put down at a place (it counts as fed)
  block(De, x, y, mat = this.rock()) { const fol = this.rng() * Math.PI, s = this._src; this._src = 'blast'; const b = this.addRock(Rocks.genBlockPoly(De / 2 / this.mmpx, mat, this.rng, fol), x, y, this.rng() * TAU, mat, { fol }); this._src = s; return b; }
  // arriving at a machine that has been running all the time: stone in the chamber, on the belt and in the heap, the meters up
  settle() {
    const M = this.m, G = Machine.G, T = this.tier; if (this.settled) return; this.settled = true; if (M.state !== 'run') return; const mat = this.rock(), put = [], F = G.FEED, k = (F.y1 - F.y0) / (F.x1 - F.x0), f = Stone.fed(T.feedMm, this.feed); for (const b of this.rocks) put.push([b.x, b.y, b.rock.rad]);
    for (const z of [...this.mod.full, { n: 22, x0: F.x0 + 10, x1: F.x0 + (F.x1 - F.x0) * 0.62, y0: F.y0 - 230, y1: F.y0, mm: [f[0] * 1.2, f[1] * 0.85], ok: (x, y, r) => y < F.y0 + (x - F.x0) * k - r }]) for (let n = 0, i = 0; n < z.n && i < z.n * 9; i++) { const d = z.mm[0] + (z.mm[1] - z.mm[0]) * this.rng() ** 1.5, r = d / 2 / this.mmpx * 1.02, x = z.x0 + r + this.rng() * (z.x1 - z.x0 - 2 * r), y = z.y0 + this.rng() * (z.y1 - z.y0); if (z.ok && !z.ok(x, y, r) || put.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < (p[2] + r) ** 2)) continue; const b = this.block(d, x, y, mat); if (!b) continue; b.vy = z.vy || 0; put.push([x, y, r]); n++; }
    const st = this.stacker(), was = this._feeding; this._feeding = true; const q = T.goodTph * 0.8 / 3.6 / this.W, add = (st1, n, f) => { for (let i = 0; i < n; i++) { const m = this.mod.out; this.addPart(330, 1150, 0, 0, q * 0.034, m[0] + (m[1] - m[0]) * this.rng() ** 1.6, mat, true); const p = this.parts[this.parts.length - 1]; p.st = st1; f(p); } };
    add(1, 90, (p) => { p.x = G.BELT_X0 + 20 + this.rng() * 230; p.y = G.BELT_Y - p.r - this.rng() * 5; }); add(2, 150, (p) => { p.s = this.rng() * st.L; p.lift = -p.r - this.rng() * 5; p.x = st.p0.x + st.dir.x * p.s; p.y = st.p0.y + st.dir.y * p.s + p.lift; }); this._feeding = was;
    this.pileT = Math.max(this.pileT || 0, 90); this.outRate = q; if (this.set.auto) this.set.feed = Math.max(this.set.feed, 360); this.gs = 0.7; this.lv = 0.7; this.avgLoad = 0.7; this.jamDue = Math.max(this.jamDue, 18); this._quiet = true; for (let i = 0; i < 12; i++) this.step(1 / 120); this._quiet = false; this.fx.length = 0; this.shake = 0;
  }
  // a finger on the picture, in the units of the world; true: it was used, and the picture stays where it is
  tap(x, y, phase) {
    const J = this.jam, s = this.scrap, near = 40 / Math.max(0.12, this.camZ), f = this.fin;
    if (phase === 'down') {
      this.fin = null; if (s && s.seen && !s.up && Math.hypot(x - s.b.x, y - s.b.y) < s.b.rock.rad + near) { this.pick(true); this.fin = { on: 'done' }; return true; }
      if (!J || this.m.state !== 'run') return false; const on = Math.hypot(x - J.b.x, y - J.b.y) < J.b.rock.rad + near; if (!on && !(J.mode === 'part' && this.mod.grab(this, J, x, y, near))) return false;
      this.fin = { on: 'jam', x, y, x0: x, y0: y, p0: J.p }; J.hand = true; if (on) { J.p = Math.min(1, J.p + 0.2); this.fin.p0 = J.p; J.knock = 1; this.emit('sledge', { x: J.b.x, y: J.b.y, E: 260, mat: J.b.rock.mat.key }); } return true;
    }
    if (!f) return false; if (phase === 'move') { if (f.on === 'jam') { f.x = x; f.y = y; } return true; } if (phase === 'up') this.fin = null; return true;
  }
  jamTip() {
    const J = this.jam, s = this.scrap; if (this.fitT > 0) return ['The fitters are at work.', '']; if (this.m.state !== 'run') return null; if (J) return J.crew && !J.hand ? ['The crew is working on it. You are faster.', 'warn'] : [J.say, 'warn'];
    if (s && s.seen && !s.up && !s.go) return [this.set.auto ? 'Steel on the feeder! Tap it to lift it off.' : 'Steel on the feeder! Tap it before it goes in.', 'bad']; if (s && s.go) return ['The steel goes in!', 'bad']; return null;
  }
  // new wear parts: the fitters stop the machine, change them and start it again
  change(f, say) { const M = this.m; if (this.fitT > 0) return ['The fitters are still at work.', 'warn']; this.fitT = 4; this.fitRun = M.state !== 'stop'; this.fitDo = () => { f(); this.emit('repaired'); this.tell('note', { say }); }; if (M.state === 'run') this.stop(); return 'The fitters wait until it stands still.'; }
  voice() { return this.mod.sound(this); }
  settings() { const o = { auto: !!this.set.auto, on: this.m.state !== 'stop' || this.fitT > 0 && !!this.fitRun }; for (const [id] of this.mod.sliders) o[id] = +this.set[id].toFixed(2); return Object.assign(o, this.mod.keep(this)); }
  // how well it is run just now, how full it is, the feeder on AUTO, and a machine nobody is watching started again
  run(dt) {
    this.flow(dt * 24);
    const M = this.m, mod = this.mod, S = this.set, T = this.tier; this.lv = (this.lv || 0) + (mod.level(this) - (this.lv || 0)) * Math.min(1, dt * 24 * 1.5);
    const ok = M.state === 'run' && !M.starting && !(M.back > 0), out = clamp(this.tph / T.goodTph, 0, 1);
    const fill = clamp(this.lv / 0.65, 0, 1), good = clamp(0.5 * out + 0.25 * mod.quality(this) + 0.25 * fill + (this.hands > 0 ? 0.1 : 0), 0, 1); this.hands -= dt * 24;
    this.zone += ((ok && !this.jam && fill > 0.85 && out > 0.7 ? 1 : 0) - this.zone) * Math.min(1, dt * 24 * 0.8); if (this.zone > 0.6 && this.rng() < 0.45) this.emit('grind', { x: 330, y: 500, mass: 0.35 });   // (well fed: stone on stone all the time)
    this.gs += ((ok ? good * (1 - 0.5 * clamp((mod.worn(this) - 0.8) / 0.2, 0, 1)) * (this.jam ? 0.5 : 1) : 0) - this.gs) * (1 - Math.exp(-dt * 24 / (ok ? 4 : 1.2)));
    this.avgLoad = (this.avgLoad || 0) + (this.load - (this.avgLoad || 0)) * Math.min(1, dt * 24 / 3);
    if (!S.auto) { this.idle = 0; return; }
    if (ok && !(this.feed && this.feed.empty)) S.feed = clamp(S.feed + mod.auto(this) * dt * 24, mod.feedMin, mod.sliders[0][2]);
    this.idle = M.state === 'trip' ? (this.idle || 0) + dt * 24 : 0; if (this.idle > 9) { this.idle = 0; (mod.free || ((s) => s.start()))(this); }
  }
  // what lies on the feeder, and stones that have locked together in front of the opening: the feeder jolts them loose
  flow(dt) {
    const F = Machine.G.FEED, y0 = this.mod.lipY ?? -1e9, near = []; let a = 0, n = 0; for (const b of this.rocks) { const r = b.rock; if (r.passed || r.scroll) continue; if (b.x > F.x0) a += r.A; if (b.x < F.x0 - 40) { if (!r.inn) { r.inn = true; n++; } } else if (b.x < F.x0 + 260) near.push(b); }
    this.deck = a; if (n || !this.m.feedV || !near.length) { this.lockT = 0; return; } if (this.jam || this.stopFeed) return; this.lockT = (this.lockT || 0) + dt; if (this.lockT < (near.length < 3 ? 3.2 : 2.2)) return; const top = near.filter(b => b.y - b.rock.rad < y0 + 12 && b.x < F.x0 + 150).sort((a, b) => a.x - b.x)[0];
    if (top && top.rock.rad > 48 && !top.rock.steel && !top.rock.mat.soil && this.jamDue < 34 && this.mod.lock) { this.lockT = 0; this.mod.lock(this, top); return; }   // (a real one: his to pull loose)
    if (top) { top.vx = 520; top.vy = -260; }
    const k = Math.min(2, 0.6 + (this.lockT - 2.2) * 0.4); this.jolts = (this.jolts || 0) + 1;
    for (const b of near) { b.wake(); b.vy -= (40 + this.rng() * 150) * k; b.vx += (b.y < y0 ? 150 : -170) * k * (0.5 + this.rng()); b.w += (this.rng() - 0.5) * 3 * k; }
  }
  start() { const M = this.m; if (this.fitT > 0) return false; if (M.state === 'stop' || (M.state === 'trip' && M.timer <= 0)) { if (this.mod.canStart && !this.mod.canStart(this)) return false; M.state = 'run'; M.heat = Math.min(M.heat, 0.4); M.stallT = 0; M.starting = true; this.emit('start'); return true; } return false; }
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
