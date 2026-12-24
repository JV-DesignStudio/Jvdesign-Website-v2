#!/usr/bin/env node
// tests/taxonomy-split.js (A3925)
// Checks the Workshops / Tools / Guides split: every catalogue entry resolves
// to exactly one section, /browse shows the three sections without duplicates,
// /guides lists the guides, tools carry an Episode 1 deep link where a related
// workshop exists, and the pages fit at 390 and 1440.
const fs = require('fs'), http = require('http'), path = require('path');
const puppeteer = require('puppeteer');
const ROOT = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail = '') { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!ok) failures++; }
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const workshops = JSON.parse(read('content/workshops.json'));
const tools = JSON.parse(read('content/tools.json'));
const guides = JSON.parse(read('content/guides.json'));
const links = JSON.parse(read('content/tool-workshop-links.json')).links || [];
const allowed = new Set(['workshops', 'tools', 'guides']);

check('every workshop catalogue entry has a valid section', workshops.every(w => allowed.has(w.section)), workshops.filter(w => !allowed.has(w.section)).map(w => w.id).join(', '));
check('workshop entries resolve to Workshops or Guides only', workshops.every(w => w.section === 'workshops' || w.section === 'guides'));
check('every tool catalogue entry has a valid section', tools.every(t => allowed.has(t.section)), tools.filter(t => !allowed.has(t.section)).map(t => t.id).join(', '));
check('tool entries resolve to Tools or Guides only', tools.every(t => t.section === 'tools' || t.section === 'guides'));

const bySection = { workshops: [], tools: [], guides: [] };
for (const e of workshops.concat(tools)) bySection[e.section].push(e);
const guideUrls = new Set(guides.map(g => g.url));
check('every Guides entry is marked section guides exactly once', bySection.guides.length === guides.length && guides.every(g => g.section === 'guides'));
check('guides.json matches the section=guides catalogue entries', bySection.guides.every(e => guideUrls.has(e.url)) && guides.every(g => bySection.guides.some(e => e.url === g.url)));
check('no URL appears in more than one section', (() => {
  const seen = new Set();
  for (const e of workshops.concat(tools)) { if (seen.has(e.url)) return false; seen.add(e.url); }
  return true;
})());

