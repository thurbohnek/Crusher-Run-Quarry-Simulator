'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* yard_draw.js — the whole plant on one line (docs/PLANT.md, A). A piece of render.js.
   Everything stands on the ground line of the jaw, and the stone goes from right to left: coarse (jaw, gyratory) → medium (cone or
   impact crusher, sizer) → fine (hammer mill, four-roll, VSI) → the finished piles. Beyond the piles, and to the right of the ramp, stands
   the rest he has bought. Yard.layout says where, and is the only place that does.
   Units here: mm, x as in the world (0 = the jaw's mouth), y up from the ground line.
   The still part is copied into the finished pictures of the surroundings (YARD.still); each picture only takes a few copies from one
   small sheet (YARD.live, YARD.lamps). The state of a machine (opt.plant) is only in its lamp, belts, wheels and dust. */
  const Yard = (() => {
    const STAGE = { gyr: 1, cone: 2, hsi: 2, sizer: 2, mill: 3, rolls: 3, vsi: 3 };                                     // where Stations.STAGE says nothing
    // DES: how high each is drawn below, REAL: how high it is (mm; OTHERS in game.js), WID: how wide it is drawn, TOP: where the stone goes in
    const DES = { gyr: 5900, sizer: 2700, hsi: 2950, vsi: 3000, mill: 3500, rolls: 3100, cone: 2750 }, REAL = { gyr: 6200, sizer: 2100, hsi: 2900, vsi: 2500, mill: 2900, rolls: 3000, cone: [1900, 2500, 4000] }, WID = { gyr: 5600, sizer: 3600, hsi: 3900, vsi: 4000, mill: 3300, rolls: 3340, cone: 3300 };
    const PLINTH = 120, FLOOR = 1950, BIN = 620, BELT = 900;                                                                 // BELT: how high the belt under the machines runs
    // ---------- what stands where ----------
    let lay = null, layKey = '';
    const stageOf = (id) => typeof Stations !== 'undefined' && Stations.STAGE && Stations.STAGE[id] || STAGE[id];
    function owned(up) { return typeof Stations === 'undefined' || !Stations.YARD ? [] : Stations.owned({ up }).map(d => d.id).filter(id => DES[id]); }
    function layout(sim) {
      const up = sim.up, mm = sim.mmpx, st = sim.stacker(), F = Machine.G.FEED, tr = sim.trGeom(), ids = owned(up);
      const key = [ids.join(), ['cone', 'sikt', 'screen2', 'power', 'sales', 'early', 'stockloader', 'grapple', 'truck2', 'wash', 'rail', 'blast', 'lines', 'loader'].map(k => +(up[k] || 0)).join(), sim.tier.id, mm, Look.tag].join('|'); if (key === layKey) return lay;
      const order = ['cone', 'hsi', 'sizer', 'mill', 'rolls', 'vsi'], stage = (n) => order.filter(id => ids.includes(id) && stageOf(id) === n), G = ids.includes('gyr'), groups = [stage(2), stage(3)].filter(g => g.length), head = st.head.x * mm, hH = (1130 - st.head.y) * mm;
      const L = { ids, n: ids.length, groups, m: {}, G: [], belts: [], flows: [], parts: [], lifts: [], rot: [], dust: [], screens: [], at: {}, top: 4000, binY: 0, shift: 0, piles: null }, size = (id) => { const c = clamp(up.cone || 0, 0, 2), H = id === 'cone' ? REAL.cone[c] : REAL[id], k = H / DES[id]; return { id, H, k, wide: WID[id] * k }; };
      const belt = (id, x0, y0, xb, yb, o = {}) => { const b = Object.assign({ id, x0, y0, x1: xb, y1: yb }, o); L.belts.push(b); return b; };
      // Every belt starts under a part that gives it stone and ends in one that takes it. out / in: [x0, x1, y] of the opening (test/yard_test.js)
      const part = (k, o) => { L.parts.push(Object.assign({ k }, o)); };
      // the stone on it: from x to x on a belt; ids: the machines that add theirs where it starts, prev: the stretch it comes from, k: the share that is left
      const flow = (b, xa, xe, ids, prev, o = {}) => { const at = (x) => b.y0 + (b.y1 - b.y0) * (x - b.x0) / (b.x1 - b.x0 || 1), f = Object.assign({ x0: xa, y0: at(xa), x1: xe, y1: at(xe), ids, prev, k: 1, all: ids.concat(prev ? prev.all : []) }, o); L.flows.push(f); return f; };
      // from the end of a level belt down on to one that climbs: a closed chute. Gives the climbing belt's start
      const turn = (x) => { part('drop', { x, y: BELT, in: [x - 420, x + 180, 760], out: [x - 380, x - 20, 600] }); return [x + 220, 250]; };
      // the picture's right side: the truck on the ramp; with many machines only as far as the feeder
      const xTruck = Math.max(F.x1, tr.hinge.x + tr.Lb) * mm + 600; L.B = xTruck; const RISE = 0.98;   // how steep the belts go up
      let start = null, F0 = null, edge = 0;                            // start: where the first climbing belt begins, F0: the stone it gets
      if (L.n) {   // the jaw's belt delivers into a hopper; a feeder under it lays the stone on the next belt
        const x = head - 650, tip = x - 900; L.hop = { x, tip, y: 2650 }; L.binY = 2650 + 40; part('hopper', { x, tip, in: [x - 1150, x + 1150, 2650], out: [tip - 100, tip + 350, 1230] }); start = [tip + 500, 560];
        if (G) {   // the gyratory: a house with the trucks' road up behind the jaw. Its outlet stands over the belt that comes from the jaw's hopper
          const m = L.m.gyr = Object.assign(size('gyr'), { x: head - 7800, y: 1500, w: 2800, bin: 7600 }); L.gyr = { x: m.x, w: 2800, top: 7600, deck: 6200, foot: 22500 }; edge = m.x - 3300; const b = belt('gyr', tip + 500, BELT, edge, BELT, { flat: 1, skirt: 1 }); part('outlet', { x: m.x, y: 1700, out: [m.x - 300, m.x + 300, 1150] });
          F0 = flow(b, tip - 450, m.x, ['jaw']); F0 = flow(b, m.x, edge + 260, ['gyr'], F0); start = turn(edge); L.top = 11800; L.dust.push({ id: 'gyr', x: m.x, y: 7900 });
        }
      }
      groups.forEach((g, gi) => {
        const M = g.map(size), maxH = Math.max(...M.map(m => m.H)), grp = { ids: g, screen: !!up.sikt }, SW = (M[0].wide < 2300 ? 2500 : 3000);
        // the bins stand level with each other; over them the belt that shares the stone out, over the first one the screen. feedY: where the stone is let in
        const floor = FLOOR, binTop = maxH + floor + BIN, share = g.length > 1, beltY = binTop + (share ? 450 : 0), feedY = up.sikt ? beltY + 380 + 780 + SW * 0.17 : beltY + 120, topY = feedY + (up.sikt ? 420 : 560), into = up.sikt ? SW / 2 - 380 : share ? 350 : 150; let c = 0, fin = F0;
        if (gi) {   // little room between two stages: a bucket elevator
          const x = edge - 850; c = x - 1000 - (M[0].wide / 2 + 260); L.lifts.push({ x, top: topY + 900, id: groups[0][0], to: [c + into, feedY] }); part('boot', { x, in: [x + 480, x + 1230, 780], out: [c + into - 300, c + into + 300, feedY] });
        } else { const b = belt(G ? 'gyr' : 'jaw', start[0], start[1], start[0] - (topY - start[1]) / RISE, topY, { legs: 3, skirt: 1, hood: 1 }); c = b.x1 - into; fin = flow(b, b.x0 - 950, b.x1 + 420, G ? [] : ['jaw'], F0); part('hood', { x: b.x1, y: topY, to: feedY, in: [b.x1 - 420, b.x1 + 420, feedY + 60], out: [b.x1 - 260, b.x1 + 260, feedY] }); }
        M.forEach((m, i) => { if (i) c -= (M[i - 1].wide + m.wide) / 2 + 700; Object.assign(m, { x: c, y: floor, w: m.wide / 2 + 260, bin: binTop, over: topY, alone: !share, first: !i }); L.m[m.id] = m; for (const [x, y, r2, dir, kind] of ROT[m.id] || []) L.rot.push({ id: m.id, x: m.x + x * m.k, y: m.y + y * m.k, k: m.k, dir, kind }); L.dust.push({ id: m.id, x: m.x, y: binTop + 150 }); part('bin', { x: m.x, in: [m.x - m.w * 0.62, m.x + m.w * 0.62, binTop] }); part('outlet', { x: m.x, y: floor - 230, out: [m.x - 300, m.x + 300, 1150] }); });
      const a = M[0], z = M[M.length - 1]; if (up.sikt) { L.screens.push({ x: a.x, y: beltY + 380, id: g[0], w: SW }); part('screen', { x: a.x, in: [a.x + SW / 2 - 900, a.x + SW / 2 + 60, feedY], out: [a.x - 260, a.x + 260, beltY + (share ? 200 : 60)] }); }
        if (share) {   // a spout under the belt over each bin; the last one gets what is left
          const b = belt(g[0], a.x + (up.sikt ? 700 : 1150), beltY, z.x, beltY, { flat: 1, share: 1 }); if (gi) fin = null; const src = gi ? groups[0] : null; M.forEach((m, i) => { if (i < M.length - 1) part('spout', { x: m.x, y: beltY, to: binTop, out: [m.x - 200, m.x + 200, binTop + 40], in: [m.x - 300, m.x + 300, beltY] }); if (i) { fin = flow(b, i === 1 ? a.x - 200 : M[i - 1].x, m.x, src && i === 1 ? src : [], fin, { k: (M.length - i) / (M.length - i + 1) }); } });
        }
        // under the machines runs the belt that takes the crushed stone on
        edge = z.x - z.w - 250; { const b = belt(g[0], a.x + 700, BELT, edge, BELT, { flat: 1 }); let q = null; M.forEach((m, i) => { q = flow(b, m.x, i < M.length - 1 ? M[i + 1].x : edge + (gi || !groups[1] ? 260 : 0), [m.id], q); }); F0 = q; } grp.x0 = z.x - z.w; grp.x1 = a.x + a.w; grp.top = topY; L.top = Math.max(L.top, topY + 2900); L.G.push(grp);
      });
      // the finished stone: heaps to the left. One belt climbs to them, and with a screening plant a level one shares the stone out between three
      const pileCx = head - 1300; let left = head - 13300; L.A = head - (up.sikt ? 12600 : 8600);
      if (ids.length) {
        const s0 = groups.length ? turn(edge) : start, H1 = up.sikt ? 5100 : 4600, x = s0[0] - (H1 - s0[1]) / 0.76, P = up.sikt ? [x - 1700, x - 9000, x - 15800] : [x - 250], b = belt(ids[0], s0[0], s0[1], x, H1, { legs: 2, skirt: 1, hood: 1 }), q = flow(b, b.x0 - 950, x + 420, [], F0);
        const fall = (px, y, prev, k) => L.flows.push({ x0: px, y0: y, x1: px, y1: 300, ids: [], prev, k, all: prev.all, fall: 1 });
        if (up.sikt) {
          part('hood', { x, y: H1, to: 4650, in: [x - 420, x + 420, 4900], out: [x - 260, x + 260, 4650] }); const h = belt(ids[0], x + 700, 4400, P[2], 4400, { flat: 1, high: 1 }); let e = q; for (let i = 0; i < 3; i++) { const f = flow(h, i ? P[i - 1] : x - 280, P[i], [], e, { k: i ? (3 - i) / (4 - i) : 1 }); part(i < 2 ? 'trip' : 'nose', { x: P[i], y: 4400, in: [P[i] - 300, P[i] + 300, 4300], out: [P[i] - 250, P[i] + 250, 3950] }); fall(P[i], 3950, f, i < 2 ? 1 / (3 - i) : 1); e = f; }
        } else { part('nose', { x, y: H1, in: [x - 420, x + 420, 4500], out: [x - 300, x + 200, 4100] }); fall(x - 60, 4100, q, 1); }
        P.forEach((px) => part('heap', { x: px, in: [px - 900, px + 900, 500] })); L.piles = P; L.shift = P[0] - pileCx; left = up.sikt ? P[2] - 5200 : P[0] - 12300; L.A = ids.length > 3 ? edge - 1300 : P[0] - 4600;
      } else if (up.sikt) left = head - 13500;
      // the rest of what he has bought: to the left of the piles, and to the right of the ramp
      const put = (id, w, gap = 900) => { left -= w + gap; L.at[id] = { x: left, w }; }; L.xr = F.x1 * mm + 21600; const putR = (id, w, gap = 1200) => { L.at[id] = { x: L.xr, w }; L.xr += w + gap; };
      if (up.sales) put('sales', 5700); else if (Look.on) put('container', 6100); if (up.early) put('early', 3100); else if (Look.on) put('pallets', 3400); if (up.stockloader) put('stockloader', 7500); put('pickup', 5300); if (up.wash) put('wash', 15700, 1500); else if (!up.stockloader && Look.on) put('bays', 8900);
      if (!L.n) { const o = L.at; for (const id of ['sales', 'early', 'stockloader']) if (o[id] && L.B - o[id].x < 44500) L.A = Math.min(L.A, o[id].x - 500); }   // (what is his and near enough comes into the picture)
      if (up.power) put('power', 10400, 1500); if (up.rail) put('rail', 46000, 2500);
      if (up.grapple) putR('grapple', 17500); if (up.truck2) putR('truck2', tr.spec.L + 3600); if (up.blast) putR('blast', 9500); for (let i = 0; i < Math.min(2, up.lines || 0); i++) putR('line' + i, 16800);
      L.xl = left - 1500; if (L.xr === F.x1 * mm + 21600) L.xr -= 6000;
      { const H = 1130 * mm; L.lamp = { x: 1165 * mm, y: H + 330 + H * 0.12, r: 95 + H * 0.045 }; }
      layKey = key; return lay = L;
    }
    const yardAt = (sim, id) => { const L = sim.isPlant ? null : layout(sim), a = L && L.at[id]; return a ? a.x : null; };
    // ---------- what render.js asks ----------
    const on = (sim) => !sim.isPlant && layout(sim).n > 0;
    // the picture has to reach round the machines. b: { x0, x1, y0 } in world units
    function box(sim, b) { if (sim.isPlant) return b; const L = layout(sim), mm = sim.mmpx; b.x0 = L.A / mm; b.x1 = L.B / mm; b.y0 = Math.min(b.y0, 1130 - (L.top + 600) / mm); return b; }
    // how far the view can be moved: to the last thing at either end
    const reach = (sim) => { if (sim.isPlant) return null; const L = layout(sim), mm = sim.mmpx; return [(L.xl + 9000) / mm, (L.xr - 9000) / mm]; };
    const key = (sim) => { layout(sim); return layKey; };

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
      const { x0, y0, x1, y1 } = b, dx = x1 - x0, dy = y1 - y0, n = Math.max(3, Math.round(Math.hypot(dx, dy) / 1500)), at = (k, o) => [x0 + dx * k, y0 + dy * k + o], w = 1;
      if (b.flat && !b.high) { K.line('#3b3f46', 150, at(0, -70), at(1, -70)); K.line('#121316', 110, at(0, 40), at(1, 40)); if (!b.share) for (let i = 0; i <= n; i++) { const [x, y] = at(i / n, 0); K.rect(x - 45, ground(x, y), 90, y - 60, '#4b5058'); } for (const k of [0, 1]) { const [x, y] = at(k, 0); K.disc(x, y, 150, '#2a2d33'); K.disc(x, y, 105, '#8a9099'); } return; }
      const legs = b.legs || Math.max(2, Math.round(Math.abs(dx) / 7000)); for (let i = b.high ? 0 : 1; i <= legs; i++) { const [x, y] = at(b.high ? i / legs : i / (legs + 0.4), -330 * w), g = ground(x, y); if (y - g < 500) continue; const s = Math.min(420, 110 + (y - g) * 0.05); K.line('#2b2e34', 130, [x + 60, y], [x + s, g]); K.line('#6b727d', 130, [x - 60, y], [x - s, g]); if (y - g > 2200) { K.line('#454a53', 70, [x - s * 0.7, g + (y - g) * 0.35], [x + s * 0.45, g + (y - g) * 0.65]); K.line('#454a53', 70, [x + s * 0.7, g + (y - g) * 0.35], [x - s * 0.45, g + (y - g) * 0.65]); } K.rect(x - s - 160, g - 60, s * 2 + 320, 130, '#99917f'); }
      K.line('#23262c', 120, at(0, -430 * w), at(1, -430 * w)); if (Look.on) K.line('#858d99', 55, at(0, -400 * w), at(1, -400 * w)); for (let i = 0; i < n; i++) { K.line('#4a505a', 60, at(i / n, -420 * w), at((i + 0.5) / n, -90)); K.line('#30343c', 60, at((i + 0.5) / n, -90), at((i + 1) / n, -420 * w)); }
      K.line('#2b2e34', 170, at(0, -60), at(1, -60)); K.line(Look.on ? '#d9a21c' : '#c9a227', 70, at(0, -100), at(1, -100)); K.line('#121316', 130, at(0, 60), at(1, 60)); for (const k of [0, 1]) { const [x, y] = at(k, 20); K.disc(x, y, 230, '#2a2d33'); K.disc(x, y, 170, '#8a9099'); }
    }
    // ---------- where the stone changes hands: closed chutes, hoppers, spouts ----------
    const CH = '#6a727c', CD = '#464c55', RIBS = (K, x0, x1, y0, y1, n) => { for (let i = 0; i <= n; i++) K.rect(x0 + (x1 - x0) * i / n - 24, y0, 48, y1 - y0, '#565d67'); };
    const bolts = (K, x0, x1, y, n) => { for (let i = 0; i <= n; i++) K.disc(x0 + (x1 - x0) * i / n, y, 20, '#c3c8ce'); };
    // stones lying in the mouth of a hopper or a bin
    function lying(K, x0, x1, y, col, z, sd) { const N = makeNoise(sd), n = Math.round((x1 - x0) / z * 2.6); for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n, u = 1 - Math.abs(2 * (i + 0.5) / n - 1), h = y + u * z * 1.5 - N.r() * z, q = z * (0.6 + N.r() * 0.6), c = rgb(mixc(mixc(col, [70, 62, 56], 0.3), N.r() < 0.5 ? [255, 246, 226] : [34, 32, 40], 0.08 + N.r() * 0.3)); K.poly(c, [x - q, h], [x - q * 0.5, h + q * 0.75], [x + q * 0.4, h + q * 0.65], [x + q, h + q * 0.05], [x + q * 0.3, h - q * 0.6], [x - q * 0.6, h - q * 0.5]); } }
    const PART = {
      hopper(K, p, col) {   // under the head of the jaw's belt: a wide rim, a steep body, and a feeder pan that shakes the stone out on the next belt
        const { x, tip } = p, Y = p.in[2]; for (const u of [-980, 900]) { K.rect(x + u, 0, 130, Y - 300, '#5b626c'); K.rect(x + u - 120, 0, 370, 110, '#8f887b'); } K.line('#4b525c', 70, [x - 900, 200], [x + 950, 1100]); K.line('#4b525c', 70, [x + 950, 200], [x - 900, 1100]);
        lying(K, x - 1050, x + 1050, Y - 10, col, 120, 3); K.poly(CH, [x - 1150, Y], [x + 1150, Y], [x + 1150, Y - 330], [x + 330, 1500], [x - 330, 1500], [x - 1150, Y - 330]); K.poly('rgba(8,10,20,.22)', [x + 300, Y - 40], [x + 1150, Y - 40], [x + 1150, Y - 330], [x + 330, 1500], [x + 60, 1500]); K.rect(x - 1210, Y - 70, 2420, 110, '#f0b01e'); K.rect(x - 1180, Y - 370, 2360, 70, CD); bolts(K, x - 1080, x + 1080, Y - 180, 9);
        for (const u of [-620, -210, 210, 620]) K.line('#555c66', 46, [x + u * 1.25, Y - 370], [x + u * 0.42, 1540]); K.rect(x - 400, 1440, 800, 90, CD);
        K.poly('#d9a21c', [x + 460, 1500], [tip - 60, 1380], [tip - 60, 1210], [x + 460, 1300]); K.line('#5c4208', 40, [x + 420, 1400], [tip, 1290]); for (const u of [300, -520]) { K.rect(x + u - 45, 1100, 90, 190, '#d9dcd8'); K.rect(x + u - 110, 1030, 220, 80, '#5b626c'); } K.rect(x - 1000, 960, 1500, 80, '#5b626c'); K.disc(x - 80, 1230, 120, '#3b5f86'); K.disc(x - 80, 1230, 45, '#c3c8ce');
      },
      drop(K, p) { const { x, y } = p; K.poly(CH, [x - 460, y + 430], [x + 260, y + 430], [x + 260, y + 110], [x + 90, 600], [x - 420, 600], [x - 460, y - 60]); K.rect(x - 500, y + 400, 800, 70, '#f0b01e'); K.poly(CD, [x - 420, 660], [x + 100, 660], [x + 90, 590], [x - 420, 590]); bolts(K, x - 400, x + 190, y + 320, 4); K.poly('rgba(255,250,236,.14)', [x - 430, y + 380], [x - 250, y + 380], [x - 250, 680], [x - 390, 680]); },
      outlet(K, p) { const { x, y } = p; K.poly('#59616b', [x - 700, y], [x + 700, y], [x + 330, 1330], [x - 330, 1330]); K.poly('rgba(255,250,236,.12)', [x - 640, y - 30], [x - 300, y - 30], [x - 160, 1340], [x - 300, 1340]); K.rect(x - 330, 1140, 660, 210, CH); bolts(K, x - 260, x + 260, 1290, 3); K.rect(x - 360, 1120, 720, 50, '#23262c'); },
      spout(K, p) { const { x, y, to } = p; K.poly(CH, [x - 320, y + 150], [x + 320, y + 150], [x + 320, y - 60], [x + 210, to + 30], [x - 210, to + 30], [x - 320, y - 60]); K.rect(x - 350, y + 120, 700, 60, '#f0b01e'); },
      hood(K, p) { const { x, y, to } = p; K.poly(CH, [x - 440, y + 330], [x + 330, y + 420], [x + 420, y + 240], [x + 420, y - 40], [x + 270, to], [x - 270, to], [x - 440, y - 60]); K.poly('rgba(255,250,236,.14)', [x - 400, y + 290], [x - 200, y + 310], [x - 130, to + 40], [x - 250, to + 40]); K.disc(x, y + 20, 95, '#23262c'); K.disc(x, y + 20, 50, '#c3c8ce'); bolts(K, x - 350, x + 300, y + 250, 3); },
      nose(K, p) { const { x, y } = p, e = p.out; K.poly(CH, [x - 420, y + 260], [x + 160, y + 330], [x + 160, y + 170], [x - 250, y + 120], [e[0], e[2] + 60], [e[0] - 60, e[2] + 60]); K.poly(CH, [x + 20, y - 230], [x + 160, y - 200], [e[1] + 40, e[2]], [e[1] - 60, e[2]]); K.line('#1b1d21', 60, [x + 150, y - 190], [x + 330, y - 130]); },   // open under: the stone is seen falling
      trip(K, p) { const { x, y } = p; K.poly(CH, [x - 330, y + 60], [x + 330, y + 60], [x + 240, p.out[2]], [x - 240, p.out[2]]); K.rect(x - 360, y + 40, 720, 60, '#f0b01e'); for (const u of [-300, 230]) K.disc(x + u, y + 130, 70, '#3a3e45'); },
      heap() {}, bin() {}, boot() {}, screen() {}
    };
    // the box over the start of a belt, open towards the way it runs
    function skirt(K, b) { const l = Math.hypot(b.x1 - b.x0, b.y1 - b.y0), ux = (b.x1 - b.x0) / l, uy = (b.y1 - b.y0) / l, at = (d, o) => [b.x0 + ux * d, b.y0 + uy * d + o], e = b.flat ? 950 : 960 / Math.abs(ux); K.poly(CD, at(-60, 60), at(e, 60), at(e, 350), at(-60, 350)); K.line('#1b1d21', 60, at(-60, 70), at(e, 70)); K.line('#f0b01e', 50, at(-60, 350), at(e, 350)); for (const d of [0.2, 0.55, 0.9]) K.line('#6b737d', 45, at(e * d, 90), at(e * d, 330)); }
    // the least there is of a finished heap, before the day's stone has come
    function foot(K, p, col) { const N = makeNoise(p.x | 0); K.poly(rgb(mixc(col, [30, 28, 34], 0.25)), [p.x - 1500, 0], [p.x - 900, 330], [p.x - 100, 520], [p.x + 700, 380], [p.x + 1500, 0]); lying(K, p.x - 1300, p.x + 1300, 170, col, 80, 5); void N; }
    const nameOf = (id) => { const d = typeof Stations !== 'undefined' && Stations.get(id); return I18N.t(d ? d.short : id).toUpperCase(); };
    // the board over a machine: its name and its lamp. It is as big on the screen at every distance (BW × BH at most, bW: as wide as its name), and never wider than
    // the machine. u: mm per screen unit
    const BW = 172, BH = 28, bW = {}, roofOf = (m) => m.id === 'gyr' ? 7600 + 1900 : m.over + (m.alone || m.first ? 1500 : 900);
    function boardAt(m, u) { const W0 = bW[m.id] || 100, w = Math.min(W0 * u, m.wide + 350), h = w * BH / W0; return { x: m.x - w / 2, y: roofOf(m), w, h }; }
    // a screen over a machine: the same yellow box as the jaw's, on springs, with its three decks
    function screen(K, s) {
      const w = s.w, a = 0.17, P = (u, v) => [s.x + w / 2 - u * w, s.y + v + (1 - u) * w * a]; for (const u of [0.06, 0.94]) K.rect(P(u, 0)[0] - 70, s.y - 260, 140, P(u, 0)[1] - s.y + 260, '#d9dcd8');
      K.poly(Look.on ? '#f0b01e' : '#c9a227', P(0, 0), P(1, 0), P(1, 780), P(0, 780)); for (const v of [200, 420, 630]) K.line('#2a2b2d', 55, P(0.01, v), P(0.99, v)); K.rect(s.x - 260, s.y + 780 + w * a * 0.5, 520, 260, '#3b4f63'); { const [ex, ey] = P(1, 380); K.poly('#6a727c', [ex + 30, ey + 330], [ex - 260, ey + 250], [ex - 260, s.y - 60], [s.x - 300, s.y - 340], [s.x - 120, s.y - 300], [ex + 60, s.y + 40]); } { const [fx, fy] = P(0, 780); K.rect(fx - 760, fy - 160, 800, 300, '#6a727c'); K.rect(fx - 790, fy + 110, 860, 50, '#f0b01e'); } K.poly('#55585c', [s.x - 420, s.y + 60], [s.x + 420, s.y + 60 + w * a * 0.5], [s.x + 260, s.y - 380], [s.x - 260, s.y - 380]);
    }
    function tower(K, m, L) {
      const g = K.g, x0 = m.x - m.w, x1 = m.x + m.w, T = m.over, R = roofOf(m), f = m.y;
      for (const x of [x0 - 60, x1 - 200]) K.rect(x, 0, 260, 260, '#8f887b'); for (const x of [x0, x1 - 170]) K.rect(x, 200, 170, T - 200, '#5b626c');
      if (f > 1000) {   // the steel floor it stands on, with the belt that takes the stone on underneath
        K.line('#474d56', 80, [x0 + 90, 300], [m.x - 500, f - 150]); K.line('#474d56', 80, [x1 - 90, 300], [m.x + 500, f - 150]); K.rect(x0 - 160, f - 230, m.w * 2 + 320, 230, '#5a616b'); K.rect(x0 - 160, f - 60, m.w * 2 + 320, 60, '#f0b01e');
      } else K.rect(x0 - 60, 0, m.w * 2 + 120, PLINTH, '#8f887b');
      K.line('#474d56', 90, [x0 + 90, f + m.H + 100], [x1 - 90, T - 60]); K.line('#474d56', 90, [x1 - 90, f + m.H + 100], [x0 + 90, T - 60]);
      g.save(); g.translate(m.x, -f); g.scale(m.k, m.k); ART[m.id](K, m, K.up); g.restore();
      // the bin over it, level with its neighbours', with a chute down into the machine
      const a = f + m.H * 0.97, b = m.bin, w = Math.min(1150, m.w * 0.62), t = Math.min(b - 200, Math.max(a + 160, b - 900)); K.poly('#4c5159', [m.x - w * 0.36, a], [m.x + w * 0.36, a], [m.x + w * 0.36, t], [m.x - w * 0.36, t]); K.poly('#6a717b', [m.x - w, b], [m.x + w, b], [m.x + w * 0.36, t], [m.x - w * 0.36, t]); K.poly('#a19b90', [m.x - w * 0.82, b - 60], [m.x - w * 0.2, b + 150], [m.x + w * 0.5, b + 90], [m.x + w * 0.82, b - 60]);
      for (const x of [x0 - 30, x1 - 110]) K.rect(x, f, 140, T - f, '#7b838f'); if (f > 1000) K.rail(x0 - 120, x1 + 120, f); K.rect(x0 - 80, T - 130, m.w * 2 + 160, 130, '#4a5059');
      // the roof over the top floor
      for (const x of [x0 + 40, x1 - 160]) K.rect(x, T, 120, R - T - 300, '#6b727d'); K.poly('#aeb6bd', [x0 - 320, R - 380], [x1 + 320, R - 380], [x1 + 320, R - 260], [m.x + 200, R], [m.x - 200, R], [x0 - 320, R - 260]); K.rect(x0 - 320, R - 400, m.w * 2 + 640, 60, '#6d757e');
    }
    // a bucket elevator: a tall steel casing with a head house, the way to the next stage where there is little room
    function lift(K, q) {
      const { x, top } = q, [tx, ty] = q.to, y = top - 420; K.rect(x - 700, 0, 1500, 130, '#8f887b');
      K.poly(CH, [x + 380, 1120], [x + 440, 1120], [x + 520, 780], [x + 1180, 780], [x + 1230, 1120], [x + 1290, 1120], [x + 1200, 640], [x + 480, 200], [x + 380, 200]); K.rect(x + 470, 700, 740, 60, '#f0b01e');
      K.rect(x - 480, 130, 960, top - 600, '#8d979f'); K.rect(x - 560, 130, 1120, 520, '#77818a'); K.disc(x, 380, 190, '#4a5059'); K.disc(x, 380, 70, '#c3c8ce'); for (let v = 1500; v < top - 900; v += 1500) K.rect(x - 520, v, 1040, 110, '#6b747c'); K.rect(x - 120, 900, 240, top - 1900, '#1b1e23');
      // the head, and its chute all the way to where the stone goes
      K.poly(CH, [x - 560, y + 60], [x - 560, y - 420], [tx + 300, ty + 330], [tx + 300, ty], [tx - 300, ty], [tx - 300, ty + 420]); K.poly('rgba(255,250,236,.16)', [x - 560, y + 40], [x - 560, y - 60], [tx - 200, ty + 330], [tx - 280, ty + 400]); K.poly('#7b868f', [x - 640, y - 520], [x + 600, y - 520], [x + 600, y], [x + 280, y + 380], [x - 400, y + 380], [x - 640, y]); K.disc(x, y - 60, 230, '#4a5059'); K.disc(x, y - 60, 80, '#c3c8ce');
      K.line('#c9a227', 70, [x + 620, 1200], [x + 620, y - 520]); for (let v = 1300; v < y - 600; v += 420) K.line('#a88618', 40, [x + 480, v], [x + 700, v]);
    }
    // the gyratory's house, and the trucks' road up to its hopper: a wall of concrete blocks, then a bank of earth down behind the jaw
    function house(K, L, weather) {
      const g = K.g, { x, w, top: T, deck, foot } = L.gyr, xw = x + w, xd = xw + deck, N = makeNoise(5), bw = 1500, h = T / 5, wet = weather && weather.wet > 0.5, winter = weather && weather.kind === 'snow', earth = winter ? [198, 204, 214] : wet ? [104, 90, 74] : [150, 130, 102];
      { const c = g.createLinearGradient(0, -T, 0, 0); c.addColorStop(0, rgb(mixc(earth, [255, 240, 210], 0.12))); c.addColorStop(1, rgb(mixc(earth, [60, 60, 84], 0.42))); g.fillStyle = c; g.beginPath(); g.moveTo(xd - 200, 0); g.lineTo(xd - 200, -T); g.lineTo(xd + 400, -T); g.lineTo(xd + foot, 0); g.closePath(); g.fill(); g.save(); g.clip(); Look.grain(g, xd - 200, -T, foot + 200, T, 1, K.q, 0.34); Look.stones(g, xd - 200, -T, foot + 200, T, K.q, 0.6); for (let i = 0; i < 26; i++) { const px = xd + N.r() * foot, w2 = 300 + N.r() * 900; g.fillStyle = i % 2 ? 'rgba(255,240,208,.07)' : 'rgba(30,26,40,.09)'; g.beginPath(); g.moveTo(px, -T); g.lineTo(px + w2, -T); g.lineTo(px + w2 * 1.5, 0); g.lineTo(px - w2 * 0.2, 0); g.fill(); } g.restore(); g.strokeStyle = rgb(mixc(earth, [255, 242, 214], 0.5)); g.lineWidth = 130; g.beginPath(); g.moveTo(xd - 200, -T); g.lineTo(xd + 400, -T); g.lineTo(xd + foot, -40); g.stroke(); }
      g.fillStyle = Look.on ? '#968f83' : '#8b867c'; g.fillRect(xw, -T, deck, T); for (let y = 0, r = 0; y < T - 10; y += h, r++) for (let bx = xw + (r % 2 ? -bw / 2 : 0); bx < xd; bx += bw) { const v = N.r(), a = Math.max(xw, bx), b = Math.min(xd, bx + bw); g.fillStyle = v < 0.5 ? `rgba(255,246,226,${v * 0.24})` : `rgba(26,24,38,${(v - 0.5) * 0.24})`; g.fillRect(a, -y - h, b - a, h); g.fillStyle = 'rgba(20,18,26,.4)'; g.fillRect(a, -y - 40, b - a, 40); g.fillRect(b - 40, -y - h, 40, h); }
      { const c = g.createLinearGradient(0, -T, 0, 0); c.addColorStop(0, 'rgba(255,240,208,.12)'); c.addColorStop(1, 'rgba(24,20,34,.34)'); g.fillStyle = c; g.fillRect(xw, -T, deck, T); g.save(); g.beginPath(); g.rect(xw, -T, deck, T); g.clip(); Look.grain(g, xw, -T, deck, T, 0.5, K.q, 0.16); g.restore(); } K.rect(xw, T - 30, deck, 150, '#a08f72'); K.rect(xw + 120, T + 120, 380, 300, '#f0b01e'); K.rect(x - w, 0, w * 2, T, '#a29a8d');
      // the base it stands on, with a portal the belt runs through
      K.rect(x - w, 1380, w * 2, 260, '#8d867a'); K.rect(x - w + 520, 0, w * 2 - 1040, 1380, '#1c1e23'); for (const u of [-w, w - 520]) { K.rect(x + u, 0, 520, 1380, '#a29a8d'); } K.rect(x - w + 520, 1300, w * 2 - 1040, 80, '#f0b01e'); g.save(); g.translate(x, -1600); g.scale(1.01, 1.01); ART.gyr(K, null, K.up); g.restore(); for (const u of [-1500, 1400]) K.rect(x + u, T, 110, 1900, '#565d67');
      // the truck, backed up to the edge, nose to the left
      g.save(); g.translate(xw + 7500, -T - 120); g.scale(-0.92, 0.92); const Y = Look.on ? '#efb01c' : '#dba41e', D = '#a87a10', wheel = (x) => { if (Look.on) LookM.wheelArt(g, x, -900, 900, '#e8b024'); else { K.disc(x, 900, 900, '#17181a'); K.disc(x, 900, 460, Y); } };
      K.rect(700, 950, 6300, 420, '#2a2d33'); K.poly('#a19b90', [2700, 3300], [3700, 4150], [5400, 4350], [6900, 3500]); K.poly('#c4beb2', [3700, 4150], [5400, 4350], [4700, 3700], [3300, 3500]); K.poly(Y, [2000, 3750], [2500, 3380], [7500, 3380], [6900, 1700], [3300, 1500], [2500, 2300]); for (let i = 0; i < 5; i++) K.rect(3200 + i * 800, 1750, 150, 1450, 'rgba(60,36,0,.4)'); K.poly(Y, [500, 3950], [2700, 3780], [2700, 3560], [500, 3740]);
      K.poly(Y, [250, 1000], [2050, 1000], [2050, 3350], [700, 3350], [350, 2300]); K.poly('#a9c3cf', [620, 2150], [1500, 2150], [1500, 3150], [880, 3150]); K.rect(150, 850, 1900, 330, D); K.disc(330, 1450, 130, '#fff2c0'); wheel(1700); wheel(5900); g.restore();
    }
    // the jaw's own lamp: a box on a post behind the frame, as big as the crusher asks for
    function mast(K, L) {
      const { x, y, r } = L.lamp, f = 0, w = r * 0.42; K.rect(x - w / 2, f, w, y - f - r, '#6b727d'); K.rect(x - r * 1.6, f, r * 3.2, 90, '#8f887b'); K.rect(x - r * 1.45, y - r * 1.45, r * 2.9, r * 2.9, '#24282d'); K.rect(x - r * 1.45, y + r * 1.25, r * 2.9, r * 0.28, '#f0b01e'); K.disc(x, y, r * 1.12, '#0d0f12');
    }
    // ---------- into the finished pictures of the surroundings, behind the jaw plant ----------
    // It is painted once for each size it is seen in, in upright strips (T) on canvases of their own, a part of a strip at a time;
    // the bands of the surroundings only copy from them. Two sizes are kept: the still view and the one that moves
    const kept = [], STRIP = 1.0e5, EDGE = 5; let stoneK = '', stoneC = null;
    // the colour of this quarry's stone
    function stone(sim) {
      const dep = sim.save ? Career.deposit(sim.save) : null, k = JSON.stringify(dep); if (k === stoneK && stoneC) return stoneC; let t = 0, c = [0, 0, 0];
      for (const id in dep || {}) { const m = MATS[id]; if (!m || m.steel || m.soil) continue; const w = dep[id]; c = c.map((v, i) => v + mixc(m.base, m.fresh, 0.45)[i] * w); t += w; } stoneK = k; return stoneC = t > 0 ? c.map(v => v / t) : [160, 156, 148];
    }
    // everything he runs, from x to x (mm)
    function spans(L) { const o = L.belts.map(b => [Math.min(b.x0, b.x1) - 700, Math.max(b.x0, b.x1) + 700]).concat(L.G.map(g => [g.x0 - 900, g.x1 + 900]), [[L.lamp.x - 600, L.lamp.x + 600]], L.lifts.map(q => [q.x - 2600, q.x + 1400]), L.parts.map(p => [p.x - 1600, p.x + 1600])); if (L.gyr) o.push([L.gyr.x - L.gyr.w - 900, L.gyr.x + L.gyr.w + L.gyr.deck + L.gyr.foot]); return o; }
    function* paint(E, sim, L, weather) {
      const mm = sim.mmpx, col = stone(sim), set = (t, i) => { t.setTransform(E.a, 0, 0, E.a, E.e - E.X + EDGE - i * E.w, E.fy - E.top + EDGE); t.translate(0, 1130); t.scale(1 / mm, 1 / mm); };
      while (E.T.length < E.n) {
        const i = E.T.length, X0 = (E.X + i * E.w - E.e) / E.a * mm - 200, X1 = X0 + E.w / E.a * mm + 400, sees = (a, b) => b > X0 && a < X1; if (!spans(L).some(([a, b]) => sees(a, b))) { E.T.push(null); continue; }
        const cw = E.w + 2 * EDGE, ch = E.h + 2 * EDGE, c = off(cw, ch), t = c.getContext('2d'); let ok = false;
        try {
          set(t, i); const part = (f) => swapCtx(t, () => { const K = kitPen(sim); K.g = t; K.up = sim.up; K.q = E.a / mm * 1000 / RS; t.save(); f(K); t.restore(); }), over = (b) => sees(Math.min(b.x0, b.x1) - 900, Math.max(b.x0, b.x1) + 900), gnd = () => 0;
          note('gård', cw * ch / 1e6); if (L.gyr) { part((K) => house(K, L, weather)); flush(c); yield; }
          part((K) => { mast(K, L); for (const p of L.parts) if (p.k === 'heap' && sees(p.x - 1700, p.x + 1700)) foot(K, p, col); for (const b of L.belts) if (over(b) && !b.flat || b.high) conv(K, b, gnd); }); flush(c); yield;
          part((K) => { for (const q of L.lifts) if (sees(q.x - 2600, q.x + 1400)) lift(K, q); });
          for (const id of L.ids) if (id !== 'gyr') { const m = L.m[id]; if (sees(m.x - m.w - 1500, m.x + m.w + 1500)) { part((K) => tower(K, m, L)); flush(c); yield; } }
          part((K) => { for (const q of L.screens) if (sees(q.x - q.w, q.x + q.w)) screen(K, q); for (const b of L.belts) if (over(b) && b.flat && !b.high) conv(K, b, gnd); for (const b of L.belts) if (b.skirt && over(b)) skirt(K, b); for (const p of L.parts) if (sees(p.x - 1500, p.x + 1500)) PART[p.k](K, p, col); });
          if (Look.on) Look.finish(c, E.a, { light: 0, rim: 1.1 * Math.min(1, 0.06 / (E.a / mm)), rimA: 0.4, cut: true }); flush(c); ok = true;
        } finally { if (!ok) drop(c); }
        E.T.push(c); yield;
      }
    }
    function* still(g, sim, C, weather) {
      const L = sim.isPlant ? null : layout(sim); if (!L || !L.n) return;
      const mm = sim.mmpx, M = g.getTransform(), k = M.a / C.Z, m = Math.max(0, Math.round(M.e / k - C.ox)), f0 = Math.floor(M.f), fy = M.f - f0, up = (y) => M.d * (1130 - y / mm);
      if (M.f + up(L.top + 4800) > g.canvas.height || M.f + up(-60) < 0) return;
      // the part of it that is on the screen (or in the plane, m wider all round), in pixels from the ground line's zero
      const base = C.oy * k, top = Math.floor(Math.max(up(L.top + 4800), -m * k - base - 2)), bot = Math.ceil(Math.min(up(-60), (H + m) * k - base + 2)), W0 = g.canvas.width; if (bot - top < 2) return;
      const id = [layKey, M.a.toFixed(5), M.e.toFixed(2), fy.toFixed(2), top, bot, W0, weather && weather.kind, weather && weather.wet > 0.5 ? 1 : 0, Look.tag, layerGen, stone(sim).map(v => v | 0)].join('|');
      let E = kept.find(q => q.id === id);
      if (!E) { const h = bot - top, n = Math.max(1, Math.ceil(W0 * h / STRIP)); E = { id, a: M.a, e: M.e, fy, top, h, n, w: Math.ceil(W0 / n), X: 0, T: [], m, gen: null }; const old = kept.findIndex(q => !q.m === !m); if (old >= 0) free(kept.splice(old, 1)[0]); kept.push(E); }
      while (E.T.length < E.n) { if (!E.gen) E.gen = paint(E, sim, L, weather); const r = E.gen.next(); if (r.done) break; yield; if (!kept.includes(E)) return; }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < E.n; i++) if (E.T[i]) g.drawImage(E.T[i], EDGE, EDGE, E.w, E.h, i * E.w, f0 + E.top, E.w, E.h); g.restore();
    }
    function free(E) { if (E.gen) E.gen.return(); for (const c of E.T) if (c) drop(c); }
    function sweep(sim) { for (let i = kept.length - 1; i >= 0; i--) if (!on(sim) || kept[i].m && planeIdle > 2) free(kept.splice(i, 1)[0]); }

    // ============================================================ each picture: copies from one small sheet
    let sheet = null, shK = '', cell = {}, last = null; const LEN = 9000, STEP = 3000;
    function build(s, names) {
      const R = 800, w = Math.max(Math.ceil((LEN + STEP) * s) + 4, 3 * Math.ceil(BW * RS + 2), 8 * (Math.ceil(R * 2 * s) + 2)), rot = Math.ceil(R * 2 * s) + 2, hB = Math.ceil(420 * s) + 2; if (sheet) drop(sheet); sheet = off(w, rot * 2 + hB * 12 + 8 + Math.ceil(names.length / 3) * (Math.ceil(BH * RS) + 2)); const g = sheet.getContext('2d'), N = makeNoise(12); cell = { s, rs: RS };
      // the name boards, with the socket of the lamp
      names.forEach(([id, t], i) => { const bw = Math.ceil(BW * RS), bh = Math.ceil(BH * RS), x = (i % 3) * (bw + 2), y = rot * 2 + hB * 12 + 6 + Math.floor(i / 3) * (bh + 2), F = (z) => g.font = `700 ${z}px "Barlow Condensed", "Arial Narrow", sans-serif`; cell['b' + id] = { x, y, w: bw, h: bh }; g.setTransform(RS, 0, 0, RS, x, y); F(25); const tw = g.measureText(t).width, w1 = bW[id] = Math.min(BW, Math.round(tw + 44)), W0 = w1 - 38; cell['b' + id].w = Math.round(w1 * RS); g.fillStyle = '#20242a'; g.fillRect(0, 0, w1, BH); g.fillStyle = '#f0b01e'; g.fillRect(0, 0, w1, 2.2); g.fillStyle = '#0d0f12'; g.beginPath(); g.arc(16, 15.6, 9.6, 0, TAU); g.fill();
        if (tw > W0) F(25 * W0 / tw); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fbf6e8'; g.fillText(t, 31 + W0 / 2, BH / 2 + 2.2); });
      // the stones on a belt: patterns that come again every 3 m; a row for each size (coarse to sand) and amount (few to full)
      cell.belt = { h: hB }; for (let z = 0; z < 4; z++) for (let q = 0; q < 3; q++) for (const [dx, dy, col] of [[16, 20, '#2c2a2c'], [0, 0, '#9d978b'], [-12, -16, '#cfc9bc']]) { const M = makeNoise(4 + z * 3 + q), n = Math.round([7, 13, 26, 46][z] * [0.45, 1, 1.9][q]), zf = [1.05, 0.62, 0.34, 0.17][z], pile = [0, 60, 130][q]; g.setTransform(s, 0, 0, s, 0, (z * 3 + q) * hB); g.beginPath(); g.rect(0, 0, LEN + STEP, hB / s); g.save(); g.clip(); g.fillStyle = col; g.beginPath(); for (let i = 0; i < n; i++) { const x = 120 + (i + M.r() * 0.7) * (STEP - 90) / n, r = (70 + M.r() * 95) * zf * (dy < 0 ? 0.6 : 1), y = 390 - r * 0.7 - M.r() * pile * (1 - zf * 0.4); for (let X = x; X < LEN + STEP; X += STEP) { g.moveTo(X + dx * zf - r, y + dy * zf + r * 0.5); g.lineTo(X + dx * zf - r * 0.7, y + dy * zf - r * 0.5); g.lineTo(X + dx * zf + r * 0.2, y + dy * zf - r * 0.8); g.lineTo(X + dx * zf + r, y + dy * zf); g.lineTo(X + dx * zf + r * 0.6, y + dy * zf + r * 0.6); g.closePath(); } } g.fill(); g.restore(); }
      const LP = rot / 2; let ln = 0; const lamp = (id, draw) => { const x = ln++ * rot, y = hB * 12 + 2 + rot; cell[id] = { x, y, n: rot }; g.setTransform(LP, 0, 0, LP, x + LP, y + LP); draw(); };
      let n = 0; const put = (id, draw) => { const x = (n % 8) * rot, y = hB * 12 + 2 + Math.floor(n / 8) * rot; n++; cell[id] = { x, y, n: rot }; g.setTransform(s, 0, 0, s, x + rot / 2, y + rot / 2); draw(); };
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
      last = null; last = sim; const L = sim.isPlant ? null : layout(sim); if (!L || !L.n) return null; const mm = sim.mmpx;
      // (while the view moves the old sheet is stretched; it is made again when it has come to rest)
      const want = view.camZ * RS / mm, s = Math.min(0.12, Math.pow(2, Math.ceil(Math.log2(want) * 2) / 2)), nm = L.ids.map(id => [id, nameOf(id)]), k = [s, RS, nm.join(), Look.tag].join('|'); if (!sheet || k !== shK && (camStill > 0.2 || !shK.endsWith('|' + Look.tag) || cell.rs !== RS || nm.some(([id]) => !cell['b' + id]) || want > 3 * cell.s)) { shK = k; build(s, nm); }
      ctx.save(); ctx.translate(0, 1130); ctx.scale(1 / mm, 1 / mm); return L;
    }
    const copy = (id, x, y, r) => { const c = cell[id]; ctx.drawImage(sheet, c.x, c.y, c.n, c.n, x - r, y - r, r * 2, r * 2); };
    // what lies on the belts: what the machines give now, laid on at the start and carried along. A belt stands still when all that feed it do,
    // and runs empty when nothing comes. ev: what was laid on from which position of the belt (s) on
    const mod = (a, b) => ((a % b) + b) % b, FULL = { gyr: [240, 170], jaw: [120, 130], cone: [120, 40], hsi: [120, 40], sizer: [120, 60], mill: [80, 20], rolls: [80, 30], vsi: [80, 5] };
    const gives = (opt, id) => { const p = opt.plant && opt.plant[id], d = FULL[id]; return state(opt, id) === 'stop' ? [0, 0] : p && p.tph !== undefined ? [p.tph, p.mm || d[1]] : d; };
    const rowOf = (t, mm) => t < 1 ? -1 : (mm > 95 ? 0 : mm > 42 ? 1 : mm > 14 ? 2 : 3) * 3 + (t < 45 ? 0 : t < 220 ? 1 : 2);
    function move(L, opt, dt) {
      for (const f of L.flows) {
        let t = 0, mm = 0; if (f.prev) { const e = f.prev.end; t = e.t; mm = e.mm; } for (const id of f.ids) { const [a, b] = gives(opt, id); t += a; if (a > 0) mm = Math.max(mm, b); } t *= f.k; const row = rowOf(t, mm), l = Math.hypot(f.x1 - f.x0, f.y1 - f.y0);
        if (!f.ev) { f.s = 0; f.ev = [{ s: -1e9, t, mm, row }]; } else if (f.all.some(id => state(opt, id) !== 'stop')) f.s += dt * (f.fall ? 4200 : 1500);
        const last = f.ev[f.ev.length - 1]; if (row !== last.row) f.ev.push({ s: f.s, t, mm, row }); else { last.t = t; last.mm = mm; } while (f.ev.length > 1 && f.s - f.ev[1].s > l) f.ev.shift(); if (f.ev.length > 12) f.ev.splice(1, 1);
        f.end = f.s - f.ev[0].s >= l ? f.ev[0] : { t: 0, mm: 0 };
      }
    }
    function live(sim, C, light, time, opt) {
      if (frameNo % 60 === 0) sweep(sim);
      // with a hopper under its head the stones of the jaw's belt land in that, not on the heap that would have lain there
      if (!sim.isPlant) { const L = layout(sim), y = L.n ? 1130 - (L.binY - 90) / sim.mmpx : 0; if ((sim.hopY || 0) !== y) { sim.hopY = y; if (y) sim.pileY = () => y; else delete sim.pileY; } }
      clock = (clock + (opt.dt || 0.016)) % T0; const L = enter(sim, opt); if (!L) return; const s = cell.s, t = clock, X0 = seen.x0 * sim.mmpx, X1 = seen.x1 * sim.mmpx;
      move(L, opt, opt.dt || 0.016);
      for (const f of L.flows) { if (Math.max(f.x0, f.x1) < X0 - 600 || Math.min(f.x0, f.x1) > X1 + 600) continue; const dx = f.x1 - f.x0, dy = f.y0 - f.y1, l = Math.hypot(dx, dy); let on = false;
        for (let i = 0; i < f.ev.length; i++) { const e = f.ev[i]; if (e.row < 0) continue; let a = Math.max(0, i + 1 < f.ev.length ? f.s - f.ev[i + 1].s : 0); const b = Math.min(l, f.s - e.s); if (b <= a) continue; if (!on) { on = true; ctx.save(); ctx.translate(f.x0, -f.y0 - (f.fall ? 0 : 95)); if (f.fall) ctx.rotate(Math.PI / 2); else { ctx.scale(-1, 1); ctx.rotate(Math.atan2(dy, -dx)); } }
          for (; a < b; a += LEN) { const n = Math.min(LEN, b - a); ctx.drawImage(sheet, mod(a - f.s, STEP) * s, e.row * cell.belt.h, n * s, cell.belt.h, a, f.fall ? -200 : -400, n, cell.belt.h / s); } }
        if (on) ctx.restore(); }
      const wr = cell.hsi.n / s / 2; for (const r of L.rot) { const st = state(opt, r.id); ctx.save(); ctx.translate(r.x, -r.y); ctx.rotate(st === 'stop' ? 0.4 : r.dir * t * (r.kind === 'sizer' ? 1.3 : r.kind === 'rolls' ? 1.6 : 7)); copy(r.kind, 0, 0, wr * r.k); ctx.restore(); }
      L.dust.forEach((d, i) => { if (state(opt, d.id) === 'stop') return; for (let j = 0; j < 2; j++) { const u = (t * 0.22 + i * 0.37 + j * 0.5) % 1; ctx.globalAlpha = 0.85 * Math.sin(u * Math.PI); copy('puff', d.x + u * 1500, -d.y - u * 900, 750 + u * 1100); } });
      lights(L, sim, opt); ctx.restore();
    }
    // at night the lamps shine through the veil that lies over everything
    function lamps(sim, opt) { const L = enter(sim, opt); if (L) { lights(L, sim, opt); ctx.restore(); } }
    function lights(L, sim, opt) {
      ctx.globalAlpha = 1; const blink = (st) => st === 'run' || clock % (st === 'stop' ? 0.9 : 1.5) < (st === 'stop' ? 0.55 : 1.05);
      for (const id of L.ids) { const m = L.m[id], st = state(opt, id), k = st === 'stop' ? 1.06 : 1, b = boardAt(m, sim.mmpx / view.camZ), c = cell['b' + id]; ctx.drawImage(sheet, c.x, c.y, c.w, c.h, b.x, -b.y - b.h, b.w, b.h); copy(blink(st) ? 'l' + st : 'off', b.x + b.h * 16 / BH, -b.y - b.h * 0.46, b.h * 0.5 * k); }
      { const { x, y, r } = L.lamp, st = state(opt, 'jaw'); copy(blink(st) ? 'l' + st : 'off', x, -y, r * 1.5); }
    }
    // x, y: on the screen in the same units as zoomAt (720 wide). The machine under the finger, 'jaw', or null
    function hit(x, y) {
      const sim = last; if (!sim || sim.isPlant || !isFar(sim)) return null; const C = camFor(sim), mm = sim.mmpx, L = layout(sim);
      const min = 44 * dpr / RS, X = (v) => C.ox + v / mm * C.Z, Y = (v) => C.oy + (1130 - v / mm) * C.Z, F = Machine.G.FEED; let best = null, bd = 1e9;
      const box = (id, x0, y0, x1, y1) => { const a = X(x0), b = X(x1), t = Y(y1), u = Y(y0), px = Math.max(6, (min - (b - a)) / 2), py = Math.max(6, (min - (u - t)) / 2); if (x < a - px || x > b + px || y < t - py || y > u + py) return; const d = Math.hypot(Math.max(0, a - x, x - b), Math.max(0, t - y, y - u)) + Math.hypot(x - (a + b) / 2, y - (t + u) / 2) * 0.01; if (d < bd) { bd = d; best = id; } };
      box('jaw', -900, 0, F.x1 * mm, (1130 - Math.min(F.y1, 150)) * mm); for (const id of L.ids) { const m = L.m[id]; box(id, m.x - m.w, 0, m.x + m.w, topOf(m, L)); } return best;
    }
    const topOf = (m) => roofOf(m) + 600;
    // the machine whose own box is at x, y, and how much of the screen's width it fills: game.js goes to it when it is big enough
    function near(x, y) {
      const sim = last; if (!sim || sim.isPlant) return null; const L = layout(sim), C = camFor(sim), mm = sim.mmpx, X = (x - C.ox) / C.Z * mm, Y = (1130 - (y - C.oy) / C.Z) * mm;
      for (const id of L.ids) { const m = L.m[id]; if (Math.abs(X - m.x) < m.w + 450 && Y > -500 && Y < topOf(m, L) + 300) return { id, part: Math.max(m.wide / mm * C.Z / 720, 0.55 * 1000 * C.Z / mm / (FAR_CAP * 0.93)) }; } return null;
    }
    // "Show all" with one machine in the middle, a little closer than the whole plant
    function around(sim, id) {
      const L = layout(sim), m = L.m[id]; showAll(sim, id); void m;
    }
    const binLine = (sim) => { const L = sim.isPlant ? null : layout(sim); return L && L.binY ? 1130 - L.binY / sim.mmpx : 0; };
    // how close one may come (units per metre): the jaw's own works are made for any distance, its belt and hopper for a good look, the simple
    // drawings of the rest only for as long as they look good
    const zones = (sim) => { const F = Machine.G.FEED, mm = sim.mmpx, h = sim.stacker().head.x; return [[h - 1600 / mm, 330], [-4200 / mm - 700, 1e9], [F.x1 + 5000 / mm, 1e9], [F.x1 + 12000 / mm, 330]]; }, FAR_CAP = 135;
    const cap = (sim, x) => { const z = zones(sim); return x < z[0][0] || x > z[3][0] ? FAR_CAP : x < z[1][0] || x > z[2][0] ? 330 : 1e9; };
    // closer than that the view is held inside the part that allows it
    const held = (sim, x, q) => { const z = zones(sim); if (q > 332) return clamp(x, z[1][0], z[2][0]); return q > FAR_CAP + 2 ? clamp(x, z[0][0], z[3][0]) : x; };
    YARD.key = key; YARD.still = still; YARD.live = live; YARD.lamps = lamps; return { on, box, hit, near, around, layout, boardAt, reach, yardAt, binLine, cap, held };
  })();
