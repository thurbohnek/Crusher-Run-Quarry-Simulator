'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   cone.js — cone crusher, cut through the middle. No DOM here.
   The head hangs from a pivot above and is swung by an eccentric below: when the left side closes, the right side opens.
   The bowl (outer liner) screws up and down to change the setting; hydraulic cylinders hold it down. Too much force
   lifts it (ring bounce), and steel lifts it all the way until the piece has passed.
   Stones, cracks and the grid are the game's own (rocks.js, sim.js). The contract for the game is in docs/STATIONS.md.

   Real numbers (makers' brochures, see RESEARCH-MECH): size, weight, motor power, setting range, tonnes per hour.
   Estimates (marked EST): throw, eccentric speed, clamp force, how force grows with a tight setting, share of flat stone,
   how fast the liners wear, and for Cone 1800 the setting and feed ranges at the coarse end.
   ============================================================ */
const CONES = [
  { id: 0, name: 'Cone 800', head: 800, mmpx: 0.8, kw: 90, kg: 5400, css: [10, 32], cssStd: 20, feedMm: [25, 96], tph: [40, 170], rpm: 340, K: 8.8, stroke: 24, Fc: 1150e3, ring: 7.2, paint: [[58, 110, 160], [38, 78, 118]], rust: 0.16 },
  { id: 1, name: 'Cone 1200', head: 1200, mmpx: 1.2, kw: 250, kg: 15800, css: [14, 46], cssStd: 30, feedMm: [38, 145], tph: [80, 440], rpm: 290, K: 8.2, stroke: 36, Fc: 2700e3, ring: 7.2, paint: [[214, 160, 40], [160, 112, 22]], rust: 0.05 },
  { id: 2, name: 'Cone 1800', head: 1800, mmpx: 1.8, kw: 600, kg: 68700, css: [19, 64], cssStd: 44, feedMm: [57, 216], tph: [175, 1150], rpm: 240, K: 7, stroke: 53, Fc: 5300e3, ring: 7.2, paint: [[178, 58, 40], [122, 34, 24]], rust: 0.03 }
];
// all in world units (1 unit = mmpx mm); 0,0 = the machine's axis at the top of the crushing face; y down
const CG = {
  P: { x: 0, y: -208 },                                   // pivot of the head
  M: [[62, -160], [190, -20], [330, 200], [500, 400]],    // the mantle, from the feed plate down (right side)
  OPEN: 178, PAR: 0.84,                                   // feed opening; how much of the lower face is parallel to the bowl
  THROAT: -345, RIM: [430, -500],                         // top of the bowl, rim of the hopper
  // everything goes from left to right: pile, dumper, hopper, feeder, cone, belt, heap
  BELT_Y: 1000, BELT_X0: -470, SCALE: 640, INC: 1000, HEAD: [1590, 670], HEAP: 1810,   // product belt: tail, belt scale, foot of the incline, head; the middle of the heap under it
  FEED_Y: -780, FEED_X: -170, FEED_X0: -1520,             // the feeder under the hopper
  HOP: { L: [-1650, -1470], l: [-1520, -780], R: [-740, -1400], r: [-930, -1080] },   // the feed hopper: left wall from rim to belt, right wall from rim to the gate over the belt
  TERR: -960, EDGE: -1580, LIP: [-1690, -1500], AWAY: -5600,   // the ground the dumper drives on, the retaining wall under its edge, the lip of the dumper's skip when it stands at the hopper, where it comes from
  GROUND: 1130, OUT: 424
};

// ---------- what the cone and the gyratory share: stones that stick until somebody frees them (docs/PLANT.md C2), and the parts of the kit (C) ----------
// In the cone a stone that sticks lies there by itself (S.free, seen by stillStep). In the gyratory, and where a test asks for it, it is held where it
// lodged (a kinematic body, r.jam) and lets go when the sledge or the breaker has split it, when the pry bar has worked on
// it or the chain has taken it (hand.js calls hand.free), and when the hydraulics open the machine. Never by itself, never by a touch
const FULLKIT = { breaker: true, auto: true, vfd: true, hydro: true, guard: true };
const Stuck = {
  // the parts the machine has. Missing = all of them. Something left out of the object = not fitted
  set kit(k) { this._kit = k && typeof k === 'object' ? k : FULLKIT; this.up.breaker = this._kit.breaker === true ? 2 : 0; if (!this._kit.auto && this.set) this.set.auto = false; }, get kit() { return this._kit || FULLKIT; },
  has(n) { return !!this.kit[n]; },
  get bare() { return !this.has('auto') || !this.has('hydro'); },
  // seconds between two stones that stick (EST), GAP on the class: [bare, every part fitted, spread], in the player's seconds (playK: how slowly the picture runs, game.js st.k)
  gapT() { const C = this.constructor, K = C.KIT, W = C.GAPW, f = K.reduce((t, n) => t + (this.has(n) ? W ? W[n] : 1 / K.length : 0), 0), [a, b, v] = C.GAP || [70, 180, 0.25]; return lerp(a, b, f) * (1 - v + 2 * v * this.rng()); },
  lodge(b, kind, P, T = 0.24) { const r = b.rock; r.jam = 1; r.lodge = null; b.type = Phys.KINEMATIC; b.invM = b.invI = 0; b.vx = b.vy = b.w = 0; this.stuck = { b, kind, P, ph: 'seat', t: 0, T }; },
  stuckStep(dt) {
    const S = this.stuck; if (!S) { this.nextJam = Math.max(0, this.nextJam - (this.m.state === 'run' && !this.tramp && this.clearing <= 0 ? dt : 0)); return; }
    const b = S.b; if (b.dead) { this.letGo('split'); return; } S.t += dt; if (this.clearing > 0) { this.letGo('hydro'); return; }
    if (S.free) { if (Math.hypot(b.x - S.x, b.y - S.y) > 34) this.letGo('self'); return; }   // (nothing holds it but the stones and the steel round it: it can let go by itself)
    if (S.ph === 'seat') { const T = Math.max(dt, S.T - S.t); b.vx = (S.P.x - b.x) / T; b.vy = (S.P.y - b.y) / T; b.w = Math.atan2(Math.sin(2 * (S.P.a - b.a)), Math.cos(2 * (S.P.a - b.a))) / 2 / T; if (S.t >= S.T) { S.ph = 'jam'; S.t = 0; this.kick = 3; this.D.jams = (this.D.jams || 0) + 1; const v = { x: b.x, y: b.y, v: 2.4, m: 120, mat: b.rock.mat.key }; this.emit('impact', v); this.emit('thud', v); this.event('jam', { kind: S.kind }); } }
    else b.vx = b.vy = b.w = 0;
  },
  letGo(how) {
    const S = this.stuck; if (!S) return false; const b = S.b, k = b.x > 0 ? 1 : -1; this.stuck = null; b.still = null; this.nextJam = this.gapT(); this.D.freed2 = (this.D.freed2 || 0) + 1;
    if (!b.dead) { b.rock.jam = 0; b.type = Phys.DYNAMIC; b.setMass(b.rock.mass, b.rock.mass * Poly.inertia(b.rock.poly)); b.vx = b.vy = b.w = 0; b.wake(); if (how === 'pry' || how === 'hydro') { b.w = k * 1.6; b.vy = 160; } }
    if (how !== 'crew' && how !== 'self') { this.slowT = 0.25; this.kick = 4; this.event('unjam', { how, hand: true }); } return true;
  },
  get jam() { const S = this.stuck; if (!S || S.ph !== 'jam' || S.b.dead) return null; const b = S.b, r = b.rock; return { x: b.x, y: b.y - Math.min(r.rad, r.minW / this.mmpx * 0.6 + 20), work: clamp((r.handJ || 0) / this.splitJ(r), 0, 1), b, kind: S.kind, tool: b.y - r.rad * 0.7 < this.hand.mouth.y + 26 ? 'hammer' : 'bar', hand: false }; },
  // a tool has got hold of a stone (hand.js: the bar after 0.8 s of pushing, the chain at once, the sledge when it splits)
  handFree(b, how) {
    const r = b.rock, trip = this.m.state === 'trip' && !this.has('hydro'); 
    // the chain pulls it up through whatever lies on top, as at the jaw: stones have to give way, and it can come to a stop. It counts as out when it hangs clear (ghostStep)
    if (how === 'chain') { this.ghost = b; b.mask = 0xFFFB; if (this.stuck && this.stuck.b === b) this.letGo('chain'); return; }
    if (r.steel) { if (how === 'pry') { this.note = ['The bar cannot shift steel. Use the chain.', this.time + 5]; return; } if (this.tramp && this.tramp.b === b) this.tramp = null; if (trip) this.unTrip(); return; }
    if (this.stuck && this.stuck.b === b) this.letGo(how); else if (trip && how === 'pry' && this.inChamber(b)) this.crush(b, { ang: 0, cm: { x: b.x - 9, y: b.y }, cf: { x: b.x + 9, y: b.y }, n: 2, s: b.x > 0 ? 1 : 0 });
    if (trip && ++this.dug >= Stuck.DIG) this.unTrip();
  },
  // tripped without hydraulics: three stones loosened or lifted out, or the steel, and it can be started again
  unTrip() { this.m.state = 'stop'; this.m.heat = Math.min(this.m.heat, 0.3); this.dug = 0; this.event('dug'); },
  // a stone in the chain: only the hinged plate over the bowl gives way to it. Back to normal when it has dropped past that
  chainOut(b) { const trip = this.m.state === 'trip' && !this.has('hydro'); if (b.rock.steel) { if (this.tramp && this.tramp.b === b) this.tramp = null; if (trip) this.unTrip(); } else if (trip && ++this.dug >= Stuck.DIG) this.unTrip(); },
  ghostStep() { const b = this.ghost; if (b) { if (b.dead) this.ghost = null; else if (this.lift && this.lift.b === b) { if (this.lift.ph === 'hang' && !b.rock.out) { b.rock.out = 1; this.chainOut(b); } } else if (b.y > -560 || !(this.time - (b.rock.letT ?? (b.rock.letT = this.time)) < 2)) { b.mask = 0xFFFF; b.dirty = true; b.rock.out = 0; b.rock.letT = undefined; this.ghost = null; } } if (this.m.state !== 'trip') this.dug = 0; },
  // the blows: what is stuck takes about ten good ones with the sledge, a second or so with the breaker, and shows its cracks on the way
  splitJ(r) { return 60 * Math.sqrt(r.De) + 700; },
  // Blow by blow, as at the jaw: ONE crack from where he hits first, longer with every blow, and when it reaches the other side the stone breaks in two along
  // it. w: how far it has come, 0 … 1. It runs across the stone's long side, so that two short halves come of it. Returns the crack
  crackOn(b, r, x, y, w) {
    let c = r.hand; if (!c || !r.cracks.includes(c)) {
      let xx = 0, yy = 0, xy = 0; for (const q of r.poly) { xx += q.x * q.x; yy += q.y * q.y; xy += q.x * q.y; } const L = Math.atan2(2 * xy, xx - yy) / 2, p = b.toLocal(x, y), ux = Math.cos(L), uy = Math.sin(L), far = Math.max(...r.poly.map(q => Math.abs(q.x * ux + q.y * uy))), t = clamp(p.x * ux + p.y * uy, -far * 0.3, far * 0.3);
      const side = -p.x * uy + p.y * ux >= 0 ? -1 : 1, a = Math.atan2(ux * side, -uy * side) + (this.rng() - 0.5) * 0.3, back = Sim.prototype.chordFrom.call(this, r, ux * t, uy * t, a + Math.PI) * 0.97;   // from the edge he stands at, inwards
      c = r.hand = this.addCrack(r, ux * t - Math.cos(a) * back, uy * t - Math.sin(a) * back, a, 0, true); c.chord = Sim.prototype.chordFrom.call(this, r, c.x, c.y, a); c.br = 0.3 + this.rng() * 0.5;
    }
    c.len = Math.max(c.len, c.chord * clamp(0.1 + 0.9 * w, 0.1, 1)); r.dirty = true; return c;
  },
  halves(r) { const c = r.hand, two = c ? Rocks.lineCells(r.poly, [{ x: c.x, y: c.y, a: c.a }]) : []; return two.length === 2 ? two : Rocks.lineCells(r.poly, [{ x: 0, y: 0, a: c ? c.a : 1.5 }]); },
  strike(b, x, y, E, kind) {
    const r = b.rock; if (!r || b.dead) return 'none'; const jam = !!r.jam || !!(this.stuck && this.stuck.b === b), need = jam ? this.splitJ(r) : Rocks.hpJ(r.mat, r.De), w0 = (r.handJ || 0) / need; r.handJ = (r.handJ || 0) + E * (jam ? kind === 'breaker' ? 0.16 : 0.85 : kind === 'breaker' ? 0.85 : 0.7); const w = r.handJ / need;
    if (jam) this.kick = Math.max(this.kick, 1.4); this.crackOn(b, r, x, y, w); r.dmg = Math.max(r.dmg || 0, r.hp * Math.min(0.5, w * 0.4)); if ((w0 * 3 | 0) < (w * 3 | 0) && w < 1) this.emit('crackle', { x, y, size: r.De });
    if (w < 1) { this.emit('chip', { x, y, mass: 1, mat: r.mat.key }); return 'hit'; }
    const cells = this.halves(r), m = r.mass; if (cells.length < 2) { r.handJ = 0; r.hand = null; return 'hit'; }
    if (!jam && this.hand.free) this.hand.free(b, 'sledge');
    if (this.pieces) this.pieces(b, cells, { x, y }, m * 0.02); else this.handSplit(b, x, y);
    this.emit('split', { x, y, size: r.De, mass: m, mat: r.mat.key }); if (jam) this.letGo('split'); return 'split';
  },
  // steel without a guard: it lies in the feed for a moment, a tap picks it off
  tap(x, y, phase) { if (phase !== 'down' || this.has('guard')) return false; for (const b of this.rocks) if (b.rock.steel && b.y < this.hand.mouth.y + 150 && Math.hypot(b.x - x, b.y - y) < b.rock.rad + 90) { this.removeRock(b); if (this.tramp && this.tramp.b === b) this.tramp = null; if (this.metal === b) this.metal = null; this.bal.steelOut++; this.emit('scrap', { x: b.x, y: b.y }); this.event('steelOff'); return true; } return false; }
};
Stuck.DIG = 3;
Stuck.tripText = (s) => s.metal && !s.metal.dead ? 'Steel has stopped the machine. Take it out with the chain, then Start.' : `The motor has tripped. Loosen ${Stuck.DIG - s.dug} ${Stuck.DIG - s.dug === 1 ? 'stone' : 'stones'} with the pry bar, then Start.`;
// what to do about it, for the strip and the toasts of both machines
Stuck.tip = (s) => {
  if (s.note && s.time < s.note[1]) return [s.note[0], 'warn']; if (s.m.state === 'trip' && !s.has('hydro')) return [Stuck.tripText(s), 'bad'];
  const J = s.jam; if (!J || s.m.state === 'trip') return null; const stand = s.m.state !== 'run';
  if (J.tool === 'hammer' && J.kind !== 'slab') return [s.has('breaker') && s.constructor.KIT.includes('breaker') ? 'A block is stuck. Pick Breaker and hold your finger on it.' : 'A block is stuck. Pick Sledge and hit the top of it until it splits.', 'bad'];
  return [stand ? 'Now the pry bar: push the stuck stone loose. Or lift it out with the chain.' : 'A slab is wedged fast. Stop the machine, then use the pry bar or the chain.', 'bad'];
};
const giveStuck = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(Object.assign(Object.defineProperties({}, Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(Stuck)).filter(([k]) => !['DIG', 'tip', 'tripText'].includes(k)))))));

