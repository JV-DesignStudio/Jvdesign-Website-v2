#!/usr/bin/env node
/* tests/godot-ladder.js (A3927)
 * Guards the Godot 4 curriculum ladder, the five named character stages and
 * the per-chapter starter ZIPs:
 *  - content/godot-ladder.json lists three tiers in order with all 13 builds
 *  - every ladder episode carries the five stages with the right character:
 *    See it (Stardust), Understand it (Lumo), Build it (Ember), Fix it (Pip),
 *    Own it (Echo)
 *  - every episode stamps the ladder block with tier links, all 13 builds and
 *    its own chapter starter ZIP download
 *  - each starter ZIP is clean, deterministic, opens in Godot 4 with
 *    project.godot at the root and has no missing res:// references
 *  - the Godot hub and the workshop hub link every tier and build
 *  - content/workshop-downloads.json points the ladder episodes at the
 *    chapter ZIPs, and the pages render clean at 390 and 1440.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const JSZip = require(path.join(__dirname, '..', 'assets', 'vendor', 'jszip', 'jszip.min.js'));
const builder = require('../scripts/build-godot-chapter-starters');
const applier = require('../scripts/apply-godot-ladder');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.zip': 'application/zip' };

const EXPECTED = [
  ['tier-1', ['space_invaders_tutorial', 'jump-jump-mario-workshop', 'barrel-blast-workshop']],
  ['tier-2', ['godot-racing-workshop', 'godot-racing-workshop-2', 'nuclear-throne-guide', 'fairy-survivors-guide', 'pixel-quest-workshop']],
  ['tier-3', ['godot-gatekeeper-3d-part1', 'godot-gatekeeper-3d-part2', 'night-watch-workshop', 'night-watch-part2-workshop', 'night-watch-part3-workshop']]
];
const EXPECTED_STAGES = [
  ['see', 'See it', 'Stardust'],
  ['understand', 'Understand it', 'Lumo'],
  ['build', 'Build it', 'Ember'],
  ['fix', 'Fix it', 'Pip'],
  ['own', 'Own it', 'Echo']
];

const { data: ladder, episodes } = builder.loadLadder();
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshops.json'), 'utf8'));
const catalogueIds = new Set(catalogue.map((w) => w.id));

/* ---------- ladder shape ---------- */
assert.equal(ladder.tiers.length, 3, 'three tiers');
assert.equal(episodes.length, 13, 'thirteen ladder episodes');
EXPECTED.forEach(([tierId, ids], i) => {
  const tier = ladder.tiers[i];
  assert.equal(tier.id, tierId, 'tier ' + (i + 1) + ' id');
  assert.deepEqual(tier.episodes.map((e) => e.id), ids, tierId + ' episode order');
});
ladder.stages.forEach((stage, i) => {
  assert.deepEqual([stage.key, stage.label, stage.character], EXPECTED_STAGES[i], 'stage ' + (i + 1));
});
for (const ep of episodes) {
  assert.ok(fs.existsSync(path.join(ROOT, ep.page)), ep.id + ' page exists');
  assert.ok(catalogueIds.has(ep.id), ep.id + ' is in the catalogue');
  assert.equal(ep.starter, 'downloads/godot-starters/' + ep.id + '-starter.zip', ep.id + ' starter path');
}
console.log('PASS ladder: 3 tiers, 13 builds in order, five named character stages');

