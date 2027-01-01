'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   hand.js — the operator's own tools at every machine: sledge, hydraulic breaker, pry bar, chain and hoist. Lifted out of sim.js; the jaw is
   the pattern and works exactly as before. No drawing (render.js, drawTools) and no input (game.js) here. Described in docs/STATIONS.md.

   A sim gets the tools with Hand.give(TheClass) and says where they can work with a property (getter) `hand`:
     mouth   { x0, x1, y }    the feed opening; y is its top edge (y grows downwards). The sledge reaches 26 px below it
     running true while the machine turns: then only the sledge (and the breaker) may be used, and only on what sticks up out of the mouth
     inside  (x, y) -> bool   is this point in the machine (there the pry bar and the chain ask for a machine that stands)
   and, where the simple answer of Hand.box is not good enough:
     solid (body) -> bool     steel that stops a tool · worker (x) -> { x, y } where he stands · reach mm · blow { x, y, r, low, x0 } foot of the breaker's boom,
     its reach, how deep, how far left · kg the hoist lifts · inMouth (b), sling: a block in the mouth whose top is below sling is too deep for a chain
     open (b): it sticks up in the feed opening: the chain may take it while the machine runs, as the sledge may hit it
     hang (b) -> y the underside of a hanging block · over (b) hangs over the mouth · free (b, 'pry' | 'chain' | 'sledge'): the tool has loosened it (let go of what held it)
     pick (x, y) -> body, top (x) -> { b, x, y, nx, ny }: where there is no physics world to ask · split (b, x, y): break it in the machine's own way · aside (b, L): it was set aside, do the books
   ============================================================ */
