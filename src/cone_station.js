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
    let mat = 'gneis', mats = null; try { mats = MillBase.matsOf(s); } catch (e) { /* the usual rock */ } try { const d = Career.deposit(s); mat = Object.keys(d).sort((a, b) => d[b] - d[a]).find(k => MATS[k] && !MATS[k].soil) || mat; } catch (e) { /* the usual rock */ }
    const sim = new ConeSim({ size, seed: o.seed, mat, mats, kit: o.kit, pile: o.pile, scale: o.scale, weather: o.weather, set: own ? q : {}, css: own && fin(q.css) ? clamp(q.css, T.css[0], T.css[1]) : undefined });
    if (own && fin(q.rpm)) sim.setRpm(clamp(q.rpm, T.rpm * 0.7, T.rpm * 1.25));
    if (own && q.auto === false) sim.set.auto = false;
    // what stations.js asks of a machine, where cone.js does not say it itself
    if (!('good' in sim)) Object.defineProperty(sim, 'good', { get: () => good(sim) });
    if (!('tphNow' in sim)) Object.defineProperty(sim, 'tphNow', { get: () => sim.tphOut });
    const more = sim.settings; sim.settings = () => Object.assign({ css: sim.set.css, rpm: sim.set.rpm, auto: !!sim.set.auto, tph: Math.round(sim.set.tph || 0) }, more ? more.call(sim) : {}, { size });
    return sim;
  }
  const M0 = (s) => s.m.state, fitMin = (s) => Math.max(1, Math.ceil(s.fitT / ConeSim.FIT * 40));
  // what Clear puts right: a tripped motor, or a stone that is stuck. Clear lies under More, so both say so (`now`: game.js staUi)
  const needClear = (s) => s.has('hydro') && !(s.clearing > 0) && (M0(s) === 'trip' || !!s.jam);
  const BIG = 'A big block is coming. Set Feeder to 0 and split it with the sledge before it drops.', BIG0 = 'The feeder stands still: pick Sledge and hit the big block until it splits. Then Feeder up again.';
  const TRIPPED = 'The motor has tripped. Tap More, then Clear. Then Start.';
  function start(s) {
    if (M0(s) === 'run') { s.stop(); return null; }
    if (s.fitT > 0) return ['The fitters are still at work.', 'warn'];
    if (M0(s) === 'trip') return [s.has('hydro') ? TRIPPED : Stuck.tripText(s), 'bad'];
    if (s.clearing > 0) return ['Wait until the bowl is down again.', 'warn'];
    s.start(); return null;
  }
  function tip(s) {
    if (s.fitT > 0) return ['New liners: the fitters are at work, about ' + fitMin(s) + ' min left.', ''];
    const M = s.m, J = needClear(s) && M.state !== 'trip' && !(s.note && s.time < s.note[1]) && s.jam; if (J) return [J.tool === 'hammer' ? 'A block is stuck. Split it, or tap More, then Clear.' : 'A slab is wedged fast. Tap More, then Clear.', 'bad'];
    const st = Stuck.tip(s); if (st) return st; const big = s.bigOn && !(s.up && s.up.breaker) && M.state === 'run' ? s.fv > 1 || s.set.tph > 0 ? BIG : BIG0 : null; if (big) return [big, 'warn'];   // it can be split up there, before it makes trouble (with the sledge: the breaker takes its place on the button, and its boom does not reach the feeder)
    if (M.state === 'trip') return [TRIPPED, 'bad'];
    if (s.clearing > 0) return ['Bowl up. The chamber empties.', 'warn'];
    if (M.state === 'stop') return ['Stopped. Press Start.', 'warn'];
    if (s.tramp) return ['Steel! The bowl lifts to let it pass.', 'warn'];
    if (!s.has('guard') && s.rocks.some(b => b.rock.steel && b.y < -180)) return ['Steel on the belt! Tap it before it goes in.', 'bad'];
    if (M.w < 0.9 * M.w0 && M.runup > 0) return ['Running up to speed.', ''];
    if (M.w < 0.72 * M.w0) return ['The head is slowing down. Feed less or open the setting.', 'bad'];
    if (s.level > 0.95 && s.time - (s.spillT ?? -9) < 4) return ['Stone runs over the rim. Slow the feeder!', 'bad'];
    if (s.time - (s.hopT ?? -9) < 4) return ['The hopper is overfull. Wait with the next load.', 'bad'];
    if (s.level > 1.12) return ['Far too full: it will trip. Stop the feeder.', 'bad'];
    if (s.loadS > 1.04) return ['Too much for the motor. Slow the feeder or open the setting.', 'bad'];
    if (s.bounceRate > 2.5) return ['The bowl is jumping: too tight or too full.', 'bad'];
    if (s.level > 0.99) return ['Nearly too full. Slow the feeder a little.', 'warn'];
    if (s.waiting() > 1.35) return ['The hopper is full. Wait with the next load.', 'warn'];
    if (s.pile && !(s.pile.left > 1e-6)) return ['The pile is used up. Run the machine empty.', 'warn'];
    if (!s.loader.busy && s.waiting() < 0.12) return [s.set.auto ? 'The dumper is on its way.' : 'The hopper is empty. Tip a load.', s.set.auto ? '' : 'warn'];
    if (!(s.set.tph > 0)) return ['The feeder stands still.', 'warn'];
    if (s.time > 8 && s.level < LV[0]) return ['Half empty: coarse, flat stone and little of it. Speed up the feeder.', 'warn'];
    if (s.wear > 0.8) return ['The liners are nearly worn out. Change them in the Workshop after the shift, or stop the crusher and do it now.', 'warn'];
    if (s.cssTrue > s.tier.cssStd * 1.2 && s.set.css >= s.tier.cssStd) return ['Worn liners leave a wide gap. Close the setting a little.', 'warn'];
    if (s.level >= LV[0]) return s.loadS < 0.72 ? ['Full chamber, power to spare: a smaller setting pays better.', ''] : s.good > 0.92 ? ['Full chamber, hard-working motor. Perfect.', ''] : ['Full chamber. Running well.', ''];
    return ['Filling the chamber.', ''];
  }
  Stations.add({
    id: 'cone', name: 'Cone crusher', short: 'Cone', blurb: 'Crushes the coarse stone from the jaw into chippings.', kind: 'secondary', RATE: ConeSim.RATE, KIT: ConeSim.KIT, SAY: { block: 'A block is stuck in the hopper.' },
    owned: (s) => !!s.up.kjegle, make,
    ui: {
      top: -1800,   // the highest thing: the hopper with a heap on it
      views: (s) => ({ Close: s && s.tier ? ConeSim.nearOf(s.tier) : ConeSim.near, Whole: ConeSim.far(typeof Render !== 'undefined' && Render.plant && Render.plant.W ? Render.plant.H / Render.plant.W : 2.1), Side: [90, -170, 640, 460] }),
      rows: (s) => [
        // the feeder's speed. AUTO is the driver: he keeps coming with as much as the feeder is set to take, and tips it whether there is room or not
        { id: 'feed', lab: 'Feeder', min: 0, max: ConeSim.maxTph(s.tier), step: s.has('vfd') ? 5 : ConeSim.maxTph(s.tier) / 5, big: s.has('vfd') ? 10 : ConeSim.maxTph(s.tier) / 5, get: () => s.set.tph, set: (v) => { s.set.tph = v; }, show: (v) => `${n(v)} <small>t/h</small>`,
          auto: { get: () => s.set.auto, tog: () => { if (!s.has('auto')) return ['Feed control is not fitted.', 'warn']; s.set.auto = !s.set.auto; return s.set.auto ? 'The driver keeps coming. Watch the level: he does not.' : 'The driver waits. Tap Tip load for each load.'; } } },
        { id: 'css', lab: 'Setting', min: s.tier.css[0], max: s.tier.css[1], step: 1, get: () => s.set.css, set: (v) => s.setCss(v), show: (v) => `${n(v)} <small>mm</small>` },
        { id: 'rpm', lab: 'Speed', min: Math.round(s.tier.rpm * 0.7 / 10) * 10, max: Math.round(s.tier.rpm * 1.25 / 10) * 10, step: 10, get: () => s.set.rpm, set: (v) => s.setRpm(v), show: (v) => `${n(v)} <small>rpm</small>` }
      ],
      btns: (s) => [
        { t: () => M0(s) === 'run' ? 'Stop' : 'Start', small: () => s.fitT > 0 ? 'locked out' : M0(s) === 'trip' ? 'clear first' : 'crusher', cls: () => M0(s) === 'run' ? 'red' : M0(s) === 'stop' && !(s.clearing > 0) && !(s.fitT > 0) ? 'green' : '', on: () => start(s) },
        ...(s.has('hydro') ? [{ t: 'Clear', small: 'lift the bowl', cls: () => needClear(s) ? 'call now' : '', on: () => s.clear() ? ['The cylinders lift the bowl. The chamber empties onto the belt.', 'warn'] : null }] : []),
        ...(s.reline ? [{ t: 'New liners', small: () => s.fitT > 0 ? `${fitMin(s)} min left` : `${Math.round((s.wear || 0) * 100)}% worn`, cls: () => s.wear > 0.85 ? 'call' : '', on: () => { const no = s.relineNo(); if (no) return [no, 'warn']; s.reline(); return 'Locked out. The fitters change the liners: about 40 minutes.'; } }] : [])
      ],
      gauges: (s) => [
        { lab: 'Motor', sub: '', get: () => s.loadS || 0, max: 1.5, band: null, hot: 1.02 },
        { lab: 'Level', sub: '', get: () => s.level, max: 1.5, band: LV, hot: 1.05 },
        { lab: 'Output', sub: () => n(s.tphOut) + ' t/h', get: () => s.tphOut / (s.tier.tph[1] * 0.72), max: 1, band: null, hot: 9 },
        { lab: 'Efficiency', sub: '', get: () => s.good || 0, max: 1, band: null, hot: 9 }
      ],
      tip,
      help: ['Tip loads into the hopper and set the feeder so that the chamber stays full, but not over the rim. Nobody stops it for you.', 'A block stuck in the hopper? Split it with the sledge. A slab further down? Stop, then the pry bar or the chain.', 'A smaller setting pays better but works the motor harder. If it trips, clear it, then Start.']
    }
  });
})();
