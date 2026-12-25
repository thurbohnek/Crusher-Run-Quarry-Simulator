'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   tower.js — two stages on top of each other: jaw (the game's own Sim), surge bin with a feeder, scalping screen,
   cone (cone.js). Both crushers run with full physics all the time. Between them the stone is bookkept: the bin holds
   tonnes per size class, and what lies on the feeder and the screen are pieces that carry their weight along, without
   rigid bodies. Every kilogram is followed: in = out + inside (test/playable_test.js).
   Weights here are for the whole machine; a crusher's picture is a slice of it (KJ, cone.K slices). KJ is an estimate.
   ============================================================ */
const TW = {
  S: 0, JX: -1613, JY: -3940,                          // the jaw's origin in the units of the cone, and its scale (S is set from the two machines)
  BIN: { top: -1650, bot: -1170, tl: -1240, tr: -320, bl: -1010, br: -760, cap: 1300 },      // kg when level with the top
  PAN: [[-1030, -1112], [-540, -1078]], DECK: [[-586, -1012], [-66, -806]], MESH: 22,
  PIPE: [-872, -812], RET: [[-1690, 830], [-1300, -1740]], SLIDE: (x) => -620 - (x + 826) * 0.16
};
class TowerSim {
  constructor(o = {}) {
    this.isPlant = 'tower'; this.time = 0; this.stepN = 0; this.fx = []; this.listeners = []; this.up = {};
    const cone = this.cone = new ConeSim({ size: 0, seed: o.seed, css: o.css ?? 18, source: 'ext', auto: true, mat: o.mat }), s = this.jsave = Career.newGame('x');
    this.rng = cone.rng; this.mat = cone.mat; this.mmpx = cone.mmpx; this.tier = cone.tier; this.weather = cone.weather;
    s.tier = 1; s.css = o.jcss ?? 95; s.up = { hydro: 1, vfd: 1 }; s.feedMm = 245;
    const j = this.jaw = new Sim(s, { seed: (o.seed ?? 5) + 1, weather: this.weather }); j.world.remove(j.m.chute); this.KJ = 0.72; TW.S = j.mmpx / cone.mmpx;
    j.deliver = (kg, size, mat) => this.toBin(kg * this.KJ, size, mat);        // nothing leaves the jaw in any other way than into the bin
    this.cl = new Float64Array(ConeSim.SZ.length + 2); this.edge = [...ConeSim.SZ, 260, 420]; this.air = []; this.debt = 0; this.queue = [];
    this.set = { feed: 80, auto: true, ret: !!o.ret }; this.up.truck2 = o.ret ? 1 : 0;   // (up.truck2: only so that the cached picture is painted again)
    this.bal = { in: 0, out: 0, spill: 0, returned: 0 }; this.over = 0.75; this.vPan = 0; this.binSteel = 0; this.retKg = []; this.tphRet = 0; this.holdJaw = false; this.spillK = 0;
    this.outH = cone.hist; cone.atHead = (p) => this.sort(p); cone.target = 0.8;
    // the bin starts a good third full
    for (const [z, k] of [[14, 0.12], [27, 0.22], [40, 0.24], [55, 0.24], [80, 0.18]]) { this.toBin(TW.BIN.cap * 0.5 * k, z, this.mat); this.bal.in += TW.BIN.cap * 0.5 * k; }
    // and the jaw has its first stones in the mouth and on the feeder
    for (let i = 0; i < 13; i++) { const u = j.rng, d = 110 + 210 * u(), F = Machine.G.FEED, x = i < 6 ? 220 + u() * 210 : F.x0 + 60 + (i - 6) * 150, y = i < 6 ? 170 - i * 95 : F.y0 + (F.y1 - F.y0) * (x - F.x0) / (F.x1 - F.x0) - d / j.mmpx * 0.62, fol = u() * 3, b = j.addRock(Rocks.genBlockPoly(d / 2 / j.mmpx / 0.88, this.mat, u, fol), x, y, u() * TAU, this.mat, { fol }); if (b) this.bal.in += b.rock.mass * this.KJ; }
    // the cone starts with a chamber full, out of the bin's stock on paper: counted in like everything else
    for (let i = 0; i < 34; i++) { const s2 = i % 2 ? 1 : -1, b = cone.offer(30 + this.rng() * 45, s2 * (150 + this.rng() * 130), -90 - Math.floor(i / 4) * 62 - this.rng() * 20, 0, 0); if (b) this.bal.in += b.rock.mass * cone.K; }
    this.view = 'Whole'; this.on = (f) => { this.listeners.push(f); cone.on(f); };
  }
  event(t, o) { for (const f of this.listeners) f(t, o || {}); }
  get rocks() { return this.cone.rocks; } get parts() { return this.cone.parts; }
  get binKg() { let s = 0; for (const v of this.cl) s += v; return s; }
  get bin() { return this.binKg / TW.BIN.cap; }
  setMat(m) { this.mat = this.cone.mat = m; }
  clsOf(z) { let i = 0; while (i < this.edge.length - 1 && z > this.edge[i]) i++; return i; }
  toBin(kg, size, mat) { if (mat && mat.steel) { this.binSteel++; return; } this.cl[this.clsOf(size)] += kg; }
  // the height of the stones in the bin (they lie in a heap under the jaw)
  binTop() { const B = TW.BIN, f = clamp(this.bin, 0, 1.25), u = Math.sqrt(0.1246 + f * 0.8754); return B.bot + (B.top - B.bot) * clamp((u - 0.353) / 0.647, 0, 1.12); }

