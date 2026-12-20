#!/usr/bin/env node
// tests/engine-unity-http.js (A3932)
// Guards the Unity engine hub after the desktop track upgrade: the professional
// C# track starts at Episode 4, the Pong, 2D Platformer and Breakout lessons sit
// in a separate optional warm-ups section, the Godot 4 bridge panel renders and
// the page is clean at 390 and 1440 with no overflow or console errors.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/engine-unity.html';
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const mime = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon'
};
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing ' + u); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'engine-hubs.json'), 'utf8'));
  const unity = config.engines.find((e) => e.id === 'unity');
  const core = unity.sections.find((s) => s.id === 'first-steps');
  const warm = unity.sections.find((s) => s.id === 'workshops');
  const all = unity.sections.flatMap((s) => s.workshops);
  check('config: core C# track starts at Episode 4',
    core && core.workshops[0] === 'unity-top-down-shooter' && core.workshops.length === 5 &&
    core.workshops.includes('unity-3d-platformer') && core.workshops.includes('unity-action-rpg-workshop') &&
    core.workshops.includes('unity-ui-workshop') && core.workshops.includes('unity-multiplayer-workshop'));
  check('config: 2D arcade overlaps sit in optional warm-ups',
    warm && warm.workshops.length === 3 && warm.workshops.includes('unity-pong-workshop') &&
    warm.workshops.includes('unity-2d-platformer') && warm.workshops.includes('unity-breakout-workshop') &&
    /optional/i.test(warm.title + ' ' + warm.blurb) && !core.workshops.includes('unity-pong-workshop'));
  check('config: every Unity workshop appears once', new Set(all).size === all.length && all.length === 9 && all.includes('unity-studio'));

  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setBypassServiceWorker(true);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      await page.setViewport({ width, height: 950 });
      const resp = await page.goto(base + '/' + PAGE, { waitUntil: 'load', timeout: 30000 });
      const info = await page.evaluate(() => {
        const sections = [...document.querySelectorAll('[data-hub-section]')].map((sec) => ({
          id: sec.querySelector('h2') ? sec.querySelector('h2').textContent.trim() : '',
          cards: [...sec.querySelectorAll('.course-card')].map((a) => a.getAttribute('href'))
        }));
        const panel = document.getElementById('hub-panel-unity-godot-bridge');
        return {
          status: document.readyState,
          sections,
          cards: document.querySelectorAll('.course-card').length,
          panel: !!panel,
          panelRows: panel ? panel.querySelectorAll('.hub-panel-row').length : 0,
          panelText: panel ? panel.textContent.replace(/\s+/g, ' ').trim() : '',
          godotLink: panel ? !!panel.querySelector('a[href="engine-godot.html"]') : false,
          pathCards: document.querySelectorAll('.hub-path-card').length,
          nextLinks: document.querySelectorAll('.hub-path-next-link').length,
          checkpoint: document.querySelectorAll('[data-engine-check]').length,
          lumo: document.querySelectorAll('.hub-say--lumo').length,
          pip: document.querySelectorAll('.hub-say--pip').length,
          dashes: (document.body.innerText.match(/[\u2013\u2014]/g) || []).length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      check('status 200 @' + width, !!resp && resp.status() === 200, String(resp && resp.status()));
      check('core C# section leads at Episode 4 @' + width,
        info.sections.some((s) => /professional C# track/i.test(s.id) && s.cards[0] === 'unity-top-down-shooter.html' && s.cards.length === 5));
      check('optional warm-ups section carries Start Here and the 2D arcade pages @' + width,
        info.sections.some((s) => /Optional 2D arcade warm-ups/i.test(s.id) &&
          s.cards.includes('unity-pong-workshop.html') && s.cards.includes('unity-2d-platformer.html') &&
          s.cards.includes('unity-breakout-workshop.html')));
      check('Godot 4 bridge panel renders @' + width,
        info.panel && info.panelRows >= 6 && /Godot 4 bridge notes/.test(info.panelText) &&
        /MonoBehaviour/.test(info.panelText) && /Scene tree/i.test(info.panelText) && info.godotLink);
      check('three coached steps and two next links @' + width, info.pathCards === 3 && info.nextLinks === 2);
      check('checkpoint, Lumo and Pip render @' + width, info.checkpoint === 1 && info.lumo === 1 && info.pip === 1);
      check('no dashes @' + width, info.dashes === 0, String(info.dashes));
      check('no horizontal overflow @' + width, info.overflow <= 2, info.overflow + 'px');
      check('no page errors @' + width, errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? ('\n' + failures + ' FAILED') : '\nPASS: engine-unity page');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
