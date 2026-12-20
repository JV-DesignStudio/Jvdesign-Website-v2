#!/usr/bin/env node
// tests/mini-park-logic-http.js (A3929)
const assert = require('assert/strict');
const run = require('./_replacement-page.cjs');
run({
  page: 'tools/mini-park-logic.html',
  label: 'mini-park-logic',
  check: async (p, width) => {
    const info = await p.evaluate(() => ({
      tiles: document.querySelectorAll('#parkGrid .rl-tile').length,
      standard: document.querySelectorAll('.rl-standard li').length,
      devlog: !!document.querySelector('a[href="/devlog.html"]'),
      status: (document.getElementById('parkStatus') || {}).textContent || '',
      level: (document.getElementById('parkLevelName') || {}).textContent || ''
    }));
    assert.equal(info.tiles, 35, width + ' 7x5 park grid');
    assert.equal(info.standard, 5, width + ' five studio stages');
    assert.ok(info.devlog, width + ' Dev Log showcase link');
    assert.ok(/Rides connected/.test(info.status), width + ' status line');
    assert.ok(/Grand Gate/.test(info.level), width + ' level name');
    // Tap the grass tile at column 1, row 2 to lay one path tile.
    await p.evaluate(() => { document.querySelectorAll('#parkGrid .rl-tile')[15].click(); });
    const after = await p.evaluate(() => document.getElementById('parkStatus').textContent);
    assert.ok(/Paths laid: 1/.test(after), width + ' path tile toggles on');
    await p.evaluate(() => document.getElementById('parkNext').click());
    const next = await p.evaluate(() => document.getElementById('parkLevelName').textContent);
    assert.ok(/Two Rides/.test(next), width + ' next challenge loads');
  }
}).catch((e) => { console.error('FAIL mini-park-logic: ' + e.message); process.exit(1); });
