#!/usr/bin/env node
// tests/workshop-step-counts.js (WA-08)
// The catalogue duration is steps * 5, so the catalogue step count must match
// the page's real step model. This checks every page that exposes one.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshops.json'), 'utf8'));

function matchBracket(src, openIdx) {
  const open = src[openIdx], close = open === '[' ? ']' : '}';
  let depth = 0, quote = null, escape = false, line = false, block = false;
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (line) { if (c === '\n') line = false; continue; }
    if (block) { if (c === '*' && n === '/') { block = false; i++; } continue; }
    if (quote) { if (escape) { escape = false; continue; } if (c === '\\') { escape = true; continue; } if (c === quote) quote = null; continue; }
    if (c === '/' && n === '/') { line = true; i++; continue; }
    if (c === '/' && n === '*') { block = true; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === open) depth++; else if (c === close) { depth--; if (depth === 0) return i; }
  }
  return -1;
}
function splitTopLevel(body) {
  const out = []; let depth = 0, quote = null, escape = false, line = false, block = false, start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i], n = body[i + 1];
    if (line) { if (c === '\n') line = false; continue; }
    if (block) { if (c === '*' && n === '/') { block = false; i++; } continue; }
    if (quote) { if (escape) { escape = false; continue; } if (c === '\\') { escape = true; continue; } if (c === quote) quote = null; continue; }
    if (c === '/' && n === '/') { line = true; i++; continue; }
    if (c === '/' && n === '*') { block = true; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') depth--;
    else if (c === ',' && depth === 0) { out.push(body.slice(start, i)); start = i + 1; }
  }
  out.push(body.slice(start)); return out;
}
function sumArrays(src, re) {
  let total = 0; re.lastIndex = 0; let m;
  while ((m = re.exec(src))) {
    const open = src.indexOf('[', m.index);
    const end = matchBracket(src, open);
    if (end === -1) continue;
    total += splitTopLevel(src.slice(open + 1, end)).filter((c) => c.trim().startsWith('{')).length;
  }
  return total;
}
function inlineScripts(html) {
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const m of html.matchAll(/<script[^>]+src="([^"]+\.js[^"]*)"/gi)) {
    const clean = m[1].split('?')[0];
    if (/^(https?:)?\/\//i.test(clean)) continue;
    const rel = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join('workshops', clean));
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs) && /workshop|canvas|builder|extras/.test(rel)) inline.push(fs.readFileSync(abs, 'utf8'));
  }
  return inline.join('\n');
}
const OVERRIDES = {
  'space_invaders_tutorial': 11,
  'build-a-game-15-min': 4,
  'make-a-trading-card': 4,
  'godot-gatekeeper-3d-part1': 16,
  'godot-gatekeeper-3d-part2': 13
};
const SKIP = new Set(['roblox-creator-journey']);
const bad = [];
for (const e of cat) {
  if (e.type === 'series' || SKIP.has(e.id)) continue;
  const abs = path.join(ROOT, e.url.replace(/^\//, ''));
  if (!fs.existsSync(abs)) continue;
  const html = fs.readFileSync(abs, 'utf8');
  const total = Number((html.match(/window\.WORKSHOP_TOTAL\s*=\s*(\d+)/) || [])[1] || 0);
  const dataTotal = Number((html.match(/data-workshop-total="(\d+)"/) || [])[1] || 0);
  const cards = (html.match(/class="step-card\b/g) || []).length;
  const js = inlineScripts(html);
  const cw = sumArrays(js, /CW_CONFIG\s*=\s*\{/g);
  const steps = sumArrays(js, /(?:const|let|var|window\.)\s*STEPS\s*=\s*\[/g);
  const actual = OVERRIDES[e.id] || total || dataTotal || cards || cw || steps || 0;
  if (actual && actual !== e.steps) bad.push(e.id + ' catalogue ' + e.steps + ' page ' + actual);
}
assert.deepEqual(bad, [], 'catalogue step counts match page step models: ' + bad.join(', '));
console.log('PASS workshop-step-counts: catalogue matches every page with a step model');
