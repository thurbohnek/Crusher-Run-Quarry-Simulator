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
  return {
    all,
    add(d) { if (all.some(x => x.id === d.id)) throw new Error('station twice: ' + d.id); all.push(d); },
    get: (id) => all.find(x => x.id === id) || null,
    owned: (s) => s && s.up ? all.filter(d => on(d, s)) : [],
    good: (sim) => sim.m && sim.m.state === 'run' ? num(sim.good, 0, 1) : 0,
    tph: (sim) => num(sim.tphNow, 0, 1e5),
    // settings a sim wants kept: plain JSON of a sensible size, or null
    settings(sim) { try { const t = JSON.stringify(sim.settings()); return t && t[0] === '{' && t.length < 2000 ? JSON.parse(t) : null; } catch (e) { return null; } }
  };
})();
