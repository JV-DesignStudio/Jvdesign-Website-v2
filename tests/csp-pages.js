// csp-pages.js - A3213 regression guard.
//
// A recent change edited inline scripts on the Learn guides (and the
// sky_high_with_friends game) without regenerating the Content-Security-Policy
// hashes, so the browser would refuse to run those scripts. This checks the
// global hash gate and that the affected pages load with no CSP console errors.
//
// Run: node tests/csp-pages.js
const http = require('http'), fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const PAGES = [
  '/games/sky_high_with_friends.html',
  '/learn/coding-for-kids.html',
  '/learn/how-to-make-a-game-for-kids.html',
  '/learn/make-a-game-on-a-locked-down-computer.html',
  '/learn/scratch-for-kids.html'
];

(async () => {
  let failures = 0;
  const check = (name, ok, detail = '') => {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  };

  const gate = spawnSync(process.execPath, [path.join(root, 'scripts', 'csp-hashes.js'), '--check'], { encoding: 'utf8' });
  check('csp-hashes --check passes (every inline script has a matching hash)', gate.status === 0, (gate.stdout + gate.stderr).split('\n').filter(Boolean).slice(-3).join(' | '));

  const server = http.createServer((req, res) => {
    let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const tag = vp.width + 'x' + vp.height;
      for (const p of PAGES) {
        const page = await browser.newPage();
        await page.setViewport(vp);
        const cspErrors = [];
        page.on('console', (m) => {
          const t = m.text();
          if (/Content Security Policy|Refused to (?:execute|load|apply)/i.test(t)) cspErrors.push(t.slice(0, 160));
        });
        page.on('pageerror', (e) => { const t = String(e); if (/Content Security Policy/i.test(t)) cspErrors.push(t.slice(0, 160)); });
        await page.setRequestInterception(true);
        page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
        await page.goto(base + p, { waitUntil: 'load', timeout: 30000 });
        await new Promise((r) => setTimeout(r, 400));
        check(tag + ' ' + p + ' loads with no CSP errors', cspErrors.length === 0, cspErrors.slice(0, 2).join(' | '));
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: CSP hashes are current and affected pages load without CSP errors');
})().catch((e) => { console.error(e); process.exit(1); });
