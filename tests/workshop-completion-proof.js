#!/usr/bin/env node
// tests/workshop-completion-proof.js (A3532)
// Every tutorial must offer a proof path, not only a tick: an evidence block,
// a download/export control, or the canvas download. Sample 10 in the browser.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const REGISTRY = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-completion.json'), 'utf8'));
const PROOF = /ws-evidence|data-workshop-evidence|download|export|downloadGame|downloadProject|projectCode|CW\.download|data-on=["'][^"']*(?:save|export|download)/i;
const tutorials = REGISTRY.workshops.filter((w) => w.mode !== 'reference');
const missing = [];
for (const w of tutorials) {
  let src = fs.readFileSync(path.join(ROOT, w.page), 'utf8');
  let m;
  const re = /\/assets\/js\/inline\/([A-Za-z0-9._-]+\.js)/g;
  while ((m = re.exec(src))) {
    try { src += '\n' + fs.readFileSync(path.join(ROOT, 'assets', 'js', 'inline', m[1]), 'utf8'); } catch (e) {}
  }
  if (w.mode === 'canvas' || /workshop-canvas-engine\.js/.test(src)) {
    src += '\n' + fs.readFileSync(path.join(ROOT, 'workshop-canvas-engine.js'), 'utf8');
  }
  if (!PROOF.test(src)) missing.push(w.id);
}
assert.deepEqual(missing, [], 'tutorials with no proof path: ' + missing.join(', '));
console.log('PASS completion-proof static: ' + tutorials.length + ' tutorials have a proof path');

const SAMPLE = [
  'defold-pong-workshop', 'roblox-obby-workshop', 'scratch-platformer-workshop',
  'pico8-pong-workshop', 'roblox-smoothie-shop-workshop', 'godot-rally-workshop',
  'blender-animation-workshop', 'build-a-game-15-min', 'roblox-creator-journey',
  'roblox-pirate-workshop'
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const failed = [];
  try {
    for (const id of SAMPLE) {
      const w = tutorials.find((x) => x.id === id);
      if (!w) { failed.push(id + ' (not in registry)'); continue; }
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 900 });
      await page.goto(base + '/' + w.page, { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 700));
      const ok = await page.evaluate((mode) => {
        const sels = mode === 'canvas'
          ? ['.cw-btn-dl', '[data-on="CW.downloadGame"]', '.cw-project-dl']
          : ['[data-workshop-evidence]', '.ws-evidence', 'a[download]', '[data-on*="export"]', '[data-on*="download"]'];
        return sels.some((s) => !!document.querySelector(s));
      }, w.mode);
      if (!ok) failed.push(id + ' (' + w.mode + ')');
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  assert.deepEqual(failed, [], 'sample pages with no visible proof control: ' + failed.join(', '));
  console.log('PASS completion-proof browser: ' + SAMPLE.length + ' sampled tutorials show a proof control');
})().catch((e) => { console.error(e); process.exit(1); });