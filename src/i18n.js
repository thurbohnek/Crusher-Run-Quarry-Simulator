'use strict';
/*
 * Crusher Run: Quarry Simulator
 * Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved.
 * Proprietary software. See LICENSE. Unauthorised copying, modification or distribution is prohibited.
 */
/* ============================================================
   i18n.js — languages. The game is written in English; a dictionary (src/lang_de.js) maps the English text to another
   language. The game code does not call anything for its texts: a MutationObserver sees the text that is put into the
   page and swaps it before the picture is drawn. In English the observer is never connected, so nothing changes.
   Only text nodes are written, never HTML, so buttons, handlers and markup cannot break. Saves stay in English.

   A dictionary: I18N.add('de', { name: 'Deutsch', dec: ',', tho: '.', texts: { 'English': 'Deutsch', … }, rules: [[/regex/, fn], …] })
   Keys are the whole text as the player sees it. Placeholders:
     {0}  a part that is itself looked up in the dictionary (a product, a customer, an optional clause); may be empty
     {n0} a number as the game writes it: 12 · 1,234 · 0.5 · $1,200 · $7.35/t · 40% · 07:00
     {r0} kept exactly as it is (the company name, a restore code, a version)
   {n0} and numbers that stand alone get the language's own format (dec, tho). Numbers inside a translation are written that way by hand.
   Text with <b>, <span> … inside is one key with ¦ where the tags are: 'Last shift you made mostly ¦{0}¦. Finer …'
   (the translation has the same number of ¦, in the same order). <br> starts a new text.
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
  const num = (s) => !D || !D.dec ? s : s.replace(NUMS, (x) => EN_NUM.test(x) ? x.replace(/[.,]/g, (c) => c === '.' ? D.dec : D.tho) : x);
  let lang = 'en', D = null, ob = null, track = false;

  function add(code, d) { dicts[code] = d; d.code = code; d.list = null; }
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
  }
  // a text without outer spaces → the translation, or null when it is not known
  function whole(s) {
    const x = D.map.get(s); if (x !== undefined) return x;
    if (s === '' || neutral(s)) return num(s);
    for (const [re, fn] of D.rules || []) { const m = re.exec(s); if (m) { const r = fn(m); if (r != null) return r; } }
    for (const p of D.list) {
      if (!s.includes(p.long)) continue;
      const m = p.re.exec(s); if (!m) continue;
      const v = {}; let ok = true;
      for (let i = 0; i < p.names.length && ok; i++) { const n = p.names[i], c = m[i + 1]; const r = n[0] === 'n' ? num(c) : n[0] === 'r' ? c : part(c); if (r === null) ok = false; else v[n] = r; }
      if (ok) return p.out.replace(/\{([nr]?\d)\}/g, (a, n) => n in v ? v[n] : a);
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
  function tr(s) {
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
    const S = ns.map(srcOf);
    if (S.every(s => neutral(s) && !D.map.has(s.trim()) && num(s) === s)) { ns.forEach((n, i) => { if (n.nodeValue !== S[i]) n.nodeValue = S[i]; }); return; }
    if (ns.length > 1) {
      const j = tr(S.join('¦')), J = j === null ? null : j.split('¦');
      if (J && J.length === ns.length) { ns.forEach((n, i) => put(n, S[i], J[i])); return; }
    }
    const P = S.map(tr);
    if (P.some(p => p === null)) { missed(S.join('¦'), el.id || el.className || el.tagName); ns.forEach((n, i) => { if (n.nodeValue !== S[i]) n.nodeValue = S[i]; }); return; }
    ns.forEach((n, i) => put(n, S[i], P[i]));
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
    lang = code; D = code === 'en' ? null : dicts[code]; cache.clear(); document.documentElement.lang = code;
    if (!D) return;
    if (!D.list) compile(D);
    walk(document.body);
    if (!ob) ob = new MutationObserver(work);
    ob.observe(document.body, { childList: true, subtree: true });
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
  return { add, start, set, t, tr, flush, walk, srcOf: (el) => el.firstChild && el.firstChild.nodeType === 3 ? srcOf(el.firstChild) : el.textContent,
    get lang() { return lang; }, get list() { return [['en', 'English']].concat(Object.keys(dicts).map(k => [k, dicts[k].name])); },
    miss, set track(v) { track = v; }, dicts, neutral };
})();
