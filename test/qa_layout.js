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

// in the page: text under the minimum size and buttons under 40 px on the current screen
function sizes() {
  const wrap = document.getElementById('wrap'), out = [];
  const vis = (el) => { if (!el.getClientRects().length) return false; for (let p = el; p && p !== wrap; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === 'hidden' || +c.opacity === 0) return false; } return true; };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '') + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '"';
  const layer = document.getElementById('adCard') || (!document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach')) || (!document.getElementById('ovMain').classList.contains('hidden') && document.getElementById('ovMain')) || wrap;
  for (const el of wrap.querySelectorAll('*')) {
    if (el instanceof SVGElement || el.closest('svg') || el.tagName === 'CANVAS' || !layer.contains(el)) continue;
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const body = el.matches('p, li, .card .d, .goalc .how, .toast, .msi, .msi b');
    const min = el.matches('.tb .auto') ? 9 : body ? 11 : 10;
    if (fs < min - 0.05) out.push(`text ${fs.toFixed(1)} px < ${min} ` + name(el));
  }
  for (const el of wrap.querySelectorAll('button')) {
    if (!vis(el) || !layer.contains(el) || el.id === 'bView' || el.id === 'bOT') continue;   // the two pills: their 40-px hit area is checked separately
    const h = el.getBoundingClientRect().height; if (h < 39.5) out.push(`button ${h.toFixed(1)} px tall ` + name(el));
  }
  return out;
}

