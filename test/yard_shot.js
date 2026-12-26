// Pictures of the yard with the other machines, in a real browser, and a check that nothing goes wrong while the view moves:
// flock /tmp/pw.lock node test/yard_shot.js <outdir> [names,comma|every] [new,classic]
if (!process.env.ASLEEP) { console.log("asleep: the plant of many machines is not in this release (docs/CONE-SHIFT.md). ASLEEP=1 runs it"); process.exit(0); }
const { chromium } = require('playwright'), fs = require('fs'), { html } = require('./look_page');
const KIT = { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, vfd: true, lights: true, scalper: true }, ALL = { sikt: true, kjegle: true, vsi: true, gyr: true, sizer: true, mill: true, rolls: true }, BIG = Object.assign({}, KIT, ALL, { loader: 3, cone: 2, screen2: true, power: true, wash: true, rail: true });
const SC = { big: { tier: 4, css: 225, up: BIG, pile: 900 }, all0: { tier: 0, up: ALL, pile: 200 }, all2: { tier: 2, up: ALL, pile: 400 }, cone: { tier: 2, up: { sikt: true, kjegle: true, scalper: true, loader: 2 }, pile: 600 }, hsivsi: { tier: 1, up: { sikt: true, hsi: true, vsi: true }, pile: 300 }, mill: { tier: 0, up: { mill: true }, pile: 200 }, lines: { tier: 3, up: { gyr: true, sizer: true, mill: true }, pile: 400 },
  none: { tier: 2, up: { sikt: true }, pile: 400 },   // (without other machines: the times to compare with)
  state: { tier: 4, css: 225, up: ALL, pile: 500, opt: { plant: { cone: { state: 'stop' }, mill: { state: 'warn' }, jaw: { state: 'run' } } } }, night: { tier: 4, css: 225, up: BIG, pile: 900, day: 190, hour: 17.5, weather: 'clear' }, small: { tier: 4, css: 225, up: BIG, pile: 900, w: 360, h: 640 }, zoom: { tier: 4, up: ALL, pile: 200, look_: { x: -4600, y: -1800, Z: 0.2 } } };
(async () => {
  const [out = '/tmp/yard', names = 'every', looks = 'new,classic'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); let bad = 0;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 820, height: 1180 } }); p.on('pageerror', e => { bad++; console.log('ERR', e.stack.slice(0, 500)); });
  await p.setContent(html(null)); await p.evaluate(() => document.fonts.ready);
  for (const n of names === 'every' ? Object.keys(SC) : names.split(',')) for (const look of looks.split(',')) {
    await p.evaluate(o => scene(o), Object.assign({ look, view: 'all', weather: 'sun', secs: 3, frames: 40 }, SC[n])); const u = await p.evaluate(() => cv.toDataURL('image/jpeg', 0.92)); fs.writeFileSync(`${out}/${n}_${look}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    // move about: out of the picture and back, the time of each picture counted
    const r = await p.evaluate(() => { const sim = S.sim, T = [], g = cv.getContext('2d'), go = (k, f) => { for (let i = 0; i < k; i++) { if (f) f(i); __t += 16; const a = __now(); draw(0.016); T.push(__now() - a); } }; go(20, () => Render.panBy(sim, 6, 3)); const mid = cv.toDataURL('image/jpeg', 0.85); go(30, () => Render.zoomAt(sim, 360, 500, 1.05)); go(60); go(30, () => Render.zoomAt(sim, 360, 500, 0.95)); go(60); void g; T.sort((x, y) => x - y); return { mid, med: T[T.length >> 1], p95: T[T.length * 0.95 | 0], max: T[T.length - 1] }; });
    if (look === 'new') fs.writeFileSync(`${out}/${n}_moving.jpg`, Buffer.from(r.mid.split(',')[1], 'base64')); console.log(n, look, `script a picture while moving: ${r.med.toFixed(1)} ms, 95 % ${r.p95.toFixed(1)}, most ${r.max.toFixed(1)}`);
  }
  // below the ground line there is only the ground: the same pixels with everything as with nothing (but for the trench of the jaw's own belt)
  for (const look of looks.split(',')) for (const view of ['all', { zoom: 0.3 }, 'near']) {
    const px = async (up) => { await p.evaluate(o => scene(o), { tier: 2, up, look, view, look_: view === 'all' ? { x: -2600, y: -5000, Z: 0.045 } : undefined, weather: 'sun', secs: 1, frames: 60, pile: 200 }); return p.evaluate(() => { const c = Render.camFor(S.sim), k = Render.RS, G = Machine.G, y0 = Math.ceil((c.oy + 1130 * c.Z) * k) + 3, y1 = Math.floor(cv.height * 0.98), g = cv.getContext('2d'); window.__px = window.__px || []; const d = g.getImageData(0, y0, cv.width, y1 - y0).data; __px.push(d); if (__px.length < 2) return 0; const [a, b] = __px, x0 = (c.ox + (G.BELT_X0 - 330) * c.Z) * k, x1 = (c.ox + (G.BELT_X1 + 160) * c.Z) * k; let n = 0; for (let i = 0; i < a.length; i += 4) { const x = i / 4 % cv.width; if (x > x0 && x < x1) continue; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; } __px = []; return n; }); };
    await px({ loader: 2 }); const n = await px(Object.assign({}, BIG, { loader: 2, lights: false })); if (n > 0) bad++; console.log(`${look} ${JSON.stringify(view)}: ${n} pixels differ below the ground line`);
  }
  await b.close(); console.log(bad ? bad + ' errors' : 'no errors'); process.exit(bad ? 1 : 0);
})();
