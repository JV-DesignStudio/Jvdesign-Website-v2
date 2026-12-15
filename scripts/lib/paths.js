#!/usr/bin/env node
/**
 * scripts/lib/paths.js - Single source of truth for repo paths & ignore rules.
 *
 * Before: every script re-declared ROOT, IGNORE_DIRS, SKIP_DIRS with subtle
 * drift (some excluded .continue, some didn't, some missed questlog-pwa).
 * After: import from here. Change once, fix everywhere.
 */
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

// Directories never walked for HTML pages. Keep in sync with .gitignore intent.
// - node_modules/.git/.claude are tooling
// - partials is fragments, not pages
// - quest-board-deploy is generated, never validated
// - docs/questlog-pwa/og/icons are assets, not pages
// - arcade-app is an external app workspace (if present)
// - scripts itself is build tooling
const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.claude', 'partials', 'quest-board-deploy',
  '.github', '.continue', 'og', 'icons', 'downloads', 'pitch-assets',
  'social-posts', 'docs', 'scripts', 'questlog-pwa', 'arcade-app',
  'assets', 'Character Refrence sheets', 'StardustbookPreview',
  'Session and Notes Part 2', 'Session Notes and Documents',
  'chars', 'chars-orig', 'models', 'covers',
  // Generated finished-build demos (A3101): pages to play, not workshops to list.
  'demos',
  // Starter source projects (zips to download), not public site pages. Their
  // engine builds (e.g. build/web/index.html) must not enter sitemap/search.
  'workshop-starters',
  // Internal-only: never published, so never sitemap/search/validate as pages.
  'tmp', 'archive'
]);

// Files never indexed as public pages (noindex or dev templates)
const EXCLUDE_FILES = new Set([
  '404.html', 'offline.html', 'search.html',
  'games/game-template.html', 'games/cozy-biscuit-clicker.pre-app.bak.html',
  'tools/project-tracker.html', 'tools/dev-board.html',
  'privacy-policy/index.html',
  'meet-the-crew.html', 'newsletter.html',
  'tools/dialogue-tree-builder.html',
  'games/sky_high_squirt.html',
  // Vendored Godot web editor export (workshops/godot-lab/editor). Its close
  // buttons, tabindex and heading come from the engine build, not our UI.
  'workshops/godot-lab/editor/index.html',
  // Google Search Console verification file. It has no page meta by design.
  'google6afe7cd0ffe32cdc.html'
]);

// Games that live in games/ but are NOT part of the live arcade line-up.
// They stay on disk (so nothing is lost and any can be promoted back) but are
// excluded from the sitemap, search index and arcade grid. The live line-up is
// games-registry.js; curated filesystem count = raw - GAME_ORPHANS.
const GAME_ORPHANS = [
  'games/cozy-biscuit-clicker.html',
  'games/arcane_citadel_page.html','games/backpack-quest.html','games/beat-builder-battle.html',
  'games/bread-blocks.html','games/call-of-the-cards-playtest.html',
  'games/cozy_creatures.html',
  'games/creature-rescue-clinic.html','games/critter-whack-page.html',
  'games/crypt-crawlers.html',
  'games/lumo-dash-page.html','games/lumo-run.html',
  'games/marble-run-lab.html','games/millionaire-quiz.html','games/mini-theme-park-builder.html',
  'games/mobile-games.html','games/neon-tiles.html','games/nibble-quest-page.html',
  'games/pastry-match.html',
  'games/pixel-pet-arena.html',
  'games/index.html','games/play.html','games/sky_high_squirt.html','games/stack-attack-page.html',
  'games/star-chef.html',
  'games/stardust_collection.html','games/tiger_smash.html',
  // The 16 Beta games in games-extras.js are first-class in the catalogue, so
  // they are indexed in the sitemap and search index too. Only games awaiting
  // rework, redirect stubs and legacy wrappers remain orphans below.
  // lumo-run.html is a noindex redirect to lumo-dash.html (A967 consolidation).
  // tiger_smash.html is a noindex redirect to ember-smash.html (A980).
  // sky_high_squirt.html is a noindex redirect to sky_high_with_friends.html.
  // play.html is a noindex redirect stub for old cover links, not a curated game.
  // The rest are awaiting rework before they return to the arcade line-up.
  ];

const BASE_URL = 'https://jvdesignstudio.co.uk';

module.exports = { ROOT, IGNORE_DIRS, EXCLUDE_FILES, GAME_ORPHANS, BASE_URL };
