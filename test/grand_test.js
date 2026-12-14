// grand project: offered at 200,000 t with the biggest jaw, accepted as one, completed → final milestone
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 405, height: 720 } }); await p.addInitScript(() => { window.RC_NOTOUR = 1; try { localStorage.setItem('rc_kit.dev', '1'); } catch (e) {} }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') }));
  await p.goto('http://test.local/');
  const out = await p.evaluate(() => {
    const s = Career.newGame('T'); s.tier = 3; s.up.sikt = true; s.up.kjegle = true; s.stats.totalT = Career.grandT(s) + 5000; s.stats.days = 180; s.money = 5e6; s.prodAvg = 2500;
    const D = { tonnes: 0, fedT: 0, kWh: 0, hist: new Array(12).fill(0), byMat: {}, dumps: 0, crushes: 0, blows: 0 };
    const r = []; try { Career.endDay(s, D, null); } catch (e) { r.push('endDay err ' + e.message); }
    const g = s.offers.filter(o => o.grand); r.push('grand offers ' + g.length + ' ' + g.map(o => o.key + ':' + o.t).join(','));
    r.push('accept ' + Career.acceptOffer(s, g[0].id) + ' contracts ' + s.contracts.length + ' state ' + s.grand.state);
    for (const c of s.contracts) { c.made = c.t - 5; s.stock[c.key] = (s.stock[c.key] || 0) + 10; }
    try { Career.endDay(s, D, null); } catch (e) { r.push('endDay2 err ' + e.message); }
    r.push('after: state ' + s.grand.state + ' contracts ' + s.contracts.length);
    r.push('final goal ' + Career.checkGoals(s, null).map(x => x.id).join(','));
    return r;
  });
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no errors'); await b.close();
})();
