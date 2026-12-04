#!/usr/bin/env node
/*
 * tests/call-of-the-cards-drag-http.js
 *
 * Proves the hand still works three ways: pointer drag onto the field,
 * click/tap selection, and keyboard Enter on a focused card.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
let failures = 0;
const ok = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'], protocolTimeout: 30000 });
  try {
    for (const vp of [{ name: '390px', width: 390, height: 844, mobile: true }, { name: '1200px', width: 1200, height: 900, mobile: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.mobile, hasTouch: vp.mobile });
      await page.goto(base + '/games/call_of_the_cards.html', { waitUntil: 'load', timeout: 30000 });
      await sleep(400);
      await page.evaluate(() => document.querySelector('.mode-btn.mode-ai').click());
      await sleep(600);

      const info = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#playerHand .coc-card')];
        const card = [...cards].reverse().find((c) => c.classList.contains('is-playable'));
        const field = document.getElementById('playerFieldCards');
        if (!card || !field) return null;
        const cr = card.getBoundingClientRect();
        const fr = field.getBoundingClientRect();
        return {
          hand: game.state.p1.hand.length,
          field: game.state.p1.field.length,
          discard: game.state.p1.discard.length,
          card: { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 },
          drop: { x: fr.left + fr.width / 2, y: fr.top + Math.min(40, fr.height / 2) }
        };
      });
      ok(vp.name + ': hand deals a playable card', !!info, info ? '' : 'none');
      if (!info) { await page.close(); continue; }

      await page.mouse.move(info.card.x, info.card.y);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(
          info.card.x + (info.drop.x - info.card.x) * i / 12,
          info.card.y + (info.drop.y - info.card.y) * i / 12
        );
        await sleep(16);
      }
      const hover = await page.evaluate(() => !!document.querySelector('[data-dropzone].is-drop-hover'));
      ok(vp.name + ': drop zone highlights mid-drag', hover);
      await page.mouse.up();
      await sleep(450);

      const after = await page.evaluate(() => ({
        hand: game.state.p1.hand.length,
        field: game.state.p1.field.length,
        discard: game.state.p1.discard.length,
        log: game.state.log[0] || '',
        ghost: !!document.querySelector('.coc-card--ghost'),
        dragging: document.body.classList.contains('coc-hand-dragging')
      }));
      ok(vp.name + ': drag plays a card', after.hand < info.hand || after.field > info.field || after.discard > info.discard, JSON.stringify({ before: info, after }));
      ok(vp.name + ': drag leaves no ghost', !after.ghost && !after.dragging);
      ok(vp.name + ': drag is logged', after.log.length > 0, after.log.slice(0, 60));

      await page.evaluate(() => { if (game && game.state) { game.state.p1.gold = 20; game.emit(); } });
      await sleep(120);
      const clickable = await page.evaluate(() => {
        const card = [...document.querySelectorAll('#playerHand .coc-card')].find((c) => !c.classList.contains('is-unaffordable'));
        if (!card) return false;
        card.click();
        return !document.getElementById('actionPanel').hidden;
      });
      ok(vp.name + ': click/tap still opens the action bar', clickable);
      await page.evaluate(() => document.getElementById('actionPanel').hidden = true);

      const focused = await page.evaluate(() => {
        const card = [...document.querySelectorAll('#playerHand .coc-card')].find((c) => !c.classList.contains('is-unaffordable'));
        if (!card) return false;
        card.focus();
        return document.activeElement === card;
      });
      await page.keyboard.press('Enter');
      await sleep(150);
      const keyboardPanel = await page.evaluate(() => !document.getElementById('actionPanel').hidden);
      ok(vp.name + ': keyboard Enter opens the action bar', focused && keyboardPanel);
      ok(vp.name + ': no page or console errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILED' : '\nCall of the Cards hand interaction: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
