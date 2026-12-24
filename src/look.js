'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   look.js — the "New" graphics (Settings · Graphics: Classic / New), "Cutaway".
   The game is a side section, so New makes that the picture: below the ground line you see a cut through the
   earth (road, subsoil, bedrock with strata), the crusher stands on a poured foundation with a pit for the belt,
   the rock behind is dark and cool and the light comes in from the sun's side.
   Only drawing: no positions, no collision shapes, no touch targets. render.js asks `Look.on` in a few places
   and calls in here; with Classic nothing in this file runs. Nearly all of it is painted into render.js's cached
   pictures (sky, quarry face, scene, machine layers, sprites, vignette), so a frame costs about the same.
   The choice is kept on the device (rc_look), never in the save.
   ============================================================ */
const Look = (() => {
  let on = false; try { on = localStorage.getItem('rc_look') === 'new'; } catch (e) { /* no storage: Classic */ }
  let K = null;                                                  // helpers of render.js (attach)
  const GY = 1130;                                               // the ground line, world units
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const WHITE = [255, 255, 255], NIGHT = [12, 16, 26];
  const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // a fixed number 0..1 for a cell of a grid: the ground looks the same every time it is painted
  const hash = (x, y, s = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 974634777)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const n1 = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i, 7, s), hash(i + 1, 7, s), u); };
  const poly = (g, pts) => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.closePath(); };
  const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of s) q.addColorStop(t, c); return q; };
  const rad = (g, x, y, r, ...s) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [t, c] of s) q.addColorStop(t, c); return q; };

  function attach(k) { K = k; }
  function set(v) { on = !!v; try { localStorage.setItem('rc_look', on ? 'new' : 'classic'); } catch (e) { /* ignore */ } }

  // ---------- tiles (made once, the first time New is shown) ----------
  // noise that repeats every `per` cells, so a tile has no seam
  const pn = (x, y, per, s, py = per) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = (a) => ((a % per) + per) % per, z = (a) => ((a % py) + py) % py;
    const a = hash(w(xi), z(yi), s), b = hash(w(xi + 1), z(yi), s), c = hash(w(xi), z(yi + 1), s), d = hash(w(xi + 1), z(yi + 1), s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const pfbm = (x, y, per, o, s, py = per) => { let r = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { r += a * pn(x, y, per, s + i, py); t += a; a *= 0.5; x *= 2; y *= 2; per *= 2; py *= 2; } return r / t; };
  const T = {}, P = {};
  function tile(name) { if (!T[name]) T[name] = MAKE[name](); return T[name]; }
  function pattern(g, name, m) { const p = P[name] || (P[name] = g.createPattern(tile(name), 'repeat')); p.setTransform(new DOMMatrix(m)); return p; }
  const pixels = (n, f) => { const c = K.off(n, n), g = c.getContext('2d'), id = g.createImageData(n, n), d = id.data, o = [0, 0, 0, 255]; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { f(x, y, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3]; } g.putImageData(id, 0, 0); return c; };
  // dark or light specks with an alpha: laid over any colour
  const MAKE = {
    // sawn rock: fine mottling, crystals, hairlines
    rock: () => { const c = pixels(256, (x, y, o) => { const f = pfbm(x / 32, y / 16, 8, 4, 3) - 0.5, h = hash(x, y, 9) - 0.5, v = f * 1.5 + h * 0.4; o[0] = o[1] = o[2] = v > 0 ? 255 : 0; o[3] = Math.min(90, Math.abs(v) * 110); }), g = c.getContext('2d');
      for (let i = 0; i < 260; i++) { const x = hash(i, 1, 4) * 256, y = hash(i, 2, 4) * 256, s = 0.8 + hash(i, 3, 4) * 1.8; g.fillStyle = hash(i, 4, 4) < 0.5 ? 'rgba(255,250,240,.35)' : 'rgba(0,0,0,.4)'; g.fillRect(x, y, s, s * 0.8); } return c; },
    // soil: warm crumbs
    soil: () => { const c = pixels(256, (x, y, o) => { const f = pfbm(x / 32, y / 32, 8, 4, 21) - 0.5, h = hash(x, y, 19) - 0.5, v = f * 1.3 + h * 0.6; const l = v > 0; o[0] = l ? 235 : 30; o[1] = l ? 200 : 18; o[2] = l ? 150 : 8; o[3] = Math.min(120, Math.abs(v) * 150); }), g = c.getContext('2d');
      for (let i = 0; i < 200; i++) { const x = hash(i, 1, 14) * 256, y = hash(i, 2, 14) * 256, r = 0.8 + Math.pow(hash(i, 3, 14), 3) * 5; blob(g, x, y, r, hash(i, 4, 14) < 0.6 ? [150, 134, 112] : [96, 78, 58], i); } return c; },
    // packed crushed stone of the road, 256 px = 256 world units
    gravel: () => { const n = 256, c = K.off(n, n), g = c.getContext('2d'); g.fillStyle = '#57524a'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 1500; i++) { const x = hash(i, 1, 31) * n, y = hash(i, 2, 31) * n, r = 2.5 + Math.pow(hash(i, 3, 31), 2.4) * 8, t = hash(i, 4, 31), col = mix([152, 145, 132], t < 0.5 ? [92, 86, 78] : [206, 198, 182], Math.abs(t - 0.5) * 1.5);
        for (const ox of [0, x < 20 ? n : x > n - 20 ? -n : 0]) for (const oy of [0, y < 20 ? n : y > n - 20 ? -n : 0]) blob(g, x + ox, y + oy, r, col, i); } return c; },
    // poured concrete, sawn through: stones in grey paste
    concrete: () => { const n = 256, c = pixels(n, (x, y, o) => { const f = pfbm(x / 32, y / 32, 8, 4, 41) - 0.5, h = hash(x, y, 43) - 0.5, v = f * 0.9 + h * 0.35; o[0] = o[1] = o[2] = v > 0 ? 255 : 0; o[3] = Math.min(70, Math.abs(v) * 100); }), g = c.getContext('2d');
      for (let i = 0; i < 240; i++) { const x = 6 + hash(i, 1, 44) * (n - 12), y = 6 + hash(i, 2, 44) * (n - 12), r = 1.4 + Math.pow(hash(i, 3, 44), 2) * 5, t = hash(i, 4, 44); g.globalAlpha = 0.5; blob(g, x, y, r, t < 0.4 ? [92, 90, 88] : t < 0.75 ? [186, 178, 164] : [140, 116, 96], i); } g.globalAlpha = 1; return c; }
  };
  // a small broken stone: shadow, body, lit top left
  function blob(g, x, y, r, col, s) {
    const n = 6, a0 = hash(s, 5, 3) * TAU, pts = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, q = r * (0.75 + hash(s, i + 6, 3) * 0.4); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.78]); }
    if (r > 1.6) { g.fillStyle = 'rgba(0,0,0,.42)'; poly(g, pts.map(([a, b]) => [a + r * 0.14, b + r * 0.28])); g.fill(); }
    g.fillStyle = rgb(col); poly(g, pts); g.fill();
    if (r > 2.4) { const m = [x + r * 0.1, y + r * 0.05]; g.fillStyle = 'rgba(255,246,228,.3)'; const up = pts.slice().sort((p, q) => (p[1] + p[0] * 0.5) - (q[1] + q[0] * 0.5)).slice(0, 3).sort((p, q) => p[0] - q[0]); poly(g, [...up, m]); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; const dn = pts.slice().sort((p, q) => (q[1] + q[0] * 0.5) - (p[1] + p[0] * 0.5)).slice(0, 3).sort((p, q) => p[0] - q[0]); poly(g, [...dn, m]); g.fill(); }
  }

  // ---------- light ----------
  // rk: how much harder the light models the stones; the shadows on them are deeper too
  function light(L) { return Object.assign(L, { rk: L.contrast < 0.5 ? 2.4 : 1.75, shadow: L.shadow * 1.6 + 0.06 }); }
  const isWinter = (w) => !!w && (w.kind === 'snow' || w.kind === 'frost'), isWet = (w) => !!w && w.wet > 0.5;
  // the sky's colours by weather and time: a cool top, a glow at the horizon
  function skyOf(w, L) {
    const am = L.lx < 0, k = w ? w.kind : 'sun';
    if (k === 'rain') return { top: [54, 66, 82], mid: [104, 118, 134], hor: [176, 182, 180], cl: [70, 80, 94], lit: [150, 160, 170], cover: 0.74, sun: 0 };
    if (k === 'overcast') return { top: [92, 110, 132], mid: [146, 160, 174], hor: [214, 208, 194], cl: [104, 116, 132], lit: [214, 218, 220], cover: 0.62, sun: 0.25 };
    if (k === 'snow') return { top: [104, 122, 146], mid: [160, 174, 190], hor: [222, 222, 220], cl: [128, 142, 162], lit: [226, 230, 236], cover: 0.6, sun: 0.2 };
    if (k === 'fog') return { top: [126, 142, 156], mid: [178, 188, 192], hor: [232, 222, 200], cl: [168, 178, 184], lit: [226, 226, 220], cover: 0.3, sun: 0.6 };
    if (k === 'frost' || k === 'clear') return am ? { top: [44, 92, 154], mid: [128, 172, 208], hor: [255, 214, 172], cl: [150, 158, 182], lit: [255, 236, 214], cover: 0.24, sun: 1 } : { top: [40, 88, 152], mid: [122, 168, 206], hor: [255, 208, 156], cl: [150, 150, 172], lit: [255, 230, 200], cover: 0.24, sun: 1 };
    return am ? { top: [38, 98, 164], mid: [118, 174, 212], hor: [246, 226, 198], cl: [142, 160, 188], lit: [255, 246, 230], cover: 0.36, sun: 1 } : { top: [34, 92, 162], mid: [112, 168, 212], hor: [248, 222, 186], cl: [146, 156, 180], lit: [255, 240, 214], cover: 0.4, sun: 1 };
  }
  function bg(save, weather, hour, k) {
    const W = K.W, H = K.H, L = K.lightAt(hour, weather), dk = K.darkness(hour, Career.month(save ? save.day : 1)), S = skyOf(weather, L), c = K.off(W * k, H * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    const hy = H * 0.52;                                          // about where the hills begin in "Show all"
    g.fillStyle = lin(g, 0, 0, 0, hy, [0, rgb(S.top)], [0.55, rgb(S.mid)], [1, rgb(S.hor)]); g.fillRect(0, 0, W, H);
    const sx = W / 2 + L.lx * 330, sy = H * 0.205;
    if (dk > 0.05) g.fillStyle = lin(g, 0, 0, 0, hy, [0, rgb([14, 24, 58], 0.5 * dk)], [0.7, rgb([30, 40, 84], 0.28 * dk)], [1, rgb([255, 160, 96], 0.25 * dk)]), g.fillRect(0, 0, W, H);
    else if (S.sun > 0) { g.fillStyle = rad(g, sx, sy, 520, [0, `rgba(255,244,220,${0.75 * S.sun})`], [0.12, `rgba(255,232,190,${0.42 * S.sun})`], [0.45, `rgba(255,214,160,${0.14 * S.sun})`], [1, 'rgba(255,214,160,0)']); g.fillRect(0, 0, W, H); }
    // clouds: noise seen flat from below, so they get thinner and closer towards the horizon; the side to the sun is lit
    const cw = 180, ch = Math.round(cw * hy / W), q = K.off(cw, ch), qg = q.getContext('2d'), id = qg.createImageData(cw, ch), d = id.data, N = K.makeNoise(31 + (save ? save.day : 0) * 7);
    const den = (x, y) => { const v = y / ch, z = 1 / (1.12 - v), u = (x / cw - 0.5) * z * 2.6, w = z * 2.1; return N.fbm(u + 20, w * 2.2 + 5, 5); };
    for (let y = 0, i = 0; y < ch; y++) for (let x = 0; x < cw; x++, i += 4) {
      const f = den(x, y), a = st(0.78 - S.cover * 0.55, 0.92 - S.cover * 0.42, f); if (a <= 0) continue;
      const li = clamp(0.55 + (f - den(x + L.lx * 5, y - 3)) * 5, 0, 1), cc = mix(S.cl, S.lit, li), v = y / ch, cc2 = mix(cc, S.hor, st(0.55, 1, v) * 0.7);
      d[i] = cc2[0]; d[i + 1] = cc2[1]; d[i + 2] = cc2[2]; d[i + 3] = 255 * a * 0.92 * (1 - st(0.8, 1, v));
    }
    qg.putImageData(id, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(q, 0, 0, W, hy);
    if (S.sun > 0.5 && dk <= 0.05) { g.fillStyle = rad(g, sx, sy, 60, [0, 'rgba(255,253,244,.95)'], [0.3, 'rgba(255,248,226,.8)'], [0.42, 'rgba(255,240,206,.25)'], [1, 'rgba(255,240,206,0)']); g.fillRect(sx - 60, sy - 60, 120, 120); }
    return c;
  }
  // hills behind the quarry, pixel by pixel: ridges with a sunny and a shaded side, paler and bluer the farther away
  function range(save, weather, L, k) {
    const RW = 1600, RH = 460, f = Math.min(k, 0.55), w = Math.round(RW * f), h = Math.round(RH * f), c = K.off(w, h), g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data, N = K.makeNoise(77), S = skyOf(weather, L), snowy = isWinter(weather);
    const month = Career.month(save ? save.day : 1), cold = snowy || month <= 3 || month >= 10, fog = weather.kind === 'fog' ? 0.55 : weather.kind === 'rain' ? 0.3 : 0;
    const R = [{ b: 250, a: 235, f: 2.1, s: 1.3, col: [96, 122, 164], hz: 0.42, sn: cold ? 175 : 110 }, { b: 330, a: 185, f: 3.2, s: 4.1, col: [70, 94, 126], hz: 0.24, sn: cold ? 232 : 150 }, { b: 410, a: 130, f: 4.4, s: 7.7, col: cold ? [92, 96, 94] : [62, 86, 74], hz: 0.1, sn: snowy ? 460 : 0 }];
    const tops = R.map(r => { const t = new Float32Array(w); for (let x = 0; x < w; x++) { const u = x / w; t[x] = r.b - r.a * (1.35 * Math.pow(N.fbm(u * r.f * 2 + r.s, r.s, 6), 1.5) + 0.2 * (1 - Math.abs(N.n2(u * r.f * 5, r.s + 1) * 2 - 1)) - 0.1); } return t; });
    const snow = R.map(r => { const a = new Float32Array(w); for (let x = 0; x < w; x++) a[x] = (N.fbm(x / f * 0.02, r.s + 2, 3) - 0.5) * 120; return a; }), lit = new Float32Array(w);
    for (let y = 0, i = 0; y < h; y++) { const Y = y / f; lit.fill(-1, 0, y & 1 ? 0 : w); for (let x = 0; x < w; x++, i += 4) {
      let r = null, tp = 0, rj = 0; for (let j = R.length - 1; j >= 0; j--) if (Y >= tops[j][x]) { r = R[j]; rj = j; tp = tops[j][x]; break; } if (!r) continue;
      const X = x / f, xl = x & ~1; let li = lit[xl]; if (li < 0) { const e = 0.018 * (1 + r.f * 0.25), q = (a, b) => { const v = N.fbm(a * e + r.s + b * 0.004, b * e * 1.05 + r.s, 4); return 1 - Math.abs(v * 2 - 1); };
      const sl = (q(X + 5, Y) - q(X - 5, Y)) * 5 * -L.lx; li = lit[xl] = clamp(0.5 + sl, 0, 1); }
      let cc = mix(mix(r.col, [40, 52, 84], 0.45), mix(r.col, [255, 226, 180], 0.35), li);
      const sn = st(18, -14, Y - r.sn + snow[rj][x] - (li - 0.5) * 20); if (sn > 0) cc = mix(cc, mix([148, 170, 206], [255, 246, 234], li), sn * 0.9);
      const hz = clamp(r.hz + fog + st(tp, r.b + 60, Y) * 0.3 , 0, 1); cc = mix(cc, mix([166, 190, 220], S.hor, st(tp, 440, Y)), Math.min(hz, 0.78)); cc = mix(cc, S.hor, st(400, 452, Y)); d[i] = cc[0]; d[i + 1] = cc[1]; d[i + 2] = cc[2]; d[i + 3] = 255;
    } }
    g.putImageData(id, 0, 0); return c;
  }

  // ---------- the quarry face ----------
  // Same size and scale as the Classic face (300 × 42 m, 8 px a metre; the berms are where the drill rig and the extra
  // lines stand), but with an outline: the high wall on the left steps down to the right and leaves the sky open.
  function* face(save, weather, dep, seed) {
    const ppm = 8, FW = 2400, FH = 336, c = K.off(FW, FH + 40), g = c.getContext('2d'), N = K.makeNoise(4242 + seed), id = g.createImageData(FW, FH), d = id.data;
    const rc = rockCol(dep), win = isWinter(weather), wet = isWet(weather);
    const B = [[1.5, 13], [14.5, 27], [28.5, 42]];
    // the plan of the wall: buttresses and bays. z: how far it stands out (m), sl: which way it turns
    const zig = (u, s) => { const p = 17, i = Math.floor(u / p), a = (i + hash(i, s, 5) * 0.55) * p, i2 = u < a ? i - 1 : i, a0 = (i2 + hash(i2, s, 5) * 0.55) * p, a1 = (i2 + 1 + hash(i2 + 1, s, 5) * 0.55) * p, z0 = hash(i2, s, 6) * (i2 & 1 ? 1 : 0.25) * 9, z1 = hash(i2 + 1, s, 6) * (i2 & 1 ? 0.25 : 1) * 9; return [z0 + (z1 - z0) * (u - a0) / (a1 - a0), (z1 - z0) / (a1 - a0)]; };
    const end1 = (v) => 127 + (v - 1.5) * 0.55 + (N.fbm(v * 0.5, 3, 3) - 0.5) * 7, end2 = (v) => 192 + (v - 14.5) * 0.6 + (N.fbm(v * 0.5, 8, 3) - 0.5) * 7, in2 = (v) => 250 - (v - 14.5) * 0.6 + (N.fbm(v * 0.5, 13, 3) - 0.5) * 6;
    let E1 = 0, E2 = 0, I2 = 0, X2 = 0, J2 = 0;             // the bench ends at this row, and 1.5 m further down
    const has = (i, u) => i === 0 ? u < E1 : i === 1 ? u < E2 || u > I2 : true, has2 = (i, u) => i === 1 ? u < X2 || u > J2 : true;
    const apr = [0, 1, 2].map(k => { const a = new Float32Array(FW); for (let x = 0; x < FW; x++) a[x] = 1.1 + 2.6 * N.fbm(x / ppm * 0.07, k * 5.5, 3); return a; }), ftA = new Float32Array(FW); for (let x = 0; x < FW; x++) ftA[x] = 5.2 + (N.fbm(x / ppm * 0.03, 21, 3) - 0.5) * 9;
    const sunC = mix(rc, [255, 214, 160], 0.34).map(v => v * 1.16), shC = mix(rc, [52, 66, 98], 0.62).map(v => v * 0.8);
    const Z = [0, 1, 2].map(i => { const a = new Float32Array(FW), s = new Float32Array(FW), t = new Float32Array(FW); for (let x = 0; x < FW; x++) { const u = x / ppm, q = zig(u, i + 1); a[x] = q[0]; s[x] = q[1]; t[x] = B[i][0] - (q[0] - 3) * 0.16 * (i ? 0.5 : 1) + (N.fbm(u * 0.35, i * 7.1, 3) - 0.5) * 1.1; } return { z: a, s, t }; });
    for (let y0 = 0; y0 < FH; y0 += 8) {
      for (let py = y0; py < y0 + 8; py++) { const v = (py + 0.5) / ppm; E1 = end1(v); E2 = end2(v); I2 = in2(v); X2 = end2(v + 1.5); J2 = in2(v + 1.5); let wob = 0; for (let px = 0; px < FW; px++) {
        const u = px / ppm, o = (py * FW + px) * 4; let k = -1, berm = -1;
        for (let i = 0; i < 3; i++) { const t0 = Z[i].t[px]; if (v >= t0 && v < B[i][1] && has(i, u)) { k = i; break; } if (i < 2 && v >= B[i][1] && v < Z[i + 1].t[px] && has2(i + 1, u)) { berm = i; break; } }
        if (k < 0 && berm < 0) {
          // open air: far off, the other side of the quarry, pale and blue in the haze, with a dark line of forest on it
          const ft = ftA[px], tr = ft - 0.5 - N.h(px >> 1, 5) * 0.9; if (v < tr) { d[o + 3] = 0; continue; }
          const q = (v - ft + (N.fbm(u * 0.05, 31, 2) - 0.5) * 3) / 8.5, fq = q - Math.floor(q), n = N.fbm(u * 0.16, v * 0.3 + Math.floor(q) * 9, 4); let c2 = v < ft + 0.5 ? [70, 92, 100] : fq < 0.1 && N.fbm(u * 0.1, Math.floor(q) * 5 + 2, 2) > 0.4 ? [178, 178, 178] : mix([98, 112, 138], [190, 178, 162], clamp(0.45 + (n - 0.5) * 2.4 - fq * 0.25, 0, 1));
          if (win && fq < 0.2) c2 = [222, 230, 240]; c2 = mix(c2, [176, 190, 208], 0.16 + 0.24 * st(18, 4, v)); d[o] = c2[0]; d[o + 1] = c2[1]; d[o + 2] = c2[2]; d[o + 3] = 255; continue;
        }
        if (!(px & 7) || !wob) wob = Math.round((N.fbm(v * 0.35, u * 0.05 + 40, 3) - 0.5) * 56 + (v - 14) * 1.6);
        const pz = clamp(px + wob, 0, FW - 1);
        let cc;
        if (berm >= 0) { const l = 0.92 + (N.fbm(u * 1.2, v * 3, 3) - 0.5) * 0.4 + (N.h(px, py) - 0.5) * 0.16; cc = mix(sunC, [214, 200, 174], 0.4).map(q => q * l); if (win) cc = mix(cc, [226, 234, 244], 0.8); }
        else {
          const t0 = Z[k].t[px], t1 = B[k][1], fv = (v - t0) / (t1 - t0), n2 = N.fbm(u * 0.5, v * 0.5 + k * 3, 3), nf = N.fbm(u * 1.7, v * 1.1, 2);
          // blocks between the joints, each turned a little its own way
          const wu = u + (n2 - 0.5) * 3, wv = v + (nf - 0.5) * 1.6, bi = Math.floor((wu + wv * 0.25) / 2.6), bj = Math.floor((wv - wu * 0.12) / 2.1), fu = (wu + wv * 0.25) / 2.6 - bi;
          let li = 0.52 + clamp(Z[k].s[pz] * 0.6, -0.34, 0.36) + (hash(bi, bj, k + 50) - 0.5) * 0.36 + (n2 - 0.5) * 0.7 + (nf - 0.5) * 0.35;
          const hu = u / 3.2 + n2 * 0.06, hx = hu - Math.floor(hu); if (hx < 0.09) li += (hx < 0.045 ? 0.16 : -0.2) * (N.h(Math.floor(hu), k) > 0.3 ? 1 : 0);          // drill-hole barrels
          if (fu < 0.05 && N.h(bi, bj + 9) > 0.4) li -= 0.35;
          li += (N.h(px, py * 3) - 0.5) * 0.12 - st(0.25, 0, fv) * -0.1 - fv * 0.12;
          // the end of a bench turns away from the morning sun
          const eu = k === 0 ? E1 - u : k === 1 && u < 220 ? E2 - u : 99; if (eu < 7) li = lerp(li, 0.12 + (nf - 0.5) * 0.4, st(7, 4.5, eu) * 0.85);
          const band = Math.sin(v * 1.5 + u * 0.09 + n2 * 5) * 0.5 + 0.5; cc = mix(shC, sunC, clamp(li, 0, 1.1)); cc = cc.map(q => q * (0.93 + band * 0.12));
          const sh = N.h(Math.floor(u / 1.9) * 13 + k, 77); if (sh > 0.88) cc = mix(cc, [150, 88, 48], clamp((1 - fv) * (sh - 0.88) * 6, 0, 0.55)); else if (sh < (wet ? 0.2 : 0.07)) cc = cc.map(q => q * (1 - fv * 0.35));
          const ap = apr[k][px] / (t1 - t0); if (fv > 1 - ap) { const q = N.h(px * 7 + 3, py * 11); cc = mix(mix(shC, sunC, 0.62 + (q - 0.5) * 0.7), cc, 0.15); }
          if (k === 2) { const q = 0.84 - 0.26 * st(0.05, 0.5, fv); cc = mix(cc, [40, 54, 84], 0.3).map(p => p * q); }                                              // the lowest wall lies in the shade: the plant stands out against it
          if (win && (fu < 0.09 || fv > 1 - ap * 0.7 || fv < 0.05) && N.h(px, py * 3) > 0.35) cc = mix(cc, [226, 234, 246], 0.85);
          if (fv < 0.035) cc = mix(cc, [255, 236, 204], 0.45);                                                                                                        // the crest catches the sun
        }
        const hz = 0.05 + (1 - v / 42) * 0.16; cc = mix(cc, [186, 200, 216], hz); d[o] = cc[0]; d[o + 1] = cc[1]; d[o + 2] = cc[2]; d[o + 3] = 255;
      } }
      yield;
    }
    g.putImageData(id, 0, 0);
    // the haul road up the lowest wall on the right
    { const m = ppm, x0 = 196 * m; g.fillStyle = 'rgba(20,24,36,.34)'; poly(g, [[x0 - 18 * m, FH], [x0 + 34 * m, 28.2 * m], [x0 + 46 * m, 28.2 * m], [x0 + 60 * m, FH]]); g.fill(); g.fillStyle = rgb(mix(sunC, [214, 200, 174], 0.4)); poly(g, [[x0 - 18 * m, FH], [x0 + 34 * m, 28 * m], [x0 + 39 * m, 28 * m], [x0 - 6 * m, FH]]); g.fill(); }
    // trees on the high rim
    for (let x = 0; x < 132 * ppm; x += 3 + N.r() * 7) { const u = x / ppm, big = N.fbm(u * 0.09, 3.3, 2); if (big < 0.42 || u > end1(1.5) - 1.5) { N.r(); continue; } const y = Z[0].t[Math.min(FW - 1, x | 0)] * ppm + 3, h = 10 + N.r() * 14; g.fillStyle = rgb(win ? mix([52, 66, 68], [220, 228, 236], N.r() * 0.45) : mix([22, 44, 36], [58, 82, 44], N.r())); g.beginPath(); g.moveTo(x - h * 0.24, y); g.lineTo(x, Math.max(0, y - h)); g.lineTo(x + h * 0.24, y); g.fill(); }
    yield;
    c.wall = yield* wallTile(rc, win); return c;
  }
  function rockCol(dep) { let c = [0, 0, 0], t = 0; for (const k in dep) { const m = MATS[k]; if (!m || m.steel || m.soil) continue; const q = mix(m.base, m.rind, 0.35); c = c.map((v, i) => v + q[i] * dep[k]); t += dep[k]; } return t ? c.map(v => v / t) : [150, 144, 134]; }
  // blasted rock seen close (the wall right behind the crusher): big broken planes, joints, drill barrels. Repeats.
  function* wallTile(rc, win) {
    // planes that stick out of the wall at different angles; at each spot the outermost one shows, so the edges between
    // them are straight and sharp, as in broken rock. A coarse set and a finer one, a little roughness, a few drill-hole pipes
    const n = 384, A = mix(rc, [46, 64, 104], 0.7).map(v => v * 0.36), Bc = mix(rc, [150, 172, 206], 0.45), wrap = (v) => v - n * Math.round(v / n);
    const set = (k, s) => { const a = []; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const tx = (hash(i, j, s + 2) - 0.5) * 1.5, ty = (hash(i, j, s + 3) - 0.62) * 1.5; a.push([(i + hash(i, j, s)) / k * n, (j + hash(i, j, s + 1)) / k * n, tx, ty, hash(i, j, s + 4) * n / k * 0.5, 0.44 - tx * 0.22 - ty * 0.3 + (hash(i, j, s + 5) - 0.5) * 0.2]); } return a; }, big = set(5, 61), small = set(11, 71), out = [0, 0], c = K.off(n, n), g2 = c.getContext('2d'), im = g2.createImageData(n, n), d = im.data;
    const top = (S, k, x, y) => { let h1 = -1e9, h2 = -1e9, c = null; const f = 1.5 * k / n, cx = Math.floor(x / n * k), cy = Math.floor(y / n * k); for (let j = cy - 2; j <= cy + 2; j++) for (let i = cx - 2; i <= cx + 2; i++) { const q = S[((j % k + k) % k) * k + (i % k + k) % k]; const dx = wrap(x - q[0]), dy = wrap(y - q[1]); const h = q[4] + q[2] * dx * 0.5 + q[3] * dy * 0.5 - (dx * dx + dy * dy) * f * 0.5; if (h > h1) { h2 = h1; h1 = h; c = q; } else if (h > h2) h2 = h; } out[0] = c[5]; out[1] = h1 - h2; };
    for (let y = 0; y < n; y++) { if (y % 24 === 23) yield; for (let x = 0; x < n; x++) {
      const f = pfbm(x / 24, y / 24, 16, 4, 79) - 0.5, g = pfbm(x / 48, y / 48, 8, 2, 83) - 0.5, X = x + f * 14, Y = y + g * 18; top(big, 5, X, Y); let li = out[0]; const e = out[1]; top(small, 11, X, Y); li = li * 0.72 + out[0] * 0.28;
      if (e < 3) li -= 0.2 * (1 - e / 3) * (g > -0.06 ? 1 : 0.2); else if (e < 7 && g > 0) li += 0.07; if (out[1] < 1.4) li -= 0.09;
      li += f * 0.3 + (hash(x, y, 93) - 0.5) * 0.05; const hx = (x + f * 8 + n) % 128; if (hx < 15 && g > 0.02) li += Math.sin(hx / 15 * TAU) * 0.13;
      const r = mix(A, Bc, clamp(li, 0, 1)), sn = win && (e < 5 && g > 0 || out[0] > 0.62) ? 0.6 : 0, o = (y * n + x) * 4; d[o] = lerp(r[0], 190, sn); d[o + 1] = lerp(r[1], 204, sn); d[o + 2] = lerp(r[2], 224, sn); d[o + 3] = 255;
    } }
    g2.putImageData(im, 0, 0); return c;
  }
  // sky and far scene are soft in the close-up (depth), but sharp in "Show all": the far picture's scale
  function farQ(C) { return C.Z < 0.25 ? 1 : 0.5; }
  function far(g, sim, weather, C, L, B) {
    const mm = sim.mmpx, Z = C.Z, gy = C.oy + Z * GY, sf = Z * 0.3 / mm, camMm = C.cx * mm, faceH = 42000 * sf, faceTop = gy - faceH - 4, S = skyOf(weather, L), lay = K.layers;
    const RW = 1600, RH = 460, rs = K.rangeScale(Z), fog = weather.kind === 'fog' ? 1 : weather.kind === 'rain' ? 0.45 : 0.2;
    // the wall steps down on the right, so the hills show behind it as well: they stand lower than in Classic
    if (B.range && faceTop > B.y0 - faceH) { const x = 360 - RW * rs / 2 - (camMm * 0.00001) % 200, y = faceTop + 12 - RH * rs; g.drawImage(lay.range, x, y + 14, RW * rs, RH * rs); g.fillStyle = rgb(S.hor); g.fillRect(B.x0, y + 13 + RH * rs, B.x1 - B.x0, Math.max(0, gy - y - RH * rs)); }
    if (B.face && faceTop < B.y1 + 10) {
      const x0 = 360 + (-150000 - camMm) * sf, fw = 300000 * sf, near = st(0.012, 0.045, sf), ft = Math.max(B.y0, faceTop), h = Math.max(0, gy - ft), wd = B.x1 - B.x0;
      for (let r = -1; r <= 1; r++) { const xx = x0 + r * fw; if (xx > B.x1 || xx + fw < B.x0) continue; g.drawImage(lay.face, 0, 0, 2400, 336, xx, faceTop, fw, faceH); }
      K.drawBenches(g, sim, C, sf, faceTop, B);
      const w3 = gy - 13.6 * 1000 * sf;                          // the top of the lowest wall
      // the crest of the lowest wall, broken unevenly; what is painted for the close-up stays under it
      const crest = []; if (near > 0) for (let x = B.x0; x <= B.x1 + 12; x += 12) { const u = (x - x0) / sf / 1000; crest.push([x, w3 + ((n1(u / 2.3, 161) - 0.5) * 1.3 + (n1(u / 0.6, 162) - 0.5) * 0.5) * 1000 * sf]); }
      if (near > 0) { g.save(); poly(g, [[B.x0, gy], ...crest, [B.x1 + 12, gy]]); g.clip(); }
      if (near > 0 && lay.face.wall) {
        const k = 6300 * sf / 384, pt = g.createPattern(lay.face.wall, 'repeat'); pt.setTransform(new DOMMatrix([k, 0, 0, k, x0, gy])); g.globalAlpha = near; g.fillStyle = pt; const y = Math.max(B.y0, w3 - 1500 * sf); if (y < gy) g.fillRect(B.x0, y, wd, gy - y); g.globalAlpha = 1;
      }
      // the sun rakes along the face from its side; the other side sinks into cool shade
      const warm = L.contrast * 0.2, sh = 0.34 * (0.5 + L.contrast * 0.5), s = L.lx < 0 ? 0 : 1;
      if (near > 0) {
        // right behind the machine: dark and cool, a shaft of light from the upper corner, dust in the air at the ground
        const y = Math.max(B.y0, w3 - 1500 * sf), hh = Math.max(0, gy - y);
        g.fillStyle = rgb([16, 25, 46], (0.36 + 0.1 * L.contrast) * near); g.fillRect(B.x0, y, wd, hh);
        g.fillStyle = lin(g, s ? 720 : 0, 0, s ? 0 : 720, 0, [0, 'rgba(14,20,34,0)'], [0.45, rgb([14, 20, 34], 0.22 * near)], [1, rgb([14, 20, 34], 0.42 * near)]); g.fillRect(B.x0, y, wd, hh);
        const a = (0.16 + 0.42 * L.contrast) * near * (1 - L.dark * 0.8), cx = s ? 760 : -40, cy = 40; g.fillStyle = rad(g, cx, cy, 700, [0, rgb([255, 214, 158], a)], [0.45, rgb([255, 196, 136], a * 0.3)], [1, 'rgba(255,190,130,0)']); g.fillRect(B.x0, y, wd, hh);
        g.fillStyle = lin(g, 0, gy - 420, 0, gy, [0, rgb(S.hor, 0)], [1, rgb(mix(S.hor, [150, 140, 126], 0.5), 0.2 * near)]); g.fillRect(B.x0, gy - 420, wd, 420); g.restore();
        g.strokeStyle = rgb([255, 232, 196], 0.55 * near); g.lineWidth = 3; g.beginPath(); crest.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke();
      }
      if (near < 1) { g.fillStyle = lin(g, s ? 720 : 0, 0, s ? 0 : 720, 0, [0, rgb([255, 214, 160], warm * 0.7 * (1 - near))], [0.5, 'rgba(120,120,120,0)'], [1, rgb([18, 26, 46], sh * 0.55 * (1 - near))]); const y = Math.max(ft, w3); g.fillRect(B.x0, y, wd, Math.max(0, gy - y)); }
      if (fog > 0.3) { g.fillStyle = lin(g, 0, ft, 0, gy, [0, rgb(S.hor, fog * 0.5 * (1 - near * 0.6))], [1, rgb(S.hor, fog * 0.26)]); g.fillRect(B.x0, ft, wd, h); }
    }
    return { faceTop, gy };
  }

  // ---------- the cut through the earth ----------
  // Everything is worked out in world units from fixed noise, so it stays in place at any zoom and pan. Strata, cracks and
  // stones come in sizes: each size fades in when it is big enough on the screen and out when it gets too big.
  const PAL = { road: [172, 162, 142], base: [116, 104, 88], soil: [128, 92, 60], soil2: [88, 62, 44] };
  // how deep the soil goes (world units below the ground): thin at the plant (it stands on rock), deeper away from it
  function soilD(x, mm) { const far_ = st(900, 4200, Math.abs(x - 330)), m = 1000 / mm; return 236 + (n1(x / 210, 3) - 0.5) * 70 + (n1(x / 57, 4) - 0.5) * 18 + far_ * m * (0.5 + 1.3 * n1(x / m / 7, 5)); }
  function* sizes(z, lo, hi) { for (let l = -3; l < 8; l++) { const s = Math.pow(3, l), px = s * z, a = Math.min(st(lo * 0.45, lo, px), 1 - st(hi, hi * 2.2, px)); if (a > 0.02) yield [l, s, a]; } }
  function ground(g, sim, weather, C, L, B) {
    const mm = sim.mmpx, Z = C.Z, M = 1000 / mm, x0 = (B.x0 - C.ox) / Z, x1 = (B.x1 - C.ox) / Z, yb = (B.y1 - C.oy) / Z, H = K.H; if (yb <= GY) return;
    const wet = isWet(weather), win = isWinter(weather), dep = sim.save ? Career.deposit(sim.save) : { gneis: 1 }, rc = rockCol(dep), dim = wet ? 0.8 : 1;
    const deep = mix(rc, [58, 66, 86], 0.58).map(v => v * 0.8 * dim), litR = mix(rc, [214, 190, 158], 0.3).map(v => v * dim), y0 = Math.max(GY, (B.y0 - C.oy) / Z), wd = x1 - x0;
    g.save(); g.beginPath(); g.rect(x0, GY, wd, yb - GY); g.clip();
    g.fillStyle = rgb(mix(deep, litR, 0.34)); g.fillRect(x0, GY, wd, yb - GY);
    // strata: tilted, gently folded beds, in metres so they run through the whole quarry floor
    const line = (S, x) => { const u = x / M; return GY + (S + u * 0.11 + (n1(u / 13, 81) - 0.5) * 2.4 + (n1(u / 4.1, 82) - 0.5) * 0.5) * M; }, step = 26 / Z, nx = Math.ceil(wd / step);
    for (const [l, s, a] of sizes(M * Z * 0.35, 14, 130)) { const th = 0.35 * s, u0 = Math.min(line(0, x0), line(0, x1)) - GY, S0 = Math.floor((-Math.max(u0, 0) / M - 3) / th) - 1, S1 = Math.ceil(((yb - GY) / M + Math.abs(wd / M) * 0.11 + 6 + Math.abs(x0 / M) * 0.11) / th);
      for (let i = S0; i < S1; i++) {
        const A = (i + hash(i, l, 91) * 0.6) * th, D = (i + 1 + hash(i + 1, l, 91) * 0.6) * th; if (Math.max(line(D, x0), line(D, x1)) + 3 * M < GY || Math.min(line(A, x0), line(A, x1)) - 3 * M > yb) continue;
        const t = hash(i, l, 92), col = t < 0.42 ? deep.map(v => v * 0.72) : t < 0.8 ? litR : mix(litR, [186, 128, 84], 0.45), up = [], dn = [];
        for (let j = 0; j <= nx; j++) { const x = x0 + j * step; up.push([x, line(A, x)]); dn.push([x, line(D, x)]); }
        g.fillStyle = rgb(col, (0.16 + hash(i, l, 93) * 0.3) * a); poly(g, up.concat(dn.reverse())); g.fill();
        g.lineWidth = 1.5 / Z; g.strokeStyle = `rgba(8,10,18,${0.42 * a})`; g.beginPath(); up.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
        g.lineWidth = 1.1 / Z; g.strokeStyle = `rgba(255,232,200,${0.16 * a})`; g.beginPath(); up.forEach(([x, y], j) => j ? g.lineTo(x, y + 1.6 / Z) : g.moveTo(x, y + 1.6 / Z)); g.stroke();
      } }
    // joints and cracks across the beds
    for (const [l, s, a] of sizes(Z, 70, 420)) { for (let j = Math.floor((y0 - GY) / s); j <= (yb - GY) / s; j++) for (let i = Math.floor(x0 / s) - 1; i <= x1 / s; i++) { if (hash(i, j, 101 + l) > 0.42) continue;
      let x = (i + hash(i, j, 102)) * s, y = GY + (j + hash(i, j, 103)) * s, an = 1.2 + hash(i, j, 104) * 0.7; const pts = [[x, y]]; for (let q = 0; q < 5; q++) { an += (hash(i * 7 + q, j, 105) - 0.5) * 1.1; x += Math.cos(an) * s * 0.16; y += Math.sin(an) * s * 0.16; pts.push([x, y]); }
      const w = s * (0.004 + hash(i, j, 106) * 0.01); g.lineJoin = 'round'; for (const [o, c] of [[w * 0.9, `rgba(255,228,190,${0.16 * a})`], [0, `rgba(6,8,14,${0.6 * a})`]]) { g.strokeStyle = c; g.lineWidth = Math.max(w, 1 / Z); g.beginPath(); pts.forEach(([p, q], k) => k ? g.lineTo(p + o, q + o * 0.4) : g.moveTo(p + o, q + o * 0.4)); g.stroke(); } } }
    grain(g, 'rock', Z, x0, GY, wd, yb - GY, 0.85);
    g.restore();
    // the soil on top, with a ragged floor, roots of darker earth and stones left in it
    const sx = Math.max(6 / Z, 14), pts = [[x0, GY]]; for (let x = x0; x <= x1 + sx; x += sx) pts.push([x, GY + soilD(x, mm)]); pts.push([x1 + sx, GY]);
    g.save(); poly(g, pts); g.fillStyle = lin(g, 0, GY + 50, 0, GY + 420, [0, rgb(PAL.soil.map(v => v * dim))], [1, rgb(PAL.soil2.map(v => v * dim))]); g.fill(); g.clip(); grain(g, 'soil', Z, x0, GY, wd, 4 * M + 400, 0.9);
    for (const [l, s, a] of sizes(Z, 44, 300)) for (let j = 0; j * s < 4 * M + 300 && GY + j * s < yb; j++) for (let i = Math.floor(x0 / s) - 1; i <= x1 / s + 1; i++) { const h = hash(i, j, 111 + l); if (h > 0.34) continue; g.globalAlpha = a; blob(g, (i + hash(i, j, 112)) * s, GY + 70 + (j + hash(i, j, 113)) * s, s * (0.07 + h * 0.42), mix(rc, h < 0.12 ? [92, 78, 66] : [186, 172, 150], 0.45).map(v => v * dim), i * 31 + j); } g.globalAlpha = 1;
    g.restore();
    g.lineWidth = Math.max(9, 2 / Z); g.strokeStyle = 'rgba(14,10,8,.35)'; g.beginPath(); pts.slice(1, -1).forEach(([x, y], i) => i ? g.lineTo(x, y + 3) : g.moveTo(x, y + 3)); g.stroke();
    // the road: coarse stone under, compacted gravel over it, a crisp lit edge on top
    const r1 = 84, r0 = 40, edge = (d, a, s) => { const q = [[x0, GY]]; for (let x = x0; x <= x1 + sx; x += sx) q.push([x, GY + d + (n1(x / 40, s) - 0.5) * a]); q.push([x1 + sx, GY]); return q; };
    poly(g, edge(r1, 16, 121)); g.fillStyle = rgb(PAL.base.map(v => v * dim)); g.fill(); if (Z * K.RS > 0.16) { g.fillStyle = pattern(g, 'gravel', [1, 0, 0, 1, 40, GY + 8]); g.globalAlpha = 0.9; g.fill(); g.fillStyle = 'rgba(40,28,18,.34)'; g.fill(); g.globalAlpha = 1; }
    poly(g, edge(r0, 8, 122)); g.fillStyle = rgb(PAL.road.map(v => v * dim)); g.fill(); if (Z * K.RS > 0.16) { g.fillStyle = pattern(g, 'gravel', [0.5, 0, 0, 0.42, 0, GY]); g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = lin(g, 0, GY, 0, GY + r1, [0, 'rgba(255,240,208,.32)'], [0.3, 'rgba(255,240,208,0)'], [1, 'rgba(20,12,6,.3)']); g.fillRect(x0, GY, wd, r1);
    ledges(g, sim, C, x0, x1, yb, M, rc, win, wet, dim);
    // it gets darker with depth, and away from the sun
    const sy = (v) => (v - C.oy) / Z, gyS = C.oy + GY * Z; g.fillStyle = lin(g, 0, sy(gyS + 30), 0, sy(Math.max(gyS + 420, H)), [0, 'rgba(10,12,22,0)'], [0.45, 'rgba(10,12,22,.3)'], [1, 'rgba(10,12,22,.78)']); g.fillRect(x0, GY, wd, yb - GY);
    const s = L.lx < 0, ax = (v) => (v - C.ox) / Z; g.fillStyle = lin(g, ax(s ? 0 : 720), 0, ax(s ? 720 : 0), 0, [0, rgb([255, 206, 146], 0.13 * L.contrast)], [0.5, 'rgba(0,0,0,0)'], [1, rgb([10, 14, 28], 0.26)]); g.fillRect(x0, GY, wd, yb - GY);
    // the edge itself
    const e = Math.max(5, 2.2 / Z); g.fillStyle = win ? '#f2f6fb' : wet ? '#a9a79f' : rgb([238, 224, 194]); g.fillRect(x0, GY - e * 0.4, wd, win ? e * 1.8 : e);
    if (wet && !win) { g.fillStyle = 'rgba(188,206,222,.75)'; for (let i = Math.floor(x0 / 900); i <= x1 / 900; i++) if (hash(i, 1, 131) < 0.6) g.fillRect((i + hash(i, 2, 131)) * 900, GY - e * 0.4, 160 + hash(i, 3, 131) * 260, e); }
  }
  // the grain keeps about the same size on the screen: its scale follows the zoom in steps of two
  function grain(g, name, Z, x, y, w, h, a) { const k = Math.pow(2, -Math.round(Math.log2(Z * K.RS))); g.fillStyle = pattern(g, name, [k, 0, 0, k, 0, GY]); g.globalAlpha = a; g.fillRect(x, y, w, h); g.globalAlpha = 1; }
  // in front of the plant the floor goes down in two steps: 4.8 m and 11.3 m lower, where the yard's buildings, loader,
  // second truck and grapple stand (render.js drawYardKit). The strata go on in the walls between.
  function ledges(g, sim, C, x0, x1, yb, M, rc, win, wet, dim) {
    const Z = C.Z, sx = Math.max(8 / Z, 20), top = win ? [226, 234, 244] : mix(PAL.road, rc, 0.25).map(v => v * 1.06 * dim);
    for (const [d, s] of [[4.8, 141], [11.3, 142]]) {
      const y = GY + d * M; if (y - M > yb) continue; const f = (x, a, q) => (n1(x / M / 2.3, s + q) - 0.5) * a * M;
      // rubble at the foot of the wall above, the floor (seen a little from above), its lit edge, the shadow under it
      g.fillStyle = lin(g, 0, y - 2.4 * M, 0, y - 0.3 * M, [0, 'rgba(8,10,18,0)'], [1, 'rgba(8,10,18,.42)']); g.fillRect(x0, y - 2.4 * M, x1 - x0, 2.1 * M);
      const a = [], b = []; for (let x = x0; x <= x1 + sx; x += sx) { a.push([x, y - 0.42 * M + f(x, 0.3, 0)]); b.push([x, y + 0.5 * M + f(x, 0.16, 5)]); }
      if (M * Z > 5) for (let i = Math.floor(x0 / M / 0.8); i <= x1 / M / 0.8; i++) { const h = hash(i, 1, s); if (h > 0.62) continue; blob(g, (i + hash(i, 2, s)) * 0.8 * M, y - 0.45 * M, M * (0.12 + h * 0.6), mix(rc, [120, 116, 116], 0.3).map(v => v * 0.86 * dim), i + s); }
      g.fillStyle = lin(g, 0, y - 0.5 * M, 0, y + 0.55 * M, [0, rgb(top.map(v => v * 0.6))], [0.25, rgb(top.map(v => v * 0.84))], [1, rgb(top)]); poly(g, a.concat(b.slice().reverse())); g.fill();
      g.fillStyle = lin(g, 0, y + 0.5 * M, 0, y + 2.1 * M, [0, 'rgba(6,8,16,.5)'], [1, 'rgba(6,8,16,0)']); poly(g, b.concat([[x1 + sx, y + 2.1 * M], [x0, y + 2.1 * M]])); g.fill();
      g.strokeStyle = win ? '#ffffff' : 'rgba(255,238,206,.9)'; g.lineWidth = Math.max(0.05 * M, 1.6 / Z); g.beginPath(); b.forEach(([x, q], i) => i ? g.lineTo(x, q) : g.moveTo(x, q)); g.stroke();
    }
  }

  // ---------- foundation ----------
  // concrete sawn through: grey paste with stones, a pale cut edge, the ends of the bars along it
  function cutConcrete(g, pts, bars = true, big = true) {
    poly(g, pts); let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    g.save(); g.fillStyle = lin(g, 0, y0, 0, y1, [0, '#b9b3a6'], [1, '#8b867d']); g.fill(); g.clip();
    if (big) { g.fillStyle = pattern(g, 'concrete', [0.8, 0, 0, 0.8, 0, 0]); g.fill(); }
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(244,236,218,.75)'; g.lineWidth = 7; poly(g, pts); g.stroke(); g.restore();
    poly(g, pts); g.strokeStyle = 'rgba(18,18,22,.75)'; g.lineWidth = 2.5; g.stroke();
    if (!bars) return;
    let ar = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; ar += p[0] * q[1] - q[0] * p[1]; }); const sg = ar > 0 ? 1 : -1;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 70) continue; const nx = -dy / l * sg, ny = dx / l * sg, n = Math.round((l - 36) / 44);
      for (let k = 0; k <= n; k++) { const t = (18 + (l - 36) * k / Math.max(1, n)) / l, x = a[0] + dx * t + nx * 17, y = a[1] + dy * t + ny * 17; g.fillStyle = '#2a1c16'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.fillStyle = '#a5603a'; g.beginPath(); g.arc(x - 0.6, y - 0.6, 3.4, 0, TAU); g.fill(); } }
  }
  // cast concrete seen from the front: board marks, pour joints, tie holes, damp foot, a lit top edge
  function castConcrete(g, pts, x0, y0, x1, y1) {
    g.save(); poly(g, pts); g.fillStyle = lin(g, 0, y0, 0, y1, [0, '#918d86'], [0.5, '#6f6d6b'], [1, '#4c4b4d']); g.fill(); g.clip(); g.fillStyle = pattern(g, 'concrete', [1.6, 0, 0, 1.6, 0, 0]); g.globalAlpha = 0.45; g.fill(); g.globalAlpha = 1;
    for (let y = y0 + 146; y < y1 - 20; y += 146) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x0, y, x1 - x0, 3); g.fillStyle = 'rgba(255,248,232,.14)'; g.fillRect(x0, y + 3, x1 - x0, 2.5); }
    for (let x = Math.ceil(x0 / 172) * 172 - 40; x < x1; x += 172) { g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(x, y0, 2.5, y1 - y0); for (let y = y0 + 73; y < y1; y += 146) { g.fillStyle = 'rgba(14,14,18,.6)'; g.beginPath(); g.arc(x + 86, y, 6, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(x + 86, y + 1.5, 6, 0.3, 2.8); g.stroke(); } }
    g.fillStyle = lin(g, 0, y1 - 130, 0, y1, [0, 'rgba(40,30,22,0)'], [1, 'rgba(40,30,22,.45)']); g.fillRect(x0, y1 - 130, x1 - x0, 130);
    g.fillStyle = 'rgba(255,242,214,.55)'; g.fillRect(x0, y0, x1 - x0, 6); g.fillStyle = lin(g, 0, y0 + 6, 0, y0 + 50, [0, 'rgba(255,242,214,.16)'], [1, 'rgba(255,242,214,0)']); g.fillRect(x0, y0 + 6, x1 - x0, 44); g.restore();
  }
  function anchor(g, x, y0, y1) { g.fillStyle = '#1b1c20'; g.fillRect(x - 5, y0, 10, y1 - y0); g.fillStyle = '#a9adb2'; g.fillRect(x - 3, y0, 3.5, y1 - y0); g.fillStyle = '#1b1c20'; g.fillRect(x - 18, y1 - 4, 36, 10); g.fillStyle = '#7d8187'; g.fillRect(x - 16, y1 - 2, 32, 5); }
  // the pit under the crusher, the ramp down which the belt leaves it, and the concrete round them
  const TR = [30, 1262, -314, GY];                               // the trench floor: from the pit up to the ground on the left, along the belt
  function foundation(g, sim) {
    const inside = [[TR[2], GY], [TR[0], TR[1]], [640, TR[1]], [640, 1080], [40, 1080], [40, GY]];
    // the earth beside the concrete is dug out and filled again: a dark, loose rim
    g.strokeStyle = 'rgba(40,26,16,.5)'; g.lineWidth = 34; g.lineJoin = 'round'; g.beginPath(); g.moveTo(TR[2] - 60, GY + 20); g.lineTo(18, 1326); g.lineTo(770, 1326); g.lineTo(770, GY + 20); g.stroke();
    poly(g, inside); g.fillStyle = lin(g, 0, 1080, 0, 1262, [0, '#17181c'], [0.4, '#2c2b2c'], [1, '#3b3835']); g.fill();
    g.save(); g.clip(); g.fillStyle = pattern(g, 'concrete', [1.5, 0, 0, 1.5, 0, 0]); g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-320, 1196, 960, 2.5); for (const x of [180, 350, 520]) g.fillRect(x, 1080, 2.5, 190);
    // a lamp on the back wall of the pit, so the product on the belt can be seen
    g.fillStyle = rad(g, 330, 1140, 330, [0, 'rgba(255,206,128,.5)'], [0.3, 'rgba(255,190,110,.24)'], [1, 'rgba(255,180,100,0)']); g.fillRect(-100, 1080, 760, 190);
    g.fillStyle = lin(g, 540, 0, 640, 0, [0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']); g.fillRect(540, 1080, 100, 190); g.fillStyle = 'rgba(150,140,124,.8)'; g.fillRect(-320, 1256, 960, 8);          // fines on the floor
    g.restore();
    cutConcrete(g, [[TR[2], GY], [TR[0], TR[1]], [640, TR[1]], [640, 1094], [770, 1094], [770, 1326], [16, 1326], [TR[2] - 92, 1168], [TR[2] - 92, GY]]);
    // the second footing carries the back of the frame
    cutConcrete(g, [[972, 1094], [1104, 1094], [1104, 1226], [1150, 1226], [1150, 1270], [926, 1270], [926, 1226], [972, 1226]]);
    g.fillStyle = lin(g, 0, 1086, 0, GY, [0, 'rgba(4,5,10,.85)'], [1, 'rgba(4,5,10,.4)']); g.fillRect(770, 1086, 202, GY - 1086);
    for (const x of [674, 736, 1004, 1072]) anchor(g, x, 1086, 1208);
    // drain under the slab
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(16, 1326, 754, 7);
  }

  // ---------- the scene round the machine (cached) ----------
  function scene(g, sim, weather, C, sx, sy, k) {
    const mm = sim.mmpx, G = Machine.G, Z = C.Z, L = light(K.lightAt(K.view.hour, weather)), m = (x) => x / mm, up = sim.up; g.setTransform(k * Z, 0, 0, k * Z, C.ox * k + sx, C.oy * k + sy);
    // the part of the board this picture covers (a cache plane has a margin)
    const mg = sx > 1 ? K.PM : 0, B = { x0: -mg, x1: 720 + mg, y0: -mg, y1: K.H + mg };
    ground(g, sim, weather, C, L, B); K.yardKit(g, sim, weather, C);
    foundation(g, sim);
    // platform legs and the long plinth
    for (const x of [-700, -380, -90]) { g.fillStyle = '#23262b'; g.fillRect(x, G.PLAT_L + 18, 18, 690 - G.PLAT_L - 18); g.fillStyle = 'rgba(200,214,232,.4)'; g.fillRect(x + (L.lx < 0 ? 0 : 14), G.PLAT_L + 18, 4, 690 - G.PLAT_L - 18); }
    castConcrete(g, [[-700, 690], [2, 690], [2, GY], [-314, GY], [-700, GY]], -700, 690, 2, GY);
    motor(g);
    g.fillStyle = lin(g, 0, GY - 90, 0, GY - 20, [0, 'rgba(6,6,10,0)'], [1, 'rgba(6,6,10,.4)']); g.fillRect(-700, GY - 90, 702, 90); g.fillStyle = lin(g, 0, GY - 20, 0, GY, [0, '#8b939b'], [0.2, '#4b525a'], [0.8, '#30353b'], [1, '#14161a']); g.fillRect(-330, GY - 20, 332, 20);
    g.drawImage(K.layers.ext, 690, 252, 420, G.BOT + 50 - 242);
    // soft contact shadows of the things on the yard, then the things
    g.fillStyle = 'rgba(10,8,8,.34)'; g.fillRect(1170, GY - 2, m(3600), 7);
    K.drawRefs(g, sim);
    if (up.lights) for (let i = 0; i < 2; i++) { const l = K.lampPos(sim, i), b = i === 0 ? G.PLAT_L : GY; g.fillStyle = '#3b4047'; g.fillRect(l.x - 9, l.y, 18, b - l.y); g.fillStyle = 'rgba(220,230,244,.45)'; g.fillRect(l.x - 9, l.y, 4, b - l.y); g.fillStyle = '#23262b'; g.fillRect(l.x - 42, l.y - 28, 84, 34); g.fillStyle = '#fff1c8'; g.fillRect(l.x - 35, l.y - 21, 31, 20); g.fillRect(l.x + 4, l.y - 21, 31, 20); g.fillStyle = '#3b4047'; g.fillRect(l.x - 60, b - 14, 120, 14); }
    ramp(g, sim, weather, L); stackerArt(g, sim, Z);
  }
  // the tipping ramp: fill laid in layers behind a wall of concrete blocks, a gravel road on top
  function ramp(g, sim, weather, L) {
    const F = Machine.G.FEED, mm = sim.mmpx, rY = sim.trGeom().rampY, xA = F.x1 + 30, xB = F.x1 + 12000 / mm, xC = xB + 9000 / mm, h = GY - rY, q = [[xA, GY], [xA, rY], [xB, rY], [xC, GY]], M = 1000 / mm;
    g.save(); poly(g, q); g.fillStyle = lin(g, 0, rY, 0, GY, [0, '#9a7d58'], [1, '#5a4430']); g.fill(); g.clip(); g.fillStyle = pattern(g, 'soil', [2, 0, 0, 2, 0, 0]); g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1;
    const n = Math.max(2, Math.round(h / M / 0.45)); for (let i = 1; i < n; i++) { g.fillStyle = i & 1 ? 'rgba(20,12,8,.2)' : 'rgba(255,220,170,.1)'; g.fillRect(xA, rY + h * i / n, xC - xA, h / n); g.fillStyle = 'rgba(20,12,8,.35)'; g.fillRect(xA, rY + h * i / n, xC - xA, Math.max(2, h * 0.008)); }
    for (let i = 0; i < 70; i++) blob(g, xA + hash(i, 1, 151) * (xC - xA), rY + (0.12 + hash(i, 2, 151) * 0.86) * h, M * (0.04 + hash(i, 3, 151) * 0.14), hash(i, 4, 151) < 0.5 ? [150, 138, 120] : [104, 88, 70], i); g.restore();
    const e = Math.max(10, 0.16 * M), win = isWinter(weather); g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = '#6e6558'; g.lineWidth = e; g.beginPath(); g.moveTo(xA, rY + e / 2); g.lineTo(xB, rY + e / 2); g.lineTo(xC, GY); g.stroke(); g.strokeStyle = win ? '#f2f6fb' : '#eadcbc'; g.lineWidth = e * 0.45; g.beginPath(); g.moveTo(xA, rY + e * 0.2); g.lineTo(xB, rY + e * 0.2); g.lineTo(xC, GY); g.stroke();
    // block wall at the hopper
    const bw = Math.max(44, 0.5 * M), bh = Math.max(40, h / Math.max(2, Math.round(h / (0.6 * M)))); for (let y = GY, r = 0; y > rY + 2; y -= bh, r++) { const y1 = Math.max(rY - 8, y - bh); g.fillStyle = lin(g, 0, y1, 0, y, [0, '#b5afa2'], [1, '#77736c']); g.fillRect(xA - 12, y1, bw, y - y1); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(xA - 12, y - 3, bw, 3); g.fillStyle = 'rgba(255,246,226,.4)'; g.fillRect(xA - 12, y1, bw, 3); }
    g.fillStyle = 'rgba(6,6,10,.3)'; g.fillRect(xA - 12 + bw, rY + e, 10, h - e);
    g.fillStyle = '#e9b11c'; g.fillRect(xA + 40, rY - 30, 160, 30); g.fillStyle = '#1b1b1b'; for (let i = 0; i < 4; i++) g.fillRect(xA + 52 + i * 40, rY - 30, 18, 30); void L;
  }
  // the stacker: a lattice frame on braced legs instead of two flat lines
  function stackerArt(g, sim, Z) {
    const s = sim.stacker(), mm = sim.mmpx, P0 = s.p0, P1 = s.head, ux = -s.dir.x, uy = -s.dir.y, at = (t, d) => [P0.x + (P1.x - P0.x) * t, P0.y + (P1.y - P0.y) * t + Math.min(d, 34 + t * s.L * 0.1)], h = Math.max(46, 420 / mm), n = Math.round(s.L / h), ln = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }; void ux; void uy;
    g.lineCap = 'round';
    const u = (w, px) => Math.max(w, px / Z);                    // thin parts keep at least px units on the screen, so the frame reads in "Show all"
    for (const t of [0.3, 0.6, 0.9]) { const q = at(t, h), w = 40 + (GY - q[1]) * 0.15; if (GY - q[1] < 30) continue; for (const o of [-1, 1]) { g.strokeStyle = '#1f2328'; g.lineWidth = u(17, 1.7); ln(q, [q[0] + o * w, GY - 6]); g.strokeStyle = '#98a2ac'; g.lineWidth = u(9, 0.8); ln(q, [q[0] + o * w, GY - 6]); } const yb = lerp(q[1], GY, 0.55); g.strokeStyle = '#6b737c'; g.lineWidth = u(8, 0.7); ln([q[0] - w * 0.55, yb], [q[0] + w * 0.55, yb]); g.fillStyle = '#8d877b'; g.fillRect(q[0] - w - 40, GY - 14, w * 2 + 80, 16); g.fillStyle = 'rgba(255,246,226,.5)'; g.fillRect(q[0] - w - 40, GY - 14, w * 2 + 80, 4); }
    g.strokeStyle = '#5d666f'; g.lineWidth = u(6, 0.5); g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= n; i++) { const p = at(i / n, i & 1 ? h : 16); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
    for (const [d, w, c] of [[h, 15, '#1f2328'], [h - 2, 8, '#a4aeb8'], [20, 19, '#1f2328'], [17, 10, '#bcc5ce']]) { g.strokeStyle = c; g.lineWidth = u(w, w * 0.1); ln(at(0.03, d), at(1, d)); }
    g.strokeStyle = '#121316'; g.lineWidth = 14; ln([P0.x, P0.y], [P1.x, P1.y]);
    for (let t = 0.02; t < 1; t += 1200 / mm / s.L) { const p = at(t, 13); g.fillStyle = '#5d656d'; g.beginPath(); g.arc(p[0], p[1], 9, 0, TAU); g.fill(); }
    for (const [p, r] of [[P1, 28], [P0, 24]]) { g.fillStyle = '#15171a'; g.beginPath(); g.arc(p.x, p.y + 6, r, 0, TAU); g.fill(); g.fillStyle = '#7b848d'; g.beginPath(); g.arc(p.x, p.y + 6, r * 0.62, 0, TAU); g.fill(); g.fillStyle = '#23272c'; g.beginPath(); g.arc(p.x, p.y + 6, r * 0.22, 0, TAU); g.fill(); }
    g.lineCap = 'butt';
  }

  // ---------- the machine ----------
  // stronger, cleaner paint than Classic: a broad reflection, dust at the foot, run-off, chips down to primer and steel
  const rich = (c) => { const m = (c[0] + c[1] + c[2]) / 3; return c.map(v => clamp(m + (v - m) * 1.4 + 3, 0, 255)); };
  function painted(g, pts, paint, lit, rust) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0, p = rich(paint); let q = 0; const r = () => hash(q++, x0 | 0, y0 | 0);
    g.save(); poly(g, pts); g.fillStyle = lin(g, x0, y0, x0 + w * 0.25, y1, [0, rgb(mix(p, [255, 244, 222], 0.3 * lit))], [0.35, rgb(p)], [1, rgb(mix(p, NIGHT, 0.52))]); g.fill(); g.clip();
    g.fillStyle = lin(g, x0, y0 + h * 0.1, x0 + w * 0.7, y0 + h * 0.6, [0, 'rgba(255,250,236,0)'], [0.42, `rgba(255,250,236,${0.13 * lit})`], [0.5, `rgba(255,250,236,${0.05 * lit})`], [1, 'rgba(255,250,236,0)']); g.fillRect(x0, y0, w, h);
    g.fillStyle = K.pat('noise'); g.globalAlpha = 0.6; g.fillRect(x0, y0, w, h); g.globalAlpha = 1;
    if (rust > 0) { g.globalAlpha = Math.min(0.85, rust * 1.3); g.fillStyle = K.pat('rust'); g.fillRect(x0, y0, w, h); g.globalAlpha = 1; }
    for (let i = 0; i < w / 34; i++) { const x = x0 + r() * w, y = y0 + r() * h * 0.7, l = 40 + r() * 170, c = r() < 0.4 ? [116, 56, 24] : [14, 14, 18], a = 0.14 + rust * 0.3; g.fillStyle = lin(g, 0, y, 0, y + l, [0, rgb(c, a)], [1, rgb(c, 0)]); g.fillRect(x, y, 2 + r() * 5, l); }
    g.fillStyle = lin(g, 0, y1 - h * 0.28, 0, y1, [0, 'rgba(150,128,98,0)'], [1, 'rgba(150,128,98,.38)']); g.fillRect(x0, y0, w, h); g.restore();
    let ar = 0; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; ar += a[0] * b[1] - b[0] * a[1]; }); const sg = ar > 0 ? 1 : -1;
    for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l * sg, ny = -(bx - ax) / l * sg, li = -nx * 0.55 - ny * 0.85;
      g.strokeStyle = li > 0 ? `rgba(255,240,208,${0.75 * li})` : `rgba(4,6,14,${-0.6 * li})`; g.lineWidth = li > 0 ? 4 : 7; g.beginPath(); g.moveTo(ax - nx * 3, ay - ny * 3); g.lineTo(bx - nx * 3, by - ny * 3); g.stroke();
      for (let k = 0; k < l / 34; k++) { if (r() > 0.4 + rust) continue; const t = r(), cw = 2 + r() * 7, px = ax + (bx - ax) * t - nx * 4, py = ay + (by - ay) * t - ny * 4, an = Math.atan2(by - ay, bx - ax); g.fillStyle = 'rgba(96,44,28,.8)'; g.beginPath(); g.ellipse(px, py, cw + 1.6, cw * 0.5 + 1.4, an, 0, TAU); g.fill(); g.fillStyle = 'rgba(196,200,204,.85)'; g.beginPath(); g.ellipse(px, py, cw, cw * 0.42, an, 0, TAU); g.fill(); } }
    poly(g, pts); g.strokeStyle = 'rgba(6,8,14,.8)'; g.lineWidth = 2; g.stroke();
  }
  // the crusher frame, right of the fixed jaw: painted as one piece for both cached layers, so there is no seam
  function frameArt(g, sim) {
    const G = Machine.G, x0 = G.FX + 34, y1 = G.BOT + 50, paint = sim.tier.paint[0], p = rich(paint); painted(g, [[x0, 262], [1100, 262], [1100, y1], [x0, y1]], paint, 1, sim.tier.rust);
    // ribs: a flange that catches the light, its shadow on the plate under it
    for (let y = 420; y < G.BOT - 40; y += 150) { g.fillStyle = lin(g, 0, y + 14, 0, y + 52, [0, 'rgba(4,6,14,.5)'], [1, 'rgba(4,6,14,0)']); g.fillRect(x0 + 28, y + 14, 1096 - x0 - 28, 38); g.fillStyle = rgb(mix(p, [255, 242, 214], 0.42)); g.fillRect(x0 + 28, y - 5, 1096 - x0 - 28, 6); g.fillStyle = rgb(mix(p, NIGHT, 0.3)); g.fillRect(x0 + 28, y + 1, 1096 - x0 - 28, 14); }
    for (const x of [860]) { g.fillStyle = lin(g, x + 16, 0, x + 48, 0, [0, 'rgba(4,6,14,.42)'], [1, 'rgba(4,6,14,0)']); g.fillRect(x + 16, 268, 32, y1 - 300); g.fillStyle = rgb(mix(p, NIGHT, 0.18)); g.fillRect(x, 268, 17, y1 - 300); g.fillStyle = rgb(mix(p, [255, 242, 214], 0.4)); g.fillRect(x - 3, 268, 5, y1 - 300); }
    // the foot: a thick flange on the concrete, nuts on the anchor bolts
    g.fillStyle = lin(g, 0, y1 - 26, 0, y1, [0, rgb(mix(p, [255, 242, 214], 0.35))], [0.25, rgb(mix(p, NIGHT, 0.2))], [1, rgb(mix(p, NIGHT, 0.55))]); g.fillRect(x0, y1 - 26, 1100 - x0, 26); g.fillStyle = 'rgba(4,6,14,.6)'; g.fillRect(x0, y1 - 2, 1100 - x0, 2);
    for (const x of [674, 736, 1004, 1072]) { g.fillStyle = '#17181b'; g.fillRect(x - 15, y1 - 32, 30, 7); g.fillStyle = '#8d9298'; g.fillRect(x - 11, y1 - 46, 22, 15); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - 11, y1 - 46, 6, 15); g.fillStyle = '#5a5e63'; g.fillRect(x - 5, y1 - 54, 10, 9); }
    // the casting is sawn through beside the jaw: the cut is painted red, as on a cutaway model
    g.save(); g.beginPath(); g.rect(x0, 262, 26, y1 - 262); g.clip(); g.fillStyle = lin(g, 0, 262, 0, y1, [0, '#b4452e'], [1, '#6e261c']); g.fillRect(x0, 262, 26, y1 - 262); g.strokeStyle = 'rgba(20,4,2,.42)'; g.lineWidth = 3; for (let y = 230; y < y1 + 40; y += 13) { g.beginPath(); g.moveTo(x0 - 4, y); g.lineTo(x0 + 34, y - 38); g.stroke(); } g.fillStyle = 'rgba(255,214,180,.5)'; g.fillRect(x0, 262, 2.5, y1 - 262); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0 + 23, 262, 3, y1 - 262); g.restore();
    for (let y = 330; y < G.BOT - 20; y += 110) { g.fillStyle = 'rgba(4,6,14,.4)'; g.beginPath(); g.arc(x0 + 48, y + 5, 14, 0, TAU); g.fill(); K.bolt(g, x0 + 46, y, 10); }
  }
  // the motor on its rails (part of it sticks out to the left of the cached machine picture, so the scene has it as well)
  function motor(g) {
    g.fillStyle = '#1d1f23'; g.fillRect(-62, 950, 186, 12); g.fillStyle = 'rgba(210,220,232,.35)'; g.fillRect(-62, 950, 186, 3); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(-56, 962, 174, 16);
    g.fillStyle = '#17191c'; for (const x of [-36, 62]) g.fillRect(x, 940, 20, 12);
    g.fillStyle = lin(g, 0, 860, 0, 950, [0, '#7fb0dc'], [0.22, '#4a80b2'], [0.6, '#2f5f8c'], [1, '#152f4a']); g.fillRect(-46, 862, 140, 84); g.fillStyle = 'rgba(0,8,20,.42)'; for (let x = -40; x < 90; x += 9) g.fillRect(x, 868, 3.5, 74); g.fillStyle = 'rgba(255,248,230,.5)'; g.fillRect(-46, 862, 140, 3);
    g.fillStyle = '#24272b'; g.beginPath(); g.arc(28, 905, 26, 0, TAU); g.fill(); g.strokeStyle = 'rgba(214,226,240,.4)'; g.lineWidth = 2.5; g.beginPath(); g.arc(28, 905, 24, 3.4, 5.6); g.stroke(); g.fillStyle = '#0f1012'; g.beginPath(); g.arc(28, 905, 8, 0, TAU); g.fill(); g.fillStyle = '#e2d9c2'; g.fillRect(64, 874, 22, 14);
  }
  // what is behind the jaws: the plinth with the motor, the far side plate (dark and cool, so the stones stand out), the belt's frame
  function back(g, sim) {
    const G = Machine.G, T_ = sim.tier;
    castConcrete(g, [[-10, 690], [120, 690], [270, G.BOT + 40], [270, GY], [-10, GY]], -10, 690, 270, GY);
    if (sim.up.mobile) { g.fillStyle = '#1b1c20'; g.fillRect(50, 1080, 590, 50); }
    // a steel beam carries the plinth over the pit
    g.fillStyle = lin(g, 0, GY - 90, 0, GY - 20, [0, 'rgba(6,6,10,0)'], [1, 'rgba(6,6,10,.4)']); g.fillRect(-10, GY - 90, 280, 70); g.fillStyle = lin(g, 0, GY - 20, 0, GY, [0, '#8b939b'], [0.2, '#4b525a'], [0.8, '#30353b'], [1, '#14161a']); g.fillRect(-10, GY - 20, 282, 20);
    motor(g);
    K.drawPlinthKit(g, sim);
    // the far side plate of the chamber
    painted(g, [[60, 270], [G.FX + 60, 270], [G.FX + 60, G.BOT + 40], [250, G.BOT + 40]], [34, 44, 60], 0.3, 0.05);
    for (let y = 330; y < G.BOT; y += 120) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(120, y, G.FX - 60, 4); g.fillStyle = 'rgba(190,210,236,.12)'; g.fillRect(120, y + 4, G.FX - 60, 2); }
    for (let y = 350; y < G.BOT; y += 120) for (let x = 170; x < G.FX; x += 110) K.bolt(g, x, y, 5);
    g.save(); poly(g, [[60, 270], [G.FX + 60, 270], [G.FX + 60, G.BOT + 40], [250, G.BOT + 40]]); g.clip();
    g.fillStyle = rad(g, 290, 250, 560, [0, 'rgba(255,220,168,.12)'], [0.5, 'rgba(255,206,150,.04)'], [1, 'rgba(255,206,150,0)']); g.fillRect(60, 262, G.FX, 830);
    g.fillStyle = lin(g, 0, G.TOP + 60, 0, G.BOT, [0, 'rgba(6,8,16,0)'], [0.6, 'rgba(6,8,16,.42)'], [1, 'rgba(6,8,16,.66)']); g.fillRect(60, G.TOP, G.FX, G.BOT - G.TOP + 40); g.restore();
    // the belt's frame on its legs in the pit
    for (let x = G.BELT_X0 + 30; x < G.BELT_X1 + 30; x += 92) { g.fillStyle = '#15171a'; g.fillRect(x, G.BELT_Y + 44, 14, 28); g.fillStyle = 'rgba(255,206,140,.3)'; g.fillRect(x, G.BELT_Y + 44, 4, 28); }
    g.fillStyle = lin(g, 0, G.BELT_Y + 30, 0, G.BELT_Y + 48, [0, '#8b939b'], [0.3, '#59616a'], [1, '#272b30']); g.fillRect(G.BELT_X0 - 30, G.BELT_Y + 30, G.BELT_X1 - G.BELT_X0 + 70, 18);
  }
  // light on the finished front layer: the hopper lip and the frame throw a shadow into the mouth
  function front(g) { const G = Machine.G; g.fillStyle = lin(g, G.FX + 34, 0, G.FX + 14, 0, [0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']); g.fillRect(G.FX + 14, 300, 20, G.BOT - 260); }
  // the swing jaw's casting
  function pitBody(g, lv, sim) {
    const M = sim.m, p = rich(sim.tier.paint[0]), path = () => { g.beginPath(); lv.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); };
    let y1 = -1e9; for (const q of lv) y1 = Math.max(y1, q.y); path(); g.fillStyle = lin(g, -60, 0, 210, 90, [0, rgb(mix(p, [255, 242, 214], 0.34))], [0.4, rgb(p)], [1, rgb(mix(p, NIGHT, 0.35))]); g.fill(); g.save(); g.clip(); g.fillStyle = K.pat('noise'); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
    if (sim.tier.rust > 0.05) { g.globalAlpha = sim.tier.rust * 1.3; g.fillStyle = K.pat('rust'); g.fill(); g.globalAlpha = 1; }
    // cast ribs, each with a lit and a shaded side
    for (let k = 1; k <= 4; k++) { const f = k / 5, a = [M.Ft.x + (M.Fb.x - M.Ft.x) * f - 30, M.Ft.y + (M.Fb.y - M.Ft.y) * f], b = [-70 + 150 * f, 40 + 300 * f]; for (const [o, w, c] of [[7, 13, 'rgba(4,6,14,.42)'], [0, 11, rgb(mix(p, NIGHT, 0.12))], [-4, 3.5, rgb(mix(p, [255, 244, 220], 0.55))]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1] + o); g.lineTo(b[0], b[1] + o); g.stroke(); } }
    g.fillStyle = lin(g, 0, y1 * 0.55, 0, y1, [0, 'rgba(20,16,14,0)'], [1, 'rgba(20,16,14,.42)']); g.fillRect(-300, 0, 900, y1 + 10);
    path(); g.strokeStyle = 'rgba(255,240,208,.34)'; g.lineWidth = 9; g.stroke(); g.restore(); path(); g.strokeStyle = 'rgba(6,8,14,.85)'; g.lineWidth = 2.5; g.stroke();
  }
  // the flywheel turns; its light does not: one picture that is rotated, one on top that stands still
  function wheelArt(g, sim, R) {
    const p = rich(sim.tier.paint[0]), ring = (a, b) => { g.beginPath(); g.arc(0, 0, a, 0, TAU); g.arc(0, 0, b, 0, TAU, true); };
    g.fillStyle = rgb(mix(p, NIGHT, 0.36)); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); poly(g, [[R * 0.1, -20], [R * 0.86, -30], [R * 0.86, 30], [R * 0.1, 20]]); g.fill(); g.strokeStyle = 'rgba(4,6,14,.6)'; g.lineWidth = 3; g.stroke(); g.fillStyle = rgb(mix(p, NIGHT, 0.12)); poly(g, [[R * 0.12, -7], [R * 0.86, -9], [R * 0.86, 9], [R * 0.12, 7]]); g.fill(); g.fillStyle = rgb(mix(p, NIGHT, 0.36)); g.restore(); }
    ring(R, R * 0.83); g.fillStyle = rgb(mix(p, NIGHT, 0.24)); g.fill(); g.strokeStyle = 'rgba(4,6,14,.7)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(4,6,14,.45)'; g.lineWidth = 3.5; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(0, 0, R * (0.9 + k * 0.025), 0, TAU); g.stroke(); }
    g.fillStyle = '#191b1f'; g.beginPath(); g.arc(0, 0, R * 0.16, 0, TAU); g.fill(); g.fillStyle = '#e8b13a'; g.fillRect(R * 0.7, -7, R * 0.14, 14);
  }
  function wheelLight(g, R, lx) {
    const a = Math.atan2(-0.8, lx); for (const [r, w, al] of [[R - 2.5, 5, 0.8], [R * 0.835, 4, 0.3]]) { const x = Math.cos(a) * r, y = Math.sin(a) * r; g.strokeStyle = lin(g, x, y, -x, -y, [0, `rgba(255,236,200,${al})`], [0.42, 'rgba(255,236,200,0)'], [1, 'rgba(255,236,200,0)']); g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    const x = Math.cos(a) * R, y = Math.sin(a) * R; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.arc(0, 0, R * 0.83, 0, TAU, true); g.fillStyle = lin(g, x, y, -x, -y, [0, 'rgba(255,236,200,.22)'], [0.4, 'rgba(10,14,26,.04)'], [1, 'rgba(10,14,26,.5)']); g.fill();
  }
  function flywheel(ctx, sim, sprite, L) {
    const M = sim.m, G = Machine.G, R = clamp(500 / sim.mmpx, 260, 470), cx = G.E0.x, cy = G.E0.y, s = L.lx < 0 ? -0.6 : 0.6, id = sim.tier.id + '|' + K.QK();
    ctx.save(); ctx.translate(cx, cy); ctx.save(); ctx.rotate(M.theta); sprite('nwheel', id, -R - 3, -R - 3, R + 3, R + 3, () => wheelArt(K.ctx(), sim, R)); ctx.restore(); sprite('nwheelL', id + s, -R - 3, -R - 3, R + 3, R + 3, () => wheelLight(K.ctx(), R, s)); ctx.restore();
    ctx.lineCap = 'butt'; ctx.strokeStyle = '#0c0d0f'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(cx - R * 0.98, cy + 40); ctx.lineTo(28, 905); ctx.stroke();
    ctx.setLineDash([14, 18]); ctx.lineDashOffset = -M.theta * R * 0.95; ctx.strokeStyle = '#4a4d52'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - R * 0.98, cy + 40); ctx.lineTo(28, 905); ctx.stroke(); ctx.setLineDash([]);
  }

  // ---------- stones: broken planes painted into the stone's own picture (it is only made when the stone changes) ----------
  function stone(g, r, R) {
    const p = r.poly, n = p.length; if (r.mat.steel || r.mat.soil || R < 5 || n < 3) return; const id = (r.id || 1) | 0, h = (i) => hash(id, i, 171);
    // a ridge runs across the stone, off the middle, and two short ones from its ends: four planes, each a little lighter or darker
    const c0 = (h(4) * n) | 0, a0 = p[c0], b0 = p[(c0 + (n >> 1)) % n], t1 = 0.28 + h(1) * 0.16, t2 = 0.6 + h(2) * 0.16, w = (h(3) - 0.5) * 0.5, px = -(b0.y - a0.y) * w, py = (b0.x - a0.x) * w;
    const A = { x: lerp(a0.x, b0.x, t1) + px, y: lerp(a0.y, b0.y, t1) + py }, C = { x: lerp(a0.x, b0.x, t2) + px, y: lerp(a0.y, b0.y, t2) + py }, q = Math.max(1, Math.round(n / 4));
    const plane = (f, i0, i1, tone) => { g.beginPath(); f.forEach((v, i) => i ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y)); for (let i = i0; i <= i1; i++) { const v = p[(c0 + i + n) % n]; g.lineTo(v.x, v.y); } g.closePath(); g.fillStyle = tone > 0 ? `rgba(255,248,232,${tone * 0.3})` : `rgba(22,20,30,${-tone * 0.42})`; g.fill(); };
    const hf = n >> 1, l0 = Math.min(q, hf), l1 = Math.max(l0, hf - q + (n > 5 ? 1 : 0)), t = h(5) < 0.5 ? 1 : -1;
    plane([C, A], 0, l0, 0.3 * t + (h(6) - 0.5) * 0.4); plane([A, C], hf, l0, 0); if (l1 >= l0) plane([C, A], l0, hf, (h(7) - 0.5) * 0.7); plane([A, C], hf, n, -0.55 * t + (h(8) - 0.5) * 0.3);
    g.lineWidth = Math.max(1, R * 0.025); g.strokeStyle = 'rgba(255,250,238,.2)'; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(A.x, A.y); g.lineTo(C.x, C.y); g.lineTo(b0.x, b0.y); g.stroke();
  }

  // ---------- the last pass: the vignette picture also carries the light coming in and the cool far corner ----------
  function vig(g, w, h, L) {
    const s = L.lx < 0 ? 0 : 1, a = 0.17 * L.contrast * (1 - L.dark); g.fillStyle = rad(g, s ? w * 1.05 : -w * 0.05, h * 0.06, h * 0.75, [0, rgb([255, 214, 156], a)], [0.4, rgb([255, 204, 146], a * 0.4)], [1, 'rgba(255,200,140,0)']); g.fillRect(0, 0, w, h);
    const q = g.createRadialGradient(w / 2, h * 0.45, h * 0.3, w / 2, h * 0.5, h * 0.8); q.addColorStop(0, 'rgba(6,8,18,0)'); q.addColorStop(1, 'rgba(6,8,18,.46)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  }
  const dustCol = (col, L) => mix(mix(col, [255, 236, 208], 0.3), L.col, 0.4);

  return { get on() { return on; }, get key() { return on ? 'n' : ''; }, set, attach, light, bg, range, face, farQ, far, scene, painted, frameArt, back, front, pitBody, flywheel, stone, vig, dustCol, isWet };
})();
