#!/usr/bin/env node
/*
 * scripts/generate-game-og.cjs
 *
 * Builds one dedicated 1200x630 social card for every game in the Arcade
 * line-up, reusing the game's existing thumbnail/cover art. Output:
 *   og/games/<id>.png
 *
 * Usage:
 *   node scripts/generate-game-og.cjs            # missing cards only
 *   node scripts/generate-game-og.cjs --force    # rebuild all
 *   node scripts/generate-game-og.cjs --check    # report, write nothing
 *
 * The matching test is tests/game-og-images.js.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'og', 'games');
const W = 1200, H = 630;
const args = new Set(process.argv.slice(2));
const FORCE = args.has('--force');
const CHECK = args.has('--check');

function loadGames() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'games-registry.js'), 'utf8'), sandbox, { timeout: 2000 });
  return sandbox.window.JVDS_GAMES || [];
}

function firstExisting(list) {
  for (const p of list) {
    if (!p) continue;
    const full = p.startsWith('/') ? path.join(ROOT, p.slice(1)) : path.join(ROOT, p);
    try { if (fs.existsSync(full) && fs.statSync(full).size > 500) return full; } catch (e) {}
  }
  return null;
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function clean(s) { return String(s || '').replace(/[\u2013\u2014]/g, ' - '); }

function wrap(text, maxChars, maxLines) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (next.length > maxChars && line) { lines.push(line); line = word; }
    else line = next;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines) {
    const consumed = lines.join(' ').split(/\s+/).length;
    if (consumed < words.length) {
      let last = lines[maxLines - 1];
      if (last.length > maxChars - 1) last = last.slice(0, maxChars - 1).trimEnd();
      lines[maxLines - 1] = last + '...';
    }
  }
  return lines;
}

function overlaySvg(game) {
  const titleLines = wrap(game.title || game.id, 22, 2);
  const title = titleLines.map((line, i) =>
    `<text x="72" y="${250 + i * 78}" class="title">${esc(line)}</text>`).join('');
  const meta = [game.character, game.tag].filter(Boolean).join('  ·  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#0b0a12" stop-opacity="0.94"/>
        <stop offset="0.55" stop-color="#0b0a12" stop-opacity="0.72"/>
        <stop offset="1" stop-color="#0b0a12" stop-opacity="0.15"/>
      </linearGradient>
      <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#70A3A7"/>
        <stop offset="1" stop-color="#c98a2e"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#shade)"/>
    <rect x="72" y="128" width="92" height="6" rx="3" fill="url(#accent)"/>
    <text x="72" y="108" class="eyebrow">JVDS ARCADE</text>
    ${title}
    <text x="74" y="${250 + titleLines.length * 78 + 22}" class="meta">${esc(meta)}</text>
    <text x="72" y="566" class="foot">Free · No download · No account</text>
    <style>
      .eyebrow { font-family: 'Segoe UI', Arial, sans-serif; font-size: 22px; font-weight: 700; letter-spacing: 5px; fill: #9fd6d9; }
      .title { font-family: 'Segoe UI', Arial, sans-serif; font-size: 66px; font-weight: 800; fill: #f7f1e3; }
      .meta { font-family: 'Segoe UI', Arial, sans-serif; font-size: 26px; font-weight: 600; fill: #d8c7a8; }
      .foot { font-family: 'Segoe UI', Arial, sans-serif; font-size: 22px; font-weight: 600; letter-spacing: 1px; fill: #9aa7b4; }
    </style>
  </svg>`;
}

async function buildCard(game) {
  const src = firstExisting([
    `assets/game-thumbs/${game.id}.webp`,
    game.thumb,
    game.cover,
    game.card,
    `og/${game.id}.webp`,
    `og/${game.id}.png`
  ]);
  let base;
  if (src) {
    base = await sharp(src).resize(W, H, { fit: 'cover', position: 'attention' })
      .modulate({ brightness: 0.78, saturation: 0.95 }).toBuffer();
  } else {
    base = await sharp({ create: { width: W, height: H, channels: 3, background: '#10131f' } }).png().toBuffer();
  }
  return sharp(base)
    .composite([{ input: Buffer.from(overlaySvg(game)) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

(async () => {
  const games = loadGames();
  if (!games.length) { console.error('No games found in games-registry.js'); process.exit(1); }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let written = 0, kept = 0;
  for (const game of games) {
    const out = path.join(OUT_DIR, `${game.id}.png`);
    if (!FORCE && fs.existsSync(out)) { kept++; continue; }
    if (CHECK) { console.log(`MISSING ${path.relative(ROOT, out)}`); continue; }
    const buf = await buildCard(game);
    fs.writeFileSync(out, buf);
    written++;
    console.log(`Wrote ${path.relative(ROOT, out)} (${Math.round(buf.length / 1024)} KB)`);
  }
  console.log(`Game OG cards: ${games.length} games, ${written} written, ${kept} already present${CHECK ? ' (check only)' : ''}`);
})().catch(e => { console.error(e); process.exit(1); });
