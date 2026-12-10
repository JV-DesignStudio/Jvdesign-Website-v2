#!/usr/bin/env node
/*
 * scripts/generate-workshop-covers.js
 *
 * Generates the missing workshop-hub cover art (the cards that currently fall
 * back to a designed engine tile). Two consistent styles:
 *   - in-page build canvases  -> a real screenshot of the finished demo in a
 *     branded "running" window ("./workshops/demos/<id>.html")
 *   - guide workshops         -> an engine-coloured isometric motif scene
 *
 * Every cover is 1200x675 (16:9), WebP, written to og/covers/<id>.webp. The
 * bottom-left and top-right corners are kept clear because the hub card overlays
 * its engine badge and episode chip there.
 *
 * Run:   node scripts/generate-workshop-covers.js            (images only)
 *        node scripts/generate-workshop-covers.js --write    (also set cover in workshops.json)
 *        node scripts/generate-workshop-covers.js --only=<id>
 *        node scripts/generate-workshop-covers.js --dry-run
 */
'use strict';

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'content', 'workshops.json');
const COURSES = path.join(ROOT, 'content', 'courses.json');
const DEMOS = path.join(ROOT, 'workshops', 'demos');
const OUTDIR = path.join(ROOT, 'assets', 'workshop-covers');
const PUBLIC_PREFIX = '/assets/workshop-covers/';

const args = process.argv.slice(2);
const WRITE = args.includes('--write');
const DRY = args.includes('--dry-run');
const ONLY = (args.find((a) => a.startsWith('--only=')) || '').split('=')[1] || null;

const GENERIC = new Set(['/og/learn.webp', '/og/learn.png', '/the-workshop.webp']);

const ENGINE_COLOR = {
  Scratch: '#ff7f00', Roblox: '#00a2ff', Minecraft: '#62b847', Godot: '#478cbf',
  Unity: '#5bc0f8', Unreal: '#313131', JavaScript: '#f7df1e', Python: '#3776ab',
  'C++': '#00599c', Java: '#f89820', 'GML/GameMaker': '#a1c42a', GDevelop: '#00bfa5',
  Defold: '#2196f3', 'PICO-8': '#ff004d', Blender: '#e8833a', TinkerCAD: '#f2637a',
  MUGEN: '#bc4749', OpenRCT2: '#c98a2e', 'Stardew Valley': '#8bc34a', Terraria: '#7cb342',
  General: '#70a3a7'
};

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function motifFor(id) {
  if (/platformer|mario|flappy|runner/.test(id)) return 'platformer';
  if (/pong/.test(id)) return 'pong';
  if (/puzzle|match3|memory/.test(id)) return 'puzzle';
  if (/snake/.test(id)) return 'snake';
  if (/shooter|space|invader|battle/.test(id)) return 'shooter';
  if (/dungeon|adventure|pointclick|rpg|quest|obby|horror|pirate/.test(id)) return 'dungeon';
  if (/3d|blender|voxel|world-builder/.test(id)) return 'threed';
  if (/racing|race|rally|kart|traffic/.test(id)) return 'racing';
  if (/breakout/.test(id)) return 'breakout';
  if (/smoothie|tycoon|bakery|store/.test(id) || /(^|-)shop(-|$)/.test(id)) return 'shop';
  if (/simulator|sim-lockdown/.test(id)) return 'simulator';
  if (/cyber|security/.test(id)) return 'cyber';
  if (/run-sheet|plan/.test(id)) return 'runsheet';
  return 'generic';
}

const MOTIF_LABEL = {
  platformer: 'Make a Platformer', pong: 'Build Pong', puzzle: 'Make a Puzzle',
  snake: 'Build Snake', shooter: 'Make a Shooter', dungeon: 'Build an Adventure',
  threed: 'Make a 3D World', racing: 'Build a Racer', breakout: 'Build Breakout',
  shop: 'Build a Shop', simulator: 'Build a Simulator',
  cyber: 'Stay Safe Online', runsheet: 'Plan Your Game', generic: 'Build Your First Game'
};

const LABEL_OVERRIDE = {
  'cyber-security': 'Stay Safe Online',
  'my-first-browser-game-run-sheet': 'Plan Your Game',
  'my-first-scratch-game-run-sheet': 'Plan Your Game',
  'my-first-video-game-run-sheet': 'Plan Your Game',
  'pico8-studio': 'PICO-8 Studio',
  'godot-autoclicker-workshop': 'Build a Clicker',
  'minecraft-setup-check': 'Get Set Up',
  'my-first-series': 'My First Series',
  'start-here': 'Start Here',
  'roblox-horror-canvas': 'Make a Horror Game',
  'roblox-pirate-canvas': 'Build a Pirate Game',
  'roblox-battle-canvas': 'Build a Battle Game',
  'roblox-tycoon-canvas': 'Build a Tycoon',
  'roblox-corruption-obby-workshop': 'Build a Glitch Obby'
};

