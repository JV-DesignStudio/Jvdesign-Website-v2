#!/usr/bin/env node
/* Play -> Create bridge guard.

   1. Every catalogued game has a learnHref and learnLabel.
   2. Every learnHref lands on a real workshop or tool page.
   3. The Arcade renders that link on the cabinet and in Quick look.
   4. A game page shows the "Learn how" pill from game-learn.js (both the
      game-system auto-load path and a page that includes the script directly).

   Run: node tests/game-learn-links.js
*/
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
const ok = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!cond) failures++; };

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'games-extras.js'), 'utf8'), ctx);
const games = [].concat(ctx.window.JVDS_GAMES || [], ctx.window.JVDS_EXTRA_GAMES || []);
const arcade = fs.readFileSync(path.join(ROOT, 'arcade.html'), 'utf8');

/* 1 + 2. data completeness and real targets */
let missing = 0;
let badTarget = 0;
for (const g of games) {
  if (!g.learnHref || !g.learnLabel) { missing++; console.log('  no learn link: ' + g.id); continue; }
  const rel = g.learnHref.replace(/^\//, '');
  if (!/^(workshops|tools)\//.test(rel) || !fs.existsSync(path.join(ROOT, rel))) {
    badTarget++;
    console.log('  bad learn target: ' + g.id + ' -> ' + g.learnHref);
  }
}
ok('every game has a learnHref and learnLabel (' + games.length + ')', missing === 0, missing + ' missing');
ok('every learn target is a real workshop or tool', badTarget === 0, badTarget + ' bad');

/* 3. the Arcade renders the bridge on the cabinet and Quick look */
ok('Arcade builds the cabinet learn link', /cab-learn-link/.test(arcade) && /g\.learnHref/.test(arcade));
ok('Arcade builds the Quick look workshop link', /cab-peek-workshop/.test(arcade));

/* 4. script wiring */
const system = fs.readFileSync(path.join(ROOT, 'game-system.js'), 'utf8');
ok('game-system auto-loads game-learn.js', /ensureLearnScript/.test(system) && /game-learn\.js/.test(system));
for (const f of ['sky_high_with_friends.html', 'tower-drop.html', 'nibble-quest.html']) {
  const html = fs.readFileSync(path.join(ROOT, 'games', f), 'utf8');
  ok(f + ' includes game-learn.js directly', /game-learn\.js/.test(html));
}

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.m4a': 'audio/mp4' };
const server = http.createServer((req, res) => {
  let rel; try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.normalize(path.join(ROOT, rel === '/' ? 'index.html' : rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const sample of [
      { file: 'nova-siege.html', target: '/tools/arcade-game-maker.html', via: 'game-system auto-load' },
      { file: 'tower-drop.html', target: '/tools/arcade-game-maker.html', via: 'direct include' }
    ]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      await page.goto(base + '/games/' + sample.file, { waitUntil: 'domcontentloaded', timeout: 30000 });
      let found = false;
      try {
        await page.waitForSelector('#jvds-learn-link', { timeout: 15000 });
        found = true;
      } catch (e) { /* reported below */ }
      const info = found ? await page.evaluate(() => {
        const a = document.getElementById('jvds-learn-link');
        return { href: a.getAttribute('href'), text: (a.textContent || '').trim(), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      }) : {};
      ok(sample.file + ' shows the Learn pill (' + sample.via + ')', found && info.href === sample.target, JSON.stringify(info));
      ok(sample.file + ' learn pill adds no horizontal overflow', found && info.overflow <= 2, 'overflow=' + info.overflow);
      ok(sample.file + ' no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PLAY TO CREATE CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
