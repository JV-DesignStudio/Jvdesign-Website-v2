/* Gate Keeper 3D workshop: every code step links to its Code Snippet Generator card.
   Run: node tests/godot-gatekeeper-3d-snippets.js
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19261;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(root, url));
  if (!file.startsWith(path.normalize(root))) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const ids = new Set([
  ...require(path.join(root, 'tools/csg-base-snippets.js')).snippets,
  ...require(path.join(root, 'tools/csg-workshop-snippets.js')).snippets,
  ...require(path.join(root, 'tools/csg-starters.js')).starters
].map((s) => s.id));

let failures = 0;
const check = (name, ok, detail) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
};

(async () => {
  await new Promise((r) => server.listen(port, r));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const page of ['godot-gatekeeper-3d-part1.html', 'godot-gatekeeper-3d-part2.html']) {
      const p = await browser.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.setViewport({ width: 1280, height: 900 });
      await p.goto('http://127.0.0.1:' + port + '/workshops/' + page, { waitUntil: 'networkidle2', timeout: 30000 });
      const links = await p.evaluate(() => [...document.querySelectorAll('.code-snippet-link')].map((a) => a.getAttribute('href')));
      const bad = links.filter((h) => !/^\/tools\/code-snippet-generator\.html#snippet=/.test(h || ''));
      const expectedMin = page.includes('part1') ? 10 : 7;
      check(page + ' has a snippet link per code step', links.length >= expectedMin, links.length + ' links');
      check(page + ' snippet links use the generator deep link format', bad.length === 0, bad.join(', '));
      const unknown = links.map((h) => String(h).split('#snippet=')[1] || '').filter((id) => !ids.has(id));
      check(page + ' snippet ids exist in the generator', unknown.length === 0, unknown.join(', '));
      check(page + ' has no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await p.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS godot-gatekeeper-3d-snippets: every code step links to its generator card');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
