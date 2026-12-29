#!/usr/bin/env node
/* tabletop-card-game-track page check (A3935). Run: node tests/tabletop-card-game-track-http.js */
const { run } = require('./workshop-page-check');
run('/workshops/tabletop-card-game-track.html', { next: 'card-game-design-workshop.html', challenge: false }).catch((e) => { console.error(e); process.exit(1); });
