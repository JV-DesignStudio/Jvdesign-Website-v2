# Stormcrest Royale - Technical Notes

These notes are for mentors and for learners who want to go deeper.

## Browser constraints

- GDScript only. No C#, no GDExtension, no native plugins.
- Compatibility renderer (OpenGL ES 3 / WebGL 2). No Forward+ features.
- Export preset `variant/thread_support=false`, so the game runs single-threaded
  and does not require COOP/COEP headers on the web server.
- All geometry is procedural (PrimitiveMesh and one SurfaceTool ground mesh).
  The PCK is around 280 KB and the exported WASM is the standard Godot 4.7
  runtime (about 40 MB uncompressed, much smaller with gzip/brotli).
- Audio is 19 tiny synthesised WAV files. Browsers only allow audio after a
  click, and the main menu Play button provides that first interaction.
- Pointer lock: the game requests `MOUSE_MODE_CAPTURED` from the Drop In button
  click. On the web, if the browser drops pointer lock, `game.gd` notices and
  opens the pause menu after a short grace period. Resume captures the mouse
  again. The briefing screen always explains the controls first.

## Performance choices

- Vegetation is drawn with three MultiMeshInstance3D nodes (trunks plus two
  pine tiers), not hundreds of separate mesh nodes.
- Materials are cached in `world.gd` (`_mats`) so buildings share them.
- There are no per-loot lights. Rarity is shown with emissive materials and a
  translucent beam instead of OmniLight3D, which keeps the forward renderer
  fast on integrated graphics.
- Settings > Render quality sets `Viewport.scaling_3d_scale` to 0.7, 0.85 or
  1.0. Shadows can be switched off separately.
- AI perception runs about every 0.35 to 0.55 seconds per rival, not every
  frame. Path targets are refreshed on movement changes, not every tick.
- Loot pickups share cached meshes and materials, skip shadow casting and use
  `visibility_range_end` (models 18/26/34 m, beams 36/54/70 m for Low/Medium/
  High). Loot crates stop processing until opened and stop again when the lid
  settles. The minimap redraws at 20 Hz instead of every frame.
- Rivals share part meshes, keep one material per colour for hit flash, cull
  fine detail beyond 38/50/62 m and whole bodies beyond 74/92/115 m, and run
  NavigationAgent avoidance only on Medium and High quality. Perception reads
  the game's enemy list directly instead of copying groups every scan.
- `world.refresh_quality()` picks one 52 m shadow split on Low or two splits
  at 74/96 m on Medium/High, and trims weather particles to 35%/65%/100% for
  Low/Medium/High. Low quality updates weather transforms every fourth frame.
  `game.apply_quality()` forwards quality changes to the world and every rival.
- First-run settings are now Low (fast), 0.6 render scale, shadows off, and a
  60 FPS cap in the browser (`Engine.max_fps = 60`). Loot and rival models are
  merged and static world meshes are batched.
- The HUD performance guard samples FPS while playing: under 55 FPS for 1.0
  seconds it steps render scale down by 10% (minimum 45%), sets Low quality and
  turns shadows off once scale reaches 70%, up to four steps, then saves.
- Distant rivals update AI/raycasts at 20-30 Hz (still moving every physics tick) and Low quality hides consumable loot rings/beams with 24 m ring / 40 m beam ranges. F3 shows FPS, render scale and draw calls.
- The full 60-rival loot budget is 190 items (was 280). The per-frame ammo
  pickup loop walks the loot array backwards instead of calling
  `duplicate()` every frame.
- `world._batch_static_meshes()` merges 1,442 static world MeshInstance3D nodes
  into 2 vertex-coloured ArrayMesh batches after the navmesh bake (lit and
  unshaded; vertex-coloured ground/hills and transparent water stay separate). Dynamic roots
  (ocean, lake, banners, windmill rotor, doors, crates) stay separate. Rival
  bodies and limbs merge into about 7 vertex-coloured meshes per rival, and loot
  models merge into one mesh per pickup; shared loot meshes/materials remain
  cached for the ring/beam caches.

## Game feel, map, minimap and online shots

- **Aiming/movement:** the ranger turns physics interpolation off, updates the
  camera rotation and FOV every rendered frame (`_update_camera_view`), clamps
  pointer-lock motion spikes and uses 0.0017 mouse sensitivity. Walk/sprint/
  jump speeds are slightly faster and ground acceleration is 52 (58 when
  stopping). ADS FOVs are 54/44/34, sniper scope FOVs 30/18/10, DMR scope FOVs
  38/26/16. The wheel changes zoom only while aiming and the HUD shows the real
  magnification, as does the scope overlay.
- **Slide:** slide lasts 0.85 s at 14.2 m/s, triggers from 4.4 m/s or while
  sprinting, exits with 0.30 s of carried momentum, and slide-jumping keeps
  108% sprint speed. Camera roll and eye height were smoothed; reduced motion
  turns bob and roll off.
- **Guns:** every non-scope gun gets a top rail, glowing front sight and trigger
  guard, plus the existing rarity gem and skin colours.
- **Minimap:** `minimap.gd` is a 132 px whole-island overview (biomes, landmark
  dots, lake, hills, storm, supply, classmates). `game.gunshot_blips` records
  shots from the player and rivals; the minimap draws fading red gunfire dots
  and turns the player's own marker into a red dot while firing. The full map
  has larger markers (17 px glow), larger 15 px label pills, gunfire dots and a
  legend entry.
- **Online playing together (website only):** the shipped lobby needs no hosted
  service. Create Room starts Direct P2P and produces an invite link
  (`#p2p-offer=...`); opening that link auto-joins and produces a reply link
  (`#p2p-reply=...`). The host pastes the reply link and presses Connect Reply.
  Up to four browsers connect through the P2P host-star, with no Cloudflare or
  relay required. Shared `event` packets forward shot and PvP hit events
  through the P2P host-star (and the optional local LAN relay when used).
  Remote shots draw tracers, play distance-scaled weapon sounds, add red minimap
  blips and trigger `remote_ranger.play_fire()` muzzle flashes. `player._fire`
  checks `game.find_remote_hit()` (head and body spheres per remote avatar)
  before local hits; a remote hit sends a `hit` event with target, damage and
  headshot, and the target applies it through `player.take_damage`. Online
  matches give each client a different spawn seat (`posmod(client_id - 1, ...)`)
  and reserve the online seats before placing bots. The first online death
  enters `state = "respawn"` for 2.5 s (`online_respawns_left = 1`), sends a
  `downed` event, then `player.revive()` restores 100 health at a spawn away
  from classmates. A final death sends `died` with the killer id, reports the
  result and the attacker gets a kill plus a kill-feed line. Remote avatars
  smooth health (`target_health` / `_shown_health`) and move/yaw at 18 Hz
  interpolation. The P2P host reuses a closed/error slot on the next invite so
  a dropped student can reconnect with a new link; a fifth player gets
  "Room full: Direct P2P holds up to 4 players." and a lost guest gets a
  "new invite link" message. The lobby
  auto-joins from an invite link, auto-copies the invite/reply links, shows
  copyable links in the P2P card, drains socket error packets for the optional
  relay, resets rooms locally and remotely, and offers Return to Lobby or Leave
  Room on the result screen. The connected layout hides the connect/P2P cards
  and puts Copy/Start/Leave above the fold; starting local modes leaves any
  room first.
