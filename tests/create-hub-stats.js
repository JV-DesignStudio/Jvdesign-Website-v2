#!/usr/bin/env node
/* A3585: the Create hub stat chips must reconcile with the catalogue data and
 * the cards actually rendered on the page. Guards the Tileset Builder card,
 * merged-tool counting (presets are not merged tools) and the visible names. */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const hub = read('pages/dev-tools.html');
const tools = JSON.parse(read('content/tools.json'));
const cfg = JSON.parse(read('content/tools-hub.json'));

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
};

const cards = [...hub.matchAll(/<a href="([^"]+)"[^>]*class="tool-card[^"]*"[^>]*data-tool-card[^>]*data-category="([^"]+)"/g)];
const studioCards = cards.filter((c) => c[2] !== 'quick reference');
const refCards = cards.filter((c) => c[2] === 'quick reference');

const chipBlock = (hub.match(/<!-- BUILD:tools-stats -->([\s\S]*?)<!-- \/BUILD:tools-stats -->/) || [])[1] || '';
const chips = [...chipBlock.matchAll(/<span class="cta-stat-chip">([^<]+)<\/span>/g)].map((m) => m[1].trim());
const chipNum = (label) => {
  const chip = chips.find((c) => c.toLowerCase().endsWith(label.toLowerCase()));
  const m = chip && chip.match(/(\d+)/);
  return m ? Number(m[1]) : null;
};

const hubCards = cfg.cards || {};
const dataStudio = Object.values(hubCards).filter((c) => c.pipeline !== 'quick reference').length;
const dataRefs = Object.values(hubCards).filter((c) => c.pipeline === 'quick reference').length;
const mergedNames = Object.values(hubCards).flatMap((c) => c.mergedFrom || []);

check('rendered studio tool cards match the data', studioCards.length === dataStudio,
  `${studioCards.length} cards vs ${dataStudio} hub config entries`);
check('rendered quick references match the data', refCards.length === dataRefs,
  `${refCards.length} cards vs ${dataRefs} hub config entries`);
check('merged tools come from mergedFrom names, not presets', mergedNames.length === 14,
  `${mergedNames.length} merged names`);

const studio = chipNum('Studio Tools');
const refs = chipNum('Quick References');
const merged = chipNum('Tools Merged In');
const free = chipNum('Free Tools');

check('studio chip equals rendered studio cards', studio === studioCards.length, `chip ${studio} vs ${studioCards.length}`);
check('reference chip equals rendered reference cards', refs === refCards.length, `chip ${refs} vs ${refCards.length}`);
check('merged chip equals named merged tools', merged === mergedNames.length, `chip ${merged} vs ${mergedNames.length}`);
check('stat chips add up to the free tool headline', free === studio + refs + merged,
  `${free} vs ${studio} + ${refs} + ${merged}`);
check('presets are not counted as merged tools', (hubCards['rocket-builder'] || {}).mergedFrom.length === 0 &&
  Array.isArray((hubCards['rocket-builder'] || {}).presets) && hubCards['rocket-builder'].presets.length === 11);

const tilesetCard = studioCards.find((c) => /tileset-builder\.html$/.test(c[1]));
check('Tileset Builder has its own Create card', !!tilesetCard);
check('Tileset Builder page exists and is catalogued', tools.some((t) => t.id === 'tileset-builder' && t.url === '/tools/tileset-builder.html') &&
  fs.existsSync(path.join(ROOT, 'tools/tileset-builder.html')));
check('Tileset Builder is in the hub config', !!hubCards['tileset-builder']);
check('World Builder no longer claims Tileset Builder is merged into it',
  !(hubCards['level-designer'].mergedFrom || []).includes('Tileset Builder') &&
  !/<p class="tool-merged">[^<]*<b>Includes<\/b>[^<]*Tileset Builder/.test(hub));
check('Level & World Data category says 2 tools', /data-category="level &amp; world data"[\s\S]*?<span class="category-count">2 tools<\/span>/.test(hub) ||
  /Level &amp; World Data[\s\S]*?<span class="category-count">2 tools<\/span>/.test(hub));

const hero = (hub.match(/<nav class="hero-quick-tools"[\s\S]*?<\/nav>/) || [''])[0];
check('hero quick pills use the catalogue names', /Arcade Game Maker/.test(hero) && /Game Design Studio/.test(hero) &&
  !/GDD Builder/.test(hero) && !/>[^<]* Game Maker<\/a>/.test(hero.replace(/Arcade Game Maker/g, '')));
check('resume strip does not call the GDD tool GDD Builder', !/tool:'GDD Builder'/.test(hub));
check('My Stuff shelf uses the catalogue name too', !/tool:'GDD Builder'/.test(read('assets/js/my-stuff.js')));

check('challenge strip carries a visible Beta label', /class="beta-badge">Beta<\/span>/.test(hub));
check('Beta badge style exists', /\.beta-badge\{/.test(hub));

check('tools-hub staticStats matches the chips', Array.isArray(cfg.staticStats) &&
  chips.every((c) => cfg.staticStats.includes(c)), (cfg.staticStats || []).join(', ').slice(0, 120));

console.log(failures ? `\n${failures} FAILURE(S)` : '\nCreate hub stats: all checks passed');
process.exit(failures ? 1 : 0);
