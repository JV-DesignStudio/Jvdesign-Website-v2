#!/usr/bin/env node
/*
 * tests/games-cross-browser.js
 *
 * Runs the Arcade line-up outside Chromium. Edge is the school browser and is
 * treated as required when installed; Firefox is used when a binary is found.
 * Safari cannot be automated on Windows, so it is reported as skipped.
 *
 * For every published game: load without JS errors, no horizontal overflow at
 * 390px, reach a start control, pause, and resume. This is deliberately lighter
 * than tests/games-play-audit.js (which stays the full Chromium lifecycle gate).
 *
 * Run: node tests/games-cross-browser.js
 *      node tests/games-cross-browser.js --browser=edge
 * Exit 1 on failures. Exits 0 with a SKIP line when no other browser exists.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.avif': 'image/avif', '.gif': 'image/gif', '.wasm': 'application/wasm'
};
const ONLY = (process.argv.find(a => a.startsWith('--browser=')) || '').split('=')[1];

const START = {
  'rustfall': ['#play-btn', '#start-btn', '.biome-card', '#coach-ok'],
  'echo-flight': ['#startBtn'],
  'nova-siege': ['#startBtn'],
  'arcane-citadel': ['[data-on="startQuickNight"]', '.spell-choice'],
  'tower-defence': ['#btn-new'],
  'ember-smash': ['#playBtn'],
  'gem-match': ['#btnStart'],
  'highway-dodge': ['#playBtn'],
  'sky-high-friends': ['#play-btn', '#ftue-go', '#mod-skip-btn'],
  'critter-whack': ['#startBtn'],
  'crossy-crew': ['#playBtn'],
  'lumo-hive': ['#playBtn'],
  'lumo-firefly': ['#start'],
  'stardust-snake': ['#playBtn'],
  'pips-cozy-cove': ['#modalPrimary'],
  'call-of-cards': ['#btnPlayNow', '.mode-btn.mode-ai'],
  'echo-casebook': ['#playBtn'],
  'pips-bakery-empire': ['#startBtn']
};

function loadGames() {
  const registry = fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8');
  const games = [...registry.matchAll(/\{\s*"id"\s*:\s*"([^"]+)"[\s\S]*?"file"\s*:\s*"([^"]+\.html)"/g)]
    .map(m => ({ id: m[1], file: m[2] }));
  const quality = {};
  const q = registry.match(/window\.JVDS_GAME_QUALITY\s*=\s*\{([\s\S]*?)\}/);
  if (q) for (const m of q[1].matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g)) quality[m[1]] = m[2];
  const only = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1];
  return games.filter(g => quality[g.id] !== 'HIDDEN' && (!only || g.id === only)).map(g => ({ ...g, quality: quality[g.id] || 'BETA' }));
}

function firstExisting(list) {
  for (const p of list) { try { if (p && fs.existsSync(p)) return p; } catch (e) {} }
  return null;
}
function findEdge() {
  return firstExisting([
    process.env.EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/microsoft-edge', '/opt/microsoft/msedge/msedge',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
  ]);
}
function findFirefox() {
  const direct = firstExisting([
    process.env.FIREFOX_PATH, process.env.PUPPETEER_FIREFOX_PATH,
    'C:/Program Files/Mozilla Firefox/firefox.exe',
    'C:/Program Files (x86)/Mozilla Firefox/firefox.exe',
    '/usr/bin/firefox', '/usr/lib/firefox/firefox', '/snap/bin/firefox',
    '/Applications/Firefox.app/Contents/MacOS/firefox'
  ]);
  if (direct) return direct;
  const cache = path.join(os.homedir(), '.cache', 'puppeteer', 'firefox');
  try {
    for (const dir of fs.readdirSync(cache)) {
      const hit = firstExisting([
        path.join(cache, dir, 'firefox', 'firefox.exe'),
        path.join(cache, dir, 'firefox', 'firefox'),
        path.join(cache, dir, 'firefox', 'Firefox.app', 'Contents', 'MacOS', 'firefox')
      ]);
      if (hit) return hit;
    }
  } catch (e) {}
  return null;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const relevant = line => !/fonts\.googleapis|fonts\.gstatic|googletagmanager|google-analytics|ERR_(NAME|INTERNET|CONNECTION|BLOCKED)|Failed to load resource/i.test(line);

async function clickSteps(page, selectors) {
  let clicked = false;
  for (const sel of selectors) {
    const ok = await page.evaluate(s => {
      const el = document.querySelector(s);
      if (!el) return false;
      el.click();
      return true;
    }, sel);
    if (ok) { clicked = true; await sleep(1000); }
  }
  return clicked;
}

async function clickPause(page) {
  return page.evaluate(() => {
    const vis = el => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetParent !== null || s.position === 'fixed');
    };
    const shared = document.getElementById('gs-pause-btn');
    if (shared && vis(shared)) { shared.click(); return 'shared'; }
    const own = [...document.querySelectorAll('#pauseBtn,#pause,#pause-btn,.hud-pause-btn,[data-on="openPause"]')].find(vis);
    if (own) { own.click(); return 'own'; }
    const menu = document.querySelector('#arcade-menu [data-arcade-action="pause"]');
    if (menu && !menu.hidden) { menu.click(); return 'menu'; }
    if (window.GameUI && typeof window.GameUI.togglePause === 'function') { window.GameUI.togglePause(); return 'api'; }
    return null;
  });
}

async function pauseSignal(page) {
  return page.evaluate(() => {
    const vis = el => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && !el.classList.contains('hidden') && (el.offsetParent !== null || s.position === 'fixed');
    };
    const overlay = ['#pause-overlay', '#pauseOverlay', '#pauseScreen', '#pause-screen',
      '#citadel-pause-overlay', '.pause-overlay', '.pause-screen', '.gs-resume']
      .some(sel => [...document.querySelectorAll(sel)].some(el => vis(el) || (el.classList && el.classList.contains('show'))));
    const cls = document.documentElement.classList.contains('gs-paused');
    const pressed = [...document.querySelectorAll('#gs-pause-btn,#pauseBtn,#pause,#pause-btn,.hud-pause-btn')]
      .some(b => {
        const label = (b.getAttribute('aria-label') || '').toLowerCase();
        return b.getAttribute('aria-pressed') === 'true' || /resume/i.test(b.textContent || '') || /resume/.test(label);
      });
    const bodyPaused = /\bpaused\b/i.test(document.body.innerText || '');
    return { any: overlay || cls || pressed, bodyPaused };
  });
}

async function resume(page) {
  const via = await page.evaluate(() => {
    const vis = el => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetParent !== null || s.position === 'fixed');
    };
    const r = document.querySelector('.gs-resume');
    if (r && vis(r)) { r.click(); return 'overlay'; }
    const known = [...document.querySelectorAll(
      '[data-on="closePause"],[data-on="resumeFromPause"],[data-on="HG.resumeFromPause"],' +
      '.pause-resume,#citadel-resume,#pauseResume,#pauseResumeBtn,#pause-resume,#resumeBtn'
    )].find(vis);
    if (known) { known.click(); return 'known'; }
    const surfaces = [...document.querySelectorAll('[id*="pause" i],[class*="pause" i]')].filter(el => el.tagName !== 'BUTTON' && vis(el));
    for (const s of surfaces) {
      const b = [...s.querySelectorAll('button,[role="button"],a')].find(x => vis(x) && /^\W*(resume|keep playing|continue)\b/i.test((x.textContent || '').trim()));
      if (b) { b.click(); return 'surface'; }
    }
    return null;
  });
  if (!via) await clickPause(page);
  await sleep(600);
}

async function launch(kind, exe) {
  if (kind === 'edge') {
    return puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--no-sandbox'] });
  }
  try {
    return await puppeteer.launch({ browser: 'firefox', executablePath: exe, headless: true });
  } catch (e) {
    return puppeteer.launch({ product: 'firefox', executablePath: exe, headless: true });
  }
}

(async () => {
  const engines = [];
  const edge = findEdge();
  const firefox = findFirefox();
  if (edge && (!ONLY || ONLY === 'edge')) engines.push({ name: 'Edge', kind: 'edge', exe: edge });
  if (firefox && (!ONLY || ONLY === 'firefox')) engines.push({ name: 'Firefox', kind: 'firefox', exe: firefox });
  if (!engines.length) {
    console.log('SKIP games cross-browser: no non-Chromium browser found (set EDGE_PATH or FIREFOX_PATH).');
    return;
  }
  console.log(`Safari: skipped (cannot be automated on this OS). Browsers: ${engines.map(e => e.name).join(', ')}`);

  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const target = path.join(ROOT, p);
    if (!target.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(target, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const games = loadGames();
  let failures = 0;
  let checks = 0;

  for (const engine of engines) {
    let browser;
    try { browser = await launch(engine.kind, engine.exe); }
    catch (e) { console.log(`SKIP ${engine.name}: ${String(e.message || e).split('\n')[0]}`); continue; }
    console.log(`\n- ${engine.name} -`);
    for (const game of games) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => { if (relevant(e.message)) errors.push(e.message.slice(0, 120)); });
      page.on('console', m => { if (m.type() === 'error' && relevant(m.text())) errors.push(m.text().slice(0, 120)); });
      let label = 'PASS', detail = '';
      try {
        await page.setViewport({ width: 390, height: 844 });
        await page.goto(`http://localhost:${port}/games/${game.file}`, { waitUntil: 'load', timeout: 30000 });
        await sleep(900);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const started = await clickSteps(page, START[game.id] || []);
        await sleep(700);
        const before = await pauseSignal(page);
        const control = await clickPause(page);
        await sleep(700);
        let paused = await pauseSignal(page);
        if (!(paused.any || (paused.bodyPaused && !before.bodyPaused))) {
          // Some titles finish their intro a beat after the start click. Retry
          // once before calling the pause broken.
          await sleep(700);
          await clickPause(page);
          await sleep(800);
          paused = await pauseSignal(page);
        }
        const pauseWorked = paused.any || (paused.bodyPaused && !before.bodyPaused);
        if (control) await resume(page);
        await sleep(500);
        const after = await pauseSignal(page);
        const resumed = !after.any || after.bodyPaused === false;
        checks++;
        if (!started) { label = 'WARN'; detail += ' no start control;'; }
        if (!control) { label = 'FAIL'; detail += ' no pause control;'; }
        else if (!pauseWorked) { label = 'FAIL'; detail += ' pause did not engage;'; }
        else if (!resumed) { label = 'FAIL'; detail += ' resume did not clear;'; }
        if (overflow > 2) { label = 'FAIL'; detail += ` overflowX=${overflow};`; }
        if (errors.length) { label = 'FAIL'; detail += ' errors=' + errors[0]; }
        if (label === 'FAIL') failures++;
      } catch (e) {
        label = 'FAIL'; failures++;
        detail = ' ' + String(e.message || e).slice(0, 120);
      }
      console.log(`  ${label.padEnd(4)} ${game.id.padEnd(18)}${detail}`);
      await page.close();
      await context.close();
    }
    await browser.close();
  }

  server.close();
  console.log(`\nGames cross-browser: ${engines.length} browser(s), ${checks} lifecycle check(s), ${failures} failure(s)`);
  if (failures) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
