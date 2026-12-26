// Shared by draw_calls_test.js and hitch_test.js: a full plant on the small test page (look_page.js), and a count of what one
// picture asks of the graphics chip. In the page: full(o) builds the scene, count(n) runs n pictures and gives the averages.
const { html } = require('./look_page');
const KIT = { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, sikt: true, kjegle: true, vsi: true, scalper: true, vfd: true, lights: true };
const CSS = [70, 90, 150, 200, 255];
const EVERY = { kjegle: true, cone: 2, vsi: true, hsi: true, gyr: true, sizer: true, mill: true, rolls: true, power: true, screen2: true, wash: true, rail: true };   // (every machine in the yard)
// o: every: all the machines too; tier, look, view: 'near' | 'close' | 'all', kit: everything bought, secs, dpr
const inPage = `
window.full = (o) => {
  const css = ${JSON.stringify(CSS)}[o.tier], up = Object.assign({ loader: Math.min(3, Math.max(1, o.tier)), vfd: true, breaker: 2, hydro: true }, o.kit || o.every ? ${JSON.stringify(KIT)} : {}, o.every ? ${JSON.stringify(EVERY)} : {});
  const key = [o.tier, o.every ? 2 : o.kit ? 1 : 0, o.seed || 0].join(); let F = fulls[key];
  __seed(7); __t = 1000; Look.set(o.look || 'classic'); if (!window.__init) { Render.init(cv); window.__init = 1; }
  if (!F) {
    const s = Career.newGame('Full'); s.seed = 9; s.day = 130; s.tier = o.tier; s.plates0 = 0.2; s.css = css; s.feedMm = 420; Object.assign(s.up, up);
    const w = { kind: 'sun', wet: 0, temp: 10 }, sim = new Sim(s, { seed: 4242 + (o.seed || 0), weather: w }); F = fulls[key] = { sim, s, w, pile: 0 };
    sim.start(); for (let i = 0; i < (o.secs || 12) * 120; i++) { tick(F); sim.fx.length = 0; } sim.pileT = 260;
  }
  S = { sim: F.sim, s: F.s, w: F.w, o: Object.assign({ hour: 10 }, o) }; FULL = F;
  const W = o.w || 390, H0 = o.h || 844, w1 = Math.min(W, H0 * 9 / 16), h1 = Math.max(w1 * 16 / 9, Math.min(H0, w1 * 2.3)); Render.resize(w1, h1, o.dpr || 2); cv.style.width = w1 + 'px'; cv.style.height = h1 + 'px';
  Render.resetView(); if (o.view === 'all') Render.showAll(F.sim); else if (o.view === 'close') Render.zoomAt(F.sim, 330, 640, 1.9);
  for (let i = 0; i < (o.warm || 120); i++) pic(); return { rocks: F.sim.rocks.length, parts: F.sim.parts.length, items: F.sim.loader.items ? F.sim.loader.items.length : 0 };
};
window.COW = { n: 0, who: {} };   // sheets written to after they have been copied from in the same picture (recArea(true) starts one): the browser then copies the whole sheet
let picNo = 0; const readAt = new WeakMap();
const fulls = {}; let FULL = null, SIMMS = 0;
const mats = (sim) => () => [MATS.marmor, MATS.gneis, MATS.gabbro][(sim.rng() * 3) | 0];
const tick = (F) => { const sim = F.sim; if (sim.feederRoom() && !sim.loader.busy && sim.loader.cd <= 0) { const it = []; for (let k = 0; k < Sim.truckBuckets(sim.up.loader); k++) it.push(...sim.makeLoad(mats(sim), Sim.blastSpec(F.s))); sim.callLoader(it, false); }
  sim.step(1 / 120); if (sim.m.state === 'trip' && sim.m.timer <= 0) { sim.clearChamber(); } if (sim.m.state === 'stop') sim.start(); };
window.pic = () => { __t += 16.7; const a = __now(); tick(FULL); tick(FULL); SIMMS = __now() - a; draw(1 / 60); };
// counts by patching the canvas prototype: on the visible canvas (scr) and on all others (off)
const N = {}; let on = false, last = null, srcs = null; const zero = () => Object.assign(N, { fill: 0, stroke: 0, rect: 0, img: 0, sw: 0, src: 0, mpx: 0, grad: 0, cvs: 0, offFill: 0, offImg: 0, save: 0, clip: 0, text: 0, ops: 0, px: 0 }); const WHO = {};
const who = (k, n = 1) => { if (!window.TRACE) return; const st = new Error().stack.split('\\n').slice(3).map(l => (/at (?:Object\\.)?([\\w.$]+)/.exec(l) || [])[1]).filter(x => x && x !== 'anonymous'), id = k + ' ' + (st[0] || '?') + ' < ' + (st[1] || '') + ' < ' + (st[2] || ''); WHO[id] = (WHO[id] || 0) + n; };
{ const P = CanvasRenderingContext2D.prototype, wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { if (on) f(this, a); return o.apply(this, a); }; };
  // the pixels of the screen under a rectangle (in Mpx): its share of its own box, inside the screen
  const area = (g, x, y, w, h) => { const m = g.getTransform(), X = [x, x + w, x, x + w].map((u, i) => u * m.a + (i > 1 ? y + h : y) * m.c + m.e), Y = [x, x + w, x, x + w].map((u, i) => u * m.b + (i > 1 ? y + h : y) * m.d + m.f), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), full = (x1 - x0) * (y1 - y0) || 1; return Math.abs(w * h * (m.a * m.d - m.b * m.c)) / full * Math.max(0, Math.min(x1, cv.width) - Math.max(x0, 0)) * Math.max(0, Math.min(y1, cv.height) - Math.max(y0, 0)) / 1e6; };
  const nonSrc = (g) => { if (last !== 0) { last = 0; } };
  wrap('fill', (g) => { if (g.canvas === cv) { N.fill++; nonSrc(g); who('fill'); } else { N.offFill++; who('offFill'); } });
  wrap('stroke', (g) => { if (g.canvas === cv) { N.stroke++; nonSrc(g); who('stroke'); } });
  wrap('fillRect', (g, a) => { if (g.canvas === cv) { N.rect++; nonSrc(g); N.mpx += area(g, a[0], a[1], a[2], a[3]); who('rect'); } });
  wrap('fillText', (g) => { if (g.canvas === cv) { N.text++; nonSrc(g); } });
  wrap('clip', (g) => { if (g.canvas === cv) { N.clip++; who('clip'); } }); wrap('save', (g) => { if (g.canvas === cv) N.save++; });
  wrap('drawImage', (g, a) => { if (g.canvas !== cv) { N.offImg++; who('offImg'); return; } N.img++; if (a[0] !== last) { N.sw++; last = a[0]; } srcs.add(a[0]); const c = a[0], x = a.length > 5 ? a[5] : a[1], y = a.length > 5 ? a[6] : a[2], w = a.length > 5 ? a[7] : a.length > 3 ? a[3] : c.width, h = a.length > 5 ? a[8] : a.length > 3 ? a[4] : c.height; const A = area(g, x, y, w, h); N.mpx += A; who('img'); if (window.TRACE) who('MPX', A * 100); });
  for (const n of ['createLinearGradient', 'createRadialGradient', 'createPattern']) wrap(n, () => { N.grad++; who('grad'); });
  const ce = document.createElement.bind(document); document.createElement = (t, ...r) => { if (on && t === 'canvas') { N.cvs++; who('cvs'); } return ce(t, ...r); };
}
// how many Mpx of hidden canvases are written to: recArea(true) … recArea(false) gives the sum. Copies, clears and rectangles count for the pixels they
// touch, a path for the whole canvas; the sheets of stones, grains and dust do not count (only small cells of them are written)
const TOUCH = new Map(); let recA = false; window.recArea = (v) => { let t = 0; for (const [a] of TOUCH.values()) t += a; if (v) { TOUCH.clear(); picNo++; } recA = v; return t; };
{ const P = CanvasRenderingContext2D.prototype, sheet = (c) => c.width === 1024 && /^(512|704|1024|2048)$/.test(c.height) || c.width === 768 && c.height === 768 || c.width === 2048 && c.height === 2048;   // (render.js: cells, grains, sprites, puffs)
  const area = (g, x, y, w, h) => { const m = g.getTransform(), W = Math.abs(w * m.a) + Math.abs(h * m.c), H = Math.abs(w * m.b) + Math.abs(h * m.d); return Math.min(W, g.canvas.width) * Math.min(H, g.canvas.height) / 1e6; };
  for (const n of ['fill', 'stroke', 'fillRect', 'drawImage', 'clearRect', 'putImageData', 'fillText']) { const o = P[n]; P[n] = function (...a) { const c = this.canvas; if (recA && c !== cv && sheet(c) && readAt.get(c) === picNo) { readAt.delete(c); COW.n++; const k = new Error().stack.split('\\n').slice(2, 6).map(l => (/at (?:Object\\.)?([\\w.$]+)/.exec(l) || [])[1]).join('<'); COW.who[k] = (COW.who[k] || 0) + 1; } if (recA && n === 'drawImage' && sheet(a[0])) readAt.set(a[0], picNo); if (recA && c !== cv && !sheet(c)) { const full = c.width * c.height / 1e6; let t = TOUCH.get(c); if (!t) { const st = new Error().stack.split('\\n').slice(2).map(l => (/at (?:Object\\.)?([\\w.$]+)/.exec(l) || [])[1]).filter(x => x && !/^(P|anonymous|Array|window|evalmachine|Script|page)/.test(x)); TOUCH.set(c, t = [0, st.slice(0, 9).join('<')]); }
    if (t[0] < full) t[0] = Math.min(full, Math.max(t[0], n === 'drawImage' ? (a.length > 5 ? area(this, a[5], a[6], a[7], a[8]) : area(this, a[1], a[2], a.length > 3 ? a[3] : a[0].width, a.length > 3 ? a[4] : a[0].height)) : n === 'fillRect' || n === 'clearRect' ? area(this, ...a) : full)); if (/drawFxFront/.test(t[1])) t[0] = 0; } return o.apply(this, a); }; } }
// (mb: the size of all the pictures copied to the screen in one picture, whole canvases. Over 32 MB the browser stops in the middle and draws
// what it has so far, on our time: 5 to 30 ms on a phone. big: which they were in the worst picture)
window.mbOf = (S) => { let t = 0; for (const c of S) t += c.width * c.height * 4 / 1048576; return t; };
window.count = (n) => { let mb = 0, big = ''; zero(); for (const k in WHO) delete WHO[k]; let srcN = 0; for (let i = 0; i < n; i++) { __t += 16.7; tick(FULL); tick(FULL); on = true; last = null; srcs = new Set(); draw(1 / 60); on = false; srcN += srcs.size; const m = mbOf(srcs); if (m > mb) { mb = m; big = [...srcs].map(c => [c.width * c.height * 4 / 1048576, c.width + 'x' + c.height]).sort((a, b) => b[0] - a[0]).slice(0, 30).map(x => x[0].toFixed(1) + ' ' + x[1]).join(', '); } } const r = {}; for (const k in N) r[k] = N[k] / n; r.src = srcN / n; r.mb = mb; r.big = big; r.screen = cv.width * cv.height / 1e6; r.over = r.mpx / r.screen;
  const w = Object.entries(WHO).map(([k, v]) => [k, v / n]).sort((a, b) => b[1] - a[1]); return { r, w, rocks: S.sim.rocks.length, parts: S.sim.parts.length, busy: S.sim.loader.busy }; };
`;
const page = async (browser, ref = null) => { const p = await browser.newPage({ viewport: { width: 820, height: 1180 } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.setContent(html(ref)); await p.addScriptTag({ content: inPage }); return p; };
module.exports = { page, inPage };
