'use strict';

/*
 * Final page fixes from the 2026-11-29 audit:
 * - add a real "next step" link to the last pages that had none
 * - add a result preview figure where the page had no visual result
 * - add a knowledge check to the two pages that teach a concept but had none
 * - add the workshop-level Stuck? panel to the two Godot Gatekeeper pages
 *
 * Run: node scripts/apply-final-page-fixes.js [--dry-run]
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WS_DIR = path.join(ROOT, 'workshops');
const DRY_RUN = process.argv.includes('--dry-run');

const NEXT = {
  'cpp-breakout-workshop.html': ['engine-cpp.html', 'All C++ workshops'],
  'cpp-platformer-part2-workshop.html': ['engine-cpp.html', 'All C++ workshops'],
  'cpp-pong-workshop.html': ['engine-cpp.html', 'All C++ workshops'],
  'cpp-snake-workshop.html': ['engine-cpp.html', 'All C++ workshops'],
  'cpp-tower-part2-workshop.html': ['engine-cpp.html', 'All C++ workshops'],
  'cpp-world-workshop.html': ['engine-cpp.html', 'All C++ workshops'],
  'java-breakout-workshop.html': ['engine-java.html', 'All Java workshops'],
  'java-platformer-workshop.html': ['engine-java.html', 'All Java workshops'],
  'java-pong-workshop.html': ['engine-java.html', 'All Java workshops'],
  'java-rpg-part3-workshop.html': ['engine-java.html', 'All Java workshops'],
  'java-space-workshop.html': ['engine-java.html', 'All Java workshops'],
  'diablo-blueprint.html': ['engine-general.html', 'All general workshops'],
  'sci-fi-runner-builder.html': ['../pages/3d-builders.html', 'All 3D builders'],
  'space_invaders_tutorial.html': ['engine-general.html', 'All general workshops'],
  'voxel-studio.html': ['minecraft-world-workshop.html', 'Minecraft World Workshop']
};

const PREVIEW = {
  'add-your-own-stage.html': ['/og/add-your-own-stage.webp', 'Your finished MUGEN stage on screen'],
  'scratch-story-workshop.html': ['/og/scratch-story-workshop.webp', 'Your finished Scratch story game'],
  'space_invaders_tutorial.html': ['/space-invaders.webp', 'Your finished Space Invaders game']
};

const QUIZ = {
  'cpp-world-workshop.html': [
    'What does the game loop do every frame?',
    'It reads input, updates the world, then draws the next frame.'
  ],
  'voxel-studio.html': [
    'What can you export from Voxel Studio?',
    'An OBJ mesh and a Minecraft .mcfunction file.'
  ]
};

const STUCK = {
  'godot-gatekeeper-3d-part1.html': [
    { symptom: 'The 3D scene is empty when I run it', fix: 'Check the main scene is set and the camera is inside the level. Press F6 to run the current scene.' },
    { symptom: 'The player falls through the floor', fix: 'Give the floor a StaticBody3D with a CollisionShape3D, and give the player a CharacterBody3D with its own collision shape.' },
    { symptom: 'My script does not run', fix: 'Check the script is attached to the node, the node is in the scene, and the function name matches (_ready, _process or the signal name).' }
  ],
  'godot-gatekeeper-3d-part2.html': [
    { symptom: 'The camera does not follow the player', fix: 'Move the camera in _process, or add a Camera3D child to the player so it moves with them.' },
    { symptom: 'The player can jump forever', fix: 'Set a velocity.y and only allow a jump when is_on_floor() is true.' },
    { symptom: 'The level does not load', fix: 'Check the scene path in change_scene_to_file and that the target .tscn file exists in the project.' }
  ]
};

function insert(html, block) {
  const footer = html.lastIndexOf('<!-- BUILD:footer-content -->');
  if (footer > -1) return html.slice(0, footer) + block + '\n\n' + html.slice(footer);
  const main = html.lastIndexOf('</main>');
  if (main > -1) return html.slice(0, main) + block + '\n' + html.slice(main);
  const body = html.lastIndexOf('</body>');
  if (body > -1) return html.slice(0, body) + block + '\n' + html.slice(body);
  return html;
}

function nextBlock(href, label) {
  return `<!-- WS-NEXT:START -->
<nav class="next-route" aria-label="Next step">
  <a href="${href}" class="next-route-inner">
    <span class="next-route-kicker">Keep going</span>
    <div class="next-route-body">
      <span class="next-route-title">${label}</span>
      <span class="next-route-sub">Pick another workshop in the same series</span>
    </div>
    <span class="next-route-arrow" aria-hidden="true">&rarr;</span>
  </a>
</nav>
<!-- WS-NEXT:END -->`;
}

function previewBlock(src, alt) {
  return `<figure class="model-preview" data-preview>
  <img src="${src}" alt="${alt}" loading="lazy" width="640" height="360">
  <figcaption>${alt}</figcaption>
</figure>`;
}

function quizBlock(question, answer) {
  return `<section class="ws-quiz" aria-label="Knowledge check">
  <h2>Knowledge check</h2>
  <p>${question}</p>
  <details>
    <summary>Show answer</summary>
    <p>${answer}</p>
  </details>
</section>`;
}

function stuckBlock(id, items) {
  const body = items.map(item =>
    `    <details class="ws-stuck-item">
      <summary>${item.symptom}</summary>
      <p><strong>What you'll see:</strong> ${item.symptom}.</p>
      <p><strong>Fix:</strong> ${item.fix}</p>
    </details>`
  ).join('\n');
  return `<!-- WS-STUCK:START -->
<section class="ws-stuck" aria-labelledby="ws-stuck-title" data-workshop-stuck="${id}">
  <div class="ws-stuck-inner">
    <p class="ws-stuck-kicker"><img src="/assets/mascots/echo-badge.webp" alt="" width="22" height="22" loading="lazy"> Echo's recovery check</p>
    <h2 class="ws-stuck-title" id="ws-stuck-title">Stuck? Try this</h2>
    <p class="ws-stuck-intro">These are the most common problems. Check the symptom, then try the fix.</p>
${body}
    <p class="ws-stuck-note">Still stuck? Read the step again and change one line at a time.</p>
  </div>
</section>
<!-- WS-STUCK:END -->`;
}

let changed = 0;
const files = new Set([].concat(Object.keys(NEXT), Object.keys(PREVIEW), Object.keys(QUIZ), Object.keys(STUCK)));

files.forEach((file) => {
  const filePath = path.join(WS_DIR, file);
  if (!fs.existsSync(filePath)) {
    console.log('SKIP ' + file + ' (missing)');
    return;
  }
  let html = fs.readFileSync(filePath, 'utf8');
  const before = html;
  const blocks = [];

  if (NEXT[file] && !html.includes('ws-finish-next') && !html.includes('WS-NEXT') && !/class=["']next-route/.test(html)) {
    blocks.push(nextBlock(NEXT[file][0], NEXT[file][1]));
  }
  if (PREVIEW[file] && !html.includes('model-preview') && !html.includes('data-preview')) {
    blocks.push(previewBlock(PREVIEW[file][0], PREVIEW[file][1]));
  }
  if (QUIZ[file] && !/knowledge check/i.test(html)) {
    blocks.push(quizBlock(QUIZ[file][0], QUIZ[file][1]));
  }
  if (STUCK[file] && !html.includes('WS-STUCK') && !/class=["']ws-stuck/.test(html)) {
    blocks.push(stuckBlock(file.replace(/\.html$/, ''), STUCK[file]));
  }

  if (!blocks.length) {
    console.log('OK   ' + file);
    return;
  }
  html = insert(html, blocks.join('\n\n'));
  if (html === before) {
    console.log('SKIP ' + file + ' (no insertion point)');
    return;
  }
  if (!DRY_RUN) fs.writeFileSync(filePath, html);
  console.log((DRY_RUN ? 'WOULD ' : 'FIXED ') + file + ' (' + blocks.length + ' block' + (blocks.length === 1 ? '' : 's') + ')');
  changed++;
});

console.log((DRY_RUN ? 'Would fix ' : 'Fixed ') + changed + ' page(s).');
