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
      let s = S[id]; if (!s || s.look !== Look.tag || s.rs !== RS) { if (s) for (const v of s.v) drop(v.c); s = S[id] = { look: Look.tag, rs: RS, v: [] }; }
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
    function free() { for (const id in S) { for (const v of S[id].v) drop(v.c); delete S[id]; } if (sheet) { wipe(); drop(sheet); sheet = null; } tag = ''; }
    // ---------- surfaces, in both looks ----------
    function flat(g, P, c, w = 2) { pathOf(g, P); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = w; g.stroke(); }
    function cut(g, P, col, step) { if (Look.on) { cutFace(g, P, col, step); return; } flat(g, P, rgb(mixc(col, [255, 255, 255], 0.06))); g.save(); g.clip(); const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2; g.beginPath(); for (let d = -(y1 - y0); d < x1 - x0; d += 18) { g.moveTo(x0 + d, y1); g.lineTo(x0 + d + (y1 - y0), y0); } g.stroke(); g.restore(); }
    function wear(g, P, face) { if (Look.on) { liner(g, P, face); return; } flat(g, P, '#77756f'); g.strokeStyle = '#c4c0b6'; g.lineWidth = 5; g.beginPath(); face.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    function conc(g, x0, x1, y0, y1) { if (Look.on) { Look.concrete(g, x0, x1, y0, y1); return; } g.fillStyle = '#7c776e'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = pat('noise'); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = '#a39d92'; g.fillRect(x0, y0, x1 - x0, 8); }
    function yard(g, a, b, xa, xb) { if (Look.on) { slab(g, a, b, xa, xb); return; } g.fillStyle = '#8a8680'; g.fillRect(a, 1108, b - a, 40); g.fillStyle = pat('noise'); g.fillRect(a, 1108, b - a, 40); g.fillStyle = '#5b5852'; g.fillRect(a, 1146, b - a, 16); }
    function bar(g, x0, y0, x1, y1, w, col) { if (Look.on) { beam(g, x0, y0, x1, y1, w, col); return; } g.strokeStyle = rgb(col || [84, 88, 92]); g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    // soft shade over a region: stops [t, alpha]
    function shadeV(g, x0, y0, x1, y1, st) { const c = g.createLinearGradient(0, y0, 0, y1); for (const [t, a] of st) c.addColorStop(t, `rgba(6,8,16,${a})`); g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    function shadeH(g, x0, y0, x1, y1, st) { const c = g.createLinearGradient(x0, 0, x1, 0); for (const [t, a] of st) c.addColorStop(t, `rgba(6,8,16,${a})`); g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    // ---------- small stones: stamped from one sheet (colour x size x shape x sixteen directions), so a stone is one copy ----------
    const N = 2048; let sheet = null, sets = new Map(), sx = 0, sy = 0, sh = 0, tag = '', budget = 0, bf = -1, first = 0;
    const SHAPES = [[1, 0.12, 0.5, 0.86, -0.3, 0.92, -0.95, 0.35, -0.8, -0.55, -0.05, -0.98, 0.72, -0.7], [0.95, 0.3, 0.25, 0.9, -0.62, 0.72, -1, -0.1, -0.45, -0.85, 0.5, -0.88], [1, -0.15, 0.7, 0.72, -0.1, 0.95, -0.85, 0.5, -0.92, -0.4, -0.2, -0.9, 0.6, -0.78], [0.9, 0.45, 0.05, 0.96, -0.8, 0.6, -0.96, -0.3, -0.3, -0.95, 0.85, -0.5]];
    function wipe() { sets.clear(); sx = sy = sh = 0; if (sheet) { const g = sheet.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); } }
    function bake(col, ci, step, fl, soil) {
      const r = Math.pow(2, step / 2), n = Math.ceil(r * 2.4) + 4; if (!sheet) sheet = off(N, N); const g = sheet.getContext('2d'); if (sx + n * 8 > N) { sx = 0; sy += sh; sh = 0; } if (sy + n * 2 > N) wipe();
      const T = { x: sx, y: sy, n, r }, P = SHAPES[ci], e = fl ? 0.5 : 0.86, m = P.length / 2, c0 = rgb(col), hi = rgb(mixc(col, [255, 246, 226], Look.on ? 0.36 : 0.22)), lo = rgb(mixc(col, [18, 18, 26], Look.on ? 0.5 : 0.34)), mid = rgb(mixc(col, [30, 30, 36], 0.22));
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU, c = Math.cos(a), s = Math.sin(a), Q = []; for (let k = 0; k < m; k++) { const u = P[k * 2] * r, v = P[k * 2 + 1] * r * e; Q.push([u * c - v * s, u * s + v * c]); }
        g.setTransform(1, 0, 0, 1, T.x + (i & 7) * n + n / 2, T.y + (i >> 3) * n + n / 2); g.fillStyle = lo; g.beginPath(); Q.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); if (soil) { g.fillStyle = c0; g.beginPath(); g.ellipse(-r * 0.1, -r * 0.14, r * 0.8, r * 0.6 * e, a, 0, TAU); g.fill(); continue; }
        // the broken faces: a small crown moved towards the light, each side with its own tone
        const q = 0.52, ox = -r * 0.1, oy = -r * 0.14 * e, K = Q.map(([x, y]) => [x * q + ox, y * q + oy]);
        if (r > 2.4) for (let k = 0; k < m; k++) { const A = Q[k], B = Q[(k + 1) % m], C = K[(k + 1) % m], D = K[k], nx = B[1] - A[1], ny = A[0] - B[0], l = Math.hypot(nx, ny) || 1, d = -(nx * 0.55 + ny * 0.83) / l; g.fillStyle = d > 0.35 ? hi : d > -0.25 ? c0 : d > -0.7 ? mid : lo; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.lineTo(D[0], D[1]); g.fill(); }
        g.fillStyle = r > 2.4 ? rgb(mixc(col, [255, 246, 226], 0.13)) : c0; g.beginPath(); K.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
        if (r > 5) { g.fillStyle = 'rgba(30,28,30,.25)'; g.fillRect(-r * 0.2, -r * 0.05, r * 0.16, r * 0.1); g.fillRect(r * 0.12, -r * 0.3 * e, r * 0.1, r * 0.09); g.fillStyle = 'rgba(255,250,238,.3)'; g.fillRect(-r * 0.05, -r * 0.34 * e, r * 0.1, r * 0.07); }
      }
      sx += n * 8; sh = Math.max(sh, n * 2); return T;
    }
    const colOf = (p) => { const m = p.mat; if (m._gc) return m._gc[p.ci]; const f = (t) => /(\d+)[, ]+(\d+)[, ]+(\d+)/.exec(t), hx = (t) => [1, 3, 5].map(i => parseInt(t.substr(i, 2), 16)); m._gc = [0, 1, 2, 3].map(i => m.soil ? hx(m.soilC[i]) : f(m.grav[i]).slice(1, 4).map(Number)); return m._gc[p.ci]; };
    // these machines are stepped right up to the moment of the picture, so nothing is drawn behind its place (back belongs to the jaw)
    function lens(f) { const b = back; back = 0; try { f(); } finally { back = b; } }
    function stones(list, test) {
      const spx = view.camZ * RS; if (tag !== Look.tag) { tag = Look.tag; wipe(); first = frameNo; } if (bf !== frameNo) { bf = frameNo; budget = frameNo - first < 3 ? 30 : 1; }
      for (let i = 0; i < list.length; i++) {
        const p = list[i], r = p.r; if (test && !test(p)) continue; const x = p.x, y = p.y; if (x + r < seen.x0 || x - r > seen.x1 || y + r < seen.y0 || y - r > seen.y1) continue; const px = r * spx;
        if (px < 1.1) { ctx.fillStyle = p.c; ctx.fillRect(x - r, y - r * 0.8, r * 1.9, r * 1.6); continue; }
        const st = Math.min(10, Math.ceil(Math.log2(px) * 2 - 0.01)), fl = p.flat > 0.42 ? 1 : 0, mk = p.mat._gk || (p.mat._gk = Object.keys(MATS).indexOf(p.mat.key) + 1), key = mk * 1024 + p.ci * 256 + fl * 128 + st; let T = sets.get(key);
        if (!T) { if (budget > 0) { budget--; T = bake(colOf(p), p.ci, st, fl, p.soil); sets.set(key, T); } else { for (let d = 0; d < 9 && !T; d++) for (let c = 0; c < 4 && !T; c++) { const q = mk * 1024 + ((p.ci + c) & 3) * 256 + fl * 128 + st; T = (d <= 10 - st && sets.get(q + d)) || (d < st && sets.get(q - d)); } if (!T) { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 6); ctx.fill(); continue; } } }
        const q = Math.round(p.rot / TAU * 16) & 15, d = T.n * r / T.r; ctx.drawImage(sheet, T.x + (q & 7) * T.n, T.y + (q >> 3) * T.n, T.n, T.n, x - d / 2, y - d / 2, d, d);
      }
    }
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
    function product(sim, L) {   // the pile, the belt under the machine and up the incline, the scale with its lamp
      const B = sim.tier.belt, q = sim._pile || sim.pile(), y = B.y, run = sim.beltRun, a = -run / 11; if (q.R > 16) drawPile(sim, 'mk' + sim.tier.id, q.cx, q.R, q.H, q.R * 0.06, sim.pileSizes(), L, false);
      idl(B.inc + 40, y + 27, B.x0 - 30, y + 27, 122, a); idl(B.hx + 60, lerp(B.hy, y, 60 / (B.inc - B.hx)) + 27, B.inc - 50, y + 20, 122, a); band2(B.inc, y, B.x0, y, -run); band2(B.hx, B.hy, B.inc + 3, y, -run); drum(B.x0, y + 19, 19, a); drum(B.hx, B.hy + 20, 21, a);
      ctx.fillStyle = sim.tphNow > 1 ? '#9be36a' : '#4c5a44'; ctx.fillRect(B.scale - 17, y + 50, 34, 14);
    }
    function productNear(g, sim) {
      const B = sim.tier.belt, y = B.y; for (let x = B.inc + 60; x < B.x0; x += 230) bar(g, x, y + 40, x, 1118, 15, [84, 90, 96]); for (const k of [0.3, 0.8]) { const x = lerp(B.inc, B.hx, k), yy = lerp(y, B.hy, k); bar(g, x, yy + 40, x - 22, 1132, 17, [74, 78, 84]); bar(g, x, yy + 40, x + 54, 1132, 12, [64, 68, 74]); }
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
    function plate(g, x, y, l) { g.fillStyle = '#d6cfbe'; g.fillRect(x, y, 172, 104); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, 164, 96); g.fillStyle = '#2a2721'; g.textAlign = 'left'; l.forEach((t, i) => { g.font = (i ? '600 18px' : '700 23px') + ' "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(I18N.t(t), x + 13, y + 30 + i * 21 + (i ? 3 : 0), 148); }); for (const [a, b] of [[9, 9], [163, 9], [9, 95], [163, 95]]) bolt(g, x + a, y + b, 3); }
    function steelGlow(b, t, L, w) { drawRock(b, L, w); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); pathOf(ctx, b.rock.poly.map(q => [q.x, q.y])); ctx.strokeStyle = `rgba(255,140,30,${0.6 + 0.4 * Math.sin(t * 12)})`; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); }
    // stuck stone: a pulsing edge round the block and a sign over it that shows what the finger must do. Same size on the screen in every view
    function mark(sim, t) {
      const g = ctx, J = sim.jam, F = sim.freed, z = 1 / view.camZ;
      if (F) { const k = F.t / 1.1, q = F.r + 30 * z + 130 * k * z; g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = '#a5ec7c'; g.lineWidth = 7 * z * (1 - k) + 1; g.beginPath(); g.arc(F.x, F.y, q, 0, TAU); g.stroke(); const y = F.y - F.r - (50 + 60 * k) * z; g.fillStyle = '#17301a'; g.beginPath(); g.arc(F.x, y, 29 * z, 0, TAU); g.fill(); g.strokeStyle = '#a5ec7c'; g.lineWidth = 7 * z; g.lineCap = 'round'; g.beginPath(); g.moveTo(F.x - 12 * z, y); g.lineTo(F.x - 3 * z, y + 10 * z); g.lineTo(F.x + 14 * z, y - 11 * z); g.stroke(); g.lineCap = 'butt'; g.globalAlpha = 1; }
      if (!J || !J.set) return; const p = 0.5 + 0.5 * Math.sin(t * 6), b = J.b;
      if (b) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); pathOf(g, b.rock.poly.map(q => [q.x, q.y])); g.lineJoin = 'round'; g.strokeStyle = `rgba(255,150,30,${0.22 + 0.2 * p})`; g.lineWidth = 15 * z; g.stroke(); g.strokeStyle = `rgba(255,190,60,${0.75 + 0.25 * p})`; g.lineWidth = 4.5 * z; g.stroke(); g.restore(); }
      const w = seen.x1 - seen.x0, h = seen.y1 - seen.y0, up = J.up || (b && !J.drag ? 85 : J.r), R = 33 * z, x = clamp(J.mx ?? J.x, seen.x0 + w * 0.1, seen.x1 - w * 0.1), y = clamp((J.my ?? J.y) - up - 56 * z - p * 9 * z, seen.y0 + h * 0.2, seen.y1 - h * 0.44), hit = J.hit * 5 * z;
      g.fillStyle = 'rgba(12,13,17,.92)'; g.beginPath(); g.moveTo(x - 13 * z, y + 26 * z); g.lineTo(x + 13 * z, y + 26 * z); g.lineTo(x, y + 48 * z); g.fill(); g.beginPath(); g.arc(x, y, R + hit, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 6 * z; g.beginPath(); g.arc(x, y, R - 5 * z, 0, TAU); g.stroke(); g.strokeStyle = '#ffb52e'; g.beginPath(); g.arc(x, y, R - 5 * z, -Math.PI / 2, -Math.PI / 2 + TAU * J.hp / J.hp0); g.stroke();
      g.save(); g.translate(x, y); g.scale(z, z); if (J.drag) { g.fillStyle = '#fff'; g.translate(0, -5 * p); g.beginPath(); g.moveTo(0, -19); g.lineTo(14, -3); g.lineTo(5.5, -3); g.lineTo(5.5, 15); g.lineTo(-5.5, 15); g.lineTo(-5.5, -3); g.lineTo(-14, -3); g.fill(); }
      else { g.rotate(-0.75 + 0.75 * Math.max(0, Math.sin(t * 6))); g.fillStyle = '#c89a5c'; g.fillRect(-3, -5, 6, 24); g.fillStyle = '#fff'; g.fillRect(-14, -17, 28, 13); g.fillStyle = '#b9bdc2'; g.fillRect(-14, -9, 28, 5); } g.restore();
    }
    // a heavy blow moves the whole picture a little, and it settles at once
    const jolt = (sim) => { const k = sim.kick * sim.kick, a = sim.rt * 95; return [Math.sin(a) * k * 5, Math.cos(a * 1.3) * k * 4]; };
    // a stone. One that flies or tumbles fast is one copy of its picture (its facets cannot be seen); the game's own drawing does the rest
