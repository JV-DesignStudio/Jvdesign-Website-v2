#!/usr/bin/env node
/* tests/made-with-jvds-http.js (A3304): "Made with JVDesignStudio" badge page.
 * The page sits on a fixed dark showcase surface, so its theme block must keep
 * text light in every theme. Static checks, no browser needed.
 * Run: node tests/made-with-jvds-http.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}

const pageHtml = fs.readFileSync(path.join(ROOT, 'pages', 'made-with-jvds.html'), 'utf8');

check('made-with page exists', pageHtml.length > 0);
check('page has a canonical URL', /rel="canonical"/.test(pageHtml));
check('page shows the badge title', /class="badge-title"/.test(pageHtml));
check('page keeps a dark showcase theme block for text', /--charcoal:\s*#F0EAD6/i.test(pageHtml));
check('page has a download-as-image section', /Download as an image/i.test(pageHtml));
check('page has a share section', /Share what you made/i.test(pageHtml));
check('no em-dashes in page', !new RegExp('[' + String.fromCharCode(8211) + String.fromCharCode(8212) + ']').test(pageHtml));
check('page has nav BUILD marker or nav element',
  /BUILD:nav-content/.test(pageHtml) || /<nav/.test(pageHtml));
check('page has footer BUILD marker or footer element',
  /BUILD:footer-content/.test(pageHtml) || /<footer/.test(pageHtml));

process.exit(failures ? 1 : 0);
