# Crushers to simulate next: cone, gyratory, impactor, double roll, VSI
24.12.2026. Research and code reading only; nothing in any worktree was changed.

Labels: **[S]** = stated by a linked source. **[C]** = calculated here. **[E]** = engineering estimate from general knowledge, NOT checked in a source. **[P]** = proposal. **[T]** = measured in a throw-away Node prototype (section 9).
Sources were read through a page summariser, not page by page. Brochure tables came out scrambled, so check a number in the original before showing it to players. Do not use the makers' names in the game.

## 1. Short answer
- Coarse crusher on top and a finer one below is how real plants work: primary jaw or gyratory -> screen -> secondary cone or impactor -> possibly VSI for sand. In a real plant they are normally linked by belts and screens, not stacked directly on each other [E].
- The game already SELLS a cone, an HSI, a VSI and a 250 kW cone (`src/career.js`, ids `kjegle`, `hsi`, `vsi`, `cone1`), but only as economy and scenery. Only the jaw has a chamber you can operate.
- Order: **1 cone, 2 HSI, 3 gyratory (the cone module with other data), 4 double roll, 5 VSI (skip).**

## 2. What the engine does today (read in code, branch `playable`)
- **Scale:** the jaw chamber is 360 px wide at the top and 740 px high. `mmpx = gape/360`, so 1.11 mm/px on the smallest and 4.17 on the largest. Gravity is real: 9810/mmpx px/s^2. Step 1/120 s, 8 velocity and 3 position iterations.
- **Bodies:** convex polygons only. Steel parts are STATIC or KINEMATIC, stones DYNAMIC. The swing jaw gets vx, vy, w = (next pose - pose)/dt.
- **Limits:** stones are capped at 6000 px/s and 40 rad/s. Contacts are speculative with margin `1.5 + (|dv| + |w|*30)*dt`; the 30 px arm is far too short for a big fast rotor. `surfaceVel` is one constant vector per shape, so it cannot drive a round drum.
- **Breakage** (`Machine.crushStep`): a stone touching the closing jaw (vn > 1 px/s) is followed through up to four levels of contacts to the fixed jaw. The weakest stone in the chain breaks when `Fcrit = Is50*De^2*(50/De)^0.45` (N, mm) is below the jaw force. `crushT` builds up, then `crushRock` chips or splits it (Voronoi, 2-6 cells).
- **Energy:** `0.6*bondJ` is taken from the flywheel (`pendingJ`). Induction motor pull-out is 2.6x, V-belts slip at 2.2x, there is an I^2t trip, and a stall trip after 1.6 s below 25% speed.
- **Tramp steel:** breaks the toggle plate, or triggers a 70 px hydraulic relief.
- **Wear:** per tooth, by tonnes x abrasiveness; it changes the tooth shape and so the gap.
- **Fines:** a fragment under 560 px^2 (800 or 1100 when crowded), or thinner than 7 px, becomes a cheap grain that can no longer be crushed. **This sets the drawing scale of any fine crusher.**
- **Hard-wired to the jaw:** `crushStep` knows `M.pit` and `M.fix`; `gapAtY` returns one gap per height; `sim.step` uses `G.FX`, `G.BOT`, `G.BELT_*`.

## 3. Cone crusher
### Facts
| Class | Weight | Max power | Countershaft | Hopper inner dia. |
|---|---|---|---|---|
| ~100 hp | 5.4 t | 90 kW | 750-1200 rpm | 694 mm |
| ~200 hp | 10.4 t | 132 kW | 750-1200 | 914 mm |
| ~300 hp | 15.8 t | 200 kW | 700-1200 | 1078 mm |
| ~500 hp | 33.2 t | 355 kW | 700-950 | 1535 mm |
| ~800 hp | 68.7 t | 600 kW | 700-950 | 1863 mm |

[S1], as are these points:
- The brochure covers closed side settings (CSS) of 6-51 mm. At 6 mm: 45-55, 115-140 and 175-220 t/h for the 100, 300 and 500 hp classes. Approximate span over all settings: 115-485 t/h (300 hp) and 175-880 t/h (500 hp).
- Product: ~82% passes 6 mm at CSS 6 mm; ~68% passes 51 mm at CSS 51 mm (approximate).
- Tramp iron: double-acting hydraulic cylinders let it pass and the bowl returns to a fixed point. A long clearing stroke empties a stalled chamber. Hydraulic motors turn the bowl to change the setting, also under load.
- The minimum setting is the one that runs without **ring bounce**; it depends on the rock.

