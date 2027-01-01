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
   from about 150 mm. Estimates (marked EST): the throw, the travel of the piston, all forces, the slice factor K, truck size and
   the rate of the trucks. How it stands in the game: docs/PRIMARY.md.
   Nothing here decides that a stone sticks or that the machine stops (Ørjan, 29. and 31.12.2026): the loads are shot rock as the blast leaves
   it, the physics does the rest, and the motor trips on load alone. AUTO is the driver and nothing else.
   ============================================================ */
const GYR = { name: 'Gyratory 1070', mmpx: 3.2, kw: 450, kg: 120000, css: [100, 190], cssStd: 135, tph: [600, 1700], rpm: 135, stroke: 44, Fc: 30e6, ring: 9, heatT: 6, runT: 1.8, life: 450000, paint: [[206, 122, 34], [140, 74, 14]], rust: 0.08 };
// world units (1 = 3.2 mm); 0,0 = the axis at the top of the mantle's crushing face when it stands highest; y down
const GG = {
  P: { x: 0, y: -232 },                                                  // the bearing in the spider: the mantle swings about it
  M: [[92, 0], [122, 250], [176, 505], [262, 700]], NECK: -300, SKIRT: 742,   // the mantle's face (right side), top of its collar, lower edge
  HUB: [[0, -372], [50, -352], [92, -292], [98, -196], [90, -182]],  // the spider's hub, right half
  THROAT: [448, -52], RIM: [880, -560], LRIM: [-690, -640], TOP: -720,                       // top of the concaves, upper edge of the hopper, the level the trucks stand on
  W: 470, OUT: 790, POCKET: { w: 470, top: 1250, bot: 1690, w1: 330, cap: 3500, gate: 1560 },   // surge pocket: half width above and below; kg of the slice when level; how far down its right wall goes
  APRON: [[-300, 1742], [560, 1742]], BELT: [[430, 1920], [1900, 1700]], SCALE: 1180, GROUND: 2130,
  MIRROR: 190,                                                            // the trucks tip from both sides: one on the right is the one on the left mirrored, x -> MIRROR - x
  TAIL: [-690, -1010], BED: 1420, HINGE: [-800, -1200, 230]               // tail of a body tipped right up, its length; its hinge and how far the tail is behind it
};
class GyrSim {
  constructor(o = {}) {
    const T = this.tier = GYR, q = o.set && typeof o.set === 'object' ? o.set : {}, num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
    this.isPlant = 'gyr'; this.mmpx = T.mmpx; this.rng = makeRng(o.seed ?? (Date.now() & 0xffffff)); this.g = 9810 / this.mmpx;
    this.world = new Phys.World({ gy: this.g, velIters: 7, posIters: 2 }); this.world.sleepLin = 12 / this.mmpx;
    this.save = { tier: 1, feeder: 3 }; this.up = {}; this.weather = o.weather || { kind: 'sun', wet: 0, wind: 0.3 }; this.loader = { busy: false };
    this.rocks = []; this.parts = []; this.fly = []; this.fx = []; this.listeners = []; this.time = 0; this.stepN = 0; this.grid = new Map();
    this.minMw = 15; this.K = 2.7; this.KE = 3.6; this.scale = o.scale > 0 ? o.scale : 1;   // EST: the picture is a slice; the whole ring is about K slices. KE: the same for the work on the motor. scale: kilos of the shift behind each kilo here (the game: TL)
    this.lorry = clamp(o.truck ?? 3, 0, 3) | 0; this.twoTrucks = o.truck2 !== false; this.blast = o.blast || { f: 1, n: 1.4, maxMm: 1336 }; this.magnet = !!o.magnet; this.steelOk = o.steel !== false; this.sortMm = o.sortMm > 0 ? o.sortMm : Infinity;   // the truck he owns, his blast plan, a magnet over the belt, the sorting grapple at the face
    this.SZ = GyrSim.SZ; this.mat = MATS[o.mat || 'gneis']; this.mats = o.mats && o.mats.length ? o.mats : [[this.mat, 1]];
    this.set = { css: num(q.css, T.css[0], T.css[1], o.css ?? T.cssStd), rpm: num(q.rpm, 95, 170, T.rpm), tph: num(q.tph, 0, GyrSim.maxTph(T), o.tph ?? GyrSim.EASY), auto: typeof q.auto === 'boolean' ? q.auto : o.auto ?? true };
    this.F = [0, 0]; this.fill = [0, 0]; this.high = [0, 0]; this.level = 0; this.drop = 0; this.clearing = 0; this.tramp = null; this.sumJ = 0; this.good = 0; this.calmT = 0; this.load = 0; this.loadS = 0; this.ease = 0; this.wear = num(q.wear, 0, 1, o.wear ?? 0); this.kick = 0; this.stuck = null; this.dug = 0; this.kit = o.kit; this.overT = 0; this.press = 0; this.heap = 0; this.driver = 0; this.away = 0; this.fitT = num(q.fit, 0, GyrSim.FIT, 0); this.called = false;
    this.D = { crushes: 0, tramps: 0, trips: 0, trucks: 0, loads: 0, blows: 0, back: 0, spill: 0, big: 0, scrap: 0, steelOut: 0, fedKg: 0, madeKg: 0, spillKg: 0 }; this.grade = new Float64Array(12); this.byMat = {};
    this.bal = { in: 0, out: 0, steelIn: 0, steelOut: 0 };
    this.hist = new Float64Array(this.SZ.length + 1); this.flatKg = 0; this.shapeKg = 0; this.outKg = []; this.tphOut = 0; this.inKg = []; this.tphIn = 0;
    this.pocket = { kg: 0, lvl: 0 }; this.trap = []; this.apron = 0; this.apronX = 0; this.beltV = 1900 / this.mmpx;
    this.truck = null; this.brk = { on: 0, x: 420, y: -760, tx: 420, ty: -760, hit: 0 };
    this.build(); this.drive0(); if (o.carry > 0) this.preload(o.carry * 1000 / this.K / this.scale); this.inKg.length = 0; for (let i = 0; i < 4; i++) this.meters(1);   // (the gauges are right from the first picture)
  }
  // ---------- geometry ----------
  // the concaves, right side: from the lower edge up. Its lower part follows the mantle, further up it curves away from it
  static bowl() { const s = GYR.stroke / 2 / GYR.mmpx, c = GYR.css[0] / GYR.mmpx + s, n = GyrSim.lowN(), M = GG.M, at = (p, k) => [p[0] + n.x * k, p[1] + n.y * k]; return [at([M[3][0] + 10, M[3][1] + 24], c), at(M[2], c * 1.5), [352, 262], [426, 60], GG.THROAT]; }
  static lowN() { const [, , a, b] = GG.M, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (b[1] - a[1]) / l, y: -(b[0] - a[0]) / l }; }
  build() {
    const W = this.world, T = this.tier, o = { friction: 0.42, restitution: 0.05 }, n = this.n = GyrSim.lowN(), M = GG.M, P = GG.P; this.strokePx = T.stroke / this.mmpx;
    this.amp = this.strokePx / 2 / Math.abs((M[3][1] - P.y) * n.x - M[3][0] * n.y);
    this.dropMax = 450 / this.mmpx;                        // EST: how far the piston can let the mantle down
    const h = this.headB = new Phys.Body(Phys.KINEMATIC, P.x, P.y, 0); h.tag = 'mantle'; const L = (x, y) => ({ x: x - P.x, y: y - P.y }), u = { side: 'M' }, tr = (a, b) => h.addShape([L(a[0], a[1]), L(b[0], b[1]), L(-b[0], b[1]), L(-a[0], a[1])], { ...o, friction: 0.36, user: u });
    tr([84, GG.NECK], M[0]); tr(M[0], M[1]); tr(M[1], M[2]); tr(M[2], M[3]); tr(M[3], [M[3][0] + 4, GG.SKIRT]); W.add(h);
    const b = this.bowlB = new Phys.Body(Phys.STATIC); b.tag = 'bowl'; this.bowlP = GyrSim.bowl(); const B = this.bowlP, R = GG.RIM, q = (s, ...p) => b.addShape(p.map(([x, y]) => ({ x: x * s, y })), { ...o, user: { side: 'B' } });
    for (const s of [1, -1]) { for (let i = 0; i < 4; i++) q(s, B[i], B[i + 1], [640, B[i + 1][1]], [640, B[i][1]]); }
    const T0 = GG.THROAT, A = GG.LRIM; q(1, T0, R, [R[0] + 120, R[1]], [R[0] + 120, T0[1]]); q(1, [-T0[0], T0[1]], A, [A[0] - 260, A[1]], [A[0] - 260, T0[1]]);
    q(1, R, [R[0], GG.TOP - 26], [R[0] + 260, GG.TOP - 26], [R[0] + 260, R[1]]); q(1, A, [A[0], GG.TOP - 26], [A[0] - 260, GG.TOP - 26], [A[0] - 260, A[1]]);   // the kerb under the trucks, on both sides
    W.add(b);
    const H = GG.HUB, c = this.hubB = new Phys.Body(Phys.STATIC); c.tag = 'hub'; c.addShape([...H, ...H.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => ({ x, y })), { friction: 0.25, restitution: 0.05, user: { side: 'H' } }); W.add(c);
    this.low = this.lowOf(this.set.css); this.pose(0, true); this.buildPit();
  }
  // how far the mantle stands below its highest position for a setting (mm): one unit down opens the gap by n.y
  lowOf(css) { return (css + this.wearMm - this.tier.css[0]) / this.mmpx / -this.n.y; }
  get wearMm() { return this.has('hydro') ? 0 : this.wear * 34; }                 // EST: how much worn liners widen the gap. The piston lifts the mantle after the wear
  get cssTrue() { return this.set.css + this.wearMm; }
  // New liners, by the same rule as at the cone: the machine stands, empty and locked out, and it takes FIT s of play. relineNo(): what has to be done first
  relineNo() { const M = this.m; return this.fitT > 0 ? 'The fitters are still at work.' : M.state === 'trip' ? 'The motor has tripped. Clear it first.' : M.state === 'run' ? 'Stop the trucks, let it run empty, and press Stop. Nobody changes liners in a running crusher.' : this.clearing > 0 ? 'Wait until the mantle is up again.' : this.level > 0.12 || this.rocks.length > 6 ? 'There is stone in the machine. Run it empty first, and stop it again.' : null; }
  reline() { if (this.relineNo()) return false; this.fitT = GyrSim.FIT; this.emit('clearing', { hydro: this.has('hydro') }); return true; }
  relined() { this.fitT = 0; this.wear = 0; this.emit('reline'); this.event('reline'); }
  get my() { return this.low + this.drop; }
  swing(s) { return this.strokePx / 2 * Math.cos(this.m.theta) * (s ? 1 : -1); }
  gapNow(s) { return this.tier.css[0] + (this.my * -this.n.y + this.strokePx / 2 - this.swing(s)) * this.mmpx; }     // mm, across the lower part, side 0 = left, 1 = right
  gapOpen() { return this.tier.css[0] + (this.my * -this.n.y + this.strokePx) * this.mmpx; }
  faceX(y) { const M = GG.M; y -= this.my; if (y <= 0) return M[0][0]; for (let i = 1; i < 4; i++) if (y <= M[i][1]) return lerp(M[i - 1][0], M[i][0], (y - M[i - 1][1]) / (M[i][1] - M[i - 1][1])); return M[3][0]; }
  wallX(y) { const B = this.bowlP; if (y < GG.THROAT[1]) return lerp(GG.THROAT[0], GG.RIM[0], clamp((y - GG.THROAT[1]) / (GG.RIM[1] - GG.THROAT[1]), 0, 1)); for (let i = 3; i >= 0; i--) if (y <= B[i][1]) return lerp(B[i + 1][0], B[i][0], (y - B[i + 1][1]) / (B[i][1] - B[i + 1][1])); return B[0][0]; }
  gapAt(y) { return this.wallX(y) - this.faceX(y); }       // units, straight across
  pose(dt, snap) { const h = this.headB, a = -this.amp * Math.cos(this.m ? this.m.theta : 0), y = GG.P.y + this.my; if (snap) { h.a = a; h.y = y; h.dirty = true; return; } h.w = (a - h.a) / dt; h.vy = (y - h.y) / dt; h.vx = 0; }
  // yesterday's stone: it lies in the hopper from the start, block over block (kg of the slice)
  preload(kg) { let x = -430, y = -420, r0 = 0; for (let n = 0; n < 60 && kg > 40; n++) { const d = this.blockMm(), r = d / 2 / this.mmpx / 0.88; if (x + r0 + r > 560) { x = -430; y -= 300; r0 = 0; } x += r0 + r; const b = this.offer(d, x, y, 0, 0); r0 = r + 6; if (b && b.rock.mass > kg + 2500) { this.unput(b); break; } if (b) kg -= b.rock.mass; } for (let i = 0; i < 260; i++) this.world.step(1 / 240); this.world.events.length = 0; }
  // ---------- problems (docs/PLANT.md) ----------
  get problem() {
    const J = this.jam, c = this.tramp && this.tramp.b, st = c && !c.dead ? c : this.metal && !this.metal.dead ? this.metal : null;
    if (this.m.state === 'trip') return { kind: 'trip', text: 'the motor has tripped on a full chamber', x: 0, y: 300 };
    if (J) return { kind: J.kind, text: 'a block lies across the mouth', x: J.b.x, y: J.b.y };
    if (st) return { kind: 'steel', text: 'steel in the chamber', x: st.x, y: st.y };
    return this.wear > 0.95 ? { kind: 'worn', text: 'the liners are worn out', x: 300, y: 450 } : null;
  }
  // for the tests: something that can happen, put there at once. Nothing holds it but the steel and the stones round it
  cause(kind) {
    if (kind === 'worn') { this.wear = Math.max(this.wear, 0.96); return true; }
    if (kind === 'trip') { if (this.level < 0.5) this.settle(); this.trip('heat'); this.m.heat = 0.9; this.m.w = 0; return true; }
    const s = this.rng() < 0.5 ? 1 : -1;
    if (kind === 'steel') { const y = 60, x = s * (this.faceX(y) + this.wallX(y)) / 2; for (const b of this.rocks.slice()) if (Math.hypot(b.x - x, b.y - y) < b.rock.rad + 90) this.unput(b); const b = this.addRock(this.steelPoly(), x, y, s * 1.3, MATS.steel); if (!b) return false; this.bal.steelIn++; this.emit('steelIn'); return true; }
    for (const q of this.rocks.slice()) if (q.x * s > -80 && q.y > -760 && q.y < 60) this.unput(q); const b = this.offer(1330 + this.rng() * 150, s * 290, -420, 0, 0); if (b) b.rock.big = 1; return !!b;
  }
  trip(why) { const M = this.m; M.state = 'trip'; M.why = why; M.timer = GyrSim.COOL; this.D.trips++; this.calmT = -14; this.dug = 0; this.emit('trip'); this.event('trip', { why }); }
  inChamber(b) { return b.y > -420 && b.y < 760; }
  // for the tests and the pictures: a machine that has been at work for a while. Never used in a shift
  settle() {
    const M = this.m; M.state = 'run'; M.w = M.w0; M.heat = M.stallT = M.runup = M.pendingJ = M.block = 0; this.clearing = this.drop = this.overT = this.press = 0; this.tramp = this.metal = this.stuck = null; this.dug = 0; this.pry = this.lift = null; this.brk.on = 0;
    for (const b of this.rocks.slice()) if (b.rock.steel) { this.removeRock(b); this.bal.steelIn--; }
    this.low = this.lowOf(this.set.css); this.pose(0, true);
    const C = this.rocks.map(b => [b.x, b.y, b.rock.rad]); let hop = 0, cham = 0; for (const b of this.rocks) if (b.y < 20) hop += b.rock.A; else if (b.y < 760) cham += b.rock.A; let n = 0;
    const put = (d, x, y) => { const r = d / 2 / this.mmpx / 0.88; for (const c of C) if (Math.hypot(c[0] - x, c[1] - y) < (c[2] + r) * 0.92) return 0; C.push([x, y, r]); this.offer(d, x, y, 0, 0); n++; return r * r * 2.3; };
    for (let i = 0; i < 240 && cham < 118000; i++) { const y = lerp(520, 40, i / 240), s = i % 2 ? 1 : -1, g = this.gapAt(y); cham += put(Math.min(560, g * 0.8 * this.mmpx * 0.88 * (0.7 + 0.3 * this.rng())), s * (this.faceX(y) + g / 2), y); }
    for (let i = 0; i < 300 && hop < 205000; i++) { const y = lerp(-110, -470, Math.pow(i / 300, 0.8)), d = lerp(300, 720, this.rng()), r = d / 2 / this.mmpx, s = i % 2 ? 1 : -1; hop += put(d, s * lerp(130 + r, this.wallX(y) * (s > 0 ? 1 : 0.82) - r, this.rng()), y); }
    if (n) for (let i = 0; i < 90; i++) this.world.step(1 / 240); for (const b of this.rocks) if (Math.hypot(b.vx, b.vy) > 200) b.vx = b.vy = 0; this.world.events.length = 0;
    this.inKg.length = 0; for (let i = 0; i < 4; i++) this.meters(1); this.loadS = this.load = clamp(this.load, 0.6, 0.9); this.calmT = Math.max(this.calmT, 4); for (let i = 0; i < 4; i++) this.rate(2); return true;
  }
  // ---------- drive (the motor is the one of the cone and the jaw) ----------
  drive0() { const T = this.tier, M = this.m = { theta: 0, state: 'run', pendingJ: 0, block: 0, beltSlip: 0, heat: 0, stallT: 0, amps: 0, power: 0, energyJ: 0, runup: 0, timer: 0, feedV: 0, feedDeck: { aabb: null } }; M.Prated = T.kw * 1000; M.slip = 0.03; this.setRpm(this.set.rpm); M.w = M.w0; }
  setCss(v) { if (!this.has('hydro') && this.m.state === 'run') { this.note = ['Stop the machine first. Without hydraulics the gap is changed by hand.', this.time + 4]; return; } this.set.css = clamp(v, this.tier.css[0], this.tier.css[1]); }
  start() { const M = this.m; if (M.state === 'trip' && !(M.timer > 0)) M.state = 'stop'; if (M.state !== 'stop' || this.clearing > 0 || this.fitT > 0) return false; M.state = 'run'; M.heat *= 0.5; M.stallT = 0; M.runup = 9; this.emit('start'); return true; }
  stop() { const M = this.m; if (M.state !== 'run') return false; M.state = 'stop'; this.emit('stop'); return true; }
  // the piston lets the mantle right down: what is packed or stuck falls through. After a trip this also resets the motor
  clear() { if (this.clearing > 0 || this.fitT > 0 || !this.has('hydro')) return false; this.clearing = 7; if (this.m.state === 'trip') this.m.state = 'stop'; this.emit('clearing', { hydro: true }); this.event('clearing'); return true; }
  // the tools that have a use here (docs/PRIMARY.md): the rock breaker on the edge of the hopper, and the crane's chain. A man with a sledge or a bar has nothing to do in a hole four metres deep
  get tools() { return this.has('breaker') ? ['hammer', 'lift'] : ['lift']; }
  settings() { const s = this.set; return { css: +s.css.toFixed(1), rpm: Math.round(s.rpm), tph: Math.round(s.tph), auto: !!s.auto, wear: +this.wear.toFixed(5), ...(this.fitT > 0 ? { fit: +this.fitT.toFixed(1) } : {}) }; }
  get tphNow() { return this.tphOut; }
  mantle(dt) {
    const k = 1 / this.mmpx, T = this.tier, M = this.m, H = this.has('hydro');
    { const w = this.lowOf(this.set.css), v = (H ? 70 : 12) * k * dt; if (H || M.state !== 'run') this.low += clamp(w - this.low, -v, v); else if (Math.abs(w - this.low) > 0.6) this.set.css = clamp(this.low * this.mmpx * -this.n.y + T.css[0] - this.wearMm, T.css[0], T.css[1]); } this.clearing = Math.max(0, this.clearing - dt);
    if (this.fitT > 0) { M.w *= Math.exp(-dt * 1.5); if (M.w < 0.4 && (this.fitT -= dt) <= 0) this.relined(); }   // (they wait until the mantle stands)
    // the oil under the piston gives when the load is over what the frame can take, and when steel is in there: then it lets the mantle down. That is all it does by itself
    const over = Math.max(...this.F) / T.Fc - 1; let want = over > 0 && H ? Math.min(60 * k, over * 200 * k) : 0, dn = 700 * k, up = 90 * k; if (this.tramp && H) { want = Math.max(want, this.tramp.up); dn = 520 * k; }
    if (this.clearing > 1.5) { want = this.dropMax; dn = 300 * k; }
    const d0 = this.drop, d = d0 + clamp(want - d0, -up * dt, dn * dt); this.drop = d;
    if (over > 0 && d0 < 3 && d >= 3 && !this.tramp && !this.clearing) { this.emit('relief', { x: 0, y: 1000 }); this.event('give'); }
    if (over > 0) M.block = Math.max(M.block, 0.3 + Math.min(0.9, over)); if (d0 > 2 && d <= 2 && !this.clearing) this.emit('impact', { x: 0, y: 960, v: 1.6, m: 900, steel: true });
  }
  // ---------- trucks ----------
  // the trucks can bring half as much again as it is rated for
  static maxTph(T) { return Math.round(T.tph[1] * 2.15 / 50) * 50; }
  // a block of the shot rock, mm: how coarse goes by the blast plan (Sim.blastSpec), and the biggest by the truck that carries it. (EST: what is under 170 mm is in the grains)
  blockMm() { const B = this.blast, n = B.n || 1.4, x50 = 300 * Math.pow(B.f || 1, 0.35); return clamp(x50 / Math.pow(Math.LN2, 1 / n) * Math.pow(-Math.log(1 - this.rng() * 0.999), 1 / n), 170, Math.max(400, B.maxMm || 1336)); }
  makeLoad() {
    const u = this.rng, L = [], area0 = 240000 * GyrSim.LORRY[this.lorry]; let A = 0;
    while (A < area0 && L.length < 44) { const d = this.blockMm(); if (d >= this.sortMm) { this.D.armourT = (this.D.armourT || 0) + 2.7 * 0.55 * Math.pow(d / 1000, 3); A += 2000; continue; } if (L.length > 2 && Math.pow(d / this.mmpx, 2) * 0.72 > (area0 - A) * 1.6) { A += 4000; continue; } L.push({ d, big: d > 1066 ? 1 : 0 }); A += Math.pow(d / this.mmpx, 2) * 0.72; }
    L.sort((a, b) => a.d - b.d); const M = []; for (const it of L) M.splice(Math.floor(u() * (M.length + 1)), 0, it);
    for (const it of M) { const fol = u() * Math.PI; it.poly = Poly.simplify(Rocks.genBlockPoly(it.d / 2 / this.mmpx, it.mat = this.pickMat(), u, fol), 2.4, 0.015); it.fol = fol; it.a = u() * TAU; it.r = Poly.radius(it.poly); it.id = (u() * 1e6) | 0; }
    if (this.steelDue || this.steelOk && u() < GyrSim.STEEL) { this.steelDue = 0; const p = this.steelPoly(); M.splice(1 + Math.floor(u() * 3), 0, { d: 520, poly: p, r: Poly.radius(p), a: 0.1, steel: 1, mat: MATS.steel, id: 1 }); }   // (a broken bucket tooth, by chance in the load)
    // where they lie in the body: s along it from the tail, h above its floor
    const line = []; for (const it of M) { const w = it.r * 0.86; let s = 60 + w, h = w * 0.9, best = null; for (let x = 50 + w; x < Math.max(400, GG.BED * GyrSim.LK[this.lorry]) - 60 - w; x += 22) { let y = w * 0.86; for (const o of line) { const dx = x - o.s, rr = (w + o.w) * 0.92; if (Math.abs(dx) < rr) y = Math.max(y, o.h + Math.sqrt(rr * rr - dx * dx)); } const c = y + x * 0.05; if (!best || c < best.c) best = { c, s: x, h: y }; } if (best) { s = best.s; h = best.h; } it.s = s; it.h = h; it.w = w; line.push(it);
      it.rock = { mat: it.mat, poly: it.poly, rad: it.r, tex: Rocks.genTex(it.mat, it.r, u, it.fol ?? 0), tox: 0, toy: 0, cracks: [], dmg: 0, hp: 1, dirty: true, cv: null, id: it.id, steel: !!it.steel, minW: 1 }; it.x = it.y = 0; }   // (what the drawing needs of a stone)
    return M;
  }
  steelPoly() { const l = 560 / this.mmpx, h = 205 / this.mmpx; return [[-l / 2, -h / 2], [l * 0.26, -h * 0.42], [l / 2, -h * 0.12], [l / 2, h * 0.14], [l * 0.26, h * 0.44], [-l / 2, h / 2]].map(([a, b]) => ({ x: a, y: b, f: false })); }
  steel() { this.steelDue = 1; }                           // in the next load (a test)
  // Tip load: a truck comes, whether there is room or not. Only one can stand at the hopper, and with one truck he waits for the haul
  callLoad() { if (this.truck || this.called || this.away > 0) return false; this.called = true; return true; }
  callTruck() { return this.callLoad(); }
  // AUTO: the driver keeps coming with as many tonnes an hour as he is told, full hopper or not
  truckStep(dt) {
    const S = this.set, M = this.m, L = this.loader; let t = this.truck; L.busy = !!t || this.called || this.away > 0; L.ph = !t ? '' : t.ph === 'dump' ? 'tip' : t.ph; L.t = !t ? 0 : t.ph === 'in' ? 0.5 : t.ph === 'dump' ? 1.5 : t.bed > 0 ? 2.5 : 3 + clamp(t.t / 3.1, 0, 1);   // (loader: what audio.js and the Tip load button listen to)
    this.feedNow = this.tphIn; this.away = Math.max(0, this.away - dt);
    if (S.auto && this.has('auto') && M.state === 'run' && !(this.fitT > 0)) this.driver = Math.min(this.lastKg || 1, this.driver + S.tph / 3.6 / this.K * dt); else this.driver = Math.min(0, this.driver);
    if (!t) {
      const go = this.called || S.auto && this.has('auto') && M.state === 'run' && this.away <= 0 && this.driver >= 0 && S.tph >= 50; if (!go) return;
      this.called = false; this.D.trucks++; this.D.loads++; t = this.truck = { ph: 'in', t: 0, x: -3300, bed: 0, load: this.makeLoad(), side: this.emptier(), n: this.D.trucks, v: 0, slide: 0, kg: 0 }; t.n0 = t.load.length; this.emit('truck'); if (t.load.some(i => i.steel)) this.event('steelComing');
      return;
    }
    t.t += dt; const X0 = -3300;
    if (t.ph === 'in') { const k = clamp(t.t / 1.5, 0, 1), x = X0 * (1 - k) * (1 - k); t.v = (x - t.x) / dt; t.x = x; if (k >= 1) { t.ph = 'dump'; t.t = 0; t.v = 0; } }
    else if (t.ph === 'dump') {
      if (!t.body) this.loadBodies(t); this.tipStep(t, dt);
      if (!t.load.length) { if ((t.done = (t.done || 0) + dt) > 0.3) { this.world.remove(t.body); t.body = null; t.ph = 'out'; t.t = 0; t.b0 = t.bed; this.lastKg = t.kg; this.driver -= t.kg; this.away = this.twoTrucks ? 0 : GyrSim.HAUL[this.lorry]; } }
    } else { t.bed = Math.max(0, t.bed - dt * 0.9); const k = clamp((t.t - 0.2) / 1.3, 0, 1), x = X0 * k * k; t.v = (x - t.x) / dt; t.x = x; if (k >= 1) this.truck = null; }
  }
  // which side the next truck tips from: where the hopper is emptiest. 0 = left, 1 = right
  emptier() { const d = this.fill[0] - this.fill[1]; return Math.abs(d) < 0.06 ? this.D.trucks & 1 : d > 0 ? 1 : 0; }
  // the hinge of the body and the edge of its tail (along its floor), for the truck he has
  bedGeom(x = 0) { const k = GyrSim.LK[this.lorry], ax = GG.TAIL[0]; return { k, x: ax + (GG.HINGE[0] - ax) * k + x, y: GG.TOP + (GG.HINGE[1] - GG.TOP) * k, tail: GG.HINGE[2] * k }; }
  // Tipping is physics, as at the jaw (Ørjan, 1.1.2027: "the load is faked, stones spawn out of it"): every stone in the body of the truck is a real one from the moment it stands
  // at the hopper. The body tips, they slide out over the tail by themselves, and the same stones fall down on those that lie there. Nothing is moved or put in by code
  loadBodies(t) {
    const g = this.bedGeom(), k = g.k, m = t.side ? -1 : 1, hx = t.side ? GG.MIRROR - g.x : g.x, q = (...p) => { const P = p.map(([x, y]) => ({ x: x * k * m, y: y * k })); return m < 0 ? P.reverse() : P; }, bed = t.body = new Phys.Body(Phys.KINEMATIC, hx, g.y, 0), o = { friction: GyrSim.BEDF, restitution: 0.06, tag: 'truck' }; bed.tag = 'truck'; bed.mask = Sim.LOADCAT;
    bed.addShape(q([-1300, -26], [GG.HINGE[2], -26], [GG.HINGE[2], 34], [-1300, 34]), o); bed.addShape(q([-1330, -1100], [-1196, -1100], [-1196, 34], [-1330, 34]), o); t.gate = bed.addShape(q([GG.HINGE[2], -1100], [GG.HINGE[2] + 60, -1100], [GG.HINGE[2] + 60, 34], [GG.HINGE[2], 34]), o); this.world.add(bed); t.calm = 0.35;
    for (const it of t.load) {
      const b = it.b = this.newBody(it.poly, hx + (g.tail - it.s) * m, g.y - 26 * k - it.h, it.a, it.mat, { tex: it.rock.tex }); if (!b) continue;
      for (const k of ['id', 'vpoly', 'cv', 'cvk', 'cvn', 'cvWet', 'cvLook', 'dirty', 'lc', 'lcn', 'lspx', 'lk', 'la', 'lx', 'ly', 'lcon', 'still', 'pa']) if (it.rock[k] !== undefined) b.rock[k] = it.rock[k]; if (b.rock.cv) b.rock.fromLoad = true; if (it.rock.cell) { b.rock.cell = it.rock.cell; if (it.rock.cell.own === it.rock) it.rock.cell.own = b.rock; } it.rock.cv = it.rock.lc = it.rock.cell = null;   // (it keeps its look)
      b.cat = Sim.LOADCAT; b.load = true; b.canSleep = false; if (!it.steel) b.shapes[0].friction = 0.5; this.world.add(b);
    }
    t.load = t.load.filter(it => it.b);
  }
  tipStep(t, dt) {
    const g = this.bedGeom(), m = t.side ? -1 : 1, hx = t.side ? GG.MIRROR - g.x : g.x, tip = t.body.a * m, c = Math.cos(tip), s = Math.sin(tip); let next = t.bed; t.calm -= dt;
    if (t.calm > 0) for (const it of t.load) { it.b.vx *= 0.9; it.b.w *= 0.9; } else next = Math.min(0.92, t.bed + dt * 0.6);
    if (t.gate && t.bed > GyrSim.GATE) { this.world.removeShape(t.gate); t.gate = null; }   // (the raised tail of the body holds the load until it is steep enough, as at the jaw)
    t.body.w = (next - tip) / dt * m; t.bed = next; t.slide = 0;
    for (let i = t.load.length - 1; i >= 0; i--) {
      const it = t.load[i], b = it.b, dx = (b.x - hx) * m, dy = b.y - g.y, u = dx * c + dy * s; if (b.dead || !isFinite(b.x + b.y)) { t.load.splice(i, 1); continue; }
      if (!it.out && u > g.tail) { it.out = true; b.load = false; this.overTail(t, it); }
      if (it.out && (u - b.rock.rad > g.tail || b.y > GG.TOP + 60)) { b.cat = 1; t.load.splice(i, 1); } else if (!it.out) { const v = Math.hypot(b.vx, b.vy); if (v > 80) t.slide = Math.max(t.slide, v); }
    }
  }
  // the middle of a stone has passed the edge of the tail: from now on it is a stone of the plant, the same body
  overTail(t, it) {
    const b = it.b, x = b.x, y = b.y; b.rock.born = this.time; this.rocks.push(b);
    if (it.steel) { this.bal.steelIn++; this.emit('steelIn'); this.event('steelIn'); }
    else {
      const m = b.rock.mass, fine = m * 0.12; this.take(m + fine); t.kg += m + fine; if (it.big) { b.rock.big = 1; this.D.big++; } for (let i = 0; i < 2; i++) this.grain(x + (this.rng() - 0.5) * it.r, y + it.r * 0.6, b.vx * 0.8, b.vy * 0.8, fine / 2, lerp(4, 100, Math.pow(this.rng(), 1.6)), it.mat, 0.2);   // the fines that come with shot rock
      if (m > 150 && this.time - (this.dumpT || -1) > 0.7) { this.dumpT = this.time; this.emit('dump', { x, y, mass: Math.min(90, m * 0.2) }); } this.emit('dust', { x: x + (t.side ? -40 : 40), y: y + 70, amount: 1.4, mat: this.mat.key });
    }
  }
  // a truck that is taken away with its load (the shift is over)
  dropTruck() { const t = this.truck; if (t && t.body) { for (const it of t.load) if (it.b && !it.out && !it.b.dead) this.world.remove(it.b); this.world.remove(t.body); t.body = null; } this.truck = null; }
  offer(d, x, y, vx, vy, mat = this.pickMat()) { const fol = this.rng() * Math.PI, b = this.addRock(Rocks.genBlockPoly(d / 2 / this.mmpx / 0.88, mat, this.rng, fol), x, y, this.rng() * TAU, mat, { fol }); if (b) { b.vx = vx; b.vy = vy; this.take(b.rock.mass); } return b; }
  // ---------- crushing ----------
  crushStep(dt) {
    const M = this.m, tM = new Map(), tB = new Map(), T = this.tier, w01 = clamp(M.w / M.w0, 0, 1.1), spd = clamp(M.w / (T.rpm / 60 * TAU), 0, 1.3), head = this.headB, bowl = this.bowlB;
    for (const b of this.rocks) for (const arb of b.touch) {
      const o = arb.A.body === b ? arb.B.body : arb.A.body, p = arb.pts[0]; if (!p) continue;
      if (o === head) { const sg = arb.A.body === b ? -1 : 1, v = head.velAt(p.x, p.y), vn = (v.x * arb.nx + (v.y - head.vy) * arb.ny) * sg, q = tM.get(b); if (!q || vn > q.vn) tM.set(b, { vn, x: p.x, y: p.y }); }
      else if (o === bowl && p.y > GG.THROAT[1] - 90) tB.set(b, { x: p.x, y: p.y });
    }
    // stone heaped over the spider presses on the stone below, harder and harder: after a while it stops the motor. Where a block lies across the mouth it carries the heap, and that side is spared
    { let q = 0; for (const s of [0, 1]) if (this.fill[s] > 0.45) q += this.high[s] / 2; this.heap = q; this.overT = q > GyrSim.HEAP ? Math.min(30, this.overT + dt) : Math.max(0, this.overT - 2 * dt); this.press = q > GyrSim.HEAP ? GyrSim.OVER * Math.min(0.5, q - GyrSim.HEAP + 0.06) * (1 + this.overT * 0.12) : 0; }
    const want = [0, 0], done = new Set(), Fav = T.Fc / T.ring * (1 - 0.5 * this.wear), give = clamp(1.45 - this.load, 0.25, 1), choke = 0.8 + 0.7 * clamp((this.level - 0.45) / 0.45, 0, 1);   // (worn liners grip worse; a motor near its limit has less left to break stone with; the fuller the chamber, the more stone breaks against stone: choke-fed it takes more, as the cone does)
    for (const [b0, cm] of tM) {
      if (cm.vn < 1 || done.has(b0) || b0.dead) continue; const s = cm.x > 0 ? 1 : 0, prev = new Map([[b0, null]]); let q = [b0], end = null;
      for (let d = 0; d < 3 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tB.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || prev.has(o) || (o.x > 0 ? 1 : 0) !== s) continue; prev.set(o, b); nq.push(o); } } q = nq; }
      if (!end) continue; const chain = []; for (let b = end; b; b = prev.get(b)) chain.push(b);
      const cf = tB.get(end), ang = Math.atan2(cf.y - cm.y, cf.x - cm.x); let w = null, wF = Infinity; const steel = chain.find(b => b.rock.steel);
      for (const b of chain) { done.add(b); const r = b.rock; if (r.steel || r.jam || this.time - r.born < 0.16) continue; const F = Rocks.Fcrit(r, ang) * (1 - 0.35 * r.crushT); if (F < wF) { wF = F; w = b; } }
      if (steel && (!w || chain.length === 1)) { if (this.gapAt(steel.y) < 205) this.trampHit(steel, s, dt); continue; } if (!w) continue;
      want[s] += Math.min(wF, Fav) * T.ring * 0.55; if (wF > Fav) { M.block = Math.max(M.block, 0.5); continue; }
      // big blocks take several squeezes: one crack that grows along the load, and there they part (as in the jaw and the cone)
      const r = w.rock, slow = clamp(150 / r.rad, 0.55, 2.4); r.crushT += dt * GyrSim.BITE * Math.min(9, (Fav / wF - 1) * 1.6 + 1.1) * slow * (0.15 + 0.85 * w01 * w01) * Math.pow(spd, 1.2) * give * choke; r.nipped = 2.5;
      if (r.crushT > 0.3 && r.rad > 20) this.workCrack(w, ang, 0.05 + 0.8 * (Math.min(1, r.crushT) - 0.3) / 0.7);
      if (r.crushT >= 1) this.crush(w, { ang, cm, cf, n: chain.length, s });
    }
    if (this.tramp && this.tramp.b.dead) this.tramp = null;
    if (this.tramp && this.time - this.tramp.last > 1.2) this.tramp = null;   // (it has gone through, or no longer lies between the liners)
    // the packed bed: a tight setting, a full chamber and wet or hard stone make it hard to squeeze (EST)
    const comp = T.stroke / this.gapOpen(), hard = Math.pow(this.mat.is50 / 7.4, 0.6), wet = this.weather.wet > 0.5 ? 1.12 : 1;
    for (const s of [0, 1]) { const cl = Math.max(0, -Math.sin(M.theta) * (s ? -1 : 1)) * w01, bed = (1 + this.press) * Math.pow(clamp(this.fill[s], 0, 1.25), 1.5) * Math.exp(9 * (comp - 0.246)) * hard * wet * cl; want[s] += T.Fc * 0.5 * bed; M.pendingJ += T.kw * 1000 * 0.42 * bed * dt / this.KE; this.F[s] += (want[s] - this.F[s]) * Math.min(1, dt / 0.05); }
  }
  trampHit(b, s, dt) {
    if (!this.has('hydro')) { if (!this.tramp || this.tramp.b !== b) { this.D.tramps++; this.event('tramp'); this.emit('sparks', { x: b.x, y: b.y }); } this.tramp = { b, s, up: 0, t: 0, last: this.time }; this.metal = b; this.m.block = Math.max(this.m.block, 3); return; }
    const t = this.tramp; if (!t || t.b !== b) { this.tramp = { b, s, up: this.drop + 14, t: 0, last: this.time }; if (!b.rock.met) { b.rock.met = 1; this.D.tramps++; } this.emit('relief', { x: b.x, y: b.y }); this.emit('sparks', { x: b.x, y: b.y }); this.event('tramp'); return; }
    t.s = s; t.last = this.time; t.up = Math.min(this.dropMax, t.up + 300 / this.mmpx * dt); this.m.block = Math.max(this.m.block, 0.7); if (this.rng() < dt * 7) this.emit('sparks', { x: b.x, y: b.y });
  }
  crush(b, i) { if (this.lift && this.lift.b === b) return;   // (on the chain)
   
    if (b.dead) return; const r = b.rock, mat = r.mat, R = r.rad, gap = Math.max(20, this.gapAt(b.y)), rel = 2 * R / gap, lp = (p) => b.toLocal(p.x, p.y), a = lp(i.cm), f = lp(i.cf); let cells;
    cells = this.crackCells(r, rel > 1.4 ? 3 : 2);
    if (cells) { /* along the crack that was seen */ } else if (i.n === 1 && this.rng() < 0.6) { const la = Math.atan2(f.y - a.y, f.x - a.x), n = rel > 1.3 ? 2 : 1, L = []; for (let k = 0; k < n; k++) { const off = (n === 1 ? (this.rng() - 0.5) * 0.4 : (k ? 0.3 : -0.3) + (this.rng() - 0.5) * 0.2) * R; L.push({ x: (a.x + f.x) / 2 - Math.sin(la) * off, y: (a.y + f.y) / 2 + Math.cos(la) * off, a: la + (this.rng() - 0.5) * 0.35 }); } cells = Rocks.lineCells(r.poly, L); }
    else cells = this.burst(r, clamp(Math.round(1.8 + rel * 0.9), 2, 5), [{ x: a.x * 0.6, y: a.y * 0.6 }, { x: f.x * 0.6, y: f.y * 0.6 }]);
    if (!cells || cells.length < 2) return; const E = 0.115 * Rocks.bondJ(mat, r.mass, r.De, r.De * 0.5); this.m.pendingJ += E; this.D.crushes++; const fz = { x: (i.cm.x + i.cf.x) / 2, y: (i.cm.y + i.cf.y) / 2 }, fines = 0.02 + 0.03 * (1 - mat.is50 / 12);
    this.emit(r.De > 260 ? 'crush' : 'chip', { x: b.x, y: b.y, size: r.De, mass: r.mass, mat: mat.key, E }); this.emit('dust', { x: fz.x, y: fz.y, amount: Math.min(1.6, 0.3 + r.mass * fines * 0.05), mat: mat.key }); this.pieces(b, this.loosen(cells), fz, r.mass * fines, i.n === 1);
  }
  // broken stone takes more room than whole stone: the pieces are drawn a little smaller, or they would lock together like a jigsaw (the weight is kept)
  loosen(C) { return C.map(q => { const c = Poly.centroid(q); return q.map(p => ({ x: c.x + (p.x - c.x) * 0.955, y: c.y + (p.y - c.y) * 0.955, f: p.f })); }); }
  burst(r, K, S0) { const R = r.rad, dm = 0.62 * Math.sqrt(r.A / K), S = [], add = (x, y) => { if (!Poly.contains(r.poly, x, y)) return; for (const q of S) if ((q.x - x) ** 2 + (q.y - y) ** 2 < dm * dm) return; S.push({ x, y }); }; for (const p of S0) add(p.x, p.y); for (let t = 0; S.length < K && t < 60; t++) add((this.rng() * 2 - 1) * R * 0.85, (this.rng() * 2 - 1) * R * 0.85); if (S.length < 2) { S.length = 0; S.push({ x: R * 0.2, y: 1 }, { x: -R * 0.2, y: -1 }); } return Rocks.voronoiCells(r.poly, S); }
  // what the pieces function of the cone asks for: the smallest stone that stays a body
  minBody(n) { return n < 60 ? 420 : n < 85 ? 620 : 950; }
  // ---------- the rock breaker: the player's tool (hand.js), bought with the kit. Its boom follows the blows and goes home by itself ----------
  breakerBlow(x, y) { const B = this.brk; B.on = 0.5; B.tx = x; B.ty = y; B.hit = 1; this.D.blows++; HandTools.prototype.breakerBlow.call(this, x, y); }
  breakerStep(dt) { const B = this.brk; B.on = Math.max(0, B.on - dt); const on = B.on > 0, k = 1 - Math.exp(-dt * (on ? 16 : 2.4)); B.x += ((on ? B.tx : 500) - B.x) * k; B.y += ((on ? B.ty : -900) - B.y) * k; B.hit = Math.max(0, B.hit - dt * 8); }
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
        if (p.y > GG.OUT + this.my) { p.st = 1; p.vx = clamp(p.vx, -120, 120); } else if (p.y > 760 && Math.abs(p.x) > 640 && Math.abs(p.x) < 960) p.st = 1; else if (Math.abs(p.x) > 960) { this.D.spillKg += p.kg * this.K * this.scale; p.gone = 1; }   // (over the edge: lost on the ground. It was put back on top)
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
  }
  // over the scale on the belt: the day's tonnes, by the sieves of the report and by rock. Steel: the magnet takes it, or it goes out with the stone
  weigh(p) {
    if (p.mat.steel) { this.bal.steelOut++; if (this.magnet) { this.D.scrap++; this.emit('magnet', { x: GG.SCALE, y: 1780 }); this.event('magnet'); } else { this.D.steelOut++; this.emit('steelOut'); this.event('steelOut'); } return; }
    const kg = p.kg * this.K * this.scale; this.D.madeKg += kg; this.grade[Sim.sieveBin(p.size)] += kg; this.byMat[p.mat.key] = (this.byMat[p.mat.key] || 0) + kg;
    this.bal.out += p.kg; this.outKg.push([this.time, p.kg]); let i = 0; while (i < this.SZ.length && p.size > this.SZ[i]) i++; this.hist[i] += p.kg; this.flatKg += p.kg * p.flat; this.shapeKg += p.kg; this.wear = Math.min(1, this.wear + kg / 1000 * p.mat.ai * 1.8 / this.tier.life);   // EST: a set lasts about 450,000 t of gneiss
  }
  dispose() { for (const b of this.rocks.slice()) this.removeRock(b); this.dropTruck(); for (const k of ['rocks', 'parts', 'fly', 'fx', 'trap', 'listeners']) this[k].length = 0; this.grid.clear(); }
  // what is still in the machine, kilos of the shift: it waits there until tomorrow
  leftKg() { return this.inside() * this.K * this.scale; }
  grading() { return { t: Array.from(this.grade, v => v / 1000), total: this.D.madeKg / 1000 }; }
  inside() { let k = 0; for (const b of this.trap) if (!b.rock.steel) k += b.user.kg; for (const b of this.rocks) if (!b.rock.steel) k += b.rock.mass; for (const p of this.parts) if (!p.counted) k += p.kg; for (const p of this.fly) if (!p.counted && !p.mat.steel) k += p.kg; return k; }
  // ---------- meters, watchman ----------
  meters(dt) {
    const f = [0, 0], h = [0, 0]; let hop = 0; for (const b of this.rocks) { const r = b.rock; if (b.y > 760 + this.my) continue; if (b.y > 20) f[b.x > 0 ? 1 : 0] += r.A; else { hop += r.A; h[b.x > 0 ? 1 : 0] += r.A; } } for (const s of [0, 1]) this.high[s] = h[s] / 130000;
    for (const s of [0, 1]) this.fill[s] += (clamp(f[s] / 74000, 0, 1.3) - this.fill[s]) * Math.min(1, dt * 4);
    const lv = clamp((f[0] + f[1]) / 148000, 0, 1.1) * 0.5 + clamp(hop / 260000, 0, 1.5) * 0.5; this.level += (lv - this.level) * Math.min(1, dt * 3);
    const T0 = 9; for (const [q, key] of [[this.outKg, 'tphOut'], [this.inKg, 'tphIn']]) { const w = key === 'tphIn' ? 40 : T0; while (q.length && q[0][0] < this.time - w) q.shift(); let s = 0; for (const e of q) s += e[1]; const t = s / Math.min(w, Math.max(key === 'tphIn' ? 30 : 3, this.time)) * 3.6 * this.K; this[key] += (t - this[key]) * Math.min(1, dt * 1.5); }
    const k = Math.exp(-dt / 16); for (let i = 0; i < this.hist.length; i++) this.hist[i] *= k; this.flatKg *= k; this.shapeKg *= k;
  }
  // Has a block come to lie across the mouth? Seen, not decided: a big one that has not moved for a while over the mantle of a machine that runs, and little
  // stone under it. It gets the advice, and nothing else: nothing holds it but the stones and the steel round it, and it can let go by itself
  jamStep(dt) {
    this.stuckStep(dt); this.ghostStep(); if (this.stepN % 30) return; const on = this.m.state === 'run' && this.clearing <= 0;
    for (const b of this.rocks) {
      const r = b.rock, s = b.x > 0 ? 1 : 0; if (r.steel || b.dead || r.De < 300 || b.y < -520 || b.y > 60 || this.lift && this.lift.b === b) { b.still = null; continue; }
      const q = b.still; if (!on || !q || this.fill[s] - (b.y > 20 ? r.A / 74000 : 0) > 0.45 || Math.hypot(b.x - q.x, b.y - q.y) > 14) { b.still = { x: b.x, y: b.y, t: this.time }; continue; }
      if (!this.stuck && this.time - q.t > 4) { this.stuck = { b, kind: 'bridge', free: 1, ph: 'jam', t: 0, x: b.x, y: b.y }; this.D.jams = (this.D.jams || 0) + 1; this.event('jam', { kind: 'bridge' }); }
    }
  }
  // out over the wall of the hopper: it lies on the ground, lost from the day
  watch() { for (const b of this.rocks.slice()) if (!(this.lift && this.lift.b === b) && (Math.abs(b.x) > 1000 || !isFinite(b.x + b.y) || b.y > 900)) { const kg = b.rock.steel ? 0 : b.rock.mass; this.removeRock(b); this.bal.spill = (this.bal.spill || 0) + kg; this.D.spill++; this.D.spillKg += kg * this.K * this.scale; } }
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
    this.time += dt; this.stepN++; if (this.m.state === 'trip') this.m.timer = Math.max(0, (this.m.timer || 0) - dt); else this.m.timer = GyrSim.COOL; this.kick *= Math.exp(-dt * 9); this.loadS += (this.load - this.loadS) * Math.min(1, dt / 1.6); this.strokes(); this.drive(dt); this.mantle(dt); this.pose(dt); this.truckStep(dt); this.breakerStep(dt); this.jamStep(dt);
    // the whole machine shakes while it runs, and in a slice stones lock into arches far more readily than in a round bowl: so they slip easily
    const run = this.m.w > 1; for (const b of this.rocks) { b.canSleep = false; if (!b.awake) b.wake(); if (!b.rock.steel) b.shapes[0].friction = b.y > -640 && run ? 0.12 : 0.5; }
    this.world.step(dt); for (const b of this.rocks) if (b.vy < -430 && b.y > -900) b.vy = -430;   // (a squeezed block hops, it does not fly out over the rim)
    this.crushStep(dt);
    for (const e of this.world.events) { if (e.speed < 200 || e.A.body.load || e.B.body.load) continue; const a = e.A.body.rock, b = e.B.body.rock, m = Math.min(a ? a.mass : 1e9, b ? b.mass : 1e9), v = e.speed * this.mmpx / 1000; this.emit('impact', { x: e.x, y: e.y, v, m, steel: !a || !b || a.steel || b.steel, mat: (a || b).mat.key }); if (m > 90 && m < 1e8 && v > 2.4) { this.emit('thud', { x: e.x, y: e.y, m, v }); this.kick = Math.max(this.kick, Math.min(3.4, m / 260 + v * 0.25)); } }
    this.world.events.length = 0; const out = GG.OUT + this.my;
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const b = this.rocks[i], r = b.rock; if (r.nipped > 0) r.nipped -= dt; else if (r.crushT > 0) r.crushT = Math.max(0, r.crushT - dt * 0.15); if (b.y < out - 60 || Math.abs(b.x) > 640) continue;
      this.removeRock(b); if (this.tramp && this.tramp.b === b) this.tramp = null; this.fly.push({ rock: r, poly: r.poly, x: b.x, y: b.y, a: b.a, va: clamp(b.w, -5, 5), w: clamp(b.w, -5, 5), vx: clamp(b.vx, -150, 150), vy: Math.min(b.vy, 900), kg: r.mass, mat: r.mat, size: ConeSim.sieve(r.minW, r.De, r.th * this.mmpx), flat: r.minW / Math.max(1, r.De) < 0.6 ? 1 : 0, id: r.id, st: 1 });
    }
    if (this.metal && (this.metal.dead || !this.tramp && this.m.state === 'run')) this.metal = null;
    const F = this.fly; let w = 0; for (const p of F) { if (p.st === 1) p.a += p.va * dt; this.fall(p, p.rock ? p.rock.minW / this.mmpx * 0.5 : p.r, dt); if (!p.gone) F[w++] = p; } F.length = w; this.pitStep(dt);
    if (this.stepN % 2 === 0) this.partStep(dt * 2); if (this.stepN % 6 === 0) { this.meters(dt * 6); this.rate(dt * 6); } if (this.stepN % 30 === 0) this.watch();
  }
}
GyrSim.SZ = [8, 16, 32, 45, 63, 90, 125, 180, 250, 350, 500]; GyrSim.FIT = 12.5; GyrSim.COOL = 4; GyrSim.EASY = 1450; GyrSim.LK = [0.62, 0.75, 0.88, 1]; GyrSim.STEEL = 0.03; GyrSim.GATE = 0.62; GyrSim.BEDF = 0.25; GyrSim.BRIM = 0.84; GyrSim.BITE = 0.5; GyrSim.OVER = 10; GyrSim.HEAP = 0.6;   // FIT: about 40 minutes of the shift. STEEL (EST): the share of the loads that hold a broken tooth. BRIM: a hopper that is full
GyrSim.prototype.CHIPS = 0.6; GyrSim.LORRY = [0.3, 0.5, 0.75, 1]; GyrSim.HAUL = [4, 7, 10, 13];   // tractor, 25, 40 and 60 t: how much they bring, and with only one of them how long he is away. LK: their size in the picture. COOL: the overload relay, s
for (const k of ['addRock', 'newBody', 'removeRock', 'addCrack', 'crackSize', 'crackRock', 'mainCrack', 'workCrack', 'crackCells', 'buildGrid', 'emit']) GyrSim.prototype[k] = Sim.prototype[k];
for (const k of ['drive', 'setRpm', 'on', 'event', 'take', 'grain', 'pieces', 'passing', 'sizeAt', 'pickMat', 'unput']) GyrSim.prototype[k] = ConeSim.prototype[k];
Object.defineProperty(GyrSim.prototype, 'cubic', Object.getOwnPropertyDescriptor(ConeSim.prototype, 'cubic'));
GyrSim.KIT = ['breaker', 'auto', 'hydro'];                      // no feeder to control and no belt before it for a magnet: the trucks tip straight into it
GyrSim.RATE = {};
GyrSim.viewsOf = () => GyrSim.VIEWS;
GyrSim.VIEWS = { Crusher: [-1040, -1180, 880, 1240], Station: [-2100, -2440, 2290, 2190], Chamber: [-560, -440, 560, 830], Below: [-640, 1000, 1500, 2060] };
// ---------- the station: what the player sees and can do (docs/STATIONS.md) ----------
GyrSim.GREEN = [0.4, 1];
// steel that is still above the mantle, in the body of the truck or in the hopper
GyrSim.steelNear = (m) => m.rocks.some(b => b.rock.steel && b.y < 420) || !!m.truck && m.truck.ph === 'dump' && m.truck.load.some(i => i.steel);
Stations.add({
  id: 'gyr', name: 'Gyratory crusher', short: 'Gyratory', blurb: 'Trucks tip straight into it. The most tonnes of all, crushed slowly and without a pause.', kind: 'line',
  owned: (s) => !!(s && s.up && s.up.gyr),
  RATE: GyrSim.RATE, KIT: GyrSim.KIT, SAY: { bridge: 'A block lies across the mouth.' },
  make: (s, o = {}) => { const mats = MillBase.matsOf(s); return new GyrSim({ ...o, mats, mat: mats.slice().sort((a, b) => b[1] - a[1])[0][0].key }); },
  ui: {
    timeK: 1, views: (m) => GyrSim.viewsOf(m),
    rows: (m) => [
      !m.has('auto') ? { id: 'feed', lab: 'Hopper', min: 0, max: 1, step: 0.01, only: true, get: () => m.level, set: () => {}, show: (v) => `${Math.round(v * 100)}<small> %</small>`, auto: { get: () => false, tog: () => null } } :
      { id: 'feed', lab: 'Trucks', min: 0, max: GyrSim.maxTph(m.tier), step: 10, big: 200, get: () => m.set.tph, set: (v) => { m.set.tph = clamp(v, 0, GyrSim.maxTph(m.tier)); }, show: (v) => `${Math.round(v)}<small> t/h</small>`, auto: { get: () => m.set.auto, tog: () => { m.set.auto = !m.set.auto; return m.set.auto ? 'The driver keeps coming, full hopper or not. You say how many tonnes an hour.' : 'The driver waits. Tap Tip load for each load.'; } } },
      { id: 'css', lab: 'Setting', min: m.tier.css[0], max: m.tier.css[1], step: 5, get: () => m.set.css, set: (v) => m.setCss(v), show: (v) => `${Math.round(v)}<small> mm</small>` },
      { id: 'rpm', lab: 'Speed', min: 95, max: 170, step: 5, get: () => m.set.rpm, set: (v) => m.setRpm(clamp(v, 95, 170)), show: (v) => `${Math.round(v)}<small> rpm</small>` }
    ],
    btns: (m) => [
      { t: () => m.m.state === 'run' ? 'Stop' : 'Start', small: () => m.fitT > 0 ? 'locked out' : m.m.state === 'trip' ? 'tripped' : m.clearing > 0 ? 'wait' : 'crusher', cls: () => m.m.state === 'run' ? 'red' : m.m.state === 'stop' && !(m.clearing > 0) && !(m.fitT > 0) ? 'green' : '', on: () => {
        if (m.m.state === 'run') { m.stop(); return null; } if (m.fitT > 0) return ['The fitters are still at work.', 'warn']; if (m.clearing > 0) return ['Wait until the mantle is up again.', 'warn'];
        if (m.m.state === 'trip' && m.m.timer > 0) return ['Give the motor a moment to cool down.', 'warn']; const full = m.level > 0.8; m.start(); return full ? [m.has('hydro') ? 'It starts under a full load. If it trips again, tap Lower first.' : 'It starts under a full load. If it trips again, open the setting while it stands.', 'warn'] : null; } },
      ...(m.has('hydro') ? [{ t: 'Lower', small: 'the mantle', cls: () => m.m.state === 'trip' && !(m.clearing > 0) ? 'call now' : '', on: () => m.clear() ? ['The piston lets the mantle down. Coarse stone falls straight through.', 'warn'] : null }] : []),
      { t: 'New liners', small: () => m.fitT > 0 ? `${Math.max(1, Math.ceil(m.fitT / GyrSim.FIT * 40))} min left` : `${Math.round(m.wear * 100)}% worn`, cls: () => m.wear > 0.85 ? 'call' : '', parts: true, on: () => { const no = m.relineNo(); if (no) return [no, 'warn']; m.reline(); return 'Locked out. The fitters change the liners: about 40 minutes.'; } }
    ],
    gauges: (m) => [
      { lab: 'Motor', sub: '', get: () => m.loadS, max: 1.5, band: null, hot: 1.05 },
      { lab: 'Hopper', sub: '', get: () => m.level, max: 1.3, band: GyrSim.GREEN, hot: GyrSim.BRIM },
      { lab: 'Output', sub: () => `${Math.round(m.tphOut / 10) * 10} t/h`, get: () => m.tphOut / 3000, max: 1, band: null, hot: 9 },
      { lab: 'Efficiency', sub: '', get: () => m.good, max: 1, band: null, hot: 9 }
    ],
    tip: (m) => {
      const M = m.m, A = m.set.auto && m.has('auto'), H = m.has('hydro'), B = m.has('breaker'), J = m.jam;
      if (m.note && m.time < m.note[1]) return [m.note[0], 'warn'];
      if (m.fitT > 0) return ['New liners: the fitters are at work, about ' + Math.max(1, Math.ceil(m.fitT / GyrSim.FIT * 40)) + ' min left.', ''];
      if (M.state === 'trip') return [m.metal && !m.metal.dead ? H ? 'Steel has stopped it. Tap More, then Lower. Then Start.' : 'Steel has stopped it. Lift it out with the chain, then Start.' : H ? 'The motor has tripped. Tap More, then Lower. Then Start.' : 'The motor has tripped on a full machine. Open the setting so that it drains, then Start.', 'bad'];
      if (m.clearing > 0) return ['Mantle down. What lies there falls through.', 'warn'];
      if (J) return [B ? 'A block lies across the mouth. Pick Breaker and hold your finger on it.' : 'A block lies across the mouth. Pick Chain and lift it out.', 'bad'];
      if (M.state === 'stop') return ['Stopped. Press Start.', 'warn'];
      if (m.tramp) return H ? ['Steel! The mantle drops to let it pass.', 'warn'] : ['Steel between the liners! Stop, and lift it out with the chain.', 'bad'];
      if (GyrSim.steelNear(m)) return ['Steel in the load! ' + (H ? 'The mantle will drop to let it pass.' : 'Stop, and lift it out with the chain before it goes in.'), 'warn'];
      if (M.w < 0.9 * M.w0 && M.runup > 0) return ['Running up to speed.', ''];
      if (M.w < 0.72 * M.w0) return ['The mantle is slowing down. Hold the trucks!', 'bad'];
      if (m.loadS > 1.05) return [m.level > GyrSim.BRIM - 0.06 ? 'Stone heaped on the crusher: the motor is far too heavy. Hold the trucks!' : 'Too much for the motor. Open the setting a little.', 'bad'];
      if (m.level > GyrSim.BRIM || m.press > 0) return ['The hopper is heaped up. Hold the trucks, or the motor trips.', 'bad'];
      if (m.level > GyrSim.BRIM - 0.08) return [A ? 'Nearly too full. Fewer trucks.' : 'Nearly too full. Wait with the next load.', 'warn'];
      if (m.wear > 0.85) return ['The liners are nearly worn out. Change them in the Workshop after the shift, or run it empty and do it now.', 'warn'];
      if (m.time > 12 && m.level < 0.12) return [m.truck ? 'Running low. The next load is coming.' : A ? 'Running low. Ask for more tonnes an hour.' : 'Running low. Tap Tip load.', m.truck || m.away > 0 ? '' : 'warn'];
      if (m.level >= GyrSim.GREEN[0]) return [m.good > 0.9 ? 'Full hopper, hard-working motor. Perfect.' : 'Full hopper. Running well.', ''];
      return ['It crushes as fast as you feed it.', ''];
    },
    help: ['Trucks tip shot rock into the hopper. Keep it well filled, but not heaped up: then the motor trips.', 'A block bigger than the mouth lies across it, and the side under it runs empty. Split it with the breaker, or lift it out with the chain.', 'A tighter setting gives finer stone and fewer tonnes. If it trips, let it drain before you press Start.']
  }
});
// the operator's tools (hand.js)
giveStuck(GyrSim); GyrSim.prototype.hardStart = true;
Object.defineProperty(GyrSim.prototype, 'hand', { configurable: true, get() { return this._hand || (this._hand = Hand.box(this, { mouth: { x0: -590, x1: 590, y: -330 }, bot: 760, kg: 14000, reach: 6500, worker: () => ({ x: 900, y: GG.TOP }), hang: () => -600, sling: 20, inMouth: (b) => !b.rock.steel && Math.abs(b.x) < 600 && b.y > -500, aside: (b, L) => { if (b.rock.steel) { this.bal.steelOut++; this.D.scrap++; } else { this.bal.out += b.rock.mass; this.D.asideKg = (this.D.asideKg || 0) + b.rock.mass * this.K * this.scale; } this.emit(b.rock.steel ? 'scrap' : 'setAside', { x: L.ax, y: L.ay, hoist: true }); }, blow: { x: GG.RIM[0] + 74, y: -1106, r: 1720, low: 60, own: true }, free: (b, how) => this.handFree(b, how) })); } }); Hand.give(GyrSim);
