// Pictures of the hammer mill and the VSI: node test/mill_shot.js <outdir> <id> <views,|all> <look,look> [seconds] [weather] [js to run on s first]
const { chromium } = require('playwright'), fs = require('fs'), { page } = require('./mill_lib');
(async () => {
  const [out, id, views = 'all', looks = 'new,classic', sec = '25', weather = 'sun', js = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 820, height: 900 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600))); p.on('console', m => console.log('log', m.text()));
  await p.setContent(page()); const all = await p.evaluate(o => open_(o), { id, weather, look: looks.split(',')[0] }); if (js) await p.evaluate(f => sim_(f), js); console.log(await p.evaluate(s => run_(s), +sec));
  for (const look of looks.split(',')) for (const v of views === 'all' ? all : views.split(',')) {
    await p.evaluate(([l, v]) => { look_(l); view_(v.startsWith('[') ? JSON.parse(v.replace(/;/g, ',')) : v); live_(50); }, [look, v]);
    const u = await p.evaluate(() => cv.toDataURL('image/jpeg', 0.92)), f = `${out}/${id}_${v.replace(/\W+/g, '_')}_${look}.jpg`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f, JSON.stringify(await p.evaluate(() => time_(40))));
  }
  await b.close();
})();