class ConeSim {
  constructor(o = {}) {
    const T = this.tier = CONES[o.size ?? 1] || CONES[1], q = o.set && typeof o.set === 'object' ? o.set : {}, num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;   // (q: what settings() gave last time; may be missing or damaged)
    this.isPlant = 'cone'; this.mmpx = T.mmpx; this.rng = makeRng(o.seed ?? (Date.now() & 0xffffff));
    this.g = 9810 / this.mmpx; this.beltV = 1250 / this.mmpx; this.feedV = 1150 / this.mmpx;
    this.world = new Phys.World({ gy: this.g, velIters: 6, posIters: 2 }); this.world.sleepLin = 12 / this.mmpx;
    this.save = { tier: 1, feeder: 3 }; this.up = {}; this.weather = o.weather || { kind: 'sun', wet: 0, wind: 0.3 }; this.loader = { busy: false, t: 0, ph: '', x: 0, tilt: 0, load: [], kg: 0 };
    this.rocks = []; this.parts = []; this.fly = []; this.fx = []; this.listeners = []; this.time = 0; this.stepN = 0; this.grid = new Map();
    this.K = T.K; this.KE = 4.2;                            // EST: the picture is a slice; the whole ring is about K slices. Chosen so that a full chamber at the standard setting takes the rated tonnes. KE: the same for the work on the motor
    this.mat = MATS[o.mat || 'gneis']; this.mats = o.mats && o.mats.length ? o.mats : [[this.mat, 1]];   // mats: [[rock, share], ...] of what the face gives
    this.pile = o.pile || null;                              // the pile he crushes from: { mm: [lo, hi], left: tonnes }. The game's own object, `left` is counted down here. None: endless
    this.scale = o.scale > 0 ? o.scale : 1;                  // kilos of the shift behind each kilo the machine takes in this picture's time (the game: TL / its time factor)
    this.SZ = ConeSim.SZ;
    this.set = { css: num(q.css, T.css[0], T.css[1], o.css ?? T.cssStd), rpm: num(q.rpm, T.rpm * 0.7, T.rpm * 1.25, T.rpm), tph: num(q.tph, 0, ConeSim.maxTph(T), o.tph ?? 0), auto: typeof q.auto === 'boolean' ? q.auto : o.auto ?? true };
    this.wear = num(q.wear, 0, 1, o.wear ?? 0); this.good = 0; this.calmT = 0; this.stuck = null; this.dug = 0; this.kit = o.kit; { const V = ConeSim.nearOf(T); this.playK = clamp(Math.sqrt((V[2] - V[0]) * T.mmpx / 3000), 0.6, 1); } this.nextJam = this.gapT() * this.rng(); this.kick = 0; this.slowT = 0; this.loadS = 0; this.load = 0;   // wear: 0 new liners, 1 worn out; good: how well it is run just now
    this.source = o.source || 'belt';                     // 'belt': its own feed belt; 'ext': something above drops stones in (offer)
    this.debt = 0; this.pileT = 0; this.bowlUp = [0, 0]; this.liftV = [0, 0]; this.F = [0, 0]; this.fill = [0, 0]; this.level = 0; this.tramp = null; this.clearing = 0; this.fitT = num(q.fit, 0, ConeSim.FIT, 0);
    this.sumJ = 0; this.D = { crushes: 0, bounces: 0, tramps: 0, trips: 0, spill: 0, loads: 0, fedKg: 0, madeKg: 0, spillKg: 0 }; this.grade = new Float64Array(7); this.lying = []; this.driver = 0; this.lam = this.lam0 = 0.085 * T.mmpx ** 3 / 1.728 * 1.6;   // fedKg, madeKg, spillKg: kilos of the shift
    this.bal = { in: 0, out: 0, spill: 0, steelIn: 0, steelOut: 0 };
    this.hist = new Float64Array(this.SZ.length + 1); this.flatKg = 0; this.shapeKg = 0; this.outKg = []; this.tphOut = 0; this.inKg = []; this.tphIn = 0;
    if (!(q.tph >= 0) && !(this.set.tph > 0)) this.set.tph = ConeSim.maxTph(T) * 0.4;   // the second of the five steps
    this.build(); this.drive0();
  }
  pickMat() { const l = this.mats; if (l.length < 2) return l[0][0]; let t = 0; for (const e of l) t += e[1]; let r = this.rng() * t; for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return l[0][0]; }
  // ---------- problems (docs/PLANT.md): what is wrong now, a real one made at once, and the machine put in order ----------
  get problem() {
    const J = this.jam, c = this.tramp && this.tramp.b, st = c && !c.dead ? c : this.metal && !this.metal.dead ? this.metal : null;
    if (this.m.state === 'trip') return { kind: 'trip', text: 'the motor has tripped on a full chamber', x: 0, y: -60 };
    if (J) return { kind: J.kind, text: 'a slab lies across the feed', x: J.b.x, y: J.b.y };
    if (st) return { kind: 'steel', text: 'steel in the chamber', x: st.x, y: st.y };
    return this.wornOut && this.wear > 0.9 ? { kind: 'worn', text: 'the liners are worn out', x: 470, y: 250 } : null;
  }
  // a stone that was never there: out of the picture and out of the books
  unput(b) { this.take(-b.rock.mass); this.removeRock(b); }
  cause(kind) {
    if (kind === 'worn') { this.wear = Math.max(this.wear, 0.96); this.wornOut = true; return true; }
    if (kind === 'trip') { if (this.level < 0.7) this.settle(); const M = this.m; M.state = 'trip'; M.why = 'heat'; M.w = 0; M.heat = 0.9; this.D.trips++; this.calmT = -12; this.emit('trip'); this.event('trip', { why: 'heat' }); return true; }
    if (kind === 'steel') {
      const s = this.rng() < 0.5 ? 1 : -1, x = s * 262, y = -86; for (const b of this.rocks.slice()) if (Math.hypot(b.x - x, b.y - y) < b.rock.rad + 70) this.unput(b);
      this.metal = this.addSteel(x, y); this.metal.a = s * 1.05; this.metal.vy = 120; this.metal.dirty = true; return true;
    }
    if (this.stuck || this.source !== 'belt') return !!this.stuck; kind = 'slab';     // (any other name for a stuck stone too: old saves may still say 'block')
    const P = this.stuckPose(kind, this.rng() < 0.5 ? 1 : 0), b = this.addStuck(kind, P.x, P.y); if (!b) return false; for (const q of this.rocks.slice()) if (q !== b && !q.rock.steel && Math.abs(q.x - P.x) < b.rock.rad + 10 && Math.abs(q.y - P.y) < b.rock.rad * 0.35 + q.rock.rad) this.unput(q);
    b.a = P.a; b.dirty = true; this.lodge(b, kind, P, 0.02); return true;   // (held by the code: for the tests of the tools only, nothing in a shift asks for it)
  }
  // in order and with a full chamber, at once: for the moment the player arrives
  settle() {
    const M = this.m; M.state = 'run'; M.w = M.w0; M.heat = M.stallT = M.runup = M.pendingJ = M.block = 0; this.clearing = 0; this.bowlUp[0] = this.bowlUp[1] = 0; this.tramp = this.metal = null; this.steelDue = 0;
    if (this.stuck) { const b = this.stuck.b; this.stuck = null; if (!b.dead) this.unput(b); this.nextJam = this.gapT(); } this.dug = 0; this.pry = this.lift = null;
    for (const b of this.rocks.slice()) if (b.rock.steel) { this.removeRock(b); this.bal.steelIn--; } if (this.wornOut) { this.wear = 0; this.wornOut = false; }
    this.lift0 = this.cssLift(this.set.css); this.pose(0, true);
    // stones where there is room, small ones low down, then a moment for them to come to rest
    const T = this.tier, C = this.rocks.map(b => [b.x, b.y, b.rock.rad]), k = 1 / this.mmpx, put = (x, y, r) => { for (const c of C) if (Math.hypot(c[0] - x, c[1] - y) < (c[2] + r) * 0.9) return false; C.push([x, y, r]); this.offer(r * 2 * 0.88 * this.mmpx, x, y, 0, 60); return true; };
    let up = 0, dn = 0; for (const b of this.rocks) if (b.y > -520 && b.y < 400) if (b.y > -40) dn += b.rock.A; else up += b.rock.A; const n0 = this.rocks.length, full = up > 52000 && dn > 24000;
    for (let i = 0; i < 900 && !full && this.rocks.length < 54; i++) {
      const low = i < 360, s = i % 2 ? 1 : -1; let x, y, r; if (low ? dn > 44000 : up > 72000) continue;
      if (low) { y = lerp(330, -20, i / 360); const f = this.faceX(y), g = this.gapAt(s * 9, y); r = Math.min(g * 0.42, T.feedMm[1] * k * 0.52 * (0.55 + 0.45 * this.rng())); x = s * (f + g * (0.5 + (this.rng() - 0.5) * 0.3)); if (r < 11) continue; }
      else { const f = this.mm(); y = lerp(-60, -400, Math.pow((i - 360) / 540, 0.8)); r = lerp(f[0] * 1.4, f[1], this.rng()) * k * 0.55; x = (this.rng() - 0.5) * 2 * (322 - r); if (Math.abs(x) < 110 && y > -210 || y > -180 && Math.abs(x) < this.faceX(y) + r) continue; }
      if (put(x, y, r)) if (low) dn += r * r * 2.3; else up += r * r * 2.3;
    }
    if (this.rocks.length > n0) for (let i = 0; i < 70; i++) this.world.step(1 / 240); for (const b of this.rocks) { if (Math.hypot(b.vx, b.vy) > 200) b.vx = b.vy = 0; b.rock.hangT = 0; } this.world.events.length = 0;
    this.inKg.length = 0; for (let i = 0; i < 4; i++) this.meters(1); this.loadS = this.load = Math.max(0.6, Math.min(0.9, this.load)); this.calmT = Math.max(this.calmT, 4); for (let i = 0; i < 4; i++) this.rate(1.5); return true;
  }
  // ---------- geometry ----------
  static lowerN() { const [a, b] = [CG.M[2], CG.M[3]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (b[1] - a[1]) / l, y: -(b[0] - a[0]) / l, l }; }
  // the bowl's working face (right side) at setting 0 + half the stroke, bowl not screwed up: bottom, start of the parallel zone, mouth
  static bowlPts(strokePx) {
    const n = ConeSim.lowerN(), [, m1, m2, m3] = CG.M, g = strokePx / 2, un = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]), nu = { x: (m2[1] - m1[1]) / un, y: -(m2[0] - m1[0]) / un };
    const t = CG.PAR, pb = [m3[0] + (m2[0] - m3[0]) * t, m3[1] + (m2[1] - m3[1]) * t], ex = 0.03;
    return [[m3[0] + (m3[0] - m2[0]) * ex + n.x * g, m3[1] + (m3[1] - m2[1]) * ex + n.y * g], [pb[0] + n.x * g, pb[1] + n.y * g], [m1[0] + nu.x * CG.OPEN - 6, m1[1] + nu.y * CG.OPEN + 4]];
  }
  build() {
    const T = this.tier, W = this.world, o = { friction: 0.45, restitution: 0.08 }, k = 1 / this.mmpx;
    this.strokePx = T.stroke * k;
    const n = this.n = ConeSim.lowerN(), rx = CG.M[3][0] - CG.P.x, ry = CG.M[3][1] - CG.P.y;
    this.amp = this.strokePx / 2 / Math.abs(-ry * n.x + rx * n.y);
    // the head: one moving body, hung at the pivot
    const head = this.headB = new Phys.Body(Phys.KINEMATIC, CG.P.x, CG.P.y, 0); head.tag = 'mantle';
    const L = ([x, y], s = 1) => ({ x: x * s - CG.P.x, y: y - CG.P.y }), M = CG.M, u = { side: 'M' };
    head.addShape([L(M[1]), L(M[0]), L([0, -184]), L(M[0], -1), L(M[1], -1)].reverse(), { ...o, friction: 0.3, user: u });
    head.addShape([L(M[2]), L(M[1]), L(M[1], -1), L(M[2], -1)], { ...o, user: u });
    head.addShape([L(M[3]), L(M[2]), L(M[2], -1), L(M[3], -1)], { ...o, user: u });
    head.addShape([L([500, 400]), L([500, 440]), L([-500, 440]), L([-500, 400])], { ...o, user: u });
    W.add(head);
    // the bowl: one body for both sides, moved by the setting, by bounce and by the clearing stroke
    const bowl = this.bowlB = new Phys.Body(Phys.KINEMATIC, 0, 0, 0); bowl.tag = 'bowl'; this.bowlP = ConeSim.bowlPts(this.strokePx);
    const [b0, b1, b2] = this.bowlP, R = CG.RIM, tx = b2[0] + 4;
    for (const s of [1, -1]) {
      const q = (...p) => bowl.addShape(p.map(([x, y]) => ({ x: x * s, y })), { ...o, user: { side: 'B' } });
      q(b0, b1, [b1[0] + 130, b1[1]], [b0[0] + 90, b0[1]]); q(b1, b2, [b2[0] + 170, b2[1]], [b1[0] + 130, b1[1]]);
      q(b2, [tx, CG.THROAT], [tx + 150, CG.THROAT], [b2[0] + 170, b2[1]]); q([tx, CG.THROAT], R, [R[0] + 60, R[1]], [tx + 150, CG.THROAT]);
    }
    W.add(bowl);
    if (this.source === 'belt') {
      const f = new Phys.Body(Phys.STATIC); f.tag = 'feed'; const y = CG.FEED_Y, d = y + 650;
      this.feedShape = f.addShape([{ x: -760, y }, { x: CG.FEED_X, y }, { x: CG.FEED_X - 10, y: y + 40 }, { x: -760, y: y + 40 }], { friction: 0.85, restitution: 0.02, surfaceVel: { x: 0, y: 0 }, tag: 'belt' });
      W.add(f); this.flapBody(W, d);   // the plate that stops the throw of the belt
    }
    this.buildYard(); this.lift0 = this.cssLift(this.set.css); this.pose(0, true);
  }
  // how far the bowl is screwed up for a setting (mm)
  cssLift(css) { return (css + this.wearMm) / this.mmpx / -this.n.y; }
  // worn liners leave a wider gap than the ring is set to: the operator has to screw the bowl down after them
  get wearMm() { return this.wear * this.tier.cssStd * 0.38; }
  get cssTrue() { return this.set.css + this.wearMm; }
  // new manganese in bowl and head. The game decides what it costs
  // New liners (28.12): never in a machine that runs. It stands, empty and locked out; the bowl comes up and the fitters need about 40 minutes of the shift
  // (FIT: 12.5 s of play, like the jaw's toggle plate). relineNo() says what has to be done first; null: they can begin
  relineNo() { const M = this.m; return this.fitT > 0 ? 'The fitters are still at work.' : M.state === 'trip' ? 'The motor has tripped. Clear it first.' : M.state === 'run' ? 'Set Feeder to 0, let it run empty, and press Stop. Nobody changes liners in a running crusher.' : this.clearing > 0 ? 'Wait until the bowl is down again.' : this.stuck || this.level > 0.25 ? `There is stone in the chamber. ${this.has('hydro') ? 'Tap Clear first.' : 'Start it, let it run empty, and stop again.'}` : null; }
  reline() { if (this.relineNo()) return false; this.fitT = ConeSim.FIT; this.emit('clearing', { hydro: this.has('hydro') }); return true; }
  relined() { this.fitT = 0; this.wear = 0; this.wornOut = false; this.emit('reline'); this.event('reline'); }
  settings() { const s = this.set; return { css: +s.css.toFixed(1), rpm: Math.round(s.rpm), tph: Math.round(s.tph), auto: !!s.auto, wear: +this.wear.toFixed(5), ...(this.fitT > 0 ? { fit: +this.fitT.toFixed(1) } : {}) }; }
  dispose() { for (const b of this.rocks.slice()) this.removeRock(b); this.hop.length = this.loader.load.length = this.rocks.length = this.parts.length = this.fly.length = this.fx.length = this.listeners.length = 0; this.grid.clear(); }
  get tphNow() { return this.tphOut; }
  // gap across the parallel zone now (mm), side 0 = left, 1 = right
  gapNow(side) { return Math.max(1, ((this.liftOf(side)) * -this.n.y + this.strokePx / 2 - this.swing(side)) * this.mmpx); }
  liftOf(side) { return this.lift0 + this.bowlUp[side]; }
  swing(side) { return this.strokePx / 2 * Math.cos(this.m.theta) * (side ? 1 : -1); }   // + = the head leans to this side
  gapOpen(side) { return Math.max(1, (this.liftOf(side) * -this.n.y + this.strokePx) * this.mmpx); }
  gapAt(x, y) {   // px, across the chamber at a height
    const s = x > 0 ? 1 : 0, g = this.gapNow(s) / this.mmpx, y1 = this.bowlP[1][1] - this.liftOf(s), y2 = this.bowlP[2][1] - this.liftOf(s);
    return y >= y1 ? g : lerp(g, CG.OPEN + this.liftOf(s) * 0.4, clamp((y1 - y) / (y1 - y2), 0, 1.4));
  }
  faceX(y) { const M = CG.M; for (let i = 1; i < 4; i++) if (y <= M[i][1]) { const t = (y - M[i - 1][1]) / (M[i][1] - M[i - 1][1]); return M[i - 1][0] + (M[i][0] - M[i - 1][0]) * t; } return 500; }
  pose(dt, snap) {
    const m = this.m, a = -this.amp * Math.cos(m ? m.theta : 0), h = this.headB, b = this.bowlB, y = -this.lift0 - (this.bowlUp[0] + this.bowlUp[1]) / 2, ba = (this.bowlUp[0] - this.bowlUp[1]) / 1100;
    if (snap) { h.a = a; b.y = y; b.a = ba; h.dirty = b.dirty = true; return; }
    h.w = (a - h.a) / dt; b.vy = (y - b.y) / dt; b.w = (ba - b.a) / dt;
  }
  // ---------- drive: the same induction motor and V-belts as the jaw (machine.js) ----------
  drive0() {
    const T = this.tier, M = this.m = { theta: 0, state: 'run', pendingJ: 0, block: 0, beltSlip: 0, heat: 0, stallT: 0, amps: 0, power: 0, energyJ: 0, runup: 0, timer: 0, feedV: 0, feedDeck: this.feedShape };
    M.Prated = T.kw * 1000; M.slip = 0.03; this.setRpm(this.set.rpm); M.w = M.w0;
  }
  setRpm(r) { const M = this.m; this.set.rpm = r; M.w0 = r / 60 * TAU; M.T0 = M.Prated / (this.tier.rpm / 60 * TAU); M.wSync = M.w0 / (1 - M.slip); M.I = 2 * M.Prated * (this.tier.runT || 0.9) / Math.pow(this.tier.rpm / 60 * TAU, 2); }
  // without hydraulics the ring is turned by hand, and only while the machine stands
  setCss(v) { if (!this.has('hydro') && this.m.state === 'run') { this.note = ['Stop the machine first. Without hydraulics the gap is changed by hand.', this.time + 4]; return; } this.set.css = clamp(v, this.tier.css[0], this.tier.css[1]); }
  start() { const M = this.m; if (M.state !== 'stop' || this.fitT > 0) return false; M.state = 'run'; M.heat *= 0.5; M.stallT = 0; M.runup = 6; this.emit('start'); return true; }
  stop() { const M = this.m; if (M.state !== 'run') return false; M.state = 'stop'; this.emit('stop'); return true; }
  // ---------- what sticks: a long flat slab across the opening on one side. Never a big block: the stone has been through the jaw (Ørjan, 29.12.2026) ----------
  stuckPose(kind, s) { const k = s ? 1 : -1; return { x: k * 254, y: -92 + this.bowlB.y, a: k * -0.34 }; }
  addStuck(kind, x, y, L = 118, h = 24) {
    const u = this.rng, S = [[-1, -0.5], [-0.8, -1], [0.55, -0.94], [1, -0.3], [0.93, 0.7], [0.2, 1], [-0.88, 0.8]];
    const p = S.map(([a, b]) => ({ x: a * L + (u() - 0.5) * 8, y: b * h + (u() - 0.5) * 6, f: false })), c = Poly.centroid(p), b = this.addRock(p.map(q => ({ x: q.x - c.x, y: q.y - c.y, f: false })), x, y, 0.03, this.mat, { fol: 0 }); if (b) this.take(b.rock.mass); return b;
  }
  // long stones come on the belt like the others. What happens to them in the opening is up to the physics
  jamStep(dt) {
    this.stuckStep(dt); this.ghostStep(); if (this.source !== 'belt') return; const on = this.m.state === 'run' && this.clearing <= 0;
    if (this.stepN % 30 === 0) this.stillStep(on);
  }
  // Has a stone come to lie across the opening? Seen, not decided: a big one that has not moved for a while over the mantle of a machine that runs
  stillStep(on) {
    for (const b of this.rocks) {
      const r = b.rock; if (r.long && b.mask === 0xFFFB && b !== this.ghost && b.y > -540) { b.mask = 0xFFFF; b.dirty = true; } if (r.steel || !(r.long && r.rad * 2 > CG.OPEN * 0.9) || b.dead || b.y < -430 || b.y > 60 || this.lift && this.lift.b === b) { b.still = null; continue; }
      const q = b.still; if (!on || !q || Math.hypot(b.x - q.x, b.y - q.y) > 14) { b.still = { x: b.x, y: b.y, t: this.time }; continue; }
      if (!this.stuck && this.time - q.t > 6 * this.playK) { this.stuck = { b, kind: 'slab', free: 1, ph: 'jam', t: 0, x: b.x, y: b.y }; this.D.jams = (this.D.jams || 0) + 1; this.event('jam', { kind: 'slab' }); }
    }
  }
  inChamber(b) { return b.y > -420 && b.y < 400; }
  // the clearing stroke: the cylinders push the bowl right up and the chamber empties; possible when the head stands or runs
  clear() { if (this.clearing > 0 || this.fitT > 0 || !this.has('hydro')) return false; this.clearing = 3.4; if (this.m.state === 'trip') this.m.state = 'stop'; this.emit('clearing', { hydro: true }); return true; }
  on(fn) { this.listeners.push(fn); }
  event(t, o) { for (const f of this.listeners) f(t, o || {}); }
  drive(dt) {
    const M = this.m, on = M.state === 'run'; let Tm = 0;
    if (on) {
      const s = (M.wSync - M.w) / M.wSync; Tm = (s <= 0 ? s / M.slip : s < 0.15 ? Math.min(2.6, s / M.slip) : lerp(2.6, 1.8, clamp((s - 0.15) / 0.85, 0, 1))) * M.T0;
      const cap = 2.2 * M.T0; M.beltSlip = Tm > cap ? clamp((Tm - cap) / M.T0, 0, 1) : 0; Tm = Math.min(Tm, cap);
    } else M.beltSlip = 0;
    if (M.runup > 0 && !this.has('hydro') && !this.tramp && !this.hardStart) { M.pendingJ *= 0.1; M.block = 0; }   // a machine cleared by hand starts gently: the loosened stones give way until it is up to speed (not with steel in it)
    const fr = (0.10 + 0.05 * M.w / M.w0) * M.T0 * Math.sign(M.w), bl = M.block > 0 && M.w > 0 ? M.block * M.T0 : 0;
    M.w = Math.max(0, M.w + (Tm - fr - bl) / M.I * dt);
    if (M.pendingJ > 0) { M.w = Math.sqrt(Math.max(0, M.w * M.w - 2 * M.pendingJ * this.KE / M.I)); M.pendingJ = 0; }
    if (!on && M.w < 0.05) M.w = 0;
    M.power = on ? Math.max(0, Tm) * M.w : 0; M.energyJ += M.power * dt;
    const ir = on ? Math.abs(Tm) / M.T0 : 0; M.amps += ((on ? (0.3 + 0.7 * ir) * this.tier.kw * 1.72 : 0) - M.amps) * Math.min(1, dt * 6);
    this.load = (this.load || 0) + (ir - (this.load || 0)) * Math.min(1, dt * 2.5);
    if (M.runup > 0) M.runup = on && M.w < 0.95 * M.w0 ? M.runup - dt : 0;
    const dH = (ir * ir - 1.05) * dt / (this.tier.heatT || 7); M.heat = Math.max(0, M.heat + (M.runup > 0 ? Math.min(0, dH) : dH));
    if (on && M.w < 0.3 * M.w0) M.stallT += dt; else M.stallT = Math.max(0, M.stallT - dt);
    if (on && (M.heat > 1 || M.stallT > (M.runup > 0 ? 5 : 1.4))) { M.state = 'trip'; M.why = M.heat > 1 ? 'heat' : 'stall'; this.D.trips++; this.emit('trip'); this.event('trip', { why: M.why }); }
    M.theta += M.w * dt; M.block = 0;
  }
  // ---------- the bowl: setting, bounce, steel, clearing ----------
  bowlStep(dt) {
    const T = this.tier, k = 1 / this.mmpx, M = this.m;
    const turn = this.has('hydro') ? 26 : 5, want0 = this.cssLift(this.set.css); if (this.has('hydro') || M.state !== 'run') this.lift0 += clamp(want0 - this.lift0, -turn * k * dt, turn * k * dt); else if (Math.abs(want0 - this.lift0) > 0.5) this.set.css = clamp(this.lift0 * this.mmpx * -this.n.y - this.wearMm, T.css[0], T.css[1]);   // the ring is turned by hydraulic motors: 26 mm up or down a second
    this.clearing = Math.max(0, this.clearing - dt); if (this.fitT > 0) { M.w *= Math.exp(-dt * 1.5); if (M.w < 0.4 && (this.fitT -= dt) <= 0) this.relined(); }   // (they wait until the head stands)
    const top = 92 * k * (T.mmpx / 1.2);
    for (const s of [0, 1]) {
      const over = this.F[s] / T.Fc - 1; let want = over > 0 ? Math.min(26 * k * T.mmpx / 1.2, over * 60 * k * T.mmpx / 1.2) : 0, up = 700 * k, dn = 150 * k;
      if (this.tramp && this.tramp.s === s) { want = Math.max(want, this.tramp.up); up = 420 * k; }
      if (this.clearing > 0.7 || this.fitT > 1) { want = top; up = 90 * k; dn = 60 * k; }
      const l0 = this.bowlUp[s], l = l0 + clamp(want - l0, -dn * dt, up * dt); this.bowlUp[s] = l;
      if (over > 0 && l0 < 1.5 && l >= 1.5 && !this.tramp && !this.clearing && !(this.fitT > 0)) { this.D.bounces++; this.bounceT = 0.5; this.bounceRate = (this.bounceRate || 0) + 1; this.emit('relief', { x: (s ? 1 : -1) * 600, y: 330 }); this.event('bounce', { s }); }
      if (l0 > 1.5 && l <= 1.5 && !this.clearing) this.emit('impact', { x: (s ? 1 : -1) * 600, y: 330, v: 1.4, m: 200, steel: true });
      if (l > 1.5 && over > 0) M.block = Math.max(M.block, 0.35 + Math.min(1, over));
    }
    this.bounceRate = (this.bounceRate || 0) * Math.exp(-dt / 3); this.bounceT = Math.max(0, (this.bounceT || 0) - dt);
  }
  // ---------- feeding ----------
  // Nothing here looks after the machine. The dumper tips real stones into the hopper over the feeder, the feeder pulls them out at the speed that is set, and
  // what is too much heaps up over the cone, rolls over the rim and lies on the ground. The hopper, the feeder and the spill are bodies in a world of
  // their own at half the rate of the chamber; a stone goes over to the chamber's world as it leaves the belt.
  static maxTph(T) { return Math.round(T.tph[1] * 1.5 / 50) * 50; }     // the feeder at full: half as much again as the machine is rated for
  mm() { const T = this.tier, p = this.pile; return p && p.mm ? Stone.fed(T.feedMm, { top: p.mm[1] }, 0.85) : T.feedMm; }      // (never drawn smaller than 0.85 of what the machine is built for: too many stones)
  // a score of shapes for each kind of rock, used by all the stones that wait: { poly (radius about 50), tex }
  static shapes(mat) {
    const L = ConeSim._lib || (ConeSim._lib = new Map()); let a = L.get(mat.key); if (a) return a; L.set(mat.key, a = []); const u = makeRng(97 + mat.key.length);
    for (let i = 0; i < 20; i++) { const fol = u() * Math.PI, poly = Poly.simplify(Rocks.genBlockPoly(50, mat, u, fol), 5, 0.03); if (Poly.area(poly) < 0) poly.reverse(); a.push({ i, mat, poly, rad: Poly.radius(poly), tex: Rocks.genTex(mat, Poly.radius(poly), u, fol) }); a[i].tex.lib = 1; } return a;
  }
  // what the jaw lets through can be thin and long: it only holds back what is too THICK. Such a stone is one of the load like any other. Nothing decides
  // that it sticks: where it is longer than the opening is wide it may come to lie across it, and mostly it goes through or is broken (Ørjan, 29.12.2026)
  flatOf() {
    const u = this.rng, top = this.mm()[1] / this.mmpx, b = this.addStuck('slab', 0, 0, top * lerp(1.4, 3.2, Math.pow(u(), 1.3)) / 2, top * lerp(0.3, 0.55, u()) / 2), r = b && b.rock; if (!b) return null; this.unput(b);
    return { rock: r, poly: r.poly, r: r.rad, A: r.A, kg: r.mass, fine: 0, mat: r.mat, long: 1, big: r.rad * 2 > CG.OPEN ? 1 : 0 };
  }
  stoneOf(kind) {
    if (kind === 'steel') { const poly = this.addSteelPoly(); return { steel: 1, poly, r: Poly.radius(poly), A: Math.abs(Poly.area(poly)), kg: 40, fine: 0, mat: MATS.steel }; }
    const u = this.rng; if (u() < ConeSim.FLAT * (this.mat.fol < 1 ? 1 : 0.5)) { const q = this.flatOf(); if (q) return q; } const m = this.mm(), d = lerp(m[0], m[1], Math.pow(u(), 1.15)), mat = this.pickMat(), L = ConeSim.shapes(mat), sh = L[(u() * L.length) | 0], k = d / 2 / this.mmpx / 0.88 / 50, poly = sh.poly.map(q => ({ x: q.x * k, y: q.y * k, f: q.f })), pr = Rocks.props(poly, mat, this.mmpx);
    return { sh, k, poly, r: sh.rad * k, A: Math.abs(Poly.area(poly)), kg: pr.mass, fine: pr.mass * (this.set.fines ?? 0.08), mat };
  }
  buildYard() {
    const W = this.hw = new Phys.World({ gy: this.g, velIters: 5, posIters: 1 }), b = new Phys.Body(Phys.STATIC); b.cat = 32; const o = { friction: 0.4, restitution: 0.03 }, q = (f, ...p) => b.addShape(p.map(([x, y]) => ({ x, y })), f), H = CG.HOP, y = CG.FEED_Y, G = CG.GROUND; W.sleepLin = 14; this.hop = [];
    q(o, [H.L[0] - 40, H.L[1]], H.L, H.l, [H.l[0] - 40, H.l[1]]); q({ friction: 0.2, restitution: 0.02 }, [H.L[0] - 150, H.L[1] - 50], H.L, [H.L[0], H.L[1] + 30], [H.L[0] - 150, H.L[1] - 20]); q(o, H.R, [H.R[0] + 40, H.R[1]], [H.r[0] + 40, H.r[1]], H.r); q(o, [H.l[0] - 40, y - 60], [H.l[0], y - 60], [H.l[0], y + 40], [H.l[0] - 40, y + 40]);
    this.flapBody(W, y + 650);   // (in both worlds: a stone changes over anywhere between the belt and the rim)
    this.pan = q({ friction: 0.95, restitution: 0.02, surfaceVel: { x: 0, y: 0 } }, [H.l[0] - 40, y], [CG.FEED_X, y], [CG.FEED_X - 40, y + 130], [H.l[0] - 40, y + 130]);
    { const t = new Phys.Body(Phys.STATIC); t.cat = 2; t.addShape([[CG.AWAY, CG.TERR], [CG.EDGE, CG.TERR], [CG.EDGE, G], [CG.AWAY, G]].map(([x, y]) => ({ x, y })), o); W.add(t); }   // (what runs over the hopper on this side falls down in front of the wall)
    q({ friction: 0.8, restitution: 0.02 }, [CG.AWAY, G], [CG.HEAP, G], [CG.HEAP, G + 60], [CG.AWAY, G + 60]);
    for (const s of [-1, 1]) { const m = (...p) => { const P = p.map(([x, y]) => [x * s, y]); q(o, ...(s > 0 ? P : P.reverse())); }; m([470, -470], [600, -330], [600, 130], [470, 130]); m([470, 130], [660, 130], [770, 230], [770, 838], [470, 838]); m([470, 838], [800, 838], [800, G], [470, G]); }
    W.add(b);
  }
  // ---------- the dumper ----------
  // true: it is on its way with a load. It needs its place at the hopper, not room in the hopper: he may tip on top of a full one
  callLoad() {
    const L = this.loader; if (L.busy) return false; if (this.pile && !(this.pile.left > 1e-6)) { this.noPile(); return false; }
    L.busy = true; L.ph = 'in'; L.pt = 0; L.t = 0; L.x = CG.AWAY; L.tilt = 0; L.load = []; L.body = L.w = null; L.kg = 0; L.A = 0; L.full = false; L.line = []; this.emit('truck', { x: CG.LIP[0], y: CG.LIP[1] }); return true;
  }
  noPile() { if (!this._empty) { this._empty = true; this.event('pileEmpty'); } }
  // the plate that hangs across the end of the belt, and the steel post it hangs from (drawn in plant_draw.js, coneFeedPlate)
  // The plate hangs in a hinge. The slabs push it aside (they do not feel it, and it is drawn leaning on them): a long stone could wedge
  // between the belt and the plate and close the feeder for good (seen on the Cone 1200, 27.12.2026)
  flapBody(W, d) { const f = new Phys.Body(Phys.STATIC); f.tag = 'feed'; f.cat = 4; for (const v of ConeSim.plate(d)) f.addShape(v, { friction: 0.25, restitution: 0.02 }); W.add(f); }
  // how far it is pushed out now (radians), eased. The hinge is at 104, -830
  get flap() {
    let far = 88; const see = (b, r) => { if (b.y > -960 && b.y < -560 && b.x < 160) far = Math.max(far, b.x + r * 0.86); }; for (const b of this.hop) if (b.user.long && !b.user.down) see(b, b.user.r); for (const b of this.rocks) if (b.rock.long || b === this.ghost) see(b, b.rock.rad);
    const to = clamp((far - 88) / 165, 0, 1.15), dt = clamp(this.time - (this._ft ?? this.time), 0, 0.1); this._ft = this.time; return this._flap = (this._flap || 0) + (to - (this._flap || 0)) * Math.min(1, dt * (to > (this._flap || 0) ? 14 : 5));
  }
  // ---------- a slab on the open belt can be split there, before it comes down (sledge; the feeder must stand still) ----------
  get bigOn() { return this.hop.find(b => b.user.big && !b.user.down && b.x > CG.HOP.r[0] + 40) || null; }
  onBelt(b) { return b.user.big && !b.user.down && b.x > CG.HOP.r[0] + 40; }
  bigAt(x, y) { if (y === undefined || y > CG.FEED_Y + 40) return null; let best = null, bd = 40; for (const b of this.hop) if (this.onBelt(b)) { const d = Math.hypot(b.x - x, b.y - y) - b.user.r; if (d < bd) { bd = d; best = b; } } return best; }
  sledgeCheck(x, y) {
    const b = this.bigAt(x, y); if (!b) return HandTools.prototype.sledgeCheck.call(this, x);
    const X = clamp(x, b.x - b.user.r * 0.7, b.x + b.user.r * 0.7), h = this.hw.rayCast(X, b.y - 400, X, b.y + 200, s => s.body === b), tg = h ? { b: null, big: b, x: h.x, y: h.y, nx: h.nx, ny: h.ny } : { b: null, big: b, x: b.x, y: b.y - b.user.r * 0.6, nx: 0, ny: -1 };
    return this.fv > 1 ? { ok: false, why: 'feeder', tg } : { ok: true, tg };
  }
  sledgeHit(x, charge, y) {
    const c = this.sledgeCheck(x, y), b = c.tg && c.tg.big; if (!b) return HandTools.prototype.sledgeHit.call(this, x, charge); if (!c.ok) { this.emit('whoosh'); return c; }
    const p = b.user, r = p.rock, v = 6 + 6 * charge, E = 0.5 * 5 * v * v, T = c.tg, need = this.splitJ(r) * 0.6, w0 = (r.handJ || 0) / need; this.D.blows = (this.D.blows || 0) + 1; this.emit('sledge', { x: T.x, y: T.y, E, mat: p.mat.key });
    r.handJ = (r.handJ || 0) + E * 0.85; const w = r.handJ / need;
    this.crackOn(b, r, T.x, T.y, w); if ((w0 * 3 | 0) < (w * 3 | 0) && w < 1) this.emit('crackle', { x: T.x, y: T.y, size: r.De });
    if (w < 1) { this.emit('chip', { x: T.x, y: T.y, mass: 1, mat: p.mat.key }); return c; }
    this.splitBig(b); this.emit('split', { x: T.x, y: T.y, size: r.De, mass: p.kg, mat: p.mat.key }); return c;
  }
  // in two along the crack; together they weigh what the block did. A half that is still big can be split again
  splitBig(b) {
    const p = b.user, cells = this.halves(p.rock), A = cells.reduce((a, q) => a + Math.abs(Poly.area(q)), 0), c = Math.cos(b.a), s = Math.sin(b.a); if (cells.length < 2 || !(A > 0)) { p.big = 0; b.mask = 0xFFFF; return; }
    this.hw.remove(b); this.hop.splice(this.hop.indexOf(b), 1);
    for (const q of cells) {
      const m = Poly.centroid(q), k = Math.abs(Poly.area(q)) / A, nb = this.addRock(q.map(e => ({ x: e.x - m.x, y: e.y - m.y, f: e.f })), 0, 0, 0, p.mat, { tex: p.rock.tex, tox: (p.rock.tox || 0) + m.x, toy: (p.rock.toy || 0) + m.y }); if (!nb) { this.take(-(p.kg + p.fine) * k); continue; }
      const r = nb.rock; this.removeRock(nb); this.toHop({ rock: r, poly: r.poly, r: r.rad, A: r.A, kg: p.kg * k, fine: p.fine * k, mat: p.mat, a: b.a, long: 1, big: r.rad * 2 > CG.OPEN ? 1 : 0 }, b.x + m.x * c - m.y * s, b.y + m.x * s + m.y * c, b.vx + (m.x * c - m.y * s) * 0.4, b.vy);
    }
    this.kick = 3;
  }
  static plate(d) { return [[[84, d - 730], [122, d - 730], [110, d - 560], [70, d - 560]], [[101, d - 905], [128, d - 905], [122, d - 730], [90, d - 730]]].map(P => P.map(([x, y]) => ({ x, y }))); }
  // one stone after the other is laid in the skip while the dumper is still far away: s along its floor from the lip, h above it
  loadOne() {
    const L = this.loader, left = this.pile ? this.pile.left * 1000 / this.K / this.scale : Infinity; if (L.full) return; let it;
    if (!this.has('guard') && this.rng() < ConeSim.STEEL) this.steelDue = 1;   // (it lies in the load, no clock: nothing fed, no steel)
    if (this.steelDue && L.load.length > 20) { this.steelDue = 0; it = this.stoneOf('steel'); } else it = this.stoneOf();
    const w = it.r * 0.84; let best = null; for (let s = 40 + w; s < ConeSim.SKIP - w; s += 24) { let h = w; for (const o of L.line) { const dx = s - o.s, rr = (w + o.w) * 0.9; if (dx < rr && dx > -rr) h = Math.max(h, o.h + Math.sqrt(rr * rr - dx * dx)); } if (!best || h < best.h) best = { s, h }; }
    if (!best || L.A > ConeSim.LOAD || L.load.length > 190 || L.kg >= left) { L.full = true; return; }
    if (!it.steel && L.kg + it.kg + it.fine > left) { const k = (left - L.kg) / (it.kg + it.fine); it.kg *= k; it.fine *= k; }
    it.s = best.s; it.h = best.h; it.w = w; it.a = this.rng() * TAU; it.v = 0; L.line.push(it); L.load.push(it); if (!it.steel) L.kg += it.kg + it.fine; L.A += it.A;
  }
  loadStep(dt) {
    const L = this.loader; if (!L.busy) return; L.pt += dt; const t = L.pt; if (L.ph === 'in') this.fillSkip(dt);
    if (L.ph === 'in') { const k = clamp(t / 1.5, 0, 1); L.x = lerp(CG.AWAY, 0, 1 - (1 - k) * (1 - k)); L.x = CG.AWAY * (1 - k) * (1 - k); L.t = k; if (k >= 1) { L.full = true; L.ph = 'tip'; L.pt = 0; this.D.loads++; L.big = 0; this.take(L.kg); this._loadKg = L.kg; for (const it of L.load) if (it.steel) { this.bal.steelIn++; this.emit('steelIn'); } } }
    else if (L.ph === 'tip') {
      if (L.w) this.skipReady(); L.calm -= dt; if (L.calm <= 0) L.tilt = Math.min(1.02, L.tilt + dt * 0.8); L.t = 1 + L.tilt / 1.02;
      if (L.gate && L.tilt > ConeSim.GATE) { this.hw.removeShape(L.gate); L.gate = null; }   // (the lip of the skip holds the load until it is steep enough)
      if (!L.load.length && !L.edge.length && L.tilt >= 1.02) { this.hw.remove(L.body); L.body = null; L.ph = 'down'; L.pt = 0; }
    } else if (L.ph === 'down') { L.tilt = Math.max(0, L.tilt - dt * 2.4); L.t = 2 + clamp(t / 0.4, 0, 1); if (t > 0.25) { L.ph = 'out'; L.pt = 0; } }
    else { L.tilt = Math.max(0, L.tilt - dt * 2.4); const k = clamp(t / 1.2, 0, 1); L.x = CG.AWAY * k * k; L.t = 3 + k; if (k >= 1) { L.busy = false; L.ph = ''; L.t = 0; L.line = []; } }
  }
  // Tipping is physics, as at the jaw and the gyratory (Ørjan, 1.1.2027): from the moment the dumper stands at the hopper every stone in its skip is a real one. The skip turns
  // over its lip, they slide out by themselves and land on what lies there. With no room under the lip the rest stays in the skip until there is
  skipBodies() {
    const L = this.loader, W = L.w = new Phys.World({ gy: this.g, velIters: 5, posIters: 2 }), k = L.body = new Phys.Body(Phys.KINEMATIC, CG.LIP[0], CG.LIP[1], 0), o = { friction: 0.2, restitution: 0.04 }, q = (...p) => p.map(([x, y]) => ({ x, y })); k.cat = 16; k.mask = 8; L.edge = []; L.calm = 0.2;
    k.addShape(q([-1300, 0], [20, 0], [20, 60], [-1300, 60]), o); k.addShape(q([-1400, -1000], [-1190, -1000], [-1190, 60], [-1400, 60]), o); L.gate = k.addShape(q([14, -1000], [80, -1000], [80, 60], [14, 60]), o); W.add(k);
  }
  // While the dumper is on its way the stones are laid in the skip and settle there, in a small world of their own (the skip stands at the hopper in it; the picture is moved by L.x).
  // When it has stopped the same bodies go over to the yard's world
  fillSkip(dt) {
    const L = this.loader; if (!L.body) this.skipBodies(); for (let i = 0; i < 6 && !L.full; i++) { const n = L.load.length; this.loadOne(); if (L.load.length === n) break; const it = L.load[n], b = it.b = this.stoneBody(it, CG.LIP[0] - it.s, CG.LIP[1] - it.h, 0, 0); b.cat = 8; b.mask = 0xFFFF & ~32; b.canSleep = false; L.w.add(b); }
    for (let i = 0; i < 2; i++) { for (const it of L.load) { it.b.vx *= 0.97; it.b.w *= 0.95; } L.w.step(dt * 1.2); } L.w.events.length = 0;
  }
  skipReady() {
    const L = this.loader, B = [L.body, ...L.load.map(it => it.b)]; for (const b of B) { L.w.remove(b); b.dead = false; this.hw.add(b); } L.w = null;   // (32: the steel of the hopper, which the skip reaches in over)
  }
  skipStep(dt) {
    const L = this.loader; if (!L.body || L.w) return; L.body.w = (L.tilt - L.body.a) / dt; if (L.calm > 0) for (const it of L.load) { it.b.vx *= 0.85; it.b.w *= 0.85; }
  }
  // after the world has moved: a stone whose middle is over the lip is in the hopper's care; clear of the skip it is a stone like the others there
  skipOut() {
    const L = this.loader; if (!L.body || L.w) return; const c = Math.cos(L.body.a), s = Math.sin(L.body.a), along = (b) => (b.x - CG.LIP[0]) * c + (b.y - CG.LIP[1]) * s; let w = 0;
    for (const it of L.load) { const b = it.b; if (along(b) < 14) { L.load[w++] = it; continue; } b.mask = it.lodge ? 0xFFFB : 0xFFFF; it.edge = 1; this.hop.push(b); L.edge.push(b); if (this.time - (L.dumpT || -9) > 0.5) { L.dumpT = this.time; this.emit('dump', { x: b.x, y: b.y, mass: 40 }); this.emit('dust', { x: b.x + 60, y: b.y + 60, amount: 1, mat: this.mat.key }); } } L.load.length = w;
    w = 0; for (const b of L.edge) { if (along(b) < b.user.r + 14 && b.y < CG.LIP[1] + 260) { L.edge[w++] = b; continue; } b.cat = 1; b.canSleep = true; b.user.edge = 0; } L.edge.length = w;
  }
  skipPos(it) { const L = this.loader, c = Math.cos(L.tilt), s = Math.sin(L.tilt); return { x: CG.LIP[0] + L.x - it.s * c + it.h * s, y: CG.LIP[1] - it.s * s - it.h * c }; }
  toHop(it, x, y, vx, vy) { const b = this.stoneBody(it, x, y, vx, vy); if (it.lodge) b.mask = 0xFFFB; this.hw.add(b); this.hop.push(b); return b; }
  stoneBody(it, x, y, vx, vy) { const b = new Phys.Body(Phys.DYNAMIC, x, y, it.a || 0); let v = it.poly; for (let e = 0.1; v.length > 6 && e < 0.4; e += 0.06) { const q = Poly.simplify(it.poly, it.r * e * 2, e); if (q.length >= 4) v = q; }   // (six corners are enough while they wait)
    b.addShape(v, { friction: 0.38, restitution: 0.04 }); b.setMass(it.kg, it.kg * Poly.inertia(it.poly)); b.linDamp = 0.1; b.angDamp = 1.8; b.vx = vx; b.vy = vy; b.user = it; return b; }
  // ---------- the feeder, the hopper's stones, what has gone over the rim ----------
  feedStep(dt) {
    if (this.source !== 'belt') return; if (this.stepN % 120 === 1) { const m = this.mm(); this.finer = Math.pow(this.tier.feedMm[1] / m[1], 3); }   // (smaller stones break faster: the same tonnes)
    const L = this.loader, T = this.tier, w = this.set.tph, on = w > 0 && this.m.state === 'run';   // (the feeder hangs on the motor's switch, as at the jaw)
    if (this.set.auto && this.has('auto') && this.m.state === 'run') { this.driver += w / 3.6 / this.K * dt; if (this.driver > 0 && !L.busy && w > 0 && this.callLoad()) this.driver = Math.max(-1e4, this.driver - this.lastLoad()); } else this.driver = 0;
    this.loadStep(dt);
    // the speed that gives the rate he has set, from how heavy the bed on the belt is; weighed all the time
    const flow = w / 3.6 / this.K, v = on ? Math.min(1050, flow / Math.max(this.lam0 * 0.35, this.lam)) : 0;
    this.fv = (this.fv || 0) + (v - (this.fv || 0)) * Math.min(1, dt * 5); if (this.fv < 0.5) this.fv = 0; this.pan.surfaceVel.x = this.feedShape.surfaceVel.x = this.fv; this.feedV = this.fv; this.m.feedV = this.fv > 1 ? 1 : 0; this.feedNow = this.tphIn;
    if (this.stepN % 2) this.yardStep(dt * 2);
  }
  lastLoad() { return this._loadKg || ConeSim.LOAD * 3.1e-4 * this.tier.mmpx ** 3 / 1.728; }
  yardStep(dt) {
    this.hw.velIters = this.hop.length > 240 ? 4 : 5; this.skipStep(dt); this.hw.step(dt); this.skipOut(); const H = this.hop, hollow = this.waiting() < 0.95; let w = 0, bed = 0;
    for (const e of this.hw.events) if (e.speed > 420 && this.time - (this.hitT || 0) > 0.06) { this.hitT = this.time; const a = e.A.body.user, b = e.B.body.user, p = a || b; if (p) this.emit('impact', { x: e.x, y: e.y, v: e.speed * this.mmpx / 1000, m: Math.min(a ? a.kg : 1e9, b ? b.kg : 1e9), mat: p.mat.key }); } this.hw.events.length = 0;
    for (const b of H) {
      const p = b.user;
      if (!p.down) {
        if (b.x > CG.FEED_X - 2) p.off = 1; else if (b.x < CG.FEED_X - 160 || b.y < CG.FEED_Y - p.r - 20 && b.x < CG.FEED_X - 30) p.off = 0;   // (one that slides down close to the end of the feeder has still left it)
        if (p.off && this.gone(b, p)) { this.hw.remove(b); this.toCone(b, p); continue; }
        if (!p.down && b.x < CG.HOP.L[0] + 30 && b.y > CG.HOP.L[1] - 130 && hollow) { b.vx += 2600 * dt; b.sleepT = 0; if (!b.awake) b.wake(); } else   // (nothing stays lying on the plate the dumper tips over)
        // a heap does not stand steeper than stone can lie: what is above that runs down to the nearest edge
        if (b.x < CG.HOP.R[0] + 60 && b.y < CG.HOP.L[1] - 20) { const l = b.x - CG.HOP.L[0] + 110, q = CG.HOP.R[0] + 40 - b.x, e = Math.min(l, q); if (b.y < CG.HOP.L[1] + (l < q ? 0 : 60) - Math.max(0, e) * 0.34) { b.vx += (l < q ? -1 : 1) * 3600 * dt; if (!b.awake) b.wake(); b.sleepT = 0; } }
        if (b.y > CG.FEED_Y + 150 && !p.off || b.x < CG.HOP.L[0] - 160) this.spilt(b, p); else if (b.x > CG.HOP.r[0] && b.x < CG.FEED_X) bed += p.kg + p.fine;
      } else if (b.type === Phys.DYNAMIC) { p.still = b.vx * b.vx + b.vy * b.vy < 2500 ? (p.still || 0) + dt : 0; if (p.still > 0.4) { b.type = Phys.STATIC; b.invM = b.invI = 0; } }      // lies where it lies
      if (!isFinite(b.x + b.y) || b.y > 1300) { this.hw.remove(b); if (!p.down) this.spilt(b, p); continue; } H[w++] = b;
    } H.length = w; this.lam += (bed / (CG.FEED_X - CG.HOP.r[0]) - this.lam) * Math.min(1, dt * 2.5);   // kilos on each unit of the belt
    // the ground beside the machine: only so many lie there as bodies; the oldest, at the bottom of the heap, go first
    let n = 0; for (const b of H) if (b.user.down) n++; if (n > ConeSim.LYING) for (let i = 0; i < H.length && n > ConeSim.LYING; i++) if (H[i].user.down && H[i].type === Phys.STATIC) { this.hw.remove(H[i]); H.splice(i--, 1); n--; }
  }
  // over the edge: no longer in the machine, lost from the day
  spilt(b, p, rim) { p.down = 1; if (!rim) { b.mask = 0xFFFD; if (b.x < CG.EDGE) b.vx = Math.min(b.vx, -120 - 260 * this.rng()); } const kg = p.steel ? 0 : p.kg + p.fine; p.fine = 0; if (p.steel) this.bal.steelOut++; this.bal.spill += kg; this.D.spillKg += kg * this.K * this.scale; this.D.spill++; const k = rim ? 'spillT' : 'hopT'; if (this.time - (this[k] ?? -9) > 2.5) { this[k] = this.time; this.event('spill', { x: b.x, at: rim ? 'cone' : 'hopper' }); } }
  // past the end of the feeder: it changes worlds when it is clear of all the stones that wait, when it meets one of the chamber's, or at the rim. Before that it would fall through its neighbours
  gone(b, p) {
    if (b.y > CG.RIM[1] - 60) return true;
    for (const o of this.rocks) { const R = p.r + o.rock.rad, dx = o.x - b.x, dy = o.y - b.y; if (dx * dx + dy * dy < R * R) return true; }
    for (const o of this.hop) if (o !== b && !o.user.down) { const R = p.r + o.user.r + 12, dx = o.x - b.x, dy = o.y - b.y; if (dx * dx + dy * dy < R * R) return false; }
    return true;
  }
  // off the end of the feeder into the chamber's own world, as the same stone
  toCone(b, p) {
    if (!p.steel) this.inKg.push([this.time, p.kg + p.fine]); let q;
    if (p.steel) { q = this.addRock(p.poly, b.x, b.y, b.a, MATS.steel); this.metal = q; } else { const o = p.rock || p.sh; q = this.addRock(p.poly, b.x, b.y, b.a, p.mat, p.rock ? { tex: p.rock.tex, tox: p.rock.tox, toy: p.rock.toy } : { tex: ConeSim.texAt(p.sh.tex, p.k) }); }
    if (!q) { if (!p.steel) this.take(-(p.kg + p.fine)); return; } if (!p.steel) { q.setMass(p.kg, p.kg * Poly.inertia(q.rock.poly)); q.rock.mass = p.kg; } q.vx = b.vx; q.vy = b.vy; q.w = b.w; if (p.sh) { q.rock.was = p; q.rock.wasT = 0; } if (p.long || p.big) { q.rock.long = 1; q.mask = 0xFFFB; }
    for (let i = 0; i < 2 && p.fine > 0; i++) this.grain(b.x + (this.rng() - 0.5) * p.r, b.y + p.r * 0.5 - this.rng() * 8, b.vx, 0, p.fine / 2, lerp(1, this.tier.feedMm[0] * 0.5, this.rng()), p.mat, 0.12);
  }
  static texAt(t, k) { void k; return t; }
  // from the chamber over the rim: the same stone on its way down beside the machine
  overRim(b) { const r = b.rock; this.removeRock(b); if (this.metal === b) this.metal = null; const p = { rock: r, poly: r.poly, r: r.rad, A: r.A, kg: r.mass, fine: 0, mat: r.mat, steel: r.steel ? 1 : 0, a: b.a }, q = this.toHop(p, b.x, b.y, b.vx, b.vy); q.w = b.w; this.spilt(q, p, true); }
  // stone into the machine: off the pile and into the books. Negative: given back
  take(kg) { this.bal.in += kg; const d = kg * this.K * this.scale; this.D.fedKg += d; if (this.pile) { this.pile.left = Math.max(0, this.pile.left - d / 1000); if (!(this.pile.left > 1e-6)) this.noPile(); } }
  // how full the hopper over the feeder is, 1 = level with its rim
  waiting() { let a = 0; for (const b of this.hop) if (!b.user.down && b.x < CG.HOP.R[0]) a += b.user.A; return a / 400000; }
  // kilos of the shift that are still in the machine and its hopper: at the end they go back on the pile
  leftKg() { return this.inside() * this.K * this.scale; }
  // what came out this shift, weighed on the belt: tonnes that pass 4, 8, 16, 32, 63, 120 mm and the rest
  grading() { return { mm: [4, 8, 16, 32, 63, 120], t: Array.from(this.grade, v => v / 1000), total: this.D.madeKg / 1000 }; }
  offer(dmm, x, y, vx, vy, mat = this.pickMat()) {
    const R = dmm / 2 / this.mmpx / 0.88, fol = this.rng() * Math.PI, p = Rocks.genBlockPoly(R, mat, this.rng, fol), b = this.addRock(p, x, y, this.rng() * TAU, mat, { fol });
    if (b) { b.vx = vx; b.vy = vy; this.take(b.rock.mass); } return b;
  }
  // a digger tooth: thicker than the setting, so only the hydraulics can let it through
  addSteelPoly(mmpx = this.mmpx) { const k = this.tier.mmpx / 1.2 / mmpx, l = 215 * k, h = 66 * k; return [[-l / 2, -h / 2], [l * 0.28, -h * 0.4], [l / 2, -h * 0.1], [l / 2, h * 0.14], [l * 0.28, h * 0.42], [-l / 2, h / 2]].map(([a, b]) => ({ x: a, y: b, f: false })); }
  addSteel(x, y, vx = 0) { const b = this.addRock(this.addSteelPoly(), x, y, 0.1, MATS.steel); b.vx = vx; this.bal.steelIn++; this.emit('steelIn'); return b; }
  steel() { this.metal = this.addSteel(CG.FEED_X + 40, CG.FEED_Y - 50, 200); }
  // ---------- crushing ----------
  crushStep(dt) {
    const M = this.m, tM = new Map(), tB = new Map(), head = this.headB, bowl = this.bowlB, T = this.tier, w01 = clamp(M.w / M.w0, 0, 1.1);
    for (const b of this.rocks) for (const arb of b.touch) {
      const o = arb.A.body === b ? arb.B.body : arb.A.body, p = arb.pts[0]; if (!p) continue;
      if (o === head) { const sg = arb.A.body === b ? -1 : 1, v = head.velAt(p.x, p.y), vn = (v.x * arb.nx + v.y * arb.ny) * sg, q = tM.get(b); if (!q || vn > q.vn) tM.set(b, { vn, x: p.x, y: p.y }); }
      else if (o === bowl) tB.set(b, { x: p.x, y: p.y });
    }
    this.overT = clamp((this.overT || 0) + (this.level > 1.1 ? dt : -2 * dt), 0, 30);   // stone packed over the head presses harder and harder: heaped up for a quarter of a minute, it stops the motor
    const want = [0, 0], done = new Set(), Fav = T.Fc / T.ring * 1.5;
    for (const [b0, cm] of tM) {
      if (cm.vn < 1 || done.has(b0) || b0.dead || cm.y < -150) continue;
      const s = cm.x > 0 ? 1 : 0, prev = new Map([[b0, null]]); let q = [b0], end = null;
      for (let d = 0; d < 4 && q.length && !end; d++) { const nq = []; for (const b of q) { if (tB.has(b)) { end = b; break; } for (const arb of b.touch) { const o = arb.A.body === b ? arb.B.body : arb.A.body; if (!o.rock || o.dead || o.rock.jam || prev.has(o) || (o.x > 0 ? 1 : 0) !== s) continue; prev.set(o, b); nq.push(o); } } q = nq; }
      if (!end) continue;
      const chain = []; for (let b = end; b; b = prev.get(b)) chain.push(b);
      const cf = tB.get(end), ang = Math.atan2(cf.y - cm.y, cf.x - cm.x); let w = null, wF = Infinity; const steel = chain.find(b => b.rock.steel);
      for (const b of chain) { done.add(b); const r = b.rock; if (r.steel || this.time - r.born < 0.07) continue; const F = Rocks.Fcrit(r, ang); if (F < wF) { wF = F; w = b; } }
      if (steel && (!w || chain.length === 1)) { this.trampHit(steel, s, dt); continue; }
      if (!w) continue;
      want[s] += Math.min(wF, Fav) * T.ring;
      if (wF > Fav) { M.block = Math.max(M.block, 0.5); continue; }
      // the fuller the chamber, the more stone breaks against stone: a cone takes more when it is full, and so it stays full (choke feeding). Without this it either sank to 70 %
      // or ran over, and no step of the feeder kept it full (a player, 31.12). Too much is still too much: at full feed it runs over
      const r = w.rock; r.crushT += dt * Math.min(34, (Fav / wF - 1) * 9 + 1.5) * (this.finer || 1) * (0.4 + 0.6 * w01) * (1 + 1.25 * clamp((this.level - 0.78) / 0.24, 0, 1)); r.nipped = 2;
      if (r.crushT > 0.35 && r.rad > 26) this.workCrack(w, ang, 0.05 + 0.8 * (Math.min(1, r.crushT) - 0.35));
      if (r.crushT >= 1) this.crush(w, { ang, cm, cf, n: chain.length, s, ratio: Fav / wF });
    }
    if (this.tramp && this.tramp.b.dead) this.tramp = null;
    // the packed bed itself: the more of the open gap the stroke takes up, the harder it is to squeeze (EST)
    for (const s of [0, 1]) {
      const open = this.gapOpen(s), comp = T.stroke / open, cl = Math.max(0, -Math.sin(M.theta) * (s ? -1 : 1)) * w01, f = this.fill[s], hard = this.mat.is50 / 7.4;
      const bed = (1 + ConeSim.OVER * clamp(this.level - 0.98, 0, 0.6) * (1 + this.overT * 0.06)) * Math.pow(clamp(f, 0, 1.2), 1.4) * Math.exp(5.4 * (comp - 0.545)) * Math.pow(hard, 0.8) * cl; this.bed = bed;
      want[s] += T.Fc * 0.62 * bed; M.pendingJ += T.kw * 1000 * 0.52 * bed * dt / this.KE;
      this.F[s] += (want[s] - this.F[s]) * Math.min(1, dt / 0.035);
    }
  }
  trampHit(b, s, dt) {
    if (!this.has('hydro')) { if (!this.tramp || this.tramp.b !== b) { this.D.tramps++; this.event('tramp'); this.emit('sparks', { x: b.x, y: b.y }); } this.tramp = { b, s, up: 0, t: 0 }; this.metal = b; this.m.block = Math.max(this.m.block, 3); return; }   // (nothing gives way: the motor stalls on it)
    const t = this.tramp; const cap = 84 / this.mmpx * this.tier.mmpx / 1.2;
    if (!t || t.b !== b) { this.tramp = { b, s, up: this.bowlUp[s] + 12, t: 0 }; this.D.tramps++; this.emit('relief', { x: b.x, y: b.y }); this.emit('sparks', { x: b.x, y: b.y }); this.event('tramp'); return; }
    t.s = s; t.up = Math.min(cap, t.up + 260 / this.mmpx * dt); this.m.block = Math.max(this.m.block, 0.8); if (this.rng() < dt * 8) this.emit('sparks', { x: b.x, y: b.y });
  }
  // one stone breaks. Alone between the liners it splits into slabs; squeezed among others it breaks into blocks
  crush(b, i) { if (this.lift && this.lift.b === b) return;   // (on the chain)
   
    if (b.dead) return; const r = b.rock, mat = r.mat, R = r.rad, gap = this.gapAt(b.x, b.y), rel = 2 * R / Math.max(16, gap), alone = i.n === 1, lp = (p) => b.toLocal(p.x, p.y), a = lp(i.cm), f = lp(i.cf);
    let cells = this.crackCells(r, rel > 1.5 ? 3 : 2);
    if (cells) { /* along the crack that was seen */ } else if (alone && this.rng() < 0.75) {
      const la = Math.atan2(f.y - a.y, f.x - a.x), n = rel > 1.5 ? 2 : 1, L = []; for (let k = 0; k < n; k++) { const off = (n === 1 ? (this.rng() - 0.5) * 0.4 : (k ? 0.32 : -0.32) + (this.rng() - 0.5) * 0.2) * R; L.push({ x: (a.x + f.x) / 2 - Math.sin(la) * off, y: (a.y + f.y) / 2 + Math.cos(la) * off, a: la + (this.rng() - 0.5) * 0.3 }); }
      cells = Rocks.lineCells(r.poly, L);
    } else {
      const K = clamp(Math.round(1.6 + rel * 0.8), 2, 4), dm = 0.62 * Math.sqrt(r.A / K), S = [], add = (x, y) => { if (!Poly.contains(r.poly, x, y)) return; for (const q of S) if ((q.x - x) ** 2 + (q.y - y) ** 2 < dm * dm) return; S.push({ x, y }); };
      add(a.x * 0.6, a.y * 0.6); add(f.x * 0.6, f.y * 0.6); for (let t = 0; S.length < K && t < 60; t++) add((this.rng() * 2 - 1) * R * 0.85, (this.rng() * 2 - 1) * R * 0.85);
      if (S.length < 2) { S.length = 0; S.push({ x: a.x * 0.5, y: a.y * 0.5 }, { x: f.x * 0.5, y: f.y * 0.5 }); }
      cells = Rocks.voronoiCells(r.poly, S);
    }
    if (cells.length < 2) return;
    const E = 0.27 * Rocks.bondJ(mat, r.mass, r.De, r.De * 0.5); this.m.pendingJ += E; this.D.crushes++;
    const fz = { x: (i.cm.x + i.cf.x) / 2, y: (i.cm.y + i.cf.y) / 2 }, fines = 0.02 + 0.03 * (1 - mat.is50 / 12);
    this.emit(r.De > 45 * this.mmpx ? 'crush' : 'chip', { x: b.x, y: b.y, size: r.De, mass: r.mass, mat: mat.key, E }); this.emit('dust', { x: fz.x, y: fz.y, amount: 0.12 + r.mass * fines, mat: mat.key });
    this.pieces(b, cells, fz, r.mass * fines, alone);
  }
  // the stone is replaced by its pieces; small ones become grains. The mass is always shared out exactly
  pieces(b, cells, fz, finesKg, alone) {
    const r = b.rock, c = Math.cos(b.a), s = Math.sin(b.a), nR = this.rocks.length, minA = this.minBody(nR), out = [], top = Math.min(2 * Math.sqrt(minA / Math.PI) * this.mmpx, this.set.css * 0.9); let geo = 0; finesKg = r.mass * Rocks.chipShare(finesKg / r.mass * this.CHIPS, top, 0.34);
    this.removeRock(b); cells = cells.map(q => ({ q, A: Math.abs(Poly.area(q)) })).filter(o => o.A > 2).sort((p, q) => q.A - p.A); for (const o of cells) geo += Math.pow(o.A, 1.12);   // (small pieces are thinner too)
    const left = r.mass - finesKg; let given = 0;
    cells.forEach((o, k) => {
      const kg = k === cells.length - 1 ? left - given : left * Math.pow(o.A, 1.12) / geo; given += kg;
      const cen = Poly.centroid(o.q), loc = o.q.map(q => ({ x: q.x - cen.x, y: q.y - cen.y, f: q.f })), rx = cen.x * c - cen.y * s, ry = cen.x * s + cen.y * c, x = b.x + rx, y = b.y + ry;
      const vx = b.vx - b.w * ry + (this.rng() - 0.5) * 60, vy = b.vy + b.w * rx + (this.rng() - 0.3) * 50, th = Math.min(r.th, 2.2 * Math.sqrt(o.A)), mw = Poly.minWidth(loc);
      if (o.A >= minA && mw >= (this.minMw || 9)) {
        const nb = this.addRock(loc, x, y, b.a, r.mat, { tex: r.tex, tox: r.tox + cen.x, toy: r.toy + cen.y, thick: th });
        if (nb) { nb.setMass(kg, kg * Poly.inertia(nb.rock.poly)); nb.rock.mass = kg; nb.vx = vx; nb.vy = vy; nb.w = b.w + (this.rng() - 0.5) * 2; if (r.cv) { nb.rock.pcv = r.cv; nb.rock.pcvk = r.cvk; nb.rock.pox = cen.x; nb.rock.poy = cen.y; } else if (r.pcv) { nb.rock.pcv = r.pcv; nb.rock.pcvk = r.pcvk; nb.rock.pox = r.pox + cen.x; nb.rock.poy = r.poy + cen.y; } out.push(nb); return; }
      }
      const sz = Math.max(2, ConeSim.sieve(mw * this.mmpx, Math.sqrt(4 * o.A / Math.PI) * this.mmpx, th * this.mmpx)), n = sz / this.mmpx > 17 ? 2 : 1;
      for (let i = 0; i < n; i++) this.grain(x + (this.rng() - 0.5) * mw * 0.5, y + (this.rng() - 0.5) * mw * 0.5, vx, vy, kg / n, sz * (n > 1 ? 0.6 + this.rng() * 0.4 : 1), r.mat, clamp(lerp(0.46, 0.05, clamp(this.fill[b.x > 0 ? 1 : 0] / 0.85, 0, 1)) + (alone ? 0.12 : 0), 0, 1));   // EST: how much flat stone a half-empty chamber makes
    });
    for (let i = 0; i < 3; i++) this.grain(fz.x + (this.rng() - 0.5) * 16, fz.y + (this.rng() - 0.5) * 16, (this.rng() - 0.5) * 220, -this.rng() * 120, finesKg / 3, Rocks.chipMm(this.rng, top), r.mat, 0.1);
    return out;
  }
  minBody(n) { return n < 38 ? 340 : n < 52 ? 430 : 620; }   // the smallest piece (area) that stays a body when there are n of them
  static sieve(minW, De, th) { return [minW, De * 1.1, th].sort((p, q) => p - q)[1]; }
  grain(x, y, vx, vy, kg, size, mat, flat) { if (kg <= 0) return; this.parts.push({ x, y, vx, vy, r: clamp(size / this.mmpx * 0.5, 1.1, 13), kg, size, mat, c: mat.grav[(this.rng() * 4) | 0], st: 0, rot: this.rng() * 6.28, flat, id: (this.rng() * 1e6) | 0 }); }
  // ---------- grains ----------
  // grains bounce off the liners and the stones; in the parallel zone they are squeezed again, down to the gap
  partStep(dt) {
    this.buildGrid(); const G = this.grid, cs = 48, g = this.g, P = this.parts, big = this._big, sq = [0, 1].map(s => this.m.w > 3 && -Math.sin(this.m.theta) * (s ? -1 : 1) > 0.25);
    let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.st === 0) {
        p.vy += g * dt; p.vx *= 0.996; p.x += p.vx * dt; p.y += p.vy * dt;
        const l0 = G.get(Math.floor(p.x / cs) * 4096 + Math.floor(p.y / cs));
        for (const l of [l0, big]) if (l) for (const s of l) {
          const a = s.aabb; if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1) continue;
          const wv = s.wv, wn = s.wn, rr = s.body.rock ? 0 : Math.min(5, p.r * 0.5); let best = -Infinity, bi = -1;
          for (let k = 0; k < wv.length; k++) { const d = wn[k].x * (p.x - wv[k].x) + wn[k].y * (p.y - wv[k].y); if (d > rr) { bi = -1; break; } if (d > best) { best = d; bi = k; } }
          if (bi < 0) continue;
          const n = wn[bi]; p.x += n.x * (rr - best + 0.2); p.y += n.y * (rr - best + 0.2);
          const b = s.body; let sx = 0, sy = 0; if (b.type !== Phys.STATIC) { sx = b.vx - b.w * (p.y - b.y); sy = b.vy + b.w * (p.x - b.x); } if (s.surfaceVel) sx += s.surfaceVel.x;
          const rx = p.vx - sx, ry = p.vy - sy, vn = rx * n.x + ry * n.y; if (vn < 0) { const tx = rx - vn * n.x, ty = ry - vn * n.y, k = Math.max(0, 1 + 0.42 * vn / (Math.hypot(tx, ty) || 1)); p.vx = sx + tx * k - vn * n.x * 0.15; p.vy = sy + ty * k - vn * n.y * 0.15; }
        }
        if (p.y > 150 && p.y < 400 && Math.abs(p.x) < 620) {
          const s = p.x > 0 ? 1 : 0;
          if (sq[s]) {
            const lim = this.gapNow(s); let z = p.size;
            if (z > lim * 1.05 && p.y > 230) z = lim * (0.6 + this.rng() * 0.42) * (1 + 0.4 * (1 - clamp(this.fill[s], 0, 1)));   // (alone, a flat piece slips through on its edge)
            else if (z > 3 && this.rng() < dt * 2.2 * clamp(this.fill[s], 0, 1) * (this.tier.stroke / this.gapOpen(s))) z *= 0.5 + this.rng() * 0.35;   // stone on stone in a full chamber: finer and rounder
            if (z < p.size) { this.m.pendingJ += 0.27 * Rocks.bondJ(p.mat, p.kg, p.size, z); p.flat = lerp(p.flat, 0.06 + 0.62 * (1 - clamp(this.fill[s], 0, 1)), 0.5); p.size = z; p.r = clamp(z / this.mmpx * 0.5, 1.1, 13); }
          }
        }
        if (p.y > CG.OUT) { p.st = 1; p.vx = clamp(p.vx, -120, 120); }
        else if (p.y > 300 && Math.abs(p.x) > 640 && Math.abs(p.x) < 1200) p.st = 1;   // (out at the side under the bowl: it is through)
        else if (Math.abs(p.x) > 1200) { this.bal.spill += p.kg; this.D.spillKg += p.kg * this.K * this.scale; p.gone = 1; }   // over the rim: lost on the ground, as the stones are
      } else this.outStep(p, p.r, dt);
      if (p.gone) continue; P[w++] = p;
    }
    P.length = w;
  }
  // below the chamber: down past the frame, onto the belt, over the scale, up the incline and onto the pile
  chuteX(y) { return y < 830 ? 560 : lerp(560, 430, clamp((y - 830) / 130, 0, 1)); }
  outStep(p, r, dt) {
    if (p.st === 1) {
      p.vy += this.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const lim = this.chuteX(p.y) - r; if (Math.abs(p.x) > lim) { p.x = Math.sign(p.x) * Math.max(lim, Math.abs(p.x) - 1400 * dt); p.vx = -Math.sign(p.x) * Math.max(40, Math.abs(p.vx) * 0.4 + (p.y > 830 ? p.vy * 0.45 : 0)); }
      const hub = p.y > 470 && p.y < 800 ? 250 : 0; if (Math.abs(p.x) < hub) { p.x = Math.sign(p.x || 1) * hub; p.vx = Math.sign(p.x) * 90; }
      if (p.y > CG.BELT_Y - r * 0.7) { p.st = 2; p.y = CG.BELT_Y - r * 0.7 - (p.lay = this.rng() * Math.min(26, 6 + this.tphOut / this.tier.tph[1] * 34)); p.va = 0; if (p.poly) this.emit('impact', { x: p.x, y: p.y, v: p.vy * this.mmpx / 1000, m: p.kg, belt: true }); }
    } else if (p.st === 2) {
      p.x += this.beltV * dt; if (p.x > CG.INC) { const H = CG.HEAD, k = (p.x - CG.INC) / (H[0] - CG.INC); p.y = CG.BELT_Y - r * 0.7 - (p.lay || 0) - k * (CG.BELT_Y - H[1]); if (k >= 1) { p.st = 3; p.vx = this.beltV * 0.86; p.vy = -this.beltV * 0.36; p.va = 3; } }
      if (!p.counted && p.x > CG.SCALE) { p.counted = 1; this.weigh(p); }
    } else { p.vy += this.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > this.heapTop(p.x)) p.gone = 1; }
  }
  // the heap at the belt's head: it grows with what is made, up to the head of the belt
  heap() { const t = this.D.madeKg / 1000, k = t > 0 ? Math.min(1, Math.cbrt(t / (this.tier.tph[1] * 1.6))) : 0; return { cx: CG.HEAP, R: 600 * k, H: 330 * k }; }
  heapTop(x) { const h = this.heap(); return CG.GROUND - Math.max(0, h.H * (1 - Math.abs(x - h.cx) / Math.max(1, h.R))); }
  weigh(p) {
    if (p.mat.steel) { this.bal.steelOut++; this.emit('steelOut'); this.event('steelOut'); return; }
    this.bal.out += p.kg; const d = p.kg * this.K * this.scale; this.D.madeKg += d; let g = 0; while (g < 6 && p.size > ConeSim.SIEVE[g]) g++; this.grade[g] += d; this.pileT += p.kg * this.K / 1000; this.outKg.push([this.time, p.kg]);
    let i = 0; while (i < this.SZ.length && p.size > this.SZ[i]) i++; this.hist[i] += p.kg; this.flatKg += p.kg * p.flat; this.shapeKg += p.kg;
    this.wear = Math.min(1, this.wear + p.kg / this.tier.kg * p.mat.ai * ConeSim.WEAR);
  }
  // ---------- meters ----------
  meters(dt) {
    const f = [0, 0], M = CG.M; let head = 0;
    for (const b of this.rocks) { if (b.y > 400 || b.y < -900 || Math.abs(b.x) > 480) continue; if (b.y > -40) f[b.x > 0 ? 1 : 0] += b.rock.A; else head += b.rock.A; }
    for (const p of this.parts) if (p.st === 0 && p.y > 0 && p.y < 400) f[p.x > 0 ? 1 : 0] += p.r * p.r * 3;
    for (const s of [0, 1]) this.fill[s] += (clamp(f[s] / 28500, 0, 1.3) - this.fill[s]) * Math.min(1, dt * 5);
    const lv = clamp((f[0] + f[1]) / 57000, 0, 1) * 0.5 + clamp(head / 88000, 0, 2.2) * 0.5; this.level += (lv - this.level) * Math.min(1, dt * 4); void M;
    const T0 = 6; for (const [q, key] of [[this.outKg, 'tphOut'], [this.inKg, 'tphIn']]) { while (q.length && q[0][0] < this.time - T0) q.shift(); let s = 0; for (const e of q) s += e[1]; const t = s / Math.min(T0, Math.max(1.5, this.time)) * 3.6 * this.K; this[key] += (t - this[key]) * Math.min(1, dt * 3); }
    const k = Math.exp(-dt / 9); for (let i = 0; i < this.hist.length; i++) this.hist[i] *= k; this.flatKg *= k; this.shapeKg *= k;
  }
  get cubic() { return this.shapeKg > 0.5 ? 1 - this.flatKg / this.shapeKg : null; }
  // share by weight that passes a sieve of x mm; and the sieve that a share passes
  passing(x) { const S = this.SZ; let t = 0, a = 0; for (let i = 0; i < this.hist.length; i++) t += this.hist[i]; if (t < 0.5) return null; for (let i = 0; i < S.length; i++) { const lo = i ? S[i - 1] : 0; if (x >= S[i]) a += this.hist[i]; else { a += this.hist[i] * clamp((x - lo) / (S[i] - lo), 0, 1); break; } } return a / t; }
  sizeAt(q) { if (this.passing(1) == null) return null; let lo = 0, hi = 300; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (this.passing(m) < q) lo = m; else hi = m; } return hi; }
  inside() { let k = 0; for (const b of this.hop) if (!b.user.down && !b.user.steel) k += b.user.kg + b.user.fine; const L = this.loader; if (L.ph === 'tip') for (const it of L.load) if (!it.steel) k += it.kg + it.fine; for (const b of this.rocks) if (!b.rock.steel) k += b.rock.mass; for (const p of this.parts) if (!p.counted) k += p.kg; for (const p of this.fly) if (!p.counted && !p.mat.steel) k += p.kg; return k; }
  // every stroke is heard and seen: a full chamber grinds and breathes dust at the gap, an empty one only clacks
  strokes() {
    const M = this.m, w = M.w / M.w0; if (w < 0.4) return; const c = Math.sin(M.theta), was = this._c ?? c; this._c = c; for (const s of [0, 1]) if (s ? was > 0 && c <= 0 : was < 0 && c >= 0) {
      const f = clamp(this.fill[s], 0, 1.1), k = s ? 1 : -1, y = 250; if (f > 0.5) { if (this.rng() < 0.55 * f) this.emit('grind', { x: k * 400, y, mass: 0.12 + 0.3 * f }); if (this.rng() < 0.3 * f) this.emit('dust', { x: k * (420 + this.rng() * 60), y: y + this.rng() * 90, amount: 0.3 + f * 0.5, mat: this.mat.key }); }
      else if (f < 0.25 && this.rng() < 0.25) this.emit('impact', { x: k * 400, y, v: 0.5, m: 20, steel: true });
    }
  }
  // ---------- the watchman ----------
  // nothing may hang: a stone that has not come further down for some seconds while the head swings is broken where it sits, and one
  // whose middle has been pressed into the steel is broken there too (seen only when the clearing stroke ends on a packed chamber)
  watch(dt) {
    const M = this.m, on = M.state === 'run' && M.w > 0.8 * M.w0 && this.clearing <= 0 && !this.tramp;
    for (const b of this.rocks.slice()) {
      const r = b.rock; if (b.dead || r.jam || this.lift && this.lift.b === b) continue;
      if (b.y > CG.THROAT && this.world.pointQuery(b.x, b.y, q => q.body === this.headB || q.body === this.bowlB).length) { if ((r.inT = (r.inT || 0) + dt) > 0.4) { r.inT = 0; this.D.back = (this.D.back || 0) + 1; if (r.steel) { b.vy = -200; continue; } this.crush(b, { ang: 0, cm: { x: b.x - r.rad * 0.5, y: b.y }, cf: { x: b.x + r.rad * 0.5, y: b.y }, n: 2, s: b.x > 0 ? 1 : 0, ratio: 2 }); continue; } } else r.inT = 0;
      if (!on || b.y < -150) { r.lowY = b.y; r.hangT = 0; continue; }
      if (r.lowY === undefined || b.y > r.lowY + 9) { r.lowY = b.y; r.hangT = 0; } else if ((r.hangT = (r.hangT || 0) + dt) > (r.steel ? 6 : 7)) {
        r.hangT = 0; this.D.freed = (this.D.freed || 0) + 1; const s = b.x > 0 ? 1 : 0;
        if (r.steel) { this.tramp = { b, s, up: 40, t: 0 }; b.vy += 200; } else this.crush(b, { ang: 0, cm: { x: b.x - r.rad * 0.5, y: b.y }, cf: { x: b.x + r.rad * 0.5, y: b.y }, n: 2, s, ratio: 2 });
      }
    }
  }
  // 0..1: a full chamber (the green on the gauge), a motor under its limit, the ring at rest, cubical stone, a gap that is not worn wide, and nothing tripped lately
  rate(dt) {
    const M = this.m, run = M.state === 'run' && this.clearing <= 0, up = (v, a, b) => clamp((v - a) / (b - a), 0, 1); if (!run) this.calmT = M.state === 'trip' ? -12 : Math.min(this.calmT, 0); else this.calmT += dt;
    const c = this.cubic, g = !run ? 0 : up(this.level, 0.25, 0.83) * (1 - up(this.level, 1.02, 1.14)) * (0.88 + 0.12 * up(this.loadS, 0.45, 0.8)) * (1 - 0.7 * up(this.loadS, 1.02, 1.2)) * (this.jam ? 0.75 : 1) * (1 - 0.6 * up(this.bounceRate || 0, 1, 4)) * (0.65 + 0.35 * up(c ?? 0.6, 0.6, 0.85)) * (1 - 0.5 * up(this.cssTrue / this.tier.cssStd, 1.12, 1.6)) * up(this.calmT, 0, 4) * (this.tramp ? 0.5 : 1);
    this.good += (g - this.good) * Math.min(1, dt / 1.5);
  }
  // ---------- one step ----------
  step(dt) {
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.4; }   // the moment the slab lets go
    this.time += dt; this.stepN++; this.kick *= Math.exp(-dt * 9); this.gift = Math.max(0, (this.gift || 0) - dt); this.loadS += (this.load - this.loadS) * Math.min(1, dt / 1.2);
    this.drive(dt); this.bowlStep(dt); this.pose(dt); this.feedStep(dt); this.jamStep(dt); this.strokes();
    const still = !(this.m.w > 0) && this.clearing <= 0; this.world.velIters = this.rocks.length > 110 ? 4 : 6;   // (a machine that stands lets the stones come to rest)
    for (const b of this.rocks) { b.canSleep = still; if (!still && !b.awake) b.wake(); if (!b.rock.steel) b.shapes[0].friction = b.y > -470 && b.y < 440 ? 0.34 : 0.72; }   // the swinging head keeps shaking the packed stones: they slip past each other instead of arching
    this.world.step(dt); for (const b of this.rocks) if (b.vy < -620 && b.y > -560) b.vy = -620;   // (a squeezed stone hops, it does not fly out of the hopper)
    this.crushStep(dt);
    for (const e of this.world.events) { if (e.speed < 170) continue; const a = e.A.body.rock, b = e.B.body.rock, m = Math.min(a ? a.mass : 1e9, b ? b.mass : 1e9); this.emit('impact', { x: e.x, y: e.y, v: e.speed * this.mmpx / 1000, m, steel: !a || !b || a.steel || b.steel, belt: e.A.tag === 'belt' || e.B.tag === 'belt', mat: (a || b).mat.key }); }
    this.world.events.length = 0;
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const b = this.rocks[i], r = b.rock; if (r.nipped > 0) r.nipped -= dt; else if (r.crushT > 0) r.crushT = Math.max(0, r.crushT - dt * 0.5);
      if (b.y > CG.OUT + Math.min(10, r.rad * 0.4) && Math.abs(b.x) < 900) {   // through: from here on it only falls and rides, so it leaves the physics
        const min = r.minW, sz = ConeSim.sieve(min, r.De, r.th * this.mmpx); this.removeRock(b); this.fly.push({ rock: r, poly: r.poly, x: b.x, y: b.y, a: b.a, va: b.w, w: b.w, vx: clamp(b.vx, -150, 150), vy: b.vy, kg: r.mass, mat: r.mat, size: sz, flat: min / Math.max(1, r.De) < 0.62 ? 1 : 0, st: 1 }); if (this.tramp && this.tramp.b === b) this.tramp = null; continue;
      }
      if (Math.abs(b.x) > 492 && b.y > -478 && b.y < 0 && !r.jam && !(this.lift && this.lift.b === b)) { this.overRim(b); continue; }
      if (Math.abs(b.x) > 1450 || b.y > 700 || (b.y > 0 && Math.abs(b.x) > 690)) { if (!r.jam && !(this.lift && this.lift.b === b)) this.overRim(b); }   // outside the machine: it falls to the ground beside it (it was put back on top, out of nowhere)
    }
    const F = this.fly; let w = 0; for (const p of F) { if (p.st !== 2) p.a += p.va * dt; this.outStep(p, p.rock.minW / this.mmpx * 0.5, dt); if (!p.gone) F[w++] = p; else if (this.onGone) this.onGone(p.rock); } F.length = w;
    if (this.stepN % 2 === 0) this.partStep(dt * 2);
    if (this.stepN % 6 === 0) { this.meters(dt * 6); this.rate(dt * 6); }
    if (this.metal && this.metal.dead) this.metal = null;
    if (this.stepN % 30 === 0) this.watch(dt * 30);
  }
}
ConeSim.FIT = 12.5;   // about 40 minutes of the shift
ConeSim.WEAR = 0.75;   // EST: gneiss at the usual rate wears a set of liners out in about an hour of play (marble 25 times slower)
ConeSim.SZ = [2, 4, 6, 8, 11, 16, 22, 32, 45, 63, 90, 125, 180];
// the stones, their cracks and the grid are the game's own code
for (const k of ['addRock', 'newBody', 'removeRock', 'addCrack', 'crackSize', 'crackRock', 'mainCrack', 'workCrack', 'crackCells', 'buildGrid', 'emit']) ConeSim.prototype[k] = Sim.prototype[k];
// what the views show, in the machine's own units: [x0, y0, x1, y1]
ConeSim.KIT = ['auto', 'vfd', 'hydro', 'guard'];                 // no breaker: a cone never sees a big block, they stay at the jaw
ConeSim.STEEL = 1 / 1800;   // EST: a bucket tooth or a bolt among so many stones
ConeSim.FLAT = 0.02;   // EST: the share of the stones that are long and flat, in rock that splits in layers. Half of it in other rock
ConeSim.RATE = { slab: 0.12, trip: 0.05, steel: 0.06, worn: 0.01 };   // EST: how often a problem comes while nobody is looking, per minute of play
// the first view is the one the station opens with: as close as the jaw's, the chamber clear of the panels at the right
ConeSim.near = [-960, -1000, 640, 1160];
// a small cone is seen from a little further away than a big one, and the operator beside it (figure_draw.js) is in the picture at all three
ConeSim.nearOf = (T) => { const [x0, Z] = [[-1150, 0.34], [-1026, 0.37], [-962, 0.3875]][T.id] || [-960, 0.3875]; return [x0, -1000, x0 + 620 / Z, 1160]; };
// the same scene from further away: from the skip of the dumper to the heap, with the ground just above the panels. ar: how tall the picture is for its width
ConeSim.far = (ar = 2.1) => { const x0 = -2480, x1 = 2330, Z = 716 / (x1 - x0), y1 = 1330; return [x0, Math.min(-2300, y1 - (720 * ar - 552) / Z), x1, y1]; };
ConeSim.prototype.CHIPS = 1.9; ConeSim.GATE = 0.5; ConeSim.SKIP = 1180; ConeSim.LOAD = 470000; ConeSim.LYING = 85; ConeSim.OVER = 0.8; ConeSim.SIEVE = [4, 8, 16, 32, 63, 120];   // the dumper's skip and its load (areas in the picture); stones that lie on the ground at most; how hard an overfull hopper presses (EST)
ConeSim.VIEWS = { Close: ConeSim.near, Whole: ConeSim.far(), Liners: [90, -170, 640, 460], Drive: [-330, 380, 960, 1120] };
// the operator's tools (hand.js). The sledge comes down over the rim as far as the throat; deeper down it is the bar or the chain, with the machine standing
giveStuck(ConeSim);
Object.defineProperty(ConeSim.prototype, 'hand', { configurable: true, get() { return this._hand || (this._hand = Hand.box(this, { mouth: { x0: -420, x1: 420, y: -310 }, bot: 400, reach: 3200, worker: () => ({ x: 480, y: -560 }), hang: () => CG.RIM[1] - 150, sling: -60, inMouth: (b) => !b.rock.jam && !b.rock.steel && Math.abs(b.x) < 450 && b.y > -470, free: (b, how) => this.handFree(b, how) })); } }); { const tap0 = ConeSim.prototype.tap; ConeSim.prototype.tap = function (x, y, ph) {   // steel can be picked off in the hopper and on the feeder too
  if (tap0.call(this, x, y, ph)) return true; if (ph !== 'down' || this.has('guard')) return false; const b = this.hop.find(b => b.user.steel && !b.user.down && Math.hypot(b.x - x, b.y - y) < b.user.r + 90); if (!b) return false;
  this.hw.remove(b); this.hop.splice(this.hop.indexOf(b), 1); this.bal.steelOut++; this.emit('scrap', { x: b.x, y: b.y }); this.event('steelOff'); return true; }; }
Hand.give(ConeSim);
