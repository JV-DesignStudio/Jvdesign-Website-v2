#!/usr/bin/env node
/* Guards the "More games to try" shelf on /search.
   The arcade line-up is READY-gated, so extra studio games live here. Each
   card must point at a real, playable game page (not a redirect or an iframe
   wrapper), and the homepage must link to the shelf. Run: node tests/more-games.js */
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'pages', 'search.html'), 'utf8');
const start = source.indexOf('id="more-games"');
assert.ok(start > -1, 'pages/search.html has no #more-games shelf');
const end = source.indexOf('</section>', start);
assert.ok(end > start, 'pages/search.html #more-games shelf is not closed');
const section = source.slice(start, end + 10);

const links = [...section.matchAll(/href="(\/games\/[^"]+\.html)"/g)].map((m) => m[1]);
const unique = [...new Set(links)];
assert.equal(unique.length, 13, 'expected 13 more-game cards, found ' + unique.length);
assert.equal(links.length, unique.length, 'duplicate game link in the more-games shelf');

for (const href of unique) {
  const file = path.join(ROOT, href.replace(/^\//, ''));
  assert.ok(fs.existsSync(file), 'more-games link target missing: ' + href);
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(!/<meta[^>]+http-equiv=["']refresh["']/i.test(html), href + ' is a redirect, not a game');
  assert.ok(!/<iframe\b/i.test(html), href + ' embeds an iframe wrapper');
  assert.ok(/name="robots"\s+content="[^"]*noindex/i.test(html), href + ' is indexed, so the curated arcade SEO changes');
}

const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert.ok(index.includes('/search#more-games'), 'homepage does not link to the more-games shelf');

console.log('PASS more-games: ' + unique.length + ' tested games linked from /search, homepage links in, all noindex');
