/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* tower_draw.js — the two-stage tower (tower.js). A piece of render.js like plant_draw.js. The jaw is drawn with the game's own jaw pictures. */
  const TowerArt = (() => {
    const spr = ConeArt.spr, STEEL = [92, 100, 108], GREY = [104, 106, 106];
    // stones that are carried without physics are stamps: a dozen real stone pictures, drawn at their own size
    const stamps = {};
    function stampsOf(mat) {
      let a = stamps[mat.key]; if (a) return a; a = stamps[mat.key] = []; const R = makeRng(77);
      for (let i = 0; i < 12; i++) { const fol = R() * 3, poly = Rocks.genBlockPoly(46, mat, R, fol), rad = Poly.radius(poly), r = { mat, poly, rad, tex: Rocks.genTex(mat, rad, R, fol), tox: 0, toy: 0, cracks: [], dmg: 0, hp: 1, fresh: 0.5, id: 900 + i };
        Rocks.renderSprite(r, 1, false, true); const g = r.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, r.cv.width / 2, r.cv.height / 2); g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(-rad * 0.7, -rad, rad * 0.7, rad); l.addColorStop(0, 'rgba(255,240,208,.26)'); l.addColorStop(0.5, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(12,12,24,.36)'); g.fillStyle = l; g.fillRect(-rad - 4, -rad - 4, rad * 2 + 8, rad * 2 + 8); g.globalCompositeOperation = 'source-over'; a.push({ c: r.cv, w: Poly.minWidth(poly) }); }
      return a;
    }
    // a tile of packed stones for the inside of the bin
    const tiles = {};
    function heapTile(mat) {
      let c = tiles[mat.key]; if (c) return c; c = tiles[mat.key] = off(400, 400); const g = c.getContext('2d'), R = makeRng(31), S = stampsOf(mat); g.fillStyle = rgb(mixc(mat.dark, [10, 10, 14], 0.4)); g.fillRect(0, 0, 400, 400);
      for (let i = 0; i < 260; i++) { const r = i < 90 ? 12 + R() * 10 : 14 + R() * R() * 26, s = S[(R() * 12) | 0], w = s.c.width * r * 2 / s.w, x = R() * 400, y = R() * 400, a = R() * 6; for (const ox of [-400, 0, 400]) for (const oy of [-400, 0, 400]) { if (x + ox < -60 || x + ox > 460 || y + oy < -60 || y + oy > 460) continue; g.save(); g.translate(x + ox + 3, y + oy + 5); g.rotate(a); g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.globalAlpha = 1; g.restore(); g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.drawImage(s.c, -w / 2, -w / 2, w, w); g.restore(); } }
      return c;
    }
    function piece(p) {
      const r = p.r || (p.r = 4); if (hid(p.x, p.y, r * 2)) return;
      if (p.mat.steel) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = '#7b848d'; ctx.fillRect(-100, -30, 200, 60); ctx.strokeStyle = 'rgba(255,140,30,.95)'; ctx.lineWidth = 6; ctx.strokeRect(-100, -30, 200, 60); ctx.restore(); return; }
      if (r * view.camZ * RS < 2.2) { ctx.fillStyle = p.mat.grav[p.id % 4]; ctx.fillRect(p.x - r, p.y - r * 0.8, r * 2, r * 1.6); return; }
      const s = stampsOf(p.mat)[p.id % 12], k = r * 2 / s.w, w = s.c.width * k; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.drawImage(s.c, -w / 2, -w / 2, w, w); ctx.restore();
    }
    const deckY = (x) => { const [a, b] = TW.DECK; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };

    // ---------- fixed: columns, floors, railings, return belt frame ----------
    function near(g, t) {
      slab(g, -2260, 1400, -2060, 1150);
      const col = [84, 92, 100]; g.globalAlpha = 1;
      for (const x of [-1990, -1340, 1010]) { beam(g, x, -1640, x, 1118, 46, col); g.fillStyle = '#5a5e64'; g.fillRect(x - 44, 1098, 88, 20); }
      for (const [a, b] of [[-1990, -1340]]) for (const [y0, y1] of [[-1600, -580], [-520, 1080]]) { beam(g, a + 20, y0, b - 20, y1, 18, col); beam(g, b - 20, y0, a + 20, y1, 18, col); }
      // floors: the jaw stands on the upper one, the screen is reached from the lower one
      const floor = (x0, x1, y) => { const c = g.createLinearGradient(0, y, 0, y + 46); c.addColorStop(0, '#b0b4b8'); c.addColorStop(0.16, '#7d838a'); c.addColorStop(1, '#3c4046'); g.fillStyle = c; g.fillRect(x0, y, x1 - x0, 46); g.fillStyle = 'rgba(8,10,18,.4)'; g.fillRect(x0, y + 16, x1 - x0, 14); g.fillStyle = 'rgba(10,12,22,.35)'; for (let x = x0 + 60; x < x1; x += 120) g.fillRect(x, y + 14, 7, 18); };
      floor(-2170, -1270, -1669 + 6); floor(-280, 1090, -1669 + 6); floor(-2010, -910, -500); floor(700, 1090, -500);
      railing(g, -2160, -2070, -1664, 240); railing(g, 800, 1080, -1664, 240); railing(g, -2000, -930, -500, 240); railing(g, 700, 1080, -500, 240);
      if (t.set.ret) { const [a, b] = TW.RET; beam(g, a[0] - 34, a[1] + 60, b[0] - 34, b[1] + 60, 46, [104, 110, 118]); for (const k of [0.25, 0.5, 0.75]) { const x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k); beam(g, x - 30, y, k < 0.5 ? -1990 : -1340, y + 60, 16, col); } }
      const k = t.cone; swapCtx(g, () => 0); ConeArt.productBack(g, k); ConeArt.near(g, k);
      // the last screen, at the head of the product belt
      if (t.set.ret) { const [hx, hy] = CG.HEAD; for (const x of [hx - 10, hx - 130]) beam(g, x, hy + 90, x - 6, 1130, 16, col); }
    }
    // ---------- the jaw, from the game's pictures ----------
    function jaw(j, P) {
      const L = P.L, G = Machine.G, M = j.m;
      drawFlywheel(j);
      spr('twJawBack', -110, 230, 560, 1110, () => { const g = ctx, p = j.tier.paint[0];
        painted(g, [[-96, 330], [40, 300], [250, 1000], [250, 1090], [-96, 1090]], mixc(p, [20, 24, 36], 0.35), 0.7, 0.2); g.fillStyle = 'rgba(8,10,18,.35)'; pathOf(g, [[-60, 420], [50, 420], [120, 700], [-60, 700]]); g.fill();
        painted(g, [[60, 270], [G.FX + 60, 270], [G.FX + 60, G.BOT + 50], [250, G.BOT + 50]], [52, 56, 60], 0.6, 0.15); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 330; y < G.BOT; y += 120) g.fillRect(120, y, G.FX - 60, 3); for (let y = 350; y < G.BOT; y += 120) for (let x = 170; x < G.FX; x += 110) bolt(g, x, y, 5); Look.chamber(g);
      }, { light: 0.3, rimA: 0.4 });
      { const g = ctx; g.fillStyle = '#2c2d2f'; g.fillRect(-60, 950, 190, 12); cyl(g, -40, 862, 134, 88, [84, 116, 142], false); g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = -34; x < 90; x += 9) g.fillRect(x, 866, 3, 80); g.fillStyle = '#3a3c3f'; g.beginPath(); g.arc(28, 905, 24, 0, TAU); g.fill(); g.fillStyle = '#c9c4b6'; g.fillRect(64, 872, 22, 14); }
      drawFeeder(j, P.t, false); drawToggle(j); drawRockShadows(j, L); drawPitman(j, L); for (const b of j.rocks) drawRock(b, L, P.weather); drawParts(j, L); drawFixedJaw(j, L);
      spr('twJawFront', -70, 120, 1130, 1110, () => { const g = ctx, k = Math.max(QK, RS * 0.5); painted(g, [[G.FX + 34, 262], [1100, 262], [1100, G.BOT + 50], [G.FX + 34, G.BOT + 50]], j.tier.paint[0], 1, j.tier.rust); Look.ribs(g, G.FX + 40, 1096); const c = buildMachineFront(j, k); g.save(); g.beginPath(); g.rect(-70, 120, 1200, G.BELT_Y - 70 - 120); g.clip(); g.drawImage(c, 0, 0, W, WH); g.restore(); drop(c); }, { light: 0.8, rimA: 0.5 });
      drawFeeder(j, P.t, true); void M;
    }
    // ---------- the bin ----------
    function bin(t, P) {
      const B = TW.BIN, g = ctx, top = t.binTop();
      spr('twBinB', B.tl - 60, B.top - 70, B.tr + 60, B.bot + 30, () => { const g = ctx; pathOf(g, [[B.tl, B.top - 40], [B.tr, B.top - 40], [B.br, B.bot], [B.bl, B.bot]]); const c = g.createLinearGradient(B.tl, 0, B.tr, 0); c.addColorStop(0, '#26292e'); c.addColorStop(0.4, '#666b70'); c.addColorStop(1, '#22252a'); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.fillStyle = pat('noise'); g.fillRect(B.tl, B.top - 60, B.tr - B.tl, 700); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 4; for (const y of [-1530, -1390, -1260]) { g.beginPath(); g.moveTo(B.tl, y); g.lineTo(B.tr, y); g.stroke(); } const v = g.createLinearGradient(0, B.top, 0, B.bot); v.addColorStop(0, 'rgba(8,10,18,.55)'); v.addColorStop(0.4, 'rgba(8,10,18,.15)'); v.addColorStop(1, 'rgba(8,10,18,.5)'); g.fillStyle = v; g.fillRect(B.tl, B.top - 60, B.tr - B.tl, 700); g.restore(); }, { light: 0.3, rimA: 0.3 });
      for (const p of t.air) if (p.st === 0) piece(p);
      // the stones in it: a heap that sinks towards the outlet as the feeder takes them away
      if (t.bin > 0.004) {
        const sx = (y, s) => { const f = clamp((y - B.bot) / (B.top - B.bot), 0, 1.15); return s < 0 ? lerp(B.bl, B.tl, f) : lerp(B.br, B.tr, f); }, wl = sx(top, -1), wr = sx(top, 1), cx = -800, hp = Math.min(60, (wr - wl) * 0.09), yAt = (x) => top - hp * (1 - Math.min(1, Math.abs(x - cx) / Math.max(60, (wr - wl) / 2))) + hp * 0.4;
        const N = 12, P2 = []; for (let i = 0; i <= N; i++) { const x = lerp(wl, wr, i / N); P2.push([x, yAt(x)]); } P2.push([B.br, B.bot], [B.bl, B.bot]);
        g.save(); pathOf(g, P2); g.clip(); const T = 400, im = heapTile(t.mat), q = g.createPattern(im, 'repeat'); t._binRun = ((t._binRun || 0) + t.vPan * 0.11 * P.dt) % T; q.setTransform(new DOMMatrix([1, 0, 0, 1, -900, t._binRun])); g.fillStyle = q; g.fillRect(B.tl, top - 90, B.tr - B.tl, B.bot - top + 100);
        const v = g.createLinearGradient(wl, 0, wr, 0); v.addColorStop(0, 'rgba(8,10,20,.4)'); v.addColorStop(0.3, 'rgba(255,240,206,.1)'); v.addColorStop(1, 'rgba(8,10,20,.6)'); g.fillStyle = v; g.fillRect(B.tl, top - 90, B.tr - B.tl, B.bot - top + 100); g.restore();
        g.save(); pathOf(g, [[B.tl, B.top - 200], [B.tr, B.top - 200], [B.tr, B.top], [B.br, B.bot], [B.bl, B.bot], [B.tl, B.top]]); g.clip();
        const R = makeRng(5), S = stampsOf(t.mat); for (let i = 0; i < 26; i++) { const u = R(), x = lerp(wl + 22, wr - 22, u), r = 17 + R() * 26, s = S[(R() * 12) | 0], w = s.c.width * r * 2 / s.w; g.save(); g.translate(x, yAt(x) + r * 0.35 + R() * 14); g.rotate(R() * 6); g.drawImage(s.c, -w / 2, -w / 2, w, w); g.restore(); }
        g.restore();
      }
      spr('twBinF', B.tl - 90, B.top - 90, B.tr + 150, B.bot + 40, () => { const g = ctx; for (const s of [0, 1]) { const o = s ? 1 : -1, a = s ? B.tr : B.tl, b = s ? B.br : B.bl; cutFace(g, s ? [[a, B.top - 44], [a + 34, B.top - 44], [b + 30, B.bot + 6], [b, B.bot + 6]] : [[a - 34, B.top - 44], [a, B.top - 44], [b, B.bot + 6], [b - 30, B.bot + 6]], [98, 108, 118], 12); for (const f of [0.25, 0.62]) { const x = lerp(a, b, f) + o * 34, y = lerp(B.top, B.bot, f); painted(g, [[x - 26, y - 14], [x + 26, y - 14], [x + 26, y + 14], [x - 26, y + 14]], STEEL, 0.8, 0.1); } }
        // the level mark beside the bin: green from a quarter to four fifths
        const x = B.tr + 74; g.fillStyle = '#17181b'; g.fillRect(x, B.top - 20, 34, B.bot - B.top - 40); const y = (f) => B.bot - 72 - f * (B.bot - B.top - 104); g.fillStyle = '#6d2a1c'; g.fillRect(x + 5, y(1), 24, y(0) - y(1)); g.fillStyle = '#c99a1c'; g.fillRect(x + 5, y(0.9), 24, y(0.12) - y(0.9)); g.fillStyle = '#6fae4c'; g.fillRect(x + 5, y(0.8), 24, y(0.25) - y(0.8)); }, { light: 0.6, rimA: 0.5 });
      { const x = B.tr + 74, y = B.bot - 72 - clamp(t.bin, 0, 1) * (B.bot - B.top - 104); g.fillStyle = '#fff6d8'; pathOf(g, [[x - 6, y], [x - 34, y - 15], [x - 34, y + 15]]); g.fill(); g.fillRect(x, y - 3, 34, 6); }
    }
    // ---------- feeder pan, screen, slide and pipe ----------
    function screen(t, P) {
      const g = ctx, on = t.vPan > 40, sh = on ? Math.sin(P.t * 95) * 2.2 : 0, [a, b] = TW.PAN, [c, d] = TW.DECK, sl = TW.SLIDE;
      spr('twPipe', -940, -780, 0, 1000, () => { const g = ctx, [x0, x1] = TW.PIPE; g.fillStyle = '#2a2d32'; pathOf(g, [[-46, sl(-46) - 30], [-46, sl(-46)], [x1, sl(x1)], [x1, 930], [x0, 940], [x0, sl(x0) - 60], [x1, sl(x1) - 60]]); g.fill(); painted(g, [[-36, sl(-36)], [-36, sl(-36) + 22], [x1 + 12, sl(x1) + 24], [x1 + 12, 925], [x1, 925], [x1, sl(x1)]], GREY, 1, 0.25); painted(g, [[x0 - 14, sl(x0) - 70], [x0, sl(x0) - 70], [x0, 948], [x0 - 14, 948]], GREY, 1, 0.25); for (let y = -480; y < 900; y += 230) { painted(g, [[x0 - 24, y], [x1 + 22, y], [x1 + 22, y + 22], [x0 - 24, y + 22]], STEEL, 1, 0.1); } }, { light: 0.6 });
      for (const p of t.air) if (p.st === 3) piece(p);
      // rear side plate of the screen, the deck with its holes
      g.save(); g.translate(0, sh); spr('twScreenB', -670, -1130, 0, -740, () => { const g = ctx; pathOf(g, [[c[0] - 20, c[1] - 78], [d[0] + 4, d[1] - 78], [d[0] + 4, d[1] + 22], [c[0] - 20, c[1] + 22]]); g.fillStyle = steelFill(g, [70, 76, 84], c[0], c[1] - 80, d[0], d[1], 0.7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; for (let x = c[0] + 60; x < d[0]; x += 86) { g.beginPath(); g.moveTo(x, deckY(x) - 78); g.lineTo(x, deckY(x) + 20); g.stroke(); } }, { light: 0.4 });
      g.strokeStyle = '#c9cdd0'; g.lineWidth = 9; g.setLineDash([22, 13]); g.beginPath(); g.moveTo(c[0] - 16, c[1] + 6); g.lineTo(d[0] + 4, d[1] + 6); g.stroke(); g.setLineDash([]); g.restore();
      for (const p of t.air) if (p.st === 2) piece(p);
      g.save(); g.translate(0, sh); spr('twScreenF', -670, -1040, 0, -700, () => { const g = ctx, p = [214, 160, 40]; painted(g, [[c[0] - 26, c[1] + 12], [d[0] + 8, d[1] + 12], [d[0] + 8, d[1] + 50], [c[0] - 26, c[1] + 50]], p, 1, 0.1); for (let x = c[0] + 30; x < d[0]; x += 92) bolt(g, x, deckY(x) + 31, 7); }, { light: 0.8 });
      const mx = -320, my = deckY(-320) + 34; g.fillStyle = '#2f3338'; g.beginPath(); g.arc(mx, my, 46, 0, TAU); g.fill(); g.fillStyle = '#7c838b'; g.beginPath(); g.arc(mx, my, 36, 0, TAU); g.fill(); const th = on ? P.t * 32 : 0; g.fillStyle = '#33373c'; g.beginPath(); g.moveTo(mx, my); g.arc(mx, my, 33, th, th + 2.4); g.fill(); g.restore();
      const spring = (x, y0, y1) => { g.strokeStyle = '#1f2125'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(x + (i % 2 ? 15 : -15), y0 + (y1 - y0) * i / 8); g.stroke(); g.strokeStyle = '#8f959c'; g.lineWidth = 4; g.stroke(); };
      for (const x of [-530, -124]) { const y = deckY(x) + 50 + sh; spring(x, y, deckY(x) + 124); g.fillStyle = '#4b5057'; g.fillRect(x - 34, deckY(x) + 122, 68, 14); }
      // the feeder under the bin
      g.save(); g.translate(sh * 0.8, -sh * 0.8); spr('twPan', -1110, -1230, -490, -1020, () => { const g = ctx; g.fillStyle = '#34383d'; pathOf(g, [[a[0] - 20, a[1] - 96], [-750, -1190], [b[0], b[1] - 60], [b[0], b[1]], [a[0] - 20, a[1]]]); g.fill(); }, { light: 0.3 }); g.restore();
      for (const p of t.air) if (p.st === 1) piece(p);
      g.save(); g.translate(sh * 0.8, -sh * 0.8); spr('twPanF', -1110, -1230, -490, -1000, () => { const g = ctx; painted(g, [[a[0] - 34, a[1] - 100], [a[0] - 16, a[1] - 100], [a[0] - 16, a[1]], [b[0], b[1]], [b[0], b[1] + 30], [a[0] - 34, a[1] + 32]], [210, 154, 30], 1, 0.1); cyl(g, -910, -1070, 120, 58, [75, 110, 143], false); bolt(g, -850, -1041, 14); }, { light: 0.8 }); g.restore();
      for (const x of [-990, -630]) spring(x, -1230, -1112 + (x + 1010) * 0.07);
    }
    function ret(t, P) {
      if (!t.set.ret) return; const g = ctx, [a, b] = TW.RET, run = t.time * 1150, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      rubber(g, a[0], a[1], b[0], b[1], run); g.strokeStyle = '#2a2c30'; g.lineWidth = 9; g.beginPath(); for (let s = run % 150; s < l; s += 150) { const x = a[0] + ux * s, y = a[1] + uy * s; if (hid(x, y, 60)) continue; g.moveTo(x, y); g.lineTo(x - uy * -46, y + ux * -46); } g.stroke();   // cross-cleats: a belt this steep needs them
      for (const p of t.air) if (p.st === 5) { const q = { ...p, x: p.x + 26, y: p.y }; piece(q); }
      for (const [x, y] of [a, b]) { g.fillStyle = '#3a3d41'; g.beginPath(); g.arc(x - 12, y + 6, 30, 0, TAU); g.fill(); g.fillStyle = '#8b9096'; g.beginPath(); g.arc(x - 12, y + 6, 9, 0, TAU); g.fill(); }
      const [hx, hy] = CG.HEAD, sh = Math.sin(P.t * 95) * 2; g.save(); g.translate(0, sh); g.fillStyle = 'rgba(40,44,50,.9)'; pathOf(g, [[hx + 30, hy - 40], [hx - 150, hy + 6], [hx - 150, hy + 56], [hx + 30, hy + 10]]); g.fill(); g.strokeStyle = '#d2d6d8'; g.lineWidth = 9; g.setLineDash([20, 12]); g.beginPath(); g.moveTo(hx + 24, hy + 16); g.lineTo(hx - 150, hy + 62); g.stroke(); g.setLineDash([]); g.fillStyle = '#d6a028'; pathOf(g, [[hx + 30, hy + 24], [hx - 154, hy + 70], [hx - 154, hy + 94], [hx + 30, hy + 48]]); g.fill(); g.restore();
    }
    const sees = (x0, y0, x1, y1) => x1 > seen.x0 && x0 < seen.x1 && y1 > seen.y0 && y0 < seen.y1;
    function paint(t, P) {
      const j = t.jaw, c = t.cone, S = TW.S; sweepSprites({ rocks: j.rocks.concat(c.rocks, c.fly) }, P.dt); spriteBudget = 6;
      P.at(0, 0, 1, () => { plantFx(j, P.L, TW.JX, TW.JY, S); plantFx(c, P.L); plantFx(t, P.L); if (sees(-1960, -1800, -1100, 1000)) ret(t, P); });
      let jawIn = false; P.at(TW.JX, TW.JY, S, () => { if (sees(-420, -200, 1300, 1110)) { jawIn = true; jaw(j, P); } });
      P.at(0, 0, 1, () => {
        const coneIn = sees(-1900, -560, 1100, 1200); if (sees(-1400, -1780, 100, -1000)) bin(t, P); if (sees(-1000, -1300, 200, 1000)) screen(t, P);
        for (const p of t.air) if (p.st === 6) piece(p); drawFxBack(P.L);
        if (coneIn) ConeArt.dyn(c, P, { feed: false, fx() { drawFxFront(P.L, P.dt); } }); else drawFxFront(P.L, P.dt); if (coneIn && jawIn) void 0;
      });
    }
    return { near, paint };
  })();
  TowerSim.prototype.near = function (g) { TowerArt.near(g, this); };
  TowerSim.prototype.paint = function (P) { TowerArt.paint(this, P); };
