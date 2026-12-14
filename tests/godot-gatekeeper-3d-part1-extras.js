/* A3538 test: Who Goes There? Part 1 now has quick-check reveals inside steps,
   a build journal that saves to the device, and a no-JS fallback listing the
   ten steps. Run: node tests/godot-gatekeeper-3d-part1-extras.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/godot-gatekeeper-3d-part1.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

(async () => {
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
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + PAGE, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('#steps-list .step-card', { timeout: 15000 });

    // Quick checks live inside steps and reveal the answer.
    const quick = await page.evaluate(() => {
      const list = document.querySelectorAll('#steps-list .gk-quick');
      return { count: list.length, text: list[0] ? list[0].textContent : '' };
    });
    assert.ok(quick.count >= 3, 'at least three quick checks, got ' + quick.count);
    assert.ok(/Quick check/.test(quick.text), 'quick check has a prompt');

    // Build journal saves to localStorage.
    await page.evaluate(() => { try { localStorage.removeItem('jvds-gatekeeper-part1-journal'); } catch (e) {} });
    await page.evaluate(() => {
      const ta = document.getElementById('gk-journal');
      ta.value = 'Built the floor and walls. Next: add the thermometer.';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 500));
    let journal = await page.evaluate(() => ({
      saved: localStorage.getItem('jvds-gatekeeper-part1-journal'),
      status: (document.getElementById('gk-journal-status') || {}).textContent
    }));
    assert.equal(journal.saved, 'Built the floor and walls. Next: add the thermometer.', 'journal saved to device');
    assert.match(journal.status || '', /Saved on this device/, 'status confirms save');

    // Reload keeps the notes.
    await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('#gk-journal', { timeout: 15000 });
    const reloaded = await page.evaluate(() => document.getElementById('gk-journal').value);
    assert.equal(reloaded, 'Built the floor and walls. Next: add the thermometer.', 'journal reloads from device');

    // Clear empties it.
    await page.click('#gk-journal-clear');
    const cleared = await page.evaluate(() => ({
      value: document.getElementById('gk-journal').value,
      saved: localStorage.getItem('jvds-gatekeeper-part1-journal')
    }));
    assert.equal(cleared.value, '', 'clear empties the textarea');
    assert.equal(cleared.saved, null, 'clear removes the saved notes');

    // No-JS fallback lists the steps.
    const noscript = await page.evaluate(() => {
      const el = document.querySelector('noscript');
      return el ? el.textContent : '';
    });
    assert.ok(/The 3D Base Environment/.test(noscript), 'noscript lists step 1');
    assert.ok(/The Day Cycle and Lobby/.test(noscript), 'noscript lists step 9');
    assert.ok(/Print this page/.test(noscript), 'noscript is print friendly');

    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 300));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 2, 'no horizontal overflow at 390px: ' + overflow);
    assert.deepEqual(errors, [], 'no page errors: ' + errors.slice(0, 3).join(' | '));

    console.log('PASS: ' + PAGE + ' quick checks, saving build journal and no-JS fallback');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
