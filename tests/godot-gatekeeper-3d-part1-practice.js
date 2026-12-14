/* A3537 test: Who Goes There? Part 1 has the themed practice loop, Echo's
   Incident Room (debug + fill + wire) and Lumo's Inspection Test (write the
   visitor check). Proves cards solve, progress updates, signals wire, and the
   idea-checker ticks its checklist. Run:
   node tests/godot-gatekeeper-3d-part1-practice.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/godot-gatekeeper-3d-part1.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

const REFERENCE = `func is_safe(stats: Dictionary, rule: Dictionary) -> bool:
    if stats["temperature"] > rule["max_temp"]:
        return false
    if rule.get("deny_spots", false) and stats["has_spots"]:
        return false
    var allowed: Array = rule.get("allowed_districts", [])
    if allowed.size() > 0 and not (stats["district"] in allowed):
        return false
    if rule.get("require_permit", false) and not stats["has_permit"]:
        return false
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
    await page.waitForSelector('#incident-room .gk-card', { timeout: 15000 });

    const intro = await page.evaluate(() => ({
      incident: !!document.getElementById('incident-room'),
      inspection: !!document.getElementById('inspection-test'),
      cards: document.querySelectorAll('#incident-room .gk-card').length,
      progress: (document.getElementById('gk-incident-progress') || {}).textContent
    }));
    assert.ok(intro.incident, 'Echo Incident Room present');
    assert.ok(intro.inspection, 'Lumo Inspection Test present');
    assert.equal(intro.cards, 5, 'five incident cards');
    assert.equal(intro.progress, '0 of 5 cleared', 'progress starts at zero');

    // 1) solve one multiple-choice incident
    await page.evaluate(() => {
      const btn = document.querySelector('#incident-room .gk-card[data-mc] .gk-opt[data-ok="1"]');
      if (btn) btn.click();
    });
    let state = await page.evaluate(() => ({
      solved: document.querySelectorAll('#incident-room .gk-card.solved').length,
      progress: document.getElementById('gk-incident-progress').textContent
    }));
    assert.equal(state.solved, 1, 'one debug card solved');
    assert.match(state.progress, /1 of 5 cleared/, 'progress after debug: ' + state.progress);

    // 2) finish the fill-the-blank check
    await page.evaluate(() => {
      const card = document.querySelector('#incident-room .gk-card[data-fill]');
      card.querySelectorAll('.gk-blank').forEach((sel) => { sel.value = sel.getAttribute('data-answer'); });
      card.querySelectorAll('.gk-blank').forEach((sel) => sel.dispatchEvent(new Event('change', { bubbles: true })));
    });
    // 3) wire all three signals
    await page.evaluate(() => {
      const pairs = [['green_pressed', 'admit_visitor'], ['red_pressed', 'deny_visitor'], ['day_ended', 'next_day']];
      pairs.forEach(([sig, target]) => {
        document.querySelector('#incident-room .gk-node[data-signal="' + sig + '"]').click();
        document.querySelector('#incident-room .gk-target[data-target="' + target + '"]').click();
      });
    });
    state = await page.evaluate(() => ({
      solved: document.querySelectorAll('#incident-room .gk-card.solved').length,
      progress: document.getElementById('gk-incident-progress').textContent,
      wired: (document.getElementById('gk-wired-count') || {}).textContent
    }));
    assert.equal(state.solved, 3, 'debug + fill + signals solved');
    assert.equal(state.wired, '3 of 3 wired', 'all signals wired');
    assert.match(state.progress, /3 of 5 cleared/, 'progress after three: ' + state.progress);

    // 4) write the check and let the idea-checker score it
    await page.evaluate((code) => {
      const ta = document.getElementById('gk-write');
      ta.value = code;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('gk-check').click();
    }, REFERENCE);
    const test = await page.evaluate(() => ({
      ticks: document.querySelectorAll('#gk-checklist li.done').length,
      feedback: document.getElementById('gk-write-feedback').textContent,
      ok: document.getElementById('gk-write-feedback').classList.contains('ok')
    }));
    assert.equal(test.ticks, 5, 'all five checklist ideas found');
    assert.ok(test.ok, 'feedback is positive');

    // 5) reference toggle
    const refBefore = await page.evaluate(() => document.getElementById('gk-reference').hasAttribute('hidden'));
    await page.click('#gk-ref-toggle');
    const refAfter = await page.evaluate(() => document.getElementById('gk-reference').hasAttribute('hidden'));
    assert.equal(refBefore, true, 'reference starts hidden');
    assert.equal(refAfter, false, 'reference shows on toggle');

    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 300));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 2, 'no horizontal overflow at 390px: ' + overflow);
    assert.deepEqual(errors, [], 'no page errors: ' + errors.slice(0, 3).join(' | '));

    console.log('PASS: ' + PAGE + ' Incident Room solves and Inspection Test scores the written check');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
