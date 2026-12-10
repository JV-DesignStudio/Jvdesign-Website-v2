#!/usr/bin/env node
/**
 * build-workshop-downloads.js (A3387)
 *
 * Builds content/workshop-downloads.json: one record per workshop that already
 * ships a downloadable starter or reference package, so the shared workshop kit
 * can offer the same "Download" door the Low-Poly Rally page has on every
 * engine (Defold, GDevelop, JS, Python, C++, Java, Unity, Unreal, Roblox,
 * Scratch, PICO-8, GML, Blender, builders).
 *
 * It looks for a zip next to the repo root and under downloads/ using the
 * workshop id and the id without the trailing -workshop, then reads the zip's
 * central directory to tell a runnable project (code/scene files) from a notes
 * bundle (a README only). No dependencies.
 *
 * Run: node scripts/build-workshop-downloads.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'content', 'workshops.json');
const DOWNLOADS_DIR = path.join(ROOT, 'downloads');
const OUT = path.join(ROOT, 'content', 'workshop-downloads.json');
const CHECK = process.argv.includes('--check');

const NOTES_EXT = new Set(['.txt', '.md', '.markdown', '.rtf', '.pdf', '.doc', '.docx']);
// Real 3D model files are a genuine download, but they are a model, not code.
const MODEL_EXT = new Set(['.stl', '.glb', '.gltf', '.obj', '.3mf']);
// Standalone engine projects/source files are a project without unzipping.
const PROJECT_FILE_EXT = new Set(['.rbxlx', '.rbxl', '.rbxmx', '.sb3', '.p8', '.gd', '.lua', '.py', '.java', '.cpp', '.html', '.js', '.json']);

// Explicit pairs where the file name does not follow the id pattern.
const OVERRIDES = {
  'night-watch-workshop': 'night-watch.zip',
  'pixel-quest-workshop': 'pixel-quest.zip',
  'barrel-blast-workshop': 'barrel-blast.zip',
  'jump-jump-mario-workshop': 'jump-jump-platformer.zip',
  'space_invaders_tutorial': 'space_invaders.zip',
  'godot-racing-workshop': 'zoom-zoom-racing.zip',
  'fairy-survivors-guide': 'fairy-survivors.zip',
  // Tinkercad episodes have the real finished model on disk: ship that.
  'tinkercad-ep1-spinner': 'workshops/models/ep1-fidget-spinner.stl',
  'tinkercad-ep2-popit': 'workshops/models/ep2-popit.stl',
  'tinkercad-ep3-blocks': 'workshops/models/ep3-magnetic-blocks.stl',
  'tinkercad-ep4-pattern': 'workshops/models/ep4-heart-popit.stl',
  'tinkercad-ep5-phonestand': 'workshops/models/ep5-phone-stand.stl',
  'tinkercad-ep6-marblerun': 'workshops/models/ep6-marble-run.stl',
  'tinkercad-ep7-keychain': 'workshops/models/ep7-keychain.stl',
  'tinkercad-ep8-shapes': 'workshops/models/ep8-shape-set.stl',
  // Roblox workshops all start from the Studio baseplate: ship a real place.
  'roblox-adventure-workshop': 'downloads/roblox-adventure-workshop-starter.rbxlx',
  'roblox-battle-workshop': 'downloads/roblox-battle-workshop-starter.rbxlx',
  'roblox-corruption-obby-workshop': 'downloads/roblox-corruption-obby-workshop-starter.rbxlx',
  'roblox-creator-journey': 'downloads/roblox-creator-journey-starter.rbxlx',
  'roblox-horror-workshop': 'downloads/roblox-horror-workshop-starter.rbxlx',
  'roblox-obby-workshop': 'downloads/roblox-obby-workshop-starter.rbxlx',
  'roblox-pirate-workshop': 'downloads/roblox-pirate-workshop-starter.rbxlx',
  'roblox-simulator-workshop': 'downloads/roblox-simulator-workshop-starter.rbxlx',
  'roblox-tycoon-workshop': 'downloads/roblox-tycoon-workshop-starter.rbxlx',
  // GDevelop workshops get a real blank project JSON.
  'gdevelop-adventure-workshop': 'downloads/gdevelop-adventure-workshop-starter.json',
  'gdevelop-platformer-workshop': 'downloads/gdevelop-platformer-workshop-starter.json',
  'gdevelop-pointclick-workshop': 'downloads/gdevelop-pointclick-workshop-starter.json',
  'gdevelop-pong-workshop': 'downloads/gdevelop-pong-workshop-starter.json',
  'gdevelop-shooter-workshop': 'downloads/gdevelop-shooter-workshop-starter.json',
  'gdevelop-snake-workshop': 'downloads/gdevelop-snake-workshop-starter.json',
  // The fidget-toy workshop reuses the finished fidget spinner model.
  'my-first-3d-prints-fidget-toy': 'workshops/models/ep1-fidget-spinner.stl'
};

function zipEntries(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  const stop = Math.max(0, buf.length - 22 - 65536);
  for (let i = buf.length - 22; i >= stop; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return [];
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const names = [];
  for (let n = 0; n < count; n++) {
    if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) break;
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    names.push(buf.toString('utf8', off + 46, off + 46 + nameLen));
    off += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

function isCodeEntry(name) {
  if (name.endsWith('/')) return false;
  const base = path.basename(name).toLowerCase();
  if (base.startsWith('readme') || base === 'license' || base === 'license.txt') return false;
  const ext = path.extname(base);
  if (!NOTES_EXT.has(ext)) return true;
  // A .txt that holds engine source is code, not prose. The GameMaker reference
  // zips ship event scripts named like "obj_ball \u00b7 Step Event.txt", so treat
  // GameMaker resource names and the event separator as code.
  if (ext === '.txt' && (/^(obj|scr|rm|spr|par|snd|font|fnt|shd)_/.test(base) || base.indexOf(' \u00b7 ') >= 0)) return true;
  return false;
}

function isProjectPackage(names) {
  return names.some(isCodeEntry);
}


function candidates(id) {
  const base = id.replace(/-workshop$/, '');
  const starters = [];
  const fallbacks = [];
  [id, base].forEach((b) => {
    // A real starter package beats a README-only reference, so try these first.
    starters.push(b + '-starter.zip');
    starters.push('downloads/' + b + '-starter.zip');
    starters.push(b + '-starter.sb3');
    starters.push('downloads/' + b + '-starter.sb3');
    fallbacks.push(b + '.zip');
    fallbacks.push('downloads/' + b + '-reference.zip');
  });
  return starters.concat(fallbacks);
}

function resolveDownload(id) {
  const list = OVERRIDES[id] ? [OVERRIDES[id]].concat(candidates(id)) : candidates(id);
  for (const rel of list) {
    if (fs.existsSync(path.join(ROOT, rel))) return rel;
  }
  return null;
}

function build() {
  const workshops = JSON.parse(fs.readFileSync(WORKSHOPS, 'utf8'));
  const seen = new Set();
  const downloads = [];
  for (const w of workshops) {
    const id = w && w.id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const rel = resolveDownload(id);
    if (!rel) continue;
    const file = path.join(ROOT, rel);
    const ext = path.extname(rel).toLowerCase();
    let kind;
    if (MODEL_EXT.has(ext)) kind = 'model';
    else if (PROJECT_FILE_EXT.has(ext)) kind = 'project';
    else kind = isProjectPackage(zipEntries(file)) ? 'project' : 'notes';
    const filename = path.basename(rel);
    const label = kind === 'project' ? 'Download project' : (kind === 'model' ? 'Download model' : 'Download guide');
    downloads.push({
      id,
      page: w.url,
      url: '/' + rel.replace(/\\/g, '/'),
      filename,
      kind,
      label
    });
  }
  downloads.sort((a, b) => a.id.localeCompare(b.id));
  return {
    generatedBy: 'scripts/build-workshop-downloads.js',
    counts: {
      workshops: workshops.length,
      downloads: downloads.length,
      projects: downloads.filter((d) => d.kind === 'project').length,
      models: downloads.filter((d) => d.kind === 'model').length,
      notes: downloads.filter((d) => d.kind === 'notes').length
    },
    downloads
  };
}

function main() {
  const data = build();
  const json = JSON.stringify(data, null, 2) + '\n';
  let have = '';
  try { have = fs.readFileSync(OUT, 'utf8'); } catch {}
  if (CHECK) {
    if (have !== json) {
      console.log('  [FAIL] workshop downloads drift: run node scripts/build-workshop-downloads.js');
      process.exit(1);
    }
    console.log('  [PASS] workshop downloads in sync (' + data.counts.downloads + ' packages)');
    return;
  }
  if (have !== json) fs.writeFileSync(OUT, json);
  console.log((have === json ? '  [PASS] workshop downloads already in sync' : '  [OK] wrote workshop downloads') +
    ' (' + data.counts.downloads + ' packages: ' + data.counts.projects + ' projects, ' + data.counts.models + ' models, ' + data.counts.notes + ' guides)');
}

if (require.main === module) main();
module.exports = { build };
