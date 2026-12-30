// KJEFT button on a phone on the beta channel: a panel to try jaw plates while the jaw runs: how they look, how they hold the stone, how worn they are (src/machine.js PL).
// Only what is shown and felt: the plates in the save stay as they are.
(() => {
  const P = window.__rcPlates; if (!P) return; const KEY = 'rc_plates2', KINDS = [[1, 'Som i dag'], [4, 'Tenner'], [3, 'Glatt']], GRIPS = [[0, 'Sklir'], [1, 'Griper'], [2, 'Henger']];
  const WHY = { k1: 'Platen er like tykk til tennene er borte.', k4: 'Tennene slites helt bort, og platen blir tynnere.', k3: 'Sett rett fra siden: ingen tenner, platen blir tynnere.', g0: 'Steinen sklir langs tuppene.', g1: 'Tuppene går inn i steinen.', g2: 'Stor stein henger på tennene, liten sklir mellom.' };
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (KINDS.some(k => k[0] === o.kind)) P.kind = o.kind; if (GRIPS.some(k => k[0] === o.grip)) P.grip = o.grip; if (typeof o.wear === 'number') P.wear = o.wear; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ kind: P.kind, grip: P.grip, wear: P.wear })); } catch (e) {} };
  const FONT = 'font:600 13px system-ui;', B = FONT + 'padding:9px 4px;min-height:38px;border-radius:6px;border:1px solid #4a6a8a;background:#152029;color:#cfe2f5;';
  let btn = null, box = null, hid = null, open = false; const $ = (i) => document.getElementById(i);
  function show() {
    const row = (n, L, v, a) => `<div style="display:grid;grid-template-columns:62px repeat(${L.length},1fr);gap:6px;align-items:center"><span>${n}</span>${L.map(([k, t]) => `<button data-${a}="${k}" style="${B}${k === v ? 'background:#ffd000;color:#111;border-color:#ffd000' : ''}">${t}</button>`).join('')}</div>`, w = P.wear;
    box.innerHTML = row('Plate', KINDS, P.kind, 'k') + row('Grep', GRIPS, P.grip, 'g')
      + `<div style="display:grid;grid-template-columns:62px 58px 1fr;gap:6px;align-items:center"><span>Slitasje</span><button data-mine="1" style="${B}${w === null ? 'background:#ffd000;color:#111;border-color:#ffd000' : ''}">Mine</button><input id="rcPlW" type="range" min="0" max="140" step="5" value="${w === null ? 0 : Math.round(w * 100)}" style="width:100%;height:38px;margin:0"></div>
      <div id="rcPlT" style="font-weight:400;min-height:32px;line-height:1.25"></div><button data-shut="1" style="${B}">Lukk</button>`;
    const say = (v) => { const L = v === null ? null : P.left(v), pc = (x) => Math.round(x * 100) + ' %'; $('rcPlT').textContent = `${WHY['k' + P.kind]} ${WHY['g' + P.grip]} ` + (L ? P.kind === 1 ? `Nederst: tenner ${pc(L[0])} igjen.` : `Nederst: tenner ${pc(L[0])}, plate ${pc(L[1])} igjen.` : 'Slitasjen er din egen.'); }; say(w);
    $('rcPlW').oninput = (e) => say(e.target.value / 100); $('rcPlW').onchange = (e) => { P.wear = e.target.value / 100; save(); show(); };
    box.onclick = (e) => { const d = e.target.dataset; if (d.k) P.kind = +d.k; else if (d.g) P.grip = +d.g; else if (d.mine) P.wear = null; else if (d.shut) { open = false; hid = null; return tick(); } else return; save(); show(); };
  }
  function tick() {
    if (!document.body) return;
    if (!btn) {
      btn = document.createElement('button'); btn.id = 'rcPlateK'; btn.textContent = 'KJEFT'; btn.style.cssText = FONT + 'position:fixed;left:0;top:30%;z-index:99997;padding:12px 8px;border-radius:0 6px 6px 0;border:1px solid #7ab8ff;background:#111d;color:#9cc9ff';
      box = document.createElement('div'); box.id = 'rcPlateBox'; box.style.cssText = FONT + 'position:fixed;left:0;right:0;bottom:0;z-index:99998;max-width:520px;margin:0 auto;padding:10px;display:none;flex-direction:column;gap:7px;background:#0d141bf2;border-top:2px solid #7ab8ff;color:#cfe2f5';
      for (const el of [btn, box]) { for (const t of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'mousedown']) el.addEventListener(t, e => e.stopPropagation()); document.body.appendChild(el); }
      btn.onclick = () => { open = true; show(); hid = null; tick(); };
    }
    const h = Date.now() - P.t > 2500; if (h !== hid) { hid = h; btn.style.display = h || open ? 'none' : ''; box.style.display = !h && open ? 'flex' : 'none'; }   // (only while a jaw is running)
  }
  setInterval(tick, 400);
})();
