#!/usr/bin/env node
// tests/gml-cta-http.js
// Every GameMaker build-along has one two-path CTA: play the finished game in
// the browser canvas, or build it in the free GameMaker desktop app. Checks the
// page at 390px and 1440px, and keeps the school-computer rule honest.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const PAGES = [
  'gml-pong-workshop.html',
  'gml-platformer-workshop.html',
  'gml-breakout-workshop.html',
  'gml-rpg-workshop.html'
];
const DOWNLOAD = 'https://gamemaker.io/en/download';

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
      });
      res.end(err ? '' : data);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const width of [390, 1440]) {
      for (const file of PAGES) {
        const page = await browser.newPage();
        await page.setViewport({ width, height: 950 });
        await page.setBypassServiceWorker(true);
        await page.setRequestInterception(true);
        page.on('request', (r) => (
          r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')
            ? r.continue()
            : r.abort()
        ));

        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => {
          if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) {
            errors.push(m.text());
          }
        });

        let response = null;
        for (let attempt = 0; attempt < 2 && !(response && response.status() === 200); attempt++) {
          response = await page.goto(base + '/workshops/' + file, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null);
          if (!(response && response.status() === 200)) await new Promise((r) => setTimeout(r, 300));
        }
        assert.equal(response && response.status(), 200, file + ' @' + width + ' status');

        const info = await page.evaluate(() => {
          const sections = [...document.querySelectorAll('section[aria-label="Two ways to follow along"]')];
          const top = sections[0];
          const panel = document.getElementById('canvasPanel');
          return {
            sections: sections.length,
            play: !!(top && top.querySelector('a[href="#canvasPanel"]')),
            build: !!(top && top.querySelector('a[href="https://gamemaker.io/en/download"]')),
            bottom: [...document.querySelectorAll('span')].filter((s) => (s.textContent || '').trim() === 'Now build your own version').length,
            downloadLinks: document.querySelectorAll('a[href="https://gamemaker.io/en/download"]').length,
            anyComputer: /any computer/i.test(document.body.innerText),
            installNote: /install/i.test(document.body.innerText),
            scroll: panel ? (getComputedStyle(panel).scrollMarginTop || '') : '',
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        });

        const where = file + ' @' + width;
        assert.equal(info.sections, 1, where + ' two-path CTA should appear once');
        assert.ok(info.play, where + ' top CTA links the canvas');
        assert.ok(info.build, where + ' top CTA links the GameMaker download');
        assert.equal(info.bottom, 1, where + ' one bottom build-your-own CTA');
        assert.ok(info.downloadLinks >= 2, where + ' the download is linked top and bottom');
        assert.ok(info.anyComputer, where + ' says the canvas runs on any computer');
        assert.ok(info.installNote, where + ' says building needs an install');
        assert.ok(/\d/.test(info.scroll), where + ' canvas panel has a scroll offset');
        assert.ok(info.overflow <= 2, where + ' horizontal overflow ' + info.overflow);
        assert.deepEqual(errors, [], where + ' console or page errors: ' + errors.slice(0, 2).join(' | '));

        await page.close();
      }
    }
    console.log('PASS gml-cta-http: 4 GameMaker workshops keep one two-path CTA at 390/1440, 0 errors, no overflow');
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error('FAIL gml-cta-http: ' + error.message);
  process.exit(1);
});