(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; return c; };
  let shotN = 0;
  async function page(vw, vh, save, tour) {
    const ctx = await b.newContext({ reducedMotion: 'reduce', viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(([sv, tour]) => { try { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_look_card', '1'); if (!sessionStorage.getItem('seeded')) { if (sv) localStorage.setItem('rc_save_v5', sv); else localStorage.removeItem('rc_save_v5'); sessionStorage.setItem('seeded', '1'); } } catch (e) {} if (!tour) window.RC_NOTOUR = 1; }, [save ? JSON.stringify(save) : '', !!tour]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.route('http://test.local/', r => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('http://test.local/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    p.tag = vw + 'x' + vh; p.sizes = (vw === 360 && vh === 800) || (vw === 800 && vh === 1280); return p;
  }
  async function scan(p, what) {
    await p.waitForTimeout(200); const all = [];
    for (const end of [0, 1]) {
      const scrolls = await p.evaluate((end) => { const o = document.getElementById('ovMain'); if (o.classList.contains('hidden')) return false; o.scrollTop = end ? 1e6 : 0; return o.scrollHeight > o.clientHeight + 4; }, end);
      await p.waitForTimeout(80); for (const x of await p.evaluate(detect)) if (!all.includes(x)) all.push(x);
      if (!scrolls) break;
    }
    if (!ok(!all.length, `${p.tag} ${what}: layout ok` + (all.length ? '\n       ' + all.join('\n       ') : ''))) await p.screenshot({ path: `shots/qa_layout_${++shotN}.png` });
    if (p.sizes) { const sz = []; for (const end of [0, 1]) { await p.evaluate((end) => { const o = document.getElementById('ovMain'); if (!o.classList.contains('hidden')) o.scrollTop = end ? 1e6 : 0; }, end); await p.waitForTimeout(60); for (const x of await p.evaluate(sizes)) if (!sz.includes(x)) sz.push(x); }
      ok(!sz.length, `${p.tag} ${what}: text ≥ 10 px (body ≥ 11), buttons ≥ 40 px` + (sz.length ? '\n       ' + sz.join('\n       ') : '')); }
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
      { const d = await p.evaluate(() => ({ p: (document.getElementById('pDate') || {}).textContent || '', h: document.getElementById('hDate').textContent }));
        ok(/^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day \d+ \w+ \d{4} · .*-?\d+ °C$/.test(d.p) && d.p.toLowerCase().includes(d.h.split(' · ')[1].split(' ')[0]), `${p.tag} pause menu shows the full date and weather: "${d.p}" (HUD "${d.h}")`); }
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
  // tool bar with the longest sub-labels, a long goal, a three-line toast, the hydraulic CSS buttons and the feeder
  // slider (the biggest gauge stack): sub-labels fit, text sizes hold, the gauges stay clear of the HUD, the pills,
  // the goal card, the tool bar and the toast, and the feeder panel does not reach over the jaw
  for (const [vw, vh] of [[320, 568], [360, 800], [800, 1280], [1280, 800]]) for (const big of [false, true]) {
    const s = busy(); s.tut = { coachOffice: 1, coachShift: 1 }; if (big) { s.up.hydro = true; s.up.vfd = true; s.up.breaker = 1; }
    const p = await page(vw, vh, s); await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await p.click('[data-t="overview"]'); await p.click('#bShift'); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => {
      const res = { bad: [] }, $ = (id) => document.getElementById(id), R = (el) => el.getBoundingClientRect();
      document.getElementById('goal').classList.remove('hidden');
      const t = $('toast'); t.textContent = 'The motor overload relay tripped. The crusher is stopped and locked out. Lift or pry the block free, or open the jaw setting (Clear).'; t.classList.add('show');
      const W = R($('wrap')), u = W.width / 720, hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const toolsH0 = R($('tools')).height;
      for (const [id, txt] of [['tHamSub', 'hold & release'], ['tFeedSub', 'remove shims'], ['tMotorSub', 'toggle · 40 min'], ['tMotorSub', 'overload relay'], ['tFeedSub', 'open setting'], ['tMotorSub', 'hydraulics'], ['tFeedName', 'Clear'], ['tMotorName', 'Replacing']]) {
        $(id).textContent = txt; const el = $(id), tb = el.closest('.tb'), a = R(el), bx = R(tb), fs = parseFloat(getComputedStyle(el).fontSize);
        if (tb.scrollWidth > tb.clientWidth + 1 || a.left < bx.left - 0.5 || a.right > bx.right + 0.5 || a.bottom > bx.bottom + 0.5) res.bad.push(`"${txt}" does not fit its tool button`);
        if (fs < 10) res.bad.push(`"${txt}" ${fs} px`);
      }
      res.toolsGrow = R($('tools')).height - toolsH0;
      const auto = parseFloat(getComputedStyle($('tAutoSub')).fontSize); if (auto < 9) res.bad.push('AUTO ' + auto + ' px');
      $('hoist').classList.remove('hidden');   // the hoist card (a block on the chain) floats above the tool bar
      const G = R($('gauges')), parts = [['HUD', $('hud')], ['Show all', $('bView')], ['goal card', $('goal')], ['tool bar', $('tools')], ['toast', t], ['hoist card', $('hoist')]];
      for (const [n, el] of parts) if (hit(G, R(el)) && !(n === 'toast' && W.width < 330)) res.bad.push('gauges overlap the ' + n);   // 320 px: a three-line toast may touch the panel, the buttons stay free (below)
      $('hoist').classList.add('hidden');
      for (const id of ['fMinus', 'fPlus', 'cMinus', 'cPlus']) { const el = $(id); if (!el.getClientRects().length) continue; const a = R(el), top = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2); if (!el.contains(top)) res.bad.push(id + ' covered by ' + (top && (top.id || top.className))); }
      res.left = Math.round((R(document.querySelector('.gcol')).left - W.left) / u);   // left edge of the gauge column, board units
      res.fLv = getComputedStyle($('fLv')).display; res.fLab = $('fLab').textContent;
      t.classList.remove('show'); return res;
    });
    // the fixed jaw plate starts at x ≈ 425–470 board units (by size of crusher); with the slider the feeder panel used to reach ~360
    const minLeft = vw === 320 ? 415 : 430;
    ok(!r.bad.length && r.toolsGrow <= 1 && r.left >= minLeft && (!big || (r.fLv === 'none' && /Feeder · \d+%/.test(r.fLab))), `${vw}x${vh}${big ? ' hydraulic + feeder slider' : ''}: tool labels fit, gauges clear of HUD/pills/goal/tools/toast, gauge column from x ${r.left} ${JSON.stringify(r)}`)
      || await p.screenshot({ path: `shots/qa_layout_gauges_${vw}${big ? 'b' : ''}.png` });
    ok(!p.errs.length, `${p.tag} no page errors ${p.errs.join(' | ')}`); await p.context().close();
  }
  // the gauges sit on the crusher's frame at the start view of every crusher (PE-400 … PE-1200), with and without the
  // frequency converter (slider) and the hydraulic setting (PE-600 and up): inside the frame, clear of the name decal, the
  // type plate and the control box (Render.plateRects), and the same size on the screen when the player zooms in or out
  for (const [vw, vh] of (process.env.QA_VP ? [process.env.QA_VP.split('x').map(Number)] : [[360, 800], [320, 568], [412, 915], [800, 1280], [1280, 800]])) for (const tier of (process.env.QA_TIER ? [+process.env.QA_TIER] : [0, 1, 2, 3, 4])) for (const big of [false, true]) {
    const s = Career.newGame(LONG); s.tut = { coachOffice: 1, coachShift: 1 }; s.tier = tier; s.lastSeen = Date.now(); s.cos = Object.assign(s.cos || {}, { decal: true, decalOn: true });
    if (big) { s.up.vfd = true; if (tier >= 1) s.up.hydro = true; }
    const p = await page(vw, vh, s); await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk');
    await p.click('[data-t="overview"]'); await p.click('#bShift'); await p.waitForTimeout(900);
    const r = await p.evaluate(async () => {
      const sim = window.__rcSim(), c = Render.camFor(sim), W = document.getElementById('wrap').getBoundingClientRect(), u = W.width / 720, bad = [];
      const panels = () => [...document.querySelectorAll('#gauges .gauge')].filter(e => e.getClientRects().length).map(e => { const b = e.getBoundingClientRect(); return { x0: (b.left - W.left) / u, y0: (b.top - W.top) / u, x1: (b.right - W.left) / u, y1: (b.bottom - W.top) / u, w: b.width, h: b.height }; });
      const scr = (q) => ({ x0: c.ox + q.x0 * c.Z, y0: c.oy + q.y0 * c.Z, x1: Math.min(720, c.ox + q.x1 * c.Z), y1: c.oy + q.y1 * c.Z });
      const hit = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0;
      const P = Render.plateRects(sim), F = scr(P.frame), G = panels();
      for (const [n, q] of [['name decal', P.decal], ['type plate', P.plate], ['control box', P.box]]) { const a = scr(q);
        if (a.x0 < F.x0 || a.x1 > F.x1 || a.y0 < F.y0 || a.y1 > F.y1) bad.push(n + ' off the frame');
        G.forEach((g, i) => { if (hit(g, a)) bad.push(`panel ${i} covers the ${n}`); }); }
      // (below the frame there are only its feet: with every slider the column may reach a little past it on the smaller ones)
      G.forEach((g, i) => { if (g.x0 < F.x0 + 1 || g.x1 > F.x1 - 1 || g.y0 < F.y0 + 1 || g.y1 > F.y1 + 90) bad.push(`panel ${i} not on the frame ${JSON.stringify([g.x0, g.y0, g.x1, g.y1].map(Math.round))} frame ${JSON.stringify([F.x0, F.y0, F.x1, F.y1].map(Math.round))}`); });
      // zoom in and out: the panels keep their size and place on the screen
      const sizes = [];
      for (const f of [1.7, 0.55]) { Render.resetView(); Render.zoomAt(sim, 360, 640, f); for (let i = 0; i < 20; i++) await new Promise(q => requestAnimationFrame(q)); sizes.push(panels()); }
      Render.resetView();
      for (const z of sizes) if (JSON.stringify(z) !== JSON.stringify(G)) bad.push('panels change with the zoom');
      return { bad, n: G.length, bottom: Math.round(Math.max(...G.map(g => g.y1))), frameB: Math.round(F.y1), Z: c.Z };
    });
    ok(!r.bad.length && r.n === 3, `${vw}x${vh} PE tier ${tier}${big ? (tier ? ' hydraulic + slider' : ' slider') : ''}: gauges on the frame, clear of decal/plate/control box, same size zoomed ${JSON.stringify(r)}`)
      || await p.screenshot({ path: `shots/qa_layout_frame_${vw}_${tier}${big ? 'b' : ''}.png` });
    ok(!p.errs.length, `${p.tag} no page errors ${p.errs.join(' | ')}`); await p.context().close();
  }
  // safe area: a 30 px status bar / cutout and a 24 px gesture bar over the web view. On a 16:9 phone the board fills
  // the screen, so the HUD, pills, goal card, tool bar and office move in by the inset; so it does on a tall
  // phone since 21.12.2026 (the board grows with the screen, up to 2.3 : 1)
  for (const [vw, vh] of [[360, 640], [360, 800]]) {
    const geo = [];
    for (const inset of [0, 1]) {
      const s = busy(); s.tut = { coachOffice: 1, coachShift: 1 };
      const p = await page(vw, vh, s);
      if (inset) { const c = await p.context().newCDPSession(p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 30, bottom: 24 } }); await p.waitForTimeout(200); }
      await p.click('#bCont'); await p.waitForTimeout(300); if (await p.$('#adCardOk')) await p.click('#adCardOk');
      const tabs = await p.evaluate(() => document.querySelector('.tabs').getBoundingClientRect().top);
      await p.click('[data-t="overview"]'); await p.click('#bShift'); await p.waitForTimeout(1000); await p.evaluate(() => document.getElementById('goal').classList.remove('hidden'));
      const g = await p.evaluate(() => { const R = (id) => document.getElementById(id).getBoundingClientRect(); const b = [...document.querySelectorAll('.tb')].map(e => e.getBoundingClientRect().bottom);
        return { board: R('wrap').top, clock: R('hClock').top, hudB: R('hud').bottom, view: R('bView').top, goal: R('goal').top, toolB: Math.max(...b), vh: innerHeight }; });
      g.tabs = tabs; geo.push(g); await p.context().close();
    }
    const [a, c] = geo;
    ok(c.clock >= 30 && c.tabs >= 30 && c.view >= c.hudB && c.goal >= c.hudB - 1 && c.toolB <= c.vh - 24 && a.clock < 30 && a.toolB > c.toolB, `${vw}x${vh} safe area respected where it reaches into the board ${JSON.stringify(geo)}`);
  }
  // the company-name decal on the crusher: the whole name (up to the name field's 28 characters), smaller or on
  // two lines, within its 150-unit band
  { const p = await page(360, 800, busy());
    const r = await p.evaluate(() => { const g = document.createElement('canvas').getContext('2d'), out = [];
      for (const n of ['WWWWWWWWWWWWWWWWWWWWWWWWWWWW', 'Northern Granite & Gravel Co', 'MMMMMMMMMMMMMM MMMMMMMMMMMMM', 'Rockside Ltd', 'A  B']) {
        const f = Render.decalFit(g, n); g.font = `700 ${f.fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        out.push({ n, lines: f.lines, fs: f.fs, w: Math.max(...f.lines.map(t => g.measureText(t).width)), whole: f.lines.join(' ').replace(/\s+/g, ' ') === n.toUpperCase().replace(/\s+/g, ' ') }); }
      return out; });
    ok(r.every(x => x.w <= 150.5 && x.whole && x.fs >= 7 && x.fs <= 34) && r[1].lines.length === 2 && r[1].fs >= 20 && r[3].lines.length === 1 && r[3].fs >= 30, 'decal: the whole name fits the band ' + JSON.stringify(r));
    await p.context().close(); }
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
