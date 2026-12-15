#!/usr/bin/env node
/* A3207: every maker tool page shows a static, lazy, described example-output
 * image near its hero (the figure sits right after the shared site header). */
'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const hub = JSON.parse(read('content/tools-hub.json'));
const catalog = JSON.parse(read('content/tools.json'));
const pages = new Map();
for (const [id, card] of Object.entries(hub.cards)) {
  if (card.pipeline === 'quick reference') continue;
  const tool = catalog.find((t) => t.id === id) || {};
  let rel = String(tool.url || '').split('?')[0].split('#')[0].replace(/^\//, '');
  if (!rel) rel = 'tools/' + id + '.html';
  if (rel === 'workshops/3d-builder.html') rel = 'workshops/3d-builder.html';
  pages.set(rel, card.cardTitle || card.title || id);
}
let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : '')); if (!ok) failures++; };
check('maker page list found', pages.size >= 20, String(pages.size));

for (const [rel, name] of pages) {
  if (!fs.existsSync(path.join(ROOT, rel))) { check(rel + ' exists', false); continue; }
  const html = read(rel);
  const fig = html.match(/<figure class="jvds-example-output"[\s\S]*?<\/figure>/);
  check(rel + ' has an example-output figure', !!fig);
  if (!fig) continue;
  const img = fig[0].match(/<img[^>]+>/);
  check(rel + ' figure has an image', !!img);
  if (!img) continue;
  const src = (img[0].match(/src="([^"]+)"/) || [])[1] || '';
  const clean = src.replace(/^\//, '');
  check(rel + ' example image file exists', !!src && fs.existsSync(path.join(ROOT, clean)), src);
  check(rel + ' example image dimensions are declared', /width="1024"/.test(img[0]) && /height="572"/.test(img[0]));
  check(rel + ' example image is lazy', /loading="lazy"/.test(img[0]));
  check(rel + ' example image has alt text', /alt="Example output[^"]+"/.test(img[0]));
  const figPos = html.indexOf('jvds-example-output');
  const bodyPos = html.search(/<body[^>]*>/i);
  const headerMatch = html.match(/<header[^>]*id=["']siteHeader["'][\s\S]*?<\/header>/i);
  const headerEnd = headerMatch ? headerMatch.index + headerMatch[0].length : bodyPos;
  const mainPos = html.search(/<main\b/i);
  const nearTop = figPos > headerEnd && (mainPos === -1 || figPos < mainPos) && (figPos - headerEnd) < 600;
  check(rel + ' example figure sits near the top of the page', nearTop, String(figPos - headerEnd));
}
check('example figure is hidden on small phone screens', /\.jvds-example-output\s*\{\s*display:\s*none/.test(read('style-shared.css')));
console.log(failures ? `\n${failures} FAILURE(S)` : '\nTOOL EXAMPLE OUTPUT CHECKS PASSED');
process.exit(failures ? 1 : 0);
