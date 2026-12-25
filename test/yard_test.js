// The other machines in the yard ("Show all", src/yard_draw.js): every machine alone and together, for every jaw and both looks. Without a browser.
// Is everything in the picture, does nothing stand in anything else, does a finger find it, what does a picture cost. node test/yard_test.js
const { load } = require('./fake_canvas'); const w = load(); let fails = 0, n = 0;
const ok = (c, t) => { n++; if (!c) { fails++; console.log('FAIL', t); } };
const S = { sikt: true }, C = Object.assign({ kjegle: true }, S), I = Object.assign({ hsi: true }, S);
const SETS = { none: {}, cone: C, cone250: { ...C, cone: 1 }, cone600: { ...C, cone: 2, screen2: true, power: true }, hsi: I, vsi: { vsi: true }, coneVsi: { ...C, vsi: true }, hsiVsi: { ...I, vsi: true }, mill: { mill: true }, rolls: { rolls: true }, millRolls: { mill: true, rolls: true }, sizer: { sizer: true }, gyr: { gyr: true }, gyrSizer: { gyr: true, sizer: true },
  gyrMill: { gyr: true, mill: true }, gyrCone: { ...C, gyr: true }, coneRolls: { ...C, rolls: true }, all: { ...C, vsi: true, gyr: true, sizer: true, mill: true, rolls: true, cone: 2, screen2: true, power: true, wash: true, rail: true, early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, scalper: true, lights: true } };
const WANT = (up) => ['kjegle', 'hsi', 'vsi', 'mill', 'rolls', 'sizer', 'gyr'].filter(k => up[k]).map(k => k === 'kjegle' ? 'cone' : k).sort().join();
for (const [name, up] of Object.entries(SETS)) for (const tier of [0, 1, 2, 3, 4]) for (const look of ['new', 'classic']) {
  const t = `${name} PE${tier} ${look}: `; w.scene({ tier, up, look, view: 'all', secs: 0.2, frames: 3, pile: 300, weather: 'sun', h: tier % 2 ? 640 : 844, w: tier % 2 ? 360 : 390 });
  const sim = w.S().sim, L = Render.yardLayout(sim), cam = Render.camFor(sim), mm = sim.mmpx, H = cv.height / Render.RS; ok((L ? L.ids.slice().sort().join() : '') === WANT(up), t + 'the machines are ' + (L && L.ids));
  if (!L) { ok(Render.yardHit(360, 640) === null, t + 'a tap finds something'); continue; }
  const X = (v) => cam.ox + v / mm * cam.Z, Y = (v) => cam.oy + (1130 - (v + L.h) / mm) * cam.Z, css = cv.width / Render.RS / parseFloat(cv.style.width), seen = [];
  for (const id of L.ids) { const m = L.m[id], cx = X(m.x), cy = Y((m.f + m.y + m.H) / 2); ok(X(m.x - m.w) >= 0 && X(m.x + m.w) <= 720 && Y(m.y + m.H) > 215 && Y(m.f) < H - 345, t + id + ' is not all in the picture'); ok(Render.yardHit(cx, cy) === id, t + id + ' is hit as ' + Render.yardHit(cx, cy));
    // the finger may miss by 21 css px sideways where nothing else is near
    ok(Render.yardHit(cx - 21 * css, cy) === id, t + id + ' is not found 21 px beside it'); seen.push([m.x - m.w, m.x + m.w, m.f, m.y + m.H, id]); }
  for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) { const a = seen[i], b = seen[j]; ok(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] + 1 || b[3] <= a[2] + 1, t + a[4] + ' stands in ' + b[4]); }
  for (const p of L.piles) for (const c of L.cols) { const r = p.h / 0.72; ok(p.x + r <= c.x - c.w + 200 || p.x - r >= c.x + c.w - 200, t + 'a pile lies in a tower'); }
  ok(L.belts.every(b => Math.abs((b.y1 - b.y0) / (b.x1 - b.x0)) < 1), t + 'a belt is steeper than 45 degrees: ' + L.belts.map(b => (Math.atan(Math.abs((b.y1 - b.y0) / (b.x1 - b.x0))) * 57.3).toFixed(0)));
  { const F = Machine.G.FEED; ok(Render.yardHit(cam.ox + (tier ? 300 : 500) * cam.Z, cam.oy + 700 * cam.Z) === 'jaw', t + 'the jaw is hit as ' + Render.yardHit(cam.ox + 300 * cam.Z, cam.oy + 700 * cam.Z)); void F; }
  ok(Render.yardHit(360, 40) === null, t + 'the sky is a machine'); Render.resetView(); for (let i = 0; i < 2; i++) w.draw(0.016); ok(Render.yardHit(360, 640) === null, t + 'a tap close up goes to the yard');
}
// what a picture costs: with every machine in the yard and with none, and every state of the lamps
for (const look of ['classic', 'new']) {
  w.full({ tier: 4, kit: true, view: 'all', look, warm: 5 }); const up = w.S().sim.up; for (const k of ['cone', 'vsi', 'gyr', 'sizer', 'mill', 'rolls', 'kjegle', 'sikt']) up[k] = true; Render.showAll(w.S().sim); for (let i = 0; i < 400; i++) w.pic();
  const P = CanvasRenderingContext2D.prototype, o = {}, c = { drawImage: 0, fill: 0, stroke: 0, createLinearGradient: 0, createRadialGradient: 0 }, src = new Set(); for (const k in c) { o[k] = P[k]; P[k] = function (...a) { if (/at (?:Object\.)?(live|lights|copy)\b/.test(new Error().stack)) { c[k]++; if (k === 'drawImage') src.add(a[0]); } return o[k].apply(this, a); }; }
  for (let i = 0; i < 60; i++) { w.S().o.opt = { plant: { cone: { state: ['run', 'warn', 'stop'][i % 3] }, gyr: { state: 'stop' }, jaw: { state: 'run' } } }; w.pic(); } for (const k in c) P[k] = o[k];
  console.log(`${look}: the yard's live part is ${(c.drawImage / 60).toFixed(1)} copies from ${src.size} sheet, ${(c.fill / 60).toFixed(1)} fills, ${(c.stroke / 60).toFixed(1)} lines a picture`); ok(c.drawImage / 60 <= 60 && c.drawImage > 0 && src.size === 1 && !c.fill && !c.stroke && !c.createLinearGradient && !c.createRadialGradient, look + ': the live part costs too much');
}
console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} passed`); process.exit(fails ? 1 : 0);
