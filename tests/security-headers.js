#!/usr/bin/env node
// tests/security-headers.js (A781): production security headers + redirects gate.
//
// Checks the repo delivers what it can without DNS/host access:
//  1. _headers is production-ready (no NOT APPLIED marker) and carries HSTS,
//     X-Content-Type-Options, X-Frame-Options SAMEORIGIN, Referrer-Policy,
//     Permissions-Policy and a CSP whose frame rules allow the site's own
//     same-origin game wrappers, workshop srcdoc previews and YouTube/itch
//     embeds (frame-ancestors 'self', frame-src allowlist; DENY/'none'
//     would break Play/Create, see games/lumo-dash-page.html).
//  2. _redirects is production-ready with at least one working 301 whose
//     target exists, and tool stubs match redirects.json (A670).
//  3. Every full HTML page carries the meta CSP + referrer fallback (GitHub
//     Pages ignores _headers), exactly once, in sync with _headers.
// Exit 0 PASS, 1 FAIL with [FAIL] lines.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let fails = 0;
const ok = (m) => console.log('  [OK] ' + m);
const fail = (m) => { fails++; console.log('  [FAIL] ' + m); };

// --- 1. _headers ---
const headers = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');
if (/NOT APPLIED/.test(headers)) fail('_headers still carries a NOT APPLIED marker');
else ok('_headers has no NOT APPLIED marker');
for (const h of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Content-Security-Policy']) {
  if (headers.includes(h)) ok('_headers carries ' + h);
  else fail('_headers missing ' + h);
}
if (/X-Frame-Options:\s*SAMEORIGIN/.test(headers)) ok('X-Frame-Options SAMEORIGIN (DENY would break same-origin game wrappers)');
else fail('X-Frame-Options must be SAMEORIGIN');
const cspLine = headers.split('\n').find((l) => l.includes('Content-Security-Policy')) || '';
const csp = cspLine.replace(/^\s*Content-Security-Policy:\s*/, '').trim();
for (const d of ["default-src 'self'", "script-src", 'frame-ancestors', 'frame-src', "object-src 'none'", "base-uri 'self'"]) {
  if (csp.includes(d)) ok('header CSP has ' + d);
  else fail('header CSP missing ' + d);
}
if (csp.includes("frame-ancestors 'self'")) ok("header CSP frame-ancestors 'self'");
else fail("header CSP frame-ancestors must be 'self' ('none' blocks same-origin game wrappers)");
if (csp.includes("frame-src 'none'")) fail("header CSP frame-src 'none' blocks game wrappers + workshop previews + video embeds");
else ok('header CSP frame-src allows same-origin + video/itch embeds');
for (const host of ['https://www.youtube.com', 'https://itch.io']) {
  if (csp.includes(host)) ok('header CSP frame-src allows ' + host);
  else fail('header CSP frame-src missing ' + host);
}
// A798: runtime third parties the tools really use (blocked by the first
// A781 draft, caught by tests/arcade-game-maker-smoke.js). Phaser default
// sprites and the is.gd shortener fetch over connect-src; the footer
// newsletter posts to Formspree.
for (const host of ['https://labs.phaser.io', 'https://is.gd']) {
  if (csp.includes(host)) ok('header CSP allows runtime host ' + host);
  else fail('header CSP missing runtime host ' + host);
}
// A781: third-party script CDNs are gone (JSZip, es-module-shims, gifenc,
// web-vitals are self-hosted under /assets/vendor). Guard against regressions.
for (const host of ['https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net', 'https://unpkg.com']) {
  if (csp.includes(host)) fail('header CSP still trusts third-party CDN ' + host);
  else ok('header CSP does not trust third-party CDN ' + host);
}
// img-src / media-src must be an explicit allowlist, never a bare https: wildcard
// (a blanket https: lets any host be an image probe / exfil channel).
for (const d of ['img-src', 'media-src']) {
  const m = new RegExp(d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ([^;]*);').exec(csp);
  if (m && /(^|\s)https:(\s|$)/.test(m[1].trim())) fail('header CSP ' + d + ' uses a bare https: wildcard');
  else ok('header CSP ' + d + ' is an explicit allowlist');
}
if (csp.includes("form-action 'self' https://formspree.io")) ok('header CSP form-action allows the newsletter');
else fail('header CSP form-action must allow https://formspree.io');

// --- 2. _redirects ---
const redirects = fs.readFileSync(path.join(ROOT, '_redirects'), 'utf8');
if (/NOT APPLIED|ignores this file/.test(redirects)) fail('_redirects still carries a NOT APPLIED marker');
else ok('_redirects has no NOT APPLIED marker');
const rules = redirects.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const ruleMap = new Map();
for (const r of rules) {
  const [from, to] = r.split(/\s+/);
  if (from && to && from.startsWith('/')) ruleMap.set(from, to);
}
const targetExists = (to, seen = new Set()) => {
  const clean = to.replace(/^\//, '').split('#')[0].split('?')[0];
  const file = path.join(ROOT, clean);
  const fileHtml = file.endsWith('.html') ? file : file + '.html';
  if (fs.existsSync(file) || fs.existsSync(fileHtml)) return true;
  if (seen.has(to)) return false;
  seen.add(to);
  const next = ruleMap.get(to);
  return next ? targetExists(next, seen) : false;
};
const r301 = rules.filter((l) => /\s301!?(\s|$)/.test(l));
if (r301.length >= 1) ok(r301.length + ' 301 rule(s), e.g. ' + r301[0].split(/\s+/).slice(0, 2).join(' -> '));
else fail('no 301 rule in _redirects');
for (const r of r301) {
  const to = r.split(/\s+/)[1];
  if (targetExists(to)) ok('redirect target exists: ' + to);
  else fail('redirect target missing: ' + to);
}
try {
  const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'redirects.json'), 'utf8')).redirects;
  for (const [from, entry] of Object.entries(reg)) {
    const want = '/' + from + ' /' + entry.to + ' 301';
    if (redirects.includes('/' + from) && redirects.includes('/' + entry.to)) ok('tools stub mirrored: ' + want);
    else fail('tools stub missing from _redirects: ' + want);
  }
} catch (e) { fail('redirects.json unreadable: ' + e.message); }

