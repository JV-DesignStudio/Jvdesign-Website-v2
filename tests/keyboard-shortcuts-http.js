const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19318;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(root, url));
  if (!file.startsWith(path.normalize(root))) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  await new Promise((resolve) => server.listen(port, resolve));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|ERR_ABORTED|ERR_FILE_NOT_FOUND|favicon|googletagmanager|google-analytics/.test(text)) return;
    errors.push('console: ' + text);
  });

  for (const width of [1440, 390]) {
    await page.setViewport({ width, height: width === 390 ? 844 : 900 });
    await page.goto('http://127.0.0.1:' + port + '/tools/keyboard-shortcuts.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await new Promise((resolve) => setTimeout(resolve, 400));
    const state = await page.evaluate(() => {
      const howto = document.querySelector('.cheat-howto');
      const list = howto ? howto.querySelectorAll('ol li') : [];
      return {
        title: document.title,
        hero: !!document.querySelector('.cheat-hero h1'),
        print: !!document.querySelector('[data-action="print"]'),
        howto: howto ? howto.querySelector('h2').textContent.trim() : '',
        steps: list.length,
        tabs: document.querySelectorAll('.tab-btn').length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      };
    });
    check(width + 'px: title loads', /Keyboard Shortcuts/i.test(state.title), state.title);
    check(width + 'px: hero heading renders', state.hero);
    check(width + 'px: print button renders', state.print);
    check(width + 'px: how-to block renders', /How to use/i.test(state.howto), state.howto);
    check(width + 'px: three how-to steps', state.steps === 3, String(state.steps));
    check(width + 'px: engine tabs render', state.tabs >= 5, String(state.tabs));
    check(width + 'px: no horizontal overflow', state.overflow <= 2, String(state.overflow));
  }
  check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));

  await browser.close();
  server.close();
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nALL KEYBOARD SHORTCUT PAGE CHECKS PASSED');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
