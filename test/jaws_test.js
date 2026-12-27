// More than one jaw: buy a smaller one, keep the big one, change between them. node test/jaws_test.js
const load = require('./load'), { Career, TIERS } = load(load.all()); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const s = Career.newGame('Jaws'); s.money = 1e9; ok(Career.buyTier(s, 4) === 'ok' && !s.jaws, 'a bigger one: the old one goes in part exchange, as before');
s.css = 260; s.vbelt = 0.4; s.wearM = [1, 2, 3]; const m = s.money, v = Career.machineValue(s), o = Career.offer(s, 'T1');
ok(o.state === 'buy' && o.price === Career.tierPrice(s, TIERS[1]) && !o.trade, 'a smaller one is for sale at its full price'); ok(Career.buyTier(s, 1) === 'ok' && s.tier === 1 && m - s.money === o.price, 'bought and in use');
ok(s.css >= TIERS[1].css[0] && s.css <= TIERS[1].css[1] && s.vbelt === 1 && !s.wearM && !s.up.hydro, 'it is new'); ok(Career.offer(s, 'T4').state === 'have' && Career.offer(s, 'T1').state === 'own' && Career.buyTier(s, 4) === 'no', 'the big one is still his'); ok(Career.machineValue(s) > v - 1, 'the bank still counts it'); ok(!Career.tierOffer(s), 'nothing bigger to suggest');
ok(Career.useJaw(s, 4) === 'ok' && s.tier === 4 && s.css === 260 && s.vbelt === 0.4 && s.wearM.length === 3 && s.up.hydro, 'back to the big one, as he left it'); ok(Career.useJaw(s, 3) === 'no', 'not one he does not own');
ok(Career.buyTier(s, 2) === 'ok' && Object.keys(s.jaws).join() === '1,4', 'a third one: all stay'); const c = Career.offer(s, 'T3'); ok(c.state === 'buy' && !c.trade && Career.buyTier(s, 3) === 'ok' && Object.keys(s.jaws).join() === '1,2,4', 'and one in between');
const t = JSON.parse(JSON.stringify(s)), h = Career.revive ? Career.revive(t) : null; if (h) ok(JSON.stringify(h.jaws) === JSON.stringify(s.jaws), 'the save keeps them');
console.log(fail ? fail + ' FAILED' : 'all ok'); process.exit(fail ? 1 : 0);
