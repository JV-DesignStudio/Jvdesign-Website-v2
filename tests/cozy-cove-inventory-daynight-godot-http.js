#!/usr/bin/env node
/* cozy-cove-inventory-daynight-godot page check (A3935). Run: node tests/cozy-cove-inventory-daynight-godot-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/cozy-cove-inventory-daynight-godot.html', { next: 'cozy-cove-particles-js.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
