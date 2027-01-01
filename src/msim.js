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
    return { seed: s.seed, day: s.day, company: s.company, quarry: s.quarry, cos: s.cos, tier: 1, css: 100, strip: true, feedLv: 3, up: { loader: isPrim(s.tier) ? truckFor(s) : 1, dust: !!(s.up && s.up.dust) } };
  }
  constructor(save, opt = {}) {
    super(MachineSim.prep(save), opt); this.src = save; this.face = opt.face || null; this.pile = this.face ? null : opt.pile || null;   // face: it stands where the jaw stands and eats rock from the face (docs/PRIMARY.md): { blast, truck, magnet, steel, carry, sortMm }
    this.feed = this.pile ? { top: this.pile.mm[1] } : opt.feed || null; this.plant = new Set(Array.isArray(opt.plant) ? opt.plant : opt.plant instanceof Set ? opt.plant : []); this.G0 = MachineSim.G0; MachineSim.live = this;
    const W = this.world, G = Machine.G, mod = this.mod = opt.machine;
    for (const b of W.bodies.slice()) W.remove(b);                    // (the jaw that Sim built)
    const T = this.tier = mod.T; this.mmpx = T.mmpx; this.W = T.slices; this.TLm = TL * T.slices;
    this.g = 9810 / this.mmpx; W.gy = this.g; this.beltV = (T.beltV || 1500) / this.mmpx; W.sleepLin = 12 / this.mmpx;
    this.health = 1; this.rocks.length = 0; this.parts.length = 0; this._st = null; this.fx.length = 0;
    this.m = { pendingJ: 0, state: 'stop', w: 0, w0: 1, theta: 0, amps: 0, power: 0, Prated: T.kw * 1000, heat: 0, stallT: 0, block: 0, beltSlip: 0, feedV: 0, timer: 0 };
    const S = this.set = Object.assign({ feed: 200, auto: true }, mod.defaults), o = opt.set && typeof opt.set === 'object' ? opt.set : {};
    for (const [id, lo, hi] of mod.sliders) if (Number.isFinite(o[id])) S[id] = clamp(o[id], lo, hi); if (typeof o.auto === 'boolean') S.auto = o.auto;
    this.want = {}; this.feedWant = S.feed; this.kit = opt.kit; if (!this.kit.auto && !Number.isFinite(o.feed)) S.feed = mod.bareFeed; if (!this.kit.vfd) S.feed = this.nearStep(S.feed);
    this.dep = Object.entries(typeof Career !== 'undefined' && Career.deposit ? Career.deposit(save) : { gneis: 1 }).filter(([k]) => MATS[k] && !MATS[k].soil && !MATS[k].steel); if (!this.dep.length) this.dep = [['gneis', 1]];
    this.leaks = 0; this.fedKg = 0; this.prodKg = 0; this.outRate = 0; this.feedRate = 0; this.win = new Float64Array(12); this.winKg = 0; this.breaks = 0; this.tops = [];
    mod.layout(G);
    const F = G.FEED, L = T.feeder / this.mmpx; F.x1 = Math.round(F.x0 + L); F.y1 = Math.round(F.y0 - Math.tan(4 * Math.PI / 180) * L);
    const M = this.m, q = (...p) => p.map(([x, y]) => ({ x, y }));
    const fd = new Phys.Body(Phys.STATIC); fd.tag = 'feeder';
    M.feedDeck = fd.addShape(q([F.x0, F.y0], [F.x1, F.y1], [F.x1, F.y1 + 90], [F.x0, F.y0 + 90]), { friction: 0.62, restitution: 0.08, surfaceVel: { x: 0, y: 0 }, tag: 'feeder' });
    W.add(fd); M.feeder = fd; Machine.backPlate(W, F);
    const ch = new Phys.Body(Phys.STATIC); ch.tag = 'chute';
    ch.addShape(q([G.BELT_X1, 1096], [G.BELT_X1 + 16, 1096], [G.BELT_X1 + 16, G.BELT_Y + 2], [G.BELT_X1, G.BELT_Y + 2]), { friction: 0.4 });
    M.beltShape = ch.addShape(q([G.BELT_X0 - 20, G.BELT_Y], [G.BELT_X1 + 20, G.BELT_Y], [G.BELT_X1 + 20, G.BELT_Y + 30], [G.BELT_X0 - 20, G.BELT_Y + 30]), { friction: 0.85, restitution: 0.05, surfaceVel: { x: -this.beltV, y: 0 }, tag: 'belt' });
    W.add(ch); M.chute = ch;
    mod.build(this, o); Object.assign(this.D, { fedKg: 0, madeKg: 0, spillKg: 0, loads: 0 }); this.grade = new Float64Array(7); this._took = 0; if (this.pile) this.forceSoil = 1e-4;   // (stone from his own piles is screened: no soil)
    // it is running when the player comes to it, with a load on the feeder, unless he had stopped it
    this.gs = 0.7; this.zone = 0; this.jam = null; this.fin = null; this.hands = 0; this.freed = 0; this.crewN = 0; this.slowT = 0; this.camZ = 0.7; this.jamDue = 1e9;   // (no clock makes a stone stick: only a test asks for one with 0)
    this.steelDue = mod.real ? 1e9 : 75 + this.rng() * 60; this.avgLoad = 0.5; this.lv = 0; this.deck = 0;
    if (o.on !== false) { M.state = 'run'; M.w = (M.wR || 1) * 0.9; M.starting = false; }
    this._feeding = true; const c = this.face ? this.carryLoad(this.face.carry || 0) : this.batch(0.7); this.preload(c); this._feeding = false; if (this.face) { this.steelDue = 1e9; this.haul = Sim.haulTime(save); this.grade12 = new Float64Array(12); this.byMat = {}; }
    { let k = 1e9; const w = F.x1 - F.x0, h = F.y1 - F.y0; for (const b of this.rocks) k = Math.min(k, b.x - b.rock.rad - F.x0); k = Math.max(0, k - 40); for (const b of this.rocks) { b.x -= k; b.y -= k * h / w; } for (const p of this.parts) if (p.x - k > F.x0 + 10) { p.x -= k; p.y -= k * h / w; } }   // (its front stones close to the lip)
  }
  // everything this machine changed outside itself is put back
  dispose() {
    if (this.gone) return; this.gone = true; const G = Machine.G, o = JSON.parse(this.G0);
    for (const k in G) if (!(k in o)) delete G[k];
    for (const k in o) if (G[k] && typeof G[k] === 'object') { for (const q in G[k]) if (!(q in o[k])) delete G[k][q]; Object.assign(G[k], o[k]); } else G[k] = o[k];
    if (MachineSim.live === this) MachineSim.live = null; if (this.onGone) this.onGone(); this.listeners.length = 0;
  }
  rock() { let t = 0; for (const [, w] of this.dep) t += w; let r = this.rng() * t; for (const [k, w] of this.dep) if ((r -= w) <= 0) { return this.mod.soft && !this.face && !this.pile ? weathered(MATS[k]) : MATS[k]; } return this.mod.soft && !this.face && !this.pile ? weathered(MATS[this.dep[0][0]]) : MATS[this.dep[0][0]]; }
  // the operator's tools (hand.js): the machine's own opening, if it has said where it is
  // ---------- feed ----------
  // rock from the face: how coarse goes by the blast plan, how much by the truck he owns. The grapple sorts out blocks before they come
  blockMm() { const B = this.face.blast || {}, n = B.n || 1.4, x50 = 260 * Math.pow(B.f || 1, 0.35); return clamp(x50 / Math.pow(Math.LN2, 1 / n) * Math.pow(-Math.log(1 - this.rng() * 0.999), 1 / n), 120, Math.max(400, B.maxMm || 1336)); }
  shot(area) { const L = []; let a = 0; while (a < area && L.length < 60) { const mm = this.blockMm(); if (mm >= (this.face.sortMm || Infinity)) { this.D.armourT = (this.D.armourT || 0) + 2.7 * 0.55 * Math.pow(mm / 1000, 3); a += 4e4; continue; } if (L.length > 3 && mm * mm > (area - a) * 1.6) { a += 3e4; continue; } if (mm > this.tier.feed) this.D.big = (this.D.big || 0) + 1; L.push({ mm, mat: this.rock() }); a += mm * mm; } return L; }
  carryLoad(t) { const L = []; let kg = t * 1000 / this.K; while (kg > 60 && L.length < 70) { const mm = Math.min(600, this.blockMm()); L.push({ mm, mat: this.rock() }); kg -= Math.pow(mm / 1000, 3) * 0.3 * 2700; } return L; }
  batch(part = 1, big = 1) {
    if (this.face) return this.shot(this.tier.loadA * [0.3, 0.5, 0.75, 1][clamp(this.face.truck ?? 3, 0, 3)]);
    const T = this.tier, items = [], mat = this.rock(), [lo, hi, x50] = Stone.fed(T.feedMm, this.feed).map(v => v * big); let a = 0;
    const want = part * T.loadA * (0.85 + 0.3 * this.rng()) * clamp(this.set.feed / 300, 0.7, 1.9);   // the faster the feeder, the more the driver brings
    while (a < want && items.length < (this.mod.loadN || 60)) { const x = clamp(x50 * Math.pow(-Math.log(1 - this.rng() * 0.999) / Math.LN2, 1 / 1.7), lo, hi); items.push({ mm: x, mat }); a += x * x; }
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
  // ---------- a shift from the player's own piles (docs/CONE-SHIFT.md): the same accounts as the cone keeps ----------
  // pile: { mm: [lo, hi], left: tonnes }, the game's own object, counted down here. D.fedKg, D.madeKg and grading() are the real tonnes of the shift
  get K() { return this.TLm; }
  take() { const kg = this.fedKg * this.K, d = kg - this._took; if (!(d > 0)) return; this._took = kg; this.D.fedKg = kg; if (this.pile) { this.pile.left = Math.max(0, this.pile.left - d / 1000); this.feed = { top: this.pile.mm[1] }; if (!(this.pile.left > 1e-6)) this.noPile(); } }
  noPile() { if (!this._empty) { this._empty = true; this.tell('pileEmpty'); } }
  leftKg() { return this.balance().inside * this.K; }
  grading() { return this.face ? { t: Array.from(this.grade12, v => v / 1000), total: this.D.madeKg / 1000 } : { mm: [4, 8, 16, 32, 63, 120], t: Array.from(this.grade, v => v / 1000), total: this.D.madeKg / 1000 }; }
  // may a truck come? With feed control it comes by itself; without, only when the player sends for it
  mayLoad() { if (this.face) { if (this.set.auto && this.kit.auto) return true; const c = this.called; this.called = false; return !!c; } if (!this.pile) return true; if (!(this.pile.left > 1e-6)) { this.noPile(); return false; } if (this.set.auto && this.kit.auto) return true; const c = this.called; this.called = false; return !!c; }
  // what lies on the ground beside the feeder goes up again with this load: it was counted when it came the first time
  callLoader(items, steel) { let kg = this.outKg || 0, n = 0; for (const b of this.rocks) if (b.rock.down && n++ < 40 && !b.rock.steel) kg += b.rock.mass; const r = super.callLoader(items, steel); if (r !== false) this.fedKg -= kg; return r; }
  callLoad() { if (this.pile && !(this.pile.left > 1e-6)) { this.noPile(); return false; } if (this.loader.busy || this.called || this.face && this.loader.cd > 0) return false; this.called = true; return true; }
  tipIn(b) { super.tipIn(b); if (!b.rock.steel) { this.fedKg += b.rock.mass; b.rock.raw = true; } }
  updateLoader(dt) { this._feeding = true; const b = this._src; super.updateLoader(dt); this._src = b; this._feeding = false; }
  dropSteel(dx = 60) {
    const F = Machine.G.FEED, p = Rocks.genSteelPoly(this.rng, this.mmpx), b = this.addRock(p, F.x0 + dx, F.y0 - 110 - (dx > 60 ? 130 : 0), this.rng() * TAU, MATS.steel, {});
    if (b) { b.vx = dx > 60 ? 0 : -300; b.w = dx > 60 ? 0 : 3; this.emit('steelIn'); } return b;
  }
  deliver(kg, mm, mat, src, toPile) {
    if (this.pile && !mat.steel) mm = Math.min(mm, this.pile.mm[1]);   // (nothing comes out bigger than the pile it was fed from: a slab that slipped through was counted as shot rock)
    if (mat.steel && this.face && this.face.magnet) { this.D.scrap++; this.emit('magnet', { x: Machine.G.BELT_X0 + 60, y: Machine.G.BELT_Y - 60 }); return; }   // (his overband magnet hangs over this belt too)
    super.deliver(kg, mm, mat, src, toPile); if (mat.steel) { this.steelKg = (this.steelKg || 0) + kg; return; }
    if (this.face) { const d = kg * this.K; this.grade12[Sim.sieveBin(mm)] += d; this.byMat[mat.key] = (this.byMat[mat.key] || 0) + d; }
    { const d = kg * this.K; let g = 0; while (g < 6 && mm > [4, 8, 16, 32, 63, 120][g]) g++; this.grade[g] += d; this.D.madeKg += d; }
    this.prodKg += kg; this._outAcc = (this._outAcc || 0) + kg; this.win[Sim.sieveBin(mm)] += kg; this.winKg += kg;
  }
  // every kilogram: what came in is in the plant or has gone out
  balance() {
        let inn = 0; for (const b of this.rocks) if (!b.rock.steel) inn += b.rock.mass;
    for (const p of this.parts) if (!p.mat.steel && (p.st === 0 || p.st === 1)) inn += p.kg; else if (!p.mat.steel && !p.counted && p.st < 4) inn += p.kg;
    inn += this.outKg || 0; const rej = this.rejKg || 0; return { fed: this.fedKg, inside: inn, out: this.prodKg + rej, rej, err: this.fedKg - inn - this.prodKg - rej };   // (outKg, sim.js: the grit on the ground beside the feeder. It goes up with the next truck)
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
    if (this.fitT > 0 && M.w < 0.4) { this.fitT -= dt; if (this.fitT <= 0) { this.fitDo(); this.fitDo = null; this.over = null; if (M.state === 'trip') { M.state = 'stop'; M.heat = 0; } if (this.fitRun) this.start(); } }
    this.kitStep(dt); this.jamStep(dt); mod.drive(this, dt);
    { const on = M.state === 'run' && M.feedOk && !this.stopFeed && !this.set.hold && !(this.feed && this.feed.empty), v = on ? this.set.feed / this.mmpx * (mod.feedK || 1) : 0, dx = F.x0 - F.x1, dy = F.y0 - F.y1, l = Math.hypot(dx, dy);
      if (v && !M.feedV) for (const b of this.rocks) if (!b.awake && b.x > F.x0 - 80) { b.awake = true; b.sleepT = 0; }
      M.feedDeck.surfaceVel.x = v * dx / l; M.feedDeck.surfaceVel.y = v * dy / l; M.feedV = v; }
    for (const b of this.rocks) { b.canSleep = b.x > F.x0 && !b.rock.passed; if (!b.canSleep && !b.awake) b.wake(); }
    this.world.step(dt);
    for (const e of this.world.events) {
      const a = e.A.body, b = e.B.body, ra = a.rock, rb = b.rock; if (a.load || b.load) continue;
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
      if (r.out) { this.outside(b); continue; } if (r.up || r.held || r.slung) continue;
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
        else if (this.lift && this.lift.b === b) { /* on the chain */ }
        else if (mod.real) { this.leaks++; (this.leakAt || (this.leakAt = [])).push([b.x | 0, b.y | 0, r.De | 0]); this.outside(b); continue; }
        else { this.leaks++; (this.leakAt || (this.leakAt = [])).push([b.x | 0, b.y | 0, r.De | 0, b.vx | 0, b.vy | 0]); b.x = r.ix = mod.home.x; b.y = r.iy = mod.home.y; b.vx = b.vy = 0; }
      }
      // over the back or the side of the feeder: it falls to the ground, and goes up again with the next truck (as at the jaw)
      if (!r.passed && (b.x > F.x0 + 120 && b.y > F.y0 + 60 || b.x > F.x1 + 20 && b.y > F.y1 + 120)) { this.outside(b); continue; }
      if (r.passed && b.x < G.BELT_X0 + 10 && b.y > G.BELT_Y - 200) {
        this.removeRock(b); const sz = Sim.sieveSize(r.minW, r.De, r.th * this.mmpx);
        if (!r.steel) this.deliver(r.mass, sz, r.mat, 'rock', false); else this.deliver(r.mass, sz, r.mat);
        this.parts.push(this.rider(b, { src: 'rock', kg: r.mass, size: sz, c: r.steel ? '#5d656e' : r.mat.grav[1], counted: true }));
      } else if (b.y > 1420) { this.removeRock(b); this.deliver(r.mass, Sim.sieveSize(r.minW, r.De, r.th * this.mmpx), r.mat); }
    }
    if (this.stepN % 2 === 0) this.partStep(dt * 2);
    this.updateLoader(dt);
    const T0 = this.tier; if ((this.set.feed > 0 || mod.real && this.called) && !this.loader.busy && this.loader.cd <= 0 && this.stepN % 20 === 0 && this.deck < T0.loadA / this.mmpx ** 2 * (this.extra ? 1 : this.mod.deckK || 0.8) && this.feederRoom() && this.mayLoad()) { this.D.loads++; const L = this.batch(this.extra ? 1.25 : 1, this.extra ? 1.35 : 1); this.callLoader(L, this.face ? this.face.steel !== false && this.rng() < 0.03 : !!mod.real && !this.noSteel && this.rng() < 1 - (1 - MachineSim.STEEL) ** L.length);   // (at the face, a whole truck from the bench)
      this.extra = false; if (mod.real) this.called = false; }
    if (this.stepN % 24 === 0) this.take();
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
        const s = l && j < l.length ? l[j] : big[j - (l ? l.length : 0)], a = s.aabb; if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1 || s.off || s.body.sift) continue;
        const wv = s.wv, wn = s.wn; let best = -Infinity, bi = -1; for (let k = 0; k < wv.length; k++) { const d = wn[k].x * (p.x - wv[k].x) + wn[k].y * (p.y - wv[k].y); if (d > 0) { bi = -1; break; } if (d > best) { best = d; bi = k; } }
        if (bi < 0) continue;
        const nn = wn[bi], b = s.body; p.x += nn.x * (0.3 - best); p.y += nn.y * (0.3 - best);
        let sx = 0, sy = 0; if (b.type !== Phys.STATIC) { const v = b.velAt(p.x, p.y); sx = v.x; sy = v.y; } if (s.surfaceVel) { sx += s.surfaceVel.x; sy += s.surfaceVel.y; }
        const rx = p.vx - sx, ry = p.vy - sy, vn = rx * nn.x + ry * nn.y;
        if (vn < 0) { const tx = rx - vn * nn.x, ty = ry - vn * nn.y; p.vx = sx + tx * 0.8 - vn * nn.x * 0.2; p.vy = sy + ty * 0.8 - vn * nn.y * 0.2; }
      }
      if (!p.passed && (x0 < F.x0 || x0 < F.x0 + 90 && y0 > F.y0 + 40) && !mod.inside(this, p.x, p.y, 1)) { if (mod.inside(this, x0, y0, 1)) { p.x = x0; p.y = y0; p.vx *= -0.2; p.vy *= -0.2; } else if (mod.inside(this, p.x, p.y - 12, 1) || mod.inside(this, p.x, p.y - 26, 1)) { p.y -= 3; p.vy = Math.min(p.vy, 0); } else { this.outKg = (this.outKg || 0) + p.kg; P.splice(i, 1); continue; } }   // (pressed into the lip under it: it comes up again. Outside: it lies on the ground and goes up with the next load. Nothing is put back in the middle of the machine)
      if (!p.passed && p.x > F.x0 + 60 && p.y > F.y0 + (F.y1 - F.y0) * (p.x - F.x0) / (F.x1 - F.x0) + 100) { this.outKg = (this.outKg || 0) + p.kg; P.splice(i, 1); continue; }
      if (p.y > 1420) { this.deliver(p.kg, p.size, p.mat, p.src); P.splice(i, 1); }
    }
  }
  // ---------- what the game asks of a station (docs/STATIONS.md) ----------
  get tools() { return this.mod.tools || null; }   // the hand tools that have a use here (null: all three)
  get tphNow() { return this.tph; }
  get load() { const T = this.tier; return this.m.state === 'run' ? this.m.amps / (T.kw * T.maxCurrent) : 0; }
  get level() { return clamp(this.lv || 0, 0, 1.2); }
  get good() { return this.gs; }
  steel() { return this.dropSteel(); }
  soundSim() { return this; }
  // pieces of the panel that are the same on every machine
  feedRow(lab, step) { const [id, lo, hi] = this.mod.sliders[0], S = this.set; return { id, lab, min: lo, max: hi, step, get: () => S.feed, steps: this.kit.vfd ? null : MachineSim.STEPS, set: (v) => { this.setFeed(clamp(v, lo, hi), step); if (!this.pile && !this.face) S.auto = false; }, show: (v) => v < 1 ? 'Off' : `${Math.round(v)} mm/s`, auto: { get: () => S.auto, tog: () => { if (!this.kit.auto) return ['Feed control is not fitted. You set the feeder yourself.', 'warn']; S.auto = !S.auto; return this.pile || this.face ? S.auto ? 'The driver keeps coming. You set the feeder yourself.' : 'The driver waits. Tap Tip load for each load.' : S.auto ? 'AUTO sets the feeder.' : 'You set the feeder yourself.'; } } }; }
  goBtn() { const m = this; return { t: () => m.m.state === 'run' ? 'Stop' : 'Start', small: () => m.fitT > 0 ? 'being fitted' : m.m.state === 'trip' ? 'tripped' : m.m.state === 'run' ? 'running' : 'stopped', cls: () => m.m.state === 'run' || m.fitT > 0 ? '' : 'green', on: () => { if (m.fitT > 0) return ['The fitters are still at work.', 'warn']; if (m.clearing > 0) return ['Wait until it is empty.', 'warn']; if (m.m.state === 'run') m.stop(); else if (!m.start()) return m.over ? ['Get the stone in the ring loose first.', 'warn'] : Object.keys(m.want).length ? ['Wait until the gap is set.', 'warn'] : m.m.state === 'trip' && !m.kit.hydro && m.mod.reverse ? ['Press Reverse first, to let the stone go.', 'warn'] : ['Give it a moment to cool down.', 'warn']; } }; }
  loadBtn() { if (this.pile) return { t: 'Tip load', small: () => this.loader.busy || this.called ? 'on its way' : this.set.auto && this.kit.auto ? 'by itself' : 'dumper', cls: () => !(this.set.auto && this.kit.auto) && !this.loader.busy && !this.called && this.level < 0.15 ? 'call' : '', on: () => this.callLoad() ? 'The dumper is on its way.' : [this.pile.left > 1e-6 ? 'The dumper is on its way.' : 'The piles are used up.', 'warn'] };
    return { t: 'Big load', small: () => this.extra ? 'on its way' : this.extraT > this.time ? `in ${Math.ceil(this.extraT - this.time)} s` : 'extra blocks', on: () => { if (this.extra || this.extraT > this.time) return ['The truck needs a moment more.', 'warn']; this.extra = true; this.extraT = this.time + 30; return 'A truck with big blocks is coming.'; } }; }
  slowBtn() { return { t: 'Slow motion', small: () => this.slowT > 0 ? 'on' : 'see it break', cls: () => this.slowT > 0 ? 'on' : '', on: () => { this.slow(this.slowT > 0 ? 0 : 6, 0.2); } }; }
  slow(sec, k) { this.slowT = sec; this.slowK = k; }
  // ---------- stone that gets stuck, and steel on the feeder: the player frees it with his own hands ----------
  // jam: { b: the stone, kind, mode, p: how far it has come (1 = free), t, x, y, a: where it sits }. The machine's own file says where
  // stone sticks (jamFind), how it moves (jamPose) and what happens when it breaks loose (jamFree). It stays until somebody frees it with a tool.
  stick(b, kind, mode, say) {
    if (this.jam || !b || b.dead || b.rock.up) return; const r = b.rock; r.held = true; b.canSleep = false; if (!b.awake) b.wake(); b.gravityScale = 0; b.vx = b.vy = b.w = 0;
    if (Array.isArray(say)) say = say[this.kit.breaker ? 1 : 0]; void mode;
    this.jam = { b, kind, say, p: 0, t: 0, x: b.x, y: b.y, a: b.a, knock: 0, dx: 0, dy: 0 }; this.jamN = (this.jamN || 0) + 1; this.emit('impact', { x: b.x, y: b.y, v: 6, m: 60, steel: true, mat: r.mat.key }); this.shake = Math.max(this.shake || 0, 4); this.tell('stuck', { kind });
  }
  loose() { const b = this.jam && this.jam.b; if (b && !b.dead) { b.gravityScale = 1; b.rock.held = false; b.rock.freeT = 0; } this.jam = null; this.jamDue = 1e9; }
  jamStep(dt) {
    const M = this.m, J = this.jam; this.steelStep(dt); for (const b of this.rocks) if (b.rock.slung && !(this.lift && this.lift.b === b) && b.y > (this.mod.dropY ?? -1e9)) { b.rock.slung = 0; b.rock.up = false; b.mask = 0xFFFF; b.cat = 1; }   // (off the hook: it falls)
    if (!J) { if (M.state === 'run' && !M.starting && !(M.back > 0) && !(this.fitT > 0)) { if (this.stepN % 30 === 0) this.stillStep(); if (this.jamDue <= 0 && this.stepN % 6 === 0) this.mod.jamFind && this.mod.jamFind(this, 0.8); } return; }
    const b = J.b; if (b.dead || !this.rocks.includes(b)) { this.loose(); return; }
    if (J.free) { J.t += dt; J.x += (b.x - J.x) * Math.min(1, dt * 0.2); J.y += (b.y - J.y) * Math.min(1, dt * 0.2); if (b.rock.passed || Math.hypot(b.x - J.x, b.y - J.y) > 24) this.loose(); return; }
    if (J.kind === 'lump' && this.set.gap >= (J.g0 ?? (J.g0 = this.set.gap)) + 20) J.p = 1;   // (the apron was opened)
    if (J.p >= 1) { this.jamOut(true); return; } J.knock *= Math.exp(-dt * 9); if (M.state !== 'run') { if (this.mod.jamRest && !J.own) this.mod.jamRest(this, J, dt); if (!(this.pry && this.pry.b === b)) { const n = J.knock * 5; b.x = J.x + (J.ox || 0) + (this.rng() - 0.5) * n; b.y = J.y + (J.oy || 0) + (this.rng() - 0.5) * n; b.a = J.a + (J.oa || 0); } b.vx = b.vy = b.w = 0; b.dirty = true; return; }   // (stopped or tripped: it stays wedged where it is, also under the sledge, until somebody gets it loose)
    J.t += dt; if (J.own) { J.ox = -J.p * 20; J.oy = 0; } else this.mod.jamPose(this, J, dt); const n = J.knock * 7; b.x = J.x + J.ox + (this.rng() - 0.5) * n; b.y = J.y + J.oy + (this.rng() - 0.5) * n; b.a = J.a + (J.oa || 0); b.vx = b.vy = b.w = 0; b.dirty = true;
  }
  mark(b, kind) { let say = this.mod.says ? this.mod.says(kind, this) : ''; if (Array.isArray(say)) say = say[this.kit.breaker ? 1 : 0]; this.jam = { b, kind, say, free: 1, p: 0, t: 0, x: b.x, y: b.y, a: b.a, knock: 0, dx: 0, dy: 0 }; this.jamN = (this.jamN || 0) + 1; this.tell('stuck', { kind }); }
  get held() { return this.jam && !this.jam.free ? this.jam : null; }   // (only a test holds a stone)
  // Has a stone come to stand still where stones never do, in a machine that runs? It gets the advice, and nothing else: nothing holds it but the
  // stones and the steel round it, and it can let go by itself (Ørjan 31.12: it was held fast from then on, and the feeder stopped)
  stillStep() {
    if (!this.mod.stillAt) return; for (const b of this.rocks) {
      const r = b.rock, kind = !b.dead && !r.steel && !r.mat.soil && !r.held && !r.up && this.mod.stillAt(this, b); if (!kind) { b.still = null; continue; }
      const q = b.still; if (!q || Math.hypot(b.x - q.x, b.y - q.y) > 12) { b.still = { x: b.x, y: b.y, t: this.time }; continue; }
      if (this.time - q.t > 5) { b.still = null; this.mark(b, kind); return; }
    }
  }
  // it lets go. smash: it breaks, as the machine's own file has it
  jamOut(smash) { const J = this.jam, b = J.b; this.loose(); this.freed++; this.hands = 14; if (this.m.state === 'run') this.slow(0.5, 0.3); if (smash) this.mod.jamFree(this, J); if (!b.dead) this.emit('dust', { x: b.x, y: b.y, amount: 1.5, mat: b.rock.mat.key }); this.shake = Math.max(this.shake || 0, 6); this.tell('freed', { kind: J.kind, hand: true }); }
  // ---------- the jaw's tools at this machine (hand.js; docs/PLANT.md, C2) ----------
  get hand() {
    if (this._hand) return this._hand; if (!this.mod) return null; const m = this, F = Machine.G.FEED, D = this.mod.deep, no = (code, text) => ({ ok: false, why: code, text });
    return this._hand = Hand.box(m, {
      mouth: m.mod.mouth, bot: D[1], reach: 1e5, hang: () => -110, inMouth(b) { return !!m.mod.real && this.depth(b) > 1; }, sling: -1e9, inside: (x) => x < F.x0 + 20, blow: { x: m.mod.mouth.x1 + 300, y: -60, r: 1300, low: D[1], x0: -60 }, get running() { return m.m.state === 'run' || m.m.w > 0.4; },
      // 0 sticks up in the feed opening · 1 in the hopper over the moving parts · 2 between them
      depth: (b) => m.jam && m.jam.b === b ? { slab: 0, rider: 0, block: 1, lump: 2 }[m.jam.kind] : m.over && m.over.b === b && m.mod.overAt ? 2 : b.x > F.x0 && b.y < F.y0 + 60 ? 0 : b.y < D[0] ? 0 : b.y < D[1] ? 1 : 2,
      open(b) { return this.depth(b) === 0; },
      // may this tool be used on this stone, and if not: the jaw's own word for it (why) and a sentence for the player (text)
      can(tool, b) {
        const d = this.depth(b), out = b.x > F.x0 + 20 && b.y < F.y0 + 60;
        if (tool === 'sledge' || tool === 'breaker') return b.rock.steel ? no('steel', 'Steel does not break. Lift it off with the chain.') : d > (tool === 'breaker' ? 1 : 0) ? no('deep', this.running ? d > 1 ? 'Too far down. Stop the machine and use the pry bar.' : 'Too far down for the sledge. Stop the machine: pry bar or chain.' : d > 1 ? 'Too far down for the sledge. Use the pry bar.' : 'Too far down for the sledge. Use the pry bar or the chain.') : { ok: true };
        if (!out && this.running && !(tool === 'chain' && d === 0)) return no('running', m.m.state === 'run' ? 'Stop the machine first.' : 'Wait until it stands still.');
        if (tool === 'pry') return { ok: true };
        return d > 1 && !(m.mod.real && !this.running && !b.rock.steel && b.rock.De >= HandTools.BOLT_MM) ? no('deep', 'No room for a chain down there. Use the pry bar.') : { ok: true };   // (a stone big enough takes a lifting bolt instead: hand.js, liftStart)
      },
      // the stuck stone first, also under others; then the one under the finger
      pick(x, y) { const J = m.jam || m.over, near = (b, e) => Math.hypot(b.x - x, b.y - y) < b.rock.rad + e; if (J && near(J.b, 12)) return J.b; let best = null, d = 1e9; for (const b of m.rocks) { const q = Math.hypot(b.x - x, b.y - y) - b.rock.rad; if (!b.rock.passed && !b.rock.out && !b.rock.scroll && !b.rock.slung && q < 8 && q < d) { d = q; best = b; } } return best; },
      top(x) {
        const J = m.jam || m.over; let best = null; for (const b of m.rocks) { const r = b.rock; if (r.passed || r.out || r.scroll || r.slung || Math.abs(b.x - x) > r.rad) continue; const v = b.shapes[0].wv; let y = 1e9; for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; if ((p.x - x) * (q.x - x) <= 0 && p.x !== q.x) y = Math.min(y, p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x)); }
          if (y < 1e9 && (!best || J && b === J.b || y < best.y && !(J && best.b === J.b))) best = { b, x, y, nx: 0, ny: -1 }; } return best;
      },
      free(b, tool) {
        if (m.mod.real) { if (m.jam && m.jam.b === b) m.loose(); return; }   // (the tools do the work themselves: no push, and no stone goes through another)
        const r = b.rock, over = m.over && m.over.b === b; if (m.scrap && m.scrap.b === b) m.scrap = null; if (m.jam && m.jam.b === b) m.jamOut(false); if (over) m.overDone();
        if (tool === 'chain') { r.slung = m.time + 0.01; r.up = true; if (m.mod.cover) { b.mask = 0xFFF3; b.wake(); return; } b.mask = 0; b.cat = 0; return; }   // (cover: the housing is opened, so steel and stone go up in front of it, and push aside the stones that lie on top)
        if (r.steel) return; r.eased = 1; b.wake(); b.w = 1.5; b.vy = -50; b.vx = b.x < 200 ? -30 : 30; m.crackRock(b, m.rng() * TAU); m.emit('chip', { x: b.x, y: b.y, mass: 0.6, mat: r.mat.key });   // (turned so that it is gripped, and cracked)
      },
      aside(b, L) { if (b.rock.steel) m.steelOff = (m.steelOff || 0) + 1; else m.rejKg = (m.rejKg || 0) + b.rock.mass; m.hands = 14; m.emit(b.rock.steel ? 'scrap' : 'setAside', { x: L.ax, y: L.ay, hoist: true }); }
    });
  }
  // the same functions as at the jaw, with what this machine allows
  sledgeCheck(x) { const tg = this.topHit(x); if (!tg) return { ok: false, why: 'none' }; const c = this.hand.can('sledge', tg.b); return c.ok || c.why === 'steel' ? { ok: true, tg } : { ok: false, why: this.hand.running && c.why === 'deep' ? 'running' : c.why, text: c.text, tg }; }
  pryStart(x, y) { const b = this.handPick(x, y); if (!b) return { ok: false, why: 'none' }; const c = this.hand.can('pry', b); return c.ok ? super.pryStart(x, y) : c; }
  liftStart(x, y) { const b = this.handPick(x, y); if (this.lift || !b) return super.liftStart(x, y); const c = this.hand.can('chain', b); if (!c.ok) return c; const q = super.liftStart(x, y); if (q.ok && this.mod.real) this.lift.hx = Math.max(b.x, Machine.G.FEED.x0 + 16 + b.rock.rad); return q; }   // (out of the inlet the block is drawn back over the feeder: over the inlet is the roof)
  // a blow on a stuck stone drives it towards breaking; any other stone cracks as at the jaw
  strike(b, x, y, E, kind) {
    if (this.mod.real) return this.hand.can(kind === 'breaker' ? 'breaker' : 'sledge', b).ok ? super.strike(b, x, y, E, kind) : 'none';   // (one crack that grows with every blow, as at the jaw)
    const J = this.jam && this.jam.b === b ? this.jam : this.over && this.over.b === b ? this.over : null; if (!J) return super.strike(b, x, y, E, kind); if (!this.hand.can(kind === 'breaker' ? 'breaker' : 'sledge', b).ok) return 'none';
    J.knock = 1; const p0 = J.p; J.p += (kind === 'breaker' ? 0.1 : 0.06 + E / 850) * clamp(260 / b.rock.De, 0.6, 1.2); this.shake = Math.max(this.shake || 0, 2 + E / 300); if (Math.floor(J.p * 3) > Math.floor(p0 * 3)) { this.crackRock(b, this.rng() * TAU); this.emit('chip', { x, y, mass: 0.6, mat: b.rock.mat.key }); } if (J.p < 1) return 'hit';
    if (J === this.over) { this.overDone(); this.shatter(b, 4, x, y, { fines: 0.03, kick: 130, spin: 4 }); } else { const s = J.kind === 'slab' || this.m.state !== 'run'; this.jamOut(!s); if (s) { this.emit('split', { x, y, mass: 40, mat: b.rock.mat.key }); this.shatter(b, 4, x, y, { fines: 0.03, kick: 140, spin: 5 }); } } return 'split';
  }
  steelStep(dt) {
    const M = this.m, F = Machine.G.FEED; this.stopFeed = false; let s = this.scrap; if (this.mod.real) { this.steelLies(F); return; }
    if (!s) { if (M.state === 'run' && !M.starting && !this.held && (this.steelDue -= dt * clamp(this.set.feed / 220, 0, 2)) <= 0) { this.steelDue = -130 * Math.log(1 - this.rng() * 0.98);   // (it comes with the stone: nothing fed, no steel)
      const b = this.dropSteel(this.kit.guard ? 330 : 560); if (b) this.scrap = { b, t: 0 }; } return; }
    const b = s.b; if (b.dead || !this.rocks.includes(b)) { this.scrap = null; return; }
    if (s.up) { s.up += dt; b.vx = 0; b.vy = -Math.min(900, 300 + s.up * 900); b.w = 1.2; if (b.y < F.y0 - 1100) { this.removeRock(b); this.scrap = null; this.steelOff = (this.steelOff || 0) + 1; } return; }
    if (b.x < F.x0 - 30) { this.scrap = null; return; }   // it went in
    if (!this.kit.guard && !s.seen && b.touch.length) { s.seen = true; this.emit('steelIn'); this.tell('steelSeen'); }   // (nobody holds the feeder: tap it on its way)
    if (b.x > F.x0 + 44 || s.go) return;
    // the detector over the lip holds the feeder for a while: time enough to pick it off
    if (!this.kit.guard) return;
    s.t += dt; s.seen = true; this.stopFeed = true; if (s.x === undefined) s.x = b.x; b.x = s.x; b.vx = b.w = 0; b.vy = clamp(b.vy, 0, 60); b.dirty = true; if (s.t < dt * 1.5) { this.emit('sparks', { x: b.x, y: b.y }); this.tell('steelSeen'); } if (s.t > 7) { if (!this.pile && (this.set.auto || !this.kit.auto)) this.pick(false); else s.go = true; }
  }
  // the impact crusher: the steel lies in the load like any other piece. The detector over the feeder, if he has it, stops the feeder until the piece is out
  // (as at the jaw); without it he has to see it himself. It comes off with the chain. Nothing holds it, nothing takes it for him
  steelLies(F) {
    const b = this.rocks.find(b => { const r = b.rock; return r.steel && !r.passed && !r.out && b.x > F.x0 - 10 && b.x < (this.kit.guard ? F.x0 + 190 + r.rad : F.x1) && !(this.lift && this.lift.b === b) && b.touch.length; });
    if (!b) { this.scrap = null; return; } if (!this.scrap || this.scrap.b !== b) { this.scrap = { b, t: 0, seen: true }; if (!b.rock.told) { b.rock.told = 1; if (this.kit.guard) this.emit('sparks', { x: b.x, y: b.y }); this.tell('steelSeen'); } }
    this.stopFeed = this.kit.guard && !b.rock.pass;
  }
  pick(hand) { const s = this.scrap; if (!s || s.up) return; const b = s.b; s.up = 0.01; b.rock.up = true; b.mask = 0; b.cat = 0; b.gravityScale = 0; if (!b.awake) b.wake(); this.emit('magnet', { x: b.x, y: b.y }); this.emit('chain', { x: b.x, y: b.y }); if (hand) { this.hands = 14; this.freed++; } this.tell('steelOff', { hand }); }
  // ---------- problems, for the plant's own list (docs/PLANT.md) ----------
  // what is wrong just now, and where; and the same thing made to happen, when the player comes to a machine that had called
  tipNow() { const j = this.jamTip(); if (j) return j[0]; const D = typeof Stations !== 'undefined' && Stations.get(this.mod.T.id); return D ? D.ui.tip(this)[0] : ''; }
  get problem() {
    const J = this.jam, s = this.scrap, M = this.m, h = this.mod.home, at = (kind, x, y, text) => ({ kind, x, y, text: text || this.tipNow() });
    if (this.fitT > 0) return null; if (M.state === 'trip') { if (this.over) { const q = this.over.b; return at('trip', q.x, q.y); } return at('trip', 330, 560); } if (J) return at(J.kind, J.b.x, J.b.y, J.say); if (s && s.seen && !s.up) return at('steel', s.b.x, s.b.y);
    if (M.state === 'run' && this.mod.worn(this) > 0.95) return at('worn', 330, 560); void h; return null;
  }
  cause(kind) {
    const M = this.m, F = Machine.G.FEED; if (this.problem) return false; if (M.state !== 'run') { M.state = 'run'; M.w = Math.max(M.w, (M.wR || 1) * 0.9); } M.starting = false; M.back = 0;
    if (kind === 'steel') { const b = this.dropSteel(30); if (!b) return false; b.y = F.y0 - b.rock.rad * 0.8; if (!this.kit.guard) { const k = 420 / (F.x1 - F.x0); b.x = F.x0 + 420; b.y = F.y0 + (F.y1 - F.y0) * k - b.rock.rad - 60; } b.vx = b.vy = b.w = 0; this.scrap = { b, t: 0, seen: !this.kit.guard }; this.stepN++; this.steelStep(1 / 120); return true; }
    if (kind === 'trip') { if (!this.kit.hydro && !this.mod.reverse && !this.biggest()) this.block(200, this.mod.home.x, this.mod.home.y); this.trip('heat'); M.timer = 0.5; return true; }
    if (kind === 'worn') { this.mod.wearOut(this); return true; }
    const c = this.mod.sticky && this.mod.sticky(this, kind); if (!c) return false; let b = null, q = 140; for (const r of this.rocks) { const d = Math.hypot(r.x - c.x, r.y - c.y); if (r.rock.De > c.De * 0.75 && r.rock.De < c.De * 1.3 && !r.rock.steel && !r.rock.mat.soil && !r.rock.passed && d < q) { q = d; b = r; } }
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
    if (this.mod.real) { const s = this.scrap; if (phase === 'down' && s && Math.hypot(x - s.b.x, y - s.b.y) < s.b.rock.rad + 40 / Math.max(0.12, this.camZ)) this.say('Lift the steel off with the chain.', 'warn'); return false; }
    const J = this.jam, s = this.scrap, near = 40 / Math.max(0.12, this.camZ), f = this.fin;
    if (phase === 'down') {
      this.fin = null; if (s && s.seen && !s.up && Math.hypot(x - s.b.x, y - s.b.y) < s.b.rock.rad + near) { this.pick(true); this.fin = { on: 'done' }; return true; }
      if (J && Math.hypot(x - J.b.x, y - J.b.y) < J.b.rock.rad + near) this.say(J.say, 'warn'); return false;
    }
    if (!f) return false; if (phase === 'move') return true; if (phase === 'up') this.fin = null; return true;
  }
  jamTip() {
    if (this.mod.real && this.scrap && !(this.fitT > 0) && !(this.hintT > 0)) return [this.kit.guard ? this.stopFeed ? 'Steel! The detector has stopped the feeder. Lift it out with the chain.' : 'The steel goes in!' : 'Steel on the feeder! Set Feeder to 0, and lift it off with the chain.', 'bad'];
    const J = this.jam, s = this.scrap; if (this.fitT > 0) return ['The fitters are at work.', '']; if (Object.keys(this.want).length) return ['Setting the gap by hand. Wait a moment.', '']; if (this.over) return [this.hand.depth(this.over.b) ? 'Overload! Pry the stone in the ring loose.' : 'Overload! Break the stone in the ring.', 'bad']; if (this.hintT > 0) return this.hint; if (this.m.state !== 'run') return null; if (J) return [J.say, 'warn'];
    if (s && s.seen && !s.up && !s.go) return [!this.pile && this.set.auto && this.kit.guard ? 'Steel on the feeder! Tap it to lift it off.' : 'Steel on the feeder! Tap it before it goes in.', 'bad']; if (s && s.go) return ['The steel goes in!', 'bad']; return null;
  }
  // new wear parts (docs/KNUSER-STANDARD.md, Slitedeler): nobody changes them in a machine that runs. The player stops it, and it is locked out while they work
  changeNo() { if (this.mod.real && this.m.state !== 'run' && !(this.fitT > 0)) return this.m.w > 0.4 ? 'Wait until the rotor stands still.' : this.clearing > 0 ? 'Wait until it is empty.' : this.mod.held(this) ? this.kit.hydro ? 'There is stone in the housing. Tap Clear first.' : 'There is stone in the housing. Set Feeder to 0, press Start and let it run empty.' : null; return this.fitT > 0 ? 'The fitters are still at work.' : this.m.state === 'run' ? 'Set Feeder to 0, let it run empty, and press Stop. Nobody changes parts in a running crusher.' : null; }
  change(f, say, k = 1) { const no = this.changeNo(); if (no) return [no, 'warn']; this.fitT = MachineSim.FIT * k; this.fitRun = false; this.fitDo = () => { f(); this.emit('repaired'); if (this.mod.real) this.say(say, 'good'); else this.tell('note', { say }); }; return k > 1 ? 'Locked out. The fitters weld up the rotor too: about an hour.' : 'Locked out. The fitters are at work, about 40 minutes.'; }
  voice() { return this.mod.sound(this); }
  settings() { const o = { auto: !!this.set.auto, on: this.m.state !== 'stop' || this.fitT > 0 && !!this.fitRun }; for (const [id] of this.mod.sliders) o[id] = +this.set[id].toFixed(2); return Object.assign(o, this.mod.keep(this)); }
  // how well it is run just now, how full it is, the feeder on AUTO, and a machine nobody is watching started again
  run(dt) {
    this.flow(dt * 24);
    const M = this.m, mod = this.mod, S = this.set, T = this.tier; this.lv = (this.lv || 0) + (mod.level(this) - (this.lv || 0)) * Math.min(1, dt * 24 * 1.5);
    const ok = M.state === 'run' && !M.starting && !(M.back > 0), out = clamp(this.tph / T.goodTph, 0, 1);
    const fill = clamp(this.lv / 0.65, 0, 1), good = clamp(0.5 * out + 0.25 * mod.quality(this) + 0.25 * fill + (this.hands > 0 ? 0.1 : 0), 0, 1); this.hands -= dt * 24;
    this.zone += ((ok && !this.held && fill > 0.85 && out > 0.7 ? 1 : 0) - this.zone) * Math.min(1, dt * 24 * 0.8); if (this.zone > 0.6 && this.rng() < 0.45) this.emit('grind', { x: 330, y: 500, mass: 0.35 });   // (well fed: stone on stone all the time)
    this.gs += ((ok ? good * (1 - 0.5 * clamp((mod.worn(this) - 0.8) / 0.2, 0, 1)) * (this.held ? 0.5 : 1) : 0) - this.gs) * (1 - Math.exp(-dt * 24 / (ok ? 4 : 1.2)));
    this.avgLoad = (this.avgLoad || 0) + (this.load - (this.avgLoad || 0)) * Math.min(1, dt * 24 / 3);
    if (!S.auto || this.pile || this.face) { this.idle = 0; return; }   // (in the player's own shift AUTO is only the driver, as at the cone: the feeder, the overload and the restart are his)
    if (ok && !(this.feed && this.feed.empty)) { if (this.kit.vfd) S.feed = clamp(S.feed + mod.auto(this) * dt * 24, mod.feedMin, mod.sliders[0][2]); else { this.feedWant = clamp((this.feedWant || S.feed) + mod.auto(this) * dt * 24, 100, mod.sliders[0][2]); if (Math.abs(this.feedWant - S.feed) > 55) S.feed = this.nearStep(this.feedWant); } }
    this.idle = M.state === 'trip' ? (this.idle || 0) + dt * 24 : 0; if (this.idle > 9) { this.idle = 0; (mod.free || ((s) => s.start()))(this); }
  }
  // what lies on the feeder. Stones that lock together in front of the opening are left to themselves and to the player: the feeder used to kick them loose (Ørjan 31.12)
  flow() {
    const F = Machine.G.FEED; let a = 0; for (const b of this.rocks) { const r = b.rock; if (r.passed || r.out || r.scroll) continue; if (b.x > F.x0) a += r.A; if (b.x < F.x0 - 40) r.inn = true; }
    this.deck = a;
  }
  // ---------- the kit (docs/PLANT.md, C): what is bought for the machine. Nothing given = all of it, the machine as it always was ----------
  // auto: feed control and the quick crew · vfd: any feeder speed · hydro: gap changed while it runs, overload cleared by itself · guard: the feeder waits for steel
  get kit() { return this._kit; }
  set kit(k) {
    const was = this._kit, K = this._kit = {}; for (const id of MachineSim.KIT) K[id] = !k || typeof k !== 'object' || !!k[id]; if (k && k.breaker === undefined && K.auto && K.vfd && K.hydro && K.guard) K.breaker = true; if (this.mod && this.mod.noBreaker) K.breaker = false; if (this.mod && this.mod.noHydro) K.hydro = false;
    if (!K.auto) this.set.auto = false; else if (was && !was.auto) this.set.auto = true; if (!K.vfd) this.set.feed = this.nearStep(this.set.feed); if (K.hydro) { for (const id in this.want) this.set[id] = this.want[id]; this.want = {}; this.over = null; }
  }
  nearStep(v) { return MachineSim.STEPS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); }
  setFeed(v, step) {
    if (this.mod.real && this.stopFeed && this.scrap && v > this.set.feed) { this.scrap.b.rock.pass = true; return; }   // (turned up while it stands for steel: he wants it through, as at the jaw)
    // without vfd: a press of − or + is a whole step, and the slider catches on the nearest one
    const S = this.set, P = MachineSim.STEPS, d = v - S.feed; if (this.kit.vfd) { S.feed = v; return; } const n = this.nearStep(v), i = P.indexOf(this.nearStep(S.feed)); S.feed = n === P[i] && Math.abs(d) > 0.5 && Math.abs(d) <= step + 0.5 ? P[clamp(i + Math.sign(d), 0, P.length - 1)] : n;
  }
  gap(id) { return this.want[id] ?? this.set[id]; }
  setGap(id, v) {
    const [, lo, hi] = this.mod.sliders.find(s => s[0] === id); v = clamp(v, lo, hi); if (this.kit.hydro) { this.set[id] = v; return; }
    if (this.m.state === 'run' || this.m.w > 0.4) { this.say('Stop the machine first. Then the gap can be set by hand.', 'warn'); return; } this.want[id] = v;
  }
  say(t, c = '') { this.hint = [t, c]; this.hintT = 3.5; }
  kitStep(dt) {
    if (this.hintT > 0) this.hintT -= dt; const M = this.m, O = this.over;
    for (const id in this.want) { const [, lo, hi] = this.mod.sliders.find(s => s[0] === id), d = this.want[id] - this.set[id], r = (hi - lo) / 9 * dt; if (Math.abs(d) <= r) { this.set[id] = this.want[id]; delete this.want[id]; this.emit('repaired'); } else { this.set[id] += Math.sign(d) * r; if (this.stepN % 70 === 0) this.emit('chain', { x: 330, y: 560 }); } }
    if (O && (M.state !== 'trip' || !O.b || O.b.dead || !this.rocks.includes(O.b))) this.overDone(); else if (O && this.mod.overAt) { const b = O.b, [x, y] = this.mod.overAt(b.rock.rad), k = Math.min(1, dt * 6); b.x += (x - b.x) * k; b.y += (y - b.y) * k; b.vx = b.vy = b.w = 0; b.dirty = true; }   // (it ends up wedged where it stopped the rotor)
  }
  // an overload without the hydraulics: the stone that sits in it must be got loose with a tool before it can start again
  biggest() { let b = null; for (const q of this.rocks) { const r = q.rock; if (q.x < 740 && q.x > -60 && q.y > -60 && q.y < 900 && !r.passed && !r.steel && !r.scroll && !r.up && (!b || r.De > b.rock.De)) b = q; } return b; }
  overDone() { if (!this.over) return; const b = this.over.b; if (b && !b.dead && this.mod.overAt) { b.rock.held = false; b.gravityScale = 1; } this.over = null; const M = this.m; if (M.state === 'trip') { M.timer = 0; M.heat = 0; M.state = 'stop'; this.emit('cleared'); this.say('It is free again. Press Start.'); this.tell('freed', { kind: 'trip', hand: true }); } }
  start() { const M = this.m; if (this.fitT > 0 || this.clearing > 0 || this.over || this.lift && this.liftBusy() || Object.keys(this.want).length || !this.kit.hydro && this.mod.free === this.mod.reverse && this.mod.reverse && M.state === 'trip') return false; if (M.state === 'stop' || (M.state === 'trip' && M.timer <= 0)) { if (this.mod.canStart && !this.mod.canStart(this)) return false; M.state = 'run'; M.heat = Math.min(M.heat, 0.4); M.stallT = 0; M.starting = true; this.emit('start'); return true; } return false; }
  stop() { const M = this.m; if (M.state === 'run' && !(this.clearing > 0)) { M.state = 'stop'; this.emit('stop'); return true; } return false; }
  trip(why) { const M = this.m; if (M.state !== 'run') return; M.state = 'trip'; M.tripWhy = why; M.timer = 2.5; this.D.trips++; if (!this.kit.hydro && why !== 'vibration' && !this.mod.reverse && !this.mod.noOver) { const b = this.biggest(); this.over = b ? { b, p: 0 } : null; if (b && this.mod.overAt) { b.rock.held = true; b.gravityScale = 0; } } this.emit('trip'); for (const f of this.listeners) f('trip', { why }); }
  tell(type, o) { for (const f of this.listeners) f(type, o || {}); }
}
MachineSim.STEEL = 1 / 420;   // EST: a bucket tooth or a bolt among so many stones: about one a shift
MachineSim.FIT = 12.5;   // s of play, about 40 minutes of the shift, like the liners of the cone
MachineSim.KIT = ['breaker', 'auto', 'vfd', 'hydro', 'guard'];
MachineSim.STEPS = [0, 100, 170, 250, 330, 420];   // mm/s: off and the five steps of the jaw's feeder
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
