#!/usr/bin/env node
/* scripts/apply-godot-companions.js (A3926)
 * Injects the shared zero-install Godot browser companions into Episode 1 of
 * every active Godot episode. Idempotent: re-running replaces the marked block
 * instead of duplicating it.
 *
 * Run: node scripts/apply-godot-companions.js [--check] [--dry-run]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CSS_HREF = '/assets/css/godot-companions.css';
const JS_SRC = '/assets/js/godot-companions.js';
const START = '<!-- GCOMP:START -->';
const END = '<!-- GCOMP:END -->';

const EPISODES = [
  'space_invaders_tutorial',
  'jump-jump-mario-workshop',
  'barrel-blast-workshop',
  'godot-racing-workshop',
  'godot-racing-workshop-2',
  'nuclear-throne-guide',
  'fairy-survivors-guide',
  'pixel-quest-workshop',
  'godot-gatekeeper-3d-part1',
  'godot-gatekeeper-3d-part2',
  'night-watch-workshop',
  'night-watch-part2-workshop',
  'night-watch-part3-workshop',
  'godot-autoclicker-workshop',
  'godot-creator-brief',
  'godot-gdscript-essentials',
  'godot-rally-workshop',
  'godot-world-workshop',
  'godot_tutorial',
  'traffic-dash-workshop',
  'stormcrest-royale-workshop'
];

const ANCHORS = [
  'id="step-1"',
  'data-step="0"',
  'id="steps-host"',
  'id="steps-container"',
  'id="steps-area"',
  'id="steps-list"',
  'id="stepsPanel"',
  'class="step-dots"'
];

function block(slug) {
  return `${START}\n<section class="gcomp" data-gcomp-episode="${slug}" aria-label="Godot browser companions"></section>\n${END}`;
}

function findInsertPoint(html) {
  let best = -1;
  for (const marker of ANCHORS) {
    const idx = html.indexOf(marker);
    if (idx >= 0 && (best < 0 || idx < best)) best = idx;
  }
  if (best >= 0) {
    const tagStart = html.lastIndexOf('<', best);
    if (tagStart >= 0 && best - tagStart < 400) return tagStart;
  }
  const headerEnd = html.indexOf('</header>');
  if (headerEnd >= 0) return headerEnd + '</header>'.length;
  const body = html.indexOf('<body');
  const bodyEnd = body >= 0 ? html.indexOf('>', body) + 1 : -1;
  return bodyEnd;
}

function transform(html, slug) {
  let next = html;
  const styleRe = /<link[^>]+href="\/assets\/css\/godot-companions\.css"[^>]*>\s*/;
  if (!styleRe.test(next)) {
    const at = next.indexOf('</head>');
    next = next.slice(0, at) + `<link rel="stylesheet" href="${CSS_HREF}">\n` + next.slice(at);
  }
  const scriptTag = `<script defer src="${JS_SRC}"></script>`;
  if (next.indexOf(JS_SRC) === -1) {
    const at = next.lastIndexOf('</body>');
    next = next.slice(0, at) + scriptTag + '\n' + next.slice(at);
  }
  if (next.includes(START) && next.includes(END)) {
    next = next.replace(new RegExp(START + '[\\s\\S]*?' + END), block(slug));
  } else {
    const at = findInsertPoint(next);
    if (at < 0) throw new Error('no insert point');
    next = next.slice(0, at) + block(slug) + '\n' + next.slice(at);
  }
  return next;
}

function main() {
  const check = process.argv.includes('--check');
  const dry = process.argv.includes('--dry-run');
  let changed = 0;
  let problems = 0;
  for (const slug of EPISODES) {
    const file = path.join(ROOT, 'workshops', slug + '.html');
    if (!fs.existsSync(file)) { console.log('MISSING ' + slug + '.html'); problems++; continue; }
    const before = fs.readFileSync(file, 'utf8');
    const after = transform(before, slug);
    const ok = after.includes(CSS_HREF) && after.includes(JS_SRC) && after.includes('data-gcomp-episode="' + slug + '"');
    if (check) {
      if (!ok || before !== after) { console.log('NEEDS APPLY ' + slug); problems++; }
    } else if (before !== after) {
      changed++;
      if (dry) console.log('WOULD UPDATE ' + slug);
      else { fs.writeFileSync(file, after); console.log('UPDATED ' + slug); }
    }
  }
  if (check) {
    console.log(problems ? `FAIL apply-godot-companions: ${problems} page(s) need the companion block` : `PASS apply-godot-companions: ${EPISODES.length} Godot episodes carry the browser companions`);
  } else {
    console.log((dry ? 'DRY RUN: ' : '') + `apply-godot-companions: ${changed}/${EPISODES.length} page(s) updated`);
  }
  if (problems) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { EPISODES, transform };
