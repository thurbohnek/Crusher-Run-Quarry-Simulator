'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   i18n.js — languages. The game is written in English; a dictionary (src/lang/de.js …) maps the English text to another
   language. The game code does not call anything for its texts: a MutationObserver sees the text that is put into the
   page and swaps it before the picture is drawn. In English the observer is never connected, so nothing changes.
   Only text nodes are written, never HTML, so buttons, handlers and markup cannot break. Saves stay in English.

   Languages: src/lang/<code>.js, one readable file each, pure data; how to write one is in docs/LANGUAGES.md. build.js packs them into the
   page: the English keys once, then each language as a list of values (I18N.pack).
   A text that is not a key as a whole is tried sentence by sentence, then part by part at ' · ', ', ' and ' and '. All parts must be
   known, or the whole text stays English: never half a sentence. test/i18n_scan.js lists what is missing.
   translate="no" on an element keeps its text (a company name on its own).
   ============================================================ */
const I18N = (() => {
  const KEY = 'rc_lang', dicts = {}, had = new WeakMap(), hadAttr = new WeakMap(), cache = new Map(), miss = new Map();
  const INLINE = { B: 1, I: 1, EM: 1, STRONG: 1, SMALL: 1, SPAN: 1, A: 1, U: 1 }, SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CANVAS: 1, NOSCRIPT: 1 };
  const ATTRS = ['aria-label', 'placeholder', 'title'];
  const NUM = '[-−+~≈×]?\\$?\\d(?:[\\d,.:]*\\d)?(?: ?%)?(?:/t)?';
  // what is the same in every language: numbers, units, type names, symbols
  const UNITS = /(?:PE-?|\b(?:HMB|EN|CSS|OSS|FI|D95|VSI|HSI|GPS|Hz|LED|OK|kWh|kWh\/t|kW|MPa|mm\/s|mm|cm|km|kg|t\/h|t|m|h|min|s|A|J|II?)\b|°C)/g;
  const letters = (s) => /[A-Za-zÀ-ÖØ-öø-ɏ]/.test(s);
  const neutral = (s) => !letters(s) || !letters(s.replace(UNITS, ''));
  // numbers as the language writes them (dec, tho in the dictionary): 4,000 → 4.000 · 50.7 → 50,7 · $14.14/t → $14,14/t. Only what
  // the game wrote as an English number: not 1.0.7, 07:00, 0/32 or 400×600. Always from the English text (srcOf), so never twice.
  const NUMS = /\d+(?:[.,]\d+)*/g, EN_NUM = /^(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)$/;
  // units: { t: 'т', mm: 'мм' } for a language that writes them in its own letters
  const num = (s) => {
    if (!D) return s;
    if (D.dec) s = s.replace(NUMS, (x) => EN_NUM.test(x) ? x.replace(/[.,]/g, (c) => c === '.' ? D.dec : D.tho) : x);
    if (D.pct) s = s.replace(/(\d[\d.,]*)\s?%/g, '%$1');   // Turkish: 66 % → %66
    return D.units ? s.replace(UNITS, (u) => D.units[u] || u) : s;
  };
  // which form of a word goes with a number: {n0|день|дня|дней}. A last extra form, if given, is for fractions (1,5)
  const PLURAL = {
    one: [2, (n) => n === 1 ? 0 : 1],                      // de en es it pt: 1 | the rest
    one2: [2, (n) => n < 2 ? 0 : 1],                       // fr: 0–1,9 | the rest
    pl: [3, (n) => n === 1 ? 0 : slav(n) ? 1 : 2],
    ru: [3, (n) => n % 10 === 1 && n % 100 !== 11 ? 0 : slav(n) ? 1 : 2]
  };
  const slav = (n) => n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);
  function form(en, F) {
    const n = Math.abs(parseFloat(en.replace(/[^\d.]/g, ''))) || 0, [cnt, fn] = PLURAL[D.plural] || PLURAL.one;
    if (n % 1) return cnt === 2 ? F[fn(n)] : F[cnt] || F[1];
    return F[fn(n)];
  }
  const PH = /\{([nr]?\d)(?::(\w+))?(\|[^{}]*)?\}/g;   // {0} {n0} {r0} {0:gen} {n0|one|few|many}
  let lang = 'en', D = null, ob = null, track = false, cas = null, gen = 0;

  function add(code, d) { dicts[code] = d; d.code = code; d.list = null; }
  // the packed form in the built page: keys and values joined by line breaks; '' = not translated, '=' = the same as in English
  function pack(keys, langs) {
    const K = keys.split('\n');
    for (const [code, d, vals] of langs) { d.texts = {}; vals.split('\n').forEach((v, i) => { if (v) d.texts[K[i]] = v === '=' ? K[i] : v; }); add(code, d); }
  }
  // the keys with placeholders as patterns, the most specific first
  function compile(d) {
    d.map = new Map(); d.list = [];
    for (const k in d.texts) {
      if (!/\{[nr]?\d\}/.test(k)) { d.map.set(k, d.texts[k]); continue; }
      const names = [], bits = k.split(/\{([nr]?\d)\}/); let re = '^', lit = 0, long = '';
      bits.forEach((b, i) => {
        if (i % 2) { names.push(b); re += b[0] === 'n' ? '(' + NUM + ')' : b[0] === 'r' ? '(.+?)' : '(.*?)'; }
        else { re += b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); lit += b.length; if (b.length > long.length) long = b; }
      });
      d.list.push({ k, re: new RegExp(re + '$'), names, lit: lit + names.filter(n => n[0] === 'n').length, long, out: d.texts[k] });
    }
    d.list.sort((a, b) => b.lit - a.lit);
    // dates: 'Monday 5 April 2027', 'Mon 5 Apr', 'Monday'
    const DAY = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '), MON = 'January February March April May June July August September October November December'.split(' ');
    d.rules = [];
    if (d.days) {
      const up = (x) => x.charAt(0).toUpperCase() + x.slice(1);   // a date always starts a line
      const s3 = (L) => L.map(x => x.slice(0, 3)), fill = (t, D1, n, M1, y) => up(t.replace('{D}', D1).replace('{d}', n).replace('{M}', M1).replace('{y}', y || ''));
      d.rules.push([new RegExp(`^(${DAY.join('|')}) (\\d+) (${MON.join('|')}) (\\d{4})$`), (m) => fill(d.date, d.days[DAY.indexOf(m[1])], m[2], d.months[MON.indexOf(m[3])], m[4])],
        [new RegExp(`^(${s3(DAY).join('|')}) (\\d+) (${s3(MON).join('|')})$`), (m) => fill(d.date3, d.days3[s3(DAY).indexOf(m[1])], m[2], d.months3[s3(MON).indexOf(m[3])])],
        [new RegExp(`^(${DAY.join('|')})$`), (m) => d.days[DAY.indexOf(m[1])]]);
    }
  }
  // Turkish capitals (up): in small labels CSS would turn the i of a typed name into İ (GRANİTE & CO), and nobody knows which language a name
  // is in. So a name is marked, and a label in capitals shows it as it was typed, with the rest of the line in capitals.
  const NM = ['\ue000', '\ue001'], bare = (s) => s && s.replace(/[\ue000\ue001]/g, ''), kept = new Set();
  const caps = (s) => s.split(NM[0]).map((x, i) => { const j = i ? x.indexOf(NM[1]) + 1 : 0; return x.slice(0, j) + x.slice(j).toLocaleUpperCase(D.code); }).join(NM[0]);
  const free = (el) => { if (kept.delete(el)) el.style.textTransform = ''; };
  // a text without outer spaces → the translation, or null when it is not known
  function whole(s) {
    if (cas && D.forms && D.forms[cas] && D.forms[cas][s] !== undefined) return D.forms[cas][s];   // {0:gen}: the word in another case
    const x = D.map.get(s); if (x !== undefined) return x;
    if (s === '' || neutral(s)) return num(s);
    for (const [re, fn] of D.rules || []) { const m = re.exec(s); if (m) { const r = fn(m); if (r != null) return r; } }
    for (const p of D.list) {
      if (!s.includes(p.long)) continue;
      const m = p.re.exec(s); if (!m) continue;
      const c = {}; p.names.forEach((n, i) => { c[n] = m[i + 1]; });
      let ok = true; const was = cas;
      const out = p.out.replace(PH, (a, n, ca, F) => {
        if (F) return form(c[n], F.slice(1).split('|'));
        if (n[0] === 'n') return num(c[n]); if (n[0] === 'r') return D.up ? NM[0] + c[n] + NM[1] : c[n];
        cas = ca || null; const r = part(c[n]); cas = was; if (r === null) ok = false; return r;
      });
      if (ok && p.names.every(n => n[0] === 'n' || n[0] === 'r' || part(c[n]) !== null)) return out;
    }
    return null;
  }
  function sentences(s) {
    const out = []; let a = 0;
    for (let i = 0; i < s.length - 2; i++) if ((s[i] === '.' || s[i] === '!' || s[i] === '?') && s[i + 1] === ' ' && /[^a-z\d ]/.test(s[i + 2])) { out.push(s.slice(a, i + 1)); a = i + 2; }
    out.push(s.slice(a)); return out;
  }
  function lookup(s) {
    let r = whole(s); if (r !== null) return r;
    const S = sentences(s);
    if (S.length > 1 && S.length < 14) {   // the longest run of sentences that is known, then the rest
      const out = []; let i = 0;
      while (i < S.length) { let n = S.length - i, t = null; for (; n > 0; n--) { if (n === S.length) continue; t = whole(S.slice(i, i + n).join(' ')); if (t !== null) break; } if (t === null) break; out.push(t); i += n; }
      if (i >= S.length) return out.join(' ');
    }
    for (const [sep, to] of [[' · ', ' · '], [', ', ', '], [' and ', D.and || ' and ']]) {
      if (!s.includes(sep)) continue;
      const P = s.split(sep).map(p => lookup(p)); if (P.every(p => p !== null)) return P.join(to);
    }
    return null;
  }
  function part(s) { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), r = lookup(m[2]); return r === null ? null : m[1] + r + m[3]; }
  // any text → its translation or null (cached: the panel writes the same words ten times a second)
  const tr = (s) => bare(marked(s));
  function marked(s) {
    if (!D) return null;
    let r = cache.get(s);
    if (r === undefined) {
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2].replace(/[ \t\r\n]+/g, ' ');
      r = lookup(core); if (r !== null) r = r === core ? s : m[1] + r + m[3];
      if (cache.size > 2500) cache.clear();
      cache.set(s, r);
    }
    return r;
  }
  function missed(s, where) { if (track) { s = s.replace(/\s+/g, ' ').trim(); if (s && !miss.has(s)) miss.set(s, where || ''); } }
  // for text drawn on a canvas: the translation, or the text itself
  function t(s) { if (!D) return s; const r = tr(String(s)); if (r === null) { missed(String(s), 'canvas'); return s; } return r; }

  // ---------- the page ----------
  const srcOf = (n) => { const h = had.get(n); return h && h.out === n.nodeValue ? h.src : n.nodeValue; };
  function put(n, src, out) { if (out === src) return; had.set(n, { src, out }); if (n.nodeValue !== out) n.nodeValue = out; }
  function runs(el, out) {   // the text nodes of a line of text, split at <br>; null when it holds something that is not inline
    for (let c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { if (c.nodeValue.trim()) out[out.length - 1].push(c); }
      else if (c.nodeType === 1) { if (c.tagName === 'BR') out.push([]); else if (!INLINE[c.tagName] || c.getAttribute('translate') === 'no' || !runs(c, out)) return null; }
    }
    return out;
  }
  const ownText = (el) => { for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && letters(srcOf(c))) return true; return false; };
  function walk(el) {
    if (SKIP[el.tagName] || (el.getAttribute && el.getAttribute('translate') === 'no')) return;
    if (el.getAttribute) attrs(el);
    if (!el.firstChild) return;
    const R = el.firstElementChild && ownText(el) ? runs(el, [[]]) : null;
    if (R) {
      for (const ns of R) line(ns, el);
      for (const c of el.querySelectorAll('[aria-label],[title]')) attrs(c);
      return;
    }
    for (let c = el.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3) line([c], el); else if (c.nodeType === 1) walk(c); }
  }
  // one line of text: the whole of it as one key, or each piece on its own; all or nothing
  function line(ns, el) {
    if (!ns.length) return;
    const S = ns.map(srcOf); if (kept.size) free(el);
    const show = (O) => {
      if (D.up && O.some(x => x.includes(NM[0]))) {
        if (getComputedStyle(el).textTransform === 'uppercase') { for (const e of kept) if (!e.isConnected) kept.delete(e); kept.add(el); el.style.textTransform = 'none'; O = O.map(caps); }
        O = O.map(bare);
      }
      ns.forEach((n, i) => put(n, S[i], O[i]));
    };
    if (S.every(s => neutral(s) && !D.map.has(s.trim()) && num(s) === s)) { ns.forEach((n, i) => { if (n.nodeValue !== S[i]) n.nodeValue = S[i]; }); return; }
    if (ns.length > 1) {
      const j = marked(S.join('¦')), J = j === null ? null : j.split('¦');
      if (J && J.length === ns.length) { show(J); return; }
    }
    const P = S.map(marked);
    if (P.some(p => p === null)) { missed(S.join('¦'), el.id || el.className || el.tagName); ns.forEach((n, i) => { if (n.nodeValue !== S[i]) n.nodeValue = S[i]; }); return; }
    show(P);
  }
  function attrs(el) {
    for (const a of ATTRS) {
      let v = el.getAttribute(a); if (!v) continue;
      const h = (hadAttr.get(el) || {})[a]; if (h && h.out === v) v = h.src;
      const r = tr(v); if (r === null) { missed(v, a); continue; }
      if (r !== v) { const o = hadAttr.get(el) || {}; o[a] = { src: v, out: r }; hadAttr.set(el, o); el.setAttribute(a, r); }
    }
  }
  function work(recs) {
    const todo = new Set();
    for (const r of recs) for (const n of r.addedNodes) {
      let e = n.nodeType === 3 ? n.parentNode : n.nodeType === 1 ? n : null; if (!e || !n.isConnected) continue;
      if (e.closest && e.closest('[translate="no"]')) continue;
      while (INLINE[e.tagName] && e.parentNode && ownText(e.parentNode)) e = e.parentNode;   // a word inside a line: the whole line again
      todo.add(e);
    }
    for (const e of todo) { let p = e.parentNode, in2 = false; for (; p; p = p.parentNode) if (todo.has(p)) { in2 = true; break; } if (!in2) walk(e); }
    ob.takeRecords();
  }
  // translate now what was just put into the page (before its size is measured or it is scrolled)
  function flush() { if (ob && D) { const r = ob.takeRecords(); if (r.length) work(r); } }
  function back(el) {   // the English texts again
    [...kept].forEach(free);
    const w = document.createTreeWalker(el, 5); let n = w.currentNode;
    for (; n; n = w.nextNode()) {
      if (n.nodeType === 3) { const s = srcOf(n); if (s !== n.nodeValue) n.nodeValue = s; }
      else { const h = hadAttr.get(n); if (h) for (const a in h) if (n.getAttribute(a) === h[a].out) n.setAttribute(a, h[a].src); }
    }
  }
  function use(code) {
    if (!dicts[code]) code = 'en';
    flush();   // nothing that is waiting is left behind
    if (ob) ob.disconnect();
    if (D) back(document.body);
    lang = code; D = code === 'en' ? null : dicts[code]; cache.clear(); gen++; document.documentElement.lang = code;
    if (!D) return;
    if (!D.list) compile(D);
    fonts();
    walk(document.body);
    if (!ob) ob = new MutationObserver(work);
    ob.observe(document.body, { childList: true, subtree: true });
  }
  // text painted on a canvas does not wait for its font: load the letters this language needs, then the painted layers are made again
  function fonts() {
    const d = D, t = [...new Set(Object.values(d.texts).join(''))].filter(c => c > '\u00ff').join(''); if (!t || !document.fonts || !document.fonts.load) return;
    const need = ['600 16px "Barlow Condensed"', '700 16px "Barlow Condensed"'].filter(f => !document.fonts.check(f, t));
    if (need.length) Promise.all(need.map(f => document.fonts.load(f, t))).then(() => { if (D === d) gen++; }, () => {});
  }
  // the player's choice on this device, or else the phone's language when the game has it
  function pick() {
    let v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    if (v === 'en' || dicts[v]) return v;
    const L = String((navigator.languages && navigator.languages[0]) || navigator.language || 'en').slice(0, 2).toLowerCase();
    return dicts[L] ? L : 'en';
  }
  function set(code) { try { localStorage.setItem(KEY, code); } catch (e) { /* ignore */ } use(code); }
  function start() {
    use(pick());
    try { if (window.Studio && Studio.cloud && Studio.cloud.skip) Studio.cloud.skip.push('lang'); } catch (e) { /* ignore */ }   // the language stays on this device, out of the backup
  }
  return { add, pack, start, set, t, tr, flush, walk, srcOf: (el) => el.firstChild && el.firstChild.nodeType === 3 ? srcOf(el.firstChild) : el.textContent,
    get lang() { return lang; }, get paint() { return lang + gen; },   // paint: part of the key of the painted layers
    get list() { return [['en', 'English']].concat(Object.keys(dicts).map(k => [k, dicts[k].name + (dicts[k].beta ? ' (Beta)' : '')])); },
    miss, set track(v) { track = v; }, dicts, neutral };
})();
