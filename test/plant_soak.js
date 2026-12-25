// node test/plant_soak.js [quick|full] [cone|gyr]: the cones and the gyratory without a screen, for a long time: every kilo followed, no stone in
// the steel or out of the machine, nothing stuck, AUTO without trips, a trip can always be cleared, settings survive a damaged save, time per step
const X = require('./plant_load')(), { ConeSim, GyrSim, CONES, CG, GG } = X, how = process.argv[2] || 'quick', only = process.argv[3] || '', full = how === 'full', DT = 1 / 120;
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; }, seeds = full ? [7, 11, 23] : [7];
function run(s, secs, f) {
  const r = { s, bal: 0, inSteel: 0, away: 0, hang: 0, load: 0, lvl: 0, good: 0, n: 0, bod: 0, trips: 0, idle: 0, idleMax: 0, tph: 0, ts: [] }, gyr = s.isPlant === 'gyr'; s.on(t => { if (t === 'trip') { r.trips++; r.why = s.m.why; } });
  for (let i = 0; i < secs * 120; i++) {
    if (f) f(s, i * DT, r); const t0 = process.hrtime.bigint(); s.step(DT); r.ts.push(Number(process.hrtime.bigint() - t0) / 1e6); s.fx.length = 0;
    if (i % 60 === 0) { r.bal = Math.max(r.bal, Math.abs(s.bal.in - s.bal.out - s.inside()) / Math.max(1, s.bal.in)); r.idle = s.tphNow < 5 ? r.idle + 0.5 : 0; if (i > 1800) r.idleMax = Math.max(r.idleMax, r.idle); }
    if (i % 12 === 0) for (const b of s.rocks) {
      const q = b.rock; q._in = s.world.pointQuery(b.x, b.y, z => !z.body.rock).length ? (q._in || 0) + 1 : 0; if (q._in === 12) r.inSteel++; if (!isFinite(b.x + b.y + b.a) || Math.abs(b.x) > (gyr ? 1100 : 1500) || b.y > 1100) r.away++;
      const low = gyr ? 60 : -130; if (b.y < low || q.jam || s.m.state !== 'run' || s.m.w < 0.8 * s.m.w0) { q._y = b.y; q._t = s.time; } else if (q._y === undefined || b.y > q._y + 12) { q._y = b.y; q._t = s.time; } else if (s.time - q._t > 14) { r.hang++; q._t = s.time; }
    }
    if (i > 1800) { r.load += s.load; r.lvl += s.level; r.good += s.good; r.tph += s.tphNow; r.n++; r.bod = Math.max(r.bod, s.rocks.length); }
  }
  for (const k of ['load', 'lvl', 'good', 'tph']) r[k] /= Math.max(1, r.n); r.ts.sort((a, b) => a - b); r.ms = r.ts.reduce((a, b) => a + b, 0) / r.ts.length; r.p50 = r.ts[r.ts.length >> 1]; r.p95 = r.ts[Math.floor(r.ts.length * 0.95)]; r.ts = 0; return r;
}
const say = (n, r) => console.log(`     ${n}: ${r.tph.toFixed(0)} t/h, level ${r.lvl.toFixed(2)}, load ${r.load.toFixed(2)}, good ${r.good.toFixed(2)}, D80 ${(r.s.sizeAt(0.8) || 0).toFixed(0)} mm, stones ${r.bod}, step ${r.ms.toFixed(2)} ms (median ${r.p50.toFixed(2)}, 95 % ${r.p95.toFixed(2)}), ${JSON.stringify(r.s.D)}`);
const base = (n, r) => { say(n, r); ok(r.bal < 1e-6, n + ': mass balance, worst error ' + r.bal.toExponential(1) + ' of what went in'); ok(!r.inSteel, n + ': no stone in the steel (' + r.inSteel + ')'); ok(!r.away, n + ': no stone out of the machine (' + r.away + ')'); ok(!r.hang, n + ': no stone hangs over 14 s (' + r.hang + ')'); ok(r.p50 < 2.5, n + ': median step under 2.5 ms'); };
// overfed and far too tight until it trips, then cleared and started; and once more
const abuse = (n, s) => {
  let st = 0, t0 = 0, ups = 0; const r = run(s, full ? 260 : 220, (s, t) => {
    const M = s.m; if (st === 0) { s.set.auto = false; s.set.tph = s.tier.tph[1]; s.setCss(s.tier.css[0]); if (s.isPlant === 'cone') s.level = Math.min(s.level, 1); if (M.state === 'trip') { st = 1; t0 = t; } else if (t - t0 > 40) { M.heat = 1.1; } }
    else if (st === 1 && t > t0 + 1) { s.clear(); s.setCss(s.tier.cssStd); s.set.auto = true; st = 2; t0 = t; }
    else if (st === 2) { if (M.state === 'trip') { st = 1; t0 = t; } else if (M.state === 'stop' && !(s.clearing > 0)) s.start(); else if (M.state === 'run' && t > t0 + 45) { ups++; st = ups < 2 ? 0 : 3; t0 = t; } }
  }); base(n + ', tripped on purpose', r); ok(r.trips >= 2 || ups >= 1, `${n}: tripped ${r.trips} times (${r.why}) and came back ${ups} times`); ok(s.m.state === 'run' && s.m.w > 0.85 * s.m.w0, n + ': runs at the end');
};
const stopStart = (n, s) => { const r = run(s, 60, (s, t) => { if (Math.abs(t - 20) < DT / 2) s.stop(); if (Math.abs(t - 32) < DT / 2) s.start(); if (s.m.state === 'trip') { s.clear(); s._c = 1; } if (s._c && s.m.state === 'stop' && !(s.clearing > 0)) { s.start(); s._c = 0; } }); ok(s.m.state === 'run' && s.m.w > 0.85 * s.m.w0, `${n}: stopped full, started again (${r.trips} trips on the way)`); };
if (only !== 'gyr') for (const T of CONES) {
  const mk = (o) => new ConeSim({ size: T.id, ...o });
  for (const seed of seeds) for (const mat of full ? ['marmor', 'gneis', 'gabbro'] : ['gneis', 'gabbro']) { const n = `${T.name} ${mat} seed ${seed}`, r = run(mk({ seed, mat }), full ? 600 : 90); base(n, r); ok(!r.trips, n + ': AUTO runs without a trip'); ok(r.good > 0.6 && r.idleMax < 6, n + `: AUTO runs well (good ${r.good.toFixed(2)}, longest pause ${r.idleMax} s)`); }
  for (const seed of seeds) abuse(T.name + ' seed ' + seed, mk({ seed, mat: 'gabbro' })); stopStart(T.name, mk({ seed: 5 }));
  { const a = run(mk({ seed: 3, wear: 0 }), 40), b = run(mk({ seed: 3, wear: 1 }), 40); ok(b.s.cssTrue > a.s.cssTrue * 1.3 && b.s.sizeAt(0.8) > a.s.sizeAt(0.8) * 1.08, `${T.name}: worn liners give a wider gap (${a.s.cssTrue.toFixed(0)} -> ${b.s.cssTrue.toFixed(0)} mm) and coarser stone (D80 ${a.s.sizeAt(0.8).toFixed(0)} -> ${b.s.sizeAt(0.8).toFixed(0)} mm)`); ok(a.s.wear > 0 && a.s.wear < 0.03, `${T.name}: 40 s of gneiss wear off ${(a.s.wear * 100).toFixed(2)} %`); b.s.reline(); ok(b.s.wear === 0, T.name + ': new liners'); }
  { let up = 0; const s = mk({ seed: 9 }), r = run(s, 45, (s, t) => { if (Math.abs(t - 12) < DT / 2) s.steel(); up = Math.max(up, ...s.lift); }); base(T.name + ' with steel', r); ok(s.bal.steelOut === 1 && s.m.state === 'run', `${T.name}: steel lifts the bowl ${(up * s.mmpx).toFixed(0)} mm and comes out`); }
}
if (only !== 'cone' && GyrSim) {
  const mk = (o) => new GyrSim(o), n0 = 'Gyratory';
  for (const seed of seeds) for (const mat of ['marmor', 'gneis', 'gabbro']) { const n = `${n0} ${mat} seed ${seed}`, r = run(mk({ seed, mat }), full ? 600 : 150); base(n, r); ok(!r.trips, n + `: AUTO runs without a trip (${r.trips})`); ok(r.good > 0.45 && r.idleMax < 12, n + `: AUTO runs well (good ${r.good.toFixed(2)}, longest pause ${r.idleMax} s)`); }
  { const w = run(mk({ seed: 7, weather: { kind: 'rain', wet: 1, wind: 0.5 } }), 120); base(n0 + ' in rain', w); ok(!w.trips, n0 + ' in rain: no trip'); }
  for (const seed of seeds) abuse(n0 + ' seed ' + seed, mk({ seed, mat: 'gabbro' })); stopStart(n0, mk({ seed: 5 }));
  { let d = 0; const s = mk({ seed: 9 }), r = run(s, 140, (s, t) => { if (Math.abs(t - 2) < DT / 2) s.steel(); d = Math.max(d, s.drop); }); base(n0 + ' with steel', r); ok(s.bal.steelIn >= 1 && s.bal.steelOut >= 1 && s.D.tramps >= 1 && s.m.state === 'run', `${n0}: steel lets the mantle down ${(d * s.mmpx).toFixed(0)} mm and comes out (${s.bal.steelIn} in, ${s.bal.steelOut} out)`); }
  { let hits = 0, tr = 0; const s = mk({ seed: 4 }), r = run(s, full ? 400 : 150, (s) => { if (s.stuck && s.brk.on <= 0 && s.breaker()) tr++; }); base(n0 + ' with the breaker', r); hits = s.D.blows; ok(!s.D.bridges || hits > 0, `${n0}: ${s.D.bridges} bridges, breaker sent out ${tr} times, ${hits} blows`); }
  { const s = mk({ seed: 6 }), r = run(s, 120, (s, t) => { s.set.auto = false; s.set.tph = 0; void t; }); ok(s.tphNow < 5 && s.pocket.kg < GG.POCKET.cap * 0.2, `${n0}: no trucks: the machine runs empty`); s.callTruck(); run(s, 12); ok(s.D.trucks >= 1, n0 + ': a truck can be called'); void r; }
}
// stone that is stuck: the player's finger frees it at once, a finger elsewhere moves the picture, and the crew does it when nobody helps
for (const [n, f] of [...CONES.map(T => [T.name, () => new ConeSim({ size: T.id, seed: 5 })]), [`Gyratory`, () => new GyrSim({ seed: 7 })]]) {
  if (only && (only === 'gyr') !== (n === 'Gyratory')) continue; const find = (s, max) => { for (let i = 0; i < max * 120 && !s.jam; i++) { s.step(DT); s.fx.length = 0; } return s.jam; }, gone = (s, b, max, g) => { let i = 0; for (; i < max * 120 && s.jam && s.jam.b === b; i++) { if (g) g(i); s.step(DT); s.fx.length = 0; } return i * DT; };
  { const s = f(), j = find(s, 200); ok(!!j, n + ': something gets stuck'); if (j) { const b = j.b; ok(!s.tap(b.x + 900, b.y + 700, 'down') && !s.tap(0, 0, 'move') && !s.tap(0, 0, 'up'), n + ': a finger elsewhere is not taken'); ok(s.tap(b.x, b.y, 'down'), n + ': a finger on it is'); const t = gone(s, b, 9, () => s.tap(b.x, b.y, 'hold')); s.tap(0, 0, 'up'); ok(t > 0.3 && t < 4, `${n}: held, it is free after ${t.toFixed(1)} s`); const m = Math.abs(s.bal.in - s.bal.out - s.inside()) / s.bal.in; ok(m < 1e-6, n + ': and no kilo is lost'); } }
  { const s = f(), j = find(s, 200); if (j) { const b = j.b; let k = 0; const t = gone(s, b, 12, (i) => { if (i % 45 === 0) { s.tap(b.x, b.y, 'down'); k++; } if (i % 45 === 12) s.tap(b.x, b.y, 'up'); }); ok(t < 6, `${n}: with quick taps (${k}) after ${t.toFixed(1)} s`); } }
  { const s = f(), j = find(s, 200); if (j) { const t = gone(s, j.b, 60); ok(t > 5 && t < 30, `${n}: left alone, the crew frees it after ${t.toFixed(0)} s`); } }
  { const s = f(), N = full ? 900 : 300; let k = 0, was = 0; for (let i = 0; i < N * 120; i++) { s.step(DT); s.fx.length = 0; const j = s.jam ? 1 : 0; if (j && !was) k++; was = j; } const per = k / N * 150; ok(per >= 1 && per <= 5.5, `${n}: stuck ${per.toFixed(1)} times in 150 s`); }
}
// damaged settings
for (const [n, f, id] of [['cone', (set) => new ConeSim({ size: 1, seed: 1, set })], ['gyratory', (set) => new GyrSim({ seed: 1, set })]]) {
  for (const set of [null, 5, 'x', [], { css: 'a', rpm: NaN, tph: null, auto: 3, wear: {} }, { css: 1e9, rpm: -5, tph: 1e9, wear: 99 }, JSON.parse('{"css":null}')]) { const s = f(set), T = s.tier; for (let i = 0; i < 30; i++) s.step(DT); ok(s.set.css >= T.css[0] && s.set.css <= T.css[1] && isFinite(s.set.rpm + s.set.tph + s.m.w) && s.set.rpm > 50 && typeof s.set.auto === 'boolean', `${n}: settings ${JSON.stringify(set)} are healed`); }
  const s = f({ css: 100, rpm: 140, tph: 90, auto: false }), a = JSON.stringify(s.settings()), b = JSON.stringify(f(JSON.parse(a)).settings()); ok(a === b, `${n}: settings come back the same ${a}`); s.dispose(); ok(!s.rocks.length && !s.parts.length, n + ': disposed'); void id;
}
void CG; console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
