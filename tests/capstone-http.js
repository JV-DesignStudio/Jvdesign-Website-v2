#!/usr/bin/env node
// tests/capstone-http.js (A2291)
// My Capstone page: local finished courses, project notes, screenshot and one
// improvement, exports list, print/download, updates as courses complete, and
// clean layout at 390 and 1440.
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'capstone.html');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.zip': 'application/zip' };

const JS_KEYS = ['jvds-js-flappy-v2', 'jvds-js-memory-v2', 'jvds-js-breakout-v2', 'jvds-js-snake-v2', 'jvds-js-platformer-v2', 'jvds-js-platformer2-v2'];
const PY_KEYS = ['jvds-python-catch-v2', 'jvds-python-platformer-v2', 'jvds-python-dodge-v2', 'jvds-python-maze-v2', 'jvds-python-breakout-v2', 'jvds-python-breakout2-v2', 'jvds-python-platformer2-v2'];

function staticChecks() {
  assert.ok(fs.existsSync(PAGE), 'capstone.html exists');
  const html = fs.readFileSync(PAGE, 'utf8');
  assert.ok(/<title>[^<]*Capstone/i.test(html), 'page has a title');
  assert.ok(/<meta name="description" content="[^"]{40,}"/i.test(html), 'unique meta description');
  assert.ok(/<link rel="canonical" href="https:\/\/jvdesignstudio\.co\.uk\/capstone\.html">/i.test(html), 'canonical set');
  assert.ok(/\/assets\/js\/capstone\.js/.test(html), 'loads capstone.js');
  assert.ok(/\/style-capstone\.css/.test(html), 'loads style-capstone.css');
  assert.ok(/<meta name="robots" content="index, follow"/i.test(html), 'indexable');
  assert.ok(/<script defer src="\/player-profile\.js"><\/script>/.test(html), 'loads the shared key map');
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?\S<\/script>/i.test(html.replace(/<script[^>]+type="application\/ld\+json"[\s\S]*?<\/script>/gi, '')), 'no inline JS');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'js', 'capstone.js')), 'script exists');
  const css = fs.readFileSync(path.join(ROOT, 'style-capstone.css'), 'utf8');
  assert.ok(/@media print/i.test(css), 'styles include print layout');
  assert.ok(/\.capstone-print-only\{display:none\}/.test(css), 'print summary hidden on screen');
  assert.ok(/\.capstone-print-only\{display:block/.test(css), 'print summary shown in print');
  const progress = fs.readFileSync(path.join(ROOT, 'workshops', 'my-progress.html'), 'utf8');
  assert.ok(/\.\.\/capstone\.html/.test(progress), 'My Progress links to the capstone page');
  console.log('PASS static: page, script, print CSS, meta and My Progress link all wired');
}

