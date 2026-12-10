#!/usr/bin/env node
/* Export Doctor discoverability: creator tools offer it after an export, the
 * keepsake strip links it, and Error Guide has a hero link.
 * Run: node tests/export-doctor-links.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}
const has = (s, needle) => s.indexOf(needle) >= 0;

const share = read('creation-share.js');
check('shared finish offers the Export Doctor after export', has(share, '/tools/export-doctor.html') && has(share, 'jvds_export_doctor_offered'));
check('shared finish only prompts once per session', /sessionStorage\.setItem\(DOCTOR_KEY/.test(share));

const keepsake = read('creation-keepsake.js');
check('keepsake strip links the Export Doctor', has(keepsake, '/tools/export-doctor.html') && has(keepsake, 'jk-check-file'));
check('keepsake link has an accessible title', /id="jk-check-file"[^>]*title="[^"]+"/.test(keepsake));

const guide = read('tools/error-guide.html');
check('Error Guide links the Export Doctor from the hero', /href="export-doctor\.html"/.test(guide));

for (const tool of ['pixel-studio.html', 'sound-studio.html', 'level-designer.html', 'buildlab.html']) {
  check(tool + ' loads the shared finish', /creation-share\.js/.test(read('tools/' + tool)));
}

console.log(failures ? '\n' + failures + ' FAILED' : '\nALL EXPORT DOCTOR LINK CHECKS PASSED');
process.exit(failures ? 1 : 0);