const guidesHtml = read('guides/index.html');
const guideLinks = new Set([...guidesHtml.matchAll(/href="([^"]+)"/g)].map(m => m[1].split('#')[0].split('?')[0].replace(/^\.\.\//, '').replace(/^\//, '')));
check('/guides lists every guide entry', guides.every(g => guideLinks.has(g.url.replace(/^\//, ''))), guides.filter(g => !guideLinks.has(g.url.replace(/^\//, ''))).map(g => g.id).join(', '));
check('/guides lists the three-way navigation', /href="\/workshop"/.test(guidesHtml) && /href="\/create"/.test(guidesHtml) && /href="\/browse"/.test(guidesHtml));
check('nav includes Workspaces, Tools and Guides links', (() => { const nav = read('partials/nav-content.html'); return /href="\/workshop"[^>]*>Workshops</.test(nav) && /href="\/create"[^>]*>Tools</.test(nav) && /href="\/guides\/"[^>]*>Guides</.test(nav); })());
check('search filters include a Guides button', /data-on-args="s:Guide\|this"/.test(read('pages/search.html')));
check('tools with a related workshop carry an Episode 1 deep link', links.length > 0 && links.every(l => { const t = tools.find(x => x.id === l.tool); const w = workshops.find(x => x.id === l.workshop); return t && w && t.episode1 && t.episode1.url === w.url; }), links.length + ' links');
check('Episode 1 workshop pages embed deep links to their tools', links.every(l => { const w = workshops.find(x => x.id === l.workshop); const t = tools.find(x => x.id === l.tool); const file = path.join(ROOT, w.url.replace(/^\//, '')); const html = fs.readFileSync(file, 'utf8'); return html.includes('href="' + t.url + '"'); }));
check('tool pages link back to their Episode 1 workshop', links.filter(l => { const t = tools.find(x => x.id === l.tool); return t && !String(t.url).includes('?'); }).every(l => { const t = tools.find(x => x.id === l.tool); const w = workshops.find(x => x.id === l.workshop); const html = read(t.url.replace(/^\//, '')); return html.includes('href="' + w.url + '"'); }));

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  server.listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request', r => { const u = r.url(); (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) ? r.continue() : r.abort(); });
    await page.setViewport({ width: 1440, height: 1000 });
    await page.goto(base + '/pages/search.html', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#browseSections .browse-link-list a').length > 20, { timeout: 15000 });
    const browse = await page.evaluate(() => {
      const secs = ['workshops', 'tools', 'guides'].map(id => {
        const el = document.querySelector('#browse-' + id);
        return { id, exists: !!el, links: el ? [...el.querySelectorAll('.browse-link-list a')].map(a => { const u = new URL(a.href); return u.pathname + u.search; }) : [] };
      });
      return { secs, sw: document.documentElement.scrollWidth, guideBtn: /s:Guide/.test((document.querySelector('.filter-type-btn[data-on-args="s:Guide|this"]') || {}).getAttribute('data-on-args') || '') };
    });
    check('/browse shows Workshops, Tools and Guides sections', browse.secs.every(s => s.exists && s.links.length > 0), browse.secs.map(s => s.id + ':' + s.links.length).join(' '));
    check('/browse workshops count matches catalogue', browse.secs[0].links.length === bySection.workshops.length, browse.secs[0].links.length + ' vs ' + bySection.workshops.length);
    check('/browse tools count matches catalogue', browse.secs[1].links.length === bySection.tools.length, browse.secs[1].links.length + ' vs ' + bySection.tools.length);
    check('/browse guides count matches catalogue', browse.secs[2].links.length === bySection.guides.length, browse.secs[2].links.length + ' vs ' + bySection.guides.length);
    const seen = new Set(); let dupes = 0;
    for (const s of browse.secs) for (const u of s.links) { if (seen.has(u)) dupes++; seen.add(u); }
    check('/browse has no duplicate links across the three sections', dupes === 0, 'dupes ' + dupes);
    check('/browse has no overflow at 1440px', browse.sw <= 1442, String(browse.sw));
    check('search page has a Guides filter button', browse.guideBtn);
    await page.evaluate(() => { const b = document.querySelector('.filter-type-btn[data-on-args="s:Guide|this"]'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 250));
    const filtered = await page.evaluate(() => ({ cards: document.querySelectorAll('#resultsGrid .result-card').length, badges: [...document.querySelectorAll('#resultsGrid .result-card .rc-badge')].map(b => b.textContent.trim()), hidden: (document.getElementById('browseSections') || {}).style.display === 'none' }));
    check('Guides filter shows only Guide results', filtered.cards >= guides.length && filtered.badges.length > 0 && filtered.badges.every(b => b === 'Guide'), filtered.cards + ' cards');
    check('Guides filter hides the browse sections', filtered.hidden);
    await page.evaluate(() => { const b = document.getElementById('resultsReset'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 150));

    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#browseSections .browse-link-list a').length > 20, { timeout: 15000 });
    const mob = await page.evaluate(() => document.documentElement.scrollWidth);
    check('/browse has no overflow at 390px', mob <= 392, String(mob));

    const gpage = await browser.newPage(), gerrors = [];
    gpage.on('pageerror', e => gerrors.push(e.message));
    await gpage.setRequestInterception(true);
    gpage.on('request', r => { const u = r.url(); (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) ? r.continue() : r.abort(); });
    await gpage.setViewport({ width: 1440, height: 1000 });
    const gres = await gpage.goto(base + '/guides/', { waitUntil: 'load' });
    let gstatus = gres ? gres.status() : 0;
    if (!gstatus) { try { gstatus = (await fetch(base + '/guides/')).status; } catch (e) {} }
    check('/guides/ returns 200', gstatus === 200, String(gstatus));
    const ginfo = await gpage.evaluate(() => ({ cards: document.querySelectorAll('.guide-card').length, sw: document.documentElement.scrollWidth, navLink: !!document.querySelector('a[href="/guides/"]') }));
    check('/guides/ renders every guide card', ginfo.cards === guides.length, ginfo.cards + ' vs ' + guides.length);
    check('/guides/ includes the nav Guides link', ginfo.navLink);
    check('/guides/ has no overflow at 1440px', ginfo.sw <= 1442, String(ginfo.sw));
    await gpage.setViewport({ width: 390, height: 844, isMobile: true });
    await gpage.reload({ waitUntil: 'load' });
    const gmob = await gpage.evaluate(() => document.documentElement.scrollWidth);
    check('/guides/ has no overflow at 390px', gmob <= 392, String(gmob));
    check('no page errors', errors.length === 0 && gerrors.length === 0, errors.concat(gerrors).slice(0, 2).join(' | '));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
  console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL TAXONOMY CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
