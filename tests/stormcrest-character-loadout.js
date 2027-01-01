#!/usr/bin/env node
// Checks the Character / Loadout menu, richer player UI and model updates.
// Run: node tests/stormcrest-character-loadout.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const remote = fs.readFileSync(path.join(SRC, 'scripts', 'remote_ranger.gd'), 'utf8').replace(/\r\n/g, '\n');
const preview = fs.readFileSync(path.join(SRC, 'scripts', 'character_preview.gd'), 'utf8').replace(/\r\n/g, '\n');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const relay = fs.readFileSync(path.join(ROOT, 'scripts', 'stormcrest-lobby-relay.cjs'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('settings persist player name, outfit palette and loadout',
  settings.includes('var player_name := ""') && settings.includes('var look_palette := "classic"') &&
  settings.includes('var loadout: Array[String] = ["pistol"]') && settings.includes('const LOOK_PALETTES :=') &&
  settings.includes('func sanitize_loadout') && settings.includes('func get_loadout()') &&
  settings.includes('func set_loadout') && settings.includes('func get_player_name') &&
  settings.includes('config.set_value("profile", "player_name"') && settings.includes('config.set_value("loadout", "weapons"') &&
  settings.includes('ch["color"] = palette["color"]'));
check('player starts unarmed and has a detailed viewmodel',
  player.includes('slots = []') && !player.includes('Settings.get_loadout()') &&
  player.includes('ammo_pool = {"light": 0, "medium": 0, "shells": 0, "heavy": 0}') &&
  player.includes('# Extra sleeve, shoulder pad and glove detail') && player.includes('glove := Color(0.16, 0.18, 0.24)') &&
  player.includes('Vector3(0.075, 0.24, 0.1), steel.darkened(0.12)') && player.includes('glass, Vector3(0, 0.215, -0.68)'));
check('main menu has its own Character / Loadout screen',
  main.includes('_build_character_menu()') && main.includes('"Character / Loadout"') && main.includes('_character_layer') &&
  main.includes('_char_name_input') && main.includes('_char_palette_buttons') && main.includes('_char_loadout_summary') &&
  main.includes('Every battle royale match starts unarmed on a drop ship') &&
  main.includes('_on_look_palette_selected') && main.includes('_char_skin_choice_opt') &&
  main.includes('_refresh_character_menu') && main.includes('_on_character_menu'));
check('HUD has richer player UI: name, stance, health feedback, chips and reload bar',
  hud.includes('_player_name_label') && hud.includes('_player_name_label.text = "%s  |  %s%s%s"') &&
  hud.includes('_slot_panels') && hud.includes('_reload_bar = StatBar.new') && hud.includes('_health_bar.fill_color = Color(0.32, 0.9, 0.45)') &&
  hud.includes('chip_label.text = "%d %s"') && hud.includes('var reload_value: float = player.get_reload_progress()') && hud.includes('_reload_bar.value = reload_value'));
check('models are more detailed across rivals, remote players and previews',
  enemy.includes('# Armour, visor and gear detail') && enemy.includes('Vector3(0.34, 0.2, 0.08), accent') &&
  remote.includes('var _body_color') && remote.includes('var _hat_kind') && remote.includes('"tophat":') &&
  remote.includes('hat: String = "auto"') && preview.includes('## Animated 2D preview') &&
  preview.includes('Profile.get_banner_color()') && preview.includes('"explorer":') && preview.includes('Shoulder weapon silhouette'));
check('online sync carries outfit palette and hat, relay forwards them',
  game.includes('"look": Settings.active_look_palette()') && game.includes('"hat": str(Settings.get_character()["hat"])') &&
  game.includes('for palette in Settings.LOOK_PALETTES') && game.includes('avatar.setup(str(data.get("name", "Ranger")), body_col, accent_col, hat_id)') &&
  relay.includes("look: cleanName(msg.look || player.look, 'classic')") && relay.includes("hat: cleanName(msg.hat || player.hat, 'auto')"));
check('docs describe Character / Loadout, player UI and model visuals',
  /Character \/ Loadout/.test(readme) && /loadout/i.test(readme) && /Character \/ Loadout/.test(startHere) &&
  /Character \/ Loadout/.test(notes) && /look palette/i.test(notes) && /Character \/ Loadout/.test(advance));
check('character loadout tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'character_loadout.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-character-loadout.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest character loadout'); process.exit(1); }
console.log('\nPASS: Stormcrest Character / Loadout, player UI and model visuals');
