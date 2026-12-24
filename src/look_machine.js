'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   look_machine.js — the crusher, the stones and the dust in the "New" graphics (look.js has the place around them).
   The machine is drawn as a cutaway model: thick castings with deep pockets between the ribs, a red cut face, polished
   and worn steel. Everything here is painted into the cached layers and sprites of render.js; each frame only the light on
   the stones, the dust and the feeder are drawn. The outlines are the ones the physics uses. The sun: upper left.
   ============================================================ */
const LookM = (() => {
  let E = null; const bind = (e) => { E = e; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, SX = -0.6, SY = -0.8;                    // SX, SY: towards the sun
  const lin = (g, x0, y0, x1, y1, ...s) => { const l = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of s) l.addColorStop(t, c); return l; };
  const poly = (g, P) => { g.beginPath(); for (let i = 0; i < P.length; i++) i ? g.lineTo(P[i][0], P[i][1]) : g.moveTo(P[i][0], P[i][1]); g.closePath(); };
  const box = (P) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
  const WARM = [255, 238, 200], COOL = [14, 20, 44];
  // the paint of a tier, cleaner and deeper than on the old picture
  const rich = (p) => { const m = (p[0] + p[1] + p[2]) / 3, k = 1.42; return [0, 1, 2].map(i => clamp((m + (p[i] - m) * k) * 1.02, 0, 255)); };
  // each edge of a polygon with its inward normal
  function edges(P, f) { let cx = 0, cy = 0; for (const [x, y] of P) { cx += x / P.length; cy += y / P.length; } for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (nx * (cx - a[0]) + ny * (cy - a[1]) < 0) { nx = -nx; ny = -ny; } f(a, b, nx, ny, nx * SX + ny * SY); } }
  function band(g, a, b, nx, ny, w, c, al) { g.fillStyle = lin(g, a[0], a[1], a[0] + nx * w, a[1] + ny * w, [0, rgb(c, al)], [1, rgb(c, 0)]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + nx * w, b[1] + ny * w); g.lineTo(a[0] + nx * w, a[1] + ny * w); g.fill(); }
  // a raised, painted casting: the light runs across it, its edges are rounded off, dust lies low on it
  function slab(g, P, col, o = {}) {
    const [x0, y0, x1, y1] = box(P), w = o.w || 9; poly(g, P); g.fillStyle = lin(g, x0, y0, x0 + (x1 - x0) * 0.7, y1, [0, rgb(mix(col, WARM, 0.34))], [0.3, rgb(mix(col, WARM, 0.08))], [0.62, rgb(mix(col, COOL, 0.12))], [1, rgb(mix(col, COOL, 0.46))]); g.fill();
    g.save(); g.clip(); g.fillStyle = E.pat('noise'); g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 1;
    edges(P, (a, b, nx, ny, d) => { if (d < -0.1) { band(g, a, b, nx, ny, w * 0.9, WARM, 0.75 * -d); } else if (d > 0.1) band(g, a, b, nx, ny, w * 1.5, COOL, 0.62 * d); });
    g.restore(); poly(g, P); g.strokeStyle = 'rgba(8,12,24,.75)'; g.lineWidth = 2; g.stroke();
  }
  // a pocket sunk into a casting: the upper and left walls throw their shadow into it, the lower lip catches the sun
  function pocket(g, P, col, d = 26) {
    const [x0, y0, x1, y1] = box(P); poly(g, P); g.fillStyle = lin(g, x0, y0, x0 + (x1 - x0) * 0.6, y1, [0, rgb(mix(col, COOL, 0.66))], [0.5, rgb(mix(col, COOL, 0.4))], [1, rgb(mix(col, COOL, 0.24))]); g.fill();
    g.save(); g.clip(); g.fillStyle = E.pat('noise'); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
    edges(P, (a, b, nx, ny, s) => { if (s < 0) band(g, a, b, nx, ny, d * 1.7 * -s, [4, 7, 18], 0.78); });
    edges(P, (a, b, nx, ny, s) => { if (s > 0.1) { const w = d * 0.34; g.fillStyle = rgb(mix(col, WARM, 0.3 * s + 0.1)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + nx * w, b[1] + ny * w); g.lineTo(a[0] + nx * w, a[1] + ny * w); g.fill(); band(g, [a[0] + nx * w, a[1] + ny * w], [b[0] + nx * w, b[1] + ny * w], nx, ny, w, [4, 7, 18], 0.3); } });
    g.restore();
    edges(P, (a, b, nx, ny, s) => { g.strokeStyle = s > 0 ? rgb(mix(col, WARM, 0.75), 0.9) : 'rgba(4,7,18,.8)'; g.lineWidth = s > 0 ? 2.4 : 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  }
  // a hexagon bolt on its washer; rust: how much has run down from it
  function bolt(g, x, y, r, rust = 0) {
    if (rust > 0.04) { const l = r * (5 + ((x * 7 + y * 3) % 7)); g.fillStyle = lin(g, 0, y, 0, y + l, [0, `rgba(122,58,22,${Math.min(0.75, rust * 1.3)})`], [1, 'rgba(122,58,22,0)']); g.beginPath(); g.moveTo(x - r * 0.75, y); g.lineTo(x + r * 0.75, y); g.lineTo(x + r * 0.25, y + l); g.lineTo(x - r * 0.35, y + l * 0.8); g.fill(); }
    g.fillStyle = 'rgba(4,7,18,.55)'; g.beginPath(); g.ellipse(x + r * 0.45, y + r * 0.6, r * 1.45, r * 1.35, 0, 0, TAU); g.fill();
    g.fillStyle = lin(g, x - r, y - r, x + r, y + r, [0, '#b9bdc2'], [1, '#565b63']); g.beginPath(); g.arc(x, y, r * 1.35, 0, TAU); g.fill();
    g.fillStyle = lin(g, x - r, y - r, x + r, y + r, [0, '#eceae2'], [0.45, '#8d929a'], [1, '#30343c']); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,12,20,.7)'; g.lineWidth = Math.max(0.8, r * 0.12); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.32, r * 0.36, r * 0.22, -0.7, 0, TAU); g.fill();
  }
  // paint knocked off an edge: bare metal with a dark rim
  function chips(g, ax, ay, bx, by, n, sd, s = 1) { const N = E.makeNoise(sd); for (let i = 0; i < n; i++) { const t = N.r(), x = ax + (bx - ax) * t, y = ay + (by - ay) * t, r = (2 + N.r() * N.r() * 9) * s; const P = []; for (let j = 0; j < 7; j++) { const a = j / 7 * TAU, q = 0.55 + N.r() * 0.5; P.push([x + Math.cos(a) * r * q * 1.5, y + Math.sin(a) * r * q * 0.62]); } poly(g, P); g.fillStyle = '#8f949a'; g.fill(); g.strokeStyle = 'rgba(70,36,20,.75)'; g.lineWidth = 1.1; g.stroke(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - r * 0.6, y - r * 0.35, r * 0.9, 1.2); } }
  const weld = (g, ax, ay, bx, by, col) => { const l = Math.hypot(bx - ax, by - ay), n = Math.floor(l / 6), ux = (bx - ax) / l, uy = (by - ay) / l; for (let i = 0; i < n; i++) { const x = ax + ux * (i * 6 + 3), y = ay + uy * (i * 6 + 3); g.fillStyle = rgb(mix(col, i % 2 ? WARM : COOL, 0.3)); g.beginPath(); g.ellipse(x, y, 3.6, 2.6, Math.atan2(uy, ux) + 0.5, 0, TAU); g.fill(); } };

  // ---------- the fixed frame, right of the jaw: one casting from the feeder down to the foundation ----------
  function frame(g, sim) {
    const G = Machine.G, T = sim.tier, c = rich(T.paint[0]), x0 = G.FX + 34, x1 = 1100, y0 = 262, y1 = G.BOT + 50, ru = T.rust;
    slab(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c, { w: 12 });
    // pockets between the ribs
    const X = [[x0 + 74, 712], [742, 906], [936, x1 - 18]], Y = [y0 + 34, 420, 570, 720, 870, 1020];
    for (let r = 0; r < 5; r++) for (const [a, b] of X) { const t = Y[r] + (r ? 17 : 0), u = Y[r + 1] - 13, k = 15; pocket(g, [[a + k, t], [b - k, t], [b, t + k], [b, u - k], [b - k, u], [a + k, u], [a, u - k], [a, t + k]], c, 30); }
    for (const y of Y.slice(1, 5)) { weld(g, x0 + 92, y - 9, 696, y - 9, c); g.fillStyle = 'rgba(206,184,146,.4)'; g.fillRect(x0 + 90, y + 13, 610, 3.5); chips(g, x0 + 80, y, 1080, y, 7, y | 0); }
    // under the feeder it is in shade; low down the dust sticks
    g.fillStyle = lin(g, 0, y0, 0, y0 + 54, [0, 'rgba(6,9,22,.55)'], [1, 'rgba(6,9,22,0)']); g.fillRect(x0, y0, x1 - x0, 54);
    g.fillStyle = lin(g, 0, y1 - 190, 0, y1, [0, 'rgba(176,152,116,0)'], [1, 'rgba(176,152,116,.42)']); g.fillRect(x0, y1 - 190, x1 - x0, 190);
    // rust that has run from the seams of an old machine
    if (ru > 0.03) { const N = E.makeNoise(71); for (let i = 0; i < 60 * ru + 6; i++) { const x = x0 + 40 + N.r() * (x1 - x0 - 50), y = Y[1 + (N.r() * 5 | 0)] + 4, l = 24 + N.r() * 130 * (0.4 + ru), w = 3 + N.r() * 11; g.fillStyle = lin(g, 0, y, 0, y + l, [0, `rgba(134,62,22,${0.25 + ru * 0.7})`], [1, 'rgba(134,62,22,0)']); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.7, y + l); g.lineTo(x + w * 0.3, y + l * 0.85); g.fill(); } }
    // the cut face: the frame is sawn open where the jaw plate sits, painted red like on a cutaway model
    const cx = x0 + 27; g.fillStyle = lin(g, x0, 0, cx, 0, [0, '#d8583a'], [0.5, '#b83d26'], [1, '#8c2a1b']); g.fillRect(x0, y0, 27, y1 - y0); g.save(); g.beginPath(); g.rect(x0, y0, 27, y1 - y0); g.clip(); g.strokeStyle = 'rgba(255,214,190,.3)'; g.lineWidth = 2.2; for (let y = y0 - 30; y < y1 + 30; y += 11) { g.beginPath(); g.moveTo(x0 - 2, y + 24); g.lineTo(cx + 2, y - 5); g.stroke(); } g.fillStyle = lin(g, 0, y0, 0, y1, [0, 'rgba(255,240,210,.22)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(20,8,20,.42)']); g.fillRect(x0, y0, 27, y1 - y0); g.restore();
    g.fillStyle = 'rgba(255,226,206,.85)'; g.fillRect(x0, y0, 2.2, y1 - y0); g.fillStyle = 'rgba(8,12,24,.7)'; g.fillRect(cx, y0, 2.4, y1 - y0); band(g, [cx + 2, y0], [cx + 2, y1], 1, 0, 16, COOL, 0.4);
    // the flange at the foot, with its big nuts
    slab(g, [[x0 + 29, y1 - 34], [x1, y1 - 34], [x1, y1], [x0 + 29, y1]], c, { w: 8 });
    for (let y = 330; y < G.BOT - 20; y += 110) bolt(g, G.FX + 84, y, 10.5, ru);
    for (const x of [640, 700, 812, 872, 985, 1045]) bolt(g, x, y1 - 17, 9, ru * 0.6);
    chips(g, cx + 6, y0 + 3, x1, y0 + 3, 16, 5);
  }
  // a sign plate or a control box stands a little out from the frame
  const drop = (g, x, y, w, h) => { g.fillStyle = 'rgba(4,7,18,.3)'; g.fillRect(x + 3, y + 5, w + 5, h + 7); g.fillStyle = 'rgba(4,7,18,.42)'; g.fillRect(x + 1, y + 2, w + 4, h + 5); };
  const glossy = (g, x, y, w, h) => { g.fillStyle = lin(g, x, y, x + w, y + h, [0, 'rgba(255,255,255,.34)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(10,14,30,.32)']); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h); g.fillStyle = 'rgba(10,14,30,.45)'; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h); };

  // ---------- the chamber: the far cheek with its bolted liner plates ----------
  function cheek(g, sim) {
    const G = Machine.G, c = rich(sim.tier.paint[0]), xb = G.FX + 60, yb = G.BOT + 40, P = [[60, 270], [xb, 270], [xb, yb], [250, yb]], N = E.makeNoise(33);
    g.save(); poly(g, P); g.clip(); g.fillStyle = '#14171e'; g.fillRect(60, 270, xb, yb);
    const hgt = 138; for (let r = 0, y = 292; y < yb; y += hgt, r++) for (let x = 52 - (r % 2) * 86; x < xb; x += 172) {
      const t = (y - 292) / (yb - 292), v = 0.92 + N.r() * 0.2, col = mul(mix([126, 134, 146], [40, 45, 58], Math.pow(t, 0.75)), v), a = [x + 3, y + 3], q = [x + 169, y + hgt - 3];
      g.fillStyle = lin(g, x, y, x + 90, y + hgt, [0, rgb(mix(col, WARM, 0.14))], [0.5, rgb(col)], [1, rgb(mix(col, COOL, 0.38))]); g.fillRect(a[0], a[1], 166, hgt - 6);
      // polished by the stones, more in the middle of the plate
      for (let i = 0; i < 16; i++) { const sx = x + 14 + N.r() * 140, sy = y + 10 + N.r() * 70, l = 16 + N.r() * 48; g.strokeStyle = N.r() < 0.6 ? `rgba(230,234,240,${0.05 + N.r() * 0.13 * (1 - t * 0.6)})` : 'rgba(6,8,16,.2)'; g.lineWidth = 0.8 + N.r() * 1.8; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (N.r() - 0.3) * 14, sy + l); g.stroke(); }
      g.fillStyle = `rgba(255,244,220,${0.42 * (1 - t * 0.7)})`; g.fillRect(a[0], a[1], 166, 2.6); g.fillStyle = `rgba(255,244,220,${0.2 * (1 - t * 0.7)})`; g.fillRect(a[0], a[1], 2.4, hgt - 6); g.fillStyle = 'rgba(4,6,14,.6)'; g.fillRect(a[0], q[1] - 3, 166, 3); g.fillRect(q[0] - 3, a[1], 3, hgt - 6);
      for (const [bx, by] of [[x + 22, y + 24], [x + 150, y + 24], [x + 22, y + hgt - 24], [x + 150, y + hgt - 24]]) { g.fillStyle = 'rgba(4,6,14,.75)'; g.beginPath(); g.arc(bx, by, 7.4, 0, TAU); g.fill(); g.fillStyle = lin(g, bx - 5, by - 5, bx + 5, by + 5, [0, rgb(mix(col, [255, 255, 255], 0.35))], [1, rgb(mix(col, COOL, 0.5))]); g.beginPath(); g.arc(bx + 0.6, by + 0.8, 5.4, 0, TAU); g.fill(); }
    }
    g.fillStyle = E.pat('noise'); g.fillRect(60, 270, xb, yb);
    // the sun falls in over the edge, and the deeper the darker
    g.fillStyle = lin(g, 0, 560, 0, yb, [0, 'rgba(5,7,16,0)'], [0.6, 'rgba(5,7,16,.42)'], [1, 'rgba(5,7,16,.78)']); g.fillRect(60, 270, xb, yb);
    g.globalCompositeOperation = 'screen'; g.fillStyle = lin(g, 130, 290, 330, 690, [0, 'rgba(255,226,172,.32)'], [1, 'rgba(255,226,172,0)']); g.beginPath(); g.moveTo(96, 290); g.lineTo(330, 290); g.lineTo(G.FX, 620); g.lineTo(G.FX, 820); g.lineTo(300, 700); g.fill(); g.globalCompositeOperation = 'source-over';
    band(g, [G.FX, 290], [G.FX, yb], -1, 0, 90, [4, 6, 14], 0.62); band(g, [60, 292], [xb, 292], 0, 1, 34, [4, 6, 14], 0.55);
    g.restore();
    // the top edge of the side wall, painted, chipped by the stones that come in over it
    slab(g, [[52, 264], [G.FX + 34, 264], [G.FX + 34, 292], [66, 292]], c, { w: 7 }); chips(g, 90, 267, G.FX, 267, 15, 9, 1.1); for (const x of [180, 270, 360, 450]) bolt(g, x, 279, 6.4, sim.tier.rust);
  }
  // ---------- the motor, seen from the end of its shaft (the belt runs to the pulley at 28, 905) ----------
  function motor(g) {
    const x = 28, y = 905, c = [38, 104, 176]; g.fillStyle = 'rgba(4,7,18,.4)'; g.beginPath(); g.ellipse(x + 16, y + 10, 62, 58, 0, 0, TAU); g.fill();
    slab(g, [[x - 74, 950], [x + 96, 950], [x + 96, 962], [x - 74, 962]], [92, 97, 104], { w: 5 }); slab(g, [[x - 58, 930], [x + 58, 930], [x + 66, 951], [x - 66, 951]], c, { w: 5 }); bolt(g, x - 54, 944, 5); bolt(g, x + 54, 944, 5);
    slab(g, [[x - 26, y - 66], [x + 30, y - 66], [x + 30, y - 40], [x - 26, y - 40]], c, { w: 5 });
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, l = -(Math.cos(a) * 0.6 + Math.sin(a) * 0.8) * -1, li = -(Math.cos(a) * -SX + Math.sin(a) * -SY); void l; g.fillStyle = rgb(mix(c, li > 0 ? WARM : COOL, Math.abs(li) * 0.5)); g.save(); g.translate(x, y); g.rotate(a); g.fillRect(36, -2.2, 18, 4.4); g.restore(); }
    const r = g.createRadialGradient(x - 16, y - 20, 4, x, y, 44); r.addColorStop(0, rgb(mix(c, WARM, 0.5))); r.addColorStop(0.5, rgb(c)); r.addColorStop(1, rgb(mix(c, COOL, 0.6))); g.fillStyle = r; g.beginPath(); g.arc(x, y, 43, 0, TAU); g.fill(); g.strokeStyle = 'rgba(6,10,24,.7)'; g.lineWidth = 2; g.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; bolt(g, x + Math.cos(a) * 34, y + Math.sin(a) * 34, 3.6); }
    // the pulley: turned steel
    const p = g.createRadialGradient(x - 7, y - 9, 2, x, y, 25); p.addColorStop(0, '#f0f0ec'); p.addColorStop(0.5, '#8e939a'); p.addColorStop(1, '#30343b'); g.fillStyle = 'rgba(4,7,18,.5)'; g.beginPath(); g.arc(x + 4, y + 6, 26, 0, TAU); g.fill(); g.fillStyle = p; g.beginPath(); g.arc(x, y, 25, 0, TAU); g.fill(); g.strokeStyle = 'rgba(10,12,20,.6)'; for (const q of [22.5, 19, 12]) { g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, q, 0, TAU); g.stroke(); } g.fillStyle = '#17191e'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill();
    g.fillStyle = '#e8e2d0'; g.fillRect(x - 18, y - 60, 26, 13);
  }
  // the steel lip over the top of the swing jaw: worn bright where the stones slide in
  function lip(g, P) {
    slab(g, P, [112, 106, 100], { w: 9 }); g.save(); poly(g, P); g.clip(); g.fillStyle = lin(g, 0, 150, 0, 312, [0, 'rgba(140,66,26,.1)'], [1, 'rgba(140,66,26,.5)']); g.fillRect(-40, 150, 170, 170); g.strokeStyle = 'rgba(255,252,240,.85)'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 150); g.lineTo(124, 288); g.stroke(); g.strokeStyle = 'rgba(210,214,220,.5)'; g.lineWidth = 16; g.stroke(); g.restore(); bolt(g, 28, 212, 7, 0.4); bolt(g, 70, 262, 7, 0.4); bolt(g, -12, 268, 7, 0.4);
  }

  // ---------- the swing jaw (local to the eccentric shaft) ----------
  function pitman(ctx, M, T, wear) {
    const c = rich(T.paint[0]), Ft = M.Ft, Fb = M.Fb, n = M.fn, k = 30, bt = [Ft.x - n.x * k, Ft.y - n.y * k - 8], bb = [Fb.x - n.x * k, Fb.y - n.y * k + 18], rb = [Fb.x - n.x * k - 90, Fb.y + 30], at = (t, u) => { const ax = bt[0] + (bb[0] - bt[0]) * t, ay = bt[1] + (bb[1] - bt[1]) * t, bx = -70 + (rb[0] + 70) * t, by = 40 + (rb[1] - 40) * t; return [ax + (bx - ax) * u, ay + (by - ay) * u]; };
    slab(ctx, [[-50, -60], [40, -60], [Ft.x + 6, Ft.y - 10], bt, bb, rb, [-70, 40]], c, { w: 13 });
    // the web between the flanges, with slanting ribs across
    for (let i = 0; i < 6; i++) { const a = 0.115 + i * 0.142, b = a + 0.118; pocket(ctx, [at(a, 0.22), at(a + 0.022, 0.8), at(b, 0.8), at(b - 0.022, 0.22)], c, 24); }
    ctx.save(); poly(ctx, [[-50, -60], [40, -60], [Ft.x + 6, Ft.y - 10], bt, bb, rb, [-70, 40]]); ctx.clip(); chips(ctx, at(0.1, 0.06)[0], at(0.1, 0.06)[1], bb[0] - 8, bb[1], 14, 13); chips(ctx, -66, 60, rb[0] + 4, rb[1] - 20, 9, 15); ctx.restore(); for (const t of [0.09, 0.95]) bolt(ctx, at(t, 0.5)[0], at(t, 0.5)[1], 7, T.rust);
    // the bearing housing with its steel cover
    ctx.fillStyle = 'rgba(4,7,18,.5)'; ctx.beginPath(); ctx.arc(7, 9, 60, 0, TAU); ctx.fill(); const r = ctx.createRadialGradient(-20, -26, 4, 0, 0, 60); r.addColorStop(0, rgb(mix(c, WARM, 0.55))); r.addColorStop(0.55, rgb(c)); r.addColorStop(1, rgb(mix(c, COOL, 0.62))); ctx.fillStyle = r; ctx.beginPath(); ctx.arc(0, 0, 58, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(6,10,24,.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#14161b'; ctx.beginPath(); ctx.arc(0, 0, 45, 0, TAU); ctx.fill(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, v = Math.pow(Math.abs(Math.cos(a - 0.93)), 5); ctx.fillStyle = rgb(mix([88, 94, 102], [246, 246, 240], v)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 42, a, a + TAU / 24 + 0.02); ctx.fill(); }
    ctx.strokeStyle = 'rgba(20,24,34,.3)'; ctx.lineWidth = 1; for (const q of [36, 30, 24]) { ctx.beginPath(); ctx.arc(0, 0, q, 0, TAU); ctx.stroke(); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; bolt(ctx, Math.cos(a) * 33, Math.sin(a) * 33, 4); }
    ctx.fillStyle = '#24272d'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); ctx.fillStyle = '#c9ccd0'; ctx.beginPath(); ctx.arc(-1, -1, 9, 0, TAU); ctx.fill();
    plate(ctx, [[Ft.x, Ft.y - 8], [Fb.x, Fb.y + 18], bb, bt], M.teethM, wear, 5);
  }
  // a jaw plate of manganese steel: dark casting, a groove behind every tooth, the teeth ground bright by the stones.
  // P: front top, front bottom, back bottom, back top
  function plate(ctx, P, teeth, wear, nb) {
    const [a, b, c, d] = P, nx = d[0] - a[0], ny = d[1] - a[1]; poly(ctx, P); ctx.fillStyle = lin(ctx, a[0], a[1], d[0], d[1], [0, '#a7aaa8'], [0.28, '#787a78'], [0.7, '#4c4e51'], [1, '#26282d']); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = E.pat('noise'); ctx.fill();
    for (const t of teeth) { const v = t.lv, w = 0.62; ctx.fillStyle = 'rgba(10,12,18,.5)'; ctx.beginPath(); ctx.moveTo(v[3].x, v[3].y - 2.6); ctx.lineTo(v[3].x + nx * w, v[3].y + ny * w - 1); ctx.lineTo(v[3].x + nx * w, v[3].y + ny * w + 1); ctx.lineTo(v[3].x, v[3].y + 2.8); ctx.fill(); ctx.strokeStyle = 'rgba(255,252,240,.34)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y + 2.5); ctx.lineTo(v[0].x + nx * w * 0.8, v[0].y + ny * w * 0.8 + 2.5); ctx.stroke(); }
    ctx.fillStyle = lin(ctx, 0, a[1], 0, b[1], [0, 'rgba(255,240,206,.2)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(6,9,22,.42)']); ctx.fill(); ctx.restore(); poly(ctx, P); ctx.strokeStyle = 'rgba(6,8,16,.8)'; ctx.lineWidth = 1.8; ctx.stroke();
    for (let i = 0; i < nb; i++) { const t = (i + 0.6) / nb; bolt(ctx, a[0] + (b[0] - a[0]) * t + nx * 0.76, a[1] + (b[1] - a[1]) * t + ny * 0.76, 5.2); }
    for (let i = 0; i < teeth.length; i++) {
      const v = teeth[i].lv, w = clamp(wear ? wear[i] : 0, 0, 1.2), m = { x: (v[0].x + v[3].x) / 2, y: (v[0].y + v[3].y) / 2 }, q = { x: (v[1].x + v[2].x) / 2, y: (v[1].y + v[2].y) / 2 }, path = () => { ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y); ctx.quadraticCurveTo(v[1].x, v[1].y, q.x, q.y); ctx.quadraticCurveTo(v[2].x, v[2].y, v[3].x, v[3].y); ctx.closePath(); };
      path(); ctx.fillStyle = lin(ctx, v[0].x, v[0].y, v[3].x, v[3].y, [0, '#9a9c9b'], [0.32, rgb(mix([190, 192, 188], [250, 249, 242], Math.min(1, w * 1.6)))], [0.62, '#7c7e80'], [1, '#26282e']); ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.65)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,250,${0.6 + Math.min(0.4, w)})`; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo((v[0].x + v[1].x) / 2, (v[0].y + v[1].y) / 2); ctx.quadraticCurveTo(v[1].x, v[1].y, q.x, q.y); ctx.stroke(); void m;
    }
  }
  function fixedJaw(ctx, M, wear) { const v = M.fix.shapes[0].lv, G = Machine.G; void v; plate(ctx, [[G.FX, G.TOP - 6], [G.FX, G.BOT + 24], [G.FX + 40, G.BOT + 24], [G.FX + 40, G.TOP - 6]], M.teethF, wear, 6); }

  // ---------- the flywheel: a is turned, b (the light) stays ----------
  function wheel(g, s, R, paint) {
    const c = rich(paint), ring = (q, r0, r1, f) => { q.fillStyle = f; q.beginPath(); q.arc(0, 0, r1, 0, TAU); q.arc(0, 0, r0, 0, TAU, true); q.fill(); };
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); const q = (a, b, f) => { g.beginPath(); g.moveTo(R * 0.14, -a); g.quadraticCurveTo(R * 0.4, -a * 0.72, R * 0.86, -b); g.lineTo(R * 0.86, b); g.quadraticCurveTo(R * 0.4, a * 0.72, R * 0.14, a); g.closePath(); g.fillStyle = f; g.fill(); }; q(34, 36, rgb(mix(c, COOL, 0.72))); q(30, 31, rgb(mix(c, COOL, 0.28))); q(17, 17, rgb(mix(c, WARM, 0.1))); q(5, 5, rgb(mix(c, WARM, 0.42))); g.restore(); }
    const rr = g.createRadialGradient(0, 0, R * 0.8, 0, 0, R); rr.addColorStop(0, rgb(mix(c, COOL, 0.75))); rr.addColorStop(0.2, rgb(mix(c, COOL, 0.3))); rr.addColorStop(0.42, rgb(mix(c, WARM, 0.26))); rr.addColorStop(0.72, rgb(c)); rr.addColorStop(1, rgb(mix(c, COOL, 0.6))); ring(g, R * 0.81, R, rr);
    for (let i = 0; i < 4; i++) { const q = R * (0.905 + i * 0.024); g.lineWidth = R * 0.011; g.strokeStyle = 'rgba(4,8,20,.72)'; g.beginPath(); g.arc(0, 0, q, 0, TAU); g.stroke(); g.lineWidth = R * 0.004; g.strokeStyle = rgb(mix(c, WARM, 0.6), 0.6); g.beginPath(); g.arc(0, 0, q + R * 0.009, 0, TAU); g.stroke(); }
    ring(g, 0, R * 0.2, rgb(mix(c, COOL, 0.2))); g.strokeStyle = 'rgba(4,8,20,.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.2, 0, TAU); g.stroke(); ring(g, 0, R * 0.135, '#6f757d'); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.52; bolt(g, Math.cos(a) * R * 0.168, Math.sin(a) * R * 0.168, R * 0.018); } g.fillStyle = '#15171c'; g.fillRect(-R * 0.018, -R * 0.13, R * 0.036, R * 0.05); g.fillStyle = '#ffc52e'; g.fillRect(R * 0.62, -9, R * 0.18, 18);
    // the light that stays: the inside of the rim, the sunny and the shaded side, a polished shaft
    s.save(); s.beginPath(); s.arc(0, 0, R * 0.81, 0, TAU); s.arc(9, 12, R * 0.8, 0, TAU, true); s.fillStyle = 'rgba(3,6,16,.6)'; s.fill('evenodd'); s.restore();
    const arc = (r, w, a, b, col, al) => { for (let i = 0; i < 72; i++) { const t0 = a + (b - a) * i / 72, t1 = a + (b - a) * (i + 1) / 72, v = Math.sin((i + 0.5) / 72 * Math.PI); s.strokeStyle = rgb(col, al * v); s.lineWidth = w; s.beginPath(); s.arc(0, 0, r, t0, t1); s.stroke(); } };
    arc(R * 0.905, R * 0.18, 2.9, 5.4, WARM, 0.42); arc(R * 0.905, R * 0.18, -0.35, 2.3, [3, 6, 18], 0.62); arc(R - 2.5, 5, 3, 5.4, [255, 252, 236], 1); arc(R * 0.875, R * 0.016, 3.2, 5, [255, 252, 236], 0.75);
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, v = Math.pow(Math.abs(Math.cos(a - 0.93)), 6); s.fillStyle = rgb(mix([80, 86, 94], [255, 255, 250], v)); s.beginPath(); s.moveTo(0, 0); s.arc(0, 0, R * 0.075, a, a + TAU / 20 + 0.03); s.fill(); }
  }

  // ---------- the feeder: a trough of steel plate, seen from the side ----------
  function feeder(ctx, sim, time, front) {
    const G = Machine.G, F = G.FEED, mm = sim.mmpx, v = sim.m.feedV || 0, P = (x) => x / mm, amp = v > 0 ? 1.6 : 0, j = Math.sin(time * TAU * 16) * amp, jx = Math.cos(time * TAU * 16) * amp * 0.6, w = F.x1 - F.x0, h = F.y1 - F.y0, X = (k) => F.x0 + w * k + jx, Y = (k) => F.y0 + h * k + j, xr = Math.min(F.x1, E.seen.x1 + 60), kr = Math.min(1, (xr - F.x0) / w);
    const bar = (o0, o1, f, k0 = 0, k1 = kr) => { ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(X(k0), Y(k0) + o0); ctx.lineTo(X(k1), Y(k1) + o0); ctx.lineTo(X(k1), Y(k1) + o1); ctx.lineTo(X(k0), Y(k0) + o1); ctx.fill(); }, sH = P(260);
    if (!front) {
      const st = Math.max(118, P(420)) / w; bar(-sH, 26, lin(ctx, 0, F.y0 - sH - 30, 0, F.y0 + 20, [0, '#8a9099'], [0.5, '#585e68'], [1, '#262a33'])); bar(-sH, -sH + 4, 'rgba(255,246,224,.8)'); bar(-sH + 4, -sH + 12, 'rgba(8,10,20,.35)');
      for (let k = st * 0.6; k < kr; k += st) { ctx.fillStyle = 'rgba(6,8,18,.55)'; ctx.fillRect(X(k), Y(k) - sH + 6, 3.5, sH - 6); ctx.fillStyle = 'rgba(255,246,224,.28)'; ctx.fillRect(X(k) + 3.5, Y(k) - sH + 6, 2.2, sH - 6); for (const q of [0.24, 0.76]) { const bx = X(k) + 22, by = Y(k) - sH * (1 - q); ctx.fillStyle = 'rgba(6,8,18,.6)'; ctx.beginPath(); ctx.arc(bx + 1.5, by + 2, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#a4a9b1'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, TAU); ctx.fill(); } }
      bar(0, 11, lin(ctx, 0, F.y0 - 6, 0, F.y0 + 12, [0, '#d3d5d6'], [1, '#6b6f75'])); ctx.fillStyle = '#1d1f25'; for (let k = 0.015; k < 0.26; k += 0.035) { ctx.fillRect(X(k), Y(k) + 1, 11, 26); ctx.fillStyle = '#1d1f25'; }
      return;
    }
    const y = F.y0 + h * kr * 0.5; bar(4, 38, lin(ctx, 0, y + 4, 0, y + 40, [0, '#ffd65c'], [0.25, '#eba51a'], [0.7, '#c47e0c'], [1, '#6e4306'])); bar(4, 7, 'rgba(255,250,224,.95)'); bar(35, 38, 'rgba(40,22,4,.7)'); bar(38, 54, lin(ctx, 0, y + 38, 0, y + 56, [0, 'rgba(6,9,22,.42)'], [1, 'rgba(6,9,22,0)']));
    // the lip is striped, bolts along the beam
    { const kk = Math.min(kr, 96 / w); ctx.save(); ctx.beginPath(); ctx.moveTo(X(0), Y(0) + 8); ctx.lineTo(X(kk), Y(kk) + 8); ctx.lineTo(X(kk), Y(kk) + 34); ctx.lineTo(X(0), Y(0) + 34); ctx.clip(); ctx.fillStyle = 'rgba(20,20,26,.9)'; for (let i = 0; i < 5; i++) { const q = X(0) + i * 24; ctx.beginPath(); ctx.moveTo(q + 12, Y(0) - 6); ctx.lineTo(q + 24, Y(0) - 6); ctx.lineTo(q + 8, Y(0) + 40); ctx.lineTo(q - 4, Y(0) + 40); ctx.fill(); } ctx.restore(); }
    for (let k = 130 / w; k < kr; k += 88 / w) { const bx = X(k), by = Y(k) + 21; ctx.fillStyle = 'rgba(40,22,4,.6)'; ctx.beginPath(); ctx.arc(bx + 1.6, by + 2, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#b8bcc2'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(bx - 2.5, by - 3, 2.4, 2); }
    if (kr === 1) { ctx.fillStyle = lin(ctx, X(1) - 10, 0, X(1) + 30, 0, [0, '#7a808a'], [1, '#2c3038']); ctx.fillRect(X(1) - 10, Y(1) - P(300), 40, P(300) + 34); }
    for (const k of [0.12, 0.42]) { const qx = X(k), y0 = Y(k) + 38, y1 = 262; if (y1 <= y0 + 6 || k > kr) continue; for (const [c, lw, o] of [['#15171c', 9, 0], ['#8f959e', 5, 0], ['#eceef0', 1.6, -1]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(qx + (i % 2 ? 11 : -11) + o, y0 + (y1 - y0) * i / 6 + o); ctx.stroke(); } }
    if (0.7 < kr) { const x = X(0.7), yy = Y(0.7) + 20, a = P(170), b = P(120); ctx.fillStyle = lin(ctx, x - a, yy - b, x + a * 0.6, yy + b, [0, '#8fc0ec'], [0.4, '#2f76ba'], [1, '#10294a']); ctx.beginPath(); ctx.ellipse(x, yy, a, b, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(6,10,24,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#c6cacf'; ctx.beginPath(); ctx.arc(x, yy, P(50), 0, TAU); ctx.fill(); }
  }

  // ---------- toggle plate, seat, tension rod ----------
  function toggle(ctx, sim, a, b) {
    const M = sim.m, c = rich(sim.tier.paint[0]), ln = (x0, y0, x1, y1, ...s) => { ctx.lineCap = 'round'; for (const [col, w, ox, oy] of s) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0 + (ox || 0), y0 + (oy || 0)); ctx.lineTo(x1 + (ox || 0), y1 + (oy || 0)); ctx.stroke(); } ctx.lineCap = 'butt'; };
    ctx.fillStyle = 'rgba(4,7,18,.5)'; ctx.fillRect(b.x - 84, b.y - 38, 72, 92); ctx.fillStyle = lin(ctx, b.x - 90, b.y - 46, b.x - 30, b.y + 46, [0, rgb(mix(c, WARM, 0.4))], [0.4, rgb(c)], [1, rgb(mix(c, COOL, 0.55))]); ctx.fillRect(b.x - 90, b.y - 46, 70, 92); ctx.strokeStyle = 'rgba(6,10,24,.8)'; ctx.lineWidth = 2; ctx.strokeRect(b.x - 90, b.y - 46, 70, 92);
    if (sim.up.hydro) { ctx.fillStyle = lin(ctx, 0, b.y - 15, 0, b.y + 15, [0, '#ffe08a'], [0.4, '#e0a21d'], [1, '#6e4a08']); ctx.fillRect(b.x - 88, b.y - 15, 70, 30); ctx.fillStyle = lin(ctx, 0, b.y - 8, 0, b.y + 8, [0, '#fff'], [0.5, '#b9bec4'], [1, '#5d636b']); ctx.fillRect(b.x - 20, b.y - 8, 20, 16); }
    else { const n = clamp(Math.round((M.Sset - M.S0.x + 200) / 18), 1, 20); for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#7f848b' : '#d2d5d8'; ctx.fillRect(b.x - 22 - i * 3.2 + (M.S.x - M.Sset), b.y - 32, 3, 64); } }
    const st = [['#0c0e13', 24], ['#4d525b', 18], ['#8d939c', 9, -1.5, -3], ['rgba(255,255,250,.75)', 2.4, -2, -5.5]];
    if (M.toggleBroken) { ln(a.x, a.y, a.x - 30, a.y + 34, ...st); ln(b.x, b.y, b.x + 26, b.y + 40, ...st); } else ln(a.x, a.y, b.x, b.y, ...st);
    const r0 = { x: a.x - 30, y: a.y + 30 }, r1 = { x: b.x - 70, y: b.y + 70 }; ln(r0.x, r0.y, r1.x, r1.y, ['#0c0e13', 9], ['#9298a1', 5], ['#f0f1f2', 1.4, -1, -1]);
    const sp = (col, w, o) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const t = 0.5 + i / 14 * 0.42, s = i % 2 ? 10 : -10; ctx.lineTo(r0.x + (r1.x - r0.x) * t + s * 0.7 + o, r0.y + (r1.y - r0.y) * t - s * 0.7 + o); } ctx.stroke(); }; sp('#5a140a', 7.5, 0); sp('#e2482a', 4.6, -0.4); sp('rgba(255,206,184,.8)', 1.2, -1.4);
  }

  // ---------- stones ----------
  // into the stone's own picture (made only when the stone changes): its colour turned up, so the rock types differ, and grain
  const TINT = { marmor: [[250, 240, 218], 0.26], gneis: [[118, 124, 146], 0.26], skifer: [[104, 68, 42], 0.38], granitt: [[214, 122, 96], 0.36], gabbro: [[18, 38, 44], 0.46] };
  function stone(g, r, R) { const t = TINT[r.mat.key]; if (!t) return; g.fillStyle = rgb(t[0], t[1]); g.fillRect(-R - 4, -R - 4, R * 2 + 8, R * 2 + 8); if (R > 9) { g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.55; g.save(); g.translate((r.id * 37) % 200, (r.id * 61) % 200); g.scale(0.7, 0.7); g.fillStyle = E.pat('rockgrain'); g.fillRect(-R * 4 - 300, -R * 4 - 300, R * 8 + 600, R * 8 + 600); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } }
  // every frame: a stone is a chunk with broken faces; each face is as bright as it is turned to the sun
  const hash = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
  function facets(ctx, b, r, L, spx) {
    const p = r.poly, n = p.length, R = r.rad, ca = Math.cos(b.a), sa = Math.sin(b.a), steel = r.steel, soil = r.mat.soil, C = Math.min(1.15, L.contrast + 0.15), lx = L.lx, ly = L.ly;
    if (!r._in || r._inP !== p) { r._inP = p; const q = r._in = [], id = r.id || 1, ox = (hash(id, 1) - 0.5) * R * 0.3, oy = (hash(id, 2) - 0.5) * R * 0.3; for (let i = 0; i < n; i++) { const k = steel ? 0.86 : soil ? 0.72 : n > 7 ? 0.6 + hash(id, i + 5) * 0.12 : 0.46 + hash(id, i + 5) * 0.3; q.push(p[i].x * k + ox * (1 - k), p[i].y * k + oy * (1 - k)); } }
    const q = r._in, small = R * spx < 5;
    // two or three brushes instead of one gradient per face
    for (let i = 0; i < n; i++) {
      const a = p[i], e = p[(i + 1) % n], i1 = (i + 1) % n * 2; let nx = e.y - a.y, ny = a.x - e.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * a.x + ny * a.y < 0) { nx = -nx; ny = -ny; }
      const d = (nx * ca - ny * sa) * lx + (nx * sa + ny * ca) * ly, k = soil ? 0.6 : 1; if (small && d > -0.2 && d < 0.3) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(e.x, e.y); ctx.lineTo(q[i1], q[i1 + 1]); ctx.lineTo(q[i * 2], q[i * 2 + 1]); ctx.closePath();
      ctx.fillStyle = d > 0 ? `rgba(255,244,214,${0.4 * d * C * k})` : `rgba(10,14,34,${(0.1 - 0.62 * d) * C * k})`; ctx.fill();
    }
    if (!small && !soil) { ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(q[i * 2], q[i * 2 + 1]) : ctx.moveTo(q[0], q[1]); ctx.closePath(); ctx.fillStyle = `rgba(255,248,230,${0.1 * C})`; ctx.fill(); ctx.strokeStyle = `rgba(255,250,236,${0.15 * C})`; ctx.lineWidth = Math.max(0.7 / spx, Math.min(1.8, R * 0.03)); ctx.stroke(); }
  }
  // the shadow of a stone on whatever lies behind it (the plates, the stones drawn before it)
  function stoneShadow(ctx, b, L) { const p = b.rock.poly, c = Math.cos(b.a), s = Math.sin(b.a), o = Math.min(11, 3 + b.rock.rad * 0.13); ctx.fillStyle = `rgba(4,6,16,${0.2 + L.shadow * 0.8})`; ctx.beginPath(); for (let i = 0; i < p.length; i++) { const x = b.x + o * 0.8 + p[i].x * c - p[i].y * s, y = b.y + o + p[i].x * s + p[i].y * c; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fill(); }

  // ---------- dust: torn wisps instead of round blobs ----------
  const puffs = [];
  function puff(i) {
    if (puffs[i]) return puffs[i]; const n = 96, c = E.off(n, n), g = c.getContext('2d'), m = g.createImageData(n, n), N = E.makeNoise(301 + i * 17);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n - 0.5) * 2, v = (y / n - 0.5) * 2, d = Math.hypot(u, v), f = N.fbm(x / 20 + i * 9, y / 20, 5), e = clamp((1 - d) * 1.6, 0, 1), a = clamp((f - 0.42) * 3.4, 0, 1) * e * e * (3 - 2 * e), o = (y * n + x) * 4; m.data[o] = m.data[o + 1] = m.data[o + 2] = 255; m.data[o + 3] = a * 255; }
    g.putImageData(m, 0, 0); return puffs[i] = c;
  }
  return { bind, frame, drop, glossy, cheek, motor, lip, pitman, fixedJaw, wheel, feeder, toggle, stone, facets, stoneShadow, puff, slab, rich };
})();
