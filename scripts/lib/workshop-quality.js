/*
 * scripts/lib/workshop-quality.js (A3933)
 * Shared source for the parent evaluation badges and the five character stages.
 * Used by the catalogue generator, the engine hub generator and the page
 * stamper so a page and its listing card always show the same values.
 */
'use strict';

const APP_TEXT = {
  Godot: 'Free Godot 4',
  Unity: 'Free Unity',
  Unreal: 'Free Unreal Engine',
  Blender: 'Free Blender',
  Minecraft: 'Minecraft Java Edition (paid), plus free mod tools',
  MUGEN: 'Free MUGEN',
  'Stardew Valley': 'Stardew Valley (paid game), plus free SMAPI',
  Terraria: 'Terraria (paid game), plus free tModLoader',
  OpenRCT2: 'Free OpenRCT2, plus paid RollerCoaster Tycoon 2 files',
  'PICO-8': 'PICO-8 (paid once)',
  Python: 'Free Python',
  'C++': 'A free C++ compiler',
  Java: 'Free Java',
  'GML/GameMaker': 'Free GameMaker',
  Defold: 'Free Defold',
  GDevelop: 'Free GDevelop',
  Roblox: 'Free Roblox Studio'
};

const CODE_ENGINES = new Set(['Godot', 'JavaScript', 'Python', 'C++', 'Java', 'GML/GameMaker', 'PICO-8', 'Unity', 'Unreal']);
const DRAG_ENGINES = new Set(['Scratch', 'TinkerCAD']);

const ENGINE_HINTS = [
  ['Godot', /\bgodot\b/i],
  ['Blender', /\bblender\b/i],
  ['Unity', /\bunity\b/i],
  ['Unreal', /\bunreal\b/i],
  ['MUGEN', /\bmugen\b/i],
  ['GML/GameMaker', /\bgame\s?maker\b|\bgml\b/i],
  ['Roblox', /\broblox\b/i],
  ['Minecraft', /\bminecraft\b|\bfabric\b|\bforge\b/i],
  ['PICO-8', /\bpico-?8\b/i],
  ['Python', /\bpython\b|\bpygame\b/i],
  ['C++', /\bc\+\+\b|\bsfml\b/i],
  ['Java', /\bjava\b/],
  ['Defold', /\bdefold\b/i],
  ['GDevelop', /\bgdevelop\b/i],
  ['TinkerCAD', /\btinkercad\b/i]
];

const STAGES = [
  { key: 'see', label: 'See it', character: 'Pip' },
  { key: 'understand', label: 'Understand it', character: 'Lumo' },
  { key: 'build', label: 'Build it', character: 'Ember' },
  { key: 'fix', label: 'Fix it', character: 'Echo' },
  { key: 'own', label: 'Own it', character: 'Stardust' }
];

function taughtEngine(e) {
  if (e.engine && e.engine !== 'General') return e.engine;
  const hay = [e.title, e.desc, (e.tags || []).join(' ')].join(' ');
  for (const [engine, pattern] of ENGINE_HINTS) {
    if (pattern.test(hay)) return engine;
  }
  return 'General';
}

function needsFor(e, isStudio, explicitNeeds) {
  if (explicitNeeds === 'browser' || explicitNeeds === 'install' || explicitNeeds === 'account') return explicitNeeds;
  if (e && (e.needs === 'browser' || e.needs === 'install' || e.needs === 'account')) return e.needs;
  if (/-canvas$/.test((e && e.id) || '')) return 'browser';
  if (isStudio) return 'browser';
  if (new Set(['Scratch', 'JavaScript', 'General', 'TinkerCAD']).has(e && e.engine)) return 'browser';
  return 'install';
}

function qualityFor(e, explicitNeeds) {
  const isStudio = /-(?:mod-)?studio$/.test((e && e.id) || '');
  const needs = isStudio ? 'browser' : (explicitNeeds || needsFor(e, isStudio));
  const install = needs === 'install';
  const account = needs === 'account';
  const engine = install ? taughtEngine(e) : (e.engine || 'General');
  const level = String(e.difficulty || 'beginner').toLowerCase();

  const readingDemand = DRAG_ENGINES.has(engine)
    ? 'Pictures and short words'
    : (level === 'advanced' || ['C++', 'Unreal', 'Java', 'Unity'].includes(engine))
      ? 'Reads some code'
      : 'Short sentences';
  const typingRequirements = DRAG_ENGINES.has(engine)
    ? 'No typing'
    : CODE_ENGINES.has(engine)
      ? 'Types code'
      : 'A few words and numbers';
  const adultSupport = install
    ? 'A grown-up helps with the install'
    : account
      ? 'A grown-up may help with the account'
      : 'No grown-up needed';
  const app = e.app || APP_TEXT[engine] || (engine === 'General' ? 'A free app' : 'Free ' + engine);
  const hardwareProfile = install
    ? app + (e.alternative ? ', or the browser build' : '')
    : account
      ? 'Browser and a free account'
      : 'Browser only';
  const platformBadge = install ? 'Desktop Install Required' : 'Chromebook-Friendly';
  const platformKey = install ? 'desktop-install-required' : 'chromebook-friendly';

  return {
    id: e.id || '',
    url: e.url || '',
    engine: e.engine || engine,
    needs,
    platformBadge,
    platformKey,
    readingDemand,
    typingRequirements,
    adultSupport,
    hardwareProfile,
    // Legacy short keys used by the older fit-row test and data attributes.
    reading: readingDemand,
    typing: typingRequirements,
    adult: adultSupport,
    software: hardwareProfile,
    stages: STAGES
  };
}

module.exports = { APP_TEXT, CODE_ENGINES, DRAG_ENGINES, STAGES, taughtEngine, needsFor, qualityFor };
