#!/usr/bin/env node
/*
 * scripts/build-itch-standalone.cjs
 *
 * Builds a standalone itch.io copy of one arcade game from the live site page.
 * The live page leans on the studio chrome (nav, analytics, cookie banner,
 * mascots, story-run, handoff, game shell). None of that belongs on itch, so
 * this build drops those scripts/styles, inlines the remaining local CSS and
 * JS into one file, and writes it to F:/Website/itch/<slug>/index.html.
 *
 * Usage:
 *   node scripts/build-itch-standalone.cjs <slug> [--no-shots] [--no-zip]
 *   node scripts/build-itch-standalone.cjs --list
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ITCH = path.resolve(ROOT, '..', 'itch');
const SITE = 'https://jvdesignstudio.co.uk';

const GAMES = {
  'stardust-snake': { src: 'games/stardust-snake.html', title: 'Stardust Snake', viewport: '960x540' },
  'bread-blocks': { src: 'games/bread-blocks.html', title: 'Bread Blocks', viewport: '960x540' },
  'ember-smash': { src: 'games/ember-smash.html', title: 'Ember Smash: Brick Forge', viewport: '960x540' },
  'bubble-pop-galaxy': { src: 'games/bubble-pop-galaxy.html', title: 'Bubble Pop Galaxy', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'paper-toss-deluxe': { src: 'games/paper-toss-deluxe.html', title: 'Paper Toss: Wind Lab', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'pip_star_connect': { src: 'games/pip_star_connect.html', title: "Pip's Star Connect", viewport: '960x540' },
  'dungeon-delve': { src: 'games/dungeon-delve.html', title: 'Dungeon Delve: Map Logic', viewport: '960x540' },
  'voidrush': { src: 'games/voidrush.html', title: 'VoidRush: Chase the Sun', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'arcane-citadel': { src: 'games/arcane_citadel.html', title: 'Arcane Citadel: Tower Defence', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'call-of-the-cards': { src: 'games/call_of_the_cards.html', title: 'Call of the Cards: Quest for the Crown', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'cozy-creatures': { src: 'games/cozy_creatures.html', title: 'Cozy Creatures: The Ultimate Snuggle', viewport: '960x720' },
  'cozy-biscuit-clicker': { src: 'games/cozy-biscuit-clicker.html', title: 'Biscuit Tin Clicker', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'cozy-cafe-match': { src: 'games/cozy-cafe-match-game.html', title: 'Cozy Cafe Match: Morning Rush', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'rustfall': { src: 'games/rustfall.html', title: 'Rustfall: Free Wasteland Roguelike Shooter', viewport: '960x720' },
  'sky-high-with-friends': { src: 'games/sky_high_with_friends.html', title: 'Sky High With Friends', viewport: '960x720' },
  'tower-defence': { src: 'games/tower-defence.html', title: 'Tower Defence: Free Cosy Strategy Game', viewport: '960x720' },
  'backpack-quest': { src: 'games/backpack-quest.html', title: 'Backpack Quest', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'beat-builder-battle': { src: 'games/beat-builder-battle.html', title: 'Beat Builder Battle', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'candy-kingdom': { src: 'games/candy_kingdom.html', title: 'Candy Kingdom Adventure Online', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'creature-rescue-clinic': { src: 'games/creature-rescue-clinic.html', title: 'Creature Rescue Clinic', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'critter-whack': { src: 'games/critter-whack.html', title: 'Critter Whack: Free Ranger Sort Game', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'crossy-crew': { src: 'games/crossy-crew.html', title: 'Crossy Crew: Free Road-Hopping Arcade Game', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'crypt-crawlers': { src: 'games/crypt-crawlers.html', title: 'Crypt Crawlers', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'dough-dash': { src: 'games/dough-dash.html', title: 'Dough Dash', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'echo-fruit-catch': { src: 'games/echo_fruit_catch.html', title: "Echo's Fruit Catch: Rainbow Picnic", viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'echo-casebook': { src: 'games/echo-casebook.html', title: "Echo's Casebook", viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'echos-flight': { src: 'games/echos-flight.html', title: "Echo's Swim: Free Axolotl Arcade Game", viewport: '960x720' },
  'garden-defense': { src: 'games/garden-defense.html', title: "Lumo's Garden Defense", viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'gem-match': { src: 'games/gem_match.html', title: 'Gem Match: Free Match-3 Puzzle Game', viewport: '960x720' },
  'highway-dodge': { src: 'games/highway-dodge.html', title: 'Highway Dodge: Free Traffic Arcade Game', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'little-steps': { src: 'games/little_steps.html', title: 'Little Steps', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'lumo-firefly-night': { src: 'games/lumo_firefly_night.html', title: "Lumo's Firefly Shooter", viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'lumo-dash': { src: 'games/lumo-dash.html', title: "Lumo's Dash", viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'lumo-hive': { src: 'games/lumo-hive.html', title: "Lumo's Hive Strike", viewport: '960x720' },
  'marble-run-lab': { src: 'games/marble-run-lab.html', title: '3D Marble Run Creator', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'millionaire-quiz': { src: 'games/millionaire-quiz.html', title: 'Quiz Quest', viewport: '960x720' },
  'mini-theme-park-builder': { src: 'games/mini-theme-park-builder.html', title: 'Mini Theme Park Builder', viewport: '960x720' },
  'neon-tiles': { src: 'games/neon-tiles.html', title: 'Neon Tiles: Beat Builder', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'nibble-quest': { src: 'games/nibble-quest.html', title: 'Nibble Quest: Orchard Routes', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'pastry-match': { src: 'games/pastry-match.html', title: 'Pastry Match: One Order', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'pips-bakery-empire': { src: 'games/pips-bakery-empire.html', title: "Pip's Bakery Rush", viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'pixel-pet-arena': { src: 'games/pixel-pet-arena.html', title: 'Pixel Pet Arena', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'stack-attack': { src: 'games/stack-attack.html', title: 'Stack Attack', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'star-chef': { src: 'games/star-chef.html', title: 'Star Chef: Recipe Queue', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] },
  'stardust-collection': { src: 'games/stardust_collection.html', title: 'Stardust Constellation Rescue', viewport: '960x720' },
  'stardust-ruins': { src: 'games/stardust-ruins.html', title: 'Stardust Ruins', viewport: '960x720', keepScripts: [/story-run\.js/i], keepStyles: [/story-run\.css/i] }
};

const DROP_SCRIPTS = [
  /analytics-loader\.js/i, /cookie-consent\.js/i, /mascots\.js/i,
  /game-shell\.js/i, /story-run\.js/i, /game-showcase\.js/i,
  /games-registry\.js/i, /game-onboarding\.js/i, /game-handoff\.js/i,
  /jvds-funnel\.js/i, /feedback-widget\.js/i, /report-issue/i,
  /sw-register\.js/i, /tool-kit\.js/i, /game-learn\.js/i,
  /(?:^|\/)nav\.js/i, /partials-footer/i, /partials-nav/i, /breadcrumb-inject\.js/i
];
const DROP_STYLES = [/story-run\.css/i, /style-mascots\.css/i, /style-shared\.css/i];

const args = process.argv.slice(2);
if (args.includes('--list')) {
  for (const [slug, game] of Object.entries(GAMES)) console.log(slug.padEnd(22), game.src);
  process.exit(0);
}
const slug = args.find((a) => !a.startsWith('--'));
if (!slug || !GAMES[slug]) {
  console.error('Usage: node scripts/build-itch-standalone.cjs <slug> [--no-shots] [--no-zip]');
  console.error('Slugs: ' + Object.keys(GAMES).join(', '));
  process.exit(1);
}
const game = GAMES[slug];
const noShots = args.includes('--no-shots');
const noZip = args.includes('--no-zip');
const SRC = path.join(ROOT, game.src);
const OUT = path.join(ITCH, slug);
const INDEX = path.join(OUT, 'index.html');
const ZIP = path.join(ITCH, slug + '.zip');

function read(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

function resolveLocal(href, fromFile) {
  // ../arcade.html -> /arcade.html ; assets/x.png -> /games/assets/x.png
  const clean = href.split('?')[0];
  if (clean.startsWith('/')) return clean;
  const dir = path.posix.dirname(fromFile.split(path.sep).join('/'));
  const joined = path.posix.normalize(path.posix.join(dir, clean));
  return '/' + joined.replace(/^\.?\//, '');
}

function stripMeta(html) {
  html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i, '');
  html = html.replace(/<link rel="canonical"[^>]*>\s*/i, '');
  html = html.replace(/<link rel="icon"[^>]*>\s*/gi, '');
  html = html.replace(/<link rel="apple-touch-icon"[^>]*>\s*/gi, '');
  html = html.replace(/<link rel="manifest"[^>]*>\s*/gi, '');
  html = html.replace(/<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>\s*/gi, '');
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/i, '');
  return html;
}