- **Tests:** `tests/stormcrest-game-feel.js`, `tests/stormcrest-performance-classroom.js`,
  `tests/stormcrest-classroom-link.js` and `tests/lobby.gd` cover these paths.

## Weapon tiers, headshots and gun feel

- `Weapons.RARITIES` now carries `mag_mult`, `recoil_mult`, `spread_mult`, `reload_mult`, `head_mult` and a named `perk` (Standard, Steady, Precise, High Caliber, Mythic). `Weapons.mag_size()` and `Weapons.headshot_multiplier()` apply those to both the ranger and rivals; `power_score()` values the perks so AI weapon comparison prefers real upgrades.
- `player.gd` uses tier recoil, spread, reload and magazine values. Recoil now climbs with a deterministic per-shot left/right `pattern_yaw`, ADS multiplies recoil by 0.8 and spread by 0.28, hipfire multiplies recoil by 1.35 and bloom by 1.15, and headshots deal 2.0x at Common up to 2.7x at Legendary. A headshot passes `was_headshot` to `enemy.take_damage()`, which increases flinch and hit flash and pauses a burst.
- Rivals loot weapons (including higher-tier copies of the same gun once the score is a real upgrade), carry their magazine/tier into reload and accuracy, and drop non-Common weapons when eliminated. Player headshot kills add a HEADSHOT! kill-feed line; the HUD weapon label shows the tier perk, and loot beams/rings scale with rarity.
- Tests: `tests/weapons_rarity.gd` covers tier fields, magazine growth, headshot multipliers and AI score ordering; `tests/ai_loot_movement.gd` adds a same-gun Legendary upgrade pickup check; `tests/stormcrest-weapons-rarity.js` checks source, AI pickup, drop and docs.

## Easy classroom joins and performance

- **Performance:** loot and rival resource sharing, distance culling, quality
  aware shadows and weather, lighter minimap and loot budgets, and the adaptive
  performance guard above.
- **Classroom quick start (website only):** open Classroom Lobby and press
  Create Room. Direct P2P creates an invite link and copies it when ready; a
  student opens that link, joins automatically and copies a reply link. Send
  the reply link back, paste it into the host's reply field and press Connect
  Reply. The host presses Start Match at the top of the lobby. No server,
  Cloudflare or account is needed for up to four browsers. Invite Another Player
  repeats the invite/reply link step for each extra student.
- **Optional local teacher relay:** `npm run relay:stormcrest -- --open` starts
  the static site and a LAN WebSocket relay on port 8789 and opens the demo.
  The relay injects a `stormcrest-lan-origin` meta tag with the teacher's LAN
  address, so short 4-letter room codes and `?room=CODE` auto-join work without
  any hosted service. The Direct P2P card is hidden while the relay is active.
- **Tests:** `tests/performance.gd` checks shared loot/rival resources,
  culling, quality toggles, shadow splits, weather trimming and the loot budget;
  `tests/stormcrest-performance-classroom.js` checks the source, relay LAN tag,
  class link flow and docs; `tests/stormcrest-classroom-link.js` fetches the
  relay-served demo and verifies the LAN meta tag and port.

## Navigation

`world.gd` bakes a NavigationMesh at runtime from the StaticBody3D colliders
using `NavigationServer3D.parse_source_geometry_data` and
`bake_from_source_geometry_data`. Collision mask 1 is parsed, agent radius is
0.5 m, height 1.8 m, max climb 0.6 m. Buildings have 2.4 m door gaps so the
baked navmesh connects interiors to the outdoors. If the bake ever produces no
polygons, `_move_toward_target` in `enemy.gd` falls back to direct steering
while still using NavigationAgent3D. Rival agents enable avoidance on Medium
and High quality (`avoidance_enabled = Settings.quality > 0`, with at most 4
nearby neighbours) so they steer around each other instead of bunching up;
Low quality turns avoidance off for extra FPS on school laptops. `world.find_cover_point()` samples nearby ground points and uses a physics
ray from the candidate eye to the threat to find real cover behind buildings or
crates; rivals use it when reloading or hurt. AI difficulty (Easy, Normal,
Hard) scales accuracy, damage, fire rate and speed and can be changed live from
the pause menu.

## Shooting and damage

- `player.gd` fires a circular cone from the camera forward vector: each pellet
  picks a random angle and a radius of `sqrt(rand) * spread`, so the spread is
  a clean disc rather than a rotated square. Spread includes bloom, stance,
  movement and air penalties; aiming reduces it to 35%.
- Each weapon defines `falloff` (how much damage is lost at maximum range) and
  `bloom` (how fast spread grows while firing). Damage = base x rarity x falloff
  x hit-zone multiplier. Headshots are 1.75x, body shots 1.0x and leg shots
  0.8x. Rivals have a 0.5 m capsule plus a 0.32 m head SphereShape3D so
  shoulders, heads and hats register reliably.
- Bloom decays each physics frame, so short bursts stay accurate while long
  automatic fire opens up the reticle.

## Movement and animation

- `try_slide()` starts a 0.62 s slide from sprint speed. While sliding the
  collision capsule uses the crouch height, movement follows `slide_dir` with
  friction, the camera rolls and dips, FOV kicks wider, the viewmodel sweeps
  back and dust puffs spawn. Jumping ends the slide and carries momentum into
  the jump. Ctrl while standing still still crouches.
- The viewmodel now animates sprint lowering, reload tilt, idle breathing,
  landing dip, slide sweep and recoil. Rivals have animated leg/arm pivots, an
  aim pose, weapon recoil and muzzle smoke. Loot spins and bobs.

