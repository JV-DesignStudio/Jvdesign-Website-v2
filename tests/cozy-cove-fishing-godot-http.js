#!/usr/bin/env node
/* cozy-cove-fishing-godot page check (A3935). Run: node tests/cozy-cove-fishing-godot-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/cozy-cove-fishing-godot.html', { next: 'cozy-cove-inventory-daynight-godot.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
