// The motor remembers: only careless driving makes it too hot. node test/motor_heat_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']), { Career, Sim, Machine, MATS, TIERS, TL } = L;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (o = {}, days = 20) => { const s = Career.newGame('T'); s.stats.days = days; Object.assign(s, o); const sim = new Sim(s, { seed: 3, weather: { wet: 0 } }); sim.start(); return sim; };
const go = (sim, sec) => { for (let i = 0; i < sec * 120; i++) sim.step(1 / 120); }, trip = (sim, why = 'heat') => { sim.m.state = 'run'; sim.m.tripWhy = why; sim.m.press = 1.5; sim.event('trip'); };
const stone = (sim) => { const G = Machine.G, b = sim.addRock([{ x: -20, y: -20 }, { x: 20, y: -20 }, { x: 20, y: 20 }, { x: -20, y: 20 }], G.FX - 60, G.TOP + 90, 0, MATS.gneis); return b; }, M = Sim.MOTOR;
{ const sim = mk(); for (let i = 0; i < 25; i++) { sim.stop(); go(sim, 0.3); if (!sim.start()) ok(false, 'start ' + i); go(sim, 0.3); } ok(!(sim.m.warm > 0), 'stopping and starting 25 times does nothing'); }
{ const sim = mk(); trip(sim); ok(sim.m.warm < M.warn && !(sim.m.cool > 0), `one trip is not told (${sim.m.warm.toFixed(2)})`); }
{ const sim = mk(); trip(sim); go(sim, 1); const b = stone(sim), was = sim.inJaw; sim.inJaw = () => true; sim.m.timer = 0; ok(sim.start() && sim.m.again && sim.m.warm >= M.warn && sim.m.warm < 1, 'started again on a full jaw: hot, but it runs ' + sim.m.warm); sim.inJaw = was; go(sim, 50); trip(sim); ok(sim.m.cool > 0 && sim.D.motorHot === 1, 'and the next trip within a minute stops it: too hot'); ok(!sim.start(), 'it does not start'); void b; }
{ const sim = mk(); for (let i = 0; i < 2; i++) { trip(sim); sim.m.state = 'stop'; go(sim, 50); } ok(!sim.D.motorHot, 'two trips, cleared each time: not too hot'); trip(sim); ok(sim.D.motorHot === 1, 'the third is'); sim.m.state = 'stop'; const t0 = sim.m.cool * TL / 60; let told = 0; sim.on((e) => { if (e === 'motorCool') told++; }); ok(Math.abs(t0 - 15) < 0.1, '15 minutes of plant time'); go(sim, M.cool + 0.2); ok(!(sim.m.cool > 0) && told === 1 && sim.m.warm < M.warn && sim.start(), 'then it has cooled, he is told once, and it starts'); }
{ const sim = mk({}, 1); for (let i = 0; i < 6; i++) trip(sim); ok(!(sim.m.warm > 0), 'the first three shifts are free'); }
{ const sim = mk({ vbelt: 0.1 }); for (let i = 0; i < 6; i++) trip(sim); ok(!(sim.m.warm > 0), 'worn belts are not the driver\'s fault'); }
{ const sim = mk(); sim.steelIn = () => true; for (let i = 0; i < 6; i++) trip(sim, 'stall'); ok(!(sim.m.warm > 0), 'nor is steel'); }
{ const sim = mk(); sim.demo = true; for (let i = 0; i < 6; i++) trip(sim); ok(!(sim.m.warm > 0), 'nor the picture behind the title'); }
{ const sim = mk(); for (let i = 0; i < 6; i++) { sim.m.state = 'run'; sim.m.press = 0; sim.m.tripWhy = 'stall'; sim.event('trip'); } ok(!(sim.m.warm > 0), 'nor a block that wedges itself'); sim.m.again = true; sim.m.state = 'run'; sim.event('trip'); ok(sim.m.warm > 0, '   but starting again on it is'); }
{ const s = Career.newGame('T'); ok(/too hot/.test(Career.advice(s, { netDay: 1 }, { runT: 100, trips: 3, motorHot: 1 })), 'the report says what to do'); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
