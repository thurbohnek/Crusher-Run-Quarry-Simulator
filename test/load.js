// loads src files into one context for node tests
const fs = require('fs'), vm = require('vm'), path = require('path');
let n = 0;
module.exports = function load(files) {
  const ctx = { console, Math, Date, performance: require('perf_hooks').performance, Set, Map, JSON, Object, Array, Infinity, NaN, isFinite, parseInt, parseFloat, Number, String, Boolean, Error };
  vm.createContext(ctx);
  if (files.includes('sim.js') && !files.includes('hand.js')) files = files.flatMap(f => f === 'sim.js' ? ['hand.js', f] : [f]);   // (the tools sim.js is given)
  let code = files.map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n');
  // everything a file set defines: the names that are not there come out undefined
  const names = ['TAU', 'clamp', 'lerp', 'makeRng', 'Poly', 'Phys', 'fmt', 'Rocks', 'MATS', 'Machine', 'TIERS', 'Sim', 'Hand', 'TL', 'DAY_LEN', 'Career', 'UPGRADES', 'PRODUCTS', 'Stations', 'Plant', 'ConeSim', 'CONES', 'CG', 'MachineSim'].concat(module.exports.extra);
  code += '\n;this.__exports = {' + names.map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(',') + '};';
  // as an ordinary module it runs several times faster than in a vm context; LOADVM=1: the old way
  let X; if (process.env.LOADVM) { vm.runInContext(code, ctx, { filename: 'bundle.js' }); X = ctx.__exports; }
  else { const f = path.join(require('os').tmpdir(), `rc_load_${process.pid}_${n++}.js`); fs.writeFileSync(f, code.replace(/^this\.__exports = |;this\.__exports = /m, ';module.exports = ')); try { X = require(f); } finally { fs.unlinkSync(f); } } for (const k in X) if (X[k] === undefined) delete X[k];
  return X;
};
// more names to export (a test of a new machine: load.extra.push('MillSim'))
module.exports.extra = [];
// the game's own files without the drawing, in build order, with every machine there is: load(load.all())
module.exports.all = () => {
  const b = fs.readFileSync(path.join(__dirname, '../build.js'), 'utf8'), m = /const order = (\[[\s\S]*?\])/.exec(b);
  return eval(m[1]).filter(n => !['i18n', 'sounds', 'audio', 'look', 'look_machine', 'render', 'game'].includes(n) && fs.existsSync(path.join(__dirname, '../src', n + '.js'))).map(n => n + '.js');
};
