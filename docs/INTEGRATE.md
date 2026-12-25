# Putting the new crushers into the game: design notes (24.12.2026, no code yet)
[R] = read in the code. [P] = proposal. [M] = measured on the shared server. [?] = not checked.
Sources: branch `playable` (`cone.js`, `tower.js`, `plant_draw.js`, `tower_draw.js`), branch `playable-hsi` d05877e (`msim.js`, `impactor.js`, `rolls.js`), `career.js`, `sim.js`, `game.js`.

## 1. Short version [P]
- The secondary crushers are already sold. Today they are a formula and scenery. Give the ones players own a machine to operate, at no extra price.
- The jaw stays the first stage and the heart of the game. A secondary is a second station under it, never a replacement.
- First release: **cone + bin + screen under the player's own jaw**. Impactor second. Four-roll last, as a new item for soft rock.
- A player who never opens the new view earns exactly what the formula gives today. Running it well gives a small bonus.

## 2. What is there today [R]
- `s.up.kjegle` and `s.up.cone` 1/2 (`cone1` 250 kW, `cone2` 600 kW), `s.up.hsi`, `s.up.vsi`. One secondary only: `cone1` trades in the impactor (32 %).
- `classify(s, hist, tonnes)` turns the jaw's size curve into products. Coarse stone (over 32 mm) goes to the secondary up to a cap **per day**, by jaw size `[260, 520, 1300, 2600, 3600]` t × 1 / 1.4 / 2.8 (cone) or 1.25 (HSI) × 1.15 (large screen). The product split is a fixed table (`CONE_SPLIT`, HSI `[.26 .16 .27 .31]` for 0/4, 4/8, 8/16, 16/32).
- `classify` is also used by `lineOutput` (extra lines), the live product line in `game.js`, production while away, order size and the checklist (`gradingAt`). So the formula must stay.
- Shape is `flakiness(s, byMat)`: base 28 jaw, 17/14/11 cone, 12 HSI, 9 VSI. Prices: `CONE_PAY`, HSI ×1.07.
- Costs are in `endDay`: power, fixed, `Cone liners` and `Blow bars and aprons` per tonne through the secondary (`prod._sec`).
- Size bins: `Sim.sieveBin`, 12 bins at 4, 8, 16, 32, 63, 90, 120, 180, 250, 400, 600 mm.

## 3. Buying: which purchase becomes which machine [P]
| Owned today | Machine | Module | Note |
|---|---|---|---|
| `kjegle` | Cone 800 | cone.js size 0 | small jaws |
| `kjegle` + `cone` 1 | Cone 1200 | cone.js size 1 | the text says 250 kW, the module 200 kW: raise the module |
| `kjegle` + `cone` 2 | Cone 1800 | cone.js, **new data row** | 600 kW; same geometry, `mmpx` about 1.8; stones and motor to be tuned |
| `hsi` | Impactor | impactor.js | 250 kW rotor; the module is fed 70–340 mm |
| `vsi` | none | – | stays formula and scenery: the stones are too small to show |
| new `rolls` | Four-roll | rolls.js | only this one is a new purchase; marble and schist |
- Bin and scalping screen come with the secondary; no separate purchase. The return belt fits `screen2`, whose text already says that what is too big goes back round.
- The four-roll wears about three times faster in granite than in limestone (its test demands this). Refuse nothing, but show the wear cost before the purchase.
- One secondary at a time, as now. `kjegle` or `hsi` or `rolls`.

## 4. Saving [P]
- Keep `VERSION` 5. `fromRaw` merges `up` with the defaults, so new `up` keys are safe. An older app keeps fields it does not know but ignores them [R].
- New: `s.up.rolls` (false) and one object:
  `s.sec = { on: true, set: { css, rpm, auto, tip, gap, gap1, gap2 }, wear: {}, bin: 0.4 }`
- Missing or damaged `s.sec` gives defaults. Clamp every number on load, as `css` is healed today. A bad `sec` must never make the save unreadable.
- Do not save stones, only the bin's level. In-shift tallies go in the checkpoint (`storeShift` copies `D`): add `D.sec` as **plain arrays**, because only `D.hist` is turned back into a typed array on load.
- `estate` parks quarries field by field from the list `SITE` in `career.js` [R]: add `sec` to that list, or the cone's settings follow the player to the wrong quarry. Check `sellUp` and `KITS` for `rolls` too.
- An older app that opens a save with `rolls` sees no secondary: products fall back to 0/32, 32/63, 63/120. No data is lost.

## 5. From the played machine to products
**Principle [P]: the formula sets the amount, the played machine moves it within limits.**
- The time-lapse matters: one played second is 192 real seconds (8 h in 150 s). `Sim` multiplies weights by `TLm`. The cone and the jaw must use the **same** kilos: jaw product (kg × W) goes into the bin, and nothing is scaled again. In the test page `KJ` and `cone.K` do this by hand; they must be replaced by `sim.W` and one factor for the cone chosen so the balance holds.
- `D.sec = { hist: [12 bins], inT, bypT, retT, flatT, shapeT, runT, greenT }`, filled at the cone's belt scale with `Sim.sieveBin`.
- New `Career.secFactors(s, D)` returns, compared with a well-run machine:
  - `cap`: 0.85–1.10, from tonnes put through and time in the green
  - `split`: the table, blended at most 50 % with the measured 0/4, 4/8, 8/16, 16/32 shares
  - `fi`: −2 to +4, from the measured share of flat stone
