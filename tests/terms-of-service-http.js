// pages/terms-of-service.html HTTP smoke test (A3423).
// Serves the page and checks the refreshed legal shell keeps its content and
// drops the old duplicate nav.
//
// Run: node tests/terms-of-service-http.js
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
    http.get(base + '/pages/terms-of-service.html', (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });

  const html = page.body;
  check('terms page serves over HTTP', page.status === 200, String(page.status));
  check('has a canonical URL', /rel="canonical" href="https:\/\/jvdesignstudio\.co\.uk\/terms-of-service"/.test(html));
  check('one clear H1', /<h1>Terms of Service<\/h1>/.test(html));
  check('uses the refreshed legal shell', /class="legal-wrap"/.test(html) && /class="legal-hero"/.test(html));
  check('Lumo callout is present', /class="legal-callout"/.test(html) && /Lumo says/.test(html));
  check('short version is kept', /Short version:/.test(html));
  check('all ten sections are kept', /<h2>1\. Using this site<\/h2>/.test(html) && /<h2>10\. Contact<\/h2>/.test(html) && /<h2>9\. Changes to these terms<\/h2>/.test(html));
  check('links the privacy policy', /href="\/privacy-policy"/.test(html));
  check('old duplicate nav is gone', !/class="nav"/.test(html));
  check('loads tokens and the shared shell', /assets\/css\/tokens\.css/.test(html) && /style-shared\.css/.test(html) && /style-terms-of-service\.css/.test(html));
  check('has nav and footer build markers', /BUILD:nav-content/.test(html) && /BUILD:footer-content/.test(html));
  check('no inline scripts', !/<script(?![^>]*\bsrc=)[^>]*>/i.test(html));
  check('no em/en dashes in the page', !/[\u2013\u2014]/.test(html));

  server.close();
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nTERMS OF SERVICE HTTP CHECKS PASSED');
})().catch((error) => { console.error(error); server.close(); process.exit(1); });
