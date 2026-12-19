#!/usr/bin/env node
/*
 * scripts/generate-multi-engine-courses.js (A3155)
 *
 * Renders one course page per repeated beginner project (Pong, Snake,
 * Breakout, Platformer): workshops/course-<slug>.html
 * Each page has an engine tab that points at the real workshop(s) for that
 * engine plus a playable browser demo. The per-engine duplicate entries stay
 * online and are marked legacy in the catalogue by generate-workshop-catalogue.
 *
 * Run:   node scripts/generate-multi-engine-courses.js
 * Check: node scripts/generate-multi-engine-courses.js --check
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = path.join(ROOT, 'content', 'multi-engine-courses.json');
const WORKSHOPS = path.join(ROOT, 'content', 'workshops.json');
const PARTIALS = path.join(ROOT, 'partials');
const OUTDIR = path.join(ROOT, 'workshops');
const SITE = 'https://jvdesignstudio.co.uk';

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function readPartial(name) {
  return fs.readFileSync(path.join(PARTIALS, name + '.html'), 'utf8').trim();
}

function marker(name, content) {
  return '<!-- BUILD:' + name + ' -->\n' + content + '\n<!-- /BUILD:' + name + ' -->';
}

function applyCsp(page) {
  const cspRx = /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")(.*?)(")/i;
  const m = cspRx.exec(page);
  if (!m) return page;
  const hashes = [];
  const scriptRx = /<script(?!\s[^>]*\bsrc\b)[^>]*>([\s\S]*?)<\/script>/gi;
  let s;
  while ((s = scriptRx.exec(page))) {
    const body = s[1];
    if (!body.trim()) continue;
    hashes.push("'sha256-" + crypto.createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'");
  }
  const hashStr = hashes.length ? ' ' + [...new Set(hashes)].join(' ') : '';
  const csp = m[2].replace(/script-src\s[^;]*/, (dir) => {
    let d = dir.replace(/\s*'unsafe-inline'\s*/g, ' ').replace(/\s*'sha256-[^']*'\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (hashStr) d = d.replace(/^(script-src\s+'self')/, '$1' + hashStr);
    return d;
  });
  return page.replace(m[0], m[1] + csp + m[3]);
}

function load() {
  const config = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  const workshops = JSON.parse(fs.readFileSync(WORKSHOPS, 'utf8'));
  return { config, byId: new Map(workshops.map((w) => [w.id, w])) };
}

function demoSrc(course, engine, byId) {
  const firstId = engine.workshops[0];
  const perEngine = path.join(OUTDIR, 'demos', firstId + '.html');
  if (firstId && fs.existsSync(perEngine) && byId.has(firstId)) return 'demos/' + firstId + '.html';
  const archetype = path.join(OUTDIR, 'demos', 'archetype-' + course.slug + '.html');
  if (fs.existsSync(archetype)) return 'demos/archetype-' + course.slug + '.html';
  return '';
}

function workshopLinks(engine, byId) {
  return engine.workshops.map((id, i) => {
    const w = byId.get(id);
    const title = w ? w.title : id;
    const desc = w && w.desc ? '<span class="mc-link-desc">' + esc(w.desc) + '</span>' : '';
    return '<a class="mc-workshop-link" href="' + esc(id) + '.html">'
      + '<span class="mc-link-label">' + (i === 0 ? 'Start the ' + esc(engine.name) + ' workshop' : 'Then continue') + '</span>'
      + '<span class="mc-link-title">' + esc(title) + '</span>'
      + desc + '</a>';
  }).join('\n');
}

