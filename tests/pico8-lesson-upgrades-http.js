#!/usr/bin/env node
/* tests/pico8-lesson-upgrades-http.js (A3931)
 * Guards the PICO-8 lesson upgrades:
 *  - every PICO-8 workshop carries the Chromebook Education Edition web-mode
 *    setup steps and the 8-bit constraint focus
 *  - every lesson has an interactive 8x8 sprite grid with the 16-colour
 *    palette, a live pixel preview, hex rows, reset and clear
 *  - browser checks at 390 and 1440 prove painting, clearing, resetting and
 *    layout with no overflow and no console or page errors.
 */
'use strict';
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
  '.ico': 'image/x-icon', '.zip': 'application/zip'
};

const PICO_LESSONS = [
  'pico8-pong-workshop',
  'pico8-snake-workshop',
  'pico8-shooter-workshop',
  'pico8-match3-workshop',
  'pico8-dungeon-workshop',
  'pico8-platformer-workshop'
];

const BROWSER_LESSONS = ['pico8-pong-workshop', 'pico8-snake-workshop', 'pico8-platformer-workshop'];

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const count = (text, needle) => text.split(needle).length - 1;

function staticChecks() {
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/js/pico8-sprite-grid.js')), 'sprite grid script exists');
  for (const slug of PICO_LESSONS) {
    const html = read('workshops/' + slug + '.html');
    assert.equal(count(html, '<!-- WS-PICO8-LAB:START -->'), 1, slug + ' has one PICO-8 lab marker');
    assert.equal(count(html, '<!-- WS-PICO8-LAB:END -->'), 1, slug + ' closes the PICO-8 lab marker');
    assert.ok(html.includes('data-pico8-lab="' + slug + '"'), slug + ' names its lab');
    assert.ok(html.includes('/assets/css/track-upgrades-b.css'), slug + ' loads the upgrades CSS');
    assert.ok(html.includes('/assets/js/pico8-sprite-grid.js'), slug + ' loads the sprite grid script');
    assert.ok(html.includes('data-pico8-web-mode'), slug + ' has the web-mode setup block');
    assert.ok(html.includes('https://www.pico-8-edu.com/'), slug + ' links the Education Edition web page');
    assert.ok(/Education Edition/i.test(html), slug + ' names Education Edition');
    assert.ok(/Chromebook/i.test(html), slug + ' names Chromebook setup');
    assert.ok(/no account/i.test(html), slug + ' says no account is needed');
    assert.ok(/Ctrl<\/kbd>\+<kbd>R|Ctrl\+R/.test(html), slug + ' teaches Ctrl+R to run');
    assert.ok(/save pico8-/.test(html), slug + ' teaches saving a cart');
    assert.ok(/128x128/.test(html) && /16-colour/.test(html) && /8x8/.test(html), slug + ' keeps the 8-bit constraints visible');
    assert.ok(html.includes('data-pico8-sprite-grid'), slug + ' has the sprite grid');
    const pattern = (html.match(/data-p8-pattern="([0-9a-f]{64})"/) || [])[1];
    assert.ok(pattern, slug + ' carries a 64-cell starter pattern');
    assert.ok(html.includes('data-p8-preview'), slug + ' has a live sprite preview');
    assert.ok(html.includes('data-p8-reset') && html.includes('data-p8-clear'), slug + ' has reset and clear controls');
  }
  console.log('PASS static: ' + PICO_LESSONS.length + ' PICO-8 lessons carry web-mode setup and the 8x8 grid');
}

