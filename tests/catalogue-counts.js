// catalogue-counts.js (A947): every displayed product count agrees with content/marketing.json,
// which itself is checked against the generated catalogue in content/stats.json.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const marketing = JSON.parse(read('content/marketing.json'));
const stats = JSON.parse(read('content/stats.json'));
const workshopsCatalogue = JSON.parse(read('content/workshops.json'));

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!ok) failures++; };

// stats.workshops is the catalogue count; engine hubs are not workshops.
check(`stats.workshops (${stats.workshops}) matches content/workshops.json (${workshopsCatalogue.length})`,
  stats.workshops === workshopsCatalogue.length);
const engineSum = Object.values(stats.engines || {}).reduce((a, b) => a + (Number(b) || 0), 0);
check(`stats.engines sum (${engineSum}) matches stats.workshops (${stats.workshops})`, engineSum === stats.workshops);

// marketing displays must never overstate the generated catalogue
for (const key of ['workshops', 'games', 'tools', 'books']) {
  const num = parseInt(String(marketing[key].display).replace(/[^0-9]/g, ''), 10);
  check(`marketing.${key} "${marketing[key].display}" is within stats.${key} (${stats[key]})`, num <= stats[key], `${num} > ${stats[key]}`);
}

// headline stat elements on the four marketing pages must show the canonical display
const statRe = /class="[^"]*(?:hero-stat-num|stat-num|stat-val)[^"]*">\s*([^<]+?)\s*<\/div>\s*<div class="[^"]*(?:hero-stat-label|stat-label|stat-lbl)[^"]*">\s*([^<]+?)\s*<\/div>/g;
const entityOf = (label) => {
  const l = label.toLowerCase();
  if (/books?/.test(l)) return 'books';
  if (/workshops?/.test(l)) return 'workshops';
  if (/games?/.test(l)) return 'games';
  if (/tools?/.test(l)) return 'tools';
  return null;
};
for (const f of ['index.html', 'pages/about.html', 'pages/learn-hub.html']) {
  const html = read(f);
  let m;
  while ((m = statRe.exec(html))) {
    const value = m[1].trim().replace(/&amp;/g, '&');
    const ent = entityOf(m[2]);
    if (!ent) continue;
    check(`${f}: "${m[2].trim()}" shows "${value}" (expected "${marketing[ent].display}")`, value === marketing[ent].display);
  }
}

// Total-count phrases in the main marketing copy must use marketing.json's display.
const totalRe = /\b(\d{2,3})\+?\s+(?:(?:free|interactive|guided|step-by-step|browser|creative|picture)\s+){0,3}(workshops?|courses?|games?|tools?|books?)\b/gi;
for (const f of ['index.html', 'pages/about.html', 'pages/faq.html', 'pages/press.html', 'pages/downloads.html']) {
  const html = read(f);
  let m;
  const re = new RegExp(totalRe.source, 'gi');
  while ((m = re.exec(html))) {
    const ent = entityOf(m[2]);
    if (!ent) continue;
    const phrase = m[0].replace(/\s+/g, ' ').trim();
    const want = parseInt(String(marketing[ent].display).replace(/[^0-9]/g, ''), 10);
    const wantPlus = String(marketing[ent].display).includes('+');
    check(`${f}: count phrase "${phrase}" matches marketing.${ent}.display "${marketing[ent].display}"`,
      parseInt(m[1], 10) === want && phrase.includes('+') === wantPlus);
  }
}
const wsLd = (read('pages/workshop.html').match(/"name":"Workshop: ([0-9]+\+?) Free Interactive Courses/) || [])[1];
check(`pages/workshop.html CollectionPage name shows "${wsLd}" matching marketing.workshops.display`,
  wsLd === marketing.workshops.display);
const pressWs = (read('pages/press.html').match(/pressWorkshopCount[^>]*>(\d+)<\/span>(\+?)/) || []);
check(`pages/press.html static workshop count "${(pressWs[1] || '') + (pressWs[2] || '')}" matches marketing.workshops.display`,
  (pressWs[1] + (pressWs[2] || '')) === marketing.workshops.display);

// the arcade is the single catalogue; its live count is registry + extras
const registry = read('games-registry.js');
const extras = read('games-extras.js');
const lineup = (registry.match(/"id"\s*:/g) || []).length + (extras.match(/"id"\s*:/g) || []).length;
check(`marketing.games "${marketing.games.display}" matches the live arcade line-up (${lineup})`,
  parseInt(marketing.games.display, 10) === lineup);
check('arcade.html reads the registry line-up', /window\.JVDS_GAMES/.test(read('arcade.html')));
check(`pages/dev-tools.html states the tools count "${marketing.tools.display}"`, read('pages/dev-tools.html').includes(marketing.tools.display));

// homepage JSON-LD must use the exact workshop count
const n = (read('index.html').match(/"numberOfItems"\s*:\s*(\d+)/) || [])[1];
check(`index.html numberOfItems ${n} matches stats.workshops ${stats.workshops}`, Number(n) === stats.workshops);

// no page may reintroduce a contradicting games count
for (const f of ['index.html', 'pages/about.html', 'pages/press.html']) {
  const bad = (read(f).match(/\b40\s+(?:free\s+|listed\s+|browser\s+)?games?/i) || [])[0];
  check(`${f}: no stale "40 games" copy`, !bad, bad || '');
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CATALOGUE COUNT CHECKS PASSED');
process.exit(failures ? 1 : 0);
