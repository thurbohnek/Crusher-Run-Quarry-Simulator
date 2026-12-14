// QA: the chain and hoist (tool "Chain · lift out"). The chain never makes a block disappear by itself:
// it lifts the block well clear of the mouth and holds it there until the operator sets it aside (steel: scrap)
// or lowers it back. node test/qa_chain.js
// Checks: hangs high and steady for a long time · set aside counted once · lower puts it back gently, not counted ·
// never lowered into a running jaw (start while hanging / while lowering) · shift end and checkpoint accounting ·
// one lift at a time · hoist capacity · steel · the block removed by other means · hammer and breaker ignore it.
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Sim, MATS, Machine, Rocks } = L; const G = Machine.G;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };

const SZ = [380, 500, 650, 800];
// a stopped plant (flywheel at rest) with one block sitting in the mouth
function setup(tier, o = {}) {
  const s = new Sim({ tier, css: 80, up: { loader: o.loader ?? 1 } }, { seed: o.seed || 1 });
  s.m.state = 'stop'; s.m.w = 0;
  const mat = o.mat || MATS.gneis;
  const poly = mat.steel ? Rocks.genSteelPoly(s.rng, s.mmpx) : Rocks.genBlockPoly((o.mm || SZ[tier]) / 2 / s.mmpx, mat, s.rng, 0);
  const b = s.addRock(poly, (G.FX + 300) / 2, G.TOP + 30, 0, mat);
  s.step(1 / 2000);
  return { s, b };
}
const run = (s, sec, fn) => { for (let i = 0; i < Math.round(sec * 120); i++) { s.step(1 / 120); if (fn && fn() === false) break; } };
const evs = (s) => { const out = []; s.on((t) => out.push(t)); return out; };
const fxLog = (s) => { const log = []; const st = s.step.bind(s); s.step = (dt) => { st(dt); for (const e of s.fx) if (!e._q) { e._q = 1; log.push(e.t); } }; return log; };
const hang = (s) => { let t = 0; run(s, 15, () => { t += 1 / 120; return !(s.lift && s.lift.ph === 'hang'); }); return t; };

// 1. lift → it hangs high, clear of the mouth and the feeder, and stays there (not removed) for 30 s
for (const tier of [0, 1, 2, 3]) {
  const { s, b } = setup(tier); const fx = fxLog(s);
  const r = s.liftStart(b.x, b.y);
  ok(r.ok, `tier ${tier}: a block in the mouth can be slung (${JSON.stringify(r)})`);
  let upV = 0, t = 0; run(s, 15, () => { t += 1 / 120; upV = Math.max(upV, Math.hypot(b.vx, b.vy) * s.mmpx); return !(s.lift && s.lift.ph === 'hang'); });
  ok(upV < 600, `tier ${tier}: lifted steadily (max ${upV.toFixed(0)} mm/s)`);
  ok(s.lift && s.lift.ph === 'hang' && fx.includes('hang'), `tier ${tier}: it reaches the hanging height (${t.toFixed(1)} s)`);
  const under = () => b.y + s.liftExt(b).lo;
  ok(under() < G.PLAT_L - 90 && under() < G.FEED.y0 - 150, `tier ${tier}: its underside hangs well clear of the platform, mouth and feeder (${under().toFixed(0)} px, mouth top ${G.TOP})`);
  run(s, 2);   // the last few millimetres of the hoist's approach
  let y0 = b.y, x0 = b.x, maxV = 0, maxW = 0, minY = Infinity, maxY = -Infinity;
  run(s, 30, () => { maxV = Math.max(maxV, Math.hypot(b.vx, b.vy) * s.mmpx); maxW = Math.max(maxW, Math.abs(b.w)); minY = Math.min(minY, b.y); maxY = Math.max(maxY, b.y); });
  ok(s.rocks.includes(b) && s.lift && s.lift.b === b && s.lift.ph === 'hang', `tier ${tier}: still on the hook after 30 s, not removed`);
  ok((maxY - minY) * s.mmpx < 15 && Math.abs(b.x - x0) * s.mmpx < 15 && maxV < 30 && maxW < 0.05, `tier ${tier}: hangs steady (moved ${((maxY - minY) * s.mmpx).toFixed(1)} mm, max ${maxV.toFixed(1)} mm/s, spin ${maxW.toFixed(3)})`);
  ok(s.D.rejectT === 0 && s.D.scrap === 0 && !fx.includes('setAside'), `tier ${tier}: nothing counted while it hangs`);
  ok(s.lift.ay < b.y + s.liftExt(b).hi, `tier ${tier}: the hook sits above the block`);
  void y0;
}

