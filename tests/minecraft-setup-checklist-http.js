/* Checks the interactive setup checklist on the Minecraft setup-check page:
   - seven checkboxes render
   - ticking saves to localStorage and restores after reload
   - the progress counter updates
   - no runtime errors and no overflow at 390px
   Run: node tests/minecraft-setup-checklist-http.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const PAGE = '/workshops/minecraft-setup-check.html';
const KEY = 'jvds-minecraft-setup-check';

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    return res.end('missing ' + u);
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(base + PAGE, { waitUntil: 'load' });
    await page.evaluate((k) => { try { localStorage.removeItem(k); } catch (e) {} }, KEY);
    await page.reload({ waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.waitForSelector('.sc-check-input', { timeout: 10000 });

    const info = await page.evaluate(() => ({
      count: document.querySelectorAll('.sc-check-input').length,
      script: [...document.scripts].some((s) => (s.src || '').endsWith('workshop-minecraft-tools.js')),
      progress: !!document.querySelector('.sc-check-progress'),
      progressText: (document.querySelector('.sc-check-progress') || {}).textContent || ''
    }));
    check('seven checklist checkboxes', info.count === 7, String(info.count));
    check('helper script loads on setup page', info.script);
    check('progress counter is present', info.progress && /0 of 7 checked/.test(info.progressText), info.progressText);

    const moved = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.sc-check-input')];
      boxes[0].checked = true;
      boxes[0].dispatchEvent(new Event('change', { bubbles: true }));
      boxes[1].checked = true;
      boxes[1].dispatchEvent(new Event('change', { bubbles: true }));
      return {
        store: localStorage.getItem('jvds-minecraft-setup-check'),
        progress: document.querySelector('.sc-check-progress').textContent,
        done: document.querySelectorAll('.sc-checklist li.sc-done').length
      };
    });
    check('ticking two items saves to localStorage', /"checked":\[0,1\]/.test(moved.store || ''), moved.store || 'null');
    check('progress updates to 2 of 7', /2 of 7 checked/.test(moved.progress), moved.progress);
    check('ticked rows get the done style', moved.done === 2, String(moved.done));

    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.sc-check-input', { timeout: 10000 });
    const restored = await page.evaluate(() => ({
      checked: [...document.querySelectorAll('.sc-check-input')].filter((c) => c.checked).length,
      progress: document.querySelector('.sc-check-progress').textContent
    }));
    check('ticks restore after reload', restored.checked === 2, String(restored.checked));
    check('restored progress reads 2 of 7', /2 of 7 checked/.test(restored.progress), restored.progress);

    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.goto(base + PAGE, { waitUntil: 'load' });
    const over = await page.evaluate(() => document.documentElement.scrollWidth);
    check('no overflow at 390px', over <= 392, String(over));

    check('no runtime errors', errors.length === 0, errors.join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) {
    console.log('\n' + failures + ' FAILURE(S)');
    process.exit(1);
  }
  console.log('\nALL MINECRAFT SETUP CHECKLIST TESTS PASSED');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
