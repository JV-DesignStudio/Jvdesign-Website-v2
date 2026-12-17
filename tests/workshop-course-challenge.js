#!/usr/bin/env node
// tests/workshop-course-challenge.js (A2269)
// Proves the end-of-course challenge on the verified flagship series:
//   - it mixes ideas from earlier episodes and has no solution/walkthrough UI
//   - a learner can complete it without opening a solution
//   - XP is awarded once, even across reload and reset
//   - reset clears the challenge cleanly
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = path.join(ROOT, 'content', 'course-challenges.json');
const COURSES = path.join(ROOT, 'content', 'courses.json');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.zip': 'application/zip' };

function loadChallenge() {
  const data = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  return (data.challenges || []).find((c) => c.courseId === 'js-flappy-workshop');
}

function staticChecks() {
  const check = loadChallenge();
  assert.ok(check, 'verified challenge exists for My First Browser Game');
  assert.ok(check.step && check.title && check.intro, 'challenge has a step, title and intro');
  assert.ok(Array.isArray(check.questions) && check.questions.length === 3, 'challenge mixes three earlier ideas');
  const froms = new Set(check.questions.map((q) => q.from));
  assert.ok(froms.size >= 2, 'questions come from earlier episodes');
  assert.ok(check.questions.every((q) => !('solution' in q) && !('answer' in q) && typeof q.correct === 'number'), 'no solution is shipped in the challenge data');
  assert.ok(check.build && check.build.confirm && check.build.prompt, 'build task has a confirmation');
  assert.ok(check.xp > 0, 'challenge carries XP');
  const courses = JSON.parse(fs.readFileSync(COURSES, 'utf8')).courses || [];
  const course = courses.find((c) => c.id === 'js-flappy-workshop');
  assert.ok(course, 'course exists');
  assert.equal(course.steps[course.steps.length - 1].slug, check.step, 'challenge sits on the last step of the series');
  assert.ok(fs.existsSync(path.join(ROOT, 'workshops', check.step + '.html')), 'last step page exists');
  console.log('PASS static: challenge mixes ' + froms.size + ' earlier episodes, no solution data, sits on the last step');
}

