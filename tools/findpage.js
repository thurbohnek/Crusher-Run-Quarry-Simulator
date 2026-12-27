// FIND button, beside MEASURE (tools/perfpage.js), only on a phone on the beta channel: what makes the graphics slow in the app?
// Two dozen short tries: the game as it is; the game standing still with small made-up pictures in its place; the game with one kind of
// drawing left out at a time. The picture looks broken while it runs. The game's save is not touched; the page loads anew when the card is closed.
(() => {
  const el = (id) => document.getElementById(id), raf = window.requestAnimationFrame.bind(window), P = CanvasRenderingContext2D.prototype, SEC = window.RC_FIND_MS || 2500, SMALL = 128 * 129;
  let busy = false, frozen = null, skip = null, own = null, js = 0;
  function hook() {
    window.requestAnimationFrame = (f) => frozen ? (frozen.push(f), 0) : raf((t) => { const a = performance.now(); try { f(t); } finally { js += performance.now() - a; } });
    for (const k of ['drawImage', 'fill', 'stroke', 'fillRect', 'clearRect', 'fillText', 'strokeText', 'strokeRect']) { const f = P[k]; P[k] = function (...a) { if (skip && !own && skip(k, this, a[0])) return; return f.apply(this, a); }; }
  }
  const cv = () => el('cv'), mainOn = (g) => g.canvas === cv(), px = (a) => (a && a.width || 0) * (a && a.height || 0), sheet = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#a86'; g.fillRect(0, 0, n, n); return { c, g }; };
  let S = [], T = [];
  const put = (g, c, i, n) => g.drawImage(c, (i * 37) % (c.width - n + 1), (i * 53) % (c.height - n + 1), n, n, (i * 71) % 700, (i * 113) % 1500, n, n), touch = (s, i) => { s.g.fillStyle = i & 1 ? '#875' : '#b97'; s.g.fillRect((i * 29) % (s.c.width - 8), (i * 17) % (s.c.height - 8), 8, 8); };
  // what the game does with stones: a sprite sheet is written to, stones are copied to the sheets with the light on, and those to the screen
  const CH = [null, null]; function chain(g, i, cpu) {
    const M = CH[cpu] || (CH[cpu] = [0, 1, 2, 3].map(() => { const c = document.createElement('canvas'); c.width = c.height = cpu ? 512 : 1024; const q = c.getContext('2d', { willReadFrequently: !!cpu }); q.fillStyle = '#a86'; q.fillRect(0, 0, c.width, c.height); return { c, g: q }; }));
    touch(M[0], i); touch(M[1], i); for (let j = 0; j < 12; j++) { const q = M[2 + (j & 1)].g; q.globalCompositeOperation = j % 3 ? 'source-over' : 'source-atop'; q.drawImage(M[j >> 1 & 1].c, j * 40, 0, 40, 40, j * 40, (i + j) % 8 * 40, 40, 40); }
    for (let j = 0; j < 300; j++) put(g, M[2 + (j & 1)].c, j, 40);
  }
  // [name, a picture of its own while the game stands still (g: the screen, i: picture number)] or [name, null, what the game may not draw (kind, where, from)]
  const TRY = [
    ['Spillet som det er'],
    ['STILLE: ingenting tegnes', () => {}],
    ['STILLE: én firkant', (g, i) => { g.fillRect(i % 300, 50, 40, 40); }],
    ['STILLE: 4 store ark', (g) => { for (let j = 0; j < 4; j++) put(g, S[j].c, j, 256); }],
    ['STILLE: 12 store ark', (g) => { for (let j = 0; j < 12; j++) put(g, S[j].c, j, 256); }],
    ['STILLE: 600 kopier, ett ark', (g) => { for (let j = 0; j < 600; j++) put(g, S[0].c, j, 24); }],
    ['STILLE: 600 kopier, 12 ark om hverandre', (g) => { for (let j = 0; j < 600; j++) put(g, S[j % 12].c, j, 24); }],
    ['STILLE: skriv i 3 ark, kopier', (g, i) => { for (let j = 0; j < 3; j++) { touch(S[j], i); put(g, S[j].c, j, 256); } }],
    ['STILLE: skriv/kopier 10 ganger', (g, i) => { for (let j = 0; j < 10; j++) { touch(S[0], i + j); put(g, S[0].c, j, 64); } }],
    ['STILLE: 100 små bilder', (g) => { for (let j = 0; j < 100; j++) put(g, T[j].c, j, 64); }],
    ['STILLE: 100 små, skrevet nå', (g, i) => { for (let j = 0; j < 100; j++) { touch(T[j], i); put(g, T[j].c, j, 64); } }],
    ['STILLE: ark → ark → skjerm, brikken', (g, i) => chain(g, i, 0)],
    ['STILLE: ark → ark → skjerm, prosessor', (g, i) => chain(g, i, 1)],
    ['Spillet igjen'],
    ['Uten HUD og knapper', null, null, true],
    ['Tegner ingenting', null, () => true],
    ['Ingenting til skjermen', null, (k, g) => mainOn(g)],
    ['Ingenting til andre lerret', null, (k, g) => !mainOn(g)],
    ['Ingen kopier', null, (k) => k === 'drawImage'],
    ['Ingen kopier til skjermen', null, (k, g) => k === 'drawImage' && mainOn(g)],
    ['Ingen små kilder', null, (k, g, a) => k === 'drawImage' && px(a) < SMALL],
    ['Ingen store kilder', null, (k, g, a) => k === 'drawImage' && px(a) >= SMALL],
    ['Bare kopier til skjermen', null, (k, g) => k !== 'drawImage' && mainOn(g)],
    ['Uten blandemåter', null, (k, g) => g.globalCompositeOperation !== 'source-over'],
    ['Uten 1×1-tømming', null, (k, g) => g.canvas.width <= 2],
    ['Spillet til slutt'],
  ];
  function count(ms, draw) { return new Promise(res => { let n = 0, t0 = 0, worst = 0, last = 0, i = 0; const g = cv().getContext('2d'); const tick = (t) => {
    if (!t0) { t0 = last = t; js = 0; } else { n++; worst = Math.max(worst, t - last); last = t; }
    if (draw) { const a = performance.now(); own = 1; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; try { draw(g, i++); } finally { g.restore(); own = null; js += performance.now() - a; } }
    if (t - t0 < ms) raf(tick); else res({ f: n * 1000 / (t - t0), w: worst, js: js / Math.max(1, n) }); }; raf(tick); }); }
  async function run(btn) {
    if (busy) return; busy = true; if (Render.probe) Render.probe.lock = true; hook(); await new Promise(r => setTimeout(r, 300));
    for (let i = 0; i < 12; i++) S.push(sheet(1024)); for (let i = 0; i < 100; i++) T.push(sheet(64));
    const out = [], hide = document.createElement('style'); hide.textContent = 'body *:not(#cv):not(:has(#cv)):not(#rcFind){visibility:hidden!important}'; let n = 0;
    for (const [name, draw, no, bare] of TRY) {
      btn.textContent = `LETER ${++n}/${TRY.length}`; if (draw) frozen = frozen || []; else if (frozen) { const q = frozen; frozen = null; for (const f of q) requestAnimationFrame(f); }
      skip = no || null; if (bare) document.head.appendChild(hide); await count(700, draw); const r = await count(SEC, draw); hide.remove(); skip = null; out.push([name, r.f.toFixed(0), r.w.toFixed(0), r.js.toFixed(1)]);
    }
    const c = cv(), g = c.getContext('2d'), w = document.createElement('canvas').getContext('webgl'), e = w && w.getExtension('WEBGL_debug_renderer_info'), info = [w ? w.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : w.RENDERER) : 'ingen webgl', `lerret ${c.width}×${c.height}`, 'mistet ' + (g.isContextLost ? g.isContextLost() : '?'), g.imageSmoothingQuality, JSON.stringify(g.getContextAttributes ? g.getContextAttributes() : {}), Look.on ? 'new' : 'classic', `SOFT ${typeof SOFT !== 'undefined' && SOFT}`, `minne ${navigator.deviceMemory || '?'} GB`, `heap ${performance.memory ? (performance.memory.usedJSHeapSize / 1e6).toFixed(0) : '?'} MB`, navigator.userAgent].join(' · ');
    const x = document.createElement('div'); x.id = 'rcFindRes'; x.style.cssText = 'position:fixed;left:3%;right:3%;top:4%;max-height:90%;overflow:auto;z-index:100001;background:#111;color:#fff;border:1px solid #ffb84d;border-radius:10px;padding:10px;font:12px system-ui';
    x.innerHTML = '<b>Ferdig – trykk Kopier og lim inn</b><table style="width:100%;border-collapse:collapse;margin:6px 0"></table><div style="color:#9ab;font-size:10px;word-break:break-word"></div><div style="margin-top:8px"><button data-c>Kopier</button> <button data-x>Lukk</button></div>';
    const tb = x.querySelector('table'), head = ['', 'bilder/s', 'lengste', 'kode ms']; for (const r of [head, ...out]) { const tr = tb.insertRow(); tr.style.borderTop = '1px solid #333'; for (const v of r) { const td = tr.insertCell(); td.textContent = v; td.style.padding = '2px'; } } x.querySelector('div').textContent = info;
    for (const b of x.querySelectorAll('button')) b.style.cssText = 'padding:10px 16px;font:600 14px system-ui'; for (const t of ['pointerdown', 'touchstart', 'mousedown']) x.addEventListener(t, e => e.stopPropagation());
    x.querySelector('[data-x]').onclick = () => location.reload(); x.querySelector('[data-c]').onclick = (ev) => { const t = [head, ...out].map(r => r.join('\t')).join('\n') + '\n' + info; if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { ev.target.textContent = 'Kopiert'; }, () => {}); };
    btn.textContent = 'FINN FEIL'; document.body.appendChild(x);
  }
  setInterval(() => {
    if (!document.body || el('rcFind')) return; const b = document.createElement('button'); b.id = 'rcFind'; b.textContent = 'FINN FEIL'; b.style.cssText = 'position:fixed;left:0;top:50%;z-index:99998;font:600 12px system-ui;padding:12px 8px;border-radius:0 6px 6px 0;border:1px solid #ffb84d;background:#111d;color:#ffb84d';
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(t, e => e.stopPropagation()); b.onclick = () => run(b); document.body.appendChild(b);
  }, 700);
})();
