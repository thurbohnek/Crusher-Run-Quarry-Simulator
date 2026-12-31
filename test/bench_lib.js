// The src files put together into one plain node module (inside vm the engine runs much slower): require('./bench_lib')
const fs = require('fs'), path = require('path'), os = require('os');
const S = path.join(__dirname, '../src'), files = ['util', 'phys', 'rocks', 'machine', 'hand', 'sim', 'career', 'stations', 'msim', 'impactor', 'rolls', 'sizer', 'mill'].filter(f => fs.existsSync(`${S}/${f}.js`));
const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-')), 'all.js');
fs.writeFileSync(f, "'use strict';\n" + files.map(n => fs.readFileSync(`${S}/${n}.js`, 'utf8')).join('\n') + '\nmodule.exports = { Machine, MATS, Sim, Career, Stations, MachineSim, Impactor, Hammers, Rolls, Sizer: typeof Sizer === "undefined" ? null : Sizer, TL };');
module.exports = require(f);
