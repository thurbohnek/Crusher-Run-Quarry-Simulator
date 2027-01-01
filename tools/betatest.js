// TEST button on a phone on the beta channel: ready-made companies with money. The player's own company is put aside first (outside the game's keys:
// 'crtest.keep') and comes back with "Back to my own company", or by itself when the
// phone goes back to the normal version (window.__rcOwn). While a test company is open nothing is sent to the cloud backup.
(() => {
  const KEEP = 'crtest.keep', MINE = /^rc_(save|shift)/, ls = localStorage, S = /*COMPANIES*/{}, set = Storage.prototype.setItem, rm = Storage.prototype.removeItem, testing = () => ls.getItem(KEEP) !== null;
  if (testing() && window.Studio && Studio.cloud) { Studio.cloud.snapshot = () => ({}); Studio.cloud.restoreCode = async () => null; Studio.cloud.restore = async () => 'offline'; }   // (an empty snapshot is never sent)
  // the two companies that never run out: each time the game saves, the money and the stone that the machines eat (32/63, 63/120 and 120/216) are filled up again
  const FULL = 'crtest.full'; const fill = (s) => { if (!s || !s.stock) return; if (!(s.money > 1e10)) s.money = 20e9; if (s.up && s.up.sikt) for (const k of ['f3263', 'f63120', 'spreng']) if (!(s.stock[k] > 25000)) s.stock[k] = 50000; };
  if (testing() && ls.getItem(FULL) && typeof Career !== 'undefined') { const st = Career.store; Career.store = (s) => { fill(s); return st(s); }; }
  // from here on the running game may not save over what has been put in place
  function hold() { Storage.prototype.setItem = function (k, v) { if (this === ls && MINE.test(k)) return; return set.call(this, k, v); }; Storage.prototype.removeItem = function (k) { if (this === ls && MINE.test(k)) return; return rm.call(this, k); }; }
  const keys = () => Object.keys(ls).filter(k => MINE.test(k)), clear = () => { for (const k of keys()) rm.call(ls, k); };
  function load(w) {
    hold(); if (!testing()) { const o = {}; for (const k of keys()) o[k] = ls.getItem(k); set.call(ls, KEEP, JSON.stringify(o)); if (ls.getItem(KEEP) !== JSON.stringify(o)) return alert('Ikke plass'); }
    if (w === 'alt' || w === 'money') set.call(ls, FULL, '1'); else rm.call(ls, FULL); clear(); set.call(ls, 'rc_save_v5', JSON.stringify(Object.assign(S[w], { lastSeen: Date.now() }))); location.reload();
  }
  window.__rcOwn = () => { if (!testing()) return false; const o = JSON.parse(ls.getItem(KEEP)); hold(); clear(); for (const k in o) set.call(ls, k, o[k]); rm.call(ls, KEEP); rm.call(ls, FULL); return true; };
  const NAME = { alt: 'ALT KJØPT: alle maskiner, uendelig penger og stein', money: 'Dag 1, PE-400, uendelig penger', pe900: 'PE-900', pe1500: 'PE-1500 (største kjeften)', cone0: 'Kjegle 800', cone1: 'Kjegle 1200', cone2: 'Kjegle 1800, alt utstyr' };
  function open() {
    if (document.getElementById('rcTestM')) return; const m = document.createElement('div'); m.id = 'rcTestM'; m.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#080a0ee0;display:flex;align-items:center;justify-content:center;font:600 16px/1.3 system-ui;color:#eee';
    const d = document.createElement('div'); d.style.cssText = 'width:min(330px,88vw);display:grid;gap:9px'; m.appendChild(d); const p = document.createElement('div'); p.textContent = testing() ? 'Du spiller et testfirma. Ditt eget firma er lagt til side.' : 'Velg testfirma med penger. Ditt eget firma legges til side og kommer tilbake.'; d.appendChild(p);
    const add = (t, f, c) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = `min-height:46px;border-radius:10px;border:1px solid #555;background:${c || '#20242c'};color:#fff;font:inherit`; b.onclick = f; d.appendChild(b); return b; };
    for (const k in NAME) add(NAME[k], () => load(k)).dataset.w = k; if (testing()) add('Tilbake til mitt eget firma', () => { __rcOwn(); location.reload(); }, '#2c5a2c').dataset.w = 'own'; add('Lukk', () => m.remove());
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) m.addEventListener(t, e => e.stopPropagation()); document.body.appendChild(m);
  }
  setInterval(() => {
    if (!document.body || document.getElementById('rcTest')) return; const b = document.createElement('button'); b.id = 'rcTest'; b.textContent = 'TEST'; b.style.cssText = 'position:fixed;left:0;top:40%;z-index:99998;font:600 12px system-ui;padding:12px 8px;border-radius:0 6px 6px 0;border:1px solid #ff7a7a;background:#111d;color:#ff7a7a';
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(t, e => e.stopPropagation()); b.onclick = open; document.body.appendChild(b);
  }, 700);
})();
