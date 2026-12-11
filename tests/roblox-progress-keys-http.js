#!/usr/bin/env node
// tests/roblox-progress-keys-http.js (WA-02)
// Proves the four Roblox workshops expose a unique runtime WORKSHOP_KEY and that
// each key is mapped in player-profile.js so My Progress can reconcile it.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};
const CASES = [
  ['roblox-sim-lockdown-1-workshop', 'jvds-roblox-sim-lockdown-1-v1'],
  ['roblox-sim-lockdown-2-workshop', 'jvds-roblox-sim-lockdown-2-v1'],
  ['roblox-sim-lockdown-3-workshop', 'jvds-roblox-sim-lockdown-3-v1'],
  ['roblox-smoothie-shop-workshop', 'jvds-roblox-smoothie-shop-v1']
];

(async () => {
  const profile = fs.readFileSync(path.join(ROOT, 'player-profile.js'), 'utf8');
  for (const [id, key] of CASES) {
    assert.ok(profile.includes("'" + key + "': '" + id + "'"), key + ' is mapped to ' + id);
  }

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
      });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const [id, key] of CASES) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text());
      });
      const response = await page.goto(base + '/workshops/' + id + '.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(response && response.status(), 200, id + ' status');
      const runtimeKey = await page.evaluate(() => window.WORKSHOP_KEY || '');
      assert.equal(runtimeKey, key, id + ' runtime key');
      assert.deepEqual(errors, [], id + ' console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS roblox-progress-keys-http: 4 unique runtime keys, all mapped, 0 errors');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL roblox-progress-keys-http: ' + e.message); process.exit(1); });
