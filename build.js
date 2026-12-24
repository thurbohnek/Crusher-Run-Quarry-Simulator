// Crusher Run: Quarry Simulator · Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved. See LICENSE.
// Bundles src/ into one self-contained HTML file. The fonts (SIL OFL, src/fonts/) are embedded so the game works
// offline in the iPhone and Android apps and loads nothing from other sites.
const fs = require('fs');
const order = ['util','i18n','lang_de','phys','rocks','machine','sim','career','audio','look','render','game'];
const js = order.map(n => `/* ---- ${n}.js ---- */\n` + fs.readFileSync(`src/${n}.js`, 'utf8').replace(/^'use strict';\n/, '')).join('\n');
const FONTS = [
  ['Barlow Condensed', 400, 'barlow-condensed-latin-400-normal'], ['Barlow Condensed', 500, 'barlow-condensed-latin-500-normal'],
  ['Barlow Condensed', 600, 'barlow-condensed-latin-600-normal'], ['Barlow Condensed', 700, 'barlow-condensed-latin-700-normal'],
  ['Saira Stencil One', 400, 'saira-stencil-one-latin-400-normal'],
  ['Unbounded', 500, 'unbounded-latin-500-normal'], ['Unbounded', 800, 'unbounded-latin-800-normal']
];
const fontCss = '<style>/* Fonts: SIL Open Font License 1.1, see THIRD_PARTY_NOTICES.md */\n' + FONTS.map(([fam, w, f]) =>
  `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`src/fonts/${f}.woff2`).toString('base64')}) format("woff2")}`).join('\n') + '</style>';
// starts with <!doctype html> + newline, so the kit's copyright line stays on its own line and building again (the iPhone
// build runs the kit build a second time) gives the same file instead of a second copyright line
let html = '<!doctype html>\n' + fs.readFileSync('src/shell.html', 'utf8').replace('<!--FONTS-->', () => fontCss);
html = html.trimEnd() + `\n<script>\n'use strict';\n/* Crusher Run: Quarry Simulator · Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved. */\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
fs.writeFileSync('rock-crusher.html', html);
console.log('built', (html.length/1024).toFixed(0)+' KB');
// The Studio.grane intro (same as Stable Stack) comes from the studio kit (studio-kit/, settings in studio.config.json).
require('child_process').execFileSync(process.execPath, ['studio-kit/build/studio-build.mjs', '--no-game-build'], { stdio: 'inherit' });
// index.html = the same page, committed (rock-crusher.html is not): GitHub Pages and the live updates of the apps
// (branch live -> studio.grane.app/crusher/, Stable .github/games-live.json) use it.
fs.copyFileSync('rock-crusher.html', 'index.html');
console.log('index.html = rock-crusher.html');
