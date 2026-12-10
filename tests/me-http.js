#!/usr/bin/env node
// tests/me-http.js (A3371): My Studio is a first-class learner hub.
// The page must load cleanly at 390px and 1440px, keep its My Studio heading
// and nav entry, give an empty state that starts the first-15 path, hand off
// to the studio after a creation, and show no overflow or runtime errors.
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19277;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff' };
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
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}

const funnelSrc = fs.readFileSync(path.join(root, 'jvds-funnel.js'), 'utf8');
check('funnel offers a My Studio handoff after a creation', /jvds-studio-handoff/.test(funnelSrc) && /See it in My Studio/.test(funnelSrc));

(async () => {
  await new Promise(r => server.listen(port, r));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  try {
    for (const vp of [{ name: 'mobile', w: 390, h: 844, m: true }, { name: 'desktop', w: 1440, h: 900, m: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1, isMobile: vp.m, hasTouch: vp.m });
      await page.goto('http://127.0.0.1:' + port + '/me.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise(r => setTimeout(r, 700));
      const s = await page.evaluate(() => {
        const empty = document.getElementById('emptyInvite');
        const cta = empty ? empty.querySelector('a[href]') : null;
        return {
          title: document.title,
          h1: ((document.querySelector('h1') || {}).textContent || '').trim(),
          nav: !!document.querySelector('a[href="/me.html"]'),
          emptyCta: cta ? cta.getAttribute('href') : null,
          funnel: [...document.querySelectorAll('script[src]')].some(x => (x.getAttribute('src') || '').includes('jvds-funnel.js')),
          overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
        };
      });
      check(vp.name + ': title names My', /My/i.test(s.title), s.title);
      check(vp.name + ': My Studio heading renders', /My Studio/i.test(s.h1), s.h1);
      check(vp.name + ': nav links to /me.html', s.nav);
      check(vp.name + ': empty state starts the first-15 path', s.emptyCta === '/tools/pixel-studio.html', String(s.emptyCta));
      check(vp.name + ': loads the funnel/handoff module', s.funnel);
      check(vp.name + ': no horizontal overflow', s.overflow <= 2, String(s.overflow));
      check(vp.name + ': zero runtime errors', errors.length === 0, errors.join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('');
  if (failures) { console.log(failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('MY STUDIO HTTP CHECKS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
