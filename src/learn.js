'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   learn.js — what the player is taught when he wants it: the short lessons in the Handbook, and what the guided tours of the
   screening plant and of the secondary crusher say (game.js shows them). No DOM. Every number comes from Career, for the plant as
   it stands, so what is said is what the game does (test/learn_test.js). Asked for by players who bought the screening plant and
   did not understand what had happened to their product (30.12.2026).
   ============================================================ */
const Learn = (() => {
  const C = { a: '#c9a26a', b: '#9aa3ab', c: '#7f8a94', d: '#5f6972', ok: '#8fc46a', warn: '#ffd000', bad: '#e1412a', ink: '#f1ece2', steel: '#3d6d9a', plate: '#8a8a84' };
  const COLOR = { f02: '#ead9a8', f04: '#d8bd84', f032: '#c9a26a', f48: '#bfb08a', f816: '#a9b0a8', f1632: '#94a3ae', f3263: '#7d93a8', f63120: '#64798f', f120250: '#5c6c80', spreng: '#565b66' };
  // a stone of size r at x, y; k: which of a few outlines
  const stone = (x, y, r, k = 0, f = C.b) => { const n = 7, p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k, q = r * (0.82 + 0.26 * Math.abs(Math.sin(i * 2.3 + k * 1.7))); p.push((x + Math.cos(a) * q).toFixed(1) + ',' + (y + Math.sin(a) * q).toFixed(1)); } return `<polygon points="${p.join(' ')}" fill="${f}" stroke="#15171a" stroke-width="2"/>`; };
  const heap = (x, y, w, r, f) => { let o = ''; const n = Math.max(2, Math.round(w / (r * 1.7))); for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) o += stone(x - w / 2 + (i + 0.5 + row / 2) * w / n, y - r - row * r * 1.45, r, i + row * 3, f); return o; };
  const text = (x, y, t, o = '') => `<text x="${x}" y="${y}" fill="${C.ink}" font-size="26" font-weight="700" text-anchor="middle" ${o}>${t}</text>`;
  const svg = (h, body) => `<svg class="lpic" viewBox="0 0 640 ${h}" aria-hidden="true">${body}</svg>`;
  // the two jaws, seen from the side: g is the gap in the picture
  const jaw = (x, g, r, f) => `<polygon points="${x - 96},14 ${x - 62},14 ${x + 34 - g},180 ${x + 4 - g},186" fill="${C.steel}"/><polygon points="${x - 62},14 ${x - 50},14 ${x + 44 - g},180 ${x + 34 - g},180" fill="${C.plate}"/><rect x="${x + 44}" y="14" width="12" height="166" fill="${C.plate}"/><rect x="${x + 56}" y="14" width="34" height="172" fill="${C.steel}"/>`
    + stone(x - 4, 44, 30, 1) + stone(x + 14, 98, 19, 2) + stone(x + 28 - g * 0.3, 140, Math.min(13, g * 0.42), 4) + `<path d="M${x + 44 - g} 194H${x + 44}" stroke="${C.warn}" stroke-width="5"/>` + heap(x + 10, 262, r < 10 ? 84 : 112, r, f);
  const PIC = {
    gap: () => svg(300, jaw(170, 18, 7, COLOR.f032) + jaw(490, 44, 16, COLOR.f3263) + text(170, 292, 'Small gap') + text(490, 292, 'Big gap')),
    feed: () => { const arc = (a, b, c) => { const p = (t) => `${(170 + Math.cos(Math.PI * (1 + t)) * 104).toFixed(1)} ${(170 + Math.sin(Math.PI * (1 + t)) * 104).toFixed(1)}`; return `<path d="M${p(a)} A104 104 0 0 1 ${p(b)}" fill="none" stroke="${c}" stroke-width="24"/>`; };
      return svg(220, arc(0.02, 0.55, C.ok) + arc(0.55, 0.72, C.warn) + arc(0.72, 0.98, C.bad) + `<path d="M170 170L128 92" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><circle cx="170" cy="170" r="13" fill="${C.ink}"/>` + text(170, 212, 'A')
        + `<polygon points="386,30 420,30 508,196 474,200" fill="${C.steel}"/><rect x="536" y="30" width="40" height="170" fill="${C.steel}"/>` + [[448, 50, 21], [492, 54, 22], [521, 88, 13], [470, 96, 19], [508, 116, 17], [490, 144, 13], [518, 150, 11], [512, 178, 9], [527, 186, 6]].map(([x, y, r], i) => stone(x, y, r, i)).join('')); },
    wear: () => { const pl = (x, H, c) => { let d = `M${x} 14V206`; for (let i = 7; i >= 0; i--) { const y = 14 + i * 24, h = H(i); d += `L${x + 46} ${y + 24}L${x + 46 + h} ${y + 17}V${y + 7}L${x + 46} ${y}`; } return `<path d="${d}Z" fill="${c}" stroke="#15171a" stroke-width="2"/>`; };
      return svg(260, pl(70, () => 26, '#8d7661') + pl(280, (i) => 26 - 25 * Math.pow(i / 7, 1.5), '#a9adb0') + pl(490, (i) => 26 - 25 * Math.pow((7 - i) / 7, 1.5), '#a9adb0') + text(105, 246, 'New') + text(315, 246, 'Worn') + text(525, 246, 'Turned')); },
    screen: () => svg(286, [3, 9, 15, 6, 12, 4, 10, 14, 5].map((r, i) => stone(60 + (i * 37) % 150, 40 + (i * 23) % 50, r + 3, i, [COLOR.f032, COLOR.f3263, COLOR.f63120][r < 7 ? 0 : r < 13 ? 1 : 2])).join('') + [[C.b, '16 10'], [C.b, '9 8'], [C.b, '4 6']].map(([c, d], i) => `<path d="M${30 + i * 20} ${104 + i * 26}L${590 - i * 190} ${134 + i * 24}" stroke="${c}" stroke-width="7" stroke-dasharray="${d}"/>`).join('')
        + heap(106, 246, 118, 7, COLOR.f032) + heap(316, 246, 124, 13, COLOR.f3263) + heap(534, 246, 136, 20, COLOR.f63120) + text(106, 280, '0/32') + text(316, 280, '32/63') + text(534, 280, '63/120')),
    cone: () => svg(250, heap(84, 206, 140, 22, COLOR.f63120) + text(84, 242, '32/63 +') + `<path d="M176 128H232M216 112L234 128L216 144" stroke="${C.warn}" stroke-width="7" fill="none"/>`
        + `<path d="M252 40H392L372 190H272Z" fill="${C.steel}"/><path d="M322 58L362 176H282Z" fill="${C.plate}"/>` + stone(272, 58, 13, 1) + stone(374, 62, 12, 3) + `<path d="M408 128H440M428 112L446 128L428 144" stroke="${C.warn}" stroke-width="7" fill="none"/>`
        + [['f04', '0/4', 4], ['f48', '4/8', 6], ['f816', '8/16', 9], ['f1632', '16/32', 13]].map(([k, n, r], i) => heap(510 + (i % 2) * 88, 92 + (i >> 1) * 114, 74, r, COLOR[k]) + text(510 + (i % 2) * 88, 124 + (i >> 1) * 114, n)).join('')),
    fi: () => svg(170, [0, 1, 2].map(i => `<path d="M${64 + i * 84} 62l26 -20 34 8 8 34 -24 24 -36 -8z" fill="${COLOR.f1632}" stroke="#15171a" stroke-width="2"/>`).join('') + [0, 1, 2].map(i => `<path d="M${372 + i * 84} ${84 + (i % 2) * 8}l24 -12 52 2 8 8 -30 12 -48 -2z" fill="${COLOR.f63120}" stroke="#15171a" stroke-width="2"/>`).join('') + `<path d="M150 134l12 12 24 -28" stroke="${C.ok}" stroke-width="8" fill="none"/><path d="M462 118l28 28M490 118l-28 28" stroke="${C.bad}" stroke-width="8"/>`),
    orders: () => svg(150, [0, 1, 2, 3, 4].map(i => `<rect x="${24 + i * 120}" y="16" width="106" height="78" rx="10" fill="${i < 3 ? '#26352a' : i === 3 ? '#4a3a12' : '#4a1f18'}" stroke="${i < 3 ? C.ok : i === 3 ? C.warn : C.bad}" stroke-width="4"/>` + text(77 + i * 120, 66, ['✓', '✓', '✓', '−4%', '−4%'][i])).join('') + `<path d="M24 118H370" stroke="${C.ok}" stroke-width="8"/><path d="M384 118H610" stroke="${C.bad}" stroke-width="8"/>`)
  };
  const size = (k) => PRODUCTS[k].name.replace(/^.*?(\d+\/\d+).*$/, '$1');
  // ---------- the same plant without the machine the tour is about, and with it: tonnes a shift of each product ----------
  const like = (s, up, x) => Object.assign({}, s, { bypass: undefined }, x, { up: Object.assign({}, s.up, up) });
  const alone = (s) => like(s, { sikt: true, kjegle: false, hsi: false, vsi: false, wash: false }), plain = (s) => like(alone(s), { sikt: false });
  const list = (o) => { const L = Object.keys(o).filter(k => PRODUCTS[k] && k !== 'armour').map(k => [k, o[k]]).sort((a, b) => b[1] - a[1]), t = L.reduce((a, x) => a + x[1], 0) || 1; return L.filter(x => x[1] / t >= 0.02); };
  const before = (s, id) => list(Career.outlook(id === 'sikt' ? plain(s) : alone(s)));
  // with a cone whose stone is sold uncrushed there is nothing to see: shown as if he saved it
  const after = (s, id) => list(id === 'sikt' ? Career.outlook(alone(s)) : Career.mixed(Career.coarseMode(s) === 'sell' ? Object.assign({}, s, { bypass: undefined, coarse: 'save' }) : Object.assign({}, s, { bypass: undefined })));
  const share = (s, css, key) => { const o = Career.outlook(s, css), t = list(o).reduce((a, x) => a + x[1], 0); return t ? (o[key] || 0) / t : 0; };
  // orders in the book the plant can no longer make because of the new machine
  const lost = (s) => s.contracts.filter(c => (Career.ALLIN.includes(c.key) || c.key === 'f032') && Career.checklist(s, c).state === 'cant');
  const isSec = (s) => !!(s.up.kjegle || s.up.hsi);
  const TOURS = [{ id: 'sikt', name: 'Your screening plant', has: (s) => !!s.up.sikt }, { id: 'sec', name: 'Your secondary crusher', has: isSec }];
  const waiting = (s) => TOURS.filter(t => t.has(s) && !s.tut['tour_' + t.id]);

  // ---------- the lessons: one thing each. own(s): the same for his plant now, [label, value] ----------
  const mixText = (o) => { const L = list(o), t = L.reduce((a, x) => a + x[1], 0) || 1; return L.length === 1 ? PRODUCTS[L[0][0]].name : L.slice(0, 3).map(x => `${x[0] === 'spreng' ? '120+' : size(x[0])} ${Math.round(x[1] / t * 100)}%`).join(' · '); };
  const pc = (v) => Math.round(v * 100) + ' %';
  const LESSONS = [
    { id: 'gap', name: 'Gap and stone size', lines: ['The gap is the opening at the bottom of the jaw. On the gauge it is also called CSS.', 'A stone stays in the jaw until it is small enough to fall through. A small gap makes fine stone. A big gap makes coarse stone and more tonnes.', 'Set it in the Workshop before the shift. The green part of the line suits the order that is due first.', 'The teeth wear, and then the gap opens by itself. The Workshop tells you, and one tap sets it back.'],
      own: (s) => { const [a, b] = TIERS[s.tier].css, m = Math.round((a + b) / 10) * 5; return ['What your jaw makes', [a, m, b].map(c => [`Gap ${c} mm`, mixText(Career.outlook(s, c))])]; } },
    { id: 'feed', name: 'Feeder and ammeter', lines: ['Keep the jaw full, but do not heap stone high above it. A full jaw makes the most tonnes.', 'The ammeter shows how hard the motor works. Green is fine. When it says High or Overload, tap − on the feeder.', 'Too long in the red, and the overload relay stops the crusher. It must cool down before you can start again.', 'A big block across the opening stops the stone, but the ammeter stays low. Break the block with the sledgehammer or the breaker.'] },
    { id: 'wear', name: 'Jaw plates and wear', lines: ['The teeth wear most at the bottom, where the stone is crushed.', 'Worn teeth crush more slowly and need more power.', 'Turn a plate when the bottom is 30–50% worn. Then the good teeth from the top do the work.', 'Each plate can be turned once. After that, buy new ones in the Workshop.'],
      own: (s) => s.wearM ? ['Your jaw plates now', [['Swing jaw', pc(1 - Math.min(1, Math.max(...s.wearM)))], ['Fixed jaw', pc(1 - Math.min(1, Math.max(...s.wearF)))]]] : null },
    { id: 'screen', name: 'Screening plant', lines: ['Without a screen, all the stone goes in one pile. It is sold by its biggest stones: 0/63, 0/90, 0/120 or 0/250.', 'With a screen, the same stone is split into 0/32, 32/63, 63/120 and 120/250. Stone over 250 mm is sold as shot rock.', 'For a shift of 0/63 to 0/250, choose All in one pile at the Start button. Then nothing is screened, and nothing goes to the cone.', 'The market takes only so much of each product a day. With three products you can sell more.'],
      own: (s) => ['Your stone with a screen, each shift', after(s, 'sikt').map(([k, t]) => [PRODUCTS[k].name, fmt.n(t) + ' t'])] },
    { id: 'cone', name: 'Cone crusher', lines: ['The cone crushes the coarse stone once more. 32/63 and bigger become 0/4, 4/8, 8/16 and 16/32.', 'The fine stone from the jaw is split the same way, so you no longer make 0/32.', 'In the office, under Today, you choose what happens to the coarse stone. The crew crushes it, you save it for yourself, or you sell it.', 'The crew needs feed control on the cone. Without it you run the cone yourself.', 'When you save the stone, the small cone takes up to 63 mm, the middle one up to 120 mm. The big one takes it all.'] },
    { id: 'fi', name: 'Flat stones (FI)', lines: ['FI tells how flat the chippings are. A low number is good: the stones look like cubes.', 'Some orders have a limit, like FI ≤ 20. Flatter stones are still delivered, but paid 20% less, and your reputation drops a little.', 'A bigger cone and fresh jaw plates give better stones. Schist and gneiss split flat.'],
      own: (s) => isSec(s) && s.lastFI ? ['Your last chippings', [['FI', String(s.lastFI)]]] : null },
    { id: 'orders', name: 'Orders and deadlines', lines: ['Open an order, and you see what it needs. ✓ is fine. ✕ is what to change.', 'You deliver nothing by hand. After each shift the right stone goes to your orders, from the top of the list.', 'For stone that is not screened, finer is fine and coarser is not. 0/63 also fills an order for 0/90.', 'Late costs 4% of the order a day. When it is three days late, it is cancelled.', 'To cancel costs 10% of what is left, and some reputation. The day you take an order it is free, as long as nothing is delivered.'] }
  ];
  return { PIC, COLOR, LESSONS, TOURS, waiting, before, after, share, lost, alone, isSec };
})();
