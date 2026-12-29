// Plays the cone (0–2) and the impact crusher (3–5) at random for 75 s each and prints every error with its place. node test/sta_monkey_test.js size,bare,seed …
const { chromium } = require('playwright'), fs = require('fs'), load = require(process.cwd()+'/test/load'), { Career } = load(load.all());
(async () => { const b = await chromium.launch(), html = fs.readFileSync('index.html', 'utf8');
for (const Z of process.argv.slice(2)) { const [z, bare, seed] = Z.split(',').map(Number);
 const s = Career.newGame('M'); s.money = 19e9; s.day = 5; s.stats.days = 4; s.seed = 5 + seed; s.tut = { coachOffice: 1, coachShift: 1 }; Career.buyTier(s, 4, true); s.up.sikt = s.up.kjegle = true; s.up.cone = z; if (bare) s.up.kit = { cone: { breaker: false, auto: false, vfd: false, hydro: false, guard: false } };
 for (const k of ['f3263', 'f63120', 'spreng']) s.stock[k] = 9000; s.at = 'cone'; s.lastSeen = Date.now(); s.sta = { set: {}, seen: { cone: 1 } };
 const c = await b.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, deviceScaleFactor: 1 }); await c.addInitScript(v => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_beta', '1'); localStorage.setItem('rc_save_v5', v); window.RC_NOTOUR = 1; localStorage.setItem('rc_look', 'new'); }, JSON.stringify(s));
 const p = await c.newPage(), er = new Set(); p.on('pageerror', e => er.add(e.stack.slice(0, 500))); p.on('console', async m => { if (m.type() === 'error') { const a = m.args()[0]; let t = m.text(); try { t = await a.evaluate(e => e && e.stack || String(e)); } catch (e) {} if (!/ERR_FAILED|Failed to load/.test(t)) er.add(t.slice(0, 700)); } });
 await p.route('**/*', r => r.request().url().startsWith('http://localhost/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
 await p.goto('http://localhost/'); await p.waitForSelector('#bCont'); await p.evaluate(() => bCont.click()); await p.waitForTimeout(2000); await p.evaluate(() => { for (const i of ['lookOk', 'newsOk', 'adCardOk']) { const e = document.getElementById(i); if (e) e.click(); } bShift.click(); });
 await p.waitForFunction(() => window.__rcSta && __rcSta() && __rcSta().sim && !__rcSta().busy, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); await p.evaluate(() => { const h = document.getElementById('stHelpOk'); if (h) h.click(); });
 let r = seed * 7 + 1; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, t0 = Date.now(), cnt = {};
 while (Date.now() - t0 < 75000) { const a = R(); try {
  if (a < .3) { const q = await p.$$('#stTools button, #stMore button, #stG button, #bView, #bSpd, #stMoreB'); const e = q[R() * q.length | 0]; if (e) await e.evaluate(e => e.click()); }
  else if (a < .4) await p.evaluate(k => { const m = __rcSta().sim; m.cause && m.cause(k); }, ['slab', 'steel', 'trip', 'worn'][R() * 4 | 0]);
  else if (a < .45) await p.evaluate(k => { __rcSta().sim.set.tph = k * 900; }, R());
  else if (a < .5) await p.mouse.wheel(0, (R() - .5) * 900);
  else { const g = await p.evaluate(u => { const S = __rcSta(), m = S.sim, L = [...(m.rocks || []), ...(m.hop || [])], b = L[u * L.length | 0], C = S.C, r = cv.getBoundingClientRect(); return b && C ? [(b.x * C.Z + C.ox) * r.width / 720 + r.left, (b.y * C.Z + C.oy) * r.width / 720 + r.top] : null; }, R()); const x = g ? g[0] : 60 + R() * 280, y = g ? g[1] : 200 + R() * 400; if (x > 5 && x < 370 && y > 100 && y < 700) { await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(200 + R() * 700); await p.mouse.move(x + (R() - .5) * 120, y - R() * 160, { steps: 4 }); await p.waitForTimeout(150); await p.mouse.up(); } } } catch (e) { cnt[e.message.slice(0, 60)] = 1; }
  await p.waitForTimeout(120); }
 console.log('==', Z, await p.evaluate(() => { const S = __rcSta && __rcSta(); return S && S.sim ? [S.id, S.sim.isPlant || '', S.sim.time | 0].join(' ') : 'gone'; }).catch(() => '?'), er.size, 'errors', Object.keys(cnt).join('|')); for (const e of er) console.log(e); await c.close(); }
await b.close(); })();
