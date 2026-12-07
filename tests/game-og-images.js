#!/usr/bin/env node
/*
 * tests/game-og-images.js
 *
 * Every Arcade game must have its own 1200x630 social card and point at it from
 * both og:image and twitter:image. Guards scripts/generate-game-og.cjs.
 *
 * Run: node tests/game-og-images.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://jvdesignstudio.co.uk/og/games';

function loadGames() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8'), sandbox, { timeout: 2000 });
  return sandbox.window.JVDS_GAMES || [];
}
function meta(html, key) {
  const re = new RegExp(`<meta\\s+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["'][^>]*>`, 'i');
  const alt = new RegExp(`<meta\\s+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']`, 'i');
  const m = html.match(re) || html.match(alt);
  return m ? m[1] : null;
}

(async () => {
  const games = loadGames();
  let failures = 0;
  function check(ok, msg) { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; }

  check(games.length > 0, `registry lists ${games.length} games`);
  for (const game of games) {
    const file = path.join(ROOT, 'games', game.file);
    if (!fs.existsSync(file)) { check(false, `${game.id}: page exists (${game.file})`); continue; }
    const html = fs.readFileSync(file, 'utf8');
    const expected = `${BASE}/${game.id}.png`;
    const og = meta(html, 'og:image');
    const tw = meta(html, 'twitter:image');
    const card = meta(html, 'twitter:card');
    const w = meta(html, 'og:image:width');
    const h = meta(html, 'og:image:height');
    check(og === expected, `${game.id}: og:image is dedicated card`);
    check(tw === expected, `${game.id}: twitter:image matches`);
    check(card === 'summary_large_image', `${game.id}: twitter card is large`);
    check(w === '1200' && h === '630', `${game.id}: declares 1200x630`);

    const img = path.join(ROOT, 'og', 'games', `${game.id}.png`);
    if (!fs.existsSync(img)) { check(false, `${game.id}: card exists at og/games/${game.id}.png`); continue; }
    const stats = fs.statSync(img);
    const m = await sharp(img).metadata();
    check(stats.size > 8000, `${game.id}: card is not tiny (${Math.round(stats.size / 1024)} KB)`);
    check(m.width === 1200 && m.height === 630, `${game.id}: card is 1200x630 (${m.width}x${m.height})`);
  }

  console.log(`\nGame OG images: ${games.length} games, ${failures} failure(s)`);
  if (failures) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
