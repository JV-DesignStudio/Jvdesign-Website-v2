/* Game Planner (tools/quest-board.html) page check.

   tools/quest-board.html is generated from tools/project-tracker.html, so it is
   never edited by hand. This test keeps the generated planner serving correctly
   at 390 and 1440 and proves quick capture still writes a quest.

   Run: node tests/quest-board-http.js
*/
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail = '') { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!ok) failures++; }
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const R = path.normalize(root);
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  server.listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage(), errors = [];
      if (page.setBypassServiceWorker) await page.setBypassServiceWorker(true);
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && !/ERR_NETWORK|Failed to load resource|ERR_ABORTED|ERR_FILE|ERR_FAILED/.test(m.text())) errors.push(m.text().slice(0, 80)); });
      await page.setRequestInterception(true);
      page.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
      await page.setViewport(vp);
      const res = await page.goto(base + '/tools/quest-board.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise(r => setTimeout(r, 500));
      const d = await page.evaluate(() => ({
        title: document.title,
        h1: document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : '',
        newQuest: !!document.getElementById('newQuest'),
        quickForm: !!document.getElementById('quickForm'),
        board: !!document.getElementById('board'),
        search: !!document.getElementById('searchInput'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check(vp.width + ' page returns 200', res && res.status() === 200, res ? String(res.status()) : 'no response');
      check(vp.width + ' has a title', /Game Planner|Quest/i.test(d.title), d.title);
      check(vp.width + ' heading is Game Planner', /Game Planner/i.test(d.h1), d.h1);
      check(vp.width + ' core controls present', d.newQuest && d.quickForm && d.board && d.search);
      check(vp.width + ' no horizontal overflow', d.overflow <= 2, 'overflow=' + d.overflow);

      const title = 'Bitmap check ' + vp.width;
      await page.type('#quickTitle', title);
      await page.evaluate(() => document.getElementById('quickForm').requestSubmit());
      await new Promise(r => setTimeout(r, 400));
      const saved = await page.evaluate(t => {
        const inBoard = document.body.innerText.includes(t);
        const inStore = Object.keys(localStorage).some(k => /quest|tracker|rpg/i.test(k) && (localStorage.getItem(k) || '').includes(t));
        return inBoard || inStore;
      }, title);
      check(vp.width + ' quick capture saves a quest', saved);
      check(vp.width + ' no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // Onboarding: starter templates, tool links, Today check-off, saved/print/help, deep link and the Ember tour.
    const fresh = async (url) => {
      const p = await browser.newPage();
      const errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.setRequestInterception(true);
      p.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
      await p.setViewport({ width: 390, height: 844 });
      await p.goto(base + '/tools/quest-board.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await p.evaluate(() => localStorage.clear());
      await p.goto(base + (url || '/tools/quest-board.html'), { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise(r => setTimeout(r, 600));
      return { p, errs };
    };

    const a = await fresh();
    const empty = await a.p.evaluate(() => ({
      starter: !!document.querySelector('.starter'),
      templates: document.querySelectorAll('[data-template]').length,
      ember: !!document.querySelector('.starter-ember'),
    }));
    check('empty board offers starter templates with Ember', empty.starter && empty.templates >= 3 && empty.ember, JSON.stringify(empty));

    await a.p.evaluate(() => document.querySelector('[data-template="first-game"]').click());
    await new Promise(r => setTimeout(r, 300));
    const applied = await a.p.evaluate(() => {
      const cards = (JSON.parse(localStorage.getItem('qb-data-v1') || '{}').cards) || [];
      return { cards: cards.length, links: document.querySelectorAll('#board .quest-link').length, allLinked: cards.every(c => 'link' in c) };
    });
    check('first-game template seeds 6 steps', applied.cards === 6, 'n=' + applied.cards);
    check('template steps link to tools', applied.links === 6 && applied.allLinked, 'links=' + applied.links);

    await a.p.evaluate(() => document.querySelector('.tab[data-view="today"]').click());
    await new Promise(r => setTimeout(r, 250));
    const today = await a.p.evaluate(() => ({ hero: !!document.querySelector('#view-today .today-hero'), items: document.querySelectorAll('#view-today .quest').length }));
    check('Today view shows the next steps', today.hero && today.items > 0, JSON.stringify(today));

    await a.p.evaluate(() => document.querySelector('#view-today [data-finish]').click());
    await new Promise(r => setTimeout(r, 300));
    const fin = await a.p.evaluate(() => ({
      done: ((JSON.parse(localStorage.getItem('qb-data-v1') || '{}').cards) || []).filter(c => c.colId === 'done').length,
      xp: (JSON.parse(localStorage.getItem('qb-rpg-v1') || '{}').xp) || 0,
    }));
    check('Today check-off completes a step', fin.done >= 1, JSON.stringify(fin));
    check('completing a step awards XP', fin.xp > 0, 'xp=' + fin.xp);

    const ui = await a.p.evaluate(() => ({ saved: !!document.getElementById('savedLine'), print: !!document.getElementById('printBtn'), help: !!document.getElementById('tourBtn') }));
    check('saved indicator, print and help controls present', ui.saved && ui.print && ui.help, JSON.stringify(ui));

    await a.p.evaluate(() => document.getElementById('tourBtn').click());
    await new Promise(r => setTimeout(r, 300));
    const tour1 = await a.p.evaluate(() => {
      const next = document.getElementById('emberGuideNext');
      const r = next.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { open: document.getElementById('emberGuidePanel').classList.contains('open'), title: document.getElementById('emberGuideTitle').textContent, clickable: top === next || next.contains(top) };
    });
    check('Help opens the tour with a clickable card', tour1.open && tour1.clickable, JSON.stringify(tour1));
    await a.p.click('#emberGuideNext');
    await new Promise(r => setTimeout(r, 250));
    const tour2 = await a.p.evaluate(() => document.getElementById('emberGuideTitle').textContent);
    check('tour Next advances the step', tour2 && tour2 !== tour1.title, tour1.title + ' -> ' + tour2);
    await a.p.evaluate(() => document.getElementById('emberGuideSkip').click());
    check('onboarding page had no errors', a.errs.length === 0, a.errs.slice(0, 2).join(' | '));
    await a.p.close();

    const b = await fresh('/tools/quest-board.html?template=first-game');
    const deep = await b.p.evaluate(() => ({
      n: ((JSON.parse(localStorage.getItem('qb-data-v1') || '{}').cards) || []).length,
      view: (document.querySelector('.tab.active') || {}).dataset ? document.querySelector('.tab.active').dataset.view : '',
    }));
    check('?template=first-game seeds a ready plan', deep.n === 6, 'n=' + deep.n);
    check('deep link opens Today', deep.view === 'today', 'view=' + deep.view);
    await b.p.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' check(s) failed'); process.exit(1); }
  console.log('\nPASS quest-board-http: Game Planner serves and saves at 390 and 1440');
})().catch(e => { console.error(e); process.exit(1); });
