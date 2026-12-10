#!/usr/bin/env node
/**
 * build-roblox-starter.js (A3401)
 *
 * The Roblox workshops all start from the Studio Baseplate template. Their old
 * download was a README-only reference. This writes a minimal, valid .rbxlx
 * place (Workspace with a Baseplate Part and a SpawnLocation, plus the standard
 * services) so the learner has a real starting place to open in Roblox Studio.
 *
 * Run: node scripts/build-roblox-starter.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, 'downloads');
const CHECK = process.argv.includes('--check');

const IDS = [
  'roblox-adventure-workshop',
  'roblox-battle-workshop',
  'roblox-corruption-obby-workshop',
  'roblox-creator-journey',
  'roblox-horror-workshop',
  'roblox-obby-workshop',
  'roblox-pirate-workshop',
  'roblox-simulator-workshop',
  'roblox-tycoon-workshop'
];

const IDENTITY = '\t\t\t\t\t<R00>1</R00>\n\t\t\t\t\t<R01>0</R01>\n\t\t\t\t\t<R02>0</R02>\n' +
  '\t\t\t\t\t<R10>0</R10>\n\t\t\t\t\t<R11>1</R11>\n\t\t\t\t\t<R12>0</R12>\n' +
  '\t\t\t\t\t<R20>0</R20>\n\t\t\t\t\t<R21>0</R21>\n\t\t\t\t\t<R22>1</R22>';

function part(ref, name, x, y, z, sx, sy, sz, extra) {
  return `\t\t<Item class="Part" referent="${ref}">
\t\t\t<Properties>
\t\t\t\t<token name="shape">1</token>
\t\t\t\t<bool name="Anchored">true</bool>
\t\t\t\t<bool name="CanCollide">true</bool>
\t\t\t\t<CoordinateFrame name="CFrame">
\t\t\t\t\t<X>${x}</X>
\t\t\t\t\t<Y>${y}</Y>
\t\t\t\t\t<Z>${z}</Z>
${IDENTITY}
\t\t\t\t</CoordinateFrame>
\t\t\t\t<Color3uint8 name="Color3uint8">4288914341</Color3uint8>
\t\t\t\t<token name="Material">256</token>
\t\t\t\t<Vector3 name="size">
\t\t\t\t\t<X>${sx}</X>
\t\t\t\t\t<Y>${sy}</Y>
\t\t\t\t\t<Z>${sz}</Z>
\t\t\t\t</Vector3>
\t\t\t\t<string name="Name">${name}</string>
${extra || ''}\t\t\t</Properties>
\t\t</Item>`;
}

function service(cls, name) {
  return `\t<Item class="${cls}" referent="RBX${cls.toUpperCase()}0000000000000000000000000001">
\t\t<Properties>
\t\t\t<string name="Name">${name}</string>
\t\t</Properties>
\t</Item>`;
}

function build() {
  const spawnExtra = '\t\t\t\t<bool name="Neutral">true</bool>\n' +
    '\t\t\t\t<bool name="Enabled">true</bool>\n' +
    '\t\t\t\t<bool name="AllowTeamChangeOnTouch">false</bool>\n';
  return `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">
\t<External>null</External>
\t<External>nil</External>
\t<Item class="Workspace" referent="RBXWORKSPACE0000000000000000000001">
\t\t<Properties>
\t\t\t<string name="Name">Workspace</string>
\t\t\t<bool name="FilteringEnabled">true</bool>
\t\t</Properties>
${part('RBXBASEPLATE0000000000000000000001', 'Baseplate', 0, -10, 0, 512, 20, 512)}
${part('RBXSPAWN0000000000000000000001', 'SpawnLocation', 0, 0.5, 0, 12, 1, 12, spawnExtra)}
\t</Item>
${service('Lighting', 'Lighting')}
${service('Players', 'Players')}
${service('ReplicatedStorage', 'ReplicatedStorage')}
${service('ServerScriptService', 'ServerScriptService')}
${service('StarterPlayer', 'StarterPlayer')}
${service('StarterGui', 'StarterGui')}
</roblox>
`;
}

function main() {
  const xml = build();
  let changed = 0;
  for (const id of IDS) {
    const out = path.join(OUTDIR, id + '-starter.rbxlx');
    let have = '';
    try { have = fs.readFileSync(out, 'utf8'); } catch {}
    if (CHECK) {
      if (have !== xml) { console.log('  [FAIL] ' + path.basename(out) + ' is missing or out of date'); process.exitCode = 1; }
    } else if (have !== xml) {
      fs.writeFileSync(out, xml);
      changed++;
    }
  }
  if (CHECK) {
    if (!process.exitCode) console.log('  [PASS] Roblox starters in sync (' + IDS.length + ' places)');
    return;
  }
  console.log('  [OK] wrote Roblox starters (' + IDS.length + ' places, ' + changed + ' changed)');
}

if (require.main === module) main();
module.exports = { IDS, build };
