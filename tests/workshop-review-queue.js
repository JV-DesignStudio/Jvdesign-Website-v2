// workshop-review-queue.js - A2286 regression guard.
//
// Quizzes and fills are one-shot, so a wrong answer is kept on the device and
// up to two are resurfaced at the start of the next lesson in the same series.
// Quiz cards clear when re-answered correctly; a fill card reveals the answer
// and clears when the learner says they have it. Nothing crosses into an
// unrelated course, and items from the same lesson do not resurface.
//
// Run: node tests/workshop-review-queue.js
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

(async () => {
  let failures = 0;
  const check = (name, ok, detail = '') => {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  };

  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const waitEngine = (page) => page.waitForFunction(() => window.CW && window.CW_CONFIG && window.CW_CONFIG.steps, { timeout: 8000 });

  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 1440, height: 900 });

    // 1) Record a wrong quiz answer on lesson 1 of the cpp-tower series.
    await page.goto(base + '/workshops/cpp-tower-part1-workshop.html', { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await waitEngine(page);

    const derived = await page.evaluate(() => ({ series: window.CW.reviewInfo().series, lesson: window.CW.reviewInfo().lesson, key: window.CW.reviewInfo().key }));
    check('part 1 derives series cpp-tower, lesson 1', derived.series === 'cpp-tower' && derived.lesson === 1, JSON.stringify(derived));

    const missed = await page.evaluate(() => {
      const step = window.CW_CONFIG.steps.find((s) => s.quiz && s.quiz.options && s.quiz.options.length > 1);
      const wrong = (step.quiz.correct + 1) % step.quiz.options.length;
      window.CW.selectQuiz(step.num, wrong);
      window.CW.checkQuiz(step.num);
      const arr = JSON.parse(localStorage.getItem(window.CW.reviewInfo().key) || '[]');
      return { question: step.quiz.question, arr: arr };
    });
    check('a wrong quiz answer is stored for the series', missed.arr.length === 1 && missed.arr[0].type === 'quiz' && missed.arr[0].lesson === 1,
      JSON.stringify(missed.arr.map((x) => x.id)));

    // 2) It resurfaces on lesson 2 of the same series and clears on a correct answer.
    await page.goto(base + '/workshops/cpp-tower-part2-workshop.html', { waitUntil: 'load' });
    await waitEngine(page);
    const p2 = await page.evaluate(() => ({ series: window.CW.reviewInfo().series, lesson: window.CW.reviewInfo().lesson, key: window.CW.reviewInfo().key }));
    check('part 2 derives the same series, lesson 2', p2.series === 'cpp-tower' && p2.lesson === 2, JSON.stringify(p2));

    const surface = await page.evaluate(() => {
      const block = document.querySelector('.cw-review');
      return { present: !!block, items: block ? block.querySelectorAll('.cw-review-item').length : 0,
        text: block ? block.querySelector('.cw-review-q')?.textContent : '' };
    });
    check('the missed question resurfaces on the next lesson', surface.present && surface.items === 1, JSON.stringify(surface));
    check('the resurfaced question matches the one missed', surface.text === missed.question);

    const cleared = await page.evaluate(() => {
      const opt = document.querySelector('.cw-review-item .cw-review-opt');
      // find the correct one by matching stored item's answer via storage
      const item = JSON.parse(localStorage.getItem(window.CW.reviewInfo().key) || '[]')[0];
      const buttons = document.querySelectorAll('.cw-review-item .cw-review-opt');
      buttons[item.correct].click();
      const arr = JSON.parse(localStorage.getItem(window.CW.reviewInfo().key) || '[]');
      return { remaining: arr.length, fb: document.querySelector('.cw-review-fb').textContent };
    });
    check('answering it correctly clears it', cleared.remaining === 0 && /remembered/i.test(cleared.fb), JSON.stringify(cleared));

    // 3) At most two resurface, and a same-lesson item is not shown.
    await page.evaluate(() => {
      const key = window.CW.reviewInfo().key;
      const mk = (n) => ({ id: 'seed' + n, type: 'quiz', lesson: 1, step: n, question: 'Q' + n, options: ['a', 'b'], correct: 1, chosen: 0, ts: Date.now() + n });
      localStorage.setItem(key, JSON.stringify([mk(1), mk(2), mk(3)]));
    });
    await page.reload({ waitUntil: 'load' });
    await waitEngine(page);
    const capped = await page.evaluate(() => document.querySelectorAll('.cw-review-item').length);
    check('at most two questions resurface', capped === 2, 'count=' + capped);

    await page.evaluate(() => {
      const key = window.CW.reviewInfo().key;
      localStorage.setItem(key, JSON.stringify([{ id: 'same', type: 'quiz', lesson: 2, step: 1, question: 'same lesson', options: ['a', 'b'], correct: 1, chosen: 0, ts: Date.now() }]));
    });
    await page.reload({ waitUntil: 'load' });
    await waitEngine(page);
    const same = await page.evaluate(() => !!document.querySelector('.cw-review'));
    check('a same-lesson miss does not resurface', same === false);

    // 4) A fill card reveals the answer and clears when acknowledged.
    await page.evaluate(() => {
      const key = window.CW.reviewInfo().key;
      localStorage.setItem(key, JSON.stringify([{ id: 'fill1', type: 'fill', lesson: 1, step: 1,
        question: 'Set the speed to ___ and the colour to ___.', options: [], correct: ['fast', 'red'], chosen: ['slow', 'blue'], ts: Date.now() }]));
    });
    await page.reload({ waitUntil: 'load' });
    await waitEngine(page);
    const fillShown = await page.evaluate(() => {
      const f = document.querySelector('.cw-review-fill');
      return { present: !!f, text: f ? f.textContent : '' };
    });
    check('a missed fill reveals its answers', fillShown.present && /fast/.test(fillShown.text) && /red/.test(fillShown.text), fillShown.text);

    const fillCleared = await page.evaluate(() => {
      document.querySelector('.cw-review-item .cw-review-opt.good').click();
      return JSON.parse(localStorage.getItem(window.CW.reviewInfo().key) || '[]').length;
    });
    check('acknowledging a fill card clears it', fillCleared === 0, 'remaining=' + fillCleared);

    // 5) It does not leak into an unrelated course.
    await page.evaluate(() => {
      localStorage.setItem(window.CW.reviewInfo().key, JSON.stringify([{ id: 'leak', type: 'quiz', lesson: 1, step: 1, question: 'cpp only', options: ['a', 'b'], correct: 1, chosen: 0, ts: Date.now() }]));
    });
    await page.goto(base + '/workshops/js-flappy-workshop.html', { waitUntil: 'load' });
    await waitEngine(page);
    const unrelated = await page.evaluate(() => ({ series: window.CW.reviewInfo().series, block: !!document.querySelector('.cw-review') }));
    check('a miss never resurfaces in an unrelated course', unrelated.series !== 'cpp-tower' && unrelated.block === false, JSON.stringify(unrelated));

    // 6) No horizontal overflow with cards at both breakpoints.
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const tag = vp.width + 'x' + vp.height;
      await page.setViewport(vp);
      await page.goto(base + '/workshops/cpp-tower-part2-workshop.html', { waitUntil: 'load' });
      await waitEngine(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      check(tag + ' review cards do not overflow', overflow);
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: missed questions resurface on the next lesson and clear correctly');
})().catch((e) => { console.error(e); process.exit(1); });
