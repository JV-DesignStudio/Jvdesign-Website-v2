'use strict';

/*
 * Adds the workshop-level "Stuck? Try this" recovery block to the Scratch,
 * JavaScript and Python series pages that still rely only on the shared
 * per-step help. Idempotent: pages that already carry WS-STUCK are skipped.
 *
 * Run: node scripts/apply-series-stuck.js [--dry-run] [--verbose]
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WS_DIR = path.join(ROOT, 'workshops');
const DRY_RUN = process.argv.includes('--dry-run');
const VERBOSE = process.argv.includes('--verbose');

const SCRATCH = [
  { symptom: 'My sprite does not move when I press a key', fix: 'Open the Events blocks and check the "when key pressed" hat is attached to the movement blocks. Then click the green flag and press the key again.' },
  { symptom: 'My sprite falls through the floor', fix: 'Add an "if touching Floor" block and set the y position to the top of the floor. Check the floor sprite is not hidden.' },
  { symptom: 'The score does not change', fix: 'Make sure "change score by 1" sits inside the "if touching" block, and that the score variable is the same one shown on the stage.' },
  { symptom: 'My game starts with the wrong backdrop', fix: 'Use "switch backdrop to" inside the "when green flag clicked" script, not inside a forever loop.' }
];

const JS = [
  { symptom: 'The game canvas is blank', fix: 'Open the console (F12) and read the first red error. A missing bracket or a wrong variable name stops the whole script.' },
  { symptom: 'The player does not move', fix: 'Check the keydown listener uses the same key names (ArrowLeft, ArrowRight) and that the player position changes inside the animation loop.' },
  { symptom: 'The game runs too fast or too slow', fix: 'Move the movement code into requestAnimationFrame and use a delta time value so speed does not depend on the frame rate.' },
  { symptom: 'Collision never triggers', fix: 'Compare the player and object rectangles. Check x, y, width and height use the same units, and update both rectangles every frame.' }
];

const PYTHON = [
  { symptom: 'ModuleNotFoundError: No module named pygame', fix: 'Run pip install pygame in the same terminal you use to run the game. On some computers you need python -m pip install pygame.' },
  { symptom: 'The window opens and closes straight away', fix: 'Read the red error in the terminal. An error before the main loop, or a missing pygame.quit(), can close the window.' },
  { symptom: 'The player does not move', fix: 'Use pygame.key.get_pressed() inside the event loop and update the player rectangle before drawing it.' },
  { symptom: 'Nothing collides', fix: 'Check both rectangles use the same coordinate system and call colliderect after moving the player and the falling object.' }
];

const SERIES = [
  {
    cheatsheet: 'scratch-cheatsheet.html',
    cheatsheetTitle: 'Scratch cheat sheet',
    pages: [
      'my-first-scratch-game.html',
      'scratch-catch-workshop.html',
      'scratch-platformer-workshop.html',
      'scratch-quiz-workshop.html',
      'scratch-maze-workshop.html',
      'scratch-clicker-workshop.html',
      'scratch-story-workshop.html',
      'scratch-studio.html'
    ],
    stuckItems: SCRATCH
  },
  {
    cheatsheet: 'js-cheatsheet.html',
    cheatsheetTitle: 'JavaScript cheat sheet',
    pages: [
      'build-a-game-15-min.html',
      'js-flappy-workshop.html',
      'js-memory-workshop.html',
      'js-breakout-workshop.html',
      'js-snake-workshop.html',
      'js-platformer-builder.html',
      'js-platformer-part2-workshop.html'
    ],
    stuckItems: JS
  },
  {
    cheatsheet: 'python-cheatsheet.html',
    cheatsheetTitle: 'Python cheat sheet',
    pages: [
      'python-catch-workshop.html',
      'python-platformer-workshop.html',
      'python-dodge-workshop.html',
      'python-maze-workshop.html',
      'python-breakout-workshop.html',
      'python-breakout-part2-workshop.html',
      'python-platformer-part2-workshop.html',
      'python-world-workshop.html',
      'python-game-builder.html',
      'python-studio.html'
    ],
    stuckItems: PYTHON
  }
];

function makeStuckBlock(workshopId, stuckItems, cheatsheet, cheatsheetTitle) {
  const items = stuckItems.map(item =>
    `    <details class="ws-stuck-item">
      <summary>${item.symptom}</summary>
      <p><strong>What you'll see:</strong> ${item.symptom}.</p>
      <p><strong>Fix:</strong> ${item.fix}</p>
    </details>`
  ).join('\n');

  return `<!-- WS-STUCK:START -->
<section class="ws-stuck" aria-labelledby="ws-stuck-title" data-workshop-stuck="${workshopId}">
  <div class="ws-stuck-inner">
    <p class="ws-stuck-kicker"><img src="/assets/mascots/echo-badge.webp" alt="" width="22" height="22" loading="lazy"> Echo's recovery check</p>
    <h2 class="ws-stuck-title" id="ws-stuck-title">Stuck? Try this</h2>
    <p class="ws-stuck-intro">These are the most common problems. Check the symptom, then try the fix.</p>
${items}
    <p class="ws-stuck-note">Still stuck? Open the <a href="${cheatsheet}">${cheatsheetTitle}</a>, or reread the step and try again.</p>
  </div>
</section>
<!-- WS-STUCK:END -->`;
}

function insertBlock(html, block) {
  const footer = html.lastIndexOf('<!-- BUILD:footer-content -->');
  if (footer > -1) return html.slice(0, footer) + block + '\n\n' + html.slice(footer);
  const main = html.lastIndexOf('</main>');
  if (main > -1) return html.slice(0, main) + block + '\n' + html.slice(main);
  const body = html.lastIndexOf('</body>');
  if (body > -1) return html.slice(0, body) + block + '\n' + html.slice(body);
  return html;
}

let changed = 0;
let skipped = 0;

SERIES.forEach(series => {
  series.pages.forEach(file => {
    const filePath = path.join(WS_DIR, file);
    if (!fs.existsSync(filePath)) {
      console.log('SKIP ' + file + ' (missing)');
      skipped++;
      return;
    }
    const html = fs.readFileSync(filePath, 'utf8');
    if (html.includes('WS-STUCK') || /class=["']ws-stuck/.test(html) || /id=["']ws-stuck-title/.test(html)) {
      if (VERBOSE) console.log('OK   ' + file + ' (already has stuck block)');
      skipped++;
      return;
    }
    const block = makeStuckBlock(file.replace('.html', ''), series.stuckItems, series.cheatsheet, series.cheatsheetTitle);
    const next = insertBlock(html, block);
    if (next === html) {
      console.log('SKIP ' + file + ' (no insertion point)');
      skipped++;
      return;
    }
    if (!DRY_RUN) fs.writeFileSync(filePath, next);
    console.log((DRY_RUN ? 'WOULD ' : 'ADDED ') + file);
    changed++;
  });
});

console.log((DRY_RUN ? 'Would add' : 'Added') + ' ' + changed + ' stuck blocks, skipped ' + skipped + '.');
