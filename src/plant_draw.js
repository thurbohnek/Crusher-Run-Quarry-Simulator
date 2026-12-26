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
    const skyK = skyKeyOf(null, weather), faceK = 'plant' + weather.kind, gravK = gravKeyOf(weather), key = [skyK, faceK, gravK].join('|');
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
    drawSceneCached(sim, weather, C, sx, sy, L, dt);
    // a machine in its own units: at (x, y) of the plant, s plant units per unit of the machine
    const at = (x, y, s, f) => {
      const Z = C.Z * s, ox = C.ox + x * C.Z, oy = C.oy + y * C.Z, m = 24 / Z, q0 = QK, z0 = view.camZ;
      seen.x0 = -ox / Z - m; seen.x1 = (W - ox) / Z + m; seen.y0 = -oy / Z - m; seen.y1 = (H - oy) / Z + m; view.camZ = Z;
      QK = RS * clamp(Math.ceil(cam.zSettled * s * 4) / 4, 0.25, 1.5); ctx.setTransform(RS * Z, 0, 0, RS * Z, ox * RS + sx, oy * RS + sy); if (s === 1 && prepAt !== frameNo) prepAll(sim, L, weather); f(); QK = q0; view.camZ = z0;
    };
    plantFresh = 0; sim.paint({ at, L, dt, t: opt.time || 0, weather }); nearWork();
    ctx.setTransform(RS, 0, 0, RS, 0, 0); drawWeather(weather, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vk = cv.width + 'x' + cv.height;
    if (!layers.vig || layers.vigK !== vk) { drop(layers.vig); const v = off(cv.width, cv.height), g = v.getContext('2d'), rg = g.createRadialGradient(cv.width / 2, cv.height * 0.45, cv.height * 0.3, cv.width / 2, cv.height * 0.5, cv.height * 0.78); g.fillStyle = 'rgba(255,240,216,.05)'; g.fillRect(0, 0, v.width, v.height); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(10,12,24,0.32)'); g.fillStyle = rg; g.fillRect(0, 0, v.width, v.height); layers.vig = v; layers.vigK = vk; }
    ctx.drawImage(layers.vig, 0, 0);
  }

  // ---------- small helpers ----------
  const plin = (g, x0, y0, x1, y1, ...s) => { const l = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of s) l.addColorStop(t, c); return l; };
  // a baked picture, kept for the machine that is shown. Another zoom step: at most one is painted anew each frame, the others are stretched until then
  let plantPics = {}; const plantSets = {}, PIC_PX = 3.2e6; let plantOwner = '';
  function plantSpr(id, x0, y0, x1, y1, f, o) {
    const A = (x1 - x0) * (y1 - y0), k = Math.min(Math.max(QK, RS * 0.4), Math.sqrt(PIC_PX / A)), key = k.toFixed(3) + Look.tag + I18N.paint + (o && o.key !== undefined ? o.key : ''); let s = plantPics[id];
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
  // a tuft in the colour of the stone and the light; a few colours, so a few small pictures (the oldest goes)
  const tuftC = new Map();
  function tuft(col, L, u) {
    const c0 = mixc(col, L.col, 0.3).map(v => Math.round(v / 10) * 10), key = c0.join() + u + Look.tag; let c = tuftC.get(key); if (c) return c; c = off(96, 96); const g = c.getContext('2d');
    if (Look.on) g.drawImage(LookM.puff(u), 0, 0, 96, 96); else { const q = g.createRadialGradient(48, 48, 2, 48, 48, 47); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(0.5, 'rgba(255,255,255,.26)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); }
    g.globalCompositeOperation = 'source-in'; g.fillStyle = rgb(c0); g.fillRect(0, 0, 96, 96); tuftC.set(key, c); if (tuftC.size > 24) { const k = tuftC.keys().next().value; drop(tuftC.get(k)); tuftC.delete(k); } return c;
  }
  function drawDust(L, dt, wind = 14) {
    const dim = Math.min(1, 26 / Math.max(1, plantDust.length)); let w = 0;
    for (const d of plantDust) { d.t += dt; if (d.t > d.max) continue; plantDust[w++] = d; const k = d.t / d.max; d.vx += (wind - d.vx) * dt * 1.6; d.vy += (-16 - d.vy) * dt * 1.8; d.x += d.vx * dt; d.y += d.vy * dt; const q = d.r * (1 + k * 1.5); if (hid(d.x, d.y, q)) continue; ctx.globalAlpha = (0.24 + 0.16 * dim) * (1 - k) * (k < 0.14 ? k / 0.14 : 1); ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.f, 1); ctx.drawImage(tuft(d.col, L, Look.on ? d.u : 0), -q, -q * 0.62, q * 2, q * 1.24); ctx.restore(); }
    plantDust.length = w; ctx.globalAlpha = 1;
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
  // stones at rest and on their way (cone.js, Rest): a dozen real stones of each kind of rock on one canvas, painted before anything is copied from it
  const restSheets = {}, RCELL = 160;
  function restSheet(mat) {
    const id = mat.key + Look.tag; let a = restSheets[id]; if (a) return a; const c = off(RCELL * 4, RCELL * 3), g = c.getContext('2d'), R = makeRng(77), M2 = Object.assign({}, mat, { shape: 'equant' }), sun = { lx: -0.6, ly: -0.8, contrast: 0.9, shadow: 0.2 }; a = restSheets[id] = { c, k: [] };
    for (let i = 0; i < 12; i++) {
      const fol = R() * 3, poly = Poly.simplify(Rocks.genBlockPoly(52, M2, R, fol), 2.4, 0.015), rad = Poly.radius(poly), q = { mat, poly, rad, tex: Rocks.genTex(mat, rad, R, fol), tox: 0, toy: 0, cracks: [], dmg: 0, hp: 1, id: 900 + i }; for (const v of poly) v.f = R() < 0.6; Rocks.renderSprite(q, 1, false);
      const h = q.cv.getContext('2d'); h.setTransform(1, 0, 0, 1, q.cv.width / 2, q.cv.height / 2); if (Look.on) LookM.facets(h, { a: 0 }, q, sun, 1); const m = (Poly.minWidth(poly) + rad * 2) / 4, k = Math.min(1, (RCELL - 16) / q.cv.width), x = (i % 4 + 0.5) * RCELL, y = ((i >> 2) + 0.5) * RCELL, w = q.cv.width * k;
      g.fillStyle = 'rgba(4,6,14,.42)'; g.beginPath(); g.ellipse(x + 4, y + 7, m * k * 1.06, m * k * 0.98, 0, 0, TAU); g.fill(); g.drawImage(q.cv, x - w / 2, y - w / 2, w, w); a.k.push(RCELL / (m * k * 2)); q.cv = null;
    }
    made(); return a;
  }
  const restReady = (sim) => { for (const e of sim.mats) restSheet(e[0]); };
  function restOne(p, a = 0) {   // p: x, y, r, mat, id
    const r = p.r; if (hid(p.x, p.y, r * 1.6)) return; if (r * view.camZ * RS < 1.5) { ctx.fillStyle = p.mat.grav[p.id % 4]; ctx.fillRect(p.x - r, p.y - r * 0.8, r * 2, r * 1.6); return; }
    const S = restSheet(p.mat), i = p.id % 12, w = r * 2 * S.k[i], t = a + (p.id % 9 - 4) * 0.16; ctx.translate(p.x, p.y); ctx.rotate(t); ctx.drawImage(S.c, (i % 4) * RCELL, (i >> 2) * RCELL, RCELL, RCELL, -w / 2, -w / 2, w, w); ctx.rotate(-t); ctx.translate(-p.x, -p.y);
  }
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
      motor(g, sim);
      void p; void T;
    }
    // over the rock-on-rock crusher: no belt, but an opening in the floor, a screen under it and that machine in the room below
    const VSP = [198, 192, 176], VX = 330;
    function lowRoom(sim) {
      const g = ctx, xa = -830, xb = 940, y0 = 838, b2 = 2320; g.fillStyle = plin(g, 0, y0, 0, b2, [0, '#15161c'], [0.35, '#2b2c33'], [1, '#3a3a3f']); g.fillRect(xa, y0, xb - xa, b2 - y0); if (Look.on) { g.save(); g.globalAlpha = 0.36; Look.concrete(g, xa, xb, 1130, b2); g.restore(); }
      for (const x of [-560, 700]) { const y = 1196, q = g.createRadialGradient(x, y + 16, 5, x, y + 90, 380); q.addColorStop(0, 'rgba(255,222,150,.42)'); q.addColorStop(1, 'rgba(255,222,150,0)'); g.fillStyle = q; g.fillRect(x - 380, y - 16, 760, 480); g.fillStyle = '#fff3cf'; g.fillRect(x - 34, y, 68, 10); g.fillStyle = '#2a2c30'; g.fillRect(x - 40, y - 11, 80, 12); }
      // walls, and the floor the cone stands on, cut
      const con = (x, y, x2, y2) => { if (Look.on) Look.concrete(g, x, x2, y, y2); else { g.fillStyle = '#6f6b64'; g.fillRect(x, y, x2 - x, y2 - y); g.fillStyle = pat('noise'); g.fillRect(x, y, x2 - x, y2 - y); } g.fillStyle = 'rgba(255,248,228,.42)'; g.fillRect(x, y, x2 - x, 5); g.fillStyle = 'rgba(6,8,16,.5)'; g.fillRect(x, y2 - 6, x2 - x, 6); };
      con(xa - 90, 1130, xa + 10, b2); con(xb - 10, 1130, xb + 90, b2); con(-800, 838, -500, 1130); con(500, 838, 700, 1130); con(700, 1030, 940, 1130); con(xa, 1080, -250, 1146); con(250, 1080, xb, 1146); g.fillStyle = 'rgba(4,6,14,.5)'; g.fillRect(xa + 10, 1146, xb - xa - 20, 26); hazard(g, -300, 1068, 52, 13, 11); hazard(g, 248, 1068, 52, 13, 11);
      // the screen's far side and springs, the chute for what falls through it
      const [d0, d1] = CG.DECK, col = [96, 104, 112]; pkCast(g, [[d0[0] - 70, d0[1] - 96], [d1[0] + 20, d1[1] - 96], [d1[0] + 20, d1[1] + 30], [d0[0] - 70, d0[1] + 30]], mixc(col, [10, 14, 26], 0.4), { w: 8 });
      pathOf(g, [[d0[0] - 40, d0[1] + 40], [d1[0] - 30, d1[1] + 40], [120, 1560], [-60, 1560]]); g.fillStyle = plin(g, -340, 0, 330, 0, [0, '#23252b'], [0.5, '#4b4f56'], [1, '#24262c']); g.fill();
      // the machine below: hopper, lid and body
      pkCheek(g, [[VX - 150, 1400], [VX + 210, 1400], [VX + 120, 1570], [VX - 60, 1570]], 1400, 1570, { dark: 0.2, sun: false }); const M = VSP; pkCast(g, [[VX - 330, 1612], [VX + 390, 1612], [VX + 430, 1660], [VX + 430, 1730], [VX - 370, 1730], [VX - 370, 1660]], [120, 34, 30], { w: 12, bolts: [-330, -210, 270, 390].map(x => [VX + x, 1696, 11]) });
      pkCast(g, [[VX - 340, 1730], [VX + 400, 1730], [VX + 400, 2240], [VX - 340, 2240]], M, { w: 12, d: 24, rust: 0.05, pockets: [0, 1, 2].map(i => { const x = VX - 296 + i * 228; return [[x, 1780], [x + 190, 1780], [x + 190, 2000], [x, 2000]]; }), bolts: [-318, -90, 138, 376].map(x => [VX + x, 1754, 10]) });
      con(xa, 2240, xb, 2326); void sim;
    }
    function lowDyn(sim) {   // the near side of the screen, shaking; and the near side of the hopper
      if (seen.y1 < 1100) return; const [d0, d1] = CG.DECK, k = sim.m.w > 1 ? 4 : 0, a = sim.time * 40; ctx.save(); ctx.translate(Math.cos(a) * k, Math.sin(a) * k * 0.8);
      plantSpr('coneDeck', -400, 1150, 420, 1440, () => { const g = ctx, c = [206, 146, 34], P = [[d0[0] - 74, d0[1] + 2], [d1[0] + 26, d1[1] + 2], [d1[0] + 26, d1[1] + 62], [d0[0] - 74, d0[1] + 74]]; pkCast(g, P, c, { w: 8, rust: 0.1, bolts: [0.05, 0.27, 0.5, 0.73, 0.95].map(t => [lerp(d0[0] - 60, d1[0] + 10, t), lerp(d0[1], d1[1], t) + 32, 8]) }); g.strokeStyle = '#aeb3b8'; g.lineWidth = 7; g.beginPath(); g.moveTo(d0[0] - 60, d0[1] - 6); g.lineTo(d1[0] + 14, d1[1] + 2); g.stroke(); cyl(g, -60, 1282, 96, 66, [44, 104, 172], false); }, { light: 0.6, rimA: 0.5 }); ctx.restore();
      for (const x of [d0[0] - 40, 96]) { const y = lerp(d0[1], d1[1], (x - d0[0]) / (d1[0] - d0[0])) + 64; ctx.strokeStyle = '#c9ccd0'; ctx.lineWidth = 6; ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(x + (i % 2 ? 15 : -15), y + i * 9); ctx.stroke(); }
      plantSpr('coneLowHop', VX - 260, 1380, VX + 320, 1640, () => { const g = ctx; for (const s of [-1, 1]) { const c = VX + 30; pkCast(g, [[180, 1396], [214, 1396], [122, 1580], [122, 1618], [90, 1618], [90, 1574]].map(([x, y]) => [c + s * x, y]), [104, 106, 110], { w: 7, bolts: [[c + s * 160, 1460, 7]] }); hazard(g, c + (s > 0 ? 172 : -220), 1384, 48, 13, 10); } }, { light: 0.6, rimA: 0.5 });
    }
    function lowChute() { plantSpr('coneChuteT', -640, 820, 640, 1190, () => { const g = ctx; for (const s of [-1, 1]) pkCast(g, mir([[566, 830], [604, 830], [500, 944], [250, 1070], [250, 1176], [212, 1176], [212, 1056], [470, 930]], s), [104, 106, 110], { w: 7, rust: 0.12, bolts: [[s * 380, 992, 7]] }); }, { light: 0.6, rimA: 0.5 }); }
    const backPic = (sim) => plantNear('coneBack', -720, -20, 720, 870, () => back(sim), { light: 0.5 });
    const spr = plantSpr;
    function motor(g, sim) {
      const p = sim.tier.paint[0], x = 770, y = 905; g.fillStyle = 'rgba(12,10,16,.5)'; g.beginPath(); g.ellipse(x + 90, 1032, 150, 9, 0, 0, TAU); g.fill();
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
          liner(g, mir([[tx, CG.THROAT + 8], b2, b1, b0, [b0[0] + 34, b0[1] - 12 + o], [b1[0] + k, b1[1] - 8 + o], [b2[0] + k - 4, b2[1] + o], [tx + 32, CG.THROAT + 8 + o]], s), mir([[tx, CG.THROAT + 8], b2, b1, b0], s), step / 8);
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
        const s = i ? 1 : -1, up = sim.lift[i]; ctx.save(); ctx.translate(0, -up);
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
      const my = 960; for (let i = 0; i < 4; i++) { const x = x0 + 10 + i * 14; g.fillStyle = '#141416'; g.fillRect(x, y, 9, my - y); g.fillStyle = 'rgba(120,122,126,.5)'; const o = (run * R) % 60; for (let q = -1; q < 5; q++) { const yy = y + R * 0.4 + ((q * 60 + o + 60) % 300) * 0.6; if (yy < my - 24) g.fillRect(x + 1.5, yy, 6, 10); } }
      cyl(g, x0 + 2, my - 34, 60, 68, [120, 124, 130], false);
      // the pulley, edge on: grooves, and marks that show it turning
      const c = g.createLinearGradient(0, y - R, 0, y + R), p = sim.tier.paint[0]; c.addColorStop(0, rgb(mixc(p, [10, 14, 30], 0.3))); c.addColorStop(0.22, rgb(mixc(p, [255, 246, 226], 0.45))); c.addColorStop(0.55, rgb(p)); c.addColorStop(1, rgb(mixc(p, [6, 10, 24], 0.65))); g.fillStyle = c; g.fillRect(x0, y - R, x1 - x0, R * 2);
      g.fillStyle = 'rgba(8,10,18,.55)'; for (let i = 0; i < 4; i++) g.fillRect(x0 + 10 + i * 14, y - R, 7, R * 2);
      for (let i = 0; i < 3; i++) { const a = run + i * TAU / 3, v = Math.cos(a); if (v > 0) { g.fillStyle = `rgba(255,210,70,${0.35 + 0.6 * v})`; g.fillRect(x0 - 1, y + Math.sin(a) * R - 9 * v, 9, 18 * v); g.fillRect(x1 - 8, y + Math.sin(a) * R - 9 * v, 9, 18 * v); } }
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.strokeRect(x0, y - R, x1 - x0, R * 2);
    }
    // --- the product belt and the feed belt
    function productBack(g, sim) {
      const y = CG.BELT_Y, [hx, hy] = CG.HEAD; for (const x of [-430, -200, 30, 260, 440]) { g.fillStyle = '#4b4f55'; g.fillRect(x, y + 34, 14, 82); g.fillStyle = '#80858c'; g.fillRect(x, y + 34, 4, 82); }
      for (const k of [0.16, 0.5, 0.84]) { const x = lerp(CG.INC, hx, k), yy = lerp(y, hy, k); beam(g, x, yy + 40, x - 26, 1132, 18, [70, 74, 80]); beam(g, x, yy + 40, x + 60, 1132, 14, [62, 66, 72]); }
      const c = g.createLinearGradient(0, y + 24, 0, y + 46); c.addColorStop(0, '#8a9097'); c.addColorStop(1, '#2f3236'); g.fillStyle = c; g.fillRect(CG.INC, y + 26, CG.BELT_X0 - CG.INC + 40, 18); beam(g, CG.INC + 4, y + 36, hx, hy + 36, 20, [104, 110, 116]);
    }
    function product(sim, run) {
      const g = ctx, y = CG.BELT_Y, [hx, hy] = CG.HEAD, spin = -run / 11; idlers(g, CG.INC + 40, CG.BELT_X0 + 10, y + 26, 118, spin); if (seen.x0 < CG.INC) idlersAt(g, [0.06, 0.19, 0.32, 0.45, 0.58, 0.71, 0.84, 0.97].map(k => [lerp(CG.INC, hx, k), lerp(y, hy, k) + 26]), spin);
      rubber(g, CG.INC, y, CG.BELT_X0 + 30, y, -run); rubber(g, hx, hy, CG.INC + 3, y, -run);
      for (const [x, yy, r] of [[CG.BELT_X0 + 30, y + 18, 19], [hx, hy + 18, 22]]) { g.fillStyle = '#3a3d41'; g.beginPath(); g.arc(x, yy, r, 0, TAU); g.fill(); g.strokeStyle = '#8b9096'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - Math.cos(spin) * r * 0.8, yy - Math.sin(spin) * r * 0.8); g.lineTo(x + Math.cos(spin) * r * 0.8, yy + Math.sin(spin) * r * 0.8); g.stroke(); }
    }
    // skirts that lead the product onto the belt; the belt scale with its lamp
    function chute(sim) {
      spr('coneChute', -640, 820, 640, 1020, () => { const g = ctx; for (const s of [-1, 1]) painted(g, mir([[566, 830], [600, 830], [470, 966], [470, 992], [440, 992], [440, 958]], s), [98, 100, 102], 1, 0.25); }, { light: 0.6, rimA: 0.5 });
      const g = ctx, x = CG.SCALE; g.fillStyle = '#2b2e33'; g.fillRect(x - 26, CG.BELT_Y + 40, 52, 40); g.fillStyle = sim.tphOut > 5 ? '#9be36a' : '#4c5a44'; g.fillRect(x - 17, CG.BELT_Y + 49, 34, 15);
    }
    function feedBack(g, sim) {
      const y = CG.FEED_Y, x1 = CG.FEED_X; for (const x of [-860, -640]) { beam(g, x, y + 60, x - 14, x < -800 ? 1130 : 840, 30); } beam(g, -650, 720, -866, 140, 14); beam(g, -650, 140, -866, -440, 14);
      const c = g.createLinearGradient(0, y + 30, 0, y + 92); c.addColorStop(0, '#a0a6ac'); c.addColorStop(0.15, '#666b72'); c.addColorStop(1, '#34373c'); g.fillStyle = c; g.fillRect(-1300, y + 34, 1300 + x1 - 34, 56); g.fillStyle = 'rgba(6,8,16,.5)'; for (let x = -1290; x < x1 - 70; x += 74) { pathOf(g, [[x + 8, y + 82], [x + 34, y + 44], [x + 60, y + 82]]); g.fill(); }
      railing(g, -1300, x1 - 150, y - 6, 118);
    }
    function feed(sim, run) {
      const g = ctx, y = CG.FEED_Y, x1 = CG.FEED_X; if (seen.y0 > y + 120) return; idlers(g, -1240, x1 - 60, y + 26, 118, run / 11); rubber(g, -1300, y, x1, y, run);
      g.fillStyle = '#3a3d41'; g.beginPath(); g.arc(x1 - 2, y + 24, 24, 0, TAU); g.fill(); g.strokeStyle = '#8b9096'; g.lineWidth = 3; g.beginPath(); const a = run / 24; g.moveTo(x1 - 2 - Math.cos(a) * 20, y + 24 - Math.sin(a) * 20); g.lineTo(x1 - 2 + Math.cos(a) * 20, y + 24 + Math.sin(a) * 20); g.stroke();
      spr('coneFeedPlate', -330, -930, 220, -540, () => { const g = ctx; painted(g, [[96, -900], [132, -900], [106, -560], [70, -560]], [104, 106, 106], 1, 0.25); beam(g, 126, -880, -290, -904, 20); beam(g, -290, -904, -306, -640, 22); for (const y of [-850, -760, -670]) bolt(g, 112 - (y + 850) * 0.07, y, 7); }, { light: 0.8 });
    }
    function level(sim) {   // the ultrasonic eye over the hopper
      const g = ctx, x = 236, y = -640; g.strokeStyle = '#5b6067'; g.lineWidth = 10; g.beginPath(); g.moveTo(118, -780); g.lineTo(x, -780); g.lineTo(x, y); g.stroke(); g.fillStyle = '#e2ac22'; g.fillRect(x - 18, y, 36, 34); g.fillStyle = sim.set.auto ? '#8ff07a' : '#50564c'; g.beginPath(); g.arc(x, y + 14, 6, 0, TAU); g.fill();
    }
    function plate(sim) {
      const g = ctx, T = sim.tier; spr('conePlate' + T.id, 552, 866, 706, 996, () => { const g = ctx, f = '"Barlow Condensed", "Arial Narrow", sans-serif', put = (t, b, z, y) => { g.font = `${b} ${z}px ${f}`; const w = g.measureText(t).width; if (w > 126) g.font = `${b} ${z * 126 / w}px ${f}`; g.fillText(t, 565, y); }; g.fillStyle = '#d6cfbe'; g.fillRect(556, 876, 144, 108); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(560, 880, 136, 100); g.fillStyle = '#2a2721'; g.textAlign = 'left';
        put(T.name.toUpperCase(), 700, 26, 905); put(I18N.t(`${T.kw} kW · ${(T.kg / 1000).toFixed(T.kg < 1e4 ? 1 : 0)} t`), 600, 19, 927); put(I18N.t(`${T.css[0]}–${T.css[1]} mm`), 600, 19, 948); }, { light: 0 });
      const n = Math.ceil((1 - sim.wear) * 5 - 0.001); for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? n > 2 ? '#5f9e3e' : n > 1 ? '#d99a1c' : '#c93a22' : '#a29c8e'; g.fillRect(566 + i * 25, 958, 21, 13); }   // what is left of the liners
    }
    // the pry bar: its tip in the gap between the slab and the bowl; as the work goes on it leans over and lifts the slab
    function pry(sim) {
      const S = sim.slab; if (!S || S.ph !== 'jam' || !(S.push > 0.04) && !(S.down > 0)) return; const b = S.b, k = S.s ? 1 : -1, c = Math.cos(b.a), s = Math.sin(b.a), x = b.x + k * 112 * c - 16 * s, y = b.y + k * 112 * s + 20 * c, a = -k * (0.1 + 0.62 * clamp(S.work, 0, 1) + 0.03 * Math.sin(sim.time * 34));
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); plantSpr('conePry', -30, -400, 30, 20, () => { const g = ctx; g.lineJoin = 'round'; cyl(g, -8, -392, 16, 372, [150, 156, 164]); pathOf(g, [[-8, -24], [8, -24], [5, 14], [-2, 16]]); g.fillStyle = '#c9cdd1'; g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#e8b01c'; g.fillRect(-10, -396, 20, 110); g.fillStyle = 'rgba(20,14,4,.4)'; g.fillRect(3, -396, 7, 110); g.fillStyle = '#1b1b1b'; g.fillRect(-10, -300, 20, 8); }, { light: 0.4 }); ctx.restore();
    }
    // steel in the feed must be seen at once: drawn over the dust, with an orange edge
    function steelMark(sim, b, L, P) {
      drawRock(b, L, P.weather); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); pathOf(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,140,30,${0.65 + 0.35 * Math.sin(sim.time * 12)})`; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
    }
    function dyn(sim, P, o = {}) {
      const L = P.L, run = sim.time * sim.beltV; sim._run = (sim._run || 0) + P.dt * (sim.m.feedV ? sim.feedV : 0); restReady(sim);
      if (sim.below) o = Object.assign({}, o, { product: false }); if (o.product !== false) { for (const p of sim.heap.l) restOne(p); product(sim, run); }
      gears(sim); bowlBack(sim);
      const all = sim.rocks, fly = sim.fly; ctx.save(); drawRockShadows({ rocks: all.filter(b => b.y > -560) }, L); ctx.restore();
      if (o.feed !== false) feed(sim, sim._run);
      for (const b of fly) drawRock(b, L, P.weather); for (const b of all) drawRock(b, L, P.weather); drawGrains(sim.parts, L); if (o.fx) o.fx();
      for (const b of all) if (b.rock.steel) steelMark(sim, b, L, P);
      head(sim); bowlFront(sim); frameFront(sim); drive(sim); if (sim.below) { lowChute(); lowDyn(sim); } if (o.product !== false) chute(sim); if (o.feed !== false) level(sim); if (o.plate !== false) plate(sim); pry(sim); const J = sim.jam; if (J) { plantMark(J.b, sim.time, 5); plantCall(J, 'bar', sim.time); }
    }
    return { near, lowRoom, motor, backPic, dyn, productBack, feedBack, spr };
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
  ConeSim.prototype.near = function (g, C) { void C; swapCtx(g, () => { if (this.below) { ctx.fillStyle = '#4a443d'; ctx.fillRect(-9000, 1180, 18000, 6000); plantNear('coneNearT', -930, 830, 1040, 2330, () => { ConeArt.lowRoom(this); ConeArt.motor(ctx, this); }); } else plantNear('coneNear', -1720, -900, 1200, 1240, () => ConeArt.near(ctx, this)); ConeArt.backPic(this); plantNear(this.below ? 'coneNear3' : 'coneNear2', -1720, -900, 520, 1200, () => { ConeArt.feedBack(ctx, this); if (!this.below) ConeArt.productBack(ctx, this); }); }); };
  ConeSim.prototype.paint = function (P) {
    sweepSprites({ rocks: this.rocks.concat(this.fly) }, P.dt);
    P.at(0, 0, 1, () => { plantFx(this, this.mmpx / 1.2 * 0.5 + 0.5); ConeArt.dyn(this, P, { fx() { drawFxFront(P.L, P.dt); drawDust(P.L, P.dt); } }); });
  };
  PlantKit = { frame: plantFrame, get W() { return W; }, get H() { return H; } };
