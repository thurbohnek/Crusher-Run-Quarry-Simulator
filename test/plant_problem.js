// node test/plant_problem.js: what docs/PLANT.md asks of the cone and the gyratory: a problem made on arrival is real, can be put right by hand and goes
// away by itself, settle() gives a full and running machine at once
const L = require('./load'), fs = require('fs'), X = require('./plant_load')(), { ConeSim, GyrSim, MATS } = X, DT = 1 / 120; void L; void fs;
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const err = (s) => Math.abs(s.bal.in - s.bal.out - s.inside()) / Math.max(1, s.bal.in), run = (s, secs, f) => { let i = 0; for (; i < secs * 120; i++) { if (f && f(s, i * DT)) break; s.step(DT); s.fx.length = 0; } return i * DT; };
const mats = [[MATS.gneis, 0.5], [MATS.granitt, 0.3], [MATS.skifer, 0.2]], M = [];
for (const size of [0, 1, 2]) M.push(['Cone ' + [800, 1200, 1800][size], (o) => new ConeSim({ size, mats, ...o }), 'slab', 'vsi']); M.push(['Gyratory', (o) => new GyrSim({ mats, ...o }), 'bridge', 'sizer']);
for (const [n, mk, jam, under] of M) for (const seed of (process.argv[2] || '7,11,23').split(',').map(Number)) if (n.includes(process.argv[3] || '')) {
  const N = `${n} seed ${seed}: `, inside = (s) => s.rocks.filter(b => s.world.pointQuery(b.x, b.y, z => !z.body.rock).length).length;
  { const s = mk({ seed }); let t = 0; for (let k = 0; k < 3; k++) { const q = mk({ seed: seed + k }), t0 = process.hrtime.bigint(); q.settle(); t = Math.max(t, Number(process.hrtime.bigint() - t0) / 1e6); }
    s.settle(); const lv = s.level, k = s.rocks.length; s.settle(); ok(lv > 0.55 && s.level < 1.02 && err(s) < 1e-9 && s.m.state === 'run' && !s.problem, `${N}settle: level ${lv.toFixed(2)}, ${k} stones, twice adds ${s.rocks.length - k}, at most ${t.toFixed(0)} ms`);
    let lo = 9, mats2 = new Set(); run(s, 20, (s) => { lo = Math.min(lo, s.level); for (const b of s.rocks) mats2.add(b.rock.mat.key); }); ok(lo > 0.3 && s.m.state === 'run' && s.tphNow > 50 && err(s) < 1e-6, `${N}goes on running after settle (lowest level ${lo.toFixed(2)}, ${s.tphNow.toFixed(0)} t/h, good ${s.good.toFixed(2)}, ${mats2.size} kinds of rock)`); }
  { const s = mk({ seed }); s.settle(); s.cause(jam); const p = s.problem; ok(p && p.kind === jam && isFinite(p.x + p.y) && typeof p.text === 'string' && err(s) < 1e-9, `${N}cause ${jam}: there at once`);
    s.step(DT); let was = 1; run(s, 1.5, (s) => { if (!s.problem) was = 0; }); const held = !!was; let t = 0; if (s.jam) { s.tap(s.jam.b.x, s.jam.b.y, 'down'); t = run(s, 8, (s) => { s.tap(0, 0, 'hold'); return !s.problem; }); s.tap(0, 0, 'up'); } ok(held && !s.problem && t < 5, `${N}it stays until a finger is held on it for ${t.toFixed(1)} s`); run(s, 25); ok(err(s) < 1e-6 && s.m.state === 'run' && !inside(s), `${N}runs on, no kilo lost`); }
  { const s = mk({ seed }); s.settle(); s.cause(jam); const t = run(s, 60, (s) => !s.problem); ok(t < 45, `${N}${jam} left alone: the crew has it after ${t.toFixed(0)} s`); }
  { const s = mk({ seed }); s.settle(); s.cause('trip'); ok(s.problem && s.problem.kind === 'trip' && s.m.state === 'trip', `${N}cause trip`); s.clear(); run(s, 8, (s) => { if (s.m.state === 'stop' && !(s.clearing > 0)) s.start(); }); run(s, 20); ok(!(s.problem && s.problem.kind === 'trip') && s.m.state === 'run' && s.m.w > 0.85 * s.m.w0 && err(s) < 1e-6, `${N}cleared, started, running`); }
  { const s = mk({ seed }); s.settle(); s.cause('steel'); const p = s.problem; ok(p && p.kind === 'steel', `${N}cause steel`); const t = run(s, 60, (s) => !s.problem); run(s, 90, (s) => s.bal.steelOut); ok(t > 0.4 && t < 45 && s.bal.steelOut === 1 && s.m.state === 'run' && err(s) < 1e-6, `${N}steel is through after ${t.toFixed(1)} s`); }
  { const s = mk({ seed }); s.settle(); s.cause('worn'); const p = s.problem; s.reline(); ok(p && p.kind === 'worn' && !s.problem && s.wear === 0, `${N}worn: new liners end it`); }
  { const s = mk({ seed }); for (const k of [jam, 'steel', 'trip', 'worn']) { s.cause(k); s.settle(); } ok(!s.problem && s.m.state === 'run' && err(s) < 1e-9, `${N}settle puts everything right`); }
}
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