function panel(course, engine, byId, index) {
  const demo = demoSrc(course, engine, byId);
  const demoTitle = demo && /archetype-/.test(demo)
    ? 'Play the ' + course.name + ' demo'
    : 'Play the finished ' + engine.name + ' demo';
  const demoLink = demo
    ? '<a class="mc-demo-link" href="' + esc(demo) + '">' + esc(demoTitle) + ' &rarr;</a>'
    : '';
  const hidden = index === 0 ? '' : ' hidden';
  return '<div class="mc-panel" role="tabpanel" id="engine-' + esc(engine.id) + '" aria-labelledby="tab-' + esc(engine.id) + '"' + hidden + '>\n'
    + '  <div class="mc-panel-head">\n'
    + '    <h3><span aria-hidden="true">' + engine.emoji + '</span> ' + esc(course.name) + ' in ' + esc(engine.name) + '</h3>\n'
    + '    <p>' + esc(engine.note) + '</p>\n'
    + '  </div>\n'
    + '  <div class="mc-panel-links">\n' + workshopLinks(engine, byId) + '\n  </div>\n'
    + '  <div class="mc-panel-actions">\n'
    + (demoLink ? '    ' + demoLink + '\n' : '')
    + '    <a class="mc-hub-link" href="' + esc(engine.hub) + '">All ' + esc(engine.name) + ' workshops &rarr;</a>\n'
    + '  </div>\n'
    + '</div>';
}

