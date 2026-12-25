// The worst frames in Classic and New, drawing and raster together (ms, the best of 3 tries: other work on the machine does not
// count): node test/look_hitch.js [tiers] [views]
const { chromium } = require('playwright'), { html } = require('./look_page');
const K = { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, sikt: true, kjegle: true, vsi: true, scalper: true, loader: 3 };
const UP = { 0: {}, 1: {}, 2: { sales: true, stockloader: true, sikt: true, loader: 2 }, 3: K, 4: Object.assign({ cone: 2, screen2: true, power: true, wash: true, rail: true }, K) };
(async () => {
  const [tiers = '0,2,4', views = 'near,max,all'] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.setContent(html(null));
  console.log('                       steady | light step | first move | pinch max/mean | settle | jaw wear | 6 new stones | truck | other resolution');
  for (const tier of tiers.split(',').map(Number)) for (const v of views.split(',')) for (const look of ['classic', 'new']) {
    const o = { tier, look, weather: 'sun', secs: 3, up: UP[tier], css: [70, 90, 150, 200, 255][tier], pile: v === 'all' ? 400 : 60, view: v === 'all' ? 'all' : v === 'max' ? { zoom: 3 } : 'near', frames: tier > 2 ? 90 : 160 };
    await p.evaluate(o => scene(o), o);
    const r = await p.evaluate(() => {
      const g = cv.getContext('2d'), one = () => { __t += 16; const t = __now(); draw(0.016); g.getImageData(0, 0, 1, 1); return __now() - t; }, many = (n, f) => { const a = []; for (let i = 0; i < n; i++) { if (f) f(i); a.push(one()); } return a; }, max = (a) => Math.max(...a), med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      const best = (f) => Math.min(f(), f(), f()), sim = S.sim, R = {}, C = () => Render.camBase(sim); let h = 8;
      R.steady = med(many(30)); R.light = best(() => { S.o.hour = (h += 0.5); return max(many(40)); });
      const rest = () => many(230), at = C(), back = () => { const c = C(); Render.lookAt(sim, at.cx, at.cy, at.Z); void c; rest(); };
      R.move = best(() => { const m = max(many(5, () => Render.panBy(sim, 7, 2))); rest(); return m; });
      let mean = 0; R.pinch = best(() => { const a = many(44, (i) => Render.zoomAt(sim, 330, 800, i < 22 ? 0.95 : 1 / 0.95)); mean = a.reduce((x, y) => x + y) / a.length; rest(); return max(a); }); R.mean = mean;
      R.settle = best(() => { many(18, () => Render.zoomAt(sim, 330, 800, 0.97)); const m = max(many(60)); back(); return m; }); 
      R.wear = best(() => { sim.save.wearM = sim.save.wearM.map(w => w + 0.07); Machine.updateTeeth(sim, true); return max(many(12)); });
      const rk = sim.rocks.slice().sort((a, b) => b.rock.rad - a.rock.rad).slice(0, 6); R.stones = best(() => { rk.forEach(b => b.rock.dirty = true); return max(many(4)); });
      { const w = parseFloat(cv.style.width), h = parseFloat(cv.style.height); let q = 0; R.res = best(() => { Render.resize(w, h, q++ % 2 ? 2 : 1.75); return max(many(30)); }); Render.resize(w, h, 2); many(30); }
      performance.now = __now;   // (the game's own limit on painting load stones needs a clock that runs)
      const it = []; const M = [MATS.marmor, MATS.gneis]; for (let i = 0; i < Sim.truckBuckets(sim.up.loader || 0); i++) it.push(...sim.makeLoad(() => M[i % 2], 0.22)); sim.loader.busy = false; sim.callLoader(it, false); sim.loader.busy = true; R.truck = max(many(20, (i) => { sim.loader.t = 0.4 + i * 0.05; }));
      performance.now = () => __t; return R; });
    const f = (x) => x.toFixed(0).padStart(4); console.log(`t${tier} ${v.padEnd(5)} ${look.padEnd(8)} ${f(r.steady)} | ${f(r.light)} | ${f(r.move)} | ${f(r.pinch)} /${f(r.mean)} | ${f(r.settle)} | ${f(r.wear)} | ${f(r.stones)} | ${f(r.truck)} | ${f(r.res)}`);
  }
  await b.close();
})();
