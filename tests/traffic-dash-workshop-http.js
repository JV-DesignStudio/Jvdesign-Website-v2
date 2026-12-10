#!/usr/bin/env node
/* tests/traffic-dash-workshop-http.js
   Page test for workshops/traffic-dash-workshop.html (A3369).
   Proves the workshop links to the playable demo and the Godot Lab, carries the
   real project code, keeps the outcome, stuck and next-step blocks, and saves
   the step checklist at 390 and 1440. */
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/traffic-dash-workshop.html';
const PLAY_PAGE = 'workshops/traffic-dash-play.html';

const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/workshops.json'), 'utf8'));
assert.ok(catalogue.some((entry) => entry.id === 'traffic-dash-workshop' && entry.cover === '/og/traffic-dash-workshop.png'), 'workshop catalogue entry or cover missing');
assert.ok(!catalogue.some((entry) => entry.id === 'traffic-dash-play'), 'play demo should not be catalogued as a workshop');
const hub = fs.readFileSync(path.join(ROOT, 'pages/workshop.html'), 'utf8');
assert.match(hub, /\.\.\/workshops\/traffic-dash-workshop\.html/, 'Learn hub is missing the Traffic Dash workshop card');
assert.doesNotMatch(hub, /\.\.\/workshops\/traffic-dash-play\.html/, 'Learn hub should not list the play demo as a workshop');
const workshopSource = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const playSource = fs.readFileSync(path.join(ROOT, PLAY_PAGE), 'utf8');
assert.match(workshopSource, /property="og:image"\s+content="https:\/\/jvdesignstudio\.co\.uk\/og\/traffic-dash-workshop\.png"/, 'workshop og:image');
assert.match(workshopSource, /name="twitter:image"\s+content="https:\/\/jvdesignstudio\.co\.uk\/og\/traffic-dash-workshop\.png"/, 'workshop twitter:image');
assert.match(playSource, /property="og:image"\s+content="https:\/\/jvdesignstudio\.co\.uk\/og\/traffic-dash-play\.png"/, 'play og:image');
assert.match(playSource, /name="jvds-kind"\s+content="demo"/, 'play demo should declare jvds-kind=demo');
assert.ok(fs.existsSync(path.join(ROOT, 'og/traffic-dash-workshop.png')), 'workshop social card image missing');
assert.ok(fs.existsSync(path.join(ROOT, 'og/traffic-dash-play.png')), 'play social card image missing');
const completion = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/workshop-completion.json'), 'utf8'));
const finishEntry = completion.workshops.find((entry) => entry.id === 'traffic-dash-workshop');
assert.ok(finishEntry, 'completion registry entry missing');
assert.equal(finishEntry.mode, 'builder', 'completion mode');
assert.match(workshopSource, /<!-- WS-FINISH:START -->/, 'workshop finish block missing');
assert.match(workshopSource, /id="wsFinish"/, 'workshop finish selector missing');
assert.match(workshopSource, /finished when/i, 'workshop finish condition missing');

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 950 });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });

      const response = await page.goto(base + '/' + PAGE, { waitUntil: 'load', timeout: 30000 });
      const where = PAGE + ' @' + width;
      assert.equal(response && response.status(), 200, where + ' status');
      const decline = await page.$('#cookie-decline');
      if (decline) await decline.click();

      const info = await page.evaluate(() => {
        const canonical = document.querySelector('link[rel="canonical"]');
        const code = [...document.querySelectorAll('pre.td-code')].map((pre) => pre.textContent).join('\n');
        const stuck = [...document.querySelectorAll('.ws-stuck-item')];
        const outcome = document.querySelector('.ws-outcome');
        const next = document.querySelector('.next-route');
        const checkboxes = [...document.querySelectorAll('[data-td-step]')];
        const images = [...document.querySelectorAll('img')].map((img) => img.getAttribute('src') || '');
        return {
          canonical: canonical ? canonical.getAttribute('href') : '',
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          playLinks: document.querySelectorAll('a[href="traffic-dash-play.html"]').length,
          labLinks: document.querySelectorAll('a[href="godot-lab/index.html?project=traffic-dash"]').length,
          downloadLinks: document.querySelectorAll('a[href="godot-lab/projects/traffic-dash.zip"]').length,
          code,
          codeBlocks: document.querySelectorAll('pre.td-code').length,
          outcomeLabels: outcome ? [...outcome.querySelectorAll('dt')].map((dt) => dt.textContent.trim()) : [],
          stuckCount: stuck.length,
          stuckText: stuck.map((item) => item.textContent.replace(/\s+/g, ' ')).join(' '),
          nextHref: next ? (next.querySelector('a.next-route-inner') || {}).getAttribute?.('href') : '',
          checkboxes: checkboxes.length,
          progress: (document.getElementById('tdProgressCount') || {}).textContent || '',
          hasLumo: images.some((src) => /lumo-badge\.webp/.test(src)),
          hasPip: images.some((src) => /pip-badge\.webp/.test(src)),
          hasEmber: images.some((src) => /ember-badge\.webp/.test(src)),
          hasStardust: images.some((src) => /stardust-badge\.webp/.test(src))
        };
      });

      assert.ok(info.canonical && info.canonical.includes(PAGE), where + ' canonical ' + info.canonical);
      assert.ok(info.overflow <= 2, where + ' horizontal overflow ' + info.overflow + 'px');
      assert.ok(info.playLinks >= 2, where + ' play demo links ' + info.playLinks);
      assert.ok(info.labLinks >= 2, where + ' Godot Lab links ' + info.labLinks);
      assert.ok(info.downloadLinks >= 2, where + ' project download links ' + info.downloadLinks);
      assert.ok(info.codeBlocks >= 6, where + ' code blocks ' + info.codeBlocks);
      for (const token of ['RUN_TIME', 'FINISH_BONUS', 'BASE_SPEED', 'LANES', 'SPEED', 'MIN_X', 'MAX_X', 'traffic_scene.instantiate', 'scored.emit', 'clampf']) {
        assert.ok(info.code.includes(token), where + ' code sample missing ' + token);
      }
      assert.deepEqual(info.outcomeLabels, ['Your project', "You'll learn", 'Finish with', 'Then extend it'], where + ' outcome labels');
      assert.ok(info.stuckCount >= 3, where + ' stuck items ' + info.stuckCount);
      assert.match(info.stuckText, /What you'll see:/, where + ' stuck symptom');
      assert.match(info.stuckText, /Fix:/, where + ' stuck fix');
      assert.equal(info.nextHref, 'godot-racing-workshop.html', where + ' next route');
      assert.equal(info.checkboxes, 6, where + ' checklist boxes ' + info.checkboxes);
      assert.match(info.progress, /0 \/ 6 steps/, where + ' progress start ' + info.progress);
      assert.ok(info.hasLumo && info.hasPip && info.hasEmber && info.hasStardust, where + ' character presence');

      await page.evaluate(() => {
        localStorage.removeItem('jvds-traffic-dash-workshop');
        document.querySelectorAll('[data-td-step]').forEach((box) => { box.checked = false; });
      });
      await page.reload({ waitUntil: 'load' });
      await page.click('[data-td-step="1"]');
      await page.click('[data-td-step="2"]');
      const checked = await page.evaluate(() => ({
        boxes: [...document.querySelectorAll('[data-td-step]')].filter((box) => box.checked).length,
        progress: (document.getElementById('tdProgressCount') || {}).textContent || '',
        copyButtons: document.querySelectorAll('.td-copy').length
      }));
      assert.equal(checked.boxes, 2, where + ' checked boxes ' + checked.boxes);
      assert.match(checked.progress, /2 \/ 6 steps/, where + ' progress after ticks ' + checked.progress);
      assert.ok(checked.copyButtons >= 6, where + ' copy buttons ' + checked.copyButtons);

      await page.reload({ waitUntil: 'load' });
      const persisted = await page.evaluate(() => ({
        boxes: [...document.querySelectorAll('[data-td-step]')].filter((box) => box.checked).length,
        progress: (document.getElementById('tdProgressCount') || {}).textContent || ''
      }));
      assert.equal(persisted.boxes, 2, where + ' checklist did not persist');
      assert.match(persisted.progress, /2 \/ 6 steps/, where + ' persisted progress ' + persisted.progress);
      await page.evaluate(() => localStorage.removeItem('jvds-traffic-dash-workshop'));

      assert.deepEqual(errors, [], where + ' console/page errors: ' + errors.slice(0, 3).join(' | '));
      await page.close();
    }
    console.log('PASS traffic-dash-workshop-http: links, code, outcome, stuck, next step and checklist at 390/1440');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => {
  console.error('FAIL traffic-dash-workshop-http: ' + error.message);
  process.exit(1);
});
