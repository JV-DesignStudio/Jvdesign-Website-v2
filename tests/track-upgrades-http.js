#!/usr/bin/env node
// tests/track-upgrades-http.js (A3930)
// Acceptance checks for the Scratch, GDevelop and TinkerCAD track upgrades:
//  - Scratch: clickable block-preview cards in every canvas lesson, static block
//    cards on Episode 6, printable unplugged planning sheets, and the Episode 6
//    hand-off to GDevelop or Godot 4.
//  - GDevelop: the no-code bridge positioning, side-by-side event-sheet
//    breakdowns and one-click starter asset packs on every episode.
//  - TinkerCAD: the three linked maker-track episodes (Custom Name Keyring,
//    Fidget Toy, Desk Organiser), STL export steps and the Bambu and 3D-print
//    ready checklist on every episode.
// Static checks plus real browser checks at 390px and 1440px.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');
const JSZip = require('../assets/vendor/jszip/jszip.min.js');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.zip': 'application/zip', '.glb': 'model/gltf-binary'
};

const SCRATCH_LESSONS = {
  'scratch-catch-workshop': 'sheet-catch',
  'scratch-platformer-workshop': 'sheet-platformer',
  'scratch-quiz-workshop': 'sheet-quiz',
  'scratch-maze-workshop': 'sheet-maze',
  'scratch-clicker-workshop': 'sheet-clicker',
  'scratch-story-workshop': 'sheet-story'
};

const GD_LESSONS = [
  'gdevelop-pong-workshop',
  'gdevelop-snake-workshop',
  'gdevelop-platformer-workshop',
  'gdevelop-shooter-workshop',
  'gdevelop-pointclick-workshop',
  'gdevelop-adventure-workshop'
];

const TINKER_LESSONS = [
  'tinkercad-ep1-spinner',
  'tinkercad-ep2-popit',
  'tinkercad-ep3-blocks',
  'tinkercad-ep4-pattern',
  'tinkercad-ep5-phonestand',
  'tinkercad-ep6-marblerun',
  'tinkercad-ep7-keychain',
  'tinkercad-ep8-shapes',
  'tinkercad-desk-organiser'
];

const MAKER_LINKS = [
  ['tinkercad-ep7-keychain.html', 'Custom Name Keyring'],
  ['tinkercad-ep1-spinner.html', 'Fidget Toy'],
  ['tinkercad-desk-organiser.html', 'Desk Organiser']
];

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