function shortLabel(e) {
  let t = String(e.title || e.id)
    .replace(/\s*\((?:My First[^)]*)\)/gi, '')
    .replace(/\s+(?:-|\u2013|\u2014)\s+.*$/, '')
    .replace(/\s*:\s+.*$/, '')
    .replace(/\b(Workshop|Build Canvas|Canvas|Tutorial|Guide|Series|Run Sheet)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  if (t.length > 26) {
    const cut = t.slice(0, 26);
    const at = cut.lastIndexOf(' ');
    t = (at > 12 ? cut.slice(0, at) : cut).trim() + '…';
  }
  return t || e.engine || 'Workshop';
}

function cameoFor(e) {
  if (/blender|3d|voxel|world-builder/.test(e.id)) return 'ember';
  if (/-canvas$/.test(e.id)) return 'pip';
  return 'lumo';
}

const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

/* ---------------- motif scenes (viewBox 0 0 640 440) ---------------- */
const SCENES = {
  platformer() {
    return `
    <defs>
      <linearGradient id="pTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4ade80"/><stop offset="1" stop-color="#22c55e"/></linearGradient>
      <linearGradient id="pSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16a34a"/><stop offset="1" stop-color="#0f7a37"/></linearGradient>
      <linearGradient id="pCoin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
    </defs>
    <g>
      ${tile(120,300,96,42)}${tile(330,250,84,36)}${tile(500,190,70,30)}${tile(300,120,58,26)}
    </g>
    <g>
      <ellipse cx="330" cy="196" rx="15" ry="20" fill="url(#pCoin)"/><ellipse cx="325" cy="188" rx="4" ry="7" fill="#fff7d6" opacity=".8"/>
      <ellipse cx="500" cy="150" rx="13" ry="18" fill="url(#pCoin)"/><ellipse cx="496" cy="143" rx="3.5" ry="6" fill="#fff7d6" opacity=".8"/>
      <ellipse cx="300" cy="84" rx="12" ry="16" fill="url(#pCoin)"/><ellipse cx="297" cy="78" rx="3" ry="5" fill="#fff7d6" opacity=".8"/>
    </g>
    <g transform="translate(120 262)">
      <polygon points="0,-32 30,0 0,17 -30,0" fill="#93c5fd"/><polygon points="-30,0 0,17 0,42 -30,25" fill="#3b82f6"/><polygon points="30,0 0,17 0,42 30,25" fill="#2563eb"/>
      <circle cx="-8" cy="3" r="3.4" fill="#0b1220"/><circle cx="8" cy="3" r="3.4" fill="#0b1220"/>
    </g>
    <g transform="translate(524 120)"><rect x="-3" y="-4" width="6" height="74" rx="3" fill="#e2e8f0"/><polygon points="3,0 46,12 3,26" fill="#ef4444"/><polygon points="3,0 46,12 3,18" fill="#dc2626" opacity=".7"/></g>`;
  },
  pong() {
    return `
    <defs><radialGradient id="pongGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="rgba(255,255,255,.9)"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/></radialGradient></defs>
    <g transform="translate(320 220)">
      <rect x="-262" y="-152" width="524" height="304" rx="20" fill="#0a1420" stroke="rgba(140,200,255,.35)" stroke-width="2"/>
      <line x1="0" y1="-150" x2="0" y2="150" stroke="rgba(255,255,255,.16)" stroke-width="3" stroke-dasharray="10 14"/>
      <rect x="-238" y="-54" width="18" height="108" rx="9" fill="#22d3ee"/>
      <rect x="220" y="-18" width="18" height="108" rx="9" fill="#a3e635"/>
      <circle cx="26" cy="-8" r="40" fill="url(#pongGlow)" opacity=".6"/>
      <circle cx="26" cy="-8" r="14" fill="#fff"/>
      <g stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round"><line x1="60" y1="-30" x2="120" y2="-62"/><line x1="60" y1="0" x2="128" y2="-6"/></g>
    </g>`;
  },
  puzzle() {
    const gem = (x, y, c1, c2) => `<g transform="translate(${x} ${y})"><rect x="-34" y="-34" width="68" height="68" rx="16" fill="#0d1522" stroke="rgba(255,255,255,.14)"/><rect x="-24" y="-24" width="48" height="48" rx="12" fill="${c1}"/><rect x="-18" y="-18" width="20" height="20" rx="6" fill="${c2}" opacity=".85"/></g>`;
    return `
    <g transform="translate(320 214)">
      <rect x="-170" y="-160" width="340" height="320" rx="26" fill="#101a2b" stroke="rgba(255,255,255,.16)" stroke-width="2"/>
      ${gem(-96,-92,'#f472b6','#fbcfe8')}${gem(0,-92,'#fbbf24','#fef3c7')}${gem(96,-92,'#34d399','#a7f3d0')}
      ${gem(-96,4,'#60a5fa','#bfdbfe')}${gem(0,4,'#c084fc','#e9d5ff')}${gem(96,4,'#fb7185','#fecdd3')}
      ${gem(-96,100,'#34d399','#a7f3d0')}${gem(0,100,'#f472b6','#fbcfe8')}${gem(96,100,'#fbbf24','#fef3c7')}
      <g fill="#fff" opacity=".9"><path d="M0,-92 l6,12 13,2 -10,9 3,13 -12,-7 -12,7 3,-13 -10,-9 13,-2z"/></g>
    </g>`;
  },
  snake() {
    return `
    <g transform="translate(320 214)">
      <rect x="-190" y="-160" width="380" height="320" rx="24" fill="#0b1a12" stroke="rgba(120,230,160,.3)" stroke-width="2"/>
      <g stroke="rgba(120,230,160,.14)" stroke-width="1.5">${[ -120,-60,0,60,120 ].map((x)=>`<line x1="${x}" y1="-150" x2="${x}" y2="150"/>`).join('')}${[ -110,-50,10,70,130 ].map((y)=>`<line x1="-180" y1="${y}" x2="180" y2="${y}"/>`).join('')}</g>
      <path d="M-150 110 q0 -70 70 -70 h70 q70 0 70 -70" fill="none" stroke="#22c55e" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-150 110 q0 -70 70 -70 h70 q70 0 70 -70" fill="none" stroke="#4ade80" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="60" cy="-30" r="30" fill="#22c55e"/>
      <circle cx="50" cy="-40" r="5" fill="#0b1220"/><circle cx="74" cy="-40" r="5" fill="#0b1220"/>
      <circle cx="120" cy="90" r="20" fill="#ef4444"/><path d="M120 70 q10 -16 24 -18 q-4 18 -18 22z" fill="#22c55e"/>
    </g>`;
  },
  shooter() {
    const star = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dbeafe" opacity=".8"/>`;
    return `
    <defs><linearGradient id="ship" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93c5fd"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs>
    <g>${star(80,70,2)}${star(180,40,1.6)}${star(300,90,2.2)}${star(470,60,1.8)}${star(560,130,2)}${star(120,180,1.6)}${star(420,200,2)}${star(520,320,1.8)}${star(90,320,2.2)}${star(360,300,1.6)}</g>
    ${enemy(470,90)}${enemy(540,180)}${enemy(400,150)}
    <g stroke="#67e8f9" stroke-width="5" stroke-linecap="round" opacity=".9"><line x1="300" y1="250" x2="300" y2="180"/><line x1="340" y1="250" x2="360" y2="190"/></g>
    <g transform="translate(320 330)">
      <polygon points="0,-46 30,24 0,10 -30,24" fill="url(#ship)"/>
      <polygon points="0,10 -14,44 0,34 14,44" fill="#f97316"/>
      <circle cx="0" cy="2" r="7" fill="#dbeafe"/>
    </g>`;
  },
  dungeon() {
    return `
    <g transform="translate(320 224)">
      <rect x="-210" y="-160" width="420" height="320" rx="20" fill="#1c140d" stroke="rgba(255,200,140,.28)" stroke-width="2"/>
      <g stroke="rgba(255,200,140,.12)" stroke-width="1.5">${[-140,-70,0,70,140].map((x)=>`<line x1="${x}" y1="-150" x2="${x}" y2="150"/>`).join('')}${[-110,-40,30,100].map((y)=>`<line x1="-200" y1="${y}" x2="200" y2="${y}"/>`).join('')}</g>
      <path d="M-40 -150 v60 a40 40 0 0 1 80 0 v-60z" fill="#0b0906" stroke="#7c2d12" stroke-width="6"/>
      <g transform="translate(-150 40)"><rect x="-8" y="0" width="16" height="70" rx="6" fill="#6b3f1d"/><circle cx="0" cy="-6" r="18" fill="#f59e0b"/><circle cx="0" cy="-6" r="9" fill="#fde68a"/></g>
      <g transform="translate(120 60)"><rect x="-52" y="-8" width="104" height="62" rx="10" fill="#7c3f1d" stroke="#4a2410" stroke-width="4"/><rect x="-52" y="-30" width="104" height="30" rx="12" fill="#9a5220" stroke="#4a2410" stroke-width="4"/><rect x="-12" y="2" width="24" height="20" rx="4" fill="#fbbf24"/></g>
      <g transform="translate(150 -70)"><circle cx="0" cy="0" r="16" fill="none" stroke="#fbbf24" stroke-width="6"/><rect x="14" y="-4" width="40" height="8" rx="4" fill="#fbbf24"/><rect x="42" y="-4" width="8" height="18" rx="3" fill="#fbbf24"/></g>
    </g>`;
  },
  threed() {
    return `
    <defs>
      <linearGradient id="tGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3e635"/><stop offset="1" stop-color="#65a30d"/></linearGradient>
      <linearGradient id="tEarth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b45309"/><stop offset="1" stop-color="#7c2d12"/></linearGradient>
      <linearGradient id="tCube" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdba74"/><stop offset="1" stop-color="#f97316"/></linearGradient>
      <radialGradient id="tSphere" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#e0f2fe"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></radialGradient>
      <radialGradient id="tLeaf" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#86efac"/><stop offset="100%" stop-color="#15803d"/></radialGradient>
    </defs>
    <g>
      <polygon points="320,150 580,278 320,406 60,278" fill="url(#tGrass)"/>
      <polygon points="60,278 320,406 320,470 60,342" fill="url(#tEarth)"/>
      <polygon points="580,278 320,406 320,470 580,342" fill="#5a2008"/>
      <path d="M320 150 580 278 320 406 60 278Z" stroke="rgba(255,255,255,.28)" stroke-width="3"/>
      <ellipse cx="230" cy="255" rx="52" ry="20" fill="#3f1d05" opacity=".28"/>
      <ellipse cx="356" cy="286" rx="42" ry="16" fill="#3f1d05" opacity=".28"/>
      <ellipse cx="452" cy="252" rx="30" ry="12" fill="#3f1d05" opacity=".26"/>
      <g transform="translate(220 205)"><polygon points="0,-46 54,-18 0,10 -54,-18" fill="url(#tCube)"/><polygon points="-54,-18 0,10 0,64 -54,36" fill="#d97706"/><polygon points="54,-18 0,10 0,64 54,36" fill="#b45309"/></g>
      <g transform="translate(360 236)"><ellipse cx="0" cy="34" rx="44" ry="18" fill="#7f1d1d"/><path d="M0 -46 L44 34 A44 18 0 0 1 -44 34 Z" fill="#f87171"/><path d="M0 -46 L10 0 L-8 6 Z" fill="rgba(255,255,255,.3)"/></g>
      <circle cx="470" cy="206" r="42" fill="url(#tSphere)"/><ellipse cx="458" cy="190" rx="12" ry="8" fill="#fff" opacity=".55"/>
      <g transform="translate(300 210)"><rect x="-7" y="10" width="14" height="46" rx="5" fill="#7c3f1d"/><circle cx="0" cy="-4" r="40" fill="url(#tLeaf)"/><circle cx="-18" cy="12" r="24" fill="url(#tLeaf)"/><circle cx="20" cy="8" r="26" fill="url(#tLeaf)"/></g>
    </g>`;
  },
  racing() {
    return `
    <g transform="translate(320 224)">
      <path d="M-240 160 L-120 -160 L120 -160 L240 160 Z" fill="#16202e" stroke="rgba(255,255,255,.14)" stroke-width="2"/>
      <path d="M-150 160 L-70 -160" stroke="#facc15" stroke-width="6" stroke-dasharray="26 22"/>
      <path d="M150 160 L70 -160" stroke="#facc15" stroke-width="6" stroke-dasharray="26 22"/>
      <g transform="translate(120 150)"><rect x="-8" y="-70" width="16" height="60" rx="8" fill="#0b1220" stroke="#1f2937"/><rect x="42" y="10" width="16" height="60" rx="8" fill="#0b1220" stroke="#1f2937"/></g>
      <g transform="translate(-20 10) rotate(8)">
        <rect x="-26" y="-52" width="52" height="104" rx="16" fill="#ef4444"/>
        <rect x="-18" y="-30" width="36" height="34" rx="8" fill="#bfdbfe"/>
        <rect x="-18" y="14" width="36" height="24" rx="8" fill="#1e293b"/>
        <rect x="-30" y="-30" width="8" height="24" rx="4" fill="#0b1220"/><rect x="22" y="-30" width="8" height="24" rx="4" fill="#0b1220"/>
        <rect x="-30" y="16" width="8" height="24" rx="4" fill="#0b1220"/><rect x="22" y="16" width="8" height="24" rx="4" fill="#0b1220"/>
      </g>
      <g fill="#0b1220" opacity=".7"><rect x="-210" y="120" width="70" height="12" rx="6"/><rect x="-196" y="140" width="70" height="12" rx="6"/></g>
    </g>`;
  },
  breakout() {
    const brick = (x, y, c) => `<rect x="${x}" y="${y}" width="86" height="26" rx="7" fill="${c}"/>`;
    return `
    <g transform="translate(320 224)">
      <rect x="-240" y="-160" width="480" height="320" rx="20" fill="#0b1320" stroke="rgba(255,255,255,.14)" stroke-width="2"/>
      ${brick(-230,-120,'#f87171')}${brick(-140,-120,'#fbbf24')}${brick(-50,-120,'#34d399')}${brick(40,-120,'#60a5fa')}${brick(130,-120,'#c084fc')}
      ${brick(-185,-86,'#fbbf24')}${brick(-95,-86,'#34d399')}${brick(-5,-86,'#60a5fa')}${brick(85,-86,'#f87171')}
      ${brick(-140,-52,'#34d399')}${brick(-50,-52,'#60a5fa')}${brick(40,-52,'#c084fc')}
      <circle cx="40" cy="40" r="14" fill="#fff"/>
      <rect x="-70" y="120" width="140" height="18" rx="9" fill="#22d3ee"/>
    </g>`;
  },
  cyber() {
    return `
    <defs><linearGradient id="shield" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#0f766e"/></linearGradient></defs>
    <g transform="translate(320 214)">
      <g stroke="rgba(94,234,212,.35)" stroke-width="2" fill="none">
        <circle cx="0" cy="0" r="190"/><circle cx="0" cy="0" r="150" stroke-dasharray="6 12"/>
      </g>
      <g fill="rgba(94,234,212,.7)"><circle cx="-190" cy="0" r="6"/><circle cx="190" cy="0" r="6"/><circle cx="0" cy="-190" r="6"/><circle cx="0" cy="190" r="6"/><circle cx="134" cy="-134" r="5"/><circle cx="-134" cy="134" r="5"/></g>
      <path d="M0,-150 C60,-126 96,-120 120,-116 V20 C120,96 66,140 0,164 C-66,140 -120,96 -120,20 V-116 C-96,-120 -60,-126 0,-150Z" fill="url(#shield)" stroke="rgba(255,255,255,.4)" stroke-width="4"/>
      <rect x="-34" y="-30" width="68" height="66" rx="14" fill="#042f2e"/>
      <path d="M-20,-30 v-14 a20 20 0 0 1 40 0 v14" fill="none" stroke="#042f2e" stroke-width="12"/>
      <circle cx="0" cy="2" r="8" fill="#5eead4"/><rect x="-3" y="6" width="6" height="16" rx="3" fill="#5eead4"/>
    </g>`;
  },
  runsheet() {
    return `
    <g transform="translate(320 220) rotate(-4)">
      <rect x="-180" y="-158" width="360" height="316" rx="18" fill="#fff7ed" stroke="#e7d3b6" stroke-width="2"/>
      <rect x="-150" y="-128" width="180" height="18" rx="9" fill="#0f766e" opacity=".85"/>
      <g stroke="#c7b299" stroke-width="3" stroke-linecap="round">${[-70,-30,10,50,90].map((y)=>`<line x1="-150" y1="${y}" x2="150" y2="${y}"/>`).join('')}</g>
      <g>${[-70,-30,10,50,90].map((y)=>`<rect x="-164" y="${y-11}" width="22" height="22" rx="6" fill="#fff" stroke="#0f766e" stroke-width="3"/>`).join('')}</g>
      <g stroke="#16a34a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${[-59,-19,21,61,101].map((y)=>`<path d="M-158 ${y} l6 7 11 -14"/>`).join('')}</g>
      <g transform="translate(210 70) rotate(42)"><rect x="-10" y="-90" width="20" height="150" rx="6" fill="#f59e0b"/><polygon points="-10,60 10,60 0,92" fill="#fde68a"/><rect x="-10" y="-90" width="20" height="14" fill="#ef4444"/></g>
    </g>`;
  },
  shop() {
    return `
    <defs>
      <linearGradient id="sCup" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fda4af"/><stop offset="1" stop-color="#f43f5e"/></linearGradient>
    </defs>
    <g transform="translate(320 214)">
      <rect x="-176" y="-158" width="352" height="30" rx="10" fill="#7c2d12"/>
      <g>${[-176,-132,-88,-44,0,44,88,132].map((x,i)=>`<rect x="${x}" y="-126" width="44" height="46" fill="${i%2?'#fb7185':'#fff7ed'}"/>`).join('')}</g>
      <rect x="-176" y="-86" width="352" height="8" fill="#7c2d12"/>
      <rect x="-156" y="18" width="312" height="122" rx="16" fill="#b45309"/>
      <rect x="-156" y="18" width="312" height="20" rx="10" fill="#f59e0b"/>
      <g transform="translate(0 -20)">
        <rect x="-20" y="-64" width="40" height="14" rx="7" fill="#e11d48"/>
        <rect x="8" y="-96" width="8" height="42" rx="4" fill="#22d3ee" transform="rotate(14)"/>
        <path d="M-44 -48 H44 L34 44 A44 20 0 0 1 -34 44 Z" fill="url(#sCup)"/>
        <circle cx="-10" cy="-2" r="10" fill="#fde68a"/><circle cx="14" cy="16" r="9" fill="#fb923c"/>
      </g>
      <g fill="#fbbf24" stroke="#f59e0b" stroke-width="3">${[0,1,2].map((i)=>`<ellipse cx="120" cy="${44-i*12}" rx="30" ry="12"/>`).join('')}</g>
      <g transform="translate(-126 44)"><rect x="-18" y="-26" width="36" height="52" rx="8" fill="#fff7ed"/><circle cx="0" cy="-13" r="4" fill="#b45309"/><rect x="-8" y="2" width="16" height="4" rx="2" fill="#b45309"/><rect x="-8" y="12" width="11" height="4" rx="2" fill="#b45309"/></g>
    </g>`;
  },
  simulator() {
    return `
    <g transform="translate(320 214)">
      <rect x="-190" y="-122" width="380" height="264" rx="20" fill="#0b1220" stroke="rgba(255,255,255,.16)" stroke-width="2"/>
      <rect x="-166" y="-96" width="332" height="212" rx="12" fill="#0f1b2d"/>
      <g transform="translate(-82 8)">
        <circle r="58" fill="none" stroke="#1e293b" stroke-width="16"/>
        <path d="M-58 0 A58 58 0 0 1 30 -49" fill="none" stroke="#38bdf8" stroke-width="16" stroke-linecap="round"/>
        <circle r="16" fill="#e2e8f0"/><line x1="0" y1="0" x2="30" y2="-42" stroke="#e2e8f0" stroke-width="6" stroke-linecap="round"/>
      </g>
      <g transform="translate(18 -52)">
        ${[['#34d399',152],['#fbbf24',112],['#60a5fa',82]].map(([c,w],i)=>`<g transform="translate(0 ${i*48})"><rect width="176" height="15" rx="7" fill="#1e293b"/><rect width="${w}" height="15" rx="7" fill="${c}"/></g>`).join('')}
      </g>
      <g transform="translate(18 96)"><ellipse cx="0" cy="0" rx="26" ry="10" fill="#fbbf24"/><text x="40" y="7" fill="#fef3c7" font-family="Segoe UI,Arial" font-size="20" font-weight="800">1,250</text></g>
    </g>`;
  },
  generic() {
    return `
    <defs><linearGradient id="gScreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0ea5e9"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs>
    <g transform="translate(320 220)">
      <rect x="-210" y="-130" width="420" height="240" rx="20" fill="#0b1220" stroke="rgba(255,255,255,.16)" stroke-width="3"/>
      <rect x="-186" y="-106" width="372" height="192" rx="12" fill="url(#gScreen)"/>
      <path d="M-60 0 l-40 34 40 34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M60 0 l40 34 -40 34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="-14" y="-34" width="28" height="120" rx="14" transform="rotate(20)" fill="#fff" opacity=".9"/>
      <rect x="-150" y="112" width="300" height="26" rx="13" fill="#1f2937"/>
      <g fill="#fde047"><path d="M150,-150 l8,16 18,3 -13,12 3,18 -16,-9 -16,9 3,-18 -13,-12 18,-3z"/><path d="M-170,-160 l5,11 12,2 -9,8 2,12 -10,-6 -10,6 2,-12 -9,-8 12,-2z" opacity=".9"/></g>
    </g>`;
  }
};

