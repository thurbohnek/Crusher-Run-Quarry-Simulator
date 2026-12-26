'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   vsi.js — vertical shaft impactor, rock on rock, cut through the shaft. No DOM here. Uses MillBase (mill.js).
   Small stones fall into the eye of a flat rotor, are thrown out through its ports and hit a bed of stone that lies on a
   shelf round the chamber. A part of the feed (the cascade) goes round the rotor and falls as a curtain through the jets.
   The stones are 5-45 mm, so all of them are grains: no bodies, a few hundred at a time, cheap to step.

   Real things: how the machine is built, rotor size, tip speeds 45-75 m/s, feed up to about 45 mm.
   Estimates (EST): share of the blow energy that breaks stone, how the bed builds up, wear per tonne, chute capacity, K.
   ============================================================ */
// world units: 1 = 1 mm; x = 0 is the shaft; y down
const VG = { R: 380, EYE: 104, RT: -190, RB: 30, YM: -80, XW: 860, ROOF: -300, SH: 130, LIP: 640, NB: 43, DY: 10, HOP: [[300, -600], [112, -408]], TUBE: -214, HUB: 150, FEED_Y: -706, FEED_X: -336, FEED_X0: -860, CAS: [[232, -486], [470, -318]], OUTY: 905 };
const VSI760 = { id: 'vsi', name: 'VSI 760', mmpx: 1, kw: 160, kg: 9800, K: 10, store: 4, tipR: [45, 75], tip: 60, casR: [0, 40], tph: [30, 180], feedMm: [9, 45], rust: 0.05, paint: [[204, 104, 34], [58, 62, 68]], feedV: 900,
  aimLoad: 0.86, aimLevel: 0.6, wearJob: 'tips', at: [0, -80], lip: [70, -520, 3], belt: { x0: 520, y: 1000, inc: -640, hx: -1900, hy: 480, scale: -590 }, LIFE: 22, STEELS: [260, 560], OUTCAP: 205, BIN: 15 };   // LIFE: tonnes of gneiss a set of tips lasts (EST, shortened); BIN: kg in the slice when the hopper is full
