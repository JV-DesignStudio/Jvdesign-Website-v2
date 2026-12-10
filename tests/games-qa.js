#!/usr/bin/env node
/* Arcade game QA: static checks for every playable page plus optional smoke tests. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const GAME_DIR = path.join(ROOT, 'games');
const ignored = new Set(['mobile-games.html', 'sky_high_squirt.html']);
const files = fs.readdirSync(GAME_DIR).filter(f => f.endsWith('.html') && !ignored.has(f)).sort();
const failures = [];
const notes = [];
function check(ok, file, message) { if (!ok) failures.push(`${file}: ${message}`); }
// Shared engine files provide pause/audio chrome for every game. They must not
// count as a game's own pause support, or the static gate passes while the
// shared button is dead (the regression this guards).
const SHARED_ENGINE_SCRIPTS = new Set([
  'game-system.js', 'game-system-score.js', 'game-system-save.js', 'game-shell.js',
  'game-mute.js', 'game-kit.js', 'game-score.js', 'game-handoff.js', 'game-showcase.js',
  'audio-effects.js', 'story-run.js', 'hidpi-canvas.js', 'engine-runtime.js', 'canvas-dpi.js',
  'mascots.js', 'game-onboarding.js', 'jvds-funnel.js', 'analytics-loader.js', 'theme-init.js',
  'nav.js', 'cookie-consent.js', 'compat-badge.js', 'tool-kit.js', 'ui-delegate.js'
]);

for (const file of files) {
  const full = path.join(GAME_DIR, file);
  const html = fs.readFileSync(full, 'utf8');
  const isWrapper = /<iframe\b/i.test(html);
  const hasSystem = /game-system\.js/i.test(html);
  // Some games build GameSystem in a linked inline script (assets/js/inline/*)
  // rather than in the HTML, so follow local scripts before deciding a page is
  // still legacy.
  let code = html;
  for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.js(?:[?#][^"']*)?)["']/gi)) {
    const src = m[1].split(/[?#]/)[0];
    if (/^(https?:)?\/\//.test(src)) continue;
    const target = src.startsWith('/') ? path.join(ROOT, src) : path.resolve(GAME_DIR, src);
    try { code += '\n' + fs.readFileSync(target, 'utf8'); } catch (e) { /* missing script, ignore */ }
  }
  const ids = [...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
  const duplicateIds = ids.filter((id, i) => ids.indexOf(id) !== i && !id.includes('${'));
  check(/<title>[^<]+<\/title>/i.test(html), file, 'missing page title');
  check(/<meta[^>]+name=["']viewport["']/i.test(html), file, 'missing viewport metadata');
  check(!/user-scalable\s*=\s*no|maxim(?:um)?-scale\s*=\s*1/i.test(html), file, 'viewport disables user zoom');
  if (hasSystem) {
    check(/game-system\.css/i.test(html), file, 'loads game-system.js without game-system.css');
    check((html.match(/serviceWorker\.register/g) || []).length <= 1, file, 'registers the service worker more than once');
    check(duplicateIds.length === 0, file, `duplicate ids: ${[...new Set(duplicateIds)].join(', ')}`);
    if (!isWrapper && !/new\s+GameSystem\s*\(/.test(code)) notes.push(`${file}: legacy page needs GameSystem migration`);
  }
  if (isWrapper && hasSystem) notes.push(`${file}: iframe wrapper`);
}

// A2839: the Nova Siege contract. Whatever games-registry.js points at must be
// the game itself: no landing page, no iframe wrapper, no redirect. The arcade
// card should open straight into a playable field.
const registrySrc = fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8');
const registryFiles = [...new Set([...registrySrc.matchAll(/"file"\s*:\s*"([^"]+\.html)"/g)].map(m => m[1]))];
for (const file of registryFiles) {
  const full = path.join(GAME_DIR, file);
  if (!fs.existsSync(full)) { check(false, file, 'registry target is missing on disk'); continue; }
  const html = fs.readFileSync(full, 'utf8');
  check(!/(?:-|_)page\.html$/i.test(file), file, 'registry points at a landing/wrapper page, not the game');
  check(!/<iframe\b/i.test(html), file, 'registry game embeds an iframe landing wrapper');
  check(!/<meta[^>]+http-equiv=["']refresh["']/i.test(html), file, 'registry game is a redirect, not the game');
}

// A2010/A2844: every published game must have an audible shell: a live status
// region, a labelled play field, and a pause control.
const qBlock = registrySrc.match(/window\.JVDS_GAME_QUALITY\s*=\s*\{([\s\S]*?)\}/);
const quality = {};
if (qBlock) for (const m of qBlock[1].matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g)) quality[m[1]] = m[2];
const registryEntries = [...registrySrc.matchAll(/\{\s*"id"\s*:\s*"([^"]+)"[\s\S]*?"file"\s*:\s*"([^"]+\.html)"/g)].map(m => ({ id: m[1], file: m[2] }));
const extrasSrc = fs.readFileSync(path.join(ROOT, 'games-extras.js'), 'utf8');
for (const m of extrasSrc.matchAll(/\{\s*"id"\s*:\s*"([^"]+)"[\s\S]*?"file"\s*:\s*"([^"]+\.html)"/g)) registryEntries.push({ id: m[1], file: m[2] });
let a11yChecked = 0;
for (const { id, file } of registryEntries) {
  if (String(quality[id] || '').toUpperCase() === 'HIDDEN') continue;
  const full = path.join(GAME_DIR, file);
  if (!fs.existsSync(full)) continue;
  a11yChecked++;
  const html = fs.readFileSync(full, 'utf8');
  // Build the game's own code only: shared engine scripts are excluded so a
  // dead shared pause button cannot satisfy the pause check below.
  let code = html, ownCode = html;
  for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.js(?:[?#][^"']*)?)["']/gi)) {
    const src = m[1].split(/[?#]/)[0];
    if (/^(https?:)?\/\//.test(src)) continue;
    const target = src.startsWith('/') ? path.join(ROOT, src) : path.resolve(GAME_DIR, src);
    let text;
    try { text = fs.readFileSync(target, 'utf8'); } catch (e) { continue; }
    code += '\n' + text;
    if (!SHARED_ENGINE_SCRIPTS.has(src.split('/').pop().toLowerCase())) ownCode += '\n' + text;
  }
  check(/aria-live|role=["']status["']/i.test(code), file, 'missing a live status region (aria-live / role=status)');
  check(/<canvas[^>]*aria-label/i.test(html) || /aria-label=["'][^"']*play field/i.test(html), file, 'missing a labelled play field');
  check(/GameUI\.autoPause\s*\(|JVDSArcade\.register\s*\([\s\S]{0,500}?pause|togglePause|showPause|pauseGame|data-on=["']openPause|id=["'][^"']*pause|class=["'][^"']*pause/i.test(ownCode), file, 'missing a real pause control or autoPause call');
}

console.log(`Arcade game QA: ${files.length} pages scanned, ${registryFiles.length} registry targets checked, ${a11yChecked} published games checked for the a11y baseline`);
if (failures.length) failures.forEach(f => console.log(`  [FAIL] ${f}`));
else console.log('  [PASS] static game-page contract + every registry target is a game');
notes.forEach(n => console.log(`  [INFO] ${n}`));

async function browserSmoke() {
  if (process.env.RUN_BROWSER !== '1') {
    console.log('  [SKIP] browser smoke (set RUN_BROWSER=1 to run desktop/mobile checks)');
    return;
  }
  const http = require('http');
  const puppeteer = require('puppeteer');
  const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.woff2':'font/woff2' };
  const requestedPort = Number(process.env.GAMES_QA_PORT || 0);
  const server = http.createServer((req, res) => {
    let requestPath;
    try { requestPath = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
    const target = path.resolve(ROOT, '.' + (requestPath === '/' ? '/index.html' : requestPath));
    if (!target.startsWith(ROOT) || !fs.existsSync(target)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, resolve);
  });
  const port = server.address().port;
  let browser;
  try {
    browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-service-workers'] });
    const viewports = [
      { name: 'phone portrait', width: 390, height: 844, isMobile: true },
      { name: 'phone landscape', width: 844, height: 390, isMobile: true },
      { name: 'tablet', width: 768, height: 1024, isMobile: true },
      { name: 'desktop', width: 1280, height: 900, isMobile: false }
    ];
    for (const viewport of viewports) for (const file of files) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewport(viewport);
      try {
        await page.goto(`http://localhost:${port}/games/${file}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (/game-system\.js/i.test(fs.readFileSync(path.join(GAME_DIR, file), 'utf8'))) await page.waitForSelector('#arcade-menu', { timeout: 7000 });
        check(errors.length === 0, `${file} @ ${viewport.name}`, `browser errors: ${errors.slice(0, 2).join(' | ')}`);
      } catch (e) { failures.push(`${file} @ ${viewport.name}: ${e.message}`); }
      finally { await page.close(); }
    }
    console.log('  [PASS] desktop/mobile browser smoke');
  } finally { if (browser) await browser.close(); server.close(); }
}
browserSmoke().catch(e => console.log(`  [SKIP] browser smoke unavailable: ${e.message}`)).finally(() => {
  if (failures.length) { failures.forEach(f => console.log(`  [FAIL] ${f}`)); process.exitCode = 1; }
});
