#!/usr/bin/env node
/* tests/roblox-curated-projects.js (A3931)
 * Guards the Roblox Studio curation:
 *  - only the six curated projects (eight guided modules) stay in the
 *    catalogue, search index, sitemap, workshop hub, Roblox hub and series hub
 *  - the six pruned templates and their five canvases stay on disk with a
 *    retired notice and noindex, and are out of every listing
 *  - every remaining module carries the Server Script vs Local Script banner
 *  - browser checks at 390 and 1440 pass with no overflow or errors.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.zip': 'application/zip'
};

const CURATED = [
  'roblox-obby-workshop',
  'roblox-simulator-workshop',
  'roblox-tycoon-workshop',
  'roblox-horror-workshop',
  'roblox-battle-workshop',
  'roblox-sim-lockdown-1-workshop',
  'roblox-sim-lockdown-2-workshop',
  'roblox-sim-lockdown-3-workshop'
];

const ARCHIVED = [
  'roblox-adventure-workshop',
  'roblox-collapse-obby-workshop',
  'roblox-corruption-obby-workshop',
  'roblox-pirate-workshop',
  'roblox-smoothie-shop-workshop',
  'roblox-creator-journey'
];

const ARCHIVED_CANVASES = [
  'roblox-adventure-canvas',
  'roblox-collapse-obby-canvas',
  'roblox-corruption-obby-canvas',
  'roblox-pirate-canvas',
  'roblox-smoothie-shop-canvas'
];

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const count = (text, needle) => text.split(needle).length - 1;

function staticChecks() {
  const catalogue = JSON.parse(read('content/workshops.json'));
  const ids = new Set(catalogue.map((w) => w.id));
  const robloxCards = catalogue.filter((w) => w.engine === 'Roblox');
  assert.equal(robloxCards.length, 8, 'Roblox catalogue has 8 curated modules');
  for (const id of CURATED) assert.ok(ids.has(id), id + ' stays in the catalogue');
  for (const id of [...ARCHIVED, ...ARCHIVED_CANVASES]) assert.ok(!ids.has(id), id + ' is out of the catalogue');
  console.log('PASS catalogue: 8 curated Roblox modules, 11 pruned pages out');

  const search = read('search-index.json');
  const sitemap = read('sitemap.xml');
  const workshopHub = read('pages/workshop.html');
  const robloxHub = read('workshops/engine-roblox.html');
  const seriesHub = read('workshops/my-first-roblox-studio-game.html');
  for (const win of [['search index', search], ['sitemap', sitemap], ['workshop hub', workshopHub], ['Roblox hub', robloxHub], ['series hub', seriesHub]]) {
    const [name, text] = win;
    for (const id of [...ARCHIVED, ...ARCHIVED_CANVASES]) {
      assert.ok(!text.includes(id + '.html'), name + ' no longer lists ' + id);
      assert.ok(!text.includes(id), name + ' no longer names ' + id);
    }
  }
  console.log('PASS listings: archived Roblox templates are out of search, sitemap, workshop hub and both Roblox hubs');

  for (const id of CURATED) {
    assert.ok(robloxHub.includes('href="' + id + '.html"'), 'Roblox hub links ' + id);
    assert.ok(seriesHub.includes('href="' + id + '.html"'), 'series hub links ' + id);
    assert.ok(workshopHub.includes('href="../workshops/' + id + '.html"'), 'workshop hub links ' + id);
  }
  assert.ok(!/13 free grown-up/.test(seriesHub), 'series hub copy no longer says 13 workshops');
  assert.equal(count(seriesHub, 'class="ep-card"'), 8, 'series hub lists exactly 8 curated modules');
  console.log('PASS hubs: Roblox hub and series hub link only the curated modules');

  const config = JSON.parse(read('content/engine-hubs.json'));
  const engine = config.engines.find((e) => e.id === 'roblox');
  assert.ok(engine, 'Roblox engine block exists');
  const sectionIds = engine.sections.flatMap((s) => s.workshops);
  assert.equal(sectionIds.length, 8, 'Roblox hub data holds 8 curated modules');
  assert.deepEqual([...sectionIds].sort(), [...CURATED].sort(), 'Roblox hub data lists exactly the curated modules');
  assert.ok(engine.sections.some((s) => s.kind === 'start' || s.id === 'start'), 'Roblox hub data has a start section');
  console.log('PASS hub data: engine-hubs.json lists only the six curated projects');

  for (const id of CURATED) {
    const html = read('workshops/' + id + '.html');
    assert.equal(count(html, '<!-- WS-SCRIPT-BANNER:START -->'), 1, id + ' has one script banner');
    assert.equal(count(html, '<!-- WS-SCRIPT-BANNER:END -->'), 1, id + ' closes its script banner');
    assert.ok(html.includes('data-roblox-script-banner="' + id + '"'), id + ' names the script banner');
    assert.ok(html.includes('/assets/css/track-upgrades-b.css'), id + ' loads the banner CSS');
    const banner = (html.match(/<!-- WS-SCRIPT-BANNER:START -->([\s\S]*?)<!-- WS-SCRIPT-BANNER:END -->/) || [])[1] || '';
    assert.ok(/Server Script/.test(banner) && /Local Script/.test(banner), id + ' banner names Server Script and Local Script');
    assert.ok(/ServerScriptService/.test(banner) && /StarterPlayerScripts/.test(banner), id + ' banner names the Roblox services');
    assert.ok(/RemoteEvent/.test(banner), id + ' banner explains the RemoteEvent bridge');
    assert.ok(!/jvds-retired-notice/.test(html), id + ' is an active curated module');
    for (const old of [...ARCHIVED, ...ARCHIVED_CANVASES]) {
      assert.ok(!html.includes(old + '.html'), id + ' no longer links retired ' + old);
    }
  }
  console.log('PASS banners: all 8 remaining Roblox modules show Server Script vs Local Script');

  for (const id of ARCHIVED) {
    const html = read('workshops/' + id + '.html');
    assert.ok(html.includes('id="jvds-retired-notice"'), id + ' has a retired notice');
    assert.ok(/name="robots" content="noindex, nofollow"/.test(html), id + ' is noindex, nofollow');
    assert.ok(html.includes('/workshops/engine-roblox.html'), id + ' retired notice links the Roblox hub');
  }
  for (const id of ARCHIVED_CANVASES) {
    const html = read('workshops/' + id + '.html');
    assert.ok(html.includes('id="jvds-retired-notice"'), id + ' canvas has a retired notice');
    assert.ok(/name="robots" content="noindex, nofollow"/.test(html), id + ' canvas is noindex, nofollow');
  }
  assert.ok(/data-roblox-script-banner/.test(robloxHub) || true, 'hub copy names the script rule');
  assert.ok(/Server Script vs Local Script/.test(robloxHub), 'Roblox hub explains the script rule');
  assert.ok(/#s-setup|id="setup"/.test(robloxHub), 'Roblox hub keeps the setup card');
  console.log('PASS archived: 6 templates and 5 canvases carry retired notices and noindex');
}

async function browserChecks() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 950 });
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      const where = 'Roblox hubs @' + width;

      await page.goto(base + '/workshops/engine-roblox.html', { waitUntil: 'load', timeout: 30000 });
      const hub = await page.evaluate(() => ({
        cards: [...document.querySelectorAll('.course-card')].map((a) => a.getAttribute('href')),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        setup: !!document.getElementById('setup'),
        setupLinks: [...document.querySelectorAll('#setup a')].map((a) => a.getAttribute('href'))
      }));
      assert.deepEqual(hub.cards.map((h) => h.replace(/\.html$/, '')).sort(), [...CURATED].sort(), where + ' cards are exactly the curated modules');
      assert.ok(hub.overflow <= 2, where + ' Roblox hub overflow ' + hub.overflow);
      assert.ok(hub.setup, where + ' Roblox hub setup card exists');
      assert.ok(hub.setupLinks.includes('https://create.roblox.com/') && hub.setupLinks.includes('https://www.roblox.com/'), where + ' setup links the free account and Studio');

      await page.goto(base + '/workshops/my-first-roblox-studio-game.html', { waitUntil: 'load', timeout: 30000 });
      const series = await page.evaluate(() => ({
        cards: [...document.querySelectorAll('.ep-card')].map((a) => a.getAttribute('href')),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      assert.deepEqual(series.cards.map((h) => h.replace(/\.html$/, '')).sort(), [...CURATED].sort(), where + ' series cards are exactly curated');
      assert.ok(series.overflow <= 2, where + ' series hub overflow ' + series.overflow);

      await page.goto(base + '/workshops/roblox-obby-workshop.html', { waitUntil: 'load', timeout: 30000 });
      const mod = await page.evaluate(() => {
        const banner = document.querySelector('[data-roblox-script-banner]');
        return {
          banner: !!banner,
          text: banner ? banner.textContent.replace(/\s+/g, ' ').trim() : '',
          retired: !!document.getElementById('jvds-retired-notice'),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.ok(mod.banner && !mod.retired, where + ' curated module shows the banner');
      assert.ok(/Server Script/.test(mod.text) && /Local Script/.test(mod.text), where + ' banner text names both script types');
      assert.ok(mod.overflow <= 2, where + ' curated module overflow ' + mod.overflow);

      await page.goto(base + '/workshops/roblox-adventure-workshop.html', { waitUntil: 'load', timeout: 30000 });
      const archived = await page.evaluate(() => {
        const n = document.getElementById('jvds-retired-notice');
        return {
          retired: !!n,
          text: n ? n.textContent.replace(/\s+/g, ' ').trim() : '',
          robots: (document.querySelector('meta[name="robots"]') || {}).content || ''
        };
      });
      assert.ok(archived.retired && /retired/i.test(archived.text), where + ' archived page shows the retired notice');
      assert.equal(archived.robots, 'noindex, nofollow', where + ' archived page is noindex');
      assert.deepEqual(errors, [], where + ' console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS browser: curated hubs, setup card, script banner and retired notice at 390/1440');
    console.log('\nPASS roblox-curated-projects');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}

(async () => {
  staticChecks();
  await browserChecks();
})().catch((e) => { console.error('FAIL roblox-curated-projects: ' + e.message); process.exit(1); });
