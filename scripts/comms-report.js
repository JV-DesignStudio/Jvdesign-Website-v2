#!/usr/bin/env node
/*
 * comms-report.js - a quick health/coverage report for comms.
 *
 * Reads the unified comms state (deriving it fresh) and prints stage counts,
 * this week's items, per-tag coverage and the posted/backlog split. It is the
 * hook for real reach data: if content/stats.json exists its keys are listed,
 * but click data still needs the GA4/Search Console export.
 *
 * Usage:
 *   node scripts/comms-report.js
 *   node scripts/comms-report.js --json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./lib/comms-state');
const { mondayKey } = require('./lib/devlog-posts');

const asJson = process.argv.slice(2).includes('--json');
const state = S.derive();
const week = mondayKey(new Date());
const weekItems = S.weekItems(state, week).filter((it) => it.kind === 'devlog');

const byTag = {};
for (const it of state.items.filter((i) => i.kind === 'devlog')) {
  if (!byTag[it.tag]) byTag[it.tag] = { total: 0, posted: 0 };
  byTag[it.tag].total += 1;
  if (it.stage === 'posted') byTag[it.tag].posted += 1;
}

let stats = null;
try {
  const file = path.join(S.ROOT, 'content', 'stats.json');
  if (fs.existsSync(file)) stats = Object.keys(JSON.parse(fs.readFileSync(file, 'utf8'))).slice(0, 8);
} catch (_) {}

const backlog = state.items.filter((it) => it.kind === 'devlog' && ['missing', 'draft', 'copy', 'image'].includes(it.stage)).length;
const report = {
  updatedAt: state.updatedAt,
  total: state.items.filter((i) => i.kind === 'devlog').length,
  week,
  weekItems: weekItems.map((it) => ({ id: it.id, title: it.title, stage: it.stage })),
  stages: state.counts,
  backlog,
  byTag,
  stats: stats || 'no content/stats.json (optional)',
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Comms report (${report.updatedAt})`);
  console.log(`  posts: ${report.total} | backlog: ${backlog}`);
  console.log(`  stages: ${Object.entries(state.counts).map(([k, v]) => k + '=' + v).join(' ')}`);
  console.log(`  this week (${week}): ${weekItems.length ? weekItems.map((i) => `#${i.id} ${i.stage}`).join(', ') : 'none'}`);
  console.log('  by tag: ' + Object.entries(byTag).map(([t, v]) => `${t} ${v.posted}/${v.total}`).join(' | '));
  console.log(`  reach data: ${Array.isArray(stats) ? 'stats keys ' + stats.join(', ') : stats}`);
}
