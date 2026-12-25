// The light model of the machines that are not on the screen (Plant and Stations.places in stations.js), without a browser:
// how often a problem comes, the gap between two, none in the first seconds or while he is busy, the crew, better parts, and the money.
// node test/plant_test.js
const load = require('./load'), L = load(load.all()), { Stations, Plant, Career } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const co = (up) => { const s = Career.newGame('P'); Object.assign(s.up, up); return s; }, all = co({ kjegle: true, vsi: true, mill: true, rolls: true, gyr: true, sizer: true }), ids = ['jaw', ...Stations.owned(all).map(d => d.id)];
ok(ids.length === 7, 'owned: ' + ids.join(' '));
{ const P = Stations.places(all), t = Object.values(P).map(String); ok(new Set(t).size === 7, 'every machine has its own place');
  ok(Stations.next(all, 'jaw', 1, 0) === 'vsi' && Stations.next(all, 'cone', 0, 1) === 'vsi' && Stations.next(all, 'mill', 0, 1) === 'rolls' && Stations.next(all, 'mill', 1, 0) === null, 'neighbours');
  const c = Stations.places(co({ mill: true })); ok(String(c.jaw) === '0,1' && String(c.mill) === '1,0', 'only what is owned, closed up'); ok(Object.keys(Stations.places(co({}))).join() === 'jaw', 'only the jaw');
  for (const a of ids) for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = Stations.next(all, a, ...d); if (b && !(d[1] ? Stations.next(all, b, 0, -d[1]) === a : Stations.next(all, b, -d[0], 0))) ok(false, `no way back from ${b} to ${a}`); } }
const run = (s, o = {}, T = 150, N = 400) => { let n = 0, crew = 0, first = 1e9, gap = 1e9; for (let k = 0; k < N; k++) { const P = Plant.make(k * 7919 + 3); let last = -1e9; for (let t = 0; t < T; t += 0.05) for (const e of Plant.tick(P, 0.05, { at: 'cone', ids, save: s, busy: false, jaw: true, ...o })) { if (e.what === 'crew') { crew++; continue; } n++; first = Math.min(first, t); gap = Math.min(gap, t - last); last = t; } } return { n: n / N, crew: crew / N, first, gap }; };
const a = run(all); ok(a.n > 1.5 && a.n < 7 && a.first >= Plant.QUIET - 0.1 && a.gap >= Plant.GAP - 0.1, `everything owned: ${a.n.toFixed(1)} problems a shift, the first after ${a.first.toFixed(1)} s, ${a.gap.toFixed(1)} s between them at least`); ok(a.crew > 0.5 && a.crew <= a.n, `the crew takes ${a.crew.toFixed(1)}`);
ok(run(all, { busy: true }, 150, 40).n === 0, 'none while he is in the middle of one'); const two = run(co({ kjegle: true }), { ids: ['jaw', 'cone'], at: 'jaw' }); ok(two.n < 2 && two.n > 0.2, `one extra machine: ${two.n.toFixed(1)} a shift`);
{ const b = (k) => { const s = co({ kjegle: true }); s.up.breaker = k; return run(s, { ids: ['jaw', 'cone'] }).n; }, x = b(0), y = b(1); ok(y < x * 0.85, `the breaker makes the jaw calmer: ${x.toFixed(2)} -> ${y.toFixed(2)}`); }
{ const P = Plant.make(1); Plant.left(P, 'mill', 'jam', 0); ok(Plant.lamp(P, 'mill') === 'red', 'left unsolved: red'); let w = 0; for (let t = 0; t < 60 && !w; t += 0.1) for (const e of Plant.tick(P, 0.1, { at: 'cone', ids: ['mill'], save: all, busy: true, jaw: true })) if (e.what === 'crew') w = t; ok(Math.abs(w - Plant.CREW) < 0.5 && Plant.lamp(P, 'mill') === 'green', `the crew after ${w.toFixed(0)} s`); }
{ // the money: ignoring everything touches nothing; fixing adds, and never more than the bonus there already is
  const D = { tonnes: 900 }, t = JSON.stringify(D), P = Plant.make(5); for (let k = 0; k < 3000; k++) Plant.tick(P, 0.05, { at: 'jaw', ids, save: all, busy: false, jaw: true }); ok(JSON.stringify(D) === t, 'ignored: the shift\'s account is untouched');
  Plant.credit(D, 'jaw', 3); ok(JSON.stringify(D) === t, 'the jaw is paid by its tonnes'); Plant.credit(D, 'mill', 2); const q = D.sta.mill.g; Plant.credit(D, 'rolls', 40); ok(q > D.sta.rolls.g && D.sta.rolls.g > 0 && q <= 21, `fixed fast ${q.toFixed(0)} s, slowly ${D.sta.rolls.g.toFixed(0)} s`); }
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