async function browserChecks() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('missing'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const systemChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || (fs.existsSync(systemChrome) ? systemChrome : undefined);
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    ...(executablePath ? { executablePath } : {})
  });
  const shotFile = path.join(os.tmpdir(), 'jvds-capstone-test-shot.png');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  fs.writeFileSync(shotFile, png);
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push('console: ' + m.text());
    });
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      if (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')) r.continue();
      else r.abort();
    });
    await page.setViewport({ width: 1440, height: 950 });

    await page.goto(base + '/capstone.html', { waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#capstoneCourses .capstone-empty', { timeout: 10000 });

    const empty = await page.evaluate(() => ({
      title: document.title,
      h1: document.querySelectorAll('h1').length,
      empty: document.querySelector('#capstoneCourses').textContent,
      cards: document.querySelectorAll('.capstone-card').length,
      exports: document.querySelector('#capstoneExports').textContent,
      unnamed: document.querySelectorAll('img:not([alt])').length
    }));
    assert.ok(/Capstone/i.test(empty.title), 'page title loads');
    assert.equal(empty.h1, 1, 'one h1');
    assert.ok(/No finished courses yet/i.test(empty.empty), 'empty state explains how courses appear');
    assert.equal(empty.cards, 0, 'no cards before progress');
    assert.ok(/No saved projects/i.test(empty.exports), 'exports empty state');
    assert.equal(empty.unnamed, 0, 'every image has alt');

    await page.evaluate((jsKeys) => {
      jsKeys.forEach((key) => localStorage.setItem(key, JSON.stringify({ version: 1, completed: [1], total: 1 })));
      localStorage.setItem('jvds.project.js-platformer.l6', JSON.stringify({
        format: 'jvds.project', version: 1, engine: 'JavaScript', series: 'js-platformer', lesson: 6,
        title: 'My Platformer', page: '/workshops/js-platformer-part2-workshop.html', updated: '2026-12-01T10:00:00Z',
        completed: ['1', '2'], steps: [{ num: 1 }, { num: 2 }, { num: 3 }]
      }));
      localStorage.setItem('jvds_palettes', JSON.stringify([{ name: 'Sunset' }]));
    }, JS_KEYS);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.capstone-card[data-capstone-course="js-flappy-workshop"]', { timeout: 10000 });

    const finished = await page.evaluate(() => {
      const card = document.querySelector('.capstone-card[data-capstone-course="js-flappy-workshop"]');
      const dl = card.querySelector('.capstone-dl');
      return {
        name: (card.querySelector('.capstone-course-name') || {}).textContent,
        meta: (card.querySelector('.capstone-course-meta') || {}).textContent,
        dlHref: dl ? dl.getAttribute('href') : null,
        dlDownload: dl ? dl.hasAttribute('download') : false,
        noteBtn: !!card.querySelector('.capstone-downloads .capstone-btn'),
        exports: document.querySelector('#capstoneExports').textContent,
        inputs: card.querySelectorAll('input[type="text"],textarea,input[type="file"]').length,
        cards: document.querySelectorAll('.capstone-card').length
      };
    });
    assert.equal(finished.cards, 1, 'one finished course listed');
    assert.equal(finished.name, 'My First Browser Game', 'course name shown');
    assert.equal(finished.meta, '6 of 6 steps done', 'course progress shown');
    assert.equal(finished.dlHref, '/downloads/js-platformer-part2-workshop-reference.zip', 'course export download listed');
    assert.ok(finished.dlDownload, 'export link is a download');
    assert.ok(finished.noteBtn, 'project note download available');
    assert.ok(/My Platformer/.test(finished.exports), 'saved project export listed');
    assert.ok(/Colour Palette/.test(finished.exports), 'saved tool export listed');
    assert.ok(finished.inputs >= 4, 'note, improvement, note text and screenshot fields present');

    // Fill in the learner's note and improvement, then confirm it persists.
    await page.click('#capstone-made-js-flappy-workshop');
    await page.type('#capstone-made-js-flappy-workshop', 'A platformer with coins and double jump');
    await page.click('#capstone-improve-js-flappy-workshop');
    await page.type('#capstone-improve-js-flappy-workshop', 'I would add a timer and a second level');
    await page.click('#capstone-note-js-flappy-workshop');
    await page.type('#capstone-note-js-flappy-workshop', 'Coins hide when the player touches them.');
    const savedEntry = await page.evaluate(() => JSON.parse(localStorage.getItem('jvds_capstone_js-flappy-workshop') || 'null'));
    assert.ok(savedEntry && /platformer with coins/i.test(savedEntry.made), 'made note saved locally');
    assert.ok(/timer and a second level/i.test(savedEntry.improve), 'improvement sentence saved locally');

    const shotInput = await page.$('#capstone-shot-js-flappy-workshop');
    await shotInput.uploadFile(shotFile);
    await page.waitForSelector('.capstone-card[data-capstone-course="js-flappy-workshop"] .capstone-shot-img', { timeout: 5000 });
    const shotSaved = await page.evaluate(() => {
      const entry = JSON.parse(localStorage.getItem('jvds_capstone_js-flappy-workshop') || 'null');
      const img = document.querySelector('.capstone-card[data-capstone-course="js-flappy-workshop"] .capstone-shot-preview img');
      return { hasShot: !!(entry && /^data:image\//.test(entry.shot || '')), alt: img ? img.getAttribute('alt') : '' };
    });
    assert.ok(shotSaved.hasShot, 'screenshot stored on device');
    assert.ok(/Screenshot for My First Browser Game/.test(shotSaved.alt), 'screenshot has descriptive alt');

    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.capstone-card[data-capstone-course="js-flappy-workshop"] .capstone-shot-img', { timeout: 10000 });
    const restored = await page.evaluate(() => ({
      made: document.getElementById('capstone-made-js-flappy-workshop').value,
      improve: document.getElementById('capstone-improve-js-flappy-workshop').value,
      note: document.getElementById('capstone-note-js-flappy-workshop').value,
      printMade: (document.querySelector('.capstone-print-made') || {}).textContent,
      printImprove: (document.querySelector('.capstone-print-improve') || {}).textContent
    }));
    assert.equal(restored.made, 'A platformer with coins and double jump', 'made note restored');
    assert.equal(restored.improve, 'I would add a timer and a second level', 'improvement restored');
    assert.ok(/Coins hide/.test(restored.note), 'note restored');
    assert.ok(/platformer with coins/i.test(restored.printMade), 'print summary shows the made note');
    assert.ok(/timer and a second level/i.test(restored.printImprove), 'print summary shows the improvement');

    // Print and download work, and print CSS hides the controls.
    await page.evaluate(() => { window.__printed = false; window.print = function () { window.__printed = true; }; });
    await page.click('#capstonePrint');
    assert.equal(await page.evaluate(() => window.__printed), true, 'Print button calls window.print');
    await page.click('#capstoneDownload');
    await page.waitForFunction(() => /Downloaded my-capstone-/i.test((document.getElementById('capstoneStatus') || {}).textContent || ''), { timeout: 4000 });
    await page.emulateMediaType('print');
    const printHidden = await page.evaluate(() => {
      const controls = document.querySelector('.capstone-controls');
      const actions = document.querySelector('.capstone-actions');
      const summary = document.querySelector('.capstone-print-only');
      return {
        controls: controls ? getComputedStyle(controls).display : 'missing',
        actions: actions ? getComputedStyle(actions).display : 'missing',
        summary: summary ? getComputedStyle(summary).display : 'missing'
      };
    });
    assert.equal(printHidden.controls, 'none', 'print hides edit controls');
    assert.equal(printHidden.actions, 'none', 'print hides top actions');
    assert.equal(printHidden.summary, 'block', 'print shows the static summary');
    await page.emulateMediaType('screen');

    // Updates as another course completes.
    await page.evaluate((pyKeys) => {
      pyKeys.forEach((key) => localStorage.setItem(key, JSON.stringify({ version: 1, completed: [1], total: 1 })));
    }, PY_KEYS);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.capstone-card[data-capstone-course="python-catch-workshop"]', { timeout: 10000 });
    const two = await page.evaluate(() => [...document.querySelectorAll('.capstone-card')].map((c) => c.getAttribute('data-capstone-course')));
    assert.deepEqual(two.sort(), ['js-flappy-workshop', 'python-catch-workshop'], 'page updates when a second course is finished');

    // Accessible names for every control and no overflow at either width.
    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 950 });
      const view = await page.evaluate(() => {
        const unlabeled = [...document.querySelectorAll('input,textarea')].filter((el) => {
          if (el.type === 'hidden') return false;
          const id = el.id;
          const byFor = id && document.querySelector('label[for="' + id + '"]');
          return !(byFor || el.getAttribute('aria-label') || el.closest('label'));
        }).length;
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
        return {
          overflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
          unlabeled,
          dupes: dupes.length
        };
      });
      assert.ok(view.overflow, width + 'px: no horizontal overflow');
      assert.equal(view.unlabeled, 0, width + 'px: every field has a label');
      assert.equal(view.dupes, 0, width + 'px: no duplicate ids');
    }

    const real = errors.filter((m) => !/Content Security Policy|Failed to load resource|net::ERR/i.test(m));
    assert.deepEqual(real, [], 'no page errors');
    console.log('PASS browser: finished courses, notes, screenshot, exports, print/download, live update, 390/1440 clean');
  } finally {
    await browser.close();
    server.close();
    try { fs.unlinkSync(shotFile); } catch (e) {}
  }
}

(async () => {
  staticChecks();
  await browserChecks();
})().catch((e) => {
  console.error('FAIL tests/capstone-http.js');
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