## Map detail

- Roads gained gravel shoulders and wheel ruts; lamp posts line the routes.
- Bushes, flowers and clouds are MultiMeshes with low-poly spheres, keeping the
  extra detail to a few draw calls. Houses gained rugs and tables, the lake and
  town have benches, the industrial yard has barrels and the farm has a turning
  windmill. Tree MultiMeshes are built once after every tree position exists, so
  the scattered trees are rendered too.

## Profile, map and supply drop

- `scripts/profile.gd` is an autoload saving XP, levels, lifetime stats, win
  streaks and three deterministic daily contracts in
  `user://stormcrest_profile.cfg`. Everything stays on this device. `record_event`
  updates daily contract progress; `finish_match` adds match XP, records medals
  and returns the result screen summary.
- `scripts/map_overlay.gd` draws a full-screen map (M, touch MAP or gamepad Back)
  with roads, landmark labels, storm rings, supply marker and player arrow.
  `scripts/compass.gd` draws a top-centre bearing strip with cardinal points
  and nearby landmark markers.
- After 45 seconds `game.gd` calls `_spawn_supply_drop()` inside the safe zone:
  a glowing crate and beam spawn two legendary weapons, a shield potion and a
  medkit, plus a kill-feed note. It shows on the minimap and full map.

## Weapon mastery and classroom lobby

- Each weapon stores mastery points in `Profile.weapon_points` from damage
  dealt. `Weapons.SKINS` unlocks Standard, Gilded (300), Crimson Edge (800),
  Arctic Camo (1500) and Stormforged (2500). `Settings.weapon_skins` remembers
  the choice; `Settings.get_weapon_visuals()` recolours the viewmodel and HUD
  silhouette.
- `scripts/classroom_lobby.gd` (autoload `Lobby`) connects with a
  `WebSocketPeer` to the classroom relay, handles room state/start/standings and
  seeds the match from the host's shared seed (`game._world_seed`). The
  exported shell sets `window.STORMCREST_RELAY` from `?relay=` (`auto` means
  same origin), and the autoload converts an http(s) base to ws(s) plus
  `/stormcrest-lobby`. `scripts/stormcrest-lobby-relay.cjs` serves the site
  and WebSocket on port 8789 with in-memory rooms for LAN use.
- `tools/stormcrest-p2p.js` adds Direct P2P with no relay server. It uses a
  WebRTC data channel with STUN (none on localhost), a manual offer/answer
  code exchange, and a polled state queue. `window.StormcrestP2P` exposes
  `host`, `join`, `acceptAnswer`, `send`, `poll` and `close`. In P2P mode the
  host side of `classroom_lobby.gd` acts as the room server: it tracks the
  guest name, sends `welcome`, `state`, `start`, `standings` and `reset`, and
  relays nothing because the data channel is direct. This is a shared-seed
  competition with synced ranger positions.
- `scripts/duel_net.gd` is the host-authoritative compact duel model and
  `scripts/duel.gd` / `scenes/duel.tscn` are the small arena scene. Both players
  share a walled arena with cover boxes and two health pads. The host validates
  movement speed, resolves shots against the other ranger and cover, owns health,
  eliminations, loot and the winner, and broadcasts `duel_state` snapshots at
  20 Hz. The guest sends `duel_move` and `duel_fire`; the host answers with
  `duel_state` and `duel_event`. First to 3 eliminations wins, each hit does 25
  damage, health pads restore 35 and respawn after 8 seconds. The host sends
  `duel_restart` for a rematch. `tests/duel.gd` checks the arena rules, loot and
  snapshot agreement; `tests/stormcrest-duel-p2p.js` checks duel messages over a
  real WebRTC data channel between two browser pages.

## AI difficulty and squad pressure

- `Settings.get_difficulty_scale()` (and the matching `DIFFICULTY_SCALES` in
  `enemy.gd`) defines Easy, Normal and Hard with eight scales: accuracy, damage,
  fire_rate, speed, reaction, engage, squad and pressure.
  - Easy: accuracy 0.72, damage 0.75, fire_rate 0.8, speed 0.9, reaction 1.15,
    engage 0.85, squad 0.45, pressure 0.75.
  - Normal: accuracy, damage, fire_rate and speed 1.0, reaction 1.0, engage
    1.0, squad 0.75, pressure 1.0.
  - Hard: accuracy 1.25, damage 1.35, fire_rate 1.15, speed 1.08, reaction 0.8,
    engage 1.15, squad 1.0, pressure 1.25.
- Reaction time, engage range and difficulty labels come from Settings and are
  applied in `enemy.configure()`. `Settings.difficulty_label()` explains each
  preset in one sentence.
- Squad pressure: a rival in combat shares the target every 1.8 to 3 seconds
  with allies within 22 metres (`game.share_target_with_squad`). Allies in
  explore, loot or investigate move to a flank point beside the sighting and
  join combat; rivals already in the storm or retreating ignore the call.
  Squad-aware strafing keeps each rival on its `flank_sign` side instead of
  randomly flipping.
- Late-game movement: when 9 or fewer rangers are alive, explore picks a hunt
  point next to the nearest opponent (clamped to the storm safe zone), and a
  rival that has wandered for 9 seconds divided by its pressure scale also gets
  a hunt point. This reduces long quiet stretches and bunched stuck packs.
- Tests: `tests/ai_difficulty.gd` checks the presets, squad calls, storm
  immunity, hunt points and full matches on Easy, Normal and Hard;
  `tests/stormcrest-ai-difficulty.js` checks source and doc sync; the existing
  `tests/full_match.gd` covers the normal pacing window.

## Input, accessibility and settings polish

- `Settings` stores `left_handed` (controls), `hud_scale` 0.85-1.15
  (controls) and `compact_hud` (hud). `Settings.touch_layout_scale()` applies
  compact HUD and size to the touch overlay.
- `scripts/touch_controls.gd` builds the stick and buttons from the live
  layout: left-handed mode moves the stick to the right side, mirrors the
  button positions to the left and changes the look-drag region to the left
  64 percent of the screen. Compact HUD and HUD size shrink button radii and
  offsets so the cluster still fits at 844x390 and 390x844. The hint text
  follows the active layout.
- Pause settings add Left-handed touch, Compact HUD, Touch HUD size and a
  reticle palette picker, and show the one-sentence difficulty label. Keyboard,
  controller and menu control hints are split into separate readable lines.
