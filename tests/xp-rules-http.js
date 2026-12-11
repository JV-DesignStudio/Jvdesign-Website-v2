#!/usr/bin/env node
/*
 * tests/xp-rules-http.js
 * XP rules page: modern hero with a Lumo callout, every rules section and table
 * intact, no sideways page scroll and no page errors at 390 and 1440.
 * Run: node tests/xp-rules-http.js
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
      await page.goto(base + '/pages/xp-rules.html', { waitUntil: 'load', timeout: 30000 });
      await sleep(200);
      const info = await page.evaluate(() => ({
        title: document.title,
        body: document.body.textContent || '',
        sections: document.querySelectorAll('.rules-section').length,
        tables: document.querySelectorAll('.rules-table').length,
        hasHeroChar: !!document.querySelector('.xp-hero .hero-char img'),
        hasMyStudio: !!document.querySelector('a[href="/me.html"]'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      check(width + 'px: XP rules page loads', /XP/i.test(info.title) && info.title.length > 5, info.title);
      check(width + 'px: Lumo callout present', /Lumo says/.test(info.body) && info.hasHeroChar, String(info.hasHeroChar));
      check(width + 'px: all rules sections present', info.sections >= 6, String(info.sections));
      check(width + 'px: all rules tables present', info.tables >= 6, String(info.tables));
      check(width + 'px: My Studio link kept', info.hasMyStudio);
      check(width + 'px: no sideways scrolling', info.overflow <= 2, String(info.overflow));
      check(width + 'px: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  });
  console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL XP RULES HTTP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
