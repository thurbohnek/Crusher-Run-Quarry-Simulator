// Pictures of the cones and the gyratory, both looks: node test/plant_shot.js <outdir> <names,comma|every> [new,classic] [time]   (wrap in flock when others use the browser)
const { chromium } = require('playwright'), fs = require('fs'), { html } = require('./plant_page');
const SC = { c0: { size: 0 }, c1: { size: 1 }, c2: { size: 2 }, c1_ch: { size: 1, view: 'Chamber' }, c2_ch: { size: 2, view: 'Chamber' }, c1_new: { size: 1, view: 'Liners' }, c1_worn: { size: 1, wear: 1, view: 'Liners' }, c1_side: { size: 1, view: 'Drive' }, c2_tablet: { size: 2, w: 820, h: 1180, dpr: 1 },
  g: { id: 'gyr', until: "s.truck && s.truck.ph === 'dump' && s.truck.bed > 0.8 && s.truck.load.length < 8" }, g_in: { id: 'gyr', view: 'Station', until: "s.truck && s.truck.ph === 'in' && s.truck.x > -900" }, g_st: { id: 'gyr', view: 'Station', until: "s.truck && s.truck.ph === 'dump' && s.truck.bed > 0.8 && s.truck.load.length < 8" }, g_ch: { id: 'gyr', view: 'Chamber', secs: 30 }, g_be: { id: 'gyr', view: 'Below', secs: 40 }, g_br: { id: 'gyr', secs: 10, until: "s.stuck && (s.brk.on > 0 || s.breaker()) && s.brk.blows > 2" }, g_steel: { id: 'gyr', view: 'Chamber', steel: 1, until: "s.tramp && s.drop > 40" }, g_tablet: { id: 'gyr', w: 820, h: 1180, dpr: 1, until: "s.truck && s.truck.ph === 'dump' && s.truck.bed > 0.8" }, g_rain: { id: 'gyr', weather: 'rain', view: 'Station', secs: 22 }, g_gab: { id: 'gyr', mat: 'gabbro', view: 'Chamber', secs: 25 } };
(async () => {
  const [out, names0, looks = 'new', time] = process.argv.slice(2); const names = names0; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 }); let err = 0; p.on('pageerror', e => { err++; console.log('ERR', e.stack.slice(0, 600)); });
  await p.setContent(html());
  for (const n of names === 'every' ? Object.keys(SC) : names.split(',')) for (const look of looks.split(',')) {
    const t = Date.now(); try { await p.evaluate(o => { scene(o); }, Object.assign({ look }, SC[n])); } catch (e) { err++; console.log(n, look, e.message.slice(0, 700)); continue; }
    const u = await p.evaluate(() => cv.toDataURL('image/jpeg', 0.92)); fs.writeFileSync(`${out}/${n}_${look}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log(n, look, Date.now() - t + ' ms', time ? JSON.stringify(await p.evaluate(() => { const q = timeIt(200), z = zoomIt(80); for (const k of ['ms', 'p95', 'max']) q[k] = +q[k].toFixed(2); return { ...q, zoom: z }; })) : '');
  }
  await b.close(); process.exit(err ? 1 : 0);
})();