- Menu focus: main menu, settings, lobby, bot lobby and the HUD pause,
  briefing and result panels mark every button, slider, check button, text box
  and option list focusable. D-pad or left stick moves focus with a repeat
  delay on the stick, A activates the focused control or toggles a check
  button, and B or Esc goes back. Gamepad button events call
  `set_input_as_handled()` so the built-in focus action does not fire twice.
- Colour-blind reticle palettes remain in `Settings.RETICLE_PALETTES` with
  `Settings.RETICLE_MAPS`; the pause menu now offers the same unlocked picker
  as the main settings screen. Tests: `tests/ui_polish.gd` checks persistence,
  touch layout fit and limits, left-handed mirroring, gamepad focus passing,
  pause options and palette definitions; `tests/stormcrest-ui-polish.js`
  checks the source and docs.

## Weather particles, ambience and Co-op Island Survival

- Weather now drives particles and sound. `_setup_weather_particles()` builds a
  camera-following MultiMesh: rain streaks in Storm Front, drifting leaves in
  Golden Hour, slow motes in Misty Dawn and pollen in Clear Skies.
  `_update_weather_particles()` wraps them around the camera. Storm Front also
  flashes lightning by boosting the sun energy temporarily.
- `assets/audio/rain_loop.wav` and `wind_loop.wav` are looped by Sound;
  `Sound.set_weather_ambience(weather_id)` sets rain/wind volume per preset
  (stormy loudest, misty softest, clear silent) and `_apply_weather()` calls it.
- P2P arena adds `island_cove` (Island Cove) to the map list and a `survival`
  mode: 1-4 players hold the cove against endless waves. Wave count, bot health
  and damage scale each round (up to 9 bots) with faster fire gaps; clearing a
  wave spawns the next immediately, and the match ends only when both/all
  players fall, reporting the wave reached. The host remains authoritative for
  bot movement, damage, waves and snapshots.
- Lobby: host button "Start Co-op Island Survival" calls
  `Lobby.start_p2p_survival()`, sends `mode: survival` and `map: island_cove`,
  and Duel scene shows "Survival Wave N" and an Overrun overlay with wave
  reached. Rematch keeps Island Cove; tests: `tests/duel.gd`, `tests/modes.gd`,
  `tests/world_depth.gd` and the updated JS checks.

## Island depth and gun feel

- Weather: `world.gd` selects one of four seeded presets (`clear`, `golden`,
  `misty`, `stormy`) and applies sky, horizon, sun angle/colour/energy, fog and
  ambient values. `get_weather()` and `weather_title()` expose the current
  preset.
- Terrain detail: a walkable plank bridge with railings crosses Lake Lumo to the
  shrine island; Driftwood Bay gains a fishing pier with posts and boats; each
  landmark gets themed props (market stalls, storage tanks, coops and fences,
  log piles and trail signs, well, radar dish and bunker, crystals, braziers,
  standing stones and a grove ring). Houses gain a shelf and bed. Themed props
  are counted by `get_theme_prop_count()`.
- Gun feel: the DMR now has a ground loot model and a scoped ADS view with
  `DMR_SCOPE_FOVS`; tracers use per-weapon colours and widths via
  `spawn_tracer(..., weapon_id)`; muzzle flashes scale and tint per weapon;
  `Sound.play_weapon` varies pitch for each gun.
- Attachments: `Weapons.ATTACHMENTS` defines Extended Mag, Tactical Grip and
  Laser Sight. Loose loot can roll an attachment at a small chance; picking it
  up sets a global flag (`has_extended_mag`, `has_grip`, `has_laser`) that
  affects every carried weapon: Extended Mag adds 50% magazine size
  (`_mag_size`), Grip cuts recoil by 28% and bloom growth by 35%, and Laser
  Sight tightens spread by 35%. Picked attachments also add small visible parts
  to the first-person viewmodel.
- Tests: `tests/world_depth.gd` checks weather, themed props, attachments,
  DMR scope/loot model and muzzle-flash scaling; `tests/stormcrest-world-depth.js`
  checks source and docs.

## World pass: spread spawns, survival AI and Crestfall DMR

- Spawns use farthest-point sampling in `game._assign_spawns()` instead of
  threshold greedy with a 0-distance fallback. The player is placed first, then
  each rival takes the candidate furthest from everyone already placed, so 31
  or 41 rangers spread evenly across the island. The world generates 420
  candidate spawn points. The first storm wait is 120 seconds and rivals use a
  calmer engage range for the first 20 seconds.
- Rival counts are raised to 40 (`AI_COUNT := 40`, settings clamp 1-40, bot
  lobby slider 40, Big Island preset). Extra rivals scale normal loot spawns by
  four each above 30.
- AI survival: rivals start with at least one heal item. Wounded rivals rest
  and heal (`_try_rest_and_heal` / `rest` state) when no target is visible,
  retreat and use cover earlier (heal_at values raised), search loot with a
  0.25 s scan throttle, and walk to unopened loot crates (`_find_nearest_crate`)
  and open them when no loose loot is close. The earlier squad pressure and
  late-game hunt still apply.
- Island: a 15th landmark, Ranger Camp, sits at (-88, -60) with tents, palisade
  posts, a watchtower, campfire, crates, loot and a banner. New roads link it to
  Storm Spire and Signal Station. `_build_world_props()` adds 22 waist-high
  barricade cover walls (some with nearby loot) and hay bales around the farm.
- Guns: `Weapons.DEFS` gains the `dmr` Crestfall DMR (46 damage, 190 m range,
  8-round magazine, heavy ammo, semi-auto). It has a first-person viewmodel,
  HUD silhouette icon, enemy model length, loot weight and rifle-class sound.
  Training Range carries six weapons with key 6 and shows 1-6.
- Tests: `tests/world_pass.gd` checks spawn spread, 40 rivals, 120 s first
  wait, Ranger Camp, AI rest/heal and crate finding, and the DMR;
  `tests/stormcrest-world-update.js` checks source and docs.

## P2P arena upgrades

- `tools/stormcrest-p2p.js` now runs a host-star: one host holds up to three
  WebRTC data channels (4 players total). `host()` opens slot 1, `invite()`
  adds the next guest slot, `acceptAnswer()` replies to the latest invite,
  `send()` broadcasts from the host (guest sends to the host) and
  `sendTo(slot, text)` targets one guest. Host incoming messages carry
  `__peer = slot`; `poll()` returns `opened` slots so Lobby can attach each new
  guest. `tests/stormcrest-p2p-multi.js` checks all four pages.
