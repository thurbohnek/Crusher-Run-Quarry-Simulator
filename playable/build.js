// Crusher Run · Copyright (c) 2026 Ørjan Grane (Studio.grane). All rights reserved. See LICENSE.
// Builds playable/index.html: one page with the crushers that can be tried before they go into the game.
// It uses the game's own src/ files. The "New" look comes from src/look.js + src/render.js when the look is merged there;
// until then from playable/vendor/ (copied unchanged from branch look-day, 4be9c43). The game's files are not changed.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), rd = (f) => fs.readFileSync(path.join(R, f), 'utf8').replace(/^'use strict';\r?\n/, '');
const V = process.env.LOOK === 'src' && fs.existsSync(path.join(R, 'src/look.js')) ? 'src/' : 'playable/vendor/';
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('render.js has changed, not found once: ' + a); return s.replace(a, () => b); };
let render = rd(V + 'render.js');
render = swap(render, '  function viewInfo() { return view; }\n', '  function viewInfo() { return view; }\n' + rd('src/plant_draw.js') + (fs.existsSync(path.join(R, 'src/tower_draw.js')) ? rd('src/tower_draw.js') : ''));
render = swap(render, '  return { init, resize, decalFit,', '  return { plant: PlantKit, init, resize, decalFit,');
render = swap(render, '    const cam = C, mm = sim.mmpx, G = Machine.G, Z = cam.Z;', '    if (sim.isPlant) { g.setTransform(k * C.Z, 0, 0, k * C.Z, C.ox * k + sx, C.oy * k + sy); sim.near(g, C); return; }\n    const cam = C, mm = sim.mmpx, G = Machine.G, Z = cam.Z;');
const list = [['util'], ['phys'], ['rocks'], ['machine'], ['sim'], ['career'], ['cone'], ['tower'], ['audio']].map(([n]) => n).filter(n => fs.existsSync(path.join(R, `src/${n}.js`)));
const js = [...list.map(n => `/* ---- ${n}.js ---- */\n` + rd(`src/${n}.js`)), '/* ---- look.js ---- */\n' + rd(V + 'look.js'), '/* ---- render.js ---- */\n' + render, '/* ---- page.js ---- */\n' + rd('playable/page.js')].join('\n');
const FONTS = [['Barlow Condensed', 500, 'barlow-condensed-latin-500-normal'], ['Barlow Condensed', 600, 'barlow-condensed-latin-600-normal'], ['Barlow Condensed', 700, 'barlow-condensed-latin-700-normal'], ['Saira Stencil One', 400, 'saira-stencil-one-latin-400-normal']];
const css = FONTS.map(([f, w, n]) => `@font-face{font-family:"${f}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(R, `src/fonts/${n}.woff2`)).toString('base64')}) format("woff2")}`).join('\n');
const html = fs.readFileSync(path.join(__dirname, 'shell.html'), 'utf8').replace('/*FONTS*/', () => css).replace('/*JS*/', () => `'use strict';\n` + js.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(path.join(__dirname, 'index.html'), html); console.log('playable/index.html', (html.length / 1024).toFixed(0) + ' KB', V);
