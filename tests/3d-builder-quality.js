#!/usr/bin/env node
/* tests/3d-builder-quality.js (A1920)
 *
 * The builder family should stay usable on a modest school laptop. The shell
 * exposes a quality profile (1x pixel ratio, no antialias, no shadows in low
 * mode) and a button to switch. This checks:
 *   - the profile loads and the toggle persists,
 *   - high mode renders at devicePixelRatio (2 here),
 *   - low mode renders at 1x,
 *   - export still works in low mode,
 *   - no runtime errors at either level.
 *
 * Run: node tests/3d-builder-quality.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.json':'application/json',
  '.zip':'application/zip', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.avif':'image/avif',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.ico':'image/x-icon', '.woff2':'font/woff2', '.wasm':'application/wasm' };

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u.endsWith('/')) u += 'index.html';
  const f = path.resolve(ROOT, '.' + u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));
    await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: 2 });
    await page.goto(base + '/workshops/3d-builder.html?preset=rocket', { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage'), { timeout: 20000 });

    const profile = await page.evaluate(() => {
      const q = window.JVBuilderQuality;
      return q ? { low: typeof q.low, pixelRatio: typeof q.pixelRatio, shadows: typeof q.shadows, antialias: typeof q.antialias, hasSet: typeof q.set === 'function' } : null;
    });
    assert.ok(profile && profile.hasSet, 'JVBuilderQuality loaded with a set()');
    assert.equal(profile.pixelRatio, 'number', 'profile exposes pixelRatio');
    console.log('PASS quality profile loads');

    const ratio = () => page.evaluate(() => {
      const c = document.querySelector('#bsHost #viewport canvas');
      return c ? c.width / (c.clientWidth || 1) : 0;
    });

    // High mode renders at the device pixel ratio (2 in this browser).
    await page.evaluate(() => window.JVBuilderQuality.set('high'));
    await page.evaluate(() => document.querySelector('.bs-chip[data-id="rocket"]').click());
    await page.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage'), { timeout: 20000 });
    await wait(700);
    const high = await ratio();
    assert.ok(high > 1.6, 'high quality renders at 2x (' + high.toFixed(2) + ')');
    console.log('PASS high quality renders at 2x (' + high.toFixed(2) + ')');

    // The button toggles to low power and remembers it.
    await page.evaluate(() => document.getElementById('bsQuality').click());
    await page.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage'), { timeout: 20000 });
    await wait(700);
    const low = await ratio();
    const saved = await page.evaluate(() => ({
      pref: localStorage.getItem('jvds-builder-quality'),
      low: window.JVBuilderQuality.low,
      pressed: document.getElementById('bsQuality').getAttribute('aria-pressed')
    }));
    assert.ok(low < 1.4, 'low quality renders at 1x (' + low.toFixed(2) + ')');
    assert.equal(saved.pref, 'low', 'low quality is remembered');
    assert.equal(saved.low, true, 'profile reports low');
    assert.equal(saved.pressed, 'true', 'toggle reports pressed');
    console.log('PASS low quality renders at 1x and is remembered');

    // Export still works in low mode.
    await page.evaluate(() => { const b = document.querySelector('[data-jv-export]'); if (b) b.click(); });
    await wait(300);
    const facts = await page.evaluate(() => { const f = document.getElementById('jvExportFacts'); return f ? f.textContent : ''; });
    assert.ok(/parts/i.test(facts), 'export dialog still reads the model in low mode');
    console.log('PASS export still works in low mode');

    assert.deepEqual(errors, [], 'console/page errors: ' + errors.slice(0, 2).join(' | '));
    console.log('PASS no runtime errors');
    console.log('\nALL 3D BUILDER QUALITY CHECKS PASSED');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
