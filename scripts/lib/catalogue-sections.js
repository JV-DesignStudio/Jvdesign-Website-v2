/*
 * scripts/lib/catalogue-sections.js (A3925)
 *
 * Single source of truth for the three-way catalogue taxonomy:
 *   workshops/  step-by-step tutorials with a build path
 *   tools/      interactive browser utilities and sandboxes
 *   guides/     references, cheat sheets, asset packs, planning packs and trackers
 *
 * Section is stored on every catalogue entry. Guides are derived from the
 * entries marked section "guides" and published at /guides.
 */
'use strict';

const SECTIONS = {
  workshops: { id: 'workshops', label: 'Workshops', hub: '/workshop' },
  tools: { id: 'tools', label: 'Tools', hub: '/create' },
  guides: { id: 'guides', label: 'Guides', hub: '/guides/' }
};

// Indexable tools/*.html pages that are reference material, not makers/sandboxes.
const GUIDE_TOOL_IDS = new Set([
  'cpp-cheatsheet', 'gamemaker-cheatsheet', 'gdevelop-cheatsheet', 'godot-cheatsheet',
  'javascript-cheatsheet', 'minecraft-cheatsheet', 'pico8-cheatsheet', 'python-cheatsheet',
  'roblox-cheatsheet', 'scratch-cheatsheet', 'unity-cheatsheet', 'unreal-cheatsheet',
  'glossary', 'keyboard-shortcuts', 'scratch-starter-guide', 'unity-starter-setup',
  'gallery', 'error-guide', 'asset-packs', 'design-worksheet', 'accessibility',
  'code-ladder'
]);

// Catalogue workshop pages that are references, packs or trackers rather than a tutorial.
const GUIDE_WORKSHOP_IDS = new Set([
  'my-achievements', 'start-here',
  'blender-cheatsheet', 'stardew-modding-cheatsheet', 'terraria-modding-cheatsheet', 'tinkercad-cheatsheet',
  'godot_templates', 'minecraft-mod-starter-files', 'minecraft-setup-check',
  'my-first-browser-game-run-sheet', 'my-first-scratch-game-run-sheet', 'my-first-video-game-run-sheet'
]);

function sectionForTool(id) {
  return GUIDE_TOOL_IDS.has(id) ? 'guides' : 'tools';
}

function sectionForWorkshop(id) {
  return GUIDE_WORKSHOP_IDS.has(id) ? 'guides' : 'workshops';
}

function guideCategory(id, source) {
  if (/-cheatsheet$/.test(id)) return 'Cheat Sheet';
  if (source === 'tools' && id === 'asset-packs') return 'Asset Pack';
  if (source === 'tools' && id === 'design-worksheet') return 'Planning Pack';
  if (source === 'workshops' && /run-sheet$/.test(id)) return 'Planning Pack';
  if (source === 'workshops' && id === 'my-achievements') return 'Tracker';
  if (source === 'workshops' && /(godot_templates|minecraft-mod-starter-files)/.test(id)) return 'Asset Pack';
  return 'Reference';
}

module.exports = {
  SECTIONS,
  GUIDE_TOOL_IDS,
  GUIDE_WORKSHOP_IDS,
  sectionForTool,
  sectionForWorkshop,
  guideCategory
};
