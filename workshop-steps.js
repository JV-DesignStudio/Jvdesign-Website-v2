/**
 * Workshop Steps Engine (A3829)
 *
 * Lesson widgets extracted from workshop-canvas-engine.js. Loads the same
 * engine with canvas mode disabled: interactive steps (quiz, fill-in-the-
 * blanks, predict, explain-it-back, parsons, review, progress, XP) all work
 * without a preview iframe.
 *
 * Usage: set window.CW_CONFIG with canvas: false (or omit the gameFrame
 * element) before loading this script. The engine skips preview, transpiler,
 * download, project-export, and canvas chrome.
 *
 * Pages that need the preview iframe should load workshop-canvas-engine.js
 * directly (or workshop-canvas-legacy.js after this file).
 */
'use strict';
(function () {
  var cfg = window.CW_CONFIG;
  if (cfg && cfg.canvas === undefined) cfg.canvas = false;
})();
