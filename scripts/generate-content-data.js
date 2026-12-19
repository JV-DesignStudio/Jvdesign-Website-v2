#!/usr/bin/env node
/**
 * generate-content-data.js
 * Scans all HTML pages and generates structured JSON content files
 * for the central data layer.
 *
 * Output:
 *   content/workshops.json
 *   content/games.json    (from games-registry.js + page scraping)
 *   content/tools.json    (from pages/dev-tools.html)
 *   content/books.json    (from pages/books.html)
 *   content/characters.json
 *   content/paths.json    (learning path definitions)
 *   content/stats.json    (aggregated counts)
 */

const fs = require('fs');
const path = require('path');

const { ROOT, IGNORE_DIRS } = require('./lib/paths');
const { walk } = require('./lib/walk');
const { buildTime } = require('./lib/build-time');
const OUT = path.join(ROOT, 'content');

/* ── Helpers ─────────────────────────────────────────────── */

function read(f) {
  try { return fs.readFileSync(f, 'utf8'); }
  catch { return ''; }
}

function extract(html, re) {
  const m = html.match(re);
  return m ? m[1].trim() : '';
}

function slugFromFilename(file) {
  return path.basename(file, '.html');
}

// A1409: browser 3D asset builders live in workshops/ but are catalogued as
// Tools (they export OBJ/GLB/FBX/STL assets), so they are excluded from
// workshops.json and appended to tools.json. Source of truth: content/3d-builders.json.
const BUILDERS = (() => {
  try { return JSON.parse(read(path.join(OUT, '3d-builders.json'))).builders || []; }
  catch { return []; }
})();
const BUILDER_IDS = new Set(BUILDERS.map(b => b.id));

// Preserve explicit per-card overrides that page scraping cannot infer, such as
// "legacyOverride" on a new workshop that targets a legacy engine. Without this
// a content rebuild silently drops the flag and check-engine-surface fails.
const EXISTING_WORKSHOPS = (() => {
  try { return JSON.parse(read(path.join(OUT, 'workshops.json'))) || []; }
  catch { return []; }
})();
const EXISTING_LEGACY = new Set(
  EXISTING_WORKSHOPS.filter(w => w && w.legacyOverride).map(w => w.id)
);
// Page scraping cannot always infer the install requirement (a series hub or a
// written guide has no jvds-needs meta), and parent-check labels such as `app`
// are hand-written. Keep both across rebuilds.
const EXISTING_META = new Map(
  EXISTING_WORKSHOPS.filter(w => w && w.id).map(w => [w.id, w])
);

