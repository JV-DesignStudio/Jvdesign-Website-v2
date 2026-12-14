/* A3544 test: Who Goes There? Part 2 gets the same practice loop, themed to the
   economy: Echo's Night Ledger (debug + fill + wire), Lumo's Shift Check (write
   the end-of-day check), quick checks inside steps, a saving build journal and a
   no-JS fallback. Run: node tests/godot-gatekeeper-3d-part2-ledger.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/godot-gatekeeper-3d-part2.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};
const REFERENCE = `func end_day() -> bool:
    var owed: int = BASE_RENT + FOOD_COST
    GameManager.shared_credits -= owed
    if GameManager.shared_credits < 0:
        GameManager.base_health += GameManager.shared_credits
        GameManager.shared_credits = 0
    GameManager.current_day += 1
    if GameManager.base_health <= 0:
        return false
    start_next_day()
    return true`;

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(ROOT, url);
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!path.normalize(file).startsWith(path.normalize(ROOT)) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + PAGE, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('#steps-list .step-card', { timeout: 15000 });
    await page.waitForSelector('#night-ledger .gk-card', { timeout: 15000 });

    const intro = await page.evaluate(() => ({
      cards: document.querySelectorAll('#night-ledger .gk-card').length,
      progress: (document.getElementById('gk-night-progress') || {}).textContent,
      quick: document.querySelectorAll('#steps-list .gk-quick').length
    }));
    assert.equal(intro.cards, 5, 'five ledger cards');
    assert.equal(intro.progress, '0 of 5 cleared', 'progress starts at zero');
    assert.ok(intro.quick >= 3, 'quick checks inside steps, got ' + intro.quick);

    // solve one debug incident
    await page.evaluate(() => {
      const btn = document.querySelector('#night-ledger .gk-card[data-mc] .gk-opt[data-ok="1"]');
      if (btn) btn.click();
    });
    // finish the bill
    await page.evaluate(() => {
      const card = document.querySelector('#night-ledger .gk-card[data-fill]');
      card.querySelectorAll('.gk-blank').forEach((sel) => { sel.value = sel.getAttribute('data-answer'); });
      card.querySelectorAll('.gk-blank').forEach((sel) => sel.dispatchEvent(new Event('change', { bubbles: true })));
    });
    // wire the night shift
    await page.evaluate(() => {
      const pairs = [['correct_call', 'add_credits'], ['day_ended', 'pay_rent'], ['rent_paid', 'next_day']];
      pairs.forEach(([sig, target]) => {
        document.querySelector('#night-ledger .gk-node[data-signal="' + sig + '"]').click();
        document.querySelector('#night-ledger .gk-target[data-target="' + target + '"]').click();
      });
    });
    const state = await page.evaluate(() => ({
      solved: document.querySelectorAll('#night-ledger .gk-card.solved').length,
      progress: document.getElementById('gk-night-progress').textContent,
      wired: (document.getElementById('gk-night-wired') || {}).textContent
    }));
    assert.equal(state.solved, 3, 'debug + fill + signals solved');
    assert.equal(state.wired, '3 of 3 wired', 'all night-shift signals wired');
    assert.match(state.progress, /3 of 5 cleared/, 'progress after three: ' + state.progress);

    // write the end-of-day check
    await page.evaluate((code) => {
      const ta = document.getElementById('gk-shift-write');
      ta.value = code;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('gk-shift-check').click();
    }, REFERENCE);
    const shift = await page.evaluate(() => ({
      ticks: document.querySelectorAll('#gk-shift-checklist li.done').length,
      ok: document.getElementById('gk-shift-feedback').classList.contains('ok')
    }));
    assert.equal(shift.ticks, 5, 'all five shift ideas found');
    assert.ok(shift.ok, 'shift feedback is positive');

    const refBefore = await page.evaluate(() => document.getElementById('gk-shift-reference').hasAttribute('hidden'));
    await page.click('#gk-shift-ref-toggle');
    const refAfter = await page.evaluate(() => document.getElementById('gk-shift-reference').hasAttribute('hidden'));
    assert.equal(refBefore, true, 'reference starts hidden');
    assert.equal(refAfter, false, 'reference shows on toggle');

    // journal saves and reloads
    await page.evaluate(() => { try { localStorage.removeItem('jvds-gatekeeper-part2-journal'); } catch (e) {} });
    await page.evaluate(() => {
      const ta = document.getElementById('gk-journal-p2');
      ta.value = 'Survived 4 days. Next: tune rent.';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 500));
    const saved = await page.evaluate(() => localStorage.getItem('jvds-gatekeeper-part2-journal'));
    assert.equal(saved, 'Survived 4 days. Next: tune rent.', 'journal saved to device');
    await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('#gk-journal-p2', { timeout: 15000 });
    const reloaded = await page.evaluate(() => document.getElementById('gk-journal-p2').value);
    assert.equal(reloaded, 'Survived 4 days. Next: tune rent.', 'journal reloads from device');

    // no-JS fallback lists the economy steps
    const noscript = await page.evaluate(() => {
      const el = document.querySelector('noscript.gk-noscript-wrap') || Array.prototype.find.call(document.querySelectorAll('noscript'), (n) => /Waiting Line/.test(n.textContent));
      return el ? el.textContent : '';
    });
    assert.ok(/The Waiting Line/.test(noscript), 'noscript lists step 11');
    assert.ok(/Winning and Losing Together/.test(noscript), 'noscript lists step 17');

    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 300));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 2, 'no horizontal overflow at 390px: ' + overflow);
    assert.deepEqual(errors, [], 'no page errors: ' + errors.slice(0, 3).join(' | '));

    console.log('PASS: ' + PAGE + ' Night Ledger + Shift Check + quick checks, journal and no-JS fallback');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
