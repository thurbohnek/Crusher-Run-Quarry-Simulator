// A new language, or the texts that came since a language was written.
//   node test/i18n_new.js pl           writes src/lang/pl.js with every English text and an empty translation
//   node test/i18n_new.js pl --update  adds what is missing to the end of src/lang/pl.js, and lists keys the game no longer has
//   node test/i18n_new.js pl --check   checks the file without a browser: empty, placeholders, tags, numbers, forms, length notes
// The keys and their order come from src/lang/de.js, which is kept complete (test/i18n_scan.js de). See docs/LANGUAGES.md.
const fs = require('fs'), path = require('path'), notes = require('./i18n_notes');
const [code, ...opt] = process.argv.slice(2), dir = path.join(__dirname, '../src/lang/'), file = (c) => dir + c + '.js';
const read = (c) => { let d = null; new Function('I18N', fs.readFileSync(file(c), 'utf8'))({ add: (k, x) => { d = x; } }); return d; };
const q = (s) => s.includes("'") && !s.includes('"') ? JSON.stringify(s) : "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const line = (k) => (notes[k] ? `/* ${notes[k]} */ ` : '') + q(k) + ": '',";
// checks used by the tests too → [problem, …]
const PH = /\{([nr]?\d)(?::\w+)?(\|[^{}]*)?\}/g, forms = { one: 2, one2: 2, pl: 3, ru: 3 };
// what the bundled fonts can draw, and the symbols the game already takes from the phone
const ODD = /[^\x20-\x7e\xa0-\xff\u011e\u011f\u0130\u0131\u015e\u015f\u0152\u0153\u0178\u0104-\u0107\u0118\u0119\u0141-\u0144\u015a\u015b\u0179-\u017c\u0401\u0410-\u044f\u0451\u2116–—‘’‚“”„‹›…•€−→≈≤▲▼▶★○✓✕⤢⤡⏩🌐🔊👷🔇]/gu;
function check(d) {
  const de = read('de'), out = [], T = d.texts, bare = (s) => [...new Set([...s.matchAll(PH)].map(m => m[1]))].sort().join(), tags = (s) => (s.match(/¦/g) || []).length;
  const conv = (s) => s.replace(/\d+(?:[.,]\d+)*/g, x => /^(\d{1,3}(,\d{3})+(\.\d+)?|\d+\.\d+)$/.test(x) ? x.replace(/[.,]/g, c => c === '.' ? d.dec : d.tho) : x);
  const nums = (s) => (s.replace(PH, ' ').replace(/\u00a0(?=\d{3})/g, '_').match(/\d[\d,._:/]*/g) || []).map(x => x.replace(/[,.:/]+$/, '')).sort().join(' ');
  for (const k of ['name', 'and', 'dec', 'tho', 'days', 'days3', 'months', 'months3', 'date', 'date3', 'plural']) if (d[k] === undefined || d[k].length === 0) out.push('head: ' + k + ' is missing');
  if (!forms[d.plural]) out.push('head: plural must be one of ' + Object.keys(forms));
  for (const [k, n] of [['days', 7], ['days3', 7], ['months', 12], ['months3', 12]]) if ((d[k] || []).filter(Boolean).length !== n) out.push(`head: ${k} needs ${n}`);
  for (const k in de.texts) {
    const v = T[k]; if (!v) { out.push('empty: ' + k); continue; }
    if (bare(k) !== bare(v)) out.push(`placeholders: ${k} → ${v}`);
    if (tags(k) !== tags(v)) out.push(`¦ (tags): ${k} → ${v}`);
    for (const m of v.matchAll(PH)) if (m[2]) { const n = m[2].slice(1).split('|').length, w = forms[d.plural]; if (m[1][0] !== 'n' || (n !== w && n !== w + 1)) out.push(`forms, ${w} needed: ${k} → ${v}`); }
    const a = nums(conv(k)), b = nums(v); if (a !== b && !/8-hour|two weeks|Ten working/.test(k)) out.push(`numbers (${a} / ${b}): ${k} → ${v}`);
    const max = /max (\d+)(?! with)/.exec(notes[k] || ''), len = v.replace(PH, '00').replace(/\u00ad/g, '').length; if (max && !/two lines/.test(notes[k]) && len > +max[1]) out.push(`long, ${len} of max ${max[1]}: ${k} → ${v}`);
    const odd = v.match(ODD); if (odd) out.push(`letters the fonts do not have (${[...new Set(odd)].join('')}): ${k} → ${v}`);
    if (/\n/.test(v)) out.push('line break: ' + k);
  }
  for (const k in T) if (!(k in de.texts)) out.push('not in the game: ' + k);
  return out;
}
module.exports = { check, read };
if (require.main === module) {
  if (!/^[a-z]{2}$/.test(code || '')) { console.log('node test/i18n_new.js <two-letter code> [--update | --check]'); process.exit(1); }
  if (opt.includes('--check')) { const L = check(read(code)); console.log(L.join('\n')); console.log(L.length ? L.length + ' to look at' : 'ok, ' + Object.keys(read(code).texts).length + ' texts'); process.exit(L.length ? 1 : 0); }
  const de = read('de');
  if (opt.includes('--update')) {
    const d = read(code), miss = Object.keys(de.texts).filter(k => !(k in d.texts)), old = Object.keys(d.texts).filter(k => !(k in de.texts));
    if (miss.length) { const s = fs.readFileSync(file(code), 'utf8'), i = s.lastIndexOf('\n} });'); if (i < 0) throw new Error('the file must end with "} });" on its own line');
      const head = s.slice(0, i).replace(/,?\s*$/, ','); fs.writeFileSync(file(code), head + '\n\n// ---------- new ----------\n' + miss.map(line).join('\n') + s.slice(i)); }
    console.log(miss.length + ' added, empty; no longer in the game: ' + (old.length ? '\n  ' + old.join('\n  ') : 'none')); process.exit(0);
  }
  if (fs.existsSync(file(code))) { console.log(file(code) + ' exists: use --update or --check'); process.exit(1); }
  const src = fs.readFileSync(file('de'), 'utf8'), body = src.slice(src.indexOf('\ntexts: {') + 9), out = [], done = new Set();
  // the headings of de.js, and under each its keys, one per line
  const keysOf = (l) => { try { return Object.keys(new Function('return {' + l.replace(/\s*\} \}\);\s*$/, '') + '}')()); } catch (e) { return []; } };
  for (const l of body.split('\n')) { if (l.startsWith('//')) out.push('', l); else for (const k of keysOf(l)) if (!done.has(k)) { done.add(k); out.push(line(k)); } }
  const left = Object.keys(de.texts).filter(k => !done.has(k)); if (left.length) out.push('', '// ---------- other ----------', ...left.map(line));
  fs.writeFileSync(file(code), src.slice(0, src.indexOf('/* German')) + `/* ${code}. How it works: docs/LANGUAGES.md. Check: node test/i18n_new.js ${code} --check, then node test/i18n_test.js ${code}.
   Words: (the terms you chose, so that they stay the same) */
I18N.add('${code}', { name: '', beta: true, and: ' … ', dec: ',', tho: '.',
days: ['', '', '', '', '', '', ''], days3: ['', '', '', '', '', '', ''],   // Sunday first
months: ['', '', '', '', '', '', '', '', '', '', '', ''],
months3: ['', '', '', '', '', '', '', '', '', '', '', ''],
date: '{D}, {d}. {M} {y}', date3: '{D} {d}. {M}', plural: 'one',
texts: {` + out.join('\n') + '\n} });\n');
  console.log(`src/lang/${code}.js: ${done.size + left.length} texts`);
}
