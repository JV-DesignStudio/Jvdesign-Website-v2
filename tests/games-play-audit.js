#!/usr/bin/env node
/*
 * tests/games-play-audit.js
 *
 * Runtime audit for every game in the JVDS Arcade line-up. Unlike games-qa
 * (static contract) and the per-game smoke files, this drives the real shared
 * Arcade shell for each title:
 *
 *   1. page loads with no uncaught JS errors
 *   2. the start control can be reached and clicked
 *   3. the shared pause (or the game's own pause) produces a visible paused
 *      state
 *   4. resuming clears that state
 *   5. the page has no horizontal overflow at 390px
 *
 * Run: node tests/games-play-audit.js
 * Exit 1 if any title fails a hard check.
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.avif': 'image/avif', '.gif': 'image/gif', '.wasm': 'application/wasm'
};

const registry = fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8');
const games = [...registry.matchAll(/\{\s*"id"\s*:\s*"([^"]+)"[\s\S]*?"file"\s*:\s*"([^"]+\.html)"/g)]
  .map(m => ({ id: m[1], file: m[2] }));
const quality = {};
const qBlock = registry.match(/window\.JVDS_GAME_QUALITY\s*=\s*\{([\s\S]*?)\}/);
if (qBlock) for (const m of qBlock[1].matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g)) quality[m[1]] = m[2];
const extras = fs.readFileSync(path.join(ROOT, 'games-extras.js'), 'utf8');
for (const m of extras.matchAll(/\{\s*"id"\s*:\s*"([^"]+)"[\s\S]*?"file"\s*:\s*"([^"]+\.html)"/g)) games.push({ id: m[1], file: m[2] });

/* How each game reaches its first playable moment. Two entries run in order. */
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
  'pips-bakery-empire': ['#startBtn'],
  'dungeon-delve': ['#restart', '#newRun'],
  'stack-attack': ['#startBtn'],
  'garden-defense': ['#startBtn'],
  'pip_star_connect': ['#next', '#reset'],
  'stardust-ruins': ['#playBtn'],
  'tower-drop': ['#startBtn'],
  'echo-fruit-catch': ['#startBtn'],
  'candy-kingdom': ['.choice', '#rollBtn']
};
const PAUSE_SELECTOR = '#gs-pause-btn:not([hidden]),#pauseBtn,#pause,#pause-btn,.hud-pause-btn,' +
  '[data-on="openPause"],#gs-pause-btn';

const results = [];
function record(r) { results.push(r); }

function serve() {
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
  return new Promise(resolve => server.listen(0, () => resolve(server)));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

function isRelevantError(line) {
  return !/fonts\.googleapis|fonts\.gstatic|googletagmanager|google-analytics|ERR_(NAME|INTERNET|CONNECTION|BLOCKED)|Failed to load resource/i.test(line);
}

async function pauseSignal(page) {
  return page.evaluate(() => {
    const visible = el => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && !el.classList.contains('hidden') && (el.offsetParent !== null || s.position === 'fixed');
    };
    // Any visible pause surface: known overlay containers and the shared resume
    // overlay. Buttons are handled separately so a "Pause" button does not
    // count as the overlay. (Scanning by class catches hidden templates.)
    const overlay = ['#pause-overlay', '#pauseOverlay', '#pauseScreen', '#pause-screen',
      '#citadel-pause-overlay', '#pauseMenu', '.pause-overlay', '.pause-screen', '.pause-menu', '.gs-resume']
      .some(sel => [...document.querySelectorAll(sel)].some(el =>
        visible(el) || (el.classList && el.classList.contains('show'))));
    const cls = document.documentElement.classList.contains('gs-paused');
    const pressed = [...document.querySelectorAll('#gs-pause-btn,#pauseBtn,#pause,#pause-btn,.hud-pause-btn')]
      .some(b => {
        const label = (b.getAttribute('aria-label') || '').toLowerCase();
        return b.getAttribute('aria-pressed') === 'true' ||
          /resume/i.test(b.textContent || '') || /resume/.test(label);
      });
    const bodyPaused = /\bpaused\b/i.test(document.body.innerText || '');
    const mode = document.body.dataset.mode || '';
    return { overlay, cls, pressed, bodyPaused, mode, any: overlay || cls || pressed };
  });
}

