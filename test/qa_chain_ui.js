// QA: the chain and hoist in the browser on a phone (360×800 touch, and a small 320×568 one).
// node build.js && node test/qa_chain_ui.js
// Tap Chain, tap a block in the mouth of the stopped crusher: it is lifted clear and hangs (in view, under the
// panel); the card with Drop it / Set aside appears (≥ 40 px targets, inside the board, clear of the tool bar).
// Start while it hangs: the jaw runs, and Drop it lets the block fall from where it hangs into the running plant,
// nothing counted. Lift it again, Set aside: gone, counted once. A third lift, then End shift now: the hanging block
// is set aside once. No console errors. (A block jammed between the plates that the hoist cannot free is taken
// off the chain with a message: covered in qa_chain.js.)
const { chromium } = require('playwright');
const path = require('path');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
const URL = 'file://' + path.resolve(__dirname, '..', 'rock-crusher.html') + '?nointro';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const br = await chromium.launch();
  for (const [vw, vh] of [[360, 800], [320, 568]]) {
    const tag = vw + '×' + vh + ':';
    const s = Career.newGame('QA Co'); s.seed = 11; s.day = 150; s.tier = 1; s.css = 110; s.up.loader = 1; s.up.lights = true;
    s.tut = { coachOffice: 1, coachShift: 1 }; s.money = 3e6; s.stats.days = 20; s.hist = [{ day: 149, t: 300, net: 1000, money: 3e6 }]; s.autoFeed = false;
    const ctx = await br.newContext({ viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript((sv) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rc_save_v5', sv); sessionStorage.setItem('seeded', '1'); } } catch (e) {} window.RC_NOTOUR = 1; }, JSON.stringify(s));
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|net::/.test(m.text())) errs.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.goto(URL); await p.waitForTimeout(1000);
    await p.click('#bCont'); await p.waitForTimeout(400);
    if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await p.click('#bShift'); await p.waitForTimeout(1500);
    const toasts = []; await p.exposeFunction('__toastSeen', (t) => toasts.push(t));
    await p.evaluate(() => { const el = document.getElementById('toast'); new MutationObserver(() => window.__toastSeen(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
    const sim = (fn, a) => p.evaluate(fn, a);
    if (await sim(() => window.__rcSim().m.state) === 'run') await p.tap('#tMotor');
    await p.waitForTimeout(200);
    await sim(() => { window.__rcSim().m.w = 0; });   // the flywheel has run down
    ok(await sim(() => window.__rcSim().m.state) === 'stop', tag + ' crusher stopped');
    await p.tap('#tLift'); await p.waitForTimeout(150);
    // a block in the mouth, tapped where it lies on the screen
    const place = (mm, x, y) => sim(([mm, x, y]) => { const S = window.__rcSim(), G = Machine.G; const b = S.addRock(Rocks.genBlockPoly(mm / 2 / S.mmpx, MATS.gneis, S.rng, 0), x ?? (G.FX + 300) / 2, y ?? G.TOP + 30, 0, MATS.gneis); window.__b = b; return b.id; }, [mm, x, y]);
    const tapBlock = async () => { const q = await sim(() => { const S = window.__rcSim(), b = window.__b, c = Render.camFor(S), r = document.getElementById('cv').getBoundingClientRect(); const x = r.left + (c.ox + b.x * c.Z) / 720 * r.width, y = r.top + (c.oy + (b.y - b.rock.rad * 0.3) * c.Z) / 720 * r.width; const el = document.elementFromPoint(x, y); return { x, y, on: el && el.id }; }); if (process.env.DBG) console.log(JSON.stringify(q)); await p.touchscreen.tap(q.x, q.y); };
    const waitHang = async () => { for (let i = 0; i < 60; i++) { if (await p.isVisible('#hoist')) return true; await p.waitForTimeout(250); } return false; };
    const state = () => sim(() => { const S = window.__rcSim(), b = window.__b; return { lift: S.lift ? S.lift.ph : null, inPlant: S.rocks.includes(b), rejectT: S.D.rejectT, scrap: S.D.scrap, y: b.y, v: Math.hypot(b.vx, b.vy) * S.mmpx, run: S.m.state }; });

    await place(500); await tapBlock();
    ok(await sim(() => !!window.__rcSim().lift), tag + ' the chain is hooked on');
    ok(!(await p.isVisible('#hoist')), tag + ' no choice yet while the block is coming up');
    ok(await waitHang(), tag + ' the block hangs: the Drop it / Set aside card appears');
    // in sight: the block and the hook below the panel at the top; the card inside the board and clear of the tool bar
    const geo = await sim(() => { const S = window.__rcSim(), L = S.lift, b = L.b, c = Render.camFor(S), r = document.getElementById('cv').getBoundingClientRect(), k = r.width / 720;
      const sy = (wy) => r.top + (c.oy + wy * c.Z) * k, e = S.liftExt(b), R = (id) => { const q = document.getElementById(id).getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, h: q.height, w: q.width, sw: document.getElementById(id).scrollWidth, cw: document.getElementById(id).clientWidth }; };
      return { hook: sy(L.ay), blockTop: sy(b.y + e.hi), blockBot: sy(b.y + e.lo), hud: R('hud').b, tools: R('tools').t, board: R('wrap'), card: R('hoist'), lo: R('bLower'), as: R('bAside'), lab: document.getElementById('hoistLab').textContent }; });
    ok(geo.hook > geo.hud && geo.blockBot < geo.card.t, tag + ` the hook and block are in view between the panel and the card (hook ${geo.hook.toFixed(0)}, panel ${geo.hud.toFixed(0)}, block to ${geo.blockBot.toFixed(0)}, card ${geo.card.t.toFixed(0)})`);
    ok(geo.lo.h >= 40 && geo.as.h >= 40 && geo.lo.w >= 40 && geo.as.w >= 40, tag + ` buttons are big enough to tap (${geo.lo.w.toFixed(0)}×${geo.lo.h.toFixed(0)}, ${geo.as.w.toFixed(0)}×${geo.as.h.toFixed(0)})`);
    ok(geo.card.l >= geo.board.l && geo.card.r <= geo.board.r && geo.card.b <= geo.tools + 1 && geo.lo.r <= geo.as.l, tag + ' the card sits inside the board, above the tool bar, buttons side by side');
    ok(geo.lo.sw <= geo.lo.cw + 1 && geo.as.sw <= geo.as.cw + 1, tag + ' button labels fit');
    ok(/Block on the hoist · \d/.test(geo.lab), tag + ' card label: ' + geo.lab);
    await p.waitForTimeout(4000);
    let st = await state();
    ok(st.lift === 'hang' && st.inPlant && st.rejectT === 0, tag + ' still hanging after a few seconds, nothing counted');
    // the crusher started while it hangs, then Drop it: the hook opens and the block falls into the running plant
    await p.tap('#tMotor'); await p.waitForTimeout(300);
    ok((await state()).run === 'run', tag + ' Start with the block hanging clear: the jaw runs');
    ok((await p.textContent('#bLower')).trim() === 'Drop it', tag + ' the button reads "Drop it"');
    const yHang = (await state()).y;
    await p.tap('#bLower'); await p.waitForTimeout(200);
    st = await state();
    ok(!(await p.isVisible('#hoist')) && !st.lift, tag + ' Drop it while the jaw runs: the card goes and the hook opens');
    await p.waitForTimeout(1500); st = await state();
    ok(st.rejectT === 0 && (!st.inPlant || st.y > yHang + 20), tag + ` the block fell back into the plant, nothing counted (from ${yHang.toFixed(0)} to ${st.y.toFixed(0)})`);
    await p.tap('#tMotor'); await p.waitForTimeout(200); await sim(() => { window.__rcSim().m.w = 0; });
    ok((await state()).run === 'stop', tag + ' stopped again');
    // the dropped block (it may still be falling on a slow machine) must not lie on or over the next one
    await sim(() => { const S = window.__rcSim(), G = Machine.G; for (const o of S.rocks.slice()) if (o.x < G.FX + 60 && o.y > G.TOP - 1200) S.removeRock(o); });
    await place(500);
    // a new block in the mouth, Set aside
    // (a random block may wedge itself fast; the game then lets go of the chain with a message, as it should: try another one)
    let up = false;
    for (let n = 0; n < 5 && !up; n++) {
      if (n) { await sim(() => { const S = window.__rcSim(); if (S.rocks.includes(window.__b)) S.removeRock(window.__b); }); await place(500); if (!await p.$eval('#tLift', e => e.classList.contains('on'))) await p.tap('#tLift'); }
      await p.waitForTimeout(500); await tapBlock(); up = await waitHang();
    }
    ok(up, tag + ' the next block hangs');
    const kg = await sim(() => window.__b.rock.mass * window.__rcSim().TLm / 1000);
    await p.tap('#bAside'); await p.waitForTimeout(300);
    st = await state();
    ok(!st.inPlant && !st.lift && Math.abs(st.rejectT - kg) < 1e-9 && !(await p.isVisible('#hoist')), tag + ` Set aside: the block is gone and counted once (${st.rejectT.toFixed(3)} t)`);
    await p.tap('#bAside', { force: true, timeout: 500 }).catch(() => {}); await p.waitForTimeout(300);
    ok(Math.abs((await state()).rejectT - kg) < 1e-9, tag + ' a second tap counts nothing more');
    // a third block hanging when the shift is ended from the pause menu
    if (vw === 360) {
      await place(450, 680, 60); await p.waitForTimeout(1500);   // this one from the feeder pan (panned out from under the gauges)
      await sim(() => Render.panBy(window.__rcSim(), -200, 0)); await tapBlock();
      ok(await waitHang(), tag + ' a third block hangs' + (await p.isVisible('#hoist') ? '' : ': ' + toasts.slice(-3).join(' | ') + JSON.stringify(await state())));
      const kg3 = await sim(() => window.__b.rock.mass * window.__rcSim().TLm / 1000);
      await p.click('#bPause'); await p.waitForTimeout(200);
      await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(800);
      const end = await sim(() => { const S = window.__rcSim(); return { lift: !!S.lift, rejectT: S.D.rejectT, inPlant: S.rocks.includes(window.__b), card: !document.getElementById('hoist').classList.contains('hidden') }; });
      ok(!end.lift && !end.inPlant && Math.abs(end.rejectT - kg - kg3) < 1e-9 && !end.card, tag + ` End shift with a block on the hook: set aside once (${end.rejectT.toFixed(3)} t), card gone`);
      ok(/Shift report|report|Day/i.test(await p.$eval('#ovMain', e => e.textContent).catch(() => '')), tag + ' the shift report shows');
    }
    ok(!errs.length, tag + ' no console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
    await ctx.close();
  }
  await br.close();
  console.log(fails ? fails + ' FAILED' : 'all ok');
  process.exit(fails ? 1 : 0);
})();
