#!/usr/bin/env node
/* A3596: cross-tool integration through the shared IndexedDB asset bus.
 * Proves Palette Studio, Game Design Studio and Story Editor hand work to
 * Arcade Game Maker even when the old localStorage key is missing, and checks
 * the Create hub My Stuff backup entry points. */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.map': 'application/json'
};
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
}
async function waitFor(page, fn, timeout = 15000) {
  const start = Date.now();
  let last = '';
  while (Date.now() - start < timeout) {
    try { if (await page.evaluate(fn)) return true; } catch (e) { last = e.message; }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Timed out waiting for page state: ' + last);
}

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
function watch(page, errors) {
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ServiceWorker|sw\.js|is\.gd|aborted/i.test(t)) return;
    errors.push('console: ' + t.slice(0, 120));
  });
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  // Static Create hub checks for My Stuff discoverability and backup wording.
  const hub = fs.readFileSync(path.join(ROOT, 'pages/dev-tools.html'), 'utf8');
  check('Create hero links My Stuff', /href="\.\.\/me\.html"[^>]*>\s*My Stuff\s*<\/a>/.test(hub));
  check('My Stuff export names the .jvds backup', /Export all \(\.jvds backup\)/.test(hub));
  check('My Stuff import accepts .jvds files', /accept="\.json,\.jvds"/.test(hub));
  check('My Stuff explains replace behaviour', /Import replaces matching saved items/.test(hub));

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    // ---- Palette Studio publishes, then Arcade sees it through the bus ----
    {
      const errors = [];
      const page = await browser.newPage();
      watch(page, errors);
      await page.goto(base + '/tools/colour-palette.html', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await waitFor(page, () => typeof window.JVDSAssetBus === 'object' && typeof window.JVDS_AssetStore === 'object');
      const pub = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        currentMood = { id: 'meadow', name: 'Meadow' };
        palette = [{ hex: '#123456', adjHex: '#123456' }, { hex: '#abcdef', adjHex: '#abcdef' }];
        sendToGameMaker();
        await window.JVDS_AssetStore.flush();
        const it = window.JVDSAssetBus.latest('palette');
        return { name: it && it.name, cols: it && it.payload && it.payload.cols, busKinds: window.JVDSAssetBus.KINDS };
      });
      check('palette publishes to the asset bus', pub.name === 'Meadow' && pub.cols && pub.cols.includes('#123456'), JSON.stringify(pub));
      check('bus knows palette, doc and story kinds', ['palette', 'doc', 'story'].every((k) => pub.busKinds.includes(k)));
      await page.close();

      const arc = await browser.newPage();
      const arcErrors = [];
      watch(arc, arcErrors);
      await arc.goto(base + '/tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await waitFor(arc, () => typeof window.JVDSAssetBus === 'object' && typeof window.JVDS_AssetStore === 'object' && typeof importPaletteFromTool === 'function', 25000);
      const got = await arc.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        await window.JVDSAssetBus.ready;
        localStorage.removeItem('jvds_palette_last');
        applyPalette({ cols: [], name: '' });
        importPaletteFromTool();
        return { name: gameTheme.name, cols: gameTheme.cols };
      });
      check('Arcade imports the palette from the bus without the old key', got.name === 'Meadow' && got.cols.includes('#123456'), JSON.stringify(got));
      check('arcade palette: no runtime errors', arcErrors.length === 0, arcErrors.slice(0, 2).join(' | '));
      await arc.close();
    }

    // ---- Game Design Studio publishes, Arcade imports via bus ------------
    {
      const page = await browser.newPage();
      await page.goto(base + '/tools/gdd-builder.html', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await waitFor(page, () => typeof window.JVDSAssetBus === 'object' && typeof window.JVDS_AssetStore === 'object');
      const out = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        const title = document.getElementById('gameTitle');
        if (title) { title.value = 'Moon Quest'; title.dispatchEvent(new Event('input', { bubbles: true })); }
        sendToGameMaker();
        await window.JVDS_AssetStore.flush();
        const it = window.JVDSAssetBus.latest('doc');
        return { title: it && it.payload && it.payload.title, name: it && it.name };
      });
      check('GDD publishes to the asset bus', out.title === 'Moon Quest', JSON.stringify(out));
      await page.close();

      const arc = await browser.newPage();
      await arc.goto(base + '/tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await waitFor(arc, () => typeof window.JVDSAssetBus === 'object' && typeof importGddFromBuilder === 'function', 25000);
      const got = await arc.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        await window.JVDSAssetBus.ready;
        localStorage.removeItem('jvds_gdd_last');
        document.getElementById('gameTitle').value = '';
        importGddFromBuilder();
        return { title: document.getElementById('gameTitle').value };
      });
      check('Arcade imports the GDD from the bus without the old key', got.title === 'Moon Quest', JSON.stringify(got));
      await arc.close();
    }

    // ---- Story Editor publishes, Arcade imports via bus -----------------
    {
      const page = await browser.newPage();
      await page.goto(base + '/tools/story-editor.html', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await waitFor(page, () => typeof window.JVDSAssetBus === 'object' && typeof window.JVDS_AssetStore === 'object');
      const out = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        storyName = 'Night Watch';
        nodes = [{ id: 'n1', type: 'start', char: '', text: 'The lantern flickers.', tag: '', to: '', fx: [], choices: [] }];
        sendToGameMaker();
        await window.JVDS_AssetStore.flush();
        const it = window.JVDSAssetBus.latest('story');
        return { title: it && it.payload && it.payload.title, nodes: it && it.payload && it.payload.nodes ? it.payload.nodes.length : 0 };
      });
      check('Story Editor publishes to the asset bus', out.title === 'Night Watch' && out.nodes === 1, JSON.stringify(out));
      await page.close();

      const arc = await browser.newPage();
      await arc.goto(base + '/tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await waitFor(arc, () => typeof window.JVDSAssetBus === 'object' && typeof importStoryFromEditor === 'function', 25000);
      const got = await arc.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        await window.JVDSAssetBus.ready;
        localStorage.removeItem('jvds_story_last');
        currentStory = null;
        document.getElementById('gameTitle').value = '';
        importStoryFromEditor();
        return { title: currentStory && currentStory.title, nodes: currentStory && currentStory.nodes ? currentStory.nodes.length : 0, input: document.getElementById('gameTitle').value };
      });
      check('Arcade imports the story from the bus without the old key', got.title === 'Night Watch' && got.nodes === 1, JSON.stringify(got));
      await arc.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CREATE INTEGRATION CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
