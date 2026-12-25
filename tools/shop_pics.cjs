// The pictures of the machines in the shop (Equipment → Crushers): each machine is run for a moment and drawn by the game's own
// drawing, New and Classic, cut out and stored small in src/shop_pics.js. Run it again when a machine's drawing has changed:
//   node tools/shop_pics.cjs [ids,comma | none] [sheet.jpg]    (under flock /tmp/pw.lock when others use the browser)
// ids: only these, the others are kept as they are. sheet.jpg: all of them on one picture, to look at.
process.chdir(require('path').join(__dirname, '..'));
const { chromium } = require('playwright'), fs = require('fs'), { html } = require('../test/look_page'), OUT = 'src/shop_pics.js';
const PW = 340, PH = 255, Q = 0.72;
// jaws: [x, y, zoom] of the middle of the picture (Render.lookAt); machines: the part of it in its own units
const CONE = [-820, -600, 820, 630], PICS = {
  T0: { tier: 0 }, T1: { tier: 1 }, T2: { tier: 2 }, T3: { tier: 3 }, T4: { tier: 4 },
  kjegle: { st: 'cone', box: CONE, up: { kjegle: true, cone: 0 } }, cone1: { st: 'cone', box: CONE, up: { kjegle: true, cone: 1 } }, cone2: { st: 'cone', box: CONE, up: { kjegle: true, cone: 2 } },
  hsi: { st: 'hsi' }, vsi: { st: 'vsi' }, mill: { st: 'mill' }, sizer: { st: 'sizer' }, rolls: { st: 'rolls' }, gyr: { st: 'gyr' } };
const BOX = JSON.parse(process.env.BOX || 'null') || {};
const extra = `<script>
window.shopPic = (o) => {
  Look.set(o.look); if (!window.__init) { Render.init(cv); window.__init = 1; }
  const w = { kind: 'sun', wet: 0, wind: 0.3, temp: 14 }, c = document.createElement('canvas'); c.width = ${PW}; c.height = ${PH}; let R;
  if (o.tier !== undefined) {
    const V = o.box || [330, 600, 0.52]; __seed(7); scene({ tier: o.tier, look: o.look, weather: 'sun', secs: 11, day: 60, hour: 9.5, up: { hydro: o.tier > 0, loader: 0 }, w: 390, h: 844, frames: 1 });
    const s = window.S(), Z = V[2]; Render.lookAt(s.sim, V[0], V[1], Z); for (let i = 0; i < 120; i++) { __t += 16; Render.frame(s.sim, s.s, s.w, { dt: 0.016, hour: 9.5, time: __t / 1000, shake: 0 }); }
    const f = cv.width / 720; R = [0, 640 * f - cv.width * ${PH / PW} / 2, cv.width, cv.width * ${PH / PW}]; const C = Render.camFor(s.sim); window.last = [C.Z, C.ox, C.oy, cv.width, cv.height];
  } else {
    const s = Career.newGame('Rockside'); s.seed = 9; s.day = 60; s.tier = 3; Object.assign(s.up, { sikt: true, kjegle: true, vsi: true }, o.up || {});
    const D = Stations.get(o.st), sim = D.make(s, { seed: 7, weather: w }), V = typeof D.ui.views === 'function' ? D.ui.views(sim) : D.ui.views, b = o.box || Object.values(V)[0];
    for (let i = 0; i < 16 * 120; i++) { sim.step(1 / 120); if (i < 15.4 * 120) sim.fx.length = 0; }
    Render.resize(390, 844, 2); const H = 720 * cv.height / cv.width, h = 720 * ${PH / PW}, Z = Math.min(720 / (b[2] - b[0]), h / (b[3] - b[1])), C = { Z, ox: 360 - (b[0] + b[2]) / 2 * Z, oy: H / 2 - (b[1] + b[3]) / 2 * Z };
    for (let i = 0; i < 90; i++) { __t += 16; if (i % 3 === 0) sim.step(1 / 120); Render.station(sim, C, w, { dt: 0.016, hour: 9.5, time: __t / 1000, shake: 0 }); }
    const f = cv.width / 720; R = [0, (H - h) / 2 * f, cv.width, h * f]; if (sim.dispose) sim.dispose();
  }
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, ...R, 0, 0, ${PW}, ${PH}); return c.toDataURL('image/webp', ${Q});
};
</script>`;
(async () => {
  const [ids, sheet] = process.argv.slice(2), had = {}; if (fs.existsSync(OUT)) new Function('o', fs.readFileSync(OUT, 'utf8') + ';Object.assign(o, SHOP_PICS)')(had);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 }); let err = 0; p.on('pageerror', e => { err++; console.log('ERR', e.stack.slice(0, 500)); });
  // look_page takes render.js as it is: put the other machines' drawing in, as build.js does
  const DRAW = eval(/const DRAW = (\[[\s\S]*?\])/.exec(fs.readFileSync('build.js', 'utf8'))[1]).filter(n => fs.existsSync(`src/${n}.js`));
  await p.setContent(html(null).replace('  /*PLANTS*/\n', () => DRAW.map(n => fs.readFileSync(`src/${n}.js`, 'utf8').replace(/^'use strict';\n/, '')).join('\n')) + extra);
  const o = {}, save = () => { for (const id in PICS) if (had[id] && had[id].classic) o[id] = had[id]; fs.writeFileSync(OUT, `// Made by tools/shop_pics.cjs from the game's own drawing: do not edit by hand\nconst SHOP_PICS = {\n${Object.entries(o).map(([k, v]) => `  ${k}: { new: '${v.new}',\n    classic: '${v.classic}' }`).join(',\n')}\n};\n`); };
  if (ids !== 'none') for (const id of ids && ids !== 'every' ? ids.split(',') : Object.keys(PICS)) for (const look of ['new', 'classic']) {
    const t = Date.now(), u = await p.evaluate(o => shopPic(o), Object.assign({ look }, PICS[id], BOX[id] ? { box: BOX[id] } : {})); (had[id] = had[id] || {})[look] = u; console.log(id, look, (u.length / 1024).toFixed(1) + ' KB', Date.now() - t + ' ms'); if (look === 'classic') save();
  }
  save();
  if (sheet) {
    const n = Object.keys(o).length, u = await p.evaluate(async ([o, n, PW, PH]) => { const c = document.createElement('canvas'), W = PW / 1.3 | 0, H = PH / 1.3 | 0; c.width = W * 4; c.height = H * Math.ceil(n / 2); const g = c.getContext('2d'); let i = 0; for (const id in o) for (const k of ['new', 'classic']) { const m = new Image(); m.src = o[id][k]; await m.decode(); g.drawImage(m, (i % 4) * W, (i >> 2) * H, W, H); i++; } return c.toDataURL('image/jpeg', 0.9); }, [o, n, PW, PH]); fs.writeFileSync(sheet, Buffer.from(u.split(',')[1], 'base64'));
  }
  await b.close(); process.exit(err ? 1 : 0);
})();
