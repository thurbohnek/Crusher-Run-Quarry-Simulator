// What is painted anew behind the scenes during whole shifts: every picture's repainted hidden canvases (their whole size counts, the
// sheets of stones, grains and dust do not: there only small cells are written), who did it, and the worst pictures. Without a browser.
// node test/scene_test.js [tier] [looks] [views] [shifts] [list|''] [every]   (every: with all the machines in the yard)
const { load } = require('./fake_canvas'), vm = require('vm'); const [tier = '1', looks = 'classic,new', views = 'near,all', shifts = '3', list = '', every = ''] = process.argv.slice(2);
const MAX = 0.35;  // Mpx a picture
const w = load(); let fails = 0;
vm.runInThisContext('window.WEAR = true;');
const run = (look, view) => { w.full({ every: !!every, tier: +tier, look, view, secs: 6, warm: 240, w: 409, h: 732 }); return vm.runInThisContext(`((SHIFTS) => {
  const out = [], big = {}, sum = {}; let n = 0, over = 0, max = 0, tot = 0; const NAMES = [['stone sprite', /paintSprite|loadSprite/], ['surroundings, still', /bandGen|sceneWork|sceneLight|sceneGen|sceneSliced(?!.*planeStep)/], ['planes (moving view)', /planeStep/], ['vignette', /^frame(<|$)/], ['night', /paintDark|drawDark/], ['heap', /drawPile/], ['heap tile', /aggGen/], ['machine layers', /nextQ|machGen|ensureLayers/], ['machine part', /sprite|bake|tileStep/], ['truck', /truckArt|truckSprite|tyreSpr/]];
  for (let s = 0; s < SHIFTS; s++) { FULL.s.day++; FULL.sim.pileT = 0; for (let i = 0; i < 9000; i++) { __t += 16.7; if (i % 3 === 0) { tick(FULL); if (WEAR && i % 300 === 0) { const s = FULL.sim.save; s.wearM = s.wearM.map(w => (w + 0.03) % 1); s.wearF = s.wearF.map(w => (w + 0.03) % 1); Machine.updateTeeth(FULL.sim); } } S.o.hour = 7 + 8 * i / 9000; if (i < 120) { draw(1 / 60); continue; } recArea(true); draw(1 / 60); let t = 0; const who = {}; for (const [c, [a, f]] of TOUCH) { t += a; const nm = (NAMES.find(x => x[1].test(f)) || [f])[0]; who[nm] = (who[nm] || 0) + a; } recArea(false);
    n++; tot += t; if (t > max) max = t; if (t > 0.35) over++; for (const k in who) { const q = sum[k] || (sum[k] = { n: 0, max: 0, over: 0 }); q.n++; if (who[k] > q.max) q.max = who[k]; if (who[k] > 0.3) q.over++; } } }
  return { n, over, max, mean: tot / n, sum, screen: cv.width * cv.height / 1e6 }; })(${+shifts})`); };
for (const v of views.split(',')) for (const l of looks.split(',')) { const r = run(l, v), bad = r.over > 0; if (bad) fails++;
  console.log(`${bad ? 'FAIL' : 'ok  '} ${l}, ${v}: ${r.over} of ${r.n} pictures repaint more than ${MAX} Mpx, the most ${r.max.toFixed(2)}, mean ${r.mean.toFixed(3)} (screen ${r.screen.toFixed(2)})`);
  for (const [k, q] of Object.entries(r.sum).sort((a, b) => b[1].over - a[1].over || b[1].max - a[1].max).slice(0, list ? 40 : 12)) console.log(`       ${k.slice(0, 150).padEnd(24)} in ${String(q.n).padStart(6)} pictures, the most ${q.max.toFixed(3)} Mpx, over the limit in ${q.over}`); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
