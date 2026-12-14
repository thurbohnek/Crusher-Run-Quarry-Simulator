// QA regressions for the career & economy flow (no physics): node test/qa_career.js
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career, PRODUCTS } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const fakeD = (t) => ({ tonnes: t, kg: t * 1000, hist: Float64Array.from([0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0].map(v => v * t)), byMat: { granitt: t * 0.6, gneis: t * 0.4 }, kWh: t * 1.2,
  crushes: 0, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, reliefs: 0, clears: 0, rejectT: 0, bySrc: {}, steelOut: 0, scrap: 0, maxAmps: 0, fedT: t * 1.05, dumps: 0, jamT: 0, oversizeIn: 0, runT: 1000, idleT: 0, leftT: 0 });
const uniq = (a) => new Set(a).size === a.length;

// --- contract ids are unique: two frame agreements started the same day used to get the same weekly id ---
{
  let dups = 0, checked = 0;
  for (let fid = 1; fid <= 14; fid++) {
    const s = Career.newGame('T'); s.seed = 5; s.stats.days = 10; s.prodAvg = 300;
    // frame A signed a week earlier (week 2 comes today), frame B signed today (week 1): ids day*100+71+week+(id%7)
    s.frames = [{ id: fid, cust: 'A', key: 'k090', tw: 100, price: 130, weeks: 4, left: 3, done: 1, week: 1, next: s.day }];
    s.offers = [{ id: fid + 1, cust: 'B', job: 'x', key: 'k090', t: 400, price: 130, days: 20, made: 0, frameOf: { tw: 100, weeks: 4 } }];
    Career.acceptOffer(s, fid + 1);
    s.offers = [];
    // acceptOffer ticks all frames: A gets week 2, B week 1
    const ids = s.contracts.map(c => c.id); checked++; if (!uniq(ids)) dups++;
  }
  ok(dups === 0, `frame week contracts get unique ids (${checked} cases, ${dups} duplicates)`);
}

console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
