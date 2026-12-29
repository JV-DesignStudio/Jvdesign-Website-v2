#!/usr/bin/env node
/* card-game-print-workshop page check (A3935). Run: node tests/card-game-print-workshop-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/card-game-print-workshop.html', { next: 'card-game-playtest-workshop.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
