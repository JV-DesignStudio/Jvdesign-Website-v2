#!/usr/bin/env node
// tests/workshop-quality-standard.js (A3933)
// Guards the workshop quality standard across every active workshop page,
// every catalogue card and every engine hub card:
//   - four parent evaluation badges (Reading Demand, Typing Requirements,
//     Recommended Adult Support, Hardware/Platform Profile)
//   - high-visibility Chromebook-Friendly or Desktop Install Required badge
//   - five character stages (See it, Understand it, Build it, Fix it, Own it)
//   - voice audit zero hits for teacher, mentor, tutor and tutoring
//   - 768px touch and low-memory browser validation
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.zip': 'application/zip',
  '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json'
};
const STAGE_LABELS = ['See it', 'Understand it', 'Build it', 'Fix it', 'Own it'];
const STAGE_CHARS = ['Pip', 'Lumo', 'Ember', 'Echo', 'Stardust'];
const BADGE_LABELS = ['Reading Demand', 'Typing Requirements', 'Recommended Adult Support', 'Hardware/Platform Profile'];
const BANNED = /\b(teacher|teachers|mentor|mentors|tutor|tutors|tutoring)\b/i;

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function run(args) { return execFileSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' }).trim(); }

function staticChecks() {
  const workshops = JSON.parse(read('content/workshops.json'));
  const quality = JSON.parse(read('content/workshop-quality.json'));
  const byId = new Map(quality.map((q) => [q.id, q]));
  check('quality manifest covers every active workshop', quality.length === workshops.length && workshops.every((w) => byId.has(w.id)), quality.length + '/' + workshops.length);

  let missing = [];
  for (const w of workshops) {
    const q = byId.get(w.id);
    if (!q || !q.platformBadge || !BADGE_LABELS.every((l) => l) || !q.readingDemand || !q.typingRequirements || !q.adultSupport || !q.hardwareProfile) missing.push(w.id);
    if (q && !['Chromebook-Friendly', 'Desktop Install Required'].includes(q.platformBadge)) missing.push(w.id + ' badge');
    if (q && (!Array.isArray(q.stages) || q.stages.length !== 5 || q.stages.some((s, i) => s.label !== STAGE_LABELS[i] || s.character !== STAGE_CHARS[i]))) missing.push(w.id + ' stages');
    if (q && q.needs === 'install' && q.adultSupport === 'No grown-up needed') missing.push(w.id + ' adult');
    if (q && q.needs !== 'install' && q.platformBadge !== 'Chromebook-Friendly') missing.push(w.id + ' platform');
  }
  check('every quality manifest entry has all four badges, platform badge and five stages', missing.length === 0, missing.slice(0, 5).join(', '));

  const pageProblems = [];
  const pageRegex = /<section class="wqs" id="workshop-quality-standard" data-workshop-quality="([^"]+)" data-platform="([^"]+)"[\s\S]*?<\/section>/;
  const pageCssLink = '<link rel="stylesheet" href="/assets/css/workshop-quality-standard.css">';
  for (const w of workshops) {
    const file = String(w.url).replace(/^\//, '');
    const html = read(file);
    const q = byId.get(w.id);
    const m = html.match(pageRegex);
    if (!m) { pageProblems.push(w.id + ' no quality block'); continue; }
    if (!html.includes(pageCssLink)) pageProblems.push(w.id + ' no stylesheet');
    if (m[1] !== w.id || m[2] !== q.platformKey) pageProblems.push(w.id + ' data mismatch');
    const block = m[0];
    for (const label of BADGE_LABELS) if (!block.includes('>' + label + '</span>') && !block.includes('<b>' + label + '</b>')) pageProblems.push(w.id + ' missing ' + label);
    if (!block.includes('<strong>' + q.platformBadge + '</strong>')) pageProblems.push(w.id + ' missing ' + q.platformBadge);
    if ((block.match(/class="wqs-badge /g) || []).length !== 4) pageProblems.push(w.id + ' badge count');
    if ((block.match(/class="wqs-stage"/g) || []).length !== 5) pageProblems.push(w.id + ' stage count');
    for (let i = 0; i < 5; i++) {
      if (!block.includes(STAGE_LABELS[i]) || !block.includes('>' + STAGE_CHARS[i] + '<')) pageProblems.push(w.id + ' stage ' + STAGE_LABELS[i]);
    }
    if (/[\u2013\u2014]/.test(block.replace(/<[^>]+>/g, ' '))) pageProblems.push(w.id + ' dash in block');
    if (BANNED.test(block.replace(/<[^>]+>/g, ' '))) pageProblems.push(w.id + ' voice term in block');
  }
  check('all ' + workshops.length + ' workshop pages show the parent badges, platform badge and five stages', pageProblems.length === 0, pageProblems.slice(0, 6).join('; '));

  // Catalogue cards
  const hub = read('pages/workshop.html');
  const cardsSrc = read('assets/js/workshop-catalogue-cards.js');
  const catStart = hub.indexOf('<!-- CATALOGUE:START -->');
  const catEnd = hub.indexOf('<!-- CATALOGUE:END -->');
  const cat = hub.slice(catStart, catEnd) + '\n' + cardsSrc;
  const cards = [...cat.matchAll(/<a href="([^"]+)" class="course-card"[\s\S]*?<\/a>/g)];
  const cardProblems = [];
  for (const [tag, href] of cards) {
    if (!/class="course-platform-badge course-platform-badge--(chromebook-friendly|desktop-install-required)"/.test(tag)) cardProblems.push(href + ' no platform badge');
    if (!/Chromebook-Friendly|Desktop Install Required/.test(tag)) cardProblems.push(href + ' badge text');
    for (const label of BADGE_LABELS) if (!tag.includes('<b>' + label + '</b>')) cardProblems.push(href + ' missing ' + label);
    if ((tag.match(/class="course-fit-item"/g) || []).length !== 4) cardProblems.push(href + ' fit items');
    if ((tag.match(/class="course-stage"/g) || []).length !== 5) cardProblems.push(href + ' stage chips');
    for (const label of STAGE_LABELS) if (!tag.includes(label)) cardProblems.push(href + ' stage ' + label);
  }
  check('every catalogue card shows the four parent badges, platform badge and five stages', cards.length > 0 && cardProblems.length === 0, cards.length + ' cards; ' + cardProblems.slice(0, 5).join('; '));

  // Engine hub cards
  const engineProblems = [];
  let engineCards = 0;
  for (const f of fs.readdirSync(path.join(ROOT, 'workshops')).filter((x) => /^engine-.*\.html$/.test(x))) {
    const html = read('workshops/' + f);
    if (/<meta name="robots" content="noindex/i.test(html)) continue;
    const list = [...html.matchAll(/<a href="[^"]+" class="course-card"[\s\S]*?<\/a>/g)];
    for (const [tag] of list) {
      engineCards++;
      if (!/class="hub-platform hub-platform--(chromebook-friendly|desktop-install-required)"/.test(tag)) engineProblems.push(f + ' platform');
      for (const label of BADGE_LABELS) if (!tag.includes('<b>' + label + '</b>')) engineProblems.push(f + ' missing ' + label);
      if ((tag.match(/class="hub-stage"/g) || []).length !== 5) engineProblems.push(f + ' stages');
    }
  }
  check('every engine hub card shows the four parent badges, platform badge and five stages', engineCards > 0 && engineProblems.length === 0, engineCards + ' cards; ' + engineProblems.slice(0, 5).join('; '));

  const parents = read('parents.html');
  check('parents page explains the four badges, Chromebook/Desktop badge and five stages',
    BADGE_LABELS.every((l) => parents.includes(l)) && parents.includes('Chromebook-Friendly') &&
    parents.includes('Desktop Install Required') && STAGE_LABELS.every((l) => parents.includes(l)) &&
    /free self-guided creative resource/i.test(parents));

  // Voice audit report and checks
  const voice = JSON.parse(read('content/voice-audit.json'));
  check('voice audit report records zero banned terms', voice.hitCount === 0 && Array.isArray(voice.hits) && voice.hits.length === 0 && voice.scannedFiles > 1000, voice.scannedFiles + ' files scanned');
  let auditOk = true;
  try { run(['scripts/audit-voice.js', '--check']); } catch (e) { auditOk = false; }
  check('voice audit --check passes', auditOk);
  let genOk = true;
  for (const args of [
    ['scripts/build-workshop-quality.js', '--check'],
    ['scripts/apply-workshop-quality-standard.js', '--check'],
    ['scripts/generate-workshop-catalogue.js', '--check'],
    ['scripts/generate-engine-hubs.js', '--check']
  ]) {
    try { run(args); } catch (e) { genOk = false; console.log('  generator check failed: ' + args.join(' ')); }
  }
  check('quality manifest, page stamper, catalogue and engine hubs are in sync', genOk);
}

async function browserChecks() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  // Low-memory validation: launch with a small V8 heap cap at a touch viewport.
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=192'] });

  const PAGES = [
    '/pages/workshop.html',
    '/workshops/blender-cube-workshop.html',
    '/workshops/gdevelop-pong-workshop.html',
    '/workshops/python-studio.html',
    '/workshops/my-first-3d-model.html',
    '/workshops/minecraft-first-item-mod.html',
    '/workshops/stormcrest-royale-workshop.html',
    '/workshops/engine-godot.html',
    '/parents.html'
  ];

  try {
    for (const url of PAGES) {
      const page = await browser.newPage();
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      await page.setViewport({ width: 768, height: 1024, hasTouch: true, isMobile: false, deviceScaleFactor: 1 });
      const resp = await page.goto(base + url, { waitUntil: 'load', timeout: 30000 });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      await new Promise((r) => setTimeout(r, 150));
      const info = await page.evaluate(({ stages, chars, badges }) => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        const wqs = document.querySelectorAll('.wqs');
        const w = wqs[0];
        const cardChecks = wqs.length ? {
          badges: [...w.querySelectorAll('.wqs-badge-label')].map(text),
          platform: text(w.querySelector('.wqs-platform strong')),
          stages: [...w.querySelectorAll('.wqs-stage strong')].map(text),
          chars: [...w.querySelectorAll('.wqs-stage span')].map(text),
          visible: w.getBoundingClientRect().height > 40
        } : null;
        const cards = [...document.querySelectorAll('#catalogueGrid .course-card')];
        const cardBad = cards.filter((c) => !c.querySelector('.course-platform-badge') ||
          !['Chromebook-Friendly', 'Desktop Install Required'].includes(text(c.querySelector('.course-platform-badge'))) ||
          (c.querySelectorAll('.course-fit-item').length !== 4) ||
          !badges.every((b) => text(c).includes(b)) ||
          (c.querySelectorAll('.course-stage').length !== 5) ||
          !stages.every((s) => text(c).includes(s))).length;
        const hubCards = [...document.querySelectorAll('.hub-section .course-card')];
        const hubBad = hubCards.filter((c) => !c.querySelector('.hub-platform') ||
          !badges.every((b) => text(c).includes(b)) ||
          (c.querySelectorAll('.hub-stage').length !== 5)).length;
        return {
          wqsCount: wqs.length,
          cardChecks,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          banned: /\b(teacher|teachers|mentor|mentors|tutor|tutors|tutoring)\b/i.test(document.body.innerText),
          cards: cards.length,
          cardBad,
          hubCards: hubCards.length,
          hubBad,
          heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null
        };
      }, { stages: STAGE_LABELS, chars: STAGE_CHARS, badges: BADGE_LABELS });
      const name = url + ' @768 touch low-memory';
      check(name + ' loads 200', !!resp && resp.status() === 200, String(resp && resp.status()));
      if (url === '/pages/workshop.html') {
        check(name + ' catalogue cards all carry the badges and stages', info.cards > 0 && info.cardBad === 0, info.cards + ' cards, ' + info.cardBad + ' bad');
      } else if (url.startsWith('/workshops/engine-')) {
        check(name + ' engine hub cards all carry the badges and stages', info.hubCards > 0 && info.hubBad === 0, info.hubCards + ' cards, ' + info.hubBad + ' bad');
      } else if (url !== '/parents.html') {
        check(name + ' quality panel renders with the badges and five stages',
          info.wqsCount === 1 && info.cardChecks && info.cardChecks.visible &&
          BADGE_LABELS.every((b) => info.cardChecks.badges.includes(b)) &&
          ['Chromebook-Friendly', 'Desktop Install Required'].includes(info.cardChecks.platform) &&
          STAGE_LABELS.every((s, i) => info.cardChecks.stages[i] === (i + 1) + '. ' + s) &&
          STAGE_CHARS.every((c, i) => info.cardChecks.chars[i] === c),
          JSON.stringify(info.cardChecks));
      }
      check(name + ' has no horizontal overflow', info.overflow <= 2, String(info.overflow));
      check(name + ' has no voice-audit terms in visible text', !info.banned);
      check(name + ' has no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      if (info.heap != null) check(name + ' stays light in the low-memory heap', info.heap < 170, info.heap + ' MB');
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}

(async () => {
  staticChecks();
  await browserChecks();
  console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error('FAIL workshop-quality-standard: ' + e.message);
  process.exit(1);
});
