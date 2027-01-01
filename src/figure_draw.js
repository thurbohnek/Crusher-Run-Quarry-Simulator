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
  // he can be taken out of the picture (Settings, Graphics): kept on this device
  let manOn = (() => { try { return localStorage.getItem('rc_man') !== '0'; } catch (e) { return true; } })();
  const man = { get on() { return manOn; }, set(v) { manOn = !!v; try { localStorage.setItem('rc_man', v ? '1' : '0'); } catch (e) { /* ignore */ } } };
  const MAN = { h: 1800, x0: -168, x1: 230 };   // his height and how far he reaches to each side of his middle, mm
  // where the middle of his feet is, in the machine's own units. Clear of the mouth and, at the ordinary view, inside the picture and left of the panels
  const MAN_JAW = [-250, -180, -112, -66, -44], MAN_CONE = [-905, -868, -838];
  function manPos(sim) { const cone = sim.isPlant === 'cone'; if (sim.isPlant === 'gyr') return { x: -775, y: 706, k: 1 / sim.mmpx };   // (on the walkway beside the crusher)
     if (boothOf(sim) || sim.isPlant && !cone) return null; const x = (cone ? MAN_CONE : MAN_JAW)[sim.tier.id]; return x === undefined ? null : { x, y: cone ? CG.GROUND : 1130, k: 1 / sim.mmpx }; }
  // read-only, for the tests: his box in the machine's units
  function manBox(sim) { const q = boothOf(sim); if (q) { const k = 1 / sim.mmpx, x = q.x + q.m * q.f * k; return { x0: x - 190 * k, x1: x + 190 * k, y0: q.y - MAN.h * k, y1: q.y, mm: sim.mmpx, booth: 1, sill: q.y + CAB.sill * k }; } const p = manPos(sim); return p && { x0: p.x + MAN.x0 * p.k, x1: p.x + MAN.x1 * p.k, y0: p.y - MAN.h * p.k, y1: p.y, mm: sim.mmpx }; }

  // Ørjan, 29.12.2026: the one who runs a big crusher sits in a control booth and looks down into the mouth. The booth stands behind the machine, at true size as he is.
  // Beside the small ones, which have none, he stands on the ground with his radio control. x, y: the middle of its floor; f: which way he faces; m: where he stands
  // from the middle, mm; leg: how far down its legs are seen (machine units)
  const CAB = { w: 1150, top: -2330, win: -2080, sill: -900 };
  const BOOTH = { jaw: { 2: { x: 372, y: 645, f: 1, m: -30, leg: 760 }, 3: { x: 366, y: 515, f: 1, m: 0, leg: 760 }, 4: { x: 350, y: 432, f: 1, m: 130, leg: 760 } }, cone: { 1: { x: 330, y: 50, f: -1, m: 0, leg: 700 }, 2: { x: 330, y: -235, f: -1, m: -160, leg: 700 } }, mill: { 6: { x: 60, y: 320, f: 1, m: 200, leg: 1130 } }, rolls: { 7: { x: 60, y: 330, f: 1, m: 200, leg: 1130 } }, hsi: { 3: { x: 40, y: 395, f: 1, m: 200, leg: 1130 }, 4: { x: 60, y: 345, f: 1, m: 320, leg: 1130 }, 5: { x: 80, y: 265, f: 1, m: 420, leg: 1130 } } };
  function boothOf(sim) { const t = sim.isPlant === 'cone' ? BOOTH.cone : sim.isPlant ? null : BOOTH[sim.mod && sim.tier.id] ? BOOTH[sim.tier.id] : sim.stacker && sim.m && sim.tier && !sim.mod ? BOOTH.jaw : null; return t && t[sim.tier.size ?? sim.tier.id] || null; }

  // a soft closed outline through points; a point with a third value 1 is a corner
  function softPath(g, P) {
    const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); const s = P[0][2] ? P[0] : mid(P[n - 1], P[0]); g.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (a[2]) g.lineTo(a[0], a[1]); const e = b[2] ? b : mid(a, b); if (a[2]) g.lineTo(e[0], e[1]); else g.quadraticCurveTo(a[0], a[1], e[0], e[1]); } g.closePath();
  }
  const MANC = { vis: [212, 226, 44], navy: [46, 56, 80], boot: [112, 76, 46], glove: [58, 62, 70], skin: [208, 156, 122], beard: [92, 62, 42], shell: [240, 238, 230], tape: [222, 226, 228], box: [236, 176, 32] };
  const DARK = [16, 20, 44], WARM = [255, 246, 222];
  // cloth and leather: round, lit from the upper left. f: what lies on it, drawn inside its outline. a: the angle of the light across it
  function cloth(g, P, c, dark, f, a = 0.12) {
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), ym = (Math.min(...ys) + Math.max(...ys)) / 2, d = (x1 - x0) * a; softPath(g, P); c = mixc(c, DARK, dark || 0);
    if (Look.on) g.fillStyle = plin(g, x0, ym - d, x1, ym + d, [0, rgb(mixc(c, DARK, 0.1))], [0.16, rgb(mixc(c, WARM, 0.26))], [0.42, rgb(c)], [0.78, rgb(mixc(c, DARK, 0.3))], [1, rgb(mixc(c, DARK, 0.46))]); else g.fillStyle = plin(g, x0, ym - d, x1, ym + d, [0, rgb(c)], [0.55, rgb(c)], [1, rgb(mixc(c, DARK, 0.26))]);
    g.fill(); if (f) { g.save(); g.clip(); f(x0, x1); g.restore(); softPath(g, P); } g.strokeStyle = rgb(mixc(c, [10, 12, 26], 0.72), 0.75); g.lineWidth = 3.6; g.lineJoin = 'round'; g.stroke();
  }
  // a fold: a soft shade, thin at both ends (w < 0: a light one, the ridge of a fold). Three points; the middle one is what it bends towards
  function soft(g, w, a, p, m, q) {
    const L = w < 0; w = Math.abs(w); if (!q) { q = m; m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; } const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    for (const k of Look.on ? [1.25, 0.8, 0.4] : [0.55]) { const o = Math.max(2.4, w * k); g.fillStyle = L ? `rgba(255,250,228,${a * 0.34})` : `rgba(12,16,40,${a * 0.5})`; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(m[0] + nx * o, m[1] + ny * o, q[0], q[1]); g.quadraticCurveTo(m[0] - nx * o, m[1] - ny * o, p[0], p[1]); g.fill(); }
  }
  // a reflective tape round an arm, a leg or the body: silver on orange, bent as the body is round. b: how much it sags
  const tape = (g, x0, y0, x1, y1, w = 44, b = 12) => { const go = (c, t, o = 0) => { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.moveTo(x0, y0 + o); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + b * 2 + o, x1, y1 + o); g.stroke(); }; go('#e8741d', w * 1.5); go(Look.on ? plin(g, x0, 0, x1, 0, [0, '#c9ced2'], [0.3, '#f4f6f4'], [0.6, rgb(MANC.tape)], [1, '#8d959e']) : rgb(MANC.tape), w); go('rgba(60,68,84,.28)', 3, w * 0.24); go('rgba(60,68,84,.2)', 3, -w * 0.24); };
  // all of him but the head, from the side, facing the mouth (right): he has the radio control in its harness. mm, the ground at 0
  function manBody(g) {
    const leg = (dx, dk) => {
      const T = (L) => L.map(([x, y, c]) => [x + dx, y, c]);
      // the boot: leather with a toe cap, a sole with a heel, laces
      cloth(g, T([[-64, -34, 1], [-74, -84], [-58, -190, 1], [52, -190, 1], [56, -132], [92, -104], [150, -84], [176, -56], [172, -30, 1]]), MANC.boot, dk, () => { g.fillStyle = 'rgba(30,18,12,.30)'; softPath(g, T([[112, -110, 1], [190, -110, 1], [190, -20, 1], [118, -20, 1], [104, -60]])); g.fill(); soft(g, 8, 0.6, [dx + 112, -100], [dx + 100, -64], [dx + 114, -30]); for (let i = 0; i < 4; i++) { g.strokeStyle = '#d8b46a'; g.lineWidth = 6; g.beginPath(); g.moveTo(dx + 34 + i * 15, -150 + i * 13); g.lineTo(dx + 60 + i * 17, -140 + i * 13); g.stroke(); } soft(g, -10, 0.5, [dx + 124, -84], [dx + 148, -76], [dx + 160, -58]); });
      g.fillStyle = rgb(mixc([30, 28, 30], DARK, dk)); softPath(g, T([[-70, -36, 1], [176, -34, 1], [182, -12], [168, 0, 1], [46, 0, 1], [38, -10, 1], [4, -10, 1], [-2, 0, 1], [-70, 0, 1]])); g.fill();
      // the trousers: thigh, knee, calf, and the cloth that rests on the boot
      cloth(g, T([[104, -968, 1], [112, -800], [98, -640], [82, -540], [92, -470], [74, -380], [58, -250], [70, -150], [76, -112, 1], [10, -98], [-68, -112, 1], [-66, -190], [-88, -320], [-80, -420], [-58, -500], [-74, -620], [-112, -760], [-132, -880], [-116, -968, 1]]), MANC.navy, dk, () => {
        tape(g, dx - 110, -286, dx + 100, -290, 40, 8); tape(g, dx - 110, -386, dx + 110, -392, 40, 8);
        // the knee pad, folds behind the knee, at the hem and in the groin
        g.fillStyle = rgb(mixc([30, 36, 54], DARK, dk), 0.75); softPath(g, T([[34, -586], [92, -586], [104, -500], [88, -424], [40, -430], [24, -506]])); g.fill(); soft(g, 5, 0.7, [dx + 36, -580], [dx + 22, -506], [dx + 42, -432]); soft(g, -14, 0.4, [dx + 62, -570], [dx + 74, -500], [dx + 62, -440]);
        soft(g, 16, 0.5, [dx - 66, -520], [dx - 20, -494], [dx + 20, -500]); soft(g, 14, 0.42, [dx - 72, -470], [dx - 26, -462], [dx + 14, -474]); soft(g, 14, 0.45, [dx - 60, -176], [dx, -150], [dx + 60, -172]); soft(g, 12, 0.4, [dx - 62, -140], [dx + 6, -122], [dx + 66, -146]); soft(g, 18, 0.36, [dx + 104, -900], [dx + 30, -846], [dx - 40, -850]); soft(g, 14, 0.3, [dx + 104, -820], [dx + 40, -780], [dx - 10, -786]); soft(g, -26, 0.3, [dx - 60, -900], [dx - 20, -720], [dx - 4, -590]);
        // the leg pocket
        soft(g, 5, 0.7, [dx - 56, -770], [dx + 28, -764], [dx + 26, -650]); soft(g, 5, 0.7, [dx - 56, -770], [dx - 50, -654], [dx + 26, -650]); soft(g, 6, 0.6, [dx - 56, -740], [dx + 28, -734]);
        if (dk) { g.fillStyle = 'rgba(8,10,26,.30)'; g.fillRect(dx - 200, -1000, 420, 1000); }
      });
    };
    leg(34, 0.3); leg(-38, 0);
    // the far hand on the other side of the control box
    cloth(g, [[118, -1196], [176, -1204], [196, -1172], [186, -1130], [120, -1130]], MANC.glove, 0.35);
    // the jacket, open at the hem, a little longer behind
    cloth(g, [[-66, -1504, 1], [50, -1496, 1], [104, -1430], [132, -1300], [136, -1130], [128, -980], [134, -846, 1], [40, -826], [-146, -806, 1], [-132, -930], [-120, -1070], [-142, -1210], [-150, -1350], [-120, -1452]], MANC.vis, 0, () => {
      // braces of tape over the shoulder, two rounds about the body
      g.save(); g.lineJoin = 'round'; for (const [c, w] of [['#e8741d', 60], [rgb(MANC.tape), 40]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(82, -1030); g.bezierCurveTo(96, -1240, 88, -1400, 26, -1520); g.moveTo(-96, -1030); g.bezierCurveTo(-122, -1240, -116, -1420, -54, -1520); g.stroke(); } g.restore();
      tape(g, -200, -1000, 200, -1012, 44, 10); tape(g, -200, -884, 200, -900, 44, 10);
      soft(g, 5, 0.6, [112, -1420], [128, -1200], [116, -840]);   // the zip
      soft(g, 22, 0.42, [-126, -1130], [-70, -1096], [0, -1108]); soft(g, 18, 0.34, [-130, -1080], [-80, -1052], [-20, -1060]); soft(g, 18, 0.34, [136, -1120], [90, -1080], [40, -1086]); soft(g, 16, 0.3, [-140, -860], [-60, -842], [40, -856]); soft(g, -18, 0.42, [-116, -1380], [-128, -1260], [-104, -1140]); soft(g, -14, 0.36, [-90, -960], [-60, -940], [10, -946]);
      if (Look.on) { g.fillStyle = plin(g, 0, -1000, 0, -806, [0, 'rgba(16,22,44,0)'], [1, 'rgba(16,22,44,.26)']); g.fillRect(-200, -1000, 400, 200); g.fillStyle = 'rgba(16,22,44,.16)'; softPath(g, [[30, -1440], [90, -1380], [90, -1180], [150, -1120], [120, -1030], [0, -1010], [-90, -1040], [-90, -1130], [-20, -1100], [40, -1160]]); g.fill(); }   // (the arm's shade on the body)
    });
    // the radio control: a yellow box with two sticks and a red stop button, its strap about the neck
    soft(g, 26, 0.9, [-6, -1500], [70, -1370], [132, -1176]); g.strokeStyle = '#23262e'; g.lineWidth = 20; g.beginPath(); g.moveTo(-6, -1506); g.quadraticCurveTo(74, -1390, 136, -1172); g.stroke();
    cloth(g, [[92, -1176, 1], [212, -1190, 1], [228, -1176], [226, -1096, 1], [100, -1078, 1], [90, -1092]], MANC.box, 0, () => { g.fillStyle = 'rgba(24,22,26,.86)'; softPath(g, [[88, -1180, 1], [232, -1196, 1], [232, -1166, 1], [88, -1150, 1]]); g.fill(); g.fillStyle = '#c8321e'; g.beginPath(); g.arc(204, -1132, 11, 0, TAU); g.fill(); });
    for (const x of [150, 196]) { g.strokeStyle = '#1c1e24'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, -1182); g.lineTo(x + 4, -1212); g.stroke(); g.fillStyle = '#2b2e36'; g.beginPath(); g.arc(x + 4, -1214, 10, 0, TAU); g.fill(); }
    // the near arm: down to the elbow, forward to the box; then the glove about the side of it
    cloth(g, [[-62, -1442], [-6, -1466], [48, -1430], [60, -1340], [46, -1238], [54, -1180], [104, -1176], [134, -1164, 1], [142, -1078, 1], [70, -1052], [-20, -1040], [-74, -1062], [-92, -1130], [-88, -1260], [-92, -1370]], MANC.vis, 0.04, () => {
      tape(g, -120, -1306, 90, -1292, 38, 8); g.save(); g.translate(92, -1112); g.rotate(1.42); tape(g, -90, 0, 90, 0, 32, -4); g.restore();
      soft(g, 20, 0.6, [54, -1184], [14, -1150], [-30, -1150]); soft(g, 16, 0.5, [50, -1160], [16, -1116], [-24, -1104]); soft(g, 16, 0.42, [48, -1220], [6, -1200], [-40, -1212]); soft(g, 14, 0.34, [-84, -1130], [-50, -1100], [-10, -1084]); soft(g, -26, 0.4, [-62, -1410], [-74, -1260], [-70, -1120]); soft(g, -12, 0.4, [0, -1066], [50, -1078], [100, -1090]); soft(g, 14, 0.3, [30, -1440], [10, -1400], [-40, -1396]);
    }, 0.3);
    cloth(g, [[128, -1158], [140, -1172], [178, -1172], [196, -1156], [190, -1136], [196, -1118], [186, -1098], [180, -1080], [140, -1070], [126, -1092]], MANC.glove, 0, () => { for (const y of [-1142, -1118, -1096]) soft(g, 7, 0.8, [160, y], [178, y - 2], [200, y]); soft(g, -10, 0.4, [136, -1150], [150, -1156], [170, -1156]); });
    // the collar, stood up at the neck
    cloth(g, [[-84, -1478, 1], [60, -1470, 1], [66, -1530], [44, -1556, 1], [-10, -1536], [-72, -1562, 1], [-88, -1520]], MANC.vis, 0.12, () => { soft(g, 16, 0.5, [-80, -1500], [-10, -1486], [60, -1496]); g.fillStyle = 'rgba(232,116,29,.9)'; g.fillRect(-100, -1488, 200, 14); });
  }
  // the head: helmet, ear muffs, clear safety glasses, a short beard. Nobody in particular. It turns about the neck
  const NECK = [-6, -1520];
  function manHead(g) {
    cloth(g, [[-62, -1500, 1], [38, -1500, 1], [42, -1560], [30, -1600], [-60, -1620]], MANC.skin, 0.3);
    cloth(g, [[-94, -1712, 1], [96, -1712, 1], [101, -1688], [98, -1672], [112, -1652], [125, -1632], [112, -1621], [102, -1617], [107, -1604], [101, -1598], [105, -1588], [100, -1576], [98, -1556], [70, -1540], [36, -1548], [-10, -1572], [-60, -1586], [-90, -1636]], MANC.skin, 0, () => {
      g.fillStyle = rgb(MANC.beard, 0.92); softPath(g, [[-20, -1690, 1], [4, -1690, 1], [16, -1636], [44, -1612], [78, -1612], [100, -1616], [96, -1604], [82, -1600], [86, -1590], [116, -1584], [110, -1530, 1], [40, -1530, 1], [-24, -1570], [-34, -1630]]); g.fill();   // beard and moustache
      g.fillStyle = rgb(mixc(MANC.beard, DARK, 0.25)); softPath(g, [[-120, -1720, 1], [-44, -1720, 1], [-46, -1640], [-60, -1590], [-120, -1580]]); g.fill();   // the hair in the neck
      soft(g, 5, 0.9, [106, -1597], [92, -1595], [80, -1597]); soft(g, 9, 0.4, [80, -1644], [86, -1624], [102, -1620]); soft(g, -14, 0.4, [34, -1650], [60, -1640], [84, -1652]); soft(g, 20, 0.5, [-20, -1704], [40, -1698], [110, -1698]);
      g.fillStyle = '#fbf6ee'; g.beginPath(); g.ellipse(83, -1671, 9, 5.5, 0, 0, TAU); g.fill(); g.fillStyle = '#2a2320'; g.beginPath(); g.arc(87, -1671, 4.6, 0, TAU); g.fill(); soft(g, 5, 1, [70, -1676], [84, -1680], [95, -1675]); g.strokeStyle = rgb(MANC.beard); g.lineWidth = 7; g.beginPath(); g.moveTo(66, -1690); g.quadraticCurveTo(84, -1697, 99, -1688); g.stroke();
    });
    // the glasses: a thin arm, a clear lens with a glint
    g.strokeStyle = '#22262d'; g.lineWidth = 7; g.beginPath(); g.moveTo(-6, -1676); g.lineTo(62, -1682); g.stroke(); softPath(g, [[60, -1692, 1], [110, -1692, 1], [116, -1668], [100, -1650], [70, -1652]]); g.fillStyle = 'rgba(214,236,246,.30)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(34,38,46,.85)'; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(74, -1686); g.lineTo(68, -1662); g.stroke();
    // the ear muff on the helmet
    g.strokeStyle = '#24262b'; g.lineWidth = 13; g.beginPath(); g.moveTo(-20, -1650); g.quadraticCurveTo(-30, -1690, -16, -1724); g.stroke(); cloth(g, [[-54, -1694], [14, -1694], [24, -1644], [14, -1590], [-48, -1590], [-62, -1642]], [214, 62, 34], 0, () => { soft(g, 6, 0.6, [4, -1690], [12, -1642], [4, -1594]); soft(g, -12, 0.6, [-44, -1668], [-48, -1642], [-42, -1616]); });
    // the helmet: shell with ribs, the rim, the peak over the eyes
    cloth(g, [[-124, -1700, 1], [-132, -1760], [-96, -1812], [-10, -1816], [76, -1800], [112, -1744], [116, -1704, 1]], MANC.shell, 0, () => { for (const [a, b] of [[-46, -30], [6, 4]]) { soft(g, 9, 0.4, [a, -1700], [a - 2, -1770], [b, -1812]); soft(g, -9, 0.7, [a - 9, -1704], [a - 11, -1770], [b - 9, -1808]); } g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-84, -1766, 22, 11, -0.8, 0, TAU); g.fill(); g.fillStyle = plin(g, 0, -1726, 0, -1700, [0, 'rgba(30,36,60,0)'], [1, 'rgba(30,36,60,.34)']); g.fillRect(-150, -1726, 300, 28); });
    cloth(g, [[-138, -1712, 1], [96, -1718, 1], [150, -1706], [172, -1690], [164, -1682, 1], [92, -1692], [-138, -1692, 1]], MANC.shell, 0.06);
  }
  // at the cone: painted by its own store of pictures (plantSpr); at the jaw by sprite(). The feet are cut where the conveyor passes in front of them
  function drawMan(sim, time) {
    const p = manOn ? manPos(sim) : null; if (!p || RC_X.man) return; const k = p.k, X = (v) => p.x + v * k, Y = (v) => p.y + v * k; if (X(210) < seen.x0 || X(-190) > seen.x1 || Y(-1840) > seen.y1 || Y(10) < seen.y0) return;
    // (another jaw than last time: its own pictures at once, never the last one's stretched, and those go)
    if (!sim.isPlant && manOf !== sim.tier.id) { manOf = sim.tier.id; for (const id in jawSpr) if (/^man/.test(id) && !id.endsWith('' + manOf)) { const S = jawSpr[id]; drop(S.c); drop(S.spare); if (S.job) drop(S.job.c); delete jawSpr[id]; } }
    const cone = !!sim.isPlant, st = cone ? null : sim.stacker(), key = [cone ? '' : QK, sim.mmpx, st ? st.head.x | 0 : ''].join('|');
    const pic = (id, x0, y0, x1, y1, f) => { const art = () => { const g = ctx; g.save(); g.translate(p.x, p.y); g.scale(k * 0.991, k * 0.991); f(g);   // (his outline is drawn half outside: 1.8 m over all)
      g.restore(); }; if (cone) plantSpr(id + sim.tier.id, X(x0), Y(y0), X(x1), Y(y1), art, { light: 0.5, rimA: 0.35, fine: true }); else sprite(id + sim.tier.id, key, X(x0), Y(y0), X(x1), Y(y1), art); };
    pic('manB', -172, -1570, 234, 4, (g) => {
      g.fillStyle = plin(g, 0, -34, 0, 0, [0, 'rgba(14,14,24,0)'], [0.6, 'rgba(14,14,24,.5)'], [1, 'rgba(14,14,24,0)']); g.fillRect(-150, -34, 340, 34); manBody(g);
      if (st) { const A = st.p0, B = st.head, at = (x) => ((A.y + (B.y - A.y) * (x - A.x) / (B.x - A.x)) - 6 - p.y) / k, a = p.x - 200 * k, b = Math.min(A.x, p.x + 210 * k); if (b > a) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(-200, at(a)); g.lineTo((b - p.x) / k, at(b)); g.lineTo((b - p.x) / k, 100); g.lineTo(-200, 100); g.fill(); g.restore(); } }
    });
    // he watches the mouth, and looks down at the drive now and then
    const s = STILL ? 0 : time % 17, e = (a, b) => smooth(clamp((s - a) / 0.8, 0, 1)) * (1 - smooth(clamp((s - b) / 0.9, 0, 1))), a = -0.05 + 0.2 * e(5, 8.5) - 0.07 * e(12, 14.5); const g = ctx;
    g.save(); g.translate(X(NECK[0]), Y(NECK[1])); g.rotate(a); g.translate(-X(NECK[0]), -Y(NECK[1])); pic('manH', -146, -1820, 178, -1494, manHead); g.restore();
  }
  // the booth: drawn before the machine, which stands in front of it. Everything in mm, its floor at 0
  function boothArt(g, legs, half) {
    const N = Look.on, st = (x, y, w, h, c) => { g.fillStyle = N ? plin(g, x, 0, x + w, 0, [0, rgb(mixc(c, [255, 250, 230], 0.25))], [0.45, rgb(c)], [1, rgb(mixc(c, [12, 14, 30], 0.45))]) : rgb(c); g.fillRect(x, y, w, h); }, hz = (x, y, w, h, c) => { g.fillStyle = N ? plin(g, 0, y, 0, y + h, [0, rgb(mixc(c, [255, 250, 230], 0.4))], [0.4, rgb(c)], [1, rgb(mixc(c, [12, 14, 30], 0.5))]) : rgb(c); g.fillRect(x, y, w, h); }, Y = [222, 160, 36], W = CAB.w, line = (w = 9) => { g.strokeStyle = 'rgba(14,18,32,.75)'; g.lineWidth = w; };
    if (!half) {
      // legs with a cross brace, the floor frame, a gangway with its railing
      for (const x of [-W + 60, W - 200]) st(x, 60, 140, legs, Y); g.strokeStyle = rgb(mixc(Y, [20, 16, 30], 0.4)); g.lineWidth = 46; g.beginPath(); g.moveTo(-W + 130, legs * 0.12 + 60); g.lineTo(W - 130, legs * 0.9); g.moveTo(W - 130, legs * 0.12 + 60); g.lineTo(-W + 130, legs * 0.9); g.stroke();
      hz(-W - 640, 0, W * 2 + 760, 120, Y); g.fillStyle = 'rgba(10,12,26,.35)'; g.fillRect(-W, 120, W * 2, 60);
      for (const x of [-W - 620, -W - 330]) st(x, -1100, 46, 1100, Y); for (const y of [-1100, -580]) hz(-W - 620, y, 620, 44, Y); hz(-W - 640, -110, 640, 100, mixc(Y, [20, 16, 30], 0.15));
      // the cabin: light sheet with ribs
      st(-W, CAB.top, W * 2, -CAB.top, [178, 184, 186]); for (const [c, o, w] of [['rgba(30,36,60,.13)', 0, 10], ['rgba(255,255,255,.28)', 10, 8]]) { g.fillStyle = c; g.beginPath(); for (let x = -W + 115; x < W; x += 115) g.rect(x + o, CAB.sill + 60, w, -CAB.sill - 60); g.fill(); }
      line(12); g.strokeRect(-W, CAB.top, W * 2, -CAB.top);
      // the roof, two lamps
      hz(-W - 130, CAB.top - 120, W * 2 + 260, 130, [96, 108, 122]); line(); g.strokeRect(-W - 130, CAB.top - 120, W * 2 + 260, 130);
      for (const x of [-W + 60, W - 220]) { st(x + 60, CAB.top - 230, 36, 112, [60, 66, 78]); hz(x, CAB.top - 330, 160, 120, [70, 76, 88]); g.fillStyle = '#fff3c4'; g.fillRect(x + 16, CAB.top - 314, 128, 88); line(); g.strokeRect(x, CAB.top - 330, 160, 120); }
      // inside: the back wall in the shade, a board with lamps, a shelf
      const x0 = -W + 130, w = W * 2 - 260, h = CAB.sill - CAB.win; g.save(); g.beginPath(); g.rect(x0, CAB.win, w, h); g.clip(); g.fillStyle = plin(g, 0, CAB.win, 0, CAB.sill, [0, '#6d7f8c'], [0.25, '#54646f'], [1, '#33404b']); g.fillRect(x0, CAB.win, w, h);
      g.fillStyle = 'rgba(255,244,206,.5)'; g.fillRect(-420, CAB.win + 40, 840, 34); st(-820, -1840, 420, 560, [150, 158, 164]); line(7); g.strokeRect(-820, -1840, 420, 560); for (let i = 0; i < 6; i++) { g.fillStyle = ['#58c46a', '#58c46a', '#e8b63c', '#58c46a', '#d8492e', '#58c46a'][i]; g.beginPath(); g.arc(-750 + i % 3 * 130, -1730 + (i / 3 | 0) * 120, 26, 0, TAU); g.fill(); } g.restore();
      return;
    }
    // in front of him: the desk with its screen, the glass and the frame
    const x0 = -W + 130, w = W * 2 - 260, h = CAB.sill - CAB.win; g.save(); g.beginPath(); g.rect(x0, CAB.win, w, h); g.clip();
    hz(x0, CAB.sill - 100, w, 100, [58, 66, 78]); st(560, CAB.sill - 340, 330, 230, [26, 30, 38]); g.fillStyle = plin(g, 0, CAB.sill - 320, 0, CAB.sill - 130, [0, '#7fe0c0'], [1, '#2f8f78']); g.fillRect(580, CAB.sill - 320, 290, 190); g.strokeStyle = 'rgba(8,40,34,.8)'; g.lineWidth = 12; g.beginPath(); g.moveTo(595, CAB.sill - 180); g.lineTo(670, CAB.sill - 250); g.lineTo(740, CAB.sill - 210); g.lineTo(855, CAB.sill - 290); g.stroke();
    g.fillStyle = 'rgba(220,240,252,.13)'; for (const [a, b] of [[-760, 260], [-380, 90], [560, 170]]) { g.beginPath(); g.moveTo(a, CAB.win); g.lineTo(a + b, CAB.win); g.lineTo(a + b - 420, CAB.sill); g.lineTo(a - 420, CAB.sill); g.fill(); } g.fillStyle = plin(g, 0, CAB.win, 0, CAB.win + 200, [0, 'rgba(10,14,30,.4)'], [1, 'rgba(10,14,30,0)']); g.fillRect(x0, CAB.win, w, 200); g.restore();
    g.strokeStyle = '#2b3038'; g.lineWidth = 56; g.strokeRect(x0, CAB.win, w, h); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 8; g.strokeRect(x0 - 24, CAB.win - 24, w + 48, h + 48); hz(x0 - 60, CAB.sill + 26, w + 120, 46, [150, 152, 150]);
  }
  // (drawn straight on the picture: kept as a picture it would be several megapixels beside a small machine. Only he is kept)
  function drawBooth(sim, time) {
    const q = manOn && !RC_X.man ? boothOf(sim) : null; if (!q) return; const k = 1 / sim.mmpx, W = CAB.w; if (q.x + (W + 700) * k < seen.x0 || q.x - (W + 700) * k > seen.x1 || q.y + 200 * k < seen.y0 || q.y + (CAB.top - 340) * k > seen.y1) return;
    const cone = sim.isPlant === 'cone', legs = (q.leg - q.y) / k, f = q.f, X = (a, b) => f > 0 ? [q.x + a * k, q.x + b * k] : [q.x - b * k, q.x - a * k];
    const pic = (id, a, y0, b, y1, art) => { const [x0, x1] = X(a, b), go = () => { const g = ctx; g.save(); g.translate(q.x, q.y); g.scale(k * f, k); art(g); g.restore(); }; if (cone) plantSpr(id + sim.tier.id, x0, q.y + y0 * k, x1, q.y + y1 * k, go, { light: 0, rimA: 0.25, fine: true }); else sprite(id + (sim.tier.size ?? sim.tier.id), [QK, sim.mmpx].join('|'), x0, q.y + y0 * k, x1, q.y + y1 * k, go); };
    const own = (h) => { const g = ctx; g.save(); g.translate(q.x, q.y); g.scale(k * f, k); boothArt(g, Math.max(100, legs), h); g.restore(); };
    own(0); pic('cabB', q.m - 180, -1570, q.m + 240, CAB.sill, g => { g.translate(q.m, 0); manBody(g); });
    const s = STILL ? 0 : time % 17, e = (a, b) => smooth(clamp((s - a) / 0.8, 0, 1)) * (1 - smooth(clamp((s - b) / 0.9, 0, 1))), a = 0.1 + 0.14 * e(5, 8.5) - 0.14 * e(12, 14.5), nx = q.x + (q.m + NECK[0]) * k * f, ny = q.y + NECK[1] * k, g = ctx;   // (he looks down at the mouth, now and then at the screen)
    g.save(); g.translate(nx, ny); g.rotate(a * f); g.translate(-nx, -ny); pic('cabH', q.m - 146, -1820, q.m + 178, -1494, g => { g.translate(q.m, 0); manHead(g); }); g.restore();
    own(1);
  }
  let manOf = null; const STILL = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  // a ladder at true size: 400 mm wide, 300 mm between the rungs. x: its middle, from the ground y1 up to y0; up: how far the stiles go on above that (mm)
  function ladder(g, x, y0, y1, mm, up = 0) {
    const P = (v) => v / mm, w = P(400), t = Math.max(3, P(50)), r = Math.max(2.4, P(32)), c = Look.on ? [233, 166, 22] : [225, 163, 28];
    const bar = (a, b, d, h) => { g.fillStyle = 'rgba(8,10,20,.35)'; g.fillRect(a + t * 0.35, b + t * 0.3, d, h); if (d > h) g.fillStyle = plin(g, 0, b, 0, b + h, [0, rgb(mixc(c, [255, 246, 214], 0.5))], [0.5, rgb(c)], [1, rgb(mixc(c, [40, 24, 4], 0.5))]); else g.fillStyle = plin(g, a, 0, a + d, 0, [0, rgb(mixc(c, [255, 246, 214], 0.5))], [0.5, rgb(c)], [1, rgb(mixc(c, [40, 24, 4], 0.55))]); g.fillRect(a, b, d, h); };
    for (let y = y1 - P(300); y > y0 + r; y -= P(300)) bar(x - w / 2, y - r / 2, w, r); for (const s of [-1, 1]) bar(x + s * w / 2 - t / 2, y0 - P(up), t, y1 - y0 + P(up));
  }
