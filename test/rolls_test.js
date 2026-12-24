// the four-roll crusher without a screen: mass balance, no leaks, the gaps, the nip rule. node test/rolls_test.js
const { run, Rolls } = require('./hsi_test.js'); let bad = 0; const R = (l, s, o = {}) => run(l, s, Object.assign({ mod: Rolls }, o)), ck = (ok, t) => { if (!ok) { bad++; console.log('  FAIL ' + t); } };
const a = R('limestone', {}), n = R('narrow', { gap1: 70, gap2: 20 }), w = R('wide', { gap1: 130, gap2: 70 }), g = R('granite', { mat: 'granitt' }); R('clay', {}, { soil: 0.34 }); R('steel', {}, { steel: 1 }); R('fast', { v: 2.6, feed: 420 });
ck(n.cum[32] > a.cum[32] && a.cum[32] > w.cum[32], 'a smaller gap must give finer stone'); ck(+g.r.wear > +a.r.wear * 3, 'granite must wear more'); ck(Rolls.nipMax(0, 100) > 200 && Rolls.nipMax(0, 100) < 300 && Rolls.nipMax(1, 35) < 140, 'nip rule');
for (const x of [a, n, w, g]) ck(x.r.leaks === 0 && Math.abs(x.r.errKg) < 1, 'leak or mass: ' + x.r.label);
console.log(bad ? 'FAILED ' + bad : 'OK'); process.exit(bad ? 1 : 0);
