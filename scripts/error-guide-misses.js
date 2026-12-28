#!/usr/bin/env node
'use strict';

// A3282: monthly review helper for Bug Hunter's Guide misses.
//
// Learners' My Progress page stores no-match Bug Hunter's Guide searches in
// jvds_stuck_reports on their own device. When that data is exported from My
// Progress (jvds-stuck-data.json), this script lists the guide misses from the
// last month, merges duplicate searches and says whether the current guide
// already has a matching card or still needs one.
//
// Usage:
//   node scripts/error-guide-misses.js jvds-stuck-data.json
//   node scripts/error-guide-misses.js --all --limit 50 jvds-stuck-data.json
//   node scripts/error-guide-misses.js --json jvds-stuck-data.json
//   node scripts/error-guide-misses.js --since 2026-12-01 jvds-stuck-data.json

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data', 'error-guide');
const STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'why', 'how', 'does', 'when', 'into', 'are', 'was', 'not', 'but', 'you', 'your', 'can', 'won', 'dont', 'doesn', 'work', 'working', 'fix', 'error']);

function parseArgs(argv) {
  const opts = { file: '', since: '', all: false, json: false, limit: 0, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') opts.all = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--since') opts.since = argv[++i] || '';
    else if (a === '--limit') opts.limit = Math.max(0, parseInt(argv[++i], 10) || 0);
    else if (!opts.file) opts.file = a;
  }
  return opts;
}

function usage() {
  console.log('Usage: node scripts/error-guide-misses.js <jvds-stuck-data.json> [--since YYYY-MM-DD] [--all] [--limit N] [--json]');
  console.log('Reads the jvds_stuck_reports export from My Progress and lists Bug Hunter Guide searches that found no card.');
}

function readExport(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(raw);
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.reports)) return data.reports;
  if (data && Array.isArray(data.stuckReports)) return data.stuckReports;
  throw new Error('Expected a My Progress export with a reports array');
}

function isGuideMiss(report) {
  if (!report || typeof report !== 'object') return false;
  if (report.source === 'error-guide') return true;
  return String(report.workshop || '') === 'Bug Hunter Guide' && String(report.step || '') === 'search';
}

function loadCards() {
  if (!fs.existsSync(DATA_DIR)) return [];
  const cards = [];
  for (const file of fs.readdirSync(DATA_DIR)) {
    if (!/^errors-[a-z0-9]+\.json$/i.test(file)) continue;
    try {
      const list = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
      if (Array.isArray(list)) list.forEach((card) => { if (card && card.id) cards.push(card); });
    } catch (e) { /* skip a broken chunk: the review still lists the queries */ }
  }
  return cards;
}

function cardText(card) {
  return [
    card.id, card.engine, card.keywords, card.kid_title, card.plain_translation,
    card.raw_signature, (card.checklist_fixes || []).join(' ')
  ].join(' ').toLowerCase();
}

function tokens(query) {
  return String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t));
}

function findCandidates(query, cards) {
  const words = tokens(query);
  if (!words.length) return [];
  return cards.filter((card) => {
    const text = cardText(card);
    return words.every((w) => text.indexOf(w) !== -1);
  }).map((card) => card.id);
}

function aggregate(reports, sinceMs) {
  const map = new Map();
  reports.filter(isGuideMiss).forEach((report) => {
    const query = String(report.note || '').trim();
    if (!query) return;
    const at = report.at || report.date || '';
    const ts = at ? Date.parse(at) : 0;
    if (sinceMs && ts && ts < sinceMs) return;
    const key = query.toLowerCase();
    const current = map.get(key) || { query, count: 0, firstAt: '', lastAt: '', workshops: new Set() };
    current.count += 1;
    if (at && (!current.firstAt || at < current.firstAt)) current.firstAt = at;
    if (at && (!current.lastAt || at > current.lastAt)) current.lastAt = at;
    if (report.workshop) current.workshops.add(String(report.workshop));
    map.set(key, current);
  });
  return [...map.values()].sort((a, b) => b.count - a.count || String(b.lastAt).localeCompare(String(a.lastAt)) || a.query.localeCompare(b.query));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.file) { usage(); return opts.help ? 0 : 2; }
  let reports;
  try { reports = readExport(opts.file); }
  catch (err) { console.error('Could not read ' + opts.file + ': ' + err.message); return 1; }

  let sinceMs = 0;
  let sinceLabel = 'all time';
  if (!opts.all) {
    if (opts.since) {
      const parsed = Date.parse(opts.since);
      if (isNaN(parsed)) { console.error('Invalid --since date: ' + opts.since + ' (use YYYY-MM-DD)'); return 1; }
      sinceMs = parsed;
      sinceLabel = opts.since;
    } else {
      sinceMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
      sinceLabel = 'last 30 days';
    }
  }

  const cards = loadCards();
  const rows = aggregate(reports, sinceMs).map((row) => ({
    query: row.query,
    count: row.count,
    firstAt: row.firstAt,
    lastAt: row.lastAt,
    candidates: findCandidates(row.query, cards)
  }));
  const shown = opts.limit ? rows.slice(0, opts.limit) : rows;

  if (opts.json) {
    console.log(JSON.stringify({ source: opts.file, since: sinceLabel, totalMisses: rows.reduce((n, r) => n + r.count, 0), uniqueSearches: rows.length, misses: shown }, null, 2));
    return 0;
  }

  console.log('Error guide miss review');
  console.log('  file: ' + opts.file);
  console.log('  window: ' + sinceLabel + ' (' + rows.length + ' unique searches, ' + rows.reduce((n, r) => n + r.count, 0) + ' misses)');
  console.log('');
  if (!rows.length) {
    console.log('No Bug Hunter Guide misses in this window.');
    return 0;
  }
  const width = shown.reduce((m, r) => Math.max(m, r.query.length), 20);
  shown.forEach((row) => {
    const status = row.candidates.length ? 'covered by ' + row.candidates.slice(0, 3).join(', ') : 'NO CARD - add a card or note a one-off';
    console.log('  ' + String(row.count).padStart(3, ' ') + '  ' + String(row.lastAt || '').slice(0, 10).padEnd(10, ' ') + '  ' + row.query.padEnd(width, ' ') + '  ' + status);
  });
  const missing = rows.filter((r) => !r.candidates.length).length;
  console.log('');
  console.log(missing ? missing + ' search' + (missing === 1 ? '' : 'es') + ' still have no matching card.' : 'Every listed search now has a matching card.');
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { parseArgs, readExport, isGuideMiss, loadCards, findCandidates, aggregate };