// --- 3. meta CSP + referrer on every full page ---
function walk(d, out) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === '.git' || e.name === 'tmp') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
const pages = walk(ROOT, []).filter((p) => !p.includes(path.sep + 'partials' + path.sep));
// assets/canvas-preview.html is the canvas preview host (A1717). It must stay
// free of any CSP so its sandboxed stage can run learner code inline; it is not
// a content page. See scripts/canvas-preview.html + tests/canvas-preview-runtime.js.
const SANDBOX_HOSTS = new Set(['assets/canvas-preview.html', 'assets/preview-host.html']);
// These are not public content pages and intentionally carry no meta CSP:
// generated finished-build demos (standalone play pages, A3101), the vendored
// Godot web editor, and private social/newsletter drafts.
// jvdesignstudio/sandbox/runner.html (A3248) is the learner-code sandbox host:
// it runs eval/new Function inside a sandboxed, opaque-origin iframe, so it
// carries a deliberately locked-down default-src 'none' CSP instead of the site
// policy. Like assets/canvas-preview.html it must not adopt the shared CSP.
const NO_CSP_BY_DESIGN = ['workshops/demos/', 'workshops/godot-lab/editor/', 'social-posts/', 'jvdesignstudio/sandbox/'];
const relPath = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const contentPages = pages.filter((p) => {
  const rel = relPath(p);
  if (SANDBOX_HOSTS.has(rel)) return false;
  return !NO_CSP_BY_DESIGN.some((dir) => rel.startsWith(dir));
});
let withCsp = 0;
const missing = [];
const dupes = [];
for (const p of contentPages) {
  const s = fs.readFileSync(p, 'utf8');
  if (!s.includes('<head')) continue; // fragment, not a full page
  const count = (s.match(/<meta[^>]*http-equiv=["']Content-Security-Policy["']/gi) || []).length;
  if (count === 0) { missing.push(path.relative(ROOT, p)); continue; }
  if (count > 1) { dupes.push(path.relative(ROOT, p)); continue; }
  withCsp++;
  const m = s.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/);
  const meta = m ? m[1] : '';
  if (meta.includes('frame-ancestors')) {
    fail('meta CSP must not carry frame-ancestors in ' + path.relative(ROOT, p) + ' (browsers ignore it in <meta> and log noise)');
  } else if (!meta.includes("frame-src 'self'") || meta.includes("frame-src 'none'")) {
    fail('stale meta CSP in ' + path.relative(ROOT, p));
  }
  if (!s.includes('name="referrer"')) fail('missing referrer meta in ' + path.relative(ROOT, p));
}
if (missing.length) fail('pages without meta CSP (' + missing.length + '): ' + missing.slice(0, 5).join(', '));
else ok('meta CSP on ' + withCsp + ' full pages (more than the homepage)');
if (dupes.length) fail('duplicate meta CSP in: ' + dupes.slice(0, 5).join(', '));
else ok('no duplicate meta CSP');
if (!csp || !pages.length) fail('empty inputs');
else {
  // Meta fallback equals the header CSP minus frame-ancestors (meta-ignored, logs noise).
  const expectedMeta = csp.replace(/frame-ancestors 'self';\s*/g, '');
  const sample = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/);
  // Inline-script hashes are page-specific and cannot live in _headers, so a page
  // meta spells script-src as 'sha256-...' hashes where _headers spells it as
  // 'unsafe-inline' (the only form a shared header can carry). Both mean "run the
  // page's own inline scripts", so normalise just the script-src directive: drop
  // the hashes and unsafe-inline, then compare every other directive exactly.
  const normalizeScriptSrc = (policy) =>
    policy.replace(/\bscript-src\s+[^;]*/, (dir) =>
      dir.replace(/'sha256-[^']*'/g, '').replace(/'unsafe-inline'/g, '').replace(/\s+/g, ' ')
    ).replace(/\s+/g, ' ').trim();
  const sampledPolicy = sample ? normalizeScriptSrc(sample[1]) : null;
  if (sampledPolicy && sampledPolicy === normalizeScriptSrc(expectedMeta)) ok('index.html meta CSP matches _headers CSP (minus frame-ancestors)');
  else fail('index.html meta CSP differs from _headers CSP');
}

// --- 4. single policy: partial + stub template match _headers (minus frame-ancestors) ---
const expectedMeta = csp.replace(/frame-ancestors 'self';\s*/g, '');
for (const src of ['partials/head-icons.html', 'scripts/generate-redirect-stubs.js']) {
  const body = fs.readFileSync(path.join(ROOT, src), 'utf8');
  const m = body.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/);
  if (m && m[1] === expectedMeta) ok(src + ' meta CSP matches _headers');
  else fail(src + ' meta CSP differs from _headers');
}

console.log(fails ? '\nsecurity-headers: FAIL (' + fails + ')' : '\nsecurity-headers: PASS');
process.exit(fails ? 1 : 0);
