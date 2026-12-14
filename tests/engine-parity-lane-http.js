/* Engine parity lane test (A3072).
   Proves a ready non-Godot build-along surfaces the engine lane: a browser
   prototype chip, complete engine metadata on every step, and (once finished)
   the "Now build this in <engine>" guide with file, ordered actions and a
   checkpoint, plus the starter project downloading from the same page.
   A3070 moved the lane from a per-step panel into the finish banner. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/cpp-snake-workshop.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.zip': 'application/zip' };

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(base + '/' + PAGE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.CW_CONFIG && document.querySelectorAll('.cw-step').length > 0, { timeout: 10000 });

    const data = await page.evaluate(() => ({
      steps: window.CW_CONFIG.steps.map((s) => ({
        num: s.num,
        name: s.engine && s.engine.name,
        file: s.engine && s.engine.file,
        doCount: s.engine && Array.isArray(s.engine.do) ? s.engine.do.length : 0,
        check: s.engine && s.engine.check
      })),
      protoChip: (document.querySelector('.cw-proto-chip') || {}).textContent || '',
      projectHref: (document.querySelector('.cw-engine-project') || {}).getAttribute ? document.querySelector('.cw-engine-project').getAttribute('href') : ''
    }));

    assert.ok(data.steps.length >= 1, 'steps found');
    for (const s of data.steps) {
      assert.ok(s.name, 'step ' + s.num + ' engine name');
      assert.ok(s.file, 'step ' + s.num + ' engine file');
      assert.ok(s.doCount >= 3, 'step ' + s.num + ' needs 3 actions, got ' + s.doCount);
      assert.ok(s.check, 'step ' + s.num + ' engine checkpoint');
    }
    const engineName = (data.steps.find((s) => s.name) || {}).name || '';
    assert.match(data.protoChip, /Browser prototype/);
    assert.ok(data.protoChip.includes(engineName), 'prototype chip names the engine: ' + data.protoChip);
    assert.match(data.projectHref || '', /\.zip$/);

    const zip = await page.evaluate(async (href) => {
      const r = await fetch(href);
      return { status: r.status, bytes: (await r.arrayBuffer()).byteLength };
    }, data.projectHref);
    assert.equal(zip.status, 200, 'starter status');
    assert.ok(zip.bytes > 100, 'starter bytes ' + zip.bytes);

    /* Drive every step with its solution so the finish banner (and therefore the
       consolidated engine guide) appears, then check the guide's contents. */
    await page.evaluate(() => { window.__cwQuizDone = {}; });
    for (let guard = 0; guard < data.steps.length * 3; guard++) {
      const progressed = await page.evaluate(() => {
        const active = document.querySelector('.cw-step.active');
        if (!active) return false;
        const num = Number(active.id.replace('card-', ''));
        const step = window.CW_CONFIG.steps.find((s) => s.num === num);
        if (!step) return false;
        const ta = document.getElementById('editor-' + step.num);
        if (!ta) return false;
        ta.disabled = false;
        ta.readOnly = false;
        ta.value = step.solution;
        window.CW.checkStep(step.num);
        if (step.quiz && !window.__cwQuizDone[step.num]) {
          const opts = document.getElementById('quiz-opts-' + step.num);
          if (opts) {
            const els = opts.querySelectorAll('.cw-quiz-opt');
            if (els[step.quiz.correct]) els[step.quiz.correct].click();
            window.CW.checkQuiz(step.num);
            window.__cwQuizDone[step.num] = true;
          }
        }
        return true;
      });
      if (!progressed) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await new Promise((r) => setTimeout(r, 400));

    const guide = await page.evaluate(() => ({
      present: !!document.querySelector('.cw-engine-guide'),
      title: (document.querySelector('.cw-engine-guide-title') || {}).textContent || '',
      files: [...document.querySelectorAll('.cw-engine-guide-file')].map((e) => e.textContent.trim()),
      actions: [...document.querySelectorAll('.cw-engine-guide-step')].map((e) => e.querySelectorAll('.cw-engine-guide-do li').length),
      checks: document.querySelectorAll('.cw-engine-guide-check').length
    }));
    assert.ok(guide.present, 'engine guide appears on finish');
    assert.match(guide.title, /Now build this in /);
    assert.ok(guide.files.length >= 1, 'guide names the engine file');
    assert.ok(guide.actions.length >= 1 && guide.actions.every((n) => n >= 3), 'guide actions >= 3 each: ' + guide.actions.join(','));
    assert.ok(guide.checks >= 1, 'guide has a checkpoint');

    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 900 });
      await new Promise((r) => setTimeout(r, 120));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, 'overflow ' + overflow + 'px at ' + width);
    }
    assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '));
    console.log('PASS: ' + PAGE + ' renders a complete engine lane on every step and the starter downloads');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
