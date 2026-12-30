// Crusher Run: Quarry Simulator · Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved. See LICENSE.
// Bundles src/ into one self-contained HTML file. The fonts (SIL OFL, src/fonts/) are embedded so the game works
// offline in the iPhone and Android apps and loads nothing from other sites.
const fs = require('fs');
const order = ['util','i18n','phys','rocks','machine','hand','sim','career','stations','cone','cone_station','gyratory','msim','impactor','rolls','sizer','mill','vsi','audio','look','look_machine','render','shop_pics','learn','game'].filter(n => fs.existsSync(`src/${n}.js`));
// The languages (src/lang/*.js, docs/LANGUAGES.md) go in packed: every English key once, then one list of values per language
const LANGS = ['es', 'pt', 'fr', 'de', 'tr', 'it', 'pl', 'ru'];   // the order in Settings; others follow by code
const languages = (() => {
  const code = (f) => f.replace('.js', ''), rank = (c) => (LANGS.indexOf(c) + 1) || 99;
  const L = fs.readdirSync('src/lang').filter(f => /^[a-z]{2}\.js$/.test(f)).map(code).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1)).map(c => { let d = null; new Function('I18N', fs.readFileSync(`src/lang/${c}.js`, 'utf8'))({ add: (k, x) => { if (k === c) d = x; } }); if (!d) throw new Error(`src/lang/${c}.js: I18N.add('${c}', …) is missing`); return [c, d]; });
  const keys = [...new Set(L.flatMap(([, d]) => Object.keys(d.texts)))];
  for (const [c, d] of L) for (const k of keys) if (/\n/.test(k + (d.texts[k] || ''))) throw new Error(`line break in a text (${c}): ${k}`);
  return `/* ---- languages (packed from src/lang) ---- */\nI18N.pack(${JSON.stringify(keys.join('\n'))}, [\n` + L.map(([c, d]) => { const { texts, ...rest } = d; return JSON.stringify([c, rest, keys.map(k => texts[k] === k ? '=' : texts[k] || '').join('\n')]); }).join(',\n') + ']);\n';
})();
// drawing of the machines that are not the jaw: pieces of render.js, each in a file of its own, put in at the mark /*PLANTS*/
const DRAW = ['figure_draw','plant_draw','gyratory_draw','bench_draw','sizer_draw','mill_draw','vsi_draw','yard_draw'];
const srcOf = (n) => { const t = fs.readFileSync(`src/${n}.js`, 'utf8').replace(/^'use strict';\n/, ''); return n !== 'render' ? t : t.replace('  /*PLANTS*/\n', () => DRAW.filter(f => fs.existsSync(`src/${f}.js`)).map(srcOf).join('\n')); };
const js = order.map(n => `/* ---- ${n}.js ---- */\n` + srcOf(n) + (n === 'i18n' ? languages : '')).join('\n');
const FONTS = [
  ['Barlow Condensed', 400, 'barlow-condensed-latin-400-normal'], ['Barlow Condensed', 500, 'barlow-condensed-latin-500-normal'],
  ['Barlow Condensed', 600, 'barlow-condensed-latin-600-normal'], ['Barlow Condensed', 700, 'barlow-condensed-latin-700-normal'],
  ['Saira Stencil One', 400, 'saira-stencil-one-latin-400-normal'],
  ['Unbounded', 500, 'unbounded-latin-500-normal'], ['Unbounded', 800, 'unbounded-latin-800-normal']
];
// letters the latin files do not have, only fetched by the browser when a text uses them (unicode-range), so English is drawn as before:
// Polish and Turkish from the same fonts; Russian from Roboto Condensed (for Barlow Condensed) and Russo One (for the titles)
const EXTRA = [
  ...[400, 500, 600, 700].flatMap(w => [['Barlow Condensed', w, 'barlow-condensed-pl-' + w, 'pl'], ['Barlow Condensed', w, 'roboto-condensed-cyr-' + w, 'cyr'], ['Barlow Condensed', w, 'barlow-condensed-tr-' + w, 'tr']]),
  ['Saira Stencil One', 400, 'saira-stencil-one-pl-400', 'pl'], ['Saira Stencil One', 400, 'title-cyr-400', 'cyr'], ['Unbounded', 500, 'unbounded-pl-500', 'pl'], ['Unbounded', 500, 'unbounded-cyr-500', 'cyr'],
  ['Saira Stencil One', 400, 'saira-stencil-one-tr-400', 'tr'], ['Unbounded', 500, 'unbounded-tr-500', 'tr']
];
const RANGE = { pl: 'U+104-107,U+118-119,U+141-144,U+15A-15B,U+178-17C', tr: 'U+11E-11F,U+130,U+15E-15F', cyr: 'U+401,U+410-44F,U+451,U+2116' };
const fontCss = '<style>/* Fonts: SIL Open Font License 1.1, see THIRD_PARTY_NOTICES.md */\n' + FONTS.map(([fam, w, f]) =>
  `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`src/fonts/${f}.woff2`).toString('base64')}) format("woff2")}`).join('\n') + '\n' + EXTRA.map(([fam, w, f, r]) =>
  `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`src/fonts/${f}.woff2`).toString('base64')}) format("woff2");unicode-range:${RANGE[r]}}`).join('\n') + '</style>';
// starts with <!doctype html> + newline, so the kit's copyright line stays on its own line and building again (the iPhone
// build runs the kit build a second time) gives the same file instead of a second copyright line
let html = '<!doctype html>\n' + fs.readFileSync('src/shell.html', 'utf8').replace('<!--FONTS-->', () => fontCss);
html = html.trimEnd() + `\n<script>\n'use strict';\n/* Crusher Run: Quarry Simulator · Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved. */\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
// the measuring button (tools/perfpage.js) inside the app, only on a phone that has been switched to the beta channel (seven taps on the version in Settings): does nothing for players
{ const m = fs.readFileSync('tools/perfpage.js', 'utf8') + fs.readFileSync('tools/findpage.js', 'utf8') + fs.readFileSync('tools/platetest.js', 'utf8') + fs.readFileSync('tools/betatest.js', 'utf8').replace('/*COMPANIES*/{}', () => { const S = require('./tools/testcompanies.cjs'), o = {}; for (const k of ['money', 'pe900', 'pe1500', 'cone0', 'cone1', 'cone2']) o[k] = S[k]; return JSON.stringify(o).replace(/</g, '\\u003c'); }), i = html.lastIndexOf('</body>'), t = `<script>try{if(localStorage.getItem('rc_kit.channel')==='beta'&&localStorage.getItem('rc_kit.dev')==='1'){${m}}}catch(e){}</script>`; html = i > 0 ? html.slice(0, i) + t + '\n' + html.slice(i) : html + t; }
fs.writeFileSync('rock-crusher.html', html);
console.log('built', (html.length/1024).toFixed(0)+' KB');
// The Studio.grane intro (same as Stable Stack) comes from the studio kit (studio-kit/, settings in studio.config.json).
require('child_process').execFileSync(process.execPath, ['studio-kit/build/studio-build.mjs', '--no-game-build'], { stdio: 'inherit' });
// index.html = the same page, committed (rock-crusher.html is not): GitHub Pages and the live updates of the apps
// (branch live -> studio.grane.app/crusher/, Stable .github/games-live.json) use it.
fs.copyFileSync('rock-crusher.html', 'index.html');
console.log('index.html = rock-crusher.html');
