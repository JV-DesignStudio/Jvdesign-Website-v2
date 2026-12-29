#!/usr/bin/env node
// tests/bambu-ready-desk-tidy-http.js (A3936)
const { run } = require('./workshop-page-check');
run('/workshops/bambu-ready-desk-tidy.html', { next: 'tinkercad-bambu-track.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
