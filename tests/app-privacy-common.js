// Shared checks for the per-app privacy pages (A3429).
// Every page uses the same shell, so one helper keeps the seven new tests small.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

function run(slug) {
  let failures = 0;
  const check = (name, ok, detail) => {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  };
  const html = fs.readFileSync(path.join(ROOT, 'pages', slug + '.html'), 'utf8');
  const sections = (html.match(/<h2>/g) || []).length;
  const ownCssPath = path.join(ROOT, 'style-' + slug + '.css');
  const ownCss = fs.existsSync(ownCssPath) ? fs.readFileSync(ownCssPath, 'utf8') : '';
  const sharedCss = fs.readFileSync(path.join(ROOT, 'style-app-privacy.css'), 'utf8');

  check(slug + ': page exists', html.length > 0);
  check(slug + ': title names Privacy Policy', /<title>[^<]*Privacy Policy/i.test(html));
  check(slug + ': has a canonical URL', /rel="canonical" href="https:\/\/jvdesignstudio\.co\.uk\//.test(html));
  check(slug + ': loads its app stylesheet', new RegExp('style-' + slug + '\\.css').test(html));
  check(slug + ': app stylesheet imports the shared shell', /@import url\("style-app-privacy\.css"\)/.test(ownCss));
  check(slug + ': shared shell has the hero and callout', /\.app-hero/.test(sharedCss) && /\.app-callout/.test(sharedCss));
  check(slug + ': hero shell is present', /class="app-hero"/.test(html));
  check(slug + ': Echo callout is present', /class="app-callout"/.test(html) && /Echo says/.test(html));
  check(slug + ': short-version card is present', /class="card"/.test(html));
  check(slug + ': has at least five sections', sections >= 5, String(sections));
  check(slug + ': keeps the analytics loader and cookie banner', /analytics-loader\.js/.test(html) && /cookie-consent\.js/.test(html));
  check(slug + ': offers a cookie settings link', /data-cookie-settings/.test(html));
  check(slug + ': has the site header', /BUILD:nav-content/.test(html) || /class="site-header"/.test(html));
  check(slug + ': no em/en dashes', !/[\u2013\u2014]/.test(html));

  if (failures) { console.log('\n' + failures + ' FAILURE(S) for ' + slug); process.exit(1); }
  console.log('\n' + slug.toUpperCase() + ' PRIVACY CHECKS PASSED');
}

module.exports = { run };
