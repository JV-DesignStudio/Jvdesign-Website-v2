#!/usr/bin/env node
/* Build per-stage Stormcrest Royale checkpoint zips.
   Each zip holds the finished reference scripts for that stage plus a small
   CHECKPOINT.md so a learner can compare one stage at a time.
   Usage: node scripts/build-battle-royale-checkpoints.js [--check] */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const JSZip = require(path.join(ROOT, 'assets', 'vendor', 'jszip', 'jszip.min.js'));
const FIXED_DATE = new Date('2026-01-01T00:00:00Z');
const STAGES = [
  { n: 1, title: 'Welcome to the Island', files: ['scripts/world.gd'] },
  { n: 2, title: 'Become the Player', files: ['scripts/player.gd'] },
  { n: 3, title: 'Pick Up Your First Weapon', files: ['scripts/weapons.gd', 'scripts/player.gd'] },
  { n: 4, title: 'Create Your Enemies', files: ['scripts/enemy.gd'] },
  { n: 5, title: 'Build the Island', files: ['scripts/world.gd', 'scripts/door.gd', 'scripts/loot_crate.gd'] },
  { n: 6, title: 'Loot and Backpack', files: ['scripts/loot.gd', 'scripts/loot_manager.gd', 'scripts/player.gd'] },
  { n: 7, title: 'The Storm Is Coming', files: ['scripts/storm.gd', 'scripts/minimap.gd', 'scripts/enemy.gd'] },
  { n: 8, title: 'Bring Everything Together', files: ['scripts/game.gd', 'scripts/hud.gd', 'scripts/overlay.gd', 'scripts/main.gd', 'scripts/settings.gd', 'scripts/sound.gd', 'scripts/touch_controls.gd', 'scripts/character_preview.gd', 'scripts/map_overlay.gd', 'scripts/compass.gd', 'scripts/profile.gd', 'scripts/weapon_icon.gd', 'scripts/classroom_lobby.gd', 'scripts/training.gd', 'scripts/target.gd'] },
  { n: 9, title: 'Make It Yours', files: ['scripts/weapons.gd', 'scripts/player.gd', 'scripts/enemy.gd', 'scripts/world.gd', 'scripts/storm.gd', 'scripts/loot_manager.gd', 'scripts/touch_controls.gd', 'scripts/character_preview.gd', 'scripts/map_overlay.gd', 'scripts/compass.gd', 'scripts/profile.gd', 'scripts/weapon_icon.gd', 'scripts/door.gd', 'scripts/loot_crate.gd', 'scripts/classroom_lobby.gd', 'scripts/training.gd', 'scripts/target.gd', 'scripts/duel.gd', 'scripts/duel_net.gd', 'scripts/duel_touch.gd', 'scenes/duel.tscn', 'scripts/settings.gd', 'scripts/game.gd', 'scripts/hud.gd', 'scripts/main.gd', 'scripts/loot.gd'] }
];
function zipPath(stage) { return path.join(ROOT, 'battle-royale-checkpoint-' + stage.n + '.zip'); }
async function buildStage(stage) {
  const zip = new JSZip();
  const notes = ['# Stormcrest Royale - Checkpoint ' + stage.n, '', 'Stage ' + stage.n + ': ' + stage.title, '', 'Reference scripts completed by the end of this stage:', ''];
  for (const rel of stage.files) {
    const file = path.join(SRC, rel);
    if (!fs.existsSync(file)) throw new Error('missing ' + rel);
    zip.file('StormcrestRoyale/' + rel, fs.readFileSync(file), { date: FIXED_DATE, unixPermissions: 0o644 });
    notes.push('- `' + rel + '`');
  }
  notes.push('', 'Copy a file into your own project only after trying the stage yourself.', 'Run `godot --headless --path . -s tests/smoke.gd` after you copy it.', '');
  zip.file('StormcrestRoyale/CHECKPOINT.md', notes.join('\n'), { date: FIXED_DATE, unixPermissions: 0o644 });
  for (const entry of Object.values(zip.files)) if (entry.dir) entry.date = FIXED_DATE;
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 }, platform: 'UNIX', streamFiles: false });
}
(async () => {
  const check = process.argv.includes('--check');
  let out = 0;
  for (const stage of STAGES) {
    const buffer = await buildStage(stage);
    const outFile = zipPath(stage);
    if (check) {
      if (!fs.existsSync(outFile)) { console.error('  [FAIL] missing ' + path.basename(outFile)); process.exit(1); }
      const same = crypto.createHash('sha256').update(fs.readFileSync(outFile)).digest('hex') === crypto.createHash('sha256').update(buffer).digest('hex');
      if (!same) { console.error('  [FAIL] out of date ' + path.basename(outFile)); process.exit(1); }
      out++;
    } else {
      fs.writeFileSync(outFile, buffer);
      console.log('  [OK] wrote ' + path.basename(outFile) + ' (' + buffer.length + ' bytes)');
    }
  }
  if (check) console.log('  [PASS] all ' + out + ' stage checkpoint zips match source');
})().catch((err) => { console.error(err.message); process.exit(1); });
