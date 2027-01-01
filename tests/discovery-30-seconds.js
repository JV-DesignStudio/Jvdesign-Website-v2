#!/usr/bin/env node
/*
 * tests/discovery-30-seconds.js (A3938)
 *
 * Reusable 30-second discovery check: can a parent and child land on the site
 * and launch a suitable project quickly across the main catalogue paths?
 * This is the automated half of the protocol in the studio docs. It walks four
 * real paths in a headless browser, clicks like a first-time visitor and times
 * landing -> project page, asserting under 30 seconds, no dead ends and no
 * console or page errors at 390 and 1440.
 *
 * Run: node tests/discovery-30-seconds.js [--write]
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const LIMIT_MS = 30000;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml' };

const PATHS = [
  { id: 'godot-first', label: 'Home to the Godot flagship path', landing: '/', pick: 'a[href="/workshops/engine-godot.html"]', then: null, expect: '/workshops/' },
  { id: 'workshop-hub', label: 'Workshops hub to a project', landing: '/pages/workshop.html', pick: '#catalogueGrid a.course-card', then: null, expect: '/workshops/' },
  { id: 'tools-hub', label: 'Tools hub to a tool', landing: '/create/index.html', pick: 'a[href^="/tools/"][href$=".html"]', then: null, expect: '/tools/' },
  { id: 'guides-hub', label: 'Guides hub to a guide', landing: '/guides/index.html', pick: 'a[href^="/workshops/"], a[href^="/tools/"], a[href^="/guides/"]', then: null, expect: '/workshops/' }
];

function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = path.join(ROOT, rel.endsWith('/') ? rel + 'index.html' : rel);
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('missing'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

async function clickVisible(page, selector) {
  try { await page.waitForSelector(selector, { timeout: 8000 }); } catch (e) { /* reported below */ }
  const href = await page.evaluate((sel) => {
    const els = [...document.querySelectorAll(sel)];
    const el = els.find((e) => e.offsetParent !== null) || els[0];
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const h = el.getAttribute('href');
    el.click();
    return h || 'clicked';
  }, selector);
  if (!href) return null;
  await new Promise((r) => setTimeout(r, 1800));
  return href;
}

async function runPath(browser, base, item, width) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  await page.setViewport({ width, height: width < 800 ? 844 : 900 });
  const t0 = Date.now();
  const start = await page.goto(base + item.landing, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null);
  const startOk = !!start && start.status() < 400;
  let clicks = 0;
  let landed = '';
  try {
    if (startOk) {
      if (await clickVisible(page, item.pick)) clicks++;
      if (item.then && await clickVisible(page, item.then)) clicks++;
      landed = new URL(page.url()).pathname;
    }
  } catch (e) { /* reported via landed */ }
  const ms = Date.now() - t0;
  const title = await page.title().catch(() => '');
  await page.close();
  const ok = startOk && ms < LIMIT_MS && landed.includes(item.expect) && errors.length === 0 && clicks > 0;
  return { id: item.id, label: item.label, width, ms, clicks, landed, title, errors: errors.slice(0, 2), ok };
}

(async () => {
  const server = await serve();
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const results = [];
  try {
    for (const item of PATHS) {
      for (const width of [1440, 390]) results.push(await runPath(browser, base, item, width));
    }
  } finally {
    await browser.close();
    server.close();
  }
  let failures = 0;
  for (const r of results) {
    if (!r.ok) failures++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id.padEnd(13) + r.width + 'px  ' + String(r.ms).padStart(5) + 'ms  clicks=' + r.clicks + '  -> ' + r.landed + (r.errors.length ? '  err=' + r.errors.join(' | ') : ''));
  }
  const worst = Math.max(...results.map((r) => r.ms));
  console.log(failures ? '\n' + failures + ' FAILED' : '\nALL DISCOVERY PATHS UNDER 30 SECONDS (worst ' + worst + 'ms)');
  if (process.argv.includes('--write')) {
    const out = path.join(ROOT, 'reports', 'discovery-30-seconds.json');
    fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), limitMs: LIMIT_MS, worstMs: worst, results }, null, 1));
    console.log('Wrote ' + out);
  }
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
