#!/usr/bin/env node
// tests/cpp-hub-setup.js
// Browser guard for the C++ hub setup UX: the recommended compiler list, the
// copyable starter snippet, a clean 390px layout, and a readable back-to-workshop
// chip on the finished-build demos.
//
// Run: node tests/cpp-hub-setup.js
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
};

(async () => {
  let failures = 0;
  const check = (name, ok, detail = '') => {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : ''));
    if (!ok) failures++;
  };

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    await page.evaluateOnNewDocument(() => {
      window.__copied = '';
      const fake = { writeText: (t) => { window.__copied = String(t); return Promise.resolve(); } };
      try { Object.defineProperty(navigator, 'clipboard', { configurable: true, get: () => fake }); } catch (e) { /* older browser */ }
    });

    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 900 });
      await page.goto(base + '/workshops/engine-cpp.html', { waitUntil: 'load' });
      await page.waitForFunction(() => document.getElementById('setup'), { timeout: 8000 });
      const info = await page.evaluate(() => ({
        setup: !!document.getElementById('setup'),
        options: document.querySelectorAll('.hub-setup-ides li').length,
        start: document.querySelectorAll('.hub-setup-ides li.is-start').length,
        copy: !!document.querySelector('.hub-setup-copy'),
        code: (document.getElementById('cpp-try-code') || {}).textContent || '',
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check(width + 'px: setup section renders', info.setup);
      check(width + 'px: lists 6+ browser compilers', info.options >= 6, String(info.options));
      check(width + 'px: marks one start-here option', info.start === 1, String(info.start));
      check(width + 'px: has the try snippet', info.copy && /#include <iostream>/.test(info.code));
      check(width + 'px: no horizontal overflow', info.overflow <= 2, String(info.overflow));
    }

    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + '/workshops/engine-cpp.html', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('.hub-setup-copy'), { timeout: 8000 });
    await page.click('.hub-setup-copy');
    await new Promise((r) => setTimeout(r, 250));
    const copied = await page.evaluate(() => ({
      text: window.__copied,
      label: document.querySelector('.hub-setup-copy').textContent,
    }));
    check('copy button copies the snippet', /#include <iostream>/.test(copied.text) && /cout/.test(copied.text));
    check('copy button confirms', /Copied/i.test(copied.label), copied.label);

    const collapsed = await page.evaluate(() => {
      const d = document.querySelector('.hub-setup-more');
      return { exists: !!d, open: !!(d && d.open) };
    });
    check('extra compilers are collapsed by default', collapsed.exists && !collapsed.open);
    await page.evaluate(() => {
      try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }); } catch (e) { /* ignore */ }
    });
    await page.click('.hub-setup-copy');
    await new Promise((r) => setTimeout(r, 200));
    const fallback = await page.evaluate(() => document.querySelector('.hub-setup-copy').textContent);
    check('copy fallback prompts Ctrl+C', /Press Ctrl\+C/i.test(fallback), fallback);

    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(base + '/workshops/demos/cpp-pong-workshop.html', { waitUntil: 'load' });
    const back = await page.evaluate(() => {
      const a = document.querySelector('.demo-back');
      if (!a) return null;
      return {
        href: a.getAttribute('href'),
        opacity: parseFloat(getComputedStyle(a).opacity),
        visible: !!(a.offsetWidth && a.offsetHeight),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    check('demo has a back link', !!back);
    if (back) {
      check('demo back link points at the workshop', /\/workshops\/cpp-pong-workshop\.html$/.test(back.href), back.href);
      check('demo back link is readable at rest', back.visible && back.opacity >= 0.6, 'opacity ' + back.opacity);
      check('demo has no horizontal overflow at 390px', back.overflow <= 2, String(back.overflow));
    }

    const pad = await page.evaluate(() => {
      const p = document.querySelector('.demo-pad');
      if (!p) return null;
      return {
        display: getComputedStyle(p).display,
        keys: [...p.querySelectorAll('[data-key]')].map((b) => b.getAttribute('data-key')),
      };
    });
    check('demo has on-screen controls', !!pad);
    const demoHtml = fs.readFileSync(path.join(ROOT, 'workshops', 'demos', 'cpp-pong-workshop.html'), 'utf8');
    check('pad CSS targets touch devices', /@media \(hover:none\),\(pointer:coarse\)/.test(demoHtml));
    if (pad) check('pad covers movement and restart', ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyR'].every((k) => pad.keys.includes(k)), pad.keys.join(','));
    const sent = await page.evaluate(() => {
      window.__keys = [];
      document.addEventListener('keydown', (e) => window.__keys.push(e.code));
      const b = document.querySelector('.demo-pad [data-key="ArrowLeft"]');
      if (!b) return [];
      b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      b.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      return window.__keys;
    });
    check('pad sends arrow keys to the game', sent.includes('ArrowLeft'), sent.join(','));
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) {
    console.log('\nFAIL cpp-hub-setup: ' + failures + ' check(s) failed');
    process.exit(1);
  }
  console.log('\nPASS cpp-hub-setup: copy, options and demo back link work at 390/1440');
})().catch((e) => { console.error('FAIL cpp-hub-setup: ' + e.message); process.exit(1); });
