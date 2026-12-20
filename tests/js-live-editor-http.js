#!/usr/bin/env node
/* tests/js-live-editor-http.js (A3931)
 * Guards the JavaScript split-pane live editor:
 *  - every JS workshop links the shared CSS/JS and carries the HTML + JS panes,
 *    a live HTML5 canvas preview and an instant reset button
 *  - the preview is a real sandboxed canvas, updates as the learner types and
 *    resets back to the starter code
 *  - layout is a side-by-side split at 1440, stacked at 390, with no overflow
 *    and no console or page errors.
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

const JS_LESSONS = [
  'js-snake-workshop',
  'js-memory-workshop',
  'js-breakout-workshop',
  'js-flappy-workshop',
  'js-platformer-builder',
  'js-platformer-part2-workshop',
  'js-builder-second-level'
];

const BROWSER_LESSONS = ['js-flappy-workshop', 'js-snake-workshop', 'js-builder-second-level'];

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const count = (text, needle) => text.split(needle).length - 1;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function staticChecks() {
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/css/track-upgrades-b.css')), 'shared CSS exists');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/js/js-live-pad.js')), 'live pad script exists');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/js-live-preview.html')), 'preview host exists');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/js/js-live-preview-host.js')), 'preview host script exists');

  for (const slug of JS_LESSONS) {
    const html = read('workshops/' + slug + '.html');
    assert.equal(count(html, '<!-- WS-JSLIVE:START -->'), 1, slug + ' has one live pad start marker');
    assert.equal(count(html, '<!-- WS-JSLIVE:END -->'), 1, slug + ' has one live pad end marker');
    assert.ok(html.includes('data-js-live-pad="' + slug + '"'), slug + ' names its live pad');
    assert.ok(html.includes('/assets/css/track-upgrades-b.css'), slug + ' loads the upgrades CSS');
    assert.ok(html.includes('/assets/js/js-live-pad.js'), slug + ' loads the live pad script');
    assert.ok(html.includes('data-jlp-html'), slug + ' has the HTML pane');
    assert.ok(html.includes('data-jlp-js'), slug + ' has the JavaScript pane');
    assert.ok(html.includes('data-jlp-frame'), slug + ' has the preview frame');
    assert.ok(html.includes('sandbox="allow-scripts"'), slug + ' sandboxes the preview');
    assert.ok(html.includes('data-jlp-reset'), slug + ' has the reset button');
    assert.ok(/&lt;canvas id="game"/.test(html), slug + ' starter HTML includes a canvas');
    assert.ok(/getContext\(&quot;2d&quot;\)|getContext\("2d"\)/.test(html) || html.includes('getContext(&quot;2d&quot;)'), slug + ' starter JS draws on the 2D context');
    assert.ok(html.includes('Live HTML5 canvas preview'), slug + ' labels the canvas preview');
    assert.ok(html.includes("Ember's live code pad") || html.includes('Ember&#39;s live code pad'), slug + ' keeps Ember as the guide');
  }
  console.log('PASS static: ' + JS_LESSONS.length + ' JS workshops carry the split-pane live editor');
}

function findPreviewFrame(page) {
  return page.frames().find((f) => f !== page.mainFrame() && f.url() === 'about:srcdoc');
}

async function readGameCanvas(page) {
  const frames = page.frames().filter((f) => f !== page.mainFrame());
  for (const frame of frames) {
    try {
      const got = await frame.evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c || c.width !== 360 || c.height !== 220) return null;
        const x = c.getContext('2d');
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let painted = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) painted++;
        const px = (px, py) => Array.from(x.getImageData(px, py, 1, 1).data);
        return { painted: painted, corner: px(2, 2), badge: px(14, 14) };
      });
      if (got) return got;
    } catch (e) { /* frame navigating */ }
  }
  return null;
}

