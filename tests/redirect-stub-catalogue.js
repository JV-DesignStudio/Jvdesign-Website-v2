#!/usr/bin/env node
'use strict';
// A3555: redirect stubs must never be treated as live workshop pages.
// The site retires and de-duplicates pages with small meta-refresh stubs
// (canvas aliases, moved cheat sheets, builder presets). A stub must stay
// noindex, must never appear in the workshop catalogue, search index or
// sitemap, and must point at a real page that is not itself another stub.
// This guards the python-world -> my-first-python-game consolidation and
// every future stub.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const WS = path.join(ROOT, 'workshops');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const isStub = (html) => /<meta\s+http-equiv=["']refresh["']/i.test(html);
const read = (file) => fs.readFileSync(path.join(WS, file), 'utf8');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const files = fs.readdirSync(WS).filter((f) => f.endsWith('.html')).sort();
const stubFiles = files.filter((f) => isStub(read(f)));
const stubSet = new Set(stubFiles.map((f) => 'workshops/' + f));

check('found redirect stubs to guard', stubFiles.length >= 1, stubFiles.length + ' stub(s)');

const catalogue = JSON.parse(fs.readFileSync(process.env.STUB_GUARD_CATALOGUE || path.join(ROOT, 'content', 'workshops.json'), 'utf8'));
const search = JSON.parse(fs.readFileSync(process.env.STUB_GUARD_SEARCH || path.join(ROOT, 'search-index.json'), 'utf8'));
const sitemap = fs.readFileSync(process.env.STUB_GUARD_SITEMAP || path.join(ROOT, 'sitemap.xml'), 'utf8');
const searchPages = Array.isArray(search) ? search : (search.pages || []);

function catalogueHas(base) {
  return catalogue.some((e) => {
    const u = String(e.url || '');
    return u.endsWith('/' + base + '.html') || u.endsWith('/' + base) || String(e.id || '') === base;
  });
}
function searchHas(base) {
  return searchPages.some((e) => {
    const u = String(e.url || '').replace(/^\/+/, '');
    return u === 'workshops/' + base + '.html' || u === 'workshops/' + base;
  });
}
function sitemapHas(base) {
  return new RegExp('<loc>[^<]*/workshops/' + escRe(base) + '(?:\\.html)?</loc>').test(sitemap);
}
function diskPathFor(canonical) {
  let p = canonical;
  try { p = new URL(canonical).pathname; } catch { /* already a path */ }
  p = decodeURIComponent(p).split('?')[0].split('#')[0];
  if (p.endsWith('/')) p += 'index.html';
  return path.join(ROOT, p.replace(/^\/+/, ''));
}

stubFiles.forEach((file) => {
  const html = read(file);
  const base = file.replace(/\.html$/, '');
  const canonical = (html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i) || [])[1] || '';

  check(file + ': is noindex', /<meta\s+name=["']robots["'][^>]*noindex/i.test(html));
  check(file + ': not a catalogue card', !catalogueHas(base));
  check(file + ': not in search-index.json', !searchHas(base));
  check(file + ': not in sitemap.xml', !sitemapHas(base));
  check(file + ': has a canonical target', !!canonical, canonical);

  if (canonical) {
    const target = diskPathFor(canonical);
    const exists = fs.existsSync(target);
    check(file + ': canonical target exists on disk', exists, path.relative(ROOT, target).split(path.sep).join('/'));
    if (exists) {
      const rel = path.relative(ROOT, target).split(path.sep).join('/');
      const notChain = !stubSet.has(rel) && !isStub(fs.readFileSync(target, 'utf8'));
      check(file + ': canonical target is not another stub', notChain, rel);
    }
  }
});

console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PASS');
process.exit(failures ? 1 : 0);
