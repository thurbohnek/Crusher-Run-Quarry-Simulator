// Phone/tablet layout: runs an overflow detector over every screen (title, new company, all office tabs, order
// detail, settings, handbook, shift HUD, pause, report, bankruptcy/rescue, guided tour) at 360×800 and 800×1280
// (plus the HUD at 320×568), with a 28-character company name and nine-figure money.
// Fails on: content wider than its box, elements outside the board, buttons covered by something else,
// the HUD's "Delivered today" column squeezed by a long state chip, the Show all / Overtime pills with a
// touch target under 40 px, office tabs under 40 px, the tour's highlight frame running off the board.
// node test/qa_layout.js        (needs rock-crusher.html: node build.js; screenshots of failures in shots/qa_layout_*.png)
const { chromium } = require('playwright'); const fs = require('fs');
const L = require('./load')(['util.js', 'phys.js', 'rocks.js', 'machine.js', 'sim.js', 'career.js']);
const { Career } = L;
fs.mkdirSync('shots', { recursive: true });
const HTML = fs.readFileSync(process.env.HTML || 'rock-crusher.html', 'utf8');   // HTML=<file> to test another build
const LONG = 'Northern Granite & Gravel Co';   // 28 characters = the name field's maxlength

function busy() {
  const s = Career.newGame(LONG); s.seed = 7; s.day = 30; s.tier = 2; s.up.sikt = true; s.up.kjegle = true; s.css = 110; s.prodAvg = 900; s.stats.days = 29; s.stats.totalT = 30000;
  s.hist = Array.from({ length: 14 }, (_, i) => ({ day: 16 + i, t: 900 + i * 30, net: 40000 - i * 9000, money: 500000 })); s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0]; s.lastCss = 110;
  s.money = 1234567890; s.loan = 987654321; s.lastSeen = Date.now();
  s.tut = { coachOffice: 1, coachShift: 1 }; s.goals.done = { shift1: 1, order1: 1, deliver1: 1, week: 1, tier1: 1, sikt: 1, t5000: 1, tier2: 1, kjegle: 1 };
  s.stock = { f032: 12345.6, f3263: 23456, f63120: 3456 };
  s.tender = { id: 30313, cust: 'County Highways Department', job: 'road widening on the coast road', key: 'f032', t: 4000, base: 170, days: 10, closes: 30, bid: null };
  s.frames = [{ cust: 'Baker & Sons Builders', key: 'f032', tw: 400, price: 160, week: 2, weeks: 4, done: 1 }];
  s.offers = [{ id: 1, cust: 'Baker & Sons Builders', job: 'Frame agreement: 400 t every week for 4 weeks', key: 'f032', t: 1600, price: 160, days: 20, made: 0, frameOf: { tw: 400, weeks: 4 } },
    { id: 2, cust: 'City Asphalt Works International', job: 'aggregate for asphalt on the motorway', key: 'f3263', t: 600, price: 220, days: 5, made: 0, fi: 20, need: 1 }];
  s.contracts = [1, 2, 3, 4].map(i => ({ id: 100 + i, cust: 'Longname Construction Group ' + i, job: 'sub-base for the new industrial estate', key: 'f032', t: 12000, made: 3456.7, price: 199, due: 34 + i, fi: i === 2 ? 18 : 0 }));
  return s;
}
function bust() { const s = busy(); s.money = -26000000; s.over = true; s.neg = 5; s.up.breaker = 1; s.up.magnet = true; s.contracts = []; return s; }

// in the page: overflow / off-board / covered-button detector over the visible elements
function detect() {
  const wrap = document.getElementById('wrap'), W = wrap.getBoundingClientRect(), out = [];
  const vis = (el) => { if (!el.getClientRects().length) return false; for (let p = el; p && p !== wrap; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === 'hidden' || +c.opacity === 0) return false; } return true; };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '') + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"';
  const inScroller = (el, ax) => { for (let p = el.parentElement; p && p !== wrap; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p)[ax])) return true; return false; };
  const els = [...wrap.querySelectorAll('*')].filter(el => !(el instanceof SVGElement) && el.tagName !== 'CANVAS' && vis(el));
  for (const el of els) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || cs.display === 'inline') continue;
    if (!/auto|scroll/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis' && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) out.push('overflowX ' + name(el) + ' ' + el.scrollWidth + '>' + el.clientWidth);
    if ((r.left < W.left - 1 || r.right > W.right + 1) && !inScroller(el, 'overflowX')) out.push('off the board (x) ' + name(el));
    if ((r.top < W.top - 1 || r.bottom > W.bottom + 1) && !inScroller(el, 'overflowY') && !el.closest('.finroll')) out.push('off the board (y) ' + name(el));
  }
  const layer = document.getElementById('adCard') || (!document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach')) || (!document.getElementById('ovMain').classList.contains('hidden') && document.getElementById('ovMain')) || wrap;
  const sticky = (el) => { for (let p = el; p && p !== wrap; p = p.parentElement) if (getComputedStyle(p).position === 'sticky') return p; return null; };
  for (const el of els.filter(e => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && layer.contains(e))) {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let clipped = cx < W.left || cx > W.right || cy < W.top || cy > W.bottom;
    for (let p = el.parentElement; p && p !== wrap && !clipped; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll|hidden/.test(c.overflowX + c.overflowY)) { const q = p.getBoundingClientRect(); if (cx < q.left || cx > q.right || cy < q.top || cy > q.bottom) clipped = true; } }
    if (clipped) continue;
    const top = document.elementFromPoint(cx, cy); if (!top || el.contains(top) || top.contains(el)) continue;
    const st = sticky(top); if (st && !st.contains(el)) continue;   // the sticky tab bar / Start shift bar over scrolled content
    if (top.id === 'toast' || top.closest('#toast')) continue;     // a toast is tap-to-dismiss and goes by itself
    out.push('covered ' + name(el) + ' by ' + name(top));
  }
  return out;
}

