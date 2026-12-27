// node tools/iphone/jobs.js > jobs.json : the companies to try. new = this version, old = what the players have (branch live)
const load = require('../../test/load'), { Career } = load(load.all()), L = [];
const co = (tier, cone) => { const s = Career.newGame('Phone Ltd'); s.seed = 7; s.money = 9e8; s.day = 30; s.stats.days = 29; s.tut = { coachOffice: 1, coachShift: 1 }; s.whatsNew6 = 'kept'; if (tier) Career.buyTier(s, tier); s.up.loader = [0, 1, 2, 3, 3][tier]; s.autoFeed = true; s.lastSeen = Date.now(); s.sta = { set: {}, seen: { cone: 1 } };
  if (cone !== undefined) { Career.buyUpgrade(s, ['kjegle', 'cone1', 'cone2'][cone]); s.stock.f3263 = 9000; s.stock.f63120 = 9000; s.at = 'cone'; } return s; };
const T = ['PE-400', 'PE-600', 'PE-900', 'PE-1200', 'PE-1500'];
L.push({ name: 'warmup', page: 'new.html', save: co(0), look: 'new', first: 1 });
for (const t of [0, 1, 2, 3, 4]) L.push({ name: 'new ' + T[t], page: 'new.html', save: co(t), look: 'new', shot: 1, away: t === 2 ? 1 : 0 });
for (const c of [0, 1, 2]) L.push({ name: 'new Cone ' + [800, 1200, 1800][c], page: 'new.html', save: co(3, c), look: 'new', shot: 1 });
// the same place three ways, one after the other, so that a slow Mac counts the same for all
for (const t of [0, 2, 4]) { L.push({ name: 'compare players-have ' + T[t], page: 'old.html', save: co(t) }); L.push({ name: 'compare classic ' + T[t], page: 'new.html', save: co(t) }); L.push({ name: 'compare new ' + T[t], page: 'new.html', save: co(t), look: 'new' }); L.push({ name: 'compare new, soft ' + T[t], page: 'new.html', save: co(t), look: 'new', soft: '1' }); }
process.stdout.write(JSON.stringify(L.map(j => JSON.parse(JSON.stringify(j)))));