  // ---------- the jaw ----------
  jawFeed() {
    const j = this.jaw, F = Machine.G.FEED, run = j.m.state === 'run' && !this.holdJaw && j.save.feedMm > 0; if (!run || this.stepN % 18) return;
    let n = 0; for (const b of j.rocks) if (b.x > F.x0 + 640 && !b.rock.steel) n++; if (n >= 4) return;
    const u = j.rng, d = 90 + 310 * Math.pow(u(), 1.5), fol = u() * Math.PI, x = F.x0 + 1000 + u() * 120, yd = F.y0 + (F.y1 - F.y0) * (x - F.x0) / (F.x1 - F.x0);
    const b = j.addRock(Rocks.genBlockPoly(d / 2 / j.mmpx / 0.88, this.mat, u, fol), x, yd - d / j.mmpx * 0.62, u() * TAU, this.mat, { fol }); if (b) { b.vx = -60; this.bal.in += b.rock.mass * this.KJ; }
    if (this.steelDue) { this.steelDue = 0; const s = this.cone.addSteelPoly(j.mmpx), q = j.addRock(s, x - 260, yd - 150, 0.1, MATS.steel); if (q) j.emit('steelIn'); }
  }
  jawOut() {   // everything that has passed the jaw falls into the bin
    const j = this.jaw, G = Machine.G, P = j.parts, S = TW.S; let w = 0;
    for (const p of P) { if (p.y > G.BOT + 26 || p.passed) { const y = Math.max(p.y, G.BOT + 26); this.air.push({ st: 0, x: TW.JX + clamp(p.x, 250, 560) * S, y: TW.JY + Math.min(y, G.BOT + 60) * S, vx: p.vx * S * 0.4, vy: Math.max(60, p.vy * S), kg: p.kg * this.KJ, size: p.size, mat: p.mat, a: p.rot, w: 2, id: (this.rng() * 1e6) | 0 }); } else P[w++] = p; } P.length = w;
    for (let i = j.rocks.length - 1; i >= 0; i--) {
      const b = j.rocks[i], r = b.rock; if (!(b.y > G.BOT + 26 && b.x < G.FX + 90)) continue; const sz = Math.min(Sim.sieveSize(r.minW, r.De, r.th * j.mmpx), j.save.css * 1.35); j.removeRock(b);   // (a long slab breaks when it lands in the bin)
      this.air.push({ st: 0, x: TW.JX + b.x * S, y: TW.JY + b.y * S, vx: b.vx * S * 0.4, vy: b.vy * S, kg: r.mass * this.KJ, size: sz, mat: r.mat, a: b.a, w: b.w, id: (this.rng() * 1e6) | 0 });
    }
  }
  // ---------- bin, feeder, screen ----------
  // what is already on the feeder and the screen will reach the cone in a couple of seconds: the automatic feeder counts it in
  coming() { let k = 0; for (const p of this.air) if (p.st === 1 || p.st === 2) k += p.size > TW.MESH ? p.kg : 0; return k / this.cone.K * TowerSim.LV; }
  feedWanted() { const c = this.cone; if (c.m.state !== 'run' || c.clearing > 0 || c.holdFeed) return 0; if (!this.set.auto) return this.set.feed; const l = c.level; c.level = l + this.coming(); const w = c.feedWanted(); c.level = l; return Math.min(130, w / clamp(this.over, 0.3, 1)); }
  feederStep(dt) {
    const c = this.cone, want = this.feedNow = this.feedWanted(); this.vPan += ((want > 0 ? 330 : 0) - this.vPan) * Math.min(1, dt * 10);
    if (c.level > 1.1) { if (!c.holdFeed) this.event('full'); c.holdFeed = true; } else if (c.level < 0.95) c.holdFeed = false;
    if (!want) return; this.due = Math.min(6, (this.due || 0) + want / 3.6 * dt);
    if (this.binSteel && this.rng() < dt * 0.6) { this.binSteel--; this.air.push({ st: 1, x: TW.PAN[0][0] + 70, y: 0, kg: 0, size: 70, mat: MATS.steel, a: 0, w: 0, id: 1 }); }
    while (this.due > 0) {
      const T = this.binKg; if (T < 0.01) { this.due = 0; break; } let q = this.rng() * T, i = 0; while (i < this.cl.length - 1 && (q -= this.cl[i]) > 0) i++;
      const lo = i ? this.edge[i - 1] : 0.6, size = lo + (this.edge[i] - lo) * this.rng(), kg = Math.min(this.cl[i], Math.max(0.3, this.mat.rho * Math.pow(size / 1000, 3) * 0.62 * c.K)); if (kg <= 0) break; this.cl[i] -= kg; this.due -= kg;
      this.air.push({ st: 1, x: TW.PAN[0][0] + 40 + this.rng() * 170, y: 0, vx: 0, vy: 0, kg, size, mat: this.mat, a: this.rng() * 6, w: 0, id: (this.rng() * 1e6) | 0, h: this.rng() });
    }
  }
  carry(p, dt) {
    const g = this.cone.g, r = p.r ?? (p.r = clamp(p.size / this.mmpx * 0.5, 1.2, 70)), line = ([a, b], x) => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    if (p.st === 0) {   // from the jaw into the bin
      p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; const B = TW.BIN; p.x = clamp(p.x, B.tl + 50, B.tr - 50);
      if (p.y > this.binTop() - r * 0.4) { if (this.bin > 1.14 && !p.mat.steel) { p.st = 6; p.vx = (p.x < -780 ? -1 : 1) * (160 + this.rng() * 220); p.vy = -170; this.event('spill'); } else { if (this.rng() < 0.3) this.emit('impact', { x: p.x, y: p.y, v: Math.min(5, p.vy * this.mmpx / 1000), m: p.kg, mat: this.mat.key }); this.toBin(p.kg, p.size, p.mat); p.gone = 1; } }
    } else if (p.st === 1) {   // walking along the feeder pan
      p.x += this.vPan * (0.85 + 0.3 * ((p.id % 17) / 17)) * dt; p.y = line(TW.PAN, p.x) - r * 0.7 - (p.h || 0) * 30 - (this.vPan > 40 ? Math.abs(Math.sin(this.time * 50 + p.id)) * 3 : 0); if (p.x > TW.PAN[1][0]) { p.st = 2; p.vx = 260; p.vy = 0; }
    } else if (p.st === 2) {   // down onto the screen, then along it in small hops; what is smaller than the holes falls through
      p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.vx / Math.max(6, r) * dt * 0.35; const yd = line(TW.DECK, p.x) - r * 0.8;
      if (p.x < TW.DECK[1][0] && p.y > yd) { p.y = yd; p.vy = -(60 + this.rng() * 170); p.vx = 420 + this.rng() * 160;
        if (p.size < TW.MESH && !p.mat.steel && this.rng() < 0.42) { p.st = 3; p.vx = -40; p.vy = 80; this.nU = (this.nU || 0) + p.kg; } }
      if (p.x > TW.DECK[1][0] && p.y > -790) { this.nO = (this.nO || 0) + p.kg; this.intoCone(p); }
    } else if (p.st === 3) {   // under the screen: along the slide to the pipe, and down past the cone
      const P = TW.PIPE; if (!p.slide) { p.vy += g * dt; p.y += p.vy * dt; if (p.y > TW.SLIDE(p.x) - r) p.slide = 1; }
      else if (p.x > P[1] - 8) { p.vx = Math.max(-900, (p.vx || 0) - 2600 * dt); p.x += p.vx * dt; p.y = TW.SLIDE(p.x) - r; if (p.x <= P[1] - 8) { p.vy = 200; } }
      else { p.x = clamp(p.x, P[0] + 6, P[1] - 6); p.vy = Math.min(1500, p.vy + g * 0.5 * dt); p.y += p.vy * dt; const yb = lerp(CG.BELT_Y, CG.HEAD[1], (CG.INC - p.x) / (CG.INC - CG.HEAD[0])); if (p.y > yb - 12) { p.gone = 1; const n = { x: p.x, y: yb, vx: 0, vy: 0, r: clamp(r, 1.1, 13), kg: p.kg / this.cone.K, size: p.size, mat: p.mat, c: p.mat.grav[p.id % 4], st: 2, rot: p.a, flat: 0.15, id: p.id, lay: 10 + this.rng() * 22, by: 1 }; this.cone.parts.push(n); } }
    } else if (p.st === 5) {   // the return belt, up to the bin
      const [a, b] = TW.RET, l = Math.hypot(b[0] - a[0], b[1] - a[1]); p.s = (p.s || 0) + 1150 * dt; const k = p.s / l; p.x = a[0] + (b[0] - a[0]) * k; p.y = a[1] + (b[1] - a[1]) * k - 6; if (k >= 1) { p.st = 0; p.vx = 420; p.vy = -60; this.bal.returned += p.kg; }
    } else if (p.st === 6) { p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > 1100) { this.bal.spill += p.kg; p.gone = 1; } }
  }
  // the pieces that ride off the screen become real stones over the cone. Their weight goes through an account, so nothing is lost when a stone is drawn a little heavier or lighter
  intoCone(p) {
    const c = this.cone; p.gone = 1; if (p.mat.steel) { c.addSteel(p.x, p.y, 200); return; }
    this.debt += p.kg; if (p.size < 17) { const k = Math.min(p.kg, this.debt); if (k > 0) { this.debt -= k; c.take(k / c.K); c.grain(p.x, p.y, p.vx, p.vy, k / c.K, p.size, p.mat, 0.12); } return; }
    if (c.rocks.length > 62 || this.debt < 0.3) return; const b = c.offer(p.size, p.x, p.y, 250, p.vy, p.mat); if (!b) return;
    const geo = b.rock.mass, kg = clamp(this.debt / c.K, geo * 0.4, geo * 1.7), m = Math.min(kg, this.debt / c.K); c.bal.in += m - geo; c.inKg[c.inKg.length - 1][1] = m; b.setMass(m, m * Poly.inertia(b.rock.poly)); b.rock.mass = m; this.debt -= m * c.K;
  }
  // at the head of the product belt: with the return belt on, a last screen sends the coarse stones up again
  sort(p) {
    const c = this.cone; if (p.mat.steel) { c.weigh(p); p.counted = 1; return false; }
    if (this.set.ret && p.size > TW.MESH) { const kg = p.kg * c.K; this.retKg.push([this.time, kg]); this.air.push({ st: 5, s: 0, x: p.x, y: p.y, vx: 0, vy: 0, kg, size: p.size, mat: p.mat, a: p.a ?? p.rot, w: 0, id: p.id ?? 7 }); return true; }
    p.counted = 1; c.weigh(p); this.bal.out += p.kg * c.K; if (!p.poly && p.id % 3) { return true; } return false;
  }
  emit(t, o = {}) { o.t = t; this.fx.push(o); if (this.fx.length > 200) this.fx.splice(0, 60); }
  steel() { this.steelDue = 1; }
  look(v) { this.view = v; }
  trimFx() { for (const s of [this, this.jaw, this.cone]) if (s.fx.length > 60) s.fx.splice(0, s.fx.length - 60); }
  // what is heard: one machine for the sound engine. The jaw gives the slow thump and the feeder, the cone its own faster beat when you
  // stand by it; both motors are heard together. Blows and cracks come from both, fewer from the one you are not looking at
  soundSim() {
    const j = this.jaw, c = this.cone, near = this.view === 'Cone' ? c : j, far = near === j ? c : j, E = this._snd || (this._snd = []); E.length = 0;
    for (const e of this.fx) if (!e._a) E.push(e); for (const e of near.fx) if (!e._a) E.push(e);
    for (const e of far.fx) if (!e._a) { const big = e.t !== 'crush' && e.t !== 'chip' && e.t !== 'impact' && e.t !== 'grind' && e.t !== 'crackle'; if (big || this.view === 'Whole' || this.view === 'Bin' || this.rng2() < 0.3) E.push(e); else e._a = 1; }
    const a = near.m, b = far.m, run = a.state === 'run' || a.state === 'relief' ? a : b, P = near.tier.kw * 1000;
    const m = this._sm || (this._sm = {}); Object.assign(m, { theta: run.theta, w: run.w, w0: run.w0, state: run.state, power: Math.max(a.power / a.Prated, b.power / b.Prated * 0.8) * P, Prated: P, block: a.block, amps: a.amps, beltSlip: Math.max(a.beltSlip, b.beltSlip * 0.5), feedV: j.m.feedV, feedDeck: j.m.feedDeck });
    return { m, tier: near.tier, save: j.save, up: j.up, rocks: j.rocks, fx: E, loader: { busy: false }, weather: this.weather };
  }
  rng2() { return Math.random(); }   // (only for the sound: it must not change the run)
  inside() { let k = this.binKg + this.debt; for (const p of this.air) k += p.kg; let a = 0; const j = this.jaw; for (const b of j.rocks) if (!b.rock.steel) a += b.rock.mass; for (const p of j.parts) a += p.kg; return k + a * this.KJ + this.cone.inside() * this.cone.K; }
  setRet(v) { this.set.ret = v; this.up.truck2 = v ? 1 : 0; }
  start() { this.jaw.start(); return this.cone.start(); }
  stop() { this.jaw.stop(); return this.cone.stop(); }
  step(dt) {
    this.time += dt; this.stepN++; const j = this.jaw;
    if (!this.holdJaw && this.bin > 1) { this.holdJaw = true; this.event('binFull'); } else if (this.holdJaw && this.bin < 0.85) this.holdJaw = false;
    const f0 = j.save.feedMm; if (this.holdJaw) j.save.feedMm = 0; this.jawFeed(); j.step(dt); this.jawOut(); j.save.feedMm = f0;
    if (j.m.state === 'trip' && j.m.timer <= 0) j.clearChamber(); if (j.m.state === 'stop' && this.cone.m.state === 'run' && j.m.w < 0.2 * j.m.w0 && !this.jawOff) j.start();
    this.jawLoad = (this.jawLoad || 0) + (j.m.power / j.m.Prated - (this.jawLoad || 0)) * Math.min(1, dt / 2);   // (a jaw's motor swings with every stroke and block: the gauge shows the last seconds)
    this.feederStep(dt); this.cone.step(dt);
    const A = this.air; let w = 0; for (let i = 0; i < A.length; i++) { const p = A[i]; this.carry(p, dt); if (!p.gone) A[w++] = p; } const n = A.length; for (let i = n; i < A.length; i++) A[w++] = A[i]; A.length = w;
    if (this.stepN % 30 === 0) { const u = this.nU || 0, o = this.nO || 0; if (u + o > 4) { this.over += (o / (u + o) - this.over) * 0.08; this.nU *= 0.8; this.nO *= 0.8; } while (this.retKg.length && this.retKg[0][0] < this.time - 6) this.retKg.shift(); let s = 0; for (const e of this.retKg) s += e[1]; this.tphRet += (s / 6 * 3.6 - this.tphRet) * 0.5; }
  }
}
TowerSim.LV = 0.0085;   // how much a kilo (in the picture) raises the level of the cone
// the green on the gauges, and the limits the messages use
TowerSim.GREEN = { cone: [0.5, 0.98], bin: [0.25, 0.8] };
