#!/usr/bin/env node
// tests/bambu-ready-fidget-spinner-http.js (A3936)
const { run } = require('./workshop-page-check');
run('/workshops/bambu-ready-fidget-spinner.html', { next: 'bambu-ready-desk-tidy.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
