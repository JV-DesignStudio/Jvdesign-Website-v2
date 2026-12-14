#!/usr/bin/env node
// tests/workshop-funnel-firing.js (A3532)
// A real canvas export must feed the local first-creation ledger and the GA4
// dataLayer, not just a synthetic JVDSFunnel call.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const ENGINE = fs.readFileSync(path.join(ROOT, 'workshop-canvas-engine.js'), 'utf8');
assert.ok(/localOnce\('first_save'/.test(ENGINE), 'canvas saveState records first_save');
assert.ok(/JVDSFunnel\.save\(\{ trigger: 'autosave' \}\)/.test(ENGINE), 'canvas saveState fires first_create_save');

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
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({ width: 390, height: 900 });
  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.clear();
      localStorage.setItem('jvds-cookie-consent', 'accepted');
      document.cookie = 'jvds-cookie-consent=accepted;path=/';
    } catch (e) {}
  });
  await page.setRequestInterception(true);
  page.on('request', (r) => /google-analytics|googletagmanager/i.test(r.url()) ? r.abort() : r.continue());
  try {
    await page.goto(base + '/workshops/defold-pong-workshop.html', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() => window.JVDSFunnel && document.querySelector('[data-on="CW.downloadGame"]'), { timeout: 30000 });
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => document.querySelector('[data-on="CW.downloadGame"]').click());
    await new Promise((r) => setTimeout(r, 500));
    const result = await page.evaluate(() => {
      let ledger = {};
      try { ledger = JSON.parse(localStorage.getItem('jvds_funnel_local') || '{}'); } catch (e) {}
      const dl = window.dataLayer || [];
      const count = (name) => dl.filter((a) => a && a[0] === 'event' && a[1] === name).length;
      return {
        first_export: (ledger.counts || {}).first_export || 0,
        first_create_export: count('first_create_export'),
        first_create_complete: count('first_create_complete')
      };
    });
    assert.ok(result.first_export >= 1, 'local ledger records first_export (' + result.first_export + ')');
    assert.ok(result.first_create_export >= 1, 'dataLayer records first_create_export (' + result.first_create_export + ')');
    assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR/i.test(e)), [], 'no page errors');
    console.log('PASS workshop-funnel-firing: canvas Download game records ' + JSON.stringify(result));
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error(e); process.exit(1); });