Other measurements:
- A 45 deg laboratory cone (300 mm mantle) was modelled with CSS 12-18 mm, throw 4.5 mm, eccentric angle 2 deg, bite angle 18-22 deg and 240-480 rpm. Smaller CSS and higher speed both gave more breakage. [S2]
- A production cone turned at about 5 Hz (~300 rpm). At CSS 34 mm: F50 67 mm -> P50 19.5 mm, ratio 3.4. Power fell in a line from ~129 to ~105 kW as CSS went from 34 to 50 mm. [S3]
- Full-size values not found in a source [E]: eccentric 200-350 rpm (countershaft is geared down), stroke at the bottom 20-50 mm, mantle face 45-60 deg from horizontal, feed opening 100-350 mm.

**Movement:** the head axis is tilted and the tilt goes round. In a 2D cut this looks like rocking: left closes while right opens. A stone is squeezed, slides or falls while the gap opens, and is caught lower down. At 300 rpm and a 54 deg face the slide per opening is ~40 mm, so a 240 mm parallel zone gives ~6 squeezes [C]. Full chamber = stone on stone = better shape and power use; a starved one makes flaky product [E].

**What goes wrong:** ring bounce (too tight or too hard), tramp steel, packing by wet fines, overload, uneven feed round the bowl, worn liners opening the gap [E except bounce and tramp].