- `classify(s, hist, tonnes, sec)` and `flakiness(s, byMat, sec)` take it as an **optional** last argument. Without it: the same numbers as today, to the last decimal. `endDay` and the live product line pass it for the player's own jaw; extra lines, orders, checklist and time away do not.
- Fewer than about 20 s played, or `sec.on` false: no factors.
- Jaw fines under 32 mm still bypass; that is what the scalping screen shows. The test page uses a 22 mm mesh: change it to 32 so picture and accounts agree.
- After the first version, average the last days' factors into the checklist, so it does not promise what the player does not make.

## 6. Which machine is full physics, and when [P]
- Jaw view: the jaw is full, as today. The secondary runs as a **rate**: bin level, load and level gauge from the formula, no stones.
- Secondary view: the secondary is full. **The jaw stays full too**: its result is the money.
- So full physics for both only in the secondary and tower views. When the player leaves, the stones in the cone go back to the bin by weight, and come from it again on return. Mass is kept, and no frozen stones have to be explained.
- If frames are slow for 3 s, or Battery saver is on: stay in the jaw view's mode and draw the secondary from the rate model, with a small "simplified" mark.
- Speed 2× (exists today [R]): twice the steps per picture, so rate model only [P].

## 7. Views and controls [P]
- The game's Show all, zoom and pan stay. New button beside it: **Jaw / Plant / Cone**, only when a secondary is owned.
- Which layout: the tower needs the jaw lifted 4–5 m, but trucks, ramp, belt pit and stacker are all built round a jaw at ground level (`Machine.G`, `trGeom`, `stacker`). So [P]: **leave the jaw where it is and put the secondary at the end of its belt**, where the scenery stands today: belt → bin → screen → cone → stockpiles. All jaw coordinates, tests and touch areas stay.
- This is also how most real plants do it (belts instead of stacking). The tower stays as a test page or a later "compact plant".
- Panel in the cone view: setting, bin feeder with AUTO, level, motor. Hide sledge, pry bar and hoist there.
- AUTO is on at first. Alerts from the other station come as the existing toasts, at most one per 10 s.
- Both graphics styles must work. `ConeArt` calls `Look.*` directly and needs a Classic path, or uses the New machine drawing in both.
- All new text through `i18n`; run `i18n_scan`.

## 8. Performance [M]
| CPU ms per physics step | same session |
|---|---|
| PE-900 / PE-400 jaw | 1.3–1.7 / 3.2–3.5 |
| Cone 1200 alone | 1.9–2.1 |
| PE-600 + Cone 800 (tower) | 3.2–3.3 |
- **Worst case is not measured:** PE-400 + cone would be about 5–5.5 by adding up. That is over anything live. Either limit the feeder's stones in that view or use the rate model for the PE-400.
- The battery complaint of 22.12 makes a real phone test necessary before release: 10 minutes in the cone view, iPhone and a cheap Android.
- `impactor` and `rolls` have their own costs in `playable-hsi` (`cost.cjs`); I did not run them together with a jaw.

## 9. Module clean-up needed first [P]
- Two ways of building exist: `ConeSim` stands alone and borrows seven `Sim` methods; `MachineSim` extends `Sim`, removes the jaw and **changes the shared `Machine.G`**. With a jaw running next to it, that breaks the jaw. The layout must be per machine, not global.
- Agree on one interface: `offer(stone)`, `step(dt)`, `level`, `load`, `inside()`, `out(kg, mm, mat, flat)`, `paint(P)`, `near(g)`, `set`, `wear`.
- `MachineSim` adds the material `kalk` to `MATS` when loaded. The game's deposits do not have it: keep it out of the bundle, or add it on purpose.
- Merge `look.js` first. Then replace the text edits in `render.js` with real hooks and drop `playable/vendor/`.
- Cone: liner wear is missing. Use the cost per tonne of today; let wear widen the setting slowly.

## 10. Balance risks
- **Bonus becomes duty.** If a well-run cone pays much more, idle players feel punished. Keep the total effect within about ±10 % of the formula day [P], and check with `econ_day`, `late_game`, `balance_test`.
- **Double punishment:** a cone trip must not stop the jaw. The bin fills, coarse stone goes to 32/63 and 63/120 as when the cap is full today.
- **Cheating the split:** a very tight setting gives more 4/8, which pays best. The bounce, the trip and the 50 % blend must hold that back.
- **Orders** are sized from the formula. A `cap` under 1 can make an accepted order late: never let it below 0.85, and warn.
- **econ 1 companies** were promised no change: default `sec.on` false for them, with a switch.
- **Paying players and old purchases:** nothing already bought gets weaker or costs more.
- Attention: two machines in 150 s is a lot. The first month with a cone should work on AUTO alone.

## 11. Order of work (S = under a day, M = 1–3 days, L = 4+; guesses for one chat plus testing)
1. S: merge look, orders, German; freeze a set of `endDay` reports as the reference.
2. M: one interface for cone, impactor, rolls; no global layout; test pages still green.
3. S: `s.sec`, healing, `estate`, checkpoint; save tests with old and damaged saves.
4. M: `secFactors`, optional arguments in `classify`/`flakiness`; proof that nothing changes without them.
5. L: cone at the end of the belt: bin, screen, view button, panel, sound, both graphics styles.
6. M: rate model, the switch between rate and full, mass balance over the switch.
7. M: phone test and speed work. **Stop here and let Ørjan play it on beta.**
8. M: balance runs, first-time guidance, texts and German.
9. M: Cone 1800 data. 10. L: impactor. 11. M: four-roll as a new purchase.

## 12. Ørjan must decide
1. Secondary at the end of the belt (advised), or a real tower with the jaw lifted?
2. How much may running it well be worth: 0, 5 or 10 %?
3. Free for everybody who already owns one (advised), or a new upgrade?
