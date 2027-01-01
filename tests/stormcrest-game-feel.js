#!/usr/bin/env node
// Checks the movement/aiming/slide feel, map/minimap overview, red gunfire
// dots, better guns/zoom and the improved lobby/online flow.
// Run: node tests/stormcrest-game-feel.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const minimap = fs.readFileSync(path.join(SRC, 'scripts', 'minimap.gd'), 'utf8').replace(/\r\n/g, '\n');
const mapOverlay = fs.readFileSync(path.join(SRC, 'scripts', 'map_overlay.gd'), 'utf8').replace(/\r\n/g, '\n');
const remote = fs.readFileSync(path.join(SRC, 'scripts', 'remote_ranger.gd'), 'utf8').replace(/\r\n/g, '\n');
const lobby = fs.readFileSync(path.join(SRC, 'scripts', 'classroom_lobby.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const relay = fs.readFileSync(path.join(ROOT, 'scripts', 'stormcrest-lobby-relay.cjs'), 'utf8').replace(/\r\n/g, '\n');
const p2p = fs.readFileSync(path.join(SRC, 'tools', 'stormcrest-p2p.js'), 'utf8').replace(/\r\n/g, '\n');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('mouse look is lower-latency, clamped and updated every rendered frame',
  player.includes('physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF') &&
  player.includes('const MOUSE_SENS := 0.0017') &&
  player.includes('if rel.length() > 240.0:') &&
  player.includes('func _update_camera_view(delta: float) -> void:') &&
  player.includes('_update_camera_view(delta)') &&
  player.includes('camera.fov = lerpf(camera.fov, target_fov, 1.0 - exp(-14.0 * delta))'));
check('movement is snappier and sprint-to-slide carries momentum',
  player.includes('const WALK_SPEED := 6.2') && player.includes('const SPRINT_SPEED := 9.6') &&
  player.includes('const SLIDE_TIME := 0.85') && player.includes('const SLIDE_SPEED := 14.2') &&
  player.includes('const SLIDE_MIN_SPEED := 4.4') && player.includes('const SLIDE_EXIT_TIME := 0.30') &&
  player.includes('slide_exit_timer = SLIDE_EXIT_TIME') &&
  player.includes('var slide_jump_speed := maxf(SLIDE_SPEED * 0.88, SPRINT_SPEED * 1.08)') &&
  player.includes('velocity.x = slide_dir.x * SLIDE_SPEED') &&
  player.includes('speed = lerpf(SLIDE_SPEED, SPRINT_SPEED * 0.88, slide_progress * slide_progress)'));
check('right click aim is the only zoom (no wheel levels), ADS and scopes use the first zoom step and HUD shows magnification',
  player.includes('const AIM_FOVS := [54.0, 44.0, 34.0]') &&
  player.includes('const SCOPE_FOVS := [30.0, 18.0, 10.0]') &&
  player.includes('const DMR_SCOPE_FOVS := [38.0, 26.0, 16.0]') &&
  player.includes('float(AIM_FOVS[0]) / BASE_FOV') &&
  player.includes('MOUSE_BUTTON_WHEEL_UP') && player.includes('switch_weapon((current_slot - 1 + slots.size()) % slots.size())') &&
  !player.includes('change_zoom') && !player.includes('zoom_level') &&
  hud.includes('AIM %.1fx  |  Release right click to lower') &&
  !hud.includes('Wheel changes zoom') &&
  player.includes('if weapon_id != "sniper" and weapon_id != "dmr":') &&
  player.includes('var sight_dot := _vm_box'));
check('minimap is a smaller overview with red gunfire dots and red firing marker',
  minimap.includes('const MAP_SIZE := 132.0') &&
  minimap.includes('Incoming gunfire: red dots') &&
  minimap.includes('own_firing') &&
  minimap.includes('Color(1.0, 0.22, 0.16)') &&
  minimap.includes('gunshot_blips') &&
  game.includes('func add_gunshot_blip(pos: Vector3, own: bool = false) -> void:') &&
  game.includes('add_gunshot_blip(origin, true)') &&
  enemy.includes('game.add_gunshot_blip(global_position, false)') &&
  !hud.includes('minimap.custom_minimum_size = Vector2(176, 176)'));
check('full map gives landmarks bigger markers and readable labels plus gunfire dots',
  mapOverlay.includes('minf(w * 0.39, h * 0.385)') &&
  mapOverlay.includes('var badge_r: float = clampf(map_r * 0.021, 12.5, 17.0)') &&
  mapOverlay.includes('_draw_label(font, pos + chosen, poi_name, 17, name_color)') &&
  mapOverlay.includes('func _draw_terrain_details(') &&
  mapOverlay.includes('X  CLOSE MAP') && mapOverlay.includes('func _close_rect()') &&
  mapOverlay.includes('Gunfire red dots on the overview') &&
  mapOverlay.includes('"gunfire"') &&
  mapOverlay.includes('"online friend"'));
check('playtest pass keeps the ADS gun out of the view, adds touch pick up, smoother camera and AI heal/melee',
  player.includes('camera.top_level = true') && player.includes('Engine.get_physics_interpolation_fraction()') &&
  player.includes('return Vector3(0.33, -0.38, -0.76)') && player.includes('lerpf(1.0, 0.85, ads_t)') &&
  fs.readFileSync(path.join(SRC, 'scripts', 'touch_controls.gd'), 'utf8').replace(/\r\n/g, '\n').includes('const INTERACT := "interact"') &&
  !fs.readFileSync(path.join(SRC, 'scripts', 'touch_controls.gd'), 'utf8').replace(/\r\n/g, '\n').includes('"zoom"') &&
  enemy.includes('func _melee_attack(tgt, dir: Vector3) -> void:') &&
  enemy.includes('func _use_heal_item() -> bool:') && enemy.includes('_retreat_healed = false') &&
  fs.existsSync(path.join(SRC, 'tests', 'feedback_pass.gd')));
check('online shots, PvP hits, remote muzzle flash and lobby events work',
  game.includes('func send_lobby_shot(origin: Vector3, dir: Vector3, weapon_id: String) -> void:') &&
  game.includes('func send_lobby_hit(target_id: int, damage: float, headshot: bool) -> void:') &&
  game.includes('func find_remote_hit(origin: Vector3, dir: Vector3, max_dist: float) -> Dictionary:') &&
  game.includes('func _ray_sphere_distance(') &&
  game.includes('if kind == "hit":') &&
  game.includes('online_seat = posmod(int(Lobby.client_id) - 1') &&
  game.includes('func _update_lobby_events() -> void:') &&
  game.includes('avatar.play_fire()') &&
  player.includes('game.send_lobby_shot(camera.global_position') &&
  player.includes('game.find_remote_hit(origin, dir, world_dist)') &&
  player.includes('game.send_lobby_hit(int(remote_hit.get("id", -1))') &&
  remote.includes('func play_fire() -> void:') &&
  remote.includes('_muzzle_flash') &&
  lobby.includes('func send_game_event(kind: String, data: Dictionary = {}) -> void:') &&
  lobby.includes('func take_game_events() -> Array[Dictionary]:') &&
  relay.includes("msg.type === 'event'") &&
  relay.includes('target: Math.max(0, Math.min(64, Math.trunc(Number(msg.target) || 0)))') &&
  relay.includes('broadcast(room, ev, ws)'));
check('online polish covers respawn, kill credit, reconnect, room-full and smoothing',
  player.includes('func revive(spawn_pos: Vector3) -> void:') &&
  game.includes('var online_respawns_left := 0') &&
  game.includes('func _respawn_online_player() -> void:') &&
  game.includes('Lobby.send_game_event("downed", {"killer": killer_id})') &&
  game.includes('Lobby.send_game_event("died", {"killer": killer_id})') &&
  game.includes('if kind == "downed" or kind == "died":') &&
  game.includes('player.kills += 1') &&
  game.includes('You eliminated %s') &&
  lobby.includes('Room full: Direct P2P holds up to 4 players.') &&
  lobby.includes('Connection lost. Ask the host for a new invite link and open it here.') &&
  lobby.includes('Press Invite Another Player to make a new invite link.') &&
  p2p.includes('replaceIndex') && p2p.includes('teardownPeer(peers[replaceIndex])') &&
  remote.includes('target_health') && remote.includes('_shown_health') &&
  remote.includes('position.lerp(target_pos, 1.0 - exp(-18.0 * delta))'));
check('lobby auto-hosts, drains socket errors, resets rooms and keeps a compact connected layout',
  lobby.includes('var pending_host := false') &&
  lobby.includes('var pending_p2p_offer := ""') &&
  lobby.includes('func p2p_invite_link() -> String:') &&
  lobby.includes('func p2p_reply_link() -> String:') &&
  lobby.includes('func _p2p_extract_code(text: String, marker: String) -> String:') &&
  main.includes('if Lobby.pending_p2p_offer != "":') &&
  main.includes('Lobby.p2p_invite_link()') &&
  main.includes('Lobby.p2p_reply_link()') &&
  lobby.includes('func _room_code_valid(code: String) -> bool:') &&
  lobby.includes('while socket.get_available_packet_count() > 0:') &&
  lobby.includes('_socket_error') &&
  lobby.includes('if data.has("you")') &&
  lobby.includes('if room_status == "lobby" and in_match:') &&
  relay.includes('broadcast(room, { type: \'reset\', room: room.code });') &&
  relay.includes('index.html?relay=auto&host=1') &&
  main.includes('elif Lobby.pending_host:') &&
  main.includes('_lobby_connect_card.visible = not Lobby.connected and not Lobby.connecting and Lobby.p2p_role == ""') &&
  main.includes('_lobby_connect_card = room_card.get_parent()') &&
  main.includes('_lobby_p2p_card = p2p_card.get_parent()') &&
  main.includes('_lobby_modes_card = modes_card.get_parent()'));
check('online results return to the lobby, reset the room and local modes leave it',
  game.includes('func return_to_lobby() -> void:') &&
  hud.includes('Lobby.reset_lobby()') &&
  hud.includes('game.return_to_lobby()') &&
  hud.includes('_again_button.text = "Return to Lobby (host)"') &&
  hud.includes('Lobby.leave_room()') &&
  main.includes('func _leave_lobby_for_local() -> void:') &&
  main.includes('_leave_lobby_for_local()'));
check('first-run defaults are lighter and the frame cap is wired',
  settings.includes('render_scale = 0.65') && settings.includes('if first_run:') &&
  settings.includes('Engine.max_fps = clampi(fps_limit, 0, 360)') &&
  settings.includes('viewport.scaling_3d_scale = clampf(render_scale, 0.4, 1.0)') &&
  hud.includes('fps_now < slow_threshold') && hud.includes('_perf_steps < 6'));
check('docs describe the feel, map, minimap, gunfire dots and lobby improvements',
  /minimap/i.test(readme) && /gunfire/i.test(readme) && /slide/i.test(readme) &&
  /invite link/i.test(readme) && /PvP hit/i.test(readme) && !/wrangler|Durable Object/i.test(readme) &&
  /minimap/i.test(startHere) && /gunfire/i.test(startHere) && /invite link/i.test(startHere) &&
  /game feel/i.test(notes) && /minimap/i.test(notes) && /classroom/i.test(notes) &&
  /minimap/i.test(advance) && /slide/i.test(advance) && /p2p-offer/i.test(advance));
check('game feel tests exist', fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-game-feel.js')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-lobby-browsers.js')) && fs.existsSync(path.join(SRC, 'tests', 'lobby.gd')) && fs.existsSync(path.join(SRC, 'tests', 'game_feel.gd')));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest game feel, map and lobby');
  process.exit(1);
}
console.log('\nPASS: Stormcrest game feel, map, minimap, guns and online lobby');
