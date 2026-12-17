#!/usr/bin/env node
// Page tests for the Stormcrest Royale Advance guide hub and its five focused
// guide pages. Checks every page loads at 390 and 1440 with no overflow,
// duplicate ids or page errors, and that each guide owns its own sections.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const BASE = '/workshops/';
const PAGES = [
  'stormcrest-royale-advance.html',
  'stormcrest-royale-advance-code.html',
  'stormcrest-royale-advance-gameplay.html',
  'stormcrest-royale-advance-world.html',
  'stormcrest-royale-advance-online.html',
  'stormcrest-royale-advance-debug.html'
];
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
    for (const file of PAGES) {
      for (const width of [390, 1440]) {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.setRequestInterception(true);
        page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort());
        await page.setViewport({ width, height: 900 });
        const resp = await page.goto(base + BASE + file, { waitUntil: 'domcontentloaded', timeout: 30000 });
        const httpStatus = resp && resp.status() === 200 ? 200 : (await fetch(base + BASE + file)).status;
        await wait(300);
        const info = await page.evaluate(() => {
          const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
          const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
          return {
            title: document.title,
            h1: text(document.querySelector('h1')),
            guideNav: document.querySelectorAll('.adv-guide-nav a[aria-current="page"]').length,
            guideCards: [...document.querySelectorAll('.adv-guide-card')].map((el) => el.getAttribute('href') || ''),
            cards: document.querySelectorAll('.br-walk-card').length,
            headers: [...document.querySelectorAll('.br-walk-card h3')].map((el) => text(el)),
            snippets: document.querySelectorAll('.br-code-wrap code').length,
            inside: !!document.getElementById('inside-the-code'),
            debug: !!document.getElementById('debug-challenges'),
            dbg: document.querySelectorAll('.dbg-card').length,
            stuck: !!document.querySelector('.ws-stuck'),
            duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            script: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js'))
          };
        });
        const where = file + ' @' + width;
        check('status 200 ' + where, httpStatus === 200, String(httpStatus));
        check('title names Stormcrest ' + where, /Stormcrest/.test(info.title), info.title);
        check('shared guide navigation present ' + where, info.guideNav === 1 && info.h1.length > 3, info.h1);
        check('shared progress script loads ' + where, info.script);
        check('no duplicate ids ' + where, info.duplicateIds.length === 0, info.duplicateIds.join(','));
        check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');
        check('no page errors ' + where, errors.length === 0, errors.slice(0, 2).join(' | '));

        if (file.endsWith('advance.html')) {
          check('hub links five focused guides ' + where, info.guideCards.length === 5 && ['stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].every((h) => info.guideCards.includes(h)), info.guideCards.join(',')); 
          check('hub is not one giant content page ' + where, info.cards === 0 && info.dbg === 0);
        }
        if (file.includes('advance-code')) {
          check('code guide covers HUD, minimap, settings and sound ' + where, info.inside && info.cards >= 4 && info.snippets >= 4 && ['HUD construction (scripts/hud.gd)', 'Minimap drawing (scripts/minimap.gd)', 'Settings autoload (scripts/settings.gd)', 'Sound pool (scripts/sound.gd)'].every((h) => info.headers.includes(h)), info.headers.join(' | '));
        }
        if (file.includes('advance-gameplay')) {
          check('gameplay guide covers feel, tiers, headshots and accessibility ' + where, info.cards >= 11 && info.snippets >= 10 && ['Hit feedback and headshots', 'Weapon tiers, recoil, headshots and gun feel', 'Accessibility and controller tuning'].every((h) => info.headers.includes(h)), info.headers.join(' | '));
        }
        if (file.includes('advance-world')) {
          check('world guide covers rivals, world, loot and mastery ' + where, info.cards >= 10 && ['Smarter rivals', 'World pass: spread spawns, survival AI and the Crestfall DMR', 'Weapon mastery and skins'].every((h) => info.headers.includes(h)), info.headers.join(' | '));
        }
        if (file.includes('advance-online')) {
          check('online guide covers lobby, P2P, modes, scopes and training ' + where, info.cards >= 10 && ['Classroom lobby relay', 'Website-only lobby, PvP and respawns', 'Fixed scopes and ADS viewmodel', 'Target Range training area', 'Bot Lobby settings', 'Fair spawns'].every((h) => info.headers.includes(h)), info.headers.join(' | '));
        }
        if (file.includes('advance-debug')) {
          check('debug guide covers five challenges and the rescue kit ' + where, info.debug && info.dbg === 5 && info.stuck);
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest Royale advance guides');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest Royale advance hub and five responsive guide pages');
})().catch((e) => { console.error(e); process.exit(1); });
