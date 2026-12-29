// The impact crusher's wear parts (docs/HSI.md): bars are turned once, then new; liners go faster; nothing is changed in a running machine; a broken bar shakes it. node test/hsi_wear_test.js
const { Career, Stations, Impactor, MachineSim } = require('./bench_lib'), D = Stations.get('hsi'), DT = 1 / 120;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const save = () => { const s = Career.newGame('T'); s.up.hsi = true; return s; }, go = (m, t) => { for (let i = 0; i < t / DT; i++) m.step(DT); };
const mk = (keep) => { const m = D.make(save(), { seed: 5, ...(keep ? { set: keep } : {}) }); m.settle && m.settle(); m.jamDue = m.steelDue = 1e9; return m; };
{ const m = mk(); go(m, 60); const w = m.m.wear.reduce((a, b) => a + b, 0) / 4; ok(m.m.state === 'run' && w > 0 && m.m.lin > w * 1.05 && m.m.lin < w * 2.2, `a minute of running: bars ${(w * 100).toFixed(2)} %, liners ${(m.m.lin * 100).toFixed(2)} % (faster)`);
  const b = (n) => D.ui.btns(m).find(x => (typeof x.t === 'function' ? x.t() : x.t) === n); m.m.wear = [0.9, 0.9, 0.9, 0.9];
  ok(Array.isArray(b('Turn bars').on()) && !(m.fitT > 0), 'running: they do not touch it, and it says why'); m.stop(); go(m, 14); ok(typeof b('Turn bars').on() === 'string' && !m.start(), 'stopped: locked out, and Start does nothing'); go(m, 6); ok(m.m.wear[0] > 0.8, 'it takes time'); go(m, 9);
  ok(m.m.wear.every(v => v === 0) && m.m.side === 1 && m.m.state === 'stop', 'the bars are turned, and it stands until he starts it'); ok(!!b('New bars'), 'the next time it is new bars');
  const S = JSON.parse(JSON.stringify(m.settings())); ok(S.side === 1 && S.lin > 0, 'both are kept in the save'); const q = mk(); q.m.side = 0; Impactor.newBars(m); ok(m.m.side === 0, 'new bars have two fresh edges');
  m.m.lin = 1; ok(typeof b('New liners').on() === 'string', 'new liners'); go(m, 14); ok(m.m.lin === 0 && m.start(), 'fitted, and it can be started'); }
{ const m = mk(); go(m, 8); m.m.broken[1] = 1; go(m, 2); ok(m.m.vib > 0.3 && /shakes/.test(D.ui.tip(m)[0]), 'a broken bar: the whole crusher shakes, and it says what to do'); ok(!Impactor.canTurn(m), 'and a broken bar cannot be turned'); }
{ const f = (lin) => { const m = mk(); m.m.lin = lin; go(m, 40); return m.under(20); }, a = f(0), c = f(1); ok(a > c, `worn liners make it coarser: under 20 mm ${(a * 100).toFixed(0)} % → ${(c * 100).toFixed(0)} %`); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
