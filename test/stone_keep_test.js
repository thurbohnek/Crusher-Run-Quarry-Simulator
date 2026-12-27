// A stone stays the same stone when it is hit and when it breaks: its faces, its grain and its edges do not change (New look). Compared in pixels. node test/stone_keep_test.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), load = require('./load'), { Career } = load(load.all()); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(process.env.HTML || path.join(__dirname, '../index.html'), 'utf8');
  const c = await b.newContext({ viewport: { width: 700, height: 500 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await c.addInitScript(() => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_look', 'new'); });
  await p.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()); await p.goto('http://localhost/'); await p.waitForSelector('#bNew');
  const R = await p.evaluate((sv) => {
    const out = [], L = { contrast: 0.9, lx: -0.55, ly: -0.83, shadow: 0.3 }, sim = new Sim(sv); const draw = (list) => { const k = document.createElement('canvas'); k.width = k.height = 420; const g = k.getContext('2d', { willReadFrequently: true }); g.translate(210, 210); for (const [r, x, y] of list) { r.cv = null; Rocks.renderSprite(r, 1, false, true); g.save(); g.translate(x, y); Rocks.putSprite ? Rocks.putSprite(g, r.cv, r.cv.width) : g.drawImage(r.cv, -r.cv.width / 2, -r.cv.height / 2); LookM.facets(g, { a: 0 }, r, L, 1); g.restore(); } return g.getImageData(0, 0, 420, 420).data; };
    for (let s = 1; s <= 8; s++) {
      const rng = makeRng(s * 77), poly = Rocks.genBlockPoly(130, MATS.granitt, rng, 0.5), b = sim.addRock(poly, 0, 0, 0, MATS.granitt, { fol: 0.5 }), r = b.rock, A = draw([[r, 0, 0]]), cut = s * 0.7, cells = Rocks.lineCells(r.poly, [{ x: 0, y: 0, a: cut }]);
      const kids = cells.map(q => { const m = Poly.centroid(q), n = sim.addRock(q.map(e => ({ x: e.x - m.x, y: e.y - m.y, f: e.f })), 0, 0, 0, r.mat, { tex: r.tex, tox: r.tox + m.x, toy: r.toy + m.y }); return [n.rock, m.x, m.y]; }), B = draw(kids);
      let d = 0, n = 0; for (let y = 0; y < 420; y++) for (let x = 0; x < 420; x++) { const i = (y * 420 + x) * 4, u = x - 210, v = y - 210; if (A[i + 3] < 250 || B[i + 3] < 250 || Math.abs(u * Math.sin(cut) - v * Math.cos(cut)) < 26) continue; n++; d += (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3; }
      out.push(d / Math.max(1, n)); for (const q of sim.rocks.slice()) sim.removeRock(q);
    }
    return out;
  }, Object.assign(Career.newGame('Stone'), { seed: 5 })).catch(e => { ok(false, e.message.slice(0, 300)); return []; });
  ok(R.length === 8 && Math.max(...R) < 5, 'broken in two, the picture away from the break is the same (mean difference of 255: ' + R.map(v => v.toFixed(1)).join(', ') + ')'); ok(!errs.length, 'no errors ' + errs);
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
})();
