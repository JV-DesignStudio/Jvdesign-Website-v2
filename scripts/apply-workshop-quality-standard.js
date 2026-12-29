#!/usr/bin/env node
/* scripts/apply-workshop-quality-standard.js (A3933)
 * Stamps the mandatory workshop quality standard into every active workshop
 * page from content/workshop-quality.json:
 *   - four parent evaluation badges (Reading Demand, Typing Requirements,
 *     Recommended Adult Support, Hardware/Platform Profile)
 *   - the high-visibility Chromebook-Friendly or Desktop Install Required badge
 *   - the five character stages: See it, Understand it, Build it, Fix it, Own it
 * Every block is wrapped in markers, so the script is idempotent.
 *
 * Run:   node scripts/apply-workshop-quality-standard.js
 * Check: node scripts/apply-workshop-quality-standard.js --check
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
const CSS_TAG = '<link rel="stylesheet" href="/assets/css/workshop-quality-standard.css">';

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureHeadCss(html) {
  const firstHeadEnd = html.toLowerCase().indexOf('</head>');
  if (firstHeadEnd < 0) return html;
  const head = html.slice(0, firstHeadEnd);
  if (head.includes(CSS_TAG)) {
    // Keep the real head link and strip any stray copy inside inline templates.
    const tail = html.slice(firstHeadEnd).split(CSS_TAG + '\n').join('').split(CSS_TAG).join('');
    return head + tail;
  }
  const cleaned = html.split(CSS_TAG + '\n').join('').split(CSS_TAG).join('');
  const i = cleaned.toLowerCase().indexOf('</head>');
  if (i < 0) return html;
  return cleaned.slice(0, i) + CSS_TAG + '\n' + cleaned.slice(i);
}

function qualityBlock(q) {
  const platformText = q.needs === 'install'
    ? 'Needs a free desktop app. Try the browser build or the Chromebook-friendly list if you cannot install it.'
    : 'Runs in the browser on a Chromebook, school laptop or home computer. No install needed to start.';
  const stages = q.stages.map((s, i) =>
    `        <li class="wqs-stage" data-stage="${esc(s.key)}"><strong>${i + 1}. ${esc(s.label)}</strong><span>${esc(s.character)}</span></li>`
  ).join('\n');
  return `<section class="wqs" id="workshop-quality-standard" data-workshop-quality="${esc(q.id)}" data-platform="${esc(q.platformKey)}" data-reading-demand="${esc(q.readingDemand)}" data-typing-requirements="${esc(q.typingRequirements)}" data-adult-support="${esc(q.adultSupport)}" data-hardware-platform="${esc(q.hardwareProfile)}" aria-label="Parent badges and five character stages">
  <div class="wqs-inner">
    <div class="wqs-head">
      <p class="wqs-kicker">Parent badges</p>
      <p class="wqs-platform wqs-platform--${esc(q.platformKey)}"><strong>${esc(q.platformBadge)}</strong><span>${esc(platformText)}</span></p>
    </div>
    <ul class="wqs-badges" aria-label="Four parent evaluation badges">
      <li class="wqs-badge wqs-badge--reading"><span class="wqs-badge-label">Reading Demand</span><span class="wqs-badge-value">${esc(q.readingDemand)}</span></li>
      <li class="wqs-badge wqs-badge--typing"><span class="wqs-badge-label">Typing Requirements</span><span class="wqs-badge-value">${esc(q.typingRequirements)}</span></li>
      <li class="wqs-badge wqs-badge--adult"><span class="wqs-badge-label">Recommended Adult Support</span><span class="wqs-badge-value">${esc(q.adultSupport)}</span></li>
      <li class="wqs-badge wqs-badge--platform"><span class="wqs-badge-label">Hardware/Platform Profile</span><span class="wqs-badge-value">${esc(q.hardwareProfile)}</span></li>
    </ul>
    <div class="wqs-stages">
      <p class="wqs-stages-title">The five character stages</p>
      <ol class="wqs-stage-list" aria-label="Five character stages">
${stages}
      </ol>
    </div>
    <p class="wqs-note">Free self-guided creative resource for parents and young builders. <a href="/parents.html">Read the parent guide</a> or <a href="/pages/workshop.html?works-here=1">find Chromebook-friendly workshops</a>.</p>
  </div>
</section>`;
}

function placeBlock(html, inner, insertIdx) {
  const start = '<!-- WQS:START -->';
  const end = '<!-- WQS:END -->';
  const s = html.indexOf(start);
  if (s >= 0) {
    const e = html.indexOf(end, s + start.length);
    if (e >= 0) return html.slice(0, s + start.length) + '\n' + inner + '\n' + html.slice(e);
  }
  if (insertIdx < 0) return html;
  const before = html.slice(0, insertIdx).replace(/\s+$/, '');
  const after = html.slice(insertIdx).replace(/^\s+/, '');
  return before + '\n\n' + start + '\n' + inner + '\n' + end + '\n\n' + after;
}

function findAnchor(html) {
  const outcome = html.indexOf('<!-- WS-OUTCOME:START -->');
  if (outcome >= 0) return outcome;
  const release = html.indexOf('<!-- WS-RELEASE:START -->');
  if (release >= 0) return release;
  const mainOpen = html.match(/<main\b[^>]*>/i);
  if (mainOpen) {
    const at = html.indexOf(mainOpen[0]) + mainOpen[0].length;
    return at;
  }
  const headerClose = html.indexOf('</header>');
  if (headerClose >= 0) return headerClose + '</header>'.length;
  const bodyOpen = html.match(/<body\b[^>]*>/i);
  if (bodyOpen) return html.indexOf(bodyOpen[0]) + bodyOpen[0].length;
  return -1;
}

function main() {
  const workshops = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshops.json'), 'utf8'));
  const qualities = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-quality.json'), 'utf8'));
  const byId = new Map(qualities.map((q) => [q.id, q]));

  const stale = [];
  let changed = 0;
  let missing = 0;
  let skipped = 0;
  for (const entry of workshops) {
    const q = byId.get(entry.id);
    const file = path.join(ROOT, String(entry.url || '').replace(/^\//, ''));
    if (!q || !fs.existsSync(file)) { missing++; continue; }
    const original = fs.readFileSync(file, 'utf8');
    let html = ensureHeadCss(original);
    html = placeBlock(html, qualityBlock(q), findAnchor(html));
    if (html === original) { skipped++; continue; }
    if (CHECK) { stale.push(path.relative(ROOT, file).split(path.sep).join('/')); continue; }
    fs.writeFileSync(file, html);
    changed++;
  }

  if (CHECK) {
    if (stale.length) {
      console.log('workshop-quality-standard: ' + stale.length + ' page(s) out of date: ' + stale.slice(0, 10).join(', '));
      process.exit(1);
    }
    console.log('PASS workshop-quality-standard: all ' + qualities.length + ' active workshop pages are in sync');
  } else {
    console.log('workshop-quality-standard: updated ' + changed + ' page(s), ' + skipped + ' already in sync' + (missing ? ', ' + missing + ' missing' : ''));
  }
}

main();
