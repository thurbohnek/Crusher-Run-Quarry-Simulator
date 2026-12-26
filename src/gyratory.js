'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   gyratory.js — primary gyratory crusher with its dump station, cut through the middle. No DOM here (drawing: gyratory_draw.js).
   A tall steep mantle hangs from a bearing in the spider and is swung by an eccentric below. Quarry trucks tip blocks straight
   into the hopper; the machine stands choked and chews slowly, first on the left, then on the right. The whole mantle rests on
   a hydraulic piston: up gives a tighter setting, down lets steel through and empties a packed chamber.
   Under it: a surge pocket, an apron feeder and a belt.

   Real numbers (makers' tables, docs/RESEARCH-MECH.md chapter 4): feed opening 1066 mm, 120 t, 450 kW, about 130 rpm, settings
   from about 150 mm. Estimates (marked EST): the throw, the travel of the piston, all forces, the slice factor K, truck size,
   the rate of the trucks and how often a load holds steel or a block that is too big.
   ============================================================ */
const GYR = { name: 'Gyratory 1070', mmpx: 3.2, kw: 450, kg: 120000, css: [100, 190], cssStd: 135, tph: [600, 3200], rpm: 135, stroke: 44, Fc: 30e6, ring: 9, heatT: 14, runT: 1.8, paint: [[206, 122, 34], [140, 74, 14]], rust: 0.08 };
// world units (1 = 3.2 mm); 0,0 = the axis at the top of the mantle's crushing face when it stands highest; y down
const GG = {
  P: { x: 0, y: -232 },                                                  // the bearing in the spider: the mantle swings about it
  M: [[92, 0], [122, 250], [176, 505], [262, 700]], NECK: -300, SKIRT: 742,   // the mantle's face (right side), top of its collar, lower edge
  HUB: [[0, -372], [58, -352], [112, -292], [116, -196], [96, -182]],  // the spider's hub, right half
  THROAT: [448, -52], RIM: [880, -560], LRIM: [-690, -640], TOP: -720,                       // top of the concaves, upper edge of the hopper, the level the trucks stand on
  W: 470, OUT: 790, POCKET: { w: 470, top: 1250, bot: 1690, w1: 330, cap: 3500, gate: 1560 },   // surge pocket: half width above and below; kg of the slice when level; how far down its right wall goes
  APRON: [[-300, 1742], [560, 1742]], BELT: [[430, 1920], [1900, 1700]], SCALE: 1180, GROUND: 1130,
  TAIL: [-690, -1010], BED: 1420, HINGE: [-800, -1200, 230]               // tail of a body tipped right up, its length; its hinge and how far the tail is behind it
};
class GyrSim {
  constructor(o = {}) {
    const T = this.tier = GYR, q = o.set && typeof o.set === 'object' ? o.set : {}, num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
    this.isPlant = 'gyr'; this.mmpx = T.mmpx; this.rng = makeRng(o.seed ?? (Date.now() & 0xffffff)); this.g = 9810 / this.mmpx;
    this.world = new Phys.World({ gy: this.g, velIters: 7, posIters: 2 }); this.world.sleepLin = 12 / this.mmpx;
    this.save = { tier: 1, feeder: 3 }; this.up = {}; this.weather = o.weather || { kind: 'sun', wet: 0, wind: 0.3 }; this.loader = { busy: false };
    this.rocks = []; this.parts = []; this.fly = []; this.fx = []; this.listeners = []; this.time = 0; this.stepN = 0; this.grid = new Map();
    this.minMw = 15; this.K = 3.6;                                           // EST: the picture is a slice; the whole ring is about this many slices
    this.SZ = GyrSim.SZ; this.mat = MATS[o.mat || 'gneis']; this.mats = o.mats && o.mats.length ? o.mats : [[this.mat, 1]];
    this.below = false;                                      // everything stands on one ground (docs/PLANT.md): the product goes on by belt
    this.set = { css: num(q.css, T.css[0], T.css[1], o.css ?? T.cssStd), rpm: num(q.rpm, 95, 170, T.rpm), tph: num(q.tph, 0, T.tph[1], o.tph ?? 1600), auto: typeof q.auto === 'boolean' ? q.auto : o.auto ?? true };
    this.F = [0, 0]; this.fill = [0, 0]; this.high = [0, 0]; this.level = 0; this.drop = 0; this.clearing = 0; this.tramp = null; this.sumJ = 0; this.good = 0; this.calmT = 0; this.load = 0; this.loadS = 0; this.ease = 0; this.wear = num(q.wear, 0, 1, o.wear ?? 0); this.kick = 0; this.slowT = 0; this.calm = 12; this.sinceJam = 0;
    this.D = { crushes: 0, tramps: 0, trips: 0, trucks: 0, blows: 0, bridges: 0, freed: 0, back: 0 };
    this.bal = { in: 0, out: 0, steelIn: 0, steelOut: 0 };
    this.hist = new Float64Array(this.SZ.length + 1); this.flatKg = 0; this.shapeKg = 0; this.outKg = []; this.tphOut = 0; this.inKg = []; this.tphIn = 0;
    this.pocket = { kg: 0, lvl: 0 }; this.trap = []; this.apron = 0; this.apronX = 0; this.beltV = 1900 / this.mmpx;
    this.truck = null; this.wait = 0.4; this.sinceSteel = 0; this.brk = { on: 0, x: 420, y: -760, tx: 420, ty: -760, b: null, hit: 0, auto: 0 }; this.stuck = null; this.stuckT = 0;
    this.build(); this.drive0(); this.prefill(); this.inKg.length = 0; for (let i = 0; i < 4; i++) this.meters(1);   // (the gauges are right from the first picture)
  }
  // ---------- geometry ----------
  // the concaves, right side: from the lower edge up. Its lower part follows the mantle, further up it curves away from it
  static bowl() { const s = GYR.stroke / 2 / GYR.mmpx, c = GYR.css[0] / GYR.mmpx + s, n = GyrSim.lowN(), M = GG.M, at = (p, k) => [p[0] + n.x * k, p[1] + n.y * k]; return [at([M[3][0] + 10, M[3][1] + 24], c), at(M[2], c * 1.5), [352, 262], [426, 60], GG.THROAT]; }
  static lowN() { const [, , a, b] = GG.M, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (b[1] - a[1]) / l, y: -(b[0] - a[0]) / l }; }
  build() {
    const W = this.world, T = this.tier, o = { friction: 0.42, restitution: 0.05 }, n = this.n = GyrSim.lowN(), M = GG.M, P = GG.P; this.strokePx = T.stroke / this.mmpx;
    this.amp = this.strokePx / 2 / Math.abs((M[3][1] - P.y) * n.x - M[3][0] * n.y);
    this.dropMax = 300 / this.mmpx;                        // EST: how far the piston can let the mantle down
    const h = this.headB = new Phys.Body(Phys.KINEMATIC, P.x, P.y, 0); h.tag = 'mantle'; const L = (x, y) => ({ x: x - P.x, y: y - P.y }), u = { side: 'M' }, tr = (a, b) => h.addShape([L(a[0], a[1]), L(b[0], b[1]), L(-b[0], b[1]), L(-a[0], a[1])], { ...o, friction: 0.36, user: u });
    tr([84, GG.NECK], M[0]); tr(M[0], M[1]); tr(M[1], M[2]); tr(M[2], M[3]); tr(M[3], [M[3][0] + 4, GG.SKIRT]); W.add(h);
    const b = this.bowlB = new Phys.Body(Phys.STATIC); b.tag = 'bowl'; this.bowlP = GyrSim.bowl(); const B = this.bowlP, R = GG.RIM, q = (s, ...p) => b.addShape(p.map(([x, y]) => ({ x: x * s, y })), { ...o, user: { side: 'B' } });
    for (const s of [1, -1]) { for (let i = 0; i < 4; i++) q(s, B[i], B[i + 1], [640, B[i + 1][1]], [640, B[i][1]]); }
    const T0 = GG.THROAT, A = GG.LRIM; q(1, T0, R, [R[0] + 120, R[1]], [R[0] + 120, T0[1]]); q(1, [-T0[0], T0[1]], A, [A[0] - 260, A[1]], [A[0] - 260, T0[1]]);
    q(1, R, [R[0] + 20, -1080], [R[0] + 140, -1080], [R[0] + 120, R[1]]); q(1, A, [A[0], GG.TOP - 26], [A[0] - 260, GG.TOP - 26], [A[0] - 260, A[1]]);   // the wall across from the trucks, the kerb under them
    W.add(b);
    const H = GG.HUB, c = this.hubB = new Phys.Body(Phys.STATIC); c.tag = 'hub'; c.addShape([...H, ...H.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => ({ x, y })), { friction: 0.25, restitution: 0.05, user: { side: 'H' } }); W.add(c);
    this.low = this.lowOf(this.set.css); this.pose(0, true); this.buildPit();
  }
  // how far the mantle stands below its highest position for a setting (mm): one unit down opens the gap by n.y
  lowOf(css) { return (css + this.wearMm - this.tier.css[0]) / this.mmpx / -this.n.y; }
  get wearMm() { return this.wear * 34; }                 // EST: how much worn liners widen the gap
  get cssTrue() { return this.set.css + this.wearMm; }
  reline() { this.wear = 0; this.wornOut = false; this.emit('reline'); this.event('reline'); return true; }
  get my() { return this.low + this.drop; }
  swing(s) { return this.strokePx / 2 * Math.cos(this.m.theta) * (s ? 1 : -1); }
  gapNow(s) { return this.tier.css[0] + (this.my * -this.n.y + this.strokePx / 2 - this.swing(s)) * this.mmpx; }     // mm, across the lower part, side 0 = left, 1 = right
  gapOpen() { return this.tier.css[0] + (this.my * -this.n.y + this.strokePx) * this.mmpx; }
  faceX(y) { const M = GG.M; y -= this.my; if (y <= 0) return M[0][0]; for (let i = 1; i < 4; i++) if (y <= M[i][1]) return lerp(M[i - 1][0], M[i][0], (y - M[i - 1][1]) / (M[i][1] - M[i - 1][1])); return M[3][0]; }
  wallX(y) { const B = this.bowlP; if (y < GG.THROAT[1]) return lerp(GG.THROAT[0], GG.RIM[0], clamp((y - GG.THROAT[1]) / (GG.RIM[1] - GG.THROAT[1]), 0, 1)); for (let i = 3; i >= 0; i--) if (y <= B[i][1]) return lerp(B[i + 1][0], B[i][0], (y - B[i + 1][1]) / (B[i][1] - B[i + 1][1])); return B[0][0]; }
  gapAt(y) { return this.wallX(y) - this.faceX(y); }       // units, straight across
  pose(dt, snap) { const h = this.headB, a = -this.amp * Math.cos(this.m ? this.m.theta : 0), y = GG.P.y + this.my; if (snap) { h.a = a; h.y = y; h.dirty = true; return; } h.w = (a - h.a) / dt; h.vy = (y - h.y) / dt; h.vx = 0; }
  // the first picture is a machine at work: stones in the chamber, counted in like all others
  prefill() {
    for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, r = (i / 22), y = 470 - r * 1000, d = lerp(230, 620, Math.min(1, r * 1.2)) * (0.8 + this.rng() * 0.4), x = s * (y < -120 ? 300 : (this.faceX(y) + this.wallX(y)) / 2); this.offer(d, x, y, 0, 0); }
    for (let i = 0; i < 240 && i > -1; i++) this.world.step(1 / 240);
    this.fillPit();
  }
  // ---------- problems (docs/PLANT.md) ----------
  get problem() {
    const J = this.jam, c = this.tramp && this.tramp.b, st = c && !c.dead ? c : this.metal && !this.metal.dead ? this.metal : null;
    if (this.m.state === 'trip') return { kind: 'trip', text: 'the motor has tripped on a full chamber', x: 0, y: 300 };
    if (J) return { kind: 'bridge', text: 'blocks are stuck in the mouth', x: J.b.x, y: J.b.y };
    if (st) return { kind: 'steel', text: 'steel in the chamber', x: st.x, y: st.y };
    return this.wornOut && this.wear > 0.9 ? { kind: 'worn', text: 'the liners are worn out', x: 300, y: 450 } : null;
  }
  cause(kind) {
    if (kind === 'worn') { this.wear = Math.max(this.wear, 0.96); this.wornOut = true; return true; }
    if (kind === 'trip') { if (this.level < 0.5) this.settle(); const M = this.m; M.state = 'trip'; M.why = 'heat'; M.w = 0; M.heat = 0.9; this.D.trips++; this.calmT = -14; this.emit('trip'); this.event('trip', { why: 'heat' }); return true; }
    const s = this.rng() < 0.5 ? 1 : -1;
    if (kind === 'steel') { const y = 210, x = s * (this.faceX(y) + this.wallX(y)) / 2, P = this.steelPoly(); for (const b of this.rocks.slice()) if (Math.hypot(b.x - x, b.y - y) < b.rock.rad + 80) this.unput(b); const b = this.metal = this.addRock(P, x, y, s * 1.2, MATS.steel); if (!b) return false; this.bal.steelIn++; this.emit('steelIn'); return true; }
    // 'bridge': a block too big for the mouth sits in it, others lie on top, and the chamber under it is empty
    if (this.stuck && !this.stuck.dead) return true; const x = s * 296, y = -86; for (const b of this.rocks.slice()) if (b.x * s > 0 && !b.rock.steel && (b.y > 0 || Math.hypot(b.x - x, b.y - y) < b.rock.rad + 150)) this.unput(b);
    const b = this.offer(1190, x, y, 0, 0, this.mat); if (!b) return false; b.rock.big = 1; b.type = Phys.KINEMATIC; b.invM = b.invI = 0; this.wedged = b;   // (it is held where it sits until the hammer has split it or the mantle is let down)
    for (let i = 0; i < 5; i++) this.offer(lerp(260, 420, this.rng()), s * (250 + i * 76), -330 - (i % 2) * 70, 0, 0);
    for (let i = 0; i < 90; i++) this.world.step(1 / 240); for (const q of this.rocks) if (Math.hypot(q.vx, q.vy) > 150) q.vx = q.vy = 0; this.world.events.length = 0; this.fill[s > 0 ? 1 : 0] = 0; this.stuck = b; this.stuckT = 2.4; this.calm = 0; this.D.bridges++; this.event('bridge'); return true;
  }
  settle() {
    const M = this.m; M.state = 'run'; M.w = M.w0; M.heat = M.stallT = M.runup = M.pendingJ = M.block = 0; this.clearing = this.drop = this.yieldT = this.ease = 0; this.tramp = this.metal = this.stuck = this.wedged = null; this.stuckT = 0; this.calm = 12; this.steelDue = 0; this.brk.on = 0; this.brk.b = this.brk.hand = null;
    for (const b of this.rocks.slice()) if (b.rock.steel) { this.removeRock(b); this.bal.steelIn--; } else if (b.rock.big && b.y > -330) this.unput(b); if (this.wornOut) { this.wear = 0; this.wornOut = false; }
    this.low = this.lowOf(this.set.css); this.pose(0, true);
    const C = this.rocks.map(b => [b.x, b.y, b.rock.rad]); let hop = 0, cham = 0; for (const b of this.rocks) if (b.y < 20) hop += b.rock.A; else if (b.y < 760) cham += b.rock.A; let n = 0;
    const put = (d, x, y) => { const r = d / 2 / this.mmpx / 0.88; for (const c of C) if (Math.hypot(c[0] - x, c[1] - y) < (c[2] + r) * 0.92) return 0; C.push([x, y, r]); this.offer(d, x, y, 0, 0); n++; return r * r * 2.3; };
    for (let i = 0; i < 240 && cham < 118000; i++) { const y = lerp(520, 40, i / 240), s = i % 2 ? 1 : -1, g = this.gapAt(y); cham += put(Math.min(560, g * 0.8 * this.mmpx * 0.88 * (0.7 + 0.3 * this.rng())), s * (this.faceX(y) + g / 2), y); }
    for (let i = 0; i < 300 && hop < 205000; i++) { const y = lerp(-110, -470, Math.pow(i / 300, 0.8)), d = lerp(300, 720, this.rng()), r = d / 2 / this.mmpx, s = i % 2 ? 1 : -1; hop += put(d, s * lerp(130 + r, this.wallX(y) * (s > 0 ? 1 : 0.82) - r, this.rng()), y); }
    if (n) for (let i = 0; i < 90; i++) this.world.step(1 / 240); for (const b of this.rocks) { if (Math.hypot(b.vx, b.vy) > 200) b.vx = b.vy = 0; b.rock.hangT = 0; } this.world.events.length = 0;
    this.inKg.length = 0; for (let i = 0; i < 4; i++) this.meters(1); this.loadS = this.load = clamp(this.load, 0.6, 0.9); this.calmT = Math.max(this.calmT, 4); for (let i = 0; i < 4; i++) this.rate(2); return true;
  }
  // stones already in the pocket, as if the machine had been at work for a while: from the floor up, a moment to come to rest
  fillPit() {
    const u = this.rng; for (let i = 0; i < 46; i++) { const d = lerp(70, 215, Math.pow(u(), 0.8)), m = this.pickMat(), R = d / 2 / this.mmpx / 0.88, fol = u() * 3, poly = Poly.simplify(Rocks.genBlockPoly(R, m, u, fol), 2.4, 0.015), pr = Rocks.props(poly, m, this.mmpx), b = this.addRock(poly, 0, 0, u() * TAU, m, { fol }); void pr; if (!b) continue; const r = b.rock; this.removeRock(b); r.fresh = 0.6; this.take(r.mass); this.toPit({ rock: r, x: -250 + (i % 8) * 72, y: 1690 - Math.floor(i / 8) * 66 - u() * 10, a: b.a, vx: 0, vy: 0, w: 0, kg: r.mass, mat: m, size: ConeSim.sieve(r.minW, r.De, r.th * this.mmpx), flat: 0.3, id: r.id }); }
    for (let i = 0; i < 90; i++) this.grain((u() - 0.5) * 560, 1300 + u() * 400, 0, 0, 0.9, 30 + u() * 34, this.pickMat(), 0.2); const P = this.parts; for (let i = P.length - 90; i < P.length; i++) { this.take(P[i].kg); this.toPit(P[i]); }
    for (let i = 0; i < 100; i++) this.pw.step(1 / 60); this.pw.events.length = 0; this.pitStep(1 / 120);
  }
  // ---------- drive (the motor is the one of the cone and the jaw) ----------
  drive0() { const T = this.tier, M = this.m = { theta: 0, state: 'run', pendingJ: 0, block: 0, beltSlip: 0, heat: 0, stallT: 0, amps: 0, power: 0, energyJ: 0, runup: 0, timer: 0, feedV: 0, feedDeck: { aabb: null } }; M.Prated = T.kw * 1000; M.slip = 0.03; this.setRpm(this.set.rpm); M.w = M.w0; }
  setCss(v) { this.set.css = clamp(v, this.tier.css[0], this.tier.css[1]); }
  start() { const M = this.m; if (M.state !== 'stop' || this.clearing > 0) return false; M.state = 'run'; M.heat *= 0.5; M.stallT = 0; M.runup = 9; this.emit('start'); return true; }
  stop() { const M = this.m; if (M.state !== 'run') return false; M.state = 'stop'; this.emit('stop'); return true; }
  // the piston lets the mantle right down: what is packed or stuck falls through. After a trip this also resets the motor
  clear() { if (this.clearing > 0) return false; this.clearing = 5; if (this.m.state === 'trip') this.m.state = 'stop'; this.emit('clearing', { hydro: true }); this.event('clearing'); return true; }
  settings() { const s = this.set; return { css: +s.css.toFixed(1), rpm: Math.round(s.rpm), tph: Math.round(s.tph), auto: !!s.auto, wear: +this.wear.toFixed(5) }; }
  get tphNow() { return this.tphOut; }
  mantle(dt) {
    const k = 1 / this.mmpx, T = this.tier, M = this.m;
    // with AUTO on the piston also gives way a little when the motor runs hot, and comes back when it has cooled (makers sell this as automatic setting control)
    this.ease = this.set.auto ? clamp(this.ease + (M.heat > 0.4 || this.load > 1.2 ? 5 : -1.5) * dt, 0, 32) : Math.max(0, this.ease - 8 * dt);
    this.low += clamp(this.lowOf(Math.min(T.css[1] + 10, this.set.css + this.ease)) - this.low, -70 * k * dt, 70 * k * dt); this.clearing = Math.max(0, this.clearing - dt);
    const over = Math.max(...this.F) / T.Fc - 1; let want = over > 0 ? Math.min(60 * k, over * 200 * k) : 0, dn = 700 * k, up = 90 * k; if (this.tramp) { want = Math.max(want, this.tramp.up); dn = 520 * k; } // AUTO never lets the motor trip on a hard mouthful: it takes the mantle down for a moment and lets some of it through
    if (this.set.auto && M.state === 'run' && M.runup <= 0 && (M.heat > 0.72 || M.w < 0.72 * M.w0)) this.yieldT = 2.6; this.yieldT = Math.max(0, (this.yieldT || 0) - dt); if (this.yieldT > 0) { want = Math.max(want, 170 * k); dn = 420 * k; }
    if (this.clearing > 1.5) { want = this.dropMax; dn = 300 * k; }
    const d0 = this.drop, d = d0 + clamp(want - d0, -up * dt, dn * dt); this.drop = d;
    if (over > 0 && d0 < 3 && d >= 3 && !this.tramp && !this.clearing && !this.yieldT) { this.emit('relief', { x: 0, y: 1000 }); this.event('give'); }
    if (d > 3 && over > 0) this.m.block = Math.max(this.m.block, 0.3 + Math.min(0.9, over)); if (d0 > 2 && d <= 2 && !this.clearing) this.emit('impact', { x: 0, y: 960, v: 1.6, m: 900, steel: true });
  }
  // ---------- trucks ----------
  // a load: blocks as the blast leaves them. Now and then one is too big for the mouth, and once in a while there is steel in it
  makeLoad() {
    const u = this.rng, L = [], big = this.D.trucks > 1 && (u() < 0.16 || this.sinceJam > 42), area0 = 212000; let A = 0; this.sinceSteel++;
    if (big) { const d = 1180 + u() * 260; L.push({ d, big: 1 }); A += Math.pow(d / this.mmpx, 2) * 0.7; }
    while (A < area0 && L.length < 17) { const d = lerp(250, 860, Math.pow(u(), 1.25)); L.push({ d }); A += Math.pow(d / this.mmpx, 2) * 0.72; }
    L.sort((a, b) => a.d - b.d); const M = []; for (const it of L) M.splice(Math.floor(u() * (M.length + 1)), 0, it);
    for (const it of M) { const fol = u() * Math.PI; it.poly = Poly.simplify(Rocks.genBlockPoly(it.d / 2 / this.mmpx / 0.88, it.mat = this.pickMat(), u, fol), 2.4, 0.015); it.fol = fol; it.a = u() * TAU; it.r = Poly.radius(it.poly); it.id = (u() * 1e6) | 0; }
    if (this.steelDue || (this.sinceSteel > 7 && u() < 0.22)) { this.steelDue = 0; this.sinceSteel = 0; const p = this.steelPoly(); M.splice(1 + Math.floor(u() * 3), 0, { d: 520, poly: p, r: Poly.radius(p), a: 0.1, steel: 1, mat: MATS.steel, id: 1 }); }
    // where they lie in the body: s along it from the tail, h above its floor
    const line = []; for (const it of M) { const w = it.r * 0.86; let s = 60 + w, h = w * 0.9, best = null; for (let x = 50 + w; x < GG.BED - 60 - w; x += 22) { let y = w * 0.86; for (const o of line) { const dx = x - o.s, rr = (w + o.w) * 0.92; if (Math.abs(dx) < rr) y = Math.max(y, o.h + Math.sqrt(rr * rr - dx * dx)); } const c = y + x * 0.05; if (!best || c < best.c) best = { c, s: x, h: y }; } if (best) { s = best.s; h = best.h; } it.s = s; it.h = h; it.w = w; line.push(it);
      it.rock = { mat: it.mat, poly: it.poly, rad: it.r, tex: Rocks.genTex(it.mat, it.r, u, it.fol ?? 0), tox: 0, toy: 0, cracks: [], dmg: 0, hp: 1, dirty: true, cv: null, id: it.id, steel: !!it.steel, minW: 1 }; it.x = it.y = 0; }   // (what the drawing needs of a stone)
    return M;
  }
  steelPoly() { const l = 560 / this.mmpx, h = 205 / this.mmpx; return [[-l / 2, -h / 2], [l * 0.26, -h * 0.42], [l / 2, -h * 0.12], [l / 2, h * 0.14], [l * 0.26, h * 0.44], [-l / 2, h / 2]].map(([a, b]) => ({ x: a, y: b, f: false })); }
  steel() { this.steelDue = 1; }                           // in the next load
  callTruck() { if (this.truck) return false; this.wait = 0.2; this.called = 1; this.emit('horn', { x: -900, y: -900 }); return true; }
  // auto: a new truck backs in when there is room in the hopper; by hand: so many tonnes an hour, whatever the level
  truckStep(dt) {
    const S = this.set, M = this.m, L = this.loader; let t = this.truck; L.busy = !!t; L.t = !t ? 0 : t.ph === 'in' ? 0.5 : t.ph === 'dump' ? 1.5 : t.bed > 0 ? 2.5 : 3 + clamp(t.t / 3.1, 0, 1);   // (loader: what audio.js listens to)
    this.feedNow = S.auto ? this.tphIn : S.tph;
    if (!t) {
      const stop = M.state !== 'run' || this.clearing > 0; this.wait -= dt;
      if (this.wait > 0 || stop && !this.called) return;
      if (S.auto && !this.called && (this.level > 0.88 || this.yieldT > 0 || this.load > 1.12)) return; if (!S.auto && !this.called && S.tph < 50) return;
      this.called = 0; this.D.trucks++; t = this.truck = { ph: 'in', t: 0, x: -3300, bed: 0, load: this.makeLoad(), n: this.D.trucks, v: 0, slide: 0 }; t.n0 = t.load.length; this.emit('truck'); if (t.load.some(i => i.steel)) this.event('steelComing');
      return;
    }
    t.t += dt; const X0 = -3300;
    if (t.ph === 'in') { const k = clamp(t.t / 2.6, 0, 1), x = X0 * (1 - k) * (1 - k); t.v = (x - t.x) / dt; t.x = x; if (k >= 1) { t.ph = 'dump'; t.t = 0; t.v = 0; } }
    else if (t.ph === 'dump') {
      t.bed = Math.min(0.92, t.bed + dt * 0.34); const go = clamp((t.bed - 0.4) / 0.3, 0, 1); t.slide += (go * 330 * dt); let k = t.load.length;
      if (go > 0 && k) {   // the block nearest the tail goes over it when there is room for it below
        let it = t.load[0]; for (const o of t.load) if (o.s < it.s) it = o; const lip = 40; for (const o of t.load) o.s = Math.max(lip + (o === it ? 0 : 26), o.s - go * (260 + (o.id % 90)) * dt), o.h += (Math.min(o.h, o.w * 0.9 + Math.max(0, (o.s - it.s) * 0.4)) - o.h) * Math.min(1, dt * 3), o.a -= go * dt * 0.5;
        if (it.s <= lip + 2 && this.room(it)) { this.tip(t, it); t.load.splice(t.load.indexOf(it), 1); }
      }
      if (!t.load.length) { if ((t.done = (t.done || 0) + dt) > 0.5) { t.ph = 'out'; t.t = 0; t.b0 = t.bed; } }
    } else { t.bed = Math.max(0, t.bed - dt * 0.7); const k = clamp((t.t - 0.5) / 2.6, 0, 1), x = X0 * k * k; t.v = (x - t.x) / dt; t.x = x; if (k >= 1) { this.truck = null; this.wait = S.auto ? 0.6 : Math.max(0.4, GyrSim.LOADKG * this.K / Math.max(50, S.tph) * 3.6 - 9); } }
  }
    // is there a free spot under the tail for this block?
  room(it) { const y = GG.TAIL[1] + 40, x = GG.TAIL[0] + 90 + it.r * 0.6; for (const b of this.rocks) if (b.y < -300 && Math.hypot(b.x - x, b.y - y) < b.rock.rad + it.r + 14) return false; return this.level < 1.12 || it.r < 40 && this.level < 1.18; }
  tip(t, it) {
    const x = GG.TAIL[0] + 90 + it.r * 0.6, y = GG.TAIL[1] + 40, far = this.fill[1] + this.high[1] < this.fill[0] + this.high[0], b = this.addRock(it.poly, x, y, it.a, it.mat, { tex: it.rock.tex }); if (!b) return; for (const k of ['id', 'vpoly', 'cv', 'cvk', 'cvn', 'cvWet', 'cvLook', 'dirty', 'lc', 'lcn', 'lspx', 'lk', 'la', 'lx', 'ly', 'lcon', 'still', 'pa']) if (it.rock[k] !== undefined) b.rock[k] = it.rock[k]; if (b.rock.cv) b.rock.fromLoad = true; if (it.rock.cell) { b.rock.cell = it.rock.cell; if (it.rock.cell.own === it.rock) it.rock.cell.own = b.rock; } it.rock.cv = it.rock.lc = it.rock.cell = null; b.vx = far ? 620 + this.rng() * 720 : 160 + this.rng() * 460; b.vy = 170; b.w = 0.8 + this.rng();
    if (it.steel) { this.bal.steelIn++; this.emit('steelIn'); this.event('steelIn'); } else { this.take(b.rock.mass); b.rock.big = it.big || 0; if (b.rock.mass > 150 && this.time - (this.dumpT || -1) > 0.7) { this.dumpT = this.time; this.emit('dump', { x, y, mass: Math.min(90, b.rock.mass * 0.2) }); } this.emit('dust', { x: x + 40, y: y + 70, amount: 1.4, mat: this.mat.key }); }
  }
  offer(d, x, y, vx, vy, mat = this.pickMat()) { const fol = this.rng() * Math.PI, b = this.addRock(Rocks.genBlockPoly(d / 2 / this.mmpx / 0.88, mat, this.rng, fol), x, y, this.rng() * TAU, mat, { fol }); if (b) { b.vx = vx; b.vy = vy; this.take(b.rock.mass); } return b; }
  // ---------- crushing ----------
  crushStep(dt) {
    const M = this.m, tM = new Map(), tB = new Map(), T = this.tier, w01 = clamp(M.w / M.w0, 0, 1.1), spd = clamp(M.w / (T.rpm / 60 * TAU), 0, 1.3), head = this.headB, bowl = this.bowlB;
    for (const b of this.rocks) for (const arb of b.touch) {
      const o = arb.A.body === b ? arb.B.body : arb.A.body, p = arb.pts[0]; if (!p) continue;
      if (o === head) { const sg = arb.A.body === b ? -1 : 1, v = head.velAt(p.x, p.y), vn = (v.x * arb.nx + (v.y - head.vy) * arb.ny) * sg, q = tM.get(b); if (!q || vn > q.vn) tM.set(b, { vn, x: p.x, y: p.y }); }
      else if (o === bowl && p.y > GG.THROAT[1] - 90) tB.set(b, { x: p.x, y: p.y });
    }
    const want = [0, 0], done = new Set(), Fav = T.Fc / T.ring, ease = this.yieldT > 0 ? 0.25 : 1, give = clamp(1.3 - this.load, 0.1, 1) * ease;   // (give: a motor near its limit has less left to break stone with)
    for (const [b0, cm] of tM) {
      if (cm.vn < 1 || done.has(b0) || b0.dead) continue; const s = cm.x > 0 ? 1 : 0, prev = new Map([[b0, null]]); let q = [b0], end = null;
      for (let d = 0; d < 3 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tB.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || prev.has(o) || (o.x > 0 ? 1 : 0) !== s) continue; prev.set(o, b); nq.push(o); } } q = nq; }
      if (!end) continue; const chain = []; for (let b = end; b; b = prev.get(b)) chain.push(b);
      const cf = tB.get(end), ang = Math.atan2(cf.y - cm.y, cf.x - cm.x); let w = null, wF = Infinity; const steel = chain.find(b => b.rock.steel);
      for (const b of chain) { done.add(b); const r = b.rock; if (r.steel || b === this.wedged || this.time - r.born < 0.16) continue; const F = Rocks.Fcrit(r, ang) * (1 - 0.35 * r.crushT); if (F < wF) { wF = F; w = b; } }
      if (steel && (!w || chain.length === 1)) { if (this.gapAt(steel.y) < 205) this.trampHit(steel, s, dt); continue; } if (!w) continue;
      want[s] += Math.min(wF, Fav) * T.ring * 0.55; if (wF > Fav) { M.block = Math.max(M.block, 0.5); continue; }
      // big blocks take several squeezes: first a crack, then they come apart
      const r = w.rock, slow = clamp(150 / r.rad, 0.55, 2.4); r.crushT += dt * Math.min(9, (Fav / wF - 1) * 1.6 + 1.1) * slow * (0.15 + 0.85 * w01 * w01) * Math.pow(spd, 1.2) * give; r.nipped = 2.5;
      if (r.crushT > 0.4 && r.stage === 0 && r.rad > 20) { r.stage = 1; r.dmg = r.hp * 0.45; this.crackRock(w, ang); }
      if (r.crushT > 0.7 && r.stage === 1 && r.rad > 45) { r.stage = 2; r.dmg = r.hp * 0.8; this.crackRock(w, ang + 0.7); }
      if (r.crushT >= 1) this.crush(w, { ang, cm, cf, n: chain.length, s });
    }
    if (this.tramp && this.tramp.b.dead) this.tramp = null;
    // a piece that lies across the chamber is worked round by the strokes until it stands along it and slides down
    if (this.tramp && this.time - this.tramp.last > 2.5) this.tramp = null;
    if (this.tramp && (this.tramp.t += dt) > 0.8) { const b = this.tramp.b, a = Math.atan2(1, b.x > 0 ? 0.25 : -0.25), d = Math.atan2(Math.sin(2 * (a - b.a)), Math.cos(2 * (a - b.a))) / 2; b.w = clamp(b.w + d * dt * 34, -3, 3); b.vy += 900 * dt; this.tramp.up = Math.min(this.dropMax, this.tramp.up + 200 / this.mmpx * dt); b.rock.metT = (b.rock.metT || 0) + dt;
      if (b.rock.metT > 6) { const k = Math.min(1, dt * 3); b.a += d * k; b.x += ((b.x > 0 ? 1 : -1) * (this.faceX(b.y) + this.wallX(b.y)) / 2 - b.x) * k; b.y += 70 * dt; b.dirty = true; }   // it has been wedged for long: the piston works it down
      if (this.tramp.t > (b.rock.metT > 6 ? 2 : 7)) { this.tramp.t = 0.9; for (const q of this.rocks.slice()) if (!q.rock.steel && q.y > b.y && (q.x > 0) === (b.x > 0) && q.y < b.y + 260 && Math.abs(q.x - b.x) < 130) this.crush(q, { ang: 0, cm: { x: q.x - 9, y: q.y }, cf: { x: q.x + 9, y: q.y }, n: 2, s: b.x > 0 ? 1 : 0 }); } }
    // the packed bed: a tight setting, a full chamber and wet or hard stone make it hard to squeeze (EST)
    const comp = T.stroke / this.gapOpen(), hard = Math.pow(this.mat.is50 / 7.4, 0.6), wet = this.weather.wet > 0.5 ? 1.12 : 1;
    for (const s of [0, 1]) { const cl = Math.max(0, -Math.sin(M.theta) * (s ? -1 : 1)) * w01, bed = Math.pow(clamp(this.fill[s], 0, 1.25), 1.5) * Math.exp(9 * (comp - 0.246)) * hard * wet * cl; want[s] += T.Fc * 0.5 * bed; M.pendingJ += T.kw * 1000 * 0.42 * bed * ease * dt / this.K; this.F[s] += (want[s] - this.F[s]) * Math.min(1, dt / 0.05); }
  }
  trampHit(b, s, dt) {
    const t = this.tramp; if (!t || t.b !== b) { this.tramp = { b, s, up: this.drop + 14, t: 0, last: this.time }; if (!b.rock.met) { b.rock.met = 1; this.D.tramps++; } this.emit('relief', { x: b.x, y: b.y }); this.emit('sparks', { x: b.x, y: b.y }); this.event('tramp'); return; }
    t.s = s; t.last = this.time; t.up = Math.min(this.dropMax, t.up + 300 / this.mmpx * dt); this.m.block = Math.max(this.m.block, 0.7); if (this.rng() < dt * 7) this.emit('sparks', { x: b.x, y: b.y });
  }
  crush(b, i) {
    if (b.dead) return; const r = b.rock, mat = r.mat, R = r.rad, gap = Math.max(20, this.gapAt(b.y)), rel = 2 * R / gap, lp = (p) => b.toLocal(p.x, p.y), a = lp(i.cm), f = lp(i.cf); let cells;
    if (i.n === 1 && this.rng() < 0.6) { const la = Math.atan2(f.y - a.y, f.x - a.x), n = rel > 1.3 ? 2 : 1, L = []; for (let k = 0; k < n; k++) { const off = (n === 1 ? (this.rng() - 0.5) * 0.4 : (k ? 0.3 : -0.3) + (this.rng() - 0.5) * 0.2) * R; L.push({ x: (a.x + f.x) / 2 - Math.sin(la) * off, y: (a.y + f.y) / 2 + Math.cos(la) * off, a: la + (this.rng() - 0.5) * 0.35 }); } cells = Rocks.lineCells(r.poly, L); }
    else cells = this.burst(r, clamp(Math.round(1.8 + rel * 0.9), 2, 5), [{ x: a.x * 0.6, y: a.y * 0.6 }, { x: f.x * 0.6, y: f.y * 0.6 }]);
    if (!cells || cells.length < 2) return; const E = 0.115 * Rocks.bondJ(mat, r.mass, r.De, r.De * 0.5); this.m.pendingJ += E; this.D.crushes++; const fz = { x: (i.cm.x + i.cf.x) / 2, y: (i.cm.y + i.cf.y) / 2 }, fines = 0.02 + 0.03 * (1 - mat.is50 / 12);
    this.emit(r.De > 260 ? 'crush' : 'chip', { x: b.x, y: b.y, size: r.De, mass: r.mass, mat: mat.key, E }); this.emit('dust', { x: fz.x, y: fz.y, amount: Math.min(1.6, 0.3 + r.mass * fines * 0.05), mat: mat.key }); this.pieces(b, this.loosen(cells), fz, r.mass * fines, i.n === 1);
  }
  // broken stone takes more room than whole stone: the pieces are drawn a little smaller, or they would lock together like a jigsaw (the weight is kept)
  loosen(C) { return C.map(q => { const c = Poly.centroid(q); return q.map(p => ({ x: c.x + (p.x - c.x) * 0.955, y: c.y + (p.y - c.y) * 0.955, f: p.f })); }); }
  burst(r, K, S0) { const R = r.rad, dm = 0.62 * Math.sqrt(r.A / K), S = [], add = (x, y) => { if (!Poly.contains(r.poly, x, y)) return; for (const q of S) if ((q.x - x) ** 2 + (q.y - y) ** 2 < dm * dm) return; S.push({ x, y }); }; for (const p of S0) add(p.x, p.y); for (let t = 0; S.length < K && t < 60; t++) add((this.rng() * 2 - 1) * R * 0.85, (this.rng() * 2 - 1) * R * 0.85); if (S.length < 2) { S.length = 0; S.push({ x: R * 0.2, y: 1 }, { x: -R * 0.2, y: -1 }); } return Rocks.voronoiCells(r.poly, S); }
  // what the pieces function of the cone asks for: the smallest stone that stays a body
  minBody(n) { return n < 60 ? 420 : n < 85 ? 620 : 950; }
  // ---------- the rock breaker ----------
  // the block that holds the others up: the biggest one that has come to rest in the hopper or across the mouth
  worst(x, y) { let w = null, v = 0; for (const b of this.rocks) { const r = b.rock; if (r.steel || b.y > 130 || b.y < -760 || Math.hypot(b.vx, b.vy) > 260) continue; if (x !== undefined) { const d = Math.hypot(b.x - x, b.y - y); if (r.De > 200 && d < r.rad + 70 && 1 / d > v) { v = 1 / d; w = b; } continue; } const q = r.De * (r.big ? 1.6 : 1) * (1 + clamp((b.y + 560) / 420, 0, 1)) * (b === this.stuck ? 2 : 1); if ((r.De > 420 || b === this.stuck) && q > v) { v = q; w = b; } } return w; }
  breaker(auto) { const B = this.brk, b = this.worst(); if (B.on > 0 || !b) return false; B.b = b; B.on = 7; B.hit = 0; B.auto = auto ? 1 : 0; B.hand = null; B.blows = 0; this.emit('breakerGo'); this.event('breaker', { auto: !!auto }); return true; }
  // the player's finger in the picture (x, y in the machine's units): the hammer goes where he points and strikes as long as he holds; a tap is
  // three blows. true: it was meant for a stuck block, the picture must not move with it
  tap(x, y, phase) {
    const B = this.brk, H = B.hand;
    if (phase === 'up') { if (!H || !H.down) return false; H.down = 0; B.on = Math.min(B.on, B.near ? 0.42 : 0.9); return true; }
    if (phase === 'down') {
      const near = (b) => b && !b.dead && Math.hypot(b.x - x, b.y - y) < b.rock.rad + 90 ? b : null; let b = near(this.stuck); if (!b) for (const q of this.rocks) if (q.rock.big && q.y < 60 && Math.hypot(q.vx, q.vy) < 90 && Math.hypot(q.x - x, q.y - y) < q.rock.rad + 30) b = q;
      if (!b) return false; B.b = b; B.hand = { x, y, down: 1, t: 0 }; B.on = 1; B.auto = 0; B.blows = 0; this.emit('breakerGo'); return true;
    }
    if (!H || !H.down) return false; if (phase === 'move') { H.x = x; H.y = y; } H.t = 0; return true;
  }
  get jam() { const b = this.stuck && !this.stuck.dead ? this.stuck : null; if (!b) return null; const r = b.rock; return { x: b.x, y: b.y - r.rad, work: clamp((r.blow || 0) / this.need(r), 0, 1), b, hand: !!(this.brk.hand && this.brk.on > 0) }; }
  need(r) { return 4 + r.De / 200; }                       // blows before a block falls apart
  breakerStep(dt) {
    const B = this.brk, H = B.hand, park = { x: 500, y: -900 }; let b = B.b && !B.b.dead ? B.b : null;
    if (H && H.down) { H.t += dt; if (H.t > 12) H.down = 0; B.on = Math.max(B.on, 0.4); if (!b) { b = B.b = this.worst(H.x, H.y); if (!b) B.on = Math.min(B.on, 0.4); } }
    if (B.on > 0) { B.on -= dt; if (!b && !(H && H.down)) { const n = this.stuck && !this.stuck.dead ? this.stuck : null; if (n && !H) B.b = b = n; else { B.on = 0; B.b = null; } } } else if (H) B.hand = null;
    let T = park; if (B.on > 0 && b) { T = { x: b.x + 6, y: b.y - Math.min(b.rock.rad * 0.72, 150) }; if (H) { const dx = H.x - b.x, dy = H.y - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, b.rock.rad * 0.6 / d); T = { x: b.x + dx * k, y: b.y + dy * k }; } }
    const k = 1 - Math.exp(-dt * (B.on > 0 ? H ? 11 : 5 : 2.4)); B.x += (T.x - B.x) * k; B.y += (T.y - B.y) * k; B.hit = Math.max(0, B.hit - dt * 8); B.cd = Math.max(0, (B.cd || 0) - dt); B.near = Math.hypot(T.x - B.x, T.y - B.y) < 30;
    if (B.on > 0 && b && B.near && B.cd <= 0) {
      B.cd = H ? 0.135 : 0.17; B.hit = 1; B.blows++; this.D.blows++; this.kick = Math.max(this.kick, H ? 1.6 : 0.8); const r = b.rock, n0 = r.blow || 0; r.blow = n0 + (H ? 1.25 : 1); b.vy += 30; this.emit('breaker', { x: B.x, y: B.y, hit: true, mat: r.mat.key }); const n = this.need(r);
      for (const q of [0.28, 0.62]) if (n0 < n * q && r.blow >= n * q) { r.dmg = Math.max(r.dmg, r.hp * (q + 0.1)); const p = b.toLocal(B.x, B.y); this.addCrack(r, p.x * 0.7, p.y * 0.7, 1.2 + this.rng() * 1.1 - b.a, 0.9); this.emit('crackle', { x: B.x, y: B.y, size: r.De }); }
      if (r.blow >= n) { const c = this.burst(r, r.De > 800 ? 4 : 3, [b.toLocal(B.x, B.y + 20)]); if (c.length > 1) { const was = this.stuck === b; this.emit('split', { x: b.x, y: b.y, mat: r.mat.key }); this.emit('dust', { x: b.x, y: b.y, amount: 1.8, mat: r.mat.key }); this.kick = 5; if (H && was) { this.slowT = 0.3; this.event('unjam', { hand: true }); } this.pieces(b, this.loosen(c), { x: b.x, y: b.y }, r.mass * 0.01, false); if (!B.auto) this.event('broke'); if (was) { this.stuck = null; this.stuckT = 0.8; } B.b = null; } }
    }
  }
  // ---------- grains ----------
  partStep(dt) {
    this.buildGrid(); const G = this.grid, cs = 48, g = this.g, P = this.parts, big = this._big; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.st === 0) {
        p.vy += g * dt; p.vx *= 0.996; p.x += p.vx * dt; p.y += p.vy * dt; const l0 = G.get(Math.floor(p.x / cs) * 4096 + Math.floor(p.y / cs));
        for (const l of [l0, big]) if (l) for (const s of l) {
          const a = s.aabb; if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1) continue; const wv = s.wv, wn = s.wn, rr = s.body.rock ? 0 : Math.min(5, p.r * 0.5); let best = -Infinity, bi = -1;
          for (let k = 0; k < wv.length; k++) { const d = wn[k].x * (p.x - wv[k].x) + wn[k].y * (p.y - wv[k].y); if (d > rr) { bi = -1; break; } if (d > best) { best = d; bi = k; } } if (bi < 0) continue;
          const n = wn[bi]; p.x += n.x * (rr - best + 0.2); p.y += n.y * (rr - best + 0.2); const b = s.body, sx = b.type ? b.vx - b.w * (p.y - b.y) : 0, sy = b.type ? b.vy + b.w * (p.x - b.x) : 0, rx = p.vx - sx, ry = p.vy - sy, vn = rx * n.x + ry * n.y;
          if (vn < 0) { const tx = rx - vn * n.x, ty = ry - vn * n.y, k = Math.max(0, 1 + 0.42 * vn / (Math.hypot(tx, ty) || 1)); p.vx = sx + tx * k - vn * n.x * 0.15; p.vy = sy + ty * k - vn * n.y * 0.15; }
        }
        if (p.y > GG.OUT + this.my) { p.st = 1; p.vx = clamp(p.vx, -120, 120); } else if (Math.abs(p.x) > 960 || p.y > 760 && Math.abs(p.x) > 640) { p.x = (this.rng() - 0.5) * 500; p.y = -480; p.vx = p.vy = 0; }
      } else if (p.st < 5) this.fall(p, p.r, dt);
      if (!p.gone) P[w++] = p;
    }
    P.length = w;
  }
  // ---------- under the crusher: free fall round the eccentric, the surge pocket with its apron feeder, the belt ----------
  // Everything that has fallen stays itself all the way: the stones and the coarse chips are bodies in a small world of their own (at half the
  // rate of the chamber), lie on each other, sink as the apron pulls the lowest away and ride off on its plates and the belt. The finest grains
  // run down between them. `trap`: those stones (the name the drawing knows)
  static pitW(y) { const Q = GG.POCKET; return lerp(Q.w, Q.w1, clamp((y - 1180) / (Q.bot - 1180), 0, 1)); }
  static beltY(x) { const [a, b] = GG.BELT; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  buildPit() {
    const W = this.pw = new Phys.World({ gy: this.g, velIters: 5, posIters: 1 }), b = new Phys.Body(Phys.STATIC), Q = GG.POCKET, [a0, a1] = GG.APRON, o = { friction: 0.35, restitution: 0.03 }, w = GyrSim.pitW, q = (f, ...p) => b.addShape(p.map(([x, y]) => ({ x, y })), f), [c, d] = GG.BELT, X = 1000; W.sleepLin = 0;
    q(o, [-w(1180) - 160, 1000], [-w(1180), 1000], [-w(1180), 1180], [-w(1180) - 160, 1180]); q(o, [-w(1180) - 160, 1180], [-w(1180), 1180], [-Q.w1, Q.bot], [-Q.w1 - 160, Q.bot]); q(o, [-Q.w1 - 160, Q.bot], [-Q.w1, Q.bot], [-Q.w1, a0[1] + 40], [-Q.w1 - 160, a0[1] + 40]);
    q(o, [w(1180), 1000], [w(1180) + 160, 1000], [w(1180) + 160, 1180], [w(1180), 1180]); q(o, [w(1180), 1180], [w(1180) + 160, 1180], [w(Q.gate) + 60, Q.gate], [w(Q.gate), Q.gate]);
    this.pan = q({ friction: 1, restitution: 0.02, surfaceVel: { x: 0, y: 0 } }, [-Q.w1 - 20, a0[1]], [a1[0], a1[1]], [a1[0] + 14, a1[1] + 12], [a1[0] + 14, a1[1] + 90], [-Q.w1 - 20, a0[1] + 90]);
    const l = Math.hypot(d[0] - c[0], d[1] - c[1]); q({ friction: 1, restitution: 0.02, surfaceVel: { x: this.beltV * (d[0] - c[0]) / l, y: this.beltV * (d[1] - c[1]) / l } }, [c[0] - 60, GyrSim.beltY(c[0] - 60)], [X, GyrSim.beltY(X)], [X, GyrSim.beltY(X) + 60], [c[0] - 60, GyrSim.beltY(c[0] - 60) + 60]);
    q(o, [c[0] - 90, 1846], [c[0] - 50, 1846], [c[0] - 30, 1960], [c[0] - 90, 1960]); W.add(b);
  }
  // p: a stone (p.rock) that has left the crusher, or a grain
  toPit(p) {
    const R = p.rock, r = p.r, v = R ? R.poly : r >= 7.5 ? [0, 1, 2, 3, 4, 5].map(i => ({ x: Math.cos(i * TAU / 6) * r * 0.92, y: Math.sin(i * TAU / 6) * r * 0.92 })) : null; if (!v) { p.st = 6; return; }
    const b = new Phys.Body(Phys.DYNAMIC, p.x, p.y, R ? p.a : p.rot); b.addShape(v, { friction: 0.62, restitution: 0.04 }); b.setMass(p.kg, p.kg * Poly.inertia(v)); b.linDamp = 0.1; b.angDamp = 1.6; b.canSleep = false; b.vx = p.vx; b.vy = p.vy; b.w = p.w || 0; b.user = p; this.pw.add(b);
    if (R) { b.rock = R; R.passed = true; this.trap.push(b); } else { p.st = 5; p.b = b; }
  }
  fall(p, r, dt) {
    if (p.st === 1) {
      p.vy += this.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const lim = GyrSim.pitW(p.y) - r, hub = p.y > 800 && p.y < 1200 ? 262 + r * 0.6 : 0; if (Math.abs(p.x) > lim) { p.x = Math.sign(p.x) * lim; p.vx = -Math.sign(p.x) * Math.max(30, Math.abs(p.vx) * 0.4); } if (Math.abs(p.x) < hub) { p.x = Math.sign(p.x || 1) * hub; p.vx = Math.sign(p.x) * 70; }
      if (p.y > 1180) { if (p.mat.steel || p.rock) { p.gone = 1; this.toPit(Object.assign({}, p, { gone: 0 })); } else this.toPit(p); }
    } else if (p.st === 4) { p.x += this.beltV * dt; p.y = GyrSim.beltY(p.x) - p.off; if (!p.counted && p.x > GG.SCALE) { p.counted = 1; this.weigh(p); } if (p.x > GG.BELT[1][0] + 700) p.gone = 1; }
  }
  // the fine grains: down between the stones, along with the apron, onto the belt
  sift(p, dt) {
    p.vy += this.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const r = p.r, ay = GG.APRON[0][1];
    const L = this.pitG.get(Math.floor(p.x / 64)); if (L) for (const s of L) { const a = s.aabb; if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1) continue; const wv = s.wv, wn = s.wn; let best = -Infinity, bi = -1; for (let k = 0; k < wv.length; k++) { const d = wn[k].x * (p.x - wv[k].x) + wn[k].y * (p.y - wv[k].y); if (d > r) { bi = -1; break; } if (d > best) { best = d; bi = k; } } if (bi < 0) continue; const n = wn[bi], b = s.body; p.x += n.x * (r - best); p.y += n.y * (r - best); p.vx = b.vx + n.x * 20 + (n.y < -0.5 ? n.x * 40 : 0); p.vy = Math.min(p.vy * 0.3, 60) + b.vy * 0.5; }
    if (p.x < GG.APRON[1][0] + 6) { const w = p.y < GG.POCKET.gate ? GyrSim.pitW(p.y) - r : GG.APRON[1][0] + 8; if (p.x < -GyrSim.pitW(p.y) + r) p.x = -GyrSim.pitW(p.y) + r; else if (p.x > w) p.x = w; if (p.y > ay - r) { p.y = ay - r; p.vy = 0; p.vx = this.apron; } }
    else { const y = GyrSim.beltY(p.x) - r; if (p.y > y) { p.y = y; p.vy = 0; p.vx = this.beltV; p.off = r; if (p.x > 760) p.st = 4; } }
  }
  pitStep(dt) {
    const Q = this.pocket, S = this.stepN, end = 900, lost = (b) => !isFinite(b.x + b.y) || b.y > 2060 || Math.abs(b.x) > 1100; let kg = 0;
    const lv = Q.kg / GG.POCKET.cap; Q.lvl += (lv - Q.lvl) * Math.min(1, dt * 3); const want = clamp((Q.lvl - 0.2) * 2.2, 0, 1.6), v = Q.kg > 1 ? 26 + 115 * want : 0; this.apron += (v - this.apron) * Math.min(1, dt * 2.5); this.apronX += this.apron * dt; this.pan.surfaceVel.x = this.apron;
    if (S % 2) return; dt *= 2; this.pw.step(dt); for (const e of this.pw.events) if (e.speed > 260 && this.time - (this.pitHit || 0) > 0.05) { const a = e.A.body.user, b = e.B.body.user, p = a || b; this.pitHit = this.time; this.emit('impact', { x: e.x, y: e.y, v: e.speed * this.mmpx / 1000, m: Math.min(a ? a.kg : 1e9, b ? b.kg : 1e9), belt: e.y > 1700, mat: p.mat.key }); } this.pw.events.length = 0;
    const G = this.pitG = new Map(), T = this.trap; let w = 0;
    const back = (b) => { b.x = (this.rng() - 0.5) * 300; b.y = 1240; b.a = 0; b.vx = b.vy = b.w = 0; b.dirty = true; this.D.back++; };
    for (const b of T) { const p = b.user; if (lost(b)) back(b); if (b.x > end) { this.pw.remove(b); this.fly.push(Object.assign(p, { x: b.x, y: b.y, a: b.a, w: 0, va: 0, vx: this.beltV, vy: 0, off: GyrSim.beltY(b.x) - b.y, st: 4 })); continue; } T[w++] = b; if (b.x < 640) kg += p.kg; const s = b.shapes[0]; for (let c = Math.floor(s.aabb.x0 / 64), e = Math.floor(s.aabb.x1 / 64); c <= e; c++) { let l = G.get(c); if (!l) G.set(c, l = []); l.push(s); } } T.length = w;
    for (const p of this.parts) { if (p.st === 5) { const b = p.b; if (lost(b)) back(b); p.x = b.x; p.y = b.y; p.rot = b.a; if (b.x > end) { this.pw.remove(b); p.b = null; p.off = GyrSim.beltY(b.x) - b.y; p.st = 4; } } else if (p.st === 6) this.sift(p, dt); if (p.st > 4 && p.x < 640) kg += p.kg; }
    Q.kg = kg;
    // a stone that lies across the gate is shaken loose: nothing may stop the way out
    if (kg > 60 && this.time - (this.passT || 0) > 0) { const out = T.some(b => b.x > 420 && b.x < 900) || this.parts.some(p => p.st === 5 && p.x > 420); if (out) this.passT = this.time + 3.5; else { this.passT = this.time + 0.4; for (const b of T) if (b.x > 120 && b.y > 1480) { b.vx += 160; b.vy -= 120 * this.rng(); b.w += (this.rng() - 0.5) * 4; } } }
  }
  weigh(p) {
    if (p.mat.steel) { this.bal.steelOut++; this.emit('steelOut'); this.event('steelOut'); return; }
    this.bal.out += p.kg; this.outKg.push([this.time, p.kg]); let i = 0; while (i < this.SZ.length && p.size > this.SZ[i]) i++; this.hist[i] += p.kg; this.flatKg += p.kg * p.flat; this.shapeKg += p.kg; this.wear = Math.min(1, this.wear + p.kg / this.tier.kg * p.mat.ai * 0.55);   // EST: about an hour of gneiss
  }
  inside() { let k = 0; for (const b of this.trap) if (!b.rock.steel) k += b.user.kg; for (const b of this.rocks) if (!b.rock.steel) k += b.rock.mass; for (const p of this.parts) if (!p.counted) k += p.kg; for (const p of this.fly) if (!p.counted && !p.mat.steel) k += p.kg; return k; }
  // ---------- meters, watchman ----------
  meters(dt) {
    const f = [0, 0], h = [0, 0]; let hop = 0; for (const b of this.rocks) { const r = b.rock; if (b.y > 760 + this.my) continue; if (b.y > 20) f[b.x > 0 ? 1 : 0] += r.A; else { hop += r.A; h[b.x > 0 ? 1 : 0] += r.A; } } for (const s of [0, 1]) this.high[s] = h[s] / 130000;
    for (const s of [0, 1]) this.fill[s] += (clamp(f[s] / 74000, 0, 1.3) - this.fill[s]) * Math.min(1, dt * 4);
    const lv = clamp((f[0] + f[1]) / 148000, 0, 1.1) * 0.5 + clamp(hop / 260000, 0, 1.5) * 0.5; this.level += (lv - this.level) * Math.min(1, dt * 3);
    const T0 = 9; for (const [q, key] of [[this.outKg, 'tphOut'], [this.inKg, 'tphIn']]) { const w = key === 'tphIn' ? 40 : T0; while (q.length && q[0][0] < this.time - w) q.shift(); let s = 0; for (const e of q) s += e[1]; const t = s / Math.min(w, Math.max(key === 'tphIn' ? 30 : 3, this.time)) * 3.6 * this.K; this[key] += (t - this[key]) * Math.min(1, dt * 1.5); }
    const k = Math.exp(-dt / 16); for (let i = 0; i < this.hist.length; i++) this.hist[i] *= k; this.flatKg *= k; this.shapeKg *= k;
  }
  // a bridge: the mouth on one side is blocked, the chamber under it runs empty although there is stone above
  bridge(dt) {
    const run = this.m.state === 'run' && this.clearing <= 0; let c = null; if (run) for (const s of [0, 1]) { if (this.fill[s] > 0.42) continue; let up = 0, top = null, tv = 0; for (const b of this.rocks) if ((b.x > 0 ? 1 : 0) === s && b.y < 60 && b.y > -620 && !b.rock.steel && Math.hypot(b.vx, b.vy) < 120) { up += b.rock.A; const v = b.rock.De * (1 + clamp((b.y + 560) / 420, 0, 1)); if (v > tv) { tv = v; top = b; } } if (up > 30000 && top && top.rock.De > 200) c = top; }
    if (this.wedged) { if (this.wedged.dead) this.wedged = null; else if (this.clearing > 0) { const b = this.wedged; this.wedged = null; b.type = Phys.DYNAMIC; b.setMass(b.rock.mass, b.rock.mass * Poly.inertia(b.rock.poly)); } else { c = this.wedged; this.calm = 0; } }
    // never one bridge after the other: for a while after the last one a new arch is shaken down by the strokes
    this.calm = Math.max(0, this.calm - dt); this.sinceJam += dt; if (this.stuck) { this.sinceJam = 0; this.calm = 17; } else if (c && this.calm > 0) { c.vy += 90; c.w += (this.rng() - 0.5) * 1.6; if ((this.shakeT = (this.shakeT || 0) + dt) > 2.5) { this.shakeT = 0; this.crush(c, { ang: 1.5, cm: { x: c.x, y: c.y - 20 }, cf: { x: c.x, y: c.y + 20 }, n: 2, s: c.x > 0 ? 1 : 0 }); } c = null; }
    if (this.wedged && !run) return; if (c) { this.stuckT += dt; if (this.stuckT > 1.6 && !this.stuck) { this.stuck = c; this.D.bridges++; this.event('bridge'); } else if (this.stuck) this.stuck = c; } else { this.stuckT = Math.max(0, this.stuckT - dt * 1.5); if (!this.stuckT) this.stuck = null; }
    if (this.stuck && this.stuckT > (this.set.auto ? 7 : 12) && this.brk.on <= 0) this.breaker(true);   // the shift's own operator sees it too, but he takes his time
  }
  watch(dt) {
    const M = this.m, on = M.state === 'run' && M.w > 0.8 * M.w0 && this.clearing <= 0;
    for (const b of this.rocks.slice()) {
      const r = b.rock; if (b.dead) continue; const y = b.y, ax = Math.abs(b.x);
      if (this.world.pointQuery(b.x, b.y, q => !q.body.rock).length || ax > 960 || y < -2400) { if ((r.inT = (r.inT || 0) + dt) > 0.4) { r.inT = 0; b.x = (b.x > 0 ? 1 : -1) * 330; b.y = -620; b.vx = b.vy = b.w = 0; b.dirty = true; this.D.back++; } } else r.inT = 0;
      if (!on || y < 40) { r.lowY = y; r.hangT = 0; continue; }
      if (r.lowY === undefined || y > r.lowY + 9) { r.lowY = y; r.hangT = 0; } else if ((r.hangT = (r.hangT || 0) + dt) > 4.5) { r.hangT = 0; this.D.freed++; if (r.steel) this.tramp = { b, s: b.x > 0 ? 1 : 0, up: 60, t: 0, last: this.time + 2 }; else this.crush(b, { ang: 0, cm: { x: b.x - r.rad * 0.5, y }, cf: { x: b.x + r.rad * 0.5, y }, n: 2, s: b.x > 0 ? 1 : 0 }); }
    }
  }
  // every stroke is heard and seen: full, it grinds and breathes dust at the gap; empty, it only clacks
  strokes() {
    const M = this.m; if (M.w < 0.4 * M.w0) return; const c = Math.sin(M.theta), was = this._c ?? c; this._c = c;
    for (const s of [0, 1]) if (s ? was > 0 && c <= 0 : was < 0 && c >= 0) { const f = clamp(this.fill[s], 0, 1.1), k = s ? 1 : -1, y = 520 + this.my; if (f > 0.45) { this.emit('grind', { x: k * 250, y, mass: 0.2 + 0.3 * f }); if (this.rng() < 0.6 * f) this.emit('dust', { x: k * (230 + this.rng() * 50), y: y + this.rng() * 120, amount: 0.5 + f * 0.6, mat: this.mat.key }); } else if (f < 0.15 && this.rng() < 0.5) this.emit('impact', { x: k * 250, y, v: 0.5, m: 40, steel: true }); }
  }
  // 0..1: choked, the motor under its limit, no bridge standing, a product the next machine can take, nothing tripped lately
  rate(dt) {
    const M = this.m, run = M.state === 'run' && this.clearing <= 0, up = (v, a, b) => clamp((v - a) / (b - a), 0, 1); if (!run) this.calmT = M.state === 'trip' ? -14 : Math.min(this.calmT, 0); else this.calmT += dt; const d = this.sizeAt(0.8);
    const g = !run ? 0 : (0.5 * up(this.level, 0.12, 0.5) + 0.5 * up((this.fill[0] + this.fill[1]) / 2, 0.1, 0.72)) * (0.88 + 0.12 * up(this.loadS, 0.45, 0.8)) * (1 - 0.7 * up(this.loadS, 1.05, 1.3)) * (this.stuck ? 0.7 : 1) * (this.tramp ? 0.5 : 1) * (0.55 + 0.45 * (1 - up(d ?? 170, 175, 250))) * (0.6 + 0.4 * up(this.tphOut, 700, 1500)) * up(this.calmT, 0, 4);
    this.good += (g - this.good) * Math.min(1, dt / 2.5);
  }
  // ---------- one step ----------
  step(dt) {
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.4; }   // the moment a bridge gives way
    this.time += dt; this.stepN++; this.kick *= Math.exp(-dt * 9); this.loadS += (this.load - this.loadS) * Math.min(1, dt / 1.6); this.strokes(); this.drive(dt); this.mantle(dt); this.pose(dt); this.truckStep(dt); this.breakerStep(dt);
    const run = this.m.w > 1; for (const b of this.rocks) { b.canSleep = false; if (!b.awake) b.wake(); if (!b.rock.steel) b.shapes[0].friction = b.y > -420 && run ? 0.22 : 0.5; }
    this.world.step(dt); for (const b of this.rocks) if (b.vy < -430 && b.y > -900) b.vy = -430;   // (a squeezed block hops, it does not fly out over the rim)
    this.crushStep(dt);
    for (const e of this.world.events) { if (e.speed < 200) continue; const a = e.A.body.rock, b = e.B.body.rock, m = Math.min(a ? a.mass : 1e9, b ? b.mass : 1e9), v = e.speed * this.mmpx / 1000; this.emit('impact', { x: e.x, y: e.y, v, m, steel: !a || !b || a.steel || b.steel, mat: (a || b).mat.key }); if (m > 90 && m < 1e8 && v > 2.4) { this.emit('thud', { x: e.x, y: e.y, m, v }); this.kick = Math.max(this.kick, Math.min(3.4, m / 260 + v * 0.25)); } }
    this.world.events.length = 0; const out = GG.OUT + this.my;
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const b = this.rocks[i], r = b.rock; if (r.nipped > 0) r.nipped -= dt; else if (r.crushT > 0) r.crushT = Math.max(0, r.crushT - dt * 0.15); if (b.y < out - 60 || Math.abs(b.x) > 640) continue;
      this.removeRock(b); if (this.tramp && this.tramp.b === b) this.tramp = null; this.fly.push({ rock: r, poly: r.poly, x: b.x, y: b.y, a: b.a, va: clamp(b.w, -5, 5), w: clamp(b.w, -5, 5), vx: clamp(b.vx, -150, 150), vy: Math.min(b.vy, 900), kg: r.mass, mat: r.mat, size: ConeSim.sieve(r.minW, r.De, r.th * this.mmpx), flat: r.minW / Math.max(1, r.De) < 0.6 ? 1 : 0, id: r.id, st: 1 });
    }
    if (this.metal && this.metal.dead) this.metal = null;
    const F = this.fly; let w = 0; for (const p of F) { if (p.st === 1) p.a += p.va * dt; this.fall(p, p.rock ? p.rock.minW / this.mmpx * 0.5 : p.r, dt); if (!p.gone) F[w++] = p; } F.length = w; this.pitStep(dt);
    if (this.stepN % 2 === 0) this.partStep(dt * 2); if (this.stepN % 6 === 0) { this.meters(dt * 6); this.bridge(dt * 6); this.rate(dt * 6); } if (this.stepN % 30 === 0) this.watch(dt * 30);
  }
}
GyrSim.SZ = [8, 16, 32, 45, 63, 90, 125, 180, 250, 350, 500]; GyrSim.LOADKG = 3300;
for (const k of ['addRock', 'removeRock', 'addCrack', 'crackSize', 'crackRock', 'buildGrid', 'emit']) GyrSim.prototype[k] = Sim.prototype[k];
for (const k of ['drive', 'setRpm', 'on', 'event', 'take', 'grain', 'pieces', 'passing', 'sizeAt', 'dispose', 'pickMat', 'unput']) GyrSim.prototype[k] = ConeSim.prototype[k];
Object.defineProperty(GyrSim.prototype, 'cubic', Object.getOwnPropertyDescriptor(ConeSim.prototype, 'cubic'));
GyrSim.RATE = { bridge: 0.32, trip: 0.04, steel: 0.06, worn: 0.01 };    // EST, per minute of play while nobody is looking
GyrSim.viewsOf = () => GyrSim.VIEWS;
GyrSim.VIEWS = { Crusher: [-1040, -1180, 880, 1240], Station: [-2490, -2440, 990, 2060], Chamber: [-560, -440, 560, 830], Below: [-640, 1000, 1500, 2060] };
// ---------- the station: what the player sees and can do (docs/STATIONS.md) ----------
GyrSim.GREEN = [0.4, 1];
// steel that is still above the mantle, in the body of the truck or in the hopper
GyrSim.steelNear = (m) => m.rocks.some(b => b.rock.steel && b.y < 420) || !!m.truck && m.truck.ph === 'dump' && m.truck.load.some(i => i.steel);
Stations.add({
  id: 'gyr', name: 'Gyratory crusher', short: 'Gyratory', blurb: 'Quarry trucks tip straight into it. The biggest blocks of all, crushed slowly and without a pause.', kind: 'line',
  owned: (s) => !!(s && s.up && s.up.gyr),
  RATE: GyrSim.RATE,
  make: (s, o = {}) => { const mats = MillBase.matsOf(s), m = new GyrSim({ seed: o.seed, weather: o.weather, set: o.set, plant: o.plant, mats, mat: mats.slice().sort((a, b) => b[1] - a[1])[0][0].key }); m.settle(); return m; },
  ui: {
    timeK: 1, views: (m) => GyrSim.viewsOf(m),
    rows: (m) => [
      { id: 'feed', lab: 'Trucks', min: 0, max: m.tier.tph[1], step: 100, get: () => m.set.auto ? clamp(Math.round(m.tphIn / 100) * 100, 0, m.tier.tph[1]) : m.set.tph, set: (v) => { m.set.auto = false; m.set.tph = clamp(v, 0, m.tier.tph[1]); }, show: (v) => `${Math.round(v)}<small> t/h</small>`, auto: { get: () => m.set.auto, tog: () => { m.set.auto = !m.set.auto; if (!m.set.auto) m.set.tph = clamp(Math.round(m.tphIn / 100) * 100, 0, m.tier.tph[1]); return m.set.auto ? 'Auto: the next truck comes when there is room for its load.' : 'By hand: the trucks come at the rate you set, full hopper or not.'; } } },
      { id: 'css', lab: 'Setting', min: m.tier.css[0], max: m.tier.css[1], step: 5, get: () => m.set.css, set: (v) => m.setCss(v), show: (v) => `${Math.round(v)}<small> mm</small>` },
      { id: 'rpm', lab: 'Speed', min: 95, max: 170, step: 5, get: () => m.set.rpm, set: (v) => m.setRpm(clamp(v, 95, 170)), show: (v) => `${Math.round(v)}<small> rpm</small>` }
    ],
    btns: (m) => [
      { t: () => m.m.state === 'run' ? 'Stop' : 'Start', small: () => m.m.state === 'trip' ? 'lower first' : m.clearing > 0 ? 'wait' : 'crusher', cls: () => m.m.state === 'run' ? 'red' : m.m.state === 'stop' && !(m.clearing > 0) ? 'green' : '', on: () => { if (m.m.state === 'run') { m.stop(); return null; } if (m.m.state === 'trip') return ['The motor has tripped on a full chamber. Press Lower first.', 'bad']; if (m.clearing > 0) return ['Wait until the mantle is up again.', 'warn']; m.start(); return null; } },
      { t: 'Breaker', small: () => m.brk.on > 0 ? 'at work' : m.stuck ? 'bridge!' : 'big blocks', cls: () => m.stuck && !(m.brk.on > 0) ? 'call' : '', on: () => m.breaker() ? null : m.brk.on > 0 ? null : 'No block up there is too big for the crusher now.' },
      { t: 'Lower', small: 'the mantle', cls: () => m.m.state === 'trip' || GyrSim.steelNear(m) && !(m.clearing > 0) ? 'call' : '', on: () => m.clear() ? ['The piston lets the mantle down. Coarse stone falls straight through.', 'warn'] : null },
{ t: () => m.m.state === 'stop' ? 'New liners' : 'Truck', small: () => m.m.state === 'stop' ? `${Math.round(m.wear * 100)}% worn` : m.truck ? 'on its way' : 'call one', cls: () => m.m.state === 'stop' ? m.wear > 0.6 ? 'call' : '' : !m.truck && m.level < 0.4 && m.m.state === 'run' ? 'green' : '', on: () => { if (m.m.state === 'stop') { m.reline(); return 'New liners on the mantle and in the bowl.'; } return m.callTruck() ? null : 'One truck at a time: there is only one place to tip.'; } }
    ],
    gauges: (m) => [
      { lab: 'Motor', sub: '', get: () => m.loadS, max: 1.5, band: null, hot: 1.05 },
      { lab: 'Hopper', sub: '', get: () => m.level, max: 1.2, band: GyrSim.GREEN, hot: 1.12 },
      { lab: 'Output', sub: () => `${Math.round(m.tphOut / 10) * 10} t/h`, get: () => m.tphOut / 3600, max: 1, band: null, hot: 9 },
      { lab: 'Efficiency', sub: '', get: () => m.good, max: 1, band: null, hot: 9 }
    ],
    tip: (m) => {
      const M = m.m, A = m.set.auto;
      if (M.state === 'trip') return ['The motor has tripped. Press Lower, then Start.', 'bad'];
      if (m.clearing > 0) return ['Mantle down. What was stuck falls through.', 'warn'];
      if (M.state === 'stop') return [m.wear > 0.6 ? 'Stopped. A good moment for new liners.' : 'Stopped. Press Start.', 'warn'];
      if (m.tramp) return ['Steel! The mantle drops to let it pass.', 'warn'];
      if (GyrSim.steelNear(m)) return ['Steel in the load. Press Lower and it falls straight through.', 'warn'];
      if (m.brk.on > 0) return [m.brk.hand ? 'Hold on until it splits.' : 'The breaker is splitting the block.', ''];
      if (m.stuck) return ['Blocks are stuck in the mouth. Hold a finger on the marked one.', 'bad'];
      if (M.w < 0.9 * M.w0 && M.runup > 0) return ['Running up to speed.', ''];
      if (m.yieldT > 0 || A && m.loadS > 1.05) return ['Hard blocks. AUTO eases off for a moment.', ''];
      if (M.w < 0.72 * M.w0) return ['The mantle is slowing down. Open the setting.', 'bad'];
      if (m.loadS > 1.1) return ['Too much for the motor. Open the setting a little.', 'warn'];
      if (m.level > 1.08) return ['Hopper full. The truck waits.', ''];
      if (m.time > 12 && m.level < GyrSim.GREEN[0]) return [m.truck ? 'Running low. The next load is coming.' : 'Running low. Call a truck.', m.truck ? '' : 'warn'];
      if (m.wear > 0.8) return ['The liners are nearly worn out. Stop and change them.', 'warn'];
      if ((m.sizeAt(0.8) || 0) > 205) return ['Coarse stone. Close the setting a little.', 'warn'];
      if (m.loadS < 0.72 && m.level > GyrSim.GREEN[0]) return ['Full hopper, power to spare: a tighter setting pays better.', ''];
      if (m.level >= GyrSim.GREEN[0]) return [m.good > 0.9 ? 'Full hopper, hard-working motor. Perfect.' : 'Full hopper. Running well.', ''];
      return ['Filling the hopper.', ''];
    },
    help: ['Trucks tip blocks into the hopper. Keep it full: that is what pays.', 'Blocks stuck in the mouth? Hold a finger on the marked one and the breaker splits it.', 'A tighter setting pays better but works the motor harder. If it trips: Lower, then Start.']
  }
});
// the operator's tools (hand.js): a first, simple `hand`; the owner of the machine makes it exact
Object.defineProperty(GyrSim.prototype, 'hand', { configurable: true, get() { return this._hand || (this._hand = Hand.box(this, { mouth: { x0: -560, x1: 560, y: -700 }, bot: 700, kg: 14000, reach: 6000 })); } }); Hand.give(GyrSim);