const rock = (b, L, w) => drawRock(b, L, w);
    // a disc or pulley seen from the end, turned with the shaft
    function pulley(id, x, y, r, a, col) { spin(x, y, a, () => spr(id, -r - 2, -r - 2, r + 2, r + 2, (g) => { const c = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r); c.addColorStop(0, rgb(mixc(col, [0, 0, 0], 0.25))); c.addColorStop(0.8, rgb(mixc(col, [255, 246, 226], 0.18))); c.addColorStop(1, rgb(mixc(col, [0, 0, 0], 0.5))); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(8,10,16,.75)'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5); g.beginPath(); g.arc(r * 0.56, 0, r * 0.17, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#aab0b5'; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill(); g.fillStyle = '#ffc52e'; g.fillRect(r * 0.76, -5, r * 0.18, 10); }, 0)); }
    return { spr, tiles, spin, flat, cut, wear, conc, yard, bar, shadeV, shadeH, stones, fx, streaks, product, productNear, feedNear, feedBelt, cabinet, lamp, plate, steelGlow, pulley, band2, rock, free, mark, jolt, lens };
  })();

  // ============================================================ the hammer mill
  const MillArt = (() => {
    const C = HM.C, W = ([x, y]) => [C.x + x, C.y + y], HR = HM.HOUSE.map(W), LF = HM.LEFT.map(W), Y0 = 340, YB = 850, MO = { x: 838, y: 896, r: 96 };
    const spr = MK.spr;
    // ---------- what stands still behind: yard, legs, belts, motor, the far wall of the mill ----------
    function near(g, sim) {
      const p = sim.tier.paint[0], T = sim.tier; MK.yard(g, -760, 1130, -620, 1010); MK.feedNear(g, HM.FEED_Y, HM.FEED_X + 26, 1500, [650, 1060], 1112); MK.productNear(g, sim);
      MK.conc(g, 716, 990, 1010, 1130); motor(g);
      for (const s of [-1, 1]) { MK.bar(g, s * 512, YB + 20, s * 540, 1112, 40, mixc(p, [70, 74, 78], 0.55)); g.fillStyle = '#4a4e53'; g.fillRect(s * 540 - 42, 1098, 84, 14); bolt(g, s * 540 - 26, 1097, 6); bolt(g, s * 540 + 26, 1097, 6); } MK.bar(g, -520, 905, -392, 1090, 14, [92, 98, 102]);
      MK.cabinet(g, 586, 884); swapCtx(g, () => spr('millBack', -560, -240, 580, 880, back, { light: 0.4 }, 1, true)); void T;
    }
    function motor(g) {
      const { x, y, r } = MO; g.fillStyle = '#33363a'; g.fillRect(x - 104, 994, 208, 18); MK.flat(g, [[x - 80, 996], [x - 60, y + 40], [x + 60, y + 40], [x + 80, 996]], '#3c5468'); g.fillStyle = '#2a3f52'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = i % 2 ? r : r * 0.9; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill();
      const c = g.createRadialGradient(x - 30, y - 36, 8, x, y, r); c.addColorStop(0, Look.on ? '#8db0cb' : '#5f86a4'); c.addColorStop(0.5, '#56798f'); c.addColorStop(1, '#2b4254'); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 0.87, 0, TAU); g.fill(); for (let i = 0; i < 4; i++) bolt(g, x + Math.cos(i * TAU / 4 + 0.8) * r * 0.76, y + Math.sin(i * TAU / 4 + 0.8) * r * 0.76, 6); g.fillStyle = '#56798f'; g.fillRect(x - 34, y - r - 24, 68, 30); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(x - 34, y - r - 24, 68, 30);
    }
    function back(g) {
      const p = HAMMERMILL.paint[0], dk = mixc(p, [30, 33, 40], 0.68), IN = [...HR.slice(0, 5), [488, Y0], [500, YB], [-500, YB], [-486, Y0], ...LF];
      pathOf(g, IN); g.strokeStyle = '#1c2024'; g.lineWidth = 44; g.lineJoin = 'round'; g.stroke();
      g.save(); pathOf(g, IN); if (Look.on) { const c = g.createLinearGradient(-500, -100, 500, 800); c.addColorStop(0, rgb(mixc(dk, [255, 240, 210], 0.12))); c.addColorStop(0.5, rgb(dk)); c.addColorStop(1, rgb(mixc(dk, [0, 0, 0], 0.5))); g.fillStyle = c; } else g.fillStyle = rgb(dk); g.fill(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(-560, -240, 1140, 1100);
      // wear plates bolted on the far wall
      g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.13; g.moveTo(C.x + Math.cos(a) * 200, C.y + Math.sin(a) * 200); g.lineTo(C.x + Math.cos(a) * 640, C.y + Math.sin(a) * 640); } g.stroke(); g.strokeStyle = 'rgba(255,246,226,.07)'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.137; g.moveTo(C.x + Math.cos(a) * 200, C.y + Math.sin(a) * 200); g.lineTo(C.x + Math.cos(a) * 640, C.y + Math.sin(a) * 640); } g.stroke();
      for (let k = 0; k < 12; k++) for (const q of [330, 405]) { const a = (k + 0.5) / 12 * TAU + 0.13; bolt(g, C.x + Math.cos(a) * q, C.y + Math.sin(a) * q, 6); }
      if (Look.on) { const s = g.createRadialGradient(C.x, C.y, 250, C.x, C.y, 470); s.addColorStop(0, 'rgba(6,8,14,.7)'); s.addColorStop(0.35, 'rgba(210,202,184,.10)'); s.addColorStop(0.8, 'rgba(210,202,184,.16)'); s.addColorStop(1, 'rgba(210,202,184,0)'); g.fillStyle = s; g.fillRect(-560, -240, 1140, 1100); }
      MK.shadeV(g, -560, Y0, 580, YB, [[0, 0], [0.45, 0.5], [1, 0.72]]); MK.shadeH(g, -560, -240, -250, YB, [[0, 0.55], [1, 0]]); MK.shadeV(g, -560, -240, 580, 30, [[0, 0.5], [1, 0]]);
      g.restore();
      // the inside of the inlet and the hopper
      pathOf(g, [[HM.INL, -168], [HM.INR, -168], [HM.INR + 22, -232], [HM.INL - 22, -232]]); g.fillStyle = '#2e3136'; g.fill();
    }
    function hopperBack() { spr('millHopB', -440, -770, 310, -160, (g) => { pathOf(g, [[HM.RL - 20, -730], [HM.RL, -400], [HM.INL, -170], [HM.INR, -170], [HM.RR, -400], [HM.RR + 75, -452]]); if (Look.on) { const c = g.createLinearGradient(-400, 0, 215, 0); c.addColorStop(0, '#2d3035'); c.addColorStop(0.5, '#6f7375'); c.addColorStop(1, '#2a2d32'); g.fillStyle = c; } else g.fillStyle = '#5a5e62'; g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(-440, -770, 750, 610); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); for (const x of [-240, -95, 50]) { g.moveTo(-95 + (x + 95) * 1.6, -400); g.lineTo(x, -170); } g.moveTo(-420, -400); g.lineTo(215, -400); g.stroke(); for (const x of [-300, -170, -20, 110]) bolt(g, x, -372, 6); MK.shadeV(g, -440, -420, 310, -160, [[0, 0], [1, 0.6]]); g.restore(); }, { light: 0.4, rimA: 0.3 }); }
    // ---------- the rotor: discs, pins and hammers ----------
    function disc(g) {
      const R = 264; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, q = R - 20 * Math.pow(Math.abs(Math.sin(a * 2)), 1.6); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); if (Look.on) { const c = g.createRadialGradient(0, 0, 30, 0, 0, R); c.addColorStop(0, '#6a6f76'); c.addColorStop(0.45, '#4e535a'); c.addColorStop(0.86, '#646a71'); c.addColorStop(1, '#3b3f45'); g.fillStyle = c; } else g.fillStyle = '#565b62'; g.fill(); g.fillStyle = pat('noise'); g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = 3; g.stroke();
      for (const [r, w, c] of [[206, 3, 'rgba(8,10,16,.5)'], [204, 2, 'rgba(255,248,230,.16)'], [112, 4, 'rgba(8,10,16,.55)'], [109, 2, 'rgba(255,248,230,.18)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + TAU / 8); const h = g.createRadialGradient(152, -4, 4, 156, 0, 42); h.addColorStop(0, '#0b0c0f'); h.addColorStop(1, '#22252a'); g.fillStyle = h; g.beginPath(); g.ellipse(156, 0, 30, 46, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,.2)'; g.lineWidth = 2; g.stroke(); g.restore(); bolt(g, Math.cos(i * TAU / 4 + 0.36) * 226, Math.sin(i * TAU / 4 + 0.36) * 226, 6); }
      const h = g.createRadialGradient(-20, -24, 6, 0, 0, 84); h.addColorStop(0, '#9a9fa5'); h.addColorStop(1, '#3e4248'); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 82, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2.5; g.stroke(); for (let i = 0; i < 6; i++) bolt(g, Math.cos(i / 6 * TAU) * 66, Math.sin(i / 6 * TAU) * 66, 6);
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
    const HG = { x: 462, y: 356 }, CR = [[-520, 320, -230, 780], [-230, 640, 230, 820], [230, 320, 520, 780]], FR = [[-620, -300, -270, 290], [-620, 290, -420, 870], [80, -300, 640, -20], [420, -20, 640, 420], [440, 420, 640, 870]];
    function cage(g) {
      const r0 = HM.GR + 34, r1 = HM.GR + 74, P = []; for (let i = 0; i <= 30; i++) { const a = lerp(HM.GA - 0.03, HM.GB + 0.04, i / 30); P.push([C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1]); } for (let i = 30; i >= 0; i--) { const a = lerp(HM.GA - 0.03, HM.GB + 0.04, i / 30); P.push([C.x + Math.cos(a) * r0, C.y + Math.sin(a) * r0]); }
      pathOf(g, P); g.fillStyle = Look.on ? '#2d3036' : '#3a3e44'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,246,226,.18)'; g.lineWidth = 2; g.beginPath(); g.arc(C.x, C.y, r0 + 3, HM.GA, HM.GB); g.stroke();
      for (let i = 0; i < 9; i++) { const a = lerp(HM.GA + 0.1, HM.GB - 0.1, i / 8); bolt(g, C.x + Math.cos(a) * (r0 + 21), C.y + Math.sin(a) * (r0 + 21), 6); } painted(g, [[430, 336], [488, 336], [496, 380], [440, 392]], [92, 98, 104], 1, 0.2); bolt(g, HG.x, HG.y, 10); painted(g, [[-486, 336], [-430, 336], [-436, 384], [-494, 372]], [92, 98, 104], 1, 0.2);
    }
    function barArt(g) { const P = [[0, -14], [8, -13], [HM.GT, -8], [HM.GT, 8], [8, 13], [0, 14]]; pathOf(g, P); if (Look.on) { const c = g.createLinearGradient(0, 0, HM.GT, 0); c.addColorStop(0, '#e9e6dc'); c.addColorStop(0.18, '#a3a29c'); c.addColorStop(1, '#4b4e52'); g.fillStyle = c; } else g.fillStyle = '#8d8b85'; g.fill(); g.strokeStyle = '#141518'; g.lineWidth = 2; g.stroke(); }
    function mudArt(g) { g.fillStyle = '#4e3f2c'; g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(22, -20, 40, -10); g.lineTo(44, 10); g.quadraticCurveTo(20, 21, 0, 16); g.quadraticCurveTo(-9, 0, 0, -16); g.fill(); g.fillStyle = '#6d583c'; g.beginPath(); g.ellipse(9, -4, 9, 8, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(160,150,136,.8)'; for (const [x, y] of [[16, 6], [26, -5], [6, 8], [32, 5]]) g.fillRect(x, y, 4, 3); }
    function grate(sim) {
      const open = sim.gateA * 0.42, rap = sim.rap > 0 ? Math.sin(sim.time * 190) * 3 : 0, n = sim.nSlot, pt = sim.pitch, w = HM.BAR / 28; ctx.save(); ctx.translate(HG.x, HG.y + rap); ctx.rotate(-open); ctx.translate(-HG.x, -HG.y);
      MK.tiles('millCage', [-520, 320, 520, 820], CR, cage, { light: 0.5, rimA: 0.4 });
      for (let i = 0; i <= n; i++) { const a = HM.GA + i * pt, ca = Math.cos(a), sa = Math.sin(a); ctx.save(); ctx.transform(ca, sa, -sa * w, ca * w, C.x + ca * HM.GR, C.y + sa * HM.GR); spr('millBar', -2, -16, HM.GT + 2, 16, barArt, { light: 0, rimA: 0.3 }); ctx.restore(); }
      for (let i = 0; i < n; i++) { const c = sim.clog[i]; if (c < 0.12) continue; const a = HM.GA + (i + 0.5) * pt, ca = Math.cos(a), sa = Math.sin(a), q = sim.gapPx / 32 * Math.min(1, 0.35 + c * 0.75); ctx.save(); ctx.transform(ca, sa, -sa * q, ca * q, C.x + ca * HM.GR, C.y + sa * HM.GR); ctx.globalAlpha = Math.min(1, c * 1.6); spr('millMud', -12, -22, 48, 22, mudArt, 0); ctx.restore(); }
      ctx.restore();
    }
    // ---------- the cut housing in front of the stones ----------
    function front(g) {
      const p = HAMMERMILL.paint[0], T = 26, R0 = [95, -170], sc = (P, o) => P.map(([x, y]) => [x + o[0], y + o[1]]); void sc;
      // roof and breaker side
      MK.cut(g, [[95, -206], [128, -186], [356, -166], [520, -44], [474, 330], [540, 330], [596, -70], [400, -232], [150, -256], [95, -256]], p);
      MK.cut(g, [[-286, -256], [-344, -256], [-344, -84], [-478, 74], [-520, 226], [-520, 330], [-466, 330], [-474, 236], [-434, 90], [-316, -34], [-316, -206], [-286, -206]], p);
      // lower half, split at the flange
      for (const s of [-1, 1]) { MK.cut(g, mir([[486, 420], [560, 420], [560, 800], [592, 822], [592, 852], [470, 852], [470, 820], [500, 790]].map(q => q), s), p); if (s < 0) MK.cut(g, [[-560, 336], [-492, 336], [-492, 424], [-560, 424]], p); painted(g, mir([[474, 318], [608, 318], [608, 344], [474, 344]], s), mixc(p, [255, 255, 255], 0.05), 1, 0.2); for (const x of [560, 590]) bolt(g, s * x, 331, 7); for (const x of [506, 536, 574]) bolt(g, s * x, 838, 7); }
      // the trap for steel behind the breaker plate: an open box in the wall
      g.clearRect(486, 292, 70, 124); g.strokeStyle = rgb(mixc(p, [0, 0, 0], 0.45)); g.lineWidth = 11; g.strokeRect(484, 290, 74, 128); g.strokeStyle = 'rgba(255,246,226,.25)'; g.lineWidth = 2; g.strokeRect(478, 284, 86, 140); for (const [x, y] of [[484, 290], [558, 290], [484, 418], [558, 418]]) bolt(g, x, y, 4.5);
      // wear plates: roof, breaker plate in two steps, back wall
      MK.wear(g, [HR[1], HR[2], [356, -166], [128, -186]], [HR[1], HR[2]]); MK.wear(g, [R0, HR[1], [128, -186], [95, -206]], [R0, HR[1]]);
      const b = (t, d) => { const x = lerp(486, 438, t), y = lerp(-30, 306, t); return [x + d, y + d * 0.14]; }; for (let i = 0; i < 4; i++) { const a = i / 4 + 0.004, c = (i + 1) / 4 - 0.004; MK.wear(g, [b(a, 0), b(c, 0), b(c, 34), b(a, 34)], [b(a, 0), b(c, 0)]); const m = b((a + c) / 2, 21); bolt(g, m[0], m[1], 6.5); } MK.wear(g, [HR[2], HR[3], [520, -44], [356, -166]], [HR[2], HR[3]]);
      for (let i = 1; i < 4; i++) { const A = LF[i - 1], B = LF[i], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy), nx = dy / l * T, ny = -dx / l * T; MK.wear(g, [A, B, [B[0] + nx, B[1] + ny], [A[0] + nx, A[1] + ny]], [A, B]); bolt(g, (A[0] + B[0] + nx) / 2, (A[1] + B[1] + ny) / 2, 6); } MK.wear(g, [LF[3], LF[4], [-316, -206], [-316, -36]], [LF[3], LF[4]]);
      // stiffening ribs and lifting eyes
      for (const [x, y] of [[250, -246], [-326, -262]]) { g.strokeStyle = '#3d4146'; g.lineWidth = 9; g.beginPath(); g.arc(x, y - 10, 15, Math.PI * 0.9, Math.PI * 2.1); g.stroke(); }
      for (const [x, y] of [[180, -222], [320, -204], [430, -146], [506, -84], [548, 40], [536, 160], [522, 270], [-330, -230], [-330, -120], [-410, 10], [-492, 130], [-502, 280], [530, 500], [530, 640], [530, 770], [-530, 500], [-530, 640], [-530, 770]]) bolt(g, x, y, 7);
    }
    function hopperFront(g) { const p = [116, 120, 122]; painted(g, [[95, -170], [215, -400], [290, -452], [304, -434], [238, -388], [126, -170]], p, 1, 0.3); painted(g, [[-286, -170], [-400, -400], [-420, -732], [-446, -732], [-426, -396], [-318, -170]], p, 1, 0.3); painted(g, [[-344, -256], [-262, -256], [-262, -234], [-344, -234]].map(([x, y]) => [x, y]), HAMMERMILL.paint[0], 1, 0.2); hazard(g, 268, -466, 46, 13, 10); hazard(g, -446, -744, 40, 13, 10); for (const [x, y] of [[-432, -640], [-428, -520], [-416, -420]]) bolt(g, x, y, 6); }
    function chute(g) { for (const s of [-1, 1]) painted(g, mir([[474, 850], [512, 850], [330, 962], [330, 992], [296, 992], [296, 954]], s), [104, 107, 108], 1, 0.3); painted(g, [[-600, 850], [600, 850], [600, 880], [-600, 880]], mixc(HAMMERMILL.paint[0], [60, 64, 68], 0.4), 1, 0.25); for (let x = -560; x <= 560; x += 140) bolt(g, x, 865, 6); }
    // chains over the inlet: pushed by the stones going in, blown up by what the rotor throws back
    const fl = Array.from({ length: 9 }, () => ({ a: 0, v: 0 }));
    function flaps(sim, dt) {
      const n = fl.length, d = Math.min(dt, 0.03) * (sim.slowT > 0 ? 0.125 : 1); ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < n; i++) { const f = fl[i], x = lerp(HM.INL + 12, HM.INR - 12, i / (n - 1)); let q = Math.sin(sim.time * 7 + i) * 0.8 * (sim.m.w / 100) + (sim.chain || 0) * 9 * Math.sin(i * 2 + sim.time * 20); for (const b of sim.rocks) { const dx = x - b.x; if (Math.abs(dx) < b.rock.rad && Math.abs(b.y + 100) < 70 + b.rock.rad) q += Math.sign(dx || 1) * (b.rock.rad - Math.abs(dx)) * 1.1; } f.v += (-f.a * 60 - f.v * 5 + q) * d; f.a = clamp(f.a + f.v * d, -1, 1); const l = 104; ctx.moveTo(x, -168); ctx.quadraticCurveTo(x + Math.sin(f.a * 0.4) * l * 0.5, -168 + l * 0.5, x + Math.sin(f.a) * l, -168 + Math.cos(f.a) * l); }
      ctx.setLineDash([8, 9]); ctx.strokeStyle = '#101114'; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#b4b6b3'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#55595e'; ctx.lineWidth = 4; ctx.lineDashOffset = 8.5; ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.lineCap = 'butt';
    }
    function drive(sim) {   // two V-belts from the shaft (behind the wall) down to the motor
      const r0 = 168, r1 = 62, dx = MO.x - C.x, dy = MO.y - C.y, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), g = ctx; void l; g.lineCap = 'butt';
      for (const s of [-1, 1]) { const q = a + s * (Math.PI / 2 - (r0 - r1) / l * s * s), x0 = C.x + Math.cos(q) * r0, y0 = C.y + Math.sin(q) * r0, x1 = MO.x + Math.cos(q) * r1, y1 = MO.y + Math.sin(q) * r1, k = clamp((530 - x0) / (x1 - x0), 0, 1), X = lerp(x0, x1, k), Y = lerp(y0, y1, k); g.strokeStyle = '#121315'; g.lineWidth = 17; g.beginPath(); g.moveTo(X, Y); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(150,152,156,.55)'; g.lineWidth = 7; g.setLineDash([12, 34]); g.lineDashOffset = -s * sim.vis * r0; g.beginPath(); g.moveTo(X, Y); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); }
      MK.pulley('millPul', MO.x, MO.y, r1 + 8, sim.vis * r0 / r1, [112, 118, 124]);
    }
    function trap(sim, L, w) {
      ctx.fillStyle = '#17191d'; ctx.fillRect(480, 286, 82, 136); for (const t of sim.trap) { drawRock(t, L, w); } const g = ctx, a = -sim.trapOpen * 1.1; MK.spin(470, 296, a, () => { g.fillStyle = '#8e8c86'; g.fillRect(-7, 0, 14, 118); g.fillStyle = '#d8d5cb'; g.fillRect(-7, 0, 4, 118); g.fillStyle = '#17181b'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); });
    }
    function dyn(sim, P) {
      const L = P.L, w = P.weather, k = sim.slowT > 0 ? 0.125 : 1; MK.product(sim, L); drive(sim); hopperBack(); grate(sim); rotor(sim);
      const inM = (p) => p.st !== 4; for (const b of sim.fly) MK.rock(b, L, w); for (const b of sim.rocks) if (!b.rock.steel) MK.rock(b, L, w);
      MK.streaks(sim.parts, 0.011 * k, 'rgba(232,224,204,.34)', 5e5); MK.stones(sim.parts, inM); trap(sim, L, w); for (const b of sim.rocks) if (b.rock.steel) MK.steelGlow(b, P.t, L, w);
      drawFxBack(L); drawFxFront(L, P.dt * k); flaps(sim, P.dt);
      MK.tiles('millFront', [-620, -300, 640, 870], FR, front, { light: 0.8, rimA: 0.5 }); spr('millHopF', -460, -750, 330, -160, hopperFront, { light: 0.8, rimA: 0.5 }); spr('millChute', -620, 840, 620, 1000, chute, { light: 0.6, rimA: 0.5 });
      MK.feedBelt(HM.FEED_Y, HM.FEED_X + 24, 1500, sim.feedRun); MK.stones(sim.parts, (p) => p.st === 4); for (const b of sim.rocks) if (b.y < HM.FEED_Y + 30 && b.x > HM.FEED_X - 20) drawRock(b, L, w);
      MK.mark(sim, P.t); spr('millPlate', 690, 1016, 880, 1124, (g) => MK.plate(g, 700, 1018, [sim.tier.name, '250 kW · 700 rpm', 'Grate 20–80 mm', '14.5 t'].map((t, i) => i ? t : t.toUpperCase())), 0); MK.lamp(sim, 645, 884);
    }
    return { near, dyn };
  })();
  MillBase.prototype.freeArt = () => MK.free();
  HammerMill.prototype.pileSizes = function () { const g = this.set.gap; return [g * 0.25, g * 0.6, g]; };
  HammerMill.prototype.near = function (g) { MillArt.near(g, this); };
  HammerMill.prototype.paint = function (P) { sweepSprites({ rocks: this.rocks.concat(this.fly, this.trap) }, P.dt); MK.fx(this); const [jx, jy] = MK.jolt(this); P.at(jx + (this.vib > 0.2 ? Math.sin(this.time * 47) * this.vib * 2.5 : 0), jy, 1, () => MK.lens(() => MillArt.dyn(this, P))); };