(async () => {
  staticChecks();

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const slug of BROWSER_LESSONS) {
      for (const width of [390, 1440]) {
        const page = await browser.newPage();
        await page.setViewport({ width, height: 950 });
        await page.setBypassServiceWorker(true);
        await page.setRequestInterception(true);
        page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        const where = slug + ' @' + width;

        const resp = await page.goto(base + '/workshops/' + slug + '.html', { waitUntil: 'load', timeout: 30000 });
        assert.equal(resp && resp.status(), 200, where + ' status');
        await page.waitForSelector('[data-pico8-sprite-grid] .p8-cell', { timeout: 8000 });

        const info = await page.evaluate(() => {
          const lab = document.querySelector('[data-pico8-lab]');
          const grid = lab.querySelector('.p8-grid');
          const cells = lab.querySelectorAll('.p8-cell');
          const swatches = lab.querySelectorAll('.p8-swatch');
          const rows = lab.querySelector('[data-p8-rows]').textContent.trim().split('\n');
          const preview = lab.querySelector('[data-p8-preview]');
          const x = preview.getContext('2d');
          const d = x.getImageData(0, 0, 8, 8).data;
          let nonBlack = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 30) nonBlack++;
          const setup = lab.querySelector('[data-pico8-web-mode]').getBoundingClientRect();
          const sprite = lab.querySelector('.p8-sprite-lab').getBoundingClientRect();
          return {
            cells: cells.length,
            swatches: swatches.length,
            rows: rows.length,
            rowWidths: rows.map((r) => r.length),
            previewW: preview.width,
            previewH: preview.height,
            nonBlack: nonBlack,
            cell0: getComputedStyle(cells[0]).backgroundColor,
            cell27Value: cells[27].getAttribute('data-p8-value'),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            setup: { top: setup.top, bottom: setup.bottom, left: setup.left, right: setup.right },
            sprite: { top: sprite.top, bottom: sprite.bottom, left: sprite.left, right: sprite.right }
          };
        });
        assert.equal(info.cells, 64, where + ' has an 8x8 grid of 64 cells');
        assert.equal(info.swatches, 16, where + ' has the 16-colour palette');
        assert.equal(info.rows, 8, where + ' prints 8 sprite rows');
        assert.ok(info.rowWidths.every((n) => n === 8), where + ' every printed row is 8 hex cells wide');
        assert.equal(info.previewW, 8, where + ' preview canvas is 8 pixels wide');
        assert.equal(info.previewH, 8, where + ' preview canvas is 8 pixels high');
        assert.ok(info.nonBlack > 0, where + ' starter sprite paints the preview');
        assert.ok(typeof info.cell0 === 'string' && /rgb/.test(info.cell0), where + ' cells show their palette colour');
        assert.ok(info.overflow <= 2, where + ' horizontal overflow ' + info.overflow + 'px');
        if (width === 1440) {
          assert.ok(info.sprite.left >= info.setup.right - 4, where + ' setup and grid sit side by side');
        } else {
          assert.ok(info.sprite.top >= info.setup.bottom - 4, where + ' setup and grid stack on mobile');
        }

        const original = info.cell27Value;
        await page.click('[data-p8-color="8"]');
        await page.click('[data-p8-cell="27"]');
        const painted = await page.evaluate(() => {
          const lab = document.querySelector('[data-pico8-sprite-grid]');
          const cell = lab.querySelector('[data-p8-cell="27"]');
          const px = lab.querySelector('[data-p8-preview]').getContext('2d').getImageData(3, 3, 1, 1).data;
          return {
            bg: getComputedStyle(cell).backgroundColor,
            value: cell.getAttribute('data-p8-value'),
            rows: lab.querySelector('[data-p8-rows]').textContent.trim().split('\n'),
            pixel: Array.from(px),
            status: lab.querySelector('[data-p8-status]').textContent
          };
        });
        assert.equal(painted.value, '8', where + ' painted cell stores palette index 8');
        assert.equal(painted.bg, 'rgb(255, 0, 77)', where + ' painted cell shows PICO-8 red');
        assert.equal(painted.rows[3].charAt(3), '8', where + ' hex rows update with the painted cell');
        assert.ok(painted.pixel[0] > 220 && painted.pixel[1] < 40 && painted.pixel[2] < 100, where + ' preview pixel turns red');
        assert.ok(painted.status.length > 10, where + ' live status explains the paint');

        await page.$eval('[data-p8-clear]', (el) => el.click());
        const cleared = await page.evaluate(() => {
          const lab = document.querySelector('[data-pico8-sprite-grid]');
          return {
            value: lab.querySelector('[data-p8-cell="27"]').getAttribute('data-p8-value'),
            rows: lab.querySelector('[data-p8-rows]').textContent.trim().split('\n')
          };
        });
        assert.equal(cleared.value, '0', where + ' clear resets a cell to colour 0');
        assert.ok(cleared.rows.every((r) => r === '00000000'), where + ' clear empties every printed row');

        await page.$eval('[data-p8-reset]', (el) => el.click());
        const resetValue = await page.$eval('[data-p8-cell="27"]', (el) => el.getAttribute('data-p8-value'));
        assert.equal(resetValue, original, where + ' reset restores the starter pattern');

        assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e)), [], where + ' console/page errors');
        await page.close();
      }
    }
    console.log('PASS browser: 8x8 grid paint, clear, reset, preview and layout at 390/1440 for ' + BROWSER_LESSONS.length + ' PICO-8 lessons');
    console.log('\nPASS pico8-lesson-upgrades-http');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL pico8-lesson-upgrades-http: ' + e.message); process.exit(1); });
