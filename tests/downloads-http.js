#!/usr/bin/env node
// tests/downloads-http.js (A3351)
// Checks the refreshed downloads hub: structure, filter hooks, no broken glyphs
// or spaced commas, and that every download file link resolves on disk + over HTTP.
// Run: node tests/downloads-http.js
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PAGE = 'pages/downloads.html';
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');

  check('hero present', /class="dl-hero"/.test(html));
  check('search input present', /id="dlSearch"/.test(html));
  check('format filter present', /id="dlFormat"/.test(html));
  check('category chips present', (html.match(/class="dl-chip-filter/g) || []).length >= 8);
  check('references the filter script', /pages-downloads-4\.js/.test(html));
  check('filter script exists', fs.existsSync(path.join(ROOT, 'assets/js/inline/pages-downloads-4.js')));

  const cards = [...html.matchAll(/<article class="dl-card"([^>]*)>/g)].map((m) => m[1]);
  check('at least 190 download cards', cards.length >= 190, 'cards=' + cards.length);
  check('every card has a category', cards.every((a) => /data-cat="[^"]+"/.test(a)));
  check('every card has a format', cards.every((a) => /data-format="[^"]+"/.test(a)));
  check('every card has a search index', cards.every((a) => /data-search="[^"]+"/.test(a)));

  check('no broken download glyph', !html.includes('\u2B07'));
  check('no spaced-comma tell', !/ , /.test(html));

  const hrefs = [...new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))];
  const fileLinks = hrefs.filter((h) =>
    !h.startsWith('/') && !/^https?:|^#|^mailto:/.test(h) &&
    /\.(zip|pdf|docx?|pptx?|lua|js|def)$/i.test(h.split('?')[0]));

  const missing = fileLinks.filter((h) => {
    const abs = path.resolve(path.join(ROOT, 'pages'), h.split('?')[0].split('#')[0]);
    return !fs.existsSync(abs);
  });
  check('every download file link exists on disk', missing.length === 0, 'missing=' + missing.join(','));
  check('page links a good number of files', fileLinks.length >= 150, 'files=' + fileLinks.length);

  // Serve the site root and fetch the page + a sample of download files.
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(path.normalize(ROOT))) { res.writeHead(403); return res.end('Forbidden'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      const ext = path.extname(file).toLowerCase();
      const type = ext === '.html' ? 'text/html; charset=utf-8'
        : ext === '.css' ? 'text/css' : 'application/octet-stream';
      res.writeHead(200, { 'content-type': type });
      res.end(data);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    const pageRes = await fetch(origin + '/' + PAGE);
    check('page returns 200', pageRes.status === 200, 'status ' + pageRes.status);

    const sample = fileLinks.slice(0, 12);
    for (const href of sample) {
      const target = new URL(href, origin + '/' + PAGE).pathname;
      const res = await fetch(origin + target);
      check('download serves 200: ' + href, res.ok, 'status ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      check('download not empty: ' + href, buf.length > 0, 'bytes=' + buf.length);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nDOWNLOADS HUB TEST PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
