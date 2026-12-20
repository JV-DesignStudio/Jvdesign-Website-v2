#!/usr/bin/env node
/* scripts/apply-track-upgrades-b.js (A3931)
 * Stamps the second batch of track upgrades into the workshop pages:
 *   - JavaScript: a split-pane live editor (HTML + JavaScript on the left, a
 *     real HTML5 canvas preview on the right, instant reset) on every JS
 *     workshop page.
 *   - PICO-8: Chromebook Education Edition web-mode setup plus an interactive
 *     8x8 pixel-sprite reference grid with the 16-colour palette on every
 *     PICO-8 lesson.
 *   - Roblox Studio: prunes redundant templates to the six curated projects
 *     (Obby, Simulator, Tycoon, Horror Maze, Battle Game, Party Game), keeps
 *     archived pages on disk with a retired notice and noindex, updates the
 *     Roblox hub data and series hub, and stamps the Server Script vs Local
 *     Script callout banner on every remaining module.
 *
 * Every block is wrapped in markers, so the script is idempotent.
 * Run: node scripts/apply-track-upgrades-b.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
const CSS_TAG = '<link rel="stylesheet" href="/assets/css/track-upgrades-b.css">';
const JS_LIVE_TAG = '<script defer src="/assets/js/js-live-pad.js"></script>';
const PICO_TAG = '<script defer src="/assets/js/pico8-sprite-grid.js"></script>';

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escText(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function ensureHeadCss(html) {
  if (html.includes('/assets/css/track-upgrades-b.css')) return html;
  const i = html.lastIndexOf('</head>');
  if (i < 0) return html;
  return html.slice(0, i) + CSS_TAG + '\n' + html.slice(i);
}

function ensureBodyScript(html, tag) {
  if (html.includes(tag)) return html;
  const i = html.toLowerCase().lastIndexOf('</body>');
  if (i < 0) return html;
  return html.slice(0, i) + tag + '\n' + html.slice(i);
}

function placeBlock(html, start, end, inner, insertIdx) {
  const s = html.indexOf(start);
  if (s >= 0) {
    const e = html.indexOf(end, s + start.length);
    if (e >= 0) {
      return html.slice(0, s + start.length) + '\n' + inner + '\n' + html.slice(e);
    }
  }
  if (insertIdx < 0) return html;
  const before = html.slice(0, insertIdx).replace(/\s+$/, '');
  const after = html.slice(insertIdx).replace(/^\s+/, '');
  return before + '\n\n' + start + '\n' + inner + '\n' + end + '\n\n' + after;
}

function idxBefore(html, needle) {
  return html.indexOf(needle);
}

/* ---------------- JavaScript live editor ---------------- */