(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
  let shotN = 0;
  async function page(vw, vh, save, tour) {
    const ctx = await b.newContext({ viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(([sv, tour]) => { try { localStorage.setItem('rc_kit.dev', '1'); if (!sessionStorage.getItem('seeded')) { if (sv) localStorage.setItem('rc_save_v5', sv); else localStorage.removeItem('rc_save_v5'); sessionStorage.setItem('seeded', '1'); } } catch (e) {} if (!tour) window.RC_NOTOUR = 1; }, [save ? JSON.stringify(save) : '', !!tour]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('http://test.local/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    p.tag = vw + 'x' + vh; return p;
  }
  async function scan(p, what) {
    await p.waitForTimeout(200); const all = [];
    for (const end of [0, 1]) {
      const scrolls = await p.evaluate((end) => { const o = document.getElementById('ovMain'); if (o.classList.contains('hidden')) return false; o.scrollTop = end ? 1e6 : 0; return o.scrollHeight > o.clientHeight + 4; }, end);
      await p.waitForTimeout(80); for (const x of await p.evaluate(detect)) if (!all.includes(x)) all.push(x);
      if (!scrolls) break;
    }
    if (!ok(!all.length, `${p.tag} ${what}: layout ok` + (all.length ? '\n       ' + all.join('\n       ') : ''))) await p.screenshot({ path: `shots/qa_layout_${++shotN}.png` });
  }

  for (const [vw, vh] of [[360, 800], [800, 1280]]) {
    // title, new company, settings and handbook from the title
    { const p = await page(vw, vh, busy()); await scan(p, 'title (long name on Continue)');
      await p.click('#bNew'); await scan(p, 'new company'); await p.click('#bBack');
      await p.click('#bSet'); await scan(p, 'settings'); await p.click('#bSetBk');
      await p.click('#bBook'); await scan(p, 'handbook');
      await p.click('#bBk'); await p.click('#bCont'); await p.waitForTimeout(400); if (await p.$('#adCardOk')) await p.click('#adCardOk');
      for (const t of ['overview', 'orders', 'workshop', 'equipment', 'bank', 'hb', 'set']) {
        await p.click(`[data-t="${t}"]`); await scan(p, 'office tab ' + t);
        if (t === 'overview') { const hs = await p.$$eval('.tabs button', bs => bs.map(x => x.getBoundingClientRect().height)); ok(Math.min(...hs) >= 39.5, `${p.tag} office tabs are at least 40 px tall (${Math.min(...hs).toFixed(1)})`); }
      }
      await p.click('[data-t="orders"]'); await p.click('[data-od="101"]'); await scan(p, 'order detail');
      await p.click('[data-t="overview"]'); await p.click('#bShift'); await p.waitForTimeout(1200); await scan(p, 'shift HUD');
      // the two pills under the HUD: their touch target reaches 40 px (an invisible margin), without overlapping each other
      await p.evaluate(() => { document.getElementById('bOT').classList.remove('hidden'); document.getElementById('goal').classList.add('hidden'); });   // as on overtime (the goal card is hidden then)
      const hit = await p.evaluate(() => { const res = {}; for (const id of ['bView', 'bOT']) { const el = document.getElementById(id), r = el.getBoundingClientRect(), x = r.left + r.width / 2; let top = r.top, bot = r.bottom;
        while (top > r.top - 30 && el.contains(document.elementFromPoint(x, top - 1))) top--; while (bot < r.bottom + 30 && el.contains(document.elementFromPoint(x, bot + 1))) bot++; res[id] = { h: bot - top, top, bot }; } return res; });
      ok(hit.bView.h >= 39 && hit.bOT.h >= 39 && hit.bView.bot <= hit.bOT.top + 1, `${p.tag} Show all / Overtime touch targets ≥ 40 px and apart: ${JSON.stringify(hit)}`);
      await p.evaluate(() => document.getElementById('bOT').classList.add('hidden'));
      await p.click('#bPause'); await scan(p, 'pause menu');
      await p.click('#bEnd'); await p.click('#bEnd'); await p.waitForTimeout(700); await scan(p, 'shift report');
      ok(!p.errs.length, `${p.tag} no page errors ${p.errs.join(' | ')}`); await p.context().close(); }
    // bankruptcy and the rescue offer
    { const p = await page(vw, vh, bust()); await scan(p, 'title (bankrupt)'); await p.click('#bResc'); await scan(p, 'rescue offer'); await p.context().close(); }
    // guided tour on a new company: the highlight frame stays on the board
    { const p = await page(vw, vh, null, true); await p.click('#bNew'); await p.fill('#iName', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWW'); await p.click('#bGo'); await p.waitForTimeout(900);
      for (let i = 0; i < 16 && (await p.$('#coach:not(.hidden)')); i++) { await scan(p, 'guided tour step ' + (i + 1)); await p.click('#coachNext'); await p.waitForTimeout(450); if (!(await p.$('#coach:not(.hidden)'))) await p.waitForTimeout(1600); }
      ok(!p.errs.length, `${p.tag} tour: no page errors ${p.errs.join(' | ')}`); await p.context().close(); }
  }
  // HUD worst case: long weather line, long state chip (Overload relay ⏩), four-digit tonnes: "Delivered today" keeps its room
  for (const [vw, vh] of [[320, 568], [360, 800], [800, 1280]]) {
    const s = Career.newGame('Rockside Ltd'); s.tut = { coachOffice: 1, coachShift: 1 }; s.tier = 3; s.lastSeen = Date.now();
    const p = await page(vw, vh, s); await p.click('#bCont'); await p.waitForTimeout(300); await p.click('#bShift'); await p.waitForTimeout(800);
    await p.evaluate(() => { const s = window.__rcSim(); window.__hold = setInterval(() => { s.m.state = 'trip'; s.m.timer = 50; s.D.tonnes = 4321.5; }, 20); document.getElementById('hDate').textContent = 'Wed 22 Dec · overcast −12 °C'; });
    await p.waitForFunction(() => /Overload relay/.test(document.getElementById('hState').textContent), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const R = (id) => document.getElementById(id).getBoundingClientRect(); const H = R('hud'), lab = document.querySelector('#hud .blk:nth-child(2) .lab'), ton = R('hTon'), chip = R('hState'), kr = R('hKr'), view = R('bView');
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      return { chip: document.getElementById('hState').textContent, tonW: ton.width, tonSW: document.getElementById('hTon').scrollWidth, labLines: Math.round(lab.getBoundingClientRect().height / parseFloat(getComputedStyle(lab).lineHeight || 12)), tonHitsValue: hit(ton, chip) || hit(ton, kr), hudBottom: H.bottom, viewTop: view.top, krOverflow: document.getElementById('hKr').scrollWidth - document.getElementById('hKr').clientWidth }; });
    ok(/Overload relay/.test(r.chip) && r.tonSW <= r.tonW + 1 && !r.tonHitsValue && r.hudBottom <= r.viewTop + 1 && r.krOverflow <= 1, `${vw}x${vh} HUD with a long chip: tonnes readable, nothing overlaps, Show all below the HUD ${JSON.stringify(r)}`)
      || await p.screenshot({ path: `shots/qa_layout_hud_${vw}.png` });
    await p.context().close();
  }
  // title screen with the widest possible name (28 × W) and a name with markup: the Continue / rescue button stays on the screen
  // and shows the name as typed
  for (const [vw, vh] of [[320, 568], [360, 800]]) for (const nm of ['WWWWWWWWWWWWWWWWWWWWWWWWWWWW', '<b>Rock</b> & Co']) for (const over of [false, true]) {
    const s = Career.newGame(nm); s.tut = { coachOffice: 1, coachShift: 1 }; s.day = 888; s.stats.days = 887; s.over = over; s.lastSeen = Date.now();
    const p = await page(vw, vh, s); await scan(p, `title, ${over ? 'bankrupt' : 'continue'}, name ${nm}`);
    const t = await p.$eval(over ? '#bResc' : '#bCont', e => e.textContent); ok(t.includes(nm), `${p.tag} title button shows the name as typed: ${t}`);
    await p.context().close();
  }
  await b.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
