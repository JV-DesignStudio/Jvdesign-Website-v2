#!/usr/bin/env node
/* scripts/apply-godot-ladder.js (A3927)
 *
 * Stamps the Godot curriculum ladder onto every ladder episode page:
 *   - tier and episode position (Tier 1 of 3, episode 1 of 13),
 *   - links to all three tier tracks and the full ladder on engine-godot.html,
 *   - a collapsible list of every build in the ladder with the current page marked,
 *   - the chapter starter zip download (downloads/godot-starters/<id>-starter.zip).
 *
 * It also points the older series starter links on those pages at the clean
 * chapter starter zip, so a learner always downloads the archive this chapter
 * was built from.
 *
 * Idempotent: the block is wrapped in GCHAP markers and replaced on re-run.
 * Run: node scripts/apply-godot-ladder.js [--check] [--dry-run]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LADDER = path.join(ROOT, 'content', 'godot-ladder.json');
const CSS = '/assets/css/godot-ladder.css';
const START = '<!-- GCHAP:START -->';
const END = '<!-- GCHAP:END -->';

/* Older starter links on the episode pages. The category pages share one
   series zip; the ladder gives each chapter its own clean archive. */
const LEGACY_ZIPS = {
  space_invaders_tutorial: ['../space_invaders.zip', 'space_invaders.zip'],
  'jump-jump-mario-workshop': ['../jump-jump-platformer.zip', 'jump-jump-platformer.zip'],
  'barrel-blast-workshop': ['../barrel-blast.zip', 'barrel-blast.zip'],
  'godot-racing-workshop': ['../zoom-zoom-racing.zip', 'zoom-zoom-racing.zip'],
  'godot-racing-workshop-2': ['../zoom-zoom-racing.zip', 'zoom-zoom-racing.zip'],
  'nuclear-throne-guide': ['../bang-bang-shooter.zip', 'bang-bang-shooter.zip'],
  'fairy-survivors-guide': ['../fairy-survivors.zip', 'fairy-survivors.zip'],
  'pixel-quest-workshop': ['../pixel-quest.zip', 'pixel-quest.zip'],
  'godot-gatekeeper-3d-part1': ['/downloads/godot-gatekeeper-3d-part1-reference.zip', 'godot-gatekeeper-3d-part1-reference.zip'],
  'godot-gatekeeper-3d-part2': ['/downloads/godot-gatekeeper-3d-part2-reference.zip', 'godot-gatekeeper-3d-part2-reference.zip'],
  'night-watch-workshop': ['../night-watch.zip', 'night-watch.zip'],
  'night-watch-part2-workshop': ['../night-watch.zip', 'night-watch.zip'],
  'night-watch-part3-workshop': ['../night-watch.zip', 'night-watch.zip']
};

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function loadLadder() {
  const data = JSON.parse(fs.readFileSync(LADDER, 'utf8'));
  const episodes = [];
  data.tiers.forEach((tier) => {
    tier.episodes.forEach((ep) => episodes.push({ ...ep, tier: tier.id, tierMeta: tier }));
  });
  const byId = {};
  episodes.forEach((ep, i) => { byId[ep.id] = { ep, index: i + 1, total: episodes.length }; });
  return { data, episodes, byId };
}

function pageUrl(ep) { return '/' + ep.page; }
function starterUrl(ep) { return '/' + ep.starter; }
function starterName(ep) { return path.basename(ep.starter); }

