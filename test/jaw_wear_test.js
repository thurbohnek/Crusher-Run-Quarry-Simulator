// The jaw plates: worn teeth open the gap until it is set back, slip more, need more power, and the forecast follows. node test/jaw_wear_test.js
const load = require('./load'), { Career, Machine, Sim } = load(load.all()); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = (tier, w, hydro) => { const s = Career.newGame('W'); s.tier = tier; s.css = Math.round((Machine.TIERS[tier].css[0] + Machine.TIERS[tier].css[1]) / 2 / 5) * 5; s.plates0 = 0; s.up.hydro = !!hydro; new Sim(s, { seed: 3 }); ok(s.gap0 === 0, `tier ${tier}: new plates, the gap counts from here`); s.wearM = s.wearM.map((_, i, a) => w * (0.25 + 0.95 * i / (a.length - 1))); s.wearF = s.wearM.slice(); return s; };
const gap = (s) => { const m = new Sim(s, { seed: 3 }); return { mm: Machine.measure(m).css * m.mmpx, dull: m.m.dull, mu: m.m.teethM[m.m.nTeeth - 1].friction }; };
for (const t of [0, 2, 4]) {
  const s = mk(t, 0.6), o = Machine.opened(s), g = gap(s); ok(o > 5 && Math.abs(g.mm - s.css - o) < 1.5, `   worn: set ${s.css}, measured ${g.mm.toFixed(0)} mm`); ok(g.dull > 1.05 && g.dull < 1.34 && g.mu < 0.42, `   needs ${((g.dull - 1) * 100).toFixed(0)} % more work, friction ${g.mu.toFixed(2)}`);
  ok(Career.gapOff(s) === o && Career.wornParts(s).some(x => x.id === 'gap'), '   and he is told'); const wide = JSON.stringify(Career.outlook(s)); const life = Career.plateLife(s);
  Career.setCss(s, s.css); ok(Machine.opened(s) === 0 && Math.abs(gap(s).mm - s.css) < 1.5 && Career.plateLife(s) === life, '   set back: right again, the plates as worn as before'); ok(JSON.stringify(Career.outlook(s)) !== wide || t > 0, '   the forecast follows');
  s.money = 1e9; Career.newPlates(s, false); ok(s.gap0 === 0 && Machine.opened(s) === 0 && gap(s).dull === 1, '   new plates: sharp, and the gap is set');
}
{ const s = mk(1, 0.6, true); ok(Math.abs(gap(s).mm - s.css) < 1.5 && !Career.gapOff(s), '   with cylinders it is set anew every morning'); }
{ const s = mk(1, 0.6); delete s.gap0; ok(!Career.gapOff(s) && Math.abs(gap(s).mm - s.css) < 1.5, '   an old save: the gap it says, no jump'); }
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