function inlineStyles(html) {
  return html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi, (tag, href) => {
    const keep = (game.keepStyles || []).some((re) => re.test(href));
    if (!keep && DROP_STYLES.some((re) => re.test(href))) return '';
    if (/^(?:https?:)?\/\//i.test(href)) return '';
    const rel = resolveLocal(href, game.src);
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) throw new Error('missing stylesheet: ' + rel);
    const css = rewriteCss(read(file), rel).replace(/<\/style/gi, '<\\/style');
    return '<style>\n' + css + '\n</style>';
  });
}

function patchEngine(rel, code) {
  // Any hard-coded back link inside an engine script points at the site.
  code = code.replace(/(['"])\.\.\/arcade\.html\1/g, `$1${SITE}/arcade.html$1`);
  // game-system.js dynamically pulls player-profile.js from its own script
  // location. On itch there is no site profile, and an inlined script has no
  // currentScript, so the fallback '../player-profile.js' would 404 outside
  // the build. Disable the profile load instead of shipping a broken request.
  if (/game-system\.js$/.test(rel)) {
    code = code.replace(/:\s*'\.\.\/player-profile\.js';/, ": '';");
    code = code.replace(/(function ensureProfileLoaded\(\)\s*\{)/, "$1\n  if (!profileSrc) { flushPending(); return; }");
    // The arcade menu, fullscreen toggle and floating mute/pause are site
    // chrome. The game page already has its own controls, so skip them here.
    code = code.split('initFullscreenToggle(); initMutePauseChrome(); initArcadeMenu(); initErrorBoundary();')
      .join('initErrorBoundary();');
    // An inlined script has no currentScript src, so the sibling script lookups
    // fall back to /game-learn.js and 404 inside the itch build. Skip them.
    code = code.replace(/(function ensureLearnScript\(\)\s*\{\s*if \(window\.__JVDS_GAME_LEARN__\) return;)/, '$1\n    if (!scriptSrc) return;');
  }
  return code;
}

function inlineScripts(html) {
  const deferred = [];
  html = html.replace(/<script([^>]*)\bsrc="([^"]+)"([^>]*)>\s*<\/script>/gi, (tag, before, src, after) => {
    if (/^(?:https?:)?\/\//i.test(src)) return '';
    const keep = (game.keepScripts || []).some((re) => re.test(src));
    if (!keep && DROP_SCRIPTS.some((re) => re.test(src))) return '';
    const rel = resolveLocal(src, game.src);
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) throw new Error('missing script: ' + rel);
    const code = patchEngine(rel, read(file)).replace(/<\/script/gi, '<\\/script');
    const attrs = before + ' ' + after;
    // A defer/module script runs after parsing on the live site. Keep that
    // timing by appending it at the end of the body. A classic script runs in
    // place, so the page's own inline scripts still find its globals.
    if (/\bdefer\b/i.test(attrs) || /type="module"/i.test(attrs)) {
      deferred.push({ rel, code, module: /type="module"/i.test(attrs) });
      return '';
    }
    return '<!-- ' + rel + ' -->\n<script>\n' + code + '\n</script>';
  });
  const block = deferred
    .map((s) => '<!-- ' + s.rel + ' -->\n<script' + (s.module ? ' type="module"' : '') + '>\n' + s.code + '\n</script>')
    .join('\n');
  if (process.env.ITCH_DEBUG) console.log('[inlineScripts] deferred:', deferred.map((s) => s.rel));
  return html.replace(/<\/body>/i, block + '\n</body>');
}

function stripChrome(html) {
  // Empty story-run mount point.
  html = html.replace(/<div[^>]*data-storyrun-host[^>]*>\s*<\/div>\s*/gi, '');
  html = html.replace(/\sdata-storyrun-host\b/g, '');
  // Site header / footer if a game carries them. Remember the ids that were
  // inside the stripped markup: some game pages still bind listeners to the nav
  // toggle by id, so keep inert hidden placeholders instead of a null crash.
  const removedIds = [];
  const strip = (re) =>
    html.replace(re, (chunk) => {
      for (const m of chunk.matchAll(/\bid="([^"]+)"/g)) removedIds.push(m[1]);
      return '';
    });
  html = strip(/<header class="site-header"[\s\S]*?<\/header>\s*/i);
  html = strip(/<footer class="site-footer"[\s\S]*?<\/footer>\s*/i);
  html = strip(/<nav class="top"[\s\S]*?<\/nav>\s*/i);
  const placeholders = [...new Set(removedIds)].filter(
    (id) => !new RegExp('\\bid="' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').test(html)
  );
  if (placeholders.length) {
    html = html.replace(/<\/body>/i, '<div hidden>' + placeholders.map((id) => '<span id="' + id + '"></span>').join('') + '</div>\n</body>');
  }
  // The site service worker must not be registered inside an itch frame.
  html = html.replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, (block) =>
    /serviceWorker\s*\.\s*register/.test(block) ? '' : block);
  return html;
}

const ASSET_EXT = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|ogg|wav)$/i;

function copyDir(siteDir) {
  const clean = siteDir.replace(/^\//, '');
  const src = path.join(ROOT, clean);
  if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) return null;
  fs.cpSync(src, path.join(OUT, clean), { recursive: true });
  return clean;
}

// Some inline game scripts build asset paths at runtime, for example
// img.src = 'chars/' + name + '.png'. Those paths are relative to /games/ on
// the live site but to the build root on itch, so copy the folder and rewrite
// the quoted prefix.
function patchInlineScripts(html) {
  return html.replace(/(<script(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, open, code, close) => {
    code = code.replace(/(['"])(\.\/[^'"]+)\1/g, (mm, q, rel) => {
      const copied = copyAsset(resolveLocal(rel, game.src));
      return copied ? `${q}${copied}${q}` : mm;
    });
    code = code.replace(/(['"])((?:[\w.-]+\/)+)\1/g, (mm, q, dir) => {
      if (/^(?:https?:|\/\/|\/)/i.test(dir)) return mm;
      const copied = copyDir(resolveLocal(dir, game.src));
      return copied ? `${q}${copied}/${q}` : mm;
    });
    // Quoted ../ paths that a script builds at runtime: copy the asset, or
    // point the string at the live site when it is a page link.
    code = code.replace(/(['"])(\.\.\/[^'"]+)\1/g, (mm, q, rel) => {
      const sitePath = resolveLocal(rel, game.src);
      if (ASSET_EXT.test(sitePath)) {
        const copied = copyAsset(sitePath);
        if (copied) return `${q}${copied}${q}`;
      }
      return `${q}${SITE}${sitePath}${q}`;
    });
    // Quoted relative asset paths with a filename (for example 'chars/lumo.png').
    code = code.replace(/(['"])((?:[\w.-]+\/)+[\w.-]+\.(?:png|jpe?g|webp|avif|gif|svg|mp3|ogg|wav|m4a|woff2?))(?:\?[^'"]*)?\1/gi, (mm, q, rel) => {
      if (/^(?:https?:|\/\/|\/)/i.test(rel)) return mm;
      const copied = copyAsset(resolveLocal(rel, game.src));
      return copied ? `${q}${copied}${q}` : mm;
    });
    return open + code + close;
  });
}

function copyAsset(sitePath) {
  const clean = sitePath.split('?')[0].split('#')[0];
  const src = path.join(ROOT, clean);
  if (!fs.existsSync(src) || !fs.statSync(src).isFile()) return null;
  const rel = clean.replace(/^\//, '');
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return rel;
}

function rewriteCss(css, cssSitePath) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, quote, url) => {
    if (/^(?:data:|https?:|\/\/|#)/i.test(url)) return m;
    const sitePath = resolveLocal(url, cssSitePath.replace(/^\//, ''));
    const rel = copyAsset(sitePath);
    if (!rel) return m;
    return 'url(' + quote + rel + quote + ')';
  });
}

function rewriteUrls(html) {
  const store = [];
  html = html.replace(/<script[\s\S]*?<\/script>/gi, (tag) => {
    store.push(tag);
    return '\u0000JVDSSCRIPT' + (store.length - 1) + '\u0000';
  });
  const swap = (attr, url) => {
    if (!url || /^(?:data:|https?:|\/\/|#|mailto:|tel:)/i.test(url)) return null;
    const sitePath = resolveLocal(url, game.src);
    if (ASSET_EXT.test(sitePath)) {
      const rel = copyAsset(sitePath);
      return rel ? `${attr}="${rel}"` : null;
    }
    return `${attr}="${SITE}${sitePath}"`;
  };
  html = html.replace(/\b(src|href|poster|action|data-go)="([^"]+)"/gi, (m, attr, url) => swap(attr, url) || m);
  // Other data-* attributes (for example data-kit-build) can carry a site path
  // too; point them at the live site so no ../ reference ships in the build.
  html = html.replace(/\b(data-[a-z0-9-]+)="(\.\.\/[^"]*)"/gi, (m, attr, url) => `${attr}="${SITE}${resolveLocal(url, game.src)}"`);
  html = html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, css, close) =>
    open + rewriteCss(css, game.src) + close);
  html = html.replace(/\bsrcset="([^"]+)"/gi, (m, value) => {    const parts = value.split(',').map((entry) => {
      const bits = entry.trim().split(/\s+/);
      const rel = copyAsset(resolveLocal(bits[0], game.src));
      if (!rel) return null;
      bits[0] = rel;
      return bits.join(' ');
    }).filter(Boolean);
    return parts.length ? 'srcset="' + parts.join(', ') + '"' : '';
  });
  html = html.replace(/<source(?![^>]*\bsrcset=)[^>]*>/gi, '');
  return html.replace(/\u0000JVDSSCRIPT(\d+)\u0000/g, (m, i) => store[+i]);
}

// The build checks must only look at real markup, not at engine comments or
// string literals that happen to contain "../" or a script tag.
function markupOnly(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
}

function finish(html) {
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + game.title + '</title>');
  html = html.replace(/<meta name="viewport"[^>]*>/i,
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');
  const add = [];
  if (!/<meta name="robots"/i.test(html)) add.push('<meta name="robots" content="noindex">');
  if (!/<link rel="icon"/i.test(html)) add.push('<link rel="icon" href="data:,">');
  if (add.length) html = html.replace(/<head([^>]*)>/i, (m, attrs) => m + '\n' + add.join('') + '\n');
  return html;
}

function serve(dir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = path.join(dir, rel === '/' ? 'index.html' : rel);
      if (!file.startsWith(dir)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        const type = /\.(?:html|css|js|json|png|webp|jpe?g|svg|woff2?|mp3|ogg|wav)$/i.test(file)
          ? { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' }[path.extname(file).toLowerCase()]
          : 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function captureShots() {
  const puppeteer = require('puppeteer');
  const sharp = require('sharp');
  const server = await serve(OUT);
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const problems = [];
  try {
    for (const vp of [{ name: '390', width: 390, height: 844 }, { name: '1440', width: 1440, height: 900 }]) {
      const ctx = await browser.createBrowserContext();
      const page = await ctx.newPage();
      await page.setViewport(vp);
      page.on('console', (msg) => { if (msg.type() === 'error') problems.push(vp.name + ' console: ' + msg.text()); });
      page.on('pageerror', (err) => problems.push(vp.name + ' pageerror: ' + err.message));
      page.on('requestfailed', (req) => problems.push(vp.name + ' requestfailed: ' + req.url()));
      page.on('response', (res) => {
        if (res.status() >= 400) problems.push(vp.name + ' HTTP ' + res.status() + ': ' + res.url());
      });
      page.on('request', (req) => {
        const url = req.url();
        if (/^https?:/i.test(url) && !url.startsWith(base)) problems.push(vp.name + ' external request: ' + url);
      });
      await page.goto(base + '/index.html', { waitUntil: 'load', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 800));
      if (vp.name === '1440') await page.screenshot({ path: path.join(OUT, 'screenshot-01-title.png') });

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 2) problems.push(vp.name + ' horizontal overflow: ' + overflow);

      // Start the game the way a player would, then grab a gameplay frame.
      const started = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button, [role="button"], a')]
          .find((el) => /start|play|begin|go/i.test((el.textContent || '').trim()) && el.offsetParent);
        if (btn) { btn.click(); return true; }
        return false;
      });
      if (!started) {
        await page.keyboard.press('Space');
        await page.keyboard.press('ArrowRight');
      }
      await new Promise((r) => setTimeout(r, 1800));
      if (vp.name === '1440') await page.screenshot({ path: path.join(OUT, 'screenshot-02-play.png') });
      await ctx.close();
    }

    await sharp(path.join(OUT, 'screenshot-01-title.png'))
      .resize({ width: 630, height: 500, fit: 'cover', position: 'centre' })
      .png()
      .toFile(path.join(OUT, 'cover-630x500.png'));
  } finally {
    await browser.close();
    server.close();
  }
  if (problems.length) {
    console.error('\nBuild loaded with problems:');
    for (const p of problems) console.error(' - ' + p);
    process.exitCode = 1;
  } else {
    console.log('Shots captured; no console errors, no failed requests and no external requests.');
  }
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// Minimal zip writer: deflate entries with forward-slash names. PowerShell's
// Compress-Archive and .NET Framework ZipFile write backslashes on Windows,
// which itch.io unpacks as literal filenames instead of folders.
function writeZip(entries, outFile) {
  const zlib = require('zlib');
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, abs } of entries) {
    const data = fs.readFileSync(abs);
    const crc = crc32(data);
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const nameBuf = Buffer.from(name.replace(/\\/g, '/'), 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, comp);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(0, 12);
    cen.writeUInt16LE(0, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt16LE(0, 30);
    cen.writeUInt16LE(0, 32);
    cen.writeUInt16LE(0, 34);
    cen.writeUInt16LE(0, 36);
    cen.writeUInt32LE(0, 38);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }
  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  fs.writeFileSync(outFile, Buffer.concat([...chunks, centralBuf, eocd]));
}

function zipBuild() {
  if (fs.existsSync(ZIP)) fs.unlinkSync(ZIP);
  // index.html plus any copied asset folders, without the itch page images.
  const entries = [{ name: 'index.html', abs: INDEX }];
  (function walk(dir, rel) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { walk(path.join(dir, e.name), rel + e.name + '/'); continue; }
      if (rel === '' && (e.name === 'index.html' || /^(cover-|screenshot-)/.test(e.name))) continue;
      entries.push({ name: rel + e.name, abs: path.join(dir, e.name) });
    }
  })(OUT, '');
  writeZip(entries, ZIP);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let html = read(SRC);
  html = stripMeta(html);
  html = stripChrome(html);
  html = inlineStyles(html);
  html = rewriteUrls(html);
  html = inlineScripts(html);
  html = patchInlineScripts(html);
  html = finish(html);

  const markup = markupOnly(html);
  if (/\.\.\//.test(markup)) {
    const hits = [...markup.matchAll(/.{0,60}\.\.\/.{0,60}/g)].slice(0, 8).map((m) => m[0].replace(/\n/g, ' '));
    throw new Error('site-relative reference left in build: ' + (markup.match(/\.\.\//g) || []).length + '\n' + hits.join('\n'));
  }
  if (/<script[^>]+src=/i.test(markup)) {
    const tags = (markup.match(/<script[^>]+src=[^>]*>/gi) || []).slice(0, 6);
    throw new Error('script src left in build (expected all inline)\n' + tags.join('\n'));
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(INDEX, html);
  const kb = (fs.statSync(INDEX).size / 1024).toFixed(1);
  console.log('Wrote ' + INDEX + ' (' + kb + ' KB, single file)');

  if (!noZip) {
    zipBuild();
    console.log('Wrote ' + ZIP);
  }
  if (!noShots) await captureShots();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