function gchapBlock(ep, index, total, data) {
  const casts = (data.stages || []).map((s) => s.label + ' with ' + s.character);
  const tierLinks = data.tiers.map((tier) =>
    '      <a class="gchap-tier' + (tier.id === ep.tier ? ' is-current' : '') + '" href="/workshops/engine-godot.html#' + esc(tier.id) + '"'
    + (tier.id === ep.tier ? ' aria-current="true"' : '') + '>\n'
    + '        <strong>' + esc(tier.name) + '</strong>\n'
    + '        <span>' + esc(tier.title) + '</span>\n'
    + '      </a>'
  ).join('\n');
  const groups = data.tiers.map((tier) =>
    '        <div class="gchap-group">\n'
    + '          <p class="gchap-group-title">' + esc(tier.name) + ': ' + esc(tier.title) + '</p>\n'
    + '          <ol>\n'
    + tier.episodes.map((e) =>
      '            <li><a href="' + esc(pageUrl(e)) + '"' + (e.id === ep.id ? ' aria-current="page"' : '') + '>' + esc(e.title) + '</a></li>'
    ).join('\n')
    + '\n          </ol>\n        </div>'
  ).join('\n');

  return [
    START,
    '<section class="gchap" data-gchap-episode="' + esc(ep.id) + '" data-gchap-tier="' + esc(ep.tier) + '" aria-labelledby="gchap-title">',
    '  <div class="gchap-inner">',
    '    <p class="gchap-kicker">Godot 4 ladder / ' + esc(ep.tierMeta.name) + ' / episode ' + index + ' of ' + total + '</p>',
    '    <h2 class="gchap-title" id="gchap-title">' + esc(ep.title) + '</h2>',
    '    <p class="gchap-sub">Every chapter uses the same five moves: ' + esc(casts.join(', ')) + '.</p>',
    '    <div class="gchap-tiers" aria-label="Godot ladder tracks">',
    tierLinks,
    '    </div>',
    '    <details class="gchap-all">',
    '      <summary>All ' + total + ' builds in the Godot ladder</summary>',
    groups,
    '    </details>',
    '    <div class="gchap-actions">',
    '      <a class="gchap-download" href="' + esc(starterUrl(ep)) + '" download="' + esc(starterName(ep)) + '">Download this chapter starter (.zip)</a>',
    '      <a class="gchap-full" href="/workshops/engine-godot.html#godot-ladder">Open the full Godot ladder</a>',
    '    </div>',
    '  </div>',
    '</section>',
    END
  ].join('\n');
}

function stripBlock(html) {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start < 0 || end < start) return html;
  return (html.slice(0, start).replace(/\n+$/, '') + '\n\n' + html.slice(end + END.length).replace(/^\n+/, ''));
}

function ensureCss(html) {
  if (html.includes('href="' + CSS + '"')) return html;
  const at = html.indexOf('</head>');
  if (at < 0) return html;
  return html.slice(0, at) + '<link rel="stylesheet" href="' + CSS + '">\n' + html.slice(at);
}

function rewriteZips(html, ep) {
  const legacy = LEGACY_ZIPS[ep.id];
  if (!legacy) return html;
  const [oldHref, oldName] = legacy;
  const newHref = starterUrl(ep);
  const newName = starterName(ep);
  let next = html.split('href="' + oldHref + '"').join('href="' + newHref + '"');
  if (oldName !== newName) next = next.split(oldName).join(newName);
  return next;
}

function transform(html, info, data) {
  let next = stripBlock(html);
  next = rewriteZips(next, info.ep);
  next = ensureCss(next);
  const block = gchapBlock(info.ep, info.index, info.total, data);
  const releaseEnd = next.indexOf('<!-- WS-RELEASE:END -->');
  if (releaseEnd >= 0) {
    const cut = releaseEnd + '<!-- WS-RELEASE:END -->'.length;
    const after = next.slice(cut).replace(/^\n+/, '');
    return next.slice(0, cut) + '\n\n' + block + '\n\n' + after;
  }
  const at = next.indexOf('</main>');
  if (at < 0) throw new Error('no insert point for ' + info.ep.id);
  return next.slice(0, at) + block + '\n' + next.slice(at);
}

function main() {
  const check = process.argv.includes('--check');
  const dry = process.argv.includes('--dry-run');
  const { data, byId } = loadLadder();
  let changed = 0;
  let problems = 0;
  for (const id of Object.keys(byId)) {
    const info = byId[id];
    const file = path.join(ROOT, info.ep.page);
    if (!fs.existsSync(file)) { console.log('MISSING ' + info.ep.page); problems++; continue; }
    const before = fs.readFileSync(file, 'utf8');
    const after = transform(before, info, data);
    const ok = after.includes('data-gchap-episode="' + id + '"') && after.includes(starterUrl(info.ep)) && after.includes('href="' + CSS + '"');
    if (check) {
      if (!ok || before !== after) { console.log('NEEDS APPLY ' + id); problems++; }
    } else if (before !== after) {
      changed++;
      if (dry) console.log('WOULD UPDATE ' + id);
      else { fs.writeFileSync(file, after); console.log('UPDATED ' + id); }
    }
  }
  if (check) {
    console.log(problems ? 'FAIL apply-godot-ladder: ' + problems + ' page(s) need the ladder block' : 'PASS apply-godot-ladder: ' + Object.keys(byId).length + ' ladder episodes carry the ladder block');
  } else {
    console.log((dry ? 'DRY RUN: ' : '') + 'apply-godot-ladder: ' + changed + '/' + Object.keys(byId).length + ' page(s) updated');
  }
  if (problems) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { loadLadder, gchapBlock, transform, LEGACY_ZIPS };
