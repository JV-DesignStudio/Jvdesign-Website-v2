'use strict';
/* Shared helpers for the workshop recovery and runnable-proof gates (A3438).
 * Scope is the tutorial registry in content/workshop-completion.json, filtered
 * to kind === 'workshop' (series hubs and builders are a different pattern).
 * Set JVDS_SITE to run the gates against a copy of the site (negative tests). */
const fs = require('fs');
const path = require('path');

const ROOT = process.env.JVDS_SITE ? path.resolve(process.env.JVDS_SITE) : path.resolve(__dirname, '..');

function loadRegistry() {
  const file = path.join(ROOT, 'content', 'workshop-completion.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')).workshops || [];
}

function readPage(page) {
  return fs.readFileSync(path.join(ROOT, String(page).replace(/^\//, '')), 'utf8');
}

function localFileExists(page, href) {
  const clean = String(href).split('#')[0].split('?')[0];
  if (!clean || /^https?:|^mailto:|^data:|^blob:|^#/.test(clean)) return false;
  const base = path.dirname(path.join(ROOT, page));
  const cands = clean.startsWith('/')
    ? [path.join(ROOT, clean.slice(1))]
    : [path.resolve(base, clean), path.join(ROOT, clean)];
  return cands.some((f) => fs.existsSync(f) && fs.statSync(f).isFile());
}

function inlineScripts(page, src) {
  const out = [];
  const re = /<script[^>]+src=["']([^"']+\.js)[^"']*["']/g;
  let m;
  while ((m = re.exec(src))) {
    const href = m[1];
    if (/^https?:/.test(href)) continue;
    const f = href.startsWith('/') ? path.join(ROOT, href.slice(1)) : path.resolve(path.dirname(path.join(ROOT, page)), href);
    if (fs.existsSync(f)) out.push(f);
  }
  return out;
}

function hasExistingEngineProject(page, src) {
  for (const f of [path.join(ROOT, page), ...inlineScripts(page, src)]) {
    let txt;
    try { txt = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const m = txt.match(/engineProject\s*:\s*\{[^}]*?href\s*:\s*['"]([^'"]+)['"]/);
    if (m && localFileExists(page, m[1])) return true;
  }
  return false;
}

function hasExistingDownload(page, src) {
  const re = /href=["']([^"'#?]+\.(?:zip|glb|blend|obj|gltf|fbx|stl))(?:\?[^"']*)?["']/gi;
  let m;
  while ((m = re.exec(src))) if (localFileExists(page, m[1])) return true;
  return false;
}

const RECOVERY = /<!--\s*WS-STUCK:START\s*-->|class="ws-stuck"|class="stuck-section"|Stuck\?/i;
const FINISH = /<!--\s*WS-FINISH:START\s*-->|class="ws-finish"|finishBanner|finish-banner|id=["']wsFinish["']|class="ws-keep|<!--\s*WS-EXPORT:START\s*-->|class="ws-export/i;
// A canvas build-along finishes through the shared canvas engine (all steps done,
// the game runs on its own and the engine shows .cw-next). That is a real finish
// moment even when the page has no static finish banner.
const CANVAS_FINISH = /workshop-canvas-engine\.js|CW_CONFIG|id="stepsPanel"|class="cw-step/;

function hasRecovery(src) { return RECOVERY.test(src); }
function hasFinish(src) { return FINISH.test(src) || CANVAS_FINISH.test(src); }

function hasProof(entry, src) {
  const canvas = /workshop-canvas-engine\.js|CW_CONFIG|id="stepsPanel"|class="cw-step/.test(src);
  const canvasEl = /<canvas\b/i.test(src);
  const editor = /class="[^"]*(cw-editor|code-editor|editor)[^"]*"/i.test(src) || (/<textarea/i.test(src) && /<pre|<code/i.test(src));
  const builder = entry.mode === 'builder' && (entry.hasFinishBanner || /<!--\s*WS-FINISH:START\s*-->/.test(src) || /id="wsFinish"/.test(src));
  const exportKeep = /<!--\s*WS-EXPORT:START\s*-->|class="ws-export"|class="ws-keep/i.test(src);
  return canvas || canvasEl || editor || builder || exportKeep || hasExistingDownload(entry.page, src) || hasExistingEngineProject(entry.page, src);
}

module.exports = { ROOT, loadRegistry, readPage, hasRecovery, hasFinish, hasProof, localFileExists };
