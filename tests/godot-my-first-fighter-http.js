#!/usr/bin/env node
// tests/godot-my-first-fighter-http.js (A3929)
const assert = require('assert/strict');
const run = require('./_replacement-page.cjs');
run({
  page: 'workshops/godot-my-first-fighter.html',
  label: 'godot-my-first-fighter',
  check: async (p, width) => {
    const info = await p.evaluate(() => ({
      outcome: !!document.querySelector('[data-workshop-outcome="godot-my-first-fighter"]'),
      steps: document.querySelectorAll('.rl-steps > li').length,
      standard: document.querySelectorAll('.rl-standard li').length,
      next: (document.querySelector('.next-route a') || {}).getAttribute ? document.querySelector('.next-route a').getAttribute('href') : '',
      playground: !!document.querySelector('a[href="/tools/sprite-frame-playground.html"]'),
      starter: !!document.querySelector('a[href="/workshops/godot-lab/starter.zip"]'),
      kit: !!document.querySelector('script[src*="workshop-kit.js"]')
    }));
    assert.ok(info.outcome, width + ' outcome block');
    assert.equal(info.steps, 3, width + ' three mini-track steps');
    assert.equal(info.standard, 5, width + ' five studio stages');
    assert.equal(info.next, 'engine-godot.html', width + ' next step to Godot hub');
    assert.ok(info.playground, width + ' links the frame playground');
    assert.ok(info.starter, width + ' links the Godot starter zip');
  }
}).catch((e) => { console.error('FAIL godot-my-first-fighter: ' + e.message); process.exit(1); });
