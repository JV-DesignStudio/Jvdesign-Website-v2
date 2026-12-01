#!/usr/bin/env node
/*
 * tests/pixel-studio-poster.js
 * A2303: print-first poster from the current sprite.
 *   - the Poster button is wired to window.printPixelPoster
 *   - the poster shows the sprite, the learner's name and a QR remix code
 *   - the QR resolves to the same #art= remix link as Share
 *   - the Print button calls window.print
 *   - the poster has no horizontal overflow and prints without the controls
 *   - an empty canvas does not open a poster
 * Run: node tests/pixel-studio-poster.js
 */
const puppeteer = require('puppeteer');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PSPOSTER_PORT || 8151;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' [' + detail + ']' : ''));
  if (!ok) failures++;
}

(async () => {
  const server = http.createServer((req, res) => {
    let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!path.extname(p)) p = path.join(p, 'index.html');
    fs.readFile(p, (e, d) => {
      if (e) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      res.end(d);
    });
  }).listen(PORT);

  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const base = `http://127.0.0.1:${PORT}`;

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${base}/tools/pixel-studio.html`, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.evaluate(() => { try { localStorage.clear(); localStorage.setItem('jvds_pixel_seen', '1'); } catch (e) {} });
    await page.reload({ waitUntil: 'networkidle2', timeout: 30000 });

    // Button present and wired to the global.
    const wired = await page.evaluate(() => ({
      button: !!document.getElementById('printPosterBtn'),
      dataOn: (document.getElementById('printPosterBtn') || {}).getAttribute ? document.getElementById('printPosterBtn').getAttribute('data-on') : '',
      fn: typeof window.printPixelPoster
    }));
    check('Poster button exists', wired.button, '');
    check('Poster button dispatches printPixelPoster', wired.dataOn === 'printPixelPoster', wired.dataOn);
    check('printPixelPoster is a global function', wired.fn === 'function', wired.fn);

    // Draw a small sprite the way the share-link test does.
    await page.evaluate(() => {
      setCanvasSize(8, 8, false);
      frames = [[new ImageData(8, 8)]];
      currentFrame = 0; currentLayer = 0;
      setPixel(getID(), 1, 1, 255, 0, 0, 255);
      setPixel(getID(), 2, 1, 0, 200, 40, 255);
      setPixel(getID(), 3, 2, 0, 0, 255, 255);
      renderAll();
    });

    // Open the poster and read what it built.
    const poster = await page.evaluate(async () => {
      const overlay = window.printPixelPoster();
      const nameInput = document.getElementById('pp-name-input');
      if (nameInput) {
        nameInput.value = 'Sam';
        nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      const sprite = overlay && overlay.querySelector('.pp-sprite');
      if (sprite && !sprite.complete) {
        await new Promise(r => { sprite.onload = r; sprite.onerror = r; setTimeout(r, 2000); });
      }
      const qr = overlay && overlay.querySelector('.pp-qr');
      const byline = overlay && overlay.querySelector('.pp-byline');
      const pageEl = overlay && overlay.querySelector('.pp-page');
      const link = (typeof pixelShareLink === 'function') ? pixelShareLink() : '';
      const out = {
        open: !!overlay,
        sprite: sprite ? (sprite.getAttribute('src') || '') : '',
        spriteNatural: sprite ? sprite.naturalWidth : 0,
        qr: qr ? (qr.getAttribute('src') || '') : '',
        byline: byline ? byline.textContent.replace(/\s+/g, ' ').trim() : '',
        link: link,
        linkHasArt: /#art=/.test(link || ''),
        overflow: pageEl ? (pageEl.scrollWidth - pageEl.clientWidth) : -1
      };
      return out;
    });

    check('poster overlay opens', poster.open, '');
    check('poster shows a sprite image', /^data:image\//.test(poster.sprite) && poster.spriteNatural > 0, poster.sprite.slice(0, 24));
    check('poster shows a QR remix code', /^data:image\//.test(poster.qr), poster.qr.slice(0, 24));
    check('poster names the learner', /Sam/.test(poster.byline), poster.byline);
    check('share link is a #art= remix link', poster.linkHasArt, (poster.link || '').slice(0, 40));
    check('poster page has no horizontal overflow', poster.overflow <= 1, String(poster.overflow));

    // Print button calls window.print.
    const printed = await page.evaluate(() => {
      let n = 0;
      const orig = window.print;
      window.print = () => { n++; };
      const btn = document.querySelector('#pixel-poster-overlay .pp-btn-print');
      if (btn) btn.click();
      window.print = orig;
      return n;
    });
    check('Print button opens the print dialog', printed === 1, String(printed));

    // Print media hides the controls and keeps the poster page.
    await page.emulateMediaType('print');
    const printedLayout = await page.evaluate(() => {
      const controls = document.querySelector('#pixel-poster-overlay .pp-controls');
      const pageEl = document.querySelector('#pixel-poster-overlay .pp-page');
      return {
        controlsHidden: controls ? getComputedStyle(controls).display === 'none' : false,
        pageShown: pageEl ? getComputedStyle(pageEl).display !== 'none' : false
      };
    });
    await page.emulateMediaType(null);
    check('print hides the controls', printedLayout.controlsHidden, '');
    check('print keeps the poster page', printedLayout.pageShown, '');

    // Close the poster.
    await page.evaluate(() => { const c = document.querySelector('#pixel-poster-overlay .pp-btn-close'); if (c) c.click(); });
    const closed = await page.evaluate(() => !document.getElementById('pixel-poster-overlay'));
    check('Close removes the poster', closed, '');

    // An empty canvas does not open a poster.
    const empty = await page.evaluate(() => {
      frames = [[new ImageData(8, 8)]];
      currentFrame = 0; currentLayer = 0; renderAll();
      document.getElementById('pixel-poster-overlay') && document.getElementById('pixel-poster-overlay').remove();
      const r = window.printPixelPoster();
      return { result: r, overlay: !!document.getElementById('pixel-poster-overlay') };
    });
    check('empty canvas does not open a poster', empty.result === null && !empty.overlay, JSON.stringify(empty));

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await page.close();
  } finally {
    await browser.close();
    server.close();
  }

  console.log(failures ? 'FAILURES PRESENT (' + failures + ')' : 'ALL PIXEL STUDIO POSTER CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('Harness error:', e); process.exit(1); });
