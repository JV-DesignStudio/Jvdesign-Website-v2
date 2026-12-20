#!/usr/bin/env node
// tests/sprite-frame-playground-http.js (A3929)
const assert = require('assert/strict');
const run = require('./_replacement-page.cjs');
run({
  page: 'tools/sprite-frame-playground.html',
  label: 'sprite-frame-playground',
  check: async (p, width) => {
    const info = await p.evaluate(() => ({
      moves: document.querySelectorAll('#sfpMoves button').length,
      frames: document.querySelectorAll('#sfpFrames button').length,
      canvas: !!document.querySelector('#sfpCanvas'),
      standard: document.querySelectorAll('.rl-standard li').length,
      status: (document.getElementById('sfpStatus') || {}).textContent || ''
    }));
    assert.equal(info.moves, 4, width + ' four moves');
    assert.equal(info.frames, 3, width + ' three frames');
    assert.ok(info.canvas, width + ' canvas');
    assert.equal(info.standard, 5, width + ' five studio stages');
    await p.evaluate(() => { [...document.querySelectorAll('#sfpMoves button')].find((b) => /Punch/.test(b.textContent)).click(); });
    const after = await p.evaluate(() => document.getElementById('sfpStatus').textContent);
    assert.ok(/Punch/.test(after), width + ' Punch move updates status');
    assert.equal(await p.evaluate(() => document.querySelectorAll('#sfpMoves button[aria-pressed="true"]').length), 1, width + ' one active move');
  }
}).catch((e) => { console.error('FAIL sprite-frame-playground: ' + e.message); process.exit(1); });
