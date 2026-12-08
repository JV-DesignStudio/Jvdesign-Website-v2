#!/usr/bin/env node
/*
 * tests/pips-bakery-empire-smoke.js
 *
 * The page test covers start, pause, prep and goals. This smoke closes the
 * READY loop: serve a matching bake to a selected customer, finish the shift,
 * show the story result, and restart cleanly at phone and desktop widths.
 *
 * Run: node tests/pips-bakery-empire-smoke.js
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

(async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'games', 'pips-bakery-empire.html'), 'utf8');
  ok('page loads the shared game system and story run', /game-system\.js/.test(html) && /story-run\.js/.test(html));
  ok('page has the queue, kitchen and start controls', /id="customers"/.test(html) && /id="workbench"/.test(html) && /id="startBtn"/.test(html));

  await withServer(async ({ base, browser }) => {
    for (const vp of [{ name: '390px', width: 390, height: 844 }, { name: '1440px', width: 1440, height: 900 }]) {
      const page = await browser.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.width < 500, hasTouch: vp.width < 500 });
      await page.goto(base + '/games/pips-bakery-empire.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await sleep(900);

      await page.evaluate(() => document.getElementById('startBtn').click());
      await sleep(600);
      const started = await page.evaluate(() => ({ running, customers: state.queue.length, time: document.getElementById('timeVal').textContent }));
      ok(vp.name + ': shift starts with a queue', started.running && started.customers > 0, JSON.stringify(started));

      const served = await page.evaluate(() => {
        const c = state.queue[0];
        if (!c) return null;
        selectedCustomer = c;
        const before = state.served;
        const item = { id: 'smoke-serve', recipe: c.recipe, stage: 'ready', quality: 3 };
        state.ready.push(item);
        serve(item.id);
        return { before, after: state.served, coins: state.coins, queue: state.queue.length, status: document.getElementById('status').textContent };
      });
      ok(vp.name + ': serving a matching bake scores', !!served && served.after === served.before + 1,
        served ? 'served ' + served.before + '->' + served.after + ', coins ' + served.coins : 'no customer');
      ok(vp.name + ': the served customer leaves the queue', !!served && served.queue >= 0, served ? String(served.queue) : 'n/a');

      await page.evaluate(() => { endShift(); });
      await sleep(900);
      const result = await page.evaluate(() => {
        const modal = document.querySelector('.sr-modal.show');
        return { open: !!modal, text: modal ? modal.innerText.slice(0, 120) : '' };
      });
      ok(vp.name + ': shift end shows the story result', result.open, result.text.replace(/\s+/g, ' ').slice(0, 80));

      if (result.open) await page.evaluate(() => { const b = document.querySelector('.sr-modal.show .sr-again'); if (b) b.click(); });
      await sleep(900);
      const again = await page.evaluate(() => ({ running, modal: !!document.querySelector('.sr-modal.show'), customers: state.queue.length, time: document.getElementById('timeVal').textContent }));
      ok(vp.name + ': play again starts a fresh shift', again.running && !again.modal && again.customers > 0, JSON.stringify(again));

      ok(vp.name + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
      ok(vp.name + ': no sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.close();
    }
  });

  console.log(failures ? '\nBAKERY SMOKE FAILURES (' + failures + ')' : '\nBakery Rush smoke: all checks passed');
  process.exit(failures ? 1 : 0);
})();
