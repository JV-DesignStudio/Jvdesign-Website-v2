/* start-here is a guide page with no step tracking, so it gets a light
   static page-standard check rather than the step harness (A3459). */
const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '..', 'workshops', 'start-here.html');
const html = fs.readFileSync(file, 'utf8');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('page exists', fs.existsSync(file));
check('has a recovery block', /<!-- WS-STUCK:START -->/.test(html) && /class="ws-stuck"/.test(html));
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
check('no duplicate element ids', dup.length === 0, [...new Set(dup)].join(','));
check('no em or en dashes', !/[\u2013\u2014]/.test(html));

if (failures) { console.log('\n' + failures + ' FAILED for start-here'); process.exit(1); }
console.log('\nPASS: /workshops/start-here.html page standard');
