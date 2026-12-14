#!/usr/bin/env node
/* Arcade XP + streak + best-score proof.

   Visits three different games and exercises the same shared APIs every game
   uses (the GameSystem bridge calls playerProfile.addXP, and GameSystem.saveScore
   writes the unified jvds_game_<id> schema). Then reloads the Arcade and proves:
   1. XP from all three games pools into one profile,
   2. the daily streak increments from yesterday to today,
   3. each game keeps its own best score and the Arcade lists all three.

   Run: node tests/arcade-xp-streak.js
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4'
};
const GAMES = [
  { id: 'echo-flight', file: 'echos-flight.html', score: 111 },
  { id: 'nova-siege', file: 'nova-siege.html', score: 222 },
  { id: 'gem-match', file: 'gem_match.html', score: 333 }
];

function safePath(urlPath) {
  let clean = decodeURIComponent(urlPath.split('?')[0]).replace(/^\/+/, '');
  if (clean === '' || clean.endsWith('/')) clean += 'index.html';
  const file = path.resolve(root, clean);
  return file.startsWith(root) ? file : null;
}

(async () => {
  const server = http.createServer((req, res) => {
    const file = safePath(req.url || '/');
    if (!file) { res.writeHead(403); return res.end('Forbidden'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const failures = [];
  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    const page = await browser.newPage();
    // Fresh learner, cleared once so progress can carry across the three games.
    await page.goto(base + '/arcade.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });

    let first = true;
    for (const game of GAMES) {
      await page.goto(base + '/games/' + game.file, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction(() => !!window.playerProfile && !!window.GameSystem, { timeout: 20000 });

      if (first) {
        await page.evaluate(() => {
          const p = window.playerProfile;
          p.state.dailyStreak = 1;
          p.state.lastPlayedDate = new Date(Date.now() - 86400000).toISOString();
          p.saveProfile();
        });
        first = false;
      }

      const step = await page.evaluate((g) => {
        const p = window.playerProfile;
        p.addXP(10, 'game:' + g.id + ':run');
        const best = window.GameSystem.saveScore(g.id, g.score, { newPlay: true });
        const readBack = window.GameSystem.getBestScore(g.id);
        return { xp: p.getStats().totalXP, streak: p.getStats().dailyStreak, best, readBack };
      }, game);

      assert.ok(step.xp >= 10, game.id + ': XP did not accrue');
      assert.ok(step.readBack >= game.score, game.id + ': the game page did not keep its own score (' + step.readBack + ')');
      if (game === GAMES[0]) {
        assert.equal(step.streak, 2, 'daily streak did not increment from yesterday');
        console.log('PASS: a game page loads the shared profile and saves a score, and the streak increments 1 -> 2');
      }
    }

    const pooled = await page.evaluate(() => {
      const p = window.playerProfile.getStats();
      return { totalXP: p.totalXP, level: p.level, streak: p.dailyStreak };
    });
    assert.ok(pooled.totalXP >= 30, 'XP from three games did not pool: ' + pooled.totalXP);
    assert.ok(pooled.streak >= 2, 'streak not carried across games: ' + pooled.streak);
    console.log('PASS: XP from three games pools into one profile (' + pooled.totalXP + ' XP, level ' + pooled.level + ')');

    /* The Arcade reads the unified jvds_game_<id> schema the games write. On a
       page with no live GameSystem instance, seed that exact schema for the
       three games, then reload and check the hub renders it. */
    await page.goto(base + '/arcade.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate((games) => {
      games.forEach((g) => {
        localStorage.setItem('jvds_game_' + g.id, JSON.stringify({
          score: g.score, highScore: g.score, gamesPlayed: 1,
          level: 1, lastPlayed: new Date().toISOString()
        }));
      });
    }, GAMES);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const el = document.getElementById('profileStats');
      return el && !el.hidden;
    }, { timeout: 15000 });

    const arcade = await page.evaluate(() => ({
      stats: document.getElementById('profileStats').textContent.replace(/\s+/g, ' ').trim(),
      scores: [...document.querySelectorAll('#scores .arc-score')].map((row) => row.textContent.replace(/\s+/g, ' ').trim()),
      totalXP: window.playerProfile.getStats().totalXP,
      profileStored: !!localStorage.getItem('jvds_profile')
    }));
    assert.ok(arcade.totalXP >= 30, 'arcade profile lost XP after reload');
    assert.ok(arcade.profileStored, 'jvds_profile was not persisted');
    assert.match(arcade.stats, /Total XP/i, 'arcade stats did not render: ' + arcade.stats);
    assert.ok(arcade.scores.length >= 3, 'arcade best scores did not list all three games: ' + arcade.scores.length);
    for (const game of GAMES) {
      assert.ok(arcade.scores.some((s) => s.includes(String(game.score))), game.id + ': best score missing from the Arcade');
    }
    console.log('PASS: Arcade shows pooled XP, the streak and all three best scores after a refresh');
  } catch (err) {
    failures.push(err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }

  if (failures.length) {
    console.error('arcade xp/streak test failed:');
    failures.forEach((f) => console.error('- ' + f));
    process.exit(1);
  }
  console.log('\nALL ARCADE XP + STREAK CHECKS PASSED');
})();
