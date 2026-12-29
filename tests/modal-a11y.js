#!/usr/bin/env node
// Shared modal accessibility test: game-shell loads modal-a11y.js, every
// .modal-backdrop gets dialog semantics, Tab cycles inside an open modal and
// Escape closes it and restores focus to the opener.
// Run: node tests/modal-a11y.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  const file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 120)); });
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(base + '/games/cozy-cafe-match-game.html?test=1', { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => !!window.JVDSModalA11y, { timeout: 10000 });
    await page.waitForFunction(() => !!document.getElementById('giftBtn') && !!document.getElementById('giftModal'), { timeout: 10000 });
    check('game-shell loads modal-a11y.js on a game page', await page.evaluate(() => !!window.JVDSModalA11y && !!document.getElementById('jvds-modal-a11y-script')));
    const semantics = await page.evaluate(() => {
      window.JVDSModalA11y.sync();
      const modals = [...document.querySelectorAll('.modal-backdrop')];
      return {
        count: modals.length,
        allDialog: modals.every((m) => m.getAttribute('role') === 'dialog' && m.getAttribute('aria-modal') === 'true'),
        allLabelled: modals.every((m) => !!(m.getAttribute('aria-labelledby') || m.getAttribute('aria-label'))),
        titles: modals.filter((m) => m.getAttribute('aria-labelledby')).length
      };
    });
    check('every modal-backdrop gets dialog semantics and a label', semantics.count >= 5 && semantics.allDialog && semantics.allLabelled, JSON.stringify(semantics));

    await page.evaluate(() => {
      const opener = document.getElementById('giftBtn');
      opener.focus();
      document.getElementById('giftModal').classList.add('show');
    });
    await new Promise((r) => setTimeout(r, 150));
    const opened = await page.evaluate(() => {
      const modal = document.getElementById('giftModal');
      return {
        open: modal.classList.contains('show'),
        role: modal.getAttribute('role'),
        modal: modal.getAttribute('aria-modal'),
        labelledby: modal.getAttribute('aria-labelledby'),
        inside: modal.contains(document.activeElement),
        active: document.activeElement && (document.activeElement.id || document.activeElement.tagName)
      };
    });
    check('opening a modal upgrades it and moves focus inside', opened.open && opened.role === 'dialog' && opened.modal === 'true' && opened.labelledby === 'giftTitle' && opened.inside, JSON.stringify(opened));

    const tabResult = await page.evaluate(() => {
      const modal = document.getElementById('giftModal');
      const items = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.offsetParent !== null);
      if (items.length < 2) return { ok: false, reason: 'not enough controls', count: items.length };
      items[items.length - 1].focus();
      return { ok: document.activeElement === items[items.length - 1], first: items[0].id || items[0].textContent.trim(), count: items.length };
    });
    await page.keyboard.press('Tab');
    const afterTab = await page.evaluate(() => {
      const modal = document.getElementById('giftModal');
      const items = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.offsetParent !== null);
      return { wrappedToFirst: document.activeElement === items[0], active: document.activeElement && (document.activeElement.id || document.activeElement.tagName) };
    });
    check('Tab cycles from the last modal control to the first', tabResult.ok && afterTab.wrappedToFirst, JSON.stringify({ tabResult, afterTab }));
    await page.keyboard.down('Shift');
    await page.keyboard.press('Tab');
    await page.keyboard.up('Shift');
    const afterShiftTab = await page.evaluate(() => {
      const modal = document.getElementById('giftModal');
      const items = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.offsetParent !== null);
      return document.activeElement === items[items.length - 1];
    });
    check('Shift+Tab cycles back to the last modal control', afterShiftTab);

    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 150));
    const closed = await page.evaluate(() => ({
      open: document.getElementById('giftModal').classList.contains('show'),
      focus: document.activeElement && document.activeElement.id
    }));
    check('Escape closes the modal and restores focus to the opener', !closed.open && closed.focus === 'giftBtn', JSON.stringify(closed));
    check('no page or console errors on the modal test page', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.close();

    // Another game page also gets the shared helper without errors.
    const page2 = await browser.newPage();
    const errors2 = [];
    page2.on('pageerror', (e) => errors2.push(e.message));
    await page2.goto(base + '/games/candy_kingdom.html?test=1', { waitUntil: 'load', timeout: 30000 });
    await page2.waitForFunction(() => !!window.JVDSModalA11y, { timeout: 10000 }).catch(() => {});
    check('a second game page loads the shared modal helper', await page2.evaluate(() => !!window.JVDSModalA11y));
    check('second game page has no page errors', errors2.length === 0, errors2.slice(0, 2).join(' | '));
    await page2.close();
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nALL MODAL A11Y CHECKS PASSED');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
