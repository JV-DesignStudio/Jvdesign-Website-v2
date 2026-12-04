#!/usr/bin/env node
/*
 * comms-sync-state.js - rebuild the unified comms read model.
 *
 * It derives one record per dev log post (plus pending candidates) from the
 * dev log, the queue, the social-cards state and the board tasks, then writes
 * comms-state.json. Nothing here posts or publishes.
 *
 * Usage:
 *   node scripts/comms-sync-state.js            write
 *   node scripts/comms-sync-state.js --check    exit 1 if the file is stale
 *   node scripts/comms-sync-state.js --dry-run  compute, do not write
 *   node scripts/comms-sync-state.js --json
 */
'use strict';
const S = require('./lib/comms-state');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const isCheck = args.includes('--check');
const dryRun = args.includes('--dry-run');

const state = S.derive();

if (isCheck) {
  const existing = S.load();
  const same = !!existing && JSON.stringify(existing.items) === JSON.stringify(state.items);
  console.log(same ? 'comms-state: up to date' : 'comms-state: stale (run npm run comms:state)');
  process.exit(same ? 0 : 1);
}

let file = S.STATE_FILE;
if (!dryRun) file = S.save(state);

if (asJson) {
  console.log(JSON.stringify({ file: dryRun ? null : file, total: state.items.length, counts: state.counts, updatedAt: state.updatedAt }, null, 2));
} else {
  const summary = Object.entries(state.counts).map(([k, v]) => `${k}=${v}`).join(' ');
  console.log(`${dryRun ? 'would write' : 'wrote'} ${file}`);
  console.log(`items ${state.items.length}: ${summary}`);
}
