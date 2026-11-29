#!/usr/bin/env node
/**
 * validate-unity-extras.js
 * Checks that every episode of "My First Unity Game" has all 6
 * Boot.dev-beater features wired up correctly.
 *
 * Usage: node scripts/validate-unity-extras.js
 */

const fs   = require('fs');
const path = require('path');

const WORKSHOPS = path.join(__dirname, '..', 'workshops');

// Map: filename -> { engine: 'steps'|'static', steps: number, extras: filename }
const EPISODES = [
  { file: 'unity-pong-workshop.html',          extras: 'unity-pong-workshop-extras.js',       engine: 'static', steps:  6, ep: 1 },
  { file: 'unity-2d-platformer.html',          extras: 'unity-2d-platformer-extras.js',       engine: 'steps',  steps: 10, ep: 2 },
  { file: 'unity-breakout-workshop.html',      extras: 'unity-breakout-workshop-extras.js',   engine: 'static', steps:  6, ep: 3 },
  { file: 'unity-top-down-shooter.html',       extras: 'unity-top-down-shooter-extras.js',    engine: 'steps',  steps: 10, ep: 4 },
  { file: 'unity-3d-platformer.html',          extras: 'unity-3d-platformer-extras.js',       engine: 'steps',  steps: 25, ep: 5 },
  { file: 'unity-action-rpg-workshop.html',    extras: 'unity-action-rpg-extras.js',          engine: 'static', steps:  6, ep: 6 },
  { file: 'unity-ui-workshop.html',            extras: 'unity-ui-extras.js',                  engine: 'static', steps:  6, ep: 7 },
  { file: 'unity-multiplayer-workshop.html',   extras: 'unity-multiplayer-extras.js',         engine: 'static', steps:  6, ep: 8 },
];

let totalFail = 0;

for (const ep of EPISODES) {
  const filePath = path.join(WORKSHOPS, ep.file);
  if (!fs.existsSync(filePath)) {
    console.error(`\nEp ${ep.ep} MISSING FILE: ${ep.file}`);
    totalFail++;
    continue;
  }

  const html  = fs.readFileSync(filePath, 'utf8');
  const fails = [];

  const extrasName = ep.extras;

  // ── 1. extras.js script tag ─────────────────────────────────
  if (!html.includes(`src="${extrasName}"`)) {
    fails.push(`missing <script src="${extrasName}">`);
  } else {
    const extrasPath = path.join(WORKSHOPS, extrasName);
    if (!fs.existsSync(extrasPath)) {
      fails.push(`${extrasName} referenced but file not found`);
    }
  }

  // ── 2. Series minimap ────────────────────────────────────────
  if (!html.includes('class="series-minimap"')) {
    fails.push('missing series-minimap nav');
  }
  if (!html.includes('sm-current')) {
    fails.push('no sm-current dot (current episode not highlighted)');
  }
  // Count only HTML class attributes (not the CSS .sm-dot.sm-done rule)
  const doneCount = (html.match(/class="sm-dot sm-done"/g) || []).length;
  if (doneCount !== ep.ep - 1) {
    fails.push(`expected ${ep.ep - 1} sm-done dots, found ${doneCount}`);
  }

  // ── 3. Time pill (p-time) ───────────────────────────────────
  if (!html.includes('p-time')) {
    fails.push('missing time pill (class p-time)');
  }

  // ── 4. Share card HTML ───────────────────────────────────────
  for (const id of ['shareCardBtn', 'shareCardOut', 'shareCardText', 'shareCardCopy']) {
    if (!html.includes(`id="${id}"`)) {
      fails.push(`missing share card element #${id}`);
    }
  }

  // ── 5. 5 Moves targets ──────────────────────────────────────
  if (!html.includes('ws-release-stage')) {
    fails.push('no .ws-release-stage elements for 5 Moves ticks');
  }

  // ── 6. Engine-specific checks ────────────────────────────────
  if (ep.engine === 'steps') {
    // renderStep must be a function declaration on window (not module-scoped)
    if (!html.includes('function renderStep')) {
      fails.push('STEPS engine: function renderStep not found in page — monkey-patch will silently fail');
    }
    // extras.js must reference window.renderStep
    const extrasPath = path.join(WORKSHOPS, extrasName);
    if (fs.existsSync(extrasPath)) {
      const extras = fs.readFileSync(extrasPath, 'utf8');
      if (!extras.includes('window.renderStep')) {
        fails.push('extras.js: window.renderStep monkey-patch not found');
      }
      // Count INSIGHTS keys — should match step count
      const insightKeys = (extras.match(/^\s+\d+:\s*\{/gm) || []).length;
      if (insightKeys !== ep.steps) {
        fails.push(`extras.js: INSIGHTS has ${insightKeys} entries, expected ${ep.steps}`);
      }
    }
  } else {
    // Static: step-card elements must exist
    const cardCount = (html.match(/class="step-card/g) || []).length;
    if (cardCount !== ep.steps) {
      fails.push(`static engine: found ${cardCount} step-cards, expected ${ep.steps}`);
    }
    // extras.js must inject via querySelectorAll step-card
    const extrasPath = path.join(WORKSHOPS, extrasName);
    if (fs.existsSync(extrasPath)) {
      const extras = fs.readFileSync(extrasPath, 'utf8');
      if (!extras.includes('step-card[data-step]')) {
        fails.push('extras.js: static DOM inject selector not found');
      }
      const insightKeys = (extras.match(/^\s+\d+:\s*\{/gm) || []).length;
      if (insightKeys !== ep.steps) {
        fails.push(`extras.js: INSIGHTS has ${insightKeys} entries, expected ${ep.steps}`);
      }
    }
  }

  // ── 7. final-stats XP/Level IDs (share card reads them) ─────
  if (!html.includes('id="finalXp"') || !html.includes('id="finalLevel"')) {
    fails.push('missing finalXp or finalLevel id (share card will show 0/1)');
  }

  // ── Report ───────────────────────────────────────────────────
  const icon = fails.length === 0 ? '✅' : '❌';
  const engine = ep.engine === 'steps' ? 'STEPS' : 'static';
  console.log(`${icon} Ep ${ep.ep} [${engine}] ${ep.file}`);
  for (const f of fails) {
    console.log(`     ↳ ${f}`);
    totalFail++;
  }
}

console.log(`\n${totalFail === 0 ? '✅ All checks passed.' : `❌ ${totalFail} issue(s) found.`}`);
process.exit(totalFail > 0 ? 1 : 0);