function renderPage(course, byId) {
  const totalEngines = course.engines.length;
  const title = course.name + ' in any engine: free step-by-step workshops | JVDesignStudio';
  const description = 'Build ' + course.name + ' in any engine: pick the engine you want to learn and follow a free step-by-step workshop. '
    + totalEngines + ' engines, ages 9+, nothing to install to start.';
  const demo = demoSrc(course, course.engines[0], byId);
  const jsonld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: course.name + ' in any engine', description,
      url: SITE + '/workshops/' + course.id + '.html', isAccessibleForFree: true,
      hasPart: course.engines.flatMap((e) => e.workshops.map((id) => {
        const w = byId.get(id);
        return { '@type': 'Course', name: w ? w.title : id, url: SITE + '/workshops/' + id + '.html', isAccessibleForFree: true };
      }))
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Workshops', item: SITE + '/workshop' },
        { '@type': 'ListItem', position: 3, name: course.name + ' in any engine', item: SITE + '/workshops/' + course.id + '.html' }
      ]
    }
  ].map((o) => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>').join('\n');

  const tabs = course.engines.map((engine, i) => {
    const selected = i === 0;
    return '      <button type="button" class="mc-tab" role="tab" id="tab-' + esc(engine.id) + '" aria-controls="engine-' + esc(engine.id) + '"'
      + ' aria-selected="' + (selected ? 'true' : 'false') + '" tabindex="' + (selected ? '0' : '-1') + '"'
      + ' data-engine-tab="' + esc(engine.id) + '" style="--eng-color:' + esc(engine.color) + '">'
      + '<span aria-hidden="true">' + engine.emoji + '</span> ' + esc(engine.name) + '</button>';
  }).join('\n');
  const panels = course.engines.map((engine, i) => panel(course, engine, byId, i)).join('\n');
  const steps = course.steps.map((step, i) => '      <li><span class="mc-step-num" aria-hidden="true">' + (i + 1) + '</span> ' + esc(step) + '</li>').join('\n');

  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script src="/assets/js/theme-init.js"></script>
<link rel="manifest" href="../manifest.json">
<meta name="theme-color" content="${esc(course.color)}">
<script defer src="../analytics-loader.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}/workshops/${esc(course.id)}.html">
<meta name="robots" content="index, follow">
<meta name="jvds-kind" content="course-hub">
<meta property="og:type" content="website">
<meta property="og:site_name" content="JVDesignStudio">
<meta property="og:url" content="${SITE}/workshops/${esc(course.id)}.html">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/og/learn.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../logo.png" type="image/png">
${marker('head-icons', readPartial('head-icons'))}
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="../style-shared.css?v=17">
<link rel="stylesheet" href="../style-workshop-bundle.css?v=18">
<link rel="stylesheet" href="/style-mascots.css">
<link rel="stylesheet" href="../style-workshop-hub.css?v=11">
<link rel="stylesheet" href="../style-multi-engine-courses.css">
${jsonld}
</head>
<body>
${marker('nav-content', readPartial('nav-content'))}

<main id="main-content">
  <nav class="hub-crumbs" aria-label="Breadcrumb">
    <a href="/workshop">All workshops</a> <span aria-hidden="true">/</span> ${esc(course.name)} in any engine
  </nav>

  <section class="hub-hero mc-hero" style="--hub-color:${esc(course.color)}">
    <span class="hub-hero-badge"><span aria-hidden="true">${course.emoji}</span> Multi-engine course</span>
    <h1>${esc(course.title).replace(course.name, '<em>' + esc(course.name) + '</em>')}</h1>
    <p class="hub-hero-sub">${esc(course.blurb)}</p>
    <div class="hub-facts">
      <span class="hub-fact">${totalEngines} engines</span>
      <span class="hub-fact">Ages 9+</span>
      <span class="hub-fact">Free, no account</span>
      <span class="hub-fact">Nothing to install to start</span>
    </div>
    <div class="hub-cta-row">
      ${demo ? '<a class="hub-cta-primary" href="' + esc(demo) + '">Play the demo &rarr;</a>\n      ' : ''}<a class="hub-cta-secondary" href="#engine-tabs">Pick your engine</a>
    </div>
    <p class="hub-cta-note">${esc(course.outcome)}</p>
  </section>

  <div class="hub-say hub-say--lumo">
    <img src="/assets/mascots/lumo-badge.webp" alt="Lumo" width="38" height="38" loading="lazy">
    <p><strong>Lumo says:</strong> ${esc(course.lumo)}</p>
  </div>

  <section class="mc-steps" aria-labelledby="mc-steps-title">
    <h2 id="mc-steps-title">What you build</h2>
    <ol class="mc-step-list">
${steps}
    </ol>
  </section>

  <section class="mc-engines" id="engine-tabs" aria-labelledby="mc-engine-title">
    <div class="mc-engines-head">
      <span class="mc-kicker">Choose your engine</span>
      <h2 id="mc-engine-title">Which engine do you want to learn?</h2>
      <p>Every tab points at a real workshop for that engine. Pick one and stay with it. The per-engine pages are kept online for anyone already using them.</p>
    </div>
    <div class="mc-tablist" role="tablist" aria-label="Choose an engine for ${esc(course.name)}">
${tabs}
    </div>
    <div class="mc-panels">
${panels}
    </div>
  </section>

  <section class="mc-extend" aria-labelledby="mc-extend-title">
    <img src="/assets/mascots/echo-badge.webp" alt="Echo" width="38" height="38" loading="lazy">
    <div>
      <h2 id="mc-extend-title">Finished? Try one change</h2>
      <p><strong>Echo says:</strong> ${esc(course.extend)}</p>
    </div>
  </section>

  <p class="hub-foot">New to all of this? Start with the <a href="../workshops/start-here.html">Start Here guide</a> or browse the <a href="/workshop">full workshop hub</a>.</p>
</main>

${marker('footer-content', readPartial('footer-content'))}
<script defer src="/mascots.js"></script>
<script defer src="/feedback-widget.js"></script>
<script defer src="/jvds-funnel.js"></script>
<script defer src="multi-engine-courses.js"></script>
</body>
</html>
`;
  return applyCsp(page);
}

function generate({ checkOnly = false } = {}) {
  const { config, byId } = load();
  const results = [];
  for (const course of config.courses) {
    const file = path.join(OUTDIR, course.id + '.html');
    const want = renderPage(course, byId);
    const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    const changed = have !== want;
    if (changed && !checkOnly) fs.writeFileSync(file, want);
    results.push({ file: path.relative(ROOT, file).split(path.sep).join('/'), changed });
  }
  return results;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const results = generate({ checkOnly });
  const changed = results.filter((r) => r.changed);
  if (checkOnly) {
    if (changed.length) {
      console.log('  [FAIL] multi-engine course page drift: ' + changed.map((r) => r.file).join(', '));
      console.log('         regenerate with node scripts/generate-multi-engine-courses.js');
      process.exit(1);
    }
    console.log('  [PASS] multi-engine course pages in sync (' + results.length + ' pages)');
    return;
  }
  console.log(changed.length
    ? '  [OK] wrote ' + changed.map((r) => r.file).join(', ')
    : '  [PASS] multi-engine course pages already in sync (' + results.length + ')');
}

if (require.main === module) main();
module.exports = { generate };
