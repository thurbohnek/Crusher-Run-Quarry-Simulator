// How long the late game lasts: whole careers played fast, with the tallies of real simulated shifts (test/late_tallies.json:
// 75 s of the simulator for the PE-900, PE-1200 and PE-1500, scaled to a shift; the two small crushers are estimates from
// their usual output) instead of simulating every shift again. The bot buys what
// it can afford in a sensible order. It says what a rich company has left to buy, and the day of each purchase.
// RICH=1: start on day 118 with 51.6 million and everything that could be bought before.
// node test/late_game.js [days] [seeds] [skill 0..1, the share of the bot's tonnes a player gets] [old: without the big plant and more quarries]
// NOMACH=1: without the machines you run (hammer mill, sizer, four-roll, gyratory: they earn their income with the crew at them)
// BARE=1: every machine without its kit, the parts after everything else (BARE=2: never)
// CONE=mix: a bare cone he runs himself, the coarse stone saved, a cone shift when there is one's work on the piles; CONE=left: the crew runs it, and he
// takes a shift at the cone when enough is left over; CONE=sell: the coarse stone sold, no cone shift (docs/CONE-SHIFT.md). Without it: the crew, as before
// ORDER=mill,T3,gyr,…: buy this first, in this order, whatever else could be had (sizes may be skipped, a package is bought at its sum);
// then as usual. The line "finale" says when the grand project comes: 2,000,000 t, a PE-1200 or bigger and a secondary crusher
const load = require('./load'), L = load(load.all()); const { Career, UPGRADES, TIERS, Stations } = L, MACH = ['mill', 'sizer', 'rolls', 'gyr'], NOMACH = !!process.env.NOMACH;
Stations.OPEN = Stations.OPEN || ['cone']; if (!NOMACH) Stations.OPEN = ['cone', 'hsi', 'vsi', ...MACH];   // NOMACH=1 is the game as it is in this release
if (!NOMACH) for (const id of MACH) if (!Stations.get(id)) Stations.add({ id, owned: (s) => !!s.up[id] });
const TALLY = require('./late_tallies.json');
for (const [tier, k] of [[2, process.env.BIG2], [3, process.env.BIG], [4, process.env.BIG4]]) if (k) for (const t of TALLY.filter(x => x.tier === tier)) { for (const f of ['tonnes', 'fedT', 'kWh']) t[f] *= +k; t.hist = t.hist.map(v => v * k); t.plan = 'xcoarse'; }   // BIG=1.4 BIG4=1.1: the PE-1200 (BIG2 the PE-900, BIG4 the PE-1500) on Big holes, so many times the tonnes; KR: its price per tonne
if (process.env.KR) L.Sim.BLAST.xcoarse.kr = +process.env.KR;
const [, , N = 400, SEEDS = 3, SKILL = 0.75, MODE = 'new'] = process.argv, OLD = MODE === 'old';
const NEW = ['cone1', 'cone2', 'power', 'screen2', 'wash', 'rail'];
const PRIO = ['vfd', 'T1', 'autogrease', 'blast', 'truck2', 'T2', 'sikt', 'loader2', 'dust', 'kjegle', 'line1', 'T3', 'loader3', 'line2', 'sales', 'stockloader', 'scalper', 'breaker', 'magnet', 'early', 'hydro', 'breaker2', 'vsi', 'T4', 'loader4', 'grapple', 'lights']
  .flatMap(x => OLD || NOMACH ? [x] : x === 'kjegle' ? ['kjegle', 'mill'] : x === 'line2' ? ['line2', 'sizer'] : x === 'vsi' ? ['vsi', 'rolls'] : x === 'loader4' ? ['loader4', 'gyr'] : [x])
  .concat(OLD ? [] : ['cone1', 'screen2', 'power', 'wash', 'rail', 'cone2']);
