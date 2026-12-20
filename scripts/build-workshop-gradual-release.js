'use strict';
/**
 * build-workshop-gradual-release.js (A2029)
 *
 * Writes content/workshop-gradual-release.json: the five gradual-release moves
 * (See it, Understand it, Build it, Fix it, Own it) for every published
 * tutorial, with the real links that exist on that page.
 *
 * Why a registry: the point is to stop a learner reproducing a result without
 * understanding it. Every workshop must offer a route from watching, to
 * explaining, to building, to debugging, to changing the thing on their own.
 *
 * Usage:
 *   node scripts/build-workshop-gradual-release.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'content', 'workshop-gradual-release.json');

const CATALOGUE = path.join(ROOT, 'content', 'workshops.json');
const OUTCOMES = path.join(ROOT, 'content', 'workshop-outcomes.json');
const COMPLETION = path.join(ROOT, 'content', 'workshop-completion.json');
const DEBUGGING = path.join(ROOT, 'content', 'workshop-debugging.json');
const LADDER = path.join(ROOT, 'content', 'godot-ladder.json');

const ENGINE_HUBS = {
  'Blender': 'engine-blender.html',
  'C++': 'engine-cpp.html',
  'Defold': 'engine-defold.html',
  'GDevelop': 'engine-gdevelop.html',
  'General': 'engine-general.html',
  'GML/GameMaker': 'engine-gml-gamemaker.html',
  'Godot': 'engine-godot.html',
  'Java': 'engine-java.html',
  'JavaScript': 'engine-javascript.html',
  'Minecraft': 'engine-minecraft.html',
  'MUGEN': 'engine-mugen.html',
  'OpenRCT2': 'engine-openrct2.html',
  'PICO-8': 'engine-pico-8.html',
  'Python': 'engine-python.html',
  'Roblox': 'engine-roblox.html',
  'Scratch': 'engine-scratch.html',
  'Stardew Valley': 'engine-stardew-valley.html',
  'Terraria': 'engine-terraria.html',
  'TinkerCAD': 'engine-tinkercad.html',
  'Unity': 'engine-unity.html',
  'Unreal': 'engine-unreal.html'
};

/* Cheat sheets sit beside the workshops, so the "understand it" move can open
   the short reference for the lines that matter. Missing ones are skipped. */
const CHEAT_SHEETS = {
  'Blender': 'blender-cheatsheet.html',
  'C++': 'cpp-cheatsheet.html',
  'GML/GameMaker': 'gml-cheatsheet.html',
  'Godot': 'gdscript-cheatsheet.html',
  'JavaScript': 'js-cheatsheet.html',
  'Minecraft': 'minecraft-modding-cheatsheet.html',
  'MUGEN': 'mugen-cheatsheet.html',
  'OpenRCT2': 'openrct2-cheatsheet.html',
  'Python': 'python-cheatsheet.html',
  'Roblox': 'roblox-studio-cheatsheet.html',
  'Scratch': 'scratch-cheatsheet.html',
  'Stardew Valley': 'stardew-modding-cheatsheet.html',
  'Terraria': 'terraria-modding-cheatsheet.html',
  'TinkerCAD': 'tinkercad-cheatsheet.html',
  'Unity': 'unity-cheatsheet.html',
  'Unreal': 'unreal-cheatsheet.html'
};

/* The debugging data names GML by its short name. */
const DEBUG_SERIES = { 'GML/GameMaker': 'GML' };

const FAMILY_RULES = {
  tutorial: 'A page with a finish condition. It must appear in workshop-completion.json and carry the five gradual-release moves.',
  canvas: 'A browser preview. It is tracked as canvas only when it is not step-first; step-first pages are tracked as steps.',
  builder: 'A live build page whose finished build is the proof. It still carries the five moves.',
  reference: 'Hubs, cheat sheets and studios. No completion condition and no five-moves block.'
};

const STAGES = [
  { key: 'see', label: 'See it', character: 'Pip' },
  { key: 'understand', label: 'Understand it', character: 'Lumo' },
  { key: 'build', label: 'Build it', character: 'Ember' },
  { key: 'fix', label: 'Fix it', character: 'Echo' },
  { key: 'own', label: 'Own it', character: 'Stardust' }
];

/* A3927: the Godot curriculum ladder names the characters by their product
   role: Stardust imagines the finished build (See it), Lumo explains it
   (Understand it), Ember builds it (Build it), Pip tests and fixes it (Fix it)
   and Echo helps the learner make it their own (Own it). Every other workshop
   keeps the default cast above. */
