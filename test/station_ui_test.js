// Running another machine than the jaw, in the page: opens the cone in a shift, reads the help, drives it (slider, AUTO, stop/start,
// views, pan, pinch), pauses, uses Back, runs at 2×, goes back to the jaw and finds it as it was, leaves the app and comes back, works
// overtime, ends the shift from the machine and reads the report. Three phones and a tablet, both looks.
// node test/station_ui_test.js [shots dir] [WxH …]   (needs rock-crusher.html: node build.js)
const { chromium } = require('playwright'); const fs = require('fs'), load = require('./load'), L = load(load.all()), { Career } = L;
const SHOTS = process.argv[2] && !/^\d+x/.test(process.argv[2]) ? process.argv[2] : '', SIZES = process.argv.slice(2).filter(a => /^\d+x\d+$/.test(a)).map(a => a.split('x').map(Number)); if (!SIZES.length) SIZES.push([360, 640], [390, 844], [412, 915], [800, 1280]);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
const HTML = fs.readFileSync('rock-crusher.html', 'utf8');
function company(o = {}, up = {}) {
  const s = Career.newGame('Stations Ltd'); Object.assign(s, { seed: 9, day: 60, tier: 1, css: 90, money: 2e6, prodAvg: 700, lastHist: [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0], lastCss: 90, autoFeed: true, tut: { coachOffice: 1, coachShift: 1, tSpd: 1, dark: 1, hyd: 1 }, lastSeen: Date.now(), whatsNew6: 'kept' }, o);
  Object.assign(s.up, { loader: 1, breaker: 1, sikt: true, kjegle: true, autogrease: true, lights: true }, up); s.stats.days = 59; s.stats.totalT = 20000; for (const g of Career.GOALS) if (!g.only && !['grand', 'quarry'].includes(g.id)) s.goals.done[g.id] = 1; Career.genOffers(s); return s;
}
// the layout the jaw of this company has
function jawG(s) { new L.Sim(JSON.parse(JSON.stringify(s)), { seed: 1, weather: { wet: 0 } }); return JSON.stringify(L.Machine.G); }
(async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  async function page(save, w, h, look = 'new') {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(([sv, look]) => { localStorage.setItem('rc_kit.dev', '1'); if (!localStorage.getItem('t')) { localStorage.setItem('rc_save_v5', sv); localStorage.setItem('rc_look', look); localStorage.setItem('t', 1); } }, [JSON.stringify(save), look]);
    await ctx.route('http://test.local/**', r => r.fulfill({ contentType: 'text/html', body: HTML }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { p.errs.push(e.message); console.log('  !', e.message); }); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) { p.errs.push(m.text()); console.log('  !', m.text().slice(0, 400)); } });
    await p.goto('http://test.local/'); await p.waitForTimeout(700); return p;
  }
  const sta = (p, f = 'x => x.id') => p.evaluate(`(${f})(window.__rcSta())`), D = (p) => p.evaluate(() => { const s = __rcSim(); return { t: s.D.tonnes, sta: s.D.sta, st: s.m.state, n: s.rocks.length, fed: s.D.fedT, clock: document.getElementById('hClock').textContent, pos: s.rocks.reduce((a, b) => a + b.x + b.y, 0) }; });
  const vis = (p, id) => p.$eval('#' + id, e => !!e.getClientRects().length), text = (p, id) => p.$eval('#' + id, e => e.textContent);
  const idle = async (p) => { for (let i = 0; i < 100; i++) { await p.waitForTimeout(100); if (!(await sta(p, 'x => x.busy')) && await p.$eval('#stFade', e => +getComputedStyle(e).opacity < 0.02)) return; } throw new Error('the change never ended'); };
  const until = async (p, f) => { for (let i = 0; i < 200 && !(await f()); i++) await p.waitForTimeout(100); };
  const shift = async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('#bShift'); await p.waitForTimeout(900); };
  // nothing over anything else, nothing outside, and every button big enough for a thumb
  const layout = (p) => p.evaluate(() => {
    const out = [], W = document.getElementById('wrap').getBoundingClientRect(), R = (id) => { const e = document.getElementById(id); return e.getClientRects().length ? e.getBoundingClientRect() : null; };
    const ids = ['hud', 'stTop', 'stPanel', 'gauges', 'tools', 'goal', 'bView', 'bSta', 'bOT'], A = ids.map(i => [i, R(i)]).filter(x => x[1]);
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const [a, r] = A[i], [c, q] = A[j]; if (a === 'goal' && c === 'bView') continue; if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(a + ' over ' + c); }
    for (const e of document.querySelectorAll('#stTop button, #stPanel button, #stPanel input, #bSta')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.height < 40 || r.width < 40) out.push(`small ${e.id || e.textContent} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); if (r.left < W.left - 1 || r.right > W.right + 1 || r.bottom > W.bottom + 1) out.push('outside ' + (e.id || e.textContent)); if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) out.push('cut ' + e.textContent); }
    const a = R('stTop'), z = R('stPanel'); if (a && z && z.top - a.bottom < W.height * 0.3) out.push('picture only ' + (z.top - a.bottom).toFixed(0) + ' px high');
    return out;
  });
  for (const [w, h] of SIZES) {
    const T = `${w}x${h}: `, look = w === 390 ? 'classic' : 'new', p = await page(company(), w, h, look), shot = (n) => SHOTS && p.screenshot({ path: `${SHOTS}/${w}_${n}.png` }); await shift(p);
    ok(await vis(p, 'bSta') && /Cone/.test(await text(p, 'bSta')), T + 'the button to the cone is there'); let l = await layout(p); ok(!l.length, T + 'layout at the jaw ' + l.join(' | ')); await p.waitForTimeout(6000); await shot('1jaw');
    const j0 = await D(p); await p.tap('#bSta'); await idle(p);
    ok(await sta(p) === 'cone' && await vis(p, 'stPanel') && !(await vis(p, 'tools')) && !(await vis(p, 'gauges')), T + 'one tap (two machines): the cone, and the jaw\'s tools are away');
    ok(await vis(p, 'stHelp') && (await p.$$('#stHelpL li')).length === 3, T + 'three sentences on the first visit'); await shot('2help');
    const c0 = (await D(p)).clock; await p.waitForTimeout(800); ok((await D(p)).clock === c0, T + 'the clock waits for them'); await p.tap('#stHelpOk');
    l = await layout(p); ok(!l.length, T + 'layout at the cone ' + l.join(' | '));
    await p.waitForTimeout(5000); await until(p, async () => (await D(p)).sta.cone.t > 4 && await sta(p, 'x => x.sim.time') > 4); await shot('3cone');
    const j1 = await D(p), q = await sta(p, 'x => ({ level: x.sim.level, t: x.sim.time, tph: x.sim.tphNow, n: x.sim.rocks.length })');
    ok(q.t > 3 && q.n > 5 && j1.sta.cone.t > 2, T + `it runs (${q.t.toFixed(1)} s, ${q.n} stones, level ${(q.level * 100).toFixed(0)} %, ${j1.sta.cone.g.toFixed(1)} good seconds)`);
    ok(j1.t > j0.t && j1.st === 'run' && j1.fed - j0.fed >= 0, T + `the jaw goes on: ${j0.t.toFixed(0)} → ${j1.t.toFixed(0)} t`);
    // sliders and buttons
    const css = () => sta(p, 'x => x.sim.set.css'), k0 = await css(); await p.tap('[data-row="css"] .p'); await p.waitForTimeout(150); ok(await css() === k0 + 1, T + 'setting + one step'); await p.tap('[data-row="css"] .m'); await p.waitForTimeout(150); ok(await css() === k0, T + 'and − back');
    { const r = await (await p.$('[data-row="css"] input')).boundingBox(); await p.touchscreen.tap(r.x + r.width * 0.9, r.y + r.height / 2); await p.waitForTimeout(150); ok(await css() > k0 + 3, T + 'a tap on the slider moves it'); }
    await p.tap('[data-row="feed"] .auto'); await p.waitForTimeout(150); ok(await sta(p, 'x => x.sim.set.auto') === false && /Manual/.test(await text(p, 'stTip')), T + 'AUTO off, and it says so'); await p.tap('[data-row="feed"] .auto');
    await p.tap('#stBtns button:nth-child(1)'); await until(p, async () => await sta(p, 'x => x.sim.m.state') === 'stop' && /Stopped/.test(await text(p, 'hState'))); ok(await sta(p, 'x => x.sim.m.state') === 'stop' && /Stopped/.test(await text(p, 'hState')), T + 'Stop'); await p.tap('#stBtns button:nth-child(1)'); await p.waitForTimeout(250); ok(await sta(p, 'x => x.sim.m.state') === 'run', T + 'Start');
    // camera
    const C = () => sta(p, 'x => ({ ...x.C })'), v0 = await C(); await p.tap('[data-view="Side"]'); await p.waitForTimeout(1200); const v1 = await C(); ok(v1.Z > v0.Z * 1.2, T + 'the view buttons zoom'); await shot('4side'); await p.tap('[data-view="Chamber"]'); await p.waitForTimeout(1200);
    const box = await p.evaluate(() => { const a = document.getElementById('stTop').getBoundingClientRect(), z = document.getElementById('stPanel').getBoundingClientRect(); return { x: a.left + a.width / 2, y: (a.bottom + z.top) / 2 }; }), v2 = await C();
    const cdp = await p.context().newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x: box.x + x, y: box.y + y, id })) });
    await touch('touchStart', [[0, 0]]); for (let i = 1; i < 6; i++) await touch('touchMove', [[i * 6, i * 3]]); await touch('touchEnd', []); await p.waitForTimeout(100); const v3 = await C(); ok(v3.ox > v2.ox + 15 && Math.abs(v3.Z - v2.Z) < 1e-6, T + 'one finger moves the picture');
    await touch('touchStart', [[-20, 0], [20, 0]]); for (let i = 1; i < 8; i++) await touch('touchMove', [[-20 - i * 6, 0], [20 + i * 6, 0]]); await touch('touchEnd', []); await p.waitForTimeout(100); const v4 = await C(); ok(v4.Z > v3.Z * 1.3, T + 'two fingers zoom'); await p.tap('[data-view="Chamber"]');
    { // the machine's own touch: the left half takes the finger, the right half leaves it to the picture
      await p.waitForTimeout(600); { let z = ''; await until(p, async () => { const c = JSON.stringify(await C()), same = c === z; z = c; return same; }); } await p.evaluate(() => { const s = __rcSta().sim; window.__tap = []; s.tap = (x, y, k) => { window.__tap.push([k, Math.round(x)]); return x < 0; }; }); const w0 = await C();
      await touch('touchStart', [[-60, 0]]); await until(p, () => p.evaluate(() => __tap.some(x => x[0] === 'hold'))); await touch('touchMove', [[-50, 6]]); await touch('touchEnd', []); await p.waitForTimeout(100); const w1 = await C(), k = await p.evaluate(() => __tap.map(x => x[0]).filter((x, i, a) => x !== a[i - 1]).join());
      ok(/^down,hold,move(,hold)?,up$/.test(k) && w1.ox === w0.ox, T + 'the machine takes the finger: ' + k);
      await p.evaluate(() => { __tap.length = 0; }); await touch('touchStart', [[-60, 0]]); await touch('touchStart', [[-60, 0], [20, 0]]); for (let i = 1; i < 6; i++) await touch('touchMove', [[-60 - i * 6, 0], [20 + i * 6, 0]]); await touch('touchEnd', []); await p.waitForTimeout(100); const w2 = await C(); ok(await p.evaluate(() => __tap.map(x => x[0]).join()) === 'down,up' && w2.Z > w1.Z * 1.15, T + 'a second finger zooms and gives the machine its up');
      await p.evaluate(() => { __tap.length = 0; }); await touch('touchStart', [[90, 0]]); await touch('touchMove', [[110, 0]]); await touch('touchEnd', []); await p.waitForTimeout(100); ok(await p.evaluate(() => __tap.map(x => x[0]).join()) === 'down' && (await C()).ox > w2.ox + 5, T + 'a finger it does not want moves the picture'); await p.evaluate(() => { delete __rcSta().sim.tap; }); await p.tap('[data-view="Chamber"]');
    }
    // pause, back
    const back = async () => { await p.waitForTimeout(300); return p.evaluate(() => Studio.hooks.back()); };
    ok(await back() === true && await p.$('#bRes') && await vis(p, 'ovMain'), T + 'Android back: the pause menu'); const s0 = await sta(p, 'x => x.sim.time'); await p.waitForTimeout(500); ok(await sta(p, 'x => x.sim.time') === s0, T + 'paused: the cone stands'); await shot('5pause'); await back(); await p.waitForTimeout(300); ok(!(await vis(p, 'ovMain')) && await sta(p) === 'cone', T + 'back again: goes on at the cone');
    await p.tap('#stQ'); await p.waitForTimeout(100); ok(await vis(p, 'stHelp'), T + '? shows the help again'); await back(); ok(!(await vis(p, 'stHelp')) && !(await vis(p, 'ovMain')), T + 'Back closes it');
    // 2x
    const pace = () => p.evaluate(async () => { const s = __rcSta().sim, f = Render.station; let n = 0; Render.station = function (...a) { n++; return f.apply(this, a); }; const t = s.time; await new Promise(r => setTimeout(r, 1500)); Render.station = f; return (s.time - t) / Math.max(1, n); });   // seconds of the machine in a picture: also right on a slow server
    const r1 = await pace(); await p.tap('#bSpd'); const r2 = await pace(); ok(r2 > r1 * 1.25, T + `2× speed (${(r2 / r1).toFixed(2)})`); await p.tap('#bSpd');
    // home
    const posBefore = (await D(p)).pos, tB = (await D(p)).t; await p.evaluate(() => { const s = __rcSim(), f = s.step; window.__steps = 0; s.step = function (d) { window.__steps++; return f.call(this, d); }; }); ok((await p.evaluate(() => window.__steps)) === 0 && posBefore === j1.pos, T + 'the jaw\'s stones have not moved');
    const G0 = jawG(company()); await p.tap('#stJaw'); await idle(p); await p.waitForTimeout(400); const j2 = await D(p); ok(await sta(p) === 'jaw' && await vis(p, 'tools') && await vis(p, 'gauges') && !(await vis(p, 'stPanel')) && j2.st === 'run' && j2.t >= tB, T + 'back at the jaw, it runs on'); ok(await p.evaluate(() => JSON.stringify(Machine.G)) === G0, T + 'the jaw\'s layout is untouched');
    l = await layout(p); ok(!l.length, T + 'layout at the jaw again ' + l.join(' | ')); await shot('6jaw');
    await p.tap('#bSta'); await idle(p); ok(!(await vis(p, 'stHelp')) && await css() > k0 + 3, T + 'second visit: no help, the setting is kept');
    // leave the app in the middle of it
    await p.waitForTimeout(1500); const before = await D(p); await p.reload(); await p.waitForTimeout(700); await p.click('#bCont'); await p.waitForTimeout(300); ok(await p.$('#bLeftEnd'), T + 'closed at the cone: "Shift interrupted"');
    const cp = await p.evaluate(() => JSON.parse(localStorage.getItem('rc_shift'))); ok(cp && cp.D.sta && cp.D.sta.cone.t >= before.sta.cone.t - 0.1 && cp.D.tonnes >= before.t - 1 && cp.D.dayF > 0, T + 'the time at the cone and the tonnes are in the checkpoint');
    await p.click('#bLeftRedo'); await p.waitForTimeout(400); await p.click('#bShift'); await p.waitForTimeout(700); await p.tap('#bSta'); await idle(p); await p.waitForTimeout(1500);
    // pretend it has been run well for a while, then 15:00
    await p.evaluate(() => { const d = __rcSim().D.sta.cone; d.t = 60; d.g = 50; }); await until(p, async () => /\$/.test(await text(p, 'stPay'))); await shot('6b'); ok(/\$/.test(await text(p, 'stPay')), T + 'the panel shows the bonus: ' + await text(p, 'stPay'));
    await p.evaluate(() => __rcSkip(8)); await until(p, () => p.$('#bOtYes')); ok(await p.$('#bOtYes'), T + '15:00 at the cone: the overtime question'); await p.click('#bOtYes'); await p.waitForTimeout(500); ok(await sta(p) === 'cone' && await vis(p, 'bOT'), T + 'overtime at the cone'); l = await layout(p); ok(!l.length, T + 'layout in overtime ' + l.join(' | ')); await shot('7overtime');
    await p.tap('#bOT'); await p.waitForTimeout(700); const rep = await text(p, 'ovMain'); ok(/Shift over/.test(rep) && /Cone crusher, run well by you/.test(rep) && await sta(p) === 'jaw' && !(await p.$('#wrap.sta')), T + 'the shift ends from there, with the bonus in the report'); if (SHOTS) { await p.evaluate(() => { const h = [...document.querySelectorAll('#ovMain h3')].find(x => /Other income/.test(x.textContent)); h.scrollIntoView(); }); await shot('8report'); }
    const s2 = await p.evaluate(() => Career.load()); ok(s2.day === 61 && s2.sta.set.cone.css > k0 + 3 && s2.sta.seen.cone === 1, T + 'saved'); await p.click('#bOff'); await p.waitForTimeout(400); ok(await p.$('#bShift'), T + 'and on to the office');
    ok(!p.errs.length, T + 'no errors ' + p.errs.slice(0, 3).join(' | ')); await p.context().close();
  }
  { // nobody without another machine sees any of it; and the Equipment page
    const p = await page(company({}, { kjegle: false }), 360, 640); await shift(p); ok(!(await vis(p, 'bSta')) && !(await vis(p, 'stTop')), 'only the jaw: no button'); ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  for (const [id, up] of [['sizer', { kjegle: false, sizer: true }], ['cone', {}], ['mill', { kjegle: false, mill: true }]]) {   // made ready in the office, opened, left and found again as it was; a machine with a layout of its own leaves the jaw's alone
    const s = company({ tier: 3, css: 200, tut: { coachOffice: 1, coachShift: 1, sta: 1 }, sta: { set: {}, seen: { [id]: 1 }, last: id } }, up), p = await page(s, 390, 844), G = () => p.evaluate(() => JSON.stringify(Machine.G)), G0 = await G(), G1 = jawG(s);
    await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await until(p, async () => { const r = await sta(p, 'x => x.prep'); return r && r.done; }); const r = await sta(p, 'x => x.prep'); ok(r && r.id === id && r.done, id + ': ready before the shift');
    ok(await G() === G0, id + ': the layout of the jaw is untouched by it'); await p.click('#bShift'); await p.waitForTimeout(1500); ok(await G() === G1 && (await D(p)).st === 'run', id + ': the jaw runs, with its own layout');
    await p.evaluate(() => { window.__n = window.__sprN || 0; }); await p.tap('#bSta'); await idle(p); await p.waitForTimeout(1500); const a = await sta(p, 'x => ({ id: x.id, prep: x.prep, t: x.sim.time, n: x.sim.rocks.length })'); ok(a.id === id && !a.prep && a.t > 0, id + ': opened');
    await p.tap('#stJaw'); await idle(p); const b1 = await sta(p, 'x => x.prep'); ok(b1 && b1.left && await G() === G1, id + ': kept while he is at the jaw, layout back'); await p.waitForTimeout(700); await p.tap('#bSta'); await idle(p); const t2 = await sta(p, 'x => x.sim.time'); ok(t2 >= a.t, id + `: found again as it was left (${a.t.toFixed(1)} → ${t2.toFixed(1)} s)`);
    await p.evaluate(() => __rcSkip(8)); await until(p, () => p.$('#bOtNo')); await p.click('#bOtNo'); await p.waitForTimeout(600); ok(await G() === G1 && /Shift over/.test(await text(p, 'ovMain')), id + ': the shift ends, the layout is back'); ok(!p.errs.length, id + ': no errors ' + p.errs.slice(0, 2).join(' | ')); await p.context().close();
  }
  { // several machines: the list
    const p = await page(company({ tier: 2, css: 150, tut: { coachOffice: 1, coachShift: 1, sta: 1 } }), 390, 844); await p.evaluate(() => { const c = Stations.get('cone'); if (!Stations.get('mill')) Stations.add({ ...c, id: 'mill', name: 'Hammer mill', short: 'Mill', kind: 'line', owned: (s) => !!s.up.mill }); Stations.add({ ...c, id: 'bad', name: 'Broken one', kind: 'line', owned: () => true, make() { Machine.G.BOT = 1; Machine.G.FEED.x0 = -7; throw new Error('test'); } }); });
    await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('[data-t="equipment"]'); await p.waitForTimeout(200);
    const card = () => p.$eval('[data-item="mill"]', e => e.textContent); ok(/Machines you run/.test(await text(p, 'tabBody')) && /Earns about \$[\d,]+ a shift/.test(await card()) && !(await p.$('[data-item="gyr"]')), 'Equipment: the mill is for sale, the big gyratory not yet'); ok(/You can run it yourself/.test(await p.$eval('[data-item="kjegle"]', e => e.textContent)), 'an owned cone says it can be run');
    await p.$eval('[data-item="mill"]', e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); if (SHOTS) await p.screenshot({ path: SHOTS + '/equipment.png' }); await p.tap('[data-buy="mill"]'); await p.waitForTimeout(400); ok(/Owned/.test(await card()) && await p.evaluate(() => Career.load().up.mill === true), 'bought');
    await p.click('#bShift'); await p.waitForTimeout(900); await p.tap('#bSta'); await p.waitForTimeout(100); ok((await p.$$('#stPick button')).length === 4, 'three machines and the jaw: a list'); if (SHOTS) await p.screenshot({ path: SHOTS + '/list.png' });
    await p.waitForTimeout(300); await p.evaluate(() => Studio.hooks.back()); ok(!(await vis(p, 'stPick')) && !(await vis(p, 'ovMain')), 'Back closes the list'); await p.tap('#bSta'); await p.tap('[data-go="mill"]'); await idle(p); await p.tap('#stHelpOk'); await p.waitForTimeout(500); await p.tap('#stMore'); await p.tap('[data-go="cone"]'); await idle(p); await p.tap('#stHelpOk'); ok(await sta(p) === 'cone', 'straight from one to another');
    const G0 = jawG(company({ tier: 2, css: 150 })), n = p.errs.length; await p.tap('#stMore'); await p.tap('[data-go="bad"]'); await idle(p); ok(await sta(p) === 'jaw' && await vis(p, 'tools') && await p.evaluate(() => JSON.stringify(Machine.G)) === G0, 'a machine that fails to start: back at the jaw, everything in place'); p.errs.splice(n); await p.waitForTimeout(500);
    ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
