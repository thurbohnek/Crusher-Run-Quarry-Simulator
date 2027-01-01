'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* yard_draw.js — "Show all": the machines beyond the jaw, standing in the yard (docs/PLANT.md, section 4). A piece of render.js.
   They stand on a bench of rock behind the jaw plant, in the order of the plant map: the gyratory over the sizer, (the jaw,
   down on the floor), the tower with the cone or the impact crusher over the VSI, the hammer mill over the four-roll.
   Units here: mm, x as in the world (0 = the jaw's mouth), y up from the top of the bench.
   The still part is copied into the finished pictures of the surroundings (YARD.still); each picture only takes a few copies from one
   small sheet (YARD.live, YARD.lamps). The state of a machine (opt.plant) is only in its lamp, belts, wheels and dust. */
  const Yard = (() => {
    const COL = { gyr: [0, 1], sizer: [0, 0], cone: [2, 1], hsi: [2, 1], vsi: [2, 0], mill: [3, 1], rolls: [3, 0] };          // column, row (1 = upper): used where Stations.MAP says nothing
    const NAME = { gyr: 'GYRATORY', sizer: 'SIZER', cone: 'CONE', hsi: 'IMPACTOR', vsi: 'VSI SAND', mill: 'HAMMER MILL', rolls: 'FOUR-ROLL' };
    const CONE_K = [0.88, 1.08, 1.3], FAS = 1180, BIG = 1.14, WID = { gyr: 5600, sizer: 3600, hsi: 3900, vsi: 4000, mill: 3300, rolls: 3340, cone: 3500 }, HGT = { gyr: 5900, sizer: 2700, hsi: 2950, vsi: 3000, mill: 3500, rolls: 3100 };   // FAS: the board with the name under each machine. BIG: drawn a little bigger than they are, like the rest of the yard
    const TW = 2700, HW = 2800, BRD = 900;                                                                                             // half the width of a tower and of the gyratory's house
    // ---------- what stands where ----------
    let lay = null, layKey = '';
    const MAPS = () => typeof Stations !== 'undefined' && Stations.MAP || null;
    // sim.yardId: the one machine he runs instead of the jaw (game.js, staPlant): only that one stands on the bench
    function owned(up, one) { return one ? COL[one] ? [one] : [] : typeof Stations === 'undefined' || !Stations.YARD ? [] : Stations.owned({ up }).map(d => d.id).filter(id => COL[id]); }
    function layout(sim) {
      const up = sim.up, ids = owned(up, sim.yardId); if (!ids.length) return null;
      const mm = sim.mmpx, st = sim.stacker(), F = Machine.G.FEED, tr = sim.trGeom(), key = [ids.join(), up.cone || 0, up.power ? 1 : 0, sim.tier.id, up.loader || 0, mm].join('|'); if (key === layKey) return lay;
      const M = MAPS(), at = (id) => { const m = M && M[id]; if (!m) return COL[id]; const other = ids.find(o => o !== id && COL[o][0] === COL[id][0]), n = other && M[other]; return [COL[id][0], n ? (m[1] < n[1] ? 1 : 0) : COL[id][1]]; };   // (rows count downwards on the map)
      const col = (c) => ids.filter(id => at(id)[0] === c).sort((a, b) => at(a)[1] - at(b)[1]), G = col(0), T = col(2), R = col(3);
      const x1 = Math.max(F.x1, tr.hinge.x + tr.Lb) * mm + 600, head = st.head.x * mm, B = R.length && (T.length || G.length) ? Math.max(x1, 18000) : Math.max(x1, T.length ? 11500 : x1), A = head - (G.length ? T.length ? 18200 : sim.yardId ? 21500 : 14500 : 0);
      const h = clamp((1130 - (tr.rampY - (tr.spec.H + tr.spec.axle + 1600) / mm)) * mm + 900, 5600, 8600);
      const L = { ids, A, B, h, cols: [], m: {}, belts: [], piles: [], rot: [], dust: [], top: 0 };
      const stack = (list, x, w) => { let y = 0; const c = { x, w, items: [] }; for (const id of list) { const k = id === 'gyr' ? 1 : BIG * (id === 'cone' ? CONE_K[clamp(up.cone || 0, 0, 2)] : 1), H = (id === 'cone' ? 2750 : HGT[id]) * k; const it = L.m[id] = { id, x, w, f: y, y: y + FAS, H, k, wide: WID[id] * k }; c.items.push(it); y += FAS + H; } c.top = y; L.top = Math.max(L.top, y); L.cols.push(c); return c; };
      const belt = (id, x0, y0, xb, yb, o = {}) => L.belts.push(Object.assign({ id, x0, y0, x1: xb, y1: yb }, o));
      if (G.length) { const c = L.g = stack(G, Math.max(A, head - 40000) + 10300, HW), x = c.x + HW; L.top = Math.max(L.top, c.top + 4300); belt(G[0], x + 480, 500, x + 3250, 2900, { legs: 2 }); L.piles.push({ x: x + 3650, h: 2050, big: 1 }); L.dust.push({ id: G[0], x: x + 3650, y: 2300 }); L.dust.push({ id: G[G.length - 1], x: c.x, y: c.top + 200 }); }
      if (T.length) { const c = L.t = stack(T, clamp(B - (R.length ? 13900 : 9000), 3600, 5000), TW), x = c.x - TW, two = T.length > 1; L.feed = { x0: head - 7600, y0: 900 - h, x1: x + 1500, y1: c.top + 650 };
        belt(T[T.length - 1], L.feed.x0, L.feed.y0, L.feed.x1, L.feed.y1, { gallery: 1 });
        if (two) { belt('vsi', x - 480, 480, x - 7200, 3000, { legs: 3 }); L.piles.push({ x: x - 7500, h: 1900, sand: 1 }); }
        belt(T[T.length - 1], x - 480, two ? 700 : 500, x - 3050, 3000, { legs: 2 }); L.piles.push({ x: x - 3400, h: 1950, sand: T[T.length - 1] === 'vsi' }); L.dust.push({ id: T[0], x: x - 3400, y: 2300 }); L.dust.push({ id: T[T.length - 1], x: c.x, y: c.top + 300 }); }
      if (R.length) { const c = L.r = stack(R, B - 4300, TW), x = c.x - TW; belt(R[0], x - 480, 500, x - 2350, 2150, { legs: 1 }); L.piles.push({ x: x - 2500, h: 1300 }); belt(R[R.length - 1], c.x + 13000, c.top - 5200, c.x + 900, c.top + 550, { legs: 5, solid: 1 }); L.dust.push({ id: R[0], x: x - 2500, y: 1650 }); L.dust.push({ id: R[R.length - 1], x: c.x, y: c.top + 300 }); }
      for (const id of ids) { const m = L.m[id]; for (const [x, y, r, dir, kind] of ROT[id] || []) L.rot.push({ id, x: m.x + x * m.k, y: m.y + y * m.k, k: m.k, dir, kind }); }
      { const H = 1130 * mm; L.lamp = { x: 1165 * mm, y: H + 330 + H * 0.12 - h, r: 95 + H * 0.045 }; }
      layKey = key; return lay = L;
    }
    // ---------- what render.js asks ----------
    const on = (sim) => !sim.isPlant && !!layout(sim);
    // the picture has to reach round it all. b: { x0, x1, y0 } in world units
    function box(sim, b) { const L = sim.isPlant ? null : layout(sim); if (!L) return b; const mm = sim.mmpx; b.x0 = Math.min(b.x0, L.A / mm); b.x1 = Math.max(b.x1, L.B / mm); b.y0 = Math.min(b.y0, 1130 - (L.h + L.top + 900) / mm); return b; }
    const key = (sim) => { const L = layout(sim); return L ? layKey : ''; };
    // close up the bench would hide the sky and the face behind the jaw: it is only there from a distance
    const alpha = (sim, Z) => 1 - smoothstep(56, 70, 1000 * Z / sim.mmpx);
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

    // ============================================================ the machines, as they look when he runs them: cut open, same paint
    const tone = (c) => Look.on ? LookM.rich(c) : c, dkn = (c, k) => mixc(c, [0, 0, 0], k), DARK = '#1d2026', PLATE = '#3f444d';
    const ROT = { hsi: [[-430, 1130, 660, -1, 'hsi']], mill: [[-40, 1330, 760, 1, 'mill']], sizer: [[-790, 1130, 560, 1, 'sizer'], [170, 1130, 560, -1, 'sizer']], rolls: [[-760, 1850, 470, 1, 'rolls'], [220, 1850, 470, -1, 'rolls'], [-760, 800, 470, 1, 'rolls'], [220, 800, 470, -1, 'rolls']] };
    // steel plates bolted on a wall behind the stones
    function plates(K, x0, y0, x1, y1) { K.rect(x0, y0, x1 - x0, y1 - y0, PLATE); K.g.fillStyle = 'rgba(8,10,18,.55)'; for (let y = y0, r = 0; y < y1; y += 430, r++) { K.g.fillRect(x0, -y - 30, x1 - x0, 40); for (let x = x0 + (r % 2 ? 330 : 660); x < x1; x += 660) K.g.fillRect(x, -Math.min(y1, y + 430), 36, Math.min(430, y1 - y)); } }
    const pockets = (K, x, y, w, h, nx, ny, c) => { const a = w / nx, b = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) K.rect(x + a * (i + 0.16), y + b * (j + 0.14), a * 0.68, b * 0.72, c); };
    const motor = (K, x, y, w, h) => { K.rect(x + w * 0.1, y - 130, w * 0.8, 150, '#2c2f33'); K.tube(x, y, w, h, [66, 116, 164]); for (let i = 1; i < 6; i++) K.rect(x + w * i / 6, y + 50, 45, h - 100, 'rgba(8,14,30,.35)'); };
    const ART = {
      cone(K, m, up) {
        const c = tone(up.cone > 1 ? [178, 58, 40] : up.cone ? [214, 160, 40] : [58, 110, 160]), C = rgb(c), D = rgb(dkn(c, 0.4));
        motor(K, 1500, 170, 640, 520); K.rect(1380, 300, 170, 260, '#b9bdc3');
        K.poly(DARK, [-1150, 0], [1150, 0], [1150, 1100], [760, 1700], [820, 2150], [-820, 2150], [-760, 1700], [-1150, 1100]);
        K.rect(-1100, 120, 2200, 700, D); K.rect(-420, 100, 840, 720, C); K.rect(-150, 60, 300, 900, '#b8bec6');
        K.poly('#8b94a3', [-1000, 930], [1000, 930], [860, 1080], [150, 1840], [-150, 1840], [-860, 1080]); K.poly('#5b626e', [-190, 1780], [190, 1780], [70, 1960], [-70, 1960]);
        for (const s of [-1, 1]) { const P = (...p) => p.map(([x, y]) => [x * s, y]); K.poly(C, ...P([1050, 0], [1480, 0], [1420, 900], [1120, 960], [1050, 700])); K.poly(C, ...P([1090, 1020], [1560, 1000], [1560, 1190], [1300, 1260], [1240, 1560], [1060, 1620], [1040, 2160], [790, 2160], [740, 1700], [1130, 1180])); K.line('#4d9fc4', 60, ...P([1110, 1150], [760, 1680], [800, 2100])); K.rect(s > 0 ? 1440 : -1560, 420, 120, 600, '#c9ccd0'); K.rect(s > 0 ? 1420 : -1580, 260, 160, 240, '#26282d'); }
        K.poly('#5a6068', [-1180, 2700], [1180, 2700], [820, 2130], [-820, 2130]); K.poly('#33373e', [-960, 2660], [960, 2660], [700, 2180], [-700, 2180]); K.poly('#8f897d', [-640, 2330], [-200, 2560], [260, 2520], [660, 2300], [600, 2180], [-600, 2180]); for (const x of [-1240, 1060]) K.rect(x, 2650, 180, 90, '#f0b81e');
      },
      hsi(K) {
        const C = rgb(tone([184, 58, 36])), D = rgb(dkn(tone([184, 58, 36]), 0.32));
        motor(K, -2280, 820, 620, 560); K.poly(C, [-1250, 0], [-1620, 480], [-1620, 1680], [-1360, 2130], [-470, 2920], [20, 2920], [20, 2430], [1560, 2300], [1560, 0]);
        K.poly(PLATE, [-1040, 130], [-1390, 580], [-1390, 1600], [-1180, 1990], [-400, 2680], [40, 2680], [40, 2080], [420, 1720], [420, 980], [180, 130]); K.poly('rgba(8,10,18,.5)', [-1040, 130], [-1390, 580], [-1390, 1050], [420, 1050], [180, 130]);
        K.line(D, 170, [-1240, 1780], [-1060, 1240]); K.line(D, 170, [-820, 2380], [-420, 1980]); K.line('#e8b024', 130, [-1150, 2420], [-900, 2160]); pockets(K, 520, 120, 980, 2050, 2, 4, D);
        K.poly('#8f897d', [40, 2080], [200, 2440], [900, 2520], [1500, 2310], [420, 1900]); K.rect(620, 2300, 960, 90, '#2a2d33');
      },
      sizer(K) {
        const C = rgb(tone([206, 122, 24])), D = rgb(dkn(tone([206, 122, 24]), 0.32));
        plates(K, -1420, 1500, 760, 2700); K.poly(DARK, [-1080, 0], [-1420, 500], [-1420, 1900], [760, 1900], [760, 500], [420, 0]);
        K.poly(C, [-1500, 0], [-1000, 0], [-1330, 480], [-1330, 1300], [-1200, 1500], [-1420, 1900], [-1420, 2620], [-1560, 2620], [-1560, 1950], [-1900, 1350], [-1640, 1250]); K.poly('#26303c', [-1800, 1360], [-1560, 1840], [-1380, 1560], [-1420, 1380]);
        K.poly(C, [400, 0], [1700, 0], [1700, 1960], [780, 1960], [560, 1500], [680, 1300], [680, 480]); pockets(K, 860, 100, 780, 1750, 2, 4, D); K.line('#f0b81e', 90, [640, 1990], [1700, 2010]);
        K.poly('#a19b90', [-980, 1640], [-700, 2060], [-260, 1980], [80, 2230], [520, 2060], [640, 1640]); K.poly('#c4beb2', [-700, 2060], [-260, 1980], [-420, 1740], [-760, 1760]); K.poly('#cfc9bd', [80, 2230], [520, 2060], [300, 1800], [0, 1900]);
      },
      rolls(K) {
        const C = rgb(tone([34, 104, 112])), D = rgb(dkn(tone([34, 104, 112]), 0.3)); plates(K, -1400, 100, 860, 3050);
        K.poly(C, [-1640, 0], [-1000, 0], [-1330, 420], [-1330, 1100], [-1130, 1290], [-1330, 1400], [-1330, 2180], [-1180, 2380], [-1420, 2560], [-1420, 3080], [-1560, 3080], [-1560, 2500], [-1640, 2350]);
        K.poly(C, [460, 0], [1700, 0], [1700, 2560], [860, 2560], [640, 2380], [790, 2180], [790, 1400], [590, 1290], [790, 1100], [790, 420]); pockets(K, 930, 120, 700, 2300, 2, 5, D); K.line('#f0b81e', 80, [800, 2600], [1700, 2620]);
        K.poly('#7d6a55', [-420, 2330], [-100, 2620], [420, 2720], [820, 2600], [560, 2330]);
      },
      mill(K) {
        const C = rgb(tone([62, 124, 104])), D = rgb(dkn(tone([62, 124, 104]), 0.45));
        for (const s of [-1, 1]) K.poly(D, [s * 1150, 0], [s * 1330, 0], [s * 1230, 420], [s * 1050, 420]); K.rect(-1000, 120, 2000, 90, '#23262c'); motor(K, 1480, 160, 640, 560); K.line('#17181a', 70, [150, 1330], [1700, 480]);
        K.poly(C, [-1330, 380], [1330, 380], [1330, 520], [1180, 640], [1180, 2080], [760, 2460], [-900, 2460], [-1180, 1700], [-1330, 1300]); K.poly(D, [-960, 520], [960, 520], [1000, 1900], [660, 2260], [-740, 2260], [-1000, 1650]);
        K.disc(-40, 1330, 960, '#20302c'); K.g.strokeStyle = '#9aa29f'; K.g.lineWidth = 70; K.g.setLineDash([90, 70]); K.g.beginPath(); K.g.arc(-40, -1330, 900, 0.15, Math.PI - 0.15); K.g.stroke(); K.g.setLineDash([]);
        K.poly('#4c5159', [-1180, 3480], [-820, 2420], [330, 2420], [700, 3080]); K.poly('#2f333a', [-1050, 3330], [-740, 2480], [250, 2480], [540, 2980]); K.poly('#a19b90', [-640, 2480], [-420, 2820], [40, 2900], [320, 2700], [230, 2480]);
      },
      vsi(K) {
        const C = rgb(Look.on ? [206, 200, 184] : [180, 175, 160]), D = '#8d8a80'; motor(K, 1750, 520, 560, 720); K.line('#17181a', 80, [100, 620], [1900, 620]);
        for (const s of [-1, 1]) K.poly(D, [s * 1000, 0], [s * 1420, 0], [s * 1240, 640], [s * 1060, 640]);
        K.poly(C, [-1080, 480], [1080, 480], [1120, 860], [1640, 1330], [1640, 2320], [-1640, 2320], [-1640, 1330], [-1120, 860]); K.poly(DARK, [-930, 560], [930, 560], [960, 900], [1470, 1400], [1470, 2180], [-1470, 2180], [-1470, 1400], [-960, 900]);
        for (const s of [-1, 1]) { K.poly('#a79f90', [s * 1470, 1400], [s * 1470, 2100], [s * 1230, 1960], [s * 1060, 1400]); K.rect(s > 0 ? 1080 : -1430, 2320, 350, 150, '#8c2f26'); K.line('#33373e', 110, [s * 1150, 2360], [s * 420, 2760]); }
        K.rect(-160, 300, 320, 1500, '#9aa2ab'); K.rect(-620, 1640, 1240, 400, '#59606b'); K.rect(-620, 1800, 1240, 90, '#c9ccd0'); K.rect(-190, 2020, 380, 520, '#4c5159');
        K.poly('#5a6068', [-700, 2960], [700, 2960], [230, 2480], [-230, 2480]); K.poly('#a19b90', [-480, 2830], [0, 3010], [480, 2830], [220, 2560], [-220, 2560]);
      },
      gyr(K) {
        const C = rgb(tone([164, 62, 46])), O = rgb(tone([206, 122, 34])); K.rect(-2350, 0, 4700, 4300, '#2b2d33'); K.rect(-2350, 1450, 4700, 110, '#7d838b'); for (const x of [-2050, 1750]) { K.rect(x, 3500, 300, 90, '#fff0c4'); K.poly('rgba(255,226,160,.2)', [x, 3500], [x + 300, 3500], [x + 700, 1560], [x - 400, 1560]); }
        motor(K, 1560, 1600, 640, 560); K.rect(1080, 1800, 500, 130, '#aeb3ba');
        K.poly(DARK, [-1000, 0], [1000, 0], [1000, 1700], [720, 2100], [1250, 4300], [-1250, 4300], [-720, 2100], [-1000, 1700]);
        for (const s of [-1, 1]) { const P = (...p) => p.map(([x, y]) => [x * s, y]); K.poly(C, ...P([950, 250], [1300, 250], [1260, 1500], [1560, 1600], [1560, 1780], [1360, 1900], [1420, 3500], [1700, 3560], [1700, 3800], [1300, 4250], [1160, 4250], [740, 2150], [1020, 1620])); K.poly(O, ...P([320, 700], [1000, 640], [1000, 1080], [320, 1180])); K.line('#c9ccd0', 70, ...P([1170, 4150], [740, 2180])); }
        K.rect(-170, 200, 340, 3700, '#aeb5be'); K.poly('#8b94a3', [-180, 3650], [180, 3650], [420, 2700], [660, 1720], [-660, 1720], [-420, 2700]);
        for (const s of [-1, 1]) K.poly('#a19b90', [s * 330, 3000], [s * 1060, 3500], [s * 1220, 4200], [s * 560, 4350], [s * 220, 3700]); K.poly(O, [-1350, 4060], [-240, 4560], [240, 4560], [1350, 4060], [1300, 3860], [220, 4260], [-220, 4260], [-1300, 3860]);
        // the hopper in its concrete, and the arm that breaks the blocks that stick
        plates(K, -2100, 4300, 2100, 5900); K.g.save(); K.g.scale(1, 1); for (const s of [-1, 1]) K.poly('#a29a8d', [s * 1300, 4200], [s * 2800, 4200], [s * 2800, 5900], [s * 2150, 5900]); K.g.restore();
        K.poly('#b9b3a6', [-900, 4460], [-520, 5060], [180, 5150], [560, 4860], [900, 4460]); K.poly('#d4cec1', [-520, 5060], [180, 5150], [20, 4760], [-420, 4700]);
        K.line('#dda41f', 260, [2450, 5900], [2350, 7500], [900, 6900]); K.line('#3a3e45', 240, [900, 6900], [760, 5900]); K.disc(2350, 7500, 170, '#3a3e45'); K.rail(-2000, 2050, 5900);
      }
    };
    // ---------- things around them ----------
    function conv(K, b, ground) {   // a belt on a truss with its legs down to the ground
      const { x0, y0, x1, y1 } = b, dx = x1 - x0, dy = y1 - y0, n = Math.max(3, Math.round(Math.hypot(dx, dy) / 1500)), at = (k, o) => [x0 + dx * k, y0 + dy * k + o], w = b.gallery ? 1.25 : 1;
      const legs = b.gallery ? 4 : b.legs || 2; for (let i = 1; i <= legs; i++) { const [x, y] = at(b.gallery ? 0.32 + i * 0.145 : i / (legs + 0.4), -330 * w), g = ground(x, y); if (y - g < 500) continue; const s = Math.min(420, 110 + (y - g) * 0.05); K.line('#2b2e34', 130, [x + 60, y], [x + s, g]); K.line('#6b727d', 130, [x - 60, y], [x - s, g]); if (y - g > 2200) { K.line('#454a53', 70, [x - s * 0.7, g + (y - g) * 0.35], [x + s * 0.45, g + (y - g) * 0.65]); K.line('#454a53', 70, [x + s * 0.7, g + (y - g) * 0.35], [x - s * 0.45, g + (y - g) * 0.65]); } K.rect(x - s - 160, g - 60, s * 2 + 320, 130, '#99917f'); }
      K.line('#23262c', 120, at(0, -430 * w), at(1, -430 * w)); if (Look.on) K.line('#858d99', 55, at(0, -400 * w), at(1, -400 * w)); for (let i = 0; i < n; i++) { K.line('#4a505a', 60, at(i / n, -420 * w), at((i + 0.5) / n, -90)); K.line('#30343c', 60, at((i + 0.5) / n, -90), at((i + 1) / n, -420 * w)); }
      K.line('#2b2e34', 170, at(0, -60), at(1, -60)); K.line(Look.on ? '#d9a21c' : '#c9a227', 70, at(0, -100), at(1, -100)); K.line('#121316', 130, at(0, 60), at(1, 60)); for (const k of [0, 1]) { const [x, y] = at(k, 20); K.disc(x, y, 230, '#2a2d33'); K.disc(x, y, 170, '#8a9099'); }
    }
    function heap(K, p, col) {
      const g = K.g, h = p.h, r = h / 0.72, N = makeNoise(Math.round(p.x) + 9), c = p.sand ? [206, 180, 124] : mixc(col, [255, 250, 240], 0.08), pth = () => { g.beginPath(); g.moveTo(p.x - r * 1.06, 0); for (let i = 0; i <= 20; i++) { const u = i / 10 - 1; g.lineTo(p.x + u * r, -h * (1 - Math.sqrt(u * u + 0.004)) * (1 + (N.h(i, 4) - 0.5) * 0.05) - 30); } g.lineTo(p.x + r * 1.06, 0); g.closePath(); };
      pth(); g.fillStyle = rgb(c); g.fill(); g.save(); g.clip(); if (Look.on) { g.fillStyle = 'rgba(255,240,208,.22)'; g.fillRect(p.x - r * 1.1, -h, r * 1.1, h); }
      g.fillStyle = Look.on ? 'rgba(30,28,48,.42)' : 'rgba(0,0,0,.26)'; g.beginPath(); g.moveTo(p.x - r * 0.04, -h * 1.1); g.lineTo(p.x + r * 1.2, -h); g.lineTo(p.x + r * 1.2, 0); g.lineTo(p.x + r * 0.3, 0); g.quadraticCurveTo(p.x + r * 0.08, -h * 0.5, p.x - r * 0.04, -h * 1.1); g.fill();
      const n = p.sand ? 40 : 170, z = p.big ? 130 : p.sand ? 40 : 75; for (const d of [0, 1]) { g.fillStyle = d ? 'rgba(255,248,230,.3)' : 'rgba(24,22,32,.3)'; g.beginPath(); for (let i = 0; i < n; i++) { const x = p.x + (N.r() * 2 - 1) * r, y = -N.r() * h, s = z * (0.5 + N.r()); g.moveTo(x - s, y); g.lineTo(x - s * 0.2, y - s * 0.7); g.lineTo(x + s, y - s * 0.1); g.lineTo(x + s * 0.3, y + s * 0.5); } g.fill(); } g.restore();
    }
    // the board under a machine: its name and the socket of its lamp
    function board(K, m) {
      const w = m.w * 2 + BRD, x = m.x - w / 2; K.rect(x, m.f, w, FAS, '#24282d'); K.rect(x, m.f + FAS - 90, w, 90, '#f0b01e'); K.disc(x + 560, m.f + FAS * 0.47, 440, '#0d0f12');
      const t = I18N.t(NAME[m.id]), g = K.g; let fs = 1330; const F = () => g.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; F(); const W0 = w - 1330, tw = g.measureText(t).width; if (tw > W0) { fs *= W0 / tw; F(); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fbf6e8'; g.fillText(t, x + 1090 + W0 / 2, -(m.f + FAS * 0.45)); g.textBaseline = 'alphabetic';
    }
    function tower(K, c) {
      const x0 = c.x - c.w, x1 = c.x + c.w, n = c.items.length;
      c.items.forEach((m, i) => { const t = m.y + m.H; if (i < n - 1 || m.id !== 'gyr') { const top = i < n - 1 ? t : m.y + Math.min(m.H, 1500); if (i < n - 1) { K.line('#565d67', 110, [x0 + 150, m.y], [x1 - 150, t]); K.line('#4a505a', 110, [x1 - 150, m.y], [x0 + 150, t]); for (const x of [x0, x1 - 260]) K.rect(x, m.y, 260, top - m.y, '#6b727d'); } } });
      c.items.forEach((m, i) => { board(K, m); if (i === n - 1) K.rail(x0 - 100, x1 + 100, m.y); K.g.save(); K.g.translate(m.x, -m.y); K.g.scale(m.k, m.k); ART[m.id](K, m, K.up); K.g.restore();
        if (i < n - 1) for (const s of [-1, 1]) K.rect(s > 0 ? x1 - 150 : x0 - 60, m.y, 210, m.H, '#7b838f');   // the near columns
      });
      // the stair up the side
      if (n > 1) { const h0 = c.items[1].y; K.line('#b98d17', 90, [x1 + 100, h0], [x1 + 1500, 0]); K.line('#e0b02a', 60, [x1 + 260, h0 + 900], [x1 + 1560, 900]); for (let i = 1; i < 12; i++) { const k = i / 12; K.line('#6f5a18', 60, [x1 + 100 + 1400 * k, h0 * (1 - k)], [x1 + 300 + 1400 * k, h0 * (1 - k)]); } }
    }
    // the trucks' road up to the hopper on the left: a wall of concrete blocks, and a haul truck on it
    function house(K, c) {
      const g = K.g, x0 = c.x - c.w, T = c.top, L = x0 - 60000; g.fillStyle = Look.on ? '#968f83' : '#8b867c'; g.fillRect(L, -T, 60000, T); const N = makeNoise(5), w = 1500, h = T / Math.max(3, Math.round(T / 1250));
      for (let y = 0, r = 0; y < T - 10; y += h, r++) for (let x = x0 - (r % 2 ? w / 2 : 0); x > L; x -= w) { const v = N.r(); if (x < x0 - 30000) break; g.fillStyle = v < 0.5 ? `rgba(255,246,226,${v * 0.26})` : `rgba(26,24,38,${(v - 0.5) * 0.26})`; g.fillRect(x - w, -y - h, w, h); g.fillStyle = 'rgba(20,18,26,.45)'; g.fillRect(x - w, -y - 45, w, 45); g.fillRect(x - 45, -y - h, 45, h); if (Look.on) { g.fillStyle = 'rgba(255,248,228,.3)'; g.fillRect(x - w, -y - h, w, 40); } }
      if (Look.on) { const q = g.createLinearGradient(0, -T, 0, 0); q.addColorStop(0, 'rgba(255,240,208,.16)'); q.addColorStop(0.5, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(24,20,34,.36)'); g.fillStyle = q; g.fillRect(L, -T, 60000, T); }
      K.rect(L, T - 40, 60000, 190, '#a08f72'); K.rect(x0 - 500, T + 150, 420, 330, '#f0b01e');
      const low = c.items[0], up = c.items[c.items.length - 1]; K.rect(x0, 0, c.w * 2, T, '#a29a8d'); if (low.id === 'sizer') K.rect(x0 + 420, low.y, c.w * 2 - 840, low.H, '#23252b'); void up;
      // the truck, backed up to the edge, nose to the left
      g.save(); g.translate(x0 - 7350, -T - 150); g.scale(0.92, 0.92); const Y = Look.on ? '#efb01c' : '#dba41e', D = '#a87a10', wheel = (x) => { if (Look.on) LookM.wheelArt(g, x, -900, 900, '#e8b024'); else { K.disc(x, 900, 900, '#17181a'); K.disc(x, 900, 460, Y); } };
      K.rect(700, 950, 6300, 420, '#2a2d33'); K.poly('#a19b90', [2700, 3300], [3700, 4150], [5400, 4350], [6900, 3500]); K.poly('#c4beb2', [3700, 4150], [5400, 4350], [4700, 3700], [3300, 3500]); K.poly(Y, [2000, 3750], [2500, 3380], [7500, 3380], [6900, 1700], [3300, 1500], [2500, 2300]); for (let i = 0; i < 5; i++) K.rect(3200 + i * 800, 1750, 150, 1450, 'rgba(60,36,0,.4)'); K.poly(Y, [500, 3950], [2700, 3780], [2700, 3560], [500, 3740]);
      K.poly(Y, [250, 1000], [2050, 1000], [2050, 3350], [700, 3350], [350, 2300]); K.poly('#a9c3cf', [620, 2150], [1500, 2150], [1500, 3150], [880, 3150]); K.rect(150, 850, 1900, 330, D); K.disc(330, 1450, 130, '#fff2c0'); wheel(1700); wheel(5900); g.restore();
    }
    // the jaw's own lamp: a box on a post behind the frame, as big as the crusher asks for
    function mast(K, L) {
      const { x, y, r } = L.lamp, f = -L.h, w = r * 0.42; K.rect(x - w / 2, f, w, y - f - r, '#6b727d'); K.rect(x - r * 1.6, f, r * 3.2, 90, '#8f887b'); K.rect(x - r * 1.45, y - r * 1.45, r * 2.9, r * 2.9, '#24282d'); K.rect(x - r * 1.45, y + r * 1.25, r * 2.9, r * 0.28, '#f0b01e'); K.disc(x, y, r * 1.12, '#0d0f12');
    }
    function pylon(K, x) {
      for (const [a, b] of [[-900, -250], [900, 250]]) K.line('#7d8388', 130, [x + a, 0], [x + b, 11500]); for (let i = 0; i < 6; i++) { const a = 900 - i * 108, y = i * 1900; K.line('#8a9095', 60, [x - a, y], [x + a - 108, y + 1900]); K.line('#8a9095', 60, [x + a, y], [x - a + 108, y + 1900]); }
      for (const [y, w] of [[9900, 2300], [11300, 1700]]) { K.line('#7d8388', 150, [x - w, y], [x + w, y]); for (const s of [-1, 1]) { K.rect(x + s * w - 70, y - 650, 140, 650, '#7a3f2a'); const g = K.g; g.strokeStyle = 'rgba(40,42,48,.6)'; g.lineWidth = 45; g.beginPath(); g.moveTo(x + s * w, 650 - y); g.quadraticCurveTo(x + s * w - 22000, 3600 - y, x + s * w - 48000, -2600 - y); g.stroke(); } }
    }
    // ---------- the bench of rock they stand on ----------
    const FP = () => Look.on ? { p: 10, y: 40.3, h: 13.7, u0: 100, u1: 238 } : { p: 8, y: 28.6, h: 13.4, u0: 60, u1: 240 };   // the lowest bench of the painted quarry face (metres in it)
    function bench(g, L, weather) {
      const h = L.h, f = FP(), kx = h / f.h, wd = (f.u1 - f.u0) * kx, X = L.A - 11000, winter = weather && weather.kind === 'snow', wet = weather && weather.wet > 0.5, N = makeNoise(31);
      const lip = (x) => (N.n2(x * 0.0006, 3) - 0.5) * 420 + (N.n2(x * 0.0021, 8) - 0.5) * 160, x0 = X - wd, x1 = X + 2 * wd, back = 2300;
      // the top of the bench: gravel, worn pale where the machines stand
      g.beginPath(); g.moveTo(x0, 1100); for (let x = x0; x <= x1; x += 700) g.lineTo(x, -back + lip(x + 9e5) * 0.8); g.lineTo(x1, 1100); g.closePath(); const c = winter ? [214, 221, 230] : wet ? [128, 114, 98] : Look.on ? [184, 164, 136] : [132, 122, 108], q = g.createLinearGradient(0, -back, 0, 500); q.addColorStop(0, rgb(mixc(c, [190, 200, 212], 0.4))); q.addColorStop(0.5, rgb(c)); q.addColorStop(1, rgb(mixc(c, [255, 240, 210], 0.22))); g.fillStyle = q; g.fill();
      for (const [col, sd] of [['rgba(40,34,44,.2)', 0], ['rgba(255,244,220,.26)', 5]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 260; i++) { const x = x0 + N.r() * (x1 - x0), y = -back * 0.9 + N.r() * (back + 300), s = 30 + N.r() * 90; g.rect(x, y + sd, s * 1.6, s * 0.6); } g.fill(); }
      // its front: the rock of the quarry itself
      g.save(); g.beginPath(); g.moveTo(x0, h + 60); for (let x = x0; x <= x1; x += 350) g.lineTo(x, 420 + lip(x)); g.lineTo(x1, h + 60); g.closePath(); g.save(); g.clip(); const im = layers.face; if (im) for (let i = -1; i <= 1; i++) { g.save(); if (i) { g.translate(i < 0 ? 2 * X : 2 * (X + wd), 0); g.scale(-1, 1); } g.drawImage(im, f.u0 * f.p, f.y * f.p, (f.u1 - f.u0) * f.p, f.h * f.p, X, 0, wd + 30, h + 60); g.restore(); }
      const v = g.createLinearGradient(0, 0, 0, h); if (Look.on) { v.addColorStop(0, 'rgba(255,232,190,.24)'); v.addColorStop(0.3, 'rgba(120,96,70,.1)'); v.addColorStop(1, 'rgba(38,30,44,.36)'); } else { v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.3)'); } g.fillStyle = v; g.fillRect(x0, 0, x1 - x0, h + 60); g.restore(); g.restore();
      g.strokeStyle = Look.on ? 'rgba(255,238,204,.75)' : 'rgba(230,220,200,.4)'; g.lineWidth = 110; g.beginPath(); for (let x = x0; x <= x1; x += 350) g.lineTo(x, 420 + lip(x)); g.stroke(); g.strokeStyle = 'rgba(30,24,34,.4)'; g.beginPath(); for (let x = x0; x <= x1; x += 350) g.lineTo(x, 540 + lip(x)); g.stroke();
      // a safety berm of stones along the edge
      for (const [col, o, k] of [['rgba(36,30,40,.5)', 70, 1.06], ['#8d8576', 0, 1], [Look.on ? '#cfc4ae' : '#a39a88', -60, 0.62]]) { const M = makeNoise(77); g.fillStyle = col; g.beginPath(); for (let x = x0; x < x1; x += 1000 + M.r() * 900) { const s = (170 + M.r() * 210) * k, y = 330 + lip(x) + o; g.moveTo(x - s, y); g.lineTo(x - s * 0.7, y - s * 0.9); g.lineTo(x + s * 0.2, y - s * 1.2); g.lineTo(x + s, y - s * 0.4); g.lineTo(x + s * 0.8, y + s * 0.2); g.closePath(); } g.fill(); }
      g.fillStyle = Look.on ? 'rgba(40,32,42,.3)' : 'rgba(0,0,0,.25)'; g.fillRect(x0, h - 160, x1 - x0, 260);
    }
    function shadows(g, L) {
      const a = Look.on ? 0.26 : 0.18, s = Look.on ? 0.55 : 0; g.fillStyle = `rgba(28,22,34,${a})`; const box = (x0, x1, h) => { g.beginPath(); g.moveTo(x0, 30); g.lineTo(x1, -260); g.lineTo(x1 + h * s, 60); g.lineTo(x1 + h * s - 300, 360); g.lineTo(x0 + 300, 330); g.closePath(); g.fill(); };
      for (const c of L.cols) box(c.x - c.w - 200, c.x + c.w + 200, Math.min(6500, c.top)); for (const p of L.piles) box(p.x - p.h * 1.3, p.x + p.h * 1.3, p.h * 0.8);
    }
    // ---------- into the finished pictures of the surroundings, behind the jaw plant ----------
    // It is painted once for each size it is seen in, in upright strips (T) on canvases of their own, a part of a strip at a time;
    // the bands of the surroundings only copy from them. Two sizes are kept: the still view and the one that moves
    const kept = [], STRIP = 1.0e5, EDGE = 5; let stoneK = '', stoneC = null;
    // the colour of this quarry's stone
    function stone(sim) {
      const dep = sim.save && sim.save.stats ? Career.deposit(sim.save) : null, k = JSON.stringify(dep); if (k === stoneK && stoneC) return stoneC; let t = 0, c = [0, 0, 0];
      for (const id in dep || {}) { const m = MATS[id]; if (!m || m.steel || m.soil) continue; const w = dep[id]; c = c.map((v, i) => v + mixc(m.base, m.fresh, 0.45)[i] * w); t += w; } stoneK = k; return stoneC = t > 0 ? c.map(v => v / t) : [160, 156, 148];
    }
    function* paint(E, sim, L, weather) {
      const mm = sim.mmpx, col = stone(sim), set = (t, i) => { t.setTransform(E.a, 0, 0, E.a, E.e - E.X + EDGE - i * E.w, E.fy - E.top + EDGE); t.translate(0, 1130 - L.h / mm); t.scale(1 / mm, 1 / mm); };
      while (E.T.length < E.n) {
        const i = E.T.length, cw = E.w + 2 * EDGE, ch = E.h + 2 * EDGE, c = off(cw, ch), g = c.getContext('2d'), m = off(cw, ch), t = m.getContext('2d'), X0 = (E.X + i * E.w - E.e) / E.a * mm - 200, X1 = X0 + E.w / E.a * mm + 400, sees = (a, b) => b > X0 && a < X1;
        try {
          set(g, i); bench(g, L, weather); shadows(g, L); note('gård', cw * ch / 1e6); flush(c); yield; set(t, i);
          const part = (f) => swapCtx(t, () => { const K = kitPen(sim); K.g = t; K.up = sim.up; t.save(); f(K); t.restore(); }), gnd = (x, y) => y < 200 ? -L.h : 0, px = L.t ? L.t.x - 13200 : L.g ? L.g.x + 9500 : -6000, over = (b) => sees(Math.min(b.x0, b.x1) - 1300, Math.max(b.x0, b.x1) + 1300);
          part((K) => { mast(K, L); if (sim.up.power) pylon(K, px); for (const b of L.belts) if (over(b)) { if (b.gallery) { K.rect(b.x0 - 700, b.y0 - 900, 1500, 500, '#3b3f44'); K.poly('#55595e', [b.x0 - 1000, b.y0 + 900], [b.x0 + 900, b.y0 + 900], [b.x0 + 450, b.y0 + 100], [b.x0 - 550, b.y0 + 100]); conv(K, b, gnd); } else if (b.solid) conv(K, b, gnd); } });
          for (const p of L.piles) if (sees(p.x - p.h * 1.6, p.x + p.h * 1.6)) part((K) => heap(K, p, col)); for (const b of L.belts) if (!b.gallery && !b.solid && over(b)) part((K) => conv(K, b, () => 0)); flush(m); yield;
          for (const c2 of L.cols) if (sees(c2 === L.g ? -1e9 : c2.x - c2.w - 700, c2.x + c2.w + 1700)) { part((K) => { if (c2 === L.g) house(K, c2); tower(K, c2); }); flush(m); yield; }
          if (Look.on) Look.finish(m, E.a, { light: 0, rim: 1.1 * Math.min(1, 0.06 / (E.a / mm)), rimA: 0.4, cut: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(m, 0, 0); flush(c);
        } finally { drop(m); }
        E.T.push(c); yield;
      }
    }
    function* still(g, sim, C, weather) {
      const L = sim.isPlant ? null : layout(sim); if (!L) return; const al = alpha(sim, C.Z); if (al < 0.01) return;
      const mm = sim.mmpx, M = g.getTransform(), k = M.a / C.Z, m = Math.max(0, Math.round(M.e / k - C.ox)), f0 = Math.floor(M.f), fy = M.f - f0, up = (y) => M.d * (1130 - y / mm);
      if (M.f + up(L.h + L.top + 1500) > g.canvas.height || M.f + up(-500) < 0) return;
      // the part of it that is on the screen (or in the plane, m wider all round), in pixels from the ground line's zero
      const base = C.oy * k, top = Math.floor(Math.max(up(L.h + L.top + 1500), -m * k - base - 2)), bot = Math.ceil(Math.min(up(-500), (H + m) * k - base + 2)), W0 = g.canvas.width; if (bot - top < 2) return;
      const id = [layKey, M.a.toFixed(5), M.e.toFixed(2), fy.toFixed(2), top, bot, W0, weather && weather.kind, weather && weather.wet > 0.5 ? 1 : 0, Look.tag, layerGen, stone(sim).map(v => v | 0)].join('|');
      let E = kept.find(q => q.id === id);
      if (!E) { const h = bot - top, n = Math.max(1, Math.ceil(W0 * h / STRIP)); E = { id, a: M.a, e: M.e, fy, top, h, n, w: Math.ceil(W0 / n), X: 0, T: [], m, gen: null }; const old = kept.findIndex(q => !q.m === !m); if (old >= 0) free(kept.splice(old, 1)[0]); kept.push(E); }
      while (E.T.length < E.n) { if (!E.gen) E.gen = paint(E, sim, L, weather); const r = E.gen.next(); if (r.done) break; yield; if (!kept.includes(E)) return; }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = al; for (let i = 0; i < E.n; i++) g.drawImage(E.T[i], EDGE, EDGE, E.w, E.h, i * E.w, f0 + E.top, E.w, E.h); g.restore();
    }
    function free(E) { if (E.gen) E.gen.return(); for (const c of E.T) drop(c); }
    function sweep(sim) { for (let i = kept.length - 1; i >= 0; i--) if (!on(sim) || alpha(sim, view.camZ) < 0.01 && !planeJob) free(kept.splice(i, 1)[0]); }

    // ============================================================ each picture: copies from one small sheet
    let sheet = null, shK = '', cell = {}, last = null; const LEN = 27000, STEP = 3000;
    function build(s) {
      const R = 800, w = Math.ceil((LEN + STEP) * s) + 4, rot = Math.ceil(R * 2 * s) + 2, hB = Math.ceil(420 * s) + 2; if (sheet) drop(sheet); sheet = off(w, rot * 2 + hB + 6); const g = sheet.getContext('2d'), N = makeNoise(12); cell = {};
      // the stones on a belt: a pattern that comes again every 3 m
      cell.belt = { x: 0, y: 0, h: hB }; for (const [dx, dy, col] of [[20, 26, '#2c2a2c'], [0, 0, '#9d978b'], [-18, -22, '#cfc9bc']]) { const M = makeNoise(4); g.setTransform(s, 0, 0, s, 0, 0); g.fillStyle = col; g.beginPath(); for (let i = 0; i < 9; i++) { const x = 120 + i * 325 + M.r() * 120, z = (70 + M.r() * 95) * (col === '#cfc9bc' ? 0.6 : 1), y = 390 - z * 0.7; for (let X = x; X < LEN + STEP; X += STEP) { g.moveTo(X + dx - z, y + dy + z * 0.5); g.lineTo(X + dx - z * 0.7, y + dy - z * 0.5); g.lineTo(X + dx + z * 0.2, y + dy - z * 0.8); g.lineTo(X + dx + z, y + dy); g.lineTo(X + dx + z * 0.6, y + dy + z * 0.6); g.closePath(); } } g.fill(); }
      const LP = rot / 2; let ln = 0; const lamp = (id, draw) => { const x = ln++ * rot, y = hB + 2 + rot; cell[id] = { x, y, n: rot }; g.setTransform(LP, 0, 0, LP, x + LP, y + LP); draw(); };
      let n = 0; const put = (id, draw) => { const x = (n % 8) * rot, y = hB + 2 + Math.floor(n / 8) * rot; n++; cell[id] = { x, y, n: rot }; g.setTransform(s, 0, 0, s, x + rot / 2, y + rot / 2); draw(); };
      const steel = (r, a, b) => { const q = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
      const arms = (k, f) => { for (let i = 0; i < k; i++) { g.save(); g.rotate(i / k * TAU); f(); g.restore(); } }, bx = (x, y, w2, h2, c) => { g.fillStyle = c; g.fillRect(x, y, w2, h2); };
      put('hsi', () => { arms(4, () => { bx(420, -110, 240, 220, '#c9c6bf'); bx(420, 40, 240, 70, '#55585f'); }); steel(520, '#aab0ba', '#4a505b'); arms(4, () => { g.fillStyle = '#23262c'; g.beginPath(); g.arc(280, 200, 70, 0, TAU); g.fill(); bx(330, -50, 140, 100, '#e0a21d'); }); steel(170, '#f2f2ee', '#6b727d'); });
      put('mill', () => { arms(6, () => { bx(330, -90, 430, 180, '#b9bdc2'); bx(620, -120, 150, 240, '#dcdad2'); }); steel(430, '#99a0aa', '#434852'); arms(6, () => { g.fillStyle = '#1f2227'; g.beginPath(); g.arc(240, 130, 55, 0, TAU); g.fill(); }); steel(130, '#f2f2ee', '#6b727d'); });
      put('sizer', () => { arms(7, () => { g.fillStyle = '#c4c3bd'; g.beginPath(); g.moveTo(230, -130); g.lineTo(560, -30); g.lineTo(540, 60); g.lineTo(230, 140); g.fill(); }); steel(330, '#b0b5bd', '#565c67'); steel(220, Look.on ? '#ffa93a' : '#d98a26', '#a85a08'); arms(3, () => bx(60, -30, 110, 60, '#3a2408')); });
      put('rolls', () => { arms(16, () => bx(380, -45, 100, 90, '#dcdad2')); steel(410, '#aab0ba', '#565c67'); steel(300, Look.on ? '#35a9b2' : '#2d8088', '#114b52'); arms(5, () => { g.fillStyle = '#0c1c20'; g.beginPath(); g.arc(180, 0, 52, 0, TAU); g.fill(); }); });
      // the lamps: 1 = as far as the glow reaches
      const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
      for (const [id, c] of [['run', [70, 235, 90]], ['warn', [255, 182, 28]], ['stop', [255, 54, 36]]]) lamp('l' + id, () => { const q = g.createRadialGradient(0, 0, 0.5, 0, 0, 1); q.addColorStop(0, rgb(c, 0.55)); q.addColorStop(1, rgb(c, 0)); disc(1, q); const v = g.createRadialGradient(-0.2, -0.24, 0.03, 0, 0, 0.64); v.addColorStop(0, '#ffffff'); v.addColorStop(0.35, rgb(mixc(c, [255, 255, 255], 0.35))); v.addColorStop(1, rgb(c)); disc(0.64, v); });
      lamp('off', () => disc(0.64, '#2a2320'));
      put('puff', () => { for (let i = 0; i < 9; i++) { const x = (N.r() - 0.5) * 640, y = (N.r() - 0.5) * 460, r = 240 + N.r() * 200, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(226,214,192,.3)'); q.addColorStop(1, 'rgba(226,214,192,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
    }
    const state = (opt, id) => { const p = opt.plant && opt.plant[id], s = p && p.state; return s === 'stop' || s === 'warn' ? s : 'run'; };
    const T0 = 1e5; let clock = 0;
    // al: how clear the bench is from here. Returns the layout, with the context in the yard's own units
    function enter(sim, opt) {
      last = null; const L = sim.isPlant ? null : layout(sim); if (!L) return null; last = sim; const al = alpha(sim, view.camZ); if (al < 0.02) return null; const mm = sim.mmpx;
      const want = view.camZ * RS / mm, s = Math.min(0.085, Math.pow(2, Math.ceil(Math.log2(want) * 2) / 2)), k = [s, Look.tag].join('|'); if (k !== shK || !sheet) { shK = k; build(s); } cell.s = s;
      ctx.save(); ctx.globalAlpha = al; ctx.translate(0, 1130 - L.h / mm); ctx.scale(1 / mm, 1 / mm); L.al = al; return L;
    }
    const copy = (id, x, y, r) => { const c = cell[id]; ctx.drawImage(sheet, c.x, c.y, c.n, c.n, x - r, y - r, r * 2, r * 2); };
    function live(sim, C, light, time, opt) {
      if (frameNo % 60 === 0) sweep(sim);
      clock = (clock + (opt.dt || 0.016)) % T0; const L = enter(sim, opt); if (!L) return; const s = cell.s, t = clock, X0 = seen.x0 * sim.mmpx, X1 = seen.x1 * sim.mmpx;
      for (const b of L.belts) { const st = state(opt, b.id), dx = b.x1 - b.x0, dy = -(b.y1 - b.y0), l = Math.min(LEN, Math.hypot(dx, dy)), o = st === 'stop' ? 700 : STEP - (t * (b.gallery ? 1900 : 1600)) % STEP; if (Math.max(b.x0, b.x1) < X0 || Math.min(b.x0, b.x1) > X1) continue;
        ctx.save(); ctx.translate(b.x0, -b.y0 - 110); if (dx < 0) { ctx.scale(-1, 1); ctx.rotate(Math.atan2(dy, -dx)); } else ctx.rotate(Math.atan2(dy, dx)); ctx.drawImage(sheet, o * s, cell.belt.y, l * s, cell.belt.h, 0, -400, l, cell.belt.h / s); ctx.restore(); }
      const wr = cell.hsi.n / s / 2; for (const r of L.rot) { const st = state(opt, r.id); ctx.save(); ctx.translate(r.x, -r.y); ctx.rotate(st === 'stop' ? 0.4 : r.dir * t * (r.kind === 'sizer' ? 1.3 : r.kind === 'rolls' ? 1.6 : 7)); copy(r.kind, 0, 0, wr * r.k); ctx.restore(); }
      L.dust.forEach((d, i) => { if (state(opt, d.id) === 'stop') return; for (let j = 0; j < 2; j++) { const u = (t * 0.22 + i * 0.37 + j * 0.5) % 1; ctx.globalAlpha = L.al * 0.85 * Math.sin(u * Math.PI); copy('puff', d.x + u * 1500, -d.y - u * 900, 750 + u * 1100); } });
      lights(L, sim, opt); ctx.restore();
    }
    // at night the lamps shine through the veil that lies over everything
    function lamps(sim, opt) { const L = enter(sim, opt); if (L) { lights(L, sim, opt); ctx.restore(); } }
    function lights(L, sim, opt) {
      ctx.globalAlpha = L.al; const blink = (st) => st === 'run' || clock % (st === 'stop' ? 0.9 : 1.5) < (st === 'stop' ? 0.55 : 1.05);
      for (const id of L.ids) { const m = L.m[id], st = state(opt, id), k = st === 'stop' ? 1.06 : 1; copy(blink(st) ? 'l' + st : 'off', m.x - m.w - BRD / 2 + 560, -(m.f + FAS * 0.47), FAS * 0.46 * k); }
      { const { x, y, r } = L.lamp, st = state(opt, 'jaw'); copy(blink(st) ? 'l' + st : 'off', x, -y, r * 1.5); }
    }
    // x, y: on the screen in the same units as zoomAt (720 wide). The machine under the finger, 'jaw', or null
    function hit(x, y) {
      const sim = last; if (!sim || sim.isPlant || !isFar(sim)) return null; const C = camFor(sim), mm = sim.mmpx, L = layout(sim); if (!L || alpha(sim, C.Z) < 0.3) return null;
      const min = 44 * dpr / RS, X = (v) => C.ox + v / mm * C.Z, Y = (v) => C.oy + (1130 - v / mm) * C.Z, F = Machine.G.FEED; let best = null, bd = 1e9;
      const box = (id, x0, y0, x1, y1) => { const a = X(x0), b = X(x1), t = Y(y1), u = Y(y0), px = Math.max(6, (min - (b - a)) / 2), py = Math.max(6, (min - (u - t)) / 2); if (x < a - px || x > b + px || y < t - py || y > u + py) return; const d = Math.hypot(Math.max(0, a - x, x - b), Math.max(0, t - y, y - u)) + Math.hypot(x - (a + b) / 2, y - (t + u) / 2) * 0.01; if (d < bd) { bd = d; best = id; } };
      for (const id of L.ids) { const m = L.m[id]; box(id, m.x - m.w, L.h + m.f, m.x + m.w, L.h + m.y + m.H); } box('jaw', -900, 0, F.x1 * mm, (1130 - Math.min(F.y1, 150)) * mm); return best;
    }
    // the machine whose own box is at x, y, and how much of the screen's width it fills: game.js goes to it when it is big enough
    function near(x, y) {
      const sim = last; if (!sim || sim.isPlant) return null; const L = layout(sim); if (!L) return null; const C = camFor(sim), mm = sim.mmpx, X = (x - C.ox) / C.Z * mm, Y = (1130 - (y - C.oy) / C.Z) * mm - L.h;
      for (const id of L.ids) { const m = L.m[id], p = 500; if (Math.abs(X - m.x) < Math.max(m.w, m.wide / 2) + p && Y > m.f - 100 && Y < m.y + m.H + (m === L.cols.find(c => c.x === m.x).items.slice(-1)[0] ? 700 : 0)) return { id, part: m.wide / mm * C.Z / 720 }; } return null;
    }
    // "Show all" with one machine in the middle, a little closer than the whole plant
    function around(sim, id) {
      const L = layout(sim), m = L && L.m[id]; showAll(sim); if (!m) return; const mm = sim.mmpx, Z = Math.min(camBase(sim).Z * 1.5, 0.2 * 720 * mm / m.wide); lookAt(sim, m.x / mm, 1130 - (L.h * 0.75 + (m.f + m.y + m.H) / 2 * 0.6) / mm, Z);
    }
    YARD.key = key; YARD.still = still; YARD.live = live; YARD.lamps = lamps; return { on, box, hit, near, around, layout };
  })();
