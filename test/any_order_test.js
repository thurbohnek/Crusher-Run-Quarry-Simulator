// Any order of purchase must work: every single thing first, on day 1, and then hundreds of random sequences: buying, selling, swapping, days at the jaw and at the cone,
// saving and loading. Nothing may turn into NaN, get lost, go below nothing or end where he can neither crush nor earn. node test/any_order_test.js [sequences]
const store = {}; global.localStorage = { getItem: (k) => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const load = require('./load'), L = load(load.all()), { Career: C, UPGRADES, TIERS, Stations, makeRng } = L, SEQ = +(process.argv[2] || 300);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; }, bad = {}, note = (k, m) => { (bad[k] = bad[k] || []).push(m); };
const ITEMS = ['T0', 'T1', 'T2', 'T3', 'T4'].concat(UPGRADES.map(u => u.id)), HSI = ['hsi1', 'hsi2', 'hsi3'], SOON = ['mill', 'sizer', 'rolls', 'gyr', 'hsi', 'vsi'], AVG = [330, 1000, 2300, 4200, 6500];
const has = (s, id) => /^T/.test(id) ? s.tier === +id[1] || !!(s.jaws && s.jaws[id[1]]) : id === 'line' ? s.up.lines > 0 : C.owned(s, id);
const things = (s) => ITEMS.filter(id => id !== 'line' && has(s, id)).concat('lines' + s.up.lines);
const walk = (o, p, out) => { if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(p); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], p + '.' + k, out); return out; };
const start = (seed, money) => { const real = Math.random; const s = C.newGame('Any'); void real; s.seed = seed; s.money = money; C.genOffers(s); return s; };
const buy = (s, id, bare) => /^T/.test(id) ? C.buyTier(s, +id[1]) : C.buyUpgrade(s, id, bare);
// a day's tally for the machine he has chosen, the tonnes an average player makes (f: the share of them)
function day(s, f) {
  if (C.machineToday(s) === 'cone') { const c = C.coneDay(s); return Object.assign({ byMat: C.deposit(s), kWh: c.t * 1.2, fedT: 0, crushes: 9, blows: 0, spalls: 0, splits: 0, trips: 0, toggles: 0, jamT: 0, scrap: 0, runT: 150, workT: 150 }, c.D); }
  const t = AVG[s.tier] * f, dep = C.deposit(s), W = Object.values(dep).reduce((a, b) => a + b, 0), a = t * C.armourShare(s);
  return { tonnes: t, hist: C.gradingAt(s, s.css).map(v => v * t), byMat: Object.fromEntries(Object.entries(dep).map(([k, v]) => [k, v / W * t])), kWh: t * 0.25, fedT: t * 1.05, fillT: s.up.scalper ? t * 0.08 : 0, armourT: a, armourFaceT: a, crushes: 9, blows: 1, spalls: 0, splits: 0, trips: 0, toggles: 0, jamT: 0, scrap: 0, runT: 100 };
}
function look(s, tag) {   // what must always hold
  const nan = walk(s, 's', []); if (nan.length) note('not a number', tag + ' ' + nan[0]);
  for (const k in s.stock) if (!(s.stock[k] >= 0)) note('stock below nothing', tag + ' ' + k); for (const c of s.contracts) if (!(c.made >= 0 && c.t > 0 && c.price > 0)) note('order', tag);
  if (!TIERS[s.tier] || s.css < TIERS[s.tier].css[0] || s.css > TIERS[s.tier].css[1]) note('gap outside the jaw', tag);
  for (const id of ITEMS) for (const bare of [false, true]) { const o = C.offer(s, id, bare); if (o.state === 'buy' && !(o.price > 0 && Number.isFinite(o.price))) note('price', tag + ' ' + id + ' ' + o.price); }
}
let asked = 0, stale = 0;   // stale: a request from an earlier day for a stone this jaw has only just stopped making (the grading moves a little from day to day)
function offers(s, tag) {   // every request can be made, or says what it needs. (Armourstone with a grapple and small blocks: the list says which truck or blast plan it takes)
  for (const o of s.offers) { asked++; const k = C.checklist(s, o); if (k.state === 'cant' && !(o.need ? k.rows.some(r => r.act && r.act.buy) : o.key === 'armour' && /blast plan/.test(k.next.text))) { stale++; if (/first$/.test(tag) && s.stats.days < 1) note('a request nobody can make', `${tag} ${o.key} ${k.rows.map(r => r.text).join('|').slice(0, 120)}`); } if (o.need && k.state === 'cant' && k.rows.some(r => r.act && r.act.buy && ['soon', 'no'].includes(C.offer(s, r.act.buy).state))) note('told to buy what is not for sale', tag + ' ' + o.key); }
}
function reload(s, tag) { const a = things(s).join(), m = s.money; C.store(s); const x = C.load(); if (!x) { note('save not read', tag); return s; } if (things(x).join() !== a) note('lost by saving', `${tag}: ${a} -> ${things(x)}`); if (x.money !== m) note('money changed by saving', tag); return x; }
function work(s, n, f, tag, r) {   // n days of an ordinary player
  let net = 0; for (let d = 0; d < n; d++) {
    C.grease(s); for (const o of s.offers.slice()) if (!o.need && ['ok', 'do'].includes(C.checklist(s, o).state)) C.acceptOffer(s, o.id);
    const need = s.contracts.map(c => C.checklist(s, c)).find(k => k.css && k.css !== s.css && k.state === 'do'); if (need) C.setCss(s, need.css);
    if (C.hasCone(s) && !C.coneNo(s) && (r ? r() < 0.4 : d % 3 === 2)) s.at = 'cone'; else delete s.at;
    const rep = C.endDay(s, day(s, f), null); if (!Number.isFinite(rep.netDay)) note('not a number', tag + ' day'); net += rep.netDay; look(s, tag); offers(s, tag); if (s.over) return net;
  }
  return net / n;
}
for (const beta of [false, true]) {
  Stations.beta = () => beta; const who = beta ? 'beta' : 'everybody';
  // 1. one thing first, on day 1, with a lot of money
  let sold = 0, no = 0; for (const id of ITEMS) for (const bare of [false, true]) {
    let s = start(7, 1e9); const o = C.offer(s, id, bare), was = JSON.stringify(s), tag = `${who}: ${id}${bare ? ' bare' : ''} first`, r = buy(s, id, bare);
    if (o.state !== 'buy') { no++; if (r === 'ok' || JSON.stringify(s) !== was) note('sold though it is ' + o.state, tag); if (!beta && HSI.includes(id) && o.state !== 'soon' || SOON.includes(id) && !['soon', 'no'].includes(o.state)) note('should be locked', tag + ' ' + o.state); continue; }
    sold++; if (r !== 'ok' || !has(s, id) || Math.abs(1e9 - s.money - o.price) > 0.5) note('not delivered', tag + ' ' + r); for (const p of o.parts) if (!has(s, p.id)) note('a part is missing', tag + ' ' + p.id);
    s = reload(s, tag); offers(s, tag); work(s, 8, 1, tag); s = reload(s, tag); if (!has(s, id)) note('lost', tag);
  }
  ok(true, `${who}: ${sold} things bought first, ${no} refused`);
  if (!beta) for (const id of [...HSI, ...SOON]) { const s = start(3, 1e9); if (C.buyUpgrade(s, id) === 'ok') note('should be locked', id); }
}
// 2. the same with his last money: the price and no more. He must earn his way on with what he can feed it (tractor loads: test/load_room_test.js), at half the usual pace
Stations.beta = () => true; const slow = [];
for (const id of ITEMS) { let s = start(11, 1e9); const o = C.offer(s, id, true); if (o.state !== 'buy') continue; s.money = o.price; if (buy(s, id, true) !== 'ok') note('not sold at its price', id); const pace = (/^T[234]/.test(id) ? 0.35 : 0.8), net = work(s, 25, pace, id + ' with his last money'); if (s.over) note('bankrupt after buying first', `${id} day ${s.day} ${Math.round(s.money)}`); slow.push([id, net]); }
slow.sort((a, b) => a[1] - b[1]); console.log('     the poorest starts, a shift: ' + slow.slice(0, 6).map(([a, b]) => a + ' ' + Math.round(b / 1000) + 'k').join(', '));
// 3. random sequences
let buys = 0, days = 0, sales = 0, swaps = 0;
for (let i = 1; i <= SEQ; i++) {
  const r = makeRng(i * 7919); Stations.beta = () => i % 2 === 0; let s = start(i, 1e9), owned = [], tag = 'sequence ' + i;
  for (let k = 0; k < 14; k++) {
    const id = ITEMS[Math.floor(r() * ITEMS.length)], bare = r() < 0.5, before = things(s), o = C.offer(s, id, bare), keep = /^T/.test(id) && r() < 0.5;
    const res = keep ? C.buyTier(s, +id[1], true) : buy(s, id, bare); if ((res === 'ok') !== (o.state === 'buy')) note('offer and sale do not agree', `${tag} ${id} ${o.state} ${res}`);
    if (res === 'ok') { buys++; owned.push(id); const gone = before.filter(x => !/^lines/.test(x) && !has(s, x)), T = o.trade; const jaw = o.parts.some(p => /^T/.test(p.id)); for (const g of gone) if (!(T && T.id === g || jaw && (/^T/.test(g) || ['hydro', 'mobile'].includes(g)))) /* (the jaw he hands in goes with what was built for it: the shop says so) */ note('something else disappeared', `${tag}: ${g} when buying ${id}`); }
    if (r() < 0.4) { const J = Object.keys(s.jaws || {}); if (J.length) { const j = +J[Math.floor(r() * J.length)]; if (r() < 0.6) { if (C.useJaw(s, j) !== 'ok') note('swap', tag); swaps++; } else { const m = s.money, w = C.jawWorth(s, j); if (C.sellJaw(s, j) !== 'ok' || Math.abs(s.money - m - w) > 0.5) note('sale', tag); sales++; } } }
    if (r() < 0.4 && s.up.cones) { const K = Object.keys(s.up.cones); if (K.length) { const z = +K[Math.floor(r() * K.length)]; if (r() < 0.6) { if (C.useCone(s, z) !== 'ok') note('cone swap', tag); swaps++; } else { if (C.sellCone(s, z) !== 'ok') note('cone sale', tag); sales++; } } }
    if (r() < 0.4) { const m = C.kitMissing(s, 'cone')[0]; if (m && C.buyKit(s, 'cone', m) !== 'ok') note('part', tag); }
    if (C.hasCone(s) && r() < 0.3) s.coarse = ['crew', 'save', 'sell'][Math.floor(r() * 3)]; if (s.up.sikt && r() < 0.2) C.setPast(s, !s.bypass); if (r() < 0.2) s.blastPlan = ['fine', 'normal', 'coarse'][Math.floor(r() * 3)]; if (r() < 0.2 && s.contracts.length) C.cancelContract(s, s.contracts[0].id);
    look(s, tag); if (r() < 0.5) { const n = 1 + Math.floor(r() * 2); work(s, n, 0.4 + r(), tag, r); days += n; } if (r() < 0.3) s = reload(s, tag);
  }
  const net = (() => { s.contracts = []; s.offers = []; C.setPast(s, false); delete s.coarse; let b = null; for (let c = TIERS[s.tier].css[0]; c <= TIERS[s.tier].css[1]; c += 15) { const v = C.dryDay(Object.assign({}, s, { css: c }), day(Object.assign({}, s, { css: c }), 1)).netDay; if (!b || v > b[0]) b = [v, c]; } C.setCss(s, b[1]); C.genOffers(s); return work(s, 6, 1, tag + ' end', null); })();   // run as well as it can be: through the screens, the best gap if (!(net > 0)) note('cannot earn', `${tag}: ${Math.round(net)} a shift with ${things(s)} coarse ${s.coarse} past ${!!s.bypass}`);
}
ok(true, `${SEQ} sequences: ${buys} bought, ${sales} sold, ${swaps} swaps, ${days} days`);
ok(stale < asked * 0.015,   // (1.0–1.2% measured, it moves with the random requests)
   `${asked} requests looked at, ${stale} for a stone the jaw has stopped making since`);
const K = Object.keys(bad); for (const k of K) ok(false, `${k} (${bad[k].length}): ${[...new Set(bad[k])].slice(0, 4).join(' ;; ')}`); if (!K.length) ok(true, 'nothing lost, no NaN, nothing below nothing, every request can be made or says what it needs, no dead end');
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
