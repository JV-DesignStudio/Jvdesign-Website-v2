/* A3382 page test for the real Godot web export of Who Goes There? Part 2
   (the 10-Day Challenge). Serves the export folder and boots the actual game in
   a headless browser: the engine script loads, index.wasm + index.pck are
   served, and the canvas paints. Also asserts the workshop links to the real
   game instead of the 2D placeholder. Run: node tests/godot-gatekeeper-3d-part2-demo-http.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const DEMO_DIR = 'workshops/demos/godot-gatekeeper-3d-part2';
const PAGE = '/' + DEMO_DIR + '/index.html';
const WORKSHOP = 'workshops/godot-gatekeeper-3d-part2.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.pck': 'application/octet-stream',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

async function painted(page) {
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
  });
  if (!box || box.width < 8 || box.height < 8) return false;
  const shot = await page.screenshot({ clip: box });
  const { data } = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let bright = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 12 || data[i + 1] > 12 || data[i + 2] > 12) bright++;
  }
  return bright > 50;
}

(async () => {
  const exportDir = path.join(ROOT, DEMO_DIR);
  for (const f of ['index.html', 'index.js', 'index.wasm', 'index.pck']) {
    assert.ok(fs.existsSync(path.join(exportDir, f)), 'export missing ' + f);
  }

  const workshopHtml = fs.readFileSync(path.join(ROOT, WORKSHOP), 'utf8');
  assert.ok(workshopHtml.includes('/workshops/demos/godot-gatekeeper-3d-part2/index.html'),
    'workshop "Play the finished game" does not link the real export');
  const part1Html = fs.readFileSync(path.join(ROOT, 'workshops/godot-gatekeeper-3d-part1.html'), 'utf8');
  assert.ok(part1Html.includes('/workshops/demos/godot-gatekeeper-3d-part2/index.html'),
    'Part 1 "Play the finished game" does not link the real export');

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(ROOT, url);
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!path.normalize(file).startsWith(path.normalize(ROOT)) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 900, height: 640 });
    const failed = [];
    const errors = [];
    const logs = [];
    page.on('requestfailed', (r) => failed.push(r.url()));
    page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'log') logs.push(m.text()); });
    const resp = await page.goto(base + PAGE, { waitUntil: 'load', timeout: 60000 });
    assert.equal(resp.status(), 200, 'demo status');

    const cfg = await page.evaluate(() => (typeof GODOT_CONFIG !== 'undefined' ? GODOT_CONFIG : null));
    assert.ok(cfg, 'GODOT_CONFIG not defined');
    assert.ok(cfg.mainPack && /index\.pck/.test(cfg.mainPack), 'mainPack ' + (cfg && cfg.mainPack));
    assert.equal(cfg.executable, 'index', 'executable');
    assert.ok(await page.$('canvas#canvas'), 'canvas missing');

    await page.waitForFunction(() => typeof Engine !== 'undefined' && !document.getElementById('status'), { timeout: 90000 });

    await page.waitForFunction(() => {
      const c = document.querySelector('canvas');
      return c && c.width > 0 && c.height > 0;
    }, { timeout: 90000 });

    let drew = false;
    for (let i = 0; i < 60 && !drew; i++) {
      drew = await painted(page);
      if (!drew) await new Promise((r) => setTimeout(r, 1000));
    }
    assert.ok(drew, 'Godot canvas never painted the game');
    assert.ok(logs.some((l) => /Godot Engine v/.test(l)), 'Godot engine never started');
    assert.deepEqual(errors, [], 'page errors: ' + errors.slice(0, 3).join(' | '));
    assert.deepEqual(failed.filter((u) => /index\.(wasm|pck|js)/.test(u)), [],
      'export assets failed: ' + failed.slice(0, 3).join(' | '));

    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 800 });
      await new Promise((r) => setTimeout(r, 300));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, 'horizontal overflow at ' + width + 'px: ' + overflow);
      assert.ok(await page.$('#gatekeeper-fullscreen'), 'fullscreen button missing at ' + width);
    }

    console.log('PASS: ' + PAGE + ' boots the real Godot game (wasm + pck) and paints on canvas');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
