#!/usr/bin/env node
/*
 * scripts/build-guides-hub.js (A3925)
 * Renders guides/index.html at /guides/ from content/guides.json.
 * Guides are the reference shelf: cheat sheets, references, asset packs,
 * planning packs and trackers. Vanilla HTML and CSS only.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const GUIDES = path.join(ROOT, 'content', 'guides.json');
const OUT = path.join(ROOT, 'guides', 'index.html');

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function build() {
  const guides = JSON.parse(fs.readFileSync(GUIDES, 'utf8'));
  const order = ['Cheat Sheet', 'Reference', 'Asset Pack', 'Planning Pack', 'Tracker'];
  const byCat = {};
  for (const g of guides) (byCat[g.category] = byCat[g.category] || []).push(g);
  const cats = order.filter(c => byCat[c] && byCat[c].length)
    .concat(Object.keys(byCat).filter(c => !order.includes(c)).sort());

  const sections = cats.map(cat => {
    const items = byCat[cat];
    const cards = items.map(g => {
      const sourceLabel = g.source === 'workshops' ? 'Workshop shelf' : 'Toolbox shelf';
      return `      <a class="guide-card" href="${esc(g.url)}" data-guide-id="${esc(g.id)}" data-guide-category="${esc(cat)}">
        <span class="guide-tag">${esc(cat)} · ${esc(sourceLabel)}</span>
        <strong class="guide-title">${esc(g.title)}</strong>
        <span class="guide-desc">${esc(g.desc)}</span>
        <span class="guide-cta">Open guide →</span>
      </a>`;
    }).join('\n');
    return `  <section class="guide-section" id="guides-${esc(cat.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}" aria-labelledby="guides-title-${esc(cat.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}">
    <div class="guide-section-head">
      <h2 id="guides-title-${esc(cat.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}">${esc(cat)}s <span class="guide-count">${items.length}</span></h2>
    </div>
    <div class="guide-grid">
${cards}
    </div>
  </section>`;
  }).join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script src="/assets/js/theme-init.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="canonical" href="https://jvdesignstudio.co.uk/guides/">
<meta name="robots" content="index, follow">
<title>Guides: Cheat Sheets, Asset Packs and Planning Packs | JVDesignStudio</title>
<meta name="description" content="Free game-making references: cheat sheets, glossaries, asset packs, planning packs and trackers. Pick a guide and keep it beside you while you build.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://jvdesignstudio.co.uk/guides/">
<meta property="og:title" content="Guides: Cheat Sheets, Asset Packs and Planning Packs">
<meta property="og:description" content="Free references, cheat sheets, asset packs, planning packs and trackers for young game makers.">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#4e7d80">
<meta name="referrer" content="strict-origin-when-cross-origin">
<script defer src="/analytics-loader.js"></script>
<!-- BUILD:head-icons -->
<!-- /BUILD:head-icons -->
<style>
:root{--g-bg:#fbf8f2;--g-card:#fff;--g-border:rgba(64,59,51,.14);--g-ink:#1a1208;--g-muted:#5a5449;--g-teal:#4e7d80;--g-teal-lt:#e8f2f3;--g-gold:#c98a2e;--g-gold-lt:#faf1e0}
[data-theme="dark"]{--g-bg:#1e1c18;--g-card:#28241e;--g-border:rgba(240,234,214,.14);--g-ink:#f5efe0;--g-muted:#c9bfae;--g-teal:#70a3a7;--g-teal-lt:#264044;--g-gold-lt:#4a3a18}
*{box-sizing:border-box}
body{margin:0;background:var(--g-bg);color:var(--g-ink);font-family:Inter,system-ui,sans-serif;line-height:1.6}
.guides-wrap{max-width:1160px;margin:0 auto;padding:18px 16px 48px}
.guides-hero{background:linear-gradient(135deg,#123b3d,#1f5c5f);color:#f5efe0;border-radius:18px;padding:26px 22px;margin:8px 0 24px}
.guides-hero h1{font-family:Fredoka,Inter,sans-serif;font-size:2rem;margin:0 0 8px}
.guides-hero p{margin:0;max-width:760px;color:#e3f1f1}
.guides-hero .guides-lumo{display:inline-block;margin-top:12px;background:rgba(255,255,255,.12);border-radius:999px;padding:5px 12px;font-size:.82rem;font-weight:700}
.guides-links{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.guides-links a{display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:10px;background:#faf1e0;color:#1a1208;font-weight:700;text-decoration:none}
.guides-links a:hover{filter:brightness(1.04)}
.guide-section{margin:0 0 26px}
.guide-section-head h2{font-family:Fredoka,Inter,sans-serif;font-size:1.3rem;margin:0 0 10px;display:flex;align-items:center;gap:8px}
.guide-count{font-size:.75rem;font-weight:800;background:var(--g-teal-lt);color:var(--g-teal);border-radius:999px;padding:2px 9px}
.guide-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.guide-card{display:flex;flex-direction:column;gap:6px;background:var(--g-card);border:1.5px solid var(--g-border);border-radius:12px;padding:14px;text-decoration:none;color:var(--g-ink);min-width:0}
.guide-card:hover,.guide-card:focus-visible{border-color:var(--g-teal);transform:translateY(-2px)}
.guide-tag{font-size:.7rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--g-teal)}
.guide-title{font-size:1rem;line-height:1.35}
.guide-desc{font-size:.85rem;color:var(--g-muted);flex:1}
.guide-cta{font-size:.82rem;font-weight:800;color:var(--g-teal)}
.guide-empty{color:var(--g-muted)}
@media(max-width:600px){.guides-hero{padding:20px 16px}.guides-hero h1{font-size:1.55rem}.guide-grid{grid-template-columns:1fr}}
</style>
</head>
<body>
<!-- BUILD:nav-content -->
<!-- /BUILD:nav-content -->
<main id="main-content" class="guides-wrap">
  <header class="guides-hero" id="guides-hero">
    <h1>Guides</h1>
    <p>Keep the reference close while you build. Cheat sheets, glossaries, asset packs, planning packs and trackers live here, separate from step-by-step workshops and browser tools.</p>
    <span class="guides-lumo">Lumo says: open a cheat sheet when you get stuck, then go back to your build.</span>
    <div class="guides-links">
      <a href="/workshop">Browse workshops</a>
      <a href="/create">Browse tools</a>
      <a href="/browse">Browse all three sections</a>
    </div>
  </header>
  <p class="guide-empty" id="guidesTotal">${guides.length} guides across cheat sheets, references, asset packs, planning packs and trackers.</p>
${sections}
</main>
<!-- BUILD:footer-content -->
<!-- /BUILD:footer-content -->
</body>
</html>
`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  return { count: guides.length, categories: cats.length };
}

if (require.main === module) {
  const r = build();
  console.log(`guides hub: ${r.count} guides in ${r.categories} categories -> guides/index.html`);
}
module.exports = { build };
