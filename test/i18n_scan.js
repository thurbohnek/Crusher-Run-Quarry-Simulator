// Lists every player-visible text without a translation. Run after `node build.js`:
//   NODE_PATH=/opt/npm-tools/node_modules node test/i18n_scan.js [de] [--static]
// (one word must be a key itself: 'Order' inside 'Order book full' does not count)
// 1. static: every string and template in src/ (and shell.html) that looks like a text for the player, tried with its
//    ${…} parts filled in. Each piece is looked up the way the page does it. --static stops here (a few seconds).
// 2. running: all screens and hundreds of shift reports in the other language; what the game could not translate.
// Add what is listed to src/lang/de.js (the key is the English text; {n0} number, {0} part, {r0} as it is, ¦ at tags).
// A string that is not for the player and still turns up in 1 goes into NOT below. Exit code 1 when something is missing.
const { chromium, open, tour, reports, saves } = require('./i18n_lib');
const fs = require('fs'), path = require('path');
const acorn = require('acorn');
const lang = process.argv.slice(2).find(a => !a.startsWith('--')) || 'de';
// Machines that cannot be reached in this release (Stations.OPEN in src/stations.js, docs/CONE-SHIFT.md) are left out: their files, and the texts
// of the plant map in game.js. Nothing to undo here: a machine that is put into OPEN is scanned again by itself. --all scans everything now.
const OPEN = JSON.parse(/OPEN = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(__dirname, '../src/stations.js'), 'utf8'))[1].replace(/'/g, '"')), isOpen = (id) => process.argv.includes('--all') || ['hsi', 'gyr', 'sizer'].includes(id) || OPEN.includes(id);   // (hsi: in the cone's place, in the beta)
const OWN = { gyratory: ['gyr'], gyratory_draw: ['gyr'], impactor: ['hsi'], rolls: ['rolls'], sizer: ['sizer'], mill: ['mill', 'vsi'], mill_draw: ['mill', 'vsi'], vsi: ['vsi'], vsi_draw: ['vsi'], msim: ['hsi', 'rolls', 'sizer'] };   // a file, and the machines that use it
const FILES = ['util', 'learn', 'rocks', 'machine', 'hand', 'sim', 'career', 'cone', 'cone_station', 'gyratory', 'msim', 'impactor', 'rolls', 'sizer', 'mill', 'vsi', 'stations', 'render', 'yard_draw', 'plant_draw', 'gyratory_draw', 'mill_draw', 'vsi_draw', 'game'].filter(f => !OWN[f] || OWN[f].some(isOpen));
const MAP = /^(Waiting for stone from the|Stone from: |hammer mill$|not fitted$|The VSI (cannot keep up|has room for more)|The +(cannot keep up|has room for more)\.|A block is stuck in the hopper\.$)/;   // the plant map and its tips: only with more than one machine in a shift
const NOT = [
  /^(The grapple sorts the blocks out of each|The secondary crusher makes these|The washing plant makes sand from|The screen sorts the whole output|With the screening plant running|Your crusher cannot go below|The top size \(D95\) is about|Shot rock is anything|cone or impact crusher|sorting grapple)/,   // Career.advise: never shown
  /^(Sharp|List|Premium)$/, /saturate\(/, /^use strict$/, /^US dollar$/, /^W+ W+$/, /^disabled title=/, /^(Steel|Soil and gravel)$/,                                  // names that are never shown
  /^(ArrowLeft|ArrowRight|Escape|Enter|Capacitor|INPUT|TEXTAREA|App)$/, /^Rockside Ltd$/,
  /^(Barlow|Saira|Unbounded|Arial)|^Impact, /, /^mouse|^pointer|^touch/, /Barlow Condensed/,
  // Stations.add: the blurb, the short name, the sub-labels and all gauges but the first are not on the screen (staBuild in game.js), and a problem's own text neither
  /^(Crushes the coarse stone from the jaw|Four bars throw the stone against two|Two pairs of toothed rolls crack|Two slow shafts with huge teeth|Quarry trucks tip straight into it|Swinging hammers on a fast rotor|A fast rotor throws stone against stone)/,
  /^(Level|Output|Efficiency|Hopper|Teeth|Inlet|Wear|Blocked|Shaking|Sizer|Mill|Hammer mill 1200)$/, /^(the motor has tripped on|blocks are stuck in|steel in the chamber|the liners are worn)/,
  /^(station twice|nytt lerret|himmel, fjell|dyrt steg i|hele omgivelsene|nytt sted$|ny høyde$|nytt kamera$|cone shift$|no pile$|English$|fill=|the motor has tripped|a block is stuck in|a slab lies across the feed$|steel in the chamber$|del av bilde|fast del|warn trouble|transform |lab sub)/
];
function strings(file) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', file + '.js'), 'utf8'), out = [];
  const ast = acorn.parse(src, { ecmaVersion: 2022, locations: true });
  const isStr = (n) => n.type === 'TemplateLiteral' || (n.type === 'Literal' && typeof n.value === 'string') || (n.type === 'BinaryExpression' && n.operator === '+' && (isStr(n.left) || isStr(n.right)));
  const flat = (n, rest) => {   // → pieces: text or null (a part filled in later)
    if (n.type === 'Literal' && typeof n.value === 'string') return [n.value];
    if (n.type === 'TemplateLiteral') { const o = []; n.quasis.forEach((q, i) => { o.push(q.value.cooked); if (n.expressions[i]) o.push(...flat(n.expressions[i], rest)); }); return o; }
    if (n.type === 'BinaryExpression' && n.operator === '+' && isStr(n)) return [...flat(n.left, rest), ...flat(n.right, rest)];
    rest.push(n); return [null];
  };
  const go = (n, key) => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => go(x, key)); return; } if (!n.type) return;
    if (isStr(n)) { const rest = [], P = flat(n, rest); out.push({ P, at: file + '.js:' + n.loc.start.line }); rest.forEach(x => go(x)); return; }
    if (n.type === 'Property') { if (n.computed) go(n.key); go(n.value); return; }
    if (n.type === 'MemberExpression') { go(n.object); if (n.computed && !isStr(n.property)) go(n.property); return; }
    if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) { if (!isStr(n.left)) go(n.left); if (!isStr(n.right)) go(n.right); return; }   // compared, not shown
    if (n.type === 'CallExpression') {   // ids, events, storage keys, colours: the first argument of these calls is never a text
      if (n.arguments[0] && n.arguments[0].type === 'ObjectExpression') { go(n.callee); go(n.arguments); return; }   // Stations.add({ … })
      const f = n.callee.property ? n.callee.property.name : n.callee.name;
      if (/^(\$|getElementById|querySelector|querySelectorAll|addEventListener|studioEv|getItem|setItem|removeItem|createElement|show|setProperty|toggle|add|remove|contains|closest|includes|replace|match|test|split|join|emit|ui|addColorStop|getContext|setAttribute|plugin|act|a|hint|getAttribute|startsWith|padStart|registerPlugin|error)$/.test(f)) { go(n.callee); n.arguments.slice(1).forEach(x => /^(addColorStop|setProperty|setAttribute|replace)$/.test(f) ? 0 : go(x)); return; }
    }
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && /^(className|id|font|fillStyle|strokeStyle|textAlign|textBaseline|lineCap|lineJoin|globalCompositeOperation|imageSmoothingQuality|cssText|top|left|right|bottom|width|height|display|transform|background|borderColor|color|paddingRight|type)$/.test(n.left.property.name || '')) return;
    for (const k in n) if (k !== 'type' && k !== 'loc' && k !== 'start' && k !== 'end') go(n[k]);
  };
  go(ast.body); return out;
}
const looksText = (s) => { const t = s.replace(/<[^>]*>/g, ' '); return /[A-Za-z]{2}/.test(t) && (/[A-Za-z]{2,}[^A-Za-z]* [^ ]*[A-Za-z(]{2,}/.test(t) || /^\W*[A-Z][a-z]{2,}\W*$/.test(t.trim())) && !/^(rgba?|hsla?|calc|translate|https?:)\b|^[#.\[]|var\(--|^M ?[\d-]|^\d+px|^[a-z]+(-[a-z]+)+$/.test(t.trim()); };

(async () => {
  const b = await chromium.launch(); let bad = 0;
  const p = await open(b, null, { lang, track: true });
  if (await p.evaluate(() => I18N.lang) !== lang) { console.log('no dictionary for ' + lang); process.exit(1); }
  const items = FILES.flatMap(strings).filter(x => OPEN.length > 1 || process.argv.includes('--all') || !MAP.test(x.P.join('').trim())).filter(x => looksText(x.P.map(q => q === null ? '0' : q).join('')) && !NOT.some(r => r.test(x.P.join('').trim())));
  items.push({ P: [fs.readFileSync(path.join(__dirname, '..', 'src', 'shell.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>|<!--[\s\S]*?-->|<title>.*?<\/title>/g, '')], at: 'shell.html' });
  const miss = await p.evaluate((items) => {
    const out = [];
    const tryIt = (s) => { I18N.miss.clear(); if (/<[a-z/]/i.test(s)) { const d = document.createElement('div'); d.innerHTML = s; I18N.walk(d); } else if (I18N.tr(s) === null) I18N.miss.set(s.trim(), ''); return [...I18N.miss.keys()]; };
    for (const it of items) {
      const holes = it.P.filter(x => x === null).length, n = Math.min(holes, 7); let best = null;
      for (let m = 0; m < 1 << n && !(best && !best.length); m++) { let i = 0; const s = it.P.map(x => x === null ? ((m >> i++) & 1 ? '' : '0') : x).join(''), r = tryIt(s); if (!best || r.length < best.length) best = r; }
      if (best && best.length) out.push([it.at, best]);
    }
    // a part of a longer text ('or a second truck') is fine when the longer text is in the dictionary; rock names are shown in small letters
    const keys = Object.keys(I18N.dicts[I18N.lang].texts), rx = (t) => new RegExp(t.replace(/^[\s·,(]+|[\s·,)]+$/g, '').split(/0%?/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.{0,60}?'));
    I18N.miss.clear(); return out.map(([at, m]) => [at, m.flatMap(t => t.split(/(?<=\.) (?=[A-Z0])/)).filter(t => !(/\S \S/.test(t) && keys.some(k => rx(t).test(k))) && I18N.tr(t.toLowerCase()) === null && I18N.tr('Monday 5 ' + t + ' 2027') === null)]).filter(x => x[1].length);
  }, items);
  console.log(`1. source: ${items.length} texts tried, ${miss.length} with something missing`);
  for (const [at, m] of miss) { bad++; console.log('  ' + at); m.forEach(t => console.log('      ' + t)); }
  if (process.argv.includes('--static')) { await b.close(); process.exit(bad ? 1 : 0); }
  const seen = new Map(), take = async (name, q) => { for (const [t, w] of await q.evaluate(() => [...I18N.miss])) if (!seen.has(t)) seen.set(t, name + (w ? ' (' + w + ')' : '')); };
  const R = await reports(p), rm = await p.evaluate((R) => R.filter(t => I18N.tr(t) === null), R); rm.forEach(t => seen.set(t, 'report'));
  await p.close2();
  await tour(b, { lang, track: true }, take);
  console.log(`2. running: ${R.length} report texts and all screens, ${seen.size} missing`);
  for (const [t, w] of seen) { bad++; console.log('  ' + w + '\n      ' + t); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
