// Graphics Classic / New: Classic looks as it did at 14bdd0f (26.12.2026: the plant on one line, the ground a cut; before that 457f199), also after New has been on. Until 25.12.2026 it was the same
// pixel for pixel; now its stones, shadows, grains and dust are copied from finished pictures (many times cheaper for a phone), so
// a stone's light may be a few degrees behind and edges are filtered a little differently. What is allowed: a mean difference of
// MEAN (of 255), and SHARE of the pixels more than 24 off in any colour, no BLOCK of 32 × 32 pixels that differs by more on average.
// node test/look_test.js [git revision to compare Classic with]
const { chromium } = require('playwright'), { html } = require('./look_page');
const REF = process.argv[2] || '14bdd0f', SAVE = process.argv[3];   // the game before the New look; a folder for the pictures
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SC = { 'tier 0 close': { tier: 0 }, 'tier 0 show all': { tier: 0, view: 'all', pile: 200 }, 'tier 1 rain': { tier: 1, weather: 'rain' }, 'tier 1 fog show all': { tier: 1, weather: 'fog', view: 'all' }, 'tier 1 zoom': { tier: 1, view: { zoom: 0.45, dx: 60 } },
  'tier 2 snow, everything bought, show all': { tier: 2, day: 200, weather: 'snow', view: 'all', pile: 900, truck: 3, up: { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, vfd: true, autogrease: true, sikt: true, scalper: true } },
  'tier 3 dark with lights': { tier: 3, day: 190, hour: 7.2, weather: 'overcast', up: { lights: true } }, 'tier 4 360x640': { tier: 4, w: 360, h: 640 }, 'tier 4 tablet show all': { tier: 4, w: 820, h: 1180, view: 'all' } };
(async () => {
  const b = await chromium.launch(), errs = [], open = async (ref) => { const p = await b.newPage({ viewport: { width: 820, height: 1180 } }); p.on('pageerror', e => errs.push(e.message)); await p.setContent(html(ref)); await p.evaluate(() => { window.Studio = { isDev: () => true }; }); return p; };
  const MEAN = 1, SHARE = 0.01, BLOCK = 14;
  const cmp = (a, c, w) => { if (a.length !== c.length) return { same: false, other: true, txt: 'another size' }; const x = Buffer.from(a, 'base64'), y = Buffer.from(c, 'base64'), B = new Float64Array(Math.ceil(w / 32) * Math.ceil(x.length / 4 / w / 32)); let sum = 0, off = 0; const n = x.length / 4, bw = Math.ceil(w / 32);
    for (let i = 0; i < n; i++) { const o = i * 4, d = Math.max(Math.abs(x[o] - y[o]), Math.abs(x[o + 1] - y[o + 1]), Math.abs(x[o + 2] - y[o + 2])); sum += d; if (d > 24) off++; B[((i / w | 0) >> 5) * bw + ((i % w) >> 5)] += d / 1024; }
    const mean = sum / n, share = off / n, block = Math.max(...B); return { same: mean <= MEAN && share <= SHARE && block <= BLOCK, other: mean > 6, txt: `mean ${mean.toFixed(2)}, ${(share * 100).toFixed(2)} % of the pixels, worst block ${block.toFixed(1)}` }; };
  // (the load leaves the truck a few stones a step now: here as before, so that the stones lie in the same places)
  const take = async (p, o) => { await p.evaluate(o => { Sim.TIP = 1e9; scene(o); }, o); return p.evaluate(() => pixels()); };
  for (const n in SC) {
    const o = Object.assign({ weather: 'sun', secs: 5, dpr: 1, frames: 220 }, SC[n]);
    // a fresh page each; both draw the scene three times, the new code with New in the middle
    const old = await open(REF), now = await open(null), a = await take(old, o), c = await take(now, o), w = await now.evaluate(() => cv.width), r = cmp(a, c, w); ok(r.same, `Classic, ${n}: the same picture (${r.txt})`); if (SAVE) for (const [k, p] of [['old', old], ['now', now]]) require('fs').writeFileSync(`${SAVE}/${n.replace(/\W+/g, '_')}_${k}.png`, Buffer.from((await p.evaluate(() => cv.toDataURL())).split(',')[1], 'base64'));
    const b2 = Object.assign({}, o, { frames: 400 });   // (the stones are repainted a few a frame)
    await take(old, o); const nw = await take(now, Object.assign({}, o, { look: 'new' })), r2 = cmp(a, nw, w); ok(r2.other, `New, ${n}: another picture (${r2.txt})`);
    { const l1 = await now.evaluate(() => Render.cropLeft()); ok(l1[0] + l1[1] === 0, `the machine's layers have nothing outside the parts that are drawn (${l1})`); } const r3 = cmp(await take(old, b2), await take(now, b2), w); ok(r3.same, `back to Classic, ${n} (${r3.txt})`); { const l1 = await now.evaluate(() => Render.cropLeft()); ok(l1[0] + l1[1] === 0, `and in Classic (${l1})`); } await old.close(); await now.close();
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