const JS_LESSONS = {
  'js-flappy-workshop': {
    label: 'Flappy Bird',
    title: 'Try the loop, gravity and a flap in your own HTML and JavaScript',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'let birdY = 110, speed = 0, t = 0;',
      'document.addEventListener("keydown", (e) => {',
      '  if (e.code === "Space") speed = -4.2;',
      '});',
      'canvas.addEventListener("pointerdown", () => { speed = -4.2; });',
      'function draw() {',
      '  t += 1;',
      '  speed += 0.16;',
      '  birdY += speed;',
      '  if (birdY > 190) { birdY = 190; speed = 0; }',
      '  if (birdY < 12) { birdY = 12; speed = 0; }',
      '  ctx.fillStyle = "#38bdf8";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  ctx.fillStyle = "#22c55e";',
      '  ctx.fillRect(0, 190, 360, 30);',
      '  const gap = 62 + Math.sin(t / 24) * 18;',
      '  ctx.fillStyle = "#16a34a";',
      '  ctx.fillRect(250, 0, 46, Math.max(20, gap - 30));',
      '  ctx.fillRect(250, gap + 40, 46, 220 - gap - 40);',
      '  ctx.fillStyle = "#fde047";',
      '  ctx.fillRect(110, birdY - 12, 26, 22);',
      '  ctx.fillStyle = "#0f172a";',
      '  ctx.fillRect(128, birdY - 7, 4, 4);',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  },
  'js-memory-workshop': {
    label: 'Memory Match',
    title: 'Change the card colours and watch the grid update live',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'const colours = ["#ff5470", "#ffd166", "#38bdf8", "#4ade80", "#c084fc", "#fb923c"];',
      'let order = colours.concat(colours).sort(() => Math.random() - 0.5);',
      'canvas.addEventListener("pointerdown", () => {',
      '  order = order.slice().sort(() => Math.random() - 0.5);',
      '});',
      'function draw() {',
      '  ctx.fillStyle = "#0f172a";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  order.forEach((colour, i) => {',
      '    const x = 30 + (i % 4) * 78;',
      '    const y = 30 + Math.floor(i / 4) * 86;',
      '    ctx.fillStyle = colour;',
      '    ctx.fillRect(x, y, 62, 70);',
      '    ctx.strokeStyle = "#e8eaf2";',
      '    ctx.lineWidth = 2;',
      '    ctx.strokeRect(x + 1, y + 1, 60, 68);',
      '    ctx.fillStyle = "rgba(15,23,42,.35)";',
      '    ctx.beginPath();',
      '    ctx.arc(x + 31, y + 35, 18, 0, Math.PI * 2);',
      '    ctx.fill();',
      '  });',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  },
  'js-breakout-workshop': {
    label: 'Breakout',
    title: 'Move the paddle, bounce the ball and break the bricks',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'const paddle = { x: 140, y: 198, w: 80, h: 10 };',
      'const ball = { x: 180, y: 120, dx: 2.2, dy: -2.4, r: 7 };',
      'const bricks = [];',
      'for (let r = 0; r < 3; r++) {',
      '  for (let c = 0; c < 6; c++) {',
      '    bricks.push({ x: 22 + c * 54, y: 18 + r * 20, w: 46, h: 13, on: true });',
      '  }',
      '}',
      'canvas.addEventListener("pointermove", (e) => {',
      '  const box = canvas.getBoundingClientRect();',
      '  paddle.x = Math.max(0, Math.min(280, (e.clientX - box.left) * (360 / box.width) - 40));',
      '});',
      'function draw() {',
      '  ctx.fillStyle = "#0f172a";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  bricks.forEach((b) => {',
      '    if (!b.on) return;',
      '    ctx.fillStyle = "#f472b6";',
      '    ctx.fillRect(b.x, b.y, b.w, b.h);',
      '  });',
      '  ctx.fillStyle = "#38bdf8";',
      '  ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);',
      '  ctx.fillStyle = "#fde047";',
      '  ctx.beginPath();',
      '  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);',
      '  ctx.fill();',
      '  ball.x += ball.dx;',
      '  ball.y += ball.dy;',
      '  if (ball.x < 8 || ball.x > 352) ball.dx *= -1;',
      '  if (ball.y < 8) ball.dy *= -1;',
      '  if (ball.y > 198 && ball.x > paddle.x && ball.x < paddle.x + paddle.w) ball.dy = -Math.abs(ball.dy);',
      '  if (ball.y > 214) { ball.x = 180; ball.y = 120; ball.dx = 2.2; ball.dy = -2.4; }',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  },
  'js-snake-workshop': {
    label: 'Snake',
    title: 'Change the grid, colours or speed and see the snake move',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'const CELL = 22, COLS = 10, ROWS = 6;',
      'let snake = [[4, 2], [3, 2], [2, 2]];',
      'let dir = [1, 0];',
      'let food = [7, 4];',
      'let tick = 0;',
      'function step() {',
      '  const head = [snake[0][0] + dir[0], snake[0][1] + dir[1]];',
      '  if (head[0] < 0) head[0] = COLS - 1;',
      '  if (head[0] >= COLS) head[0] = 0;',
      '  if (head[1] < 0) head[1] = ROWS - 1;',
      '  if (head[1] >= ROWS) head[1] = 0;',
      '  snake.unshift(head);',
      '  if (head[0] === food[0] && head[1] === food[1]) {',
      '    food = [Math.floor(Math.random() * COLS), Math.floor(Math.random() * ROWS)];',
      '  } else {',
      '    snake.pop();',
      '  }',
      '}',
      'function draw() {',
      '  ctx.fillStyle = "#0f172a";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  ctx.fillStyle = "#ff5470";',
      '  ctx.fillRect(70 + food[0] * CELL + 3, 20 + food[1] * CELL + 3, CELL - 6, CELL - 6);',
      '  snake.forEach((seg, i) => {',
      '    ctx.fillStyle = i === 0 ? "#4ade80" : "#22c55e";',
      '    ctx.fillRect(70 + seg[0] * CELL + 1, 20 + seg[1] * CELL + 1, CELL - 2, CELL - 2);',
      '  });',
      '  tick += 1;',
      '  if (tick % 8 === 0) step();',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  },
  'js-platformer-builder': {
    label: 'Platformer',
    title: 'Jump the player across platforms in a live canvas',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'const keys = {};',
      'const player = { x: 40, y: 150, w: 24, h: 28, vx: 0, vy: 0, onGround: false };',
      'const platforms = [',
      '  { x: 0, y: 190, w: 360, h: 30 },',
      '  { x: 130, y: 150, w: 90, h: 12 },',
      '  { x: 250, y: 112, w: 90, h: 12 }',
      '];',
      'document.addEventListener("keydown", (e) => {',
      '  keys[e.code] = true;',
      '  if (e.code === "Space") e.preventDefault();',
      '});',
      'document.addEventListener("keyup", (e) => { keys[e.code] = false; });',
      'canvas.addEventListener("pointerdown", () => {',
      '  if (player.onGround) player.vy = -6.4;',
      '});',
      'function draw() {',
      '  const left = keys.ArrowLeft || keys.KeyA;',
      '  const right = keys.ArrowRight || keys.KeyD;',
      '  player.vx = left ? -2.6 : right ? 2.6 : 0;',
      '  if ((keys.Space || keys.ArrowUp || keys.KeyW) && player.onGround) player.vy = -6.4;',
      '  player.vy = Math.min(8, player.vy + 0.32);',
      '  player.x = Math.max(0, Math.min(336, player.x + player.vx));',
      '  player.y += player.vy;',
      '  player.onGround = false;',
      '  platforms.forEach((p) => {',
      '    if (player.vy >= 0 && player.x + player.w > p.x && player.x < p.x + p.w &&',
      '        player.y + player.h > p.y && player.y + player.h < p.y + p.h + 12) {',
      '      player.y = p.y - player.h;',
      '      player.vy = 0;',
      '      player.onGround = true;',
      '    }',
      '  });',
      '  ctx.fillStyle = "#0f172a";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  platforms.forEach((p) => { ctx.fillStyle = "#4ade80"; ctx.fillRect(p.x, p.y, p.w, p.h); });',
      '  ctx.fillStyle = "#38bdf8";',
      '  ctx.fillRect(player.x, player.y, player.w, player.h);',
      '  ctx.fillStyle = "#fde047";',
      '  ctx.fillRect(player.x + 16, player.y + 6, 4, 4);',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  },
  'js-platformer-part2-workshop': {
    label: 'Platformer Part 2',
    title: 'Add coins, enemies and a score on top of your platformer',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'const player = { x: 40, y: 150, w: 24, h: 28, vx: 2.4, vy: 0 };',
      'const platforms = [',
      '  { x: 0, y: 190, w: 360, h: 30 },',
      '  { x: 120, y: 150, w: 100, h: 12 },',
      '  { x: 250, y: 112, w: 90, h: 12 }',
      '];',
      'const coins = [',
      '  { x: 150, y: 132, on: true },',
      '  { x: 280, y: 92, on: true },',
      '  { x: 328, y: 162, on: true }',
      '];',
      'let score = 0;',
      'function draw() {',
      '  player.x += player.vx;',
      '  if (player.x > 322 || player.x < 10) player.vx *= -1;',
      '  player.vy = Math.min(8, player.vy + 0.3);',
      '  player.y += player.vy;',
      '  platforms.forEach((p) => {',
      '    if (player.vy >= 0 && player.x + player.w > p.x && player.x < p.x + p.w &&',
      '        player.y + player.h > p.y && player.y + player.h < p.y + p.h + 12) {',
      '      player.y = p.y - player.h;',
      '      player.vy = 0;',
      '    }',
      '  });',
      '  coins.forEach((c) => {',
      '    if (c.on && Math.abs(player.x + 12 - c.x) < 18 && Math.abs(player.y + 14 - c.y) < 22) {',
      '      c.on = false;',
      '      score += 1;',
      '    }',
      '  });',
      '  ctx.fillStyle = "#0f172a";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  platforms.forEach((p) => { ctx.fillStyle = "#4ade80"; ctx.fillRect(p.x, p.y, p.w, p.h); });',
      '  coins.forEach((c) => {',
      '    if (!c.on) return;',
      '    ctx.fillStyle = "#fde047";',
      '    ctx.beginPath();',
      '    ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);',
      '    ctx.fill();',
      '  });',
      '  const enemyX = 210 + Math.sin(Date.now() / 450) * 38;',
      '  ctx.fillStyle = "#f472b6";',
      '  ctx.fillRect(enemyX, 132, 22, 18);',
      '  ctx.fillStyle = "#38bdf8";',
      '  ctx.fillRect(player.x, player.y, player.w, player.h);',
      '  ctx.fillStyle = "#e8eaf2";',
      '  ctx.font = "bold 14px system-ui";',
      '  ctx.fillText("Coins: " + score, 16, 24);',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  },
  'js-builder-second-level': {
    label: 'Second Level Builder',
    title: 'Prototype your second level in the browser before you edit the files',
    html: '<canvas id="game" width="360" height="220"></canvas>',
    js: [
      'const canvas = document.getElementById("game");',
      'const ctx = canvas.getContext("2d");',
      'let open = false;',
      'let t = 0;',
      'canvas.addEventListener("pointerdown", () => { open = !open; });',
      'function draw() {',
      '  t += 0.05;',
      '  ctx.fillStyle = "#1e1b4b";',
      '  ctx.fillRect(0, 0, 360, 220);',
      '  ctx.fillStyle = "#a78bfa";',
      '  ctx.fillRect(40, 160, 280, 18);',
      '  ctx.fillStyle = "#4ade80";',
      '  ctx.fillRect(90, 112, 70, 12);',
      '  ctx.fillRect(210, 84, 70, 12);',
      '  ctx.fillStyle = open ? "#fde047" : "#f97316";',
      '  ctx.fillRect(250, 118, 26, 42);',
      '  ctx.fillStyle = "#38bdf8";',
      '  ctx.fillRect(60, 138, 22, 22);',
      '  ctx.fillStyle = "#f472b6";',
      '  ctx.fillRect(300, 60, 22, 100);',
      '  ctx.fillStyle = "#fde047";',
      '  ctx.beginPath();',
      '  ctx.arc(295 + Math.sin(t) * 4, 96, 7, 0, Math.PI * 2);',
      '  ctx.fill();',
      '  ctx.fillStyle = "#e8eaf2";',
      '  ctx.font = "bold 13px system-ui";',
      '  ctx.fillText(open ? "Door open: reach the flag" : "Tap the canvas to open the door", 62, 30);',
      '  requestAnimationFrame(draw);',
      '}',
      'draw();'
    ].join('\n')
  }
};

