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

  // ============================================================ the hammer mill (mill.js, Hammers): its picture for bench_draw.js. The rotor and the hammers were drawn for a bigger
  // scale (radius 400): K brings them down to the machine's own
  Hammers.art = (X) => {
    const { rgb, mixc, lin, poly, nut, slab, pocketBox, cut, plates, part } = X, H = Hammers, { C, T, GR, GT, GA, GB, BAR, R0 } = H, K = 0.75, BX = { x: -300, y: -330, w: 1400, h: 1600 };
    // the inside, clockwise from the lip of the feeder, and the edges the stones wear
    const RI = [[648, 112], [404, 292], [418, 304], [592, 316], [694, 393], [650, 640]], RL = [[690, 690], [690, 960], [566, 1075]], LE = [[96, 1075], [-30, 960], [-30, 690], [8, 660], [2, 595], [28, 493], [116, 393], [116, 292], [24, 150], [16, -120]], IN = [...RI, ...RL, [566, 1092], [96, 1092], ...LE, [648, -120]];
    function disc(g) {
      const R = 264; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, q = R - 20 * Math.pow(Math.abs(Math.sin(a * 2)), 1.6); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); if (Look.on) { const c = g.createRadialGradient(0, 0, 30, 0, 0, R); c.addColorStop(0, '#6a6f76'); c.addColorStop(0.45, '#4e535a'); c.addColorStop(0.86, '#646a71'); c.addColorStop(1, '#3b3f45'); g.fillStyle = c; } else g.fillStyle = '#565b62'; g.fill(); g.fillStyle = pat('noise'); g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = 3; g.stroke();
      for (const [r, w, c] of [[206, 3, 'rgba(8,10,16,.5)'], [204, 2, 'rgba(255,248,230,.16)'], [112, 4, 'rgba(8,10,16,.55)'], [109, 2, 'rgba(255,248,230,.18)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + TAU / 8); const h = g.createRadialGradient(152, -4, 4, 156, 0, 42); h.addColorStop(0, '#0b0c0f'); h.addColorStop(1, '#22252a'); g.fillStyle = h; g.beginPath(); g.ellipse(156, 0, 30, 46, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,.2)'; g.lineWidth = 2; g.stroke(); g.restore(); plantBolt(g, Math.cos(i * TAU / 4 + 0.36) * 226, Math.sin(i * TAU / 4 + 0.36) * 226, 6); }
      const h = g.createRadialGradient(-20, -24, 6, 0, 0, 84); h.addColorStop(0, '#9a9fa5'); h.addColorStop(1, '#3e4248'); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 82, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2.5; g.stroke(); for (let i = 0; i < 6; i++) plantBolt(g, Math.cos(i / 6 * TAU) * 66, Math.sin(i / 6 * TAU) * 66, 6);
    }
    // one hammer, its pin at 0,0, pointing to the right; the turning goes towards +y, so that is the striking side
    function hammer(g, w, broken) {
      const L = 168 - w * 40, f = 6 + w * 34, P = broken ? [[-30, -26], [34, -25], [46, -8], [40, 4], [54, 14], [36, 25], [-30, 26]] : [[-34, -24], [-20, -31], [44, -29], [66, -40], [L - 4, -42], [L, -34], [L, 40 - f], [L - f * 0.8, 42], [66, 42], [44, 29], [-20, 31], [-34, 24]];
      pathOf(g, P); if (Look.on) { const c = g.createLinearGradient(0, -42, 0, 42); c.addColorStop(0, '#5a5e63'); c.addColorStop(0.5, '#83878b'); c.addColorStop(0.86, '#b9b8b2'); c.addColorStop(1, '#e6e3da'); g.fillStyle = c; } else g.fillStyle = '#94928c'; g.fill(); g.fillStyle = pat('noise'); g.fill();
      if (!broken) { g.save(); g.clip(); const e = g.createLinearGradient(L - 40, 0, L, 0); e.addColorStop(0, 'rgba(255,250,236,0)'); e.addColorStop(1, 'rgba(255,250,236,.55)'); g.fillStyle = e; g.fillRect(L - 40, -44, 40, 88); g.strokeStyle = 'rgba(20,20,24,.4)'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 9; i++) { const x = 70 + i * (L - 74) / 9; g.moveTo(x, 42); g.lineTo(x + 7, 28 - (i * 7) % 13); } g.stroke(); g.restore(); } else { g.strokeStyle = '#d8d4c8'; g.lineWidth = 4; g.beginPath(); g.moveTo(34, -25); g.lineTo(46, -8); g.lineTo(40, 4); g.lineTo(54, 14); g.lineTo(36, 25); g.stroke(); }
      pathOf(g, P); g.strokeStyle = '#15171a'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#23262a'; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill(); g.fillStyle = Look.on ? '#c9ccce' : '#a9adb0'; g.beginPath(); g.arc(-1, -1.5, 14, 0, TAU); g.fill(); g.fillStyle = 'rgba(20,22,28,.5)'; g.beginPath(); g.arc(2, 3, 11, 0, TAU); g.fill(); g.fillStyle = '#b9bdc0'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
    }
    function blur(g) {   // the tail each hammer draws behind it at speed
      const n = 34, da = 1.32 / n; for (let i = 0; i < 4; i++) for (let k = 0; k < n; k++) { const a = i * TAU / 4 - 0.05 - k * da, v = Math.pow(1 - k / n, 1.7); g.fillStyle = `rgba(214,212,204,${0.4 * v})`; g.beginPath(); g.arc(0, 0, 398, a - da, a); g.arc(0, 0, 270 + 34 * v, a, a - da, true); g.fill(); g.fillStyle = `rgba(150,152,150,${0.28 * v})`; g.beginPath(); g.arc(0, 0, 270 + 34 * v, a - da, a); g.arc(0, 0, 236, a, a - da, true); g.fill(); }
      g.strokeStyle = 'rgba(255,252,240,.3)'; g.lineWidth = 2; for (const r of [396, 372, 338]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    }
    function back(g) {
      if (X.on) X.Look.concrete(g, -230, 60, 1086, 1130); else { g.fillStyle = '#77736b'; g.fillRect(-230, 1086, 290, 44); }
      X.motor(g, -296, 700, 112, 112);
      X.wall(g, IN, -120, 1092, { sun: [120, 520], more: (q) => { const s = q.createRadialGradient(C.x, C.y, 230, C.x, C.y, 380); s.addColorStop(0, 'rgba(226,218,200,0)'); s.addColorStop(0.55, 'rgba(226,218,200,.2)'); s.addColorStop(1, 'rgba(226,218,200,0)'); q.fillStyle = s; q.fillRect(-100, 240, 860, 800); X.shadow(q, C.x + 14, C.y + 24, R0 * 0.8, R0 * 1.4, 0.8); } });
      X.pit(g);
    }
    function front(g) {
      const P = X.paint(T), ru = T.rust;
      slab(g, [[648, 134], [1100, 134], [1100, 1090], [566, 1090], [566, 1075], [690, 960], [690, 690], [650, 640], [694, 393], [592, 316], [418, 304], [404, 292]], P, { w: 12 });
      for (const [y0, y1] of [[190, 330], [364, 500], [534, 670], [704, 840], [874, 1010]]) for (const [a, b] of [[790, 926], [956, 1086]]) pocketBox(g, a, y0, b, y1, P);
      const left = [[16, -120], [24, 150], [116, 292], [116, 393], [28, 493], [2, 595], [8, 660], [-30, 690], [-30, 960], [96, 1075], [84, 1090], [-60, 1090], [-172, 980], [-172, 420], [-60, 250], [-40, -120]]; slab(g, left, P, { w: 11 });
      for (const [y0, y1] of [[470, 600], [630, 770], [800, 940]]) pocketBox(g, -158, y0, -112, y1, P, 9);
      cut(g, RI.slice(1).concat(RL), 30); cut(g, RI.slice(0, 2), 30); cut(g, LE, 26);
      const pl = (l, th, n) => { for (let i = 1; i < l.length; i++) plates(g, l[i], l[i - 1], th, n); }; pl(RI.slice(1), 16); pl(RI.slice(0, 2), 15, 3); pl(RL, 14); pl(LE.slice(0, 3), 14); pl(LE.slice(3), 14);
      for (const [x, y] of [[-10, -70], [-6, 60], [20, 210], [60, 320], [-30, 420], [-70, 540], [-70, 700], [-70, 930], [738, 210], [738, 360], [738, 520], [738, 700], [738, 880]]) nut(g, x, y, 8, ru);
      X.foot(g, 612, 1100, 1090, P, ru, [660, 720, 830, 890, 1000, 1060], [664, 150]); X.chips(g, [670, 154], [1090, 154], 11, 5); X.chips(g, [-164, 440], [-164, 960], 8, 17);
      X.plate(g, 838, 204, 0.58, [T.name, `${T.kw} kW · 4 rows`, 'Grate 15–60 mm', `${T.weight} t · built ${T.year}`]); X.button(g, 976, 204, 0.56); X.stripes(g, 648, 134, 1100, 148);
    }
    function rotor(g, sim) {
      const M = sim.m, u = clamp((M.visW - 4) / 5, 0, 1), wob = M.vib > 0.03 ? Math.sin(sim.time * 61) * M.vib * 5 : 0, at = (a, f) => { g.save(); g.translate(C.x + wob, C.y + wob * 0.6); g.scale(K, K); g.rotate(a); f(); g.restore(); };
      at(M.vis, () => part('disc', '', -270, -270, 540, 540, disc, { finish: false })); X.sheen(C.x + wob, C.y + wob * 0.6, 262 * K);
      if (u > 0) { g.globalAlpha = 0.6 * u; at(M.vis, () => part('blur', '', -404, -404, 808, 808, blur, { finish: false, cap: 1e6 })); g.globalAlpha = 1; }
      for (let q = u > 0.25 ? 1 : 0; q >= 0; q--) for (let i = 0; i < 4; i++) {
        const br = !!M.broken[i], w = Math.round(clamp(M.wear[i], 0, 1) * 8) / 8; if (q && br || sim.fitT > 0 && M.w === 0 && Math.floor((1 - sim.fitT / MachineSim.FIT) * 4) === i) continue;   // (the one the fitters are at is off its pin)
        at(M.vis + i * TAU / 4 - q * 0.12, () => { g.translate(232, 0); g.rotate(M.ham[i].a); g.globalAlpha = q ? 0.24 : 1 - u * 0.1; part('ham' + i, (br ? 'B' : w) + '', -38, -46, 210, 92, (c) => hammer(c, w, br), { finish: false, cap: 4e5 }); g.globalAlpha = 1; });
      }
    }
    // the cage with its bars: as many as there is room for with the gap it is set to
    function cage(g, gap, n) {
      const r0 = GR + GT - 4, r1 = GR + GT + 22, P = []; for (let i = 0; i <= 30; i++) { const a = lerp(GA, GB, i / 30); P.push([C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1]); } for (let i = 30; i >= 0; i--) { const a = lerp(GA, GB, i / 30); P.push([C.x + Math.cos(a) * r0, C.y + Math.sin(a) * r0]); }
      // side plate of the cage: a ring behind the bars, with the holes the bolts go through
      poly(g, P); g.fillStyle = X.on ? '#3a3f47' : '#3a3e44'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,246,226,.25)'; g.lineWidth = 2; g.beginPath(); g.arc(C.x, C.y, r0 + 2, GA, GB); g.stroke();
      for (let i = 0; i < 9; i++) { const a = lerp(GA + 0.12, GB - 0.12, i / 8); nut(g, C.x + Math.cos(a) * (r0 + 14), C.y + Math.sin(a) * (r0 + 14), 5); }
      const st = (GB - GA) / n, half = Math.max(3, st * GR / 2 - gap / 2); for (let i = 0; i <= n; i++) { const a = GA + i * st; g.save(); g.translate(C.x + Math.cos(a) * GR, C.y + Math.sin(a) * GR); g.rotate(a); poly(g, [[0, -half], [GT, -half * 0.62], [GT, half * 0.62], [0, half]]); g.fillStyle = X.on ? lin(g, 0, 0, GT, 0, [0, '#e9e6dc'], [0.2, '#a3a29c'], [1, '#4b4e52']) : '#8d8b85'; g.fill(); g.strokeStyle = '#141518'; g.lineWidth = 1.6; g.stroke(); g.restore(); }
    }
    const sw = Array.from({ length: 7 }, () => ({ a: 0, v: 0 }));
    function chains(g, sim, dt) {   // the curtain in the inlet: the stones push it aside, and what is thrown up blows it out
      const n = sw.length, d = Math.min(dt, 0.03), M = sim.m; g.beginPath(); for (let i = 0; i < n; i++) { const f = sw[i], x = lerp(130, 392, i / (n - 1)); let q = Math.sin(sim.time * 7 + i) * 0.6 * Math.min(1, M.w / 40) + (M.chain || 0) * 9 * Math.sin(i * 2 + sim.time * 20); for (const b of sim.rocks) { const dx = x - b.x; if (Math.abs(dx) < b.rock.rad && Math.abs(b.y - 330) < 50 + b.rock.rad) q += Math.sign(dx || 1) * (b.rock.rad - Math.abs(dx)) * 1.4; } f.v += (-f.a * 60 - f.v * 5 + q) * d; f.a = clamp(f.a + f.v * d, -1, 1); const l = 76; g.moveTo(x, 294); g.quadraticCurveTo(x + Math.sin(f.a * 0.4) * l * 0.5, 294 + l * 0.5, x + Math.sin(f.a) * l, 294 + Math.cos(f.a) * l); }
      g.lineCap = 'round'; g.setLineDash([7, 8]); g.strokeStyle = '#101114'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#b4b6b3'; g.lineWidth = 5.4; g.stroke(); g.strokeStyle = '#55595e'; g.lineWidth = 3; g.lineDashOffset = 7.5; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; g.lineCap = 'butt';
    }
    return { BX, lit: [120, 60, 1150, 1290], back, front,
      behind(g, sim) { const s = sim.m.slot || H.slots(sim); part('cage', s.n + '|' + Math.round(s.g), C.x - GR - 70, C.y - 10, 2 * GR + 140, GR + 80, (c) => cage(c, s.g, s.n), { finish: false }); rotor(g, sim); },
      before(g, sim, dt) { chains(g, sim, dt); }, over() {} };
  };
  MillBase.prototype.freeArt = () => MK.free();
