// The whole plant on one line ("Show all", src/yard_draw.js): every set of machines, every jaw, both looks. Without a browser.
// Is the stone led from right to left, coarse to fine, does everything stand on the ground, does nothing stand in anything else, is it all in
// the picture, does a finger find it, does the backdrop move evenly, what does a picture cost. node test/yard_test.js
// (that nothing is painted below the ground line: test/yard_shot.js, pixel by pixel)
const { load } = require('./fake_canvas'); const w = load(); let fails = 0, n = 0;
const ok = (c, t) => { n++; if (!c) { fails++; if (fails < 40) console.log('FAIL', t); } };
const S = { sikt: true }, C = { kjegle: true, ...S }, I = { hsi: true, ...S }, KIT = { screen2: true, power: true, wash: true, rail: true, early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, scalper: true, lights: true };
const SETS = { none: {}, sikt: S, kit: KIT, cone: C, cone250: { ...C, cone: 1 }, cone600: { ...C, cone: 2 }, hsi: I, vsi: { vsi: true }, coneVsi: { ...C, vsi: true }, hsiVsi: { ...I, vsi: true }, mill: { mill: true }, rolls: { rolls: true }, millRolls: { mill: true, rolls: true }, sizer: { sizer: true }, sizerMill: { sizer: true, mill: true }, gyr: { gyr: true }, gyrSizer: { gyr: true, sizer: true }, gyrMill: { gyr: true, mill: true }, gyrCone: { ...C, gyr: true }, coneRolls: { ...C, rolls: true }, all: { ...C, ...KIT, cone: 2, vsi: true, gyr: true, sizer: true, mill: true, rolls: true } };
const STAGE = { gyr: 1, cone: 2, hsi: 2, sizer: 2, mill: 3, rolls: 3, vsi: 3 }, WANT = (up) => ['kjegle', 'hsi', 'vsi', 'mill', 'rolls', 'sizer', 'gyr'].filter(k => up[k]).map(k => k === 'kjegle' ? 'cone' : k).sort().join();
let widest = 0;
for (const [name, up] of Object.entries(SETS)) for (const tier of [0, 1, 2, 3, 4]) for (const look of ['new', 'classic']) {
  const t = `${name} PE${tier} ${look}: `; w.scene({ tier, up, look, view: 'all', secs: 0.2, frames: 2, pile: 300, weather: 'sun', h: tier % 2 ? 640 : 832, w: tier % 2 ? 360 : 384 });
  const sim = w.S().sim, L = Render.yardLayout(sim), mm = sim.mmpx, H = cv.height / Render.RS, F = Machine.G.FEED; let cam = Render.camFor(sim);
  ok(1000 * cam.Z / mm > 25 && L.ids.length + 1 > 0, t + 'opens at ' + (1000 * cam.Z / mm).toFixed(1) + ' units a metre'); { const f = L.ids.length ? L.m[L.ids[L.ids.length - 1]] : null; if (f) { Render.showAround(sim, f.id); const c = Render.camFor(sim), x = c.ox + f.x / mm * c.Z; ok(x > 60 && x < 660 && Render.isFar(sim), t + f.id + ' is not in the middle: ' + x.toFixed(0)); } }
  Render.showAll(sim, null, true); for (let i = 0; i < 2; i++) w.draw(0.016); cam = Render.camFor(sim); ok(L.ids.slice().sort().join() === WANT(up), t + 'the machines are ' + L.ids);
  const X = (v) => cam.ox + v / mm * cam.Z, Y = (v) => cam.oy + (1130 - v / mm) * cam.Z, css = cv.width / Render.RS / parseFloat(cv.style.width); widest = Math.max(widest, L.B - L.A);
  ok(Math.abs(Y(0) / H - 0.61) < 0.005, t + 'the ground line is at ' + (Y(0) / H).toFixed(2) + ' of the height');
  // on the ground, never below it
  ok(L.belts.every(b => b.y0 > 0 && b.y1 > 0), t + 'a belt under the ground'); for (const id of L.ids) ok(L.m[id].y >= 0, t + id + ' under the ground');
  // coarse to the right, fine to the left; each belt goes to the left and starts where the last one ended
  for (const a of L.ids) for (const b of L.ids) if (STAGE[a] < STAGE[b]) ok(L.m[a].x > L.m[b].x, t + a + ' is not to the right of ' + b); for (const id of L.ids) ok(L.m[id].x < -1000, t + id + ' stands in the jaw'); ok(L.belts.every(b => b.x1 < b.x0), t + 'a belt runs to the right');
  { const low = L.belts.filter(b => !b.high && !b.share), st = sim.stacker().head.x * mm; if (L.ids.length) { ok(L.G.some(g => g.direct) || Math.abs(low[0].x0 - st) < 2500, t + 'the first belt does not start at the heap'); for (let i = 1; i < low.length; i++) ok(low[i].x0 <= low[i - 1].x0 && (low[i].x0 >= low[i - 1].x1 - 200 || L.lifts.some(q => q.x > low[i].x0 && q.x < low[i - 1].x1)), t + 'belts ' + i + ' do not meet: ' + low[i].x0.toFixed(0) + ' ' + low[i - 1].x1.toFixed(0)); ok(Math.abs(low[low.length - 1].x1 - L.piles[0]) < 1500, t + 'the last belt misses the pile'); } }
  ok(L.belts.every(b => Math.abs((b.y1 - b.y0) / (b.x1 - b.x0)) < 1), t + 'a belt is steeper than 45 degrees');
  // nothing in anything else
  const box = L.ids.map(id => { const m = L.m[id]; return [m.x - m.w, m.x + m.w, id]; }).concat(Object.entries(L.at).map(([id, a]) => [a.x, a.x + a.w, id]), [[-900, F.x1 * mm + 12000, 'jaw']]); if (L.piles) L.piles.forEach((x, i) => box.push([x - 3300, x + 3300, 'pile' + i]));
  for (let i = 0; i < box.length; i++) for (let j = 0; j < i; j++) ok(box[i][1] <= box[j][0] + 60 || box[j][1] <= box[i][0] + 60, t + box[i][2] + ' stands in ' + box[j][2]);
  const seen = {}; for (const id of L.ids) { const m = L.m[id], cx = X(m.x), top = Y(L.top), cy = Y(m.y + m.H / 2), bd = Render.yardBoard(m, mm / cam.Z);
    ok(bd.w * cam.Z / mm / css <= 95.5 && bd.h * cam.Z / mm / css <= 16.5 && bd.w <= m.wide + 400, t + id + ': the board is too big'); ok(X(m.x - m.w) >= -2 && X(m.x + m.w) <= 722 && top > 200, t + id + ' is not all in the picture'); ok(Render.yardHit(cx, cy) === id, t + id + ' is hit as ' + Render.yardHit(cx, cy)); ok(Render.yardHit(cx, cy - 22 * css) === id, t + id + ' is not found 22 px above'); seen[id] = 1; }
  ok(Render.yardHit(X(F.x0 * mm + 300), Y(700)) === 'jaw', t + 'the jaw is hit as ' + Render.yardHit(X(F.x0 * mm + 300), Y(700))); ok(Render.yardHit(360, 40) === null, t + 'the sky is a machine');
  if (tier % 2) continue;
  // from "Show all" to the close-up: the backdrop grows and moves a little at each step, never a jump
  let P = cam; const q0 = { k: 1, y: 0 }; for (let i = 0; i < 60; i++) { Render.zoomAt(sim, 360, H * 0.5, 1.05); const c = Render.camFor(sim); if (Render.isFar(sim)) ok(Math.abs((c.oy + 1130 * c.Z) / H - 0.61) < 0.005, t + 'the ground line moves while the view is far'); for (const pl of ['range', 'face']) { const M = Look.planeMap(pl, sim, P, c), y = M.ty + M.k * H * 0.6 - H * 0.6; ok(M.k >= 0.999 && M.k < 1.035 && Math.abs(y) < 26 && Math.abs(M.tx + M.k * 360 - 360) < 6, t + `${pl} jumps at step ${i}: ${M.k.toFixed(3)} ${y.toFixed(1)} ${(M.tx + M.k * 360 - 360).toFixed(1)}`); if (pl === 'face') q0.k *= M.k; } P = c; } ok(q0.k > 1.05 && q0.k < 3, t + 'the face grows ' + q0.k.toFixed(2) + ' times');
  // all the way left and right: everything can be brought into the picture
  Render.showAll(sim, null, true); for (const d of [900, -900]) { for (let i = 0; i < 40; i++) Render.panBy(sim, d, 0); const c = Render.camFor(sim); for (const [a, b, id] of box) if (d > 0 ? b < L.A : a > L.B) ok(d > 0 ? c.ox + a / mm * c.Z > -700 : c.ox + b / mm * c.Z < 1420, t + id + ' cannot be reached'); }
  Render.resetView(); for (let i = 0; i < 2; i++) w.draw(0.016); ok(Render.yardHit(360, 640) === null, t + 'a tap close up goes to the yard');
}
console.log('widest "Show all": ' + (widest / 1000).toFixed(1) + ' m');
// what a picture costs with every machine there and every state of the lamps
for (const look of ['classic', 'new']) {
  w.full({ tier: 4, kit: true, view: 'all', look, warm: 5 }); const up = w.S().sim.up; for (const k of ['cone', 'vsi', 'gyr', 'sizer', 'mill', 'rolls', 'kjegle', 'sikt']) up[k] = true; Render.showAll(w.S().sim, null, true); for (let i = 0; i < 400; i++) w.pic();
  const P = CanvasRenderingContext2D.prototype, o = {}, c = { drawImage: 0, fill: 0, stroke: 0, createLinearGradient: 0, createRadialGradient: 0 }, src = new Set(); for (const k in c) { o[k] = P[k]; P[k] = function (...a) { if (/at (?:Object\.)?(live|lights|copy)\b/.test(new Error().stack)) { c[k]++; if (k === 'drawImage') src.add(a[0]); } return o[k].apply(this, a); }; }
  for (let i = 0; i < 60; i++) { w.S().o.opt = { plant: { cone: { state: ['run', 'warn', 'stop'][i % 3] }, gyr: { state: 'stop' }, jaw: { state: 'run' } } }; w.pic(); } for (const k in c) P[k] = o[k];
  console.log(`${look}: the yard's live part is ${(c.drawImage / 60).toFixed(1)} copies from ${src.size} sheet, ${(c.fill / 60).toFixed(1)} fills, ${(c.stroke / 60).toFixed(1)} lines a picture`); ok(c.drawImage / 60 <= 60 && c.drawImage > 0 && src.size === 1 && !c.fill && !c.stroke && !c.createLinearGradient && !c.createRadialGradient, look + ': the live part costs too much');
}
console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} passed`); process.exit(fails ? 1 : 0);
