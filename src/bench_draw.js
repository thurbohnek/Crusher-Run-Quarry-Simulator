/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   bench_draw.js — the picture of a machine built on MachineSim (impactor.js, rolls.js, sizer.js): Render.bench.frame.
   A piece of render.js, put inside its closure by build.js, so the stones, grains, belt, feeder, truck, sky and quarry
   are the game's own. Each machine paints itself (its art(X)) with the tools lent out here in X; they follow the style:
   castings with deep pockets in New, flat paint in Classic. What stands still is painted once, at one size, with smaller
   copies of it for the far view: a zoom never paints it again.
   ============================================================ */
  const BenchKit0 = (() => {
    const WARM = [255, 238, 200], COOL = [14, 20, 44], mix = mixc;
    const lin = (g, x0, y0, x1, y1, ...s) => { const l = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of s) l.addColorStop(t, c); return l; };
    const poly = (g, P) => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
    const box = (P) => { const x = P.map(p => p[0]), y = P.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
    const noise = (g, x0, y0, x1, y1, a = 1) => { g.save(); g.globalAlpha = a; g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.restore(); };
    const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const [x, y] = P[i], [u, v] = P[(i + 1) % P.length]; a += x * v - u * y; } return a; };
    // every edge with its inward normal and how much it faces the sun (upper left)
    const edges = (P, f) => { const s = area(P) > 0 ? 1 : -1; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * s, ny = (b[0] - a[0]) / l * s; f(a, b, nx, ny, -(nx * 0.6 + ny * 0.8)); } };
    const band = (g, a, b, nx, ny, w, c, al) => { g.fillStyle = lin(g, a[0], a[1], a[0] + nx * w, a[1] + ny * w, [0, rgb(c, al)], [1, rgb(c, 0)]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + nx * w, b[1] + ny * w); g.lineTo(a[0] + nx * w, a[1] + ny * w); g.fill(); };
    const paint = (T) => Look.on ? LookM.rich(T.paint[0]) : T.paint[0];
    const nut = (g, x, y, r, rust = 0) => {
      if (!Look.on) { bolt(g, x, y, r * 0.85); return; }
      if (rust > 0.04) { const l = r * 7; g.fillStyle = lin(g, 0, y, 0, y + l, [0, `rgba(122,58,22,${Math.min(0.7, rust * 1.3)})`], [1, 'rgba(122,58,22,0)']); g.fillRect(x - r * 0.6, y, r * 1.2, l); }
      g.fillStyle = 'rgba(4,7,18,.55)'; g.beginPath(); g.ellipse(x + r * 0.45, y + r * 0.6, r * 1.45, r * 1.35, 0, 0, TAU); g.fill();
      g.fillStyle = lin(g, x - r, y - r, x + r, y + r, [0, '#b9bdc2'], [1, '#565b63']); g.beginPath(); g.arc(x, y, r * 1.35, 0, TAU); g.fill();
      g.fillStyle = lin(g, x - r, y - r, x + r, y + r, [0, '#eceae2'], [0.45, '#8d929a'], [1, '#30343c']); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * TAU / 6 + 0.3) * r, y + Math.sin(i * TAU / 6 + 0.3) * r); g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,12,20,.7)'; g.lineWidth = Math.max(0.8, r * 0.12); g.stroke();
    };
    // a painted casting
    function slab(g, P, col, o = {}) {
      if (!Look.on) { painted(g, P, col, 1, o.rust ?? 0.05); return; }
      const [x0, y0, x1, y1] = box(P), w = o.w || 10; poly(g, P); g.fillStyle = lin(g, x0, y0, x0 + (x1 - x0) * 0.7, y1, [0, rgb(mix(col, WARM, 0.34))], [0.3, rgb(mix(col, WARM, 0.08))], [0.62, rgb(mix(col, COOL, 0.12))], [1, rgb(mix(col, COOL, 0.46))]); g.fill();
      g.save(); g.clip(); noise(g, x0, y0, x1, y1, 0.75); edges(P, (a, b, nx, ny, d) => { if (d > 0.1) band(g, a, b, nx, ny, w * 0.9, WARM, 0.75 * d); else if (d < -0.1) band(g, a, b, nx, ny, w * 1.5, COOL, -0.62 * d); }); g.restore();
      poly(g, P); g.strokeStyle = 'rgba(8,12,24,.75)'; g.lineWidth = 2; g.stroke();
    }
    // a pocket sunk into it
    function pocket(g, P, col, d = 26) {
      const [x0, y0, x1, y1] = box(P); poly(g, P);
      if (!Look.on) { g.fillStyle = rgb(mix(col, [0, 0, 0], 0.26)); g.fill(); edges(P, (a, b, nx, ny, s) => { g.strokeStyle = s > 0 ? 'rgba(0,0,0,.42)' : 'rgba(255,255,255,.2)'; g.lineWidth = 4; g.beginPath(); g.moveTo(a[0] + nx * 2, a[1] + ny * 2); g.lineTo(b[0] + nx * 2, b[1] + ny * 2); g.stroke(); }); return; }
      g.fillStyle = lin(g, x0, y0, x0 + (x1 - x0) * 0.6, y1, [0, rgb(mix(col, COOL, 0.66))], [0.5, rgb(mix(col, COOL, 0.4))], [1, rgb(mix(col, COOL, 0.24))]); g.fill();
      g.save(); g.clip(); noise(g, x0, y0, x1, y1, 0.6); edges(P, (a, b, nx, ny, s) => { if (s > 0) band(g, a, b, nx, ny, d * 1.7 * s, [4, 7, 18], 0.78); });
      edges(P, (a, b, nx, ny, s) => { if (s < -0.1) { const w = d * 0.34; g.fillStyle = rgb(mix(col, WARM, -0.3 * s + 0.1)); poly(g, [a, b, [b[0] + nx * w, b[1] + ny * w], [a[0] + nx * w, a[1] + ny * w]]); g.fill(); } }); g.restore();
      edges(P, (a, b, nx, ny, s) => { g.strokeStyle = s < 0 ? rgb(mix(col, WARM, 0.75), 0.9) : 'rgba(4,7,18,.8)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
    }
    // a row between two ribs of the frame. New: a pocket, with a weld and paint knocked off on the rib over it. Classic: the flat ribs of the jaw's frame
    const weld = (g, x0, x1, y, col) => { for (let x = x0, i = 0; x < x1; x += 6, i++) { g.fillStyle = rgb(mix(col, i % 2 ? WARM : COOL, 0.3)); g.beginPath(); g.ellipse(x, y, 3.6, 2.6, 0.5, 0, TAU); g.fill(); } };
    function chips(g, a, b, n, sd, s = 1) { if (!Look.on) return; const N = makeNoise(sd); for (let i = 0; i < n; i++) { const t = N.r(), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, r = (2 + N.r() * N.r() * 9) * s, P = []; for (let j = 0; j < 7; j++) { const u = j / 7 * TAU, q = 0.55 + N.r() * 0.5; P.push([x + Math.cos(u) * r * q * 1.5, y + Math.sin(u) * r * q * 0.62]); } poly(g, P); g.fillStyle = '#8f949a'; g.fill(); g.strokeStyle = 'rgba(70,36,20,.75)'; g.lineWidth = 1.1; g.stroke(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - r * 0.6, y - r * 0.35, r * 0.9, 1.2); } }
    const pocketBox = (g, x0, y0, x1, y1, col, k = 15) => { if (!Look.on) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x0 - 8, y0 - 22, x1 - x0 + 16, 12); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x0 - 8, y0 - 24, x1 - x0 + 16, 2); return; } if (x1 - x0 > 80) { weld(g, x0 + 16, x1 - 14, y0 - 9, col); chips(g, [x0, y0 - 17], [x1, y0 - 17], 3, x0 + y0 | 0); } pocketAt(g, x0, y0, x1, y1, col, k); if (x1 - x0 > 80) { g.fillStyle = 'rgba(206,184,146,.4)'; g.fillRect(x0 + k, y1 - 8, x1 - x0 - 2 * k, 3.5); } };
    // the foot of the frame: a flange with its big nuts, dust stuck low on the casting, shade under the feeder
    function foot(g, x0, x1, y, col, ru, nuts, top) {
      if (Look.on) { g.fillStyle = lin(g, 0, y - 190, 0, y, [0, 'rgba(176,152,116,0)'], [1, 'rgba(176,152,116,.42)']); g.fillRect(x0 + 60, y - 190, x1 - x0 - 60, 160); slab(g, [[x0, y - 34], [x1, y - 34], [x1, y], [x0, y]], col, { w: 8 }); }
      for (const x of nuts) nut(g, x, y - 17, 9, ru); if (Look.on && top) { g.fillStyle = lin(g, 0, top[1], 0, top[1] + 54, [0, 'rgba(6,9,22,.55)'], [1, 'rgba(6,9,22,0)']); g.fillRect(top[0], top[1], x1 - top[0], 54); }
    }
    const pocketAt = (g, x0, y0, x1, y1, col, k) => pocket(g, [[x0 + k, y0], [x1 - k, y0], [x1, y0 + k], [x1, y1 - k], [x1 - k, y1], [x0 + k, y1], [x0, y1 - k], [x0, y0 + k]], col, 30);
    // the housing sawn open: red face with hatching, as on a cutaway model. along: the inner edge, w: how thick
    function cut(g, along, w) {
      const n = along.length, o = along.map((p, i) => { const a = along[Math.max(0, i - 1)], b = along[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let q = 1; if (i && i < n - 1) { const c = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, d = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1; q = Math.min(1.8, 1 / Math.sqrt(Math.max(0.3, (1 + ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / c / d) / 2))); } return [p[0] + (b[1] - a[1]) / l * w * q, p[1] - (b[0] - a[0]) / l * w * q]; });
      const P = along.concat(o.slice().reverse()), [x0, y0, x1, y1] = box(P); poly(g, P);
      if (!Look.on) { g.save(); g.clip(); g.fillStyle = 'rgba(0,0,0,.12)'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.beginPath(); for (let d = -(y1 - y0); d < x1 - x0; d += 9) { g.moveTo(x0 + d, y1); g.lineTo(x0 + d + (y1 - y0), y0); } g.stroke(); g.restore(); return; }
      g.fillStyle = lin(g, x0, y0, x1, y1, [0, '#dc6040'], [0.5, '#b83d26'], [1, '#842718']); g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(255,214,190,.3)'; g.lineWidth = 2.2; g.beginPath(); for (let d = -(y1 - y0); d < x1 - x0; d += 12) { g.moveTo(x0 + d, y1); g.lineTo(x0 + d + (y1 - y0), y0); } g.stroke(); g.restore();
      poly(g, P); g.strokeStyle = 'rgba(8,8,16,.75)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,226,206,.8)'; g.lineWidth = 1.8; g.beginPath(); o.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
    // bolted wear plates of manganese steel, their working face along a → b (on the left hand of it)
    function plates(g, a, b, th, n) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), k = n || Math.max(1, Math.round(L / 106)), N = makeNoise(31 + (a[0] + b[1] | 0)); g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(dy, dx));
      // (the light does not turn with the plate: which side is lit follows its angle)
      const s = -(dy / L) * 0.6 + (dx / L) * 0.8;
      for (let i = 0; i < k; i++) { const x = i * L / k + 1, w = L / k - 3; g.fillStyle = Look.on ? lin(g, 0, 0, 0, -th, [0, '#c9c9c4'], [0.2, '#8a8c8c'], [0.62, '#585b5f'], [1, '#2a2d33']) : '#55575a'; g.fillRect(x, -th, w, th); noise(g, x, -th, x + w, 0);
        if (Look.on) { g.strokeStyle = 'rgba(16,18,26,.35)'; g.lineWidth = 1; g.beginPath(); for (let j = 0; j < w / 7; j++) { const q = x + N.r() * w; g.moveTo(q, -1); g.lineTo(q + 3 + N.r() * 14, -1 - N.r() * 5); } g.stroke(); }
        g.fillStyle = Look.on ? 'rgba(255,253,244,.85)' : 'rgba(255,250,236,.35)'; g.fillRect(x, -2, w, 2); g.fillStyle = 'rgba(6,8,16,.75)'; g.fillRect(x + w, -th, 2.4, th); g.fillStyle = s < 0 ? 'rgba(6,8,18,.3)' : 'rgba(255,240,206,.1)'; g.fillRect(x, -th, w, th); nut(g, x + w / 2, -th * 0.55, Math.min(5, th * 0.27)); }
      g.restore();
    }
    // the far side wall inside: wear plates in rows, polished where the stones go, darker the deeper
    function wall(g, IN, y0, y1, o = {}) {
      const [x0, , x1] = box(IN), pw = 172, ph = 138, N = makeNoise(33); g.save(); poly(g, IN); g.clip(); g.fillStyle = '#14171e'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0, r = 0; y < y1; y += ph, r++) for (let x = x0 - (r % 2) * pw / 2; x < x1; x += pw) {
        const t = clamp((y - y0) / (y1 - y0), 0, 1), v = 0.92 + N.r() * 0.18;
        if (!Look.on) { g.fillStyle = rgb(mix([80, 82, 85], [38, 39, 42], t)); g.fillRect(x, y, pw + 1, ph + 1); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, y, pw + 1, 2); g.fillStyle = '#56595d'; g.beginPath(); g.arc(x + pw / 2, y + ph / 2, 5, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.stroke(); continue; }
        const col = mix([122, 130, 142], [40, 45, 58], Math.pow(t, 0.75)).map(q => q * v); g.fillStyle = lin(g, x, y, x + 90, y + ph, [0, rgb(mix(col, WARM, 0.14))], [0.5, rgb(col)], [1, rgb(mix(col, COOL, 0.38))]); g.fillRect(x + 3, y + 3, pw - 6, ph - 6);
        for (let i = 0; i < 12; i++) { const a = x + 14 + N.r() * 130, b = y + 10 + N.r() * 70, l = 14 + N.r() * 42; g.strokeStyle = N.r() < 0.6 ? `rgba(230,234,240,${0.05 + N.r() * 0.12 * (1 - t * 0.6)})` : 'rgba(6,8,16,.2)'; g.lineWidth = 0.8 + N.r() * 1.8; g.beginPath(); g.moveTo(a, b); g.lineTo(a + (N.r() - 0.3) * 14, b + l); g.stroke(); }
        g.fillStyle = `rgba(255,244,220,${0.36 * (1 - t * 0.7)})`; g.fillRect(x + 3, y + 3, pw - 6, 2.4); g.fillRect(x + 3, y + 3, 1.8, ph - 6); g.fillStyle = 'rgba(4,6,14,.6)'; g.fillRect(x + 3, y + ph - 6, pw - 6, 3); g.fillRect(x + pw - 6, y + 3, 3, ph - 6);
        for (const [a, b] of [[22, 24], [pw - 22, 24], [22, ph - 24], [pw - 22, ph - 24]]) { g.fillStyle = 'rgba(4,6,14,.75)'; g.beginPath(); g.arc(x + a, y + b, 7.2, 0, TAU); g.fill(); g.fillStyle = rgb(mix(col, [255, 255, 255], 0.16)); g.beginPath(); g.arc(x + a + 0.7, y + b + 0.9, 5, 0, TAU); g.fill(); }
      }
      noise(g, x0, y0, x1, y1); if (o.more) o.more(g);
      g.fillStyle = lin(g, 0, y0 + (y1 - y0) * 0.35, 0, y1, [0, 'rgba(5,7,16,0)'], [0.6, 'rgba(5,7,16,.36)'], [1, 'rgba(5,7,16,.72)']); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (Look.on && o.sun) { g.globalCompositeOperation = 'screen'; g.fillStyle = lin(g, o.sun[0], y0, o.sun[0] + 200, y0 + 400, [0, 'rgba(255,226,172,.3)'], [1, 'rgba(255,226,172,0)']); poly(g, [[o.sun[0], y0], [o.sun[1], y0], [o.sun[1] + 260, y0 + 520], [o.sun[0] + 330, y0 + 520]]); g.fill(); g.globalCompositeOperation = 'source-over'; }
      if (Look.on) edges(IN, (a, b, nx, ny, s) => band(g, a, b, nx, ny, s > 0 ? 70 : 30, [4, 6, 14], s > 0 ? 0.62 : 0.3)); g.restore();
    }
    const shadow = (g, x, y, r0, r1, a = 0.7) => { const r = g.createRadialGradient(x, y, r0, x, y, r1); r.addColorStop(0, `rgba(6,8,14,${a})`); r.addColorStop(1, 'rgba(6,8,14,0)'); g.fillStyle = r; g.beginPath(); g.arc(x, y, r1, 0, TAU); g.fill(); };
    // a bar or tube, lit from above (or from the left when it stands)
    const bar = (g, x, y, w, h, col, up) => { g.fillStyle = Look.on ? lin(g, x, y, up ? x + w : x, up ? y : y + h, [0, rgb(mix(col, COOL, 0.25))], [0.26, rgb(mix(col, [255, 252, 240], 0.55))], [0.55, rgb(col)], [1, rgb(mix(col, COOL, 0.62))]) : lin(g, x, y, up ? x + w : x, up ? y : y + h, [0, rgb(mix(col, [255, 255, 255], 0.15))], [1, rgb(mix(col, [0, 0, 0], 0.25))]); g.fillRect(x, y, w, h); };
    function motor(g, x, y, w, h) {   // seen from the side, shaft along x
      const c = Look.on ? [38, 104, 176] : [75, 110, 143]; g.fillStyle = '#2b2e34'; g.fillRect(x - 6, y + h, w + 12, 14); bar(g, x, y, w, h, c); g.fillStyle = 'rgba(6,10,26,.36)'; for (let q = x + 12; q < x + w - 14; q += 10) g.fillRect(q, y + 3, 4, h - 6); g.fillStyle = 'rgba(200,226,255,.22)'; for (let q = x + 16; q < x + w - 14; q += 10) g.fillRect(q, y + 3, 1.6, h - 6); bar(g, x + w * 0.35, y - 16, w * 0.32, 20, c);
    }
    // type plate, with the control box and its red button under it
    function plate(g, x, y, s, lines) {
      const F = '"Barlow Condensed", "Arial Narrow", sans-serif'; if (Look.on) LookM.drop(g, x, y, 150 * s, 94 * s); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#d6cfbe'; g.fillRect(0, 0, 150, 94); if (Look.on) LookM.glossy(g, 0, 0, 150, 94); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(4, 4, 142, 86); g.fillStyle = '#2a2721'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; lines.forEach((t, i) => { g.font = i ? `600 16px ${F}` : `700 23px ${F}`; g.fillText(I18N.t(t), 13, i ? 30 + i * 18 : 30); }); g.restore();
    }
    function button(g, x, y, s) { if (Look.on) LookM.drop(g, x, y, 84 * s, 92 * s); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#c9c4b6'; g.fillRect(0, 0, 84, 92); if (Look.on) LookM.glossy(g, 0, 0, 84, 92); g.fillStyle = '#f2c919'; g.beginPath(); g.arc(42, 48, 26, 0, TAU); g.fill(); g.fillStyle = Look.on ? (() => { const r = g.createRadialGradient(36, 40, 2, 42, 48, 18); r.addColorStop(0, '#ff7a62'); r.addColorStop(0.5, '#d4211a'); r.addColorStop(1, '#7a0c0a'); return r; })() : '#d4211a'; g.beginPath(); g.arc(42, 48, 18, 0, TAU); g.fill(); g.restore(); }
    function stripes(g, x0, y0, x1, y1) { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.fillStyle = '#e9b11c'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = '#1b1b1b'; const h = y1 - y0; g.beginPath(); for (let x = x0 - h; x < x1 + h; x += 24) { g.moveTo(x, y1); g.lineTo(x + 12, y1); g.lineTo(x + 12 + h, y0); g.lineTo(x + h, y0); } g.fill(); g.restore(); }
    // the light on a round thing that turns: it stays where the sun is
    let sheenC = null, sheenL = null;
    function sheen(x, y, r) { if (!sheenC || sheenL !== Look.on) { sheenL = Look.on; drop(sheenC); sheenC = off(256, 256); const s = sheenC.getContext('2d'); s.setTransform(128, 0, 0, 128, 128, 128); const a = Look.on ? 1 : 0.5; s.fillStyle = lin(s, -0.62, -0.78, 0.62, 0.78, [0, `rgba(255,240,206,${0.42 * a})`], [0.4, 'rgba(255,240,206,0)'], [0.55, 'rgba(8,12,26,0)'], [1, `rgba(8,12,26,${0.62 * a})`]); s.beginPath(); s.arc(0, 0, 0.985, 0, TAU); s.fill(); } ctx.drawImage(sheenC, x - r, y - r, r * 2, r * 2); }

    // ---------- pictures painted once ----------
    // one size for every zoom (at most ~4 million pixels), with half and quarter copies for the far view
    const detail = (w, h, cap = 4.2e6) => Math.min(RS * 1.4, Math.sqrt(cap / (w * h)));
    function bake(x, y, w, h, draw, o = {}) {
      const k = detail(w, h, o.cap), c = off(w * k, h * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -x * k, -y * k); draw(g); if (Look.on && o.finish !== false) Look.finish(c, k, o.finish || { light: 0.5, rimA: 0.45 });
      const S = { c: [c], k, x, y, w, h }; for (let i = 0; i < 2 && !o.flat; i++) { const p = S.c[i], q = off(p.width / 2, p.height / 2), f = q.getContext('2d'); f.imageSmoothingQuality = 'high'; f.drawImage(p, 0, 0, q.width, q.height); S.c.push(q); } return S;
    }
    function put(S, world) {
      const u = view.camZ * RS / S.k, c = S.c[Math.min(S.c.length - 1, u < 0.27 ? 2 : u < 0.54 ? 1 : 0)]; if (!world) { ctx.drawImage(c, S.x, S.y, S.w, S.h); return; }
      // only the piece that is on the screen: close up most of a big picture is outside it
      const q = c.width / S.w, x0 = Math.max(0, Math.floor((seen.x0 - S.x) * q)), y0 = Math.max(0, Math.floor((seen.y0 - S.y) * q)), x1 = Math.min(c.width, Math.ceil((seen.x1 - S.x) * q)), y1 = Math.min(c.height, Math.ceil((seen.y1 - S.y) * q)); if (x1 > x0 && y1 > y0) ctx.drawImage(c, x0, y0, x1 - x0, y1 - y0, S.x + x0 / q, S.y + y0 / q, (x1 - x0) / q, (y1 - y0) / q);
    }
    const free = (S) => { if (S) S.c.forEach(drop); };
    // sprites of moving parts by name; painted again when the key changes (worn, clogged), one a picture
    let spr = {}, sprF = -1;
    function part(id, key, x, y, w, h, draw, o) { let S = spr[id]; if (!S || S.key !== key && (sprF !== frameNo || !S)) { sprF = frameNo; free(S); S = spr[id] = bake(x, y, w, h, draw, o); S.key = key; made(); } put(S); }

    // the pit under the machine. Classic: flat, but with its walls, a floor, a curb and the legs of the belt
    function pit(g) {
      if (Look.on) { Look.pit(g); return; } const G = Machine.G, a = G.BELT_X0 - 60, b = G.BELT_X1 + 80, y0 = 1080, y1 = G.BELT_Y + 70, q = (P, c) => { poly(g, P); g.fillStyle = c; g.fill(); };
      g.fillStyle = '#6e695f'; g.fillRect(a - 16, 1126, b - a + 32, y1 - 1140); g.fillStyle = '#26211f'; g.fillRect(a, y0, b - a, y1 - y0); g.fillStyle = '#5d564c'; g.fillRect(a - 26, 1120, b - a + 52, 7); void q;
      g.fillStyle = '#4a4c50'; g.fillRect(G.BELT_X0 - 40, G.BELT_Y + 24, G.BELT_X1 - G.BELT_X0 + 90, 16); for (let x = G.BELT_X0 + 30; x < G.BELT_X1 + 30; x += 92) { g.fillStyle = '#3c3e42'; g.fillRect(x, G.BELT_Y + 40, 12, y1 - G.BELT_Y - 40); }
    }
    const X = { pit, off, drop, tex, rgb, mixc, lin, poly, box, nut, slab, pocket, pocketBox, cut, plates, wall, foot, chips, shadow, bar, motor, plate, button, stripes, sheen, bake, put, free, part, band, noise, paint, makeNoise, spark, puff, chip, clear() { for (const k in spr) free(spr[k]); spr = {}; }, get g() { return ctx; }, Look, get on() { return Look.on; }, get k() { return RS * 1.4; }, slow: false, seen, drawRock, get L() { return light; } };
    let art = null, artOf = null, lay = null, layK = '', light = null, vig = null, vigK = '', sur = null, surOf = null;

    // ---------- the quarry round it: the jaw's own, without the jaw ----------
    function layersFor(save, weather, sim, dt, C) {
      if (PREP) { cam.zSettled = C.Z; return; }
      if (cam.zT > 0) cam.zT -= dt; else cam.zSettled = C.Z;
      const sk = skyKeyOf(save, weather), fk = faceKeyOf(save, weather), gk = gravKeyOf(weather), key = ['bench', sim.tier.id, sk, fk, gk].join('|'); if (key === lastKey) return;
      if (/\|plant/.test(lastKey)) layers.faceKey = layers.gravKey = null;   // (a plant paints its own sky in the same places)
      lastKey = key; layerFor = ''; layerGen++; sceneCam = null;
      if (layers.skyKey !== sk || !layers.bgA) { stashSky(); if (!(preSky && preSky.key === sk)) { dropSky(preSky); preSky = Object.assign({ key: sk }, drain(skyGen(save, weather, RS))); } layers.bgA = preSky.bgA; layers.bgB = preSky.bgB; layers.range = preSky.range; preSky = null; layers.skyKey = sk; }
      if (layers.faceKey !== fk) { finishJob('face|' + fk); layers.face = keep(faceC, fk, () => buildFace(save, weather), layers.face); layers.faceKey = fk; }
      if (layers.gravKey !== gk) { finishJob('grav|' + gk); layers.gravel = keep(gravC, gk, () => buildGravel(weather), layers.gravel); layers.gravKey = gk; }
    }
    function surround(sim, weather) {
      const q = Object.create(sim); q.isPlant = 'bench';
      q.near = (g, C) => {
        const G = Machine.G, F = G.FEED, mm = sim.mmpx, k = g.getTransform().a / C.Z, st = sim.stacker(), L = lightAt(view.hour, weather), rY = sim.trGeom().rampY, xA = F.x1 + 30, xB = F.x1 + 12000 / mm, xC = xB + 9000 / mm;
        if (Look.on) { Look.under(g, sim, weather, C, L); LookM.legs(g, [F.x1 - 110], F.y1 + 24, 1130); Look.ramp(g, sim, weather); } else {
          g.fillStyle = '#3a3c3f'; g.fillRect(F.x1 - 110, F.y1 + 24, 18, 1106 - F.y1); const rg = lin(g, 0, rY, 0, 1130, [0, '#8a7d68'], [1, '#5f5546']); g.fillStyle = rg; g.beginPath(); g.moveTo(xA, 1130); g.lineTo(xA, rY); g.lineTo(xB, rY); g.lineTo(xC, 1130); g.fill(); g.fillStyle = pat('noise'); g.fill(); g.fillStyle = '#5c5850'; g.fillRect(xA - 10, rY - 8, 40, 1138 - rY); }
        stripes(g, xA + 40, rY - 30, xA + 200, rY);
        if (Look.on) LookM.stacker(g, st, mm); else { const a = st.p0, b = st.head, at = (t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t]; g.fillStyle = '#34373a'; for (let t = 0.12; t < 0.95; t += 0.16) { const [x, y] = at(t); if (y < 1080) g.fillRect(x - 8, y + 30, 16, 1100 - y); } for (const [c, w, o] of [['#3d3f42', 34, 26], ['#1c1c1c', 14, 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y + o); g.lineTo(b.x, b.y + o); g.stroke(); } g.fillStyle = '#4a4d50'; for (const [p, r] of [[b, 26], [a, 22]]) { g.beginPath(); g.arc(p.x, p.y + 6, r, 0, TAU); g.fill(); } }
        if (!Look.on) { g.fillStyle = '#8a8680'; g.fillRect(-900, 1130, 2600, 34); g.fillStyle = pat('noise'); g.fillRect(-900, 1130, 2600, 34); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-900, 1162, 2600, 4); }
        const keep0 = ctx; if (Look.on) { const l = Look.kitLayer(g, sim, C); if (l) { ctx = l; try { Look.props(l, sim, C); drawYardKit(sim, weather, C); } finally { ctx = keep0; } Look.kitDone(g, k); } } else { ctx = g; try { drawYardKit(sim, weather, C); } finally { ctx = keep0; } }
      };
      return q;
    }

    // ---------- the storey above or below, when the neighbour stands there: its floor, the chute between, a glimpse of its machine ----------
    const paintOf = (id) => { const c = (id === 'vsi' ? typeof VSI760 !== 'undefined' && VSI760 : id === 'gyr' ? typeof GYR !== 'undefined' && GYR : typeof HAMMERMILL !== 'undefined' && HAMMERMILL) || { paint: [[96, 104, 114]] }; return paint(c); }, STEEL = [104, 110, 120];
    function column(g, x, y0, y1) { bar(g, x, y0, 34, y1 - y0, STEEL, true); g.fillStyle = 'rgba(6,9,20,.42)'; g.fillRect(x + 11, y0, 12, y1 - y0); slab(g, [[x - 16, y1 - 16], [x + 50, y1 - 16], [x + 50, y1], [x - 16, y1]], STEEL, { w: 4 }); }
    function floor(g, x0, x1, y) { bar(g, x0, y, x1 - x0, 40, STEEL); g.fillStyle = 'rgba(6,9,20,.4)'; g.fillRect(x0, y + 12, x1 - x0, 16); stripes(g, x0, y - 9, x1, y); for (let x = x0 + 40; x < x1; x += 110) nut(g, x, y + 20, 7); }
    function chuteArt(g, x, y0, y1, a, b, col) { slab(g, [[x - a, y0], [x + a, y0], [x + b, y1], [x - b, y1]], col, { w: 9 }); if (y1 - y0 > 120) pocket(g, [[x - a + 40, y0 + 26], [x + a - 40, y0 + 26], [x + b - 14, y1 - 26], [x - b + 14, y1 - 26]], col, 20); for (const s of [-1, 1]) nut(g, x + s * (a - 16), y0 + 14, 7); }
    function upper(g, id) {
      const c = paintOf(id); for (const s of [-1, 1]) for (const [q, w, o] of [['#1c1f25', 20, 0], ['#6d747f', 13, -1]]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(s < 0 ? -236 : 1136, -230 + o); g.lineTo(s < 0 ? -60 : 960, -440 + o); g.stroke(); }
      for (const x of [-262, 1128]) column(g, x, -440, 1130);
      // the foot of the machine that stands on it
      if (id === 'gyr') { slab(g, [[10, -900], [650, -900], [600, -540], [560, -489], [100, -489], [60, -540]], c, { w: 13 }); for (let i = 0; i < 5; i++) pocketAt(g, 84 + i * 102, -850, 166 + i * 102, -580, c, 14); slab(g, [[-30, -930], [690, -930], [690, -884], [-30, -884]], c, { w: 9 }); for (let x = 0; x < 680; x += 84) nut(g, x + 4, -907, 9); }
      else { motor(g, 690, -640, 190, 130); slab(g, [[40, -820], [180, -920], [480, -920], [620, -820], [640, -489], [20, -489]], c, { w: 13 }); for (let i = 0; i < 4; i++) pocketAt(g, 62 + i * 138, -760, 178 + i * 138, -560, c, 14); for (const [x, y] of [[62, -790], [598, -790], [50, -515], [330, -515], [610, -515]]) nut(g, x, y, 10); }
      floor(g, -300, 1200, -480); chuteArt(g, 330, -440, -236, 170, 74, mix(c, [60, 66, 76], 0.45));
    }
    function lower(g, id) {
      const c = paintOf(id), x0 = -430, x1 = 1130, y0 = 1290, y1 = 2060; g.fillStyle = lin(g, 0, y0, 0, y1, [0, '#101216'], [0.35, '#23262c'], [1, '#33363c']); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (Look.on) { Look.concrete(g, x0 - 60, x0 + 40, y0, y1); Look.concrete(g, x1 - 40, x1 + 60, y0, y1); Look.concrete(g, x0 - 60, x1 + 60, y1 - 60, y1 + 10); } else { g.fillStyle = '#7b766d'; g.fillRect(x0 - 60, y0, 100, y1 - y0); g.fillRect(x1 - 40, y0, 100, y1 - y0); g.fillRect(x0 - 60, y1 - 60, x1 - x0 + 120, 70); }
      for (const x of [x0 + 70, x1 - 104]) column(g, x, y0 + 40, y1 - 60); floor(g, x0 + 40, x1 - 40, y0);
      // the round housing of the one below, with its hopper and motor
      motor(g, 560, 1700, 230, 170); slab(g, [[-90, 1640], [430, 1640], [470, 1720], [470, 1960], [400, 2000], [-60, 2000], [-130, 1960], [-130, 1720]], c, { w: 13 }); slab(g, [[-120, 1606], [460, 1606], [460, 1648], [-120, 1648]], c, { w: 8 }); for (let i = 0; i < 4; i++) pocketAt(g, -92 + i * 138, 1740, 24 + i * 138, 1940, c, 14); for (let x = -100; x < 460; x += 70) nut(g, x, 1627, 8);
      slab(g, [[20, 1490], [320, 1490], [250, 1606], [90, 1606]], mix(c, [60, 66, 76], 0.45), { w: 9 }); g.fillStyle = '#0e1014'; g.beginPath(); g.ellipse(170, 1492, 140, 14, 0, 0, TAU); g.fill(); chuteArt(g, 170, 1330, 1410, 96, 58, STEEL);
      g.fillStyle = lin(g, 0, y0 + 40, 0, y0 + 240, [0, 'rgba(4,6,14,.55)'], [1, 'rgba(4,6,14,0)']); g.fillRect(x0 + 40, y0 + 40, x1 - x0 - 80, 200);
    }
    // the stone on its way between them: one path a picture
    function falling(sim, up) {
      const [x, y0, y1, w] = up ? [330, -240, 150, 60] : [170, 1404, 1496, 44], n = up ? 16 : 9, v = up ? 1.5 : 3, t = sim.time * v; if (y0 > seen.y1 || y1 < seen.y0) return; if (sim.m.state !== 'run' && !up) return;
      const m = MATS[sim.dep[0][0]]; ctx.fillStyle = rgb(mixc(m.base, m.fresh, 0.5)); ctx.beginPath();
      for (let i = 0; i < n; i++) { const q0 = t + i * 0.618, u = q0 % 1, k = Math.floor(q0) * 7 + i, h = Math.sin(k * 12.9) * 43758.5 % 1, r = (up ? 7 : 5) + Math.abs(h) * 11, px = x + h * w, py = y0 + (y1 - y0) * (0.25 * u + 0.75 * u * u); for (let j = 0; j < 5; j++) { const q = k + u * 5 + j * 1.257, R = r * (0.75 + 0.25 * Math.sin(k * 3 + j * 2)); j ? ctx.lineTo(px + Math.cos(q) * R, py + Math.sin(q) * R) : ctx.moveTo(px + Math.cos(q) * R, py + Math.sin(q) * R); } ctx.closePath(); } ctx.fill();
    }
    // the scale in the corner, like the jaw's. opt.bar false: without it
    function scaleBar(sim, C) { const k = 1000 / sim.mmpx * C.Z; let m = 0.5; for (const c of [0.5, 1, 2, 5, 10, 20]) { m = c; if (c * k >= 70) break; } const l = m * k, x = 22, y = H - 168 - SB, fs = Math.max(17, 10.5 * dpr / RS), t = m < 1 ? m * 100 + ' cm' : m + ' m'; ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.font = `700 ${fs}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(14,15,17,.55)'; ctx.fillRect(x - 8, y - 12 - fs, Math.max(l, ctx.measureText(t).width) + 16, fs + 22); ctx.fillStyle = '#f1ece2'; ctx.fillRect(x, y, l, 4); ctx.fillStyle = '#14161a'; ctx.fillRect(x + l / 2, y, l / 2, 4); ctx.fillStyle = '#f1ece2'; ctx.fillRect(x, y - 6, 2, 14); ctx.fillRect(x + l - 2, y - 6, 2, 14); ctx.fillText(t, x, y - 9); }

    // ---------- dust and sparks: thin tufts in the colour of the rock, never so many that they hide the work ----------
    function fx(sim, L) {
      for (const e of sim.fx) {
        if (e._r) continue; e._r = 1; const m = e.mat ? MATS[e.mat] : null, col = m ? mixc(mixc(m.base, m.rind, 0.35), [176, 160, 134], 0.45) : [168, 156, 136], room = 1 - fxp.dust.length / 48, wet = sim.up.dust ? 0.4 : 1;
        const tuft = (n, v, r) => { n *= room * wet; for (n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); n > 0; n--) puff(e.x + (Math.random() - 0.5) * 30, e.y + (Math.random() - 0.5) * 20, 1, v, r, col); }, bits = (n) => { for (; n > 0 && fxp.chips.length < 90; n--) chip(e.x, e.y, m ? mixc(m.fresh, m.base, Math.random()) : [150, 146, 140]); };
        if (e.t === 'dust') tuft(0.35 + e.amount * 1.1, 50, 9 + Math.min(9, e.amount * 5)); else if (e.t === 'crush') { tuft(0.5 + Math.min(1.5, e.mass * 0.04), 60, 12); bits(Math.min(5, 1 + e.mass * 0.2)); }
        else if (e.t === 'snap') { tuft(2.5 + Math.min(4, e.mass * 0.03), 90, 16); bits(9); } else if (e.t === 'sparks') spark(e.x, e.y, 9); else if (e.t === 'sledge') { bits(6); tuft(1.2, 60, 11); spark(e.x, e.y, 3); } else if (e.t === 'toggle') { spark(e.x, e.y, 16); tuft(3, 120, 18); }
        else if (e.t === 'chip' || e.t === 'spall' || e.t === 'split') { bits(3); tuft(0.7, 50, 10); } else if (e.t === 'impact' && e.v > 3 && e.m > 4 && !e.belt) tuft(0.3, 30, 9);
      } void L;
    }
    const streams = (sim, L) => { for (const b of sim.rocks) if (b.rock.steel) { drawRock(b, L, sim.weather); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); poly(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,140,30,${0.65 + 0.35 * Math.sin(sim.time * 12)})`; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); } };

    // ---------- where to put your finger: a ring round the stuck stone that fills up, and a hand that shows the move ----------
    function handArt(g) {
      const P = [[0, 0], [9, 0], [12, 4], [12, 34], [16, 30], [23, 30], [26, 34], [30, 32], [36, 33], [39, 38], [44, 38], [48, 43], [48, 66], [42, 82], [40, 92], [8, 92], [5, 80], [-12, 58], [-14, 50], [-8, 46], [-3, 50], [-3, 4]];
      g.save(); g.translate(22, 10); g.lineJoin = 'round'; poly(g, P.map(([x, y]) => [x + 3, y + 4])); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); poly(g, P); g.strokeStyle = '#14161b'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#fff6e2'; g.fill(); g.strokeStyle = 'rgba(20,22,28,.35)'; g.lineWidth = 2; g.beginPath(); for (const x of [13, 25, 37]) { g.moveTo(x, 40); g.lineTo(x, 56); } g.stroke(); g.restore();
    }
    const MOVE = { slab: [-0.75, 0.66], lump: [-1, -0.05], rider: [0, 1], block: [-0.8, -0.6] };
    function help(sim, Z) {
      const J = sim.jam, s = sim.scrap, t = performance.now() / 1000, ring = (x, y, r, p, col) => { const w = Math.min(9, 5 / Z), q = r + 5 * Math.sin(t * 6); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(12,13,18,.75)'; ctx.lineWidth = w * 1.9; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; if (p === null) ctx.setLineDash([r * 0.42, r * 0.32]); ctx.globalAlpha = p === null ? 1 : 0.55 + 0.4 * Math.sin(t * 6); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; if (p > 0.01) { ctx.strokeStyle = '#8ff07a'; ctx.lineWidth = w * 1.5; ctx.beginPath(); ctx.arc(x, y, q, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p)); ctx.stroke(); } ctx.lineCap = 'butt'; };
      const hand = (x, y) => { const k = 0.62 / Z; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); part('hand', '', 0, 0, 82, 116, handArt, { finish: false }); ctx.restore(); };
      if (s && s.seen && !s.up) { const b = s.b, r = Math.max(34 / Z, b.rock.rad + 10), u = t * 1.4 % 1; ring(b.x, b.y, r, null, '#ff7a3a'); hand(b.x - 22 / Z * 0.62, b.y + (u < 0.35 ? 14 * u / 0.35 : 14) / Z - 14 / Z); }
      if (!J) return; const b = J.b; if (J.kind === 'lump') drawRock(b, light, sim.weather); const d = MOVE[J.kind], r = b.rock.rad + 10 / Z; ring(b.x, b.y, r, J.p, '#ffc52e'); if (sim.fin && sim.fin.on === 'jam') return;
      const u = Math.min(1, (t * 0.8 % 1) * 1.5), l = 80 / Z, x = b.x + d[0] * l * (J.mode === 'press' ? 0 : u), y = b.y + d[1] * l * (J.mode === 'press' ? 0.25 : u);
      if (J.mode !== 'press') { ctx.strokeStyle = 'rgba(255,246,226,.9)'; ctx.fillStyle = 'rgba(255,246,226,.95)'; ctx.lineWidth = 5 / Z; const a = r * 0.7, e = l + r * 0.5, h = 17 / Z, ex = b.x + d[0] * e, ey = b.y + d[1] * e; ctx.beginPath(); ctx.moveTo(b.x + d[0] * a, b.y + d[1] * a); ctx.lineTo(ex, ey); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex + d[0] * h, ey + d[1] * h); ctx.lineTo(ex - d[1] * h * 0.7, ey + d[0] * h * 0.7); ctx.lineTo(ex + d[1] * h * 0.7, ey - d[0] * h * 0.7); ctx.fill(); }
      hand(x - 14 / Z, y - 6 / Z);
    }
    function build(sim) {
      const key = [sim.tier.id, Look.tag, RS, I18N.paint, [...sim.plant].sort()].join('|'); if (key === layK && lay && lay.front) return;
      if (key !== layK || !lay) { if (lay) { free(lay.back); free(lay.front); free(lay.tower); } X.clear(); layK = key; lay = {}; }
      if (artOf !== sim.mod) { artOf = sim.mod; art = sim.mod.art(X); } if (art.reset) art.reset(); const B = art.BX, ls = art.lit || [0, 0, B.w, B.h];
      const box2 = (k) => ({ light: 0.7, rimA: 0.5, box: ls.map(v => v * k) }), k = detail(B.w, B.h);
      if (!lay.back) { lay.back = bake(B.x, B.y, B.w, B.h, (g) => art.back(g, sim), { finish: { light: 0, rimA: 0.3 } }); made(); }   // (one at a time when it is made ready beforehand)
      if (lay.tower === undefined) { const S = art.storey; lay.tower = S && sim.plant.has(S.id) ? S.up ? bake(-310, -950, 1520, 2090, (g) => upper(g, S.id), { cap: 2.4e6 }) : bake(-500, 1284, 1700, 790, (g) => lower(g, S.id), { cap: 2.4e6 }) : null; if (lay.tower) made(); }
      lay.front = bake(B.x, B.y, B.w, B.h, (g) => art.front(g, sim), { finish: box2(k) }); made();
    }
    // sim: a MachineSim, C: camera { Z, ox, oy }, opt: { dt, hour, time, shake, slow } — the same as Render.plant.frame
    function frame(sim, C, weather, opt = {}) {
      C = { Z: C.Z, ox: C.ox, oy: C.oy, cx: (360 - C.ox) / C.Z, cy: (H / 2 - C.oy) / C.Z, Z0: C.Z };   // (Classic places the mountains by the middle of the view)
      const dt = opt.dt || 0.016, save = sim.src; view.weather = weather; view.hour = opt.hour ?? 10; view.month = save && save.day ? Career.month(save.day) : null; view.camZ = C.Z; frameNo++;
      layersFor(save, weather, sim, dt, C); spriteBudget = lookNew ? 1e4 : 4; lookNew = false; litBudget = 8; lowQ = dpr < Math.min(2, window.devicePixelRatio || 1) - 0.01; if (frameNo % 60 === 0) sweepPiles();
      QK = RS * clamp(Math.ceil(cam.zSettled * 2) / 2, 0.5, 1.5);
      if (surOf !== sim) { surOf = sim; sur = surround(sim, weather); X.sim = sim; if (art && art.reset) art.reset(); fxp.dust.length = fxp.chips.length = fxp.sparks.length = 0; sim.onGone = () => { if (surOf === sim) surOf = sur = null; sceneCam = null; lastKey = ''; }; }
      build(sim); sim.camZ = C.Z; const sk = sim.slowT > 0 ? sim.slowK : 1; X.slow = !!opt.slow || sk < 1;
      const L = light = lightNow = lightAt(view.hour, weather), sh = (opt.shake || 0) + (sim.shake || 0), sx = (Math.random() - 0.5) * sh * RS, sy = (Math.random() - 0.5) * sh * RS, m = 24 / C.Z, t = opt.time ?? sim.time;
      sim.shake = Math.max(0, (sim.shake || 0) * Math.exp(-dt * 7) - 0.02);
      seen.x0 = -C.ox / C.Z - m; seen.x1 = (W - C.ox) / C.Z + m; seen.y0 = -C.oy / C.Z - m; seen.y1 = (H - C.oy) / C.Z + m;
      fx(sim, L); sweepSprites(sim, dt); ctx.setTransform(1, 0, 0, 1, 0, 0); drawSceneCached(sur, weather, C, sx, sy, L, dt);
      ctx.setTransform(RS * C.Z, 0, 0, RS * C.Z, C.ox * RS + sx, C.oy * RS + sy);
      if (lay.tower) { put(lay.tower, true); if (!art.storey.up) falling(sim, false); }
      drawStacker(sim, L); put(lay.back, true); if (lay.tower && art.storey.up) falling(sim, true);   // (down into the hopper)
      drawFeeder(sim, t, false); drawBelt(sim, t); art.behind(ctx, sim, dt);
      drawRockShadows(sim, L); for (const b of sim.rocks) drawRock(b, L, weather); drawParts(sim, L); if (art.streaks) art.streaks(ctx, sim, X.slow ? 0.125 : 1);
      art.before(ctx, sim, dt); put(lay.front, true); art.over(ctx, sim, dt); streams(sim, L); drawFeeder(sim, t, true); drawFxBack(L); drawTruck(sim, weather); drawFxFront(L, dt * sk); help(sim, C.Z);
      ctx.setTransform(RS, 0, 0, RS, 0, 0); drawWeather(weather, dt); ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (L.dark > 0.01) { ctx.fillStyle = rgb(L.col, 0.05); ctx.fillRect(0, 0, cv.width, cv.height); drawDark(sim, C, L.dark); }
      const vk = cv.width + 'x' + cv.height + Look.tag; if (vk !== vigK) { vigK = vk; drop(vig); vig = off(cv.width, cv.height); const g = vig.getContext('2d'), w = cv.width, h = cv.height, r = g.createRadialGradient(w / 2, h * 0.45, h * 0.3, w / 2, h * 0.5, h * 0.78); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, Look.on ? 'rgba(10,12,24,.32)' : 'rgba(0,0,0,.42)'); g.fillStyle = 'rgba(255,240,216,.05)'; g.fillRect(0, 0, w, h); g.fillStyle = r; g.fillRect(0, 0, w, h); }
      ctx.drawImage(vig, 0, 0); if (opt.bar !== false) scaleBar(sim, C);
    }
    return { frame, get W() { return W; }, get H() { return H; } };
  })();
  BenchKit = BenchKit0;
