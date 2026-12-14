#!/usr/bin/env node
/* Build the downloadable Who Goes There? 3D reference project ZIPs from the
   tracked project under workshop-starters/godot-gatekeeper/. The readable
   project is the source of truth, so the downloads stay in sync with review.

   Usage: node scripts/build-godot-gatekeeper-zip.js
          node scripts/build-godot-gatekeeper-zip.js --check
*/
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const JSZip = require(path.join(__dirname, '..', 'assets', 'vendor', 'jszip', 'jszip.min.js'));

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'godot-gatekeeper');
const PREFIX = 'WhoGoesThere/';
const FIXED_DATE = new Date('2026-01-01T00:00:00Z');
const OUTPUTS = [
  path.join(ROOT, 'downloads', 'godot-gatekeeper-3d-part1-reference.zip'),
  path.join(ROOT, 'downloads', 'godot-gatekeeper-3d-part2-reference.zip')
];

const EXCLUDE_DIRS = new Set(['.godot', 'build', 'node_modules']);
const EXCLUDE_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function walk(dir, rel, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(entry.name)) continue;
      walk(path.join(dir, entry.name), rel ? rel + '/' + entry.name : entry.name, out);
    } else if (entry.isFile()) {
      if (EXCLUDE_FILES.has(entry.name)) continue;
      out.push(rel ? rel + '/' + entry.name : entry.name);
    }
  }
  return out;
}

async function build() {
  if (!fs.existsSync(path.join(SRC, 'project.godot'))) {
    throw new Error('missing workshop-starters/godot-gatekeeper/project.godot');
  }
  const files = walk(SRC, '', []).sort();
  if (!files.includes('scenes/world.tscn')) throw new Error('missing scenes/world.tscn');
  const zip = new JSZip();
  for (const name of files) {
    const data = fs.readFileSync(path.join(SRC, name));
    zip.file(PREFIX + name, data, { date: FIXED_DATE, unixPermissions: 0o644 });
  }
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) entry.date = FIXED_DATE;
  }
  return {
    files,
    buffer: await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
      platform: 'UNIX',
      streamFiles: false
    })
  };
}

(async () => {
  const check = process.argv.includes('--check');
  const { files, buffer } = await build();
  if (buffer.slice(0, 4).toString('hex') !== '504b0304') throw new Error('JSZip did not produce a zip');

  if (check) {
    let bad = 0;
    for (const zipPath of OUTPUTS) {
      if (!fs.existsSync(zipPath)) {
        console.error('  [FAIL] ' + path.basename(zipPath) + ' missing; run node scripts/build-godot-gatekeeper-zip.js');
        bad++;
        continue;
      }
      const current = fs.readFileSync(zipPath);
      const same = current.length === buffer.length
        && crypto.createHash('sha256').update(current).digest('hex') === crypto.createHash('sha256').update(buffer).digest('hex');
      if (!same) {
        console.error('  [FAIL] ' + path.basename(zipPath) + ' is out of date; run node scripts/build-godot-gatekeeper-zip.js');
        bad++;
      }
    }
    if (bad) process.exit(1);
    console.log('  [PASS] gatekeeper reference ZIPs match workshop-starters/godot-gatekeeper/ (' + buffer.length + ' bytes, ' + files.length + ' files)');
    return;
  }

  for (const zipPath of OUTPUTS) {
    fs.mkdirSync(path.dirname(zipPath), { recursive: true });
    fs.writeFileSync(zipPath, buffer);
    console.log('  [OK] wrote ' + path.basename(zipPath) + ' (' + buffer.length + ' bytes, ' + files.length + ' files)');
  }
})().catch((err) => { console.error(err.message); process.exit(1); });