class VsiSim extends MillBase {
  constructor(s, o = {}) {
    const T = VSI760, S = o.set && typeof o.set === 'object' ? o.set : {}, n = MillBase.num; super(T, s, o);
    this.set = { tip: n(S.tip, T.tip, T.tipR[0], T.tipR[1]), cas: n(S.cas, 20, T.casR[0], T.casR[1]), tph: n(S.tph, o.kit && !o.kit.auto ? 108 : 90, 0, T.tph[1]), auto: S.auto !== false }; this.setKit(o.kit); this.lane = 0; this.bedIn = [];
    const W = Array.isArray(S.wear) ? S.wear : [], B = Array.isArray(S.broken) ? S.broken : []; this.wear = [0, 1, 2].map(i => n(W[i], 0, 0, 1.1)); this.broken = [0, 1, 2].map(i => B[i] ? 1 : 0); this.wearK = [0, 1, 2].map(() => 0.88 + this.rng() * 0.24); this.pileT = n(S.pile, 0, 0, 90);
    this.bed = [new Float64Array(VG.NB), new Float64Array(VG.NB)]; const b0 = Math.max(0.82, n(S.bed, 0, 0, 1)); this.bedM = new Float64Array(VG.NB); for (let j = 0; j < VG.NB; j++) { this.bedM[j] = VsiSim.bedMax(VG.ROOF + (j + 0.5) * VG.DY); this.bed[0][j] = this.bed[1][j] = this.bedM[j] * b0; } this.bal.in += this.bedKg();
    this.bin = 0; this.binMix = []; this.pit = []; this.pitKg = 0; this.lid = 0; this.cas = [[], []]; this.outDebt = 0; this.rotDebt = 0; this.casDebt = 0; this.bareT = 0; this.jet = 0; this.wetT = 0; this.nextWet = 80 + this.rng() * 90; this.nextSteel = lerp(T.STEELS[0], T.STEELS[1], this.rng()); this.binRun = 0;
    this.world = new Phys.World(); this.flash = []; this.crust = 0; this.drive0();
  }
  wRated() { return this.tier.tip * 1000 / VG.R; }
  wWanted() { return this.set.tip * 1000 / VG.R; }
  settings() { return { tip: this.set.tip, cas: this.set.cas, tph: this.set.tph, auto: this.set.auto, wear: this.wear.map(w => +w.toFixed(4)), broken: this.broken.slice(), bed: +this.bedFill.toFixed(2), pile: +this.pileT.toFixed(2) }; }
  // the bed: how thick it can lie at a height (steep, packed by the blows, hollowed out where the jets hit)
  // a stone that has come to rest: where across the heap it lies (u), and from where it slides there
  rest(p) { this.lane = (this.lane + 0.61803) % 1; p.u = this.lane; p.rx = p.x; p.ry = p.y; p.rt = this.rt; }
  static deck(x) { return VG.FEED_Y - 6 - (VG.FEED_X - x) * 0.27; }
  static bedMax(y) { return 222 * Math.pow(clamp((y + 340) / 470, 0, 1), 1.15) - 26 * Math.exp(-(((y + 80) / 56) ** 2)); }
  get bedFill() { let a = 0, b = 0; for (let j = 0; j < VG.NB; j++) { a += this.bed[0][j] + this.bed[1][j]; b += this.bedM[j] * 2; } return clamp(a / b, 0, 1); }
  bedKg() { let a = 0; for (let j = 0; j < VG.NB; j++) a += this.bed[0][j] + this.bed[1][j]; return a * VsiSim.KGA; }
  bedAt(s, y) { const t = (y - VG.ROOF) / VG.DY - 0.5, j = clamp(Math.floor(t), 0, VG.NB - 2), f = clamp(t - j, 0, 1), b = this.bed[s]; return b[j] * (1 - f) + b[j + 1] * f; }
  unbalance() { const m = (this.wear[0] + this.wear[1] + this.wear[2]) / 3; let u = 0; for (let i = 0; i < 3; i++) u += Math.abs(this.wear[i] - m) * 0.55 + this.broken[i] * 0.46; if (this.broken[0] + this.broken[1] + this.broken[2] === 3) u = 0.5; return u + (this.jam && this.jam.kind === 'crust' ? 0.12 + 0.05 * Math.max(0, this.jam.hp) : 0); }
  // ---------- feed belt and hopper ----------
  feedStep(dt) {
    const T = this.tier; this.brim(1, 0.8);
    const on = this.ready && !this.holdFeed && this.lid < 0.01 && !(this.feed && this.feed.empty), mm = Stone.fed(T.feedMm, this.feed, 0.5); this.m.feedV = on ? 1 : 0; let w = on ? this.feedWanted(dt) : 0; if (this.auto && this.pitKg > 2.5) { w *= clamp(1 - (this.pitKg - 2.5) / 8.5, 0.2, 1); this._base *= 1 - 0.1 * dt; } if (this.jam && this.jam.kind === 'over' && this.jam.set) w *= 0.35; this.feedNow = w; if (!on) return; this.feedRun += this.feedV * dt;
    if (this.evs) {
      if ((this.nextWet -= dt) < 0) { if (this.wetT > 0) { this.wetT = 0; this.nextWet = (this.weather.wet > 0.4 ? 50 : 150) + this.rng() * 120; } else { this.wetT = 1; this.nextWet = 18; this.event('wet'); } }
      if ((this.nextSteel -= dt) < 0) { this.nextSteel = lerp(T.STEELS[0], T.STEELS[1], this.rng()); if (this._kit || !(this.owner && this.owner.up && this.owner.up.magnet)) this.steelDue = 1; if (this._kit && !this._kit.guard) this.nextSteel *= 0.5; }
    }
    this.debt = Math.min(2.5, this.debt + w / 3.6 / this.K * dt);
    if (this.steelDue && (!this._kit || this.pass)) { this.steelDue = this.pass = 0; const p = this.grain(VG.FEED_X0, VG.FEED_Y - 12, this.feedV, 0, 0.1, 34, MATS.steel, 0.5, 4); p.lay = 0; this.bal.steelIn++; this.emit('steelIn'); this.event('steelIn'); }
    while (this.debt > 0) { const d = lerp(mm[0], mm[1], Math.pow(this.rng(), 1.25)), mat = this.pickMat(), fl = this.rng() < 0.42 ? 0.5 + this.rng() * 0.4 : this.rng() * 0.3, kg = 0.55e-9 * mat.rho * d * d * d * (fl > 0.42 ? 0.6 : 1), p = this.grain(VG.FEED_X0 - this.rng() * 26, 0, this.feedV, 0, kg, d, mat, fl, 4); p.y = VG.FEED_Y - p.r * 0.72 - (this.rng() < 0.4 ? 9 : 0); if (this.above) { p.lay = p.r * 0.8 + this.rng() * 10; p.x = VG.FEED_X0 + 20 + this.rng() * 90; p.y = -1090 - this.rng() * 60; p.st = 8; p.vx = 30; p.vy = 300; } this.take(kg); this.debt -= kg; }
  }
  binStep(dt) {
    const T = this.tier, M = this.m, open = M.state === 'run' && M.w > 0.7 * M.w0 && this.lid < 0.01 && !this.svc && this.pitKg < 12, c = this.set.cas / 100, cap = 200 / 3.6 / this.K, want = Math.min(cap, (this.bin / T.BIN) * 1.7 * cap); if (!open || this.bin <= 0) return;
    this.binRun += want * dt * 36; const J = this.jam, plug = J && J.kind === 'plug' && J.set ? 0.25 : 1; this.rotDebt = Math.min(0.7, this.rotDebt + want * (1 - c) * plug * dt); this.casDebt = Math.min(0.7, this.casDebt + want * c * dt);
    const Q = this.binMix; while (Q.length && (this.rotDebt > 0 || this.casDebt > 0)) {
      const cs = this.casDebt > this.rotDebt; let at = 0; if (cs) { let far = 0; for (let i = 0; i < Q.length; i += 1 + (Q.length >> 7)) { const q = Q[i]; if (!q.mat.steel && q.ry > -530 && q.ry < -425 && Math.abs(q.rx) > far) { far = Math.abs(q.rx); at = i; } } } const p = Q[at]; if (at) Q.splice(at, 1); else Q.shift(); this.bin -= p.kg; const s = this.rng() < 0.5 ? -1 : 1; p.vr = (this.rng() - 0.5) * 14; this.parts.push(p); p.gone = 0;
      if (this.casDebt > this.rotDebt && !p.mat.steel) { this.casDebt -= p.kg; p.st = 5; p.s = s; p.q = 0; p.o = (this.rng() - 0.5) * 60; p.vx = 0; p.vy = 0; if (at) { p.s = p.rx < 0 ? -1 : 1; p.x0 = p.rx * p.s; p.y0 = p.ry; } else { p.x0 = VG.CAS[0][0]; p.y0 = VG.CAS[0][1]; } p.x = p.s * p.x0; p.y = p.y0; }
      else { this.rotDebt -= p.kg; p.st = 6; p.s = s; p.x = clamp(p.rx, -78, 78); p.y = clamp(p.ry, VG.HOP[1][1] - 10, VG.HOP[1][1] + 34); p.vx = 0; p.vy = 300; }
    }
    if (this.bin < 0) this.bin = 0;
  }
  // ---------- stuck stone: a big one on the grid over the hopper, clay packed in the throat, or stone and mud caked on the rotor ----------
  makeJam() {
    const n = this.jamN % 3, lump = (x, y, R, kg) => { const b = this.addRock(Rocks.genLumpPoly(R, this.rng), x, y, 0, MATS.jord, {}); if (b) { b.rock.mass = kg; this.take(kg); } return b; };
    if (n === 0) {
      const P = [[-112, -40], [-60, -96], [40, -104], [106, -52], [96, 24], [58, 84], [-34, 92], [-92, 34]].map(([x, y]) => ({ x: x * (0.95 + this.rng() * 0.08), y: y * (0.9 + this.rng() * 0.15), f: false })), b = this.addRock(P, -1040, VG.FEED_Y - 92, 0.2, this.pickMat(), {}); if (!b) return false; b.rock.mass = this.tier.BIN * 0.22; b.rock.big = 1; this.take(b.rock.mass); this.jam = { kind: 'over', b, x: b.x, y: b.y, r: 105, hp: 4, hp0: 4, t: 0, hit: 0 }; return true;
    }
    if (n === 1) { const b = lump(0, -480, 88, this.tier.BIN * 0.12); if (!b) return false; this.jam = { kind: 'plug', b, x: 0, y: -480, r: 88, hp: 4, hp0: 4, t: 0, hit: 0, drag: 1 }; return true; }
    const b = lump(0, VG.RT - 34, 80, 0.8); if (!b) return false; this.jam = { kind: 'crust', b, x: 0, y: VG.RT - 34, r: 110, hp: 4, hp0: 4, t: 0, hit: 0, set: 1 }; return true;
  }
  static get SIT() { return -694; }   // the middle of a big stone that lies on the grid
  jamHold(dt) {
    const J = this.jam; if (!J) return; const b = J.b, p = this.pry, k = J.pryK || 0, m = k ? Math.min(16, Math.hypot(p.tx - p.x0, p.ty - p.y0) * 0.3) / (Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1) : 0, wx = k ? (p.tx - p.x0) * m : 0, wy = k ? (p.ty - p.y0) * m : 0; b.vx = b.vy = b.w = 0;
    if (J.kind === 'crust') {   // when the rotor stands, it is turned so that the crust comes to the front
      if (this.m.state !== 'run' && this.m.w < 4) { let d = (0.9 - this.vis - 0.5) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.vis += d * Math.min(1, dt * 2.5); }
      J.x = Math.sin(this.vis + 0.5) * 285 + wx; J.y = VG.RT - 34 + wy * 0.5; J.front = Math.cos(this.vis + 0.5); b.x = J.x; b.y = J.y; return;
    }
    if (J.kind === 'plug') { if (!J.set) { b.y = lerp(-480, -404, Math.min(1, J.t / 1.2)); b.a = J.t * 0.2; if (J.t > 1.2) { J.set = 1; J.t = 0; } } else { b.x = wx; b.y = -404 + wy; } J.x = b.x; J.y = b.y; return; }
    const x1 = VG.FEED_X, y1 = VsiSim.SIT; if (!J.set) { if (b.x < x1) { b.x += this.feedV * dt; b.y = (this.above ? Math.max(-1180, VsiSim.deck(b.x)) : VG.FEED_Y) - 92; J.vy = 0; } else { J.vy = (J.vy || 0) + this.g * dt; b.y += J.vy * dt; b.x += (20 - b.x) * Math.min(1, dt * 9); b.a += (0 - b.a) * Math.min(1, dt * 8); if (b.y > y1 && b.x > -90) { b.y = y1; b.x = 20; b.a = 0; J.set = 1; J.t = 0; this.kick = 1.3; this.emit('impact', { x: 0, y: y1 + 90, v: 6, m: 150 }); this.emit('dust', { x: 0, y: y1 + 90, amount: 0.8, mat: b.rock.mat.key }); } else if (b.y > y1) { b.y = y1; J.vy = 0; } } } else { b.x = 20; b.y = y1 + J.hit * 5; }
    J.x = b.x; J.y = b.y;
  }
  jamBlow(J, x, y) {
    if (J.kind === 'crust') { this.chunks(J.x, J.y - 20, 7, 0.4); return; }
    const r = J.b.rock, p = J.b.toLocal(x, y); if (J.hp > 0) this.addCrack(r, clamp(p.x, -80, 80) * 0.7, clamp(p.y, -70, 70) * 0.7, this.rng() * 3, 0.55 + 0.15 * (J.hp0 - J.hp)); r.dirty = true;
  }
  chunks(x, y, n, kg) { const m = this.pickMat(); this.take(kg); for (let i = 0; i < n; i++) { const p = this.grain(x + (this.rng() - 0.5) * 90, y - this.rng() * 30, (this.rng() - 0.5) * 900, -200 - 500 * this.rng(), kg / n, 12 + 22 * this.rng(), m, 0.1); p.hitT = this.time; } }
  jamGone(J, tool) {
    const b = J.b, r = b.rock, kg = r.mass, x = J.x, y = J.y; if (tool === 'chain') return; this.removeRock(b);
    if (J.kind === 'crust') { this.bal.in -= kg; this.chunks(x, y, 10, kg); this.emit('split', { x, y }); return; }
    const over = J.kind === 'over', n = over ? 26 : 16; let left = kg; this.emit('split', { x, y, mat: r.mat.key });
    for (let i = 0; i < n; i++) { const q = i === n - 1 ? left : kg / n; left -= q; const p = this.grain(x + (this.rng() - 0.5) * 170, y + (this.rng() - 0.5) * (over ? 130 : 60), (this.rng() - 0.5) * 200, over ? -60 : 200, q, 20 + 24 * this.rng(), r.mat, 0.2, over ? 9 : 6); p.s = this.rng() < 0.5 ? -1 : 1; if (!over) p.x = clamp(p.x, -78, 78); }
  }
  // the tools: no physics here, so the stone under the point is looked up, and the chain moves the block by itself
  handAt(x, y) { const J = this.jam, L = this.lift, b = J && J.set && !(L && L.b === J.b) ? J.b : null; return b && Math.hypot(x - b.x, y - b.y) < J.r + 25 ? b : null; }
  handTop(x) {
    const J = this.jam; if (J && J.set && J.kind === 'over' && Math.abs(x - J.b.x) < 105) return { b: J.b, x, y: J.b.y - 88 + Math.abs(x - J.b.x) * 0.3, nx: 0, ny: -1 };
    if (J && J.kind === 'crust' && !this.hand.running && Math.abs(x - J.x) < 130) return { b: J.b, x: J.x, y: J.y - 30, nx: 0, ny: -1 };
    return Math.abs(x) < 300 ? { b: J && J.kind === 'plug' && J.set ? J.b : null, x, y: -500, nx: 0, ny: -1, steelHit: true } : { b: null, x, y: VG.ROOF - 40, nx: 0, ny: -1, steelHit: true };
  }
  sledgeCheck(x) { const c = HandTools.prototype.sledgeCheck.call(this, x), J = this.jam; return c.why === 'deep' && J && J.kind === 'crust' && c.tg.b === J.b ? { ok: true, tg: c.tg } : c; }
  pryStep(dt) {
    const p = this.pry, b = p.b, l = Math.hypot(p.tx - p.x0, p.ty - p.y0); p.wt = (p.wt || 0) + dt; p.ax = b.x + p.lx; p.ay = b.y + p.ly; p.F = 4000; p.fx = p.tx - p.x0; p.fy = p.ty - p.y0; if (Math.abs(p.fx) > 2) p.side = p.fx > 0 ? 1 : -1; const at = { ax: p.ax, ay: p.ay };
    if (l < 12) p.wt = Math.min(p.wt, 0.4); if (p.wt > 0.8) { this.letGo(b, 'pry'); this.pry = null; } return at;
  }
  liftStep(dt) {
    const L = this.lift, b = L.b, y = L.line - this.liftExt(b).lo, v = clamp((y - b.y) * 5, -300, 300); L.t += dt; b.y += v * dt; b.vy = v; b.a *= Math.exp(-dt * 3); b.dirty = true; L.ty = y; if (L.ph === 'up') { if (Math.abs(b.y - y) < 3) { L.ph = 'hang'; L.hangT = 0; this.emit('hang', { x: b.x, y: b.y }); } } else L.hangT += dt; this.liftHook();
  }
  faults() { if (this.broken.some(Boolean)) return this.prob('tip', 0, VG.YM); if (this.pitKg > 5) return this.prob('trip', 0, 600); if (Math.max(...this.wear) > 0.95) return this.prob('worn', 0, VG.YM); return null; }
  causeOwn(kind) {
    if (kind === 'tip') { this.broken[(this.rng() * 3) | 0] = 1; this.vib = 0.4; return true; } if (kind === 'worn') { this.wear = this.wear.map(() => 0.96 + this.rng() * 0.04); return true; }
    if (kind === 'crust') { this.jamN = 2; return this.makeJam(); } this.jamN = kind === 'plug' ? 1 : 0; if (!this.makeJam()) return false; const J = this.jam; J.set = 1; J.t = 0; J.b.a = 0; this.jamHold(1 / 120); return true;
  }
  mendAll() { this.broken = [0, 0, 0]; if (Math.max(...this.wear) > 0.8) this.wear = [0.02, 0.02, 0.02]; for (const p of this.pit) { p.gone = 0; p.st = 1; p.y = VG.OUTY + 8; p.vy = 300; p.x = clamp(p.x, -240, 240); this.parts.push(p); } this.pit.length = 0; this.pitKg = 0; }
  crewWork() { return this.broken.some(Boolean) || Math.max(...this.wear) > 0.97 ? () => this.newTips() : null; }
  // ---------- a blow: v m/s, eff: how much of it breaks stone. The pieces share the mass exactly ----------
  blow(p, v, eff, s) {
    if (p.mat.steel || p.size < 1.6) return; const E = 0.5 * v * v * eff, N = 0.6 * Rocks.bondJ(p.mat, 1, p.size, p.size * 0.5), k = E / N; this.D.hits = (this.D.hits || 0) + 1; p.flat *= 0.45;   // knocked round
    if (this.rng() < k) {
      const n = this.parts.length > 900 ? 2 : p.size > 9 ? 3 + (this.rng() < Math.min(0.9, k * 0.5) ? 1 : 0) : 2, f = 0.09 + 0.12 * Math.min(1.5, k), z = p.size, fk = p.kg * f; let left = p.kg - fk, got = 0; this.D.crushes++;
      for (let i = 0; i < n; i++) { const u = i === n - 1 ? 1 - got : (1 / n) * (0.7 + 0.6 * this.rng()); got += u; const kg = left * u, sz = z * Math.pow(Math.max(0.02, u * (1 - f)), 0.42) * 0.88; if (i === 0) { p.kg = kg; p.size = sz; p.r = clamp(sz * 0.5, 1.2, 26); } else { const q = this.grain(p.x, p.y, p.vx + (this.rng() - 0.5) * 380, p.vy + (this.rng() - 0.7) * 320, kg, sz, p.mat, p.flat * (0.6 + this.rng() * 0.6)); q.hitT = this.time; } }
      this.grain(p.x, p.y, p.vx * 0.6 + (this.rng() - 0.5) * 300, p.vy - this.rng() * 200, fk, 0.5 + 3 * this.rng(), p.mat, 0.1); if (z > 16) this.emit('chip', { x: p.x, y: p.y, size: z, mass: 0.05 + p.kg * 2, mat: p.mat.key }); if (this.rng() < 0.12) this.emit('dust', { x: p.x, y: p.y, amount: 0.25, mat: p.mat.key });
    } else { const f = 0.05 + 0.12 * this.rng(), kg = p.kg * f; p.kg -= kg; p.size *= 1 - f * 0.4; p.r = clamp(p.size * 0.5, 1.2, 26); this.grain(p.x, p.y, p.vx * 0.5, p.vy, kg, 0.4 + 3 * this.rng(), p.mat, 0.1); }   // only the corners go
    void s;
  }
  hitBed(p, s) {
    const j = clamp(Math.floor((p.y - VG.ROOF) / VG.DY), 0, VG.NB - 1), b = this.bed[s > 0 ? 1 : 0], d = b[j], v = Math.abs(p.vx) * this.mmpx / 1000 * (p.vk || 1); p.vk = 1; p.hot = 0;
    if (p.mat.steel) { this.emit('sparks', { x: p.x, y: p.y }); this.emit('impact', { x: p.x, y: p.y, v: 8, m: 20, steel: true }); }
    if (this.flash.length < 14) this.flash.push({ x: p.x, y: p.y, r: 8 + p.r, s, t: 0 }); if (p.size > 34) this.kick = Math.max(this.kick, 0.16);
    const bare = d < 14; if (bare) { this.bareT = 1; if (this.rng() < 0.12) this.emit('impact', { x: p.x, y: p.y, v: 5, m: 1.5, steel: true, mat: p.mat.key }); }
    this.blow(p, v, bare ? 0.36 : 0.62, s); p.vx = -s * (120 + 420 * this.rng()); p.vy = -260 * this.rng() + 160 * this.rng(); p.vr = (this.rng() - 0.5) * 30;
    // some of it stays in the bed until the bed is as thick as it can lie
    if (!p.mat.steel && p.size < 30 && this.rng() < 0.5) { const i = this.bedRoom(b); if (i >= 0) { b[i] += p.kg / VsiSim.KGA; p.gone = 1; if (this.bedIn.length < 40) this.bedIn.push({ s: s > 0 ? 1 : 0, p }); } }
    if (d > 24 && d > this.bedM[j] * 0.85 && this.rng() < 0.4) { const t = Math.min(6, d * 0.1); b[j] -= t; const q = this.grain(p.x, p.y, -s * (60 + 200 * this.rng()), -120 * this.rng(), t * VsiSim.KGA, 2 + 8 * this.rng(), p.mat.steel ? this.pickMat() : p.mat, 0.1); if (q) q.hitT = this.time; }
  }
  // where a stone comes to rest: the bed grows as a heap from the shelf up the wall, never steeper than it can lie
  bedRoom(b) { const M = this.bedM, n = VG.NB - 1; for (let j = n; j >= 0; j--) if (Math.min(M[j], j ? b[j - 1] + 16 : 99, j === n || b[j + 1] > M[j + 1] - 6 ? 999 : b[j + 1] - 5) - b[j] > 1.5) return j; return -1; }
  bedStep(dt) {
    // too steep: it slides down to the next step, and at last over the lip of the shelf
    for (let s = 0; s < 2; s++) { const b = this.bed[s]; for (let j = 0; j < VG.NB; j++) { const ex = b[j] - this.bedM[j]; if (ex > 0) { const m = ex * Math.min(1, dt * 5); if (j < VG.NB - 1) { b[j] -= m; b[j + 1] += m; } else { const kg = ex * VsiSim.KGA; if (kg > 0.004) { b[j] -= ex; this.grain((s ? 1 : -1) * (VG.LIP - 6), VG.SH - 8, (s ? -1 : 1) * 60, 0, kg, 4 + 10 * this.rng(), this.pickMat(), 0.12); } } } } }
  }
  // ---------- grains ----------
  tick(dt) {
    if (this.lift) this.hung = this.lift.b; else if (this.hung) { const b = this.hung; this.hung = null; if (!b.dead && !this.jam && this.rocks.includes(b)) this.jam = { kind: 'over', b, x: b.x, y: b.y, r: 105, hp: 4, hp0: 4, t: 0, hit: 0 }; }   // let down again: there it lies
    this.drive(dt); this.serviceStep(dt); this.feedStep(dt); this.binStep(dt); this.jamHold(dt); for (const f of this.flash) f.t += dt; while (this.flash.length && this.flash[0].t > 0.28) this.flash.shift(); const u = clamp(this.m.w / this.wRated(), 0, 1.3); this.vp = 700 + 1750 * u; this.jet *= Math.exp(-dt * 6); this.bareT = Math.max(0, this.bareT - dt); if (this.stepN % 6 === 0) this.bedStep(dt * 6); this.partStep(dt);
  }
  portAt(s) { for (let i = 0; i < 3; i++) if (Math.sin(this.vis + i * TAU / 3) * s > 0.62) return i; return -1; }
  partStep(dt) {
    const P = this.parts, g = this.g, M = this.m, tip = M.w * VG.R / 1000, C = this.cas, T = this.tier, port = [this.portAt(-1), this.portAt(1)]; C[0].length = C[1].length = 0;
    // the chute under the machine lets only so much through an hour, less when the stone is wet: the rest piles up under the rotor
    const cap = T.OUTCAP * (this.wetT > 0 ? 0.42 : this.weather.wet > 0.4 ? 0.7 : 1) * (this.svc && this.svc.kind === 'clear' ? 4 : 1) / 3.6 / this.K; this.outDebt = Math.min(0.2, this.outDebt + cap * dt);
    while (this.pit.length && this.outDebt > 0) { const p = this.pit.shift(); this.pitKg -= p.kg; this.outDebt -= p.kg; p.gone = 0; p.st = 1; { const l = this.chuteX(p.ry) - p.r; p.x = clamp(p.rx, -l, l); p.y = p.ry; } p.vy = 240; p.vx = (this.rng() - 0.5) * 80; P.push(p); } if (!this.pit.length) this.pitKg = 0;
    const n0 = P.length; for (let i = 0; i < n0; i++) { const p = P[i]; if (p.st === 0 && !p.hot && p.y < 60 && p.y > VG.ROOF && Math.abs(p.x) < 600) C[p.x > 0 ? 1 : 0].push(p); }
    for (let i = 0; i < n0; i++) {
      const p = P[i]; if (p.gone) continue; p.rot += p.vr * dt;
      switch (p.st) {
        case 4: p.x += this.feedV * (M.feedV ? 1 : 0) * dt; if (this.above) p.y = VsiSim.deck(p.x) - p.lay - Math.abs(Math.sin(this.rt * 40 + p.id)) * 5; if (p.x > VG.FEED_X) { p.st = 9; p.vx = this.feedV; p.vy = 0; } break;
        case 8: { p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const d = VsiSim.deck(p.x) - p.lay; if (p.y > d) { p.y = d; p.st = 4; p.vy = 0; p.vr = -4; } break; }   // from the machine above, down on the screen
        case 9: {   // falling into the hopper; it lies there until the gate lets it go
          p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const top = lerp(VG.HOP[1][1], VG.HOP[0][1] + 20, clamp(this.bin / T.BIN, 0, 1)); if (p.x > 250) p.vx = -Math.abs(p.vx) * 0.3; { const J = this.jam, bx = J && J.kind === 'over' && J.set ? J.b : null; if (bx) { const dx = p.x - bx.x, dy = p.y - bx.y, d = Math.hypot(dx, dy) || 1, R = 98 + p.r; if (d < R) { p.x = bx.x + dx / d * R; p.y = bx.y + dy / d * R; const vn = (p.vx * dx + p.vy * dy) / d; if (vn < 0) { p.vx -= 1.3 * vn * dx / d; p.vy -= 1.3 * vn * dy / d; } } } } if (p.y > top - this.lid * 230) { this.bin += p.kg; p.gone = 2; this.binMix.push(p); this.rest(p); if (this.rng() < 0.15) this.emit('impact', { x: p.x, y: p.y, v: 2, m: p.kg * 6, mat: p.mat.key }); } break; }
        case 5: { p.q += dt * 3.2; const [A, B] = VG.CAS, k = Math.min(1, p.q * p.q); p.x = p.s * (lerp(p.x0, B[0], k) + p.o * k); p.y = lerp(p.y0, B[1], k); if (k >= 1) { p.st = 0; p.vx = p.s * 40 * this.rng(); p.vy = 420; } break; }
        case 6: p.vy += g * dt; p.y += p.vy * dt; if (p.y > -48) { p.st = 7; p.y = -48; p.vy = 0; p.ty = VG.YM + 26 + (this.rng() - 0.5) * 84; p.wait = 0; } break;
        case 7: {   // out along the rotor's arms, onto the stone packed in the pocket, and out when a port comes round
          const a = Math.abs(p.x), v = (180 + a * 6.5) * clamp(M.w / this.wRated(), 0.12, 1.2); if (a < 316) { p.x += p.s * v * dt; p.y += (p.ty - p.y) * Math.min(1, dt * 14); } else { p.wait += dt; const q = port[p.s > 0 ? 1 : 0]; if (q >= 0 || p.wait > 0.5) {
            p.st = 0; p.hot = 1; p.x = p.s * 384; this.jet = 1; const br = q >= 0 && this.broken[q], w = q >= 0 ? this.wear[q] : 0, e = (br ? 0.6 : 1) * (1 - 0.14 * w), v = tip * e * 1.05; p.vx = p.s * this.vp * (0.92 + 0.16 * this.rng()); p.vy = (this.rng() - 0.55) * 260 * (br ? 3 : 1); p.vk = v * 1000 / Math.abs(p.vx); M.pendingJ += p.kg * tip * tip * 1.05;
            if (q >= 0 && !br) { this.wear[q] = Math.min(1.1, this.wear[q] + p.kg * this.K / 1000 / (T.LIFE / 3) * (p.mat.steel ? 0 : (p.mat.ai + 0.03) / 0.53) * (tip / 60) ** 2.2 * this.wearK[q]); if (p.mat.steel || this.wear[q] > 1.02 && this.rng() < 0.004) { this.broken[q] = 1; this.D.steel++; this.emit('sparks', { x: p.x, y: p.y }); this.emit('toggle', { x: p.x, y: p.y }); this.event('tip', { i: q }); } }
          } } break; }
        case 0: this.fall(p, dt, C); break;
        case 1: this.outStep(p, dt); break;
        default: this.outStep(p, dt);
      }
    }
    if (this.pitKg > 10) M.block = Math.max(M.block, (this.pitKg - 10) * 0.21);
    let w = 0; for (let i = 0; i < P.length; i++) if (!P[i].gone) P[w++] = P[i]; P.length = w;
  }
  fall(p, dt, C) {
    const s = p.x > 0 ? 1 : -1, k = s > 0 ? 1 : 0; if (!p.hot) p.vy += this.g * dt; const x0 = p.x; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.hot) {   // a jet: it may meet a stone of the curtain on its way
      for (const c of C[k]) { if (c.gone || c.hot || c.hitT > this.time - 0.12) continue; const dx = (c.x - x0) * s; if (dx < -4 || dx > Math.abs(p.x - x0) + 6 || Math.abs(c.y - p.y) > p.r + c.r + 3) continue;
        const v = Math.abs(p.vx) / 1000 * (p.vk || 1); c.hitT = this.time; p.x = c.x - s * 4; const m = p.kg + c.kg, share = p.kg / m; c.vx = s * (300 + 900 * share); c.vy *= 0.5; p.hot = 0; p.vk = 1; p.vx = s * (900 * share - 160); p.vy = (this.rng() - 0.5) * 300; this.blow(c, v, 0.4 * share, s); this.blow(p, v, 0.4 * (1 - share), s); this.D.cas = (this.D.cas || 0) + 1; return; }
    }
    if (p.y < VG.SH) {
      if (p.y < VG.ROOF + p.r) { p.y = VG.ROOF + p.r; p.vy = Math.abs(p.vy) * 0.2; }
      const xb = VG.XW - this.bedAt(k, p.y) - p.r * 0.8; if (Math.abs(p.x) > xb) { p.x = s * xb; if (p.hot) { this.hitBed(p, s); return; } const n = p.vx * s; if (n > 0) p.vx = -s * n * 0.15; p.vx -= s * this.g * dt * 0.35; p.vy *= 0.985; }
      if (Math.abs(p.x) < VG.R + 12 && p.y > VG.RT - 6 && p.y < VG.RB) { p.x = s * (VG.R + 12); p.vx = s * (60 + 160 * this.rng()); }   // the rotor throws off what touches it
      else if (Math.abs(p.x) < VG.R && p.y <= VG.RT - 6) p.vx += s * 900 * dt;
    } else {
      if (p.y < VG.SH + 24 && Math.abs(p.x) > VG.LIP) { p.x = s * (VG.LIP - 2); p.vx = -s * 60; }
      const l = this.chuteX(p.y) - p.r; if (Math.abs(p.x) > l) { p.x = s * l; p.vx = -s * Math.max(40, Math.abs(p.vx) * 0.3 + p.vy * 0.4); }
      if (p.y < 790 && Math.abs(p.x) < VG.HUB) { p.x = s * VG.HUB; p.vx = s * 70; }
      const top = VG.OUTY - this.pitTop(); if (p.y > top) { if (p.mat.steel) { p.st = 1; p.y = Math.max(p.y, VG.OUTY + 8); p.x = clamp(p.x, -240, 240); return; } this.pit.push(p); this.pitKg += p.kg; p.y = top; p.gone = 2; this.rest(p); }
    }
  }
  pitTop() { return clamp(this.pitKg - 0.4, 0, 15) * 8; }
  chuteX(y) { return y < 330 ? 846 : y < 560 ? lerp(846, 590, (y - 330) / 230) : y < 850 ? 590 : lerp(590, 300, clamp((y - 850) / 110, 0, 1)); }
  serviceStep(dt) {
    const S = this.svc, M = this.m; let up = 0;
    if (S) { S.t += dt; if (M.state === 'trip') M.state = 'stop'; if (S.kind === 'clear') { if (S.t > 1.5 && this.pitKg < 0.4 || S.t > 9) this.done(); } else if (M.w === 0) { S.p = (S.p || 0) + dt; up = S.p < 4.6 ? 1 : 0; const n = clamp(Math.floor((S.p - 1.4) / 0.9), 0, 3); while (S.n < n) { this.wear[S.n] = 0; this.broken[S.n] = 0; this.wearK[S.n] = 0.88 + this.rng() * 0.24; this.emit('sledge', { x: 330, y: -80, E: 160, onSteel: true }); S.n++; } S.turn = clamp((S.p - 1.4) / 0.9, 0, 3); if (S.p > 5 && this.lid < 0.01) this.done(); } }
    this.lid = clamp(this.lid + (up ? 0.9 : -1.1) * dt, 0, 1);
  }
  done() { const r = this.svc.restart; this.svc = null; this.m.state = 'stop'; if (r) this.start(); this.event('served'); }
  clear() { return this.serve('clear'); }
  newTips() { return this.serve('tips'); }
  inside() { return super.inside() + this.bedKg() + this.binMix.reduce((a, p) => a + (p.mat.steel ? 0 : p.kg), 0) + this.pit.reduce((a, p) => a + p.kg, 0) - this.parts.reduce((a, p) => a + (p.mat.steel && !p.counted ? p.kg : 0), 0); }
  meters(dt) { const lv = this.bin / this.tier.BIN; this.level += (lv - this.level) * Math.min(1, dt * 4); this.baseMeters(dt); }
  // much sand and cubical stone in many tonnes, without shaking
  value() { const c = this.cubic ?? 0.7, f = clamp((this.passing(4) ?? 0.2) / 0.21, 0.5, 1.3); return this.tphNow / 126 * lerp(0.6, 1.25, clamp((c - 0.6) / 0.35, 0, 1)) * f * (1 - 0.6 * clamp(this.vib, 0, 1)) * (1 - clamp((this.load - 1.02) * 2, 0, 0.5)); }
  tip() {
    const M = this.m, S = this.svc, J = this.jam, w = Math.max(...this.wear), b = this.broken.filter(Boolean).length, crew = this.auto ? ' The crew is on its way.' : ''; if (J && J.set && !S && M.state !== 'trip') return [this.how(J), 'bad'];
    if (S) return S.kind === 'clear' ? ['Emptying the chute.', 'warn'] : [M.w > 0 ? 'Slowing down for new tips.' : 'The lid is up. Fitting new tips.', 'warn'];
    if (M.state === 'trip') return [M.why === 'vibration' ? 'It shook too much. Press Tips.' : M.why === 'stall' ? 'Stone piled up under the rotor. Press Start.' : 'The motor got too hot. Press Start.', 'bad'];
    if (M.state === 'stop') return ['Standing still. Press Start.', 'warn'];
    if (M.runup > 0 && M.w < 0.9 * M.w0) return ['Running up. The stone comes at full speed.', ''];
    if (this.pitKg > 5) return ['Stone piles up below. Feed less!', 'bad'];
    if (b) return ['A tip is broken and the rotor shakes. Press Tips.' + crew, 'bad'];
    if (this.load > 1.05) return ['Too much for the motor. Feed less.', 'warn'];
    if (w > 0.85) return ['The tips are nearly worn out. Press Tips.', 'warn'];
    if (this.vib > 0.3) return ['Uneven tips make the rotor shake. Press Tips.', 'warn'];
    if (this.rush > 0) return ['Well done! The stone runs again.', ''];
    if (this.wetT > 0) return ['Wet stone: the chute takes less now.', 'warn'];
    if (!this.auto && this.load < 0.82) return ['There is room for more. Feed more.', ''];
    if (this.good > 0.95) return ['Full speed! It cannot run better.', '']; return ['Stone breaks stone: sand and square chips.', ''];
  }
}
VsiSim.JAMS = {
  over: { tools: ['sledge', 'chain'], how: 'A big stone lies on the grid. Break it with the sledge, or stop and lift it off with the chain.', no: 'It is too heavy to lever. Break it with the sledge, or lift it off with the chain.' },
  plug: { tools: ['pry'], how: 'Clay plugs the throat of the hopper. Stop the machine and lever it loose with the pry bar.', no: 'Clay only gives way to the pry bar.' },
  crust: { tools: ['sledge', 'pry'], how: 'Stone has caked on the rotor. Stop it, then knock the crust off with the sledge or the pry bar.', no: 'There is nothing to put a chain round. Use the sledge or the pry bar.' }
};
VsiSim.SAY = { over: 'A big stone lies on the grid.', plug: 'Clay plugs the throat of the hopper.', crust: 'Stone has caked on the rotor.', tip: 'A tip is broken.', worn: 'The tips are worn out.', trip: 'The motor has tripped.', steel: 'Steel in the rotor.' };
VsiSim.KGA = 1.7e3 * 1e-9 * 30 * VG.DY;   // kg for one unit of thickness in one step of the bed: packed stone, a slice 30 mm deep (EST)