async function clickFirst(page, selectors) {
  for (const sel of selectors) {
    const ok = await page.evaluate(s => {
      const el = document.querySelector(s);
      if (!el) return false;
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    }, sel);
    if (ok) return sel;
  }
  return null;
}

/* Click whatever pause control the page actually exposes, preferring the shared
 * Arcade button (which delegates to the game). Falls back to the Arcade menu
 * item, which is the pause path for games that hide the floating bar. */
async function clickPauseControl(page) {
  return page.evaluate(() => {
    const visible = el => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetParent !== null || s.position === 'fixed');
    };
    const shared = document.getElementById('gs-pause-btn');
    if (shared && visible(shared)) { shared.click(); return 'shared'; }
    const own = [...document.querySelectorAll('#pauseBtn,#pause,#pause-btn,.hud-pause-btn,[data-on="openPause"]')].find(visible);
    if (own) { own.click(); return 'own'; }
    const menuItem = document.querySelector('#arcade-menu [data-arcade-action="pause"]');
    if (menuItem && !menuItem.hidden) { menuItem.click(); return 'menu'; }
    if (window.GameUI && typeof window.GameUI.togglePause === 'function') { window.GameUI.togglePause(); return 'api'; }
    return null;
  });
}

(async () => {
  const server = await serve();
  const port = server.address().port;
  const base = `http://localhost:${port}/games/`;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

  for (const game of games) {
    const label = quality[game.id] || 'BETA';
    const row = { id: game.id, file: game.file, label, checks: {}, errors: [] };
    const page = await browser.newPage();
    page.on('pageerror', e => { if (isRelevantError(e.message)) row.errors.push(e.message.slice(0, 160)); });
    page.on('console', m => { if (m.type() === 'error' && isRelevantError(m.text())) row.errors.push(m.text().slice(0, 160)); });
    await page.setViewport({ width: 1280, height: 900 });

    try {
      await page.goto(base + game.file, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await sleep(1800);
      row.checks.loads = true;

      // Sky High's splash auto-continues after 3.6s; skip it so the menu is
      // ready before the generic start clicks (its Play flow is menu -> FTUE -> chooser).
      if (game.id === 'sky-high-friends') {
        await page.evaluate(() => { try { if (typeof skipToMenu === 'function') skipToMenu(); } catch (e) {} });
        await sleep(600);
      }

      const steps = START[game.id] || [];
      let started = false;
      if (game.id === 'nibble-quest') {
        started = await page.evaluate(() => document.querySelectorAll('#grid .cell').length > 0);
      }
      if (game.id === 'cozy-cafe-match') {
        started = await page.evaluate(() => document.querySelectorAll('.tile,.cell,.gem').length > 0);
      }
      for (const sel of steps) {
        if (await clickFirst(page, [sel])) {
          started = true;
          await sleep(900);
        }
      }
      if (!started) {
        // Fallback: any visible Play/Start button.
        started = !!(await clickFirst(page, ['button[data-jvds-play]']));
        if (!started) {
          started = await page.evaluate(() => {
            const b = [...document.querySelectorAll('button,a,[role=button]')].find(el => {
              const s = getComputedStyle(el);
              return s.display !== 'none' && el.offsetParent !== null &&
                /^(start|play|begin|continue|let'?s play|new game|open casebook|start shift)\b/i.test((el.textContent || '').trim());
            });
            if (!b) return false; b.click(); return true;
          });
          if (started) await sleep(900);
        }
      }
      row.checks.starts = started;
      if (started) await sleep(700);

      const pauseControl = await page.evaluate(() => {
        const visible = el => {
          if (!el) return false;
          const s = getComputedStyle(el);
          return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetParent !== null || s.position === 'fixed');
        };
        if (visible(document.getElementById('gs-pause-btn'))) return 'shared';
        if ([...document.querySelectorAll('#pauseBtn,#pause,#pause-btn,.hud-pause-btn,[data-on="openPause"]')].some(visible)) return 'own';
        const menuItem = document.querySelector('#arcade-menu [data-arcade-action="pause"]');
        if (menuItem && !menuItem.hidden) return 'menu';
        if (window.GameUI && typeof window.GameUI.togglePause === 'function') return 'api';
        return null;
      });
      row.checks.hasPause = !!pauseControl;

      if (pauseControl) {
        const before = await pauseSignal(page);
        await clickPauseControl(page);
        await sleep(800);
        const paused = await pauseSignal(page);
        row.checks.pauses = paused.any || (paused.bodyPaused && !before.bodyPaused);

        // Resume: tap the resume overlay or the game's own Resume/Keep playing
        // button, else toggle the control again.
        const resumedVia = await page.evaluate(() => {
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
          const surfaces = [...document.querySelectorAll('[id*="pause" i],[class*="pause" i]')]
            .filter(el => el.tagName !== 'BUTTON' && vis(el));
          for (const s of surfaces) {
            const btn = [...s.querySelectorAll('button,[role="button"],a')].find(b => vis(b) &&
              /^\W*(resume|keep playing|continue)\b/i.test((b.textContent || '').trim()));
            if (btn) { btn.click(); return 'surface'; }
          }
          return null;
        });
        if (!resumedVia) await clickPauseControl(page);
        await sleep(700);
        const after = await pauseSignal(page);
        // Games that expose a body mode (Sky High) report it directly; the
        // rest fall back to the absence of any pause surface.
        row.checks.resumes = after.mode ? after.mode === 'playing' : !after.any;
      }
    } catch (e) {
      row.errors.push('audit: ' + String(e.message || e).slice(0, 160));
    }
    await page.close();

    // Mobile: load and check horizontal overflow only (playfield fit is covered
    // by tests/games-mobile-touch.js, which is much stricter).
    const mobile = await browser.newPage();
    const mobileErrors = [];
    mobile.on('pageerror', e => { if (isRelevantError(e.message)) mobileErrors.push(e.message.slice(0, 120)); });
    try {
      await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      await mobile.goto(base + game.file, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await sleep(900);
      row.checks.mobileNoOverflow = (await mobile.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 2;
      row.checks.mobileNoErrors = mobileErrors.length === 0;
    } catch (e) {
      row.checks.mobileNoOverflow = false;
      row.checks.mobileNoErrors = false;
      mobileErrors.push(String(e.message || e).slice(0, 120));
    }
    await mobile.close();
    row.errors.push(...mobileErrors);
    record(row);
    const hard = ['loads', 'mobileNoOverflow', 'mobileNoErrors'];
    if (label !== 'HIDDEN') hard.push('starts', 'hasPause', 'pauses', 'resumes');
    const failed = hard.filter(k => row.checks[k] === false);
    console.log(`${failed.length ? 'FAIL' : 'PASS'}  ${game.id.padEnd(18)} ${label.padEnd(10)} ` +
      Object.entries(row.checks).map(([k, v]) => `${k}=${v ? 'y' : 'n'}`).join(' ') +
      (row.errors.length ? '  ' + row.errors[0] : '') +
      (failed.length ? '  <- ' + failed.join(', ') : ''));
  }

  await browser.close();
  server.close();

  const failures = results.filter(r => {
    const hard = ['loads', 'mobileNoOverflow', 'mobileNoErrors'];
    if (r.label !== 'HIDDEN') hard.push('starts', 'hasPause', 'pauses', 'resumes');
    return hard.some(k => r.checks[k] === false);
  });
  console.log(`\nGames play audit: ${results.length} titles, ${failures.length} failing`);
  if (failures.length) {
    failures.forEach(f => console.log(`  [FAIL] ${f.id}: ${f.errors[0] || 'failed checks'}`));
    process.exitCode = 1;
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
