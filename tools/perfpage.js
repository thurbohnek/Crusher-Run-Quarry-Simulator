// MEASURE button for the private test page (tools/testpage.cjs puts this script in; it is never part of the game). It runs the game
// through eight settings, A..H and then H..A so that a phone getting warm counts the same for all, with the resolution held, and shows
// pictures a second, the longest picture, the time for drawing and for physics, and the name of the graphics chip. It needs the
// game's developer mode (Render.probe). Start a shift with a full hopper first; at another machine it measures that machine.
// Under the table stand the five longest pictures of all, and what was done in each of them.
(() => {
  const P = [['Alt på', {}], ['Uten støv', { dust: 1 }], ['Uten grus', { chips: 1 }], ['Uten steiner', { stones: 1 }], ['Uten lastebil', { truck: 1 }], ['Uten bakgrunn', { scene: 1 }], ['Halv oppløsning', { half: 1 }], ['Den andre grafikken', { look: 1 }]];
  const FLAGS = ['dust', 'chips', 'stones', 'truck', 'scene'], B = { d: 0, n: 0, s: 0, k: 0 }; let busy = false, hooked = false, R = null, size = null, half = false, look0 = '', last = 0;
  const wait = (ms) => new Promise(r => setTimeout(r, ms)), el = (id) => document.getElementById(id);
  // what one picture did: drawing and physics (ms), what was painted (name -> [times, Mpx]), stones that came in, memory cleared
  const work = () => ({ d: 0, s: 0, n: 0, log: new Map(), load: 0, gc: 0 }), top = []; let now = work(), was = now, name = '', rocks = 0, heap = 0;
  function sta() { try { return window.__rcSta && __rcSta() || {}; } catch (e) { return {}; } }
  requestAnimationFrame(function tick(t) {
    const w = was; was = now; now = work();   // (a picture that comes late was held up by the work asked for in the one before, or by the one before that)
    if (hooked) { const j = sta().jaw, n = j && j.rocks ? j.rocks.length : 0; if (n - rocks > 5) was.load = n - rocks; rocks = n; const m = performance.memory ? performance.memory.usedJSHeapSize : 0; if (heap - m > 1.5e6) was.gc = (heap - m) / 1e6; heap = m; hookSta(); }
    if (R && last && t > last) { const d = t - last; R.f++; R.t += d; if (d > R.w) R.w = d; if (d > 25) R.late++; if (top.length < 5 || d > top[top.length - 1].ms) { top.push({ ms: d, name, a: was, b: w }); top.sort((p, q) => q.ms - p.ms); if (top.length > 5) top.pop(); } }
    last = t; requestAnimationFrame(tick);
  });
  function why({ ms, name, a, b }) {
    const sum = new Map(); for (const [k, [n, px, t]] of [...a.log, ...b.log]) { const o = sum.get(k) || [0, 0, 0]; o[0] += n; o[1] += px; o[2] += t; sum.set(k, o); }
    const L = [...sum].sort((p, q) => q[1][2] - p[1][2] || q[1][1] - p[1][1]).slice(0, 5).map(([k, [n, px, t]]) => k + (n > 1 ? ' ×' + n : '') + (px >= 0.005 ? ` ${px.toFixed(2)} Mpx` : '') + (t >= 1 ? ` ${t.toFixed(0)} ms` : '')), d = Math.max(a.d, b.d), s = Math.max(a.s, b.s);
    if (a.n > 1 || b.n > 1) L.unshift(`tegnet ${Math.max(a.n, b.n)} ganger på ett bilde`); if (a.load || b.load) L.unshift(`nytt lass (${a.load || b.load} steiner)`); if (a.gc || b.gc) L.push(`minnet ryddet (${(a.gc || b.gc).toFixed(0)} MB)`); if (d + s < ms * 0.4) L.push('ellers utenfor spillets egen kode (grafikkbrikken eller telefonen)');
    return `${ms.toFixed(0)} ms · ${name} · tegning ${d.toFixed(1)} · fysikk ${s.toFixed(1)} · ${L.join(' + ')}`;
  }
  // the time inside f is added to key k of this picture (a step that calls another step counts once)
  let deep = 0; const timed = (o, f, k) => { const g = o[f]; o[f] = function (...a) { if (deep) return g.apply(this, a); deep++; const t = performance.now(); try { return g.apply(this, a); } finally { deep--; const e = performance.now() - t; B[k] += e; now[k] += e; if (k === 'd') { B.n++; now.n++; } else B.k++; } }; }, seen = new Set();
  function hookSta() { const s = sta().sim; if (!s) return; let p = s; while (p && !Object.prototype.hasOwnProperty.call(p, 'step')) p = Object.getPrototypeOf(p); if (p && !seen.has(p)) { seen.add(p); timed(p, 'step', 's'); } }
  function hook() {
    if (hooked) return; hooked = true; const f = Render.frame, s = Sim.prototype.step, z = Render.resize;
    Render.resize = (a, b, c) => { size = [a, b, c]; const q = busy ? Math.min(2, devicePixelRatio || 1) : c; return z(a, b, half ? q / 2 : q); }; dispatchEvent(new Event('resize'));
    timed(Render, 'frame', 'd'); timed(Render, 'station', 'd'); seen.add(Sim.prototype); timed(Sim.prototype, 'step', 's'); if (Sim.prototype.rateStep) timed(Sim.prototype, 'rateStep', 's'); hookSta();
  }
  function set(o) {   // true: everything is painted anew, wait longer
    const X = Render.probe; for (const k of FLAGS) X[k] = !!o[k]; let slow = false;
    if (half !== !!o.half) { half = !!o.half; if (size) Render.resize(...size); slow = true; }
    const want = o.look ? (look0 === 'new' ? 'classic' : 'new') : look0; if ((Look.on ? 'new' : 'classic') !== want) { Look.set(want); slow = true; } return slow;
  }
  // what one picture copies: how many copies, from how many canvases, and how big those are together (whole canvases). Over 32 MB the browser
  // stops in the middle of a picture and draws what it has so far, on the game's time
  function sources() {
    return new Promise(res => { const c = el('cv').getContext('2d'), f = c.drawImage, S = new Set(); let n = 0, k = 0, mb = 0, most = 0; c.drawImage = function (a, ...b) { n++; S.add(a); return f.call(this, a, ...b); };
      const tick = () => { let m = 0; for (const a of S) m += (a.width || 0) * (a.height || 0) * 4 / 1048576; mb = Math.max(mb, m); most = Math.max(most, S.size); S.clear(); if (++k < 40) requestAnimationFrame(tick); else { delete c.drawImage; res(`${(n / 40).toFixed(0)} kopier fra ${most} lerret, ${mb.toFixed(0)} MB${mb > 32 ? ' (over 32: nettleseren må tegne midt i bildet)' : ''}`); } }; requestAnimationFrame(tick); });
  }
  function gpu() { try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); } catch (x) { return '?'; } }
  async function measure(btn) {
    if (busy) return; if (!Render.probe) { btn.textContent = 'IKKE DEV'; return; } busy = true; hook(); look0 = Look.on ? 'new' : 'classic'; Render.probe.lock = true; dispatchEvent(new Event('resize')); /* measured at full size, whatever the game has chosen */ top.length = 0; const place = sta().id || 'jaw'; Render.probe.log = (what, mpx, ms) => { const o = now.log.get(what) || [0, 0, 0]; o[0]++; o[1] += mpx; o[2] += ms || 0; now.log.set(what, o); };
    const S = P.map(() => ({ f: 0, t: 0, w: 0, late: 0, d: 0, n: 0, s: 0, k: 0 })), order = P.map((_, i) => i); order.push(...order.slice().reverse());
    const T = window.RC_PERF_MS || 3000, REST = T * 1.7;   // (both looks get the same five seconds to be painted and come to rest)
    let slow = true;
    for (let i = 0; i < order.length; i++) {
      const g = S[order[i]]; btn.textContent = `MÅLER ${i + 1}/${order.length}: ${P[order[i]][0]}`; slow = set(P[order[i]][1]) || !i; await wait(slow ? REST : T * 0.4);
      B.d = B.n = B.s = B.k = 0; name = P[order[i]][0]; R = { f: 0, t: 0, w: 0, late: 0 }; await wait(T); const r = R; R = null; g.f += r.f; g.t += r.t; g.w = Math.max(g.w, r.w); g.late += r.late; for (const k of ['d', 'n', 's', 'k']) g[k] += B[k];
    }
    set({}); await wait(REST * 0.5); const src = await sources(); set({}); Render.probe.lock = false; delete Render.probe.log; const list = top.map(why), moved = (sta().id || 'jaw') !== place; busy = false; btn.textContent = 'MÅL';
    const c = el('cv'), rows = S.map((g, i) => [P[i][0], g.t ? (g.f * 1000 / g.t).toFixed(0) : '–', g.w.toFixed(0), (g.late / Math.max(1, g.f) * 100).toFixed(0) + ' %', (g.d / Math.max(1, g.n)).toFixed(1), (g.s / Math.max(1, g.n)).toFixed(1)]);
    const info = `${gpu()} · skjerm ${screen.width}×${screen.height} @${devicePixelRatio} · lerret ${c.width}×${c.height} · ${look0} · maskin ${place}${moved ? ' (byttet underveis!)' : ''} · ${src} · ${/Android [\d.]+|iPhone OS [\d_]+/.exec(navigator.userAgent) || ''} · ${/Chrome\/[\d.]+/.exec(navigator.userAgent) || ''}${window.Studio && Studio.native ? ' · appen' : ''}`, head = ['', 'bilder/s', 'lengste ms', 'over 25 ms', 'tegning ms', 'fysikk ms']; window.RC_PERF = { rows, info, list }; dispatchEvent(new Event('resize'));
    const x = document.createElement('div'); x.id = 'rcRes'; x.style.cssText = 'position:fixed;left:3%;right:3%;top:5%;max-height:88%;overflow:auto;z-index:100000;background:#111;color:#fff;border:1px solid #6fd3ff;border-radius:10px;padding:12px;font:14px system-ui';
    x.innerHTML = '<b>Ferdig – ta skjermbilde eller kopier</b><table style="width:100%;margin-top:8px;font-size:12px;border-collapse:collapse"></table><b style="display:block;margin-top:8px;font-size:12px">De fem lengste bildene, og hva som skjedde da</b><ol style="margin:4px 0;padding-left:18px;font-size:11px"></ol><div style="color:#9ab;font-size:11px;margin:8px 0"></div><button data-c>Kopier</button> <button data-x>Lukk</button>';
    const tb = x.querySelector('table'); for (const r of [head, ...rows]) { const tr = tb.insertRow(); tr.style.borderTop = '1px solid #333'; for (const v of r) { const td = tr.insertCell(); td.textContent = v; td.style.padding = '5px 2px'; } } for (const l of list) { const li = document.createElement('li'); li.textContent = l; x.querySelector('ol').appendChild(li); } x.querySelector('div').textContent = info;
    for (const b of x.querySelectorAll('button')) b.style.cssText = 'padding:10px 16px;font:600 14px system-ui'; for (const t of ['pointerdown', 'touchstart']) x.addEventListener(t, e => e.stopPropagation());
    x.querySelector('[data-x]').onclick = () => x.remove(); x.querySelector('[data-c]').onclick = () => { const t = [head, ...rows].map(r => r.join('\t')).join('\n') + '\nDe fem lengste bildene:\n' + list.map((l, i) => `${i + 1}. ${l}`).join('\n') + '\n' + info; if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {}); }; document.body.appendChild(x);
  }
  setInterval(() => {   // (the game builds its page anew at start)
    if (!document.body || el('rcMeas')) return; const b = document.createElement('button'); b.id = 'rcMeas'; b.textContent = 'MÅL'; b.style.cssText = 'position:fixed;left:0;top:60%;z-index:99998;font:600 12px system-ui;padding:12px 8px;border-radius:0 6px 6px 0;border:1px solid #7be08a;background:#111;color:#7be08a';
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(t, e => e.stopPropagation()); b.onclick = () => measure(b); document.body.appendChild(b);
  }, 700);
})();