async function staticChecks() {
  // Scratch lessons: sheet callout, preview script hooks, story previews and hand-off
  for (const [slug, anchor] of Object.entries(SCRATCH_LESSONS)) {
    const html = read('workshops/' + slug + '.html');
    check(slug + ' links its printable planning sheet',
      html.includes('run-sheets/scratch-unplugged-planning-sheets.html#' + anchor) &&
      html.includes('data-scratch-sheets="' + slug + '"'));
    check(slug + ' loads track-upgrades.css', html.includes('/assets/css/track-upgrades.css'));
    if (slug !== 'scratch-story-workshop') {
      check(slug + ' loads the block-preview script', html.includes('/assets/js/track-upgrades.js'));
    } else {
      const block = html.match(/<!-- WS-SBP-STATIC:START -->([\s\S]*?)<!-- WS-SBP-STATIC:END -->/);
      check(slug + ' has static clickable block-preview cards',
        !!block && (block[1].match(/class="sbp-block /g) || []).length >= 6, block ? String((block[1].match(/class="sbp-block /g) || []).length) : '0');
      const handoff = html.match(/<!-- WS-HANDOFF:START -->([\s\S]*?)<!-- WS-HANDOFF:END -->/);
      check(slug + ' has the Ep 6 hand-off block', !!handoff);
      check(slug + ' hand-off links GDevelop and Godot 4',
        !!handoff && /href="my-first-gdevelop-game\.html"/.test(handoff[1]) && /href="engine-godot\.html"/.test(handoff[1]) && /Start Here|start-here\.html/.test(handoff[1]));
    }
  }
  {
    const hub = read('workshops/my-first-scratch-game.html');
    check('Scratch hub links the unplugged planning sheets and hand-off',
      /data-scratch-sheets="hub"/.test(hub) && /WS-HANDOFF-HUB:START/.test(hub) && /engine-gdevelop\.html/.test(hub) && /engine-godot\.html/.test(hub));
  }
  {
    const sheet = read('workshops/run-sheets/scratch-unplugged-planning-sheets.html');
    const ids = ['sheet-catch', 'sheet-platformer', 'sheet-quiz', 'sheet-maze', 'sheet-clicker', 'sheet-story'];
    check('unplugged planning sheets page has all six printable sheets', ids.every((id) => sheet.includes('id="' + id + '"')));
    check('unplugged sheets include planning activities and print CSS',
      /Unplugged activity/i.test(sheet) && /@media print/.test(sheet) && /data-tu-print/.test(sheet));
  }

  // GDevelop lessons: event-sheet bridge, Godot 4 code and one-click starter packs
  for (const slug of GD_LESSONS) {
    const html = read('workshops/' + slug + '.html');
    const eventBlock = html.match(/<!-- WS-EVENTSHEET:START -->([\s\S]*?)<!-- WS-EVENTSHEET:END -->/);
    const packBlock = html.match(/<!-- WS-GD-PACK:START -->([\s\S]*?)<!-- WS-GD-PACK:END -->/);
    check(slug + ' has a side-by-side event-sheet breakdown',
      !!eventBlock && /GDevelop event sheet/i.test(eventBlock[1]) && /Same idea in Godot 4/i.test(eventBlock[1]) &&
      /When \(conditions\)/.test(eventBlock[1]) && /Then \(actions\)/.test(eventBlock[1]) &&
      (eventBlock[1].match(/class="es-row"/g) || []).length >= 2 &&
      /<pre class="es-code">/.test(eventBlock[1]));
    check(slug + ' loads track-upgrades.css', html.includes('/assets/css/track-upgrades.css'));
    check(slug + ' has a one-click starter asset pack',
      !!packBlock && packBlock[1].includes('/downloads/' + slug + '-asset-pack.zip') && /download>/.test(packBlock[1]));
    const zipFile = path.join(ROOT, 'downloads', slug + '-asset-pack.zip');
    check(slug + ' starter asset pack exists', fs.existsSync(zipFile));
    if (fs.existsSync(zipFile)) {
      const zip = await JSZip.loadAsync(fs.readFileSync(zipFile));
      const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
      check(slug + ' pack contains starter project, README, bridge and sprites',
        names.includes(slug + '-starter.json') && names.includes('README.txt') && names.includes('BRIDGE.md') &&
        names.some((n) => n.startsWith('sprites/') && n.endsWith('.svg')), names.join(', '));
    }
    const logicPos = html.indexOf('<!-- WS-LOGIC:START -->');
    const eventsPos = html.indexOf('<!-- WS-EVENTSHEET:START -->');
    const packPos = html.indexOf('<!-- WS-GD-PACK:START -->');
    const releasePos = html.indexOf('<!-- WS-RELEASE:START -->');
    check(slug + ' puts logic, event sheet and pack before the five moves',
      logicPos >= 0 && eventsPos > logicPos && packPos > eventsPos && releasePos > packPos);
  }
  {
    const hub = read('workshops/engine-gdevelop.html');
    check('GDevelop hub positions GDevelop as the visual no-code bridge to Godot 4',
      /visual no-code bridge to Godot 4/i.test(hub) && /engine-godot\.html/.test(hub));
    const series = read('workshops/my-first-gdevelop-game.html');
    check('GDevelop series hub has the Godot 4 bridge block',
      /data-gdevelop-bridge="my-first-gdevelop-game"/.test(series) && /engine-godot\.html/.test(series) &&
      /starter asset pack/i.test(series) && /track-upgrades\.css/.test(series));
  }

  // TinkerCAD: print-ready checklist on every episode, three linked maker episodes
  for (const slug of TINKER_LESSONS) {
    const html = read('workshops/' + slug + '.html');
    const block = html.match(/<!-- WS-PRINT-CHECK:START -->([\s\S]*?)<!-- WS-PRINT-CHECK:END -->/);
    const body = block ? block[1] : '';
    check(slug + ' has the Bambu and 3D-print-ready checklist',
      /Bambu/i.test(body) && /flat build plate contact/i.test(body) && /overhang angles/i.test(body) && /minimum wall thickness/i.test(body) &&
      /STL/.test(body) && (body.match(/type="checkbox"/g) || []).length >= 4);
    check(slug + ' mentions an STL export', /export/i.test(html) && /STL/i.test(html));
  }
  for (const [href, label] of MAKER_LINKS) {
    const slug = href.replace(/\.html$/, '');
    const html = read('workshops/' + slug + '.html');
    for (const [otherHref] of MAKER_LINKS) {
      if (otherHref !== href) check(slug + ' maker nav links ' + otherHref, html.includes('href="' + otherHref + '"'));
    }
    check(slug + ' maker nav links the track hub', html.includes('href="tinkercad-maker-track.html"'));
    check(slug + ' is named ' + label, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(html));
  }
  {
    const hub = read('workshops/tinkercad-maker-track.html');
    check('maker track hub links the three linked episodes',
      MAKER_LINKS.every(([href, label]) => hub.includes('href="' + href + '"') && hub.includes(label)));
    check('maker track hub names the print-ready checklist and STL export',
      /Bambu/i.test(hub) && /flat build plate contact/i.test(hub) && /overhang angles/i.test(hub) && /minimum wall thickness/i.test(hub) && /STL export/i.test(hub));
    const series = read('workshops/my-first-3d-prints-fidget-toy.html');
    check('Fidget Toy series hub links the 3-part maker track and three episodes',
      /data-tinkercad-maker-hub="1"/.test(series) && MAKER_LINKS.every(([href]) => series.includes('href="' + href + '"')));
    const ep1 = read('workshops/tinkercad-ep1-spinner.html');
    const ep7 = read('workshops/tinkercad-ep7-keychain.html');
    check('Fidget Toy episode is visibly named Fidget Toy', /<h1>Fidget Toy<br>/.test(ep1) && /<title>Fidget Toy \|/.test(ep1));
    check('Custom Name Keyring episode is visibly named Custom Name Keyring', /<h1>Custom Name Keyring<br>/.test(ep7) && /<title>Custom Name Keyring \|/.test(ep7));
    const engine = read('workshops/engine-tinkercad.html');
    check('TinkerCAD hub lists the maker track and desk organiser', /tinkercad-maker-track\.html/.test(engine) && /tinkercad-desk-organiser\.html/.test(engine));
  }
}

