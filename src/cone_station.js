'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   cone_station.js — the cone crusher as a machine the player runs himself (stations.js): which size he owns, the operator's
   panel and what the machine tells him. The machine itself is cone.js, the picture plant_draw.js. No DOM here.
   ============================================================ */
(() => {
  const n = (v) => Math.round(v).toString(), fin = (v) => typeof v === 'number' && isFinite(v);
  const sizeOf = (s) => Math.min(s.up.cone || 0, CONES.length - 1);
  // the green of the gauges, and of `good`: the same limits
  const LV = [0.55, 0.98], ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
  function good(s) {
    if (s.m.state !== 'run' || s.clearing > 0) return 0;
    const level = ramp(s.level, 0.3, LV[0] + 0.05) * (1 - ramp(s.level, LV[1], 1.15)), load = (0.7 + 0.3 * ramp(s.load, 0.45, 0.75)) * (1 - ramp(s.load, 1.02, 1.25));
    return level * load * (s.tramp ? 0.5 : 1) * (1 - 0.6 * ramp(s.bounceRate || 0, 1, 4));
  }
  function make(s, o = {}) {
    const size = sizeOf(s), T = CONES[size], q = o.set && typeof o.set === 'object' ? o.set : {}, own = q.size === size;   // another cone since last time: its own setting
    let mat = 'gneis'; try { const d = Career.deposit(s); mat = Object.keys(d).sort((a, b) => d[b] - d[a]).find(k => MATS[k] && !MATS[k].soil) || mat; } catch (e) { /* the usual rock */ }
    const sim = new ConeSim({ size, seed: o.seed, mat, weather: o.weather, set: own ? q : {}, css: own && fin(q.css) ? clamp(q.css, T.css[0], T.css[1]) : undefined });
    if (own && fin(q.rpm)) sim.setRpm(clamp(q.rpm, T.rpm * 0.7, T.rpm * 1.25));
    if (own && q.auto === false && fin(q.tph)) { sim.set.auto = false; sim.set.tph = clamp(q.tph, 0, T.tph[1] * 1.1); }
    // what stations.js asks of a machine, where cone.js does not say it itself
    if (!('good' in sim)) Object.defineProperty(sim, 'good', { get: () => good(sim) });
    if (!('tphNow' in sim)) Object.defineProperty(sim, 'tphNow', { get: () => sim.tphOut });
    const more = sim.settings; sim.settings = () => Object.assign({ css: sim.set.css, rpm: sim.set.rpm, auto: !!sim.set.auto, tph: Math.round(sim.set.tph || 0) }, more ? more.call(sim) : {}, { size });
    return sim;
  }
  const M0 = (s) => s.m.state;
  function start(s) {
    if (M0(s) === 'run') { s.stop(); return null; }
    if (M0(s) === 'trip') return ['The motor has tripped on a full chamber. Press Clear first.', 'bad'];
    if (s.clearing > 0) return ['Wait until the bowl is down again.', 'warn'];
    s.start(); return null;
  }
  function tip(s) {
    const M = s.m;
    if (M.state === 'trip') return ['Motor tripped: ' + (M.why === 'heat' ? 'too much load for too long.' : 'the head stalled in a packed chamber.') + ' Press Clear, then Start.', 'bad'];
    if (s.clearing > 0) return ['Clearing. Coarse stone falls straight through.', 'warn'];
    if (M.state === 'stop') return ['Standing still. Press Start.', 'warn'];
    if (s.tramp) return ['Steel! The hydraulics let go so it can pass.', 'bad'];
    if (M.w < 0.9 * M.w0 && M.runup > 0) return ['Running up to speed.', ''];
    if (M.w < 0.72 * M.w0) return ['The head is losing speed. Stop the feed or open the setting.', 'bad'];
    if (s.bounceRate > 2) return ['The bowl is jumping (ring bounce). Open the setting or feed less.', 'bad'];
    if (s.load > 1.02) return ['The motor is overloaded. Open the setting or feed less.', 'warn'];
    if (s.holdFeed) return ['Hopper full. The feed waits.', 'warn'];
    if (s.time > 8 && s.level < LV[0]) return ['Chamber below the green: stones break one by one, coarse and flat. Feed more.', 'warn'];
    if (s.level > LV[1]) return ['Hopper nearly full. Feed less.', 'warn'];
    if (s.level >= LV[0]) return s.load < 0.6 ? ['Chamber full, motor to spare: a smaller setting gives a finer product.', ''] : ['Chamber full: stone crushes stone. Well run.', ''];
    return ['Filling the chamber.', ''];
  }
  Stations.add({
    id: 'cone', name: 'Cone crusher', short: 'Cone', blurb: 'Crushes the coarse stone from the jaw into chippings.', kind: 'secondary',
    owned: (s) => !!s.up.kjegle, make,
    ui: {
      views: { Chamber: [-600, -470, 600, 500], Whole: [-790, -760, 850, 1160], Side: [90, -170, 640, 460] },
      rows: (s) => [
        { id: 'feed', lab: 'Feed', min: 0, max: Math.round(s.tier.tph[1] * 1.1 / 10) * 10, step: 5, big: 10, get: () => s.set.auto ? (s.feedNow || 0) : s.set.tph, set: (v) => { s.set.auto = false; s.set.tph = v; }, show: (v) => `${n(v)} <small>t/h</small>`,
          auto: { get: () => s.set.auto, tog: () => { s.set.auto = !s.set.auto; if (!s.set.auto) s.set.tph = Math.round((s.feedNow || 0) / 5) * 5; return s.set.auto ? 'Auto: the feeder follows the level in the hopper.' : 'Manual feed: keep the level in the green.'; } } },
        { id: 'css', lab: 'Setting', min: s.tier.css[0], max: s.tier.css[1], step: 1, get: () => s.set.css, set: (v) => s.setCss(v), show: (v) => `${n(v)} <small>mm</small>` },
        { id: 'rpm', lab: 'Speed', min: Math.round(s.tier.rpm * 0.7 / 10) * 10, max: Math.round(s.tier.rpm * 1.25 / 10) * 10, step: 10, get: () => s.set.rpm, set: (v) => s.setRpm(v), show: (v) => `${n(v)} <small>rpm</small>` }
      ],
      btns: (s) => [
        { t: () => M0(s) === 'run' ? 'Stop' : 'Start', small: () => M0(s) === 'trip' ? 'clear first' : 'crusher', cls: () => M0(s) === 'run' ? 'red' : M0(s) === 'stop' && !(s.clearing > 0) ? 'green' : '', on: () => start(s) },
        { t: 'Clear', small: 'lift the bowl', cls: () => M0(s) === 'trip' ? 'call' : '', on: () => s.clear() ? ['The cylinders lift the bowl. The chamber empties onto the belt.', 'warn'] : null },
        ...(s.reline ? [{ t: 'New liners', small: () => `${Math.round((s.wear || 0) * 100)}% worn`, cls: () => s.wear > 0.85 ? 'call' : '', on: () => { s.reline(); return 'New liners in the head and the bowl.'; } }] : [])
      ],
      gauges: (s) => [
        { lab: 'Motor', sub: '', get: () => s.load || 0, max: 1.5, band: null, hot: 1.02 },
        { lab: 'Level', sub: '', get: () => s.level, max: 1.2, band: LV, hot: 1.05 },
        { lab: 'Output', sub: () => n(s.tphOut) + ' t/h', get: () => s.tphOut / s.tier.tph[1], max: 1, band: null, hot: 9 },
        { lab: 'Cubic', sub: '', get: () => s.cubic || 0, max: 1, band: null, hot: 9 }
      ],
      tip,
      help: ['Stone falls in at the top and is squeezed between the swinging head and the bowl.', 'Keep the chamber in the green: a full chamber gives cubical stones. AUTO does it for you.', 'A smaller setting gives a finer product, but loads the motor. If it trips, press Clear, then Start.']
    }
  });
})();
