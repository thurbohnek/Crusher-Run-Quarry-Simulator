// runs in the page before the game: puts the company in place, starts a shift, measures, and reports to main.swift
(() => {
  const J = window.CRJOB, out = (s) => webkit.messageHandlers.cr.postMessage(String(s)), wait = (t) => new Promise(r => setTimeout(r, t)), el = (i) => document.getElementById(i);
  addEventListener('error', e => out('ERROR ' + e.message + ' @' + e.lineno)); addEventListener('unhandledrejection', e => out('REJECT ' + (e.reason && e.reason.message || e.reason)));
  localStorage.setItem('rc_kit.dev', '1'); localStorage.setItem('rc_save_v5', JSON.stringify(J.save)); localStorage.setItem('rc_news', '2026-12-27'); if (J.soft !== undefined) localStorage.setItem('rc_soft', J.soft); window.RC_NOTOUR = 1; localStorage.setItem('rc_look', J.look || 'classic');
  // every canvas alive and its size: the iPhone stops drawing when they are too big together
  const all = [], mk = document.createElement; document.createElement = function (t, ...a) { const e = mk.call(this, t, ...a); if (String(t).toLowerCase() === 'canvas') all.push(new WeakRef(e)); return e; };
  const mb = () => { let m = 0, n = 0; for (const r of all) { const c = r.deref(); if (c && c.width * c.height > 1) { m += c.width * c.height * 4 / 1048576; n++; } } return [m, n]; };
  let peak = 0, js = 0, R = null, last = 0; const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf(t => { const a = performance.now(); try { f(t); } finally { js += performance.now() - a; } });
  raf(function tick(t) { if (R && last) { const d = t - last; R.n++; R.t += d; R.w = Math.max(R.w, d); if (d > 25) R.late++; if (d > 100) R.long++; } last = t; raf(tick); }); setInterval(() => { peak = Math.max(peak, mb()[0]); }, 500);
  const measure = async (sec) => { js = 0; R = { n: 0, t: 0, w: 0, late: 0, long: 0 }; await wait(sec * 1000); const r = R; R = null; return `${(r.n * 1000 / r.t).toFixed(1)} fps, late ${(r.late / r.n * 100).toFixed(0)} %, over 100 ms ${r.long}, longest ${r.w.toFixed(0)} ms, own code ${(js / r.n).toFixed(1)} ms a picture`; };
  // is the picture really there? share of the canvas that is not one flat colour
  const alive = () => { const c = el('cv'), k = mk.call(document, 'canvas'); k.width = 40; k.height = 80; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 40, 80); const d = g.getImageData(0, 0, 40, 80).data, S = new Set(); for (let i = 0; i < d.length; i += 4) S.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return S.size; };
  addEventListener('DOMContentLoaded', async () => { try {
    for (let i = 0; i < 80 && !el('bCont'); i++) await wait(250); if (!el('bCont')) { out('NO TITLE: ' + document.body.innerText.slice(0, 160).replace(/\s+/g, ' ')); out('DONE'); return; }
    if (J.first) out(`UA ${navigator.userAgent} · screen ${screen.width}x${screen.height} @${devicePixelRatio} · view ${innerWidth}x${innerHeight}`);
    const t0 = performance.now(); el('bCont').click(); await wait(2500); for (const k of ['lookOk', 'newsOk', 'wnLater', 'adCardOk']) if (el(k)) { el(k).click(); await wait(300); } if (J.shot) { out('SHOT office'); await wait(9000); }
    el('bShift').click(); await wait(9000); out('shift  ' + await measure(15)); const [m, n] = mb(); out(`memory ${m.toFixed(0)} MB in ${n} canvases now, at most ${peak.toFixed(0)} MB · canvas ${el('cv').width}x${el('cv').height} · colours ${alive()}`);
    if (J.shot) { out('SHOT shift'); await wait(9000); }
    if (J.away) { out('GOAWAY'); await wait(9000); out('after  ' + await measure(6) + ' · colours ' + alive()); }
    void t0; out('DONE'); } catch (e) { out('ERROR ' + (e && e.stack || e)); out('DONE'); } });
})();
