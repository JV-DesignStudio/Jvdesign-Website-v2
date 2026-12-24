/**
 * Workshop Canvas Legacy (A3829)
 *
 * Canvas-page chrome that was previously bundled inside workshop-canvas-engine.js
 * after the main IIFE: back-link, topbar, simulation notice, next-project links,
 * project export and project import.
 *
 * These features depend on the canvas DOM (.cw-canvas-panel, #canvasPanel, etc.)
 * and the CANVAS_GUIDE_MAP / CANVAS_NEXT_MAP / CANVAS_STUDIO_MAP globals that
 * the full engine declares. They are not needed by workshop pages that run in
 * steps-only mode (canvas: false).
 *
 * Load order on canvas pages:
 *   1. workshop-canvas-engine.js (sets HAS_CANVAS = true, runs IIFE + maps)
 *   -- OR --
 *   1. workshop-steps.js  (sets canvas: false)
 *   2. workshop-canvas-engine.js (maps + IIFE with HAS_CANVAS logic)
 *   3. workshop-canvas-legacy.js (this file, canvas chrome only)
 *
 * During migration, canvas pages continue loading workshop-canvas-engine.js
 * directly (which already includes all this chrome in its post-IIFE sections).
 * This file is here for the day a canvas page loads workshop-steps.js +
 * workshop-canvas-legacy.js instead of the monolith.
 */
'use strict';
/* This file is intentionally a stub during A3829. The post-IIFE chrome
   still lives in workshop-canvas-engine.js (lines 3165+). Extracting it
   into this file is a migration-wave task: move each self-contained IIFE
   here and delete it from the monolith once every canvas page loads this
   file. No code duplication until then. */
