#!/usr/bin/env node
// Page test for the Stormcrest Royale Build labs page.
// Checks the six labs at 390 and 1440, the new Weapon Mastery and Skin Picker
// lab thresholds, the Classroom Lobby simulator flow, shared progress script,
// no duplicate ids, no overflow and no page errors.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/stormcrest-royale-labs.html';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'
};
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('missing'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setRequestInterception(true);
      page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort());
      await page.setViewport({ width, height: 900 });
      const resp = await page.goto(base + PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(350);
      const where = PAGE + ' @' + width;
      const info = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        const labs = [...document.querySelectorAll('.br-lab')];
        return {
          title: document.title,
          h1: (document.querySelector('h1') || {}).textContent || '',
          labs: labs.length,
          canvases: labs.map((el) => (el.querySelector('canvas') || {}).id || ''),
          widths: labs.map((el) => Math.round(el.getBoundingClientRect().width)),
          labOverflow: labs.some((el) => { const r = el.getBoundingClientRect(); return r.left < -2 || r.right > window.innerWidth + 2; }),
          duplicates: ids.filter((id, i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          script: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js')),
          key: document.body.getAttribute('data-steps-key') || '',
          courseNav: !!document.querySelector('.br-course-nav')
        };
      });
      check('status 200 ' + where, resp && resp.status() === 200);
      check('title mentions Stormcrest Build Labs ' + where, /Stormcrest Royale/.test(info.title) && /Build Labs/.test(info.title), info.title);
      check('heading names the labs page ' + where, /Try the systems/i.test(info.h1), info.h1);
      check('six labs and six canvases ' + where, info.labs === 6 && ['wpn-canvas', 'ai-canvas', 'storm-canvas', 'loot-canvas', 'mastery-canvas', 'lobby-canvas'].every((id) => info.canvases.includes(id)), info.canvases.join(','));
      check('labs fit inside viewport ' + where, !info.labOverflow && info.widths.every((w) => w > 100), info.widths.join(','));
      check('shared progress key and navigation ' + where, info.key === 'jvds-stormcrest-royale-v1' && info.script && info.courseNav);
      check('no duplicate ids ' + where, info.duplicates.length === 0, info.duplicates.join(','));
      check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');
      check('no page errors ' + where, errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setRequestInterception(true);
      page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort());
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(base + PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(450);

      // Mastery lab thresholds (300, 800, 1500, 2500) and skin picker
      await page.evaluate(() => {
        const sel = document.getElementById('mastery-weapon');
        sel.value = 'ar';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        const pts = document.getElementById('mastery-points');
        pts.value = '900';
        pts.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const mastery = await page.evaluate(() => ({
        level: document.getElementById('mastery-level').textContent,
        unlocked: document.getElementById('mastery-unlocked').textContent,
        next: document.getElementById('mastery-next').textContent,
        state: ['standard', 'gilded', 'crimson', 'arctic', 'storm'].map((id) => document.querySelector('.br-skin-btn[data-skin="' + id + '"]').disabled)
      }));
      check('mastery lab unlocks at 300 and 800 points, locks 1500 and 2500', mastery.level === '3 / 5' && mastery.unlocked === '3 / 5' && JSON.stringify(mastery.state) === '[false,false,false,true,true]' && /Arctic Camo/.test(mastery.next) && /600 more/.test(mastery.next), JSON.stringify(mastery));
      await page.evaluate(() => { document.querySelector('.br-skin-btn[data-skin="crimson"]').click(); });
      const pick = await page.evaluate(() => document.getElementById('mastery-active').textContent);
      check('mastery lab equips an unlocked skin', pick === 'Crimson Edge', pick);
      await page.evaluate(() => {
        const pts = document.getElementById('mastery-points');
        pts.value = '2600';
        pts.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const maxed = await page.evaluate(() => ({
        level: document.getElementById('mastery-level').textContent,
        next: document.getElementById('mastery-next').textContent,
        storm: document.querySelector('.br-skin-btn[data-skin="storm"]').disabled
      }));
      check('mastery lab reaches level 5 and unlocks Stormforged', maxed.level === '5 / 5' && !maxed.storm && /All five skins unlocked/.test(maxed.next), JSON.stringify(maxed));
      await page.evaluate(() => { document.getElementById('mastery-reset-btn').click(); });
      const resetM = await page.evaluate(() => ({
        level: document.getElementById('mastery-level').textContent,
        active: document.getElementById('mastery-active').textContent
      }));
      check('mastery lab resets to Standard', resetM.level === '1 / 5' && resetM.active === 'Standard', JSON.stringify(resetM));

      // Classroom lobby simulator
      await page.evaluate(() => {
        document.getElementById('lobby-code-input').value = 'ROOM7';
        document.getElementById('lobby-name-input').value = 'Ms Reed';
        document.getElementById('lobby-create-btn').click();
        document.getElementById('lobby-join-btn').click();
        document.getElementById('lobby-join-btn').click();
      });
      const created = await page.evaluate(() => ({
        room: document.getElementById('lobby-room-code').textContent,
        count: document.getElementById('lobby-player-count').textContent,
        link: document.getElementById('lobby-link').textContent,
        players: document.querySelectorAll('#lobby-players li').length,
        startDisabled: document.getElementById('lobby-start-btn').disabled,
        finishDisabled: document.getElementById('lobby-finish-btn').disabled
      }));
      check('lobby simulator creates room and joins classmates', created.room === 'ROOM7' && created.count === '3' && created.players === 3 && created.link === '?room=ROOM7' && !created.startDisabled && created.finishDisabled, JSON.stringify(created));
      await page.evaluate(() => { document.getElementById('lobby-start-btn').click(); });
      const started = await page.evaluate(() => ({
        seed: document.getElementById('lobby-seed').textContent,
        status: document.getElementById('lobby-status').textContent,
        startDisabled: document.getElementById('lobby-start-btn').disabled,
        finishDisabled: document.getElementById('lobby-finish-btn').disabled
      }));
      check('lobby simulator starts a seeded shared match', /^\d+$/.test(started.seed) && /Match started/.test(started.status) && started.startDisabled && !started.finishDisabled, JSON.stringify(started));
      await page.evaluate(() => { document.getElementById('lobby-finish-btn').click(); });
      const finished = await page.evaluate(() => ({
        rows: document.querySelectorAll('#lobby-standings li').length,
        first: (document.querySelector('#lobby-standings li') || {}).textContent || '',
        status: document.getElementById('lobby-status').textContent
      }));
      check('lobby simulator fills the class leaderboard', finished.rows === 3 && /#1 /.test(finished.first) && /Round finished/.test(finished.status), JSON.stringify(finished));
      await page.evaluate(() => { document.getElementById('lobby-reset-btn').click(); });
      const resetL = await page.evaluate(() => ({
        room: document.getElementById('lobby-room-code').textContent,
        count: document.getElementById('lobby-player-count').textContent,
        status: document.getElementById('lobby-status').textContent
      }));
      check('lobby simulator resets cleanly', resetL.room === '-' && resetL.count === '0' && /No room yet/.test(resetL.status), JSON.stringify(resetL));
      check('interactive labs have no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for ' + PAGE);
    process.exit(1);
  }
  console.log('\nPASS: ' + PAGE + ' six labs, mastery skin picker, classroom lobby simulator and responsive layout');
})().catch((e) => { console.error(e); process.exit(1); });
