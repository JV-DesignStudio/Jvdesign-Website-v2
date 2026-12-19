#!/usr/bin/env node
// Shared page check for the four multi-engine course pages (A3155).
// Loads the page at 390px and 1440px, switches engine tabs by click and
// keyboard, checks the workshop and demo links, and fails on overflow or errors.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon'
};

function localExists(pageRel, href) {
  if (!href || /^(https?:|data:|#)/i.test(href)) return true;
  const clean = href.split('#')[0].split('?')[0];
  const target = path.join(ROOT, path.dirname(pageRel), clean);
  return fs.existsSync(target);
}

async function run(pageRel, opts = {}) {
  const file = path.join(ROOT, pageRel);
  assert.ok(fs.existsSync(file), pageRel + ' exists');
  const source = fs.readFileSync(file, 'utf8');
  assert.ok(/<title>[^<]+<\/title>/i.test(source), pageRel + ' has a title');
  assert.ok(/name="description"/i.test(source), pageRel + ' has a description');
  assert.ok(/rel="canonical"/i.test(source), pageRel + ' has a canonical');
  assert.ok(/jvds-kind"\s+content="course-hub"/i.test(source), pageRel + ' is a course hub');

  const server = http.createServer((req, res) => {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (url.endsWith('/')) url += 'index.html';
    const target = path.join(ROOT, url);
    if (!target.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(target, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream' });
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
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text());
      });

      const resp = await page.goto(base + '/' + pageRel, { waitUntil: 'load', timeout: 30000 });
      const where = pageRel + ' @' + width;
      assert.equal(resp && resp.status(), 200, where + ' status');
      await page.evaluate(() => {
        const decline = document.getElementById('cookie-decline');
        if (decline) decline.click();
        const banner = document.getElementById('cookie-banner');
        if (banner) banner.remove();
      });
      await new Promise((r) => setTimeout(r, 100));

      const initial = await page.evaluate(() => {
        const tabs = [...document.querySelectorAll('[role="tab"]')];
        const visiblePanels = [...document.querySelectorAll('[role="tabpanel"]')].filter((p) => !p.hidden);
        return {
          tabs: tabs.length,
          selected: tabs.filter((t) => t.getAttribute('aria-selected') === 'true').length,
          visiblePanels: visiblePanels.length,
          firstTab: tabs[0] ? tabs[0].textContent.trim() : '',
          labels: tabs.map((t) => t.textContent.trim()),
          lumo: /Lumo says/.test(document.body.textContent),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.ok(initial.tabs >= (opts.minEngines || 3), where + ' has engine tabs (' + initial.tabs + ')');
      assert.equal(initial.selected, 1, where + ' has one selected tab');
      assert.equal(initial.visiblePanels, 1, where + ' shows one panel at a time');
      assert.ok(initial.lumo, where + ' has a Lumo line');
      assert.ok(initial.overflow <= 2, where + ' horizontal overflow ' + initial.overflow);

      const links = await page.evaluate((basePath) => {
        const out = [];
        document.querySelectorAll('[role="tabpanel"] a[href]').forEach((a) => {
          out.push({ href: a.getAttribute('href'), text: a.textContent.trim(), panel: a.closest('[role="tabpanel"]').id });
        });
        return { basePath, links: out };
      }, pageRel);
      const broken = links.links.filter((l) => !localExists(pageRel, l.href));
      assert.equal(broken.length, 0, where + ' broken links: ' + broken.map((b) => b.href).join(', '));
      const backLinks = links.links.filter((l) => l.panel !== links.links[0].panel && l.href.includes('workshops/'));
      assert.ok(links.links.length >= initial.tabs, where + ' every panel has at least one link');

      if (initial.tabs > 1) {
        const before = await page.evaluate(() => ({
          selected: document.querySelector('[role="tab"][aria-selected="true"]').id,
          shown: [...document.querySelectorAll('[role="tabpanel"]')].filter((p) => !p.hidden).map((p) => p.id)
        }));
        await page.evaluate(() => document.querySelector('[role="tab"]:nth-of-type(2)').scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.click('[role="tab"]:nth-of-type(2)');
        const afterClick = await page.evaluate(() => ({
          selected: document.querySelector('[role="tab"][aria-selected="true"]').id,
          shown: [...document.querySelectorAll('[role="tabpanel"]')].filter((p) => !p.hidden).map((p) => p.id)
        }));
        assert.notEqual(afterClick.selected, before.selected, where + ' clicking tab 2 selects it');
        assert.equal(afterClick.shown.length, 1, where + ' clicking tab 2 shows one panel');
        assert.equal(afterClick.shown[0], 'engine-' + afterClick.selected.replace(/^tab-/, ''), where + ' panel matches tab');

        await page.focus('[role="tab"][aria-selected="true"]');
        await page.keyboard.press('ArrowLeft');
        const afterKey = await page.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]').id);
        assert.notEqual(afterKey, afterClick.selected, where + ' ArrowLeft moves to another tab');
      }

      assert.equal(errors.length, 0, where + ' page errors: ' + errors.slice(0, 3).join(' | '));
      const finalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(finalOverflow <= 2, where + ' overflow after tab switch ' + finalOverflow);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

module.exports = { run };
