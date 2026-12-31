// The sound comes back when the phone took it away in ways that do not look like a trip to another app: iPhone's 'interrupted' (a call, Siri, a quick look at
// something else) with the page never hidden, pagehide/pageshow without visibilitychange, and a new context that the phone refuses to start at first.
// node test/sound_interrupt_test.js   (HTML=file: another build)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), load = require('./load'), { Career } = load(load.all()); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const UA = { iPhone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', Android: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Mobile Safari/537.36' };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), html = fs.readFileSync(process.env.HTML || path.join(__dirname, '../rock-crusher.html'), 'utf8');
  for (const [kind, how] of [['iPhone', 'interrupted'], ['Android', 'interrupted'], ['iPhone', 'pagehide'], ['Android', 'pagehide'], ['iPhone', 'refused'], ['Android', 'untouched']]) {
    const s = Career.newGame('Sound Ltd'), T = `${kind}, ${how}: `; s.day = 5; s.stats.days = 4; s.tut = { coachOffice: 1, coachShift: 1 }; s.lastSeen = Date.now(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, userAgent: UA[kind] })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await p.addInitScript(v => { localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_look_card', '1'); localStorage.setItem('rc_save_v5', v); window.RC_NOTOUR = 1; window.MADE = 0;
      const A = AudioContext; window.AudioContext = class extends A { constructor(o) { super(o); MADE++; this.n = MADE; } resume() { if (window.REFUSE > 0) { REFUSE--; super.suspend(); return Promise.reject(new Error('Failed to start the audio device')); } return super.resume(); } }; }, JSON.stringify(s));
    await p.route('**/*', r => r.request().url().startsWith('http://localhost/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()); await p.goto('http://localhost/'); await p.waitForSelector('#bCont'); await p.touchscreen.tap(195, 200); await p.evaluate(() => bCont.click()); await p.waitForTimeout(800); await p.evaluate(() => bShift.click()); await p.waitForFunction(() => Sound.ready, null, { timeout: 30000 }); await p.waitForTimeout(1500);
    const loud = () => p.evaluate(async () => { const a = Sound.ctx.createAnalyser(); a.fftSize = 2048; Sound.out.connect(a); const d = new Float32Array(2048); let m = 0; for (let i = 0; i < 25; i++) { await new Promise(f => setTimeout(f, 60)); a.getFloatTimeDomainData(d); for (const v of d) m = Math.max(m, Math.abs(v)); } return m; }), tap = async () => { await p.touchscreen.tap(195, 120); await p.waitForTimeout(1300); };
    ok(await loud() > 0.003, T + 'heard before'); const c0 = await p.evaluate(() => Sound.ctx.n);
    if (how === 'interrupted' || how === 'refused') await p.evaluate(async (how) => {   // the phone takes the sound; the page is never hidden. Afterwards the old context says 'running' and gives nothing (its clock stands)
      const c = Sound.ctx, t = c.currentTime; await AudioContext.prototype.suspend.call(c); let st = 'interrupted'; Object.defineProperty(c, 'state', { get: () => st }); Object.defineProperty(c, 'currentTime', { get: () => t }); c.resume = () => Promise.resolve(); c.dispatchEvent(new Event('statechange'));
      await new Promise(f => setTimeout(f, 300)); if (how === 'refused') window.REFUSE = 6; else { st = 'running'; c.dispatchEvent(new Event('statechange')); } }, how);
    if (how === 'pagehide') await p.evaluate(async () => { dispatchEvent(new Event('pagehide')); await new Promise(f => setTimeout(f, 700)); dispatchEvent(new Event('pageshow')); });
    await p.waitForTimeout(300); let n = 0; const good = () => p.evaluate(() => Sound.state === 'running' && Sound.ready); do { await tap(); n++; } while (n < 8 && (await loud() < 0.003 || !await good()));
    const v = await loud(), m = await p.evaluate(() => MADE); ok(v > 0.003 && await good(), T + `heard after ${n} touch${n > 1 ? 'es' : ''} (${v.toFixed(3)})`); ok(n <= (how === 'refused' ? 6 : 2), T + 'without many touches');
    for (let i = 0; i < 4; i++) await tap(); ok(await p.evaluate(() => MADE) === m, T + `and then the context is left alone (${m} made, the first was ${c0})`); if (how === 'untouched') ok(m === c0, T + 'no new context for ordinary touches');
    ok(!er.length, T + 'no errors ' + er.slice(0, 2)); await p.context().close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
})();