function loadGodotLadderCharacters() {
  if (!fs.existsSync(LADDER)) return { ids: new Set(), characters: {} };
  const data = JSON.parse(fs.readFileSync(LADDER, 'utf8'));
  const ids = new Set();
  for (const tier of data.tiers || []) {
    for (const ep of tier.episodes || []) ids.add(ep.id);
  }
  const characters = {};
  for (const stage of data.stages || []) characters[stage.key] = stage.character;
  return { ids, characters };
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function hasAnchor(html, id) {
  return new RegExp('id="' + id + '"').test(html);
}

function firstStepAnchor(mode, html) {
  if (mode === 'canvas') {
    if (hasAnchor(html, 'stepsPanel')) return '#stepsPanel';
    if (hasAnchor(html, 'main-content')) return '#main-content';
    return '';
  }
  if (mode === 'builder') {
    if (hasAnchor(html, 'wsFinish')) return '#wsFinish';
    if (hasAnchor(html, 'finishBanner')) return '#finishBanner';
    if (hasAnchor(html, 'main-content')) return '#main-content';
    return '';
  }
  if (hasAnchor(html, 'step-1')) return '#step-1';
  if (hasAnchor(html, 'main-content')) return '#main-content';
  return '';
}

function build() {
  const catalogue = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8'));
  const outcomes = JSON.parse(fs.readFileSync(OUTCOMES, 'utf8'));
  const completion = JSON.parse(fs.readFileSync(COMPLETION, 'utf8'));
  const debugging = JSON.parse(fs.readFileSync(DEBUGGING, 'utf8'));

  const engineById = {};
  catalogue.forEach((c) => { engineById[c.id] = c.engine; });

  const debugBySeries = {};
  debugging.forEach((d) => { debugBySeries[d.series] = d; });

  const outcomeById = {};
  outcomes.forEach((o) => { outcomeById[o.id] = o; });

  const workshops = [];
  const skipped = [];
  const ladder = loadGodotLadderCharacters();
  const defaultCharacters = {};
  for (const stage of STAGES) defaultCharacters[stage.key] = stage.character;

  for (const entry of completion.workshops) {
    if (entry.mode === 'reference') continue;
    const html = fs.readFileSync(path.join(ROOT, entry.page), 'utf8');
    const outcome = outcomeById[entry.id];
    if (!outcome) { skipped.push(entry.id + ' (no outcome)'); continue; }

    const engine = engineById[entry.id] || '';
    const buildAnchor = firstStepAnchor(entry.mode, html);
    const cast = ladder.ids.has(entry.id) ? { ...defaultCharacters, ...ladder.characters } : defaultCharacters;

    const cheat = CHEAT_SHEETS[engine];
    const cheatUrl = cheat && exists('workshops/' + cheat) ? cheat : '';

    const debugSeries = DEBUG_SERIES[engine] || engine;
    const debug = debugBySeries[debugSeries];
    const hub = ENGINE_HUBS[engine];
    let fixUrl = '';
    if (debug && hub && exists('workshops/' + hub)) fixUrl = hub + '#ws-debug-title';

    workshops.push({
      id: entry.id,
      page: entry.page,
      mode: entry.mode,
      engine,
      project: outcome.project,
      extend: outcome.extend,
      stages: {
        see: { text: 'Watch the finished build work before you type anything. Notice one thing it does that you want to keep.', url: buildAnchor, character: cast.see },
        understand: { text: 'Read why the important lines are there before you copy them. If you can say what a line does in your own words, you understand it.', url: cheatUrl || buildAnchor, character: cast.understand },
        build: { text: 'Type or assemble the guided version yourself. Keep the reference solution closed unless a step stops you.', url: buildAnchor, character: cast.build },
        fix: debug && fixUrl
          ? { text: "Try " + cast.fix + "'s Debug It challenge. Find the bug from the clues before you open the answer.", url: fixUrl, character: cast.fix }
          : { text: 'Break one line on purpose, run it again, and use the error message or preview to find what changed.', url: '', character: cast.fix },
        own: { text: 'Change one thing the guide never asked for: ' + outcome.extend + '. If your version runs, it is yours.', url: '#ws-outcome-title', character: cast.own }
      }
    });
  }

  workshops.sort((a, b) => a.id.localeCompare(b.id));
  return { workshops, skipped, stages: STAGES };
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const result = build();
  const payload = JSON.stringify({
    generatedBy: 'scripts/build-workshop-gradual-release.js',
    stages: result.stages,
    rules: FAMILY_RULES,
    workshops: result.workshops
  }, null, 2) + '\n';

  if (check) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (current !== payload) {
      console.error('Workshop release registry is out of date. Run: npm run build:release');
      process.exitCode = 1;
    } else {
      console.log('Workshop release registry is current (' + result.workshops.length + ' entries)');
    }
  } else {
    fs.writeFileSync(OUT, payload);
    const withFix = result.workshops.filter((w) => w.stages.fix.url).length;
    console.log('Workshop gradual release: ' + result.workshops.length + ' tutorials -> content/workshop-gradual-release.json');
    console.log('  ' + withFix + ' link to a Debug It task, ' + (result.workshops.length - withFix) + ' use the self-debug prompt');
  }
  if (result.skipped.length) {
    console.log('  skipped: ' + result.skipped.join(', '));
    process.exitCode = 1;
  }
}

module.exports = { build, STAGES, FAMILY_RULES, ENGINE_HUBS, CHEAT_SHEETS };
