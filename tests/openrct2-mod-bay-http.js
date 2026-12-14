const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  server.listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(base + '/workshops/openrct2-world-workshop.html', { waitUntil: 'load' });

    const present = await page.evaluate(() => ({
      bayCanvas: !!document.getElementById('rctBayCanvas'),
      baySource: !!document.getElementById('rctBaySource'),
      bayRun: !!document.getElementById('rctBayRun'),
      bayMenu: !!document.getElementById('rctBayMenu'),
      garage: document.querySelectorAll('.rct-garage-card').length,
      write: !!document.getElementById('rctWriteCheck'),
      checks: document.querySelectorAll('#rctWriteChecklist li').length,
      sw: document.documentElement.scrollWidth
    }));
    check('Mod Bay canvas present', present.bayCanvas);
    check('Mod Bay code editor present', present.baySource);
    check('Mod Bay run button present', present.bayRun);
    check('Mod Bay menu area present', present.bayMenu);
    check('garage has 4 challenges', present.garage === 4, 'cards ' + present.garage);
    check('write-code check present', present.write && present.checks === 5, 'checks ' + present.checks);
    check('desktop no overflow', present.sw <= 1442, 'scrollWidth ' + present.sw);

    // The default plugin loads and registers a menu button
    const def = await page.evaluate(() => ({
      menu: document.querySelectorAll('#rctBayMenu .rct-bay-menu-btn').length,
      status: document.getElementById('rctBayStatus').textContent
    }));
    check('default plugin registers a menu button', def.menu >= 1, 'buttons ' + def.menu);

    // Run a preset and confirm the console records real API calls
    await page.evaluate(() => {
      const b = document.querySelector('[data-rct-preset="cheap"]');
      if (b) b.click();
    });
    const afterPreset = await page.evaluate(() => ({
      log: document.getElementById('rctBayLog').textContent,
      status: document.getElementById('rctBayStatus').textContent
    }));
    check('running a preset logs ridesetprice calls', /ridesetprice/.test(afterPreset.log), afterPreset.log.split('\n')[0]);
    check('running a preset reports success', /loaded|reacting/i.test(afterPreset.status), afterPreset.status);

    // A menu button click runs without error
    await page.evaluate(() => { const b = document.querySelector('#rctBayMenu .rct-bay-menu-btn'); if (b) b.click(); });
    const afterClick = await page.evaluate(() => document.getElementById('rctBayStatus').textContent);
    check('menu button runs without throwing', !/error/i.test(afterClick), afterClick);

    // Garage: correct answer clears a card
    await page.evaluate(() => {
      const card = document.querySelector('.rct-garage-card');
      const ok = card.querySelector('.rct-garage-opt[data-ok="1"]');
      if (ok) ok.click();
    });
    const garage = await page.evaluate(() => ({
      progress: document.getElementById('rctGarageProgress').textContent,
      ok: !!document.querySelector('.rct-garage-opt.is-ok')
    }));
    check('correct garage answer is marked and counted', garage.ok && /1 of 4/.test(garage.progress), garage.progress);

    // Garage: wrong answer gives feedback
    await page.evaluate(() => {
      const card = document.querySelectorAll('.rct-garage-card')[1];
      const no = card.querySelector('.rct-garage-opt[data-ok="0"]');
      if (no) no.click();
    });
    const wrong = await page.evaluate(() => !!document.querySelector('.rct-garage-opt.is-no'));
    check('wrong garage answer is marked as not it', wrong);

    // Write-code: the reference passes every check
    await page.evaluate(() => {
      const box = document.getElementById('rctWriteSource');
      box.value = 'context.subscribe("interval.day", function () {\n  park.postMessage("A new day in " + park.name);\n  park.cash += 500;\n});';
      document.getElementById('rctWriteCheck').click();
    });
    const write = await page.evaluate(() => ({
      done: document.querySelectorAll('#rctWriteChecklist li.is-done').length,
      feedback: document.getElementById('rctWriteFeedback').textContent
    }));
    check('reference passes all write-code checks', write.done === 5, 'done ' + write.done);
    check('write-code feedback confirms success', /All five/.test(write.feedback), write.feedback);

    check('no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.reload({ waitUntil: 'load' });
    const mob = await page.evaluate(() => document.documentElement.scrollWidth);
    check('390px no overflow', mob <= 392, 'scrollWidth ' + mob);
  } finally { await browser.close(); await new Promise(r => server.close(r)); }
  console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
