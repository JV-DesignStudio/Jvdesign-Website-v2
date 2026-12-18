#!/usr/bin/env node
const { runPageCheck } = require('./stormcrest-workshop-page-check');
runPageCheck({
  path: '/workshops/stormcrest-royale-stage-9.html',
  titleRe: /Stormcrest Royale Stage 9/,
  headingRe: /Make It Yours/,
  archived: true,
  label: 'archived stage 9'
}).catch((e) => { console.error(e); process.exit(1); });