(async () => {
  await staticChecks();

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

  async function open(url, width) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 950 });
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
    const resp = await page.goto(base + url, { waitUntil: 'load', timeout: 30000 });
    assert.equal(resp && resp.status(), 200, url + ' @' + width + ' status');
    return { page, errors };
  }
  const info = (page) => page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));

  try {
    // Scratch canvas lessons at both widths: injected clickable preview cards
    for (const slug of Object.keys(SCRATCH_LESSONS).filter((s) => s !== 'scratch-story-workshop')) {
      for (const width of [390, 1440]) {
        const { page, errors } = await open('/workshops/' + slug + '.html', width);
        await page.waitForSelector('.cw-step.active [data-sbp-wrap] .sbp-block', { timeout: 10000 });
        const before = await page.evaluate(() => {
          const first = document.querySelector('.cw-step.active .sbp-block');
          return { count: document.querySelectorAll('.cw-step.active .sbp-block').length, open: first.open, visible: first.getBoundingClientRect().height > 12 };
        });
        assert.ok(before.count >= 1, slug + ' @' + width + ' block preview cards');
        assert.equal(before.open, false, slug + ' preview starts closed');
        await page.click('.cw-step.active .sbp-block summary');
        const after = await page.evaluate(() => {
          const first = document.querySelector('.cw-step.active .sbp-block');
          return { open: first.open, explain: (first.querySelector('.sbp-explain') || {}).textContent || '' };
        });
        assert.equal(after.open, true, slug + ' @' + width + ' preview opens on click');
        assert.ok(after.explain.length > 12, slug + ' @' + width + ' preview explains the block');
        const extra = await info(page);
        assert.ok(extra.overflow <= 2, slug + ' @' + width + ' overflow ' + extra.overflow);
        assert.deepEqual(errors, [], slug + ' @' + width + ' errors: ' + errors.slice(0, 2).join(' | '));
        await page.close();
      }
    }
    // Episode 6: static block cards and the hand-off prompt
    for (const width of [390, 1440]) {
      const { page, errors } = await open('/workshops/scratch-story-workshop.html', width);
      const result = await page.evaluate(() => {
        const card = document.querySelector('[data-sbp-static] .sbp-block');
        const handoff = document.querySelector('[data-workshop-handoff="scratch-story-workshop"]');
        return {
          cards: document.querySelectorAll('[data-sbp-static] .sbp-block').length,
          cardVisible: !!card && card.getBoundingClientRect().height > 10,
          handoff: !!handoff && handoff.getBoundingClientRect().height > 20,
          handoffText: handoff ? handoff.textContent.replace(/\s+/g, ' ').trim() : '',
          links: handoff ? [...handoff.querySelectorAll('a')].map((a) => a.getAttribute('href')) : []
        };
      });
      assert.ok(result.cards >= 6 && result.cardVisible, 'story block preview cards visible @' + width);
      assert.ok(result.handoff && /GDevelop/.test(result.handoffText) && /Godot/.test(result.handoffText), 'story hand-off visible @' + width);
      assert.ok(result.links.includes('my-first-gdevelop-game.html') && result.links.includes('engine-godot.html'), 'story hand-off links @' + width);
      assert.ok(result.links.includes('start-here.html'), 'story hand-off links Start Here @' + width);
      const extra = await info(page);
      assert.ok(extra.overflow <= 2, 'story @' + width + ' overflow ' + extra.overflow);
      assert.deepEqual(errors, [], 'story @' + width + ' errors');
      await page.close();
    }
    // Unplugged planning sheets page
    for (const width of [390, 1440]) {
      const { page, errors } = await open('/workshops/run-sheets/scratch-unplugged-planning-sheets.html', width);
      const result = await page.evaluate(() => ({
        sheets: document.querySelectorAll('.us-sheet').length,
        print: !!document.querySelector('[data-tu-print]'),
        label: (document.querySelector('.us-sheet h2') || {}).textContent || '',
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      assert.equal(result.sheets, 6, 'six unplugged sheets @' + width);
      assert.ok(result.print, 'print button present @' + width);
      assert.ok(result.overflow <= 2, 'unplugged sheets overflow @' + width + ' ' + result.overflow);
      assert.deepEqual(errors, [], 'unplugged sheets errors @' + width);
      await page.close();
    }
    // GDevelop lessons: event sheet visible at both widths
    for (const slug of GD_LESSONS) {
      for (const width of [390, 1440]) {
        const { page, errors } = await open('/workshops/' + slug + '.html', width);
        const result = await page.evaluate(() => {
          const es = document.querySelector('[data-workshop-eventsheet]');
          const pack = document.querySelector('[data-gdevelop-pack]');
          return {
            es: !!es && es.getBoundingClientRect().height > 20,
            rows: es ? es.querySelectorAll('.es-row').length : 0,
            godot: es ? /func |if |Input\./.test((es.querySelector('.es-code') || {}).textContent || '') : false,
            pack: !!pack && pack.getBoundingClientRect().height > 20,
            packHref: pack ? (pack.querySelector('.tu-pack-btn') || {}).getAttribute('href') : '',
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        });
        assert.ok(result.es && result.rows >= 3 && result.godot, slug + ' event sheet visible @' + width);
        assert.ok(result.pack && result.packHref === '/downloads/' + slug + '-asset-pack.zip', slug + ' pack visible @' + width);
        assert.ok(result.overflow <= 2, slug + ' overflow @' + width + ' ' + result.overflow);
        assert.deepEqual(errors, [], slug + ' errors @' + width);
        await page.close();
      }
    }
    // GDevelop series hub bridge block
    for (const width of [390, 1440]) {
      const { page, errors } = await open('/workshops/my-first-gdevelop-game.html', width);
      const result = await page.evaluate(() => {
        const bridge = document.querySelector('[data-gdevelop-bridge]');
        return {
          visible: !!bridge && bridge.getBoundingClientRect().height > 20,
          text: bridge ? bridge.textContent.replace(/\s+/g, ' ').trim() : '',
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.ok(result.visible && /visual no-code bridge to Godot 4/i.test(result.text), 'GDevelop hub bridge visible @' + width);
      assert.ok(result.overflow <= 2, 'GDevelop hub bridge overflow @' + width);
      assert.deepEqual(errors, [], 'GDevelop hub bridge errors @' + width);
      await page.close();
    }
    // TinkerCAD: checklist visible on all episodes, plus the three maker episodes and hub
    for (const slug of TINKER_LESSONS) {
      for (const width of [390, 1440]) {
        const { page, errors } = await open('/workshops/' + slug + '.html', width);
        const result = await page.evaluate(() => {
          const check = document.querySelector('[data-workshop-print-check]');
          const boxes = check ? check.querySelectorAll('input[type="checkbox"]') : [];
          return {
            visible: !!check && check.getBoundingClientRect().height > 20,
            boxes: boxes.length,
            text: check ? check.textContent.replace(/\s+/g, ' ').trim() : '',
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        });
        assert.ok(result.visible && result.boxes >= 4, slug + ' print checklist visible @' + width);
        assert.ok(/flat build plate contact/i.test(result.text) && /overhang angles/i.test(result.text) && /minimum wall thickness/i.test(result.text) && /Bambu/i.test(result.text), slug + ' checklist wording @' + width);
        assert.ok(result.overflow <= 2, slug + ' overflow @' + width + ' ' + result.overflow);
        assert.deepEqual(errors, [], slug + ' errors @' + width);
        await page.close();
      }
    }
    for (const width of [390, 1440]) {
      const { page, errors } = await open('/workshops/tinkercad-maker-track.html', width);
      const result = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.mt-card')];
        const text = document.body.textContent.replace(/\s+/g, ' ');
        return {
          cards: cards.length,
          hrefs: cards.map((a) => a.getAttribute('href')),
          names: cards.map((a) => (a.querySelector('.mt-name') || {}).textContent || ''),
          ready: /Bambu/i.test(text) && /flat build plate contact/i.test(text) && /overhang angles/i.test(text) && /minimum wall thickness/i.test(text),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.equal(result.cards, 3, 'maker track has three episode cards @' + width);
      assert.deepEqual(result.hrefs, MAKER_LINKS.map(([h]) => h), 'maker track hrefs @' + width);
      assert.deepEqual(result.names, MAKER_LINKS.map(([, l]) => l), 'maker track names @' + width);
      assert.ok(result.ready, 'maker track hub summarises the print checklist @' + width);
      assert.ok(result.overflow <= 2, 'maker track overflow @' + width + ' ' + result.overflow);
      assert.deepEqual(errors, [], 'maker track errors @' + width);
      await page.close();
    }
    // Maker episode nav links all three and the hub
    for (const [href] of MAKER_LINKS) {
      const slug = href.replace(/\.html$/, '');
      for (const width of [390, 1440]) {
        const { page, errors } = await open('/workshops/' + slug + '.html', width);
        const nav = await page.evaluate(() => {
          const el = document.querySelector('.tu-maker-nav');
          return {
            links: el ? [...el.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [],
            current: el ? !!el.querySelector('a[aria-current="page"]') : false,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        });
        assert.ok(nav.links.includes('tinkercad-maker-track.html') && MAKER_LINKS.every(([h]) => nav.links.includes(h)), slug + ' maker nav links @' + width);
        assert.ok(nav.current, slug + ' maker nav marks the current page @' + width);
        assert.ok(nav.overflow <= 2, slug + ' maker nav overflow @' + width);
        assert.deepEqual(errors, [], slug + ' maker nav errors @' + width);
        await page.close();
      }
    }
    // TinkerCAD series hub maker section
    for (const width of [390, 1440]) {
      const { page, errors } = await open('/workshops/my-first-3d-prints-fidget-toy.html', width);
      const result = await page.evaluate(() => {
        const hub = document.querySelector('[data-tinkercad-maker-hub]');
        return {
          visible: !!hub && hub.getBoundingClientRect().height > 20,
          hrefs: hub ? [...hub.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [],
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.ok(result.visible, 'Fidget Toy hub maker section visible @' + width);
      assert.ok(MAKER_LINKS.every(([h]) => result.hrefs.includes(h)) && result.hrefs.includes('tinkercad-maker-track.html'), 'Fidget Toy hub maker links @' + width);
      assert.ok(result.overflow <= 2, 'Fidget Toy hub overflow @' + width + ' ' + result.overflow);
      assert.deepEqual(errors, [], 'Fidget Toy hub errors @' + width);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures) {
    console.log('\n' + failures + ' FAILURE(S)');
    process.exit(1);
  }
  console.log('\nPASS track-upgrades: Scratch block previews/sheets/hand-off, GDevelop event sheets/packs/bridge and TinkerCAD maker track/print checklist all pass');
})().catch((e) => {
  console.error('FAIL track-upgrades-http: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