- `scripts/classroom_lobby.gd` maps slot N to player id N+1, welcomes each
  guest with its id, and pings duel/co-op starts with mode, map and player
  count. P2P results/standings are keyed per player id.
- `scripts/duel_net.gd` has three maps (`MAP_ORDER`: courtyard, depot, towers),
  four weapons (`WEAPONS`: pistol, rifle, shotgun, sniper with per-weapon
  damage, cooldown, pellets, spread and range), health pads and weapon pads,
  2-4 player FFA, three co-op bot waves (2, 3 and 4 bots), per-player series
  wins (`series`), map/match metadata and shot events with tracer start/end
  points. The host validates movement speed, cover, hit rays, cooldowns, pellet
  spread, loot, wave progression and the winner.
- `scripts/duel.gd` renders all opponents and bots, rebuilds the arena on a map
  change, draws fading tracer and impact meshes, tracks local health changes for
  damage feedback, shows weapon/map/wave/series HUD text and a Leave button.
- `scripts/duel_touch.gd` adds a touch stick, look drag and held FIRE button
  (plus a Leave button in the HUD), following left-handed, compact HUD and HUD
  size settings.
- Tests: `tests/duel.gd` (maps, weapons, series rematch, coop waves, 4P spawns,
  touch), `tests/stormcrest-p2p-multi.js` (4-browser transport), plus the
  existing P2P/duel browser tests.

## Workshop labs and media

- The workshop is split into a hub, nine stage pages, a Build labs page and an
  Advance and debugging page. The six browser labs simulate weapon tuning, AI
  behaviour, storm timing, loot rarity, weapon mastery skins and the classroom
  lobby; their constants mirror weapons.gd, profile.gd, enemy.gd, storm.gd,
  loot_manager.gd and classroom_lobby.gd.
- Refreshed screenshots in assets/workshop-stormcrest cover the main menu,
  gameplay HUD, full map, classroom lobby and Settings > Cosmetics weapon skins.

## Vaulting, doors, crates and smarter AI

- `player.try_vault()` casts a waist ray forward, measures the obstacle top
  with a downward ray and finds a landing spot beyond it. Jumping while moving
  forward starts a short scripted arc over crates, benches and low walls.
- `scripts/door.gd` adds automatic swinging doors to houses, warehouses and the
  barn. Doors collide on layer 2 (not baked into the navmesh) and swing open
  when an Area3D sees the player or a rival approach.
- `scripts/loot_crate.gd` adds 12 searchable crates around the landmarks. E
  opens the lid and spawns an extra loot roll beside the crate.
- Rivals now hear gunshots (`alert_enemies_to_gunshot` in `game.gd` and
  `on_gunshot` in `enemy.gd`), investigate the noise, avoid repeating the same
  landmark, lead moving targets, fire automatic weapons in bursts and retarget
  if they get stuck.

## Weapon identity, inventory and cosmetics

- `weapon_icon.gd` draws a distinct 2D silhouette for each gun in the HUD. The
  viewmodels in `player.gd` and the ground pickup models in `loot.gd` use
  different barrels, stocks, scopes, magazines and colours per weapon.
- Ammo loot within 2.5 m is auto-collected by `game._process()`. The backpack is
  capped at 3 weapon slots, 3 bandages, 2 medkits and 2 shield potions, and the
  HUD now shows slots, consumables and all four ammo pools at all times.
- `Profile` stores unlockable banners (levels and wins); `Settings` gates hats
  and reticle palettes on level and daily-contract progress. The main menu shows
  the equipped banner colour and the Warm-up Range button (five nearby rivals,
  no storm, no profile changes). First-run coach marks step through move, look,
  shoot and loot, and low FPS automatically lowers render scale.

## Phones and gamepads

- `scripts/touch_controls.gd` is a Control on top of the HUD. The first
  `InputEventScreenTouch` turns on `player.touch_mode`. The left side is a
  virtual stick, the right side is a look pad, and circular buttons fire, aim,
  jump, reload, swap weapon, heal, shield and crouch.
- Touch mode skips mouse capture, and `game.gd` does not auto-pause for a
  missing pointer lock while touch mode is active. This is what lets the web
  build work on a phone without a mouse.
- `player.gd` polls the first connected gamepad every physics frame: left
  stick moves, right stick looks, triggers fire and aim, A jumps, X reloads,
  Y picks up, B swaps weapon, and the D-pad heals or shields.
- Settings stores touch/gamepad look sensitivity, stick dead zone, aim assist,
  screen shake, reduced motion, crosshair size and reticle palettes. Mobile
  first-run defaults use a 0.7 render scale and shadows off.
- Rivals pick a character from `Settings.CHARACTERS` for their colours and hat.
  Winning unlocks the seventh character, Champion, saved in the settings file.
- On touch or gamepad, aim assist nudges yaw and pitch toward a rival near the
  centre of the screen while aiming or firing.
- Loot now has 160 spawns across the 140 metre island, with extra open-world
  loot spots between the 18 landmarks. Rivals pick a landmark inside the safe
  zone about 60% of the time so they use the whole island.

## Island life update

- Walkable hills: `world.gd` keeps four `HILL_DEFS` entries (centre, radius,
  height). `terrain_height_at(x, z)` evaluates a smooth cosine bell
  `height * 0.5 * (1 + cos(PI * t))`, keeping the maximum slope under 38 degrees
  so a CharacterBody3D can walk up every hill. `_build_hills` builds a ringed
  SurfaceTool mound mesh with vertex colours and analytic normals, plus a
  matching `ConcavePolygonShape3D` collider on the obstacle body. Each summit
  gets a flag, pole, crate and hidden loot point; scatter trees, bushes, rocks,
  barricades, hay bales and POI props skip hill footprints. Spawn points, summit
  crates, loot points and safe-zone drops snap to the hill height.
- More places: three new landmarks bring the island to 18. Breezy Bluff (30,
  -96) has a lookout tower, wind flags and a windbreak; Stonewater Quarry (108,
  16) has terraced walls, cut blocks, a crane and an office shed; Dewdrop
  Orchard (2, 100) has rows of fruit trees, a packing shed, fence and apple
  crates. Roads connect all three to the existing network and searchable crates
  and themed props extend to them automatically.