function tile(cx, cy, a, b) {
  const h = Math.max(14, Math.round(b * 0.4));
  return `<g transform="translate(${cx} ${cy})">
    <polygon points="0,${-b} ${a},0 0,${b} ${-a},0" fill="url(#pTop)"/>
    <polygon points="${-a},0 0,${b} 0,${b + h} ${-a},${h}" fill="url(#pSide)"/>
    <polygon points="${a},0 0,${b} 0,${b + h} ${a},${h}" fill="#0b6b31"/>
  </g>`;
}
function enemy(x, y) {
  return `<g transform="translate(${x} ${y})"><polygon points="0,26 -26,-18 0,-6 26,-18" fill="#a855f7"/><circle cx="0" cy="0" r="5" fill="#fde047"/></g>`;
}

/* ---------------- cover template ---------------- */
function coverHtml({ color, kicker, label, cameo, body }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{margin:0;padding:0;box-sizing:border-box}
    html,body{width:1200px;height:675px}
    .cover{width:1200px;height:675px;position:relative;overflow:hidden;color:#fff;font-family:'Segoe UI',Inter,system-ui,Arial,sans-serif;
      background:radial-gradient(920px 620px at 76% 24%, ${hexA(color,.55)} 0%, transparent 62%),
        linear-gradient(135deg, ${darken(color,.42)} 0%, ${darken(color,.7)} 52%, #100c0a 100%)}
    .dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.16) 1.4px,transparent 1.6px);background-size:26px 26px;opacity:.45;
      -webkit-mask-image:radial-gradient(120% 120% at 32% 22%,#000 18%,transparent 78%);mask-image:radial-gradient(120% 120% at 32% 22%,#000 18%,transparent 78%)}
    .copy{position:absolute;left:64px;top:68px;max-width:372px;z-index:3}
    .kick{display:inline-flex;align-items:center;gap:9px;font-size:15px;font-weight:800;letter-spacing:.13em;text-transform:uppercase;padding:7px 14px;border-radius:999px;
      background:rgba(12,10,9,.34);border:1px solid rgba(255,255,255,.26);margin-bottom:20px;color:${lighten(color)}}
    .kick i{width:9px;height:9px;border-radius:50%;background:currentColor;box-shadow:0 0 12px currentColor}
    h2{font-size:64px;line-height:1.02;font-weight:900;letter-spacing:-.015em;text-shadow:0 6px 26px rgba(0,0,0,.32);max-width:372px}
    .cameo{position:absolute;right:50px;bottom:44px;width:124px;height:124px;border-radius:50%;z-index:4;background:#fff;border:4px solid rgba(255,255,255,.92);box-shadow:0 16px 40px rgba(0,0,0,.36);overflow:hidden}
    .cameo img{width:100%;height:100%;object-fit:cover}
    .window{position:absolute;right:54px;top:88px;width:662px;z-index:2;border-radius:20px;overflow:hidden;background:#0b0f17;border:1px solid ${hexA(color,.5)};box-shadow:0 40px 90px rgba(0,0,0,.55),0 0 0 6px rgba(255,255,255,.05)}
    .bar{height:42px;display:flex;align-items:center;gap:8px;padding:0 16px;background:rgba(255,255,255,.06);border-bottom:1px solid rgba(255,255,255,.12)}
    .bar i{width:12px;height:12px;border-radius:50%;background:#ff5f57}.bar i:nth-child(2){background:#febc2e}.bar i:nth-child(3){background:#28c840}
    .bar b{margin-left:12px;font-size:13px;font-weight:700;color:#9fb6c8}
    .bar .live{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#6ee7b7}
    .bar .live::before{content:'';width:8px;height:8px;border-radius:50%;background:#34d399;box-shadow:0 0 10px #34d399}
    .window .screen{height:470px;background:#05080d;display:flex;align-items:center;justify-content:center}
    .window .screen img{display:block;max-width:100%;max-height:100%;object-fit:contain}
    .scene{position:absolute;right:16px;top:50%;transform:translateY(-50%);width:640px;height:440px;z-index:2}
    .scene svg{width:100%;height:100%}
  </style></head><body><div class="cover"><div class="dots"></div>
    <div class="copy"><div class="kick"><i></i>${esc(kicker)}</div><h2>${esc(label)}</h2></div>
    ${body}
    <div class="cameo"><img src="${cameo}" alt=""></div>
  </div></body></html>`;
}

function motifBody(type) {
  const svg = `<svg viewBox="0 0 640 440" fill="none" xmlns="http://www.w3.org/2000/svg">${SCENES[type] ? SCENES[type]() : SCENES.generic()}</svg>`;
  return `<div class="scene">${svg}</div>`;
}
function windowBody(dataUri) {
  return `<div class="window"><div class="bar"><i></i><i></i><i></i><b>finished build</b><span class="live">running</span></div><div class="screen"><img src="${dataUri}" alt=""></div></div>`;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function darken(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round(((n >> 16) & 255) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
}
function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 90), g = Math.min(255, ((n >> 8) & 255) + 90), b = Math.min(255, (n & 255) + 90);
  return `rgb(${r},${g},${b})`;
}

/* ---------------- inventory ---------------- */
function buildTargets(entries) {
  const courses = (() => { try { return JSON.parse(fs.readFileSync(COURSES, 'utf8')).courses || []; } catch { return []; } })();
  const collapsed = new Set();
  for (const c of courses) {
    if (!/World Workshop$/.test(c.name || '')) continue;
    (c.steps || []).forEach((s) => s && s.slug && collapsed.add(s.slug));
  }
  const demoFiles = new Set(fs.readdirSync(DEMOS).filter((f) => f.endsWith('.html')).map((f) => f.replace(/\.html$/, '')));
  return entries
    .filter((e) => !collapsed.has(e.id))
    .filter((e) => !e.cover || GENERIC.has(e.cover) || String(e.cover).startsWith(PUBLIC_PREFIX) || String(e.cover).startsWith('/og/covers/'))
    .map((e) => {
      const canvas = /-canvas$/.test(e.id);
      const demo = demoFiles.has(e.id) ? e.id : null;
      return { entry: e, canvas, demo, motif: motifFor(e.id) };
    });
}

async function captureDemo(browser, demoId) {
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 2 });
  const url = 'file:///' + path.join(DEMOS, demoId + '.html').replace(/\\/g, '/');
  await page.goto(url, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 1400));
  let buf = null;
  const el = (await page.$('#game')) || (await page.$('canvas'));
  if (el) buf = await el.screenshot({ type: 'png' });
  else buf = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 960, height: 540 } });
  await page.close();
  return Buffer.from(buf);
}

(async () => {
  const entries = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  let targets = buildTargets(entries);
  if (ONLY) targets = targets.filter((t) => t.entry.id === ONLY);
  if (!targets.length) { console.log('No covers needed. Nothing to do.'); return; }

  console.log(`Covers to build: ${targets.length} (${targets.filter((t) => t.canvas).length} screenshots, ${targets.filter((t) => !t.canvas).length} motifs)`);
  if (DRY) { targets.forEach((t) => console.log(`  ${t.canvas ? 'shot' : 'motif'}  ${t.entry.id}  [${t.motif}]`)); return; }

  fs.mkdirSync(OUTDIR, { recursive: true });
  const mascotCache = {};
  const mascot = (name) => {
    if (!mascotCache[name]) {
      mascotCache[name] = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'mascots', name + '-badge.webp')).toString('base64');
    }
    return mascotCache[name];
  };

  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 675, deviceScaleFactor: 1 });
  let made = 0;
  for (const t of targets) {
    const e = t.entry;
    const color = ENGINE_COLOR[e.engine] || '#70a3a7';
    let style = 'motif';
    let body = motifBody(t.motif);
    const canShot = t.demo && !/^roblox-/.test(e.id) && (t.canvas || t.motif === 'generic');
    if (canShot) {
      const shot = await captureDemo(browser, t.demo);
      const st = await sharp(shot).stats();
      const rich = Math.max(...st.channels.map((c) => c.stdev)) >= 6;
      if (rich) { style = 'shot '; body = windowBody('data:image/png;base64,' + shot.toString('base64')); }
    }
    const label = LABEL_OVERRIDE[e.id] || ((style === 'shot ' || ['generic', 'shop', 'simulator'].includes(t.motif))
      ? shortLabel(e)
      : (MOTIF_LABEL[t.motif] || shortLabel(e)));
    const kicker = t.canvas ? `${e.engine} · Finished build` : `${e.engine} · ${cap(e.difficulty || 'beginner')}`;
    const html = coverHtml({ color, kicker, label, cameo: mascot(cameoFor(e)), body });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.images].map((im) => new Promise((resolve) => {
      if (im.complete) return resolve();
      im.onload = im.onerror = resolve;
    }))));
    await new Promise((r) => setTimeout(r, 160));
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 675 } });
    const out = path.join(OUTDIR, e.id + '.webp');
    await sharp(png).webp({ quality: 82 }).toFile(out);
    console.log(`  ${style} ${e.id}  -> ${Math.round(fs.statSync(out).size / 1024)}KB`);
    made++;
  }
  await browser.close();

  if (WRITE) {
    const byId = new Map(entries.map((e) => [e.id, e]));
    for (const t of targets) {
      const e = byId.get(t.entry.id);
      if (e) e.cover = PUBLIC_PREFIX + e.id + '.webp';
    }
    fs.writeFileSync(DATA, JSON.stringify(entries, null, 2) + '\n');
    console.log(`Updated ${targets.length} covers in content/workshops.json`);
  } else {
    console.log('Images written. Re-run with --write to set the cover fields in content/workshops.json.');
  }
  console.log(`Done: ${made} covers in ${path.relative(ROOT, OUTDIR)}`);
})().catch((err) => { console.error(err); process.exit(1); });
