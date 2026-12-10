#!/usr/bin/env node
/* Build the downloadable Low Poly Rally starter zip from the tracked project
   under workshop-starters/low-poly-rally/. The readable project is the source
   of truth, so this keeps the download in sync with what is reviewed.

   Usage: node scripts/build-low-poly-rally-zip.js
          node scripts/build-low-poly-rally-zip.js --check
          node scripts/build-low-poly-rally-zip.js --lab   (root-level zip for the Godot Lab)
          node scripts/build-low-poly-rally-zip.js --lab --check
*/
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'low-poly-rally');
const LAB = process.argv.includes('--lab');
const ZIP = LAB
  ? path.join(ROOT, 'workshops', 'godot-lab', 'projects', 'low-poly-rally.zip')
  : path.join(ROOT, 'low-poly-rally-starter.zip');
const PREFIX = LAB ? '' : 'LowPolyRally/';
const LABEL = path.basename(ZIP);
const JSZip = require(path.join(ROOT, 'assets', 'vendor', 'jszip', 'jszip.min.js'));

const EXCLUDE_DIRS = new Set(['.godot', 'build', '_map_backup_before_route_rework', 'node_modules']);
const EXCLUDE_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);
const FIXED_DATE = new Date('2026-01-01T00:00:00Z');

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
    throw new Error('missing workshop-starters/low-poly-rally/project.godot');
  }
  const files = walk(SRC, '', []).sort();
  const zip = new JSZip();
  for (const name of files) {
    const data = fs.readFileSync(path.join(SRC, name));
    zip.file(PREFIX + name, data, { date: FIXED_DATE, unixPermissions: 0o644 });
  }
  // JSZip auto-creates parent folder entries with the current time. Pin them
  // to the same fixed date so --check is reproducible across builds.
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) entry.date = FIXED_DATE;
  }
  return { files, buffer: await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
    platform: 'UNIX',
    streamFiles: false
  }) };
}

(async () => {
  const check = process.argv.includes('--check');
  const { files, buffer } = await build();
  if (buffer.slice(0, 4).toString('hex') !== '504b0304') throw new Error('JSZip did not produce a zip');

  if (check) {
    if (!fs.existsSync(ZIP)) {
      console.error('  [FAIL] ' + LABEL + ' missing; run node scripts/build-low-poly-rally-zip.js' + (LAB ? ' --lab' : ''));
      process.exit(1);
    }
    const current = fs.readFileSync(ZIP);
    const same = current.length === buffer.length
      && crypto.createHash('sha256').update(current).digest('hex') === crypto.createHash('sha256').update(buffer).digest('hex');
    if (!same) {
      console.error('  [FAIL] ' + LABEL + ' is out of date; run node scripts/build-low-poly-rally-zip.js' + (LAB ? ' --lab' : ''));
      process.exit(1);
    }
    console.log('  [PASS] ' + LABEL + ' matches workshop-starters/low-poly-rally/ (' + buffer.length + ' bytes, ' + files.length + ' files)');
    return;
  }

  fs.writeFileSync(ZIP, buffer);
  console.log('  [OK] wrote ' + LABEL + ' (' + buffer.length + ' bytes, ' + files.length + ' files)');
})().catch((err) => { console.error(err.message); process.exit(1); });