- Better spawns and more players: the spawn candidate field grew to 900 points,
  the player starts from an inner-ring pool (18 to 92 metres from the centre)
  and farthest-point assignment still spreads every rival apart. The rival cap
  is now 60 with 60 names, `Settings.match_bot_count` clamps to 60 and the Bot
  Lobby has a Mega Island (60 rivals) preset next to Big Island (40 rivals).
  Loot still scales four spawns per rival above 30.
- Map feel and UI: `map_overlay.gd` draws the lake, walkable hills with contour
  rings, two-tone roads, storm and safe-zone glows, type-shaped landmark
  markers with label pills, a player heading ring, north marker, 50 m scale
  bar, legend, and live landmark, ranger and weather counts. `minimap.gd` adds
  the lake, hills, roads, storm glow, frame and north tick. HUD panels use the
  glass-style shadowed theme with health and shield numbers, and the main menu
  wraps the title in a glass card with an island feature line.
- Smoother play: `physics/common/physics_interpolation` is enabled so physics
  bodies render smoothly between ticks, world box and cylinder meshes are
  cached, and the sun uses two-split shadows with a 92 metre shadow distance.
- Tests: `tests/island_life.gd` checks 18 landmarks, the height field, walkable
  slope limits, concave hill colliders, terrain-aware spawns, summit loot and a
  real player walk up a hill. `tests/world_pass.gd` now runs the 60-rival match
  and checks the new places and spawn spread.

## Pistol-only start, attachments, recoil and melee

- Spawn loadout: `player.gd` always starts a Battle Royale match with one
  Pepper Pistol and 24 light ammo, regardless of old saved loadout settings.
  The Character / Loadout screen now shows the always-pistol rule and keeps the
  weapon skin picker. Duels start on the pistol and the Firing Range keeps all
  six guns.
- Attachments: added Muzzle Brake (recoil x0.6) and Speed Loader (reload time
  x0.68) alongside Extended Mag (+50% magazine, tops up the live magazine on
  pickup), Tactical Grip (recoil x0.72, bloom x0.65) and Laser Sight (spread
  x0.65). All five roll as loot, show in a HUD Attachments line, add viewmodel
  parts and apply to every carried gun; rivals loot and use all five too.
- Recoil and hipfire spread: weapon recoil and base spread were raised, firing
  while not aiming adds a 1.25x recoil multiplier, hipfire bloom is stronger
  than ADS bloom, and the Duel Arena now has transient camera recoil separated
  from aim so it settles back. Weapon definitions give each gun its own recoil
  and spread.
- Melee: `player.try_melee()` is bound to V by default (rebindable in Settings >
  Key bindings), L3 on a gamepad and the touch MELEE button. It sweeps a short
  close-range cone for 55 damage, costs no ammo, has a 0.55 second cooldown and
  swings the viewmodel.
- Tests: `tests/melee_combat.gd` checks hipfire vs ADS spread, recoil and
  Muzzle Brake, Speed Loader reload scaling, Extended Mag live top-up, HUD
  attachment labels and melee damage/cooldown; `tests/stormcrest-melee-combat.js`
  checks source and docs.

## Rival looting, movement, controls and workshop pass

- AI looting: rivals start with a Pistol and use `_find_best_loot()` which
  scores nearby weapons with `_weapon_value()` (damage, fire rate and range),
  prefers missing attachments, and collects healing or shield items when hurt.
  The loot state now sets `loot_state_timer` from distance so the rival reaches
  the item instead of abandoning the walk on the next frame. Rivals pick up all
  five attachment pickups (Extended Mag, Tactical Grip, Laser Sight, Muzzle
  Brake and Speed Loader) and the effects apply to their magazines, reload
  speed and shot accuracy.
- AI movement and items: rivals sprint when travelling far, in the storm or
  retreating, crouch while resting or healing in cover, jump (including when
  stuck), slide into a retreat or while sprinting, and vault low obstacles with
  `try_jump()`, `try_slide()` and `try_vault()`. They still open crates,
  search loose loot and use healing and shield items.
- Controls everywhere: `Settings` now defines the single keyboard, controller,
  touch, duel and training control strings used by the briefing, pause menu,
  How to Play, Firing Range and Duel Arena. Player adds Q quick-swap and C as
  an alternate crouch/slide key, and movement also accepts arrow keys. HUD adds
  gamepad D-pad right for the map and Start for pause. The Firing Range now has
  the shared touch controls and pause handling, and the Duel Arena supports
  gamepad movement, look and fire. Settings > Key bindings (`DEFAULT_KEYBINDS`,
  `get_key`, `set_key`, `key_name`, `reset_keybinds`) lets players rebind reload,
  interact, heal, shield, inventory, map, jump, sprint, crouch and swap.
- Unlockable outfit colours: `Settings.is_look_palette_unlocked()` gates
  Sunset (Level 2), Ocean (Level 4), Forest (3 matches), Royal (2 daily
  contracts), Midnight (Level 6) and Snow (1 win or 4 daily contracts).
  `active_look_palette()` falls back to Classic, and the Character / Loadout
  screen shows lock requirements and only allows unlocked choices.
- Audio and optional relay prep: a quietly looping synthesised `menu_loop.wav`
  plays on the main menu and stops in matches, training and the duel arena.
  The website lobby works entirely on the static site with Direct P2P links;
  an optional self-hosted relay can still be used with `?relay=https://host`
  if a classroom wants short room codes, but no hosted service is required.
- Workshop: stage 2 covers the updated keyboard controls, stage 4 covers rival
  looting, movement and items with verified snippets, stage 5/8/9 counts are
  updated to 18 landmarks, 60 rivals and the new Character / Loadout screen,
  and Advance gains two new cards with verified snippets.
- Tests: `tests/ai_loot_movement.gd` checks weapon upgrades, all attachments,
  healing/shield pickups, crouch, jump, slide, sprint and vault.
  `tests/stormcrest-ai-loot-movement.js` and
  `tests/stormcrest-controls.js` cover source and docs.

## Character / Loadout, player UI and online room fix

- Settings now persist `player_name`, `look_palette` and a sanitized `loadout`
  (`Settings.sanitize_loadout`, `get_loadout`, `set_loadout`,
  `get_player_name`). `LOOK_PALETTES` adds Classic, Sunset, Ocean, Forest,
  Royal, Midnight and Snow outfit colours, and the look palette is saved and
  shared with online friends; `get_character()` applies the chosen
  palette and keeps the hat override. `Lobby.default_name()` uses the saved
  player name when set.
