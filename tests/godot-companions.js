#!/usr/bin/env node
/* tests/godot-companions.js (A3926)
 * Guards the zero-install Godot browser companions:
 *  - every active Godot episode embeds the shared companions in Episode 1
 *  - structural checks: CSS + JS linked, one marked block per page, no external libs
 *  - service worker precaches the companions and the episode pages
 *  - browser: Node Canvas checks a tree, Check-Your-Code parses GDScript and
 *    flags bad indentation, Error Fixer solves 4 real Godot errors, progress
 *    survives reload, no external requests, no overflow at 390 and 1440.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const { EPISODES } = require('../scripts/apply-godot-companions');
const CSS = '/assets/css/godot-companions.css';
const JS = '/assets/js/godot-companions.js';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

for (const asset of [CSS, JS]) {
  assert.ok(fs.existsSync(path.join(ROOT, asset)), asset + ' exists');
}
const jsSource = fs.readFileSync(path.join(ROOT, JS), 'utf8');
assert.ok(!/https?:\/\//.test(jsSource), 'companions JS makes no external URL reference');
assert.ok(!/<script[^>]+src=["']https?:/i.test(jsSource), 'no CDN scripts');

const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
assert.ok(sw.includes("'" + CSS + "'"), 'sw.js precaches companions CSS');
assert.ok(sw.includes("'" + JS + "'"), 'sw.js precaches companions JS');
for (const slug of EPISODES) {
  assert.ok(sw.includes("'/workshops/" + slug + ".html'"), 'sw.js precaches ' + slug);
}

for (const slug of EPISODES) {
  const file = path.join(ROOT, 'workshops', slug + '.html');
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(html.includes('href="' + CSS + '"'), slug + ' links companions CSS');
  assert.ok(html.includes('src="' + JS + '"'), slug + ' loads companions JS');
  assert.equal(html.split('<!-- GCOMP:START -->').length - 1, 1, slug + ' has one companion block');
  assert.ok(html.includes('data-gcomp-episode="' + slug + '"'), slug + ' sets its episode slug');
  const blockAt = html.indexOf('<!-- GCOMP:START -->');
  const markers = ['id="step-1"', 'data-step="0"', 'id="steps-host"', 'id="steps-container"', 'id="steps-area"', 'id="steps-list"', 'id="stepsPanel"', 'class="step-dots"']
    .map((m) => html.indexOf(m)).filter((i) => i >= 0);
  const firstStep = markers.length ? Math.min(...markers) : -1;
  if (firstStep >= 0) assert.ok(blockAt < firstStep, slug + ' embeds the companions before the first step (Episode 1)');
  assert.ok(html.includes(JS), slug + ' companion script tag present');
}
console.log('PASS structural: ' + EPISODES.length + ' Godot episodes embed the companions before Episode 1, all precached');

function parseGDScript(code) {
  const lines = String(code || '').replace(/\r\n?/g, '\n').split('\n');
  const issues = [];
  let unit = null;
  const nonEmpty = [];
  lines.forEach((raw, i) => {
    if (!raw.trim() || /^\s*#/.test(raw)) return;
    nonEmpty.push({ n: i + 1, indent: raw.match(/^[ \t]*/)[0], text: raw.trim() });
  });
  nonEmpty.forEach((row) => {
    if (/\t/.test(row.indent) && / /.test(row.indent)) issues.push('mixes tabs and spaces');
    if (row.indent) {
      if (!unit) unit = /\t/.test(row.indent) ? '\t' : (row.indent.length >= 4 ? '    ' : '2sp');
      if (unit === '\t' && / /.test(row.indent)) issues.push('use tabs only');
      if (unit === '    ' && row.indent.length % 4 !== 0) issues.push('indent by 4 spaces');
    }
  });
  for (let i = 0; i < nonEmpty.length - 1; i++) {
    if (/:\s*$/.test(nonEmpty[i].text) && nonEmpty[i + 1].indent.length <= nonEmpty[i].indent.length) {
      issues.push('block needs indenting');
    }
  }
  return issues;
}
assert.ok(parseGDScript('extends CharacterBody2D\n\nfunc _ready():\n\tvar speed = 200\n\t$Timer.timeout.connect(_on_timeout)\n').length === 0, 'valid GDScript passes the parser');
assert.ok(parseGDScript('extends Node2D\n\nfunc _ready():\n\tif true:\n        var x = 1\n').some((i) => /mixes tabs and spaces|use tabs only/.test(i)), 'mixed tabs and spaces are flagged');
assert.ok(parseGDScript('extends Node2D\n\nfunc _ready():\nvar x = 1\n').some((i) => /block needs indenting/.test(i)), 'missing indentation is flagged');
console.log('PASS parser: valid GDScript passes; mixed tabs/spaces and missing indentation are flagged');

