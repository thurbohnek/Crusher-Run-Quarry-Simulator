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
   - on() of a button and tog() of an AUTO may return a message: 'text' or ['text', 'warn' | 'bad']. It is shown as a toast
     for a few seconds.
   - a row may have big: the step of its − and + (step is the slider's); the auto of a row becomes the Auto tool.
   - optional: timeK, how fast time runs in its picture (1 = real time; without it, slower the closer the picture is, as at the jaw).
   - the state chip says Clearing while sim.clearing > 0. sim events that shake the picture: trip, tramp, bounce, relief.
   - isPlant machines are heard with x = 0 in the middle. tier.rpm over 420 hums instead of thumping (audio.js).
   - gauges: get() 0..max. Over hot it turns red; under band[0] amber.
   ============================================================ */
const Stations = (() => {
  const all = [], OPEN = ['cone'];   // OPEN: the machines that can be owned and run in this release (docs/CONE-SHIFT.md); the code of the others waits
  const on = (d, s) => { try { return !!d.owned(s); } catch (e) { return false; } };
  // what a sim says about itself, whatever state it is in: never NaN, never an exception
  const num = (v, lo, hi, d = 0) => { const x = typeof v === 'number' && isFinite(v) ? v : d; return x < lo ? lo : x > hi ? hi : x; };
  // One line (docs/PLANT.md): 1 coarse, 2 medium, 3 fine. MAP: the order they stand in, from the left as in the yard: the stone runs from right to left
  const STAGE = { jaw: 1, gyr: 1, cone: 2, hsi: 2, sizer: 2, mill: 3, rolls: 3, vsi: 3 }, MAP = { vsi: 0, rolls: 1, mill: 2, sizer: 3, cone: 4, hsi: 4, gyr: 5, jaw: 6 };
  // the biggest stone out of a machine, mm, from its gap (EST: product top over closed setting, as in the makers' curves). set: its settings, or nothing
  const val = (o, k, d) => o && typeof o[k] === 'number' && isFinite(o[k]) ? o[k] : d;
  const TOP = { jaw: (o, s) => (s.css || 80) * 1.5, gyr: (o) => val(o, 'css', 150) * 1.5, cone: (o, s) => val(o, 'css', [20, 30, 44, 60, 60, 60, 30, 35][s.up.cone || 0]) * 1.4, hsi: (o) => val(o, 'gap', 60) * 1.2, sizer: (o) => val(o, 'gap', 100) * 1.5 };
  return {
    all, MAP, STAGE,
    // the machines that are not for everybody yet are open in the beta (set by game.js) and in the tests
    _beta: typeof window === 'undefined', beta() { return this._beta; },
    // the machine in the cone's place: an impact crusher there is run with its own picture and panel
    second: (s) => all.find(x => x.id === (s && s.up && s.up.kjegle ? Career.kindOf(s.up.cone || 0) : 'cone')) || null,
    top: (id, set, s) => TOP[id] ? Math.round(TOP[id](set, s)) : 0,
    // its gap over the standard one (1 = standard)
    gapK(id, set, s) { const a = this.top(id, set, s), b = this.top(id, null, s); return b ? a / b : 1; },
    // the plant as it is: only what is owned, closed up. { id: [place from the left, 0] }, always with the jaw
    places(s) { const ids = ['jaw', ...this.owned(s).map(d => d.id)].filter(id => id in MAP).sort((a, b) => MAP[a] - MAP[b]), out = {}; ids.forEach((id, i) => { out[id] = [i, 0]; }); return out; },
    // the machines the stone of this one comes from: those of the nearest stage before that has any
    from(ids, id) { let k = STAGE[id] - 1, L = []; for (; k > 0 && !L.length; k--) L = ids.filter(q => STAGE[q] === k); return L; },
    // the neighbour of id (dx: 1 = to the right), or null
    next(s, id, dx) { const P = this.places(s), at = P[id]; return at && dx && Object.keys(P).find(k => P[k][0] === at[0] + dx) || null; },
    add(d) { if (all.some(x => x.id === d.id)) throw new Error('station twice: ' + d.id); all.push(d); },
    get: (id) => all.find(x => x.id === id) || null,
    owned(s) { return s && s.up ? all.filter(d => OPEN.includes(d.id) && on(d, s)).map(d => d.id === 'cone' && (s.up.cone || 0) > 2 ? this.stand(Career.kindOf(s.up.cone)) : d) : []; }, OPEN,
    // the impact crusher, the hammer mill or the four-roll as the machine in the cone's place: it answers to 'cone' in the save and in the accounts, and is itself in everything else (kind)
    stand(k = 'hsi') { const S = this._stand || (this._stand = {}); return S[k] || (S[k] = Object.assign({}, all.find(x => x.id === k), { id: 'cone', kind: k })); },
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
  const GAP = 20, QUIET = 15, CREW = 45, BIN = 25, FILL = 8, RATE = { stuck: 0.28, trip: 0.07 }, JAW = { wedge: 0.32 };
  const SAY = { wedge: 'A block lies across the opening.', stuck: 'Stone is stuck in the feed.', bridge: 'Blocks hold each other up in the mouth.', slab: 'A slab lies across the feed.', jam: 'A stone is jammed.', lump: 'A lump of clay sits in the feed.', trip: 'The motor has tripped.',
    steel: 'Steel in the machine.', clog: 'Wet soil blocks the grate.', worn: 'Worn parts need changing.', stop: 'It stands still.' };
  const def = (id) => id === 'jaw' ? null : Stations.get(id);
  const rates = (id) => { const d = def(id), r = id === 'jaw' ? JAW : d && d.RATE && typeof d.RATE === 'object' ? d.RATE : RATE; return r; };
  function calm(id, s) { if (id === 'jaw') return [1, 0.6, 0.45][s.up.breaker || 0] || 1; const d = def(id); try { const k = d && d.calm ? +d.calm(s) : 1; return k > 0 && k < 3 ? k : 1; } catch (e) { return 1; } }
  return {
    GAP, QUIET, CREW,
    say(id, kind) { const d = def(id), t = d && d.SAY && d.SAY[kind]; return typeof t === 'string' ? t : SAY[kind] || SAY.stuck; },
    make: (seed) => ({ t: 0, wait: QUIET, m: {}, tph: [0, 0, 0, 0], t3: [0, 0, 0, 0], rng: makeRng(seed >>> 0) }),
    of(P, id) { return P.m[id] || (P.m[id] = { prob: null, crewed: false, out: true, kg: 0, feed: { top: 0, tph: 0, empty: false, bin: 0.8, from: [] } }); },
    // The stone hangs together. A bin stands in front of every machine: it holds BIN seconds of work. While some of the stage before runs, the bin finds
    // its level (the harder the load, the fuller); if all of it stops the machine works itself empty and waits; if the machine itself stops, the bin
    // fills and the rest goes past it to the pile. feed is the object the machine on the screen reads (kept, changed in place).
    // o.run: the machine on the screen works. o.tph: what the jaw gives. o.load(id): offered over what it can take. o.top(id): biggest stone out, mm
    flow(P, dt, o) {
      const S = Stations.STAGE; P.tph = [0, 0, 0, 0];
      for (const id of o.ids.slice().sort((a, b) => S[a] - S[b])) {
        const x = this.of(P, id), f = x.feed, on = id === o.at ? o.run !== false : !x.prob && (id !== 'jaw' || o.jaw), from = Stations.from(o.ids, id), beside = o.ids.filter(q => S[q] === S[id]).length;
        if (!from.length) { x.out = on; f.empty = false; f.tph = (o.tph || 0) / beside; }
        else {
          const run = from.filter(q => this.of(P, q).out), part = run.length / from.length, load = o.load ? o.load(id) : 0.8; f.from = from;
          if (o.top) f.top = Math.max(...(run.length ? run : from).map(q => o.top(q)));
          if (!on) f.bin = Math.min(1, f.bin + part * dt / BIN); else if (part > 0) f.bin += (clamp(load * 0.75, 0.2, 1) * part - f.bin) * (1 - Math.exp(-dt / FILL)); else f.bin = Math.max(0, f.bin - dt / BIN);
          f.empty = f.bin <= 0 || f.empty && f.bin < 0.12; f.tph = from.reduce((a, q) => a + this.of(P, q).tph, 0) / beside; x.out = on && !f.empty;
        }
        x.tph = x.out ? f.tph / Math.max(1, o.load && from.length ? o.load(id) : 1) : 0; x.kg += x.tph / 3.6 * dt; P.tph[S[id]] += x.tph; P.t3[S[id]] += x.tph / 3600 * dt;
      }
    },
    // a machine left standing or with something unsolved: the crew gets to it like any other problem
    left(P, id, kind, t = 0) { const x = this.of(P, id); x.prob = { kind, t, real: true }; x.crewed = false; },
    // dt: seconds of the shift. o: { at: the machine on the screen, ids: all that are owned (the jaw too), save, busy: he is in the middle of
    // a problem, jaw: the jaw runs }. Returns what happened: [{ id, kind, what: 'new' | 'crew' }]
    tick(P, dt, o) {
      const out = []; P.t += dt; P.wait -= dt; let any = false; this.flow(P, dt, o);
      for (const id of o.ids) {
        if (id === o.at) continue; const x = this.of(P, id);
        if (x.prob) { x.prob.t += dt; if (x.prob.t >= CREW) { out.push({ id, kind: x.prob.kind, what: 'crew' }); x.prob = null; x.crewed = true; } continue; }
        if (P.wait > 0 || o.busy || any || x.feed.empty || (id === 'jaw' && !o.jaw)) continue; if (P.next && P.next.id !== id) continue;   // next: { id, kind }, ordered by a test
        const R = rates(id), k = calm(id, o.save) * (o.bare && o.bare(id) ? 1.35 : 1);   // (without the automatics something happens a little more often)
        
        for (const kind in R) if (!any && (P.next ? P.next.kind === kind : P.rng() < R[kind] * k * dt / 60)) { P.next = null; x.prob = { kind, t: 0 }; x.crewed = false; P.wait = GAP; any = true; out.push({ id, kind, what: 'new' }); }
      }
      return out;
    },
    lamp(P, id) { const x = P && P.m[id]; return x && x.prob ? x.prob.kind === 'worn' ? 'amber' : 'red' : x && x.feed.empty ? 'amber' : 'green'; },
    // the player has put a problem right t seconds after it came: well-run seconds, inside the bonus there already is (Career.stationPay)
    credit(D, id, t) { if (id === 'jaw') return; D.sta = D.sta || {}; const x = D.sta[id] || (D.sta[id] = { t: 0, g: 0, kg: 0 }), g = 9 + 12 * Math.max(0, 1 - t / CREW); x.g += g; x.t += g; }
  };
})();
