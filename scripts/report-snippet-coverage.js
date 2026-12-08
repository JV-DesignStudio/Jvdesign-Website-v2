#!/usr/bin/env node
/* Report workshop code that has no matching Code Snippet Generator snippet.
   Report-only by default; add --strict to exit 1 when a gap is found.

   Run: node scripts/report-snippet-coverage.js [--strict]
*/
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const base = require(path.join(ROOT, 'tools/csg-base-snippets.js')).snippets;
const workshop = require(path.join(ROOT, 'tools/csg-workshop-snippets.js')).snippets;
const starters = require(path.join(ROOT, 'tools/csg-starters.js')).starters;
const snippets = [...base, ...workshop, ...starters];
const ids = new Set(snippets.map((s) => s.id));
const langs = new Set(snippets.map((s) => s.lang));

// Workshop engine -> generator language. Engines with no code pack are null.
const ENGINE_LANG = {
  'Blender': 'blender', 'C++': 'cpp', 'Defold': 'defold', 'GDevelop': 'gdevelop',
  'GML/GameMaker': 'gml', 'Godot': 'gdscript', 'Java': 'java', 'JavaScript': 'js',
  'Minecraft': 'minecraft', 'MUGEN': 'mugen', 'OpenRCT2': 'openrct2', 'PICO-8': 'pico8',
  'Python': 'py', 'Roblox': 'luau', 'Scratch': 'scratch', 'Stardew Valley': 'stardew',
  'Terraria': 'terraria', 'Unity': 'csharp', 'Unreal': 'unreal',
  'TinkerCAD': null, 'General': null
};

// Gate Keeper workshop file -> snippet id(s).
const GATEKEEPER_FILES = {
  'world.gd': ['gd-world-ready'],
  'menu.gd': ['gd-multiplayer-host'],
  'player.gd': ['gd-3d-player-move', 'gd-raycast-interact'],
  'survivor_3d.gd': ['gd-survivor-walk'],
  'thermometer.gd': ['gd-thermometer-scan'],
  'rulebook.gd': ['gd-rulebook'],
  'gate_controller.gd': ['gd-gate-controller'],
  'game_manager.gd': ['gd-base-health', 'gd-credits'],
  'day_manager.gd': ['gd-day-cycle'],
  'character_swap.gd': ['gd-character-swap'],
  'clock_display.gd': ['gd-day-clock'],
  'end_of_day.gd': ['gd-end-of-day-bills'],
  'rule_generator.gd': ['gd-rule-generator'],
  'magnifying_glass.gd': ['gd-magnifying-glass'],
  'win_lose_checker.gd': ['gd-win-lose-checker']
};

const gaps = [];

// 1. Every engine the catalogue teaches should have a language pack.
let engines = [];
try {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshops.json'), 'utf8'));
  engines = [...new Set(data.map((w) => w.engine).filter(Boolean))].sort();
} catch (e) {
  console.log('Could not read content/workshops.json:', e.message);
}
for (const engine of engines) {
  const lang = ENGINE_LANG[engine];
  if (lang === null) continue;
  if (!lang) { gaps.push('engine "' + engine + '" has no language mapping'); continue; }
  if (!langs.has(lang)) gaps.push('engine "' + engine + '" needs lang "' + lang + '" but the generator has none');
}

// 2. Every Gate Keeper workshop code file should have a snippet.
for (const file of ['workshops-godot-gatekeeper-3d-part1-4.js', 'workshops-godot-gatekeeper-3d-part2-4.js']) {
  const p = path.join(ROOT, 'assets', 'js', 'inline', file);
  const src = fs.readFileSync(p, 'utf8');
  const names = [...src.matchAll(/filename:\s*"([^"]+)"/g)].map((m) => m[1].replace(/\s*\([^)]*\)\s*$/, '').trim());
  for (const name of new Set(names)) {
    const wanted = GATEKEEPER_FILES[name];
    if (!wanted) { gaps.push(file + ': no snippet mapping for ' + name); continue; }
    if (!wanted.some((id) => ids.has(id))) gaps.push(file + ': ' + name + ' needs ' + wanted.join(' or '));
  }
}

console.log('Snippet coverage report');
console.log('  snippets: ' + snippets.length + ' across ' + langs.size + ' languages');
console.log('  engines:  ' + engines.length + ' in the workshop catalogue');
if (!gaps.length) {
  console.log('  OK: every mapped engine and Gate Keeper code file has a snippet');
  process.exit(0);
}
console.log('  Gaps (' + gaps.length + '):');
for (const gap of gaps) console.log('    - ' + gap);
process.exit(process.argv.includes('--strict') ? 1 : 0);
