// The What's new card (28.12.2026): once for a player who had the card about languages and looks, never with it, never for a new company. node test/news_test.js   SHOT=prefix
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), load = require('./load'), { Career } = load(load.all()); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  for (const [who, days, look, lang] of [['old', 9, '1', 'en'], ['old', 9, '1', 'ru'], ['first', 9, null, 'en'], ['new', 0, null, 'en']]) {
    const s = Career.newGame('News Ltd'); s.day = days + 1; s.stats.days = days; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now(); const c = await b.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, deviceScaleFactor: 1.5 }), p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await c.addInitScript(([v, k, l]) => { if (localStorage.rc_save_v5) return; localStorage.setItem('rc_lang', l); localStorage.setItem('rc_save_v5', v); if (k) localStorage.setItem('rc_look_card', k); }, [JSON.stringify(s), look, lang]); await p.route('**/*', r => r.request().url().startsWith('http://localhost/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    const go = async () => { await p.goto('http://localhost/'); await p.waitForSelector('#bCont'); await p.evaluate(() => bCont.click()); await p.waitForTimeout(3500); return p.evaluate(() => ({ news: !!document.getElementById('newsCard'), look: !!document.getElementById('lookCard'), n: document.querySelectorAll('#newsCard li').length })); };
    const A = await go(); if (process.env.SHOT && A.news) await p.screenshot({ path: `${process.env.SHOT}${lang}.png` });
    if (who === 'old') { ok(A.news && !A.look && A.n >= 1 && A.n <= 6, `${lang}: the card is there, with this update only`); await p.evaluate(() => newsAll.click()); await p.waitForTimeout(200); ok(await p.evaluate(() => document.querySelectorAll('#newsCard li').length > 10), '  all the news from it'); await p.evaluate(() => newsOk.click()); const B = await go(); ok(!B.news && !B.look, '  and not a second time'); }
    else if (who === 'first') { ok(A.look && !A.news, 'never played with the new looks: only that card'); await p.evaluate(() => lookOk.click()); const B = await go(); ok(!B.news && !B.look, '  and nothing the next time'); }
    else ok(!A.news && !A.look, 'a new company: no card'); ok(!er.length, '  no errors ' + er); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
})();
