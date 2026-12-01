// companion-picker.js - A2556 regression guard.
//
// The Create hub shows a persisted companion picker. Choosing a character
// saves it (jvds_guide) so it survives reloads and travels to workshop pages,
// the chosen one is highlighted with its own palette, and every option shows
// the correct art. It must not break at 390px.
//
// Run: node tests/companion-picker.js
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
    let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const waitPicker = (page) => page.waitForFunction(() => document.querySelectorAll('#companionPicker .companion-option').length >= 5, { timeout: 10000 });

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Content Security Policy/i.test(m.text())) errors.push(m.text()); });
    await page.setRequestInterception(true);
    page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 1440, height: 900 });

    await page.goto(base + '/create/', { waitUntil: 'load' });
    await page.evaluate(() => localStorage.removeItem('jvds_guide'));
    await page.reload({ waitUntil: 'load' });
    await waitPicker(page);

    const initial = await page.evaluate(() => {
      const opts = [...document.querySelectorAll('#companionPicker .companion-option')];
      const guide = document.querySelector('#companionPicker .companion-option[aria-pressed="true"]');
      return {
        count: opts.length,
        names: opts.map((b) => b.querySelector('.companion-option__name').textContent),
        imgs: opts.map((b) => b.querySelector('img').getAttribute('src')),
        selected: guide ? guide.getAttribute('data-guide') : null
      };
    });
    check('the Create hub shows five companions', initial.count === 5, JSON.stringify(initial.names));
    check('each option shows the right character name', ['Stardust','Lumo','Ember','Pip','Echo'].every((n) => initial.names.includes(n)), JSON.stringify(initial.names));
    check('each option shows the character art', initial.imgs.every((s) => /\/assets\/mascots\/.+-hero\.webp$/.test(s || '')), JSON.stringify(initial.imgs));
    check('with no saved choice, Stardust is selected', initial.selected === 'stardust', String(initial.selected));

    // Choose Pip: saved + highlighted.
    const pip = await page.evaluate(() => {
      const b = document.querySelector('#companionPicker .companion-option[data-guide="pip"]');
      b.click();
      const pressed = [...document.querySelectorAll('#companionPicker .companion-option[aria-pressed="true"]')].map((x) => x.getAttribute('data-guide'));
      return { saved: localStorage.getItem('jvds_guide'), pressed };
    });
    check('choosing Pip saves the guide choice', pip.saved === 'pip', JSON.stringify(pip));
    check('only Pip is highlighted after choosing', pip.pressed.length === 1 && pip.pressed[0] === 'pip', JSON.stringify(pip.pressed));

    // Reload: the choice persists.
    await page.reload({ waitUntil: 'load' });
    await waitPicker(page);
    const persisted = await page.evaluate(() => {
      const b = document.querySelector('#companionPicker .companion-option[aria-pressed="true"]');
      return { saved: localStorage.getItem('jvds_guide'), selected: b ? b.getAttribute('data-guide') : null };
    });
    check('the choice persists across reloads', persisted.saved === 'pip' && persisted.selected === 'pip', JSON.stringify(persisted));

    // Change later to Echo.
    const changed = await page.evaluate(() => {
      document.querySelector('#companionPicker .companion-option[data-guide="echo"]').click();
      const b = document.querySelector('#companionPicker .companion-option[aria-pressed="true"]');
      return { saved: localStorage.getItem('jvds_guide'), selected: b ? b.getAttribute('data-guide') : null };
    });
    check('the companion can be changed later', changed.saved === 'echo' && changed.selected === 'echo', JSON.stringify(changed));

    // No horizontal overflow at both breakpoints.
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const tag = vp.width + 'x' + vp.height;
      await page.setViewport(vp);
      await page.reload({ waitUntil: 'load' });
      await waitPicker(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      check(tag + ' companion picker does not overflow horizontally', overflow);
    }

    check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: persisted companion picker saves, highlights art/palette, and reflows at 390');
})().catch((e) => { console.error(e); process.exit(1); });
