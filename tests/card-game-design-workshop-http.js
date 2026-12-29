#!/usr/bin/env node
/* card-game-design-workshop page check (A3935). Run: node tests/card-game-design-workshop-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/card-game-design-workshop.html', { next: 'card-game-print-workshop.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
