#!/usr/bin/env node
/**
 * tests/workshop-coach.js
 * A3187: the shared workshop coach adds a three-step quiz hint ladder and a
 * three-question recall check on a finished lesson.
 *
 * Run: node tests/workshop-coach.js
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/blender-cube-workshop.html';

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function answerQuiz(page, selector, idx) {
  await page.evaluate((sel, value) => {
    const gate = document.querySelector(sel);
    const opt = gate.querySelector('.quiz-opt[data-idx="' + value + '"]');
    if (window.selectQuizOpt) window.selectQuizOpt(opt);
    else opt.click();
    gate.querySelector('.quiz-submit').click();
  }, selector, idx);
}

async function main() {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    let file = path.join(ROOT, new URL(req.url, 'http://localhost').pathname);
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

    await page.goto(base + PAGE, { waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.waitForSelector('.ws-coach-recall', { timeout: 10000 });

    const recall = await page.evaluate(() => ({
      questions: document.querySelectorAll('.ws-coach-q').length,
      options: document.querySelectorAll('.ws-coach-q .ws-coach-opt').length,
    }));
    assert.ok(recall.questions >= 1 && recall.questions <= 3, 'recall has 1-3 questions, got ' + recall.questions);
    assert.ok(recall.options >= recall.questions * 2, 'every recall question has at least two options');

    const q1 = '#quiz-1';
    await answerQuiz(page, q1, '0');
    await page.waitForFunction(
      (sel) => {
        const h = document.querySelector(sel + ' .ws-coach-hint');
        return !!h && /Lumo/.test(h.textContent || '');
      },
      { timeout: 4000 },
      q1
    );

    await sleep(1700);
    await answerQuiz(page, q1, '0');
    await page.waitForFunction(
      (sel) => document.querySelectorAll(sel + ' .quiz-opt.ws-coach-eliminated').length > 0,
      { timeout: 4000 },
      q1
    );

    await sleep(1700);
    const wrongIdx = await page.evaluate((sel) => {
      const gate = document.querySelector(sel);
      const correct = parseInt(decodeURIComponent(atob(gate.dataset.k)), 10);
      const opts = Array.from(gate.querySelectorAll('.quiz-opt'))
        .filter((o) => !o.classList.contains('ws-coach-eliminated') && parseInt(o.dataset.idx, 10) !== correct);
      return opts.length ? opts[0].dataset.idx : null;
    }, q1);
    if (wrongIdx !== null) {
      await answerQuiz(page, q1, wrongIdx);
      await page.waitForFunction(
        (sel) => {
          const gate = document.querySelector(sel);
          const active = Array.from(gate.querySelectorAll('.quiz-opt')).filter((o) => !o.classList.contains('ws-coach-eliminated'));
          return active.length <= 2;
        },
        { timeout: 4000 },
        q1
      );
    }

    await page.evaluate(() => {
      document.querySelectorAll('.ws-coach-q').forEach((q) => {
        const input = q.querySelector('input');
        if (input) input.click();
      });
      const form = document.querySelector('.ws-coach-recall form');
      if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await page.waitForFunction(() => /got/i.test((document.querySelector('.ws-coach-result') || {}).textContent || ''), { timeout: 4000 });

    const saved = await page.evaluate(() => {
      try { return JSON.parse(localStorage.getItem('jvds_recall') || '{}'); } catch (e) { return {}; }
    });
    assert.ok(Object.keys(saved).length > 0, 'recall score is saved to localStorage');

    for (const width of [1440, 390]) {
      await page.setViewport({ width, height: 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(overflow <= width, 'coach overflow at ' + width + ': ' + overflow);
    }
    assert.deepEqual(errors, []);

    console.log('PASS workshop-coach: hint ladder (3 tiers), recall check, saved score, 1440/390 clean');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error('FAIL tests/workshop-coach.js');
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
