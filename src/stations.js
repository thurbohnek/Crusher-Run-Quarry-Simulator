'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   stations.js — the machines a player can own and run himself, besides the jaw. The contract is in docs/STATIONS.md.
   A machine's own file calls Stations.add({...}) (cone_station.js is an example). The money is in career.js, the screen in game.js.

   About ui (what game.js does with it):
   - t, small, cls of a button, and lab and sub of a gauge, may be a text or a function that returns one.
   - on() of a button and tog() of an AUTO may return a message: 'text' or ['text', 'warn' | 'bad']. It is shown on the tip line
     for a few seconds.
   - a row may have big: the step of its − and + (step is the slider's); with auto, the − button is the AUTO button.
   - optional: timeK, how fast time runs in its picture (1 = real time; without it, slower the closer the picture is, as at the jaw).
   - the state chip says Clearing while sim.clearing > 0. sim events that shake the picture: trip, tramp, bounce, relief.
   - isPlant machines are heard with x = 0 in the middle. tier.rpm over 420 hums instead of thumping (audio.js).
   - gauges: get() 0..max. Over hot it turns red; under band[0] amber.
   ============================================================ */
const Stations = (() => {
  const all = [];
  const on = (d, s) => { try { return !!d.owned(s); } catch (e) { return false; } };
  // what a sim says about itself, whatever state it is in: never NaN, never an exception
  const num = (v, lo, hi, d = 0) => { const x = typeof v === 'number' && isFinite(v) ? v : d; return x < lo ? lo : x > hi ? hi : x; };
  // Where each machine stands (docs/PLANT.md): [column, row], row 0 above row 1. The jaw is one of them
  const MAP = { gyr: [0, 0], sizer: [0, 1], jaw: [1, 1], cone: [2, 0], hsi: [2, 0], vsi: [2, 1], mill: [3, 0], rolls: [3, 1] };
  return {
    all, MAP,
    // the plant as it is: only what is owned, the columns closed up. { id: [col, row] }, always with the jaw
    places(s) {
      const ids = ['jaw', ...this.owned(s).map(d => d.id)].filter(id => MAP[id]), cols = [...new Set(ids.map(id => MAP[id][0]))].sort((a, b) => a - b), out = {};
      for (const id of ids) out[id] = [cols.indexOf(MAP[id][0]), MAP[id][1]];
      return out;
    },
    // the neighbour of id in a direction (dx: 1 = to the right, dy: 1 = below), or null
    next(s, id, dx, dy) {
      const P = this.places(s), at = P[id]; if (!at) return null;
      const L = Object.keys(P).filter(k => k !== id && (dx ? P[k][0] === at[0] + dx : P[k][0] === at[0] && P[k][1] === at[1] + dy));
      return L.sort((a, b) => Math.abs(P[a][1] - at[1]) - Math.abs(P[b][1] - at[1]))[0] || null;
    },
    add(d) { if (all.some(x => x.id === d.id)) throw new Error('station twice: ' + d.id); all.push(d); },
    get: (id) => all.find(x => x.id === id) || null,
    owned: (s) => s && s.up ? all.filter(d => on(d, s)) : [],
    good: (sim) => sim.m && sim.m.state === 'run' ? num(sim.good, 0, 1) : 0,
    tph: (sim) => num(sim.tphNow, 0, 1e5),
    // settings a sim wants kept: plain JSON of a sensible size, or null
    settings(sim) { try { const t = JSON.stringify(sim.settings()); return t && t[0] === '{' && t.length < 2000 ? JSON.parse(t) : null; } catch (e) { return null; } }
  };
})();

// ---------- all the machines the player is not looking at (docs/PLANT.md) ----------
// They are not simulated: each has a state, and now and then a problem. RATE on a definition says how often, for each kind, per minute
// of play; SAY what the notice says; calm(save) how much better parts help (1 = nothing). Pure numbers, no DOM: game.js shows it.
// A problem is there until the player comes (then it is made real in the machine, cause(kind)) or the crew has fixed it after CREW s.
// It never costs anything against the report of a player who ignores it: what the crew can do is in the ordinary income. Fixing adds.
const Plant = (() => {
  const GAP = 20, QUIET = 15, CREW = 45, RATE = { stuck: 0.28, trip: 0.07 }, JAW = { wedge: 0.32 };
  const SAY = { wedge: 'A block lies across the opening.', stuck: 'Stone is stuck in the feed.', bridge: 'Blocks hold each other up in the mouth.', slab: 'A slab lies across the feed.', jam: 'A stone is jammed.', lump: 'A lump of clay sits in the feed.', trip: 'The motor has tripped.',
    steel: 'Steel in the machine.', clog: 'Wet soil blocks the grate.', worn: 'Worn parts need changing.', stop: 'It stands still.' };
  const def = (id) => id === 'jaw' ? null : Stations.get(id);
  const rates = (id) => { const d = def(id), r = id === 'jaw' ? JAW : d && d.RATE && typeof d.RATE === 'object' ? d.RATE : RATE; return r; };
  function calm(id, s) { if (id === 'jaw') return [1, 0.6, 0.45][s.up.breaker || 0] || 1; const d = def(id); try { const k = d && d.calm ? +d.calm(s) : 1; return k > 0 && k < 3 ? k : 1; } catch (e) { return 1; } }
  return {
    GAP, QUIET, CREW,
    say(id, kind) { const d = def(id), t = d && d.SAY && d.SAY[kind]; return typeof t === 'string' ? t : SAY[kind] || SAY.stuck; },
    make: (seed) => ({ t: 0, wait: QUIET, m: {}, rng: makeRng(seed >>> 0) }),
    of(P, id) { return P.m[id] || (P.m[id] = { prob: null, crewed: false }); },
    // a machine left standing or with something unsolved: the crew gets to it like any other problem
    left(P, id, kind, t = 0) { const x = this.of(P, id); x.prob = { kind, t, real: true }; x.crewed = false; },
    // dt: seconds of the shift. o: { at: the machine on the screen, ids: all that are owned (the jaw too), save, busy: he is in the middle of
    // a problem, jaw: the jaw runs }. Returns what happened: [{ id, kind, what: 'new' | 'crew' }]
    tick(P, dt, o) {
      const out = []; P.t += dt; P.wait -= dt; let any = false;
      for (const id of o.ids) {
        if (id === o.at) continue; const x = this.of(P, id);
        if (x.prob) { x.prob.t += dt; if (x.prob.t >= CREW) { out.push({ id, kind: x.prob.kind, what: 'crew' }); x.prob = null; x.crewed = true; } continue; }
        if (P.wait > 0 || o.busy || any || (id === 'jaw' && !o.jaw)) continue; if (P.next && P.next.id !== id) continue;   // next: { id, kind }, ordered by a test
        const R = rates(id), k = calm(id, o.save);
        for (const kind in R) if (!any && (P.next ? P.next.kind === kind : P.rng() < R[kind] * k * dt / 60)) { P.next = null; x.prob = { kind, t: 0 }; x.crewed = false; P.wait = GAP; any = true; out.push({ id, kind, what: 'new' }); }
      }
      return out;
    },
    lamp(P, id) { const x = P && P.m[id]; return x && x.prob ? x.prob.kind === 'worn' ? 'amber' : 'red' : 'green'; },
    // the player has put a problem right t seconds after it came: well-run seconds, inside the bonus there already is (Career.stationPay)
    credit(D, id, t) { if (id === 'jaw') return; D.sta = D.sta || {}; const x = D.sta[id] || (D.sta[id] = { t: 0, g: 0, kg: 0 }), g = 9 + 12 * Math.max(0, 1 - t / CREW); x.g += g; x.t += g; }
  };
})();
