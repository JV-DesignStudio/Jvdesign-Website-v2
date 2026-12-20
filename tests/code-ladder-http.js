#!/usr/bin/env node
// tests/code-ladder-http.js (A3929)
const assert = require('assert/strict');
const run = require('./_replacement-page.cjs');
run({
  page: 'tools/code-ladder.html',
  label: 'code-ladder',
  check: async (p, width) => {
    const info = await p.evaluate(() => ({
      rungs: document.querySelectorAll('.rl-ladder > li').length,
      text: document.body.innerText,
      links: [...document.querySelectorAll('.rl-ladder a')].map((a) => a.getAttribute('href')),
      standard: document.querySelectorAll('.rl-standard li').length
    }));
    assert.equal(info.rungs, 4, width + ' four rungs');
    assert.equal(info.standard, 5, width + ' five studio stages');
    for (const label of ['JavaScript', 'GDScript', 'C#', 'C++']) assert.ok(info.text.includes(label), width + ' mentions ' + label);
    for (const href of ['my-first-browser-game.html', 'godot-gdscript-essentials.html', 'unity-pong-workshop.html', 'cpp-pong-workshop.html']) {
      assert.ok(info.links.some((l) => l && l.includes(href)), width + ' ladder links ' + href);
    }
  }
}).catch((e) => { console.error('FAIL code-ladder: ' + e.message); process.exit(1); });
