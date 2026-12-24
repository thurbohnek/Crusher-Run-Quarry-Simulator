# Multi-stage crushing plants: what is real, and what to build

Research date: 2026-12-24. For the 2D side-view quarry simulator.

How to read the labels:
- **[S#]** = stated in source # (list at the end). Read through a page-reading tool that summarises, so check a figure in the original before quoting it publicly.
- **[calc]** = my arithmetic from sourced numbers.
- **[GK]** = general engineering knowledge, NOT confirmed by a source read here.
- **[OPINION]** = design judgement.

## 1. Short answer

**Is "coarse crusher on top, finer crusher below, crushing again" realistic? Yes, with one condition.**

- Crushing in stages is how real plants work. One machine can only reduce the rock so much, so hard rock often needs three stages [S1].
- Direct stacking with nothing between is real in at least one machine: the four-roll crusher, where an upper roll pair feeds straight into a lower pair [S3].
- Stacking separate crushers in a building is also real. The source describes secondary and tertiary crushers stacked **with a scalping screen between them**. It is usually cheaper to build than a horizontal layout, but surge and feed control get harder [S4].
- **Jaw discharging directly into a cone with nothing between: I found no source for this.** That is not proof it never happens. The sources recommend a bin and steady feed between the two [S4].

So the condition is: put a small bin and a screen between a jaw and a cone. Only the four-roll machine should drop rock straight from stage to stage.

## 2. How real plants are arranged

### 2.1 Typical chain

| Stage | Machine | Max feed (mm) | Product (mm) | Max t/h | Source |
|---|---|---|---|---|---|
| Primary | Jaw | 1400 | 200-300 | 1600 | S1 |
| Primary | Gyratory (large) | 1500 | 200-300 | over 1200 | S1 |
| Primary, softer rock | Horizontal shaft impactor (HSI) | 1500 | 0-50 | 1800 | S1 |
| Secondary | Cone | 450 | 60-80 | 1200 | S1 |
| Tertiary | Cone | 300 | 0-30 | 1000 | S1 |
| Tertiary / shaping | VSI, two series | 40 / 150 | 0-30 | 600 / 500 | S1 |

These are the top of one manufacturer's range, not typical quarry sizes. Small machines handle much less. An older edition gives 1300 mm for the HSI feed [S2].

Another source gives older mining-style figures [S4]:
- Primary gyratory: opening 750-1500 mm, minimum product about 162 mm.
- Secondary standard cone: feed up to 625 mm, product 19-100 mm.
- Tertiary short-head cone: feed up to 250 mm, product 10-25 mm.

### 2.2 Reduction ratio per stage

| Machine | Ratio | Source |
|---|---|---|
| Jaw | 3-5 | S1 |
| Primary gyratory | 6-8 | S1 |
| HSI | 5-10 | S1 |
| Secondary cone | 3-4 | S1 |
| Tertiary cone | 2-3.5 | S1 |
| VSI, rock on rock | 1-1.5 | S1 |
| VSI, rock on anvil | 1-2.5 | S1 |
| Four-roll, per stage | 4, so 16 for both [calc] | S3 |

- S4 gives 4-6 for the primary breaker in general.
- Harder rock lowers the ratio, so more stages are needed [S1].
- Worked example in the handbook: 400 mm to 16 mm is a ratio of 25. Two stages (3 x 4 = 12) are not enough; three (3 x 3 x 3 = 27) are [S1, S2].
- Softer rock (below Mohs 5) can use two impactors at about 1:10 each [S2].

### 2.3 What sits between the stages, and why

| Between | Why | Source |
|---|---|---|
| Intermediate (surge) bin + feeder | Without it, every irregularity from the primary passes to the next crusher. Cones need near-constant feed | S4 |
| Stockpile or silo | Buffer between stages; also regulates flow to a cone | S1, S2 |
| Grizzly before the primary | Fines go around the primary instead of through it | S4 |
| Vibrating / scalping screen before the cone | Already-small rock bypasses the crusher; leaves space in the chamber | S4 |
| Belt conveyor | Lifts rock to the next machine or screen; joins streams | S4 |
| Magnet and metal detector | Steel breaks HPGR studs. For cones the same precaution is common [GK] | S5 |

Other rules worth simulating:
- Largest rock should be 60-80 % of the crusher opening [S1, S2].
- Plan the load at about 70 % primary, 80 % secondary, 100 % final. The upstream machines keep spare capacity so the last one stays full [S1].
- Capacity falls if feed has over 10 % fines (0-5 mm), or is sticky, wet or segregated [S1].
- Height: a tower needs drop height for each machine, chute, bin and screen, plus maintenance access and a crane [GK]. Belts trade height for ground area [GK].

### 2.4 Evidence on vertical stacking

| Arrangement | Verdict | Basis |
|---|---|---|
| Four-roll: roll pair directly over roll pair | **Confirmed**, one machine | S3 |
| Secondary over tertiary crusher, screen between | **Confirmed**, with a noted drawback (harder feed control) | S4 |
| Jaw over bin over screen over cone | **Plausible combination**, assembled from confirmed parts; no plant with exactly this stack was found | S4 + [OPINION] |
| Jaw straight into a cone | **Not confirmed** | none found |
| Two-stage hammer crusher | Confirmed that rock passes a first then a second stage in one housing. **Not confirmed** that one rotor is above the other | S6 |
| Underground plant: ore pass, crusher, bin, belt or skip | Commonly described [GK]; leads were found but not read | section 8 |
| Mobile / modular plants | Portable secondary plants typically use cones [S1]. Wheels or tracks favour a spread-out layout linked by belts [GK] | S1, [GK] |

## 3. Open and closed circuit

- **Open:** rock passes once and leaves. Simple, but some oversize gets through.
- **Closed:** a screen after the crusher sends oversize back. The last stage is usually closed, with openings of about 10-14 mm in the source's example [S4].
- Closing the circuit improves shape through attrition and re-crushes flaky pieces [S1].
- One fine-crusher example: circulating load below 50 % of new feed with a coarser screen, about 150 % with a finer one [S4].

Formula for the game, with crusher ahead of the screen [calc]:

    p = share of crusher product that passes the screen
    crusher load     = new feed / p
    circulating load = new feed x (1 - p) / p

| p | Load on crusher for 100 t/h new feed | Returned |
|---|---|---|
| 0.80 | 125 t/h | 25 t/h (25 %) |
| 0.60 | 167 t/h | 67 t/h (67 %) |
| 0.40 | 250 t/h | 150 t/h (150 %) |

Lesson for the player: a finer screen gives a better product but can choke the crusher with its own returns.

## 4. Machine sizes

Gaps are left open rather than guessed.

| Machine | Small | Medium | Large | Source |
|---|---|---|---|---|
| Primary gyratory | Not found | 1065 mm opening, 375 kW | 1525 mm opening, 1200 kW | S2 |
| Secondary cone (kW) | 75-90 | 132-250 | 200-315 | S2 |
| Secondary cone (t/h) | Not found | 170-190 at 20 mm setting | 300-350 at 45 mm setting | S2 |
| Short-head / tertiary cone | Not found by model | Not found by model | Up to 1000 t/h | S1 |
| HSI | 200 t/h (low end for primaries) | Not found | 1800-1900 t/h, feed to 1500 mm | S1 |
| VSI | Not found | Not found | 500-600 t/h; rock leaves at up to 90 m/s | S1 |
| Two-stage hammer | 70-90 t/h, 110+90 kW, product 18-48 mm | Not found | Not found | S6, a trade listing: weak source |
| Four-roll | Not found | Example 300 mm (12 in) to 75 mm (3 in) | Up to 4500 "TPH" (probably short tons) | S3 |
| HPGR | 20 t/h, 2 x 50 kW | 0.95 x 0.35 m rolls: 80-100 t/h | Over 2500 t/h, 2 x 3000 kW, 2.8 m rolls | S5 |

- The gyratory "medium" is simply the smaller of the two models found.
- kW for HSI and VSI was not found. Do not show such figures as facts until checked.
- Cross-check for cones: 250 kW at 180 t/h is about 1.4 kWh/t [calc]. This uses installed power, so real use is lower.

**HPGR details [S5]:** gap about 2-2.5 % of roll diameter, so 1 m rolls give 20-25 mm [calc]. Top feed is roughly the gap size. Energy 1.5-2.5 kWh/t. Hence it can never sit straight under a jaw: jaw product is about ten times too coarse [calc].

## 5. How each machine works, and what goes wrong

Unmarked statements in this section are [GK].

### Gyratory
- A cone-shaped mantle swings inside a fixed bowl. Rock is squeezed on one side while it drops on the other, so crushing never pauses.
- Operator: keeps trucks and rock breaker in step; raises or lowers the shaft to set the gap.
- Goes wrong: a boulder bridges the opening; the discharge pocket fills up.

### Cone (standard = coarser, short head = finer)
- Same idea, flatter and faster, with finer product.
- Operator: sets the closed-side gap; keeps the chamber full. Choke feeding is the core rule [S1, S2]. A level sensor can regulate the feeder [S1].
- Tramp steel: hydraulic cylinders let the bowl lift and then clear the chamber [S1].
- Changing liners can move a machine between secondary, tertiary and later duty [S1].
- Goes wrong: half-empty chamber gives flaky product and uneven wear; too many fines pack the chamber; worn liners open the gap.

### Horizontal shaft impactor
- A heavy rotor with blow bars throws rock against hanging aprons. High ratio in one step (5-10) [S1].
- Operator: rotor speed, apron gap, turning or changing blow bars. Some machines can turn the rotor themselves to help the bar change [S1].
- Goes wrong: hard, abrasive rock eats the bars; steel in the feed breaks them; too much dust and fines.

### VSI
- A spinning rotor throws rock outward, at up to 90 m/s [S1], into a bed of rock or steel anvils.
- Mostly shapes the stone and makes sand: ratio is only 1-2.5 [S1].
- Operator: rotor speed; how much rock falls around the rotor instead of through it.
- Goes wrong: worn rotor tips, imbalance and vibration, feed too large.

### Double and four-roll
- Two toothed rolls turn inward, grip the rock and crack it. Low fines [S3].
- Operator: sets the gap hydraulically on both stages, also to compensate for wear [S3].
- Tramp steel: the movable roll springs open, lets it pass, and resets [S3].
- Listed uses are mainly coal, salt, lime, potash and similar [S3]. Not a natural first choice for hard granite [GK].
- Goes wrong: rock too big to be gripped rides on top; teeth wear; wet clay packs between teeth.

### HPGR
- A floating roll is pushed hydraulically towards a fixed roll. The rock is crushed as a bed, rock against rock [S5, GK].
- Must be choke-fed; underfeeding wears the middle of the rolls. Steel breaks the studs [S5].
- Roll life 2000-6000 h in copper and gold ore; a roll change takes under 30 h [S5].

## 6. Fun and readability in cross-section [OPINION]

| Machine | Readable | Fun | Comment |
|---|---|---|---|
| Four-roll | 5 | 5 | Two visible crushing moments, straight down, real |
| HSI | 5 | 5 | Violent, instantly understood; bars wear visibly |
| Cone | 4 | 4 | Best partner to a jaw; mantle swing reads as side-to-side; choke level is a good skill |
| Gyratory | 4 | 3 | Impressive, but too large for early play; a late upgrade |
| VSI | 3 | 4 | Rotor is horizontal, so the side cut hides the throw; needs streaks and sparks |
| HPGR | 4 | 2 | Slow and subtle; needs fine feed; late-game only |

## 7. What to build [OPINION]

### A. Two-stage tower: jaw, bin, screen, cone (build first)

    truck / hopper
        JAW            coarse, about 3-5x
        small BIN      visible level, feeder at the bottom
        SCREEN         small stone falls through, bypasses the cone
        CONE           finer, about 3-4x
        pile / truck

- Fits a portrait screen, falls downward, and answers the owner's idea.
- Player skill: keep the bin between empty and full. Empty = cone starves, flaky stone. Full = jaw must stop.
- Example sizes: 400 mm feed, jaw 4x gives 100 mm, cone 3.5x gives about 29 mm [calc].
- Honest note: it is a compact tower. Many plants spread the same steps out with belts.

### B. Four-roll crusher as one purchasable machine (build second)

    hopper
      (O) (O)          upper rolls, wide gap
      (O) (O)          lower rolls, narrow gap
      pile

- The only fully confirmed "crushes again straight below" machine found. No bin needed.
- Give it soft rock such as limestone, coal or salt. In granite: fast wear or refused feed.
- Two gap sliders and a visible spring-open moment on steel scrap.
- Example: 300 mm to 75 mm to about 19 mm [calc].

### C. Closed circuit as an upgrade to A (build third)

- Add a screen below the cone and a return belt at the screen edge that carries oversize back to the bin.
- Use the formula in section 3. Greedy settings flood the bin.

**Single-machine alternative:** an HSI for soft rock: one step, high ratio, costly blow bars.

**Avoid:** jaw dropping straight into a cone, or an HPGR directly under a jaw.

### Suggested in-game text (no brand names)
- "Two-Stage Tower. Jaw first, cone second. Keep the bin fed."
- "Four-Roll Crusher. Cracks it once, then cracks it again. Best on soft rock."
- "Cone running empty! Fill the chamber for better stone."
- "Steel in the chamber! Rolls opened to let it pass."
- "Return Belt. Oversize goes around again."

## 8. Sources and limits

Read (partly, via the page tool):
- S1: Manufacturer crushing and screening handbook, 7th ed. (about 300,000 of 305,000 characters covered): https://metso.com/globalassets/insights/ebooks/metso-crushing-and-screening-handbook-edition7-en-web.pdf
- S2: Same handbook, 5th ed. (first 100,000 of 470,000 characters only): https://www.ausimm.com/globalassets/insights-and-resources/minerals-processing-toolbox/metso_handbook_fifth_ed.pdf
- S3: Four-roll crusher, manufacturer page: https://mclanahan.com/products/quad-roll-crushers
- S4: Crushing plant flowsheet and layout: https://www.911metallurgist.com/blog/crushing-plant-flowsheet-design-layout/
- S5: HPGR manufacturer paper: https://www.ausimm.com/globalassets/insights-and-resources/minerals-processing-toolbox/polysiushpgr.pdf
- S6: Two-stage hammer crusher, trade listing (weak; its own capacity figures conflict): https://www.made-in-china.com/showroom/f32ca723b5bbb89a/product-detailwFKfYncGXtqo/China-Wide-Range-of-Applications-Double-Stage-Hammer-Crusher-1000-1200-70-90tph-Factory-Supply.html

Found but NOT read (leads only):
- Underground crushing: https://www.metso.com/insights/blog/mining-and-metals/going-underground-jaws-or-primary-gyratory/ and https://www.australianmining.com.au/six-ways-to-take-primary-crushing-underground/
- Portable two-stage plants: https://mekaglobal.com/en/products/crushing-screening-plants/unites-portables/portable-two-stage-plants
- Two-rotor hammer patent: https://patenton.ru/patent/RU2388542C2/en

Limits:
- No standards and no plant photos were examined.
- S1, S3 and S5 are written by sellers of the machines, so benefits may be flattering.
- Still open: HSI and VSI kW, small gyratory data, short-head tables by model, vertical rotor layout in two-stage hammers.
