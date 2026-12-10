#!/usr/bin/env node
/* Retired demo redirects.
 * tools/subscription.html -> /workshop, tools/collab.html -> /create.
 * Both must stay noindex, canonical to the real page, and free of the old
 * demo controls (Golden Key gate, same-device BroadcastChannel queue).
 * Run: node tests/subscription-http.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const sub = read('tools/subscription.html');
check('subscription redirects to /workshop', /http-equiv=["']refresh["'][^>]*url=\/workshop/i.test(sub), (sub.match(/url=([^"']+)/) || [])[1]);
check('subscription canonical is /workshop', /rel=["']canonical["'][^>]*href=["']https:\/\/jvdesignstudio\.co\.uk\/workshop["']/i.test(sub));
check('subscription is noindex', /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(sub));
check('subscription demo gate is gone', !/btnUnlock|GOLDEN-/i.test(sub));

const col = read('tools/collab.html');
check('collab redirects to /create', /http-equiv=["']refresh["'][^>]*url=\/create/i.test(col), (col.match(/url=([^"']+)/) || [])[1]);
check('collab canonical is /create', /rel=["']canonical["'][^>]*href=["']https:\/\/jvdesignstudio\.co\.uk\/create["']/i.test(col));
check('collab is noindex', /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(col));
check('collab same-device queue is gone', !/BroadcastChannel|new SharedWorker/i.test(col));

console.log(failures ? '\n' + failures + ' FAILED' : '\nALL RETIRED DEMO REDIRECT CHECKS PASSED');
process.exit(failures ? 1 : 0);
