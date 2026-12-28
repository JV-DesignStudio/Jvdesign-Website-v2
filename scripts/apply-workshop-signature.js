#!/usr/bin/env node
/* scripts/apply-workshop-signature.js (A3934)
 * Stamps the five signature studio touches from content/workshop-signature.json
 * into each listed workshop page:
 *   1. Family Fridge finish card (WSX-FINISH)
 *   2. Grown-Up's 2-Minute Brief, collapsible (WSX-GROWNUP)
 *   3. See It in the Wild cross-links (WSX-SEEWILD)
 *   4. Pack for the Road zip download (WSX-ROADZIP)
 *   5. Break It on Purpose micro-box before the Pip stage (WSX-BREAKIT)
 * Every block is wrapped in markers, so the script is idempotent.
 *
 * Run:   node scripts/apply-workshop-signature.js
 * Check: node scripts/apply-workshop-signature.js --check
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'content', 'workshop-signature.json');
const CHECK = process.argv.includes('--check');
const DRY = process.argv.includes('--dry-run');
const CSS_TAG = '<link rel="stylesheet" href="/assets/css/workshop-signature.css">';
const JS_TAG = '<script defer src="/assets/js/workshop-signature.js"></script>';
const NAMES = ['GROWNUP', 'SEEWILD', 'ROADZIP', 'BREAKIT', 'FINISH'];

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\u00b7/g, '&middot;');
}

function escAttr(value) {
  return esc(value).replace(/'/g, '&#39;');
}

function mark(name, inner) {
  return `<!-- WSX-${name}:START -->\n${inner}\n<!-- WSX-${name}:END -->`;
}

function grownUpBlock(entry) {
  const g = entry.grownUpBrief;
  const points = g.points.map((p) => `      <li>${esc(p)}</li>`).join('\n');
  const lingo = (g.lingo || []).map((l) =>
    `      <div><dt>${esc(l.term)}</dt><dd>${esc(l.meaning)}</dd></div>`
  ).join('\n');
  const lines = [
    `<details class="wsx wsx-grownup" data-wsx-grownup="${escAttr(entry.id)}">`,
    '  <summary>',
    `    <span class="wsx-grownup-kicker">${esc(g.kicker || 'For grown-ups')}</span>`,
    `    <span class="wsx-grownup-title">${esc(g.title)}</span>`,
    `    <span class="wsx-grownup-tag">${esc(g.tag || '')}</span>`,
    '  </summary>',
    '  <div class="wsx-grownup-body">',
    `    <p class="wsx-grownup-lead">${esc(g.lead)}</p>`,
    '    <ul class="wsx-grownup-points">',
    points,
    '    </ul>',
    '    <dl class="wsx-grownup-lingo">',
    lingo,
    '    </dl>',
    `    <p class="wsx-grownup-help"><strong>How you can help:</strong> ${esc(g.help)}</p>`,
    '  </div>',
    '</details>'
  ];
  return mark('GROWNUP', lines.join('\n'));
}

function seeWildBlock(entry) {
  const s = entry.seeInTheWild;
  const links = s.links.map((link) =>
    `      <li class="wsx-wild-item"><a class="wsx-wild-link" href="${escAttr(link.url)}"><span class="wsx-wild-kind">${esc(link.kind)}</span><strong>${esc(link.title)}</strong><span>${esc(link.note)}</span></a></li>`
  ).join('\n');
  const lines = [
    `<section class="wsx wsx-wild" data-wsx-see-wild="${escAttr(entry.id)}" aria-labelledby="wsx-wild-title-${escAttr(entry.id)}">`,
    '  <div class="wsx-inner">',
    `    <p class="wsx-kicker">${esc(s.kicker || "Pip's See It in the Wild")}</p>`,
    `    <h2 class="wsx-title" id="wsx-wild-title-${escAttr(entry.id)}">${esc(s.title)}</h2>`,
    `    <p class="wsx-lead">${esc(s.lead)}</p>`,
    '    <ul class="wsx-wild-list">',
    links,
    '    </ul>',
    '  </div>',
    '</section>'
  ];
  return mark('SEEWILD', lines.join('\n'));
}

function roadZipBlock(entry) {
  const r = entry.roadPack;
  const inside = [
    'START-HERE.html with the step plan, five moves, grown-up brief and break-it challenge',
    'README.txt'
  ].concat((r.includes || []).map((inc) => `${inc.as}: ${inc.label}`));
  const items = inside.map((line) => `      <li>${esc(line)}</li>`).join('\n');
  const lines = [
    `<section class="wsx wsx-road" data-wsx-road-zip="${escAttr(entry.id)}" aria-labelledby="wsx-road-title-${escAttr(entry.id)}">`,
    '  <div class="wsx-inner">',
    '    <p class="wsx-kicker">Pack for the Road</p>',
    `    <h2 class="wsx-title" id="wsx-road-title-${escAttr(entry.id)}">Take ${esc(entry.title)} offline</h2>`,
    `    <p class="wsx-lead">${esc(r.lead)}</p>`,
    `    <a class="wsx-road-btn" href="${escAttr(r.url)}" download="${escAttr(r.filename)}">Download the Pack for the Road (.zip)</a>`,
    '    <ul class="wsx-road-list">',
    items,
    '    </ul>',
    `    <p class="wsx-road-note">${esc(r.note)}</p>`,
    '  </div>',
    '</section>'
  ];
  return mark('ROADZIP', lines.join('\n'));
}

function breakItBlock(entry) {
  const b = entry.breakIt;
  const steps = b.tryIt.map((step) => `      <li>${esc(step)}</li>`).join('\n');
  const lines = [
    `<details class="wsx wsx-breakit" data-wsx-break-it="${escAttr(entry.id)}" aria-labelledby="wsx-break-title-${escAttr(entry.id)}">`,
    '  <summary>',
    `    <span class="wsx-break-kicker">${esc(b.kicker || "Pip's quick experiment before you copy it")}</span>`,
    `    <span class="wsx-break-title" id="wsx-break-title-${escAttr(entry.id)}">${esc(b.title)}</span>`,
    `    <span class="wsx-break-char">${esc(b.character || 'Pip')}</span>`,
    '  </summary>',
    '  <div class="wsx-break-body">',
    `    <p>${esc(b.prompt)}</p>`,
    '    <ol class="wsx-break-steps">',
    steps,
    '    </ol>',
    `    <p class="wsx-break-what"><strong>What happens:</strong> ${esc(b.whatHappens)}</p>`,
    `    <p class="wsx-break-reset">${esc(b.reset)}</p>`,
    '  </div>',
    '</details>'
  ];
  return mark('BREAKIT', lines.join('\n'));
}

function finishCardBlock(entry) {
  const id = escAttr(entry.id);
  const lines = [
    `<section class="wsx wsx-card" data-wsx-finish-card="${id}" data-wsx-workshop="${escAttr(entry.title)}" data-wsx-title="${escAttr(entry.title)}" data-wsx-character="${escAttr(entry.stageCharacter || 'Stardust')}" data-wsx-stage="${escAttr(entry.stageLabel || 'Own it')}" aria-labelledby="wsx-finish-title-${id}">`,
    '  <div class="wsx-inner">',
    `    <p class="wsx-kicker">${esc(entry.stageCharacter || 'Stardust')}'s Family Fridge finish card</p>`,
    `    <h2 class="wsx-title" id="wsx-finish-title-${id}">Put your finish on the fridge</h2>`,
    '    <p class="wsx-lead">Make a printable card with your project name, today\'s date and your stage character. It is drawn on this device: no account, no upload, no internet needed.</p>',
    `    <label class="wsx-label" for="wsx-project-${id}">Project name</label>`,
    `    <input class="wsx-input" id="wsx-project-${id}" type="text" maxlength="60" value="${escAttr(entry.title)}" data-wsx-project autocomplete="off">`,
    '    <div class="wsx-card-preview" data-wsx-preview aria-hidden="true"></div>',
    '    <div class="wsx-card-actions">',
    '      <button type="button" class="wsx-btn" data-wsx-download="png">Download PNG</button>',
    '      <button type="button" class="wsx-btn wsx-btn--ghost" data-wsx-download="svg">Download SVG</button>',
    '      <button type="button" class="wsx-btn wsx-btn--ghost" data-wsx-print>Print card</button>',
    '    </div>',
    '    <p class="wsx-card-status" data-wsx-status aria-live="polite">Drawn on this device. No account, no upload, no internet needed.</p>',
    '  </div>',
    '</section>'
  ];
  return mark('FINISH', lines.join('\n'));
}

function stripBlock(html, name) {
  const start = `<!-- WSX-${name}:START -->`;
  const end = `<!-- WSX-${name}:END -->`;
  let idx = html.indexOf(start);
  while (idx >= 0) {
    const endIdx = html.indexOf(end, idx + start.length);
    if (endIdx < 0) break;
    const before = html.slice(0, idx);
    let after = html.slice(endIdx + end.length);
    if (after.startsWith('\r\n')) after = after.slice(2);
    else if (after.startsWith('\n')) after = after.slice(1);
    html = before + after;
    idx = html.indexOf(start);
  }
  return html;
}

function insertAfter(html, anchor, block) {
  const at = html.indexOf(anchor);
  if (at < 0) return null;
  const pos = at + anchor.length;
  const before = html.slice(0, pos);
  const after = html.slice(pos);
  return before + '\n' + block + (after.startsWith('\n') ? '' : '\n') + after;
}

function insertBefore(html, anchor, block) {
  const at = html.indexOf(anchor);
  if (at < 0) return null;
  return html.slice(0, at) + block + '\n' + html.slice(at);
}

function insertAfterRegex(html, re, block) {
  const m = re.exec(html);
  if (!m) return null;
  const pos = m.index + m[0].length;
  const before = html.slice(0, pos);
  const after = html.slice(pos);
  return before + '\n' + block + (after.startsWith('\n') ? '' : '\n') + after;
}

function firstResult(attempts) {
  for (const attempt of attempts) {
    const result = attempt();
    if (result != null) return result;
  }
  return null;
}

function findPipStageAnchor(html) {
  const marker = '<!-- WS-RELEASE:START -->';
  if (html.includes(marker)) return marker;
  const idx = html.indexOf('data-stage="see"');
  if (idx < 0) return null;
  const sectionStart = html.lastIndexOf('<section', idx);
  if (sectionStart >= 0) return html.slice(sectionStart, html.indexOf('>', sectionStart) + 1);
  return null;
}

function ensureHeadCss(html) {
  if (html.includes('href="/assets/css/workshop-signature.css"')) return html;
  const at = html.lastIndexOf('</head>');
  if (at < 0) return html;
  return html.slice(0, at) + CSS_TAG + '\n' + html.slice(at);
}

function ensureScript(html) {
  if (html.includes('src="/assets/js/workshop-signature.js"')) return html;
  const at = html.lastIndexOf('</body>');
  if (at < 0) return html;
  return html.slice(0, at) + JS_TAG + '\n' + html.slice(at);
}

function validateEntry(entry) {
  const problems = [];
  if (!entry.id) problems.push('missing id');
  if (!entry.title) problems.push('missing title');
  if (!entry.grownUpBrief || !entry.grownUpBrief.lead || !Array.isArray(entry.grownUpBrief.points)) problems.push('grownUpBrief needs lead + points');
  if (!entry.seeInTheWild || !Array.isArray(entry.seeInTheWild.links) || entry.seeInTheWild.links.length < 2) problems.push('seeInTheWild needs at least two links');
  if (!entry.roadPack || !entry.roadPack.url || !entry.roadPack.filename) problems.push('roadPack needs url + filename');
  if (!entry.breakIt || !entry.breakIt.prompt || !Array.isArray(entry.breakIt.tryIt)) problems.push('breakIt needs prompt + tryIt');
  (entry.seeInTheWild && entry.seeInTheWild.links || []).forEach((link) => {
    const clean = String(link.url || '').split(/[?#]/)[0].replace(/^\//, '');
    if (!clean || !fs.existsSync(path.join(ROOT, clean))) problems.push('seeInTheWild link missing on disk: ' + link.url);
  });
  return problems;
}

function transformPage(html, entry) {
  const blocks = {
    GROWNUP: grownUpBlock(entry),
    SEEWILD: seeWildBlock(entry),
    ROADZIP: roadZipBlock(entry),
    BREAKIT: breakItBlock(entry),
    FINISH: finishCardBlock(entry)
  };

  let next = html;
  for (const name of NAMES) next = stripBlock(next, name);

  next = firstResult([
    () => insertBefore(next, '<!-- WQS:START -->', blocks.GROWNUP),
    () => insertBefore(next, '<!-- WS-OUTCOME:START -->', blocks.GROWNUP),
    () => insertAfter(next, '</header>', blocks.GROWNUP),
    () => insertBefore(next, '<main', blocks.GROWNUP)
  ]);
  if (next == null) throw new Error(entry.id + ': no anchor for the grown-up brief');

  next = firstResult([
    () => insertAfter(next, '<!-- WSX-GROWNUP:END -->', blocks.SEEWILD),
    () => insertAfter(next, '<!-- WS-OUTCOME:END -->', blocks.SEEWILD),
    () => insertAfter(next, '</header>', blocks.SEEWILD)
  ]);
  if (next == null) throw new Error(entry.id + ': no anchor for See It in the Wild');

  next = firstResult([
    () => insertAfter(next, '<!-- WSX-SEEWILD:END -->', blocks.ROADZIP),
    () => insertAfter(next, '<!-- WSX-GROWNUP:END -->', blocks.ROADZIP),
    () => insertAfter(next, '<!-- WS-OUTCOME:END -->', blocks.ROADZIP)
  ]);
  if (next == null) throw new Error(entry.id + ': no anchor for the Pack for the Road');

  next = firstResult([
    () => { const a = findPipStageAnchor(next); return a == null ? null : insertBefore(next, a, blocks.BREAKIT); },
    () => insertBefore(next, '<main', blocks.BREAKIT)
  ]);
  if (next == null) throw new Error(entry.id + ': no anchor for the Break It on Purpose box');

  next = firstResult([
    () => insertAfter(next, '<!-- WS-FINISH:END -->', blocks.FINISH),
    () => insertAfterRegex(next, /<(?:div|section)[^>]*\bid=["']wsFinish["'][^>]*>/i, blocks.FINISH),
    () => insertBefore(next, '<!-- WS-KEEP:START -->', blocks.FINISH),
    () => insertBefore(next, '<!-- WS-FINISH:START -->', blocks.FINISH),
    () => insertBefore(next, '</main>', blocks.FINISH),
    () => insertBefore(next, '</body>', blocks.FINISH)
  ]);
  if (next == null) throw new Error(entry.id + ': no anchor for the Family Fridge finish card');

  next = ensureHeadCss(next);
  next = ensureScript(next);
  return next;
}

function main() {
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const entries = Array.isArray(data.workshops) ? data.workshops : [];
  if (!entries.length) {
    console.log('workshop-signature: no workshops configured');
    process.exitCode = 1;
    return;
  }

  const stale = [];
  const updated = [];
  let ok = 0;

  for (const entry of entries) {
    const problems = validateEntry(entry);
    if (problems.length) {
      console.log('INVALID ' + entry.id + ': ' + problems.join('; '));
      process.exitCode = 1;
      continue;
    }
    const rel = String(entry.page || `/workshops/${entry.id}.html`).replace(/^\//, '');
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) {
      console.log('MISSING PAGE ' + rel);
      process.exitCode = 1;
      continue;
    }
    const before = fs.readFileSync(file, 'utf8');
    let after;
    try {
      after = transformPage(before, entry);
    } catch (e) {
      console.log('FAIL ' + e.message);
      process.exitCode = 1;
      continue;
    }
    if (before === after) { ok++; continue; }
    if (CHECK) { stale.push(rel); continue; }
    if (!DRY) fs.writeFileSync(file, after);
    updated.push(rel);
  }

  if (CHECK) {
    if (stale.length) {
      console.log('FAIL workshop-signature: ' + stale.length + ' page(s) out of date: ' + stale.join(', '));
      process.exitCode = 1;
    } else {
      console.log('PASS workshop-signature: ' + ok + ' page(s) carry all five signature touches');
    }
    return;
  }
  console.log((DRY ? 'DRY RUN: ' : '') + 'workshop-signature: updated ' + updated.length + ' page(s), ' + ok + ' already in sync' + (updated.length && DRY ? ' (' + updated.join(', ') + ')' : ''));
}

if (require.main === module) main();
module.exports = { transformPage, grownUpBlock, seeWildBlock, roadZipBlock, breakItBlock, finishCardBlock };
