/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* gyratory_draw.js — the primary gyratory and its dump station (gyratory.js), cut through the middle. A piece of render.js like
   plant_draw.js, which has the helpers (plantSpr, cutFace, liner, plantBolt, drawGrains, dust). Painted = the machine's outside,
   red = cast steel sawn through, grey = concrete sawn through, bright = steel the stones have ground. */
  const GyrArt = (() => {
    const lin = plin, WARM = [255, 238, 200], COOL = [14, 20, 44], RED = [150, 62, 48], CON = [168, 160, 147], IRON = [96, 102, 112];
    const seg = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    // ---------- materials in both looks ----------
    const cast = (g, P, col, w = 10) => { if (Look.on) LookM.slab(g, P, LookM.rich(col), { w }); else painted(g, P, col, 1, 0.05); };
    const box = (g, x, y, w, h, col, k) => cast(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col, k);
    // many small ellipses of one colour in one path
    const blobs = (g, n, f) => { g.beginPath(); for (let i = 0; i < n; i++) { const [x, y, a, b, t] = f(i); g.moveTo(x + Math.cos(t) * a, y + Math.sin(t) * a); g.ellipse(x, y, a, b, t, 0, TAU); } g.fill(); };
    // concrete cut through: aggregate in it, reinforcement bars seen from the end
    function conCut(g, P, sd = 1) {
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), N = makeNoise(61 + sd); pathOf(g, P); g.fillStyle = lin(g, x0, y0, x0 + (x1 - x0) * 0.4, y1, [0, '#bdb5a6'], [0.4, '#9a9388'], [1, '#6d6964']); g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      const n = Math.min(260, (x1 - x0) * (y1 - y0) / 1200); for (const c of ['rgba(70,66,64,.4)', 'rgba(226,220,208,.4)', 'rgba(120,110,100,.45)']) { g.fillStyle = c; blobs(g, n, () => { const r = 2 + N.r() * N.r() * 9; return [x0 + N.r() * (x1 - x0), y0 + N.r() * (y1 - y0), r, r * 0.72, N.r() * 3]; }); }
      g.restore(); g.save(); pathOf(g, P); g.clip(); g.strokeStyle = 'rgba(20,18,22,.35)'; g.lineWidth = 14; pathOf(g, P); g.stroke(); g.restore(); pathOf(g, P); g.strokeStyle = 'rgba(24,22,26,.8)'; g.lineWidth = 2.5; g.stroke();
    }
    const rebar = (g, x0, y0, x1, y1, step) => { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(l / step); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; g.fillStyle = '#2b2422'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.fillStyle = '#a5684a'; g.beginPath(); g.arc(x - 0.8, y - 1, 4, 0, TAU); g.fill(); } };
    // rubbed steel plates bolted side by side on a sloping wall; a: top, b: bottom of the face, n: thickness to the outside
    function plates(g, a, b, n, k, sd) { const N = makeNoise(sd); for (let i = 0; i < k; i++) { const p = seg(a, b, i / k), q = seg(a, b, (i + 1) / k), P = [p, q, [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]; cast(g, P, mixc(IRON, WARM, 0.08 + N.r() * 0.1), 6); const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; g.strokeStyle = 'rgba(244,242,234,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(...seg(p, q, 0.03)); g.lineTo(...seg(p, q, 0.97)); g.stroke(); void l; plantBolt(g, (p[0] + q[0]) / 2 + n[0] * 0.55, (p[1] + q[1]) / 2 + n[1] * 0.55, 7); } }

    // ============================================================ what stands still behind (part of the cached scene)
    // Each part is a picture of its own (plantNear); beyond them the ground and the wall go on as plain colour
    const TOP = GG.TOP, GY0 = GG.GROUND, LR = GG.LRIM, RR = GG.RIM, XL = LR[0] - 260, XR = RR[0] + 250, BOT = 2130;
    function near(g, sim) {
      swapCtx(g, () => { const g = ctx;
        g.fillStyle = lin(g, 0, GY0, 0, BOT + 500, [0, '#6b5a47'], [0.08, '#5a4c3d'], [0.2, '#504a44'], [0.6, '#3d3b3c'], [1, '#2a292d']); g.fillRect(-9000, GY0, 18000, 6000); g.fillStyle = lin(g, 0, TOP, 0, GY0, [0, '#a59d90'], [0.5, '#8a837a'], [1, '#6e6963']); g.fillRect(-9000, TOP + 4, XL + 9000, GY0 - TOP - 4);
        plantNear('gyrN1', -2760, GY0 - 4, 1960, 2960, groundArt); plantNear('gyrN2', -2760, TOP - 14, XL + 4, GY0 + 2, rampArt); plantNear('gyrN3', -1000, -80, 1180, GY0 + 130, () => houseArt(sim)); if (sim.below) plantNear('gyrN4t', -760, GY0 - 10, 1430, 2970, lowRoom); else plantNear('gyrN4', -760, GY0 - 10, 2700, BOT + 110, underRoom); plantNear('gyrN5', XL - 10, -1100, XR + 480, 1280, wallsArt);
        plantNear('gyrHopper', -1010, -1130, 1130, 60, hopperFar, { light: 0.5, rimA: 0.4 }); plantNear('gyrBack', -700, -330, 700, 1240, () => back(sim), { light: 0.4, rimA: 0.35 });
      });
    }
    // the ground cut open: soil on top, then rock with its layers and cracks
    function groundArt() {
      const g = ctx, gy = GY0, N = makeNoise(23), H = 1830; g.fillStyle = lin(g, 0, gy, 0, BOT + 500, [0, '#77654e'], [0.08, '#5f5040'], [0.2, '#565049'], [0.6, '#403e3f'], [1, '#2a292d']); g.fillRect(-2760, gy, 4720, H); g.fillStyle = pat('noise'); g.fillRect(-2760, gy, 4720, H);
      for (const [n, c, a, b, q0, q1, k] of [[60, 'rgba(168,150,124,.5)', 0, 0.07, 5, 16, 0.7], [330, 'rgba(170,164,158,.1)', 0.07, 1, 14, 52, 0.32], [330, 'rgba(10,10,16,.2)', 0.07, 1, 14, 52, 0.32]]) { g.fillStyle = c; blobs(g, n, () => { const q = q0 + N.r() * q1; return [-2760 + N.r() * 4720, gy + 24 + lerp(a, b, N.r()) * H, q, q * k, (N.r() - 0.5) * 0.5]; }); }
      for (let r = 0; r < 7; r++) { let x = -2760, y = gy + 260 + r * 230 + N.r() * 60; g.strokeStyle = r % 2 ? 'rgba(190,180,168,.09)' : 'rgba(8,8,14,.24)'; g.lineWidth = 10 + N.r() * 26; g.beginPath(); g.moveTo(x, y); while (x < 1960) { x += 130; y += (N.r() - 0.47) * 40; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(8,8,14,.4)'; for (let i = 0; i < 26; i++) { let x = -2760 + N.r() * 4700, y = gy + 190 + N.r() * 1500; g.lineWidth = 2.5 + N.r() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += 40 + N.r() * 80; y += (N.r() - 0.4) * 70; g.lineTo(x, y); } g.stroke(); }
      g.fillStyle = lin(g, 0, gy + H - 420, 0, gy + H - 4, [0, 'rgba(42,41,45,0)'], [1, 'rgb(42,41,45)']); g.fillRect(-2760, gy + H - 420, 4720, 420);
    }
    // the ramp the trucks come on: a wall of concrete panels with the fill behind it
    function rampArt() {
      const g = ctx, gy = GY0, T = TOP, x0 = -2760, xl = XL, N = makeNoise(24); g.fillStyle = lin(g, 0, T, 0, gy, [0, '#b1a99b'], [0.5, '#918a80'], [1, '#6e6963']); g.fillRect(x0, T + 34, xl - x0 + 4, gy - T - 34); g.fillStyle = pat('noise'); g.fillRect(x0, T + 34, xl - x0, gy - T);
      const w = 300, h = 300; for (let r = 0, y = T + 44; y < gy; y += h, r++) for (let x = xl - (r % 2 ? w / 2 : 0) + (r % 2 ? w : 0); x > x0; x -= w) { const v = 0.05 + N.r() * 0.1, y1 = Math.min(y + h, gy); g.fillStyle = N.r() < 0.5 ? `rgba(255,248,232,${v})` : `rgba(20,20,34,${v})`; g.fillRect(x - w, y, w, y1 - y); g.fillStyle = 'rgba(18,18,26,.6)'; g.fillRect(x - w, y1 - 7, w, 7); g.fillRect(x - 6, y, 6, y1 - y); g.fillStyle = 'rgba(255,250,234,.38)'; g.fillRect(x - w, y, w, 5); g.fillRect(x - w, y, 4, y1 - y); if (N.r() < 0.5) { g.fillStyle = lin(g, 0, y, 0, y + 200, [0, 'rgba(56,46,40,.3)'], [1, 'rgba(56,46,40,0)']); g.fillRect(x - w + 30 + N.r() * 200, y, 8 + N.r() * 26, 200); } }
      g.fillStyle = lin(g, 0, T - 6, 0, T + 44, [0, '#a8977c'], [0.3, '#8b7a61'], [1, '#54493c']); g.fillRect(x0, T - 2, xl - x0 + 4, 46); g.fillStyle = 'rgba(255,240,206,.45)'; g.fillRect(x0, T - 2, xl - x0, 5); for (let i = 0; i < 200; i++) { const x = x0 + N.r() * (xl - x0), q = 3 + N.r() * 7; g.fillStyle = i % 2 ? 'rgba(200,186,160,.7)' : 'rgba(60,52,44,.6)'; g.fillRect(x, T + N.r() * 26, q * 1.5, q); }
      g.fillStyle = lin(g, 0, gy - 220, 0, gy, [0, 'rgba(150,128,98,0)'], [1, 'rgba(150,128,98,.45)']); g.fillRect(x0, gy - 220, xl - x0, 220);
    }
    // the concrete house round the crusher: rear wall, lamps, walkways, the motor
    function houseArt(sim) {
      const g = ctx, gy = GY0, xl = XL, xr = XR, x0 = xl + 90, x1 = xr - 90; g.fillStyle = '#23242a'; g.fillRect(xl, -60, xr - xl, gy + 120);
      if (Look.on) Look.concrete(g, x0, x1, -60, gy + 60); else { g.fillStyle = '#8f897f'; g.fillRect(x0, -60, x1 - x0, gy + 120); } g.fillStyle = lin(g, 0, -60, 0, gy + 60, [0, 'rgba(8,10,20,.5)'], [0.3, 'rgba(8,10,20,.42)'], [1, 'rgba(8,10,20,.78)']); g.fillRect(x0, -60, x1 - x0, gy + 120);
      for (const [x, y] of [[-770, 330], [860, 330]]) { const q = g.createRadialGradient(x, y + 30, 6, x, y + 90, 330); q.addColorStop(0, 'rgba(255,222,150,.5)'); q.addColorStop(1, 'rgba(255,222,150,0)'); g.fillStyle = q; g.fillRect(x - 330, y - 240, 660, 700); g.fillStyle = '#2a2c30'; g.fillRect(x - 40, y - 14, 80, 16); g.fillStyle = '#fff3cf'; g.fillRect(x - 32, y + 2, 64, 13); }
      for (const s of [-1, 1]) { const a = s > 0 ? 640 : xl + 90, b = s > 0 ? xr - 90 : -640; g.fillStyle = lin(g, 0, 700, 0, 738, [0, '#a6adb5'], [0.2, '#686e77'], [1, '#2b2e35']); g.fillRect(a, 706, b - a, 26); g.fillStyle = 'rgba(8,10,18,.6)'; for (let x = a + 10; x < b; x += 18) g.fillRect(x, 709, 7, 8); railing(g, a + 10, b - 10, 706, 170); beam(g, (a + b) / 2, 732, (a + b) / 2, gy + 58, 34, IRON); }
      motor(g, sim); nameplate(g, sim);
    }
    // under the crusher: the room of the apron feeder and the tunnel of the belt
    function underRoom() {
      const g = ctx, gy = GY0, bot = BOT, x0 = -640, x1 = 2700; g.fillStyle = lin(g, 0, 1180, 0, bot, [0, '#17181e'], [0.5, '#30313a'], [1, '#3b3a3e']); g.fillRect(x0, 1180, 1420, bot - 1180); g.fillRect(700, 1400, x1 - 700, bot - 1400); if (Look.on) { g.save(); g.globalAlpha = 0.32; Look.concrete(g, x0, 780, 1200, bot); Look.concrete(g, 780, x1, 1420, bot); g.restore(); }
      for (const x of [820, 1560, 2300]) { const y = 1452, q = g.createRadialGradient(x, y + 20, 6, x, y + 100, 420); q.addColorStop(0, 'rgba(255,222,150,.42)'); q.addColorStop(1, 'rgba(255,222,150,0)'); g.fillStyle = q; g.fillRect(x - 420, y - 20, 840, 540); g.fillStyle = '#fff3cf'; g.fillRect(x - 40, y, 80, 12); g.fillStyle = '#2a2c30'; g.fillRect(x - 48, y - 12, 96, 13); }
      conCut(g, [[x0 - 90, gy], [x0 + 20, gy], [x0 + 20, bot], [x1, bot], [x1, bot + 100], [x0 - 90, bot + 100]], 3); conCut(g, [[690, gy + 40], [800, gy + 40], [800, 1330], [x1, 1330], [x1, 1420], [690, 1420]], 4); rebar(g, x0 - 60, gy + 60, x0 - 60, bot, 130); rebar(g, x0 + 90, bot + 66, x1 - 700, bot + 66, 130);
      const [a, b] = GG.APRON, [c, d] = GG.BELT; for (const x of [-250, 60, 420]) { beam(g, x, a[1] + 70, x, bot, 30, IRON); g.fillStyle = '#6d7178'; g.fillRect(x - 34, bot - 12, 68, 12); } g.fillStyle = lin(g, 0, a[1] + 46, 0, a[1] + 84, [0, '#d8a42a'], [0.4, '#b67f14'], [1, '#5c3d08']); g.fillRect(a[0] - 40, a[1] + 48, b[0] - a[0] + 60, 32);
      for (const k of [0.1, 0.4, 0.7, 0.98]) { const x = lerp(c[0], d[0], k), y = lerp(c[1], d[1], k); beam(g, x, y + 40, x, bot, 22, IRON); } beam(g, c[0] - 40, c[1] + 48, d[0] + 900, lerp(c[1], d[1], 1 + 900 / (d[0] - c[0])) + 40, 26, [110, 116, 124]);
    }
    // over the sizer: the apron ends above an opening in the floor, a chute, and that machine's hopper in the room below
    const SZP = [206, 122, 24], SZ = { x: 690, y: 2500, R: 92 };
    function lowRoom() {
      const g = ctx, gy = GY0, bot = BOT, x0 = -640, x1 = 1300, b2 = 2960; g.fillStyle = lin(g, 0, 1180, 0, bot, [0, '#17181e'], [0.5, '#30313a'], [1, '#3b3a3e']); g.fillRect(x0, 1180, x1 - x0, bot - 1180); g.fillStyle = lin(g, 0, bot, 0, b2, [0, '#1b1c22'], [1, '#34343a']); g.fillRect(x0, bot, x1 - x0, b2 - bot); if (Look.on) { g.save(); g.globalAlpha = 0.34; Look.concrete(g, x0, x1, 1200, bot); Look.concrete(g, x0, x1, bot + 60, b2); g.restore(); }
      for (const [x, y] of [[-420, 1452], [1010, 1452], [60, 2262], [1080, 2262]]) { const q = g.createRadialGradient(x, y + 20, 6, x, y + 100, 420); q.addColorStop(0, 'rgba(255,222,150,.42)'); q.addColorStop(1, 'rgba(255,222,150,0)'); g.fillStyle = q; g.fillRect(x - 420, y - 20, 840, 540); g.fillStyle = '#fff3cf'; g.fillRect(x - 40, y, 80, 12); g.fillStyle = '#2a2c30'; g.fillRect(x - 48, y - 12, 96, 13); }
      const [a, b] = GG.APRON; for (const x of [-250, 60, 420]) { beam(g, x, a[1] + 70, x, bot, 30, IRON); g.fillStyle = '#6d7178'; g.fillRect(x - 34, bot - 12, 68, 12); } g.fillStyle = lin(g, 0, a[1] + 46, 0, a[1] + 84, [0, '#d8a42a'], [0.4, '#b67f14'], [1, '#5c3d08']); g.fillRect(a[0] - 40, a[1] + 48, b[0] - a[0] + 60, 32);
      // walls and the floor between the storeys, cut
      conCut(g, [[x0 - 110, gy], [x0 + 20, gy], [x0 + 20, b2], [x0 - 110, b2]], 3); conCut(g, [[690, gy + 40], [x1 + 120, gy + 40], [x1 + 120, b2], [x1, b2], [x1, 1330], [690, 1330]], 4); conCut(g, [[x0 + 20, bot], [470, bot], [470, bot + 74], [x0 + 20, bot + 74]], 5); conCut(g, [[910, bot], [x1, bot], [x1, bot + 74], [910, bot + 74]], 6); rebar(g, x0 + 60, bot + 52, 450, bot + 52, 90); rebar(g, x0 - 80, gy + 60, x0 - 80, b2 - 40, 130); hazard(g, 440, bot - 14, 60, 14, 14); hazard(g, 880, bot - 14, 60, 14, 14); railing(g, 940, x1 - 20, bot, 150);
      g.fillStyle = 'rgba(4,6,14,.55)'; g.fillRect(x0 + 20, bot + 74, x1 - x0 - 20, 30);
      // the sizer: rear wall of its hopper, frame, drive
      const [cx, cy] = [SZ.x, SZ.y]; pkCheek(g, [[430, 2290], [950, 2290], [900, cy + 60], [480, cy + 60]], 2290, cy + 60, { s: 1.3, dark: 0.1, sun: false }); cyl(g, 980, cy - 62, 210, 130, [44, 104, 172], false); cyl(g, 1186, cy - 70, 40, 146, [34, 78, 132], false); g.fillStyle = 'rgba(8,12,24,.34)'; for (let i = 0; i < 10; i++) g.fillRect(1000 + i * 17, cy - 56, 6, 118); cyl(g, 936, cy - 30, 50, 60, [150, 154, 160], false);
      conCut(g, [[x0 - 110, 2876], [x1 + 120, 2876], [x1 + 120, b2], [x0 - 110, b2]], 7); box(g, 330, 2822, 720, 56, IRON, 8); g.fillStyle = '#0c0d12'; g.fillRect(470, cy + 40, 440, 290);
    }
    function lowFront() {   // the near sides: the chute through the floor, hopper and frame of the sizer
      const g = ctx, cy = SZ.y; for (const s of [-1, 1]) { const m = (P) => P.map(([x, y]) => [SZ.x + s * x, y]); pkCast(g, m([[196, 2070], [226, 2070], [226, 2230], [196, 2230]]), [104, 106, 110], { w: 6 });
        pkCast(g, m([[262, 2280], [300, 2280], [252, cy - 90], [216, cy - 90]]), [104, 106, 110], { w: 7 }); pkCast(g, m([[200, cy - 96], [420, cy - 96], [420, cy + 260], [330, cy + 330], [200, cy + 330]]), SZP, { w: 14, rust: 0.05, d: 22, pockets: [m([[236, cy - 58], [384, cy - 58], [384, cy + 66], [236, cy + 66]]), m([[236, cy + 100], [384, cy + 100], [384, cy + 236], [320, cy + 280], [236, cy + 280]])], bolts: [[216, -76], [402, -76], [402, 84], [216, 84]].map(([x, y]) => [SZ.x + s * x, cy + y, 11]) }); }
      const f = '"Barlow Condensed", "Arial Narrow", sans-serif'; g.fillStyle = '#2a2721'; g.font = `700 58px ${f}`; g.textAlign = 'center'; void f;
    }
    function lowDyn(sim) {   // its two toothed shafts, slowly turning towards each other
      if (seen.y1 < 2300) return; const g = ctx, a = sim.time * 1.5; for (const s of [-1, 1]) { g.save(); g.translate(SZ.x + s * 112, SZ.y); g.rotate(-s * a); plantSpr('gyrTeeth', -112, -112, 112, 112, () => { const g = ctx, P = []; for (let i = 0; i < 6; i++) for (const [q, r] of [[0, 78], [0.34, 106], [0.62, 104], [0.8, 74]]) { const t = (i + q) / 6 * TAU; P.push([Math.cos(t) * r, Math.sin(t) * r]); } cast(g, P, [126, 130, 138], 9); g.fillStyle = '#2d3036'; g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fill(); g.fillStyle = '#c3c7cb'; g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.fill(); }, { light: 0 }); g.restore(); }
    }
    // the front of the house: walls sawn through, and the blocks the crusher stands on
    function wallsArt() {
      const g = ctx, T = TOP, gy = GY0, L = LR, R = RR, xl = XL, xr = XR, TH = GG.THROAT; conCut(g, [[L[0] - 24, T + 4], [xl, T + 4], [xl, gy + 60], [xl + 90, gy + 60], [xl + 90, 60], [-660, 60], [-660, TH[1] - 8], [-TH[0] - 24, TH[1] - 8], [L[0] - 24, L[1]]], 5); conCut(g, [[R[0] + 40, -1080], [xr, -1080], [xr, gy + 60], [xr - 90, gy + 60], [xr - 90, 60], [660, 60], [660, TH[1] - 8], [TH[0] + 24, TH[1] - 8], [R[0] + 24, R[1]]], 6);
      rebar(g, xl + 34, T + 60, xl + 34, gy, 120); rebar(g, xr - 30, -1040, xr - 30, gy, 120); rebar(g, xl + 80, 26, -700, 26, 60); rebar(g, 700, 26, xr - 100, 26, 60);
      for (const s of [-1, 1]) conCut(g, mir([[500, 1174], [s > 0 ? 780 : 640, 1174], [s > 0 ? 780 : 640, 1262], [524, 1262]], s), 8 + s);
      cabin(g);
    }
    function nameplate(g, sim) {
      const T = sim.tier, f = '"Barlow Condensed", "Arial Narrow", sans-serif', put = (t, b, z, y) => { g.font = `${b} ${z}px ${f}`; const w = g.measureText(t).width; if (w > 292) g.font = `${b} ${z * 292 / w}px ${f}`; g.fillText(t, 696, y); }; g.fillStyle = '#d6cfbe'; g.fillRect(676, 104, 326, 142); g.strokeStyle = '#3a372f'; g.lineWidth = 3; g.strokeRect(682, 110, 314, 130); g.fillStyle = '#2a2721'; g.textAlign = 'left'; put(T.name.toUpperCase(), 700, 46, 156); put(I18N.t(`${T.kw} kW · ${T.kg / 1000} t`), 600, 31, 192); put(I18N.t('Setting') + ' ' + I18N.t(`${T.css[0]}–${T.css[1]} mm`), 600, 31, 226);
    }
    function motor(g, sim) {
      const x = 800, y = 920; void sim; conCut(g, [[700, 1062], [xR() - 92, 1062], [xR() - 92, 1190], [700, 1190]], 2); cyl(g, 560, y + 34, 150, 44, [150, 154, 160], false); box(g, 690, y + 8, 46, 96, [206, 160, 30], 6); g.fillStyle = 'rgba(4,7,18,.5)'; g.fillRect(x - 40, 1056, 220, 9);
      cyl(g, x - 50, y, 176, 116, [44, 104, 172], false); g.fillStyle = 'rgba(8,12,24,.36)'; for (let i = 0; i < 10; i++) g.fillRect(x - 34 + i * 15, y + 5, 5, 106); cyl(g, x + 126, y - 8, 34, 132, [34, 78, 132], false); box(g, x - 10, y - 32, 72, 34, [44, 104, 172], 5); box(g, x - 46, 1036, 40, 26, IRON, 4); box(g, x + 90, 1036, 40, 26, IRON, 4);
    }
    const xR = () => GG.RIM[0] + 250;
    // the operator's cabin on the far side of the hopper
    function cabin(g) {
      const x = GG.RIM[0] + 190, y = -1080; beam(g, x - 40, y, x - 40, y - 60, 26, IRON); beam(g, x + 260, y - 60, x + 260, GG.GROUND, 34, IRON); g.fillStyle = 'rgba(4,7,18,.3)'; g.fillRect(x - 60, y - 60, 390, 16); box(g, x - 70, y - 76, 400, 20, IRON, 5); box(g, x - 60, y - 400, 360, 326, [226, 222, 210], 12); g.fillStyle = lin(g, x - 50, y - 380, x + 120, y - 170, [0, '#cfe4ee'], [0.45, '#6f97ab'], [0.5, '#a9c8d6'], [1, '#2d4654']); g.fillRect(x - 46, y - 372, 200, 190); g.fillRect(x + 176, y - 372, 96, 270); g.strokeStyle = '#2c3036'; g.lineWidth = 7; g.strokeRect(x - 46, y - 372, 200, 190); g.strokeRect(x + 176, y - 372, 96, 270); box(g, x - 84, y - 424, 408, 30, [206, 122, 34], 6); railing(g, x + 300, x + 420, y - 76, 150);
    }
    // the hopper's far wall: worn plates in rows, and the concrete lip above
    function hopperFar() {
      const g = ctx, L = GG.LRIM, R = GG.RIM, T = GG.THROAT, P = [[L[0] - 8, L[1] - 90], [R[0] + 20, L[1] - 90], [R[0] + 8, R[1]], [T[0] + 10, T[1] + 10], [-T[0] - 10, T[1] + 10], [L[0] - 8, L[1]]]; pkCheek(g, P, L[1] - 90, T[1] + 10, { s: 1.5, dark: 0.04 });
      box(g, L[0] - 20, L[1] - 104, R[0] - L[0] + 60, 26, CON, 7); railing(g, -560, R[0] - 20, L[1] - 104, 150);
    }
    // the far half of the shells and concaves, the rear spider arm, the arms that carry the eccentric
    function back(sim) {
      const g = ctx, p = sim.tier.paint[0], B = sim.bowlP, T = GG.THROAT, W = GG.W, prof = [[T[0], T[1] - 8], B[3], B[2], B[1], B[0]], P = [...prof, ...prof.slice().reverse().map(([x, y]) => [-x, y])];
      // outside of the shells behind the cut: painted, with ribs
      for (const s of [-1, 1]) { pkCast(g, mir([[470, -56], [640, -56], [640, 14], [604, 26], [566, 300], [560, 722], [470, 722]], s), p, { rust: sim.tier.rust, d: 18, pockets: [[[488, 336], [540, 336], [536, 500], [488, 500]], [[488, 526], [536, 526], [534, 690], [488, 690]]].map(P => mir(P, s)) }); }
      // the ring of concaves, seen from inside
      pkCheek(g, P, T[1] - 8, B[0][1], { s: 1.35, dark: 0.12, sun: false });
      // the arm of the spider behind the stones: an arch from rim to rim over the shaft
      const arm = [[-T[0] - 26, -78], [-T[0] + 40, -120], [-190, -300], [190, -300], [T[0] - 40, -120], [T[0] + 26, -78], [T[0] + 10, 12], [T[0] - 60, 6], [170, -150], [-170, -150], [-T[0] + 60, 6], [-T[0] - 10, 12]]; pkCast(g, arm, mixc(p, [16, 20, 34], 0.3), { w: 14 }); g.fillStyle = 'rgba(8,10,20,.34)'; pathOf(g, [[-T[0] + 66, -84], [-196, -252], [196, -252], [T[0] - 66, -84], [T[0] - 84, -48], [180, -200], [-180, -200], [-T[0] + 84, -48]]); g.fill(); for (const s of [-1, 1]) for (const x of [T[0] - 12, T[0] - 66]) plantBolt(g, s * x, x > T[0] - 30 ? -56 : -42, 10);
      // bottom shell, far half: a drum with wear plates
      pkCheek(g, [[-W - 14, 716], [W + 14, 716], [W + 14, 1186], [-W - 14, 1186]], 716, 1186, { s: 1.35, dark: 0.42, sun: false });
      g.fillStyle = lin(g, 0, 716, 0, 1186, [0, 'rgba(4,6,14,.72)'], [0.4, 'rgba(4,6,14,.2)'], [1, 'rgba(4,6,14,.55)']); g.fillRect(-W - 14, 716, W * 2 + 28, 470);
      for (const s of [-1, 1]) { pkCast(g, mir([[150, 880], [W + 12, 856], [W + 12, 1010], [150, 1064]], s), mixc(p, [12, 16, 30], 0.42), { d: 18, pockets: [mir([[232, 908], [336, 902], [336, 988], [232, 1002]], s), mir([[358, 900], [W - 20, 894], [W - 20, 972], [358, 984]], s)] }); }
      cyl(g, 214, 954, W - 180, 84, mixc(p, [40, 42, 50], 0.3), false); for (const x of [300, 430]) { g.fillStyle = 'rgba(6,8,16,.4)'; g.fillRect(x, 950, 12, 92); }
      // the hub that holds the eccentric, sawn through, and the cylinder under it
      for (const s of [-1, 1]) { pkCast(g, mir([[136, 768], [196, 768], [214, 860], [214, 1070], [136, 1070]], s), mixc(p, [20, 24, 36], 0.14), { rust: 0.08 }); pkRed(g, [[136, 770], [136, 1070]].map(([x, y]) => [s * x, y]), s > 0 ? -26 : 26); for (const y of [880, 960, 1036]) plantBolt(g, s * 188, y, 9); g.fillStyle = '#c08f3f'; g.fillRect(s > 0 ? 124 : -136, 768, 12, 250); g.fillStyle = 'rgba(255,238,196,.5)'; g.fillRect(s > 0 ? 124 : -136, 768, 3, 250); }
      g.fillStyle = '#0b0c10'; g.fillRect(-124, 770, 248, 300); for (const s of [-1, 1]) { pkCast(g, mir([[92, 1070], [214, 1070], [200, 1108], [146, 1116], [146, 1236], [92, 1236]], s), mixc(p, [20, 24, 36], 0.14), { rust: 0.08 }); pkRed(g, [[92, 1072], [92, 1236]].map(([x, y]) => [s * x, y]), s > 0 ? -20 : 20); plantBolt(g, s * 186, 1084, 8); } g.fillStyle = '#1a1c22'; g.fillRect(-92, 1070, 184, 166);
    }

    // ============================================================ moving parts
    // the mantle on its shaft: one picture, turned about the bearing in the spider and moved by the piston
    const M = GG.M, IN = [[58, 6], [86, 252], [136, 512], [214, 694], [216, GG.SKIRT - 2]];
    function mantleArt(wear = 0, paint = GYR.paint[0]) {
      const g = ctx;
      cyl(g, -62, -300, 124, 1322, [158, 163, 170]); g.fillStyle = 'rgba(20,24,34,.25)'; for (let y = 800; y < 1010; y += 22) g.fillRect(-62, y, 124, 2); g.fillStyle = lin(g, 0, 560, 0, 800, [0, 'rgba(6,8,16,.7)'], [1, 'rgba(6,8,16,0)']); g.fillRect(-62, 556, 124, 240);
      // the head casting, sawn through; hollow below, over the eccentric
      for (const s of [-1, 1]) { pkCast(g, mir([[56, 8], ...IN, [190, GG.SKIRT - 2], [176, 690], [126, 596], [60, 566]], s), paint, { rust: 0.06 }); pkRed(g, mir([[60, 20], ...IN.slice(1)], s), s > 0 ? 17 : -17); for (const [x, y] of [[88, 500], [150, 640]]) plantBolt(g, s * x, y, 8); }
      for (const s of [-1, 1]) { liner(g, mir([M[0], M[1], M[2], M[3], [M[3][0] + 4, GG.SKIRT], [IN[4][0] + 2, GG.SKIRT], [IN[3][0] + 8, IN[3][1]], [IN[2][0] + 8, IN[2][1]], [IN[1][0] + 7, IN[1][1]], [IN[0][0] + 7, IN[0][1]]], s), mir([M[0], M[1], M[2], M[3], [M[3][0] + 4, GG.SKIRT]], s), wear);
        g.strokeStyle = 'rgba(6,8,14,.85)'; g.lineWidth = 5; for (const [a, b] of [[M[1], IN[1]], [M[2], IN[2]]]) { g.beginPath(); g.moveTo(s * a[0], a[1]); g.lineTo(s * b[0], b[1] + 4); g.stroke(); } }
      // the collar that shields the shaft, and the big nut on the mantle
      cyl(g, -84, GG.NECK, 168, -GG.NECK - 40, [116, 118, 122]); g.fillStyle = pat('noise'); g.fillRect(-84, GG.NECK, 168, -GG.NECK - 40); g.fillStyle = 'rgba(8,10,18,.5)'; for (const y of [-196, -120]) g.fillRect(-84, y, 168, 5); cyl(g, -98, -44, 196, 46, [92, 95, 101]); g.fillStyle = 'rgba(8,10,18,.55)'; for (const x of [-70, -26, 20, 64]) g.fillRect(x, -44, 5, 46); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.strokeRect(-98, -44, 196, 46);
    }
    const mantle = (sim) => { const h = sim.headB; ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a); ctx.translate(0, -GG.P.y); const wr = Math.round(sim.wear * 6); plantSpr('gyrMantle', -290, -310, 290, 1030, () => mantleArt(wr / 6), { light: 0.6, rimA: 0.5, key: wr }); ctx.restore(); };
    // eccentric, bevel gear and piston, seen through the sawn hub
    function drive(sim) {
      const g = ctx, th = sim.m.theta, my = sim.my; g.fillStyle = lin(g, -122, 0, 122, 0, [0, '#565b63'], [0.3, '#c2c6ca'], [0.6, '#858a92'], [1, '#393d44']); g.fillRect(-122, 780, 244, 226);
      for (let i = 0; i < 5; i++) { const u = Math.sin(th + i * TAU / 5), v = Math.cos(th + i * TAU / 5); if (v <= 0) continue; g.fillStyle = `rgba(10,12,18,${0.4 * v})`; g.fillRect(u * 118 - 2, 782, 4, 222); }
      const gear = (x0, x1, y0, y1, n, run, up) => { g.fillStyle = '#2d3036'; g.fillRect(x0, y0, x1 - x0, y1 - y0); const R = up ? (y1 - y0) / 2 : (x1 - x0) / 2, c = up ? (y0 + y1) / 2 : (x0 + x1) / 2; for (let i = 0; i < n; i++) { const a = run + i * TAU / n, u = Math.sin(a), v = Math.cos(a); if (v < 0.06) continue; const w = Math.max(2, TAU * R / n * 0.55 * v), t = 140 + 70 * v | 0; g.fillStyle = `rgb(${t},${t + 2},${t + 6})`; if (up) g.fillRect(x0 + 3, c + u * R - w / 2, x1 - x0 - 6, w); else g.fillRect(c + u * R - w / 2, y0 + 3, w, y1 - y0 - 6); } };
      gear(-196, 196, 1006, 1040, 40, th, false); gear(196, 226, 962, 1036, 22, th * 1.6, true); cyl(g, 226, 984, 40, 32, [150, 154, 160], false);
      // the piston: its bright rod gets shorter as the mantle comes down
      const y = 1022 + my; cyl(g, -78, Math.min(y, 1200), 156, 24, [120, 126, 134]); cyl(g, -58, Math.min(y + 24, 1222), 116, Math.max(4, 1234 - y - 24), [206, 210, 214]);
    }
    // the near side: concaves and shells sawn through, right (s = 1) or left
    function shellArt(sim, s) {
      const g = ctx, p = sim.tier.paint[0], B = sim.bowlP, T = GG.THROAT, W = GG.W, th = 46, q = (P) => mir(P, s);
      // flanges and ribs of the outside, just behind the cut
      const face = [[T[0], T[1] + 4], B[3], B[2], B[1], B[0]], out = [[T[0] + 48, T[1] + 4], [B[3][0] + 52, B[3][1]], [B[2][0] + 56, B[2][1] - 14], [B[1][0] + 60, B[1][1] - 20], [B[0][0] + 62, B[0][1] - 8]];
      pkCast(g, q([[T[0] + 24, T[1] + 6], out[1], out[2], out[3], out[4], [B[0][0] + 24, B[0][1] + 6], [350, 730], [350, 772], [W, 772], [W + 8, 800], [W + 8, 1128], [W + 8, 1172], [646, 1172], [646, 1136], [552, 1128], [548, 822], [612, 806], [612, 700], [520, 690], [452, 640], [440, 520], [500, 320], [634, 312], [634, 232], [560, 222], [590, 40], [660, 30], [660, T[1] - 4]]), p, { rust: sim.tier.rust, d: 20,
        pockets: [[[540, -34], [622, -34], [618, 8], [540, 8]], [[528, 48], [566, 48], [546, 206], [482, 206]], [[446, 338], [476, 338], [446, 446], [408, 446]], [[404, 474], [428, 474], [430, 610], [396, 610]], [[500, 846], [530, 846], [532, 966], [500, 966]], [[500, 992], [532, 992], [534, 1108], [500, 1108]]].map(q), bolts: [[634, 60, 8], [596, 272, 11], [470, 292, 10], [430, 700, 10], [560, 730, 11]].map(([x, y, b]) => [s * x, y, b]) }); pkRed(g, q(out), s > 0 ? -26 : 26); pkRed(g, q([[W + 10, 802], [W + 10, 1126]]), s > 0 ? -18 : 18); pkChips(g, s * 480, T[1] + 2, s * 655, T[1] + 2, 9, 3 + s, 1.3);
      // the joint between top and middle shell, bolts through the flanges
      g.strokeStyle = 'rgba(8,8,12,.85)'; g.lineWidth = 5; for (const P of [[[404, 272], [634, 272]], [[368, 752], [612, 752]]]) { const Z = q(P); g.beginPath(); g.moveTo(...Z[0]); g.lineTo(...Z[1]); g.stroke(); }
      const thru = (x, y0, y1) => { g.fillStyle = lin(g, s * x - 9, 0, s * x + 9, 0, [0, '#4b4f56'], [0.35, '#d4d6d8'], [1, '#383c43']); g.fillRect(s * x - 8, y0, 16, y1 - y0); for (const y of [y0, y1 - 14]) { g.fillRect(s * x - 15, y, 30, 15); g.strokeStyle = 'rgba(8,8,12,.7)'; g.lineWidth = 1.6; g.strokeRect(s * x - 15, y, 30, 15); } }; thru(598, 208, 336); thru(578, 676, 830); thru(610, 1112, 1190);
      // backing, then the concaves in three rows
      const rows = [[0, 0.52], [0.52, 1], [1, 2], [2, 3], [3, 4]], at = (L, t) => { const i = Math.min(3, Math.floor(t)); return seg(L[i], L[i + 1], t - i); }; for (const [a, b] of rows) { const e = 0.012, P = [at(face, a + e), at(face, b - e), at(out, b - e), at(out, a + e)].map(([x, y], i) => i > 1 ? [x - 8, y] : [x, y]); liner(g, q(P), q(P.slice(0, 2))); }
      // wear plates in the bottom shell
      for (const [a, b] of [[780, 950], [956, 1124]]) { cast(g, q([[W - 6, a], [W + 9, a], [W + 9, b], [W - 6, b]]), IRON, 4); }
      void th; void p;
    }
    function hopperArt(s) {
      const g = ctx, T = GG.THROAT, R = s > 0 ? GG.RIM : [-GG.LRIM[0], GG.LRIM[1]], up = s > 0 ? [R[0] + 20, -1080] : [R[0], GG.TOP - 26], q = (P) => mir(P, s), d = Math.hypot(R[0] - T[0], R[1] - T[1]), n = [-(R[1] - T[1]) / d * 40, (R[0] - T[0]) / d * 40];
      const a = q([R])[0], b = q([[T[0], T[1] - 6]])[0]; pathOf(g, q([R, [T[0], T[1] - 6], [T[0] + n[0] * 1.6, T[1] - 6], [R[0] + n[0] * 1.6, R[1] + n[1] * 1.6]])); g.fillStyle = '#2e3138'; g.fill(); plates(g, a, b, [s * n[0], n[1]], 4, 31); plates(g, q([up])[0], a, [s * 40, 0], s > 0 ? 4 : 1, 32);
      // the lip the wheels stop against, or the top of the wall across from it
      if (s < 0) { const x = GG.LRIM[0]; box(g, x - 86, GG.TOP - 100, 84, 106, [238, 178, 30], 10); hazard(g, x - 84, GG.TOP - 66, 80, 44, 22); plantBolt(g, x - 70, GG.TOP - 84, 6); plantBolt(g, x - 18, GG.TOP - 84, 6); } else { box(g, up[0] - 6, -1100, 240, 26, CON, 7); hazard(g, up[0] - 4, -1074, 46, 20, 16); }
    }
    function hubArt(sim) {
      const g = ctx, p = sim.tier.paint[0], H = GG.HUB, P = [...H, ...H.slice(1).reverse().map(([x, y]) => [-x, y])];
      pkCast(g, P, p, { w: 14, rust: 0.05 }); g.save(); pathOf(g, P); g.clip(); // a manganese cap, hammered bright by the blocks
      pathOf(g, [[-130, -400], [130, -400], [130, -296], [0, -322], [-130, -296]]); g.fillStyle = lin(g, -80, -372, 90, -280, [0, '#d9dad6'], [0.4, '#8f9294'], [1, '#474a51']); g.fill(); g.strokeStyle = 'rgba(8,10,18,.7)'; g.lineWidth = 3; g.stroke(); const N = makeNoise(8); for (let i = 0; i < 26; i++) { const x = (N.r() - 0.5) * 190, y = -366 + N.r() * 60; g.fillStyle = 'rgba(20,22,30,.35)'; g.beginPath(); g.ellipse(x, y, 3 + N.r() * 9, 2 + N.r() * 4, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,250,.5)'; g.lineWidth = 1.2; g.stroke(); }
      g.restore(); pathOf(g, P); g.strokeStyle = 'rgba(8,10,18,.8)'; g.lineWidth = 3; g.stroke(); for (const x of [-76, 0, 76]) plantBolt(g, x, -226, 10);
    }
    const front = (sim) => { for (const s of [-1, 1]) { plantSpr('gyrShell' + s, s > 0 ? 200 : -680, -80, s > 0 ? 680 : -200, 1210, () => shellArt(sim, s), { light: 0.7, rimA: 0.5 }); plantSpr('gyrHop' + s, s > 0 ? 430 : -850, s > 0 ? -1120 : -850, s > 0 ? 1160 : -430, 10, () => hopperArt(s), { light: 0.6, rimA: 0.5 }); } plantSpr('gyrHub', -150, -390, 150, -170, () => hubArt(sim), { light: 0.8, rimA: 0.6 }); };

    // ---------- under the crusher: surge pocket, apron feeder, belt ----------
    const stamps = {}, tiles = {};                          // a dozen stones and a tile of packed ones for each kind of rock
    function stampsOf(mat) {
      const id = mat.key + Look.tag; let a = stamps[id]; if (a) return a; a = stamps[id] = []; const R = makeRng(77), M2 = Object.assign({}, mat, { shape: 'equant' }), sun = { lx: -0.6, ly: -0.8, contrast: 0.9, shadow: 0.2 };
      for (let i = 0; i < 12; i++) { const fol = R() * 3, poly = Poly.simplify(Rocks.genBlockPoly(34, M2, R, fol), 2.4, 0.015), rad = Poly.radius(poly), r = { mat, poly, rad, tex: Rocks.genTex(mat, rad, R, fol), tox: 0, toy: 0, cracks: [], dmg: 0, hp: 1, id: 900 + i }; for (const q of poly) q.f = R() < 0.6; Rocks.renderSprite(r, 1, false); const g = r.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, r.cv.width / 2, r.cv.height / 2); if (Look.on) LookM.facets(g, { a: 0 }, r, sun, 1); a.push({ c: r.cv, w: Poly.minWidth(poly) }); }
      return a;
    }
    function heapTile(mat) {
      const id = mat.key + Look.tag; let c = tiles[id]; if (c) return c; c = tiles[id] = off(512, 512); const g = c.getContext('2d'), R = makeRng(31), S = stampsOf(mat); g.fillStyle = rgb(mixc(mat.dark, [10, 10, 14], 0.45)); g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 400; i++) { const r = i < 130 ? 9 + R() * 9 : 13 + R() * R() * 26, s = S[(R() * 12) | 0], w = s.c.width * r * 2 / s.w, x = R() * 512, y = R() * 512, a = R() * 1.2 - 0.6; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (x + ox < -70 || x + ox > 582 || y + oy < -70 || y + oy > 582) continue; g.fillStyle = 'rgba(4,6,14,.4)'; g.beginPath(); g.ellipse(x + ox + 4, y + oy + 6, r * 1.1, r * 0.95, 0, 0, TAU); g.fill(); g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.drawImage(s.c, -w / 2, -w / 2, w, w); g.restore(); } }
      return c;
    }
    function piece(p) {
      const r = p.r; if (hid(p.x, p.y, r * 2)) return; if (p.mat.steel) { ctx.save(); ctx.translate(p.x, p.y - 20); ctx.rotate(p.a * 0.1); ctx.fillStyle = '#8b949d'; ctx.fillRect(-84, -30, 168, 60); ctx.strokeStyle = 'rgba(255,140,30,.95)'; ctx.lineWidth = 7; ctx.strokeRect(-84, -30, 168, 60); ctx.restore(); return; }
      if (r * view.camZ * RS < 2) { ctx.fillStyle = p.mat.grav[p.id % 4]; ctx.fillRect(p.x - r, p.y - r * 0.8, r * 2, r * 1.6); return; } const s = stampsOf(p.mat)[p.id % 12], w = s.c.width * r * 2 / s.w; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.st === 3 ? p.a : 0) + (p.id % 9 - 4) * 0.16); ctx.drawImage(s.c, -w / 2, -w / 2, w, w); ctx.restore();
    }
    function pocket(sim, dt) {
      if (seen.y1 < 1180) return; const g = ctx, Q = GG.POCKET, top = sim.pocketTop(), wAt = (y) => lerp(Q.w, Q.w1, clamp((y - 1180) / (Q.bot - 1180), 0, 1)), w = wAt(top), hp = 34, yAt = (x) => top - hp * Math.cos(clamp(Math.abs(Math.abs(x) - 300) / 260, 0, 1) * Math.PI) * 0.6, AY = GG.APRON[0][1];
      if (sim.pocket.lvl > 0.012) {
        const P = []; for (let i = 0; i <= 16; i++) { const x = lerp(-w, w, i / 16); P.push([x, Math.min(AY - 8, yAt(x))]); } P.push([Q.w1, Q.bot], [Q.w1, AY - 4], [-Q.w1, AY - 4], [-Q.w1, Q.bot]); g.save(); pathOf(g, P); g.clip(); const t = heapTile(sim.mat), k = 1.15, T = 512 * k, run = (sim.apronX * 0.16) % T, a = -Math.ceil((w + 10) / T) * T; for (let x = a; x < w; x += T) for (let y = Math.floor((top - 60 - run) / T) * T + run; y < AY; y += T) if (y + T > top - 60) g.drawImage(t, x, y, T, T);
        g.fillStyle = lin(g, -w, 0, w, 0, [0, 'rgba(6,8,18,.5)'], [0.3, 'rgba(255,238,200,.07)'], [1, 'rgba(6,8,18,.62)']); g.fillRect(-w, top - 60, w * 2, AY - top + 60); g.fillStyle = lin(g, 0, top, 0, AY, [0, 'rgba(6,8,18,0)'], [1, 'rgba(6,8,18,.5)']); g.fillRect(-w, top - 60, w * 2, AY - top + 60); g.restore();
        // the top layer: loose stones over the edge of the tile
        const S = stampsOf(sim.mat), R = makeRng(5); for (let i = 0; i < 22; i++) { const x = lerp(-w + 30, w - 30, (i + R() * 0.8) / 22), r = 15 + R() * 20, s = S[(R() * 12) | 0], q = s.c.width * r * 2 / s.w, y = yAt(x) + r * 0.3 + R() * 8, a2 = R() * 1.4 - 0.7; if (y > AY - 20) continue; g.save(); g.translate(x, y); g.rotate(a2); g.drawImage(s.c, -q / 2, -q / 2, q, q); g.restore(); }
      }
      void dt;
    }
    function apron(sim) {   // steel pans on a chain, over a big wheel at each end
      if (seen.y1 < 1690) return; const g = ctx, [a, b] = GG.APRON, y = a[1], pw = 62, off0 = sim.apronX % pw; plantSpr('gyrPan', -4, -6, pw + 4, 40, () => { const g = ctx; g.fillStyle = lin(g, 0, 0, 0, 26, [0, '#c5c9cd'], [0.25, '#7d838b'], [1, '#34383f']); pathOf(g, [[0, 0], [pw - 5, 0], [pw, 7], [pw - 3, 24], [6, 24], [2, 9]]); g.fill(); g.strokeStyle = 'rgba(6,8,16,.8)'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#22252b'; g.fillRect(12, 24, 30, 11); g.fillStyle = '#8a9098'; g.fillRect(22, 26, 10, 7); }, { light: 0.4 });
      const pan = (x, yy, an) => { g.save(); g.translate(x, yy); g.rotate(an); plantSpr('gyrPan', -4, -6, pw + 4, 40, () => 0); g.restore(); }; void pan;
      for (let x = a[0] - pw + off0; x < b[0] - 4; x += pw) { g.save(); g.translate(x, y); plantSpr('gyrPan', -4, -6, pw + 4, 40, () => 0); g.restore(); } g.fillStyle = '#26292f'; g.fillRect(a[0], y + 96, b[0] - a[0], 13); g.fillStyle = '#6d737b'; for (let x = a[0] + (pw - off0); x < b[0]; x += pw) g.fillRect(x, y + 94, pw - 12, 9);
      const an = sim.apronX / 48; for (const x of [a[0] + 4, b[0] - 6]) { g.save(); g.translate(x, y + 54); g.rotate(an); plantSpr('gyrSprocket', -62, -62, 62, 62, () => { const g = ctx; g.fillStyle = '#4a4f57'; g.beginPath(); for (let i = 0; i < 16; i++) { const q = i / 16 * TAU, r = i % 2 ? 57 : 47; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.closePath(); g.fill(); g.strokeStyle = '#17191d'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#8c9199'; g.beginPath(); g.arc(0, 0, 32, 0, TAU); g.fill(); g.fillStyle = '#2b2e34'; for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; g.beginPath(); g.arc(Math.cos(q) * 20, Math.sin(q) * 20, 6, 0, TAU); g.fill(); } g.fillStyle = '#d7d9db'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); }, { light: 0 }); g.restore(); }
    }
    function belt(sim, run) {
      if (seen.y1 < 1640 || seen.x1 < 380) return; const g = ctx, [a, b] = GG.BELT, e = [b[0] + 700, lerp(a[1], b[1], 1 + 700 / (b[0] - a[0]))], pts = []; for (let k = 0.03; k < 1.4; k += 0.095) pts.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k) + 28]); idlersAt(g, pts, run / 14, 14); rubber(g, a[0] - 20, a[1] + 3, e[0], e[1], run); g.fillStyle = '#3a3d41'; g.beginPath(); g.arc(a[0] - 18, a[1] + 22, 24, 0, TAU); g.fill();
      const x = GG.SCALE, y = lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); g.fillStyle = '#23262b'; g.fillRect(x - 40, y + 56, 80, 52); g.fillStyle = sim.tphOut > 40 ? '#9be36a' : '#4c5a44'; g.fillRect(x - 28, y + 68, 56, 22);
    }
    const underArt = (low) => {   // the pocket's walls, sawn through, and the plate that spills the stones onto the belt
      const g = ctx, Q = GG.POCKET; for (const s of [-1, 1]) { const b1 = s > 0 ? 1596 : Q.bot, w = lerp(Q.w, Q.w1, (b1 - 1180) / (Q.bot - 1180)); conCut(g, mir([[Q.w + 14, 1190], [640 + (s > 0 ? 60 : 0), 1190], [640 + (s > 0 ? 60 : 0), 1330], [w + 100, b1 + 6], [w + 14, b1 + 6]], s), 12 + s); plates(g, [s * Q.w, 1186], [s * w, b1 + 8], [s * 18, 0], 4, 41 + s); rebar(g, s * 580, 1230, s * 580, 1310, 40); }
      cast(g, [[Q.w1 + 34, 1602], [Q.w1 + 58, 1602], [Q.w1 + 58, 1668], [Q.w1 + 34, 1660]], [238, 178, 30], 5); if (low) return; cast(g, [[566, 1700], [650, 1690], [662, 1702], [640, 1860], [620, 1860], [628, 1722], [568, 1722]], IRON, 7); for (const y of [1740, 1800]) plantBolt(g, 634, y, 6);
    };

    // ---------- the truck ----------
    const WH = 266, HI = GG.HINGE;
    function truckArt() {   // chassis, cab and near fittings; 0,0 = the hinge of the body
      const g = ctx, y = GG.TOP - HI[1], C = [236, 170, 30]; g.fillStyle = 'rgba(8,10,18,.4)'; g.fillRect(-1500, y - 20, 1500, 16);
      cast(g, [[80, 40], [80, 118], [-1180, 128], [-1240, 60], [-1240, 20], [-300, 24]], [52, 56, 64], 9); cyl(g, -900, 124, 240, 92, [70, 76, 84], false); box(g, -640, 122, 190, 120, [52, 56, 64], 8); for (const x of [-620, -560, -500]) { g.fillStyle = 'rgba(6,8,16,.5)'; g.fillRect(x, 130, 20, 100); }
      // hydraulic tank, steps, front
      cast(g, [[-1230, -330], [-1560, -330], [-1610, -60], [-1610, 150], [-1560, 196], [-1230, 196]], C, 16); g.fillStyle = '#1b1d22'; g.fillRect(-1612, -40, 20, 170); for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(150,156,166,.5)'; g.fillRect(-1611, -30 + i * 23, 16, 6); }
      // cab
      cast(g, [[-1250, -700], [-1520, -700], [-1580, -470], [-1580, -330], [-1230, -330]], C, 14); g.fillStyle = lin(g, -1560, -680, -1300, -380, [0, '#d8eaf2'], [0.42, '#7ba1b3'], [0.47, '#a8c6d3'], [1, '#1f3440']); pathOf(g, [[-1452, -668], [-1506, -668], [-1552, -470], [-1552, -388], [-1452, -388]]); g.fill(); g.strokeStyle = '#22262c'; g.lineWidth = 8; g.stroke(); pathOf(g, [[-1286, -668], [-1424, -668], [-1424, -388], [-1286, -388]]); g.fill(); g.stroke(); box(g, -1290, -350, 60, 18, IRON, 3);
      g.fillStyle = '#fff6d2'; for (const yy of [30, 74]) { g.beginPath(); g.ellipse(-1602, yy, 12, 17, 0, 0, TAU); g.fill(); } g.strokeStyle = '#e8b323'; g.lineWidth = 10; g.beginPath(); g.moveTo(-1602, -60); g.lineTo(-1660, 190); g.moveTo(-1500, 190); g.lineTo(-1540, 196); g.stroke(); box(g, -1640, 190, 420, 26, [40, 43, 50], 5);
      g.fillStyle = '#24272d'; g.font = '700 92px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.fillText('40 t', -1400, 40); hazard(g, -1600, 150, 360, 30, 18);
      // mudguards
      for (const x of [-150, -1130]) { g.strokeStyle = '#1b1d22'; g.lineWidth = 26; g.beginPath(); g.arc(x, y - WH, WH + 26, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
    }
    function bedArt(sim) {   // the body, side view; 0,0 = its hinge, level
      const g = ctx, C = [236, 170, 30], u = HI[2]; void sim;
      const P = [[u, -26], [u - 20, -190], [u - 210, -300], [-1170, -390], [-1290, -740], [-1720, -790], [-1724, -752], [-1330, -700], [-1236, -400], [-1220, 6], [-980, 34], [40, 26]]; cast(g, P, C, 18);
      if (Look.on) for (let i = 0; i < 5; i++) { const x = -1130 + i * 250, w = 190, t = -330 + (i > 3 ? 50 : i * 4), Q = [[x, t], [x + w, t + 14], [x + w, -60], [x, -44]]; g.save(); pathOf(g, Q); g.clip(); g.fillStyle = lin(g, x, t, x + w, 0, [0, 'rgba(52,30,4,.62)'], [0.3, 'rgba(70,40,6,.36)'], [1, 'rgba(90,54,8,.2)']); g.fillRect(x, t, w, 500); g.fillStyle = 'rgba(16,10,4,.4)'; g.fillRect(x, t, 14, 500); g.fillRect(x, t, w, 14); g.restore(); g.fillStyle = 'rgba(255,240,190,.7)'; g.fillRect(x + w - 3, t + 14, 4, -60 - t - 14); g.fillRect(x, -48, w, 4); } else { g.fillStyle = 'rgba(30,18,4,.3)'; for (let i = 0; i < 6; i++) g.fillRect(-1150 + i * 220, -320, 26, 280); }
      for (const x of [-1100, -600, -100]) plantBolt(g, x, -14, 10); const N = makeNoise(3); g.fillStyle = 'rgba(96,98,104,.85)'; for (let i = 0; i < 30; i++) { const t = N.r(), x = lerp(-1170, u - 210, t), y = lerp(-390, -300, t) + 5; g.beginPath(); g.ellipse(x, y + N.r() * 14, 5 + N.r() * 20, 4 + N.r() * 7, 0, 0, TAU); g.fill(); } g.fillStyle = lin(g, 0, -260, 0, 30, [0, 'rgba(150,126,92,0)'], [1, 'rgba(150,126,92,.42)']); g.save(); pathOf(g, P); g.clip(); g.fillRect(-1300, -260, 1600, 300); g.restore();
    }
    const wheelPic = () => { if (Look.on) LookM.wheelArt(ctx, 0, 0, WH, '#e0a020'); else { const g = ctx; for (const [r, c] of [[WH, '#1c1d20'], [WH * 0.9, '#2a2c30'], [WH * 0.52, '#d9a21c'], [WH * 0.4, '#a87a12'], [WH * 0.16, '#33363b']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); } } for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ctx.save(); ctx.rotate(a); ctx.fillStyle = '#0d0e10'; ctx.fillRect(WH - 20, -12, 21, 13); ctx.restore(); } };
    function truck(sim, L, weather) {
      const t = sim.truck; if (!t) return; const g = ctx, X = HI[0] + t.x, Y = HI[1], y = GG.TOP - WH; if (hid(X - 700, -1500, 1500)) return; const sh = t.v ? Math.sin(sim.time * 26) * 3 : 0, c = Math.cos(t.bed), s = Math.sin(t.bed);
      // shade on the road, the far wheels
      g.fillStyle = 'rgba(10,10,18,.42)'; g.beginPath(); g.ellipse(X - 660, GG.TOP + 6, 1060, 24, 0, 0, TAU); g.fill(); const an = t.x / WH, wheel = (x) => { g.save(); g.translate(X + x, y); g.rotate(an); plantSpr('gyrWheel', -WH - 4, -WH - 4, WH + 4, WH + 4, wheelPic, { light: 0 }); g.restore(); };
      // the tipping cylinder, seen under a raised body
      if (t.bed > 0.03) { const ax = X - 560, ay = Y + 70, bx = X - 760 * c + 40 * s, by = Y - 760 * s; for (const [k0, k1, w, q] of [[0, 1, 34, '#c9ced3'], [0, 0.62, 58, '#6f757e'], [0, 0.4, 74, '#444952']]) { g.strokeStyle = 'rgba(8,10,18,.8)'; g.lineWidth = w + 6; g.lineCap = 'butt'; g.beginPath(); g.moveTo(lerp(ax, bx, k0), lerp(ay, by, k0)); g.lineTo(lerp(ax, bx, k1), lerp(ay, by, k1)); g.stroke(); g.strokeStyle = q; g.lineWidth = w; g.stroke(); } }
      g.save(); g.translate(X, Y + sh); plantSpr('gyrTruck', -1690, -730, 200, 480, truckArt, { light: 0.6, rimA: 0.5 }); g.restore();
      // the load lies between the far side and the near side of the body
      for (const it of t.load) { const u = HI[2] - it.s, v = -26 - it.h; it.x = X + u * c - v * s; it.y = Y + sh + u * s + v * c; drawRock({ x: it.x, y: it.y, a: it.a + t.bed, vx: 0, vy: 0, w: 0, rock: it.rock }, L, weather); if (it.steel) steelMark(sim, it); }
      g.save(); g.translate(X, Y + sh); g.rotate(t.bed); plantSpr('gyrBed', -1730, -800, 240, 44, () => bedArt(sim), { light: 0.6, rimA: 0.6 }); g.restore(); wheel(-150); wheel(-1130);
      if (t.ph === 'dump' || t.ph === 'in') { const on = Math.sin(sim.time * 9) > 0; g.fillStyle = on ? '#ffb01f' : '#7a4a08'; g.fillRect(X - 1420, Y - 742, 60, 40); }
    }
    function steelMark(sim, b) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a + (b.s !== undefined && sim.truck ? sim.truck.bed : 0)); pathOf(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,140,30,${0.65 + 0.35 * Math.sin(sim.time * 12)})`; ctx.lineWidth = 9; ctx.stroke(); ctx.restore(); }

    // ---------- the rock breaker on the edge of the hopper ----------
    function breaker(sim) {
      const B = sim.brk, g = ctx, F = { x: GG.RIM[0] + 74, y: -1106 }, t = { x: B.x, y: B.y - B.hit * 16 }, w = { x: t.x + 34, y: t.y - 330 }, dx = w.x - F.x, dy = w.y - F.y, d = Math.hypot(dx, dy), a1 = 560, a2 = 540, q = Math.min(d, a1 + a2 - 4), al = Math.acos(clamp((a1 * a1 + q * q - a2 * a2) / (2 * a1 * q), -1, 1)), th = Math.atan2(dy, dx) + al, e = { x: F.x + Math.cos(th) * a1, y: F.y + Math.sin(th) * a1 }, ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x), len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y), Y = [240, 176, 26];
      const arm = (id, a, b, L, P, s = 1) => { g.save(); g.translate(a.x, a.y); g.rotate(ang(a, b)); g.scale(len(a, b) / L, s); plantSpr(id, -60, -70, L + 60, 70, () => { cast(ctx, P, Y, 12); for (const x of [0, L]) { ctx.fillStyle = '#2b2e35'; ctx.beginPath(); ctx.arc(x, 0, 24, 0, TAU); ctx.fill(); plantBolt(ctx, x, 0, 12); } }, { light: 0.6, rimA: 0.6 }); g.restore(); };
      const cylr = (a, b) => { for (const [k, c, w2] of [[1, '#14161b', 24], [1, '#d5d8db', 16], [0.58, '#14161b', 40], [0.58, '#5a606a', 32]]) { g.strokeStyle = c; g.lineWidth = w2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k)); g.stroke(); } };
      plantSpr('gyrBrkFoot', F.x - 90, F.y - 60, F.x + 90, F.y + 40, () => { cast(ctx, [[F.x - 56, F.y - 40], [F.x + 56, F.y - 40], [F.x + 78, F.y + 8], [F.x - 78, F.y + 8]], IRON, 9); plantBolt(ctx, F.x - 52, F.y - 6, 7); plantBolt(ctx, F.x + 52, F.y - 6, 7); }, { light: 0.6 });
      const m1 = { x: lerp(F.x, e.x, 0.62), y: lerp(F.y, e.y, 0.62) }; cylr({ x: F.x - 30, y: F.y + 4 }, m1); arm('gyrBoom', F, e, a1, [[-26, -30], [a1 * 0.45, -56], [a1 + 24, -26], [a1 + 24, 26], [a1 * 0.45, 40], [-26, 32]]); cylr({ x: lerp(F.x, e.x, 0.55), y: lerp(F.y, e.y, 0.55) - 40 }, { x: lerp(e.x, w.x, 0.3), y: lerp(e.y, w.y, 0.3) - 14 }); arm('gyrStick', e, w, a2, [[-24, -32], [a2 * 0.3, -38], [a2 + 20, -20], [a2 + 20, 20], [a2 * 0.3, 32], [-24, 30]]);
      // the hammer
      g.save(); g.translate(t.x, t.y); g.rotate(ang(w, t) - Math.PI / 2); plantSpr('gyrHammer', -70, -350, 70, 10, () => { const g = ctx; cyl(g, -17, -130, 34, 100, [170, 174, 180]); pathOf(g, [[-17, -32], [17, -32], [4, 0], [-4, 0]]); g.fillStyle = '#cfd2d5'; g.fill(); cast(g, [[-48, -330], [48, -330], [52, -120], [-52, -120]], [64, 70, 80], 12); g.fillStyle = '#e9b11c'; g.fillRect(-49, -290, 98, 32); for (const y of [-220, -160]) { plantBolt(g, -32, y, 8); plantBolt(g, 32, y, 8); } }, { light: 0.6, rimA: 0.6 }); g.restore(); if (B.hit > 0.7) spark(t.x, t.y, 1);
    }
    function signs(sim) {   // the lamp for the trucks, on the far side of the hopper: green = tip
      const g = ctx, x = -500, y = GG.LRIM[1] - 500, go = sim.level < 1.05 && sim.m.state === 'run'; g.fillStyle = '#3a3e45'; g.fillRect(x + 26, y + 120, 16, 276); g.fillStyle = '#1b1d21'; g.fillRect(x, y, 68, 132); g.fillStyle = go ? '#4a1c14' : '#ff4a2e'; g.beginPath(); g.arc(x + 34, y + 36, 22, 0, TAU); g.fill(); g.fillStyle = go ? '#7dff6a' : '#1d3b1a'; g.beginPath(); g.arc(x + 34, y + 94, 22, 0, TAU); g.fill();
    }
    function dyn(sim, P) {
      const L = P.L, w = P.weather; sim._run = (sim._run || 0) + P.dt * sim.beltV; drive(sim);
      pocket(sim, P.dt); apron(sim); if (sim.below) lowDyn(sim); else belt(sim, sim._run); signs(sim); truck(sim, L, w); drawRockShadows({ rocks: sim.rocks }, L);
      for (const p of sim.fly) if (p.st === 1 && p.rock) drawRock(p, L, w); else piece(p); drawGrains(sim.parts, L);
      for (const b of sim.rocks) drawRock(b, L, w); for (const b of sim.rocks) if (b.rock.steel) steelMark(sim, b);
      mantle(sim); front(sim); if (seen.y1 > 1170) plantSpr(sim.below ? 'gyrUnderT' : 'gyrUnder', -720, 1170, 760, 1880, () => underArt(sim.below), { light: 0.4, rimA: 0.4 }); if (sim.below && seen.y1 > 2040) plantSpr('gyrLow', 240, 2050, 1130, 2860, lowFront, { light: 0.5, rimA: 0.4 }); breaker(sim); const J = sim.jam; if (J) { plantMark(J.b, sim.time, 9); if (!J.hand) plantCall(J, 'hammer', sim.time); } drawFxFront(L, P.dt); drawDust(L, P.dt, 24);
    }
    return { near, dyn };
  })();
  GyrSim.prototype.near = function (g) { GyrArt.near(g, this); };
  GyrSim.prototype.paint = function (P) { const t = this.truck; sweepSprites({ rocks: this.rocks.concat(this.fly.filter(p => p.rock), t ? t.load : []) }, P.dt); P.at(0, 0, 1, () => { plantFx(this, 3.4); GyrArt.dyn(this, P); }); };
