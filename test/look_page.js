// A small page with only the simulation and the drawing, for picture tests: the clock and the random numbers are fixed,
// so the same scene gives the same picture every time. Used by look_test.js and look_shot.js.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
// ref: a git revision to take render.js from (without look.js), or null for the files as they are now
function html(ref) {
  const rd = (n) => ref ? execFileSync('git', ['show', `${ref}:src/${n}.js`], { cwd: root, maxBuffer: 1e8 }).toString() : fs.readFileSync(path.join(root, 'src', n + '.js'), 'utf8');
  const bj = ref ? execFileSync('git', ['show', `${ref}:build.js`], { cwd: root }).toString() : fs.readFileSync(path.join(root, 'build.js'), 'utf8'), DR = /const DRAW = (\[[\s\S]*?\])/.exec(bj), rd0 = (n) => { try { return rd(n).replace(/^'use strict';\n/, ''); } catch (e) { return ''; } };   // (the other machines' drawing goes into render.js, as in the build)
  const order = eval(/const order = (\[[\s\S]*?\])/.exec(ref ? execFileSync('git', ['show', `${ref}:build.js`], { cwd: root }).toString() : fs.readFileSync(path.join(root, 'build.js'), 'utf8'))[1]);
  const js = order.filter(n => n !== 'audio' && n !== 'game').map(n => { const t = rd(n).replace(/^'use strict';\n/, ''); return n === 'render' && DR ? t.replace('  /*PLANTS*/\n', () => eval(DR[1]).map(rd0).join('\n')) : t; }).join('\n');
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><canvas id="cv"></canvas><script>
let __s = 1, __t = 1000; const __seed = (v) => { __s = v; }; Math.random = () => { __s = (__s * 16807) % 2147483647; return __s / 2147483647; };
const __now = performance.now.bind(performance); performance.now = () => __t; window.requestIdleCallback = () => 0;
</script><script>'use strict';
${js.replace(/<\/script/gi, '<\\/script')}
const cv = document.getElementById('cv'); let S = null; const sims = {};   // the same plant is used again for the next picture (the simulation takes longest)
// o: tier, day, weather, hour, up, secs, w, h, dpr, view: 'near' | 'all' | {zoom, dx, dy}, look
window.scene = (o) => {
  __seed(7); __t = 1000;
  if (typeof Look !== 'undefined') Look.set(o.look || 'classic');
  if (!window.__init) { Render.init(cv); window.__init = 1; }
  const s = Career.newGame('Rockside'); s.seed = 9; s.day = o.day || 12; s.tier = o.tier; s.plates0 = 0.3; if (o.wear !== undefined) { const n = Math.max(6, Math.round((Machine.G.BOT - Machine.G.TOP) / (TIERS[o.tier].pitch / Machine.mmpxOf(TIERS[o.tier])))); s.wearM = Array.from({ length: n }, (_, i) => o.wear * (0.25 + 0.95 * Math.pow(i / (n - 1), 1.3))); s.wearF = s.wearM.map(v => v * 0.9); }   // like a real one: most at the bottom if (o.css) s.css = o.css; if (o.quarry) s.quarry = o.quarry; Object.assign(s.up, { loader: Math.min(o.tier, 3) }, o.up || {});
  const w = Object.assign({}, Career.weather(s, s.day)); if (o.weather) { w.kind = o.weather; w.wet = w.kind === 'rain' || w.kind === 'snow' ? 1 : w.kind === 'fog' ? 0.4 : 0; }
  const key = JSON.stringify([o.wear, o.tier, o.secs, o.up, o.truck, o.day, o.css, o.quarry]), had = sims[key];
  if (had) { had.sim.weather = w; had.sim.pileT = o.pile || had.pile; S = { sim: had.sim, s: had.s, w, o }; return shoot(o); }
  const sim = new Sim(s, { seed: 4242, weather: w }); S = { sim, s, w, o };
  const M = [MATS.marmor, MATS.gneis, MATS.skifer], mats = () => M[(sim.rng() * 3) | 0], feed = () => { const it = []; for (let i = 0; i < Sim.truckBuckets(s.up.loader); i++) it.push(...sim.makeLoad(mats, 0.22)); sim.callLoader(it, false); };
  sim.start(); feed(); for (let i = 0; i < (o.secs || 9) * 120; i++) { sim.step(1 / 120); sim.fx.length = i > (o.secs || 9) * 120 - 60 ? sim.fx.length : 0; if (sim.m.state !== 'run' && sim.m.timer <= 0) sim.start(); if (sim.feederRoom() && sim.loader.cd <= 0 && !sim.loader.busy) feed(); }
  if (o.truck !== undefined) { feed(); sim.loader.t = o.truck; }
  sims[key] = { sim, s, pile: sim.pileT }; if (o.pile) sim.pileT = o.pile;
  return shoot(o);
};
const shoot = (o) => {
  // what earlier pictures left in the air (dust, sparks) is blown away, and this moment's own is put back
  const sim = S.sim, rec = Object.values(sims).find(r => r.sim === sim); rec.fx = rec.fx || sim.fx.map(e => Object.assign({}, e)); sim.fx.length = 0;
  Render.resize(100, 200, 1); for (let i = 0; i < 2; i++) Render.frame(sim, S.s, S.w, { dt: 9, hour: 9, time: 0, shake: 0 });
  sim.fx.push(...rec.fx.map(e => Object.assign({}, e))); __seed(7); __t = 1000;
  const W = o.w || 390, H0 = o.h || 844, w1 = Math.min(W, H0 * 9 / 16), h1 = Math.max(w1 * 16 / 9, Math.min(H0, w1 * 2.3));
  Render.resize(w1, h1, o.dpr || 2); cv.style.width = w1 + 'px'; cv.style.height = h1 + 'px';
  Render.resetView(); if (o.view === 'all') Render.showAll(sim); else if (o.view && o.view.pull !== undefined) Render.pullOut(sim, o.view.pull); else if (o.view && o.view.zoom) { Render.zoomAt(sim, 360, 640, o.view.zoom); Render.panBy(sim, o.view.dx || 0, o.view.dy || 0); }
  sim.lift = o.lift && sim.rocks.length ? ((b) => ({ b, ax: b.x, ay: b.y - b.rock.rad * 1.5, hx: b.x + 20 }))(sim.rocks.filter(b => b.x < 460 && b.y < 420).reduce((a, b) => b.rock.rad > a.rock.rad ? b : a)) : null; if (o.look_ && o.look_.x !== undefined) Render.lookAt(sim, o.look_.x, o.look_.y, o.look_.Z);
  for (let i = 0; i < (o.frames || 60); i++) { __t += 16; window.draw(0.016); }
};
window.draw = (dt) => { Render.frame(S.sim, S.s, S.w, Object.assign({ dt, hour: S.o.hour || 9, time: __t / 1000, shake: 0 }, S.o.opt)); S.sim.fx.length = 0; };
window.S = () => S;
window.pixels = () => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode.apply(null, d.subarray(i, i + 32768)); return btoa(s); };
// ms per frame, the picture forced out each time
window.timeIt = (n) => { const g = cv.getContext('2d'); const a = []; for (let i = 0; i < n; i++) { __t += 16; const t0 = __now(); window.draw(0.016); g.getImageData(0, 0, 1, 1); a.push(__now() - t0); } a.sort((x, y) => x - y); return a[n >> 1]; };
</script>`;
}
module.exports = { html };
