#!/usr/bin/env node
/* A3372: first-15 funnel instrumentation contract.

   The North Star is a first successful creation in 15 minutes. These events
   are the data source for the metrics dashboard (A2652), so they must live in
   one machine-readable place (content/funnel-events.json) and stay in sync
   with the code (jvds-funnel.js), the public policy (pages/privacy-policy.html)
   and the working agreement (studio-workspace/WORKFLOW.md).

   Run: node tests/first-15-instrumentation.js
*/
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

const catalogPath = path.join(ROOT, 'content', 'funnel-events.json');
check('catalog exists', fs.existsSync(catalogPath), 'content/funnel-events.json');
let catalog = null;
try { catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')); }
catch (e) { check('catalog is valid JSON', false, e.message); }

if (catalog) {
  const funnel = fs.readFileSync(path.join(ROOT, 'jvds-funnel.js'), 'utf8');
  const policy = fs.readFileSync(path.join(ROOT, 'pages', 'privacy-policy.html'), 'utf8');
  const ga4 = (catalog.ga4 && catalog.ga4.events || []).map(e => e.name);
  const local = (catalog.local && catalog.local.events || []).map(e => e.name);
  const north = catalog.northStar || [];

  check('catalog has a version', Number(catalog.version) >= 1);
  check('catalog lists GA4 events', ga4.length > 0, ga4.length + ' events');
  check('catalog lists local events', local.length > 0, local.length + ' events');
  check('catalog defines the North Star steps', north.length > 0, north.join(', '));

  for (const step of ['first_create_start', 'first_create_complete', 'first_create_save', 'first_create_export', 'first_create_keep', 'return_visit']) {
    check('North Star step tracked: ' + step, north.indexOf(step) !== -1);
  }

  // Every GA4 event must be emitted by jvds-funnel.js and disclosed in policy.
  for (const name of ga4) {
    check('GA4 event fired in jvds-funnel.js: ' + name, funnel.indexOf(name) !== -1);
    check('GA4 event disclosed in privacy policy: ' + name, policy.indexOf(name) !== -1);
  }

  // Every local event must exist in the local ledger list.
  for (const name of local) {
    check('local ledger step present: ' + name, funnel.indexOf(name) !== -1);
  }

  // jvds-funnel.js must expose the catalog and the save/export/keep triggers.
  check('funnel exposes EVENTS catalog', /EVENTS\s*:\s*\{/.test(funnel));
  for (const fn of ['save', 'export', 'keep']) {
    check('funnel exposes ' + fn + '() trigger', new RegExp('\\b' + fn + '\\s*:\\s*function').test(funnel));
  }

  // The working agreement lives outside the public repo; verify it only when present.
  const workflowPath = path.resolve(ROOT, '..', 'studio-workspace', 'WORKFLOW.md');
  if (fs.existsSync(workflowPath)) {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const all = ga4.concat(local);
    let missing = 0;
    for (const name of all) if (workflow.indexOf(name) === -1) missing++;
    check('WORKFLOW.md documents every funnel event', missing === 0, missing ? missing + ' missing' : 'all ' + all.length);
  } else {
    console.log('SKIP WORKFLOW.md not present (outside the public repo)');
  }
}

console.log('');
if (failures) { console.log(failures + ' CHECK(S) FAILED'); process.exit(1); }
console.log('FIRST-15 INSTRUMENTATION CHECKS PASSED');
