#!/usr/bin/env node
const { runPageCheck } = require('./stormcrest-workshop-page-check');
runPageCheck({
  path: '/workshops/stormcrest-royale-stage-5.html',
  titleRe: /Stormcrest Royale Stage 5/,
  headingRe: /Build the Island/,
  checkpoint: 5,
  nextHref: 'demos/stormcrest-royale/index.html',
  label: 'final stage 5'
}).catch((e) => { console.error(e); process.exit(1); });
