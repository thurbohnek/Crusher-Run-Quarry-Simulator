'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   career.js — the company: calendar, weather, products & market,
   orders, costs, maintenance, upgrades, bank. No DOM.
   Prices (per tonne ex. VAT, in the game's internal money unit) follow a typical quarry price list.
   ============================================================ */
const PRODUCTS = {
  spreng: { name: 'Shot rock', spec: 'unscreened', price: 79, demand: 160 },
  k0250: { name: 'Crusher run 0/250', spec: 'D95 ≤ 250 mm', price: 126, demand: 130, top: 250 },
  k0120: { name: 'Crusher run 0/120', spec: 'D95 ≤ 120 mm', price: 126, demand: 150, top: 120 },
  k090: { name: 'Crusher run 0/90', spec: 'D95 ≤ 90 mm', price: 132, demand: 120, top: 90 },
  k063: { name: 'Sub-base 0/63', spec: 'D95 ≤ 63 mm', price: 136, demand: 190, top: 63 },
  f032: { name: 'Base course 0/32', spec: 'screened', price: 136, demand: 210 },
  f3263: { name: 'Aggregate 32/63', spec: 'screened', price: 150, demand: 110 },
  f63120: { name: 'Rock fill 63/120', spec: 'screened', price: 130, demand: 100 },
  // what a screen without a secondary crusher takes out above 120 mm (econ 6). It was sold as shot rock, and screening paid less than one unscreened pile (31.12.2026)
  f120250: { name: 'Rock fill 120/250', spec: 'screened', price: 140, demand: 100 },
  f04: { name: 'Crusher dust 0/4', spec: 'crushed and screened', price: 112, demand: 90 },
  f48: { name: 'Chippings 4/8', spec: 'crushed and screened', price: 199, demand: 55 },
  f816: { name: 'Aggregate 8/16', spec: 'crushed and screened', price: 150, demand: 120 },
  f1632: { name: 'Aggregate 16/32', spec: 'crushed and screened', price: 179, demand: 110 },
  f02: { name: 'Manufactured sand 0/2', spec: 'for concrete, washed', price: 238, demand: 70 },
  fill: { name: 'Fill 0/63 (scalpings)', spec: 'soil, sand and grit', price: 42, demand: 240, cheap: true },
  // econ 6 only: blocks too big for the jaw, sorted out at the face by the grapple (EN 13383 heavy grading)
  armour: { name: 'Armourstone 1–6 t', spec: 'HMB 1000/3000 and 3000/6000, sorted at the face', price: 236, demand: 45, armour: true }
};
const SIEVE = [4, 8, 16, 32, 63, 90, 120, 180, 250, 400, 600, 9999];

// need: what the machine physically cannot do without ('sec' = a cone or an impact crusher, 'T1' = a PE-600 or bigger).
// econ: 6 = only in the longer economy. There are no other locks: the price is the lock (docs/PLANT.md, Career.offer)
const UPGRADES = [
  { id: 'breaker', group: 'Equipment', name: 'Pedestal-mounted hydraulic breaker', price: 290000, desc: 'Fixed boom at the feed opening. Breaks oversize blocks and clears bridging while the crusher runs, with nobody swinging a sledgehammer.' },
  { id: 'breaker2', group: 'Equipment', name: 'Heavier hydraulic breaker (2,000 J)', price: 520000, desc: 'Bigger hammer and longer boom. Needed once the blocks are a metre across.' },
  { id: 'hydro', group: 'Equipment', name: 'Hydraulic setting and overload protection', price: 0, desc: 'Replaces the toggle plate and shims with cylinders. Passes steel and clears overloads automatically, and empties the chamber in seconds. Belongs to this crusher.', need: ['T1'] },
  { id: 'vfd', group: 'Equipment', name: 'Frequency converter for the feeder', price: 19000, was: 38000, desc: 'Variable speed drive on the feeder motors. Replaces the five fixed steps with a slider, so you can set the feed rate to the millimetre per second.' },
  { id: 'early', group: 'Equipment', name: 'Early start for the driver', price: 12500, was: 25000, desc: 'The driver starts at 06:00 and has the feeder and hopper loaded when you arrive. Crushing from the first minute. Costs half an hour extra pay per day.' },
  { id: 'autogrease', group: 'Equipment', name: 'Automatic lubrication system', price: 16000, was: 32000, desc: 'A pump and lines to every bearing. The eccentric bearings get their grease every day without you remembering it. The grease itself still costs.' },
  { id: 'lights', group: 'Equipment', name: 'Floodlight masts', price: 24000, was: 48000, desc: 'Two masts with LED floods over the hopper and the belt. Work in the dark: winter mornings, and overtime after sunset.' },
  { id: 'magnet', group: 'Equipment', name: 'Overband magnet', price: 95000, desc: 'Hangs over the belt under the crusher and lifts off steel that has gone through the jaw, so it does not end up in the delivery. The steel is sold as scrap.', note: (s) => s.tier >= 1 && !s.up.hydro ? 'It sits after the jaw, so it cannot stop steel from snapping the toggle plate. Lift steel out with the chain or the pry bar before the jaw, keep a spare plate in the Workshop, or buy the hydraulic overload protection.' : s.up.hydro ? '' : 'It sits after the jaw, so it cannot stop steel from snapping the toggle plate. Lift steel out with the chain or the pry bar before the jaw, and keep a spare plate in the Workshop.' },
  { id: 'detector', group: 'Equipment', name: 'Metal detector on the feeder', price: 22500, was: 45000, desc: 'A coil around the feeder, before the jaw. When steel comes along it stops the feeder and a lamp flashes: lift the steel out with the chain, and the feeder starts again by itself. This is what saves the toggle plate. Press + on the feeder if you want to let the steel through.' },
  { id: 'loader2', group: 'Equipment', name: 'Dump truck 25 t', price: 650000, desc: 'A dump truck instead of the tractor. Bigger loads, and the feeder stays full.', note: (s) => s.tier === 0 && s.up.loader > 1 ? 'Not in use now: the PE-400 gets the tractor.' : '' },
  { id: 'truck2', group: 'Equipment', name: 'Second truck and driver', price: 420000, desc: 'Two trucks on the haul road: one tips while the other is loading at the bench. The feed never waits for the haul. A bigger crusher needs it. Extra driver and diesel per day.' },
  { id: 'loader3', group: 'Equipment', name: 'Dump truck 40 t', price: 1450000, desc: 'A big dump truck for a big quarry and a big crusher.', note: (s) => Career.topJaw(s) < 2 ? 'You do not have a crusher it works with yet. It needs the PE-900 or bigger.' : s.tier < 2 ? 'It works with the PE-900 and bigger. A smaller crusher gets the smaller truck that suits it.' : '' },
  { id: 'loader4', group: 'Equipment', name: 'Rigid hauler 60 t', price: 2400000, desc: 'A rigid-frame quarry hauler, loaded by a big face shovel: 60 t a load, the only truck that keeps a PE-1500 fed. The bigger shovel also loads bigger blocks: with Big holes up to about 1.8 m. Break them, or sort them out as armourstone.', econ: 6, note: (s) => Career.topJaw(s) < 3 ? 'You do not have a crusher it works with yet. It needs the PE-1200 or the PE-1500.' : s.tier < 3 ? 'It works with the PE-1200 and the PE-1500. A smaller crusher gets the smaller truck that suits it.' : '' },
  { id: 'grapple', group: 'Quarry', name: 'Sorting grapple for armourstone', price: 520000, desc: 'An excavator with a sorting grapple at the face. It picks the blocks too big for your jaw out of each load and stacks them as armourstone 1–6 t for breakwaters and river banks. Blocks you set aside with the chain go to the stack too. Under Workshop you choose how big a block must be to be sorted out.', econ: 6, note: (s) => Sim.blastSpec(s).maxMm <= 750 ? 'Nothing to do now: the truck you use brings no blocks that big.' : '' },
  { id: 'blast', group: 'Quarry', name: 'Electronic detonators and new blast plan', price: 120000, desc: 'More even blasting: fewer oversize blocks, more rock that fits the jaw. Drilling and blasting costs a little more per tonne.' },
  { id: 'scalper', group: 'Quarry', name: 'Scalper (pre-screen under the grizzly)', price: 165000, desc: 'The soil, sand and grit that fall through the grizzly go down a chute to their own pile instead of into your product. Dirty loads no longer spoil the price; the scalpings are sold as cheap fill.' },
  { id: 'mobile', group: 'Quarry', name: 'Tracked chassis (mobile crusher)', price: 0, desc: 'Puts the jaw on crawler tracks so it walks to the face. Much shorter haul, about 40% less haulage cost, and you pick the bench you crush from. Belongs to this crusher.', need: ['T1'] },
  { id: 'dust', group: 'Quarry', name: 'Water spray dust suppression', price: 32500, was: 65000, desc: 'Nozzles over the feed opening and the conveyor. Much less dust, fewer complaints from the neighbours.' },
  { id: 'sales', group: 'Plant', name: 'Sales office', price: 180000, desc: 'A part-time salesperson with a phone and a price list. One more request every day, and customers pay about 6% more. Costs a little per day.' },
  { id: 'stockloader', group: 'Plant', name: 'Wheel loader for the stockpile', price: 380000, desc: 'Loads customers\' trucks straight from the pile and keeps the stock area tidy. You can sell about half as much again at spot price, and the pile never grows over the plant. Driver and diesel cost per day.' },
  { id: 'sikt', group: 'Plant', name: 'Screening plant (3 decks)', price: 210000, was: 420000, desc: 'Screens the product into 0/32, 32/63 and 63/120. Pays better than unscreened.' },
  { id: 'kjegle', group: 'Plant', name: 'Cone crusher (secondary)', price: 1450000, desc: 'Crushes coarse material down to aggregate and chippings: 0/4, 4/8, 8/16 and 16/32. This is where the good prices are. Handles hard, abrasive rock with little wear.', need: ['sikt'] },
  { id: 'hsi', group: 'Plant', name: 'Impact crusher (HSI, secondary)', price: 980000, desc: 'Horizontal shaft impactor instead of a cone: blow bars throw the rock against aprons. Cubical chippings that pay about 7% more and a finer product. Cheap in marble and schist, but the blow bars wear fast in hard gneiss, granite and gabbro.', need: ['sikt'] },
  { id: 'vsi', group: 'Plant', name: 'VSI sand crusher (tertiary)', price: 1250000, desc: 'Vertical shaft impactor: rock-on-rock crushing of the fines into manufactured sand 0/2, the best paid product in the quarry. Takes part of the 0/4 and 4/8.', need: ['sec'] },
  { id: 'line', group: 'Plant', name: 'New crushing line with crew', price: 2600000, desc: 'An extra line deeper in the quarry, with its own operator. Produces about 60% of what you manage yourself.', note: (s) => s.up.lines && s.jaws ? 'It keeps the pace of your biggest crusher, also when you use a smaller one.' : '' },
  // machines with a stone stream of their own (stations.js): a daily income with the crew at them, more when you run them yourself.
  // LINES in Career has the income. Not offered before the machine itself is in the game
  { id: 'mill', group: 'Machines you run', name: 'Hammer mill', price: 250000, desc: 'A small mill with swinging hammers, on its own heap of soft stone. It makes garden gravel and lime for the farms.' },
  { id: 'sizer', group: 'Machines you run', name: 'Twin-shaft sizer', price: 1800000, desc: 'Two slow shafts with big teeth that snap the rock instead of squeezing it. Little dust and few fines, and it does not mind wet, sticky stone.', econ: 6 },
  { id: 'rolls', group: 'Machines you run', name: 'Four-roll crusher', price: 4000000, desc: 'Two pairs of rolls, one above the other. The upper gap breaks the stone, the lower gap sets the size: an even grain with hardly any waste.', econ: 6 },
  { id: 'gyr', group: 'Machines you run', name: 'Gyratory crusher', price: 11000000, desc: 'The giant of the big mines: a cone on a spindle inside a deep bowl, and trucks tip straight into it. It crushes on all sides at once and never stops for air.', econ: 6 },
  // the big plant (24.12.2026): the longer economy only, after the PE-1200. One item per picture in the yard (render.js drawBigPlant)
  { id: 'cone1', group: 'Big plant', name: 'Hydraulic cone crusher, 250 kW', price: 3500000, desc: '40% more capacity, so less rock ends up on the 63/120 pile that nobody buys. Rounder stones: chippings pay 3% more, and flakiness goes down 3. Uses more power, and liners by the tonne: most in hard rock.', econ: 6, need: ['sikt'] },
  { id: 'power', group: 'Big plant', name: 'Transformer station and grid line', price: 3000000, desc: 'High voltage straight from the grid. The extra crushing lines drop their diesel generators and make 75% of what you manage instead of 60%, and electricity costs 40% less. The 600 kW cone needs it.', econ: 6 },
  { id: 'screen2', group: 'Big plant', name: 'Large triple-deck screen with long stackers', price: 3000000, desc: 'A screen twice the size, and long conveyors that build a pile for each size. Clean, sharp sizes: customers pay 5% more for everything that is screened. What is too big goes back round, which gives the cone 15% more capacity.', econ: 6, need: ['sikt'] },
  { id: 'wash', group: 'Big plant', name: 'Washing plant for sand', price: 3500000, desc: 'Washes the cheap crusher dust 0/4 into sand 0/2, the best paid product in the quarry. About 8 of 10 tonnes become sand, the rest is silt. Concrete works buy washed sand, so you can sell three times as much of it.', econ: 6, need: ['sec'] },
  // the impact crusher in three sizes stands in the same place as the cone (CONE_OF: 3, 4 and 5)
  { id: 'hsi1', group: 'Plant', name: 'Impact crusher, 200 kW', price: 640000, desc: 'Four bars on a fast rotor throw the stone against two aprons. Cheaper than a cone, and it breaks more to a pass: cubical chippings and a lot of fines. The bars and the liners wear fast, most in hard rock, and steel can break a bar.', need: ['sikt'] },
  { id: 'hsi2', group: 'Plant', name: 'Impact crusher, 315 kW', price: 1900000, desc: 'The same machine with a rotor of 1.2 m, for more and bigger stone. It takes everything the jaw leaves.', need: ['sikt'] },
  { id: 'hsi3', group: 'Big plant', name: 'Impact crusher, 560 kW', price: 5200000, desc: 'A rotor of 1.4 m and more than twice the capacity of the smallest one. It needs a bigger jaw in front of it to have enough to do.', need: ['sikt'] },
  // two machines for finer stone, in the same place again (CONE_OF: 6 and 7; docs/FINE.md)
  { id: 'mill1', group: 'Plant', name: 'Hammer mill, 250 kW', price: 480000, desc: 'Swinging hammers beat the stone through a grate, so one pass makes it fine: a lot of 0/4, 4/8 and 8/16. The cheapest crusher after the jaw, and a good partner for a washing plant or a sand crusher. The hammers wear fast, most in hard rock, and steel breaks them. It is run on stone you have made with the jaw.', need: ['sikt'] },
  { id: 'rolls1', group: 'Plant', name: 'Four-roll crusher, 220 kW', price: 1100000, desc: 'Two pairs of rolls squeeze the stone once each: an even grain, mostly 8/16 and 16/32, and little dust. The rolls wear slowly. Hard rock pushes them apart, and then it comes out coarser. It is run on stone you have made with the jaw.', need: ['sikt'] },
  { id: 'cone2', group: 'Big plant', name: 'Large hydraulic cone crusher, 600 kW', price: 12000000, desc: 'The biggest cone in the catalogue, with automatic setting. Twice the capacity of the 250 kW cone, and more of the fine 4/8 that pays best. Chippings pay 8% more, and flakiness goes down 6. It runs on high voltage and fills the large screen, so it needs both.', econ: 6, need: ['sikt', 'power', 'screen2'] },
  { id: 'rail', group: 'Big plant', name: 'Rail siding and loading silo', price: 6500000, desc: 'Your own track, a silo and trains of hopper wagons. The rock reaches customers a long way off: 60% more sold at spot price, one more request every day, about 6% better paid, and room for six orders instead of four.', econ: 6, need: ['stockloader'] }
];
// for sale on its own right now: nothing missing, not owned, in this economy (Career.offer sells it with what it needs)
for (const u of UPGRADES) u.req = (s) => { const o = Career.offer(s, u.id); return o.state === 'buy' && o.parts.length === 1; };
// a grown-up plant on the longer economy
function big(s) { return (s.econ || 1) > 1 && Career.topJaw(s) >= 3; }
// the machines that can be bought and run by the player in this release (docs/CONE-SHIFT.md 1). Stations.OPEN decides when stations.js has it
const isOpen = (id) => (typeof Stations !== 'undefined' && Stations.OPEN || ['cone']).includes(id);
// the impact crushers a player can own and run (hsi1–3): open in the beta, coming soon for everybody else (Stations.beta)
const HSI_IDS = ['hsi1', 'hsi2', 'hsi3'], FINE_IDS = ['mill1', 'rolls1'], fineOpen = () => typeof Stations !== 'undefined' && !!Stations.beta();   // the impact crushers are open to all players from 1.1.2027; the hammer mill, the four-roll, the sizer and the gyratory are still for the beta only
function built(id) { return typeof Stations !== 'undefined' && !!Stations.get(id); }

// ---------- milestones: the first ones teach the game, the later ones mark the way to a real quarry ----------
// check(s, D, f): s = save, D = today's counters (null between shifts), f = flags the UI sets (s.goals.flags)
const GOALS = [
  { id: 'tip1', name: 'Tip the first load', how: 'Tap Tip load. The tractor backs up the ramp and tips shot rock onto the vibrating feeder.', live: true, check: (s, D) => D && D.dumps >= 1, rep: 1 },
  { id: 'crush5', name: 'Crush 5 tonnes', how: 'The feeder shakes the rock into the jaw. Keep the ammeter out of the red.', live: true, check: (s, D) => D && D.tonnes >= 5, rep: 1 },
  { id: 'feed', name: 'Set the feeder speed', how: 'Use − and + under Feeder. Slower when the needle goes red, faster when the jaw runs empty.', live: true, check: (s, D, f) => !!f.feed, rep: 1 },
  { id: 'sledge', name: 'Break a block with the sledgehammer', how: 'Pick Sledge, hold your finger on top of a block in the feed opening, let go to strike. Corners first; it splits once the cracks have grown.', live: true, check: (s, D) => D && (D.splits + D.spalls) >= 1, rep: 2 },
  { id: 'shift1', name: 'Finish your first shift', how: 'Work until 15:00 and read the report: what you made, what it cost.', live: true, check: (s) => s.stats.days >= 1, rep: 2, grant: 15000 },
  { id: 'grease', name: 'Grease the bearings before a shift', how: 'Workshop → Grease. Every day. Dry bearings run hot and wear out.', check: (s, D, f) => !!f.grease || s.up.autogrease, rep: 1 },
  { id: 'order1', name: 'Accept an order', how: 'Orders → tap a request for details and the advised setting, then Accept.', check: (s, D, f) => !!f.order || s.contracts.some(c => !c.opening) || s.stats.ordersDone > 0, rep: 1 },
  { id: 'deliver1', name: 'Deliver a whole order', how: 'Set the CSS the order asks for and keep crushing until it is filled. Late delivery costs 4% a day.', check: (s) => s.stats.ordersDone >= 1, rep: 3, grant: 20000 },
  { id: 'day150', name: 'Deliver 150 t in one day', how: 'Keep the chamber full all day: AUTO feed, the right feeder speed, and clear jams fast.', live: true, check: (s, D) => s.stats.bestDay >= 150 || (D && D.tonnes >= 150), rep: 2 },
  { id: 'spare', name: 'Keep a spare toggle plate in stock', how: 'Workshop → Spare toggle plate. Steel in the jaw snaps it; without a spare the plant stands for hours.', check: (s) => s.spareToggle >= 1 || s.up.hydro, rep: 1 },
  { id: 'plates', name: 'Turn or replace the jaw plates', how: 'Workshop → turn a plate when the bottom teeth are 30–50% worn, replace when both ends are gone.', check: (s, D, f) => !!f.plates, rep: 1 },
  { id: 'upgrade1', name: 'Buy your first upgrade', how: 'In the Shop. Small things first: the frequency converter, early start or automatic lubrication.', check: (s) => (s.stats.upgrades || 0) >= 1, rep: 2 },
  { id: 'week', name: 'Run the quarry for two weeks', how: 'Ten working days without going bust.', check: (s) => s.stats.days >= 10, rep: 2 },
  { id: 'tier1', name: 'Buy the PE-600×900', how: 'In the Shop. Save up, or borrow against the machines in the Bank.', check: (s) => Career.topJaw(s) >= 1, rep: 4 },
  { id: 'sikt', name: 'Install the screening plant', how: 'In the Shop. Screened products pay better and open new orders.', check: (s) => s.up.sikt, rep: 3 },
  { id: 't5000', name: 'Deliver 5,000 tonnes in total', how: 'Keep going.', check: (s) => s.stats.totalT >= 5000, rep: 3 },
  { id: 'tier2', name: 'Buy the PE-900×1200', how: 'A primary crusher for a proper quarry.', check: (s) => Career.topJaw(s) >= 2, rep: 5 },
  { id: 'kjegle', name: 'Install a secondary crusher', how: 'In the Shop: a cone crusher. Chippings and fine aggregate: the best prices.', check: (s) => !!(s.up.kjegle || s.up.hsi), rep: 4 },
  { id: 't50000', name: 'Deliver 50,000 tonnes in total', how: 'Two crushing lines help.', check: (s) => s.stats.totalT >= 50000, rep: 4 },
  { id: 'tier3', name: 'Buy the PE-1200×1500', get how() { const s = Career.goalSave(); return s && (s.econ || 1) > 1 ? 'Metre-sized blocks and 400–800 t/h.' : 'The biggest jaw in the catalogue.'; }, check: (s) => Career.topJaw(s) >= 3, rep: 6 },
  { id: 'lines', name: 'Run three crushing lines', how: 'In the Shop: New crushing line with crew, twice.', check: (s) => s.up.lines >= 2, rep: 5 },
  { id: 'quarry', name: 'A real quarry: 250,000 tonnes', how: 'From a used PE-400 and a tractor to a quarry that supplies the whole region.', check: (s) => s.stats.totalT >= 250000, rep: 6 },
  // the milestone is the first quarry's grand project: its name and story come from the quarry data (Career.QUARRIES)
  { id: 'grand', get name() { return Career.QUARRIES[0].grand.name; }, get how() { const G = Career.QUARRIES[0].grand; return `With ${(Career.ek(Career.goalSave()) > 1) ? 'a PE-1200×1500 or bigger' : 'the biggest jaw'} and ${fmt.n(Career.grandT(Career.goalSave()))} t behind you, ${G.cust} asks for three lots of aggregate for ${G.what}. Deliver all three.`; }, check: (s) => !!(s.grand && s.grand.state === 'done') && !(s.estate && s.quarry), rep: 10, final: true },
  // the longer economy (econ 6) only: never counted or shown for a company on the old economy (Career.goalsOf)
  { id: 'tier4', only: (s) => (s.econ || 1) > 1, name: 'Buy the PE-1500×2000', how: 'The biggest jaw in the catalogue: 400 kW and blocks up to 1.3 m. It needs a 60 t hauler to stay fed.', check: (s) => Career.topJaw(s) >= 4, rep: 5 },
  { id: 'armour1', only: (s) => (s.econ || 1) > 1, name: 'Deliver 500 t of armourstone', how: 'Quarry → Sorting grapple. Sort the big blocks out at the face and sell them to the harbour and river works.', check: (s) => (s.stats.armourT || 0) >= 500, rep: 4 },
  { id: 'cone2', only: (s) => (s.econ || 1) > 1, name: 'Install the 600 kW cone', how: 'In the Shop. It needs the transformer station and the large screen too.', check: (s) => (s.up.cone || 0) === 2 || !!(s.up.cones && s.up.cones[2]), rep: 4 },
  { id: 'quarry2', only: (s) => (s.econ || 1) > 1, name: 'Own two quarries', how: 'Quarries → buy a second one. A manager runs the first while you build up the new one.', check: (s) => Career.ownCount(s) >= 2, rep: 5 },
  { id: 'quarry4', only: (s) => (s.econ || 1) > 1, name: 'Own all four quarries', how: 'Four quarries, four kinds of rock, one company.', check: (s) => Career.ownCount(s) >= 4, rep: 8 },
  { id: 'grand2', only: (s) => !!s.grand2, get name() { const s = Career.goalSave(); return 'Grand Project II' + (s ? ': ' + Career.grandInfo(s).name : ''); }, get how() { const s = Career.goalSave(); return `At ${fmt.n(s && s.grand2 ? s.grand2.target : 2000000)} t delivered in total, the next grand project comes to your quarry: three big lots at a premium.`; }, check: (s) => !!(s.grand2 && s.grand2.done), rep: 8 }
];

const Career = (() => {
  const VERSION = 5;
  const KEY = 'rc_save_v5';
  const START = Date.UTC(2027, 3, 5);   // Monday 5 April 2027
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function newGame(company) {
    return {
      v: VERSION, econ: ECON_NEW, cut: 1, company: company || 'Rockside Ltd', day: 1, money: 140000, loan: 0, rep: 40, seed: (Math.random() * 1e9) | 0,
      tier: 0, css: 70, plates0: 0.34, wearM: null, wearF: null, turnedM: false, turnedF: false,
      up: { breaker: 0, hydro: false, magnet: false, vfd: false, early: false, autogrease: false, lights: false, sales: false, stockloader: false, sikt: false, kjegle: false, loader: 0, blast: false, dust: false, lines: 0, truck2: false, scalper: false, mobile: false, hsi: false, vsi: false },
      blastPlan: 'normal', strip: false, bench: 'mixed',
      spareToggle: 0, guard: 1, bearing: 0.92, vbelt: 0.8, greased: false, lastGrease: 0,
      stock: {}, contracts: [], offers: [], offersDay: 0,
      stats: { totalT: 0, totalKr: 0, bestDay: 0, days: 0, crushes: 0, blows: 0, ordersDone: 0, ordersLate: 0, upgrades: 0, splits: 0 },
      goals: { done: {}, flags: {} }, autoFeed: false, hiMn: false,
      hist: [], neg: 0, over: false, tut: {}, sound: true, speed: 1, feedLv: 3, prodAvg: 0
    };
  }
  // ---------- saving ----------
  // Two copies next to the save, both only on this device (game.js keeps them out of the cloud backup):
  // - BAK: a save that exists but can't be read (corrupt, from a newer version, wrong shape) is copied here before
  //   anything can overwrite it. The first one is kept: a later unreadable save never pushes it out.
  // - PREV: once a day (the first store after the day moves on) the save as it was is copied here; if the save
  //   itself can't be read, this copy is loaded instead (game.js says so with a toast).
  // A write that fails (quota, private mode) is reported once to game.js through onFail; nothing ever throws.
  const BAK = KEY + '.bak', PREV = KEY + '.prev';
  let failFn = null, lastTag = null;   // lastTag: day and seed of what is in KEY now, as far as this session knows
  const loadInfo = {};                 // what load() found: lost (unreadable save), kept (it is in BAK), prevDay (PREV loaded)
  function onFail(fn) { failFn = fn; }
  function failed(e) { try { if (failFn) failFn(e); } catch (x) { /* ignore */ } }
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  function fromRaw(raw) {
    let s = null; try { s = JSON.parse(raw); } catch (e) { return null; }
    if (!obj(s) || !(s.v >= 1 && s.v <= VERSION)) return null;
    // the fields the game reads without a check: a save that has them must have them in the right shape
    for (const k of ['day', 'money', 'loan', 'rep', 'seed', 'tier']) if (k in s && !Number.isFinite(s[k])) return null;
    if ('day' in s && !(s.day >= 1)) return null;
    if ('tier' in s && !TIERS[s.tier]) return null;
    if ('company' in s && typeof s.company !== 'string') return null;
    for (const k of ['contracts', 'offers', 'hist']) if (k in s && !Array.isArray(s[k])) return null;
    for (const k of ['stock', 'up', 'stats', 'goals', 'tut']) if (k in s && s[k] !== null && !obj(s[k])) return null;
    if ('stock' in s && !obj(s.stock)) return null;
    const d = newGame(s.company); const out = Object.assign(d, s); out.up = Object.assign(newGame().up, s.up || {}); out.stats = Object.assign(newGame().stats, s.stats || {}); out.tut = s.tut || {}; out.goals = Object.assign({ done: {}, flags: {} }, s.goals || {});
    if (!obj(out.goals.done) || !obj(out.goals.flags)) return null;
    if (!('econ' in s)) out.econ = 1;   // a company started before the longer economy keeps its prices and goals
    unpack(out);
    if (!healEstate(out)) return null;
    healSta(out); healCone(out); healJaws(out); healCones(out); out.cut = s.cut; healCut(out);
    out.loan = Math.max(0, Math.round(out.loan || 0));   // loans are in whole units (older saves could hold a fraction)
    // a setting that is no setting (the button on an armourstone order could save null): the middle of this crusher's range
    { const [lo, hi] = TIERS[out.tier].css; if (!Number.isFinite(out.css) || out.css <= 0) out.css = Math.round((lo + hi) / 2 / 5) * 5; else out.css = clamp(out.css, lo, hi); }
    return out;
  }
  // The gyratory and the sizer are one more jaw while the game runs (TIERS[4.5], TIERS[2.5]), but not in the stored save: a version of the game from before them would call
  // it unreadable. Stored, he has the biggest of his jaws in use, and s.prim holds the rest: { at: the one in use, own: { id: its things }, day, back }. Such a version leaves s.prim alone
  function pack(x) {
    let y = x; const E = x.estate; if (obj(E) && obj(E.parked)) { const P = {}; let n = 0; for (const i in E.parked) { P[i] = pack(E.parked[i]); if (P[i] !== E.parked[i]) n++; } if (n) y = Object.assign({}, x, { estate: Object.assign({}, E, { parked: P }) }); }
    if (!isPrim(x.tier) && !Object.keys(x.jaws || {}).some(isPrim)) return y;
    y = Object.assign({}, y, { up: Object.assign({}, x.up), jaws: Object.assign({}, x.jaws), offers: x.offers.slice() }); const Q = { own: {}, day: x.day };
    if (isPrim(x.tier)) { Q.at = x.tier; const id = spareJaw(y), j = y.jaws[id] || { css: 70, plates0: 0.34, bearing: 0.92, vbelt: 0.8, guard: 1, spareToggle: 0 }; Q.back = { id, since: j.since, offDay: j.offDay, offers: j.offers }; stowJaw(y); delete y.jaws[id]; y.tier = id; wearJaw(y, j); }
    for (const k in y.jaws) if (isPrim(k)) { Q.own[k] = y.jaws[k]; delete y.jaws[k]; }
    if (!Object.keys(y.jaws).length) delete y.jaws; y.prim = Q; return y;
  }
  function unpack(x) {
    const E = x.estate; if (obj(E) && obj(E.parked)) for (const i in E.parked) if (obj(E.parked[i])) unpack(E.parked[i]);
    const Q = x.prim; if (Q === undefined) return; delete x.prim; if (!obj(Q) || !obj(Q.own) || !obj(x.up)) return; const J = Object.assign({}, obj(x.jaws) ? x.jaws : {}); let n = 0;
    for (const k in Q.own) if (isPrim(k) && obj(Q.own[k])) { J[k] = Q.own[k]; n++; } if (!n) return; x.jaws = J;
    if (isPrim(Q.at) && J[Q.at]) { const j = J[Q.at], b = Q.back; if (!Array.isArray(x.offers)) x.offers = []; stowJaw(x); delete x.jaws[Q.at]; if (obj(b) && b.id === x.tier && Q.day === x.day) for (const k of ['since', 'offDay', 'offers']) if (b[k] === undefined) delete x.jaws[x.tier][k]; else x.jaws[x.tier][k] = b[k]; x.tier = Q.at; wearJaw(x, j); }
  }
  // the biggest of the five jaws he has besides the one in use. There is always one: it cannot be sold while a gyratory or a sizer is in use (jawKept)
  const spareJaw = (s) => Math.max(0, ...Object.keys(s.jaws || {}).filter(k => !isPrim(k)).map(Number)), prim = (s) => (TIERS[s.tier] || {}).prim || '', PRIM_T = { sizer: 2.5, gyr: 4.5 };
  // s.jaws: the jaw crushers he owns besides the one in use, { size: its own things }. Only there when there are any
  const JAW = ['css', 'gap0', 'plates0', 'wearM', 'wearF', 'turnedM', 'turnedF', 'hiMn', 'spareToggle', 'guard', 'bearing', 'vbelt', 'blastPlan', 'prodAvg', 'lastHist', 'lastCss', 'feedLv', 'feedMm', 'lastMain', 'carryT', 'carryS', 'greased', 'lastGrease', 'bench'];   // (its own blast plan and feed as well, what it makes in a shift, the rock left on its feeder, its grease)
  // besides these: since (the day it was put away), offers and offDay (the requests that came for a crusher of this size that day)
  function healJaws(x) {
    if (x.jaws === undefined) return; if (!obj(x.jaws)) { delete x.jaws; return; } const o = {};
    for (const k in x.jaws) { const T = /^\d(\.5)?$/.test(k) && TIERS[+k], j = x.jaws[k]; if (!T || +k === x.tier || !obj(j)) continue;
      const q = o[k] = { hydro: !!j.hydro || !!T.hydroStd, mobile: !!j.mobile }; for (const f of JAW) q[f] = j[f];
      q.css = Number.isFinite(j.css) ? clamp(j.css, T.css[0], T.css[1]) : Math.round((T.css[0] + T.css[1]) / 2 / 5) * 5; for (const f of ['plates0', 'spareToggle']) if (!(q[f] >= 0)) q[f] = 0; for (const f of ['guard', 'bearing', 'vbelt']) if (!(q[f] >= 0 && q[f] <= 1)) q[f] = 1;
      for (const f of ['wearM', 'wearF']) if (!Array.isArray(q[f]) || !q[f].every(Number.isFinite)) q[f] = null; for (const f of ['turnedM', 'turnedF', 'hiMn']) q[f] = !!q[f];
      if (!['fine', 'normal', 'coarse', 'xcoarse'].includes(q.blastPlan)) q.blastPlan = 'normal'; if (!(q.prodAvg >= 0)) q.prodAvg = 0; if (!Array.isArray(q.lastHist) || !q.lastHist.every(Number.isFinite) || !(q.lastCss > 0)) { delete q.lastHist; delete q.lastCss; } for (const f of ['feedLv', 'feedMm']) if (!(q[f] >= 0)) delete q[f];
      if (!PRODUCTS[q.lastMain]) delete q.lastMain; if (!(q.carryT > 0)) delete q.carryT; if (!q.carryT || !Array.isArray(q.carryS)) delete q.carryS; q.greased = !!q.greased; if (!Number.isFinite(q.lastGrease)) delete q.lastGrease; if (!['soft', 'mixed', 'hard'].includes(q.bench)) q.bench = 'mixed'; if (j.since >= 1) q.since = j.since;
      if (j.offDay >= 1 && Array.isArray(j.offers) && j.offers.every(f => obj(f) && PRODUCTS[f.key] && f.t > 0 && f.price > 0 && f.days >= 0)) { q.offDay = j.offDay; q.offers = j.offers; } }
    if (Object.keys(o).length) x.jaws = o; else delete x.jaws;
  }
  // up.cones: the cones he owns besides the one in use (up.cone), { size: { kit, set } } with the parts missing on it and its own settings and wear.
  // Always there with a cone. A save from before there could be several: a bigger one took the place of the smaller for nothing, so those he paid for are his again
  function healCones(x) {
    const u = x.up; if (!u.kjegle) { delete u.cones; return; } const o = {}, cur = clamp(u.cone || 0, 0, 7), sk = Array.isArray(u.skip) ? u.skip : [];
    if (!obj(u.cones)) { for (let i = 0; i < Math.min(cur, 2); i++) if (!sk.includes(CONE_OF[i])) o[i] = {}; }
    else for (const k in u.cones) { const c = u.cones[k]; if (!/^[0-7]$/.test(k) || +k === cur || !obj(c)) continue; o[k] = {}; if (obj(c.kit)) o[k].kit = c.kit; if (obj(c.set) && JSON.stringify(c.set).length < 2000) o[k].set = c.set; }
    u.cones = o; setSkip(u, sk.filter(x => !CONE_OF.includes(x)));
  }
  // s.sta: the machines the player has run himself (stations.js): { set: { id: what the machine wants to remember }, seen: { id: 1 } }.
  // Only there when one has been opened. Whatever is damaged is dropped: a bad setting never makes a save unreadable
  function healSta(x) {
    if (x.sta === undefined) return;
    if (!obj(x.sta)) { delete x.sta; return; }
    const set = {}, seen = {};
    if (obj(x.sta.set)) for (const k in x.sta.set) { const v = x.sta.set[k]; if (/^\w{1,12}$/.test(k) && obj(v) && JSON.stringify(v).length < 2000) set[k] = v; }
    if (obj(x.sta.seen)) for (const k in x.sta.seen) if (/^\w{1,12}$/.test(k) && x.sta.seen[k]) seen[k] = 1;
    const last = x.sta.last; x.sta = { set, seen }; if (typeof last === 'string' && /^\w{1,12}$/.test(last)) x.sta.last = last;   // last: the machine he ran last, made ready first
  }
  // ---------- one machine a shift: the jaw or the cone (docs/CONE-SHIFT.md) ----------
  // All optional: at 'cone' (missing = the jaw), coarse 'crew' | 'save' | 'sell' (what a jaw shift does with the coarse stone; missing = see coarseMode),
  // pile (the pile he picked for the cone), coneRun { size, t, hist } (what his own cone shifts give). A damaged one is dropped
  function healCone(x) {
    if (x.at !== undefined && x.at !== 'cone') delete x.at; if (x.coarse !== undefined && !['crew', 'save', 'sell'].includes(x.coarse)) delete x.coarse; if (x.pile !== undefined && !PILE[x.pile]) delete x.pile;
    if (x.bypass !== undefined && x.bypass !== true) delete x.bypass;
    const c = x.coneRun; if (c !== undefined && !(obj(c) && c.t > 0 && Number.isFinite(c.t) && Array.isArray(c.hist) && c.hist.length === 7 && c.hist.every(v => v >= 0 && Number.isFinite(v)))) delete x.coneRun;
  }
  const PILE = { f3263: { mm: [32, 63], size: 0 }, f63120: { mm: [63, 120], size: 1 }, spreng: { mm: [120, 216], size: 2 } }, CONE_T = [1050, 2700, 7000, 800, 1400, 2900, 620, 700], CONE_FIT = [0, 1, 2, 1, 2, 2, 1, 1], kindOf = (i) => i > 6 ? 'rolls' : i > 5 ? 'mill' : i > 2 ? 'hsi' : 'cone', secKind = (s) => kindOf(s.up.kjegle ? s.up.cone || 0 : 0), isHsi = (s) => !!s.up.kjegle && secKind(s) === 'hsi', secName = (s) => ({ cone: 'cone', hsi: 'impact crusher', mill: 'hammer mill', rolls: 'four-roll crusher' })[secKind(s)];   // size: the smallest cone it fits; CONE_T: a careful guess of a cone shift, tonnes
  // ---------- past the screens (a player, 31.12.2026: "a button to just use the jaw crusher after you got it all, so you can produce 0-250 again") ----------
  // s.bypass true (missing = through the screens): on his days at the jaw nothing is screened and nothing goes to the secondary; all of it lies in one pile, sold by its top size.
  // His choice in the office, kept in the save and per quarry. A day at the cone does not go by it. The same company screening again: screened(s); as it must run to make a product: runAs(s, key)
  const past = (s) => !!(s && s.bypass && s.up && s.up.sikt), screened = (s) => past(s) ? Object.assign({}, s, { bypass: undefined }) : s;
  const runAs = (s, key) => !s.up.sikt ? s : ALLIN.includes(key) ? past(s) ? s : Object.assign({}, s, { bypass: true }) : SCREENED.includes(key) ? screened(s) : s;
  function setPast(s, on) { if (on) { s.bypass = true; delete s.at; } else delete s.bypass; }
  const coneSize = (s) => s.up.kjegle ? clamp(s.up.cone || 0, 0, 7) : -1, coneFit = (s) => s.up.kjegle ? CONE_FIT[coneSize(s)] : -1, hasCone = (s) => !!(s && s.up && s.up.kjegle && s.up.sikt);
  // what a jaw shift does with the coarse stone. The crew needs the feed control; who bought the cone before he could run it himself has the whole kit, so for him nothing changes
  function coarseMode(s) { if (!hasCone(s)) return 'crew'; const crew = kitOf(s, 'cone').auto; return s.coarse === 'crew' ? crew ? 'crew' : 'save' : s.coarse || (crew ? 'crew' : 'save'); }
  // the stone that waits for the cone: [{ key, t, fits, need: the size of cone it takes }]
  // the texts say cone; with an impact crusher in its place they say impact crusher (each of them stands in src/lang as well)
  const said = (s, t) => isHsi(s) && t ? t.replace(/Choose Cone\b/, 'Choose Impact').replace(/\bcone crusher\b|\bcone\b/g, 'impact crusher').replace(/\bCone\b/g, 'Impact crusher') : t;
  // In the beta the impact crusher never runs out of stone, so it can be tested without a jaw shift first (Ørjan 31.12). The stock itself is not touched: there is nothing extra to sell. It goes by the beta channel: it must never follow the machine out to all players
  const testStone = (s, key) => coneSize(s) > 2 && typeof Stations !== 'undefined' && !!Stations.beta() && PILE[key].size <= coneFit(s) ? 3 * CONE_T[coneSize(s)] : 0;
  function piles(s) { return Object.keys(PILE).map(key => ({ key, t: Math.max(testStone(s, key), +s.stock[key] || 0), fits: PILE[key].size <= coneFit(s), need: PILE[key].size })); }
  const MIN_PILE = 20;   // tonnes: less is not worth a load
  function pilesFor(s) { const P = piles(s).filter(p => p.fits && p.t >= MIN_PILE).sort((a, b) => (b.key === s.pile) - (a.key === s.pile) || b.t - a.t); return P; }   // in the order he uses them
  // why he cannot run the cone today, or ''
  function coneNo(s) {
    if (!hasCone(s)) return 'You have no cone crusher.'; if (pilesFor(s).length) return '';
    const big = piles(s).filter(p => !p.fits && p.t >= MIN_PILE)[0]; if (coneSize(s) > 5) return big ? 'The stone you have is too coarse for this machine. Close the jaw a little: it takes 32/63 and 63/120.' : 'Run the jaw first: this machine crushes stone you have made.';
    return said(s, big ? `The stone you have is too coarse for this cone. Close the jaw a little, or get a bigger cone.` : 'Run the jaw first: the cone crushes stone you have made.');
  }
  const machineToday = (s) => s.at === 'cone' && !coneNo(s) ? 'cone' : 'jaw';
  // chippings on to the sand crusher and the washing plant: the same for the crew's day and his own
  function fineEnd(s, f04, f48, D, add) {
    let vsiT = 0;
    if (s.up.vsi) { const cap3 = byJaw([90, 180, 420, 800, 1100], topJaw(s)), take = Math.min(cap3, f04 * 0.55 + f48 * 0.35) * kitRun(s, 'vsi', D), k = take / Math.max(1e-9, f04 * 0.55 + f48 * 0.35); add('f02', vsiT = take * 0.96); f04 -= f04 * 0.55 * k; f48 -= f48 * 0.35 * k; add('f04', take * 0.04); }
    if (s.up.wash) { const take = Math.min(byJaw([100, 200, 500, 1300, 1900], topJaw(s)), f04 * 0.85); add('f02', take * WASH_YIELD); f04 -= take; }   // the rest is silt for the settling pond
    add('f04', f04); add('f48', f48); return vsiT;
  }
  // what a cone shift has made. D.hist: tonnes under 4, 8, 16, 32, 63, 120 mm and over, weighed by the machine itself
  function coneMade(s, D) {
    const out = {}, add = (k, t) => { if (t > 0.01) out[k] = (out[k] || 0) + t; }, H = Array.from(D.hist || []).map(v => v > 0 ? v : 0); while (H.length < 7) H.push(0);
    const v = fineEnd(s, H[0], H[1], D, add); add('f816', H[2]); add('f1632', H[3]); add('f3263', H[4]); add('f63120', H[5]); add('spreng', H.slice(6).reduce((a, b) => a + b, 0));
    Object.defineProperty(out, '_sec', { value: 0, enumerable: false }); Object.defineProperty(out, '_vsi', { value: v, enumerable: false }); return out;
  }
  const made = (s, D) => D && D.at === 'cone' ? coneMade(s, D) : classify(s, D.hist, D.tonnes, D);
  // the stock as it is while a cone shift eats of it
  function stockNow(s, D) { const st = Object.assign({}, s.stock); if (D && D.at === 'cone' && obj(D.fed)) for (const k in D.fed) if (st[k]) st[k] = Math.max(0, st[k] - (+D.fed[k] || 0)); return st; }
  // a cone shift to expect: { t, fed, prod }. cap: at most so many tonnes (default: what lies there)
  function coneT(s) { const c = s.coneRun; return c && c.size === coneSize(s) ? c.t : CONE_T[Math.max(0, coneSize(s))]; }
  function coneDay(s, cap) {
    const c = s.coneRun, z = Math.max(0, coneSize(s)), sp = CONE_SPLIT[z], h = c && c.size === z ? c.hist : z > 5 ? FINE_HIST[z - 6] : z > 2 ? [0.24, 0.16, 0.22, 0.25, 0.13, 0, 0] : [sp[0], sp[1], sp[2], sp[3], 0.1, 0, 0].map((v, i) => i < 4 ? v * 0.9 : v), W = h.reduce((a, b) => a + b, 0) || 1;
    const fed = {}; let left = Math.min(coneT(s), cap === undefined ? Infinity : cap), t = 0; for (const p of pilesFor(s)) { const q = Math.min(p.t, left); if (q > 0) { fed[p.key] = q; left -= q; t += q; } } if (cap !== undefined && cap !== Infinity) t = Math.min(coneT(s), cap);
    const D = { at: 'cone', tonnes: t, fed, hist: h.map(v => v / W * t) }; return { t, fed, D, prod: coneMade(s, D) };
  }
  const CONE_KEYS = ['f02', 'f04', 'f48', 'f816', 'f1632'], viaCone = (s, key) => hasCone(s) && coarseMode(s) !== 'crew' && CONE_KEYS.includes(key) && (key !== 'f02' || !!(s.up.vsi || s.up.wash));
  // jaw and cone shifts in turn, as he must when he saves the stone: what one shift gives on average
  function mixed(s, t = paceT(s)) {
    const J = outlook(s, s.css, t); if (coarseMode(s) !== 'save' || past(s)) return J;
    const fit = Object.keys(PILE).filter(k => PILE[k].size <= coneFit(s)), C = fit.reduce((a, k) => a + (J[k] || 0), 0), E = coneT(s); if (C < 1) return J;
    const wj = E / (C + E), wc = C / (C + E), K = coneDay(s, E).prod, out = {}; for (const k in J) out[k] = J[k] * wj; for (const k in K) out[k] = (out[k] || 0) + K[k] * wc; return out;
  }
  const ECON_NEW = 6;
  function load() {
    for (const k in loadInfo) delete loadInfo[k];
    lastTag = null;
    const raw = lsGet(KEY);
    if (raw === null) return null;
    const s = fromRaw(raw);
    if (s) {
      lastTag = s.day + '|' + s.seed;
      const p = lsGet(PREV), q = p !== null && fromRaw(p); if (p !== null && (!q || q.seed !== s.seed)) lsDel(PREV);   // only a copy of this company is a backup of it
      return s;
    }
    loadInfo.lost = true;
    const bak = lsGet(BAK);
    loadInfo.kept = bak === raw || (bak === null && lsSet(BAK, raw));
    const p = fromRaw(lsGet(PREV));
    if (p) loadInfo.prevDay = p.day;
    return p;
  }
  function store(s) {
    if (!s) return false;
    let json;
    try { if (!s.over) s.lastSeen = seenNow(s.lastSeen, Date.now()); json = JSON.stringify(pack(s)); } catch (e) { return false; }   // lastSeen: for the production while away
    const tag = s.day + '|' + s.seed;
    // the day has moved on (same company): what is in KEY now becomes the rolling backup
    let old = null;
    if (lastTag && lastTag !== tag) {
      if (lastTag.split('|')[1] !== String(s.seed)) lsDel(PREV);   // a new company: the old one's backup goes
      else { old = lsGet(KEY); if (!fromRaw(old)) old = null; }
    }
    let ok = lsSet(KEY, json);
    if (!ok && lsGet(PREV) !== null) { lsDel(PREV); ok = lsSet(KEY, json); }   // storage full: the save matters more than its backup
    if (!ok) { failed('save'); return false; }
    lastTag = tag;
    if (old) lsSet(PREV, old);   // a failed backup keeps the older one
    return true;
  }
  // lastSeen never moves back: with the phone's clock turned back (and then forward again) the hours already paid
  // out would be paid again. A stamp more than two days ahead is taken as a clock that was simply wrong.
  function seenNow(last, now) { last = +last || 0; return last > now && last - now < 2 * 86400000 ? last : now; }
  function wipe() { lsDel(KEY); lsDel(PREV); lsDel(SHIFT_KEY); lastTag = null; }   // BAK stays: it is another, unreadable save, not this company
  // A shift lives in memory until it ends (game.js endShift). So that closing the app mid-shift doesn't throw it away,
  // game.js keeps the shift's tally so far here (a checkpoint, same rc_ prefix as the save, so the cloud backup carries
  // both together). It belongs to one day of one company (day + seed) and is used once: settling or replaying the day
  // stores the save first and then clears it, and a checkpoint that doesn't match the save is thrown away.
  const SHIFT_KEY = 'rc_shift';
  function storeShift(s, cp) { let json; try { json = JSON.stringify(Object.assign({ v: 1, day: s.day, seed: s.seed, jaw: s.tier, past: past(s) }, cp)); } catch (e) { return false; } if (lsSet(SHIFT_KEY, json)) return true; failed('shift'); return false; }
  // which jaw a kept shift was run with, and whether past the screens: it is settled (or started again) like that, whatever is chosen now. Returns a function that puts the other back
  function shiftJaw(s, cp) {
    const was = s.tier, id = cp && cp.jaw, by = s.bypass, P = !!cp && typeof cp.past === 'boolean' && cp.past !== past(s), put = (v) => { if (v) s.bypass = true; else delete s.bypass; };
    if (P) put(cp.past); const J = !!TIERS[id] && id !== was && useJaw(s, id) === 'ok'; return () => { if (J) useJaw(s, was); if (P) put(by); };
  }
  function clearShift() { lsDel(SHIFT_KEY); }
  function loadShift(s) {
    const raw = lsGet(SHIFT_KEY);
    if (raw === null) return null;
    let cp = null; try { cp = JSON.parse(raw); } catch (e) {}
    // unreadable, or not this day of this company: deleted, so it can never turn up later
    if (!obj(cp) || !s || s.over || cp.v !== 1 || cp.day !== s.day || cp.seed !== s.seed || !obj(cp.D) || typeof cp.D.tonnes !== 'number' || (cp.D.hist != null && !Array.isArray(cp.D.hist))) { clearShift(); return null; }
    cp.D.hist = Float64Array.from(cp.D.hist || []);
    return cp;
  }

  // ---------- calendar & weather ----------
  function dateOf(day) {
    // working days only (Mon–Fri)
    let d = START, n = 1;
    while (n < day) { d += 86400000; const wd = new Date(d).getUTCDay(); if (wd !== 0 && wd !== 6) n++; }
    return new Date(d);
  }
  function dateStr(day) { const d = dateOf(day); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function month(day) { return dateOf(day).getUTCMonth(); }
  function seasonFactor(day) { const m = month(day); return [0.45, 0.45, 0.6, 1.0, 1.2, 1.25, 1.0, 1.15, 1.2, 1.05, 0.75, 0.5][m]; }
  function weather(s, day) {
    const r = makeRng(s.seed + day * 7919);
    const m = month(day), winter = m <= 2 || m >= 10;
    const u = r();
    let w;
    if (winter) w = u < 0.3 ? 'snow' : u < 0.5 ? 'frost' : u < 0.7 ? 'overcast' : 'clear';
    else w = u < 0.28 ? 'rain' : u < 0.5 ? 'overcast' : u < 0.62 ? 'fog' : 'sun';
    const temp = Math.round((winter ? -6 : [0, 0, 0, 4, 9, 14, 16, 15, 10, 5, 0, 0][m]) + (r() - 0.5) * 8);
    return { kind: w, temp, wet: w === 'rain' || w === 'snow' ? 1 : w === 'fog' ? 0.4 : 0, wind: r() };
  }
  // ---------- deposit: what rock the face gives as you work deeper ----------
  function deposit(s) {
    const d0 = depositBase(s);
    if (!s.up.mobile || !s.bench || s.bench === 'mixed') return d0;
    // a mobile crusher walks to the bench you choose: the upper bench is soft, the deep one hard
    const soft = s.bench === 'soft', out = {};
    for (const k in d0) out[k] = d0[k] * ((k === 'marmor' || k === 'skifer') === soft ? 2.4 : 0.35);
    return out;
  }
  // ---------- quarries: after the first grand project the company can open new ones ----------
  const QUARRIES = [
    // buy, start, pay: buying it as a second quarry (econ 6). buy: the price before ×6, with the plant in start; pay: what this rock is known for
    { name: 'Rockside Quarry', move: 0, price: 1, demand: 1, haul: 1, desc: 'Where it all started.', buy: 5000000, start: { tier: 1, up: { breaker: 1, loader: 1 } }, plant: 'A PE-600×900 with a breaker and a 25 t dump truck',
      grand: { cust: 'Coastline Motorway Consortium', job: 'The Coastal Motorway: the last 12 km', name: 'The Coastal Motorway', what: 'the last stretch of the motorway', opens: 'opens on your rock.', short: 'motorway contract', done: 'All three lots are in. The Coastal Motorway will open on your rock.' } },
    { name: 'Northern Ridge', move: 450000, price: 1.12, demand: 0.9, haul: 1.15, desc: 'Hard granite and gabbro high on the ridge. Tough on plates, but the rock fetches top prices.', buy: 6500000, start: { tier: 1, up: { breaker: 1, loader: 1 } }, plant: 'A PE-600×900 with a breaker and a 25 t dump truck', pay: { f3263: 1.15, f1632: 1.08 }, known: 'Track ballast: 32/63 pays 15% more, 16/32 8% more',
      dep: (d) => d < 20000 ? { granitt: 55, gneis: 30, gabbro: 15 } : { granitt: 45, gabbro: 45, gneis: 10 },
      grand: { cust: 'Northern Rail Partnership', job: 'The Ridge Rail Link: track ballast and formation', name: 'The Ridge Rail Link', what: 'the track ballast and formation', opens: 'runs on your ballast.', short: 'rail contract', done: 'All three lots are in. The first trains will run on your ballast.' } },
    { name: 'Harbour Cliffs', move: 650000, price: 0.97, demand: 1.3, haul: 0.8, desc: 'Gneiss and schist right by the sea. Short haul and a big market by the harbour, but softer, flakier rock.', buy: 11000000, start: { tier: 2, up: { breaker: 1, loader: 1, truck2: true, blast: true } }, plant: 'A PE-900×1200 with a breaker and two 25 t dump trucks', pay: { armour: 1.2, f63120: 1.2 }, known: 'Breakwaters: 63/120 and armourstone pay 20% more',
      dep: (d) => d < 20000 ? { gneis: 50, skifer: 35, marmor: 15 } : { gneis: 60, skifer: 20, granitt: 20 },
      grand: { cust: 'Port Authority', job: 'The new outer breakwater', name: 'The Outer Breakwater', what: 'the new outer breakwater', opens: 'holds back the sea with your rock.', short: 'breakwater contract', done: 'All three lots are in. The new breakwater holds back the sea with your rock.' } },
    { name: 'Black Fell', move: 900000, price: 1.2, demand: 1.05, haul: 1.1, desc: 'Deep dark gabbro. The hardest rock in the region and the best chippings money can buy.', buy: 18000000, start: { tier: 2, up: { breaker: 1, loader: 2, truck2: true, blast: true, sikt: true } }, plant: 'A PE-900×1200 with a screening plant and two 40 t dump trucks', pay: { f48: 1.12, f816: 1.12 }, known: 'Road surfacing: 4/8 and 8/16 pay 12% more',
      dep: (d) => d < 20000 ? { gabbro: 60, granitt: 30, gneis: 10 } : { gabbro: 75, granitt: 25 },
      grand: { cust: 'Regional Airport Ltd', job: 'The new runway: 3 km of pavement', name: 'The New Runway', what: '3 km of runway pavement', opens: 'lands its first jets on your aggregate.', short: 'runway contract', done: 'All three lots are in. The first jets will land on your aggregate.' } }
  ];
  const Q = (s) => QUARRIES[s.quarry || 0] || QUARRIES[0];
  // Grand Project II (econ 6): the same client comes back for the next phase
  const PHASE2 = [
    { job: 'The Coastal Motorway, phase II: the bridge approaches', done: 'All three lots of phase II are in. The bridge approaches stand on your rock.' },
    { job: 'The Ridge Rail Link, phase II: the tunnel section', done: 'All three lots of phase II are in. The tunnel section is ballasted with your rock.' },
    { job: 'The Outer Breakwater, phase II: the harbour extension', done: 'All three lots of phase II are in. The harbour extension is built on your rock.' },
    { job: 'The New Runway, phase II: taxiways and aprons', done: 'All three lots of phase II are in. The taxiways are paved with your aggregate.' }
  ];
  const two = (s) => !!(s.grand2 && s.grand2.active);
  // what a tonne of a product is worth at this quarry, against the price list
  function priceK(s, key) { const q = Q(s); return q.price * (ek(s) > 1 && q.pay && q.pay[key] || 1); }
  // a new quarry opens once the grand project of this one is delivered
  function quarryMoves(s) { return (s.grand && s.grand.state === 'done') || (s.grand2 && (s.grand2.active || s.grand2.done)) ? QUARRIES.map((q, i) => ({ i, q })).filter(x => x.i !== (s.quarry || 0) && !(s.quarriesDone || []).includes(x.i) && !parked(s, x.i)) : []; }
  function moveQuarry(s, i) {
    const q = QUARRIES[i]; if (!q || !quarryMoves(s).some(x => x.i === i)) return 'no';
    if (s.contracts.length) return 'orders';
    const mc = moveCost(s, q); if (s.money < mc) return 'money';
    s.money -= mc; s.quarriesDone = (s.quarriesDone || []).concat([s.quarry || 0]);
    s.quarry = i; s.quarryT0 = s.stats.totalT; s.grand = null; s.offers = s.offers.filter(o => !o.grand); if (s.grand2) s.grand2.active = false;
    s.bench = 'mixed'; s.frames = []; s.tender = null; for (const k in s.jaws || {}) { delete s.jaws[k].offers; s.jaws[k].bench = 'mixed'; }
    if (s.estate) { s.estate.cur = i; s.estate.net = []; }
    return 'ok';
  }
  function grandInfo(s) { return Q(s).grand; }
  // what moving ends: the frame agreements (only those without an open week: an open week is an order and blocks
  // the move) and the open tender with or without a bid. The UI lists them before the player confirms.
  function moveLosses(s) {
    return { frames: (s.frames || []).map(f => ({ cust: f.cust, key: f.key, left: f.weeks - f.done })), tender: s.tender ? { cust: s.tender.cust, key: s.tender.key, bid: !!s.tender.bid } : null };
  }
  function depositBase(s) {
    if (s.quarry) return Q(s).dep(s.stats.totalT - (s.quarryT0 || 0));
    const d = s.stats.totalT - (s.homeT0 || 0);   // homeT0: what was delivered from other quarries (estate). The more you have taken out, the deeper the bench
    if (d < 2500) return { marmor: 55, skifer: 35, gneis: 10 };
    if (d < 12000) return { marmor: 30, skifer: 20, gneis: 40, granitt: 10 };
    if (d < 45000) return { marmor: 15, skifer: 10, gneis: 40, granitt: 30, gabbro: 5 };
    return { marmor: 10, gneis: 30, granitt: 35, gabbro: 25 };
  }
  function depositName(s) { const d = deposit(s); return Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => MATS[k].name.toLowerCase()).join(' and '); }

  // ---------- several quarries (econ 6, 24.12.2026) ----------
  // The save's own fields are always the quarry you run yourself, exactly as before there could be more than one. The
  // others lie in s.estate.parked, each with its machines, stockpile, orders and wear as you left them, and a manager
  // pays a share of what you earned there on your last shifts. The save version stays 5: an older version of the game
  // reads the quarry you run as an ordinary company and carries s.estate along untouched (healEstate puts right what
  // it may have changed: it can move the company to another quarry).
  const SITE = ['tier', 'jaws', 'cut', 'dear', 'trial', 'gift', 'css', 'gap0', 'plates0', 'wearM', 'wearF', 'turnedM', 'turnedF', 'hiMn', 'up', 'blastPlan', 'strip', 'bench', 'spareToggle', 'guard', 'bearing', 'vbelt', 'greased', 'lastGrease',
    'stock', 'contracts', 'offers', 'offersDay', 'frames', 'tender', 'prodAvg', 'lastHist', 'lastCss', 'lastMain', 'lastFI', 'carryT', 'carryS', 'armourSort', 'grand', 'feedMm', 'feedLv', 'oldKit', 'sta', 'at', 'coarse', 'pile', 'coneRun', 'bypass'];
  // never more than about a third of what playing there gives
  const MANAGERS = [{ name: 'Foreman', share: 0.15 }, { name: 'Quarry manager', share: 0.22, price: 2000000 }, { name: 'Manager and full crew', share: 0.3, price: 5000000 }];
  const NETS = 20;
  const parked = (s, i) => (s.estate && s.estate.parked[i]) || null;
  const ownCount = (s) => 1 + (s.estate ? Object.keys(s.estate.parked).length : 0);
  function estateOf(s) {
    if (!s.estate) {
      // the first time: the days already played count too. With Double Pay they were paid twice, which a manager's share is not measured by
      const twice = (typeof globalThis !== 'undefined' && typeof globalThis.rcPayMul === 'function') && globalThis.rcPayMul() > 1;
      s.estate = { cur: s.quarry || 0, net: s.hist.slice(-NETS).map(h => Math.round((+h.net || 0) * (twice ? 0.35 : 1))), mgr: 0, parked: {} };
    }
    return s.estate;
  }
  // the results of the last shifts you worked there yourself. A quarry you have hardly worked in earns little: at least ten shifts share the sum
  function netAvg(net) { return net && net.length ? net.reduce((a, b) => a + b, 0) / Math.max(10, net.length) : 0; }
  function noteNet(s, net) { const E = estateOf(s); E.net.push(Math.round(net)); while (E.net.length > NETS) E.net.shift(); }
  function sharePay(net, mgr) { return Math.max(0, Math.round(netAvg(net) * MANAGERS[mgr || 0].share)); }
  // the quarries under a manager, and what each pays for a working day
  function managed(s) { return s.estate ? Object.keys(s.estate.parked).map(Number).sort((a, b) => a - b).map(i => ({ i, site: s.estate.parked[i], pay: sharePay(s.estate.parked[i].net, s.estate.parked[i].mgr) })) : []; }
  function managerPrice(s, i) { const E = estateOf(s), lv = (i === (s.quarry || 0) ? E : E.parked[i]).mgr || 0, M = MANAGERS[lv + 1]; return M ? M.price * ek(s) : null; }
  function hireManager(s, i) {
    if (!(ek(s) > 1) || (i !== (s.quarry || 0) && !parked(s, i))) return 'no';
    const p = managerPrice(s, i); if (p == null) return 'no'; if (s.money < p) return 'money';
    s.money -= p; const x = i === (s.quarry || 0) ? s.estate : s.estate.parked[i]; x.mgr = (x.mgr || 0) + 1; return 'ok';
  }
  // what is still missing before a second quarry makes sense: [text, done]
  function needsForQuarry(s) {
    return [['a PE-1200×1500 or bigger', topJaw(s) >= 3], ['the screening plant', !!s.up.sikt], ['a secondary crusher', !!(s.up.kjegle || s.up.hsi)], ['two trucks', !!s.up.truck2], ['an extra crushing line', s.up.lines >= 1]];
  }
  function developed(s) { return ek(s) > 1 && needsForQuarry(s).every(x => x[1]); }
  function buyPrice(s, i) { return QUARRIES[i].buy * ek(s); }
  function quarriesForSale(s) { return ek(s) > 1 ? QUARRIES.map((q, i) => ({ i, q })).filter(x => x.i !== (s.quarry || 0) && !parked(s, x.i)) : []; }
  function buyQuarry(s, i) {
    if (!quarriesForSale(s).some(x => x.i === i) || !(developed(s) || managed(s).some(x => x.site.dev))) return 'no';
    const p = buyPrice(s, i); if (s.money < p) return 'money';
    s.money -= p; const E = estateOf(s), q = QUARRIES[i], T = TIERS[q.start.tier], been = (s.quarriesDone || []).includes(i), n = newGame();
    const x = { since: s.day, mgr: 0, net: [], got: s.day, qT: been ? 60000 : 0 };
    for (const k of SITE) if (k in n) x[k] = n[k];
    Object.assign(x, { tier: q.start.tier, css: Math.round((T.css[0] + T.css[1]) / 2 / 5) * 5, plates0: 0.15, bearing: 0.95, vbelt: 0.95, lastGrease: s.day - 1, up: Object.assign(n.up, q.start.up, { hydro: false }), oldKit: false,
      grand: been ? { state: 'done', day: s.day } : null });   // a quarry the company once moved away from: its grand project is delivered
    E.parked[i] = x; return 'ok';
  }
  // run another of your quarries yourself: the one you leave goes to its manager. Free, between shifts. Orders wait:
  // on return every date is moved by the days you were away, so nothing runs late and nothing is lost.
  function switchQuarry(s, i) {
    const x = parked(s, i); if (!x || s.over) return 'no';
    const E = s.estate, here = s.quarry || 0, out = { since: s.day, mgr: E.mgr || 0, net: E.net, got: E.got, dev: developed(s), qT: s.stats.totalT - ((here ? s.quarryT0 : s.homeT0) || 0) };
    for (const k of SITE) if (s[k] !== undefined) out[k] = s[k];
    if (two(s)) { out.g2 = 1; s.grand2.active = false; }
    E.parked[here] = out; delete E.parked[i];
    const seen = s.sta && s.sta.seen;
    for (const k of SITE) if (x[k] !== undefined) s[k] = x[k]; else delete s[k];
    if (seen) { s.sta = s.sta || { set: {}, seen: {} }; Object.assign(s.sta.seen, seen); }   // the settings belong to the quarry, what you have been told does not
    s.quarry = i; E.cur = i; E.mgr = x.mgr || 0; E.net = x.net || []; E.got = x.got;
    delete s.quarryT0; delete s.homeT0; if (i) s.quarryT0 = s.stats.totalT - (x.qT || 0); else s.homeT0 = s.stats.totalT - (x.qT || 0);
    if (x.g2 && s.grand2) s.grand2.active = true;
    const d = s.day - x.since;
    for (const c of s.contracts) c.due += d;
    for (const f of (s.frames || [])) f.next += d;
    if (s.tender) s.tender.closes += d;
    if (s.grand) for (const k of ['day', 'start']) if (s.grand[k] != null) s.grand[k] += d;
    s.lastGrease = (s.lastGrease || 0) + d;
    if (!s.contracts.length && !s.offers.length) genOffers(s);
    return 'ok';
  }
  // a stored estate: true when it can be used. An older version of the game may have moved the company meanwhile
  // (it only knows the quarry you run): if it moved onto a quarry you own already, that one takes the place it left.
  function healEstate(s) {
    if (s.estate === undefined || s.estate === null) { delete s.estate; return true; }
    const E = s.estate; if (!obj(E) || !obj(E.parked)) return false;
    E.net = Array.isArray(E.net) ? E.net.filter(Number.isFinite).slice(-NETS) : []; E.mgr = MANAGERS[E.mgr] ? E.mgr : 0;
    for (const i in E.parked) {
      const x = E.parked[i];
      if (!QUARRIES[i] || !obj(x) || !TIERS[x.tier] || !obj(x.up) || !obj(x.stock) || !Array.isArray(x.contracts) || !Array.isArray(x.offers)) return false;
      x.up = Object.assign(newGame().up, x.up); x.since = Number.isFinite(x.since) ? Math.min(x.since, s.day) : s.day; x.qT = Number.isFinite(x.qT) ? x.qT : 0; x.mgr = MANAGERS[x.mgr] ? x.mgr : 0; healSta(x); healCone(x); healJaws(x); healCones(x); healCut(x);
      x.net = Array.isArray(x.net) ? x.net.filter(Number.isFinite).slice(-NETS) : [];
    }
    const now = s.quarry || 0;
    if (E.parked[now]) { const x = E.parked[now], open = (i) => QUARRIES[i] && i !== now && !E.parked[i]; delete E.parked[now]; E.parked[open(E.cur) ? E.cur : QUARRIES.findIndex((q, i) => open(i))] = x; }
    if (E.cur !== now) { E.cur = now; E.net = []; }
    return true;
  }
  // a quarry under a manager as a save of its own, for the texts and pictures of the overview
  function siteLook(s, i) { const x = i === (s.quarry || 0) ? null : parked(s, i); return x ? Object.assign({}, s, x, { quarry: i, estate: null, quarryT0: i ? s.stats.totalT - (x.qT || 0) : undefined, homeT0: i ? undefined : s.stats.totalT - (x.qT || 0) }) : i === (s.quarry || 0) ? s : Object.assign(newGame(s.company), { econ: s.econ, seed: s.seed, day: s.day, quarry: i, tier: QUARRIES[i].start.tier, up: Object.assign(newGame().up, QUARRIES[i].start.up) }); }

  // ---------- products ----------
  function d95(hist) {
    const tot = hist.reduce((a, b) => a + b, 0); if (!tot) return 0;
    let acc = 0;
    for (let i = 0; i < hist.length; i++) { acc += hist[i]; if (acc / tot >= 0.95) return SIEVE[i]; }
    return 9999;
  }
  const n0 = fmt.n, pl = fmt.pl;   // the same number and plural formatting as the UI (util.js)
  const ALLIN = ['k063', 'k090', 'k0120', 'k0250'];
  // the products an order takes, the one it asks for first: a finer all-in meets a coarser spec (0/63 is fine where 0/90 is asked for)
  const takes = (key) => ALLIN.includes(key) ? [key, ...ALLIN.slice(0, ALLIN.indexOf(key)).reverse()] : [key];
  const fits = (have, want) => takes(want).includes(have);
  // stock goes to the orders from the top of the list. The one place this rule lives: endDay delivers with it, and the
  // order checklist (below) looks ahead with it. Takes from the stock it is given; says what each order gets.
  function fillOrders(stock, orders) {
    const out = [];
    for (const c of orders) {
      let take = 0;
      for (const k of takes(c.key)) { const need = c.t - c.made - take, have = stock[k] || 0, tk = Math.min(need, have); if (tk > 0) { take += tk; stock[k] = have - tk; } }
      if (take > 0) out.push({ c, take });
    }
    return out;
  }
  const isFull = (c, made = c.made) => made >= c.t - 0.5;
  const fiFails = (c, fi) => c.fi && fi > c.fi;        // chippings flatter than the order allows: 20% off the price
  const LATE_MAX = 3;                                      // an order this many days late is cancelled (the grand project waits)
  // what the extra lines add: the same rock at the same setting, this shift's grading scaled to their tonnes
  // The lines are plant of their own, built for the biggest crusher he works with: with a small jaw in use they go on as they did with the big one
  // (its average and its grading), instead of shrinking to the size of the small one. lineJaw: that jaw, or null when it is the one in use
  function lineJaw(s, tonnes = 0) { let b = null, m = Math.max(tonnes, (s.prodAvg || 0) * 0.8); for (const k in s.jaws || {}) if (+k > s.tier && s.jaws[k].prodAvg * 0.8 > m) { m = s.jaws[k].prodAvg * 0.8; b = +k; } return b; }
  function lineOutput(s, hist, tonnes) {
    const J = s.up.lines ? lineJaw(s, tonnes) : null, j = J === null ? null : s.jaws[J], t = s.up.lines ? s.up.lines * lineK(s) * (j ? j.prodAvg * 0.8 : Math.max(tonnes, s.prodAvg * 0.8)) : 0;
    if (!t) return { t: 0, prod: {} }; if (j) hist = j.lastHist || gradingAt(asJaw(s, J), j.css);
    const H = Array.from(hist), tot = H.reduce((a, b) => a + b, 0) || 1;
    return { t, prod: classify(s, H.map(v => v / tot * t), t), jaw: J };
  }
  function allInKey(top) { return top <= 63 ? 'k063' : top <= 90 ? 'k090' : top <= 120 ? 'k0120' : top <= 250 ? 'k0250' : 'spreng'; }
  function canMake(s) { const m = canMake0(s); return s.up.grapple ? m.concat(['armour']) : m; }   // armourstone: econ 6, sorted at the face
  const jawScreened = (s) => ['f032', 'f3263', 'f63120'].concat(ek(s) > 1 ? ['f120250'] : []);   // the jaw's stone through the screens, nothing crushed again
  function canMake0(s) {
    if (past(s)) return ALLIN.concat(canMake0(screened(s)));   // (screening again is one tap away)
    const m = coarseMode(s); if (m === 'sell') return jawScreened(s);
    if (s.up.kjegle || s.up.hsi) return [].concat(s.up.vsi || s.up.wash ? ['f02'] : []).concat(['f04', 'f48', 'f816', 'f1632', 'f3263', 'f63120']);
    if (s.up.sikt) return jawScreened(s);
    return ['k063', 'k090', 'k0120', 'k0250'];
  }
  // the secondary cone: the first one, the 250 kW and the 600 kW one. What it can take, and what it makes: 0/4, 4/8, 8/16, 16/32
  const CONE_CAP = [1, 1.4, 2.8, 0.8, 1.25, 2.4, 0.65, 0.8], CONE_PAY = [1, 1.03, 1.08, 1.04, 1.06, 1.07, 1, 1], FINE_HIST = [[0.17, 0.22, 0.41, 0.2, 0, 0, 0], [0.06, 0.05, 0.14, 0.68, 0.07, 0, 0]], HSI_SPLIT = [0.26, 0.16, 0.27, 0.31], CONE_SPLIT = [[0.2, 0.14, 0.27, 0.39], [0.19, 0.17, 0.32, 0.32], [0.17, 0.25, 0.34, 0.24], [0.26, 0.16, 0.27, 0.31], [0.26, 0.16, 0.27, 0.31], [0.26, 0.17, 0.28, 0.29], [0.21, 0.28, 0.32, 0.19], [0.07, 0.07, 0.18, 0.68]], WASH_YIELD = 0.8;
  const SCREENED = ['f02', 'f04', 'f48', 'f816', 'f1632', 'f032', 'f3263', 'f63120', 'f120250'];
  const lineK = (s) => s.up.power ? 0.75 : 0.6;   // what an extra line makes of what you manage yourself
  // the big cones have a bypass: with plenty of chippings in stock they leave alone what orders and the market take of
  // a coarse product, crushing that finer would only cost. Nothing is left while chippings are short
  function wanted(s, k) { let have = 0, take = 0; for (const c of CHIPS) { have += s.stock[c] || 0; take += demand(s, c, s.day); } return clamp(have / Math.max(1, take * 1.5) - 0.5, 0, 1) * Math.max(0, s.contracts.reduce((a, c) => a + (c.key === k ? Math.max(0, c.t - c.made) / Math.max(1, c.due - s.day) : 0), 0) + demand(s, k, s.day) - (s.stock[k] || 0)); }
  // split the day's measured gradation into saleable products
  function classify(s, hist, tonnes, D) {   // D: the shift's tallies, for how well he ran a machine without its whole kit (kitRun)
    const out = {};
    const add = (k, t) => { if (t > 0.01) out[k] = (out[k] || 0) + t; };
    const H = Array.from(hist);
    if (!s.up.sikt || past(s)) { add(allInKey(d95(H)), tonnes); return out; }
    const fine = H[0] + H[1] + H[2] + H[3], b3263 = H[4], b63120 = H[5] + H[6], over = H.slice(7).reduce((a, b) => a + b, 0);
    const mode = coarseMode(s);
    // saved for his own cone: what the jaw makes fine is split into chippings as always with a cone in the plant, the coarse stone goes on the piles
    if (mode === 'save') { const v = fineEnd(s, H[0], H[1], D, add); add('f816', H[2]); add('f1632', H[3]); add('f3263', b3263); add('f63120', b63120); add('spreng', over); Object.defineProperty(out, '_sec', { value: 0, enumerable: false }); Object.defineProperty(out, '_vsi', { value: v, enumerable: false }); return out; }
    if (!s.up.kjegle && !s.up.hsi || mode === 'sell') { add('f032', fine); add('f3263', b3263); add('f63120', b63120); const big = ek(s) > 1 ? H[7] + H[8] : 0; add('f120250', big); add('spreng', over - big); return out; }
    // the secondary takes the coarse stream (with capacity), its product is screened with the jaw fines.
    // An impactor has a bigger reduction ratio: more capacity and a finer, more cubical product than a cone
    const hsi = s.up.hsi && !s.up.kjegle, cone = hsi ? 0 : s.up.cone || 0, cap = byJaw([260, 520, 1300, 2600, 3600], topJaw(s)) * (hsi ? 1.25 : CONE_CAP[cone]) * (s.up.screen2 ? 1.15 : 1);
    const coarse = b3263 + b63120 + over, keep32 = cone ? Math.min(b3263, wanted(s, 'f3263')) : 0, keep63 = cone ? Math.min(b63120 + over, wanted(s, 'f63120')) : 0, toSec = Math.min(coarse - keep32 - keep63, cap) * kitRun(s, hsi ? 'hsi' : 'cone', D), left = coarse - toSec;
    const sp = hsi ? HSI_SPLIT : CONE_SPLIT[cone], vsiT = fineEnd(s, H[0] + toSec * sp[0], H[1] + toSec * sp[1], D, add);
    add('f816', H[2] + toSec * sp[2]); add('f1632', H[3] + toSec * sp[3]);
    if (left > 0) { const k = (left - keep32 - keep63) / Math.max(1e-9, coarse - keep32 - keep63); add('f3263', keep32 + (b3263 - keep32) * k); add('f63120', keep63 + (b63120 + over - keep63) * k); }
    Object.defineProperty(out, '_sec', { value: toSec, enumerable: false }); Object.defineProperty(out, '_vsi', { value: vsiT, enumerable: false });
    return out;
  }
  // expected share of the product passing d (mm) at a CSS: scaled from your last shift's grading if there
  // is one (crusher products are close to self-similar in CSS), otherwise a Rosin–Rammler fit of the jaw
  function passing(s, css, d) {
    if (d >= 9999) return 1; if (css === s.css && !(s.up && s.up.hydro)) css += Machine.opened(s);   // (as it stands now, worn open)
    if (s.lastHist && s.lastCss) {
      const dd = d * s.lastCss / css, cum = []; let a = 0; for (let i = 0; i < SIEVE.length; i++) { a += s.lastHist[i] || 0; cum.push(a); }
      if (dd <= SIEVE[0]) return cum[0] * dd / SIEVE[0];
      for (let i = 1; i < SIEVE.length; i++) if (dd <= SIEVE[i]) { const t = Math.log(dd / SIEVE[i - 1]) / Math.log(SIEVE[i] / SIEVE[i - 1]); return cum[i - 1] + (cum[i] - cum[i - 1]) * t; }
      return 1;
    }
    if (TIERS[s.tier].first) { const F = TIERS[s.tier].first, dd = d * F.css / css; let a = 0, lo = 0; for (let i = 0; i < SIEVE.length; i++) { const hi = Math.min(SIEVE[i], 900); if (dd <= hi) return a + F.hist[i] * clamp((dd - lo) / (hi - lo), 0, 1); a += F.hist[i]; lo = hi; } return 1; }
    const d63 = 0.72 * css; return 0.06 + 0.94 * (1 - Math.exp(-Math.pow(d / d63, 2.05)));
  }
  const RANGE = { f032: [0, 32], f3263: [32, 63], f63120: [63, 120], f120250: [120, 250] };
  // what to set the jaw to for a product, and what share of the output it will be
  const ARMOUR_JOBS = [['Port Authority', 'armourstone for the breakwater toe'], ['River Board', 'bank protection after the spring floods'], ['Coastal Defence Works', 'rock revetment for the sea wall'], ['Lakeside Marina', 'armourstone for the new jetty'], ['Rail Infrastructure', 'scour protection at a river bridge']];
  // ---------- armourstone (econ 6): which blocks the grapple sorts out of each load ----------
  const SORTS = [{ k: 'over', name: 'Blocks that do not fit the jaw' }, { k: 'big', name: 'Every block of a tonne or more' }, { k: 'off', name: 'Off: everything goes to the jaw' }];
  function sortMm(s) { if (!s.up.grapple) return Infinity; const m = s.armourSort || 'over', f = Math.max(TIERS[s.tier].feed, 750); return m === 'off' ? Infinity : m === 'big' ? Math.min(f, 880) : f; }   // ~1 t for a block of 0.88 m
  function blockT(mm) { return 2.7 * 0.55 * Math.pow(mm / 1000, 3); }   // a blasted block is about 55% of its cube
  function armourShare(s) {
    const x = sortMm(s), bl = Sim.blastSpec(s); if (!isFinite(x) || x >= bl.maxMm) return 0;   // (a small truck brings no such blocks)
    const x50 = 0.3 * Sim.QUARRY * bl.f, xc = x50 / Math.pow(Math.LN2, 1 / bl.n);
    return Math.min(0.5, Math.exp(-Math.pow(x / xc, bl.n)));
  }
  function advise(s, key) {
    const T = TIERS[s.tier], P = PRODUCTS[key], lo = T.css[0], hi = T.css[1];
    const r = { key, css: null, share: 1, needs: [], note: '' };
    if (key === 'armour') {
      if (!s.up.grapple) r.needs.push('sorting grapple');
      r.share = armourShare(s); r.note = 'The grapple sorts the blocks out of each load at the face, before the jaw. A bigger truck brings bigger blocks; with "every block of a tonne or more" you get more armourstone and crush less.';
      return r;
    }
    if (['f04', 'f48', 'f816', 'f1632'].includes(key)) {
      if (!s.up.sikt) r.needs.push('screening plant'); if (!s.up.kjegle && !s.up.hsi) r.needs.push('cone crusher');
      r.css = Math.round((lo + (hi - lo) * 0.3) / 5) * 5;
      const sp = CONE_SPLIT[(s.up.kjegle && s.up.cone) || 0], sh = { f04: sp[0], f48: sp[1], f816: sp[2], f1632: sp[3] }[key];
      r.share = sh * 0.85; r.note = 'The secondary crusher makes these from everything over 32 mm. A smaller CSS on the jaw gives it less work and more capacity.';
      return r;
    }
    if (key === 'f02' && s.up.wash) {
      r.css = lo; r.share = 0.85 * 0.18 * WASH_YIELD; r.note = said(s, 'The washing plant makes sand from the crusher dust 0/4. The more the cone crushes, the more dust there is to wash.');
      return r;
    }
    if (RANGE[key]) {
      if (!s.up.sikt) r.needs.push('screening plant');
      // the widest setting that still gives (almost) the most of this fraction: more capacity, less wear
      const sh = (c) => { const [a, b] = RANGE[key]; return passing(s, c, b) - passing(s, c, a); };
      let bs = -1; for (let c = lo; c <= hi; c += 5) bs = Math.max(bs, sh(c));
      let best = lo; for (let c = lo; c <= hi; c += 5) if (sh(c) >= bs - 0.025) best = c;
      bs = sh(best);
      r.css = best; r.share = Math.max(0, bs);
      r.note = 'The screen sorts the whole output into 0/32, 32/63 and 63/120 at the same time, so one setting serves all screened orders. A tighter CSS also lowers the capacity.';
      return r;
    }
    if (P.top) {
      if (s.up.sikt && !past(s)) r.note = 'With the screening plant running, the output is sold screened. Choose All in one pile in the office to sell it as an all-in mix.';
      const c = Math.floor((P.top / 1.45 - 5) / 5) * 5;
      if (c < lo) { r.css = lo; r.share = 0; r.note = `Your crusher cannot go below ${lo} mm, which gives a top size of about ${Math.round(lo * 1.45)} mm. You need a screen to make this.`; if (!s.up.sikt) r.needs.push('screening plant'); }
      else { r.css = Math.min(hi, c); r.note = r.note || `The top size (D95) is about 1.45 × CSS. Keep ~5 mm margin: worn plates open the gap during the day. Any finer all-in also counts.`; }
      return r;
    }
    r.css = hi; r.note = 'Shot rock is anything the crusher lets through.';
    return r;
  }
  function quality(byMat) {
    let t = 0, q = 0; for (const k in byMat) { t += byMat[k]; q += byMat[k] * MATS[k].price; }
    return t ? q / t : 1;
  }
  // Flakiness index (FI, % flat stones) of the chippings: the jaw alone makes flat, slabby stones,
  // a cone better, an impactor and a VSI cubical ones. Foliated rock (schist, gneiss) splits flat, and worn plates make it worse.
  const CHIPS = ['f48', 'f816', 'f1632'];
  function flakiness(s, byMat) {
    const base = s.up.vsi ? 9 : (s.up.hsi && !s.up.kjegle) ? 12 : s.up.kjegle ? ({ hsi: 12, mill: 13, rolls: 18 }[secKind(s)] || 17 - 3 * (s.up.cone || 0)) : 28;
    let t = 0, f = 0; for (const k in (byMat || {})) { const m = MATS[k]; if (!m || m.soil || m.steel) continue; t += byMat[k]; f += byMat[k] * (1 - (m.fol ?? 1)) * 30; }
    const rock = t ? f / t : 8;
    return Math.round(base + rock * (base < 20 ? 0.55 : 1) + (1 - plateLife(s)) * 6);
  }
  function spotPrice(s, key, day) {
    const r = makeRng(s.seed + day * 31 + key.length * 97);
    return Math.round(PRODUCTS[key].price * priceK(s, key) * (0.95 + r() * 0.1) * (seasonFactor(day) > 1 ? 1.03 : seasonFactor(day) < 0.7 ? 0.95 : 1));
  }
  function demand(s, key, day) {
    const size = (1 + topJaw(s) * 0.85 + s.up.lines * 0.5) * (s.up.stockloader ? 1.5 : 1) * (s.up.rail ? 1.6 : 1) * (s.up.wash && key === 'f02' ? 3 : 1);   // a bigger plant reaches a wider market, but not without limit
    return Math.round(PRODUCTS[key].demand * 1.5 * Q(s).demand * seasonFactor(day) * (0.7 + s.rep / 150) * size);
  }

  // ---------- orders ----------
  const CUSTOMERS = [
    ['Riverside Council', 'water main trench'], ['County Highways', 'road widening'], ['Baker & Sons Builders', 'house plot'],
    ['National Roads Agency', 'motorway junction'], ['Northern Power', 'access road to a substation'], ['Harbour Industrial Park', 'foundation for a new hall'],
    ['Valley Council', 'footpath and cycle track'], ['Stonebridge Construction', 'car park'], ['Private customer', 'driveway and drainage'],
    ['Rail Network', 'level crossing'], ['Coastline Fish Farms', 'quay and breakwater'], ['City Asphalt Works', 'aggregate for asphalt']
  ];
  // The first two shifts each start with a small order already in the book, at an opening price. Without one a new company
  // could not earn anything on day 1: the market takes only so much of one product a day, and blasting, wear and royalty
  // are paid for every tonne. Never from day 3 on. They come on top of the order book, and neither the goals about orders,
  // the statistics nor the reputation count them.
  const OPENING = [{ day: 1, cust: 'Riverside Council', job: 'opening order: water main trench', t: 150, price: 165, days: 2 }, { day: 2, cust: 'Baker & Sons Builders', job: 'opening order: house plot', t: 150, price: 165, days: 2 }];
  function openingOrder(s) {
    const o = OPENING.find(x => x.day === s.day); if (!o || (s.opened || 0) >= s.day) return;
    s.opened = s.day; let key = 'k0120', price = o.price;
    // whoever starts with a big jaw or a cone cannot make 0/120: then they ask for what he does make, at the same premium
    if (!canProduce(s, key, paceT(s) * 40)) { const M = Object.entries(outlook(s)).filter(([k]) => canMake(s).includes(k) || k === 'spreng').sort((a, b) => b[1] - a[1])[0]; if (M) { price = Math.round(price * PRODUCTS[M[0]].price / PRODUCTS[key].price); key = M[0]; } }
    s.contracts.push({ id: freeId(s, s.day * 10 + 5), cust: o.cust, job: o.job, key, t: o.t, price, days: o.days, due: s.day + o.days, made: 0, opening: true });
  }
  // (24.12.2026) least: a product under this share of a shift is not asked for; stretch: how often an order is too big on purpose;
  // lo–hi: the share of a product's output an order wants; small: no order under this part of a shift; prem: orders now get
  // filled on time, so they pay a little less over spot, and the income a day stays what it was (test/order_size_test.js)
  const ORDER = { least: 0.05, stretch: 0.14, lo: 0.4, hi: 0.95, small: 0.3, prem: 0.88 };
  // the same, by his biggest jaw: with the first three jaws one unscreened pile earned more than the screens, and as much as a cone (31.12.2026, the owner: screening has to pay. test/screen_pays_test.js)
  const PREM = { screen: [0.95, 1, 1.12, 0.95, 0.88], cone: [1, 1.1, 1.2, 1, 0.88] };
  // the unscreened mix for one who owns the screens, by his biggest jaw: how much of a shift a customer asks for. One product takes the whole output, so with orders as big as those of a
  // quarry without screens a day past them would pay a good deal more than screening, most of all with the big jaws (test/bypass_test.js)
  const MIX = [0.5, 0.5, 0.25, 0.2, 0.13];
  function genOffers(s) {
    openingOrder(s);
    const r = makeRng(s.seed + s.day * 131), rs = makeRng(s.seed + s.day * 389);   // rs: the stretch orders, so the other draws stay as they were
    const avg = Math.max(60, s.prodAvg || DEF_T[s.tier]), flood = prim(s) === 'gyr' && !s.up.sikt ? 0.8 : 1;   // (flood: so much of one unscreened mix brings the price down. No jaw makes that much)
    // tonnes of each product the plant (extra lines too) really makes in a shift at its best setting: the size of an order
    // follows that, not the whole output. With one unscreened mix the two are the same
    // A company that keeps the original economy (econ 1) keeps its requests as they were too: it was promised that nothing
    // changes, and econ6_test compares it with the old code. Drop `bySize` to give it the new sizes
    const bySize = ek(s) > 1, per = {}, S = screened(s), had = s.offers.length, aside = (o) => s.up.sikt && !past(s) && bySize && ALLIN.includes(o.key), makes = canMake(S), prods = bySize ? [] : makes.slice();
    if (bySize) for (const k of makes) { per[k] = k === 'armour' ? avg * armourShare(s) : viaCone(s, k) ? mixed(S, avg)[k] || 0 : bestCss(s, k, avg).t; if (per[k] >= avg * ORDER.least) prods.push(k); }
    if (!prods.length) prods.push(...makes);
    const n = Math.max(0, Math.min((s.up.sales ? 4 : 3) + (s.up.rail ? 1 : 0), (s.up.sales ? 5 : 4) + (s.up.rail ? 1 : 0) - s.offers.filter(o => !aside(o)).length));
    for (let i = 0; i < n; i++) {
      const [cust, job] = CUSTOMERS[Math.floor(r() * CUSTOMERS.length)];
      // now and then an order for something you cannot make yet — a reason to invest
      const future = r() < 0.18 && !(s.up.kjegle || s.up.hsi);
      let pool = future ? (s.up.sikt ? ['f48', 'f816', 'f1632'] : ['f032', 'f3263']) : prods;
      if (!future && !s.up.sikt && s.lastMain && r() < 0.65) { const fit = ALLIN.filter(k => fits(s.lastMain, k)); if (fit.length) pool = fit; }
      const key = pool[Math.floor(r() * pool.length)];
      if (!key || !PRODUCTS[key]) continue;
      const base = future ? avg : per[key] || avg, part = !future && base < avg * 0.95;   // part: one product among several
      let days = future ? 8 + Math.floor(r() * 7) : 2 + Math.floor(r() * 5), size = 0.3 + r() * 0.5;
      const stretch = rs() < ORDER.stretch; if (part) { if (stretch) size = 1.3 + rs() * 0.7; else size = ORDER.lo + (size - 0.3) * 2 * (ORDER.hi - ORDER.lo); }
      while (part && !stretch && days < 9 && base * size * days < avg * ORDER.small) days++;   // a small share: more days rather than a tiny order
      const t = Math.max(30, Math.round(base * size * days / 10) * 10);
      const prem = (1.08 + r() * 0.2 + s.rep / 1000 + (s.up.sales ? 0.06 : 0) + (s.up.rail ? 0.06 : 0)) * flood;
      const o = { id: freeId(s, s.day * 10 + i + Math.floor(r() * 1e6)), cust, job, key, t, price: Math.round(PRODUCTS[key].price * priceK(s, key) * (part ? Math.max(1.05, prem * (byJaw(PREM[s.up.kjegle || s.up.hsi ? 'cone' : 'screen'], topJaw(s), 1) || ORDER.prem)) : prem)), days, need: future, made: 0 };
      // asphalt and concrete customers ask for cubical chippings
      if (CHIPS.includes(key) && r() < 0.5) { o.fi = r() < 0.5 ? 20 : 25; o.price = Math.round(o.price * 1.06); }
      // now and then a regular customer offers a frame agreement: a set amount every week for four weeks
      if (!future && s.stats.days >= 6 && (s.frames || []).length < 2 && !s.offers.some(x => x.frameOf) && r() < 0.22) {
        const tw = Math.max(40, Math.round(base * 0.45 * 5 / 10) * 10);
        Object.assign(o, { job: 'Frame agreement: ' + n0(tw) + ' t every week for 4 weeks', t: tw * 4, price: Math.round(PRODUCTS[key].price * priceK(s, key) * (1.04 + s.rep / 1000)), days: 20, frameOf: { tw, weeks: 4 } });
        delete o.fi;
      }
      s.offers.push(o);
    }
    // He can run past the screens, so some ask for the unscreened mix (with a random stream of their own, so the others stay as they were). While he screens: now and then one, of a shift or so,
    // on top of the ordinary ones and never two. While he runs past them: more than half of the new ones. Paid like one screened product among several, not like the only thing he can make
    if (s.up.sikt && (bySize || past(s))) {
      const ra = makeRng(s.seed + s.day * 613), L = ALLIN.filter(k => bestCss(s, k, avg).t >= avg * ORDER.least), like = L.filter(k => s.lastMain && fits(s.lastMain, k));
      const mix = (o) => { const P = like.length && ra() < 0.65 ? like : L; o.key = P[Math.floor(ra() * P.length)]; delete o.fi; o.t = Math.max(30, Math.round(avg * (past(s) ? (0.3 + ra() * 0.5) * o.days * byJaw(MIX, topJaw(s), 0.8) : 0.3 + ra() * 0.6) / 10) * 10); o.price = Math.round(PRODUCTS[o.key].price * priceK(s, o.key) * Math.max(1.02, (1.08 + ra() * 0.2 + s.rep / 1000 + (s.up.sales ? 0.06 : 0) + (s.up.rail ? 0.06 : 0)) * 0.82)); return o; };
      if (!L.length) { /* this jaw makes only shot rock */ } else if (past(s)) { for (const o of s.offers.slice(had)) if (ra() < 0.6 && !o.need && !o.frameOf && !o.grand) mix(o); }
      else if (ra() < 0.2 && !s.offers.some(aside)) { const [cust, job] = CUSTOMERS[Math.floor(ra() * CUSTOMERS.length)]; s.offers.push(mix({ id: freeId(s, s.day * 10 + 8), cust, job, days: 3 + Math.floor(ra() * 4), need: false, made: 0 })); }
    }
    // econ 6: harbours and river works ask for armourstone; before the sorting grapple it is an order that needs it
    // (its own random stream, so the ordinary orders are the same as without it)
    if (ek(s) > 1 && s.tier >= 2 && !s.offers.some(o => o.key === 'armour') && !s.contracts.some(c => c.key === 'armour')) {
      const r2 = makeRng(s.seed + s.day * 733);
      if (r2() < (s.up.grapple ? 0.35 : 0.2)) {
        const [cust, job] = ARMOUR_JOBS[Math.floor(r2() * ARMOUR_JOBS.length)], need = !s.up.grapple;
        const days = need ? 10 + Math.floor(r2() * 6) : 5 + Math.floor(r2() * 6);
        const t = Math.max(100, Math.round(Math.max(1500, s.prodAvg || 2200) * Math.max(0.04, armourShare(s)) * days * (0.5 + r2() * 0.4) / 20) * 20);
        s.offers.push({ id: freeId(s, s.day * 10 + 9 + Math.floor(r2() * 1e6)), cust, job, key: 'armour', t, price: Math.round(PRODUCTS.armour.price * priceK(s, 'armour') * (1.12 + r2() * 0.15 + s.rep / 1000)), days, need, made: 0 });
      }
    }
    s.offersDay = s.day;
    ensureOffer(s);
  }
  // with nothing in the book that can be finished, there is always a request that can. The same one all day, so
  // declining it and coming back brings no better price. Not for a company on the original economy (its requests are as before)
  function canFinish(s, o) { const k = checklist(s, o); return k.state === 'ok' || k.state === 'do' || (k.state === 'late' && !k.big); }
  const hasOrder = (s) => s.contracts.some(c => canFinish(s, c));
  function ensureOffer(s) {
    if (ek(s) === 1 || hasOrder(s) || s.offers.some(o => !o.need && runAs(s, o.key) === s && canFinish(s, o))) return false;
    const r = makeRng(s.seed + s.day * 577), out = mixed(s), [cust, job] = CUSTOMERS[Math.floor(r() * CUSTOMERS.length)], days = 2 + Math.floor(r() * 2), f = 1.1 + r() * 0.6, pr = 1.1 + r() * 0.08;
    for (const key of Object.keys(out).filter(k => canMake(s).includes(k)).sort((a, b) => out[b] - out[a])) {
      const o = { id: freeId(s, s.day * 10 + 7), cust, job, key, t: Math.max(30, Math.round(out[key] * f * (past(s) ? byJaw(MIX, topJaw(s), 0.8) * 0.75 : 1) / 10) * 10), price: Math.round(PRODUCTS[key].price * priceK(s, key) * pr), days, need: false, made: 0 };
      if (canFinish(s, o)) { s.offers.push(o); return true; }
    }
    return false;
  }
  // The grand project: the last stretch of a motorway, three lots at once, the game's final job
  function grand2Ready(s) { const g = s.grand2; return !!g && ek(s) > 1 && !g.done && !g.active && !(s.estate && Object.values(s.estate.parked).some(x => x.g2)) && (!s.grand || s.grand.state === 'done') && topJaw(s) >= 3 && !!(s.up.kjegle || s.up.hsi) && s.stats.totalT >= g.target; }
  function grandReady(s) { return !s.grand && topJaw(s) >= 3 && (s.up.kjegle || s.up.hsi) && s.stats.totalT - (s.quarryT0 || 0) >= grandT(s, !!s.quarry); }
  function offerGrand(s) {
    { const J = lineJaw(s); if (J !== null) { const v = asJaw(s, J); offerGrand(v); s.grand = v.grand; s.offers = v.offers; return; } }   // asked of the company, not of the small jaw he happens to use today
    const mk = canMake(s), pick = (list) => list.find(k => mk.includes(k));
    const keys = [pick(['f816', 'f48', 'f032']), pick(['f1632', 'f3263', 'f032']), pick(['f63120', 'f3263', 'f032'])];
    const names = ['Lot 1: asphalt chippings', 'Lot 2: base course', 'Lot 3: sub-base and embankment'], G2 = two(s), GRAND = G2 ? Object.assign({}, Q(s).grand, { job: PHASE2[s.quarry || 0].job }) : Q(s).grand;
    const avg = Math.max(1500, s.prodAvg || 2200), days = G2 ? 30 : 24, id0 = s.day * 1000 + 777;
    s.grand = { state: 'offered', day: s.day, lots: 3, done: 0 };
    s.offers.unshift(...keys.map((k, i) => ({ id: id0 + i, cust: GRAND.cust, job: GRAND.job + ' · ' + names[i], key: k, t: Math.max(1000, Math.round(avg * (1 + s.up.lines * lineK(s)) * Math.min(0.4, advise(s, k).share) * days * 0.7 / 100) * 100), price: Math.round(PRODUCTS[k].price * priceK(s, k) * 1.32), days, need: false, made: 0, grand: true, fi: i === 0 ? 25 : undefined })));
  }
  function acceptOffer(s, id) {
    const i = s.offers.findIndex(o => o.id === id); if (i < 0) return 'gone';
    if (s.offers[i].grand) {
      // the three lots come as one contract: take them all, they do not count against the order book
      const lots = s.offers.filter(o => o.grand); s.offers = s.offers.filter(o => !o.grand);
      for (const o of lots) { o.due = s.day + o.days; o.made = 0; s.contracts.push(o); }
      s.grand.state = 'active'; s.grand.start = s.day;
      return 'ok';
    }
    if (s.offers[i].frameOf) {
      if ((s.frames || []).length >= 2) return 'full';
      const o = s.offers.splice(i, 1)[0], F = o.frameOf;
      s.frames = (s.frames || []).concat([{ id: o.id, cust: o.cust, key: o.key, tw: F.tw, price: o.price, weeks: F.weeks, left: F.weeks, done: 0, week: 0, next: s.day }]);
      framesTick(s, null);
      return 'ok';
    }
    if (bookFull(s)) return 'full';
    const o = s.offers.splice(i, 1)[0];
    o.due = s.day + o.days; o.made = 0; s.contracts.push(o);
    return 'ok';
  }
  // The order book: four ordinary orders (the grand project and frame weeks come on top). A tender bid holds a
  // place until the result comes, so a won tender always fits and the book never shows 5/4.
  const BOOK = 4, bookMax = (s) => s.up.rail ? 6 : BOOK;   // the rail siding: customers further off
  function bookUsed(s) { return s.contracts.filter(c => !c.grand && !c.frame && !c.opening).length; }
  function bookHeld(s) { return s.tender && s.tender.bid ? 1 : 0; }
  function bookFull(s) { return bookUsed(s) + bookHeld(s) >= bookMax(s); }
  // Cancel an accepted order. Free on the day it was taken (nothing delivered yet); after that the
  // customer charges 10% of what is still undelivered and your reputation drops. The motorway goes as one.
  function cancelTerms(s, id) {
    const c = s.contracts.find(x => x.id === id); if (!c) return null;
    const set = c.grand ? s.contracts.filter(x => x.grand) : [c];
    const fresh = set.every(x => !x.made && x.due - x.days >= s.day);
    const fee = fresh ? 0 : Math.round(set.reduce((a, x) => a + Math.max(0, x.t - x.made) * x.price * 0.1, 0));
    return { set, fee, rep: fresh ? 0 : c.grand ? 10 : 4 };
  }
  function cancelContract(s, id) {
    const T = cancelTerms(s, id); if (!T) return null;
    s.contracts = s.contracts.filter(x => !T.set.includes(x));
    s.money -= T.fee; s.rep = Math.max(0, s.rep - T.rep);
    s.stats.cancelled = (s.stats.cancelled || 0) + T.set.length;
    if (T.set[0].grand && s.grand) s.grand = { state: 'declined', day: s.day };
    return T;
  }
  // A bigger jaw or a cone no longer makes some of what he sold before. The requests for that stone go from the desk: they stood there as if he could take them.
  // The orders he has taken stay as they are. was: canOffer() before the purchase
  const canOffer = (s) => s.offers.filter(o => !o.need && checklist(s, o).state !== 'cant');
  function afterBuy(s, was) {
    if (ek(s) === 1) return; const n = s.offers.length; s.offers = s.offers.filter(o => o.grand || !(was.includes(o) && checklist(s, o).state === 'cant' && jawFor(s, o) === null)); if (s.offers.length < n) ensureOffer(s);
  }
  function declineOffer(s, id) { const o = s.offers.find(x => x.id === id); if (o && o.grand) { s.offers = s.offers.filter(x => !x.grand); s.grand = { state: 'declined', day: s.day }; return; } s.offers = s.offers.filter(o => o.id !== id); }

  // ---------- money ----------
  // what a machine is worth is what it cost: things bought before the upgrade to econ 6 keep their old value
  // (no windfall in loans, trade-in or a rescue sale from the upgrade itself)
  const oldJaw = (s, t) => { const V = s.oldKit === false ? null : s.veteran; return !!V && (V.tier === t || (Array.isArray(V.jaws) && V.jaws.includes(t))); };   // a jaw from before the upgrade
  function paidK(s, id) { const V = s.oldKit === false ? null : s.veteran; return V && (id === 'tier' ? oldJaw(s, s.tier) : (V.owned || []).includes(id)) ? 1 : ek(s); }
  // Half price on the first steps (Ørjan, 1.1.2027). What he bought before that keeps the value he paid: s.dear names it, for loans, part exchange and a sale.
  // Bought again, it is worth today's price. s.cut: this company has been through it
  const isDear = (s, id) => Array.isArray(s.dear) && s.dear.includes(id);
  function healCut(s) { if (s.cut) return; s.cut = 1; const D = UPGRADES.filter(u => u.was && owned(s, u.id)).map(u => u.id); for (const T of TIERS) if (T.was && hasJaw(s, T.id)) D.push('T' + T.id); if (D.length) s.dear = D; }
  const notDear = (s, id) => { if (isDear(s, id)) { s.dear = s.dear.filter(x => x !== id); if (!s.dear.length) delete s.dear; } };
  const jawCost = (s, id) => isDear(s, 'T' + id) ? TIERS[id].was : TIERS[id].price || 180000;
  function valueOf(s, u) { return listOf(s, u) * (u.was && isDear(s, u.id) ? u.was / u.price : 1) / ek(s) * paidK(s, u.id) * (kitId(u.id) && owned(s, u.id) ? kitWorth(kitOf(s, u.id), kitId(u.id)) : 1); }
  // sizes of the same thing, small to big: only the biggest one stands there. One may be skipped: up.skip names those that were never
  // bought, so that nobody borrows on them or sells them
  const CHAINS = [['breaker', 'breaker2'], ['loader2', 'loader3', 'loader4']], CONE_OF = ['kjegle', 'cone1', 'cone2', ...HSI_IDS, ...FINE_IDS], chainOf = (id) => CHAINS.find(C => C.includes(id));
  const skipped = (up) => Array.isArray(up.skip) ? up.skip : [];
  function setSkip(up, L) { if (L.length) up.skip = L; else delete up.skip; }
  function bought(s, id) { return owned(s, id) && !skipped(s.up).includes(id); }
  function tierValue(s) { return jawCost(s, s.tier) * paidK(s, 'tier'); }
  const hasJaw = (s, id) => s.tier === id || !!(s.jaws && s.jaws[id]), topJaw = (s) => Math.max(s.tier, ...Object.keys(s.jaws || {}).map(Number));
  // the jaw in use goes in part exchange for a bigger one, or he pays the full price and keeps both. For a smaller one it is always kept
  const jawTrade = (s, T) => T.id < s.tier || T.prim || isPrim(s.tier) ? 0 : jawWorth(s, s.tier);
  // what a used jaw fetches, in part exchange or sold from the yard: 60% of what it cost in perfect order, down to 35% worn out, with what was
  // bought for it. The PE-400 is an old machine from the start and always fetches the same (it sets the pace of the first days)
  function jawState(s, id) { const j = id === s.tier ? s : s.jaws && s.jaws[id]; if (j && isPrim(id)) return primLife(s, TIERS[id].prim); return j ? 0.45 * j.bearing + 0.35 * plateLife(j) + 0.2 * j.vbelt : 0; }
  function jawWorth(s, id) {
    const T = TIERS[id], own = id === s.tier ? s.up : s.jaws && s.jaws[id]; if (!T || !own || s.gift === id) return 0;   // (gift: the jaw of the Head Start has no money in it, or it could be sold in one new company after another)
    const kit = (k) => valueOf(Object.assign({}, s, { tier: id }), UPGRADES.find(u => u.id === k)), cost = jawCost(s, id) * (oldJaw(s, id) ? 1 : ek(s));
    if (T.prim) return Math.round(cost * kitWorth(kitOf(s, T.prim), T.prim) * (0.35 + 0.25 * jawState(s, id)));
    if (!id) return Math.round(cost * TRADE);
    return Math.round((cost + (own.hydro && !T.hydroStd ? kit('hydro') : 0) + (own.mobile ? kit('mobile') : 0)) * (0.35 + 0.25 * clamp(jawState(s, id), 0, 1)));
  }
  // with the gyratory or the sizer in use, the last of his jaws stays: it is what he runs when that one stands
  const jawKept = (s, id) => isPrim(s.tier) && !isPrim(id) && Object.keys(s.jaws || {}).filter(k => !isPrim(k)).length < 2;
  // sells a jaw that stands in the yard; the one in use cannot be sold
  function sellJaw(s, id) {
    if (id === s.tier || !s.jaws || !s.jaws[id]) return 'no'; if (jawKept(s, id)) return 'last'; s.money += jawWorth(s, id); if (isPrim(id)) { setKit(s.up, TIERS[id].prim, null); if (s.sta) delete s.sta.set[TIERS[id].prim]; }
    const o = Object.assign({}, s.jaws); delete o[id]; if (Object.keys(o).length) s.jaws = o; else delete s.jaws; return 'ok';
  }
  // what he loses with it besides the money: the orders only that one can fill, and whether the extra lines keep its pace
  function jawLoss(s, id) {
    const t = Object.assign({}, s, { jaws: Object.assign({}, s.jaws) }); delete t.jaws[id];
    return { orders: s.contracts.filter(c => !canFinish(s, c) && jawFor(s, c) !== null && jawFor(t, c) === null).length, lines: !!s.up.lines && lineJaw(s) === id };
  }
  function machineValue(s) {   // the machines at the quarry you run: those under a manager are not security for a loan
    let v = tierValue(s); for (const k in s.jaws || {}) v += jawCost(s, +k) * (oldJaw(s, +k) ? 1 : ek(s)) + (s.jaws[k].mobile ? valueOf(Object.assign({}, s, { tier: +k }), UPGRADES.find(u => u.id === 'mobile')) * 0.6 : 0) + (s.jaws[k].hydro ? valueOf(Object.assign({}, s, { tier: +k }), UPGRADES.find(u => u.id === 'hydro')) * 0.6 : 0);
    for (const u of UPGRADES) if (bought(s, u.id)) v += valueOf(s, u) * 0.6;
    return v;
  }
  function loanLimit(s) { return Math.round((200000 + machineValue(s) * 0.55) / 10000) * 10000; }
  // a cone he owns, in use or not
  const hasConeOf = (u, i) => !!u.kjegle && ((u.cone || 0) === i || !!(obj(u.cones) && u.cones[i]));
  // the cone in use is put aside with its parts, its settings and its wear
  function stowCone(s) {
    const up = s.up, c = {}; if (obj(up.kit) && up.kit.cone) c.kit = up.kit.cone; const S = s.sta && s.sta.set && s.sta.set.cone; if (S) { c.set = S; const set = Object.assign({}, s.sta.set); delete set.cone; s.sta = Object.assign({}, s.sta, { set }); }
    up.cones = Object.assign({}, up.cones, { [up.cone || 0]: c });
  }
  // takes a cone he owns into use
  function useCone(s, i) {
    const up = s.up, c = obj(up.cones) && up.cones[i]; if (!up.kjegle || !c || (up.cone || 0) === i) return 'no';
    stowCone(s); const o = Object.assign({}, up.cones); delete o[i]; up.cones = o; up.cone = i; setKit(up, 'cone', c.kit || null);
    if (c.set) { s.sta = s.sta || { set: {}, seen: {} }; s.sta = Object.assign({}, s.sta, { set: Object.assign({}, s.sta.set, { cone: c.set }) }); }
    return 'ok';
  }
  // what a used cone fetches, by the same rule as a jaw: its liners are what wears
  function coneState(s, i) { const cur = (s.up.cone || 0) === i, S = cur ? s.sta && s.sta.set && s.sta.set.cone : obj(s.up.cones) && s.up.cones[i] && s.up.cones[i].set; return S && (S.size === undefined || S.size === i) && S.wear > 0 ? clamp(1 - S.wear, 0, 1) : 1; }
  function newLiners(s) { const q = s.sta && s.sta.set && s.sta.set.cone; if (!q || !(q.wear > 0)) return 'no'; q.wear = 0; delete q.fit; if (q.bars) { q.bars = [0, 0, 0, 0]; q.broken = [0, 0, 0, 0]; q.side = 0; if (q.crk) { q.crk = [0, 0, 0, 0]; q.grw = 0; } else q.lin = 0; q.rot = 0; } if (q.shells) q.shells = [0, 0]; return 'ok'; }   // between shifts
  function coneWorth(s, i) { return hasConeOf(s.up, i) ? Math.round(valueOf(s, UPGRADES.find(u => u.id === CONE_OF[i])) * (0.35 + 0.25 * coneState(s, i))) : 0; }
  // sells a cone that is not in use
  function sellCone(s, i) {
    const up = s.up; if (!obj(up.cones) || !up.cones[i] || (up.cone || 0) === i) return 'no'; s.money += coneWorth(s, i);
    const o = Object.assign({}, up.cones); delete o[i]; up.cones = o; return 'ok';
  }
  function owned(s, id) {
    const u = s.up;
    switch (id) {
      case 'vfd': return u.vfd; case 'early': return u.early; case 'autogrease': return u.autogrease; case 'lights': return u.lights; case 'sales': return u.sales; case 'stockloader': return u.stockloader; case 'breaker': return u.breaker >= 1; case 'breaker2': return u.breaker >= 2; case 'hydro': return u.hydro; case 'magnet': return u.magnet;
      case 'loader2': return u.loader >= 1; case 'loader3': return u.loader >= 2; case 'loader4': return u.loader >= 3; case 'blast': return u.blast; case 'dust': return u.dust;
      case 'sikt': return u.sikt; case 'kjegle': return hasConeOf(u, 0); case 'line': return false;
      case 'cone1': return hasConeOf(u, 1); case 'cone2': return hasConeOf(u, 2); case 'hsi1': return hasConeOf(u, 3); case 'hsi2': return hasConeOf(u, 4); case 'hsi3': return hasConeOf(u, 5); case 'mill1': return hasConeOf(u, 6); case 'rolls1': return hasConeOf(u, 7);
    }
    return !!u[id];
  }
  const TRADE = 0.32;   // what an old machine fetches in part exchange, of what it cost
  // The economy (14.12.2026): a new company pays ECON_NEW× for crushers, equipment and moving quarry, and the grand project
  // needs ten times the tonnes, so the road to the finale takes about five times as many shifts. A company started
  // before that keeps econ 1 (the old prices and goals) for good.
  function ek(s) { return (s && s.econ) || 1; }
  function grandT(s, other) { return (ek(s) > 1 ? 2000000 : 200000) * (other ? 0.6 : 1); }
  function tierPrice(s, T) { return (T.price || 180000) * ek(s); }
  function moveCost(s, q) { return q.move * ek(s); }
  function starDays(s) { return ek(s) > 1 ? [360, 520] : [220, 320]; }
  // what it costs on its own, and before anything goes in part exchange
  function listOf(s, u) {
    const k = ek(s);
    if (u.id === 'hydro') return ([0, 240000, 620000, 1100000, 1600000][s.tier] || 0) * k;
    if (u.id === 'line') return u.price * (s.up.lines + 1) * k;
    if (u.id === 'mobile') return ([0, 380000, 720000, 1300000, 1300000][s.tier] || 0) * k;
    return u.price * k;
  }
  // ---------- the kit of a machine (docs/PLANT.md C): bought bare it is worked by hand, and the parts are bought one by one ----------
  // up.kit = { cone: { auto, vfd, hydro, guard }, … }, by station (stations.js). No entry for a machine he owns = the whole kit: what was bought
  // before there were kits, and everything bought fully equipped. The jaw has its own upgrades
  // w: its part of the kit's price, in about the relation the same things have for a jaw (breaker, hydraulics, magnet and detector, converter)
  const PARTS = {
    breaker: { w: 0.36, name: 'Hydraulic breaker', text: 'Breaks big blocks while it runs. Takes the place of the sledge.' },
    auto: { w: 0.14, name: 'Feed control', text: 'A driver who keeps the stone coming: the AUTO button. The crew needs it too.' },
    vfd: { w: 0.06, name: 'Variable-speed feeder', text: 'A slider for the feed instead of five fixed steps.' },
    hydro: { w: 0.28, name: 'Hydraulic adjustment', text: 'Change the gap while it runs. An overload clears itself.' },
    guard: { w: 0.16, name: 'Magnet and metal detector', text: 'Takes steel off before it goes in.' } };
  const ORDER_OF = Object.keys(PARTS);
  // the parts each machine can have: KIT on its definition (stations.js), or this table where it says nothing. The VSI sees no big blocks and
  // (a machine that is not open is run by the crew, whole: no kit, no parts, one price.)
  // has no gap to set; trucks tip straight into the gyratory: no feeder, and no belt for a magnet
  const KIT_OF = {}, TABLE = { cone: ORDER_OF, hsi: ORDER_OF, vsi: ['auto', 'vfd', 'guard'], mill: ORDER_OF, sizer: ORDER_OF, rolls: ['auto', 'vfd', 'hydro', 'guard'], gyr: ['breaker', 'auto', 'hydro'] };   // (the gyratory and the sizer as the machine at the face: TIERS[4.5] and TIERS[2.5])
  for (const m in TABLE) Object.defineProperty(KIT_OF, m, { enumerable: true, get() { if (!isOpen(m) && !PRIM_T[m]) return undefined; const d = typeof Stations !== 'undefined' && Stations.get(m), L = d && Array.isArray(d.KIT) ? ORDER_OF.filter(p => d.KIT.includes(p)) : []; return L.length ? L : TABLE[m]; } });
  // parts that make no sense at a machine in the cone's place: it lacks them, and nobody is asked to pay for them. Stone up to 120 mm needs no breaker; the grate of a mill is set with the mill open
  const LACKS = { mill1: ['breaker', 'hydro'], rolls1: ['breaker'] }, lacks = (s, id) => LACKS[CONE_OF.includes(id) ? id : id === 'cone' && s && s.up ? CONE_OF[s.up.cone || 0] : ''] || [];
  const BARE = 0.72, ALONE = 0.68, LOOSE = 1.1;   // a bare machine: of the price, and of what the crew makes with it alone. LOOSE: what the parts cost one by one against the difference
  const kitId = (id) => CONE_OF.includes(id) ? 'cone' : KIT_OF[id] ? id : null, partW = (m, p) => PARTS[p].w / KIT_OF[m].reduce((a, x) => a + PARTS[x].w, 0);
  // what is fitted: always all the keys. A part this machine does not have, or that came into the game later, is true: nothing is locked for want of it. id: a station or an item
  function kitOf(s, id) { const m = kitId(id) || id, ci = CONE_OF.indexOf(id), away = ci >= 0 && s && s.up && s.up.kjegle && (s.up.cone || 0) !== ci && obj(s.up.cones) && s.up.cones[ci], K = away ? away.kit : s && s.up && obj(s.up.kit) ? s.up.kit[m] : null, o = {}, L = KIT_OF[m] || []; for (const p of ORDER_OF) o[p] = !obj(K) || !L.includes(p) || K[p] === undefined || !!K[p]; for (const p of lacks(s, id)) o[p] = true; return o; }
  function kitMissing(s, id) { const m = kitId(id) || id, K = kitOf(s, m); return KIT_OF[m] ? KIT_OF[m].filter(p => !K[p]) : []; }
  function kitWorth(K, m, lo = BARE) { const no = KIT_OF[m].filter(p => !K[p]); return no.length ? 1 - (1 - lo) * no.reduce((a, p) => a + partW(m, p), 0) : 1; }   // BARE … 1
  function kitShare(s, id) { const m = kitId(id) || id; if (PRIM_T[m] && !isOpen(m)) return 1; return KIT_OF[m] ? kitWorth(kitOf(s, m), m, ALONE) : 1; }   // of the whole income, when the crew runs it alone
  function kitRun(s, id, D) { const k = kitShare(s, id); return k < 1 && D ? k + (1 - k) * ranWell(D, id) : k; }   // well run by himself it does what a full one does
  // the kit a new machine starts with: a cone takes over that of the impact crusher it is traded for, and the other way round. Another cone keeps its own. full = everything
  function kitNext(s, id, bare) { const m = kitId(id); if (!m || !bare) return null; const old = m === 'cone' ? (s.up.hsi && !s.up.kjegle ? 'hsi' : null) : m === 'hsi' && s.up.kjegle ? 'cone' : null; if (old && !kitMissing(s, old).length) return null; const o = {}, K = old && kitOf(s, old); for (const p of KIT_OF[m]) o[p] = !!K && KIT_OF[old].includes(p) && K[p] || lacks(s, id).includes(p); return KIT_OF[m].every(p => o[p]) ? null : o; }
  function setKit(up, m, K) { const all = Object.assign({}, obj(up.kit) ? up.kit : {}); if (K) { all[m] = {}; for (const p of KIT_OF[m]) all[m][p] = !!K[p]; } else delete all[m]; if (Object.keys(all).length) up.kit = all; else delete up.kit; }   // (a new object: copies of the company share the old one)
  // a missing part of a machine he owns: { id, part, price, name, text, hint }, or null
  function kitOffer(s, id, part) {
    const m = kitId(id) || id, buy = m === 'cone' ? CONE_OF[s.up.cone || 0] : m, pt = PRIM_T[m]; if (!KIT_OF[m] || !(pt ? hasJaw(s, pt) || owned(s, buy) : owned(s, buy)) || !kitMissing(s, m).includes(part)) return null;
    const P = m === 'cone' && part === 'guard' && isHsi(s) ? Object.assign({}, PARTS.guard, { name: 'Metal detector', text: 'Stops the feeder when steel comes, so that you can lift it off with the chain.' }) : m === 'cone' && part === 'hydro' && isHsi(s) ? Object.assign({}, PARTS.hydro, { text: 'Change the gap while it runs. Clear opens the aprons and empties it.' }) : PARTS[part], base = pt && hasJaw(s, pt) ? TIERS[pt].price : listOf(s, UPGRADES.find(u => u.id === buy)) / ek(s), price = Math.ceil(base * (1 - BARE) * LOOSE * partW(m, part) / 100) * 100 * ek(s);
    return { id: m, part, price, name: P.name, text: P.text, hint: `${P.name} is not fitted. Buy it in the Shop.` };
  }
  function buyKit(s, id, part) {
    const o = kitOffer(s, id, part); if (!o) return 'no'; if (!(s.money >= o.price)) return 'money';
    s.money -= o.price; const K = kitOf(s, o.id); K[part] = true; setKit(s.up, o.id, KIT_OF[o.id].every(p => K[p]) ? null : K); if (prim(s) === o.id) s.up.hydro = K.hydro; if (obj(s.trial) && ((/^T/.test(s.trial.id) ? TIERS[s.trial.id.slice(1)].prim : kitId(s.trial.id)) === o.id)) s.trial.paid += o.price; s.stats.upgrades = (s.stats.upgrades || 0) + 1; return 'ok';
  }
  // a cone takes the place of an impact crusher and the other way round: the old one is traded in like an old jaw, for half the new price at most
  function tradeOf(s, id, bare) {
    const u = UPGRADES.find(x => x.id === id), cone = CONE_OF.includes(id), old = id === 'hsi' && s.up.kjegle ? CONE_OF[s.up.cone || 0] : cone && s.up.hsi && !s.up.kjegle ? 'hsi' : null;
    return old ? { id: old, kr: Math.min(Math.round(valueOf(s, UPGRADES.find(x => x.id === old)) * TRADE), Math.round(newOf(s, u, bare) / 2)) } : null;
  }
  // bare: a machine at the price without the parts it will not have
  function newOf(s, u, bare) { const K = kitNext(s, u.id, bare); return K ? Math.round(listOf(s, u) * kitWorth(K, kitId(u.id))) : listOf(s, u); }
  function priceOf(s, u, bare) { const T = tradeOf(s, u.id, bare); return newOf(s, u, bare) - (T ? T.kr : 0); }
  const has = (s, n) => n === 'sec' ? !!(s.up.kjegle || s.up.hsi) : n === 'T1' ? topJaw(s) >= 1 : owned(s, n);
  // everything about buying one item, whatever the company has: { state, price, parts: [{ id, price }], trade }
  //   buy: for sale. parts: what is bought, in order; what it cannot do without comes first, and price is the sum
  //   own · have: a jaw he owns that is not in use · small: a bigger one stands there already · econ: only in the longer economy · no: not in this build, or not for this jaw
  //   jaw: not for the jaw in use, but for another one he has
  //   soon: not in this release (isOpen); an impact crusher or a VSI he already has goes on as before (27.12.2026)
  // id: an item in UPGRADES, or 'T0'…'T4' for a jaw. bare: the machines without their kits (a kit he has already comes along). Nothing in s changes
  const JAW_ID = /^T(\d(?:\.5)?)$/, primPrice = (s, T, bare) => Math.round(tierPrice(s, T) * (bare ? kitWorth({}, T.prim) : 1));
  function offer(s, id, bare) {
    const O = (state, more) => Object.assign({ id, state, price: 0, parts: [], trade: null }, more), jaw = JAW_ID.exec(id);
    if (jaw) {
      const T = TIERS[+jaw[1]]; if (!T) return O('no'); if (T.id === s.tier) return O('own'); if (hasJaw(s, T.id)) return O('have'); if (T.prim && !(typeof Stations !== 'undefined' && Stations.beta() && built(T.prim))) return O('soon'); if (T.econ && ek(s) < T.econ) return O('econ'); if (T.prim) { const price = primPrice(s, T, bare); return O('buy', { price, parts: [{ id, price }] }); }
      const kr = jawTrade(s, T), price = tierPrice(s, T) - kr; return O('buy', { price, parts: [{ id, price }], trade: kr ? { id: 'T' + s.tier, kr } : null, keep: kr ? price + kr : 0 });   // keep: the price without the part exchange
    }
    const u = UPGRADES.find(x => x.id === id), C = chainOf(id); if (!u || (LINES[id] && !built(id))) return O('no');
    if (LINES[id] && !isOpen(id)) return O('soon');
    if (CONE_OF.includes(id) && owned(s, id)) return O(CONE_OF[s.up.cone || 0] === id ? 'own' : 'have');
    if (FINE_IDS.includes(id) && !fineOpen()) return O('soon');
    if (owned(s, id)) return O(C && C.slice(C.indexOf(id) + 1).some(x => owned(s, x)) ? 'small' : 'own');
    if (id in SECOND && !isOpen(id)) return O('soon');
    if (id === 'line' && s.up.lines >= 2) return O('own');
    if (u.econ && ek(s) < u.econ) return O('econ');
    if ((id === 'hydro' || id === 'mobile') && isPrim(s.tier)) return O('no');   // (the gyratory and the sizer have their own hydraulics, and stand where they stand)
    if ((id === 'hydro' || id === 'mobile') && s.tier === 0 && topJaw(s) >= 1) return O('jaw');   // it goes on a bigger jaw: he has one, but it is not in use
    if (id === 'mobile' && s.tier > 3) return O('no');   // too heavy to walk
    const t = Object.assign({}, s, { up: Object.assign({}, s.up), veteran: s.veteran && Object.assign({}, s.veteran), sta: s.sta }), parts = [], trade = tradeOf(s, id, bare);
    const add = (x) => {
      const j = /^T(\d)$/.exec(x); if (j) { const T = TIERS[+j[1]], price = tierPrice(t, T) - jawTrade(t, T); parts.push({ id: x, price }); putTier(t, T); return; }
      const v = UPGRADES.find(q => q.id === x); for (const n of v.need || []) if (!has(t, n)) add(n === 'sec' ? 'kjegle' : n);
      parts.push({ id: x, price: priceOf(t, v, bare) }); putUp(t, x, bare);
    };
    add(id); return O('buy', { price: parts.reduce((a, p) => a + p.price, 0), parts, trade });
  }
  // buys an item with everything it cannot do without, or nothing at all
  function buyUpgrade(s, id, bare) {
    const o = offer(s, id, bare); if (o.state !== 'buy' || /^T/.test(id)) return 'no'; if (!(s.money >= o.price)) return 'money';
    const was = canOffer(s), from = s.up.kjegle ? s.up.cone || 0 : null; s.money -= o.price; for (const p of o.parts) if (/^T/.test(p.id)) putTier(s, TIERS[+p.id[1]]); else { putUp(s, p.id, bare); s.stats.upgrades = (s.stats.upgrades || 0) + 1; }
    if (CONE_OF.includes(id) && !o.trade) startTrial(s, id, o.parts[o.parts.length - 1].price, { from }); else if (s.trial && (id === 'hydro' || id === 'mobile') && s.trial.id === 'T' + s.tier) s.trial.paid += o.price;   // (what he puts on a machine on trial goes back with it)
    afterBuy(s, was); return 'ok';
  }
  function putUp(s, id, bare) {
    const m = kitId(id), K = kitNext(s, id, bare);
    const up = s.up, C = chainOf(id), skip = skipped(up).filter(x => x !== id).concat(C ? C.slice(0, C.indexOf(id)).filter(x => !owned(s, x)) : []);
    if (id === 'breaker') up.breaker = 1; else if (id === 'breaker2') up.breaker = 2;
    else if (id === 'loader2') up.loader = 1; else if (id === 'loader3') up.loader = 2; else if (id === 'loader4') up.loader = 3;
    else if (id === 'line') up.lines++;
    else if (CONE_OF.includes(id)) { if (up.kjegle) stowCone(s); else up.cones = {}; up.kjegle = true; up.hsi = false; up.cone = CONE_OF.indexOf(id); const o = Object.assign({}, up.cones); delete o[up.cone]; up.cones = o; }   // the one he had stays his
    else if (id === 'hsi') { up.hsi = true; up.kjegle = false; if (up.cone) up.cone = 0; delete up.cones; }
    else up[id] = true;
    if (m) { if (m === 'hsi' || m === 'cone') setKit(up, m === 'hsi' ? 'cone' : 'hsi', null); setKit(up, m, K); }
    setSkip(up, skip);
    notDear(s, id); if (s.veteran && s.veteran.owned) s.veteran.owned = s.veteran.owned.filter(x => x !== id);   // bought again after a rescue: at today's price, with today's value and income
  }
  // any bigger crusher can be bought, not only the next one: whoever saves up may skip a size (to: the wanted tier)
  // What a gyratory or a sizer still lacks at his quarry, said on the card before he pays: [text]. It runs without, but not well (docs/PRIMARY.md)
  function primNeeds(s, id) {
    const T = TIERS[id], own = s.up.loader || 0, L = []; if (own < 3 || !s.up.truck2) { const m = primFeed(s), full = DEF_T[id]; if (m < 0.95) L.push(`${own < 3 ? `Your truck carries ${[15, 25, 40, 60][own]} t. This one wants two 60 t haulers.` : 'You have one truck. This one wants two.'} With what you have: about ${n0(Math.round(full * m / 100) * 100)} t a shift, not ${n0(full)} t.`); }
    if (!s.up.sikt) L.push(`No screening plant: all of it goes in one pile, and the market takes about ${n0(demand(Object.assign({}, s, { tier: id }), 'k0250', s.day))} t of that a day.`);
    else if (!s.up.kjegle && !s.up.hsi) L.push('No cone crusher: the stone over 32 mm is sold as it is.');
    if (T.prim === 'sizer') { const d = deposit(s), W = Object.values(d).reduce((a, b) => a + b, 0) || 1, hard = Object.keys(d).reduce((a, k) => a + (MATS[k] && MATS[k].is50 > 8 ? d[k] : 0), 0) / W; if (hard > 0.3) L.push(`${Math.round(hard * 100)}% of your rock is hard. It wears the teeth fast, and big hard blocks stop them.`); }
    return L;
  }
  // how much of its work his trucks can bring it, 0 to 1: what they carry, and how long he waits for the only one
  const primFeed = (s) => Math.min(1, [0.3, 0.5, 0.75, 1][s.up.loader || 0] * (s.up.truck2 ? 1.5 : 0.75));
  function buyTier(s, to, keep, bare) {
    const next = to == null ? nextTier(s) : TIERS[to]; if (!next || hasJaw(s, next.id) || (next.econ && ek(s) < next.econ)) return 'no';
    if (next.prim) { const p = offer(s, 'T' + next.id, bare); if (p.state !== 'buy') return 'no'; if (!(s.money >= p.price)) return 'money'; s.money -= p.price; const from = s.tier; setKit(s.up, next.prim, bare ? {} : null); if (s.sta) delete s.sta.set[next.prim]; putTier(s, next, true); startTrial(s, 'T' + next.id, p.price, { from }); return 'ok'; }   // (the jaw he has always stays his)
    const trade = keep ? 0 : jawTrade(s, next);
    const p = tierPrice(s, next) - trade; if (!(s.money >= p)) return 'money';
    const was = canOffer(s), from = s.tier, old = trade ? { tier: from, j: jawAsIs(s) } : null; s.money -= p; putTier(s, next, keep); startTrial(s, 'T' + next.id, p, { from, old }); afterBuy(s, was); return 'ok';
  }
  // ---------- Head Start (in-app purchase, Ørjan 1.1.2027): the PE-900, the screening plant and the 25 t dump truck, once in each company. He gets what he lacks; the account is not touched,
  // the jaw he has stays his, and the one he gets has no trade-in value (jawWorth). s.hs: true used, false he chose to begin from the bottom
  const headLacks = (s) => [topJaw(s) < 2 && 'T2', !owned(s, 'sikt') && 'sikt', !((s.up.loader || 0) >= 1) && 'loader2'].filter(Boolean);
  function headStart(s) {
    const L = s.hs || s.over ? [] : headLacks(s); if (!L.length) return 'no'; const was = canOffer(s);
    for (const id of L) if (id === 'T2') { putTier(s, TIERS[2], true); s.gift = 2; } else putUp(s, id);
    s.hs = true; afterBuy(s, was); return 'ok';
  }
  // ---------- on trial (Ørjan, 1.1.2027): a crusher he is not happy with goes back after one shift, for all but 5 % of what he paid (all of it if he has not run a shift). What went in part
  // exchange comes back to him. Once for each machine: else the big ones could be hired for next to nothing
  const TRIAL_FEE = 0.05, isCrusher = (id) => /^T/.test(id) || CONE_OF.includes(id);
  function startTrial(s, id, paid, o) { if ((s.tried || []).includes(id)) { delete s.trial; return; } s.trial = Object.assign({ id, paid, days: s.stats.days || 0 }, o); }
  const trialOpen = (s, id) => isCrusher(id) && !(s.tried || []).includes(id);
  // what he gets for the machine id now, or null: { back, fee, used }
  function trialOf(s, id) {
    const t = s.trial; if (!obj(t) || t.id !== id || !(t.paid >= 0)) return null; const n = (s.stats.days || 0) - t.days; if (n > 1 || n < 0) return null;
    if (/^T/.test(id) ? !hasJaw(s, +id.slice(1)) : !hasConeOf(s.up, CONE_OF.indexOf(id))) return null; const fee = n ? Math.round(t.paid * TRIAL_FEE / 100) * 100 : 0; return { back: t.paid - fee, fee, used: n, old: t.old ? t.old.tier : null };
  }
  function giveBack(s, id) {
    const r = trialOf(s, id), t = s.trial; if (!r) return 'no';
    if (/^T/.test(id)) {
      const k = +id.slice(1), T = TIERS[k]; if (t.old) s.jaws = Object.assign({}, s.jaws, { [t.old.tier]: t.old.j });
      if (s.tier === k) { const L = Object.keys(s.jaws || {}).map(Number).filter(x => x !== k), to = L.includes(t.from) ? t.from : Math.max(...L); if (!L.length || useJaw(s, to) !== 'ok') return 'no'; }
      const o = Object.assign({}, s.jaws); delete o[k]; if (Object.keys(o).length) s.jaws = o; else delete s.jaws; if (T.prim) { setKit(s.up, T.prim, null); if (s.sta) delete s.sta.set[T.prim]; }
    } else {
      const i = CONE_OF.indexOf(id), up = s.up;
      if ((up.cone || 0) === i) { const L = Object.keys(up.cones || {}).map(Number), to = L.includes(t.from) ? t.from : L[0]; if (to === undefined) { setKit(up, 'cone', null); if (s.sta && s.sta.set) { const q = Object.assign({}, s.sta.set); delete q.cone; s.sta = Object.assign({}, s.sta, { set: q }); } up.kjegle = false; up.cone = 0; delete up.cones; if (s.at === 'cone') delete s.at; } else useCone(s, to); }
      if (up.cones) { const o = Object.assign({}, up.cones); delete o[i]; up.cones = o; }
    }
    s.money += r.back; delete s.trial; s.tried = (s.tried || []).concat(id); return 'ok';
  }
  // the jaw in use is put in the yard with everything on it
  const jawAsIs = (s) => { const j = { hydro: !!s.up.hydro, mobile: !!s.up.mobile, since: s.day, offDay: s.day, offers: s.offers.filter(o => !o.grand) }; for (const k of JAW) if (s[k] !== undefined) j[k] = s[k]; return j; };
  function stowJaw(s) { s.jaws = Object.assign({}, s.jaws, { [s.tier]: jawAsIs(s) }); }
  // the requests on the desk were asked of a crusher of another size. Each jaw has its own; what was there the same day comes back as he left it, so changing
  // back and forth gives no new ones. The grand project stays where it is, and so do all orders he has taken
  const markHist = (s) => { for (const h of s.hist) if (h.jaw === undefined && h.at !== 'cone') h.jaw = s.tier; };   // the days before there were several: made with this one
  function deskFor(s, j) {
    s.offers = s.offers.filter(o => o.grand); if (!j || j.offDay !== s.day || !Array.isArray(j.offers)) { genOffers(s); return; }
    for (const o of j.offers) { o.id = freeId(s, o.id); s.offers.push(o); } s.offersDay = s.day; ensureOffer(s);
  }
  // takes a jaw he owns into use
  function useJaw(s, id) {
    const j = s.jaws && s.jaws[id]; if (!j || s.tier === id) return 'no'; markHist(s); stowJaw(s); const o = Object.assign({}, s.jaws); delete o[id]; s.jaws = o; s.tier = id;
    wearJaw(s, j); if (s.lastGrease === undefined) s.lastGrease = s.day - 1; else if (j.since) s.lastGrease += Math.max(0, s.day - j.since);   // (standing still wears no bearings)
    deskFor(s, j); return 'ok';
  }
  function wearJaw(s, j) { for (const k of JAW) if (j[k] === undefined) delete s[k]; else s[k] = j[k]; s.greased = !!s.greased; s.bench = s.bench || 'mixed'; if (s.feedLv === undefined) s.feedLv = 3; s.up.hydro = prim(s) ? kitOf(s, prim(s)).hydro : !!j.hydro; s.up.mobile = !!j.mobile; }
  // the company as it would be with another of its jaws in use: a copy, for looking ahead
  function asJaw(s, id) { const j = s.jaws && s.jaws[id]; if (!j || s.tier === id) return s; const v = Object.assign({}, s, { up: Object.assign({}, s.up) }); stowJaw(v); delete v.jaws[id]; v.tier = id; wearJaw(v, j); return v; }
  // the other jaws that can fill an order he has taken, the biggest first (null: none)
  function jawFor(s, o) { for (const id of Object.keys(s.jaws || {}).map(Number).sort((a, b) => b - a)) { const v = asJaw(s, id); v.at = undefined; if (['ok', 'do'].includes(checklist(v, o, true).state)) return id; } return null; }
  function putTier(s, next, keep) {
    notDear(s, 'T' + next.id);
    const V = s.veteran; if (V && V.tier === next.id) V.tier = null; if (V && Array.isArray(V.jaws)) V.jaws = V.jaws.filter(x => x !== next.id);   // bought again at today's price: today's value
    const stow = keep || next.id < s.tier || isPrim(s.tier) || s.gift === s.tier; if (s.gift === next.id) delete s.gift; if (stow) { markHist(s); stowJaw(s); s.guard = 1; delete s.lastMain; delete s.carryT; delete s.carryS; s.greased = false; s.lastGrease = s.day - 1; s.blastPlan = 'normal'; s.prodAvg = 0; s.feedLv = 3; delete s.feedMm; delete s.lastHist; delete s.lastCss; }
    s.tier = next.id;
    delete s.gap0; s.wearM = null; s.wearF = null; s.plates0 = 0; s.hiMn = false; s.turnedM = s.turnedF = false; s.up.hydro = next.prim ? kitOf(s, next.prim).hydro : !!next.hydroStd; s.up.mobile = false; s.bench = 'mixed'; s.spareToggle = 0;
    s.css = Math.round((next.css[0] + next.css[1]) / 2 / 5) * 5; s.bearing = 1; s.vbelt = 1; if (stow && s.offers) deskFor(s, null);
  }
  function nextTier(s) { const n = TIERS[Math.floor(topJaw(s)) + 1]; return n && (!n.econ || ek(s) >= n.econ) ? n : null; }   // the PE-1500 is only in the longer economy
  function biggerTiers(s) { return TIERS.filter((T, i) => i > topJaw(s) && (!T.econ || ek(s) >= T.econ)); }
  function tierOffers(s) { return biggerTiers(s).map(next => { const trade = jawTrade(s, next); return { next, trade, price: tierPrice(s, next) - trade }; }); }
  function tierOffer(s) { const next = nextTier(s); if (!next) return null; const trade = jawTrade(s, next); return { next, trade, price: tierPrice(s, next) - trade }; }

  // ---------- maintenance ----------
  // the gap is set with shims behind the toggle plate: from then on it opens by what wears off the teeth (Machine.opened, mm)
  function setCss(s, v) { s.css = v; s.gap0 = Machine.wornGap(s); return 'ok'; }
  const gapOff = (s, worn) => { const o = s.up && s.up.hydro ? 0 : Machine.opened(s); return o >= (worn ? Math.max(5, s.css * 0.06) : Math.max(2, s.css * 0.025)) ? o : 0; };   // (told early: two or three shifts are enough to turn 0/120 into 0/250. A player, 31.12. worn: so much that it counts as a worn part, wornParts)
  function turnPlates(s, which) {
    const k = which === 'M' ? 'wearM' : 'wearF', tk = which === 'M' ? 'turnedM' : 'turnedF';
    if (!s[k] || s[tk]) return 'no';
    s[k] = s[k].slice().reverse(); s[tk] = true; s.gap0 = Machine.wornGap(s); return 'ok';
  }
  // the liners of the gyratory, the teeth of the sizer: the machine itself counts them down (stations.js). 1 = new
  const primLife = (s, id) => { const q = s.sta && s.sta.set && s.sta.set[id]; return q && q.wear > 0 ? clamp(1 - q.wear, 0, 1) : 1; };
  function newParts(s) { const T = TIERS[s.tier], q = T.prim && s.sta && s.sta.set[T.prim]; if (!q || !(q.wear > 0)) return 'no'; if (s.money < T.plates) return 'money'; s.money -= T.plates; q.wear = 0; delete q.fit; return 'ok'; }   // between shifts
  function newPlates(s, hiMn) {
    if (prim(s)) return newParts(s);
    const p = Math.round(TIERS[s.tier].plates * (hiMn ? 1.6 : 1)); if (s.money < p) return 'money';
    s.money -= p; s.hiMn = !!hiMn; s.wearM = s.wearM ? s.wearM.map(() => 0) : null; s.wearF = s.wearF ? s.wearF.map(() => 0) : null; s.plates0 = 0; s.turnedM = s.turnedF = false; s.gap0 = 0; return 'ok';
  }
  function buySpareToggle(s) { const p = TIERS[s.tier].toggle; if (s.money < p) return 'money'; s.money -= p; s.spareToggle++; return 'ok'; }
  function newBelts(s) { const p = [3200, 5400, 11800, 19600, 28000][s.tier]; if (s.money < p) return 'money'; s.money -= p; s.vbelt = 1; return 'ok'; }
  function newGuard(s) { const p = [9000, 16000, 30000, 52000, 76000][s.tier]; if (s.money < p) return 'money'; s.money -= p; s.guard = 1; return 'ok'; }
  function grease(s) { s.greased = true; return 'ok'; }
  function bearingService(s) { const p = [18000, 34000, 72000, 140000, 210000][s.tier]; if (s.money < p) return 'money'; s.money -= p; s.bearing = 1; return 'ok'; }
  function plateLife(s) {
    if (prim(s)) return primLife(s, prim(s));
    const wm = s.wearM || [], wf = s.wearF || [];
    const w = Math.max(0, ...wm, ...wf, s.plates0 || 0);
    return clamp(1 - w, 0, 1);
  }
  function healthFactor(s) { return prim(s) ? 1 : (0.75 + 0.25 * s.bearing) * (0.82 + 0.18 * s.vbelt); }

  // ---------- the machines the player runs himself (stations.js, docs/STATIONS.md) ----------
  // LINES: a stone stream of its own. day: what the crew earns with it in a shift, after its costs, in the same base units as the
  // prices (so × econ, and what was bought before the upgrade keeps its old scale). A day's income pays it back in 50 shifts (hammer mill) down to 45 (gyratory): with less the late game gets shorter
  // than it was before the machines (test/late_game.js, with and without NOMACH=1).
  // SECOND: works on the coarse stone of the jaw; its output is in the accounts already (classify), running it well adds a bonus.
  // D.sta (the shift's tallies): { id: { t: seconds at it, g: seconds × how well it ran (0..1), kg } }. Missing or damaged = 0
  const LINES = { mill: { name: 'Hammer mill', day: 5000 }, sizer: { name: 'Twin-shaft sizer', day: 37000 }, rolls: { name: 'Four-roll crusher', day: 85000 }, gyr: { name: 'Gyratory crusher', day: 245000 } };
  // The whole income needs a quarry that is opened up: from the jaw in FULL on. With a smaller one there is less rock for the crew, so buying it
  // that early is no short way to the grand project (test/late_game.js, ORDER=T1,mill,sizer,T3 and the like)
  const FULL = { mill: 2, sizer: 3, rolls: 3, gyr: 4 }, SMALL = [1, 0.4, 0.3, 0.25, 0.2];
  function lineShare(s, id) { return SMALL[Math.max(0, Math.ceil(FULL[id] - topJaw(s)))]; }
  const SECOND = { cone: 'Cone crusher', hsi: 'Impact crusher', vsi: 'VSI sand crusher' };
  const OWN = [2.8, 1.4, 1, 2.2, 1.7, 1.2, 2.3, 2.8];   // by size: with less, jaw and cone shifts in turn earn less than the crew does with both at once (test/late_game.js CONE=mix)
  const RUN = { full: 75, line: 0.4, second: 0.08 };   // full: well-run seconds (of a shift's 150) for the whole bonus
  function lineDay(s, id) { return LINES[id] ? Math.round(LINES[id].day * lineShare(s, id) * (s.up[id] ? paidK(s, id) : ek(s))) : 0; }   // (also what one you do not have yet would earn)
  function crewDay(s, id) { return Math.round(lineDay(s, id) * (s.up[id] ? kitShare(s, id) : 1)); }   // what the crew alone makes with it, as it is equipped
  function ranWell(D, id) { const x = obj(D.sta) && D.sta[id]; if (!obj(x)) return 0; const w = Math.min(+x.g, +x.t) / RUN.full; return w > 0 ? Math.min(1, w) : 0; }
  // What the whole plant has made so far, for the HUD. It invents nothing: the money is stationPay() at this moment of the shift, so when the shift ends it is
  // what the report pays. Only the gyratory adds tonnes, the others work on stone that is counted already: its income in tonnes of 0/250 at today's price
  function gyrTonnes(s, base) { return base > 0 ? base / Math.max(1, spotPrice(s, 'k0250', s.day)) : 0; }
  function plantNow(s, D, prod, dayF) { let other = 0, t = 0; for (const x of stationPay(s, Object.assign({}, D, { dayF }), prod)) { other += x.base + x.bonus; if (x.id === 'gyr') t = gyrTonnes(s, x.base); } return { other, t }; }
  // [{ id, name, line, base, bonus, well }]: only machines with something to pay
  function stationPay(s, D, prod) {
    const out = [], day = Number.isFinite(D.dayF) ? clamp(D.dayF, 0, 1) : 1;   // dayF: how much of the shift was worked. A shift ended at 07:01 earns no day's income
    for (const id in LINES) { const b = s.up[id] ? lineDay(s, id) : 0; if (b) { const well = ranWell(D, id); out.push({ id, name: LINES[id].name, line: true, base: Math.round(b * day * kitRun(s, id, D)), bonus: Math.round(b * RUN.line * well), well }); } }
    if (D.at === 'cone') {   // a shift at the cone gives no stone from the face: what he makes there himself pays better (OWN; test/cone_money.js)
      prod = prod || coneMade(s, D); const v = CONE_KEYS.reduce((a, k) => a + (prod[k] || 0) * spotPrice(s, k, s.day), 0), bonus = Math.round(v * OWN[coneSize(s)] || 0); if (bonus > 0) out.push({ id: 'cone', name: SECOND.cone, line: false, base: 0, bonus, well: 1 });
    } else for (const id in SECOND) {
      const well = ranWell(D, id); if (!well || !(id === 'cone' ? s.up.kjegle : id === 'hsi' ? s.up.hsi && !s.up.kjegle : s.up.vsi)) continue;
      prod = prod || classify(s, D.hist, D.tonnes, D); const pr = (k) => spotPrice(s, k, s.day), sp = id === 'cone' ? CONE_SPLIT[s.up.cone || 0] : HSI_SPLIT;
      const v = id === 'vsi' ? (prod._vsi || 0) * pr('f02') : (prod._sec || 0) * ['f04', 'f48', 'f816', 'f1632'].reduce((a, k, i) => a + sp[i] * pr(k), 0);
      const bonus = Math.round(v * quality(D.byMat || {}) * RUN.second * well); if (bonus > 0) out.push({ id, name: SECOND[id], line: false, base: 0, bonus, well });
    }
    return out;
  }

  // ---------- end of day ----------
  function abrasive(byMat) { let t = 0, a = 0; for (const k in byMat) { if (!MATS[k] || MATS[k].soil) continue; t += byMat[k]; a += byMat[k] * MATS[k].ai; } return t ? a / t : 0.3; }
  // dry: only the money is wanted (dryDay below), so it stops before tomorrow is set up
  function endDay(s, D, sim, dry) {
    const day = s.day, PR = !!D && D.at !== 'cone' && prim(s), CN = !!D && D.at === 'cone', mode = coarseMode(s), BY = !CN && past(s), idle = !CN && (BY || mode !== 'crew');   // CN: he ran the cone today; BY: past the screens; idle: the cone and what comes after it stood still
    const T = TIERS[s.tier];
    const rep = { day, date: dateStr(day), lines: [], costs: [], deliveries: [], events: [] };
    // production into stock
    if (CN) s.stock = stockNow(s, D);   // the stone he fed is out of its pile; what the machine made goes on the others
    const prod = made(s, D), eaten = CN ? Object.values(D.fed || {}).reduce((a, b) => a + (+b || 0), 0) : 0;
    const qm = quality(D.byMat), sta = stationPay(s, D, prod);
    rep.fi = Object.keys(prod).some(k => CHIPS.includes(k)) ? flakiness(s, D.byMat) : null;
    { let tot = 0; for (const k in D.byMat) tot += D.byMat[k]; const soil = tot ? (D.byMat.jord || 0) / tot : 0; rep.soil = soil;
      if (soil > 0.08) rep.events.push({ good: false, text: `${Math.round(soil * 100)}% of today's product was soil and gravel from dirty loads. Customers pay less for it.` + (!s.up.scalper ? ' A scalper under the grizzly keeps it out of the product' + (s.strip ? '.' : ', and stripping the overburden (Workshop) keeps it out of the loads.') : '') });
      if (D.fillT > 0.5) { s.stock.fill = (s.stock.fill || 0) + D.fillT; rep.fillT = D.fillT; } }
    // armourstone sorted at the face (and blocks set aside with the chain) by the grapple: econ 6
    if ((D.armourT || 0) > 0.05) { prod.armour = (prod.armour || 0) + D.armourT; rep.armourT = D.armourT; }
    for (const k in prod) s.stock[k] = (s.stock[k] || 0) + prod[k];
    // extra lines (crew) produce 60 % of your average into the same products
    const ln = CN ? s.prodAvg > 0 || lineJaw(s) !== null ? lineOutput(screened(s), s.lastHist || gradingAt(s, s.css), s.prodAvg) : { t: 0, prod: {} } : lineOutput(s, D.hist, D.tonnes), linesT = ln.t;
    const secT = (prod._sec || 0) + (ln.prod._sec || 0) + eaten;   // tonnes through the secondary crushers, for the liners of the big cones
    for (const k in ln.prod) s.stock[k] = (s.stock[k] || 0) + ln.prod[k];
    // contracts get stock first
    let income = 0, oneOff = 0;   // oneOff: the completion bonuses of the grand projects, not an ordinary day's result (managers)
    for (const { c, take } of fillOrders(s.stock, s.contracts)) {
      { c.made += take; if (c.key === 'armour') s.stats.armourT = (s.stats.armourT || 0) + take; const bad = fiFails(c, rep.fi), kr = take * c.price * qOf(c.key) * (bad ? 0.8 : 1); income += kr; rep.deliveries.push({ c, take, kr, bad });
        if (bad) { s.rep = Math.max(0, s.rep - 1); rep.events.push({ good: false, text: `${c.cust} wanted FI ≤ ${c.fi}, but today's chippings measured FI ${rep.fi}: 20% off the price. A bigger cone makes more cubical stones, and so do fresh plates.` }); } }
    }
    function qOf(k) { return k === 'fill' ? 1 : qm * (s.up.screen2 && SCREENED.includes(k) ? 1.05 : 1) * (s.up.hsi && !s.up.kjegle && (k === 'f48' || k === 'f816' || k === 'f1632') ? 1.07 : s.up.kjegle && s.up.cone && CHIPS.includes(k) ? CONE_PAY[s.up.cone] : 1); }
    const done = [], late = [];
    for (const c of s.contracts) {
      if (isFull(c)) { done.push(c); if (!c.opening) { s.rep = Math.min(100, s.rep + 3); s.stats.ordersDone = (s.stats.ordersDone || 0) + 1; } if (c.frame) income += frameWeekDone(s, c, rep); rep.events.push({ good: true, text: `${c.cust}: the order for ${n0(c.t)} t ${PRODUCTS[c.key].name} is delivered.`, k: 'done' });
        if (c.grand && s.grand) { s.grand.done = (s.grand.done || 0) + 1; if (s.grand.done >= s.grand.lots) { s.grand.state = 'done'; s.grand.end = day; s.grand.late = Math.max(0, day - c.due); const wasII = two(s); rep.events.push({ good: true, text: wasII ? PHASE2[s.quarry || 0].done : Q(s).grand.done });
          if (wasII) { s.grand2.done = day; s.grand2.active = false; const g = 900000; income += g; oneOff += g; s.rep = Math.min(100, s.rep + 8); rep.lines.push(['Completion bonus, Grand Project II', g]); }
          else if (ek(s) > 1 && !s.grand2 && (!s.estate || !s.quarry || s.goals.done.grand)) s.grand2 = { target: Math.max(2000000, Math.round((s.stats.totalT + 1000000) / 100000) * 100000) };   // the next grand project, a million tonnes on
          if (s.quarry && !wasII) { const g = 400000 + 200000 * (s.quarriesDone || []).length; income += g; oneOff += g; s.rep = Math.min(100, s.rep + 8); rep.lines.push(['Completion bonus, ' + Q(s).grand.short, g]); } if (quarryMoves(s).length) rep.events.push({ good: true, text: 'Word is out. Landowners are offering you new quarries: see Overview.' }); } } }
      else if (day >= c.due) {
        const over = day - c.due + 1;
        if (over >= LATE_MAX && !c.grand) { late.push(c); if (!c.opening) s.rep = Math.max(0, s.rep - 9); if (c.frame) frameBroken(s, c, rep); if (!c.opening) s.stats.ordersLate = (s.stats.ordersLate || 0) + 1; rep.events.push({ good: false, text: `${c.cust} cancelled the order: three days late.` }); }
        else { const fee = Math.round(c.t * c.price * (c.grand ? 0.01 : 0.04)); rep.costs.push(['Daily penalty, late order (' + c.cust + ')', -fee]); if (!c.opening) s.rep = Math.max(0, s.rep - 2); }
      }
    }
    s.contracts = s.contracts.filter(c => !done.includes(c) && !late.includes(c));
    // spot market sells what demand allows
    const sales = [];
    for (const k in s.stock) {
      const have = s.stock[k]; if (have < 0.5) { delete s.stock[k]; continue; }
      if (mode === 'save' && PILE[k] && PILE[k].size <= coneFit(s)) continue;   // kept for the cone. What is too coarse for it is sold like before
      const reserved = s.contracts.filter(c => c.key === k).reduce((a, c) => a + (c.t - c.made), 0);
      const sellable = Math.max(0, have - reserved * 0.5);
      const sell = Math.min(sellable, demand(s, k, day));
      if (sell > 0.5) { const price = spotPrice(s, k, day) * qOf(k); s.stock[k] = have - sell; if (k === 'armour') s.stats.armourT = (s.stats.armourT || 0) + sell; income += sell * price; sales.push({ k, t: sell, price }); }
    }
    rep.sales = sales;
    // costs
    const fedT = Math.max(0, D.fedT - (D.leftT || 0)) + linesT * 1.08;
    const bl = Sim.blastSpec(s), blastKr = (fedT + (D.armourFaceT || 0)) * (28 + bl.kr);   // blocks sorted out at the face were blasted too
    const LJ = ln.jaw === undefined ? null : ln.jaw, haul = (v) => [4400, 6900, 11200, 15800][truckFor(v)] * (v.up.mobile ? 0.6 : 1);   // LJ: the lines run at the size of another jaw than the one in use, with its truck
    const loaderKr = (LJ === null ? haul(s) * ((CN ? 0 : 1) + s.up.lines * 0.8) : (CN ? 0 : haul(s)) + haul(asJaw(s, LJ)) * s.up.lines * 0.8) * Q(s).haul * (s.up.truck2 ? 1.85 : 1), own = CN || LJ !== null;
    const energyKr = (D.kWh * (1 + (own ? 0 : s.up.lines * 0.6)) + (own ? linesT * 0.25 : 0)) * 1.35 * (s.up.power ? 0.6 : 1) + (s.up.sikt && !BY ? 600 : 0) + (s.up.kjegle && !CN && !idle ? 2400 : 0) + (s.up.hsi && !BY ? 2100 : 0) + (s.up.vsi && !idle ? 1800 : 0) + (s.up.scalper ? 150 : 0) + (s.up.power ? 0.6 : 1) * ((s.up.kjegle && !CN && !idle ? [0, 4200, 9800, 0, 4200, 9800, 0, 0][s.up.cone || 0] : 0) + (s.up.screen2 && !BY ? 1300 : 0) + (s.up.wash && !idle ? 2600 : 0));
    const royalty = ((CN ? 0 : D.tonnes) + linesT) * 8;
    const fixed = byJaw([1400, 2600, 5200, 9800, 14000], s.tier) + (s.up.sikt ? 800 : 0) + (s.up.kjegle ? 1900 : 0) + (s.up.hsi ? 1500 : 0) + (s.up.vsi ? 1200 : 0) + s.up.lines * 6500 + (s.up.kjegle ? [0, 2400, 6200, 0, 1200, 4200, 0, 900][s.up.cone || 0] : 0) + (s.up.screen2 ? 1200 : 0) + (s.up.wash ? 2200 : 0) + (s.up.power ? 1800 : 0);
    const crew = s.up.lines * 7800;
    if (s.up.autogrease && !s.greased) s.greased = true;   // the pump greases before the costs are summed
    const grease = s.greased && !CN && !PR ? [150, 220, 380, 600, 820][s.tier] : 0;
    const interest = Math.round(s.loan * LOAN_RATE / 250 + Math.max(0, -s.money) * 0.18 / 250);
    const repairs = D.toggles * (s.spareToggle >= 0 ? 0 : 0);
    const wearKr = CN ? D.tonnes * 3 + linesT * 9 : (D.tonnes * (PR ? TIERS[s.tier].wearKr : 1) + linesT) * 9;            // liners, screens, hydraulic oil, service
    const wage = 3400;                                  // your own day's pay (operator)
    // blow bars and aprons in the impactor wear with the abrasiveness of the rock
    if (s.up.hsi && !s.up.kjegle && prod._sec) { let t = 0, a = 0; for (const k in D.byMat) { if (!MATS[k] || MATS[k].soil) continue; t += D.byMat[k]; a += D.byMat[k] * MATS[k].ai; } const ai = t ? a / t : 0.3; rep.costs.push(['Blow bars and aprons, impact crusher (' + (ai < 0.15 ? 'soft' : ai < 0.4 ? 'medium' : 'hard, abrasive') + ' rock)', -Math.round(prod._sec * (2 + 60 * ai))]); }
    if (s.up.kjegle && (s.up.cone || CN) && secT > 0.5) { const ai = abrasive(D.byMat); rep.costs.push([({ hsi: 'Blow bars and liners, ', mill: 'Hammers and grate, ', rolls: 'Roll teeth, ' }[secKind(s)] || 'Cone liners, ') + n0(secT) + ' t of ' + (ai < 0.15 ? 'soft' : ai < 0.4 ? 'medium' : 'hard, abrasive') + ' rock', -Math.round(secT * (1.5 + 6 * ai) * ({ hsi: 1.6, mill: 1.9, rolls: 0.8 }[secKind(s)] || 1))]); }
    if (s.up.wash && !idle) rep.costs.push(['Washing plant: water, silt and an operator', -4200]);
    if (s.up.rail) rep.costs.push(['Rail siding and trains', -9500]);
    if (s.strip) rep.costs.push(['Stripping overburden (' + n0(fedT) + ' t)', -Math.round(fedT * 4)]);
    if (CN) rep.costs.push([coneSize(s) > 5 ? 'Wheel loader at the crusher (driver and diesel)' : said(s, 'Wheel loader at the cone (driver and diesel)'), -Math.round([2400, 3800, 6200, 8800][s.up.loader] * Q(s).haul)]);
    if (CN && D.spillT > 0.5) rep.costs.push(['Clearing up spilled stone (' + n0(D.spillT) + ' t)', -Math.round(D.spillT * 45)]);
    if (!CN || linesT > 0) rep.costs.push(['Drilling and blasting, ' + (Sim.BLAST[s.blastPlan || 'normal'] || Sim.BLAST.normal).name.toLowerCase() + ' plan (' + n0(fedT) + ' t)', -blastKr], ['Haulage from the bench (' + (s.up.truck2 ? 'two trucks, ' : '') + (s.up.mobile ? 'short haul, ' : '') + 'drivers and diesel)', -loaderKr]);
    rep.costs.push(['Electricity (' + n0(D.kWh) + ' kWh)', -energyKr],
      ['Wear parts and service (per tonne)', -wearKr], ['Your own wages', -wage],
      ['Landowner royalty (per tonne)', -royalty], ['Insurance, permits, office', -fixed]);
    if (D.otHours > 0.05) { rep.otHours = D.otHours; rep.costs.push(['Overtime ' + D.otHours.toFixed(1) + ' h (50% premium)', -Math.round(D.otHours * (wage / 8 + loaderKr / 8 * (1 + s.up.lines * 0.3)) * 1.5)]); }
    if (crew) rep.costs.push(['Crew, extra lines', -crew]);
    if (s.up.early) rep.costs.push(['Driver early start (½ h)', -Math.round([4400, 6900, 11200, 15800][truckFor(s)] / 16)]);
    if (CN) rep.costs = rep.costs.filter(c => c[1] !== 0 || c[0].startsWith('Your own'));
    if (s.up.sales) rep.costs.push(['Sales office', -900]);
    if (s.up.stockloader) rep.costs.push(['Wheel loader, stockpile (driver and diesel)', -1400]);
    if (s.up.lights && D.darkT > 0.05) rep.costs.push(['Floodlights (' + D.darkT.toFixed(1) + ' h)', -Math.round(D.darkT * 24 * 1.35)]);
    if (D.leftT > 0.5) rep.events.push({ good: true, text: n0(D.leftT) + ' t of rock is still in the hopper and on the feeder. It waits there for tomorrow and is only paid for when it is crushed.', k: 'left' });
    if (grease) rep.costs.push(['Bearing lubrication', -grease]);
    if (interest) rep.costs.push(['Interest', -interest]);
    if (D.toggleKr) rep.costs.push(['Toggle plate', -D.toggleKr]);
    if (D.claimKr) rep.costs.push(['Claim: steel in the delivery', -D.claimKr]);
    if (PR && D.partsKr) rep.costs.push([TIERS[s.tier].part === 'Teeth' ? 'New teeth, fitted during the shift' : 'New liners, fitted during the shift', -D.partsKr]);
    if (PR && D.spillT > 0.5) rep.costs.push(['Clearing up spilled stone (' + n0(D.spillT) + ' t)', -Math.round(D.spillT * 45)]);
    if (D.beltDmgKr) { rep.costs.push(['Repair: rock over the edge (' + pl(D.overspill, 'piece') + ')', -D.beltDmgKr]); rep.events.push({ good: false, text: `${pl(D.overspill, 'rock')} went over the edge behind the swing jaw and hit the eccentric shaft and the conveyor.` }); }
    if ((s.guard ?? 1) <= 0) rep.events.push({ good: false, text: 'The guard plate over the flywheel is smashed. Replace it in the Workshop before the next shift.' });
    else if (D.guardHits > 6) rep.events.push({ good: false, text: `The guard plate took ${D.guardHits} heavy hits today. The hopper has been overfilled.` });
    if (D.scrap) income += D.scrap * 450, rep.lines.push(['Scrap iron (' + pl(D.scrap, 'piece') + ')', D.scrap * 450]);
    for (const x of sta) {
      if (x.base > 0) { income += x.base; rep.lines.push([x.name + ', run by its crew', x.base]); }
      if (x.bonus > 0) { income += x.bonus; rep.lines.push([CN && x.id === 'cone' ? coneSize(s) > 5 ? 'Crusher run by you: bonus' : said(s, 'Cone run by you: bonus') : x.name + ', run well by you', x.bonus]); }
    }
    const ownIncome = income;
    // the other quarries of the company: the managers' results count as income of the day
    for (const x of managed(s)) if (x.pay > 0) { income += x.pay; rep.lines.push([QUARRIES[x.i].name + ', run by the manager', x.pay]); }
    // "Double Pay" (in-app purchase crusher_pay2x, set by game.js): every shift's income counts twice
    { const pm = (typeof globalThis !== 'undefined' && typeof globalThis.rcPayMul === 'function') ? globalThis.rcPayMul() : 1;
      rep.baseIncome = income;
      if (pm > 1 && income > 0) { const b = income * (pm - 1); income += b; rep.lines.push(['Double Pay', b]); } }
    // after a rescue the investor takes a share of the income for a while
    if (s.investor && day > s.investor.until) s.investor = null;   // also on a day without income, so Today stops showing it
    if (s.investor && income > 0) { if (day <= s.investor.until) rep.costs.push([`Investor's share of income (${Math.round(s.investor.share * 100)}%, until day ${s.investor.until})`, -Math.round(income * s.investor.share)]); else s.investor = null; }
    void repairs;
    const costs = -rep.costs.reduce((a, c) => a + c[1], 0);
    // dust complaints: dry, windy days without water spray
    const w = weather(s, day);
    if (!s.up.dust && !w.wet && w.wind > 0.72 && D.tonnes > 60 && day > 2 /* the neighbours give a new quarry two days */) { const fine = 8000; s.money -= fine; rep.costs.push(['Neighbour complaint about dust (fine)', -fine]); s.rep = Math.max(0, s.rep - 3); rep.events.push({ good: false, text: 'The neighbours complained about dust. Water spray helps.' }); }
    s.money += income - costs;
    if (s.estate || big(s)) noteNet(s, ownIncome - oneOff - costs);
    rep.income = income;
    if (CN) { if (D.tonnes > MIN_PILE && (D.runT || 0) > 30) { const h = Array.from(D.hist), W = h.reduce((a, b) => a + b, 0) || 1, z = coneSize(s), o = s.coneRun && s.coneRun.size === z ? s.coneRun : null, full = D.tonnes / clamp((D.workT || D.runT) / 150, 0.2, 1.2); s.coneRun = { size: z, t: Math.round(o ? o.t * 0.7 + full * 0.3 : full), hist: h.map(v => +(v / W).toFixed(4)) }; } }
    else if (D.tonnes > 5) { const tot = D.hist.reduce ? Array.from(D.hist).reduce((x, y) => x + y, 0) : 0; if (tot > 0) { s.lastHist = Array.from(D.hist).map(v => v / tot); s.lastCss = s.css + (s.up.hydro ? 0 : Machine.opened(s)); } }
    rep.prod = prod; rep.qm = qm; { const mk = Object.entries(prod).sort((a, b) => b[1] - a[1])[0]; if (mk && !CN) s.lastMain = mk[0]; } rep.tonnes = D.tonnes; rep.linesT = linesT; rep.d95 = CN ? 0 : d95(Array.from(D.hist)); if (PR) rep.prim = PR; if (CN) { rep.at = 'cone'; rep.fed = Object.assign({}, D.fed); rep.spillT = D.spillT || 0; }
    // wear & maintenance
    if (CN) s.lastGrease = (s.lastGrease || 0) + 1;   // the jaw stood still: nothing on it wears, and the day does not count
    else if (PR) s.lastGrease = day;   // (circulating oil: nothing to grease, no V-belts)
    else if (!s.greased) { s.bearing = Math.max(0, s.bearing - 0.07); if (day - s.lastGrease > 2) rep.events.push({ good: false, text: 'The bearings were not greased. The temperature is rising and the bearings are wearing.' }); }
    else { s.lastGrease = day; s.bearing = Math.min(1, s.bearing + 0.01); }
    if (!CN) s.greased = false;
    if (!CN && !PR) s.vbelt = Math.max(0, s.vbelt - 0.01 - Math.min(0.2, (D.slipT || 0) * 0.02));
    // stats
    { const h = s.hist.filter(h => (h.at === 'cone') === CN && (CN || h.jaw === undefined || h.jaw === s.tier)); rep.prevT = h.length ? h[h.length - 1].t : null; } rep.newBest = !CN && s.stats.days >= 1 && D.tonnes > s.stats.bestDay;
    s.stats.totalT += (CN ? 0 : D.tonnes) + linesT + (D.armourT || 0); s.stats.totalKr += income; s.stats.days++; if (obj(s.trial) && s.stats.days - s.trial.days > 1) delete s.trial; if (!CN) s.stats.bestDay = Math.max(s.stats.bestDay, D.tonnes);
    s.stats.crushes += D.crushes; s.stats.blows += D.blows; s.stats.splits = (s.stats.splits || 0) + (D.splits || 0) + (D.spalls || 0);
    if (!CN) s.prodAvg = s.prodAvg ? s.prodAvg * 0.7 + D.tonnes * 0.3 : D.tonnes;
    { const h = { day, t: Math.round(D.tonnes + linesT), net: Math.round(income - costs), money: Math.round(s.money) }; if (CN) h.at = 'cone'; else if (s.jaws || PR) h.jaw = s.tier; s.hist.push(h); }
    if (s.hist.length > 60) s.hist.shift();
    // money trouble: the bank allows −100 000 on the credit line; five days below that ends the company
    // Stone he saves for the cone, or gathers for an order, counts in the bank's eyes: such days cost and the pay comes later, and a sound company must not go under in between
    { const saves = coarseMode(s) === 'save', held = s.money >= -100000 ? 0 : Object.keys(s.stock).reduce((a, k) => { const want = saves && PILE[k] ? Infinity : s.contracts.reduce((b, c) => b + (c.key === k ? Math.max(0, c.t - c.made) : 0), 0); return want > 0 ? a + Math.min(want, Math.max(0, +s.stock[k] || 0)) * spotPrice(s, k, day) * 0.7 : a; }, 0); if (s.money + held < -100000) s.neg++; else s.neg = 0; }
    if (s.neg >= 5) s.over = true;
    rep.money = s.money; rep.netDay = income - costs - (rep.costs.find(c => c[0].startsWith('Neighbour complaint')) ? 8000 : 0);
    // not part of the stored report (JSON leaves it out): the orders finished today, with what they paid today
    Object.defineProperty(rep, 'finished', { value: done.map(c => ({ c, kr: (rep.deliveries.find(d => d.c === c) || { kr: 0 }).kr })), enumerable: false });
    if (dry) return rep;
    s.day++;
    s.offers = s.offers.filter(o => o.grand || Math.random() < 0.6);
    // the grand project: offered once the quarry is big enough; declined, it comes back ten days later
    if (grand2Ready(s)) { s.grand2.active = true; offerGrand(s); rep.events.push({ good: true, text: Q(s).grand.cust + ' is back: Grand Project II, ' + PHASE2[s.quarry || 0].job.split(': ')[1] + '. Three big lots at a premium price. See Orders.' }); }
    else if (grandReady(s) || (s.grand && s.grand.state === 'declined' && (s.up.kjegle || s.up.hsi) && s.day - s.grand.day >= 10)) { offerGrand(s); rep.events.push({ good: true, text: Q(s).grand.cust + ' wants your quarry for ' + Q(s).grand.job.replace(/^The /, 'the ').split(':')[0] + ': three big lots at a premium price. See Orders.' }); }
    genOffers(s);
    framesTick(s, rep);
    tenderTick(s, rep);
    return rep;
  }

  // ---------- frame agreements: a regular customer takes a set amount every week ----------
  function framesTick(s, rep) {
    // an agreement with every week issued and none still open can never complete (a week was cancelled): let it go,
    // or it holds one of the two frame slots for ever
    if (s.frames) s.frames = s.frames.filter(f => f.left > 0 || s.contracts.some(c => c.frame === f.id));
    for (const f of (s.frames || [])) {
      if (f.left <= 0 || s.day < f.next) continue;
      f.left--; f.next = s.day + 5; f.week++;
      s.contracts.push({ id: freeId(s, s.day * 100 + 71 + f.week + (f.id % 7)), cust: f.cust, job: `Frame agreement, week ${f.week} of ${f.weeks}`, key: f.key, t: f.tw, price: f.price, days: 5, due: s.day + 5, made: 0, frame: f.id });
      rep && rep.events.push({ good: true, text: `${f.cust}: this week's ${n0(f.tw)} t ${PRODUCTS[f.key].name} under the frame agreement is on the order list.` });
    }
  }
  // two frame agreements (or a frame week and an order) could get the same id, and the order list and Cancel find contracts by id
  function freeId(s, id) { while (s.contracts.some(c => c.id === id) || s.offers.some(o => o.id === id)) id++; return id; }
  function frameWeekDone(s, c, rep) {
    const f = (s.frames || []).find(x => x.id === c.frame); if (!f) return 0;
    f.done++;
    if (f.done >= f.weeks) { const b = Math.round(f.tw * f.weeks * f.price * 0.05); s.rep = Math.min(100, s.rep + 5); rep.lines.push(['Bonus, frame agreement completed (' + f.cust + ')', b]); rep.events.push({ good: true, text: `${f.cust} is pleased: every week delivered. 5% bonus and a better reputation.` }); s.frames = s.frames.filter(x => x !== f); s.stats.frames = (s.stats.frames || 0) + 1; return b; }
    return 0;
  }
  function frameBroken(s, c, rep) {
    const f = (s.frames || []).find(x => x.id === c.frame); if (!f) return;
    s.frames = s.frames.filter(x => x !== f); s.rep = Math.max(0, s.rep - 6);
    rep.events.push({ good: false, text: `${f.cust} ended the frame agreement: a weekly delivery was three days late.` });
  }
  // ---------- tenders: once a week a big job goes out to tender; you bid a price ----------
  const BIDS = [{ k: 'low', m: 0.92, name: 'Sharp' }, { k: 'mid', m: 1.0, name: 'List' }, { k: 'high', m: 1.12, name: 'Premium' }];
  function bidChance(s, b) { const r = s.rep / 100; return Math.max(0.05, Math.min(0.95, { low: 0.62, mid: 0.38, high: 0.16 }[b] + r * 0.3)); }
  function tenderTick(s, rep) {
    const T = s.tender;
    if (T && s.day > T.closes) {
      if (T.bid) {
        const r = makeRng(s.seed + T.id * 13)(), b = BIDS.find(x => x.k === T.bid);
        // a won tender needs a place in the order book (the bid held one; a save from before that rule may be full)
        if (r < bidChance(s, T.bid) && bookUsed(s) >= bookMax(s)) rep.events.push({ good: false, text: `${T.cust} could not give you the tender: your order book was full.` });
        else if (r < bidChance(s, T.bid)) { s.contracts.push({ id: freeId(s, T.id), cust: T.cust, job: T.job + ' (tender)', key: T.key, t: T.t, price: Math.round(T.base * b.m), days: T.days, due: s.day + T.days, made: 0, tender: true }); rep.events.push({ good: true, text: `You won the tender from ${T.cust}: ${n0(T.t)} t ${PRODUCTS[T.key].name}. It is on your order list.` }); s.stats.tendersWon = (s.stats.tendersWon || 0) + 1; }
        else rep.events.push({ good: false, text: `${T.cust} gave the tender to another quarry.` });
      }
      s.tender = null;
    }
    // a new tender on Mondays, from the first upgrade on
    if (!s.tender && topJaw(s) >= 1 && dateOf(s.day).getUTCDay() === 1) {
      const r = makeRng(s.seed + s.day * 977), mk = canMake(s).filter(k => PRODUCTS[k].demand >= 90), key = mk[Math.floor(r() * mk.length)];
      if (!key) return;
      const [cust, job] = CUSTOMERS[Math.floor(r() * CUSTOMERS.length)];
      const avg = Math.max(150, s.prodAvg || 300), days = 8 + Math.floor(r() * 5);
      s.tender = { id: s.day * 1000 + 313, cust, job, key, t: Math.round(avg * Math.min(0.6, advise(s, key).share + 0.2) * days * 0.8 / 50) * 50, base: Math.round(PRODUCTS[key].price * priceK(s, key) * (1.22 + r() * 0.1)), days, closes: s.day, bid: null };   // bids close after this (Monday's) shift, as the Orders tab and the report say
      rep && rep.events.push({ good: true, text: `${cust} has put out a tender for ${n0(s.tender.t)} t ${PRODUCTS[key].name}. Bids close tomorrow: see Orders.` });
    }
  }
  // k null withdraws the bid. A new bid needs a free place in the order book; changing a bid keeps its place.
  function placeBid(s, k) {
    if (!s.tender || (k !== null && !BIDS.some(b => b.k === k))) return 'no';
    if (k !== null && !s.tender.bid && bookFull(s)) return 'full';
    s.tender.bid = k; return 'ok';
  }

  // ---------- rescue: when the bank pulls the plug, an investor can step in (on hard terms) ----------
  function rescueTerms(s) {
    const debt = Math.max(0, Math.round(-s.money)), n = s.rescues || 0;
    // equipment is sold at half price, most valuable first, until the overdraft is covered,
    // but never a piece that another machine you keep depends on
    const sold = []; let cover = 0;
    const own = UPGRADES.filter(u => bought(s, u.id)).map(u => ({ u, v: Math.round(valueOf(s, u) * 0.5) })).sort((a, b) => b.v - a.v);
    const up = JSON.parse(JSON.stringify(s.up));
    // the smallest piece that covers what is left, else the biggest that may be sold, and so on
    const free = (x) => {
      const C = chainOf(x.u.id); if (C && C.slice(C.indexOf(x.u.id) + 1).some(id => owned({ up }, id))) return false;   // the smaller one went when the bigger one came: the biggest goes first
      const t = JSON.parse(JSON.stringify(up)); sellUp(t, x.u.id); const s2 = Object.assign({}, s, { up: t });
      return !UPGRADES.some(y => owned(s2, y.id) && (y.need || []).some(n => !has(s2, n)));
    };
    while (cover < debt) {
      const can = own.filter(x => !sold.includes(x) && free(x)); if (!can.length) break;
      const x = can.filter(c => c.v >= debt - cover).sort((a, b) => a.v - b.v)[0] || can[0];
      sellUp(up, x.u.id); sold.push(x); cover += x.v;
    }
    if (cover < debt && s.up.lines) { const v = Math.round(UPGRADES.find(u => u.id === 'line').price * ek(s) * 0.5); while (cover < debt && up.lines > 0) { up.lines--; cover += v; sold.push({ u: { id: 'line', name: 'Extra line' }, v }); } }
    return { debt, sold, cover, up, loan: Math.max(0, debt - cover) + 40000, share: Math.min(0.5, 0.2 + n * 0.1), days: 40 + n * 20, rep: 15 };
  }
  function sellUp(up, id) {
    const C = chainOf(id), SK = skipped(up);
    if (C) {   // back to the biggest size below it that was bought
      let n = C.indexOf(id) - 1; while (n >= 0 && SK.includes(C[n])) n--;
      if (C === CHAINS[0]) up.breaker = Math.min(up.breaker, n + 1); else up.loader = Math.min(up.loader, n + 1);
      if (SK.length) setSkip(up, SK.filter(x => !C.includes(x) || C.indexOf(x) < n));
    } else if (CONE_OF.includes(id)) {   // the one in use: the biggest of the others takes over
      const i = CONE_OF.indexOf(id), o = Object.assign({}, up.cones); delete o[i];
      if ((up.cone || 0) === i) { const n = Object.keys(o).map(Number).sort((a, b) => b - a)[0]; if (n === undefined) { up.kjegle = false; up.cone = 0; } else { setKit(up, 'cone', o[n].kit || null); up.cone = n; delete o[n]; } }
      if (up.kjegle) up.cones = o; else delete up.cones;
    } else if (id === 'line') up.lines = Math.max(0, up.lines - 1); else up[id] = false;
    const m = kitId(id); if (m && !(m === 'cone' ? up.kjegle : up[m])) setKit(up, m, null);
  }
  function rescue(s) {
    if (!s.over) return 'no';
    const R = rescueTerms(s);
    s.up = R.up; s.money = Math.round(Math.max(0, s.money + R.cover) + 40000); s.loan = Math.round(s.loan + R.loan); s.rep = Math.max(0, s.rep - R.rep);
    s.over = false; s.neg = 0; s.rescues = (s.rescues || 0) + 1;
    s.investor = { share: R.share, until: s.day + R.days };
    s.contracts = []; s.frames = []; s.tender = null; for (const k in s.jaws || {}) delete s.jaws[k].offers;
    // requests for products the sold plant can no longer make go too (the future-equipment ones stay), and a grand
    // project that was lost with the orders, or can no longer be made, comes back later instead of hanging as 'active'
    const mk = canMake(s).concat(ALLIN), can = (o) => mk.some(k => fits(k, o.key));
    const grandOk = s.offers.filter(o => o.grand).every(can);
    s.offers = s.offers.filter(o => o.grand ? grandOk : (o.need || can(o)));
    if (s.grand && (s.grand.state === 'active' || (s.grand.state === 'offered' && !grandOk))) s.grand = { state: 'declined', day: s.day };
    return R;
  }

  // ---------- looks: paint and a company decal, bought with the money you earn (no real money) ----------
  const PAINTS = [
    { id: 'factory', name: 'Factory colours', rgb: null, price: 0 },
    { id: 'yellow', name: 'Safety yellow', rgb: [218, 170, 38], price: 60000 },
    { id: 'orange', name: 'Signal orange', rgb: [214, 108, 36], price: 60000 },
    { id: 'green', name: 'Quarry green', rgb: [72, 102, 64], price: 60000 },
    { id: 'red', name: 'Oxide red', rgb: [138, 54, 40], price: 60000 },
    { id: 'graphite', name: 'Graphite', rgb: [62, 66, 70], price: 90000 },
    { id: 'white', name: 'Fleet white', rgb: [200, 202, 196], price: 90000 },
    { id: 'bronze', name: "Founder's bronze", rgb: [150, 104, 58], price: 0, veteran: true }   // only for companies that upgraded to econ 6 (Veteran)
  ];
  const DECAL_PRICE = 45000;
  function cos(s) { if (!s.cos) s.cos = { own: ['factory'], paint: 'factory', decal: false, decalOn: false }; return s.cos; }
  function buyPaint(s, id) {
    const p = PAINTS.find(x => x.id === id), c = cos(s); if (!p || (p.veteran && !s.veteran)) return 'no';
    if (!c.own.includes(id)) { if (s.money < p.price) return 'money'; s.money -= p.price; c.own.push(id); }
    c.paint = id; return 'ok';
  }
  function buyDecal(s) { const c = cos(s); if (!c.decal) { if (s.money < DECAL_PRICE) return 'money'; s.money -= DECAL_PRICE; c.decal = true; c.decalOn = true; } else c.decalOn = !c.decalOn; return 'ok'; }
  // the crusher's look for the drawing: the tier with the chosen paint
  function tierLook(s) {
    const T = TIERS[s.tier], p = s.cos && PAINTS.find(x => x.id === s.cos.paint);
    if (!p || !p.rgb) return T;
    return Object.assign({}, T, { paint: [p.rgb, p.rgb.map(v => Math.round(v * 0.68))] });
  }

  // ---------- the upgrade to the longer economy (econ 6), for companies started before it: optional, one way ----------
  // Everything the company owns and has earned stays. Only purchases after the upgrade pay the new prices.
  function whatsNewDue(s) { return !!s && ek(s) === 1 && !s.over && !s.whatsNew6 && (s.stats.days || 0) >= 1; }
  function upgradeEcon(s) {
    if (!s || ek(s) !== 1 || s.over) return 'no';
    // the stars of a grand project delivered on the old economy are kept as they were
    if (s.goals && s.goals.done.grand && !s.finalStars) { const d = Math.max(1, (s.goals.done.grand || s.day) - 1), SD = starDays(s); s.finalStars = d <= SD[0] ? 3 : d <= SD[1] ? 2 : 1; s.finalDays = d; }
    s.veteran = { day: s.day, totalT: Math.round(s.stats.totalT), tier: s.tier, owned: UPGRADES.filter(u => bought(s, u.id)).map(u => u.id) }; if (s.jaws) s.veteran.jaws = Object.keys(s.jaws).map(Number);
    s.econ = ECON_NEW;
    const c = cos(s); if (!c.own.includes('bronze')) c.own.push('bronze');
    s.whatsNew6 = 'upgraded';
    // a grand project offered but not taken now waits for the new tonnes; one in progress stays as it is
    const G = s.grand;
    if (G && (G.state === 'offered' || G.state === 'declined') && s.stats.totalT - (s.quarryT0 || 0) < grandT(s, !!s.quarry)) { s.offers = s.offers.filter(o => !o.grand); s.grand = null; }
    // the grand project already delivered: kept, and Grand Project II comes at 2,000,000 t in total
    if ((s.goals && s.goals.done.grand) || (G && G.state === 'done')) s.grand2 = { target: 2000000 };
    return 'ok';
  }
  function keepEcon(s) { if (s && ek(s) === 1) s.whatsNew6 = 'kept'; }

  // ---------- while you were away: a small crew keeps one line going ----------
  function awayProduction(s, hours) {
    if (!s.lastHist || !s.hist.length || s.over || !(hours >= 1)) return null;   // NaN too (a lastSeen that is not a time)
    const h = Math.min(14, hours), J = s.up.lines ? lineJaw(s) : null, t = Math.round(h / 8 * (s.prodAvg || 0) * (0.2 + (J === null ? 0.35 * s.up.lines : 0)));
    if (J !== null) { const j = s.jaws[J], t2 = Math.round(h / 8 * j.prodAvg * 0.35 * s.up.lines), g = j.lastHist || gradingAt(asJaw(s, J), j.css), prod = Object.assign({}, classify(s, s.lastHist.map(v => v * t), t)), p2 = classify(s, g.map(v => v * t2), t2); for (const k in p2) prod[k] = (prod[k] || 0) + p2[k]; return t + t2 < 1 ? null : { hours: h, t: t + t2, prod }; }
    if (t < 1) return null;
    return { hours: h, t, prod: classify(s, s.lastHist.map(v => v * t), t) };
  }
  function addStock(s, prod, k = 1) { for (const key in prod) s.stock[key] = (s.stock[key] || 0) + prod[key] * k; }

  // ---------- the foreman's tip after a shift: the one thing most worth changing ----------
  // parts so worn that the crusher suffers: told before the shift, when the relay trips and in the report
  function wornParts(s) {
    const o = [], pc = (v) => Math.round(v * 100) + ' %', pl = plateLife(s), PT = TIERS[s.tier]; if (PT.prim) { if (pl < 0.22) o.push({ id: 'plates', text: PT.prim === 'gyr' ? `The liners are worn (${pc(pl)}). It takes fewer tonnes and more power.` : `The teeth are blunt (${pc(pl)}). They grip badly and stop sooner.` }); return o; }
    if (s.vbelt < 0.3) o.push({ id: 'vbelt', text: `The V-belts are worn (${pc(s.vbelt)}). They slip and the jaw loses power.` });
    { const g = gapOff(s, true); if (g) o.push({ id: 'gap', text: `The teeth have worn and the gap has opened to ${Math.round(s.css + g)} mm. It was set to ${s.css} mm.` }); }
    if (pl < 0.22) o.push({ id: 'plates', text: `The jaw teeth are blunt (${pc(pl)}). They need more motor power.` });
    if (s.bearing < 0.3) o.push({ id: 'bearing', text: `The bearings are worn (${pc(s.bearing)}). The jaw loses force.` });
    return o;
  }
  function coneAdvice(s, rep, D, run) {
    const other = coneSize(s) > 5;   // (the hammer mill or the four-roll; the impact crusher has its own words, said())
    if (D.trips >= 2 && other) return `The crusher stopped ${D.trips} times. Feed less when it fills up or the motor climbs into the red.`;
    if (D.trips >= 2) return `The cone tripped ${D.trips} times. Slow the feeder when the motor climbs into the red, or open the setting a little.`;
    if ((D.spillT || 0) > Math.max(3, rep.tonnes * 0.02)) return `${n0(D.spillT)} t went over the rim. Slow the feeder before the hopper is full: spilled stone is lost, and it costs to clear up.`;
    if (!pilesFor(s).length) return other ? 'The piles are used up. Run the jaw next: a wider setting gives more coarse stone.' : 'The piles are used up. Run the jaw next: a wider setting gives more coarse stone for the cone.';
    if ((D.idleT || 0) / run > 0.35 && rep.tonnes > 1) return other ? `The crusher ran empty ${Math.round(D.idleT / run * 100)}% of the shift. Tip the next load sooner.` : `The cone ran empty ${Math.round(D.idleT / run * 100)}% of the shift. Tip the next load before the hopper is empty.`;
    const c = rep.prod || {}, back = (c.f3263 || 0) + (c.f63120 || 0) + (c.spreng || 0); if (back > rep.tonnes * 0.3) return 'A lot came out coarser than chippings. Close the setting a little: finer stone pays better.';
    const stockT = CHIPS.concat('f04').reduce((a, k) => a + (s.stock[k] || 0), 0); if (stockT > Math.max(400, rep.tonnes * 2)) return 'You make more chippings than the market takes in a day. The rest is in stock: take an order for it, or run the jaw tomorrow.';
    return rep.netDay > 0 ? other ? 'A clean shift.' : 'A clean shift at the cone.' : 'The day did not pay. A bigger pile fills the whole shift: run the jaw a few days first.';
  }
  function primAdvice(s, rep, D, run) {
    const G = prim(s) === 'gyr', the = G ? 'gyratory' : 'sizer';
    if (D.trips >= 2) return `The ${the} tripped ${D.trips} times. ${G ? 'Fewer trucks when the hopper is heaped up, or a wider setting.' : 'Slow the feeder when the hopper is heaped up, or open the tooth gap.'}`;
    if (D.jamT / run > 0.15) return `Blocks lay stuck ${Math.round(D.jamT / run * 100)}% of the shift. Break them sooner, or pick a finer blast plan (Workshop).`;
    if (plateLife(s) < 0.25) return G ? 'The liners are nearly worn through. Change them in the Workshop, where no time is lost.' : 'The teeth are nearly worn down. Change them in the Workshop, where no time is lost.';
    if ((D.idleT || 0) / run > 0.3 && rep.tonnes > 1) return `The ${the} ran empty ${Math.round(D.idleT / run * 100)}% of the shift. ${primFeed(s) < 0.95 ? s.up.loader < 3 ? 'It needs bigger trucks: the 60 t hauler (Shop).' : 'A second truck keeps it fed (Shop).' : 'Tip the next load before the hopper is empty, or turn on Auto.'}`;
    const sold = (rep.sales || []).reduce((a, x) => a + x.t, 0) + (rep.deliveries || []).reduce((a, d) => a + d.take, 0); if (rep.tonnes > sold * 1.4 && sold > 0) return `You made ${n0(rep.tonnes)} t and sold ${n0(sold)} t. ${!s.up.sikt ? 'A screening plant splits it into products that sell side by side.' : 'Take more orders, or run a smaller crusher until the stock is down.'}`;
    return rep.netDay > 0 ? `A clean shift at the ${the}.` : 'The day did not pay. Check the costs above: blasting and wear are paid per tonne, sold or not.';
  }
  const truckMax = (s) => Math.min(ek(s) > 1 ? 3 : 2, (isPrim(s.tier) ? 3 : [1, 1, 2, 3, 3][s.tier]));   // the biggest truck that is of use to this jaw
  function advice(s, rep, D) {
    const run = Math.max(1, D.runT || 0), tips = []; if (D.at === 'cone') return said(s, coneAdvice(s, rep, D, run)); if (prim(s)) return primAdvice(s, rep, D, run);
    if (D.toggles > 0 && !s.up.hydro) tips.push(s.up.magnet ? s.tier >= 1 ? 'Steel broke the toggle plate today. The magnet sits after the jaw and cannot stop it: lift steel out with the chain or the pry bar first, and keep a spare in stock. Hydraulic overload protection (Shop) lets steel through by itself.' : 'Steel broke the toggle plate today. The magnet sits after the jaw and cannot stop it: lift steel out with the chain or the pry bar first, and keep a spare in stock.' : 'Steel broke the toggle plate today. Watch the feeder: pry steel over the edge into the scrap skip before it reaches the jaw, and keep a spare toggle plate in stock.');
    const worn = wornParts(s);
    if (D.motorHot > 0) tips.push('The motor got too hot today and had to cool. When it trips, tap Clear before you start again, and slow the feeder with −.');
    if (D.trips >= 2 && worn.length) tips.push(`The overload relay tripped ${D.trips} times. ${worn[0].text} Fix it in the Workshop before the next shift.`);
    if (D.trips >= 2) tips.push(`The overload relay tripped ${D.trips} times. Slow the feeder with − when the ammeter turns red, or open the CSS a little.`);
    if (D.jamT / run > 0.15) tips.push(`Rock was stuck in the feed opening ${Math.round(D.jamT / run * 100)}% of the time. ${s.up.breaker ? 'Use the breaker on the big blocks sooner,' : 'Hit the blocks with the sledge sooner, or buy a breaker,'} and a finer blast plan (Workshop) gives smaller blocks.`);
    if ((D.stallT || 0) / run > 0.15) tips.push(`Nothing came out for ${Math.round(D.stallT / run * 100)}% of the shift: a block lay across the opening. ${s.up.breaker ? 'Use the breaker on it at once' : 'Hit it with the sledge at once'}, and pick the Fine blast plan (Workshop) for smaller blocks.`);
    if ((D.idleT || 0) / run > 0.35 && rep.tonnes > 1) tips.push(`The jaw ran empty ${Math.round(D.idleT / run * 100)}% of the shift. Turn on AUTO next to Tip load${s.up.loader < truckMax(s) ? ', or a bigger truck (Shop)' : ''}${!s.up.truck2 ? ' or a second truck' : ''} to keep it fed.`);
    if (plateLife(s) < 0.22) tips.push('The jaw plates are nearly worn through. Turn or replace them in the Workshop before the next shift.');
    if (worn.length) tips.push(worn[0].text + ' Fix it in the Workshop before the next shift.');
    if (!s.up.autogrease && day0(s) - s.lastGrease > 1) tips.push('The bearings have not been greased for a while. Grease them in the Workshop, it takes no time.');
    const late = s.contracts.find(c => c.due - s.day <= 1 && c.t - c.made > Math.max(20, (s.prodAvg || 0) * 0.8));
    if (late) tips.push(`${late.cust} needs ${n0(late.t - late.made)} t more by day ${late.due}. Set the CSS for ${PRODUCTS[late.key].name} and run a full shift, with overtime if needed.`);
    { // made more than the market takes: every tonne was paid for, only some of them were sold
      const sales = rep.sales || [], sold = sales.reduce((a, x) => a + x.t, 0) + (rep.deliveries || []).reduce((a, d) => a + d.take, 0), top = sales[0];
      if (rep.netDay - (rep.grants || 0) < 0 && top && rep.tonnes > sold * 1.25) tips.push(`You made ${n0(rep.tonnes)} t, but only ${n0(sold)} t were sold today: the market takes just so much of one product. The rest is in stock. An order sells more, at a better price: see Orders.`); }
    const sv = coarseMode(s) === 'save', wait = sv ? pilesFor(s).reduce((a, p) => a + p.t, 0) : 0; if (sv && wait >= coneT(s) * 0.8) tips.push(coneSize(s) > 5 ? `${n0(wait)} t of coarse stone waits: enough for a whole shift at your other crusher. Choose it in the office.` : said(s, `${n0(wait)} t of coarse stone waits for the cone: enough for a whole shift. Choose Cone in the office.`));
    const stockT = Object.entries(s.stock).reduce((a, [k, b]) => a + (sv && PILE[k] ? 0 : b), 0);
    if (stockT > Math.max(400, (s.prodAvg || 0) * 2.5)) tips.push('Your stockpile is growing faster than the market buys. Take more orders, or invest so you can make more products.');
    if (rep.fi && rep.fi > 22 && s.contracts.some(c => c.fi)) tips.push(`Your chippings measure FI ${rep.fi}. A bigger cone or fresh plates make them more cubical.`);
    if (tips.length) return tips[0];
    const g = nextGoal(s);
    return rep.netDay > 0 ? 'A clean shift. ' + (g ? 'Next: ' + g.how : 'Keep the plates fresh and the orders flowing.') : 'No big mistakes, but the day did not pay. Check the costs above: wear and blasting are paid per tonne, sold or not.';
  }
  // ---------- the order checklist: what an order needs, checked against the plant as it stands ----------
  // Nothing here has its own idea of the rules: the products come from classify() and lineOutput(), the deliveries from
  // fillOrders()/isFull(), the shape from flakiness()/fiFails(), all of them what endDay uses. (test/checklist_test.js)
  const DEF_T = [120, 380, 1100, 2200, 3300]; DEF_T[2.5] = 3300; DEF_T[4.5] = 10500;   // (the last two: a well-fed shift, measured. docs/PRIMARY.md)
  const paceT = (s) => s.prodAvg || DEF_T[s.tier] * 0.5;   // tonnes a shift: your average, or a careful guess before the first shift
  // the grading to expect at a setting: last shift's, scaled to it
  function gradingAt(s, css) { let a = 0; return SIEVE.map(d => { const p = Math.max(a, passing(s, css, d)), v = p - a; a = p; return v; }); }
  // one shift's output by product, at a setting and a tonnage
  function outlook(s, css = s.css, t = paceT(s)) {
    const H = gradingAt(s, css).map(v => v * t), out = Object.assign({}, classify(s, H, t)), ln = lineOutput(s, H, t).prod;
    for (const k in ln) out[k] = (out[k] || 0) + ln[k];
    const ar = t * armourShare(s); if (ar > 0.05) out.armour = (out.armour || 0) + ar;
    return out;
  }
  // ---------- the balance of the line: stone offered to each machine over what it can take ----------
  // Only shown, never paid: the tonnes and the capacities are those of classify() (cap, cap3), so the two agree on when stone goes past the secondary.
  // A wider jaw gives more tonnes and a coarser stone (its own capacity curve, passing()), so the next stage gets more. gap: that machine's own setting over its standard
  // one; tighter takes less, and the cone's gap moves the work of the fine stage. The machines with an income of their own (gyratory, sizer, mill, four-roll)
  // are not in classify(): sized to the plant by the rule of thumb 70 / 80 / 100 % at the middle of the jaw's range (docs/RESEARCH-PLANT.md)
  function stageLoad(s, css = s.css, gap = {}) {
    const T = TIERS[s.tier], [lo, hi] = T.css, cap = (c) => lerp(T.cap[0], T.cap[1], clamp((c - lo) / (hi - lo), 0, 1)), ref = s.lastCss || (lo + hi) / 2, mid = (lo + hi) / 2, g = (id) => clamp(gap[id] || 1, 0.4, 2.5);
    const t = (c) => paceT(s) * cap(c) / cap(ref), at = (c) => { const H = gradingAt(s, c), q = t(c), x = H[0] + H[1] + H[2] + H[3]; return { t: q, fine: x * q, over: (1 - x) * q, H }; }, A = at(css), M = at(mid);
    const hsi = s.up.hsi && !s.up.kjegle, sec = !past(s) && (hsi || s.up.kjegle), o = { jaw: t(css) / (cap(css) * 8) }; o.gyr = 0.7 * A.t / M.t;
    const c2 = byJaw([260, 520, 1300, 2600, 3600], topJaw(s)) * (hsi ? 1.25 : CONE_CAP[s.up.cone || 0]) * (s.up.screen2 ? 1.15 : 1), id = hsi ? 'hsi' : 'cone'; if (sec) o[id] = A.over / (c2 * Math.pow(g(id), 0.5));
    o.sizer = 0.8 * A.over / Math.max(1, M.over) / Math.pow(g('sizer'), 0.5); const wide = sec ? Math.pow(g(id), 0.5) : 1; o.mill = o.rolls = A.t / M.t * wide;
    if (s.up.vsi && !past(s)) { const S = hsi ? HSI_SPLIT : CONE_SPLIT[s.up.cone || 0], q = sec ? Math.min(A.over, c2) : 0; o.vsi = ((A.H[0] * A.t + q * S[0]) * 0.55 + (A.H[1] * A.t + q * S[1]) * 0.35) * wide / byJaw([90, 180, 420, 800, 1100], topJaw(s)); }
    return o;
  }
  const usable = (out, key) => takes(key).reduce((a, k) => a + (out[k] || 0), 0);
  const cssList = (s) => { const [lo, hi] = TIERS[s.tier].css, o = []; for (let c = lo; c <= hi; c += 5) o.push(c); return o; };
  // the widest setting that makes (nearly) the most of a product: wider means more tonnes and less wear
  function bestCss(s, key, t = paceT(s)) {   // (run as he must for it: through the screens or past them)
    s = runAs(s, key);
    const L = cssList(s), v = L.map(c => usable(outlook(s, c, t), key)), mx = Math.max(...v);
    if (!(mx > 0.5)) return { css: null, t: 0 };
    let i = L.length - 1; while (v[i] < mx * 0.9) i--;
    if (i > 0 && ALLIN.includes(key) && v[i - 1] >= mx * 0.9 && L[i] !== s.css) i--;   // a step of margin: worn plates open the gap during the day
    return { css: L[i], t: v[i] };
  }
  // what each open order needs of the gap, the first due first: from lo to hi it makes (nearly) as much of it as it can; css is the one to set. Not those made at the
  // cone, sorted out by the grapple, or that this plant cannot make, or not as it runs today (through the screens or past them)
  function gapNeeds(s) {
    const L = cssList(s), t = paceT(s), outs = L.map(c => outlook(s, c, t));
    return s.contracts.filter(c => c.key !== 'armour' && !isFull(c, c.made || 0) && !viaCone(s, c.key) && runAs(s, c.key) === s).sort((a, b) => a.due - b.due).map(c => {
      const v = outs.map(o => usable(o, c.key)), b = bestCss(s, c.key, t); if (b.css === null) return null; const at = L.indexOf(b.css); let i = at, j = at; while (i > 0 && v[i - 1] >= b.t * 0.8) i--; while (j < L.length - 1 && v[j + 1] >= b.t * 0.8) j++;
      return { c, css: b.css, lo: L[i], hi: L[j] };
    }).filter(Boolean);
  }
  const canProduce = (s, key, t) => cssList(s).some(c => usable(outlook(runAs(s, key), c, t), key) > 0.5);
  // the equipment missing for a product: the shortest list that makes classify() (or the grapple) turn it out.
  // [] = nothing missing, null = nothing you can buy makes it
  const KITS = [[], ['sikt'], ['sikt', 'kjegle'], ['sikt', 'hsi'], ['sikt', 'kjegle', 'vsi'], ['sikt', 'hsi', 'vsi'], ['grapple']];
  function missingKit(s, key) {
    for (const kit of KITS) {
      if (kit.some(k => k in SECOND && !s.up[k] && !isOpen(k))) continue;   // not for sale in this release
      if ((kit.includes('kjegle') && s.up.hsi) || (kit.includes('hsi') && s.up.kjegle)) continue;   // one secondary only
      const add = kit.filter(k => !s.up[k]); if (kit.length && !add.length) continue;
      const up = Object.assign({}, s.up); for (const k of add) up[k] = true;
      if (canProduce(Object.assign({}, s, { up }), key, paceT(s) * 40)) return add;
    }
    return null;
  }
  // how many shifts until each of these orders is full, with the plant as it is now (99 = not in sight)
  // stone saved for the cone: jaw and cone shifts in turn, the cone when there is a good shift's work (or what he has chosen for today)
  function shiftsToFill(s, orders, out, max = 60) {
    const stock = Object.assign({}, s.stock), L = orders.map(o => ({ o, key: o.key, t: o.t, made: o.made || 0 })), res = new Map(orders.map(o => [o, 99]));
    for (let n = 1; n <= max && L.length; n++) {
      const at = coarseMode(s) !== 'save' ? null : Object.assign({}, s, { stock }), pile = at ? pilesFor(at).reduce((a, p) => a + p.t, 0) : 0;
      if (at && pile > MIN_PILE && (n === 1 ? machineToday(s) === 'cone' : pile >= coneT(s) * 0.8)) { const c = coneDay(at); for (const k in c.fed) stock[k] = Math.max(0, (stock[k] || 0) - c.fed[k]); for (const k in c.prod) stock[k] = (stock[k] || 0) + c.prod[k]; }
      else for (const k in out) stock[k] = (stock[k] || 0) + out[k];
      for (const { c, take } of fillOrders(stock, L)) c.made += take;
      for (let i = L.length - 1; i >= 0; i--) if (isFull(L[i])) { res.set(L[i].o, n); L.splice(i, 1); }
    }
    return res;
  }
  // o: an accepted order, or a request (then judged as the last one in the book). The UI shows rows and next as they are.
  // rows: { k, ok, text, act }; act: { buy: id } | { css: mm } | { sort: key of SORTS }
  // state: 'ok' (keep crushing), 'do' (something to change first), 'late' (won't be ready in time), 'cant' (this plant can't make it)
  function checklist(s, o, bare) {   // bare: without looking at his other jaws
    const P = PRODUCTS[o.key], mine = s.contracts.includes(o), rows = [], book = mine ? s.contracts : s.contracts.concat([o]);
    const nm = (id) => UPGRADES.find(u => u.id === id).name.replace(/ \(.*\)$/, ''), low = (x) => /^[A-Z]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1);
    const left = Math.max(0, o.t - (o.made || 0)), days = o.frameOf ? o.frameOf.weeks * 5 : mine ? o.due - s.day + 1 : o.days + 1;
    const fromStock = left - 0.5 <= (fillOrders(Object.assign({}, s.stock), book).find(x => x.c === o) || { take: 0 }).take, own = !fromStock && viaCone(s, o.key);   // own: he makes it himself at the cone
    const V = runAs(s, o.key), out = outlook(V), now = usable(out, o.key), pace = paceT(s), best = bestCss(s, o.key);
    const kit = o.key === 'armour' ? (fromStock || s.up.grapple ? [] : ['grapple']) : fromStock || own || now > 0.5 || canProduce(s, o.key, pace * 40) ? [] : missingKit(s, o.key), no = mine ? 'Cancel it' : 'Decline it';
    let state = 'ok', next = null; const todo = (st, text, act) => { if (state === 'ok') state = st; if (!next) next = { text, act: act || null }; };
    let ot = false;   // in time with overtime
    let big = false;   // too many tonnes: cancelled for lateness long before it is full
    // 1. equipment
    if (kit === null) {
      rows.push({ k: 'kit', ok: false, text: ALLIN.includes(o.key) ? prim(s) ? `This crusher cannot make ${P.name}.` : `This jaw cannot make ${P.name}.` : `Your secondary crusher turns this into finer products. You no longer make ${P.name}.` });
      todo('cant', `${no}: only what is in stock can go to this order.`);
    } else if (kit.length) {
      kit.forEach((id, i) => rows.push({ k: 'kit', ok: false, text: `Missing: ${low(nm(id))}${id === 'kjegle' && isOpen('hsi') ? ' (or an impact crusher)' : ''}`, act: i ? null : { buy: id } }));
      todo('cant', `Buy the ${low(nm(kit[0]))} first${kit.length > 1 ? ', then the ' + kit.slice(1).map(x => low(nm(x))).join(' and the ') : ''}.${mine ? '' : ' Until then, decline it.'}`, { buy: kit[0] });
    } else rows.push({ k: 'kit', ok: true, text: fromStock ? 'Everything is in stock already' : 'You have the equipment' });
    // 2. the setting
    let css = s.css, sort = null;
    // through the screens or past them: the other way than today is one tap (not for what he makes at the cone, of stone that lies there)
    const turn = V !== s && !fromStock && !!kit && !kit.length && !(own && pilesFor(s).length);
    if (turn) {
      const all = past(V); rows.push({ k: 'past', ok: false, text: all ? 'The screens split your stone now. This order wants it unscreened' : 'All your stone goes in one pile now. This order wants it screened', act: { past: all } });
      todo('do', all ? 'Choose All in one pile, then run a shift.' : 'Choose Screen it, then run a shift.', { past: all });
    }
    if (own) {
      const P = pilesFor(s).reduce((a, p) => a + p.t, 0), today = machineToday(s) === 'cone';
      if (today) rows.push({ k: 'set', ok: true, text: coneSize(s) > 5 ? `You make it today: ${n0(P)} t of coarse stone waits` : said(s, `You make it at the cone today: ${n0(P)} t of coarse stone waits`) });
      else if (P >= MIN_PILE) { rows.push({ k: 'set', ok: false, text: coneSize(s) > 5 ? `Your other crusher makes it. ${n0(P)} t of coarse stone waits` : said(s, `The cone makes it. ${n0(P)} t of coarse stone waits`), act: { at: 'cone' } }); todo('do', coneSize(s) > 5 ? 'Run your other crusher today.' : said(s, 'Run the cone today.'), { at: 'cone' }); }
      else { rows.push({ k: 'set', ok: false, text: coneSize(s) > 5 ? 'Your other crusher makes it, but there is no stone for it yet' : said(s, 'The cone makes it, but there is no stone for it yet') }); todo('do', said(s, coarseMode(s) === 'sell' ? coneSize(s) > 5 ? 'Save the coarse stone (Today), and run the jaw.' : 'Save the coarse stone for the cone (Today), and run the jaw.' : coneSize(s) > 5 ? 'Run the jaw first, then your other crusher.' : 'Run the jaw first, then the cone.')); }
    } else if (!fromStock && kit && !kit.length) {
      if (o.key === 'armour') {
        // the sorting that gives the most: the player's own unless it gives nothing
        const alt = SORTS.map(x => ({ x, t: pace * armourShare(Object.assign({}, s, { armourSort: x.k })) })).filter(a => a.t > 0.5)[0];
        if (now > 0.5) rows.push({ k: 'set', ok: true, text: 'The grapple is sorting blocks out' });
        else if (alt) { sort = alt.x.k; rows.push({ k: 'set', ok: false, text: isFinite(sortMm(s)) ? 'No blocks are too big for this jaw. Sort out every block of a tonne' : 'The sorting grapple is off', act: { sort } }); todo('do', isFinite(sortMm(s)) ? 'Set the sorting grapple to every block of a tonne or more.' : 'Turn the sorting grapple on.', { sort }); }
        else { rows.push({ k: 'set', ok: false, text: 'The loads hold hardly any blocks that big' }); todo('cant', `${no}, or get bigger blocks: a bigger truck, or a coarser blast plan (Workshop).`); }
      } else if (best.css === null) {
        // only what the secondary cannot take is left over: find the output where there is some
        const wide = TIERS[s.tier].css[1]; let a = pace, b = pace * 40; while (b - a > Math.max(10, a * 0.03)) { const m = (a + b) / 2; if (canProduce(s, o.key, m)) b = m; else a = m; }
        const T = Math.ceil(b / 50) * 50;
        rows.push({ k: 'set', ok: false, text: `Your secondary crusher takes all the coarse rock. ${P.name} is only left over above about ${n0(T)} t a shift (you make ${n0(pace)} t)` });
        todo('cant', `${no}, or crush more than ${n0(T)} t a shift with the CSS at ${wide} mm.`);
      } else if (now >= best.t * 0.8) rows.push({ k: 'set', ok: true, text: `Gap (CSS) ${s.css} mm makes ${out[o.key] ? P.name : PRODUCTS[takes(o.key).find(k => out[k])].name + ': finer than asked, and that is fine'}` });
      else {
        css = best.css;
        const main = Object.entries(out).sort((x, y) => y[1] - x[1])[0];
        rows.push({ k: 'set', ok: false, text: now > 0.5 ? `Gap (CSS) ${s.css} mm gives little of it: ${css} mm is better` : `Gap (CSS) ${s.css} mm makes ${main ? PRODUCTS[main[0]].name : 'something else'}. Set it to ${css} mm`, act: { css } });
        todo('do', `Set the gap (CSS) to ${css} mm.`, { css });
      }
    }
    // 3. tonnes and 4. the deadline, at your pace (with the advised setting, if that is the step to take)
    const s1 = sort ? Object.assign({}, V, { armourSort: sort }) : V, plan = css === s.css && !sort ? out : outlook(s1, css), per = own ? usable(mixed(V), o.key) : usable(plan, o.key), n = shiftsToFill(V, book, plan).get(o), can = n < 99;
    const ahead = book.slice(0, book.indexOf(o)).some(c => takes(o.key).some(k => takes(c.key).includes(k)));
    if (state !== 'cant') {
      const late = n - days, lost = late >= LATE_MAX && !o.grand;
      rows.push({ k: 't', ok: can && late <= 0, text: `${fmt.t(left)} t left: ${fromStock ? 'delivered after this shift' : can ? `about ${pl(n, 'shift')} at ${n0(per)} t a shift` : 'more than you make in 60 shifts'}${!fromStock && ahead ? ', after the orders above it' : ''}` });
      rows.push({ k: 'due', ok: days >= 1 && late <= 0, text: `${mine ? 'Due day ' + o.due + ': ' : ''}${days < 1 ? `late by ${pl(1 - days, 'day')}` : `${pl(days, 'shift')} left, today included`}` });
      if (late > 0) {
        ot = shiftsToFill(V, book, outlook(s1, css, pace * 1.4)).get(o) <= days;
        const tail = lost ? ' It is cancelled when it is three days late.' : '';
        big = lost && !ot;
        // hopeless even at the best setting: say that, not which setting to use
        if (lost && !ot && state === 'do') next = null;
        todo('late', ot ? 'Keep the jaw full and work overtime to make it in time.' : (mine ? (lost ? `Too much for now: you make about ${n0(per)} t of it a shift. Crush a lot more, or cancel it.` : 'You need more tonnes a shift: AUTO on, clear jams fast, work overtime.') : `Too big for you now. ${no}, unless you can crush a lot more.`) + tail);
        if (state === 'do') state = 'late';
      }
    }
    // 5. the shape of the chippings: never stops a delivery, only the price
    if (o.fi && kit && !kit.length) {
      const fi = s.lastFI || flakiness(s, deposit(s)), bad = fiFails(o, fi), has = s.up.kjegle || s.up.hsi;
      const fix = bad && has && !s.up.vsi && isOpen('vsi') && !fiFails(o, flakiness(Object.assign({}, s, { up: Object.assign({}, s.up, { vsi: true }) }), deposit(s)));
      rows.push({ k: 'fi', ok: !bad, text: bad ? `Too flat: FI ${fi}, wanted ${o.fi} or less. Paid 20% less${fix ? '; a VSI fixes it' : '; fresh plates help'}` : `Shape is fine: FI ${fi}, limit ${o.fi}`, act: fix ? { buy: 'vsi' } : null });
    }
    // an order he has taken that this jaw cannot do, and another of his can
    if (mine && !bare && s.jaws && (state === 'cant' || state === 'late')) { const J = jawFor(s, o); if (J !== null) next = { text: `Your ${TIERS[J].name} can do this one. Take it into use.`, act: null, jaw: J }; }
    if (!next) next = { text: mine ? (fromStock ? 'Run a shift: it is delivered from stock when you finish.' : `Start the shift and keep the ${own ? secName(s) : 'jaw'} full. Your ${P.name} goes to this order by itself.`) : 'You can make this. Accept it, then just keep crushing.', act: null };
    return { state, big, rows, next, css, sort, past: turn ? past(V) : undefined, per, shifts: n, days, left, kit, own, fromStock, ot };
  }
  // ---------- the shift so far, as endDay would settle it ----------
  function madeSoFar(s, D) {
    const cn = D.at === 'cone', prod = Object.assign({}, made(s, D)), ln = cn ? s.prodAvg > 0 || lineJaw(s) !== null ? lineOutput(screened(s), s.lastHist || gradingAt(s, s.css), s.prodAvg).prod : {} : lineOutput(s, D.hist, D.tonnes).prod;
    for (const k in ln) prod[k] = (prod[k] || 0) + ln[k]; if (D.armourT > 0.05) prod.armour = (prod.armour || 0) + D.armourT;
    return prod;
  }
  // every order in the book with what it has if the shift ended now: { c, made, full }
  function orderBook(s, D) {
    const prod = madeSoFar(s, D), stock = stockNow(s, D); for (const k in prod) stock[k] = (stock[k] || 0) + prod[k];
    const got = new Map(fillOrders(stock, s.contracts).map(x => [x.c, x.take]));
    return s.contracts.map(c => { const made = c.made + (got.get(c) || 0); return { c, made, full: isFull(c, made), fits: usable(prod, c.key) > 0.5 }; });
  }
  // the stockpile during a shift, a row per product: { key, stock, today, order (someone wants it), need }. need: what the open orders still lack when the
  // stock and today's stone are counted in, as in the order strip. B: orderBook(s, D), when it is at hand. Products an order wants stand first
  function stockBook(s, D, B = orderBook(s, D)) {
    const stock = stockNow(s, D), prod = madeSoFar(s, D), need = {}; for (const x of B) need[x.c.key] = (need[x.c.key] || 0) + (x.full ? 0 : x.c.t - x.made);
    return Object.keys(PRODUCTS).map(key => ({ key, stock: stock[key] || 0, today: prod[key] || 0, order: key in need, need: need[key] || 0 })).filter(r => r.order || r.stock > 0.5 || r.today > 0.5).sort((a, b) => b.order - a.order);
  }
  // the books for a day on a copy of the company: nothing in s changes
  function dryDay(s, D) { return endDay(JSON.parse(JSON.stringify(s)), D, null, true); }
  // no open orders: what the market takes of today's main product, and whether more crushing costs more than it brings in
  function spotNow(s, D) {
    const prod = madeSoFar(s, D), top = Object.entries(prod).filter(([k]) => k !== 'armour').sort((a, b) => b[1] - a[1])[0]; if (!top || !(D.tonnes > 1)) return null;
    const k = 1 + Math.max(5, paceT(s) * 0.04) / D.tonnes, byMat = {}; for (const m in D.byMat) byMat[m] = D.byMat[m] * k;
    const more = Object.assign({}, D, { tonnes: D.tonnes * k, hist: Array.from(D.hist).map(v => v * k), byMat, kWh: D.kWh * k, fedT: Math.max(0, D.fedT - (D.leftT || 0)) * k, leftT: 0 }); if (D.at === 'cone') { more.fed = {}; for (const f in D.fed) more.fed[f] = D.fed[f] * k; }
    return { key: top[0], takes: demand(s, top[0], s.day), loses: dryDay(s, more).netDay < dryDay(s, D).netDay };
  }
  const blankDay = () => ({ tonnes: 0, hist: [], byMat: {}, kWh: 0, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: 0, jamT: 0, scrap: 0, runT: 0 });
  // an ordinary shift (your average, at the setting you have) with the book as it is: what it would leave
  function forecast(s) {
    if (machineToday(s) === 'cone') { const c = coneDay(s); return dryDay(s, Object.assign(blankDay(), c.D, { byMat: deposit(s), kWh: c.t * 1.2, runT: 100 })).netDay; }
    const T = paceT(s), dep = deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0), soil = s.up.scalper ? 0 : s.strip ? 0.05 : 0.2, byMat = { jord: T * soil };
    for (const k in dep) byMat[k] = T * (1 - soil) * dep[k] / W;
    return dryDay(s, { tonnes: T, hist: gradingAt(s, s.css).map(v => v * T), byMat, kWh: T * 0.25, crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, fedT: T, jamT: 0, scrap: 0, runT: 100, armourT: T * armourShare(s) }).netDay;
  }
  // during a shift: the one thing that is wrong right now for the orders in the book, or null.
  // D: the shift so far; frac: how much of the shift is gone
  function orderAlert(s, D, frac) {
    if (!s.contracts.length) return null;
    const prod = madeSoFar(s, D);
    const stock = stockNow(s, D); for (const k in prod) stock[k] = (stock[k] || 0) + prod[k];
    const got = fillOrders(stock, s.contracts), of = (c) => (got.find(x => x.c === c) || { take: 0 }).take;
    const open = s.contracts.filter(c => !isFull(c, c.made + of(c))).sort((a, b) => a.due - b.due);
    if (!open.length) return null;
    const made = Object.entries(prod).sort((a, b) => b[1] - a[1])[0]; if (!made) return null;
    // nothing made today suits any open order, though the plant could
    if (D.at === 'cone' && !open.some(c => usable(prod, c.key) > 0.5)) return null;   // (the setting of the jaw has nothing to do with today)
    if (!open.some(c => usable(prod, c.key) > 0.5)) {
      const L = open.filter(x => bestCss(s, x.key).css !== null && x.key !== 'armour'), c = L.find(x => runAs(s, x.key) === s) || L[0]; if (!c) return null;
      if (runAs(s, c.key) !== s) return { k: 'wrong', c, text: `${c.cust} wants ${PRODUCTS[c.key].name}`, how: past(s) ? 'Today all your stone goes in one pile. Choose Screen it before the next shift.' : 'The screens split your stone today. Choose All in one pile before the next shift.' };
      const b = bestCss(s, c.key).css, up = b > s.css;
      return { k: 'wrong', c, text: `${c.cust} wants ${PRODUCTS[c.key].name}`, how: b === s.css && !gapOff(s) ? `You are making ${PRODUCTS[made[0]].name}. Worn plates or a full jaw make it coarser: lower the CSS a step.` : `You are making ${PRODUCTS[made[0]].name}, which this order can't take. ${s.up.hydro ? `Set the CSS to ${b} mm with ${up ? '+' : '−'}.` : `Set the CSS to ${b} mm in the Workshop after the shift.`}` };
    }
    const c = open[0], l = c.t - c.made - of(c);
    if (c.due <= s.day && frac > 0.6 && usable(prod, c.key) > 0.5) return { k: 'due', c, text: `${c.cust}: ${fmt.t(l)} t to go today`, how: `Due today. Overtime after 15:00 counts too. Late costs ${c.grand ? 1 : 4}% a day.` };
    return null;
  }

  const day0 = (s) => s.day;
  // milestones: returns the goals completed just now (and applies their rewards)
  function checkGoals(s, D) {
    if (!s.goals) s.goals = { done: {}, flags: {} };
    const out = [];
    for (const g of goalsOf(s)) {
      if (s.goals.done[g.id]) continue;
      let ok = false; try { ok = !!g.check(s, D, s.goals.flags || {}); } catch (e) { ok = false; }
      if (!ok) continue;
      s.goals.done[g.id] = s.day; s.rep = Math.min(100, s.rep + (g.rep || 0));
      if (g.grant) { s.money += g.grant; }
      out.push(g);
    }
    return out;
  }
  // milestones reached at the end of a shift: a grant is money in the account, so it goes on the report as a line
  // (Result + the old balance = In the account), and into the day's history
  function goalsAfterShift(s, rep) {
    const got = checkGoals(s, null);
    for (const g of got) if (g.grant) {
      rep.lines.push(['Start-up grant: ' + g.name, g.grant]); rep.netDay += g.grant; rep.grants = (rep.grants || 0) + g.grant;
      const h = s.hist[s.hist.length - 1]; if (h && h.day === rep.day) h.net = Math.round(h.net + g.grant);
    }
    rep.money = s.money; { const h = s.hist[s.hist.length - 1]; if (h && h.day === rep.day) h.money = Math.round(s.money); }
    return got;
  }
  // the next goal to show: the first not done (tutorial goals in order, later ones as they come)
  let goalSave = null;   // the company the goal texts are read for (the grand project's tonnes depend on its economy)
  function nextGoal(s) { goalSave = s; if (!s.goals) return null; return goalsOf(s).find(g => !s.goals.done[g.id]) || null; }
  function goalsOf(s) { return GOALS.filter(g => !g.only || (s && g.only(s))); }
  function goalsDone(s) { return s.goals ? goalsOf(s).filter(g => s.goals.done[g.id]).length : 0; }
  const LOAN_RATE = 0.12, LOAN_FEE = 0.02;
  // loans move in whole dollars (a rescue used to leave cents on the loan)
  function takeLoan(s, amt) { const lim = loanLimit(s); const a = Math.floor(Math.min(amt, lim - s.loan)); if (a <= 0) return 'limit'; s.loan += a; s.money += a - Math.round(a * LOAN_FEE); return 'ok'; }
  // what a repayment can be: no more than the loan, and no more than the whole dollars in the account
  function repayable(s, amt = Infinity) { return Math.max(0, Math.min(amt, Math.ceil(s.loan), Math.floor(Math.max(0, s.money)))); }
  function repay(s, amt) { const a = repayable(s, amt); if (a <= 0) return 'no'; s.loan = Math.max(0, s.loan - a); s.money -= a; return 'ok'; }

  return {
    VERSION, KEY, newGame, load, loadInfo, onFail, store, seenNow, wipe, storeShift, loadShift, clearShift, shiftJaw, dateOf, dateStr, month, weather, deposit, depositName, seasonFactor,
    d95, classify, past, setPast, runAs, made, coneMade, coarseMode, piles, pilesFor, coneNo, machineToday, coneDay, coneT, coneSize, coneFit, isHsi, kindOf, secKind, secName, said, lacks, fineOpen, hasCone, mixed, PILE, canMake, fits, passing, advise, LATE_MAX, checklist, orderAlert, orderBook, stockBook, dryDay, spotNow, forecast, canFinish, hasOrder, ensureOffer, outlook, stageLoad, plantNow, gyrTonnes, gradingAt, paceT, fillOrders, usable, ALLIN, quality, spotPrice, demand, genOffers, acceptOffer, declineOffer, cancelTerms, cancelContract,
    machineValue, loanLimit, owned, bought, offer, kitOf, kitMissing, kitShare, kitOffer, buyKit, kitId, KIT_OF, PARTS, crewDay, priceOf, ek, grandT, tierPrice, moveCost, starDays, goalSave: () => goalSave, buyUpgrade, buyTier, useCone, sellCone, newLiners, trialOf, trialOpen, giveBack, headLacks, headStart, setCss, gapOff, gapNeeds, coneWorth, coneState, useJaw, sellJaw, jawKept, prim, primNeeds, primFeed, primLife, PRIM_T, spareJaw, pack, unpack, jawWorth, jawState, jawLoss, asJaw, lineJaw, topJaw, truckMax, tierOffer, tierOffers, turnPlates, newPlates, buySpareToggle, newBelts, newGuard, grease, bearingService, plateLife, healthFactor, wornParts,
    endDay, stationPay, lineDay, lineShare, LINES, RUN, takeLoan, repay, repayable, GOALS, goalsOf, checkGoals, goalsAfterShift, bookUsed, bookHeld, bookFull, BOOK, bookMax, moveLosses, nextGoal, goalsDone, LOAN_RATE, LOAN_FEE,
    PAINTS, DECAL_PRICE, cos, buyPaint, buyDecal, tierLook,
    whatsNewDue, upgradeEcon, keepEcon, nextTier, SORTS, sortMm, blockT, armourShare, paidK, PHASE2,
    lineK, priceK, CONE_CAP, SCREENED, big, developed, parked, ownCount, managed, MANAGERS, managerPrice, hireManager, siteLook, buyPrice, quarriesForSale, estateOf, buyQuarry, switchQuarry, needsForQuarry, netAvg,
    QUARRIES, quarryMoves, moveQuarry, grandInfo, flakiness, CHIPS, BIDS, bidChance, placeBid, rescueTerms, rescue, awayProduction, addStock, advice
  };
})();
