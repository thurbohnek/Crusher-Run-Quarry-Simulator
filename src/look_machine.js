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
  function frame(g, sim) { for (const it = frameGen(g, sim); !it.next().done;); }
  function* frameGen(g, sim) {
    const G = Machine.G, T = sim.tier, c = rich(T.paint[0]), x0 = G.FX + 34, x1 = 1100, y0 = 262, y1 = G.BOT + 50, ru = T.rust;
    slab(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c, { w: 12 });
    // pockets between the ribs
    const X = [[x0 + 74, 712], [742, 906], [936, x1 - 18]], Y = [y0 + 34, 420, 570, 720, 870, 1020];
    yield; for (let r = 0; r < 5; r++) for (const [a, b] of X) { if (r === 2 && a === X[0][0] || r === 4 && a === X[0][0]) yield; const t = Y[r] + (r ? 17 : 0), u = Y[r + 1] - 13, k = 15; pocket(g, [[a + k, t], [b - k, t], [b, t + k], [b, u - k], [b - k, u], [a + k, u], [a, u - k], [a, t + k]], c, 30); }
    for (const y of Y.slice(1, 5)) { weld(g, x0 + 92, y - 9, 696, y - 9, c); g.fillStyle = 'rgba(206,184,146,.4)'; g.fillRect(x0 + 90, y + 13, 610, 3.5); chips(g, x0 + 80, y, 1080, y, 7, y | 0); }
    yield;
    // under the feeder it is in shade; low down the dust sticks
    g.fillStyle = lin(g, 0, y0, 0, y0 + 54, [0, 'rgba(6,9,22,.55)'], [1, 'rgba(6,9,22,0)']); g.fillRect(x0, y0, x1 - x0, 54);
    g.fillStyle = lin(g, 0, y1 - 190, 0, y1, [0, 'rgba(176,152,116,0)'], [1, 'rgba(176,152,116,.42)']); g.fillRect(x0, y1 - 190, x1 - x0, 190);
    // rust that has run from the seams of an old machine
    if (ru > 0.03) { const N = E.makeNoise(71); for (let i = 0; i < 60 * ru + 6; i++) { const x = x0 + 40 + N.r() * (x1 - x0 - 50), y = Y[1 + (N.r() * 5 | 0)] + 4, l = 24 + N.r() * 130 * (0.4 + ru), w = 3 + N.r() * 11; g.fillStyle = lin(g, 0, y, 0, y + l, [0, `rgba(134,62,22,${0.25 + ru * 0.7})`], [1, 'rgba(134,62,22,0)']); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.7, y + l); g.lineTo(x + w * 0.3, y + l * 0.85); g.fill(); } }
    yield;
    // the cut face: the frame is sawn open where the jaw plate sits, painted red like on a cutaway model
    const cx = x0 + 27; g.fillStyle = lin(g, x0, 0, cx, 0, [0, '#d8583a'], [0.5, '#b83d26'], [1, '#8c2a1b']); g.fillRect(x0, y0, 27, y1 - y0); g.save(); g.beginPath(); g.rect(x0, y0, 27, y1 - y0); g.clip(); g.strokeStyle = 'rgba(255,214,190,.3)'; g.lineWidth = 2.2; for (let y = y0 - 30; y < y1 + 30; y += 11) { g.beginPath(); g.moveTo(x0 - 2, y + 24); g.lineTo(cx + 2, y - 5); g.stroke(); } g.fillStyle = lin(g, 0, y0, 0, y1, [0, 'rgba(255,240,210,.22)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(20,8,20,.42)']); g.fillRect(x0, y0, 27, y1 - y0); g.restore();
    g.fillStyle = 'rgba(255,226,206,.85)'; g.fillRect(x0, y0, 2.2, y1 - y0); g.fillStyle = 'rgba(8,12,24,.7)'; g.fillRect(cx, y0, 2.4, y1 - y0); band(g, [cx + 2, y0], [cx + 2, y1], 1, 0, 16, COOL, 0.4);
    // the flange at the foot, with its big nuts
    slab(g, [[x0 + 29, y1 - 34], [x1, y1 - 34], [x1, y1], [x0 + 29, y1]], c, { w: 8 });
    const sg = Render.plateRects(sim), C = sim.save && sim.save.cos, un = [sg.plate, sg.box]; if (C && C.decal && C.decalOn) un.push(sg.decal);   // no half bolts sticking out from under a sign
    for (let y = 330; y < G.BOT - 20; y += 110) if (!un.some(r => r.x0 < G.FX + 98 && r.y0 < y + 14 && r.y1 > y - 14)) bolt(g, G.FX + 84, y, 10.5, ru);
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
    // the front follows the line the teeth stand on, past both ends: the body's own corners are moved straight up and down, which
    // left a gap behind the teeth that grew towards the bottom (Ørjan, 25.12.2026)
    { const u = M.fu, e = -8 / u.y, f = 18 / u.y, A = [Ft.x + u.x * e, Ft.y - 8], B = [Fb.x + u.x * f, Fb.y + 18]; plate(ctx, [A, B, [B[0] - n.x * k, B[1] - n.y * k], [A[0] - n.x * k, A[1] - n.y * k]], M.teethM, wear, 5); }
  }
  // a jaw plate of manganese steel: dark casting, a groove behind every tooth, the teeth ground bright by the stones.
  // P: front top, front bottom, back bottom, back top
  function plate(ctx, P, teeth, wear, nb) {
    const [a, b, c, d] = P, nx = d[0] - a[0], ny = d[1] - a[1];
    // (plates to try) the front of the plate runs where the teeth stand, eaten into where it is worn
    const front = teeth[0].eaten ? teeth.flatMap(t => [t.art[0], t.art[3]]).sort((p, q) => p.y - q.y) : null, off = front && ((p) => { const k = ((p.x - a[0]) * nx + (p.y - a[1]) * ny) / (nx * nx + ny * ny); return [nx * k, ny * k]; });
    const out = () => { if (!front) return poly(ctx, P); const o = off(front[0]), q = off(front[front.length - 1]); ctx.beginPath(); ctx.moveTo(a[0] + o[0], a[1] + o[1]); for (const p of front) ctx.lineTo(p.x, p.y); ctx.lineTo(b[0] + q[0], b[1] + q[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); };
    out(); ctx.fillStyle = lin(ctx, a[0], a[1], d[0], d[1], [0, '#a7aaa8'], [0.28, '#787a78'], [0.7, '#4c4e51'], [1, '#26282d']); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = E.pat('noise'); ctx.fill();
    const W = teeth.map((t, i) => clamp(wear ? wear[i] : 0, 0, 1.2)), fresh = W.map(w => Math.max(0, 1 - w * 1.9)), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // a new casting is brown with mill scale; where the teeth are worn it is bare grey steel
    { const l = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); teeth.forEach((t, i) => l.addColorStop((i + 0.5) / teeth.length, `rgba(52,38,28,${0.6 * fresh[i]})`)); ctx.fillStyle = l; out(); ctx.fill(); }
    if (!teeth[0].flat) teeth.forEach((t, i) => { const v = t.art, w = 0.62, k = Math.max(0.12, 1 - W[i] * 0.85); ctx.fillStyle = `rgba(10,12,18,${0.5 * k})`; ctx.beginPath(); ctx.moveTo(v[3].x, v[3].y - 2.6); ctx.lineTo(v[3].x + nx * w, v[3].y + ny * w - 1); ctx.lineTo(v[3].x + nx * w, v[3].y + ny * w + 1); ctx.lineTo(v[3].x, v[3].y + 2.8); ctx.fill(); ctx.strokeStyle = `rgba(255,252,240,${0.3 * k})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y + 2.5); ctx.lineTo(v[0].x + nx * w * 0.8, v[0].y + ny * w * 0.8 + 2.5); ctx.stroke(); }); void len;
    ctx.fillStyle = lin(ctx, 0, a[1], 0, b[1], [0, 'rgba(255,240,206,.2)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(6,9,22,.42)']); ctx.fill(); ctx.restore(); out(); ctx.strokeStyle = 'rgba(6,8,16,.8)'; ctx.lineWidth = 1.8; ctx.stroke();
    const bk = nb === 6 ? 0.6 : 0.76;   // (the fixed jaw's back edge is behind the frame: its bolts sit further out, or the frame cuts them in half)
    for (let i = 0; i < nb; i++) { const t = (i + 0.6) / nb; bolt(ctx, a[0] + (b[0] - a[0]) * t + nx * bk, a[1] + (b[1] - a[1]) * t + ny * bk, 5.2); }
    const fl = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / fl, uy = (b[1] - a[1]) / fl, nl = Math.hypot(nx, ny);
    if (teeth[0].flat) return evenFace(ctx, P, teeth, W, fresh, front || [{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }]);
    const N = E.makeNoise(nb === 6 ? 811 : 397), R = teeth.map(() => [N.r(), N.r(), N.r(), N.r(), N.r(), N.r(), N.r(), N.r()]), at = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    // stone dust packed in the valleys, more of it the longer the plate has worked
    for (let i = 0; i + 1 < teeth.length; i++) { const A = teeth[i].art, B = teeth[i + 1].art, k = Math.min(1, W[i] * 4), t = 0.2 + 0.16 * R[i][0]; if (k < 0.1) continue; const p = at(A[3], A[2], t), q = at(B[0], B[1], t); ctx.fillStyle = `rgba(176,166,146,${0.75 * k})`; ctx.beginPath(); ctx.moveTo(A[3].x, A[3].y); ctx.lineTo(p.x, p.y); ctx.quadraticCurveTo((A[3].x + B[0].x) / 2, (A[3].y + B[0].y) / 2, q.x, q.y); ctx.lineTo(B[0].x, B[0].y); ctx.fill(); }
    for (let i = 0; i < teeth.length; i++) {
      const v = teeth[i].art, w = W[i], r = R[i], th = ((v[0].x - v[1].x) * nx + (v[0].y - v[1].y) * ny) / nl;
      // worn flat: no tooth left to draw, a ground face on the plate's own front (the teeth's line has sunk into the plate, the stones stop at the front)
      if (th < 1.5) {
        const s0 = (v[0].x - a[0]) * ux + (v[0].y - a[1]) * uy, s1 = (v[3].x - a[0]) * ux + (v[3].y - a[1]) * uy, e = (s1 - s0) * 0.07, o0 = front ? off(v[0]) : [0, 0], o1 = front ? off(v[3]) : o0, p = (s, k) => { const t = (s - s0) / (s1 - s0); return [a[0] + ux * s + nx * k + o0[0] + (o1[0] - o0[0]) * t, a[1] + uy * s + ny * k + o0[1] + (o1[1] - o0[1]) * t]; }, L = s1 - s0;
        band(ctx, p(s0 - e, 0), p(s1 + e, 0), nx / nl, ny / nl, 20, [246, 248, 250], 0.92); band(ctx, p(s0 - e, 0), p(s1 + e, 0), nx / nl, ny / nl, 34, [110, 134, 178], 0.2);   // (blued by the rubbing)
        // where the valley was a low wave is left, and the stones have ploughed long furrows downwards
        { const c0 = p(s0 + L * 0.02, 0), c1 = p(s0 + L * 0.3, 0), m = p(s0 + L * 0.16, 0.16); ctx.fillStyle = 'rgba(20,24,34,.42)'; ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.quadraticCurveTo(m[0], m[1], c1[0], c1[1]); ctx.fill(); }
        for (let q = 0; q < 4; q++) { const k = 0.05 + 0.08 * q + r[q] * 0.06, c0 = p(s0 - L * 0.3 + L * r[(q + 2) % 8] * 0.9, k), c1 = p(s0 + L * (0.6 + r[(q + 4) % 8] * 0.8), k + 0.05); ctx.strokeStyle = q % 2 ? 'rgba(255,255,255,.4)' : 'rgba(16,18,26,.34)'; ctx.lineWidth = 0.6 + r[q] * 0.8; ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(c1[0], c1[1]); ctx.stroke(); }
        if (w > 1.02 && r[6] < 0.6) { const c0 = p(s0 + L * r[1], 0), c1 = p(s0 + L * r[1] + 4, 0.22), c2 = p(s0 + L * r[1] - 2, 0.45); ctx.strokeStyle = 'rgba(8,9,14,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(c1[0], c1[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke(); }
        continue;
      }
      // the outline: sharp corners as cast, rounder the more they have worked
      const rc = 0.1 + 0.62 * Math.min(1, w * 1.5), a1 = at(v[1], v[0], rc * 0.75), a2 = at(v[1], v[2], rc * 0.8), b1 = at(v[2], v[1], rc * 0.8), b2 = at(v[2], v[3], rc * 0.75), q = at(v[1], v[2], 0.5), f = at(v[0], v[3], 0.5);
      const path = (root) => { ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y); ctx.lineTo(a1.x, a1.y); ctx.quadraticCurveTo(v[1].x, v[1].y, rc > 0.6 ? q.x : a2.x, rc > 0.6 ? q.y : a2.y); if (rc <= 0.6) ctx.lineTo(b1.x, b1.y); ctx.quadraticCurveTo(v[2].x, v[2].y, b2.x, b2.y); ctx.lineTo(v[3].x, v[3].y); if (root) { ctx.lineTo(v[3].x + nx * root, v[3].y + ny * root); ctx.lineTo(v[0].x + nx * root, v[0].y + ny * root); ctx.closePath(); } };   // root: grown into the plate, no line between them
      const g0 = fresh[i], cast = (c, d) => rgb(mix(c, d, g0));
      path(0.09); ctx.fillStyle = lin(ctx, v[0].x, v[0].y, v[3].x, v[3].y, [0, cast([150, 152, 151], [118, 102, 88])], [0.34, cast([186, 188, 185], [138, 120, 102])], [0.62, cast([116, 118, 120], [74, 60, 50])], [1, cast([38, 40, 46], [34, 27, 24])]); ctx.fill();
      ctx.save(); path(0.09); ctx.clip();
      if (g0 > 0) { ctx.fillStyle = `rgba(146,78,36,${0.2 * g0})`; for (let k = 0; k < 3; k++) { const c = at(at(v[0], v[3], 0.2 + r[k] * 0.6), at(v[1], v[2], 0.2 + r[k + 3] * 0.6), r[k + 1]); ctx.beginPath(); ctx.arc(c.x, c.y, 2 + r[k + 2] * 5, 0, TAU); ctx.fill(); } }
      if (w > 0.03) {
        // ground bright from the tip inwards, deeper every day, with the scratches of the stones that slid down it
        const al = Math.min(1, w * 3.2), dp = Math.min(1, 0.3 + w * 0.9); ctx.fillStyle = lin(ctx, q.x, q.y, f.x, f.y, [0, `rgba(255,255,250,${al})`], [dp * 0.45, `rgba(232,236,240,${al * 0.72})`], [dp, 'rgba(190,196,204,0)']); path(0.09); ctx.fill();
        ctx.fillStyle = lin(ctx, v[0].x, v[0].y, v[3].x, v[3].y, [0.55, 'rgba(20,26,44,0)'], [1, `rgba(20,26,44,${0.55})`]); path(0.09); ctx.fill();
        for (let k = 0; k < 4; k++) { const d = 0.1 + k * 0.17 * dp + r[k] * 0.08, p0 = at(at(v[1], v[0], d), at(v[2], v[3], d), r[k + 2] * 0.3), p1 = at(at(v[1], v[0], d), at(v[2], v[3], d), 0.65 + r[k + 3] * 0.4); ctx.strokeStyle = k % 2 ? `rgba(255,255,255,${0.6 * al})` : `rgba(24,28,40,${0.42 * al})`; ctx.lineWidth = 0.7 + r[k + 1] * 0.7; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
        // a corner knocked off here and there
        if (w > 0.22 && r[5] < 0.3 && th > 5) { const u = r[6] < 0.5, c = u ? v[1] : v[2], o = u ? v[2] : v[1], z = u ? v[0] : v[3], p0 = at(c, o, 0.5), p1 = at(c, z, 0.5), p2 = at(p0, z, 0.35); ctx.fillStyle = 'rgba(40,42,50,.8)'; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(c.x, c.y); ctx.fill(); }
      }
      ctx.restore(); path(); ctx.strokeStyle = 'rgba(8,10,18,.7)'; ctx.lineWidth = 1.1; ctx.stroke();
      // manganese steel does not only wear, it flows: a lip is pushed down over the edge of the tooth
      if (w > 0.2 && w < 0.97 && r[7] > 0.25) { const z = Math.min(1, (w - 0.2) * 3) * (3 + r[4] * 3.5), dx = v[2].x - v[1].x, dy = v[2].y - v[1].y, l = Math.hypot(dx, dy) || 1, p0 = at(q, v[2], 0.4), p1 = at(b2, v[3], 0.1); ctx.fillStyle = '#e9ebec'; ctx.strokeStyle = 'rgba(8,10,18,.7)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(v[2].x + dx / l * z * 0.4, v[2].y + dy / l * z * 0.4, b2.x + dx / l * z, b2.y + dy / l * z); ctx.lineTo(p1.x, p1.y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = `rgba(255,255,250,${0.35 + Math.min(0.6, w)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(at(v[0], a1, 0.55).x, at(v[0], a1, 0.55).y); ctx.lineTo(a1.x, a1.y); ctx.quadraticCurveTo(v[1].x, v[1].y, rc > 0.6 ? q.x : a2.x, rc > 0.6 ? q.y : a2.y); ctx.stroke();
    }
  }
  // the plate from the side (kind 3): the flank of the outermost ridge on the plate's front, as thick as there is steel left on it
  function evenFace(ctx, P, teeth, W, fresh, front) {
    const [a, b, , d] = P, nx = d[0] - a[0], ny = d[1] - a[1], nl = Math.hypot(nx, ny), ix = nx / nl, iy = ny / nl, n = teeth.length;
    const top = teeth.flatMap(t => [t.art[1], t.art[2]]).sort((p, q) => p.y - q.y), F = [top[0]]; for (let i = 1; i + 1 < top.length; i += 2) F.push({ x: (top[i].x + top[i + 1].x) / 2, y: (top[i].y + top[i + 1].y) / 2 }); F.push(top[top.length - 1]);
    const line = () => { ctx.beginPath(); ctx.moveTo(F[0].x, F[0].y); for (let i = 1; i < F.length - 1; i++) ctx.quadraticCurveTo(F[i].x, F[i].y, (F[i].x + F[i + 1].x) / 2, (F[i].y + F[i + 1].y) / 2); ctx.lineTo(F[n].x, F[n].y); };
    const floor = (o) => { ctx.beginPath(); front.forEach((p, i) => i ? ctx.lineTo(p.x + ix * o, p.y + iy * o) : ctx.moveTo(p.x + ix * o, p.y + iy * o)); }, body = () => { line(); for (let i = front.length - 1; i >= 0; i--) ctx.lineTo(front[i].x, front[i].y); ctx.closePath(); }, along = (f) => { const l = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); for (let i = 0; i < n; i++) l.addColorStop((i + 0.5) / n, f(i)); return l; };
    body(); ctx.fillStyle = along(i => rgb(mix([142, 146, 150], [120, 98, 78], fresh[i]))); ctx.fill();
    ctx.save(); body(); ctx.clip(); ctx.fillStyle = E.pat('noise'); ctx.fill();
    // light on the face, shade towards the valley floor
    for (const [o, w, c] of [[0, 3.2, 'rgba(255,252,240,.34)'], [2.5, 4, 'rgba(255,252,240,.16)']]) { ctx.save(); ctx.translate(ix * o, iy * o); line(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); ctx.restore(); }
    // ground bright where the stones have worked, with furrows down the plate
    line(); ctx.strokeStyle = along(i => `rgba(250,251,250,${Math.min(0.95, W[i] * 1.8)})`); ctx.lineWidth = 7; ctx.stroke();
    const N = E.makeNoise(P[3][0] > 700 ? 77 : 55); for (let k = 0; k < 26; k++) { const i = Math.floor(N.r() * n), u = N.r(), o = 1 + N.r() * 9, l = 0.5 + N.r(), p = F[i], q = F[Math.min(n, i + 1)], dx = q.x - p.x, dy = q.y - p.y; ctx.strokeStyle = k % 2 ? `rgba(255,255,255,${0.2 + 0.4 * Math.min(1, W[i] * 2)})` : 'rgba(18,20,28,.35)'; ctx.lineWidth = 0.7 + N.r() * 0.6; ctx.beginPath(); ctx.moveTo(p.x + dx * u + ix * o, p.y + dy * u + iy * o); ctx.lineTo(p.x + dx * (u + l) + ix * o, p.y + dy * (u + l) + iy * o); ctx.stroke(); }
    ctx.restore();
    // no ridge left: the stones rub the plate itself bright
    ctx.save(); ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip(); for (const [o, w, k] of [[1.5, 4, 0.85], [5, 7, 0.4]]) { ctx.strokeStyle = along(i => `rgba(240,244,248,${k * Math.max(0, Math.min(1, (W[i] - 0.7) * 3))})`); ctx.lineWidth = w; floor(o); ctx.stroke(); } ctx.restore();
    // the floor of the valleys: the line the ridge stands on. Where it has gone the ridge is worn away
    ctx.strokeStyle = 'rgba(10,11,16,.75)'; ctx.lineWidth = 1.6; floor(0); ctx.stroke(); ctx.strokeStyle = 'rgba(255,250,235,.22)'; ctx.lineWidth = 1.2; floor(1.8); ctx.stroke();
    line(); ctx.strokeStyle = 'rgba(8,10,18,.8)'; ctx.lineWidth = 1.3; ctx.stroke();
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
    // (the light across the beam follows its slope: drawn level, and sheared)
    ctx.save(); ctx.transform(1, h / w, 0, 1, 0, -F.x0 * h / w); { const y = F.y0, X = (k) => F.x0 + w * k + jx, bar = (o0, o1, f) => { ctx.fillStyle = f; ctx.fillRect(X(0), y + j + o0, w * kr, o1 - o0); }; bar(4, 38, lin(ctx, 0, y + 4, 0, y + 40, [0, '#ffd65c'], [0.25, '#eba51a'], [0.7, '#c47e0c'], [1, '#6e4306'])); bar(4, 7, 'rgba(255,250,224,.95)'); bar(35, 38, 'rgba(40,22,4,.7)'); bar(38, 54, lin(ctx, 0, y + 38, 0, y + 56, [0, 'rgba(6,9,22,.42)'], [1, 'rgba(6,9,22,0)'])); } ctx.restore();
    // the lip is striped, bolts along the beam
    { const kk = Math.min(kr, 96 / w); ctx.save(); ctx.beginPath(); ctx.moveTo(X(0), Y(0) + 8); ctx.lineTo(X(kk), Y(kk) + 8); ctx.lineTo(X(kk), Y(kk) + 34); ctx.lineTo(X(0), Y(0) + 34); ctx.clip(); ctx.fillStyle = 'rgba(20,20,26,.9)'; for (let i = 0; i < 5; i++) { const q = X(0) + i * 24; ctx.beginPath(); ctx.moveTo(q + 12, Y(0) - 6); ctx.lineTo(q + 24, Y(0) - 6); ctx.lineTo(q + 8, Y(0) + 40); ctx.lineTo(q - 4, Y(0) + 40); ctx.fill(); } ctx.restore(); }
    for (let k = 130 / w; k < kr; k += 88 / w) { const bx = X(k), by = Y(k) + 21; ctx.fillStyle = 'rgba(40,22,4,.6)'; ctx.beginPath(); ctx.arc(bx + 1.6, by + 2, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#b8bcc2'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(bx - 2.5, by - 3, 2.4, 2); }
    if (kr === 1) { ctx.fillStyle = lin(ctx, X(1) - 10, 0, X(1) + 30, 0, [0, '#7a808a'], [1, '#2c3038']); ctx.fillRect(X(1) - 10, Y(1) - P(300), 40, P(300) + 34); }
    for (const k of [0.12, Math.min(0.42, 584 / w)]) { const qx = X(k), y0 = Y(k) + 38, y1 = 262; if (y1 <= y0 + 6 || k > kr) continue; for (const [c, lw, o] of [['#15171c', 9, 0], ['#8f959e', 5, 0], ['#eceef0', 1.6, -1]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(qx + (i % 2 ? 11 : -11) + o, y0 + (y1 - y0) * i / 6 + o); ctx.stroke(); } }
    if (0.7 < kr) { const x = X(0.7), yy = Y(0.7) + 20, a = P(170), b = P(120); ctx.fillStyle = lin(ctx, x - a, yy - b, x + a * 0.6, yy + b, [0, '#8fc0ec'], [0.4, '#2f76ba'], [1, '#10294a']); ctx.beginPath(); ctx.ellipse(x, yy, a, b, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(6,10,24,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#c6cacf'; ctx.beginPath(); ctx.arc(x, yy, P(50), 0, TAU); ctx.fill(); }
  }

  // ---------- toggle plate, seat, tension rod ----------
  // what stands still: the seat in its bracket, the shims, the socket (painted at b, placed by render.js)
  function seat(ctx, sim, b, n) {
    const c = rich(sim.tier.paint[0]);
    // the seat hangs from the foundation in a bracket
    { const yT = Machine.G.BOT + 40; if (b.y - 46 > yT) { ctx.fillStyle = lin(ctx, b.x - 80, 0, b.x - 30, 0, [0, rgb(mix(c, WARM, 0.1))], [1, rgb(mix(c, COOL, 0.7))]); ctx.fillRect(b.x - 80, yT, 50, b.y - 46 - yT); } }
    ctx.fillStyle = 'rgba(4,7,18,.5)'; ctx.fillRect(b.x - 84, b.y - 38, 72, 92); ctx.fillStyle = lin(ctx, b.x - 90, b.y - 46, b.x - 30, b.y + 46, [0, rgb(mix(c, WARM, 0.4))], [0.4, rgb(c)], [1, rgb(mix(c, COOL, 0.55))]); ctx.fillRect(b.x - 90, b.y - 46, 70, 92); ctx.strokeStyle = 'rgba(6,10,24,.8)'; ctx.lineWidth = 2; ctx.strokeRect(b.x - 90, b.y - 46, 70, 92);
    if (sim.up.hydro) { ctx.fillStyle = lin(ctx, 0, b.y - 15, 0, b.y + 15, [0, '#ffe08a'], [0.4, '#e0a21d'], [1, '#6e4a08']); ctx.fillRect(b.x - 88, b.y - 15, 70, 30); ctx.fillStyle = lin(ctx, 0, b.y - 8, 0, b.y + 8, [0, '#fff'], [0.5, '#b9bec4'], [1, '#5d636b']); ctx.fillRect(b.x - 20, b.y - 8, 20, 16); }
    else { for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#7f848b' : '#d2d5d8'; ctx.fillRect(b.x - 22 - i * 3.2, b.y - 32, 3, 64); } }   // (b moves with the seat, so the shims do too)
    // the socket the plate stands in, tight against the shims (or on the cylinder's rod)
    ctx.fillStyle = lin(ctx, 0, b.y - 22, 0, b.y + 22, [0, '#aeb3ba'], [0.4, '#5c626b'], [1, '#22252b']); ctx.fillRect(b.x - 19, b.y - 22, 13, 44); ctx.strokeStyle = 'rgba(6,10,24,.8)'; ctx.lineWidth = 1.5; ctx.strokeRect(b.x - 19, b.y - 22, 13, 44);
    ctx.fillStyle = rgb(mix(c, COOL, 0.5)); ctx.fillRect(b.x - 58, b.y + 45, 28, 10);   // the lug of the tension rod
  }
  function toggle(ctx, sim, a, b) {
    const M = sim.m, ln = (x0, y0, x1, y1, ...s) => { ctx.lineCap = 'round'; for (const [col, w, ox, oy] of s) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0 + (ox || 0), y0 + (oy || 0)); ctx.lineTo(x1 + (ox || 0), y1 + (oy || 0)); ctx.stroke(); } ctx.lineCap = 'butt'; };
    const st = [['#0c0e13', 24], ['#4d525b', 18], ['#8d939c', 9, -1.5, -3], ['rgba(255,255,250,.75)', 2.4, -2, -5.5]];
    if (M.toggleBroken) { ln(a.x, a.y, a.x - 30, a.y + 34, ...st); ln(b.x, b.y, b.x + 26, b.y + 40, ...st); } else ln(a.x, a.y, b.x, b.y, ...st);
    // the tension rod: from inside the jaw's foot to a lug under the seat (it ended in the air at both ends)
    const r0 = { x: a.x + 34, y: a.y - 2 }, r1 = { x: b.x - 44, y: b.y + 50 }; ln(r0.x, r0.y, r1.x, r1.y, ['#0c0e13', 9], ['#9298a1', 5], ['#f0f1f2', 1.4, -1, -1]);
    const sp = (col, w, o) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const t = 0.5 + i / 14 * 0.42, s = i % 2 ? 10 : -10; ctx.lineTo(r0.x + (r1.x - r0.x) * t + s * 0.7 + o, r0.y + (r1.y - r0.y) * t - s * 0.7 + o); } ctx.stroke(); }; sp('#5a140a', 7.5, 0); sp('#e2482a', 4.6, -0.4); sp('rgba(255,206,184,.8)', 1.2, -1.4);
  }

  // ---------- stones ----------
  // into the stone's own picture (made only when the stone changes): its colour turned up, so the rock types differ, and grain
  const TINT = { marmor: [[250, 240, 218], 0.26], gneis: [[118, 124, 146], 0.26], skifer: [[104, 68, 42], 0.38], granitt: [[214, 122, 96], 0.36], gabbro: [[18, 38, 44], 0.46] };
  function stone(g, r, R) { const t = TINT[r.mat.key]; if (!t) return; g.fillStyle = rgb(t[0], t[1]); g.fillRect(-R - 4, -R - 4, R * 2 + 8, R * 2 + 8); if (R > 9) { const n = 90, x = r.tex && !r.tex.lib ? r.tex : null, q = x ? x.grain || (x.grain = { id: r.id, R }) : { id: r.id, R }, s = Math.max(1, (q.R * 2 + 6) / 190) * 96, ox = x ? r.tox || 0 : 0, oy = x ? r.toy || 0 : 0; g.drawImage(grain(), (q.id * 37) % n, (q.id * 61) % n, 160, 160, -s - ox, -s - oy, s * 2, s * 2); } }   // (the grain belongs to the whole stone, and its pieces keep their part of it)
  // grain as light and dark specks with their own transparency: laid on plainly (an overlay blend is slow on phones)
  let grainC = null;
  function grain() { if (grainC) return grainC; const n = 256; grainC = E.off(n, n); const g = grainC.getContext('2d'), m = g.createImageData(n, n), d = m.data, N = E.makeNoise(5); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = (N.fbm(x / 20, y / 20, 4) - 0.5) * 0.75 + (N.h(x * 3, y * 7) - 0.5) * 0.3, o = (y * n + x) * 4, c = v > 0 ? 255 : 0; d[o] = d[o + 1] = d[o + 2] = c; d[o + 3] = Math.min(110, Math.abs(v) * 300); } g.putImageData(m, 0, 0); return grainC; }
  // every frame: a stone is a chunk with broken faces; each face is as bright as it is turned to the sun
  const hash = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
  const TN = new Uint8Array(64), TONES = 24;   // the light on a face in fine steps: with a few big ones a face jumped from one tone to another as the stone turned
  const toneA = (d) => d > 0.05 ? Math.min(0.36, (d - 0.05) * 0.4) : d < 0.05 ? -Math.min(0.62, (0.05 - d) * 0.62) : 0;
  // A stone keeps its faces when a flake comes off it or it breaks (Ørjan, 28.12.2026: the halves looked like two new stones). The faces are cut once, for the stone
  // as it was whole, and lie on its texture, in the texture's own place (tox, toy); a piece shows those that fall inside it, and a new, broken face along the
  // edges that were not there before. A small piece out of the middle (a fifth or less) is a stone of its own
  const FACE_MIN = 0.2, area2 = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a; };
  function hull(P) { const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (L) => { const h = []; for (const q of L) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(q); } h.pop(); return h; }; return half(S).concat(half(S.reverse())); }
  function clipTo(S, C) {   // S inside the convex C (both counted the same way round as hull gives)
    for (let i = 0; i < C.length && S.length; i++) { const a = C[i], b = C[(i + 1) % C.length], ex = b[0] - a[0], ey = b[1] - a[1], side = (q) => ex * (q[1] - a[1]) - ey * (q[0] - a[0]), out = [];
      for (let j = 0; j < S.length; j++) { const q = S[j], n = S[(j + 1) % S.length], d = side(q), e = side(n); if (d >= 0) out.push(q); if (d >= 0 !== e >= 0) { const t = d / (d - e); out.push([q[0] + (n[0] - q[0]) * t, q[1] + (n[1] - q[1]) * t]); } } S = out; }
    return S;
  }
  // a flat face: its corners and the way it looks. from: an edge of the outline P, inwards to Q
  const plane = (F, P, Q, i, j, ox, oy) => { const a = P[i], e = P[j]; let nx = e[1] - a[1], ny = a[0] - e[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const mx = (Q[i][0] + Q[j][0]) / 2 - (a[0] + e[0]) / 2, my = (Q[i][1] + Q[j][1]) / 2 - (a[1] + e[1]) / 2; if (nx * mx + ny * my > 0) { nx = -nx; ny = -ny; } F.push({ p: [a, e, Q[j], Q[i]].map(q => [q[0] + ox, q[1] + oy]), nx, ny }); };
  function facesOf(r) {
    const t = r.tex, p = r.poly, ox = r.tox || 0, oy = r.toy || 0, P = p.map(q => [q.x + ox, q.y + oy]);
    if (!t.face) {
      const F = [], n = p.length, R = r.rad, id = r.id || 1, cx = (hash(id, 1) - 0.5) * R * 0.3, cy = (hash(id, 2) - 0.5) * R * 0.3, Q = p.map((q, i) => { const k = n > 7 ? 0.6 + hash(id, i + 5) * 0.12 : 0.46 + hash(id, i + 5) * 0.3; return [q.x * k + cx * (1 - k), q.y * k + cy * (1 - k)]; }), L = p.map(q => [q.x, q.y]);
      for (let i = 0; i < n; i++) plane(F, L, Q, i, (i + 1) % n, ox, oy); t.face = { F, P, A: Math.abs(area2(P)), ring: Q.map(q => [q[0] + ox, q[1] + oy]) }; return { F, ring: t.face.ring };
    }
    const B = t.face; if (Math.abs(area2(P)) < B.A * FACE_MIN) return null; const C = hull(P), F = [];
    for (const f of B.F) { const q = clipTo(f.p, C); if (q.length > 2 && Math.abs(area2(q)) > 2) F.push({ p: q, nx: f.nx, ny: f.ny }); }
    // the broken faces
    const near = (x, y) => { let d = 1e9; for (let i = 0; i < B.P.length; i++) { const a = B.P[i], b = B.P[(i + 1) % B.P.length], ex = b[0] - a[0], ey = b[1] - a[1], u = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1); d = Math.min(d, Math.hypot(a[0] + ex * u - x, a[1] + ey * u - y)); } return d; };
    const w = Math.min(16, r.rad * 0.16), Q = P.map(q => { const dx = ox - q[0], dy = oy - q[1], l = Math.hypot(dx, dy) || 1; return [q[0] + dx / l * w, q[1] + dy / l * w]; });
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; if (near((P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2) > 3) plane(F, P, Q, i, j, 0, 0); }
    return { F, ring: clipTo(B.ring, C) };
  }
  function facets(ctx, b, r, L, spx) {
    if (r.tex && !r.tex.lib && !r.steel && !r.mat.soil) {
      if (r._fcP !== r.poly) { r._fcP = r.poly; r._fc = facesOf(r); }
      const f = r._fc; if (f) {
        const ca = Math.cos(b.a), sa = Math.sin(b.a), k = Math.min(1.15, L.contrast + 0.15), F = f.F, ox = r.tox || 0, oy = r.toy || 0; for (const q of F) q.t = Math.round(((q.nx * ca - q.ny * sa) * L.lx + (q.nx * sa + q.ny * ca) * L.ly + 1) * TONES / 2);
        ctx.translate(-ox, -oy);
        for (let t = 0; t <= TONES; t++) { const A = toneA(t * 2 / TONES - 1); if (Math.abs(A) < 0.02) continue; let any = false; for (const q of F) if (q.t === t) { if (!any) { ctx.beginPath(); any = true; } const P = q.p; ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); } if (any) { ctx.fillStyle = A > 0 ? `rgba(255,244,214,${A * k})` : `rgba(10,14,34,${-A * k})`; ctx.fill(); } }
        if (r.rad * spx > 14 && f.ring.length > 2) { ctx.beginPath(); f.ring.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.strokeStyle = `rgba(255,250,236,${0.15 * k})`; ctx.lineWidth = Math.max(0.7 / spx, Math.min(1.8, r.rad * 0.03)); ctx.stroke(); }
        ctx.translate(ox, oy); return;
      }
    }
    const p = r.poly, n = p.length, R = r.rad, ca = Math.cos(b.a), sa = Math.sin(b.a), steel = r.steel, soil = r.mat.soil, C = Math.min(1.15, L.contrast + 0.15), lx = L.lx, ly = L.ly;
    if (!r._in || r._inP !== p) { r._inP = p; const q = r._in = [], id = r.id || 1, ox = (hash(id, 1) - 0.5) * R * 0.3, oy = (hash(id, 2) - 0.5) * R * 0.3; for (let i = 0; i < n; i++) { const k = steel ? 0.86 : soil ? 0.72 : n > 7 ? 0.6 + hash(id, i + 5) * 0.12 : 0.46 + hash(id, i + 5) * 0.3; q.push(p[i].x * k + ox * (1 - k), p[i].y * k + oy * (1 - k)); } }
    const q = r._in, small = R * spx < 5;
    // the faces are sorted into five tones and each tone is filled once
    for (let i = 0; i < n; i++) {
      const a = p[i], e = p[(i + 1) % n]; let nx = e.y - a.y, ny = a.x - e.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * a.x + ny * a.y < 0) { nx = -nx; ny = -ny; }
      const d = (nx * ca - ny * sa) * lx + (nx * sa + ny * ca) * ly; TN[i] = small ? Math.round((d + 1) * 3) * 4 : Math.round((d + 1) * TONES / 2);
    }
    const k = C * (soil ? 0.6 : 1); for (let t = 0; t <= TONES; t++) {
      const A = toneA(t * 2 / TONES - 1); if (Math.abs(A) < 0.02) continue; let any = false; for (let i = 0; i < n; i++) if (TN[i] === t) { if (!any) { ctx.beginPath(); any = true; } const a = p[i], i1 = (i + 1) % n, e = p[i1]; ctx.moveTo(a.x, a.y); ctx.lineTo(e.x, e.y); ctx.lineTo(q[i1 * 2], q[i1 * 2 + 1]); ctx.lineTo(q[i * 2], q[i * 2 + 1]); ctx.closePath(); }
      if (any) { ctx.fillStyle = A > 0 ? `rgba(255,244,214,${A * k})` : `rgba(10,14,34,${-A * k})`; ctx.fill(); }
    }
    if (R * spx > 14 && !soil) { ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(q[i * 2], q[i * 2 + 1]) : ctx.moveTo(q[0], q[1]); ctx.closePath(); ctx.strokeStyle = `rgba(255,250,236,${0.15 * C})`; ctx.lineWidth = Math.max(0.7 / spx, Math.min(1.8, R * 0.03)); ctx.stroke(); }
  }
  // the shadow of a stone on whatever lies close behind it: thin and light. (A big dark one looked like a second stone behind it, most of all in the air)
  function stoneShadow(ctx, b, L) { const p = b.rock.poly, c = Math.cos(b.a), s = Math.sin(b.a), o = Math.min(3.5, 1.2 + b.rock.rad * 0.04); ctx.fillStyle = `rgba(4,6,16,${0.16 + L.shadow * 0.35})`; ctx.beginPath(); for (let i = 0; i < p.length; i++) { const x = b.x + o * 0.8 + p[i].x * c - p[i].y * s, y = b.y + o + p[i].x * s + p[i].y * c; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fill(); }

  // ---------- dust: torn wisps instead of round blobs ----------
  const puffs = [];
  function puff(i) {
    if (puffs[i]) return puffs[i]; const n = 96, c = E.off(n, n), g = c.getContext('2d'), m = g.createImageData(n, n), N = E.makeNoise(301 + i * 17);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n - 0.5) * 2, v = (y / n - 0.5) * 2, d = Math.hypot(u, v), f = N.fbm(x / 20 + i * 9, y / 20, 5), e = clamp((1 - d) * 1.6, 0, 1), a = clamp((f - 0.42) * 3.4, 0, 1) * e * e * (3 - 2 * e), o = (y * n + x) * 4; m.data[o] = m.data[o + 1] = m.data[o + 2] = 255; m.data[o + 3] = a * 255; }
    g.putImageData(m, 0, 0); return puffs[i] = c;
  }

  // ---------- everything else with paint on: trucks, loader, excavator, cabins, the big plant ----------
  // after a flat plate is filled: volume across it, a lit and a shaded edge, an outline. P in the units of g (y down).
  // Tiny parts (under ~2 px) stay flat. Colours with their own transparency are shadows and marks, not plates
  function lit(g, P, col) {
    if (typeof col === 'string' && col[3] === 'a') return; const M = g.getTransform(), sc = Math.hypot(M.a, M.b), [x0, y0, x1, y1] = box(P), m = Math.min(x1 - x0, y1 - y0); if (m * sc < 2.2) return;
    const glass = col === '#a9c3cf' || col === '#5d7f93' || col === '#ffe2a0', w = Math.min(m * 0.24, 9 / sc + m * 0.05);
    g.save(); poly(g, P); g.clip();
    if (glass) { g.fillStyle = lin(g, x0, y0, x1, y1, [0, 'rgba(255,255,255,.55)'], [0.42, 'rgba(120,160,190,.1)'], [0.46, 'rgba(255,255,255,.35)'], [0.6, 'rgba(20,40,70,.2)'], [1, 'rgba(10,24,50,.55)']); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    else { g.fillStyle = lin(g, x0, y0, x0 + (x1 - x0) * 0.4, y1, [0, 'rgba(255,238,200,.3)'], [0.4, 'rgba(255,238,200,0)'], [1, 'rgba(14,20,44,.42)']); g.fillRect(x0, y0, x1 - x0, y1 - y0); edges(P, (a, b, nx, ny, d) => { if (d < -0.15) band(g, a, b, nx, ny, w, WARM, 0.62 * -d); else if (d > 0.15) band(g, a, b, nx, ny, w * 1.3, COOL, 0.5 * d); }); }
    g.restore(); if (m * sc > 4) { poly(g, P); g.strokeStyle = 'rgba(8,12,24,.6)'; g.lineWidth = Math.min(1.3 / sc, m * 0.08); g.stroke(); }
  }
  const litRect = (g, x, y, w, h, col) => lit(g, w < 0 ? [[x + w, y], [x, y], [x, y + h], [x + w, y + h]] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col);
  // the still parts of a tyre: rubber with a rounded side wall, a deep dished rim, dust low down (radius r at 0,0; rr: the rim)
  function tyreArt(i, g, r, rr, rim, dirt) {
    const c = rich(rim), ring = (a, b, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, b, 0, TAU); g.arc(0, 0, a, 0, TAU, true); g.fill(); };
    if (i === 0) { const q = g.createRadialGradient(0, 0, rr, 0, 0, r); q.addColorStop(0, '#0b0c0f'); q.addColorStop(0.35, '#3c4048'); q.addColorStop(0.62, '#2a2d34'); q.addColorStop(1, '#08090c'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.fillStyle = lin(g, -r * 0.6, -r * 0.8, r * 0.6, r * 0.8, [0, 'rgba(255,240,210,.38)'], [0.4, 'rgba(255,240,210,0)'], [0.6, 'rgba(0,0,10,0)'], [1, 'rgba(0,0,10,.5)']); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = r * 0.02; g.beginPath(); g.arc(0, 0, r * 0.8, 0, TAU); g.stroke(); }
    else if (i === 1) { ring(0, rr, rgb(mix(c, COOL, 0.75))); ring(rr * 0.84, rr, lin(g, -rr * 0.6, -rr * 0.8, rr * 0.6, rr * 0.8, [0, rgb(mix(c, WARM, 0.7))], [0.5, rgb(c)], [1, rgb(mix(c, COOL, 0.6))])); const q = g.createRadialGradient(-rr * 0.12, -rr * 0.16, rr * 0.2, 0, 0, rr * 0.84); q.addColorStop(0, rgb(mix(c, WARM, 0.35))); q.addColorStop(0.6, rgb(c)); q.addColorStop(0.86, rgb(mix(c, COOL, 0.45))); q.addColorStop(1, rgb(mix(c, COOL, 0.85))); ring(0, rr * 0.84, q);
      ring(rr * 0.3, rr * 0.4, rgb(mix(c, COOL, 0.5))); ring(0, rr * 0.33, lin(g, -rr * 0.2, -rr * 0.3, rr * 0.2, rr * 0.3, [0, rgb(mix(c, WARM, 0.6))], [1, rgb(mix(c, COOL, 0.4))])); }
    else { ring(0, rr * 0.15, '#2a2d33'); ring(0, rr * 0.08, '#b9bdc3'); g.fillStyle = lin(g, 0, r * 0.1, 0, r, [0, dirt + '0)'], [1, dirt + '.6)']); g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill(); }
  }
  const wheelArt = (g, x, y, r, rim) => { g.save(); g.translate(x, y); const h = parseInt(rim.slice(1), 16), c = [h >> 16, h >> 8 & 255, h & 255]; for (let i = 0; i < 3; i++) tyreArt(i, g, r, r * 0.52, c, 'rgba(150,128,98,'); g.fillStyle = '#c9ccd0'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.arc(Math.cos(a) * r * 0.29, Math.sin(a) * r * 0.29, r * 0.03, 0, TAU); g.fill(); } g.restore(); };
  // facets on a stone that lies in a truck or rides on the belt
  const loose = { a: 0 }; function looseStone(ctx, it, a, spx, L) { if (it.rad * spx < 4) return; loose.a = a; facets(ctx, loose, it, L, spx); }
  function chunk(ctx, P, rot, r, L) {   // two fills: the sunny faces and the shaded ones
    const c = Math.cos(rot), s = Math.sin(rot), n = P.length; for (const sun of [true, false]) { let any = false;
      for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; let nx = b.y - a.y, ny = a.x - b.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * a.x + ny * a.y < 0) { nx = -nx; ny = -ny; } const d = (nx * c - ny * s) * L.lx + (nx * s + ny * c) * L.ly; if (sun ? d < 0.15 : d > -0.1) continue;
        if (!any) { ctx.beginPath(); any = true; } ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x * 0.55, b.y * 0.55); ctx.lineTo(a.x * 0.55, a.y * 0.55); ctx.closePath(); }
      if (any) { ctx.fillStyle = sun ? 'rgba(255,246,220,.28)' : 'rgba(10,14,34,.4)'; ctx.fill(); } }
  }

  // ---------- the operator's platform ----------
  const post = (g, x, y, w, h) => { g.fillStyle = lin(g, x, 0, x + w, 0, [0, '#8c929b'], [0.35, '#5a6069'], [1, '#23262d']); g.fillRect(x, y, w, h); };
  function legs(g, xs, y0, y1) { for (const x of xs) { post(g, x, y0, 18, y1 - y0); g.fillStyle = '#4d525b'; g.fillRect(x - 12, y1 - 10, 42, 10); } g.strokeStyle = '#3c4149'; g.lineWidth = 8; for (let i = 0; i + 1 < xs.length; i++) { g.beginPath(); g.moveTo(xs[i] + 16, y1 - 20); g.lineTo(xs[i + 1] + 4, y0 + 30); g.stroke(); } g.strokeStyle = 'rgba(255,246,224,.25)'; g.lineWidth = 2; for (let i = 0; i + 1 < xs.length; i++) { g.beginPath(); g.moveTo(xs[i] + 14, y1 - 23); g.lineTo(xs[i + 1] + 2, y0 + 27); g.stroke(); } }
  function platform(g, sim, y, rh) {
    const mm = sim.mmpx, hp = sim.save.guard ?? 1;
    if (sim.m.guard) {
      const P = [[-62, -170], [-18, -150], [-18, 160], [-62, 160]]; poly(g, P); g.fillStyle = lin(g, -62, 0, -18, 0, [0, '#b5bbc2'], [0.3, '#8b9199'], [1, '#474c55']); g.fill(); g.save(); g.clip(); g.fillStyle = E.pat('noise'); g.fill(); g.fillStyle = lin(g, 0, -170, 0, 160, [0, 'rgba(255,238,200,.25)'], [1, 'rgba(14,20,44,.4)']); g.fill();
      g.fillStyle = '#ffc21a'; g.fillRect(-62, -172, 44, 48); g.fillStyle = '#17181c'; for (let i = -1; i < 4; i++) { g.beginPath(); g.moveTo(-66 + i * 22, -122); g.lineTo(-55 + i * 22, -122); g.lineTo(-33 + i * 22, -176); g.lineTo(-44 + i * 22, -176); g.fill(); } g.fillStyle = 'rgba(8,12,24,.6)'; g.fillRect(-62, -124, 44, 3);
      const n = Math.round((1 - hp) * 14); for (let i = 0; i < n; i++) { const yy = -110 + ((i * 97) % 250), q = 6 + (i * 7) % 9, x = -36 + ((i * 13) % 14) - 7; g.fillStyle = 'rgba(8,10,20,.6)'; g.beginPath(); g.ellipse(x, yy, q * 0.6, q, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,250,236,.7)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, yy, q * 0.6, q, 0, 0.3, 2.2); g.stroke(); }
      if (hp < 0.35) { g.strokeStyle = 'rgba(10,8,8,.9)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-60, -120); g.lineTo(-38, -60); g.lineTo(-50, 10); g.stroke(); }
      band(g, P[3], P[0], 1, 0, 8, WARM, 0.8); band(g, P[1], P[2], -1, 0, 12, COOL, 0.6); g.restore(); poly(g, P); g.strokeStyle = 'rgba(8,12,24,.8)'; g.lineWidth = 2; g.stroke(); for (const by of [-96, 20, 136]) bolt(g, -40, by, 5.4, 0.2);
    } else { const P = [[-60, 160], [-60, 125], [-50, 132], [-42, 118], [-32, 130], [-20, 121], [-20, 160]]; poly(g, P); g.fillStyle = lin(g, -60, 0, -20, 0, [0, '#a5abb3'], [1, '#444952']); g.fill(); g.strokeStyle = 'rgba(255,250,236,.8)'; g.lineWidth = 2; g.beginPath(); P.slice(1, 6).forEach(([x, q], i) => i ? g.lineTo(x, q) : g.moveTo(x, q)); g.stroke(); }
    // grating on two beams, the shadow it throws, railing of round tube, the scrap skip
    g.fillStyle = '#23262c'; g.fillRect(-760, y, 720, 14); for (let x = -758; x < -42; x += 12) { g.fillStyle = '#7f858e'; g.fillRect(x, y, 3.5, 14); } g.fillStyle = '#c9ced4'; g.fillRect(-760, y, 720, 3); g.fillStyle = lin(g, 0, y + 14, 0, y + 30, [0, '#6b717a'], [1, '#2a2d34']); g.fillRect(-760, y + 14, 720, 16); g.fillStyle = 'rgba(255,246,224,.4)'; g.fillRect(-760, y + 14, 720, 2);
    slab(g, [[-60, y - 4], [-38, y - 4], [-38, y + 30], [-60, y + 30]], [255, 184, 20], { w: 4 });
    const w = Math.max(5, 42 / mm), tube = (x0, y0, x1, y1) => { g.lineCap = 'round'; for (const [c, k, o] of [['#6e4a04', 1, 0], ['#e9a616', 0.76, -0.05], ['#ffe7a0', 0.24, -0.2]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(x0 + w * o, y0 + w * o); g.lineTo(x1 + w * o, y1 + w * o); g.stroke(); } g.lineCap = 'butt'; };
    const xl = -760 + w / 2, yb = y - w / 2; tube(xl, y - rh * 0.5, -610, y - rh * 0.5); tube(-610, yb, -610, y - rh); tube(xl, yb, xl, y - rh); tube(xl, y - rh, -610, y - rh);
    const x0 = -740, sw = 120, sh = Math.min(380 / mm, 160); slab(g, [[x0, y - sh], [x0 + sw, y - sh], [x0 + sw - 10, y], [x0 + 10, y]], [196, 50, 30], { w: 9 }); slab(g, [[x0 - 5, y - sh - 4], [x0 + sw + 5, y - sh - 4], [x0 + sw + 5, y - sh + 7], [x0 - 5, y - sh + 7]], [220, 70, 44], { w: 3 }); chips(g, x0 + 8, y - sh + 14, x0 + sw - 8, y - 6, 6, 3);
    const font = (f) => `700 ${f}px "Barlow Condensed", "Arial Narrow", sans-serif`, fs = Math.max(12, 90 / mm); g.font = font(fs); const tw = g.measureText(I18N.t('SCRAP')).width;   // (never wider than the skip)
    g.fillStyle = '#fff3e0'; g.font = font(Math.min(fs, fs * (sw - 30) / tw)); g.textAlign = 'center'; g.fillText(I18N.t('SCRAP'), x0 + sw / 2, y - sh * 0.4);
  }
  function lamp(g, x, y, base) { post(g, x - 9, y, 18, base - y); slab(g, [[x - 60, base - 14], [x + 60, base - 14], [x + 60, base], [x - 60, base]], [96, 102, 110], { w: 4 }); slab(g, [[x - 44, y - 28], [x + 44, y - 28], [x + 44, y + 6], [x - 44, y + 6]], [58, 63, 72], { w: 5 }); for (const o of [-36, 5]) { g.fillStyle = lin(g, 0, y - 22, 0, y, [0, '#fffdf2'], [1, '#e2d3a4']); g.fillRect(x + o, y - 21, 31, 20); g.strokeStyle = 'rgba(8,12,24,.7)'; g.lineWidth = 1.6; g.strokeRect(x + o, y - 21, 31, 20); } }

  // ---------- conveyors ----------
  function stacker(g, st, mm) {
    const A = st.p0, B = st.head, dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy), n = Math.max(6, Math.round(l / (1400 / mm))), at = (k, o) => [A.x + dx * k, A.y + dy * k + o], ln = (a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
    for (let k = 0.12; k < 0.95; k += 0.16) { const [x, y] = at(k, 58), h = 1122 - y; if (h < 8) continue; const sp = Math.min(46, h * 0.14); ln([x + sp, y], [x + sp, 1122], '#23262d', 11); ln([x - sp, y], [x - sp, 1122], '#626975', 11); if (h > 120) { ln([x - sp, y + h * 0.15], [x + sp, y + h * 0.5], '#3f444d', 5); ln([x + sp, y + h * 0.5], [x - sp, y + h * 0.85], '#3f444d', 5); } g.fillStyle = '#a39c8f'; g.fillRect(x - 60, 1116, 120, 16); g.fillStyle = 'rgba(255,250,236,.6)'; g.fillRect(x - 60, 1116, 120, 2.5); }
    // a truss: two chords with diagonals between them
    ln(at(0, 62), at(1, 62), '#1b1d23', 11); ln(at(0, 60), at(1, 60), '#747b87', 5); for (let i = 0; i < n; i++) { const a = at(i / n, 62), b = at((i + 0.5) / n, 24), c = at((i + 1) / n, 62); ln(a, b, '#4a505a', 6); ln(b, c, '#2b2f37', 6); }
    ln(at(0, 24), at(1, 24), '#1b1d23', 16); ln(at(0, 21), at(1, 21), '#8a929e', 6); ln(at(0, 17), at(1, 17), 'rgba(255,248,226,.7)', 1.8);
    for (let k = 0.02; k < 1; k += 1200 / mm / l) { const [x, y] = at(k, 11); g.fillStyle = '#15171b'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = '#8b919a'; g.beginPath(); g.arc(x - 1.5, y - 2, 5, 0, TAU); g.fill(); }
    ln(at(0, 0), at(1, 0), '#101114', 14); ln(at(0, -6), at(1, -6), 'rgba(190,200,215,.35)', 2.4);
    for (const [x, y, r] of [[B.x, B.y + 6, 27], [A.x, A.y + 6, 23]]) { const q = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r); q.addColorStop(0, '#dfe2e6'); q.addColorStop(0.45, '#7b828c'); q.addColorStop(1, '#1d2026'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); bolt(g, x, y, r * 0.26); }
  }
  function belt(ctx, sim) {   // the still part (the marks and the turning rollers' dots: render.js)
    const G = Machine.G, y = G.BELT_Y, x0 = G.BELT_X0 - 20, x1 = G.BELT_X1 + 24; ctx.fillStyle = lin(ctx, 0, y, 0, y + 22, [0, '#4b4f57'], [0.16, '#24262b'], [1, '#0b0c0e']); ctx.fillRect(x0, y, x1 - x0, 22); void sim;
    for (let x = G.BELT_X0 + 36; x < G.BELT_X1 + 36; x += 92) { ctx.fillStyle = '#14161a'; ctx.beginPath(); ctx.arc(x, y + 30, 11, 0, TAU); ctx.fill(); ctx.fillStyle = '#878d96'; ctx.beginPath(); ctx.arc(x, y + 30, 8.6, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x - 2, y + 27, 4, 0, TAU); ctx.fill(); }
  }
  function magnet(g, x0, y0, w = 170, h = 40) {
    for (const [a, b] of [[20, 30], [w - 20, w - 30]]) { g.strokeStyle = '#191b20'; g.lineWidth = 7; g.beginPath(); g.moveTo(x0 + a, y0); g.lineTo(x0 + b, y0 - 40); g.stroke(); g.strokeStyle = '#8b929c'; g.lineWidth = 3; g.stroke(); }
    slab(g, [[x0 - 6, y0 + h - 2], [x0 + w + 6, y0 + h - 2], [x0 + w + 6, y0 + h + 11], [x0 - 6, y0 + h + 11]], [66, 70, 78], { w: 4 }); slab(g, [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], [255, 184, 20], { w: 6 });
    bolt(g, x0 + 9, y0 + 9, 3.4); bolt(g, x0 + w - 9, y0 + 9, 3.4); g.fillStyle = '#17181c'; g.textAlign = 'center';
    if (h > 40) { g.font = '700 28px "Barlow Condensed", sans-serif'; g.fillText(I18N.t('OVERBAND MAGNET'), x0 + w / 2, y0 + 41, w - 26); } else { g.font = '700 16px "Barlow Condensed", sans-serif'; g.fillText(I18N.t('OVERBAND MAGNET'), x0 + w / 2, y0 + 26); }
  }
  function scalper(g) { post(g, 1148, 880, 14, 250); slab(g, [[1090, 820], [1190, 870], [1190, 902], [1090, 864]], [112, 118, 128], { w: 8 }); slab(g, [[1088, 810], [1099, 810], [1099, 868], [1088, 868]], [255, 184, 20], { w: 3 }); bolt(g, 1112, 846, 4); bolt(g, 1172, 878, 4); }
  function tracks(g, P, gy, x0, x1, h, r) {
    const path = (d) => { g.beginPath(); g.moveTo(x0 + r, gy - d); g.lineTo(x1 - r, gy - d); g.arc(x1 - r, gy - r, r - d, Math.PI / 2, -Math.PI / 2, true); g.lineTo(x0 + r, gy - h + d); g.arc(x0 + r, gy - r, r - d, -Math.PI / 2, Math.PI / 2, true); g.closePath(); }; path(0); g.fillStyle = lin(g, 0, gy - h, 0, gy, [0, '#4a4e56'], [0.15, '#1d1f24'], [1, '#0a0b0d']); g.fill();
    for (let x = x0 + r * 0.4; x < x1 - r * 0.4; x += P(220)) for (const [y, w] of [[gy - P(90), P(90)], [gy - h, P(80)]]) { g.fillStyle = '#565b64'; g.fillRect(x, y, P(150), w); g.fillStyle = 'rgba(255,250,236,.35)'; g.fillRect(x, y, P(150), P(16)); }
    slab(g, [[x0 + r * 0.7, gy - h * 0.82], [x1 - r * 0.7, gy - h * 0.82], [x1 - r * 0.7, gy - h * 0.18], [x0 + r * 0.7, gy - h * 0.18]], [238, 172, 28], { w: 14 }); const wh = (x, y, q) => { const c = g.createRadialGradient(x - q * 0.3, y - q * 0.4, 1, x, y, q); c.addColorStop(0, '#c9cdd3'); c.addColorStop(0.5, '#696f79'); c.addColorStop(1, '#1b1d22'); g.fillStyle = 'rgba(4,7,18,.5)'; g.beginPath(); g.arc(x + q * 0.1, y + q * 0.14, q * 1.06, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); g.strokeStyle = 'rgba(8,10,16,.55)'; g.lineWidth = q * 0.05; for (const f of [0.82, 0.42]) { g.beginPath(); g.arc(x, y, q * f, 0, TAU); g.stroke(); } bolt(g, x, y, q * 0.13); };
    for (let i = 0; i < 7; i++) wh(x0 + r + (x1 - x0 - 2 * r) * i / 6, gy - P(260), P(170)); for (const x of [x0 + r, x1 - r]) wh(x, gy - r, r * 0.78); g.fillStyle = lin(g, 0, gy - h, 0, gy, [0, 'rgba(150,128,98,0)'], [1, 'rgba(150,128,98,.5)']); g.fillRect(x0, gy - h, x1 - x0, h);
  }

  // ---------- breaker and hoist ----------
  function breaker(ctx, sim, B, e, t, a2, s, on) {
    const c = [255, 180, 18], beam = (a, b, w0, w1) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, up = ny < 0 ? 1 : -1; ctx.beginPath(); ctx.moveTo(a.x + nx * w0, a.y + ny * w0); ctx.lineTo(b.x + nx * w1, b.y + ny * w1); ctx.lineTo(b.x - nx * w1, b.y - ny * w1); ctx.lineTo(a.x - nx * w0, a.y - ny * w0); ctx.closePath(); ctx.fillStyle = lin(ctx, a.x + nx * w0 * up, a.y + ny * w0 * up, a.x - nx * w0 * up, a.y - ny * w0 * up, [0, '#ffe08a'], [0.25, rgb(c)], [0.7, '#c27f0a'], [1, '#5e3c04']); ctx.fill(); ctx.strokeStyle = 'rgba(8,12,24,.7)'; ctx.lineWidth = 2; ctx.stroke(); };
    const cyl = (a, b) => { const m = { x: a.x + (b.x - a.x) * 0.58, y: a.y + (b.y - a.y) * 0.58 }; ctx.lineCap = 'butt'; for (const [p, q, k, w] of [[m, b, '#5d636c', 9], [m, b, '#f4f5f6', 4], [a, m, '#15171b', 16], [a, m, '#565c66', 11], [a, m, 'rgba(255,255,255,.35)', 3]]) { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); } };
    const pin = (p, q) => { ctx.fillStyle = 'rgba(4,7,18,.5)'; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, q + 2, 0, TAU); ctx.fill(); ctx.fillStyle = '#3b4049'; ctx.beginPath(); ctx.arc(p.x, p.y, q, 0, TAU); ctx.fill(); ctx.fillStyle = '#d9dce0'; ctx.beginPath(); ctx.arc(p.x - 1, p.y - 1, q * 0.5, 0, TAU); ctx.fill(); }, w = { x: t.x - Math.cos(a2) * 260 * s, y: t.y - Math.sin(a2) * 260 * s };
    { const F = Machine.G.FEED, yb = F.y0 + (F.y1 - F.y0) * (B.x - F.x0) / (F.x1 - F.x0) + 6; slab(ctx, [[B.x - 13, B.y], [B.x + 13, B.y], [B.x + 17, yb], [B.x - 17, yb]], [92, 98, 108], { w: 5 }); slab(ctx, [[B.x - 30, yb - 8], [B.x + 30, yb - 8], [B.x + 30, yb + 2], [B.x - 30, yb + 2]], [92, 98, 108], { w: 4 }); }   // its post stands on the feeder's beam
    slab(ctx, [[B.x - 34, B.y + 6], [B.x + 34, B.y + 6], [B.x + 26, B.y - 16], [B.x - 26, B.y - 16]], [92, 98, 108], { w: 6 }); cyl({ x: B.x + 16, y: B.y + 4 }, { x: B.x + (e.x - B.x) * 0.55, y: B.y + (e.y - B.y) * 0.55 + 15 }); beam(B, e, 17, 13); cyl({ x: B.x + (e.x - B.x) * 0.6, y: B.y + (e.y - B.y) * 0.6 - 15 }, { x: e.x + (w.x - e.x) * 0.22, y: e.y + (w.y - e.y) * 0.22 - 8 }); beam(e, w, 13, 9); pin(B, 11); pin(e, 10);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(a2); ctx.fillStyle = 'rgba(4,7,18,.4)'; ctx.fillRect(-256 * s, -36 * s, 200 * s, 84 * s); ctx.fillStyle = lin(ctx, 0, -40 * s, 0, 40 * s, [0, '#8a919c'], [0.3, '#4b515b'], [1, '#15171c']); ctx.fillRect(-260 * s, -40 * s, 200 * s, 80 * s); ctx.fillStyle = rgb(c); ctx.fillRect(-222 * s, -40 * s, 34 * s, 80 * s); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(-260 * s, -40 * s, 200 * s, 7 * s); ctx.strokeStyle = 'rgba(8,12,24,.8)'; ctx.lineWidth = 2; ctx.strokeRect(-260 * s, -40 * s, 200 * s, 80 * s);
    ctx.fillStyle = lin(ctx, 0, -14 * s, 0, 14 * s, [0, '#fff'], [0.4, '#b4b9c0'], [1, '#4d525a']); ctx.beginPath(); ctx.moveTo(-60 * s, -14 * s); ctx.lineTo(-14 * s, -14 * s); ctx.lineTo(0, -3 * s); ctx.lineTo(0, 3 * s); ctx.lineTo(-14 * s, 14 * s); ctx.lineTo(-60 * s, 14 * s); ctx.fill(); if (on) { ctx.fillStyle = 'rgba(255,226,150,.8)'; ctx.beginPath(); ctx.arc(0, 0, 9 * s, 0, TAU); ctx.fill(); } ctx.restore(); pin(w, 8);
  }
  // one run of chain from a to b: links seen from the side and edge on, by turns
  function chain(ctx, a, b, link, lw) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), n = Math.min(400, Math.ceil(l / link)); ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(dy, dx)); ctx.lineCap = 'round';
    for (const [c, w, o] of [['rgba(6,8,18,.55)', lw * 1.5, lw * 0.7], ['#2d3138', lw * 1.25, 0], ['#a5abb4', lw * 0.7, -lw * 0.12], ['rgba(255,255,255,.75)', lw * 0.2, -lw * 0.3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < n; i++) { const x = (i + 0.5) * link + o * 0.4; if (i % 2) { ctx.moveTo(x - link * 0.42, o); ctx.lineTo(x + link * 0.42, o); } else { ctx.moveTo(x + link * 0.52, o); ctx.ellipse(x, o, link * 0.52, link * 0.27, 0, 0, TAU); } } ctx.stroke(); } ctx.restore();
  }
  function hook(ctx, x, y, hr, mm, hy) {
    const w = Math.max(4, 16 / mm); ctx.lineCap = 'round'; for (const [c, k, o] of [['#1a1c21', 1.35, 0], ['#8f959e', 1, 0], ['#fff', 0.24, -0.25]]) { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.arc(x + w * o, y - hr * 0.6 + w * o, hr * 0.6, 0.3, Math.PI * 1.35); ctx.stroke(); }
    slab(ctx, [[x - hr * 0.5, hy - hr * 0.6], [x + hr * 0.5, hy - hr * 0.6], [x + hr * 0.42, hy + hr * 0.25], [x - hr * 0.42, hy + hr * 0.25]], [255, 180, 18], { w: hr * 0.2 });
  }

  // ---------- the tipper: painted once per zoom step, only its wheels, beacon and tilt are drawn each frame ----------
  let truck = null;
  function truckSprite(key, bx, k, cap, draw) { const [x0, y0, x1, y1] = bx, q = Math.min(k, Math.sqrt(cap / ((x1 - x0) * (y1 - y0)))), c = E.off((x1 - x0) * q, (y1 - y0) * q), g = c.getContext('2d'); g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); draw(g); return { c, x0, y0, w: x1 - x0, h: y1 - y0 }; }
  // (zs: the zoom step. Another step is painted when the view has come to rest; until then it is stretched)
  function truckArt(key, zs, rest, make) { if (!truck || truck.key !== key || rest && truck.zs !== zs) { if (truck) for (const n of ['a', 'b', 'bed']) if (truck[n]) E.drop(truck[n].c); truck = make(); truck.key = key; truck.zs = zs; } return truck; }
  const put = (ctx, S) => ctx.drawImage(S.c, S.x0, S.y0, S.w, S.h);
  return { lit, litRect, tyreArt, wheelArt, looseStone, chunk, legs, platform, lamp, stacker, belt, magnet, scalper, tracks, breaker, chain, hook, truckSprite, truckArt, put, bind, frame, frameGen, drop, glossy, cheek, motor, lip, pitman, fixedJaw, wheel, feeder, seat, toggle, stone, facets, stoneShadow, puff, grain, slab, rich };
})();
