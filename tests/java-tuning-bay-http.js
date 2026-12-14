// Behaviour test for the Java Tuning Bay + Java Lab (A3540).
// Loads the Pong workshop, edits the Java values, runs them, plays the canvas
// Pong and checks the copy-to-GamePanel.java and Lab bridges.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

async function main() {
  let failures = 0;
  function check(name, ok, detail) {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  }

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('missing');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')) ? r.continue() : r.abort());
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(base + '/workshops/java-pong-workshop.html', { waitUntil: 'domcontentloaded', timeout: 30000 });

  await page.waitForFunction(() => {
    const c = document.getElementById('jtb-canvas');
    return c && c.getAttribute('data-ready') === '1';
  }, { timeout: 10000 }).catch(() => null);

  const ready = await page.$eval('#jtb-canvas', (c) => c.getAttribute('data-ready')).catch(() => null);
  check('tuning bay boots', ready === '1', String(ready));

  const stock = await page.$eval('#jtb-snippet', (el) => el.textContent);
  check('stock snippet has the constants', /PADDLE_SPEED = 5/.test(stock) && /WIN_SCORE    = 7/.test(stock), stock.replace(/\n/g, ' | '));

  await page.$eval('#jtb-source', (el) => {
    el.value = 'int paddleSpeed = 8;\nint ballSpeed = 7;\nint aiSpeed = 2;\nint winScore = 5;\nint paddleHeight = 90;';
  });
  await page.click('#jtb-run');
  await new Promise((r) => setTimeout(r, 200));

  const status = await page.$eval('#jtb-status', (el) => el.textContent);
  const tuned = await page.$eval('#jtb-snippet', (el) => el.textContent);
  const hud = await page.evaluate(() => ({
    speed: document.getElementById('jtb-speed').textContent,
    ai: document.getElementById('jtb-ai').textContent,
    win: document.getElementById('jtb-win').textContent
  }));
  check('run accepts tuned values', /Updated/i.test(status), status.trim());
  check('snippet carries tuned values', /PADDLE_SPEED = 8/.test(tuned) && /BALL_SPEED   = 7/.test(tuned) && /PADDLE_HEIGHT = 90/.test(tuned));
  check('hud updates from values', hud.speed === '7' && hud.ai === '2' && hud.win === '5', JSON.stringify(hud));

  await page.$eval('#jtb-source', (el) => { el.value = 'int paddleSpeed = 99;\nint ballSpeed = 4;\nint aiSpeed = 4;\nint winScore = 7;\nint paddleHeight = 70;'; });
  await page.click('#jtb-run');
  await new Promise((r) => setTimeout(r, 150));
  const badStatus = await page.$eval('#jtb-status', (el) => el.textContent);
  check('out of range is rejected', /between/i.test(badStatus), badStatus.trim());

  await page.click('.jtb-preset[data-preset="turbo"]');
  await new Promise((r) => setTimeout(r, 150));
  const turboSrc = await page.$eval('#jtb-source', (el) => el.value);
  const turboStatus = await page.$eval('#jtb-status', (el) => el.textContent);
  check('silly preset loads its values', /ballSpeed = 9/.test(turboSrc) && /Turbo ball/.test(turboStatus), turboStatus.trim());

  await page.click('.jtb-preset[data-preset="stock"]');
  await new Promise((r) => setTimeout(r, 150));
  await page.evaluate(() => document.getElementById('jtb-canvas').scrollIntoView({ block: 'center' }));
  await new Promise((r) => setTimeout(r, 250));
  const before = await page.$eval('#jtb-canvas', (c) => parseInt(c.getAttribute('data-p1y'), 10));
  await page.focus('#jtb-canvas');
  await page.keyboard.down('ArrowUp');
  await new Promise((r) => setTimeout(r, 350));
  await page.keyboard.up('ArrowUp');
  const after = await page.$eval('#jtb-canvas', (c) => parseInt(c.getAttribute('data-p1y'), 10));
  check('paddle moves from the keyboard', after < before, before + ' -> ' + after);

  await page.click('#jtb-copy');
  await new Promise((r) => setTimeout(r, 150));
  const copyStatus = await page.$eval('#jtb-status', (el) => el.textContent);
  check('copy reports what it copied', /Copied the constants/i.test(copyStatus), copyStatus.trim());

  const full = await page.$eval('#jtb-full', (el) => el.textContent);
  check('full GamePanel.java is assembled', /class GamePanel/.test(full) && /static final int WIN_SCORE = 7/.test(full) && /new Timer/.test(full));

  await page.$eval('#jtb-lab-copy', (el) => el.click());
  await new Promise((r) => setTimeout(r, 150));
  const labStatus = await page.$eval('#jtb-lab-status', (el) => el.textContent);
  check('Java Lab copies Main.java', /Copied Main\.java/i.test(labStatus), labStatus.trim());

  await page.setViewport({ width: 390, height: 840 });
  await new Promise((r) => setTimeout(r, 200));
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('mobile has no horizontal overflow', mobileOverflow <= 2, mobileOverflow + 'px');

  await page.setViewport({ width: 1440, height: 900 });
  await new Promise((r) => setTimeout(r, 200));
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('desktop has no horizontal overflow', desktopOverflow <= 2, desktopOverflow + 'px');

  check('no page errors', errors.length === 0, errors.join(' | '));

  await browser.close();
  server.close();
  if (failures) process.exit(1);
  console.log('\nPASS: java tuning bay');
}

main().catch((e) => { console.error(e); process.exit(1); });
