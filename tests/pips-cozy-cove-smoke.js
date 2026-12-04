#!/usr/bin/env node
/*
 * tests/pips-cozy-cove-smoke.js
 *
 * Pip's Cozy Cove is a calm fishing game: flick up to cast, wait for the
 * bobber to dip, then reel with care. This runs it in a real browser at phone
 * and desktop sizes and checks the fixes from A3233:
 *   - the 900x1100 scene keeps its aspect ratio (uniform scale, no stretching)
 *   - Space can cast and reel (keyboard reachability)
 *   - a caught fish is saved on the device
 *   - finishing a level reports the real best/XP/plays to the Arcade save
 *
 * Run: node tests/pips-cozy-cove-smoke.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg'
};

let failures = 0;
const ok = (name, cond, detail) => {
  console.log((cond ? '  [PASS] ' : '  [FAIL] ') + name + (detail ? ' - ' + detail : ''));
  if (!cond) failures++;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  let file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(path.resolve(ROOT)) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  if (fs.statSync(file).isDirectory()) {
    const idx = path.join(file, 'index.html');
    if (fs.existsSync(idx)) file = idx; else { res.writeHead(404); return res.end(); }
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).on('error', () => { try { res.end(); } catch (e) {} }).pipe(res);
});

const keepError = e => !/Failed to load resource|google|gtag|analytics|ERR_(NAME|INTERNET|CONNECTION|BLOCKED)/i.test(e);

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });

  try {
    for (const vp of [
      { name: '390px', width: 390, height: 844, isMobile: true, hasTouch: true },
      { name: '1440px', width: 1440, height: 900, isMobile: false, hasTouch: false },
      { name: '844x390 landscape', width: 844, height: 390, isMobile: true, hasTouch: true }
    ]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push('console:' + m.text()); });
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
      await page.goto(`http://127.0.0.1:${port}/games/pips-cozy-cove.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction(() => window.__coveView && window.__coveView.s > 0, { timeout: 10000 });
      await sleep(250);

      const start = await page.evaluate(() => ({
        shown: document.getElementById('modal').classList.contains('show'),
        role: document.getElementById('modal').getAttribute('role'),
        canvasTab: document.getElementById('game').tabIndex,
        view: window.__coveView
      }));
      ok(vp.name + ': opens on a labelled dialog', start.shown && start.role === 'dialog');
      ok(vp.name + ': canvas is keyboard focusable', start.canvasTab === 0);

      const fit = await page.evaluate(() => {
        const m = document.getElementById('modal');
        const card = m.querySelector('.modal-card');
        const btn = document.getElementById('modalPrimary');
        const cr = card.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        return {
          overflowY: getComputedStyle(m).overflowY,
          scrollable: m.scrollHeight > m.clientHeight + 1,
          clipped: cr.top < -1 || cr.bottom > innerHeight + 1,
          btnVisible: br.top >= 0 && br.bottom <= innerHeight + 1
        };
      });
      ok(vp.name + ': start dialog fits or scrolls', !fit.clipped || (fit.overflowY !== 'hidden' && fit.scrollable), JSON.stringify(fit));
      if (!fit.btnVisible) {
        await page.evaluate(() => { const m = document.getElementById('modal'); m.scrollTop = m.scrollHeight; });
        await sleep(120);
      }
      ok(vp.name + ': start button is reachable', fit.btnVisible || await page.evaluate(() => {
        const r = document.getElementById('modalPrimary').getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight + 1;
      }));

      const v = start.view;
      const want = Math.min(v.cw / 900, v.ch / 1100);
      ok(vp.name + ': canvas keeps the 900:1100 aspect (uniform scale)',
        Math.abs(v.s - want) < 0.002,
        JSON.stringify({ s: +v.s.toFixed(3), fit: +want.toFixed(3), cw: Math.round(v.cw), ch: Math.round(v.ch) }));

      await page.evaluate(() => document.getElementById('modalPrimary').click());
      await sleep(250);
      ok(vp.name + ': starts in the idle fishing state', await page.evaluate(() => playing === true && st === 'idle'));

      await sleep(800);
      const resizes = await page.evaluate(() => window.__coveResizeCount || 0);
      ok(vp.name + ': canvas is not reallocated every frame', resizes > 0 && resizes <= 10, 'resizes=' + resizes);

      await page.evaluate(() => document.getElementById('game').focus());
      await page.keyboard.press('Space');
      await sleep(200);
      ok(vp.name + ': Space casts the line', await page.evaluate(() => ['flying', 'waiting', 'nibble', 'bite', 'reeling'].includes(st)));

      let bite = false;
      for (let i = 0; i < 100; i++) {
        const s = await page.evaluate(() => st);
        if (s === 'bite' || s === 'reeling') { bite = true; break; }
        if (s === 'idle') break;
        await sleep(200);
      }
      ok(vp.name + ': a cast hooks a fish', bite);

      if (bite) {
        await page.evaluate(() => {
          window.__reel = setInterval(() => {
            try {
              if (st === 'bite' || st === 'reeling') handleReel();
              else clearInterval(window.__reel);
            } catch (e) {}
          }, 260);
        });
        let caught = false;
        for (let i = 0; i < 120; i++) {
          const s = await page.evaluate(() => st);
          if (s === 'catchReveal') { caught = true; break; }
          if (s === 'done' || s === 'idle') break;
          await sleep(200);
        }
        await page.evaluate(() => { try { clearInterval(window.__reel); } catch (e) {} });
        ok(vp.name + ': reeling lands a catch', caught);
        await sleep(3300);
      }

      const saved = await page.evaluate(() => ({
        priv: JSON.parse(localStorage.getItem('pips_cozy_cove_v2') || 'null'),
        total: sv.total
      }));
      ok(vp.name + ': the catch is saved on the device', !!(saved.priv && saved.priv.total >= 1), JSON.stringify({ total: saved.total }));

      const integrated = await page.evaluate(() => {
        score = Math.max(score, 321);
        caught = cfg().target;
        sv.total = Math.max(sv.total || 0, 7);
        levelComplete();
        return {
          gs: JSON.parse(localStorage.getItem('jvds_game_pips-cozy-cove') || 'null'),
          best: sv.best
        };
      });
      ok(vp.name + ': level finish reports the real best to the Arcade',
        !!(integrated.gs && integrated.gs.highScore >= 321),
        integrated.gs ? 'highScore=' + integrated.gs.highScore : 'missing save');
      ok(vp.name + ': level finish adds XP and a play',
        !!(integrated.gs && integrated.gs.xp > 0 && integrated.gs.gamesPlayed >= 1),
        integrated.gs ? JSON.stringify({ xp: integrated.gs.xp, plays: integrated.gs.gamesPlayed }) : 'missing save');

      ok(vp.name + ': no sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const realErrors = errors.filter(keepError);
      ok(vp.name + ': no page errors', realErrors.length === 0, realErrors.slice(0, 2).join(' | '));
      await page.close();
    }

    const registry = fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8');
    const block = (registry.match(/"id": "pips-cozy-cove"[\s\S]*?\n  \},/) || [''])[0];
    ok('registry copy matches shipped features', !!block && !/aquarium|postcard|catch card|Gentle mode|album|decorations/i.test(block));
  } finally {
    await browser.close();
    server.close();
  }

  console.log(failures ? `\n${failures} FAILED` : "\nPip's Cozy Cove: all checks passed");
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('harness error', e); process.exit(1); });