- `main.gd` has a dedicated Character / Loadout modal built by
  `_build_character_menu`: a larger animated preview, name field, seven
  character buttons, outfit colour buttons, hat and banner pickers, the
  always-Pepper-Pistol start note and a weapon skin picker with progress. All
  changes save immediately and refresh both the menu and the old Settings
  controls.
- `player.gd` starts every Battle Royale match with only the Pepper Pistol and
  24 light ammo (loadout selection no longer changes spawns). The first-person arms gained
  shoulder, cuff, glove and accent pieces and every weapon viewmodel gained
  sights, rails, stocks, grips, muzzles or bipods.
- Better player UI: HUD adds `_player_name_label` (name and live stance:
  SPRINT, AIM, CROUCH, SLIDING, DOWN), health colour changes at low health,
  a `_reload_bar` progress bar, three styled weapon slot chips and the online
  roster card. Rival, remote ranger and preview visuals gained extra detail;
  `remote_ranger.gd` now accepts body colour, accent colour and hat, draws
  character hats and uses the synced outfit palette. Game sync sends `look`
  and `hat`, and the relay forwards them.
- Online room fix: `classroom_lobby.gd` adds `relay_available()` (explicit
  `?relay=` URL, `auto` or port 8789 on the web; desktop assumes the local
  relay) and gives a clear message when a WebSocket room cannot connect.
  `main.gd` routes Create Room through Direct P2P when no relay is available
  and makes Join Room accept a long invite code from either the room field or
  the Invite code box, while relay rooms still use short codes. The lobby
  hint text updates for the active flow.
- Tests: `tests/character_loadout.gd` and `tests/stormcrest-character-loadout.js`
  cover the menu, name, palette, loadout spawning, HUD widgets, enemy/remote
  models and sync fields. `tests/stormcrest-online-room-fix.js` covers the
  serverless Create/Join fallback.

## Online and map visuals

- Lobby UI: `main.gd` splits Classroom Lobby into `_lobby_card` panels with a
  live status pill and dot, a large room/Direct P2P code header, room form,
  Direct P2P code exchange, side-by-side Players and Class standings cards, and
  the host game buttons. `_on_lobby_copy_share` copies the share link or current
  P2P offer/reply code to the clipboard. `_refresh_lobby` recolours the status
  dot and heading, updates player and standings counts, and labels the Copy
  button for the current mode.
- Online play: sync packets now include the sender's character id, the WebSocket
  relay forwards it, and `game._update_remote_avatars` matches it to
  `Settings.CHARACTERS` so remote ranger colours agree on every screen. The P2P
  host relays guest sync packets to the whole room so 3 to 4 player sessions
  see everyone. `remote_ranger.gd` is a small animated model with leg and arm
  pivots, a walk cycle, idle return, chest stripe, backpack, visor, hat,
  shoulder weapon, soft foot shadow, glowing team ring and a health-aware
  nameplate, plus `get_display_name()` and `get_marker_color()` for the maps.
  The Battle Royale HUD builds an ONLINE LOBBY card (`_online_panel`) showing
  the room or Direct P2P mode, host/guest role, player count and synced roster
  health whenever `Lobby.connected` is true.
- Full map and minimap: `world.gd` adds `coast_radius_at()` and
  `get_coast_outline()` plus a turquoise shallows ring in the ocean.
  `map_overlay.gd` draws the organic coastline in shallows, beach and grass
  layers, biome colour washes per landmark type, the lake bridge and shrine
  island, layered hill contours with summit triangles, three-pass roads,
  glowing storm and dashed safe-zone rings, shaped POI markers with type glyphs
  and label pills, a pulsing supply beacon, online friends by name, a player
  arrow with glow, a header card with live time/zone/rangers/weather, a compass
  rose, scale bar and a legend card. `minimap.gd` mirrors the coastline,
  biomes, lake bridge, hills, roads, storm glow, online friend dots, compass
  ticks and layered frame.
- Better visuals: `duel.gd` now builds a procedural gradient sky with fog and a
  cool fill light, caches materials and meshes, surrounds each arena with
  exterior trees or Island Cove water and sand, adds floor paths, corner tiles,
  a centre ring, wall trims, corner towers with glowing lanterns and flags, and
  wraps the health/weapon and score/status HUD in glass-style cards.
- Tests: `tests/online_visuals.gd` checks the coastline helper, online HUD,
  synced character colour, animated avatar hooks, map redraw with a friend and
  the refreshed lobby widgets. `tests/stormcrest-online-map.js` checks the map,
  minimap, online sync, lobby, arena and doc sources.

## Firing Range still bot

- `scripts/still_bot.gd` is a stationary humanoid training target at (0, 0,
  -14), straight ahead of the player spawn. It is a StaticBody3D in the enemy
  group with the normal capsule hitbox (headshots at 1.5 m, leg shots below
  0.72 m), so every player weapon damages it with the same raycast and falloff
  logic as rivals. It has a target plate, team ring, ground shadow and a
  billboard nameplate showing `STILL BOT  <hp> HP`, flashes on hit, changes
  colour as health drops, shows DOWN at zero health and respawns after 1.4
  seconds. It never moves, chases or shoots.
- `scripts/training.gd` spawns the still bot first in `_spawn_targets`, moves
  the four distance targets into the side lanes, and calls the scene the Firing
  Range in the HUD, modal and range sign. The bottom HUD label shows the still
  bot's HP next to the target count, and reset (T) restores the bot with the
  other targets. The training scene's `spawn_tracer` now accepts the fourth
  weapon id argument that `player._fire` passes, fixing a script error when
  firing in the range.
- `scripts/main.gd` labels the menu button Firing Range while keeping the
  `_on_target_range` handler and training scene. The Warm-up Range remains the
  five-rival no-storm match.
- Tests: `tests/firing_range.gd` checks the bot is straight ahead, nothing else
  fights back, the bot stays still, real player fire damages it, its nameplate
  updates, reset restores it, it goes down at zero HP and respawns.
  `tests/stormcrest-firing-range.js` checks the source and docs.

## Game state and signals

- `game.gd` owns the match state: `briefing`, `playing`, `paused`, `won`, `lost`.
- `player.died` connects to `game.on_player_died`.
- `enemy._die` calls `game.on_enemy_died(enemy, source)`, which updates the
  kill feed, checks the victory condition and gives the player credit for
  eliminations when the source is the player.
