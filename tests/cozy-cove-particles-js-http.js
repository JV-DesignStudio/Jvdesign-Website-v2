#!/usr/bin/env node
/*
 * tests/cozy-cove-particles-js-http.js (A3935)
 * Checks the Pip's Cozy Cove particle polish page and its live pond demo at
 * 390x844 and 1440x900: the canvas draws, the exposed demo API works, the
 * buttons catch a fish, toggle night and add fireflies, and the page has no
 * overflow or console errors.
 *
 * Run: node tests/cozy-cove-particles-js-http.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/cozy-cove-particles-js.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};
const BENIGN_CONSOLE = /net::ERR|Failed to load resource/i;

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const server = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(path.normalize(ROOT))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('missing ' + rel); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });

  try {
    for (const vp of [{ w: 390, h: 844 }, { w: 1440, h: 900 }]) {
      const page = await browser.newPage();
      const pageErrors = [];
      const consoleErrors = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const text = m.text();
        if (BENIGN_CONSOLE.test(text)) return;
        consoleErrors.push(text);
      });
      await page.setRequestInterception(true);
      page.on('request', (r) => {
        const url = r.url();
        if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) r.continue();
        else r.abort();
      });
      await page.setViewport({ width: vp.w, height: vp.h });
      const resp = await page.goto(base + PAGE, { waitUntil: 'load', timeout: 45000 }).catch(() => null);
      const where = '@' + vp.w;
      check('status 200 ' + where, !!(resp && resp.status() === 200), 'status ' + (resp && resp.status()));

      await page.waitForFunction(() => !!window.JVDS_CozyDemo, { timeout: 8000 }).catch(() => null);

      const info = await page.evaluate(() => {
        const canvas = document.getElementById('cozyCoveDemo');
        const rect = canvas ? canvas.getBoundingClientRect() : null;
        const demo = window.JVDS_CozyDemo;
        return {
          canvas: !!canvas && canvas.width > 0 && canvas.height > 0 && !!rect && rect.width > 0 && rect.height > 0,
          canvasSize: rect ? Math.round(rect.width) + 'x' + Math.round(rect.height) : 'missing',
          api: !!demo && typeof demo.catchFish === 'function' && typeof demo.toggleNight === 'function' && typeof demo.addFireflies === 'function' && !!demo.state && Array.isArray(demo.state.particles),
          outcome: !!document.querySelector('.ws-outcome'),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      check('canvas present with non-zero size ' + where, info.canvas, info.canvasSize);
      check('JVDS_CozyDemo API defined ' + where, info.api);
      check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');

      const beforeCatch = await page.evaluate(() => ({
        caught: window.JVDS_CozyDemo.state.caught,
        text: (document.getElementById('cozyInventory') || {}).textContent || ''
      }));
      await page.click('#cozyCatchBtn');
      await page.click('#cozyCatchBtn');
      const afterCatch = await page.evaluate(() => ({
        caught: window.JVDS_CozyDemo.state.caught,
        invText: (document.getElementById('cozyInventory') || {}).textContent || ''
      }));
      const beforeNum = parseInt((beforeCatch.text.match(/\d+/) || ['0'])[0], 10);
      const afterNum = parseInt((afterCatch.invText.match(/\d+/) || ['0'])[0], 10);
      check('catch button increases inventory ' + where,
        afterCatch.caught === beforeCatch.caught + 2 && afterNum === beforeNum + 2,
        'caught ' + beforeCatch.caught + ' to ' + afterCatch.caught + ', label "' + afterCatch.invText + '"');

      const nightBefore = await page.evaluate(() => window.JVDS_CozyDemo.state.night);
      await page.click('#cozyNightBtn');
      const nightAfter = await page.evaluate(() => window.JVDS_CozyDemo.state.night);
      check('night button toggles state.night ' + where, nightAfter === !nightBefore, String(nightBefore) + ' to ' + String(nightAfter));

      const firefliesBefore = await page.evaluate(() => window.JVDS_CozyDemo.state.particles.filter((p) => p.kind === 'firefly' && p.life > 0).length);
      await page.click('#cozyFirefliesBtn');
      const firefliesAfter = await page.evaluate(() => window.JVDS_CozyDemo.state.particles.filter((p) => p.kind === 'firefly' && p.life > 0).length);
      check('fireflies button adds particles ' + where, firefliesAfter > firefliesBefore, firefliesBefore + ' to ' + firefliesAfter);

      check('outcome panel visible ' + where, info.outcome);
      check('no page errors ' + where, pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
      check('no console errors ' + where, consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }

  if (failures) {
    console.log('\n' + failures + ' FAILED for ' + PAGE);
    process.exit(1);
  }
  console.log('\nPASS: ' + PAGE + ' particle demo and page checks');
})().catch((e) => { console.error(e); process.exit(1); });