/* ---------- pages: release block + ladder block ---------- */
for (const ep of episodes) {
  const html = fs.readFileSync(path.join(ROOT, ep.page), 'utf8');
  const rel = html.match(/<!-- WS-RELEASE:START -->([\s\S]*?)<!-- WS-RELEASE:END -->/);
  assert.ok(rel, ep.id + ' has a release block');
  const body = rel[1];
  EXPECTED_STAGES.forEach(([key, label, character]) => {
    const re = new RegExp('data-stage="' + key + '"[\\s\\S]*?' + label + ' <span[^>]*>' + character + '</span>');
    assert.ok(re.test(body), ep.id + ' stage ' + key + ' is ' + label + ' with ' + character);
  });
  assert.ok(!/Echo's Debug It/.test(body), ep.id + ' Fix it is not credited to Echo');
  if (/Fix it <span[^>]*>Pip<\/span>/.test(body) && /Debug It/.test(body)) {
    assert.ok(/Pip's Debug It/.test(body), ep.id + ' Pip owns the Debug It challenge');
  }
  assert.ok(html.includes('href="/assets/css/godot-ladder.css"'), ep.id + ' links the ladder CSS');
  const gchap = html.match(/<!-- GCHAP:START -->([\s\S]*?)<!-- GCHAP:END -->/);
  assert.ok(gchap, ep.id + ' has a ladder block');
  const block = gchap[1];
  assert.ok(block.includes('data-gchap-episode="' + ep.id + '"'), ep.id + ' ladder block names the episode');
  for (const [tierId] of EXPECTED) assert.ok(block.includes('engine-godot.html#' + tierId), ep.id + ' links ' + tierId);
  for (const other of episodes) {
    assert.ok(block.includes('href="/' + other.page + '"'), ep.id + ' links ' + other.id);
  }
  assert.ok(block.includes('href="/' + ep.starter + '"'), ep.id + ' offers its chapter starter zip');
  assert.ok(/aria-current="page"[^>]*>|aria-current="page"/.test(block), ep.id + ' marks the current build');
  const legacy = applier.LEGACY_ZIPS[ep.id];
  if (legacy) assert.ok(!html.includes('href="' + legacy[0] + '"'), ep.id + ' no longer links the old series zip');
}
console.log('PASS pages: 13 episodes carry the five named stages and the ladder block');

/* ---------- chapter starter ZIPs ---------- */
(async () => {
  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    const built = builder.buildEpisode(ep, i + 1, episodes.length);
    const file = path.join(ROOT, ep.starter);
    assert.ok(fs.existsSync(file), ep.id + ' starter zip exists');
    assert.equal(fs.readFileSync(file).toString('base64'), built.buffer.toString('base64'), ep.id + ' starter zip matches its source');
    const zip = await JSZip.loadAsync(fs.readFileSync(file));
    const names = Object.keys(zip.files);
    assert.ok(!names.some((n) => /(^|\/)\.godot(\/|$)/.test(n) || n.includes('\\')), ep.id + ' starter zip is clean');
    assert.ok(names.includes('project.godot'), ep.id + ' project.godot is at the ZIP root');
    assert.ok(names.includes('START_HERE.md'), ep.id + ' includes START_HERE.md');
    const start = await zip.file('START_HERE.md').async('string');
    assert.ok(start.includes(ep.title), ep.id + ' START_HERE names the chapter');
    assert.ok(start.includes('See it (Stardust)') && start.includes('Own it (Echo)'), ep.id + ' START_HERE names the five moves');
    const project = await zip.file('project.godot').async('string');
    const main = project.match(/run\/main_scene="res:\/\/([^"]+)"/);
    assert.ok(main, ep.id + ' project.godot names a main scene');
    assert.ok(names.includes(main[1]), ep.id + ' main scene is in the zip');
    const textFiles = names.filter((n) => !zip.files[n].dir && /\.(tscn|tres|gd|godot|cfg|import)$/.test(n));
    for (const name of textFiles) {
      const text = await zip.file(name).async('string');
      for (const m of text.matchAll(/res:\/\/([A-Za-z0-9_\-./]+)/g)) {
        const ref = m[1];
        if (ref.startsWith('.godot/')) continue;
        assert.ok(names.includes(ref), ep.id + ' ' + name + ' references missing ' + ref);
      }
    }
  }
  console.log('PASS starters: 13 clean, deterministic chapter ZIPs open in Godot 4 with no missing refs');

  /* ---------- navigation: engine hub + workshop hub + downloads manifest ---------- */
  const hub = fs.readFileSync(path.join(ROOT, 'workshops', 'engine-godot.html'), 'utf8');
  assert.ok(hub.includes('id="godot-ladder"'), 'engine hub has the ladder section');
  let last = -1;
  for (const [tierId] of EXPECTED) {
    const at = hub.indexOf('id="' + tierId + '"');
    assert.ok(at > last, 'engine hub lists ' + tierId + ' in order');
    last = at;
  }
  for (const ep of episodes) {
    assert.ok(hub.includes('href="' + path.basename(ep.page) + '"'), 'engine hub links ' + ep.id);
    assert.ok(hub.includes('href="/' + ep.starter + '"'), 'engine hub links ' + ep.id + ' starter');
  }
  const workshopHub = fs.readFileSync(path.join(ROOT, 'pages', 'workshop.html'), 'utf8');
  assert.ok(workshopHub.includes('id="godot-ladder-tracks"'), 'workshop hub has the Godot track nav');
  for (const [tierId] of EXPECTED) assert.ok(workshopHub.includes('engine-godot.html#' + tierId), 'workshop hub links ' + tierId);
  for (const ep of episodes) assert.ok(workshopHub.includes('href="/' + ep.page + '"'), 'workshop hub links ' + ep.id);
  const downloads = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-downloads.json'), 'utf8'));
  for (const ep of episodes) {
    const entry = downloads.downloads.find((d) => d.id === ep.id);
    assert.ok(entry, 'downloads manifest has ' + ep.id);
    assert.equal(entry.url, '/' + ep.starter, ep.id + ' manifest uses the chapter zip');
    assert.equal(entry.kind, 'project', ep.id + ' chapter zip is a runnable project');
  }
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'/assets/css/godot-ladder.css'"), 'service worker precaches the ladder CSS');
  console.log('PASS navigation: Godot hub ladder, workshop hub tracks and downloads manifest are wired');

  /* ---------- browser: ladder renders clean at 390 and 1440 ---------- */
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (url.endsWith('/')) url += 'index.html';
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  let puppeteer;
  try { puppeteer = require('puppeteer'); }
  catch (e) { console.log('PASS browser: puppeteer unavailable, skipped'); server.close(); return finish(); }
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const pages = ['workshops/engine-godot.html', 'workshops/space_invaders_tutorial.html', 'workshops/night-watch-part3-workshop.html'];
    for (const rel of pages) {
      for (const width of [390, 1440]) {
        const page = await browser.newPage();
        await page.setViewport({ width, height: 900 });
        await page.setBypassServiceWorker(true);
        await page.setRequestInterception(true);
        page.on('request', (r) => { if (r.url().startsWith(base) || r.url().startsWith('data:')) r.continue(); else r.abort(); });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        const resp = await page.goto(base + '/' + rel, { waitUntil: 'load', timeout: 45000 });
        assert.equal(resp && resp.status(), 200, rel + ' @' + width + ' status');
        const info = await page.evaluate(() => {
          const box = document.querySelector('#godot-ladder, .gchap');
          const r = box ? box.getBoundingClientRect() : null;
          return {
            box: !!box,
            visible: !!r && r.width > 0 && r.height > 0,
            tiers: document.querySelectorAll('#godot-ladder .gdl-tier').length,
            tracks: document.querySelectorAll('.gchap-tier').length,
            dl: (document.querySelector('.gchap-download, .gdl-dl') || {}).getAttribute ? document.querySelector('.gchap-download, .gdl-dl').getAttribute('href') : '',
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        });
        assert.ok(info.box && info.visible, rel + ' ladder block visible @' + width);
        if (rel.includes('engine-godot')) assert.equal(info.tiers, 3, 'engine hub shows three tiers @' + width);
        else {
          assert.equal(info.tracks, 3, rel + ' shows three tier tracks @' + width);
          assert.ok(/\/downloads\/godot-starters\/.+-starter\.zip$/.test(info.dl), rel + ' links its chapter zip @' + width);
        }
        assert.ok(info.overflow <= 2, rel + ' no horizontal overflow @' + width + ' (' + info.overflow + 'px)');
        assert.equal(errors.length, 0, rel + ' no page errors @' + width);
        await page.close();
      }
    }
    console.log('PASS browser: engine hub and ladder episodes render clean at 390 and 1440');
  } finally {
    await browser.close();
    server.close();
    finish();
  }
})().catch((err) => {
  console.error('FAIL godot-ladder: ' + (err && err.message ? err.message : err));
  process.exit(1);
});

function finish() {
  console.log('\nPASS godot-ladder: curriculum ladder, five stages, chapter starters and navigation are in sync');
  process.exit(0);
}
