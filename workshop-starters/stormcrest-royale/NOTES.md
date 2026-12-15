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

The full-match test runs 30 rivals against an auto-aim test ranger, checks a
navigate path through a warehouse door, and reports the simulated match length
inside the 10 minute storm window.

Game feel additions: rivals flash on hit and the overlay marks headshots in gold. The player reads FOV, invert Y and toggle aim from the Settings autoload, and the pause/main menus expose them. New synthesised WAVs cover footsteps, wall impact, ricochet, shield break, low-health heartbeat and a looping storm ambience that gets louder near the wall. The workshop has an Advance section after the nine stages that walks through these additions with exact snippets.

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
| 1 | 110 | 45 | 72 | 1 |
| 2 | 90 | 40 | 52 | 2 |
| 3 | 75 | 35 | 36 | 4 |
| 4 | 60 | 30 | 22 | 7 |
| 5 | 45 | 25 | 11 | 12 |
| 6 | 35 | 20 | 4 | 22 |

Total storm time is about 10 minutes, and the final zone forces a finish.
The AI storm states move rivals into the next safe zone before the wall closes.
