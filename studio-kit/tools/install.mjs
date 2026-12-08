// Puts the studio kit into a game repo (or updates it there).
//   node <path to studio-kit>/tools/install.mjs <game repo> [--no-workflows]
//   --no-workflows: leave .github/workflows alone (a game that still builds its apps with its own workflows and so far
//   only uses part of the kit, e.g. "modules": ["intro"])
// - copies the kit to <game>/studio-kit/ (runtime, build, apps, ci, tools, site, supabase; no tests, no .git)
// - copies the workflows to <game>/.github/workflows/ (studio-*.yml; existing ones are replaced)
// - creates studio.config.json from the example if the game has none, and adds .studio/ and /dist/ to .gitignore (only the root dist/: app/dist/index.html is committed in some games as the live-update page)
// The game repo then carries its own copy, so a public game repo needs no access to the private kit repo.
// Run it again after the kit has changed; the copy's version is in studio-kit/package.json.
import fs from 'node:fs';
import path from 'node:path';
const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argv = process.argv.slice(2), noWf = argv.includes('--no-workflows');
const game = path.resolve(argv.find(a => !a.startsWith('--')) || '.');
if (!fs.existsSync(game)) { console.error('No such folder: ' + game); process.exit(1); }
const dst = path.join(game, 'studio-kit');
fs.rmSync(dst, { recursive: true, force: true });
for (const d of ['runtime', 'build', 'apps', 'ci', 'tools', 'site', 'supabase']) fs.cpSync(path.join(kit, d), path.join(dst, d), { recursive: true });
for (const f of ['package.json', 'README.md', 'studio.config.example.json']) fs.copyFileSync(path.join(kit, f), path.join(dst, f));
if (!noWf) { const wf = path.join(game, '.github', 'workflows'); fs.mkdirSync(wf, { recursive: true });
  for (const f of fs.readdirSync(path.join(kit, 'ci', 'workflows'))) fs.copyFileSync(path.join(kit, 'ci', 'workflows', f), path.join(wf, f)); }
const cfg = path.join(game, 'studio.config.json');
if (!fs.existsSync(cfg)) { fs.copyFileSync(path.join(kit, 'studio.config.example.json'), cfg); console.log('created studio.config.json – fill it in'); }
const gi = path.join(game, '.gitignore'); let g = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
for (const l of ['.studio/', '/dist/', 'studio-kit/node_modules/']) if (!g.split('\n').some(x => x === l || (l === '/dist/' && x === 'dist/'))) g += (g.endsWith('\n') || !g ? '' : '\n') + l + '\n';
fs.writeFileSync(gi, g);
const v = JSON.parse(fs.readFileSync(path.join(kit, 'package.json'), 'utf8')).version;
console.log(`studio-kit ${v} installed in ${game} (studio-kit/${noWf ? '' : ' + .github/workflows/studio-*.yml'})`);
