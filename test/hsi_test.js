// the impact crusher without a screen: mass balance, no leaks, faster = finer. node test/hsi_test.js [seconds]
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js', 'msim.js', 'impactor.js', 'rolls.js'], ['MachineSim', 'Impactor', 'Rolls']);
const { MachineSim, Impactor, Rolls, Career } = L, secs = +process.argv[2] || 40; let bad = 0;
const med = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor((a.length - 1) * p)] || 0; };
function run(label, set, o = {}) {
  const s = Career.newGame('x'); s.tier = 1; s.up = { loader: 1 }; s.strip = true; const sim = new MachineSim(s, { seed: o.seed || 7, machine: o.mod || Impactor, set: Object.assign({}, (o.mod || Impactor).defaults, set) });
  sim.haul = 0.4; sim.forceSoil = o.soil || 0; sim.on((t, e) => { if (t === 'trip' || t === 'barBroken') ev[t + (e.why || '')] = (ev[t + (e.why || '')] || 0) + 1; }); let c0 = process.cpuUsage().user / 1000, c1; const cpu = []; const ev = {},  nb = [], np = [], amps = [], tip = [], warm = 12;
  sim.start(); let out0 = 0, H = null;
  for (let i = 0; i < (secs + warm) * 120; i++) { if (o.steel && i % 600 === 599) sim.dropSteel(); const t = i % 120 ? 0 : (cpu.push((c1 = process.cpuUsage().user / 1000) - c0), c0 = c1); sim.step(1 / 120); sim.fx.length = 0;
    if (i === warm * 120) { out0 = sim.outKg; H = sim.D.hist.slice(); } if (i > warm * 120) { nb.push(sim.rocks.length); np.push(sim.parts.length); amps.push(sim.m.amps); tip.push(sim.m.tipV ?? sim.m.vRoll); } }
  const B = sim.balance(), h = sim.D.hist.map((v, i) => v - H[i]), tot = h.reduce((a, b) => a + b, 0) || 1; let c = 0; const cum = {}; [4, 8, 16, 32, 63, 90, 120, 180, 250].forEach((s2, i) => { c += h[i]; cum[s2] = Math.round(c / tot * 100); });
  const r = { label, tph: Math.round((sim.outKg - out0) / secs * 3.6 * sim.W), cum: JSON.stringify(cum), amps: [med(amps, .5) | 0, med(amps, .95) | 0], tip: [+med(tip, .05).toFixed(1), +med(tip, .5).toFixed(1)], rawOut: (sim.rawOut || 0) + '/' + ((sim.rawMax || 0) | 0) + 'mm', leaks: sim.leaks, pressed: sim.pressed || 0, errKg: +B.err.toFixed(3), fed: B.fed | 0, bodies: [med(nb, .5), med(nb, 1)], grains: med(np, .5), cpuMs: +(cpu.slice(warm).reduce((a, b) => a + b, 0) / (cpu.length - warm) / 120).toFixed(2), wear: sim.mod.info(sim).wear.toFixed(3), ev: JSON.stringify(ev), c: JSON.stringify(sim.m.cnt, (k, v) => typeof v === 'number' ? Math.round(v) : v) };
  console.log(Object.entries(r).map(([k, v]) => k + '=' + v).join(' ')); if (Math.abs(B.err) > B.fed * 0.002) { bad++; console.log('  FAIL mass'); } if (sim.leaks) { bad++; console.log('  FAIL leaks ' + JSON.stringify(sim.leakAt.slice(0, 6))); } return { cum, r };
}
module.exports = { run, Rolls };
if (require.main === module && process.argv[3] === 'long') { run('long limestone', {}); run('long granite', { mat: 'granitt' }, { seed: 11 }); run('rolls long', {}, { mod: Rolls }); process.exit(bad ? 1 : 0); }
if (require.main === module) {
  const a = run('limestone 25 m/s', { tip: 25 }), b = run('limestone 35', {}), c = run('limestone 45', { tip: 45 });
  if (!(a.cum[32] < b.cum[32] && b.cum[32] < c.cum[32])) { bad++; console.log('FAIL faster is not finer'); }
  const n = run('gap 30', { gap: 30 }), w = run('gap 100', { gap: 100 }); if (!(n.cum[63] > w.cum[63])) { bad++; console.log('FAIL gap'); }
  run('granite 35', { mat: 'granitt' }); const s = run('slow, normal feed', { tip: 24, feed: 200 }), v = run('slow, overfed', { tip: 24, feed: 420, gap: 40, gap1: 80 }); run('fast, overfed', { tip: 45, feed: 420 }); if (v.r.tip[0] / 24 > s.r.tip[0] / 24 - 0.02) { bad++; console.log('FAIL overfeeding does not slow the rotor'); } run('steel', { mat: 'granitt' }, { steel: 1 });
  console.log(bad ? 'FAILED ' + bad : 'OK'); process.exit(bad ? 1 : 0);
}
