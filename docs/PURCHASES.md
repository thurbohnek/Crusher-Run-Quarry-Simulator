# What the things in the shop are worth (1.1.2027)

All numbers are for a company on the longer economy (prices × 6). Nothing in the tables has been changed in the game; what should be changed is listed as **proposals** at the end.

How it was measured
- **Books**: 60 days with and without the thing, same seeds, six companies a cell, the best gap every day, all orders that can be made (`test/purchases_pay.js`, the method of `screen_pays_test.js`). An ordinary shift is 330 / 1,000 / 2,300 / 4,200 / 6,500 t for the five jaws. Differences under about 5k a shift are noise.
- **Simulator**: 60 s of a shift with a robot, scaled up, **one or two seeds** only. Differences under about 15 % mean nothing.
- **Reckoned**: from the code, not run.
- Payback = price / what it earns a shift. "–" = it earns nothing that can be measured.

Net of a shift before buying: PE-400 37k · PE-600 130k · PE-900 351k · PE-1200 679k · PE-1500 1.05M (each with the plant a careful company of that size has).

## 1. The items

| Item | Price | What it does in the code | Payback in shifts (PE-400 / 600 / 900 / 1200 / 1500) | Bought by | Verdict |
|---|---|---|---|---|---|
| Early start | 150k | Feeder is loaded at 07:00; ½ h driver pay a day | not measured | 164 | keep |
| Automatic lubrication | 192k | Greases for him. A forgotten day costs 7 % bearing | – for one who remembers | 161 | keep, comfort |
| Frequency converter | 228k | Slider instead of five steps. No tonnes by itself | – | 151 | keep, comfort |
| Floodlights | 288k | Overtime to 19:00 and light. Limits nothing from April to September | reckoned 20 at PE-600, only if he always works overtime | 119 | keep, say the season |
| Water spray | 390k | No fine of 8,000 and −3 reputation on dry, windy days | 185 / 87 / 62 / 199 / – | 106 | keep |
| Scalper | 990k | Soil out of the product, sold as fill | 179 / 50 / 25 / 13 / 8 | 99 | keep |
| Overband magnet | 570k | Saves a claim of 6,000 when steel has **passed** the jaw. Steel comes in 1.6 % of loads | reckoned 500 or more | 95 | **trap: reprice** |
| Detonators | 720k | Rock 8 % smaller, more even, 3 more a tonne | not measured | 90 | keep |
| Screening plant | 2.52M | Sizes instead of a mix | 576 / 186 / 86 / 36 / 22 | 79 | keep |
| Metal detector | 270k | Stops the feeder for steel; saves the toggle plate | reckoned 120 / 55 / 30 / 20 / – | 68 | keep. With hydraulics little is left to save |
| Hydraulic setting | 1.44M / 3.72M / 6.6M | No toggle plate, gap set while running, wear does not open the gap | reckoned over 250 on toggle plates alone | 66 | keep, comfort |
| Breaker | 1.74M | 900 J blows, also while it runs | tonnes, two seeds: PE-400 +88 % and +4 %, PE-600 +8 % and +18 %; PE-900, one seed: +1 %. Too few runs for a payback | 65 | keep |
| Sales office | 1.08M | One more request a day, orders 6 % better | – / 133 / 42 / 35 / 28 | 64 | keep |
| **Second truck** | 2.52M | Haul time × 0.3, haulage cost × 1.85 | **–, a loss of 4–13k a shift**: exactly the same tonnes in the simulator on all jaws tried with a truck that fits | 53 | **trap: text and cost** |
| Wheel loader, stockpile | 2.28M | Spot demand × 1.5 | – / 2284 / 160 / – / 101 | 51 | weak; needed for the rail siding |
| **Dump truck 25 t** | 3.9M | 60 instead of 24 buckets a load | PE-600: – (1,072 against 1,101 t). PE-900: about +80 % tonnes | 48 | right from the PE-900, **trap before it** |
| Tracked chassis | 2.28M / 4.32M / 7.8M | 40 % less haulage cost, choice of bench. The shorter haul never came (see faults) | . / 760 / 860 / 975 / not sold | 42 | **trap: reprice** |
| Cone, first | 8.7M | Coarse stone to chippings | 1344 / 593 / 326 / 54 / 31 | 38 | keep; dear for the first three jaws |
| Heavier breaker | 3.12M | 2,000 J instead of 900 | not measured | 37 | overlaps breaker: see proposals |
| New line with crew | 15.6M | 60 % of your own output more | 1399 / 249 / 66 / 35 / 20 | 37 | keep, the best late purchase |
| Sorting grapple | 3.12M | Blocks sold as armourstone. **Nothing at all with the Normal blast plan** | Normal: –; Coarse: 158 at PE-900, 144 at PE-1200 | 36 | keep, say it needs Coarse |
| Dump truck 40 t | 8.7M | 96 buckets | PE-900: none over the 25 t. PE-1200: 5,257 to 7,628 t. PE-1500: 5,861 to 9,065 t | 29 | right from the PE-1200 |
| Hauler 60 t | 14.4M | 144 buckets | PE-1500: 9,065 to 11,890 t. PE-1200: unclear (one run half, one +48 %) | 20 | keep |
| VSI | 7.5M | 0/4 and 4/8 to sand | 2422 / 419 / 230 / 147 / 89 | 19 | locked now |
| Impact crusher, old | 5.88M | With no cone; the old automatic one | locked | 10 | locked now |
| Cone 250 kW | 21M | × 1.4 capacity, chippings 3 % better | – / 1390 / 387 / 172 / 130 | 25 | keep from the PE-1200 |
| Large screen | 18M | Screened goods 5 % better, cone 15 % more | – / 1071 / 533 / 233 / 159 | 12 | keep from the PE-1200 |
| Washing plant | 21M | Dust to sand | – / 2505 / 675 / 297 / 187 | 11 | keep from the PE-1500 |
| Cone 600 kW | 72M | × 2.8 capacity, chippings 8 % better | – / 1796 / 643 / 489 / 316 | 7 | prestige |
| Rail siding | 39M | Demand × 1.6, six orders | – / – / 661 / 613 / 378 | 12 | prestige |
| Transformer | 18M | Electricity −40 %, lines 75 % | not measured alone | 6 | needed for the 600 kW cone |
| Beta: HSI 200 / 315 / 560 kW | 3.84M / 5.88M / 20.4M | As a cone, more fines | 733 / 304 / 508 / 32 / 23 · 1157 / 239 / 96 / 26 / 15 · – / 404 / 114 / 54 / 35 | beta | **315 kW earns more than the 250 kW cone at a third of the price**: balance before release |

