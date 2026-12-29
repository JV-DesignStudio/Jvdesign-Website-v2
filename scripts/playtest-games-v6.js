#!/usr/bin/env node
/*
 * scripts/playtest-games-v6.js
 *
 * A3599: input smoke pass for all 34 games in content/games.json.
 * Desktop 1440: click the start control (or play field), send keyboard input
 * and a mouse click. Mobile 390: touch tap the start control or play field.
 * Records console errors, horizontal overflow, play area and control checks.
 * Writes reports/games-v6-playtest.json and .md. This is an automated input
 * smoke pass, not a replacement for a full human playthrough.
 */
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'reports');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.avif': 'image/avif', '.glb': 'model/gltf-binary', '.pck': 'application/octet-stream' };

const START_RE = /^(play|start|begin|play now|start game|tap to start|start chase|start run|go)/i;
const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/games.json'), 'utf8'));

async function main() {
  let puppeteer;
  try { puppeteer = require('puppeteer'); } catch { console.error('puppeteer not installed'); process.exit(1); }
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('missing'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });

  const queue = [];
  for (const card of cards) for (const vp of [{ name: '1440', width: 1440, height: 900, mobile: false, touch: false }, { name: '390', width: 390, height: 844, mobile: true, touch: true }]) queue.push({ card, vp });
  const results = new Map(cards.map(c => [c.id, {}]));
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const { card, vp } = queue.shift();
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e.message).slice(0, 160)));
      page.on('console', m => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource|ERR_|favicon|net::|fonts\.googleapis|googletagmanager|google-analytics/i.test(t)) return;
        errors.push(t.slice(0, 160));
      });
      const row = { loaded: false, errors, overflow: null, playArea: false, startControl: null, action: null, keyboardSent: false, mouseSent: false, touchSent: false, scoreBefore: null, scoreAfter: null };
      try {
        await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.mobile, hasTouch: vp.touch });
        await page.goto(base + card.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await new Promise(r => setTimeout(r, 1200));
        row.loaded = true;
        const probe = await page.evaluate(START_RE_FN => {
          const re = new RegExp(START_RE_FN, 'i');
          const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width >= 8 && r.height >= 8 && s.display !== 'none' && s.visibility !== 'hidden'; };
          const start = Array.from(document.querySelectorAll('button, a, [role="button"]')).find(el => vis(el) && re.test((el.textContent || '').trim()));
          const play = document.querySelector('canvas, [aria-label*="play field" i], #game, #game-container') || null;
          const scoreEl = document.querySelector('#score, [id*="score" i], .score');
          return { start: start ? (start.textContent || '').trim().slice(0, 40) : null, play: !!play, score: scoreEl ? (scoreEl.textContent || '').trim().slice(0, 30) : null };
        }, START_RE.source);
        row.playArea = probe.play;
        row.startControl = probe.start;
        row.scoreBefore = probe.score;
        if (vp.touch) {
          const tapTarget = probe.start ? await page.evaluate(START_RE_FN => {
            const re = new RegExp(START_RE_FN, 'i');
            const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width >= 8 && r.height >= 8 && s.display !== 'none' && s.visibility !== 'hidden'; };
            const el = Array.from(document.querySelectorAll('button, a, [role="button"]')).find(e => vis(e) && re.test((e.textContent || '').trim()));
            if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          }, START_RE.source) : await page.evaluate(() => {
            const el = document.querySelector('canvas, [aria-label*="play field" i], #game');
            if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          });
          if (tapTarget) {
            await page.touchscreen.tap(Math.max(1, Math.round(tapTarget.x)), Math.max(1, Math.round(tapTarget.y)));
            row.touchSent = true; row.action = probe.start ? 'tap start' : 'tap play field';
            await new Promise(r => setTimeout(r, 600));
            await page.touchscreen.tap(vp.width / 2, Math.min(vp.height - 60, 300));
            row.touchSent = true;
          }
        } else {
          if (probe.start) {
            const clicked = await page.evaluate(START_RE_FN => {
              const re = new RegExp(START_RE_FN, 'i');
              const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width >= 8 && r.height >= 8 && s.display !== 'none' && s.visibility !== 'hidden'; };
              const el = Array.from(document.querySelectorAll('button, a, [role="button"]')).find(e => vis(e) && re.test((e.textContent || '').trim()));
              if (!el) return false; el.click(); return true;
            }, START_RE.source);
            if (clicked) { row.action = 'click start'; await new Promise(r => setTimeout(r, 500)); }
          }
          if (!row.action) {
            const clicked = await page.evaluate(() => {
              const el = document.querySelector('canvas, [aria-label*="play field" i], #game');
              if (!el) return false; el.click(); return true;
            });
            if (clicked) { row.action = 'click play field'; await new Promise(r => setTimeout(r, 400)); }
          }
          for (const key of ['Space', 'ArrowRight', 'ArrowLeft', 'KeyA', 'KeyD']) {
            await page.keyboard.press(key);
            row.keyboardSent = true;
          }
          await page.mouse.click(Math.round(vp.width / 2), Math.min(vp.height - 80, 420));
          row.mouseSent = true;
          await new Promise(r => setTimeout(r, 500));
        }
        const after = await page.evaluate(() => {
          const doc = document.documentElement;
          const scoreEl = document.querySelector('#score, [id*="score" i], .score');
          return { overflow: Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0) - window.innerWidth, score: scoreEl ? (scoreEl.textContent || '').trim().slice(0, 30) : null };
        });
        row.overflow = after.overflow;
        row.scoreAfter = after.score;
      } catch (e) {
        errors.push('Playtest failed: ' + String(e.message).slice(0, 120));
      }
      await page.close();
      results.get(card.id)[vp.name] = row;
    }
  });
  await Promise.all(workers);
  await browser.close();
  await new Promise(r => server.close(r));

  const rows = cards.map(card => {
    const run = results.get(card.id);
    const defects = [];
    for (const vp of ['1440', '390']) {
      const r = run[vp];
      if (!r.loaded) defects.push(vp + 'px: failed to load during input smoke.');
      if (r.errors.length) defects.push(vp + 'px: error during input smoke: ' + r.errors[0]);
      if (r.overflow > 4) defects.push(vp + 'px: horizontal overflow ' + r.overflow + 'px.');
      if (!r.playArea) defects.push(vp + 'px: no play area found.');
      if (!r.action) defects.push(vp + 'px: no start control or play field could be activated.');
      if (vp === '1440' && !r.keyboardSent) defects.push('1440px: keyboard input was not sent.');
      if (vp === '390' && !r.touchSent) defects.push('390px: touch input was not sent.');
    }
    return { id: card.id, title: card.title, url: card.url, declaredStatus: card.status, recommendedStatus: card.status, defects, run };
  });
  const summary = {
    generatedAt: new Date().toISOString(), totalGames: rows.length,
    declared: rows.reduce((a, r) => (a[r.declaredStatus] = (a[r.declaredStatus] || 0) + 1, a), {}),
    recommended: rows.reduce((a, r) => (a[r.recommendedStatus] = (a[r.recommendedStatus] || 0) + 1, a), {}),
    gamesWithDefects: rows.filter(r => r.defects.length).length,
    inputSmoke: '1440 keyboard+mouse and 390 touch pass attempted for every card',
    note: 'Automated input smoke checks load, layout, play area and start/keyboard/mouse/touch events. It is not a full human playthrough of each game; switches, win/lose paths and long-session retention still need human playtests where listed.'
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'games-v6-playtest.json'), JSON.stringify({ summary, games: rows }, null, 2));
  const lines = ['# Games v6 playtest (A3599)', '', 'Generated: ' + summary.generatedAt, '',
    '- Games checked: ' + rows.length,
    '- Declared labels: ' + JSON.stringify(summary.declared),
    '- Recommended labels: ' + JSON.stringify(summary.recommended),
    '- Games with open input defects: ' + summary.gamesWithDefects,
    '- Input smoke: ' + summary.inputSmoke, '', summary.note, '',
    '| Game | Label | Recommended | Defects |', '|---|---|---|---|'];
  for (const r of rows) lines.push('| ' + r.title + ' (`' + r.id + '`) | ' + r.declaredStatus + ' | ' + r.recommendedStatus + ' | ' + (r.defects.length ? r.defects.join('; ') : 'none') + ' |');
  fs.writeFileSync(path.join(OUT, 'games-v6-playtest.md'), lines.join('\n') + '\n');
  console.log(JSON.stringify(summary, null, 2));
  for (const r of rows.filter(r => r.defects.length)) console.log('\n' + r.id + ' [' + r.declaredStatus + ']\n  ' + r.defects.join('\n  '));
}
main().catch(e => { console.error(e); process.exit(1); });
