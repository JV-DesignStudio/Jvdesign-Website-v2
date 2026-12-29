#!/usr/bin/env node
/* pips-cozy-cove-track page check (A3935). Run: node tests/pips-cozy-cove-track-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/pips-cozy-cove-track.html', { next: 'cozy-cove-fishing-godot.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
