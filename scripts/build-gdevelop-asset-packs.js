#!/usr/bin/env node
/* scripts/build-gdevelop-asset-packs.js (A3930)
 * Builds one deterministic starter asset pack per GDevelop workshop:
 * the openable starter project JSON, simple SVG sprites and a short
 * event-sheet / Godot 4 bridge sheet. Every pack is a one-click download
 * linked from its workshop page.
 *
 * Usage: node scripts/build-gdevelop-asset-packs.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { makeZip } = require('./build-godot-chapter-starters');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, 'downloads');
const BRIDGE = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'gdevelop-bridge.json'), 'utf8'));
const CHECK = process.argv.includes('--check');

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function svgFor(asset) {
  const fill = esc(asset.color || '#00bfa5');
  const label = esc(asset.label || asset.file);
  let shape = '';
  switch (asset.shape) {
    case 'paddle': shape = '<rect x="26" y="8" width="12" height="48" rx="5" fill="' + fill + '"/>'; break;
    case 'circle': shape = '<circle cx="32" cy="32" r="18" fill="' + fill + '"/>'; break;
    case 'line': shape = '<line x1="8" y1="32" x2="56" y2="32" stroke="' + fill + '" stroke-width="6" stroke-linecap="round"/>'; break;
    case 'square': shape = '<rect x="12" y="12" width="40" height="40" rx="6" fill="' + fill + '"/>'; break;
    case 'rounded': shape = '<rect x="10" y="10" width="44" height="44" rx="14" fill="' + fill + '"/>'; break;
    case 'tri': shape = '<polygon points="32,8 56,54 8,54" fill="' + fill + '"/>'; break;
    case 'ring': shape = '<circle cx="32" cy="32" r="16" fill="none" stroke="' + fill + '" stroke-width="7"/>'; break;
    default: shape = '<rect x="14" y="14" width="36" height="36" rx="8" fill="' + fill + '"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="' + label + '">' +
    '<title>' + label + '</title>' + shape + '</svg>\n';
}

function readmeFor(id, lesson) {
  const spriteList = (lesson.assets || []).map(function (a) {
    return '- sprites/' + a.file + ' : ' + a.label + ' (starter shape, swap in your own art)';
  }).join('\n');
  return [
    '#' + ' ' + lesson.packName,
    '',
    'A one-click starter asset pack from JVDesignStudio for the ' + lesson.label + ' workshop.',
    '',
    '## Inside this pack',
    '',
    '- ' + id + '-starter.json : open this file in GDevelop\'s free browser editor (editor.gdevelop.io).',
    '- sprites/*.svg : starter shapes you can import, trace or replace with your own sprites.',
    '- BRIDGE.md : the same event sheet shown side by side with Godot 4 code.',
    spriteList,
    '',
    '## Try it in three steps',
    '',
    '1. Unzip this folder.',
    '2. Open editor.gdevelop.io in your browser, choose Open and pick ' + id + '-starter.json.',
    '3. Follow the workshop steps: https://jvdesignstudio.co.uk/workshops/' + id + '.html',
    '',
    '## Where next',
    '',
    'GDevelop is the visual no-code bridge to Godot 4. When you are ready to type code, open the Godot hub:',
    'https://jvdesignstudio.co.uk/workshops/engine-godot.html',
    ''
  ].join('\n');
}

function bridgeFor(lesson) {
  const rows = lesson.rows.map(function (row) {
    return '| ' + String(row.when).replace(/\|/g, '\\|') + ' | ' + row.then.join('<br>').replace(/\|/g, '\\|') + ' |';
  }).join('\n');
  return [
    '# ' + lesson.label + ': GDevelop event sheet and Godot 4',
    '',
    'Event: ' + lesson.eventName,
    '',
    '## GDevelop event sheet',
    '',
    '| When (condition) | Then (action) |',
    '| --- | --- |',
    rows,
    '',
    '## Same idea in Godot 4',
    '',
    '```gdscript',
    lesson.godot,
    '```',
    ''
  ].join('\n');
}

function buildPack(id, lesson) {
  const starterPath = path.join(OUTDIR, id + '-starter.json');
  if (!fs.existsSync(starterPath)) throw new Error('missing starter project: ' + path.basename(starterPath));
  const files = [
    { name: id + '-starter.json', data: Buffer.from(fs.readFileSync(starterPath, 'utf8'), 'utf8') },
    { name: 'README.txt', data: Buffer.from(readmeFor(id, lesson), 'utf8') },
    { name: 'BRIDGE.md', data: Buffer.from(bridgeFor(lesson), 'utf8') }
  ];
  for (const asset of lesson.assets || []) {
    files.push({ name: 'sprites/' + asset.file, data: Buffer.from(svgFor(asset), 'utf8') });
  }
  files.sort(function (a, b) { return a.name.localeCompare(b.name); });
  return makeZip(files);
}

function main() {
  const lessons = BRIDGE.lessons || {};
  const ids = Object.keys(lessons);
  const problems = [];
  let written = 0;
  for (const id of ids) {
    const lesson = lessons[id];
    let buffer;
    try { buffer = buildPack(id, lesson); }
    catch (err) { problems.push(id + ': ' + err.message); continue; }
    const out = path.join(OUTDIR, id + '-asset-pack.zip');
    if (CHECK) {
      if (!fs.existsSync(out)) { problems.push(id + '-asset-pack.zip is missing'); continue; }
      const have = fs.readFileSync(out);
      if (have.length !== buffer.length || Buffer.compare(have, buffer) !== 0) problems.push(id + '-asset-pack.zip is out of date');
    } else {
      fs.writeFileSync(out, buffer);
      written++;
    }
  }
  if (problems.length) {
    console.error('  [FAIL] GDevelop asset packs: ' + problems.join('; '));
    if (CHECK) console.error('         run node scripts/build-gdevelop-asset-packs.js');
    process.exit(1);
  }
  if (CHECK) {
    console.log('  [PASS] GDevelop asset packs in sync (' + ids.length + ' packs)');
  } else {
    console.log('  [OK] wrote ' + written + ' GDevelop asset packs (' + ids.length + ' lessons)');
  }
}

if (require.main === module) main();
module.exports = { buildPack, svgFor, readmeFor, bridgeFor };
