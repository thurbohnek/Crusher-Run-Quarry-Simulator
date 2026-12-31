// QA: every player-visible string, scanned in the running game (360×800 phone).
// Visits title, new company, handbook, settings, every office tab at three stages of a career, order details,
// a shift (HUD, canvas text, pause, overtime), the shift report, the finale, the rescue screen, the away card and
// the "shift interrupted" screen. Collects document text, attribute text (aria-label, title, placeholder), every
// text node the page ever shows (MutationObserver: toasts, captions, hints) and every string drawn on a canvas
// (fillText/strokeText). Fails on placeholder bugs, Norwegian ids, singular/plural slips and mismatched names.
// node test/qa_text.js   (needs node build.js first)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { openTab } = require('./nav');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const HTML = fs.readFileSync(path.join(__dirname, '..', 'rock-crusher.html'), 'utf8');

function midSave() {
  const s = Career.newGame('Granite & Co'); s.seed = 7; s.day = 30; s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.css = 110; s.prodAvg = 900; s.stats.days = 29; s.stats.totalT = 30000;
  s.hist = [{ day: 28, t: 850, net: 30000, money: 460000 }, { day: 29, t: 900, net: 40000, money: 500000 }]; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; s.lastCss = 110; s.money = 500000; s.lastMain = 'f816';
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = { tip1: 3, crush5: 3, feed: 3, sledge: 3, shift1: 1, order1: 2, deliver1: 4, week: 10, tier1: 12, sikt: 14, t5000: 15, tier2: 20, kjegle: 25 };
  s.stock = { f816: 120, f04: 2400.4 }; s.spareToggle = 1;
  s.tender = { id: 30313, cust: 'County Highways', job: 'road widening', key: 'f032', t: 4000, base: 170, days: 10, closes: 30, bid: null };
  s.offers = [{ id: 1, cust: 'Baker & Sons Builders', job: 'Frame agreement: 400 t every week for 4 weeks', key: 'f816', t: 1600, price: 160, days: 20, made: 0, frameOf: { tw: 400, weeks: 4 } },
    { id: 2, cust: 'City Asphalt Works', job: 'aggregate for asphalt', key: 'f48', t: 600, price: 220, days: 5, made: 0, fi: 20 }];
  s.contracts = [{ id: 11, cust: 'Riverside Council', job: 'water main trench', key: 'f1632', t: 1200, price: 190, days: 3, due: 31, made: 300 },
    { id: 12, cust: 'Valley Council', job: 'footpath and cycle track', key: 'f04', t: 300, price: 120, days: 2, due: 30, made: 10 }];
  s.frames = [{ id: 99, cust: 'Stonebridge Construction', key: 'f816', tw: 300, price: 165, weeks: 4, left: 3, done: 1, week: 2, next: 33 }];
  return s;
}
function lateSave() {
  const s = midSave(); s.day = 140; s.tier = 3; s.css = 200; s.prodAvg = 2400; s.stats.days = 139; s.stats.totalT = 330000; s.money = 3500000; s.loan = 400000; s.rep = 80;
  Object.assign(s.up, { breaker: 2, hydro: true, magnet: true, vfd: true, early: true, autogrease: true, lights: true, sales: true, stockloader: true, loader: 2, blast: true, dust: true, lines: 2, truck2: true, scalper: true, mobile: true, vsi: true });
  s.feedMm = 250; s.bench = 'hard'; s.quarry = 1; s.quarryT0 = 260000; s.quarriesDone = [0]; s.grand = { state: 'active', day: 135, lots: 3, done: 0, start: 135 };
  const G = Career.QUARRIES[1].grand;
  s.contracts = [1, 2, 3].map(i => ({ id: 1350777 + i, cust: G.cust, job: G.job + ' · Lot ' + i, key: ['f816', 'f1632', 'f63120'][i - 1], t: 9000, price: 250, days: 24, due: 159, made: 1000 * i, grand: true }));
  s.investor = { share: 0.2, until: 170 }; s.cos = { own: ['factory', 'yellow'], paint: 'yellow', decal: true, decalOn: true };
  for (const g of Career.GOALS) if (g.id !== 'grand') s.goals.done[g.id] = s.goals.done[g.id] || 100;
  s.goals.done.grand = 120; s.finalShown = 1;
  return s;
}
function finaleSave() {
  const s = lateSave(); s.quarry = 0; s.quarryT0 = 0; s.quarriesDone = []; s.contracts = []; s.investor = null;
  // the last of the three lots is all but delivered: tonight's books finish it, and the last milestone falls
  s.grand = { state: 'active', day: 120, lots: 3, done: 2, start: 120 };
  s.contracts = [{ id: 1200779, cust: Career.QUARRIES[0].grand.cust, job: Career.QUARRIES[0].grand.job + ' · Lot 3', key: 'f63120', t: 3000, price: 200, days: 24, due: 144, made: 2999.8, grand: true }];
  delete s.goals.done.grand; delete s.finalShown; return s;
}
function movesSave() {   // the first grand project is done: the overview offers the other three quarries
  const s = finaleSave(); s.contracts = []; s.grand = { state: 'done', day: 120, lots: 3, done: 3, start: 100, end: 140 }; s.goals.done.grand = 140; s.finalShown = 1; return s;
}
function overSave() { const s = midSave(); s.money = -260000; s.over = true; s.neg = 5; s.up.breaker = 1; s.up.magnet = true; return s; }

