// Builds the website's Rustfall page from the v12 Android app source.
//
//   games/rustfall.html            site wrapper + app markup (data-on, CSP hashes)
//   games/rustfall-game.css        app template stylesheet
//   assets/js/rustfall-game.js     sealed, minified app bundle
//   games/rustfall-audio-effects.js, games/fonts/, games/assets/
//
// Run from Jvdesign-Website-v2:  node scripts/build-rustfall-web.mjs
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const APP = join(ROOT, '..', 'rust-throne-app');
const SRC = join(APP, 'src');

const tpl = readFileSync(join(SRC, 'template.html'), 'utf8');
const manifest = JSON.parse(readFileSync(join(SRC, 'game', 'manifest.json'), 'utf8'));

// ── sprite asset data ────────────────────────────────────────────────
const { syncEnemyManifest } = await import(pathToFileURL(join(APP, 'tools', 'enemy-manifest.mjs')).href);
const { syncActorManifests } = await import(pathToFileURL(join(APP, 'tools', 'actor-manifest.mjs')).href);
const enemyAssetData = syncEnemyManifest({ root: APP });
const actorAssetData = syncActorManifests({ root: APP });
const spriteAssetData = {
  categories: {
    enemies: { manifest: enemyAssetData.manifest, available: enemyAssetData.available },
    heroes: { manifest: actorAssetData.manifests.heroes, available: actorAssetData.available.heroes },
    weapons: { manifest: actorAssetData.manifests.weapons, available: actorAssetData.available.weapons },
    items: { manifest: actorAssetData.manifests.items, available: actorAssetData.available.items },
  },
};

// ── game bundle (same assembly as rust-throne-app/sync-game.mjs) ─────
let js = manifest.map((f) => readFileSync(join(SRC, 'game', f), 'utf8')).join('');
const ASSET_TOKEN = '/*__SPRITE_ASSET_DATA__*/null';
if (!js.includes(ASSET_TOKEN)) throw new Error('sprite asset data token missing');
js = js.replace(ASSET_TOKEN, () => JSON.stringify(spriteAssetData));

const OLD = 'const RELEASE_BUILD = false;';
const NEW = 'const RELEASE_BUILD = true;';
if (js.includes(OLD)) js = js.replace(OLD, NEW);
if (!js.includes(NEW)) throw new Error('release seal failed');
try {
  const esbuild = require(join(APP, 'node_modules', 'esbuild'));
  const out = await esbuild.transform(js, { minify: true, target: ['es2020'] });
  js = out.code;
  if (out.warnings && out.warnings.length) console.warn('esbuild warnings:', out.warnings.map((w) => w.text).join('; '));
} catch (e) {
  console.warn('esbuild unavailable, writing unminified bundle:', e.message);
}
const gameOut = join(ROOT, 'assets', 'js', 'rustfall-game.js');
writeFileSync(gameOut, js, 'utf8');

// ── stylesheet ───────────────────────────────────────────────────────
const cleanDashes = (s) => s.replace(/\u2014/g, ' - ').replace(/\u2013/g, '-');
const cssMatch = /<style>([\s\S]*?)<\/style>/i.exec(tpl);
if (!cssMatch) throw new Error('template style block missing');
writeFileSync(join(ROOT, 'games', 'rustfall-game.css'), cleanDashes(cssMatch[1].trimStart()), 'utf8');

// ── audio, fonts, sprites ────────────────────────────────────────────
writeFileSync(join(ROOT, 'games', 'rustfall-audio-effects.js'), cleanDashes(readFileSync(join(SRC, 'audio-effects.js'), 'utf8')), 'utf8');
cpSync(join(SRC, 'fonts'), join(ROOT, 'games', 'fonts'), { recursive: true });
const appAssets = existsSync(join(APP, 'www', 'assets')) ? join(APP, 'www', 'assets') : join(SRC, 'assets');
const webAssets = join(ROOT, 'games', 'assets');
if (existsSync(webAssets)) rmSync(webAssets, { recursive: true, force: true });
cpSync(appAssets, webAssets, { recursive: true });
// Site copy rule: no em/en dashes in public JSON manifests either.
{
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.json')) writeFileSync(p, cleanDashes(readFileSync(p, 'utf8')), 'utf8');
    }
  };
  walk(webAssets);
}
console.log('copied audio, fonts and sprites to games/');

