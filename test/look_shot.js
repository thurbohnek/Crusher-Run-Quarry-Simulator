// Pictures of the two looks, same scene and moment: node test/look_shot.js <outdir> <names,comma> [look,look]
const { chromium } = require('playwright'), fs = require('fs'), { html } = require('./look_page');
const base = {}; for (const t of [0, 1, 2, 3, 4]) { base[`t${t}_near`] = { tier: t }; base[`t${t}_all`] = { tier: t, view: 'all', pile: 200 + t * 300 }; }
const kit = { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, vfd: true, autogrease: true, lights: true };
const SC = Object.assign(base, {
  dark_near: { tier: 1, day: 190, hour: 7.2, weather: 'overcast' }, dark_all: { tier: 1, day: 190, hour: 7.2, view: 'all', weather: 'overcast' }, darklit_near: { tier: 1, day: 190, hour: 7.2, weather: 'overcast', up: { lights: true } },
  rain_near: { tier: 1, weather: 'rain' }, rain_all: { tier: 1, weather: 'rain', view: 'all', pile: 300 }, snow_all: { tier: 2, day: 200, hour: 11, weather: 'snow', view: 'all', pile: 300 }, big_all: { tier: 4, day: 104, css: 225, up: Object.assign({}, kit, { sikt: true, kjegle: true, vsi: true, scalper: true, loader: 3, cone: 2, screen2: true, power: true, wash: true, rail: true }), view: 'all', pile: 900 }, q1_all: { tier: 3, quarry: 1, view: 'all', pile: 500, up: { sikt: true, kjegle: true, cone: 1, loader: 2 } }, q2_all: { tier: 3, quarry: 2, view: 'all', pile: 500, up: { sikt: true, kjegle: true, cone: 1, loader: 2, truck2: true } }, q3_all: { tier: 3, quarry: 3, view: 'all', pile: 500 }, half_all: { tier: 1, up: { sales: true, stockloader: true }, view: 'all', pile: 150 }, snow_near: { tier: 2, day: 200, hour: 11, weather: 'snow' },
  fog_near: { tier: 1, weather: 'fog' }, fog_all: { tier: 1, weather: 'fog', view: 'all', pile: 300 }, over_near: { tier: 1, weather: 'overcast' }, over_all: { tier: 1, weather: 'overcast', view: 'all', pile: 300 },
  kit_all: { tier: 2, up: kit, view: 'all', pile: 900, truck: 3 }, kit4_all: { tier: 4, up: kit, view: 'all', pile: 900, truck: 3 }, kit_near: { tier: 1, up: kit }, screen_all: { tier: 2, up: { sikt: true, kjegle: true, scalper: true, loader: 2 }, view: 'all', pile: 900 }, mobile_all: { tier: 1, up: { mobile: true }, view: { zoom: 0.35 } },
  mid: { tier: 1, view: { zoom: 0.45, dx: 60 } }, mid2: { tier: 1, view: { zoom: 0.2, dx: 60 } }, close: { tier: 1, view: { zoom: 1.9 } }, late_near: { tier: 1, hour: 14.5 }, late_all: { tier: 1, hour: 14.5, view: 'all', pile: 300 },
  small_near: { tier: 0, w: 360, h: 640 }, small_all: { tier: 0, w: 360, h: 640, view: 'all' }, tab_near: { tier: 2, w: 820, h: 1180 }, tab_all: { tier: 2, w: 820, h: 1180, view: 'all', pile: 400 } });
for (const k in SC) { if (!SC[k].weather) SC[k].weather = 'sun'; if (SC[k].tier > 1) SC[k].frames = 260; }   // (4 stone pictures are painted a frame: wait for all of them)
(async () => {
  const [out, names, looks = 'classic,new'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
  await p.setContent(html(null));
  for (const n of names === 'every' ? Object.keys(SC) : names.split(',')) for (const look of looks.split(',')) {
    const t = Date.now(); await p.evaluate(o => scene(o), Object.assign({ look }, SC[n]));
    const u = await p.evaluate(() => cv.toDataURL('image/jpeg', 0.9)); fs.writeFileSync(`${out}/${n}_${look}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log(n, look, Date.now() - t + ' ms');
  }
  await b.close();
})();
