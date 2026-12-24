// A save whose CSS is null, NaN, 0 or out of range loads with a valid one; a good save loads as it was. node test/css_heal_test.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']); const { Career: C, TIERS, Sim } = L;
const mem = {}; C.load.constructor('return this')().localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
for (let tier = 0; tier < TIERS.length; tier++) { const [lo, hi] = TIERS[tier].css, load = (css) => { const s = C.newGame('H'); s.tier = tier; s.css = css; s.money = 777; mem.rc_save_v5 = JSON.stringify(s); return C.load(); };
  ok([null, NaN, 0, -5, '70', 9999, 1].every(v => { const s = load(v); return s.css >= lo && s.css <= hi && s.css % 5 === 0 && s.money === 777; }), `tier ${tier}: bad settings end up in ${lo}–${hi} mm, and the rest of the save is kept`);
  let same = true; for (let c = lo; c <= hi; c++) if (load(c).css !== c) same = false; ok(same, `tier ${tier}: every valid setting is kept`);
  const s = load(null); s.lastFI = null; let good = true; for (const key of Object.keys(L.PRODUCTS)) for (const g of [true, false]) { s.up.grapple = g; const k = C.checklist(s, { id: 1, key, t: 100, days: 3, made: 0, price: 1 }); if (!Number.isFinite(k.css) || k.rows.some(r => /null|NaN|undefined/.test(r.text) || (r.act && 'css' in r.act && !(r.act.css >= lo && r.act.css <= hi)))) good = false; } ok(good, `tier ${tier}: no order advises a setting that is not one`); }
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
