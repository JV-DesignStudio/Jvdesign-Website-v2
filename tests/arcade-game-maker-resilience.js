#!/usr/bin/env node
/*
 * tests/arcade-game-maker-resilience.js , A3280
 *
 * Proves the maker still works when a school device is restrictive:
 *   - Web Storage blocked (no uncaught errors, Run still works),
 *   - WebGL unavailable (Phaser falls back to the Canvas renderer),
 *   - a 320px phone (no sideways scroll, a Run control is reachable),
 *   - refresh mid-edit (the previous project is restored).
 *
 * Run: node tests/arcade-game-maker-resilience.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const PORT = process.env.AGM_RESILIENCE_PORT ? Number(process.env.AGM_RESILIENCE_PORT) : 0;
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml',
  '.woff':'font/woff', '.woff2':'font/woff2', '.mp3':'audio/mpeg', '.wav':'audio/wav' };

let failures = 0;
function check(name, ok, detail) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!ok) failures++; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const IGNORE = /fonts\.googleapis|fonts\.gstatic|googletagmanager|google-analytics|ERR_(NAME|INTERNET|CONNECTION|BLOCKED)|Failed to load resource|net::ERR/i;
async function closeIntro(page) {
  await page.evaluate(() => { const io = document.getElementById('introOverlay'); if (io && io.classList.contains('show')) { if (typeof closeIntro === 'function') closeIntro(); else io.classList.remove('show'); } });
}

(async () => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    fs.readFile(path.join(ROOT, p), (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  await new Promise(r => server.listen(PORT, r));
  const BASE = `http://localhost:${server.address().port}/`;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });

  // 1. Storage blocked on a managed device.
  try {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
    });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(BASE + 'tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded' });
    await sleep(2500);
    const st = await page.evaluate(() => ({ run: !!document.getElementById('runGameBtn'), boot: typeof window.compileAndBootEngine }));
    check('storage blocked: maker renders and boots functions', st.run === true && st.boot === 'function', JSON.stringify(st));
    check('storage blocked: no uncaught page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  } catch (e) { check('storage blocked', false, e.message); }

  // 2. No WebGL, Phaser must fall back to Canvas.
  try {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.evaluateOnNewDocument(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { if (/webgl/i.test(type)) return null; return orig.call(this, type, ...rest); };
    });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(BASE + 'tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window._loadTemplate === 'function' && typeof window.compileAndBootEngine === 'function', { timeout: 20000 });
    await page.evaluate(() => { _loadTemplate('ocean_shooter'); });
    await sleep(1200); await closeIntro(page); await sleep(4000);
    const st = await page.evaluate(() => {
      const g = window._phaserGame;
      return { canvas: !!document.querySelector('#game-container canvas'),
        renderer: g && g.renderer ? (g.renderer.type === 1 ? 'CANVAS' : g.renderer.type === 2 ? 'WEBGL' : String(g.renderer.type)) : 'none',
        active: !!(g && g.scene && g.scene.getScenes(true).length) };
    });
    check('no WebGL: falls back to the Canvas renderer', st.canvas === true && st.active === true && st.renderer === 'CANVAS', JSON.stringify(st));
    check('no WebGL: no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  } catch (e) { check('no WebGL fallback', false, e.message); }

  // 3. Narrow 320px phone.
  try {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem('jv_arcade_visited', '1'); localStorage.setItem('jv_tutorial_done', '1'); } catch (e) {} });
    await page.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.goto(BASE + 'tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#runGameBtn', { timeout: 20000 });
    await sleep(1200);
    const st = await page.evaluate(() => {
      const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
        run: vis(document.getElementById('runGameBtn')), mobileRun: vis(document.getElementById('mobile-run-bar')) };
    });
    check('320px: no horizontal scroll', st.sw <= st.cw + 1, `scroll ${st.sw}/${st.cw}`);
    check('320px: a Run control is reachable', st.run === true || st.mobileRun === true, JSON.stringify(st));
    await ctx.close();
  } catch (e) { check('320px layout', false, e.message); }

  // 4. Refresh restores the project.
  try {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(BASE + 'tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.getPayload === 'function', { timeout: 20000 });
    await page.evaluate(() => {
      localStorage.setItem('jv_arcade_visited', '1');
      const g = document.getElementById('genreMode'); g.value = 'RUNNER'; if (typeof onGenreChange === 'function') onGenreChange();
      const t = document.getElementById('gameTitle'); if (t) { t.value = 'Resume Me'; t.dispatchEvent(new Event('input', { bubbles: true })); }
      if (typeof _agmSaveSet === 'function') { try { _agmSaveSet('jv_arcade_autosave', _buildSaveData()); } catch (e) {} }
    });
    await sleep(1200);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.getPayload === 'function', { timeout: 20000 });
    await sleep(2000);
    const st = await page.evaluate(() => ({ title: (document.getElementById('gameTitle') || {}).value || '', genre: (document.getElementById('genreMode') || {}).value || '' }));
    check('refresh restores the project title', /Resume Me/.test(st.title), JSON.stringify(st));
    check('refresh restores the genre', st.genre === 'RUNNER', st.genre);
    await ctx.close();
  } catch (e) { check('refresh resume', false, e.message); }

  await browser.close();
  server.close();
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nALL ARCADE GAME MAKER RESILIENCE CHECKS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
