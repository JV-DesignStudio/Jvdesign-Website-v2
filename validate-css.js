#!/usr/bin/env node
/*
 * validate-css.js - detects inline <style> blocks that fail to parse, and
 * enforces the CSS sprawl gate (A1637): blocks new bespoke style-*.css files
 * and new hardcoded hex values in inline <style> blocks.
 *
 * Brace corruption (a rule missing its closing "}") makes the browser silently
 * collapse or drop most of a stylesheet, so a page renders with no theme while
 * looking fine to a static check. This loads every page in a headless browser
 * (ground truth) and flags any inline <style> whose parsed rule count is far
 * below the number of rule-opening braces in its source - the signature of the
 * mugen-workshop / mugen-ai-workshop corruption.
 *
 * A purely static brace count is NOT reliable here: pages with large inline
 * <script> blocks (the 3D builders) fool it. The live cssRules count does not.
 *
 * Runner mirrors validate-js.js: random port, a small worker pool, and a
 * guaranteed cleanup so a stuck browser or held port can never wedge the
 * pipeline (A717). The old fixed port 8977 + one newPage per page meant a
 * second run, or ~390 pages loaded sequentially, blew the 120s step budget.
 *
 * Exit 1 if any block looks broken. Run: node validate-css.js  (npm run validate:css)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const { IGNORE_DIRS } = require('./scripts/lib/paths');
const ROOT = __dirname;
const PORT = 0; // random available port, never collides with another run
const CONCURRENCY = 5;
const GATE_ONLY = process.argv.includes('--gate-only');

/* ── Sprawl gate (A1637) ────────────────────────────────────────────────────
 * css-gate-baseline.json records the allowed set of bespoke style-*.css files
 * and the ceiling on unique hex values in inline <style> blocks.
 * Any PR that adds a new style-*.css file not in that list, or pushes the
 * inline hex count above the ceiling, fails the build here.
 * To legitimately add a new stylesheet or token, run:
 *   node scripts/update-css-baseline.js
 * and commit the updated baseline alongside the new file.
 * ────────────────────────────────────────────────────────────────────────── */
function runSprawlGate(pages) {
  const baselinePath = path.join(ROOT, 'css-gate-baseline.json');
  if (!fs.existsSync(baselinePath)) return; // skip if baseline not yet created
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const allowedSheets = new Set(baseline.bespoke_stylesheets || []);
  const hexCeiling = baseline.inline_hex_unique_count || 0;

  // Check for new bespoke style-*.css files
  const cssProblems = [];
  function walkCss(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (!IGNORE_DIRS.has(e.name)) walkCss(full); continue; }
      const assetsPath = path.sep + 'assets' + path.sep + 'css' + path.sep;
      if (/^style-.+\.css$/.test(e.name) && !full.includes(assetsPath)) {
        const rel = path.relative(ROOT, full).split(path.sep).join('/');
        if (!allowedSheets.has(rel)) cssProblems.push(rel);
      }
    }
  }
  walkCss(ROOT);

  // Count inline hex values
  const hexSet = new Set();
  const styleRe = /<style[^>]*>([\s\S]*?)<\/style>/g;
  const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
  for (const fp of pages) {
    const src = fs.readFileSync(fp, 'utf8');
    let m;
    styleRe.lastIndex = 0;
    while ((m = styleRe.exec(src))) {
      HEX.lastIndex = 0;
      let h;
      while ((h = HEX.exec(m[1]))) hexSet.add(h[0].toLowerCase());
    }
  }

  const gateProblems = [];
  if (cssProblems.length) {
    gateProblems.push(`${cssProblems.length} new bespoke stylesheet(s) not in css-gate-baseline.json:`);
    cssProblems.forEach(f => gateProblems.push('  ' + f));
    gateProblems.push('  Run: node scripts/update-css-baseline.js  to allowlist after review.');
  }
  if (hexSet.size > hexCeiling) {
    gateProblems.push(`Inline hex count rose from ${hexCeiling} to ${hexSet.size} (+${hexSet.size - hexCeiling}).`);
    gateProblems.push('  Use --jv-* tokens from assets/css/tokens.css instead of raw hex.');
    gateProblems.push('  Run: node scripts/update-css-baseline.js  if the new hex is intentional.');
  }
  if (gateProblems.length) {
    console.log(`✗ validate-css sprawl gate: ${gateProblems.length > 1 ? 'multiple issues' : '1 issue'}:\n`);
    gateProblems.forEach(p => console.log('  ' + p));
    process.exit(1);
  }
}
const IGNORE = IGNORE_DIRS;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg',
  '.pdf': 'application/pdf', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!IGNORE.has(e.name)) out = out.concat(walk(path.join(dir, e.name))); }
    else if (e.name.endsWith('.html')) out.push(path.join(dir, e.name));
  }
  return out;
}

/* ── Static pre-pass ────────────────────────────────────────────────────────
 * Catches corruption signatures the live cssRules ratio can't see:
 *   1. Orphaned custom-property declarations , a lost ':root {' opener leaves
 *      "--var: value;" pairs at brace depth 0. Browsers silently discard them,
 *      so tokens vanish while the sheet still "parses".
 *   2. Unbalanced braces per <style> block (comment/string aware).
 * Returns a list of problem strings for the file.
 * ────────────────────────────────────────────────────────────────────────── */
