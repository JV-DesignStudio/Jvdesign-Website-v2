#!/usr/bin/env node
/* tests/known-issues-http.js (A2653): known-issues page static checks.
 * Run: node tests/known-issues-http.js
 */
const fs   = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}

const pageHtml  = fs.readFileSync(path.join(ROOT, 'pages', 'known-issues.html'), 'utf8');
const stubHtml  = fs.readFileSync(path.join(ROOT, 'known-issues.html'), 'utf8');
const footerHtml = fs.readFileSync(path.join(ROOT, 'partials', 'footer-content.html'), 'utf8');
const jsPath    = path.join(ROOT, 'assets', 'js', 'known-issues.js');
const pageJs    = fs.existsSync(jsPath) ? fs.readFileSync(jsPath, 'utf8') : '';

check('known-issues page exists',       pageHtml.length > 0);
check('page has a canonical URL',       /rel="canonical"/.test(pageHtml));
check('page has a status section',      /ki-status-banner/.test(pageHtml) || /ki-status/.test(pageHtml));
check('redirect stub points to /pages/known-issues.html',
  /url=\/pages\/known-issues\.html/.test(stubHtml));
check('footer links to /known-issues',  /href="\/known-issues"/.test(footerHtml));
check('no em-dashes in page',          !new RegExp('[' + String.fromCharCode(8211) + String.fromCharCode(8212) + ']').test(pageHtml));
check('page has nav BUILD marker or nav element',
  /BUILD:nav-content/.test(pageHtml) || /<nav/.test(pageHtml));
check('page has footer BUILD marker or footer element',
  /BUILD:footer-content/.test(pageHtml) || /<footer/.test(pageHtml));
check('page loads the live status script', /src="\/assets\/js\/known-issues\.js"/.test(pageHtml));
check('page has a machine-readable checked date', /id="kiLastChecked"[\s\S]*?datetime="/.test(pageHtml));
check('page has the self-serve fixes', /If a page looks stuck/i.test(pageHtml));
check('page has the report helper',  /id="kiDetails"/.test(pageHtml) && /id="kiCopyDetails"/.test(pageHtml));
check('status script reads board-data.json', /board-data\.json/.test(pageJs));
check('status script updates the checked date', /kiLastChecked/.test(pageJs));

process.exit(failures ? 1 : 0);
