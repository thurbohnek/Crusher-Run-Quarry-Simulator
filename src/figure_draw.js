/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   figure_draw.js — things everybody knows, at true size, so that the size of a crusher is seen and not read (Ørjan, 27.12.2026):
   the operator, 1.8 m from the soles to the top of the helmet, and ladders with 300 mm between the rungs.
   A piece of render.js (build.js puts it in at the mark for the plants). All of it is drawn in millimetres.
   He is scenery: no physics, no taps. He stands on the ground at the drive side: behind the stacker conveyor at the jaw,
   by the leg of the feeder at the cone.
   ============================================================ */
  const MAN = { h: 1800, x0: -168, x1: 186 };   // his height and how far he reaches to each side of his middle, mm
  // where the middle of his feet is, in the machine's own units. Clear of the mouth and, at the ordinary view, inside the picture and left of the panels
  const MAN_JAW = [-250, -180, -112, -66, -44], MAN_CONE = [-905, -868, -838];
  function manPos(sim) { const cone = sim.isPlant === 'cone'; if (sim.isPlant && !cone) return null; const x = (cone ? MAN_CONE : MAN_JAW)[sim.tier.id]; return x === undefined ? null : { x, y: cone ? CG.GROUND : 1130, k: 1 / sim.mmpx }; }
  // read-only, for the tests: his box in the machine's units
  function manBox(sim) { const p = manPos(sim); return p && { x0: p.x + MAN.x0 * p.k, x1: p.x + MAN.x1 * p.k, y0: p.y - MAN.h * p.k, y1: p.y, mm: sim.mmpx }; }

  // a soft closed outline through points; a point with a third value 1 is a corner
  function softPath(g, P) {
    const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); const s = P[0][2] ? P[0] : mid(P[n - 1], P[0]); g.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (a[2]) g.lineTo(a[0], a[1]); const e = b[2] ? b : mid(a, b); if (a[2]) g.lineTo(e[0], e[1]); else g.quadraticCurveTo(a[0], a[1], e[0], e[1]); } g.closePath();
  }
  const MANC = { vis: [206, 224, 52], navy: [44, 52, 72], boot: [58, 44, 34], glove: [70, 72, 76], skin: [196, 146, 112], shell: [236, 236, 230], tape: [214, 218, 220] };
  // cloth: lit from the upper left, in the shade on the other side; f: folds and seams, drawn inside it
  function cloth(g, P, c, dark, f) {
    const xs = P.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs); softPath(g, P); c = mixc(c, [18, 22, 40], dark || 0);
    if (Look.on) g.fillStyle = plin(g, x0, 0, x1, 0, [0, rgb(mixc(c, [255, 246, 220], 0.22))], [0.35, rgb(c)], [1, rgb(mixc(c, [14, 20, 46], 0.42))]); else g.fillStyle = plin(g, x0, 0, x1, 0, [0, rgb(c)], [0.6, rgb(c)], [1, rgb(mixc(c, [20, 20, 30], 0.25))]);
    g.fill(); if (f) { g.save(); g.clip(); f(x0, x1); g.restore(); softPath(g, P); } g.strokeStyle = 'rgba(12,14,26,.42)'; g.lineWidth = 4.5; g.stroke();
  }
  const fold = (g, w, a, ...p) => { g.strokeStyle = `rgba(12,16,34,${a})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); g.lineCap = 'butt'; };
  // a reflective tape across a piece of clothing (inside its clip): silver on orange
  const tape = (g, x0, y0, x1, y1, w = 46) => { for (const [c, k] of [['#e2701c', 1.45], [rgb(MANC.tape), 1]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.strokeStyle = 'rgba(40,46,60,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0 + w * 0.3); g.lineTo(x1, y1 + w * 0.3); g.stroke(); };
  // all of him but the head, seen from the side, facing the mouth (right). mm, the ground at 0
  function manBody(g) {
    const leg = (dx, dk) => {
      // boot: sole, leather, toe cap
      const B = [[-66, -6, 1], [-70, -70], [-62, -150, 1], [62, -150, 1], [70, -92], [120, -78], [172, -52], [176, -8, 1]].map(([x, y, c]) => [x + dx, y, c]); cloth(g, B, MANC.boot, dk, () => { g.fillStyle = 'rgba(255,240,210,.14)'; g.fillRect(dx + 92, -84, 90, 40); });
      g.fillStyle = '#17171a'; g.fillRect(dx - 70, -22, 248, 22);
      const T = [[104, -960, 1], [112, -760], [84, -560], [80, -480], [66, -300], [76, -104, 1], [-70, -98, 1], [-78, -320], [-58, -500], [-84, -700], [-104, -860], [-92, -980, 1]].map(([x, y, c]) => [x + dx, y, c]);
      cloth(g, T, MANC.navy, dk, () => { tape(g, dx - 120, -262, dx + 120, -270); tape(g, dx - 120, -372, dx + 120, -380); fold(g, 9, 0.35, dx - 70, -500, dx - 10, -480, dx + 50, -520); fold(g, 8, 0.28, dx + 80, -470, dx + 10, -440, dx - 40, -455); fold(g, 9, 0.3, dx - 60, -140, dx, -118, dx + 70, -150); fold(g, 8, 0.22, dx + 90, -860, dx + 20, -800, dx - 30, -820); if (dk) { g.fillStyle = 'rgba(8,10,24,.34)'; g.fillRect(dx - 200, -1000, 400, 1000); } });
    };
    leg(24, 0.35);
    // the far arm: only its forearm shows in front of him
    cloth(g, [[70, -1130, 1], [142, -1120], [150, -930], [140, -880, 1], [84, -880, 1], [70, -1000]], MANC.vis, 0.34, () => tape(g, 40, -950, 180, -950, 36)); cloth(g, [[88, -886], [142, -886], [150, -820], [120, -770], [92, -800]], MANC.glove, 0.3);
    leg(-46, 0);
    // the jacket
    const J = [[-60, -1512, 1], [48, -1500, 1], [104, -1440], [142, -1290], [146, -1080], [126, -960], [128, -820, 1], [-140, -806, 1], [-122, -980], [-126, -1080], [-160, -1250], [-150, -1420]];
    cloth(g, J, MANC.vis, 0, () => {
      tape(g, -220, -1012, 220, -1026); tape(g, -220, -900, 220, -912);
      // the braces over the shoulder, the pocket and the radio on it, the zip
      g.save(); g.lineJoin = 'round'; for (const [c, w] of [['#e2701c', 62], [rgb(MANC.tape), 42]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(74, -1040); g.quadraticCurveTo(84, -1300, 20, -1520); g.moveTo(-104, -1040); g.quadraticCurveTo(-116, -1300, -58, -1520); g.stroke(); } g.restore();
      fold(g, 10, 0.24, -130, -1130, -60, -1090, 10, -1120); fold(g, 9, 0.2, 130, -1150, 70, -1130, 30, -1150); fold(g, 9, 0.22, -130, -850, -30, -830, 60, -852); if (Look.on) { g.fillStyle = plin(g, 0, -1100, 0, -800, [0, 'rgba(20,30,30,0)'], [1, 'rgba(20,30,40,.24)']); g.fillRect(-200, -1100, 400, 300); }
    });
    // the near arm, a little bent, a glove at the end
    cloth(g, [[8, -872], [22, -790], [66, -752], [84, -800], [78, -880]], MANC.glove, 0, () => { fold(g, 6, 0.5, 50, -760, 52, -800, 48, -830); fold(g, 6, 0.5, 70, -770, 70, -810, 64, -840); });
    cloth(g, [[-34, -1448], [44, -1430], [56, -1330], [36, -1180], [52, -1090], [92, -880, 1], [6, -862, 1], [-44, -1040], [-66, -1140], [-82, -1300], [-72, -1410]], MANC.vis, 0.05, () => { tape(g, -120, -1236, 100, -1206, 40); tape(g, -60, -960, 130, -990, 36); fold(g, 9, 0.34, -60, -1130, -10, -1120, 40, -1160); fold(g, 8, 0.26, -56, -1090, -10, -1090, 36, -1120); });
    // collar
    cloth(g, [[-74, -1486, 1], [58, -1476, 1], [54, -1540], [40, -1552, 1], [-62, -1560, 1], [-72, -1530]], MANC.vis, 0.16);
  }
  // the head: helmet, ear muffs and safety glasses, no face to know anybody by. It turns about the neck
  const NECK = [-6, -1520];
  function manHead(g) {
    cloth(g, [[-52, -1500, 1], [36, -1500, 1], [40, -1570], [-54, -1600]], MANC.skin, 0.28);
    cloth(g, [[-92, -1700, 1], [94, -1700, 1], [97, -1668], [116, -1636], [98, -1622], [98, -1590], [80, -1556], [36, -1546], [-20, -1572], [-74, -1590], [-98, -1640]], MANC.skin, 0, () => { g.fillStyle = 'rgba(60,36,26,.42)'; softPath(g, [[-110, -1710, 1], [-34, -1710, 1], [-38, -1610], [-80, -1570], [-120, -1600]]); g.fill(); fold(g, 5, 0.4, 98, -1596, 86, -1594, 74, -1598); });
    // the arm of the glasses and the dark lens
    g.fillStyle = '#23262c'; g.fillRect(-10, -1672, 90, 9); softPath(g, [[62, -1688, 1], [106, -1686, 1], [110, -1660], [88, -1640], [64, -1650]]); g.fillStyle = plin(g, 60, -1690, 110, -1640, [0, '#7f8d96'], [0.4, '#2c343c'], [1, '#14181e']); g.fill();
    // ear muff
    g.strokeStyle = '#24262b'; g.lineWidth = 14; g.beginPath(); g.moveTo(-18, -1650); g.lineTo(-14, -1720); g.stroke(); cloth(g, [[-58, -1690], [18, -1690], [24, -1640], [14, -1592], [-50, -1592], [-64, -1640]], [206, 60, 34], 0);
    // the helmet: shell, ridge, brim
    cloth(g, [[-126, -1694, 1], [-130, -1772], [-84, -1816], [20, -1816], [96, -1780], [112, -1700, 1]], MANC.shell, 0, () => { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(-52, -1770, 34, 14, -0.5, 0, TAU); g.fill(); fold(g, 6, 0.2, -70, -1700, -60, -1770, -10, -1800); fold(g, 6, 0.2, 40, -1700, 40, -1765, 10, -1800); g.fillStyle = 'rgba(30,36,54,.24)'; g.fillRect(-150, -1712, 300, 20); });
    cloth(g, [[-134, -1704, 1], [104, -1712, 1], [168, -1694], [166, -1682, 1], [96, -1688], [-134, -1686, 1]], MANC.shell, 0.1);
  }
  // at the cone: painted by its own store of pictures (plantSpr); at the jaw by sprite(). The feet are cut where the conveyor passes in front of them
  function drawMan(sim, time) {
    const p = manPos(sim); if (!p || RC_X.man) return; const k = p.k, X = (v) => p.x + v * k, Y = (v) => p.y + v * k; if (X(210) < seen.x0 || X(-190) > seen.x1 || Y(-1840) > seen.y1 || Y(10) < seen.y0) return;
    // (another jaw than last time: its own pictures at once, never the last one's stretched, and those go)
    if (!sim.isPlant && manOf !== sim.tier.id) { manOf = sim.tier.id; for (const id in jawSpr) if (/^man/.test(id) && !id.endsWith('' + manOf)) { const S = jawSpr[id]; drop(S.c); drop(S.spare); if (S.job) drop(S.job.c); delete jawSpr[id]; } }
    const cone = !!sim.isPlant, st = cone ? null : sim.stacker(), key = [cone ? '' : QK, sim.mmpx, st ? st.head.x | 0 : ''].join('|');
    const pic = (id, x0, y0, x1, y1, f) => { const art = () => { const g = ctx; g.save(); g.translate(p.x, p.y); g.scale(k * 0.991, k * 0.991); f(g);   // (his outline is drawn half outside: 1.8 m over all)
      g.restore(); }; if (cone) plantSpr(id + sim.tier.id, X(x0), Y(y0), X(x1), Y(y1), art, { light: 0.5, rimA: 0.35, fine: true }); else sprite(id + sim.tier.id, key, X(x0), Y(y0), X(x1), Y(y1), art); };
    pic('manB', -172, -1566, 186, 4, (g) => {
      g.fillStyle = plin(g, 0, -34, 0, 0, [0, 'rgba(14,14,24,0)'], [0.6, 'rgba(14,14,24,.5)'], [1, 'rgba(14,14,24,0)']); g.fillRect(-150, -34, 340, 34); manBody(g);
      if (st) { const A = st.p0, B = st.head, at = (x) => ((A.y + (B.y - A.y) * (x - A.x) / (B.x - A.x)) - 6 - p.y) / k, a = p.x - 200 * k, b = Math.min(A.x, p.x + 210 * k); if (b > a) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(-200, at(a)); g.lineTo((b - p.x) / k, at(b)); g.lineTo((b - p.x) / k, 100); g.lineTo(-200, 100); g.fill(); g.restore(); } }
    });
    // he watches the mouth, and looks down at the drive now and then
    const s = STILL ? 0 : time % 17, e = (a, b) => smooth(clamp((s - a) / 0.8, 0, 1)) * (1 - smooth(clamp((s - b) / 0.9, 0, 1))), a = -0.05 + 0.2 * e(5, 8.5) - 0.07 * e(12, 14.5); const g = ctx;
    g.save(); g.translate(X(NECK[0]), Y(NECK[1])); g.rotate(a); g.translate(-X(NECK[0]), -Y(NECK[1])); pic('manH', -140, -1812, 174, -1494, manHead); g.restore();
  }
  let manOf = null; const STILL = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  // a ladder at true size: 400 mm wide, 300 mm between the rungs. x: its middle, from the ground y1 up to y0; up: how far the stiles go on above that (mm)
  function ladder(g, x, y0, y1, mm, up = 0) {
    const P = (v) => v / mm, w = P(400), t = Math.max(3, P(50)), r = Math.max(2.4, P(32)), c = Look.on ? [233, 166, 22] : [225, 163, 28];
    const bar = (a, b, d, h) => { g.fillStyle = 'rgba(8,10,20,.35)'; g.fillRect(a + t * 0.35, b + t * 0.3, d, h); if (d > h) g.fillStyle = plin(g, 0, b, 0, b + h, [0, rgb(mixc(c, [255, 246, 214], 0.5))], [0.5, rgb(c)], [1, rgb(mixc(c, [40, 24, 4], 0.5))]); else g.fillStyle = plin(g, a, 0, a + d, 0, [0, rgb(mixc(c, [255, 246, 214], 0.5))], [0.5, rgb(c)], [1, rgb(mixc(c, [40, 24, 4], 0.55))]); g.fillRect(a, b, d, h); };
    for (let y = y1 - P(300); y > y0 + r; y -= P(300)) bar(x - w / 2, y - r / 2, w, r); for (const s of [-1, 1]) bar(x + s * w / 2 - t / 2, y0 - P(up), t, y1 - y0 + P(up));
  }
