// engine-hub-downloads.js - A3395
// Every engine hub card that points at a workshop with a starter/reference
// package should get a Download chip from the shared engine-hub.js. This checks
// the script wires that (reads the manifest, matches cards, adds .engine-dl) and
// proves the matcher resolves a healthy number of real cards across the hubs.
// Run: node tests/engine-hub-downloads.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

const js = read('assets/js/engine-hub.js');
ok('engine hub script reads the download manifest', js.includes('/content/workshop-downloads.json'));
ok('engine hub script targets catalogue cards', /a\.course-card/.test(js));
ok('engine hub script adds the Download chip', /engine-dl/.test(js) && /Starter project/.test(js) && /Reference guide/.test(js));
ok('engine hub script downloads in place', /a\.download/.test(js) && /stopPropagation/.test(js));

const downloads = JSON.parse(read('content/workshop-downloads.json')).downloads || [];
const keys = new Set();
for (const d of downloads) {
  if (d.id) keys.add(String(d.id).toLowerCase());
  const base = String(d.page || '').split('/').pop().replace(/\.html$/i, '').toLowerCase();
  if (base) keys.add(base);
}

function baseOf(href) {
  return String(href || '').split('#')[0].split('?')[0].split('/').pop().replace(/\.html$/i, '').toLowerCase();
}
function variants(b) {
  const out = [b, b.replace(/-canvas$/, ''), b.replace(/-game$/, ''), b.replace(/-builder$/, '')];
  for (let i = 0; i < 4; i++) out.push(out[i] + '-workshop');
  return out;
}

const hubs = fs.readdirSync(path.join(ROOT, 'workshops')).filter((f) => /^engine-.+\.html$/.test(f));
let cards = 0;
let matched = 0;
const badUrl = [];
for (const hub of hubs) {
  const html = read(path.join('workshops', hub));
  const re = /<a\b[^>]*>/g;
  let m;
  while ((m = re.exec(html))) {
    if (!/class="[^"]*course-card/.test(m[0])) continue;
    const hm = m[0].match(/href="([^"]+)"/);
    if (!hm) continue;
    cards++;
    const hit = variants(baseOf(hm[1])).find((v) => keys.has(v));
    if (!hit) continue;
    matched++;
    const entry = downloads.find((d) => String(d.id).toLowerCase() === hit ||
      baseOf(d.page) === hit);
    if (entry && !fs.existsSync(path.join(ROOT, entry.url.replace(/^\//, '')))) badUrl.push(entry.id + ' -> ' + entry.url);
  }
}

ok('engine hubs found (' + hubs.length + ')', hubs.length >= 20);
ok('catalogue cards found (' + cards + ')', cards > 0);
ok('download chips resolve on real cards (' + matched + ')', matched >= 100);
ok('every matched download file exists', badUrl.length === 0, badUrl.slice(0, 5).join('; '));

if (failures) {
  console.log('\nFAIL engine-hub-downloads: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS engine-hub-downloads: ' + matched + ' of ' + cards + ' hub cards surface a Download chip');
