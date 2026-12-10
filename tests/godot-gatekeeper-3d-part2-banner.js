/* A3386 test: the Who Goes There? Part 2 install banner must offer the real
   browser build (the Godot Lab), not the optional 2D guard warm-up canvas.
   The page carries jvds-browser-alt metas and breadcrumb-inject.js prefers
   them over the manifest's canvas alternative. Run:
   node tests/godot-gatekeeper-3d-part2-banner.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/godot-gatekeeper-3d-part2.html';
const LAB = '/workshops/godot-lab/index.html?project=gatekeeper-2';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.pck': 'application/octet-stream',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

(async () => {
  const pageFile = path.join(ROOT, 'workshops', 'godot-gatekeeper-3d-part2.html');
  const html = fs.readFileSync(pageFile, 'utf8');
  assert.ok(/<meta name="jvds-browser-alt" content="\/workshops\/godot-lab\/index\.html\?project=gatekeeper-2">/.test(html),
    'page has the Godot Lab browser-alt meta');
  assert.ok(fs.existsSync(path.join(ROOT, 'workshops', 'godot-lab', 'index.html')), 'Godot Lab page exists');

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

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + PAGE, { waitUntil: 'load', timeout: 60000 });
    await page.waitForSelector('#jvds-needs-banner', { timeout: 15000 });
    const info = await page.evaluate(() => {
      const el = document.getElementById('jvds-needs-banner');
      const a = el.querySelector('a');
      return { text: el.textContent.replace(/\s+/g, ' ').trim(), href: a && a.getAttribute('href') };
    });
    assert.ok(/Godot Lab/.test(info.text), 'banner offers the Godot Lab: ' + info.text);
    assert.ok(!/Build Canvas/i.test(info.text), 'banner does not offer the 2D canvas: ' + info.text);
    assert.equal(info.href, LAB, 'banner CTA points at the Godot Lab project');

    const lab = await page.evaluate(async () => (await fetch('/workshops/godot-lab/index.html?project=gatekeeper-2')).status);
    assert.equal(lab, 200, 'Godot Lab page serves 200');

    console.log('PASS: ' + PAGE + ' install banner offers the real Godot Lab browser build');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
