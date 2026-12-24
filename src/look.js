'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   look.js — the "New" graphics: daylight and depth.
   Settings → Graphics: Classic / New (rc_look on this device, not in the save). render.js draws as it always did
   unless Look.on; then its hooks come here for the light, the sky, the hills, the quarry face, the ground, the
   concrete the crusher stands on and the finish of the machine. Positions and sizes of the plant are never changed.
   All of it goes into the cached pictures; only the shadows of the stockpiles are drawn each frame.
   Distances: q = screen units per metre at the plant (≈ 450 close up, ≈ 15 in "Show all").
   ============================================================ */
const Look = (() => {
  let on = false, E = null;                                       // E: what render.js lends out (bind)
  // a phone with no company on it at all starts with New (and keeps it); a company from before stays on Classic until its owner chooses
  let asked = false;
  try {
    let v = localStorage.getItem('rc_look'); if (!v) { let had = false; for (let i = 0; i < localStorage.length; i++) if (/^rc_save_v/.test(localStorage.key(i))) had = true; if (had) asked = localStorage.getItem('rc_look_tip') !== '1'; else localStorage.setItem('rc_look', v = 'new'); }
    on = v === 'new';
  } catch (e) {}
  function told() { asked = false; try { localStorage.setItem('rc_look_tip', '1'); } catch (e) {} }   // the line in the office is shown once
  function set(v) { const n = v === 'new'; if (n !== on) { on = n; if (E) E.changed(); } }
  function bind(env) { E = env; }

  const W = 720, GY = 1130;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const isOver = (w) => !!w && (w.kind === 'overcast' || w.kind === 'rain' || w.kind === 'snow' || w.kind === 'fog');
  const wetOf = (w) => !!w && w.wet > 0.5;

  // ---------- light: always from the upper left, so the picture has one sun and the shadows fall one way ----------
  function light(hour, weather, dk) {
    const u = clamp((hour - 7) / 8, 0, 1), ang = lerp(-2.45, -2.1, u), warm = 1 - Math.sin(u * Math.PI), over = isOver(weather);
    const col = over ? [232, 232, 228] : mix([255, 246, 226], [255, 214, 160], warm * 0.8);
    return { lx: Math.cos(ang), ly: Math.sin(ang), col: dk > 0 ? mix(col, [150, 170, 215], dk * 0.6) : col, contrast: (weather && weather.kind === 'fog' ? 0.95 : over ? 0.72 : 1.15) * (1 - dk * 0.5), shadow: (weather && weather.kind === 'fog' ? 0.3 : over ? 0.26 : 0.36) * (1 - dk * 0.7), sx: -Math.cos(ang) * 9, sy: 8, dark: dk, u };
  }
  // the colour of the air: what far things fade into
  function air(weather) {
    const k = weather ? weather.kind : 'sun';
    return k === 'fog' ? [216, 220, 222] : k === 'rain' ? [172, 182, 192] : k === 'snow' ? [216, 222, 230] : k === 'overcast' ? [196, 205, 214] : [194, 213, 232];
  }
  const thick = (w) => !w ? 0 : w.kind === 'fog' ? 0.42 : w.kind === 'rain' ? 0.16 : w.kind === 'snow' ? 0.18 : w.kind === 'overcast' ? 0.06 : 0;

  // ---------- sky ----------
  function sky(save, weather, hour, k) {
    const H = E.H, c = E.off(W * k, H * k), g = c.getContext('2d'), over = isOver(weather), kind = weather.kind, late = hour > 11;
    const n = 200, m = Math.round(n * H / W), s = E.off(n, m), sg = s.getContext('2d'), im = sg.createImageData(n, m), d = im.data;
    const N = E.makeNoise(31 + (save ? save.day : 0) * 7), A = air(weather), L = light(hour, weather, 0);
    const top = kind === 'fog' ? [186, 194, 200] : kind === 'rain' ? [104, 116, 130] : kind === 'snow' ? [150, 160, 174] : kind === 'overcast' ? [124, 140, 158] : [66, 124, 188];
    const low = over ? mix(A, [255, 250, 238], 0.35) : mix(A, [255, 238, 208], 0.45);
    const sx = 0.14, sy = 0.2, cover = kind === 'fog' ? 0.9 : kind === 'rain' ? 0.27 : over ? 0.33 : 0.5, soft = over ? 0.3 : 0.2;
    for (let y = 0; y < m; y++) {
      const v = y / m, t = clamp(v / 0.52, 0, 1), base = mix(top, low, Math.pow(t, 1.15)), P = 1 / (0.62 - Math.min(v, 0.5) + 0.05);   // clouds flatten towards the horizon
      for (let x = 0; x < n; x++) {
        const u = x / n, dx = (u - sx), dy = (v - sy) * H / W, glow = Math.exp(-(dx * dx + dy * dy) * (over ? 5 : 7)) * (over ? 0.35 : 0.75);
        let col = mix(base, L.col, glow);
        if (t < 1 && kind !== 'fog') {
          const X = (u - 0.42) * P * 2.1 + (late ? 5 : 0), Y = P * 2.9, d0 = N.fbm(X, Y, 5), d1 = N.fbm(X - 0.2, Y + 0.22, 4);
          const a = smooth(cover, cover + soft, d0) * (over ? 0.85 : 0.95) * smooth(1, 0.8, t);
          const lit = clamp(0.55 + (d0 - d1) * 3.2 + glow * 0.3, 0, 1);
          col = mix(col, mix(over ? mix(top, [90, 98, 110], 0.25) : [150, 166, 188], over ? [236, 236, 232] : [255, 251, 242], lit), a);
        }
        const o = (y * n + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    sg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height);
    return c;
  }

  // ---------- the hills behind the quarry: each ridge paler and bluer than the one in front ----------
  function range(save, weather, k) {
    const RW = 1600, RH = 460, c = E.off(RW * k, RH * k), kp = Math.min(k, 0.55), w = Math.round(RW * kp), h = Math.round(RH * kp), s = E.off(w, h), sg = s.getContext('2d'), im = sg.createImageData(w, h), d = im.data;
    const N = E.makeNoise(77), A = air(weather), month = Career.month(save ? save.day : 1), winter = month <= 3 || month >= 10, th = thick(weather), over = isOver(weather), Q = save && save.quarry || 0;
    // ridges from the back to the front: base, height, frequency, colour, air, snow line, seed, crest (its own shape), rockiness
    const mesa = (u) => { const P = [[0, 300], [0.2, 285], [0.31, 205], [0.34, 176], [0.62, 164], [0.655, 196], [0.74, 268], [1, 296]]; for (let i = 1; i < P.length; i++) if (u <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); } return 300; };
    const R = Q === 1 ? [[330, 270, 2.6, [92, 106, 130], 0.6, 330, 1.3], [390, 330, 3.7, [84, 96, 114], 0.36, winter ? 330 : 270, 21.4], [440, 130, 6.4, [58, 74, 78], 0.2, winter ? 400 : null, 12.2]]
      : Q === 2 ? [[272, 190, 2.1, [96, 112, 136], 0.68, winter ? 200 : 130, 1.3], [282, 105, 3.6, [84, 104, 118], 0.5, winter ? 250 : null, 4.1]]
      : Q === 3 ? [[330, 170, 2.3, [84, 90, 108], 0.66, winter ? 250 : null, 1.3], [420, 0, 1, [58, 60, 70], 0.22, winter ? 196 : null, 9.1, mesa], [440, 95, 5.2, [54, 62, 64], 0.2, winter ? 400 : null, 7.7]]
      : [[330, 250, 2.1, [96, 112, 136], 0.6, winter ? 260 : 190, 1.3], [385, 190, 3.3, [84, 100, 112], 0.4, winter ? 330 : 262, 4.1], [440, 120, 5.2, [66, 88, 84], 0.24, winter ? 400 : null, 7.7]];
    const last = R.length - 1;
    const crest = R.map(r => { const a = new Float32Array(w); for (let i = 0; i < w; i++) { const u = i / w * r[2] + r[6], f = N.fbm(u, r[6], 6), rd = 1 - Math.abs(N.fbm(u * 1.7, r[6] + 3, 5) * 2 - 1); a[i] = (r[7] ? r[7](i / w) + (N.fbm(i / w * 60, 3, 3) - 0.5) * 9 : r[0] - r[1] * (0.05 + 0.5 * f + 0.5 * rd * rd)) * kp; } return a; });
    // spruces on the nearest ridge
    if (Q !== 2) { const a = crest[last]; let x = 0; while (x < w) { const tw = 2 + N.r() * 2.5, th2 = (6 + N.r() * 9) * kp; for (let i = Math.max(0, Math.round(x)); i < Math.min(w, x + tw + 1); i++) a[i] -= Math.max(0, th2 * (1 - Math.abs(i - x - tw / 2) / (tw / 2 + 0.4))); x += tw * 0.8; } }
    // the height of the rock in each point of a slope: sharp ribs that split into smaller ones downhill. The light is worked
    // out from it, so ribs have a sunny and a shaded side; snow lies where it is flat and high, bare rock where it is steep
    const T = new Float32Array(w * h);
    for (let i = 0; i <= last; i++) {
      const r = R[i], c0 = crest[i], sc = 0.0105 * (1 + i * 0.35), up = i < last ? crest[i + 1] : null;
      for (let x = 0; x < w; x++) for (let y = Math.max(0, c0[x] - 1 | 0); y < h && (!up || y < up[x] + 3); y++) {
        const X = x / kp, D = y / kp, wx = X * sc + (N.fbm(X * 0.05 + 7, D * 0.05 + i * 3, 3) - 0.5) * 0.5 + D * 0.002, wy = D * sc * 0.6 + r[6];
        let a = 0.55, f = 1, v = 0, k = 1; for (let o = 0; o < 5; o++) { const e = o * 0.62, ca = Math.cos(e), sa = Math.sin(e), n = 1 - Math.abs(N.n2((wx * ca - wy * sa) * f + o * 17, (wx * sa + wy * ca) * f + o * 5) * 2 - 1); v += n * n * a * k; k = 0.35 + n * 0.65; a *= 0.52; f *= 2.07; } T[y * w + x] = v;
      }
      for (let x = 1; x < w; x++) for (let y = Math.max(1, c0[x] | 0); y < h && (!up || y < up[x] + 2); y++) {
        const o = (y * w + x) * 4, D = y / kp, dep = (y - c0[x]) / kp, t = T[y * w + x], dx = t - T[y * w + x - 1], dy = t - (T[(y - 1) * w + x] || t);
        const g0 = (dx * 1.0 + dy * 0.55) * 9.5 * kp / 0.55, lit = clamp((over ? 0.56 : 0.52) + g0 * (over ? 0.6 : 1) + (t - 0.55) * 0.35, 0, 1), steep = Math.abs(dx) + Math.abs(dy);
        let rock = mix(mix(mul(r[3], 0.62), [58, 76, 112], 0.25), mix(mul(r[3], 1.18), [255, 232, 198], over ? 0.12 : 0.26), lit); rock = mul(rock, 0.94 + N.h(x, y) * 0.12);
        if (r[7]) { const cl = smooth(4, 14, dep) * smooth(64, 46, dep + (N.n2(x / kp * 0.1, 4) - 0.5) * 26); rock = mix(rock, mul(rock, 0.62 + 0.5 * N.h(Math.floor(x / kp / 6), 3)), cl); }   // the cliff of the table mountain
        if (r[5] != null) { const sn = smooth(-14, 14, r[5] + (t - 0.6) * 95 - D - steep * 520 * kp + (N.n2(x / kp * 0.05, D * 0.05) - 0.5) * 50); if (sn > 0) rock = mix(rock, mix([140, 162, 200], [252, 251, 248], smooth(0.2, 0.75, lit)), sn * 0.95); }
        if (i === last && Q !== 2 && !winter) rock = mix(rock, mix([48, 70, 58], [96, 116, 82], lit), 0.6);
        const a = clamp(r[4] + th * 0.9 + dep / 260 * 0.34, 0, 0.97), q = mix(rock, mix(A, [255, 250, 240], 0.12), a), al = clamp(y + 1 - c0[x], 0, 1);
        if (al < 1 && d[o + 3]) { d[o] += (q[0] - d[o]) * al; d[o + 1] += (q[1] - d[o + 1]) * al; d[o + 2] += (q[2] - d[o + 2]) * al; } else { d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255 * al; }
      }
    }
    for (let y = 0; y < h; y++) { d[y * w * 4 + 3] = 0; }
    sg.putImageData(im, 0, 0); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height);
    if (Q === 2) {   // the sea and the port
      g.setTransform(k, 0, 0, k, 0, 0); const sea = g.createLinearGradient(0, 270, 0, 420); sea.addColorStop(0, rgb(mix([120, 156, 176], A, 0.55))); sea.addColorStop(0.5, rgb(mix([70, 122, 148], A, 0.2 + th))); sea.addColorStop(1, rgb(mix([44, 92, 116], A, 0.12 + th))); g.fillStyle = sea; g.fillRect(0, 270, RW, 190);
      for (let i = 0; i < 260; i++) { const v = N.r(), y = 272 + v * v * 170, l = 6 + v * 46; g.fillStyle = N.r() < 0.6 ? `rgba(255,250,236,${0.1 + 0.22 * N.r()})` : 'rgba(30,66,88,.14)'; g.fillRect(N.r() * RW, y, l, 0.7 + v * 1.4); }
      if (!over) { const gl = g.createRadialGradient(420, 280, 0, 420, 280, 260); gl.addColorStop(0, 'rgba(255,240,206,.5)'); gl.addColorStop(1, 'rgba(255,240,206,0)'); g.save(); g.beginPath(); g.rect(0, 270, RW, 120); g.clip(); g.fillStyle = gl; g.fillRect(0, 270, RW, 120); g.restore(); }
      g.translate(0, -44); E.port(g, (cc) => rgb(mix(cc, A, 0.2 + th)));
    }
    return c;
  }

  // ---------- the quarry face ----------
  // Benches at the same heights as in the classic picture (the drill rig and the extra lines stand on them), but with
  // buttresses that catch the sun on the left and lie in blue shade on the right, broken rock at every toe and trees
  // that stand up over the rim. TOP metres of air above the rim are part of the picture.
  const F = { Wm: 240, Hm: 42, ppm: 10, TOP: 12, OV: 14, B: [[0, 13], [14.5, 27], [28.5, 42]] };
  function* faceGen(save, weather, dep, seed) {
    const p = F.ppm, FW = (F.Wm + F.OV) * p, FH = (F.TOP + F.Hm) * p, c = E.off(FW, FH), g = c.getContext('2d'), id = g.createImageData(FW, FH), d = id.data, N = E.makeNoise(4242 + seed);
    let rc = [0, 0, 0], tw = 0; for (const k in dep) { const m = MATS[k]; if (!m) continue; rc = rc.map((v, i) => v + (m.base[i] * 0.6 + m.rind[i] * 0.4) * dep[k]); tw += dep[k]; }
    rc = mix(rc.map(v => v / Math.max(0.01, tw)), [168, 152, 132], 0.3);
    const wet = wetOf(weather), winter = weather && (weather.kind === 'snow' || weather.kind === 'frost'), over = isOver(weather), A = air(weather), th = thick(weather);
    const lit0 = mix(mul(rc, wet ? 0.95 : 1.12), [255, 232, 194], over ? 0.12 : 0.3), shd0 = mix(mul(rc, over ? 0.72 : 0.58), [84, 106, 142], over ? 0.2 : 0.34), rub0 = mix(rc, [214, 200, 176], 0.35);
    const rim = new Float32Array(FW), led = [new Float32Array(FW), new Float32Array(FW)], con = [0, 1, 2].map(() => new Float32Array(FW)), conD = [0, 1, 2].map(() => new Float32Array(FW));
    for (let x = 0; x < FW; x++) { const u = x / p; rim[x] = 1.2 - (N.fbm(u * 0.022, 3.7, 4) - 0.42) * 17 - (N.fbm(u * 0.16, 8.1, 3) - 0.5) * 2.4; for (let i = 0; i < 2; i++) led[i][x] = (N.fbm(u * 0.05, i * 7.1 + 2, 3) - 0.5) * 1.5 + (N.fbm(u * 0.5, i * 5, 2) - 0.5) * 0.5; }
    // heaps of broken rock at the toes
    for (let k = 0; k < 3; k++) for (let u = 0; u < F.Wm + F.OV; u += 7 + N.r() * 12) { const hh = (k === 2 ? 2.4 : 1.6) + N.r() * (k === 2 ? 4 : 2.6), hw = hh * 1.5; for (let x = Math.max(0, Math.floor((u - hw) * p)); x < Math.min(FW, (u + hw) * p); x++) { const q = hh * (1 - Math.abs(x / p - u) / hw); if (q > con[k][x]) { con[k][x] = q; conD[k][x] = (u - x / p) / hw; } } }
    const shape = (u, v, k) => N.fbm(u * 0.085 + k * 11, v * 0.03, 2) * 9 + (1 - Math.abs(N.n2(u * 0.33 + v * 0.05, v * 0.09 + k * 5) * 2 - 1)) * 1.7;
    const ramp = (u) => 42 - (96 - u) * 0.26;                       // the haul road up to the first bench, left of the plant
    for (let y0 = 0; y0 < FH; y0 += 8) {
      for (let y = y0; y < Math.min(FH, y0 + 8); y++) for (let x = 0; x < FW; x++) {
        const u = x / p, v = y / p - F.TOP, o = (y * FW + x) * 4; if (v < rim[x]) continue;
        const l0 = led[0][x], l1 = led[1][x], grain = N.h(x * 3, y * 7) - 0.5;
        let col, al = 1;
        const R = u > 42 && u < 96 ? ramp(u) : u <= 42 && u > 29 ? 28 + (42 - u) * 1.08 : 99;
        if (v < rim[x] + 1.5) { const n = N.fbm(u * 0.5, v, 2); col = v < rim[x] + 0.35 ? (winter ? [226, 232, 238] : mix([104, 116, 62], [142, 146, 84], n)) : mix([116, 92, 64], [84, 70, 54], n); }
        else {
          const k = v < 13 + l0 ? 0 : v < 27 + l1 ? 1 : 2, t0 = k ? F.B[k][0] + led[k - 1][x] : rim[x] + 1.5, t1 = k < 2 ? F.B[k][1] + led[k][x] : 42;
          if (v < t0) {   // the ledge: sunlit gravel, a row of stones along its edge
            const f = (v - t0 + 1.5) / 1.5; col = mul(mix(rub0, [255, 240, 210], over ? 0.12 : 0.3), 1.02 + grain * 0.25); if (f > 0.62 && N.n2(u * 2.2, k * 9) > 0.45) col = mul(rub0, 0.72 + grain * 0.5);
          } else {
            const fv = (v - t0) / Math.max(0.5, t1 - t0), h0 = shape(u - 0.45, v, k), h1 = shape(u + 0.45, v, k);
            // blocks between the joints: each one tilted a little its own way
            const wu = u + (N.n2(u * 0.7, v * 0.7) - 0.5) * 1.6, ju = (wu * 0.95 + v * 0.2) / 2.1, jv = (v - wu * 0.16) / 1.9, bi = Math.floor(ju), bj = Math.floor(jv + N.h(bi, k) * 0.9), fu = ju - bi;
            let li = 0.5 + (h1 - h0) * 0.95 + (N.h(bi + k * 31, bj) - 0.5) * 0.34 - fv * 0.1 + (N.n2(u * 1.8, v * 1.1) - 0.5) * 0.3;
            if (fu < 0.06 && N.h(bi * 7, bj * 3) > 0.3) li -= 0.32; else if (fu < 0.14) li += 0.12;
            if (v - t0 < 0.4) li += 0.45; else if (k && v - t0 < 1.5) li += 0.08;                          // the sunlit lip of the bench
            col = mix(shd0, lit0, smooth(0.12, 0.88, li)); col = mul(col, 1 + grain * 0.13);
            const st = N.h(Math.floor(u / 1.9) * 13 + k, 77); if (st > 0.9) col = mix(col, [150, 100, 62], (1 - fv) * 0.4 * N.n2(u * 3, v * 0.4)); else if (wet && st < 0.25) col = mul(col, 0.82);
            const cn = con[k][x]; if (cn > 0 && v > t1 - cn) { const gr = N.h(Math.floor(x / 2.2) * 7, Math.floor(y / 2) * 11) - 0.5, s = clamp(0.62 + conD[k][x] * 0.5 + gr * 0.55 - (v - t1 + cn < 0.3 ? -0.15 : 0), 0, 1); col = mix(mix(mul(rub0, 0.6), [90, 108, 138], over ? 0.12 : 0.25), mix(rub0, [255, 238, 204], over ? 0.14 : 0.34), s); }
            if (winter) col = mix(col, [238, 243, 249], 0.88 * Math.max(smooth(1, 0.2, v - t0), smooth(0.62, 0.95, 0.5 + (h1 - h0) * 0.5 + (N.fbm(u * 0.9, v * 0.5, 3) - 0.5) * 1.1 + (cn > 0 && v > t1 - cn ? 0.12 : 0) - 0.1)));
          }
          if (v > R - 1.1) {   // the road and its embankment
            const e = v - R; col = e < 0 ? mul(mix(rub0, [250, 234, 204], 0.4), 1.02 + grain * 0.12) : e < 0.5 ? mul(rub0, 0.62 + grain * 0.4) : mul(mix(mix(rub0, shd0, 0.3 + N.n2(u, v * 2) * 0.35), rub0, 0.35), 0.95 + (N.h(Math.floor(x / 2) * 5, Math.floor(y / 2) * 3) - 0.5) * 0.35);
          }
          if (v > 41) al = smooth(42, 41.2, v + (N.n2(u * 3, 5) - 0.5) * 0.7);
        }
        const a = clamp(0.2 + (1 - v / 42) * 0.14 + th, 0, 0.9);
        d[o] = col[0] + (A[0] - col[0]) * a; d[o + 1] = col[1] + (A[1] - col[1]) * a; d[o + 2] = col[2] + (A[2] - col[2]) * a; d[o + 3] = 255 * al;
      }
      yield;
    }
    g.putImageData(id, 0, 0);
    // trees on the rim, standing free against the sky
    for (let x = 0; x < FW; x += 3 + N.r() * 9) {
      if (N.fbm(x * 0.0045, 3.3, 2) < 0.4) continue;
      const y = (rim[Math.min(FW - 1, x | 0)] + F.TOP + 0.4) * p, h = (2.6 + N.r() * 5) * p, birch = N.r() < 0.18, a = 0.36 + th;
      const dk = mix(winter ? [62, 78, 80] : [38, 62, 52], A, a), lt = mix(winter ? [206, 216, 224] : birch ? [134, 146, 96] : [88, 110, 82], A, a);
      if (birch) { g.fillStyle = rgb(dk); g.beginPath(); g.ellipse(x, y - h * 0.5, h * 0.2, h * 0.4, 0, 0, TAU); g.fill(); g.fillStyle = rgb(lt); g.beginPath(); g.ellipse(x - h * 0.05, y - h * 0.56, h * 0.13, h * 0.3, 0, 0, TAU); g.fill(); g.fillRect(x - 0.7, y - h * 0.2, 1.4, h * 0.22); }
      else for (const [cc, o] of [[dk, 0], [lt, -0.07]]) { g.fillStyle = rgb(cc, o ? 0.55 : 1); g.beginPath(); for (let t = 0; t < 4; t++) { const yb = y - h * t * 0.23, ww = h * (0.2 - t * 0.042) * (o ? 0.5 : 1); g.moveTo(x + h * o - ww, yb); g.lineTo(x + h * o * 0.4, yb - h * 0.36); g.lineTo(x + h * o + ww, yb); g.closePath(); } g.fill(); }
      if (N.r() < 0.02) yield;
    }
    // the picture repeats: its end is faded over its beginning, so there is no seam
    { const ov = F.OV * p, t = E.off(ov, FH), q = t.getContext('2d'); q.drawImage(c, F.Wm * p, 0, ov, FH, 0, 0, ov, FH); q.globalCompositeOperation = 'destination-in'; const m = q.createLinearGradient(0, 0, ov, 0); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = m; q.fillRect(0, 0, ov, FH); g.drawImage(t, 0, 0); E.drop(t); }
    return c;
  }

  // ---------- the ground ----------
  // two tiles seen from above: 2 m of gravel (close up) and 26 m of yard (from far away); yard() lays them out in perspective
  function* gravelGen(weather) {
    const n = 512, winter = weather && weather.kind === 'snow', wet = wetOf(weather), N = E.makeNoise(99), wrap = (x, y, r, f) => { for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { const X = x + ox, Y = y + oy; if (X > -r && X < n + r && Y > -r && Y < n + r) f(X, Y); } };
    const base = winter ? [214, 220, 228] : wet ? [116, 106, 94] : [166, 150, 126];
    const tile = function* (coarse) {   // (yields: painted in small slices while the office shows)
      const c = E.off(n, n), g = c.getContext('2d'), id = g.createImageData(n, n), d = id.data;
      // (noise that wraps: two shifted copies cross-faded)
      const f = (x, y, s, o) => { const a = x / n, b = y / n; return (N.fbm(x / s, y / s, o) * (1 - a) + N.fbm((x - n) / s, y / s, o) * a) * (1 - b) + (N.fbm(x / s, (y - n) / s, o) * (1 - a) + N.fbm((x - n) / s, (y - n) / s, o) * a) * b; };
      const half = coarse ? 2 : 1;
      for (let y = 0; y < n; y += half) { if (y % 64 === 0) yield; for (let x = 0; x < n; x += half) { const v = f(x, y, coarse ? 90 : 60, coarse ? 4 : 3); for (let j = 0; j < half; j++) for (let i = 0; i < half; i++) { const l = 1 + (v - 0.5) * (coarse ? 0.5 : 0.45) + (N.h((x + i) * 3, (y + j) * 7) - 0.5) * (coarse ? 0.09 : 0.14), o = ((y + j) * n + x + i) * 4; const col = coarse ? mix(base, winter ? [178, 188, 202] : wet ? [84, 78, 72] : [140, 122, 100], clamp((0.5 - v) * 1.7, 0, 0.5)) : base; d[o] = col[0] * l; d[o + 1] = col[1] * l; d[o + 2] = col[2] * l; d[o + 3] = 255; } } }
      g.putImageData(id, 0, 0);
      const cnt = coarse ? 700 : 2400;
      for (let i = 0; i < cnt; i++) {
        if (i % 200 === 199) yield;
        const r = coarse ? 0.7 + Math.pow(N.r(), 6) * 2.6 : 1.2 + Math.pow(N.r(), 5) * 13, nv = 5 + (N.r() * 4 | 0), a0 = N.r() * TAU, P = []; for (let j = 0; j < nv; j++) { const a = a0 + j / nv * TAU, q = r * (0.75 + N.r() * 0.35); P.push([Math.cos(a) * q, Math.sin(a) * q]); }
        const t = N.r(), tone = mix(base, t < 0.4 ? [96, 90, 84] : t < 0.75 ? [212, 202, 184] : [150, 118, 88], 0.25 + N.r() * 0.45);
        wrap(N.r() * n, N.r() * n, r * 2, (X, Y) => {
          const path = (o) => { g.beginPath(); P.forEach(([a, b], j) => j ? g.lineTo(X + a + o, Y + b + o) : g.moveTo(X + a + o, Y + b + o)); g.closePath(); };
          g.fillStyle = `rgba(34,32,42,${wet || winter ? 0.3 : 0.42})`; path(r * 0.3 + 0.4); g.fill();
          g.fillStyle = rgb(mul(tone, 0.9)); path(0); g.fill();
          if (r > 2.2) { g.save(); g.clip(); g.fillStyle = rgb(mix(tone, winter ? [255, 255, 255] : [255, 244, 220], 0.45)); path(-r * 0.32); g.fill(); g.restore(); }
        });
      }
      const h = E.off(n / 4, n / 4), hg = h.getContext('2d'); hg.imageSmoothingQuality = 'high'; hg.drawImage(c, 0, 0, n / 4, n / 4); c.mip = h;
      return c;
    };
    const fine = yield* tile(false); yield; fine.coarse = yield* tile(true);
    return fine;
  }

  // ---------- where things are on the screen ----------
  const qOf = (sim, C) => 1000 * C.Z / sim.mmpx;                              // screen units per metre at the plant
  // The face is far behind: when the camera goes close, the plant grows much faster than the face does. So the rim, the
  // trees and the sky stay in the picture close up, and the stones in the hopper stand against the light.
  const pmOf = (q) => 2.39 * Math.pow(q, 0.29);                               // screen units per metre at the face
  const stripOf = (q) => 13.3 * Math.pow(q, 0.35);                            // the ground between the plant and the face
  const footY = (sim, C) => C.oy + C.Z * GY - stripOf(qOf(sim, C));
  const faceTop = (sim, C) => footY(sim, C) - F.Hm * pmOf(qOf(sim, C));
  const camM = (sim, C) => (360 - C.ox) / C.Z * sim.mmpx / 1000;
  function planeMap(name, sim, P, C) {
    if (name === 'range') { const y0 = faceTop(sim, P), y1 = faceTop(sim, C); return { k: 1, tx: 0, ty: y1 - y0 }; }
    const a = pmOf(qOf(sim, P)), b = pmOf(qOf(sim, C)), k = b / a;
    return { k, tx: 360 + (camM(sim, P) - camM(sim, C)) * b - 360 * k, ty: footY(sim, C) - footY(sim, P) * k };
  }
  const band = (name, sim, C) => { const t = faceTop(sim, C); return name === 'range' ? [t - 420, t + 60] : [t - F.TOP * pmOf(qOf(sim, C)), footY(sim, C)]; };

  function far(g, sim, weather, C, L, B) {
    const T = E.layers, q = qOf(sim, C), pm = pmOf(q), ft = faceTop(sim, C), fy = footY(sim, C), all = B.range && B.face, A = air(weather);
    if (B.range && ft > B.y0 - 60) { const s = 0.78; g.drawImage(T.range, 360 - 800 * s, ft + 8 * pm - 460 * s, 1600 * s, 460 * s); }
    { const a = smooth(40, 400, q) * 0.34; if (a > 0.01 && ft > B.y0 - 60) { g.globalCompositeOperation = all ? 'source-over' : 'source-atop'; const v = g.createLinearGradient(0, ft - 330, 0, ft - 60); v.addColorStop(0, rgb(A, 0)); v.addColorStop(1, rgb(mix(A, [255, 250, 240], 0.3), a)); g.fillStyle = v; if (all || B.range) g.fillRect(B.x0, ft - 330, B.x1 - B.x0, 420); g.globalCompositeOperation = 'source-over'; } }
    if (all) yard(g, sim, weather, C, L, B);
    if (B.face && ft < B.y1 + 10 && fy > B.y0) {
      const fw = F.Wm * pm, x0 = 360 + (-F.Wm / 2 - camM(sim, C)) * pm, sw = F.Wm * F.ppm;
      const n0 = Math.floor((B.x0 - x0) / fw), n1 = Math.floor((B.x1 - x0) / fw);
      for (let i = n0; i <= n1; i++) g.drawImage(T.face, 0, 0, sw, T.face.height, x0 + i * fw, ft - F.TOP * pm, fw + 0.5, (F.TOP + F.Hm) * pm);
      E.drawBenches(g, sim, C, pm / 1000, ft, B, { k: pm / 1000 * 1.45, kp: 0.42 });
      // close up the air between the plant and the face is seen: the machine comes forward
      const a = smooth(40, 400, q) * 0.3, t = ft - 11 * pm; if (a > 0.01) { const v = g.createLinearGradient(0, t, 0, fy); v.addColorStop(0, rgb(A, 0)); v.addColorStop(0.12, rgb(A, a)); v.addColorStop(1, rgb(mix(A, [255, 246, 228], 0.3), a * 1.3)); g.globalCompositeOperation = 'source-atop'; g.fillStyle = v; g.fillRect(B.x0, Math.max(B.y0, t), B.x1 - B.x0, fy - Math.max(B.y0, t)); g.globalCompositeOperation = 'source-over'; }
    }
  }

  // The ground as a plane that goes away from you: each strip of the picture is a strip of gravel further off, drawn
  // smaller and flatter. s: size of things at a height on the screen (1 at the plant)
  function yard(g, sim, weather, C, L, B) {
    const q = qOf(sim, C), gy = C.oy + C.Z * GY, S = stripOf(q), T = E.layers.gravel, A = air(weather), wet = wetOf(weather), winter = weather && weather.kind === 'snow', over = isOver(weather);
    const y0 = Math.max(B.y0, gy - S * 1.45), y1 = B.y1; if (y0 >= y1) return;
    const sf = clamp(pmOf(q) / q, 0.09, 0.6), size = (y) => { const d = y - gy; return d < 0 ? 1 / (1 + Math.min(1.45, -d / S) * (1 / sf - 1)) : 1 + d / 300; };
    const xv = C.ox + 330 * C.Z, wd = B.x1 - B.x0;
    const pats = (c) => [g.createPattern(c, 'repeat'), g.createPattern(c.mip, 'repeat')];
    const lay = (c, metres, alpha) => {
      const [p0, p1] = pats(c); g.globalAlpha = alpha;
      // the depth into the ground is added up from the plant line both ways, so the gravel stays put when the view moves.
      // Strips end on whole pixels (a = pixels per unit, f0 = offset): no lines between them
      const M = g.getTransform(), a = M.d, f0 = M.f, r0 = Math.round(gy * a + f0), top = Math.round(y0 * a + f0), bot = Math.round(y1 * a + f0);
      for (const dir of [1, -1]) { let r = r0, tv = 0; while (dir > 0 ? r < bot : r > top) {
        const n = Math.max(1, Math.min(3, Math.round(Math.abs(r - r0) / 40))), st = n / a, y = (r - f0) / a, s = size(y + dir * st / 2), k = metres * q / 512 * s, ky = k * 0.38 * Math.sqrt(s), rr = dir > 0 ? r : r - n;
        if (rr + n >= top && rr <= bot) { const m = k < 0.42, f = m ? 4 : 1, pt = m ? p1 : p0, ya = (rr - f0) / a, v0 = dir > 0 ? tv : tv - st / ky; pt.setTransform(new DOMMatrix([k * f, 0, 0, ky * f, xv, ya - v0 * ky])); g.fillStyle = pt; g.fillRect(B.x0, ya, wd, st); }
        tv += dir * st / ky; r += dir * n;
      } }
      g.globalAlpha = 1;
    };
    lay(T.coarse, 26, 1);
    const af = smooth(24, 80, q); if (af > 0.02) lay(T, 1.9, af * 0.8);
    // tone: pale and cool far away, warm in the middle, darker near you
    const tone = g.createLinearGradient(0, gy - S * 1.2, 0, gy + 620), f = (y) => clamp((y - (gy - S * 1.2)) / (S * 1.2 + 620), 0, 1);
    tone.addColorStop(0, rgb(mix(A, [255, 240, 212], 0.25), 0.5 + thick(weather) * 0.8)); tone.addColorStop(f(gy - S * 0.2), rgb(mix(A, [255, 236, 200], 0.55), 0.24 + thick(weather) * 0.25)); tone.addColorStop(f(gy + 60), weather && weather.kind === 'fog' ? rgb([120, 112, 104], 0.14) : 'rgba(120,96,70,0)'); tone.addColorStop(1, winter ? 'rgba(70,88,120,.42)' : 'rgba(44,34,30,.56)');
    g.fillStyle = tone; g.fillRect(B.x0, y0, wd, y1 - y0);
    // --- things on the ground, in metres: x to the right of the crusher's mouth, z towards you (screen height) ---
    const X = (x) => C.ox + x * q, Y = (z) => gy + z * q, N = E.makeNoise(17);
    const curve = (P, n) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n, u = t * t, v = u * t; o.push([0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * u + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * v))); } } o.push(P[P.length - 1]); return o; };
    // a band along a curve: off and w in metres across it; across is foreshortened like the ground
    const ribbon = (cv, off, w, col) => { const l = [], r = []; for (let i = 0; i < cv.length; i++) { const a = cv[Math.max(0, i - 1)], b = cv[Math.min(cv.length - 1, i + 1)], dx = b[0] - a[0], dy = (b[1] - a[1]) / 0.45, n = Math.hypot(dx, dy) || 1, s = size(Y(cv[i][1])), nx = -dy / n * s, ny = dx / n * 0.45 * s; l.push([X(cv[i][0] + nx * (off - w / 2)), Y(cv[i][1] + ny * (off - w / 2))]); r.push([X(cv[i][0] + nx * (off + w / 2)), Y(cv[i][1] + ny * (off + w / 2))]); }
      g.fillStyle = col; g.beginPath(); l.concat(r.reverse()).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    const rut = winter ? 'rgba(96,108,130,' : 'rgba(58,44,36,', dust = winter ? 'rgba(255,255,255,' : wet ? 'rgba(150,138,122,' : 'rgba(236,216,180,';
    const pool = (x, z, rx) => { const s = size(Y(z)), cx = X(x), cy = Y(z), a = rx * q * s, b = a * 0.17; if (cx + a < B.x0 || cx - a > B.x1 || cy - b > y1 || cy + b < y0 || a < 3) return;
      const blob = (k, dy) => { g.beginPath(); for (let i = 0; i <= 22; i++) { const t = i / 22 * TAU, r = k * (0.82 + 0.18 * Math.sin(t * 3 + x) + 0.1 * Math.sin(t * 5 + z)); g.lineTo(cx + Math.cos(t) * a * r, cy + dy + Math.sin(t) * b * r); } g.closePath(); };
      g.fillStyle = 'rgba(48,40,36,.34)'; blob(1.22, 0); g.fill(); const w = g.createLinearGradient(0, cy - b, 0, cy + b); w.addColorStop(0, rgb(mix(A, [110, 120, 130], 0.45))); w.addColorStop(1, rgb(mix(A, over ? [225, 230, 234] : [150, 196, 238], 0.45))); g.fillStyle = w; blob(1, 0); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(0.7, b * 0.05); g.beginPath(); g.ellipse(cx + a * 0.1, cy + b * 0.75, a * 0.6, b * 0.12, 0, 0.1, Math.PI - 0.1); g.stroke(); };
    if (q < 110) {
      const k = 1 - smooth(76, 110, q); g.globalAlpha = k;
      const T1 = site(sim), rk = mix(winter ? [206, 214, 224] : [158, 146, 128], wet ? [96, 90, 84] : [150, 138, 120], 0.4);
      const rock = (cx, cy, r, t) => { if (r < 0.7 || cx < B.x0 - r * 2 || cx > B.x1 + r || cy > y1 + r) return; const w2 = mix(rk, [104, 100, 98], t);
        g.fillStyle = 'rgba(36,32,42,.36)'; g.beginPath(); g.ellipse(cx + r * 0.7, cy + r * 0.1, r * 1.3, r * 0.34, 0, 0, TAU); g.fill();
        g.fillStyle = rgb(mul(w2, 0.66)); g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx - r * (0.55 + t * 0.4), cy - r * (0.6 + t * 0.3)); g.lineTo(cx + r * (t - 0.3), cy - r); g.lineTo(cx + r * 0.9, cy - r * (0.7 - t * 0.5)); g.lineTo(cx + r, cy + r * 0.1); g.closePath(); g.fill();
        g.fillStyle = rgb(mix(w2, [255, 240, 212], over ? 0.2 : 0.42)); g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx - r * (0.55 + t * 0.4), cy - r * (0.6 + t * 0.3)); g.lineTo(cx + r * (t - 0.3), cy - r); g.lineTo(cx - r * 0.1 + r * t * 0.2, cy - r * 0.35); g.closePath(); g.fill(); };
      const lerpTracks = (cv, w, a, off2 = 0) => { for (const o of [-w, w]) { ribbon(cv, o + off2, 0.62, rut + a + ')'); ribbon(cv, o + off2 - 0.36, 0.16, dust + a * 0.9 + ')'); } };
      // the level the plant stands on is worn pale where the machines drive
      { const w = g.createLinearGradient(0, Y(1), 0, Y(9)); w.addColorStop(0, dust + '0)'); w.addColorStop(0.35, dust + (wet ? '.1)' : '.24)')); w.addColorStop(1, dust + '0)'); g.fillStyle = w; g.fillRect(B.x0, Y(1), wd, Y(9) - Y(1)); }
      const spur = curve([[T1.x0 + T1.w * 0.9, 3.2], [T1.xr + 4.5, 4.6], [T1.xr + 0.5, 7.4], [T1.xr - 2.5, 11.2], [T1.xr - 7, 12.4]], 14), office = curve([[T1.x0 - 8, 7], [T1.x0 + 3, 6.7], [T1.xr - 3, 6.6], [T1.xr + 0.5, 7.6]], 12);
      lerpTracks(office, 0.85, wet ? 0.3 : 0.2); lerpTracks(curve([[T1.x0 - 6, 3], [T1.x0 + T1.w * 0.3, 3.5], [T1.xr + 3.5, 4.9]], 12), 0.9, wet ? 0.24 : 0.15);
      // a bank between two levels: zf: where its edge is, hf: how high (screen metres), both along x. Sunlit lip, shaded face, rubble
      const bank = (zf, hf, seed, berm) => {
        const M = E.makeNoise(seed), a = (B.x0 - C.ox) / q - 1, b = (B.x1 - C.ox) / q + 1, st = Math.max(0.25, 5 / q), P = []; for (let x = Math.floor(a / st) * st; x <= b; x += st) P.push([x, zf(x), hf(x)]);
        const path = (f0, f1) => { g.beginPath(); P.forEach(([x, z, h2], i) => { const y = Y(z + h2 * f0); i ? g.lineTo(X(x), y) : g.moveTo(X(x), y); }); for (let i = P.length - 1; i >= 0; i--) g.lineTo(X(P[i][0]), Y(P[i][1] + P[i][2] * f1)); g.closePath(); };
        const zm = zf((a + b) / 2), sh = g.createLinearGradient(0, Y(zm), 0, Y(zm + 3.4)); 
        g.fillStyle = 'rgba(40,34,44,.2)'; path(0.9, 1.45); g.fill(); g.fillStyle = 'rgba(40,34,44,.16)'; path(0.9, 1.22); g.fill(); void sh;
        const c0 = winter ? [176, 188, 208] : wet ? [92, 80, 68] : [138, 114, 88]; g.fillStyle = rgb(c0); path(0, 1); g.fill(); g.fillStyle = 'rgba(38,32,46,.26)'; path(0.42, 1); g.fill();
        // gullies and lumps down the face
        const n0 = Math.floor(a / 0.42), n1 = Math.ceil(b / 0.42); for (let i = n0; i < n1; i++) { const u = M.h(i, 3), v = M.h(i, 8), x = i * 0.42 + u * 0.3, z = zf(x), h2 = hf(x); if (h2 < 0.25) continue; const w = 0.18 + v * 0.5; g.fillStyle = u < 0.5 ? 'rgba(255,232,192,.2)' : 'rgba(34,28,42,.2)'; g.beginPath(); g.moveTo(X(x), Y(z + h2 * 0.05)); g.lineTo(X(x + w * 0.5), Y(z + h2 * 0.05)); g.lineTo(X(x + w), Y(z + h2 * (0.6 + v * 0.4))); g.lineTo(X(x - w * 0.5), Y(z + h2 * (0.6 + v * 0.4))); g.fill();
          if (v > 0.45) rock(X(x + u), Y(z + h2 * (0.75 + u * 0.5)), (0.08 + Math.pow(v, 5) * 0.32) * q * Math.sqrt(size(Y(z))), u); }
        g.strokeStyle = winter ? 'rgba(255,255,255,.9)' : wet ? 'rgba(190,176,154,.75)' : 'rgba(246,226,190,.6)'; g.lineWidth = Math.max(0.8, 0.09 * q); g.beginPath(); P.forEach(([x, z, h2], i) => { const y = Y(z); i && h2 > 0.12 ? g.lineTo(X(x), y) : g.moveTo(X(x), y); }); g.stroke();
        // the safety berm: big stones along the edge, open where the road goes through
        if (berm) for (let i = Math.floor(a / 1.9); i * 1.9 < b; i++) { const x = i * 1.9 + M.h(i, 21) * 0.7, z = zf(x); if (hf(x) < T1.hb * 0.8) continue; rock(X(x), Y(z - 0.12), (0.34 + M.h(i, 33) * 0.3) * q, M.h(i, 5) * 0.8); if (M.h(i, 14) > 0.4) rock(X(x + 0.85), Y(z - 0.02), (0.15 + M.h(i, 9) * 0.16) * q, M.h(i, 15)); }
      };
      bank(T1.z1, T1.h1, 41, true);
      // the haul road runs along the level below, and a ramp takes it up to the plant
      const road = curve([[T1.x1 + 40, 11.2], [T1.x1 + 4, 12], [T1.x0 + T1.w * 0.55, 12.7], [T1.x0 + 5, 13], [T1.x0 - 6, 13.6], [T1.x0 - 40, 17]], 16);
      ribbon(road, 3.9, 0.9, rut + '.16)'); ribbon(road, -3.9, 0.6, rut + '.1)');
      for (let w = 7.6; w > 4; w -= 0.9) { ribbon(road, 0, w, dust + (wet ? '.07)' : '.12)')); ribbon(spur, 0, w * 0.72, dust + (wet ? '.06)' : '.1)')); }
      lerpTracks(road, 1.05, wet ? 0.34 : 0.22, -1.3); lerpTracks(road, 1.05, wet ? 0.3 : 0.17, 1.5); lerpTracks(spur, 1, wet ? 0.32 : 0.22);
      bank(T1.z2, T1.h2, 43, false);
      for (const [x, z, r] of winter ? [] : [[T1.x0 + T1.w * 0.62, 7.3, 0.85], [T1.x0 + T1.w * 0.34, 13.9, 0.8]].concat(wet ? [[T1.x0 + T1.w * 0.2, 7.9, 1.1], [T1.x1 - 5, 13.3, 1.2], [T1.x0 + T1.w * 0.5, 3.2, 1], [T1.x1 - 3, 7.6, 1], [T1.x0 + 3, 12.4, 0.9]] : [])) pool(x, z, r);
      // nearest to you: heaps of stone and a few blocks that were rolled aside
      const heap = (x, z, h2, t) => { const cx = X(x), by = Y(z), hh = h2 * q, r = hh * 1.5; if (cx + r < B.x0 || cx - r > B.x1 || by - hh > y1) return; const cc = mix(t ? [172, 154, 128] : [140, 137, 134], [120, 104, 90], wet ? 0.4 : 0);
        g.fillStyle = 'rgba(38,32,46,.3)'; g.beginPath(); g.ellipse(cx + r * 0.4, by, r * 1.2, r * 0.13, 0, 0, TAU); g.fill();
        const hp = () => { g.beginPath(); g.moveTo(cx - r, by); for (let i = 1; i < 24; i++) { const u = i / 12 - 1; g.lineTo(cx + u * r, by - hh * 1.04 * (Math.sqrt((1 - Math.abs(u)) * (1 - Math.abs(u)) + 0.02) - 0.141) * (0.94 + 0.12 * N.h(i, 7)) - (N.h(i, z | 0) - 0.5) * hh * 0.05); } g.lineTo(cx + r, by); g.closePath(); }; hp(); g.fillStyle = rgb(mix(cc, [255, 240, 210], over ? 0.08 : 0.2)); g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(34,30,48,.36)'; g.beginPath(); g.moveTo(cx - r * 0.02, by - hh * 1.1); g.lineTo(cx + r * 1.1, by - hh); g.lineTo(cx + r * 1.1, by); g.lineTo(cx + r * 0.3, by); g.quadraticCurveTo(cx + r * 0.05, by - hh * 0.4, cx - r * 0.02, by - hh * 1.1); g.fill();
        for (let i = 0; i < 150; i++) { const u = N.r(), v = N.r(), sx = cx + (u * 2 - 1) * r, sy = by - v * hh; rock(sx, sy, (0.05 + N.r() * N.r() * 0.16) * q, N.r()); } g.restore(); };
      if (!sim.up.rail) { heap(T1.x0 + T1.w * 0.12, 22.5, 3.2, 1); heap(T1.x0 + T1.w * 0.34, 23.4, 2.6, 0); heap(T1.x1 - 2, 23, 3.6, 0); }
      for (let i = 0; i < 26; i++) { const x = T1.x0 - 6 + N.r() * (T1.w + 12), z = sim.up.rail ? 20.6 + N.r() * 6 : 18 + N.r() * 9; rock(X(x), Y(z), (0.12 + Math.pow(N.r(), 4) * 0.6) * q, N.r()); }
      // stockpiles in the distance, between the plant and the face
      const u = pmOf(q) * 1.5; for (const [x, h, t] of [[-58, 5, 0], [-49, 3.6, 1], [40, 5.4, 1], [50, 4.2, 0], [-88, 4.4, 1], [84, 5, 0]]) { const cx = 360 + (x - camM(sim, C) * 0.75 - 6) * u * 0.62, by = gy - S * 0.55, hh = h * u * 0.62, r = hh * 1.5; if (cx + r < B.x0 || cx - r > B.x1) continue;
        const cc = mix(t ? [176, 160, 136] : [142, 140, 138], A, 0.34 + thick(weather) * 0.8), dk = mix(mix(mul(cc, 0.72), [90, 108, 140], 0.25), A, 0.12);
        g.fillStyle = 'rgba(60,64,84,.2)'; g.beginPath(); g.ellipse(cx + r * 0.35, by, r * 1.15, r * 0.1, 0, 0, TAU); g.fill();
        g.fillStyle = rgb(mix(cc, [255, 240, 210], over ? 0.1 : 0.28)); g.beginPath(); g.moveTo(cx - r, by); g.quadraticCurveTo(cx - r * 0.45, by - hh * 0.55, cx, by - hh); g.lineTo(cx + r * 0.2, by); g.closePath(); g.fill();
        g.fillStyle = rgb(dk); g.beginPath(); g.moveTo(cx, by - hh); g.quadraticCurveTo(cx + r * 0.45, by - hh * 0.55, cx + r, by); g.lineTo(cx + r * 0.2, by); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
    }
    if (q > 90) {
      // close up: the tracks of a wheel loader pass right in front of the pit, treads and all
      const a = smooth(90, 200, q), mw = sim.mmpx / 1000, tr = curve([[4200 * mw, 215 * mw], [1700 * mw, 250 * mw], [600 * mw, 345 * mw], [-500 * mw, 560 * mw], [-2600 * mw, 1500 * mw]], 40), w = 150 * mw;
      g.globalAlpha = a; for (const o of [0, 700 * mw]) {
        for (const [e, t] of [[1.5, 0.05], [1.2, 0.07], [1, 0.09]]) ribbon(tr, o, w * e, rut + (wet ? t * 1.7 : t) + ')'); ribbon(tr, o - w * 0.62, w * 0.12, dust + '.1)');
        // the tread, pressed into the dust
        g.fillStyle = rut + '.17)'; let acc = 0; for (let i = 1; i < tr.length - 1; i++) { const dx = tr[i + 1][0] - tr[i][0], dz = tr[i + 1][1] - tr[i][1], l = Math.hypot(dx, dz * 2.2); for (acc += l; acc > 0; acc -= 62 * mw) { const t = 1 - acc / l; if (t < 0) continue; const z = tr[i][1] + dz * t, s = size(Y(z)), n = Math.hypot(dx, dz / 0.45), ax = -dz / 0.45 / n * s, az = dx / n * 0.45 * s, ux = dx / n, uz = dz / n, bx = tr[i][0] + dx * t;
          for (const e of [-1, 1]) { const at = (c, u) => g.lineTo(X(bx + ax * (o + c * e * w * 0.46) + ux * u * mw * s), Y(z + az * (o + c * e * w * 0.46) + uz * u * mw * s)); if (X(bx) < B.x0 - 80 || X(bx) > B.x1 + 80) continue; g.beginPath(); at(0.06, 0); at(1, 34); at(1, 56); at(0.06, 22); g.closePath(); g.fill(); } } }
      }
      if (wet && !winter) { pool(0.76 * mw, 0.235 * mw, 0.17 * mw); pool(-0.02 * mw, 0.29 * mw, 0.13 * mw); }
      g.globalAlpha = 1;
    }
  }

  // ---------- the site: levels, what stands on them, and the picture of the whole plant ----------
  // Three levels, in metres in front of the plant (z): the plant's own (crew's row, z 4.8), the haul road's (z 11.3) and the
  // nearest one (the railway, z 18.2). z1 and z2: where the edges run, h1 and h2: the banks below them; xr: the ramp
  function site(sim) {
    const b = E.plantBox(sim), m = sim.mmpx / 1000, x0 = b.x0 * m, x1 = b.x1 * m, w = x1 - x0, N = E.makeNoise(61), xr = x0 + w * (sim.up.sales || sim.up.early ? 0.42 : 0.36), hb = 1.05;
    const wob = (x, s) => (N.fbm(x * 0.09 + s, s, 3) - 0.5) * 1.1 + (N.n2(x * 0.7, s) - 0.5) * 0.16;
    return { x0, x1, w, xr, hb, z1: (x) => 8.75 - (x - x0 - w / 2) * 0.012 + wob(x, 3), h1: (x) => hb * smooth(2.1, 4.2, Math.abs(x - xr + 1.1)) * (0.9 + 0.25 * N.n2(x * 0.5, 9)), z2: (x) => 15.3 - (x - x0 - w / 2) * 0.01 + wob(x, 8), h2: (x) => 1.25 * (0.85 + 0.35 * N.n2(x * 0.4, 5)) };
  }
  // things nearer to you are drawn a little bigger. y: the world line they stand on
  const size = (sim, y) => { const z = (y - GY) * sim.mmpx / 1000; return z > 1 && z < 14 ? 1 + z * 0.014 : 1; };
  // the shadow of a thing w wide and hh high (mm), standing at 0,0 of the context: under the thing, whatever is drawn first
  let base = null;
  function shade(g, w, hh = 2600) {
    const t = base || g; t.save(); if (base) { const M = g.getTransform(); t.setTransform(M.a, 0, 0, M.d, M.e, M.f + kitY); } const L = E.light, a = clamp(L.shadow * 1.3, 0.08, 0.5), kx = -L.lx * 0.95;
    for (const [f, o] of [[1.06, 0.45], [1, 0.55]]) { t.fillStyle = `rgba(26,22,34,${a * o})`; t.beginPath(); t.moveTo(w * 0.02, -40); t.lineTo(w * 0.98, -40); t.lineTo(w * 0.98 + hh * kx * f, hh * 0.17 * f); t.lineTo(w * 0.05 + hh * kx * f, hh * 0.19 * f); t.closePath(); t.fill(); }
    t.fillStyle = `rgba(18,14,22,${a * 0.9})`; t.beginPath(); t.ellipse(w / 2, 20, w * 0.52, 110, 0, 0, TAU); t.fill(); t.restore();
  }
  // everything out on the site is painted on a layer of its own, so it gets the same rim of sunlight as the crusher
  let kitC = null, kitY = 0;   // kitY: the layer starts here, above the highest thing (canvas pixels)
  function kitLayer(g, sim, C) {
    if (qOf(sim, C) > 150) return null; const M = g.getTransform(), y = M.f + M.d * (GY - 16500 / sim.mmpx); kitY = Math.round(clamp(y, 0, g.canvas.height - 1)); if (M.f + M.d * GY > g.canvas.height * 2) return null;
    kitC = E.off(g.canvas.width, g.canvas.height - kitY); const t = kitC.getContext('2d'); t.setTransform(M.a, 0, 0, M.d, M.e, M.f - kitY); base = g; return t;
  }
  function kitDone(g, k) { base = null; finish(kitC, k, { light: 0, rim: 1.1, rimA: isNaN(E.light.contrast) ? 0.4 : 0.42 * E.light.contrast }); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(kitC, 0, kitY); g.restore(); E.drop(kitC); kitC = null; }
  // small things of a working quarry, and stand-ins where nothing has been bought yet
  function props(g, sim, C) {
    const up = sim.up, mm = sim.mmpx, S = site(sim), W2 = (x) => x * 1000 / mm;
    const at = (x, z, w, h, draw) => { const y = GY + W2(z), s = size(sim, y); if (C.oy + (y - W2(h / 1000 + 1)) * C.Z > E.H + 120) return; g.save(); g.translate(W2(x), y); g.scale(s / mm, s / mm); if (w) shade(g, w, h); draw(); g.restore(); };
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, -y - h, w, h); }, poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, -y) : g.moveTo(x, -y)); g.closePath(); g.fill(); }, disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, -y, r, 0, TAU); g.fill(); };
    const cone = (x, z) => at(x, z, 420, 700, () => { rect(0, 0, 420, 50, '#26282b'); poly('#ef6b16', [60, 50], [360, 50], [235, 720], [185, 720]); poly('#f2f2ee', [115, 300], [305, 300], [275, 460], [145, 460]); });
    // round signs by the ramp: a speed limit and "wear a helmet", on posts
    const sign = (x, z, kind) => at(x, z, 90, 2300, () => { rect(-30, 0, 150, 2400, '#6f757b'); disc(45, 2500, 430, kind ? '#1f5fa8' : '#c8281e'); if (!kind) { disc(45, 2500, 320, '#f6f4ee'); g.fillStyle = '#17181a'; g.font = '700 460px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('20', 45, -2490); g.textBaseline = 'alphabetic'; } else { g.fillStyle = '#f6f4ee'; g.beginPath(); g.arc(45, -2520, 200, Math.PI, 0); g.fill(); g.fillRect(-195, -2520, 480, 60); disc(45, 2390, 120, '#f6f4ee'); } });
    sign(S.xr + 2.9, 8.2, 0); sign(S.xr + 3.9, 8.2, 1); cone(S.xr + 1.9, 8.75); cone(S.xr - 3.6, 8.9);
    // spare tyres and pallets with new jaw plates
    if (!up.early) at(S.x0 + (up.sales ? 8 : 7.6), 4.9, 3300, 900, () => { for (let i = 0; i < 3; i++) { rect(0, i * 300, 1250, 280, '#1c1d20'); rect(60, i * 300 + 210, 1130, 40, '#3a3d42'); } rect(1700, 0, 1500, 150, '#7a6040'); for (let i = 0; i < 3; i++) { rect(1760, 160 + i * 190, 1380, 165, '#5d6268'); for (let j = 0; j < 9; j++) rect(1790 + j * 150, 160 + i * 190, 60, 165, 'rgba(0,0,0,.3)'); } });
    // a container for tools, until there is an office
    if (!up.sales) at(S.x0 + 0.9, 4.8, 6058, 2590, () => { const c = g.createLinearGradient(0, -2590, 0, 0); c.addColorStop(0, '#5f7f74'); c.addColorStop(1, '#3e574f'); g.fillStyle = c; g.fillRect(0, -2590, 6058, 2590); for (let x = 180; x < 4700; x += 260) { rect(x, 160, 110, 2270, 'rgba(0,0,0,.16)'); rect(x + 110, 160, 26, 2270, 'rgba(255,255,255,.1)'); } rect(0, 2440, 6058, 150, '#6e8f83'); rect(0, 0, 6058, 150, '#2c3d38'); rect(4760, 120, 40, 2340, '#22302c'); rect(5380, 120, 30, 2340, '#22302c'); for (const x of [5000, 5230, 5560, 5800]) rect(x, 200, 36, 2180, '#aeb6b2'); for (const x of [0, 5900]) { rect(x, 0, 158, 2590, '#4c685f'); } poly('rgba(120,66,34,.35)', [900, 150], [1500, 150], [1400, 700], [1100, 500]); });
    // bays of concrete blocks with sand and stone in them, until the loader and the washing plant need the room
    if (!up.stockloader && !up.wash) at(S.x1 - 9.6, 5.6, 0, 1800, () => { shade(g, 8600, 1500); const heap = (x, w, h, c, l) => { poly(c, [x, 0], [x + w * 0.12, h * 0.5], [x + w * 0.45, h], [x + w * 0.62, h * 0.96], [x + w * 0.9, h * 0.45], [x + w, 0]); poly(l, [x, 0], [x + w * 0.12, h * 0.5], [x + w * 0.45, h], [x + w * 0.5, h * 0.5], [x + w * 0.34, 0]); };
      rect(0, 0, 8600, 1500, '#77736c'); for (let y = 0; y < 1500; y += 500) for (let x = (y / 500 % 2) * -700; x < 8600; x += 1400) { const a = Math.max(0, x); rect(a + 20, y + 20, Math.min(8600, x + 1400) - a - 40, 460, '#96918a'); rect(a + 20, y + 440, Math.min(8600, x + 1400) - a - 40, 40, '#b9b2a6'); }
      heap(350, 2450, 1250, '#a98f62', '#d8bd86'); heap(3150, 2450, 1400, '#7d7a76', '#aaa69e'); heap(5950, 2350, 1050, '#8c7458', '#bb9f78'); for (const x of [-120, 2780, 5680, 8420]) { rect(x, 0, 330, 1100, '#8a857d'); rect(x, 1060, 330, 60, '#c9c1b2'); rect(x, 0, 60, 1100, '#aaa498'); } });
    // the site pickup is parked in front of the office
    const px = up.grapple && up.sales && up.early ? [S.x0 + 0.4, 7.4] : [S.x0 + 1.4, 7.5]; at(px[0], px[1], 5300, 1700, () => { g.scale(mm, mm); E.drawPickup(g, 0, 0, (v) => v / mm, sim.save && sim.save.company); });
  }
  // how far left of the stacker's head the picture goes (mm): in New the pickup stands in front, so the plant can be bigger
  function leftMm(sim, P, headX) {
    const up = sim.up; if (up.sikt) return Math.max(up.screen2 ? 18200 : 0, up.vsi && up.cone ? 18200 : up.vsi ? 14500 : up.cone ? 14200 : up.kjegle || up.hsi ? 11400 : 9900);
    return P.stock && P.stock.R > 0 ? Math.max(7600, (headX - P.stock.cx + P.stock.R) * sim.mmpx + 900) : 7600;
  }
  // "Show all": where the plant's ground line goes on the screen: low, with the rows that are in use standing above the gauges
  function frameAll(sim, Z, top, y0) {
    const up = sim.up, q = 1000 * Z / sim.mmpx, z = up.rail ? 19.8 : up.grapple || up.truck2 ? 12.9 : 9.9;
    return Math.max(top + (GY - y0) * Z, Math.min(E.H * 0.655, E.H - 345 - E.FB - z * q));
  }

  // ---------- the plant's own ground: cast shadows, the concrete slab, the ramp ----------
  // before the plant is drawn. World units; k: pixels per unit of g (camera included)
  let shC = null;
  function under(g, sim, weather, C, L, k) {
    const G = Machine.G, mm = sim.mmpx, P = (v) => v / mm, st = sim.stacker(), F0 = G.FEED, tr = sim.trGeom(), wet = wetOf(weather), winter = weather && weather.kind === 'snow';
    // soft shadows: the outline of everything that stands here, laid down on the ground to the right and towards you
    const x0 = st.head.x - (sim.up.cone ? P(14000) : 700), x1 = F0.x1 + 26000 / mm, y0 = 1070, y1 = 1130 + P(3400) + 330, farQ = qOf(sim, C) < 110, s = farQ ? clamp(520 / (y1 - y0), 0.02, 0.32) : clamp(260 / (y1 - y0), 0.01, 0.16), w = Math.min(farQ ? 2800 : 1400, (x1 - x0) * s), sx = w / (x1 - x0), h = (y1 - y0) * s;
    if (!shC) shC = E.off(1, 1); shC.width = Math.ceil(w); shC.height = Math.ceil(h);
    const q = shC.getContext('2d'), kx = -L.lx * 0.95, ky = 0.2; q.setTransform(sx, 0, 0, s, -x0 * sx, -y0 * s); q.fillStyle = '#000';
    const cast = (...p) => { q.beginPath(); p.forEach(([x, hh], i) => { const X = x + hh * kx, Y = 1130 + hh * ky; i ? q.lineTo(X, Y) : q.moveTo(X, Y); }); q.closePath(); q.fill(); };
    const box = (a, b, hh) => cast([a, 0], [a, hh], [b, hh], [b, 0]);
    box(-700, 270, 440); box(480, 1100, 870); cast([476, 870], [476, 1000], [1080, 1040], [1080, 870]);
    { const h0 = Math.max(20, 1130 - st.p0.y), h1 = 1130 - st.head.y; cast([st.p0.x, h0], [st.head.x, h1 + 20], [st.head.x, h1 - 60], [st.p0.x, h0 - 20]); }
    { const u = sim.up, hx = st.head.x; if (u.kjegle && u.cone) { const f = u.cone === 2 ? 1.32 : 1, c = hx - P(7700 + (f - 1) * 2600); box(c - P(2100 * f), c + P(2100 * f), P(5900 * f)); } if (u.power) box(hx + P(5700), hx + P(10500), P(2700)); }
    // drawn small, then blown up: that makes the edge soft without a filter (older iPhones have none)
    g.save(); g.globalAlpha = clamp(L.shadow * 1.75, 0, 0.62); g.imageSmoothingEnabled = true; g.drawImage(shC, x0, y0, shC.width / sx, shC.height / s); g.restore();
    // the concrete slab: its top seen from a little above, a chipped front edge in shade, dust washed up against it
    const a = -900, b = 1700, yt = 1108, ye = 1146, yb = 1166;
    { const c = g.createLinearGradient(0, ye, 0, yb + 46); c.addColorStop(0, 'rgba(24,20,24,.62)'); c.addColorStop(1, 'rgba(24,20,24,0)'); g.fillStyle = c; g.fillRect(a - 10, ye, b - a + 60, yb + 46 - ye); }
    const top = g.createLinearGradient(0, yt, 0, ye); const cc = winter ? [214, 220, 228] : wet ? [128, 126, 122] : [186, 178, 162]; top.addColorStop(0, rgb(mul(cc, 0.8))); top.addColorStop(1, rgb(cc)); g.fillStyle = top; g.fillRect(a, yt, b - a, ye - yt);
    g.fillStyle = E.pat('noise'); g.fillRect(a, yt, b - a, ye - yt); 
    const fr = g.createLinearGradient(0, ye, 0, yb); fr.addColorStop(0, rgb(mul(cc, 0.62))); fr.addColorStop(1, rgb(mul(cc, 0.42))); g.fillStyle = fr; g.fillRect(a, ye, b - a, yb - ye);
    g.fillStyle = 'rgba(255,250,236,.55)'; g.fillRect(a, ye - 2.5, b - a, 2.5);
    g.fillStyle = 'rgba(30,26,24,.35)'; for (let x = a + 330; x < b; x += 330) { g.beginPath(); g.moveTo(x + 8, yt); g.lineTo(x + 11, yt); g.lineTo(x + 3, yb); g.lineTo(x, yb); g.fill(); }
    { const N = E.makeNoise(5); for (let i = 0; i < 90; i++) { const x = a + N.r() * (b - a), r = 3 + N.r() * 12; g.fillStyle = N.r() < 0.5 ? 'rgba(40,34,30,.2)' : 'rgba(255,248,230,.2)'; g.beginPath(); g.ellipse(x, yt + 4 + N.r() * (ye - yt - 6), r, r * 0.22, 0, 0, TAU); g.fill(); } }
    // the slab in the shade of the machine
    { const c = g.createLinearGradient(0, yt, 0, ye); c.addColorStop(0, 'rgba(20,18,26,.6)'); c.addColorStop(1, 'rgba(20,18,26,.34)'); g.fillStyle = c; g.beginPath(); g.moveTo(-700, yt); g.lineTo(1100, yt); g.lineTo(1100 + 60, ye); g.lineTo(-690, ye); g.fill(); }
    // feet: the frame stands on concrete blocks, dark between them
    { const y = G.BOT + 44; g.fillStyle = '#1b1c20'; g.fillRect(500, y, 600, 1120 - y); for (const x of [650, 800, 950, 1046]) { const c = g.createLinearGradient(x, 0, x + 54, 0); c.addColorStop(0, '#a49d90'); c.addColorStop(1, '#5d5a57'); g.fillStyle = c; g.fillRect(x, y, 54, 1128 - y); g.fillStyle = 'rgba(10,10,14,.45)'; g.fillRect(x, y, 54, 10); } }
    // the front curb of the belt pit
    { const xa = G.BELT_X0 - 96, xb = G.BELT_X1 + 130, y = G.BELT_Y + 68, sh = g.createLinearGradient(0, y + 26, 0, y + 74); sh.addColorStop(0, 'rgba(24,20,24,.6)'); sh.addColorStop(1, 'rgba(24,20,24,0)');
      g.fillStyle = '#3b3a3a'; g.beginPath(); g.moveTo(G.BELT_X0 - 66, 1128); g.lineTo(G.BELT_X1 + 98, 1128); g.lineTo(xb, y + 6); g.lineTo(xa, y + 6); g.fill();
      g.fillStyle = sh; g.beginPath(); g.moveTo(xa - 4, y + 26); g.lineTo(xb, y + 26); g.lineTo(xb + 46, y + 74); g.lineTo(xa + 20, y + 74); g.fill();
      const t = g.createLinearGradient(xa, 0, xb, 0); t.addColorStop(0, rgb(mix(cc, [255, 246, 226], 0.3))); t.addColorStop(1, rgb(mul(cc, 0.86)));
      g.fillStyle = t; g.beginPath(); g.moveTo(xa + 4, y); g.lineTo(xb - 4, y); g.lineTo(xb + 6, y + 15); g.lineTo(xa - 6, y + 15); g.fill(); g.fillStyle = E.pat('noise'); g.fill();
      const f = g.createLinearGradient(0, y + 15, 0, y + 30); f.addColorStop(0, rgb(mul(cc, 0.6))); f.addColorStop(1, rgb(mul(cc, 0.42))); g.fillStyle = f; g.fillRect(xa - 6, y + 15, xb - xa + 12, 15);
      g.fillStyle = 'rgba(255,250,236,.6)'; g.fillRect(xa - 6, y + 13.5, xb - xa + 12, 2);
      // the slab is cut open here: its edges down to the curb
      for (const [x, dx, c] of [[G.BELT_X0 - 66, xa - G.BELT_X0 + 66, 0.95], [G.BELT_X1 + 98, xb - G.BELT_X1 - 98, 0.66]]) { const s2 = dx < 0 ? -1 : 1; g.fillStyle = rgb(mul(cc, c)); g.beginPath(); g.moveTo(x, 1122); g.lineTo(x + s2 * 14, 1122); g.lineTo(x + dx + s2 * 16, y + 14); g.lineTo(x + dx, y + 8); g.fill(); }
    }
    // small things on the slab get a shadow of their own
    { let x = (sim.up.scalper ? 1240 + Math.max(P(2600), sim.fillShape().R * 1.2) : 1180) + P(400); const el = (x2, w2) => { const r = g.createRadialGradient(0, 0, 0, 0, 0, w2 * 0.62); r.addColorStop(0, 'rgba(16,14,20,.6)'); r.addColorStop(0.6, 'rgba(16,14,20,.34)'); r.addColorStop(1, 'rgba(16,14,20,0)'); g.save(); g.translate(x2 + w2 * 0.6, 1132); g.scale(1, 0.14); g.fillStyle = r; g.beginPath(); g.arc(0, 0, w2 * 0.62, 0, TAU); g.fill(); g.restore(); }; el(x, P(1300)); x += P(1550); for (let i = 0; i < 2; i++) { if (x + P(580) > F0.x1 - P(300)) break; el(x, P(700)); x += P(700); } }
    void tr;
  }
  // the earth ramp: loose fill with a sunlit crown, a shaded side and stones that have rolled down to its foot
  function ramp(g, sim, weather) {
    const F0 = Machine.G.FEED, mm = sim.mmpx, rY = sim.trGeom().rampY, xA = F0.x1 + 30, xB = F0.x1 + 12000 / mm, xC = xB + 9000 / mm, wet = wetOf(weather), winter = weather && weather.kind === 'snow', N = E.makeNoise(23), foot = 1130 + Math.min(120, 420 / mm);
    const base = winter ? [196, 202, 212] : wet ? [104, 90, 74] : [158, 136, 106];
    const sh = g.createLinearGradient(0, foot - 20, 0, foot + 70); sh.addColorStop(0, 'rgba(24,20,24,.45)'); sh.addColorStop(1, 'rgba(24,20,24,0)'); g.fillStyle = sh; g.fillRect(xA, foot - 20, xC - xA, 90);
    const side = (dy) => { g.beginPath(); g.moveTo(xA, foot + dy); g.lineTo(xA, rY); g.lineTo(xB, rY); g.lineTo(xC, 1130); const n = 40; for (let i = 0; i <= n; i++) g.lineTo(xC + (xA - xC) * i / n, foot + dy + (N.h(i * 7, 3) - 0.5) * 22 - (i < 3 ? (3 - i) * (foot - 1130) / 3 : 0)); g.closePath(); };
    const c = g.createLinearGradient(0, rY, 0, foot); c.addColorStop(0, rgb(mul(base, 0.86))); c.addColorStop(1, rgb(mix(mul(base, 0.52), [70, 80, 110], 0.18))); side(0); g.fillStyle = c; g.fill();
    g.save(); g.clip(); const t = E.layers.gravel, pt = g.createPattern(t, 'repeat'), k = 3000 / mm / 512; pt.setTransform(new DOMMatrix([k, 0, 0, k, xA, rY])); g.globalAlpha = 0.3; g.fillStyle = pt; if (1000 / mm * E.view.camZ > 25) g.fillRect(xA, rY, xC - xA, foot + 20 - rY); g.globalAlpha = 1;
    for (let i = 0; i < 46; i++) { const x = xA + N.r() * (xC - xA), w = 60 + N.r() * 240, up = N.r() < 0.45; g.fillStyle = up ? 'rgba(255,236,200,.1)' : 'rgba(30,26,40,.14)'; g.beginPath(); g.moveTo(x, rY); g.lineTo(x + w * 0.5, rY); g.lineTo(x + w * 1.1, foot + 10); g.lineTo(x - w * 0.1, foot + 10); g.fill(); }
    g.restore();
    const cr = Math.max(9, 160 / mm); g.fillStyle = rgb(mix(base, [255, 240, 208], winter ? 0.6 : 0.5)); g.beginPath(); g.moveTo(xA, rY - 2); g.lineTo(xB, rY - 2); g.lineTo(xC, 1129); g.lineTo(xC - 30, 1131); g.lineTo(xB, rY + cr); g.lineTo(xA, rY + cr); g.fill();
    const w = g.createLinearGradient(xA - 10, 0, xA + 34, 0); w.addColorStop(0, '#b4ac9d'); w.addColorStop(1, '#6d6964'); g.fillStyle = w; g.fillRect(xA - 10, rY - 8, 44, foot - rY); g.fillStyle = 'rgba(255,250,236,.6)'; g.fillRect(xA - 10, rY - 8, 44, 4);
  }
  // cast concrete: x0..x1, from yT down to yB; lit from the left, board marks, tie holes, a sunlit top
  function concrete(g, x0, x1, yT, yB, path) {
    g.save(); g.beginPath(); if (path) path(); else g.rect(x0, yT, x1 - x0, yB - yT); g.clip();
    const c = g.createLinearGradient(x0, yT, x0 + (x1 - x0) * 0.25, yB); c.addColorStop(0, '#a8a195'); c.addColorStop(0.55, '#827d76'); c.addColorStop(1, '#5b5957'); g.fillStyle = c; g.fillRect(x0, yT, x1 - x0, yB - yT);
    g.fillStyle = E.pat('noise'); g.fillRect(x0, yT, x1 - x0, yB - yT);
    for (let y = yT + 96; y < yB; y += 118) { g.fillStyle = 'rgba(30,28,32,.3)'; g.fillRect(x0, y, x1 - x0, 2.5); g.fillStyle = 'rgba(255,250,236,.16)'; g.fillRect(x0, y + 2.5, x1 - x0, 2); }
    for (let x = Math.ceil(x0 / 230) * 230 + 100; x < x1; x += 230) { g.fillStyle = 'rgba(30,28,32,.22)'; g.fillRect(x, yT, 2.5, yB - yT); for (let y = yT + 58; y < yB - 30; y += 118) for (const o of [-60, 60]) { g.fillStyle = 'rgba(24,22,26,.5)'; g.beginPath(); g.arc(x + o, y, 4.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,250,236,.22)'; g.beginPath(); g.arc(x + o + 1.5, y + 2, 4.5, 0.2, 1.6); g.fill(); } }
    const N = E.makeNoise(9 + (x0 | 0)); for (let i = 0; i < (x1 - x0) / 26; i++) { const x = x0 + N.r() * (x1 - x0), l = 40 + N.r() * 220, s = g.createLinearGradient(0, yT, 0, yT + l); s.addColorStop(0, 'rgba(40,34,32,.2)'); s.addColorStop(1, 'rgba(40,34,32,0)'); g.fillStyle = s; g.fillRect(x, yT, 3 + N.r() * 12, l); }
    const d = g.createLinearGradient(0, yB - 130, 0, yB); d.addColorStop(0, 'rgba(150,128,98,0)'); d.addColorStop(1, 'rgba(150,128,98,.4)'); g.fillStyle = d; g.fillRect(x0, yB - 130, x1 - x0, 130);
    g.fillStyle = '#cfc7b6'; g.fillRect(x0, yT, x1 - x0, 11); g.fillStyle = 'rgba(255,250,236,.6)'; g.fillRect(x0, yT, x1 - x0, 2.5); g.fillStyle = 'rgba(24,22,28,.34)'; g.fillRect(x0, yT + 11, x1 - x0, 5);
    g.restore();
  }
  // the belt pit under the jaw (machine back layer): a room with a lit side wall, a floor and shade under the crusher
  function pit(g) {
    const G = Machine.G, a = G.BELT_X0 - 60, b = G.BELT_X1 + 80, yT = G.BOT + 40, yB = G.BELT_Y + 70;
    const w = g.createLinearGradient(0, yT, 0, yB); w.addColorStop(0, '#0e0f12'); w.addColorStop(0.3, '#1c1e22'); w.addColorStop(1, '#33353a'); g.fillStyle = w; g.fillRect(a, yT, b - a, yB - yT);
    g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = a + 90; x < b; x += 150) g.fillRect(x, 1124, 2, yB - 1124);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(a, 1176, b - a, 2);
    // the slab's edge at the back of the pit, half in shade
    const e = g.createLinearGradient(a, 0, b, 0); e.addColorStop(0, '#8d877c'); e.addColorStop(0.2, '#55524e'); e.addColorStop(1, '#4a4846'); g.fillStyle = e; g.fillRect(a, 1120, b - a, 9); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(a, 1129, b - a, 5);
    // side walls: the right one faces the light
    g.fillStyle = '#17181b'; g.beginPath(); g.moveTo(a, yT); g.lineTo(a + 24, 1124); g.lineTo(a + 24, yB - 26); g.lineTo(a, yB); g.fill();
    const r = g.createLinearGradient(b - 34, 0, b, 0); r.addColorStop(0, '#5c5a57'); r.addColorStop(1, '#a29b8d'); g.fillStyle = r; g.beginPath(); g.moveTo(b, 1120); g.lineTo(b - 26, 1132); g.lineTo(b - 26, yB - 26); g.lineTo(b, yB); g.fill();
    const f = g.createLinearGradient(0, yB - 26, 0, yB); f.addColorStop(0, '#3a3a3c'); f.addColorStop(1, '#5d5953'); g.fillStyle = f; g.beginPath(); g.moveTo(a + 24, yB - 26); g.lineTo(b - 26, yB - 26); g.lineTo(b, yB); g.lineTo(a, yB); g.fill();
    // belt frame and its legs
    for (let x = G.BELT_X0 + 30; x < G.BELT_X1 + 30; x += 92) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + 14, yB - 8, 20, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#4b4f55'; g.fillRect(x, G.BELT_Y + 40, 12, yB - 8 - G.BELT_Y - 40); g.fillStyle = '#7b8087'; g.fillRect(x, G.BELT_Y + 40, 3, yB - 8 - G.BELT_Y - 40); }
    const i = g.createLinearGradient(0, G.BELT_Y + 30, 0, G.BELT_Y + 48); i.addColorStop(0, '#7d838a'); i.addColorStop(0.25, '#565b61'); i.addColorStop(1, '#2c2f33'); g.fillStyle = i; g.fillRect(G.BELT_X0 - 30, G.BELT_Y + 30, G.BELT_X1 - G.BELT_X0 + 70, 18);
  }
  // welded ribs across the frame: a lit top edge, a face, and the shadow they throw
  function ribs(g, x0, x1, off = 0) {
    const G = Machine.G; for (let y = 420; y < G.BOT; y += 150) { const s = g.createLinearGradient(0, y + 14, 0, y + 46); s.addColorStop(0, 'rgba(12,14,24,.42)'); s.addColorStop(1, 'rgba(12,14,24,0)'); g.fillStyle = s; g.fillRect(x0 + off, y + 14, x1 - x0 - off, 32); g.fillStyle = 'rgba(12,14,24,.16)'; g.fillRect(x0, y, x1 - x0, 14); g.fillStyle = 'rgba(255,244,218,.4)'; g.fillRect(x0, y - 3, x1 - x0, 4); }
  }
  // the finish of a machine picture: warm light from the upper left and cool shade to the lower right, and a thin
  // bright rim along every edge that faces the sun. c: the canvas, k: pixels per unit, box: the lit area in canvas pixels
  let rimC = null;
  function finish(c, k, o = {}) {
    const g = c.getContext('2d'), w = c.width, h = c.height; if (!w || !h) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (!rimC) rimC = E.off(1, 1); rimC.width = w; rimC.height = h; const r = rimC.getContext('2d'), d = Math.max(1, (o.rim || 3.2) * k);
    r.drawImage(c, 0, 0); r.globalCompositeOperation = 'destination-out'; r.drawImage(c, d * 0.8, d); r.globalCompositeOperation = 'source-in'; r.fillStyle = 'rgb(255,240,208)'; r.fillRect(0, 0, w, h);
    if (o.light !== 0) { g.globalCompositeOperation = 'source-atop'; const a = o.light || 1, [lx, ly, lw, lh] = o.box || [0, 0, w, h], l = g.createLinearGradient(lx, ly, lx + lw * 0.55 + (o.dx || 0), ly + lh); l.addColorStop(0, `rgba(255,232,186,${0.2 * a})`); l.addColorStop(0.45, 'rgba(255,232,186,0)'); l.addColorStop(1, `rgba(18,26,56,${0.34 * a})`); g.fillStyle = l; g.fillRect(0, 0, w, h); }
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = o.rimA ?? 0.6; g.drawImage(rimC, 0, 0); g.restore(); rimC.width = 1; rimC.height = 1;
  }
  // the far cheek of the chamber: cool and darker the deeper it goes, so the stones stand out against it
  function chamber(g) {
    const G = Machine.G; g.save(); g.beginPath(); g.moveTo(60, 270); g.lineTo(G.FX + 60, 270); g.lineTo(G.FX + 60, G.BOT + 40); g.lineTo(250, G.BOT + 40); g.clip(); const a = g.createLinearGradient(0, 270, 0, G.BOT + 40); a.addColorStop(0, 'rgba(14,20,34,.18)'); a.addColorStop(0.5, 'rgba(12,16,28,.46)'); a.addColorStop(1, 'rgba(8,10,18,.68)'); g.fillStyle = a; g.fillRect(60, 270, G.FX, G.BOT - 230);
    const s = g.createLinearGradient(G.FX - 20, 0, G.FX + 60, 0); s.addColorStop(0, 'rgba(6,8,14,0)'); s.addColorStop(1, 'rgba(6,8,14,.5)'); g.fillStyle = s; g.fillRect(G.FX - 20, 270, 80, G.BOT - 230); g.restore();
  }
  // the flywheel is drawn once and turned; its light stays where the sun is
  let fly = null;
  function flywheel(ctx, sim, R, cx, cy, k) {
    const p = sim.tier.paint[0], key = [R, p.join(), k].join('|');
    if (!fly || fly.key !== key) {
      if (fly) { E.drop(fly.a); E.drop(fly.b); } const n = R * 2 + 8, a = E.off(n * k, n * k), b = E.off(n * k * 0.5, n * k * 0.5), g = a.getContext('2d'), s = b.getContext('2d'), o = R + 4;
      g.setTransform(k, 0, 0, k, o * k, o * k); const col = (t) => rgb(mix(p, t < 0 ? [10, 16, 34] : [255, 240, 210], Math.abs(t)));
      g.fillStyle = col(-0.42); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.beginPath(); g.moveTo(R * 0.12, -16); g.lineTo(R * 0.86, -28); g.lineTo(R * 0.86, 28); g.lineTo(R * 0.12, 16); g.fill(); g.fillStyle = col(-0.2); g.beginPath(); g.moveTo(R * 0.12, -8); g.lineTo(R * 0.86, -16); g.lineTo(R * 0.86, 16); g.lineTo(R * 0.12, 8); g.fill(); g.fillStyle = col(-0.42); g.restore(); }
      const ring = (r0, r1, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r1, 0, TAU); g.arc(0, 0, r0, 0, TAU, true); g.fill(); };
      ring(R * 0.84, R, col(-0.14)); ring(R * 0.84, R * 0.865, col(-0.5)); g.strokeStyle = 'rgba(6,10,20,.4)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, R * (0.9 + i * 0.025), 0, TAU); g.stroke(); }
      ring(0, R * 0.17, '#2a2d32'); ring(0, R * 0.1, '#585d64'); g.fillStyle = '#ffc23a'; g.fillRect(R * 0.7, -7, R * 0.14, 14);
      // the light: only on the rim
      s.setTransform(k * 0.5, 0, 0, k * 0.5, o * k * 0.5, o * k * 0.5); s.lineWidth = R * 0.16; const l = s.createLinearGradient(-R * 0.7, -R * 0.75, R * 0.7, R * 0.75); l.addColorStop(0, 'rgba(255,240,206,.5)'); l.addColorStop(0.4, 'rgba(255,240,206,0)'); l.addColorStop(0.6, 'rgba(8,14,34,0)'); l.addColorStop(1, 'rgba(8,14,34,.55)'); s.strokeStyle = l; s.beginPath(); s.arc(0, 0, R * 0.92, 0, TAU); s.stroke();
      s.lineWidth = 4; const e = s.createLinearGradient(-R * 0.7, -R * 0.75, R * 0.2, R * 0.2); e.addColorStop(0, 'rgba(255,248,226,.95)'); e.addColorStop(0.8, 'rgba(255,248,226,0)'); s.strokeStyle = e; s.beginPath(); s.arc(0, 0, R - 2, 0, TAU); s.stroke();
      fly = { key, a, b };
    }
    const n = R * 2 + 8; ctx.save(); ctx.translate(cx, cy); ctx.save(); ctx.rotate(sim.m.theta); ctx.drawImage(fly.a, -n / 2, -n / 2, n, n); ctx.restore(); ctx.drawImage(fly.b, -n / 2, -n / 2, n, n); ctx.restore();
  }
  // a heap's shadow on the ground (every frame: the heaps grow)
  function pileShadow(ctx, cx, R, Hh, L) {
    if (R < 6) return; const kx = -L.lx * 1.0, ky = 0.2; ctx.fillStyle = `rgba(22,18,28,${clamp(L.shadow * 1.05, 0, 0.42)})`; ctx.beginPath(); ctx.moveTo(cx - R, GY); ctx.lineTo(cx + Hh * kx - R * 0.12, GY + Hh * ky); ctx.quadraticCurveTo(cx + Hh * kx, GY + Hh * ky * 1.12, cx + Hh * kx + R * 0.15, GY + Hh * ky * 0.96); ctx.lineTo(cx + R * 1.06, GY); ctx.closePath(); ctx.fill();
  }
  // the two pictures in Settings → Graphics (300×274, the same place and moment)
  const thumb = { classic: 'data:image/webp;base64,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', new: 'data:image/webp;base64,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' };
  return { thumb, set, bind, get on() { return on; }, get asked() { return asked; }, told, size, shade, kitLayer, kitDone, props, leftMm, frameAll, get tag() { return on ? 'N' : ''; }, light, sky, range, faceGen, gravelGen, faceTop, planeMap, band, far, yard, under, ramp, concrete, pit, ribs, finish, chamber, flywheel, pileShadow };
})();