class HandTools {
  // the sledge comes down from above: first rock surface met at column x
  topHit(x) {
    if (this.hand.top) return this.hand.top(x);
    let best = null;
    const h = this.world.rayCast(x, -2500, x, 1300, s => (!!s.body.rock && !s.body.load && !this.onHook(s.body)) || this.hand.solid(s.body));
    if (h && h.shape.body.rock) best = { b: h.shape.body, x: h.x, y: h.y, nx: h.nx, ny: h.ny };
    else if (h) best = { b: null, x: h.x, y: h.y, nx: h.nx, ny: h.ny, steelHit: true };
    return best;
  }
  sledgeReach() { return (this.hand.reach || 1350) / this.mmpx; }
  workerPos(x) { return this.hand.worker(x); }
  sledgeCheck(x) {
    const tg = this.topHit(x);
    if (!tg) return { ok: false, why: 'none' };
    const wp = this.workerPos(x);
    if (Math.hypot(tg.x - wp.x, tg.y - wp.y) > this.sledgeReach()) return { ok: false, why: 'reach', tg };
    if (tg.y > this.hand.mouth.y + 26) return { ok: false, why: this.hand.running ? 'running' : 'deep', tg };
    return { ok: true, tg };
  }
  sledgeHit(x, charge) {
    this.tended = this.time;   // (he sees to it: Sim.heapStep)
    const c = this.sledgeCheck(x);
    if (!c.ok) { if (c.tg) this.emit('whoosh'); return c; }
    const tg = c.tg;
    const v = 6 + 6 * charge, E = 0.5 * 5 * v * v;           // 5 kg head, 6–12 m/s
    this.D.blows = (this.D.blows || 0) + 1;
    if (!tg.b) { this.emit('sledge', { x: tg.x, y: tg.y, E, onSteel: true }); return c; }
    const b = tg.b, r = b.rock;
    // impulse into the rock (momentum of the head, partly elastic)
    const J = 5 * v * 1.3 * 1000 / this.mmpx;
    b.applyImpulse(-tg.nx * J * 0.2, Math.abs(tg.ny) * J * 0.6 + J * 0.2, tg.x, tg.y);
    if (r.steel) { this.emit('sledge', { x: tg.x, y: tg.y, E, onSteel: true }); return c; }
    this.emit('sledge', { x: tg.x, y: tg.y, E, mat: r.mat.key });
    this.strike(b, tg.x, tg.y, E, 'sledge');
    return c;
  }
  // pedestal rock breaker: a chisel blow every 1/8 s at the boom tip
  breakerReach(x, y) { const B = this.hand.blow; return !!B && Math.hypot(x - B.x, y - B.y) < B.r && y < B.low && x > (B.x0 ?? -1e9); }
  breakerBlow(x, y) {
    this.tended = this.time;
    const E = this.up.breaker >= 2 ? 2000 : 900;
    const h = this.world.pointQuery(x, y + 4, s => !!s.body.rock && !this.onHook(s.body))[0] || this.world.pointQuery(x, y + 14, s => !!s.body.rock && !this.onHook(s.body))[0];
    this.emit('breaker', { x, y, hit: !!h });
    if (!h) { const st = this.world.pointQuery(x, y + 6, s => this.hand.solid(s.body))[0]; if (st) this.emit('sparks', { x, y }); return; }
    const b = h.body; b.applyImpulse(0, 25 * 1000 / this.mmpx, x, y);
    if (b.rock.steel) { this.emit('sparks', { x, y }); return; }
    this.strike(b, x, y, E, 'breaker');
  }
  // the stone under the point of a tool
  handPick(x, y) { if (this.hand.pick) return this.hand.pick(x, y); const q = (sh) => !!sh.body.rock && !this.onHook(sh.body), s = this.world.pointQuery(x, y, q)[0] || this.world.pointQuery(x, y + 10, q)[0]; return s ? s.body : null; }
  // pry bar and chain: spring-damper towards a target with a force limit
  pryStart(x, y) {
    const inCh = this.hand.inside(x, y);
    if (inCh && this.hand.running) return { ok: false, why: 'running' };
    const b = this.handPick(x, y); if (!b) return { ok: false, why: 'none' };
    const lp = b.toLocal(x, y);
    // a pry bar is a lever, not a crane: the tip bites where you put it and can only move a short
    // stroke (the bar turns over its fulcrum). The force is your weight on the handle times the lever.
    this.pry = { b, lx: lp.x, ly: lp.y, x0: x, y0: y, tx: x, ty: y, ax: x, ay: y, F: 0, fx: 0, fy: 0, side: 1 };
    this.emit('pry', { x, y });
    return { ok: true };
  }
  pryStep(dt) {
    const p = this.pry, b = p.b, mm = this.mmpx; if (this.hand.free && !p.free && (p.wt = (p.wt || 0) + dt) > 0.8) { p.free = true; this.hand.free(b, 'pry'); }
    const c = Math.cos(b.a), sn = Math.sin(b.a);
    const ax = b.x + p.lx * c - p.ly * sn, ay = b.y + p.lx * sn + p.ly * c;
    // stroke: the tip moves at most ~15 cm from where it bit, then you have to take a new bite
    const light = b.rock.mass < 25;   // a bucket tooth or a small stone you can just shove and flick along with the bar
    let dx = p.tx - p.x0, dy = p.ty - p.y0; const stroke = (light ? 700 : 150) / mm, dl = Math.hypot(dx, dy);
    if (dl > stroke) { dx *= stroke / dl; dy *= stroke / dl; }
    const gx = p.x0 + dx, gy = p.y0 + dy;
    // 1.6 m bar, bite ~12 cm from the fulcrum: ~13:1 on ~450 N of body weight → ~6 kN at the tip
    const Fmax = 6000 * 1000 / mm;
    const v = b.velAt(ax, ay);
    const vx = (gx - ax) * 8, vy = (gy - ay) * 8;
    let Fx = b.m * (vx - v.x) / 0.06, Fy = b.m * (vy - v.y) / 0.06 - (light ? b.m * this.g * 0.9 : 0);   // heavy stones get no help against gravity: only the lever
    const Fm = Math.hypot(Fx, Fy); if (Fm > Fmax) { Fx *= Fmax / Fm; Fy *= Fmax / Fm; }
    b.applyForce(Fx, Fy, ax, ay); b.wake();
    // the fulcrum: the bar rests on whatever touches the stone near the tip; a stone there is pushed the other way
    let best = null, bd = Infinity;
    for (const arb of b.touch) {
      const o = arb.A.body === b ? arb.B.body : arb.A.body; const q = arb.pts[0]; if (!q) continue;
      const d = (q.x - ax) ** 2 + (q.y - ay) ** 2; if (d < bd) { bd = d; best = { o, q }; }
    }
    if (best && best.o.rock && !best.o.dead && bd < (260 / mm) ** 2) { best.o.applyForce(-Fx * 0.6, -Fy * 0.6, best.q.x, best.q.y); best.o.wake(); }
    p.ax = ax; p.ay = ay; p.F = Math.hypot(Fx, Fy) / (1000 / mm); p.fx = Fx; p.fy = Fy;
    if (Math.abs(dx) > 2) p.side = dx > 0 ? 1 : -1;
    return { ax, ay };
  }
  // The chain and hoist: the block is slung and lifted well clear of the mouth, where it hangs on the hoist
  // until the operator decides: set it aside (steel goes in the scrap skip) or let it drop from where it hangs.
  // The hoist never lets go of a block by itself in mid-air.
  onHook(b) { return !!this.lift && this.lift.b === b; }
  hoistKg() { return this.hand.kg || 5000; }
  liftStart(x, y) {
    if (this.lift) return { ok: false, why: 'busy' };
    const b = this.handPick(x, y); if (this.hand.running && this.hand.inside(x, y) && !(b && this.hand.open && this.hand.open(b))) return { ok: false, why: 'running' };
    if (!b) return { ok: false, why: 'none' };
    // A chain has to go round the block: only a stone in the mouth, with its top free, can be slung.
    // Down in the chamber there is no room for a chain between the plates.
    const r = b.rock.rad || 30, top = b.y - r, inMouth = this.hand.inMouth(b);
    let why = inMouth && top > this.hand.sling ? 'deep' : ''; if (inMouth && !why) for (const o of this.rocks) { if (o === b || !o.rock || o.rock.passed) continue; const orr = o.rock.rad || 20; if (o.y < b.y - r * 0.4 && Math.abs(o.x - b.x) < r * 0.8 + orr * 0.5 && o.y + orr > top - 4) { why = 'covered'; break; } }
    // no room for a chain round it: then a hole is drilled where he points, a bolt with an eye goes in, and the hook takes the eye (Ørjan, 1.1.2027). In a machine that stands, in a stone big enough to hold a bolt
    const bolt = why && !this.hand.running && !b.rock.steel && !b.rock.mat.soil && b.rock.De >= HandTools.BOLT_MM; if (why && !bolt) return { ok: false, why };
    // the hoist (on the loader) has a rated load: a heavier block is not even tried
    if (b.rock.mass > this.hoistKg() * 0.95) return { ok: false, why: 'heavy', kg: b.rock.mass, cap: this.hoistKg() };
    if (this.hand.free) this.hand.free(b, 'chain');
    // slung round the middle: it comes up level and hangs steady under the hook
    const e = this.liftExt(b);
    this.lift = { b, lx: 0, ly: 0, hx: b.x, ax: b.x, ay: b.y + e.hi, t: 0, ph: 'up', x0: b.x, y0: b.y, ty: b.y, line: this.hand.hang(b), best: b.y, stuckT: 0, slackT: 0, hangT: 0 };
    if (bolt) { const q = b.toLocal(x, y); Object.assign(this.lift, { bolt: { x: q.x, y: q.y }, ph: 'drill', hx: x }); }
    this.liftHook();
    this.emit('chain');
    return { ok: true, bolt: !!bolt };
  }
  // how far the block reaches above (hi < 0) and below (lo > 0) its centre, as it lies now
  liftExt(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a); let hi = 0, lo = 0;
    for (const q of b.rock.poly) { const dy = q.x * s + q.y * c; if (dy < hi) hi = dy; if (dy > lo) lo = dy; }
    return { hi, lo };
  }
  boltAt() { const L = this.lift, b = L.b, c = Math.cos(b.a), s = Math.sin(b.a); return { x: b.x + L.bolt.x * c - L.bolt.y * s, y: b.y + L.bolt.x * s + L.bolt.y * c }; }
  liftHook() { const L = this.lift, b = L.b; if (L.bolt) { const p = this.boltAt(); L.ax = p.x; L.ay = p.y - 70 / this.mmpx; return; } const e = this.liftExt(b); L.ax = b.x; L.ay = b.y + e.hi - Math.max(18, (b.rock.rad || 30) * 0.45); }
  // what has to be in sight while a block goes up: the hook and the block where it will hang, and the mouth under it
  liftBox() {
    const L = this.lift, b = L.b, e = this.liftExt(b), r = b.rock.rad || 30, sling = Math.max(18, r * 0.45);
    const hangY = L.line - e.lo, y = Math.min(b.y, hangY);
    return { x0: b.x - r - 20, x1: b.x + r + 20, y0: y + e.hi - sling - 40, y1: Math.max(b.y + e.lo, this.hand.mouth.y) + 30 };
  }
  liftOverMouth() { const L = this.lift; return !!L && this.hand.over(L.b); }
  // the block hangs clear (its underside above the mouth and the feeder)
  liftClear() { const L = this.lift; return !!L && L.b.y + this.liftExt(L.b).lo <= L.line + 12; }
  // set the hanging block aside (steel: into the scrap skip). Only once it hangs clear.
  liftRemove() {
    const L = this.lift; if (!L || (L.ph !== 'hang' && !this.liftClear())) return false;
    const b = L.b; this.removeRock(b); this.lift = null;
    this.hand.aside(b, L);
    return true;
  }
  // let the block drop from where it hangs: the hook opens and it falls back into the plant (the jaw may run)
  liftLower() {
    const L = this.lift; if (!L || L.ph !== 'hang') return { ok: false, why: 'none' };
    const b = L.b; this.lift = null; b.wake();
    this.emit('drop', { x: b.x, y: b.y });
    return { ok: true };
  }
  // a crusher start is refused while a block is on its way up over the mouth
  liftBusy() { const L = this.lift; return !!L && L.ph !== 'hang' && this.liftOverMouth(); }
  // the shift ends with a block on the hoist: a block hanging clear is set aside, one still in the mouth is let go
  liftResolve() {
    const L = this.lift; if (!L) return null;
    if (L.b.rock && !L.b.dead && this.rocks.includes(L.b) && (L.ph === 'hang' || this.liftClear())) { const st = L.b.rock.steel; this.liftRemove(); return st ? 'scrap' : 'setAside'; }
    this.lift = null; return 'released';
  }
  liftStep(dt) {
    const L = this.lift, b = L.b, mm = this.mmpx; L.t += dt;
    const cap = this.hoistKg() * 9.81 * 1000 / mm;
    const e = this.liftExt(b), hangY = L.line - e.lo;
    let vmax = 300 / mm;
    if (L.ph === 'drill') {   // the hole and the bolt: a while with the rock drill, and nothing is lifted yet
      if (this.hand.running) { this.lift = null; return; }
      const p = this.boltAt(); L.hx = p.x; if ((L.dust = (L.dust || 0) - dt) <= 0) { L.dust = 0.28; this.emit('grind', { x: p.x, y: p.y, mass: 0.3 }); this.emit('dust', { x: p.x, y: p.y, amount: 0.25, mat: b.rock.mat.key }); }
      if (L.t > HandTools.BOLT_S) { L.ph = 'up'; L.best = b.y; L.stuckT = 0; this.emit('chain'); } this.liftHook(); return;
    }
    if (L.ph === 'up') {
      L.ty = hangY;
      if (b.y < L.best - 20 / mm) { L.best = b.y; L.stuckT = 0; } else L.stuckT += dt;
      // a block that will not come (caught on the teeth, wedged between the plates): the hoist takes up more
      // and more of its rated load, and eases off again as soon as the block moves
      L.boost = b.vy > -vmax * 0.3 && b.y - hangY > 10 ? Math.min(cap, (L.boost || 0) + cap * 0.35 * dt) : (L.boost || 0) * 0.8;
      if (this.liftClear() && Math.abs(b.vy) < 60 / mm && b.y - hangY < 8) { L.ph = 'hang'; L.hangT = 0; this.emit('hang', { x: b.x, y: b.y }); }
      else if (L.stuckT > 5) { this.lift = null; this.emit('liftStuck', { x: b.x, y: b.y }); return; }   // wedged fast: the chain is taken off again
    } else if (L.ph === 'hang') {
      L.hangT += dt; L.ty = hangY; b.w *= 0.9;
    }
    // slung round the middle a long slab comes to hang level as soon as it is out of the opening (Hand.box; the jaw's blocks hang as they came up)
    if (this.hand.level && !L.bolt && (L.ph === 'hang' || b.y + e.lo < this.hand.mouth.y)) {
      if (L.axis === undefined) { let xx = 0, yy = 0, xy = 0; for (const q of b.rock.poly) { xx += q.x * q.x; yy += q.y * q.y; xy += q.x * q.y; } L.axis = Math.atan2(2 * xy, xx - yy) / 2; }
      const d = b.a + L.axis; b.w = clamp(-Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2 * 3, -1.2, 1.2);
    }
    if (L.ph !== 'up') L.boost = 0;
    if (L.bolt) { const p = this.boltAt(); this.springTo(b, L.bolt.x, L.bolt.y, L.hx, L.ty + p.y - b.y, cap, 3, vmax, L.boost || 0); }   // (it hangs in the bolt, and tips the way its weight wants)
    else this.springTo(b, 0, 0, L.hx, L.ty, cap, 3, vmax, L.boost || 0);
    this.liftHook();
  }
  springTo(b, lx, ly, tx, ty, Fmax, k, vmax, pull = 0) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    const ax = b.x + lx * c - ly * s, ay = b.y + lx * s + ly * c;
    let dvx = (tx - ax) * k, dvy = (ty - ay) * k; const dl = Math.hypot(dvx, dvy); if (dl > vmax) { dvx *= vmax / dl; dvy *= vmax / dl; }
    const v = b.velAt(ax, ay);
    let Fx = b.m * (dvx - v.x) / 0.05, Fy = Math.min(0, b.m * (dvy - v.y) / 0.05 - b.m * this.g - pull);
    const Fm = Math.hypot(Fx, Fy); if (Fm > Fmax) { Fx *= Fmax / Fm; Fy *= Fmax / Fm; }
    b.applyForce(Fx, Fy, ax, ay);
    b.w *= 0.96;
    return { ax, ay };
  }
  // the pry bar and the chain pull before the world moves. The jaw calls it in its own step; for the others game.js does, before step()
  handStep(dt) {
    if (this.pry) {
      const p = this.pry;
      if (!p.b.rock || p.b.dead) this.pry = null;
      else {
        const r = this.pryStep(dt);
        if (this.hand.running && this.hand.inside(r.ax, r.ay)) { this.pry = null; this.emit('deny', { why: 'pry' }); }
      }
    }
    if (this.lift) {
      const L = this.lift;
      if (!L.b.rock || L.b.dead || !this.rocks.includes(L.b)) this.lift = null;
      else this.liftStep(dt);
    }
  }
  // blows on a stone of a machine that does not have the jaw's own way of cracking (sim.js strike): the same energy is needed, then it splits
  strike(b, x, y, E, kind) {
    if (b.dead) return 'none'; const r = b.rock, need = Rocks.hpJ(r.mat, r.De); r.handJ = (r.handJ || 0) + E * (kind === 'breaker' ? 0.85 : 0.7); r.crushT = Math.max(r.crushT || 0, Math.min(0.9, r.handJ / need));
    if (r.handJ < need) { this.emit('chip', { x, y, size: 40, mass: 1, mat: r.mat.key }); return 'hit'; }
    if (this.hand.free) this.hand.free(b, 'sledge'); if (this.hand.split) this.hand.split(b, x, y); else this.handSplit(b, x, y);
    this.emit('split', { x, y, size: r.De, mass: r.mass, mat: r.mat.key }); return 'split';
  }
  // in two or three pieces from the point of the blow; together they weigh what the block did
  handSplit(b, x, y) {
    const r = b.rock, p = b.toLocal(x, y), R = r.rad, t = Math.atan2(p.y, p.x) + 1.4, seeds = [[Math.cos(t) * R * 0.4, Math.sin(t) * R * 0.4], [-Math.cos(t) * R * 0.4, -Math.sin(t) * R * 0.4]]; if (R > 60) seeds.push([-p.x * 0.5, -p.y * 0.5]);
    const cells = Rocks.voronoiCells(r.poly, seeds.map(([a, c]) => ({ x: a, y: c }))); if (cells.length < 2) return;
    if (this.pieces) { this.pieces(b, cells, { x, y }, r.mass * 0.03); return; }   // (the machine's own way: small ones become grains, the weight is shared out exactly)
    const c = Math.cos(b.a), s = Math.sin(b.a), v = [b.vx, b.vy], a = b.a; this.removeRock(b);
    for (const q of cells) { const m = Poly.centroid(q), nb = this.addRock(q.map(k => ({ x: k.x - m.x, y: k.y - m.y, f: k.f })), b.x + m.x * c - m.y * s, b.y + m.x * s + m.y * c, a, r.mat, { tex: r.tex, tox: (r.tox || 0) + m.x, toy: (r.toy || 0) + m.y, thick: r.th }); if (nb) { nb.vx = v[0]; nb.vy = v[1]; } }
  }
}
HandTools.BOLT_MM = 200; HandTools.BOLT_S = 4;   // the smallest stone a lifting bolt goes into; seconds to drill it (about ten minutes of the shift)
const Hand = {
  // the tools for every sim of this class; what the class has itself is left alone (the jaw: strike)
  give(C) { const P = C.prototype || C, T = HandTools.prototype; for (const k of Object.getOwnPropertyNames(T)) if (k !== 'constructor' && !(k in P)) Object.defineProperty(P, k, Object.getOwnPropertyDescriptor(T, k)); return C; },
  // a complete `hand` from the opening and the depth: o has mouth { x0, x1, y } and bot (y of the bottom of the chamber), and whatever should be different
  box(sim, o) {
    const M = o.mouth, H = {
      level: true,
      solid: (b) => !b.rock && !/^(feed|feeder|chute|belt)$/.test(b.tag || ''), worker: () => ({ x: M.x0 - 80, y: M.y - 60 }), reach: 2600, blow: { x: M.x1 + 330, y: M.y - 60, r: 700, low: M.y + (o.bot - M.y) * 0.38 },
      get running() { return sim.m.state === 'run'; }, inside: (x, y) => x > M.x0 - 20 && x < M.x1 + 20 && y > M.y + 20 && y < o.bot + 20, kg: 5000, inMouth: (b) => b.x > M.x0 - 30 && b.x < M.x1 + 30 && b.y > M.y - 40, sling: M.y + (o.bot - M.y) * 0.28,
      open: (b) => b.y - b.rock.rad * 0.7 < M.y + 26, over: (b) => b.x + b.rock.rad > M.x0 && b.x - b.rock.rad < M.x1, hang: () => M.y - 130,
      aside(b, L) { const B = sim.bal; if (B) { if (b.rock.steel) B.steelOut++; else B.out += b.rock.mass; } sim.emit(b.rock.steel ? 'scrap' : 'setAside', { x: L.ax, y: L.ay, hoist: true }); }
    };
    return Object.defineProperties(H, Object.getOwnPropertyDescriptors(o));
  }
};
