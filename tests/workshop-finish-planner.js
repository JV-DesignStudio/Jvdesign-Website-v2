/* Verifies the shared workshop engine offers "Add my next step to the Game
   Planner" on the finish banner, that the click writes a qb-data-v1 card via the
   shared bridge, and that it does not add duplicates. */
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '..');
const PAGE = 'workshops/blender-cube-workshop.html';
let failures = 0;
function check(name, ok, detail = '') { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!ok) failures++; }
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  server.listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push('console: ' + m.text()); });
    await page.setRequestInterception(true);
    page.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 1440, height: 900 });

    await page.goto(base + '/' + PAGE, { waitUntil: 'load' });
    const meta = await page.evaluate(() => ({ total: window.WORKSHOP_TOTAL, key: window.WORKSHOP_KEY }));
    check('workshop exposes total + key', meta.total >= 1 && !!meta.key, meta.total + ' / ' + meta.key);

    await page.evaluate((total, key) => {
      const completed = []; for (let i = 1; i <= total; i++) completed.push(i);
      localStorage.setItem(key, JSON.stringify({ completed, total, xp: 120, level: 2, bestStreak: 3, totalQuizzes: total, correctFirst: total }));
    }, meta.total, meta.key);
    await page.reload({ waitUntil: 'load' });

    const banner = await page.evaluate(() => {
      const btn = document.querySelector('#finishBanner .finish-planner');
      return {
        shown: document.getElementById('finishBanner').classList.contains('show'),
        count: document.querySelectorAll('#finishBanner .finish-planner').length,
        text: btn ? btn.textContent.trim() : '',
        sw: document.documentElement.scrollWidth,
      };
    });
    check('finish banner shown when complete', banner.shown);
    check('planner button appears once', banner.count === 1, 'count ' + banner.count);
    check('planner button labelled', /Game Planner/i.test(banner.text), banner.text);
    check('desktop no overflow', banner.sw <= 1442, banner.sw + '');

    await page.click('#finishBanner .finish-planner');
    await page.waitForFunction(() => {
      try { const d = JSON.parse(localStorage.getItem('qb-data-v1') || '{}'); return (d.cards || []).some(c => /^My next step after/.test(c.title)); } catch (e) { return false; }
    }, { timeout: 5000 }).catch(() => {});
    const saved = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('qb-data-v1') || '{}');
      const card = (d.cards || []).find(c => /^My next step after/.test(c.title));
      return { cards: (d.cards || []).length, title: card ? card.title : '', link: card ? card.link : '', priority: card ? card.priority : '' };
    });
    check('click adds a next-step card to the Game Planner', !!saved.title, JSON.stringify(saved));
    check('added card links to the Game Planner', saved.link === '/tools/quest-board.html', saved.link);
    check('added card is a big step', saved.priority === 'high', saved.priority);

    // The planner button marks itself done and a second click cannot duplicate.
    const btnAfter = await page.evaluate(() => {
      const b = document.querySelector('#finishBanner .finish-planner');
      return { text: b.textContent.trim(), disabled: b.disabled };
    });
    check('button confirms it was added', /Added/i.test(btnAfter.text) && btnAfter.disabled, JSON.stringify(btnAfter));

    await page.setViewport({ width: 390, height: 844 });
    await new Promise(r => setTimeout(r, 200));
    const mobile = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('390 no horizontal overflow', mobile <= 2, 'overflow=' + mobile);
    check('no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' check(s) failed'); process.exit(1); }
  console.log('\nPASS workshop-finish-planner: finish banner adds a next step to the Game Planner');
})().catch(e => { console.error(e); process.exit(1); });