// 2. set aside: removed and counted once
{
  const { s, b } = setup(1); const fx = fxLog(s); s.liftStart(b.x, b.y);
  ok(!s.liftRemove(), 'set aside is refused while the block is still in the mouth');
  hang(s);
  const want = b.rock.mass * s.TLm / 1000;
  ok(s.liftRemove() === true, 'set aside once it hangs');
  ok(!s.rocks.includes(b) && !s.lift, 'the block is gone from the plant and the hook is free');
  ok(Math.abs(s.D.rejectT - want) < 1e-9 && s.D.scrap === 0, `counted once as set aside (${s.D.rejectT.toFixed(3)} t)`);
  ok(s.liftRemove() === false && s.liftResolve() === null, 'a second tap does nothing');
  run(s, 3);
  ok(Math.abs(s.D.rejectT - want) < 1e-9 && fx.filter(t => t === 'setAside').length === 1, 'still counted once after the next steps (one setAside event)');
}

// 3. lower: slowly back into the plant, released resting, not counted
for (const tier of [0, 1, 2, 3]) {
  const { s, b } = setup(tier); const fx = fxLog(s); s.liftStart(b.x, b.y); const y0 = b.y; hang(s); run(s, 2);
  s.liftBoxX = s.lift.x0; const r = s.liftLower();
  ok(r.ok && s.lift.ph === 'down', `tier ${tier}: lowering starts`);
  let maxV = 0, t = 0;
  run(s, 45, () => { maxV = Math.max(maxV, Math.hypot(b.vx, b.vy) * s.mmpx); t += 1 / 120; return !!s.lift; });
  ok(!s.lift && fx.includes('lowered'), `tier ${tier}: set down and unhooked after ${t.toFixed(1)} s`);
  ok(s.rocks.includes(b) && !b.dead, `tier ${tier}: the block is back in the plant`);
  const und = b.y + s.liftExt(b).lo;
  ok(und > G.TOP - 40 && Math.abs(b.x - s.liftBoxX) < 120, `tier ${tier}: back down where it came from (underside ${und.toFixed(0)} px, mouth top ${G.TOP}; centre was ${y0.toFixed(0)})`);
  ok(maxV < 400, `tier ${tier}: lowered gently (max ${maxV.toFixed(0)} mm/s)`);
  let after = 0; run(s, 1, () => { after = Math.max(after, Math.hypot(b.vx, b.vy) * s.mmpx); });
  ok(after < 1500, `tier ${tier}: no jump after the release (max ${after.toFixed(0)} mm/s)`);
  ok(s.D.rejectT === 0 && s.D.scrap === 0, `tier ${tier}: lowering counts nothing`);
}

// 4. the crusher started while a block hangs: it stays on the hook, and it is never lowered into the running jaw
{
  const { s, b } = setup(1); const fx = fxLog(s); s.liftStart(b.x, b.y);
  run(s, 0.5);
  ok(s.lift.ph === 'up' && s.liftBusy() && s.start() === false && s.m.state === 'stop', 'Start is refused while the block is still on its way up over the mouth');
  hang(s);
  ok(s.start() === true && s.m.state === 'run', 'with the block hanging clear the crusher may start');
  run(s, 10);
  ok(s.lift && s.lift.ph === 'hang' && s.rocks.includes(b), 'it keeps hanging while the jaw runs');
  const r = s.liftLower();
  ok(!r.ok && r.why === 'running' && s.lift.ph === 'hang', 'Lower is refused while the jaw runs');
  s.stop(); s.m.w = 0;
  ok(s.liftLower().ok, 'after a stop it can be lowered');
  run(s, 1);
  ok(s.lift && s.lift.ph === 'down' && s.start() === false && s.m.state === 'stop', 'Start is refused while it is being lowered');
  // someone gets the jaw running anyway (e.g. a trip reset): the hoist takes the block back up
  s.m.state = 'run'; run(s, 0.1);
  ok(s.lift && s.lift.ph === 'up' && fx.includes('liftHold'), 'the jaw runs while lowering: the hoist lifts it again');
  hang(s);
  ok(s.lift && s.lift.ph === 'hang', 'and it hangs clear again');
  s.m.state = 'clearing';
  ok(s.liftLower().why === 'clearing', 'Lower waits while the chamber is being cleared');
}

