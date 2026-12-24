// CPU per physics step of today's jaw (tier 2 = PE-900), for comparison with hsi_test.js / rolls_test.js
const { Career, Sim, MATS } = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const s = Career.newGame('x'); s.tier = +process.argv[2] || 2; s.up = { loader: s.tier }; s.css = 130; const sim = new Sim(s, { seed: 7 }); sim.haul = 0.4; const nb = []; let c0 = 0;
for (let i = 0; i < 50 * 120; i++) { if (i === 1440) c0 = process.cpuUsage().user; if (i % 20 === 0 && sim.feederRoom() && sim.loader.cd <= 0) sim.callLoader([0, 1, 2, 3, 4].flatMap(() => sim.makeLoad(() => MATS.gneis))); sim.step(1 / 120); sim.fx.length = 0; if (i > 1440) nb.push(sim.rocks.length); }
nb.sort((a, b) => a - b); console.log('jaw tier', s.tier, 'cpu ms/step', ((process.cpuUsage().user - c0) / 1000 / 38 / 120).toFixed(2), 'bodies', nb[nb.length >> 1], nb[nb.length - 1], 'grains', sim.parts.length);
