#!/usr/bin/env node
// Page test for the Stormcrest Royale advance gameplay feel guide.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/stormcrest-royale-advance-gameplay.html';
const source = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const hub = fs.readFileSync(path.join(ROOT, 'workshops/stormcrest-royale-advance.html'), 'utf8');
const checks = [
  ['page exists and is not empty', source.length > 5000],
  ['hub links this guide', hub.includes('href="stormcrest-royale-advance-gameplay.html"')],
  ['Stuck? recovery section present', /<!--\s*WS-STUCK:START\s*-->/.test(source) && /class="ws-stuck"/.test(source)],
  ['recovery section is labelled for this guide', source.includes('data-workshop-stuck="stormcrest-royale-advance-gameplay"')],
  ['recovery section has at least four fix items', (source.match(/class="ws-stuck-item"/g) || []).length >= 4],
  ['finish signal present', /<!--\s*WS-FINISH:START\s*-->/.test(source) && /class="ws-finish"/.test(source)]
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name);
  if (!ok) failed++;
}
if (failed) {
  console.log('\n' + failed + ' FAILED for ' + PAGE);
  process.exit(1);
}
console.log('PASS: ' + PAGE + ' recovery panel and finish line');
