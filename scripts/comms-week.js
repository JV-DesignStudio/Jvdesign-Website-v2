#!/usr/bin/env node
/*
 * comms-week.js - prepare this week's comms in one safe, idempotent run.
 *
 * It does not post or publish. It:
 *   1. syncs the unified comms state
 *   2. drafts social copy and cards for this week's posts (skips what exists)
 *   3. drafts the weekly newsletter for the same week (skips if it exists)
 *   4. prints a per-item checklist and a summary
 *
 * Usage:
 *   node scripts/comms-week.js                 run it
 *   node scripts/comms-week.js --dry-run       show the plan only
 *   node scripts/comms-week.js --json          machine-readable
 *   node scripts/comms-week.js --no-newsletter / --no-drafts / --no-cards
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const S = require('./lib/comms-state');
const postsLib = require('./lib/devlog-posts');

const ROOT = S.ROOT;
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const asJson = args.includes('--json');
const skipNewsletter = args.includes('--no-newsletter');
const skipDrafts = args.includes('--no-drafts');
const skipCards = args.includes('--no-cards');

function run(script, extra) {
  try {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', script), ...extra], {
      encoding: 'utf8',
      timeout: 180000,
    });
    return { ok: true, out: String(out || '').trim() };
  } catch (err) {
    return { ok: false, out: String((err && (err.stdout || err.message)) || '').split('\n')[0] };
  }
}

function main() {
  const weekKey = postsLib.mondayKey(new Date());
  const before = S.derive();
  const week = S.weekItems(before, weekKey).filter((it) => it.kind === 'devlog');

  const actions = [];
  for (const it of week) {
    if (!it.completeness.copy && !skipDrafts) {
      actions.push({ id: it.id, action: 'draft-social', result: dryRun ? 'would create' : run('generate-social-draft.js', ['--id', it.id]) });
    }
    if (!it.completeness.image && !skipCards) {
      actions.push({ id: it.id, action: 'social-card', result: dryRun ? 'would create' : run('generate-social-card.js', ['--id', it.id]) });
    }
  }

  let newsletter = null;
  const newsletterFile = path.join(ROOT, 'social-posts', 'queue', `newsletter-week-${weekKey}.html`);
  if (!skipNewsletter) {
    if (dryRun) {
      const check = run('send-newsletter.js', ['--check']);
      newsletter = { ok: check.ok, detail: check.out.split('\n').slice(-1)[0] || '', file: newsletterFile };
    } else if (fs.existsSync(newsletterFile)) {
      newsletter = { ok: true, detail: 'already drafted', file: newsletterFile };
    } else {
      const made = run('send-newsletter.js', []);
      newsletter = { ok: made.ok, detail: made.out.split('\n').slice(-1)[0] || '', file: newsletterFile };
    }
  }

  const after = dryRun ? before : S.derive();
  if (!dryRun) S.save(after);
  const weekAfter = S.weekItems(after, weekKey).filter((it) => it.kind === 'devlog');

  const payload = {
    week: weekKey,
    dryRun,
    items: weekAfter.map((it) => ({ id: it.id, title: it.title, stage: it.stage, completeness: it.completeness })),
    actions: actions.map((a) => ({ id: a.id, action: a.action, result: typeof a.result === 'string' ? a.result : a.result.ok ? 'ok' : 'failed: ' + a.result.out })),
    newsletter: newsletter ? { file: newsletter.file, ok: newsletter.ok, detail: newsletter.detail } : null,
    counts: after.counts,
  };

  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(`Comms week ${weekKey}${dryRun ? ' (dry run)' : ''}`);
  for (const it of weekAfter) {
    const c = it.completeness;
    const marks = `${c.copy ? 'copy' : '----'} ${c.image ? 'image' : '-----'} ${c.link ? 'link' : '----'}${c.approved ? ' approved' : ''}`;
    console.log(`  [${it.stage.padEnd(7)}] #${it.id} ${it.title} (${marks})`);
  }
  if (!weekAfter.length) console.log('  (no dev log posts this week)');
  for (const a of actions) {
    const r = typeof a.result === 'string' ? a.result : a.result.ok ? 'ok' : 'failed: ' + a.result.out;
    console.log(`  ${a.action} #${a.id}: ${r}`);
  }
  if (newsletter) console.log(`  newsletter: ${newsletter.detail} -> ${path.relative(ROOT, newsletter.file)}`);
  console.log(`  counts: ${Object.entries(after.counts).map(([k, v]) => k + '=' + v).join(' ')}`);
  if (dryRun) console.log('Dry run only. Run without --dry-run to write.');
}

main();
