/* A3389 test: the sticky bar on the Who Goes There? Part 2 workshop is a
   10-day survival meter, not the old 7 step dots. Seven economy steps carry the
   learner from Day 1 to Day 10. Run:
   node tests/godot-gatekeeper-3d-part2-dayrail.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/godot-gatekeeper-3d-part2.html';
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

    const init = await page.evaluate(() => ({
      pips: document.querySelectorAll('.day-pip').length,
      done: document.querySelectorAll('.day-pip.done').length,
      day: (document.getElementById('day-count') || {}).textContent,
      oldDots: document.querySelectorAll('#dots-wrap .step-dot').length
    }));
    assert.equal(init.pips, 10, 'ten day pips');
    assert.equal(init.done, 0, 'no days lit at the start');
    assert.equal(init.day, '1', 'starts on Day 1');
    assert.equal(init.oldDots, 0, 'old step dots removed');

    for (let n = 0; n < 3; n++) {
      await page.evaluate((n) => {
        const cards = document.querySelectorAll('#steps-list .step-card');
        const btn = cards[n] && cards[n].querySelector('.complete-btn');
        if (btn) btn.click();
      }, n);
      await new Promise((r) => setTimeout(r, 200));
    }

    const after = await page.evaluate(() => ({
      done: document.querySelectorAll('.day-pip.done').length,
      day: (document.getElementById('day-count') || {}).textContent
    }));
    assert.equal(after.done, 4, 'three steps light four days');
    assert.equal(after.day, '4', 'day count follows the rail');
    assert.deepEqual(errors, [], 'no page errors: ' + errors.slice(0, 3).join(' | '));

    console.log('PASS: ' + PAGE + ' sticky bar is a 10-day rail driven by the seven steps');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
