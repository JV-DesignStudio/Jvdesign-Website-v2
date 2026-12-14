#!/usr/bin/env node
/* scripts/externalize-inline-styles.cjs (A3576)
 *
 * Moves HTML style="..." attributes on the Unity, Unreal, Blender and
 * Tinkercad workshop pages into shared classes in
 * style-workshop-engines-shared.css. This keeps the A2506 inline-style budget.
 * Only HTML tag attributes are rewritten; inline JS template strings are left
 * alone (they are not attributes and the gate allows a small remainder).
 *
 *   node scripts/externalize-inline-styles.cjs            # dry run
 *   node scripts/externalize-inline-styles.cjs --apply    # write
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'workshops');
const CSS = path.join(ROOT, 'style-workshop-engines-shared.css');
const GENRES = ['unity', 'unreal', 'blender', 'tinkercad'];
const APPLY = process.argv.includes('--apply');
const VERSION = '3';
const MARK = '/* A3576 externalised inline styles */';

function targets() {
  return fs.readdirSync(WORKSHOPS).filter((f) => /\.html$/.test(f)).filter((f) => {
    if (!GENRES.some((g) => f.startsWith(g + '-'))) return false;
    const c = fs.readFileSync(path.join(WORKSHOPS, f), 'utf8');
    return !(/http-equiv="refresh"/i.test(c) && /Redirecting/i.test(c));
  });
}
function protect(html) {
  const blocks = [];
  const out = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
    blocks.push(m);
    return '\u0000B' + (blocks.length - 1) + '\u0000';
  });
  return { out, blocks };
}
function restore(out, blocks) {
  return out.replace(/\u0000B(\d+)\u0000/g, (_, i) => blocks[+i]);
}
function collect(out, set) {
  const re = /<[a-zA-Z][^>]*>/g;
  let m;
  while ((m = re.exec(out))) {
    const st = m[0].match(/\sstyle="([^"]*)"/);
    if (st) set.add(st[1]);
  }
}
function rewrite(out, map) {
  return out.replace(/<[a-zA-Z][^>]*>/g, (tag) => {
    const st = tag.match(/\sstyle="([^"]*)"/);
    if (!st) return tag;
    const cls = map[st[1]];
    if (!cls) return tag;
    let next = tag.replace(/\sstyle="[^"]*"/, '');
    if (/\sclass="/.test(next)) {
      next = next.replace(/\sclass="([^"]*)"/, (mm, cur) => ' class="' + (cur + ' ' + cls).replace(/\s+/g, ' ').trim() + '"');
    } else {
      next = next.replace(/^<([a-zA-Z][a-zA-Z0-9-]*)/, '<$1 class="' + cls + '"');
    }
    return next;
  });
}

const files = targets();
const values = new Set();
for (const f of files) {
  const { out } = protect(fs.readFileSync(path.join(WORKSHOPS, f), 'utf8'));
  collect(out, values);
}
const sorted = [...values].sort();
const map = {};
sorted.forEach((v, i) => { map[v] = 'wsi4-s' + (i + 1); });
console.log('files', files.length, 'unique HTML style values', sorted.length, '->', Object.keys(map).length + ' classes');
if (!APPLY) {
  sorted.slice(0, 5).forEach((v) => console.log('  ', map[v], '=', v.slice(0, 70)));
  process.exit(0);
}

const backup = path.join(os.tmpdir(), 'jvds-wsi-backup-' + Date.now());
fs.mkdirSync(backup, { recursive: true });
for (const f of files) fs.copyFileSync(path.join(WORKSHOPS, f), path.join(backup, f));
console.log('backup', backup);

let css = fs.readFileSync(CSS, 'utf8');
if (css.includes(MARK)) css = css.slice(0, css.indexOf(MARK)).trimEnd() + '\n';
css += '\n\n' + MARK + '\n';
for (const v of sorted) {
  const decl = v.split(';').map((s) => s.trim()).filter(Boolean).map((s) => (s.includes('!important') ? s : s + ' !important')).join(';');
  css += '.' + map[v] + '{' + decl + '}\n';
}
fs.writeFileSync(CSS, css);

let rewritten = 0;
for (const f of files) {
  const p = path.join(WORKSHOPS, f);
  const html = fs.readFileSync(p, 'utf8');
  const { out, blocks } = protect(html);
  let next = rewrite(out, map);
  next = next.replace(/(style-workshop-engines-shared\.css)(\?v=\d+)?/g, (m, base) => base + '?v=' + VERSION);
  next = restore(next, blocks);
  if (next !== html) { fs.writeFileSync(p, next); rewritten++; }
}
console.log('rewrote', rewritten, 'of', files.length, 'pages; css classes', sorted.length);

// Report any style attributes left outside script/style blocks.
let leftover = 0;
for (const f of files) {
  const { out } = protect(fs.readFileSync(path.join(WORKSHOPS, f), 'utf8'));
  leftover += (out.match(/style="/g) || []).length;
}
console.log('leftover HTML style attributes', leftover);
