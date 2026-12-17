#!/usr/bin/env node
// Machine-verify every Stormcrest Royale workshop code snippet against the
// tracked Godot project. Each non-comment, non-ellipsis line in a snippet must
// exist in the script or settings file named by the nearest # scripts/... or
// # project.godot header above it.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WS = path.join(ROOT, 'workshops');
const PAGES = [
  'stormcrest-royale-workshop.html',
  ...Array.from({ length: 9 }, (_, i) => `stormcrest-royale-stage-${i + 1}.html`),
  'stormcrest-royale-labs.html',
  'stormcrest-royale-advance.html',
  'stormcrest-royale-advance-code.html',
  'stormcrest-royale-advance-gameplay.html',
  'stormcrest-royale-advance-world.html',
  'stormcrest-royale-advance-online.html',
  'stormcrest-royale-advance-debug.html'
];
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const normalize = (line) => line.replace(/[ \t]+/g, ' ').trim();

let failures = 0;
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  if (!ok) failures++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
}

const html = PAGES.map((f) => fs.readFileSync(path.join(WS, f), 'utf8')).join('\n');
const blockRe = /<div class="br-code-wrap"><pre class="br-code"><code>([\s\S]*?)<\/code><\/pre><\/div>/g;
const blocks = [...html.matchAll(blockRe)]
  .map((m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"'));
check('workshop has code snippet blocks', blocks.length >= 20, String(blocks.length));
for (let n = 1; n <= 9; n++) {
  const stageHtml = fs.readFileSync(path.join(WS, `stormcrest-royale-stage-${n}.html`), 'utf8');
  const count = (stageHtml.match(blockRe) || []).length;
  check('stage ' + n + ' has at least one code snippet', count >= 1, String(count));
}

const cache = new Map();
function sourceFor(rel) {
  if (!cache.has(rel)) {
    const file = path.join(SRC, rel);
    if (!fs.existsSync(file)) cache.set(rel, null);
    else cache.set(rel, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n').map(normalize).join('\n'));
  }
  return cache.get(rel);
}

const filesChecked = new Set();
let verifiedLines = 0;
let missing = [];
const exampleBlocks = [];
for (let bi = 0; bi < blocks.length; bi++) {
  const block = blocks[bi];
  let rel = null;
  let skip = false;
  for (const raw of block.split('\n')) {
    const t = raw.trim();
    const m = t.match(/^# (scripts\/[\w./]+|project\.godot)/);
    if (m) { rel = m[1]; continue; }
    if (t.startsWith('# Example:')) { skip = true; continue; }
    if (!t || t.startsWith('#') || t.includes('...') || skip || !rel) continue;
    const src = sourceFor(rel);
    if (src == null) { missing.push(`${rel}: file missing (block ${bi + 1})`); continue; }
    filesChecked.add(rel);
    if (!src.includes(normalize(t))) missing.push(`${rel}: ${t}`);
    else verifiedLines++;
  }
  if (skip) exampleBlocks.push(bi + 1);
}
check('every snippet line exists in its referenced project file', missing.length === 0, missing.slice(0, 5).join(' | ') || `${verifiedLines} lines verified across ${filesChecked.size} files`);
check('snippets cover the main project files', ['scripts/player.gd', 'scripts/enemy.gd', 'scripts/world.gd', 'scripts/storm.gd', 'scripts/loot_manager.gd', 'scripts/game.gd', 'scripts/hud.gd', 'scripts/minimap.gd', 'scripts/settings.gd', 'scripts/sound.gd', 'project.godot'].every((f) => filesChecked.has(f)), [...filesChecked].join(', '));
check('creative examples are marked separately from source snippets', exampleBlocks.length >= 1, 'example blocks: ' + exampleBlocks.join(','));

// Functions referenced in snippets must exist in the matching script.
const functionRefs = [
  ['scripts/player.gd', ['_input', '_physics_process', '_process', '_fire', '_finish_reload', 'start_reload', 'switch_weapon', 'pickup_loot']],
  ['scripts/enemy.gd', ['_perceive', '_move_toward_target', '_shoot_at', '_build_visual']],
  ['scripts/world.gd', ['build', '_build_ground', '_box', '_build_navigation', 'find_cover_point']],
  ['scripts/storm.gd', ['_choose_next_safe_zone', '_apply_storm_damage', 'is_outside']],
  ['scripts/game.gd', ['start_match', 'on_enemy_died', 'on_player_died', 'toggle_pause']],
  ['scripts/hud.gd', ['_build_hud', '_build_pause', '_build_result', 'show_result']]
];
for (const [rel, names] of functionRefs) {
  const raw = fs.readFileSync(path.join(SRC, rel), 'utf8');
  const absent = names.filter((n) => !new RegExp('func ' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\(').test(raw));
  check('referenced functions exist in ' + rel, absent.length === 0, absent.join(', '));
}

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest Royale code snippets');
  process.exit(1);
}
console.log('\nPASS: ' + verifiedLines + ' workshop snippet lines match the Godot project');