for (const k of ['addRock', 'removeRock', 'addCrack', 'crackSize']) VsiSim.prototype[k] = Sim.prototype[k];

if (typeof Stations !== 'undefined') Stations.add({
  id: 'vsi', name: 'VSI sand crusher', short: 'VSI', blurb: 'A fast rotor throws stone against stone: sand and cubical chips', owned: (s) => !!(s.up && s.up.vsi), kind: 'secondary', SAY: VsiSim.SAY, KIT: ['auto', 'vfd', 'guard'], RATE: { over: 0.11, plug: 0.09, crust: 0.09, tip: 0.05, trip: 0.04 },
  make: (s, o) => new VsiSim(s, o || {}).warm(2.6),
  ui: {
    views: (s) => ({ Chamber: [-930, -860, 420, 1280], Whole: s.above ? [-1350, -1620, 1400, 1300] : [-1350, -1300, 1400, 1700], Rotor: [-40, -520, 900, 420] }),
    rows: (s) => [MillBase.feedRow(s, 5),
      { id: 'tip', lab: 'Rotor speed', min: s.tier.tipR[0], max: s.tier.tipR[1], step: 1, get: () => s.set.tip, set: (v) => { s.set.tip = clamp(v, ...s.tier.tipR); }, show: (v) => `${Math.round(v)}<small> m/s</small>` },
      { id: 'cas', lab: 'Cascade', min: s.tier.casR[0], max: s.tier.casR[1], step: 1, get: () => s.set.cas, set: (v) => { s.set.cas = clamp(v, ...s.tier.casR); }, show: (v) => `${Math.round(v)}<small> %</small>` }],
    btns: (s) => [MillBase.startBtn(s), { t: 'Tips', small: 'new set', cls: () => s.svc && s.svc.kind === 'tips' ? 'green' : s.broken.some(Boolean) || Math.max(...s.wear) > 0.85 ? 'call' : '', on: () => { return s.newTips() ? 'The rotor stops for new tips.' : ''; } }, MillBase.slowBtn(s)],
    gauges: (s) => [{ lab: 'Motor', sub: 'load', get: () => s.load, max: 1.5, band: [0.6, 1], hot: 1.05 }, { lab: 'Hopper', sub: 'level', get: () => s.level, max: 1.2, band: [0.12, 0.85], hot: 1 }, { lab: 'Shaking', sub: 'rotor', get: () => s.vib, max: 1, band: null, hot: 0.3 }, { lab: 'Wear', sub: 'tips', get: () => Math.min(1, Math.max(...s.wear)), max: 1, band: null, hot: 0.85 }],
    tip: (s) => s.tipNow(),
help: ['The rotor throws stone against a bed of stone, so stone breaks stone.', 'More speed makes more sand. The cascade lets stone past the rotor for more tonnes.', 'A big stone on the grid: break it with the sledge, or stop and use the chain. Throat plugged or rotor caked: stop the machine and use the pry bar.']
  }
});
// the operator's tools (hand.js): the sledge reaches what lies on the grid; the hopper and the rotor only when the machine stands
Object.defineProperty(VsiSim.prototype, 'hand', { configurable: true, get() {
  const q = this; return this._hand || (this._hand = Hand.box(this, { mouth: { x0: -300, x1: 300, y: -630 }, bot: 0, reach: 2600, blow: null,
    get running() { return q.m.state === 'run' || q.m.w > 4; }, inside: (x, y) => Math.abs(x) < 900 && y > -800 && y < 900, inMouth: (b) => Math.abs(b.x) < 900 && b.y > -800, sling: -620, hang: () => VG.FEED_Y - 190,
    free: (b, tool) => q.letGo(b, tool), pick: (x, y) => q.handAt(x, y), top: (x) => q.handTop(x) }));
} });
