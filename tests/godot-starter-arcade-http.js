#!/usr/bin/env node
// tests/godot-starter-arcade-http.js (A3929)
const assert = require('assert/strict');
const run = require('./_replacement-page.cjs');
run({
  page: 'tools/godot-starter-arcade.html',
  label: 'godot-starter-arcade',
  check: async (p, width) => {
    const info = await p.evaluate(() => ({
      starters: document.querySelectorAll('a[href^="/downloads/godot-starters/"][download]').length,
      jsPath: document.querySelectorAll('a[href*="my-first-browser-game.html"], a[href*="js-"][href*=".html"]').length,
      standard: document.querySelectorAll('.rl-standard li').length,
      outcomes: document.querySelectorAll('.rl-arclist li').length
    }));
    assert.ok(info.starters >= 6, width + ' starter downloads (' + info.starters + ')');
    assert.ok(info.jsPath >= 3, width + ' JS browser game path links');
    assert.equal(info.standard, 5, width + ' five studio stages');
    assert.ok(info.outcomes >= 8, width + ' starter cards');
  }
}).catch((e) => { console.error('FAIL godot-starter-arcade: ' + e.message); process.exit(1); });
