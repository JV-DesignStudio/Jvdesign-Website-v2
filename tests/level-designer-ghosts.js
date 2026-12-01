// level-designer-ghosts.js - A2696 regression guard.
//
// The World Builder needs a Player (start) and a Flag (goal) to play. While one
// is missing a pulsing ghost outline is shown on its own overlay canvas. Ghosts
// must never be written into the level data (so saves/exports stay clean), and
// must vanish once the real tile is placed.
//
// Run: node tests/level-designer-ghosts.js
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

(async () => {
  let failures = 0;
  const check = (name, ok, detail = '') => {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  };

  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const ghostPixels = (page) => page.evaluate(() => {
    const c = document.getElementById('ghost-canvas');
    if (!c) return -1;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  });

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(m.text()); });
    await page.setRequestInterception(true);
    page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 1440, height: 900 });

    // The 'blank' template places a Player but no Flag.
    await page.goto(base + '/tools/level-designer.html?starter=blank', { waitUntil: 'load' });
    await page.waitForFunction(() => window.LDGhosts && (() => { try { return window.LDGhosts.count(21) === 1; } catch (e) { return false; } })(), { timeout: 8000 });

    const start = await page.evaluate(() => ({
      hasCanvas: !!document.getElementById('ghost-canvas'),
      w: document.getElementById('ghost-canvas').width,
      h: document.getElementById('ghost-canvas').height,
      player: window.LDGhosts.count(21),
      flag: window.LDGhosts.count(22),
      missing: window.LDGhosts.missing().map((m) => m.label)
    }));
    check('World Builder exposes the ghost overlay', start.hasCanvas && start.w > 0 && start.h > 0, JSON.stringify(start));
    check('blank level has a Player but no Flag', start.player === 1 && start.flag === 0, JSON.stringify(start));
    check('the missing Flag is named as a ghost', start.missing.length === 1 && start.missing[0] === 'Goal', JSON.stringify(start.missing));

    await page.evaluate(() => window.LDGhosts.render());
    const drawn = await ghostPixels(page);
    check('a ghost is actually painted for the missing goal', drawn > 0, 'pixels=' + drawn);

    // Remove the Player too: both Start and Goal become ghosts, still not tiles.
    const both = await page.evaluate(() => {
      window.LDGhosts.clearTile(21);
      window.LDGhosts.render();
      return { missing: window.LDGhosts.missing().map((m) => m.label), player: window.LDGhosts.count(21), flag: window.LDGhosts.count(22) };
    });
    check('missing Start and Goal both show as ghosts', both.missing.length === 2 && both.missing.join(',') === 'Start,Goal', JSON.stringify(both.missing));
    check('ghosts are never added to the level data', both.player === 0 && both.flag === 0, JSON.stringify(both));
    check('both ghosts paint pixels', (await ghostPixels(page)) > 0);

    // Place the real tiles: ghosts must disappear and the real count must be 1 each.
    const placed = await page.evaluate(() => {
      const d = window.LDGhosts.dims();
      window.setCell(0, 0, 21);
      window.setCell(1, 0, 22);
      window.LDGhosts.render();
      return { missing: window.LDGhosts.missing().length, player: window.LDGhosts.count(21), flag: window.LDGhosts.count(22), dims: d };
    });
    check('placing the real Player and Flag clears the ghosts', placed.missing === 0, JSON.stringify(placed));
    check('the real tiles are counted once each', placed.player === 1 && placed.flag === 1, JSON.stringify(placed));
    check('the ghost overlay is cleared when nothing is missing', (await ghostPixels(page)) === 0);

    // No page overflow with the overlay at both breakpoints.
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const tag = vp.width + 'x' + vp.height;
      await page.setViewport(vp);
      await page.goto(base + '/tools/level-designer.html?starter=blank', { waitUntil: 'load' });
      await page.waitForFunction(() => window.LDGhosts && (() => { try { return window.LDGhosts.count(21) === 1; } catch (e) { return false; } })(), { timeout: 8000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      check(tag + ' World Builder does not overflow horizontally', overflow);
    }

    check('no console or page errors (CSP included)', errors.length === 0, errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: required-entity ghost guides render, exclude from data, and clear when placed');
})().catch((e) => { console.error(e); process.exit(1); });
