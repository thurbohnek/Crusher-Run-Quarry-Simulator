/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   vsi_draw.js — the picture of the VSI, cut through its shaft. A piece of render.js, put in after mill_draw.js (uses MK).
   ============================================================ */
  const VsiArt = (() => {
    const T = VSI760, PC = T.paint[0], RED = T.paint[1], GY = [104, 110, 116], R = VG.R, XW = VG.XW, spr = MK.spr, two = (f) => { f(1); f(-1); };
    const KR = [[-1040, -300, -580, 570], [-900, 570, -280, 1010], [580, -300, 1040, 570], [280, 570, 900, 1010]], LR = [[-330, -640, 330, -190], [-1040, -500, -330, -270], [330, -500, 1040, -270]];   // the pieces of the casing and of the lid
    const MO = { x: 1040, w: 172, y0: 470, y1: 690 };
    // ---------- behind: yard, belts, the far half of the chamber, the motor on its bracket ----------
    function near(g, sim) {
      MK.yard(g, -1180, 1360, -1000, 1240); if (sim.above) tower(g, sim); else MK.feedNear(g, VG.FEED_Y, VG.FEED_X - 26, -2100, [-1240, -1060], 1112); MK.productNear(g, sim);
      two((s) => { MK.conc(g, s > 0 ? 600 : -1010, s > 0 ? 1010 : -600, 892, 1130); }); g.fillStyle = '#17191d'; g.fillRect(-600, 850, 1200, 262); MK.shadeV(g, -600, 892, 600, 1112, [[0, 0.5], [1, 0]]); MK.productNear(g, sim);
      motor(g); MK.cabinet(g, 1200, 884); swapCtx(g, () => spr('vsiBack', -900, -330, 900, 900, back, { light: 0.3, rimA: 0.3 }, 0.9, true));
    }
    // the storey above: its floor on columns, the foot of the machine that stands there, and the screen its stone falls on
    function tower(g, sim) {
      const y = -1240, c = sim.above === 'hsi' ? [158, 46, 26] : [214, 160, 40]; MK.floor(g, -1500, 1500, y, [-1090, 1090], 1112, [-900, -690]); railing(g, 700, 1500, y - 4, 118);
      // the machine up there, seen from outside: whole, with its motor
      const M = (x0, y0, x1, y1) => MK.pocket(g, x0, y0, x1, y1, c), nuts = (y, xs, q = 9) => { for (const x of xs) plantBolt(g, x, y, q); }; g.fillStyle = 'rgba(10,12,20,.45)'; g.beginPath(); g.ellipse(30, y - 2, 860, 16, 0, 0, TAU); g.fill();
      MK.bar(g, 800, y - 14, 1180, y - 14, 26, GY); cyl(g, 850, y - 210, 290, 170, Look.on ? [38, 104, 176] : [84, 116, 142], false); g.fillStyle = 'rgba(8,12,24,.34)'; for (let i = 0; i < 12; i++) g.fillRect(880 + i * 20, y - 204, 6, 158); cyl(g, 620, y - 160, 240, 64, [150, 155, 162], false);
      if (sim.above === 'hsi') {
        MK.cast(g, [[-640, y], [660, y], [660, y - 620], [430, y - 900], [-300, y - 900], [-640, y - 560]], c, 14); MK.cast(g, [[430, y - 900], [660, y - 620], [900, y - 760], [900, y - 990], [430, y - 990]], GY); M(-580, y - 500, -330, y - 280); M(-580, y - 250, -330, y - 50); M(-60, y - 840, 250, y - 700); M(360, y - 250, 610, y - 50); M(360, y - 500, 610, y - 280);
        MK.cast(g, Array.from({ length: 28 }, (_, i) => [15 + Math.cos(i / 28 * TAU) * 290, y - 350 + Math.sin(i / 28 * TAU) * 290]), mixc(c, [255, 255, 255], 0.08), 12); MK.pulley('vsiHs', 15, y - 350, 190, 0.4, [112, 118, 124]); nuts(y - 24, [-560, -420, 420, 560]); for (let i = 0; i < 14; i++) plantBolt(g, 15 + Math.cos(i / 14 * TAU) * 262, y - 350 + Math.sin(i / 14 * TAU) * 262, 8);
      } else {
        MK.cast(g, [[-640, y], [-600, y - 420], [600, y - 420], [640, y]], c, 14); for (const x of [-540, -260, 60, 330]) M(x, y - 370, x + 210, y - 70); MK.cast(g, [[-730, y - 520], [730, y - 520], [730, y - 420], [-730, y - 420]], c, 12); nuts(y - 470, [-680, -510, -340, -170, 0, 170, 340, 510, 680], 11);
        two((s) => { cyl(g, s * 690 - 24, y - 410, 48, 300, [74, 82, 92]); cyl(g, s * 690 - 11, y - 440, 22, 40, [200, 205, 210]); }); MK.cast(g, [[-610, y - 520], [-520, y - 800], [520, y - 800], [610, y - 520]], mixc(c, [255, 255, 255], 0.06), 13); for (let i = -4; i < 5; i++) { MK.cast(g, [[i * 124 - 11, y - 530], [i * 108 - 9, y - 790], [i * 108 + 9, y - 790], [i * 124 + 11, y - 530]], c, 5); }
        MK.cast(g, [[-540, y - 836], [540, y - 836], [540, y - 796], [-540, y - 796]], c, 8); MK.cast(g, [[-420, y - 836], [-600, y - 1010], [600, y - 1010], [420, y - 836]], GY, 10); hazard(g, -610, y - 1026, 1220, 18, 14);
      }
      MK.cast(g, [[-760, y + 44], [330, y + 44], [330, y + 84], [-640, y + 84], [-690, y + 130], [-690, -1150], [-900, -1150], [-900, y + 100]], [112, 117, 122]); g.fillStyle = '#0e0f13'; g.fillRect(-880, -1156, 170, 12);
      // the screen: side plate, springs, exciter
      const d = (x) => VsiSim.deck(x), sp = (x) => { g.strokeStyle = '#2b2e34'; g.lineWidth = 13; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + (i % 2 ? 13 : -13), d(x) + 74 + i * 12); g.stroke(); g.strokeStyle = '#aeb4ba'; g.lineWidth = 6; g.stroke(); };
      sp(-860); sp(-430); MK.bar(g, -960, d(-860) + 152, -360, d(-430) + 152, 26, GY); MK.bar(g, -1080, d(-860) + 150, -900, d(-860) + 150, 26, GY); MK.cast(g, [[-960, d(-960) - 120], [-330, d(-330) - 96], [-318, d(-318) + 50], [-960, d(-960) + 70]], [226, 168, 38]); for (let x = -920; x < -340; x += 96) plantBolt(g, x, d(x) - 84, 6.5); MK.cast(g, [[-700, d(-700) - 150], [-560, d(-560) - 128], [-560, d(-560) - 50], [-700, d(-700) - 66]], GY, 7); g.fillStyle = '#2a2d33'; g.beginPath(); g.arc(-630, d(-630) - 100, 26, 0, TAU); g.fill(); plantBolt(g, -630, d(-630) - 100, 12);
    }
    function deckFront(sim) {   // the mesh the stone jumps along
      const g = ctx, d = VsiSim.deck, j = sim.m.feedV ? Math.sin(sim.rt * 95) * 2.4 : 0; g.lineCap = 'butt'; g.strokeStyle = '#22252b'; g.lineWidth = 14; g.beginPath(); g.moveTo(-960, d(-960) + 7 + j); g.lineTo(-326, d(-326) + 7 + j); g.stroke(); g.setLineDash([9, 15]); g.strokeStyle = '#a9afb5'; g.lineWidth = 7; g.stroke(); g.setLineDash([]);
    }
    function motor(g) {
      const { x, w, y0, y1 } = MO, a = x - w / 2; MK.bar(g, 900, 760, 1200, 760, 34, GY); MK.bar(g, 1150, 770, 1150, 1108, 24, GY); MK.bar(g, 960, 1010, 1140, 790, 14, GY);
      cyl(g, a, y0, w, y1 - y0, Look.on ? [38, 104, 176] : [84, 116, 142]); g.fillStyle = 'rgba(8,12,24,.34)'; for (let i = 1; i < 10; i++) g.fillRect(a + i * w / 10 - 2, y0 + 10, 5, y1 - y0 - 24); cyl(g, a + 14, y0 - 40, w - 28, 44, Look.on ? [30, 80, 138] : [62, 86, 106]); cyl(g, a - 8, y1 - 14, w + 16, 22, Look.on ? [30, 80, 138] : [62, 86, 106]); g.fillStyle = Look.on ? '#3174ba' : '#4b6c86'; g.fillRect(a + w - 6, y0 + 40, 44, 74); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(a + w - 6, y0 + 40, 44, 74); cyl(g, x - 12, y1 + 6, 24, 80, [170, 174, 180]);
    }
    const CASE = [[-XW - 8, VG.ROOF], [XW + 8, VG.ROOF], [XW + 8, 330], [604, 560], [604, 860], [-604, 860], [-604, 560], [-XW - 8, 330]];
    function back(g) {
      MK.back2(g, CASE, VG.ROOF - 10, 880); g.save(); pathOf(g, CASE); g.clip();
      // the far part of the stone bed on its shelf, all the way round: shade above, the shelf's edge below
      const b = g.createLinearGradient(0, -210, 0, VG.SH); b.addColorStop(0, 'rgba(96,90,82,0)'); b.addColorStop(0.3, 'rgba(98,92,84,.85)'); b.addColorStop(1, 'rgba(128,120,108,1)'); g.fillStyle = b; g.fillRect(-XW, -210, XW * 2, VG.SH + 210); const N = makeNoise(77); for (let i = 0; i < 520; i++) { const x = (N.r() * 2 - 1) * XW, y = -190 + N.r() * (VG.SH + 185), q = 5 + N.r() * 13, k = 0.45 + 0.5 * (y + 190) / 320, v = N.r(); g.fillStyle = `rgba(${(120 + v * 60) * k | 0},${(114 + v * 56) * k | 0},${(104 + v * 52) * k | 0},.8)`; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - q * 0.2, y - q * 0.7); g.lineTo(x + q, y - q * 0.2); g.lineTo(x + q * 0.4, y + q * 0.6); g.fill(); g.fillStyle = 'rgba(10,10,16,.3)'; g.fillRect(x - q * 0.5, y + q * 0.4, q, 2.5); }
      const l = g.createLinearGradient(0, VG.SH, 0, VG.SH + 26); l.addColorStop(0, '#8f9396'); l.addColorStop(1, '#2c2f34'); g.fillStyle = l; g.fillRect(-VG.LIP - 30, VG.SH, (VG.LIP + 30) * 2, 24); MK.shadeV(g, -900, VG.SH + 24, 900, VG.SH + 110, [[0, 0.65], [1, 0]]);
      MK.shadeH(g, -900, -330, -560, 900, [[0, 0.7], [1, 0]]); MK.shadeH(g, 560, -330, 900, 900, [[0, 0], [1, 0.7]]); MK.shadeV(g, -900, VG.ROOF, 900, -170, [[0, 0.75], [1, 0]]); MK.shadeV(g, -900, 380, 900, 870, [[0, 0], [1, 0.62]]);
      // shade the rotor throws on the wall behind it
      const s = g.createRadialGradient(20, -60, 120, 20, -60, 620); s.addColorStop(0, 'rgba(4,6,12,.72)'); s.addColorStop(0.6, 'rgba(4,6,12,.42)'); s.addColorStop(1, 'rgba(4,6,12,0)'); g.fillStyle = s; g.fillRect(-700, -330, 1400, 620); g.restore();
      // arms that carry the shaft housing
      two((s2) => { MK.cast(g, mir([[130, 470], [600, 520], [600, 596], [130, 596]], s2), [74, 80, 88], 8); for (const x of [230, 340, 450, 550]) plantBolt(g, s2 * x, 560, 7); });
    }
    // ---------- shaft housing, bearings, pulley and the belts to the motor ----------
    function shaft(g) {
      two((s) => { MK.cut(g, mir([[62, 92], [150, 92], [150, 180], [128, 210], [128, 600], [150, 620], [150, 660], [62, 660]], s), PC); for (const y of [104, 566]) { painted(g, mir([[30, y], [62, y], [62, y + 62], [30, y + 62]], s), [120, 126, 132], 1, 0); g.fillStyle = '#e8e9e6'; for (const q of [16, 46]) { g.beginPath(); g.arc(s * 46, y + q, 11, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.stroke(); } } });
      g.fillStyle = '#121317'; g.fillRect(-34, 166, 68, 400); cyl(g, -30, 34, 60, 740, [156, 161, 168]); painted(g, [[-168, 70], [168, 70], [150, 96], [-150, 96]], [92, 98, 104], 1, 0.1); for (const x of [-120, 120]) plantBolt(g, x, 640, 7);
    }
    function belts(sim) {   // V-belts seen edge on, through a guard with a window
      const g = ctx, y = 706, a = sim.vis; spr('vsiPul', -140, y - 40, 140, y + 44, (q) => { cyl(q, -132, y - 34, 264, 70, [112, 118, 124]); q.fillStyle = 'rgba(8,10,18,.6)'; for (let i = 0; i < 4; i++) q.fillRect(-134, y - 27 + i * 16, 268, 7); }, 0);
      for (let i = 0; i < 4; i++) { const v = Math.cos(a + i * TAU / 4); if (v > 0) { g.fillStyle = `rgba(255,205,70,${0.25 + 0.65 * v})`; g.fillRect(Math.sin(a + i * TAU / 4) * 132 - 8 * v, y - 33, 16 * v, 5); g.fillRect(Math.sin(a + i * TAU / 4) * 132 - 8 * v, y + 30, 16 * v, 5); } }
      g.lineWidth = 7; g.strokeStyle = '#17181b'; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(118, y - 23 + i * 16); g.lineTo(MO.x, y - 23 + i * 16); } g.stroke(); g.setLineDash([14, 40]); g.lineDashOffset = -a * 132; g.strokeStyle = 'rgba(170,172,176,.5)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(118, y - 23 + i * 16); g.lineTo(MO.x, y - 23 + i * 16); } g.stroke(); g.setLineDash([]);
      spr('vsiPul2', MO.x - 70, y - 40, MO.x + 70, y + 44, (q) => { cyl(q, MO.x - 62, y - 34, 124, 70, [112, 118, 124]); q.fillStyle = 'rgba(8,10,18,.6)'; for (let i = 0; i < 4; i++) q.fillRect(MO.x - 64, y - 27 + i * 16, 128, 7); }, 0); const v = Math.cos(a * 2.1); if (v > 0) { g.fillStyle = `rgba(255,205,70,${0.3 + 0.6 * v})`; g.fillRect(MO.x + Math.sin(a * 2.1) * 62 - 7 * v, y - 33, 14 * v, 66); }
    }
    function guard(g) { MK.cast(g, [[140, 664], [640, 664], [640, 676], [140, 676]], RED, 5); MK.cast(g, [[140, 738], [640, 738], [640, 750], [140, 750]], RED, 5); for (let x = 160; x < 640; x += 120) { MK.cast(g, [[x, 664], [x + 12, 664], [x + 12, 750], [x, 750]], RED, 5); } }
    // ---------- the rotor ----------
    // the open eye, floor and roof are cut through; arms, ports and packed stone behind them go round
    function rotBack(g) { const c = g.createLinearGradient(-R, 0, R, 0); c.addColorStop(0, '#121317'); c.addColorStop(0.5, '#393c42'); c.addColorStop(1, '#101115'); g.fillStyle = c; g.fillRect(-R + 6, VG.RT + 30, R * 2 - 12, 160); g.fillStyle = pat('noise'); g.fillRect(-R + 6, VG.RT + 30, R * 2 - 12, 160); MK.shadeV(g, -R, VG.RT + 30, R, VG.RT + 80, [[0, 0.6], [1, 0]]); }
    function rotFront(g) {
      const st = [116, 122, 130]; two((s) => {
        MK.cut(g, mir([[VG.EYE, VG.RT + 2], [VG.EYE + 34, VG.RT - 8], [R - 6, VG.RT - 8], [R - 6, VG.RT + 30], [VG.EYE + 20, VG.RT + 34]], s), st, 12); MK.wear(g, mir([[VG.EYE + 20, VG.RT + 34], [R - 6, VG.RT + 30], [R - 6, VG.RT + 42], [VG.EYE + 24, VG.RT + 46]], s), mir([[VG.EYE + 24, VG.RT + 46], [R - 6, VG.RT + 42]], s));
        MK.cut(g, mir([[70, VG.RB + 2], [70, VG.RB - 36], [R - 6, VG.RB - 34], [R - 6, VG.RB + 2]], s), st, 12); MK.wear(g, mir([[116, VG.RB - 48], [R - 6, VG.RB - 46], [R - 6, VG.RB - 34], [116, VG.RB - 34]], s), mir([[116, VG.RB - 48], [R - 6, VG.RB - 46]], s));
        for (const x of [170, 250, 330]) { plantBolt(g, s * x, VG.RT + 11, 6); plantBolt(g, s * x, VG.RB - 16, 6); } MK.wear(g, mir([[VG.EYE - 8, VG.RT - 20], [VG.EYE + 16, VG.RT - 20], [VG.EYE + 24, VG.RT + 6], [VG.EYE - 2, VG.RT + 6]], s), mir([[VG.EYE - 8, VG.RT - 20], [VG.EYE - 2, VG.RT + 6]], s)); });
      // the hub with its boss, and the distributor plate the stone lands on
      painted(g, [[-104, VG.RB - 34], [104, VG.RB - 34], [84, VG.RB + 60], [-84, VG.RB + 60]], [104, 110, 118], 1, 0); for (const x of [-60, 0, 60]) plantBolt(g, x, VG.RB + 26, 7); MK.wear(g, [[-116, VG.RB - 34], [-116, VG.RB - 52], [-40, VG.RB - 74], [40, VG.RB - 74], [116, VG.RB - 52], [116, VG.RB - 34]], [[-116, VG.RB - 52], [-40, VG.RB - 74], [40, VG.RB - 74], [116, VG.RB - 52]]);
    }
    // one port with its tips and the stone packed beside it; w: worn, seen square on (it is squeezed as it goes round)
    function port(g, w, br) {
      const y0 = VG.RT + 44, y1 = VG.RB - 48, h = y1 - y0; g.fillStyle = '#5c564d'; g.fillRect(-150, y0, 108, h); const N = makeNoise(31); for (let i = 0; i < 46; i++) { const x = -148 + N.r() * 96, y = y0 + 4 + N.r() * (h - 10), q = 4 + N.r() * 8, v = 104 + N.r() * 74 | 0; g.fillStyle = `rgb(${v},${v - 5},${v - 13})`; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x, y - q * 0.8); g.lineTo(x + q, y); g.lineTo(x + q * 0.2, y + q * 0.8); g.fill(); }
      g.fillStyle = '#0a0b0e'; g.fillRect(-42, y0, 84, h); const c = g.createLinearGradient(40, 0, 84, 0); c.addColorStop(0, '#83888e'); c.addColorStop(1, '#474b51'); g.fillStyle = c; g.fillRect(42, y0, 44, h); g.fillRect(-56, y0, 14, h);
      // the tip: a holder with a bright bar of hard metal, eaten away in the middle as it wears
      g.fillStyle = '#3c4046'; g.fillRect(-52, y0 + 6, 26, h - 12); if (br) { g.fillStyle = '#26282c'; g.fillRect(-44, y0 + 12, 14, h - 24); g.fillStyle = '#e2ded2'; pathOf(g, [[-44, y0 + 12], [-28, y0 + 12], [-34, y0 + 22], [-30, y0 + 30], [-44, y0 + 34]]); g.fill(); } else { g.fillStyle = '#f0ece0'; g.beginPath(); g.moveTo(-46, y0 + 10); g.lineTo(-20, y0 + 10); g.quadraticCurveTo(-20 - w * 34, (y0 + y1) / 2, -20, y1 - 10); g.lineTo(-46, y1 - 10); g.fill(); g.strokeStyle = 'rgba(20,20,24,.7)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(120,116,104,.5)'; g.fillRect(-46, y0 + 10, 7, h - 20); }
    }
    function rotor(sim) {
      const W = 236, a0 = sim.vis, slow = sim.svc && sim.svc.kind === 'tips' && sim.m.w === 0 ? (sim.svc.turn || 0) * TAU / 3 : 0, u = clamp((sim.visW - 4) / 7, 0, 1), g = ctx; spr('vsiRotB', -R, VG.RT, R, VG.RB, rotBack, 0);
      // the three ports: x goes with the sine, the width with the cosine; those behind are seen through the cut, dark (the near side is cut away)
      const L = []; for (let i = 0; i < 3; i++) { const a = a0 + slow + i * TAU / 3; L.push([Math.cos(a), Math.sin(a), i]); } L.sort((p, q) => p[0] - q[0]);
      const one = (c, s, i, al) => { const x = s * (R - 20), k = Math.max(0.05, Math.abs(c)); g.globalAlpha = al; g.save(); g.translate(x, 0); g.scale(k * (c < 0 ? -1 : 1), 1); const w = Math.round(sim.wear[i] * 6) / 6, br = sim.broken[i]; spr('vsiPort' + (br ? 'B' : w), -152, VG.RT, 88, VG.RB, (q) => port(q, w, br), 0); g.restore(); g.globalAlpha = 1; };
      g.save(); g.beginPath(); g.rect(-R + 8, VG.RT, R * 2 - 16, VG.RB - VG.RT); g.clip(); for (const [c, s, i] of L) { if (c > 0.25) continue; if (u > 0.3) { const d = 0.11; one(Math.cos(Math.atan2(s, c) - d), Math.sin(Math.atan2(s, c) - d), i, 0.3); } one(c, s, i, 1); if (c < 0) { g.globalAlpha = 0.45 * -c; g.fillStyle = '#07080c'; const x = s * (R - 20), k = Math.max(0.05, -c); g.fillRect(x - 152 * k, VG.RT + 40, 240 * k, 146); g.globalAlpha = 1; } }
      if (u > 0) { g.globalAlpha = 0.5 * u; spr('vsiBlur', -R, VG.RT, R, VG.RB, (q) => { const N = makeNoise(12); for (let i = 0; i < 90; i++) { const y = VG.RT + 44 + N.r() * 128, x = (N.r() * 2 - 1) * R, l = 60 + N.r() * 210, v = 150 + N.r() * 90 | 0, c = q.createLinearGradient(x - l, 0, x + l, 0); c.addColorStop(0, `rgba(${v},${v},${v - 8},0)`); c.addColorStop(0.5, `rgba(${v},${v},${v - 8},.3)`); c.addColorStop(1, `rgba(${v},${v},${v - 8},0)`); q.fillStyle = c; q.fillRect(x - l, y, l * 2, 1.5 + N.r() * 4); } }, 0, 0.7); g.globalAlpha = 1; } g.restore(); void W;
    }
    function rotorTop(sim) {
      const g = ctx; spr('vsiRotF', -R - 2, VG.RT - 30, R + 2, VG.RB + 66, rotFront, { light: 0.7, rimA: 0.5 });
      // marks on the rims of both plates show the turning: they run past and fade towards the sides
      for (let i = 0; i < 6; i++) { const a = sim.vis + i * TAU / 6, v = Math.cos(a); if (v < 0.04) continue; const x = Math.sin(a) * (R - 8), w = 17 * v; g.fillStyle = i % 3 ? `rgba(14,16,20,${0.65 * v})` : `rgba(255,200,60,${0.35 + 0.65 * v})`; g.fillRect(x - w / 2, VG.RT - 7, w, 9); g.fillRect(x - w / 2, VG.RB - 6, w, 8); }
      // worn or broken tips at the two cut edges, in plain sight
      const st = [-1, 1]; for (const s of st) { let q = 0, b = -2; for (let i = 0; i < 3; i++) { const v = Math.sin(sim.vis + i * TAU / 3) * s; if (v > b) { b = v; q = i; } } if (b < 0.7) continue; g.fillStyle = sim.broken[q] ? '#5a2a20' : '#d6d1c4'; const k = (b - 0.7) / 0.3, w = 13 * (1 - 0.75 * Math.min(1, sim.wear[q])); g.globalAlpha = 0.4 + 0.6 * k; g.fillRect(s > 0 ? R - 12 - w * 0 : -R + 12 - w, VG.RT + 50, w, 116); g.fillStyle = 'rgba(20,20,24,.55)'; g.fillRect(s > 0 ? R - 14 : -R + 12, VG.RT + 46, 2, 124); g.globalAlpha = 1; }
    }
    // ---------- the stone bed ----------
    const tmp = []; let bedT = null; function bedTex() {   // a sheet of packed stone, used as a pattern
      if (bedT && bedT.look === Look.tag) return bedT.p; const n = 256, c = off(n, n), g = c.getContext('2d'), N = makeNoise(5); g.fillStyle = '#6b645a'; g.fillRect(0, 0, n, n); for (let i = 0; i < 620; i++) { const x = N.r() * n, y = N.r() * n, q = i < 420 ? 2 + N.r() * 4 : 5 + N.r() * 9, v = 112 + N.r() * 78; for (const [ox, oy] of [[0, 0], [n, 0], [0, n], [-n, 0], [0, -n]]) { const X = x + ox, Y = y + oy; if (X < -16 || X > n + 16 || Y < -16 || Y > n + 16) continue; g.fillStyle = `rgb(${v * 0.55 | 0},${v * 0.52 | 0},${v * 0.48 | 0})`; g.beginPath(); g.moveTo(X - q, Y + 1); g.lineTo(X - q * 0.1, Y - q * 0.7); g.lineTo(X + q, Y); g.lineTo(X + q * 0.4, Y + q * 0.9); g.lineTo(X - q * 0.6, Y + q * 0.8); g.fill(); g.fillStyle = `rgb(${v | 0},${v * 0.97 | 0},${v * 0.9 | 0})`; g.beginPath(); g.moveTo(X - q * 0.9, Y); g.lineTo(X - q * 0.1, Y - q * 0.7); g.lineTo(X + q * 0.85, Y - 1); g.lineTo(X + q * 0.1, Y + q * 0.35); g.fill(); } }
      return (bedT = { look: Look.tag, p: ctx.createPattern(c, 'repeat') }).p;
    }
    function bed(sim) {
      const g = ctx, tex = bedTex(); for (let s = 0; s < 2; s++) {
        const k = s ? 1 : -1, b = sim.bed[s], n = VG.NB, at = (j) => (b[Math.max(0, j - 2)] + 2 * b[Math.max(0, j - 1)] + 3 * b[j] + 2 * b[Math.min(n - 1, j + 1)] + b[Math.min(n - 1, j + 2)]) / 9; if (b[n - 1] < 2) continue; let j0 = 0; while (j0 < n - 2 && b[j0] < 1.5) j0++;
        const P = []; for (let j = j0; j < n; j += 2) P.push([k * (XW - at(j)), VG.ROOF + (j + 0.5) * VG.DY]); P.push([k * (XW - b[n - 1] - 2), VG.SH]); const line = () => { g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.lineTo(P[P.length - 1][0], VG.SH); };
        g.beginPath(); g.moveTo(k * XW, P[0][1] - 10); g.lineTo(P[0][0], P[0][1]); line(); g.lineTo(k * XW, VG.SH); g.closePath(); g.fillStyle = tex; g.fill(); const c = g.createLinearGradient(k * VG.LIP, 0, k * XW, 0); c.addColorStop(0, 'rgba(10,10,16,.05)'); c.addColorStop(1, 'rgba(10,10,16,.62)'); g.fillStyle = c; g.fill();
        // the struck face: freshly broken stone, light, with whole stones sitting in it
        g.lineJoin = 'round'; for (const [w, col] of [[26, 'rgba(226,218,200,.12)'], [11, 'rgba(236,228,210,.2)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); line(); g.stroke(); }
        tmp.length = 0; for (let j = j0; j < n; j++) { const h = (j * 733 + s * 97) % 101 / 101, r = 5 + h * 9, m = sim.mats[j % sim.mats.length][0]; tmp.push({ x: k * (XW - at(j) + r * (0.25 + h * 0.9)), y: VG.ROOF + (j + 0.5) * VG.DY, r: Math.min(r, 3 + at(j) * 0.3), mat: m, ci: j & 3, c: m.grav[j & 3], flat: 0, soil: false, rot: h * 40 }); } MK.stones(tmp);
      }
    }
    // ---------- cut casing in front ----------
    function casing(g) {
      two((s) => {
        const F = s > 0 ? [[XW, VG.ROOF + 38], [XW, 316], [592, 540], [592, 880]] : [[-592, 880], [-592, 540], [-XW, 316], [-XW, VG.ROOF + 38]];
        MK.cast(g, mir([[XW, -262], [XW + 150, -262], [XW + 150, 380], [780, 640], [780, 892], [592, 892], [592, 540], [XW, 316]], s), PC, 13);
        for (const [x0, y0, x1, y1] of [[920, -240, 994, -80], [920, -56, 994, 76], [920, 150, 994, 330], [660, 660, 764, 850]]) MK.pocket(g, s > 0 ? x0 : -x1, y0, s > 0 ? x1 : -x0, y1, PC, 11);
        MK.walls(g, F, 26, 18); MK.cast(g, mir([[XW + 44, 92], [XW + 154, 92], [XW + 154, 132], [XW + 44, 132]], s), RED, 6); for (const x of [930, 990]) plantBolt(g, s * x, 112, 8);
        // the shelf the bed lies on, sawn through, with its lip
        MK.sect(g, mir([[XW, VG.SH], [VG.LIP + 4, VG.SH], [VG.LIP + 4, VG.SH + 28], [XW - 44, VG.SH + 28], [XW, VG.SH + 92]], s)); MK.wear(g, mir([[VG.LIP - 10, VG.SH - 16], [VG.LIP + 14, VG.SH - 16], [VG.LIP + 14, VG.SH + 32], [VG.LIP - 10, VG.SH + 32]], s), mir([[VG.LIP - 10, VG.SH - 16], [VG.LIP - 10, VG.SH + 32]], s));
        MK.cast(g, mir([[XW + 14, -286], [XW + 170, -286], [XW + 170, -254], [XW + 14, -254]], s), PC, 7); for (const x of [XW + 50, XW + 142]) plantBolt(g, s * x, -270, 9); for (const y of [-220, -68, 230, 330]) plantBolt(g, s * (XW + 60), y, 9); for (const y of [650, 760, 850]) plantBolt(g, s * 646, y, 8);
        MK.cast(g, mir([[592, 874], [860, 874], [860, 902], [592, 902]], s), GY, 7); for (const x of [690, 750, 820]) plantBolt(g, s * x, 888, 8);
        MK.cast(g, mir([[592, 902], [628, 902], [330, 976], [330, 994], [300, 994], [300, 966], [560, 902]], s), [112, 117, 122], 6);
      });
      MK.plate(g, -770, 916, [T.name, T.kw + ' kW · 45–75 m/s', 'Feed 45 mm', '9.8 t'], 0.9);
    }
    // lid: roof, feed tube, hopper and cascade chutes are one piece and lift together
    function lidBack(g) {
      const [A, B] = VG.HOP; pathOf(g, [[-A[0], A[1]], [A[0], A[1]], [B[0], B[1]], [-B[0], B[1]]]); if (Look.on) { const c = g.createLinearGradient(-300, 0, 300, 0); c.addColorStop(0, '#2d3035'); c.addColorStop(0.46, '#7b7e80'); c.addColorStop(1, '#292c31'); g.fillStyle = c; } else g.fillStyle = '#5a5e62'; g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(-300, -600, 600, 200); g.restore(); g.fillStyle = '#17181c'; g.fillRect(-VG.EYE + 8, B[1], VG.EYE * 2 - 16, VG.TUBE - B[1]);
      two((s) => { pathOf(g, mir([[190, -512], [262, -512], [520, -356], [520, VG.ROOF], [420, VG.ROOF], [420, -350]], s)); g.fillStyle = '#1b1d21'; g.fill(); });
    }
    function lidFront(g) {
      const [A, B] = VG.HOP, st = [116, 120, 122]; two((s) => {
        MK.cast(g, mir([[B[0], B[1]], [150, -442], [174, -430], [128, B[1]], [128, VG.TUBE], [VG.EYE - 8, VG.TUBE], [VG.EYE - 8, B[1]]], s), st, 6); MK.cast(g, mir([[222, -506], A, [A[0] + 26, A[1]], [246, -508]], s), st, 6); hazard(g, s > 0 ? A[0] - 8 : -A[0] - 50, A[1] - 17, 58, 17, 12);
        // cascade chute: floor and roof plate, with the gate's cylinder
        MK.cast(g, mir([[172, -434], [190, -450], [414, -322], [414, -300], [396, -300]], s), st, 6); MK.cast(g, mir([[240, -512], [262, -520], [536, -354], [536, -300], [516, -300], [516, -342]], s), st, 6);
        // the roof, cut through, with ring and bolts
        MK.sect(g, mir([[128, VG.ROOF - 26], [404, VG.ROOF - 26], [404, VG.ROOF], [128, VG.ROOF]], s)); MK.sect(g, mir([[528, VG.ROOF - 26], [XW, VG.ROOF - 26], [XW, VG.ROOF], [528, VG.ROOF]], s)); MK.cast(g, mir([[XW, VG.ROOF - 40], [XW + 170, VG.ROOF - 40], [XW + 170, VG.ROOF + 14], [XW, VG.ROOF + 14]], s), PC, 7); MK.cast(g, mir([[128, VG.ROOF - 40], [404, VG.ROOF - 40], [404, VG.ROOF - 26], [128, VG.ROOF - 26]], s), PC, 5); MK.cast(g, mir([[528, VG.ROOF - 40], [XW, VG.ROOF - 40], [XW, VG.ROOF - 26], [528, VG.ROOF - 26]], s), PC, 5); MK.wear(g, mir([[540, VG.ROOF], [XW, VG.ROOF], [XW, VG.ROOF + 14], [540, VG.ROOF + 14]], s), mir([[540, VG.ROOF + 14], [XW, VG.ROOF + 14]], s));
        for (const x of [XW + 50, XW + 142]) plantBolt(g, s * x, VG.ROOF - 13, 9); for (const x of [200, 300, 370, 580, 840]) plantBolt(g, s * x, VG.ROOF - 46, 7); MK.cast(g, mir([[640, VG.ROOF - 40], [660, VG.ROOF - 100], [780, VG.ROOF - 100], [800, VG.ROOF - 40]], s), PC, 8); MK.pocket(g, s > 0 ? 678 : -762, VG.ROOF - 88, s > 0 ? 762 : -678, VG.ROOF - 54, PC, 7); g.strokeStyle = '#3d4146'; g.lineWidth = 9; g.beginPath(); g.arc(s * 720, VG.ROOF - 110, 16, Math.PI * 0.9, Math.PI * 2.1); g.stroke(); });
    }
    function gates(sim) { const g = ctx, o = 1 - sim.set.cas / 40; two((s) => { g.save(); g.translate(s * 330, -405); g.rotate(s * 0.55); g.fillStyle = '#c9ced2'; g.fillRect(-5, -78, 10, 60 + o * 30); g.fillStyle = '#e0a51d'; g.fillRect(-13, -120, 26, 62); g.fillStyle = '#2a2d31'; g.fillRect(-16, -62, 32, 8); g.fillStyle = '#8c9096'; g.fillRect(-22, -20 + o * 30, 44, 10); g.restore(); }); }
    // hopper and chute heaps: stone lying still, drawn as a filled shape with real stones on top
    function heap(list, n, x0, x1, y, sag, seed, L) { const N = Math.min(n, list.length); void L; for (let i = 0; i < N; i++) { const p = list[list.length - 1 - i], h = (p.id * 7919 + seed) % 1000 / 1000, x = lerp(x0 + p.r, x1 - p.r, h), t = Math.abs((x - (x0 + x1) / 2) / (x1 - x0) * 2); tmp.push({ x, y: y + sag * t * t + (i % 5) * 7 + ((p.id >> 4) % 9), r: p.r, mat: p.mat, ci: p.ci, c: p.c, flat: p.flat, soil: p.soil, rot: p.rot }); } }
        function hopper(sim) {
      const g = ctx, [A, B] = VG.HOP, f = clamp(sim.bin / sim.tier.BIN, 0, 1); if (sim.binMix.length < 2) return; const y = lerp(B[1] - 6, A[1] + 24, f), hw = (Y) => lerp(B[0], A[0], clamp((B[1] - Y) / (B[1] - A[1]), 0, 1)) - 4, w = hw(y); g.beginPath(); g.moveTo(-w, y + 14); g.quadraticCurveTo(0, y - 26, w, y + 14); g.lineTo(B[0] - 4, B[1]); g.lineTo(VG.EYE - 12, B[1] + 30); g.lineTo(-VG.EYE + 12, B[1] + 30); g.lineTo(-B[0] + 4, B[1]); g.closePath(); g.save(); g.translate(0, sim.binRun % 256); g.fillStyle = bedTex(); g.translate(0, -(sim.binRun % 256)); g.fill(); g.restore();
      MK.shadeV(g, -120, B[1] - 40, 120, B[1] + 30, [[0, 0], [1, 0.55]]); tmp.length = 0; heap(sim.binMix, 26, -w, w, y - 8, 22, 3); MK.stones(tmp);
    }
    function pit(sim) {
      const h = sim.pitTop(); if (h < 8) return; const g = ctx, y = VG.OUTY - h, w = sim.chuteX(y) - 4; g.beginPath(); g.moveTo(-w, y + 20); g.quadraticCurveTo(-w * 0.5, y - 10, 0, y + 6); g.quadraticCurveTo(w * 0.5, y - 10, w, y + 20); for (const Y of [330, 560, 850, 950]) if (Y > y) g.lineTo(sim.chuteX(Y) - 4, Y); for (const Y of [950, 850, 560, 330]) if (Y > y) g.lineTo(-sim.chuteX(Y) + 4, Y); g.closePath(); g.fillStyle = bedTex(); g.fill(); g.fillStyle = 'rgba(8,8,14,.25)'; g.fill(); tmp.length = 0; heap(sim.pit, 40, -w, w, y + 4, 12, 11); MK.stones(tmp);
    }
    function posts(sim) {   // the cylinders that lift the lid
      const g = ctx, up = sim.lid * 230; two((s) => { const x = s * (XW + 190); cyl(g, x - 9, VG.ROOF - 6 - up, 18, 250 + up, [198, 203, 208]); spr('vsiCyl' + s, x - 30, -230, x + 30, 130, (q) => { cyl(q, x - 21, -216, 42, 320, [74, 82, 92]); q.fillStyle = '#1c1e22'; q.fillRect(x - 25, -222, 50, 16); q.fillRect(x - 25, 94, 50, 16); q.fillStyle = '#e0a51d'; q.fillRect(x - 21, -150, 42, 12); }, 0); });
    }
    function dyn(sim, P) {
      const L = P.L, g = ctx, k = sim.slowT > 0 ? 0.125 : 1, wob = sim.vib > 0.03 ? Math.sin(sim.time * 57) * sim.vib * 9 : 0, up = -sim.lid * 230; MK.product(sim, L); belts(sim); spr('vsiShaft', -180, 30, 180, 790, shaft, { light: 0.7, rimA: 0.45 }); pit(sim); bed(sim);
      g.save(); g.translate(0, up); spr('vsiLidB', -540, -620, 540, -200, lidBack, { light: 0.4, rimA: 0.3 }); hopper(sim); { const J = sim.jam; if (J && J.kind === 'plug') drawRock(J.b, L, P.weather); } g.restore();
      const out = (p) => p.st === 0 || p.st === 1 || p.st === 2 || p.st === 3, inn = (p) => p.st === 6 || p.st === 7; g.save(); g.translate(wob, Math.abs(wob) * 0.25); rotor(sim); MK.stones(sim.parts, inn); g.restore(); jets(sim, k); MK.stones(sim.parts, out); MK.stones(sim.parts, (p) => p.st === 5);
      g.save(); g.translate(wob, Math.abs(wob) * 0.25); rotorTop(sim); crust(sim); g.restore(); glow(sim); drawFxBack(L); drawFxFront(L, P.dt * k);
      spr('vsiGuard', 130, 650, 650, 760, guard, { light: 0.6, rimA: 0.4 }); MK.tiles('vsiCase', [-1040, -300, 1040, 1010], KR, casing, { light: 0.8, rimA: 0.5 }, 1.2); posts(sim); g.save(); g.translate(0, up); MK.tiles('vsiLidF', [-1040, -640, 1040, -190], LR, lidFront, { light: 0.8, rimA: 0.5 }, 1.2); gates(sim); g.restore();
      { const J = sim.jam; if (J && J.kind === 'plug') { if (J.b.y < -590 || J.b.x < -300) drawRock(J.b, L, P.weather); MK.mark(sim, P.t); } else MK.mark(sim, P.t); }
      if (sim.above) deckFront(sim); else MK.feedBelt(VG.FEED_Y, VG.FEED_X - 24, -2100, sim.feedRun); MK.stones(sim.parts, (p) => p.st === 4 || p.st === 9 || p.st === 8); for (const p of sim.parts) if (p.mat.steel && p.st !== 0) mark(p, P.t);
      MK.lamp(sim, 1259, 884);
    }
    // mud and stone caked on the top of the rotor: it goes round with it and gets smaller for every blow
    function crust(sim) {
      const J = sim.jam; if (!J || J.kind !== 'crust') return; const g = ctx, f = J.front ?? 1, k = 0.45 + 0.55 * J.hp / J.hp0; g.save(); g.translate(J.x, VG.RT - 8 + J.hit * 5); g.scale(k * (0.72 + 0.28 * Math.abs(f)), k); if (f < 0) g.globalAlpha = 0.75;
      spr('vsiCrust', -110, -92, 110, 10, (q) => { q.fillStyle = '#3c3022'; q.beginPath(); q.moveTo(-104, 4); q.quadraticCurveTo(-106, -34, -66, -48); q.quadraticCurveTo(-40, -86, 4, -76); q.quadraticCurveTo(52, -84, 66, -46); q.quadraticCurveTo(104, -34, 102, 4); q.fill(); q.fillStyle = '#6a563c'; q.beginPath(); q.moveTo(-96, -4); q.quadraticCurveTo(-96, -32, -60, -43); q.quadraticCurveTo(-36, -78, 2, -70); q.quadraticCurveTo(46, -76, 58, -44); q.quadraticCurveTo(30, -50, 8, -36); q.quadraticCurveTo(-40, -30, -96, -4); q.fill(); const N = makeNoise(3); for (let i = 0; i < 30; i++) { const x = (N.r() - 0.5) * 176, y = -4 - N.r() * (66 - Math.abs(x) * 0.5), r = 4 + N.r() * 8, v = 120 + N.r() * 70 | 0; q.fillStyle = `rgb(${v * 0.5 | 0},${v * 0.47 | 0},${v * 0.42 | 0})`; q.beginPath(); q.arc(x + 1.5, y + 2, r, 0, 6.3); q.fill(); q.fillStyle = `rgb(${v},${v - 6},${v - 16})`; q.beginPath(); q.moveTo(x - r, y); q.lineTo(x - r * 0.1, y - r * 0.8); q.lineTo(x + r * 0.9, y - r * 0.1); q.lineTo(x + r * 0.2, y + r * 0.7); q.fill(); } }, 0);
      g.strokeStyle = `rgba(255,170,50,${0.5 + 0.4 * Math.sin(sim.rt * 6)})`; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-104, 4); g.quadraticCurveTo(-106, -34, -66, -48); g.quadraticCurveTo(-40, -86, 4, -76); g.quadraticCurveTo(52, -84, 66, -46); g.quadraticCurveTo(104, -34, 102, 4); g.stroke(); g.restore();
    }
    // the jets: stones on their way out are too fast to see, so each draws a tail behind it; where they hit, the bed lights up
    function jets(sim, k) {
      const g = ctx; g.lineCap = 'round'; const H = sim.parts.filter(p => p.hot && p.st === 0);
      for (const [w, c, q] of [[17, 'rgba(255,214,140,.13)', 1], [8, 'rgba(255,232,186,.3)', 0.72], [3, 'rgba(255,250,236,.85)', 0.45]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const p of H) { const s = Math.sign(p.vx), l = Math.min(Math.abs(p.x) - 384, 230 * (k < 1 ? 0.6 : 1)) * q; if (l < 2) continue; g.moveTo(p.x, p.y); g.lineTo(p.x - s * l, p.y - p.vy / Math.abs(p.vx) * l); } g.stroke(); }
      if (sim.flash.length) { g.beginPath(); for (const f of sim.flash) { const u = f.t / 0.28, a = 10 + u * 34 + f.r, n = f.s > 0 ? Math.PI : 0; for (const d of [-0.9, -0.3, 0.35, 0.95]) { const c = Math.cos(n + d), q = Math.sin(n + d); g.moveTo(f.x + c * a * 0.55, f.y + q * a * 0.55); g.lineTo(f.x + c * a * (1.05 - u * 0.4), f.y + q * a * (1.05 - u * 0.4)); } } g.strokeStyle = 'rgba(255,226,160,.6)'; g.lineWidth = 3.5; g.stroke(); }
      g.lineCap = 'butt'; MK.streaks(sim.parts, 0.014 * k, 'rgba(232,224,206,.4)', 2.6e5);
    }
    function glow(sim) { if (sim.bareT > 0) { const g = ctx; g.fillStyle = `rgba(255,190,90,${0.22 * sim.bareT})`; two((s) => { if (sim.bedAt(s > 0 ? 1 : 0, VG.YM) < 14) g.fillRect(s > 0 ? XW - 5 : -XW, VG.YM - 50, 5, 100); }); } }
    function mark(p, t) { const g = ctx; g.strokeStyle = `rgba(255,140,30,${0.6 + 0.4 * Math.sin(t * 12)})`; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, p.r + 9, 0, TAU); g.stroke(); }
    return { near, dyn };
  })();
  VsiSim.prototype.pileSizes = function () { return [3, 9, 24]; };
  VsiSim.prototype.near = function (g) { VsiArt.near(g, this); };
  VsiSim.prototype.paint = function (P) { MK.fx(this); sweepSprites({ rocks: this.rocks }, P.dt); const [jx, jy] = MK.jolt(this); P.at(jx + (this.vib > 0.2 ? Math.sin(this.time * 43) * this.vib * 2.5 : 0), jy, 1, () => MK.lens(() => VsiArt.dyn(this, P))); };
