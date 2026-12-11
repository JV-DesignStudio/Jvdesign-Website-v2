#!/usr/bin/env node
/*
 * tests/merch-http.js
 * Merch shop (coming soon) page: modern token hero with an Ember callout, the
 * three info cards and working newsletter/books links, no sideways scroll and
 * no page errors at 390 and 1440. Run: node tests/merch-http.js
 */
const { withServer } = require('./story-run-harness.cjs');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await withServer(async ({ base, browser }) => {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewport({ width, height, isMobile: width < 700 });
      await page.goto(base + '/pages/merch.html', { waitUntil: 'load', timeout: 30000 });
      await sleep(200);
      const info = await page.evaluate(() => ({
        title: document.title,
        body: document.body.textContent || '',
        cards: document.querySelectorAll('.merch-card').length,
        hasHeroChar: !!document.querySelector('.merch-hero .hero-char img'),
        newsletter: !!document.querySelector('a[href*="newsletter"]'),
        books: !!document.querySelector('a[href="/books"]'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      check(width + 'px: merch page loads', /Merch/i.test(info.title) && info.title.length > 5, info.title);
      check(width + 'px: coming-soon copy kept', /on its way/i.test(info.body));
      check(width + 'px: Ember callout present', /Ember says/.test(info.body) && info.hasHeroChar, String(info.hasHeroChar));
      check(width + 'px: three info cards', info.cards === 3, String(info.cards));
      check(width + 'px: newsletter and books links present', info.newsletter && info.books);
      check(width + 'px: no sideways scrolling', info.overflow <= 2, String(info.overflow));
      check(width + 'px: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  });
  console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL MERCH HTTP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
