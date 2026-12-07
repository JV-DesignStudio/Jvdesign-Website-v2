#!/usr/bin/env node
/*
 * scripts/update-game-og-meta.cjs
 *
 * Points every Arcade game's Open Graph / Twitter image at its dedicated
 * 1200x630 card in og/games/<id>.png. Adds width/height and twitter:card when
 * they are missing. Run after scripts/generate-game-og.cjs.
 *
 * Idempotent. Prints each file it changes.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://jvdesignstudio.co.uk/og/games';

function loadGames() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8'), sandbox, { timeout: 2000 });
  return sandbox.window.JVDS_GAMES || [];
}

function upsert(html, re, tag) {
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, tag + '\n</head>');
}

const games = loadGames();
let changed = 0;
for (const game of games) {
  const file = path.join(ROOT, 'games', game.file);
  if (!fs.existsSync(file)) continue;
  const before = fs.readFileSync(file, 'utf8');
  const url = `${BASE}/${game.id}.png`;
  let html = before;

  html = upsert(html, /<meta\s+property=["']og:image(?:[^>]*?)>/i, `<meta property="og:image" content="${url}">`);
  html = upsert(html, /<meta\s+(?:name|property)=["']twitter:image(?:[^>]*?)>/i, `<meta name="twitter:image" content="${url}">`);
  html = upsert(html, /<meta\s+property=["']og:image:width(?:[^>]*?)>/i, '<meta property="og:image:width" content="1200">');
  html = upsert(html, /<meta\s+property=["']og:image:height(?:[^>]*?)>/i, '<meta property="og:image:height" content="630">');
  if (!/<meta\s+name=["']twitter:card["']/i.test(html)) {
    html = html.replace(/<\/head>/i, '<meta name="twitter:card" content="summary_large_image">\n</head>');
  }

  if (html !== before) {
    fs.writeFileSync(file, html);
    changed++;
    console.log(`Updated games/${game.file}`);
  }
}
console.log(`Game OG meta: ${changed} file(s) updated`);
