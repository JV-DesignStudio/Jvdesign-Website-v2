#!/usr/bin/env node
/**
 * scripts/generate-clean-url-stubs.js
 *
 * GitHub Pages serves a root-level `name.html` at the clean URL `/name`.
 * The studio uses that to keep short links like /about and /pocket-crew-privacy
 * working, but some indexable clean URLs have no root stub, so /echo, /gallery
 * and the app privacy pages returned 404 while the real page sat under /pages/.
 *
 * This generates the missing thin noindex redirect stubs. It only creates a
 * stub when the root file does not already exist, so hand-written pages and
 * folders are never overwritten. Run: node scripts/generate-clean-url-stubs.js
 * Check (CI): node scripts/generate-clean-url-stubs.js --check
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// Clean URL -> real page. Keep in sync with the sitemap's clean URLs.
const ROUTES = {
  '/echo': '/pages/echo.html',
  '/ember': '/pages/ember.html',
  '/lumo': '/pages/lumo.html',
  '/pip': '/pages/pip.html',
  '/stardust': '/pages/stardust.html',
  '/xp-rules': '/pages/xp-rules.html',
  '/gallery': '/pages/gallery.html',
  '/press': '/pages/press.html',
  '/videos': '/pages/videos.html',
  '/3d-builders': '/pages/3d-builders.html',
  '/discovery_session': '/pages/discovery_session.html',
  '/merch': '/pages/merch.html',
  '/arcade-privacy': '/pages/arcade-privacy.html',
  '/biscuit-tin-privacy': '/pages/biscuit-tin-privacy.html',
  '/cozy-cafe-privacy': '/pages/cozy-cafe-privacy.html',
  '/game-maker-privacy': '/pages/game-maker-privacy.html',
  '/pocket-crew-privacy': '/pages/pocket-crew-privacy.html',
  '/questlog-privacy': '/pages/questlog-privacy.html',
  '/sky-high-squirt-privacy': '/pages/sky-high-squirt-privacy.html',
};

const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob: https://www.googletagmanager.com https://www.google-analytics.com https://subscribe-forms.beehiiv.com; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://placehold.co https://img.itch.zone https://img.youtube.com https://unavatar.io https://labs.phaser.io https://www.googletagmanager.com https://www.google-analytics.com; media-src 'self' blob:; connect-src 'self' blob: ws://localhost:8788 ws://127.0.0.1:8788 https://share.jvdesignstudio.co.uk wss://share.jvdesignstudio.co.uk https://www.google-analytics.com https://region1.google-analytics.com https://labs.phaser.io https://is.gd https://formspree.io https://subscribe-forms.beehiiv.com https://api.beehiiv.com; frame-src 'self' blob: https://www.youtube.com https://www.youtube-nocookie.com https://itch.io https://subscribe-forms.beehiiv.com; object-src 'none'; base-uri 'self'; form-action 'self' https://formspree.io https://subscribe-forms.beehiiv.com; worker-src 'self' blob:; child-src 'self' blob: https://subscribe-forms.beehiiv.com";

function stubFor(clean, target) {
  const name = clean.replace(/^\//, '');
  const canonical = 'https://jvdesignstudio.co.uk' + clean;
  const label = name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${canonical}">
<meta http-equiv="refresh" content="0;url=${target}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${label} | JVDesignStudio</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf8f2;color:#1a1208;font-family:Inter,system-ui,sans-serif;text-align:center;padding:24px}a{color:#4e7d80;font-weight:700}</style>
</head>
<body>
<p>${label} has moved to <a href="${target}">${target}</a>. Redirecting...</p>
</body>
</html>
`;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const missing = [];
  const drift = [];
  const created = [];

  for (const [clean, target] of Object.entries(ROUTES)) {
    const name = clean.replace(/^\//, '') + '.html';
    const file = path.join(ROOT, name);
    const targetFile = path.join(ROOT, target.replace(/^\//, ''));
    if (!fs.existsSync(targetFile)) {
      console.log('  [FAIL] ' + clean + ' target missing: ' + target);
      process.exitCode = 1;
      continue;
    }
    if (!fs.existsSync(file)) {
      missing.push(name);
      if (!checkOnly) {
        fs.writeFileSync(file, stubFor(clean, target));
        created.push(name);
      }
      continue;
    }
    const have = fs.readFileSync(file, 'utf8');
    if (have !== stubFor(clean, target)) {
      drift.push(name);
      if (!checkOnly) fs.writeFileSync(file, stubFor(clean, target));
    }
  }

  if (checkOnly) {
    if (missing.length) {
      console.log('  [FAIL] missing clean-URL stubs (' + missing.length + '): ' + missing.join(', '));
      process.exitCode = 1;
    }
    if (drift.length) {
      console.log('  [FAIL] stubs out of date (' + drift.length + '): ' + drift.join(', '));
      process.exitCode = 1;
    }
    if (!missing.length && !drift.length) console.log('  [PASS] ' + Object.keys(ROUTES).length + ' clean-URL stubs in sync');
    return;
  }

  const changed = created.concat(drift);
  console.log('  [OK] ' + Object.keys(ROUTES).length + ' clean-URL routes; ' + (changed.length ? 'updated ' + changed.join(', ') : 'no changes needed'));
}

main();