const DECL_RE = /^--[a-zA-Z][\w-]*\s*:/;
function skipComment(s, i) {
  const end = s.indexOf('*/', i + 2);
  return end === -1 ? s.length : end + 2;
}
function skipString(s, i) {
  const q = s[i]; i++;
  while (i < s.length) {
    if (s[i] === '\\') { i += 2; continue; }
    if (s[i] === q) { i++; break; }
    i++;
  }
  return i;
}
// NB: callers use while-loops with explicit index management , skipString/
// skipComment return the index just past the token, so a for-loop's auto-
// increment would swallow the char after a string's closing quote.
function staticStyleChecks(css) {
  const problems = [];
  let depth = 0, i = 0;
  const n = css.length;
  const lineAt = pos => css.slice(0, pos).split('\n').length;
  while (i < n) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') { i = skipComment(css, i); continue; }
    if (c === '"' || c === "'") { i = skipString(css, i); continue; }
    if (c === '{') { depth++; i++; continue; }
    if (c === '}') { depth--; i++; continue; }
    // depth-0 custom-property declaration whose preceding char isn't part of
    // an identifier (avoids false positives on BEM names like .block--mod)
    const prevCh = i > 0 ? css[i - 1] : ' ';
    if (depth === 0 && c === '-' && css[i + 1] === '-' && !/[\w-]/.test(prevCh) && DECL_RE.test(css.slice(i, i + 120))) {
      problems.push(`orphaned declaration at style-line ${lineAt(i)} (missing ':root {' opener?)`);
      break; // one report per block is enough
    }
    i++;
  }
  if (depth !== 0) problems.push(`unbalanced braces (depth ${depth})`);
  return problems;
}

(async () => {
  // ── Static pre-pass (fast, no browser) ──
  const pages = walk(ROOT);
  runSprawlGate(pages);
  const styleRe = /<style[^>]*>([\s\S]*?)<\/style>/g;
  const staticBroken = [];
  for (const fp of pages) {
    const rel = path.relative(ROOT, fp).replace(/\\/g, '/');
    const src = fs.readFileSync(fp, 'utf8');
    let m;
    while ((m = styleRe.exec(src))) {
      for (const p of staticStyleChecks(m[1])) {
        staticBroken.push(`${rel}  <style>  ${p}`);
      }
    }
  }
  if (staticBroken.length) {
    console.log(`✗ validate-css: ${staticBroken.length} static CSS problem(s):\n`);
    staticBroken.forEach(b => console.log('  ' + b));
    process.exit(1);
  }

  if (GATE_ONLY) {
    console.log('✓ validate-css: sprawl gate and static checks passed (browser parse skipped)');
    process.exit(0);
  }

  const files = pages.map(f => path.relative(ROOT, f).split(path.sep).join('/'));

  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  try {
    await new Promise((resolve, reject) => server.listen(PORT, resolve).on('error', reject));
  } catch (e) {
    console.error(`✗ validate-css: could not start local server: ${e.message}`);
    process.exit(2);
  }
  const actualPort = server.address().port;

  let browser;
  try {
    browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  } catch (e) {
    server.close();
    console.error('✗ validate-css: puppeteer launch failed:', e.message);
    process.exit(2);
  }

  const broken = [];
  const queue = files.slice();

  const workers = Array.from({ length: CONCURRENCY }, async () => {
    const page = await browser.newPage();
    for (;;) {
      const rel = queue.pop();
      if (!rel) break;
      try {
        await page.goto(`http://localhost:${actualPort}/${rel}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        const blocks = await page.evaluate(() => {
          // Count only top-level rule-opening braces. Nested braces inside
          // @keyframes/@media would otherwise look like corruption.
          const topOpens = (t) => { let d = 0, n = 0; for (const ch of t) { if (ch === '{') { if (d === 0) n++; d++; } else if (ch === '}') { if (d > 0) d--; } } return n; };
          return [...document.querySelectorAll('style')].map((st, i) => {
            const opens = topOpens(st.textContent);
            let rules = -1;
            try { rules = st.sheet ? st.sheet.cssRules.length : -1; } catch (e) { rules = -2; }
            return { i, opens, rules };
          });
        });
        for (const b of blocks) {
          // Only meaningful for non-trivial blocks. Corruption signature: many
          // opening braces but almost no parsed rules.
          if (b.opens >= 8 && b.rules >= 0 && b.rules < b.opens * 0.35) {
            broken.push(`${rel}  <style#${b.i}>  ${b.rules} rules parsed from ${b.opens} opening braces`);
          }
        }
      } catch (e) {
        const msg = String(e.message || e);
        // Redirect pages (meta-refresh / JS location change) tear down the
        // execution context mid-navigation; that is not CSS corruption.
        if (/Execution context was destroyed|ERR_ABORTED|Navigating frame was detached|Target closed/i.test(msg)) {
          continue;
        }
        broken.push(`${rel}  LOAD_ERROR: ${msg.slice(0, 60)}`);
      }
    }
    await page.close();
  });

  try {
    await Promise.all(workers);
  } finally {
    try { await browser.close(); } catch {}
    try { await new Promise(r => server.close(r)); } catch {}
  }

  if (!broken.length) {
    console.log(`✓ validate-css: ${files.length} pages, all inline <style> blocks parse cleanly.`);
    process.exit(0);
  }
  console.log(`✗ validate-css: ${broken.length} broken inline <style> block(s):\n`);
  broken.forEach(b => console.log('  ' + b));
  process.exit(1);
})();
