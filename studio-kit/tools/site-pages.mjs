// Privacy, terms and delete-data pages for a game, from studio-kit/site/*.template.html (Stable's pages, Oct 31 2026).
//   node studio-kit/tools/site-pages.mjs <out-dir>     (from the game repo root; e.g. ../stable/site/molten)
// The templates still describe Stable's features (leaderboards, nicknames, sunflowers, rebirth, play statistics).
// The script lists every such line: rewrite them for the game BEFORE publishing (legal texts must match the game).
import fs from 'node:fs';
import path from 'node:path';
const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cfg = JSON.parse(fs.readFileSync('studio.config.json', 'utf8'));
const out = process.argv[2] || 'dist/site';
fs.mkdirSync(out, { recursive: true });
const site = String((cfg.site && (cfg.site.legal || cfg.site.live)) || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const check = /leaderboard|nickname|sunflower|rebirth|Hall of Fame|tournament|Stable|biome|pets?\b|songs?\b/i;
let warn = 0;
for (const f of ['privacy', 'terms', 'delete-data']) {
  const s = fs.readFileSync(path.join(kit, 'site', f + '.template.html'), 'utf8')
    .split('{{NAME}}').join(cfg.fullName || cfg.name).split('{{SITE}}').join(site).split('{{DATE}}').join(date);
  fs.writeFileSync(path.join(out, f + '.html'), s);
  s.split('\n').forEach((l, i) => { if (check.test(l.replace(/<[^>]+>/g, ''))) { warn++; console.log(`CHECK ${f}.html:${i + 1}: ${l.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)}`); } });
}
console.log(`pages written to ${out}; ${warn} line(s) still describe Stable's features – rewrite them for ${cfg.name}.`);
