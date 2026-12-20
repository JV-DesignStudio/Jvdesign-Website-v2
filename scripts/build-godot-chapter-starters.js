#!/usr/bin/env node
/* scripts/build-godot-chapter-starters.js (A3927)
 *
 * Packages one clean Godot 4 chapter starter ZIP for every episode in the
 * Godot curriculum ladder (content/godot-ladder.json). The readable source
 * project lives in the repo, so the archive can be reviewed, edited and
 * rebuilt. Every ZIP:
 *   - is deterministic (fixed dates, explicit folder entries, sorted names),
 *   - puts project.godot at the archive root so Godot 4 imports it cleanly,
 *   - leaves out editor caches (.godot), VCS folders and OS junk,
 *   - includes a START_HERE.md written for that chapter.
 *
 * The builder also proves each project is self-contained before writing it:
 * the main scene and every res:// reference must exist inside the archive.
 *
 * Usage: node scripts/build-godot-chapter-starters.js
 *        node scripts/build-godot-chapter-starters.js --check
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const LADDER = path.join(ROOT, 'content', 'godot-ladder.json');
const SKIP = /(^|\/)(\.godot|\.git|\.import|node_modules|__MACOSX|build)(\/|$)|(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$|\.(tmp)$/i;

function loadLadder() {
  const data = JSON.parse(fs.readFileSync(LADDER, 'utf8'));
  const episodes = [];
  data.tiers.forEach((tier) => {
    tier.episodes.forEach((ep) => {
      episodes.push({ ...ep, tier: tier.id, tierName: tier.name, tierTitle: tier.title });
    });
  });
  return { data, episodes };
}

function walkSource(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = path.relative(base, abs).split(path.sep).join('/');
    if (SKIP.test(rel)) continue;
    if (entry.isDirectory()) walkSource(abs, base, out);
    else if (entry.isFile()) out.push({ name: rel, data: fs.readFileSync(abs) });
  }
  return out;
}

function startHere(ep, index, total) {
  return [
    '# ' + ep.title,
    '',
    'Starter project for ' + ep.tierName + ' (' + ep.tierTitle + '), episode ' + index + ' of ' + total + ' in the Godot 4 curriculum ladder.',
    '',
    '## Open it in Godot 4',
    '',
    '1. Unzip this folder.',
    '2. Open the free Godot 4 app from godotengine.org.',
    '3. Choose Import, pick the project.godot file inside this folder, then open the project.',
    '4. Press F5 to play the starting scene.',
    '',
    'The workshop page for this chapter is /' + ep.page + '.',
    'Every chapter follows the same five moves: See it (Stardust), Understand it (Lumo), Build it (Ember), Fix it (Pip), Own it (Echo).',
    '',
    '## What is inside',
    '',
    'The ZIP holds the exact project files and assets this chapter starts from. Godot rebuilds its own .godot cache the first time you open the project.',
    ''
  ].join('\n');
}

function crcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
}
const CRC = crcTable();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const u16 = (v) => Buffer.from([v & 0xFF, (v >> 8) & 0xFF]);
const u32 = (v) => Buffer.from([v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF]);

function makeZip(files) {
  const entries = files.map((f) => ({ name: f.name, data: Buffer.from(f.data), dir: false }));
  const dirs = new Set();
  for (const f of files) {
    const parts = f.name.split('/');
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/') + '/');
  }
  for (const d of dirs) entries.push({ name: d, data: Buffer.alloc(0), dir: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  const local = [];
  const central = [];
  let offset = 0;
  for (const file of entries) {
    const name = Buffer.from(file.name, 'utf8');
    const data = file.data;
    const crc = file.dir ? 0 : crc32(data);
    const external = file.dir ? 0x10 : 0;
    const lh = Buffer.concat([
      Buffer.from([0x50, 0x4B, 0x03, 0x04]), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)
    ]);
    local.push(lh, name, data);
    const cd = Buffer.concat([
      Buffer.from([0x50, 0x4B, 0x01, 0x02]), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0),
      u16(0), u32(external), u32(offset)
    ]);
    central.push(cd, name);
    offset += lh.length + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.concat([
    Buffer.from([0x50, 0x4B, 0x05, 0x06]), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(centralSize), u32(offset), u16(0)
  ]);
  return Buffer.concat([...local, ...central, eocd]);
}

function validateProject(ep, files) {
  const byName = new Map(files.map((f) => [f.name, f.data]));
  const problems = [];
  if (!byName.has('project.godot')) { problems.push('project.godot is not at the ZIP root'); return problems; }
  const project = byName.get('project.godot').toString('utf8');
  const main = project.match(/run\/main_scene="res:\/\/([^"]+)"/);
  if (!main) problems.push('project.godot has no run/main_scene');
  else if (!byName.has(main[1])) problems.push('main scene missing: ' + main[1]);
  for (const f of files) {
    if (!/\.(tscn|tres|gd|godot|cfg|import)$/.test(f.name)) continue;
    const text = f.data.toString('utf8');
    for (const m of text.matchAll(/res:\/\/([A-Za-z0-9_\-./]+)/g)) {
      const ref = m[1];
      if (ref.startsWith('.godot/')) continue;
      if (byName.has(ref)) continue;
      problems.push(f.name + ' references missing ' + ref);
    }
  }
  if (problems.length) return problems;
  return problems;
}

function buildEpisode(ep, index, total) {
  const srcDir = path.join(ROOT, ep.source);
  if (!fs.existsSync(srcDir)) throw new Error(ep.id + ': source folder missing: ' + ep.source);
  let files = walkSource(srcDir);
  files = files.filter((f) => f.name !== 'START_HERE.md');
  files.push({ name: 'START_HERE.md', data: Buffer.from(startHere(ep, index, total), 'utf8') });
  files.sort((a, b) => a.name.localeCompare(b.name));
  const problems = validateProject(ep, files);
  if (problems.length) throw new Error(ep.id + ': ' + problems.join('; '));
  return { files, buffer: makeZip(files) };
}

function main() {
  const check = process.argv.includes('--check');
  const { episodes } = loadLadder();
  const problems = [];
  let totalFiles = 0;
  let totalBytes = 0;
  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    let built;
    try { built = buildEpisode(ep, i + 1, episodes.length); }
    catch (err) { problems.push(err.message); continue; }
    totalFiles += built.files.length;
    totalBytes += built.buffer.length;
    const out = path.join(ROOT, ep.starter);
    if (built.buffer.slice(0, 4).toString('hex') !== '504b0304') { problems.push(ep.id + ': builder did not produce a ZIP'); continue; }
    if (check) {
      if (!fs.existsSync(out)) { problems.push(ep.id + ': starter ZIP missing (' + ep.starter + ')'); continue; }
      const have = fs.readFileSync(out);
      const same = have.length === built.buffer.length
        && crypto.createHash('sha256').update(have).digest('hex') === crypto.createHash('sha256').update(built.buffer).digest('hex');
      if (!same) problems.push(ep.id + ': starter ZIP is out of date');
    } else {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, built.buffer);
    }
  }
  if (problems.length) {
    console.error('  [FAIL] Godot chapter starters: ' + problems.join('; '));
    if (check) console.error('         run node scripts/build-godot-chapter-starters.js');
    process.exit(1);
  }
  if (check) {
    console.log('  [PASS] Godot chapter starters: ' + episodes.length + ' clean ZIPs match their sources (' + totalFiles + ' files)');
  } else {
    console.log('  [OK] wrote ' + episodes.length + ' Godot chapter starter ZIPs into downloads/godot-starters/ (' + totalFiles + ' files, ' + totalBytes + ' bytes)');
  }
}

if (require.main === module) main();
module.exports = { loadLadder, walkSource, makeZip, validateProject, buildEpisode };
