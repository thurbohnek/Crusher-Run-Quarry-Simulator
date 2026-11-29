#!/usr/bin/env node
// Studio kit build: the game's own single-file build + the kit runtime -> dist/index.html
// (the page that goes to the website and into the iPhone/Android apps).
//
//   node studio-kit/build/studio-build.mjs              (run from the game repo root)
//   node studio-kit/build/studio-build.mjs --demo       demo for catalogues (no cloud, ads, purchases, live updates)
//   node studio-kit/build/studio-build.mjs --release    also runs the release check (stops on admob.test=true etc.)
//   options: --config <file> (default studio.config.json)  --no-game-build  --out <file>
//
// What it does: runs game.buildCmd, reads game.html, puts in <head>:
//   <meta name="studio-game">, <meta name="studio-version">, <meta name="studio-native"> (live updates check these),
//   window.STUDIO_CONFIG and the kit runtime (runtime/*.js in name order) before the game's first script,
//   and a copyright line. The game's code itself is not changed.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { checkRelease } from '../tools/check-release.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const flag = n => args.includes(n);
const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const root = process.cwd();
const cfgFile = path.resolve(root, opt('--config', 'studio.config.json'));
if (!fs.existsSync(cfgFile)) { console.error('Missing ' + cfgFile + ' (copy studio-kit/studio.config.example.json)'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const demo = flag('--demo');
const game = cfg.game || {};

if (game.buildCmd && !flag('--no-game-build')) { console.log('> ' + game.buildCmd); execSync(game.buildCmd, { cwd: root, stdio: 'inherit' }); }
const src = path.resolve(root, game.html || 'index.html');
let html = fs.readFileSync(src, 'utf8');

// public config only: strip $comment keys
const clean = o => Array.isArray(o) ? o.map(clean) : (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('$')).map(([k, v]) => [k, clean(v)])) : o);
const pub = clean(cfg); delete pub.game;

// cfg.modules = only these parts of the runtime (core is always in), e.g. ["intro"] for a game that only uses the intro
// so far. Names are the file names without number: core, intro, cloud, login-backup, flags, age, ads, iap,
// live-update, screen, app, cloud-ui. Default: all.
const modName = f => f.replace(/^\d+-/, '').replace(/\.js$/, '');
const allMods = fs.readdirSync(path.join(kit, 'runtime')).filter(f => f.endsWith('.js')).sort();
const wanted = Array.isArray(cfg.modules) ? new Set(['core', ...cfg.modules]) : null;
if (wanted) for (const m of wanted) if (!allMods.some(f => modName(f) === m)) { console.error('Unknown kit module in studio.config.json "modules": ' + m); process.exit(1); }
let runtime = allMods.filter(f => !wanted || wanted.has(modName(f)))
  .map(f => fs.readFileSync(path.join(kit, 'runtime', f), 'utf8')).join('\n');
// fonts the runtime uses (intro): /*@FONT:file.woff*/ -> base64 of runtime/fonts/file.woff
runtime = runtime.replace(/\/\*@FONT:([\w.-]+)\*\//g, (m, f) => fs.readFileSync(path.join(kit, 'runtime', 'fonts', f)).toString('base64'));
let esbuild = null;
try { const require = createRequire(import.meta.url); esbuild = require('esbuild'); } catch { try { esbuild = createRequire(path.join(root, 'x.js'))('esbuild'); } catch {} }
if (esbuild && !flag('--debug')) runtime = esbuild.transformSync(runtime, { loader: 'js', minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8' }).code;

const version = String(cfg.version || '0');
const esc = s => String(s).replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));
const year = new Date().getFullYear();
const head = [
  `<meta name="studio-game" content="${esc(cfg.id)}">`,
  `<meta name="studio-version" content="${esc(version)}">`,
  `<meta name="studio-native" content="${esc((cfg.requiresNative || []).join(','))}">`,
  `<meta name="studio-kit" content="${esc(JSON.parse(fs.readFileSync(path.join(kit, 'package.json'), 'utf8')).version)}">`,
].join('\n');
const MS = '<!--studio-kit:start-->', ME = '<!--studio-kit:end-->';
const script = MS + '<script data-studio-kit>window.STUDIO_CONFIG=' + JSON.stringify(pub).replace(/</g, '\\u003c') + ';' + (demo ? 'window.STUDIO_DEMO=1;' : '') + '\n' + runtime.replace(/<\/script/gi, '<\\/script') + '\n</script>' + ME;

// The kit's script tag is <script data-studio-kit> (not a bare <script>), so tools that look for the game's first
// "<script>" (e.g. Molten Mill's Node test harness) still find the game's own code.
// a page that was built with the kit before (the game's single file is also its own output, e.g. index.html ->
// index.html): take the old kit parts out first, so building again replaces them instead of adding a second copy
html = html.replace(/\n?<!--studio-kit:start-->[\s\S]*?<!--studio-kit:end-->\n?/g, '\n').replace(/\n?<!-- [^\n]* © \d{4} Studio\.grane\. All rights reserved\. -->(?=\n)/, '');

// a page without its own document skeleton (claude.ai artifact style) gets one
if (!/<html[\s>]/i.test(html)) {
  html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">\n</head>\n<body>\n' + html + '\n</body>\n</html>\n';
}
if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, m => m + '\n' + MS + head + ME);
else html = html.replace(/<html[^>]*>/i, m => m + '\n<head>\n' + MS + head + ME + '\n</head>');
// the kit must exist before the game's first script runs
const firstScript = html.search(/<script(?![^>]*type=["'](?:application\/ld\+json|text\/template)["'])[^>]*>/i);
if (firstScript >= 0) html = html.slice(0, firstScript) + script + '\n' + html.slice(firstScript);
else html = html.replace(/<\/body>/i, script + '\n</body>');
html = html.replace(/^(<!doctype html>)?/i, (m) => (m || '<!doctype html>') + `\n<!-- ${cfg.fullName || cfg.name} © ${year} Studio.grane. All rights reserved. -->`);

const out = path.resolve(root, opt('--out', demo ? 'dist/demo/index.html' : (game.out || 'dist/index.html')));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`studio build${demo ? ' (demo)' : ''}: ${cfg.id} ${version}${wanted ? ' [' + [...wanted].join(',') + ']' : ''} -> ${path.relative(root, out)} (${Math.round(html.length / 1024)} KB, kit runtime ${Math.round(runtime.length / 1024)} KB)`);

// app.page: the page the native apps use when it differs from the website page (e.g. the game's own app build
// that builds the fonts in). app.buildCmd makes it from the kit-built page.
const app = cfg.app || {};
let checkHtml = html;
if (app.page && !demo) {
  if (app.buildCmd && !flag('--no-game-build')) { console.log('> ' + app.buildCmd); execSync(app.buildCmd, { cwd: root, stdio: 'inherit' }); }
  const ap = path.resolve(root, app.page);
  if (!fs.existsSync(ap)) { console.error('::error::app.page ' + app.page + ' was not made (app.buildCmd)'); process.exit(1); }
  checkHtml = fs.readFileSync(ap, 'utf8');
  console.log('app page: ' + app.page);
}

if (flag('--release')) {
  const problems = checkRelease(cfg, checkHtml, root);
  if (problems.length) { problems.forEach(p => console.error('::error::' + p)); process.exit(1); }
  console.log('release check: OK');
}
