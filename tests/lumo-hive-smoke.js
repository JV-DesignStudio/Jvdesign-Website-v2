#!/usr/bin/env node
/*
 * tests/lumo-hive-smoke.js
 *
 * Deep gameplay smoke for Lumo's Hive Strike. The older -http test only checked
 * the page contract; this drives a run through start, pause, loss, restart,
 * victory, save and mobile touch, and asserts the run counts toward XP/plays.
 *
 * Run: node tests/lumo-hive-smoke.js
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
    const s = window.__lumoHive.state();
    const gs = window.GameSystem && window.GameSystem.lastInstance && window.GameSystem.lastInstance.state;
    return { state: s, gamesPlayed: gs ? gs.gamesPlayed : null, xp: gs ? gs.xp : null, high: gs ? gs.highScore : null };
  });
}

async function viewport(browser, base, width, height) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => { if (!/ERR_|Failed to load resource/.test(e.message)) errors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|favicon/.test(m.text())) errors.push(m.text()); });
  await page.setViewport({ width, height, isMobile: width < 700, hasTouch: width < 700 });
  await page.goto(base + '/games/lumo-hive.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => !!window.__lumoHive, { timeout: 15000 });
  await sleep(400);

  const tag = width + 'px';
  const info = await page.evaluate(() => ({
    canvas: !!document.getElementById('game'),
    start: !!document.getElementById('playBtn'),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));
  check(tag + ': canvas and start control render', info.canvas && info.start, JSON.stringify(info));
  check(tag + ': no horizontal overflow', info.overflow <= 2, String(info.overflow));

  const before = await stats(page);
  await page.evaluate(() => document.getElementById('playBtn').click());
  await sleep(500);
  const started = await page.evaluate(() => window.__lumoHive.state());
  check(tag + ': the run starts', started.gameState === 'playing', started.gameState);

  // Play with real input so score comes from the game, not a hook.
  for (let i = 0; i < 14; i++) {
    await page.keyboard.down('Space');
    await sleep(90);
    await page.keyboard.up('Space');
    await page.keyboard.down(i % 2 ? 'KeyA' : 'KeyD');
    await sleep(90);
    await page.keyboard.up(i % 2 ? 'KeyA' : 'KeyD');
  }
  await sleep(300);
  const played = await page.evaluate(() => window.__lumoHive.state());
  check(tag + ': real input scores points', played.score > 0, 'score=' + played.score);

  // Pause freezes the simulation.
  const pauseBtn = await page.evaluate(() => {
    const b = document.getElementById('gs-pause-btn');
    if (b) { b.click(); return b.id; }
    return null;
  });
  await sleep(250);
  const frozenA = await page.evaluate(() => window.__lumoHive.state());
  await sleep(1200);
  const frozenB = await page.evaluate(() => window.__lumoHive.state());
  check(tag + ': pause freezes enemies and score',
    !!pauseBtn && frozenA.enemies === frozenB.enemies && frozenA.score === frozenB.score,
    `control=${pauseBtn} enemies ${frozenA.enemies}->${frozenB.enemies} score ${frozenA.score}->${frozenB.score}`);
  await page.evaluate(() => { const b = document.getElementById('gs-pause-btn'); if (b) b.click(); });
  await sleep(300);

  // Damage, then a loss screen.
  const livesBefore = (await page.evaluate(() => window.__lumoHive.state())).lives;
  await page.evaluate(() => window.__lumoHive.hurt());
  await sleep(950);
  const livesAfter = (await page.evaluate(() => window.__lumoHive.state())).lives;
  check(tag + ': a hit costs a shield', livesAfter < livesBefore, `${livesBefore}->${livesAfter}`);

  await page.evaluate(() => window.__lumoHive.lose());
  await sleep(900);
  const lossUI = await page.evaluate(() => ({
    hidden: document.getElementById('endScreen').classList.contains('hidden'),
    title: document.getElementById('endTitle').textContent,
    again: document.getElementById('againBtn').textContent
  }));
  check(tag + ': a loss shows the end screen', !lossUI.hidden && /Hive Wins/.test(lossUI.title), JSON.stringify(lossUI));
  const afterLoss = await stats(page);
  check(tag + ': the run counts as played', afterLoss.gamesPlayed === before.gamesPlayed + 1, `${before.gamesPlayed}->${afterLoss.gamesPlayed}`);
  check(tag + ': the run awards XP', afterLoss.xp > before.xp, `${before.xp}->${afterLoss.xp}`);
  check(tag + ': the best score is saved', afterLoss.state.best > 0, 'best=' + afterLoss.state.best);

  // Restart, then victory.
  await page.evaluate(() => document.getElementById('againBtn').click());
  await sleep(500);
  const restarted = await page.evaluate(() => window.__lumoHive.state());
  check(tag + ': restart starts a fresh run', restarted.gameState === 'playing' && restarted.score === 0, JSON.stringify({ state: restarted.gameState, score: restarted.score }));
  await page.evaluate(() => window.__lumoHive.win());
  await sleep(1600);
  const winUI = await page.evaluate(() => ({
    hidden: document.getElementById('endScreen').classList.contains('hidden'),
    title: document.getElementById('endTitle').textContent,
    again: document.getElementById('againBtn').textContent
  }));
  check(tag + ': victory shows the victory screen', !winUI.hidden && /protected the Logic Garden/.test(winUI.title), JSON.stringify(winUI));
  const afterWin = await stats(page);
  check(tag + ': the victory counts as another play', afterWin.gamesPlayed === afterLoss.gamesPlayed + 1, `${afterLoss.gamesPlayed}->${afterWin.gamesPlayed}`);

  // Touch input on a phone.
  if (width < 700) {
    await page.evaluate(() => document.getElementById('againBtn').click());
    await sleep(500);
    const box = await (await page.$('#game')).boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2).catch(() => {});
    await sleep(350);
    const tapped = await page.evaluate(() => window.__lumoHive.state());
    check(tag + ': a tap fires a shot', tapped.bullets > 0 || tapped.score > 0, JSON.stringify({ bullets: tapped.bullets, score: tapped.score }));
  }

  // Best persists across a reload.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__lumoHive, { timeout: 15000 });
  await sleep(400);
  const reloaded = await page.evaluate(() => ({
    best: window.__lumoHive.state().best,
    hud: document.getElementById('bestHud').textContent,
    stored: localStorage.getItem('jvds_lhs_best')
  }));
  check(tag + ': best survives a reload', reloaded.best > 0 && Number(reloaded.stored) > 0, JSON.stringify(reloaded));
  check(tag + ': no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}

(async () => {
  await withServer(async ({ base, browser }) => {
    await viewport(browser, base, 390, 844);
    await viewport(browser, base, 1440, 900);
  });
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL LUMO HIVE SMOKE CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
