#!/usr/bin/env node
// tests/bambu-ready-keyring-http.js (A3936)
const { run } = require('./workshop-page-check');
run('/workshops/bambu-ready-keyring.html', { next: 'bambu-ready-fidget-spinner.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
