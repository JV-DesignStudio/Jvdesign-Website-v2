#!/usr/bin/env node
/**
 * tests/tinkercad-series-nav.js
 * Guards the Tinkercad "My First 3D Prints" navigation + setup flow:
 *  - every episode offers a free, browser-based "Open Tinkercad" link
 *  - the shared course nav injects a real "Step X of 8" bar with Prev/Next
 *  - the series hub shows per-episode progress badges and a Continue card
 *
 * Run: node tests/tinkercad-series-nav.js
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const COURSES_FILE = path.join(ROOT, 'content', 'courses.json');
const HUB = '/workshops/my-first-3d-prints-fidget-toy.html';
const SERIES = [
  'tinkercad-ep1-spinner',
  'tinkercad-ep2-popit',
  'tinkercad-ep3-blocks',
  'tinkercad-ep4-pattern',
  'tinkercad-ep5-phonestand',
  'tinkercad-ep6-marblerun',
  'tinkercad-ep7-keychain',
  'tinkercad-ep8-shapes',
];

function staticChecks() {
  const data = JSON.parse(fs.readFileSync(COURSES_FILE, 'utf8'));
  const course = data.courses.find((c) => c.id === 'tinkercad-ep1-spinner');
  assert.ok(course, 'courses.json has the My First 3D Prints course');
  assert.equal(course.name, 'My First 3D Prints');
  assert.deepEqual(course.steps.map((s) => s.slug), SERIES, 'course lists all 8 episodes in order');

  SERIES.forEach((slug) => {
    const file = path.join(ROOT, 'workshops', slug + '.html');
    assert.ok(fs.existsSync(file), 'episode page exists: ' + slug + '.html');
    const src = fs.readFileSync(file, 'utf8');
    assert.ok(/class="btn-tinkercad"/.test(src), slug + ' has an Open Tinkercad CTA');
    assert.ok(/href="https:\/\/www\.tinkercad\.com\/"/.test(src), slug + ' links to tinkercad.com');
    assert.ok(/workshop-course-nav\.js/.test(src), slug + ' loads the shared course nav');
  });
  console.log('PASS static: 8 episodes link to Tinkercad and load the course nav');
}

async function browserChecks() {
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.glb': 'model/gltf-binary',
  };
  const server = http.createServer((req, res) => {
    let file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const systemChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || (fs.existsSync(systemChrome) ? systemChrome : undefined);
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push('console: ' + m.text());
    });
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      if (r.url().startsWith(base) || r.url().startsWith('data:')) r.continue();
      else r.abort();
    });

    const nav = async (file) => {
      errors.length = 0;
      await page.goto(base + file, { waitUntil: 'load' });
      await page.waitForSelector('[data-course-nav]', { timeout: 10000 });
      return page.evaluate(() => {
        const root = document.querySelector('[data-course-nav]');
        const href = (s) => {
          const e = root.querySelector(s);
          return e ? e.getAttribute('href') : null;
        };
        const cta = document.querySelector('.btn-tinkercad');
        return {
          count: (root.querySelector('.ws-course-nav-count') || {}).textContent,
          course: (root.querySelector('.ws-course-nav-course') || {}).textContent,
          prev: href('.ws-course-nav-prev'),
          next: href('.ws-course-nav-next'),
          open: cta ? cta.getAttribute('href') : null,
        };
      });
    };

    const first = await nav('/workshops/tinkercad-ep1-spinner.html');
    assert.equal(first.course, 'My First 3D Prints');
    assert.equal(first.count, 'Step 1 of 8');
    assert.equal(first.prev, HUB, 'first step Back goes to the series hub');
    assert.equal(first.next, '/workshops/tinkercad-ep2-popit.html');
    assert.equal(first.open, 'https://www.tinkercad.com/', 'Open Tinkercad links to the browser tool');
    assert.deepEqual(errors, []);

    const middle = await nav('/workshops/tinkercad-ep4-pattern.html');
    assert.equal(middle.count, 'Step 4 of 8');
    assert.equal(middle.prev, '/workshops/tinkercad-ep3-blocks.html');
    assert.equal(middle.next, '/workshops/tinkercad-ep5-phonestand.html');
    assert.equal(middle.open, 'https://www.tinkercad.com/');

    const last = await nav('/workshops/tinkercad-ep8-shapes.html');
    assert.equal(last.count, 'Step 8 of 8');
    assert.equal(last.prev, '/workshops/tinkercad-ep7-keychain.html');
    assert.equal(last.next, HUB, 'last step Next goes to the series hub');

    await page.setViewport({ width: 390, height: 900 });
    await page.goto(base + '/workshops/tinkercad-ep1-spinner.html', { waitUntil: 'load' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(overflow <= 390, 'episode fits 390px, got ' + overflow);

    //Hub: progress badge from saved progress plus a Continue card.
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(base + HUB, { waitUntil: 'load' });
    await page.evaluate(() => {
      localStorage.setItem('jvds-tinkercad-ep1-spinner-v2', JSON.stringify({ version: 1, completed: [1, 2], total: 9, xp: 30 }));
      localStorage.setItem('jvds_last_course_step', '/workshops/tinkercad-ep3-blocks.html');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.ep-card .ws-progress-badge', { timeout: 10000 });
    const hub = await page.evaluate(() => ({
      cards: document.querySelectorAll('.ep-card').length,
      badge: (document.querySelector('.ep-card .ws-progress-badge') || {}).textContent,
      resume: (document.querySelector('.learn-resume-card') || {}).getAttribute
        ? document.querySelector('.learn-resume-card').getAttribute('href')
        : null,
    }));
    assert.equal(hub.cards, 8, 'series hub lists 8 episode cards');
    assert.ok(/progress/i.test(hub.badge || ''), 'episode card shows an in-progress badge, got ' + hub.badge);
    assert.equal(hub.resume, '/workshops/tinkercad-ep3-blocks.html', 'Continue card points at the saved episode');

    await page.setViewport({ width: 390, height: 900 });
    await page.reload({ waitUntil: 'load' });
    const hubWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(hubWidth <= 390, 'series hub fits 390px, got ' + hubWidth);

    console.log('PASS browser: step/prev/next bars, Open Tinkercad link, hub badges + Continue, 390px clean');
  } finally {
    await browser.close();
    server.close();
  }
}

(async () => {
  staticChecks();
  await browserChecks();
})().catch((e) => {
  console.error('FAIL tests/tinkercad-series-nav.js');
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
