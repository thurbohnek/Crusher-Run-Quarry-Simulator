// The whole plant in the page (docs/PLANT.md): the map and its lamps, tap and flick from machine to machine, every machine on the jaw's own
// screen, driving one (panels, tools, views, pan, pinch, its own touch), a notice -> tap -> the problem is there -> fixed, the crew, the
// slab in the jaw, pause, Back, 2×, leaving the app, overtime, the end of the shift and the report. Three phones and a tablet, both looks.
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
    await ctx.addInitScript(([sv, look]) => { localStorage.setItem('rc_kit.dev', '1'); if (!localStorage.getItem('t')) { localStorage.setItem('rc_save_v5', sv); localStorage.setItem('rc_look', look); localStorage.setItem('rc_look_card', '1'); localStorage.setItem('t', 1); } }, [JSON.stringify(save), look]);
    await ctx.route('http://test.local/**', r => r.fulfill({ contentType: 'text/html', body: HTML }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { p.errs.push(e.message); console.log('  !', e.message); }); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) { p.errs.push(m.text()); console.log('  !', m.text().slice(0, 400)); } });
    await p.goto('http://test.local/'); await p.waitForTimeout(700); return p;
  }
  const sta = (p, f = 'x => x.id') => p.evaluate(`(${f})(window.__rcSta())`), D = (p) => p.evaluate(() => { const s = __rcSim(); return { t: s.D.tonnes, sta: s.D.sta, st: s.m.state, n: s.rocks.length, fed: s.D.fedT, clock: document.getElementById('hClock').textContent, pos: s.rocks.reduce((a, b) => a + b.x + b.y, 0) }; });
  const vis = (p, id) => p.$eval('#' + id, e => !!e.getClientRects().length), text = (p, id) => p.$eval('#' + id, e => e.textContent);
  const idle = async (p) => { for (let i = 0; i < 200; i++) { await p.waitForTimeout(100); if (!(await sta(p, 'x => x.busy'))) return; } throw new Error('the change never ended'); };
  const until = async (p, f, n = 200) => { for (let i = 0; i < n; i++) { if (await f()) return true; await p.waitForTimeout(100); } return false; };
  const shift = async (p) => { await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await p.click('#bShift'); await p.waitForTimeout(900); };
  const go = async (p, id) => { await p.tap(`[data-go="${id}"]`); await idle(p); };
  const lamp = (p, id) => p.$eval(`[data-go="${id}"]`, e => (e.className.match(/green|amber|red/) || [''])[0]);
  const order = (p, id, kind) => p.evaluate(([id, kind]) => { const P = __rcSta().plant; P.next = { id, kind }; P.wait = 0; }, [id, kind]);
  const finger = async (p) => { const cdp = await p.context().newCDPSession(p); return (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }); };
  const flick = async (p, touch, x0, y0, dx, dy) => { const B = await p.$eval('#wrap', e => { const r = e.getBoundingClientRect(); return [r.left + 8, r.right - 8]; }); x0 = Math.max(B[0], Math.min(B[1], x0)); await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= 4; i++) await touch('touchMove', [[x0 + dx * i / 4, y0 + dy * i / 4]]); await touch('touchEnd', []); await p.waitForTimeout(60); await idle(p); };
  const flickTo = async (p, touch, id, ...a) => { for (let i = 0; i < 3 && await sta(p) !== id; i++) { await p.waitForTimeout(300); await flick(p, touch, ...a); } return await sta(p) === id; };   // (a busy server can make a flick slow, and a slow one does not count)
  // nothing over anything else, nothing outside, and every button big enough for a thumb
  const layout = (p) => p.evaluate(() => {
    const out = [], W = document.getElementById('wrap').getBoundingClientRect(), R = (id) => { const e = document.getElementById(id); return e.getClientRects().length ? e.getBoundingClientRect() : null; };
    const ids = ['hud', 'plantMap', 'stG', 'stTools', 'gauges', 'tools', 'goal', 'bView', 'bOT'], A = ids.map(i => [i, R(i)]).filter(x => x[1]);
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const [a, r] = A[i], [c, q] = A[j]; if (a === 'goal' && c === 'bView' || a === 'goal' && c === 'bOT' && r.bottom - q.top < 5) continue; if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(a + ' over ' + c + ' ' + (r.bottom - q.top).toFixed(1)); }
    for (const e of document.querySelectorAll('#plantMap button, #stG button, #stG input, #stTools button')) { const r = e.getBoundingClientRect(), n = e.id || e.dataset.go || (e.closest('[data-row]') || e).dataset.row + e.className; if (!r.width) continue; if ((r.height < 37.5 || r.width < 39.5) && e.tagName === 'BUTTON') out.push(`small ${n} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); if (r.left < W.left - 1 || r.right > W.right + 1 || r.bottom > W.bottom + 1) out.push('outside ' + n); if (e.tagName === 'BUTTON' && e.textContent && e.scrollWidth > e.clientWidth + 1) out.push('cut ' + n + ' ' + e.textContent); }
    const P = [...document.querySelectorAll('#stG .gauge')].map(e => e.getBoundingClientRect()); for (const e of document.querySelectorAll('#stG button')) { const r = e.getBoundingClientRect(), o = e.closest('.gauge').getBoundingClientRect(); if (r.width && (r.right > o.right + 1 || r.left < o.left - 1)) out.push('a button sticks out of its panel ' + (r.right - o.right).toFixed(0)); }
    const m = R('plantMap'), g = document.getElementById('goal').getBoundingClientRect(); if (m && g.height && m.top < g.bottom) out.push('map under the strip');
    return out;
  });
  const ALL = { kjegle: true, cone: 1, vsi: true, mill: true, sizer: true, rolls: true, gyr: true }, TUT = { coachOffice: 1, coachShift: 1, sta: 1 }, SEEN = { set: {}, seen: { cone: 1, gyr: 1, mill: 1, vsi: 1, sizer: 1, rolls: 1, hsi: 1 } };
  const big = (up = {}) => company({ tier: 3, css: 200, prodAvg: 4000, tut: { ...TUT }, sta: JSON.parse(JSON.stringify(SEEN)) }, { ...ALL, ...up });
  if (!process.env.ALL) for (const [w, h] of SIZES) {   // ALL=1: only the part with every machine
    const T = `${w}x${h}: `, look = w === 390 ? 'classic' : 'new', p = await page(company(), w, h, look), shot = (n) => SHOTS && p.screenshot({ path: `${SHOTS}/${w}_${n}.png` }); await shift(p); const touch = await finger(p);
    ok((await p.$$('#plantMap button')).length === 2 && await lamp(p, 'cone') === 'green' && /Jaw/.test(await text(p, 'mapName')), T + 'the map: the jaw and the cone'); let l = await layout(p); ok(!l.length, T + 'layout at the jaw ' + l.join(' | ')); await p.waitForTimeout(6000); await shot('1jaw');
    const j0 = await D(p); await go(p, 'cone');
    ok(await sta(p) === 'cone' && await vis(p, 'stG') && await vis(p, 'stTools') && !(await vis(p, 'tools')) && !(await vis(p, 'gauges')), T + 'a tap on the map: the cone, and the jaw\'s tools are away');
    ok(await vis(p, 'stHelp') && (await p.$$('#stHelpL li')).length === 3, T + 'three sentences on the first visit'); await shot('2help');
    const c0 = (await D(p)).clock; await p.waitForTimeout(800); ok((await D(p)).clock === c0, T + 'the clock waits for them'); await p.tap('#stHelpOk');
    l = await layout(p); ok(!l.length, T + 'layout at the cone ' + l.join(' | ')); ok((await p.$$('#stTools button')).length === 5, T + 'five tools');
    await p.waitForTimeout(4000); await until(p, async () => (await D(p)).sta.cone.t > 4 && await sta(p, 'x => x.sim.time') > 4); await shot('3cone');
    const j1 = await D(p), q = await sta(p, 'x => ({ level: x.sim.level, t: x.sim.time, tph: x.sim.tphNow, n: x.sim.rocks.length })');
    ok(q.t > 3 && q.n > 5 && j1.sta.cone.t > 2, T + `it runs (${q.t.toFixed(1)} s, ${q.n} stones, level ${(q.level * 100).toFixed(0)} %, ${j1.sta.cone.g.toFixed(1)} good seconds)`);
    ok(j1.t > j0.t && j1.st === 'run' && j1.fed - j0.fed >= 0, T + `the jaw goes on: ${j0.t.toFixed(0)} → ${j1.t.toFixed(0)} t`);
    // panels and tools
    const css = () => sta(p, 'x => x.sim.set.css'), k0 = await css(); await p.tap('[data-row="css"] .p'); await p.waitForTimeout(150); ok(await css() === k0 + 1, T + 'setting + one step'); await p.tap('[data-row="css"] .m'); await p.waitForTimeout(150); ok(await css() === k0, T + 'and − back'); for (let i = 0; i < 4; i++) await p.tap('[data-row="css"] .p');
    await p.tap('#stAuto'); await p.waitForTimeout(150); ok(await sta(p, 'x => x.sim.set.auto') === false && /off/.test(await text(p, 'stAuto')), T + 'AUTO off'); { const f = () => p.$eval('[data-row="feed"] .v', e => e.textContent), f0 = await f(), r = await (await p.$('[data-row="feed"] input')).boundingBox(); await p.touchscreen.tap(r.x + r.width * 0.9, r.y + r.height / 2); await p.waitForTimeout(150); ok(await f() !== f0, T + `a tap on the feeder's slider (${f0} → ${await f()})`); } await p.tap('#stAuto'); await p.waitForTimeout(150); ok(await sta(p, 'x => x.sim.set.auto') === true, T + 'and on');
    await p.tap('#stPower'); ok(await until(p, async () => await sta(p, 'x => x.sim.m.state') === 'stop' && /Stopped/.test(await text(p, 'hState')) && await lamp(p, 'cone') === 'red'), T + 'Stop, and the lamp is red'); await p.tap('#stPower'); ok(await until(p, async () => await sta(p, 'x => x.sim.m.state') === 'run'), T + 'Start');
    // camera
    const C = () => sta(p, 'x => ({ ...x.C })'), still = async () => { let z = ''; await until(p, async () => { const c = JSON.stringify(await C()), same = c === z; z = c; return same; }); }; const v0 = await C(); await p.tap('#bView'); await p.waitForTimeout(300); await still(); const v1 = await C(); ok(v1.Z < v0.Z * 0.95 && /Close-up/.test(await text(p, 'bView')), T + 'Show all'); l = await layout(p); ok(!l.length, T + 'layout in Show all ' + l.join(' | ')); await shot('4far'); await p.tap('#bView'); await p.waitForTimeout(300); await still(); ok(Math.abs((await C()).Z / v0.Z - 1) < 0.02, T + 'Close-up');
    const box = { x: w * 0.36, y: h * 0.55 }, at = (type, pts) => touch(type, pts.map(([x, y]) => [box.x + x, box.y + y]));
    await at('touchStart', [[-20, 0], [20, 0]]); for (let i = 1; i < 8; i++) await at('touchMove', [[-20 - i * 6, 0], [20 + i * 6, 0]]); await at('touchEnd', []); await p.waitForTimeout(100); const v3 = await C(); ok(v3.Z > v0.Z * 1.3 && await sta(p) === 'cone', T + 'two fingers zoom');
    await at('touchStart', [[0, 0]]); for (let i = 1; i < 6; i++) { await at('touchMove', [[i * 6, i * 3]]); await p.waitForTimeout(120); } await at('touchEnd', []); await p.waitForTimeout(100); const v4 = await C(); ok(v4.ox > v3.ox + 15 && Math.abs(v4.Z - v3.Z) < 1e-6 && await sta(p) === 'cone', T + 'one finger moves the picture');
    { // the machine's own touch: the left half takes the finger, the right half leaves it to the picture
      await p.evaluate(() => { const s = __rcSta().sim, x0 = (() => { const c = __rcSta().C; return (0.36 * 720 - c.ox) / c.Z; })(); window.__tap = []; s.tap = (x, y, k) => { window.__tap.push([k, Math.round(x)]); return x < x0; }; }); const w0 = await C();
      await at('touchStart', [[-60, 0]]); await until(p, () => p.evaluate(() => __tap.some(x => x[0] === 'hold'))); await at('touchMove', [[-50, 6]]); await at('touchEnd', []); await p.waitForTimeout(100); const w1 = await C(), k = await p.evaluate(() => __tap.map(x => x[0]).filter((x, i, a) => x !== a[i - 1]).join());
      ok(/^down,hold,move(,hold)?,up$/.test(k) && w1.ox === w0.ox, T + 'the machine takes the finger: ' + k);
      await p.evaluate(() => { __tap.length = 0; }); await at('touchStart', [[-60, 0]]); await p.waitForTimeout(30); await at('touchMove', [[-60 + 3, 0]]); await at('touchEnd', []); ok(await sta(p) === 'cone', T + 'a finger the machine holds goes nowhere else');
      await p.evaluate(() => { delete __rcSta().sim.tap; }); await p.tap('#bView'); await p.waitForTimeout(200); await still(); if (/Close-up/.test(await text(p, 'bView'))) { await p.tap('#bView'); await p.waitForTimeout(200); await still(); }
    }
    // a flick: from the edge, and the other way back
    ok(await flickTo(p, touch, 'jaw', w - 8, h * 0.55, -w * 0.5, 0), T + 'a flick to the left: the machine at the right (the jaw)'); await p.waitForTimeout(300); ok(await flickTo(p, touch, 'cone', 8, h * 0.62, w * 0.5, 0), T + 'a flick to the right: the cone again');
    await flick(p, touch, 8, h * 0.93 - 90, w * 0.5, 0); ok(await sta(p) === 'cone', T + 'nothing further out: it stays');
    // pause, back
    const back = async () => { await p.waitForTimeout(300); return p.evaluate(() => Studio.hooks.back()); };
    ok(await back() === true && await p.$('#bRes') && await vis(p, 'ovMain'), T + 'Android back: the pause menu'); const s0 = await sta(p, 'x => x.sim.time'); await p.waitForTimeout(500); ok(await sta(p, 'x => x.sim.time') === s0, T + 'paused: the cone stands'); await shot('5pause'); await back(); await p.waitForTimeout(300); ok(!(await vis(p, 'ovMain')) && await sta(p) === 'cone', T + 'back again: goes on at the cone');
    if (await p.$('#stQ')) { await p.tap('#stQ'); await p.waitForTimeout(100); ok(await vis(p, 'stHelp'), T + 'Help shows them again'); await back(); ok(!(await vis(p, 'stHelp')) && !(await vis(p, 'ovMain')), T + 'Back closes it'); }
    // 2x
    const pace = () => p.evaluate(async () => { const s = __rcSta().sim, f = Render.station; let n = 0; Render.station = function (...a) { n++; return f.apply(this, a); }; const t = s.time; await new Promise(r => setTimeout(r, 1500)); Render.station = f; return (s.time - t) / Math.max(1, n); });   // seconds of the machine in a picture: also right on a slow server
    const r1 = await pace(); await p.tap('#bSpd'); const r2 = await pace(); ok(r2 > r1 * 1.25, T + `2× speed (${(r2 / r1).toFixed(2)})`); await p.tap('#bSpd');
    // home
    const G0 = jawG(company()), tB = (await D(p)).t; await go(p, 'jaw'); await p.waitForTimeout(400); const j2 = await D(p); ok(await sta(p) === 'jaw' && await vis(p, 'tools') && await vis(p, 'gauges') && !(await vis(p, 'stG')) && !(await vis(p, 'stTools')) && j2.st === 'run' && j2.t >= tB, T + 'back at the jaw, it runs on'); ok(await p.evaluate(() => JSON.stringify(Machine.G)) === G0, T + 'the jaw\'s layout is untouched');
    l = await layout(p); ok(!l.length, T + 'layout at the jaw again ' + l.join(' | '));
    const gA = (await D(p)).sta.cone.g;
    // a problem on the cone while he is at the jaw: notice, tap, it is there, fixed
    await order(p, 'cone', Object.keys(await p.evaluate(() => (Stations.get('cone').RATE || { stuck: 1 })))[0]); ok(await until(p, async () => await vis(p, 'notice') && /Cone crusher/.test(await text(p, 'notice'))) && await lamp(p, 'cone') === 'red', T + 'a problem: ' + await text(p, 'notice')); await shot('6notice');
    await p.tap('#notice .nt'); await p.waitForTimeout(100); await idle(p); ok(await sta(p) === 'cone' && !(await vis(p, 'stHelp')) && await css() > k0 + 3, T + 'a tap on it: at the cone, no help the second time, the setting kept'); ok(await until(p, async () => !!(await sta(p, 'x => x.trouble')) || await sta(p, 'x => x.sim.m.state') !== 'run', 150), T + 'and the problem is there: ' + JSON.stringify(await sta(p, 'x => x.trouble'))); await shot('6trouble');
    { const g0 = gA; const fixed = await until(p, async () => { if (!(await sta(p, 'x => x.fixing'))) return true; await p.$eval('#stTools button:nth-child(1)', e => e.click()); await p.waitForTimeout(700); if (await sta(p, 'x => x.sim.m.state') !== 'run') await p.$eval('#stPower', e => e.click()); await p.waitForTimeout(500); return false; }, 30); const g1 = (await D(p)).sta.cone.g; ok(fixed && g1 > g0 + 8, T + `fixed with the first tool, ${(g1 - g0).toFixed(0)} well-run seconds for it`); }
    // the jaw while he is away: a slab waits for him there
    await order(p, 'jaw', 'wedge'); ok(await until(p, async () => await lamp(p, 'jaw') === 'red'), T + 'the jaw\'s lamp: ' + await text(p, 'notice')); const jr = (await D(p)).t; await go(p, 'jaw'); await p.waitForTimeout(1200); ok(/Show all/.test(await text(p, 'bView')), T + 'back at the jaw: its close-up'); ok(await sta(p, 'x => !!x.jaw.bridging() && !!x.jaw.wedge') , T + 'the slab lies across the mouth'); await shot('6slab'); ok(await p.evaluate(() => { const s = __rcSta().jaw; s.removeRock(s.wedge); return true; }) && await until(p, async () => !(await sta(p, 'x => x.fixing'))), T + 'gone, and the plant knows');
    // the crew takes what he leaves
    await order(p, 'cone', Object.keys(await p.evaluate(() => (Stations.get('cone').RATE || { stuck: 1 })))[0]); await until(p, async () => await lamp(p, 'cone') === 'red'); await p.evaluate(() => { __rcSta().plant.m.cone.prob.t = 44; }); ok(await until(p, async () => await lamp(p, 'cone') === 'green'), T + 'the crew fixes it after a while'); await go(p, 'cone'); await p.waitForTimeout(400); ok(!(await sta(p, 'x => x.trouble')) && await sta(p, 'x => x.sim.m.state') === 'run', T + 'and it runs when he comes');
    // leave the app in the middle of it
    await p.waitForTimeout(1500); const before = await D(p); await p.reload(); await p.waitForTimeout(700); await p.click('#bCont'); await p.waitForTimeout(300); ok(await p.$('#bLeftEnd'), T + 'closed at the cone: "Shift interrupted"');
    const cp = await p.evaluate(() => JSON.parse(localStorage.getItem('rc_shift'))); ok(cp && cp.D.sta && cp.D.sta.cone.t >= before.sta.cone.t - 0.1 && cp.D.tonnes >= before.t - 1 && cp.D.dayF > 0, T + 'the time at the cone and the tonnes are in the checkpoint');
    await p.click('#bLeftRedo'); await p.waitForTimeout(400); await p.click('#bShift'); await p.waitForTimeout(700); await go(p, 'cone'); await p.waitForTimeout(1500);
    // pretend it has been run well for a while, then 15:00
    await p.evaluate(() => { const d = __rcSim().D.sta.cone; d.t = 60; d.g = 50; }); await until(p, async () => /\+\$/.test(await text(p, 'hProd'))); ok(/\$/.test(await text(p, 'hProd')), T + 'the HUD shows the bonus: ' + await text(p, 'hProd'));
    await p.evaluate(() => __rcSkip(8)); await until(p, () => p.$('#bOtYes')); ok(await p.$('#bOtYes'), T + '15:00 at the cone: the overtime question'); await p.click('#bOtYes'); await p.waitForTimeout(500); ok(await sta(p) === 'cone' && await vis(p, 'bOT'), T + 'overtime at the cone'); l = await layout(p); ok(!l.length, T + 'layout in overtime ' + l.join(' | ')); await shot('7overtime');
    await p.tap('#bOT'); await p.waitForTimeout(700); const rep = await text(p, 'ovMain'); ok(/Shift over/.test(rep) && /Cone crusher, run well by you/.test(rep) && await sta(p) === 'jaw' && !(await p.$('#wrap.sta')) && !(await vis(p, 'plantMap')), T + 'the shift ends from there, with the bonus in the report');
    const s2 = await p.evaluate(() => Career.load()); ok(s2.day === 61 && s2.sta.set.cone.css > k0 + 3 && s2.sta.seen.cone === 1, T + 'saved'); await p.click('#bOff'); await p.waitForTimeout(400); ok(await p.$('#bShift'), T + 'and on to the office');
    ok(!p.errs.length, T + 'no errors ' + p.errs.slice(0, 3).join(' | ')); await p.context().close();
  }
  for (const [w, h] of SIZES) for (const up of w === 390 ? [{}, { kjegle: false, cone: 0, hsi: true }] : [{}]) {   // everything he can own, all in one shift
    const T = `${w}x${h}, the whole plant${up.hsi ? ' with the impact crusher' : ''}: `, s = big(up), p = await page(s, w, h, w === 390 && !up.hsi ? 'classic' : 'new'), G1 = jawG(s), shot = (n) => SHOTS && p.screenshot({ path: `${SHOTS}/${w}_all${up.hsi ? 'h' : ''}_${n}.png` }); await shift(p); const touch = await finger(p);
    const ids = await p.$$eval('#plantMap button', L => L.map(e => e.dataset.go)); ok(ids.length === 7, T + 'seven machines on the map: ' + ids.join(' ')); let l = await layout(p); ok(!l.length, T + 'layout at the jaw ' + l.join(' | ')); await shot('jaw');
    for (const id of ids.filter(x => x !== 'jaw')) {
      const ms = await p.evaluate(async (id) => { const t = performance.now(); document.querySelector(`[data-go="${id}"]`).click(); while (__rcSta().busy) await new Promise(r => requestAnimationFrame(r)); return performance.now() - t; }, id); await p.waitForTimeout(700); const t0 = await sta(p, 'x => x.sim.time'); await until(p, async () => await sta(p, 'x => x.sim.time') > t0 + 0.3); l = await layout(p); const x = await sta(p, 'x => ({ id: x.id, t: x.sim.time, n: x.sim.rocks.length, st: x.sim.m.state })');
      ok(x.id === id && x.st === 'run' && x.t > t0 && !l.length && (await p.$$('#stTools button')).length === 5, T + `${id} (${ms.toFixed(0)} ms, ${x.n} stones) ${l.join(' | ')}`); await shot(id);
      await p.tap('#bView'); await p.waitForTimeout(900); l = await layout(p); ok(!l.length, T + `${id}, Show all ${l.join(' | ')}`); await p.tap('#bView');
    }
    // from Show all: a tap on each machine in the yard; there, a finger on the middle of the picture reaches the machine's own tap()
    for (const id of ids.filter(x => x !== 'jaw')) {
      await go(p, 'jaw'); await p.tap('#bView'); await p.waitForTimeout(500); if (id === ids.find(x => x !== 'jaw')) await shot('yard');
      const q = await p.evaluate((id) => { const s = __rcSta().jaw, m = Render.yardLayout(s).m[id], L = Render.yardLayout(s), C = Render.camFor(s), r = document.getElementById('cv').getBoundingClientRect(), k = r.width / 720, X = (v) => r.left + (C.ox + v / s.mmpx * C.Z) * k, Y = (v) => r.top + (C.oy + (1130 - v / s.mmpx) * C.Z) * k;
        const free = []; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = X(m.x - m.w + 2 * m.w * i / 10), y = Y(L.h + m.f + (m.y + m.H - m.f) * j / 10), e = document.elementFromPoint(x, y); if (e && e.id === 'cv') free.push([Math.hypot(i - 5, j - 5), x, y]); } free.sort((a, b) => a[0] - b[0]); return { n: free.length, x: free[0] && free[0][1], y: free[0] && free[0][2] }; }, id);
      if (q.n) { await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(80); await idle(p); } const got = await sta(p); ok(got === id, T + `Show all, a tap on the ${id} in the yard -> ${got} (${q.n} of 81 points free of panels)`); if (got !== id) { await go(p, id); }
      const r = await p.evaluate(() => { const s = __rcSta().sim, f = s.tap; window.__tp = []; if (typeof f !== 'function') return null; s.tap = function (x, y, k) { const q = f.call(this, x, y, k); window.__tp.push([k, Math.round(x), Math.round(y), !!q]); return q; }; const pl = s.plant instanceof Set ? [...s.plant] : null; return { above: s.above || '', below: s.below || '', pl }; });
      await p.touchscreen.tap(w * 0.36, h * 0.55); await p.waitForTimeout(150); const tp = await p.evaluate(() => { delete __rcSta().sim.tap; return window.__tp; }); ok(r && tp.length && tp[0][0] === 'down' && isFinite(tp[0][1]), T + `${id}: its own tap() gets the finger ${JSON.stringify(tp[0])}, storeys ${JSON.stringify(r)}`);
    }
    // the stone of the stage before; the jaw stops: the cone waits, amber
    if (!up.hsi) { await go(p, 'vsi'); await p.waitForTimeout(400); ok(/Stone from: Cone crusher \+ Twin-shaft sizer · \d+ mm · bin \d+ %|Stone from: .*Cone/.test(await text(p, 'mapStone')) && /Load \d+ %/.test(await text(p, 'stLoad')), T + await text(p, 'mapStone') + ', ' + await text(p, 'stLoad'));
      await go(p, 'cone'); await p.evaluate(() => { const P = __rcSta().plant; for (const id of ['jaw', 'gyr']) P.m[id].prob = { kind: 'stop', t: -60 }; P.m.cone.feed.bin = 0.02; }); ok(await until(p, async () => /^Waiting for stone from the jaw and the gyratory/.test(await text(p, 'mapStone')) && await lamp(p, 'cone') === 'amber'), T + await text(p, 'mapStone')); await shot('wait'); await p.evaluate(() => { const P = __rcSta().plant; for (const id of ['jaw', 'gyr']) P.m[id].prob = null; }); ok(await until(p, async () => /^Stone from/.test(await text(p, 'mapStone'))), T + 'and stone again'); }
    // a flick along the line
    await go(p, 'mill'); await p.waitForTimeout(300); ok(await flickTo(p, touch, 'sizer', w - 8, h * 0.6, -w * 0.5, 0), T + 'a flick to the left: the stage before'); ok(await flickTo(p, touch, 'mill', 8, h * 0.6, w * 0.5, 0), T + 'and back');
    ok(await sta(p, 'x => x.kept.length') <= 4, T + 'machines kept in memory: ' + await sta(p, 'x => x.kept.map(k => k.id).join()'));
    await p.evaluate(() => __rcSkip(8)); await until(p, () => p.$('#bOtNo')); await p.click('#bOtNo'); await p.waitForTimeout(700); const rep = await text(p, 'ovMain'); ok(/Shift over/.test(rep) && await p.evaluate(() => JSON.stringify(Machine.G)) === G1, T + 'the shift ends, the jaw\'s layout is back'); ok(!p.errs.length, T + 'no errors ' + p.errs.slice(0, 3).join(' | ')); await p.context().close();
  }
  { // nobody without another machine sees any of it
    const p = await page(company({}, { kjegle: false }), 360, 640); await shift(p); const touch = await finger(p); await flick(p, touch, 352, 350, -180, 0); ok(!(await vis(p, 'plantMap')) && !(await vis(p, 'stG')) && await sta(p) === 'jaw', 'only the jaw: no map, and a flick does nothing'); ok(!p.errs.length, 'no errors ' + p.errs.join(' | ')); await p.context().close();
  }
  for (const [id, up] of [['sizer', { kjegle: false, sizer: true }], ['cone', {}], ['mill', { kjegle: false, mill: true }]]) {   // made ready in the office, opened, left and found again as it was; a machine with a layout of its own leaves the jaw's alone
    const s = company({ tier: 3, css: 200, tut: { coachOffice: 1, coachShift: 1, sta: 1 }, sta: { set: {}, seen: { [id]: 1 }, last: id } }, up), p = await page(s, 390, 844), G = () => p.evaluate(() => JSON.stringify(Machine.G)), G0 = await G(), G1 = jawG(s);
    await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk'); await until(p, async () => { const r = await sta(p, `x => x.kept.find(k => k.id === '${id}')`); return r && r.done; }); const r = await sta(p, `x => x.kept.find(k => k.id === '${id}')`); ok(r && r.id === id && r.done, id + ': ready before the shift');
    ok(await G() === G0, id + ': the layout of the jaw is untouched by it'); await p.click('#bShift'); await p.waitForTimeout(1500); ok(await G() === G1 && (await D(p)).st === 'run', id + ': the jaw runs, with its own layout');
    await p.evaluate(() => { window.__n = window.__sprN || 0; }); await go(p, id); await p.waitForTimeout(1500); const a = await sta(p, 'x => ({ id: x.id, prep: x.kept.some(k => k.id === x.id), t: x.sim.time, n: x.sim.rocks.length })'); ok(a.id === id && !a.prep && a.t > 0, id + ': opened');
    await go(p, 'jaw'); const b1 = await sta(p, `x => x.kept.find(k => k.id === '${id}')`); ok(b1 && b1.left && await G() === G1, id + ': kept while he is at the jaw, layout back'); await p.waitForTimeout(700); await go(p, id); const t2 = await sta(p, 'x => x.sim.time'); ok(t2 >= a.t, id + `: found again as it was left (${a.t.toFixed(1)} → ${t2.toFixed(1)} s)`);
    await p.evaluate(() => __rcSkip(8)); await until(p, () => p.$('#bOtNo')); await p.click('#bOtNo'); await p.waitForTimeout(600); ok(await G() === G1 && /Shift over/.test(await text(p, 'ovMain')), id + ': the shift ends, the layout is back'); ok(!p.errs.length, id + ': no errors ' + p.errs.slice(0, 2).join(' | ')); await p.context().close();
  }
  { // a machine that fails to start
    const s = company({ tier: 2, css: 150, tut: TUT, sta: { set: {}, seen: { cone: 1, mill: 1 } } }), p = await page(s, 390, 844); await p.evaluate(() => { const m = Stations.get('mill'); m.owned = () => true; m.make = () => { Machine.G.BOT = 1; Machine.G.FEED.x0 = -7; throw new Error('test'); }; });
    await shift(p); const G0 = jawG(s); await go(p, 'cone'); await p.waitForTimeout(300); await go(p, 'mill'); ok(await sta(p) === 'jaw' && await vis(p, 'tools') && await p.evaluate(() => JSON.stringify(Machine.G)) === G0, 'a machine that fails to start: back at the jaw, everything in place'); await go(p, 'cone'); ok(await sta(p) === 'cone', 'and the others still open'); await p.context().close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
