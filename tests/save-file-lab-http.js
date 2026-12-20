#!/usr/bin/env node
// tests/save-file-lab-http.js (A3929)
const assert = require('assert/strict');
const run = require('./_replacement-page.cjs');
run({
  page: 'tools/save-file-lab.html',
  label: 'save-file-lab',
  check: async (p, width) => {
    const info = await p.evaluate(() => ({
      steps: document.querySelectorAll('#saveOrder button').length,
      rules: document.querySelectorAll('#saveRules button').length,
      standard: document.querySelectorAll('.rl-standard li').length,
      safety: !!document.querySelector('a[href="/child-safety/"]')
    }));
    assert.equal(info.steps, 5, width + ' five save steps');
    assert.ok(info.rules >= 3, width + ' fair rule choices');
    assert.equal(info.standard, 5, width + ' five studio stages');
    assert.ok(info.safety, width + ' links the Child Safety guide');
    await p.evaluate(() => document.querySelector('[data-save="b"]').click());
    const spot = await p.evaluate(() => document.getElementById('saveSpotStatus').textContent);
    assert.ok(/Yes/.test(spot) && /999999/.test(spot), width + ' tampered save feedback');
    await p.evaluate(() => { [...document.querySelectorAll('#saveRules button')].find((b) => /fair range/.test(b.textContent)).click(); });
    const rule = await p.evaluate(() => document.getElementById('saveRuleStatus').textContent);
    assert.ok(/fair rule/.test(rule), width + ' fair validation rule feedback');
    // Put all five steps in the right order and check.
    const order = ['Create a save object', 'Turn it into JSON text', 'Store it on this device', 'Read it back and parse the JSON', 'Check the values look possible'];
    for (const label of order) {
      await p.evaluate((text) => { [...document.querySelectorAll('#saveOrder button')].find((b) => b.textContent === text && !b.disabled).click(); }, label);
    }
    await p.evaluate(() => document.getElementById('saveCheck').click());
    const done = await p.evaluate(() => document.getElementById('saveOrderStatus').textContent);
    assert.ok(/Correct/.test(done), width + ' save order check passes');
  }
}).catch((e) => { console.error('FAIL save-file-lab: ' + e.message); process.exit(1); });
