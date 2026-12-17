#!/usr/bin/env node
// tests/stormcrest-royale-starter.js
// Checks the Stormcrest Royale delivery: page links, Godot project zip,
// browser demo files, Godot Lab project, project settings and workshop code
// references. Run: node tests/stormcrest-royale-starter.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const JSZip = require(path.join(__dirname, '..', 'assets', 'vendor', 'jszip', 'jszip.min.js'));

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/stormcrest-royale-workshop.html';
const PAGES = [
  PAGE,
  ...Array.from({ length: 9 }, (_, i) => `workshops/stormcrest-royale-stage-${i + 1}.html`),
  'workshops/stormcrest-royale-labs.html',
  'workshops/stormcrest-royale-advance.html',
  'workshops/stormcrest-royale-advance-code.html',
  'workshops/stormcrest-royale-advance-gameplay.html',
  'workshops/stormcrest-royale-advance-world.html',
  'workshops/stormcrest-royale-advance-online.html',
  'workshops/stormcrest-royale-advance-debug.html'
];
const ZIP = path.join(ROOT, 'battle-royale-starter.zip');
const DEMO = path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale');
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const MIME = { '.html': 'text/html', '.zip': 'application/zip', '.js': 'text/javascript', '.wasm': 'application/wasm', '.pck': 'application/octet-stream' };

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const html = PAGES.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const zipLinks = [...html.matchAll(/<a[^>]*href="\.\.\/battle-royale-starter\.zip"[^>]*>/g)].map((m) => m[0]);
  check('page links the starter zip with download', zipLinks.length >= 2 && zipLinks.every((l) => /\bdownload\b/.test(l)), 'links ' + zipLinks.length);
  check('page links the browser demo', /href="demos\/stormcrest-royale\/index\.html"/.test(html));
  check('page links the empty TODO starter zip', /href="\.\.\/battle-royale-empty-starter\.zip"[^>]*download/.test(html));
  const checkpointLinks = [...html.matchAll(/href="\.\.\/battle-royale-checkpoint-(\d)\.zip"[^>]*download/g)].map((m) => m[1]);
  check('pages link all nine stage checkpoint zips', checkpointLinks.length >= 9 && new Set(checkpointLinks).size === 9, checkpointLinks.join(','));
  check('page links the Godot Lab project', /godot-lab\/index\.html\?project=stormcrest-royale/.test(html));
  check('page has nine stages', (html.match(/class="step-card br-stage"/g) || []).length === 9);
  check('pages have six lab canvases', ['wpn-canvas', 'ai-canvas', 'storm-canvas', 'loot-canvas', 'mastery-canvas', 'lobby-canvas'].every((id) => html.includes('id="' + id + '"')));
  check('labs page adds weapon mastery and classroom lobby labs', html.includes('id="lab-mastery"') && html.includes('id="lab-lobby"') && html.includes('Weapon Mastery and Skin Picker') && html.includes('Classroom Lobby Simulator'));
  check('advance page expands AI investigation and vault, door, crate examples', /func on_gunshot\(origin: Vector3\)/.test(html) && /alert_enemies_to_gunshot/.test(html) && /func try_vault\(\)/.test(html) && /func _on_body_entered\(body\)/.test(html) && /func open\(game_ref\)/.test(html));
  check('refreshed workshop screenshots exist', ['menu.webp', 'gameplay.webp', 'map.webp', 'lobby.webp', 'skins.webp'].every((f) => fs.existsSync(path.join(ROOT, 'assets', 'workshop-stormcrest', f)) && fs.statSync(path.join(ROOT, 'assets', 'workshop-stormcrest', f)).size > 5000));
  check('page has five debugging cards', (html.match(/class="dbg-card"/g) || []).length === 5);
  check('page has outcome, stuck and next blocks', html.includes('WS-OUTCOME:START') && html.includes('WS-STUCK:START') && html.includes('WS-NEXT:START') && html.includes('finishBanner'));
  check('page loads the workshop script', /assets\/js\/stormcrest-workshop\.js/.test(html));
  check('page carries workshop total and storage key', html.includes('data-workshop-total="9"') && html.includes('jvds-stormcrest-royale-v1'));

  // HTTP checks for the links
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('missing'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const zipRes = await fetch(base + '/battle-royale-starter.zip');
  const zipBytes = Buffer.from(await zipRes.arrayBuffer());
  check('starter zip downloads over HTTP', zipRes.status === 200 && zipBytes.length > 50000 && zipBytes[0] === 0x50 && zipBytes[1] === 0x4b, 'status ' + zipRes.status + ', ' + zipBytes.length + ' bytes');
  const demoRes = await fetch(base + '/workshops/demos/stormcrest-royale/index.html');
  check('browser demo index returns 200', demoRes.status === 200, 'status ' + demoRes.status);
  await new Promise((r) => server.close(r));

  const zip = await JSZip.loadAsync(fs.readFileSync(ZIP));
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  const has = (n) => names.includes('StormcrestRoyale/' + n);
  const required = [
    'project.godot', 'README.txt', 'START_HERE.md', 'NOTES.md', 'export_presets.cfg', 'build_web.ps1', 'icon.svg',
    'tools/brand-web.cjs', 'tools/stormcrest-p2p.js', 'tests/smoke.gd',
    'scenes/main.tscn', 'scenes/game.tscn', 'scenes/player.tscn', 'scenes/enemy.tscn', 'scenes/loot.tscn',
    'scripts/game.gd', 'scripts/player.gd', 'scripts/enemy.gd', 'scripts/world.gd', 'scripts/weapons.gd',
    'scripts/loot.gd', 'scripts/loot_manager.gd', 'scripts/storm.gd', 'scripts/hud.gd', 'scripts/overlay.gd',
    'scripts/minimap.gd', 'scripts/main.gd', 'scripts/settings.gd', 'scripts/sound.gd',
    'scripts/touch_controls.gd', 'scripts/character_preview.gd', 'scripts/profile.gd', 'scripts/map_overlay.gd', 'scripts/compass.gd', 'scripts/weapon_icon.gd', 'scripts/door.gd', 'scripts/loot_crate.gd', 'scripts/classroom_lobby.gd', 'scripts/training.gd', 'scripts/target.gd', 'scripts/still_bot.gd', 'scripts/remote_ranger.gd', 'scripts/duel.gd', 'scripts/duel_net.gd', 'scripts/duel_touch.gd', 'scenes/training.tscn', 'scenes/duel.tscn', 'tests/duel.gd', 'tests/ai_difficulty.gd', 'tests/ui_polish.gd', 'tests/world_pass.gd', 'tests/world_depth.gd', 'tests/firing_range.gd', 'tests/online_visuals.gd', 'tests/character_loadout.gd', 'tests/ai_loot_movement.gd', 'tests/controls.gd',
    'assets/audio/menu_loop.wav', 'assets/audio/shoot_rifle.wav', 'assets/audio/shoot_shotgun.wav', 'assets/audio/reload.wav', 'assets/audio/storm_alert.wav',
    'assets/audio/footstep.wav', 'assets/audio/impact.wav', 'assets/audio/ricochet.wav', 'assets/audio/shield_break.wav', 'assets/audio/heartbeat.wav', 'assets/audio/storm_ambience.wav'
  ];
  const missing = required.filter((n) => !has(n));
  check('zip contains the complete Godot project', missing.length === 0, missing.join(', ') || names.length + ' files');
  check('zip has no editor cache or web build output', !names.some((n) => n.includes('/.godot/') || n.includes('/build/')));

  const project = await zip.file('StormcrestRoyale/project.godot').async('string');
  check('project uses Compatibility renderer', /rendering_method="gl_compatibility"/.test(project));
  check('project names Stormcrest Royale and main scene', /config\/name="Stormcrest Royale"/.test(project) && /run\/main_scene="res:\/\/scenes\/main\.tscn"/.test(project));
  check('project registers Profile, Settings, Sound and Lobby autoloads', /Settings="\*res:\/\/scripts\/settings\.gd"/.test(project) && /Sound="\*res:\/\/scripts\/sound\.gd"/.test(project) && /Profile="\*res:\/\/scripts\/profile\.gd"/.test(project) && /Lobby="\*res:\/\/scripts\/classroom_lobby\.gd"/.test(project));
  const preset = await zip.file('StormcrestRoyale/export_presets.cfg').async('string');
  check('Web preset disables threads', /platform="Web"/.test(preset) && /variant\/thread_support=false/.test(preset));
  const smoke = await zip.file('StormcrestRoyale/tests/smoke.gd').async('string');
  check('smoke test covers the acceptance checks', ['player moves with input', 'weapon damages rival', 'weapon reloads', 'weapon pickup', 'AI navigates with NavigationAgent3D', 'AI shoots player', 'AI fights other AI', 'storm hurts player outside zone', 'victory triggers', 'defeat triggers'].every((s) => smoke.includes(s)));

  const scripts = {};
  for (const f of ['player.gd', 'enemy.gd', 'world.gd', 'storm.gd', 'loot_manager.gd', 'game.gd', 'hud.gd', 'weapons.gd']) {
    scripts[f] = await zip.file('StormcrestRoyale/scripts/' + f).async('string');
  }
  check('weapons define all six gun types', ['pistol', 'smg', 'ar', 'shotgun', 'sniper', 'dmr'].every((id) => scripts['weapons.gd'].includes('"' + id + '"')) && scripts['weapons.gd'].includes('RARITIES'));
  check('weapons define all five rarities', ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'].every((r) => scripts['weapons.gd'].includes(r)));
  check('player code matches workshop snippets', ['_fire', '_finish_reload', 'start_reload', 'switch_weapon', 'use_heal', 'use_shield', 'take_storm_damage', 'MOUSE_MODE_CAPTURED'].every((fn) => scripts['player.gd'].includes(fn)));
  check('enemy code has NavigationAgent3D and state machine', ['NavigationAgent3D', '_perceive', '_move_toward_target', '_shoot_at', 'PERSONALITIES', 'get_next_path_position', 'ENEMY_DAMAGE_SCALE'].every((fn) => scripts['enemy.gd'].includes(fn)));
  check('world code has landmarks and navmesh bake', ['POI_DEFS', '_build_town', '_build_industrial', '_build_farm', '_build_navigation', 'bake_from_source_geometry_data', 'MultiMeshInstance3D'].every((fn) => scripts['world.gd'].includes(fn)));
  check('storm code has six stages and damage check', (scripts['storm.gd'].match(/"wait":/g) || []).length === 6 && scripts['storm.gd'].includes('_choose_next_safe_zone') && scripts['storm.gd'].includes('is_outside'));
  check('loot code has rarity weights and hidden boost', scripts['loot_manager.gd'].includes('RARITY_WEIGHTS') && scripts['loot_manager.gd'].includes('HIDDEN_RARITY_WEIGHTS') && scripts['loot_manager.gd'].includes('spawn_all'));
  check('game code connects death signals and states', scripts['game.gd'].includes('player.died.connect(on_player_died)') && scripts['game.gd'].includes('on_enemy_died') && scripts['game.gd'].includes('Input.MOUSE_MODE_CAPTURED') && scripts['game.gd'].includes('OS.has_feature("web")'));
  check('hud has health, shield, minimap, briefing, pause and result', ['_shield_bar', '_health_bar', 'minimap', 'show_briefing', 'show_pause', 'show_result', 'toggle_inventory'].every((fn) => scripts['hud.gd'].includes(fn)));

  // Browser demo files
  for (const f of ['index.html', 'index.js', 'index.wasm', 'index.pck', 'index.png']) {
    check('demo file present: ' + f, fs.existsSync(path.join(DEMO, f)) && fs.statSync(path.join(DEMO, f)).size > 100, f);
  }
  const demoHtml = fs.readFileSync(path.join(DEMO, 'index.html'), 'utf8');
  check('demo shell has loading note, fullscreen and workshop link', demoHtml.includes('id="load-note"') && demoHtml.includes('id="sc-fullscreen"') && demoHtml.includes('/workshops/stormcrest-royale-workshop.html'));
  check('demo shell loads the Godot engine files', demoHtml.includes('src="index.js"') && demoHtml.includes('index.wasm') && demoHtml.includes('index.pck'));
  check('demo ships the direct P2P transport', fs.existsSync(path.join(DEMO, 'stormcrest-p2p.js')) && fs.statSync(path.join(DEMO, 'stormcrest-p2p.js')).size > 2000 && demoHtml.includes('src="stormcrest-p2p.js"'));
  const pckSize = fs.statSync(path.join(DEMO, 'index.pck')).size;
  check('demo PCK is small (procedural assets)', pckSize > 50000 && pckSize < 2000000, pckSize + ' bytes');

  // Godot Lab
  const lab = JSON.parse(fs.readFileSync(path.join(ROOT, 'workshops', 'godot-lab', 'projects.json'), 'utf8'));
  const labEntry = (lab.projects || []).find((p) => p.id === 'stormcrest-royale');
  check('Godot Lab lists Stormcrest Royale', !!labEntry && labEntry.zip === 'projects/stormcrest-royale.zip' && fs.existsSync(path.join(ROOT, 'workshops', 'godot-lab', labEntry.zip)), labEntry ? labEntry.zip : 'missing');
  const labZip = await JSZip.loadAsync(fs.readFileSync(path.join(ROOT, 'workshops', 'godot-lab', 'projects', 'stormcrest-royale.zip')));
  const labNames = Object.keys(labZip.files);
  check('Godot Lab zip has project.godot at the root', labNames.includes('project.godot') && labNames.some((n) => n === 'scenes/main.tscn'));

  // Reproducible starter zip
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-battle-royale-zip.js'), '--check'], { stdio: 'pipe' });
    check('starter zip is up to date with source', true);
  } catch (e) {
    check('starter zip is up to date with source', false, String(e.stdout || e.message).trim().slice(0, 120));
  }
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-battle-royale-empty.js'), '--check'], { stdio: 'pipe' });
    check('empty starter zip is up to date with source', true);
  } catch (e) {
    check('empty starter zip is up to date with source', false, String(e.stdout || e.message).trim().slice(0, 120));
  }
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-battle-royale-checkpoints.js'), '--check'], { stdio: 'pipe' });
    check('stage checkpoint zips are up to date with source', true);
  } catch (e) {
    check('stage checkpoint zips are up to date with source', false, String(e.stdout || e.message).trim().slice(0, 120));
  }
  const cp8 = await JSZip.loadAsync(fs.readFileSync(path.join(ROOT, 'battle-royale-checkpoint-8.zip')));
  const cp9 = await JSZip.loadAsync(fs.readFileSync(path.join(ROOT, 'battle-royale-checkpoint-9.zip')));
  const cpHas = (z, n) => Object.keys(z.files).includes('StormcrestRoyale/' + n);
  check('checkpoints include touch controls, character preview and profile', cpHas(cp9, 'scripts/duel.gd') && cpHas(cp9, 'scripts/duel_net.gd') && cpHas(cp9, 'scripts/duel_touch.gd') && cpHas(cp9, 'scenes/duel.tscn') && cpHas(cp8, 'scripts/touch_controls.gd') && cpHas(cp8, 'scripts/character_preview.gd') && cpHas(cp8, 'scripts/profile.gd') && cpHas(cp8, 'scripts/map_overlay.gd') && cpHas(cp8, 'scripts/compass.gd') && cpHas(cp9, 'scripts/touch_controls.gd') && cpHas(cp9, 'scripts/character_preview.gd') && cpHas(cp9, 'scripts/profile.gd') && cpHas(cp8, 'scripts/weapon_icon.gd') && cpHas(cp9, 'scripts/weapon_icon.gd') && cpHas(cp9, 'scripts/door.gd') && cpHas(cp9, 'scripts/loot_crate.gd') && cpHas(cp8, 'scripts/classroom_lobby.gd') && cpHas(cp9, 'scripts/classroom_lobby.gd'));
  const emptyZipFile = path.join(ROOT, 'battle-royale-empty-starter.zip');
  if (fs.existsSync(emptyZipFile)) {
    const emptyZip = await JSZip.loadAsync(fs.readFileSync(emptyZipFile));
    const read = async (n) => { const f = emptyZip.file('StormcrestRoyale/' + n); return f ? await f.async('string') : ''; };
    const emptyMain = await read('scripts/main.gd');
    const emptyPlayer = await read('scripts/player.gd');
    const emptyEnemy = await read('scripts/enemy.gd');
    const emptyWorld = await read('scripts/world.gd');
    check('empty starter carries TODOs for the main systems', /TODO Stage 8/.test(emptyMain) && /TODO Stage 2/.test(emptyPlayer) && /TODO Stage 4/.test(emptyEnemy) && /TODO Stage 5/.test(emptyWorld));
    check('empty starter opens as a Godot project', (await read('project.godot')).includes('config/name="Stormcrest Royale"') && (await read('scenes/main.tscn')).includes('main.gd'));
    const emptyTouch = await read('scripts/touch_controls.gd');
    const emptyPreview = await read('scripts/character_preview.gd');
    const emptyProfile = await read('scripts/profile.gd');
    const emptyMap = await read('scripts/map_overlay.gd');
    const emptyCompass = await read('scripts/compass.gd');
    const emptyWeaponIcon = await read('scripts/weapon_icon.gd');
    const emptyDoor = await read('scripts/door.gd');
    const emptyCrate = await read('scripts/loot_crate.gd');
    const emptyLobby = await read('scripts/classroom_lobby.gd');
    check('empty starter carries new script stubs and TODOs', /TODO Stage 8/.test(emptyTouch) && /TODO Stage 8/.test(emptyPreview) && /TODO Stage 8/.test(emptyProfile) && /TODO Stage 8/.test(emptyMap) && /TODO Stage 8/.test(emptyCompass) && /TODO Stage 8/.test(emptyWeaponIcon) && /TODO Stage 5/.test(emptyDoor) && /TODO Stage 5/.test(emptyCrate) && /TODO Stage 8/.test(emptyLobby) && /hitboxes/.test(emptyEnemy) && /slide/.test(emptyPlayer));
  } else {
    check('empty starter zip exists', false);
  }
  const labFiles = Object.keys(labZip.files).filter((n) => !labZip.files[n].dir);
  check('Godot Lab zip carries the same project scripts', ['scripts/player.gd', 'scripts/enemy.gd', 'scripts/world.gd', 'scripts/storm.gd', 'scripts/touch_controls.gd', 'scripts/character_preview.gd', 'scripts/profile.gd', 'scripts/map_overlay.gd', 'scripts/compass.gd', 'scripts/weapon_icon.gd', 'scripts/door.gd', 'scripts/loot_crate.gd', 'scripts/classroom_lobby.gd', 'scenes/game.tscn'].every((n) => labFiles.includes(n)) && !labFiles.some((n) => n.includes('/build/') || n.includes('/.godot/')), labFiles.length + ' files');

  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest Royale delivery');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest Royale project, demo, Godot Lab and workshop links');
})().catch((e) => { console.error(e); process.exit(1); });
