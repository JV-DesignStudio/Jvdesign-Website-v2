#!/usr/bin/env node
/* card-game-playtest-workshop page check (A3935). Run: node tests/card-game-playtest-workshop-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/card-game-playtest-workshop.html', { next: 'make-your-first-board-game.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
