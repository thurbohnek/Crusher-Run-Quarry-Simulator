'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   mill.js — the hammer mill, cut through across its shaft, and the parts it shares with the VSI (MillBase). No DOM here.
   Swinging hammers on a fast rotor knock the stone against a breaker plate and down over a grate; only what is small
   enough falls between the bars. The hammers hang loose on pins: the speed throws them out, and a heavy stone kicks
   them back. They move ~48 degrees a physics step, so they are not bodies: each step the sector a hammer sweeps is
   tested against every stone (as in impactor.js).

   Real things: how the machine is built, sizes and speeds of hammer mills (rotor 1200 mm, 250 kW, 28-53 m/s).
   Estimates (EST): share of the energy that breaks stone, wear per tonne, how fast wet soil closes the grate,
   how often steel comes with the feed, and K, how many slices like the one in the picture the machine is wide.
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

// ============================================================ the hammer mill
// positions in world units (1 = 1.5 mm), the shaft in the middle at C; y down, angles clockwise from the right, the rotor turns clockwise
const HM = {
  C: { x: 0, y: 300 }, R: 400, RP: 232, RD: 258, NB: 4, STEP: TAU / 4, GR: 430, GT: 44, GA: 0.05, GB: 3.06, BAR: 26, WEARPX: 46,
  // inside of the housing, clockwise from the top of the right wall of the inlet, relative to C
  HOUSE: [[95, -470], [118, -452], [350, -432], [486, -330], [438, 6]],
  LEFT: [[-432, 36], [-440, -60], [-404, -196], [-286, -330], [-286, -470]],
  INL: -286, INR: 95, RIM: -700, RL: -400, RR: 215, OUT: 540, FEED_Y: -506, FEED_X: 330, FEED_X0: 1010, TRAP: [452, 40]
};
const HAMMERMILL = { id: 'mill', name: 'Hammer mill 1200', mmpx: 1.5, kw: 250, kg: 14500, K: 1, store: 2.6, rpm: 700, rpmR: [450, 850], gapR: [20, 80], tph: [40, 190], feedMm: [75, 270], rust: 0.12, paint: [[62, 124, 104], [40, 84, 72]],
  feedV: 1600, aimLoad: 0.86, aimLevel: 0.6, wearJob: 'hammers', at: [0, 300], lip: [-95, -128, 1.35], belt: { x0: 500, y: 1000, inc: -560, hx: -1700, hy: 510, scale: -500 }, LIFE: 58, STEELS: [240, 520] };   // LIFE: tonnes of gneiss a set lasts (EST, shortened to a playing time)