// ── page: site head (kept from current page) + app body ──────────────
const pagePath = join(ROOT, 'games', 'rustfall.html');
const current = readFileSync(pagePath, 'utf8');
const headEnd = current.indexOf('</head>');
if (headEnd < 0) throw new Error('current page head missing');
let head = current.slice(0, headEnd);

const bodyStart = tpl.indexOf('<body>');
const bodyEnd = tpl.lastIndexOf('</body>');
if (bodyStart < 0 || bodyEnd < 0) throw new Error('template body missing');
let body = cleanDashes(tpl.slice(bodyStart + '<body>'.length, bodyEnd));
// Site accessibility baseline: the canvas must be a labelled play field.
body = body.replace('<canvas id="game"></canvas>', '<canvas id="game" aria-label="Rustfall play field - survive the wasteland"></canvas>');

// External game bundle (replaces the inline bundle token) after canvas DPI.
body = body.replace(/<script>\s*__GAME_BUNDLE_JS__\s*<\/script>/, '<script src="../assets/js/canvas-dpi.js"></script>\n<script src="/assets/js/rustfall-game.js"></script>');
if (body.includes('__GAME_BUNDLE_JS__')) throw new Error('bundle token not replaced');

// Site arcade back link + wrapper scripts.
const arcadeLink = '<a id="rf-back-arcade" href="../arcade.html" style="position:fixed;top:calc(8px + env(safe-area-inset-top));left:8px;z-index:2147483000;background:rgba(8,10,16,.72);color:#f0ead6;text-decoration:none;font:800 12px/1 system-ui,sans-serif;padding:8px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.3)">Arcade</a>';
body = '\n' + arcadeLink + body;
const siteScripts = `
<script defer src="../cookie-consent.js"></script><script defer src="../mascots.js"></script><script defer src="../game-shell.js"></script>
<script defer src="../assets/js/ui-delegate.js"></script>
<script defer src="../jvds-funnel.js"></script>
`;
body = body.replace(/<\/body>\s*$/, '') + siteScripts;

let html = head + '</head>\n<body data-jvds-no-root>' + body + '\n</body>\n</html>\n';
writeFileSync(pagePath, html, 'utf8');

// Convert inline event handlers to data-on via the shared site tool.
const conv = spawnSync(process.execPath, [join(here, 'handlers-to-data.js'), '--page', 'games/rustfall.html', '--apply'], { cwd: ROOT, encoding: 'utf8' });
if (conv.stdout) console.log(conv.stdout.trim());
if (conv.status !== 0) console.warn(conv.stderr || 'handlers-to-data failed');

// Recompute CSP hashes for the page.
const { processHtml, checkHtml } = require(join(here, 'csp-hashes.js'));
html = readFileSync(pagePath, 'utf8');
const hashed = processHtml(html);
writeFileSync(pagePath, hashed, 'utf8');
const issues = checkHtml(hashed);
if (issues.length) console.warn('CSP check issues:', issues);

// Report any remaining inline handlers outside <script> blocks.
const stripped = hashed.replace(/<script[\s\S]*?<\/script>/gi, '');
const remaining = [...stripped.matchAll(/\son[a-z]+\s*=\s*["'][^"']*["']/gi)].map((m) => m[0].slice(0, 80));
console.log(remaining.length ? 'REMAINING INLINE HANDLERS (' + remaining.length + '):\n' + [...new Set(remaining)].join('\n') : 'inline handlers: 0');
console.log('rustfall web build complete:', gameOut);