## 2. Wear of the jaw plates
New plates, a whole shift (100 s for the two biggest) in half gneiss, half granite. "A set" = until the most worn tooth row is gone, not turned.

| Jaw | Tonnes a set | Shifts a set | Cost a tonne | Gap opens a shift |
|---|---|---|---|---|
| PE-400 | 3,400 | 10 | 1.8 | 1.6 mm |
| PE-600 | 10,500 | 10–11 | 1.3 | 3.0 mm |
| PE-900 | 25,000 | 11 | 1.2 | 3.4 mm |
| PE-1200 | 33,000 | 8 | 1.7 | 2.7 mm |
| PE-1500 | 78,000 | 12 | 1.2 | 4.6 mm |

Reckoned from the wear formula, pure marble wears about nine times slower, schist 1.6 times slower. Turning the plates gives a set more life; not measured.

**Real sets.** A Swedish contractor's jaw of about the PE-900 to PE-1200 size: 220,000 t on a standard manganese set at 400 t/h, about 550 hours ([Metso](https://www.metso.com/insights/case-studies/aggregates/rasjo-kross-succeeds-with-special-jaws/)). A supplier's guide: 80,000–120,000 t in granite, 500–800 hours on average, 150–200 hours for wear parts in very abrasive rock ([stone-crushers.com](https://stone-crushers.com/article/guide-wear-parts-stone-crushers-lifespan-comparison-manganese-steel-tungsten-carbide)). No good figure was found for limestone, nor for small jaws, nor for millimetres a shift.
The game's 25,000–33,000 t (60–90 hours) is three to eight times too fast in tonnes.

**0/120 that became 0/250**: at the advised 75 mm on a PE-600 there is about 8 mm to go before the top size passes 120 mm. At 3 mm a shift that is under three shifts. So the player was right.

## 3. Any order of purchase
`test/any_order_test.js`: every item first on day 1 (bare and full, as everybody and as beta), then 300 random sequences of buying, selling, swapping, jaw and cone days, saving and loading. No NaN, nothing negative, nothing lost, locked machines refuse, no dead end. About 1 % of the requests (296 of 30,700) are for a stone the plant stopped making after a swap or a new setting; the order list says so.

Bought with the very last money and run at a modest pace, nothing goes bankrupt, but some first purchases leave only 2–11k a shift against 37k: rail siding, 600 kW cone, second truck, 25 t truck, extra line, transformer.
A big jaw first pays from day one if he sets the gap well. With only a tractor the PE-1500 makes 2,268 t a shift against 11,890 with the right truck, and the PE-1200 2,776 against 7,628.
All in one pile on a PE-1500 can lose over 400k in a shift: the output is more shot rock than anyone buys. The Start button's forecast is there to warn of it.

Faults found and fixed
- Requests a new jaw or cone could not make stayed on the desk as if he could take them. They go now, when no jaw he has can make them.
- The opening order on day 1 and 2 always asked for 0/120, which a PE-900 or bigger cannot make. It asks for what the jaw makes. A late opening order cost reputation, though it was never to count; it no longer does.

## 4. Do the loads fit?
Biggest of five loads, tipped on an empty feeder and again, by force, when half is left (AUTO waits longer than that). One seed. Tonnes beside the feeder; they come back with the next truck.

| Jaw | Truck | Load | Beside, empty | Beside, half full | Half gone after |
|---|---|---|---|---|---|
| PE-400 | tractor | 147 t | 0 | **25 t** | 28 s |
| PE-400 | 25 t | 190 t | **33 t** | **68 t** | 41 s |
| PE-600 | tractor | 153 t | 0 | 0 | 19 s |
| PE-600 | 25 t | 384 t | 0 | **43 t** | 25 s |
| PE-900 | tractor / 25 / 40 t | 284 / 753 / 951 t | 0 | 0 | 22 / 23 / 18 s |
| PE-1200 | tractor / 25 / 40 / 60 t | 309 / 690 / 1,256 / 1,904 t | 0 (60 t: 0.2) | 0 | 24 / 21 / 21 / 27 s |
| PE-1500 | tractor / 25 / 40 / 60 t | 320 / 1,022 / 1,159 / 1,754 t | 0 | 0 | 25 / 25 / 22 / 21 s |

No truck froze; the bed waited 2.7 s at most. Nothing went over the edge behind the jaw.
With AUTO on the PE-400 (60 s, three seeds, two for the last): Fine blast plan 1–4 t beside with the tractor, 1–20 t with the 25 t truck. **Normal plan 52–106 t with the tractor, 133–197 t with the 25 t truck**, about a fifth and a third of what was tipped: blocks lie across the mouth and the heap grows over the side.

## 5. How long it takes
The books with an ordinary shift's tonnes, wear, repairs and grants, three companies (`test/progress_test.js`). Day of purchase:

| Player | PE-600 | Screen | PE-900 | Cone | PE-1200 | 250 kW cone | Line | PE-1500 | Longest wait |
|---|---|---|---|---|---|---|---|---|---|
| Careful (1.3 × tonnes, all orders, borrows) | 15 | 35 | 68 | 90 | 127 | 142 | 159 | 177 | 22 |
| Average | 43 | 78 | 128 | 161 | 223 | 255 | 282 | 300 | 33 |
| Sloppy (0.6 × tonnes, a third of the orders, no loan) | 193 | 272 | 372 | 451 | not in 500 | – | – | – | 47 |

So yes: there are waits over 15 shifts. For the average player the worst is after the first cone, on the way to the PE-1200 (about day 161 to 196), and again after it. The sloppy player waits 30 shifts already from day 1. The robot follows one fixed list, so a player who mixes in other small things waits less.

## 6. Why orders are cancelled
Not checked against the players' logs. From the code:
- Buying a machine makes orders impossible. In a test with at most two orders taken, a first cone made 0.6 of them impossible per purchase, a bigger jaw 0.2–0.6, a big cone 0.8. He then has to pay to be rid of them.
- The fee is 10 % of what is undelivered and 4 reputation. Letting the order run out costs 4 % a day for two days, 8 % of the whole order, and 13 reputation. So being honest costs more money than doing nothing.
- 189,000 is 10 % of an order with 1.89 million left. The fee stands on the card before he confirms, but not where he accepts the order. Cancelling is free on the day he took it.

## Proposals for the owner
Nothing here is done, except 1 and 2, which are ready as commits of their own ("PROPOSAL:") and can be left out.

| # | Today | Proposal | Why | For those who play now |
|---|---|---|---|---|
| 1 | A plate set lasts 8–12 shifts in hard rock, the gap opens 1.6–4.6 mm a shift | Twice as long, half as fast, same price a set (`PLATE_K` 2.5 to 1.25) | Section 2. Plate cost saved is under 1 % of the net; sharper plates also give some tonnes, not measured | Plates they have last longer |
| 2 | The tracked chassis says "much shorter haul", but only the cost changes: the code asks for a field no save has | Haul time × 0.55 | The text promises it. No more tonnes with a truck that fits, so it does not change the payback | They get what they paid for |
| 3 | Second truck costs 85 % more haulage and gives no tonnes when the truck fits | Haulage × 1.35, and the text: "Helps when your truck is too small for the jaw" | Section 1. Same tonnes hauled, one more driver | 53 owners save 2–8k a shift |
| 4 | 25 t truck sold as useful from the start; the text says the feeder stays full | A note under PE-900: "Your jaw does not need it yet" | 3.9M, more than the PE-600 costs, for nothing | Nothing lost |
| 5 | Magnet 570k | About 60–90k, and "only steel that has gone through the jaw" | Over 500 shifts to pay back | Loan and resale value of old ones must be kept at the old price |
| 6 | Chassis 2.3–7.8M | About a quarter of that | 760–975 shifts | As 5 |
| 7 | Wheel loader 2.28M | About 1M | 100–2,000 shifts | As 5 |
| 8 | Two breakers, 1.74M and 3.12M | One item with a second step at the difference, about 1.4M | They overlap; the small one is thrown away | Both keep what they have |
| 9 | Grapple gives nothing on the Normal plan and does not say so | A note: "Needs the Coarse or Big holes blast plan" | Section 1 | Text only |
| 10 | Cancelling costs 10 % | 5 %, and free when a machine he has bought since cannot make the stone. Say the fee where he accepts | Section 6 | Cheaper |
| 11 | On the PE-400 the 25 t truck tips a full 190 t | Smaller loads on the PE-400 (about 110 t on the Normal plan), same trucks | Section 4 | Less on the ground, more trips |
| 12 | Waits up to 33 shifts for an average player after the first cone | Something worth 3–6M there, or a cheaper PE-1200 | Section 5 | Faster on; the owner chose a long road |
| 13 | HSI 315 kW: 231k a shift at PE-1200 against 122k for the 250 kW cone | Dearer, or less of it, before it leaves the beta | Section 1 | Beta only |
