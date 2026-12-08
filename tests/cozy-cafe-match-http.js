// Cozy Cafe Match marketing page (/cozy-cafe-match.html): it must show the
// current game with real screenshots, keep the "Coming soon" waitlist framing,
// and stay clean at phone and desktop widths.
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19316;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2' };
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

const html = fs.readFileSync(path.join(root, 'cozy-cafe-match.html'), 'utf8');

check('page still frames the launch as coming soon', /Coming soon to Android/i.test(html) && /waitlist/i.test(html));
check('meta description updated to the current feature set', /fill a scrapbook/i.test(html));
check('open graph and twitter descriptions stay in sync', /property="og:description"[\s\S]*?fill a scrapbook/i.test(html) && /name="twitter:description"[\s\S]*?scrapbook/i.test(html));
check('feature copy names the new systems', /Scrapbook/i.test(html) && /Photo Booth/i.test(html) && /Prestige/i.test(html) && /boosters?/i.test(html));
check('no broken replacement characters in the source', (html.match(/\uFFFD/g) || []).length === 0);

const shots = [...html.matchAll(/\/assets\/(cozy-cafe-shot-[a-z-]+\.webp)/g)].map((m) => m[1]);
const uniqueShots = [...new Set(shots)];
check('references six current screenshots', uniqueShots.length === 6, uniqueShots.length + ' unique');
for (const shot of uniqueShots) {
  check('screenshot exists on disk: ' + shot, fs.existsSync(path.join(root, 'assets', shot)));
}

(async () => {
  await new Promise((resolve) => server.listen(port, resolve));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });

  for (const vp of [{ name: '390px phone', width: 390, height: 844 }, { name: '1440px desktop', width: 1440, height: 900 }]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|ERR_ABORTED|ERR_FILE_NOT_FOUND|favicon|googletagmanager|google-analytics|formspree|beehiiv/i.test(text)) return;
      errors.push('console: ' + text);
    });

    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:' + port + '/cozy-cafe-match.html', { waitUntil: 'networkidle0', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 500));

    const state = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('.cc-shot img')];
      return {
        shots: imgs.length,
        loaded: imgs.filter((i) => i.naturalWidth > 0).length,
        feats: document.querySelectorAll('.cc-feat').length,
        more: document.querySelectorAll('.cc-more-item').length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      };
    });
    check(vp.name + ': six screenshots render', state.shots === 6 && state.loaded === 6, state.loaded + '/' + state.shots + ' loaded');
    check(vp.name + ': feature and discovery grids present', state.feats === 8 && state.more === 10, state.feats + ' feats, ' + state.more + ' extras');
    check(vp.name + ': no horizontal scroll', state.overflow <= 2, String(state.overflow));
    check(vp.name + ': no runtime errors', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  await browser.close();
  server.close();
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nALL COZY CAFE MATCH MARKETING CHECKS PASSED');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
