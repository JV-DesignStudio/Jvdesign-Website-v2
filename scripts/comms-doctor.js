#!/usr/bin/env node
/*
 * comms-doctor.js - preflight for the comms / newsletter / social pipeline.
 *
 * Run this before a comms batch. It checks the things that used to fail
 * silently: sharp not loading, a missing queue, an unparseable dev log, a
 * stale tasks lock. Warnings do not fail the run; errors do (exit 1).
 *
 * Usage:
 *   node scripts/comms-doctor.js
 *   node scripts/comms-doctor.js --json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { resolveNewsletterQueue } = require('./lib/comms-paths');

const ROOT = path.resolve(__dirname, '..');
const WORKSPACE = path.resolve(ROOT, '..', 'studio-workspace');
const args = process.argv.slice(2);
const asJson = args.includes('--json');
const fix = args.includes('--fix');
const fixes = [];

const checks = [];
function add(name, level, detail) {
  checks.push({ name, level, detail: String(detail || '') });
}
function repair(label, fn) {
  try {
    fn();
    fixes.push(label);
  } catch (err) {
    fixes.push(label + ' failed: ' + firstLine(err));
  }
}
function ok(name, detail) { add(name, 'ok', detail); }
function warn(name, detail) { add(name, 'warn', detail); }
function fail(name, detail) { add(name, 'error', detail); }
function firstLine(err) {
  return String((err && (err.message || err)) || '').split('\n')[0];
}

// --fix: repair the common, safe problems before checking.
if (fix) {
  for (const rel of ['social-posts', 'social-posts/queue', 'assets/devlog']) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) repair('created ' + rel, () => fs.mkdirSync(full, { recursive: true }));
  }
  const lock = path.join(WORKSPACE, 'tasks.json.lock');
  if (fs.existsSync(lock)) {
    let alive = false;
    let pid = 0;
    try {
      pid = parseInt(fs.readFileSync(lock, 'utf8'), 10) || 0;
      if (pid) { process.kill(pid, 0); alive = true; }
    } catch (_) { alive = false; }
    const age = (Date.now() - fs.statSync(lock).mtimeMs) / 1000;
    if (!alive || age > 30) repair('removed stale tasks lock', () => fs.unlinkSync(lock));
  }
}

// Image engine (optional repair below).
let sharpLib = null;
try {
  sharpLib = require('sharp');
} catch (err) {
  if (fix) {
    repair('reinstalled optional sharp', () => {
      const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      execFileSync(npm, ['install', '--include=optional', 'sharp', '--no-audit', '--no-fund'], {
        cwd: ROOT, stdio: 'ignore', timeout: 180000,
      });
      delete require.cache[require.resolve('sharp')];
      sharpLib = require('sharp');
    });
  }
}

// Node runtime
const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
if (nodeMajor >= 20) ok('node', `v${process.versions.node}`);
else fail('node', `v${process.versions.node} (need >= 20.9)`);

// sharp (image cards) - may have been repaired above
if (sharpLib) {
  ok('sharp', `sharp ${sharpLib.versions.sharp}, vips ${sharpLib.versions.vips}`);
} else {
  try {
    const s = require('sharp');
    ok('sharp', `sharp ${s.versions.sharp}, vips ${s.versions.vips}`);
  } catch (err) {
    fail('sharp', firstLine(err) + ' - run npm run comms:doctor:fix or npm install --include=optional sharp');
  }
}

// Folders
for (const rel of ['social-posts', 'social-posts/queue', 'assets/devlog']) {
  const full = path.join(ROOT, rel);
  if (fs.existsSync(full)) ok('dir:' + rel, 'present');
  else warn('dir:' + rel, 'missing: ' + full);
}

// Dev log parse
try {
  const src = fs.readFileSync(path.join(ROOT, 'devlog-data.js'), 'utf8');
  const sandbox = { console: { log() {}, warn() {} }, window: {} };
  vm.createContext(sandbox);
  const posts = vm.runInContext(`(function(){${src};return POSTS;})()`, sandbox, { timeout: 5000 }) || [];
  if (posts.length) ok('devlog-data.js', `${posts.length} posts parsed`);
  else fail('devlog-data.js', 'parsed but POSTS is empty');
} catch (err) {
  fail('devlog-data.js', 'cannot parse: ' + firstLine(err));
}

// Newsletter queue (private-first)
const queue = resolveNewsletterQueue(ROOT);
if (queue.found) ok('newsletter-queue', queue.found);
else warn('newsletter-queue', 'not found. Looked in: ' + queue.candidates.join(' | '));

// Stale tasks lock
const lock = path.join(WORKSPACE, 'tasks.json.lock');
if (fs.existsSync(lock)) {
  const ageSec = (Date.now() - fs.statSync(lock).mtimeMs) / 1000;
  if (ageSec > 30) warn('tasks-lock', `stale ${ageSec.toFixed(0)}s: ${lock}`);
  else ok('tasks-lock', `held ${ageSec.toFixed(0)}s (busy, not stale)`);
} else {
  ok('tasks-lock', 'no lock');
}

// Publisher tooling
const promote = path.join(WORKSPACE, 'promote-to-devlog.cjs');
if (fs.existsSync(promote)) ok('promote-to-devlog', 'present');
else warn('promote-to-devlog', 'missing: ' + promote);

const errors = checks.filter((c) => c.level === 'error');
const warnings = checks.filter((c) => c.level === 'warn');
const summary = { ok: errors.length === 0, errors: errors.length, warnings: warnings.length, fixes, checks };

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  for (const c of checks) {
    const mark = c.level === 'ok' ? 'OK  ' : c.level === 'warn' ? 'WARN' : 'FAIL';
    console.log(`[${mark}] ${c.name}: ${c.detail}`);
  }
  if (fixes.length) {
    console.log('');
    for (const f of fixes) console.log('[FIX ] ' + f);
  }
  console.log('');
  console.log(summary.ok
    ? `comms-doctor: healthy (${warnings.length} warning${warnings.length === 1 ? '' : 's'})`
    : `comms-doctor: ${errors.length} error(s), ${warnings.length} warning(s)`);
}

process.exit(summary.ok ? 0 : 1);
