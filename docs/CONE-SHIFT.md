# One machine a shift: the jaw or the cone (26.12.2026, 16:40). BINDING. Replaces PLANT.md sections A, B, B2, 2 and 4 for this release.
C (two prices, kit), C2 (sledge, pry bar, chain, stones that stick) and D (only real stones) of PLANT.md still hold.

## What the owner said (translated)
- "Is it unnecessary to have several machines at once? Should you only run one machine at a time? Crush stone with one machine in a shift, then crush what is not sold with another? The choice of stone size should only be there if you have crushed that stone yourself. With a big crusher you get more stone in bigger sizes to crush with the others."
- "Fix the cone crushers now so that they come with this update. The other crushers must be shown with a text like coming soon. Let me test the cones, then we release."
- "You must be able to overload all the crushers if you do not pay attention. It must not be a bottleneck."
- About tipping: "Strange how the stone is tipped? Far too little? You should be able to overfill the machine." About the plant: "I do not understand where the stone goes ... close up it goes one way and zoomed out another. Just a mess."

## 1. The rule
A shift is run at ONE machine, chosen in the office: **Jaw** or **Cone**. No sliding between machines in a shift, no plant map, no problems on machines elsewhere, no yard of machines joined by belts.
`Stations.OPEN = ['cone']`: only these can be owned/run. The code of the others stays in the repo, unreachable in the game. Show all at the jaw looks and works as on `origin/main` (353a970).

## 2. Stone and piles (career.js)
- The cone eats what the player has crushed himself: the stock of `f3263` (32/63), `f63120` (63/120) and `spreng` (coarser). What fits is decided by the size: Cone 800 takes 32/63; Cone 1200 also 63/120; Cone 1800 everything. A pile that is too coarse is shown with "Needs Cone 1200" / "Needs Cone 1800".
  So the jaw's setting matters: closed = finer stone the small cone can take, open = more tonnes, coarser.
- **Jaw shift with a cone**: either *the crew runs the cone alongside* (exactly today's `classify`, to the last cent) or *the coarse stone is saved for you* (products as with only the screening plant; f3263, f63120 and spreng are not sold on the spot market, orders still get theirs, the pile grows). The crew needs the kit part `auto`. Whoever owned a cone before this update has the full kit: the crew is ON and nothing changes for him until he changes it himself. A bare cone: no crew; saving is on. A switch in the office, one plain sentence each. The player can also say "sell the coarse stone" (as with only the screens).
- **Cone shift**: he picks the pile (biggest that fits is suggested); empty pile = the next that fits; nothing left = the feed ends and the game says so; no pile at all = Cone cannot be chosen, with the reason ("Run the jaw first: the cone crushes stone you have made"). Tonnes out of the pile = tonnes fed. Products = what the machine really made (its own measured grading at its setting), split into f04, f48, f816, f1632 and what is still coarser. Mass in = mass out.
- Costs of a cone day: wages, a loader driver and diesel, electricity by the motor, liners, office. No blasting, no haul from the bench, no royalty (paid when it was quarried), no jaw wear. `prodAvg`, `lastHist`, `lastCss`, jaw wear, bearings and total quarried tonnes are untouched by a cone day. Extra lines and everything else that runs without him goes on as on a jaw day.
- Money: a bare cone run by the player, jaw and cone shifts mixed sensibly, must earn at least as well as the crew-run cone and clearly better than selling the coarse stone; the way to the finale may not get more than about 5 % shorter than on 353a970 (`test/late_game.js`). A wasted pile or an empty day must never be a trap: dryDay/outlook/advice understand both kinds of day.
- Saves: version 5, new optional fields only, damaged fields never break a save, per quarry (SITE). A shift closed in the middle comes back as the shift it was.

## 3. The cone's place (cone.js, plant_draw.js)
One scene, the same close up and zoomed out; zooming out shows more of the SAME world, never another drawing:
own pile of coarse stone -> wheel loader/tipper comes up a ramp from the left -> **tips a big, heavy load** into a feed hopper -> feeder -> cone -> product belt -> heap of finished stone. Everything on one ground line, nothing under it. Every direction the same at every zoom.
- **Loads are generous**: a load is a load; the hopper really fills with real stones and heaps up. Same feeling as Tip load at the jaw.
- **Feed tool**: tap = tip a load (as the jaw's Tip load). With `auto`: AUTO badge, the driver keeps coming. The feeder has its own speed (five steps; any speed with `vfd`).
- **It can be overloaded.** Nothing protects the machine behind his back: no feeder that stops itself because the hopper is full (`holdFeed` goes). Too much: the hopper over the cone heaps up, stones roll over the rim and fall down beside the machine (real stones; counted as spill, they cost clearing up and are lost from the day), the motor climbs, the ring bounces, it trips. AUTO is a driver, not a guardian: it feeds at the rate he has set. A warning comes in good time before each.
- **It is not a bottleneck either**: well run, the machine takes its rated tonnes (tph in CONES), and the feed can always give more than it can take.
- The same for the jaw: it must be possible to overfill it when he does not pay attention, with AUTO too. Check what it does today before changing anything; change as little as possible and say what.
- Three sizes, one machine: Cone 800, 1200, 1800. The bigger the machine, the bigger the loads.

## 4. Office and shop
- Above Start shift: "Today" with two big choices, Jaw and Cone, each with one line: what it will do ("Crush rock from the face", "Crush 1,240 t of 32/63 into chippings"). Only shown when a cone is owned.
- Shop: the cone is ONE card with its three sizes (own one, trade up), two prices as now. Hammer mill, sizer, four-roll and gyratory: card with picture and name, greyed a little, badge **Coming soon**, no price button. Impact crusher and VSI could be bought before this release and stay exactly as on `origin/main` (run by the crew), with the line "Run it yourself: coming soon".
- English text, short, through I18N. Translation comes when the owner has seen it.

## 5. Must keep
60 fps budget of STATIONS.md, both looks, all tests of main, `upgrade_test` with live saves, `Machine.G` untouched after a cone shift. Nothing is pushed to main or live.