MillBase.FULL = { breaker: true, auto: true, vfd: true, hydro: true, guard: true };
class HammerMill extends MillBase {
  constructor(s, o = {}) {
    const T = HAMMERMILL, S = o.set && typeof o.set === 'object' ? o.set : {}, n = MillBase.num; super(T, s, o);
    this.world = new Phys.World({ gy: this.g, velIters: 6, posIters: 2 }); this.world.sleepLin = 12; this.grid = new Map();
    this.set = { rpm: n(S.rpm, T.rpm, T.rpmR[0], T.rpmR[1]), gap: n(S.gap, 44, T.gapR[0], T.gapR[1]), tph: n(S.tph, o.kit && !o.kit.auto ? 114 : 90, 0, T.tph[1]), auto: S.auto !== false }; this.gapTo = null; this.setKit(o.kit);
    const W = Array.isArray(S.wear) ? S.wear : [], B = Array.isArray(S.broken) ? S.broken : []; this.wear = [0, 1, 2, 3].map(i => n(W[i], 0, 0, 1.1)); this.broken = [0, 1, 2, 3].map(i => B[i] ? 1 : 0); this.pileT = n(S.pile, 0, 0, 60);
    this.ham = [0, 1, 2, 3].map(() => ({ a: 0, v: 0, hit: 0 })); this.trap = []; this.trapOpen = 0; this.clog = new Float64Array(64); this.gateA = 0; this.gapPx = this.set.gap / T.mmpx; this.rap = 0; this.ringKg = 0; this.D.hits = 0;
    this.slots(); this.build(); this.drive0(); this.mud = 0; this.nextMud = 60 + this.rng() * 90; this.nextSteel = lerp(T.STEELS[0], T.STEELS[1], this.rng());
  }
  wRated() { return this.tier.rpm / 60 * TAU; }
  wWanted() { return this.set.rpm / 60 * TAU; }
  settings() { return { rpm: this.set.rpm, gap: this.set.gap, tph: this.set.tph, auto: this.set.auto, wear: this.wear.map(w => +w.toFixed(4)), broken: this.broken.slice(), pile: +this.pileT.toFixed(2) }; }
  static house() { return [...HM.HOUSE, ...HM.LEFT]; }
  // the housing seen from the shaft: distance to the wall for 512 directions (Infinity = the open inlet)
  static wall() {
    if (HammerMill._w) return HammerMill._w; const n = 512, W = new Float64Array(n), seg = []; for (const l of [HM.HOUSE, HM.LEFT]) for (let i = 1; i < l.length; i++) if (!(l === HM.LEFT && i === l.length - 1)) seg.push([l[i - 1], l[i]]);
    for (let k = 0; k < n; k++) { const a = k / n * TAU - Math.PI, c = Math.cos(a), q = Math.sin(a); let r = Infinity; if (a > 0.004 && a < Math.PI - 0.07) r = HM.GR; for (const [A, B] of seg) { const ex = B[0] - A[0], ey = B[1] - A[1], d = c * ey - q * ex; if (Math.abs(d) < 1e-9) continue; const t = (A[0] * ey - A[1] * ex) / d, u = (A[0] * q - A[1] * c) / d; if (t > 0 && u >= -0.01 && u <= 1.01 && t < r) r = t; } W[k] = r; }
    return HammerMill._w = W;
  }
  wallAt(a) { return this._W[Math.floor((a + Math.PI) / TAU * 512) & 511]; }
  slots() { const g = this.gapPx, span = HM.GB - HM.GA, n = Math.max(6, Math.floor((span * HM.GR + g) / (g + HM.BAR))); if (n !== this.nSlot) { const old = this.clog, m = this.nSlot || n; this.clog = new Float64Array(64); for (let i = 0; i < n; i++) this.clog[i] = old[Math.min(m - 1, Math.floor(i / n * m))]; this.nSlot = n; } this.pitch = span / n; }
  build() {
    this._W = HammerMill.wall(); const W = this.world, C = HM.C, o = { friction: 0.35, restitution: 0.18 }, at = ([x, y]) => ({ x: C.x + x, y: C.y + y });
    const hub = this.hubB = new Phys.Body(Phys.KINEMATIC, C.x, C.y, 0); hub.tag = 'rotor'; hub.addShape(Array.from({ length: 26 }, (_, i) => ({ x: HM.RD * Math.cos(i / 26 * TAU), y: HM.RD * Math.sin(i / 26 * TAU) })), { friction: 0.3, restitution: 0.1, tag: 'rotor' }); W.add(hub);
    const h = this.houseB = new Phys.Body(Phys.STATIC); h.tag = 'house'; const cw = (a, b, c) => a && c && (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
    // plates go on behind each other where the corner turns inwards, so no end of a plate can catch a stone
    const thick = (l, tag, th = 70, pre, post) => { for (let i = 1; i < l.length; i++) { let [a, b] = [l[i - 1], l[i]]; const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy), nx = dy / q * th, ny = -dx / q * th, e0 = cw(l[i - 2] || pre, a, b) ? 40 / q : 0, e1 = cw(a, b, l[i + 1] || post) ? 40 / q : 0; [a, b] = [[a[0] - dx * e0, a[1] - dy * e0], [b[0] + dx * e1, b[1] + dy * e1]]; h.addShape([at(a), at(b), at([b[0] + nx, b[1] + ny]), at([a[0] + nx, a[1] + ny])], { ...o, tag }); } };
    thick(HM.HOUSE.slice(0, 4), 'liner', 70, null, HM.HOUSE[4]); thick(HM.HOUSE.slice(3), 'breaker', 70, HM.HOUSE[2], [430, 60]); thick(HM.LEFT, 'liner'); thick([[HM.RR + 75, HM.RIM - 52], [HM.RR, HM.RIM], [HM.INR, -470]], 'liner', 40); thick([[HM.INL, -470], [HM.RL, HM.RIM]], 'liner'); thick([[HM.RL, HM.RIM], [HM.RL - 20, HM.RIM - 330]], 'liner', 40);
    h.addShape([[-286, -330], [-404, -196], [-420, -330]].map(at), { ...o, tag: 'liner' }); W.add(h);
    const g = this.grateB = new Phys.Body(Phys.STATIC); g.tag = 'grate'; const N = 14; for (let i = 0; i < N; i++) { const a = lerp(HM.GA - 0.02, HM.GB + 0.04, i / N), b = lerp(HM.GA - 0.02, HM.GB + 0.04, (i + 1) / N), p = (r, q) => at([Math.cos(q) * r, Math.sin(q) * r]); g.addShape([p(HM.GR, a), p(HM.GR + 60, a), p(HM.GR + 60, b), p(HM.GR, b)], { friction: 0.5, restitution: 0.12, tag: 'grate' }); } W.add(g);
    const f = this.beltB = new Phys.Body(Phys.STATIC); f.tag = 'feed'; this.feedShape = f.addShape([{ x: HM.FEED_X, y: HM.FEED_Y }, { x: HM.FEED_X0 + 300, y: HM.FEED_Y }, { x: HM.FEED_X0 + 300, y: HM.FEED_Y + 40 }, { x: HM.FEED_X + 10, y: HM.FEED_Y + 40 }], { friction: 0.85, restitution: 0.02, surfaceVel: { x: 0, y: 0 }, tag: 'belt' }); W.add(f);
  }
  // ---------- feed ----------
  feedStep(dt) {
    const T = this.tier; this.brim(0.98, 0.85);
    const on = this.ready && !this.holdFeed && !(this.feed && this.feed.empty), v = on ? -this.feedV : 0, mm = Stone.fed(T.feedMm, this.feed); this.feedShape.surfaceVel.x = v; this.m.feedV = on ? 1 : 0; this.feedNow = on ? this.feedWanted(dt) : 0; if (!on) return; this.feedRun -= v * dt;
    if (this.evs) {
      if ((this.nextMud -= dt) < 0) { if (this.mud > 0) { this.mud = 0; this.nextMud = (this.weather.wet > 0.4 ? 40 : 110) + this.rng() * 90; } else { this.mud = this.weather.wet > 0.4 ? 0.5 : 0.34; this.nextMud = 14; this.event('mud'); } }
      if ((this.nextSteel -= dt) < 0) { this.nextSteel = lerp(T.STEELS[0], T.STEELS[1], this.rng()); if (this._kit || !(this.owner && this.owner.up && this.owner.up.magnet)) this.steelDue = 1; if (this._kit && !this._kit.guard) this.nextSteel *= 0.5; }
    }
    this.debt = Math.min(14, this.debt + this.feedNow / 3.6 / this.K * dt); this.gapT = (this.gapT || 0) - dt;
    if (this.steelDue && this.gapT <= 0 && (!this._kit || this.pass)) { this.steelDue = this.pass = 0; const b = this.addRock(Rocks.genSteelPoly(this.rng, this.mmpx), HM.FEED_X0, HM.FEED_Y - 60, this.rng() * 0.6, MATS.steel); b.vx = v; b.rock.sh = 0; this.bal.steelIn++; this.gapT = 0.3; this.emit('steelIn'); this.event('steelIn'); }
    while (this.debt > 0 && this.gapT <= 0) {
      const soil = this.rng() < (this.mud > 0 ? this.mud : this.weather.wet > 0.4 ? 0.1 : 0.03), mat = soil ? MATS.jord : this.pickMat(), d = lerp(mm[0], mm[1], Math.pow(this.rng(), 1.8)), R = d / 2 / 0.88 / this.mmpx, x = HM.FEED_X0 + this.rng() * 60, y = HM.FEED_Y - d / this.mmpx * 0.55 - this.rng() * 20, fol = this.rng() * Math.PI;
      const b = this.addRock(soil ? Rocks.genLumpPoly(R, this.rng) : Rocks.genBlockPoly(R, mat, this.rng, fol), x, y, this.rng() * TAU, mat, { fol }); if (!b) break; b.vx = v; let kg = b.rock.mass; this.take(kg);
      const f = kg * 0.06; for (let i = 0; i < 2; i++) { const p = this.grain(x + (this.rng() - 0.5) * 120, HM.FEED_Y - 8, v, 0, f / 2, lerp(4, 40, this.rng()), mat, 0.2, 4); p.y -= p.r * 0.5; } this.take(f); this.debt -= kg + f; this.gapT = d / this.mmpx / this.feedV * 0.62;
    }
  }
  // ---------- the hammers ----------
  hamR(i) { return HM.R - clamp(this.wear[i], 0, 1.1) * HM.WEARPX; }
  unbalance() { const m = (this.wear[0] + this.wear[1] + this.wear[2] + this.wear[3]) / 4; let u = 0; for (let i = 0; i < 4; i++) u += Math.abs(this.wear[i] - m) * 0.4 + this.broken[i] * 0.3; const b = this.broken; if (b[0] && b[2] && !b[1] && !b[3] || b[1] && b[3] && !b[0] && !b[2]) u *= 0.4; else if (b[0] + b[1] + b[2] + b[3] > 1) u *= 1.3; return u; }
  // the pendulums, in the time of the picture: thrown out by the turning, hanging down when it stands, knocked back by blows
  swing(dt) {
    const u = this.visW || 0, k = u * u * 1.5, g = 62, half = Math.max(1, Math.ceil(dt * 240)); for (let q = 0; q < half; q++) for (let i = 0; i < 4; i++) { const h = this.ham[i], th = this.vis + i * HM.STEP + h.a, d = dt / half; h.v += (-k * Math.sin(h.a) + g * Math.cos(th) - h.v * (1.6 + u * 0.5)) * d; h.a += h.v * d; if (h.a > 2.3) { h.a = 2.3; h.v *= -0.3; } if (h.a < -2.3) { h.a = -2.3; h.v *= -0.3; } }
    for (const h of this.ham) h.hit = Math.max(0, h.hit - dt * 6);
  }
  // first point of a stone that meets a hammer: _q.rel = how far the hammer still has to turn, r = its distance from the shaft
  touchOf(b) {
    const v = b.shapes[0].wv, n = v.length, C = HM.C, th = this.m.theta, q = HammerMill._q; let best = Infinity, rmin = Infinity, rmax = 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = v[i], c = v[(i + 1) % n], x = (k ? (a.x + c.x) / 2 : a.x) - C.x, y = (k ? (a.y + c.y) / 2 : a.y) - C.y, r = Math.hypot(x, y); if (r < rmin) rmin = r; if (r > rmax) rmax = r; if (r > HM.R) continue; let rel = (Math.atan2(y, x) - th) % HM.STEP; if (rel < 0) rel += HM.STEP; if (rel < best) { best = rel; q.x = x + C.x; q.y = y + C.y; q.r = r; } }
    q.rel = best; q.rmin = rmin; q.rmax = rmax; return best < Infinity;
  }
  sweep(dt) {
    const M = this.m, C = HM.C, dth = M.w * dt; this.period = M.w > 0.5 ? HM.STEP / M.w : 1e9; if (M.w < 6) return; let left = 12;
    for (let k = this.rocks.length - 1; k >= 0 && left > 0; k--) {
      const b = this.rocks[k], r = b && b.rock; if (!b || b.dead || r.jam || this.time < (r.freeT || 0)) continue; const dx = b.x - C.x, dy = b.y - C.y, rr = r.rad + HM.R; if (dx * dx + dy * dy > rr * rr) continue;
      if (!this.touchOf(b)) continue; const q = HammerMill._q; if (q.rel > dth) continue;
      const i = ((Math.round((Math.atan2(q.y - C.y, q.x - C.x) - M.theta - q.rel) / HM.STEP) % 4) + 4) % 4; if (this.broken[i] || q.r > this.hamR(i) + 1) continue;
      left--; this.blow(b, i, q);
    }
  }
  blow(b, i, q) {
    const M = this.m, r = b.rock, C = HM.C, dx = q.x - C.x, dy = q.y - C.y, l = Math.hypot(dx, dy) || 1, nx = dx / l, ny = dy / l, tx = -ny, ty = nx, h = this.ham[i], vb = M.w * l * this.mmpx / 1000, vs = (b.vx * tx + b.vy * ty) * this.mmpx / 1000 * (r.vk || 1), dv = vb - vs; r.freeT = this.time + this.period * 0.5; if (dv < 0.6) return;
    const m = r.mass, mh = this.tier.kg * 0.0045, pen = clamp((this.hamR(i) - q.rmin) / 34, 0.1, 1), eff = (0.35 + 0.65 * pen) * Math.max(0.3, Math.cos(h.a)), share = mh / (mh + m);
    M.pendingJ += 0.5 * m * vb * dv * eff; this.D.hits++; h.v -= clamp(dv * m / (mh + m) * 1.5 * pen, 0, 24); h.hit = 1;
    if (r.steel) { this.steelHit(b, i, q, dv, nx, ny, tx, ty, vb); return; }
    if (dv * m > 14) this.emit('impact', { x: q.x, y: q.y, v: Math.min(14, dv * 0.4), m: Math.min(40, m), steel: true, mat: r.mat.key });
    this.wear[i] = Math.min(1.1, this.wear[i] + m * this.K / 1000 * (r.mat.ai + 0.03) / 0.53 / (this.tier.LIFE / 4) * (dv / 40) ** 2 * eff * 0.42);
    const out = 0.12 + 0.34 * this.rng(), sp = Math.min(3300, vb * 1000 / this.mmpx * (0.55 + 0.45 * pen) * share); b.vx = (tx + nx * out) * sp; b.vy = (ty + ny * out) * sp; b.w = (this.rng() - 0.4) * 24; r.vk = vb * 1000 / this.mmpx * share / Math.max(1, sp);
    if (r.mat.soil) { this.crumble(b, q.x, q.y); return; }
    // against the bars of the grate or the end of the breaker plate the stone cannot get away: it is sheared
    const a = Math.atan2(b.y - C.y, b.x - C.x), wall = this.wallAt(a), need = q.rmax > wall - 6 && a > -0.35 ? 0.4 : 1;
    this.hurt(b, 0.5 * m * dv * dv * 0.6 * eff * share, q.x, q.y, need);
  }
  // blow energy adds up in the stone until it is enough to halve it (Bond's law); a hard blow makes more and smaller pieces
  hurt(b, E, x, y, need) {
    const r = b.rock; r.dmgJ = (r.dmgJ || 0) + E; const N = 0.95 * need * Rocks.bondJ(r.mat, r.mass, r.De, r.De * 0.5);
    if (E > N * 0.5 && r.mass > 9) this.kick = Math.max(this.kick, clamp(r.mass / 45, 0.15, 0.7)); if (r.dmgJ < N) { if (r.dmgJ > N * 0.4 && r.stage === 0 && r.De > 60) { r.stage = 1; this.crackRock(b, Math.atan2(b.y - y, b.x - x)); } return false; }
    this.shatter(b, clamp(Math.round(1.7 + Math.sqrt(r.dmgJ / N) * 1.3 * clamp(r.De / 110, 0.6, 1.5)), 2, 7), x, y, clamp(0.02 + 0.012 * Math.min(5, r.dmgJ / N), 0.02, 0.09)); return true;
  }
  shatter(b, K, x, y, fines, push = 260) {
    const r = b.rock, R = r.rad, p = b.toLocal(x, y), S = [], dm = 0.55 * Math.sqrt(r.A / K), add = (u, v) => { if (!Poly.contains(r.poly, u, v)) return; for (const q of S) if ((q.x - u) ** 2 + (q.y - v) ** 2 < dm * dm) return; S.push({ x: u, y: v }); };
    add(p.x * 0.7, p.y * 0.7); for (let i = 0; S.length < K && i < 50; i++) { const t = this.rng() * TAU, d = Math.sqrt(this.rng()) * R * 0.9, n = this.rng() < 0.4 ? 0.45 : 0; add(Math.cos(t) * d * (1 - n) + p.x * n, Math.sin(t) * d * (1 - n) + p.y * n); }
    if (S.length < 2) { const t = this.rng() * TAU; S.length = 0; S.push({ x: Math.cos(t) * R * 0.25, y: Math.sin(t) * R * 0.25 }, { x: -Math.cos(t) * R * 0.25, y: -Math.sin(t) * R * 0.25 }); }
    let cells = Rocks.voronoiCells(r.poly, S); if (cells.length < 2) { r.dmgJ *= 0.5; return; }
    this.D.crushes++; const m = r.mass, mat = r.mat, c = Math.cos(b.a), s = Math.sin(b.a), n = this.rocks.length, minA = n < 34 ? 520 : n < 50 ? 800 : 1300; this.emit(r.De > 70 ? 'crush' : 'chip', { x, y, size: r.De, mass: m, mat: mat.key }); if (m > 0.6) this.emit('dust', { x, y, amount: 0.2, mat: mat.key });
    this.removeRock(b); cells = cells.map(q => ({ q, A: Math.abs(Poly.area(q)) })).filter(o => o.A > 2).sort((u, v) => v.A - u.A); let geo = 0; for (const o of cells) geo += Math.pow(o.A, 1.15);
    const fk = m * fines, left = m - fk; let given = 0;
    cells.forEach((o, k) => {
      const kg = k === cells.length - 1 ? left - given : left * Math.pow(o.A, 1.15) / geo; given += kg; const cen = Poly.centroid(o.q), loc = o.q.map(q => ({ x: q.x - cen.x, y: q.y - cen.y, f: q.f })), rx = cen.x * c - cen.y * s, ry = cen.x * s + cen.y * c, wx = b.x + rx, wy = b.y + ry, dx = wx - x, dy = wy - y, d = Math.hypot(dx, dy) || 1, kk = push * (0.5 + this.rng()), vx = b.vx - b.w * ry * 0.4 + dx / d * kk, vy = b.vy + b.w * rx * 0.4 + dy / d * kk, th = Math.min(r.th, 2.2 * Math.sqrt(o.A)), mw = Poly.minWidth(loc);
      if (o.A >= minA && mw >= 13) { const nb = this.addRock(loc, wx, wy, b.a, mat, { tex: r.tex, tox: r.tox + cen.x, toy: r.toy + cen.y, thick: th }); if (nb) { const q = nb.rock; nb.setMass(kg, kg * Poly.inertia(q.poly)); q.mass = kg; nb.vx = vx; nb.vy = vy; nb.w = clamp(b.w + (this.rng() - 0.5) * 14, -24, 24); q.vk = r.vk; q.freeT = r.freeT; if (r.cv) { q.pcv = r.cv; q.pcvk = r.cvk; q.pox = cen.x; q.poy = cen.y; } else if (r.pcv) { q.pcv = r.pcv; q.pcvk = r.pcvk; q.pox = r.pox + cen.x; q.poy = r.poy + cen.y; } return; } }
      const sz = clamp([mw, Math.sqrt(4 * o.A / Math.PI) * 1.1, th].sort((u, v) => u - v)[1] * this.mmpx, 3, 66); this.grain(wx, wy, vx, vy, kg, sz, mat, clamp(1.25 - mw / Math.max(1, Math.sqrt(o.A) * 1.05), 0.04, 0.8));
    });
    for (let i = 0; i < 2; i++) this.grain(x, y, b.vx * 0.6 + (this.rng() - 0.5) * 500, b.vy * 0.6 + (this.rng() - 0.5) * 500, fk / 2, this.rng.range(1, 9), mat, 0.15);
  }
  // a lump of wet soil falls apart into clods; these stick between the bars
  crumble(b, x, y) { const r = b.rock, n = clamp(Math.round(r.De / 24), 3, 9), v = [b.vx, b.vy]; this.removeRock(b); for (let i = 0; i < n; i++) { const t = this.rng() * TAU, d = r.rad * 0.6 * this.rng(); this.grain(b.x + Math.cos(t) * d, b.y + Math.sin(t) * d, v[0] * (0.4 + 0.5 * this.rng()), v[1] * (0.4 + 0.5 * this.rng()), r.mass / n, this.rng.range(12, 36), r.mat, 0.1); } this.emit('dust', { x, y, amount: 0.05, mat: 'jord' }); }
  steelHit(b, i, q, dv, nx, ny, tx, ty, vb) {
    const r = b.rock, sp = Math.min(3000, vb * 900); b.vx = (tx + nx * 0.4 * this.rng()) * sp; b.vy = (ty + ny * 0.4 * this.rng()) * sp; b.w = (this.rng() - 0.5) * 34; r.vk = 1; r.sh = (r.sh || 0) + 1; this.D.steel++; this.kick = 1.2; this.emit('sparks', { x: q.x, y: q.y }); this.emit('sparks', { x: q.x, y: q.y }); this.emit('impact', { x: q.x, y: q.y, v: 9, m: 60, steel: true }); this.bang = 1; this.wear[i] = Math.min(1.1, this.wear[i] + 0.02);
    if (dv > 9 && !r.broke && r.sh >= 2) { r.broke = 1; this.broken[i] = 1; this.lost = { i, x: HM.C.x + Math.cos(this.vis + i * HM.STEP) * 330, y: HM.C.y + Math.sin(this.vis + i * HM.STEP) * 330 }; this.emit('toggle', { x: q.x, y: q.y }); this.event('hammer', { i }); } else this.event('steelHit');
    if (r.sh >= 6) { this.steelOut(b); }
  }
  // the trap for tramp steel: a pocket behind a flap, where the breaker plate ends
  steelOut(b) { const [x, y] = HM.TRAP; this.trap.push({ vx: 0, vy: 0, w: 0, rock: b.rock, a: 1.2 + this.rng() * 0.5, x: HM.C.x + x + 52, y: HM.C.y + y + 60 - (this.trap.length % 3) * 34 }); if (this.trap.length > 3) this.trap.shift(); this.trapOpen = 1; this.removeRock(b); this.bal.steelOut++; this.emit('steelOut'); this.event('steelOut'); }
  // a stone that lands on the plates: here the speed it really had counts (vk), not the one in the picture
  impact(e) {
    const A = e.A.body.rock, B = e.B.body.rock; if (A && B && (A.jam || B.jam)) return; if (A && B) { const k = Math.max(A.vk || 1, B.vk || 1); if (k > 1.02) { A.vk = 1 + ((A.vk || 1) - 1) * 0.6; B.vk = 1 + ((B.vk || 1) - 1) * 0.6; } return; }
    const b = A ? e.A.body : B ? e.B.body : null, o = A ? e.B : e.A; if (!b || b.dead || b.rock.jam || o.tag === 'belt' || o.tag === 'rotor') return; const r = b.rock, v = e.speed * this.mmpx / 1000 * (r.vk || 1); r.vk = 1 + ((r.vk || 1) - 1) * 0.3; if (v < 4) return;
    if (r.steel) { this.emit('sparks', { x: e.x, y: e.y }); if (r.sh >= 3 && o.tag !== 'liner') this.steelOut(b); return; }
    if (r.mat.soil) { this.crumble(b, e.x, e.y); return; } if (r.mass > 0.5) this.emit('impact', { x: e.x, y: e.y, v: Math.min(12, v * 0.4), m: r.mass, steel: true, mat: r.mat.key }); this.hurt(b, 0.5 * r.mass * v * v * 0.55, e.x, e.y, 1);
  }
  // ---------- stuck stone: a slab across the inlet; a stone jammed between the hammers and the breaker plate, or between two bars of the grate; clay in the grate ----------
  makeJam() {
    if (this.jamN % 3 === 0) {   // a slab comes on the belt with the other stones
      const P = [[-206, -30], [-168, -66], [40, -78], [176, -56], [208, 4], [158, 60], [-40, 72], [-186, 46]].map(([x, y]) => ({ x: x * (0.96 + this.rng() * 0.06), y: y * (0.85 + this.rng() * 0.3), f: false })), b = this.addRock(P, HM.FEED_X0 + 160, HM.FEED_Y - 90, 0.02, this.pickMat(), {}); if (!b) return false; b.vx = -this.feedV; this.take(b.rock.mass); b.rock.big = 1; this.jam = { kind: 'bridge', b, x: b.x, y: b.y, r: 150, hp: 4, hp0: 4, t: 0, hit: 0 }; return true;
    }
    // the biggest stone that is on its way in slips past the hammers and is caught between two bars
    let best = null, bd = 1e9; for (const b of this.rocks) { const r = b.rock, dx = b.x - HM.C.x, dy = b.y - HM.C.y; if (r.steel || r.mat.soil || r.rad < 40 || r.rad > 88 || dy < -560 || dx * dx + dy * dy > 640 * 640) continue; const e = Math.abs(r.rad - 66); if (e < bd) { bd = e; best = b; } } if (!best) return false;
    const wed = this.jamN % 3 === 2, i = clamp(Math.floor((1.15 + this.rng() * 0.8 - HM.GA) / this.pitch), 0, this.nSlot - 1), a = wed ? -0.16 : HM.GA + (i + 0.5) * this.pitch, q = wed ? this.wallAt(-0.16) - best.rock.rad * 0.82 : HM.GR + 6 - best.rock.rad * 0.7, x = HM.C.x + Math.cos(a) * q, y = HM.C.y + Math.sin(a) * q; this.pin(best); this.jam = { kind: wed ? 'wedge' : 'grate', b: best, x, y, a, hx: x, hy: y, r: best.rock.rad, hp: 4, hp0: 4, t: 0, hit: 0, drag: 1 }; return true;
  }
  // wet soil that has filled the slots: the clay sits there as a lump until it is levered out, or the crew has shaken the grate clean
  clayIn() {
    let i = 0; for (let k = 2; k < this.nSlot - 2; k++) if (this.clog[k] - Math.abs(k - this.nSlot / 2) * 0.03 > (i ? this.clog[i] - Math.abs(i - this.nSlot / 2) * 0.03 : 0)) i = k; const a = HM.GA + (i + 0.5) * this.pitch, q = HM.GR - 34, x = HM.C.x + Math.cos(a) * q, y = HM.C.y + Math.sin(a) * q, b = this.addRock(Rocks.genLumpPoly(62, this.rng), x, y, a, MATS.jord, {}); if (!b) return false;
    this.take(b.rock.mass); this.pin(b); this.jam = { kind: 'clog', b, x, y, a, hx: x, hy: y, r: 62, hp: 4, hp0: 4, t: 0, hit: 0, drag: 1, set: 1 }; return true;
  }
  pin(b) { b.type = Phys.KINEMATIC; b.invM = b.invI = 0; b.vx = b.vy = b.w = 0; b.cat = 4; b.rock.jam = 1; }
  unpin(b) { const r = b.rock; b.type = Phys.DYNAMIC; b.cat = 1; r.jam = 0; b.setMass(r.mass, r.mass * Poly.inertia(r.poly)); b.vx = b.vy = b.w = 0; b.awake = true; b.dirty = true; r.freeT = 0; }
  jamHold(dt) {   // keeps the block in its place, moves it there, and lets the hammers beat on it
    const J = this.jam; if (!J) return; const b = J.b, to = (x, y, a, v) => { const k = Math.min(1, v * dt); b.vx = (x - b.x) * k / dt; b.vy = (y - b.y) * k / dt; b.w = (a - b.a) * k / dt; }; if (b.dead) { this.jam = null; this.nextJam = 40; return; }
    if (J.kind === 'bridge') {
      if (!J.set) { if (!b.rock.jam && b.y > HM.C.y - 640) { b.a = ((b.a + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2; this.pin(b); J.t0 = J.t; } if (b.rock.jam) { to(HM.C.x - 95, HM.C.y - 506, 0.07, 14); if (J.t - J.t0 > 0.4) { J.set = 1; J.t = 0; this.kick = 1.4; this.emit('impact', { x: b.x, y: b.y, v: 6, m: 200 }); this.emit('dust', { x: b.x, y: b.y + 40, amount: 0.8, mat: b.rock.mat.key }); } } else if (J.t > 9) { this.jam = null; this.nextJam = 20; } J.x = b.x; J.y = b.y; return; }
      to(HM.C.x - 95, HM.C.y - 506 + J.hit * 9, 0.07 + J.hit * 0.02, 26);
    } else {
      if (!J.set) { to(J.hx, J.hy, b.a, 13); if (J.t > 0.42) { J.set = 1; J.t = 0; this.kick = 1.2; this.emit('impact', { x: J.hx, y: J.hy, v: 9, m: 60, steel: true }); this.emit('sparks', { x: J.hx, y: J.hy }); } J.x = b.x; J.y = b.y; return; }
      const p = this.pry, k = J.pryK || 0, m = k ? Math.min(20, Math.hypot(p.tx - p.x0, p.ty - p.y0) * 0.3) / (Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1) : 0; to(J.hx + (k ? (p.tx - p.x0) * m : 0), J.hy + (k ? (p.ty - p.y0) * m : 0) + J.hit * 5, b.a + (J.hit * 0.02 + k * 0.012 * Math.sin(J.t * 30)), 40); if (J.kind === 'clog') { J.x = b.x; J.y = b.y; if (!(this.rap > 0)) for (let i = 0; i < this.nSlot; i++) if (Math.abs(HM.GA + (i + 0.5) * this.pitch - J.a) < 0.75) this.clog[i] = Math.max(this.clog[i], 0.8); if (this.clogged < 0.12) this.freeJam(0, 'clean'); return; }
      if (this.m.w > 8) { this.m.block = Math.max(this.m.block, J.kind === 'wedge' ? 0.3 : 0.12); for (let i = 0; i < 4; i++) { if (this.broken[i]) continue; const f = (t) => { let d = (t + i * HM.STEP - J.a) % TAU; if (d < 0) d += TAU; return d; }; if (f(this.vis) < f(this.vis0) - 3) { this.ham[i].v -= 15; this.ham[i].hit = 1; this.kick = Math.max(this.kick, 0.45); if (this.rng() < 0.4) this.emit('sparks', { x: J.hx, y: J.hy - J.r * 0.5, n: 4 }); this.emit('impact', { x: J.hx, y: J.hy, v: 7, m: 20, steel: true }); J.hit = Math.max(J.hit, 0.6); } } }
    }
    J.x = b.x; J.y = b.y;
  }
  jamBlow(J, x, y) {
    const b = J.b, r = b.rock, p = b.toLocal(clamp(x, J.x - r.rad, J.x + r.rad), clamp(y, J.y - r.rad * 0.4, J.y + r.rad * 0.4)); if (J.hp > 0 && this.time - (J.cr || -1) > 0.25 && (J.cr = this.time)) this.addCrack(r, p.x * 0.8, p.y * 0.6, (this.rng() - 0.5) * 1.2 + (J.kind === 'bridge' ? Math.PI / 2 : this.rng() * 3), 0.55 + 0.15 * (J.hp0 - J.hp)); r.dirty = true;
  }
  jamGone(J, tool) {
    const b = J.b, x = b.x, y = b.y; if (b.dead) return;
    if (J.kind === 'clog') {   // out between the bars, in clods, down on the belt
      const kg = b.rock.mass, n = 14; this.removeRock(b); for (let i = 0; i < n; i++) { const a = J.a + (i / (n - 1) - 0.5) * 0.7, q = HM.GR + HM.GT + 14; this.grain(HM.C.x + Math.cos(a) * q, HM.C.y + Math.sin(a) * q, (this.rng() - 0.5) * 120, 60 + 200 * this.rng(), kg / n, this.rng.range(16, 38), MATS.jord, 0.1, 1); }
      for (let i = 0; i < this.nSlot; i++) this.clog[i] *= 0.1; this.emit('dust', { x, y, amount: 0.1, mat: 'jord' }); return;
    }
    this.unpin(b); if (tool === 'chain') return;
    if (tool === 'pry') { const p = this.pry, dx = p ? p.tx - p.x0 : 0, l = Math.hypot(dx, p ? p.ty - p.y0 : 0) || 1; b.x -= Math.cos(J.a) * 14; b.y -= Math.sin(J.a) * 14; b.dirty = true; b.vx = dx / l * 160 - Math.cos(J.a) * 160; b.vy = -190; b.w = 2; this.emit('impact', { x, y, v: 5, m: b.rock.mass }); return; }
    if (!tool) { this.emit('split', { x, y, mat: b.rock.mat.key }); this.shatter(b, 4, x, y - 20, 0.03, 300); return; }
    this.shatter(b, 7, x + (this.rng() - 0.5) * 40, y - 20, 0.03, 380); if (tool === 'sledge') this.emit('split', { x, y, mat: b.rock.mat.key });
  }
  crewWork() { if (this.broken.some(Boolean) || Math.max(...this.wear) > 0.97) return () => this.newHammers(); return null; }
  faults() { const i = this.broken.findIndex(Boolean); if (i >= 0) return this.prob('hammer', HM.C.x, HM.C.y); if (this.clogged > 0.45) return this.prob('clog', HM.C.x, HM.C.y + 440); if (Math.max(...this.wear) > 0.95) return this.prob('worn', HM.C.x, HM.C.y); return null; }
  causeOwn(kind) {
    if (kind === 'hammer') { this.broken[(this.rng() * 4) | 0] = 1; return true; } if (kind === 'worn') { this.wear = this.wear.map(() => 0.96 + this.rng() * 0.04); return true; } if (kind === 'clog') { for (let i = 0; i < this.nSlot; i++) this.clog[i] = 0.55 + this.rng() * 0.45; return this.clayIn(); }
    if (kind === 'grate' || kind === 'wedge') { this.jamN = kind === 'grate' ? 1 : 2; for (let i = 0; i < 90 && !this.makeJam(); i++) this.quiet(1); if (!this.jam) return this.causeOwn('bridge'); const J = this.jam; J.b.x = J.hx; J.b.y = J.hy; J.b.dirty = true; J.set = 1; J.t = 0; return true; }
    this.jamN = 0; if (!this.makeJam()) return false; const J = this.jam, b = J.b; b.a = 0.07; b.x = HM.C.x - 95; b.y = HM.C.y - 506; this.pin(b); J.t0 = -1; J.set = 1; J.t = 0;   // what lay in its way moves up
    for (const q of this.rocks) if (q !== b && !q.rock.jam && Math.abs(q.x - b.x) < 260 && Math.abs(q.y - b.y) < 90) { q.y -= 170; q.dirty = true; } this.quiet(60); J.t = 0; return true;
  }
  quiet(n) { const e = this.evs; this.evs = false; for (let i = 0; i < n; i++) { this.step(1 / 120); this.fx.length = 0; } this.evs = e; }
  mendAll() { this.broken = [0, 0, 0, 0]; if (Math.max(...this.wear) > 0.8) this.wear = [0.02, 0.02, 0.02, 0.02]; this.clog.fill(0); this.gateA = 0; for (const b of this.rocks.slice()) if (b.rock.steel) this.steelOut(b); }
  warm(sec) { this.stock(); return super.warm(sec); }
  // stones already lying in the inlet, so a visit never starts with an empty machine
  stock() { if (this.headA > 40000) return; for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const mat = this.pickMat(), R = lerp(34, 74, this.rng()), fol = this.rng() * 3, b = this.addRock(Rocks.genBlockPoly(R, mat, this.rng, fol), HM.C.x - 95 + (i - 1.5) * 104 + (this.rng() - 0.5) * 20, HM.C.y - 560 - r * 120, this.rng() * TAU, mat, { fol }); if (b) this.take(b.rock.mass); } }
  // ---------- service ----------
  serviceStep(dt) {
    const S = this.svc, M = this.m, hand = !this.has('hydro'), T0 = hand ? 8 : 3.2; let gate = 0; if (this.gapTo != null && M.w === 0 && !S) { const d = this.gapTo - this.set.gap; this.set.gap += clamp(d, -9 * dt, 9 * dt); if (this.stepN % 50 === 0) this.emit('sledge', { x: HM.C.x + 380, y: HM.C.y + 250, E: 60, onSteel: true }); if (Math.abs(d) < 0.05) { this.set.gap = this.gapTo; this.gapTo = null; } } this.rap = Math.max(0, this.rap - dt);
    if (S) {
      S.t += dt; if (S.kind === 'clear') { if (M.state === 'trip') M.state = 'stop'; if (M.w > 0.5) M.w *= Math.exp(-dt * 3); gate = S.t < T0 ? 1 : 0; if (S.t > T0 && this.gateA < 0.01) this.done(); }
      else if (S.kind === 'hammers') { if (M.state === 'trip') M.state = 'stop'; if (M.w === 0) { S.p = (S.p || 0) + dt; const n = Math.min(4, Math.floor(S.p / 0.75)); while (S.n < n) { this.wear[S.n] = 0; this.broken[S.n] = 0; this.emit('sledge', { x: HM.C.x, y: HM.C.y, E: 200, onSteel: true, mat: null }); S.n++; } if (S.p > 3.6) this.done(); } }
    }
    this.gateA = clamp(this.gateA + (gate ? hand ? 0.35 : 1.5 : -1.1) * dt, 0, 1); const off = this.gateA > 0.05; if (off !== this._off) { this._off = off; this.grateB.mask = off ? 0 : 0xFFFF; for (const b of this.rocks) b.wake(); }
    // the crew's way: the vibrator on the grate shakes the slots open, slowly
    if (this.rap > 0) for (let i = 0; i < this.nSlot; i++) this.clog[i] = Math.max(0, this.clog[i] - dt * 0.07);
    this.trapOpen = Math.max(0, this.trapOpen - dt * 1.6); this.bang = Math.max(0, (this.bang || 0) - dt * 4);
  }
  done() { const r = this.svc.restart; this.svc = null; this.m.state = 'stop'; if (r) this.start(); this.event('served'); }
  clear() { return this.serve('clear'); }
  clean() { if (this.rap > 0) return false; this.rap = 14; this.emit('relief', { x: 0, y: 760 }); return true; }
  newHammers() { return this.serve('hammers'); }
  get clogged() { let c = 0; for (let i = 0; i < this.nSlot; i++) c += this.clog[i]; return c / this.nSlot; }
  chuteX(y) { return y < 850 ? 480 : lerp(480, 300, clamp((y - 850) / 110, 0, 1)); }
  // ---------- one step ----------
  tick(dt) {
    this.drive(dt); this.serviceStep(dt); this.swing(dt); this.feedStep(dt); const gp = this.set.gap / this.mmpx; if (gp !== this.gapPx) { this.gapPx = gp; this.slots(); }
    const M = this.m, C = HM.C; this.hubB.w = Math.min(5, M.w); this.sweep(dt); this.jamHold(dt); const J = this.jam;
    for (const b of this.rocks) { b.canSleep = false; if (!b.awake) b.wake(); if (!b.rock.steel) b.shapes[0].friction = b.y > HM.FEED_Y + 90 ? 0.3 : 0.75; if (J) b.mask = b.rock.rad < 64 ? 0xFFFB : 0xFFFF; else if (b.mask !== 0xFFFF) b.mask = 0xFFFF; }
    this.world.step(dt); for (const e of this.world.events) if (e.speed > 400) this.impact(e); this.world.events.length = 0; this.ringA = 0; this.headA = 0;
    if (this.lift) this.hung = this.lift.b; else if (this.hung) { const b = this.hung; this.hung = null; if (b.rock && b.rock.big && !b.dead && !this.jam && this.rocks.includes(b)) this.jam = { kind: 'bridge', b, x: b.x, y: b.y, r: 150, hp: 4, hp0: 4, t: 0, hit: 0 }; }   // a slab that is let down again lies across the inlet once more
    if (!J && !this.lift && this.clogged > 0.45) this.clayIn();
    for (let k = this.rocks.length - 1; k >= 0; k--) {
      const b = this.rocks[k], r = b.rock, dx = b.x - C.x, dy = b.y - C.y, d2 = dx * dx + dy * dy; if (this.lift && this.lift.b === b) continue; if (r.jam) { if (dy < 0) this.headA += r.A; else { this.ringA += r.A; if (this.gateA > 0.3) this.freeJam(0); } continue; }
      if (d2 < 480 * 480) this.ringA += r.A; else if (dy < 0 && Math.abs(dx) < 420 && b.y > HM.FEED_Y - 40) this.headA += r.A;
      // stones that lean on each other over the inlet: the shaking of the mill loosens them, and the weight cracks them
      if (!J && dy < -396 && dy > -700 && M.w > 8 && !r.steel && !this.svc) { r.still = Math.abs(b.vx) + Math.abs(b.vy) < 70 ? (r.still || 0) + dt : Math.max(0, (r.still || 0) - dt); if (r.still > 0.5) { b.vx += (C.x - 95 - b.x) * 0.02 + (this.rng() - 0.5) * 60; b.vy += 24; if (r.still > 1.4) { r.still = 0; if (r.rad > 34) { this.shatter(b, 3, b.x, b.y - 20, 0.02, 90); continue; } b.vy += 260; } } }
      if (dy < -390 && dx > HM.INL - 10 && dx < HM.INR + 10 && M.w > 6 && b.vy < -80) { b.vy *= 0.4; b.vx *= 0.6; r.vk = 1; this.chain = Math.min(1, (this.chain || 0) + 0.3); }   // the rubber curtain in the inlet stops what is thrown back
      if (this.gateA > 0.3 ? dy > 330 : d2 > 520 * 520 && dy > 0) { this.dropOut(b); continue; }
      if (d2 > HM.RD * HM.RD && d2 < 700 * 700 && dy > -330) { const a = Math.atan2(dy, dx), w = this.wallAt(a); if (w < Infinity) {
        if (Math.sqrt(d2) > w + 25 && !this._off) { b.x = C.x - 95; b.y = C.y - 480; b.vx = b.vy = 0; b.dirty = true; this.D.spill = (this.D.spill || 0) + 1; continue; }
        // small enough: through the grate
        if (a > HM.GA && a < HM.GB && !r.steel && r.minW < this.set.gap * 1.3) { const sz = ConeSim.sieve(r.minW, r.De, r.th * this.mmpx); if (sz < this.set.gap * 0.97 && Math.sqrt(d2) > w - r.rad * 1.15) { this.removeRock(b); this.grain(b.x, b.y, b.vx, b.vy, r.mass, sz, r.mat, clamp(1.25 - r.minW / Math.max(1, r.De) * 1.2, 0.04, 0.8)); continue; } }
      } }
      if (M.w > 8 && d2 < 560 * 560) { const v = Math.abs(b.vx) + Math.abs(b.vy); r.lazy = v < 60 ? (r.lazy || 0) + dt : 0; if (r.lazy > 0.6) { r.lazy = 0.2; if (d2 > 300 * 300 && dy > 0 && !r.steel && !r.mat.soil) { this.hurt(b, 200 * r.mass, b.x, b.y, 0.3); if (b.dead) continue; } b.vx += -dx * 0.8 + (this.rng() - 0.5) * 200; b.vy += -dy * 0.8; } }
      if (r.steel) { if (d2 < 520 * 520 && M.w > 8) { r.inT = (r.inT || 0) + dt; if (r.inT > 5) { this.steelOut(b); continue; } } }
      if (Math.abs(b.x) > 1700 || b.y > 900 || (dy > HM.RIM + 60 && dy < -480 && dx > HM.RR + 190) || dx < HM.RL - 90) { b.x = C.x - 95; b.y = C.y - 560; b.vx = b.vy = 0; b.dirty = true; this.D.spill = (this.D.spill || 0) + 1; }
    }
    this.chain = (this.chain || 0) * Math.exp(-dt * 3); this.partStep(dt);
    const F = this.fly; let w = 0; for (const p of F) { if (p.st !== 2) p.a += p.w * dt; else p.w = 0; this.outStep(p, dt); if (!p.gone) F[w++] = p; } F.length = w;
  }
  dropOut(b) { const r = b.rock; this.removeRock(b); if (r.steel) { this.trap.push({ vx: 0, vy: 0, w: 0, rock: r, a: 1.3, x: HM.C.x + HM.TRAP[0] + 52, y: HM.C.y + HM.TRAP[1] + 60 }); if (this.trap.length > 3) this.trap.shift(); this.bal.steelOut++; return; } this.fly.push({ rock: r, poly: r.poly, x: b.x, y: b.y, a: b.a, w: b.w, vr: 0, rot: 0, vx: clamp(b.vx, -200, 200), vy: b.vy, r: r.minW * 0.5 / this.mmpx, kg: r.mass, mat: r.mat, size: ConeSim.sieve(r.minW, r.De, r.th * this.mmpx), flat: 0.3, st: 1, lay: 0, id: 7, counted: 0 }); }
  partStep(dt) {
    const P = this.parts, C = HM.C, M = this.m, g = this.g, gap = this.set.gap, R = HM.R, vt = Math.min(2500, M.w * R * 0.75), wm = (this.wear[0] + this.wear[1] + this.wear[2] + this.wear[3]) / 4, rate = M.w / HM.STEP * dt * (4 - this.broken[0] - this.broken[1] - this.broken[2] - this.broken[3]) / 4, Ehit = 0.5 * (M.w * R * this.mmpx / 1000) ** 2 * 0.42, fast = M.w > 8, fv = this.feedShape.surfaceVel.x; let w = 0, ring = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.st === 4) { p.x += fv * dt; if (p.x < HM.FEED_X) { p.st = 0; p.vx = fv; p.vy = 0; } }
      else if (p.st === 0) {
        p.t += dt; p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; let dx = p.x - C.x, dy = p.y - C.y, r = Math.hypot(dx, dy) || 1;
        if (dy < -455 || (dy < -300 && dx > HM.INL && dx < HM.INR && r > R)) {   // hopper and inlet: two walls
          let l = HM.INL, q = HM.INR; if (dy < -470) { const k = clamp((-470 - dy) / 230, 0, 1); l = lerp(l, HM.RL, k); q = dy < HM.RIM ? HM.RR + (HM.RIM - dy) * 1.44 : lerp(q, HM.RR, k); if (dy < HM.RIM - 52) q = 1e9; } if (dx < l + p.r) { p.x = C.x + l + p.r; p.vx = Math.abs(p.vx) * 0.2; } else if (dx > q - p.r) { p.x = C.x + q - p.r; p.vx = -Math.abs(p.vx) * 0.2; } if (p.vy < -100 && dy < -420) { p.vy *= 0.5; }
        } else {
          let nx = dx / r, ny = dy / r; if (r < HM.RD + p.r) { r = HM.RD + p.r; p.x = C.x + nx * r; p.y = C.y + ny * r; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; } }
          if (r < 520) ring += p.kg;
          if (fast && r - p.r < R + 26 - wm * HM.WEARPX && this.rng() < rate) {   // knocked along by the hammers, and broken
            const o = 0.1 + 0.35 * this.rng(), v = vt * (0.55 + 0.45 * this.rng()); p.vx = (-ny + nx * o) * v; p.vy = (nx + ny * o) * v; M.pendingJ += p.kg * Ehit * 0.32;
            if (!p.soil && p.size > 5) { const N = Rocks.bondJ(p.mat, 1, p.size, p.size * 0.6); if (this.rng() < Ehit / N * 0.42) { p.size *= 0.5 + 0.35 * this.rng(); p.r = clamp(p.size * 0.5 / this.mmpx, 1.2, 26); p.flat *= 0.8; } }
          }
          const a = Math.atan2(p.y - C.y, p.x - C.x), wl = this.wallAt(a) - p.r;
          if (r > wl && wl < 1e8) {
            if (a > HM.GA && a < HM.GB) {
              if (this.gateA > 0.3) { p.st = 1; p.vx = clamp(p.vx, -200, 200); P[w++] = p; continue; }
              const s = Math.min(this.nSlot - 1, Math.floor((a - HM.GA) / this.pitch)), cl = this.clog[s];
              if (p.soil && this.rng() < 0.05 + 0.1 * (this.weather.wet || 0)) { this.clog[s] = Math.min(1, cl + p.kg * 20 / gap); }
              if (p.size < gap * (1 - 0.6 * cl) * 0.98 && cl < 0.97 && this.rng() < gap / (gap + HM.BAR) * 0.2 || p.t > 14) {   // through the slot
                const m = HM.GA + (s + 0.5) * this.pitch, q = HM.GR + HM.GT * 0.5; p.x = C.x + Math.cos(m) * q; p.y = C.y + Math.sin(m) * q; p.st = 1; const v = 160 + 240 * this.rng(); p.vx = Math.cos(m) * v + (this.rng() - 0.5) * 90 - Math.sin(m) * 160 * this.rng(); p.vy = Math.abs(Math.sin(m) * v) + 60; if (!p.soil) this.clog[s] = Math.max(0, cl - 0.004); P[w++] = p; continue;
              }
              if (!p.soil && fast) this.clog[s] = Math.max(0, cl - 0.001);
            }
            nx = Math.cos(a); ny = Math.sin(a); p.x = C.x + nx * wl; p.y = C.y + ny * wl; const vn = p.vx * nx + p.vy * ny; if (vn > 0) { p.vx -= vn * nx * 1.3; p.vy -= vn * ny * 1.3; } p.vx *= 0.96; p.vy *= 0.96;
          } else if (wl > 1e8 && p.vy < 0 && r > R + 30) p.vy *= 0.6;
        }
        if (p.x > 1200 || p.x < -900 || p.y > 900) { p.x = C.x - 95; p.y = C.y - 480; p.vx = p.vy = 0; }
      } else this.outStep(p, dt);
      if (!p.gone) P[w++] = p;
    }
    P.length = w; this.ringKg = ring;
  }
  chuteWall(p, r) { const l = this.chuteX(p.y) - r; if (p.x > l) { p.x = l; p.vx = -40 - p.vy * (p.y > 850 ? 0.45 : 0); } else if (p.x < -l) { p.x = -l; p.vx = 40 + p.vy * (p.y > 850 ? 0.45 : 0); } }
  meters(dt) {
    const lv = clamp(this.headA / 115000, 0, 1.3) * 0.9 + clamp((this.ringA + this.ringKg * 3500) / 70000, 0, 1) * 0.25; this.level += (lv - this.level) * Math.min(1, dt * 3); this.baseMeters(dt);
  }
  // how well it runs: tonnes an hour, worth more when the stone is fine, less when the machine shakes or is overloaded
  value() { const g = clamp((this.set.gap - 20) / 60, 0, 1), price = lerp(1.3, 0.8, Math.pow(g, 0.7)), over = clamp((this.load - 1) * 2, 0, 0.5); return this.tphNow * price / 157 * (1 - over) * (1 - 0.35 * clamp(this.vib, 0, 1)); }
  tip() {
    const M = this.m, S = this.svc, J = this.jam, w = Math.max(...this.wear), b = this.broken.filter(Boolean).length, crew = this.auto ? ' The crew is on its way.' : '';
    if (this.rap > 0) return ['The crew shakes the grate clean. It takes a while.', 'warn']; if (J && J.set && !S && M.state !== 'trip') return [this.how(J), 'bad'];
    if (S) return S.kind === 'clear' ? [this.has('hydro') ? 'Emptying the mill.' : 'Emptying the mill by hand. It takes a while.', 'warn'] : [M.w > 0 ? 'Slowing down for new hammers.' : 'Fitting new hammers.', 'warn'];
    if (M.state === 'trip') return [M.why === 'vibration' ? 'It shook too much. Press Hammers.' : M.why === 'stall' ? 'Too much stone stopped the rotor. Press Start.' : 'The motor got too hot. Press Start.', 'bad'];
    if (M.state === 'stop') return ['Standing still. Press Start.', 'warn'];
    if (M.runup > 0 && M.w < 0.9 * M.w0) return ['Running up. The hammers swing out.', ''];
    if (M.w < 0.8 * M.w0) return ['The rotor is slowing down! Feed less.', 'bad'];
    
    if (this.rocks.some(q => q.rock.steel && q.rock.sh)) return ['Steel in the mill!', 'bad'];
    if (b) return [`${b > 1 ? 'Hammers are' : 'A hammer is'} broken. Press Hammers.` + crew, 'bad'];
    if (this.load > 1.05) return ['Too much for the motor. Feed less.', 'warn'];
        if (w > 0.85) return ['The hammers are worn out. Press Hammers.', 'warn'];
    if (this.rush > 0) return ['Well done! The stone runs again.', ''];
    if (this.mud > 0) return ['Wet soil is coming. Watch the grate.', 'warn'];
    if (this.time > 14 && this.level < 0.2) return ['Nearly empty. Feed more.', ''];
    if (!this.auto && this.load < 0.82) return ['There is room for more. Feed more.', ''];
    if (this.good > 0.95) return ['Full speed! It cannot run better.', '']; return [this.auto ? 'Running well. By hand you can get a little more.' : 'Running well.', ''];
  }
}
HammerMill.JAMS = {
  bridge: { tools: ['sledge', 'chain'], how: 'A slab blocks the inlet. Break it with the sledge, or lift it out with the chain.', no: 'The slab is too heavy to lever. Break it with the sledge, or lift it out with the chain.' },
  wedge: { tools: ['pry'], how: 'A stone is wedged against the breaker plate. Stop the mill and lever it loose with the pry bar.', no: 'It sits too tight between the steel. Lever it loose with the pry bar.' },
  grate: { tools: ['pry'], how: 'A stone is stuck in the grate. Stop the mill and lever it loose with the pry bar.', no: 'It sits fast between two bars. Lever it loose with the pry bar.' },
  clog: { tools: ['pry'], how: 'Clay blocks the grate. Stop the mill and lever it out with the pry bar.', no: 'Clay only gives way to the pry bar.' }
};
HammerMill.SAY = { bridge: 'A slab blocks the inlet.', wedge: 'A stone is wedged against the breaker plate.', grate: 'A stone is stuck in the grate.', clog: 'Clay blocks the grate.', hammer: 'A hammer is broken.', worn: 'The hammers are worn out.', trip: 'The motor has tripped.', steel: 'Steel in the mill.' };
HammerMill._q = { rel: 0, r: 0, x: 0, y: 0, rmin: 0, rmax: 0 };
// the stones and their cracks are the game's own code
for (const k of ['addRock', 'removeRock', 'addCrack', 'crackSize', 'crackRock']) HammerMill.prototype[k] = Sim.prototype[k];

