#!/usr/bin/env node
/* A3282: monthly Bug Hunter Guide miss review keeps working.
 * Checks the review log, the added 'lives not decreasing' Scratch card and the
 * generated search chunk, then runs scripts/error-guide-misses.js against a
 * sample My Progress export to prove dedupe, date filtering, candidate
 * matching and one-off reporting. */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const script = path.join(ROOT, 'scripts', 'error-guide-misses.js');

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
}

// ---- Static: review log, card and generated data ----------------------
const review = JSON.parse(read('content/error-guide-miss-review.json'));
check('review log has a date, source, decision and next review', /^\d{4}-\d{2}-\d{2}$/.test(review.lastReviewed || '') && !!review.source && !!review.decision && !!review.nextReview);
check('review log records the proactive card', Array.isArray(review.proactiveChecks) && review.proactiveChecks.some((p) => p.card === 'scratch-lives-not-decreasing' && p.result === 'added-card'));
const page = read('tools/error-guide.html');
check('guide page has the lives not decreasing card', /data-keywords="[^"]*lives not decreasing[^"]*"/.test(page) && /<div class="error-title">Lives Not Decreasing<\/div>/.test(page));
const scratch = JSON.parse(read('data/error-guide/errors-scratch.json'));
const added = scratch.find((c) => c.id === 'scratch-lives-not-decreasing');
check('generated Scratch chunk includes the new card', !!added && /lives/.test(added.keywords || '') && /lives|health/i.test(added.plain_translation || ''), added ? added.kid_title : 'missing');

// ---- Live script: sample My Progress export ---------------------------
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jvds-eg-misses-'));
const recent = new Date().toISOString();
const earlier = new Date(Date.now() - 3 * 86400000).toISOString();
const old = new Date(Date.now() - 60 * 86400000).toISOString();
const exportFile = path.join(dir, 'jvds-stuck-data.json');
fs.writeFileSync(exportFile, JSON.stringify({
  exportedAt: recent,
  reports: [
    { workshop: 'Bug Hunter Guide', step: 'search', title: 'Error not found', note: 'lives not decreasing', source: 'error-guide', at: recent },
    { workshop: 'Bug Hunter Guide', step: 'search', title: 'Error not found', note: 'Lives Not Decreasing', source: 'error-guide', at: earlier },
    { workshop: 'Bug Hunter Guide', step: 'search', title: 'Error not found', note: 'zzzqqq oneoff', source: 'error-guide', at: recent },
    { workshop: 'Bug Hunter Guide', step: 'search', title: 'Error not found', note: 'old missing thing', source: 'error-guide', at: old },
    { workshop: 'js-flappy-workshop.html', step: 1, title: 'Canvas', note: 'blank canvas', at: recent }
  ],
  fails: []
}, null, 2));

function run(args) {
  return execFileSync(process.execPath, [script, ...args], { cwd: ROOT, encoding: 'utf8' });
}

const jsonOut = JSON.parse(run(['--json', exportFile]));
check('last 30 days groups duplicate searches and ignores workshop reports', jsonOut.uniqueSearches === 2 && jsonOut.totalMisses === 3, JSON.stringify({ unique: jsonOut.uniqueSearches, total: jsonOut.totalMisses }));
const lives = jsonOut.misses.find((m) => m.query.toLowerCase() === 'lives not decreasing');
check('new card now matches the lives search', !!lives && lives.count === 2 && lives.candidates.includes('scratch-lives-not-decreasing'), JSON.stringify(lives));
const missing = jsonOut.misses.find((m) => m.query === 'zzzqqq oneoff');
check('unmatched search is listed with no candidate', !!missing && missing.count === 1 && missing.candidates.length === 0, JSON.stringify(missing));
check('old miss is outside the default window', !jsonOut.misses.some((m) => m.query === 'old missing thing'));

const allOut = JSON.parse(run(['--json', '--all', exportFile]));
check('--all includes older misses', allOut.uniqueSearches === 3 && allOut.misses.some((m) => m.query === 'old missing thing'), String(allOut.uniqueSearches));

const textOut = run([exportFile]);
check('text output names the uncovered search as needing a card', /NO CARD/.test(textOut) && /lives not decreasing/.test(textOut) && /covered by scratch-lives-not-decreasing/.test(textOut), textOut.split('\n').filter((l) => /lives|zzzqqq/.test(l)).join(' | '));

let badCode = 0;
try { execFileSync(process.execPath, [script, path.join(dir, 'missing.json')], { cwd: ROOT, stdio: 'pipe' }); } catch (e) { badCode = e.status || 1; }
check('missing export file is a clear error', badCode !== 0);

try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nError guide miss review checks passed');
process.exit(failures ? 1 : 0);
