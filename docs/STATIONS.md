# Machines the player owns and runs himself (stations) – contract, 25.12.2026
Decided by the lead chat on Ørjan's mandate ("many new machines that crush stone, butter smooth, new graphics with a way back to the old").

## Principles
1. **One machine is simulated in full at a time: the one the player looks at.** The jaw runs as a rate while he is at another machine, the others as a rate while he is at the jaw. This is what keeps it smooth. Never step two full simulations in one frame.
2. **Nobody loses.** A player who never opens a new machine gets exactly the reports he got before (to the last cent). Running a machine well only adds.
3. Everything a player already bought stays bought and gets the playable version free.
4. Both graphics styles: `Look.on` (New) is the reference; Classic must also work and look at home there (flat paint, no Look finish), and must not crash.
5. Game text in English, through `I18N` like the rest. No Norway, no steel plant names. Real physics feel, real-world machine data where possible (docs/RESEARCH-MECH.md).
6. Budget on this server: at most ~2.5 ms per physics step and ~4 ms drawing CPU per picture; at most ~150 path fills per picture (bake into sprites/sheets); no hitch over 30 ms when opening or zooming after the first picture.

## A station definition: `Stations.add({...})`, one per machine, in the machine's own file (src/<x>.js; drawing in src/<x>_draw.js)
```
{ id: 'cone', name: 'Cone crusher', short: 'Cone', blurb: 'one line',
  owned: (s) => bool,              // from s.up
  kind: 'secondary' | 'line',      // secondary: crushes the jaw's coarse stone; pay = bonus on today's value. line: own stone, own income
  make: (s, o) => sim,             // s = save, o = { seed, weather, set, plant } (set: what settings() gave last time, may be missing or damaged; plant: [ids owned, the jaw too])
  ui: { views: {Name:[x0,y0,x1,y1], ...} (first = default) | (sim)=>views,
        rows:  (sim) => [{ id, lab, min, max, step, get(), set(v), show(v) -> html, auto?: {get(), tog()} }],   // at most 3 sliders
        btns:  (sim) => [{ t, small, cls?, on() }],                                       // at most 4, first = Start/Stop
        gauges:(sim) => [{ lab, sub, get(), max, band:[a,b]|null, hot }],                 // at most 4 bars
        tip:   (sim) => [text, ''|'warn'|'bad'],
        help:  [3 short sentences for the first visit] } }
```
## The sim object
`isPlant` (true: drawn by `paint(P)`/`near(g,C)`, see plant_draw.js; false: the MachineSim kind built on sim.js) ·
`step(dt)` with dt = 1/120 · `fx`, `time`, `mmpx`, `weather`, `m` {state:'run'|'stop'|'trip', amps, w, w0} · `start() stop() clear?() steel?()` ·
`on(fn)` · `emit` · `trimFx?()` · `soundSim?()` (what Sound.update gets) ·
`load` (motor, 1 = rated) · `level` (0..1.2) · `tphNow` tonnes/h out now · `good` (0..1, how well it is run this moment: throughput in the green, quality of the product, no trips) ·
`settings()` -> plain JSON to save · `dispose?()`.
`tap?(x, y, phase)`: the player's finger on the machine, in world px. phase: 'down' | 'move' | 'hold' | 'up'. Return true from 'down' and the
finger is the machine's until 'up' (no pan); anything else and it moves the picture as usual. 'hold' comes with every picture while the finger has been still
for 0.25 s (after a move the time starts again). A second finger, a pause or leaving the machine sends 'up' (at the last place); two fingers always zoom.
`MachineSim` lays out the shared `Machine.G`. That is allowed ONLY because one machine runs at a time: `dispose()` must put every field of `Machine.G` back exactly, and `make` must work after a jaw or any other machine.
`Render.station(sim, C, weather, opt)` draws either kind.

## Money (career.js, owner: framework)
- `D.sta = { id: { t: playedSec, g: goodSec, kg } }` in the shift's tallies; plain JSON. `Career.stationPay(s, D)`.
- secondary: bonus = up to +8 % of the value of the products of the secondary, by goodSec. line: a daily income unattended, up to +40 % when run well.
- The line machines are ordinary purchases, for sale from day one (`Career.offer`). Beside a jaw smaller than the one they belong to (mill PE-900, sizer and
  four-roll PE-1200, gyratory PE-1500) they earn a part of their income only (`Career.lineShare`). Prices in
  UPGRADES, income in `Career.LINES` (paid back in 50 shifts down to 45, faster when run). They are balanced so the late game keeps the length it had on
  353a970: after a change of either, run `node test/late_game.js 450 2 1` with and without `NOMACH=1` and compare the day of `cone2`.
- Missing data = today's numbers.

