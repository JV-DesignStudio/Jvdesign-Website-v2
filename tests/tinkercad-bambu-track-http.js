#!/usr/bin/env node
// tests/tinkercad-bambu-track-http.js (A3936)
const { run } = require('./workshop-page-check');
run('/workshops/tinkercad-bambu-track.html', { next: 'bambu-ready-keyring.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
