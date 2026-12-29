#!/usr/bin/env node
/*
 * scripts/build-workshop-quality.js (A3933)
 * Builds content/workshop-quality.json, the single source for the parent
 * evaluation badges and the five character stages on every active workshop
 * page and listing card.
 *
 * Run:   node scripts/build-workshop-quality.js
 * Check: node scripts/build-workshop-quality.js --check
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { qualityFor } = require('./lib/workshop-quality');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'content', 'workshops.json');
const NEEDS = path.join(ROOT, 'content', 'workshop-needs.json');
const OUT = path.join(ROOT, 'content', 'workshop-quality.json');
const CHECK = process.argv.includes('--check');

function build() {
  const workshops = JSON.parse(fs.readFileSync(WORKSHOPS, 'utf8'));
  const needs = new Map(JSON.parse(fs.readFileSync(NEEDS, 'utf8')).map((n) => [n.id, n.needs]));
  const list = workshops.map((e) => {
    const q = qualityFor(e, needs.get(e.id));
    return {
      id: q.id,
      url: q.url,
      engine: q.engine,
      needs: q.needs,
      platformBadge: q.platformBadge,
      platformKey: q.platformKey,
      readingDemand: q.readingDemand,
      typingRequirements: q.typingRequirements,
      adultSupport: q.adultSupport,
      hardwareProfile: q.hardwareProfile,
      stages: q.stages.map((s) => ({ key: s.key, label: s.label, character: s.character }))
    };
  });
  return JSON.stringify(list, null, 2) + '\n';
}

const next = build();
if (CHECK) {
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== next) {
    console.error('workshop-quality: content/workshop-quality.json is out of date. Run node scripts/build-workshop-quality.js');
    process.exit(1);
  }
  console.log('PASS workshop-quality: content/workshop-quality.json in sync (' + JSON.parse(next).length + ' workshops)');
} else {
  fs.writeFileSync(OUT, next);
  console.log('workshop-quality: wrote content/workshop-quality.json (' + JSON.parse(next).length + ' workshops)');
}
