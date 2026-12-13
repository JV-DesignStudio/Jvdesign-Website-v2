#!/usr/bin/env node
// tests/workshop-keep-lead.js (WA-05b)
// No clean workshop page may still claim the project lives in the engine.
// The allowlist is pages with unlanded work; shrink it as those cards land.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const ALLOW = new Set([
  'unreal-2d-platformer','unreal-blueprint-shooter','unreal-clicker-builder',
  'unreal-fighter-workshop','unreal-zombie-survivor',
  'roblox-adventure-workshop','roblox-battle-workshop','roblox-collapse-obby-workshop',
  'roblox-corruption-obby-workshop','roblox-horror-workshop','roblox-obby-workshop',
  'roblox-pirate-workshop','roblox-sim-lockdown-1-workshop','roblox-sim-lockdown-2-workshop',
  'roblox-sim-lockdown-3-workshop','roblox-simulator-workshop','roblox-tycoon-workshop',
  'blender-workshop','engine-blender','engine-defold','engine-gdevelop','engine-general',
  'engine-godot','engine-minecraft','engine-pico-8','engine-roblox','engine-scratch',
  'engine-tinkercad','godot-gdscript-essentials','minecraft-custom-block-mod',
  'minecraft-custom-food-mod','minecraft-custom-mob-mod','minecraft-custom-tool-mod',
  'minecraft-lucky-mod','my-first-3d-prints-fidget-toy','my-first-series','my-progress','my-achievements',
  'pico8-platformer-workshop','traffic-dash-workshop'
]);
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/workshops.json'), 'utf8'));
const bad = [];
for (const entry of catalogue.filter((e) => e.type === 'workshop')) {
  const file = path.join(ROOT, 'workshops', entry.id + '.html');
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('This project lives in the engine')) continue;
  if (!ALLOW.has(entry.id)) bad.push(entry.id);
}
assert.deepEqual(bad, [], 'clean pages must not claim engine storage: ' + bad.join(', '));
console.log('PASS workshop-keep-lead: no clean page uses the engine-storage lead (' + ALLOW.size + ' allowlisted)');