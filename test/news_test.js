// What's new: once on each phone, only for a company that has played; the language can be changed in the card; back closes it
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), out = process.env.SHOT;
  const open = async (days, w = 384, h = 780, locale = 'en-US', econ) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1.5, locale }), p = await c.newPage(); p.er = []; p.on('pageerror', e => p.er.push(e.message));
    await p.route('**/*', r => r.request().url().startsWith('http://t.local/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await c.addInitScript(() => localStorage.setItem('rc_kit.dev', '1')); await p.goto('http://t.local/'); await p.waitForSelector('#bNew');
    await p.evaluate(() => bNew.click()); await p.waitForTimeout(400); await p.evaluate(() => bGo.click()); await p.waitForTimeout(1500);
    const s0 = await p.evaluate(() => localStorage.rc_save_v5), fresh = await p.evaluate(() => [localStorage.rc_news || '', !!document.getElementById('newsCard')]);
    const s = JSON.parse(s0); s.day = days + 1; s.stats.days = days; s.tut = { coachOffice: 1, coachShift: 1 }; if (econ) { s.econ = econ; delete s.whatsNew6; }
    await c.addInitScript(v => { if (!sessionStorage.z) { sessionStorage.z = 1; localStorage.setItem('rc_save_v5', v); localStorage.removeItem('rc_news'); } }, JSON.stringify(s));
    await p.reload(); await p.waitForSelector('#bCont'); await p.waitForTimeout(300); await p.evaluate(() => bCont.click()); await p.waitForTimeout(1500); p.fresh = fresh; return p;
  };
  const has = (p, id = 'newsCard') => p.evaluate(i => !!document.getElementById(i), id);
  let p = await open(6);
  ok(p.fresh[0] && !p.fresh[1], 'a new player gets no card');
  ok(await has(p), 'a company that has played gets the card'); if (out) await p.screenshot({ path: out + '-en.png' });
  await p.tap('#newsCard [data-lang=tr]'); await p.waitForTimeout(400);
  const t = await p.evaluate(() => newsCard.innerText); ok(/Yenilikler/i.test(t) && !/The |You /.test(t), 'one tap: the whole card is in Turkish'); if (out) await p.screenshot({ path: out + '-tr.png' });
  await p.tap('#newsOk'); await p.waitForTimeout(400); ok(!await has(p), 'Continue closes it');
  ok(await p.evaluate(() => localStorage.rc_lang || Object.values(localStorage).includes('tr')), 'the language is kept'); if (out) await p.screenshot({ path: out + '-office.png' });
  await p.reload(); await p.waitForSelector('#bCont'); await p.waitForTimeout(300); await p.evaluate(() => bCont.click()); await p.waitForTimeout(1800); ok(!await has(p), 'it does not come again');
  ok(!p.er.length, 'no errors ' + p.er);
  p = await open(6, 780, 360, 'tr-TR'); ok(await has(p), 'landscape, Turkish phone'); if (out) await p.screenshot({ path: out + '-land.png' });
  await p.evaluate(() => newsOk.scrollIntoView()); await p.tap('#newsOk'); ok(!await has(p), 'landscape: the button can be reached');
  p = await open(6, 384, 780, 'en-US', 1); ok(await has(p) && !await has(p, 'wnCard'), 'an old company: this card first'); await p.tap('#newsOk'); await p.waitForTimeout(1500); ok(await has(p, 'wnCard'), 'then the offer of the longer economy');
  await b.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
})();