## The whole plant (game.js, stations.js; the plan is docs/PLANT.md)
- `Stations.MAP` says where each machine stands ([column, row]); `places(save)` closes the columns up to what is owned, `next(save, id, dx, dy)` is the neighbour.
- The screen is the jaw's: map with lamps under the strip, panels at the right, five tools, Show all / Close-up, messages as toasts. From the definition:
  `rows` in the order [feed, setting, speed] (the first gets the slider and a `level` bar), `btns` = [Start/Stop, then at most three tools] (Help fills up), a gauge
  about wear is shown under the setting, `views`: the first is the close-up, the widest is Show all. The close-up keeps its right side clear for the panels.
- `Plant` holds the machines that are not on the screen: no simulation, a state each. On the definition, all optional: `RATE` { kind: per minute of play },
  `SAY` { kind: 'What is wrong.' }, `calm(save)` -> factor (1 = nothing, 0.5 = half as often). First problem after 15 s, 20 s between two, none while
  he is in the middle of one, the crew after 45 s.
- When he comes to a machine with a problem, `sim.cause(kind)` makes it real; `sim.problem` ({ kind, text } or null; without it, `sim.jam`) says when it is over. A machine
  the crew has put right gets `sim.settle()` (a full, working machine at once), in the pause menu or when he comes. `make` must give a full machine by itself. The jaw: `sim.wedgeIn()`.
- Ignoring everything costs nothing. Fixing adds 9 to 21 well-run seconds inside the bonus there already is (`Plant.credit`).

## The operator's hands: `src/hand.js` (docs/PLANT.md, C2)
- `Hand.give(TheClass)` gives a sim the jaw's own functions: `sledgeCheck(x)`, `sledgeHit(x, charge)`, `breakerReach/breakerBlow(x, y)`, `pryStart(x, y)` + `sim.pry.tx/ty`, `liftStart(x, y)`, `sim.lift`, `liftRemove()`,
  `liftLower()`, `liftBusy()`, `liftResolve()`, `handStep(dt)`. A function the class already has is left alone (so a machine without bodies, the VSI, can write its own `pryStart` ...).
- The sim says where the tools can work with a getter `hand`: at least `mouth { x0, x1, y }`, `running`, `inside(x, y)`. `Hand.box(sim, { mouth, bot, ... })` makes a complete one from the opening and the bottom of the
  chamber; every field can be replaced. All fields: the head of hand.js. The jaw's: `get hand()` in sim.js. MachineSim: `hand: (sim) => Hand.box(...)` on the module. First, simple ones stand in cone.js, gyratory.js and
  mill.js: the owner makes them exact. No `hand` = no tools, the bar is as before.
- game.js does the rest, the same path as at the jaw: the bar (Sledge/Breaker, Pry bar, Chain, Feed with the AUTO badge, Start/Stop), pointer, the hoist card, the messages when a tool cannot be used. It calls `handStep(dt)` before `step(dt)`; do
  not call it yourself. `up.breaker` on the sim (1 or 2) changes the sledge for the breaker: game.js sets it from the kit's `breaker`. `sim.start()` should refuse while `liftBusy()`.
- render.js draws the tools with the jaw's own art over the machine (`drawTools`). `sim.lift`, `sim.pry`, `sim.strike`, `sim.hand` are taken names (the cone's bowl is now `bowlUp`, the mill's own blow `blow`).
- What holds a block that is really stuck (a kinematic slab, a joint, a jam object) lets go in `hand.free(b, 'pry' | 'chain' | 'sledge')`. The pry bar calls it after 0.8 s of pushing, the chain at once, the sledge when the block splits.
- Mill and VSI (`MillBase`): `JAMS` on the class says for each stuck stone which tools free it, what to do (`how`) and why another does not work (`no`). `pryStart` / `liftStart` then answer `{ ok: false, why: 'tool', text }`: show `text` as the toast. Until then it stands in the tip line for 4 seconds.
- The other tools of a machine (`btns` after Start/Stop) go in a small row that unfolds with "More".

## Files and owners (do not edit the others' files; ask by leaving a note in your report)
| Branch | Owner of |
|---|---|
| `st-frame` | stations.js, the pay in career.js, game.js, shell.html, audio.js, cone.js registration and cone ui, sim.js jaw-as-a-rate, build.js, test/load.js |
| `st-cone` | cone.js physics (Cone 1800, liner wear), gyratory.js + gyratory_draw.js, plant_draw.js |
| `st-hsi` | msim.js, impactor.js, rolls.js, bench_draw.js (the frame for MachineSim), sizer.js |
| `st-mill` | mill.js + mill_draw.js (hammer mill, early cheap machine), vsi.js + vsi_draw.js (rock on rock) |
| `perf` | phys.js, rocks.js, render.js, look.js, look_machine.js, qualityTick/frame loop in game.js |
New source files: add the name to `order` (before 'audio') or `DRAW` in build.js, on a line of your own; the lead merges.

