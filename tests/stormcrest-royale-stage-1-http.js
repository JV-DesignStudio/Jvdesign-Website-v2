#!/usr/bin/env node
const { runPageCheck } = require('./stormcrest-workshop-page-check');
runPageCheck({
  path: '/workshops/stormcrest-royale-stage-1.html',
  titleRe: /Stormcrest Royale Stage 1/,
  headingRe: /Welcome to the Island/,
  checkpoint: 1,
  nextHref: 'stormcrest-royale-stage-2.html',
  label: 'stage 1'
}).catch((e) => { console.error(e); process.exit(1); });