function jsPadInner(slug, meta) {
  const idBase = 'jlp-' + slug;
  return [
    `<section class="jlp-section" data-js-live-pad="${esc(slug)}" aria-labelledby="${esc(idBase)}-title">`,
    '  <div class="jlp-inner">',
    '    <p class="jlp-kicker">Ember\'s live code pad</p>',
    `    <h2 class="jlp-title" id="${esc(idBase)}-title">${esc(meta.title)}</h2>`,
    '    <p class="jlp-intro">Type in the HTML and JavaScript boxes. The preview on the right is a real HTML5 canvas that updates as you type, so you can build on a Chromebook with no install and no code editor. Change a number or a colour, then press Reset code to put the starter back.</p>',
    '    <div class="jlp-split">',
    '      <div class="jlp-editors">',
    `        <label class="jlp-label" for="${esc(idBase)}-html">HTML</label>`,
    `        <textarea class="jlp-code" id="${esc(idBase)}-html" data-jlp-html spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="HTML code">${escText(meta.html)}</textarea>`,
    `        <label class="jlp-label" for="${esc(idBase)}-js">JavaScript</label>`,
    `        <textarea class="jlp-code" id="${esc(idBase)}-js" data-jlp-js spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="JavaScript code">${escText(meta.js)}</textarea>`,
    '      </div>',
    '      <div class="jlp-preview-col">',
    '        <div class="jlp-preview-head"><span>Live HTML5 canvas preview</span><span class="jlp-status" data-jlp-status aria-live="polite">Live</span></div>',
    `        <iframe class="jlp-frame" data-jlp-frame sandbox="allow-scripts" title="Live HTML5 canvas preview for ${esc(meta.label)}"></iframe>`,
    '        <div class="jlp-actions">',
    '          <button type="button" class="jlp-reset" data-jlp-reset>Reset code</button>',
    '          <p class="jlp-hint">Reset puts both boxes back to the starter and reloads the canvas straight away.</p>',
    '        </div>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

/* ---------------- PICO-8 web mode and 8x8 sprite grid ---------------- */

const PICO_LESSONS = {
  'pico8-pong-workshop': {
    game: 'pong',
    title: 'Paddle, ball and wall',
    pattern: '00000000' + '0c0000c0' + '0c0000c0' + '0c00a0c0' + '0c0000c0' + '0c0000c0' + '00000000' + '00000000'
  },
  'pico8-snake-workshop': {
    game: 'snake',
    title: 'Snake body and food',
    pattern: '00bbb000' + '0000b000' + '0000b000' + '08b0b000' + '0000b000' + '000bb000' + '00000000' + '00000000'
  },
  'pico8-shooter-workshop': {
    game: 'shooter',
    title: 'Ship and enemy scouts',
    pattern: '00800080' + '00080008' + '00000000' + '00000000' + '00000000' + '000cc000' + '000cc000' + '0000c000'
  },
  'pico8-match3-workshop': {
    game: 'match3',
    title: 'Three gem pairs',
    pattern: '00000000' + '0880bb00' + '0880bb00' + '00000000' + '0aa00000' + '0aa00000' + '00000ee0' + '00000ee0'
  },
  'pico8-dungeon-workshop': {
    game: 'dungeon',
    title: 'Hero in a stone room',
    pattern: '66666660' + '60000060' + '60880060' + '60880060' + '60000060' + '600aa060' + '60000060' + '66666660'
  },
  'pico8-platformer-workshop': {
    game: 'platformer',
    title: 'Platform, player and coin',
    pattern: '000000a0' + '00000000' + '00008800' + '00008800' + '0bbbbbbb' + '00000000' + '00000000' + '00000000'
  }
};

function picoLabInner(slug, meta) {
  const idBase = 'p8-' + slug;
  return [
    `<section class="p8-lab" data-pico8-lab="${esc(slug)}" aria-labelledby="${esc(idBase)}-title">`,
    '  <div class="p8-lab-inner">',
    '    <p class="p8-kicker">PICO-8 on a Chromebook</p>',
    `    <h2 class="p8-title" id="${esc(idBase)}-title">Web-mode setup and the 8x8 sprite grid</h2>`,
    '    <p class="p8-intro">PICO-8 is an 8-bit fantasy console: a 128x128 screen, a 16-colour palette, sprites that are exactly 8x8 pixels and a tiny code limit. Those limits are the point, because every choice counts. Use this setup to run the lesson in a browser and the grid to plan a sprite before you type it.</p>',
    '    <div class="p8-split">',
    '      <div class="p8-web-mode" data-pico8-web-mode>',
    '        <h3>Run it in web mode on a Chromebook</h3>',
    '        <ol class="p8-steps">',
    '          <li>Open Chrome on your Chromebook and go to <a href="https://www.pico-8-edu.com/" target="_blank" rel="noopener">pico-8-edu.com</a>. PICO-8 Education Edition for Web is free, needs no account and installs nothing.</li>',
    '          <li>Click the PICO-8 screen so the page has keyboard focus, then press <kbd>Esc</kbd> to open the code editor.</li>',
    '          <li>Type or paste this lesson\'s code into the CODE tab, then press <kbd>Ctrl</kbd>+<kbd>R</kbd> to run it. Press <kbd>Esc</kbd> to switch back to the editor.</li>',
    '          <li>To keep your cart, go to the black immediate-mode screen, type <code>save ' + esc(slug.replace(/-workshop$/, '')) + '</code> and press <kbd>Enter</kbd>. Save the <code>.p8</code> file in Google Drive because the browser cache is temporary.</li>',
    '        </ol>',
    '        <p class="p8-note">The web edition leaves out SPLORE and exporters, so use the desktop app only if you need those. This lesson runs fully in the browser with a keyboard.</p>',
    '        <div class="p8-link-row">',
    `          <a href="pico8-studio.html?game=${esc(meta.game)}">Open the browser PICO-8 Studio</a>`,
    '          <a href="engine-pico-8.html">All PICO-8 workshops</a>',
    '        </div>',
    '      </div>',
    `      <div class="p8-sprite-lab" data-pico8-sprite-grid data-p8-lesson="${esc(slug)}" data-p8-pattern="${esc(meta.pattern)}">`,
    `        <h3>8x8 sprite reference grid: ${esc(meta.title)}</h3>`,
    '        <p class="p8-sprite-hint">Every PICO-8 sprite is 8 pixels wide and 8 pixels high. Pick a colour, then tap or drag on the grid. Row 1 is the top row and column 1 is the left column.</p>',
    '        <div class="p8-sprite-tools">',
    '          <canvas class="p8-preview" data-p8-preview width="8" height="8" role="img" aria-label="8 by 8 sprite preview"></canvas>',
    '          <div class="p8-palette" data-p8-palette role="group" aria-label="PICO-8 16 colour palette"></div>',
    '        </div>',
    '        <div class="p8-grid" data-p8-grid role="grid" aria-label="8 by 8 pixel sprite grid"></div>',
    '        <div class="p8-actions">',
    '          <button type="button" class="p8-btn" data-p8-reset>Reset sprite</button>',
    '          <button type="button" class="p8-btn" data-p8-clear>Clear grid</button>',
    '        </div>',
    '        <pre class="p8-rows" data-p8-rows aria-live="polite"></pre>',
    '        <p class="p8-status" data-p8-status aria-live="polite"></p>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

/* ---------------- Roblox curated projects ---------------- */

const ROBLOX_CURATED = [
  'roblox-obby-workshop',
  'roblox-simulator-workshop',
  'roblox-tycoon-workshop',
  'roblox-horror-workshop',
  'roblox-battle-workshop',
  'roblox-sim-lockdown-1-workshop',
  'roblox-sim-lockdown-2-workshop',
  'roblox-sim-lockdown-3-workshop'
];

const ROBLOX_ARCHIVED = {
  'roblox-adventure-workshop': { canvas: 'roblox-adventure-canvas', to: 'roblox-simulator-workshop', label: 'Simulator workshop' },
  'roblox-collapse-obby-workshop': { canvas: 'roblox-collapse-obby-canvas', to: 'roblox-obby-workshop', label: 'Obby workshop' },
  'roblox-corruption-obby-workshop': { canvas: 'roblox-corruption-obby-canvas', to: 'roblox-obby-workshop', label: 'Obby workshop' },
  'roblox-pirate-workshop': { canvas: 'roblox-pirate-canvas', to: 'roblox-obby-workshop', label: 'Obby workshop' },
  'roblox-smoothie-shop-workshop': { canvas: 'roblox-smoothie-shop-canvas', to: 'roblox-tycoon-workshop', label: 'Tycoon workshop' },
  'roblox-creator-journey': { canvas: null, to: 'roblox-obby-workshop', label: 'Obby workshop' }
};

function scriptBannerInner(slug) {
  return [
    `<aside class="ws-script-banner" data-roblox-script-banner="${esc(slug)}" aria-label="Roblox Server Script vs Local Script">`,
    '  <p class="ws-script-banner-kicker">Roblox Studio rule</p>',
    '  <h2 class="ws-script-banner-title">Server Script or Local Script?</h2>',
    '  <p class="ws-script-banner-intro">Ask one question before you place a script: should every player see this change? If yes, use a Server Script. If it is only for this player\'s screen, use a Local Script.</p>',
    '  <div class="ws-script-banner-grid">',
    '    <div class="ws-script-col ws-script-col--server">',
    '      <p class="ws-script-tag">Server Script</p>',
    '      <p><strong>Where:</strong> a <code>Script</code> in <code>ServerScriptService</code>, or inside a part in <code>Workspace</code>.</p>',
    '      <p><strong>Use it for:</strong> shared game state such as scores, coins, doors that stay open, saving data and deciding who wins.</p>',
    '      <p><strong>Remember:</strong> the server is the referee. Never trust a Local Script with the score or a purchase.</p>',
    '    </div>',
    '    <div class="ws-script-col ws-script-col--local">',
    '      <p class="ws-script-tag">Local Script</p>',
    '      <p><strong>Where:</strong> a <code>LocalScript</code> in <code>StarterPlayerScripts</code>, <code>StarterGui</code> or <code>StarterPack</code>.</p>',
    '      <p><strong>Use it for:</strong> this player\'s input, camera, HUD text, button clicks and sounds or effects that only they need.</p>',
    '      <p><strong>Remember:</strong> a Local Script runs on one device only. Changes stay local unless a <code>RemoteEvent</code> asks the server.</p>',
    '    </div>',
    '  </div>',
    '  <p class="ws-script-banner-foot">In this module: put one shared rule in a <code>Script</code> under <code>ServerScriptService</code>, show it with a <code>LocalScript</code> under <code>StarterPlayerScripts</code>, and link them with a <code>RemoteEvent</code> when the player needs to ask the server.</p>',
    '</aside>'
  ].join('\n');
}

function retiredNoticeHtml(kind, slug, archived) {
  const label = kind === 'canvas' ? 'Roblox canvas' : 'Roblox workshop';
  return [
    '<div id="jvds-retired-notice" role="note" style="max-width:1120px;margin:12px auto 0;padding:10px 16px;border:1.5px solid var(--gold,#c98a2e);background:var(--gold-lt,#faf1e0);color:var(--charcoal,#1a1208);border-radius:10px;font:14px/1.5 Inter,system-ui,sans-serif">',
    `<strong>This ${label} is retired from the curated catalogue.</strong> It stays online so nothing is lost. Start with the six core Roblox projects on the <a href="/workshops/engine-roblox.html" style="color:var(--teal-dk,#457175);font-weight:700">Roblox hub</a> or open the <a href="/workshops/${archived.to}.html" style="color:var(--teal-dk,#457175);font-weight:700">${esc(archived.label)}</a>.`,
    '</div>'
  ].join('\n');
}

function ensureNoindex(html) {
  const tag = '<meta name="robots" content="noindex, nofollow">';
  const re = /<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>/i;
  if (re.test(html)) return html.replace(re, tag);
  const i = html.indexOf('</head>');
  if (i < 0) return html;
  return html.slice(0, i) + tag + '\n' + html.slice(i);
}

function ensureRetiredNotice(html, notice) {
  const re = /<div id="jvds-retired-notice"[\s\S]*?<\/div>\n?/;
  if (re.test(html)) return html.replace(re, notice + '\n');
  const body = html.match(/<body[^>]*>/);
  if (!body) return html;
  const at = body.index + body[0].length;
  return html.slice(0, at) + '\n' + notice + '\n' + html.slice(at);
}

function pruneRobloxSeriesHub(html) {
  let out = html;
  for (const slug of Object.keys(ROBLOX_ARCHIVED)) {
    const archived = ROBLOX_ARCHIVED[slug];
    const cardRe = new RegExp('\\n?[ \\t]*<a href="' + slug + '\\.html" class="ep-card">[\\s\\S]*?<\\/a>[ \\t]*\\n?', 'g');
    out = out.replace(cardRe, '\n');
    if (archived.canvas) {
      const canvasRe = new RegExp('\\n?[ \\t]*<a href="' + archived.canvas + '\\.html"[^>]*>[^<]*<\\/a>', 'g');
      out = out.replace(canvasRe, '');
    }
  }
  out = out
    .replace(/13 free grown-up & child Roblox Studio workshops\. Build an obby, tycoon, simulator, battle game, horror maze, pirate adventure, RPG and a Fall Guys style party game, no experience needed\. Ages 7\+\./g,
      '6 curated Roblox Studio projects (8 guided workshops). Build an obby, tycoon, simulator, battle game, horror maze and a Fall Guys style party game, no experience needed. Ages 7+.')
    .replace(/13 free grown-up & child Roblox Studio workshops\. Build real games together, no experience needed\. Ages 7\+\./g,
      '6 curated Roblox Studio projects (8 guided workshops). Build real games together, no experience needed. Ages 7+.')
    .replace(/13 free grown-up & child Roblox Studio workshops\. Build an obby, tycoon, simulator, battle game, horror maze, pirate adventure, RPG, glitch collapse obby, neon corruption obby and a Fall Guys style party game, no experience needed\. Ages 7\+\./g,
      '6 curated Roblox Studio projects (8 guided workshops). Build an obby, tycoon, simulator, battle game, horror maze and a Fall Guys style party game, no experience needed. Ages 7+.')
    .replace(/0 \/ 13 projects complete/g, '0 / 8 curated modules complete')
    .replace(/Yes, all 13 projects, forever\./g, 'Yes, all 8 curated modules across the six core projects, forever.');
  return out;
}

/* ---------------- engine hub config ---------------- */

function updateEngineHubConfig(config) {
  const roblox = config.engines.find((e) => e.id === 'roblox');
  if (roblox) {
    roblox.install = 'Roblox Studio is a free download and you need a Roblox account to publish. The build canvases run in the browser, and this hub keeps only the six curated projects.';
    roblox.notes = {
      'roblox-obby-workshop': 'The best first Roblox project: platforms, checkpoints and a finish.',
      'roblox-simulator-workshop': 'Collect coins, hatch pets and save progress.',
      'roblox-tycoon-workshop': 'Droppers, cash and upgrades that keep earning.',
      'roblox-horror-workshop': 'A dark maze with keys, doors and one chasing ghost.',
      'roblox-battle-workshop': 'Sword combat, respawns and a shared kill leaderboard.',
      'roblox-sim-lockdown-1-workshop': 'Party Game Episode 1: the lobby and match loop.',
      'roblox-sim-lockdown-2-workshop': 'Party Game Episode 2: three procedural maps.',
      'roblox-sim-lockdown-3-workshop': 'Party Game Episode 3: shove, cull and the final.'
    };
    roblox.sections = [
      {
        id: 'start',
        icon: '🚀',
        kind: 'start',
        install: true,
        title: 'Start here with Roblox',
        blurb: 'Begin with the Obby, then pick from the other core projects: Simulator, Tycoon, Horror Maze, Battle Game and Party Game. Every module includes the Server Script vs Local Script banner.',
        workshops: [
          'roblox-obby-workshop'
        ]
      },
      {
        id: 'curated',
        icon: '🎯',
        install: true,
        title: 'The other four core projects',
        blurb: 'Simulator, Tycoon, Horror Maze and Battle Game complete the curated studio projects. Each card opens a guided workshop with the Server Script vs Local Script banner.',
        workshops: [
          'roblox-simulator-workshop',
          'roblox-tycoon-workshop',
          'roblox-horror-workshop',
          'roblox-battle-workshop'
        ]
      },
      {
        id: 'series-lockdown',
        icon: '🎬',
        kind: 'series',
        install: true,
        title: 'Party Game: SIM LOCKDOWN',
        blurb: 'The sixth curated project, built across three episodes: a Fall Guys style party game with a match loop, procedural maps and a shrinking final.',
        workshops: [
          'roblox-sim-lockdown-1-workshop',
          'roblox-sim-lockdown-2-workshop',
          'roblox-sim-lockdown-3-workshop'
        ]
      }
    ];
    if (roblox.spotlight) {
      roblox.spotlight.note = 'The page builds need nothing installed. Roblox Studio is free and needs a Roblox account. The hub lists only the six core projects.';
      roblox.spotlight.steps = [
        {
          num: '1',
          title: 'Build an obby',
          time: '20 min',
          text: 'Place platforms, add a spawn and make a jump you can finish.',
          href: 'roblox-obby-canvas.html',
          label: 'Build the obby'
        },
        {
          num: '2',
          title: 'Try a simulator',
          time: '25 min',
          text: 'Collect coins and hatch pets in the browser before opening Studio.',
          href: 'roblox-simulator-canvas.html',
          label: 'Build the simulator'
        },
        {
          num: '3',
          title: 'Take it into Roblox Studio',
          time: '30 min',
          text: 'Open the full workshop and build the same game in the real Roblox editor.',
          href: 'roblox-obby-workshop.html',
          label: 'Open Roblox Studio'
        }
      ];
      roblox.spotlight.next = [
        { href: 'roblox-tycoon-workshop.html', label: 'Roblox Tycoon', text: 'Build a shop that earns money over time.' },
        { href: 'roblox-sim-lockdown-1-workshop.html', label: 'Party Game', text: 'Build a Fall Guys style game across three episodes.' }
      ];
    }
    if (roblox.checkpoint && Array.isArray(roblox.checkpoint.steps)) {
      roblox.checkpoint.steps = [
        { href: 'roblox-obby-canvas.html', label: 'Open the obby canvas', text: 'Start here. It teaches platforms, spawn and a first playable obby.' },
        { href: 'roblox-simulator-canvas.html', label: 'Open the simulator canvas', text: 'Next: the simulator adds a collect loop, pets and upgrades.' },
        { href: 'roblox-obby-workshop.html', label: 'Open the Roblox Studio obby', text: 'Next: build the same obby in Roblox Studio.' },
        { href: 'roblox-tycoon-workshop.html', label: 'Open the tycoon', text: 'Next: the tycoon adds a money loop and upgrades.' },
        { href: 'roblox-sim-lockdown-1-workshop.html', label: 'Open the party game', text: 'Then build the match loop across three episodes.' }
      ];
    }
  }

  const pico = config.engines.find((e) => e.id === 'pico-8');
  if (pico) {
    pico.install = 'PICO-8 Education Edition for Web is free in the browser on a Chromebook with no account. The full desktop app is a paid download.';
    pico.lumo = 'Start with a build canvas in the browser, then rebuild the same cart in PICO-8 Education Edition for Web at pico-8-edu.com. Every lesson includes web-mode setup and an 8x8 sprite grid.';
    if (pico.spotlight) {
      pico.spotlight.note = 'Use PICO-8 Education Edition for Web on a Chromebook, or the paid desktop app at home. Every lesson includes web-mode setup and an 8x8 sprite grid.';
    }
  }

  const js = config.engines.find((e) => e.id === 'javascript');
  if (js) {
    js.lumo = 'Start with a build canvas, then follow the My First Browser Game episodes one by one. Every JS workshop has a split-pane live editor with HTML and JavaScript on the left and a live HTML5 canvas on the right, so you can build on a Chromebook with no code editor.';
    if (js.getStarted) {
      js.getStarted.title = 'Two ways to build in your browser';
      js.getStarted.blurb = 'JavaScript is already installed in your browser, so there is nothing to download. Every workshop has a split-pane live editor: type HTML and JavaScript, watch a real HTML5 canvas on the right and press Reset to start again. No VS Code needed.';
      js.getStarted.cards = [
        {
          title: 'Type and run side by side',
          time: 'No setup',
          text: 'Open a workshop and use the split-pane live editor. HTML and JavaScript sit on the left, the live canvas preview on the right, and Reset puts the starter back.',
          href: 'js-flappy-workshop.html',
          label: 'Start the Flappy workshop'
        },
        {
          title: 'Follow the guided steps',
          time: 'No account',
          text: 'Work through each step, press Check to run your code in the page and try the finished demo. It saves on this device.',
          href: 'js-breakout-workshop.html',
          label: 'Open the Breakout workshop'
        }
      ];
    }
  }
  return config;
}

/* ---------------- driver ---------------- */

function readPage(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

let changed = 0;
const stale = [];
const touched = [];

function commit(file, next, original) {
  if (next === original) return;
  touched.push(file);
  if (CHECK) { stale.push(file); return; }
  fs.writeFileSync(path.join(ROOT, file), next);
  changed++;
}

/* JavaScript lessons: split-pane live editor */
for (const slug of Object.keys(JS_LESSONS)) {
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = ensureBodyScript(html, JS_LIVE_TAG);
  html = placeBlock(html, '<!-- WS-JSLIVE:START -->', '<!-- WS-JSLIVE:END -->',
    jsPadInner(slug, JS_LESSONS[slug]), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  commit(file, html, original);
}

/* PICO-8 lessons: web-mode setup and 8x8 sprite grid */
for (const slug of Object.keys(PICO_LESSONS)) {
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = ensureBodyScript(html, PICO_TAG);
  html = placeBlock(html, '<!-- WS-PICO8-LAB:START -->', '<!-- WS-PICO8-LAB:END -->',
    picoLabInner(slug, PICO_LESSONS[slug]), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  commit(file, html, original);
}

/* Roblox curated modules: Server Script vs Local Script banner */
for (const slug of ROBLOX_CURATED) {
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-SCRIPT-BANNER:START -->', '<!-- WS-SCRIPT-BANNER:END -->',
    scriptBannerInner(slug), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  commit(file, html, original);
}

/* Roblox curated Horror Maze: send its next step to the curated Party Game */
{
  const file = 'workshops/roblox-horror-workshop.html';
  const original = readPage(file);
  let html = original
    .replace(/roblox-adventure-workshop\.html/g, 'roblox-sim-lockdown-1-workshop.html')
    .replace(/Episode 6: Island Quest RPG/g, 'Party Game: SIM LOCKDOWN Episode 1')
    .replace(/Episode 6: Island Quest/g, 'Party Game: SIM LOCKDOWN Episode 1')
    .replace(/Ep 6: Adventure/g, 'Party Game: SIM LOCKDOWN')
    .replace(/Build quests, enemies and a reward/g, 'Build the match loop for a Fall Guys style party game')
    .replace(/One more episode to go the big RPG adventure!/g, 'Next up is the Party Game: a three-episode SIM LOCKDOWN build.');
  if (!original.includes('Next up is the Party Game: a three-episode SIM LOCKDOWN build.')
      && original.includes('One more episode')) {
    html = html.replace(/One more episode[^<]*/g, 'Next up is the Party Game: a three-episode SIM LOCKDOWN build.');
  }
  commit(file, html, original);
}

/* Roblox Party Game episode 2: make sure its series nav also links the hub */
{
  const file = 'workshops/roblox-sim-lockdown-2-workshop.html';
  const original = readPage(file);
  let html = original;
  if (!/roblox-series-nav[\s\S]*?href="my-first-roblox-studio-game\.html"[\s\S]*?<\/nav>/.test(html)) {
    const navIdx = html.indexOf('class="roblox-series-nav"');
    const closeIdx = navIdx >= 0 ? html.indexOf('</nav>', navIdx) : -1;
    if (closeIdx >= 0) {
      const link = '<a href="my-first-roblox-studio-game.html" style="display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;border:1.5px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:inherit;text-decoration:none;font-weight:700">All Roblox workshops</a>\n';
      html = html.slice(0, closeIdx) + link + html.slice(closeIdx);
    }
  }
  commit(file, html, original);
}

/* Roblox pruned templates and their canvases: retired notice plus noindex */
for (const slug of Object.keys(ROBLOX_ARCHIVED)) {
  const archived = ROBLOX_ARCHIVED[slug];
  const files = ['workshops/' + slug + '.html'];
  if (archived.canvas) files.push('workshops/' + archived.canvas + '.html');
  for (const file of files) {
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    const original = readPage(file);
    let html = original;
    const kind = file.includes('-canvas.html') ? 'canvas' : 'workshop';
    html = ensureNoindex(html);
    html = ensureRetiredNotice(html, retiredNoticeHtml(kind, slug, archived));
    commit(file, html, original);
  }
}

/* Roblox series hub: only the curated projects are listed */
{
  const file = 'workshops/my-first-roblox-studio-game.html';
  const original = readPage(file);
  commit(file, pruneRobloxSeriesHub(original), original);
}

/* Engine hub config: Roblox curation plus JS/PICO-8 copy */
{
  const file = 'content/engine-hubs.json';
  const original = readPage(file);
  const next = JSON.stringify(updateEngineHubConfig(JSON.parse(original)), null, 2) + '\n';
  commit(file, next, original);
}

if (CHECK) {
  if (stale.length) {
    console.log('track upgrades b: ' + stale.length + ' file(s) out of date: ' + stale.join(', '));
    process.exit(1);
  }
  console.log('track upgrades b: all files in sync (' + touched.length + ' touched this run)');
} else {
  console.log('track upgrades b: updated ' + changed + ' file(s)');
}
