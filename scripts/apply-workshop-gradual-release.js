'use strict';
/**
 * apply-workshop-gradual-release.js (A2029)
 *
 * Stamps the five gradual-release moves into every published tutorial, right
 * after the outcome statement, so the workshop says how to move from copying a
 * result to owning it: See it, Understand it, Build it, Fix it, Own it.
 *
 * Safe to re-run: the block is wrapped in WS-RELEASE markers and replaced.
 *
 * Usage:
 *   node scripts/apply-workshop-gradual-release.js
 *   node scripts/apply-workshop-gradual-release.js --check
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'content', 'workshop-gradual-release.json');
const START = '<!-- WS-RELEASE:START -->';
const END = '<!-- WS-RELEASE:END -->';

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const STAGE_META = {
  see: { n: 1, label: 'See it', who: 'Pip' },
  understand: { n: 2, label: 'Understand it', who: 'Lumo' },
  build: { n: 3, label: 'Build it', who: 'Ember' },
  fix: { n: 4, label: 'Fix it', who: 'Echo' },
  own: { n: 5, label: 'Own it', who: 'Stardust' }
};

function stageItem(key, stage) {
  const meta = STAGE_META[key];
  const who = stage.character || meta.who;
  const link = stage.url
    ? ' <a href="' + esc(stage.url) + '">Open it</a>'
    : '';
  return [
    '      <li class="ws-release-stage" data-stage="' + key + '">',
    '        <strong>' + meta.n + '. ' + meta.label + ' <span>' + esc(who) + '</span></strong>',
    '        <span>' + esc(stage.text) + link + '</span>',
    '      </li>'
  ].join('\n');
}

function block(entry) {
  return [
    START,
    `<section class="ws-release" aria-labelledby="ws-release-title" data-workshop-release="${esc(entry.id)}">`,
    '  <div class="ws-release-inner">',
    '    <p class="ws-release-kicker">Stardust\'s five moves</p>',
    '    <h2 class="ws-release-title" id="ws-release-title">Don\'t just copy it. Own it.</h2>',
    '    <p class="ws-release-intro">Copying the finished code proves it runs. Explaining and changing it proves you understand it. Work through these five moves.</p>',
    '    <ol class="ws-release-stages">',
    stageItem('see', entry.stages.see),
    stageItem('understand', entry.stages.understand),
    stageItem('build', entry.stages.build),
    stageItem('fix', entry.stages.fix),
    stageItem('own', entry.stages.own),
    '    </ol>',
    '  </div>',
    '</section>',
    END
  ].join('\n');
}

function stripBlock(html) {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start < 0 || end < start) return html;
  const before = html.slice(0, start).replace(/\n+$/, '');
  const after = html.slice(end + END.length).replace(/^\n+/, '');
  return before + '\n\n' + after;
}

function insertAfterOutcome(html, want) {
  // The outcome panel is the preferred home, but outcome blocks are no longer
  // injected on every page. Fall back to the recovery block, then the
  // next-step block and finally the footer, so the five moves still land on
  // every published tutorial.
  for (const marker of ['<!-- WS-OUTCOME:END -->', '<!-- WS-STUCK:END -->']) {
    const at = html.indexOf(marker);
    if (at < 0) continue;
    const cut = at + marker.length;
    const after = html.slice(cut).replace(/^\n+/, '');
    return html.slice(0, cut) + '\n\n' + want + '\n\n' + after;
  }
  for (const marker of ['<!-- WS-NEXT:START -->', '<!-- BUILD:footer-content -->', '<footer', '</body>']) {
    const at = html.toLowerCase().indexOf(marker.toLowerCase());
    if (at < 0) continue;
    const before = html.slice(0, at).replace(/\n+$/, '');
    return before + '\n\n' + want + '\n\n' + html.slice(at);
  }
  return null;
}

function apply(options) {
  const check = !!(options && options.check);
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const updated = [];
  const clean = [];
  const stale = [];
  const failed = [];

  for (const entry of data.workshops) {
    const file = path.join(ROOT, entry.page);
    if (!fs.existsSync(file)) { failed.push(entry.id + ' (missing file)'); continue; }
    const original = fs.readFileSync(file, 'utf8');
    const stripped = stripBlock(original);
    const next = insertAfterOutcome(stripped, block(entry));

    if (!next) { failed.push(entry.id + ' (no outcome marker)'); continue; }
    if (next === original) { clean.push(entry.id); continue; }
    if (check) { stale.push(entry.id); continue; }
    fs.writeFileSync(file, next);
    updated.push(entry.id);
  }

  if (check) {
    console.log('Workshop release blocks: ' + clean.length + ' in sync, ' + stale.length + ' out of date');
    if (stale.length) console.error('Out of date (run without --check): ' + stale.join(', '));
    if (failed.length) console.error('Could not place: ' + failed.join(', '));
    if (stale.length || failed.length) process.exitCode = 1;
    return { clean, stale, failed };
  }

  console.log('Applied workshop release blocks: ' + updated.length + ' updated, ' + clean.length + ' already in sync');
  if (failed.length) {
    console.error('Could not place: ' + failed.join(', '));
    process.exitCode = 1;
  }
  return { updated, clean, failed };
}

if (require.main === module) apply({ check: process.argv.includes('--check') });
module.exports = { apply, block, stripBlock };
