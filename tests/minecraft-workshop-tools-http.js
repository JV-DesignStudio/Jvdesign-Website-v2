/* Checks the Minecraft workshop helper script (workshop-minecraft-tools.js):
   - it loads on every mod and datapack page
   - each JSON code block gets a working "Check my JSON" button + edit area
   - valid examples pass and broken JSON reports a line number
   - the finished-mod file tree is tickable, copyable and persists
   - pages do not overflow at 390px and throw no runtime errors
   Run: node tests/minecraft-workshop-tools-http.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const modPages = [
  '/workshops/minecraft-first-item-mod.html',
  '/workshops/minecraft-custom-block-mod.html',
  '/workshops/minecraft-custom-food-mod.html',
  '/workshops/minecraft-custom-mob-mod.html',
  '/workshops/minecraft-custom-tool-mod.html',
  '/workshops/minecraft-lucky-mod.html',
  '/workshops/minecraft-mod-starter-files.html'
];
const worldPages = [
  '/workshops/minecraft-world-ep2-first-recipe.html',
  '/workshops/minecraft-world-ep5-loot.html'
];

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    return res.end('missing ' + u);
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

async function newPage(browser, base) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
  return { page, errors };
}

(async () => {
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const pg of modPages.concat(worldPages)) {
      const { page, errors } = await newPage(browser, base);
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(base + pg, { waitUntil: 'load' });
      await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await page.reload({ waitUntil: 'load' });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      await page.waitForSelector('.json-check-btn', { timeout: 10000 });

      const info = await page.evaluate(() => ({
        script: [...document.scripts].some((s) => (s.src || '').endsWith('workshop-minecraft-tools.js')),
        jsonBtns: document.querySelectorAll('.json-check-btn').length,
        editAreas: document.querySelectorAll('.json-edit-area').length,
        modTrees: document.querySelectorAll('.mod-tree').length,
        modRows: document.querySelectorAll('.mod-row').length,
        modChecks: document.querySelectorAll('.mod-check').length,
        modCopies: document.querySelectorAll('.mod-copy').length,
        treeProgress: document.querySelectorAll('.mod-tree-progress').length,
        treeExport: document.querySelectorAll('.mod-export').length
      }));
      check(pg + ' loads the helper script', info.script);
      check(pg + ' has JSON buttons and edit areas', info.jsonBtns > 0 && info.editAreas === info.jsonBtns, info.jsonBtns + ' buttons');
      if (modPages.indexOf(pg) !== -1) {
        check(pg + ' has a file tree with tickable rows', info.modTrees === 1 && info.modRows > 10 && info.modChecks === info.modRows && info.modCopies === info.modRows, info.modRows + ' rows');
        check(pg + ' tree has progress and export controls', info.treeProgress === 1 && info.treeExport === 1);
        const labels = await page.evaluate(() => [...document.querySelectorAll('.mod-copy')].map((b) => b.getAttribute('aria-label') || ''));
        check(pg + ' copy buttons build full src/main paths', labels.some((l) => /src\/main\//.test(l)), labels[0] || '');
      }

      const valid = await page.evaluate(() => {
        const box = document.querySelector('.json-check');
        box.querySelector('.json-check-btn').click();
        return box.querySelector('.json-check-result').textContent;
      });
      check(pg + ' example JSON validates with a schema hint', /Valid JSON/.test(valid) && /Looks like/.test(valid), valid);

      const warn = await page.evaluate(() => {
        const box = document.querySelector('.json-check');
        box.querySelector('.json-edit-area').value = '{ "pools": 1 }';
        box.querySelector('.json-check-btn').click();
        const out = box.querySelector('.json-check-result');
        return out.className + '|' + out.textContent;
      });
      check(pg + ' wrong-shape JSON gets a schema warning', /warn/.test(warn) && /usually needs/.test(warn), warn);

      const useExample = await page.evaluate(() => {
        const box = document.querySelector('.json-check');
        const area = box.querySelector('.json-edit-area');
        area.value = '{}';
        box.querySelector('.json-use-example').click();
        return area.value.length > 2;
      });
      check(pg + ' Use example restores a full example', useExample === true, String(useExample));

      const broken = await page.evaluate(() => {
        const box = document.querySelector('.json-check');
        box.querySelector('.json-edit-area').value = '{ "a": 1, }';
        box.querySelector('.json-check-btn').click();
        const out = box.querySelector('.json-check-result');
        return out.className + '|' + out.textContent;
      });
      check(pg + ' broken JSON reports a line', /err/.test(broken) && /Invalid JSON on line \d+/.test(broken), broken);

      const editStored = await page.evaluate(async () => {
        const box = document.querySelector('.json-check');
        const area = box.querySelector('.json-edit-area');
        area.value = '{ "persisted": true }';
        area.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 450));
        return localStorage.getItem('jvds-json-edit:' + location.pathname + ':0');
      });
      check(pg + ' JSON edit is saved', /persisted/.test(editStored || ''), editStored || 'null');
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('.json-edit-area', { timeout: 10000 });
      const editRestored = await page.evaluate(() => document.querySelector('.json-edit-area').value);
      check(pg + ' JSON edit restores on reload', /persisted/.test(editRestored), editRestored);

      if (modPages.indexOf(pg) !== -1) {
        const stored = await page.evaluate(() => {
          const cb = document.querySelector('.mod-check');
          cb.checked = true;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
          return localStorage.getItem('jvds-mod-tree:' + location.pathname);
        });
        check(pg + ' tree tick is saved', /"checked":\[0/.test(stored || ''), stored || 'null');
        const progressText = await page.evaluate(() => (document.querySelector('.mod-tree-progress') || {}).textContent || '');
        check(pg + ' tree progress updates', /1 of \d+ files ticked/.test(progressText), progressText);
        await page.reload({ waitUntil: 'load' });
        await page.waitForSelector('.mod-check', { timeout: 10000 });
        const restored = await page.evaluate(() => document.querySelector('.mod-check').checked);
        check(pg + ' tree tick restores on reload', restored === true, String(restored));
      }

      await page.setViewport({ width: 390, height: 844, isMobile: true });
      await page.goto(base + pg, { waitUntil: 'load' });
      const over = await page.evaluate(() => document.documentElement.scrollWidth);
      check(pg + ' no overflow at 390px', over <= 392, String(over));

      check(pg + ' no runtime errors', errors.length === 0, errors.join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) {
    console.log('\n' + failures + ' FAILURE(S)');
    process.exit(1);
  }
  console.log('\nALL MINECRAFT WORKSHOP TOOL CHECKS PASSED');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