(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  // report lines with a count: one piece / two pieces (was "Scrap iron (1 pcs)")
  {
    const fakeD = (t) => ({ tonnes: t, kg: t * 1000, hist: Float64Array.from([0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0].map(v => v * t)), byMat: { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 1.2,
      crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: t * 1.05, dumps: 0, jamT: 0, oversizeIn: 0, runT: 1000, idleT: 0, leftT: 0 });
    for (const [n, piece, rock] of [[1, '1 piece', '1 rock went'], [2, '2 pieces', '2 rocks went'], [1200, '1,200 pieces', '1,200 rocks went']]) {
      const s = midSave(); const D = Object.assign(fakeD(200), { scrap: n, overspill: n, beltDmgKr: 5000 });
      const rep = Career.endDay(s, D, null), txt = [...rep.lines, ...rep.costs].map(x => x[0]).concat(rep.events.map(e => e.text));
      ok(txt.includes('Scrap iron (' + piece + ')') && txt.includes('Repair: rock over the edge (' + piece + ')') && txt.some(t => t.startsWith(rock + ' over the edge')), `report counts ${n}: "${piece}", "${rock}"`);
    }
  }
  // the goal card's placeholder in shell.html matches the number of goals (it said 1/22 with 23 goals)
  { const m = fs.readFileSync(path.join(__dirname, '..', 'src', 'shell.html'), 'utf8').match(/id="goalLab">Goal 1\/(\d+)</); ok(m && +m[1] === Career.goalsOf(Career.newGame()).length, 'shell.html goal placeholder Goal 1/' + (m && m[1]) + ' of ' + Career.goalsOf(Career.newGame()).length + ' (a new company)' + ' goals'); }
  const all = new Map();   // text -> where it was seen
  const add = (t, where) => { for (const line of String(t).split('\n')) { const l = line.trim(); if (l && !all.has(l)) all.set(l, where); } };
  async function page(save, extra) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(([sv, ex]) => {
      try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { if (sv) localStorage.setItem('rc_save_v5', sv); else localStorage.removeItem('rc_save_v5'); if (ex) localStorage.setItem('rc_shift', ex); sessionStorage.setItem('seeded', '1'); } } catch (e) {}
      window.RC_NOTOUR = 1; window.__txt = [];
      for (const fn of ['fillText', 'strokeText']) { const o = CanvasRenderingContext2D.prototype[fn]; CanvasRenderingContext2D.prototype[fn] = function (t, ...a) { if (window.__txt.length < 20000 && !window.__txt.includes('C:' + t)) window.__txt.push('C:' + t); return o.call(this, t, ...a); }; }
      const grab = (n) => { if (n.nodeType === 3) { if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) return; const v = n.nodeValue.trim(); if (v && window.__txt.length < 20000) window.__txt.push('M:' + v); } else if (n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.nodeName)) { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); for (let x = w.nextNode(); x; x = w.nextNode()) grab(x); } };
      new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') grab(m.target); else if (/^(SCRIPT|STYLE)$/.test(m.target.nodeName)) continue; else m.addedNodes.forEach(grab); } }).observe(document, { subtree: true, childList: true, characterData: true });
    }, [save ? JSON.stringify(save) : null, extra ? JSON.stringify(extra) : null]);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route(/^http:\/\/test\.local\//, r => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('http://test.local/?nointro'); await p.waitForTimeout(900);
    p.snap = async (where) => {
      const t = await p.evaluate(() => {
        const out = [document.body.innerText];
        document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(e => { for (const a of ['aria-label', 'title', 'placeholder']) if (e.getAttribute(a)) out.push(e.getAttribute(a)); });
        return out.join('\n');
      });
      add(t, where);
    };
    p.harvest = async (where) => { await p.snap(where); for (const t of await p.evaluate(() => window.__txt.splice(0))) add(t.slice(2), where + (t[0] === 'C' ? ' (canvas)' : ' (dom)')); };
    p.tabs = async (where) => { for (const t of ['overview', 'orders', 'workshop', 'equipment', 'bank', 'hb', 'set']) { await openTab(p, t); await p.waitForTimeout(120); await p.snap(where + ' tab ' + t); }
      await openTab(p, 'orders'); await p.waitForTimeout(100);
      const ids = await p.$$eval('[data-od]', els => els.map(e => e.dataset.od));
      for (const id of ids) { await p.click(`[data-od="${id}"] .ol`); await p.waitForTimeout(120); await p.snap(where + ' order ' + id); if (await p.$('#bOdCan')) { await p.click('#bOdCan'); await p.snap(where + ' cancel ' + id); } await p.click('#bOdBack'); await p.waitForTimeout(80); } };
    p.closeCards = async () => { for (let i = 0; i < 3; i++) { if (await p.$('#adCardOk')) { await p.click('#adCardOk'); await p.waitForTimeout(100); } } };
    return p;
  }
  const errs = [];
  // 1: fresh install: title, handbook, settings, new company, day 1, the first shift and its report
  {
    const p = await page(null);
    // one shared formatter for numbers, tonnes and plurals (util.js fmt), used by career.js and game.js
    const F = await p.evaluate(() => [fmt.pl(1, 'piece'), fmt.pl(2, 'piece'), fmt.pl(0, 'working day'), fmt.pl(1, 'working day'), fmt.pl(1234, 'tonne'), fmt.pl(1, 'quarry', 'quarries'), fmt.pl(3, 'quarry', 'quarries'), fmt.n(1234567.4), fmt.t(12.34), fmt.t(1234.4), fmt.kr(-1e5)]);
    ok(F.join('|') === '1 piece|2 pieces|0 working days|1 working day|1,234 tonnes|1 quarry|3 quarries|1,234,567|12.3|1,234|−$9,300', 'fmt.pl / fmt.n / fmt.t: ' + F.join('|'));
    ok(await p.evaluate(() => window.__rcSkip(8)) === undefined, '__rcSkip does nothing outside a shift');
    await p.harvest('title');
    await p.click('#bBook'); await p.waitForTimeout(150); await p.harvest('handbook'); await p.click('#bBk');
    await p.click('#bSet'); await p.waitForTimeout(150); await p.harvest('settings (title)'); await p.click('#bSetBk');
    await p.click('#bNew'); await p.waitForTimeout(150); await p.harvest('new company');
    await p.click('#bGo'); await p.waitForTimeout(400); await p.tabs('day 1');
    await p.click('#bShift'); await p.waitForTimeout(2500); await p.click('#tFeed'); await p.waitForTimeout(7000);
    await p.click('#tHammer'); await p.waitForTimeout(300); await p.click('#tPry'); await p.click('#tLift'); await p.click('#tMotor'); await p.waitForTimeout(500); await p.click('#tFeed'); await p.waitForTimeout(800); await p.click('#tMotor');
    await p.harvest('first shift');
    await p.click('#bPause'); await p.waitForTimeout(150); await p.harvest('pause');
    await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(800); await p.harvest('report day 1');
    await p.click('#bOff'); await p.waitForTimeout(400); await p.harvest('office day 2');
    errs.push(...p.errs); await p.context().close();
  }
  // 2: mid-career: away card, tender, frame agreement, contracts due today and tomorrow
  {
    const s = midSave(); s.lastSeen = Date.now() - 6 * 3.6e6;
    const p = await page(s);
    await p.click('#bCont'); await p.waitForTimeout(500); await p.harvest('away card'); await p.closeCards();
    await p.tabs('mid'); await p.harvest('mid office');
    await p.click('#bShift'); await p.waitForTimeout(2500); await p.click('#tFeed'); await p.waitForTimeout(6000); await p.harvest('mid shift');
    // the chain and hoist: a block hanging on the hook, its card, the warnings
    await p.evaluate(() => { const sm = window.__rcSim(), G = Machine.G; sm.stop(); sm.m.w = 0; for (const o of sm.rocks.slice()) if (o.x < G.FX + 60 && o.y > G.TOP - 200) sm.removeRock(o);
      const b = sm.addRock(Rocks.genBlockPoly(650 / 2 / sm.mmpx, MATS.gneis, sm.rng, 0), (G.FX + 300) / 2, G.TOP + 30, 0, MATS.gneis); sm.step(1 / 2000); sm.liftStart(b.x, b.y); });
    await p.waitForSelector('#hoist:not(.hidden)', { timeout: 20000 }).catch(() => {}); await p.harvest('hoist');
    await p.evaluate(() => window.__rcSim().start()); await p.click('#bLower'); await p.waitForTimeout(300); await p.harvest('hoist');
    // Drop it let that block fall: hook another one, then set it aside (the dropped block may still be falling on a slow machine: clear above the mouth too)
    await p.evaluate(() => { const sm = window.__rcSim(), G = Machine.G; sm.stop(); sm.m.w = 0; for (const o of sm.rocks.slice()) if (o.x < G.FX + 60 && o.y > G.TOP - 1200) sm.removeRock(o);
      const b = sm.addRock(Rocks.genBlockPoly(650 / 2 / sm.mmpx, MATS.gneis, sm.rng, 0), (G.FX + 300) / 2, G.TOP + 30, 0, MATS.gneis); sm.step(1 / 2000); sm.liftStart(b.x, b.y); });
    await p.waitForSelector('#hoist:not(.hidden)', { timeout: 20000 }).catch(() => {});
    await p.click('#bAside'); await p.waitForTimeout(300); await p.harvest('hoist');
    await p.click('#bPause'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(800); await p.harvest('mid report');
    errs.push(...p.errs); await p.context().close();
  }
  // 3: late career at a second quarry: grand project active, every upgrade, hydraulics, breaker, investor, overtime
  {
    const p = await page(lateSave());
    await p.click('#bCont'); await p.waitForTimeout(500); await p.closeCards();
    await p.tabs('late'); await p.harvest('late office');
    await p.click('#bShift'); await p.waitForTimeout(2500); await p.click('#tFeed'); await p.waitForTimeout(5000); await p.click('#cPlus'); await p.waitForTimeout(500); await p.harvest('late shift');
    // run the clock on to 15:00 with the developer hook (the plant keeps running: no broken toggle plate on the screen)
    const h = await p.evaluate(() => window.__rcSkip(8)); ok(h >= 15 && h < 16, '__rcSkip(8) runs the clock to 15:00 (' + h + ')');
    await p.waitForFunction(() => document.getElementById('bOtNo') || document.getElementById('bOff'), null, { timeout: 20000 }).catch(() => {});
    await p.harvest('overtime ask');
    ok(!!(await p.$('#bOtYes')), 'the overtime question came at 15:00');
    if (await p.$('#bOtYes')) { await p.click('#bOtYes'); await p.waitForTimeout(1500); await p.harvest('overtime');
      const h2 = await p.evaluate(() => window.__rcSkip(9)); ok(h2 === 19, '__rcSkip stops at 19:00 (' + h2 + ')');
      await p.waitForFunction(() => document.getElementById('bOff'), null, { timeout: 20000 }).catch(() => {}); }
    else if (await p.$('#bOtNo')) await p.click('#bOtNo');
    await p.waitForTimeout(500); await p.harvest('late report');
    ok(!!(await p.$('#bOff')), 'late shift reached the report');
    ok(all.has('Friday 15 October 2027 · overtime 4.0 h') && all.has('It was 19:00, so the crew went home.'), 'the report shows four hours of overtime up to 19:00');
    errs.push(...p.errs); await p.context().close();
  }
  // 4: the finale (last milestone falls on this shift's books)
  {
    const p = await page(finaleSave());
    await p.click('#bCont'); await p.waitForTimeout(500); await p.closeCards();
    await p.click('#bShift'); await p.waitForTimeout(1500); await p.click('#bPause'); await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(800); await p.harvest('finale report');
    await p.click('#bOff'); await p.waitForTimeout(17500); await p.harvest('finale captions');
    await p.mouse.click(180, 400); await p.waitForTimeout(2500); await p.harvest('finale roll');
    await p.mouse.click(180, 400); await p.waitForTimeout(1000); await p.harvest('finale end');
    ok(!!(await p.$('#bFinGo')), 'finale reached its end card');
    errs.push(...p.errs); await p.context().close();
  }
  // 5: bankrupt: rescue offer
  {
    const p = await page(overSave());
    await p.harvest('title (bankrupt)'); await p.click('#bResc'); await p.waitForTimeout(300); await p.harvest('rescue');
    errs.push(...p.errs); await p.context().close();
  }
  // 6: a shift left half-way (checkpoint)
  {
    const s = midSave(); s.contracts = []; const D = { tonnes: 1, dumps: 1, fedT: 1, hist: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], byMat: { marmor: 1 }, kWh: 3, crushes: 3, blows: 0, splits: 0, spalls: 0, toggles: 0, trips: 0, jamT: 0, idleT: 0, runT: 10 };
    const p = await page(s, { v: 1, day: s.day, seed: s.seed, t: 0.4, carry0: 0, D });
    await p.click('#bCont'); await p.waitForTimeout(400); await p.harvest('shift interrupted');
    await p.click('#bLeftEnd'); await p.waitForTimeout(600); await p.harvest('report after leaving');
    errs.push(...p.errs); await p.context().close();
  }
  // 7: the first grand project is done: the overview offers new quarries, each with its own grand project
  {
    const p = await page(movesSave());
    await p.click('#bCont'); await p.waitForTimeout(500); await p.closeCards();
    await openTab(p, 'overview'); await p.waitForTimeout(150); await p.harvest('new quarries');
    const cards = await p.$$eval('[data-mv]', els => els.map(e => e.closest('.card').innerText));
    ok(cards.length === 3 && cards.every(t => /· its own grand project: the [^:]+$/m.test(t.split('\n').find(l => /grand project/.test(l)) || '')), 'quarry cards: one colon, lower-case "the" in "its own grand project: the …"');
    ok(cards.some(t => t.includes('its own grand project: the Ridge Rail Link (track ballast and formation)')) || cards.some(t => /its own grand project: the Ridge Rail Link/.test(t)), 'Northern Ridge card names the Ridge Rail Link');
    errs.push(...p.errs); await p.context().close();
  }
  // 8: without developer mode the clock hook is dead, even in a shift
  {
    const p = await page(midSave());
    await p.click('#bCont'); await p.waitForTimeout(500); await p.closeCards();
    await p.click('#bShift'); await p.waitForTimeout(2500);
    await p.evaluate(() => Studio.dev(false)); await p.waitForTimeout(1200);   // DEV() re-reads the kit flag after a second
    ok(await p.evaluate(() => window.__rcSkip(8) === undefined && window.__rcSim() === undefined), '__rcSkip and __rcSim are off without developer mode');
    await p.waitForTimeout(800); ok(!(await p.$('#bOtYes')), 'and the clock did not move (no overtime question)');
    errs.push(...p.errs); await p.context().close();
  }
  await b.close();

  const texts = [...all.keys()];
  const out = path.join(require('os').tmpdir(), 'qa_text_strings.txt'); fs.writeFileSync(out, texts.map(t => all.get(t) + '\t' + t).join('\n'));
  ok(texts.length > 400, 'collected ' + texts.length + ' distinct strings');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  const bad = (re, what, filter) => { const hits = texts.filter(t => re.test(t) && (!filter || filter(t))); ok(!hits.length, what + (hits.length ? ': ' + hits.slice(0, 6).map(t => `[${all.get(t)}] ${t.slice(0, 140)}`).join(' || ') : '')); };
  bad(/\bundefined\b|\bNaN\b|Infinity|\[object|\bnull\b/, 'no undefined/NaN/Infinity/null/[object]');
  bad(/\S {2,}\S/, 'no double spaces');
  bad(/\b(granitt|gneis|skifer|marmor|kjegle|sikt|spreng|jord|stein|knuser|steinbrudd|pukk|grus|kunde|ordre|dag|uke|skift|kr)\b/i, 'no Norwegian words or internal ids');
  bad(/norw|norge|norsk|steel ?works|stålverk|mo i rana|[æøåÆØÅ]/i, 'no references to Norway or the steel works');
  bad(/(^|[^\d.,])1 (days|working days|trucks|tonnes|rocks|loads|times|hours|weeks|lots|orders|blocks|stones|lines|stars|pieces)\b/, 'no "1 <plural>"');
  bad(/\bpcs\b/, 'no "pcs" (pieces are counted in words: "1 piece", "2 pieces", "1 in stock")');
  bad(/\(\$[\d,]+\)/, 'no amount in brackets after a name (the rescue list reads "X for $1,234")', t => /\) \(\$/.test(t));
  bad(/grand project: The |grand project: [^·]*: /, 'a grand project inside a sentence has no capital "The" and no second colon');
  ok(all.has('1 in stock') && all.has('0 in stock'), 'spare toggle plates: "0 in stock" / "1 in stock"');
  ok([...all.keys()].some(t => /ran for 29 working days/.test(t)), 'rescue screen: "ran for 29 working days"');
  bad(/\b(colors?|catalog|millimeters?|meters?|tons)\b/i, 'UK spelling throughout (colour, catalogue, millimetre, metre, tonne)');
  bad(/\d{4,}\s?t\b/, 'tonnages of 1,000 and more have a thousands separator', t => !/\b(19|20)\d\d\b/.test(t));
  bad(/motorway/i, 'no motorway wording at another quarry\'s grand project', t => /^Cancel|cancelled as a whole/.test(t));
  bad(/Feed (\d+)×(\d+) mm/, 'type plate feed opening matches the model name', t => { const m = t.match(/Feed (\d+)×(\d+) mm/); return !['400×600', '600×900', '900×1200', '1200×1500'].includes(m[1] + '×' + m[2]); });
  bad(/bigger loader/, 'trucks are called trucks (no "bigger loader")');
  bad(/magnet over the feeder/i, 'no tip promising the magnet stops steel before the jaw');
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
