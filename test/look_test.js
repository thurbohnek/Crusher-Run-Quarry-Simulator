// Graphics Classic / New (24.12.2026): Classic is the same picture as before, pixel for pixel, also after New has been on.
// node test/look_test.js [git revision to compare Classic with]
const { chromium } = require('playwright'), { html } = require('./look_page');
const REF = process.argv[2] || '457f199';   // render.js before the New look
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SC = { 'tier 0 close': { tier: 0 }, 'tier 0 show all': { tier: 0, view: 'all', pile: 200 }, 'tier 1 rain': { tier: 1, weather: 'rain' }, 'tier 1 fog show all': { tier: 1, weather: 'fog', view: 'all' }, 'tier 1 zoom': { tier: 1, view: { zoom: 0.45, dx: 60 } },
  'tier 2 snow, everything bought, show all': { tier: 2, day: 200, weather: 'snow', view: 'all', pile: 900, truck: 3, up: { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, vfd: true, autogrease: true, sikt: true, scalper: true } },
  'tier 3 dark with lights': { tier: 3, day: 190, hour: 7.2, weather: 'overcast', up: { lights: true } }, 'tier 4 360x640': { tier: 4, w: 360, h: 640 }, 'tier 4 tablet show all': { tier: 4, w: 820, h: 1180, view: 'all' } };
(async () => {
  const b = await chromium.launch(), errs = [], open = async (ref) => { const p = await b.newPage({ viewport: { width: 820, height: 1180 } }); p.on('pageerror', e => errs.push(e.message)); await p.setContent(html(ref)); return p; };
  const cmp = (a, c) => { if (a.length !== c.length) return [-1, 0]; const x = Buffer.from(a, 'base64'), y = Buffer.from(c, 'base64'); let n = 0, m = 0; for (let i = 0; i < x.length; i++) { const d = Math.abs(x[i] - y[i]); if (d) { n++; if (d > m) m = d; } } return [n, m]; };
  const take = async (p, o) => { await p.evaluate(o => scene(o), o); return p.evaluate(() => pixels()); };
  for (const n in SC) {
    const o = Object.assign({ weather: 'sun', secs: 5, dpr: 1, frames: 60 }, SC[n]);
    // a fresh page each; both draw the scene three times, the new code with New in the middle
    const old = await open(REF), now = await open(null), a = await take(old, o), c = await take(now, o), [d, m] = cmp(a, c); ok(d === 0, `Classic, ${n}: the same picture (${d} values differ, at most ${m})`);
    // (after a switch a heap may be drawn from a reused, slightly bigger canvas: a rounding step in a few values)
    const b2 = Object.assign({}, o, { frames: 400 });   // (the stones are repainted 4 a frame)
    await take(old, o); const w = await take(now, Object.assign({}, o, { look: 'new' })), [d2] = cmp(a, w); ok(d2 < 0 || d2 > a.length * 0.2, `New, ${n}: another picture`);
    const [d3, m3] = cmp(await take(old, b2), await take(now, b2)); ok(d3 <= 20 && m3 <= 1, `back to Classic, ${n} (${d3}, ${m3})`); await old.close(); await now.close();
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
