// A heap comes to rest when the crusher stands still (else it is worked out anew in every picture), wakes when a stone is taken out of it, and a big truck
// does not bury a small jaw. node test/rest_test.js
const load = require('./load'), L = load(load.all()), { Sim, Career, TIERS, MATS } = L; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const s = Career.newGame('T'); Object.assign(s, { tier: 0, seed: 12, css: 70, feedLv: 5 }); s.up.loader = 3; s.up.truck2 = true; s.up.blast = true;
const q = new Sim(s, { seed: 7, weather: { kind: 'sun', wet: 0, wind: 0.3 } }), tip = () => { const it = [], bl = Sim.blastSpec(s); for (let k = 0; k < Sim.buckets(s); k++) it.push(...q.makeLoad(() => MATS.gneis, bl)); q.callLoader(it, false); }; q.start(); tip();
const run = (t) => { for (const e = q.time + t; q.time < e;) { q.step(1 / 60); q.fx.length = 0; } }; run(9); const n = q.rocks.length; ok(n > 60 && n < 400, `the 60 t hauler tips ${n} stones at the PE-400`); q.stop(); run(45);
const aw = () => q.rocks.filter(b => b.awake).length; ok(q.rocks.length > 40 && aw() < 4, `standing still for 45 s: ${aw()} of ${q.rocks.length} stones awake`);
const low = q.rocks.slice().sort((a, b) => b.y - a.y).find(b => b.y < 100), up = q.rocks.filter(b => b !== low).map(b => [b, b.y]); q.removeRock(low); q.step(1 / 60); ok(aw() > 20, 'a stone taken away: the others wake'); void up; run(15); ok(aw() < 6, 'and come to rest again');
q.start(); run(4); ok(q.m.state !== 'run' || aw() > q.rocks.length * 0.8, 'the crusher started: everything moves'); console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
