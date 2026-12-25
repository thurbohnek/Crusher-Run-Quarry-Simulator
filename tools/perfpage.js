// MEASURE button for the private test page (tools/testpage.cjs puts this script in; it is never part of the game). It runs the game
// through eight settings, A..H and then H..A so that a phone getting warm counts the same for all, with the resolution held, and shows
// pictures a second, the longest picture, the time for drawing and for physics, and the name of the graphics chip. It needs the
// game's developer mode (Render.probe). Start a shift with a full hopper first.
(() => {
  const P = [['Alt på', {}], ['Uten støv', { dust: 1 }], ['Uten grus', { chips: 1 }], ['Uten steiner', { stones: 1 }], ['Uten lastebil', { truck: 1 }], ['Uten bakgrunn', { scene: 1 }], ['Halv oppløsning', { half: 1 }], ['Den andre grafikken', { look: 1 }]];
  const FLAGS = ['dust', 'chips', 'stones', 'truck', 'scene'], B = { d: 0, n: 0, s: 0, k: 0 }; let busy = false, hooked = false, R = null, size = null, half = false, look0 = '', last = 0;
  const wait = (ms) => new Promise(r => setTimeout(r, ms)), el = (id) => document.getElementById(id);
  requestAnimationFrame(function tick(t) { if (R && last && t > last) { R.f++; R.t += t - last; if (t - last > R.w) R.w = t - last; if (t - last > 25) R.late++; } last = t; requestAnimationFrame(tick); });
  function hook() {
    if (hooked) return; hooked = true; const f = Render.frame, s = Sim.prototype.step, z = Render.resize;
    Render.resize = (a, b, c) => { size = [a, b, c]; return z(a, b, half ? c / 2 : c); }; dispatchEvent(new Event('resize'));
    Render.frame = function (...a) { const t = performance.now(), r = f.apply(this, a); B.d += performance.now() - t; B.n++; return r; };
    Sim.prototype.step = function (...a) { const t = performance.now(), r = s.apply(this, a); B.s += performance.now() - t; B.k++; return r; };
  }
  function set(o) {   // true: everything is painted anew, wait longer
    const X = Render.probe; for (const k of FLAGS) X[k] = !!o[k]; let slow = false;
    if (half !== !!o.half) { half = !!o.half; if (size) Render.resize(...size); slow = true; }
    const want = o.look ? (look0 === 'new' ? 'classic' : 'new') : look0; if ((Look.on ? 'new' : 'classic') !== want) { Look.set(want); slow = true; } return slow;
  }
  function gpu() { try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); } catch (x) { return '?'; } }
  async function measure(btn) {
    if (busy) return; if (!Render.probe) { btn.textContent = 'IKKE DEV'; return; } busy = true; hook(); look0 = Look.on ? 'new' : 'classic'; Render.probe.lock = true; const S = P.map(() => ({ f: 0, t: 0, w: 0, late: 0, d: 0, n: 0, s: 0, k: 0 })), order = P.map((_, i) => i); order.push(...order.slice().reverse());
    const T = window.RC_PERF_MS || 3000; await wait(300);
    for (let i = 0; i < order.length; i++) {
      const g = S[order[i]]; btn.textContent = `MÅLER ${i + 1}/${order.length}: ${P[order[i]][0]}`; const slow = set(P[order[i]][1]); await wait(slow ? T * 1.2 : T * 0.4);
      B.d = B.n = B.s = B.k = 0; R = { f: 0, t: 0, w: 0, late: 0 }; await wait(T); const r = R; R = null; g.f += r.f; g.t += r.t; g.w = Math.max(g.w, r.w); g.late += r.late; for (const k of ['d', 'n', 's', 'k']) g[k] += B[k];
    }
    set({}); Render.probe.lock = false; busy = false; btn.textContent = 'MÅL';
    const c = el('cv'), rows = S.map((g, i) => [P[i][0], g.t ? (g.f * 1000 / g.t).toFixed(0) : '–', g.w.toFixed(0), (g.late / Math.max(1, g.f) * 100).toFixed(0) + ' %', (g.d / Math.max(1, g.n)).toFixed(1), (g.s / Math.max(1, g.n)).toFixed(1)]);
    const info = `${gpu()} · skjerm ${screen.width}×${screen.height} @${devicePixelRatio} · lerret ${c.width}×${c.height} · ${look0} · ${/Android [\d.]+|iPhone OS [\d_]+/.exec(navigator.userAgent) || ''}`, head = ['', 'bilder/s', 'lengste ms', 'over 25 ms', 'tegning ms', 'fysikk ms']; window.RC_PERF = { rows, info };
    const x = document.createElement('div'); x.id = 'rcRes'; x.style.cssText = 'position:fixed;left:3%;right:3%;top:10%;z-index:100000;background:#111;color:#fff;border:1px solid #6fd3ff;border-radius:10px;padding:12px;font:14px system-ui';
    x.innerHTML = '<b>Ferdig – ta skjermbilde eller kopier</b><table style="width:100%;margin-top:8px;font-size:12px;border-collapse:collapse"></table><div style="color:#9ab;font-size:11px;margin:8px 0"></div><button data-c>Kopier</button> <button data-x>Lukk</button>';
    const tb = x.querySelector('table'); for (const r of [head, ...rows]) { const tr = tb.insertRow(); tr.style.borderTop = '1px solid #333'; for (const v of r) { const td = tr.insertCell(); td.textContent = v; td.style.padding = '5px 2px'; } } x.querySelector('div').textContent = info;
    for (const b of x.querySelectorAll('button')) b.style.cssText = 'padding:10px 16px;font:600 14px system-ui'; for (const t of ['pointerdown', 'touchstart']) x.addEventListener(t, e => e.stopPropagation());
    x.querySelector('[data-x]').onclick = () => x.remove(); x.querySelector('[data-c]').onclick = () => { const t = [head, ...rows].map(r => r.join('\t')).join('\n') + '\n' + info; if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {}); }; document.body.appendChild(x);
  }
  setInterval(() => {   // (the game builds its page anew at start)
    if (!document.body || el('rcMeas')) return; const b = document.createElement('button'); b.id = 'rcMeas'; b.textContent = 'MÅL'; b.style.cssText = 'position:fixed;left:0;top:60%;z-index:99998;font:600 12px system-ui;padding:12px 8px;border-radius:0 6px 6px 0;border:1px solid #7be08a;background:#111;color:#7be08a';
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(t, e => e.stopPropagation()); b.onclick = () => measure(b); document.body.appendChild(b);
  }, 700);
})();
