#!/usr/bin/env node
/*
 * scripts/audit-voice.js (A3933)
 * Voice audit for JVDesignStudio visitor content and metadata.
 * Banned framing: teacher, teachers, mentor, mentors, tutor, tutors, tutoring.
 * Content is framed as free self-guided creative resources for parents and
 * young builders.
 *
 * Run:   node scripts/audit-voice.js
 * Check: node scripts/audit-voice.js --check
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'content', 'voice-audit.json');
const CHECK = process.argv.includes('--check');
const BANNED = ['teacher', 'teachers', 'mentor', 'mentors', 'tutor', 'tutors', 'tutoring'];
const RE = new RegExp('\\b(' + BANNED.join('|') + ')\\b', 'ig');
const EXTS = new Set(['.html', '.htm', '.js', '.json', '.css']);
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.worktrees', '.claude', 'archive', 'generated-images',
  'downloads', 'tmp', 'tests', 'scripts', 'docs', 'reports', 'backups', 'social-posts',
  'coverage', 'worktrees'
]);

function scan() {
  const hits = [];
  const files = [];
  let bytes = 0;
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') && entry.name !== '.well-known') continue;
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walk(p);
        continue;
      }
      if (!EXTS.has(path.extname(entry.name).toLowerCase())) continue;
      const rel = path.relative(ROOT, p).split(path.sep).join('/');
      if (rel === 'content/voice-audit.json') continue;
      let source;
      try { source = fs.readFileSync(p, 'utf8'); } catch (e) { continue; }
      files.push(rel);
      bytes += source.length;
      RE.lastIndex = 0;
      let m;
      while ((m = RE.exec(source))) {
        const line = source.slice(0, m.index).split(/\r?\n/).length;
        hits.push({ file: rel, line, term: m[0].toLowerCase() });
      }
    }
  })(ROOT);
  files.sort();
  hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return {
    standard: 'A3933 workshop voice audit',
    banned: BANNED,
    framing: 'Free self-guided creative resources for parents and young builders.',
    scannedFiles: files.length,
    scannedBytes: bytes,
    hitCount: hits.length,
    hits
  };
}

const report = scan();
const json = JSON.stringify(report, null, 2) + '\n';
if (CHECK) {
  if (report.hitCount) {
    console.error('voice audit: ' + report.hitCount + ' banned term(s) in visitor content:');
    report.hits.slice(0, 30).forEach((h) => console.error('  ' + h.file + ':' + h.line + ' ' + h.term));
    process.exit(1);
  }
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== json) {
    console.error('voice audit: content/voice-audit.json is out of date. Run node scripts/audit-voice.js');
    process.exit(1);
  }
  console.log('PASS voice audit: 0 banned terms in ' + report.scannedFiles + ' visitor content and metadata files');
} else {
  fs.writeFileSync(OUT, json);
  console.log('voice audit: wrote content/voice-audit.json (' + report.hitCount + ' hits in ' + report.scannedFiles + ' files)');
  if (report.hitCount) process.exit(1);
}