async function waitForCanvas(page, predicate, timeout) {
  const started = Date.now();
  while (Date.now() - started < (timeout || 8000)) {
    const state = await readGameCanvas(page);
    if (state && predicate(state)) return state;
    await wait(120);
  }
  return null;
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
        await page.waitForFunction(() => {
          const s = document.querySelector('[data-jlp-status]');
          return s && s.textContent.trim() === 'Live';
        }, { timeout: 12000 });

        const info = await page.evaluate(() => {
          const pad = document.querySelector('[data-js-live-pad]');
          const grid = pad.querySelector('.jlp-split');
          const editors = pad.querySelector('.jlp-editors').getBoundingClientRect();
          const preview = pad.querySelector('.jlp-preview-col').getBoundingClientRect();
          return {
            texts: pad.querySelectorAll('textarea').length,
            htmlBox: !!pad.querySelector('[data-jlp-html]'),
            jsBox: !!pad.querySelector('[data-jlp-js]'),
            frameSrc: (pad.querySelector('[data-jlp-frame]') || {}).getAttribute ? pad.querySelector('[data-jlp-frame]').getAttribute('src') : '',
            sandbox: (pad.querySelector('[data-jlp-frame]') || {}).getAttribute ? pad.querySelector('[data-jlp-frame]').getAttribute('sandbox') : '',
            reset: !!pad.querySelector('[data-jlp-reset]'),
            display: getComputedStyle(grid).display,
            editors: { top: editors.top, bottom: editors.bottom, left: editors.left, right: editors.right },
            preview: { top: preview.top, bottom: preview.bottom, left: preview.left, right: preview.right },
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        });
        assert.equal(info.texts, 2, where + ' has HTML and JS textareas');
        assert.ok(info.htmlBox && info.jsBox, where + ' named panes');
        assert.ok(info.frameSrc.includes('/assets/js-live-preview.html'), where + ' preview uses the sandboxed host');
        assert.equal(info.sandbox, 'allow-scripts', where + ' preview stays sandboxed');
        assert.ok(info.reset, where + ' reset button');
        assert.equal(info.display, 'grid', where + ' split pane uses CSS grid');
        if (width === 1440) {
          assert.ok(info.preview.left >= info.editors.right - 4, where + ' preview sits to the right of the editors');
          assert.ok(Math.abs(info.preview.top - info.editors.top) < 40, where + ' editors and preview share a row');
        } else {
          assert.ok(info.preview.top >= info.editors.bottom - 4, where + ' preview stacks below the editors on mobile');
        }
        assert.ok(info.overflow <= 2, where + ' horizontal overflow ' + info.overflow + 'px');
        assert.ok(findPreviewFrame(page), where + ' stage frame exists');

        const initial = await waitForCanvas(page, (s) => s.painted > 1000);
        assert.ok(initial, where + ' starter code painted the canvas');
        assert.ok(initial.corner[0] < 220, where + ' starter uses its own palette, not the test red');

        const redCode = [
          'const c = document.getElementById("game");',
          'const x = c.getContext("2d");',
          'x.fillStyle = "#ff0000";',
          'x.fillRect(0, 0, c.width, c.height);',
          'x.fillStyle = "#00ff00";',
          'x.fillRect(10, 10, 24, 24);'
        ].join('\n');
        await page.evaluate((code) => {
          const box = document.querySelector('[data-jlp-js]');
          box.value = code;
          box.dispatchEvent(new Event('input', { bubbles: true }));
        }, redCode);
        const live = await waitForCanvas(page, (s) => s.corner[0] > 220 && s.corner[1] < 40 && s.badge[1] > 220 && s.badge[0] < 40);
        assert.ok(live, where + ' preview updates live when the JavaScript changes');
        await page.waitForFunction(() => {
          const s = document.querySelector('[data-jlp-status]');
          return s && s.textContent.trim() === 'Live';
        }, { timeout: 8000 });

        await page.click('[data-jlp-reset]');
        const restored = await page.evaluate(() => {
          const htmlBox = document.querySelector('[data-jlp-html]');
          const jsBox = document.querySelector('[data-jlp-js]');
          return {
            html: htmlBox.value === htmlBox.defaultValue,
            js: jsBox.value === jsBox.defaultValue,
            starter: jsBox.value.includes('getContext("2d")')
          };
        });
        assert.ok(restored.html && restored.js && restored.starter, where + ' reset restores the starter instantly');
        const afterReset = await waitForCanvas(page, (s) => s.corner[0] < 220 && s.painted > 1000);
        assert.ok(afterReset, where + ' reset repaints the starter preview');

        assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e)), [], where + ' console/page errors');
        await page.close();
      }
    }
    console.log('PASS browser: live preview, edit, instant reset and layout at 390/1440 for ' + BROWSER_LESSONS.length + ' JS workshops');
    console.log('\nPASS js-live-editor-http');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL js-live-editor-http: ' + e.message); process.exit(1); });