async function browserChecks() {
  const check = loadChallenge();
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

    await page.goto(base + '/workshops/' + check.step + '.html', { waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-final-challenge="js-flappy-workshop"]', { timeout: 12000 });

    const shape = await page.evaluate(() => {
      const sec = document.querySelector('[data-final-challenge="js-flappy-workshop"]');
      const text = sec.textContent;
      return {
        tasks: sec.querySelectorAll('.ws-final-challenge-task').length,
        radios: sec.querySelectorAll('input[type="radio"]').length,
        hasBuild: !!sec.querySelector('input[type="checkbox"]'),
        solutionUi: sec.querySelectorAll('.explain-show,.explain-model,.cw-solution,.solution-toggle').length,
        badWords: /model answer|step-by-step guide|open the solution/i.test(text),
        overflow: document.documentElement.scrollWidth <= window.innerWidth + 1
      };
    });
    assert.equal(shape.tasks, 3, 'three mixed questions render');
    assert.ok(shape.radios >= 6, 'question options render');
    assert.ok(shape.hasBuild, 'build task confirmation renders');
    assert.equal(shape.solutionUi, 0, 'no solution UI inside the challenge');
    assert.ok(!shape.badWords, 'challenge text offers no walkthrough');
    assert.ok(shape.overflow, 'no overflow at 1440');
    assert.equal(await page.$eval('.ws-final-challenge', (el) => el.getAttribute('data-challenge-complete')), null, 'challenge starts incomplete');

    const bonus = async () => page.evaluate(() => {
      try { return (JSON.parse(localStorage.getItem('jvds_profile') || '{}').bonusXP || 0); } catch (e) { return 0; }
    });
    const before = await bonus();

    // Unfinished submit is blocked without any solution.
    await page.click('.ws-final-challenge-submit');
    await page.waitForSelector('.ws-final-challenge-result.is-fail:not([hidden])', { timeout: 3000 });
    assert.equal(await page.$eval('.ws-final-challenge', (el) => el.getAttribute('data-challenge-complete')), null, 'empty submit does not complete');

    // One wrong answer shows a hint, not the answer.
    const first = check.questions[0];
    const wrong = (first.correct + 1) % first.options.length;
    await page.click('input[name="final-js-flappy-workshop-' + first.id + '"][value="' + wrong + '"]');
    await page.evaluate((c) => {
      c.questions.slice(1).forEach((q) => {
        const el = document.querySelector('input[name="final-js-flappy-workshop-' + q.id + '"][value="' + q.correct + '"]');
        if (el) el.checked = true;
      });
      const build = document.querySelector('input[name="final-js-flappy-workshop-build"]');
      if (build) build.checked = true;
    }, check);
    await page.click('.ws-final-challenge-submit');
    await page.waitForSelector('.ws-final-challenge-result.is-fail:not([hidden])', { timeout: 3000 });
    const wrongState = await page.evaluate(() => {
      const hint = document.querySelector('.ws-final-challenge-task.is-wrong .ws-final-challenge-hint');
      return {
        wrongTask: !!document.querySelector('.ws-final-challenge-task.is-wrong'),
        hint: hint && !hint.hidden ? hint.textContent : '',
        complete: document.querySelector('.ws-final-challenge').getAttribute('data-challenge-complete')
      };
    });
    assert.ok(wrongState.wrongTask, 'wrong answer is marked');
    assert.ok(wrongState.hint && wrongState.hint.length > 10, 'a hint appears for the wrong answer');
    assert.equal(wrongState.complete, null, 'wrong answer does not complete');

    const answerAll = async () => {
      await page.evaluate((c) => {
        c.questions.forEach((q) => {
          const el = document.querySelector('input[name="final-js-flappy-workshop-' + q.id + '"][value="' + q.correct + '"]');
          if (el) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }
        });
        const build = document.querySelector('input[name="final-js-flappy-workshop-build"]');
        if (build) { build.checked = true; build.dispatchEvent(new Event('change', { bubbles: true })); }
      }, check);
    };
    await answerAll();
    await page.click('.ws-final-challenge-submit');
    await page.waitForSelector('.ws-final-challenge-result.is-complete:not([hidden])', { timeout: 3000 });
    const after = await bonus();
    assert.equal(after - before, check.xp, 'XP awarded on completion');
    const completeState = await page.evaluate(() => {
      const sec = document.querySelector('.ws-final-challenge');
      const saved = JSON.parse(localStorage.getItem('jvds_final_challenge_js-flappy-workshop') || 'null');
      return {
        flag: sec.getAttribute('data-challenge-complete'),
        formHidden: sec.querySelector('.ws-final-challenge-form').hidden,
        completed: saved && saved.completed === true,
        awarded: localStorage.getItem('jvds_final_challenge_award_js-flappy-workshop')
      };
    });
    assert.equal(completeState.flag, 'true', 'challenge shows complete');
    assert.ok(completeState.formHidden, 'form collapses on completion');
    assert.ok(completeState.completed, 'completion saved locally');
    assert.equal(completeState.awarded, '1', 'award flag saved');

    // Reload: still complete, XP not awarded a second time.
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.ws-final-challenge-result.is-complete:not([hidden])', { timeout: 12000 });
    assert.equal(await bonus(), after, 'reload does not award XP again');

    // Reset clears the challenge cleanly but never claws back or re-awards XP.
    await page.click('.ws-final-challenge-reset');
    const resetState = await page.evaluate(() => {
      const sec = document.querySelector('.ws-final-challenge');
      return {
        flag: sec.getAttribute('data-challenge-complete'),
        formHidden: sec.querySelector('.ws-final-challenge-form').hidden,
        resultHidden: sec.querySelector('.ws-final-challenge-result').hidden,
        checked: sec.querySelectorAll('input:checked').length,
        saved: localStorage.getItem('jvds_final_challenge_js-flappy-workshop'),
        awarded: localStorage.getItem('jvds_final_challenge_award_js-flappy-workshop')
      };
    });
    assert.equal(resetState.flag, null, 'reset clears complete state');
    assert.equal(resetState.formHidden, false, 'reset shows the form again');
    assert.equal(resetState.resultHidden, true, 'reset hides the result');
    assert.equal(resetState.checked, 0, 'reset clears every answer and the build tick');
    assert.equal(resetState.saved, null, 'reset clears saved attempt');
    assert.equal(resetState.awarded, '1', 'reset keeps the once-only award flag');
    assert.equal(await bonus(), after, 'reset leaves XP untouched');

    await answerAll();
    await page.click('.ws-final-challenge-submit');
    await page.waitForSelector('.ws-final-challenge-result.is-complete:not([hidden])', { timeout: 3000 });
    assert.equal(await bonus(), after, 'completing again after reset does not award XP twice');

    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 950 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'challenge clean at ' + width);
    }

    const real = errors.filter((m) => !/Content Security Policy|Failed to load resource|net::ERR/i.test(m));
    assert.deepEqual(real, [], 'no page errors');
    console.log('PASS browser: mixed challenge completes without a solution, XP awarded once across reload/reset, reset clean, 390/1440 clean');
  } finally {
    await browser.close();
    server.close();
  }
}

(async () => {
  staticChecks();
  await browserChecks();
})().catch((e) => {
  console.error('FAIL tests/workshop-course-challenge.js');
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
