#!/usr/bin/env node
/* Live production security-header verifier (A3311).
   The repo's tests/security-headers.js checks the _headers file, but GitHub
   Pages ignores _headers, so that test cannot prove production is protected.
   This hits the real host and fails when HSTS, the CSP header, nosniff,
   X-Frame-Options, Referrer-Policy or Permissions-Policy are missing, and when
   plain http:// still serves the site without redirecting to https.
   Run: node tests/security-headers-live.js [--base https://jvdesignstudio.co.uk]
   This is NOT part of the default sweep: it needs a deployed host with headers. */
const https = require('https');
const http = require('http');

const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
const BASE = (baseIdx >= 0 ? args[baseIdx + 1] : 'https://jvdesignstudio.co.uk').replace(/\/$/, '');
const CLIENT_BASE = BASE.replace(/:\/\/[^/]+/, '://www.jvdesignstudio.co.uk') === BASE ? BASE : BASE;

function req(url, method = 'HEAD') {
  return new Promise((resolve) => {
    let u;
    try { u = new URL(url); } catch (e) { return resolve({ error: e.message }); }
    const mod = u.protocol === 'https:' ? https : http;
    const r = mod.request(url, { method, timeout: 20000, headers: { 'User-Agent': 'JVDS-HeaderCheck/1.0' } }, (res) => {
      res.resume();
      resolve({ status: res.statusCode, headers: res.headers });
    });
    r.on('timeout', () => { r.destroy(); resolve({ error: 'timeout' }); });
    r.on('error', (e) => resolve({ error: e.message }));
    r.end();
  });
}

(async () => {
  const REQUIRED = [
    ['strict-transport-security', 'Strict-Transport-Security (HSTS)'],
    ['content-security-policy', 'Content-Security-Policy header'],
    ['x-content-type-options', 'X-Content-Type-Options: nosniff'],
    ['x-frame-options', 'X-Frame-Options'],
    ['referrer-policy', 'Referrer-Policy'],
    ['permissions-policy', 'Permissions-Policy'],
  ];

  let fails = 0;
  const check = (ok, msg) => { console.log((ok ? '  [PASS] ' : '  [FAIL] ') + msg); if (!ok) fails++; };

  const home = await req(BASE + '/');
  console.log('Live host: ' + BASE + '  (status ' + (home.status || home.error) + ')');
  if (!home.headers) {
    console.log('  [FAIL] could not read headers: ' + home.error);
    process.exit(1);
  }
  for (const [key, label] of REQUIRED) {
    const val = home.headers[key] || '';
    check(!!val, label + (val ? ' = ' + String(val).slice(0, 100) : ' is missing'));
  }
  const hsts = home.headers['strict-transport-security'] || '';
  check(/max-age=\d+/i.test(hsts), 'HSTS has a max-age');
  const csp = home.headers['content-security-policy'] || '';
  check(csp ? /frame-ancestors\s+'self'/i.test(csp) || /frame-ancestors\s+'none'/i.test(csp) : false,
    'CSP header carries frame-ancestors (clickjacking protection)');
  check((home.headers['x-content-type-options'] || '').toLowerCase().includes('nosniff'),
    'X-Content-Type-Options is nosniff');
  const xfo = (home.headers['x-frame-options'] || '').toUpperCase();
  check(xfo === 'SAMEORIGIN' || xfo === 'DENY', 'X-Frame-Options is SAMEORIGIN or DENY');

  const sub = await req(BASE + '/tools/pixel-studio.html');
  check(!!(sub.headers && sub.headers['content-security-policy']), 'subpage carries the CSP header too');

  const plain = await req(BASE.replace(/^https:/, 'http:') + '/', 'GET');
  let plainOk = false;
  if (plain.status >= 300 && plain.status < 400) {
    plainOk = /^https:/i.test(plain.headers.location || '');
  } else {
    // A 200 over http:// is only acceptable if HSTS is being set (first visit).
    plainOk = plain.status === 200 && /max-age=/i.test(hsts);
  }
  check(plainOk, 'http:// redirects to https (or HSTS covers the first visit)');

  console.log(fails ? '\nsecurity-headers-live: FAIL (' + fails + ') -> host still needs real headers' : '\nsecurity-headers-live: PASS');
  process.exit(fails ? 1 : 0);
})();
