#!/usr/bin/env node
// tests/track-upgrades-c-http.js (A3932)
// Acceptance checks for the desktop track upgrades:
//  - Blender: Blender 4.x interface map on every My First 3D Model episode,
//    the shortcut cheat sheet embedded in Episode 1 and the Export to Godot 4
//    (.glb) capstone on Episode 7 and the series hub.
//  - Unity: Godot 4 bridge notes on every lesson, the studio and the hub, plus
//    the curated professional C# track and optional 2D arcade warm-ups.
//  - Unreal Engine 5: hardware compatibility notices, annotated Blueprint
//    node-flow breakdowns and the Blueprint-first starter rule with the C++
//    Top-Down Shooter marked as an optional extension.
//  - C++ and SFML: the 7-episode My First C++ Game path, streamlined compiler
//    and CMake setup and the interactive in-browser syntax warm-up.
// Static checks on every page plus real browser checks at 390px and 1440px.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.zip': 'application/zip', '.glb': 'model/gltf-binary'
};

const BLENDER_EPISODES = [
  'blender-cube-workshop', 'blender-character-workshop', 'blender-rigging-workshop',
  'blender-animation-workshop', 'blender-materials-workshop',
  'blender-lighting-workshop', 'blender-scene-workshop'
];
const UNITY_EPISODES = [
  'unity-pong-workshop', 'unity-2d-platformer', 'unity-breakout-workshop',
  'unity-top-down-shooter', 'unity-3d-platformer', 'unity-action-rpg-workshop',
  'unity-ui-workshop', 'unity-multiplayer-workshop'
];
const UNREAL_EPISODES = [
  'unreal-basics-workshop', 'unreal-blueprint-shooter', 'unreal-clicker-builder',
  'unreal-2d-platformer', 'unreal-fighter-workshop', 'unreal-zombie-survivor',
  'unreal-top-down-shooter', 'unreal-advanced-workshop', 'unreal-multiplayer-workshop'
];
const CPP_EPISODES = [
  'cpp-pong-workshop', 'cpp-snake-workshop', 'cpp-breakout-workshop',
  'cpp-platformer-workshop', 'cpp-platformer-part2-workshop',
  'cpp-tower-part1-workshop', 'cpp-tower-part2-workshop'
];
const OUR_MARKERS = [
  'WS-BLENDER-4X', 'WS-CHEATSHEET-EMBED', 'WS-GLB-CAPSTONE', 'WS-BLENDER-HUB',
  'WS-UNITY-BRIDGE', 'WS-UNITY-TRACK', 'WS-HARDWARE', 'WS-BLUEPRINT-FIRST',
  'WS-CPP-OPTIONAL', 'WS-BLUEPRINT-FLOW', 'WS-CPP-PATH', 'WS-CPP-SETUP-QUICK',
  'WS-CPP-WARMUP'
];

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function block(html, name) {
  const m = html.match(new RegExp('<!-- ' + name + ':START -->([\\s\\S]*?)<!-- ' + name + ':END -->'));
  return m ? m[1] : '';
}
function textOnly(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function noDashes(text) {
  return !/[\u2013\u2014]/.test(String(text || ''));
}
function countClass(html, cls) {
  return (String(html).match(new RegExp('class="[^"]*\\b' + cls + '\\b', 'g')) || []).length;
}

function staticChecks() {
  const hubConfig = JSON.parse(read('content/engine-hubs.json'));
  const engineById = (id) => hubConfig.engines.find((e) => e.id === id);

  // Blender: 4.x interface map, embedded cheat sheet and .glb capstone
  for (const slug of BLENDER_EPISODES) {
    const html = read('workshops/' + slug + '.html');
    const b = block(html, 'WS-BLENDER-4X');
    check(slug + ' has the Blender 4.x interface map',
      !!b && /data-blender-version="4\.x"/.test(b) && /Blender 4\.x/.test(b) && /3D Viewport/.test(b) &&
      /Outliner/.test(b) && /Properties editor/.test(b) && /Timeline/.test(b) &&
      (b.match(/class="tuc-ui-label"/g) || []).length >= 4);
    check(slug + ' loads track-upgrades-c.css', html.includes('/assets/css/track-upgrades-c.css'));
    check(slug + ' 4.x block has no dashes', noDashes(textOnly(b)));
  }
  {
    const cube = read('workshops/blender-cube-workshop.html');
    const cs = block(cube, 'WS-CHEATSHEET-EMBED');
    check('Episode 1 embeds the shortcut cheat sheet',
      /data-tuc="blender-cheatsheet"/.test(cs) && (cs.match(/class="tuc-key"/g) || []).length >= 12 &&
      /<kbd>G<\/kbd>/.test(cs) && /<kbd>Tab<\/kbd>/.test(cs) && /blender-cheatsheet\.html/.test(cs));
    check('Episode 1 removes the old Blender 2.x wording', !cube.includes('Right-click in Blender 2.x'));
    check('Episode 1 embedded cheat sheet has no dashes', noDashes(textOnly(cs)));
  }
  {
    const scene = read('workshops/blender-scene-workshop.html');
    const cap = block(scene, 'WS-GLB-CAPSTONE');
    check('Episode 7 has the Export to Godot 4 .glb capstone',
      /data-tuc="blender-glb-capstone"/.test(cap) && /glTF Binary \(\.glb\)/.test(cap) &&
      /Export/.test(cap) && /Apply Modifiers/.test(cap) && /my-first-3d-model\.glb/.test(cap) &&
      /engine-godot\.html/.test(cap) && /godot-world-workshop\.html/.test(cap));
    check('Episode 7 capstone has no dashes', noDashes(textOnly(cap)));
  }
  {
    const hub = read('workshops/my-first-3d-model.html');
    const hb = block(hub, 'WS-BLENDER-HUB');
    check('Blender hub has the consolidated 7-episode track',
      /data-tuc="blender-track"/.test(hb) && BLENDER_EPISODES.every((s) => hb.includes('href="' + s + '.html"')) &&
      (hb.match(/class="tuc-path-num"/g) || []).length === 7 && /Export to Godot 4 \(\.glb\)/.test(hb) &&
      /blender-cube-workshop\.html#blender-shortcuts/.test(hb));
    check('Blender hub links the .glb capstone', /blender-scene-workshop\.html#glb-capstone/.test(hb));
    check('Blender hub track has no dashes', noDashes(textOnly(hb)));
  }
  {
    const hub = read('workshops/engine-blender.html');
    check('Blender engine hub carries the Blender 4.x track panel',
      hub.includes('id="hub-panel-blender-track"') && /Blender 4\.x/.test(hub) &&
      /Export to Godot 4 \(\.glb\)/.test(hub) && /blender-cheatsheet\.html/.test(hub));
    const cfg = engineById('blender');
    check('engine-hubs.json has the Blender panel', !!(cfg && cfg.panel && cfg.panel.id === 'blender-track'));
  }

  // Unity: Godot 4 bridge notes and the curated C# track
  for (const slug of UNITY_EPISODES.concat(['unity-studio'])) {
    const html = read('workshops/' + slug + '.html');
    const b = block(html, 'WS-UNITY-BRIDGE');
    check(slug + ' has Godot 4 bridge notes',
      /data-tuc="unity-bridge"/.test(b) && /How this compares to Godot 4/.test(b) &&
      /Godot 4/.test(b) && /Unity/.test(b) && (b.match(/class="tuc-bridge-row"/g) || []).length >= 6 &&
      /engine-godot\.html/.test(b) && /GDScript/.test(b) && /MonoBehaviour/.test(b));
    check(slug + ' loads track-upgrades-c.css', html.includes('/assets/css/track-upgrades-c.css'));
    check(slug + ' bridge block has no dashes', noDashes(textOnly(b)));
  }
  {
    const hub = read('workshops/my-first-unity-game.html');
    const t = block(hub, 'WS-UNITY-TRACK');
    check('Unity hub has the professional C# track block',
      /data-tuc="unity-track"/.test(t) && /professional C# track/i.test(t) &&
      /Episodes 1 to 3/.test(t) && /optional 2D arcade warm-ups/i.test(t) && /Episode 4/.test(t) &&
      UNITY_EPISODES.every((s) => hub.includes('href="' + s + '.html"')) &&
      /C# essentials from Episodes 1 to 3/.test(t));
    check('Unity hub marks the core C# path and the warm-ups',
      t.indexOf('unity-top-down-shooter.html') > 0 && /unity-pong-workshop\.html/.test(t) &&
      /overlap with the multi-engine/i.test(t));
    check('Unity hub episode intro names the optional warm-ups',
      /optional 2D arcade warm-ups/.test(hub) && /professional C# track starts at Episode 4/.test(hub));
  }
  {
    const hub = read('workshops/engine-unity.html');
    check('Unity engine hub carries the Godot 4 bridge panel',
      hub.includes('id="hub-panel-unity-godot-bridge"') && /Godot 4 bridge notes for the Unity track/.test(hub) &&
      /Node and scene tree/.test(hub) && /MonoBehaviour/.test(hub) && /engine-godot\.html/.test(hub));
    const cfg = engineById('unity');
    const first = cfg.sections.find((s) => s.id === 'first-steps');
    const warm = cfg.sections.find((s) => s.id === 'workshops');
    const all = cfg.sections.flatMap((s) => s.workshops);
    check('engine-hubs.json Unity core track starts at Episode 4',
      first && first.workshops.length === 5 && first.workshops[0] === 'unity-top-down-shooter' &&
      first.workshops.includes('unity-action-rpg-workshop') && first.workshops.includes('unity-multiplayer-workshop'));
    check('engine-hubs.json Unity warm-ups are separate and optional',
      warm && warm.workshops.length === 3 && warm.workshops.includes('unity-pong-workshop') &&
      warm.workshops.includes('unity-2d-platformer') && warm.workshops.includes('unity-breakout-workshop') &&
      /optional/i.test(warm.blurb) && !first.workshops.includes('unity-pong-workshop') &&
      new Set(all).size === all.length && all.length === 9 &&
      UNITY_EPISODES.every((s) => all.includes(s)) && all.includes('unity-studio'));
    check('Unity hub panel has no dashes', !/[\u2013\u2014]/.test(textOnly((hub.match(/<section class="hub-panel"[\s\S]*?<\/section>/) || [''])[0])));
  }

  // Unreal: hardware notices, Blueprint node flows and Blueprint-first starters
  for (const slug of UNREAL_EPISODES.concat(['unreal-studio'])) {
    const html = read('workshops/' + slug + '.html');
    const hw = block(html, 'WS-HARDWARE');
    const flow = block(html, 'WS-BLUEPRINT-FLOW');
    check(slug + ' has the Unreal hardware compatibility notice',
      /data-hardware-notice="true"/.test(hw) && /Unreal Engine 5/.test(hw) && /8 GB/.test(hw) &&
      /16 GB/.test(hw) && /Vulkan/.test(hw) && /30 GB/.test(hw) && /unreal-studio\.html/.test(hw));
    check(slug + ' has the annotated Blueprint node flow',
      /data-tuc="blueprint-flow"/.test(flow) && (flow.match(/class="tuc-flow-node /g) || []).length >= 3 &&
      (flow.match(/class="tuc-flow-kind"/g) || []).length >= 3 && /Event/.test(flow) &&
      /tuc-flow-arrow/.test(flow) && /Blueprint/.test(flow));
    check(slug + ' hardware and flow have no dashes', noDashes(textOnly(hw)) && noDashes(textOnly(flow)));
  }
  {
    const hub = read('workshops/my-first-unreal-game.html');
    const bf = block(hub, 'WS-BLUEPRINT-FIRST');
    check('Unreal hub has the Blueprint-first starter rule',
      /data-tuc="blueprint-first"/.test(bf) && /Every starter uses Blueprints only/.test(bf) &&
      /Episodes 1 to 6 use no C\+\+/.test(bf) && /optional extension/i.test(bf));
    check('Unreal hub carries the hardware notice', /data-hardware-notice="true"/.test(block(hub, 'WS-HARDWARE')));
    check('Unreal hub stops framing C++ as a starter',
      !/starting with pure Blueprints and working up to C\+\+/.test(hub) &&
      /Episodes 1 to 6 are Blueprint-only starters/.test(hub) &&
      /Episode 7 is an optional C\+\+ extension/.test(hub));
    const td = read('workshops/unreal-top-down-shooter.html');
    const opt = block(td, 'WS-CPP-OPTIONAL');
    check('Unreal C++ Top-Down Shooter is marked as an optional extension',
      /data-tuc="cpp-optional"/.test(opt) && /not a starter/i.test(opt) && /six Blueprint builds/i.test(opt) &&
      /Optional extension only/i.test(block(td, 'WS-BLUEPRINT-FLOW')));
    const zs = read('workshops/unreal-zombie-survivor.html');
    check('Unreal Zombie Survivor no longer sends starters straight to C++',
      !zs.includes('Episode 7: Top-Down Shooter in C++') && /Optional C\+\+ extension: Top-Down Shooter/.test(zs));
    const studio = read('workshops/unreal-studio.html');
    check('Unreal Studio labels the top-down starter without C++',
      studio.includes('data-game="topdown">Top-Down Shooter</button>') && !studio.includes('C++ Top-Down</button>'));
  }
  {
    const hub = read('workshops/engine-unreal.html');
    check('Unreal engine hub carries hardware and Blueprint-first notes',
      hub.includes('id="hub-panel-unreal-hardware"') && /Hardware check and Blueprint-first rule/.test(hub) &&
      /8 GB RAM minimum/.test(hub) && /Episodes 1 to 6 use Blueprints only/.test(hub));
    const cfg = engineById('unreal');
    const first = cfg.sections.find((s) => s.id === 'first-steps');
    const later = cfg.sections.find((s) => s.id === 'workshops');
    const all = cfg.sections.flatMap((s) => s.workshops);
    check('engine-hubs.json Unreal starters are Blueprints only',
      first && first.workshops.length === 6 && !first.workshops.includes('unreal-top-down-shooter') &&
      first.workshops.includes('unreal-basics-workshop') && first.workshops.includes('unreal-zombie-survivor'));
    check('engine-hubs.json Unreal keeps the C++ extension for later',
      later && later.workshops.includes('unreal-top-down-shooter') && later.workshops.length === 3 &&
      new Set(all).size === all.length && all.length === 10 &&
      UNREAL_EPISODES.every((s) => all.includes(s)) && all.includes('unreal-studio'));
    check('engine-hubs.json Unreal recommends Blueprint builds next',
      Array.isArray(cfg.spotlight.next) && cfg.spotlight.next.every((n) => n.href !== 'unreal-top-down-shooter.html') &&
      cfg.spotlight.next.some((n) => n.href === 'unreal-blueprint-shooter.html') && cfg.heroFacts.some((f) => /8 GB/.test(f)));
  }

  // C++ and SFML: one 7-episode path, streamlined setup and syntax warm-up
  for (const slug of CPP_EPISODES) {
    const html = read('workshops/' + slug + '.html');
    const p = block(html, 'WS-CPP-PATH');
    check(slug + ' carries the 7-episode My First C++ Game path',
      new RegExp('data-cpp-path="' + slug + '"').test(p) && /My First C\+\+ Game: Episode \d of 7/.test(p) &&
      (p.match(/class="tuc-path-num"/g) || []).length === 7 &&
      CPP_EPISODES.every((s) => p.includes('href="' + s + '.html"')) &&
      /cmake -S \. -B build/.test(p) && /cmake --build build/.test(p));
    check(slug + ' marks the current episode in the path',
      /aria-current="page"/.test(p) && new RegExp('data-cpp-path="' + slug + '"').test(p) &&
      (p.match(/aria-current="page"/g) || []).length === 1);
    check(slug + ' loads track-upgrades-c.css', html.includes('/assets/css/track-upgrades-c.css'));
    check(slug + ' path block has no dashes', noDashes(textOnly(p)));
  }
  {
    const pong = read('workshops/cpp-pong-workshop.html');
    const setup = block(pong, 'WS-CPP-SETUP-QUICK');
    const wu = block(pong, 'WS-CPP-WARMUP');
    check('C++ Episode 1 has the streamlined compiler and CMake setup',
      /data-tuc="cpp-setup"/.test(setup) && /MSYS2/.test(setup) && /CMakeLists\.txt/.test(setup) &&
      /FetchContent/.test(setup) && /cmake -S \. -B build/.test(setup) && /cmake --build build/.test(setup));
    check('C++ Episode 1 has the in-browser syntax warm-up before compiling',
      /data-cpp-warmup="true"/.test(wu) && /data-wu-code/.test(wu) && /data-wu-options/.test(wu) &&
      /data-wu-check/.test(wu) && /data-wu-next/.test(wu) &&
      pong.includes('/assets/js/cpp-syntax-warmup.js') &&
      pong.indexOf('WS-CPP-SETUP-QUICK:START') < pong.indexOf('WS-CPP-WARMUP:START') &&
      pong.indexOf('WS-CPP-WARMUP:END') < pong.indexOf('WS-OUTCOME:START'));
    check('C++ Episode 1 warm-up and setup have no dashes', noDashes(textOnly(setup)) && noDashes(textOnly(wu)));
  }
  {
    const hub = read('workshops/my-first-cpp-game.html');
    const hb = block(hub, 'WS-CPP-HUB');
    check('C++ hub is the single home for Episodes 1 to 7',
      /data-tuc="cpp-hub"/.test(hb) && (hb.match(/class="tuc-path-num"/g) || []).length === 7 &&
      CPP_EPISODES.every((s) => hb.includes('href="' + s + '.html"')) &&
      /cpp-syntax-warmup/.test(hb) && /engine-cpp\.html#setup/.test(hb));
    check('C++ hub carries setup and the syntax warm-up',
      /data-tuc="cpp-setup"/.test(block(hub, 'WS-CPP-SETUP-QUICK')) &&
      /data-cpp-warmup="true"/.test(block(hub, 'WS-CPP-WARMUP')) &&
      hub.includes('/assets/js/cpp-syntax-warmup.js'));
    check('C++ hub has no inline style increase', (hub.replace(/<!-- BUILD:nav-content -->[\s\S]*?<!-- \/BUILD:nav-content -->/, '').match(/style="/g) || []).length <= 15);
  }
  {
    const hub = read('workshops/engine-cpp.html');
    check('C++ engine hub carries the consolidated path panel',
      hub.includes('id="hub-panel-cpp-path"') && /My First C\+\+ Game: Episodes 1 to 7/.test(hub) &&
      /syntax warm-up/i.test(hub) && /cmake -S \. -B build/.test(hub) && /cmake --build build/.test(hub));
    const cfg = engineById('cpp');
    const start = cfg.sections.find((s) => s.kind === 'start' || s.id === 'start');
    const rest = cfg.sections.find((s) => s.id === 'first-steps');
    const all = cfg.sections.flatMap((s) => s.workshops);
    check('engine-hubs.json C++ keeps Episode 1 as start and Episodes 2 to 7 together',
      start && start.workshops.length === 1 && start.workshops[0] === 'cpp-pong-workshop' &&
      rest && rest.workshops.length === 6 && rest.workshops[0] === 'cpp-snake-workshop' &&
      new Set(all).size === all.length && all.length === 7);
  }

  // No em or en dashes in any stamped block, and package scripts exist
  const seen = new Set();
  for (const slug of BLENDER_EPISODES.concat(UNITY_EPISODES, UNREAL_EPISODES, CPP_EPISODES,
    ['my-first-3d-model', 'my-first-unity-game', 'my-first-unreal-game', 'my-first-cpp-game', 'unity-studio', 'unreal-studio'])) {
    const file = 'workshops/' + slug + '.html';
    if (seen.has(file)) continue;
    seen.add(file);
    const html = read(file);
    let bad = '';
    for (const name of OUR_MARKERS) {
      const b = block(html, name);
      if (b && !noDashes(textOnly(b))) bad += name + ' ';
    }
    check(slug + ' stamped blocks have no em or en dashes', !bad, bad.trim());
  }
  const pkg = JSON.parse(read('package.json'));
  check('package scripts expose apply, check and test for track upgrades c',
    pkg.scripts && pkg.scripts['apply:track-upgrades-c'] === 'node scripts/apply-track-upgrades-c.js' &&
    pkg.scripts['check:track-upgrades-c'] === 'node scripts/apply-track-upgrades-c.js --check' &&
    pkg.scripts['test:track-upgrades-c'] === 'node tests/track-upgrades-c-http.js');
}

async function browserChecks() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  const PAGES = [
    ['/workshops/blender-cube-workshop.html', 'blender'],
    ['/workshops/blender-scene-workshop.html', 'blender'],
    ['/workshops/my-first-3d-model.html', 'blender-hub'],
    ['/workshops/unity-action-rpg-workshop.html', 'unity'],
    ['/workshops/my-first-unity-game.html', 'unity-hub'],
    ['/workshops/unreal-basics-workshop.html', 'unreal'],
    ['/workshops/unreal-top-down-shooter.html', 'unreal-optional'],
    ['/workshops/my-first-unreal-game.html', 'unreal-hub'],
    ['/workshops/cpp-pong-workshop.html', 'cpp'],
    ['/workshops/my-first-cpp-game.html', 'cpp-hub'],
    ['/workshops/engine-blender.html', 'engine'],
    ['/workshops/engine-unity.html', 'engine'],
    ['/workshops/engine-unreal.html', 'engine'],
    ['/workshops/engine-cpp.html', 'engine']
  ];

  try {
    for (const width of [390, 1440]) {
      for (const [url, kind] of PAGES) {
        const page = await browser.newPage();
        await page.setBypassServiceWorker(true);
        await page.setViewport({ width, height: 950, isMobile: width === 390 });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => {
          if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text());
        });
        await page.setRequestInterception(true);
        page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')
          ? r.continue() : r.abort()));
        let status = null;
        page.on('response', (r) => { if (r.url() === base + url) status = r.status(); });
        const resp = await page.goto(base + url, { waitUntil: 'load', timeout: 30000 });
        if (status == null && resp) status = resp.status();
        if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
        const info = await page.evaluate(() => {
          const blocks = [...document.querySelectorAll('.tuc-section, .hub-panel')];
          const text = blocks.map((el) => el.innerText || '').join(' ');
          return {
            status: document.readyState,
            blocks: blocks.length,
            visible: blocks.filter((el) => el.getBoundingClientRect().height > 20).length,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            dashes: (text.match(/[\u2013\u2014]/g) || []).length,
            flowNodes: document.querySelectorAll('.tuc-flow-node').length,
            keys: document.querySelectorAll('.tuc-key').length,
            uiMap: !!document.querySelector('.tuc-ui[data-blender-version], [data-tuc="blender-4x"] .tuc-ui'),
            hubPanel: !!document.querySelector('.hub-panel')
          };
        });
        const name = url.replace('/workshops/', '') + ' @' + width;
        check(name + ' loads 200', status === 200, String(status));
        check(name + ' shows the track upgrade blocks', info.blocks > 0 && info.visible === info.blocks && info.blocks >= 1, 'blocks ' + info.blocks + '/' + info.visible);
        check(name + ' has no horizontal overflow', info.overflow <= 2, String(info.overflow));
        check(name + ' new blocks have no dashes', info.dashes === 0, String(info.dashes));
        check(name + ' has no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));

        if (kind === 'blender' && width === 390) {
          const expectsKeys = url.includes('blender-cube-workshop');
          check(name + ' shows the Blender 4.x interface map' + (expectsKeys ? ' and shortcut cards' : ''),
            info.uiMap && (!expectsKeys || info.keys >= 12), 'keys ' + info.keys);
        }
        if (kind === 'unreal' || kind === 'unreal-optional') {
          check(name + ' shows an annotated Blueprint node flow', info.flowNodes >= 3, 'nodes ' + info.flowNodes);
        }
        if (kind === 'engine') {
          check(name + ' renders the engine hub panel', info.hubPanel);
        }
        await page.close();
      }
    }

    // Interactive C++ syntax warm-up on Episode 1
    {
      const page = await browser.newPage();
      await page.setBypassServiceWorker(true);
      await page.setViewport({ width: 390, height: 950, isMobile: true });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      await page.goto(base + '/workshops/cpp-pong-workshop.html', { waitUntil: 'load', timeout: 30000 });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      const start = await page.evaluate(() => ({
        options: document.querySelectorAll('#cpp-syntax-warmup [data-wu-opt]').length,
        progress: document.querySelector('#cpp-syntax-warmup [data-wu-progress]').textContent,
        code: document.querySelector('#cpp-syntax-warmup [data-wu-code]').textContent,
        nextHidden: document.querySelector('#cpp-syntax-warmup [data-wu-next]').hidden,
        visible: document.getElementById('cpp-syntax-warmup').getBoundingClientRect().height > 40
      }));
      check('warm-up renders the first question in the browser',
        start.visible && start.options === 3 && /Question 1 of 4/.test(start.progress) &&
        /std::cout/.test(start.code) && start.nextHidden);

      await page.click('#cpp-syntax-warmup [data-wu-opt="0"]');
      await page.click('#cpp-syntax-warmup [data-wu-check]');
      const wrong = await page.evaluate(() => ({
        feedback: document.querySelector('#cpp-syntax-warmup [data-wu-feedback]').textContent,
        bad: document.querySelector('#cpp-syntax-warmup [data-wu-feedback]').classList.contains('is-bad'),
        wrong: !!document.querySelector('#cpp-syntax-warmup [data-wu-opt="0"].is-wrong')
      }));
      check('warm-up marks a wrong answer with feedback', /Not quite/.test(wrong.feedback) && wrong.bad && wrong.wrong, wrong.feedback.slice(0, 60));

      await page.click('#cpp-syntax-warmup [data-wu-opt="1"]');
      await page.click('#cpp-syntax-warmup [data-wu-check]');
      const right = await page.evaluate(() => ({
        feedback: document.querySelector('#cpp-syntax-warmup [data-wu-feedback]').textContent,
        good: document.querySelector('#cpp-syntax-warmup [data-wu-feedback]').classList.contains('is-good'),
        nextHidden: document.querySelector('#cpp-syntax-warmup [data-wu-next]').hidden,
        correct: !!document.querySelector('#cpp-syntax-warmup [data-wu-opt="1"].is-correct')
      }));
      check('warm-up confirms a correct answer and offers the next question',
        /Correct/.test(right.feedback) && right.good && !right.nextHidden && right.correct);

      await page.click('#cpp-syntax-warmup [data-wu-reset]');
      const answers = [1, 2, 1, 2];
      for (let i = 0; i < answers.length; i++) {
        await page.click('#cpp-syntax-warmup [data-wu-opt="' + answers[i] + '"]');
        await page.click('#cpp-syntax-warmup [data-wu-check]');
        if (i < answers.length - 1) await page.click('#cpp-syntax-warmup [data-wu-next]');
      }
      const lastLabel = await page.evaluate(() => document.querySelector('#cpp-syntax-warmup [data-wu-next]').textContent);
      await page.click('#cpp-syntax-warmup [data-wu-next]');
      const done = await page.evaluate(() => ({
        progress: document.querySelector('#cpp-syntax-warmup [data-wu-progress]').textContent,
        feedback: document.querySelector('#cpp-syntax-warmup [data-wu-feedback]').textContent,
        codeHidden: document.querySelector('#cpp-syntax-warmup [data-wu-code]').hidden
      }));
      check('warm-up finishes with a score and a next-step message',
        lastLabel === 'Finish warm-up' && /Warm-up complete: 4 of 4/.test(done.progress) &&
        /Perfect warm-up/.test(done.feedback) && done.codeHidden);
      check('warm-up runs with no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}

(async () => {
  staticChecks();
  await browserChecks();
  console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error('FAIL track-upgrades-c-http: ' + e.message);
  process.exit(1);
});
