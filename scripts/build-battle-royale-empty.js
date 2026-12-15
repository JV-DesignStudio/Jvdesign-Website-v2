#!/usr/bin/env node
/* Build the TODO-guided empty Stormcrest Royale starter zip. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale-empty');
const ZIP = path.join(ROOT, 'battle-royale-empty-starter.zip');
const PREFIX = 'StormcrestRoyale/';
const JSZip = require(path.join(ROOT, 'assets', 'vendor', 'jszip', 'jszip.min.js'));
const EXCLUDE_DIRS = new Set(['.godot', 'build', 'node_modules']);
const EXCLUDE_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);
const FIXED_DATE = new Date('2026-01-01T00:00:00Z');
function walk(dir, rel, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (EXCLUDE_DIRS.has(entry.name)) continue; walk(path.join(dir, entry.name), rel ? rel + '/' + entry.name : entry.name, out); }
    else if (entry.isFile()) { if (EXCLUDE_FILES.has(entry.name)) continue; out.push(rel ? rel + '/' + entry.name : entry.name); }
  }
  return out;
}
async function build() {
  if (!fs.existsSync(path.join(SRC, 'project.godot'))) throw new Error('missing workshop-starters/stormcrest-royale-empty/project.godot');
  const files = walk(SRC, '', []).sort();
  const zip = new JSZip();
  for (const name of files) zip.file(PREFIX + name, fs.readFileSync(path.join(SRC, name)), { date: FIXED_DATE, unixPermissions: 0o644 });
  for (const entry of Object.values(zip.files)) if (entry.dir) entry.date = FIXED_DATE;
  return { files, buffer: await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 }, platform: 'UNIX', streamFiles: false }) };
}
(async () => {
  const check = process.argv.includes('--check');
  const { files, buffer } = await build();
  if (check) {
    if (!fs.existsSync(ZIP)) { console.error('  [FAIL] battle-royale-empty-starter.zip missing'); process.exit(1); }
    const same = crypto.createHash('sha256').update(fs.readFileSync(ZIP)).digest('hex') === crypto.createHash('sha256').update(buffer).digest('hex');
    if (!same) { console.error('  [FAIL] battle-royale-empty-starter.zip out of date'); process.exit(1); }
    console.log('  [PASS] empty starter zip matches source (' + buffer.length + ' bytes, ' + files.length + ' files)');
    return;
  }
  fs.writeFileSync(ZIP, buffer);
  console.log('  [OK] wrote battle-royale-empty-starter.zip (' + buffer.length + ' bytes, ' + files.length + ' files)');
})().catch((err) => { console.error(err.message); process.exit(1); });
