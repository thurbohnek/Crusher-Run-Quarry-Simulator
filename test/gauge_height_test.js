// The motor box keeps its size whatever the line under the amps says ("275 rpm", "▲ High · 271", "▲ Overload"):
// before, "HIGH · 271 RPM" wrapped to two lines and the box and the panels below it jumped (Ørjan 17.12.2026).
// node test/gauge_height_test.js   (needs rock-crusher.html: node build.js)
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
(async () => {
  const b = await chromium.launch();
  for (const [vw, vh] of [[360, 780], [320, 568], [412, 915], [800, 1280]]) for (const tier of [0, 2, 4]) {
    const s = Career.newGame('Gauge Co'); s.tier = tier; s.up.hydro = tier >= 1; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now(); s.stats.days = 3; s.day = 4; s.hist = [{ day: 3, t: 100, net: 100, money: 100000 }];
    const ctx = await b.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript((sv) => { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('x')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('x', 1); } window.RC_NOTOUR = 1; }, JSON.stringify(s));
    await ctx.route(/fonts\./, r => r.abort());
    await ctx.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('rock-crusher.html', 'utf8') }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://test.local/'); await p.waitForTimeout(700); await p.click('#bCont'); await p.waitForTimeout(300);
    if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await p.click('#bShift'); await p.waitForTimeout(900);
    // the texts the game writes there, at the widest numbers; measured with the game's own update stopped for a moment
    const r = await p.evaluate(() => {
      const el = document.getElementById('gRpm'), box = el.closest('.gauge'), all = [...document.querySelectorAll('#gauges .gauge')].filter(e => e.getClientRects().length);
      const keep = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
      const out = [];
      for (const t of ['288 rpm', '▲ High · 288', '▲ Overload']) { keep.set.call(el, t); Object.defineProperty(el, 'textContent', { configurable: true, get() { return keep.get.call(this); }, set() {} });
        out.push({ t, h: Math.round(box.getBoundingClientRect().height), tops: all.map(g => Math.round(g.getBoundingClientRect().top)).join(','), lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || 12)) }); delete el.textContent; }
      return out;
    });
    const same = r.every(x => x.h === r[0].h && x.tops === r[0].tops);
    ok(same, `${vw}×${vh} tier ${tier}: the motor box and the panels stay put (${r.map(x => x.t + ' ' + x.h + 'px').join(' | ')})`);
    if (errs.length) ok(false, 'errors ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