const CONE = process.env.CONE || '', BARE = CONE === 'mix' ? 2 : +process.env.BARE || 0; let coneDays = 0;
const ORDER = (process.env.ORDER || '').split(',').filter(Boolean);
const left = (s, news) => { let v = 0; for (const u of UPGRADES) { if (!news && NEW.includes(u.id) || (OLD || NOMACH) && MACH.includes(u.id)) continue; if (u.id === 'line') { for (let k = s.up.lines; k < 2; k++) v += u.price * (k + 1) * 6; continue; } if (['hsi', 'mobile', 'hydro'].includes(u.id) || Career.owned(s, u.id)) continue; v += u.price * 6; } for (let i = s.tier + 1; i < 5; i++) v += TIERS[i].price * 6 * 0.95; return v; };
function play(seed) {
  const s = Career.newGame('Bot'); s.seed = 1000 + seed * 77; if (process.env.RICH) {   // a company like the one that asked for more: day 118, 51.6 million, everything of before bought
    Object.assign(s, { day: 118, money: 51.6e6, rep: 88, tier: 4, css: 225, prodAvg: 6500 }); s.stats.days = 117; s.stats.totalT = 700000; Object.assign(s.up, { breaker: 2, hydro: true, magnet: true, vfd: true, early: true, autogrease: true, lights: true, sales: true, stockloader: true, sikt: true, kjegle: true, vsi: true, loader: 3, blast: true, dust: true, lines: 2, truck2: true, scalper: true, grapple: true });
  }
  Career.genOffers(s); const when = {}, log = []; let prod = {}, netSum = 0, made = 0;
  const mark = (k) => { if (!(k in when)) when[k] = s.day; };
  for (let d = 0; d < N && !s.over; d++) {
    Career.grease(s); if (Career.plateLife(s) < 0.25) Career.newPlates(s); if (s.vbelt < 0.5) Career.newBelts(s); if (s.bearing < 0.6) Career.bearingService(s);
    // take the orders the plant can fill in time
    for (const o of s.offers.slice()) { if (o.need || !(prod[o.key] > 0 || Career.fits(s.lastMain, o.key))) continue; const rate = prod[o.key] || prod[s.lastMain] || 0, out = s.contracts.filter(c => c.key === o.key).reduce((a, c) => a + c.t - c.made, 0); if (out + o.t <= (s.stock[o.key] || 0) + rate * (o.frameOf ? 20 : o.days + 1) * 0.85) Career.acceptOffer(s, o.id); }
    if (s.loan > 0 && s.money > 400000) Career.repay(s, s.money - 300000);
    // buy: the next thing on the list; keep some working money
    for (let g = 0; g < 6; g++) {
      const id = PRIO.find(id => id[0] === 'T' ? s.tier < +id[1] : id === 'line1' ? s.up.lines < 1 : id === 'line2' ? s.up.lines < 2 : id === 'kjegle' ? !s.up.kjegle : id === 'hydro' ? s.tier >= 1 && !s.up.hydro : !Career.owned(s, id));
      const keep = Math.max(60000, (s.prodAvg || 0) * 60);
      const want = s.quarry ? null : ORDER.find(x => { const o = Career.offer(s, x.replace(/^line\d/, 'line'), !!BARE); return o.state === 'buy' && !(x === 'line1' && s.up.lines); });
      if (want) { const k = want.replace(/^line\d/, 'line'), need = Career.offer(s, k, !!BARE).price + keep - s.money; if (need > 0 && (need * 1.05 > Career.loanLimit(s) - s.loan - 1e4 || Career.takeLoan(s, need * 1.03) !== 'ok')) break; if ((k[0] === 'T' ? Career.buyTier(s, +k[1]) : Career.buyUpgrade(s, k, !!BARE)) !== 'ok') throw new Error(want); mark(want); continue; }
      if (id) {
        const u = id[0] === 'T' ? null : UPGRADES.find(u => u.id === (/^line/.test(id) ? 'line' : id)); if (u && !u.req(s)) { PRIO.push(PRIO.splice(PRIO.indexOf(id), 1)[0]); break; }
        const p = u ? Career.priceOf(s, u, !!BARE) : Career.tierOffer(s).price; const need = p + keep - s.money; if (need > 0) { if (need > Career.loanLimit(s) - s.loan - 1e4 || Career.takeLoan(s, need * 1.03) !== 'ok') break; }
        (u ? Career.buyUpgrade(s, u.id, !!BARE) : Career.buyTier(s)); mark((s.quarry ? 'q' + s.quarry + ' ' : '') + id); continue;
      }
      if (BARE === 1) { const m = ['cone', 'mill', 'vsi', 'sizer', 'rolls', 'gyr'].find(m => s.up[m === 'cone' ? 'kjegle' : m] && Career.kitMissing(s, m).length); if (m) { const p = Career.kitMissing(s, m)[0]; if (s.money < Career.kitOffer(s, m, p).price + keep) break; Career.buyKit(s, m, p); continue; } }
      if (OLD) break;
      // everything here: a better manager, then the next quarry, and go and build that one up
      const next = Career.quarriesForSale(s).sort((a, b) => Career.buyPrice(s, a.i) - Career.buyPrice(s, b.i))[0], mp = Career.managerPrice(s, s.quarry || 0);
      if (mp != null) { if (s.money < mp + keep) break; Career.hireManager(s, s.quarry || 0); mark((s.quarry ? 'q' + s.quarry + ' ' : '') + 'crew' + s.estate.mgr); continue; }
      if (!next) { mark('everything'); break; }
      if (s.estate.net.length < 20) break;
      if (s.money < Career.buyPrice(s, next.i) + keep) break;
      if (Career.buyQuarry(s, next.i) !== 'ok') throw new Error('buyQuarry'); mark('quarry ' + Career.QUARRIES[next.i].name); if (Career.switchQuarry(s, next.i) !== 'ok') throw new Error('switch'); prod = {};
    }
    if (CONE && Career.hasCone(s)) s.coarse = CONE === 'mix' ? 'save' : CONE === 'sell' ? 'sell' : 'crew'; const pile = CONE === 'mix' || CONE === 'left' ? Career.hasCone(s) ? Career.pilesFor(s).reduce((a, p) => a + p.t, 0) : 0 : 0, atCone = pile >= Career.coneT(s) * 0.8 && pile > 0; s.at = atCone ? 'cone' : 'jaw'; if (atCone) coneDays++;
    const L0 = TALLY.filter(x => x.tier === s.tier), t = L0[d % L0.length], k = SKILL * (0.9 + 0.2 * ((d * 7919 + seed) % 100) / 100) * (s.up.truck2 || s.tier < 2 ? 1 : 0.6) * (s.up.loader >= s.tier - 1 ? 1 : 0.7), m = (x) => x * k;
    s.css = t.css; s.blastPlan = t.plan;
    const D = { tonnes: m(t.tonnes), fedT: m(t.fedT), kWh: m(t.kWh), fillT: s.up.scalper ? m(t.fillT) : 0, leftT: 0, hist: t.hist.map(m), byMat: Object.fromEntries(Object.entries(Career.deposit(s)).map(([a, b]) => [a, m(t.tonnes) * b / 100])), armourT: s.up.grapple ? m(t.tonnes) * Career.armourShare(s) : 0, toggles: 0, scrap: 0, crushes: 0, blows: 0, dumps: 0, runT: 100 };
    if (atCone) { const c = Career.coneDay(s, Math.min(pile, Career.coneT(s)) * (0.6 + 0.4 * SKILL)); Object.assign(D, { byMat: Career.deposit(s), kWh: [720, 2000, 4800][Career.coneSize(s)] * 0.8, fedT: 0, armourT: 0, armourFaceT: 0, fillT: 0, runT: 150, workT: 150 }, c.D); }
    const day = s.day, m0 = s.money, r = Career.endDay(s, D, null); if (!atCone) prod = Object.assign({}, r.prod); if (r.linesT) for (const q in prod) prod[q] *= 1 + r.linesT / Math.max(1, r.tonnes); Career.goalsAfterShift(s, r); s.greased = false; if (!when.finale && s.stats.totalT >= 2e6 && s.tier >= 3 && (s.up.kjegle || s.up.hsi)) mark('finale'); netSum += s.money - m0; made++;
    const pay = Career.managed(s).reduce((a, x) => a + x.pay, 0);
    if (process.env.TRACE && seed === 0 && (day % +process.env.TRACE === 0)) console.log('day', day, 'q', s.quarry || 0, 'tier', s.tier, 't', Math.round(r.tonnes), 'net', Math.round(r.netDay), 'managers', pay, 'money', Math.round(s.money));
    log.push({ day, net: r.netDay - (r.grants || 0), pay, money: s.money, left: left(s, !OLD) });
  }
  return { s, when, log };
}
const runs = []; for (let i = 0; i < +SEEDS; i++) { const keep = PRIO.slice(); runs.push(play(i)); PRIO.splice(0, PRIO.length, ...keep); }
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, M = (v) => (v / 1e6).toFixed(2);
console.log(`${N} days, ${SEEDS} companies, ${SKILL} of the bot's tonnes, ${OLD ? 'WITHOUT the big plant and more quarries' : 'with everything'}${runs.some(r => r.s.over) ? '  (some went bankrupt)' : ''}`);
console.log('days        result/day  of that managers  money at the end  left to buy at the present quarry   (million)');
for (const [a, b] of [[1, 20], [21, 40], [41, 60], [61, 90], [91, 120], [121, 160], [161, 200], [201, 250], [251, 300], [301, 400], [401, 500], [501, 600], [601, 800]]) { if (a > (process.env.RICH ? 117 + +N : +N)) break;
  const R = runs.map(r => r.log.filter(x => x.day >= a && x.day <= b)), last = R.map(x => x[x.length - 1]).filter(Boolean); if (!last.length) continue;
  console.log(`${String(a).padStart(3)}-${String(b).padEnd(7)} ${M(avg(R.flat().map(x => x.net))).padStart(9)} ${M(avg(R.flat().map(x => x.pay))).padStart(14)} ${M(avg(last.map(x => x.money))).padStart(16)} ${M(avg(last.map(x => x.left))).padStart(16)}`); }
const ids = [...new Set(runs.flatMap(r => Object.keys(r.when)))].map(id => [id, runs.map(r => r.when[id]).filter(Boolean)]).sort((a, b) => avg(a[1]) - avg(b[1]));
console.log('bought on day: ' + ids.map(([id, d]) => `${id} ${Math.round(avg(d))}${d.length < runs.length ? ` (${d.length} of ${runs.length})` : ''}`).join(', '));
if (coneDays) console.log('cone shifts: ' + Math.round(coneDays / runs.length) + ' a company');
module.exports = runs;
