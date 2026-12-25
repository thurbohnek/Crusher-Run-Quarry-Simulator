// What one picture of a full plant asks of a phone's graphics chip, in both looks: few shapes (each one is costly), stones, grains and
// dust copied from a few shared sheets, and nothing new made for a single picture. Without a browser (fake_canvas.js), so it only counts.
// node test/draw_calls_test.js [tiers] [looks] [views] [trace lines]
const { load } = require('./fake_canvas'); const [tiers = '0,2,4', looks = 'classic,new', views = 'near,close,all,kit', trace = ''] = process.argv.slice(2);
let fails = 0; const w = load(); if (trace) w.TRACE = 1;
//             on the screen     hidden canvases   all shapes  switches of source  sources  gradients  canvases  screens painted over
const MAX = { fill: 40, stroke: 30, offFill: 130, all: 180, sw: 260, src: 80, grad: 40, cvs: 8, over: 14 };
// (gradients: a new tile for a heap, while it is made. canvases: the sprites of a load that is on its way; they are used again and again)
console.log('PE    view  look     stones grains | shapes lines hidden | copies switches sources | painted over  gradients  canvases');
for (const t of tiers.split(',').map(Number)) for (const v of views.split(',')) for (const l of looks.split(',')) {
  w.full({ tier: t, view: v === 'kit' ? 'all' : v, kit: v === 'kit', look: l, warm: v === 'kit' ? 700 : 120 }); const c = w.count(60), r = c.r, f = (x, n = 6) => (x < 10 && x % 1 ? x.toFixed(1) : x.toFixed(0)).padStart(n); r.all = r.fill + r.stroke + r.offFill;
  const bad = Object.keys(MAX).filter(k => r[k] > MAX[k]); if (bad.length) fails++;
  console.log(`${['400', '600', '900', '1200', '1500'][t].padEnd(5)} ${v.padEnd(5)} ${l.padEnd(8)} ${f(c.rocks)} ${f(c.parts)} | ${f(r.fill)}${f(r.stroke)} ${f(r.offFill)} | ${f(r.img)} ${f(r.sw)} ${f(r.src)}   | ${f(r.over)} ${f(r.grad)} ${f(r.cvs)}   ${bad.length ? 'FAIL ' + bad.map(k => `${k} ${r[k].toFixed(1)} > ${MAX[k]}`).join(', ') : 'ok'}`);
  if (trace) for (const [k, n] of c.w.slice(0, +trace)) console.log('      ', n.toFixed(1), k);
}
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
