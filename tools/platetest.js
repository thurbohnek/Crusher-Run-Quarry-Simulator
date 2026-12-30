// PLATES button on a phone on the beta channel: four kinds of jaw plate, and how worn they are, changed while the jaw runs (src/machine.js PL).
// Only what is shown and felt: the plates in the save stay as they are.
(() => {
  const P = window.__rcPlates; if (!P) return; const KEY = 'rc_plates', K = ['', '1 Tenner (som nå)', '2 Tennene biter', '3 Glatt plate', '4 Tenner, platen tynnes'], W = ['mine', 'halvslitt', 'utslitt'];
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (K[o.kind]) P.kind = o.kind; if (W[o.wear]) P.wear = o.wear; } catch (e) {}
  const mk = (id, top, f) => { const b = document.createElement('button'); b.id = id; b.style.cssText = `position:fixed;left:0;top:${top};z-index:99997;font:600 12px system-ui;padding:12px 8px;border-radius:0 6px 6px 0;border:1px solid #7ab8ff;background:#111d;color:#9cc9ff;text-align:left`;
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(t, e => e.stopPropagation()); b.onclick = () => { f(); try { localStorage.setItem(KEY, JSON.stringify({ kind: P.kind, wear: P.wear })); } catch (e) {} show(); }; document.body.appendChild(b); return b; };
  let a = null, w = null, hid = null;
  function show() { a.textContent = 'PLATE ' + K[P.kind]; w.textContent = 'SLITASJE: ' + W[P.wear]; }
  setInterval(() => {
    if (!document.body) return; if (!a) { a = mk('rcPlateK', '24%', () => { P.kind = P.kind % 4 + 1; }); w = mk('rcPlateW', '31%', () => { P.wear = (P.wear + 1) % 3; }); show(); }
    const h = Date.now() - P.t > 2500; if (h !== hid) { hid = h; a.style.display = w.style.display = h ? 'none' : ''; }   // (only while a jaw is running)
  }, 400);
})();
