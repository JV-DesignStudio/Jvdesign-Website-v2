#!/usr/bin/env node
/*
 * tests/videos-http.js
 * Videos page: modern hero with a character callout, both channel sections and
 * a working video grid (cards built by the inline script), no sideways scroll
 * and no page errors at 390 and 1440. Run: node tests/videos-http.js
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
      await page.goto(base + '/pages/videos.html', { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction(() => document.querySelectorAll('#studioGrid .v-card').length > 0, { timeout: 15000 }).catch(() => {});
      await sleep(200);
      const info = await page.evaluate(() => ({
        title: document.title,
        body: document.body.textContent || '',
        studioCards: document.querySelectorAll('#studioGrid .v-card').length,
        gamingCards: document.querySelectorAll('#gamingGrid .v-card').length,
        hasStudioSection: !!document.getElementById('studio-youtube'),
        hasGamingSection: !!document.getElementById('gaming-youtube'),
        hasHeroChar: !!document.querySelector('.videos-hero .hero-char img'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      check(width + 'px: videos page loads', /Videos/i.test(info.title) && info.title.length > 5, info.title);
      check(width + 'px: Pip callout present', /Pip says/.test(info.body) && info.hasHeroChar, String(info.hasHeroChar));
      check(width + 'px: both channel sections present', info.hasStudioSection && info.hasGamingSection);
      check(width + 'px: video cards built', info.studioCards > 0 && info.gamingCards > 0, info.studioCards + '/' + info.gamingCards);
      check(width + 'px: no sideways scrolling', info.overflow <= 2, String(info.overflow));
      check(width + 'px: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  });
  console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL VIDEOS HTTP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
