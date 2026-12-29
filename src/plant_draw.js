/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   plant_draw.js — drawing for machines that are not the jaw: the frame around them, and the cone crusher (cone.js).
   This file is a piece of render.js: build.js puts it inside the Render closure at the mark for the plants, so it uses the
   same stones, dust, sky and ground as the game (drawRock, tintedPuff, painted, Look). Both looks: New has lit castings and
   a finish on every picture, Classic the flat paint.
   What does not move is baked into pictures (plantSpr); a picture is painted again when the zoom has come to rest, one a frame.
   ============================================================ */
  let plantZ = 0, plantHold = 0, plantFresh = 0, plantLast = -9, plantLastO = '';
  function plantLayers(sim, weather, dt, C) {
    if (PREP) { cam.zSettled = C.Z; return; }
    if (plantLast !== frameNo - 1 || plantLastO !== sim.isPlant + (sim.tier.id ?? '')) { cam.zSettled = plantZ = C.Z; plantHold = 0; }   // just opened: sharp at once
    // while the view zooms, the pictures are stretched; the sharp ones are painted when it has been still for a moment
    if (Math.abs(C.Z / (plantZ || C.Z) - 1) > 1e-4) plantHold = 0.22; else plantHold = Math.max(0, plantHold - dt); if (!plantZ || !cam.zSettled) cam.zSettled = C.Z; plantZ = C.Z; if (cam.zT > 0) cam.zT -= dt; if (plantHold <= 0) cam.zSettled = C.Z;
    const skyK = skyKeyOf(null, weather), faceK = 'plant' + weather.kind + Look.tag, gravK = gravKeyOf(weather), key = [skyK, faceK, gravK].join('|');
    if (key === lastKey) return; lastKey = key; layerGen++;
    stashSky(); const pk = 'plant|' + skyK; if (!(prePl && prePl.key === pk)) { dropSky(prePl); prePl = Object.assign({ key: pk }, drain(skyGen(null, weather, RS))); }
    layers.bgA = prePl.bgA; layers.bgB = prePl.bgB; layers.range = prePl.range; prePl = null; plKey = pk; layers.skyKey = 'plant';   // (not the jaw's sky)
    if (layers.faceKey !== faceK) { layers.face = keep(faceC, faceK, () => drain(faceGen(null, weather, { gneis: 1 }, 9)), layers.face); layers.faceKey = faceK; }
    if (layers.gravKey !== gravK) { layers.gravel = keep(gravC, gravK, () => buildGravel(weather), layers.gravel); layers.gravKey = gravK; }
  }
  // sim: a plant (sim.paint(P, L, t) draws it, sim.near(g, C) its fixed surroundings), C: camera { Z, ox, oy }
  function plantFrame(sim, C, weather, opt) {
    if (C.cx === undefined) C = Object.assign({ cx: (360 - C.ox) / C.Z, cy: (CY - C.oy) / C.Z }, C);   // (the far hills ask for the middle of the view)
    const dt = opt.dt || 0.016; view.hour = opt.hour ?? 10; view.month = null; view.camZ = C.Z; frameNo++;
    plantLayers(sim, weather, dt, C); spriteBudget = 4; litBudget = 5; plantFresh = 0; lowQ = dpr < Math.min(2, window.devicePixelRatio || 1) - 0.01;
    const L = lightAt(view.hour, weather), sx = (Math.random() - .5) * (opt.shake || sim.kick || 0) * RS, sy = (Math.random() - .5) * (opt.shake || sim.kick || 0) * RS;
    if (frameNo % 60 === 0) sweepPiles();
    ctx.setTransform(1, 0, 0, 1, 0, 0); QK = RS * clamp(Math.ceil(cam.zSettled * 4) / 4, 0.5, 1.5);
    plantOwn(sim.isPlant + (sim.tier.id ?? ''));
    // something else was on the screen last: its picture must not be pushed about under this machine (the help may pause the very first picture)
    if (!PREP) if (plantLast !== frameNo - 1 || plantLastO !== plantOwner) { sceneCam = null; sceneKey = ''; layerGen++; for (const n in planes) { drop(planes[n].c); delete planes[n]; } } plantLast = frameNo; plantLastO = plantOwner;
    // Classic works out the quarry face from the machine's scale: these are so much finer than the jaw's that it would be one wall up to the top
    const far = Look.on || !(sim.mmpx < 4) ? sim : sim._far || Object.defineProperty(sim, '_far', { value: Object.create(sim, { mmpx: { value: 5 }, near: { value: (g, C) => sim.near(g, C) } }) })._far;
    drawSceneCached(far, weather, C, sx, sy, L, dt);
    // a machine in its own units: at (x, y) of the plant, s plant units per unit of the machine
    const at = (x, y, s, f) => {
      const Z = C.Z * s, ox = C.ox + x * C.Z, oy = C.oy + y * C.Z, m = 24 / Z, q0 = QK, z0 = view.camZ;
      const b0 = base, k0 = [bz, bx, by];   // (stones are placed in one go, as at the jaw: spot, unspot)
      seen.x0 = -ox / Z - m; seen.x1 = (W - ox) / Z + m; seen.y0 = -oy / Z - m; seen.y1 = (H - oy) / Z + m; view.camZ = Z;
      QK = RS * clamp(Math.ceil(cam.zSettled * s * 4) / 4, 0.25, 1.5); ctx.setTransform(RS * Z, 0, 0, RS * Z, ox * RS + sx, oy * RS + sy); baseF = frameNo; back = 0; base = sim.isPlant === 'cone'; bz = RS * Z; bx = ox * RS + sx; by = oy * RS + sy; if (s === 1 && prepAt !== frameNo) prepAll(sim, L, weather); try { f(); } finally { base = b0; [bz, bx, by] = k0; } QK = q0; view.camZ = z0;
    };
    plantFresh = 0; sim.paint({ at, L, dt, t: opt.time || 0, weather }); nearWork();
    ctx.setTransform(RS, 0, 0, RS, 0, 0); drawWeather(weather, dt, dryIn(sim, C));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vk = cv.width + 'x' + cv.height;
    // (so soft that a quarter of the size is enough, as at the jaw)
    if (!layers.vig || layers.vigK !== vk) { drop(layers.vig); const w = Math.ceil(cv.width / 4), h = Math.ceil(cv.height / 4), v = off(w, h), g = v.getContext('2d'), rg = g.createRadialGradient(w / 2, h * 0.45, h * 0.3, w / 2, h * 0.5, h * 0.78); g.fillStyle = 'rgba(255,240,216,.05)'; g.fillRect(0, 0, v.width, v.height); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(10,12,24,0.32)'); g.fillStyle = rg; g.fillRect(0, 0, v.width, v.height); layers.vig = v; layers.vigK = vk; }
    ctx.drawImage(layers.vig, 0, 0, cv.width, cv.height);
  }

  // ---------- small helpers ----------
  const plin = (g, x0, y0, x1, y1, ...s) => { const l = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of s) l.addColorStop(t, c); return l; };
  // a baked picture, kept for the machine that is shown. Another zoom step: at most one is painted anew each frame, the others are stretched until then
  let plantPics = {}; const plantSets = {}, PIC_PX = 3.2e6; let plantOwner = '';
  function plantSpr(id, x0, y0, x1, y1, f, o) {
    const A = (x1 - x0) * (y1 - y0), k = Math.min(o && o.fine ? RS * clamp(Math.ceil(cam.zSettled * 8) / 8, 0.125, 1.5) : Math.max(QK, RS * 0.4), Math.sqrt(PIC_PX / A)), key = k.toFixed(3) + Look.tag + I18N.paint + (o && o.key !== undefined ? o.key : ''); let s = plantPics[id];
    if (s && s.key !== key && s.tag === Look.tag && plantFresh++ > 0) { ctx.drawImage(s.c, x0, y0, x1 - x0, y1 - y0); return; }
    if (!s || s.key !== key) {
      const c = off((x1 - x0) * k, (y1 - y0) * k), g = c.getContext('2d'); g.setTransform(c.width / (x1 - x0), 0, 0, c.height / (y1 - y0), -x0 * c.width / (x1 - x0), -y0 * c.height / (y1 - y0)); const keep = ctx; ctx = g; try { f(); } finally { ctx = keep; }
      if (Look.on) Look.finish(c, k, o || { light: 0.8, rimA: 0.5 }); if (s) drop(s.c); s = plantPics[id] = { key, c, tag: Look.tag }; if (DEV()) window.__sprN = (window.__sprN || 0) + 1; made();
    }
    ctx.drawImage(s.c, x0, y0, x1 - x0, y1 - y0);
  }
  // the same for what stands still behind (near): it is painted into the cached scene, so it changes only when the zoom crosses a
  // doubling. Then the old picture is stretched, new ones are painted one a frame, and when all are ready the scene is painted again
  const nearJobs = new Map(); let nearDid = false;
  function plantNear(id, x0, y0, x1, y1, f, o) {
    const g = ctx, k = Math.min(RS * Math.pow(2, clamp(Math.ceil(Math.log2(cam.zSettled || 0.5) - 0.12), -2, 1)), Math.sqrt(PIC_PX / ((x1 - x0) * (y1 - y0)))), key = k.toFixed(3) + Look.tag, s = plantPics[id];
    const paint = () => { const w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k), c = off(w, h), q = c.getContext('2d'); q.setTransform(w / (x1 - x0), 0, 0, h / (y1 - y0), -x0 * w / (x1 - x0), -y0 * h / (y1 - y0)); swapCtx(q, f); if (Look.on && o) Look.finish(c, k, o); if (plantPics[id]) drop(plantPics[id].c); plantPics[id] = { key, c, tag: Look.tag }; made(); };
    if (!s || s.tag !== Look.tag) paint(); else if (s.key !== key) nearJobs.set(id, paint); else nearJobs.delete(id);
    g.drawImage(plantPics[id].c, x0, y0, x1 - x0, y1 - y0);
  }
  function nearWork() { if (plantHold > 0 || !nearJobs.size) { if (nearDid && !nearJobs.size) { nearDid = false; layerGen++; } return; } const [id, f] = nearJobs.entries().next().value; nearJobs.delete(id); f(); nearDid = true; if (!nearJobs.size) { nearDid = false; layerGen++; } }
  // another machine: each family (game.js, FAM) has room for the pictures of one; the last one's go (a few megabytes each)
  function plantOwn(id) {
    if (plantOwner === id) return; plantOwner = id; const f = /^(cone|gyr)/.test(id) ? 'plant' : id, o = plantSets[f];
    if (!o || o.id !== id) { if (o) for (const k in o.pics) drop(o.pics[k].c); plantSets[f] = { id, pics: {} }; } plantPics = plantSets[f].pics; nearJobs.clear(); plantDust.length = 0;
  }
  // dust: thin torn tufts that drift with the wind, never a cloud. A list of its own, so the size follows the machine's scale
  const plantDust = [];
  function dustAt(x, y, n, spd, size, col, up = 30) { for (let i = 0; i < n; i++) { if (plantDust.length > 46) plantDust.shift(); const a = Math.random() * TAU, v = spd * (0.3 + Math.random() * 0.8); plantDust.push({ x: x + Math.cos(a) * size * 0.3, y: y + Math.sin(a) * size * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - up, r: size * (0.6 + Math.random() * 0.8), t: 0, max: 1.1 + Math.random() * 1.7, col, u: Math.random() * 4 | 0, f: Math.random() < 0.5 ? -1 : 1 }); } }
  // a tuft in the colour of the stone and the light: a place on the sheet of puffs the jaw has (puffAt), painted before the first copy from it
  function tuftFor(d, L) {
    const u = Look.on ? d.u : 0, c0 = mixc(d.col, L.col, 0.3).map(v => Math.round(v / 10) * 10), key = 'p' + c0.join() + u + Look.tag; let S = puffAt.get(key);
    if (S) { puffAt.delete(key); puffAt.set(key, S); }
    else {
      const n = puffAt.size; if (n >= PC * PC) { const k0 = puffAt.keys().next().value, o = puffAt.get(k0); puffAt.delete(k0); puffGen++; S = { x: o.x, y: o.y }; } else S = { x: (n % PC) * PN, y: ((n / PC) | 0) * PN };
      const t = puffTmp.getContext('2d'); t.globalCompositeOperation = 'copy'; if (Look.on) t.drawImage(LookM.puff(u), 0, 0, PN, PN); else { const q = t.createRadialGradient(48, 48, 2, 48, 48, 47); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(0.5, 'rgba(255,255,255,.26)'); q.addColorStop(1, 'rgba(255,255,255,0)'); t.fillStyle = q; t.fillRect(0, 0, PN, PN); }
      t.globalCompositeOperation = 'source-in'; t.fillStyle = rgb(c0); t.fillRect(0, 0, PN, PN); const g = puffSheet.getContext('2d'); g.clearRect(S.x, S.y, PN, PN); g.drawImage(puffTmp, S.x, S.y); puffAt.set(key, S);
    }
    d.S = S; d.g = puffGen;
  }
  let dustF = -1; function prepDust(L) { dustF = frameNo; puffLight(L); for (const d of plantDust) if (d.g !== puffGen) tuftFor(d, L); }
  function drawDust(L, dt, wind = 14) {
    const dim = Math.min(1, 26 / Math.max(1, plantDust.length)); let w = 0; const g = ctx; if (dustF !== frameNo) prepDust(L);
    for (const d of plantDust) {
      d.t += dt; if (d.t > d.max) continue; plantDust[w++] = d; const k = d.t / d.max; d.vx += (wind - d.vx) * dt * 1.6; d.vy += (-16 - d.vy) * dt * 1.8; d.x += d.vx * dt; d.y += d.vy * dt; const q = d.r * (1 + k * 1.5); if (RC_X.dust || !d.S || hid(d.x, d.y, q)) continue;
      const a = (0.24 + 0.16 * dim) * (1 - k) * (k < 0.14 ? k / 0.14 : 1); if (a < 0.004) continue; g.globalAlpha = a; g.setTransform(bz * d.f, 0, 0, bz, bx + d.x * bz, by + d.y * bz); g.drawImage(puffSheet, d.S.x + 0.5, d.S.y + 0.5, PN - 1, PN - 1, -q, -q * 0.62, q * 2, q * 1.24);
    }
    plantDust.length = w; g.globalAlpha = 1; g.setTransform(bz, 0, 0, bz, bx, by);
  }
  const pathOf = (g, P) => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const mir = (P, s) => s > 0 ? P : P.map(([x, y]) => [-x, y]).reverse();
  function cyl(g, x0, y0, w, h, col, upright = true) {   // a round bar or tube
    const c = upright ? g.createLinearGradient(x0, 0, x0 + w, 0) : g.createLinearGradient(0, y0, 0, y0 + h);
    c.addColorStop(0, rgb(mixc(col, [0, 0, 0], 0.35))); c.addColorStop(0.28, rgb(mixc(col, [255, 250, 236], 0.42))); c.addColorStop(0.55, rgb(col)); c.addColorStop(1, rgb(mixc(col, [4, 8, 20], 0.6))); g.fillStyle = c; g.fillRect(x0, y0, w, h);
  }
  // a casting cut through: hatched face in the paint of the machine, a light edge where the sun reaches
  function cutFace(g, P, col, step = 15) {
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (Look.on) LookM.slab(g, P, mixc(LookM.rich(col), [30, 30, 40], 0.06), { w: 11 }); else { pathOf(g, P); g.fillStyle = plin(g, x0, y0, x1, y1, [0, rgb(mixc(col, [255, 246, 226], 0.12))], [1, rgb(mixc(col, [10, 14, 30], 0.2))]); g.fill(); }
    pathOf(g, P); g.save(); g.clip(); if (!Look.on) { g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    const hatch = (o, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let d = -(y1 - y0); d < x1 - x0; d += step) { g.moveTo(x0 + d + o, y1); g.lineTo(x0 + d + (y1 - y0) + o, y0); } g.stroke(); };
    hatch(0, 'rgba(8,10,18,.2)', 1.8); if (Look.on) { hatch(2, 'rgba(255,240,214,.13)', 1.2);
      // sawn, not painted: faint marks of the blade, a little oil and dust low down
      const N = makeNoise(17 + (x0 | 0)); for (let i = 0; i < (x1 - x0) * (y1 - y0) / 5200; i++) { const x = x0 + N.r() * (x1 - x0), y = y0 + N.r() * (y1 - y0), l = 14 + N.r() * 46; g.strokeStyle = N.r() < 0.5 ? 'rgba(255,246,226,.13)' : 'rgba(10,12,24,.14)'; g.lineWidth = 0.8 + N.r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.16); g.stroke(); }
      g.fillStyle = plin(g, 0, y1 - (y1 - y0) * 0.35, 0, y1, [0, 'rgba(150,124,88,0)'], [1, 'rgba(150,124,88,.26)']); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    g.restore(); pathOf(g, P); g.strokeStyle = 'rgba(8,8,12,.7)'; g.lineWidth = 2; g.stroke();
  }
  // a bolt in the style of the look
  const plantBolt = (g, x, y, q, rust = 0.03) => { if (!Look.on) { bolt(g, x, y, q); return; }
    if (rust > 0.04) { const l = q * 6; g.fillStyle = plin(g, 0, y, 0, y + l, [0, 'rgba(122,58,22,.4)'], [1, 'rgba(122,58,22,0)']); g.fillRect(x - q * 0.6, y, q * 1.2, l); }
    g.fillStyle = 'rgba(4,7,18,.5)'; g.beginPath(); g.ellipse(x + q * 0.45, y + q * 0.6, q * 1.45, q * 1.35, 0, 0, TAU); g.fill(); g.fillStyle = plin(g, x - q, y - q, x + q, y + q, [0, '#b9bdc2'], [1, '#565b63']); g.beginPath(); g.arc(x, y, q * 1.35, 0, TAU); g.fill();
    g.fillStyle = plin(g, x - q, y - q, x + q, y + q, [0, '#eceae2'], [0.45, '#8d929a'], [1, '#30343c']); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,12,20,.7)'; g.lineWidth = Math.max(0.8, q * 0.12); g.stroke(); };
  // manganese liner cut through: dark steel, polished bright along the working face (face: points along it)
  function liner(g, P, face, wear = 0) {
    pathOf(g, P); const a = face[0], b = face[face.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = g.createLinearGradient(a[0], a[1], b[0], b[1]); c.addColorStop(0, '#6a6a68'); c.addColorStop(0.5, '#565654'); c.addColorStop(1, '#4a4a4a'); g.fillStyle = c; g.fill();
    g.save(); g.clip(); g.fillStyle = pat('noise'); g.fill(); g.lineJoin = 'round';
    for (const [w, s] of [[30, 'rgba(178,176,168,.2)'], [15, 'rgba(206,204,196,.32)'], [5, 'rgba(236,234,226,.75)']]) { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); face.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    // scoring down the face
    const N = makeNoise(41); g.strokeStyle = 'rgba(20,20,22,.4)'; g.lineWidth = 1.6; for (let i = 0; i < l / 9 * (1 + wear); i++) { const k = Math.floor(N.r() * (face.length - 1)), p = face[k], q = face[k + 1], t = N.r(), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, d = 3 + N.r() * 10; g.beginPath(); g.moveTo(x - d, y + (N.r() - 0.5) * 5); g.lineTo(x + d, y + (N.r() - 0.5) * 5); g.stroke(); }
    // worn: hollows ground into the face, brighter than the rest
    if (wear > 0.1) for (let i = 0; i < 26 * wear; i++) { const k = Math.floor(N.r() * (face.length - 1)), p = face[k], q = face[k + 1], t = 0.1 + N.r() * 0.8, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = 12 + N.r() * 26; g.fillStyle = 'rgba(232,230,222,.3)'; g.beginPath(); g.ellipse(x, y, w, 4 + 9 * wear, a, 0, TAU); g.fill(); g.strokeStyle = 'rgba(20,20,26,.4)'; g.lineWidth = 1.4; g.stroke(); }
    g.restore(); pathOf(g, P); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2; g.stroke();
  }
  // ---------- castings painted the way the jaw's are (look_machine.js): a thick plate, pockets between its ribs, and only a narrow strip sawn
  // open beside the liner, painted red. Classic: flat paint, dark bands for the ribs, a hatched strip
  const PKW = [255, 238, 200], PKC = [14, 20, 44], pkCol = (c) => Look.on ? LookM.rich(c) : c;
  function pkEdges(P, f) { let cx = 0, cy = 0; for (const [x, y] of P) { cx += x / P.length; cy += y / P.length; } for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (nx * (cx - a[0]) + ny * (cy - a[1]) < 0) { nx = -nx; ny = -ny; } f(a, b, nx, ny, nx * -0.6 + ny * -0.8); } }
  function pkBand(g, a, b, nx, ny, w, c, al) { g.fillStyle = plin(g, a[0], a[1], a[0] + nx * w, a[1] + ny * w, [0, rgb(c, al)], [1, rgb(c, 0)]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + nx * w, b[1] + ny * w); g.lineTo(a[0] + nx * w, a[1] + ny * w); g.fill(); }
  function pkPocket(g, P, col, d = 24) {
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (!Look.on) { pathOf(g, P); g.fillStyle = 'rgba(20,22,28,.13)'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(20,22,28,.3)'; g.fillRect(x0, y0, x1 - x0, 13); g.restore(); return; }
    pathOf(g, P); g.fillStyle = plin(g, x0, y0, x0 + (x1 - x0) * 0.6, y1, [0, rgb(mixc(col, PKC, 0.66))], [0.5, rgb(mixc(col, PKC, 0.4))], [1, rgb(mixc(col, PKC, 0.24))]); g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
    pkEdges(P, (a, b, nx, ny, q) => { if (q < 0) pkBand(g, a, b, nx, ny, d * 1.7 * -q, [4, 7, 18], 0.78); }); pkEdges(P, (a, b, nx, ny, q) => { if (q > 0.1) { const w = d * 0.34; g.fillStyle = rgb(mixc(col, PKW, 0.3 * q + 0.1)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + nx * w, b[1] + ny * w); g.lineTo(a[0] + nx * w, a[1] + ny * w); g.fill(); pkBand(g, [a[0] + nx * w, a[1] + ny * w], [b[0] + nx * w, b[1] + ny * w], nx, ny, w, [4, 7, 18], 0.3); } });
    g.restore(); pkEdges(P, (a, b, nx, ny, q) => { g.strokeStyle = q > 0 ? rgb(mixc(col, PKW, 0.75), 0.9) : 'rgba(4,7,18,.8)'; g.lineWidth = q > 0 ? 2.4 : 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  }
  // a line moved sideways by w (to its left for w < 0)
  function pkShift(E, w) { const n = E.slice(1).map((q, i) => { const p = E[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }); return E.map(([x, y], i) => { const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], mx = a[0] + b[0], my = a[1] + b[1], k = 2 / (mx * mx + my * my || 1); return [x + mx * k * w, y + my * k * w]; }); }
  // the sawn strip along E, w wide
  function pkRed(g, E, w) {
    const F = pkShift(E, w), P = [...E, ...F.slice().reverse()], xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); pathOf(g, P);
    if (!Look.on) { g.save(); g.clip(); g.strokeStyle = 'rgba(12,12,14,.42)'; g.lineWidth = 2; g.beginPath(); for (let y = y0 - (x1 - x0); y < y1 + 12; y += 11) { g.moveTo(x0, y + (x1 - x0)); g.lineTo(x1, y); } g.stroke(); g.restore(); return; }
    g.fillStyle = '#b83d26'; g.fill(); g.save(); g.clip(); for (let i = 1; i < E.length; i++) { const a = E[i - 1], b = E[i], c = F[i], d = F[i - 1]; pathOf(g, [a, b, c, d]); g.fillStyle = plin(g, a[0], a[1], d[0], d[1], [0, '#d8583a'], [0.5, '#b83d26'], [1, '#8c2a1b']); g.fill(); }
    g.strokeStyle = 'rgba(255,214,190,.3)'; g.lineWidth = 2.2; g.beginPath(); for (let y = y0 - (x1 - x0); y < y1 + 30; y += 11) { g.moveTo(x0 - 2, y + (x1 - x0)); g.lineTo(x1 + 2, y); } g.stroke(); g.fillStyle = plin(g, 0, y0, 0, y1, [0, 'rgba(255,240,210,.2)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(20,8,20,.42)']); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.restore();
    const ln = (L, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); L.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }; ln(E, 'rgba(255,226,206,.85)', 2.2); ln(F, 'rgba(8,12,24,.75)', 2.6);
  }
  // paint knocked off along an edge
  function pkChips(g, ax, ay, bx, by, n, sd, q = 1) { if (!Look.on) return; const N = makeNoise(sd); for (let i = 0; i < n; i++) { const t = N.r(), x = ax + (bx - ax) * t, y = ay + (by - ay) * t, r = (2 + N.r() * N.r() * 9) * q; g.beginPath(); for (let j = 0; j < 7; j++) { const a = j / 7 * TAU, k = 0.55 + N.r() * 0.5; g.lineTo(x + Math.cos(a) * r * k * 1.5, y + Math.sin(a) * r * k * 0.62); } g.closePath(); g.fillStyle = '#8f949a'; g.fill(); g.strokeStyle = 'rgba(70,36,20,.75)'; g.lineWidth = 1.1; g.stroke(); } }
  // P: the casting, o.red: [line along the liner, width], o.pockets, o.bolts [[x, y, r]], o.rust
  function pkCast(g, P, paint, o = {}) {
    const col = pkCol(paint); if (Look.on) LookM.slab(g, P, col, { w: o.w || 11 }); else painted(g, P, paint, 1, o.rust || 0); for (const p of o.pockets || []) pkPocket(g, p, col, o.d);
    if (Look.on) { const ys = P.map(p => p[1]), xs = P.map(p => p[0]), y1 = Math.max(...ys), y0 = Math.min(...ys), N = makeNoise(7 + (xs[0] | 0)); g.save(); pathOf(g, P); g.clip(); g.fillStyle = plin(g, 0, y1 - (y1 - y0) * 0.3, 0, y1, [0, 'rgba(176,152,116,0)'], [1, 'rgba(176,152,116,.34)']); g.fillRect(-2000, y0, 4000, y1 - y0); const ru = o.rust || 0; if (ru > 0.03) for (let i = 0; i < 16 + 60 * ru; i++) { const x = Math.min(...xs) + N.r() * (Math.max(...xs) - Math.min(...xs)), y = y0 + N.r() * (y1 - y0) * 0.8, l = 20 + N.r() * 90, w = 3 + N.r() * 9; g.fillStyle = plin(g, 0, y, 0, y + l, [0, `rgba(134,62,22,${0.18 + ru * 0.6})`], [1, 'rgba(134,62,22,0)']); g.fillRect(x, y, w, l); } g.restore(); }
    if (o.red) pkRed(g, o.red[0], o.red[1]); for (const [x, y, q] of o.bolts || []) plantBolt(g, x, y, q || 9, o.rust || 0.03);
  }
  // the far wall of a chamber: bolted plates of the jaw's size, polished by the stones, darker the deeper it goes. P: its outline
  function pkCheek(g, P, y0, y1, o = {}) {
    if (o.s) { const q = o.s; g.save(); g.scale(q, q); pkCheek(g, P.map(([x, y]) => [x / q, y / q]), y0 / q, y1 / q, Object.assign({}, o, { s: 0 })); g.restore(); return; }
    const xs = P.map(p => p[0]), xa = Math.min(...xs), xb = Math.max(...xs), N = makeNoise(33), h = o.h || 138, w = o.w || 172; g.save(); pathOf(g, P); g.clip(); g.fillStyle = '#14171e'; g.fillRect(xa, y0, xb - xa, y1 - y0);
    if (!Look.on) { g.fillStyle = plin(g, 0, y0, 0, y1, [0, '#4a4d51'], [1, '#26282b']); g.fillRect(xa, y0, xb - xa, y1 - y0); g.fillStyle = pat('noise'); g.fillRect(xa, y0, xb - xa, y1 - y0); g.fillStyle = 'rgba(8,8,10,.4)'; for (let y = y0 + h; y < y1; y += h) g.fillRect(xa, y, xb - xa, 3); for (let y = y0 + h / 2; y < y1; y += h) for (let x = Math.ceil(xa / 110) * 110; x < xb; x += 110) bolt(g, x, y, 5); g.restore(); return; }
    for (let q = 0, y = y0; y < y1; y += h, q++) for (let x = Math.floor(xa / w) * w - (q % 2) * w / 2; x < xb; x += w) {
      const t = clamp((y - y0) / (y1 - y0), 0, 1), v = 0.92 + N.r() * 0.2, c0 = mixc([126, 134, 146], [40, 45, 58], Math.min(1, Math.pow(t, 0.75) + (o.dark || 0))), col = c0.map(k => Math.min(255, k * v)); g.fillStyle = plin(g, x, y, x + w / 2, y + h, [0, rgb(mixc(col, PKW, 0.14))], [0.5, rgb(col)], [1, rgb(mixc(col, PKC, 0.38))]); g.fillRect(x + 3, y + 3, w - 6, h - 6);
      for (let i = 0; i < 12; i++) { const sx = x + 14 + N.r() * (w - 32), sy = y + 10 + N.r() * h * 0.5, l = 16 + N.r() * 48; g.strokeStyle = N.r() < 0.6 ? `rgba(230,234,240,${0.05 + N.r() * 0.13 * (1 - t * 0.6)})` : 'rgba(6,8,16,.2)'; g.lineWidth = 0.8 + N.r() * 1.8; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (N.r() - 0.3) * 14, sy + l); g.stroke(); }
      g.fillStyle = `rgba(255,244,220,${0.42 * (1 - t * 0.7)})`; g.fillRect(x + 3, y + 3, w - 6, 2.6); g.fillStyle = `rgba(255,244,220,${0.2 * (1 - t * 0.7)})`; g.fillRect(x + 3, y + 3, 2.4, h - 6); g.fillStyle = 'rgba(4,6,14,.6)'; g.fillRect(x + 3, y + h - 6, w - 6, 3); g.fillRect(x + w - 6, y + 3, 3, h - 6);
      for (const [bx, by] of [[x + 22, y + 24], [x + w - 22, y + 24], [x + 22, y + h - 24], [x + w - 22, y + h - 24]]) { g.fillStyle = 'rgba(4,6,14,.75)'; g.beginPath(); g.arc(bx, by, 7.4, 0, TAU); g.fill(); g.fillStyle = plin(g, bx - 5, by - 5, bx + 5, by + 5, [0, rgb(mixc(col, [255, 255, 255], 0.35))], [1, rgb(mixc(col, PKC, 0.5))]); g.beginPath(); g.arc(bx + 0.6, by + 0.8, 5.4, 0, TAU); g.fill(); }
    }
    g.fillStyle = pat('noise'); g.fillRect(xa, y0, xb - xa, y1 - y0); g.fillStyle = plin(g, 0, y0 + (y1 - y0) * 0.35, 0, y1, [0, 'rgba(5,7,16,0)'], [0.6, 'rgba(5,7,16,.42)'], [1, 'rgba(5,7,16,.74)']); g.fillRect(xa, y0, xb - xa, y1 - y0);
    if (o.sun !== false) { const m = xb - xa, H = y1 - y0; g.globalCompositeOperation = 'screen'; g.fillStyle = plin(g, xa + m * 0.15, y0, xa + m * 0.5, y0 + H * 0.55, [0, 'rgba(255,226,172,.3)'], [1, 'rgba(255,226,172,0)']); g.beginPath(); g.moveTo(xa + m * 0.12, y0); g.lineTo(xa + m * 0.5, y0); g.lineTo(xb, y0 + H * 0.42); g.lineTo(xb, y0 + H * 0.66); g.lineTo(xa + m * 0.6, y0 + H * 0.56); g.fill(); g.globalCompositeOperation = 'source-over'; }
    pkBand(g, [xb, y0], [xb, y1], -1, 0, 90, [4, 6, 14], 0.6); pkBand(g, [xa, y0], [xa, y1], 1, 0, 70, [4, 6, 14], 0.5); pkBand(g, [xa, y0], [xb, y0], 0, 1, 34, [4, 6, 14], 0.5); g.restore();
  }
  function hazard(g, x, y, w, h, st = 16) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#e9b11c'; g.fillRect(x, y, w, h); g.fillStyle = '#1b1b1b'; for (let i = -h; i < w + h; i += st * 2) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + st, y + h); g.lineTo(x + i + st + h, y); g.lineTo(x + i + h, y); g.fill(); } g.restore(); }
  // a slab of concrete on the yard, its front edge and the shade under a machine from xa to xb
  function slab(g, a, b, xa, xb) {
    const yt = 1108, ye = 1146, yb = 1166, cc = [186, 178, 162];
    { const c = g.createLinearGradient(0, ye, 0, yb + 60); c.addColorStop(0, 'rgba(24,20,24,.62)'); c.addColorStop(1, 'rgba(24,20,24,0)'); g.fillStyle = c; g.fillRect(a - 10, ye, b - a + 70, yb + 60 - ye); }
    const t = g.createLinearGradient(0, yt, 0, ye); t.addColorStop(0, rgb(cc.map(v => v * 0.8))); t.addColorStop(1, rgb(cc)); g.fillStyle = t; g.fillRect(a, yt, b - a, ye - yt); g.fillStyle = pat('noise'); g.fillRect(a, yt, b - a, ye - yt);
    const f = g.createLinearGradient(0, ye, 0, yb); f.addColorStop(0, rgb(cc.map(v => v * 0.62))); f.addColorStop(1, rgb(cc.map(v => v * 0.42))); g.fillStyle = f; g.fillRect(a, ye, b - a, yb - ye); g.fillStyle = 'rgba(255,250,236,.55)'; g.fillRect(a, ye - 2.5, b - a, 2.5);
    g.fillStyle = 'rgba(30,26,24,.35)'; for (let x = a + 330; x < b; x += 330) { g.beginPath(); g.moveTo(x + 8, yt); g.lineTo(x + 11, yt); g.lineTo(x + 3, yb); g.lineTo(x, yb); g.fill(); }
    const s = g.createLinearGradient(0, yt, 0, ye); s.addColorStop(0, 'rgba(20,18,26,.6)'); s.addColorStop(1, 'rgba(20,18,26,.3)'); g.fillStyle = s; g.beginPath(); g.moveTo(xa, yt); g.lineTo(xb, yt); g.lineTo(xb + 90, ye); g.lineTo(xa + 20, ye); g.fill();
  }
  // a steel column or beam (I-section seen from the side), painted grey
  function beam(g, x0, y0, x1, y1, w, col = [96, 102, 108]) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; g.lineCap = 'butt';
    const c = g.createLinearGradient(x0 + nx, y0 + ny, x0 - nx, y0 - ny); const lit = nx + ny < 0 ? 0 : 1; c.addColorStop(lit ? 1 : 0, rgb(mixc(col, [255, 246, 226], 0.34))); c.addColorStop(0.5, rgb(col)); c.addColorStop(lit ? 0 : 1, rgb(mixc(col, [8, 12, 26], 0.5)));
    g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(6,8,16,.35)'; g.lineWidth = w * 0.42; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  function railing(g, x0, x1, y, h) { g.lineCap = 'round'; for (const [c, w, o] of [['#1c1d20', 9, 2], ['#e2ac22', 6.5, 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const k of [1, 0.52]) { g.moveTo(x0, y - h * k + o); g.lineTo(x1, y - h * k + o); } const n = Math.max(1, Math.round((x1 - x0) / (h * 1.1))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; g.moveTo(x + o, y); g.lineTo(x + o, y - h); } g.stroke(); } g.lineCap = 'butt'; }
  function idlers(g, x0, x1, y, step, spin) { idlersAt(g, Array.from({ length: Math.max(1, Math.floor((x1 - x0) / step) + 1) }, (_, i) => [x0 + i * step, y]), spin); }
  function idlersAt(g, P, spin, r = 11) {   // all of them in three paths
    P = P.filter(([x, y]) => !hid(x, y, 14)); if (!P.length) return; const c = Math.cos(spin) * r * 0.82, s = Math.sin(spin) * r * 0.82;
    g.fillStyle = '#54585d'; g.beginPath(); for (const [x, y] of P) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); g.fillStyle = 'rgba(255,248,230,.25)'; for (const [x, y] of P) g.fillRect(x - r * 0.62, y - r * 0.62, r * 0.7, r * 0.6); g.strokeStyle = '#26282b'; g.lineWidth = r * 0.23; g.beginPath(); for (const [x, y] of P) { g.moveTo(x, y); g.lineTo(x + c, y + s); } g.stroke();
  }
  // a rubber belt from (x0,y0) to (x1,y1), t: how far it has run
  function rubber(g, x0, y0, x1, y1, run) {
    const l = Math.hypot(x1 - x0, y1 - y0); g.lineCap = 'butt'; g.strokeStyle = '#17181a'; g.lineWidth = 16; g.beginPath(); g.moveTo(x0, y0 + 8); g.lineTo(x1, y1 + 8); g.stroke();
    g.setLineDash([26, 40]); g.lineDashOffset = -run % 66; g.strokeStyle = '#3a3c3f'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0 + 7); g.lineTo(x1, y1 + 7); g.stroke(); g.setLineDash([]); g.strokeStyle = 'rgba(255,248,230,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 + 1); g.lineTo(x1, y1 + 1); g.stroke(); void l;
  }
  // the call to use a hand: a round sign with the tool on it over what is stuck, a ring that fills as the work goes on. Always the same size on the screen
  function plantCall(j, tool, t) {
    if (!j) return; const R = Math.min(120, 40 / (view.camZ || 0.5)), y = j.y - R * 1.55 - (j.hand ? R * 1.1 : Math.abs(Math.sin(t * 3.4)) * R * 0.28); if (hid(j.x, y, R)) return;
    ctx.save(); ctx.translate(j.x, clamp(y, seen.y0 + R * 2.2, 1e9)); ctx.scale(R / 100, R / 100); plantSpr('call' + tool, -112, -112, 112, 150, () => {
      const g = ctx; g.fillStyle = 'rgba(8,10,18,.35)'; g.beginPath(); g.arc(5, 8, 104, 0, TAU); g.fill(); g.fillStyle = '#16181c'; g.beginPath(); g.moveTo(-34, 84); g.lineTo(34, 84); g.lineTo(0, 142); g.fill(); g.beginPath(); g.arc(0, 0, 104, 0, TAU); g.fill(); g.fillStyle = '#ffcb1f'; g.beginPath(); g.arc(0, 0, 78, 0, TAU); g.fill();
      g.strokeStyle = '#16181c'; g.fillStyle = '#16181c'; g.lineCap = 'round'; g.lineJoin = 'round'; if (tool === 'bar') { g.beginPath(); g.moveTo(-60, 8); g.lineTo(2, -22); g.lineTo(12, -2); g.lineTo(-50, 28); g.fill(); g.lineWidth = 13; g.beginPath(); g.moveTo(-30, 40); g.lineTo(56, -40); g.stroke(); g.beginPath(); g.moveTo(-4, 24); g.lineTo(22, 56); g.lineTo(-30, 56); g.fill(); }
      else { g.beginPath(); g.rect(-24, -62, 48, 62); g.fill(); g.beginPath(); g.moveTo(-11, 4); g.lineTo(11, 4); g.lineTo(5, 38); g.lineTo(0, 48); g.lineTo(-5, 38); g.fill(); g.lineWidth = 8; for (const [a, b, c, d] of [[-24, 34, -44, 22], [24, 34, 44, 22], [-20, 52, -36, 60], [20, 52, 36, 60]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } }
    }, { light: 0 });
    if (j.work > 0.01) { ctx.strokeStyle = '#8df06a'; ctx.lineWidth = 17; ctx.beginPath(); ctx.arc(0, 0, 91, -Math.PI / 2, -Math.PI / 2 + TAU * j.work); ctx.stroke(); } ctx.restore();
  }
  // its outline, pulsing, so it is plain which stone is meant
  function plantMark(b, t, w) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); pathOf(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,203,31,${0.6 + 0.35 * Math.sin(t * 7)})`; ctx.lineWidth = w; ctx.stroke(); ctx.restore(); }
  const swapCtx = (g, f) => { const k = ctx; ctx = g; try { f(); } finally { ctx = k; } };

  // ============================================================ the cone crusher
  const ConeArt = (() => {
    const F = { x: 612, w: 58, top: 318, bot: 836 };                 // main frame: half width, wall, seat, foot
    // --- fixed things behind: foundation, rear half of the frame, drive housing. World units of the cone
    function near(g, sim, base = true) {
      const T = sim.tier, p = T.paint[0];
      if (base) {
        slab(g, -1000, 1120, -800, 900);
        // the tunnel for the belt, and the two piers the frame stands on
        Look.concrete(g, -545, 545, 826, 1112); { const c = g.createLinearGradient(0, 826, 0, 1120); c.addColorStop(0, 'rgba(8,9,16,.82)'); c.addColorStop(1, 'rgba(14,15,24,.5)'); g.fillStyle = c; g.fillRect(-545, 826, 1090, 292); }
        Look.concrete(g, -800, -538, 838, 1130); Look.concrete(g, 538, 940, 838, 1130, () => { g.moveTo(538, 838); g.lineTo(700, 838); g.lineTo(700, 1030); g.lineTo(940, 1030); g.lineTo(940, 1130); g.lineTo(538, 1130); g.closePath(); });
        g.fillStyle = '#cfc7b6'; g.fillRect(700, 1030, 240, 9);
      }
      for (const x of [790, 920]) { g.fillStyle = '#3a3d42'; g.fillRect(x, 968, 26, 64); g.fillStyle = '#6c7178'; g.fillRect(x, 968, 7, 64); }   // the motor stands on legs: the belt passes in front of them
      g.save(); g.translate(0, -58); motor(g, sim); g.restore();
      void p; void T;
    }
    const backPic = (sim) => plantNear('coneBack', -720, -20, 720, 870, () => back(sim), { light: 0.5 });
    const spr = plantSpr;
    function motor(g, sim) {
      const p = sim.tier.paint[0], x = 770, y = 905; 
      g.fillStyle = '#33363a'; g.fillRect(x - 8, 1010, 200, 22); cyl(g, x, y, 176, 108, [44, 104, 172], false); g.fillStyle = 'rgba(8,12,24,.34)'; for (let i = 0; i < 9; i++) g.fillRect(x + 26 + i * 15, y + 4, 5, 100);
      cyl(g, x + 158, y - 8, 40, 124, [34, 78, 132], false); g.fillStyle = '#c9c4b6'; g.fillRect(x + 60, y + 14, 44, 26); pkCast(g, [[x + 50, y - 26], [x + 116, y - 26], [x + 116, y + 4], [x + 50, y + 4]], [44, 104, 172], { w: 5 }); void p;
    }
    function back(sim) {
      const g = ctx, p = sim.tier.paint[0], dk = mixc(p, [24, 28, 38], 0.62);
      // the rear half of the frame, seen from inside: bolted wear plates in the shade
      pkCheek(g, [[-F.x, F.top - 40], [F.x, F.top - 40], [F.x, F.bot], [-F.x, F.bot]], F.top - 40, F.bot, { dark: 0.42, sun: false }); void dk;
      g.fillStyle = '#101116'; for (const s of [-1, 1]) g.fillRect(s > 0 ? 556 : -604, 128, 48, 260);
      // the arms that carry the hub, and the drive shaft's housing through the right one
      for (const s of [-1, 1]) { const P = mir([[200, 690], [F.x, 662], [F.x, 790], [200, 800]], s); pkCast(g, P, mixc(p, [12, 16, 30], 0.42), { d: 14, rust: 0.05, pockets: [mir([[252, 710], [420, 702], [420, 772], [252, 778]], s), mir([[444, 700], [580, 692], [580, 764], [444, 770]], s)] }); }
      cyl(g, 210, 668, F.x - 200, 92, mixc(p, [30, 34, 44], 0.35), false); for (const x of [330, 520]) { g.fillStyle = 'rgba(6,8,16,.4)'; g.fillRect(x, 664, 12, 100); }
      hub(sim);
    }
    function hub(sim) {
      const g = ctx, p = mixc(sim.tier.paint[0], [40, 44, 52], 0.25);
      for (const s of [-1, 1]) { pkCast(g, mir([[118, 520], [196, 520], [216, 600], [226, 812], [118, 812]], s), mixc(sim.tier.paint[0], [20, 24, 36], 0.12), { rust: sim.tier.rust, d: 14, pockets: [mir([[160, 610], [200, 610], [207, 690], [160, 690]], s), mir([[160, 708], [208, 708], [212, 788], [160, 788]], s)], bolts: [[s * 172, 556, 8]] }); pkRed(g, [[120, 520], [120, 812]].map(([x, y]) => [s * x, y]), s > 0 ? -20 : 20); g.fillStyle = '#b98a3e'; const x = s > 0 ? 108 : -120; g.fillRect(x, 516, 12, 250); g.fillStyle = 'rgba(255,236,190,.4)'; g.fillRect(x, 516, 3, 250); }
      g.fillStyle = '#0d0e12'; g.fillRect(-108, 520, 216, 292);
      // step bearing and foot cover
      painted(g, [[-190, 806], [190, 806], [150, 850], [-150, 850]], mixc(p, [20, 22, 30], 0.35), 0.8, 0.1); for (const x of [-150, -70, 70, 150]) plantBolt(g, x, 816, 6);
    }
    // the parts that turn, seen through the cut hub: eccentric sleeve, main shaft end, bevel gear and pinion
    function gears(sim) {
      const g = ctx, M = sim.m, th = M.theta, a = sim.headB.a, xAt = (y) => -Math.sin(a) * (y + 208), s0 = xAt(530), s1 = xAt(770);
      // the sleeve fills what the leaning shaft leaves: thick on one side, thin on the other
      const c = g.createLinearGradient(-106, 0, 106, 0); c.addColorStop(0, '#5d626a'); c.addColorStop(0.3, '#c0c4c8'); c.addColorStop(0.6, '#83888f'); c.addColorStop(1, '#3f4349'); g.fillStyle = c; g.fillRect(-106, 528, 212, 222);
      g.strokeStyle = 'rgba(10,12,18,.42)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const u = Math.sin(th + i * TAU / 5), v = Math.cos(th + i * TAU / 5); if (v < 0) continue; g.globalAlpha = v; g.beginPath(); g.moveTo(u * 104, 530); g.lineTo(u * 104, 748); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#16171b'; pathOf(g, [[s0 - 74, 528], [s0 + 74, 528], [s1 + 62, 770], [s1 - 62, 770]]); g.fill();
      const q = g.createLinearGradient(-66, 0, 66, 0); q.addColorStop(0, '#6a6f76'); q.addColorStop(0.3, '#e0e2e2'); q.addColorStop(0.55, '#a2a7ad'); q.addColorStop(1, '#4b5057'); g.fillStyle = q; pathOf(g, [[s0 - 68, 520], [s0 + 68, 520], [s1 + 56, 764], [s1 - 56, 764]]); g.fill();
      // bevel gear (turns with the sleeve) and the pinion on the drive shaft
      teeth(-178, 178, 750, 36, th * 178, 16, true); teeth(182, 214, 676, 84, th * 178, 12, false);
      cyl(g, 214, 702, 30, 34, [150, 154, 160], false);
    }
    function teeth(x0, x1, y, h, run, n, flat) {
      const g = ctx; g.fillStyle = '#33363b'; g.fillRect(x0, y, x1 - x0, h); const R = flat ? (x1 - x0) / 2 : h / 2, cx = (x0 + x1) / 2, cy = y + h / 2;
      for (let i = 0; i < n * 2; i++) { const a = run / R + i * TAU / (n * 2), u = Math.sin(a), v = Math.cos(a); if (v < 0.05) continue; const w = Math.max(1.5, TAU * R / (n * 2) * 0.55 * v); g.fillStyle = `rgba(${150 + 60 * v | 0},${152 + 60 * v | 0},${156 + 54 * v | 0},1)`; if (flat) g.fillRect(cx + u * R - w / 2, y + 3, w, h - 6); else g.fillRect(x0 + 2, cy + u * R - w / 2, x1 - x0 - 4, w); }
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.strokeRect(x0, y, x1 - x0, h);
    }
    // the head: mantle, casting, feed plate and shaft. One picture, turned about the pivot
    function head(sim) {
      const b = sim.headB; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.translate(-b.x, -b.y); spr('coneHead' + sim.tier.id, -540, -200, 540, 530, () => headArt(sim), { light: 0.7, rimA: 0.55 }); ctx.restore();
    }
    function headArt(sim) {
      const g = ctx, M = CG.M;
      // shaft
      cyl(g, -68, 380, 136, 140, [150, 155, 162]);
      // the skirt that keeps dust and stones off the hub
      pathOf(g, [[-300, 430], [300, 430], [262, 478], [-262, 478]]); g.fillStyle = '#3a3d42'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#22242a'; g.fillRect(-236, 476, 472, 26);
      // casting, cut through
      const inn = [[70, -120], [160, 0], [292, 214], [446, 398], [440, 436]];
      const Pk = [[[104, 62], [144, 62], [184, 128], [104, 128]], [[104, 148], [198, 148], [262, 246], [104, 246]], [[104, 268], [214, 268], [214, 386], [104, 386]], [[234, 268], [278, 268], [366, 386], [234, 386]]]; pkCast(g, [...inn.map(([x, y]) => [-x, y]).reverse(), ...inn], sim.tier.paint[0], { rust: sim.tier.rust, d: 20, pockets: Pk.flatMap(P => [P, mir(P, -1)]), bolts: [[224, 326, 7], [-224, 326, 7]] }); for (const s of [1, -1]) pkRed(g, [[160, 0], [292, 214], [446, 398]].map(([x, y]) => [s * x, y]), s > 0 ? 20 : -20);
      const sh = g.createLinearGradient(-86, 0, 86, 0); sh.addColorStop(0, '#5a5f66'); sh.addColorStop(0.3, '#d2d5d6'); sh.addColorStop(0.55, '#989da4'); sh.addColorStop(1, '#464b52'); g.fillStyle = sh; pathOf(g, [[-50, -118], [50, -118], [82, 300], [70, 440], [-70, 440], [-82, 300]]); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.stroke();
      // backing between casting and liner, then the liner itself
      for (const s of [1, -1]) { 
        liner(g, mir([M[1], M[2], M[3], [500, 440], [450, 440], [456, 400], [302, 208], [170, -8], [150, -24]], s), mir([[186, -24], M[2], M[3], [500, 440]], s)); }
      // head nut and feed plate
      liner(g, [[-190, -20], [-62, -160], [0, -184], [62, -160], [190, -20], [150, -14], [0, -14], [-150, -14]], [[-190, -20], [-62, -160], [0, -184], [62, -160], [190, -20]]);
      for (const x of [-96, 0, 96]) plantBolt(g, x, -50, 8);
    }
    // the bowl: rear half (behind the stones) and the two cut sides (in front of them)
    function withBowl(sim, f) { const b = sim.bowlB; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); f(); ctx.restore(); }
    const outer = [[575, 372], [575, 150], [540, 130], [540, -60], [505, -96], [505, -330]];
    function bowlBack(sim) {
      withBowl(sim, () => spr('coneBowlB' + sim.tier.id, -560, -520, 560, 410, () => {
        const g = ctx, [b0, b1, b2] = sim.bowlP, tx = b2[0] + 4, R = CG.RIM, q = [[tx, CG.THROAT], b2, b1, b0], P = [...q.map(([x, y]) => [-x, y]), ...q.slice().reverse()];
        pkCheek(g, P, CG.THROAT, 400, { sun: true }); // the hopper's rear wall
        pkCheek(g, [[-R[0], R[1]], [R[0], R[1]], [tx, CG.THROAT], [-tx, CG.THROAT]], R[1] - 8, CG.THROAT, { h: 163, sun: false }); if (Look.on) { g.fillStyle = 'rgba(255,240,206,.5)'; g.fillRect(-R[0], R[1], R[0] * 2, 3); pkChips(g, -R[0], R[1] + 3, R[0], R[1] + 3, 14, 9); }
      }, { light: 0.4, rimA: 0.35 }));
    }
    // the casting stays where the ring holds it; the liner in it gets thinner from the front as it wears, so its face stands further up and out
    const wearOff = (sim) => sim.wearMm / sim.mmpx / -sim.n.y;
    function bowlFront(sim) {
      const wo = wearOff(sim), step = Math.round(sim.wear * 8), id = sim.tier.id; withBowl(sim, () => { for (const s of [-1, 1]) {
        const box = s > 0 ? [300, -520, 600, 410] : [-600, -520, -300, 410]; ctx.save(); ctx.translate(0, wo);
        spr('coneBowlF' + s + id, ...box, () => {
          const g = ctx, p = sim.tier.paint[0], [b0, b1, b2] = sim.bowlP, R = CG.RIM, tx = b2[0] + 4, k = 14;
          painted(g, mir([[tx, CG.THROAT + 10], R, [R[0] + 26, R[1]], [tx + 34, CG.THROAT + 10]], s), [104, 106, 106], 1, 0.2); hazard(g, s > 0 ? R[0] - 4 : -R[0] - 44, R[1] - 12, 48, 13, 10);
          pkCast(g, mir([[b0[0] + 34, b0[1] - 8], [b1[0] + k + 8, b1[1] - 6], [b2[0] + k + 4, b2[1]], [tx + 12, CG.THROAT + 6], [outer[5][0], outer[5][1]], outer[4], outer[3], outer[2], outer[1], outer[0]], s), p, { rust: sim.tier.rust, d: 18,
            pockets: [[[434, -312], [494, -312], [494, -222], [434, -222]], [[434, -202], [494, -202], [494, -112], [434, -112]], [[438, -46], [528, -46], [528, 32], [442, 32]], [[446, 52], [528, 52], [528, 116], [454, 116]], [[470, 164], [548, 164], [548, 316], [520, 316], [478, 262]]].map(P => mir(P, s)), bolts: [[414, -267], [414, -157], [417, -8], [424, 84]].map(([x, y]) => [s * x, y, 8.5]) });
          pkRed(g, (s > 0 ? (q) => q : (q) => q.map(([x, y]) => [-x, y]))([[tx + 32, CG.THROAT + 9], [b2[0] + 37, b2[1]], [b1[0] + 41, b1[1] - 8], [b0[0] + 40, b0[1] - 16]]), s > 0 ? -22 : 22);
          g.fillStyle = 'rgba(10,12,20,.55)'; g.beginPath(); for (let y = 158; y < 366; y += 20) { const x = s * 577; g.moveTo(x, y); g.lineTo(x - s * 13, y + 10); g.lineTo(x, y + 20); } g.fill();
          pkChips(g, s * (tx + 40), CG.THROAT + 4, s * outer[5][0], outer[5][1] + 2, 8, 5 + s); pkChips(g, s * 505, -96, s * 540, -60, 4, 8 + s);
        }, { light: 0.8, rimA: 0.5 }); ctx.restore();
        spr('coneLiner' + s + id, ...box, () => {
          const g = ctx, [b0, b1, b2] = sim.bowlP, tx = b2[0] + 4, k = 40, o = sim.tier.cssStd * 0.38 * step / 8 / sim.mmpx / -sim.n.y;
          liner(g, mir([[tx, CG.THROAT + 8], b2, b1, b0, [b0[0] + 34, b0[1] - 12 + o], [b1[0] + k, b1[1] - 8 + o], [b2[0] + k - 4, b2[1] + o], [tx + 32, CG.THROAT + 8 + o]], s), mir([[tx, CG.THROAT + 8], b2, b1, b0], s), step / 6);
        }, { light: 0.6, rimA: 0.5, key: step });
      } });
    }
    // the frame's cut sides, the ring the bowl screws into, and the cylinders that hold the ring down
    function frameFront(sim) {
      const g = ctx, p = sim.tier.paint[0], hot = sim.tramp || sim.clearing > 0 || sim.bounceT > 0;
      spr('coneFrame' + sim.tier.id, -760, 300, 760, 880, () => { const g = ctx; for (const s of [-1, 1]) {
        pkCast(g, mir([[566, 384], [600, 352], [690, 352], [690, 392], [650, 410], [650, 790], [720, 806], [720, 838], [560, 838], [560, 800], [586, 770], [586, 420]], s), p, { rust: sim.tier.rust, bolts: [450, 540, 630].map(y => [s * 630, y, 8]) }); pkRed(g, [[586, 422], [586, 770]].map(([x, y]) => [s * x, y]), s > 0 ? -20 : 20);
        for (const x of [665, 700]) plantBolt(g, s * x, 822, 8); }
        cyl(g, 640, 672, 58, 84, mixc(p, [255, 255, 255], 0.06), false); for (const y of [684, 744]) plantBolt(g, 688, y, 6);
      }, { light: 0.8, rimA: 0.5 });
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, up = sim.bowlUp[i]; ctx.save(); ctx.translate(0, -up);
        spr('coneRing' + s + sim.tier.id, s > 0 ? 560 : -760, 100, s > 0 ? 760 : -560, 360, () => { pkCast(ctx, mir([[580, 128], [660, 128], [672, 190], [740, 196], [740, 240], [690, 250], [690, 350], [604, 350], [580, 330]], s), p, { rust: sim.tier.rust, d: 14, pockets: [mir([[624, 256], [676, 256], [676, 336], [624, 336]], s)] }); pkRed(ctx, [[593, 132], [593, 330]].map(([x, y]) => [s * x, y]), s > 0 ? -18 : 18); ctx.fillStyle = 'rgba(10,12,20,.5)'; ctx.beginPath(); for (let y = 158; y < 326; y += 20) { const x = s * 579; ctx.moveTo(x, y); ctx.lineTo(x + s * 11, y + 10); ctx.lineTo(x, y + 20); } ctx.fill(); plantBolt(ctx, s * 638, 158, 8); }, { light: 0.8, rimA: 0.55 });
        ctx.restore();
        // cylinder: the bright rod comes out when the ring lifts
        const x = s * 716, y0 = 470, y1 = 700; cyl(g, x - 11, 240 - up, 22, y0 - 240 + up + 6, [198, 203, 208]); g.fillStyle = '#25272b'; g.fillRect(x - 17, 244 - up, 34, 16); cyl(g, x - 27, y0, 54, y1 - y0, hot && up > 1 ? [206, 70, 42] : [74, 82, 92]); g.fillStyle = '#1c1e22'; g.fillRect(x - 31, y0 - 4, 62, 16); g.fillRect(x - 31, y1 - 10, 62, 14); g.fillStyle = '#2c2f34'; pathOf(g, [[x - 20, y1], [x + 20, y1], [x + (s > 0 ? 4 : 20), 806], [x - (s > 0 ? 20 : 4), 806]]); g.fill();
        // pressure bottle and hose
        const bx = s * 752; cyl(g, bx - 15, 520, 30, 120, hot && up > 1 ? [220, 60, 40] : [160, 46, 34]); g.fillStyle = '#d8d4c8'; g.beginPath(); g.arc(bx, 516, 11, 0, TAU); g.fill(); g.strokeStyle = '#17181a'; g.lineWidth = 6; g.beginPath(); g.moveTo(bx, 640); g.quadraticCurveTo(bx, 690, x + s * 24, 680); g.stroke();
      }
    }
    function drive(sim) {
      const g = ctx, M = sim.m, y = 714, R = 122, x0 = 704, x1 = 772, run = M.theta * 3.6;   // the drive shaft turns 3.6 times as fast as the eccentric
      cyl(g, 690, 694, 22, 40, [170, 174, 180], false);
      // V-belts down to the motor
      const my = 902; for (let i = 0; i < 4; i++) { const x = x0 + 10 + i * 14; g.fillStyle = '#141416'; g.fillRect(x, y, 9, my - y); g.fillStyle = 'rgba(120,122,126,.5)'; const o = (run * R) % 60; for (let q = -1; q < 5; q++) { const yy = y + R * 0.4 + ((q * 60 + o + 60) % 300) * 0.6; if (yy < my - 24) g.fillRect(x + 1.5, yy, 6, 10); } }
      cyl(g, x0 + 2, my - 34, 60, 68, [120, 124, 130], false);
      // the pulley, edge on: grooves, and marks that show it turning
      const c = g.createLinearGradient(0, y - R, 0, y + R), p = sim.tier.paint[0]; c.addColorStop(0, rgb(mixc(p, [10, 14, 30], 0.3))); c.addColorStop(0.22, rgb(mixc(p, [255, 246, 226], 0.45))); c.addColorStop(0.55, rgb(p)); c.addColorStop(1, rgb(mixc(p, [6, 10, 24], 0.65))); g.fillStyle = c; g.fillRect(x0, y - R, x1 - x0, R * 2);
      g.fillStyle = 'rgba(8,10,18,.55)'; for (let i = 0; i < 4; i++) g.fillRect(x0 + 10 + i * 14, y - R, 7, R * 2);
      for (let i = 0; i < 3; i++) { const a = run + i * TAU / 3, v = Math.cos(a); if (v > 0) { g.fillStyle = `rgba(255,210,70,${0.35 + 0.6 * v})`; g.fillRect(x0 - 1, y + Math.sin(a) * R - 9 * v, 9, 18 * v); g.fillRect(x1 - 8, y + Math.sin(a) * R - 9 * v, 9, 18 * v); } }
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.strokeRect(x0, y - R, x1 - x0, R * 2);
    }
    // --- the product belt and the feed belt
    // the product belt runs to the right, out of the tunnel, past the motor and up over the heap
    function productBack(g, sim) {
      void sim; const y = CG.BELT_Y, [hx, hy] = CG.HEAD, X = CG.INC; for (const x of [-430, -200, 30, 260, 480, 760, 990]) { g.fillStyle = '#4b4f55'; g.fillRect(x, y + 34, 14, 96); g.fillStyle = '#80858c'; g.fillRect(x, y + 34, 4, 96); }
      for (const k of [0.3, 0.8]) { const x = lerp(X, hx, k), yy = lerp(y, hy, k); beam(g, x, yy + 40, x + 26, 1132, 20, [70, 74, 80]); beam(g, x, yy + 40, x - 70, 1132, 16, [62, 66, 72]); g.fillStyle = '#8b8577'; g.fillRect(x - 100, 1118, 150, 14); }
      const c = g.createLinearGradient(0, y + 24, 0, y + 46); c.addColorStop(0, '#8a9097'); c.addColorStop(1, '#2f3236'); g.fillStyle = c; g.fillRect(CG.BELT_X0 - 40, y + 26, X - CG.BELT_X0 + 40, 18); beam(g, X - 4, y + 36, hx, hy + 36, 22, [104, 110, 116]);
    }
    function product(sim, run) {
      const g = ctx, y = CG.BELT_Y, [hx, hy] = CG.HEAD, X = CG.INC, spin = run / 11; idlers(g, CG.BELT_X0 + 20, X - 30, y + 26, 118, spin); if (seen.x1 > X) idlersAt(g, Array.from({ length: 6 }, (_, i) => (i + 0.6) / 8).map(k => [lerp(X, hx, k), lerp(y, hy, k) + 26]), spin);
      rubber(g, CG.BELT_X0 - 30, y, X + 3, y, run); rubber(g, X, y, hx, hy, run);
      for (const [x, yy, r] of [[CG.BELT_X0 - 30, y + 18, 19], [hx, hy + 18, 24]]) { g.fillStyle = '#3a3d41'; g.beginPath(); g.arc(x, yy, r, 0, TAU); g.fill(); g.strokeStyle = '#8b9096'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - Math.cos(spin) * r * 0.8, yy - Math.sin(spin) * r * 0.8); g.lineTo(x + Math.cos(spin) * r * 0.8, yy + Math.sin(spin) * r * 0.8); g.stroke(); }
    }
    // skirts that lead the product onto the belt; the belt scale with its lamp
    function chute(sim) {
      spr('coneChute', -640, 820, 640, 1020, () => { const g = ctx; for (const s of [-1, 1]) painted(g, mir([[566, 830], [600, 830], [470, 966], [470, 992], [440, 992], [440, 958]], s), [98, 100, 102], 1, 0.25); }, { light: 0.6, rimA: 0.5 });
      const g = ctx, x = CG.SCALE; g.fillStyle = '#2b2e33'; g.fillRect(x - 26, CG.BELT_Y + 40, 52, 40); g.fillStyle = sim.tphOut > 5 ? '#9be36a' : '#4c5a44'; g.fillRect(x - 17, CG.BELT_Y + 49, 34, 15);
    }
    // the retaining wall with the ground the dumper drives on; the hopper's far wall, its legs and the frame of the feeder
    const CONW = Look.concrete;
    function yardWall(g, x0, x1, end, mm = 1.43) {
      const T = CG.TERR, G = CG.GROUND, N = makeNoise(x0 < -5000 ? 24 : 25), w = 1200 / mm, h = 600 / mm;   // (blocks of 1.2 × 0.6 m, whatever the size of the machine)
      if (Look.on) CONW(g, x0, x1, T + 40, G); else { g.fillStyle = plin(g, 0, T, 0, G, [0, '#a39c90'], [1, '#77726a']); g.fillRect(x0, T + 40, x1 - x0, G - T - 40); g.fillStyle = pat('noise'); g.fillRect(x0, T + 40, x1 - x0, G - T - 40); }
      for (let r = 0, y = T + 50; y < G; y += h, r++) for (let x = CG.EDGE - (r % 2 ? w / 2 : 0); x > x0 - w; x -= w) { if (x - w > x1) continue; const v = N.r(), a = Math.max(x0, x - w), b = Math.min(x1, x), y1 = Math.min(y + h, G); g.fillStyle = v < 0.5 ? `rgba(255,248,232,${0.03 + v * 0.12})` : `rgba(20,20,34,${v * 0.12})`; g.fillRect(a, y, b - a, y1 - y); g.fillStyle = 'rgba(18,18,26,.55)'; g.fillRect(a, y1 - 7, b - a, 7); if (x <= x1) g.fillRect(x - 6, y, 6, y1 - y); g.fillStyle = 'rgba(255,250,234,.34)'; g.fillRect(a, y, b - a, 5); }
      // gravel on top, a kerb at the edge
      g.fillStyle = plin(g, 0, T - 6, 0, T + 50, [0, '#a8977c'], [0.3, '#8b7a61'], [1, '#54493c']); g.fillRect(x0, T - 2, x1 - x0, 52); g.fillStyle = 'rgba(255,240,206,.45)'; g.fillRect(x0, T - 2, x1 - x0, 5); for (let i = 0; i < (x1 - x0) / 18; i++) { const x = x0 + N.r() * (x1 - x0), q = 4 + N.r() * 9; g.fillStyle = N.r() < 0.5 ? 'rgba(206,190,160,.75)' : 'rgba(50,40,32,.5)'; g.beginPath(); g.ellipse(x, T + 6 + N.r() * 34, q, q * 0.6, 0, 0, TAU); g.fill(); }
      g.fillStyle = plin(g, 0, G - 200, 0, G, [0, 'rgba(150,128,98,0)'], [1, 'rgba(150,128,98,.42)']); g.fillRect(x0, G - 200, x1 - x0, 200); if (end) { g.fillStyle = plin(g, x1 - 120, 0, x1, 0, [0, 'rgba(10,12,22,0)'], [1, 'rgba(10,12,22,.45)']); g.fillRect(x1 - 120, T + 50, 120, G - T - 50); hazard(g, x1 - 210, T + 4, 200, 40, 22); }
    }
    const HP = CG.HOP;
    function feedBack(g, sim) {
      const y = CG.FEED_Y, x1 = CG.FEED_X, x0 = HP.l[0] - 40; for (const [x, b] of [[x0 + 20, 1130], [-900, 1130]]) { beam(g, x, y + 60, x, b, 34); g.fillStyle = '#8b8577'; g.fillRect(x - 46, 1112, 92, 20); } beam(g, x0 + 30, 900, -910, 60, 15); beam(g, x0 + 30, 60, -910, -560, 15); beam(g, -900, -330, -400, y + 86, 22);
      ladder(g, -935 - 200 / sim.mmpx, y + 88, 1130, sim.mmpx);
      beam(g, HP.R[0] + 26, HP.R[1] + 60, HP.R[0] - 60, y + 40, 26); beam(g, HP.L[0] + 40, HP.L[1] + 120, x0 + 10, y + 40, 26);
      const c = g.createLinearGradient(0, y + 30, 0, y + 92); c.addColorStop(0, '#a0a6ac'); c.addColorStop(0.15, '#666b72'); c.addColorStop(1, '#34373c'); g.fillStyle = c; g.fillRect(x0, y + 34, x1 - 34 - x0, 56); g.fillStyle = 'rgba(6,8,16,.5)'; for (let x = x0 + 10; x < x1 - 100; x += 74) { pathOf(g, [[x + 8, y + 82], [x + 34, y + 44], [x + 60, y + 82]]); g.fill(); }
      // far side of the hopper and of the skirts along the feeder
      pkCheek(g, [HP.L, HP.R, HP.r, [x1 - 60, HP.r[1] + 60], [x1 - 60, y], HP.l], HP.L[1] - 10, y, { sun: true });
      if (Look.on) { g.fillStyle = 'rgba(255,240,206,.5)'; pathOf(g, [HP.L, HP.R, [HP.R[0], HP.R[1] + 5], [HP.L[0], HP.L[1] + 5]]); g.fill(); }
    }
    // the near side: the sawn walls, and the low skirt that keeps the stones on the feeder
    const GREY = [104, 106, 110];
    function hopFront() {
      const g = ctx, t = 30, L = HP.L, l = HP.l, R = HP.R, r = HP.r, p = [214, 160, 40]; pkCast(g, [[L[0] - 154, L[1] - 54], [L[0] + 4, L[1]], [l[0] + 2, l[1] + 34], [l[0] - 44, l[1] + 34], [L[0] - 44, L[1] + 30], [L[0] - 154, L[1] - 16]], GREY, { w: 8, rust: 0.1, bolts: [0.25, 0.5, 0.75].map(k => [lerp(L[0], l[0], k) - 20, lerp(L[1], l[1], k) + 20, 8]) }); pkRed(g, [[L[0], L[1] + 4], [l[0], l[1]]], 13);
      pkCast(g, [R, [R[0] + 44, R[1]], [r[0] + 44, r[1] + 10], [r[0] + 44, r[1] + 40], [r[0], r[1]]], GREY, { w: 8, rust: 0.1, bolts: [0.25, 0.55, 0.85].map(k => [lerp(R[0], r[0], k) + 24, lerp(R[1], r[1], k), 8]) }); pkRed(g, [[R[0], R[1] + 4], r], -13); hazard(g, R[0] - 4, R[1] - 14, 56, 15, 12); void t; void p;
    }
    function feed(sim, run) {
      const g = ctx, y = CG.FEED_Y, x0 = HP.l[0] - 30, x1 = CG.FEED_X; if (seen.y0 > y + 120) return; idlers(g, x0 + 30, x1 - 60, y + 26, 118, run / 11); rubber(g, x0, y, x1, y, run);
      for (const x of [x0, x1 - 2]) { g.fillStyle = '#3a3d41'; g.beginPath(); g.arc(x, y + 24, 24, 0, TAU); g.fill(); g.strokeStyle = '#8b9096'; g.lineWidth = 3; g.beginPath(); const a = run / 24; g.moveTo(x - Math.cos(a) * 20, y + 24 - Math.sin(a) * 20); g.lineTo(x + Math.cos(a) * 20, y + 24 + Math.sin(a) * 20); g.stroke(); }
      const d = y + 650; spr('coneFeedPlate', -290, d - 930, 220, d - 540, () => { const g = ctx; beam(g, 104, d - 700, 116, d - 900, 18); beam(g, 126, d - 890, -250, d - 904, 20); beam(g, -250, d - 904, -262, y - 300, 22); }, { light: 0.8 });
      const F = sim.flap || 0; g.save(); if (F > 0.004) { g.translate(104, d - 700); g.rotate(-F); g.translate(-104, 700 - d); }   // the plate hangs in a hinge and leans on a big block
      spr('coneFeedFlap', 50, d - 750, 150, d - 540, () => { const g = ctx; painted(g, [[84, d - 730], [120, d - 730], [106, d - 560], [70, d - 560]], [104, 106, 106], 1, 0.25); for (const y of [d - 700, d - 600]) bolt(g, 100 - (y - d + 700) * 0.09, y, 7); }, { light: 0.8 }); g.restore();
    }
    // ---------- stones that wait: a sheet of the score of shapes they are cut from (ConeSim.shapes), one copy each. Painted before the first copy from it
    const waitS = {}, WC = 128;
    function waitSheet(mat) {
      const id = mat.key + Look.tag; let a = waitS[id]; if (a) return a; const c = off(WC * 5, WC * 4), g = c.getContext('2d'), sun = { lx: -0.6, ly: -0.8, contrast: 0.9, shadow: 0.2 }; a = waitS[id] = { c };
      for (const q of ConeSim.shapes(mat)) { const r = { mat, poly: q.poly, rad: q.rad, tex: q.tex, tox: 0, toy: 0, cracks: [], dmg: 0, hp: 1, id: 900 + q.i, minW: 1 }; Rocks.renderSprite(r, 1, false, true); const h = r.cv.getContext('2d'); h.setTransform(1, 0, 0, 1, r.cv.width / 2, r.cv.height / 2); if (Look.on) LookM.facets(h, { a: 0 }, r, sun, 1); const x = (q.i % 5 + 0.5) * WC, y = ((q.i / 5 | 0) + 0.5) * WC; g.save(); g.translate(x, y); g.scale(0.98, 0.98); if (Look.on) { g.fillStyle = 'rgba(4,6,14,.4)'; g.save(); g.translate(3, 5); pathOf(g, q.poly.map(v => [v.x, v.y])); g.fill(); g.restore(); } g.drawImage(r.cv, -r.cv.width / 2, -r.cv.height / 2); g.restore(); }
      made(); return a;
    }
    const waitReady = (sim) => { for (const e of sim.mats) waitSheet(e[0]); };
    // (it leaves the canvas turned: unspot when the last one is drawn)
    function waitOne(p, x, y, a) { if (RC_X.stones || hid(x, y, p.r)) return; const S = waitSheet(p.mat), i = p.sh.i, w = WC * p.k / 0.98; spot(x, y, a); ctx.drawImage(S.c, (i % 5) * WC, (i / 5 | 0) * WC, WC, WC, -w / 2, -w / 2, w, w); }
    // a stone that has just left the feeder looks as it did there until the machine has hold of it, and then goes softly over to its own picture
    function chamberStone(b, L, P) {
      const r = b.rock, p = r.was; if (!p) { drawRock(b, L, P.weather); return; }
      if (r.wasT > 0 || b.y > CG.THROAT + 40 || r.dmg > 0 || r.cracks.length) r.wasT += P.dt; const k = r.wasT / 0.3; if (k >= 1 || r.cracks.length && k > 0.4) r.was = null;
      if (k > 0) drawRock(b, L, P.weather); if (k < 1) { const al = ctx.globalAlpha; ctx.globalAlpha = al * (1 - k); waitOne(p, b.x, b.y, b.a); ctx.globalAlpha = al; }
    }
    const pose = (p, x, y, a) => { const o = p._o || (p._o = { vx: 0, vy: 0, w: 0, rock: p.rock }); o.x = x; o.y = y; o.a = a; return o; };
    function waitAny(p, x, y, a, L, wx) { if (p.sh) waitOne(p, x, y, a); else if (p.rock) drawRock(pose(p, x, y, a), L, wx); else { unspot(); ctx.save(); ctx.translate(x, y); ctx.rotate(a); pathOf(ctx, p.poly.map(q => [q.x, q.y])); ctx.fillStyle = '#8b949d'; ctx.fill(); ctx.strokeStyle = 'rgba(255,140,30,.95)'; ctx.lineWidth = 6; ctx.stroke(); ctx.restore(); } }
    // ---------- the dumper: its skip tips forward over the lip. 0,0 = the hinge
    const DY = CG.TERR - CG.LIP[1], WR = 262, DP = [232, 168, 34];
    const wheelArt = () => { if (Look.on) LookM.wheelArt(ctx, 0, 0, WR, '#e0a020'); else for (const [r, c] of [[WR, '#1c1d20'], [WR * 0.9, '#2a2c30'], [WR * 0.52, '#d9a21c'], [WR * 0.4, '#a87a12'], [WR * 0.16, '#33363b']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); } for (let i = 0; i < 20; i++) { ctx.save(); ctx.rotate(i / 20 * TAU); ctx.fillStyle = '#0d0e10'; ctx.fillRect(WR - 18, -13, 19, 14); ctx.restore(); } };
    const skipFar = () => { const g = ctx, P = [[20, 0], [70, -120], [-120, -330], [-1230, -480], [-1190, -20], [-1120, 0]]; pathOf(g, P); g.fillStyle = plin(g, 0, -480, 0, 0, [0, '#6a4d14'], [1, '#33260c']); g.fill(); };
    const skipArt = () => { const g = ctx, P = [[34, 6], [84, -104], [-60, -190], [-240, -300], [-1236, -420], [-1206, -8], [-1130, 22]]; pkCast(g, P, DP, { w: 13, d: 20, rust: 0.05, pockets: [[[-1160, -372], [-900, -340], [-900, -48], [-1140, -48]], [[-860, -335], [-560, -300], [-560, -48], [-860, -48]], [[-520, -295], [-262, -264], [-170, -210], [-170, -48], [-520, -48]]], bolts: [[-100, -40, 11], [-1180, -20, 9]] }); pkChips(g, 60, -100, -230, -296, 14, 3, 1.4); pkChips(g, -260, -302, -1200, -414, 18, 5, 1.2); };
    function dumperArt() {
      const g = ctx, y = DY, D = [54, 58, 66]; g.fillStyle = 'rgba(8,10,18,.4)'; g.beginPath(); g.ellipse(-1080, y + 4, 1260, 18, 0, 0, TAU); g.fill();
      pkCast(g, [[-150, 60], [-60, 150], [-60, 300], [-240, 340], [-2160, 330], [-2230, 250], [-2230, 130], [-1260, 110], [-1130, 60]], D, { w: 10, bolts: [[-140, 130, 13], [-900, 210, 11], [-1500, 210, 11]] }); cyl(g, -960, 90, 420, 60, [150, 156, 164]);
      // engine, seat, wheel, roll bar with a roof, the driver
      pkCast(g, [[-1560, 120], [-1600, -150], [-2160, -120], [-2240, 20], [-2240, 150]], DP, { w: 14, d: 16, rust: 0.04, pockets: [[[-2130, -70], [-1800, -90], [-1800, 80], [-2130, 80]]] }); g.fillStyle = 'rgba(6,8,16,.7)'; for (let i = 0; i < 7; i++) g.fillRect(-2100 + i * 42, -60, 22, 116);
      g.lineCap = 'round'; g.lineJoin = 'round'; const ln = (P, w, c) => { g.strokeStyle = 'rgba(8,10,16,.85)'; g.lineWidth = w + 8; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
      g.fillStyle = '#23262c'; pathOf(g, [[-1590, -150], [-1560, -390], [-1500, -390], [-1490, -190], [-1290, -180], [-1290, -120], [-1580, -110]]); g.fill();
      g.fillStyle = '#e8741e'; pathOf(g, [[-1510, -190], [-1500, -430], [-1440, -480], [-1360, -470], [-1330, -420], [-1370, -190]]); g.fill(); g.fillStyle = 'rgba(240,240,220,.9)'; g.fillRect(-1500, -330, 140, 22); ln([[-1420, -430], [-1300, -330], [-1190, -370]], 40, '#e8741e'); ln([[-1400, -190], [-1230, -170], [-1190, 40]], 52, '#2d3c56'); g.fillStyle = '#c99b78'; g.beginPath(); g.arc(-1405, -545, 52, 0, TAU); g.fill(); g.fillStyle = '#f2f0e6'; g.beginPath(); g.arc(-1405, -560, 62, Math.PI, TAU); g.fill(); g.fillRect(-1475, -566, 156, 15);
      ln([[-1230, 40], [-1180, -300], [-1215, -400]], 22, '#3a3e46'); g.strokeStyle = '#15171b'; g.lineWidth = 16; g.beginPath(); g.moveTo(-1235, -300); g.lineTo(-1150, -420); g.stroke(); ln([[-1640, -140], [-1640, -790], [-1250, -790]], 34, '#e2ac22'); g.fillStyle = '#c98f14'; g.fillRect(-1700, -830, 520, 40); g.fillStyle = 'rgba(255,240,190,.6)'; g.fillRect(-1700, -830, 520, 7);
    }
    function dumper(sim, L, wx) {
      const D = sim.loader; if (!D.busy || RC_X.truck) return; const g = ctx, X = CG.LIP[0] + D.x, Y = CG.LIP[1], sh = D.ph === 'in' || D.ph === 'out' ? Math.sin(sim.time * 28) * 3 : 0; if (X < seen.x0 - 200) return;
      const wheel = (x) => { g.save(); g.translate(X + x, Y + DY - WR); g.rotate(D.x / WR); spr('coneWheel', -WR - 3, -WR - 3, WR + 3, WR + 3, wheelArt, { light: 0 }); g.restore(); };
      if (D.tilt > 0.03) { const a = D.tilt, ax = X - 760, ay = Y + 170, bx = X - 640 * Math.cos(a), by = Y - 640 * Math.sin(a) + 10; for (const [k1, w, c] of [[1, 30, '#c9ced3'], [0.55, 52, '#6f757e']]) { g.strokeStyle = 'rgba(8,10,18,.85)'; g.lineWidth = w + 7; g.lineCap = 'butt'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(lerp(ax, bx, k1), lerp(ay, by, k1)); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); } }
      g.save(); g.translate(X, Y + sh); spr('coneDumper', -2360, -860, 160, DY + 30, dumperArt, { light: 0.6, rimA: 0.5 }); g.restore(); wheel(-420); wheel(-1830);
      g.save(); g.translate(X, Y + sh); g.rotate(D.tilt); spr('coneSkipF', -1260, -500, 100, 30, skipFar, { light: 0.3 }); g.restore();
      for (const it of D.load) { const q = sim.skipPos(it); waitAny(it, q.x, q.y + sh, (it.a || 0) + D.tilt, L, wx); } unspot();
      g.save(); g.translate(X, Y + sh); g.rotate(D.tilt); spr('coneSkip', -1260, -440, 110, 40, skipArt, { light: 0.6, rimA: 0.6 }); g.restore();
    }
    function level(sim) {   // the ultrasonic eye over the hopper
      const g = ctx, x = 236, y = -770; g.strokeStyle = '#5b6067'; g.lineWidth = 10; g.beginPath(); g.moveTo(118, -910); g.lineTo(x, -910); g.lineTo(x, y); g.stroke(); g.fillStyle = '#e2ac22'; g.fillRect(x - 18, y, 36, 34); g.fillStyle = sim.set.auto ? '#8ff07a' : '#50564c'; g.beginPath(); g.arc(x, y + 14, 6, 0, TAU); g.fill();
    }
    function plate(sim) {
      const g = ctx, T = sim.tier; spr('conePlate' + T.id, 552, 866, 706, 996, () => { const g = ctx, f = '"Barlow Condensed", "Arial Narrow", sans-serif', put = (t, b, z, y) => { g.font = `${b} ${z}px ${f}`; const w = g.measureText(t).width; if (w > 126) g.font = `${b} ${z * 126 / w}px ${f}`; g.fillText(t, 565, y); }; g.fillStyle = '#d6cfbe'; g.fillRect(556, 876, 144, 108); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(560, 880, 136, 100); g.fillStyle = '#2a2721'; g.textAlign = 'left';
        put(T.name.toUpperCase(), 700, 26, 905); put(I18N.t(`${T.kw} kW · ${(T.kg / 1000).toFixed(T.kg < 1e4 ? 1 : 0)} t`), 600, 19, 927); put(I18N.t(`${T.css[0]}–${T.css[1]} mm`), 600, 19, 948); }, { light: 0 });
      const n = Math.ceil((1 - sim.wear) * 5 - 0.001); for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? n > 2 ? '#5f9e3e' : n > 1 ? '#d99a1c' : '#c93a22' : '#a29c8e'; g.fillRect(566 + i * 25, 958, 21, 13); }   // what is left of the liners
    }
    // steel in the feed must be seen at once: drawn over the dust, with an orange edge
    function steelMark(sim, b, L, P) {
      drawRock(b, L, P.weather); unspot(); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); pathOf(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,140,30,${0.65 + 0.35 * Math.sin(sim.time * 12)})`; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
    }
    // the coarse stone he crushes from, up where the dumper drives, and the heap of what is made
    function piles(sim, L) {
      const h = sim.heap(); if (h.R > 40) drawPile(sim, 'coneOut', h.cx, h.R, h.H, h.R * 0.07, [sim.set.css * 0.2, sim.set.css * 0.7, sim.set.css * 1.4], L, false);
      const p = sim.pile, k = p ? Math.min(1, Math.cbrt(Math.max(0, p.left) / Math.max(1, sim.pile0 || (sim.pile0 = p.left)))) : 1, R = 700 * k; if (R > 30 && seen.x0 < -2200) { const m = sim.mm(), d = CG.TERR - CG.GROUND; ctx.save(); ctx.translate(0, d); seen.y0 -= d; seen.y1 -= d; drawPile(sim, 'coneIn', -2960, R, R * 0.66, R * 0.08, [m[0], (m[0] + m[1]) / 2, m[1]], L, false); seen.y0 += d; seen.y1 += d; ctx.restore(); }
    }
    function dyn(sim, P, o = {}) {
      const L = P.L, run = sim.time * sim.beltV; sim._run = (sim._run || 0) + P.dt * (sim.m.feedV ? sim.feedV : 0);
      waitReady(sim); if (o.product !== false) { piles(sim, L); product(sim, run); }
      drawBooth(sim, P.t || 0); gears(sim); bowlBack(sim);
      const all = sim.rocks, fly = sim.fly; ctx.save(); { const w = []; for (const b of sim.hop) if (b.user.rock) w.push(pose(b.user, b.x, b.y, b.a)); for (const q of sim.loader.load) if (q.rock) { const c = sim.skipPos(q); w.push(pose(q, c.x, c.y, (q.a || 0) + sim.loader.tilt)); } drawRockShadows({ rocks: all.concat(w) }, L); }   // (they are painted here too) ctx.restore();
      if (o.feed !== false) feed(sim, sim._run);
      if (o.feed !== false) { dumper(sim, L, P.weather); if (seen.y0 < CG.FEED_Y) { for (const b of sim.hop) if (!b.user.down) waitAny(b.user, b.x, b.y, b.a, L, P.weather); unspot(); spr('coneHop', -1830, -1560, -660, -720, hopFront, { light: 0.7, rimA: 0.5 }); } }
      drawMan(sim, P.t || 0);
      for (const b of fly) drawRock(b, L, P.weather); for (const b of all) chamberStone(b, L, P); unspot(); glintN = 0; if (!RC_X.chips) drawGrains(sim.parts, L); if (o.fx) o.fx();
      for (const b of all) if (b.rock.steel) steelMark(sim, b, L, P);
      head(sim); bowlFront(sim); frameFront(sim); drive(sim); if (o.product !== false) chute(sim); if (o.feed !== false) level(sim); if (o.plate !== false) plate(sim); for (const b of sim.hop) if (b.user.down) waitAny(b.user, b.x, b.y, b.a, L, P.weather); unspot(); const J = sim.jam; if (J) { plantMark(J.b, sim.time, 5); plantCall(J, J.tool, sim.time); }
    }
    return { near, motor, backPic, dyn, productBack, feedBack, yardWall, spr };
  })();
  // grains with their own shape (six-sided chips of several cuts), lit from above. All of one colour go in one path: a dozen fills for a thousand grains
  const grainBy = new Map();
  function drawGrains(list, L) {
    const by = grainBy, shade = [], z = view.camZ * RS; for (const l of by.values()) l.length = 0;
    for (const p of list) { if (hid(p.x, p.y, p.r * 2)) continue; let l = by.get(p.c); if (!l) by.set(p.c, l = []); l.push(p); if (p.r * z > 3) shade.push(p); }
    for (const [c, l] of by) {
      if (!l.length) { by.delete(c); continue; } ctx.fillStyle = c; ctx.beginPath(); let any = false;
      for (const p of l) {
        const r = p.r; if (r * z < 1.6) { ctx.fillRect(p.x - r, p.y - r * 0.85, r * 2, r * 1.7); continue; } any = true;
        const q = p.id % 7, a = p.rot, C = Math.cos(a) * r, s = Math.sin(a) * r, e = p.flat > 0.3 ? 0.55 : 0.86, w = 0.72 + q * 0.05; ctx.moveTo(p.x + C, p.y + s * e); ctx.lineTo(p.x + C * 0.42 - s * w, p.y + (s * 0.42 + C * w) * e); ctx.lineTo(p.x - C * 0.62 - s * 0.6, p.y + (-s * 0.62 + C * 0.6) * e); ctx.lineTo(p.x - C, p.y - s * e); ctx.lineTo(p.x - C * 0.3 + s * w, p.y - (s * 0.3 + C * w) * e); ctx.lineTo(p.x + C * 0.7 + s * 0.5, p.y + (s * 0.7 - C * 0.5) * e); ctx.closePath();
      }
      if (any) ctx.fill();
    }
    ctx.fillStyle = 'rgba(12,10,8,.28)'; for (const p of shade) { const r = p.r, e = p.flat > 0.3 ? 0.55 : 0.86; ctx.fillRect(p.x - r * 0.6, p.y + r * 0.3 * e, r * 1.3, r * 0.4 * e); }
    ctx.fillStyle = rgb(L.col, 0.24); for (const p of shade) { const r = p.r, e = p.flat > 0.3 ? 0.55 : 0.86; ctx.fillRect(p.x - r * 0.62, p.y - r * 0.62 * e, r * 0.95, r * 0.5 * e); }
  }
  // what the machine tells (sim.fx) becomes dust, chips and sparks. s: how big a stone of 100 mm is drawn against the cone 1200
  const DUSTY = [186, 172, 148];
  function plantFx(sim, s = 1) {
    let n = 0; const wet = sim.weather && sim.weather.wet > 0.5 ? 0.35 : 1;
    for (const e of sim.fx) {
      if (e._r) continue; e._r = 1; if (e.x !== undefined && hid(e.x, e.y, 60)) continue; const m = e.mat ? MATS[e.mat] : null, col = m && !m.steel ? mixc(m.base, DUSTY, 0.62) : DUSTY;
      if (e.t === 'dust') { if (n++ < 3 && Math.random() < wet) dustAt(e.x, e.y, e.amount > 1 ? 3 : 1, 46 * s, (16 + Math.min(20, e.amount * 9)) * s, col, 26 * s); }
      else if (e.t === 'crush' || e.t === 'chip' || e.t === 'split' || e.t === 'spall') { if (fxp.chips.length < 44) for (let i = e.t === 'chip' ? 1 : 4; i > 0; i--) chip(e.x, e.y, col); if (e.t !== 'chip' && Math.random() < wet) dustAt(e.x, e.y, 1, 60 * s, 26 * s, col, 30 * s); }
      else if (e.t === 'breaker') { chip(e.x, e.y, col); chip(e.x, e.y, col); if (Math.random() < 0.5 * wet) dustAt(e.x, e.y, 1, 50 * s, 18 * s, col); }
      else if (e.t === 'sparks') spark(e.x, e.y, 8);
      else if (e.t === 'thud' && Math.random() < wet) dustAt(e.x, e.y, 2, 70 * s, 24 * s, col, 20 * s);
    }
  }
  // the yard behind (look.js, drawFar) asks how much ground the plant takes up, and audio.js where a truck is in its visit: the machine and a lorry's length on each side
  for (const C of [ConeSim, typeof GyrSim === 'undefined' ? null : GyrSim]) if (C) Object.assign(C.prototype, {
    stacker() { const x = -9000 / this.mmpx, a = { x, y: 300 }; return { head: a, p0: { x: 0, y: 1000 } }; }, trGeom() { return { hinge: { x: 9000 / this.mmpx, y: 0 }, Lb: 0, rampY: 300, spec: { H: 0, axle: 0, kind: 'dumper' }, T1: 1, T2: 2, T3: 3, T4: 4 }; }   /* (T1..T4: the parts of a truck's visit, for the sound of it) */, pileShape() { return {}; }, fillShape() { return { R: 0, cx: 0, top: 0 }; }
  });
  ConeSim.prototype.near = function (g, C) { void C; swapCtx(g, () => {
    plantNear('coneWallB', -9400, CG.TERR - 10, -3000, CG.GROUND + 4, () => ConeArt.yardWall(ctx, -9400, -3000, false, this.mmpx)); plantNear('coneWallA', -3004, CG.TERR - 10, CG.EDGE + 2, CG.GROUND + 4, () => ConeArt.yardWall(ctx, -3004, CG.EDGE, true, this.mmpx));
    plantNear('coneNear', -1020, 820, 1200, 1240, () => ConeArt.near(ctx, this)); ConeArt.backPic(this); plantNear('coneFeedB', -1700, -1500, -100, 1140, () => ConeArt.feedBack(ctx, this)); plantNear('coneBelt', -540, 620, 1700, 1140, () => ConeArt.productBack(ctx, this)); }); };
  ConeSim.prototype.paint = function (P) {
    sweepSprites({ rocks: this.rocks.concat(this.fly, this.hop.filter(b => b.user.rock).map(b => b.user), this.loader.load.filter(q => q.rock)) }, P.dt);
    P.at(0, 0, 1, () => { plantFx(this, this.mmpx / 1.2 * 0.5 + 0.5); prepDust(P.L); ConeArt.dyn(this, P, { fx() { drawFxFront(P.L, P.dt); drawDust(P.L, P.dt); } }); });
  };
  PlantKit = { frame: plantFrame, get W() { return W; }, get H() { return H; } };
