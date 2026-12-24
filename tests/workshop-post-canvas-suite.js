/* Post-canvas workshop test suite (A3831).
   For the 25 C++, Defold, GDevelop and JavaScript workshop pages that no
   longer carry the preview iframe. Works alongside the Java post-canvas
   suite from A3830. Mirrors its shape: verifies step rendering (cw-step for
   dynamic pages, step-card for the modern gs-page pages), the Play-finished-
   game CTA, no iframe/canvasPanel, matching progress counter, no em/en
   dashes, no horizontal overflow at 1440 and 390. Each tests/*-http.js
   wrapper calls run(pagePath). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.zip': 'application/zip',
};

async function run(pagePath, opts) {
  opts = opts || {};
  const minSteps = opts.steps || 6;
  let failures = 0;
  function check(name, ok, detail = '') {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  }

  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + u);
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  server.listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  const demoHref = pagePath.split('/').pop();

  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      await page.setRequestInterception(true);
      page.on('request', r => (r.url().startsWith(base) || r.url().startsWith('data:')) ? r.continue() : r.abort());
      await page.setViewport({ width, height: 900 });
      await page.goto(base + pagePath, { waitUntil: 'load' });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');

      // Wait for steps to be visible (dynamic: cw-step rendered; modern: step-card static).
      await page.waitForFunction(
        () => document.querySelectorAll('.cw-step, .step-card').length > 0,
        { timeout: 8000 }
      );

      const info = await page.evaluate((href) => {
        const dyn = document.querySelectorAll('.cw-step').length;
        const stat = document.querySelectorAll('.step-card').length;
        return {
          dyn, stat,
          totalSteps: dyn || stat,
          iframePresent: !!document.getElementById('gameFrame'),
          canvasPanel: !!document.getElementById('canvasPanel'),
          cwLayout: !!document.querySelector('.cw-layout'),
          canvasHint: !!document.getElementById('canvasHint'),
          playBtn: !!document.querySelector('a[href="demos/' + href + '"]'),
          progressCount: ((document.getElementById('progressCount') || document.querySelector('.progress-text') || document.querySelector('.gs-progress') || {}).textContent) || '',
          dashCount: (document.body.innerText.match(/[\u2013\u2014]/g) || []).length,
          scrollWidth: document.documentElement.scrollWidth,
        };
      }, demoHref);

      check('[' + width + '] step cards render', info.totalSteps >= minSteps,
        'dyn ' + info.dyn + ' static ' + info.stat);
      check('[' + width + '] no preview iframe', !info.iframePresent);
      check('[' + width + '] no canvasPanel', !info.canvasPanel);
      check('[' + width + '] no cw-layout wrapper', !info.cwLayout);
      check('[' + width + '] no canvasHint', !info.canvasHint);
      check('[' + width + '] Play-finished-game CTA points at matching demo', info.playBtn);
      check('[' + width + '] progress counter reads the step total',
        new RegExp('(?:\\/\\s*' + info.totalSteps + '\\s*steps|' + info.totalSteps + '\\/' + info.totalSteps + ')').test(info.progressCount),
        info.progressCount);
      check('[' + width + '] page has no em or en dashes', info.dashCount === 0,
        'dashes ' + info.dashCount);
      check('[' + width + '] no horizontal overflow', info.scrollWidth <= width + 2,
        info.scrollWidth + '');
      check('[' + width + '] no page errors', errors.length === 0, errors.join(' | '));

      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures > 0) {
    console.error('FAILURES: ' + failures);
    process.exit(1);
  }
  console.log('OK');
}

module.exports = { run };
