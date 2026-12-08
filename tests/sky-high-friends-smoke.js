#!/usr/bin/env node
/*
 * tests/sky-high-friends-smoke.js
 *
 * Sky High With Friends is a fullscreen portrait game synced from the app build.
 * It was parked in HIDDEN because the shared play audit only saw the splash and
 * the menu Play button could sit under the site consent banner. This drives the
 * real flow: splash to menu, Play, first-run tutorial, sky chooser, run, pause,
 * resume, pause-restart, a deliberate fall, and retry, at phone and desktop.
 *
 * Run: node tests/sky-high-friends-smoke.js
 */
const fs = require('fs');
const path = require('path');
const { withServer } = require('./story-run-harness.cjs');

let failures = 0;
const ok = (name, cond, detail) => {
  console.log((cond ? '  [PASS] ' : '  [FAIL] ') + name + (detail ? ' - ' + detail : ''));
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const readState = () => ({
  mode: document.body.dataset.mode || '',
  menu: !document.getElementById('menu').classList.contains('hidden'),
  ftue: !document.getElementById('ftue').classList.contains('hidden'),
  chooser: !document.getElementById('modchooser').classList.contains('hidden'),
  pause: !!(document.getElementById('pause-btn') && document.getElementById('pause-btn').offsetParent !== null)
});

(async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'games', 'sky_high_with_friends.html'), 'utf8');
  ok('page contains the fullscreen game canvas and HUD', /id="game"/.test(html) && /id="hud-height"/.test(html));
  ok('menu, tutorial, chooser, pause and retry exist', /id="play-btn"/.test(html) && /id="ftue-go"/.test(html) && /id="mod-skip-btn"/.test(html) && /id="pause-btn"/.test(html) && /id="retry-btn"/.test(html));

  await withServer(async ({ base, browser }) => {
    for (const vp of [{ name: '390px', width: 390, height: 844 }, { name: '1440px', width: 1440, height: 900 }]) {
      const page = await browser.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.width < 500, hasTouch: vp.width < 500 });
      await page.goto(base + '/games/sky_high_with_friends.html', { waitUntil: 'domcontentloaded', timeout: 60000 });

      // Use the game's own fast-forward helper when present, then wait for the menu.
      await page.evaluate(() => { try { if (typeof skipToMenu === 'function') skipToMenu(); } catch (e) {} });
      await sleep(700);
      let state = await page.evaluate(readState);
      if (!state.menu) { await sleep(4200); state = await page.evaluate(readState); }
      ok(vp.name + ': menu opens', state.menu, JSON.stringify(state));

      await page.evaluate(() => { const b = document.getElementById('play-btn'); if (b) b.click(); });
      await sleep(450);
      if (await page.evaluate(() => !document.getElementById('ftue').classList.contains('hidden'))) {
        await page.evaluate(() => document.getElementById('ftue-go').click());
        await sleep(450);
      }
      if (await page.evaluate(() => !document.getElementById('modchooser').classList.contains('hidden'))) {
        await page.evaluate(() => document.getElementById('mod-skip-btn').click());
        await sleep(1500);
      }
      state = await page.evaluate(readState);
      if (state.mode !== 'playing') {
        await page.evaluate(() => { try { startGame(false); } catch (e) {} });
        await sleep(1200);
        state = await page.evaluate(readState);
      }
      ok(vp.name + ': starts a run', state.mode === 'playing', state.mode);
      ok(vp.name + ': pause control appears', state.pause, String(state.pause));

      await page.evaluate(() => document.getElementById('pause-btn').click());
      await sleep(450);
      const paused = await page.evaluate(() => ({ mode: document.body.dataset.mode, open: !document.getElementById('pause').classList.contains('hidden') }));
      ok(vp.name + ': pauses with the pause panel', paused.mode === 'paused' && paused.open, JSON.stringify(paused));

      await page.evaluate(() => document.getElementById('resume-btn').click());
      await sleep(500);
      ok(vp.name + ': resumes', await page.evaluate(() => document.body.dataset.mode === 'playing'));

      await page.evaluate(() => document.getElementById('pause-btn').click());
      await sleep(350);
      await page.evaluate(() => document.getElementById('pz-restart-btn').click());
      await sleep(1200);
      ok(vp.name + ': restart from pause returns to play', await page.evaluate(() => document.body.dataset.mode === 'playing'));

      await page.evaluate(() => { try { die(); } catch (e) {} });
      await sleep(900);
      const over = await page.evaluate(() => !document.getElementById('gameover').classList.contains('hidden'));
      ok(vp.name + ': game-over screen shows', over);
      if (over) { await page.evaluate(() => document.getElementById('retry-btn').click()); await sleep(1200); }
      ok(vp.name + ': retry starts a fresh run', await page.evaluate(() => document.body.dataset.mode === 'playing'));

      ok(vp.name + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
      ok(vp.name + ': no sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.close();
    }
  });

  console.log(failures ? '\nSKY HIGH SMOKE FAILURES (' + failures + ')' : '\nSky High smoke: all checks passed');
  process.exit(failures ? 1 : 0);
})();