if (typeof Stations !== 'undefined') Stations.add({
  id: 'mill', name: 'Hammer mill', short: 'Mill', blurb: 'Swinging hammers on a fast rotor smash big stones to gravel in one go', owned: (s) => !!(s.up && s.up.mill), kind: 'line', SAY: HammerMill.SAY, KIT: ['breaker', 'auto', 'vfd', 'hydro', 'guard'], RATE: { bridge: 0.14, wedge: 0.07, grate: 0.07, clog: 0.04, hammer: 0.05, trip: 0.04 },   // how often a minute of play something goes wrong while the player is elsewhere
  make: (s, o) => new HammerMill(s, o || {}).warm(2.2),
  ui: {
    views: (s) => ({ Mill: [-540, -760, 700, 1190], Whole: s.below ? [-1250, -900, 1250, 2200] : [-1250, -900, 1250, 1350], Grate: [-470, 390, 470, 1060] }),
    rows: (s) => [MillBase.feedRow(s, 5),
      { id: 'rpm', lab: 'Rotor', min: s.tier.rpmR[0], max: s.tier.rpmR[1], step: 25, get: () => s.set.rpm, set: (v) => { s.set.rpm = clamp(v, ...s.tier.rpmR); }, show: (v) => `${Math.round(v)}<small> rpm</small>` },
      { id: 'gap', lab: 'Grate gap', min: s.tier.gapR[0], max: s.tier.gapR[1], step: 2, get: () => s.gapTo ?? s.set.gap, set: (v) => { v = clamp(v, ...s.tier.gapR); if (s.has('hydro')) s.set.gap = v; else if (s.m.state === 'run') s.note('Stop the mill first: the grate is set by hand.'); else s.gapTo = v; }, show: (v) => `${Math.round(v)}<small> mm</small>` }],
    btns: (s) => [MillBase.startBtn(s), { t: 'Clean', small: 'the grate', cls: () => s.clogged > 0.45 ? 'call' : '', on: () => { s.clean(); return 'The crew shakes the grate clean. The pry bar is faster.'; } }, { t: 'Hammers', small: 'new set', cls: () => s.svc && s.svc.kind === 'hammers' ? 'green' : s.broken.some(Boolean) || Math.max(...s.wear) > 0.85 ? 'call' : '', on: () => { return s.newHammers() ? 'The mill stops for a new set of hammers.' : ''; } }, MillBase.slowBtn(s)],
    gauges: (s) => [{ lab: 'Motor', sub: 'load', get: () => s.load, max: 1.5, band: [0.6, 1], hot: 1.05 }, { lab: 'Inlet', sub: 'level', get: () => s.level, max: 1.2, band: [0.15, 0.85], hot: 1 }, { lab: 'Wear', sub: 'hammers', get: () => Math.min(1, Math.max(...s.wear)), max: 1, band: null, hot: 0.85 }, { lab: 'Blocked', sub: 'grate', get: () => s.clogged, max: 1, band: null, hot: 0.45 }],
    tip: (s) => s.tipNow(),
help: ['Fast, swinging hammers smash the stones until they fall through the grate.', 'Keep the inlet full and the motor in the green: that pays best.', 'A slab across the inlet: break it with the sledge, or use the chain. Stuck further in: stop the mill and use the pry bar.']
  }
});
// the operator's tools (hand.js). The sledge reaches what sticks up in the inlet; everything from the rim and in is inside the machine
Hand.give(MillBase);
Object.defineProperty(HammerMill.prototype, 'hand', { configurable: true, get() {
  const q = this; return this._hand || (this._hand = Hand.box(this, { mouth: { x0: HM.RL, x1: HM.RR, y: HM.C.y - 515 }, bot: HM.C.y - HM.R, reach: 2600,
    get running() { return q.m.state === 'run' || q.m.w > 6; }, inside: (x, y) => x > -560 && x < 560 && y > HM.C.y + HM.RIM && y < 800, inMouth: (b) => Math.abs(b.x) < 560 && b.y > HM.C.y + HM.RIM && b.y < 800, sling: HM.C.y - 560, hang: () => HM.FEED_Y - 70,
    free: (b, tool) => q.letGo(b, tool), split: (b, x, y) => { if (b.rock.mat.soil) q.crumble(b, x, y); else q.shatter(b, 3, x, y, 0.03, 120); } }));
} });