### Model [P], prototyped [T]
Scale **1.2 mm/px**. x = 0 is the machine axis, y down, mm (px = mm/1.2).
- **Mantle:** one KINEMATIC body, pivot P = (0, -250). Face from (+-250, 0) to (+-600, 480), 54 deg from horizontal, with a sloping cap to (+-60, -150). In px: P (0,-208), face (208,0) to (500,400).
- **Motion:** `angle = A*cos(theta)`, `theta += 2*pi*rpm/60*dt`, `w = (next - angle)/dt`. For 36 mm stroke across the bottom gap A = 1.09 deg (18 mm / 943 mm arm). The stroke at the top is then ~13 mm by itself, as in a real cone. 300 rpm is 24 steps per turn, which is enough.
- **Concave:** STATIC, two convex quads per side (mirrored). Lowest 40% parallel at `CSS + stroke/2` from the mid-position mantle; above it opens to 220 mm. Set CSS by moving these quads.
- **Gap:** new function `gapAt(side, y)` = gap at mid position -+ stroke(y)/2*cos(theta). Left and right have opposite signs.
- **Breakage:** reuse the jaw's chain search with A = mantle, B = the concave **on the same side**. A chain must never run over the cap from left to right.
- **Drive:** reuse motor, belts, `pendingJ`, trip.
- **Bounce (the cone's toggle plate):** if the needed force exceeds the clamp force, raise that side's concave by `lift = min(40 mm, k*(F - Fclamp))` with a spring return. Add wobble, a clank and coarser product meanwhile. Steel lifts it to 60-70 mm, then it drops back. Repeated bounce wears the ring.
- **Third dimension:** the picture is a thin slice, the real chamber a ring. Keep a slice factor like the existing `W`; do not derive t/h from the drawing. Do not send stones round from left to right.

**Player:** CSS (small arrows, live), feed rate / chamber level, eccentric speed, throw (workshop part), liner profile (coarse / medium / fine), clear a jam, liner change.
**Fun:** a level gauge with a sweet spot ("keep it choked"), squeezing the CSS down until just before the ring bounces, and the two sides chewing in turn.
**Pitfalls:**
- Do not draw it at 2.4 mm/px. CSS 32 mm is then 13 px, stones turn into grains before the parallel zone, and only 26% passed CSS instead of 87% [T].
- With stock breakage the product is too fine (87% under CSS against roughly 68% in the one coarse real point). Use fewer cells and less chipping in the lower zone, or a table curve for the sale.
- Feed must fall on the cap and split both ways; an off-centre feed fills one side. Turn that into a warning, not a bug.
- The section is ~1250 px wide with housing, against a 720 px view: zoom out, or follow one side.

## 4. Primary gyratory
### Facts
| Class (opening-mantle, in) | Feed opening | Weight | Max power | Max capacity |
|---|---|---|---|---|
| 42-65 | 1066 mm | 120 t | 450 kW | 5250 t/h |
| 54-75 | 1370 mm | 242 t | 600 kW | 7500 t/h |
| 60-89 | 1525 mm | 365 t | 750 kW | 12500 t/h |
| 60-110 | 1525 mm | 553 t | 1500 kW | 17000 t/h |

[S4]; its capacity table uses open side settings (OSS) 152-305 mm. Another maker's 63-89: opening 1600 mm, mantle 2260 mm, **eccentricity 14-26 mm**, **about 130 rpm**, up to 1000 kW, 8500 t/h, OSS 150-240 mm, 332 t, hydraulic gap adjustment that also protects against overload [S5].

Differences from the cone [E]: steep mantle (~70-80 deg from horizontal), concave opening the other way, pivot in a spider arm above, no long parallel zone, trucks tip straight in. It stalls on a slab bridging the mouth, tramp steel, or a restart with a full chamber.

### Model [P], not prototyped
- Same module, other data. Scale 4.2 mm/px (tier 3 jaw is 3.3). Pivot (0,-900) mm; mantle face from (+-450,-300) to (+-1130, 1900); opening 1500 mm; OSS 175 mm (42 px); stroke 40 mm (9.5 px); 130 rpm (55 steps per turn).
- The spider arm is drawn only; a solid arm in the cut would block all feed.
- Relief: the main shaft drops (mantle body down 100-150 mm), which opens both sides.
- **Player:** when to tip, breaking bridges with the hydraulic breaker, OSS, shaft height as wear is taken up.
- **Fun:** 100-tonne loads and huge blocks. **Problem:** 120 t is the smallest listed here and capacity is in thousands of t/h, against the game's 1300 t/h at the top of the PE-1500 range. It fits only as an end-game machine.

## 5. Horizontal shaft impactor (HSI)
### Facts
| Type | Rotor dia x width | Opening | Max feed | Nominal / max kW | Weight | t/h at gap |
|---|---|---|---|---|---|---|
| Secondary S | 1205 x 1285 mm | 561 mm | 350 mm | 250 / 315 | 11.9 t | 200 @15, 425 @50, 630 @100 mm |
| Secondary M | 1307 x 1505 | 594 | 400 | 315 / 355 | 15.7 t | 235 @15, 480 @50, 710 @100 |
| Primary M | 1370 x 1500 | 1140 | 1000 | 250 / 315 | 22.3 t | 330 @60, 725 @200 |
| Primary L | 1610 x 2005 | 1430 | 1300 | 400 / 630 | 40.5 t | 545 @60, 1185 @200 |

- [S6]; also two breaker plates as standard and a third as an option. Another maker lists primaries to 2500 x 3000 mm and 2500 t/h [S7].
- The last plate's gap to the blow bar (S2) sets product size. Rule for the first: `S1 = (F100 + S2)/4 + 25 mm` (feed 600, S2 20 -> S1 180 mm). Stone breaks on the bar, on the plates and against other stone. [S8]
- Tramp iron: hydraulic cylinders let the plate back off and return. Up to ~50% of a bar can be worn away per set. [S7]
- Tip speed, not found in a source [E]: primary 25-35 m/s, secondary 30-45 m/s; 3 or 4 bars. Curve [E]: broad, more fines than a cone, cubical, finer with speed and with smaller S2.

Calculated for rotor 1205 mm, 35 m/s, 4 bars [C]: 555 rpm; 37 bars/s; the rotor turns 28 deg per physics step; a stone falling at 4 m/s gets up to 108 mm inside the bar circle; blow energy v^2/2 = 612 J/kg. Bond needs ~890 J/kg (marble) to ~1300 (gneiss) for 300 -> 60 mm, so several blows are needed.

**"Nip" condition:** none. The stone must fall far enough in between two bars. Too fast a rotor or too light a feed and it only skates on top.
**Goes wrong:** blow bars wear fast in hard abrasive rock, broken bar on tramp steel, oversize stopping the rotor, wet fines caking on the plates, rotor imbalance [E].

### Model [P], prototype only half good [T]
Scale 1.9 mm/px (rotor 634 px, S2 50 mm = 26 px).
- **Rotor hub:** KINEMATIC 20-gon with radius R-110 mm, **not** rotating in the solver.
- **Blow bars are not bodies.** A tip moves 154 px per step at 35 m/s and would jump through stones. Each step, take every stone's point nearest the axis; if it is inside R and a bar angle sweeps past it in this step, that is a hit.
- **Hit:** energy uses the true speed, `E = 0.6*m*(v*r/R)^2/2`. The stone's drawn speed uses 45% of it, max ~5200 px/s (~10 m/s), outward and tangential, so it stays under the engine cap.
- **Breakage:** add up blow energy per stone; break when it exceeds `0.6*bondJ(De -> De/2)`, pieces 2-6 by excess. Same on the plates, using the impact event speed scaled back up.
- **Plates:** STATIC convex quads hinged at the top with a spring; back off 60-100 mm on steel.
- **Drive:** flywheel = rotor inertia; subtract blow energy. Slow rotor -> weaker blows -> coarser product -> stall.
- **Drawing:** at 60 fps, 37 bars/s looks like a slowly turning rotor (strobe). Draw a blurred ring and show single bars only below ~150 rpm.

**Prototype result:** 9-11 bodies and ~0.1 ms per step. Going from 25 to 45 m/s raised the share under 60 mm from 45% to 81% (marble), which is the right direction. **But** 8-32 of ~88 stones per run left the crude housing unmeasured, and some large ones went round uncrushed. The housing, a third plate and a guard against leaks need real work.

**Player:** rotor speed, S1 and S2, feed rate, turning/changing bars. **Fun:** most violent of all, instant response to speed, great sound; a gamble between fines and quality.

## 6. Double roll
### Facts
- [S9]: angle of nip from tan B = friction, usually 0.3; reduction about 4:1 at most, better 3:1. Example rolls 22-36 in diameter x 12-16 in face, large mills 36-54 in. Coal crushers run 400-800 ft/min (2.0-4.1 m/s) at the surface. Springs hold one roll and yield to tramp iron; heavy duty 5-8 tons per inch of face. Practical capacity is 1/3 to 1/4 of a full ribbon through the gap. ~50 hp for 50 t/h from 2 in to 1/2 in. Choke feeding gives more fines and can cake sticky ore.
- Typical modern sizes, toothed rolls 0.5-2 m and 50-500 kW [E].

**Nip formula** [C, standard geometry]: `cos(a) = (R + gap/2)/(R + d/2)`, gripped when `tan(a) <= friction`.
| Roll dia. | Gap | Friction | Largest stone gripped |
|---|---|---|---|
| 1000 mm | 50 mm | 0.30 | 96 mm |
| 1500 mm | 50 mm | 0.30 | 118 mm |
| 1000 mm | 50 mm | 0.55 (the jaw plates in this game) | 198 mm |

**Goes wrong:** stones ride on top without being gripped, uneven roll wear, clay caking, spring release giving oversize [E].

### Model [P], prototyped [T]
- Two KINEMATIC 32-gons, constant `w = -+v/R`; 1.5 mm/px, 1 m roll = 667 px, 1.5 m/s = 1000 px/s = 8 px per step, no tunnelling. Teeth are extra convex shapes on the roll, offset half a pitch.
- Spring release: the right roll slides out by `x = clamp((F - Fspring)/k, 0, 80 mm)`.
- **Pitfall found:** the jaw's break rule needs only a closing steel surface and a contact chain. On smooth rolls it also chews stones that should ride on top (up to 200 mm feed was crushed at friction 0.3). A roll version must test the nip angle at the contact first.
- Round rolls need rotating bodies, not `surfaceVel`.

**Player:** gap, roll speed, tooth type, spring pressure. **Fun:** limited; quiet and steady, best in soft schist and soil. Few decisions, and it does not take hard rock in the way the rest of the game does.

## 7. VSI
A rotor on a vertical shaft throws stones outward onto a stone bed; roughly 45-75 m/s, feed under ~50 mm, 100-600 kW [E]. A search returned maker pages that were not opened, so there are no sourced numbers. In side view the rotor is a box and the stones are 5-40 mm: grains, not bodies. **Keep it as a particle animation plus economy.**

## 8. Body count and cost
Node on a shared, busy 2-core server; ms per 120 Hz step, median / 95th percentile. **No phone was measured.** The jaw rows include feeder, grains and loader; the others only bodies and breakage, so compare with care.
| Machine | Bodies | ms/step |
|---|---|---|
| Jaw, smallest | 68 / 99 (+1100 grains) | 2.3 / 10.4 |
| Jaw, PE-900 | 41 / 64 (+680 grains) | 0.9 / 6.3 |
| Cone 1.2 mm/px, choked | 35 / 46 | 0.6-0.8 / 1.4-4.9 |
| HSI | 10 / 17 | 0.1 / 0.3-0.6 |
| Double roll | 14-19 / 21-26 | 0.3-0.4 / 0.9-4.3 |

- The cone breaks ~80 stones per second. Each new stone gets its own texture canvas, so **drawing cost, not physics, is the likely problem** on a phone. Limit breaks per second or draw small stones with shared sprites.
- [P] Run only one machine as full physics at a time. When the player watches the cone, run the jaw as a rate (t/h plus size curve), and the other way round. Two chambers at once would roughly add up.

## 9. Prototype details [T]
Scripts in `/tmp/mech` (temporary, not in any repo); they load `playable/src` read-only. 40 simulated seconds, seed 7, one run per setting, so treat small differences as noise.
Cone, feed 60-170 mm gneiss, kept choked:
| Setting | Stone through the slice | Under CSS |
|---|---|---|
| CSS 20 / 32 / 45 mm | 15.7 / 17.0 / 18.7 kg/s | 50 / 87 / 90% |
| 200 / 300 / 380 rpm | 16.6 / 17.0 / 18.2 | 83 / 87 / 87% |
| Stroke 20 instead of 36 mm | 13.2 | 86% |
| Starved chamber | 9.1 | 81% |

No stone was stuck over 8 s and no jam occurred in any cone run. That also means stalls, bounce and tramp steel are **not** tested, because the assumed force (2.2 MN) was always enough. Roll runs hit the feeder limit (10 stones/s), so they say nothing about capacity.

## 10. Build plan for the cone [P]
1. Put a machine interface under the jaw: `build, drive, nipSurfaces(), gapAt(side,x,y), relief, wear`. The jaw must give the same results as before with the same seed.
2. A separate test page with the cone alone: sliders for CSS, speed, throw, feed; read-outs for t/h, kW, level and size curve. This is what Orjan asks to try before anything enters the game.
3. Add bounce, tramp steel, wear, trip. Then tune the curve and check a real phone.
4. Only then connect it to the existing `kjegle` / `cone1` purchases. Old saves keep their economy.
5. HSI next, reusing the same interface and page.

## Sources
- [S1] Cone brochure 1118-02-11: https://files.pca-cpa.org/pcadocs/bi-c/2.%20Canada/3.%20Exhibits/R-0752.PDF
- [S2] Cone DEM model, University of Nottingham: https://nottingham-repository.worktribe.com/OutputFile/999155
- [S3] Cone test, Chalmers (first ~3/4 of the text read): https://publications.lib.chalmers.se/records/fulltext/164816/164816.pdf
- [S4] Gyratory brochure: https://metso.com/globalassets/product-pages/crushers/stationary-crushers/primary-gyratory-crushers/brochure-superior-crusher-4435-02-22-en-mng.pdf
- [S5] Gyratory 63-89 data sheet: https://prod.flsmidth.com/globalassets/frontify/2024/9/gyratory-crusher-kb63-89-pro_datasheet_digital_en.pdf
- [S6] HSI brochure: https://static.ferreyros.com.pe/fcsaprdferreyros01/2018/10/Brochure-NP.pdf
- [S7] Impact crushers, primary and secondary: https://ucpcdn.thyssenkrupp.com/_binary/UCPthyssenkruppBUCEMpolysius/7ef29b55-6407-4347-8b42-2cff5e3a4705/Impact-Crushers.pdf
- [S8] HSI setting guide: https://www.metso.com/insights/blog/aggregates/np-impact-crusher-optimization/
- [S9] Roll crushers (nearly all of the text read): https://www.911metallurgist.com/equipment/roll-crushers/
