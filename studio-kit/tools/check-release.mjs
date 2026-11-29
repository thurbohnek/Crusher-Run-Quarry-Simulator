// Release check ("sjekkliste før innsending"): things that cost Stable a rejected or broken release.
// Used by studio-build.mjs --release and the iOS/Android workflows when uploading.
//   node studio-kit/tools/check-release.mjs   (from the game repo root, after a build)
import fs from 'node:fs';
import path from 'node:path';

export function checkRelease(cfg, html, root) {
  const p = [];
  const a = cfg.admob || {};
  if (a.test) p.push('admob.test is true in studio.config.json: real players would get test ads. Set it to false.');
  if (!cfg.id || !/^[a-z][a-z0-9-]{1,30}$/.test(cfg.id)) p.push('id must be a short lowercase name (a-z, 0-9, -).');
  if (!cfg.storagePrefix) p.push('storagePrefix is missing (the cloud save copies the keys with this prefix).');
  if (!/^\d+(\.\d+){0,2}$/.test(String(cfg.version || ''))) p.push('version must look like 1.0 or 1.0.3.');
  if (!(cfg.ios && cfg.ios.bundleId)) p.push('ios.bundleId is missing.');
  if (!(cfg.android && cfg.android.package)) p.push('android.package is missing.');
  const prods = [...((cfg.products || {}).consumable || []), ...((cfg.products || {}).oneTime || [])];
  if (prods.length && !(cfg.revenuecat && (cfg.revenuecat.ios || cfg.revenuecat.android))) p.push('products are listed but no RevenueCat key is set.');
  if (html && /fonts\.googleapis\.com/.test(html)) p.push('the page loads Google Fonts: build the font in (no player data to Google, works offline).');
  if (html && !/<meta name="viewport"[^>]*viewport-fit=cover/.test(html)) p.push('viewport meta without viewport-fit=cover (notch / home bar).');
  // What's New for every store language (Apple stops the submission otherwise)
  const asc = path.join(root || '.', '.github/asc', String(cfg.version) + '.json');
  if (fs.existsSync(asc)) {
    const j = JSON.parse(fs.readFileSync(asc, 'utf8'));
    const langs = cfg.storeLanguages || ['en-US'];
    if (j.whatsNew) langs.forEach(l => { if (!j.whatsNew[l]) p.push(`What's New is missing for ${l} in .github/asc/${cfg.version}.json.`); });
  }
  return p;
}

if (process.argv[1] && process.argv[1].endsWith('check-release.mjs')) {
  const root = process.cwd();
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'studio.config.json'), 'utf8'));
  const out = path.join(root, (cfg.app && cfg.app.page) || (cfg.game && cfg.game.out) || 'dist/index.html');
  const html = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  const p = checkRelease(cfg, html, root);
  p.forEach(x => console.error('::error::' + x));
  console.log(p.length ? p.length + ' problem(s)' : 'release check: OK');
  process.exit(p.length ? 1 : 0);
}
