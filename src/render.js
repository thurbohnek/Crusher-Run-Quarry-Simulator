'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   render.js — canvas renderer.
   Static art (sky, quarry, machine frame) is cached per day;
   moving parts, rocks, fines, dust and tools draw every frame.
   Light follows the sun through the shift (07–15) and the weather.
   ============================================================ */
const Render = (() => {
  // the board is 720 units wide; its height H follows the screen (1280 at 9:16, up to 1656 on a tall phone), CY is its middle.
  // The machine layers are pictures of the world, always WH high.
  const W = 720, WH = 1280; let H = 1280, CY = 640;
  let cv, ctx, signK = 1, RS = 1, QK = 1, dpr = 1, spriteBudget = 4;
  let layers = {}, tex = {}, view = { hour: 7, sunA: -0.6, month: null }, fxp = { dust: [], sparks: [], chips: [], flashes: [], drops: [] };
  let lastKey = '', dayInfo = null, lowQ = false;
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  function init(canvas) { cv = canvas; scr = ctx = cv.getContext('2d'); makeTextures(); }
  function resize(cssW, cssH, ratio) {
    dpr = ratio; cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    signK = W / Math.max(1, cssW); RS = cv.width / W; lastKey = '';
    H = Math.max(WH, Math.round(W * cssH / Math.max(1, cssW))); CY = H / 2;
  }
  // the part of the board a notch / gesture bar covers, in units: SB lifts the scale bar with the tool bar; FT and FB
  // move the view, taken from the extra height of a tall board only (the plant never gets smaller than at 9:16)
  let SB = 0, FT = 0, FB = 0;
  function setInsets(t, b) { const k = Math.min(1, (H - WH) / Math.max(1, t + b)); SB = b; FT = t * k; FB = b * k; return (FT - FB) / 2; }
  const RC_X = {};   // (what the measuring page on a phone turns off, and its list of what was painted: Render.probe, developer mode)
  function note(what, mpx, ms) { if (RC_X.log) RC_X.log(what, mpx, ms); }   // ms: how long it took, for work that may be dear without painting much
  function off(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); if (RC_X.log) note('nytt lerret', c.width * c.height / 1e6); return c; }

  // ---------- procedural textures ----------
  function makeTextures() {
    // brushed / blasted steel noise
    const n = off(256, 256), g = n.getContext('2d'), id = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) { const v = 128 + (Math.random() - 0.5) * 50 + (Math.random() < 0.02 ? -50 : 0); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 38; }
    g.putImageData(id, 0, 0);
    tex.noise = n;
    // rust / grime blotches
    const r = off(256, 256), gr = r.getContext('2d');
    for (let i = 0; i < 70; i++) { const x = Math.random() * 256, y = Math.random() * 256, rad = 4 + Math.random() * 26; const rg = gr.createRadialGradient(x, y, 0, x, y, rad); rg.addColorStop(0, `rgba(${110 + Math.random() * 40},${52 + Math.random() * 20},${24},${0.12 + Math.random() * 0.22})`); rg.addColorStop(1, 'rgba(110,52,24,0)'); gr.fillStyle = rg; gr.beginPath(); gr.arc(x, y, rad, 0, TAU); gr.fill(); }
    for (let i = 0; i < 40; i++) { const x = Math.random() * 256, y = Math.random() * 256; gr.strokeStyle = `rgba(90,44,20,${0.08 + Math.random() * 0.12})`; gr.lineWidth = 1 + Math.random() * 2; gr.beginPath(); gr.moveTo(x, y); gr.lineTo(x + (Math.random() - .5) * 4, y + 20 + Math.random() * 50); gr.stroke(); }
    tex.rust = r;
    // dust puff sprite
    const d = off(64, 64), gd = d.getContext('2d'), rg = gd.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    gd.fillStyle = rg; gd.fillRect(0, 0, 64, 64); tex.puff = d;
    // grating for the catwalk
    const gt = off(24, 24), gg = gt.getContext('2d'); gg.fillStyle = '#3b3d3f'; gg.fillRect(0, 0, 24, 24); gg.fillStyle = '#1f2022'; gg.fillRect(3, 3, 7, 18); gg.fillRect(14, 3, 7, 18); tex.grate = gt;
    // fine grain of a rock face: speckle and short cracks, grey around 50% for an overlay pass
    { const rg2 = off(256, 256), q = rg2.getContext('2d'), N = makeNoise(5), im = q.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = 128 + (N.fbm(x / 24, y / 24, 4) - 0.5) * 90 + (Math.random() - 0.5) * 40, o = (y * 256 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; } q.putImageData(im, 0, 0);
      for (let i = 0; i < 900; i++) { const v = Math.random() < 0.5 ? 60 : 200; q.fillStyle = `rgba(${v},${v},${v},.35)`; q.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); } tex.rockgrain = rg2; }
  }
  const patC = {};
  function pat(name) { return patC[name] || (patC[name] = ctx.createPattern(tex[name], 'repeat')); }

  // ---------- light ----------
  // daylight by season (a northern quarry): sunrise and sunset per month, and how dark it is at an hour
  const SUNRISE = [9.0, 8.0, 6.7, 5.3, 4.2, 3.4, 3.8, 5.0, 6.3, 7.5, 8.6, 9.3];
  const SUNSET = [15.2, 16.6, 18.0, 19.6, 21.2, 22.6, 22.2, 20.8, 19.3, 17.8, 16.2, 15.0];
  function darkness(hour, month) {
    if (month == null) return 0;
    const r = SUNRISE[month], st = SUNSET[month];
    return clamp(Math.max((r + 0.5 - hour) / 1.3, (hour - (st - 0.5)) / 1.3), 0, 1);
  }
  function lightAt(hour, weather) {
    // sun from the left in the morning, right in the afternoon; low and warm at the ends
    if (Look.on) return Look.light(hour, weather, darkness(hour, view.month));
    const u = clamp((hour - 7) / 8, 0, 1);
    const ang = lerp(-2.35, -0.8, u);                       // direction the light comes FROM (screen)
    const warm = 1 - Math.sin(u * Math.PI);
    const over = weather && (weather.kind === 'overcast' || weather.kind === 'rain' || weather.kind === 'snow' || weather.kind === 'fog');
    const col = over ? [214, 218, 222] : mixc([255, 248, 236], [255, 206, 150], warm * 0.8);
    const dk = darkness(hour, view.month);
    return { lx: Math.cos(ang), ly: Math.sin(ang), col: dk > 0 ? mixc(col, [150, 170, 215], dk * 0.6) : col, contrast: (over ? 0.45 : 1) * (1 - dk * 0.5), shadow: (over ? 0.12 : 0.26) * (1 - dk * 0.7), sx: -Math.cos(ang) * 7, sy: 8, dark: dk };
  }

  // ---------- far scene: sky, mountain range, the quarry face, the gravel yard ----------
  // value noise for the procedural paintings (deterministic per seed)
  function makeNoise(seed) {
    const P = new Uint8Array(512); let sd = seed | 0 || 1; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 256; i++) P[256 + i] = P[i];
    const V = new Float32Array(256); for (let i = 0; i < 256; i++) V[i] = r();
    const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, a = xi & 255, b = yi & 255;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const v00 = V[P[P[a] + b]], v10 = V[P[P[a + 1] + b]], v01 = V[P[P[a] + b + 1]], v11 = V[P[P[a + 1] + b + 1]];
      return v00 + (v10 - v00) * u + (v01 - v00) * v + (v00 - v10 - v01 + v11) * u * v; };
    const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); t += a; a *= 0.5; f *= 2.03; } return s / t; };
    const h = (x, y) => V[P[P[x & 255] + (y & 255)]];
    return { n2, fbm, h, r };
  }
  function skyCols(weather, L) {
    const over = L.contrast < 1, snow = weather.kind === 'snow';
    if (snow) return { top: [138, 146, 154], mid: [186, 192, 198], hor: [214, 218, 220], over };
    if (over) return { top: [118, 128, 138], mid: [168, 175, 181], hor: [204, 206, 204], over };
    return { top: mixc([58, 110, 172], [80, 112, 160], 0.2), mid: mixc([140, 180, 214], L.col, 0.12), hor: mixc([222, 226, 222], L.col, 0.35), over };
  }
  // the sky fills the whole screen; the sun sits where the light comes from
  // k: pixels per unit (the sky is only ever drawn at half resolution, so it is built at that size)
  function buildBg(save, weather, hour, k = RS) {
    if (Look.on) return Look.sky(save, weather, hour, k);
    const c = off(W * k, H * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    const L = lightAt(hour, weather), S = skyCols(weather, L);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.75);
    sky.addColorStop(0, rgb(S.top)); sky.addColorStop(0.45, rgb(S.mid)); sky.addColorStop(1, rgb(S.hor));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const sx = W / 2 - L.lx * 330, sy = 150 + (1 - Math.abs(L.ly)) * 120;
    if (!S.over) {
      const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 420); sg.addColorStop(0, rgb(mixc(L.col, [255, 255, 255], 0.4), 0.85)); sg.addColorStop(0.08, rgb(L.col, 0.5)); sg.addColorStop(0.35, rgb(L.col, 0.16)); sg.addColorStop(1, rgb(L.col, 0));
      g.fillStyle = sg; g.fillRect(0, 0, W, H);
    }
    // clouds: soft heaps with lit tops and grey bellies; overcast is a layered deck
    const N = makeNoise(31 + (save ? save.day : 0) * 7), R = N.r;
    const cloud = (x, y, w, h, lit, dark, a) => {
      for (let i = 0; i < 26; i++) {
        const px = x + (R() - 0.5) * w, py = y + (R() - 0.5) * h * 0.5 - Math.sin((px - x) / w * Math.PI + Math.PI / 2) * h * 0.25, r = h * (0.35 + R() * 0.45);
        const cg = g.createRadialGradient(px - L.lx * r * 0.25, py - r * 0.35, r * 0.1, px, py, r);
        cg.addColorStop(0, rgb(lit, a * 0.6)); cg.addColorStop(0.5, rgb(mixc(lit, dark, 0.45), a * 0.4)); cg.addColorStop(1, rgb(dark, 0));
        g.fillStyle = cg; g.beginPath(); g.ellipse(px, py, r * 1.5, r, 0, 0, TAU); g.fill();
      }
    };
    if (S.over) {
      // a layered stratus deck: long soft bands, darker bellies, a brighter gap low over the hills
      for (let i = 0; i < 70; i++) { const y = 20 + Math.pow(R(), 1.4) * 520, x = R() * W, w = 160 + R() * 340, h = 14 + R() * 30, dk = R() < 0.55;
        const cg = g.createRadialGradient(x, y, 0, x, y, w); const cc = dk ? mixc(S.top, [60, 64, 70], 0.25) : mixc(S.mid, [236, 236, 234], 0.3);
        cg.addColorStop(0, rgb(cc, 0.22)); cg.addColorStop(1, rgb(cc, 0)); g.fillStyle = cg; g.save(); g.translate(x, y); g.scale(1, h / w); g.beginPath(); g.arc(0, 0, w, 0, TAU); g.fill(); g.restore(); }
      const gap = g.createLinearGradient(0, 420, 0, 640); gap.addColorStop(0, rgb(S.hor, 0)); gap.addColorStop(1, rgb(mixc(S.hor, [255, 255, 255], 0.2), 0.5)); g.fillStyle = gap; g.fillRect(0, 420, W, 220);
    } else {
      for (let i = 0; i < 6; i++) cloud(R() * W, 90 + R() * 260, 140 + R() * 160, 50 + R() * 50, mixc([255, 255, 255], L.col, 0.25), mixc(S.mid, [110, 118, 132], 0.45), 0.7);
      g.globalAlpha = 0.25; for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2 + R() * 4; g.beginPath(); const y = 40 + R() * 90, x = R() * W; g.moveTo(x - 120, y); g.quadraticCurveTo(x, y - 8, x + 140, y + 4); g.stroke(); } g.globalAlpha = 1;
    }
    if (weather.kind === 'fog') { g.fillStyle = 'rgba(214,218,220,.55)'; g.fillRect(0, 0, W, H); }
    return c;
  }
  // what stands behind each of the other quarries, painted into the mountains: high peaks at Northern Ridge, the sea and the
  // port at Harbour Cliffs, a dark table mountain at Black Fell. (Quarry 0 is the view the game always had)
  function quarryView(g, q, S, RW, ridge, winter) {
    if (q === 1) { ridge(392, 330, 5.2, [84, 98, 118], 0.22, winter ? 250 : 190, 21.4); ridge(424, 120, 6.4, [58, 70, 76], 0.12, winter ? 350 : null, 12.2); }
    if (q === 3) {
      const c = mixc([52, 56, 66], S.hor, 0.16), d = mixc([38, 41, 49], S.hor, 0.12); g.fillStyle = rgb(c); g.beginPath(); g.moveTo(0, 440); g.lineTo(0, 330); g.lineTo(330, 300); g.lineTo(520, 176); g.lineTo(1010, 160); g.lineTo(1180, 262); g.lineTo(RW, 318); g.lineTo(RW, 440); g.fill();
      g.fillStyle = rgb(d); for (let i = 0; i < 44; i++) { const x = 505 + i * 12, y = 180 - i * 0.36; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 5, y + 6); g.lineTo(x + 3 + (i % 3) * 4, y + 62 + (i * 37) % 46); g.lineTo(x - 4, y + 56 + (i * 23) % 40); g.fill(); }
      g.fillStyle = rgb(mixc(c, [255, 255, 255], 0.14)); g.beginPath(); g.moveTo(520, 176); g.lineTo(1010, 160); g.lineTo(1022, 168); g.lineTo(512, 185); g.fill();
    }
    if (q === 2) {
      const w = g.createLinearGradient(0, 316, 0, 440); w.addColorStop(0, rgb(mixc([96, 136, 152], S.hor, 0.45))); w.addColorStop(1, rgb(mixc([52, 96, 116], S.hor, 0.12))); g.fillStyle = w; g.fillRect(0, 316, RW, 130);
      g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 90; i++) { const y = 322 + ((i * 53) % 100), l = 12 + (y - 316) * 0.4; g.fillRect((i * 211) % RW, y, l, 1.4); }
      quarryPort(g, (c) => rgb(mixc(c, S.hor, 0.22)));
    }
  }
  function quarryPort(g, far) {
      const crane = (x, k) => { g.strokeStyle = far([176, 118, 30]); g.lineWidth = 5 * k; g.beginPath(); g.moveTo(x, 410); g.lineTo(x + 10 * k, 410 - 92 * k); g.lineTo(x + 34 * k, 410 - 92 * k); g.lineTo(x + 44 * k, 410); g.moveTo(x - 62 * k, 410 - 84 * k); g.lineTo(x + 70 * k, 410 - 84 * k); g.moveTo(x + 22 * k, 410 - 112 * k); g.lineTo(x - 56 * k, 410 - 84 * k); g.moveTo(x + 22 * k, 410 - 112 * k); g.lineTo(x + 64 * k, 410 - 84 * k); g.moveTo(x + 22 * k, 410 - 112 * k); g.lineTo(x + 22 * k, 410 - 84 * k); g.stroke(); };
      g.fillStyle = far([92, 90, 86]); g.fillRect(860, 402, 420, 20); crane(930, 1); crane(1090, 1.1);                                          // the quay and two harbour cranes
      g.fillStyle = far([132, 44, 34]); g.beginPath(); g.moveTo(520, 372); g.lineTo(748, 372); g.lineTo(728, 396); g.lineTo(540, 396); g.fill(); g.fillStyle = far([226, 224, 214]); g.fillRect(696, 344, 36, 28); g.fillStyle = far([46, 50, 58]); g.fillRect(706, 330, 12, 16); g.fillStyle = far([140, 134, 122]); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(538 + i * 38, 372); g.lineTo(554 + i * 38, 360); g.lineTo(572 + i * 38, 372); g.fill(); }   // a ship loaded with rock
  }
  // mountains and forest beyond the quarry rim: fractal ridges with snow above a ragged snow line
  function buildRange(save, weather, L, k = RS) {
    if (Look.on) return Look.range(save, weather, k);
    const RW = 1600, RH = 460, c = off(RW * k, RH * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    const N = makeNoise(77), S = skyCols(weather, L), month = Career.month(save ? save.day : 1), winter = month <= 3 || month >= 10;
    const ridge = (base, amp, freq, col, haze, snowLine, sd) => {
      const pts = []; for (let x = 0; x <= RW; x += 4) { const u = x / RW; const f = N.fbm(u * freq + sd, sd, 6); let y = base - amp * (0.35 + 0.65 * Math.pow(f, 1.6) * 1.6 + 0.25 * Math.pow(1 - Math.abs(N.n2(u * freq * 2.3, sd + 1) * 2 - 1), 3)) * 0.75; pts.push([x, y]); }
      const cc = mixc(col, S.hor, haze);
      const gr = g.createLinearGradient(0, base - amp, 0, base); gr.addColorStop(0, rgb(mixc(cc, [255, 255, 255], 0.06))); gr.addColorStop(1, rgb(mixc(cc, S.hor, 0.35)));
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, RH); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(RW, RH); g.closePath(); g.fill();
      // slopes facing the sun are lighter: shade by the local gradient of the ridge
      g.save(); g.clip();
      // slopes facing the sun are lighter: shade by the smoothed slope of the ridge, as polygons down the flanks
      for (let i = 3; i < pts.length - 3; i++) {
        const d = (pts[i + 3][1] - pts[i - 3][1]) / 24, lit = clamp(-d * L.lx * 0.9, -0.6, 0.6);
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dep = (base - Math.min(y0, y1)) * (0.5 + 0.5 * N.n2(x0 * 0.02, sd + 9));
        g.fillStyle = lit > 0 ? `rgba(255,250,240,${lit * 0.22 * L.contrast})` : `rgba(26,34,48,${-lit * 0.3 * L.contrast + 0.02})`;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.6, y1); g.lineTo(x1 + 0.6, y1 + dep); g.lineTo(x0, y0 + dep); g.closePath(); g.fill();
      }
      if (snowLine != null) {
        // snow: from the crest down to a ragged snow line that dips into the gullies
        g.fillStyle = rgb(mixc([240, 244, 248], S.hor, haze * 0.55), 0.95);
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
        for (const [x, y] of pts) g.lineTo(x, y);
        for (let i = pts.length - 1; i >= 0; i--) { const [x, y] = pts[i]; const sl = snowLine + (N.fbm(x * 0.007, sd + 2, 3) - 0.5) * 80 + (N.n2(x * 0.05, sd + 5) - 0.5) * 14; g.lineTo(x, Math.max(y, sl)); }
        g.closePath(); g.fill();
        // the snow is shaded too: the flank away from the sun is blue-grey
        for (let i = 3; i < pts.length - 3; i++) { const d = (pts[i + 3][1] - pts[i - 3][1]) / 24, sh = d * L.lx; if (sh < 0.04) continue; const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; g.fillStyle = `rgba(110,130,160,${clamp(sh, 0, 0.7) * 0.32})`; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.6, y1); g.lineTo(x1 + 0.6, snowLine + 50); g.lineTo(x0, snowLine + 50); g.closePath(); g.fill(); }
        // rock ribs show through the snow
        g.fillStyle = rgb(mixc(cc, [40, 46, 56], 0.2), 0.16); for (let i = 0; i < 40; i++) { const x = N.r() * RW, j = Math.min(pts.length - 1, Math.round(x / 4)), y0 = pts[j][1]; if (y0 > snowLine) continue; g.beginPath(); g.moveTo(x, y0 + 2); g.lineTo(x + 1.5 + N.r() * 2, y0 + 2); g.lineTo(x + (N.r() - 0.3) * 18, y0 + 10 + N.r() * 26); g.closePath(); g.fill(); }
      }
      g.restore();
    };
    ridge(300, 230, 2.2, [96, 112, 132], 0.45, winter ? 160 : 130, 1.3);
    ridge(360, 170, 3.1, [80, 96, 112], 0.3, winter ? 250 : 215, 4.1);
    ridge(410, 110, 4.6, [70, 82, 88], 0.2, winter ? 350 : null, 7.7);
    quarryView(g, save && save.quarry, S, RW, ridge, winter);
    // forest: spruce silhouettes of mixed height on the last ridge and in front of it
    for (let x = -6; x < RW + 6; x += 3.2) {
      const n = N.fbm(x * 0.01, 9.3, 3), y = 430 - n * 28, h = 10 + N.r() * 16 + n * 10, w = h * 0.28;
      const tc = winter ? mixc([46, 58, 56], [200, 206, 210], N.r() * 0.25) : mixc([34, 52, 42], [62, 76, 54], N.r() * 0.6);
      g.fillStyle = rgb(mixc(tc, S.hor, 0.15)); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y - h); g.lineTo(x + w, y); g.closePath(); g.fill();
    }
    g.fillStyle = rgb(mixc(winter ? [60, 70, 70] : [36, 50, 40], S.hor, 0.12)); g.fillRect(0, 428, RW, RH - 428);
    if (weather.kind === 'fog') { g.fillStyle = 'rgba(214,218,220,.7)'; g.fillRect(0, 0, RW, RH); }
    else { const hz = g.createLinearGradient(0, 120, 0, RH); hz.addColorStop(0, rgb(S.hor, 0)); hz.addColorStop(1, rgb(S.hor, S.over ? 0.35 : 0.18)); g.fillStyle = hz; g.fillRect(0, 0, RW, RH); }
    return c;
  }
  // The quarry face behind the plant, painted pixel by pixel: three benches of blasted rock with
  // drill-hole traces, joints and facets, rust and water stains, scree at each toe, the berms, and
  // soil and trees on the rim. 300 m wide and 42 m high, 8 px per metre.
  const FACE = { Wm: 300, Hm: 42, ppm: 8, rim: 1.5, benches: [[1.5, 13], [14.5, 27], [28.5, 42]] };
  function buildFace(save, weather) { return drain(faceGen(save, weather)); }
  // (a generator: the pixel loop yields every 8 rows, so it can be painted in idle time while the office shows)
  // (what it is painted from is read when the generator is made, not when it runs)
  function* faceGen(save, weather, dep = save ? Career.deposit(save) : { gneis: 1 }, seed = save ? save.seed % 1000 : 0, look = Look.on) {
    if (look) return yield* Look.faceGen(save, weather, dep, seed);
    const ppm = FACE.ppm, FW = FACE.Wm * ppm, FH = FACE.Hm * ppm, c = off(FW, FH + 40 * 1), g = c.getContext('2d');
    const N = makeNoise(4242 + seed), id = g.createImageData(FW, FH), d = id.data;
    let rc = [0, 0, 0], tw = 0; for (const k in dep) { const m = MATS[k]; if (!m) continue; const w = dep[k], col = mixc(m.base, m.rind, 0.35); rc = rc.map((v, i) => v + col[i] * w); tw += w; }
    rc = rc.map(v => v / Math.max(1, tw));
    const wet = weather && weather.wet > 0.5, winter = weather && (weather.kind === 'snow' || weather.kind === 'frost');
    const B = FACE.benches;
    const edge = (x, i) => (N.fbm(x * 0.02, i * 7.1, 3) - 0.5) * 1.6;   // ragged bench crests (m)
    const rows = (y0, y1) => { for (let py = y0; py < y1; py++) {
      const v = py / ppm;
      for (let px = 0; px < FW; px++) {
        const u = px / ppm; let r, gg, b;
        // which band: rim, face k, berm
        let k = -1; for (let i = 0; i < 3; i++) { const t0 = B[i][0] + edge(u, i), t1 = B[i][1] + (i < 2 ? edge(u, i + 3) * 0.6 : 0); if (v >= t0 && v < t1) { k = i; break; } }
        if (v < B[0][0] + edge(u, 0)) { // soil rim
          const n = N.fbm(u * 0.4, v * 0.6, 3); r = 92 + n * 40; gg = 74 + n * 30; b = 52 + n * 20;
        } else if (k < 0) { // berm: gravel and rubble, lit from above
          const n = N.fbm(u * 1.3, v * 2.5, 4), hf = N.h(px * 3, py * 5) / 1; const l = 1.12 + (hf - 0.5) * 0.35;
          r = rc[0] * l + n * 18; gg = rc[1] * l + n * 16; b = rc[2] * l + n * 14;
        } else {
          const t0 = B[k][0], t1 = B[k][1], fv = (v - t0) / (t1 - t0);
          const n1 = N.fbm(u * 0.08 + k, v * 0.08, 4), n2 = N.fbm(u * 0.6, v * 0.6 + k * 3, 4);
          // blocky facets between joints: each block lit or in shadow
          const wu = u + (n2 - 0.5) * 3.2, wv = v + (n1 - 0.5) * 2.4;
          const ju = (wu * 0.94 + wv * 0.34) / (2.2 + n1 * 2.6), jv = (-wu * 0.22 + wv * 0.97) / (1.6 + n2 * 1.8), bi = Math.floor(ju), bj = Math.floor(jv);
          const facet = (N.h(bi + k * 31, bj) - 0.5) * 0.2 + (N.h(bi * 3 + 1, bj * 5 + k) - 0.5) * 0.08;
          const fu = ju - bi, fvv = jv - bj, open = N.h(bi * 7, bj * 3 + 11) > 0.35;
          const joint = (open && Math.min(fu, 1 - fu) < 0.03) || (N.h(bi, bj * 9 + 4) > 0.5 && Math.min(fvv, 1 - fvv) < 0.025) ? -0.26 : (Math.min(fu, 1 - fu) < 0.07 ? 0.06 : 0);
          // vertical half-barrels of the drill holes every 3.5 m, the full face height
          const hu = u / 3.5 + n2 * 0.05, hx = hu - Math.floor(hu), barrel = hx < 0.06 ? 0.22 * Math.sin(hx / 0.06 * Math.PI) - 0.1 : 0;
          // foliation: thin tilted stripes
          const fol = Math.sin((v * 1.6 + u * 0.35 + n1 * 6)) * 0.05;
          let l = 1 + facet + joint + barrel + fol + (n2 - 0.5) * 0.3 - fv * 0.12;
          r = rc[0] * l; gg = rc[1] * l; b = rc[2] * l;
          // rust and seepage: streaks running down from the crest
          const sx = Math.floor(u / 1.7), sh = N.h(sx * 13 + k, 77);
          if (sh > 0.86) { const a = clamp((1 - fv) * 0.9 * (sh - 0.86) / 0.14, 0, 1) * (0.6 + 0.4 * N.n2(u * 3, v * 0.3)); r = r * (1 - a) + 128 * a; gg = gg * (1 - a) + 82 * a; b = b * (1 - a) + 48 * a; }
          else if (sh < 0.06 || wet && sh < 0.14) { const a = clamp(fv * 0.6 + 0.2, 0, 0.7) * (0.5 + 0.5 * N.n2(u * 4, v * 0.2)); r *= 1 - a * 0.45; gg *= 1 - a * 0.42; b *= 1 - a * 0.38; }
          // scree apron at the toe of the face: a heap of blasted rubble, lighter and granular
          const apron = (1.5 + 2.6 * N.fbm(u * 0.05, k * 5.5, 3)) / (t1 - t0);
          if (fv > 1 - apron) { const q = N.h(px * 7 + 3, py * 11), lr = 1.02 + (q - 0.5) * 0.55 + (fv - 1 + apron) / apron * 0.08; r = rc[0] * lr * 1.05; gg = rc[1] * lr * 1.04; b = rc[2] * lr; }
          if (winter && (joint < 0 || fv > 1 - apron * 0.4) && N.h(px, py * 3) > 0.55) { r = 228; gg = 232; b = 236; }
        }
        // aerial haze increases with height (further away and higher)
        const hz = 0.08 + (1 - v / FACE.Hm) * 0.14; const o = (py * FW + px) * 4;
        d[o] = r * (1 - hz) + 200 * hz; d[o + 1] = gg * (1 - hz) + 204 * hz; d[o + 2] = b * (1 - hz) + 206 * hz; d[o + 3] = 255;
      }
    } };
    for (let y = 0; y < FH; y += 3) { rows(y, Math.min(FH, y + 3)); yield; }
    g.putImageData(id, 0, 40 * 0); yield;
    if (!save && seed === 9) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= FW + 3; x += 3) g.lineTo(x, (B[0][0] - 1.1 + edge(x / ppm, 0) * 1.3 + (N.fbm(x * 0.09, 5.2, 3) - 0.5) * 0.9) * ppm); g.lineTo(FW, 0); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; }   // the turf ends in the open air
    // shading under each crest (the face leans back a little; the overhang casts a soft shadow)
    for (const [t0] of B) { const gr = g.createLinearGradient(0, t0 * ppm, 0, (t0 + 3) * ppm); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, t0 * ppm, FW, 3 * ppm); }
    // haul road ramp climbing diagonally across the lowest two benches
    { g.save(); g.globalAlpha = 0.85; const x0 = FW * 0.62; g.fillStyle = rgb(mixc(rc, [210, 200, 180], 0.35)); g.beginPath(); g.moveTo(x0, FH); g.lineTo(x0 + 80 * ppm, FH); g.lineTo(x0 + 140 * ppm, B[1][0] * ppm); g.lineTo(x0 + 128 * ppm, B[1][0] * ppm); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(x0 + 80 * ppm, FH); g.lineTo(x0 + 140 * ppm, B[1][0] * ppm); g.lineTo(x0 + 141 * ppm, B[1][0] * ppm + 4); g.lineTo(x0 + 82 * ppm, FH); g.fill(); g.restore(); }
    // trees and bushes along the rim
    // (not behind a machine of the plant: so close up they were a green blur, cut off flat at the top of the picture. The forest on the hills shows instead)
    const plant = !save && seed === 9;
    if (!plant) for (let x = 0; x < FW; x += 2 + N.r() * 5) {
      const y = (B[0][0] + edge(x / ppm, 0)) * ppm, h = (3 + N.r() * 9) * ppm * 0.6, birch = N.r() < 0.25;
      if (N.fbm(x * 0.004, 3.3, 2) < 0.38) continue;
      if (birch) { g.fillStyle = winter ? 'rgba(220,224,226,.9)' : rgb(mixc([92, 112, 58], [140, 150, 80], N.r())); g.beginPath(); g.ellipse(x, y - h * 0.6, h * 0.28, h * 0.45, 0, 0, TAU); g.fill(); g.fillStyle = '#d8d6cc'; g.fillRect(x - 0.6, y - h * 0.35, 1.2, h * 0.35); }
      else { g.fillStyle = rgb(winter ? mixc([40, 54, 50], [210, 216, 220], N.r() * 0.4) : mixc([28, 46, 36], [50, 70, 48], N.r())); g.beginPath(); g.moveTo(x - h * 0.2, y); g.lineTo(x, y - h); g.lineTo(x + h * 0.2, y); g.closePath(); g.fill(); }
    }
    // distant life on the upper bench: a drill rig and an excavator, yellow, at true size (5–6 m)
    const mach = (x, y, kind) => {
      const m = ppm; g.fillStyle = '#d9a425';
      if (kind === 'drill') { g.fillRect(x, y - 2.2 * m, 6 * m, 1.6 * m); g.fillStyle = '#2b2b2b'; g.fillRect(x, y - 0.7 * m, 6 * m, 0.7 * m); g.fillStyle = '#c99620'; g.fillRect(x + 4.6 * m, y - 11 * m, 0.45 * m, 9 * m); g.fillStyle = '#7da6bf'; g.fillRect(x + 0.5 * m, y - 3.4 * m, 1.6 * m, 1.2 * m); }
      else { g.fillRect(x, y - 2.8 * m, 4.2 * m, 1.9 * m); g.fillStyle = '#2b2b2b'; g.fillRect(x - 0.6 * m, y - 0.9 * m, 5.4 * m, 0.9 * m); g.strokeStyle = '#d9a425'; g.lineWidth = 0.6 * m; g.beginPath(); g.moveTo(x + 3.6 * m, y - 2.6 * m); g.lineTo(x + 7.5 * m, y - 5.5 * m); g.lineTo(x + 9.5 * m, y - 1.2 * m); g.stroke(); }
    };
    void mach;
    return c;
  }
  // run a generator painter to the end; its return value is the canvas
  function drain(gen) { let r; do r = gen.next(); while (!r.done); return r.value; }
  // tile of the yard surface: compacted crusher dust and gravel, pebbles seen at a low angle (3 m square)
  function buildGravel(weather) { return drain(gravelGen(weather)); }
  function* gravelGen(weather, look = Look.on) {
    if (look) return yield* Look.gravelGen(weather);
    const n = 512, c = off(n, n), g = c.getContext('2d'), N = makeNoise(99);
    const winter = weather && (weather.kind === 'snow'), wet = weather && weather.wet > 0.5;
    const base = winter ? [206, 210, 214] : wet ? [104, 98, 88] : [140, 132, 118];
    const id = g.createImageData(n, n), d = id.data;
    for (let y0 = 0; y0 < n; y0 += 32) {
      for (let y = y0; y < y0 + 32; y++) for (let x = 0; x < n; x++) { const f = N.fbm(x / 64, y / 64, 4), h = N.h(x * 3, y * 7), l = 0.86 + f * 0.26 + (h - 0.5) * 0.1, o = (y * n + x) * 4; d[o] = base[0] * l; d[o + 1] = base[1] * l; d[o + 2] = base[2] * l; d[o + 3] = 255; }
      yield;
    }
    g.putImageData(id, 0, 0);
    for (let i = 0; i < 2600; i++) { if (i % 300 === 299) yield; const x = N.r() * n, y = N.r() * n, r = 0.8 + Math.pow(N.r(), 3) * 7, t = N.r(); g.fillStyle = rgb(mixc(base, t < 0.5 ? [60, 56, 50] : [230, 226, 216], 0.2 + N.r() * 0.3)); g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, TAU); g.fill(); if (r > 2.5) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + r * 0.2, y + r * 0.45, r * 0.9, r * 0.25, 0, 0, TAU); g.fill(); } }
    if (winter) { g.fillStyle = 'rgba(250,252,253,.5)'; for (let i = 0; i < 160; i++) { g.beginPath(); g.ellipse(N.r() * n, N.r() * n, 6 + N.r() * 30, 2 + N.r() * 6, 0, 0, TAU); g.fill(); } }
    return c;
  }
  // draws sky, range and face for a camera; returns the screen y of the face's top (for the caller)
  // B: the screen box to fill (a cache plane can be bigger than the screen) and which parts to draw
  const SCREEN = { x0: 0, x1: 720, y0: 0, get y1() { return H; }, range: true, face: true };
  function faceTopOf(sim, C) { return Look.on ? Look.faceTop(sim, C) : C.oy + C.Z * 1130 - FACE.Hm * 1000 * C.Z * 0.3 / sim.mmpx - 4; }
  const rangeScale = (Z) => clamp(0.7 + Z * 0.6, 0.72, 1.2);
  function drawFar(g, sim, weather, C, L, B = SCREEN) {
    if (Look.on) { Look.far(g, sim, weather, C, L, B); return; }
    const mm = sim.mmpx, Z = C.Z, gy = C.oy + Z * 1130, kp = 0.3;
    const sf = Z * kp / mm;                                   // screen px per mm on the face
    const camMm = C.cx * mm;                                  // camera centre in mm
    const faceH = FACE.Hm * 1000 * sf, faceTop = gy - faceH - 4;
    // the mountains: they barely move, and they sit on the quarry rim
    const RW = 1600, RH = 460, rs = rangeScale(Z), rx = 360 - RW * rs / 2 - (camMm * 0.00001) % 200;
    if (B.range && faceTop > B.y0 - 10) g.drawImage(layers.range, rx, faceTop + 12 - RH * rs, RW * rs, RH * rs);
    if (B.face && faceTop < B.y1 + 10) {
      const x0 = 360 + (-150000 - camMm) * sf;   // the face spans −150 m … +150 m around the plant, seen with parallax
      const fw = FACE.Wm * 1000 * sf, fh = faceH;
      // the face is 300 m wide; repeat it if the view is wider
      for (let rep = -1; rep <= 1; rep++) { const xx = x0 + rep * fw; if (xx > B.x1 || xx + fw < B.x0) continue; g.drawImage(layers.face, 0, 0, layers.face.width, FACE.Hm * FACE.ppm, xx, faceTop, fw, fh); }
      if (C.Z) drawBenches(g, sim, C, sf, faceTop, B);
      // close up the face is mostly blur: lay a fine rock grain over it so it reads as stone
      if (false && sf > 0.012) { g.save(); g.globalAlpha = clamp((sf - 0.012) * 8, 0, 0.18); const pt = g.createPattern(tex.rockgrain, 'repeat'), k = 2000 * sf / 256; pt.setTransform(new DOMMatrix([k, 0, 0, k, x0, faceTop])); g.fillStyle = pt; g.globalCompositeOperation = 'overlay'; g.fillRect(0, Math.max(0, faceTop), 720, Math.min(1280, gy) - Math.max(0, faceTop)); g.restore(); }
      // seen close, the face is far behind the plant: haze it back (and it hides the blur)
      const ft = Math.max(B.y0, faceTop), fH = Math.max(0, gy - ft);
      if (sf > 0.008) { const S = skyCols(weather, L); g.fillStyle = rgb(mixc(S.hor, [190, 190, 186], 0.4), clamp((sf - 0.008) * 6, 0, 0.42)); g.fillRect(B.x0, ft, B.x1 - B.x0, fH); }
      // the sun on the face: a warm wash from its side, darker under the berms
      const lg = g.createLinearGradient(0, 0, 720, 0), a = 0.12 * L.contrast;
      if (L.lx < 0) { lg.addColorStop(0, rgb(L.col, a)); lg.addColorStop(1, 'rgba(20,24,30,' + a + ')'); } else { lg.addColorStop(0, 'rgba(20,24,30,' + a + ')'); lg.addColorStop(1, rgb(L.col, a)); }
      g.fillStyle = lg; g.fillRect(B.x0, ft, B.x1 - B.x0, fH);
    }
    return { faceTop, gy };
  }
  // the yard: the gravel tile at true size, hazier towards the face, tyre tracks to the ramp
  function drawYard(g, sim, weather, C, B = SCREEN) {
    if (Look.on) { if (B !== SCREEN) drain(Look.yard(g, sim, weather, C, null, B)); return; }   // (on the whole screen it is drawn in drawFar, before the face)
    const mm = sim.mmpx, Z = C.Z, gy = C.oy + Z * 1130, X0 = B.x0, Wd = B.x1 - B.x0, Y1 = B.y1;
    if (gy >= Y1) return;
    const pt = g.createPattern(layers.gravel, 'repeat'), k = 2000 / mm * Z / 512;
    pt.setTransform(new DOMMatrix([k, 0, 0, k * 0.8, C.ox, gy]));
    g.fillStyle = pt; g.fillRect(X0, gy, Wd, Y1 - gy);
    // (the gradient stops where it did on the screen: its far end is the bottom of the screen at most)
    const dg = g.createLinearGradient(0, gy, 0, Math.min(H, gy + 9000 / mm * Z)); dg.addColorStop(0, 'rgba(196,196,190,.35)'); dg.addColorStop(0.15, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(30,24,18,.28)');
    g.fillStyle = dg; g.fillRect(X0, gy, Wd, Y1 - gy);
    // tyre tracks: two darker ruts across the yard
    const tw = 600 / mm * Z;
    if (tw > 0.6) { g.fillStyle = weather && weather.wet > 0.5 ? 'rgba(40,34,28,.28)' : 'rgba(60,52,44,.16)'; for (const o of [1400, 3300]) { const y = gy + o / mm * Z * 0.8; if (y < Y1) g.fillRect(X0, y, Wd, tw * 0.5); } }
    if (weather && weather.wet > 0.5) { g.fillStyle = 'rgba(150,168,180,.35)'; for (let i = 0; i < 6; i++) { const x = C.ox + ((i * 4300 + 900) / mm) * Z, y = gy + ((700 + (i % 3) * 1500) / mm) * Z * 0.8, rx = 1400 / mm * Z, ry = 120 / mm * Z; if (x > X0 - rx && x < B.x1 + rx) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); } } }
  }

  // ---------- static machine art ----------
  function steelFill(g, base, x0, y0, x1, y1, light) {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, rgb(mixc(base, [255, 255, 255], 0.12 * light))); gr.addColorStop(1, rgb(mixc(base, [0, 0, 0], 0.25)));
    return gr;
  }
  function bolt(g, x, y, r) {
    g.fillStyle = '#1d1e20'; g.beginPath(); g.arc(x, y, r * 1.25, 0, TAU); g.fill();
    g.fillStyle = '#5b5f63'; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); g.fill();
  }
  function painted(g, poly, paint, light, rust) {
    const tracePath = () => { g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
    tracePath();
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
    g.fillStyle = steelFill(g, paint, x0, y0, x1, y1, light); g.fill();
    g.save(); g.clip();
    g.fillStyle = g.createPattern(tex.noise, 'repeat'); g.fill();
    // weathering: a dusty band at the bottom, faded paint at the top, oil and rust run-off streaks
    const gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, 'rgba(255,255,255,.07)'); gg.addColorStop(0.65, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(120,104,84,.32)'); g.fillStyle = gg; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    let sd = (x0 * 13 + y0 * 7) | 0; const r = () => { sd = (sd * 16807 + 11) % 2147483647; return (sd & 0xffff) / 0x10000; };
    for (let i = 0; i < (x1 - x0) / 60; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0) * 0.6, len = 30 + r() * 160, rr = r() < 0.5; const sg = g.createLinearGradient(0, y, 0, y + len); sg.addColorStop(0, rr ? `rgba(120,58,24,${0.25 * (rust + 0.3)})` : 'rgba(20,16,12,.22)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.fillRect(x, y, 2 + r() * 4, len); }
    if (rust > 0) { g.globalAlpha = Math.min(1, rust * 1.6); g.fillStyle = g.createPattern(tex.rust, 'repeat'); g.fill(); g.globalAlpha = 1; }
    g.restore();
    // bevelled edges: light on the upper-left, dark on the lower-right; chipped paint along the edges
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length], nx = by - ay, ny = -(bx - ax), l = Math.hypot(nx, ny) || 1, lit = -(nx / l) * 0.6 - (ny / l) * 0.8;
      g.strokeStyle = lit > 0 ? `rgba(255,255,255,${0.22 * lit})` : `rgba(0,0,0,${-0.35 * lit})`; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      const n = Math.floor(l / 40);
      for (let k = 0; k < n; k++) { if (r() > 0.45) continue; const t = r(), px = ax + (bx - ax) * t + (nx / l) * -3, py = ay + (by - ay) * t + (ny / l) * -3, cw = 2 + r() * 6; g.fillStyle = r() < 0.6 ? 'rgba(150,152,150,.65)' : `rgba(110,56,26,${0.4 + rust * 0.4})`; g.beginPath(); g.ellipse(px, py, cw, cw * 0.5, Math.atan2(by - ay, bx - ax), 0, TAU); g.fill(); }
    }
    tracePath(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.stroke();
  }
  function buildMachineBack(sim, k = RS) { return drain(machineBack(sim, k)); }
  function* machineBack(sim, k) {
    const c = off(W * k, WH * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    const G = Machine.G, T = sim.tier, M = sim.m;
    // ground and foundation
    // (the yard and the concrete pad are drawn with the surroundings)
    // concrete foundation and the drive motor on its slide rails, left of the crusher
    if (Look.on) { if (!sim.up.mobile) Look.concrete(g, -700, 290, 690, 1130, () => { g.moveTo(-10, 690); g.lineTo(166, 690); g.lineTo(290, G.BOT + 40); g.lineTo(290, 1130); g.lineTo(-10, 1130); g.closePath(); }); } else {   // (on tracks: no loose piece of foundation in front of them)
    const fg = g.createLinearGradient(0, 690, 0, 1130); fg.addColorStop(0, '#77736b'); fg.addColorStop(1, '#4d4a44');
    g.fillStyle = fg; g.beginPath(); g.moveTo(-10, 690); g.lineTo(120, 690); g.lineTo(270, G.BOT + 40); g.lineTo(270, 1130); g.lineTo(-10, 1130); g.closePath(); g.fill();
    g.fillStyle = g.createPattern(tex.noise, 'repeat'); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-10, 690, 130, 6); for (const y of [880, 1010]) g.fillRect(-10, y, 200, 2);
    }
    if (Look.on) LookM.motor(g); else {
    g.fillStyle = '#2c2d2f'; g.fillRect(-10, 950, 130, 10);
    const mg = g.createLinearGradient(0, 860, 0, 950); mg.addColorStop(0, '#46698c'); mg.addColorStop(0.5, '#5d84a8'); mg.addColorStop(1, '#2d4a66');
    g.fillStyle = mg; g.fillRect(-10, 862, 104, 88);
    g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = -4; x < 90; x += 9) g.fillRect(x, 866, 3, 80);
    g.fillStyle = '#3a3c3f'; g.beginPath(); g.arc(28, 905, 24, 0, TAU); g.fill(); g.fillStyle = '#1a1b1c'; g.beginPath(); g.arc(28, 905, 8, 0, TAU); g.fill();
    g.fillStyle = '#c9c4b6'; g.fillRect(64, 872, 22, 14);
    }
    drawPlinthKit(g, sim);
    // cheek plate behind the chamber (the near one is cut away)
    const cp = [[60, 270], [G.FX + 60, 270], [G.FX + 60, G.BOT + 40], [250, G.BOT + 40]];
    if (Look.on) { flush(c); yield; LookM.cheek(g, sim); flush(c); yield; Look.pit(g); flush(c); yield; Look.finish(c, k, { light: 0, rimA: 0.3, cut: true }); return c; }
    painted(g, cp, [52, 56, 60], 0.6, 0.15);
    // liners on the cheek plate
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 330; y < G.BOT; y += 120) g.fillRect(120, y, G.FX - 60, 3);
    for (let y = 350; y < G.BOT; y += 120) for (let x = 170; x < G.FX; x += 110) bolt(g, x, y, 5);
    // inside of the chamber gets darker with depth
    const ao = g.createLinearGradient(0, G.TOP, 0, G.BOT); ao.addColorStop(0, 'rgba(0,0,0,0.05)'); ao.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = ao; g.fillRect(60, G.TOP, G.FX, G.BOT - G.TOP + 40);
    // under-crusher pit
    g.fillStyle = '#1e1c1a'; g.fillRect(G.BELT_X0 - 60, G.BOT + 40, G.BELT_X1 - G.BELT_X0 + 140, G.BELT_Y - G.BOT + 70);
    // the belt runs in a concrete pit below the yard: walls and the lip at ground level
    g.fillStyle = '#5c5850'; g.fillRect(G.BELT_X0 - 80, 1130, 20, G.BELT_Y - 1130 + 70); g.fillRect(G.BELT_X1 + 80, 1130, 20, G.BELT_Y - 1130 + 70);
    g.fillStyle = '#7c776d'; g.fillRect(G.BELT_X0 - 90, 1126, G.BELT_X1 - G.BELT_X0 + 200, 8);
    // belt frame and idlers (the belt itself is drawn live)
    g.fillStyle = '#3d3f42'; g.fillRect(G.BELT_X0 - 30, G.BELT_Y + 30, G.BELT_X1 - G.BELT_X0 + 70, 18);
    for (let x = G.BELT_X0 + 30; x < G.BELT_X1 + 30; x += 92) { g.fillStyle = '#2a2b2d'; g.fillRect(x, G.BELT_Y + 40, 12, 90); }
    return c;
  }
  // the name decal: the whole name (up to the name field's 28 characters) in a 150-unit wide band. One line at up to
  // 34 px; a name that would get smaller than 22 px goes on two lines (split at the space nearest the middle)
  function decalFit(g, name, maxW = 150) {
    const txt = String(name).toUpperCase().trim(), font = (fs) => `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const fit = (lines) => { g.font = font(34); const w = Math.max(...lines.map(t => g.measureText(t).width)); return Math.min(34, Math.floor(34 * maxW / w * 10) / 10); };
    let lines = [txt], fs = fit(lines);
    if (fs < 22) { let best = -1; for (let i = 0; i < txt.length; i++) if (txt[i] === ' ' && (best < 0 || Math.abs(i - txt.length / 2) < Math.abs(best - txt.length / 2))) best = i;
      if (best > 0) { const two = [txt.slice(0, best).trim(), txt.slice(best + 1).trim()], f2 = fit(two); if (f2 > fs) { lines = two; fs = Math.min(f2, 26); } } }
    return { lines, fs };
  }
  // where the name decal, the type plate and the control box (emergency stop) sit on the frame, per crusher, in world
  // units: the shift gauges (screen-fixed DOM panels, right of the jaw from 405 board units down) cover the right part of
  // the frame at the start view, so the plates go where the frame stays free at that view (Render.camBase with no zoom):
  // on the PE-400 in the strip left of the gauges, on the bigger ones in a row above them. s = drawing scale (1 = the PE-400's plate, 150 × 92); decal = [x, baseline, band width before scaling].
  // Kept inside x ≤ 720 (the cached front layer ends there). test/qa_layout.js checks the gauges stay clear of them.
  const PLATES = [
    { s: 0.56, decal: [513, 410, 150], plate: [513, 640], box: [531, 820] },
    { s: 0.36, decal: [560, 308, 150], plate: [560, 313], box: [622, 313] },
    { s: 0.44, decal: [560, 313, 150], plate: [560, 321], box: [632, 321] },
    { s: 0.44, decal: [560, 313, 150], plate: [560, 321], box: [632, 321] },
    { s: 0.44, decal: [560, 296, 150], plate: [560, 304], box: [632, 304] }   // PE-1500×2000 (econ 6)
  ];
  const PLATE4N = { s: 0.44, decal: [560, 313, 150], plate: [560, 321], box: [632, 321] };   // (and half of the company's name on the PE-1500)
  const platesOf = (T) => Look.on && T.id === 4 ? PLATE4N : PLATES[T.id] || PLATES[0];
  // read-only, for the tests: the world rectangles of the decal band, the type plate, the control box and the frame
  function plateRects(sim) {
    const A = platesOf(sim.tier), G = Machine.G, s = A.s, [dx, dy, dw] = A.decal;
    const name = sim.save && sim.save.company || 'WWWWWWWWWWWWWW WWWWWWWWWWWWWW';
    const f = decalFit(document.createElement('canvas').getContext('2d'), name, dw), top = dy - ((f.lines.length - 1) * f.fs * 1.02 + f.fs * 0.8) * s;
    return { decal: { x0: dx - 2 * s, y0: top, x1: dx + (dw + 6) * s, y1: dy + 4 * s }, plate: { x0: A.plate[0], y0: A.plate[1], x1: A.plate[0] + 150 * s, y1: A.plate[1] + 92 * s },
      box: { x0: A.box[0], y0: A.box[1], x1: A.box[0] + 84 * s, y1: A.box[1] + 122 * s }, frame: { x0: G.FX + 34, y0: 262, x1: 1100, y1: G.BOT + 50 } };
  }
  function buildMachineFront(sim, k = RS) { return drain(machineFront(sim, k)); }
  function* machineFront(sim, k) {
    const c = off(W * k, WH * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    const G = Machine.G, T = sim.tier, paint = T.paint[0], rust = T.rust, xR = W + 10;
    if (Look.on) { for (const it = LookM.frameGen(g, sim); !it.next().done;) { flush(c); yield; } } else {
    // fixed jaw frame (cut-away casting) to the right of the plate
    painted(g, [[G.FX + 34, 262], [xR, 262], [xR, G.BOT + 50], [G.FX + 34, G.BOT + 50]], paint, 1, rust);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 420; y < G.BOT; y += 150) { g.fillRect(G.FX + 40, y, W - G.FX, 14); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(G.FX + 40, y - 2, W - G.FX, 2); g.fillStyle = 'rgba(0,0,0,.25)'; }
    // cut face hatching where the casting is sectioned
    g.save(); g.beginPath(); g.rect(G.FX + 34, 262, 26, G.BOT - 212); g.clip(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let y = 200; y < G.BOT + 100; y += 12) { g.beginPath(); g.moveTo(G.FX + 30, y); g.lineTo(G.FX + 70, y - 40); g.stroke(); } g.restore();
    for (let y = 330; y < G.BOT; y += 110) bolt(g, G.FX + 72, y, 9);
    }
    // the company's name on the frame (bought in the Shop, Looks): stencilled paint, a little worn, where the shift
    // gauges leave it free (PLATES); the whole name is shown: smaller, or on two lines
    const A = platesOf(T), at = (x, y, x0, y0) => { g.save(); g.translate(x, y); g.scale(A.s, A.s); g.translate(-x0, -y0); };
    { const C = sim.save && sim.save.cos; if (C && C.decal && C.decalOn && sim.save.company) {
      at(A.decal[0], A.decal[1], 552, 410);
      const { lines, fs } = decalFit(g, sim.save.company, A.decal[2]), yB = 410, y0 = yB - (lines.length - 1) * fs * 1.02;
      g.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'left';
      lines.forEach((t, i) => { const y = y0 + i * fs * 1.02; g.fillStyle = 'rgba(0,0,0,.28)'; g.fillText(t, 553, y + 1); g.fillStyle = 'rgba(238,233,220,.9)'; g.fillText(t, 552, y); });
      const N = makeNoise(sim.save.company.length * 7 + 3); g.fillStyle = rgb(paint);
      for (let i = 0; i < 70; i++) { const x = 550 + N.r() * (A.decal[2] + 6), y = y0 - fs * 0.8 + N.r() * (yB - y0 + fs * 0.9); g.globalAlpha = 0.35 + N.r() * 0.5; g.fillRect(x, y, 1 + N.r() * 2.5, 1 + N.r() * 1.5); }
      g.globalAlpha = 1; g.restore(); } }
    // type plate
    at(A.plate[0], A.plate[1], 552, 640);
    if (Look.on) LookM.drop(g, 552, 640, 150, 92);
    g.fillStyle = '#d6cfbe'; g.fillRect(552, 640, 150, 92); g.strokeStyle = '#3a372f'; g.lineWidth = 2; g.strokeRect(555, 643, 144, 86);
    g.fillStyle = '#2a2721'; g.font = '700 21px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'left'; g.fillText(T.name, 564, 668);
    g.font = '600 15px "Barlow Condensed", "Arial Narrow", sans-serif';
    g.fillText(I18N.t(`${T.kw} kW · ${T.rpm} rpm`), 564, 688); g.fillText(I18N.t(`Feed ${T.name.replace('PE-', '')} mm`), 564, 706); g.fillText(I18N.t(`${T.weight} t · built ${T.year}`), 564, 723);
    bolt(g, 560, 648, 3); bolt(g, 694, 648, 3); bolt(g, 560, 724, 3); bolt(g, 694, 724, 3);
    g.restore();
    // hopper side plates
    const hopL = [[-40, 150], [0, 150], [124, 288], [96, 312], [-40, 312]];
    const hopR = [[720, 170], [760, 170], [760, 330], [G.FX + 30, 330], [G.FX - 4, 296]];
    if (!Look.on) painted(g, hopL, [88, 86, 82], 0.7, 0.4); void hopR;
    // wear liners (bolted plates) on the hopper
    if (!Look.on) for (const [x, y] of [[30, 205], [70, 250]]) bolt(g, x, y, 5);   // (the right-hand plate is not drawn, so it has no bolts)
    // hazard stripes on the lips
    const stripe = (x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = -4; i < w / 10 + 4; i++) { g.fillStyle = (i & 1) ? '#1b1b1b' : '#e9b11c'; g.beginPath(); g.moveTo(x + i * 10, y); g.lineTo(x + i * 10 + 10, y); g.lineTo(x + i * 10, y + h); g.lineTo(x + i * 10 - 10, y + h); g.fill(); } g.restore(); };
    if (!Look.on) stripe(-40, 142, 44, 10);
    // skirt boards at the loading point of the belt
    g.fillStyle = '#2b2b2b'; g.fillRect(G.BELT_X1, G.BELT_Y - 64, 16, 66);
    // control box with emergency stop
    at(A.box[0], A.box[1], 612, 820);
    if (Look.on) LookM.drop(g, 612, 820, 84, 110);
    g.fillStyle = '#c9c4b6'; g.fillRect(612, 820, 84, 110); g.strokeStyle = '#4b483f'; g.strokeRect(612, 820, 84, 110); if (Look.on) LookM.glossy(g, 612, 820, 84, 110);
    g.fillStyle = '#d4211a'; g.beginPath(); g.arc(654, 900, 14, 0, TAU); g.fill(); g.fillStyle = '#f2c919'; g.beginPath(); g.arc(654, 900, 20, 0, TAU); g.arc(654, 900, 14, 0, TAU, true); g.fill();
    g.fillStyle = Look.on ? '#f2ecda' : '#2a2721'; g.font = '700 12px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.fillText(I18N.t('EMERGENCY STOP'), 654, 934);
    g.restore();
    return c;
  }

  // ---------- camera: the small first crusher is seen from further away, so its true size reads ----------
  // the base zoom shows the small first crusher from further away so its true size reads;
  // the player can pinch / scroll to zoom and drag with two fingers to look around
  const cam = { uz: 1, cx: null, cy: null, zT: 0, zSettled: 1, tier: -1 };
  // (27.12.2026: about 15 % further out than before, moved to the left, so that the operator on the ground beside the machine is in the picture: figure_draw.js)
  const VIEW = [[0.5, 1045], [0.63, 1030], [0.72, 1080], [0.8, 1130], [0.84, 1160]];   // per crusher: scale, and how far down the ground is on a screen of 1560
  const viewOf = (sim) => VIEW[sim.save.tier ?? 0] || VIEW[4];
  function baseZ(sim) { return viewOf(sim)[0]; }
  // while the sledge is swung the view eases out around the aim point (the stone stays under the
  // finger) so the whole swing is in sight; it eases back afterwards
  const act = { k: 0, box: null };
  function setAction(a) { act.k = a.k; if (a.box) act.box = a.box; }
  // camera that shows a world box (the sledge arc) in the free part of the screen
  function fitBox(c, b) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, Z = Math.min(c.Z, 700 / w, (H - 305 - FT - FB) / h);
    const inView = c.ox + b.x0 * c.Z >= 0 && c.ox + b.x1 * c.Z <= 720 && c.oy + b.y0 * c.Z >= 135 + FT && c.oy + b.y1 * c.Z <= H - 165 - FB;
    if (inView) return c;
    return { Z, Z0: c.Z0, ox: (720 - w * Z) / 2 - b.x0 * Z, oy: 135 + FT + (H - 305 - FT - FB - h * Z) / 2 - b.y0 * Z };
  }
  function camFor(sim) {
    const c = camBase(sim);
    if (act.k <= 0.001 || !act.box) return c;
    const f = fitBox(c, act.box), k = act.k * act.k * (3 - 2 * act.k);
    const Z = c.Z + (f.Z - c.Z) * k, ox = c.ox + (f.ox - c.ox) * k, oy = c.oy + (f.oy - c.oy) * k;
    return { Z, Z0: c.Z0, ox, oy, cx: (360 - ox) / Z, cy: (CY - oy) / Z };
  }
  // where the panels stand (game.js, panel): row = in a row over the tools now, low = always, left = else on the left side
  const PAN = { row: false, low: false, left: false };
  function setPanel(o) { Object.assign(PAN, o); }
  function camBase(sim) {
    const Z0 = baseZ(sim), Z = Z0 * cam.uz;
    const dcx = Z0 < 0.6 ? -410 + 360 / Z0 : 508 - 146 / Z0, dcy = 1130 - (viewOf(sim)[1] - 780) / Z0 + (PAN.low ? Math.max(0, CY + viewOf(sim)[1] - 780 - (H - 400)) / Z0 : 0);   // (last: the panels always in a row: on a short phone the picture goes up, so that the outlet stands clear of them)
    // (across: the panels, from 506 on a small phone, start just right of the fixed jaw; at the PE-400 there is room for its plates between them. On the left side: the picture goes over to the right)
    let cx = cam.cx ?? dcx - (PAN.left && !PAN.low ? 120 / Z0 : 0), cy = cam.cy ?? dcy - (FT - FB) / 2 / Z;
    // the view centre stays over the plant: you can look around, but not off into the empty sky or yard
    const E = plantBox(sim); cx = clamp(cx, E.x0, E.x1); cy = clamp(cy, Math.min(E.y0 + 300, 700), 1350);   // (down past the belt: the panels stand in a row at the bottom)
    return { Z, Z0, ox: 360 - cx * Z, oy: CY - cy * Z, cx, cy };
  }
  function leftMm(sim) { if (Look.on) return Look.leftMm(sim, sim.pileShape(), sim.stacker().head.x); const P = sim.pileShape(), st = sim.stacker(); return P.stock && P.stock.R > 0 ? Math.max(13500, (st.head.x - (P.stock.cx - P.stock.R)) * sim.mmpx + 7500) : 13500; }
  function plantBox(sim) {
    const st = sim.stacker(), F = Machine.G.FEED, mm = sim.mmpx, g = sim.trGeom();
    return Yard.box(sim, { x0: st.head.x - (Look.on ? leftMm(sim) : sim.up.vsi && sim.up.cone ? 25000 : sim.up.vsi || sim.up.cone ? 21000 : sim.up.kjegle || sim.up.hsi ? 17500 : sim.up.sikt ? 16000 : leftMm(sim)) / mm, x1: Math.max(F.x1, g.hinge.x + g.Lb) + 600 / mm,
      y0: Math.min(st.head.y, g.rampY - (g.spec.H + g.spec.axle + 1600) / mm) - 150 });
  }
  function zoomAt(sim, sx, sy, f) { jumped = false;
    const c = camBase(sim), wx = (sx - c.ox) / c.Z, wy = (sy - c.oy) / c.Z;
    cam.uz = clamp(cam.uz * f, (Yard.on(sim) ? 0.012 : 0.02) / c.Z0, 3.2 / c.Z0);
    const Z = c.Z0 * cam.uz, ox = sx - wx * Z, oy = sy - wy * Z;
    cam.cx = (360 - ox) / Z; cam.cy = (CY - oy) / Z; cam.zT = 0.35;
  }
  function panBy(sim, dx, dy) { const c = camBase(sim); cam.cx = c.cx - dx / c.Z; cam.cy = c.cy - dy / c.Z; }
  let jumped = false, rush = '';   // the button changed the view at once (not a finger)
  function resetView() { jumped = isZoomed(); cam.uz = 1; cam.cx = cam.cy = null; cam.zT = 0.35; }
  // overview: the whole plant from the stockpile to the tipping ramp
  function showAll(sim) { jumped = true;
    // from the stockpile to the truck standing on the ramp (not the empty road behind it)
    const { x0, x1, y0 } = plantBox(sim), y1 = 1260;
    const Z0 = baseZ(sim), Z = Math.min(710 / (x1 - x0), (H - 640 - FT - FB) / (y1 - y0));
    cam.uz = clamp(Z / Z0, (Yard.on(sim) ? 0.012 : 0.02) / Z0, 3.2 / Z0); const Zr = Z0 * cam.uz;
    // the plant in the lower part of the free area: under the goal strip, above the gauges, which stand in a row
    // over the tool bar in this view (shell.html .far) instead of covering the crusher
    const oy = Look.on ? Look.frameAll(sim, Zr, 250 + FT, y0) - 1130 * Zr : 230 + FT + (H - 610 - FT - FB) * 0.62 - (y0 + y1) / 2 * Zr;
    cam.cx = (x0 + x1) / 2; cam.cy = (CY - oy) / Zr; cam.zT = 0.35;
  }
  // the finale: from a close look at the jaw (u = 0) out to the whole quarry (u = 1), eased
  function pullOut(sim, u) {
    showAll(sim); const T = { uz: cam.uz, cx: cam.cx, cy: cam.cy };
    const e = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), S = { uz: 1.0, cx: 330, cy: 560 };
    cam.uz = Math.exp(Math.log(S.uz) * (1 - e) + Math.log(T.uz) * e); cam.cx = S.cx * (1 - e) + T.cx * e; cam.cy = S.cy * (1 - e) + T.cy * e; cam.zT = 0; jumped = false;
  }
  // the start of a shift: from the whole machine with the operator beside it (u = 0) in to the ordinary view (u = 1)
  function introView(sim, u) {
    if (u >= 1) { resetView(); jumped = false; return; }
    cam.uz = 1; cam.cx = cam.cy = null; const T = camBase(sim), Z = Math.max(0.377, T.Z * 0.54), e = u <= 0 ? 0 : u * u * (3 - 2 * u), g = T.oy + 1130 * T.Z;
    cam.uz = Math.exp(Math.log(Z / T.Z) * (1 - e)); const Zn = T.Z * cam.uz, x0 = (0 - T.ox) / T.Z; cam.cx = (-800 * (1 - e) + x0 * e) + 360 / Zn; cam.cy = 1130 - (g - CY) / Zn; cam.zT = 0; jumped = false;
  }
  function lookAt(sim, wx, wy, Z) { cam.uz = Z / baseZ(sim); cam.cx = wx; cam.cy = wy; cam.zT = 0.35; }
  // seen from so far away that the gauges would hide the plant: the game puts them in a row at the bottom
  function isFar(sim) { return !!sim && camBase(sim).Z < baseZ(sim) * 0.5; }
  function isZoomed() { return cam.uz !== 1 || cam.cx !== null; }
  // the surroundings only change when the camera moves: cache them as one screen-sized image.
  // While the camera moves (pan, pinch, the finale pull-out) that image would have to be repainted every
  // frame; instead the surroundings are kept as planes that each move the way their content moves on
  // the screen (the sky stays, the mountains only rise and fall, the quarry face moves at the parallax
  // rate, the yard and the plant move with the world). The planes are painted with a margin and only
  // placed while the camera moves; a plane is repainted when the view leaves its margin or the zoom
  // has changed more than ~25–40 %. Once the camera has been still for a moment the exact image is
  // painted again.
  let farC = null, camPrev = '', camStill = 0, planeIdle = 0;
  const planes = {}, PM = 300;   // (so a zoom out does not repaint them every few frames)
                                   // margin of a plane, in screen units
  const PLANE_FAR_PX = 1.6e6, PLANE_NEAR_PX = 4e6;
  let gradeTmp = null;
  // soft-light grade on a canvas with transparent parts: grade, then cut back to the original alpha
  function gradeA(c, col) {
    if (!gradeTmp || gradeTmp.width < c.width || gradeTmp.height < c.height) { drop(gradeTmp); gradeTmp = off(c.width, c.height); }
    const t = gradeTmp.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, c.width, c.height); t.drawImage(c, 0, 0);
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = rgb(col, 0.22); g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(gradeTmp, 0, 0); g.globalCompositeOperation = 'source-over';
  }
  // where a plane painted for camera P sits for camera C: screen = t + k · (screen at P)
  function planeMap(name, sim, P, C) {
    if (name === 'sky') return { k: 1, tx: 0, ty: 0 };
    if (Look.on && name !== 'yard' && name !== 'near') return Look.planeMap(name, sim, P, C);
    if (name === 'range') { const k = rangeScale(C.Z) / rangeScale(P.Z), y0 = faceTopOf(sim, P) + 12, y1 = faceTopOf(sim, C) + 12; return { k, tx: 360 - 360 * k, ty: y1 - y0 * k }; }
    const k = C.Z / P.Z;
    if (name === 'face') return { k, tx: (252 + 0.3 * C.ox) - (252 + 0.3 * P.ox) * k, ty: (C.oy - 4) - (P.oy - 4) * k };
    return { k, tx: C.ox - P.ox * k, ty: C.oy - P.oy * k };   // yard and the plant: locked to the world
  }
  // paints one plane for camera C on a canvas of its own; a generator, so the big ones (the yard, the plant) take several frames
  function* planeGen(name, sim, weather, C, L, baseK, p) {
    const near = name === 'near', m = p.m, s = p.s, c = p.c, g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    const B = { x0: -m, x1: W + m, y0: -m, y1: H + m, range: name === 'range', face: name === 'face' };
    if (name === 'sky') {
      const u = baseK.u; g.imageSmoothingQuality = 'low';
      g.drawImage(layers.bgA, 0, 0, c.width, c.height);
      if (u > 0.01) { g.globalAlpha = u; g.drawImage(layers.bgB, 0, 0, c.width, c.height); g.globalAlpha = 1; }
      g.globalCompositeOperation = 'soft-light'; g.fillStyle = rgb(L.col, 0.22); g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over';
    } else if (near) yield* sceneParts(g, sim, weather, C, m * s, m * s, s);
    else {
      g.setTransform(s, 0, 0, s, m * s, m * s);
      if (name !== 'yard') drawFar(g, sim, weather, C, L, B); else if (Look.on) yield* Look.yard(g, sim, weather, C, null, B); else drawYard(g, sim, weather, C, B);
      gradeA(c, L.col);
    }
  }
  let planeJob = null;
  function dropPlaneJob() { if (!planeJob) return; planeJob.gen.return(); drop(planeJob.p.c); planeJob = null; }
  // works on the plane; true: it is there now. all: to the end at once
  function planeStep(name, sim, weather, C, L, baseK, all) {
    if (planeJob && (planeJob.name !== name || planeJob.fam !== layerGen)) dropPlaneJob();
    if (!planeJob) {
      const near = name === 'near', m = name === 'sky' ? 0 : PM, vw = W + 2 * m, vh = H + 2 * m, s = Math.min(near ? RS : RS / 2, Math.sqrt((near ? PLANE_NEAR_PX : PLANE_FAR_PX) * 0.5 / (vw * vh))), cam = Object.assign({}, C);   // (a little softer while it moves)
      const p = { c: off(vw * s, vh * s), s, m, key: baseK.key, fam: layerGen, cam: { Z: C.Z, ox: C.ox, oy: C.oy }, band: false };
      if (name === 'range' || name === 'face') { const ft = faceTopOf(sim, C), y0 = name === 'range' ? ft + 12 - 460 * rangeScale(C.Z) : ft, y1 = name === 'range' ? ft + 12 : C.oy + C.Z * 1130, b = Look.on ? Look.band(name, sim, C) : [y0, y1]; p.band = b[0] >= -m && b[1] <= H + m; }
      planeJob = { name, fam: layerGen, p, gen: planeGen(name, sim, weather, cam, L, baseK, p) };
    }
    let r; Look.quick = true; const t0 = performance.now(); try { do r = planeJob.gen.next(); while (!r.done && (all || performance.now() - t0 < 2)); } finally { Look.quick = false; }
    flush(planeJob.p.c); if (RC_X.log) note('kameraflate ' + name, r.done ? planeJob.p.c.width * planeJob.p.c.height / 1e6 : 0); if (!r.done) return false;
    if (planes[name]) drop(planes[name].c); planes[name] = planeJob.p; planeJob = null; return true;
  }
  // still covers the view, not scaled too far? soon: it is about to run out
  function planeFits(p, M) { const a0 = M.k * -p.m, a1x = M.k * (W + p.m), a1y = M.k * (H + p.m); return !p.m || !(M.k < 0.75 || M.k > 1.7 || M.tx + a0 > 0 || M.tx + a1x < W || !(p.band || (M.ty + a0 <= 0 && M.ty + a1y >= H))); }
  function planeSoon(p, M) { const a0 = M.k * -p.m, a1x = M.k * (W + p.m), a1y = M.k * (H + p.m), e = 90; return !!p.m && (M.k > 1.45 || M.k < 0.85 || M.tx + a0 > -e || M.tx + a1x < W + e || !p.band && (M.ty + a0 > -e || M.ty + a1y < H + e)); }
  let planeDone = false;
  function planeFor(name, sim, weather, C, L, baseK) {
    let p = planes[name]; const good = () => { p = planes[name]; if (!p || p.key !== baseK.key && p.fam !== layerGen) return null; const M = planeMap(name, sim, p.cam, C); return planeFits(p, M) ? M : null; };   // (the light may have moved a step: no matter while the view moves)
    let M = good();
    // one plane at a time is renewed before it has to be, so they do not all run out in the same frame
    if (M && !planeDone && (planeJob ? planeJob.name === name : planeSoon(p, M))) { planeDone = true; if (planeStep(name, sim, weather, C, L, baseK)) M = good(); }
    if (!M && planeJob && planeJob.name === name) { planeDone = true; planeStep(name, sim, weather, C, L, baseK, true); M = good(); }
    if (!M) { const w = planeJob && planeJob.name !== name ? planeJob : null; if (w) planeJob = null; planeDone = true; planeStep(name, sim, weather, C, L, baseK, true); planeJob = w; p = planes[name]; M = { k: 1, tx: 0, ty: 0 }; }
    return { p, M };
  }
  // unscaled, a plane is put on whole pixels: a plain copy (an offset by a fraction of a pixel is filtered,
  // which costs several times more and blurs it)
  function place(g, c, k, x, y) {
    if (Math.abs(k - 1) < 1e-6) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, Math.round(x), Math.round(y)); }
    else { g.setTransform(k, 0, 0, k, x, y); g.drawImage(c, 0, 0); }
  }
  // while moving: the far planes are put together at half size (as the far scene always was), then the
  // plant plane on top at full size
  function drawPlanes(sim, weather, C, sx, sy, L, baseK) {
    const DB = DEV() ? window.RC_DBG || {} : {};
    const hw = Math.ceil(cv.width / 2), hh = Math.ceil(cv.height / 2);
    if (!farC || farC.width !== hw || farC.height !== hh) { drop(farC); farC = off(hw, hh); }
    const f = farC.getContext('2d'), h = RS / 2; planeDone = false;
    const ft = faceTopOf(sim, C), gy = C.oy + C.Z * 1130;
    for (const name of Look.on ? ['sky', 'range', 'yard', 'face'] : ['sky', 'range', 'face', 'yard']) {
      if ((name === 'range' || name === 'face') && DB.far) continue; if (name === 'yard' && DB.yard) continue;
      // a band that is off the screen now is not placed (nor repainted)
      if (!Look.on && name === 'range' && (ft + 12 < 0 || ft + 12 - 460 * rangeScale(C.Z) > H || ft <= -10)) continue;
      if (name === 'face' && (gy < 0 || ft > H + 10)) continue;
      if (name === 'yard' && (Look.on ? gy >= H + 200 : gy >= H)) continue;
      const { p, M } = planeFor(name, sim, weather, C, L, baseK), k = h * M.k / p.s;
      place(f, p.c, k, (M.tx - M.k * p.m) * h, (M.ty - M.k * p.m) * h);
    }
    if (Look.on) Look.night(f, sim, C, L, RS / 2);
    ctx.setTransform(1, 0, 0, 1, sx * 0.5, sy * 0.5); ctx.drawImage(farC, 0, 0, cv.width, cv.height);
    if (DB.sc) return;
    const { p, M } = planeFor('near', sim, weather, C, L, baseK), k = RS * M.k / p.s;
    place(ctx, p.c, k, (M.tx - M.k * p.m) * RS + sx * 0.5, (M.ty - M.k * p.m) * RS + sy * 0.5);
  }
  // the machines he owns, standing in the yard (yard_draw.js fills this in; docs/STATIONS.md tells how to draw there cheaply)
  const YARD = { key: null, still: null, live: null, lamps: null };
  const KIT = ['blast', 'lines', 'early', 'sales', 'stockloader', 'grapple', 'truck2', 'cone', 'kjegle', 'power', 'screen2', 'wash', 'rail'];
  function drawSceneCached(sim, weather, C, sx, sy, L, dt) {
    if (RC_X.scene && !PREP) { ctx.fillStyle = '#6f7f8f'; ctx.fillRect(0, 0, cv.width, cv.height); return; }   // (measuring)
    const base = [RS, H, weather.kind, sim.tier.id, sim.up.loader, KIT.map(k => +(sim.up[k] || 0)).join(''), YARD.key && !sim.isPlant ? YARD.key(sim) : '', layerGen, Look.tag].join('|');   // (the title screen's crusher has other upgrades than the save)
    const camK = C.Z.toFixed(4) + '|' + C.ox.toFixed(1) + '|' + C.oy.toFixed(1);
    if (PREP) { if (sim.isPlant && sim.isPlant !== 'bench') sim.near(ctx, C); scenePrep(sim, weather, C, camK, base); return; }   // (the pictures it is put together from, then the surroundings themselves)
    sceneAt = placeKey(sim, camK, base);
    if (camK !== camPrev) { camPrev = camK; camStill = 0; } else camStill += dt || 0.016;
    if (Look.tag !== sceneTag) { sceneTag = Look.tag; sceneCam = null; if (SC) freeScene(SC); SC = null; }   // (the other look starts afresh)
    sceneShow(sim, weather, C, Math.round(sx * 0.5), Math.round(sy * 0.5), L, dt, camK + '|' + base + '|' + (sim.isPlant ? '' : layers.k), camK, { key: base, u: clamp((view.hour - 7.5) / 7, 0, 1) });
  }
  let sceneTag = null;
  // Leaving the jaw for another machine, or back: the finished surroundings are kept, so the way back is one copy. A machine that is
  // made ready beforehand gets its own painted too, a band at a time
  const kept = new Map(), KEEP = typeof navigator !== 'undefined' && navigator.deviceMemory < 4 ? 3 : 7; let sceneAt = '', sceneWas = '', prepS = null;
  function placeKey(sim, camK, base) { const b = base.split('|'), g = String(layerGen), i = b.lastIndexOf(g); if (i >= 0) b.splice(i, 1); return [sim.isPlant ? 'm' + (sim.isPlant === 'bench' ? 'b' + sim.tier.id : sim.isPlant + (sim.tier.id ?? '')) : 'jaw|' + layerFor, camK, ...b].join('|'); }
  function keepScene(k, S) {
    giveBands(S.B); S.B = null; S.hb = S.t = 0; if (S.F) { drop(S.F); S.F = null; } S.f = 0;   // (put together again from its bands when it comes back)
    const o = kept.get(k); if (o === S) return; if (o) freeScene(o); kept.delete(k); kept.set(k, S); for (const [k0, S0] of kept) { if (kept.size <= KEEP) break; if (k0 === sceneAt || k0 === k || k0.startsWith('jaw')) continue; kept.delete(k0); freeScene(S0); } }
  function scenePrep(sim, weather, C, camK, base) {
    const at = placeKey(sim, camK, base); if (kept.has(at)) return; const bench = sim.isPlant === 'bench', old = { bgA: layers.bgA, bgB: layers.bgB, range: layers.range, face: layers.face, gravel: layers.gravel };
    // the far scene it will stand in: the machines' own (stationPrep has it ready), or the jaw's
    if (bench ? !layers.bgA || !layers.face || layers.skyKey === 'plant' : !(prePl || layers.skyKey === 'plant')) return;
    if (!bench) { const f = faceC.get('plant' + weather.kind), g = gravC.get(gravKeyOf(weather)); if (!f || !g) return; if (prePl) { layers.bgA = prePl.bgA; layers.bgB = prePl.bgB; layers.range = prePl.range; } layers.face = f; layers.gravel = g; }
    try {
      if (!prepS || prepS.at !== at) { if (prepS) { prepS.J.gen && prepS.J.gen.return(); giveBands(prepS.J.S); } prepS = { at, J: newJob('prep', sim, weather, C, view.hour, '', camK) }; }
      const J = prepS.J; if (sceneWork(1e5, J)) { keepScene(at, { q: J.q, h: J.hour, A: J.S, F: null, f: 0, B: null, hb: 0, t: 0 }); prepS = null; }
    } finally { Object.assign(layers, old); }
    made();
  }
  // ---------- the surroundings (26.12.2026): finished pictures, never painted anew in one go ----------
  // They used to be painted again at every step of the light, 20 to 40 times a shift, each time the whole screen: that was felt as
  // small jerks. Now the surroundings are painted for a few hours of the day only (knots: morning, noon, afternoon, and where it gets
  // light or dark), in bands across the screen, each on a canvas of its own (at most one band a picture), long before they are needed.
  // What is shown (M) is the one for the last hour (A) with the one for the next (B) laid thinly over it, brought up to date one
  // band at a time: the light changes evenly and a picture costs one copy of the surroundings, as before.
  // Moving: the last picture is pushed along until the planes are there (one at a time), and the exact one is painted in bands again.
  let scr = null;   // the screen's own context
  // drawing on a hidden canvas is saved up by the browser and rastered when the canvas is first used: use one pixel of it now (it is
  // painted over), so a part's raster falls in its own picture. (On the screen's canvas: a tiny one of its own may be kept by the
  // processor, and then every use of it fetches the picture back from the graphics chip)
  function flush(c) { scr.setTransform(1, 0, 0, 1, 0, 0); scr.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1); }
  const BAND_PX = () => Look.on ? 0.55e5 : 1.15e5, TOPM = 8, BOTM = 2;   // a band's size; what it has above (for lit edges) and below (no gap when the picture is stretched)
  let sceneKey = '', sceneCam = null, sceneCk = '', sceneH = 0, moveN = 0, SC = null, sJob = null, mixI = 0; const PL = ['sky', 'range', 'yard', 'face', 'near'], spareC = [];
  function bandC(w, h) { for (let i = 0; i < spareC.length; i++) if (spareC[i].width === w && spareC[i].height === h) return spareC.splice(i, 1)[0]; for (let i = spareC.length - 1; i >= 0; i--) if (spareC[i].width !== w) { drop(spareC[i]); spareC.splice(i, 1); } return off(w, h); }
  function giveBands(L) { if (L) for (const c of L) if (c) { if (spareC.length < 40) spareC.push(c); else drop(c); } }
  function bandsOf() { const n = Math.max(1, Math.ceil(cv.width * cv.height / BAND_PX())); return { w: cv.width, h: cv.height, n, bh: Math.ceil(cv.height / n / 2) * 2 }; }
  // one band: q is the plan (bandsOf), i which one, u how far the day has come. A generator
  let farB = null;
  function* bandGen(sim, weather, C, L, u, q, i, c) {
    const y0 = i * q.bh - TOPM, hw = Math.ceil(q.w / 2), hh = c.height / 2, fh = Math.max(hh, Math.ceil(17000 / hw)), h = RS / 2, DB = DEV() && window.RC_DBG || RC_X; if (!farB || farB.width !== hw || farB.height !== fh) { drop(farB); farB = off(hw, fh); }   // (fh: a canvas under 128 x 129 pixels is not on the graphics chip, and every picture copied into it would be read back first)
    const f = farB.getContext('2d'), fy = -y0 / 2, B = (r, a) => ({ x0: 0, x1: 720, y0: 0, y1: H, range: r, face: a, v0: y0 / RS, v1: (y0 + c.height) / RS }), lay = () => f.setTransform(h, 0, 0, h, 0, fy);
    f.setTransform(1, 0, 0, 1, 0, fy); f.imageSmoothingQuality = 'low'; f.drawImage(layers.bgA, 0, 0, hw, Math.ceil(q.h / 2)); if (u > 0.001) { f.globalAlpha = u; f.drawImage(layers.bgB, 0, 0, hw, Math.ceil(q.h / 2)); f.globalAlpha = 1; }
    lay(); if (!DB.far) drawFar(f, sim, weather, C, L, B(true, false)); yield;
    if (!Look.on) { if (!DB.far) drawFar(f, sim, weather, C, L, B(false, true)); yield; if (!DB.yard) drawYard(f, sim, weather, C); yield; }
    else { yield* Look.yard(f, sim, weather, C, L, B(false, false)); yield; drawFar(f, sim, weather, C, L, B(false, true)); yield; }
    f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'soft-light'; f.fillStyle = rgb(L.col, 0.22); f.fillRect(0, 0, hw, hh); f.globalCompositeOperation = 'source-over'; if (Look.on) Look.night(f, sim, C, L, h, fy);
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(farB, 0, 0, hw, hh, 0, 0, c.width, c.height); yield;
    if (!DB.sc) yield* sceneParts(g, sim, weather, C, 0, -y0, RS);
  }
  // hours to paint for: between two of them the light goes evenly (it bends at noon, and where night begins and ends)
  function nextKnot(h) { const K = [11, 15, 19.2], m = view.month; if (m != null) K.push(SUNRISE[m] + 0.5, SUNSET[m] - 0.5, SUNSET[m] + 0.8); let b = 99; for (const k of K) if (k > h + 0.25 && k < b && k <= 19.2) b = k; return b < 99 ? b : 0; }
  function dropSJob() { if (!sJob) return; sJob.gen && sJob.gen.return(); giveBands(sJob.S); sJob = null; Look.bandY = 0; Look.bandH = 0; }
  // works on the job for about ms; true when it is finished
  // a plant that came back with its finished surroundings may lack the pictures they are put together from: one of them a picture
  let nearG = null;
  function nearReady(J) {
    if (J.near || !J.sim.isPlant || J.sim.isPlant === 'bench' || !J.sim.near) return true; if (!nearG) nearG = off(8, 8).getContext('2d');
    PREP = { until: 0 }; try { swapCtx(nearG, () => J.sim.near(nearG, J.C)); J.near = true; } catch (e) { if (e !== STOP) throw e; } finally { PREP = null; } return !!J.near;
  }
  function sceneWork(ms, J = sJob) {
    if (ms < 1e5 && !nearReady(J)) return false;
    const now = ms < 1e5; if (now && performance.now() < (J.rest || 0)) return false;   // (after a dear step the next pictures are left alone)
    const px = J.q.w * J.q.bh * (Look.on ? 3.4 : 1.3); if (now) { if (!room(px)) return false; spend(px); } const t0 = performance.now(), h0 = view.hour; view.hour = J.hour;
    try { for (;;) {
      if (!J.gen) { const c = bandC(J.q.w, J.q.bh + TOPM + BOTM); J.S.push(c); J.gen = bandGen(J.sim, J.weather, J.C, J.L, J.u, J.q, J.S.length - 1, c); }
      Look.bandY = (J.S.length - 1) * J.q.bh - TOPM; Look.bandH = J.q.h; const t1 = performance.now(), r = J.gen.next();
      if (r.done) { J.gen = null; flush(J.S[J.S.length - 1]); }
      const t2 = performance.now(), c = t2 - t1; J.cost = Math.max((J.cost || 0) * 0.8, c); note('omgivelser', r.done ? J.q.w * J.q.bh / 1e6 : 0, c); if (c > 4) note('dyrt steg i omgivelser, nr ' + (J.k || 0), 0, c); J.k = r.done ? 0 : (J.k || 0) + 1;
      if (r.done) { if (now && J.cost > 4) J.rest = t2 + Math.min(120, J.cost * (J.kind === 'next' ? 5 : 1.5)); if (J.S.length === J.q.n) return true; if (ms < 1e6) return false; }
      else if (t2 - t0 > ms || now && t2 - t0 + J.cost > 4) { if (now && J.cost > 4) J.rest = t2 + Math.min(120, J.cost * (J.kind === 'next' ? 5 : 1.5)); return false; }
    } } finally { view.hour = h0; Look.bandY = 0; Look.bandH = 0; }
  }
  const startJob = (...a) => { dropSJob(); sJob = newJob(...a); };
  function newJob(kind, sim, weather, C, hour, key, camK) { const h0 = view.hour; view.hour = hour; const J = { kind, key, camK, sim, weather, C: Object.assign({}, C), hour, L: lightAt(hour, weather), u: clamp((hour - 7.5) / 7, 0, 1), q: bandsOf(), S: [], gen: null }; view.hour = h0; return J; }
  function takeJob(key, camK, C) { const old = SC; sceneWas = sceneAt; SC = { q: sJob.q, h: sJob.hour, A: sJob.S, F: old && old.F && old.F.width === sJob.q.w && old.F.height === sJob.q.h ? old.F : null, f: 0, B: null, hb: 0, t: 0, ck: camK }; if (SC.F) old.F = null; sJob = null; if (old) freeScene(old); sceneKey = key; sceneCk = camK; SC.cam = sceneCam = { Z: C.Z, ox: C.ox, oy: C.oy }; sceneH = H; }
  function freeScene(S) { drop(S.F); S.F = null; giveBands(S.A); giveBands(S.B); }
  // puts the shown picture on the screen, at x, y and k times its size
  function putScene(x, y, kx, ky = kx) {
    const S = SC, q = S.q, one = kx === 1 && ky === 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (S.f >= q.n) { if (one) ctx.drawImage(S.F, x, y); else ctx.drawImage(S.F, 0, 0, q.w, q.h, x, y, q.w * kx, q.h * ky); return; }
    for (let i = 0; i < q.n; i++) { const Y = i * q.bh, h = Math.min(q.bh, q.h - Y); if (h <= 0) break; if (one) ctx.drawImage(S.A[i], 0, TOPM, q.w, h, x, y + Y, q.w, h); else { const e = i < q.n - 1 ? BOTM : 0; ctx.drawImage(S.A[i], 0, TOPM, q.w, h + e, x, y + Y * ky, q.w * kx, (h + e) * ky); } }
  }
  // The light: what is shown is one picture (F), so the surroundings cost a phone one copy from one canvas. It is put together from the
  // finished bands, a few a picture, and then follows the hour, one band every third picture. Until it is whole the bands are shown
  function fillBand(S, i) {
    const q = S.q, Y = i * q.bh, h = Math.min(q.bh, q.h - Y); if (h <= 0) return; const g = S.F.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(S.A[i], 0, TOPM, q.w, h, 0, Y, q.w, h);
    if (S.B && S.t > 0) { g.globalAlpha = S.t; g.drawImage(S.B[i], 0, TOPM, q.w, h, 0, Y, q.w, h); g.globalAlpha = 1; } note('lys', q.w * h / 1e6);
  }
  function sceneFill() {
    const S = SC, q = S.q; if (SOFT || S.f >= q.n) return; if (!S.F) { S.F = off(q.w, q.h); S.f = 0; }
    for (let n = 0; n < (Look.on ? 2 : 1) && S.f < q.n && room(q.w * q.bh); n++) { spend(q.w * q.bh); fillBand(S, S.f++); }
  }
  function sceneLight() {
    const S = SC; if (!S.B) return; const want = clamp((view.hour - S.h) / (S.hb - S.h), 0, 1); S.t += clamp(want - S.t, -0.0015, 0.0015);
    if (S.t > 0.997) { giveBands(S.A); S.A = S.B; S.h = S.hb; S.B = null; S.t = 0; return; }   // the hour of B: it is the new A
    if (S.f < S.q.n || frameNo % 3 || !room(1e5)) return; spend(S.q.w * S.q.bh); fillBand(S, mixI = (mixI + 1) % S.q.n);
  }
  const dropPlanes = () => { dropPlaneJob(); for (const n in planes) { drop(planes[n].c); delete planes[n]; } };
  function sceneShow(sim, weather, C, sx, sy, L, dt, key, camK, baseK) {
    const show = () => { if (SC.q.w === cv.width && SC.q.h === cv.height) putScene(sx, sy, 1); else putScene(sx, sy, cv.width / SC.q.w, cv.height / SC.q.h); };
    { const place = (k) => k.slice(0, k.indexOf('|')); if (SC && sceneWas && place(sceneWas) !== place(sceneAt)) { dropSJob(); dropPlanes(); if (sceneH === H) keepScene(sceneWas, SC); else freeScene(SC); SC = null; } }   // another place: this one is kept for the way back
    if (!SC && kept.has(sceneAt)) { const S = kept.get(sceneAt); kept.delete(sceneAt); if (S.q.w === cv.width && S.q.h === cv.height) { SC = S; sceneWas = sceneAt; sceneKey = key; sceneCk = SC.ck = camK; SC.cam = sceneCam = { Z: C.Z, ox: C.ox, oy: C.oy }; sceneH = H; } else freeScene(S); }
    // (a screen a little higher or lower, a bar that came or went, or the rounding of another resolution: stretched until the new one is painted)
    if (SC && sceneH !== H && Math.abs(sceneH / H - 1) < 0.05) { sceneH = H; sceneKey = ''; }
    if (SC && !sceneCam && SC.cam && sceneH === H) { sceneCam = SC.cam; sceneCk = SC.ck; }   // (the same place after something else was painted in between: what it has is shown until the new is done)
    if (!SC || !sceneCam || sceneH !== H) {   // the first picture (or a screen of another shape): at once. Another resolution only stretches the old one for a moment
      note('hele omgivelsene (' + (!SC ? 'nytt sted' : sceneH !== H ? 'ny høyde' : 'nytt kamera') + ')', 0); startJob('now', sim, weather, C, view.hour, key, camK); sceneWork(1e9); takeJob(key, camK, C); show(); return;
    }
    if (key === sceneKey) {
      if (sJob && (sJob.kind !== 'next' || sJob.key !== key)) dropSJob();
      if ((planeIdle += dt || 0.016) > 4) dropPlanes(); moveN = 0;
      if (!SC.B) { const k = nextKnot(Math.max(SC.h, view.hour)); if (!sJob && k) startJob('next', sim, weather, C, k, key, camK); if (sJob && sceneWork(1.5)) { SC.B = sJob.S; SC.hb = sJob.hour; SC.h = Math.min(SC.h, SC.hb - 0.1); sJob = null; } } else sceneLight();
      sceneFill(); show(); return;
    }
    // a jump (Show all, Close-up), not a finger: the new picture is painted from the first frame, a band in each, and does not wait for the view to rest or for a quiet moment:
    // a tenth of a second and not half a second of drawn-out edges
    if (jumped && !sim.isPlant && sceneCk !== camK) { jumped = false; rush = camK; } if (rush !== camK) rush = '';
    if (sceneCk === camK || camStill >= 0.12 || rush) {   // the view is still, but it is another picture: painted behind the old one (or the planes)
      // (mq: the machine's own layers are being painted in another detail, and a piece of one stands in the surroundings: those first)
      if ((!mq || rush) && (!sJob || sJob.key !== key)) startJob('now', sim, weather, C, view.hour, key, camK);
      if ((!mq || rush) && sceneWork(rush ? 2e5 : 3)) { rush = ''; takeJob(key, camK, C); show(); return; }
    } else dropSJob();
    if (sceneCk === camK) { show(); return; }
    planeIdle = 0;
    // are the planes there? until then the last picture is pushed along, its edges drawn out
    let todo = null; for (const n of PL) if (!planes[n] || planes[n].fam !== layerGen) { todo = n; break; }
    if (todo) {
      // pushed along, everything in the picture follows the machine, the hills and the sky too: right for a small move only. Further than that the quarry
      // face would fill the screen for a moment and be gone again, so the rest of the planes are painted now
      const k1 = C.Z / sceneCam.Z, out = Math.max(Math.abs(k1 - 1) * 600, Math.abs(C.ox - sceneCam.ox * k1 - 360 * (1 - k1)), Math.abs(C.oy - sceneCam.oy * k1 - H / 2 * (1 - k1)));
      if (out > 45) { for (const n of PL) if (!planes[n] || planes[n].fam !== layerGen) planeStep(n, sim, weather, C, L, baseK, true); drawPlanes(sim, weather, C, sx * 2, sy * 2, L, baseK); return; }
      if (moveN++ > 0) planeStep(todo, sim, weather, C, L, baseK);
      const k = C.Z / sceneCam.Z, w = cv.width, h = cv.height, x = (C.ox - sceneCam.ox * k) * RS + sx, y = (C.oy - sceneCam.oy * k) * RS + sy, xr = x + w * k, yb = y + h * k, q = SC.q, kx = w / q.w * k, ky = h / q.h * k; putScene(x, y, kx, ky);
      // what the pushed picture does not reach is filled with its own edge, drawn out
      const lh = q.h - (q.n - 1) * q.bh; if (y > 0) ctx.drawImage(SC.A[0], 0, TOPM, q.w, 2, x, 0, w * k, y + 1); if (yb < h) ctx.drawImage(SC.A[q.n - 1], 0, TOPM + lh - 2, q.w, 2, x, yb - 1, w * k, h - yb + 1);
      if (x > 0 || xr < w) for (let i = 0; i < q.n; i++) { const Y = i * q.bh, bh = Math.min(q.bh, q.h - Y); if (x > 0) ctx.drawImage(SC.A[i], 0, TOPM, 2, bh, 0, y + Y * ky, x + 1, bh * ky + 1); if (xr < w) ctx.drawImage(SC.A[i], q.w - 2, TOPM, 2, bh, xr - 1, y + Y * ky, w - xr + 1, bh * ky + 1); }
      return;
    }
    drawPlanes(sim, weather, C, sx * 2, sy * 2, L, baseK);
  }
  // the site pickup parked by the stockpiles, side view at true size, nose to the left: a dark grey double cab with
  // black arch flares, a roll bar on the bed, roof rails, the amber beacon of a quarry vehicle and the company's name
  // on the doors. x0: front bumper, gy: the ground, P: mm to world units.
  function drawPickup(g, x0, gy, P, name) {
    const X = (mm) => x0 + P(mm), Y = (mm) => gy - P(mm), TAU2 = Math.PI * 2;
    const wr = 410, wf = 1000, wb = 4300, arch = wr + 95, roofX1 = 3350, cabBack = 3440, bedTop = 1100;
    const body = () => {
      g.beginPath(); g.moveTo(X(70), Y(380)); g.lineTo(X(40), Y(620)); g.lineTo(X(60), Y(860));
      g.quadraticCurveTo(X(140), Y(960), X(420), Y(990)); g.lineTo(X(1500), Y(1040)); g.lineTo(X(1660), Y(1070));
      g.lineTo(X(2230), Y(1790)); g.quadraticCurveTo(X(2280), Y(1820), X(2400), Y(1820)); g.lineTo(X(roofX1 - 60), Y(1815));
      g.quadraticCurveTo(X(roofX1 + 20), Y(1810), X(roofX1 + 40), Y(1740)); g.lineTo(X(cabBack), Y(bedTop + 20));
      g.lineTo(X(cabBack + 40), Y(bedTop)); g.lineTo(X(5250), Y(bedTop)); g.lineTo(X(5290), Y(1060)); g.lineTo(X(5300), Y(470)); g.lineTo(X(5260), Y(380));
      g.lineTo(X(wb + arch), Y(380)); g.arc(X(wb), Y(wr), P(arch), 0, Math.PI, true);
      g.lineTo(X(wf + arch), Y(380)); g.arc(X(wf), Y(wr), P(arch), 0, Math.PI, true);
      g.closePath();
    };
    // wheel wells, dark behind the tyres
    g.fillStyle = '#16181a'; for (const wx of [wf, wb]) { g.beginPath(); g.arc(X(wx), Y(wr), P(arch - 20), Math.PI, 0); g.closePath(); g.fill(); }
    // the body, shaded top to bottom, with an outline
    const bg = g.createLinearGradient(0, Y(1820), 0, Y(380)); bg.addColorStop(0, '#5b6168'); bg.addColorStop(0.55, '#3a3f45'); bg.addColorStop(1, '#24282c');
    g.fillStyle = bg; body(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, P(18)); body(); g.stroke();
    // tinted glass, a reflection, the B-pillar
    g.fillStyle = 'rgba(20,28,36,.9)';
    g.beginPath(); g.moveTo(X(1720), Y(1100)); g.lineTo(X(2250), Y(1745)); g.lineTo(X(roofX1 - 60), Y(1745)); g.lineTo(X(cabBack - 50), Y(1120)); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(X(1800), Y(1120)); g.lineTo(X(2150), Y(1560)); g.lineTo(X(2300), Y(1560)); g.lineTo(X(1960), Y(1120)); g.closePath(); g.fill();
    g.fillStyle = '#3a3f45'; g.fillRect(X(2800), Y(1760), P(80), P(660));
    // door seams, handles, the mirror
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = Math.max(1, P(14));
    for (const sx of [1720, 2790, 3420]) { g.beginPath(); g.moveTo(X(sx), Y(1080)); g.lineTo(X(sx + (sx < 2000 ? -40 : 0)), Y(430)); g.stroke(); }
    g.beginPath(); g.moveTo(X(1690), Y(430)); g.lineTo(X(3420), Y(430)); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.45)'; for (const hx of [2560, 3200]) g.fillRect(X(hx), Y(960), P(170), P(40));
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(X(1680), Y(1110)); g.lineTo(X(1820), Y(1130)); g.lineTo(X(1830), Y(1270)); g.lineTo(X(1700), Y(1260)); g.closePath(); g.fill();
    // shoulder line and the shadow along the sill
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, P(16)); g.beginPath(); g.moveTo(X(450), Y(985)); g.lineTo(X(5240), Y(1040)); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X(wf + arch), Y(470), P(wb - wf - 2 * arch), P(90));
    // the company's name across the doors, white letters on an amber rule
    if (name) {
      const txt = String(name).toUpperCase().trim(), maxW = P(1500), font = (fs) => `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      let fs = P(230); g.font = font(fs); const w = g.measureText(txt).width; if (w > maxW) { fs *= maxW / w; g.font = font(fs); }
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#f2f1ec';
      g.fillText(txt, X(2570), Y(570));
      g.fillStyle = '#ffb000'; g.fillRect(X(1800), Y(540), P(1540), P(40));
    }
    // bed: the rail, the tailgate seam, a roll bar; roof rails
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X(cabBack + 40), Y(bedTop), P(5250 - cabBack - 40), P(40));
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = Math.max(1, P(14)); g.beginPath(); g.moveTo(X(5180), Y(bedTop - 20)); g.lineTo(X(5180), Y(480)); g.stroke();
    g.strokeStyle = '#1b1d20'; g.lineWidth = Math.max(1.5, P(70)); g.beginPath(); g.moveTo(X(cabBack + 150), Y(bedTop)); g.lineTo(X(cabBack + 260), Y(1560)); g.lineTo(X(cabBack + 900), Y(1560)); g.lineTo(X(cabBack + 1100), Y(bedTop)); g.stroke();
    g.lineWidth = Math.max(1, P(40)); g.beginPath(); g.moveTo(X(2350), Y(1870)); g.lineTo(X(3250), Y(1870)); g.stroke();
    // headlight, grille, chrome bar, tail light, bumpers
    g.fillStyle = '#fff6d8'; g.beginPath(); g.moveTo(X(70), Y(830)); g.lineTo(X(380), Y(900)); g.lineTo(X(380), Y(800)); g.lineTo(X(90), Y(760)); g.closePath(); g.fill();
    g.fillStyle = '#0d0e10'; g.fillRect(X(40), Y(750), P(120), P(250));
    g.fillStyle = '#c9ccd0'; g.fillRect(X(40), Y(690), P(140), P(40));
    g.fillStyle = '#c0281e'; g.fillRect(X(5240), Y(1000), P(60), P(260));
    g.fillStyle = '#2a2c2f'; g.fillRect(X(20), Y(480), P(330), P(130)); g.fillRect(X(5100), Y(500), P(220), P(110));
    // the amber beacon on the roof (a quarry rule)
    g.fillStyle = '#ffb000'; g.beginPath(); g.moveTo(X(2450), Y(1830)); g.lineTo(X(2500), Y(1930)); g.lineTo(X(2740), Y(1930)); g.lineTo(X(2790), Y(1830)); g.closePath(); g.fill();
    // tyres, dark rims with six holes, black arch flares
    for (const wx of [wf, wb]) {
      const cx = X(wx), cy = Y(wr);
      g.fillStyle = '#1a1b1d'; g.beginPath(); g.arc(cx, cy, P(wr), 0, TAU2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = Math.max(1, P(30)); g.beginPath(); g.arc(cx, cy, P(wr - 50), 0, TAU2); g.stroke();
      const rg = g.createRadialGradient(cx - P(60), cy - P(60), 0, cx, cy, P(240)); rg.addColorStop(0, '#4a4d51'); rg.addColorStop(1, '#1f2124');
      g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, P(235), 0, TAU2); g.fill();
      g.fillStyle = 'rgba(0,0,0,.45)'; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; g.beginPath(); g.arc(cx + Math.cos(a) * P(150), cy + Math.sin(a) * P(150), P(45), 0, TAU2); g.fill(); }
      g.fillStyle = '#2a2c2f'; g.beginPath(); g.arc(cx, cy, P(60), 0, TAU2); g.fill();
      g.strokeStyle = '#0d0e10'; g.lineWidth = Math.max(1.5, P(90)); g.beginPath(); g.arc(cx, cy, P(arch + 30), Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    }
    // its shadow on the ground
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(X(2650), Y(10), P(2800), P(60), 0, 0, TAU2); g.fill();
  }
  // everyday things at true size on the yard, so the size of the machine reads:
  // a 200 litre oil drum, an IBC tank and a pickup truck
  function drawRefs(g, sim) {
    const mm = sim.mmpx, P = (v) => v / mm, gy = 1130, F = Machine.G.FEED;
    // under the feeder, right of the crusher
    let x = (sim.up.scalper ? 1240 + Math.max(P(2600), sim.fillShape().R * 1.2) : 1180) + P(400);
    // IBC: 1.2 m long, 1.16 m high, white tank in a galvanised cage on a pallet
    { const w = P(1200), h = P(1160), pal = P(150);
      g.fillStyle = '#6b5a44'; g.fillRect(x, gy - pal, w, pal);
      g.fillStyle = 'rgba(236,236,228,.92)'; g.fillRect(x + P(40), gy - h + P(30), w - P(80), h - pal - P(30));
      g.fillStyle = 'rgba(120,110,90,.35)'; g.fillRect(x + P(40), gy - pal - P(380), w - P(80), P(380));   // what is left in it
      g.strokeStyle = '#9aa0a4'; g.lineWidth = Math.max(1.5, P(30));
      g.strokeRect(x + P(20), gy - h, w - P(40), h - pal);
      for (let k = 1; k < 4; k++) { const xx = x + P(20) + (w - P(40)) * k / 4; g.beginPath(); g.moveTo(xx, gy - h); g.lineTo(xx, gy - pal); g.stroke(); }
      g.beginPath(); g.moveTo(x + P(20), gy - h + (h - pal) / 2); g.lineTo(x + w - P(20), gy - h + (h - pal) / 2); g.stroke();
      x += w + P(350); }
    // 200 l oil drum: 0.88 m high, 0.58 m across
    for (const c of ['#2f5d8a', '#8a2f24']) {
      const w = P(580), h = P(880);
      if (x + w > F.x1 - P(300)) break;
      const dg = g.createLinearGradient(x, 0, x + w, 0); dg.addColorStop(0, 'rgba(0,0,0,.35)'); dg.addColorStop(0.35, 'rgba(255,255,255,.12)'); dg.addColorStop(1, 'rgba(0,0,0,.4)');
      g.fillStyle = c; g.fillRect(x, gy - h, w, h); g.fillStyle = dg; g.fillRect(x, gy - h, w, h);
      g.fillStyle = 'rgba(0,0,0,.35)'; for (const f of [0.33, 0.66]) g.fillRect(x, gy - h * f - P(12), w, P(24));
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - P(10), gy - h - P(15), w + P(20), P(30));
      x += w + P(120);
    }
    // the site pickup parked left of the plant: 5.3 m long, 1.93 m high to the beacon
    if (!Look.on) { const L = P(5300), PS = sim.pileShape(), x0 = Math.min(sim.stacker().head.x - P(sim.up.vsi && sim.up.cone ? 18200 : sim.up.vsi || sim.up.cone ? 14000 : sim.up.kjegle || sim.up.hsi ? 10600 : sim.up.sikt ? 9000 : 6500), PS.stock && PS.stock.R > 0 ? PS.stock.cx - PS.stock.R - P(1500) : Infinity) - L;
      drawPickup(g, x0, gy, P, sim.save && sim.save.company);
    }
  }
  // ---------- bought things that used to be invisible (22.12.2026) ----------
  // All of it is painted into the cached pictures (scene, quarry face, machine back), so it costs nothing per frame.
  // on the motor plinth: the frequency converter's cabinet over the motor, the lubrication pump and its lines to the bearing
  function drawPlinthKit(g, sim) {
    const up = sim.up, E = Machine.G.E0;
    if (up.vfd) {
      const x = 4, y = 738, w = 66, h = 112;
      g.strokeStyle = '#15171a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 18, y + h); g.lineTo(x + 18, 864); g.moveTo(x + 50, y + h); g.lineTo(x + 50, 864); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 4, y + 5, w, h);
      const c = g.createLinearGradient(x, 0, x + w, 0); c.addColorStop(0, '#d9dcd8'); c.addColorStop(1, '#a9adaa'); g.fillStyle = c; g.fillRect(x, y, w, h);
      g.strokeStyle = '#5b5f60'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, w - 6, h - 6); if (Look.on) LookM.glossy(g, x, y, w, h);
      g.fillStyle = '#10201a'; g.fillRect(x + 11, y + 12, 44, 24); g.fillStyle = '#6fe08a'; g.font = '700 17px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.fillText('Hz', x + 33, y + 30);
      for (const [dx, col] of [[17, '#46d06a'], [33, '#e9b11c'], [49, '#c0281e']]) { g.fillStyle = col; g.beginPath(); g.arc(x + dx, y + 49, 4.5, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 5; i++) g.fillRect(x + 13, y + 68 + i * 7, 40, 3);
    }
    if (up.autogrease) {
      const x = 80, y = 708, w = 34;
      g.strokeStyle = '#1a1b1c'; g.lineWidth = 6; const line = (o) => { g.beginPath(); g.moveTo(x + 8 + o * 9, y + 6); g.lineTo(x + 8 + o * 9, y - 22 - o * 8); g.lineTo(12 + o * 9, y - 22 - o * 8); g.lineTo(12 + o * 9, E.y + 40); g.stroke(); };
      line(0); line(1); g.strokeStyle = '#c98a4b'; g.lineWidth = 3; line(0); line(1);
      g.fillStyle = '#2b2d30'; g.fillRect(x - 3, y + 62, w + 6, 32);                                                     // the pump block
      const c = g.createLinearGradient(x, 0, x + w, 0); c.addColorStop(0, '#d8dcd6'); c.addColorStop(0.4, '#f4f5f0'); c.addColorStop(1, '#9ea39d'); g.fillStyle = c; g.fillRect(x, y, w, 62);   // the clear reservoir
      g.fillStyle = '#b5561f'; g.fillRect(x + 2, y + 24, w - 4, 37); g.fillStyle = '#c0281e'; g.fillRect(x - 2, y - 5, w + 4, 8);
      g.fillStyle = '#46d06a'; g.beginPath(); g.arc(x + 9, y + 78, 4, 0, TAU); g.fill();
    }
  }
  // on the benches of the quarry face: the drill rig (blast plan) and the extra crushing lines. They hang on the face
  // (same parallax), a little bigger than the distance says so they can be made out in "Show all"
  function drawBenches(g, sim, C, sf, faceTop, B, o) {   // o: scale and parallax of the New look
    const up = sim.up; if (!up.blast && !up.lines) return;
    const mm = sim.mmpx, E = plantBox(sim), Wm = (E.x1 - E.x0) * mm, mid = (E.x0 + E.x1) / 2 * mm, k = o ? o.k : 0.55 * C.Z / mm, kp = o ? o.kp : 0.3;
    const put = (frac, v, draw) => { const x = 360 + (mid + frac * Wm / kp - C.cx * mm) * sf, y = faceTop + v * 1000 * sf; if (x < B.x0 - 14000 * k || x > B.x1 + 14000 * k) return; g.save(); g.translate(x, y); g.scale(k, k); draw(); g.restore(); };
    const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, -y) : g.moveTo(x, -y)); g.closePath(); g.fill(); if (Look.on) LookM.lit(g, p.map(([x, y]) => [x, -y]), c); };
    const shade = (r) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, 0, r, 260, 0, 0, TAU); g.fill(); };
    const Y = Yard.on(sim), HI = Look.on ? 14.1 : 0.4;   // (behind the machines on their bench: up on the next one, in the gaps between them)
    if (up.blast) put(Y ? 0.31 : -0.3, Y ? HI : 14.1, () => {
      shade(3600);
      for (let i = 0; i < 5; i++) poly('#ef6b16', [2600 + i * 1100, 0], [2760 + i * 1100, 0], [2680 + i * 1100, 700]);         // the marked, loaded holes
      poly('#1f1f1f', [-2100, 0], [1300, 0], [1500, 350], [1300, 750], [-2100, 750], [-2300, 350]);
      poly('#c8501c', [-2300, 800], [600, 800], [600, 2100], [-2300, 2200]); poly('#8f3410', [-2300, 800], [600, 800], [600, 1100], [-2300, 1100]);
      poly('#c8501c', [650, 800], [1700, 800], [1700, 2900], [800, 2900]); poly('#9fb6c2', [900, 1700], [1560, 1700], [1560, 2700], [980, 2700]);
      poly('#33363a', [1700, 1300], [2300, 1700], [2300, 2000], [1700, 1700]);
      poly('#e0a21d', [2150, 150], [2500, 150], [2500, 8600], [2150, 8600]); poly('#5a5d60', [2270, 0], [2380, 0], [2380, 7800], [2270, 7800]); poly('#26282b', [2050, 5200], [2600, 5200], [2600, 6100], [2050, 6100]);
    });
    const paint = [[58, 104, 150], [74, 122, 84]];
    for (let i = 0; i < Math.min(2, up.lines || 0); i++) put((Y ? [-0.01, -0.17] : [0.23, -0.08])[i], Y ? HI : 27.9, () => {
      const c = rgb(paint[i]), d = rgb(mixc(paint[i], [0, 0, 0], 0.35));
      shade(8200);
      poly('#a39b8c', [-9800, 0], [-4700, 0], [-7250, 1900]); poly('#8b8375', [-7250, 1900], [-4700, 0], [-6600, 0]);           // its pile
      g.strokeStyle = '#2c2e31'; g.lineWidth = 330; g.beginPath(); g.moveTo(-900, -700); g.lineTo(-7000, -3300); g.stroke();      // conveyor
      for (const x of [-2600, -4600]) poly('#3a3d40', [x, 0], [x + 160, 0], [x + 160, 700 + (-900 - x) * 0.42], [x, 700 + (-900 - x) * 0.42]);
      poly('#3a3d40', [-1300, 0], [2500, 0], [2500, 500], [-1300, 500]);
      poly(c, [-1200, 500], [2300, 500], [2600, 3600], [-700, 3600]); poly(d, [900, 500], [2300, 500], [2600, 3600], [1300, 3600]);
      g.fillStyle = d; g.beginPath(); g.arc(-900, -2900, 1250, 0, TAU); g.fill(); g.fillStyle = '#26282b'; g.beginPath(); g.arc(-900, -2900, 820, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(-900, -2900, 300, 0, TAU); g.fill();
      poly('#e0a21d', [-300, 3600], [6200, 4200], [6200, 5300], [-900, 5000]); for (const x of [3400, 5600]) poly('#3a3d40', [x, 0], [x + 220, 0], [x + 220, 4000], [x, 3900]);   // hopper and feeder
      poly('#8d8579', [0, 5000], [900, 5700], [2300, 5500], [3600, 5950], [5600, 5300]);
      poly('#d9dcd8', [-4300, 0], [-2700, 0], [-2700, 2300], [-4300, 2300]); poly('#5d7f93', [-4050, 1100], [-2950, 1100], [-2950, 1950], [-4050, 1950]);   // the crew's cabin
    });
  }
  // one rough block of armourstone, centred at (x, y), in the current units; f: its shape
  function block(x, y, w, h, col, f) {
    const q = (i) => ((f * 37 + i * 53) % 17) / 17 - 0.5, pts = [[-0.5, 0.18 + q(1) * 0.2], [-0.4 + q(2) * 0.1, -0.42], [0.05 + q(3) * 0.3, -0.5], [0.42, -0.36 + q(4) * 0.15], [0.5, 0.2 + q(5) * 0.2], [0.36, 0.5], [-0.38, 0.5]];
    const at = ([a, b]) => [x + a * w, y + b * h], path = (l) => { ctx.beginPath(); l.map(at).forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); };
    ctx.fillStyle = rgb(mixc(col, [0, 0, 0], 0.12 + 0.12 * (q(6) + 0.5))); path(pts); ctx.fill();
    ctx.fillStyle = rgb(mixc(col, [255, 255, 255], 0.22)); path([pts[0], pts[1], pts[2], [0.08 + q(7) * 0.2, -0.12]]); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.2)'; path([[0.08 + q(7) * 0.2, -0.12], pts[3], pts[4], pts[5]]); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = Math.max(w * 0.02, 0.6 / Math.max(0.05, view.camZ || 0.2)); path(pts); ctx.stroke();
  }
  // the yard in front of the plant (seen in "Show all"): the crew cabin (early start), the sales office, the wheel loader,
  // the second truck, and the grapple with its armourstone. Row A stands 4.8 m in front of the plant, row B 11.3 m.
  function drawYardKit(sim, weather, C) {
    const up = sim.up; if (!(up.early || up.sales || up.stockloader || up.truck2 || up.grapple)) return;
    const mm = sim.mmpx, P = (v) => v / mm, E = plantBox(sim), yA = 1130 + P(4800), yB = 1130 + P(11300), top = H + (Look.on ? 300 : PM);
    const vis = (y, h) => C.oy + (y - P(h)) * C.Z < top;
    if (!vis(yA, 4200)) return;
    const kA = Look.on ? Look.size(sim, yA) : 1, kB = Look.on ? Look.size(sim, yB) : 1;   // (New: a little bigger the nearer it stands)
    const at = (x, y, w, draw) => { ctx.save(); ctx.translate(x, y); if (Look.on) { const s = Look.size(sim, y); ctx.scale(s / mm, s / mm); Look.shade(ctx, w); } else { ctx.scale(1 / mm, 1 / mm); ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.beginPath(); ctx.ellipse(w / 2, 30, w * 0.54, 230, 0, 0, TAU); ctx.fill(); } draw(); ctx.restore(); };
    const near = (x, y, s, draw) => { if (s === 1) { draw(); return; } ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y); draw(); ctx.restore(); };
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, -y - h, w, h); if (Look.on) LookM.litRect(ctx, x, -y - h, w, h, c); };                 // y: up from the ground, mm
    const poly = (c, ...p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x, -y) : ctx.moveTo(x, -y)); ctx.closePath(); ctx.fill(); if (Look.on) LookM.lit(ctx, p.map(([x, y]) => [x, -y]), c); };
    const grad = (x, y, w, h, a, b) => { const g = ctx.createLinearGradient(0, -y - h, 0, -y); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(x, -y - h, w, h); if (Look.on) LookM.litRect(ctx, x, -y - h, w, h, a === '#ffe9ae' ? 'rgba' : a); };
    const label = (t, x, y, fs, c, maxW) => { ctx.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; const w = ctx.measureText(t).width; if (w > maxW) ctx.font = `700 ${fs * maxW / w}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = c; ctx.fillText(t, x, -y); };
    const cabin = (w, a, b) => {
      for (const x of [150, w - 450]) rect(x, 0, 300, 260, '#6b6a66');
      grad(0, 250, w, 2450, a, b); ctx.fillStyle = 'rgba(0,0,0,.09)'; for (let x = 160; x < w; x += 230) ctx.fillRect(x, -2700, 50, 2450);
      rect(-70, 2680, w + 140, 130, '#4a4e52');
    };
    const window_ = (x, y, w, h) => { rect(x - 60, y - 60, w + 120, h + 120, '#f3f1ea'); grad(x, y, w, h, '#ffe9ae', '#e8bf6a'); rect(x + w / 2 - 25, y, 50, h, '#f3f1ea'); };
    const wheel = (x, r, rim) => { if (Look.on) { LookM.wheelArt(ctx, x, -r, r, rim); return; } ctx.fillStyle = '#17181a'; ctx.beginPath(); ctx.arc(x, -r, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#2b2d30'; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.arc(x, -r, r * 0.86, 0, TAU); ctx.stroke(); ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(x, -r, r * 0.5, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(x, -r, r * 0.2, 0, TAU); ctx.fill(); };
    let x = E.x0 + P(900);
    if (up.sales) { at(x, yA, 5600, () => {
      cabin(5600, '#f0ede4', '#c9c4b6');
      rect(500, 250, 950, 2050, '#2f5d8a'); rect(650, 1300, 650, 800, '#ffe2a0'); rect(400, 0, 1150, 240, '#8a8680');
      window_(1950, 1150, 1300, 950); window_(3750, 1150, 1300, 950);
      rect(900, 2810, 3800, 800, '#1f2326'); rect(900, 2810, 3800, 70, '#ffb000'); label(I18N.t('SALES OFFICE'), 2800, 3020, 560, '#f4f1e8', 3500);
    }); x += P(6700) * kA; }
    if (up.early) { at(x, yA, 3000, () => {
      cabin(3000, '#e0a21d', '#a87412'); rect(300, 250, 850, 2000, '#3a3f45'); window_(1550, 1100, 1050, 850);
      // the clock: six o'clock, when the driver starts
      ctx.fillStyle = '#2b2d30'; ctx.beginPath(); ctx.arc(1500, -3250, 520, 0, TAU); ctx.fill(); ctx.fillStyle = '#f7f4ea'; ctx.beginPath(); ctx.arc(1500, -3250, 430, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1b1d20'; ctx.lineWidth = 80; ctx.beginPath(); ctx.moveTo(1500, -3620); ctx.lineTo(1500, -2990); ctx.stroke();
    }); x += P(4100) * kA; }
    if (up.stockloader) at(up.wash ? Math.min(P(3500), E.x1 - P(8200)) : Math.max(x, Math.min(sim.stacker().head.x - P(1500), E.x1 - P(8200))), yA, 7400, () => {
      const Y = '#e8b024', D = '#a87a10', K = '#26282b';
      wheel(5500, 800, Y); 
      poly(K, [1900, 700], [6400, 700], [6400, 1100], [1900, 1100]);
      poly(Y, [4300, 1050], [6900, 1050], [7050, 1500], [6950, 2350], [4300, 2500]); poly(D, [4300, 1050], [6900, 1050], [7050, 1400], [4300, 1400]);
      for (let i = 0; i < 5; i++) rect(5200 + i * 260, 1600, 130, 600, 'rgba(0,0,0,.3)'); rect(6000, 2400, 130, 700, K);
      poly(D, [2950, 1050], [4350, 1050], [4350, 3450], [3250, 3450]); poly('#a9c3cf', [3150, 2000], [4200, 2000], [4200, 3300], [3400, 3300]); rect(3750, 2000, 80, 1300, K); rect(3050, 3420, 1450, 150, Y); rect(3700, 3570, 200, 170, '#ffb020');
      wheel(2700, 800, Y);
      // the arms and the bucket, low and full of stone
      poly(Y, [3300, 2050], [3300, 1650], [1500, 650], [1300, 950]); poly('#c9ccce', [2900, 1300], [2900, 1180], [1500, 950], [1500, 1050]);
      poly('#8d8579', [-150, 1000], [250, 1450], [800, 1560], [1350, 1150]); poly('#a59c8e', [250, 1450], [800, 1560], [650, 1200]);
      poly('#4b4f54', [-350, 160], [1100, 160], [1500, 600], [1450, 1200], [1150, 1050], [-100, 1000]); poly('#2f3236', [-450, 120], [1100, 120], [1100, 230], [-300, 230]);
    });
    if (!vis(yB, 6500)) return;
    if (up.grapple) {
      const dep = rockOf(sim); let col = [150, 146, 138];
      if (dep) { let t = 0, c = [0, 0, 0]; for (const k in dep) { const m = MATS[k]; if (!m || m.steel || m.soil) continue; c = c.map((v, i) => v + mixc(m.base, m.fresh, 0.4)[i] * dep[k]); t += dep[k]; } if (t > 0) col = c.map(v => v / t); }
      const x0 = E.x0 + P(900), n = clamp(4 + Math.round(((sim.save && sim.save.stock && sim.save.stock.armour) || 0) / 60), 4, 9);   // the stack follows what is in stock
      const B = [[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [1, 2], [2, 2]];
      at(x0, yB, 6000, () => { for (let i = 0; i < n; i++) { const [a, b] = B[i]; block(850 + a * 1430, -520 - b * 960, 1480, 1060, col, i + 1); } });
      at(x0 + P(10400), yB, 3600, () => {}); near(x0 + P(12000), yB, kB, () => drawGrapple(sim, x0 + P(12000), yB, col));
    }
    if (up.truck2) { const lv = up.loader || 0, L = sim.trGeom().spec.L + [4100, 4000, 2500, 2700][lv]; const tx = E.x1 - P(L + 900) * kB; at(tx, yB, L, () => {}); near(tx, yB, kB, () => drawTruck(sim, weather, { x: tx, y: yB })); }
  }
  // ---------- the big plant (24.12.2026): cones, washing plant, transformer station, rail ----------
  // Painted into the cached scene like the rest of the yard, so it costs nothing per frame. Units: mm, y up from the ground.
  function kitPen(sim) {
    const mm = sim.mmpx, g = ctx, P = (v) => v / mm;
    const K = {
      P, at: (x, y, w, draw, sh = 230) => { g.save(); g.translate(x, y); if (Look.on) { const s = Look.size(sim, y); g.scale(s / mm, s / mm); if (w) Look.shade(g, w, 3000); draw(); g.restore(); return; } g.scale(1 / mm, 1 / mm); if (w) { g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(w / 2, 30, w * 0.54, sh, 0, 0, TAU); g.fill(); } draw(); g.restore(); },
      rect: (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, -y - h, w, h); if (Look.on) LookM.litRect(g, x, -y - h, w, h, c); },
      poly: (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, -y) : g.moveTo(x, -y)); g.closePath(); g.fill(); if (Look.on) LookM.lit(g, p.map(([x, y]) => [x, -y]), c); },
      line: (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, -y) : g.moveTo(x, -y)); g.stroke(); },
      disc: (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, -y, r, 0, TAU); g.fill(); },
      // a round thing seen from the side: lit from the left, dark at the right edge
      tube: (x, y, w, h, col, w2 = w) => { const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, rgb(mixc(col, [0, 0, 0], 0.25))); s.addColorStop(0.28, rgb(mixc(col, [255, 255, 255], 0.28))); s.addColorStop(0.6, rgb(col)); s.addColorStop(1, rgb(mixc(col, [0, 0, 0], 0.45))); g.fillStyle = s; const d = (w - w2) / 2; g.beginPath(); g.moveTo(x, -y); g.lineTo(x + w, -y); g.lineTo(x + w - d, -y - h); g.lineTo(x + d, -y - h); g.closePath(); g.fill(); },
      label: (t, x, y, fs, c, maxW) => { g.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; const w = g.measureText(t).width; if (w > maxW) g.font = `700 ${fs * maxW / w}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(t, x, -y); },
      rail: (x0, x1, y) => { K.line('#c9a227', 70, [x0, y + 1050], [x1, y + 1050]); K.line('#c9a227', 45, [x0, y + 560], [x1, y + 560]); for (let x = x0; x <= x1 + 1; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1300))) K.line('#c9a227', 60, [x, y], [x, y + 1050]); },
      belt: (x0, y0, x1, y1, legs = 3) => { for (let i = 1; i <= legs; i++) { const k = i / (legs + 0.6), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; K.line('#33363a', 150, [x, 0], [x, y - 150]); }
        K.line('#4a4e53', 420, [x0, y0 - 120], [x1, y1 - 120]); K.line('#17181a', 150, [x0, y0 + 130], [x1, y1 + 130]); K.disc(x0, y0 + 40, 260, '#5b6066'); K.disc(x1, y1 + 40, 260, '#5b6066'); }
    };
    return K;
  }
  // where the transformer station begins: wholly to the left of the crusher and its motor (behind them the posts of its fence were pale stripes in the sky)
  const powerX = (sim) => { const mm = sim.mmpx, q = (Look.on ? Look.size(sim, 1130) : 1) / mm; return Math.min(sim.stacker().head.x + 1500 / mm, -740 - 9400 * q); };
  // behind the stockpiles, beside the screen: the bigger cones (up.cone 1: 250 kW, 2: 600 kW) in place of the first one, and the washing plant
  function drawBigPlant(sim, C) {
    const up = sim.up, lv = up.kjegle && !Yard.on(sim) ? up.cone || 0 : 0; if (!(lv || up.screen2 || up.power)) return;
    const { P, at, rect, poly, line, disc, tube, label, rail, belt } = kitPen(sim), hx = sim.stacker().head.x, gy = 1130;
    if (up.screen2) {
      // two long stackers from under the screen, out over the piles
      at(hx - P(3600), gy, 0, () => { belt(0, 1700, -7600, 5200, 3); belt(-600, 1200, -13200, 4300, 4); });
    }
    if (lv) {
      const k = lv === 2 ? 1.32 : 1, paint = sim.tier.paint[0], c = (paint[0] + paint[1] + paint[2] < 160) ? [120, 124, 128] : paint, dk = rgb(mixc(c, [0, 0, 0], 0.35));
      at(hx - P(7700 + (k - 1) * 2600), gy, 0, () => {
        const g = ctx; g.scale(k, k);
        // the concrete stand and the steel deck the cone sits on
        poly('#8b867c', [-2100, 0], [-1700, 2300], [-900, 2300], [-900, 0]); poly('#77726a', [900, 0], [900, 2300], [1700, 2300], [2100, 0]); rect(-2500, 2300, 5000, 260, '#3b3f44'); rect(-900, 1500, 1800, 800, '#1f2124');
        // motor and belt guard, on the deck to the left
        rect(-2450, 2560, 420, 520, '#2c2f33'); tube(-3300, 2650, 1150, 780, [66, 104, 140]); rect(-3500, 2300, 1100, 260, '#3b3f44'); line('#3b3f44', 150, [-3300, 2300], [-2100, 900]); poly('#d9a21c', [-2200, 2650], [-1500, 2650], [-1500, 3500], [-2200, 3300]);
        // main frame, adjustment ring with its hydraulic cylinders, bonnet and feed hopper
        tube(-1450, 2560, 2900, 1250, c, 2500); rect(-1600, 3780, 3200, 230, dk); tube(-1500, 4010, 3000, 620, c, 2700); for (const x of [-1330, -700, 0, 700, 1330]) { rect(x - 95, 3300, 190, 760, '#c9ccce'); rect(x - 125, 3240, 250, 170, '#26282b'); }
        tube(-1000, 4630, 2000, 420, mixc(c, [0, 0, 0], 0.15), 1500); poly('#55595e', [-1250, 5900], [1250, 5900], [760, 5030], [-760, 5030]); poly('rgba(255,255,255,.12)', [-1250, 5900], [-500, 5900], [-350, 5030], [-760, 5030]); rect(-1330, 5850, 2660, 130, '#e0a21d');
        rail(-2450, 2450, 2560); line('#c9a227', 80, [2450, 2560], [3500, 0]); line('#c9a227', 80, [2700, 2700], [3750, 0]); for (let i = 1; i < 8; i++) line('#7c6416', 60, [2450 + i * 131, 2560 - i * 320], [2720 + i * 131, 2560 - i * 320]);
        label(lv === 2 ? '600 kW' : '250 kW', 0, 2950, 560, 'rgba(255,255,255,.9)', 2000);
        // the feed belt from the screen, into the hopper
        g.scale(1 / k, 1 / k); belt(5200, 2500, 700 * k, 6300 * k, 1);
      });
      sign(hx - P(7700 + (k - 1) * 2600), gy - P(6300 * k), 'CONE', 1);
    }
    // the transformer station: a fenced yard with a transformer, insulators and a pylon carrying the line in
    if (up.power) at(powerX(sim), gy, 0, () => {
      if (!Yard.on(sim)) {   // (with the other machines on their bench the pylon stands up there)
      line('#7d8388', 170, [900, 0], [1500, 13500]); line('#7d8388', 170, [2700, 0], [2100, 13500]); for (let i = 0; i < 6; i++) { const a = 900 + i * 100, b = 2700 - i * 100, y = i * 2200; line('#8a9095', 80, [a, y], [b - 100, y + 2200]); line('#8a9095', 80, [b, y], [a + 100, y + 2200]); }
      line('#7d8388', 190, [-700, 11600], [4300, 11600]); line('#7d8388', 190, [-100, 13200], [3700, 13200]);
      for (const [x, y] of [[-600, 11600], [4200, 11600], [0, 13200], [3600, 13200]]) { rect(x - 90, y - 800, 180, 800, '#7a3f2a'); const g = ctx; g.strokeStyle = 'rgba(30,32,36,.7)'; g.lineWidth = 55; g.beginPath(); g.moveTo(x, 800 - y); g.quadraticCurveTo(x - 24000, 5200 - y, x - 52000, -600 - y); g.stroke(); } }
      rect(5200, 0, 3600, 350, '#8b867c'); tube(5500, 350, 3000, 2300, [104, 122, 112]); for (let i = 0; i < 8; i++) rect(5620 + i * 370, 500, 130, 1950, 'rgba(0,0,0,.28)'); for (const x of [6000, 7000, 8000]) { tube(x - 110, 2650, 220, 1100, [128, 66, 44]); disc(x, 3850, 130, '#c9ccce'); }
      poly('#ffd000', [6750, 1300], [7250, 1300], [7000, 1750]); line('#aab0b4', 60, [4700, 1900], [9300, 1900]); for (let x = 4700; x <= 9301; x += 460) line('#aab0b4', 45, [x, 0], [x, 1950]);
    });
  }
  // in front of the plant: the washing plant (in the crew's row) and, nearest to you, the rail siding with its silo and train
  function drawRail(sim, C) {
    const up = sim.up; if (!(up.wash || up.rail)) return;
    const { P, at, rect, poly, line, disc, tube, label, rail, belt } = kitPen(sim), E = plantBox(sim), g = ctx, yA = 1130 + P(6200), yC = 1130 + P(18200), top = H + (Look.on ? 300 : PM);
    // (wholly to the left of the crusher and its motor: under it, its blue pipe filled the close-up and seemed to come out of the jaw)
    if (up.wash && C.oy + (yA - P(5400)) * C.Z < top) at(P(-600 - 15500 * (Look.on ? Look.size(sim, yA) : 1)), yA, 15500, () => {
      // the sand pile and the dewatering screen that drops it, the cyclones on their tower, the sump and the settling tank
      poly('#cdb27a', [-300, 0], [1900, 1650], [2200, 1650], [4300, 0]); poly('#e3cd98', [-300, 0], [1900, 1650], [2100, 1650], [1200, 0]);
      line('#33363a', 170, [3100, 0], [3100, 2500]); line('#33363a', 170, [5700, 0], [5700, 2700]); poly('#2f6f9e', [2100, 2500], [6300, 2900], [6300, 3700], [2100, 3200]); poly('rgba(255,255,255,.18)', [2100, 3000], [6300, 3480], [6300, 3700], [2100, 3200]);
      for (const x of [6100, 8300]) line('#4a4e53', 190, [x, 0], [x, 4700]); line('#4a4e53', 90, [6100, 300], [8300, 2300]); line('#4a4e53', 90, [8300, 300], [6100, 2300]); rect(5800, 2500, 2800, 180, '#3b3f44'); rail(5850, 8550, 2680);
      for (const x of [6350, 7450]) { tube(x, 3850, 760, 850, [214, 120, 44]); poly('#b5561f', [x, 3850], [x + 760, 3850], [x + 470, 2750], [x + 290, 2750]); } line('#2f6f9e', 230, [6730, 4650], [6730, 5050], [7830, 5050], [7830, 4650]); line('#2f6f9e', 210, [7830, 5050], [9100, 5050], [9100, 900]);
      tube(8800, 0, 1300, 1000, [84, 92, 98]);
      tube(10300, 0, 5000, 2100, [150, 160, 164]); g.fillStyle = '#5f8f9c'; g.beginPath(); g.ellipse(12800, -2100, 2500, 230, 0, 0, TAU); g.fill(); line('#3b3f44', 150, [10300, 2500], [15300, 2500]); rail(10400, 15200, 2560); tube(12500, 2500, 600, 700, [66, 104, 140]); for (let x = 11000; x < 15200; x += 900) rect(x, 0, 60, 2080, 'rgba(0,0,0,.18)');
      label('SAND', 4200, 2950, 620, '#f4f1e8', 2600);
    }, 260);
    if (up.rail && C.oy + (yC - P(9500)) * C.Z < top) {
      const x0 = E.x0 - P(60000), x1 = E.x1 + P(60000), k = P(1);
      // ballast, sleepers and two rails, all the way across
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0, yC + 700 * k, x1 - x0, 260 * k); g.fillStyle = '#8d877c'; g.fillRect(x0, yC - 120 * k, x1 - x0, 880 * k); g.fillStyle = '#a49d90'; g.fillRect(x0, yC - 120 * k, x1 - x0, 190 * k);
      g.fillStyle = '#4d4338'; for (let x = x0; x < x1; x += 1500 * k) g.fillRect(x, yC, 620 * k, 560 * k); g.fillStyle = '#b9bec2'; g.fillRect(x0, yC - 40 * k, x1 - x0, 90 * k); g.fillRect(x0, yC + 420 * k, x1 - x0, 100 * k);
      const base = yC + P(60), sx = E.x0 + P(19000);
      // the silo stands over the track: legs behind the wagon, two steel bins, the belt that fills them
      at(sx, base, 0, () => { belt(9200, 700, 2600, 9600, 2); for (const x of [-2600, 2300]) line('#3b3f44', 260, [x, 0], [x, 4900]); });
      const wagon = (x, full) => at(x, base, 11200, () => {
        for (const w of [1300, 2700, 8500, 9900]) { disc(w, 470, 470, '#1b1c1e'); disc(w, 470, 210, '#6d7277'); } rect(300, 850, 10600, 260, '#2a2d30');
        poly('#8c4a33', [300, 3400], [10900, 3400], [10500, 1700], [8400, 1100], [2800, 1100], [700, 1700]); poly('rgba(255,255,255,.12)', [300, 3400], [10900, 3400], [10850, 3150], [350, 3150]); for (let i = 0; i < 7; i++) rect(1500 + i * 1330, 1250, 130, 2100, 'rgba(0,0,0,.28)');
        if (full) { poly('#8f897d', [700, 3400], [2300, 4050], [4200, 3700], [6100, 4150], [8300, 3750], [10500, 3400]); poly('#a9a295', [700, 3400], [2300, 4050], [2700, 3950], [1900, 3400]); }
      }, 260);
      wagon(sx - P(5600), false); wagon(sx + P(6300), true); wagon(sx + P(18200), true);
      at(sx, base, 0, () => {
        rect(-2900, 4700, 5700, 330, '#3b3f44'); for (const x of [-2650, 50]) { tube(x, 5900, 2550, 3300, [188, 192, 194]); poly('#83888c', [x, 5900], [x + 2550, 5900], [x + 1600, 4950], [x + 950, 4950]); for (const y of [6700, 7600, 8500]) rect(x, y, 2550, 70, 'rgba(0,0,0,.18)'); } rail(-2700, 2650, 9200);
        rect(-650, 4100, 1300, 700, '#d9a21c');
      });
      // the shunter at the left end, nose to the left
      at(sx - P(15900), base, 9800, () => {
        for (const w of [1500, 3100, 6500, 8100]) { disc(w, 520, 520, '#1b1c1e'); disc(w, 520, 230, '#6d7277'); } rect(200, 850, 9400, 420, '#26282b'); rect(500, 1270, 5000, 1700, '#d9a21c'); rect(500, 1270, 5000, 420, '#1f2124'); for (let i = 0; i < 8; i++) rect(900 + i * 520, 1850, 260, 900, 'rgba(0,0,0,.3)');
        rect(5500, 1270, 2700, 2900, '#d9a21c'); rect(5800, 2650, 950, 1050, '#a9c3cf'); rect(7000, 2650, 950, 1050, '#a9c3cf'); rect(5350, 4170, 3000, 200, '#26282b'); rect(8200, 1270, 1100, 1300, '#d9a21c'); rect(1500, 2970, 300, 500, '#26282b'); disc(560, 2400, 150, '#fff2c0');
        for (let i = 0; i < 5; i++) poly(i % 2 ? '#1f2124' : '#ffd000', [200 + i * 60, 850], [260 + i * 60, 850], [260 + i * 60, 1270], [200 + i * 60, 1270]);
      }, 260);
    }
  }
  // k: device pixels per unit (RS on the screen; a cache plane may use less)
  function drawScene(g, sim, weather, C, sx, sy, k = RS) { drain(sceneParts(g, sim, weather, C, sx, sy, k)); }
  // (a generator: New paints one part a frame)
  function* sceneParts(g, sim, weather, C, sx, sy, k) {
    if (sim.isPlant) { g.setTransform(k * C.Z, 0, 0, k * C.Z, C.ox * k + sx, C.oy * k + sy); sim.near(g, C); return; }
    const cam = C, mm = sim.mmpx, G = Machine.G, Z = cam.Z;   // pat(): the cached patterns (a pattern can be used on any canvas)
    const wet = weather && weather.wet > 0.5, winter = weather && (weather.kind === 'snow' || weather.kind === 'frost');
    const gy = cam.oy + Z * 1130; void gy; void pat; void wet; void winter;
    // world space at the camera
    g.setTransform(k * Z, 0, 0, k * Z, cam.ox * k + sx, cam.oy * k + sy);
    const T = sim.tier, paint = T.paint[0];
    if (YARD.still) { yield* YARD.still(g, sim, C, weather, lightAt(view.hour, weather)); yield; }   // (the bench with the other machines is behind it all)
    if (Look.on) Look.under(g, sim, weather, C, lightAt(view.hour, weather));
    yield;
    // hopper side walls above the frame
    // supports of the operator platform on the left
    if (Look.on) LookM.legs(g, [-700, -380, -90], G.PLAT_L + 24, 690); else for (const x of [-700, -380, -90]) { g.fillStyle = '#3a3c3f'; g.fillRect(x, G.PLAT_L + 18, 16, 690 - G.PLAT_L - 18); }
    // motor plinth and foundation continue to the left
    if (Look.on) { Look.concrete(g, -700, 290, 690, 1130, () => g.rect(-700, 690, 702, 440)); LookM.motor(g); } else {
    g.fillStyle = '#6c6860'; g.fillRect(-700, 690, 690, 440); g.fillStyle = pat('noise'); g.fillRect(-700, 690, 690, 440);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(-700, 690, 690, 6);
    }
    yield;
    if (!sim.up.mobile) ladder(g, -560, G.PLAT_L, 1130, mm, 1000);   // up to the platform: 3 rungs at the PE-400, 13 at the PE-1500
    // the crusher's own frame continues right of the view
    if (Look.on) { if (sim.up.lights) { const l = lampPos(sim, 1); LookM.lamp(g, l.x, l.y, 1130); }   // (this mast stands behind the frame)
      const F = G.FEED; for (const x of F.x1 > 2000 ? [F.x1 - 110, (F.x1 + 1100) / 2] : [F.x1 - 110]) if (x > 1130) LookM.legs(g, [x], F.y0 + (F.y1 - F.y0) * (x - F.x0) / (F.x1 - F.x0) + 20, 1130); }   // legs under the free end of the feeder
    g.drawImage(layers.ext, 690, 252, 420, G.BOT + 50 - 242);
    const rh = 1000 / mm;
    drawRefs(g, sim);
    if (sim.up.lights) for (let i = 0; i < LAMPS.length; i++) {
      const l = lampPos(sim, i), base = i === 0 ? G.PLAT_L : 1130;
      if (Look.on) { if (i === 0) LookM.lamp(g, l.x, l.y, base); continue; }
      g.fillStyle = '#4b4f54'; g.fillRect(l.x - 9, l.y, 18, base - l.y);
      g.fillStyle = '#2f3236'; g.fillRect(l.x - 40, l.y - 26, 80, 30);
      g.fillStyle = '#e9e3d2'; g.fillRect(l.x - 34, l.y - 20, 30, 18); g.fillRect(l.x + 4, l.y - 20, 30, 18);
      g.fillStyle = '#4b4f54'; g.fillRect(l.x - 60, base - 14, 120, 14);
    }
    yield;
    // earth ramp behind the feeder: the tipper backs up it to the hopper
    { const F = G.FEED, rY = sim.trGeom().rampY, xA = F.x1 + 30, xB = F.x1 + 12000 / mm, xC = xB + 9000 / mm;
      if (Look.on) Look.ramp(g, sim, weather); else {
      const rg = g.createLinearGradient(0, rY, 0, 1130); rg.addColorStop(0, '#8a7d68'); rg.addColorStop(1, '#5f5546');
      g.fillStyle = rg; g.beginPath(); g.moveTo(xA, 1130); g.lineTo(xA, rY); g.lineTo(xB, rY); g.lineTo(xC, 1130); g.closePath(); g.fill();
      g.fillStyle = pat('noise'); g.fill();
      g.fillStyle = '#5c5850'; g.fillRect(xA - 10, rY - 8, 40, 1130 - rY + 8);   // retaining wall at the hopper
      }
      g.fillStyle = '#e9b11c'; g.fillRect(xA + 40, rY - 30, 160, 30); g.fillStyle = '#1b1b1b'; for (let i = 0; i < 4; i++) g.fillRect(xA + 52 + i * 40, rY - 30, 18, 30);   // wheel stop
    }
    yield;
    // stacker conveyor: from the head of the crusher belt up to the left, over the stockpile
    const conveyor = () => { if (Look.on) LookM.stacker(g, stackerGeom(sim), mm); else { const st = stackerGeom(sim), ux = Math.cos(st.a), uy = Math.sin(st.a);
      const P0 = st.p0, P1 = st.head, along = (k) => ({ x: P0.x + (P1.x - P0.x) * k, y: P0.y + (P1.y - P0.y) * k });
      for (let k = 0.12; k < 0.95; k += 0.16) { const q = along(k); g.fillStyle = '#34373a'; g.fillRect(q.x - 8, q.y + 30, 16, 1130 - q.y - 30); g.fillRect(q.x - 60, 1120, 120, 12); }
      g.lineCap = 'round';
      g.strokeStyle = '#3d3f42'; g.lineWidth = 34; g.beginPath(); g.moveTo(P0.x, P0.y + 26); g.lineTo(P1.x, P1.y + 26); g.stroke();
      g.strokeStyle = '#1c1c1c'; g.lineWidth = 14; g.beginPath(); g.moveTo(P0.x, P0.y); g.lineTo(P1.x, P1.y); g.stroke();
      g.fillStyle = '#2a2b2d'; for (let k = 0.02; k < 1; k += 1200 / mm / st.L) { const q = along(k); g.beginPath(); g.arc(q.x, q.y + 12, 10, 0, TAU); g.fill(); }
      g.fillStyle = '#4a4d50'; g.beginPath(); g.arc(P1.x, P1.y + 6, 26, 0, TAU); g.fill(); g.beginPath(); g.arc(P0.x, P0.y + 6, 22, 0, TAU); g.fill();
      void ux; void uy; } }; conveyor();
    // the transformer station and its pylon stand behind the conveyor, but are painted with the plant, after it: the piece of conveyor before it once more
    const overPower = () => { if (!sim.up.power) return; const x = powerX(sim), q = (Look.on ? Look.size(sim, 1130) : 1) / mm; g.save(); g.beginPath(); g.rect(x - 1000 * q, 1130 - 9000 * q, 10500 * q, 9000 * q); g.clip(); conveyor(); g.restore(); };
    // things that give the scale: a 20 l jerrycan, a shovel against the plinth, a cone, hard hat on a hook
    const P = (v) => v / mm;
    const ground = 1130;
    const can = (x) => { const w = P(345), h = P(470); g.fillStyle = '#b8261c'; g.fillRect(x, ground - h, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w * 0.1, ground - h * 0.92, w * 0.8, P(18)); g.fillStyle = '#8a1c14'; g.fillRect(x + w * 0.55, ground - h - P(60), P(110), P(60)); g.fillRect(x + w * 0.1, ground - h - P(40), P(130), P(40)); };
    const shovel = (x) => { g.save(); g.translate(x, ground); g.rotate(-0.1); g.fillStyle = '#7a4f24'; g.fillRect(-P(18), -P(1250), P(36), P(1000)); g.fillStyle = '#1d1d1d'; g.fillRect(-P(70), -P(1300), P(140), P(60)); g.fillStyle = '#4b5258'; g.beginPath(); g.moveTo(-P(130), -P(250)); g.lineTo(P(130), -P(250)); g.lineTo(P(110), 0); g.lineTo(0, P(40)); g.lineTo(-P(110), 0); g.closePath(); g.fill(); g.restore(); };
    const cone = (x) => { const h = P(750), w = P(380); g.fillStyle = '#ef6b16'; g.beginPath(); g.moveTo(x - w * 0.18, ground - h); g.lineTo(x + w * 0.18, ground - h); g.lineTo(x + w * 0.42, ground - P(40)); g.lineTo(x - w * 0.42, ground - P(40)); g.closePath(); g.fill(); g.fillStyle = '#f2f2ee'; g.fillRect(x - w * 0.3, ground - h * 0.55, w * 0.6, P(90)); g.fillStyle = '#2b2b2b'; g.fillRect(x - w / 2, ground - P(40), w, P(40)); };
    if (!Look.on) {
    g.fillStyle = '#8a8680'; g.fillRect(-900, 1130, 2600, 34); g.fillStyle = pat('noise'); g.fillRect(-900, 1130, 2600, 34);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-900, 1162, 2600, 4);
    }
    yield;
    if (Look.on) {
      const lay = Look.kitLayer(g, sim, C), at = (f) => { const keep = ctx; ctx = lay || g; try { f(); } finally { ctx = keep; } };
      const fl = () => { if (lay && lay !== g) flush(lay.canvas); };
      at(() => drawBigPlant(sim, C)); fl(); yield; if (lay) { at(() => Look.props(lay, sim, C)); fl(); yield; } at(() => drawYardKit(sim, weather, C)); fl(); yield; at(() => drawRail(sim, C)); if (lay) { fl(); yield; Look.kitDone(g, k); } overPower();
    } else { const keep = ctx; ctx = g; try { drawBigPlant(sim, C); drawYardKit(sim, weather, C); drawRail(sim, C); } finally { ctx = keep; } overPower(); }
    void can; void shovel; void cone;   // the operator himself is the size reference now
    void rh;
  }
  // ---------- vibrating feeder: pan with side plate, grizzly bars at the mouth end, springs and exciter ----------
  // the metal detector: a frame around the feeder deck (the far leg behind the stones, the near one in front), with a lamp
  function drawDetector(sim, time, front) {
    if (!sim.up.detector) return;
    const F = Machine.G.FEED, k = Sim.COIL, x = F.x0 + (F.x1 - F.x0) * k, y = F.y0 + (F.y1 - F.y0) * k, h = 178, top = y - h, nw = Look.on, hit = !!sim.metal, on = hit && Math.sin(time * 14) > 0;
    const post = (px, w, y0, y1, dark) => {
      if (nw) { const g = ctx.createLinearGradient(px, 0, px + w, 0); g.addColorStop(0, dark ? '#8f5a12' : '#ffb52e'); g.addColorStop(0.5, dark ? '#7a4a0c' : '#f09a12'); g.addColorStop(1, dark ? '#4d2f08' : '#a8640a'); ctx.fillStyle = g; } else ctx.fillStyle = dark ? '#8a5a14' : '#e08a1e';
      ctx.fillRect(px, y0, w, y1 - y0); if (nw) { ctx.fillStyle = 'rgba(8,10,20,.55)'; ctx.fillRect(px + w - 2, y0, 2, y1 - y0); ctx.fillStyle = 'rgba(255,250,230,.45)'; ctx.fillRect(px, y0, 2, y1 - y0); }
    };
    if (!front) { post(x + 34, 13, top + 12, y + 6, true); return; }
    post(x - 26, 16, top + 18, y + 36, false);
    // the coil housing across the top, with its name and the lamp
    ctx.fillStyle = nw ? '#101218' : '#26282b'; ctx.fillRect(x - 74, top - 14, 150, 36);
    if (nw) { const g = ctx.createLinearGradient(0, top - 11, 0, top + 19); g.addColorStop(0, '#ffc046'); g.addColorStop(1, '#c97a0c'); ctx.fillStyle = g; } else ctx.fillStyle = '#e08a1e';
    ctx.fillRect(x - 71, top - 11, 144, 30);
    ctx.fillStyle = '#17181c'; ctx.font = '700 20px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(I18N.t('METAL DETECTOR'), x + 1, top + 11, 132);
    ctx.fillStyle = '#1b1d21'; ctx.fillRect(x - 12, top - 22, 26, 9);
    if (on) { ctx.fillStyle = 'rgba(255,70,40,.32)'; ctx.beginPath(); ctx.arc(x + 1, top - 32, 38, 0, TAU); ctx.fill(); }
    ctx.fillStyle = hit ? on ? '#ff5a36' : '#7c1c10' : '#57c66a'; ctx.beginPath(); ctx.arc(x + 1, top - 24, 11, Math.PI, 0); ctx.lineTo(x + 12, top - 20); ctx.lineTo(x - 10, top - 20); ctx.fill();
  }
  function drawFeeder(sim, time, front) {
    if (!front) drawDetector(sim, time, false);
    feederPan(sim, time, front);
    if (front) drawDetector(sim, time, true);
  }
  // (painted once; its shaking moves the whole pan)
  function feederPan(sim, time, front) {
    const F = Machine.G.FEED, mm = sim.mmpx, amp = (sim.m.feedV || 0) > 0 ? 1.6 : 0, t = time * TAU * 16, up = 300 / mm + 14; if (F.x0 - 60 > seen.x1) return;
    bake((front ? 'feedF' : 'feedB') + (atStation || PREP ? 'm' : ''), [mm, F.x0, F.y0, F.x1, F.y1].join(), F.x0 - 60, Math.min(F.y0, F.y1) - up, F.x1 + 70, Math.max(Math.max(F.y0, F.y1) + 60, front ? 268 : 0), () => feederArt({ mmpx: mm, m: { feedV: 0 } }, 0, front), Math.cos(t) * amp * 0.6, Math.sin(t) * amp);
  }
  function feederArt(sim, time, front) {
    if (Look.on) { LookM.feeder(ctx, sim, time, front); return; }
    const G = Machine.G, F = G.FEED, mm = sim.mmpx, v = sim.m.feedV || 0, P = (x) => x / mm;
    const amp = v > 0 ? 1.6 : 0, j = Math.sin(time * TAU * 16) * amp, jx = Math.cos(time * TAU * 16) * amp * 0.6;   // ~16 Hz throw
    const at = (k) => ({ x: F.x0 + (F.x1 - F.x0) * k + jx, y: F.y0 + (F.y1 - F.y0) * k + j });
    const A = at(0), B = at(1);
    if (!front) {
      // far side plate and the deck (liner plate)
      ctx.fillStyle = '#4a4f54'; ctx.beginPath(); ctx.moveTo(A.x, A.y - P(260)); ctx.lineTo(B.x, B.y - P(260)); ctx.lineTo(B.x, B.y + 26); ctx.lineTo(A.x, A.y + 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0.08; k < 1; k += 0.12) { const q = at(k); ctx.fillRect(q.x, q.y - P(260), 3, P(260)); }
      ctx.fillStyle = '#6b6e70'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(B.x, B.y + 10); ctx.lineTo(A.x, A.y + 10); ctx.closePath(); ctx.fill();
      // grizzly: bars with gaps at the discharge end
      ctx.fillStyle = '#26282a'; for (let k = 0.015; k < 0.26; k += 0.035) { const q = at(k); ctx.fillRect(q.x, q.y, 10, 26); }
      return;
    }
    // near side: low side skirt so the stones stay in view, springs on the supports, the exciter motor
    ctx.fillStyle = '#d29a1d'; ctx.beginPath(); ctx.moveTo(A.x, A.y + 6); ctx.lineTo(B.x, B.y + 6); ctx.lineTo(B.x, B.y + 34); ctx.lineTo(A.x, A.y + 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(A.x, A.y + 30, B.x - A.x, 4);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(B.x - 10, B.y - P(300), 40, P(300) + 34);
    // coil springs between the pan and its brackets on the crusher frame
    for (const k of [0.12, 0.42]) {
      const q = at(k), y0 = q.y + 34, y1 = 262 - 2;
      if (y1 > y0 + 6) { ctx.strokeStyle = '#2b2c2e'; ctx.lineWidth = 5; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const yy = y0 + (y1 - y0) * i / 6; ctx.lineTo(q.x + (i % 2 ? 10 : -10), yy); } ctx.stroke(); }
    }
    // exciter: two unbalanced-motor drums on the side of the pan
    const m = at(0.7); ctx.fillStyle = '#4b6e8f'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 18, P(150), P(110), 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#2b4157'; ctx.beginPath(); ctx.arc(m.x, m.y + 18, P(55), 0, TAU); ctx.fill();
  }
  // ---------- stacker conveyor and the stockpile it builds through the day ----------
  function stackerGeom(sim) { return sim.stacker(); }
  // screening plant at the head of the stacker: a 3-deck vibrating screen sorts the stream into
  // three piles (0/32, 32/63, 63/120); with a cone crusher the coarse goes round through the cone
  // What comes off the belt falls INTO the screen: behind its side wall it is not seen, and under it it comes out again and lands on the heap (Ørjan, 29.12.2026: the
  // stones fell in front of the box and the heap lay behind it).
  // Clips the stones that are drawn after it; the caller restores. Its measures are those of the box in drawScreenPlant
  function clipScreen(sim) {
    if (!sim.up || !sim.up.sikt) return; const h = sim.stacker().head, mm = sim.mmpx, big = !!sim.up.screen2, W = (big ? 5400 : 3000) / mm, a = big ? 0.13 : 0.21, x1 = h.x + 300 / mm, y1 = h.y + 500 / mm, x0 = x1 - W * Math.cos(a), y0 = y1 + W * Math.sin(a), H = (big ? 1750 : 1100) / mm, F = 1e5;
    if (x1 < seen.x0 || x0 > seen.x1) return; ctx.beginPath(); ctx.rect(-F, -F, 2 * F, 2 * F); ctx.moveTo(x1, y1); ctx.lineTo(x0, y0); ctx.lineTo(x0, y0 + H); ctx.lineTo(x1, y1 + H); ctx.closePath(); ctx.clip('evenodd');
  }
  function drawScreenPlant(sim, L, P) {
    const st = sim.stacker(), mm = sim.mmpx, Pm = (v) => v / mm, ground = 1130, h = st.head;
    const t = performance.now() / 1000, vib = Math.sin(t * 60) * Pm(4);
    const big = !!sim.up.screen2, W = Pm(big ? 5400 : 3000), H = Pm(big ? 1750 : 1100), a = big ? 0.13 : 0.21;
    const x1 = h.x + Pm(300), y1 = h.y + Pm(500) + vib;      // feed end (right, under the head)
    const ca = Math.cos(a), sa = Math.sin(a);
    const pt = (u, v) => ({ x: x1 - u * ca + v * sa * 0, y: y1 + u * sa + v });
    const sh = (x0, y0, x1, y1, a, b, c) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(0.4, b); g.addColorStop(1, c); return g; };   // New: light across a part
    // legs
    ctx.strokeStyle = '#3c3e41'; ctx.lineWidth = Math.max(3, Pm(120));
    for (const u of [0.1, 0.9]) { const p = pt(W * u, H); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, ground); ctx.stroke(); }
    // box
    const A = pt(0, 0), B = pt(W, 0), C = pt(W, H), D = pt(0, H);
    ctx.fillStyle = Look.on ? sh(0, A.y, 0, D.y + (B.y - A.y), '#ffe08a', '#f0b01e', '#8a5c06') : '#c9a227'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.lineTo(D.x, D.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.stroke();
    if (Look.on) { ctx.strokeStyle = 'rgba(255,250,226,.9)'; ctx.lineWidth = Pm(45); ctx.beginPath(); ctx.moveTo(A.x, A.y + Pm(25)); ctx.lineTo(B.x, B.y + Pm(25)); ctx.stroke(); }
    // three decks
    ctx.strokeStyle = '#2a2b2d'; ctx.lineWidth = Math.max(2, Pm(40));
    for (const f of [0.28, 0.55, 0.82]) { const p = pt(0, H * f), q = pt(W, H * f); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
    // exciter motor
    ctx.fillStyle = '#3b4f63'; const m = pt(W * 0.5, -Pm(250)); ctx.fillRect(m.x - Pm(300), m.y, Pm(600), Pm(260));
    if (big) {   // the long side beams, the drive on both sides and the springs of a big screen
      ctx.fillRect(m.x - Pm(1500), m.y, Pm(600), Pm(260)); ctx.fillStyle = 'rgba(0,0,0,.28)'; for (const f of [0.02, 0.2, 0.4, 0.6, 0.8, 0.96]) { const q = pt(W * f, 0); ctx.fillRect(q.x - Pm(70), q.y, Pm(140), H); }
      ctx.strokeStyle = '#d9dcd8'; ctx.lineWidth = Math.max(2, Pm(150)); for (const u of [0.1, 0.9]) { const q = pt(W * u, H); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y + Pm(380)); ctx.stroke(); }
    }
    // three piles under the discharge points (sizes from today's grading)
    const fr = sim.pileShare(), G9 = 9810 / mm; let into = 0; for (const p of sim.parts) if (p.x < x1 && p.x > x1 - Pm(3000) && p.y > h.y && p.y < ground && ++into > 9) break; for (const b of sim.rocks) if (b.x < x1 && b.x > x1 - Pm(3000)) into += 3;
    const f0 = sim._scrF || 0, f1 = f0 + (Math.min(1, into / 3) - f0) * 0.03, flow = sim._scrF = into || f1 > 0.03 ? f1 : 0;   // (it follows a little after)
    const tons = sim.pileTons(), names = sim.up.kjegle || sim.up.hsi ? ['0/4–16/32', '32/63', '63/120'] : ['0/32', '32/63', '63/120'];
    const spots = [pt(W * 0.2, H), pt(W * 0.55, H), pt(W + Pm(300), H)];
    const side = (k) => { const V = sim.pileDrawn() * fr[k] / 1.6, hh = Math.min(Pm(3500), Math.cbrt(Math.max(0, V) * 3 * 0.53 / Math.PI) * 1000 / mm), r = hh / 0.73; return { r, hh }; };
    for (let k = 0; k < 2; k++) {
      const c = spots[k].x - Pm(1500) - k * Pm(2600), sz = side(k);
      // chute down to the pile
      ctx.strokeStyle = '#55585c'; ctx.lineWidth = Math.max(2, Pm(180)); ctx.beginPath(); ctx.moveTo(spots[k].x, spots[k].y); ctx.lineTo(c, ground - Math.max(sz.hh, Pm(600)) - Pm(200)); ctx.stroke();
      if (sz.r > 2) drawPile(sim, 'side' + k, c, sz.r, sz.hh, sz.r * 0.03, k ? [32, 45, 63] : (sim.up.kjegle || sim.up.hsi ? [2, 6, 16] : [2, 12, 32]), L, sim.weather && sim.weather.wet > 0.5);
      // what runs out of the chute, as long as something falls into the box
      if (flow > 0 && !sim.past) { const top = ground - Math.max(sz.hh, Pm(600)) - Pm(200), dr = ground - sz.hh - top, n = k ? 26 : 44, T = Math.sqrt(2 * Math.max(1, dr) / G9); ctx.fillStyle = rgb(mixc(pileColor(sim), [255, 255, 255], 0.3)); for (let i = 0; i < n; i++) { if ((i * 7 % n) / n >= flow) continue; const q = (t / T + i / n) % 1, u = Math.max(1.5 / (view.camZ * RS), Pm(k ? 26 : 13) * (0.7 + (i * 5 % 7) / 9)); ctx.fillRect(c + Pm(((i * 37) % 11 - 5) * 24) - q * Pm(70) - u, top + dr * q * q - u, u * 2, u * 2); } }
      if (!sim.past) signs.push([c, ground, names[k], 2 - k, fr[k] * tons]);
    }
    if (!sim.past) signs.push([P.cx, ground, names[2], 0, fr[2] * tons]);   // (past the screens: one pile, with its own name)
    if (Yard.on(sim)) return;   // the cone, the impact crusher and the VSI stand in the tower behind
    if (sim.up.kjegle && !sim.up.cone) {
      // cone crusher beside the screen; the coarse stream goes through it and back to the screen
      const cx = spots[0].x - Pm(5200), gy = ground;
      ctx.fillStyle = Look.on ? sh(cx - Pm(900), 0, cx + Pm(900), 0, '#c3cad0', '#7d868d', '#2c3138') : '#6a7378'; ctx.beginPath(); ctx.moveTo(cx - Pm(900), gy); ctx.lineTo(cx - Pm(700), gy - Pm(1900)); ctx.lineTo(cx + Pm(700), gy - Pm(1900)); ctx.lineTo(cx + Pm(900), gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Look.on ? sh(cx - Pm(500), 0, cx + Pm(500), 0, '#a9b1b8', '#5d666d', '#1f2329') : '#4c5458'; ctx.beginPath(); ctx.moveTo(cx - Pm(500), gy - Pm(1900)); ctx.lineTo(cx, gy - Pm(2500)); ctx.lineTo(cx + Pm(500), gy - Pm(1900)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2b2c2e'; ctx.lineWidth = Math.max(2, Pm(200)); ctx.beginPath(); ctx.moveTo(cx + Pm(400), gy - Pm(2400)); ctx.lineTo(spots[1].x, spots[1].y); ctx.stroke();
      sign(cx, gy - Pm(2700), 'CONE', 1);
    }
    if (sim.up.hsi && !sim.up.kjegle) {
      // horizontal shaft impactor: a boxy housing with the rotor and blow bars behind an inspection door
      const cx = spots[0].x - Pm(5200), gy = ground, w = Pm(2600), hh = Pm(2300);
      ctx.fillStyle = '#3a3e42'; ctx.fillRect(cx - w / 2 - Pm(200), gy - Pm(700), w + Pm(400), Pm(700));
      const hg = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); hg.addColorStop(0, Look.on ? '#ffdf86' : '#d9a62a'); hg.addColorStop(0.5, Look.on ? '#f0b01e' : '#e9b83c'); hg.addColorStop(1, Look.on ? '#7c5204' : '#a87a12');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(cx - w / 2, gy - Pm(700)); ctx.lineTo(cx - w / 2, gy - hh); ctx.lineTo(cx + w * 0.2, gy - hh - Pm(500)); ctx.lineTo(cx + w / 2, gy - hh); ctx.lineTo(cx + w / 2, gy - Pm(700)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2b2d'; ctx.beginPath(); ctx.arc(cx, gy - Pm(1450), Pm(600), 0, TAU); ctx.fill();
      const t = performance.now() / 1000; ctx.strokeStyle = '#8d9196'; ctx.lineWidth = Math.max(1.5, Pm(90));
      for (let k = 0; k < 4; k++) { const a = t * 9 + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * Pm(200), gy - Pm(1450) + Math.sin(a) * Pm(200)); ctx.lineTo(cx + Math.cos(a) * Pm(560), gy - Pm(1450) + Math.sin(a) * Pm(560)); ctx.stroke(); }
      ctx.strokeStyle = '#2b2c2e'; ctx.lineWidth = Math.max(2, Pm(200)); ctx.beginPath(); ctx.moveTo(cx + w * 0.2, gy - hh - Pm(400)); ctx.lineTo(spots[1].x, spots[1].y); ctx.stroke();
      sign(cx, gy - hh - Pm(700), 'IMPACTOR');
    }
    if (sim.up.vsi) {
      // vertical shaft impactor: a drum on a stand with the motor beside it, making sand from the fines
      const cx = sim.up.cone ? h.x - Pm(sim.up.cone > 1 ? 15600 : 14600) : spots[0].x - Pm(8600), gy = ground;
      ctx.fillStyle = '#3a3e42'; ctx.fillRect(cx - Pm(900), gy - Pm(1600), Pm(120), Pm(1600)); ctx.fillRect(cx + Pm(780), gy - Pm(1600), Pm(120), Pm(1600));
      const dg = ctx.createLinearGradient(cx - Pm(800), 0, cx + Pm(800), 0); dg.addColorStop(0, Look.on ? '#8d99a4' : '#5b6670'); dg.addColorStop(0.4, Look.on ? '#c4ced7' : '#8a96a0'); dg.addColorStop(1, Look.on ? '#2b323a' : '#3e474f');
      ctx.fillStyle = dg; ctx.fillRect(cx - Pm(800), gy - Pm(3300), Pm(1600), Pm(1700));
      ctx.beginPath(); ctx.moveTo(cx - Pm(800), gy - Pm(3300)); ctx.lineTo(cx - Pm(250), gy - Pm(3800)); ctx.lineTo(cx + Pm(250), gy - Pm(3800)); ctx.lineTo(cx + Pm(800), gy - Pm(3300)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2b2d'; ctx.fillRect(cx - Pm(120), gy - Pm(4400), Pm(240), Pm(650));
      ctx.fillStyle = '#4b6e8f'; ctx.fillRect(cx + Pm(900), gy - Pm(2600), Pm(900), Pm(700));
      sign(cx, gy - Pm(4600), 'VSI SAND');
    }
    // the stream off the head now falls into the screen, not onto the pile
    void L;
  }
  // a board on a post, drawn in world units but always the same size on the screen: a player could not read the old ones (28.12). (31.12) the letters themselves are 12 CSS px high (17 px type). up: a taller post, so that two signs close together do not cover each other; below 0: the board hangs under the point
  // tons: how much lies there, for a pile that can grow no higher
  const signs = [];   // the signs at the piles: drawn after the stones that fall on them
  function sign(x, gy, txt, up, tons) { txt = I18N.t(txt); if (tons >= 0.5) txt += ' · ' + I18N.t(Math.round(tons).toLocaleString('en-US') + ' t');
    const s = signK / Math.max(0.01, view.camZ || 0.2), hgt = 22 * s, post = up < 0 ? -34 * s : (18 + (up || 0) * 25) * s; ctx.font = `700 ${17 * s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const w = ctx.measureText(txt).width + 12 * s;
    ctx.fillStyle = '#3a3c3f'; ctx.fillRect(x - 1.2 * s, Math.min(gy, gy - post), 2.4 * s, Math.abs(post)); ctx.fillRect(x - w / 2 - s, gy - post - hgt - s, w + 2 * s, hgt + 2 * s);
    ctx.fillStyle = '#f1ece2'; ctx.fillRect(x - w / 2, gy - post - hgt, w, hgt);
    ctx.fillStyle = '#1b1c1e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, gy - post - hgt * 0.47);
  }
  // ---------- stockpiles ----------
  // A heap of crushed rock: a seamless tile of packed stones at true size (prefiltered for distance),
  // clipped to a profile at the angle of repose with a flared toe and a soft crest; lit from the sun's
  // side, damp and dark at the base, with avalanche streaks, the big stones rolled down to the toe,
  // a contact shadow and a few strays on the ground.
  // A tile costs ~150 ms and ~1 MB, so colours are rounded coarsely (the mix of rocks drifts all shift)
  // and only the last 12 tiles are kept (~13 MB): the cache cannot grow over a long session. The mix drifts
  // most in the first minute of a shift and passes the same colours day after day, so 12 (3–4 colours of
  // the 3–4 pile sizes) are mostly found again where 6 were rebuilt (~8 → ~4 tiles a shift, each a hitch)
  const aggTiles = new Map(), aggLum = new Map(); let aggStale = '';
  const aggKey = (sz, col, soil) => sz.join(',') + '|' + col.map(v => Math.round(v / 20) * 20).join(',') + (soil ? 's' : '');
  function aggTile(sz, col, soil) {
    const ck = aggKey(sz, col, soil);
    const hit = aggTiles.get(ck); if (hit) { aggTiles.delete(ck); aggTiles.set(ck, hit); return hit; }
    // the rock being crushed changes colour a few times a shift. The new tile is made a little in each picture; the heap keeps the old one until then
    const pre = sz.join(',') + '|'; for (const [k, t] of aggTiles) if (k.startsWith(pre) && k.endsWith('s') === !!soil) { if (!jobs.has('agg|' + ck)) addJob('agg|' + ck, aggGen(sz, col, soil), () => {}); aggStale = ck; return t; }
    if (!jobs.has('agg|' + ck)) addJob('agg|' + ck, aggGen(sz, col, soil), () => {}); aggStale = ck; return null;   // (the very first: plain, for a moment)
  }
  function* aggGen(sz, col, soil) {
    col = col.map(v => Math.round(v / 20) * 20);
    const ck = sz.join(',') + '|' + col.join(',') + (soil ? 's' : '');
    const n = 512, T = Math.max(sz[1] * 12, soil ? 500 : 700), c = off(n, n), g = c.getContext('2d'), N = makeNoise(sz[1] * 31 + 7);
    const base = soil ? col : mixc(col, [0, 0, 0], 0.18);
    g.fillStyle = rgb(mixc(base, [0, 0, 0], 0.35)); g.fillRect(0, 0, n, n);
    // the noise under the stones does not depend on the colour: it is worked out once per stone size
    const nk = sz[1] + (soil ? 's' : ''); let lum = aggLum.get(nk);
    if (!lum) {
      lum = new Float32Array(n * n);   // 1 MB per stone size (a handful of sizes)
      for (let y = 0; y < n; y++) { if (y % 24 === 23) yield; for (let x = 0; x < n; x++) lum[y * n + x] = soil ? 0.75 + N.fbm(x / 40, y / 40, 4) * 0.4 + (N.h(x * 5, y * 3) - 0.5) * 0.18 : 0.7 + N.fbm(x / 23, y / 23, 3) * 0.45 + (N.h(x * 7, y * 3) - 0.5) * 0.35; }
      aggLum.set(nk, lum); if (aggLum.size > 6) aggLum.delete(aggLum.keys().next().value);
    }
    { const id = g.createImageData(n, n), d = id.data, bc = soil ? col : mixc(base, [0, 0, 0], 0.25); yield; for (let i = 0, o = 0; i < n * n; i++, o += 4) { if (i % 65536 === 65535) yield; const l = lum[i]; d[o] = bc[0] * l; d[o + 1] = bc[1] * l; d[o + 2] = bc[2] * l; d[o + 3] = 255; } g.putImageData(id, 0, 0); }
    // stones: packed until the tile is covered about twice over; drawn with wrap-around so it tiles
    const count = Math.min(5000, Math.round((soil ? 0.6 : 1.3) * Math.pow(n / (sz[1] / T * n), 2)));
    for (let i = 0; i < count; i++) {
      if (i % 60 === 59) yield;
      let d = sz[0] + (sz[1] - sz[0]) * Math.pow(N.r(), 0.9); if (N.r() < 0.06) d = sz[1] + (sz[2] - sz[1]) * Math.pow(N.r(), 2);
      if (soil && N.r() < 0.7) d *= 0.4;
      const r = Math.min(n * 0.3, d / T * n / 2); if (r < 0.7) continue;
      const x = N.r() * n, y = N.r() * n, tone = mixc(soil ? mixc(col, [150, 140, 128], 0.5) : col, N.r() < 0.5 ? [255, 255, 255] : [0, 0, 0], N.r() * 0.22);
      const nv = 5 + (N.r() * 4 | 0), a0 = N.r() * TAU, pts = []; for (let j = 0; j < nv; j++) { const a = a0 + j / nv * TAU, rr = r * (0.68 + N.r() * 0.5); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.85]); }
      for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) {
        const X = x + ox, Y = y + oy; if (X < -r * 2 || X > n + r * 2 || Y < -r * 2 || Y > n + r * 2) continue;
        // shadow under the stone, the stone, then a sky-lit top
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(X + px * 1.05 + r * 0.12, Y + py + r * 0.22) : g.moveTo(X + px * 1.05 + r * 0.12, Y + py + r * 0.22)); g.closePath(); g.fill();
        const la = -1.9 + (N.r() - 0.5) * 1.6, gr = g.createLinearGradient(X + Math.cos(la) * r, Y + Math.sin(la) * r, X - Math.cos(la) * r, Y - Math.sin(la) * r), li = 0.12 + N.r() * 0.25; gr.addColorStop(0, rgb(mixc(tone, [255, 255, 255], li))); gr.addColorStop(0.5, rgb(tone)); gr.addColorStop(1, rgb(mixc(tone, [0, 0, 0], 0.15 + N.r() * 0.25)));
        g.fillStyle = gr; g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(X + px, Y + py) : g.moveTo(X + px, Y + py)); g.closePath(); g.fill();
        if (r > 3) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = Math.max(0.6, r * 0.08); g.beginPath(); g.moveTo(X + pts[0][0] * 0.6, Y - r * 0.55); g.lineTo(X + pts[1][0] * 0.6, Y - r * 0.6); g.stroke(); }
      }
    }
    // prefiltered copies for distance (a pattern does not mipmap)
    const mips = [c]; let prev = c; for (const m of [128, 32]) { const q = off(m, m), qg = q.getContext('2d'); qg.imageSmoothingQuality = 'high'; qg.drawImage(prev, 0, 0, m, m); mips.push(q); prev = q; }
    const tile = { mips, T };
    while (aggTiles.size >= 12) { const [k0, v0] = aggTiles.entries().next().value; aggTiles.delete(k0); for (const m of v0.mips) m.width = 0; }
    aggTiles.set(ck, tile); return tile;
  }
  // the rock of the quarry, or null: the machines after the jaw carry only a stand-in for the save, without what has been delivered (29.12: the cone vanished here)
  const rockOf = (sim) => sim.save && sim.save.stats && typeof Career !== 'undefined' ? Career.deposit(sim.save) : null;
  function pileColor(sim) {
    let t = 0, c = [0, 0, 0]; const bm = sim.D.byMat || {};
    for (const k in bm) { const m = MATS[k]; if (!m || m.steel || m.soil) continue; const w = bm[k]; const col = mixc(m.base, m.fresh, 0.55); c = [c[0] + col[0] * w, c[1] + col[1] * w, c[2] + col[2] * w]; t += w; }
    // the rock of the bench weighs in as 300 t: the first stones of a day do not colour the whole pile, and it does not change colour as it grows (28.12)
    const D = sim._mix && sim._mix.d === sim.D ? sim._mix : (sim._mix = { d: sim.D, m: rockOf(sim) || {} }); let u = 0; for (const k in D.m) if (MATS[k] && !MATS[k].steel && !MATS[k].soil) u += D.m[k];
    if (u > 0) for (const k in D.m) { const m = MATS[k]; if (!m || m.steel || m.soil) continue; const w = D.m[k] / u * 300, q = mixc(m.base, m.fresh, 0.55); c = [c[0] + q[0] * w, c[1] + q[1] * w, c[2] + q[2] * w]; t += w; }
    return t > 0 ? c.map(v => v / t) : [160, 156, 148];
  }
  const strHash = (t) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 100003; return h; };
  const pileEdge = {};
  // sz: [smallest, typical, biggest] stone in mm
  // A pile is painted once into a sprite and placed every frame (the texture, ~50 gradients and the
  // noise were redone 60 times a second before). The sprite is repainted when the pile has grown by
  // more than ~1 % in volume, when the zoom crosses a step (2^¼, painted at the step above so it is
  // only ever shrunk a little) or when the light changes by a step; in between it is stretched to the
  // pile's current size. A pile that would need a huge sprite (seen very close) is drawn directly.
  let pileFrame = -1; const pileSpr = {}, PILE_PX = 1.6e6; let frameNo = 0;
  function sweepPiles() { for (const id in pileSpr) if (frameNo - pileSpr[id].used > 120) { { const S = pileSpr[id]; drop(S.c); drop(S.spare); if (S.job) drop(S.job.c); } delete pileSpr[id]; } }
  function drawPile(sim, id, cx, R, Hh, top, sz, L, wet, colIn) {
    if (R < 2 || Hh < 1 || cx + R * 1.4 < seen.x0 || cx - R * 1.4 > seen.x1) return;
    if (Look.on) Look.pileShadow(ctx, cx, R, Hh, L);
    const mm = sim.mmpx, Z = view.camZ || 0.3, ground = 1130;
    let col = colIn || pileColor(sim); if (wet) col = mixc(col, [38, 36, 34], 0.3);
    col = col.map(v => Math.round(v / 4) * 4);
    const nc = Look.on ? 8 : 40, Lq = { lx: L.lx < 0 ? -1 : 1, contrast: Math.round(L.contrast * nc) / nc };
    const zs = Math.pow(2, Math.ceil(Math.log2(Z) * 4) / 4); let s = zs * RS;
    const big = sz[2] / mm, toe = R * 0.1, jit = Math.min(sz[1] * 1.4 / mm, Hh * 0.025);
    const pad = 4 / zs + big;
    const bx0 = -R * 1.25 - toe - pad, bx1 = R * 1.25 + toe + pad, by0 = -Hh - jit * 3 - pad, by1 = Math.max(R * 0.13, big) + pad;
    { const p = (bx1 - bx0) * (by1 - by0) * s * s; if (p > PILE_PX) s *= Math.sqrt(PILE_PX / p); }   // (seen very close: a little softer)
    const pw = (bx1 - bx0) * s, ph = (by1 - by0) * s;
    const key = [zs, RS, col.join(','), Lq.lx, Lq.contrast, wet ? 1 : 0, sz.join(',')].join('|');
    // a new picture of a heap is painted behind the old one, a part of it a picture, one heap at a time; the old one is stretched until then
    let S = pileSpr[id]; const V = R * R * Hh, old = S && S.look !== Look.on ? (drop(S.c), drop(S.spare), S = null) : S;
    if (!S || S.key !== key || S.stale && aggTiles.has(S.stale) || S.job || Math.abs(V / S.V - 1) > 0.02 || Math.abs(top / R - S.tr) > 0.01) {
      if (!S || pileFrame !== frameNo && room(TILE_PX * 2)) {
        pileFrame = frameNo; spend(TILE_PX * (Look.on ? 3.3 : 2)); let J = S && S.job;
        if (!J || J.key !== key) { const w = Math.ceil(pw), h = Math.ceil(ph), o = J ? J.c : S && S.spare; J = { key, w, h, i: 0, V, R, Hh, top, bx0, by0, s, c: o && o.width === w && o.height === h ? o : (drop(o), off(w, h)) }; if (S) S.spare = null; aggStale = ''; }
        const art = () => drawPileArt(sim, id, 0, J.R, J.Hh, J.top, sz, Lq, wet, colIn, col, zs, 0); let done = false;
        do done = tileStep(J, J.s, J.bx0, J.by0, art); while (!S && !done);
        if (done) { S = pileSpr[id] = { c: J.c, spare: old && old.c, key, V: J.V, R: J.R, H: J.Hh, tr: J.top / J.R, bx0: J.bx0, by0: J.by0, s: J.s, stale: aggStale, look: Look.on, used: frameNo }; if (DEV()) window.__pileN = (window.__pileN || 0) + 1; }
        else if (S) { S.job = J; ctx.drawImage(J.c, 0, 0, 1, 1, cx, ground - Hh * 0.3, 0.5, 0.5); }
      }
    }
    S.used = frameNo;
    // stretched to the pile as it is now (at most ~0.5 % off)
    const fx = R / S.R, fy = Hh / S.H;
    ctx.drawImage(S.c, cx + S.bx0 * fx, ground + S.by0 * fy, S.c.width / S.s * fx, S.c.height / S.s * fy);
  }
  // gy: where the ground is in the frame drawn into (1130 on the screen, 0 in a sprite)
  function drawPileArt(sim, id, cx, R, Hh, top, sz, L, wet, colIn, col, Z, gy = 1130) {
    const ground = gy, mm = sim.mmpx, soil = !!colIn;
    const toe = R * 0.1;
    const prof = (d) => { d = Math.abs(d); if (d >= R) return 0; if (d <= top) return Hh; const u = (R - d) / Math.max(1, R - top); let h = Hh * u; const tz = toe * 2.2; if (R - d < tz) h *= 0.78 + 0.22 * (R - d) / tz; if (u > 0.9) h -= Hh * 0.035 * (u - 0.9) / 0.1; return h; };
    // a ragged outline at the scale of the stones (fixed per pile so it does not crawl)
    let E = pileEdge[id]; if (!E) { E = pileEdge[id] = []; const N = makeNoise(strHash(id) * 131 + 5); for (let i = 0; i <= 160; i++) E.push(N.fbm(i * 0.22, 3, 3) - 0.5); }
    const jit = Math.min(sz[1] * 1.4 / mm, Hh * 0.025);
    const path = () => { ctx.beginPath(); ctx.moveTo(cx - R - toe * 0.4, ground); for (let i = 0; i <= 160; i++) { const x = -R + 2 * R * i / 160, h = prof(x); ctx.lineTo(cx + x, ground - Math.max(0, h + (h > 0 ? E[i] * jit * 2 : 0))); } ctx.lineTo(cx + R + toe * 0.4, ground); ctx.closePath(); };
    // contact shadow
    ctx.save(); ctx.translate(cx, ground); ctx.scale(1, 0.1); const sg = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.25); sg.addColorStop(0, 'rgba(14,12,10,.38)'); sg.addColorStop(1, 'rgba(14,12,10,0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, R * 1.25, 0, TAU); ctx.fill(); ctx.restore();
    path(); ctx.save(); ctx.clip();
    // aggregate texture at true size
    const A = aggTile(sz, col, soil), tileW = (A ? A.T : 700) / mm, scr = tileW * Z * RS;   // world px per tile, screen px per tile
    if (A) {
      const mip = scr > 300 ? 0 : scr > 70 ? 1 : 2, img = A.mips[mip], k = tileW / img.width;
      const pt = ctx.createPattern(img, 'repeat'); pt.setTransform(new DOMMatrix([k, 0, 0, k, cx, ground])); ctx.fillStyle = pt;
    } else ctx.fillStyle = rgb(col.map(v => v * 0.7));
    ctx.fillRect(cx - R - toe, ground - Hh - jit * 3, 2 * (R + toe), Hh + jit * 3 + 2);
    // large-scale tone variation so the tile does not read as a repeat
    { const q = ctx.createPattern(tex.rockgrain, 'repeat'), kk = tileW * 3.7 / 256; q.setTransform(new DOMMatrix([kk, 0, 0, kk * 0.8, cx + tileW * 0.37, ground])); ctx.globalAlpha = 0.16; ctx.fillStyle = q; ctx.fillRect(cx - R - toe, ground - Hh - jit * 3, 2 * (R + toe), Hh + jit * 3 + 2); ctx.globalAlpha = 1; }
    // light: the face towards the sun bright, the far face in shadow; damp dark base; sky light on top
    const lit = L.lx < 0 ? -1 : 1, c = L.contrast;
    const hor = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    const B = `rgba(255,248,236,${0.22 * c})`, D = `rgba(16,18,26,${0.5 * c + 0.12})`, M = 'rgba(0,0,0,0)';
    if (lit < 0) { hor.addColorStop(0, B); hor.addColorStop(0.42, M); hor.addColorStop(0.56, `rgba(16,18,26,${0.2 * c})`); hor.addColorStop(1, D); }
    else { hor.addColorStop(0, D); hor.addColorStop(0.44, `rgba(16,18,26,${0.2 * c})`); hor.addColorStop(0.58, M); hor.addColorStop(1, B); }
    ctx.fillStyle = hor; ctx.fillRect(cx - R - toe, ground - Hh - jit * 3, 2 * (R + toe), Hh + jit * 3 + 2);
    const ver = ctx.createLinearGradient(0, ground - Hh, 0, ground); ver.addColorStop(0, 'rgba(255,255,255,.1)'); ver.addColorStop(0.25, 'rgba(0,0,0,0)'); ver.addColorStop(0.8, 'rgba(0,0,0,0)'); ver.addColorStop(1, wet ? 'rgba(18,14,10,.45)' : 'rgba(30,24,18,.3)');
    ctx.fillStyle = ver; ctx.fillRect(cx - R - toe, ground - Hh - jit * 3, 2 * (R + toe), Hh + jit * 3 + 2);
    // avalanche streaks down the flanks (fixed per pile)
    const Nn = makeNoise(strHash(id) * 17 + 3);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, d0 = top + (R - top) * Nn.r() * 0.8, x0 = cx + side * d0, y0 = ground - prof(d0), len = (R - d0) * (0.35 + Nn.r() * 0.6);
      ctx.strokeStyle = Nn.r() < 0.55 ? `rgba(0,0,0,${0.07 + Nn.r() * 0.08})` : `rgba(255,255,255,${0.05 + Nn.r() * 0.06})`;
      ctx.lineWidth = Math.max(1 / Z, (1 + Nn.r() * 4) * sz[1] / mm); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + side * len, y0 + len * Hh / Math.max(1, R - top)); ctx.stroke();
    }
    ctx.restore();
    // the big stones that rolled to the toe, and strays on the ground
    const big = sz[2] / mm; if (big * Z * RS > 1.2) {
      const G9 = []; for (let i = 0; i < 9; i++) { const u = (i - 4) / 4 * 0.2, t = mixc(col, u > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(u)), q = ctx.createLinearGradient(0, -1, 0, 1); q.addColorStop(0, rgb(mixc(t, [255, 255, 255], 0.25))); q.addColorStop(1, rgb(mixc(t, [0, 0, 0], 0.35))); G9.push(q); }   // nine tones, for all the stones
      for (let i = 0; i < 46; i++) {
        const side = i % 2 ? 1 : -1, u = Nn.r(), d = R - toe * (u * 3.2 - 0.8), x = cx + side * d, r = big * (0.35 + Nn.r() * 0.55) / 2, y = ground - Math.max(0, prof(d)) * (0.2 + Nn.r() * 0.6) - r * 0.7;
        const tone = (Nn.r() < 0.5 ? 1 : -1) * Nn.r(), gr = G9[Math.round(tone * 4) + 4];
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.55, r * 1.05, r * 0.35, 0, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.fillStyle = gr; ctx.beginPath(); const nv = 6, a0 = Nn.r() * 6; for (let j = 0; j < nv; j++) { const a = a0 + j / nv * TAU, rr = 0.75 + Nn.r() * 0.35; ctx[j ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr * 0.8); } ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    path(); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = Math.max(0.8 / Z, 1); ctx.stroke();
  }
  function drawStacker(sim, L) {
    const P = sim.pileShape(), css = sim.save.css || 80;
    const wet = sim.weather && sim.weather.wet > 0.5;
    // without a screen it is an all-in crusher run: fines with stones up to the top size; with one, this pile is the 63/120
    if (P.stock && P.stock.R > 2) {
      // the stock heap is the loader's work: a row of tipped heaps, each a cone at the angle of repose
      const S = P.stock, rc = S.H / Math.tan(36 * Math.PI / 180), n = clamp(Math.round(S.R / (rc * 0.7)), 1, 4);
      for (let i = n - 1; i >= 0; i--) { const x = S.cx + S.R - rc - (n > 1 ? i * (2 * S.R - 2 * rc) / (n - 1) : S.R - rc), hh = S.H * (0.82 + 0.18 * ((i * 7 + 3) % 5) / 4); drawPile(sim, 'stock' + i, x, hh / Math.tan(36 * Math.PI / 180), hh, hh * 0.05, sim.up.sikt && !sim.past ? [63, 90, 120] : [4, 22, Math.round(css * 1.45)], L, wet); }
    }
    drawPile(sim, 'main', P.cx, P.R, P.H, Math.max(P.top, P.R * 0.03), sim.up.sikt && !sim.past ? [63, 90, 120] : [4, 22, Math.round(css * 1.45)], L, wet);
    if (sim.up.sikt) drawScreenPlant(sim, L, P); if ((!sim.up.sikt || sim.past) && sim.pileName && P.H > 0) signs.push([P.cx, 1130, sim.pileName, 0, sim.pileTons()]);
    if (sim.up.scalper) drawScalper(sim, L);
  }
  // scalper: a chute out of the side of the frame, and the heap of soil and fines under it
  function drawScalper(sim, L) {
    const F = sim.fillShape(), ground = 1130;
    if (Look.on) sprite('scal', QK, 1080, 800, 1200, 1140, () => LookM.scalper(ctx)); else {
    const tg = ctx.createLinearGradient(0, 820, 0, 900); tg.addColorStop(0, '#6a6e72'); tg.addColorStop(1, '#34373a');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(1090, 820); ctx.lineTo(1190, 870); ctx.lineTo(1190, 900); ctx.lineTo(1090, 862); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e9b11c'; ctx.fillRect(1090, 812, 8, 52);
    ctx.fillStyle = '#2c2e31'; ctx.fillRect(1150, 880, 10, ground - 880);
    }
    // (it lies against the end of the frame, not in front of the crusher)
    if (F.R > 2) { const cut = F.cx - F.R * 1.4 < 1104; if (cut) { ctx.save(); ctx.beginPath(); ctx.rect(1104, 0, 4000, 2000); ctx.clip(); } drawPile(sim, 'fill', F.cx, F.R, F.H, Math.max(F.top, F.R * 0.04), [1, 6, 50], L, sim.weather && sim.weather.wet > 0.5, [118, 98, 74]); if (cut) ctx.restore(); }
    sign(F.cx + Math.max(F.R, 120) + 40, ground, 'FILL 0/63');
  }
  // tracked chassis under a mobile crusher: two crawler tracks (the near one shows) with rollers
  function drawTracks(sim) {
    if (!sim.up.mobile) return;
    const mm = sim.mmpx, P = (v) => v / mm, gy = 1130, x0 = -700, x1 = 1100, h = P(1050), r = h / 2;
    if (Look.on) { sprite('trk', QK + '|' + mm, x0 - 6, gy - h - 6, x1 + 6, gy + 6, () => LookM.tracks(ctx, P, gy, x0, x1, h, r)); return; }
    ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.moveTo(x0 + r, gy); ctx.lineTo(x1 - r, gy); ctx.arc(x1 - r, gy - r, r, Math.PI / 2, -Math.PI / 2, true); ctx.lineTo(x0 + r, gy - h); ctx.arc(x0 + r, gy - r, r, -Math.PI / 2, Math.PI / 2, true); ctx.closePath(); ctx.fill();
    const t = performance.now() / 1000 * 0;
    ctx.fillStyle = '#2e2e2e'; for (let x = x0 + r * 0.4 + (t % 1) * P(220); x < x1 - r * 0.4; x += P(220)) { ctx.fillRect(x, gy - P(90), P(150), P(90)); ctx.fillRect(x, gy - h, P(150), P(80)); }
    const fg = ctx.createLinearGradient(0, gy - h * 0.85, 0, gy - h * 0.15); fg.addColorStop(0, '#d9a62a'); fg.addColorStop(1, '#8a6410');
    ctx.fillStyle = fg; ctx.fillRect(x0 + r * 0.7, gy - h * 0.82, x1 - x0 - r * 1.4, h * 0.64);
    for (let i = 0; i < 7; i++) { const x = x0 + r + (x1 - x0 - 2 * r) * i / 6; ctx.fillStyle = '#3b3e42'; ctx.beginPath(); ctx.arc(x, gy - P(260), P(170), 0, TAU); ctx.fill(); ctx.fillStyle = '#6b6f73'; ctx.beginPath(); ctx.arc(x, gy - P(260), P(70), 0, TAU); ctx.fill(); }
    for (const x of [x0 + r, x1 - r]) { ctx.fillStyle = '#3b3e42'; ctx.beginPath(); ctx.arc(x, gy - r, r * 0.78, 0, TAU); ctx.fill(); ctx.fillStyle = '#6b6f73'; ctx.beginPath(); ctx.arc(x, gy - r, r * 0.3, 0, TAU); ctx.fill(); }
    const md = ctx.createLinearGradient(0, gy - h, 0, gy); md.addColorStop(0, 'rgba(120,104,84,0)'); md.addColorStop(1, 'rgba(120,104,84,.55)'); ctx.fillStyle = md; ctx.fillRect(x0, gy - h, x1 - x0, h);
  }
  // operator platform on the left side of the mouth (over the flywheel side), with railing and the scrap skip
  function drawPlatform(sim) {
    const G = Machine.G, mm = sim.mmpx, y = G.PLAT_L, rh = 1000 / mm;
    if (!Look.on) { if (seen.x0 < 0) bake('plat', [mm, y, sim.save.guard ?? 1, sim.m.guard ? 1 : 0, I18N.paint].join('|'), -800, Math.min(y - rh, -190) - 40, 0, 190, () => platformArt(sim)); return; }
    platformArt(sim);
  }
  function platformArt(sim) {
    const G = Machine.G, mm = sim.mmpx, y = G.PLAT_L, rh = 1000 / mm;
    if (Look.on) { if (seen.x0 < 0) sprite('plat', [QK, mm, Math.round((sim.save.guard ?? 1) * 28), sim.m.guard ? 1 : 0, I18N.paint].join('|'), -800, Math.min(y - rh, -170) - 40, 0, 190, () => LookM.platform(ctx, sim, y, rh)); return; }
    // guard plate on the rim over the flywheel and eccentric shaft (dented by blows, or torn off)
    const hp = sim.save.guard ?? 1;
    if (sim.m.guard) {
      const gr = ctx.createLinearGradient(-62, 0, -18, 0); gr.addColorStop(0, '#5d6266'); gr.addColorStop(0.5, '#8a8f93'); gr.addColorStop(1, '#4b5054');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-62, -170); ctx.lineTo(-18, -150); ctx.lineTo(-18, 160); ctx.lineTo(-62, 160); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      for (let i = -2; i < 34; i++) { ctx.fillStyle = (i & 1) ? '#1b1b1b' : '#e9b11c'; ctx.beginPath(); ctx.moveTo(-70, -170 + i * 10); ctx.lineTo(-10, -190 + i * 10); ctx.lineTo(-10, -180 + i * 10); ctx.lineTo(-70, -160 + i * 10); ctx.closePath(); if (i < 3) ctx.fill(); }
      // dents and scrapes grow as the plate takes blows
      const n = Math.round((1 - hp) * 14);
      for (let i = 0; i < n; i++) { const yy = -150 + ((i * 97) % 290), r = 6 + (i * 7) % 9; ctx.fillStyle = 'rgba(20,18,16,.45)'; ctx.beginPath(); ctx.ellipse(-36 + ((i * 13) % 14) - 7, yy, r * 0.6, r, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-46, yy - r, 12, 2); }
      if (hp < 0.35) { ctx.strokeStyle = 'rgba(15,12,10,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-60, -120); ctx.lineTo(-38, -60); ctx.lineTo(-50, 10); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.strokeRect(-62, -170, 44, 330);
      for (const by of [-120, 0, 120]) bolt(ctx, -40, by, 4);
    } else {
      // torn stump
      ctx.fillStyle = '#55595d'; ctx.beginPath(); ctx.moveTo(-60, 160); ctx.lineTo(-60, 125); ctx.lineTo(-50, 132); ctx.lineTo(-42, 118); ctx.lineTo(-32, 130); ctx.lineTo(-20, 121); ctx.lineTo(-20, 160); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = pat('grate'); ctx.fillRect(-760, y, 720, 14);
    ctx.fillStyle = '#2b2c2e'; ctx.fillRect(-760, y + 14, 720, 7);
    ctx.fillStyle = '#e9b11c'; ctx.fillRect(-60, y - 4, 22, 22);
    ctx.strokeStyle = '#e1a31c'; ctx.lineWidth = Math.max(4, 40 / mm); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-755, y); ctx.lineTo(-755, y - rh); ctx.lineTo(-610, y - rh); ctx.moveTo(-755, y - rh * 0.5); ctx.lineTo(-610, y - rh * 0.5); ctx.stroke();
    // scrap skip: steel levered out over the lip goes in here
    const sx0 = -740, sw = 120, sh = Math.min(380 / mm, 160);
    ctx.fillStyle = '#8e2f1f'; ctx.beginPath(); ctx.moveTo(sx0, y - sh); ctx.lineTo(sx0 + sw, y - sh); ctx.lineTo(sx0 + sw - 10, y); ctx.lineTo(sx0 + 10, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(sx0, y - sh, sw, 8);
    ctx.fillStyle = '#e8dccb'; ctx.font = `700 ${Math.max(12, 90 / mm)}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(I18N.t('SCRAP'), sx0 + sw / 2, y - sh * 0.4);
  }
  // ---------- the operator, at true size, side view facing the mouth (right) ----------
  // On the small crusher you see his boots and legs, as in the films; on the big ones the whole man.
  function workerX(sim, opt) { return opt.sledge && opt.sledge.tg ? sim.workerPos(opt.sledge.x).x : (opt.workerX ?? -260); }
  const mmP = (sim) => (v) => v / sim.mmpx;
  // body pose: hip and shoulder for a forward lean α (rad) about the hips and a hip drop (knees bending)
  function bodyPose(sim, wx, lean, drop) {
    const P = mmP(sim), fy = Machine.G.PLAT_L;
    const hip = { x: wx + P(30), y: fy - P(930) + P(drop) };
    const tl = P(500), a = lean;   // hip → shoulder length and lean (positive = forward/right)
    const S = { x: hip.x + Math.sin(a) * tl + P(40), y: hip.y - Math.cos(a) * tl };
    return { hip, S, lean: a };
  }
  // a real sledge swing: the head rests on the stone, is lifted back over the shoulder (charge),
  // comes down accelerating along an arc with the top hand sliding to the knob, bites, and recovers.
  function sledgeGeom(sim, sl) {
    // no operator is drawn: the sledge swings around a grip point up and to the left of the stone
    const P = mmP(sim), tg = sl.tg, hl = P(900);
    const u = { x: -0.42, y: -0.91 };
    const Ki = { x: tg.x + u.x * hl, y: tg.y + u.y * hl };                 // grip at impact
    const thI = Math.atan2(tg.y - Ki.y, tg.x - Ki.x);                      // grip → head
    const Kr = { x: Ki.x - P(160), y: Ki.y - P(260) };                     // grip lifted at the top of the swing
    let thR = -Math.PI / 2 - 0.75;                                          // head up and back over the grip
    while (thR > thI - Math.PI * 0.6) thR -= TAU;
    const ease = (k) => k * k * (3 - 2 * k);
    const mix = (A, B, t, bulge) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t - Math.sin(t * Math.PI) * bulge });
    let K, th;
    if (sl.state === 'charge') { const k = ease(clamp(sl.charge, 0, 1)); K = mix(Ki, Kr, k, P(120)); th = thI + (thR - thI) * k; }
    else if (sl.state === 'swing') { const t = clamp(sl.t / 0.32, 0, 1), q = t * t * t; K = mix(Kr, Ki, q, P(90)); th = thR + (thI - thR) * q; }
    else { const t = clamp(sl.t / 0.55, 0, 1), bounce = Math.sin(Math.min(1, t * 2.2) * Math.PI) * 0.16 * (1 - t); K = { x: Ki.x, y: Ki.y - Math.sin(t * Math.PI) * P(30) }; th = thI - bounce; }
    const head = { x: K.x + Math.cos(th) * hl, y: K.y + Math.sin(th) * hl };
    return { K, grip2: K, th, head, lean: 0, drop: 0, ex: head.x, ey: head.y, hx: K.x, hy: K.y, a: th + Math.PI };
  }
  // two-bone IK: the joint bends towards side sgn
  function ik(ax, ay, bx, by, l1, l2, sgn) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy), dd = clamp(d, 1, l1 + l2 - 0.01);
    const a = Math.atan2(dy, dx), c = clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1), t = a + sgn * Math.acos(c);
    return { x: ax + Math.cos(t) * l1, y: ay + Math.sin(t) * l1 };
  }
  // tapered limb: joint discs plus a hull, no gaps at the joints
  function limb(a, b, wa, wb, col) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2); ctx.lineTo(b.x + nx * wb / 2, b.y + ny * wb / 2); ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2); ctx.lineTo(a.x - nx * wa / 2, a.y - ny * wa / 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(a.x, a.y, wa / 2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(b.x, b.y, wb / 2, 0, TAU); ctx.fill();
  }
  function band(a, b, t, w, len, col) {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(x - dy / l * len / 2, y + dx / l * len / 2); ctx.lineTo(x + dy / l * len / 2, y - dx / l * len / 2); ctx.stroke();
  }
  function drawWorker(sim, opt) {
    const P = mmP(sim), fy = Machine.G.PLAT_L, time = opt.time || 0;
    const wx = workerX(sim, opt), sl = opt.sledge && opt.sledge.tg ? opt.sledge : null;
    const sg = sl ? sledgeGeom(sim, sl) : null;
    const breathe = Math.sin(time * 1.7) * 6, sway = Math.sin(time * 0.6) * 0.02;
    const bp = bodyPose(sim, wx, sg ? sg.lean : 0.04 + sway, sg ? sg.drop : 40 + breathe * 0.4);
    const hip = bp.hip, S = bp.S; S.y += P(breathe);
    const trous = '#e9671a', trousD = '#b9500f', boot = '#1e1b18', tape = 'rgba(236,236,224,.95)', jack = '#e2d020', jackD = '#b5a412', skin = '#d1a07a';
    // legs (back leg darker), knees bend forward, both feet flat on the grating
    const feet = [{ x: wx - P(200), back: true }, { x: wx + P(180), back: false }];
    for (const f of feet) {
      const ank = { x: f.x, y: fy - P(105) };
      const knee = ik(hip.x + (f.back ? -P(40) : P(40)), hip.y, ank.x, ank.y, P(455), P(445), -1);
      const H2 = { x: hip.x + (f.back ? -P(40) : P(40)), y: hip.y };
      const col = f.back ? trousD : trous;
      limb(H2, knee, P(175), P(135), col); limb(knee, ank, P(130), P(105), col);
      band(knee, ank, 0.42, P(40), P(150), tape); band(knee, ank, 0.66, P(40), P(140), tape);
      // boot: heel, sole, toe cap
      ctx.fillStyle = boot; ctx.beginPath(); ctx.moveTo(f.x - P(100), fy - P(10)); ctx.lineTo(f.x - P(95), fy - P(170)); ctx.lineTo(f.x + P(70), fy - P(185)); ctx.quadraticCurveTo(f.x + P(120), fy - P(110), f.x + P(200), fy - P(95)); ctx.quadraticCurveTo(f.x + P(265), fy - P(80), f.x + P(255), fy - P(10)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3d362c'; ctx.fillRect(f.x - P(105), fy - P(28), P(365), P(28));
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(f.x + P(120), fy - P(110), P(90), P(20));
    }
    // back arm first (behind the torso)
    const grips = sg ? [sg.K, sg.grip2] : [{ x: S.x + P(60), y: S.y + P(610) }, { x: S.x + P(110), y: S.y + P(590) }];
    const arm = (Sh, Hd, back) => {
      const el = ik(Sh.x, Sh.y, Hd.x, Hd.y, P(300), P(290), 1);
      const col = back ? jackD : jack;
      limb(Sh, el, P(125), P(105), col); limb(el, Hd, P(100), P(88), col);
      band(el, Hd, 0.85, P(30), P(95), tape);
      ctx.fillStyle = back ? '#a98a45' : '#d6af58'; ctx.beginPath(); ctx.ellipse(Hd.x, Hd.y, P(58), P(48), 0, 0, TAU); ctx.fill();
    };
    arm({ x: S.x - P(50), y: S.y + P(30) }, grips[0], true);
    // torso: jacket, tapering from shoulders to hips, reflective bands, collar
    const dxT = S.x - hip.x, dyT = S.y - hip.y, lT = Math.hypot(dxT, dyT) || 1, nx = -dyT / lT, ny = dxT / lT;
    const wS = P(200), wH = P(170);
    ctx.fillStyle = jack; ctx.beginPath();
    ctx.moveTo(hip.x + nx * wH, hip.y + ny * wH + P(90)); ctx.lineTo(S.x + nx * wS, S.y + ny * wS);
    ctx.quadraticCurveTo(S.x - dyT / lT * -P(60), S.y - P(90), S.x - nx * wS, S.y - ny * wS);
    ctx.lineTo(hip.x - nx * wH, hip.y - ny * wH + P(90)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.moveTo(hip.x - nx * wH, hip.y - ny * wH + P(90)); ctx.lineTo(S.x - nx * wS, S.y - ny * wS); ctx.lineTo(S.x - nx * wS * 0.3, S.y - ny * wS * 0.3); ctx.lineTo(hip.x - nx * wH * 0.3, hip.y - ny * wH * 0.3 + P(90)); ctx.closePath(); ctx.fill();
    for (const t of [0.34, 0.52]) band({ x: hip.x, y: hip.y + P(90) }, S, t, P(42), P(390), tape);
    ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.ellipse(hip.x, hip.y + P(70), P(170), P(40), Math.atan2(dyT, dxT) + Math.PI / 2, 0, TAU); ctx.fill();
    // head: neck, face turned to the stone, ear defender, helmet with brim
    const hd = { x: S.x + Math.sin(bp.lean) * P(200) + P(30), y: S.y - Math.cos(bp.lean) * P(200) };
    limb(S, hd, P(110), P(100), skin);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(hd.x + P(15), hd.y, P(100), P(118), bp.lean * 0.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a5a3c'; ctx.beginPath(); ctx.ellipse(hd.x + P(95), hd.y + P(10), P(16), P(10), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e04a1f'; ctx.beginPath(); ctx.ellipse(hd.x - P(15), hd.y + P(5), P(48), P(62), bp.lean, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(hd.x, hd.y - P(55)); ctx.rotate(bp.lean * 0.8);
    ctx.fillStyle = '#f5f2ea'; ctx.beginPath(); ctx.ellipse(0, 0, P(138), P(110), 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-P(150), -P(8), P(330), P(28)); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-P(150), P(12), P(330), P(8));
    ctx.restore();
    // front arm over the body
    arm({ x: S.x + P(40), y: S.y + P(20) }, grips[1], false);
  }

  let glowC = null; function glowPic() { if (glowC) return glowC; glowC = off(128, 128); const g = glowC.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,170,40,.35)'); q.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return glowC; }   // the light round a beacon
  let ramG = null;
  // ---------- tipper: tractor with tipping trailer (small plant) or a rigid dump truck ----------
  // ---------- the haul vehicles, drawn in millimetres at true size ----------
  // 0: farm tractor with a heavy dump trailer · 1: articulated dump truck (25 t) · 2: rigid haul truck (40 t)
  // at: { x, y } – the second truck, parked empty with its tail at x on the ground y (drawn into the scene picture)
  function drawTruck(sim, weather, at) {
    const Lo = at ? { busy: true, t: 99, items: [] } : sim.loader, G0 = at && sim.trGeom(), mm = sim.mmpx;
    const pose = at ? { g: Object.assign({}, G0, { rampY: at.y }), H: { x: at.x, y: at.y + G0.hinge.y - G0.rampY }, tilt: 0, off: 0 } : sim.trPose(Lo.busy ? Lo.t - back : 99), g = pose.g, sp = g.spec;
    if (!Lo.busy) return;                                     // it drives off between loads
    const H = pose.H, gy = g.rampY, tl = pose.tilt, wet = weather && weather.wet > 0.5;
    const Lb = sp.L, Hb = sp.H, hy = (H.y - gy) * mm;         // hinge height above the ramp (mm, negative = up)
    const lv = sim.up.loader || 0, roll = -pose.off * mm;      // wheels turn as it drives
    const rev = Lo.t < g.T1 ? 0.7 : Lo.t < g.T2 ? 1.2 : Lo.t > g.T3 ? 0.6 : 0.15;
    const dirt = wet ? 'rgba(70,56,40,' : 'rgba(120,104,84,';
    ctx.save(); ctx.translate(H.x, gy); ctx.scale(1 / mm, 1 / mm);
    const lw = (v) => ctx.lineWidth = v;
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); if (Look.on) LookM.litRect(ctx, x, y, w, h, c); };
    const poly = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); if (Look.on) LookM.lit(ctx, pts, c); };
    const lin = (x0, y0, x1, y1, stops) => { const gr = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, c]) => gr.addColorStop(t, c)); return gr; };
    let cap = null;   // New: the still parts are being painted into sprites, what turns or blinks is only noted down
    // a tyre with lugs, a dished steel rim and wheel nuts; mud on the lower half.
    // The shading (the gradients, lit from a fixed side) is cached per tyre size and zoom step in three
    // sprites; only the lugs and the wheel nuts, which turn, are drawn each frame.
    const zs = Math.pow(2, Math.ceil(Math.log2(view.camZ || 0.3) * 4) / 4);
    const tyre = (x, r, rimCol, lug = 'chevron') => {
      if (cap) { cap.tyres.push([x, r, rimCol, lug]); if (cap.tyres.length === cap.n) ctx = cap.b; return; }
      const cy = -r;
      const rr = r * (lug === 'chevron' ? 0.52 : 0.58);
      const T = tyreSpr(r, rimCol, lug, dirt, zs / mm, rr), D = r * 1.06, a0 = roll / r, n = T.n;
      // the still tyre, its tread turning, the rim, the wheel nuts turning, then the hub and the mud caked on the bottom half
      for (let i = 0; i < 5; i++) { if (i === 1 || i === 3) { ctx.save(); ctx.translate(x, cy); ctx.rotate(a0); ctx.drawImage(T.c, n * i, 0, n, n, -D, -D, D * 2, D * 2); ctx.restore(); } else ctx.drawImage(T.c, n * i, 0, n, n, x - D, cy - D, D * 2, D * 2); }
    };
    // grime: a dusty wash rising from the bottom of a box
    const grime = (x, y0, w, y1, a = 0.45) => { const gr = ctx.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, dirt + '0)'); gr.addColorStop(1, dirt + a + ')'); ctx.fillStyle = gr; if (Look.on) ctx.globalCompositeOperation = 'source-atop'; ctx.fillRect(x, y0, w, y1 - y0); if (Look.on) ctx.globalCompositeOperation = 'source-over'; };   // (New: only on the truck itself)
    const glass = (pts) => { const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]); const gr = ctx.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); gr.addColorStop(0, 'rgba(176,206,222,.92)'); gr.addColorStop(0.45, 'rgba(92,124,146,.9)'); gr.addColorStop(0.5, 'rgba(210,228,236,.9)'); gr.addColorStop(0.56, 'rgba(84,112,132,.92)'); gr.addColorStop(1, 'rgba(48,64,78,.95)'); poly(pts, gr); };
    const beacon = (x, y) => { if (cap) { cap.beacon = [x, y]; return; } const on = (performance.now() / 300 | 0) % 2; rect(x - 90, y - 140, 180, 140, on ? '#ffb020' : '#c77a10'); if (on) ctx.drawImage(glowPic(), x - 700, y - 770, 1400, 1400); };
    let exX = 0, exY = 0;
    const frameY = hy + 120;
    const under = () => {
    if (lv === 0) {
      // ---- dump trailer: box-section chassis, tandem bogie on flotation tyres, drawbar to the tractor hitch
      const R = sp.wheel;
      poly([[-150, frameY], [Lb + 200, frameY], [Lb + 200, frameY + 200], [-150, frameY + 200]], lin(0, frameY, 0, frameY + 200, [[0, '#3a3a38'], [1, '#1c1c1b']]));
      poly([[Lb + 150, frameY + 40], [Lb + 1150, frameY + 120], [Lb + 1150, frameY + 190], [Lb + 150, frameY + 170]], '#252524');
      rect(700, frameY + 180, 1700, 160, '#2a2a29');   // bogie beam
      rect(650, frameY + 140, 240, 260, '#333'); // spring hanger
      tyre(900, R, [176, 40, 30]); tyre(900 + R * 2.2, R, [176, 40, 30]);
      // mudguards
      for (const x of [900, 900 + R * 2.2]) { ctx.strokeStyle = '#222'; lw(60); ctx.beginPath(); ctx.arc(x, -R, R * 1.08, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
      // ---- tractor
      const tx = Lb + 1050, Rr = 780, Rf = 500, body = [44, 82, 60], bodyL = [70, 118, 88], bodyD = [28, 52, 38];
      // chassis, engine block, fuel tank, steps
      rect(tx - 300, -1450, 3200, 420, '#1f1f1f');
      poly([[tx - 250, -1500], [tx + 2950, -1500], [tx + 2950, -1050], [tx - 250, -1050]], '#262626');
      // bonnet: long, sloping to a grille at the front
      poly([[tx + 700, -2050], [tx + 2650, -1980], [tx + 2950, -1850], [tx + 2980, -1200], [tx + 700, -1200]], lin(0, -2050, 0, -1200, [[0, rgb(bodyL)], [0.3, rgb(body)], [1, rgb(bodyD)]]));
      rect(tx + 2850, -1820, 120, 560, '#1a1a1a'); for (let y = -1800; y < -1290; y += 70) rect(tx + 2860, y, 100, 30, '#3c3c3c');   // grille
      rect(tx + 900, -1700, 1600, 30, 'rgba(0,0,0,.35)'); for (let x = tx + 1100; x < tx + 2500; x += 180) rect(x, -1640, 90, 260, 'rgba(0,0,0,.28)');   // vents
      rect(tx + 2700, -1950, 220, 90, '#e8e4d0');   // headlight
      // cab: four pillars, big glass, roof with a beacon
      const cb0 = tx - 350, cb1 = tx + 800, roofY = -2950;
      poly([[cb0, -1200], [cb1 + 80, -1200], [cb1 + 80, -2050], [cb1 - 20, roofY + 120], [cb0 + 60, roofY + 120], [cb0, -2100]], rgb(bodyD));
      glass([[cb0 + 90, -2080], [cb1 - 20, -2080], [cb1 - 80, roofY + 190], [cb0 + 140, roofY + 190]]);
      rect(cb0 + 520, roofY + 160, 70, 1590, '#141414');   // door post
      poly([[cb0 - 80, roofY + 140], [cb1 + 160, roofY + 140], [cb1 + 120, roofY], [cb0 - 40, roofY]], lin(0, roofY, 0, roofY + 140, [[0, rgb(bodyL)], [1, rgb(bodyD)]]));
      beacon(cb0 + 500, roofY);
      rect(cb1 + 120, roofY + 220, 40, 600, '#1a1a1a'); rect(cb1 + 160, roofY + 260, 160, 220, '#222');   // mirror
      // exhaust stack beside the cab
      rect(cb1 + 260, -2500, 110, 1300, '#2b2b2b'); rect(cb1 + 240, -2560, 150, 80, '#3a3a3a'); exX = cb1 + 315; exY = -2560;
      // rear fender over the big wheel
      tyre(tx + 200, Rr, [196, 160, 40]); tyre(tx + 2350, Rf, [196, 160, 40]);
      ctx.strokeStyle = rgb(body); lw(150); ctx.beginPath(); ctx.arc(tx + 200, -Rr, Rr * 1.07, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = rgb(bodyD); lw(110); ctx.beginPath(); ctx.arc(tx + 2350, -Rf, Rf * 1.15, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      rect(cb0 + 100, -1250, 300, 60, '#1a1a1a'); rect(cb0 + 100, -1000, 300, 50, '#1a1a1a');   // steps
      grime(tx - 400, -1500, 3400, -1050, 0.5);
    } else if (lv === 1) {
      // ---- articulated dump truck: rear unit with a tandem bogie, front unit with the cab and engine
      const R = sp.wheel, Y = [222, 168, 36], YL = [246, 200, 80], YD = [168, 120, 18];
      poly([[-200, frameY], [Lb + 400, frameY], [Lb + 400, frameY + 260], [-200, frameY + 260]], lin(0, frameY, 0, frameY + 260, [[0, '#3a3a38'], [1, '#1a1a1a']]));
      rect(600, frameY + 220, R * 2.2 + 600, 200, '#262626');
      tyre(900, R, [210, 160, 34], 'block'); tyre(900 + R * 2.25, R, [210, 160, 34], 'block');
      // articulation hitch and the front frame
      const fx = Lb + 400; rect(fx, frameY + 40, 600, 300, '#2c2c2c'); ctx.fillStyle = '#4a4d50'; ctx.beginPath(); ctx.arc(fx + 300, frameY + 190, 180, 0, TAU); ctx.fill();
      const c0 = fx + 600, c1 = c0 + 2900, roofY = -3450;
      // engine hood sloping down to the front, radiator grille
      poly([[c0 + 1300, -1150], [c1 + 200, -1150], [c1 + 300, -2150], [c1 - 200, -2450], [c0 + 1300, -2450]], lin(0, -2450, 0, -1150, [[0, rgb(YL)], [0.35, rgb(Y)], [1, rgb(YD)]]));
      rect(c1 + 120, -2100, 160, 850, '#1e1e1e'); for (let y = -2050; y < -1300; y += 90) rect(c1 + 135, y, 130, 40, '#3a3a3a');
      for (let x = c0 + 1500; x < c1 - 100; x += 220) rect(x, -2300, 110, 700, 'rgba(0,0,0,.2)');
      rect(c1 - 300, -2150, 260, 110, '#efe9d4');
      // cab on the front frame: tall glass, rops roof
      poly([[c0, -1150], [c0 + 1350, -1150], [c0 + 1350, -2450], [c0 + 1250, roofY + 150], [c0 + 120, roofY + 150], [c0, -2600]], rgb(YD));
      glass([[c0 + 130, -2500], [c0 + 1260, -2500], [c0 + 1180, roofY + 230], [c0 + 200, roofY + 230]]);
      rect(c0 + 640, roofY + 220, 70, 1000, '#141414');
      poly([[c0 - 100, roofY + 160], [c0 + 1450, roofY + 160], [c0 + 1400, roofY], [c0 - 50, roofY]], lin(0, roofY, 0, roofY + 160, [[0, rgb(YL)], [1, rgb(YD)]]));
      beacon(c0 + 650, roofY);
      rect(c0 + 1320, roofY + 300, 50, 700, '#161616'); rect(c0 + 1360, roofY + 340, 180, 260, '#222');
      rect(c0 + 1250, -2950, 130, 1800, '#2b2b2b'); exX = c0 + 1315; exY = -2980;   // exhaust
      // front axle with its fender
      tyre(c1 - 600, R, [210, 160, 34], 'block');
      ctx.strokeStyle = rgb(YD); lw(160); ctx.beginPath(); ctx.arc(c1 - 600, -R, R * 1.12, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      rect(c0 + 150, -1200, 500, 70, '#1a1a1a'); rect(c0 + 150, -900, 500, 60, '#1a1a1a');
      grime(c0 - 50, -1800, c1 - c0 + 400, -1150, 0.5); grime(-200, frameY, Lb + 1000, frameY + 420, 0.6);
    } else {
      // ---- rigid haul truck: giant tyres, a canopy over the cab, deck with a ladder, radiator at the front
      const R = sp.wheel, Y = [232, 176, 32], YL = [250, 210, 90], YD = [170, 124, 14];
      poly([[-250, frameY], [Lb + 2200, frameY], [Lb + 2200, frameY + 360], [-250, frameY + 360]], lin(0, frameY, 0, frameY + 360, [[0, '#3a3a38'], [1, '#191919']]));
      tyre(1100, R, [220, 170, 30], 'block'); tyre(1100 + R * 0.24, R * 0.98, [220, 170, 30], 'block');   // dual rear tyres (the inner one peeks out)
      const fx = Lb + 300;
      // radiator housing and the front bumper
      poly([[fx + 900, frameY + 360], [fx + 2100, frameY + 360], [fx + 2100, -3350], [fx + 900, -3350]], lin(0, -3350, 0, 0, [[0, rgb(YL)], [0.3, rgb(Y)], [1, rgb(YD)]]));
      rect(fx + 1980, -3150, 140, 1500, '#1c1c1c'); for (let y = -3100; y < -1700; y += 100) rect(fx + 1995, y, 110, 45, '#3b3b3b');
      rect(fx + 1700, -1450, 520, 360, '#262626');   // bumper
      // the deck and the cab on its left (near) side
      rect(fx - 200, -3450, 2350, 140, rgb(YD));
      const c0 = fx - 100, roofY = -4900;
      poly([[c0, -3450], [c0 + 1600, -3450], [c0 + 1600, -4100], [c0 + 1450, roofY + 140], [c0 + 120, roofY + 140], [c0, -4250]], rgb(YD));
      glass([[c0 + 130, -3600], [c0 + 1480, -3600], [c0 + 1380, roofY + 220], [c0 + 200, roofY + 220]]);
      rect(c0 + 700, roofY + 200, 70, 1300, '#141414');
      rect(c0 - 60, roofY, 1720, 150, rgb(YL));
      beacon(c0 + 800, roofY);
      // ladder from the ground up to the deck, handrails
      ctx.strokeStyle = '#1a1a1a'; lw(50); ctx.beginPath(); ctx.moveTo(fx + 1400, -300); ctx.lineTo(fx + 2050, -3450); ctx.moveTo(fx + 1650, -300); ctx.lineTo(fx + 2300, -3450); ctx.stroke();
      for (let k = 0; k < 9; k++) { const t = k / 8; ctx.beginPath(); ctx.moveTo(fx + 1400 + 650 * t, -300 - 3150 * t); ctx.lineTo(fx + 1650 + 650 * t, -300 - 3150 * t); ctx.stroke(); }
      ctx.strokeStyle = '#d8d2c0'; lw(40); ctx.beginPath(); ctx.moveTo(fx - 200, -4300); ctx.lineTo(fx + 2150, -4300); ctx.moveTo(fx + 2150, -4300); ctx.lineTo(fx + 2150, -3450); ctx.stroke();
      rect(fx + 600, -3300, 150, 2600, '#262626');   // front strut
      tyre(fx + 1100, R, [220, 170, 30], 'block');
      ctx.strokeStyle = rgb(YD); lw(200); ctx.beginPath(); ctx.arc(fx + 1100, -R, R * 1.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      rect(fx + 150, -4600, 140, 1200, '#2b2b2b'); exX = fx + 220; exY = -4620;
      grime(-250, frameY, Lb + 2500, frameY + 360, 0.6); grime(fx + 900, -2000, 1200, frameY + 360, 0.45);
    }
    };
    const box = [-560, lv > 1 ? -5250 : -3750, Lb + (lv === 0 ? 4300 : lv === 1 ? 4400 : 2750), 120], bbox = [-420, -Hb - 460, Lb + 2320, 260];
    const off_ = !at && (H.x - 700 / mm > seen.x1 || H.x + box[2] / mm < seen.x0);   // out of the picture: only its load is got ready
    const T3 = !at && (off_ ? { ex: [0, 0] } : LookM.truckArt([lv, mm, RS, wet ? 1 : 0, Look.tag].join('|'), zs, cam.zT <= 0, () => {
      const keep = ctx, k = zs * RS / mm, out = {};
      out.b = LookM.truckSprite('', box, k, 1.4e6, (gb) => { out.a = LookM.truckSprite('', box, k, 1.4e6, (ga) => { cap = { tyres: [], n: lv === 0 ? 4 : 3, b: gb }; ctx = ga; try { under(); } finally { ctx = keep; out.tyres = cap.tyres; out.beacon = cap.beacon; out.ex = [exX, exY]; cap = null; } }); });
      out.bed = LookM.truckSprite('', bbox, k, 1.4e6, (g) => { ctx = g; try { bed(); } finally { ctx = keep; } });
      return out;
    }));
    if (T3) { [exX, exY] = T3.ex; if (!off_) { LookM.put(ctx, T3.a); for (const q of T3.tyres) tyre(...q); LookM.put(ctx, T3.b); if (T3.beacon) beacon(...T3.beacon); } } else under();
    // exhaust: black smoke when the engine works (backing up the ramp, revving for the tip)
    if (!at && Math.random() < rev * 0.5) puff(H.x + exX / mm, gy + exY / mm, 1, 30 + rev * 40, 8 + rev * 8, rev > 1 ? [40, 38, 36] : [90, 90, 92]);
    // tipping ram from the chassis to the front of the bed
    const c = Math.cos(-tl), sn = Math.sin(-tl), bw = (x, y) => ({ x: x * c - y * sn, y: hy + x * sn + y * c });
    const ramA = { x: Lb * 0.78, y: frameY + 60 }, ramB = bw(Lb * 0.8, 40), ramM = { x: (ramA.x + ramB.x) / 2, y: (ramA.y + ramB.y) / 2 };
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3d4044'; lw(220); ctx.beginPath(); ctx.moveTo(ramA.x, ramA.y); ctx.lineTo(ramM.x, ramM.y); ctx.stroke();
    ctx.save(); ctx.translate(ramM.x, ramM.y); ctx.strokeStyle = ramG || (ramG = lin(0, 0, 80, 80, [[0, '#e6e8ea'], [1, '#8c9094']])); lw(110); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ramB.x - ramM.x, ramB.y - ramM.y); ctx.stroke(); ctx.restore(); ctx.lineCap = 'butt';
    ctx.restore();
    // load (world units). A heaped load is 300–500 stones; most of them lie wholly behind the side plate of the
    // body: those are not drawn, and their sprites are painted a few at a time while the truck comes (the stone
    // keeps its sprite when it slides out onto the feeder). Painting them all in one frame was a ~0.5 s freeze
    // on a slow phone each time a truck arrived.
    { const c2 = Math.cos(-tl), s2 = Math.sin(-tl), side = sideOf(lv, Lb, Hb);
      // New: smaller rock fills the heap between the stones (they are laid out with air around them, and the sky showed through)
      if (Look.on && !off_) { const n = 26, bw = Lb / mm / n, top = new Float32Array(n); let left = 0; for (const it of Lo.items) if (!it.out && it.b) { left++; const x = it.lx, r = it.rad * 0.6; for (let i = Math.max(0, Math.floor((x - r) / bw)); i <= Math.min(n - 1, Math.floor((x + r) / bw)); i++) top[i] = Math.min(top[i], it.ly - r * 0.5); }
        const sl = bw * (1.1 + 2 * tl), low = tl > 0.3 ? Math.min(1, 2.5 * left / Lo.items.length) : 1;   // (it runs out with the stones: lower the fewer are left, and nothing stands on a steep bed)
        for (let i = 1; i < n; i++) top[i] = Math.min(top[i], top[i - 1] + sl); for (let i = n - 2; i >= 0; i--) top[i] = Math.min(top[i], top[i + 1] + sl); if (low < 1) for (let i = 0; i < n; i++) top[i] *= low;   // it lies at its own slope at both ends
        const m = (Lo.rockMat || MATS.gneis).base, at2 = (x, y) => ctx.lineTo(H.x + x * c2 - y * s2, H.y + x * s2 + y * c2); ctx.fillStyle = rgb([m[0] * 0.7, m[1] * 0.69, m[2] * 0.68]); ctx.beginPath(); at2(0, 0); for (let i = 0; i < n; i++) at2((i + 0.5) * bw, top[i]); at2(n * bw, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = pat('rockgrain'); ctx.fill(); }
      const Q = Lo.items, nQ = Q.length;
      for (let i = 0; i < nQ; i++) { const it = Q[i]; if (it.out || !it.b || behindSide(it, side, lv, mm)) continue; const b = it.b; drawLoadRock(it, b.x - b.vx * back + (Lo.w ? pose.off : 0), b.y - b.vy * back, b.a - b.w * back); }   // (as drawRock: nothing moves when it goes over the edge)
      if (!at) unspot(); }
    // the body (side plate in front of the load), in its own tilted frame, millimetres
    ctx.save(); ctx.translate(H.x, H.y); ctx.rotate(-tl); ctx.scale(1 / mm, 1 / mm);
    if (T3) { if (!off_) LookM.put(ctx, T3.bed); } else bed();
    ctx.restore();
    function bed() {
    if (lv === 0) {
      const Rc = [168, 44, 32], RcL = [204, 74, 56], RcD = [112, 26, 18];
      poly([[-80, 60], [Lb, 60], [Lb + 40, -Hb], [-80, -Hb * 0.9]], lin(0, -Hb, 0, 60, [[0, rgb(RcL)], [0.2, rgb(Rc)], [1, rgb(RcD)]]));
      rect(-120, -Hb - 70, Lb + 200, 110, rgb(RcD));   // top rail
      for (let i = 1; i < 7; i++) rect(Lb * i / 7 - 40, -Hb + 40, 80, Hb + 20, 'rgba(0,0,0,.22)');   // vertical stiffeners
      rect(-80, -80, Lb + 80, 140, rgb(RcD));
      grime(-80, -Hb * 0.4, Lb + 120, 60, 0.55);
      // scratches and dents from the rock
      ctx.strokeStyle = 'rgba(230,220,200,.25)'; lw(14); for (let i = 0; i < 9; i++) { const x = (i * 0.618 % 1) * Lb, y = -Hb * (0.2 + (i * 0.37 % 1) * 0.6); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 160 + i * 20, y + 40); ctx.stroke(); }
    } else {
      const Y = lv === 1 ? [222, 168, 36] : [232, 176, 32], YL = [250, 206, 86], YD = [160, 112, 14];
      // dump body: floor rising to a spoon tail at the hinge, a canopy over the cab for the haul truck
      const can = lv === 2 ? 2200 : 700;
      poly([[-200, 60], [Lb * 0.3, 140], [Lb, 140], [Lb + 120, -Hb], [Lb + can, -Hb - 160], [Lb + can, -Hb - 340], [Lb * 0.25, -Hb - 60], [-260, -Hb * 0.55]], lin(0, -Hb, 0, 140, [[0, rgb(YL)], [0.25, rgb(Y)], [1, rgb(YD)]]));
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; lw(70); for (let i = 1; i < 6; i++) { const x = Lb * i / 6; ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x + 40, -Hb - 40); ctx.stroke(); }
      rect(-260, -Hb * 0.55 - 20, Lb + can + 260, 100, 'rgba(0,0,0,.12)');
      ctx.strokeStyle = rgb(YD); lw(90); ctx.beginPath(); ctx.moveTo(-260, -Hb * 0.55); ctx.lineTo(Lb * 0.25, -Hb - 60); ctx.lineTo(Lb + can, -Hb - 340); ctx.stroke();
      grime(-200, -Hb * 0.3, Lb + can + 200, 160, 0.6);
      ctx.strokeStyle = 'rgba(240,232,210,.28)'; lw(18); for (let i = 0; i < 12; i++) { const x = (i * 0.618 % 1) * Lb, y = -Hb * (0.1 + (i * 0.41 % 1) * 0.7); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 200 + i * 15, y + 30); ctx.stroke(); }
    }
    ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(0, 60, 90, 0, TAU); ctx.fill(); ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(0, 60, 40, 0, TAU); ctx.fill();
    }
  }

  // the fixed (not turning) layers of a tyre: [black tyre + lit sidewall, rim + ring + hub, centre + mud]
  // k: sprite pixels per millimetre. Kept for the last few sizes only.
  const tyreC = new Map();
  function tyreSpr(r, rimCol, lug, dirt, k, rr) {
    const key = [r, rimCol.join(','), lug, dirt, k, RS, Look.tag].join('|');
    let T = tyreC.get(key); if (T) return T;
    const D = r * 1.06, n = clamp(Math.ceil(D * 2 * k * RS), 4, 384), f = n / (D * 2);   // (only shading: soft is fine seen very close)
    const c = off(n * 5, n), mk = (draw) => draw;   // five pictures side by side
    const chev = lug === 'chevron', tread = (g) => { const N = chev ? 22 : 30, w = (chev ? 0.13 : 0.08) * TAU / 6, r0 = r * 0.9, r1 = r * 1.02, sk = chev ? 0.09 : 0; g.fillStyle = '#0a0a0a'; g.beginPath();
      for (let i = 0; i < N; i++) { const a = i / N * TAU; g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a + sk) * r1, Math.sin(a + sk) * r1); g.lineTo(Math.cos(a + sk + w) * r1, Math.sin(a + sk + w) * r1); g.lineTo(Math.cos(a + w) * r0, Math.sin(a + w) * r0); g.closePath(); } g.fill(); };
    const nuts = (g) => { g.fillStyle = '#c9c9c4'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * rr * 0.5, y = Math.sin(a) * rr * 0.5; g.moveTo(x + rr * 0.05, y); g.arc(x, y, rr * 0.05, 0, TAU); } g.fill(); };
    if (Look.on) T = [0, 1, 2].map(i => mk((g) => LookM.tyreArt(i, g, r, rr, rimCol, dirt))); else
    T = [
      mk((g) => { g.fillStyle = '#121212'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
        const sw = g.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.2, 0, 0, r); sw.addColorStop(0, '#3a3a3a'); sw.addColorStop(0.75, '#1c1c1c'); sw.addColorStop(1, '#0c0c0c');
        g.fillStyle = sw; g.beginPath(); g.arc(0, 0, r * 0.94, 0, TAU); g.fill(); }),
      mk((g) => { const rg = g.createRadialGradient(-rr * 0.3, -rr * 0.35, rr * 0.1, 0, 0, rr); rg.addColorStop(0, rgb(mixc(rimCol, [255, 255, 255], 0.35))); rg.addColorStop(0.7, rgb(rimCol)); rg.addColorStop(1, rgb(mixc(rimCol, [0, 0, 0], 0.45)));
        g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = rr * 0.05; g.beginPath(); g.arc(0, 0, rr * 0.78, 0, TAU); g.stroke();
        g.fillStyle = rgb(mixc(rimCol, [0, 0, 0], 0.35)); g.beginPath(); g.arc(0, 0, rr * 0.36, 0, TAU); g.fill(); }),
      mk((g) => { g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(0, 0, rr * 0.16, 0, TAU); g.fill();
        const md = g.createLinearGradient(0, 0, 0, r); md.addColorStop(0, dirt + '0)'); md.addColorStop(1, dirt + '.55)');
        g.fillStyle = md; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill(); })
    ];
    { const g = c.getContext('2d'), P = [T[0], tread, T[1], nuts, T[2]]; for (let i = 0; i < 5; i++) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(n * i, 0, n, n); g.clip(); g.setTransform(f, 0, 0, f, n * i + D * f, D * f); P[i](g); g.restore(); } T = { c, n }; }
    tyreC.set(key, T);
    if (tyreC.size > 16) { const k0 = tyreC.keys().next().value; tyreC.get(k0).c.width = 0; tyreC.delete(k0); }
    return T;
  }
  // the opaque side of the dump body (the plate drawn in front of the load), in the tilted frame of the bed, mm
  function sideOf(lv, Lb, Hb) {
    if (lv === 0) return [[-80, 60], [Lb, 60], [Lb + 40, -Hb], [-80, -Hb * 0.9]];
    const can = lv === 2 ? 2200 : 700;
    return [[-200, 60], [Lb * 0.3, 140], [Lb, 140], [Lb + 120, -Hb], [Lb + can, -Hb - 160], [Lb + can, -Hb - 340], [Lb * 0.25, -Hb - 60], [-260, -Hb * 0.55]];
  }
  // is the disc (x, y, r) wholly inside the polygon?
  function insideBy(P, x, y, r) {
    let inn = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn;
      const dx = xi - xj, dy = yi - yj, t = clamp(((x - xj) * dx + (y - yj) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = xj + dx * t - x, ey = yj + dy * t - y;
      if (ex * ex + ey * ey < r * r) return false;
    }
    return inn;
  }
  // The load: the sprites and the finished pictures (cells) of its stones are painted while the truck drives, at most LOAD_MS of
  // painting a frame; a stone keeps both when it slides out onto the feeder
  const LOAD_MS = 3; let lightNow = null;
  function loadSprite(it, wet) { it.cracks = it.cracks || []; it.fresh = 0; it.tox = it.toy = 0; Rocks.renderSprite(it, QK, wet); if (it.cv) sprPx(it.cv); it.cvWet = wet; it.cvLook = Look.on; it.cvn = (it.cvn || 0) + 1; }
  const loadStale = (it, wet) => sprFresh() && (!it.cv || !it.cv.width || it.cvk !== QK || it.cvWet !== wet || !!it.cvLook !== Look.on);
  // one stone of the load made ready for a (its angle in the world); visible: it needs its cell too. true: there was something to do
  function loadReady(it, a, wet, visible) {
    if (it.cv) it.cv.used = frameNo; let did = false; if (loadStale(it, wet)) { loadSprite(it, wet); did = true; }
    if (visible && cellNeed(it, a, 1, lightNow, view.camZ * RS)) { paintCell(it, a, 1, lightNow, view.camZ * RS); did = true; } return did;
  }
  // does the stone lie wholly behind the side plate of the body? (it is asked again only when the stone has slid)
  function behindSide(it, side, lv, mm) { if (it.inX !== it.lx || it.inY !== it.ly || it.inFor !== lv) { it.inX = it.lx; it.inY = it.ly; it.inFor = lv; it.in = insideBy(side, it.lx * mm, it.ly * mm, (it.rad + 4) * mm); } return it.in; }
  // at the start of a picture, before anything is copied from the sheets: first the stones one can see, then those behind the side
  function prepLoad(sim, wet) {
    const Lo = sim.loader; if (!Lo.busy || !Lo.items || !Lo.items.length) return;
    const po = sim.trPose(Lo.t - back), sp = po.g.spec, lv = sim.up.loader || 0, mm = sim.mmpx, side = sideOf(lv, sp.L, sp.H), Q = Lo.items, ox = Lo.w ? po.off : 0, end = performance.now() + LOAD_MS; let n = 12;
    for (let pass = 0; pass < 2 && n > 0; pass++, n = Math.min(n, 5)) for (let i = 0; i < Q.length && n > 0; i++) {
      const it = Q[i]; if (it.out || !it.b || behindSide(it, side, lv, mm) !== (pass === 1)) continue; const b = it.b;
      if (loadReady(it, b.a, wet, !pass && !hid(b.x + ox, b.y, it.rad * 1.5 + 8))) { n--; if (performance.now() > end || sprF === frameNo && (sprA > SPR_PX || sprN >= SPR_N - 1)) n = 0; }
    }
  }
  function drawLoadRock(it, x, y, a) {
    if (hid(x, y, it.rad * 1.5 + 8)) return;   // (the truck itself also stands outside the close-up)
    const l = cellOf(it); if (l) { putCell(l, x, y, a); return; }
    unspot(); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (it.cv) Rocks.putSprite(ctx, it.cv, it.cv.width / (it.cvk || QK));
    else { ctx.fillStyle = rgb(it.mat.base); polyPath(it.poly); ctx.fill(); }
    ctx.restore();
  }
  // ---------- the excavator with the sorting grapple, standing at the armourstone stack (Quarry · Sorting grapple) ----------
  // Bx: the slewing centre, ground: the ground it stands on; it faces left and holds a block
  function drawGrapple(sim, Bx, ground, col) {
    const P = (v) => v / sim.mmpx, Pb = { x: Bx - P(800), y: ground - P(1500) }, H = { x: Bx - P(5300), y: ground - P(3300) };
    const E = { x: Bx - P(3600), y: ground - P(4700) };
    const Y = '#e3a620', YD = '#b7840f', YL = '#f4c24a', K = '#1f1f1f', GR = '#4a4d50';
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(Bx + P(x), ground - P(y)) : ctx.moveTo(Bx + P(x), ground - P(y))); ctx.closePath(); ctx.fill(); if (Look.on) LookM.lit(ctx, pts.map(([x, y]) => [Bx + P(x), ground - P(y)]), col === 'rgba(120,150,170,.85)' ? '#a9c3cf' : col); };
    // undercarriage: track frame, rollers, sprocket and idler
    ctx.fillStyle = K; ctx.beginPath(); ctx.moveTo(Bx - P(1350), ground - P(180)); ctx.arc(Bx - P(1180), ground - P(380), P(380), Math.PI * 0.5, Math.PI * 1.5); ctx.lineTo(Bx + P(1180), ground - P(760)); ctx.arc(Bx + P(1180), ground - P(380), P(380), -Math.PI * 0.5, Math.PI * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GR; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Bx - P(800) + i * P(400), ground - P(170), P(110), 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#5a5d60'; ctx.beginPath(); ctx.arc(Bx - P(1180), ground - P(380), P(250), 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(Bx + P(1180), ground - P(380), P(270), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = P(40); for (let i = 0; i < 16; i++) { const x = Bx - P(1200) + i * P(160); ctx.beginPath(); ctx.moveTo(x, ground - P(20)); ctx.lineTo(x, ground - P(70)); ctx.stroke(); }
    // upper structure: turntable, house with counterweight, cab on the front left
    poly([[-600, 760], [700, 760], [700, 860], [-600, 860]], '#2b2b2b');
    poly([[-850, 860], [1700, 860], [1800, 1250], [1750, 1850], [300, 1900], [-850, 1850]], Y);
    poly([[1250, 880], [1820, 920], [1850, 1500], [1250, 1500]], YD);
    poly([[300, 1850], [1700, 1830], [1720, 1880], [300, 1900]], YL);
    for (let i = 0; i < 5; i++) poly([[500 + i * 160, 1700], [600 + i * 160, 1700], [600 + i * 160, 1350], [500 + i * 160, 1350]], 'rgba(0,0,0,.22)');
    poly([[-1050, 1100], [-150, 1100], [-150, 2750], [-850, 2750], [-1050, 2500]], YD);
    poly([[-980, 1700], [-230, 1700], [-230, 2650], [-820, 2650], [-980, 2450]], 'rgba(120,150,170,.85)');
    poly([[-950, 1750], [-700, 1750], [-560, 2600], [-800, 2600], [-950, 2420]], 'rgba(255,255,255,.22)');
    poly([[-600, 2750], [-460, 2750], [-460, 2860], [-600, 2860]], '#ff9a1a');
    // boom: a bent box section, hydraulic cylinders
    const thick = (a, b, w0, w1, col, bend) => {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ddx = b.x - a.x, ddy = b.y - a.y, l = Math.hypot(ddx, ddy) || 1, nx = -ddy / l, ny = ddx / l;
      const cx = mx + nx * bend, cy = my + ny * bend;
      ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo(a.x + nx * w0, a.y + ny * w0); ctx.quadraticCurveTo(cx + nx * (w0 + w1) / 2, cy + ny * (w0 + w1) / 2, b.x + nx * w1, b.y + ny * w1);
      ctx.lineTo(b.x - nx * w1, b.y - ny * w1); ctx.quadraticCurveTo(cx - nx * (w0 + w1) / 2, cy - ny * (w0 + w1) / 2, a.x - nx * w0, a.y - ny * w0); ctx.closePath(); ctx.fill();
      if (Look.on && col[0] === '#') { const u = ny < 0 ? 1 : -1, g = ctx.createLinearGradient(mx + nx * w0 * u, my + ny * w0 * u, mx - nx * w0 * u, my - ny * w0 * u); g.addColorStop(0, 'rgba(255,244,210,.6)'); g.addColorStop(0.35, 'rgba(255,244,210,0)'); g.addColorStop(1, 'rgba(14,20,44,.5)'); ctx.fillStyle = g; ctx.fill(); }
    };
    const side = Math.sign((E.x - Pb.x) * (H.y - Pb.y) - (E.y - Pb.y) * (H.x - Pb.x)) || 1;
    const cyl = (a, b, w, col) => { ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const along = (a, b, k, o) => { const ddx = b.x - a.x, ddy = b.y - a.y, l = Math.hypot(ddx, ddy) || 1; return { x: a.x + ddx * k - ddy / l * o, y: a.y + ddy * k + ddx / l * o }; };
    const bc0 = { x: Bx - P(700), y: ground - P(1150) }, bc1 = along(Pb, E, 0.45, -side * P(260));
    cyl(bc0, { x: (bc0.x + bc1.x) / 2, y: (bc0.y + bc1.y) / 2 }, P(190), GR); cyl({ x: (bc0.x + bc1.x) / 2, y: (bc0.y + bc1.y) / 2 }, bc1, P(95), '#c9ccce');
    thick(Pb, E, P(230), P(170), Y, -side * P(420));
    thick(Pb, E, P(60), P(40), 'rgba(255,255,255,.18)', -side * P(420));
    const sc0 = along(Pb, E, 0.62, -side * P(330)), sc1 = along(E, H, -0.18, -side * P(150));
    cyl(sc0, { x: (sc0.x + sc1.x) / 2, y: (sc0.y + sc1.y) / 2 }, P(160), GR); cyl({ x: (sc0.x + sc1.x) / 2, y: (sc0.y + sc1.y) / 2 }, sc1, P(80), '#c9ccce');
    thick(along(E, H, -0.2, 0), H, P(150), P(110), YD, 0);
    // rotator, the two jaws of the grapple and the block in them
    ctx.save(); ctx.translate(H.x, H.y); ctx.scale(1 / sim.mmpx, 1 / sim.mmpx);
    ctx.fillStyle = '#2b2d30'; ctx.fillRect(-120, 0, 240, 420); ctx.fillStyle = GR; ctx.fillRect(-330, 380, 660, 170);
    block(0, 1250, 1250, 900, col, 3);
    for (const d of [-1, 1]) { ctx.fillStyle = d < 0 ? '#8c6409' : YD; ctx.beginPath(); ctx.moveTo(d * 120, 500); ctx.lineTo(d * 330, 480); ctx.lineTo(d * 860, 1000); ctx.lineTo(d * 760, 1560); ctx.lineTo(d * 330, 1760); ctx.lineTo(d * 620, 1440); ctx.lineTo(d * 640, 1080); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(30,20,4,.55)'; ctx.lineWidth = 30; ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#2a2a2a'; for (const q of [Pb, E]) { ctx.beginPath(); ctx.arc(q.x, q.y, P(90), 0, TAU); ctx.fill(); }
  }

  // ---------- frame ----------
  // The layers are built in groups, each with its own key, so a zoom step does not repaint the sky and an
  // upgrade does not repaint the quarry face. save.up is compared as a string at most 4 times a second.
  // A machine layer is a full 720×1280 picture: its pixel count is capped (~4 Mpx, ~16 MB) so a big iPad
  // zoomed in does not hold two 28 MB canvases; old canvases are emptied (width 0) before new ones are made.
  const LAYER_PX = 4e6, kCap = Math.sqrt(LAYER_PX / (W * WH)), kMax = () => Look.on ? Math.min(kCap, 1.7) : kCap;   // (New: ~2.7 Mpx a layer, a little softer when zoomed far in, but much less to hold and move)
  let layerFor = '', upStr = '', upObj = null, upT = 0, layerGen = 0;
  const drop = (c) => { if (c) { c.width = 0; if (c.parts) { for (const p of c.parts) p.c.width = 0; c.parts = null; } } };
  // a two-entry cache of built canvases (least recently used is emptied when a third is made; the one in use,
  // if given, is never emptied)
  const faceC = new Map(), gravC = new Map();
  function keep(m, k, build, inUse) {
    let c = m.get(k);
    if (c) { m.delete(k); m.set(k, c); return c; }
    c = build(); m.set(k, c);
    for (const k0 of [...m.keys()]) { if (m.size <= 2) break; if (k0 !== k && m.get(k0) !== inUse) { drop(m.get(k0)); m.delete(k0); } }
    return c;
  }
  // ---------- painting in idle time ----------
  // The sky, the quarry face, the yard tile and the stockpile tiles of the next shift cost ~0.5 s on a fast
  // phone (seconds on a slow one) in the first frame of the shift. While the office shows they are painted in
  // small slices when the phone is idle; whatever is not finished when the shift starts is finished then.
  const jobs = new Map(); let jobT = 0, preSky = null;
  const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 250 }) : setTimeout(() => f(null), 30));
  // make the browser raster what was drawn on a canvas now, not when it is first drawn on the screen
  function settle(c) { try { if (window.createImageBitmap) createImageBitmap(c, 0, 0, 1, 1).then(b => b.close && b.close(), () => {}); else c.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { /* ignore */ } }
  function addJob(key, gen, done) { if (jobs.has(key)) return; jobs.set(key, { gen, done }); if (!jobT) jobT = idle(pump); }
  function finishJob(key) { const j = jobs.get(key); if (!j) return; jobs.delete(key); j.done(drain(j.gen)); }
  function work(left) { while (jobs.size && left()) { const [key, j] = jobs.entries().next().value, r = j.gen.next(); if (r.done) { jobs.delete(key); j.done(r.value); } } }
  function pump(dl) {
    jobT = 0; const t0 = performance.now(); work(() => dl && dl.timeRemaining ? dl.timeRemaining() > 1 : performance.now() - t0 < 8);
    if (jobs.size) jobT = idle(pump);
  }
  // and a little in every picture, so what a running game waits for (the weather of a new day, a stockpile's new colour) gets done
  const JOB_MS = 4; function workNow() { if (!jobs.size) return; const t0 = performance.now(); work(() => performance.now() - t0 < JOB_MS); note('himmel, fjell eller maskinlag', 0, performance.now() - t0); }
  function* skyGen(save, weather, k) {
    const bg = Look.on ? (h) => Look.skyGen(save, weather, h, k / 2) : function* (h) { return buildBg(save, weather, h, k / 2); };
    const a = yield* bg(7.5); settle(a); yield; const b = yield* bg(14.5); settle(b); yield;
    const r = Look.on ? yield* Look.rangeGen(save, weather, k * 0.6) : buildRange(save, weather, lightAt(10, weather), k * 0.6); settle(r);
    return { bgA: a, bgB: b, range: r };
  }
  // (New: the sky and the hills are soft, so they are kept when only the resolution changes)
  const skyKeyOf = (save, weather) => [Look.on ? '' : RS, H, save ? save.day : 0, weather.kind, save && save.quarry || 0, Look.tag].join('|');
  const faceKeyOf = (save, weather) => [save ? save.seed % 1000 : '', save ? JSON.stringify(Career.deposit(save)) : '', !!(weather && weather.wet > 0.5), weather.kind === 'snow' || weather.kind === 'frost', Look.on ? 'N' + weather.kind : ''].join('|');
  const gravKeyOf = (weather) => [!!(weather && weather.wet > 0.5), weather.kind === 'snow', Look.tag].join('|');
  // the stockpiles of a shift start grey (nothing crushed yet) and turn the colour of the rock being crushed
  function prewarm(save, weather) {
    if (!save || !weather || typeof document === 'undefined') return;
    const skyK = skyKeyOf(save, weather), faceK = faceKeyOf(save, weather), gravK = gravKeyOf(weather), wet = weather.wet > 0.5;
    if (layers.skyKey !== skyK && !(preSky && preSky.key === skyK)) {
      const k = RS; addJob('sky|' + skyK, skyGen(save, weather, k), (o) => { if (preSky && preSky.key !== skyK) { drop(preSky.bgA); drop(preSky.bgB); drop(preSky.range); } preSky = Object.assign({ key: skyK }, o); });
    }
    if (!faceC.has(faceK)) addJob('face|' + faceK, faceGen(save, weather), (c) => { settle(c); keep(faceC, faceK, () => c, layers.face); });
    if (!gravC.has(gravK)) addJob('grav|' + gravK, gravelGen(weather), (c) => { settle(c); keep(gravC, gravK, () => c, layers.gravel); });
    if (Look.on && !warmed) { warmed = true; addJob('warm', warmGen(), () => {}); }
    const up = save.up || {}, sz = up.sikt && !save.bypass ? [63, 90, 120] : [4, 22, Math.round((save.css || 80) * 1.45)];
    const dep = Career.deposit(save); let t = 0, c = [0, 0, 0];
    for (const key in dep) { const m = MATS[key]; if (!m || m.steel || m.soil) continue; const w = dep[key], col = mixc(m.base, m.fresh, 0.55); c = c.map((v, i) => v + col[i] * w); t += w; }
    const cols = [[160, 156, 148]]; if (t > 0) cols.push(c.map(v => v / t));
    const tiles = cols.map(col => [sz, col, false]); if (up.scalper) tiles.push([[1, 6, 50], [118, 98, 74], true]);
    for (const [z, col0, soil] of tiles) {
      let col = wet ? mixc(col0, [38, 36, 34], 0.3) : col0; col = col.map(v => Math.round(v / 4) * 4);
      const ck = aggKey(z, col, soil); if (!aggTiles.has(ck)) addJob('agg|' + ck, aggGen(z, col, soil), (tile) => { for (const m of tile.mips) settle(m); });
    }
  }
  // small pictures New makes once (dust wisps, grain): in idle time, not in the first picture that needs them
  function* warmGen() { for (let i = 0; i < 4; i++) { LookM.puff(i); yield; } LookM.grain(); }
  let warmed = false;
  let lookNew = false;   // the look was just switched: all stones are repainted at once, also behind the pause menu
  // New: a zoom step paints the machine's layers one a frame on new canvases, then changes over
  let mq = null, mFor = '';
  const machBase = (sim, save) => [sim.tier.id, sim.tier.paint[0].join(','), save && save.cos && save.cos.decalOn ? 'd' + save.company : '', sim.up.vfd ? 'v' : '', sim.up.autogrease ? 'g' : '', I18N.paint, Look.tag, Look.on && sim.up.mobile ? 'm' : ''].join('|');
  let nqB = '', nqT = 0;
  function nextQ(sim, save, qk) {
    if (QK === qk && !mq) return false;
    const b = machBase(sim, save); if (QK === qk || mFor !== b) { if (mq) { mq.gen.return(); mq = null; } return false; }
    const k = Math.min(qk, kMax()); if (Math.min(QK, kMax()) === k) return false;
    if (!mq || mq.qk !== qk || mq.b !== b) { if (mq) mq.gen.return(); const o = {}; mq = { qk, b, o, gen: machGen(sim, k, o) }; }
    if (!mq.gen.next().done) { for (const n of ['back', 'front', 'ext']) if (mq.o[n] && mq.o[n].width && !mq.o[n].out) { mq.o[n].out = true; flush(mq.o[n]); } return true; }
    drop(layers.back); drop(layers.front); drop(layers.ext); Object.assign(layers, mq.o); layers.k = k; layers.machKey = [k, b].join('|'); mq = null; return false;
  }
  function* machGen(sim, k, o) {
    let ok = false; try { o.back = yield* machineBack(sim, k); flush(o.back); yield; o.front = yield* machineFront(sim, k); yield; o.ext = yield* extGen(sim, k); yield; ok = true; } finally { if (!ok) { drop(o.back); drop(o.front); drop(o.ext); } }
  }
  function buildExt(sim, k) { return drain(extGen(sim, k)); }
  function* extGen(sim, k) { const G = Machine.G, c = off(420 * k, (G.BOT + 50 - 242) * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -690 * k, -252 * k); if (Look.on) for (const it = LookM.frameGen(g, sim); !it.next().done;) { flush(c); yield; } else painted(g, [[700, 262], [1100, 262], [1100, G.BOT + 50], [700, G.BOT + 50]], sim.tier.paint[0], 0.85, sim.tier.rust); return c; }
  function ensureLayers(sim, save, weather, dt) {
    // detail follows the zoom once the pinch has settled
    if (cam.zT > 0) cam.zT -= dt; else cam.zSettled = camFor(sim).Z;
    const zq = Look.on ? (cam.zSettled > 1.05 ? 1.5 : cam.zSettled > 0.76 ? 1 : 0.75) : clamp(Math.ceil(cam.zSettled * 4) / 4, 0.75, 1.5);
    if (layers.back && nextQ(sim, save, RS * zq)) { /* the next step of detail is being painted: the old one until then */ } else QK = RS * zq;
    // (the keys are texts: put together a few times a second, or when something they hold is another one)
    const up = save && save.up; upT -= dt;
    const quick = upT > 0 && up === upObj && lkW === weather && lkK === weather.kind && lkS === save && lkR === RS && lkH === H && lkQ === QK && lkT === Look.tag && lkM === sim && lastKey; if (quick) return;
    if (up !== upObj || upT <= 0) { upStr = up ? JSON.stringify(up) : ''; upObj = up; upT = 0.25; } lkW = weather; lkK = weather.kind; lkS = save; lkR = RS; lkH = H; lkQ = QK; lkT = Look.tag; lkM = sim;
    // The surroundings of another day or weather cost ~0.5 s on a fast phone (seconds on an old one). What was not painted while the
    // office showed is painted now, a little in each picture, and the old surroundings stay until then (wait)
    const wait = layers.tag === Look.tag && !!layers.bgA; let skyK = skyKeyOf(save, weather), faceK = faceKeyOf(save, weather), gravK = gravKeyOf(weather), late = false;
    if (wait && layers.skyKey !== skyK && !(preSky && preSky.key === skyK)) { prewarm(save, weather); late = true; skyK = layers.skyKey; }
    if (wait && layers.faceKey !== faceK && !faceC.has(faceK)) { if (!late) prewarm(save, weather); late = true; faceK = layers.faceKey; }
    if (wait && layers.gravKey !== gravK && !gravC.has(gravK)) { if (!late) prewarm(save, weather); late = true; gravK = layers.gravKey; }
    const machK = [Math.min(QK, kMax()), machBase(sim, save)].join('|');   // paint and decal: Shop, Looks
    const key = [skyK, faceK, gravK, machK, save ? Object.keys(save.stock || {}).length : 0, upStr].join('|');
    if (late) upT = 0;
    if (key === lastKey) return;
    lastKey = key; const lg = [skyK, faceK, gravK, machBase(sim, save), upStr, RS].join('|'); if (lg !== layerFor) layerGen++; layerFor = lg; layers.tag = Look.tag;   // (more or less detail does not make the surroundings old)
    if (layers.skyKey !== skyK) {
      if (layers.skyKey === 'plant') stashSky(); else { drop(layers.bgA); drop(layers.bgB); drop(layers.range); }
      finishJob('sky|' + skyK);   // painted (or begun) while the office showed?
      if (!(preSky && preSky.key === skyK)) preSky = Object.assign({ key: skyK }, drain(skyGen(save, weather, RS)));   // (the range is drawn at most at 0.6 × RS: half-size far scene, ≤ 1.2 scale)
      layers.bgA = preSky.bgA; layers.bgB = preSky.bgB; layers.range = preSky.range; preSky = null; layers.skyKey = skyK;
    }
    if (layers.faceKey !== faceK) { finishJob('face|' + faceK); layers.face = keep(faceC, faceK, () => buildFace(save, weather), layers.face); layers.faceKey = faceK; }
    if (layers.gravKey !== gravK) { finishJob('grav|' + gravK); layers.gravel = keep(gravC, gravK, () => buildGravel(weather), layers.gravel); layers.gravKey = gravK; }
    if (layers.machKey !== machK) {
      const k = Math.min(QK, kMax());
      drop(layers.back); drop(layers.front); drop(layers.ext); layers.back = layers.front = layers.ext = null;
      layers.k = k; layers.back = buildMachineBack(sim, k); layers.front = buildMachineFront(sim, k);
      layers.ext = buildExt(sim, k);
      layers.machKey = machK; layers.rs = RS; mFor = machBase(sim, save);
    }
    // (rock sprites follow QK on their own: drawRock repaints a sprite whose scale is not QK)
  }
  let lkW = null, lkK = '', lkS = null, lkR = 0, lkH = 0, lkQ = 0, lkT = '', lkM = null;

  // The parts of the two machine layers that have anything on them, in world units (look_test.js checks that the rest is empty): the
  // clear pixels cost a graphics chip as much as the painted ones
  const CROP = [[[0, 220, 700, 1060]], [[0, 60, 160, 350], [460, 220, 260, 1060]]];
  // Each is cut out once and the big picture let go: what counts for the browser is the whole canvas, not the piece that is copied from it
  // (see MB_MAX in test/draw_calls_test.js). Seen close it is cut in lengths, and those outside the screen are not used
  function layerParts(c, i) {
    const k = layers.k, P = [], big = k > RS * 1.2; for (const [x, y, w, h] of CROP[i]) { const X = Math.floor(x * k), Y = Math.floor(y * k), u = Math.min(c.width - X, Math.ceil(w * k)), v = Math.min(c.height - Y, Math.ceil(h * k)), n = big ? Math.max(1, Math.round(h / 270)) : 1, s = Math.ceil(v / n);
      for (let j = 0; j < n; j++) { const y0 = Y + j * s, hh = Math.min(s + (j < n - 1 ? 2 : 0), Y + v - y0), q = off(u, hh); q.getContext('2d').drawImage(c, X, y0, u, hh, 0, 0, u, hh); P.push({ c: q, x: X, y: y0 }); } }
    if (!DEV()) c.width = c.height = 1; return P;
  }
  function putLayer(c, i) { if (!c.parts) c.parts = layerParts(c, i); const k = layers.k; for (const p of c.parts) { const y = p.y / k, x = p.x / k; if (y > seen.y1 || y + p.c.height / k < seen.y0 || x > seen.x1 || x + p.c.width / k < seen.x0) continue; ctx.drawImage(p.c, p.x, p.y); } }
  // for look_test.js (developer mode only): the share of painted pixels a layer has outside CROP
  function cropLeft() { return [layers.back, layers.front].map((c, i) => { const q = off(c.width, c.height), g = q.getContext('2d'), k = layers.k; g.drawImage(c, 0, 0); for (const [x, y, w, h] of CROP[i]) g.clearRect(x * k, y * k, w * k, h * k); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 2) n++; return n; }); }
  // what the camera sees, in world units: stones and piles outside it are not drawn (the truck is: its load gets its sprites on the way in) (battery)
  const seen = { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 };
  const hid = (x, y, r) => x + r < seen.x0 || x - r > seen.x1 || y + r < seen.y0 || y - r > seen.y1;
  let atStation = false;
  function frame(sim, save, weather, opt) {
    sprTier = sim.tier ? sim.tier.id : -1; freshPlates(sim);
    if (atStation) { atStation = false; lastKey = ''; upT = 0; if (jawQK) QK = jawQK; zoomRest(); sceneCam = null; sceneKey = ''; layerGen++; for (const n in planes) { drop(planes[n].c); delete planes[n]; } }   // back from another machine: its picture must not be pushed about under the jaw
    const dt = opt.dt || 0.016;
    view.weather = weather; view.hour = opt.hour ?? 9; view.month = save && save.day ? Career.month(save.day) : null;
    ensureLayers(sim, save, weather, dt);
    litBudget = 10; spriteBudget = lookNew ? 1e4 : 4; lookNew = false; lowQ = dpr < Math.min(2, window.devicePixelRatio || 1) - 0.01;
    const L = lightNow = lightAt(view.hour, weather);
    consumeFx(sim, L);
    sweepSprites(sim, dt);
    if (++frameNo % 60 === 0) sweepPiles();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const shake = opt.shake || 0;
    // background crossfade through the day
    // (sky, quarry and yard are one cached image, refreshed as the light changes and the camera moves)
    const sx = (Math.random() - .5) * shake * RS, sy = (Math.random() - .5) * shake * RS;
    const cam = camFor(sim); view.camZ = cam.Z;
    { const m = 24 / cam.Z; seen.x0 = -cam.ox / cam.Z - m; seen.x1 = (W - cam.ox) / cam.Z + m; seen.y0 = -cam.oy / cam.Z - m; seen.y1 = (H - cam.oy) / cam.Z + m; }
    base = true; baseF = frameNo; back = opt.back || 0; bz = RS * cam.Z; bx = cam.ox * RS + sx; by = cam.oy * RS + sy; wetNow = !!(weather && weather.wet > 0.5);
    const WT = () => ctx.setTransform(bz, 0, 0, bz, bx, by);   // world units
    workNow(); const lk = RS * cam.Z / layers.k;
    const LT = () => ctx.setTransform(lk, 0, 0, lk, cam.ox * RS + sx, cam.oy * RS + sy);             // cached world layers
    // surroundings at true scale (quarry floor, conveyor, catwalk, people's things) behind the machine
    const DB = DEV() && window.RC_DBG || RC_X;
    if (!DB.scene && !RC_X.scene) drawSceneCached(sim, weather, cam, sx, sy, L, dt);
    WT();
    if (YARD.live && !RC_X.yard) { YARD.live(sim, cam, L, opt.time || 0, opt); WT(); }
    drawTracks(sim);
    if (!DB.pile) drawStacker(sim, L);
    if (!RC_X.truck) prepLoad(sim, wetNow);   // (before the stones of the machine)
    { const o = sim.rocks.filter(b => b.rock.out); if (o.length) { prepSim(sim, L); for (const b of o) drawRock(b, L, weather); WT(); } }   // over the edge: down behind the flywheel
    drawBooth(sim, opt.time || 0); drawFlywheel(sim);
    drawPlatform(sim); drawMan(sim, opt.time || 0);
    LT();
    putLayer(layers.back, 0);
    WT();
    drawFeeder(sim, opt.time || 0, false);
    drawBelt(sim, opt.time || 0);
    drawToggle(sim);
    // rocks below the jaw first, then the chamber
    prepChunks(sim, L);
    ctx.save(); clipScreen(sim); drawRockShadows(sim, L);
    for (const b of sim.rocks) if (b.y > Machine.G.BOT && !b.rock.out) drawRock(b, L, weather);
    ctx.restore(); WT();
    // what has slipped in between the ridges is behind the swing jaw's teeth
    const big = sim.m.big, rocks = (f) => { for (const b of sim.rocks) if (b.y <= Machine.G.BOT && !b.rock.out && big(b) === f) drawRock(b, L, weather); };
    rocks(false); WT(); if (!DB.jaw) drawPitman(sim, L);
    rocks(true);
    ctx.save(); WT(); clipScreen(sim); drawParts(sim, L); ctx.restore(); WT(); if (signs.length) { unspot(); for (const a of signs) sign(...a); signs.length = 0; }
    WT();
    drawFixedJaw(sim, L);
    LT();
    putLayer(layers.front, 1);
    WT();
    if (Look.on && seen.x0 < 130) sprite('lip', QK, -44, 146, 128, 316, () => LookM.lip(ctx, [[-40, 150], [0, 150], [124, 288], [96, 312], [-40, 312]]));   // (the cached layer starts at x 0 and cut it off)
    drawFeeder(sim, opt.time || 0, true);
    drawMagnet(sim, opt.time || 0);
    drawFxBack(L);
    drawTools(sim, opt);
    void drawWorker;   // the operator is not drawn: only his tools
    if (!DB.truck && !RC_X.truck) drawTruck(sim, weather);
    drawFxFront(L, dt);
    ctx.setTransform(RS, 0, 0, RS, 0, 0);
    drawWeather(weather, dt, dryIn(sim, cam));
    // grade: warm/cool tint and a soft vignette
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // by day the 5 % tint is baked into the vignette (one full-screen pass instead of two); the light
    // colour drifts slowly, so it is rounded and the vignette repainted only when it changes.
    // At night the tint has to go under the dark veil, so it stays a pass of its own.
    const night = L.dark > 0.01, tq = Look.on ? 9 : 3, tc = L.col.map(v => Math.round(v / tq) * tq);
    if (night) { ctx.fillStyle = rgb(L.col, 0.05); ctx.fillRect(0, 0, cv.width, cv.height); drawDark(sim, cam, L.dark); }
    const vk = 'q' + cv.width + 'x' + cv.height + (night ? '' : '|' + tc.join(',')) + Look.tag;
    if (!layers.vig || layers.vigK !== vk) {
      // (as soft as it is, a quarter of the size is enough: it is painted anew whenever the colour of the light has moved a little)
      const w = Math.ceil(cv.width / 4), h = Math.ceil(cv.height / 4), v = layers.vig && layers.vig.width === w && layers.vig.height === h ? layers.vig : (drop(layers.vig), off(w, h)), g = v.getContext('2d'); note('vignett', w * h / 1e6);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
      if (!night) { g.fillStyle = rgb(tc, 0.05); g.fillRect(0, 0, w, h); }
      const rg = g.createRadialGradient(w / 2, h * 0.45, h * 0.3, w / 2, h * 0.5, h * 0.78); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, Look.on ? 'rgba(10,12,24,0.32)' : 'rgba(0,0,0,0.42)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
      layers.vig = v; layers.vigK = vk;
    }
    ctx.drawImage(layers.vig, 0, 0, cv.width, cv.height);
    if (night && YARD.lamps) { WT(); YARD.lamps(sim, opt); }
    drawScaleBar(sim, cam); jawQK = QK;
  }
  const zoomRest = () => { cam.zT = 0; };
  let jawQK = 0;   // the detail the jaw's pictures have (another machine has its own)
  // night: a blue-black veil over everything; with floodlight masts the hopper and the belt stay lit
  const LAMPS = [{ x: -560, y: -620, ax: 230, ay: 320 }, { x: 1080, y: -520, ax: 620, ay: 380 }];
  function lampPos(sim, i) { const l = LAMPS[i]; return i === 1 ? { x: Machine.G.FEED.x0 + 560, y: l.y, ax: l.ax, ay: l.ay } : l; }
  // the veil is repainted only when the camera moves or the darkness changes by 0.02
  let darkC = null, darkK = '';
  function drawDark(sim, cam, dk) {
    dk = Math.round(dk * 50) / 50;
    const lit = sim.up && sim.up.lights;
    const key = [Look.tag, cv.width, cv.height, cam.Z.toFixed(4), cam.ox.toFixed(1), cam.oy.toFixed(1), dk, lit ? 1 : 0, Machine.G.FEED.x0].join('|');
    const dw = Math.ceil(cv.width / 4), dh = Math.ceil(cv.height / 4); if (!darkC || darkC.width !== dw || darkC.height !== dh) { drop(darkC); darkC = off(dw, dh); darkK = ''; }   // (soft: a quarter of the size)
    if (key !== darkK) { darkK = key; paintDark(sim, cam, dk, lit); }
    drawDarkTop(sim, cam, dk, lit);
  }
  function paintDark(sim, cam, dk, lit) {
    const g = darkC.getContext('2d'); note('natt', darkC.width * darkC.height / 1e6);
    g.setTransform(0.25, 0, 0, 0.25, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = `rgba(8,12,28,${(lit ? 0.62 : 0.6) * dk * (Look.on ? 0.8 : 1)})`; g.fillRect(0, 0, cv.width, cv.height);
    const toS = (x, y) => ({ x: (cam.ox + x * cam.Z) * RS, y: (cam.oy + y * cam.Z) * RS });
    if (lit) {
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < LAMPS.length; i++) {
        const l = lampPos(sim, i), a = toS(l.ax, l.ay), R = 1050 * cam.Z * RS;
        const rg = g.createRadialGradient(a.x, a.y, 0, a.x, a.y, R); rg.addColorStop(0, 'rgba(0,0,0,0.98)'); rg.addColorStop(0.55, 'rgba(0,0,0,0.75)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(a.x - R, a.y - R, R * 2, R * 2);
      }
    } else {
      // the crusher's own work lights: a pool over the mouth and the chamber, so you can still see what you do
      g.globalCompositeOperation = 'destination-out';
      const a = toS(380, 520), R = 820 * cam.Z * RS;
      const rg = g.createRadialGradient(a.x, a.y, 0, a.x, a.y, R); rg.addColorStop(0, 'rgba(0,0,0,0.72)'); rg.addColorStop(0.5, 'rgba(0,0,0,0.5)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(a.x - R, a.y - R, R * 2, R * 2);
    }
    g.globalCompositeOperation = 'source-over';
  }
  function drawDarkTop(sim, cam, dk, lit) {
    const toS = (x, y) => ({ x: (cam.ox + x * cam.Z) * RS, y: (cam.oy + y * cam.Z) * RS });
    ctx.drawImage(darkC, 0, 0, darkC.width * 4, darkC.height * 4);
    // the lamps themselves: warm glow and a beam cone
    if (lit) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < LAMPS.length; i++) {
        const l = lampPos(sim, i), h = toS(l.x, l.y), a = toS(l.ax, l.ay);
        const beam = ctx.createLinearGradient(h.x, h.y, a.x, a.y); beam.addColorStop(0, `rgba(255,236,190,${0.16 * dk})`); beam.addColorStop(1, 'rgba(255,236,190,0)');
        const dx = a.x - h.x, dy = a.y - h.y, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, w = len * 0.55;
        ctx.fillStyle = beam; if (Look.on) ctx.globalAlpha = 0.16;
        for (let q = Look.on ? 5 : 1; q > 0; q--) { const w2 = Look.on ? w * q / 5 : w; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(a.x + nx * w2, a.y + ny * w2); ctx.lineTo(a.x - nx * w2, a.y - ny * w2); ctx.closePath(); ctx.fill(); }   // (New: a soft edge)
        ctx.globalAlpha = 1;
        const gl = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 26 * RS * cam.Z); gl.addColorStop(0, `rgba(255,250,230,${0.9 * dk})`); gl.addColorStop(1, 'rgba(255,250,230,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(h.x, h.y, 26 * RS * cam.Z, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }
  // a scale bar in the corner that follows the zoom
  function drawScaleBar(sim, cam) {
    if (PAN.clean) return;   // the simulator view
    const perM = 1000 / sim.mmpx * cam.Z;              // screen units per metre
    let m = 0.5; for (const c of [0.5, 1, 2, 5, 10, 20, 50]) { m = c; if (c * perM >= 70) break; }
    const len = m * perM, y = H - 168 - SB - (PAN.row ? 206 : 0);   // over the gauges when they stand in a row
    ctx.setTransform(RS, 0, 0, RS, 0, 0);
    // the label stays at least 13 CSS px on a phone (the board is drawn at RS / dpr CSS px per unit)
    const fs = Math.max(17, 13 * dpr / RS), lab = m < 1 ? (m * 100) + ' cm' : m + ' m';
    ctx.font = `700 ${fs}px "Barlow Condensed", sans-serif`;
    const bw = Math.max(len, ctx.measureText(lab).width), x = PAN.left && !PAN.row ? 698 - bw : 22;
    ctx.fillStyle = 'rgba(14,15,17,.55)'; ctx.fillRect(x - 8, y - 12 - fs, bw + 16, fs + 22);
    ctx.fillStyle = '#f1ece2'; ctx.fillRect(x, y, len, 4);
    const half = len / 2; ctx.fillStyle = '#14161a'; ctx.fillRect(x + half, y, half, 4);
    ctx.fillStyle = '#f1ece2'; ctx.fillRect(x, y - 6, 2, 14); ctx.fillRect(x + len - 2, y - 6, 2, 14);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(lab, x, y - 9);
  }

  // ---------- moving machine parts ----------
  function drawFlywheel(sim) {
    const M = sim.m, G = Machine.G, R = clamp(500 / sim.mmpx, 260, 470), th = M.theta - (M.w || 0) * back;
    const cx = G.E0.x, cy = G.E0.y;
    if (Look.on) { const low = cy + R > 690; if (low) { ctx.save(); ctx.beginPath(); ctx.rect(cx - R - 5, cy - R - 5, R * 2 + 10, 695 - cy + R); ctx.clip(); } Look.flywheel(ctx, sim, R, cx, cy, Math.min(QK, 1.5), th); if (low) ctx.restore(); } else {   // (a big wheel runs down behind the foundation)
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(th); bake('fly', sim.tier.paint[0].join() + '|' + R, -R - 4, -R - 4, R + 4, R + 4, () => flywheelArt(sim.tier.paint[0], R)); ctx.restore();
    }
    // belts running down-left to the motor
    ctx.strokeStyle = '#121212'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(cx - R * 0.98, cy + 40); ctx.lineTo(28, 905); ctx.stroke();
    ctx.setLineDash([14, 18]); ctx.lineDashOffset = -th * R * 0.95; ctx.strokeStyle = '#2c2c2c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - R * 0.98, cy + 40); ctx.lineTo(28, 905); ctx.stroke(); ctx.setLineDash([]);
  }
  function flywheelArt(paint, R) {
    ctx.fillStyle = rgb(mixc(paint, [0, 0, 0], 0.15)); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.arc(0, 0, R * 0.84, 0, TAU, true); ctx.fill();
    // V-belt grooves on the rim
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(0, 0, R * (0.9 + k * 0.025), 0, TAU); ctx.stroke(); }
    ctx.fillStyle = rgb(mixc(paint, [0, 0, 0], 0.3));
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(i * TAU / 6); ctx.beginPath(); ctx.moveTo(R * 0.12, -14); ctx.lineTo(R * 0.86, -26); ctx.lineTo(R * 0.86, 26); ctx.lineTo(R * 0.12, 14); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#26282b'; ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8b13a'; ctx.fillRect(R * 0.7, -6, R * 0.14, 12);   // paint mark to see it turn
    ctx.fillStyle = 'rgba(30,26,22,0.18)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();   // dimming so the machine in front reads
  }
  // The jaws are drawn once into sprites (rebuilt only when the teeth wear to a new shape or the
  // zoom detail changes) and then just placed each frame: the gradients, clips and patterns of
  // every tooth are far too costly to redo 60 times a second on a phone.
  const jawSpr = {}; let sprFrame = -1; const wearOnly = (a, b) => { const x = a.split('|'), y = b.split('|'); return x.length >= 3 && x.length === y.length && x[0] === y[0] && x[1] === y[1]; };
  let sprTier = -1;
  // new or turned plates since the last shift: the picture of the old ones goes at once. They stood there for a second and a half while the new ones were painted bit by bit (Ørjan 1.1.2027)
  let plateSim = null, plateW = null;
  function freshPlates(sim) {
    if (sim === plateSim || sim.isPlant || !sim.save || !sim.save.wearM) return; const w = sim.save.wearM.concat(sim.save.wearF || []), o = plateW; plateSim = sim; plateW = w.slice();
    if (!o || o.length !== w.length || w.every((v, i) => Math.abs(v - o[i]) < 0.1)) return;
    for (const id in jawSpr) { const S = jawSpr[id]; drop(S.c); drop(S.spare); if (S.job) drop(S.job.c); delete jawSpr[id]; }
  }
  function sprite(id, key, x0, y0, x1, y1, draw) {
    key += Look.tag;
    let S = jawSpr[id]; if (S && S.tier !== sprTier) { drop(S.c); drop(S.spare); if (S.job) drop(S.job.c); delete jawSpr[id]; S = null; }   // (another jaw than the one in the picture: never the last one's colours)
    // Another key (worn teeth, another zoom step): the new picture is painted behind the old one, a part of it a picture, and worn
    // teeth at most every 12 s. The very first one at once
    const k = Look.on ? Math.min(kMax(), QK) : QK, fin = (c) => { if (Look.on) Look.finish(c, k, { light: 0, rimA: 0.35 }); };
    if (S && S.key !== key && S.look === Look.on) {
      if (!(S.qk === QK && wearOnly(S.key, key) && frameNo - S.at < 720) && sprFrame !== frameNo && room(TILE_PX * 2)) {
        sprFrame = frameNo; spend(TILE_PX * (Look.on ? 3.3 : 2)); if (!S.job || S.job.key !== key) { const w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k), o = S.job ? S.job.c : S.spare; S.job = { key, w, h, i: 0, c: o && o.width === w && o.height === h ? o : (drop(o), off(w, h)) }; S.spare = null; }
        const J = S.job, done = tileStep(J, k, x0, y0, draw, fin); ctx.drawImage(J.c, 0, 0, 1, 1, S.x0 + S.w / 2, S.y0 + S.h / 2, 0.5, 0.5);   // (used once, so that it is rastered now; the old picture covers it)
        if (done) S = jawSpr[id] = { key, c: J.c, spare: S.c, x0, y0, w: x1 - x0, h: y1 - y0, look: Look.on, qk: QK, at: frameNo, tier: sprTier };
      }
    } else if (!S || S.key !== key) {
      const c = off((x1 - x0) * k, (y1 - y0) * k), g = c.getContext('2d'); note('maskindel ' + id, c.width * c.height / 1e6);
      g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      const keep = ctx; ctx = g; try { draw(); } finally { ctx = keep; } fin(c);
      if (S) { drop(S.c); drop(S.spare); if (S.job) drop(S.job.c); } S = jawSpr[id] = { key, c, x0, y0, w: x1 - x0, h: y1 - y0, look: Look.on, qk: QK, at: frameNo, tier: sprTier }; if (DEV()) window.__sprN = (window.__sprN || 0) + 1;
    }
    ctx.drawImage(S.c, S.x0, S.y0, S.w, S.h);
  }
  // paints the next part (some 0.1 Mpx) of a picture: on a small canvas, and from there onto J.c, which nobody looks at yet. draw
  // draws the whole of it on ctx, in units; k: pixels per unit; fin: what is done to the finished pixels (it may look TM of them away)
  const TM = 14; let TILE_PX = 1.1e5; let tileC = null;
  function tileStep(J, k, x0, y0, draw, fin) {
    TILE_PX = Look.on ? 0.75e5 : 1.1e5; if (!J.th) J.th = Math.max(24, Math.floor(TILE_PX / J.w));   // (New: its lit edges are three more copies)
    const th = J.th, y = J.i * th, h = Math.min(th, J.h - y); if (!tileC || tileC.width !== J.w || tileC.height !== th + TM * 2) { drop(tileC); tileC = off(J.w, th + TM * 2); }
    const t = tileC.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0); t.globalAlpha = 1; t.clearRect(0, 0, tileC.width, tileC.height); t.setTransform(k, 0, 0, k, -x0 * k, -y0 * k - y + TM);
    const keep = ctx; ctx = t; try { draw(); } finally { ctx = keep; } if (fin) fin(tileC);
    const g = J.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, y, J.w, h); g.drawImage(tileC, 0, TM, J.w, h, 0, y, J.w, h); note('del av bilde', J.w * h / 1e6); J.i++; return y + h >= J.h;
  }
  // A part that does not change is painted once per zoom step and then placed (dx, dy: shaken or moved). Unlike sprite() nothing is
  // added to it. px: the most pixels it may take. At most one is repainted a frame because of the zoom, the others are stretched until then
  const bakes = {}; let bakeFrame = -1; const FULL = { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 };
  function bake(id, key, x0, y0, x1, y1, draw, dx = 0, dy = 0, px = 1.6e6) {
    id += Look.tag; let S = bakes[id]; const k = Math.min(QK, Math.sqrt(px / ((x1 - x0) * (y1 - y0))));
    if (!S || S.key !== key || (S.k !== k && bakeFrame !== frameNo)) {
      if (RC_X.log) note('fast del ' + id, (x1 - x0) * k * (y1 - y0) * k / 1e6);
      if (S && S.key === key) bakeFrame = frameNo; const w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k), c = S && S.c.width === w && S.c.height === h ? S.c : (S && drop(S.c), off(w, h)), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      const keep = ctx, see = Object.assign({}, seen); Object.assign(seen, FULL); ctx = g; try { draw(); } finally { ctx = keep; Object.assign(seen, see); }
      S = bakes[id] = { key, k, c, x0, y0, w: w / k, h: h / k, P: null };
      if (w > 900) {   // a long one is cut in pieces, so only those on the screen are used (each picture may use so many Mpx of others and no more)
        const n = Math.ceil(w / 512), s = Math.ceil(w / n); S.P = []; for (let i = 0; i < n; i++) { const X = i * s, u = Math.min(s + (i < n - 1 ? 2 : 0), w - X), q = off(u, h); q.getContext('2d').drawImage(c, X, 0, u, h, 0, 0, u, h); S.P.push({ c: q, x: X / k, w: u / k }); } drop(c); c.parts = S.P;
      }
    }
    if (S.P) { for (const p of S.P) { const x = S.x0 + dx + p.x; if (x < seen.x1 && x + p.w > seen.x0) ctx.drawImage(p.c, x, S.y0 + dy, p.w, S.h); } return; }
    ctx.drawImage(S.c, S.x0 + dx, S.y0 + dy, S.w, S.h);
  }
  function drawPitman(sim, L) {
    const M = sim.m, p = M.pit;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of p.shapes) for (const q of s.art || s.lv) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    x0 = Math.min(x0, -50) - 12; y0 = Math.min(y0, -50) - 12; x1 = Math.max(x1, 50) + 12; y1 = Math.max(y1, 50) + 12;
    const key = QK + '|' + sim.tier.id + (Look.on ? sim.tier.paint[0] : '') + '|' + M.teethM.map(t => t._k).join(',');
    ctx.save(); ctx.translate(p.x - p.vx * back, p.y - p.vy * back); ctx.rotate(p.a - p.w * back);
    sprite('pit', key, x0, y0, x1, y1, () => drawPitmanArt(sim, L));
    ctx.restore();
  }
  function drawPitmanArt(sim, L) {
    const M = sim.m, p = M.pit, T = sim.tier;
    if (Look.on) { LookM.pitman(ctx, M, T, sim.save.wearM); return; }
    // casting body
    for (const s of p.shapes) {
      if (!s.user || !s.user.body) continue;
      ctx.beginPath(); s.lv.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
      ctx.fillStyle = steelFill(ctx, T.paint[0], -60, -60, 300, 800, 1); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = pat('noise'); ctx.fill(); if (T.rust > 0.05) { ctx.globalAlpha = T.rust * 1.5; ctx.fillStyle = pat('rust'); ctx.fill(); ctx.globalAlpha = 1; }
      // ribs
      ctx.strokeStyle = rgb(T.paint[1], 0.9); ctx.lineWidth = 8;
      for (let k = 1; k <= 4; k++) { const f = k / 5; ctx.beginPath(); ctx.moveTo(M.Ft.x + (M.Fb.x - M.Ft.x) * f - 30, M.Ft.y + (M.Fb.y - M.Ft.y) * f); ctx.lineTo(-70 + 150 * f, 40 + 300 * f); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.stroke();
    }
    // eccentric bearing housing
    ctx.fillStyle = '#2a2c2f'; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4c5055'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bolt(ctx, Math.cos(a) * 40, Math.sin(a) * 40, 3.5); }
    // manganese plate base and teeth
    const base = p.shapes.find(s => s.user && s.user.base);
    if (base) {
      ctx.beginPath(); base.lv.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
      ctx.fillStyle = steelFill(ctx, [74, 74, 72], 0, 0, 40, 800, 1); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      for (let k = 1; k < 5; k++) { const f = k / 5; bolt(ctx, M.Ft.x + (M.Fb.x - M.Ft.x) * f - M.fn.x * 18, M.Ft.y + (M.Fb.y - M.Ft.y) * f - M.fn.y * 18, 4); }
    }
    drawTeeth(M.teethM, sim.save.wearM, L);
  }
  // Manganese teeth: dark cast steel when new; the crushing faces polish to bright, scored metal as they
  // wear and the corners round off; rock dust packs into the valleys between the teeth
  function drawTeeth(teeth, wear, L) {
    const lerpP = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    // packed dust first, behind the teeth
    ctx.fillStyle = 'rgba(158,152,140,.55)';
    for (let i = 0; i + 1 < teeth.length; i++) {
      const A = teeth[i].art, B = teeth[i + 1].art;
      const p1 = lerpP(A[3], A[2], 0.45), p2 = lerpP(B[0], B[1], 0.45);
      ctx.beginPath(); ctx.moveTo(A[3].x, A[3].y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(B[0].x, B[0].y); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < teeth.length; i++) {
      const s = teeth[i], w = clamp(wear ? wear[i] : 0, 0, 1.4), v = s.art;
      // rounded corners grow with wear
      const rc = 0.12 + 0.55 * Math.min(1, w);
      const c1a = lerpP(v[1], v[0], rc * 0.6), c1b = lerpP(v[1], v[2], rc * 0.5), c2a = lerpP(v[2], v[1], rc * 0.5), c2b = lerpP(v[2], v[3], rc * 0.6);
      const path = () => { ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y); ctx.lineTo(c1a.x, c1a.y); ctx.quadraticCurveTo(v[1].x, v[1].y, c1b.x, c1b.y); ctx.lineTo(c2a.x, c2a.y); ctx.quadraticCurveTo(v[2].x, v[2].y, c2b.x, c2b.y); ctx.lineTo(v[3].x, v[3].y); ctx.closePath(); };
      path();
      const mb = lerpP(v[0], v[3], 0.5), mt = lerpP(v[1], v[2], 0.5);
      const gr = ctx.createLinearGradient(mb.x, mb.y, mt.x, mt.y);
      gr.addColorStop(0, '#2e2c29'); gr.addColorStop(0.6, '#4a4741'); gr.addColorStop(1, w > 0.05 ? '#6e6b64' : '#55524b');
      ctx.fillStyle = gr; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = pat('noise'); ctx.fill();
      if (w > 0.04) {
        // polished crushing face: bright at the tip, fading towards the root
        const pg = ctx.createLinearGradient(mt.x, mt.y, mb.x, mb.y), a = Math.min(0.85, w * 1.2);
        pg.addColorStop(0, `rgba(214,212,204,${a})`); pg.addColorStop(0.18 + w * 0.3, `rgba(170,168,160,${a * 0.5})`); pg.addColorStop(1, 'rgba(150,148,140,0)');
        ctx.fillStyle = pg; ctx.fill();
        // scoring along the stroke
        ctx.strokeStyle = `rgba(250,248,240,${0.12 + w * 0.25})`; ctx.lineWidth = 0.8;
        for (let k = 0; k < 4; k++) { const t = 0.15 + ((i * 7 + k * 3) % 10) / 12, q0 = lerpP(lerpP(v[0], v[1], 0.4 + 0.6 * w), lerpP(v[3], v[2], 0.4 + 0.6 * w), t), q1 = lerpP(v[1], v[2], t); ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke(); }
      } else {
        // new casting: a little rust bloom and the dark mill scale
        ctx.fillStyle = 'rgba(120,64,30,.18)'; ctx.fill();
      }
      ctx.restore();
      path(); ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.stroke();
      // sharp highlight on the leading edge of a fresh tooth
      if (w < 0.3) { ctx.strokeStyle = `rgba(255,255,255,${0.18 * (1 - w / 0.3)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(c1b.x, c1b.y); ctx.lineTo(c2a.x, c2a.y); ctx.stroke(); }
    }
  }
  function drawFixedJaw(sim, L) {
    const M = sim.m; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of M.fix.shapes) for (const q of s.art || s.lv) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    sprite('fix', QK + '|' + sim.tier.id + '|' + M.teethF.map(t => t._k).join(','), x0 - 12, y0 - 12, x1 + 12, y1 + 12, () => drawFixedArt(sim, L));
  }
  function drawFixedArt(sim, L) {
    const M = sim.m, G = Machine.G;
    const base = M.fix.shapes[0];
    if (Look.on) { LookM.fixedJaw(ctx, M, sim.save.wearF); return; }
    ctx.beginPath(); base.lv.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
    ctx.fillStyle = steelFill(ctx, [74, 74, 72], G.FX, 0, G.FX + 40, 0, 1); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    for (let y = 360; y < G.BOT; y += 140) bolt(ctx, G.FX + 20, y, 4);
    drawTeeth(M.teethF, sim.save.wearF, L);
  }
  function drawToggle(sim) {
    const M = sim.m, p = M.pit, an = p.a - p.w * back, c = Math.cos(an), s = Math.sin(an);
    const a = { x: p.x - p.vx * back + M.Lt.x * c - M.Lt.y * s, y: p.y - p.vy * back + M.Lt.x * s + M.Lt.y * c }, b = M.S;
    if (Look.on) {
      const n = sim.up.hydro ? 0 : clamp(Math.round((M.Sset - M.S0.x + 200) / 18), 1, 20), y = Math.round(b.y); void n;
      bake('seat', [sim.tier.paint[0].join(), n, y].join('|'), -100, Math.min(Machine.G.BOT + 36, y - 60), 8, y + 70, () => LookM.seat(ctx, sim, { x: 0, y }, n), b.x, 0); LookM.toggle(ctx, sim, a, b); return;
    }
    // frame seat block and shims (more shims = smaller CSS)
    ctx.fillStyle = rgb(sim.tier.paint[1]); ctx.fillRect(b.x - 90, b.y - 46, 70, 92);
    if (sim.up.hydro) {
      ctx.fillStyle = '#c9a227'; ctx.fillRect(b.x - 88, b.y - 14, 70, 28); ctx.fillStyle = '#d9d9d6'; ctx.fillRect(b.x - 20, b.y - 7, Math.max(4, b.x - (b.x - 20)), 14);
    } else {
      const n = clamp(Math.round((M.Sset - M.S0.x + 200) / 18), 1, 20);
      for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#8c8e90' : '#a7a9ab'; ctx.fillRect(b.x - 22 - i * 3.2 + (M.S.x - M.Sset), b.y - 30, 3, 60); }
    }
    if (M.toggleBroken) {
      ctx.strokeStyle = '#2f2f2e'; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - 30, a.y + 34); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + 26, b.y + 40); ctx.stroke(); ctx.lineCap = 'butt';
    } else {
      ctx.strokeStyle = '#2f2f2e'; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x, a.y - 6); ctx.lineTo(b.x, b.y - 6); ctx.stroke(); ctx.lineCap = 'butt';
    }
    // tension rod with spring pulls the pitman onto the toggle
    const r0 = { x: a.x - 30, y: a.y + 30 }, r1 = { x: b.x - 70, y: b.y + 70 };
    ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(r0.x, r0.y); ctx.lineTo(r1.x, r1.y); ctx.stroke();
    ctx.strokeStyle = '#b13b1c'; ctx.lineWidth = 4; ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const t = 0.55 + i / 12 * 0.4, x = r0.x + (r1.x - r0.x) * t, y = r0.y + (r1.y - r0.y) * t, o = (i % 2 ? 9 : -9); ctx.lineTo(x + o * 0.7, y - o * 0.7); } ctx.stroke();
  }
  function drawBelt(sim, time) {
    const G = Machine.G, y = G.BELT_Y, x0 = G.BELT_X0 - 20, x1 = G.BELT_X1 + 24, run = time * sim.beltV, o = 46 - run % 46, nu = Look.on;
    bake('belt', [x0, x1, y].join(), x0 - 6, y - 4, G.BELT_X1 + 60, y + 46, () => beltArt(sim));
    // what moves: the marks on the belt and the rollers turning
    ctx.fillStyle = nu ? 'rgba(150,158,170,.4)' : '#262626'; for (let x = x0 + o - 46; x < x1; x += 46) { const a = Math.max(x0, x), b = Math.min(x1, x + (nu ? 20 : 22)); if (b > a) ctx.fillRect(a, y + (nu ? 5 : 3), b - a, nu ? 3 : 2); }
    const an = -run / 10, c = Math.cos(an), q = Math.sin(an); ctx.beginPath();
    if (nu) { for (let x = G.BELT_X0 + 36; x < G.BELT_X1 + 36; x += 92) { ctx.moveTo(x + c * 6 + 1.9, y + 30 + q * 6); ctx.arc(x + c * 6, y + 30 + q * 6, 1.9, 0, TAU); } ctx.fillStyle = '#23262c'; ctx.fill(); }
    else { for (let x = G.BELT_X0 + 30; x < G.BELT_X1 + 30; x += 92) { ctx.moveTo(x + 6, y + 30); ctx.lineTo(x + 6 + c * 9, y + 30 + q * 9); } ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function beltArt(sim) {
    const G = Machine.G, y = G.BELT_Y; if (Look.on) { LookM.belt(ctx, sim); return; }
    const x0 = G.BELT_X0 - 20, x1 = G.BELT_X1 + 24;
    ctx.fillStyle = '#161616'; ctx.fillRect(x0, y, x1 - x0, 22);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x0, y, x1 - x0, 2);
    for (let x = G.BELT_X0 + 30; x < G.BELT_X1 + 30; x += 92) { ctx.fillStyle = '#4a4c4f'; ctx.beginPath(); ctx.arc(x + 6, y + 30, 10, 0, TAU); ctx.fill(); }   // idlers under the belt
  }
  let magT = -9, magNew = false;
  function drawMagnet(sim, time) {
    if (!sim.up.magnet) return;
    // (31.12: a player on a bigger crusher did not find his either) the same big magnet at every crusher, with a lamp that flashes when it takes steel and a name one can read at any zoom
    const G = Machine.G, x0 = G.BELT_X0 - 52, y0 = G.BELT_Y - 122, w = 232, k = signK / Math.max(0.01, view.camZ || 0.5), fs = clamp(15 * k, 34, 56), px = w / k;   // px: how wide it is on the phone
    if (magNew) { magNew = false; magT = time; }
    if (Look.on) sprite('mag0', QK, x0 - 16, y0 - 46, x0 + w + 18, y0 + 84, () => LookM.magnet(ctx, x0, y0, w, 62));
    else {
      ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0 + 24, y0); ctx.lineTo(x0 + 34, y0 - 40); ctx.moveTo(x0 + w - 24, y0); ctx.lineTo(x0 + w - 34, y0 - 40); ctx.stroke();
      ctx.fillStyle = '#e2ab1c'; ctx.fillRect(x0, y0, w, 62); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x0 - 8, y0 + 62, w + 16, 13);
    }
    if (px >= 46) { ctx.fillStyle = '#17181c'; ctx.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(I18N.t('MAGNET'), x0 + w / 2, y0 + 33, w - 20); ctx.textBaseline = 'alphabetic'; }
    else if (px >= 2) sign(x0 + w / 2, y0 + 75, 'MAGNET', -1);   // from afar: on a board under the belt, where it covers nothing
    const on = time - magT < 3 && time >= magT && Math.sin(time * 18) > 0;
    ctx.fillStyle = '#1b1d21'; ctx.beginPath(); ctx.arc(x0 + w / 2, y0 - 8, 11, 0, TAU); ctx.fill(); ctx.fillStyle = on ? '#fff3b0' : '#57c66a'; ctx.beginPath(); ctx.arc(x0 + w / 2, y0 - 8, 7.5, 0, TAU); ctx.fill();
    if (on) { ctx.fillStyle = 'rgba(255,214,90,.3)'; ctx.beginPath(); ctx.arc(x0 + w / 2, y0 - 8, 30, 0, TAU); ctx.fill(); }
  }

  // ---------- rocks ----------
  // (25.12.2026) A full plant used to cost a phone ~2000 small paths a picture, and one texture for each stone. Now a stone's
  // finished picture (its sprite, the light on it, in New also its shadow) lies in a cell on one of a few big sheets, so a heap is
  // hundreds of copies from the same sheet, which a graphics chip draws in one go. A cell is painted again only when the stone has
  // turned or the light, the zoom or the stone itself has changed, a few stones a picture (prepStones); until then the old one is
  // used. All painting on the sheets comes before the first copy from them: a sheet that is written to while it is in use must be
  // copied by the browser first.
  // back: how far (s of plant time) the picture lies behind the last physics step; things are drawn where they were then
  let back = 0;
  // for measuring on a phone (tools/perfpage.js, developer mode only): parts of the picture left out. Always empty for players
  // what is painted anew behind the scenes in this picture, for the same page (log is set there only)
  // how many pixels of hidden pictures have been painted in this picture: what can wait does, so it all does not fall in one (ROOM)
  const ROOM = 2.6e5; let spent = 0, spentF = -1;
  function spend(px) { if (spentF !== frameNo) { spentF = frameNo; spent = 0; } spent += px; }
  const room = (px) => spentF !== frameNo || spent === 0 || spent + px <= ROOM;
  const PGW = SOFT ? 512 : 1024, PGH = SOFT ? 256 : 512, PAGES = SOFT ? 54 : 14, BIG = SOFT ? 96 : 340, pages = [], cells = []; let cellSwept = 0; const closing = (l) => !!l.row && pages[l.pg].cl;
  function newCell(c, x, y, n, row, pg = 0) { const l = { c, pg, x, y, n, row, used: frameNo, own: null, k: 1, a: 0, v: 0, kind: 0, lx: 0, ly: 0, con: 0, spx: 1 }; cells.push(l); return l; }
  function rowCell(P, r) { r.live++; const x = r.free.length ? r.free.pop() : r.next++ * r.n; return newCell(P.c, x, r.y, r.n, r, P.i); }
  // a place of n × n pixels for the picture of own, or null when the sheets are full. (a stone seen very close has a canvas of its own)
  function takeCell(n, own) {
    n = Rocks.bucket(n); let l = null;
    if (n > BIG) { const c = Rocks.takeCanvas(n); if (c) l = newCell(c, 0, 0, n, null); }
    else for (let t = 0; t < 2 && !l; t++) {
      for (const P of pages) { if (P.cl) continue; for (const r of P.rows) if (r.n === n && (r.free.length || (r.next + 1) * n <= PGW)) { l = rowCell(P, r); break; } if (l) break; }
      if (!l) for (const P of pages) {
        if (P.cl) continue;
        let r = null; if (P.y + n <= PGH) { P.rows.push(r = { y: P.y, h: n, n, next: 0, free: [], live: 0 }); P.y += n; }
        else for (let i = 0; i < P.rows.length && !r; i++) {   // rows nobody uses any more, side by side and high enough together
          let h = 0, j = i; while (j < P.rows.length && !P.rows[j].live && h < n) h += P.rows[j++].h;
          if (h >= n) { r = { y: P.rows[i].y, h, n, next: 0, free: [], live: 0 }; if (h - n >= 24) { r.h = n; P.rows.splice(i, j - i, r, { y: r.y + n, h: h - n, n: 8, next: 0, free: [], live: 0 }); } else P.rows.splice(i, j - i, r); }
        }
        if (r) { l = rowCell(P, r); break; }
      }
      if (!l && pages.length < PAGES) { pages.push({ c: off(PGW, PGH), rows: [], y: 0, px: 0, cl: false, i: pages.length }); t--; continue; }
      if (!l && pages.some(P => P.cl)) { let q = null; for (const P of pages) if (P.cl && (!q || P.px > q.px)) q = P; q.cl = false; t--; } else if (!l && cellSwept !== frameNo) sweepCells(3); else if (!l) break;
    }
    if (l) l.own = own; return l;
  }
  function freeCell(l) { if (!l.own) return; l.own = null; const i = cells.indexOf(l); if (i >= 0) { cells[i] = cells[cells.length - 1]; cells.pop(); } if (l.row) { const r = l.row; r.free.push(l.x); if (--r.live === 0) { r.next = 0; r.free.length = 0; } } else Rocks.giveCanvas(l.c); }
  // stones that are gone, or have not been seen for a while, give their cells back
  // A sheet with a few cells left on it costs a picture as much as a full one (the browser counts whole canvases). So the fullest are kept, as
  // many as the cells need, and the others are emptied, a few cells a picture, as they are painted anew (cellNeed)
  function closeSheets() {
    let all = 0; const L = []; for (const P of pages) { P.px = 0; for (const r of P.rows) P.px += r.live * r.n * r.n; all += P.px; if (P.px) L.push(P); }
    const keep = Math.ceil(all / (PGW * PGH * 0.55)); L.sort((a, b) => b.px - a.px); for (const P of pages) P.cl = true; for (let i = 0; i < keep && i < L.length; i++) L[i].cl = false;
  }
  function sweepCells(age) { cellSwept = frameNo; for (let i = cells.length - 1; i >= 0; i--) if (i < cells.length && frameNo - cells[i].used > age) freeCell(cells[i]); }
  const cellOf = (r) => { const l = r.cell; return l && l.own === r ? l : null; };
  // the canvas transform for something at x, y turned by a. In the jaw's own picture (base) it is set in one go
  let base = false, bz = 1, bx = 0, by = 0;
  function spot(x, y, a) { const c = Math.cos(a) * bz, s = Math.sin(a) * bz; ctx.setTransform(c, s, -s, c, bx + x * bz, by + y * bz); }
  function putCell(l, x, y, a) {
    if (cellQ.length) runCells(); cellRan = frameNo;
    l.used = frameNo; const s = l.n / l.k;
    if (base) { spot(x, y, a); ctx.drawImage(l.c, l.x, l.y, l.n, l.n, -s / 2, -s / 2, s, s); }
    else { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(l.c, l.x, l.y, l.n, l.n, -s / 2, -s / 2, s, s); ctx.restore(); }
  }
  const unspot = () => { if (base) ctx.setTransform(bz, 0, 0, bz, bx, by); };
  // Classic: rounded light over the stone and lit bevels along its edges, in the stone's own coordinates. (The bevels are sorted
  // into a few tones and each tone is filled once)
  const bevD = new Float32Array(64); let roundC = null, roundK = '';
  function roundPic(L) {
    const key = L.col.map(v => Math.round(v / 3)).join(); if (roundC && key === roundK) return roundC; roundK = key; if (!roundC) roundC = off(1, 64); const g = roundC.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64);
    q.addColorStop(0, rgb(L.col, 0.16)); q.addColorStop(0.45, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(14,10,6,0.26)'); g.clearRect(0, 0, 1, 64); g.fillStyle = q; g.fillRect(0, 0, 1, 64); return roundC;
  }
  // (g: only a cell with one stone on it)
  function shadeRock(g, r, a, L, spx) {
    const p = r.poly, np = Math.min(64, p.length), ca = Math.cos(-a), sa = Math.sin(-a), lx = L.lx * ca - L.ly * sa, ly = L.lx * sa + L.ly * ca;   // towards the light
    const k = L.contrast * (r.steel ? 1.2 : r.mat.soil ? 0.45 : 1), R = r.rad;
    // (the light over the whole stone is one small picture, turned towards the sun and laid on what is painted of the stone)
    const q = R + 4, h = Math.hypot(lx, ly) || 1; g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = Math.min(1, k); g.transform(-ly / h, lx / h, -lx / h, -ly / h, 0, 0); const P = roundPic(L); g.drawImage(P, 0, 0, 1, 64, -q, -R, q * 2, R * 2); g.drawImage(P, 0, 0, 1, 1, -q, -q, q * 2, 4.5); g.drawImage(P, 0, 63, 1, 1, -q, R - 0.5, q * 2, 4.5); g.restore();
    const bw = clamp(R * 0.07, 1.2, 6); if (lowQ && bw * spx < 0.6) return;
    for (let i = 0; i < np; i++) { const u = p[i], q = p[(i + 1) % p.length]; let nx = q.y - u.y, ny = u.x - q.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; if (nx * u.x + ny * u.y < 0) { nx = -nx; ny = -ny; } bevD[i] = nx * lx + ny * ly; }
    for (let t = -4; t < 4; t++) {
      let any = false; const lo = t / 4, hi = (t + 1) / 4;
      for (let i = 0; i < np; i++) {
        const d = bevD[i]; if (Math.abs(d) < 0.12 || d < lo || (d >= hi && t < 3)) continue; if (!any) { g.beginPath(); any = true; }
        const u = p[i], q = p[(i + 1) % p.length]; let nx = q.y - u.y, ny = u.x - q.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; if (nx * u.x + ny * u.y < 0) { nx = -nx; ny = -ny; }
        g.moveTo(u.x, u.y); g.lineTo(q.x, q.y); g.lineTo(q.x - nx * bw, q.y - ny * bw); g.lineTo(u.x - nx * bw, u.y - ny * bw); g.closePath();
      }
      if (any) { const d = (lo + hi) / 2; g.fillStyle = d > 0 ? rgb(L.col, 0.22 * d * k) : `rgba(14,10,6,${-0.3 * d * k})`; g.fill(); }
    }
  }
  // kind: 0 a stone in the plant, 1 a stone of the load on the truck (without its shadow, which would fall on the sky)
  const PSE = { x: 0, y: 0, a: 0, rock: null };
  // Cells are asked for while the sprites are painted and painted after them, just before the first one is copied to the screen: a
  // sprite sheet that is copied from and then written to again in the same picture is copied whole by the browser (sprFresh)
  const cellQ = []; let cellRan = -1; const sprFresh = () => cellRan !== frameNo;
  function paintCell(r, a, kind, L, spx) { if (cellRan === frameNo && spriteBudget < 100) return; cellQ.push(r, a, kind, L, spx, QK); r.cq = frameNo; }
  function runCells() { cellRan = frameNo; const q0 = QK; for (let i = 0; i < cellQ.length; i += 6) { QK = cellQ[i + 5]; const r = cellQ[i]; if (r.cv && r.cv.width) paintCellNow(r, cellQ[i + 1], cellQ[i + 2], cellQ[i + 3], cellQ[i + 4]); } cellQ.length = 0; QK = q0; }
  function paintCellNow(r, a, kind, L, spx) {
    const m = Look.on ? 8 + 2 * Math.min(3.5, 1.2 + r.rad * 0.04) : 8, k = Math.min(QK, spx * 1.12), n = Rocks.bucket(Math.max(8, Math.ceil((r.rad * 2 + m) * k)));
    let l = cellOf(r); if (l && closing(l) && l.n === n) { const q = takeCell(n, r); if (q && q.pg !== l.pg) { freeCell(l); r.cell = l = q; } else if (q) freeCell(q); }
    if (l && l.n !== n) { const q = takeCell(n, r); if (!q) return false; freeCell(l); r.cell = l = q; } else if (!l) { l = takeCell(n, r); if (!l) return false; r.cell = l; }
    const g = l.c.getContext('2d'), sz = r.cv.width / (r.cvk || QK), ox = l.x + n / 2, oy = l.y + n / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(l.x, l.y, n, n);
    if (Look.on && !kind) { const c = Math.cos(a) * k, q = Math.sin(a) * k; PSE.a = a; PSE.rock = r; g.setTransform(c, -q, q, c, ox, oy); LookM.stoneShadow(g, PSE, L); }   // (worked out in the world, turned back by the stone's own angle)
    g.setTransform(k, 0, 0, k, ox, oy); Rocks.putSprite(g, r.cv, sz);
    if (r.rad * spx >= (lowQ ? 1.5 : 1)) {
      if (Look.on) { if (!kind || r.rad * spx >= 4) { PSE.a = a; LookM.facets(g, PSE, r, L, spx); } }
      else if (!kind) shadeRock(g, r, a, L, spx);
      else { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); r.poly.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill(); }
    }
    l.a = a; l.k = k; l.v = r.cvn; l.kind = kind; l.lx = L.lx; l.ly = L.ly; l.con = L.contrast; l.spx = spx; l.used = frameNo; l.look = Look.on; return true;
  }
  // how much a stone needs a new picture: 0 not, 1 it has turned or the light has moved a little, 2 more than that, 3 it has none
  function cellNeed(r, a, kind, L, spx) {
    const l = cellOf(r); if (r.cq === frameNo) return 0; if (!l || l.look !== Look.on) return r.cv ? 3 : 0; if (l.v !== r.cvn) return r.cv ? 2 : 0;
    const da = Math.abs(a - l.a), dl = Math.abs(L.lx - l.lx) + Math.abs(L.ly - l.ly) + Math.abs(L.contrast - l.con), z = spx / l.spx;
    if (l.kind !== kind || da > 0.45 || dl > 0.4 || z > 1.6 || z < 0.5) return 2;
    return closing(l) || da > (kind ? 0.25 : 0.07) || dl > 0.05 || (z > 1.08 && l.k < QK) || z < 0.8 ? 1 : 0;
  }
  // Classic: the shadow of a stone lies under all the stones, so it is a picture of its own (black, softer, half the size)
  function silOf(r, spx) {
    let l = r.scell; if (l && l.own !== r.poly) l = null; const k0 = Math.min(QK, spx * 1.25) * 0.6;
    if (l && !(silBudget >= 1 && closing(l)) && (l.k > k0 * 0.62 && l.k < k0 * 2.2 || silBudget < 1)) return l;
    if (silBudget < 1) return null;
    const n = Rocks.bucket(Math.max(8, Math.ceil((r.rad * 2 + 6) * k0))); if (l && (l.n !== n || closing(l))) { freeCell(l); l = null; } if (!l) { l = takeCell(n, r.poly); if (!l) return null; r.scell = l; }
    const g = l.c.getContext('2d'), p = r.poly; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(l.x, l.y, n, n); g.setTransform(k0, 0, 0, k0, l.x + n / 2, l.y + n / 2);
    g.fillStyle = 'rgb(10,8,6)'; g.beginPath(); for (let i = 0; i < p.length; i++) i ? g.lineTo(p[i].x, p[i].y) : g.moveTo(p[i].x, p[i].y); g.closePath(); g.fill(); l.k = k0; l.used = frameNo; silBudget--; return l;
  }
  const needSprite = (r) => sprFresh() && staleSprite(r), staleSprite = (r) => r.dirty || !r.cv || !r.cv.width || r.cvk !== QK || r.cvWet !== wetNow || !!r.cvLook !== Look.on;
  // (a few big stones are as much to paint as many small ones: SPR_PX pixels a picture)
  const SPR_PX = 1.2e5, SPR_N = 5; let sprA = 0, sprN = 0, sprF = -1; function sprPx(c) { if (sprF !== frameNo) { sprF = frameNo; sprA = sprN = 0; } sprN++; sprA += c.width * c.height; spend(c.width * c.height); if ((sprA > SPR_PX || sprN >= SPR_N) && spriteBudget < 100) spriteBudget = Math.min(spriteBudget, 0); note('steinbilder', c.width * c.height / 1e6); }
  function paintSprite(r) { spriteBudget--; Rocks.renderSprite(r, QK, wetNow); if (r.cv) sprPx(r.cv); r.cvWet = wetNow; r.cvLook = Look.on; r.cvn = (r.cvn || 0) + 1; if (r.cv) sprOwn.add(r); }
  // The pictures the stones need, the most needed first: at most litBudget cells and spriteBudget sprites, and only so long.
  // PREP_MS: the time for it (a stone on its way in from the truck has its picture already)
  let litBudget = 0, silBudget = 0, wetNow = false, prepAt = -1, prepIx = 0, prepEnd = 0; const PREP_MS = 3, need = [[], [], [], []], needA = [];
  // only the jaw's own picture (frame) sets the base and back; another machine's picture starts without them
  let baseF = -1; const fresh = () => { if (baseF !== frameNo) { base = false; back = 0; } };
  const timeLeft = () => performance.now() < prepEnd, lateStones = [];
  // all the stones of another machine (the lists it has), before the first of them is drawn
  function prepAll(sim, L, weather) { if (RC_X.stones) return; wetNow = !!(weather && weather.wet > 0.5); const A = [], W = lateStones.splice(0); if (sim) for (const k of ['rocks', 'fly', 'trap']) if (Array.isArray(sim[k])) for (const b of sim[k]) if (b.rock && b.rock.poly) A.push(b); prepStones(A, L);
    const q0 = QK, z0 = view.camZ; try { for (const { b, q, z } of W) {   // (a machine on the storey above or below has a scale of its own)
      if (spriteBudget <= 0 && litBudget < 1) break; const r = b.rock; if (!r || r.pf === frameNo) continue; QK = q; view.camZ = z;
      if (r.cv && r.fromLoad) { r.fromLoad = false; sprOwn.add(r); } if (needSprite(r) && spriteBudget > 0) { paintSprite(r); if (!timeLeft()) spriteBudget = 0; }
      if (r.cv && litBudget >= 1 && cellNeed(r, b.a, 0, L, z * RS)) { litBudget--; paintCell(r, b.a, 0, L, z * RS); if (!timeLeft()) litBudget = 0; }
    } } finally { QK = q0; view.camZ = z0; }
  }
  const pageN = new Uint16Array(PAGES);
  function prepStones(list, L) {
    Rocks.tick(frameNo); fresh(); silBudget = 12; const n = list.length, spx = view.camZ * RS; prepAt = frameNo; prepEnd = performance.now() + (spriteBudget > 100 ? 1e9 : PREP_MS); if (!n) return;
    for (const q of need) q.length = 0;
    prepIx = (prepIx + 7) % n;
    for (let i = 0; i < n; i++) {
      const b = list[(i + prepIx) % n], r = b.rock; r.pf = frameNo; if (r.cv) r.cv.used = frameNo; if (r.pcv) r.pcv.used = frameNo; const h = hid(b.x, b.y, r.rad * 1.2);
      if (r.fromLoad && r.cv) { r.fromLoad = false; sprOwn.add(r); }   // the sprite it had in the truck
      if (needSprite(r)) need[h ? 0 : r.cv ? 2 : 3].push(b);
      else if (!h) { const q = cellNeed(r, b.a, 0, L, spx); if (q) need[q].push(b); }
    }
    if (spriteBudget > 100) litBudget = 1e4;
    // (a sheet that is painted on goes whole to the graphics chip again: stones that have only turned a little are taken one sheet a picture, the one with the most of them)
    if (SOFT && litBudget < 1e4 && need[1].length > 1) {
      pageN.fill(0); let m = 0; for (const b of need[1]) { const l = b.rock.cell; if (l.row && ++pageN[l.pg] > pageN[m]) m = l.pg; }
      let w = 0; for (const b of need[1]) { const l = b.rock.cell; if (!l.row || l.pg === m) need[1][w++] = b; } if (w) need[1].length = w;
    }
    for (let q = 3; q >= 0; q--) for (const b of need[q]) {
      if (spriteBudget <= 0 && litBudget < 1) break; const r = b.rock;
      if (needSprite(r)) { if (spriteBudget <= 0) continue; paintSprite(r); if (!timeLeft()) spriteBudget = 0; }
      if (q && litBudget >= 1 && r.cv && cellNeed(r, b.a, 0, L, spx)) { litBudget--; paintCell(r, b.a, 0, L, spx); if (!timeLeft()) litBudget = Math.min(litBudget, 1); }
    }
  }
  // stones whose sprite came from the pool: once a stone has left the simulation (crushed, delivered,
  // scrapped) its canvas goes back, unless a broken piece is still drawn cut out of it
  const sprOwn = new Set(), hasSpr = (r) => !!(r.cv && r.cv.width); let sprSweepT = 0, sprSim = null; const sprLive = new Set(), sprHeld = new Set();
  function sweepSprites(sim, dt) {
    if ((sprSweepT -= dt) > 0 && sprSim === sim) return;
    sprSweepT = 0.25; sprSim = sim; sweepCells(45); closeSheets();
    const live = sprLive, held = sprHeld; live.clear(); held.clear();
    for (const b of sim.rocks) { live.add(b.rock); if (b.rock.pcv) held.add(b.rock.pcv); }
    for (const r of sprOwn) if (!live.has(r)) { if (!r.cv || !held.has(r.cv)) { Rocks.releaseSprite(r); sprOwn.delete(r); } }
    live.clear(); held.clear();
  }
  // all the stones of a machine, those on the stacker too: once a picture (a second call would empty the queue of the first)
  let simAt = -1, simOf = null;
  function prepSim(sim, L) { if (simAt === frameNo && simOf === sim) return; simAt = frameNo; simOf = sim; const up = []; for (const p of sim.parts || []) if (p.rb) up.push(p.rb); prepStones(up.length ? sim.rocks.concat(up) : sim.rocks, L); }
  function drawRockShadows(sim, L) {
    if (RC_X.stones) return;
    prepSim(sim, L);
    if (Look.on) return;   // (New: each stone's shadow is drawn with it, so it falls on the stones behind)
    const spx = view.camZ * RS, ox = L.sx * 0.6 + 3, oy = 5; let got = true;
    for (const b of sim.rocks) if (!hid(b.x, b.y, b.rock.rad + 30)) { const l = silOf(b.rock, spx); if (l) l.used = frameNo; else got = false; }
    const al = ctx.globalAlpha; ctx.globalAlpha = al * L.shadow;
    for (const b of sim.rocks) { if (hid(b.x, b.y, b.rock.rad + 30)) continue; const l = b.rock.scell; if (l && l.own === b.rock.poly) putCell(l, b.x - b.vx * back + ox, b.y - b.vy * back + oy, b.a - b.w * back); }
    unspot(); ctx.globalAlpha = al;
    if (!got) {   // (the first picture, before the shadows have been painted: all in one path)
      ctx.fillStyle = `rgba(10,8,6,${L.shadow})`; ctx.beginPath();
      for (const b of sim.rocks) { const r = b.rock; if (r.scell && r.scell.own === r.poly || hid(b.x, b.y, r.rad + 30)) continue; const p = r.poly, a = b.a - b.w * back, c = Math.cos(a), s = Math.sin(a), X = b.x - b.vx * back + ox, Y = b.y - b.vy * back + oy; for (let i = 0; i < p.length; i++) { const x = X + p[i].x * c - p[i].y * s, y = Y + p[i].x * s + p[i].y * c; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }
      ctx.fill();
    }
  }
  const polyPath = (p) => { ctx.beginPath(); for (let i = 0; i < p.length; i++) i ? ctx.lineTo(p[i].x, p[i].y) : ctx.moveTo(p[i].x, p[i].y); ctx.closePath(); };
  // Classic: mica glints sparkle as the stone turns. Those inside the stone are found once; they are drawn together after the stones
  const glint = []; let glintN = 0;
  function glintsOf(r) { if (r.gl && r.glP === r.poly) return r.gl; const g = r.tex && r.tex.glints, out = []; if (g) for (let i = 0; i < g.length; i += 3) { const x = g[i] - r.tox, y = g[i + 1] - r.toy; if (Math.abs(x) <= r.rad * 0.9 && Math.abs(y) <= r.rad * 0.9 && Poly.contains(r.poly, x, y)) out.push(x, y, g[i + 2]); } r.glP = r.poly; return r.gl = out; }
  function drawGlints() { if (!glintN) return; if (view.camZ * RS < 0.25) { glintN = 0; return; } ctx.fillStyle = 'rgb(255,252,236)'; const al = ctx.globalAlpha; for (let i = 0; i < glintN; i += 3) { ctx.globalAlpha = al * glint[i + 2]; ctx.fillRect(glint[i] - 1.1, glint[i + 1] - 1.1, 2.2, 2.2); } ctx.globalAlpha = al; glintN = 0; }
  function drawRock(b, L, weather) {
    if (RC_X.stones) return;
    const r = b.rock, x = b.x - b.vx * back, y = b.y - b.vy * back, a = b.a - b.w * back; wetNow = !!(weather && weather.wet > 0.5);
    if (r.pf !== frameNo) {   // a machine that did not call prepStones: here, one stone at a time
      // (never between two copies from the sheets: writing to a sheet that has been copied from in this picture makes the browser copy
      // the whole sheet first, 2 Mpx a time. It waits for the next picture)
      if (prepAt !== frameNo) prepAll(null, L, weather); if (r.pf !== frameNo) { r.pf = frameNo; if (staleSprite(r) || cellNeed(r, b.a, 0, L, view.camZ * RS)) lateStones.push({ b, q: QK, z: view.camZ }); }
    }
    if (cellQ.length) runCells();   // (not left to the first cell that is copied: when no stone has one yet, none is, and they all stood without light until something lay on the belt)
    if (hid(x, y, r.rad * 1.2)) return;
    if (r.cv && r.pcv) r.pcv = null;   // own sprite ready: let the parent's go
    const l = cellOf(r);
    if (l) {
      putCell(l, x, y, a); if (Look.on || r.rad * view.camZ * RS < (lowQ ? 1.5 : 1)) return;
      const g = glintsOf(r); if (!g.length) return; const cb = Math.cos(a), sb = Math.sin(a);
      for (let i = 0; i < g.length; i += 3) { const ph = Math.cos(g[i + 2] + a * 3); if (ph > 0.93) { glint[glintN++] = x + g[i] * cb - g[i + 1] * sb; glint[glintN++] = y + g[i] * sb + g[i + 1] * cb; glint[glintN++] = Math.min(1, (ph - 0.93) * 12); } }
      return;
    }
    // no finished picture yet: the plain sprite, or a piece cut out of the stone it came from, or its colour
    unspot(); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (hasSpr(r)) Rocks.putSprite(ctx, r.cv, r.cv.width / (r.cvk || QK));
    else if (r.pcv && r.pcv.width) { const ps = r.pcv.width / (r.pcvk || QK); polyPath(r.poly); ctx.clip(); ctx.translate(-r.pox, -r.poy); Rocks.putSprite(ctx, r.pcv, ps); }
    else { polyPath(r.poly); ctx.fillStyle = `rgb(${r.mat.base[0]},${r.mat.base[1]},${r.mat.base[2]})`; ctx.fill(); }
    ctx.restore();
  }
  // The loose grains are stamped from one sheet of small pictures (colour × size × sixteen directions), so a grain is one copy
  // instead of two paths and five changes of state, and the graphics chip can take them all in one go. A new colour or size waits
  // for the next picture (until then the nearest size is used), and new light repaints a few at a time.
  let GH = 704; const GN = 1024, SOLID = 256, grainAt = new Map(); let grainC = null, grainX = 0, grainY = 4, grainH = 0, grainGen = 1, grainSpx = 0, grainQ = 0, shineN = 0, solidN = 0; const grainWant = [], grainSets = [];
  function grainReset() { grainAt.clear(); grainSets.length = grainWant.length = 0; grainX = grainH = solidN = 0; grainY = 4; grainGen++; grainQ++; if (grainC) { const g = grainC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, GN, GH); } }
  // S: all directions of one colour and size. r: the radius it is painted with, x, y: its place, ok: it has been painted
  function grainPaint(S, L) {
    const g = grainC.getContext('2d'), n = S.n, r = S.r; g.setTransform(1, 0, 0, 1, 0, 0); if (S.ok) g.clearRect(S.x, S.y, n * 8, n * 2); S.ok = true; S.shine = shineN;
    // each part of the picture is one path for all sixteen
    const part = (f) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU; f(S.x + (i & 7) * n + n / 2, S.y + (i >> 3) * n + n / 2, a, Math.cos(a) * r, Math.sin(a) * r); } g.fill(); };
    const quad = (x, y, c, s, x0, y0, x1, y1, x2, y2, x3, y3) => { g.moveTo(x + x0 * c - y0 * s, y + x0 * s + y0 * c); g.lineTo(x + x1 * c - y1 * s, y + x1 * s + y1 * c); g.lineTo(x + x2 * c - y2 * s, y + x2 * s + y2 * c); g.lineTo(x + x3 * c - y3 * s, y + x3 * s + y3 * c); g.closePath(); };
    g.fillStyle = S.col;
    if (S.soil) { part((x, y, a) => { g.moveTo(x + r * 1.1 * Math.cos(a), y + r * 1.1 * Math.sin(a)); g.ellipse(x, y, r * 1.1, r * 0.85, a, 0, TAU); }); g.fillStyle = 'rgba(0,0,0,.25)'; part((x, y) => { g.moveTo(x + r * 0.95, y + r * 0.3); g.ellipse(x + r * 0.25, y + r * 0.3, r * 0.7, r * 0.45, 0, 0, TAU); }); }
    else { part((x, y, a, c, s) => quad(x, y, c, s, -1, -0.6, 0.7, -1, 1, 0.5, -0.4, 1)); g.fillStyle = rgb(L.col, 0.2); part((x, y, a, c, s) => quad(x, y, c, s, -0.5, -0.7, 0.5, -0.7, 0.5, -0.3, -0.5, -0.3)); }
  }
  function grainColour(col) {   // each colour also has a small plain square, for the grains too small to have a shape
    let G = grainAt.get(col); if (G) return G; if (solidN >= SOLID) grainReset();
    G = { col, hard: [], soil: [], x: solidN++ * 4, new: true }; grainAt.set(col, G); grainWant.push(G); return G;
  }
  function grainWork(L) {   // before the first copy of this picture
    if (!grainC) grainC = off(GN, GH); const k = L.col.map(v => Math.round(v / 12)).join() + Look.tag; if (k !== grainKey) { grainKey = k; shineN++; }
    let n = 0; const g = grainC.getContext('2d');
    while (grainWant.length && n < 5) {
      const S = grainWant.shift(); if (S.new) { S.new = false; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = S.col; g.fillRect(S.x, 0, 4, 4); grainQ++; continue; }
      if (grainX + S.n * 8 > GN) { grainX = 0; grainY += grainH; grainH = 0; } if (grainY + S.n * 2 > GH) { if (GH < 2048) { GH = 2048; drop(grainC); grainC = off(GN, GH); } grainReset(); break; }
      S.x = grainX; S.y = grainY; grainX += S.n * 8; grainH = Math.max(grainH, S.n * 2); grainPaint(S, L); grainSets.push(S); grainQ++; n++;
    }
    for (let i = 0; i < grainSets.length && n < 2; i++) if (grainSets[i].shine !== shineN) { grainPaint(grainSets[i], L); n++; }
  }
  let grainKey = '';
  function grainFor(p, r, px) {   // the set for a grain (kept on it until the zoom or the sheet changes)
    p.gq = grainQ; p.gr = r; const G = grainAt.get(p.c) || grainColour(p.c); if (G.new) return p.gs = null; p.gx = G.x + 1; if (px < 1 || r < 1.6) return p.gs = null;
    const st = Math.min(8, Math.ceil(Math.log2(px) * 2 - 0.01)), A = p.soil ? G.soil : G.hard; let S = A[st];
    if (!S) { S = A[st] = { col: p.c, soil: !!p.soil, r: Math.pow(2, st / 2), n: 0, x: 0, y: 0, ok: false, shine: 0 }; S.n = Math.ceil(S.r * 2.5) + 3; grainWant.push(S); }
    if (!S.ok) { let d = 99; for (let i = 0; i < A.length; i++) if (A[i] && A[i].ok && Math.abs(i - st) < d) { d = Math.abs(i - st); S = A[i]; } }
    return p.gs = S.ok ? S : null;
  }
  // a whole stone riding the stacker: a cell like the others'
  function prepChunk(p, L, spx) {
    const l0 = p.cell && p.cell.own === p ? p.cell : null; if (litBudget < 1 || l0 && !closing(l0) && Math.abs(l0.a - p.rot) <= 0.25 && spx / l0.spx <= 1.6 && spx / l0.spx >= 0.5 && l0.look === Look.on) return;
    const k = Math.min(QK, spx * 1.25), n = Rocks.bucket(Math.max(8, Math.ceil((p.r * 3.2 + 4) * k))); let l = l0; if (l && (l.n !== n || closing(l))) { freeCell(l); l = null; } if (!l) l = p.cell = takeCell(n, p); if (!l) return;
    litBudget--; const g = l.c.getContext('2d'), keep = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(l.x, l.y, n, n); g.setTransform(k, 0, 0, k, l.x + n / 2, l.y + n / 2); ctx = g; try { chunkArt(p, L); } finally { ctx = keep; } l.a = p.rot; l.k = k; l.spx = spx; l.look = Look.on; l.used = frameNo;
  }
  function prepChunks(sim, L) { const spx = view.camZ * RS; for (const p of sim.parts) if (p.chunk && !p.rb && p.poly && !hid(p.x, p.y, p.r * 2)) prepChunk(p, L, spx); }
  function drawChunk(p, x, y, L, spx) {
    if (!base) prepChunk(p, L, spx);
    if (p.cell && p.cell.own === p) { putCell(p.cell, x, y, p.rot); return; }
    unspot(); ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); polyPath(p.poly); ctx.fillStyle = p.c; ctx.fill(); ctx.restore();
  }
  function chunkArt(p, L) {
    const P = p.poly, r = p.r; polyPath(P); ctx.fillStyle = p.c; ctx.fill(); if (Look.on) { LookM.chunk(ctx, P, p.rot, r, L); return; }
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill(); ctx.fillStyle = p.c; ctx.save(); ctx.clip(); ctx.translate(-r * 0.25, -r * 0.25); ctx.beginPath(); P.forEach((q, i) => i ? ctx.lineTo(q.x * 0.8, q.y * 0.8) : ctx.moveTo(q.x * 0.8, q.y * 0.8)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  const WET1 = { wet: 1 };
  function drawParts(sim, L) {
    fresh(); unspot(); drawGlints(); if (RC_X.chips) return;
    const spx = view.camZ * RS, P = sim.parts, v1 = sim.beltV || 0, v2 = v1 * Sim.STACK; if (spx !== grainSpx) { grainSpx = spx; grainQ++; } grainWork(L);
    const dir = sim.stacker && back ? sim.stacker().dir : null; let chunks = false;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], r = p.r; let x = p.x, y = p.y; if (hid(x, y, r * 2)) continue; if (p.chunk && p.poly) { chunks = true; continue; }
      if (back) { if (p.st === 1) x += v1 * back; else if (p.st === 2) { if (dir) { x -= dir.x * v2 * back; y -= dir.y * v2 * back; } } else { x -= p.vx * back; if (p.st !== 4) y -= p.vy * back; } }
      const S = p.gq === grainQ && p.gr === r ? p.gs : grainFor(p, r, r * spx);
      if (!S) { if (p.gx) { const h = p.soil || r >= 1.6 ? r * 0.8 : r; ctx.drawImage(grainC, p.gx, 1, 2, 2, x - r, y - h, r * 2, h * 2); } else { ctx.fillStyle = p.c; ctx.fillRect(x - r, y - r, r * 2, r * 2); } continue; }
      const q = Math.floor(p.rot / TAU * 16) & 15, n = S.n, d = n * r / S.r; ctx.drawImage(grainC, S.x + (q & 7) * n, S.y + (q >> 3) * n, n, n, x - d / 2, y - d / 2, d, d);
    }
    const wx = wetNow ? WET1 : null;
    if (chunks) for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.rb) { drawRock(p.rb, L, wx); continue; } if (p.chunk && p.poly && !hid(p.x, p.y, p.r * 2)) { let x = p.x, y = p.y; if (dir && p.st === 2) { x -= dir.x * v2 * back; y -= dir.y * v2 * back; } else if (back) { x -= p.vx * back; if (p.st !== 4) y -= p.vy * back; } drawChunk(p, x, y, L, spx); } }
    unspot();
  }

  // ---------- loader bucket (close-up: only the bucket fits in view) ----------
  // ---------- tools (real sizes) ----------
  function drawTools(sim, opt) {
    const mm = sim.mmpx;
    const sl = opt.sledge;
    if (sl && sl.tg) {
      // 5 kg sledge: head 175 × 65 mm, handle 900 mm, coming down from the operator above
      const hw = 175 / mm, hf = 65 / mm, sg = sledgeGeom(sim, sl), K = sg.K, ex = sg.head.x, ey = sg.head.y, th = sg.th;
      ctx.save(); ctx.lineCap = 'round';
      // motion blur on the down swing
      if (sl.state === 'swing') { ctx.globalAlpha = 0.25; ctx.strokeStyle = '#6b6f73'; ctx.lineWidth = hw * 0.8; ctx.beginPath(); ctx.moveTo(ex - Math.cos(th - 0.5) * 60, ey - Math.sin(th - 0.5) * 60); ctx.lineTo(ex, ey); ctx.stroke(); ctx.globalAlpha = 1; }
      // hickory handle: tapered, thicker at the head, black rubber grip at the end
      const s0 = { x: K.x - Math.cos(th) * 60 / mm, y: K.y - Math.sin(th) * 60 / mm };
      const nx = -Math.sin(th), ny = Math.cos(th), w0 = Math.max(2.2, 15 / mm), w1 = Math.max(3, 21 / mm);
      ctx.fillStyle = '#b07a3e';
      ctx.beginPath(); ctx.moveTo(s0.x + nx * w0, s0.y + ny * w0); ctx.lineTo(ex + nx * w1, ey + ny * w1); ctx.lineTo(ex - nx * w1, ey - ny * w1); ctx.lineTo(s0.x - nx * w0, s0.y - ny * w0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,15,.55)'; ctx.lineWidth = Math.max(1, 4 / mm); ctx.beginPath(); ctx.moveTo(s0.x - nx * w0 * 0.5, s0.y - ny * w0 * 0.5); ctx.lineTo(ex - nx * w1 * 0.5, ey - ny * w1 * 0.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,190,.35)'; ctx.beginPath(); ctx.moveTo(s0.x + nx * w0 * 0.45, s0.y + ny * w0 * 0.45); ctx.lineTo(ex + nx * w1 * 0.45, ey + ny * w1 * 0.45); ctx.stroke();
      const gL = 220 / mm; ctx.strokeStyle = '#1b1c1e'; ctx.lineWidth = w0 * 2.3; ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s0.x + Math.cos(th) * gL, s0.y + Math.sin(th) * gL); ctx.stroke();
      ctx.translate(ex, ey); ctx.rotate(th + Math.PI / 2);
      // steel head with chamfered striking faces and a painted middle
      const c = Math.min(hf * 0.28, 14 / mm), x0 = -hw / 2, x1 = hw / 2, y0 = -hf / 2, y1 = hf / 2;
      const hg = ctx.createLinearGradient(0, y0, 0, y1); hg.addColorStop(0, '#9aa1a7'); hg.addColorStop(0.45, '#5d6369'); hg.addColorStop(1, '#2a2d31');
      ctx.fillStyle = hg; ctx.beginPath();
      ctx.moveTo(x0 + c, y0); ctx.lineTo(x1 - c, y0); ctx.lineTo(x1, y0 + c); ctx.lineTo(x1, y1 - c); ctx.lineTo(x1 - c, y1); ctx.lineTo(x0 + c, y1); ctx.lineTo(x0, y1 - c); ctx.lineTo(x0, y0 + c); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b8352a'; ctx.fillRect(-hw * 0.22, y0, hw * 0.44, hf);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-hw * 0.22, y0, hw * 0.44, hf * 0.25);
      ctx.fillStyle = '#c9cdd0'; ctx.fillRect(x0, y0 + c, Math.max(1.5, 5 / mm), hf - 2 * c); ctx.fillRect(x1 - Math.max(1.5, 5 / mm), y0 + c, Math.max(1.5, 5 / mm), hf - 2 * c);
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    }
    if (opt.aim) {
      const a = opt.aim;
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(a.x, a.y, 26, 0, TAU); ctx.stroke();
      ctx.strokeStyle = a.ok ? (a.charge > 0.97 ? '#fff1c9' : '#f59b23') : '#e2452c'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(a.x, a.y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (a.ok ? a.charge : 1)); ctx.stroke();
      ctx.fillStyle = a.ok ? '#f59b23' : '#e2452c'; ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, TAU); ctx.fill();
    }
    if (sim.pry) {
      // 1.6 m hexagonal steel bar (Ø32 mm) with a chisel tip; the handle is on the far side of the push
      const p = sim.pry, L = 1600 / mm, d = Math.max(3.5, 32 / mm);
      const st = clamp(Math.hypot(p.tx - p.x0, p.ty - p.y0) / (150 / mm), 0, 1);
      const ang = -Math.PI / 2 - p.side * (0.55 + 0.4 * st);
      const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
      const tip = { x: p.ax, y: p.ay }, hx = tip.x + ux * L, hy = tip.y + uy * L;
      ctx.save();
      // bar body
      const bg = ctx.createLinearGradient(tip.x + nx * d, tip.y + ny * d, tip.x - nx * d, tip.y - ny * d);
      bg.addColorStop(0, '#5e666d'); bg.addColorStop(0.35, '#9aa3aa'); bg.addColorStop(0.5, '#3a4045'); bg.addColorStop(1, '#1c2023');
      const cl = 90 / mm;   // chisel length
      ctx.fillStyle = bg; ctx.beginPath();
      ctx.moveTo(tip.x + ux * cl + nx * d / 2, tip.y + uy * cl + ny * d / 2); ctx.lineTo(hx + nx * d / 2, hy + ny * d / 2);
      ctx.lineTo(hx - nx * d / 2, hy - ny * d / 2); ctx.lineTo(tip.x + ux * cl - nx * d / 2, tip.y + uy * cl - ny * d / 2); ctx.closePath(); ctx.fill();
      // chisel point, flattened and bright where it is worn
      ctx.fillStyle = '#7d868d'; ctx.beginPath(); ctx.moveTo(tip.x + ux * cl + nx * d / 2, tip.y + uy * cl + ny * d / 2); ctx.lineTo(tip.x + nx * d * 0.12, tip.y + ny * d * 0.12); ctx.lineTo(tip.x - nx * d * 0.12, tip.y - ny * d * 0.12); ctx.lineTo(tip.x + ux * cl - nx * d / 2, tip.y + uy * cl - ny * d / 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d7dbde'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tip.x + nx * d * 0.12, tip.y + ny * d * 0.12); ctx.lineTo(tip.x - nx * d * 0.12, tip.y - ny * d * 0.12); ctx.stroke();
      // mushroomed top end and a worn grip band
      ctx.fillStyle = '#4a5156'; ctx.beginPath(); ctx.ellipse(hx, hy, d * 0.75, d * 0.6, ang, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(210,190,150,.35)'; ctx.lineWidth = d; ctx.beginPath(); ctx.moveTo(hx - ux * 120 / mm, hy - uy * 120 / mm); ctx.lineTo(hx - ux * 380 / mm, hy - uy * 380 / mm); ctx.stroke();
      // how hard you are leaning on it
      const k = clamp(p.F / 6000, 0, 1);
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(tip.x, tip.y, 20, 0, TAU); ctx.stroke();
      ctx.strokeStyle = k > 0.95 ? '#e2452c' : '#f59b23'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(tip.x, tip.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.04, k)); ctx.stroke();
      ctx.restore();
    }
    if (sim.lift && sim.lift.b && sim.lift.b.rock) {
      // the hoist chain comes down from above the picture to a hook; two legs of the sling go round the block
      const l = sim.lift, b = l.b, link = Math.max(6, 28 / mm), lw = Math.max(2, 8 / mm), hr = Math.max(8, 40 / mm);
      const cm = toolC || camFor(sim), top = Math.min(l.ay - 2 * hr, -cm.oy / cm.Z - link * 2);
      const hy = l.ay - hr * 1.6;   // the bottom link of the hoist chain, just above the hook
      let n = Math.ceil((hy - top) / link); if (n > 400) n = 400;
      if (Look.on) {
        const c = Math.cos(b.a), sn = Math.sin(b.a); let pl = null, pr = null, bl = Infinity, brr = Infinity;
        for (const q of b.rock.poly) { const wx = b.x + q.x * c - q.y * sn, wy = b.y + q.x * sn + q.y * c, dx = wx - b.x; if (wy + dx < bl) { bl = wy + dx; pl = { x: wx, y: wy }; } if (wy - dx < brr) { brr = wy - dx; pr = { x: wx, y: wy }; } }
        if (l.bolt) drawBolt(sim, l, mm); else for (const p of [pl, pr]) if (p) LookM.chain(ctx, { x: l.ax, y: l.ay }, p, link * 0.8, lw * 0.9);
        LookM.chain(ctx, { x: l.ax, y: hy }, { x: l.hx, y: hy - n * link }, link, lw); LookM.hook(ctx, l.ax, l.ay, hr, mm, hy);
      } else {
      ctx.save(); ctx.lineCap = 'round';
      // shadow line behind the links reads as one chain from afar
      ctx.strokeStyle = 'rgba(20,22,24,.55)'; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.moveTo(l.hx, hy - n * link); ctx.lineTo(l.ax, hy); ctx.stroke();
      ctx.strokeStyle = '#4a4d50'; ctx.lineWidth = lw;
      for (let i = 0; i < n; i++) { const y = hy - i * link, x = l.ax + (l.hx - l.ax) * (i / Math.max(1, n)); ctx.beginPath(); ctx.ellipse(x, y, link * 0.28, link * 0.5, i % 2 ? 0 : Math.PI / 2, 0, TAU); ctx.stroke(); }
      // sling legs to the upper corners of the block
      const c = Math.cos(b.a), sn = Math.sin(b.a); let pl = null, pr = null, bl = Infinity, brr = Infinity;
      for (const q of b.rock.poly) { const wx = b.x + q.x * c - q.y * sn, wy = b.y + q.x * sn + q.y * c, dx = wx - b.x;
        if (wy + dx < bl) { bl = wy + dx; pl = { x: wx, y: wy }; } if (wy - dx < brr) { brr = wy - dx; pr = { x: wx, y: wy }; } }
      ctx.strokeStyle = '#3c3f42'; ctx.lineWidth = lw * 1.1; ctx.setLineDash([link * 0.55, link * 0.25]);
      if (l.bolt) { ctx.setLineDash([]); drawBolt(sim, l, mm); } else for (const p of [pl, pr]) if (p) { ctx.beginPath(); ctx.moveTo(l.ax, l.ay); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      ctx.setLineDash([]);
      // the hook
      ctx.strokeStyle = '#8a8f94'; ctx.lineWidth = Math.max(3, 14 / mm); ctx.beginPath(); ctx.arc(l.ax, l.ay - hr * 0.6, hr * 0.6, 0.3, Math.PI * 1.35); ctx.stroke();
      ctx.fillStyle = '#d99f18'; ctx.fillRect(l.ax - hr * 0.45, hy - hr * 0.5, hr * 0.9, hr * 0.7);
      ctx.restore();
      }
    }
    const br = opt.breaker;
    if (br && sim.up.breaker) {
      // pedestal boom from the right catwalk; hammer scaled to a real 1.4 m tool, kept readable
      const B = sim.hand.blow, s = clamp(1.0 / mm, 0.3, 0.7); if (!B || B.own) return;   // (own: the machine draws its boom itself)
      const tx = br.x, ty = br.y + (br.on ? (Math.random() - .5) * 3 : 0);
      const l1 = 360, l2 = 330, dx = tx - B.x, dy = ty - B.y, d = clamp(Math.hypot(dx, dy), 60, l1 + l2 - 1);
      const base = Math.atan2(dy, dx), cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), a1 = base + Math.acos(clamp(cosA, -1, 1));
      const ex = B.x + Math.cos(a1) * l1, ey = B.y + Math.sin(a1) * l1, a2 = Math.atan2(ty - ey, tx - ex);
      if (Look.on) { LookM.breaker(ctx, sim, B, { x: ex, y: ey }, { x: tx, y: ty }, a2, s, br.on); return; }
      ctx.save(); ctx.lineCap = 'round';
      ctx.fillStyle = '#3a3936'; ctx.fillRect(B.x - 26, B.y - 12, 52, 34);
      ctx.strokeStyle = '#d99f18'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tx - Math.cos(a2) * 260 * s, ty - Math.sin(a2) * 260 * s); ctx.stroke();
      ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(B.x + 8, B.y + 10); ctx.lineTo((B.x + ex) / 2, (B.y + ey) / 2 + 14); ctx.stroke();
      ctx.translate(tx, ty); ctx.rotate(a2);
      ctx.fillStyle = '#2b2f33'; ctx.fillRect(-260 * s, -40 * s, 200 * s, 80 * s);
      ctx.fillStyle = '#c9c9c4'; ctx.fillRect(-60 * s, -14 * s, 60 * s, 28 * s);
      ctx.restore();
    }
  }

  // ---------- effects ----------
  function consumeFx(sim, L) {
    puffs = 0;
    for (const e of sim.fx) {
      if (e._r) continue; e._r = 1;
      const mat = e.mat ? MATS[e.mat] : null;
      const col = mat ? mixc(mat.fresh, [214, 206, 190], 0.5) : [214, 206, 190];
      if (e.t === 'dust') { const k = sim.up.dust ? 0.3 : 1, m = Math.min(1.1, e.amount) * k; puff(e.x, e.y, 1 + m * 3, 55 + m * 25, 11 + m * 8, col); }   // water spray keeps most of it down
      else if (e.t === 'motorSmoke') smoke(e.x, e.y, e.hot);
      else if (e.t === 'crush') { puff(e.x, e.y, 2 + Math.min(3, e.mass * 0.3), 75, 15, col); if (Look.on) for (let i = Math.min(7, 2 + e.mass * 0.5); i > 0; i--) chip(e.x, e.y, col); else fxp.flashes.push({ x: e.x, y: e.y, life: 0, max: 0.12, r: 20 + Math.min(80, e.size / sim.mmpx * 0.3) }); }
      else if (e.t === 'sledge') { for (let i = 0; i < 8; i++) chip(e.x, e.y, col); if (e.onSteel) spark(e.x, e.y, 16); }
      else if (e.t === 'breaker') { if (e.hit) chip(e.x, e.y, col); }
      else if (e.t === 'sparks') spark(e.x, e.y, 10);
      else if (e.t === 'guardHit') { spark(e.x, e.y, 4 + Math.min(10, e.E / 300)); }
      else if (e.t === 'guardBroken' || e.t === 'overspill') { spark(e.x || -40, e.y || 0, 14); puff(e.x || -40, e.y || 0, 8, 90, 26, col); }
      else if (e.t === 'chip') { for (let i = 0; i < 4; i++) chip(e.x, e.y, col); puff(e.x, e.y, 2 + Math.min(5, e.mass * 2), 60, 14, col); }
      else if (e.t === 'spall' || e.t === 'split') { for (let i = 0; i < 6; i++) chip(e.x, e.y, col); puff(e.x, e.y, 6, 70, 18, col); }
      else if (e.t === 'toggle') { puff(e.x, e.y, 14, 140, 40, [120, 116, 110]); }
      else if (e.t === 'impact' && e.v > 2.2 && e.m > 1 && !e.belt) puff(e.x, e.y, 1, 30, 10, col);
      else if (e.t === 'magnet') { spark(e.x, e.y, 6); magNew = true; }
    }
  }
  // A big block breaks in many places at once. Its dust is a puff round the stone, never a cloud that hides the jaw: a few new wisps a picture, fewer the more there are in the air
  let puffs = 0; const PUFFS = 7, AIR = 46;
  function puff(x, y, n, spd, size, col) {
    n = Math.min(n, PUFFS - puffs, (AIR - fxp.dust.length) * 0.4 + 1); puffs += Math.max(0, Math.ceil(n));
    for (let i = 0; i < n; i++) { if (fxp.dust.length > (Look.on ? 110 : 260)) fxp.dust.shift(); const a = Math.random() * TAU, s = spd * (0.3 + Math.random()); fxp.dust.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 25, r: size * (0.5 + Math.random()), life: 0, max: 1.2 + Math.random() * 2, col }); }
  }
  // smoke from a hot motor: a few dark wisps that rise. Not counted with the dust, which is thinned out when the jaw is busy, and denser than it: dust at a third was not seen against the concrete
  function smoke(x, y, hot) { if (fxp.dust.length > 110) fxp.dust.shift(); fxp.dust.push({ x: x + (Math.random() - 0.5) * 44, y, vx: 14 + Math.random() * 26, vy: -70 - Math.random() * 50, r: (hot ? 22 : 13) * (0.8 + Math.random() * 0.5), life: 0, max: hot ? 2.2 : 1.6, col: hot ? [38, 37, 39] : [96, 95, 97], thick: hot ? 2.9 : 2 }); }
  function chip(x, y, col) { if (fxp.chips.length > 140) fxp.chips.shift(); const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, s = 200 + Math.random() * 600; fxp.chips.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + Math.random() * 2.5, rot: Math.random() * 6, vr: (Math.random() - .5) * 30, life: 0, max: 0.5 + Math.random() * 0.6, col }); }
  function spark(x, y, n) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.8, s = 300 + Math.random() * 700; fxp.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.2 + Math.random() * 0.35 }); } }
  function drawFxBack(L) {
    for (const f of fxp.flashes) { const k = f.life / f.max; ctx.fillStyle = `rgba(255,240,210,${0.25 * (1 - k)})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + k), 0, TAU); ctx.fill(); }
  }
  // The dust, the flying chips and the sparks. All dust is drawn from one sheet of tinted puffs, and the chips from the same sheet
  let dustC = null; const DUST_BIG = 36;   // (pixels of the screen, half a puff)
  function drawFxFront(L, dt) {
    const g = 2400, nu = Look.on, D = fxp.dust, few = Math.min(1, 70 / D.length), keep = 0.97, al = ctx.globalAlpha; puffLight(L);
    let w = 0;
    for (let i = 0; i < D.length; i++) { const d = D[i]; d.life += dt; if (d.life > d.max) continue; D[w++] = d; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= keep; d.vy = d.vy * keep - 8 * dt; if (d.pg !== puffGen) puffFor(d, L); }
    D.length = w;
    const C = fxp.chips; w = 0;
    for (let i = 0; i < C.length; i++) { const c = C[i]; c.life += dt; if (c.life > c.max) continue; C[w++] = c; c.vy += g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; if (c.pg !== puffGen) puffFor(c, L, true); }
    C.length = w;
    if (!RC_X.dust && D.length) {
      // seen close, the big soft puffs lie on top of each other and cover the screen many times over. Then they are put together on a
      // small canvas (a third of the size: they have no detail to lose) and laid on once
      const Z3 = base ? bz : 0, sw = cv.width, sh = cv.height, wh = nu ? 1.7 : 2; let area = 0;
      if (base) for (let i = 0; i < D.length; i++) { const d = D[i], k = d.life / d.max, q = d.r * (1 + k * 2.4) * (nu ? 1.2 + k * 0.6 : 1); if (q * Z3 > DUST_BIG && !hid(d.x, d.y, q)) area += Math.min(q * q * 2 * wh * Z3 * Z3, sw * sh); }
      const low = area > sw * sh * 1.2 && !RC_X.dustFull; let lg = null, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      if (low) { const w3 = Math.ceil(sw / 3), h3 = Math.ceil(sh / 3); if (!dustC || dustC.width !== w3 || dustC.height !== h3) { drop(dustC); dustC = off(w3, h3); } lg = dustC.getContext('2d'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, w3, h3); lg.setTransform(bz / 3, 0, 0, bz / 3, bx / 3, by / 3); }
      for (let i = D.length - 1; i >= 0; i--) {
        const d = D[i], k = d.life / d.max, r = d.r * (1 + k * 2.4), q = nu ? r * (1.2 + k * 0.6) : r; if (hid(d.x, d.y, q * 1.4)) continue;
        const a = (nu ? 0.3 * (d.thick ? 1 : few) * (1 - k) * (k < 0.12 ? k * 8.3 : 1) : 0.34 * (1 - k) * (k < 0.1 ? k * 10 : 1)) * (d.thick || 1); if (a < 0.002) continue;
        const S = d.pp, n = nu ? PN - 1 : 63, x = d.x - q, y = nu ? d.y - q * 0.85 - k * 26 : d.y - q, h = q * wh; let g = ctx;
        if (low && q * Z3 > DUST_BIG) { g = lg; g.globalAlpha = a; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + q * 2); y1 = Math.max(y1, y + h); } else g.globalAlpha = al * a;
        g.drawImage(puffSheet, S.x + 0.5, S.y + 0.5, n, n, x, y, q * 2, h);
      }
      if (low && x1 > x0) {   // (only the part that has dust, on whole pixels of the small canvas)
        const X0 = clamp(Math.floor((x0 * bz + bx) / 3), 0, dustC.width), Y0 = clamp(Math.floor((y0 * bz + by) / 3), 0, dustC.height), X1 = clamp(Math.ceil((x1 * bz + bx) / 3), 0, dustC.width), Y1 = clamp(Math.ceil((y1 * bz + by) / 3), 0, dustC.height);
        if (X1 > X0 && Y1 > Y0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = al; ctx.drawImage(dustC, X0, Y0, X1 - X0, Y1 - Y0, X0 * 3, Y0 * 3, (X1 - X0) * 3, (Y1 - Y0) * 3); unspot(); }
      }
    }
    ctx.globalAlpha = al;
    if (C.length) {
      const m = base ? null : ctx.getTransform();
      for (let i = C.length - 1; i >= 0; i--) {
        const c = C[i], S = c.pp; if (hid(c.x, c.y, 6)) continue;
        if (base) spot(c.x, c.y, c.rot); else { const u = Math.cos(c.rot), v = Math.sin(c.rot); ctx.setTransform(m.a * u + m.c * v, m.b * u + m.d * v, m.c * u - m.a * v, m.d * u - m.b * v, m.a * c.x + m.c * c.y + m.e, m.b * c.x + m.d * c.y + m.f); }
        ctx.drawImage(puffSheet, S.x + 2, S.y + 2, 4, 4, -c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
      }
      if (base) unspot(); else ctx.setTransform(m);
    }
    const Q = fxp.sparks; w = 0;
    for (let i = 0; i < Q.length; i++) { const s = Q[i]; s.life += dt; if (s.life > s.max) continue; Q[w++] = s; s.vy += g * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    Q.length = w;
    if (w) {   // in five steps of brightness, one path each
      ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2;
      for (let t = 0; t < 5; t++) { let any = false; for (let i = 0; i < w; i++) { const s = Q[i]; if (Math.min(4, (1 - s.life / s.max) * 5 | 0) !== t) continue; if (!any) { ctx.beginPath(); any = true; } ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.018, s.y - s.vy * 0.018); } if (any) { ctx.globalAlpha = al * (t + 0.5) / 5; ctx.stroke(); } }
      ctx.globalAlpha = al;
    }
    for (let i = fxp.flashes.length - 1; i >= 0; i--) { const f = fxp.flashes[i]; f.life += dt; if (f.life > f.max) fxp.flashes.splice(i, 1); }
  }
  // The sheet of puffs: a place for each tint (New: and each of the four torn wisps). The light drifts all shift, so it is rounded
  // before it is used, and a new tint takes the place of the one used longest ago
  const PN = 96, PS = 768, PC = PS / PN, puffAt = new Map(); let puffSheet = null, puffTmp = null, puffGen = 0, puffKey = '';
  function puffLight(L) { const k = L.col.map(v => Math.round(v * 0.35 / 4)).join() + Look.tag; if (!puffSheet) { puffSheet = off(PS, PS); puffTmp = off(PN, PN); } if (k !== puffKey) { puffKey = k; puffGen++; } }
  function puffFor(d, L, chip) {
    const nu = Look.on, u = chip ? 'c' : nu ? d.v ?? (d.v = Math.random() * 4 | 0) : '', c = d.col, sky = d.thick ? 0.1 : 0.35, lc = chip ? c : [0, 1, 2].map(i => Math.round((c[i] * (1 - sky) + L.col[i] * sky) / 6) * 6), key = (lc[0] | 0) + ',' + (lc[1] | 0) + ',' + (lc[2] | 0) + '|' + u + Look.tag; let S = puffAt.get(key);
    if (S) { puffAt.delete(key); puffAt.set(key, S); }
    else {
      const n = puffAt.size; if (n >= PC * PC) { const k0 = puffAt.keys().next().value; S = puffAt.get(k0); puffAt.delete(k0); puffGen++; S = { x: S.x, y: S.y }; } else S = { x: (n % PC) * PN, y: ((n / PC) | 0) * PN };
      const g = puffSheet.getContext('2d'); g.clearRect(S.x, S.y, PN, PN);
      if (chip) { g.fillStyle = rgb(c); g.fillRect(S.x, S.y, 8, 8); }
      else { const t = puffTmp.getContext('2d'); t.globalCompositeOperation = 'copy'; t.drawImage(nu ? LookM.puff(u) : tex.puff, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = rgb(lc); t.fillRect(0, 0, PN, PN); g.drawImage(puffTmp, S.x, S.y); }
      puffAt.set(key, S);
    }
    d.pp = S; d.pg = puffGen;
  }
  // The machine is cut open towards us, so the room between the jaws (and the bowl and the head) has its side plate and roof in real life: no rain or snow is seen
  // falling in there, only outside it and down into the opening. dry(x, y): is this point of the picture in there
  function dryIn(sim, C) {
    const box = (a, t, b, u) => { const x0 = C.ox + a * C.Z, x1 = C.ox + b * C.Z, y0 = C.oy + t * C.Z, y1 = C.oy + u * C.Z; return (x, y) => x > x0 && x < x1 && y > y0 && y < y1; };
    if (sim.isPlant === 'gyr') return box(-950, -560, 1130, 2130);   // (the crusher stands in a hall under the level the trucks are on: it snowed in there. Ørjan, 1.1.2027)
    if (sim.isPlant && !(sim.hand && sim.isPlant === 'cone')) return box(-130, 0, 830, 1200);   // (the machines of bench_draw.js stand in a house of their own)
    if (sim.isPlant) { const H = sim.hand, M = H && H.mouth; if (!M || sim.isPlant !== 'cone') return null; const x0 = C.ox + (M.x0 - 90) * C.Z, x1 = C.ox + (M.x1 + 90) * C.Z, y0 = C.oy + (M.y + 40) * C.Z, y1 = C.oy + 850 * C.Z; return (x, y) => x > x0 && x < x1 && y > y0 && y < y1; }
    const G = Machine.G, xl = C.ox + (G.E0.x - 20) * C.Z, k = (G.FX - G.E0.x - 150) / (G.BOT - G.TOP), xr = C.ox + (G.FX + 30) * C.Z, y0 = C.oy + (G.TOP + 20) * C.Z, y1 = C.oy + (G.BOT + 20) * C.Z;
    const p0 = C.ox + (G.BELT_X0 - 60) * C.Z, p1 = C.ox + (G.BELT_X1 + 50) * C.Z, y2 = C.oy + (G.BELT_Y + 50) * C.Z;   // (the pit with the belt is under the machine)
    return (x, y) => y > y0 && (y < y1 ? x < xr && x > xl + (y - y0) * k : y < y2 && x > p0 && x < p1);
  }
  function drawWeather(w, dt, dry) {
    if (w.kind === 'rain' || w.kind === 'snow') {
      const snow = w.kind === 'snow';
      while (fxp.drops.length < (snow ? 90 : 140)) fxp.drops.push({ x: Math.random() * W, y: Math.random() * H, v: snow ? 60 + Math.random() * 60 : 900 + Math.random() * 500, s: Math.random() });
      ctx.strokeStyle = snow ? 'rgba(255,255,255,.85)' : 'rgba(210,220,230,.35)'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath();   // all of them in one path
      for (const d of fxp.drops) {
        d.y += d.v * dt; d.x += (snow ? Math.sin(d.y * 0.02 + d.s * 6) * 30 : -60) * dt;
        if (d.y > H) { d.y = -10; d.x = Math.random() * W; }
        if (dry && (dry(d.x, d.y) || !snow && dry(d.x - 4, d.y + 18))) continue;
        if (snow) { const r = 1.4 + d.s * 1.8; ctx.moveTo(d.x + r, d.y); ctx.arc(d.x, d.y, r, 0, TAU); }
        else { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y + 18); }
      }
      if (snow) ctx.fill(); else ctx.stroke();
    } else fxp.drops.length = 0;
  }
  function viewInfo() { return view; }
  // ---------- a machine made ready before it is opened: its pictures are painted one at a time, while nothing depends on the time ----------
  // stationPrep(sim, C, weather, opt) runs one of its frames on a hidden canvas and leaves it as soon as one new picture is ready (the
  // caches call made()); again and again until a whole frame needs nothing new. Returns true when done. Nothing of the running game is touched
  let PREP = null; const STOP = {};
  const made = () => { if (PREP && performance.now() >= PREP.until) throw STOP; };
  function stationPrep(sim, C, weather, opt) {
    const sky = sim.isPlant ? 'plant|' + skyKeyOf(null, weather) : '';
    if (sky && !(prePl && prePl.key === sky) && !(layers.skyKey === 'plant' && plKey === sky)) {   // the far scene of the cone, the gyratory, the mill and the VSI
      if (prepSky && prepSky.key !== sky) prepSky = null; if (!prepSky) prepSky = { key: sky, gen: skyGen(null, weather, RS) };
      const t0 = performance.now(); let r; do r = prepSky.gen.next(); while (!r.done && performance.now() - t0 < 5); if (r.done) { dropSky(prePl); prePl = Object.assign({ key: sky }, r.value); prepSky = null; } return false;
    }
    if (sim.isPlant) {
      const faceK = 'plant' + weather.kind, gravK = gravKeyOf(weather); if (!faceC.has(faceK)) { addOnce('face|' + faceK, () => faceGen(null, weather, { gneis: 1 }, 9), (c) => { settle(c); keep(faceC, faceK, () => c, layers.face); }); stepJob('face|' + faceK); return false; }
      if (!gravC.has(gravK)) { addOnce('grav|' + gravK, () => gravelGen(weather), (c) => { settle(c); keep(gravC, gravK, () => c, layers.gravel); }); stepJob('grav|' + gravK); return false; }
    }
    const K = sim.isPlant ? PlantKit : BenchKit; if (!K) return true;
    const c = off(8, 8), k0 = { ctx, QK, fr: frameNo, sb: spriteBudget, lb: litBudget, lq: lowQ, ln: lightNow, nw: lookNew, zs: cam.zSettled, zt: cam.zT, sn: Object.assign({}, seen), vw: Object.assign({}, view) };
    PREP = { until: performance.now() + (opt && opt.ms || 0) }; let ok = false;
    try { ctx = c.getContext('2d'); K.frame(sim, C, weather, opt || {}); ok = true; } catch (e) { if (e !== STOP) { PREP = null; throw e; } }
    finally { PREP = null; ctx = k0.ctx; QK = k0.QK; frameNo = k0.fr + 1; spriteBudget = k0.sb; litBudget = k0.lb; lowQ = k0.lq; lightNow = k0.ln; lookNew = k0.nw; cam.zSettled = k0.zs; cam.zT = k0.zt; Object.assign(seen, k0.sn); Object.assign(view, k0.vw); drop(c); }
    return ok;
  }
  const addOnce = (key, gen, done) => { if (!jobs.has(key)) jobs.set(key, { gen: gen(), done }); };
  function stepJob(key) { const j = jobs.get(key); if (!j) return false; const t0 = performance.now(); let r; do r = j.gen.next(); while (!r.done && performance.now() - t0 < 5); if (r.done) { jobs.delete(key); j.done(r.value); } return true; }
  // the sky and the hills of the place that is left are kept for the way back: one set for the jaw, one for the machines
  let prePl = null, plKey = '', prepSky = null; const dropSky = (o) => { if (o) { drop(o.bgA); drop(o.bgB); drop(o.range); } };
  function stashSky() {
    if (!layers.bgA) return; const o = { bgA: layers.bgA, bgB: layers.bgB, range: layers.range }; layers.bgA = layers.bgB = layers.range = null;
    if (layers.skyKey === 'plant') { if (prePl !== o) dropSky(prePl); prePl = Object.assign({ key: plKey }, o); } else { dropSky(preSky); preSky = Object.assign({ key: layers.skyKey }, o); } layers.skyKey = null;
  }
  let PlantKit = null, BenchKit = null;   // set by plant_draw.js (isPlant machines) and bench_draw.js (MachineSim)
  // a machine the player runs himself (stations.js), either kind. C: camera { Z, ox, oy } · opt: { dt, hour, time, shake }
  // a lifting bolt in the stone: the plate against the rock, the shank and the eye the hook goes in. While it is drilled: the drill steel, turning
  function drawBolt(sim, l, mm) {
    const p = sim.boltAt(), u = Math.max(1, 1 / mm * 3.2), g = ctx; g.save(); g.translate(p.x, p.y); g.lineCap = 'round';
    if (l.ph === 'drill') { const j = Math.sin((sim.time || l.t) * 90) * 1.5 * u; g.fillStyle = '#0f1114'; g.beginPath(); g.arc(0, 0, 7 * u, 0, TAU); g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = 9 * u; g.beginPath(); g.moveTo(0, j); g.lineTo(0, -62 * u + j); g.stroke(); g.strokeStyle = '#c3c9cf'; g.lineWidth = 5 * u; g.stroke(); g.fillStyle = '#e2b01f'; g.strokeStyle = '#14161a'; g.lineWidth = 2 * u; g.beginPath(); g.rect(-13 * u, -104 * u + j, 26 * u, 46 * u); g.fill(); g.stroke(); }
    else { g.fillStyle = '#2b2f35'; g.beginPath(); g.ellipse(0, 0, 13 * u, 7 * u, 0, 0, TAU); g.fill(); g.strokeStyle = '#14161a'; g.lineWidth = 9 * u; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -8 * u); g.arc(0, -18 * u, 9 * u, Math.PI / 2, Math.PI / 2 + TAU); g.stroke(); g.strokeStyle = '#c8ced3'; g.lineWidth = 5 * u; g.stroke(); }
    g.restore();
  }
  function station(sim, C, weather, opt) { const K = sim.isPlant ? PlantKit : BenchKit; if (!K) return false; atStation = true; opt = opt || {}; K.frame(sim, C, weather, opt);
    if (sim.hand && (opt.sledge || opt.aim || opt.breaker || sim.pry || sim.lift && sim.lift.b)) { ctx.save(); ctx.setTransform(RS * C.Z, 0, 0, RS * C.Z, C.ox * RS, C.oy * RS); toolC = C; try { drawTools(sim, opt); } finally { toolC = null; ctx.restore(); } }   // the operator's tools, over everything
    return true; }
  let toolC = null;
  /*PLANTS*/
  LookM.bind({ off, drop, pat, makeNoise, seen });
  Look.bind({ powerX, yardOn: Yard.on, turn: () => sprFrame === frameNo ? false : (sprFrame = frameNo, true), get H() { return H; }, get RS() { return RS; }, off, drop, pat, makeNoise, layers, view, drawBenches, drawPickup, plantBox, port: quarryPort, get FB() { return FB; }, get light() { return lightAt(view.hour, view.weather); }, changed() { lastKey = ''; lookNew = true; } });
  return { setPanel, get plant() { return PlantKit; }, get bench() { return BenchKit; }, station, stationPrep, get probe() { return DEV() ? RC_X : null; }, get cropLeft() { return DEV() ? cropLeft : null; }, init, resize, decalFit, plateRects, frame, prewarm, viewInfo, camFor, camBase, setAction, zoomAt, panBy, resetView, showAll, lookAt, pullOut, introView, manBox, man, isZoomed, isFar, yardHit: Yard.hit, yardLayout: Yard.layout, yardNear: Yard.near, showAround: Yard.around, setInsets, darkness, sunset: (m) => SUNSET[m], sunrise: (m) => SUNRISE[m], get RS() { return RS; } };
})();
