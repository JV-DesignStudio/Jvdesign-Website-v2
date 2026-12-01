// certificate-http.js - A2300 regression guard.
//
// The certificate used to print for anyone because it only took a name and a
// course. It now reads the learner's real progress from player-profile: it
// lists only workshops whose tested steps are passed, shows a completion count,
// and marks the certificate incomplete when the course is not finished.
//
// Run: node tests/certificate-http.js
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const paths = JSON.parse(fs.readFileSync(path.join(root, 'content', 'paths.json'), 'utf8'));
const workshops = JSON.parse(fs.readFileSync(path.join(root, 'content', 'workshops.json'), 'utf8'));
const godot = paths.find((p) => p.id === 'godot-beginner');
const godotIds = [...new Set(godot.levels.flatMap((l) => l.workshops || []))];
const titleOf = (id) => (workshops.find((w) => w.id === id) || {}).title || id;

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
  const waitProfile = (page) => page.waitForFunction(() => window.playerProfile && window.JVDSCert, { timeout: 8000 });

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(m.text()); });
    await page.setRequestInterception(true);
    page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 1440, height: 900 });

    // Partial progress: finish only the first workshop in the Godot path.
    await page.goto(base + '/tools/certificate.html', { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await waitProfile(page);
    await page.evaluate((id) => window.playerProfile.markWorkshopCompleted(id), godotIds[0]);

    await page.goto(base + '/tools/certificate.html?path=godot-beginner&name=Alex', { waitUntil: 'load' });
    await waitProfile(page);
    const partial = await page.evaluate(() => {
      const st = document.getElementById('certStatus');
      const list = document.getElementById('certItemsList');
      return {
        name: document.getElementById('certNameDisplay').textContent,
        series: document.getElementById('certSeriesDisplay').textContent,
        status: st ? st.textContent : '',
        statusHidden: st ? st.hidden : true,
        statusClass: st ? st.className : '',
        items: list ? [...list.querySelectorAll('li')].map((li) => li.textContent) : [],
        itemsHidden: document.getElementById('certItemsWrap').hidden,
        progress: (document.getElementById('certProgressDisplay') || {}).textContent || ''
      };
    });
    check('certificate shows the learner and path certificate name',
      partial.name === 'Alex' && partial.series === godot.certificate, JSON.stringify(partial));
    check('only the finished workshop is listed with its tested step count',
      partial.items.length === 1 && partial.items[0].indexOf(titleOf(godotIds[0])) === 0 && /tested steps/.test(partial.items[0]),
      JSON.stringify(partial.items));
    check('an unfinished course is marked incomplete',
      partial.statusHidden === false && /incomplete/i.test(partial.status) && partial.statusClass.indexOf('is-incomplete') !== -1,
      partial.status);
    check('the completion count matches the path length',
      new RegExp('of ' + godotIds.length + '\\b').test(partial.progress), partial.progress);

    // Full progress: finish every Godot path workshop.
    await page.evaluate((ids) => { ids.forEach((id) => window.playerProfile.markWorkshopCompleted(id)); }, godotIds);
    await page.goto(base + '/tools/certificate.html?path=godot-beginner&name=Alex', { waitUntil: 'load' });
    await waitProfile(page);
    const full = await page.evaluate(() => {
      const st = document.getElementById('certStatus');
      const list = document.getElementById('certItemsList');
      return {
        status: st ? st.textContent : '', statusClass: st ? st.className : '',
        items: list ? [...list.querySelectorAll('li')].length : 0,
        progress: (document.getElementById('certProgressDisplay') || {}).textContent || ''
      };
    });
    check('a finished course is marked complete', /all .*finished/i.test(full.status) && full.statusClass.indexOf('is-complete') !== -1, full.status);
    check('every finished workshop is listed', full.items === godotIds.length, full.items + ' of ' + godotIds.length);
    check('the printed progress line reads complete', new RegExp('Completed ' + godotIds.length + ' of ' + godotIds.length).test(full.progress), full.progress);

    // A named sprite certificate (?title=) still works and shows no item list.
    await page.goto(base + '/tools/certificate.html?title=My%20Dragon%20Sprite', { waitUntil: 'load' });
    await waitProfile(page);
    const titled = await page.evaluate(() => ({
      series: document.getElementById('certSeriesDisplay').textContent,
      itemsHidden: document.getElementById('certItemsWrap').hidden
    }));
    check('?title= still sets the certificate line and hides the item list',
      titled.series === 'My Dragon Sprite' && titled.itemsHidden === true, JSON.stringify(titled));

    // No progress on this device: the certificate is honest about it.
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + '/tools/certificate.html', { waitUntil: 'load' });
    await waitProfile(page);
    const none = await page.evaluate(() => {
      const st = document.getElementById('certStatus');
      return { status: st ? st.textContent : '', hidden: st ? st.hidden : true, cls: st ? st.className : '' };
    });
    check('no progress is marked incomplete, never faked complete',
      none.hidden === false && /incomplete|no tested steps/i.test(none.status) && none.cls.indexOf('is-complete') === -1,
      none.status);

    // Layout does not overflow with a long item list at both breakpoints.
    await page.evaluate((ids) => { ids.forEach((id) => window.playerProfile.markWorkshopCompleted(id)); }, godotIds);
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const tag = vp.width + 'x' + vp.height;
      await page.setViewport(vp);
      await page.goto(base + '/tools/certificate.html?path=godot-beginner&name=Alex', { waitUntil: 'load' });
      await waitProfile(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      check(tag + ' certificate does not overflow horizontally', overflow);
    }

    check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: certificate lists only passed steps and marks unfinished courses incomplete');
})().catch((e) => { console.error(e); process.exit(1); });
