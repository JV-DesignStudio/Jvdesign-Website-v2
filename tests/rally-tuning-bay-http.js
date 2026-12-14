// Behaviour test for the Low-Poly Rally Tuning Bay (A3499).
// Loads the workshop, edits the car values, runs them, then drives the canvas
// car and checks the speed readout moves.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

async function main() {
  let failures = 0;
  function check(name, ok, detail) {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  }

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('missing');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')) ? r.continue() : r.abort());
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(base + '/workshops/godot-rally-workshop.html', { waitUntil: 'domcontentloaded', timeout: 30000 });

  await page.waitForFunction(() => {
    const c = document.getElementById('tune-canvas');
    return c && c.getAttribute('data-ready') === '1';
  }, { timeout: 10000 }).catch(() => null);

  const ready = await page.$eval('#tune-canvas', (c) => c.getAttribute('data-ready')).catch(() => null);
  check('tuning bay boots', ready === '1', String(ready));

  const stock = await page.$eval('#tune-snippet', (el) => el.textContent);
  check('stock snippet has engine and grip', /engine_power := 4200/.test(stock) && /base_grip := 3/.test(stock));

  await page.$eval('#tune-source', (el) => {
    el.value = 'mass = 900\nengine_power = 6000\nbrake_power = 900\nreverse_power = 2500\nhandbrake_grip = 1.0\nbase_grip = 3.0';
  });
  await page.click('#tune-run');
  await new Promise((r) => setTimeout(r, 200));

  const status = await page.$eval('#tune-status', (el) => el.textContent);
  const tuned = await page.$eval('#tune-snippet', (el) => el.textContent);
  check('run accepts tuned values', /updated/i.test(status), status.trim());
  check('snippet carries tuned values', /Mass = 900/.test(tuned) && /engine_power := 6000/.test(tuned));

  await page.$eval('#tune-source', (el) => { el.value = 'mass = 99999'; });
  await page.click('#tune-run');
  await new Promise((r) => setTimeout(r, 150));
  const badStatus = await page.$eval('#tune-status', (el) => el.textContent);
  check('out of range is rejected', /between/i.test(badStatus), badStatus.trim());

  await page.$eval('#tune-source', (el) => {
    el.value = 'mass = 1200\nengine_power = 4200\nbrake_power = 600\nreverse_power = 2500\nhandbrake_grip = 1.2\nbase_grip = 3.0';
  });
  await page.click('#tune-run');
  await page.evaluate(() => document.getElementById('tune-canvas').scrollIntoView({ block: 'center' }));
  await new Promise((r) => setTimeout(r, 350));

  await page.focus('#tune-canvas');
  await page.keyboard.down('ArrowUp');
  await new Promise((r) => setTimeout(r, 900));
  const speed = await page.$eval('#tune-speed', (el) => parseInt(el.textContent, 10));
  await page.keyboard.up('ArrowUp');
  check('car accelerates from the keyboard', speed > 0, speed + ' km/h');

  await page.click('.tune-preset[data-preset="rocket"]');
  await new Promise((r) => setTimeout(r, 150));
  const rocketSnippet = await page.$eval('#tune-snippet', (el) => el.textContent);
  const rocketStatus = await page.$eval('#tune-status', (el) => el.textContent);
  check('silly preset runs', /engine_power := 8000/.test(rocketSnippet) && /Rocket/.test(rocketStatus));

  await page.click('.garage-card[data-challenge="handbrake"] .garage-options button[data-ok="1"]');
  await new Promise((r) => setTimeout(r, 120));
  const echoSolved = await page.$eval('.garage-card[data-challenge="handbrake"]', (el) => el.classList.contains('solved'));
  check('echo challenge marks solved', echoSolved);

  await page.waitForFunction(() => {
    const select = document.querySelector('.garage-card[data-fill] .garage-blank');
    return select && select.options.length > 1;
  }, { timeout: 5000 }).catch(() => null);
  await page.evaluate(() => {
    document.querySelectorAll('.garage-card[data-fill] .garage-blank').forEach((select) => {
      select.value = select.getAttribute('data-answer');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  await new Promise((r) => setTimeout(r, 150));
  const fillSolved = await page.$eval('.garage-card[data-fill]', (el) => el.classList.contains('solved'));
  const progress = await page.$eval('#garage-progress', (el) => el.textContent);
  check('fill the blank completes', fillSolved);
  check('garage progress counts clears', /2 of 5/.test(progress), progress.trim());

  await page.evaluate(() => document.querySelector('.garage-signals').scrollIntoView({ block: 'center' }));
  await new Promise((r) => setTimeout(r, 250));
  await page.click('.garage-signals [data-signal="countdown_updated"]');
  await page.click('.garage-signals [data-target="split"]');
  await new Promise((r) => setTimeout(r, 120));
  const wrongWire = await page.$eval('.garage-signals .garage-feedback', (el) => el.textContent);
  check('wrong signal pair is rejected', /Not that one/.test(wrongWire), wrongWire.trim());

  const pairs = [
    ['countdown_updated', 'countdown'],
    ['race_started', 'race_started'],
    ['split_taken', 'split'],
    ['time_updated', 'time'],
    ['stage_finished', 'finish']
  ];
  for (const pair of pairs) {
    await page.click('.garage-signals [data-signal="' + pair[0] + '"]');
    await page.click('.garage-signals [data-target="' + pair[1] + '"]');
    await new Promise((r) => setTimeout(r, 60));
  }
  const signalSolved = await page.$eval('.garage-signals', (el) => el.classList.contains('solved'));
  const signalProgress = await page.$eval('#garage-progress', (el) => el.textContent);
  check('signals all wired', signalSolved);
  check('signals update progress', /3 of 5/.test(signalProgress), signalProgress.trim());

  await page.$eval('#write-source', (el) => {
    el.value = 'func _physics_process(delta):\n    var throttle := Input.get_action_strength("accelerate")\n    var brake_input := Input.get_action_strength("brake")\n    var steer_input := Input.get_axis("steer_right", "steer_left")\n    steer = move_toward(steer, steer_input * max_steer, steer_speed * delta)\n    var speed := linear_velocity.length()\n    engine_force = throttle * engine_power\n    brake = brake_input * brake_power\n';
  });
  await page.click('#write-check');
  await new Promise((r) => setTimeout(r, 100));
  const writeFeedback = await page.$eval('#write-feedback', (el) => el.textContent);
  const checked = await page.$$eval('#write-checklist li', (els) => els.filter((e) => e.classList.contains('ok')).length);
  check('write checker passes a real loop', /real driving loop/.test(writeFeedback) && checked === 5, checked + ' checks');
  await page.click('#write-reference');
  const refShown = await page.$eval('#write-ref', (el) => !el.hasAttribute('hidden'));
  check('reference reveals', refShown);

  await page.click('#tune-sound');
  await new Promise((r) => setTimeout(r, 100));
  const soundState = await page.$eval('#tune-sound', (el) => ({ pressed: el.getAttribute('aria-pressed'), text: el.textContent.trim() }));
  check('sound toggle turns on', soundState.pressed === 'true' && /Sound on/.test(soundState.text), soundState.text);

  await page.evaluate(() => document.getElementById('tune-canvas').scrollIntoView({ block: 'center' }));
  await new Promise((r) => setTimeout(r, 300));
  await page.focus('#tune-canvas');
  await page.keyboard.down('ArrowUp');
  await new Promise((r) => setTimeout(r, 700));
  await page.keyboard.up('ArrowUp');
  await page.$eval('#tune-replay', (el) => el.click());
  await new Promise((r) => setTimeout(r, 120));
  const replayingNow = await page.$eval('#tune-canvas', (el) => el.getAttribute('data-replaying'));
  check('replay starts', replayingNow === '1', String(replayingNow));
  await new Promise((r) => setTimeout(r, 4500));
  const replayDone = await page.$eval('#tune-canvas', (el) => el.getAttribute('data-replaying'));
  check('replay finishes', replayDone === '0', String(replayDone));

  await page.$eval('#explain-1', (el) => {
    el.value = 'A narrow road feels fast';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 800));
  const savedAnswer = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('jvds_rally_explain_v1') || '{}')['1']; } catch (e) { return null; }
  });
  check('explain answer saves locally', savedAnswer === 'A narrow road feels fast', String(savedAnswer));
  await page.$eval('[data-explain="1"] .explain-show', (el) => el.click());
  await new Promise((r) => setTimeout(r, 50));
  const modelShown = await page.$eval('[data-explain="1"] .explain-model', (el) => !el.hasAttribute('hidden'));
  check('model answer reveals', modelShown);

  await page.$eval('#journal-refresh', (el) => el.click());
  await new Promise((r) => setTimeout(r, 120));
  const journal = await page.$eval('#journal-markdown code', (el) => el.textContent);
  check('journal gathers tune and answers', /# My Low-Poly Rally build/.test(journal) && /engine_power/.test(journal) && /A narrow road feels fast/.test(journal) && /challenges cleared/.test(journal));
  await page.$eval('#journal-copy', (el) => el.click());
  await new Promise((r) => setTimeout(r, 150));
  const journalStatus = await page.$eval('#journal-status', (el) => el.textContent);
  check('journal copy responds', journalStatus.trim().length > 0, journalStatus.trim());

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const el = document.getElementById('explain-1');
    return el && el.value === 'A narrow road feels fast';
  }, { timeout: 5000 }).catch(() => null);
  const restoredAnswer = await page.$eval('#explain-1', (el) => el.value).catch(() => '');
  const restoredTune = await page.$eval('#tune-source', (el) => el.value).catch(() => '');
  check('answers restore on reload', restoredAnswer === 'A narrow road feels fast', restoredAnswer);
  check('tune restores on reload', /engine_power = 8000/.test(restoredTune), (restoredTune.split('\n')[1] || '').trim());

  check('no page errors', errors.length === 0, errors.join(' | '));

  await browser.close();
  server.close();
  if (failures) process.exit(1);
  console.log('\nPASS: rally tuning bay');
}

main().catch((e) => { console.error(e); process.exit(1); });