function decodeEntities(value) {
  const map = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'", '&nbsp;': ' ' };
  return String(value == null ? '' : value).replace(/&(?:amp|lt|gt|quot|#39|#x27|nbsp);/gi, (m) => map[m.toLowerCase()] || m);
}

// A1582: canvas build-alongs (workshops/*-canvas.html) are the in-page version of
// the same project as their guide workshop, so they should carry that project's
// age instead of the generic 10+ default. The site already links each canvas to
// its guide with CANVAS_GUIDE_MAP (workshop-canvas-engine.js), so reuse it here;
// the few canvases with no mapped guide fall back to the most common age for
// their engine.
function loadCanvasGuides() {
  const map = new Map();
  try {
    const src = read(path.join(ROOT, 'workshop-canvas-engine.js'));
    const block = src.match(/CANVAS_GUIDE_MAP\s*=\s*\{([\s\S]*?)\};/);
    if (!block) return map;
    const re = /"([^"]+\.html)"\s*:\s*"([^"]+\.html)"/g;
    let m;
    while ((m = re.exec(block[1].replace(/\/\/[^\n]*/g, '')))) {
      map.set(m[1].replace(/\.html$/, ''), m[2].replace(/\.html$/, ''));
    }
  } catch { /* fall back to the engine age below */ }
  return map;
}

/* ── WORKSHOPS ───────────────────────────────────────────── */

function generateWorkshops() {
  const files = walk(path.join(ROOT, 'workshops'), { ext: '.html', ignore: IGNORE_DIRS });
  const workshops = [];
  const engines = {};
  const canvasGuides = loadCanvasGuides();

  for (const file of files) {
    const slug = slugFromFilename(file);
    // Keep nested workshop pages (for example workshops/run-sheets/*.html)
    // addressable at their real path, not a flattened root URL.
    const rel = path.relative(path.join(ROOT, 'workshops'), file).split(path.sep).join('/');
    const html = read(file);
    if (!html) continue;

    // Skip non-workshop pages
    if (slug === 'my-progress') continue;

    // A2962: the Godot Lab launcher and its embedded editor are reached from the
    // Godot hub, not the catalogue. They are noindex, and both are index.html,
    // so including them collides on the id "index".
    if (rel.startsWith('godot-lab/')) continue;

    // A1540: engine hub pages (workshops/engine-*.html) are navigation, not
    // workshops, so they must not be counted or listed in the catalogue.
      if (/<meta\s+name=["']jvds-kind["']\s+content=["'](engine-hub|course-hub|builder-shell|demo)["']/i.test(html)) continue;

    // A1409: 3D asset builders are catalogued as Tools, not workshops.
    if (BUILDER_IDS.has(slug)) continue;

    // Skip redirect stubs (retired or de-duplicated pages that forward elsewhere)
    if (/http-equiv=["']refresh["']/i.test(html)) continue;

    // A3476: a build canvas is the in-page version of its guide workshop and is
    // linked from that card as the browser alternative. Never list it as a
    // separate catalogue card.
    if (/-canvas$/.test(slug)) continue;

    const title = decodeEntities(extract(html, /<title>([^<|]+)/));
    const desc = decodeEntities(extract(html, /<meta\s+name="description"\s+content="([^"]+)"/));
    const themeColor = extract(html, /<meta\s+name="theme-color"\s+content="([^"]+)"/);
    const prev = EXISTING_META.get(slug);
    /* A3070: a build-along can be browser-first even when its engine needs an
       install. The page declares that explicitly so the catalogue and the needs
       banner do not tell a learner to install the app before they start. */
    const pageNeeds = extract(html, /<meta\s+name=["']jvds-needs["']\s+content=["']([^"']+)["']/);
    const needs = pageNeeds || (prev && prev.needs) || '';
    const engineOverride = extract(html, /<meta\s+name=["']jvds-engine["']\s+content=["']([^"']+)["']/);
    /* A3100: an install workshop can name the browser page a school learner can
       use for the same step. The catalogue and kit read this instead of guessing
       from an engine studio that may not exist. */
    const alternative = extract(html, /<meta\s+name=["']jvds-alternative["']\s+content=["']([^"']+)["']/);
    const alternativeTitle = extract(html, /<meta\s+name=["']jvds-alternative-title["']\s+content=["']([^"']+)["']/);

    // Determine engine from the page, then from the filename prefix.
    let engine = engineOverride || 'General';
    const prefixes = {
      'godot': 'Godot', 'scratch': 'Scratch', 'unity': 'Unity',
      'unreal': 'Unreal', 'roblox': 'Roblox', 'python': 'Python',
      'javascript': 'JavaScript', 'js-': 'JavaScript', 'cpp': 'C++',
      'gdevelop': 'GDevelop', 'defold': 'Defold', 'java-': 'Java',
      'gml': 'GML/GameMaker', 'pico8': 'PICO-8', 'blender': 'Blender',
      'mugen': 'MUGEN', 'tinkercad': 'TinkerCAD', 'minecraft': 'Minecraft',
      'openrct2': 'OpenRCT2', 'stardew': 'Stardew Valley',
      'terraria': 'Terraria'
    };
    for (const [prefix, eng] of Object.entries(prefixes)) {
      if (slug.startsWith(prefix)) { engine = eng; break; }
    }

    // Determine if it's a series landing page
    const isSeries = slug.startsWith('my-first-');

    // Determine difficulty from title/desc
    let difficulty = 'beginner';
    const combined = (title + ' ' + desc).toLowerCase();
    if (combined.includes('advanced') || combined.includes('procedural') || combined.includes('shaders')) difficulty = 'advanced';
    else if (combined.includes('intermediate') || combined.includes('part 2') || combined.includes('level 2')) difficulty = 'intermediate';

    // Determine age range. A page that states "Ages 12+" keeps that exact guide;
    // otherwise fall back to the coarse catalogue buckets.
    let ageRange = '10+';
    const ageMatch = combined.match(/ages\s+(\d+)\s*\+/);
    if (ageMatch) ageRange = ageMatch[1] + '+';
    else if (combined.includes('ages 4') || combined.includes('ages 5') || combined.includes('tiny learners')) ageRange = '4-6';
    else if (combined.includes('ages 6') || combined.includes('ages 7') || combined.includes('ages 8')) ageRange = '7-9';
    else if (combined.includes('ages 10') || combined.includes('ages 12') || combined.includes('teen')) ageRange = '10-14';

    // Extract step count from workshop engine config
    let steps = 0;
    const stepMatch = html.match(/WORKSHOP_TOTAL\s*=\s*(\d+)/) || html.match(/data-workshop-total="(\d+)"/);
    if (stepMatch) steps = parseInt(stepMatch[1], 10);

    // Determine tags from title and desc
    const tags = [];
    if (combined.includes('platformer')) tags.push('platformer');
    if (combined.includes('racing')) tags.push('racing');
    if (combined.includes('shooter')) tags.push('shooter');
    if (combined.includes('puzzle')) tags.push('puzzle');
    if (combined.includes('rpg') || combined.includes('role play')) tags.push('rpg');
    if (combined.includes('horror')) tags.push('horror');
    if (combined.includes('tycoon')) tags.push('tycoon');
    if (combined.includes('simulator')) tags.push('simulator');
    if (combined.includes('obby')) tags.push('obby');
    if (combined.includes('story') || combined.includes('narrative')) tags.push('narrative');
    if (combined.includes('animation')) tags.push('animation');
    if (combined.includes('3d') || combined.includes('3D')) tags.push('3d');
    if (combined.includes('2d') || combined.includes('2D')) tags.push('2d');
    if (isSeries) tags.push('series');

    // cover from og:image or fallback
    let cover = extract(html, /<meta\s+property="og:image"\s+content="([^"]+)"/);
    if(!cover) cover = extract(html, /<meta\s+name="og:image"\s+content="([^"]+)"/);
    if(cover && cover.startsWith('https://jvdesignstudio.co.uk')) cover = cover.replace('https://jvdesignstudio.co.uk','');
    if(!cover) cover = null;
    // A804: display covers prefer webp siblings (page og:image stays PNG for crawlers)
    if(cover && cover.endsWith('.png')){
      try{
        const op = path.join(ROOT, cover.replace(/^\//,''));
        const wp = op.replace(/\.png$/,'.webp');
        if(fs.existsSync(wp) && fs.existsSync(op)) cover = cover.replace(/\.png$/,'.webp');
      }catch(e){}
    }
    // A3407: a dedicated workshop cover (assets/workshop-covers/<id>.webp) wins
    // over the page's generic og:image, so the hub keeps its designed art.
    try{
      const coverFile = '/assets/workshop-covers/' + slug + '.webp';
      if(fs.existsSync(path.join(ROOT, coverFile.replace(/^\//,'')))) cover = coverFile;
    }catch(e){}
    // themeColor fallback
    let tc = themeColor || '#BC4749';
    // steps fallback: if not found and not series, assume 6 for engine workshops
    if(steps===0 && !isSeries && !slug.includes('cheatsheet') && !slug.includes('starter')) steps = 6;
    workshops.push({
      id: slug,
      title: title || slug,
      desc: desc || '',
      engine,
      difficulty,
      ageRange,
      type: isSeries ? 'series' : 'workshop',
      tags,
      steps,
      themeColor: tc,
      cover: cover,
      url: `/workshops/${rel}`,
      ...(needs ? { needs } : {}),
      ...(prev && prev.app ? { app: prev.app } : {}),
      ...(alternative ? { alternative: { title: alternativeTitle || 'the browser studio', url: alternative } } : {}),
      ...(prev && prev.legacyDuplicateOf ? { legacyDuplicateOf: prev.legacyDuplicateOf } : {}),
      ...(EXISTING_LEGACY.has(slug) ? { legacyOverride: true } : {})
    });

    if (!engines[engine]) engines[engine] = 0;
    engines[engine]++;
  }

  // A1582: a canvas page inherits the age of the project it builds.
  const byId = new Map(workshops.map((w) => [w.id, w]));
  const engineAges = {};
  for (const w of workshops) {
    if (/-canvas$/.test(w.id) || !w.ageRange) continue;
    const tally = engineAges[w.engine] || (engineAges[w.engine] = {});
    tally[w.ageRange] = (tally[w.ageRange] || 0) + 1;
  }
  for (const w of workshops) {
    if (!/-canvas$/.test(w.id)) continue;
    const parent = canvasGuides.get(w.id);
    if (parent && byId.has(parent)) {
      w.ageRange = byId.get(parent).ageRange;
    } else {
      const tally = engineAges[w.engine];
      if (tally) w.ageRange = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
    }
  }

  // Sort by engine then title
  workshops.sort((a, b) => a.engine.localeCompare(b.engine) || a.title.localeCompare(b.title));

  console.log(`  workshops.json: ${workshops.length} entries`);
  console.log(`  Engines: ${Object.entries(engines).map(([k,v]) => `${k}(${v})`).join(', ')}`);

  return workshops;
}

/* ── GAMES ───────────────────────────────────────────────── */

function generateGames() {
  // Parse games-registry.js
  const regPath = path.join(ROOT, 'games-registry.js');
  const regSrc = read(regPath);

  // Extract the array via eval (safe for local build script)
  let games = [];
  try {
    const fn = new Function('const window = { JVDS_GAMES: [] };\n' + regSrc + ';\nreturn window.JVDS_GAMES;');
    games = fn();
  } catch (e) {
    console.error('  Failed to parse games-registry.js:', e.message);
    return [];
  }

  try {
    const extraPath = path.join(ROOT, 'games-extras.js');
    if (fs.existsSync(extraPath)) {
      const extraSrc = read(extraPath);
      const extraFn = new Function('const window = { JVDS_EXTRA_GAMES: [] };\n' + extraSrc + ';\nreturn window.JVDS_EXTRA_GAMES;');
      games = games.concat(extraFn());
    }
  } catch (e) {
    console.error('  Failed to parse games-extras.js:', e.message);
  }

  // Enrich with character associations and connected books
  const characterMap = {
    'lumo': { character: 'Lumo', emoji: '🦊' },
    'pip': { character: 'Pip', emoji: '🐢' },
    'echo': { character: 'Echo', emoji: '🦎' },
    'stardust': { character: 'Stardust', emoji: '✨' },
    'elara': { character: 'Elara', emoji: '🔮' }
  };

  const enriched = games.map(g => {
    let character = null;
    const lower = (g.title + ' ' + g.id).toLowerCase();
    for (const [key, val] of Object.entries(characterMap)) {
      if (lower.includes(key)) { character = val.character; break; }
    }

    return {
      id: g.id,
      title: g.title,
      tag: g.tag,
      emoji: g.emoji,
      category: g.cat,
      cover: g.cover,
      bg: g.bg,
      desc: g.desc,
      kids: g.kids || false,
      age: g.age || null,
      character,
      url: `/games/${g.file}`
    };
  });

  console.log(`  games.json: ${enriched.length} entries`);
  return enriched;
}

/* ── TOOLS ───────────────────────────────────────────────── */

function generateTools() {
  // Enumerate every indexable tool on disk (noindex pages are excluded, sitemap parity)
  const toolsDir = path.join(ROOT, 'tools');
  const files = fs.existsSync(toolsDir) ? fs.readdirSync(toolsDir).filter(f=>f.endsWith('.html')).sort() : [];
  const tools = [];
  for(const file of files){
    const html = read(path.join(toolsDir, file));
    if(!html) continue;
    if(/<meta[^>]+name=["']robots["'][^>]*noindex/i.test(html)) continue;
    // skip dev templates without real content
    if(['project-tracker.html','dev-board.html'].includes(file)) continue;
    const slug = file.replace('.html','');
    const title = extract(html, /<title>([^<|]+)/) || slug.replace(/-/g,' ');
    const desc = extract(html, /<meta\s+name="description"\s+content="([^"]+)"/) || '';
    // Category inference. Reference material (cheatsheets, glossaries, guides) is
    // not a maker tool, so classify it as Reference first instead of letting a
    // stray keyword such as "audio" in a cheatsheet blurb land it in Make Audio.
    const lower=(title+' '+desc).toLowerCase();
    const isReference=/cheat ?sheet|glossary|keyboard shortcut|quick reference|starter guide|starter setup|parent|teacher|gallery/.test(lower);
    let category='General';
    if(isReference) category='Reference';
    else if(lower.includes('pixel')||lower.includes('sprite')||lower.includes('icon')) category='Make Art';
    else if(lower.includes('audio')||lower.includes('sfx')||lower.includes('sound')||lower.includes('drum')) category='Make Audio';
    else if(lower.includes('level')||lower.includes('world')||lower.includes('map')||lower.includes('tileset')) category='Build Worlds';
    else if(lower.includes('story')||lower.includes('gdd')||lower.includes('quest')||lower.includes('error')) category='Plan & Write';
    else if(lower.includes('arcade')||lower.includes('buildlab')||lower.includes('particle')) category='Build & Ship';
    const tags=[];
    if(lower.includes('pixel')) tags.push('Pixel Art');
    if(lower.includes('3d')) tags.push('3D');
    tools.push({ id: slug, title: title.trim(), desc: desc.trim().slice(0,180), category, tags, comingSoon:false, url:`/tools/${file}` });
  }
  // A1409: 3D asset builders live in workshops/ but are Tools (they export assets).
  for (const b of BUILDERS) {
    tools.push({ id: b.id, title: b.title, desc: b.desc, category: 'Build Worlds', tags: b.tags || ['3D'], comingSoon: false, url: `/workshops/3d-builder.html?preset=${b.id.replace(/-builder$/, '')}` });
  }
  console.log(`  tools.json: ${tools.length} entries (indexable, noindex excluded)`);
  return tools;
}

/* ── BOOKS ───────────────────────────────────────────────── */

function generateBooks() {
  const books = [
    {
      id: 'lumo-and-the-grumble-grit',
      title: 'Lumo and the Grumble-Grit',
      theme: 'Anxiety · Resilience',
      ageRange: '4-8',
      character: 'Lumo',
      emoji: '🦊',
      cover: 'lumo-front-cover-concept-v001.webp',
      desc: 'A purple fox learns that carrying something heavy doesn\'t mean stopping , it means finding a quieter kind of strong.',
      status: 'coming-soon',
      url: '/books/lumo_and_the_grumble_grit.html'
    },
    {
      id: 'pip-and-the-night-sky',
      title: 'Pip & The Great Dark',
      theme: 'Fear of the Dark',
      ageRange: '3-7',
      character: 'Pip',
      emoji: '🐢',
      cover: 'pip-cover.webp',
      desc: 'A small tortoise afraid of the night sky discovers that the dark holds wonder, not just danger.',
      status: 'coming-soon',
      url: '/books/Pip_and_the_night_sky.html'
    },
    {
      id: 'echo-and-the-mountain-of-choices',
      title: 'Echo & the Mountain of Choices',
      theme: 'Courage · Choices',
      ageRange: '5-8',
      character: 'Echo',
      emoji: '🦎',
      cover: 'axo-adventure.webp',
      desc: 'An axolotl climbs a mountain one small try at a time , a story about resilience and thinking differently.',
      status: 'coming-soon',
      url: '/books/Echo_and_the_mountain_of_choice.html'
    },
    {
      id: 'elara-and-the-wire-web-key',
      title: 'Elara & the Wire-Web Key',
      theme: 'Online Safety',
      ageRange: '4-8',
      character: 'Elara',
      emoji: '🔮',
      cover: 'Elara.webp',
      desc: 'A heartwarming story about safe online exploration, clever thinking, and trusting the right people.',
      status: 'coming-soon',
      url: '/books/Elara.html'
    },
    {
      id: 'stardusts-cosmic-adventure',
      title: "Stardust's Cosmic Adventure",
      theme: 'Belonging · Space',
      ageRange: '2-6',
      character: 'Stardust',
      emoji: '✨',
      cover: 'front-cover-concept.webp',
      desc: 'A magical journey through the cosmos sparking wonder, curiosity, and a sense of belonging in the universe.',
      status: 'coming-soon',
      url: '/books/Stardust.html'
    }
  ];

  console.log(`  books.json: ${books.length} entries`);
  return books;
}

/* ── CHARACTERS ──────────────────────────────────────────── */

function generateCharacters() {
  const characters = [
    {
      id: 'stardust',
      name: 'Stardust',
      role: 'Imagine',
      verb: 'Imagine',
      species: 'Dream spirit',
      emoji: '\u2728',
      color: '#FFC733',
      colorName: 'Golden',
      palette: [
        { name: 'Main', hex: '#FFC733' },
        { name: 'Core glow', hex: '#FFE566' },
        { name: 'Edge shade', hex: '#FF9800' },
        { name: 'Sparkle', hex: '#FFF4B8' }
      ],
      art: { badge: '/assets/mascots/stardust-badge.webp', hero: '/assets/mascots/stardust-hero.webp', sheet: '/assets/mascots/stardust-sheet.png' },
      desc: 'A tiny speck of stardust drifting through the cosmos, searching for where they belong. Stardust represents wonder, curiosity, and the joy of exploration.',
      books: ['stardusts-cosmic-adventure'],
      games: ['stardust'],
      tools: []
    },
    {
      id: 'lumo',
      name: 'Lumo',
      role: 'Learn',
      verb: 'Learn',
      species: 'Purple fox',
      emoji: '\u{1F98A}',
      color: '#8B5CF6',
      colorName: 'Purple',
      palette: [
        { name: 'Main fur', hex: '#8B5CF6' },
        { name: 'Light fur', hex: '#D0B0FF' },
        { name: 'Dark fur', hex: '#4A1A90' },
        { name: 'Cloak', hex: '#1C1C1C' }
      ],
      art: { badge: '/assets/mascots/lumo-badge.webp', hero: '/assets/mascots/lumo-hero.webp', sheet: '/assets/mascots/lumo-sheet.png' },
      desc: 'A quiet fox who carries the Grumble-Grit, a heavy stone representing invisible struggles. Lumo teaches that strength is not about never struggling, but about finding quieter ways to keep going.',
      books: ['lumo-and-the-grumble-grit'],
      games: ['garden-defense', 'lumo-firefly', 'lumo-dash'],
      tools: []
    },
    {
      id: 'ember',
      name: 'Ember',
      role: 'Create',
      verb: 'Create',
      species: 'Pink tiger',
      emoji: '\u{1F42F}',
      color: '#E8608A',
      colorName: 'Pink',
      palette: [
        { name: 'Main fur', hex: '#E8608A' },
        { name: 'Light fur', hex: '#F8A8BE' },
        { name: 'Stripes', hex: '#C04070' },
        { name: 'Eyes', hex: '#3DB850' },
        { name: 'Cape', hex: '#2A2A2A' }
      ],
      art: { badge: '/assets/mascots/ember-badge.webp', hero: '/assets/mascots/ember-hero.webp', sheet: '/assets/mascots/ember-sheet.png' },
      desc: 'A brave pink tiger with green eyes and a dark cape. Ember helps a learner build, experiment and make a first version without waiting for perfect.',
      books: [],
      games: [],
      tools: ['pixel-studio']
    },
    {
      id: 'pip',
      name: 'Pip',
      role: 'Play',
      verb: 'Play',
      species: 'Turtle',
      emoji: '\u{1F422}',
      color: '#5EC47E',
      colorName: 'Green',
      palette: [
        { name: 'Main skin', hex: '#5EC47E' },
        { name: 'Shell', hex: '#3D6830' },
        { name: 'Cloak', hex: '#2A5538' },
        { name: 'Plastron', hex: '#B8E8CA' }
      ],
      art: { badge: '/assets/mascots/pip-badge.webp', hero: '/assets/mascots/pip-hero.webp', sheet: '/assets/mascots/pip-sheet.jpg' },
      desc: 'A small turtle who fears the night sky but discovers it holds wonder, not just danger. Pip represents curiosity overcoming fear and the courage to try one more time.',
      books: ['pip-and-the-night-sky'],
      games: ['star-connect', 'bakery-empire'],
      tools: []
    },
    {
      id: 'echo',
      name: 'Echo',
      role: 'Improve',
      verb: 'Improve',
      species: 'Axolotl',
      emoji: '\u{1F98E}',
      color: '#4E9E5F',
      colorName: 'Green',
      palette: [
        { name: 'Main skin', hex: '#F2A8BC' },
        { name: 'Gills', hex: '#FF90A8' },
        { name: 'Cloak', hex: '#2D6B3A' },
        { name: 'Eyes', hex: '#5B2D8A' },
        { name: 'Compass', hex: '#B8860B' }
      ],
      art: { badge: '/assets/mascots/echo-badge.webp', hero: '/assets/mascots/echo-hero.webp', sheet: '/assets/mascots/echo-sheet.jpg' },
      desc: 'An adventurous axolotl who faces choices one small try at a time. Echo represents courage, thinking differently, and the power of small steps.',
      books: ['echo-and-the-mountain-of-choices'],
      games: ['echo-flight', 'echo-fruit'],
      tools: []
    },
    {
      id: 'elara',
      name: 'Elara',
      role: 'Guest',
      verb: 'Explore',
      species: 'Human explorer',
      emoji: '\u{1F5DD}\uFE0F',
      color: '#C8B0E8',
      colorName: 'Lavender',
      palette: [
        { name: 'Lavender', hex: '#C8B0E8' },
        { name: 'Warm cream', hex: '#F0EAD6' },
        { name: 'Deep teal', hex: '#4E7D80' }
      ],
      art: { badge: '/assets/mascots/crew-together-hero.webp', hero: '/assets/mascots/crew-together-hero.webp', sheet: '/assets/mascots/crew-together-hero.webp' },
      desc: 'A clever explorer who navigates the Wire-Web with a magical key, learning about online safety and trusting the right people.',
      books: ['elara-and-the-wire-web-key'],
      games: [],
      tools: []
    }
  ];

  console.log(`  characters.json: ${characters.length} entries`);
  return characters;
}

/* ── LEARNING PATHS ──────────────────────────────────────── */

function generatePaths() {
  const paths = [
    {
      id: 'godot-beginner',
      title: 'Godot Beginner Path',
      emoji: '🎮',
      desc: 'From zero to your first Godot 4 game',
      color: '#478cbf',
      engine: 'Godot',
      ageRange: '10+',
      levels: [
        { title: 'Level 1: GDScript Basics', workshops: ['godot-gdscript-essentials'] },
        { title: 'Level 2: Your First Game', workshops: ['godot-racing-workshop'] },
        { title: 'Level 3: 2D Platformer', workshops: ['jump-jump-mario-workshop'] },
        { title: 'Level 4: Build a Complete Game', workshops: ['my-first-video-game'] }
      ],
      certificate: 'Junior Godot Developer'
    },
    {
      id: 'scratch-beginner',
      title: 'Scratch Beginner Path',
      emoji: '🐱',
      desc: 'Learn to code by making games in Scratch',
      color: '#FF7700',
      engine: 'Scratch',
      ageRange: '7-12',
      levels: [
        { title: 'Level 1: Scratch Basics', workshops: ['scratch-catch-workshop'] },
        { title: 'Level 2: Your First Game', workshops: ['my-first-scratch-game'] },
        { title: 'Level 3: Build a Platformer', workshops: ['scratch-platformer-workshop'] },
        { title: 'Level 4: Interactive Stories', workshops: ['scratch-story-workshop'] }
      ],
      certificate: 'Scratch Creator'
    },
    {
      id: 'roblox-beginner',
      title: 'Roblox Studio Path',
      emoji: '🟦',
      desc: 'Build and publish Roblox games',
      color: '#00b4ff',
      engine: 'Roblox',
      ageRange: '10+',
      levels: [
        { title: 'Level 1: Your First Game', workshops: ['my-first-roblox-studio-game'] },
        { title: 'Level 2: Build an Obby', workshops: ['roblox-obby-workshop'] },
        { title: 'Level 3: Tycoon', workshops: ['roblox-tycoon-workshop'] },
        { title: 'Level 4: Pet Simulator', workshops: ['roblox-simulator-workshop'] }
      ],
      certificate: 'Roblox Developer'
    },
    {
      id: 'python-beginner',
      title: 'Python Game Dev Path',
      emoji: '🐍',
      desc: 'Learn Python by building games with Pygame',
      color: '#ff7700',
      engine: 'Python',
      ageRange: '10+',
      levels: [
        { title: 'Level 1: Python Basics', workshops: ['python-game-builder'] },
        { title: 'Level 2: Catch Game', workshops: ['python-catch-workshop'] },
        { title: 'Level 3: Build Breakout', workshops: ['python-breakout-workshop'] },
        { title: 'Level 4: Platformer', workshops: ['python-platformer-workshop'] }
      ],
      certificate: 'Python Game Developer'
    },
    {
      id: 'unity-beginner',
      title: 'Unity Beginner Path',
      emoji: '🟢',
      desc: 'Start building 2D games in Unity',
      color: '#5bc0f8',
      engine: 'Unity',
      ageRange: '12+',
      levels: [
        { title: 'Level 1: 2D Platformer', workshops: ['unity-2d-platformer'] },
        { title: 'Level 2: Top-Down Shooter', workshops: ['unity-top-down-shooter'] },
        { title: 'Level 3: 3D Platformer', workshops: ['unity-3d-platformer'] }
      ],
      certificate: 'Unity Beginner'
    },
    {
      id: 'tiny-learners-path',
      title: 'Tiny Learners Path',
      emoji: '🌱',
      desc: 'Creative play for ages 4-6',
      color: '#FF6B6B',
      engine: 'General',
      ageRange: '4-6',
      levels: [
        { title: 'Explore Activities', workshops: ['tiny-learners'] },
        { title: 'Draw & Create', workshops: ['tiny-learners'] }
      ],
      certificate: 'Tiny Creator'
    }
,
    {
      "id": "blender-beginner",
      "title": "Blender and 3D Modelling Path",
      "emoji": "🧊",
      "desc": "From a first cube to a finished, lit 3D scene",
      "color": "#e8833a",
      "engine": "Blender",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: First 3D Scene",
          "workshops": [
            "blender-cube-workshop"
          ]
        },
        {
          "title": "Level 2: Character and Rig",
          "workshops": [
            "blender-character-workshop",
            "blender-rigging-workshop"
          ]
        },
        {
          "title": "Level 3: Animate and Texture",
          "workshops": [
            "blender-animation-workshop",
            "blender-materials-workshop"
          ]
        },
        {
          "title": "Level 4: Light and Finish",
          "workshops": [
            "blender-lighting-workshop",
            "blender-scene-workshop"
          ]
        }
      ],
      "certificate": "Blender Scene Creator"
    },
    {
      "id": "cpp-beginner",
      "title": "C++ Game Development Path",
      "emoji": "⚙️",
      "desc": "Build real games with C++ and SFML, from Pong to tower defence",
      "color": "#8ab8e8",
      "engine": "C++",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Pong and Snake",
          "workshops": [
            "cpp-pong-workshop",
            "cpp-snake-workshop"
          ]
        },
        {
          "title": "Level 2: Breakout",
          "workshops": [
            "cpp-breakout-workshop"
          ]
        },
        {
          "title": "Level 3: Platformer",
          "workshops": [
            "cpp-platformer-workshop",
            "cpp-platformer-part2-workshop"
          ]
        },
        {
          "title": "Level 4: Tower Defence",
          "workshops": [
            "cpp-tower-part1-workshop",
            "cpp-tower-part2-workshop"
          ]
        }
      ],
      "certificate": "C++ Game Developer"
    },
    {
      "id": "defold-beginner",
      "title": "Defold Game Path",
      "emoji": "🐉",
      "desc": "Six small games that teach the Defold way",
      "color": "#d94f5c",
      "engine": "Defold",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Pong",
          "workshops": [
            "defold-pong-workshop"
          ]
        },
        {
          "title": "Level 2: Snake and Dungeon",
          "workshops": [
            "defold-snake-workshop",
            "defold-dungeon-workshop"
          ]
        },
        {
          "title": "Level 3: Shooter and Puzzle",
          "workshops": [
            "defold-shooter-workshop",
            "defold-puzzle-workshop"
          ]
        },
        {
          "title": "Level 4: Platformer",
          "workshops": [
            "defold-platformer-workshop"
          ]
        }
      ],
      "certificate": "Defold Game Builder"
    },
    {
      "id": "gdevelop-beginner",
      "title": "GDevelop Visual Game Path",
      "emoji": "🎨",
      "desc": "Make games with visual events, no typing needed",
      "color": "#8b5cf6",
      "engine": "GDevelop",
      "ageRange": "7-9",
      "levels": [
        {
          "title": "Level 1: Pong and Snake",
          "workshops": [
            "gdevelop-pong-workshop",
            "gdevelop-snake-workshop"
          ]
        },
        {
          "title": "Level 2: Platformer",
          "workshops": [
            "gdevelop-platformer-workshop"
          ]
        },
        {
          "title": "Level 3: Shooter",
          "workshops": [
            "gdevelop-shooter-workshop"
          ]
        },
        {
          "title": "Level 4: Point and Click Adventure",
          "workshops": [
            "gdevelop-pointclick-workshop",
            "gdevelop-adventure-workshop"
          ]
        }
      ],
      "certificate": "GDevelop Creator"
    },
    {
      "id": "gml-beginner",
      "title": "GameMaker Path",
      "emoji": "🎮",
      "desc": "Learn GML through five finished games",
      "color": "#f5c842",
      "engine": "GML/GameMaker",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Pong",
          "workshops": [
            "gml-pong-workshop"
          ]
        },
        {
          "title": "Level 2: Platformer",
          "workshops": [
            "gml-platformer-workshop"
          ]
        },
        {
          "title": "Level 3: Breakout and Shooter",
          "workshops": [
            "gml-breakout-workshop",
            "gml_shooter_trainer_project"
          ]
        },
        {
          "title": "Level 4: RPG",
          "workshops": [
            "gml-rpg-workshop"
          ]
        }
      ],
      "certificate": "GameMaker Creator"
    },
    {
      "id": "java-beginner",
      "title": "Java Game Development Path",
      "emoji": "☕",
      "desc": "From Pong to a three-part Java RPG",
      "color": "#f89820",
      "engine": "Java",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Pong and Breakout",
          "workshops": [
            "java-pong-workshop",
            "java-breakout-workshop"
          ]
        },
        {
          "title": "Level 2: Space Shooter",
          "workshops": [
            "java-space-workshop"
          ]
        },
        {
          "title": "Level 3: RPG World",
          "workshops": [
            "java-rpg-part1-workshop"
          ]
        },
        {
          "title": "Level 4: RPG Combat and Quests",
          "workshops": [
            "java-rpg-part2-workshop",
            "java-rpg-part3-workshop"
          ]
        }
      ],
      "certificate": "Java Game Developer"
    },
    {
      "id": "javascript-beginner",
      "title": "JavaScript Browser Game Path",
      "emoji": "🌐",
      "desc": "Six browser games with no installs",
      "color": "#f7df1e",
      "engine": "JavaScript",
      "ageRange": "10-14",
      "levels": [
        {
          "title": "Level 1: Flappy and Memory",
          "workshops": [
            "js-flappy-workshop",
            "js-memory-workshop"
          ]
        },
        {
          "title": "Level 2: Breakout and Snake",
          "workshops": [
            "js-breakout-workshop",
            "js-snake-workshop"
          ]
        },
        {
          "title": "Level 3: Platformer Builder",
          "workshops": [
            "js-platformer-builder"
          ]
        },
        {
          "title": "Level 4: Platformer Part 2",
          "workshops": [
            "js-platformer-part2-workshop"
          ]
        }
      ],
      "certificate": "Browser Game Developer"
    },
    {
      "id": "mugen-beginner",
      "title": "MUGEN Fighter Path",
      "emoji": "🥊",
      "desc": "Build a fighter, a stage and a full MUGEN game",
      "color": "#bc4749",
      "engine": "MUGEN",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: First Stage and Fighter",
          "workshops": [
            "add-your-own-stage",
            "mugen-basics-workshop"
          ]
        },
        {
          "title": "Level 2: Fighter Files",
          "workshops": [
            "mugen-world-ep1-setup",
            "mugen-world-ep2-fighter-files",
            "mugen-world-ep3-sprites-palette"
          ]
        },
        {
          "title": "Level 3: Moves and States",
          "workshops": [
            "mugen-world-ep4-animations",
            "mugen-world-ep5-commands",
            "mugen-world-ep6-states",
            "mugen-world-ep7-hitboxes"
          ]
        },
        {
          "title": "Level 4: Stage, AI and Full Game",
          "workshops": [
            "mugen-world-ep8-stage",
            "mugen-world-ep9-ai",
            "mugen-world-ep10-game",
            "mugen-ai-workshop"
          ]
        }
      ],
      "certificate": "MUGEN Fighter Creator"
    },
    {
      "id": "minecraft-beginner",
      "title": "Minecraft Datapack and Mod Path",
      "emoji": "⛏️",
      "desc": "Start with datapacks, then build a full Fabric mod",
      "color": "#4f8a2c",
      "engine": "Minecraft",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Datapack Basics",
          "workshops": [
            "minecraft-world-ep1-setup",
            "minecraft-world-ep2-first-recipe"
          ]
        },
        {
          "title": "Level 2: Datapack Data",
          "workshops": [
            "minecraft-world-ep3-namespace",
            "minecraft-world-ep4-functions",
            "minecraft-world-ep5-loot"
          ]
        },
        {
          "title": "Level 3: Datapack Design",
          "workshops": [
            "minecraft-world-ep6-tags-advancements",
            "minecraft-world-ep7-debug",
            "minecraft-world-ep8-design-share"
          ]
        },
        {
          "title": "Level 4: First Mod",
          "workshops": [
            "minecraft-first-item-mod",
            "minecraft-custom-block-mod",
            "minecraft-custom-food-mod"
          ]
        },
        {
          "title": "Level 5: Mod Capstone",
          "workshops": [
            "minecraft-custom-tool-mod",
            "minecraft-custom-mob-mod",
            "minecraft-lucky-mod"
          ]
        }
      ],
      "certificate": "Minecraft Modder"
    },
    {
      "id": "openrct2-beginner",
      "title": "OpenRCT2 Plugin Path",
      "emoji": "🎢",
      "desc": "Write real park plugins in JavaScript and Python",
      "color": "#c98a2e",
      "engine": "OpenRCT2",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Setup and First Plugin",
          "workshops": [
            "openrct2-world-ep1-setup",
            "openrct2-world-ep2-first-plugin"
          ]
        },
        {
          "title": "Level 2: Events and Park Data",
          "workshops": [
            "openrct2-world-ep3-events",
            "openrct2-world-ep4-read-the-park"
          ]
        },
        {
          "title": "Level 3: Guests and Rescue",
          "workshops": [
            "openrct2-world-ep5-guests",
            "openrct2-world-ep6-swim-rescue"
          ]
        },
        {
          "title": "Level 4: Debug, Share and Python",
          "workshops": [
            "openrct2-world-ep7-test-debug",
            "openrct2-world-ep8-design-share",
            "openrct2-modding-builder"
          ]
        }
      ],
      "certificate": "OpenRCT2 Plugin Developer"
    },
    {
      "id": "pico8-beginner",
      "title": "PICO-8 Cart Path",
      "emoji": "🕹️",
      "desc": "Six tiny games for the fantasy console",
      "color": "#ff004d",
      "engine": "PICO-8",
      "ageRange": "7-9",
      "levels": [
        {
          "title": "Level 1: Pong",
          "workshops": [
            "pico8-pong-workshop"
          ]
        },
        {
          "title": "Level 2: Snake and Dungeon",
          "workshops": [
            "pico8-snake-workshop",
            "pico8-dungeon-workshop"
          ]
        },
        {
          "title": "Level 3: Shooter and Match-3",
          "workshops": [
            "pico8-shooter-workshop",
            "pico8-match3-workshop"
          ]
        },
        {
          "title": "Level 4: Platformer",
          "workshops": [
            "pico8-platformer-workshop"
          ]
        }
      ],
      "certificate": "PICO-8 Cart Creator"
    },
    {
      "id": "stardew-beginner",
      "title": "Stardew Valley World Path",
      "emoji": "🌾",
      "desc": "Edit, decorate and share your own Stardew world",
      "color": "#8bc34a",
      "engine": "Stardew Valley",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Setup and Mods Folder",
          "workshops": [
            "stardew-world-ep1-setup",
            "stardew-world-ep2-mods-folder"
          ]
        },
        {
          "title": "Level 2: First Map Change",
          "workshops": [
            "stardew-world-ep3-first-tile",
            "stardew-world-ep4-layers"
          ]
        },
        {
          "title": "Level 3: Properties and Build",
          "workshops": [
            "stardew-world-ep5-tile-properties",
            "stardew-world-ep6-build-and-decorate",
            "stardew-world-ep7-warps"
          ]
        },
        {
          "title": "Level 4: New Area and Package",
          "workshops": [
            "stardew-world-ep8-new-area",
            "stardew-world-ep9-package-mod"
          ]
        },
        {
          "title": "Level 5: Fix, Play and Design",
          "workshops": [
            "stardew-world-ep10-troubleshoot",
            "stardew-world-ep11-play-share",
            "stardew-world-ep12-design"
          ]
        }
      ],
      "certificate": "Stardew World Builder"
    },
    {
      "id": "terraria-beginner",
      "title": "Terraria World Path",
      "emoji": "🌳",
      "desc": "Build, shape and share a Terraria world",
      "color": "#7cb342",
      "engine": "Terraria",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Setup and World File",
          "workshops": [
            "terraria-world-ep1-setup",
            "terraria-world-ep2-world-file"
          ]
        },
        {
          "title": "Level 2: First Change and Layers",
          "workshops": [
            "terraria-world-ep3-first-change",
            "terraria-world-ep4-layers"
          ]
        },
        {
          "title": "Level 3: Biomes and Build",
          "workshops": [
            "terraria-world-ep5-biomes",
            "terraria-world-ep6-build-decorate",
            "terraria-world-ep7-tunnels"
          ]
        },
        {
          "title": "Level 4: New Area and Share",
          "workshops": [
            "terraria-world-ep8-new-area",
            "terraria-world-ep9-package-share"
          ]
        },
        {
          "title": "Level 5: Fix, Play and Design",
          "workshops": [
            "terraria-world-ep10-fix-it",
            "terraria-world-ep11-play-share",
            "terraria-world-ep12-design"
          ]
        }
      ],
      "certificate": "Terraria World Builder"
    },
    {
      "id": "tinkercad-beginner",
      "title": "TinkerCAD 3D Print Path",
      "emoji": "🧱",
      "desc": "Eight designs that end in something you can print",
      "color": "#9333ea",
      "engine": "TinkerCAD",
      "ageRange": "7-9",
      "levels": [
        {
          "title": "Level 1: First Prints",
          "workshops": [
            "tinkercad-ep1-spinner",
            "tinkercad-ep2-popit"
          ]
        },
        {
          "title": "Level 2: Blocks and Patterns",
          "workshops": [
            "tinkercad-ep3-blocks",
            "tinkercad-ep4-pattern"
          ]
        },
        {
          "title": "Level 3: Useful Objects",
          "workshops": [
            "tinkercad-ep5-phonestand",
            "tinkercad-ep6-marblerun"
          ]
        },
        {
          "title": "Level 4: Personal and Shape Set",
          "workshops": [
            "tinkercad-ep7-keychain",
            "tinkercad-ep8-shapes"
          ]
        }
      ],
      "certificate": "3D Print Designer"
    },
    {
      "id": "unreal-beginner",
      "title": "Unreal Engine Blueprint Path",
      "emoji": "🔺",
      "desc": "From Blueprint basics to a networked game",
      "color": "#e8841a",
      "engine": "Unreal",
      "ageRange": "10+",
      "levels": [
        {
          "title": "Level 1: Blueprint Basics",
          "workshops": [
            "unreal-basics-workshop"
          ]
        },
        {
          "title": "Level 2: Shooter and Clicker",
          "workshops": [
            "unreal-blueprint-shooter",
            "unreal-clicker-builder"
          ]
        },
        {
          "title": "Level 3: 2D and Fighter",
          "workshops": [
            "unreal-2d-platformer",
            "unreal-fighter-workshop"
          ]
        },
        {
          "title": "Level 4: Survival and C++",
          "workshops": [
            "unreal-zombie-survivor",
            "unreal-top-down-shooter"
          ]
        },
        {
          "title": "Level 5: Advanced and Multiplayer",
          "workshops": [
            "unreal-advanced-workshop",
            "unreal-multiplayer-workshop"
          ]
        }
      ],
      "certificate": "Unreal Blueprint Developer"
    }
  ];

  const workshopsDir = path.join(ROOT, 'workshops');
  const missing = [];
  paths.forEach((p) => (p.levels || []).forEach((l) => (l.workshops || []).forEach((w) => {
    if (!fs.existsSync(path.join(workshopsDir, w + '.html'))) missing.push(`${p.id} -> ${w}`);
  })));
  if (missing.length) {
    throw new Error(`paths.json references ${missing.length} workshop(s) that do not exist: ${missing.join(', ')}. Repoint them to real files before generating.`);
  }

  console.log(`  paths.json: ${paths.length} entries`);
  return paths;
}

/* ── STATS ───────────────────────────────────────────────── */

// Count every public workshops/*.html page that is not marked noindex,
// including the engine hub pages. This is NOT the workshop catalogue count:
// the catalogue (content/workshops.json) excludes engine hubs, builder
// shells, demos and canvas build-alongs. Keep this as a separate stat so
// visitor-facing totals and page coverage tests never confuse the two.
function publicWorkshopPageCount() {
  const dir = path.join(ROOT, 'workshops');
  return fs.readdirSync(dir)
    .filter((file) => file.endsWith('.html'))
    .filter((file) => !/<meta\s+name=["']robots["'][^>]*noindex/i.test(read(path.join(dir, file))))
    .length;
}

function generateStats(workshops, games, tools, books) {
  const stats = {
    generated: buildTime(),
    workshops: workshops.length,
    workshopPages: publicWorkshopPageCount(),
    games: games.length,
    tools: tools.filter(t => !t.comingSoon).length,
    books: books.length,
    engines: {},
    toolCategories: {}
  };

  workshops.forEach(w => {
    stats.engines[w.engine] = (stats.engines[w.engine] || 0) + 1;
  });

  tools.forEach(t => {
    stats.toolCategories[t.category] = (stats.toolCategories[t.category] || 0) + 1;
  });

  console.log(`  stats.json: ${stats.workshops} workshops, ${stats.games} games, ${stats.tools} tools, ${stats.books} books`);
  return stats;
}

/* ── MAIN ────────────────────────────────────────────────── */

function main() {
  console.log('Generating content data...');

  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

  const workshops = generateWorkshops();
  const games = generateGames();
  const tools = generateTools();
  const books = generateBooks();
  const characters = generateCharacters();
  const paths = generatePaths();
  const stats = generateStats(workshops, games, tools, books);

  fs.writeFileSync(path.join(OUT, 'workshops.json'), JSON.stringify(workshops, null, 2));
  fs.writeFileSync(path.join(OUT, 'games.json'), JSON.stringify(games, null, 2));
  fs.writeFileSync(path.join(OUT, 'tools.json'), JSON.stringify(tools, null, 2));
  fs.writeFileSync(path.join(OUT, 'books.json'), JSON.stringify(books, null, 2));
  fs.writeFileSync(path.join(OUT, 'characters.json'), JSON.stringify(characters, null, 2));
  fs.writeFileSync(path.join(OUT, 'paths.json'), JSON.stringify(paths, null, 2));
  fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 2));

  console.log('\nDone. Files written to content/');
}

main();
