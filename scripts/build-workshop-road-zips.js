#!/usr/bin/env node
/* scripts/build-workshop-road-zips.js (A3934)
 * Builds the offline-first Pack for the Road zip for every workshop listed in
 * content/workshop-signature.json. Each zip is deterministic (fixed timestamps,
 * sorted entries) and contains:
 *   START-HERE.html  a self-contained guide: what is inside, the grown-up brief,
 *                    the break-it challenge, the five moves and the step plan
 *   README.txt       plain text index
 *   ...files named in roadPack.includes (for example the finished game)
 * The START-HERE page loads no external scripts, styles, fonts or images, so
 * the pack works straight from a folder with no internet.
 *
 * Run:   node scripts/build-workshop-road-zips.js
 * Check: node scripts/build-workshop-road-zips.js --check
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { STAGES } = require('./lib/workshop-quality');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'content', 'workshop-signature.json');
const CHECK = process.argv.includes('--check');
const SITE = 'https://jvdesignstudio.co.uk';
const DOS_TIME = 0;
const DOS_DATE = 33; // 1980-01-01, fixed so rebuilds are byte-identical

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(files) {
  const sorted = files.slice().sort((a, b) => a.name.localeCompare(b.name));
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const file of sorted) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const data = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data, 'utf8');
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, body);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + body.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&middot;/g, '\u00b7')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function extractSteps(html) {
  const matches = [];
  const re = /<(?:article|div|section)[^>]*\bid="step-(\d+)"[^>]*>/g;
  let m;
  while ((m = re.exec(html))) matches.push({ num: Number(m[1]), start: m.index, tag: m[0] });
  const seen = new Set();
  const steps = [];
  for (let i = 0; i < matches.length; i++) {
    const item = matches[i];
    if (seen.has(item.num)) continue;
    seen.add(item.num);
    const end = i + 1 < matches.length ? matches[i + 1].start : html.length;
    const block = html.slice(item.start, end);
    const titleMatch = /<(?:h[1-4]|div|span)[^>]*class="[^"]*\b(?:gs-stage-title|step-title)\b[^"]*"[^>]*>([\s\S]*?)<\/(?:h[1-4]|div|span)>/.exec(block);
    const goalMatch = /<(?:p|div)[^>]*class="[^"]*\b(?:gs-stage-goal|step-blurb|step-desc)\b[^"]*"[^>]*>([\s\S]*?)<\/(?:p|div)>/.exec(block);
    const title = titleMatch ? stripTags(titleMatch[1]) : '';
    const goal = goalMatch ? stripTags(goalMatch[1]) : '';
    if (!title) continue;
    steps.push({ num: item.num, title, goal });
  }
  steps.sort((a, b) => a.num - b.num);
  return steps;
}

function htmlEsc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\u00b7/g, '&middot;');
}

function renderStartHere(entry, steps, includes) {
  const g = entry.grownUpBrief;
  const r = entry.roadPack;
  const b = entry.breakIt;
  const wild = (entry.seeInTheWild && entry.seeInTheWild.links) || [];

  const insideItems = ['START-HERE.html: this guide, with the step plan and the grown-up brief', 'README.txt: a short plain text index']
    .concat(includes.map((inc) => `${inc.as}: ${inc.label}`))
    .map((line) => `        <li>${htmlEsc(line)}</li>`)
    .join('\n');
  const briefPoints = (g.points || []).map((p) => `        <li>${htmlEsc(p)}</li>`).join('\n');
  const lingo = (g.lingo || []).map((l) => `        <div><dt>${htmlEsc(l.term)}</dt><dd>${htmlEsc(l.meaning)}</dd></div>`).join('\n');
  const breakSteps = (b.tryIt || []).map((step) => `        <li>${htmlEsc(step)}</li>`).join('\n');
  const moves = STAGES.map((s, i) => `        <li><strong>${i + 1}. ${htmlEsc(s.label)}</strong> <span>${htmlEsc(s.character)}</span></li>`).join('\n');
  const stepItems = steps.length
    ? steps.map((s) => `        <li><strong>Step ${s.num}: ${htmlEsc(s.title)}</strong>${s.goal ? ' ' + htmlEsc(s.goal) : ''}</li>`).join('\n')
    : '        <li>Open the workshop page online for the full step list.</li>';
  const wildItems = wild.map((link) => `        <li><a href="${htmlEsc(SITE + link.url)}">${htmlEsc(link.title)}</a> <span>(${htmlEsc(link.kind)})</span> ${htmlEsc(link.note)}</li>`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Pack for the Road: ${htmlEsc(entry.title)} | JVDesignStudio</title>
<style>
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; padding: 20px 14px 40px; background: #f7f2e8; color: #1a1208; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; line-height: 1.6; }
.pack { max-width: 820px; margin: 0 auto; }
.kicker { margin: 0 0 4px; font-size: .72rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #2f6f73; }
h1 { margin: 0 0 4px; font-size: 1.8rem; line-height: 1.2; }
.sub { margin: 0 0 18px; color: #3d3224; font-weight: 600; }
h2 { margin: 0 0 8px; font-size: 1.15rem; }
section { margin: 0 0 14px; padding: 16px 18px; background: #ffffff; border: 1.5px solid rgba(64,59,51,.16); border-left: 6px solid #2f6f73; border-radius: 12px; }
section.brief { border-left-color: #c98a2e; }
section.break { border-left-color: #8a5d17; }
section.pack-files { border-left-color: #1f6b45; }
section.wild { border-left-color: #5a46c8; }
p { margin: 0 0 10px; }
ul, ol { margin: 0 0 10px; padding-left: 22px; }
li { margin: 0 0 6px; }
dt { font-weight: 800; font-size: .85rem; color: #24585b; }
dd { margin: 0 0 8px; font-size: .92rem; color: #3d3224; }
.moves { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.moves li { margin: 0; padding: 6px 12px; border-radius: 999px; background: #e8f2f3; border: 1px solid rgba(47,111,115,.25); }
.moves span { color: #24585b; font-weight: 700; }
.note { margin: 0; padding: 10px 12px; border-radius: 8px; background: #faf1e0; font-size: .9rem; }
.wild a { color: #24585b; font-weight: 700; }
footer { margin-top: 18px; font-size: .85rem; color: #3d3224; text-align: center; }
@media print { body { background: #fff; } section { break-inside: avoid; } }
</style>
</head>
<body>
<main class="pack">
  <p class="kicker">Pack for the Road</p>
  <h1>${htmlEsc(entry.title)}</h1>
  <p class="sub">${htmlEsc(entry.episode || '')} &middot; ${htmlEsc(entry.series || 'JVDesignStudio workshop')} &middot; Works offline</p>

  <section class="pack-files">
    <h2>What is in this pack</h2>
    <ul>
${insideItems}
    </ul>
    <p class="note">Keep this folder together and open START-HERE.html in any browser. Nothing here needs an account or an install.</p>
  </section>

  <section class="brief">
    <h2>${htmlEsc(g.title)}</h2>
    <p>${htmlEsc(g.lead)}</p>
    <ul>
${briefPoints}
    </ul>
    <dl>
${lingo}
    </dl>
    <p><strong>How you can help:</strong> ${htmlEsc(g.help)}</p>
  </section>

  <section class="break">
    <h2>${htmlEsc(b.title || 'Break It on Purpose')}</h2>
    <p>${htmlEsc(b.prompt)}</p>
    <ol>
${breakSteps}
    </ol>
    <p><strong>What happens:</strong> ${htmlEsc(b.whatHappens)}</p>
    <p>${htmlEsc(b.reset || '')}</p>
  </section>

  <section>
    <h2>The five moves</h2>
    <ul class="moves">
${moves}
    </ul>
  </section>

  <section>
    <h2>Step plan</h2>
    <ol>
${stepItems}
    </ol>
  </section>

  <section class="wild">
    <h2>See It in the Wild (these links need the internet)</h2>
    <ul>
${wildItems}
    </ul>
  </section>

  <footer>Made by JVDesignStudio. Free, no account, nothing to install.</footer>
</main>
</body>
</html>
`;
}

function renderReadme(entry, includes, steps) {
  const lines = [];
  lines.push('Pack for the Road: ' + entry.title);
  lines.push((entry.episode || '') + ' - ' + (entry.series || 'JVDesignStudio workshop'));
  lines.push('');
  lines.push('This pack works offline. Open START-HERE.html in any browser to begin.');
  lines.push('No account, no sign up and nothing to install.');
  lines.push('');
  lines.push('Files in this pack:');
  lines.push('- START-HERE.html: step plan, five moves, grown-up brief and break-it challenge');
  lines.push('- README.txt: this file');
  for (const inc of includes) lines.push('- ' + inc.as + ': ' + inc.label);
  lines.push('');
  if (steps.length) {
    lines.push('Steps:');
    steps.forEach((s) => lines.push('  ' + s.num + '. ' + s.title));
    lines.push('');
  }
  lines.push('The live workshop page: ' + SITE + (entry.page || ('/workshops/' + entry.id + '.html')));
  lines.push('');
  return lines.join('\n');
}

function buildEntry(entry) {
  const r = entry.roadPack;
  const pageRel = String(entry.page || `/workshops/${entry.id}.html`).replace(/^\//, '');
  const pageFile = path.join(ROOT, pageRel);
  if (!fs.existsSync(pageFile)) throw new Error(entry.id + ': missing page ' + pageRel);
  const pageHtml = fs.readFileSync(pageFile, 'utf8');
  const steps = extractSteps(pageHtml);

  const files = [];
  const includes = r.includes || [];
  for (const inc of includes) {
    const rel = String(inc.from || '');
    if (!rel || /(^|[\\/])\.\.([\\/]|$)/.test(rel) || path.isAbsolute(rel)) throw new Error(entry.id + ': unsafe include path ' + rel);
    const fromFile = path.join(ROOT, rel);
    if (!fs.existsSync(fromFile)) throw new Error(entry.id + ': include missing ' + rel);
    if (!inc.as || /[\\/]/.test(inc.as)) throw new Error(entry.id + ': include needs a flat file name');
    files.push({ name: inc.as, data: fs.readFileSync(fromFile), label: inc.label || '' });
  }
  files.push({ name: 'START-HERE.html', data: Buffer.from(renderStartHere(entry, steps, includes), 'utf8') });
  files.push({ name: 'README.txt', data: Buffer.from(renderReadme(entry, includes, steps), 'utf8') });
  return { zip: buildZip(files.map((f) => ({ name: f.name, data: f.data }))), steps };
}

function main() {
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const entries = (Array.isArray(data.workshops) ? data.workshops : []).filter((entry) => entry.roadPack && entry.roadPack.url);
  if (!entries.length) {
    console.log('workshop-road-zips: no road packs configured');
    return;
  }
  let changed = 0;
  let stale = 0;
  let okCount = 0;
  for (const entry of entries) {
    let built;
    try {
      built = buildEntry(entry);
    } catch (e) {
      console.log('FAIL ' + e.message);
      process.exitCode = 1;
      continue;
    }
    const rel = String(entry.roadPack.url).replace(/^\//, '');
    if (!rel.startsWith('downloads/')) {
      console.log('FAIL ' + entry.id + ': roadPack.url must live under /downloads/ (' + entry.roadPack.url + ')');
      process.exitCode = 1;
      continue;
    }
    const file = path.join(ROOT, rel);
    const have = fs.existsSync(file) ? fs.readFileSync(file) : null;
    const same = have && have.equals(built.zip);
    if (CHECK) {
      if (same) okCount++;
      else { stale++; console.log('NEEDS BUILD ' + rel); }
      continue;
    }
    if (same) { okCount++; continue; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, built.zip);
    changed++;
    console.log('built ' + rel + ' (' + built.zip.length + ' bytes, ' + built.steps.length + ' steps)');
  }
  if (CHECK) {
    if (stale) {
      console.log('FAIL workshop-road-zips: ' + stale + ' zip(s) out of date. Run node scripts/build-workshop-road-zips.js');
      process.exitCode = 1;
    } else {
      console.log('PASS workshop-road-zips: ' + okCount + ' road pack zip(s) in sync');
    }
  } else {
    console.log('workshop-road-zips: ' + changed + ' built, ' + okCount + ' already in sync');
  }
}

if (require.main === module) main();
module.exports = { buildZip, extractSteps };
