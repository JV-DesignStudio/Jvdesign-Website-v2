// pages/privacy-policy.html HTTP smoke test (A3275).
//
// The policy is part of the storage release gate: when a tool starts saving
// something new on the device, the policy has to name it. This serves the page
// and checks the key sections are present, without needing a browser.
//
// Run: node tests/privacy-policy-http.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
};

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('missing ' + rel); }
    res.writeHead(200, { 'Content-Type': rel.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;

  const page = await new Promise((resolve, reject) => {
    http.get(base + '/pages/privacy-policy.html', (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });

  check('privacy policy serves over HTTP', page.status === 200, String(page.status));
  check('policy describes localStorage', /localStorage/i.test(page.body));
  check('policy names the Bug Hunter Guide search note', /Bug Hunter Guide/i.test(page.body));
  check('policy names Google Analytics (GA4)', /Google Analytics \(GA4\)/i.test(page.body));
  check('policy names Formspree', /Formspree/i.test(page.body));
  check('policy links the per-app policies', /arcade-privacy/.test(page.body));

  server.close();
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPRIVACY POLICY HTTP CHECKS PASSED');
})().catch((error) => { console.error(error); server.close(); process.exit(1); });