## Made ready beforehand, and sound
- One machine of each picture family (cone and gyratory; hammer mill; VSI; the ones on the bench) is built and its pictures painted before it is opened: in the office in
  idle time, the rest at the jaw a picture now and then (game.js `staPrep`, `Render.stationPrep`). Every cache of finished pictures must call `made()` right after it has
  stored one. A machine he leaves is kept as it stands until another of its family is opened or the shift ends.
- `voice()` -> { g, f, l, o, og }: the machine's own running sound (see VOICES in audio.js, where cone, gyr, mill and vsi have theirs). Events are pitched per machine (PITCH).

## How to put something in the yard cheaply (owner of the frame: `perf`; for `st-yard` and everybody who draws behind the machine)
The surroundings are **finished pictures** (`sceneShow` in render.js): painted for a few hours of the day only, in 9–22 bands across the screen, one band a
picture at most, long before they are needed, and then only copied. So anything that stands still costs nothing per picture. Fill in the hooks from your own
file in `DRAW` (`YARD` is in the Render closure):
```
YARD.key   = (sim) => text;                          // everything the still part depends on: owned machines, size, paint. Another text = painted anew (in bands, unseen)
YARD.still = function* (g, sim, C, weather, L) {}     // the still machines. g is in world units (x, y as drawPile, the ground at y 1130). `yield` after each machine
YARD.live  = (sim, C, L, time) => {}                  // every picture, on ctx, world units, after the heaps and before the jaw
```
- **`still` is called once for each band** with the same g transform (moved), clipped by the canvas. It must draw exactly the same every time: no `Math.random()`, no
  clock, no state of a running machine. Light only from L (or `lightAt(view.hour, weather)`), never from what the last picture had. Keep it under ~1 ms of
  script a call: bake each machine once into a sprite (`bake`-style canvas at the size it is seen, at most ~0.3 Mpx, `made()` after storing) and copy that.
  Skip what is outside the band: `const M = g.getTransform(), y = Y * M.d + M.f` against 0 and `g.canvas.height`.
- Never `getImageData`, never copy a picture to a tiny canvas to force it out (that fetches it back from the graphics chip): use `flush(c)`, and only before the surroundings are shown.
- **`live` budget for the whole yard: 60 copies, 5 path fills, no gradients, no new canvases, from ONE sheet** (one canvas with all belts' marks, wheels, lamps in
  their three colours, glow, sieve frames side by side). A lamp is one `drawImage` from it; a running belt a row of marks from it; a shaking screen its sprite moved by a pixel.
  Dust: `puff(x, y, 1, ...)` now and then, never a loop of its own. Nothing when the view is close (`view.camZ`: test `hid(x, y, r)` first).
- A state that changes seldom (a machine stops, a lamp goes red) belongs in `live`, not in `key`.
- Canvases that change while they are shown: repaint at most ~0.1 Mpx a picture and ask first: `if (room(px)) { spend(px); ... }`; big ones in parts with `tileStep`.
- Check: `node test/scene_test.js 4 new all 1` (no picture repaints more than 0.3 Mpx) and `node test/draw_calls_test.js 4 classic,new kit`.

## Stone at rest without painted heaps (mill_draw.js, `MK`; for every plant drawing)
A piece that lands stays a piece: its own shape, colour and turn, all from the one shared sheet (`MK.stones`). A piece is `{ x, y, r, mat, ci (0-3), c, flat, soil, rot, kg }`.
- `MK.heap(list, y0, y1, half, sag)`: stone lying in a hopper, a bin or a pit. `list` in the order it leaves (first = lowest), between the height `y0` (bottom) and `y1` (top), `half(y)` = half the width of the room at that height (the middle at x = 0). When a piece lands, give it a lane and its place: `p.u` = 0..1 (golden steps: `lane = (lane + 0.61803) % 1`), `p.rx = p.x`, `p.ry = p.y`. It slides to its lane and sinks as those under it are drawn out. When it leaves, let it go on from `p.rx, p.ry`, so nothing jumps. Choose the height so that the pieces really cover it (sum of 3 r² ≥ the area).
- `MK.packed(S, shade)`: stone that hardly moves (the bed of the VSI). `S = { slots: [{ x, y, r, on: 0 | 1, mat, ci, c, rot, ... }], box: [x0, y0, x1, y1], dirty, at: 0 }`; painted on one small picture of its own, again only when `S.dirty` and at most every 12th picture. A new stone is drawn on its way in with `MK.stones` and then takes its place (see `bed` in vsi_draw.js).
- `MK.pebble(g, col, ci, r, a, flat, soil)`: the same stone painted straight into a baked picture.
- On a belt (`MillBase.outStep`): `lying` keeps how high stone already lies on each 20 units of the belt, so the next piece lands on top of it and rides along.