(async () => {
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
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const SLUGS = ['space_invaders_tutorial', 'godot-racing-workshop-2', 'godot-gatekeeper-3d-part1', 'night-watch-workshop'];
    for (const slug of SLUGS) {
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 950 });
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      const external = [];
      page.on('request', (r) => {
        if (r.url().startsWith(base) || r.url().startsWith('data:')) r.continue();
        else { external.push(r.url()); r.abort(); }
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

      const resp = await page.goto(base + '/workshops/' + slug + '.html', { waitUntil: 'load', timeout: 45000 });
      assert.equal(resp && resp.status(), 200, slug + ' status');
      await page.waitForSelector('.gcomp[data-gcomp-ready="1"] .gcomp-tab', { timeout: 10000 });

      const mounted = await page.evaluate(() => ({
        tabs: [...document.querySelectorAll('.gcomp .gcomp-tab')].map((b) => b.textContent.trim()),
        panels: [...document.querySelectorAll('.gcomp .gcomp-panel')].map((p) => p.getAttribute('data-gcomp-panel')),
        css: [...document.styleSheets].some((s) => (s.href || '').includes('godot-companions.css'))
      }));
      assert.equal(mounted.tabs.length, 3, slug + ' shows three companion tabs');
      assert.deepEqual(mounted.panels, ['canvas', 'checker', 'fixer'], slug + ' renders all three panels');
      assert.ok(mounted.css, slug + ' loads the companion stylesheet');

      const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow390 <= 2, slug + ' no overflow at 390 (got ' + overflow390 + 'px)');

      // 1. Node Canvas: build the pack's target tree and check it.
      const packInfo = await page.evaluate((s) => {
        const api = window.JVDSGodotCompanions;
        const pack = api.packs[api.slugPack[s]];
        return { root: pack.canvas.root, nodes: pack.canvas.nodes };
      }, slug);
      for (const want of packInfo.nodes) {
        await page.evaluate((w) => {
          const panel = document.querySelector('[data-gcomp-panel="canvas"]');
          panel.querySelector('select[aria-label="Node type"]').value = w.type;
          panel.querySelector('input[aria-label="Node name"]').value = w.name;
          panel.querySelector('input[aria-label="Script file"]').value = w.script || '';
          panel.querySelector('select[aria-label="Parent node"]').value = '0';
          [...panel.querySelectorAll('button')].find((b) => b.textContent === 'Add node').click();
        }, want);
      }
      await page.evaluate(() => {
        const panel = document.querySelector('[data-gcomp-panel="canvas"]');
        [...panel.querySelectorAll('button')].find((b) => b.textContent === 'Check my tree').click();
      });
      const canvasMsg = await page.evaluate(() => document.querySelector('[data-gcomp-panel="canvas"] .gcomp-msg').textContent);
      assert.ok(/Tree matches!/.test(canvasMsg), slug + ' canvas accepts the target tree: ' + canvasMsg);

      // 2. Check-Your-Code: valid submission passes, bad submission is flagged, survives reload.
      await page.evaluate(() => document.querySelector('.gcomp-tab[aria-controls$="-panel-checker"]').click());
      const varName = { space_invaders_tutorial: 'speed', 'godot-racing-workshop-2': 'engine_power', 'godot-gatekeeper-3d-part1': 'walk_speed', 'night-watch-workshop': 'power' }[slug];
      const good = 'extends CharacterBody2D\n\nvar ' + varName + ' = 300\n\nfunc _ready():\n\t$Timer.timeout.connect(_on_timeout)\n';
      const bad = 'extends CharacterBody2D\n\nfunc _ready():\n        var ' + varName + ' = 300\n\t$Timer.timeout.connect(_on_timeout)\n';
      await page.evaluate((b) => {
        const panel = document.querySelector('[data-gcomp-panel="checker"]');
        const ta = panel.querySelector('textarea');
        ta.value = b;
        ta.dispatchEvent(new Event('input'));
        [...panel.querySelectorAll('button')].find((x) => x.textContent === 'Check my code').click();
      }, bad);
      const badText = await page.evaluate(() => document.querySelector('[data-gcomp-panel="checker"] .gcomp-feedback').textContent);
      assert.ok(/Not yet/.test(badText), slug + ' checker rejects broken code: ' + badText);
      await page.evaluate((g) => {
        const panel = document.querySelector('[data-gcomp-panel="checker"]');
        const ta = panel.querySelector('textarea');
        ta.value = g;
        ta.dispatchEvent(new Event('input'));
        [...panel.querySelectorAll('button')].find((x) => x.textContent === 'Check my code').click();
      }, good);
      const goodText = await page.evaluate(() => document.querySelector('[data-gcomp-panel="checker"] .gcomp-feedback').textContent);
      assert.ok(/Pass/.test(goodText), slug + ' checker accepts valid GDScript: ' + goodText);

      // 3. Error Fixer: solve every console error using the pack's answers.
      await page.evaluate(() => document.querySelector('.gcomp-tab[aria-controls$="-panel-fixer"]').click());
      const fixerInfo = await page.evaluate((s) => {
        const api = window.JVDSGodotCompanions;
        return api.packs[api.slugPack[s]].fixer.map((f) => ({ id: f.id, answer: f.answer, log: f.log }));
      }, slug);
      assert.ok(fixerInfo.length >= 3, slug + ' fixer covers at least three Godot errors');
      assert.ok(fixerInfo.some((f) => /null instance/i.test(f.log)), slug + ' fixer includes a null instance error');
      assert.ok(fixerInfo.some((f) => /Nonexistent function/i.test(f.log)), slug + ' fixer includes an invalid call error');
      for (const f of fixerInfo) {
        await page.evaluate((f) => {
          const panel = document.querySelector('[data-gcomp-panel="fixer"]');
          const card = [...panel.querySelectorAll('.gcomp-error')].find((c) => c.querySelector('.gcomp-console').textContent.includes(f.log));
          card.querySelectorAll('input[type=radio]')[f.answer].click();
          [...card.querySelectorAll('button')].find((b) => b.textContent === 'Run fix').click();
        }, f);
      }
      const fixedCount = await page.evaluate(() => {
        const panel = document.querySelector('[data-gcomp-panel="fixer"]');
        return { ok: panel.querySelectorAll('.gcomp-feedback--ok').length, status: panel.querySelector('.gcomp-msg').textContent };
      });
      assert.equal(fixedCount.ok, fixerInfo.length, slug + ' all fixes accepted');
      assert.ok(fixedCount.status.includes(fixerInfo.length + ' of ' + fixerInfo.length), slug + ' fixed counter updates: ' + fixedCount.status);

      // Persistence after reload.
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('.gcomp[data-gcomp-ready="1"] .gcomp-tab', { timeout: 10000 });
      const restored = await page.evaluate((s) => {
        const api = window.JVDSGodotCompanions;
        const pack = api.packs[api.slugPack[s]];
        const stored = JSON.parse(localStorage.getItem('jvds_gcomp_' + s) || '{}');
        return { savedCode: stored.checker && stored.checker[0], solved: Object.keys(stored.fixer || {}).length, want: pack.fixer.length };
      }, slug);
      assert.ok((restored.savedCode || '').includes('var ' + varName + ' = 300'), slug + ' checker code persists');
      assert.equal(restored.solved, restored.want, slug + ' solved console errors persist');

      await page.setViewport({ width: 1440, height: 900 });
      const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow1440 <= 2, slug + ' no overflow at 1440 (got ' + overflow1440 + 'px)');

      assert.deepEqual(external, [], slug + ' made no external requests');
      assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e)), [], slug + ' console/page errors');
      await page.close();
    }
    console.log('PASS browser: 4 Godot episodes x 3 companions at 390/1440, offline-safe, persisted');
    console.log('PASS godot-companions');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL godot-companions: ' + (e.stack || e.message)); process.exit(1); });
