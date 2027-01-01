'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   mill.js — MillBase, what the VSI stands on (first half), and Hammers, the hammer mill (second half), cut through across its
   shaft: a module for MachineSim (msim.js), like the impact crusher. No DOM here; its picture is in mill_draw.js.
   ============================================================ */
// what the hammer mill and the VSI have in common: drive, feed belt, product belt, scale, pile, size curve, service jobs
const MILL_SZ = [1, 2, 4, 6, 8, 11, 16, 22, 32, 45, 63, 90, 125, 180, 250];
class MillBase {
  constructor(T, s, o) {
    this.isPlant = true; this.tier = T; this.mmpx = T.mmpx; this.rng = makeRng(o.seed ?? (Date.now() & 0xffffff)); this.owner = s || null;
    this.g = 9810 / this.mmpx; this.beltV = 1250 / this.mmpx; this.feedV = (T.feedV || 1000) / this.mmpx; this.K = T.K;
    this.save = { tier: 1, feeder: 3 }; this.up = { dust: s && s.up ? s.up.dust : false }; this.weather = o.weather || { kind: 'sun', wet: 0, wind: 0.3 }; this.loader = { busy: false };
    this.rocks = []; this.parts = []; this.fly = []; this.fx = []; this.listeners = []; this.time = 0; this.stepN = 0; this.beltRun = 0; this.feedRun = 0;
    this.debt = 0; this.pileT = 0; this.level = 0; this.load = 0; this.good = 0.5; this.tphNow = 0; this.vib = 0; this.shake = 0; this.vis = 0; this.vis0 = 0; this.svc = null; this.slowT = 0; this.ear = 4; this.kick = 0; this.rt = 0; this.jam = null; this.jamN = 0; this.nextJam = 66 + this.rng() * 26; this.freed = null; this.crewT = 0; this.rush = 0; this.sumJ = 0;
    this.bal = { in: 0, out: 0, steelIn: 0, steelOut: 0 }; this.D = { crushes: 0, trips: 0, steel: 0 };
    this.hist = new Float64Array(MILL_SZ.length + 1); this.flatKg = 0; this.shapeKg = 0; this.outBin = new Float64Array(48); this.outDt = new Float64Array(48); this.outI = 0; this.lying = new Float64Array(512); this.evs = o.events !== false;
    this.mats = MillBase.matsOf(s); this.feed = o.feed || null; this.above = T.id === 'vsi' && o.feed ? 'screen' : ''; this.below = '';   // feed: the stone of the stage before { top: mm, tph, empty }; above: the screen that feeds it
  }
  // ---------- what the machine is fitted with. No kit given = everything, and all as it always was ----------
  // breaker: hydraulic breaker instead of the sledge; auto: feed control; vfd: any feed, not just five steps; hydro: the setting while it runs, and a quick emptying; guard: steel is taken off
  setKit(k) { const had = this._kit && !this._kit.auto; this._kit = k && typeof k === 'object' ? { breaker: !!k.breaker, auto: !!k.auto, vfd: !!k.vfd, hydro: !!k.hydro, guard: !!k.guard } : null; if (had && this.has('auto')) this.set.auto = true; this.holdFeed = false; if (!this.auto) this.setFeed(this.set.tph); return this; }
  get kit() { return this._kit || MillBase.FULL; }
  set kit(k) { this.setKit(k); }
  has(k) { return !this._kit || this._kit[k]; }
  get auto() { return this.set.auto && this.has('auto'); }
  // the feeder without speed control has five gears
  geared(v) { const mx = this.tier.tph[1], g = mx / 5; return this.has('vfd') ? v : v <= 0 ? 0 : clamp(Math.round(v / g), 1, 5) * g; }
  setFeed(v) { this.set.tph = this.geared(clamp(v, 0, this.tier.tph[1])); }
  note(t) { this.noted = { t, to: this.rt + 4 }; return t; }
  // AUTO never fills the hopper to the brim; without it the belt only stops when stone lies up to its head, until there is room again
  brim(hi, lo) { if (!this.has('auto')) { hi = 1.12; lo = 0.6; if (this.level > hi && !this.holdFeed) this.note('Too much feed: the belt has stopped itself. Feed less.'); } if (this.level > hi) this.holdFeed = true; else if (this.level < lo) this.holdFeed = false; }
  // steel on its way: with the metal detector it is taken off, without it it hangs in the inlet for some seconds, and a tap takes it away
  trampStep(dt) {
    if (this.real) return;
    const Q = this.tramp; if (Q) { Q.t += dt; if (Q.t > Q.life) { this.tramp = null; this.steelDue = 1; this.pass = 1; } return; } if (!this.steelDue || !this._kit || this.pass || this.jam) return; this.steelDue = 0;
    if (this._kit.guard) { this.emit('magnet', { x: this.tier.lip[0], y: this.tier.lip[1] }); this.event('steelOff', { own: false }); return; }
    this.tramp = { x: this.tier.lip[0], y: this.tier.lip[1], t: 0, life: 7, a: (this.rng() - 0.5) * 0.5, rock: { poly: Rocks.genSteelPoly(this.rng, this.tier.lip[2]) } }; this.emit('impact', { x: this.tramp.x, y: this.tramp.y, v: 6, m: 30, steel: true }); this.event('steelSeen');
  }
  tipNow() { const N = this.noted; if (N && this.rt < N.to) return [N.t, 'warn']; if (this.tramp && this.m.state === 'run') return ['Steel in the inlet! Tap it off before it goes in.', 'bad']; if (this.gapTo != null) return [this.m.w > 0 ? 'The grate is set when the rotor stands still.' : `Setting the grate by hand: ${Math.round(this.set.gap)} mm.`, 'warn']; return this.tip(); }
  // the stone of the player's own quarry
  static matsOf(s) { let d = null; try { d = s && s.up && typeof Career !== 'undefined' ? Career.deposit(s) : null; } catch (e) { d = null; } const l = []; for (const k in d || {}) if (MATS[k] && !MATS[k].steel && !MATS[k].soil && d[k] > 0) l.push([MATS[k], d[k]]); return l.length ? l : [[MATS.gneis, 1]]; }
  pickMat() { const l = this.mats; let t = 0; for (const e of l) t += e[1]; let r = this.rng() * t; for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return l[0][0]; }
  // a number from an old or damaged save
  static num(v, d, a, b) { return typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d; }
  // a busy machine breaks dozens of stones a second: the loud ones are let through first, so the ear and the eye can follow
  emit(t, o = {}) {
    if (t === 'crush' || t === 'chip' || t === 'impact') { const big = (o.mass || o.m || 0) > 6; if (this.ear < (big ? -3 : 0)) { if (!big) return; o._a = 1; } else this.ear -= 1; }
    o.t = t; this.fx.push(o); if (this.fx.length > 200) this.fx.splice(0, 60); }
  trimFx() { if (this.fx.length > 60) this.fx.splice(0, this.fx.length - 60); }
  on(fn) { this.listeners.push(fn); }
  event(t, o) { for (const f of this.listeners) f(t, o || {}); }
  steel() { this.steelDue = 1; }
  slow() { this.slowT = this.slowT > 0 ? 0 : 8; }   // seconds of the player's time, at an eighth of the speed
  // ---------- drive: the same induction motor and V-belts as the jaw (machine.js), with a heavy, fast rotor ----------
  drive0() { const M = this.m = { theta: 0, state: 'run', pendingJ: 0, block: 0, beltSlip: 0, heat: 0, stallT: 0, amps: 0, power: 0, energyJ: 0, runup: 0, feedV: 0, w: 0, w0: 1, timer: 0 }; M.Prated = this.tier.kw * 1000; M.slip = 0.03; this.setSpeed(); M.w = M.w0; }
  setSpeed() { const M = this.m, wR = this.wRated(); M.w0 = this.wWanted(); M.T0 = M.Prated / wR; M.wSync = M.w0 / (1 - M.slip); M.I = 2 * M.Prated * this.tier.store / (wR * wR); }   // store: the rotor holds this many seconds of full power
  start() {
    const M = this.m; if (M.state === 'run' || this.svc || this.lift && this.liftBusy()) return false; if (this.real) { if (this.pitKg > 5) return false; M.state = 'stop'; }
    if (M.state === 'trip') { this.serve('clear'); return true; }   // one button does it: empty the machine, then start
    M.state = 'run'; M.heat *= 0.5; M.stallT = 0; M.runup = 14; this.vibT = 0; this.emit('start'); return true;
  }
  stop() { const M = this.m; if (this.svc) { if (this.svc.kind === 'clear') M.state = 'stop'; this.svc.restart = false; return true; } if (M.state !== 'run') return false; M.state = 'stop'; this.emit('stop'); return true; }
  trip(why) { const M = this.m; if (M.state !== 'run') return; M.state = 'trip'; M.why = why; M.tripT = 0; this.D.trips++; this.emit('trip'); this.event('trip', { why }); }
  serve(kind) { if (this.svc) return false; const M = this.m; this.svc = { kind, t: 0, n: 0, restart: M.state !== 'stop', phase: 0 }; if (M.state === 'run') { M.state = 'stop'; this.emit('stop'); } this.event('service', { kind }); return true; }
  drive(dt) {
    const M = this.m, on = M.state === 'run'; let Tm = 0; if (M.w0 !== this.wWanted()) this.setSpeed();
    if (on) {
      const s = (M.wSync - M.w) / M.wSync; Tm = (s <= 0 ? s / M.slip : s < 0.15 ? Math.min(2.6, s / M.slip) : lerp(2.6, 1.8, clamp((s - 0.15) / 0.85, 0, 1))) * M.T0;
      const cap = 2.2 * M.T0; M.beltSlip = Tm > cap ? clamp((Tm - cap) / M.T0, 0, 1) : 0; Tm = clamp(Tm, -0.4 * M.T0, cap);
    } else M.beltSlip = 0;
    const u = M.w / this.wRated(), fr = (0.05 + 0.09 * u * u + (on ? 0 : 1.1)) * M.T0;   // bearings and wind; a brake when it is switched off
    M.w = Math.max(0, M.w + (Tm - fr - Math.min(1.4, M.block) * M.T0) / M.I * dt);
    if (M.pendingJ > 0) { this.sumJ += M.pendingJ; M.w = Math.sqrt(Math.max(0, M.w * M.w - 2 * M.pendingJ * this.K / M.I)); M.pendingJ = 0; }
    if (!on && M.w < 0.4) M.w = 0;
    M.power = on ? Math.max(0, Tm) * M.w : 0; M.energyJ += M.power * dt;
    const ir = on ? Math.abs(Tm) / M.T0 : 0; M.amps += ((on ? (0.3 + 0.7 * ir) * this.tier.kw * 1.72 : 0) - M.amps) * Math.min(1, dt * 6);
    this.load += (ir - this.load) * Math.min(1, dt * 1.8);
    if (M.runup > 0) M.runup = on && M.w < 0.95 * M.w0 ? M.runup - dt : 0;
    const dH = (ir * ir - 1.12) * dt / 9; M.heat = Math.max(0, M.heat + (M.runup > 0 ? Math.min(0, dH) : dH));
    if (on && M.w < 0.4 * M.w0) M.stallT += dt; else M.stallT = Math.max(0, M.stallT - dt);
    if (this.real) M.heat = 0; if (on && (M.heat > 1 || M.stallT > (M.runup > 0 ? 8 : 1.4))) this.trip(M.heat > 1 ? 'heat' : 'stall');
    M.theta = (M.theta + M.w * dt) % (TAU * 1000); M.block = 0;
    // the picture: at full speed a rotor is a blur, so it is shown turning slowly under its own smear, as in a flashing lamp
    this.vis0 = this.vis; this.visW = 11 * Math.tanh(M.w / 11); this.vis = (this.vis + this.visW * dt) % (TAU * 1000);
    // out of balance: grows with the square of the speed; too much stops the machine
    const un = this.unbalance() * u * u; this.vib += (un - this.vib) * Math.min(1, dt * 2.5); this.shake = this.vib * 7;
    if (on && this.vib > 0.85 && !this.real) { this.vibT = (this.vibT || 0) + dt; if (this.vibT > 2.5) { this.vibT = 0; this.trip('vibration'); } } else this.vibT = 0;
    // with AUTO on, the control panel empties and starts the machine again by itself after a while
    if (M.state === 'trip') { M.tripT = (M.tripT || 0) + dt; if (this.auto && M.tripT > 12 && !this.svc && !this.real) { if (M.why === 'vibration') this.serve(this.tier.wearJob); else this.serve('clear'); this.svc.restart = true; } }
  }
  get ready() { const M = this.m; return M.state === 'run' && M.w > 0.86 * M.w0 && !this.svc; }
  // ---------- feed ----------
  // AUTO holds the level and keeps the motor under its limit; it is careful, a good operator gets more
  feedWanted(dt) {
    const T = this.tier; if (!this.auto) return this.set.tph;
    const lo = T.aimLoad, e = Math.min((lo - this.load) * 1.4, (T.aimLevel - this.level) * 1.2, 0.35); this._base = clamp((this._base ?? T.tph[1] * 0.68) + e * T.tph[1] * 0.07 * dt, T.tph[1] * 0.08, T.tph[1]);
    return this.geared(clamp(this._base + e * T.tph[1] * 0.35, 0, T.tph[1]) * clamp(1 - (this.load - 1.02) * 4, 0, 1));
  }
  take(kg) { this.bal.in += kg; }
  // ---------- stone that is stuck: it stays until the player frees it with a tool that fits (hand.js) ----------
  // jam: { kind, b (its body), x, y, r (how big to touch), hp, hp0, t, set }. Each machine makes its own kinds (makeJam). JAMS on the class says
  // for each kind which tools free it, what to do (how) and why another tool does not work (no)
  jamGap() { return (62 + this.rng() * 46) * (this.has('breaker') && this.has('auto') ? 1.8 : 1); }   // seconds from one to the next: a fully fitted machine has fewer (EST)
  jamStep(dt) {
    if (this.real) return;   // (a machine that is made ready for the players: nothing sticks by the clock)
    const J = this.jam; this.rush = Math.max(0, this.rush - dt); if (this.freed && (this.freed.t += dt) > 1.1) this.freed = null;
    if (!J) { if (this.evs && this.ready && !this.lift && !this.steelDue && !this.broken.some(Boolean) && (this.nextJam -= dt) < 0) { if (this.makeJam()) this.jamN++; else this.nextJam = 2; } return; }
    J.t += dt; J.hit = Math.max(0, (J.hit || 0) - dt * 5); if (J.set && !J.told) { J.told = 1; this.event('jam', { kind: J.kind }); }
    const p = this.pry; if (J.set && p && p.b === J.b) J.pryK = clamp((p.wt || 0) / 0.8, 0, 1); else J.pryK = 0;
  }
  freeJam(own, tool) { const J = this.jam; if (!J) return; this.jam = null; this.freed = { x: J.x, y: J.y, r: J.r, t: 0, own }; this.nextJam = this.jamGap(); this.kick = 1.6; if (own) this.rush = 14; this.jamGone(J, tool); this.event('freed', { kind: J.kind, own, tool }); }
  how(J, k = 'how') { const t = this.constructor.JAMS[J.kind][k]; return this.up.breaker ? t.replace('the sledge', 'the breaker') : t; }
  // a tool that does not fit the stone that is stuck there: it says why
  handNo(tool, b) { const J = this.jam; if (!J || !J.set || J.b !== b || this.constructor.JAMS[J.kind].tools.includes(tool)) return null; const text = this.how(J, 'no'); return { ok: false, why: 'tool', text }; }   // (game.js says it)
  pryStart(x, y) { return !(this.hand.running && this.hand.inside(x, y)) && this.handNo('pry', this.handPick(x, y)) || HandTools.prototype.pryStart.call(this, x, y); }
  liftStart(x, y) { const b = this.handPick(x, y), H = this.hand; return !this.lift && !(H.running && H.inside(x, y) && !(b && H.open(b))) && this.handNo('chain', b) || this.sling(x, y); }
  // the chain goes round the slab under what lies on top of it: that slides off when it comes up
  sling(x, y) { const J = this.jam, R = this.rocks, b = J && J.set && this.handPick(x, y) === J.b ? J.b : null; if (b) this.rocks = [b]; try { return HandTools.prototype.liftStart.call(this, x, y); } finally { this.rocks = R; } }
  // hand.js: the tool has got it loose (the sledge: see strike)
  letGo(b, tool) { const J = this.jam; if (J && J.b === b && tool !== 'sledge') this.freeJam(1, tool); }
  // a blow on the block that is stuck: four full ones split it
  strike(b, x, y, E, kind) {
    const J = this.jam; if (!J || !J.set || J.b !== b) {
      if (J && J.set && J.kind === 'bridge' && b.y < J.y && Math.abs(b.x - J.x) < 200) { J.hp -= E * (kind === 'breaker' ? 0.33 : 1) * 0.65 / 300; J.hit = 1; this.jamBlow(J, x, J.y); if (J.hp <= 0) this.freeJam(1, 'sledge'); }   // the blow goes on through the stones that lie on the slab
      return b.dead ? 'split' : HandTools.prototype.strike.call(this, b, x, y, E, kind);
    } if (this.handNo('sledge', b)) return 'none';
    J.hp -= E * (kind === 'breaker' ? 0.33 : 1) / 300; J.hit = 1; this.kick = Math.max(this.kick, 0.8); this.jamBlow(J, x, y); if (J.hp > 0) return 'hit'; this.freeJam(1, 'sledge'); return 'split';
  }
  // the framework gives us the finger first when no tool is in the hand: only steel hanging in the inlet is taken off like that; a stuck stone tells which tool it needs
  tap(x, y, phase) {
    if (phase !== 'down') return false; const Q = this.tramp, J = this.jam;
    if (Q && Math.hypot(x - Q.x, y - Q.y) < 150) { this.tramp = null; this.freed = { x: Q.x, y: Q.y, r: 60, t: 0, own: 1 }; this.rush = 6; this.emit('magnet', { x: Q.x, y: Q.y }); this.event('steelOff', { own: true }); return true; }
    if (J && J.set && Math.hypot(x - J.x, y - J.y) < J.r + 40) this.note(this.how(J)); return false;
  }
  // what the crew sees to on AUTO when nobody does
  crewStep(dt) { if (this.real) return; const slow = !this.has('auto'); if (!this.auto && !slow || this.svc || this.m.state !== 'run') { this.crewT = 0; return; } const w = this.crewWork(); this.crewT = w ? this.crewT + dt * (w.quick || 1) : 0; if (w && this.crewT > (slow ? 60 : 28)) { this.crewT = 0; w(); } }
  // ---------- grains: small stones without a body. st 0: in the machine; 1: falling to the belt; 2: on the belt; 3: off the head ----------
  grain(x, y, vx, vy, kg, size, mat, flat, st = 0) {
    if (!(kg > 0)) return null; const i = (this.rng() * 4) | 0, p = { x, y, vx, vy, r: clamp(size / this.mmpx * 0.5, 1.2, 26), kg, size, mat, ci: i, c: mat.soil ? mat.soilC[i] : mat.grav[i], soil: !!mat.soil, st, rot: this.rng() * TAU, vr: (this.rng() - 0.5) * 16, flat, id: (this.rng() * 1e6) | 0, t: 0, lay: 0, counted: 0, thin: 0, gone: 0 }; this.parts.push(p); return p;
  }
  outStep(p, dt) {
    const B = this.tier.belt, r = p.r;
    if (p.st === 1) {
      p.vy += this.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; this.chuteWall(p, r);
      const li = Math.floor((p.x + this.beltRun) / 20) & 511, lh = Math.min(44, this.lying[li]); if (this.below && p.y > B.y) { if (!p.counted) { p.counted = 1; this.weigh(p); if (p.id % 5 < 2 && !p.rock) p.gone = 1; } if (p.y > 1520) p.gone = 1; return; } if (p.y > B.y - r * 0.72 - lh) { p.st = 2; p.vx = -this.beltV; p.vy = 0; p.lay = lh < 44 ? lh : this.rng() * 44; p.y = B.y - r * 0.72 - p.lay; for (let j = r > 9 ? -1 : 0; j <= (r > 9 ? 1 : 0); j++) this.lying[li + j & 511] = Math.max(this.lying[li + j & 511], p.lay + r * 1.2); if (p.rock) this.emit('impact', { x: p.x, y: p.y, v: p.vy * this.mmpx / 1000, m: p.kg, belt: true }); }
    } else if (p.st === 2) {
      p.x -= this.beltV * dt;
      if (p.x < B.inc) { const k = (B.inc - p.x) / (B.inc - B.hx); p.y = B.y - r * 0.72 - p.lay - k * (B.y - B.hy); if (k >= 1) p.gone = 1; }
      if (!p.counted && p.x < B.scale) { p.counted = 1; this.weigh(p); }
    } else p.gone = 1;
  }
  chuteWall(p, r) { const l = this.chuteX(p.y) - r; if (Math.abs(p.x) > l) { p.x = Math.sign(p.x) * l; p.vx = -Math.sign(p.x) * Math.max(40, Math.abs(p.vx) * 0.35 + p.vy * 0.4); } }
  weigh(p) {
    if (p.mat.steel) { this.bal.steelOut++; return; }
    this.bal.out += p.kg; this.pileT += p.kg * this.K / 1000; this.outBin[this.outI] += p.kg;
    let i = 0; while (i < MILL_SZ.length && p.size > MILL_SZ[i]) i++; this.hist[i] += p.kg; this.flatKg += p.kg * p.flat; this.shapeKg += p.kg;
  }
  // ---------- meters ----------
  baseMeters(dt) {   // called 20 times a second
    this.outDt[this.outI] = dt; let s = 0, tt = 0; for (let i = 0; i < 48; i++) { s += this.outBin[i]; tt += this.outDt[i]; } this.outI = (this.outI + 1) % 48; this.outBin[this.outI] = 0; this.outDt[this.outI] = 0;   // the last ~3 s
    const t = s / Math.max(0.5, tt) * 3.6 * this.K; this.tphNow += (t - this.tphNow) * Math.min(1, dt * 0.8); if (this.tphNow < 0.05) this.tphNow = 0;
    const k = Math.exp(-dt / 14); for (let i = 0; i < this.hist.length; i++) this.hist[i] *= k; this.flatKg *= k; this.shapeKg *= k;
    const M = this.m, q = M.state === 'run' && !this.svc ? this.value() : 0; this.good += (clamp(q, 0, 1) - this.good) * Math.min(1, dt * 0.7);
  }
  get tphOut() { return this.tphNow; }
  get cubic() { return this.shapeKg > 0.2 ? 1 - this.flatKg / this.shapeKg : null; }
  passing(x) { const S = MILL_SZ; let t = 0, a = 0; for (let i = 0; i < this.hist.length; i++) t += this.hist[i]; if (t < 0.2) return null; for (let i = 0; i < S.length; i++) { const lo = i ? S[i - 1] : 0; if (x >= S[i]) a += this.hist[i]; else { a += this.hist[i] * clamp((x - lo) / (S[i] - lo), 0, 1); break; } } return a / t; }
  sizeAt(q) { if (this.passing(1) == null) return null; let lo = 0, hi = 300; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (this.passing(m) < q) lo = m; else hi = m; } return hi; }
  // stone in the machine and on the belts that has not been weighed yet
  inside() { let k = 0; for (const b of this.rocks) if (!b.rock.steel) k += b.rock.mass; for (const p of this.parts) if (!p.counted && !p.gone) k += p.kg; for (const p of this.fly) if (!p.counted && !p.mat.steel) k += p.kg; return k; }
  // what the sound engine gets: the beat of the rotor is far too fast for its thump, so it hears the shaft turning slower
  soundSim() {
    const M = this.m, m = this._sm || (this._sm = {}); m.theta = this.vis * 0.7; m.w = M.w; m.w0 = this.wRated(); m.state = M.state; m.power = M.power; m.Prated = M.Prated; m.block = this.load > 1.15 ? 0.7 : 0; m.amps = M.amps; m.beltSlip = M.beltSlip; m.feedV = 0; m.feedDeck = null;
    const S = this._ss || (this._ss = { m, tier: this.tier, save: this.save, up: this.up, rocks: [], loader: this.loader }); S.fx = this.fx; S.weather = this.weather; S.pileHits = 0; return S;
  }
  dispose() { if (this.freeArt) this.freeArt(); this.rocks.length = this.parts.length = this.fly.length = this.fx.length = this.listeners.length = 0; if (this.world) { this.world.bodies.length = 0; this.world.proxies.length = 0; } }
  // ---------- the plant: what is wrong, something wrong at once, and all well again ----------
  // problem: null, or { kind, text, x, y }: kind is a key of RATE and SAY; x, y where in the picture
  get problem() { const J = this.jam; if (this.m.state === 'trip') return this.prob('trip', this.tier.at[0], this.tier.at[1]); if (J && J.set) return this.prob(J.kind, J.x, J.y); if (this.tramp) return this.prob('steel', this.tramp.x, this.tramp.y); return this.faults(); }
  prob(kind, x, y) { const S = this.constructor.SAY; return { kind, text: S[kind] || S.trip, x, y }; }
  cause(kind) {
    this.fresh = false;
    if (this.svc) { this.svc = null; this.lid = 0; } if (kind === 'trip') { this.m.state = 'run'; this.trip('stall'); this.m.w *= 0.25; return true; } if (this.m.state !== 'run') { this.m.state = 'run'; this.m.w = this.m.w0; }
    if (kind === 'steel') { this.steelDue = 1; return true; } if (this.jam || !this.causeOwn(kind)) return false; return true;
  }
  // full and running, as if it had been looked after: a new sim that is already so is left alone
  settle() {
    if (this.fresh && this.rt < 1) return this; const M = this.m; this.svc = null; this.lid = 0; this.pry = this.lift = null; if (this.jam) { this.jam.hp = 0; this.freeJam(0); } this.freed = null; this.rush = 0; this.mendAll(); M.heat = 0; M.stallT = 0; M.block = 0; M.runup = 0; M.state = 'run'; M.w = M.w0; this.vib = 0; this.holdFeed = false; this.fx.length = 0; return this.warm(2.5);
  }
  // the machine has been running since the shift began: it is full of stone when the player comes to it
  warm(sec) { if (this.m.state === 'run') { const e = this.evs, w = this.wear.slice(), l = this.pileT; this.evs = false; for (let i = 0; i < sec * 120; i++) { this.step(1 / 120); this.fx.length = 0; } this.evs = e; this.wear = w; this.pileT = l; this.good = Math.max(0.8, this.good); this.rt = 0; this.kick = 0; this.fresh = true; } return this; }
  step(dt) {
    this.rt += dt; this.ear = Math.min(5, this.ear + dt * 17); if (this.slowT > 0) { this.slowT -= dt; dt *= 0.125; }
    this.kick = Math.max(0, this.kick - dt * 5); this.jamStep(dt); this.trampStep(dt); this.crewStep(dt);
    this.time += dt; this.stepN++; this.beltRun += this.beltV * dt; { const j = Math.floor((this.tier.belt.x0 + 60 + this.beltRun) / 20); this.lying[j & 511] = this.lying[j + 1 & 511] = 0; } this.tick(dt); this.mt = (this.mt || 0) + dt; if (this.mt >= 0.05) { this.meters(this.mt); this.mt = 0; }
  }
  // ---------- shared parts of the operator's panel ----------
  static feedRow(s, step) { const mx = s.tier.tph[1], five = !s.has('vfd'); return { id: 'feed', lab: 'Feed', min: 0, max: mx, step: five ? mx / 5 : step, get: () => s.auto ? clamp(s.feedNow || 0, 0, mx) : s.set.tph, set: (v) => { if (s.has('auto')) s.set.auto = false; s.setFeed(v); }, show: (v) => `${Math.round(v)}<small> t/h</small>`, auto: { locked: !s.has('auto'), get: () => s.auto, tog: () => { if (!s.has('auto')) return ['No feed control on this machine. Buy it in the Shop.', 'warn']; s.set.auto = !s.set.auto; if (!s.set.auto) s.setFeed(Math.round((s.feedNow || 0) / step) * step); return s.set.auto ? 'Auto: the feed follows the motor and the level.' : 'Manual: you set the feed. Watch the motor.'; } } }; }
  static startBtn(s) { return { t: () => s.svc ? 'Wait' : s.m.state === 'run' ? 'Stop' : 'Start', small: () => s.svc ? 'working' : s.m.state === 'trip' ? 'empties first' : 'machine', cls: () => s.svc ? '' : s.m.state === 'run' ? 'red' : 'green', on: () => { if (s.svc) return ['Wait until the work on the machine is done.', 'warn']; if (s.m.state === 'run') s.stop(); else s.start(); return ''; } }; }
  static slowBtn(s) { return { t: 'Slow', small: 'motion', cls: () => s.slowT > 0 ? 'green' : '', on: () => { s.slow(); return s.slowT > 0 ? 'Slow motion for a few seconds.' : ''; } }; }
}
// ============================================================ the hammer mill (docs/FINE.md)
// Swinging hammers on a fast rotor knock the stone against the breaker plate and drag it over a grate: only what is small enough falls between
// the bars, the rest goes round again. So it is the grate that decides the size, and the grate that fills first: more stone than gets through the
// bars, and the bed over them grows, takes the speed from the rotor and packs it in. Nothing in here holds a stone, moves one or stops the
// machine by a clock. The hammers go ~25 degrees a physics step and are not bodies: each step the sector they sweep is tested (as in impactor.js).
// Estimates (EST): share of the energy that breaks stone, wear per tonne, how many slices like this one the machine is wide
const Hammers = (() => {
  const T = { id: 'mill', name: 'HM-1200', title: 'Hammer mill', size: 6, mmpx: 2, slices: 3, kw: 250, weight: 14.5, year: 2024, rust: 0.08, paint: [[62, 124, 104], [40, 84, 72]],
    feeder: 3000, feedMm: [40, 130, 80], loadA: 0.48e6, maxCurrent: 1.72, tipRated: 40, cap: 130, goodTph: 120, rpm: 640, work: 6 };
  const C = { x: 330, y: 640 }, R = 300, R0 = 193, RP = 174, NB = 4, STEP = TAU / NB, GR = 313, GT = 34, BAR = 13, GA = 0.02, GB = 3.1, WEARPX = 30, HAMLIFE = 2000, GRATELIFE = 2500, MH = 60;   // GR: the inside of the grate; BAR: how wide a bar is; the lives in tonnes of granite: one side of a set of hammers, and the grate; MH: a row of hammers, kg
  // the inside of the housing: hopper, breaker plate, down past the grate and the funnel to the belt, up the left side
  const HOUSE = [[664, -120], [664, 112], [648, 112], [404, 292], [418, 304], [592, 316], [694, 393], [650, 640], [690, 690], [690, 960], [566, 1075], [566, 1200], [10, 1200], [10, 1090], [96, 1075], [-30, 960], [-30, 690], [8, 660], [2, 595], [28, 493], [116, 393], [116, 292], [24, 150], [16, -120]], OUT_Y = 1072;
  const v2 = (p) => p.map(([x, y]) => ({ x, y }));
  function layout(G) { G.FEED.x0 = 648; G.FEED.y0 = 112; G.BELT_X0 = 110; G.BELT_X1 = 566; }
  function inside(sim, x, y) { let c = false; for (let i = 0, j = HOUSE.length - 1; i < HOUSE.length; j = i++) { const [xi, yi] = HOUSE[i], [xj, yj] = HOUSE[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c || (x > 10 && x < 700 && y <= -110 && y > -1400); }
  const gapNow = (sim) => sim.set.gap + 16 * clamp(sim.m.grw, 0, 1.1);   // mm: the bars wear, and what is between them grows
  function build(sim, o0 = {}) {
    const M = sim.m, W = sim.world, num = (a, hi) => Array.isArray(a) && a.length === NB ? a.map(v => clamp(+v || 0, 0, hi)) : [0, 0, 0, 0];
    M.R = R; M.wear = num(o0.bars, 1.1); M.crk = num(o0.crk, 1); M.broken = num(o0.broken, 1).map(Math.round); M.side = o0.side ? 1 : 0; M.grw = clamp(+o0.grw || 0, 0, 1.1);   // side: the hammers have been turned once; crk: cracked by steel; grw: wear of the grate
    M.vib = 0; M.cnt = { bar: 0, wall: 0, thru: 0 }; M.wR = T.tipRated * 1000 / (R * T.mmpx); M.T0 = T.kw * 1000 / M.wR; M.I = 1000; M.th = 0; M.ham = M.wear.map(() => ({ a: 0, v: 0 })); M.vis = 0; M.bed = 0;
    // (what the hoist lifts out goes up in front of the housing, whose cover is open then: cat 8, see msim.js, free)
    const hub = new Phys.Body(Phys.KINEMATIC, C.x, C.y, 0); hub.tag = 'rotor'; hub.cat = 8; hub.addShape(Array.from({ length: 28 }, (_, i) => ({ x: R0 * Math.cos(i / 28 * TAU), y: R0 * Math.sin(i / 28 * TAU) })), { friction: 0.25, restitution: 0.1, tag: 'rotor' }); W.add(hub); M.hub = hub;
    const hs = new Phys.Body(Phys.STATIC), o = { friction: 0.3, restitution: 0.2, tag: 'liner' }; hs.tag = 'house'; hs.mask = 0xFFFD; hs.cat = 8;   // (mask: what lies on the belt goes out under its edge)
    for (const p of [[[650, 111], [404, 292], [430, 300], [650, 240]], [[404, 292], [418, 304], [592, 316], [600, 250], [470, 250]], [[592, 316], [694, 393], [770, 330], [600, 240]], [[694, 393], [650, 640], [730, 660], [780, 390]], [[650, 636], [690, 690], [770, 690], [730, 630]], [[690, 690], [690, 960], [770, 980], [770, 690]], [[690, 960], [566, 1075], [640, 1110], [770, 980]], [[566, 1075], [566, 1200], [640, 1200], [640, 1075]],
      [[96, 1075], [-30, 960], [-110, 980], [-20, 1110]], [[-30, 960], [-30, 690], [-110, 690], [-110, 960]], [[-30, 690], [8, 660], [-60, 620], [-110, 690]], [[8, 662], [2, 595], [-78, 595], [-70, 680]], [[2, 595], [28, 493], [-50, 460], [-78, 600]], [[28, 493], [116, 393], [40, 340], [-50, 470]], [[116, 393], [116, 292], [36, 292], [36, 400]], [[116, 292], [24, 150], [-50, 170], [40, 330]], [[24, 150], [16, -120], [-60, -120], [-60, 170]]]) hs.addShape(v2(p), o);
    W.add(hs); M.house = hs;
    { const g = new Phys.Body(Phys.STATIC); g.tag = 'wall'; g.cat = 8; g.addShape(v2([[-60, -1400], [16, -1400], [16, -118], [-60, -118]]), { friction: 0.1, restitution: 0.1, tag: 'wall' }); W.add(g); }   // (nothing that is tipped flies over the hopper)
    // the grate: a cage of bars. A stone that is small enough for a slot, and stands over one, no longer meets it (thru); the grains see to themselves (grain)
    const g = new Phys.Body(Phys.STATIC); g.tag = 'grate'; g.cat = 4; g.sift = true; for (let i = 0; i < 16; i++) { const a = lerp(GA, GB, i / 16), b = lerp(GA, GB, (i + 1) / 16), p = (r, q) => [C.x + Math.cos(q) * r, C.y + Math.sin(q) * r]; g.addShape(v2([p(GR, a), p(GR + 70, a), p(GR + 70, b), p(GR, b)]), { friction: 0.4, restitution: 0.12, tag: 'grate' }); } W.add(g);
  }
  // the slots: how many there are room for, and how far a place on the grate is from the middle of its slot, px
  const slots = (sim) => { const g = gapNow(sim) / T.mmpx; return { g, n: Math.max(6, Math.round((GB - GA) * GR / (g + BAR))) }; };
  function offSlot(sim, a) { const s = sim.m.slot || (sim.m.slot = slots(sim)), u = (a - GA) / (GB - GA) * s.n; return Math.abs(u - Math.floor(u) - 0.5) * (GB - GA) * GR / s.n; }
  const hamR = (w) => R - clamp(w, 0, 1.1) * WEARPX;
  // ---------- before the physics step ----------
  function drive(sim, dt) {
    const M = sim.m, set = sim.set.tip * 1000 / (R * T.mmpx); if (sim.stepN % 24 === 0) M.slot = slots(sim);
    // the bed of stone over the grate rubs on the hammers and the bars: nothing while it is thin, more than the motor has when it runs, and less than it has when it starts: the hammers fold back then (EST)
    if (M.w > 0.2) M.pendingJ += M.T0 * M.w * dt * Math.min(1.15, 6 * clamp((M.bed - 0.24) / 0.5, 0, 1.2));
    vfdDrive(M, M.T0, M.I, set, dt, M.T0 * (0.03 + 0.06 * (M.w / M.wR) ** 2), M.starting ? 2 : 1.12);
    M.amps = M.state === 'run' ? (0.28 + 0.72 * M.ir) * T.kw * T.maxCurrent : 0;
    if (M.state !== 'run') { M.w *= Math.exp(-dt * 0.9); if (M.w < 0.3) M.w = 0; }   // the brake
    M.tipV = M.w * R * T.mmpx / 1000; M.feedOk = M.w > (sim.pile && !M.starting ? 0.05 : 0.8) * set;   // (nothing stops the feeder for him once the rotor is up to speed)
    // it stops for one thing only: that it is packed tight and the rotor all but stands (as the impact crusher; Ørjan 31.12)
    M.heat = 0; const tight = M.state === 'run' && M.w < 0.16 * set && (!M.starting || M.runT > 8); M.runT = M.state === 'run' ? (M.runT || 0) + dt : 0; M.packT = tight ? (M.packT || 0) + dt : 0; if (M.packT > 2) { M.packT = 0; sim.trip('stall'); }
    const mean = M.wear.reduce((a, b) => a + b, 0) / NB; let un = 0; M.wear.forEach((w, i) => { un += Math.abs(w - mean) * 0.6 + M.broken[i] * 1.2; });
    M.vib += (un * (M.w / M.wR) ** 2 - M.vib) * Math.min(1, dt * 3); if (M.vib > 0.8) { M.vibT = (M.vibT || 0) + dt; if (M.vibT > 1.6) { M.vibT = 0; sim.trip('vibration'); } } else M.vibT = 0;
    // the picture: at speed the hammers are a blur, so they are shown turning slowly under their own smear. The pendulums: thrown out by the turning, hanging down when it stands, knocked back by blows
    M.visW = 9 * Math.tanh(M.w / 9); M.vis = (M.vis + M.visW * dt) % (TAU * 1000); M.hub.w = Math.min(5, M.w);
    const u = M.visW, k = u * u * 1.5; for (let i = 0; i < NB; i++) { const h = M.ham[i], th = M.vis + i * STEP + h.a; h.v += (-k * Math.sin(h.a) + 62 * Math.cos(th) - h.v * (1.6 + u * 0.5)) * dt; h.a += h.v * dt; if (Math.abs(h.a) > 2.2) { h.a = Math.sign(h.a) * 2.2; h.v *= -0.3; } }
    if (M.w > 0.25) sweep(sim, dt);
  }
  // the first point of a stone that a hammer would meet: rel = how far it still has to turn, r = distance from the shaft
  const _q = { rel: 0, r: 0, x: 0, y: 0, rmin: 0, rmax: 0 };
  function firstTouch(M, b) {
    const v = b.shapes[0].wv, n = v.length; let best = Infinity, rmin = Infinity, rmax = 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = v[i], c = v[(i + 1) % n], x = (k ? (a.x + c.x) / 2 : a.x) - C.x, y = (k ? (a.y + c.y) / 2 : a.y) - C.y, r = Math.hypot(x, y); if (r < rmin) rmin = r; if (r > rmax) rmax = r; if (r > M.R) continue; let rel = (Math.atan2(y, x) - M.th) % STEP; if (rel < 0) rel += STEP; if (rel < best) { best = rel; _q.x = x + C.x; _q.y = y + C.y; _q.r = r; } }
    _q.rel = best; _q.rmin = rmin; _q.rmax = rmax; return best < Infinity;
  }
  function sweep(sim, dt) {
    const M = sim.m, dth = M.w * dt, period = STEP / M.w; let left = 16; M.R = Math.max(R0 + 20, ...M.wear.map((w, i) => M.broken[i] ? 0 : hamR(w)));
    for (const b of sim.rocks.slice()) {
      const r = b.rock; if (b.dead || r.thru || r.passed || r.up || r.slung || b.y < 300) continue; const dx = b.x - C.x, dy = b.y - C.y, rr = r.rad + M.R; if (dx * dx + dy * dy > rr * rr) continue;
      if (sim.time < (r.freeT || 0) || !firstTouch(M, b) || _q.rel > dth) continue;
      let i = Math.round((Math.atan2(_q.y - C.y, _q.x - C.x) - M.th - _q.rel) / STEP) % NB; if (i < 0) i += NB; if (M.broken[i] || _q.r > hamR(M.wear[i]) + 1) continue;
      strike(sim, b, i, _q, period); if (--left <= 0) break;
    }
    M.th = (M.th + dth) % (TAU * 1000);
  }
  const VMAX = 4200;
  function strike(sim, b, i, q, period) {
    const M = sim.m, r = b.rock, dx = q.x - C.x, dy = q.y - C.y, l = Math.hypot(dx, dy) || 1, nx = dx / l, ny = dy / l, tx = -ny, ty = nx, mm = T.mmpx, x = q.x, y = q.y, vb = M.w * l * mm / 1000, vs = (b.vx * tx + b.vy * ty) * mm / 1000 * (r.vk || 1), dv = vb - vs;
    r.freeT = sim.time + Math.min(0.5, period * 0.55); if (dv < 0.15) return;
    const m = r.mass, pen = clamp((hamR(M.wear[i]) - q.rmin) / 26, 0.12, 1), share = MH / (MH + m), eff = (0.35 + 0.65 * pen) * share;   // (the hammer hangs loose: a heavy stone swings it back and gets less of the blow)
    M.pendingJ += 0.8 * T.work * m * vb * dv * eff * T.slices; M.cnt.bar++; M.ham[i].v -= clamp(dv * m / (MH + m) * 2 * pen, 0, 20);
    const t = m * sim.TLm / 1000, k = (dv / 40) ** 2 * eff, g = dv * m;
    if (g > 25) { sim.emit('impact', { x, y, v: Math.min(14, dv * 0.4), m: Math.min(m, 60), steel: true, mat: r.mat.key }); if (m > 6) sim.shake = Math.max(sim.shake || 0, Math.min(2, g / 260)); }
    if (r.steel) { steelHit(sim, b, i, x, y, dv, nx, ny, tx, ty, vb); return; }
    M.wear[i] = Math.min(1.1, M.wear[i] + t * (r.mat.ai + 0.012) / (HAMLIFE / NB * 0.56) * k * 0.55); if (r.mat.soil) { sim.crumble(b, x, y, 1, 200); return; }
    // over the grate and along the breaker plate it cannot get away: it is sheared
    const a = Math.atan2(b.y - C.y, b.x - C.x), need = a > -0.7 && a < GB && q.rmax > GR - 8 ? 0.4 : 1, out = 0.14 + 0.3 * sim.rng();
    { const v = vb * (0.55 + 0.45 * pen) * share * 1000 / mm, e = Math.min(v, VMAX); b.vx = (tx + nx * out) * e; b.vy = (ty + ny * out) * e; b.rock.vk = e > 0 ? v / e : 1; b.w = clamp((sim.rng() - 0.4) * dv, -24, 24); }
    hurt(sim, b, 0.5 * m * dv * dv * 0.62 * eff, x, y, need);
  }
  // blow energy adds up in a stone until it is enough to halve it (Bond); a hard blow gives more and smaller pieces
  function hurt(sim, b, E, x, y, need) {
    const r = b.rock; r.dmgJ = (r.dmgJ || 0) + E; const N = 0.6 * need * clamp(r.De / 130, 0.4, 1) * Rocks.bondJ(r.mat, r.mass, r.De, r.De * 0.5);
    if (r.dmgJ < N) { if (r.dmgJ > N * 0.45 && r.stage === 0 && r.De > 70) { r.stage = 1; sim.crackRock(b, Math.atan2(b.y - y, b.x - x)); } return false; }
    const K = clamp(Math.round(1.6 + Math.sqrt(r.dmgJ / N) * 1.25 * clamp(r.De / 110, 0.6, 1.5)), 2, 7), vk = r.vk, fT = r.freeT, kids = sim.shatter(b, K, x, y, { fines: clamp(0.05 + 0.02 * Math.min(4, r.dmgJ / N), 0.01, 0.13), chips: 0.34, kick: 220, spin: 12, lift: 0 });
    if (kids) for (const k of kids) { k.rock.vk = vk; k.rock.freeT = fT; k.w = clamp(k.w, -22, 22); } return true;
  }
  // steel does not break and does not go through the grate: it goes round and hammers on everything until he stops and lifts it out. Each blow cracks the hammer that gives it a little more
  function steelHit(sim, b, i, x, y, dv, nx, ny, tx, ty, vb) {
    const M = sim.m; const e = Math.min(vb * 0.7 * 1000 / T.mmpx, 3000); b.vx = (tx + nx * 0.3 * sim.rng()) * e; b.vy = (ty + ny * 0.3 * sim.rng()) * e; b.w = (sim.rng() - 0.5) * 26; if (dv < 6) return;
    sim.emit('sparks', { x, y }); sim.emit('sparks', { x, y }); M.wear[i] = Math.min(1.1, M.wear[i] + 0.001); M.crk[i] += 0.15 * (dv / 40) ** 2 * clamp(b.rock.mass / 8, 0.4, 1.6); M.steelT = sim.time;
    if (M.crk[i] >= 1 && !M.broken[i]) { M.broken[i] = 1; sim.emit('toggle', { x, y }); sim.tell('barBroken', { i }); } else if (!b.rock.told) { b.rock.told = 1; sim.tell('steelHit'); }
  }
  // a stone that is thrown against the plates: here the speed it really had counts (vk), not the one in the picture
  function impact(sim, e, b, other) {
    const r = b.rock; if (!r || b.dead || r.passed) return; const tag = other.tag; if (tag !== 'liner' && tag !== 'grate') { if (r.vk > 1 && other.body.rock) r.vk = 1 + (r.vk - 1) * 0.5; return; }
    const v = e.speed * T.mmpx / 1000 * (r.vk || 1); r.vk = 1 + ((r.vk || 1) - 1) * 0.35; if (v < 4) return; sim.m.cnt.wall++; if (r.steel) { sim.emit('sparks', { x: e.x, y: e.y }); return; } if (!r.mat.soil) hurt(sim, b, 0.5 * r.mass * v * v * 0.55, e.x, e.y, 1);
  }
  // ---------- after the physics step ----------
  function after(sim, dt) {
    const M = sim.m; let bed = 0; const g = (M.slot || (M.slot = slots(sim))).g;
    for (const b of sim.rocks) {
      const r = b.rock; if (r.passed || r.up || r.slung || b.x > 740 || b.y < 280) continue; const dx = b.x - C.x, dy = b.y - C.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (r.thru) { if (d < GR - 4) { r.thru = 0; b.mask = 0xFFFF; } continue; }
      // the rubber curtain and the chains in the inlet take the speed of what is thrown back up
      if (b.x > 110 && b.x < 410 && b.y < 392 && b.vy < -80) { b.vy *= 0.4; r.vk = 1; M.chain = Math.min(1, (M.chain || 0) + 0.25); }
      if (dy > -40) bed += r.A;
      // through the grate: small enough, against the bars, and over the middle of a slot
      if (!r.steel && a > GA && a < GB && r.minW / T.mmpx < g * 0.97 && d + r.minW / T.mmpx * 0.5 > GR - 5) { const w = r.minW / T.mmpx; if (offSlot(sim, a) < Math.max(0.8, (g - w) * 0.5)) { r.thru = 1; b.mask = 0xFFFF & ~4; M.cnt.thru++; const n = Math.max(b.vx * dx / d + b.vy * dy / d, 60); b.vx = dx / d * n; b.vy = Math.abs(dy / d * n) + 40; } }
    }
    if (sim.stepN % 2) { M.grA = (M.grN || 0) * 1150; M.grN = 0; }   // (px² a kilo of grains takes up in the picture; they are counted every second step)
    M.bedA = bed; M.chain = (M.chain || 0) * Math.exp(-dt * 3);
    M.bed += (clamp((bed + (M.grA || 0)) / BEDA, 0, 1.6) - M.bed) * Math.min(1, dt * 5);
  }
  const BEDA = 0.5 * Math.PI * (GR * GR - R0 * R0) * 0.25;   // px²: a third of the room between the rotor and the grate: with that much on the bars the hammers no longer get through (EST)
  // the grains: the hammers drag them round, knock them smaller, and they fall where a slot is under them
  function grain(sim, p, dt) {
    const dx = p.x - C.x, dy = p.y - C.y, M = sim.m, r = Math.hypot(dx, dy) || 1; if (p.thru || p.y > OUT_Y || r > GR + 90 || p.y < 330) return;
    const nx = dx / r, ny = dy / r, a = Math.atan2(dy, dx); if (r < R0) { p.x = C.x + nx * R0; p.y = C.y + ny * R0; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; } return; }
    if (dy > -40) M.grN = (M.grN || 0) + p.kg;
    if (r > GR - p.r - 1 && a > GA && a < GB) {
      const g = M.slot ? M.slot.g : 15, w = p.size / T.mmpx; if (w < g * 0.97 && offSlot(sim, a) < Math.max(0.7, (g - w) * 0.5) * (1 - 0.35 * (sim.weather && sim.weather.wet || 0))) {   // (wet fines stick to the bars)
        p.thru = 1; const v = 120 + 160 * sim.rng(); p.x = C.x + nx * (GR + GT); p.y = C.y + ny * (GR + GT); p.vx = nx * v; p.vy = Math.abs(ny * v) + 60; M.grw = Math.min(1.1, M.grw + (p.kg + 0) * sim.TLm / 1000 * (p.mat.ai + 0.012) / (GRATELIFE * 0.56)); return; }
      p.x = C.x + nx * (GR - p.r - 1); p.y = C.y + ny * (GR - p.r - 1); const vn = p.vx * nx + p.vy * ny; if (vn > 0) { p.vx -= vn * nx * 1.25; p.vy -= vn * ny * 1.25; } p.vx *= 0.95; p.vy *= 0.95;
      if (w < g * 0.97) { const s = M.slot, u = (a - GA) / (GB - GA) * s.n, k = (u - Math.floor(u) < 0.5 ? 1 : -1) * sim.g * 0.5 * dt; p.vx -= ny * k; p.vy += nx * k; }   // (the bars are rounded: what lies on one slides off towards the slot)
    }
    const far = r - Math.max(p.r, p.size / T.mmpx * 0.5) - M.R; if (M.w < 0.4 || far > 60 || sim.rng() > dt * M.w / STEP / (1 + Math.max(0, far) / 8)) return;   // (out of reach of the tips it is the stones over it that rub it: the more the hammers are worn, the slower)
    const v = Math.min(2300, M.tipV * 1000 / T.mmpx) * (0.55 + 0.45 * sim.rng()), o = 0.1 + 0.35 * sim.rng(); p.vx = (-ny + nx * o) * v; p.vy = (nx + ny * o) * v; M.pendingJ += 0.35 * p.kg * M.tipV * M.tipV * T.slices;
    if (!p.mat.steel && !p.soil && p.size > 2) { const e = 0.5 * M.tipV * M.tipV, n = Rocks.bondJ(p.mat, 1, p.size, p.size * 0.5); if (sim.rng() < e / n * 0.55) { p.size *= 0.42 + 0.34 * sim.rng(); p.r = Math.max(0.9, p.r * 0.78); } }
  }
  function quality(sim) { if (sim.winKg < 20) return 0.7; return clamp((sim.under(32) - 0.4) / 0.4, 0, 1); }
  // hammers have two edges: worn on one, they are turned on their pins once. A broken one cannot be
  function newHammers(sim) { const M = sim.m; M.wear = [0, 0, 0, 0]; M.broken = [0, 0, 0, 0]; M.crk = [0, 0, 0, 0]; M.vib = 0; M.side = 0; }
  const canTurn = (sim) => !sim.m.side && !sim.m.broken.some(b => b);
  function turn(sim) { const M = sim.m; M.wear = [0, 0, 0, 0]; M.side = 1; M.vib = 0; }
  const hamJob = (sim) => canTurn(sim) ? sim.change(() => turn(sim), 'The hammers are turned: a fresh edge.') : sim.change(() => newHammers(sim), 'A new set of hammers.');
  const grateJob = (sim) => sim.change(() => { sim.m.grw = 0; }, 'A new grate.');
  const worn = (sim) => sim.m.broken.some(b => b) ? 1 : Math.max(...sim.m.wear);
  const sound = (sim) => { const M = sim.m, u = clamp(M.w / M.wR, 0, 1.4), l = clamp(M.power / (T.kw * 1000), 0, 1.6); return { g: 0.08 * u * u + 0.035 * u * l, f: 240 + 720 * u, l: Math.max(1, NB * M.w / TAU), o: Math.max(20, 2 * NB * M.w / TAU), og: 0.04 * u }; };
  const steelIn = (sim) => sim.rocks.some(b => b.rock.steel && !b.rock.up && !b.rock.slung && !b.rock.passed && b.x < 640 && b.y > 200);
  return { T, C, R, R0, RP, GR, GT, BAR, GA, GB, STEP, WEARPX, HOUSE, OUT_Y, home: { x: 250, y: 200 }, layout, inside, build, drive, after, impact, grain, sound, slots, gapNow, newHammers, turn, canTurn, hamJob, grateJob, steelIn, quality, worn, hamR,
    defaults: { feed: 200, tip: 40, gap: 30 }, sliders: [['feed', 0, 420], ['tip', 25, 50], ['gap', 15, 60]], out: [2, 32], mouth: { x0: 24, x1: 648, y: 160 }, deep: [120, 1000], cover: true, bareFeed: 170, feedMin: 60, lipY: 0, dropY: 90, noOver: true, noBreaker: true, noHydro: true, deckK: 0.8, loadN: 105,
    full: [{ n: 8, x0: 60, x1: 560, y0: 300, y1: 420, mm: [40, 100], vy: 100, ok: (x, y, r) => inside(null, x, y) && Math.hypot(x - C.x, y - C.y) > R + r + 4 }], wearOut: (sim) => { sim.m.wear = [1, 1, 1, 1]; }, sticky: () => null, auto: () => 0,
    keep: (sim) => { const M = sim.m; return { size: 6, wear: +clamp(Math.max(worn(sim), M.grw), 0, 1).toFixed(4), bars: M.wear.map(w => +w.toFixed(4)), broken: M.broken.slice(), crk: M.crk.map(w => +w.toFixed(3)), side: M.side, grw: +M.grw.toFixed(4) }; }, level: (sim) => sim.m.bed || 0 };
})();
MillBase.FULL = { breaker: true, auto: true, vfd: true, hydro: true, guard: true };
Hand.give(MillBase);
if (typeof Stations !== 'undefined') Stations.add({ id: 'mill', name: 'Hammer mill', short: 'Mill', kind: 'line', blurb: 'Swinging hammers beat the stone through a grate. Fine stone in one go.',
  owned: (s) => !!(s.up && s.up.mill), KIT: ['auto', 'vfd', 'guard'], RATE: { steel: 0.15, trip: 0.08 }, make: (s, o = {}) => { const q = o.set; return new MachineSim(s, { ...o, set: q && (q.size === undefined || q.size === 6) ? q : {}, machine: Hammers }); },
  ui: { tools: ['pry', 'lift'], views: { Machine: [-170, -150, 1130, 1222], Grate: [-60, 280, 740, 1090], Plant: [-1900, -900, 2300, 1330] },
    rows: (m) => [m.feedRow('Feeder', 20), { id: 'tip', lab: 'Rotor speed', min: 25, max: 50, step: 1, get: () => m.set.tip, set: (v) => { m.set.tip = clamp(v, 25, 50); }, show: (v) => `${Math.round(v)} m/s` },
      { id: 'gap', lab: 'Grate gap', min: 15, max: 60, step: 5, get: () => m.gap('gap'), set: (v) => m.setGap('gap', v), show: (v) => `${Math.round(v)} mm` }],
    btns: (m) => { const pc = (v) => m.fitT > 0 ? 'locked out' : `${Math.round(clamp(v, 0, 1) * 100)}% worn`; return [m.goBtn(), { t: () => Hammers.canTurn(m) ? 'Turn hammers' : 'New hammers', small: () => pc(Hammers.worn(m)), cls: () => Hammers.worn(m) > 0.85 ? 'call' : '', on: () => Hammers.hamJob(m) }, { t: 'New grate', small: () => pc(m.m.grw), cls: () => m.m.grw > 0.85 ? 'call' : '', on: () => Hammers.grateJob(m) }]; },
    gauges: (m) => [{ lab: 'Motor', get: () => m.avgLoad, max: 1.5, band: [0.5, 1], hot: 1.08 }, { lab: 'Rotor speed', sub: () => `${Math.round(m.m.tipV || 0)} m/s`, get: () => (m.m.tipV || 0) / 50, max: 1 }, { lab: 'Level', sub: 'on the grate', get: () => m.m.bed, max: 0.6, band: [0.05, 0.25], hot: 0.27 }, { lab: 'Hammers', sub: 'worn', get: () => clamp(1 - Hammers.worn(m), 0, 1), max: 1, band: [0.15, 1] }],
    tip: (m) => { const M = m.m, S = m.set; if (Hammers.steelIn(m) && !(m.fitT > 0)) return [M.state === 'run' || M.w > 0.4 ? 'Steel in the mill! Stop it before a hammer breaks.' : 'Lift the steel out with the chain. Then Start.', 'bad']; const jt = m.jamTip(); if (jt) return jt;
      if (M.state !== 'trip' && M.broken.some(b => b)) return ['A hammer is broken and the whole mill shakes. Stop it, and fit new hammers.', 'bad']; if (M.state === 'trip') return [M.tripWhy === 'vibration' ? 'It shook too much and stopped. Tap More, then New hammers.' : 'Packed with stone. Set Feeder to 0, press Start, and let it run empty.', 'bad']; if (M.state === 'stop') return ['Press Start. The feeder waits until the rotor is up to speed.', ''];
      if (Hammers.worn(m) > 0.95) return [Hammers.canTurn(m) ? 'The hammers are worn on this side. Stop, and turn them.' : 'The hammers are worn on both sides. Stop, and fit new ones.', 'bad']; if (M.grw > 0.95) return ['The grate is worn, and the stone gets coarser. Stop, and fit a new one.', 'bad']; if (M.starting) return ['The rotor is speeding up. The feeder waits.', ''];
      if (M.tipV < S.tip * 0.85 || M.bed > 0.42) return ['It is filling up and the rotor loses speed. Feed less now!', 'bad']; if (M.bed > 0.27) return ['The stone builds up on the grate. Feed less, or open the grate.', 'warn']; if (m.avgLoad > 1.05) return ['The motor is overloaded. Feed less.', 'warn']; if (m.winKg > 60 && m.under(4) > 0.6) return ['Mostly dust. Slow the rotor or open the grate.', 'warn']; if (m.avgLoad < 0.45) return ['The motor has power to spare. Feed more.', '']; return ['It runs well.', '']; },
    help: ['Hammers on a fast rotor beat the stone until it falls through the grate. The gap in the grate sets the size.', 'Too much stone, and it builds up on the grate until the rotor is packed and stops. AUTO is only the driver who keeps coming with loads.', 'Steel cannot get out by itself. Stop the mill and lift it out with the chain. The pry bar loosens stone that sits tight.'] } });
