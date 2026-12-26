// The machines with isPlant (cone.js, gyratory.js) in node: the source files put together into one ordinary module, so times are
// those of plain code (inside vm every global is slower). const X = require('./plant_load')()
const fs = require('fs'), os = require('os'), path = require('path');
module.exports = () => {
  const src = (n) => { const f = path.join(__dirname, '../src', n + '.js'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^'use strict';\n/, '') : ''; };
  const js = `'use strict';\nconst localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };\n` + ['util', 'phys', 'rocks', 'machine', 'hand', 'sim', 'stations', 'cone', 'gyratory'].map(src).join('\n') +
    `\nmodule.exports = { Phys, Poly, Rocks, MATS, Machine, Sim, Stations, ConeSim, Stuck, HandTools, CONES, CG, clamp, GyrSim: typeof GyrSim === 'undefined' ? null : GyrSim, GG: typeof GG === 'undefined' ? null : GG };`;
  const f = path.join(os.tmpdir(), `plant_${process.pid}.js`); fs.writeFileSync(f, js); try { return require(f); } finally { fs.unlinkSync(f); }
};
