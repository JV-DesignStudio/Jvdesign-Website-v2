#!/usr/bin/env node
/* Static sitemap route guard.
   A clean URL in sitemap.xml must resolve on GitHub Pages. It can resolve via
   a root `name.html` stub (Pages serves /name from name.html), a `name/`
   folder with index.html, an explicit .html target, or a 404.html route.
   This fails if a sitemap URL has no route, which is how /echo, /gallery and
   the app privacy pages shipped as 404s. Run: node tests/sitemap-clean-urls.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://jvdesignstudio.co.uk';
let fails = 0;
const ok = (m) => console.log('  [PASS] ' + m);
const fail = (m) => { fails++; console.log('  [FAIL] ' + m); };

const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
if (!urls.length) { console.error('sitemap.xml has no <loc> URLs'); process.exit(1); }

const html404 = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
const map404 = new Set([...html404.matchAll(/^\s*'([^']+)'\s*:/gm)].map((m) => m[1]));
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

let cleanStubs = 0;
for (const url of urls) {
  let p = url.startsWith(BASE) ? url.slice(BASE.length) : url;
  if (!p) p = '/';
  const rel = p.replace(/^\//, '');

  if (p.endsWith('.html')) {
    if (exists(rel)) continue;
    fail('sitemap .html URL has no file: ' + p);
    continue;
  }
  if (p.endsWith('/')) {
    if (exists(rel + 'index.html') || rel === '') continue;
    fail('sitemap folder URL has no index: ' + p);
    continue;
  }

  // Extensionless clean URL.
  const slug = rel;
  if (exists(slug + '.html')) {
    const stub = fs.readFileSync(path.join(ROOT, slug + '.html'), 'utf8');
    const refresh = (stub.match(/http-equiv="refresh"\s+content="0;\s*url=([^"]+)"/i) || [])[1];
    if (!refresh) continue; // a real page served directly at the clean URL
    cleanStubs++;
    const canonical = (stub.match(/rel="canonical"\s+href="([^"]+)"/i) || [])[1];
    if (!exists(refresh.replace(/^\//, '').split(/[?#]/)[0])) { fail('clean URL stub target missing: /' + slug + ' -> ' + refresh); continue; }
    if (canonical && canonical !== BASE + '/' + slug.replace(/\.html$/, '')) { fail('clean URL stub canonical mismatch: /' + slug + ' -> ' + canonical); continue; }
    continue;
  }
  if (exists(slug + '/index.html')) continue;
  if (map404.has('/' + slug)) continue;
  fail('sitemap clean URL has no stub, folder or 404 route: /' + slug);
}

if (!fails) ok('all ' + urls.length + ' sitemap URLs resolve (' + cleanStubs + ' clean-URL stubs)');
console.log(fails ? '\nsitemap-clean-urls: FAIL (' + fails + ')' : '\nsitemap-clean-urls: PASS');
process.exit(fails ? 1 : 0);
