#!/usr/bin/env node
/*
 * devlog-lint.js - content lint for the public Dev Log (devlog-data.js).
 *
 * Hard errors (exit 1): internal markers, em/en dashes, unparseable dates,
 * out-of-range titles/excerpts. Warnings: missing image, AI tells, missing
 * character presence. Warnings only become errors with --strict.
 *
 * Usage:
 *   node scripts/devlog-lint.js
 *   node scripts/devlog-lint.js --json
 *   node scripts/devlog-lint.js --strict        fail on warnings too
 *   node scripts/devlog-lint.js --report        never exit nonzero
 *   node scripts/devlog-lint.js --recent 90     window for "new" posts (days)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT, loadPosts } = require('./lib/devlog-posts');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const strict = args.includes('--strict');
const reportOnly = args.includes('--report');
const recentArg = args.indexOf('--recent');
const recentDays = recentArg >= 0 ? Math.max(1, parseInt(args[recentArg + 1], 10) || 120) : 120;

const MARKERS = [
  [/\bA\d{3,}\b/, 'ticket id'],
  [/F:\\\/Website/i, 'private path'],
  [/\bEvidence\s*:/i, 'Evidence: marker'],
  [/DEV LOG DRAFT|PROPOSED ENTRY|WHEN APPROVED/i, 'draft wrapper'],
  [/\[AUD-[^\]]*\]/i, 'audit id'],
  [/\bvalidate:/i, 'validate marker'],
];
const AI_TELLS = [
  /\bdive into\b/i, /\bdelv(e|ing)\b/i, /\bleverage\b/i, /\bharness\b/i,
  /\bunlock your potential\b/i, /take your .* to the next level/i, /\bin conclusion\b/i,
  /\bto summarise\b/i, /\bin essence\b/i, /it'?s worth noting/i, /\bfurthermore,/i, /\badditionally,/i,
];
const CHARACTER = {
  tools: /Ember/i,
  workshops: /Lumo/i,
  games: /Pip/i,
  site: /Stardust/i,
  books: /Lumo/i,
  apps: /Echo|Ember|Pip|Lumo|Stardust/i,
};

const posts = loadPosts();
const cutoff = Date.now() - recentDays * 86400000;
const errors = [];
const warnings = [];

for (const p of posts) {
  const where = `#${p.id} "${p.title}"`;
  const all = `${p.title} ${p.excerpt} ${p.content}`;
  if (!p.iso) errors.push(`${where}: unparseable date "${p.date}"`);
  for (const [re, label] of MARKERS) if (re.test(all)) errors.push(`${where}: contains ${label}`);
  if (/[\u2013\u2014]/.test(all)) errors.push(`${where}: contains an em/en dash`);
  if (p.title.length < 8 || p.title.length > 120) warnings.push(`${where}: title length ${p.title.length}`);
  if (p.excerpt.length < 20 || p.excerpt.length > 300) warnings.push(`${where}: excerpt length ${p.excerpt.length}`);
  if (p.image && !/^https?:/i.test(p.image) && !fs.existsSync(path.join(ROOT, p.image.replace(/^\//, '')))) {
    warnings.push(`${where}: image missing (${p.image})`);
  }
  for (const re of AI_TELLS) {
    const m = all.match(re);
    if (m) { warnings.push(`${where}: AI tell "${m[0]}"`); break; }
  }
  const near = CHARACTER[p.tag];
  if (near && !near.test(all)) warnings.push(`${where}: no ${p.tag} character presence`);
}

const recentErrors = errors.filter((e) => {
  const m = e.match(/^#(\d+)/);
  if (!m) return true;
  const p = posts.find((x) => x.id === m[1]);
  return p && p.timestamp >= cutoff;
});

const failed = errors.length > 0 || (strict && warnings.length > 0);
const result = {
  ok: !failed,
  posts: posts.length,
  errors: errors.length,
  warnings: warnings.length,
  recentErrors: recentErrors.length,
  recentDays,
  issues: [...errors.map((e) => ({ level: 'error', message: e })), ...warnings.map((w) => ({ level: 'warn', message: w }))],
};

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  for (const e of errors) console.log('ERROR ' + e);
  for (const w of warnings) console.log('WARN  ' + w);
  console.log(`\ndevlog-lint: ${posts.length} posts, ${errors.length} error(s), ${warnings.length} warning(s)`);
}

if (failed && !reportOnly) process.exit(1);
