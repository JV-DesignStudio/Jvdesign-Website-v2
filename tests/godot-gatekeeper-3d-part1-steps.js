/* A3534 test: every one of the ten Who Goes There? Part 1 steps carries the
   same Goal -> Do -> Run -> You should see -> One tweak shape as Part 2, with a
   copy button and a hint. The Parsons puzzle is the movement loop. Progress
   earns XP. Run: node tests/godot-gatekeeper-3d-part1-steps.js */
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

    const info = await page.evaluate(() => ({
      cards: document.querySelectorAll('#steps-list .step-card').length,
      runChecks: document.querySelectorAll('#steps-list .run-checks').length,
      runItems: document.querySelectorAll('#steps-list .run-check').length,
      labels: [...document.querySelectorAll('#steps-list .run-check-label')].map((e) => e.textContent.trim()),
      hints: document.querySelectorAll('#steps-list .step-hint').length,
      copyBtns: document.querySelectorAll('#steps-list .code-copy-btn').length,
      firstRun: (document.querySelector('#steps-list .run-check p') || {}).textContent || '',
      ppTitle: (document.querySelector('.pp-title') || {}).textContent,
      ppLines: document.querySelectorAll('.parsons-problem .pp-line').length,
      ppText: (document.querySelector('.parsons-problem .pp-source') || {}).textContent || ''
    }));
    assert.equal(info.cards, 10, 'ten step cards');
    assert.equal(info.runChecks, 10, 'every step has a run/see/tweak block');
    assert.equal(info.runItems, 30, 'three checks per step');
    assert.ok(info.labels.includes('▶ Run it') && info.labels.some((l) => /You should see/.test(l)) && info.labels.some((l) => /One tweak/.test(l)),
      'run, see and tweak labels present');
    assert.ok(info.firstRun.trim().length > 10, 'first Run it check has text');
    assert.equal(info.hints, 10, 'every step has a hint');
    assert.equal(info.copyBtns, 10, 'every code block has a copy button');
    assert.equal(info.ppTitle, 'Code Order: GDScript Game Loop', 'Parsons puzzle is the movement loop');
    assert.equal(info.ppLines, 5, 'Parsons has five lines');
    assert.ok(/physics_process|move_and_slide/.test(info.ppText), 'Parsons lines are the movement loop');

    for (let n = 0; n < 3; n++) {
      await page.evaluate((n) => {
        const cards = document.querySelectorAll('#steps-list .step-card');
        const btn = cards[n] && cards[n].querySelector('.complete-btn');
        if (btn) btn.click();
      }, n);
      await new Promise((r) => setTimeout(r, 150));
    }
    const progress = await page.evaluate(() => ({
      xp: document.getElementById('xp-count').textContent,
      done: document.querySelectorAll('.step-dot.done').length
    }));
    assert.notEqual(progress.xp, '0', 'XP rises when steps complete');
    assert.ok(progress.done >= 3, 'progress dots mark completed steps, got ' + progress.done);

    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 300));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 2, 'no horizontal overflow at 390px: ' + overflow);

    assert.deepEqual(errors, [], 'no page errors: ' + errors.slice(0, 3).join(' | '));

    console.log('PASS: ' + PAGE + ' ten steps share Run/See/Tweak, hints, copy and XP progress');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