- Storm damage calls `take_storm_damage` directly so the storm bypasses shield
  and hits both the player and AI rivals.
- During pause the scene tree is paused. The HUD CanvasLayer uses
  `PROCESS_MODE_ALWAYS` so its pause buttons and the Esc handler still work.

## Testing

Headless smoke test:

```
godot --headless --path . -s tests/smoke.gd
```

Full-match simulation (pacing, door pathing and end-to-end victory):

```
godot --headless --fixed-fps 60 --path . -s tests/full_match.gd
```

The test parks the rivals, wakes one at a time, and checks:

- world and navigation bake (polygon count, spawn points, loot count)
- player movement from real key input events
- shooting a rival, shots fired, and hit counting
- reloading
- weapon and ammo pickup
- healing items, shield potions and shield absorption
- AI navigation with NavigationAgent3D
- AI shooting the player
- AI fighting another AI
- storm damage to player and AI
- victory trigger and statistics
- reloading the scene and defeat trigger
- settings (aim sensitivity, render scale), crouch capsule, zoom/scope,
  AI difficulty scales, avoidance and cover search
- pause settings panel and F3 FPS overlay
- headshot detection, enemy hit flash and gold headshot marker
- footsteps, impact, ricochet, shield break, heartbeat and storm ambience
- FOV, invert Y and toggle aim settings
- storm warning label and damage direction arc
- 18 landmarks (walkable hills, summit loot), 160+ loot spawns, character select on HUD/arms, touch look,
  gamepad polling, aim assist, reduced-motion/screen-shake toggles, crosshair
  size/palette settings, champion unlock and the reload/wind sound hooks
- slide movement and camera roll, weapon falloff/bloom balance, rival head
  hitbox and animated limbs, map lamps and the turning windmill
- map overlay and compass toggles, supply drop spawn, reload magazine model,
  animated banners/clouds/water, local profile XP and daily contracts, result
  medals and XP text
- weapon identity icon, 3-slot backpack limits, automatic ammo pickup, cosmetic
  unlock methods, coach label and the five-rival warm-up range
- searchable crates, automatic doors, vault hook and AI gunshot investigation
- weapon mastery/skins and classroom lobby hooks
- Target Range scene, distance targets, unlimited loadout and stats reset
- Bot Lobby settings (bot count, storm speed, seed), deterministic seed repeat
- fair spawn spacing and storm speed scaling
- timed training drill, saved best score and lobby presets
- live classroom co-op ranger sync and remote avatars

The full-match test runs 10 rivals against an auto-aim test ranger, checks a
navigate path through a real town house door, and reports the simulated match
length inside the storm window. A separate modes test checks the Target Range,
Bot Lobby settings, storm speed scaling, fair spawn spacing and seeded repeat
spawns. Three automated balance sweeps finished in
67.7 s, 107.3 s and 386.4 s (average about 3 minutes), with 12 to 14 player kills
and 39% to 44% accuracy. The wide spread comes from rivals fighting each other
and sometimes hiding until the late storm, so the manual playtest checklist in
START_HERE.md is still the real balance gate.

Game feel additions: rivals flash on hit and the overlay marks headshots in gold. The player reads FOV, invert Y and toggle aim from the Settings autoload, and the pause/main menus expose them. New synthesised WAVs cover footsteps, wall impact, ricochet, shield break, low-health heartbeat and a looping storm ambience that gets louder near the wall. The workshop has an Advance section after the nine stages that walks through these additions with exact snippets.

Fixed scopes and ADS: the player viewmodel compensates for the camera FOV
using a tangent ratio on x/y offsets and scale, so scopes zoom the world without
making the weapon grow. Sniper scopes still hide the viewmodel and draw the
scope reticle. The Target Range and Bot Lobby are extra main-menu scenes and
settings, not replacements for the Warm-up Range or Classroom Lobby.

The browser build was tested in Chromium, Chrome and Edge (headless Puppeteer,
software WebGL) with an HTTP server serving the exported folder: load, main
menu, Play -> briefing, Drop In pointer lock, the fullscreen button, Escape
pause/pointer release and no page errors. Firefox and Safari were not present
on this Windows machine, so they still need a manual check on a real machine
with hardware acceleration. The in-game pause settings panel and F3 FPS
overlay cover sensitivity, aim sensitivity, volume, render scale and reduced
quality fallback.

## Tuning reference

Weapons live in `scripts/weapons.gd`. Rarity multipliers are 1.0, 1.12, 1.25,
1.42 and 1.65. AI damage is scaled by `ENEMY_DAMAGE_SCALE = 0.32` and AI fire
rate by `ENEMY_FIRE_RATE_SCALE = 0.55` in `scripts/enemy.gd` so a full match
lasts several minutes and the player can win with careful play.

Storm timings (seconds), safe-zone radius and damage per second:

| Zone | Wait | Shrink | Radius | DPS |
| --- | --- | --- | --- | --- |
| 1 | 90 | 40 | 100 | 1 |
| 2 | 80 | 38 | 72 | 2 |
| 3 | 65 | 32 | 48 | 4 |
| 4 | 52 | 28 | 30 | 7 |
| 5 | 40 | 24 | 14 | 12 |
| 6 | 30 | 18 | 4 | 22 |

Total storm time is 8:57, and the final zone forces a finish.
The AI storm states move rivals into the next safe zone before the wall closes.

## Visual polish pass

- **World:** Pine trees use a 5.2 m trunk and four canopy tiers, planted on the terrain height field. Landmark names sit on grounded wooden signposts (hidden places stay unlabelled). Benches, lamps, barrels, fountains, windmills and crates snap to the ground, and the cloud layer sits high in the sky.
- **HUD, compass and maps:** Panels use glass borders with top accent strips and segmented bars. The compass has degree ticks, cardinal letters, a heading pill and decluttered nearest-first landmark distances. The minimap adds coastline shallows, forest dots, contour hills, roads, diamond markers and a compass rim. The full map adds safe-zone routes, a view cone, POI distances, forest texture and a wider legend. The demo shell hides its quick controls strip while the map is open.
- **Aiming and attachments:** Non-scope ADS zooms the world and frames a red-dot/holo/iron sight while the gun sits lower-right (sniper and DMR keep the scope overlay). Attachments state their exact effect when picked up and in the backpack; Laser Sight draws a world-space emissive beam and hit dot.
- **Test:** `tests/visual_polish.gd`, `tests/stormcrest-visual-polish.js`.
