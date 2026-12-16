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

## Navigation

`world.gd` bakes a NavigationMesh at runtime from the StaticBody3D colliders
using `NavigationServer3D.parse_source_geometry_data` and
`bake_from_source_geometry_data`. Collision mask 1 is parsed, agent radius is
0.5 m, height 1.8 m, max climb 0.6 m. Buildings have 2.4 m door gaps so the
baked navmesh connects interiors to the outdoors. If the bake ever produces no
polygons, `_move_toward_target` in `enemy.gd` falls back to direct steering
while still using NavigationAgent3D. Rival agents enable avoidance
(`avoidance_enabled = true`) so they steer around each other instead of bunching
up. `world.find_cover_point()` samples nearby ground points and uses a physics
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
  `WebSocketPeer` to the teacher relay, handles room state/start/standings and
  seeds the match from the host's shared seed (`game._world_seed`).
  `scripts/stormcrest-lobby-relay.cjs` serves the site and WebSocket on port
  8789 with in-memory rooms. This is a shared-seed competition, not real-time
  avatar multiplayer.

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
  loot spots between the 14 landmarks. Rivals pick a landmark inside the safe
  zone about 60% of the time so they use the whole island.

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
- 14 landmarks, 160 loot spawns, character select on HUD/arms, touch look,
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
