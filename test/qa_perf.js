// performance regressions (browser): node test/qa_perf.js
// 1. the quarry face (a ~0.5–2 s pixel loop) is not repainted at every shift start when nothing it is painted from changed
// 2. adaptive resolution also steps down on a phone whose every frame is slower than 100 ms
// 3. a long session (many shift cycles with panning and zooming) does not grow canvases, DOM nodes or the heap without bound
// 4. a truck load (300–500 stones) does not paint all its sprites in one frame, and the stones keep them when they slide out
// 7. adaptive resolution: a phone starts crisp, a very slow one goes below one pixel per CSS pixel, a big tablet starts at ~2 Mpx
// 5. the sky, the quarry face and the yard tile of the next shift are painted while the office shows, not in the shift's first frame
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
function baseSave() {
  const s = Career.newGame('Perf Co'); s.seed = 7; s.day = 30; s.tier = 2; s.css = 150; s.money = 900000; s.autoFeed = true; s.speed = 2;
  Object.assign(s.up, { sikt: true, kjegle: true, scalper: true, loader: 2 });
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = { shift1: 1, order1: 1, deliver1: 1, week: 1, tier1: 1, sikt: 1, t5000: 1, tier2: 1, kjegle: 1 };
  return s;
}
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  async function page(save, init) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript((sv) => {
      try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {}
      window.RC_NOTOUR = 1;
      // every canvas made, by size (weakly held: the count of live ones is read later)
      const all = []; window.__cv = all; const ce = Document.prototype.createElement;
      Document.prototype.createElement = function (t, ...a) { const e = ce.call(this, t, ...a); if (String(t).toLowerCase() === 'canvas') all.push(new WeakRef(e)); return e; };
      window.__faceN = 0; const wd = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
      Object.defineProperty(HTMLCanvasElement.prototype, 'width', { configurable: true, get: wd.get, set(v) { if (v === 2400) window.__faceN++; wd.set.call(this, v); } });
    }, JSON.stringify(save));
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width"></head><body>' + fs.readFileSync('rock-crusher.html', 'utf8') + '</body></html>' }));
    await p.goto('http://test.local/'); await p.waitForTimeout(900);
    p.cdp = await ctx.newCDPSession(p);
    return p;
  }
  const endShift = (p) => p.evaluate(() => { const ov = document.getElementById('ovMain'); if (ov.classList.contains('hidden')) { document.getElementById('bPause').click(); document.getElementById('bEnd').click(); document.getElementById('bEnd').click(); } else { const n = document.getElementById('bOtNo'); if (n) n.click(); } });
  const click = (p, id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); return !!e; }, id);
  async function cycle(p, playMs) { await endShift(p); await p.waitForTimeout(700); await click(p, 'bOff'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(playMs); }

  // 1: face cache. The weather alternates sun / overcast (dry, not winter: the same face) and later rain / sun
  {
    const p = await page(baseSave(), () => { window.__wx = ['sun', 'overcast']; const t = setInterval(() => { if (typeof Career !== 'undefined' && Career.weather && !Career.__w) { clearInterval(t); const w = Career.weather; Career.__w = w; Career.weather = (s, d) => { const r = w(s, d); r.kind = window.__wx[d % 2]; r.wet = r.kind === 'rain' ? 1 : 0; return r; }; } }, 5); });
    await click(p, 'bCont'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(1500);
    const n0 = await p.evaluate(() => window.__faceN);
    for (let i = 0; i < 3; i++) await cycle(p, 1200);
    const n1 = await p.evaluate(() => window.__faceN);
    ok(n0 >= 1 && n1 === n0, `quarry face not repainted on 3 new days with dry weather (painted ${n0} at start, ${n1 - n0} more)`);
    await p.evaluate(() => { window.__wx = ['rain', 'sun']; });
    for (let i = 0; i < 4; i++) await cycle(p, 1200);
    const n2 = await p.evaluate(() => window.__faceN);
    ok(n2 - n1 <= 1, `rain / dry alternating: face painted once more, then kept (${n2 - n1} more over 4 days)`);
    ok(!p.errs.length, 'no page errors (face cache) ' + p.errs.join(' | '));
    await p.context().close();
  }

  // 2: adaptive resolution with frames slower than 100 ms (each frame is made to take ~130 ms)
  {
    const p = await page(baseSave());
    await click(p, 'bCont'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(800);
    const w0 = await p.evaluate(() => document.querySelector('canvas').width);
    await p.evaluate(() => { const f = Render.frame; Render.frame = function (...a) { const t = performance.now(); while (performance.now() - t < 130); return f.apply(this, a); }; });
    await p.waitForTimeout(9000);
    const w1 = await p.evaluate(() => document.querySelector('canvas').width);
    ok(w1 < w0, `canvas resolution steps down when every frame takes > 100 ms (${w0} → ${w1} px wide)`);
    ok(!p.errs.length, 'no page errors (adaptive resolution) ' + p.errs.join(' | '));
    await p.context().close();
  }

  // 3: long session: shift cycles with panning and pinching; live canvases, their pixels, DOM nodes and heap stay bounded
  {
    const p = await page(baseSave()); const cdp = p.cdp; await cdp.send('HeapProfiler.enable');
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
    await click(p, 'bCont'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(1500);
    const sample = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const h = await cdp.send('Runtime.getHeapUsage'), dc = await cdp.send('Memory.getDOMCounters');
      const r = await p.evaluate(() => { let n = 0, px = 0, t512 = 0; for (const w of window.__cv) { const c = w.deref(); if (c && c.width > 0) { n++; px += c.width * c.height; if (c.width === 512 && c.height === 512) t512++; } } return { n, px, t512 }; });
      return { heap: h.usedSize / 1e6, nodes: dc.nodes, n: r.n, px: r.px / 1e6, t512: r.t512 };
    };
    const play = async () => {
      await T('touchStart', [[180, 420]]); for (let i = 1; i <= 12; i++) await T('touchMove', [[180 + Math.sin(i / 3) * 90, 420 + Math.cos(i / 4) * 120]]); await T('touchEnd', []);
      for (const [d0, d1] of [[140, 40], [40, 150]]) { await T('touchStart', [[180 - d0, 420], [180 + d0, 420]]); for (let i = 1; i <= 8; i++) { const d = d0 + (d1 - d0) * i / 8; await T('touchMove', [[180 - d, 420], [180 + d, 420]]); } await T('touchEnd', []); }
      await p.waitForTimeout(2500);
    };
    const CYC = Math.max(3, +(process.env.QA_PERF_CYCLES || 10)), S = [];
    for (let i = 0; i < CYC; i++) { await play(); await cycle(p, 1500); if (i === 1 || i === CYC - 1) S.push(await sample()); }
    const [a, z] = S; const f = (o) => `heap ${o.heap.toFixed(1)} MB, ${o.nodes} nodes, ${o.n} canvases ${o.px.toFixed(1)} Mpx`;
    console.log('     after 2 cycles: ' + f(a)); console.log(`     after ${CYC} cycles: ` + f(z));
    ok(z.n <= a.n * 1.5 + 40 && z.px <= a.px * 1.5 + 8, 'live canvases and their pixels bounded over a long session');
    ok(z.t512 <= 12 + 2 + 2, `stockpile tiles stay within their cache (12, plus 2 yard tiles): ${z.t512} live 512×512 canvases`);
    ok(z.nodes <= a.nodes * 1.3 + 300, 'DOM node count bounded over a long session');
    ok(z.heap <= a.heap * 1.6 + 10, 'JS heap bounded over a long session');
    ok(!p.errs.length, 'no page errors (long session) ' + p.errs.join(' | '));
    await p.context().close();
  }

  // 4: truck loads. Each stone of a load needs a sprite; all were painted in the first frame the truck was drawn
  //    (~0.5 s freeze at 4× CPU throttling), and again when the stones slid out onto the feeder
  {
    const p = await page(baseSave());
    await p.evaluate(() => { const C = window.__sc = { ms: 0, max: 0, n: 0, maxN: 0, after: [] }; const rs = Rocks.renderSprite;
      Rocks.renderSprite = function (...a) { const t = performance.now(); const r = rs.apply(this, a); C.ms += performance.now() - t; C.n++; return r; };
      const f = Render.frame; let was = false;
      Render.frame = function (...a) { C.ms = 0; C.n = 0; const x = f.apply(this, a); C.max = Math.max(C.max, C.ms); C.maxN = Math.max(C.maxN, C.n);
        const S = __rcSim(); if (S && !S.demo) { const busy = S.loader.busy; if (was && !busy) { const rk = S.rocks.filter(b => !b.rock.passed && !b.rock.steel); C.after.push([rk.filter(b => b.rock.cv).length, rk.length]); } was = busy; } return x; }; });
    await click(p, 'bCont'); await p.waitForTimeout(400);
    await p.evaluate(() => { __sc.max = __sc.maxN = 0; document.getElementById('bShift').click(); });
    for (let i = 0; i < 40 && !(await p.evaluate(() => __sc.after.length)); i++) await p.waitForTimeout(500);
    const r = await p.evaluate(() => window.__sc);
    ok(r.max < 25, `truck load: at most ${r.max.toFixed(1)} ms of stone sprites painted in one frame (${r.maxN} sprites)`);
    const a = r.after[0] || [0, 1];
    ok(r.after.length && a[0] >= a[1] * 0.8, `stones keep their sprites when they slide out of the truck (${a[0]} of ${a[1]} on the feeder have one when the truck leaves)`);
    ok(!p.errs.length, 'no page errors (truck load) ' + p.errs.join(' | '));
    await p.context().close();
  }

  // 5: the next shift's sky (new every day), quarry face (wet / dry alternate) and yard tile are painted in idle time
  //    while the office shows; the first frame of the shift paints none of them (it took 0.5–2 s on a slow phone)
  {
    const p = await page(baseSave(), () => {
      const t = setInterval(() => { if (typeof Career !== 'undefined' && Career.weather && !Career.__w) { clearInterval(t); const w = Career.weather; Career.__w = w; Career.weather = (s, d) => { const r = w(s, d); r.kind = ['rain', 'sun'][d % 2]; r.wet = r.kind === 'rain' ? 1 : 0; return r; }; } }, 5);
      window.__mk = []; const ce = Document.prototype.createElement;
      Document.prototype.createElement = function (t, ...a) { const e = ce.call(this, t, ...a); if (String(t).toLowerCase() === 'canvas' && window.__rec) window.__mk.push(e); return e; };
    });
    await p.evaluate(() => { const f = Render.frame; window.__first = []; Render.frame = function (...a) { const t = performance.now(); const r = f.apply(this, a);
      if (window.__rec) { window.__rec = false; const S = document.getElementById('cv'), scene = (c) => [1, 2].some(k => c.width === Math.ceil(S.width / k) && c.height === Math.ceil(S.height / k)), big = window.__mk.filter(c => c.width * c.height > 1e5 && c.width !== c.height && !scene(c)); window.__first.push({ ms: performance.now() - t, big: big.map(c => c.width + '×' + c.height).join(' '), faceN: window.__faceN }); } return r; }; });
    await click(p, 'bCont'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(1500);
    for (let i = 0; i < 3; i++) {
      await endShift(p); await p.waitForTimeout(700); await click(p, 'bOff'); await p.waitForTimeout(3000);
      await p.evaluate(() => { window.__mk = []; window.__rec = true; window.__faceN0 = window.__faceN; document.getElementById('bShift').click(); }); await p.waitForTimeout(800);
    }
    // (scene: the picture put together from the painted surroundings, and its half size far part, are new in a new light)
    const r = await p.evaluate(() => window.__first);
    console.log('     first shift frames: ' + r.map(x => x.ms.toFixed(0) + ' ms').join(', '));
    ok(r.length === 3 && r.every(x => !x.big), `no sky, mountain or quarry-face canvas painted in the first frame of a shift (${r.map(x => x.big || '-').join(' | ')})`);
    ok(!p.errs.length, 'no page errors (painting in idle time) ' + p.errs.join(' | '));
    await p.context().close();
  }

  // 7: adaptive resolution
  {
    const p = await page(baseSave());
    await click(p, 'bCont'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(600);
    const w0 = await p.evaluate(() => document.querySelector('canvas').width);
    ok(w0 === 720, `a phone (360 CSS px, DPR 2) starts at full resolution (${w0} px wide)`);
    await p.evaluate(() => { const f = Render.frame; Render.frame = function (...a) { const t = performance.now(); while (performance.now() - t < 130); return f.apply(this, a); }; });
    await p.waitForTimeout(24000);
    const r = await p.evaluate(() => { const c = document.querySelector('canvas'); return { w: c.width, cw: c.clientWidth }; });
    ok(r.w < r.cw && r.w >= r.cw * 0.74, `a very slow phone goes below one canvas pixel per CSS pixel, to 0.75 at the least (${r.w} px for ${r.cw} CSS px)`);
    ok(!p.errs.length, 'no page errors (very slow phone) ' + p.errs.join(' | '));
    await p.context().close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 800, height: 1280 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', sv); } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(baseSave()));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width"></head><body>' + fs.readFileSync('rock-crusher.html', 'utf8') + '</body></html>' }));
    await p.goto('http://test.local/'); await p.waitForTimeout(900);
    await click(p, 'bCont'); await p.waitForTimeout(400); await click(p, 'bShift'); await p.waitForTimeout(600);
    const c = await p.evaluate(() => { const c = document.querySelector('canvas'); return { w: c.width, h: c.height, cw: c.clientWidth }; });
    ok(c.w * c.h <= 2.2e6 && c.w >= c.cw, `a tablet (800×1280, DPR 2) starts at ${c.w}×${c.h} (${(c.w * c.h / 1e6).toFixed(2)} Mpx, was 3.7)`);
    ok(!errs.length, 'no page errors (tablet) ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(fail ? `${fail} FAILED` : 'all ok'); process.exit(fail ? 1 : 0);
})();
