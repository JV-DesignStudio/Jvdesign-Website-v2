#!/usr/bin/env node
/*
 * tests/lumo_firefly_night-smoke.js
 *
 * Deep gameplay smoke for Lumo's Firefly Garden. The older -http test only
 * checked the page contract; this drives a run through start, pause, finish,
 * restart, save and mobile touch, and asserts the run counts toward XP/plays
 * (the story-run path used to skip that).
 *
 * Run: node tests/lumo_firefly_night-smoke.js
 */
const { withServer } = require('./story-run-harness.cjs');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function stats(page) {
  return page.evaluate(() => {
    const s = window.__lumoFirefly.state();
    const gs = window.GameSystem && window.GameSystem.lastInstance && window.GameSystem.lastInstance.state;
    return { state: s, gamesPlayed: gs ? gs.gamesPlayed : null, xp: gs ? gs.xp : null, high: gs ? gs.highScore : null };
  });
}

async function viewport(browser, base, width, height) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => { if (!/ERR_|Failed to load resource/.test(e.message)) errors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|favicon|Manifest/.test(m.text())) errors.push(m.text()); });
  await page.setViewport({ width, height, isMobile: width < 700, hasTouch: width < 700 });
  await page.goto(base + '/games/lumo_firefly_night.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => !!window.__lumoFirefly, { timeout: 15000 });
  await sleep(350);

  const tag = width + 'px';
  const info = await page.evaluate(() => ({
    canvas: !!document.getElementById('game'),
    start: !!document.getElementById('start'),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));
  check(tag + ': canvas and start control render', info.canvas && info.start, JSON.stringify(info));
  check(tag + ': no horizontal overflow', info.overflow <= 2, String(info.overflow));

  const before = await stats(page);
  await page.evaluate(() => document.getElementById('start').click());
  await sleep(450);
  const started = await page.evaluate(() => window.__lumoFirefly.state());
  check(tag + ': the run starts', started.running && !started.startShown, JSON.stringify({ running: started.running }));

  // Real shots/taps so score comes from the game, not a hook.
  const box = await (await page.$('#game')).boundingBox();
  for (let i = 0; i < 12; i++) {
    await page.mouse.click(box.x + 40 + Math.random() * (box.width - 80), box.y + 80 + Math.random() * (box.height - 160)).catch(() => {});
    await page.keyboard.press('Space').catch(() => {});
    await sleep(120);
  }
  await sleep(300);
  const played = await page.evaluate(() => window.__lumoFirefly.state());
  check(tag + ': real input fires shots', played.shotsFired > 0, 'shots=' + played.shotsFired);

  // Bank a score through the game's own rescue path so the save/XP checks never
  // depend on random clicks landing on a matching bubble.
  await page.evaluate(() => window.__lumoFirefly.collect('firefly'));
  await sleep(250);
  const scored = await page.evaluate(() => window.__lumoFirefly.state());
  check(tag + ': rescuing a firefly scores points', scored.score > 0, 'score=' + scored.score);

  // Pause freezes the run.
  await page.evaluate(() => document.getElementById('pause').click());
  await sleep(250);
  const pausedA = await page.evaluate(() => window.__lumoFirefly.state());
  await sleep(1000);
  const pausedB = await page.evaluate(() => window.__lumoFirefly.state());
  check(tag + ': pause freezes score and glow',
    pausedA.paused && pausedA.pauseShown && pausedA.score === pausedB.score && pausedA.glow === pausedB.glow,
    JSON.stringify({ paused: pausedA.paused, score: [pausedA.score, pausedB.score], glow: [pausedA.glow, pausedB.glow] }));
  await page.evaluate(() => document.getElementById('pause').click());
  await sleep(300);

  // Finish the story (the path that used to skip XP/plays).
  await page.evaluate(() => window.__lumoFirefly.finish('success'));
  await sleep(600);
  const finish = await page.evaluate(() => ({
    state: window.__lumoFirefly.state(),
    modal: !!document.querySelector('.sr-modal.show'),
    title: (document.querySelector('.sr-modal.show h2') || {}).textContent || ''
  }));
  check(tag + ': success shows the result modal', finish.state.finished && finish.state.result === 'success' && finish.modal, JSON.stringify({ result: finish.state.result, modal: finish.modal }));
  const afterFinish = await stats(page);
  check(tag + ': the finished run counts as played', afterFinish.gamesPlayed === before.gamesPlayed + 1, `${before.gamesPlayed}->${afterFinish.gamesPlayed}`);
  check(tag + ': the finished run awards XP', afterFinish.xp > before.xp, `${before.xp}->${afterFinish.xp}`);
  check(tag + ': the best score is saved', afterFinish.state.best > 0, 'best=' + afterFinish.state.best);

  // Restart from the modal button when present, else the hook.
  const again = await page.evaluate(() => {
    const b = document.querySelector('.sr-modal.show .sr-again');
    if (b) { b.click(); return true; }
    return false;
  });
  if (!again) await page.evaluate(() => window.__lumoFirefly.restart());
  await sleep(500);
  const restarted = await page.evaluate(() => window.__lumoFirefly.state());
  // A3954 Firefly Mastery seeds the next run's score with a tier bonus
  // (tier 1 = 10, tier 2 = 25, tier 3 = 50), so "fresh" means score equals
  // whatever that bonus is, not necessarily 0.
  const masteryBonus = await page.evaluate(() => {
    const n = parseInt(localStorage.getItem('jvds_lumo_firefly_mastery') || '0', 10) || 0;
    const tier = n >= 25 ? 3 : n >= 10 ? 2 : n >= 3 ? 1 : 0;
    return tier === 3 ? 50 : tier === 2 ? 25 : tier === 1 ? 10 : 0;
  });
  check(tag + ': restart starts a fresh run', restarted.running && restarted.score === masteryBonus, JSON.stringify({ running: restarted.running, score: restarted.score, masteryBonus }));

  // Fail path.
  await page.evaluate(() => window.__lumoFirefly.finish('fail'));
  await sleep(500);
  const failed = await page.evaluate(() => window.__lumoFirefly.state());
  check(tag + ': fail shows a fail result', failed.finished && failed.result === 'fail', failed.result);

  // Touch input on a phone. Reload first so no result overlay is in the way.
  if (width < 700) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__lumoFirefly, { timeout: 15000 });
    await sleep(350);
    await page.evaluate(() => document.getElementById('start').click());
    await sleep(450);
    const freshBox = await (await page.$('#game')).boundingBox();
    await page.evaluate(({ x, y }) => {
      const c = document.getElementById('game');
      c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, button: 0, pointerType: 'touch' }));
    }, { x: freshBox.x + freshBox.width / 2, y: freshBox.y + freshBox.height / 2 });
    await sleep(350);
    const tapped = await page.evaluate(() => window.__lumoFirefly.state());
    check(tag + ': a touch pointer fires a shot', tapped.shotsFired > 0, 'shots=' + tapped.shotsFired);
  }

  // Best persists across a reload.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__lumoFirefly, { timeout: 15000 });
  await sleep(350);
  const reloaded = await page.evaluate(() => ({ best: window.__lumoFirefly.state().best, stored: localStorage.getItem('jvds_lumo_best') }));
  check(tag + ': best survives a reload', reloaded.best > 0 && Number(reloaded.stored) > 0, JSON.stringify(reloaded));
  check(tag + ': no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}

(async () => {
  await withServer(async ({ base, browser }) => {
    await viewport(browser, base, 390, 844);
    await viewport(browser, base, 1440, 900);
  });
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL LUMO FIREFLY SMOKE CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
