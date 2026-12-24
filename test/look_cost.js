// What a frame costs in Classic and New, in processor time (other work on the machine does not count): node test/look_cost.js
const { chromium } = require('playwright'), fs = require('fs'), { html } = require('./look_page');
(async () => {
  const srv = await chromium.launchServer(), root = srv.process().pid, b = await chromium.connect(srv.wsEndpoint()), p = await b.newPage(); await p.setContent(html(null));
  const cpu = () => { const P = {}; for (const d of fs.readdirSync('/proc')) if (/^\d+$/.test(d)) try { const s = fs.readFileSync(`/proc/${d}/stat`, 'utf8'), f = s.slice(s.lastIndexOf(')') + 2).split(' '); P[d] = [f[1], +f[11] + +f[12]]; } catch (e) {} let t = 0; for (const d in P) { let q = d; while (P[q] && +q !== root) q = P[q][0]; if (+q === root) t += P[d][1]; } return t * 10; };
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  for (const [n, o] of [['PE-400x600 close-up', { tier: 0 }], ['PE-600x900 close-up', { tier: 1 }], ['PE-1200x1500 close-up', { tier: 3, secs: 6 }], ['PE-600x900 show all', { tier: 1, view: 'all', pile: 500 }], ['PE-900x1200 show all, truck tipping', { tier: 2, secs: 6, view: 'all', pile: 300, truck: 3 }], ['PE-1500x2000 show all, everything bought', { tier: 4, secs: 3, css: 225, view: 'all', pile: 900, up: { early: true, sales: true, stockloader: true, blast: true, truck2: true, grapple: true, lines: 2, sikt: true, kjegle: true, vsi: true, scalper: true, loader: 3, cone: 2, screen2: true, power: true, wash: true, rail: true } }]]) {
    const r = { classic: [], new: [] }, q = { classic: [], new: [] };
    for (let k = 0; k < 5; k++) for (const look of k % 2 ? ['new', 'classic'] : ['classic', 'new']) {
      await p.evaluate(o => scene(o), Object.assign({ weather: 'sun', look }, o)); let t = cpu(); await p.evaluate(() => timeIt(40)); r[look].push((cpu() - t) / 40);
      t = cpu(); await p.evaluate(() => { for (let i = 0; i < 8; i++) { S.o.hour = 9 + i * 0.4; timeIt(1); } }); q[look].push((cpu() - t) / 8);   // the light moves a step: the surroundings are painted again
    }
    const a = med(r.classic), c = med(r.new); console.log(`${n}: ${a.toFixed(1)} → ${c.toFixed(1)} ms a frame (${((c / a - 1) * 100).toFixed(0)} %), with the surroundings painted again ${med(q.classic).toFixed(0)} → ${med(q.new).toFixed(0)} ms`);
  }
  await b.close(); await srv.close();
})();
