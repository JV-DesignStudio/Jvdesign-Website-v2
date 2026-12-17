#!/usr/bin/env node
// tests/workshop-readiness.js (A2288)
// Proves the reusable three-question readiness check: passing is remembered for
// the session, a failed answer links to the earlier course, and the same
// component renders on a second flagship course.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = path.join(ROOT, 'content', 'readiness-checks.json');
const COURSES = path.join(ROOT, 'content', 'courses.json');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

function staticChecks() {
  const data = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  const courses = JSON.parse(fs.readFileSync(COURSES, 'utf8')).courses || [];
  assert.ok(Array.isArray(data.checks) && data.checks.length >= 3, 'at least three flagship readiness checks');
  data.checks.forEach((check) => {
    assert.ok(check.courseId && check.course, 'check names its course');
    assert.ok(Array.isArray(check.questions) && check.questions.length === 3, check.courseId + ': three questions');
    assert.ok(check.earlier && check.earlier.href && check.earlier.label, check.courseId + ': earlier course link');
    const target = path.join(ROOT, check.earlier.href.replace(/^\//, ''));
    assert.ok(fs.existsSync(target), check.courseId + ': earlier page exists ' + check.earlier.href);
    const course = courses.find((c) => c.id === check.courseId);
    assert.ok(course, check.courseId + ': is a real course');
    assert.equal(course.steps[0].slug, check.step, check.courseId + ': check sits on the first step');
    assert.ok(fs.existsSync(path.join(ROOT, 'workshops', check.step + '.html')), check.courseId + ': first step page exists');
  });
  console.log('PASS static: ' + data.checks.length + ' reusable flagship readiness checks, all earlier links resolve');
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
    await page.setViewport({ width: 1440, height: 950 });

    await page.goto(base + '/workshops/python-catch-workshop.html', { waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-readiness="python-catch-workshop"]', { timeout: 10000 });

    const shape = await page.evaluate(() => {
      const sec = document.querySelector('[data-readiness="python-catch-workshop"]');
      const sets = [...sec.querySelectorAll('fieldset.ws-readiness-question')];
      return {
        questions: sets.length,
        radiosPerQuestion: sets.map((s) => s.querySelectorAll('input[type="radio"]').length),
        text: sec.textContent,
        hasLumo: /Lumo/i.test(sec.textContent),
        resultHidden: sec.querySelector('.ws-readiness-result').hidden,
        overflow: document.documentElement.scrollWidth <= window.innerWidth + 1
      };
    });
    assert.equal(shape.questions, 3, 'three questions render');
    assert.ok(shape.radiosPerQuestion.every((n) => n === 2), 'two answers per question');
    assert.ok(shape.hasLumo, 'Lumo names the check');
    assert.ok(shape.resultHidden, 'result starts hidden');
    assert.ok(shape.overflow, 'no horizontal overflow at 1440');

    const started = Date.now();
    for (let i = 0; i < 3; i++) await page.click('input[name="readiness-python-catch-workshop-' + i + '"][value="yes"]');
    await page.click('.ws-readiness-submit');
    await page.waitForSelector('.ws-readiness-result.is-pass:not([hidden])', { timeout: 3000 });
    const passMs = Date.now() - started;
    assert.ok(passMs < 60000, 'check runs in under a minute (' + passMs + 'ms)');

    const passed = await page.evaluate(() => ({
      text: document.querySelector('.ws-readiness-result.is-pass').textContent,
      formHidden: document.querySelector('.ws-readiness-form').hidden,
      session: sessionStorage.getItem('jvds_readiness_python-catch-workshop')
    }));
    assert.ok(/ready/i.test(passed.text), 'passing message shown');
    assert.ok(passed.formHidden, 'questions collapse after passing');
    assert.equal(passed.session, 'pass', 'passing stored for the session');

    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.ws-readiness-result.is-pass:not([hidden])', { timeout: 10000 });
    const persisted = await page.evaluate(() => ({
      formHidden: document.querySelector('.ws-readiness-form').hidden,
      text: document.querySelector('.ws-readiness-result.is-pass').textContent
    }));
    assert.ok(persisted.formHidden && /ready/i.test(persisted.text), 'passing is remembered after reload in the session');

    await page.click('.ws-readiness-again');
    await page.waitForFunction(() => {
      const f = document.querySelector('.ws-readiness-form');
      return f && !f.hidden;
    }, { timeout: 3000 });
    const cleared = await page.evaluate(() => sessionStorage.getItem('jvds_readiness_python-catch-workshop'));
    assert.equal(cleared, null, 'Check again clears the session pass');

    await page.click('input[name="readiness-python-catch-workshop-0"][value="no"]');
    await page.click('input[name="readiness-python-catch-workshop-1"][value="yes"]');
    await page.click('input[name="readiness-python-catch-workshop-2"][value="yes"]');
    await page.click('.ws-readiness-submit');
    await page.waitForSelector('.ws-readiness-result.is-fail:not([hidden])', { timeout: 3000 });
    const failed = await page.evaluate(() => {
      const sec = document.querySelector('[data-readiness="python-catch-workshop"]');
      const link = sec.querySelector('.ws-readiness-link');
      return {
        href: link ? link.getAttribute('href') : null,
        label: link ? link.textContent : '',
        session: sessionStorage.getItem('jvds_readiness_python-catch-workshop')
      };
    });
    assert.equal(failed.href, '/workshops/my-first-browser-game.html', 'failed answer links to the earlier course');
    assert.ok(/Try My First Browser Game/i.test(failed.label), 'earlier link names the course');
    assert.equal(failed.session, null, 'a failed answer is not stored as a pass');

    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 950 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      assert.ok(overflow, 'readiness clean at ' + width);
    }

    // Reusable component on a second flagship course.
    await page.setViewport({ width: 1440, height: 950 });
    await page.goto(base + '/workshops/js-flappy-workshop.html', { waitUntil: 'load' });
    await page.waitForSelector('[data-readiness="js-flappy-workshop"]', { timeout: 10000 });
    const second = await page.evaluate(() => {
      const sec = document.querySelector('[data-readiness="js-flappy-workshop"]');
      return {
        questions: sec.querySelectorAll('fieldset.ws-readiness-question').length,
        code: sec.getAttribute('data-readiness')
      };
    });
    assert.equal(second.questions, 3, 'same component renders on the second course');
    assert.equal(second.code, 'js-flappy-workshop');

    const real = errors.filter((m) => !/Content Security Policy|Failed to load resource|net::ERR/i.test(m));
    assert.deepEqual(real, [], 'no page errors');
    console.log('PASS browser: 3 questions, pass remembered for session, failed answer links earlier, 390/1440 clean, reused on My First Browser Game');
  } finally {
    await browser.close();
    server.close();
  }
}

(async () => {
  staticChecks();
  await browserChecks();
})().catch((e) => {
  console.error('FAIL tests/workshop-readiness.js');
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
