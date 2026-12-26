/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   mill_draw.js — the picture of the hammer mill, and what it shares with the VSI (MK: sprites, small stones, dust, belts).
   A piece of render.js, put in after plant_draw.js. Everything that stands still or only turns is painted once and copied.
   ============================================================ */
  const MK = (() => {
    // ---------- sprites: painted once for each of four distances, and kept (three at most): zooming back and forth paints nothing.
    // When a sharper one is needed the old one stands in, and one new picture is painted a frame. (A picture much bigger than it is
    // shown is slow to copy, so the far view does not use the sharp ones) ----------
    const S = {}; let turnF = -1;
    const level = (cap) => { const q = QK / RS; return Math.min(cap, q <= 0.55 ? 0.5 : q <= 0.8 ? 0.75 : q <= 1.05 ? 1 : 1.5) * RS; };
    function pic(id, k, now, make) {
      let s = S[id]; if (!s || s.look !== Look.tag || s.lang !== I18N.paint || s.rs !== RS) { if (s) for (const v of s.v) drop(v.c); s = S[id] = { look: Look.tag, lang: I18N.paint, rs: RS, v: [] }; }
      let v = s.v.find(x => x.k === k); if (v) return v; if (s.v.length && !now && turnF === frameNo) return s.v.reduce((a, b) => Math.abs(a.k - k) < Math.abs(b.k - k) ? a : b);
      if (!now) turnF = frameNo; v = { k, c: make() }; s.v.push(v); if (s.v.length > 3) drop(s.v.shift().c); made(); return v;
    }
    function spr(id, x0, y0, x1, y1, f, o, cap = 1.5, now) {
      const k = level(cap), v = pic(id, k, now, () => { const c = off((x1 - x0) * k, (y1 - y0) * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); swapCtx(g, () => f(g)); if (Look.on && o !== 0) Look.finish(c, k, o || { light: 0.8, rimA: 0.5 }); return c; }); ctx.drawImage(v.c, x0, y0, x1 - x0, y1 - y0);
    }
    // a big picture in pieces that leave out its empty middle: less to copy, and painting it again never takes a whole frame's time
    // box: the whole picture (for its light); m: overlap, so the lit rim does not stop at the seams
    function tiles(id, [x0, y0, x1, y1], R, f, o = {}, cap = 1.25) {
      const m = 6, k = level(cap);
      for (let i = 0; i < R.length; i++) {
        const [X, Y, X1, Y1] = R[i], w = X1 - X, h = Y1 - Y, v = pic(id + i, k, false, () => { const c = off((w + 2 * m) * k, (h + 2 * m) * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, (m - X) * k, (m - Y) * k); g.beginPath(); g.rect(X - m, Y - m, w + 2 * m, h + 2 * m); g.clip(); swapCtx(g, () => f(g)); if (Look.on) Look.finish(c, k, { ...o, box: [(x0 - X + m) * k, (y0 - Y + m) * k, (x1 - x0) * k, (y1 - y0) * k] }); return c; });
        if (X > seen.x1 || X + w < seen.x0 || Y > seen.y1 || Y + h < seen.y0) continue; const t = v.k, e = 0.6 / t; ctx.drawImage(v.c, m * t, m * t, (w + e) * t, (h + e) * t, X, Y, w + e, h + e);
      }
    }
    const spin = (x, y, a, f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); f(); ctx.restore(); };
    // the pictures are let go when the player leaves the machine
    function free() { for (const q of packs) { drop(q.c); q.c = null; } packs.length = 0; for (const id in S) { for (const v of S[id].v) drop(v.c); delete S[id]; } if (sheet) { wipe(); drop(sheet); sheet = null; } tag = ''; }
    // ---------- surfaces, in both looks ----------
    function flat(g, P, c, w = 2) { pathOf(g, P); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = w; g.stroke(); }
    // castings, sawn faces, pockets, wear plates and nuts as on the jaw crusher (look_machine.js), so all machines are of one family
    const box4 = (P) => { const x = P.map(p => p[0]), y = P.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }, L2 = (g, x0, y0, x1, y1, S) => { const c = g.createLinearGradient(x0, y0, x1, y1); S.forEach((q, i) => c.addColorStop(i / (S.length - 1), q)); return c; };
    function cast(g, P, col, w = 11) { if (Look.on) LookM.slab(g, P, LookM.rich(col), { w }); else painted(g, P, col, 1, 0.05); }
    const cut = (g, P, col) => cast(g, P, col);
    function sect(g, P) { const [x0, y0, x1, y1] = box4(P); pathOf(g, P); if (!Look.on) { g.fillStyle = '#963f2d'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.stroke(); return; } g.fillStyle = L2(g, x0, y0, x1, y1, ['#dc6040', '#b83d26', '#842718']); g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(255,214,190,.3)'; g.lineWidth = 2.2; g.beginPath(); for (let d = -(y1 - y0); d < x1 - x0; d += 12) { g.moveTo(x0 + d, y1); g.lineTo(x0 + d + (y1 - y0), y0); } g.stroke(); g.restore(); pathOf(g, P); g.strokeStyle = 'rgba(8,8,16,.75)'; g.lineWidth = 2; g.stroke(); }
    // a line moved d to the left of its direction
    function side(l, d) { return l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], n = (u, v) => { const q = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / q, -(v[0] - u[0]) / q]; }, m = i ? n(a, p) : n(p, b), k = i < l.length - 1 ? n(p, b) : m, x = m[0] + k[0], y = m[1] + k[1], q = 2 / Math.max(0.6, x * x + y * y); return [p[0] + x * d * q, p[1] + y * d * q]; }); }
    // the wall of a chamber, sawn open: wear plates th thick along the line, behind them the red face w wide
    function walls(g, line, th = 26, w = 20) { const a = side(line, th), b = side(line, th + w); sect(g, a.concat(b.slice().reverse())); for (let i = 1; i < line.length; i++) plates(g, line[i - 1], line[i], th); }
    function plates(g, a, b, th, n) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), k = n || Math.max(1, Math.round(L / 104)), N = makeNoise(31 + (a[0] + b[1] | 0)), dark = -(dy / L) * 0.6 + (dx / L) * 0.8 < 0; g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(dy, dx));
      for (let i = 0; i < k; i++) { const x = i * L / k + 1, w = L / k - 2.5; g.fillStyle = Look.on ? L2(g, 0, 0, 0, -th, ['#d2d2cc', '#8d8f8f', '#5b5e62', '#2a2d33']) : '#7b7c7a'; g.fillRect(x, -th, w, th); g.fillStyle = pat('noise'); g.fillRect(x, -th, w, th); if (Look.on) { g.strokeStyle = 'rgba(16,18,26,.35)'; g.lineWidth = 1; g.beginPath(); for (let j = 0; j < w / 6; j++) { const q = x + N.r() * w; g.moveTo(q, -1); g.lineTo(q + 3 + N.r() * 14, -1 - N.r() * 6); } g.stroke(); }
        g.fillStyle = Look.on ? 'rgba(255,253,244,.9)' : 'rgba(255,250,236,.45)'; g.fillRect(x, -2.6, w, 2.6); g.fillStyle = 'rgba(6,8,16,.75)'; g.fillRect(x + w, -th, 2.4, th); g.fillStyle = dark ? 'rgba(6,8,18,.28)' : 'rgba(255,240,206,.1)'; g.fillRect(x, -th, w, th); plantBolt(g, x + w / 2, -th * 0.55, Math.min(6, th * 0.26)); }
      g.restore();
    }
    function wear(g, P, face) { if (!Look.on) { flat(g, P, '#7b7c7a'); g.strokeStyle = '#c4c0b6'; g.lineWidth = 5; } else { const [x0, y0, x1, y1] = box4(P); pathOf(g, P); g.fillStyle = L2(g, x0, y0, x1, y1, ['#a6a8a6', '#74777a', '#3a3d43']); g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.restore(); g.strokeStyle = 'rgba(8,10,18,.75)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(246,244,236,.9)'; g.lineWidth = 4; } g.beginPath(); face.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    // a pocket sunk between the ribs of a casting
    function pocket(g, x0, y0, x1, y1, col, k = 14) {
      const P = [[x0 + k, y0], [x1 - k, y0], [x1, y0 + k], [x1, y1 - k], [x1 - k, y1], [x0 + k, y1], [x0, y1 - k], [x0, y0 + k]]; if (!Look.on) { pathOf(g, P); g.fillStyle = rgb(mixc(col, [0, 0, 0], 0.26)); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke(); return; }
      const c = LookM.rich(col), C = [14, 20, 44], W = [255, 238, 200]; pathOf(g, P); g.fillStyle = L2(g, x0, y0, x0 + (x1 - x0) * 0.6, y1, [rgb(mixc(c, C, 0.66)), rgb(mixc(c, C, 0.4)), rgb(mixc(c, C, 0.24))]); g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.fillStyle = L2(g, 0, y0, 0, y0 + 40, ['rgba(4,7,18,.72)', 'rgba(4,7,18,0)']); g.fillRect(x0, y0, x1 - x0, 40); g.fillStyle = L2(g, x0, 0, x0 + 30, 0, ['rgba(4,7,18,.6)', 'rgba(4,7,18,0)']); g.fillRect(x0, y0, 30, y1 - y0); g.fillStyle = rgb(mixc(c, W, 0.36)); g.beginPath(); g.moveTo(x0 + k, y1); g.lineTo(x0 + k + 7, y1 - 9); g.lineTo(x1 - k - 3, y1 - 9); g.lineTo(x1 - 9, y1 - k - 3); g.lineTo(x1 - 9, y0 + k); g.lineTo(x1, y0 + k); g.lineTo(x1, y1 - k); g.lineTo(x1 - k, y1); g.fill(); g.restore();
      g.lineWidth = 2.2; g.strokeStyle = 'rgba(4,7,18,.8)'; g.beginPath(); g.moveTo(x0, y1 - k); g.lineTo(x0, y0 + k); g.lineTo(x0 + k, y0); g.lineTo(x1 - k, y0); g.stroke(); g.strokeStyle = rgb(mixc(c, W, 0.75), 0.9); g.beginPath(); g.moveTo(x1, y0 + k); g.lineTo(x1, y1 - k); g.lineTo(x1 - k, y1); g.lineTo(x0 + k, y1); g.stroke();
    }
    // the far side of a chamber: bolted steel plates in rows, polished by the stone, darker the deeper
    function back2(g, IN, y0, y1) {
      const [x0, , x1] = box4(IN), pw = 168, ph = 134, N = makeNoise(33), C = [14, 20, 44], W = [255, 238, 200]; g.save(); pathOf(g, IN); g.clip(); g.fillStyle = '#14171e'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0, r = 0; y < y1; y += ph, r++) for (let x = x0 - (r % 2) * pw / 2; x < x1; x += pw) {
        const t = clamp((y - y0) / (y1 - y0), 0, 1), v = 0.92 + N.r() * 0.18, col = (Look.on ? mixc([124, 132, 144], [42, 47, 60], Math.pow(t, 0.75)) : mixc([98, 101, 104], [52, 55, 60], t)).map(q => q * v); if (!Look.on) { g.fillStyle = rgb(col); g.fillRect(x + 2, y + 2, pw - 4, ph - 4); }
        else { g.fillStyle = L2(g, x, y, x + 90, y + ph, [rgb(mixc(col, W, 0.14)), rgb(col), rgb(mixc(col, C, 0.38))]); g.fillRect(x + 3, y + 3, pw - 6, ph - 6); for (let i = 0; i < 12; i++) { const a = x + 14 + N.r() * 134, b = y + 10 + N.r() * 70, l = 14 + N.r() * 42; g.strokeStyle = N.r() < 0.6 ? `rgba(230,234,240,${0.05 + N.r() * 0.12 * (1 - t * 0.6)})` : 'rgba(6,8,16,.2)'; g.lineWidth = 0.8 + N.r() * 1.8; g.beginPath(); g.moveTo(a, b); g.lineTo(a + (N.r() - 0.3) * 14, b + l); g.stroke(); }
          g.fillStyle = `rgba(255,244,220,${0.38 * (1 - t * 0.7)})`; g.fillRect(x + 3, y + 3, pw - 6, 2.4); g.fillRect(x + 3, y + 3, 1.8, ph - 6); g.fillStyle = 'rgba(4,6,14,.6)'; g.fillRect(x + 3, y + ph - 6, pw - 6, 3); g.fillRect(x + pw - 6, y + 3, 3, ph - 6); }
        for (const [a, b] of [[22, 24], [pw - 22, 24], [22, ph - 24], [pw - 22, ph - 24]]) { g.fillStyle = 'rgba(4,6,14,.7)'; g.beginPath(); g.arc(x + a, y + b, 7, 0, TAU); g.fill(); g.fillStyle = rgb(mixc(col, [255, 255, 255], 0.16)); g.beginPath(); g.arc(x + a + 0.7, y + b + 0.9, 4.8, 0, TAU); g.fill(); }
      }
      g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = L2(g, 0, y0 + (y1 - y0) * 0.35, 0, y1, ['rgba(5,7,16,0)', 'rgba(5,7,16,.4)', 'rgba(5,7,16,.74)']); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.restore();
    }
    // the shade a casing throws on the wall behind it
    function under(g, line, w, a = 0.6) { g.save(); g.lineJoin = 'round'; for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(4,6,14,${a / 5})`; g.lineWidth = w * (1 - i / 5) * 2; g.beginPath(); line.forEach(([x, y], k) => k ? g.lineTo(x + 5, y + 8) : g.moveTo(x + 5, y + 8)); g.stroke(); } g.restore(); }
    // a floor of a tower: grating on beams, its columns, a rail
    function floor(g, x0, x1, y, cols, y1, hole) {
      for (const x of cols) { bar(g, x, y + 40, x, y1, 34, [92, 98, 104]); cast(g, [[x - 34, y + 40], [x + 34, y + 40], [x + 20, y + 74], [x - 20, y + 74]], [92, 98, 104], 5); } for (const [a, b] of hole ? [[x0, hole[0]], [hole[1], x1]] : [[x0, x1]]) { cast(g, [[a, y + 14], [b, y + 14], [b, y + 44], [a, y + 44]], [104, 110, 116], 6); g.fillStyle = '#23262c'; g.fillRect(a, y, b - a, 14); g.fillStyle = '#7f858e'; for (let x = a + 2; x < b - 4; x += 13) g.fillRect(x, y, 3.5, 14); g.fillStyle = '#c9ced4'; g.fillRect(a, y, b - a, 3); for (let x = a + 60; x < b; x += 160) plantBolt(g, x, y + 29, 6); }
    }
    function conc(g, x0, x1, y0, y1) { if (Look.on) { Look.concrete(g, x0, x1, y0, y1); return; } g.fillStyle = '#7c776e'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = '#a39d92'; g.fillRect(x0, y0, x1 - x0, 8); }
    function yard(g, a, b, xa, xb) { if (Look.on) { slab(g, a, b, xa, xb); return; } g.fillStyle = '#8a8680'; g.fillRect(a, 1108, b - a, 40); g.fillStyle = pat('noise'); g.fillRect(a, 1108, b - a, 40); g.fillStyle = '#5b5852'; g.fillRect(a, 1146, b - a, 16); }
    function bar(g, x0, y0, x1, y1, w, col) {  if (Look.on) { beam(g, x0, y0, x1, y1, w, col); return; } g.strokeStyle = rgb(col || [84, 88, 92]); g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    // soft shade over a region: stops [t, alpha]
    function shadeV(g, x0, y0, x1, y1, st) { const c = g.createLinearGradient(0, y0, 0, y1); for (const [t, a] of st) c.addColorStop(t, `rgba(6,8,16,${a})`); g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    function shadeH(g, x0, y0, x1, y1, st) { const c = g.createLinearGradient(x0, 0, x1, 0); for (const [t, a] of st) c.addColorStop(t, `rgba(6,8,16,${a})`); g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    // ---------- small stones: stamped from one sheet (colour x size x shape x sixteen directions), so a stone is one copy ----------
    const N = 2048; let sheet = null, sets = new Map(), sx = 0, sy = 0, sh = 0, tag = '', bf = -1, first = 0; const want = new Map();
    const SHAPES = [[1, 0.12, 0.5, 0.86, -0.3, 0.92, -0.95, 0.35, -0.8, -0.55, -0.05, -0.98, 0.72, -0.7], [0.95, 0.3, 0.25, 0.9, -0.62, 0.72, -1, -0.1, -0.45, -0.85, 0.5, -0.88], [1, -0.15, 0.7, 0.72, -0.1, 0.95, -0.85, 0.5, -0.92, -0.4, -0.2, -0.9, 0.6, -0.78], [0.9, 0.45, 0.05, 0.96, -0.8, 0.6, -0.96, -0.3, -0.3, -0.95, 0.85, -0.5]];
    function wipe() { sets.clear(); sx = sy = sh = 0; if (sheet) { const g = sheet.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); } }
    function pebble(g, col, ci, r, a, fl, soil) {
      const P = SHAPES[ci], e = fl ? 0.5 : 0.86, m = P.length / 2, c0 = rgb(col), hi = rgb(mixc(col, [255, 246, 226], Look.on ? 0.36 : 0.22)), lo = rgb(mixc(col, [18, 18, 26], Look.on ? 0.5 : 0.34)), mid = rgb(mixc(col, [30, 30, 36], 0.22)), c = Math.cos(a), s = Math.sin(a), Q = []; for (let k = 0; k < m; k++) { const u = P[k * 2] * r, v = P[k * 2 + 1] * r * e; Q.push([u * c - v * s, u * s + v * c]); }
      g.fillStyle = lo; g.beginPath(); Q.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); if (soil) { g.fillStyle = c0; g.beginPath(); g.ellipse(-r * 0.1, -r * 0.14, r * 0.8, r * 0.6 * e, a, 0, TAU); g.fill(); return; }
      // the broken faces: a small crown moved towards the light, each side with its own tone
      const q = 0.52, ox = -r * 0.1, oy = -r * 0.14 * e, K = Q.map(([x, y]) => [x * q + ox, y * q + oy]);
      if (r > 2.4) for (let k = 0; k < m; k++) { const A = Q[k], B = Q[(k + 1) % m], C = K[(k + 1) % m], D = K[k], nx = B[1] - A[1], ny = A[0] - B[0], l = Math.hypot(nx, ny) || 1, d = -(nx * 0.55 + ny * 0.83) / l; g.fillStyle = d > 0.35 ? hi : d > -0.25 ? c0 : d > -0.7 ? mid : lo; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.lineTo(D[0], D[1]); g.fill(); }
      g.fillStyle = r > 2.4 ? rgb(mixc(col, [255, 246, 226], 0.13)) : c0; g.beginPath(); K.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
      if (r > 5) { g.fillStyle = 'rgba(30,28,30,.25)'; g.fillRect(-r * 0.2, -r * 0.05, r * 0.16, r * 0.1); g.fillRect(r * 0.12, -r * 0.3 * e, r * 0.1, r * 0.09); g.fillStyle = 'rgba(255,250,238,.3)'; g.fillRect(-r * 0.05, -r * 0.34 * e, r * 0.1, r * 0.07); }
    }
    function bake(col, ci, step, fl, soil) {
      const r = Math.pow(2, step / 2), n = Math.ceil(r * 2.4) + 4; if (!sheet) sheet = off(N, N); const g = sheet.getContext('2d'); if (sx + n * 8 > N) { sx = 0; sy += sh; sh = 0; } if (sy + n * 2 > N) wipe();
      const T = { x: sx, y: sy, n, r }; for (let i = 0; i < 16; i++) { g.setTransform(1, 0, 0, 1, T.x + (i & 7) * n + n / 2, T.y + (i >> 3) * n + n / 2); pebble(g, col, ci, r, i / 16 * TAU, fl, soil); }
      sx += n * 8; sh = Math.max(sh, n * 2); return T;
    }
    const colOf = (p) => { const m = p.mat; if (m._gc) return m._gc[p.ci]; const f = (t) => /(\d+)[, ]+(\d+)[, ]+(\d+)/.exec(t), hx = (t) => [1, 3, 5].map(i => parseInt(t.substr(i, 2), 16)); m._gc = [0, 1, 2, 3].map(i => m.soil ? hx(m.soilC[i]) : f(m.grav[i]).slice(1, 4).map(Number)); return m._gc[p.ci]; };
    // these machines are stepped right up to the moment of the picture, so nothing is drawn behind its place (back belongs to the jaw)
    function lens(f) { const b = back; back = 0; try { f(); } finally { back = b; } }
    function ask(p, px) { if (px < 1.1) return; const st = Math.min(10, Math.ceil(Math.log2(px) * 2 - 0.01)), fl = p.flat > 0.42 ? 1 : 0, mk = p.mat._gk || (p.mat._gk = Object.keys(MATS).indexOf(p.mat.key) + 1), key = mk * 1024 + p.ci * 256 + fl * 128 + st; if (!sets.has(key)) want.set(key, [colOf(p), p.ci, st, fl, p.soil]); }
    // kk: pixels a unit when it is painted on a picture of its own; gives the number of stones whose stamp is not ready yet
    function stones(list, test, kk) {
      const spx = kk || view.camZ * RS; let miss = 0; if (tag !== Look.tag) { tag = Look.tag; wipe(); first = frameNo; } if (bf !== frameNo) {   // (painted before the first copy of the picture, never between two: then the browser would copy the whole sheet)
        bf = frameNo; let n = frameNo - first < 3 ? 30 : 2; for (const [key, a] of want) { if (n-- <= 0) break; want.delete(key); if (!sets.has(key)) sets.set(key, bake(...a)); }
        if (frameNo === first) for (const p of list) ask(p, p.r * spx); for (const [key, a] of want) { if (frameNo !== first) break; want.delete(key); sets.set(key, bake(...a)); }
      }
      for (let i = 0; i < list.length; i++) {
        const p = list[i], r = p.r; if (test && !test(p)) continue; const x = p.x, y = p.y; if (!kk && (x + r < seen.x0 || x - r > seen.x1 || y + r < seen.y0 || y - r > seen.y1)) continue; const px = r * spx;
        if (px < 1.1) { ctx.fillStyle = p.c; ctx.fillRect(x - r, y - r * 0.8, r * 1.9, r * 1.6); continue; }
        const st = Math.min(10, Math.ceil(Math.log2(px) * 2 - 0.01)), fl = p.flat > 0.42 ? 1 : 0, mk = p.mat._gk || (p.mat._gk = Object.keys(MATS).indexOf(p.mat.key) + 1), key = mk * 1024 + p.ci * 256 + fl * 128 + st; let T = sets.get(key);
        if (!T) { miss++; want.set(key, [colOf(p), p.ci, st, fl, p.soil]); { for (let d = 0; d < 9 && !T; d++) for (let c = 0; c < 4 && !T; c++) { const q = mk * 1024 + ((p.ci + c) & 3) * 256 + fl * 128 + st; T = (d <= 10 - st && sets.get(q + d)) || (d < st && sets.get(q - d)); } if (!T) { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 6); ctx.fill(); continue; } } }
        const q = Math.round(p.rot / TAU * 16) & 15, d = T.n * r / T.r; ctx.drawImage(sheet, T.x + (q & 7) * T.n, T.y + (q >> 3) * T.n, T.n, T.n, x - d / 2, y - d / 2, d, d);
      }
      return miss;
    }
    // ---------- stone at rest: every piece that landed is seen, in its own shape and colour (docs/STATIONS.md) ----------
    // heap: list = the pieces in the order they leave (first = lowest). Each keeps the lane it got when it landed (p.u, 0..1), slides
    // there from where it fell (p.rx, p.ry) and sinks as those under it are drawn out. half(y): half the width of the room at a height
    const lie = [];
    function heap(list, y0, y1, half, sag = 0) {
      let all = 0, kg = 0; for (const p of list) all += p.kg; lie.length = 0; const n = list.length;
      for (let i = 0; i < n; i++) { const p = list[i], v = p.u * 2 - 1, y = lerp(y0, y1, (kg + p.kg * 0.5) / Math.max(1e-6, all)) + sag * v * v * (i / n) - p.r * 0.3, x = v * Math.max(0, half(y) - p.r * 0.8); kg += p.kg; p.rx += (x - p.rx) * 0.16; p.ry += (y - p.ry) * 0.16; lie.push({ x: p.rx, y: p.ry, r: p.r, mat: p.mat, ci: p.ci, c: p.c, flat: p.flat, soil: p.soil, rot: p.rot }); }
      stones(lie);
    }
    // packed: a wall of stone that hardly moves. S: { slots: [{ x, y, r, on, mat, ci, rot, c }], box: [x0, y0, x1, y1] }; painted on a picture of its own when
    // stones have come or gone (S.dirty), at most every 12th picture
    const packs = [];
    function packed(S, shade) {
      const k = Math.min(1.5, Math.max(0.5, Math.ceil(QK / RS * 4) / 4)) * RS, [x0, y0, x1, y1] = S.box; if (!S.c || S.k !== k && S.at !== frameNo - 1 || S.look !== Look.tag || S.dirty && frameNo - S.at > 11) {
        if (S.k !== k || S.look !== Look.tag || !S.c) { drop(S.c); S.c = off((x1 - x0) * k, (y1 - y0) * k); S.k = k; S.look = Look.tag; if (!packs.includes(S)) packs.push(S); } const g = S.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S.c.width, S.c.height); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
        let miss = 0; swapCtx(g, () => { miss = stones(S.slots, (q) => q.on === 1, k); }); g.globalCompositeOperation = 'source-atop'; shade(g); g.globalCompositeOperation = 'source-over'; S.dirty = miss > 0; S.at = frameNo;
      }
      ctx.drawImage(S.c, x0, y0, x1 - x0, y1 - y0);
    }
    // the steel that hangs in the inlet of a machine without a detector: a sign with the seconds left on its rim
    function tramp(sim, t) { const Q = sim.tramp; if (!Q) return; const g = ctx, a = Q.a + Math.sin(sim.rt * 5) * 0.09; g.save(); g.translate(Q.x, Q.y); g.rotate(a); pathOf(g, Q.rock.poly.map(q => [q.x, q.y])); g.fillStyle = '#6f7a84'; g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-Q.rock.poly[2].x * 0.8, -9, Q.rock.poly[2].x * 1.5, 4); g.strokeStyle = `rgba(255,150,40,${0.65 + 0.35 * Math.sin(t * 9)})`; g.lineWidth = 5; g.stroke(); g.restore(); sign(Q.x, Q.y - 52, 1 - Q.t / Q.life, true, 0, t); }
    // ---------- dust, chips and sparks: thin tufts in the colour of the stone in shade, never a bright cloud ----------
    function fx(sim) {
      for (const e of sim.fx) {
        if (e._r) continue; e._r = 1; const m = e.mat ? MATS[e.mat] : null, col = m ? mixc(m.base, [118, 110, 98], 0.45) : [122, 114, 102], q = fxp.dust.length;
        if (e.t === 'dust') { if (q < 34 && Math.random() < 0.6) puff(e.x, e.y, 1, 46, 9 + e.amount * 12, col); }
        else if (e.t === 'crush') { if (q < 40) puff(e.x, e.y, 1 + (e.mass > 2 ? 1 : 0), 70, 12, col); for (let i = Math.min(5, 1 + e.mass); i > 0; i--) chip(e.x, e.y, m ? m.fresh : col); }
        else if (e.t === 'chip') { chip(e.x, e.y, m ? m.fresh : col); if (q < 26 && Math.random() < 0.3) puff(e.x, e.y, 1, 40, 8, col); }
        else if (e.t === 'sparks') { if (fxp.sparks.length < 46) spark(e.x, e.y, e.n || 9); } else if (e.t === 'toggle') { spark(e.x, e.y, 26); puff(e.x, e.y, 3, 110, 18, [96, 92, 88]); } else if (e.t === 'sledge') { if (e.onSteel || !m) spark(e.x, e.y, 7); else { for (let i = 0; i < 9; i++) chip(e.x, e.y, m.fresh); puff(e.x, e.y, 2, 90, 14, col); } } else if (e.t === 'split') { for (let i = 0; i < 16; i++) chip(e.x, e.y, m ? m.fresh : col); puff(e.x, e.y, 5, 150, 24, col); }
      }
      if (fxp.dust.length > 60) fxp.dust.splice(0, fxp.dust.length - 60);
    }
    // stones that fly fast are seen as streaks: one path for all of them
    function streaks(list, len, col, min) { ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); for (const p of list) { const v = p.vx * p.vx + p.vy * p.vy; if (p.st !== 0 || v < min) continue; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * len, p.y - p.vy * len); } ctx.stroke(); ctx.lineCap = 'butt'; }
    // ---------- belts ----------
    function idler() { spr('mkIdler', -14, -14, 14, 14, (g) => { g.fillStyle = '#26282b'; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); g.fillStyle = Look.on ? '#6a6f75' : '#62666b'; g.beginPath(); g.arc(-0.6, -0.8, 9.5, 0, TAU); g.fill(); g.fillStyle = '#33363a'; g.fillRect(-1.6, -9, 3.2, 18); }, 0); }
    function idl(x0, y0, x1, y1, step, a) { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); if (!hid(x, y, 16)) spin(x, y, a, idler); } }
    function drum(x, y, r, a) { spin(x, y, a, () => spr('mkDrum' + r, -r - 2, -r - 2, r + 2, r + 2, (g) => { g.fillStyle = '#2c2f33'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = '#565b61'; g.beginPath(); g.arc(-1, -1, r * 0.78, 0, TAU); g.fill(); g.fillStyle = '#24272b'; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + 0.6); g.beginPath(); g.arc(r * 0.45, 0, r * 0.16, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#a4a9ae'; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill(); }, 0)); }
    function band2(x0, y0, x1, y1, run) { const g = ctx; g.strokeStyle = '#1a1b1d'; g.lineWidth = 15; g.beginPath(); g.moveTo(x0, y0 + 7.5); g.lineTo(x1, y1 + 7.5); g.stroke(); g.setLineDash([26, 40]); g.lineDashOffset = -run % 66; g.strokeStyle = '#3c3e42'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0 + 8); g.lineTo(x1, y1 + 8); g.stroke(); g.setLineDash([]); g.strokeStyle = 'rgba(255,248,230,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 + 1); g.lineTo(x1, y1 + 1); g.stroke(); }
    function product(sim, L) {   // the belt under the machine and up the incline, on its way to the next machine, the scale with its lamp
      const B = sim.tier.belt, y = B.y, run = sim.beltRun, a = -run / 11; void L;
      idl(B.inc + 40, y + 27, B.x0 - 30, y + 27, 122, a); idl(B.hx + 60, lerp(B.hy, y, 60 / (B.inc - B.hx)) + 27, B.inc - 50, y + 20, 122, a); band2(B.inc, y, B.x0, y, -run); band2(B.hx, B.hy, B.inc + 3, y, -run); drum(B.x0, y + 19, 19, a); drum(B.hx, B.hy + 20, 21, a);
      ctx.fillStyle = sim.tphNow > 1 ? '#9be36a' : '#4c5a44'; ctx.fillRect(B.scale - 17, y + 50, 34, 14);
    }
    function productNear(g, sim) {
      const B = sim.tier.belt, y = B.y; for (let x = B.inc + 60; x < B.x0; x += 230) bar(g, x, y + 40, x, 1118, 15, [84, 90, 96]); for (const k of [0.15, 0.48, 0.8]) { const x = lerp(B.inc, B.hx, k), yy = lerp(y, B.hy, k); bar(g, x, yy + 40, x - 22, 1132, 17, [74, 78, 84]); bar(g, x, yy + 40, x + 54, 1132, 12, [64, 68, 74]); }
      bar(g, B.inc - 4, y + 36, B.x0 + 24, y + 36, 19, [108, 114, 120]); bar(g, B.inc + 4, y + 36, B.hx, B.hy + 36, 19, [108, 114, 120]); g.fillStyle = '#2b2e33'; g.fillRect(B.scale - 26, y + 40, 52, 40); g.fillStyle = 'rgba(255,248,230,.2)'; g.fillRect(B.scale - 26, y + 40, 52, 3);
    }
    // the feed belt comes in from the side: dir -1 = from the right, running left
    function feedNear(g, y, x1, xa, legs, base) {
      for (const x of legs) { bar(g, x, y + 80, x, base, 26, [92, 98, 104]); } if (legs.length > 1) { bar(g, legs[0], base - 260, legs[1], y + 300, 12, [78, 84, 90]); bar(g, legs[1], base - 260, legs[0], y + 300, 12, [78, 84, 90]); }
      const c = g.createLinearGradient(0, y + 32, 0, y + 90); c.addColorStop(0, Look.on ? '#a6acb2' : '#7d838a'); c.addColorStop(0.16, '#666b72'); c.addColorStop(1, Look.on ? '#34373c' : '#54585e'); g.fillStyle = c; g.fillRect(Math.min(x1, xa), y + 34, Math.abs(xa - x1), 54); g.fillStyle = 'rgba(6,8,16,.5)'; for (let x = Math.min(x1, xa) + 14; x < Math.max(x1, xa) - 60; x += 74) { pathOf(g, [[x + 8, y + 80], [x + 34, y + 44], [x + 60, y + 80]]); g.fill(); }
      railing(g, Math.min(x1, xa) + 120, Math.max(x1, xa), y - 4, 112);
    }
    function feedBelt(y, x1, xa, run) { if (seen.y0 > y + 60) return; const a = x1 < xa ? -run / 11 : run / 11; idl(x1 + Math.sign(xa - x1) * 70, y + 27, xa, y + 27, 122, a); band2(x1, y, xa, y, x1 < xa ? -run : run); drum(x1 - Math.sign(xa - x1) * 2, y + 21, 21, a); }
    // control cabinet with its lamp
    function cabinet(g, x, y0) { painted(g, [[x, y0], [x + 118, y0], [x + 118, 1108], [x, 1108]], [188, 186, 176], 1, 0.12); g.strokeStyle = 'rgba(20,20,26,.5)'; g.lineWidth = 3; g.strokeRect(x + 10, y0 + 12, 98, 1108 - y0 - 40); g.fillStyle = '#22252a'; g.fillRect(x + 24, y0 + 30, 46, 30); g.fillStyle = '#f2c919'; g.beginPath(); g.arc(x + 88, y0 + 84, 13, 0, TAU); g.fill(); g.fillStyle = '#d4211a'; g.beginPath(); g.arc(x + 88, y0 + 84, 9, 0, TAU); g.fill(); }
    function lamp(sim, x, y) { const M = sim.m, bad = M.state === 'trip', col = bad ? '#ff4a30' : sim.svc || sim.vib > 0.25 ? '#ffb52e' : M.state === 'run' ? '#7be060' : '#6c7068'; ctx.fillStyle = '#1d1f22'; ctx.fillRect(x - 9, y - 6, 18, 8); if ((bad || sim.svc) && sim.time % 0.8 > 0.4) ctx.globalAlpha = 0.35; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 6, 8, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; }
    function plate(g, x, y, l, k = 1) { if (Look.on) LookM.drop(g, x, y, 172 * k, 104 * k); g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = '#d6cfbe'; g.fillRect(0, 0, 172, 104); if (Look.on) LookM.glossy(g, 0, 0, 172, 104); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(4, 4, 164, 96); g.fillStyle = '#2a2721'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; l.forEach((t, i) => { g.font = (i ? '600 18px' : '700 23px') + ' "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(I18N.t(t), 13, 30 + i * 21 + (i ? 3 : 0), 148); }); for (const [a, b] of [[9, 9], [163, 9], [9, 95], [163, 95]]) bolt(g, a, b, 3); g.restore(); }
    function steelGlow(b, t, L, w) { drawRock(b, L, w); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); pathOf(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,140,30,${0.6 + 0.4 * Math.sin(t * 12)})`; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); }
    // stuck stone: a pulsing edge round the block and a sign over it that shows what the finger must do. Same size on the screen in every view
    function mark(sim, t) {
      tramp(sim, t);
      const g = ctx, J = sim.jam, F = sim.freed, z = 1 / view.camZ;
      if (F) { const k = F.t / 1.1, q = F.r + 30 * z + 130 * k * z; g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = '#a5ec7c'; g.lineWidth = 7 * z * (1 - k) + 1; g.beginPath(); g.arc(F.x, F.y, q, 0, TAU); g.stroke(); const y = F.y - F.r - (50 + 60 * k) * z; g.fillStyle = '#17301a'; g.beginPath(); g.arc(F.x, y, 29 * z, 0, TAU); g.fill(); g.strokeStyle = '#a5ec7c'; g.lineWidth = 7 * z; g.lineCap = 'round'; g.beginPath(); g.moveTo(F.x - 12 * z, y); g.lineTo(F.x - 3 * z, y + 10 * z); g.lineTo(F.x + 14 * z, y - 11 * z); g.stroke(); g.lineCap = 'butt'; g.globalAlpha = 1; }
      if (!J || !J.set) return; const p = 0.5 + 0.5 * Math.sin(t * 6), b = J.kind === 'crust' ? null : J.b;
      if (b) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); pathOf(g, b.rock.poly.map(q => [q.x, q.y])); g.lineJoin = 'round'; g.strokeStyle = `rgba(255,150,30,${0.22 + 0.2 * p})`; g.lineWidth = 15 * z; g.stroke(); g.strokeStyle = `rgba(255,190,60,${0.75 + 0.25 * p})`; g.lineWidth = 4.5 * z; g.stroke(); g.restore(); }
      sign(J.mx ?? J.x, (J.my ?? J.y) - (b && !J.drag ? 85 : J.r), clamp(J.hp / J.hp0, 0, 1) * (1 - (J.pryK || 0)), J.drag, J.hit, t);
    }
    function sign(X, Y, frac, drag, hit0, t) {
      const g = ctx, z = 1 / view.camZ, p = 0.5 + 0.5 * Math.sin(t * 6), w = seen.x1 - seen.x0, h = seen.y1 - seen.y0, R = 33 * z, x = clamp(X, seen.x0 + w * 0.1, seen.x1 - w * 0.1), y = clamp(Y - 56 * z - p * 9 * z, seen.y0 + h * 0.2, seen.y1 - h * 0.44), hit = hit0 * 5 * z;
      g.fillStyle = 'rgba(12,13,17,.92)'; g.beginPath(); g.moveTo(x - 13 * z, y + 26 * z); g.lineTo(x + 13 * z, y + 26 * z); g.lineTo(x, y + 48 * z); g.fill(); g.beginPath(); g.arc(x, y, R + hit, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 6 * z; g.beginPath(); g.arc(x, y, R - 5 * z, 0, TAU); g.stroke(); g.strokeStyle = '#ffb52e'; g.beginPath(); g.arc(x, y, R - 5 * z, -Math.PI / 2, -Math.PI / 2 + TAU * frac); g.stroke();
      g.save(); g.translate(x, y); g.scale(z, z); if (drag) { g.fillStyle = '#fff'; g.translate(0, -5 * p); g.beginPath(); g.moveTo(0, -19); g.lineTo(14, -3); g.lineTo(5.5, -3); g.lineTo(5.5, 15); g.lineTo(-5.5, 15); g.lineTo(-5.5, -3); g.lineTo(-14, -3); g.fill(); }
      else { g.rotate(-0.75 + 0.75 * Math.max(0, Math.sin(t * 6))); g.fillStyle = '#c89a5c'; g.fillRect(-3, -5, 6, 24); g.fillStyle = '#fff'; g.fillRect(-14, -17, 28, 13); g.fillStyle = '#b9bdc2'; g.fillRect(-14, -9, 28, 5); } g.restore();
    }
    // a heavy blow moves the whole picture a little, and it settles at once
    const jolt = (sim) => { const k = sim.kick * sim.kick, a = sim.rt * 95; return [Math.sin(a) * k * 5, Math.cos(a * 1.3) * k * 4]; };
    // a stone. One that flies or tumbles fast is one copy of its picture (its facets cannot be seen); the game's own drawing does the rest
const rock = (b, L, w) => drawRock(b, L, w);
    // a disc or pulley seen from the end, turned with the shaft
    function pulley(id, x, y, r, a, col) { spin(x, y, a, () => spr(id, -r - 2, -r - 2, r + 2, r + 2, (g) => { const c = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r); c.addColorStop(0, rgb(mixc(col, [0, 0, 0], 0.25))); c.addColorStop(0.8, rgb(mixc(col, [255, 246, 226], 0.18))); c.addColorStop(1, rgb(mixc(col, [0, 0, 0], 0.5))); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(8,10,16,.75)'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5); g.beginPath(); g.arc(r * 0.56, 0, r * 0.17, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#aab0b5'; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill(); g.fillStyle = '#ffc52e'; g.fillRect(r * 0.76, -5, r * 0.18, 10); }, 0)); }
    return { spr, tiles, spin, flat, cut, wear, cast, sect, side, walls, plates, pocket, back2, under, floor, conc, yard, bar, shadeV, shadeH, stones, fx, streaks, product, productNear, feedNear, feedBelt, cabinet, lamp, plate, steelGlow, pulley, band2, rock, free, mark, heap, packed, pebble, colOf, jolt, lens };
  })();

  // ============================================================ the hammer mill
  const MillArt = (() => {
    const C = HM.C, W = ([x, y]) => [C.x + x, C.y + y], HR = HM.HOUSE.map(W), LF = HM.LEFT.map(W), Y0 = 340, YB = 850, MO = { x: 868, y: 896, r: 92 }, PC = HAMMERMILL.paint[0], OUTR = [...HR, [474, 330], [486, 420], [500, 790], [474, 822], [474, 852]], OUTL = [[-474, 852], [-474, 822], [-500, 790], [-486, 420], [-470, 336], ...LF];
    const spr = MK.spr;
    // ---------- what stands still behind: yard, legs, belts, motor, the far wall of the mill ----------
    function near(g, sim) {
      const low = sim.below; MK.yard(g, -900, 1180, -760, 1040); MK.feedNear(g, HM.FEED_Y, HM.FEED_X + 26, 1700, [800, 1130], 1112);
      if (low) lower(g); else { MK.productNear(g, sim); MK.conc(g, -790, -352, 866, 1130); MK.conc(g, 352, 780, 866, 1130); g.fillStyle = '#17191d'; g.fillRect(-352, 852, 704, 260); MK.shadeV(g, -352, 866, 352, 1112, [[0, 0.5], [1, 0]]); MK.productNear(g, sim); }
      MK.conc(g, 764, 1010, 1006, 1130); motor(g); MK.cabinet(g, 1030, 884); swapCtx(g, () => spr('millBack', -560, -240, 580, 880, back, { light: 0.3, rimA: 0.3 }, 1, true));
    }
    // the storey below: a hole in the floor, a chute, and the hopper of the next machine
    function lower(g) {
      const y = 1108, c = typeof Rolls !== 'undefined' && Rolls.T ? Rolls.T.paint[0] : [150, 122, 60], ST = [150, 155, 162]; MK.conc(g, -980, 1240, 1150, 2130); MK.shadeV(g, -980, 1150, 1240, 2130, [[0, 0.82], [0.35, 0.5], [1, 0.62]]);
      MK.floor(g, -980, 1240, y, [-880, 1000], 2110, [-330, 330]); for (const s of [-1, 1]) { MK.bar(g, s * 560, 880, s * 560, y, 40, [92, 98, 104]); MK.cast(g, mir([[330, 866], [352, 866], [352, 1190], [318, 1190]], s), [104, 107, 108], 6); }
      // the four-roll crusher: its hopper, frame and the upper pair of rolls, and the lower pair under them
      MK.back2(g, [[-330, 1340], [330, 1340], [330, 2070], [-330, 2070]], 1340, 2070);
      for (const [q, R] of [[1660, 176], [1970, 150]]) for (const s of [-1, 1]) { const x = s * (R + 12); g.fillStyle = 'rgba(4,7,18,.5)'; g.beginPath(); g.arc(x + 10, q + 14, R + 6, 0, TAU); g.fill(); g.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, k = i % 2 ? R : R - 13; g.lineTo(x + Math.cos(a) * k, q + Math.sin(a) * k); } g.closePath(); const r = g.createRadialGradient(x - R * 0.4, q - R * 0.45, 10, x, q, R); r.addColorStop(0, '#c9ccce'); r.addColorStop(0.5, '#7f848a'); r.addColorStop(1, '#33373e'); g.fillStyle = r; g.fill(); g.strokeStyle = 'rgba(8,10,18,.8)'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#2a2e35'; g.beginPath(); g.arc(x, q, R * 0.42, 0, TAU); g.fill(); g.fillStyle = rgb(ST); g.beginPath(); g.arc(x, q, R * 0.24, 0, TAU); g.fill(); for (let i = 0; i < 6; i++) plantBolt(g, x + Math.cos(i / 6 * TAU) * R * 0.34, q + Math.sin(i / 6 * TAU) * R * 0.34, 6); }
      for (const s of [-1, 1]) { MK.cast(g, mir([[330, 1300], [690, 1300], [690, 2090], [330, 2090]], s), c, 13); for (const [u, v] of [[1360, 1540], [1580, 1780], [1820, 2030]]) MK.pocket(g, s > 0 ? 440 : -650, u, s > 0 ? 650 : -440, v, c); const l = s > 0 ? [[330, 1300], [330, 2090]] : [[-330, 2090], [-330, 1300]]; MK.walls(g, l, 22, 18); for (const v of [1330, 1560, 1800, 2060]) plantBolt(g, s * 405, v, 10); hazard(g, s > 0 ? 330 : -690, 1286, 360, 16, 12); }
      MK.cast(g, [[-900, 2088], [1160, 2088], [1160, 2130], [-900, 2130]], [104, 110, 116], 7);
    }
    function motor(g) {
      const { x, y, r } = MO; g.fillStyle = '#33363a'; g.fillRect(x - 104, 994, 208, 18); MK.flat(g, [[x - 80, 996], [x - 60, y + 40], [x + 60, y + 40], [x + 80, 996]], Look.on ? '#24598f' : '#3c5468'); g.fillStyle = Look.on ? '#1d4a7c' : '#2a3f52'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = i % 2 ? r : r * 0.9; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill();
      const c = g.createRadialGradient(x - 30, y - 36, 8, x, y, r); c.addColorStop(0, Look.on ? '#8fbbe6' : '#5f86a4'); c.addColorStop(0.45, Look.on ? '#2a6cb4' : '#56798f'); c.addColorStop(1, Look.on ? '#123458' : '#2b4254'); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 0.87, 0, TAU); g.fill(); for (let i = 0; i < 4; i++) plantBolt(g, x + Math.cos(i * TAU / 4 + 0.8) * r * 0.76, y + Math.sin(i * TAU / 4 + 0.8) * r * 0.76, 6); g.fillStyle = Look.on ? '#3174ba' : '#56798f'; g.fillRect(x - 34, y - r - 24, 68, 30); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(x - 34, y - r - 24, 68, 30);
    }
    function back(g) {
      const IN = [...HR.slice(0, 5), [488, Y0], [500, YB], [-500, YB], [-486, Y0], ...LF]; pathOf(g, IN); g.strokeStyle = '#1c2024'; g.lineWidth = 60; g.lineJoin = 'round'; g.stroke(); MK.back2(g, IN, -240, 880);
      g.save(); pathOf(g, IN); g.clip(); if (Look.on) { const s = g.createRadialGradient(C.x, C.y, 300, C.x, C.y, 480); s.addColorStop(0, 'rgba(226,220,204,0)'); s.addColorStop(0.6, 'rgba(226,220,204,.2)'); s.addColorStop(1, 'rgba(226,220,204,0)'); g.fillStyle = s; g.fillRect(-560, -240, 1140, 1100); }
      const r = g.createRadialGradient(C.x + 16, C.y + 28, 200, C.x + 16, C.y + 28, 345); r.addColorStop(0, 'rgba(4,6,14,.82)'); r.addColorStop(1, 'rgba(4,6,14,0)'); g.fillStyle = r; g.fillRect(-400, -100, 820, 820); MK.under(g, HR.slice(0, 5), 44); MK.under(g, LF, 40); MK.shadeV(g, -560, Y0 + 60, 580, YB, [[0, 0], [1, 0.5]]); g.restore();
      pathOf(g, [[HM.INL, -168], [HM.INR, -168], [HM.INR + 22, -232], [HM.INL - 22, -232]]); g.fillStyle = '#2e3136'; g.fill();
    }
    function hopperBack() { spr('millHopB', -440, -770, 310, -160, (g) => { const HB = [[HM.RL - 20, -730], [HM.RL, -400], [HM.INL, -170], [HM.INR, -170], [HM.RR, -400], [HM.RR + 75, -452]]; if (HB) { MK.back2(g, HB, -770, -160); g.save(); pathOf(g, HB); g.clip(); MK.shadeV(g, -440, -420, 310, -160, [[0, 0], [1, 0.55]]); MK.under(g, [[HM.RL - 20, -730], [HM.RL, -400], [HM.INL, -170]], 40); MK.under(g, [[HM.INR, -170], [HM.RR, -400]], 20); g.restore(); return; } pathOf(g, [[HM.RL - 20, -730], [HM.RL, -400], [HM.INL, -170], [HM.INR, -170], [HM.RR, -400], [HM.RR + 75, -452]]); if (Look.on) { const c = g.createLinearGradient(-400, 0, 215, 0); c.addColorStop(0, '#2d3035'); c.addColorStop(0.5, '#6f7375'); c.addColorStop(1, '#2a2d32'); g.fillStyle = c; } else g.fillStyle = '#5a5e62'; g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(-440, -770, 750, 610); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); for (const x of [-240, -95, 50]) { g.moveTo(-95 + (x + 95) * 1.6, -400); g.lineTo(x, -170); } g.moveTo(-420, -400); g.lineTo(215, -400); g.stroke(); for (const x of [-300, -170, -20, 110]) plantBolt(g, x, -372, 6); MK.shadeV(g, -440, -420, 310, -160, [[0, 0], [1, 0.6]]); g.restore(); }, { light: 0.4, rimA: 0.3 }); }
    // ---------- the rotor: discs, pins and hammers ----------
    function disc(g) {
      const R = 264; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, q = R - 20 * Math.pow(Math.abs(Math.sin(a * 2)), 1.6); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); if (Look.on) { const c = g.createRadialGradient(0, 0, 30, 0, 0, R); c.addColorStop(0, '#6a6f76'); c.addColorStop(0.45, '#4e535a'); c.addColorStop(0.86, '#646a71'); c.addColorStop(1, '#3b3f45'); g.fillStyle = c; } else g.fillStyle = '#565b62'; g.fill(); g.fillStyle = pat('noise'); g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = 3; g.stroke();
      for (const [r, w, c] of [[206, 3, 'rgba(8,10,16,.5)'], [204, 2, 'rgba(255,248,230,.16)'], [112, 4, 'rgba(8,10,16,.55)'], [109, 2, 'rgba(255,248,230,.18)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + TAU / 8); const h = g.createRadialGradient(152, -4, 4, 156, 0, 42); h.addColorStop(0, '#0b0c0f'); h.addColorStop(1, '#22252a'); g.fillStyle = h; g.beginPath(); g.ellipse(156, 0, 30, 46, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,.2)'; g.lineWidth = 2; g.stroke(); g.restore(); plantBolt(g, Math.cos(i * TAU / 4 + 0.36) * 226, Math.sin(i * TAU / 4 + 0.36) * 226, 6); }
      const h = g.createRadialGradient(-20, -24, 6, 0, 0, 84); h.addColorStop(0, '#9a9fa5'); h.addColorStop(1, '#3e4248'); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 82, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2.5; g.stroke(); for (let i = 0; i < 6; i++) plantBolt(g, Math.cos(i / 6 * TAU) * 66, Math.sin(i / 6 * TAU) * 66, 6);
      const s = g.createRadialGradient(-14, -16, 2, 0, 0, 48); s.addColorStop(0, '#f2f2ee'); s.addColorStop(0.5, '#a9adb1'); s.addColorStop(1, '#5b6067'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke(); g.fillStyle = '#1b1d21'; g.fillRect(-9, -50, 18, 20); g.fillStyle = '#ffc52e'; g.fillRect(124, -8, 30, 16);
    }
    // one hammer, its pin at 0,0, pointing to the right; the turning goes towards +y, so that is the striking side
    function hammer(g, w, broken) {
      const L = 168 - w * HM.WEARPX, f = 6 + w * 34, P = broken ? [[-30, -26], [34, -25], [46, -8], [40, 4], [54, 14], [36, 25], [-30, 26]] : [[-34, -24], [-20, -31], [44, -29], [66, -40], [L - 4, -42], [L, -34], [L, 40 - f], [L - f * 0.8, 42], [66, 42], [44, 29], [-20, 31], [-34, 24]];
      pathOf(g, P); if (Look.on) { const c = g.createLinearGradient(0, -42, 0, 42); c.addColorStop(0, '#5a5e63'); c.addColorStop(0.5, '#83878b'); c.addColorStop(0.86, '#b9b8b2'); c.addColorStop(1, '#e6e3da'); g.fillStyle = c; } else g.fillStyle = '#94928c'; g.fill(); g.fillStyle = pat('noise'); g.fill();
      if (!broken) { g.save(); g.clip(); const e = g.createLinearGradient(L - 40, 0, L, 0); e.addColorStop(0, 'rgba(255,250,236,0)'); e.addColorStop(1, 'rgba(255,250,236,.55)'); g.fillStyle = e; g.fillRect(L - 40, -44, 40, 88); g.strokeStyle = 'rgba(20,20,24,.4)'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 9; i++) { const x = 70 + i * (L - 74) / 9; g.moveTo(x, 42); g.lineTo(x + 7, 28 - (i * 7) % 13); } g.stroke(); g.restore(); } else { g.strokeStyle = '#d8d4c8'; g.lineWidth = 4; g.beginPath(); g.moveTo(34, -25); g.lineTo(46, -8); g.lineTo(40, 4); g.lineTo(54, 14); g.lineTo(36, 25); g.stroke(); }
      pathOf(g, P); g.strokeStyle = '#15171a'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#23262a'; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill(); g.fillStyle = Look.on ? '#c9ccce' : '#a9adb0'; g.beginPath(); g.arc(-1, -1.5, 14, 0, TAU); g.fill(); g.fillStyle = 'rgba(20,22,28,.5)'; g.beginPath(); g.arc(2, 3, 11, 0, TAU); g.fill(); g.fillStyle = '#b9bdc0'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
    }
    function blur(g) {   // the tail each hammer draws behind it at speed
      const n = 34, da = 1.32 / n; for (let i = 0; i < 4; i++) for (let k = 0; k < n; k++) { const a = i * TAU / 4 - 0.05 - k * da, v = Math.pow(1 - k / n, 1.7); g.fillStyle = `rgba(214,212,204,${0.4 * v})`; g.beginPath(); g.arc(0, 0, 398, a - da, a); g.arc(0, 0, 270 + 34 * v, a, a - da, true); g.fill(); g.fillStyle = `rgba(150,152,150,${0.28 * v})`; g.beginPath(); g.arc(0, 0, 270 + 34 * v, a - da, a); g.arc(0, 0, 236, a, a - da, true); g.fill(); }
      g.strokeStyle = 'rgba(255,252,240,.3)'; g.lineWidth = 2; for (const r of [396, 372, 338]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    }
    function sheen(g) { const l = g.createLinearGradient(-190, -200, 190, 200); l.addColorStop(0, 'rgba(255,240,206,.3)'); l.addColorStop(0.45, 'rgba(255,240,206,0)'); l.addColorStop(0.55, 'rgba(8,12,26,0)'); l.addColorStop(1, 'rgba(8,12,26,.5)'); g.fillStyle = l; g.beginPath(); g.arc(0, 0, 262, 0, TAU); g.fill(); }
    function rotor(sim) {
      const u = clamp(((sim.visW || 0) - 5) / 6, 0, 1), dv = clamp(sim.vis - sim.vis0, 0, 0.3) * 1.4, wob = sim.vib > 0.03 ? Math.sin(sim.time * 61) * sim.vib * 7 : 0, X = C.x + wob, Y = C.y + wob * 0.6;
      MK.spin(X, Y, sim.vis, () => spr('millDisc', -270, -270, 270, 270, disc, 0)); if (Look.on) { ctx.save(); ctx.translate(X, Y); spr('millSheen', -264, -264, 264, 264, sheen, 0, 0.5); ctx.restore(); }
      if (u > 0) { ctx.globalAlpha = 0.6 * u; MK.spin(X, Y, sim.vis, () => spr('millBlur', -404, -404, 404, 404, blur, 0, 0.7)); ctx.globalAlpha = 1; }
      const G = u > 0.25 ? 1 : 0; for (let q = G; q >= 0; q--) for (let i = 0; i < 4; i++) {
        if (sim.svc && sim.svc.kind === 'hammers' && sim.m.w === 0 && i === sim.svc.n && sim.svc.n < 4) continue;
        const a = sim.vis + i * HM.STEP - q * (0.075 + dv * 0.3), h = sim.ham[i], w = Math.round(sim.wear[i] * 8) / 8, br = sim.broken[i]; if (q && br) continue; ctx.save(); ctx.translate(X + Math.cos(a) * HM.RP, Y + Math.sin(a) * HM.RP); ctx.rotate(a + h.a); ctx.globalAlpha = q ? 0.26 - q * 0.055 : 1 - u * 0.12; spr('millHam' + (br ? 'B' : w), -38, -46, 172, 46, (g) => hammer(g, w, br), { light: 0, rimA: 0.2 }); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // ---------- the grate: a cage with bars, hung on a hinge at the right, a latch at the left ----------
    const HG = { x: 462, y: 356 }, CR = [[-520, 320, -230, 780], [-230, 640, 230, 820], [230, 320, 520, 780]], FR = [[-740, -310, -270, 290], [-740, 290, -420, 870], [80, -300, 740, -20], [420, -20, 740, 420], [440, 420, 740, 870]];
    function cage(g) {
      const r0 = HM.GR + 34, r1 = HM.GR + 74, P = []; for (let i = 0; i <= 30; i++) { const a = lerp(HM.GA - 0.03, HM.GB + 0.04, i / 30); P.push([C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1]); } for (let i = 30; i >= 0; i--) { const a = lerp(HM.GA - 0.03, HM.GB + 0.04, i / 30); P.push([C.x + Math.cos(a) * r0, C.y + Math.sin(a) * r0]); }
      pathOf(g, P); g.fillStyle = Look.on ? '#2d3036' : '#3a3e44'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,246,226,.18)'; g.lineWidth = 2; g.beginPath(); g.arc(C.x, C.y, r0 + 3, HM.GA, HM.GB); g.stroke();
      for (let i = 0; i < 9; i++) { const a = lerp(HM.GA + 0.1, HM.GB - 0.1, i / 8); plantBolt(g, C.x + Math.cos(a) * (r0 + 21), C.y + Math.sin(a) * (r0 + 21), 6); } painted(g, [[430, 336], [488, 336], [496, 380], [440, 392]], [92, 98, 104], 1, 0.2); plantBolt(g, HG.x, HG.y, 10); painted(g, [[-486, 336], [-430, 336], [-436, 384], [-494, 372]], [92, 98, 104], 1, 0.2);
    }
    function barArt(g) { const P = [[0, -14], [8, -13], [HM.GT, -8], [HM.GT, 8], [8, 13], [0, 14]]; pathOf(g, P); if (Look.on) { const c = g.createLinearGradient(0, 0, HM.GT, 0); c.addColorStop(0, '#e9e6dc'); c.addColorStop(0.18, '#a3a29c'); c.addColorStop(1, '#4b4e52'); g.fillStyle = c; } else g.fillStyle = '#8d8b85'; g.fill(); g.strokeStyle = '#141518'; g.lineWidth = 2; g.stroke(); }
    // clay in a slot: six different lumps, each also turned over, so that no two beside each other are alike
    const mudArt = (k) => (g) => {
      const N = makeNoise(40 + k), P = []; for (let i = 0; i < 13; i++) { const t = i / 13 * TAU, e = 0.8 + N.r() * 0.3; P.push([19 + Math.cos(t) * 25 * e, Math.sin(t) * 18 * e]); } pathOf(g, P); g.fillStyle = ['#4e3f2c', '#54432e', '#493a29'][k % 3]; g.fill(); g.save(); g.clip();
      for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? 'rgba(122,99,68,.5)' : 'rgba(50,39,27,.5)'; g.beginPath(); g.ellipse(N.r() * 40, (N.r() - 0.5) * 30, 4 + N.r() * 8, 3 + N.r() * 5, N.r() * 3, 0, TAU); g.fill(); }
      for (let i = 0; i < 4 + k % 3; i++) { const v = 105 + N.r() * 60 | 0, x = 2 + N.r() * 34, y = (N.r() - 0.5) * 26, r = 1.3 + N.r() * 2.6; g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; pathOf(g, [0, 1, 2, 3, 4].map(q => [x + Math.cos(q * 1.26 + v) * r, y + Math.sin(q * 1.26 + v) * r * 0.8])); g.fill(); } g.restore();
    };
    function grate(sim) {
      const open = sim.gateA * 0.42, rap = sim.rap > 0 ? Math.sin(sim.time * 190) * 3 : 0, n = sim.nSlot, pt = sim.pitch, w = HM.BAR / 28; ctx.save(); ctx.translate(HG.x, HG.y + rap); ctx.rotate(-open); ctx.translate(-HG.x, -HG.y);
      MK.tiles('millCage', [-520, 320, 520, 820], CR, cage, { light: 0.5, rimA: 0.4 });
      for (let i = 0; i <= n; i++) { const a = HM.GA + i * pt, ca = Math.cos(a), sa = Math.sin(a); ctx.save(); ctx.transform(ca, sa, -sa * w, ca * w, C.x + ca * HM.GR, C.y + sa * HM.GR); spr('millBar', -2, -16, HM.GT + 2, 16, barArt, { light: 0, rimA: 0.3 }); ctx.restore(); }
      for (let i = 0; i < n; i++) { const c = sim.clog[i]; if (c < 0.12) continue; const a = HM.GA + (i + 0.5) * pt, ca = Math.cos(a), sa = Math.sin(a), q = sim.gapPx / 32 * Math.min(1, 0.35 + c * 0.75); ctx.save(); ctx.transform(ca, sa, -sa * q, ca * q, C.x + ca * HM.GR, C.y + sa * HM.GR); ctx.globalAlpha = Math.min(1, c * 1.6); const k = (i * 7 + (i / 5 | 0)) % 6; if (i % 3 === 1) ctx.scale(1, -1); spr('millMud' + k, -12, -24, 50, 24, mudArt(k), 0); ctx.restore(); }
      ctx.restore();
    }
    // ---------- the cut housing in front of the stones ----------
    function front(g) {
      const p = PC, F = [104, 110, 116];
      // one casting to each side, like the frame of the jaw: ribs with deep pockets, the edge towards the chamber sawn open
      MK.cast(g, [...OUTR.slice(0, -1), [474, 852], [720, 852], [720, -140], [610, -262], [95, -262], [95, -170]], p, 13);
      MK.cast(g, [[-474, 852], [-474, 822], [-500, 790], [-486, 420], [-470, 336], ...LF, [-286, -262], [-400, -262], [-560, -170], [-720, 20], [-720, 852]], p, 13);
      for (const [x0, y0, x1, y1] of [[572, -110, 696, 60], [566, 84, 696, 262], [586, 306, 696, 420], [566, 448, 696, 606], [566, 630, 696, 792], [-696, 40, -506, 200], [-696, 224, -552, 420], [-696, 448, -552, 606], [-696, 630, -552, 792]]) MK.pocket(g, x0, y0, x1, y1, p);
      MK.pocket(g, 190, -240, 380, -198, p, 9); MK.pocket(g, 400, -236, 560, -180, p, 9);
      if (Look.on) { g.fillStyle = 'rgba(206,184,146,.35)'; for (const y of [74, 434, 618]) { g.fillRect(560, y, 140, 3.5); g.fillRect(-700, y, 150, 3.5); } LookM_chips(g); }
      MK.walls(g, HR.slice(0, 4), 26, 20); MK.walls(g, HR.slice(3), 32, 20); MK.walls(g, LF.slice(0, 4), 26, 20); MK.walls(g, LF.slice(3), 26, 16);
      for (const s of [-1, 1]) { const l = s > 0 ? [[486, 424], [500, 790], [474, 822], [474, 852]] : [[-474, 852], [-474, 822], [-500, 790], [-486, 392]]; MK.sect(g, l.concat(MK.side(l, 20).reverse()));
        MK.cast(g, mir([[474, 316], [736, 316], [736, 348], [474, 348]], s).map(q => q), p, 7); for (const x of [600, 648, 700]) plantBolt(g, s * x, 332, 9); MK.cast(g, mir([[474, 818], [736, 818], [736, 852], [474, 852]], s), p, 7); for (const x of [540, 600, 660, 710]) plantBolt(g, s * x, 835, 9); }
      for (const [x, y] of [[545, -20], [545, 170], [545, 520], [545, 720], [-530, 120], [-534, 330], [-534, 520], [-534, 720], [-352, -120], [-352, -220], [160, -190], [420, -205]]) plantBolt(g, x, y, 9.5);
      // the trap for steel behind the breaker plate: an open box in the wall
      g.clearRect(486, 292, 70, 124); MK.cast(g, [[474, 280], [568, 280], [568, 294], [488, 294], [488, 414], [568, 414], [568, 428], [474, 428]], F, 5); MK.cast(g, [[554, 280], [568, 280], [568, 428], [554, 428]], F, 5); for (const [x, y] of [[481, 287], [561, 287], [481, 421], [561, 421]]) plantBolt(g, x, y, 5);
      for (const [x, y] of [[250, -276], [-330, -276]]) { g.strokeStyle = '#3d4146'; g.lineWidth = 10; g.beginPath(); g.arc(x, y - 6, 16, Math.PI * 0.9, Math.PI * 2.1); g.stroke(); }
      MK.plate(g, 566, 468, ['HAMMER MILL 1200', '250 kW · 700 rpm', 'Grate 20–80 mm', '14.5 t'], 0.74);
    }
    // paint knocked off along the edges the stones and the spanners reach
    function LookM_chips(g) { const N = makeNoise(9); for (let i = 0; i < 46; i++) { const k = N.r(), R0 = i % 2, x = k < 0.4 ? (R0 ? 560 : -700) + N.r() * 140 : (R0 ? 552 : -546) + N.r() * 10, y = k < 0.4 ? [70, 434, 618, 312][N.r() * 4 | 0] + N.r() * 6 : -20 + N.r() * 820, q = 2 + N.r() * 5; g.fillStyle = '#8f949a'; g.beginPath(); g.ellipse(x, y, q * 1.6, q * 0.7, N.r() * 0.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(70,36,20,.7)'; g.lineWidth = 1; g.stroke(); } }
    function hopperFront(g) {
      const p = [112, 118, 126]; for (const l of [[[HM.RR + 75, -452], [HM.RR, -400], [HM.INR, -170]], [[HM.INL, -170], [HM.RL, -400], [HM.RL - 20, -732]]]) { const o = MK.side(l, 30); MK.cast(g, l.concat(o.slice().reverse()), p, 7); const m = MK.side(l, 15); for (let i = 1; i < m.length; i++) for (const k of [0.25, 0.75]) plantBolt(g, lerp(m[i - 1][0], m[i][0], k), lerp(m[i - 1][1], m[i][1], k), 7); }
      MK.cast(g, [[-420, -262], [-256, -262], [-256, -234], [-420, -234]], PC, 6); hazard(g, 262, -470, 62, 18, 12); hazard(g, -456, -750, 50, 18, 12);
    }
    function chute(g) { MK.cast(g, [[-760, 850], [760, 850], [760, 884], [-760, 884]], [96, 102, 108], 7); for (let x = -720; x <= 720; x += 120) plantBolt(g, x, 867, 8); for (const s of [-1, 1]) MK.cast(g, mir([[474, 884], [510, 884], [330, 966], [330, 992], [298, 992], [298, 956]], s), [112, 117, 122], 6); }
    // chains over the inlet: pushed by the stones going in, blown up by what the rotor throws back
    const fl = Array.from({ length: 9 }, () => ({ a: 0, v: 0 }));
    function flaps(sim, dt) {
      const n = fl.length, d = Math.min(dt, 0.03) * (sim.slowT > 0 ? 0.125 : 1); ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < n; i++) { const f = fl[i], x = lerp(HM.INL + 12, HM.INR - 12, i / (n - 1)); let q = Math.sin(sim.time * 7 + i) * 0.8 * (sim.m.w / 100) + (sim.chain || 0) * 9 * Math.sin(i * 2 + sim.time * 20); for (const b of sim.rocks) { const dx = x - b.x; if (Math.abs(dx) < b.rock.rad && Math.abs(b.y + 100) < 70 + b.rock.rad) q += Math.sign(dx || 1) * (b.rock.rad - Math.abs(dx)) * 1.1; } f.v += (-f.a * 60 - f.v * 5 + q) * d; f.a = clamp(f.a + f.v * d, -1, 1); const l = 104; ctx.moveTo(x, -168); ctx.quadraticCurveTo(x + Math.sin(f.a * 0.4) * l * 0.5, -168 + l * 0.5, x + Math.sin(f.a) * l, -168 + Math.cos(f.a) * l); }
      ctx.setLineDash([8, 9]); ctx.strokeStyle = '#101114'; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#b4b6b3'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#55595e'; ctx.lineWidth = 4; ctx.lineDashOffset = 8.5; ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.lineCap = 'butt';
    }
    function drive(sim) {   // two V-belts from the shaft (behind the wall) down to the motor
      const r0 = 168, r1 = 62, dx = MO.x - C.x, dy = MO.y - C.y, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), g = ctx; void l; g.lineCap = 'butt';
      for (const s of [-1, 1]) { const q = a + s * (Math.PI / 2 - (r0 - r1) / l * s * s), x0 = C.x + Math.cos(q) * r0, y0 = C.y + Math.sin(q) * r0, x1 = MO.x + Math.cos(q) * r1, y1 = MO.y + Math.sin(q) * r1, k = clamp((700 - x0) / (x1 - x0), 0, 1), X = lerp(x0, x1, k), Y = lerp(y0, y1, k); g.strokeStyle = '#121315'; g.lineWidth = 17; g.beginPath(); g.moveTo(X, Y); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(150,152,156,.55)'; g.lineWidth = 7; g.setLineDash([12, 34]); g.lineDashOffset = -s * sim.vis * r0; g.beginPath(); g.moveTo(X, Y); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); }
      MK.pulley('millPul', MO.x, MO.y, r1 + 8, sim.vis * r0 / r1, [112, 118, 124]);
    }
    function trap(sim, L, w) {
      ctx.fillStyle = '#17191d'; ctx.fillRect(480, 286, 82, 136); for (const t of sim.trap) { drawRock(t, L, w); } const g = ctx, a = -sim.trapOpen * 1.1; MK.spin(470, 296, a, () => { g.fillStyle = '#8e8c86'; g.fillRect(-7, 0, 14, 118); g.fillStyle = '#d8d5cb'; g.fillRect(-7, 0, 4, 118); g.fillStyle = '#17181b'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); });
    }
    function dyn(sim, P) {
      const L = P.L, w = P.weather, k = sim.slowT > 0 ? 0.125 : 1; if (!sim.below) MK.product(sim, L); drive(sim); hopperBack(); grate(sim); rotor(sim);
      const inM = (p) => p.st !== 4; for (const b of sim.fly) MK.rock(b, L, w); for (const b of sim.rocks) if (!b.rock.steel) MK.rock(b, L, w);
      MK.streaks(sim.parts, 0.011 * k, 'rgba(232,224,204,.34)', 5e5); MK.stones(sim.parts, inM); trap(sim, L, w); for (const b of sim.rocks) if (b.rock.steel) MK.steelGlow(b, P.t, L, w);
      drawFxBack(L); drawFxFront(L, P.dt * k); flaps(sim, P.dt);
      MK.tiles('millFront', [-740, -310, 740, 870], FR, front, { light: 0.8, rimA: 0.5 }); spr('millHopF', -470, -760, 340, -160, hopperFront, { light: 0.8, rimA: 0.5 }); spr('millChute', -770, 840, 770, 1000, chute, { light: 0.6, rimA: 0.5 });
      MK.feedBelt(HM.FEED_Y, HM.FEED_X + 24, 1500, sim.feedRun); MK.stones(sim.parts, (p) => p.st === 4); for (const b of sim.rocks) if (b.y < HM.FEED_Y + 30 && b.x > HM.FEED_X - 20) drawRock(b, L, w);
      MK.mark(sim, P.t); MK.lamp(sim, 1089, 884);
    }
    return { near, dyn };
  })();
  MillBase.prototype.freeArt = () => MK.free();
  HammerMill.prototype.near = function (g) { MillArt.near(g, this); };
  HammerMill.prototype.paint = function (P) { sweepSprites({ rocks: this.rocks.concat(this.fly, this.trap) }, P.dt); MK.fx(this); const [jx, jy] = MK.jolt(this); P.at(jx + (this.vib > 0.2 ? Math.sin(this.time * 47) * this.vib * 2.5 : 0), jy, 1, () => MK.lens(() => MillArt.dyn(this, P))); };
