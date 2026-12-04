#!/usr/bin/env node
/*
 * comms-backfill.js - clear the historical backlog in deliberate batches.
 *
 * Works only on dev log posts that are not posted, archived or skipped. For each
 * one it creates the missing social draft and/or social card. Re-runs are safe:
 * existing artifacts are skipped by the generators.
 *
 * Usage:
 *   node scripts/comms-backfill.js --dry-run --limit 20
 *   node scripts/comms-backfill.js --from 2026-10-01 --to 2026-11-30 --limit 10
 *   node scripts/comms-backfill.js --cards --limit 5
 *   node scripts/comms-backfill.js --drafts --limit 5 --json
 */
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
const S = require('./lib/comms-state');

const ROOT = S.ROOT;
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const asJson = args.includes('--json');
const wantCards = args.includes('--cards') || !args.includes('--drafts');
const wantDrafts = args.includes('--drafts') || !args.includes('--cards');
const limitArg = args.indexOf('--limit');
const limit = limitArg >= 0 ? Math.max(1, parseInt(args[limitArg + 1], 10) || 10) : 10;
const fromArg = args.indexOf('--from');
const toArg = args.indexOf('--to');
const from = fromArg >= 0 ? args[fromArg + 1] : '';
const to = toArg >= 0 ? args[toArg + 1] : '';

function run(script, extra) {
  try {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', script), ...extra], {
      encoding: 'utf8',
      timeout: 180000,
    });
    return { ok: true, out: String(out || '').trim().split('\n').slice(-1)[0] };
  } catch (err) {
    return { ok: false, out: String((err && (err.stdout || err.message)) || '').split('\n')[0] };
  }
}

const before = S.derive();
const candidates = before.items.filter((it) => {
  if (it.kind !== 'devlog') return false;
  if (['posted', 'archived', 'skipped', 'approved'].includes(it.stage)) return false;
  if (!it.completeness.copy && !wantDrafts) return false;
  if (!it.completeness.image && !wantCards) return false;
  if (!it.completeness.copy && it.completeness.image) return false;
  if (from && it.iso < from) return false;
  if (to && it.iso > to) return false;
  return !it.completeness.copy || !it.completeness.image;
}).slice(0, limit);

const plan = candidates.map((it) => ({
  id: it.id,
  title: it.title,
  iso: it.iso,
  needs: [
    !it.completeness.copy ? 'social draft' : null,
    !it.completeness.image ? 'social card' : null,
  ].filter(Boolean),
}));

const done = [];
if (!dryRun) {
  for (const it of candidates) {
    const steps = [];
    if (!it.completeness.copy && wantDrafts) steps.push(['generate-social-draft.js', 'draft']);
    if (!it.completeness.image && wantCards) steps.push(['generate-social-card.js', 'card']);
    for (const [script, label] of steps) {
      const r = run(script, ['--id', it.id]);
      done.push({ id: it.id, step: label, ok: r.ok, detail: r.out });
    }
  }
  const after = S.derive();
  S.save(after);
}

const result = { dryRun, from: from || null, to: to || null, limit, selected: plan.length, plan, ran: done };
if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`Backfill${dryRun ? ' (dry run)' : ''}: ${plan.length} item(s), limit ${limit}`);
  for (const p of plan) console.log(`  #${p.id} ${p.iso} ${p.title} -> ${p.needs.join(' + ')}`);
  for (const r of done) console.log(`  ${r.ok ? 'ok' : 'FAIL'} ${r.step} #${r.id}${r.ok ? '' : ': ' + r.detail}`);
  if (!dryRun) console.log('Comms state refreshed.');
}
