#!/usr/bin/env node
/* scripts/build-replacement-starters.js (A3929)
 * Builds the two playable Godot 4 starter kits that replace the retired
 * Castle Siege and Hellfire Descent blueprints:
 *   - castle-siege-wave-defence-starter.zip (from the Tower Defence project)
 *   - hellfire-descent-arpg-starter.zip (from the Pixel Quest top-down project)
 * Both are clean deterministic ZIPs with project.godot at the root, no .godot
 * cache and a chapter START_HERE.md. The builder verifies the main scene and
 * every res:// reference before writing.
 *
 * Usage: node scripts/build-replacement-starters.js [--check]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const JSZip = require(path.join(__dirname, '..', 'assets', 'vendor', 'jszip', 'jszip.min.js'));
const { makeZip, walkSource, validateProject } = require('./build-godot-chapter-starters');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', 'godot-starters');

const KITS = [
  {
    id: 'castle-siege-wave-defence-starter',
    title: 'Castle Siege: Godot 4 Wave-Defence Starter Kit',
    source: 'zip:tower_defence.zip',
    gdd: 'castle',
    brief: 'A complete Godot 4 tower defence with path-following enemies, tower placement, gold and waves. Open it in Godot 4, play it, then plan your own castle defence with the Castle Siege GDD Builder template.'
  },
  {
    id: 'hellfire-descent-arpg-starter',
    title: 'Hellfire Descent: Godot 4 ARPG Starter Kit',
    source: 'dir:PixelQuest',
    gdd: 'hellfire',
    brief: 'A top-down action starter with a hero, slimes, a key, a locked door and an exit. Use it as the base for a Hellfire Descent style action RPG and plan the story in the Hellfire Descent GDD Builder template.'
  }
];

function startHere(kit) {
  return [
    '# ' + kit.title,
    '',
    kit.brief,
    '',
    '## Open it in Godot 4',
    '',
    '1. Unzip this folder.',
    '2. Open the free Godot 4 app from godotengine.org.',
    '3. Choose Import, pick the project.godot file inside this folder, then open the project.',
    '4. Press F5 to play the starting scene.',
    '',
    'The GDD Builder template for this project is /tools/gdd-builder.html?template=' + kit.gdd + '.',
    'Every workshop follows the same five moves: See it (Stardust), Understand it (Lumo), Build it (Ember), Fix it (Pip), Own it (Echo).',
    ''
  ].join('\n');
}

function cleanName(name) {
  return name.replace(/\\/g, '/').replace(/^\/+/, '');
}

async function readZipSource(rel) {
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(ROOT, rel)));
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  const normal = names.map((n) => ({ raw: n, name: cleanName(n) }));
  const proj = normal.find((n) => n.name === 'project.godot' || n.name.endsWith('/project.godot'));
  if (!proj) throw new Error(rel + ': no project.godot in source zip');
  const prefix = proj.name.slice(0, proj.name.length - 'project.godot'.length);
  const out = [];
  for (const item of normal) {
    if (!item.name.startsWith(prefix)) continue;
    const name = item.name.slice(prefix.length);
    if (!name) continue;
    if (/(^|\/)(\.godot|\.git|node_modules|__MACOSX)(\/|$)/.test(name)) continue;
    if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(name)) continue;
    out.push({ name, data: Buffer.from(await zip.file(item.raw).async('uint8array')) });
  }
  return out;
}

async function buildKit(kit) {
  let files;
  if (kit.source.startsWith('zip:')) files = await readZipSource(kit.source.slice(4));
  else if (kit.source.startsWith('dir:')) files = walkSource(path.join(ROOT, kit.source.slice(4)));
  else throw new Error(kit.id + ': unknown source');
  files = files.filter((f) => f.name !== 'START_HERE.md' && f.name !== 'README.md');
  files.push({ name: 'START_HERE.md', data: Buffer.from(startHere(kit), 'utf8') });
  files.sort((a, b) => a.name.localeCompare(b.name));
  const problems = validateProject(kit, files);
  if (problems.length) throw new Error(kit.id + ': ' + problems.join('; '));
  return { files, buffer: makeZip(files) };
}

async function main() {
  const check = process.argv.includes('--check');
  const problems = [];
  let totalFiles = 0;
  for (const kit of KITS) {
    let built;
    try { built = await buildKit(kit); }
    catch (err) { problems.push(err.message); continue; }
    totalFiles += built.files.length;
    const out = path.join(OUT_DIR, kit.id + '.zip');
    if (check) {
      if (!fs.existsSync(out)) { problems.push(kit.id + '.zip is missing'); continue; }
      const have = fs.readFileSync(out);
      const same = have.length === built.buffer.length
        && crypto.createHash('sha256').update(have).digest('hex') === crypto.createHash('sha256').update(built.buffer).digest('hex');
      if (!same) problems.push(kit.id + '.zip is out of date');
    } else {
      fs.mkdirSync(OUT_DIR, { recursive: true });
      fs.writeFileSync(out, built.buffer);
    }
  }
  if (problems.length) {
    console.error('  [FAIL] replacement starters: ' + problems.join('; '));
    if (check) console.error('         run node scripts/build-replacement-starters.js');
    process.exit(1);
  }
  console.log(check
    ? '  [PASS] replacement starters: ' + KITS.length + ' Godot starter kits match their sources (' + totalFiles + ' files)'
    : '  [OK] wrote ' + KITS.length + ' replacement Godot starter kits (' + totalFiles + ' files)');
}

if (require.main === module) main().catch((err) => { console.error(err.message); process.exit(1); });
module.exports = { KITS, buildKit };