// 5. shift end with a block on the hook: settled once, never lost or counted twice
{
  const { s, b } = setup(1); s.D.fedT = 50; s.liftStart(b.x, b.y); hang(s);
  const kg = b.rock.mass * s.TLm / 1000, left0 = s.leftNow();
  ok(left0 >= kg - 1e-9, 'checkpoint while it hangs: the block counts as rock still in the plant (leftNow)');
  ok(s.liftResolve() === 'setAside' && !s.lift && !s.rocks.includes(b), 'shift end: a hanging block is set aside');
  ok(Math.abs(s.D.rejectT - kg) < 1e-9 && Math.abs(s.leftNow() - (left0 - kg)) < 1e-9, 'counted once: as set aside, and no longer as rock left in the plant');
  s.flushTransit();
  ok(Math.abs(s.D.rejectT - kg) < 1e-9 && s.liftResolve() === null, 'settling again changes nothing');
  // still in the mouth when the shift ends: let go, it stays in the plant (tomorrow's rock)
  const u = setup(1); u.s.D.fedT = 50; u.s.liftStart(u.b.x, u.b.y); run(u.s, 0.2);
  ok(u.s.liftResolve() === 'released' && !u.s.lift && u.s.rocks.includes(u.b) && u.s.D.rejectT === 0, 'shift end with the block still in the mouth: let go, it stays in the plant');
}

// 6. steel: lifted out it goes in the scrap skip (counted once)
{
  const { s, b } = setup(1, { mat: MATS.steel });
  ok(s.liftStart(b.x, b.y).ok, 'a bucket tooth in the mouth can be slung');
  hang(s); const fx = fxLog(s);
  ok(s.lift && s.lift.ph === 'hang', 'the steel hangs on the hoist');
  ok(s.liftRemove() && s.D.scrap === 1 && s.D.rejectT === 0 && s.fx.filter(e => e.t === 'scrap' && e.hoist).length === 1, 'remove = scrap, counted once');
  run(s, 2); ok(s.D.scrap === 1 && fx.filter(t => t === 'scrap').length <= 1, 'and only once');
  const v = setup(1, { mat: MATS.steel, seed: 3 }); v.s.liftStart(v.b.x, v.b.y); hang(v.s);
  ok(v.s.liftResolve() === 'scrap' && v.s.D.scrap === 1, 'shift end with steel on the hook: scrapped once');
}

// 7. one lift at a time; the hoist's rated load
{
  const { s, b } = setup(1); s.liftStart(b.x, b.y);
  const o = s.addRock(Rocks.genBlockPoly(200 / s.mmpx, MATS.gneis, s.rng, 0), 1500, 120, 0, MATS.gneis); s.step(1 / 2000);
  ok(s.liftStart(o.x, o.y).why === 'busy' && s.lift.b === b, 'a second lift is refused while the hoist holds a block');
  const h = setup(0, { loader: 0, mm: 1400 });
  const r = h.s.liftStart(h.b.x, h.b.y);
  ok(h.b.rock.mass > 2850 ? r.why === 'heavy' && !h.s.lift : r.ok, `too heavy for the hoist is refused (${Math.round(h.b.rock.mass)} kg, rated ${h.s.hoistKg()} kg: ${r.why || 'ok'})`);
  ok(h.s.hoistKg() === 3000 && setup(0, { loader: 2 }).s.hoistKg() === 9000, 'the rated load follows the loader');
}

// 8. the block broken or removed by other means while it hangs; the hammer and breaker do not hit it
{
  const { s, b } = setup(1); s.liftStart(b.x, b.y); hang(s);
  const tg = s.topHit(b.x);
  ok(!tg || tg.b !== b, 'the sledge aims past the block on the hook');
  s.up.breaker = 1; const rej0 = s.D.rejectT; s.breakerBlow(b.x, b.y); s.up.breaker = 0;
  ok(s.rocks.includes(b) && s.lift && s.lift.b === b && b.rock.dmg === 0, 'the breaker does not hit the block on the hook');
  ok(s.pryStart(b.x, b.y).ok === false || (s.pry && s.pry.b !== b), 'the pry bar does not grab the block on the hook');
  s.pry = null;
  s.removeRock(b); run(s, 0.1);
  ok(!s.lift && s.D.rejectT === rej0 && s.liftResolve() === null, 'removed by other means: the hook is freed, nothing counted');
}

// 9. wedged fast: the chain is taken off again (with a message), the block stays
{
  const { s, b } = setup(1); const fx = fxLog(s); s.liftStart(b.x, b.y); run(s, 0.1);
  s.lift.stuckT = 5.1; s.lift.best = -1e9; run(s, 0.05);
  ok(!s.lift && fx.includes('liftStuck') && s.rocks.includes(b), 'no progress for 5 s: the chain is taken off, the block stays');
}
void evs;
console.log(fail ? fail + ' FAILED' : 'all ok');
process.exit(fail ? 1 : 0);
