// Builds playable/index.html: one page to try the new machines on. It bundles the game's own src modules as they are,
// plus the new machines and playable/page.js. The game's files are not changed: what render.js keeps to itself is lent
// out by the few text edits below, made on the copy in the bundle. Run: node playable/build.js
const fs = require('fs'), path = require('path'), S = path.join(__dirname, '../src'), rd = (f) => fs.readFileSync(f, 'utf8');
const src = (n) => rd(`${S}/${n}.js`).replace(/^'use strict';\n/, '');
const once = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('render.js has changed, not found once: ' + a); return t.replace(a, () => b); };
let r = src('render');
r = once(r, '  return { init, resize, decalFit,', `  return { X: { off, drop, pat, tex, bolt, painted, steelFill, rgb, mixc, drawRock, drawRockShadows, drawParts, drawFeeder, drawBelt, drawStacker, drawTruck, drawFxBack, drawFxFront, drawSceneCached, consumeFx, sweepSprites, sweepPiles, lightAt, layers, view, seen, buildBg, buildRange, buildFace, buildGravel, fxp, Look,
    get ctx() { return ctx; }, get QK() { return QK; }, set QK(v) { QK = v; }, get RS() { return RS; }, get H() { return H; }, get cv() { return cv; }, tick(b) { spriteBudget = b; frameNo++; lowQ = false; }, fresh() { layerGen++; } }, init, resize, decalFit,`);
r = once(r, 'for (const x of [-700, -380, -90]) { g.fillStyle', 'for (const x of []) { g.fillStyle');   // (the posts of the jaw operator's platform)
const js = ['util', 'i18n', 'lang_de', 'phys', 'rocks', 'machine', 'sim', 'career', 'audio', 'look'].map(src).concat(r, ['msim', 'impactor'].concat(fs.existsSync(`${S}/rolls.js`) ? ['rolls'] : []).map(src), rd(path.join(__dirname, 'page.js'))).join('\n');
const F = [['Barlow Condensed', 500, 'barlow-condensed-latin-500-normal'], ['Barlow Condensed', 600, 'barlow-condensed-latin-600-normal'], ['Barlow Condensed', 700, 'barlow-condensed-latin-700-normal'], ['Saira Stencil One', 400, 'saira-stencil-one-latin-400-normal']];
const css = '<style>/* Fonts: SIL Open Font License 1.1 */\n' + F.map(([f, w, n]) => `@font-face{font-family:"${f}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`${S}/fonts/${n}.woff2`).toString('base64')}) format("woff2")}`).join('\n') + '</style>';
const html = rd(path.join(__dirname, 'shell.html')).replace('<!--FONTS-->', () => css).trimEnd() + `\n<script>\n'use strict';\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
fs.writeFileSync(path.join(__dirname, 'index.html'), html); console.log('playable/index.html', (html.length / 1024).toFixed(0) + ' KB');
