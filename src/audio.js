'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   audio.js — all sound is synthesised, no samples.
   Stone and machine are built from noise and very short grains, not
   from notes (31.12.2026, a player: "I want real crusher sound"): a
   break is a sharp snap, a low body and crumbs after it (fracture),
   stone on steel is a damped, crowded clang (plate). Each machine has
   a bed of its own, a loop of hundreds of breaks (beds): the jaw's
   comes in the closing half of the stroke, the cone's is a steady
   roar, the impact crusher's a hail of hits under the rush of the
   rotor. The low thump carries overtones, because a phone plays next
   to nothing below 200 Hz. Hand tools and signals: modal synthesis. Everything goes through a generated quarry
   reverb (rock-wall reflections) and a compressor.
   ============================================================ */
const Sound = (() => {
  let ac = null, out, master = null, comp, rev, revIn, buses = {}, banks = {}, live = {}, on = true, ready = false, voices = 0;
  let SR = 44100;   // set to the context's own rate: phones run at 48 kHz, and a reverb buffer at another rate is refused
  let gen = 0;      // a reset() in the middle of a build stops the old build's remaining steps
  const rnd = Math.random;

  // ---------- offline synthesis helpers ----------
  function buf(sec, fill, ch = 1) {
    const n = Math.max(1, Math.floor(sec * SR)), b = ac.createBuffer(ch, n, SR);
    for (let c = 0; c < ch; c++) fill(b.getChannelData(c), n, c);
    return b;
  }
  // modes: [freq, decay seconds, amp]; click: noise burst length (s) and brightness
  function modal(sec, modes, click = 0.002, bright = 0.6, body = null) {
    return buf(sec, (d, n) => {
      const ph = modes.map(() => rnd() * 6.283);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        for (let k = 0; k < modes.length; k++) { const m = modes[k]; s += m[2] * Math.exp(-t / m[1]) * Math.sin(6.283 * m[0] * t + ph[k]); }
        // contact: raised-cosine force pulse shapes the attack
        const att = t < 0.0015 ? 0.5 - 0.5 * Math.cos(Math.PI * t / 0.0015) : 1;
        s *= att;
        if (t < click * 6) { const w = rnd() * 2 - 1; lp += (w - lp) * bright; s += lp * Math.exp(-t / click) * 0.9; }
        if (body) s += body[1] * Math.exp(-t / body[2]) * Math.sin(6.283 * body[0] * t) * att;
        d[i] = s;
      }
      norm(d, 0.9);
    });
  }
  function norm(d, peak) { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) { const k = peak / m; for (let i = 0; i < d.length; i++) d[i] *= k; } }
  const RATIOS_STONE = [1, 1.58, 2.21, 2.97, 3.82, 4.71, 5.93];
  const RATIOS_PLATE = [1, 1.62, 2.43, 3.31, 4.68, 6.07, 7.9];
  function stoneModes(f0, tau, n = 6) { return RATIOS_STONE.slice(0, n).map((r, i) => [f0 * r * (1 + (rnd() - .5) * 0.06), tau / (1 + i * 0.5), 1 / (1 + i * 0.7) * (0.6 + rnd() * 0.6)]); }
  function plateModes(f0, tau, n = 7) { return RATIOS_PLATE.slice(0, n).map((r, i) => [f0 * r * (1 + (rnd() - .5) * 0.03), tau / (1 + i * 0.25), 1 / (1 + i * 0.45) * (0.5 + rnd() * 0.7)]); }
  function chisel(inRock) {
    return buf(0.2, (d, n) => {
      const f0 = 120 + rnd() * 30, tool = stoneModes(inRock ? 360 + rnd() * 60 : 520 + rnd() * 80, inRock ? 0.012 : 0.03, 4), ph = tool.map(() => rnd() * 6.283);
      let lp = 0, lp2 = 0, grit = 0, hp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, att = t < 0.0012 ? 0.5 - 0.5 * Math.cos(Math.PI * t / 0.0012) : 1;   // a firm 1.2 ms attack, but no ringing
        // the piston's blow through tool and boom: a low thump that drops in pitch
        let v = Math.exp(-t / 0.04) * Math.sin(6.283 * (f0 * t - 140 * t * t)) * 1.0;
        for (let k = 0; k < tool.length; k++) { const m = tool[k]; v += m[2] * (inRock ? 0.5 : 0.6) * Math.exp(-t / m[1]) * Math.sin(6.283 * m[0] * t + ph[k]); }
        // the 'tak' of steel on stone: a very short, mid-bright tick (band-limited noise, ~2–3 kHz, 3 ms)
        hp += ((rnd() * 2 - 1) - hp) * 0.45; v += (hp - lp) * (inRock ? 1.1 : 0.8) * Math.exp(-t / 0.003);
        // the point biting the rock: dark crushing noise (low-passed, ~0.8 kHz) and a few grains cracking off
        lp += ((rnd() * 2 - 1) - lp) * 0.11; lp2 += (lp - lp2) * 0.3;
        v += lp2 * (inRock ? 2.2 : 0.7) * Math.exp(-t / (inRock ? 0.018 : 0.008));
        if (inRock && rnd() < 0.0009 * Math.exp(-t / 0.05)) grit = 0.25 + rnd() * 0.3;
        if (grit > 0.002) { v += grit * (rnd() * 2 - 1) * 0.5; grit *= 0.93; }
        d[i] = v * att;
      }
      norm(d, 0.9);
    });
  }
  // ---- stone, built from grains ----
  // (noise from a table: half a million numbers from Math.random took a slow phone too long)
  const NZ = new Float32Array(32768); for (let i = 0; i < 32768; i++) NZ[i] = rnd() * 2 - 1;
  // one grain: a tiny fracture, over in a few thousandths of a second, so it has a colour but no note. wrap: for a loop, what runs past the end goes on at the start
  function grain(d, n, i0, f, tau, a, noise = 0.5, wrap = false) {
    const len = Math.min(Math.floor(tau * 4.5 * SR), wrap ? n : n - i0), k = Math.exp(-1 / (tau * SR)), c = 2 * Math.cos(6.283 * f / SR) * k, k2 = k * k, ph = rnd() * 6.283, s = a * (1 - noise), w = a * noise;
    let y1 = s * Math.sin(ph), y2 = s * Math.sin(ph - 6.283 * f / SR) / k, e = w, q = (rnd() * 32768) | 0, j = i0;   // (a turning number instead of a sine for each sample: a third of the work)
    for (let i = 0; i < len; i++) { d[j] += y1 + e * NZ[q = q + 1 & 32767]; const y = c * y1 - k2 * y2; y2 = y1; y1 = y; e *= k; if (++j >= n) j = 0; }
  }
  // the low body of a blow. The fundamental is too low for a phone; bent (tanh, and a little crooked) it gets the overtones the ear hears it by
  function thump(d, n, i0, f, tau, a, drive = 2.6, wrap = false) {
    const len = Math.min(Math.floor(tau * 4.5 * SR), wrap ? n : n - i0), att = 0.0018 * SR, k = Math.exp(-1 / (tau * SR)), kk = k * k, w = 6.283 * f / SR; let ph = 0, e = 1, dr = 0.55, j = i0;
    for (let i = 0; i < len; i++) { const env = i < att ? e * i / att : e; ph += w * (0.72 + dr); const x = drive * env * (Math.sin(ph) + 0.3), v = x / Math.sqrt(1 + x * x); d[j] += a * (v * 0.75 + (v * v - 0.25 * env) * 0.35) * (env < 0.333 ? env * 3 : 1); e *= k; dr *= kk; if (++j >= n) j = 0; }
  }
  // the snap itself: noise that is there at once and gone in a thousandth of a second or two
  function snap(d, n, i0, tau, a, dull) { let lp = 0; const len = Math.floor(tau * 7 * SR), k = Math.exp(-1 / (tau * SR)); let e = a, q = (rnd() * 32768) | 0; for (let i = 0; i < len && i0 + i < n; i++) { lp += (NZ[q = q + 1 & 32767] - lp) * dull; d[i0 + i] += e * lp * 1.6; e *= k; } }
  // a stone breaks. z: 0 = a fist, 1 = a block of half a metre. Snap, body, and the crumbs that let go after it; hard: more snap (a clean split)
  function fracture(z, hard = 1) {
    const sec = 0.16 + 0.55 * z;
    return buf(sec, (d, n) => {
      snap(d, n, 0, 0.0016 + 0.0022 * z, 1.25 * hard, 0.62 - 0.22 * z);
      for (let k = 0; k < 2 + 3 * z; k++) snap(d, n, Math.floor((0.003 + rnd() * (0.012 + 0.05 * z)) * SR), 0.0012 + rnd() * 0.002, (0.35 + rnd() * 0.6) * hard, 0.5 - 0.15 * z);
      thump(d, n, 0, 235 - 135 * z, 0.018 + 0.05 * z, 0.55 + 0.5 * z);
      const crumbs = 26 + 90 * z; for (let k = 0; k < crumbs; k++) { const t = Math.pow(rnd(), 2.3) * sec * 0.8; grain(d, n, Math.floor(t * SR), (260 + 1500 * Math.pow(rnd(), 1.6)) * (1.25 - 0.55 * z), 0.0014 + rnd() * (0.003 + 0.004 * z), Math.pow(rnd(), 2) * 0.95 * Math.exp(-t / (sec * 0.3)), 0.6); }
      norm(d, 0.9);
    });
  }
  // stone lands on stone: two or three contacts right after each other, dead at once; a heavy one has a thud in it
  function clack(z) {
    const f0 = 1500 - 1230 * Math.pow(z, 0.7);
    return buf(0.05 + 0.22 * z, (d, n) => {
      for (let c = 0; c < 3; c++) { const i0 = c ? Math.floor((0.002 + rnd() * (0.008 + 0.03 * z)) * SR) : 0, a = c ? 0.2 + rnd() * 0.45 : 1; snap(d, n, i0, 0.0007 + 0.0016 * z, a * 0.8, 0.6 - 0.3 * z); for (let k = 0; k < 5; k++) grain(d, n, i0, f0 * (0.6 + rnd() * 1.9), 0.0016 + rnd() * (0.002 + 0.007 * z), a * (0.3 + rnd() * 0.4), 0.3); }
      if (z > 0.4) thump(d, n, 0, 190 - 105 * z, 0.02 + 0.045 * z, z * 0.9);
      norm(d, 0.9);
    });
  }
  // stone on a steel plate: a crowd of partials that die at different speeds, never one that rings on. The liner is bolted down with rock on it
  function plate(z) {
    const f0 = 420 - 300 * z;
    return buf(0.16 + 0.4 * z, (d, n) => {
      snap(d, n, 0, 0.0009 + 0.0012 * z, 0.9, 0.7 - 0.25 * z);
      for (let k = 0; k < 15; k++) { const f = f0 * Math.pow(2, rnd() * 3.6); grain(d, n, 0, f, (0.012 + 0.05 * z) * (0.5 + rnd()) * Math.pow(f0 / f, 0.35), (0.3 + rnd() * 0.5) * Math.pow(f0 / f, 0.4), 0.06); }
      thump(d, n, 0, 180 - 95 * z, 0.018 + 0.04 * z, 0.25 + 0.65 * z);
      norm(d, 0.9);
    });
  }
  // the jaw's stroke: the eccentric throws tonnes of steel over, and the toggle plate seats a moment later
  function stroke() {
    return buf(0.3, (d, n) => {
      thump(d, n, 0, 62 + rnd() * 6, 0.055, 1, 3.4); const c = Math.floor((0.012 + rnd() * 0.006) * SR);
      snap(d, n, c, 0.0022, 0.35, 0.22); for (let k = 0; k < 9; k++) grain(d, n, c, 210 + rnd() * 900, 0.006 + rnd() * 0.012, 0.09 + rnd() * 0.12, 0.35);
      let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR; lp += ((rnd() * 2 - 1) - lp) * 0.045; d[i] += lp * 1.5 * Math.exp(-t / 0.07) * Math.min(1, t / 0.01); }
      norm(d, 0.9);
    });
  }
  // The beds: what goes on inside a machine that has stone in it, as loops of a few seconds. Written round the end, so there is no seam
  // jaw: a slow, uneven crunch, few and heavy. cone: a gravelly roar without holes. hsi: hard hits on steel bars, and splinters against the aprons
  function bed(kind) {
    const sec = kind === 'hsi' ? 2.6 : kind === 'cone' ? 3.1 : 3.7;
    return buf(sec, (d, n) => {
      const at = () => (rnd() * n) | 0, many = (perS, f) => { for (let k = perS * sec; k > 0; k--) f(at()); };
      if (kind === 'jaw') { many(150, (i) => grain(d, n, i, 140 + 900 * Math.pow(rnd(), 2.2), 0.003 + rnd() * 0.01, 0.06 + 0.6 * Math.pow(rnd(), 5), 0.5, true)); many(9, (i) => { thump(d, n, i, 120 + rnd() * 90, 0.025 + rnd() * 0.035, 0.35 + rnd() * 0.5, 2.6, true); for (let k = 0; k < 9; k++) grain(d, n, (i + ((rnd() * 0.05 * SR) | 0)) % n, 260 + 700 * rnd(), 0.004 + rnd() * 0.01, 0.15 + rnd() * 0.25, 0.5, true); }); }
      else if (kind === 'cone') { many(620, (i) => grain(d, n, i, 480 + 3600 * Math.pow(rnd(), 2.0), 0.0012 + rnd() * 0.004, 0.12 + 0.25 * Math.pow(rnd(), 3), 0.6, true)); many(12, (i) => thump(d, n, i, 150 + rnd() * 120, 0.02 + rnd() * 0.02, 0.16 + rnd() * 0.16, 2.6, true)); }
      else { many(52, (i) => { const a = 0.25 + 0.75 * Math.pow(rnd(), 2); grain(d, n, i, 900, 0.0012, a, 1, true); for (let k = 0; k < 4; k++) grain(d, n, i, 330 + 1700 * rnd(), 0.003 + rnd() * 0.009, a * 0.35, 0.1, true); if (a > 0.6) thump(d, n, i, 150 + rnd() * 50, 0.016, a * 0.5, 2.6, true); }); many(210, (i) => grain(d, n, i, 1100 + 1500 * rnd(), 0.001 + rnd() * 0.0015, 0.05 + 0.12 * rnd(), 0.6, true)); }
      // inside a steel shell with a hopper of stone on top: the hiss does not come out (twice round, so the seam is right too)
      const k = kind === 'hsi' ? 0.42 : kind === 'cone' ? 0.5 : 0.22; let lp = 0, l2 = 0; for (let i = -4000; i < n; i++) { const j = i < 0 ? i + n : i; lp += (d[j] - lp) * k; l2 += (lp - l2) * k; if (i >= 0) d[i] = l2; }
      norm(d, 0.9);
    });
  }
  // the rush of a fast rotor: air cut by the bars, a band of noise and not a note. One second at full speed; it is played slower and faster with the shaft
  function rotorLoop() {
    return buf(2, (d, n) => {
      const R = [[430, 0.13, 1], [870, 0.1, 0.8], [1390, 0.1, 0.6]].map(([f, bw, a]) => ({ c: 2 * Math.cos(6.283 * f / SR) * (1 - bw * f * 3.14 / SR), r: (1 - bw * f * 3.14 / SR) ** 2, a: a * f / 430, x: 0, y: 0 })), pre = Math.floor(0.2 * SR);
      const fade = Math.floor(0.05 * SR), tail = new Float32Array(fade);
      for (let i = -pre; i < n + fade; i++) { const w = (rnd() * 2 - 1); let v = 0; for (const q of R) { const y = w + q.c * q.x - q.r * q.y; q.y = q.x; q.x = y; v += y * q.a; } const ph = ((i / SR * 27) % 1 + 1) % 1; v = v * (0.65 + 0.7 * Math.exp(-ph * 5)); if (i >= n) tail[i - n] = v; else if (i >= 0) d[i] = v; }
      for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = d[i] * k + tail[i] * (1 - k); }
      norm(d, 0.8);
    });
  }
  // a load slides off a steel body: stones scraping and knocking on hollow plate
  function onBody(d, n, i, a, wrap) { for (let k = 0; k < 4; k++) grain(d, n, i, 150 * Math.pow(2, rnd() * 3.4), 0.006 + rnd() * 0.02, a * (0.25 + rnd() * 0.4), 0.15, wrap); grain(d, n, i, 900, 0.0014, a * 0.7, 1, wrap); }
  // rain: single drops on gravel and steel, not a rush. (It was white noise, 10 dB over all the rest when the crusher stood still. Ørjan, 1.1.2027)
  function rainLoop() { return buf(5, (d, n) => { for (let k = 0; k < 620; k++) { const a = Math.pow(rnd(), 3); grain(d, n, (rnd() * n) | 0, 420 + 1500 * Math.pow(rnd(), 1.6), 0.002 + rnd() * 0.005, 0.05 + 0.5 * a, 0.35, true); } norm(d, 0.8); }); }
  function slideLoop() { return buf(2.3, (d, n) => { for (let k = 0; k < 230; k++) onBody(d, n, (rnd() * n) | 0, 0.1 + 0.7 * Math.pow(rnd(), 3), true); for (let k = 0; k < 520; k++) grain(d, n, (rnd() * n) | 0, 400 + 1500 * rnd(), 0.002 + rnd() * 0.003, 0.07 + rnd() * 0.15, 0.8, true); norm(d, 0.85); }); }
  function avalanche(sec) {
    return buf(sec, (d, n) => {
      const env = (t) => Math.min(1, t / 0.2) * Math.pow(1 - t / sec, 1.3), T = () => sec * 0.92 * Math.pow(rnd(), 1.25);
      for (let k = 0; k < 95 * sec; k++) { const t = T(); onBody(d, n, Math.floor(t * SR), env(t) * (0.15 + 0.7 * Math.pow(rnd(), 3)), false); }
      for (let k = 0; k < 9 * sec; k++) { const t = T(); thump(d, n, Math.floor(t * SR), 80 + rnd() * 60, 0.04 + rnd() * 0.05, env(t) * (0.5 + rnd() * 0.6)); }
      for (let k = 0; k < 330 * sec; k++) { const t = T(); grain(d, n, Math.floor(t * SR), 300 + 1500 * Math.pow(rnd(), 1.5), 0.002 + rnd() * 0.004, env(t) * (0.05 + rnd() * 0.25), 0.7); }
      norm(d, 0.9);
    });
  }
  function noiseBuf(sec, k = 1) { return buf(sec, (d, n) => { let lp = 0; for (let i = 0; i < n; i++) { lp += ((rnd() * 2 - 1) - lp) * k; d[i] = lp; } norm(d, 0.9); }); }
  // seagull: a swooping, slightly rough cry ("kjau")
  function gull() {
    return buf(0.9, (d, n) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, u = t / 0.9;
        const f = u < 0.25 ? 1050 + u * 2200 : 1600 - (u - 0.25) * 1300;
        ph += 6.283 * f * (1 + 0.012 * Math.sin(6.283 * 31 * t)) / SR;
        const env = Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 1.5;
        d[i] = env * (Math.sin(ph) * 0.6 + Math.sin(2 * ph) * 0.3 + Math.sin(3 * ph) * 0.15 + (rnd() - .5) * 0.15);
      }
      norm(d, 0.7);
    });
  }
  function chirp() {
    return buf(0.35, (d, n) => {
      let ph = 0; const f0 = 3000 + rnd() * 2500, k = (rnd() - .5) * 6000;
      for (let i = 0; i < n; i++) { const t = i / SR; const seg = (t * 14) % 1; const f = f0 + k * seg; ph += 6.283 * f / SR; d[i] = Math.sin(ph) * Math.sin(Math.PI * seg) * (t < 0.3 ? 1 : 0) * (Math.floor(t * 14) % 2 ? 0.2 : 1); }
      norm(d, 0.5);
    });
  }
  // ---- loops tuned to be heard on a phone speaker (little below 150 Hz) ----
  // electric motor: the hum of the plates (100 Hz and its overtones, each a little unsteady) under the noise of its own fan, which is most of what you hear
  function motorLoop() {
    return buf(2, (d, n) => {
      const H = [[100, .5], [200, .34], [300, .2], [400, .13], [600, .09]], ph = H.map(() => rnd() * 6.283); let lp = 0, l2 = 0, l3 = 0;
      for (let i = 0; i < n; i++) { const t = i / SR; let v = 0; for (let k = 0; k < H.length; k++) v += H[k][1] * Math.sin(6.283 * H[k][0] * t + ph[k] + 1.1 * Math.sin(6.283 * (k + 1.5) * t)); lp += ((rnd() * 2 - 1) - lp) * 0.13; l2 += (lp - l2) * 0.13; l3 += (l2 - l3) * 0.012; d[i] = v * 0.5 + (l2 - l3) * 4.2; }
      norm(d, 0.8);
    });
  }
  // vibrating feeder: an unbalanced-mass motor shakes the steel pan ~16 times a second. No two strokes ring alike: the stones on it move
  function feederLoop() {
    return buf(2, (d, n) => {
      const strokes = 32;
      for (let k = 0; k < strokes; k++) {
        const i0 = Math.floor((k + 0.5 + (rnd() - .5) * 0.16) / strokes * n), a = 0.6 + rnd() * 0.5;
        for (let m = 0; m < 8; m++) grain(d, n, i0, 170 * Math.pow(2, rnd() * 2.8), 0.007 + rnd() * 0.013, a * (0.2 + rnd() * 0.3), 0.3, true);
        for (let r = 0; r < 7; r++) grain(d, n, i0 + Math.floor(rnd() * n / strokes), 700 + 1500 * rnd(), 0.0012 + rnd() * 0.003, 0.08 + 0.3 * rnd() * rnd(), 0.5, true);
      }
      let lp = 0, l2 = 0; for (let i = 0; i < n; i++) { lp += ((rnd() * 2 - 1) - lp) * 0.06; l2 += (lp - l2) * 0.06; d[i] += l2 * 1.6 * (1 + 0.6 * Math.sin(6.283 * 16 * i / SR)); }
      norm(d, 0.8);
    });
  }
  // diesel engine: firing pulses (6 cylinders at ~800 rpm idle = 40 Hz) through an exhaust/body resonance
  function dieselLoop() {
    return buf(1, (d, n) => {
      const fire = 40;
      let lp = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, ph = (t * fire) % 1, cyl = Math.floor(t * fire) % 6;
        const pulse = Math.exp(-ph * 9) * (0.75 + 0.25 * Math.sin(cyl * 1.7));
        lp += ((rnd() * 2 - 1) - lp) * 0.3;
        const x = pulse * (0.7 + 0.6 * lp);
        // two-pole resonance around 160 Hz and a rasp around 700 Hz
        b1 += (x - b1) * 0.12; b2 += (b1 - b2) * 0.12;
        d[i] = b2 * 2.2 + x * 0.35 + 0.3 * lp * pulse;
      }
      norm(d, 0.8);
    });
  }
  // rock grinding against the plate: a gritty scrape
  function scrape(sec) {
    return buf(sec, (d, n) => {
      let lp = 0, hp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, env = Math.sin(Math.PI * Math.min(1, t / sec)) * (0.6 + 0.4 * Math.sin(6.283 * 23 * t));
        const w = rnd() * 2 - 1; lp += (w - lp) * 0.25; hp = lp - hp * 0.0;
        d[i] = env * lp * (rnd() < 0.02 ? 3 : 1);
      }
      norm(d, 0.7);
    });
  }

  // ---- signals and UI ----
  // air horn: two slightly detuned reeds, rich in harmonics, through a body resonance
  function horn(sec) {
    return buf(sec, (d, n) => {
      const f1 = 311, f2 = 316 * 1.003; let b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, env = Math.min(1, t / 0.04) * Math.min(1, (sec - t) / 0.12);
        let v = 0; for (let h = 1; h <= 9; h++) v += (Math.sin(6.283 * f1 * h * t) + Math.sin(6.283 * f2 * h * t)) / (h * 0.9);
        b1 += (v - b1) * 0.35; b2 += (b1 - b2) * 0.35;
        d[i] = env * (b2 * 0.7 + v * 0.1);
      }
      norm(d, 0.85);
    });
  }
  // a short bright chime of three notes
  function chime() {
    return buf(1.1, (d, n) => {
      const notes = [[523, 0], [659, 0.11], [784, 0.22]];
      for (let i = 0; i < n; i++) {
        const t = i / SR; let v = 0;
        for (const [f, t0] of notes) if (t >= t0) { const u = t - t0; v += Math.exp(-u * 4.5) * (Math.sin(6.283 * f * u) + 0.3 * Math.sin(6.283 * f * 2 * u) + 0.12 * Math.sin(6.283 * f * 3 * u)); }
        d[i] = v * Math.min(1, t / 0.004);
      }
      norm(d, 0.7);
    });
  }
  // till: a mechanical click and a bell
  function cash() {
    return buf(0.7, (d, n) => {
      const bell = plateModes(2350, 0.3, 5);
      for (let i = 0; i < n; i++) {
        const t = i / SR; let v = 0;
        if (t < 0.03) v += (rnd() * 2 - 1) * Math.exp(-t / 0.006) * 0.8;
        if (t > 0.06) { const u = t - 0.06; for (const m of bell) v += m[2] * Math.exp(-u / m[1]) * Math.sin(6.283 * m[0] * u) * 0.5; }
        d[i] = v;
      }
      norm(d, 0.6);
    });
  }
  // overload buzzer: a rough 420 Hz square with a slow tremolo
  function buzz() {
    return buf(0.6, (d, n) => {
      for (let i = 0; i < n; i++) { const t = i / SR, env = Math.min(1, t / 0.01) * Math.min(1, (0.6 - t) / 0.03), tr = 0.6 + 0.4 * Math.sin(6.283 * 9 * t); d[i] = env * tr * (Math.sign(Math.sin(6.283 * 420 * t)) * 0.6 + 0.3 * Math.sin(6.283 * 630 * t)); }
      norm(d, 0.5);
    });
  }
  function click() { return buf(0.04, (d, n) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR; lp += ((rnd() * 2 - 1) - lp) * 0.3; d[i] = lp * Math.exp(-t / 0.006) + 0.4 * Math.sin(6.283 * 1800 * t) * Math.exp(-t / 0.004); } norm(d, 0.7); }); }

  function impulseResponse() {
    // quarry: a few discrete reflections from rock faces, then a dark diffuse tail.
    // 1.2 s (was 2.4 s: the convolver's cost grows with the length); the last 0.3 s fade out so the tail does not stop dead
    const sec = 1.2;
    return buf(sec, (d, n, c) => {
      const taps = [[0.031, .5], [0.047, .35], [0.068, .42], [0.093, .3], [0.121, .26], [0.166, .2], [0.214, .14]];
      for (const [t, a] of taps) { const i = Math.floor((t + (c ? 0.004 : 0)) * SR); d[i] += a * (c ? 0.9 : 1); }
      let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / SR; const k = 0.5 * Math.exp(-t * 1.4) * Math.min(1, (sec - t) / 0.3); lp += ((rnd() * 2 - 1) - lp) * (0.35 * Math.exp(-t * 1.2) + 0.05); d[i] += lp * k * (t > 0.02 ? 1 : 0); }
      norm(d, 0.7);
    }, 2);
  }

  // ---------- recorded-like sounds (sounds.js, ElevenLabs, 1.1.2027) ----------
  // The synthesised sounds above are always made first, and the game sounds with them from the start. Then these are decoded one at a time in the background, and each takes the
  // place of the synthesised one at the same loudness. One that cannot be decoded is left out: the synthesised one stays. put: bank, and where in it. loop: laid end over start.
  // g: turned down, where the new one has more of what a phone speaker and the ear hear (measured A-weighted) than the one it replaces
  const REAL = [
    { f: ['crack0', 'crack1', 'crack2'], put: (b, B) => { B.crack = b; for (let i = 0; i < 3; i++) B.crunch[6 + i] = b[i % b.length]; }, like: (B) => B.crack[0] },
    { f: ['plateB0', 'plateB1', 'plateB2'], put: (b, B) => { B.plate[3] = b; B.plate[4] = b; }, like: (B) => B.plate[4][0] },
    { f: ['plateS0', 'plateS1'], put: (b, B) => { B.plate[1] = b; }, like: (B) => B.plate[1][0] },
    { f: ['sledge0', 'sledge1'], put: (b, B) => { B.sledge = b; }, like: (B) => B.sledge[0] },
    { f: ['brk0', 'brk1', 'brk2', 'brk3', 'brk4'], g: 0.65, put: (b, B) => { B.breaker = b; }, like: (B) => B.breaker[0] },
    { f: ['dump0', 'dump1'], g: 0.65, put: (b, B) => { B.avalanche = b; }, like: (B) => B.avalanche[0] },
    { f: ['chain0', 'chain1'], put: (b, B) => { B.chainLong = b; }, like: (B) => B.chain[0] },
    { f: ['start'], put: (b, B) => { B.runUp = b[0]; }, rms: 0.14 }, { f: ['stop'], put: (b, B) => { B.runDown = b[0]; }, rms: 0.14 },
    { f: ['jaw'], loop: 1, g: 0.45, put: (b, B) => { B.realJaw = b[0]; }, like: (B) => B.bedJaw }, { f: ['cone'], loop: 1, g: 0.72, put: (b, B) => { B.realCone = b[0]; }, like: (B) => B.bedCone },
    { f: ['hsi'], loop: 1, g: 0.8, put: (b, B) => { B.realHsi = b[0]; }, like: (B) => B.bedHsi }, { f: ['gyr'], loop: 1, g: 0.5, put: (b, B) => { B.realGyr = b[0]; }, like: (B) => B.bedJaw },
    { f: ['rolls'], loop: 1, put: (b, B) => { B.realRolls = b[0]; }, like: (B) => B.bedCone }, { f: ['mill'], loop: 1, g: 0.8, put: (b, B) => { B.realMill = b[0]; }, like: (B) => B.bedHsi },
    { f: ['belt'], loop: 1, put: (b, B) => { B.beltLoop = b[0]; }, rms: 0.1 }, { f: ['feeder'], loop: 1, g: 0.8, put: (b, B) => { B.feederLoop = b[0]; }, like: (B) => B.feederLoop },
    { f: ['diesel'], loop: 1, g: 0.35, put: (b, B) => { B.dieselLoop = b[0]; }, like: (B) => B.dieselLoop }, { f: ['drill'], loop: 1, put: (b, B) => { B.drillLoop = b[0]; }, rms: 0.2 }
  ];
  // how loud: a loop by all of it, a single sound by its loudest twentieth of a second
  function loud(d, one) {
    const n = d.length, h = one ? Math.min(n, Math.floor(SR * 0.05)) : n; let s = 0, m = 0; for (let i = 0; i < n; i++) { s += d[i] * d[i]; if (i >= h) s -= d[i - h] * d[i - h]; if (s > m) m = s; } return Math.sqrt((one ? m : s) / h) || 1e-6;
  }
  function fitLevel(b, loop, want) {   // b: a decoded AudioBuffer. Returns one of ours, mono, at the level `want`, never over 0.95
    const x = b.getChannelData(0), skip = loop ? Math.floor(SR * 0.06) : 0, L = loop ? Math.floor(SR * 0.25) : 0, n = x.length - skip - (loop ? Math.floor(SR * 0.04) : 0) - L; if (!(n > SR * 0.1)) return null;
    const r = ac.createBuffer(1, n, b.sampleRate), d = r.getChannelData(0); for (let i = 0; i < n; i++) d[i] = x[skip + i];
    for (let i = 0; i < L; i++) { const k = i / L; d[i] = d[i] * Math.sin(k * Math.PI / 2) + x[skip + n + i] * Math.cos(k * Math.PI / 2); }   // (what comes after the end, over the start: no seam)
    let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i])); if (!(p > 1e-4)) return null; const g = Math.min(want / loud(d, !loop), 0.95 / p); for (let i = 0; i < n; i++) d[i] *= g; return r;
  }
  function realSounds(g0) {
    if (banks.real || typeof SOUNDS === 'undefined') return; const B = banks, C = ac; let k = 0;
    const decode = (name) => new Promise((ok, no) => {
      const s = atob(SOUNDS[name]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      const p = C.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.then(ok, no); setTimeout(() => no(new Error('decode: no answer')), 8000);   // (older iPhones only know the callbacks)
    });
    const next = () => {
      if (g0 !== gen || C !== ac) return;
      if (k >= REAL.length) { B.real = true; if (machOn) stopMachine(); return; }   // (the loops are built again with the new sounds at the next picture)
      const q = REAL[k++], out = [], n = q.f.filter(f => SOUNDS[f]); let i = 0;
      const one = () => {
        if (g0 !== gen || C !== ac) return;
        if (i >= n.length) { if (out.length) try { q.put(out, B); } catch (e) { /* the synthesised one stays */ } setTimeout(next, 30); return; }
        decode(n[i++]).then((b) => { if (g0 !== gen || C !== ac) return; try { const r = fitLevel(b, q.loop, q.rms || (q.g || 1) * loud(q.like(B).getChannelData(0), !q.loop)); if (r) out.push(r); } catch (e) { /* ignore */ } }, () => {}).then(() => setTimeout(one, 10));
      };
      one();
    };
    setTimeout(next, 400);
  }

  // ---------- setup ----------
  // Mobile browsers and in-app web views only let audio start inside a touch. Every touch tries to
  // wake the context and plays one silent sample, which is what unlocks some web views.
  // (21.12) resume() answers with a promise; iPhone refuses it outside a touch ("Failed to start the audio device") when the
  // player comes back to the app. That is expected: the next touch tries again (unlock), so do not report it as an error.
  function resumeAc() { try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
  function suspendAc() { try { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
  function unlock() {
    if (!ac) return;
    try {
      if (ac.state !== 'running' && on) resumeAc();   // sound off: the context stays asleep (see update)
      const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, ac.sampleRate); s.connect(ac.destination); s.start(0);
    } catch (e) { /* ignore */ }
  }
  let hooked = false;
  function hook() {
    if (hooked) return; hooked = true;
    for (const ev of ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click']) document.addEventListener(ev, unlock, { capture: true, passive: true });
    // (12.12) the app put away = silence: suspend the context when the page is hidden or the iPhone/Android app goes to the
    // background (Capacitor 'pause' – the web view does not always fire visibilitychange), wake it again when it comes back
    // (12.12b) also silence the output first: on some Android web views suspend() alone did not stop it
    const sleep = () => { try { if (out) { out.gain.cancelScheduledValues(0); out.gain.value = 0; } if (ac && ac.state === 'running') suspendAc(); } catch (e) {} };
    const wake = () => { try { if (out) out.gain.value = on ? GAIN : 0; } catch (e) {} away = true; unlock(); };
    // (28.12) back from another app: an iPhone can say 'running' and still be silent. So the first touch builds a new context there, as after an ad, with the finished
    // sounds taken along (no work, no pause). On other phones only when the clock of the old one stands still
    // (31.12) whatever a touch did, it is looked at a moment later (check): a context that does not run by then, a new one too, is replaced at the next touch, until one is heard
    const check = () => { const a = ac, t = a ? a.currentTime : 0; if (!a || !on || checking === a) return; checking = a; setTimeout(() => { if (checking === a) checking = null; if (ac === a && on && !document.hidden && !(a.state === 'running' && a.currentTime > t)) again = true; }, 700); };
    const back = () => { if (!ac || !on || document.hidden) return; const was = away; away = false; if (again || was && IOS) { again = false; reset(true); check(); } else if (was || ac.state !== 'running') check(); };
    for (const ev of ['touchend', 'click']) document.addEventListener(ev, back, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else wake(); });
    // (31.12) pagehide silences too, and the page can come back without a visibilitychange: then nothing ever turned the output up again
    addEventListener('pagehide', sleep); addEventListener('pageshow', () => { if (!document.hidden) wake(); });
    try { const AP = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App; if (AP && AP.addListener) { AP.addListener('pause', sleep); AP.addListener('resume', wake); } } catch (e) {}
  }
  function init() {
    if (ac) { unlock(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch (e) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e2) { ac = null; return; } }
    SR = ac.sampleRate || 44100;
    // (31.12) a call, Siri, an alarm or a glance at another app can take the sound without the page being hidden ('interrupted' on iPhone): the first touch after it sees to it, as after a trip away
    { const a = ac; try { a.addEventListener('statechange', () => { if (a === ac && on && !document.hidden && a.state !== 'running') away = true; }); } catch (e) { /* ignore */ } }
    hook(); unlock();
    try { build(); } catch (e) { console.error('sound init failed', e); }
  }
  function build() {
    // phone speakers give little below ~150 Hz: trim the deep sub so it does not eat the headroom,
    // compress, lift the level and catch the peaks with a limiter
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 45; hp.Q.value = 0.7;
    const lows = ac.createBiquadFilter(); lows.type = 'lowshelf'; lows.frequency.value = 130; lows.gain.value = -5;
    const pres = ac.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 1800; pres.Q.value = 0.8; pres.gain.value = -1.5; const mid = ac.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 320; mid.Q.value = 0.8; mid.gain.value = 3.5;
    comp = ac.createDynamicsCompressor(); comp.threshold.value = -19; comp.ratio.value = 2.6; comp.attack.value = 0.004; comp.release.value = 0.2;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    out = ac.createGain(); out.gain.value = on ? GAIN : 0;
    hp.connect(lows).connect(mid).connect(pres).connect(comp); 
    // the limiter lets the first thousandth of a second through and makes up its own gain: sharp blows went over full scale. The last step rounds them off instead of cutting them
    const trim = ac.createGain(), soft = ac.createWaveShaper(), cv = new Float32Array(1025); trim.gain.value = 0.8; for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) / 0.72, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); } soft.curve = cv;
    comp.connect(out).connect(lim).connect(trim).connect(soft).connect(ac.destination);
    master = soft; comp = hp;
    rev = ac.createConvolver(); rev.buffer = impulseResponse();
    const revG = ac.createGain(); revG.gain.value = 0.32; rev.connect(revG).connect(comp);
    revIn = rev;
    for (const k of ['sfx', 'mach', 'amb']) { const g = ac.createGain(); g.gain.value = k === 'amb' ? 0.55 : 1; if (k === 'sfx') { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.Q.value = 0.5; g.connect(lp).connect(comp); } else g.connect(comp); const s = ac.createGain(); s.gain.value = k === 'amb' ? 0.1 : k === 'mach' ? 0.18 : 0.28; g.connect(s).connect(revIn); buses[k] = g; }
    // banks are synthesised a few at a time so the screen does not freeze on a slow phone
    const steps = [];
    const B = (fn) => steps.push(fn);
    const four = (f) => Array.from({ length: 4 }, f), three = (f) => Array.from({ length: 3 }, f);
    B(() => { banks.rock = [0, 0.25, 0.5, 0.75, 1].map(z => four(() => clack(z))); });
    B(() => { banks.plate = [0, 0.25, 0.5, 0.75, 1].map(z => three(() => plate(z))); });
    B(() => { banks.belt = Array.from({ length: 3 }, () => modal(0.12, stoneModes(200, 0.012, 3), 0.004, 0.25, [80, 1, 0.04])); });
    for (const z of [0.1, 0.5, 1]) B(() => { banks.crunch = (banks.crunch || []).concat(three(() => fracture(z, 0.8))); });
    B(() => { banks.crack = four(() => fracture(0.35, 1.5)); });
    B(() => { banks.bedJaw = bed('jaw'); }); B(() => { banks.bedCone = bed('cone'); }); B(() => { banks.bedHsi = bed('hsi'); }); B(() => { banks.rotor = rotorLoop(); });
    B(() => { banks.sledge = Array.from({ length: 4 }, () => modal(0.4, plateModes(1250 + rnd() * 200, 0.035, 4).concat(stoneModes(330, 0.025, 3)), 0.004, 0.45, [95, 1.1, 0.06])); });
    B(() => { banks.sledgeSteel = Array.from({ length: 2 }, () => modal(1.3, plateModes(1180 + rnd() * 200, 0.55, 7), 0.001, 0.9)); });
    // hydraulic breaker: the piston drives a moil point (chisel) into the rock 8 times a second. Each blow is a heavy,
    // dull thud with a short gritty bite as the point goes in, not a ringing plate. In air ("blank firing") it is a hollow clank.
    B(() => { banks.breaker = Array.from({ length: 4 }, () => chisel(true)); banks.breakerBlank = Array.from({ length: 2 }, () => chisel(false)); });
    B(() => { banks.chip = Array.from({ length: 5 }, () => clack(0)); });
    B(() => { banks.thump = Array.from({ length: 3 }, () => modal(0.4, [[48 + rnd() * 8, 0.18, 1], [96, 0.08, 0.35], [190, 0.04, 0.2]], 0.004, 0.15)); });
    B(() => { banks.clank = Array.from({ length: 3 }, () => modal(0.9, plateModes(640 + rnd() * 300, 0.35, 6), 0.001, 0.9)); });
    B(() => { banks.snap = [modal(1.4, plateModes(380, 0.6, 7).concat(stoneModes(1200, 0.05, 4)), 0.006, 0.95, [42, 1.6, 0.25])]; });
    B(() => { banks.contactor = [modal(0.12, [[1900, 0.012, 1], [3300, 0.008, .6], [180, 0.03, .5]], 0.0015, 0.9)]; });
    B(() => { banks.avalanche = [avalanche(2.4)]; }); B(() => { banks.avalanche.push(avalanche(1.4)); }); B(() => { banks.slideLoop = slideLoop(); }); B(() => { banks.rainLoop = rainLoop(); });
    B(() => { banks.gull = [gull(), gull()]; });
    B(() => { banks.chirp = Array.from({ length: 4 }, chirp); });
    B(() => { banks.stroke = four(stroke); });
    B(() => { banks.hornS = horn(0.35); banks.hornL = horn(1.4); banks.chime = chime(); banks.cash = cash(); banks.buzz = buzz(); banks.click = click(); });
    B(() => { banks.scrape = [scrape(0.22), scrape(0.3), scrape(0.4)]; });
    B(() => { banks.motorLoop = motorLoop(); }); B(() => { banks.feederLoop = feederLoop(); }); B(() => { banks.dieselLoop = dieselLoop(); });
    B(() => { banks.chain = Array.from({ length: 3 }, () => modal(0.3, plateModes(2600 + rnd() * 800, 0.05, 5), 0.001, 0.9)); });
    if (kept && kept.SR === SR) { banks = kept.banks; steps.length = 0; } kept = null;
    let i = 0; const g0 = ++gen;
    const run = () => {
      if (g0 !== gen) return;
      const t0 = performance.now();
      while (i < steps.length && performance.now() - t0 < 30) { try { steps[i](); } catch (e) { console.error('sound bank', i, e); } i++; }
      if (i < steps.length) { setTimeout(run, 0); return; }
      try { startLoops(); ready = true; realSounds(g0); } catch (e) { console.error('sound loops', e); }
    };
    run();
  }
  // a short two-note chime straight to the speakers (bypasses the mix), to check that sound works
  function test() {
    init(); unlock();
    if (!ac) return 'none';
    try { if (ac.state !== 'running') resumeAc(); } catch (e) { /* ignore */ }
    try {
      const t = ac.currentTime + 0.05;
      for (const [f, d] of [[660, 0], [880, 0.18]]) {
        const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = 'triangle';
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.35, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.35);
        o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + 0.4);
      }
    } catch (e) { return 'error'; }
    return ac.state;
  }
  // sounds the screens ask for directly (not from the simulation)
  function ui(name) {
    if (!ac || !ready) return;
    switch (name) {
      case 'shiftStart': play(banks.hornS, { gain: 0.5, bus: 'amb', pan: -0.3, force: true }); play(banks.hornS, { gain: 0.5, bus: 'amb', pan: -0.3, delay: 0.5, force: true }); break;
      case 'shiftEnd': play(banks.hornL, { gain: 0.55, bus: 'amb', pan: -0.3, force: true }); break;
      case 'goal': play(banks.chime, { gain: 0.6, force: true }); break;
      case 'cash': play(banks.cash, { gain: 0.5, force: true }); break;
      case 'click': play(banks.click, { gain: 0.35, force: true }); break;
      case 'deny': play(banks.contactor[0], { gain: 0.25, rate: 0.6, force: true }); break;
      case 'alarm': for (let i = 0; i < 2; i++) play(banks.buzz, { gain: 0.32, rate: 1.25, delay: i * 0.32, force: true }); break;   // a machine somewhere in the plant calls
      case 'fixed': play(pick(banks.clank), { gain: 0.3, rate: 1.5, force: true }); break;
    }
  }
  const GAIN = 2.2;
  // sound off: the output fades, and a second later the whole context is suspended (the oscillators, noise
  // loops, reverb and compressors then cost nothing); turning it on again (a tap) wakes it
  let mutedT = 0, away = false, again = false, checking = null, kept = null;
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function setOn(v) { on = v; mutedT = 0; if (out) out.gain.setTargetAtTime(v ? GAIN : 0, ac.currentTime, 0.05); if (v && ac && ac.state !== 'running') { try { resumeAc(); } catch (e) { /* ignore */ } } }

  function play(b, o = {}) {
    if (!ac || !ready || !b) return;
    if (voices > 24 && !o.force) return;
    if (!Number.isFinite((o.gain ?? 1) + (o.rate || 1) + (o.pan || 0) + (o.delay || 0) + (o.lp || 0))) return;   // one sound less, never a picture less: a number that is missing would throw here and stop the frame
    const src = ac.createBufferSource(); src.buffer = b; src.playbackRate.value = (o.rate || 1) * (o.force ? 1 : pitch);
    const g = ac.createGain(); g.gain.value = o.gain ?? 1;
    let node = src.connect(g);
    if (o.pan !== undefined && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); node = node.connect(p); }
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node = node.connect(f); }
    node.connect(buses[o.bus || 'sfx']);
    voices++; const a = ac; src.onended = () => { if (a === ac) voices--; };   // (not those of a context that is gone)
    src.start(ac.currentTime + (o.delay || 0));
  }
  const big = (m) => m > 40 ? Math.max(0.55, 1 - 0.18 * Math.log10(m / 40)) : 1;   // heavier than the biggest one in the bank: slower and deeper
  const pick = (a) => a[(rnd() * a.length) | 0];
  let midX = 360;   // the middle of the picture: the jaw's mouth, or the axis of a machine built round x = 0
  const panX = (x) => (x - midX) / 420;

  // ---------- live loops ----------
  function osc(type, f, g, dest) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; const gg = ac.createGain(); gg.gain.value = g; o.connect(gg).connect(dest); o.start(); return { o, g: gg }; }
  function noiseLoop(k, dest, gain, filt) {
    const s = ac.createBufferSource(); s.buffer = banks['noise' + k] || (banks['noise' + k] = noiseBuf(2, k)); s.loop = true;
    const f = ac.createBiquadFilter(); f.type = filt[0]; f.frequency.value = filt[1]; f.Q.value = filt[2] || 0.7;
    const g = ac.createGain(); g.gain.value = gain; s.connect(f).connect(g).connect(dest); s.start(); return { s, f, g };
  }
  function bufLoop(b, dest, gain, filt) {
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true;
    const g = ac.createGain(); g.gain.value = gain;
    let node = s;
    if (filt) { const f = ac.createBiquadFilter(); f.type = filt[0]; f.frequency.value = filt[1]; f.Q.value = filt[2] || 0.7; node.connect(f); node = f; }
    node.connect(g).connect(dest); s.start(); return { s, g };
  }
  // The machine loops (motor, feeder, loader, belt ...) only exist while the plant can be heard: a second
  // after the shift is left (office, title, pause) they are faded out over 50 ms, stopped and disconnected,
  // and built again (silent, then eased up by update) when the shift resumes. Wind and rain stay.
  const MACH = ['motorBus', 'motor', 'feeder', 'engine', 'hyd', 'slide', 'pile', 'fly', 'squeal', 'squeal2', 'beltHum', 'diesel', 'beep', 'hiss', 'bed', 'rotor', 'voice', 'voiceO', 'voiceL', 'drill'];
  // What each machine of the player's own sounds like (stations.js). A machine may say it itself: voice() -> { g, f: how loud and how bright its
  // rush of stone and air is, l: pulses a second (teeth, bars, strokes), o, og: its hum, in Hz and loudness }. These are the ones that do not
  const u1 = (s) => { const M = s.m; return M.w0 > 0 ? clamp((M.w || 0) / M.w0, 0, 1.4) : 0; }, l1 = (s) => clamp(+s.load || 0, 0, 1.5), hz = (s, d) => (s.m.w || 0) / TAU || d;
  const VOICES = {
    cone: (s) => { const u = u1(s), l = l1(s); return { g: 0.03 * u + 0.11 * l * u, f: 620 + 380 * l, l: hz(s, 5) * 2, o: 58 + 26 * u, og: 0.035 * u }; },               // a close, grinding growl that swings with the head
    gyr: (s) => { const u = u1(s), l = l1(s); return { g: 0.025 * u + 0.07 * l * u, f: 150 + 110 * l, l: hz(s, 2), o: 31 + 7 * u, og: 0.04 * u }; },                          // the deepest of them all: slow, heavy strokes
    mill: (s) => { const u = u1(s), l = l1(s); return { g: 0.055 * u * u + 0.035 * l * u, f: 420 + 520 * u, l: 4 * hz(s, 15), o: Math.max(20, 4 * hz(s, 15)), og: 0.045 * u }; },   // four rows of hammers: a clattering drone
    vsi: (s) => { const u = u1(s), l = l1(s); return { g: 0.06 * u * u + 0.03 * l * u, f: 900 + 1100 * u, l: 24, o: 150 + 210 * u, og: 0.022 * u * u }; }                    // a jet of stone: a rushing whistle
  };
  // and how its stones sound: big blocks in a deep bowl are dark, a jet of fines is bright
  const PITCH = { gyr: 0.62, sizer: 0.8, rolls: 0.92, cone: 0.82, hsi: 1.2, mill: 1.28, vsi: 1.5 }; let pitch = 1;
  const voiceOf = (sim, id) => { try { const v = sim.voice ? sim.voice() : VOICES[id] ? VOICES[id](sim) : null; if (!v) return null; for (const k of ['g', 'f', 'l', 'o', 'og']) if (!Number.isFinite(v[k])) return null; return v; } catch (e) { return null; } };
  const ROTOR = { hsi: 0.11, mill: 0.1, vsi: 0.12 };   // how loud the rush of the rotor is
  let machOn = false, idleT = 0;
  function startLoops() { startMachine(); startAmb(); }
  function startAmb() {
    live.wind = noiseLoop(0.02, buses.amb, 0, ['bandpass', 420, 0.6]);
    live.rain = bufLoop(banks.rainLoop, buses.amb, 0, ['lowpass', 2400]);
  }
  function stopMachine() {
    const t = ac.currentTime, nodes = [];
    for (const k of MACH) {
      const n = live[k]; if (!n) continue; delete live[k];
      const g = n.g ? n.g.gain : n.gain;
      try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.05); } catch (e) { /* ignore */ }
      try { if (n.s) n.s.stop(t + 0.08); if (n.o) n.o.stop(t + 0.08); } catch (e) { /* ignore */ }
      nodes.push(n.g || n, ...(n.x || []));
    }
    machOn = false;
    setTimeout(() => { for (const x of nodes) try { x.disconnect(); } catch (e) { /* ignore */ } }, 200);
  }
  // the bed of the machine you stand at: one loop at a time, changed when another machine is opened
  const BEDS = { cone: ['bedCone', 1], gyr: ['bedJaw', 0.62], sizer: ['bedJaw', 0.8], rolls: ['bedCone', 0.85], hsi: ['bedHsi', 1], mill: ['bedHsi', 1.25], vsi: ['bedHsi', 1.6] }; let bedKind = null;
  // and the real ones, where they are decoded: each machine has its own
  const BEDS_R = { '': ['realJaw', 1], cone: ['realCone', 1], gyr: ['realGyr', 1], sizer: ['realRolls', 0.8], rolls: ['realRolls', 1], hsi: ['realHsi', 1], mill: ['realMill', 1], vsi: ['realHsi', 1.5] };
  function setBed(id) {
    const r = BEDS_R[id], q = r && banks[r[0]] ? r : BEDS[id] || ['bedJaw', 1], old = live.bed; if (old) { const t = ac.currentTime, g = old.g; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.03); try { old.s.stop(t + 0.2); old.s.onended = () => g.disconnect(); } catch (e) { /* ignore */ } }
    live.bed = bufLoop(banks[q[0]], buses.mach, 0); live.bed.s.playbackRate.value = live.bed.r = q[1]; bedKind = id;
  }
  function startMachine() {
    machOn = true;
    const m = ac.createGain(); m.gain.value = 0; m.connect(buses.mach); live.motorBus = m;
    live.motor = bufLoop(banks.motorLoop, m, 0.35, ['lowpass', 1500]);
    live.feeder = bufLoop(banks.feederLoop, buses.mach, 0, ['highpass', 140]);
    live.engine = bufLoop(banks.dieselLoop, buses.mach, 0, ['lowpass', 1800]);
    live.hyd = osc('sawtooth', 190, 0, buses.mach);
    { const hf = ac.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 950; hf.Q.value = 2.5; live.hyd.g.disconnect(); live.hyd.g.connect(hf); hf.connect(buses.mach); live.hyd.x = [hf]; }
    live.slide = bufLoop(banks.slideLoop, buses.sfx, 0);
    live.pile = noiseLoop(0.6, buses.amb, 0, ['bandpass', 2600, 0.9]);
    live.fly = noiseLoop(0.05, m, 0.0, ['bandpass', 140, 1.2]);
    live.squeal = osc('sawtooth', 1650, 0, buses.mach); live.squeal2 = osc('sawtooth', 2310, 0, buses.mach);
    const sf = ac.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2000; sf.Q.value = 3;
    live.squeal.g.disconnect(); live.squeal2.g.disconnect(); live.squeal.g.connect(sf); live.squeal2.g.connect(sf); sf.connect(buses.mach); live.squeal.x = [sf];
    live.beltHum = banks.beltLoop ? bufLoop(banks.beltLoop, buses.mach, 0) : noiseLoop(0.08, buses.mach, 0, ['bandpass', 420, 0.8]);
    if (banks.drillLoop) live.drill = bufLoop(banks.drillLoop, buses.sfx, 0);
    live.diesel = osc('sawtooth', 42, 0, buses.mach);   // kept as sub-bass for headphones
    const df = ac.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 380; live.diesel.g.disconnect(); live.diesel.g.connect(df); df.connect(buses.mach); live.dieselF = df; live.diesel.x = [df];
    live.beep = noiseLoop(0.6, buses.mach, 0, ['bandpass', 1500, 1.1]);   // the reversing alarm: the rushing kind ("psh, psh") that quarries use so it is not heard for miles, not a beep
    live.hiss = noiseLoop(0.9, buses.mach, 0, ['highpass', 3500]);
    bedKind = ''; setBed(''); live.rotor = bufLoop(banks.rotor, buses.mach, 0);
    live.voice = noiseLoop(0.5, buses.mach, 0, ['bandpass', 300, 0.7]); live.voiceO = osc('triangle', 60, 0, buses.mach); live.voiceL = osc('sine', 8, 0, live.voice.g.gain);
  }

  // ---------- per-frame update: machine state + sim events ----------
  let blow = 1, gyrPh = 0, gyrN = 0, lastTheta = 0, ambT = 3, beepT = 0, chainT = 0, feedT = 1, pileR = 0, slideG = 0, ovT = 0, ovNext = 0;
  // outside a shift (office, title, pause): the machines fade out, and the weather with them
  let resting = false;
  function rest(dt) {
    if (!ac || !ready || resting && !machOn) return;
    const t = ac.currentTime; if (!resting) { resting = true; idleT = 0; for (const k of ['rain', 'wind']) { const g = live[k].g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.4); } }
    if (machOn) for (const k of ['motorBus', 'feeder', 'engine', 'bed', 'rotor', 'beltHum', 'slide', 'pile', 'squeal', 'squeal2', 'hyd', 'diesel', 'beep', 'hiss', 'voice', 'voiceO', 'voiceL', 'drill']) { const n = live[k]; if (n) (n.g || n).gain.setTargetAtTime(0, t, 0.3); }
    if (machOn && (idleT += dt) > 1) stopMachine();
  }
  function update(sim, view, dt) {
    if (!ac || !ready || !sim) return;
    if (!on) { if ((mutedT += dt) > 1 && ac.state === 'running') { try { suspendAc(); } catch (e) { /* ignore */ } } } else mutedT = 0;
    const t = ac.currentTime, M = sim.m, T = sim.tier || {}; midX = view.station && sim.isPlant ? 0 : 360;
    // the office and title screens are quiet: no machine running in the background
    if (view.active === false) { rest(dt); for (const e of sim.fx) e._a = 1; return; }
    idleT = 0; resting = false;
    if (!machOn) startMachine();
    const run = M.state === 'run' || M.state === 'relief';
    // (a machine that is not the jaw may leave out what it does not have: view.station)
    const w01 = M.w0 > 0 ? (M.w || 0) / M.w0 : run ? 1 : 0, rpm0 = T.rpm || 275, fast = rpm0 > 420;   // fast: a rotor hums, it does not thump
    const loadF = M.power !== undefined && M.Prated ? clamp(M.power / M.Prated, 0, 2.5) : clamp(+sim.load || 0, 0, 2.5);
    const V = view.station ? voiceOf(sim, view.station) : null, vg = V ? clamp(V.g, 0, 0.3) * (view.station === 'hsi' ? 0.5 : 1) : 0;   // (its own beds carry most of it now)
    live.voice.g.gain.setTargetAtTime(vg, t, 0.08); live.voiceL.g.gain.setTargetAtTime(vg * 0.6, t, 0.08); live.voiceO.g.gain.setTargetAtTime(V ? clamp(V.og, 0, 0.15) : 0, t, 0.08);
    if (V) { live.voice.f.frequency.setTargetAtTime(clamp(V.f, 40, 6000), t, 0.06); live.voiceL.o.frequency.setTargetAtTime(clamp(V.l, 0.5, 70), t, 0.1); live.voiceO.o.frequency.setTargetAtTime(clamp(V.o, 20, 900), t, 0.08); }
    live.motorBus.gain.setTargetAtTime(run ? (0.06 + 0.05 * loadF) * (V ? 0.7 : 1) : 0, t, run ? 0.08 : 0.35);
    live.fly.g.gain.setTargetAtTime(V ? 0 : fast ? 0.4 * w01 : 0.25 * w01 * (0.6 + 0.4 * Math.sin(M.theta || 0)), t, 0.02);
    live.fly.f.frequency.setTargetAtTime((80 + 90 * w01) * (fast ? 1.6 : 1), t, 0.1);
    // overload buzzer on the panel after the needle has sat in the red for a moment
    if (run && (M.block > 0.6 || M.amps > (T.kw || 1e9) * 1.72 * 1.6)) { ovT += dt; if (ovT > 0.8 && t > ovNext) { ovNext = t + 0.9; play(banks.buzz, { gain: 0.35, bus: 'mach', pan: 0.6, force: true }); } } else ovT = 0;
    // jaw thump once per shaft revolution, harder under load
    const th = M.theta || 0, rev = Math.floor(th / TAU);
    if (rev !== Math.floor(lastTheta / TAU)) blow = 0.45 + 0.95 * rnd();   // no two strokes get the same bite
    if (!V && !fast && rev !== Math.floor(lastTheta / TAU) && w01 > 0.15) {
      // the eccentric goes over and the toggle plate seats: the slow "dunk, dunk" you hear all over a quarry. With stone in the jaw it is driven home harder, and a big machine is deeper
      play(pick(banks.stroke), { gain: (0.3 + 0.7 * Math.min(1, loadF * 0.8)) * Math.min(1, 0.4 + 0.6 * w01) + (M.block > 0.5 ? 0.2 : 0), bus: 'mach', rate: (0.72 + 0.28 * w01) * Math.pow(rpm0 / 260, 0.6) * (1 + (rnd() - .5) * 0.05), pan: -0.3, force: true });
    }
    lastTheta = th;
    const sq = clamp((M.beltSlip || 0) * 1.5, 0, 1) * (run ? 1 : 0);
    live.squeal.g.gain.setTargetAtTime(sq * 0.05 * (0.7 + rnd() * 0.6), t, 0.02); live.squeal2.g.gain.setTargetAtTime(sq * 0.035, t, 0.02);
    live.squeal.o.frequency.setTargetAtTime(1550 + rnd() * 250, t, 0.01);
    // the stone in the machine. Jaw: it cracks and grinds while the jaw closes, and is nearly quiet when it opens. The others: all the time, the cone with a slow swell
    const id = V ? view.station : ''; if (id !== bedKind) setBed(id);
    const close = fast ? 0.8 : Math.max(0, Math.sin(th)), ld = Math.min(1.4, loadF + (M.block > 0 ? 0.5 : 0));
    // (an empty machine takes a little power too: only what is above that is stone)
    const stone = clamp((ld - 0.1) * 1.15, 0, 1.2); let bedG = !V ? 1.1 * Math.pow(stone, 0.7) * (0.05 + 0.95 * close * close) * blow : (bedKind === 'cone' ? 1.6 : 0.85) * Math.pow(clamp((ld - 0.16) * 1.2, 0, 1.2), 0.75);
    // the gyratory leans over once a turn: it swells and dies like a slow stroke
    if (id === 'gyr') { gyrPh += (M.w || 0) * dt; if (Math.floor(gyrPh / TAU) !== gyrN) { gyrN = Math.floor(gyrPh / TAU); blow = 0.5 + 0.8 * rnd(); } bedG *= 1.3 * (0.18 + 0.82 * Math.pow(Math.max(0, Math.sin(gyrPh)), 1.5)) * blow; }
    live.bed.g.gain.setTargetAtTime(run ? bedG * Math.min(1, w01) : 0, t, 0.028);
    live.rotor.g.gain.setTargetAtTime(ROTOR[id] ? ROTOR[id] * Math.min(1.2, w01 * w01) : 0, t, 0.08); live.rotor.s.playbackRate.setTargetAtTime(clamp(w01, 0.05, 1.4) * (id === 'vsi' ? 1.7 : id === 'mill' ? 1.3 : 1), t, 0.08);
    live.motor.g.gain.setTargetAtTime(0.5 + 0.3 * loadF, t, 0.05);
    live.motor.s.playbackRate.setTargetAtTime(0.55 + 0.45 * Math.min(1, w01), t, 0.1);   // it is pulled down when a block stops the flywheel
    // vibrating feeder: runs with the crusher at the set level; louder with stones on the pan
    const lv = (sim.save ? Sim.feedMm(sim.save) : 250) / 84, fOn = (M.feedV || 0) > 0;
    let onPan = 0; const deck = M.feedDeck;
    if (deck) for (const b of sim.rocks) { for (const a of b.touch) if (a.A === deck || a.B === deck) { onPan++; break; } }
    live.feeder.g.gain.setTargetAtTime(fOn ? 0.01 + 0.005 * lv + Math.min(0.06, onPan * 0.005) : 0, t, 0.12);
    live.feeder.s.playbackRate.setTargetAtTime(0.85 + lv * 0.05, t, 0.2);
    if (fOn && onPan) { feedT -= dt * Math.min(14, onPan * (0.6 + lv * 0.5)); if (feedT <= 0) { feedT = 1; const F = Machine.G.FEED; play(pick(rnd() < 0.7 ? banks.chip : banks.rock[1]), { gain: 0.05 + rnd() * 0.07, pan: panX((F.x0 + F.x1) / 2), rate: 0.7 + rnd() * 0.5 }); } }
    // stones landing on the stockpile
    const ph = sim.pileHits || 0; sim.pileHits = 0;
    pileR += (ph / Math.max(dt, 0.008) - pileR) * Math.min(1, dt * 3);
    live.pile.g.gain.setTargetAtTime(Math.min(0.08, pileR * 0.0012), t, 0.15);
    if (ph && rnd() < 0.25) play(pick(banks.rock[0]), { gain: 0.04 + rnd() * 0.04, pan: -0.95, rate: 0.8 + rnd() * 0.4, bus: 'amb' });
    // conveyor (the belt, the feeder and the motor lay a carpet of noise over the blows. Turned down 1.1.2027, after recordings of real jaws: near quiet between the strokes)
    live.beltHum.g.gain.setTargetAtTime(0.02 + Math.min(0.08, view.beltLoad * 0.006), t, 0.2);
    // the rock drill, while a hole is made for a lifting bolt (hand.js)
    if (live.drill) live.drill.g.gain.setTargetAtTime(sim.lift && sim.lift.ph === 'drill' ? 0.5 : 0, t, 0.06);
    // loader
    const L = sim.loader || {}, wx = sim.weather || {};
    let dl = 0, rpm = 1, hyd = 0, reversing = false, slide = 0;
    if (L.busy && sim.trGeom) {
      const g = sim.trGeom(), tt = L.t;
      dl = 1;
      if (tt < g.T1) { rpm = 1.35; reversing = g.spec.kind === 'dumper'; dl = 1; }                 // backing up the ramp
      else if (tt < g.T2) { rpm = 1.7; hyd = 1; }                                                      // revving the PTO, bed going up
      else if (tt < g.T3) { rpm = 1.05; hyd = 0.25; }                                                  // bed coming down
      else { rpm = 1.45; dl = Math.max(0, 1 - (tt - g.T3) / (g.T4 - g.T3) * 0.85); }               // driving off
      const out = L.items ? L.items.reduce((a, it) => a + (it.out ? 1 : 0), 0) : 0;
      if (out > (L._out || 0)) slide = Math.min(1, (out - (L._out || 0)) * 0.35);
      L._out = out;
    }
    live.engine.g.gain.setTargetAtTime(dl * 0.11, t, 0.25);
    live.engine.s.playbackRate.setTargetAtTime(rpm * (sim.up && sim.up.loader ? 0.9 : 1.15), t, 0.35);
    live.diesel.g.gain.setTargetAtTime(dl * 0.05, t, 0.2);
    live.diesel.o.frequency.setTargetAtTime(40 * rpm, t, 0.3);
    live.hyd.g.gain.setTargetAtTime(hyd * 0.03, t, 0.2);
    live.hyd.o.frequency.setTargetAtTime(170 + 50 * hyd, t, 0.3);
    slideG = Math.max(slideG * Math.exp(-dt * 1.5), slide);
    live.slide.g.gain.setTargetAtTime(slideG * 0.5, t, 0.05);
    beepT += dt;
    live.beep.g.gain.setTargetAtTime(reversing && (beepT % 0.8) < 0.38 ? 0.11 : 0, t, 0.006);
    live.hiss.g.gain.setTargetAtTime(M.state === 'relief' || (M.state === 'clearing' && sim.up && sim.up.hydro) || sim.clearing > 0.7 ? 0.07 : 0, t, 0.05);
    // weather
    const wet = wx.wet || 0;
    live.rain.g.gain.setTargetAtTime(wx.kind === 'rain' ? 0.16 : 0, t, 0.5);
    live.wind.g.gain.setTargetAtTime(0.04 + 0.08 * (wx.wind || 0.3), t, 1);
    live.wind.f.frequency.setTargetAtTime(440 + 220 * Math.sin(t * 0.13) + 110 * Math.sin(t * 0.41), t, 0.5);
    void wet;
    // ambience: gulls over the coast, small birds in the morning
    ambT -= dt;
    if (ambT <= 0) { ambT = 6 + rnd() * 14; if (rnd() < 0.55) play(pick(banks.gull), { gain: 0.05 + rnd() * 0.05, bus: 'amb', pan: rnd() * 2 - 1, rate: 0.9 + rnd() * 0.2 }); else if (view.hour < 11) play(pick(banks.chirp), { gain: 0.04, bus: 'amb', pan: rnd() * 2 - 1 }); }
    // events
    let budget = 7; pitch = view.station ? PITCH[view.station] || 1 : 1;
    for (const e of sim.fx) {
      if (e._a) continue; e._a = 1;
      const pan = e.x !== undefined ? panX(e.x) : 0;
      switch (e.t) {
        case 'impact': {
          if (budget <= 0) break;
          const E = 0.5 * Math.min(e.m, 400) * e.v * e.v;
          if (E < 0.05) break; budget--;
          const g = clamp(0.08 + Math.log10(1 + E) * 0.16, 0.05, 1);
          const sc = e.m < 0.15 ? 0 : e.m < 1 ? 1 : e.m < 6 ? 2 : e.m < 40 ? 3 : 4;
          if (e.belt) play(pick(banks.belt), { gain: g * 0.6, pan, rate: 0.9 + rnd() * 0.3 });
          else if (e.steel) play(pick(banks.plate[clamp(sc, 0, 4)]), { gain: g * 0.75, pan, rate: (0.88 + rnd() * 0.24) * big(e.m) });
          else play(pick(banks.rock[sc]), { gain: g, pan, rate: (0.85 + rnd() * 0.3) * big(e.m) });
          break;
        }
        case 'crush': {
          const k = clamp(Math.log10(1 + e.mass * 10) / 2.4, 0.1, 1);
          play(banks.crunch[Math.min(8, Math.floor(k * 3) * 3 + ((rnd() * 3) | 0))], { gain: 0.3 + k * 0.7, pan, rate: (0.85 + rnd() * 0.3) * big(e.mass) });
          if (k > 0.75) play(pick(banks.crack), { gain: 0.2 + k * 0.4, pan, rate: (0.7 + rnd() * 0.4) * big(e.mass), delay: 0.012 + rnd() * 0.03 });   // a block gives way in two goes
          break;
        }
        case 'chip': {   // teeth biting the edges off: a short grinding crunch and a patter of chips
          const k = clamp(Math.log10(1 + (e.mass || 0.5) * 30) / 2.4, 0.08, 0.7);
          play(banks.crunch[Math.min(8, Math.floor(k * 3) * 3 + ((rnd() * 3) | 0))], { gain: 0.16 + k * 0.4, pan, rate: 1.05 + rnd() * 0.3 });
          for (let i = 0; i < 2; i++) play(pick(banks.chip), { gain: 0.07 + k * 0.08, pan, delay: 0.03 + rnd() * 0.18 });
          break;
        }
        case 'snap': {   // the sizer's teeth snap a block: one dry, heavy crack
          const k = clamp(Math.log10(1 + (e.mass || 1)) / 2.6, 0.2, 1);
          play(pick(banks.crack), { gain: 0.5 + 0.4 * k, pan, rate: 0.5 + rnd() * 0.12 }); play(pick(banks.thump), { gain: 0.35 + 0.4 * k, pan, rate: 0.9 + rnd() * 0.2, bus: 'mach' }); play(banks.crunch[(rnd() * 3) | 0], { gain: 0.3 * k, pan, delay: 0.03, rate: 0.8 });
          break;
        }
        case 'horn': play(banks.hornS, { gain: 0.4, pan: -0.8, rate: 0.7 }); break;
        case 'thud': play(pick(banks.thump), { gain: clamp(0.2 + Math.log10(1 + (e.m || 100) * (e.v || 2) ** 2) * 0.12, 0.2, 0.9), pan, rate: 0.7, bus: 'mach' }); break;
        case 'reline': for (let i = 0; i < 3; i++) play(pick(banks.clank), { gain: 0.4, pan, rate: 0.7 + rnd() * 0.3, delay: i * 0.28 }); break;
        case 'grind': if (budget > 0) { budget--; play(pick(banks.scrape), { gain: clamp(0.06 + e.mass * 0.5, 0.06, 0.22), pan, rate: 0.8 + rnd() * 0.5 }); } break;
        case 'crackle': play(pick(banks.crack), { gain: 0.25, pan, rate: 1.1 + rnd() * 0.3 }); break;
        case 'spall': play(pick(banks.crack), { gain: 0.35, pan, rate: 1.3 + rnd() * 0.4 }); for (let i = 0; i < 3; i++) play(pick(banks.chip), { gain: 0.15, pan, delay: 0.05 + rnd() * 0.25 }); break;
        case 'split': play(pick(banks.crack), { gain: 0.8, pan, rate: 0.7 + rnd() * 0.2 }); play(pick(banks.rock[4]), { gain: 0.6, pan, delay: 0.03 }); break;
        case 'sledge': {
          const g = clamp(0.35 + e.E / 600, 0.3, 1);
          if (e.onSteel) play(pick(banks.sledgeSteel), { gain: g, pan }); else play(pick(banks.sledge), { gain: g, pan, rate: 0.9 + rnd() * 0.2 });
          for (let i = 0; i < 2; i++) play(pick(banks.chip), { gain: 0.12, pan, delay: 0.04 + rnd() * 0.2 });
          break;
        }
        case 'breaker': play(pick(e.hit ? banks.breaker : (banks.breakerBlank || banks.breaker)), { gain: e.hit ? 0.75 : 0.4, pan, rate: 0.93 + rnd() * 0.12, lp: 3800 }); break;
        case 'sparks': play(pick(banks.clank), { gain: 0.35, pan, rate: 1.4 }); break;
        case 'guardHit': play(pick(banks.clank), { gain: clamp(0.25 + e.E / 3000, 0.25, 0.9), pan, rate: 0.75 + rnd() * 0.2 }); break;
        case 'guardBroken': case 'overspill': play(pick(banks.clank), { gain: 0.9, pan, rate: 0.55 }); play(pick(banks.avalanche), { gain: 0.5, pan, delay: 0.1 }); break;
        case 'toggle': play(banks.snap[0], { gain: 1, force: true }); play(pick(banks.clank), { gain: 0.6, delay: 0.25, rate: 0.6 }); break;
        case 'trip': case 'stop': play(banks.contactor[0], { gain: 0.6, force: true, pan: -0.6 }); if (banks.runDown && w01 > 0.4) play(banks.runDown, { gain: 0.3, bus: 'mach', force: true }); break;
        case 'start': play(banks.contactor[0], { gain: 0.6, force: true, pan: -0.6 }); if (banks.runUp && w01 < 0.5) play(banks.runUp, { gain: 0.3, bus: 'mach', force: true }); break;
        case 'relief': play(pick(banks.clank), { gain: 0.45, rate: 0.7 }); break;
        case 'clearing': for (let i = 0; i < (e.hydro ? 1 : 5); i++) play(pick(banks.thump), { gain: 0.4, rate: 1 + rnd() * 0.4, delay: i * 0.6 + rnd() * 0.3, bus: 'mach' }); break;   // dull knocks: the ringing plate was a ping (Ørjan, 1.1.2027)
        case 'magnet': case 'scrap': play(pick(banks.clank), { gain: 0.55, pan, rate: 0.9 + rnd() * 0.3 }); break;
        case 'dump': play(pick(banks.avalanche), { gain: clamp(0.3 + e.mass / 150, 0.3, 0.95), pan: 0.3 }); play(pick(banks.plate[4]), { gain: 0.5, pan: 0.4, delay: 0.12 }); break;
        case 'chain': if (banks.chainLong) play(pick(banks.chainLong), { gain: 0.3, pan, rate: 0.92 + rnd() * 0.16 }); else for (let i = 0; i < 4; i++) play(pick(banks.chain), { gain: 0.2, delay: i * 0.07, pan }); break;
        case 'deny': play(banks.contactor[0], { gain: 0.25, rate: 0.6 }); break;
        case 'setAside': play(pick(banks.rock[4]), { gain: 0.5, pan, rate: 0.7 }); break;
        case 'cleared': play(pick(banks.thump), { gain: 0.35, rate: 1.1, bus: 'mach' }); break;
        case 'repaired': play(pick(banks.clank), { gain: 0.3, rate: 1.3 }); break;
      }
    }
    void chainT; pitch = 1;
  }
  // after a full-screen ad (studio kit hook audioReset): iOS can leave the old context silent, so build a new one.
  // It may start suspended; the first tap resumes it (hook/unlock above).
  function reset(keep) {
    if (!ac) return;
    const old = ac; kept = keep === true && ready ? { SR, banks } : null; machOn = false; ac = null; ready = false; master = null; out = null; buses = {}; banks = {}; live = {}; voices = 0; ovNext = 0;   // (ovNext is a time on the old context's clock)
    try { old.close(); } catch (e) { /* ignore */ }
    init();
  }
  return { init, reset, update, rest, setOn, unlock, test, ui, get state() { return ac ? ac.state : 'none'; }, get ready() { return ready; }, get ctx() { return ac; }, get out() { return master || out; } };
})();
