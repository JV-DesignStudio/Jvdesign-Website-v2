#!/usr/bin/env node
const { runPageCheck } = require('./stormcrest-workshop-page-check');
runPageCheck({
  path: '/workshops/stormcrest-royale-advance-debug.html',
  titleRe: /Echo's debugging challenges/,
  headingRe: /Debug it/i,
  archived: true,
  dbgCards: 5,
  label: 'archived advance debug'
}).catch((e) => { console.error(e); process.exit(1); });
