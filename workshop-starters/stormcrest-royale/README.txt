STORMCREST ROYALE - Low-Poly Battle Royale FPS (Godot 4)
=======================================================

A complete, original low-poly Battle Royale FPS that runs in the browser.
You drop onto Crestfall Island with 30 AI rivals, loot weapons, ammo, shields
and healing, avoid the shrinking storm and try to be the last ranger standing.

This project is the finished game and the coding workshop project for
JVDesignStudio. Everything in the island is built from code and simple
low-poly primitives, so the whole download is a few hundred KB plus the
Godot web engine.

Controls
--------
W A S D      move
Mouse        look
Left click   fire
Right click  aim (mouse wheel changes zoom; sniper opens a scope)
F3           FPS and render-scale overlay
Pause menu   sensitivity, aim, FOV, invert Y, toggle aim, volume, render scale, AI difficulty
R            reload
E            pick up loot
1 - 3        switch weapon slot
Ammo         picked up automatically when you walk near it
E on crate   search a loot crate
Doors        swing open automatically when you approach
H            use best healing item
G            drink a shield potion
Tab          open / close the ranger backpack
M            open / close the full island map
Shift        sprint
Ctrl         crouch (collision capsule shrinks) or slide while sprinting
Space        jump / vault low obstacles
Esc          pause (also frees the mouse in the browser)

The browser demo shows a control briefing before you drop in. Click Drop In
to lock the mouse, and press Esc to pause and get the pointer back.

Phone and tablet
----------------
On a touch screen the game shows on-screen controls after the first touch.
The left stick moves, drag the right side of the screen to look, and the
buttons fire, aim, jump, reload, swap weapon, heal, shield and crouch. The
II button at the bottom centre opens the pause menu and settings.

Gamepad
-------
Plug in a controller: left stick moves, right stick looks, right trigger fires,
left trigger aims, A jumps, X reloads, Y picks up loot, B swaps weapon, D-pad
up heals and D-pad down drinks a shield. Settings has touch look sensitivity,
gamepad look sensitivity, stick dead zone and aim assist.

Accessibility
-------------
Settings has screen shake, reduced motion, crosshair size and reticle colour
palettes (default, red-green safe, blue-yellow safe, high contrast). Winning a
match unlocks the Champion character. A local profile saves XP, levels, lifetime
stats, daily contracts and medals on this device. Press M for the full map.

Progression and daily contracts
--------------------------------
Every match awards XP based on placement, eliminations, damage, loot, slides and
headshots. Levels and titles (Rookie to Island Legend), wins, streaks and best
finish are saved locally. Each day offers three contracts such as 3 eliminations,
5 slides, 12 pickups or a match win; completing one awards bonus XP. Result
screens show medals and XP gained. A supply drop lands after 45 seconds with
legendary weapons and supplies. Banners, hats and two reticle palettes unlock
with levels, wins and completed daily contracts. The Warm-up Range button on
the main menu starts a five-rival, no-storm practice match, and first-time
coach marks explain move, look, shoot and loot. The Target Range button opens a
separate practice range with static targets at 10 m, 25 m and 50 m, a moving
target, all five weapons, unlimited ammo and live damage, DPS, accuracy and
headshot stats (press T to reset, B starts a 30 second drill with a saved best
score). Weapon mastery points from
damage unlock five skins per gun (Gilded, Crimson Edge, Arctic Camo and
Stormforged); choose them in Settings > Cosmetics.

Match setup and training
------------------------
The Target Range opens a training scene with distance targets and live stats.
The Bot Lobby sets presets or custom rival count (1-30), AI difficulty, storm
speed and a match seed; the same seed gives the same island, loot and spawns.
The result screen shows the seed and rival count. Spawns are spread
across the island rather than clustered or biased near the centre.

Workshop labs and media
-----------------------
The workshop hub links six live browser labs: Weapon Tuning, AI Behaviour,
Storm Simulator, Loot Designer, Weapon Mastery and Skin Picker, and Classroom
Lobby Simulator. They mirror the values in this project and are a quick way to
test numbers before editing scripts. The hub and stage pages also show
screenshots of the menu, map, lobby, weapon skins and gameplay from this build.

Classroom lobby
---------------
On the teacher computer run `npm run relay:stormcrest` from the
Jvdesign-Website-v2 folder and give students the printed LAN address. Open
Classroom Lobby, create a room and share the room code or link with
`?room=CODE`. Students on the same network join, the host starts the match, and
everyone plays the same seeded island, loot and storm. Results appear on the
class leaderboard in the lobby. Names and results stay in the relay memory
only; there are no accounts. During the match, classmates' rangers sync over the relay and appear as named
remote ranger avatars with live positions and health; each device still runs
its own seeded bots and results share the leaderboard.

Weapons and backpack
--------------------
Each weapon has its own low-poly first-person model, pickup model and HUD
silhouette. The backpack holds three weapons, three bandages, two medkits and
two shield potions; current slots, consumables and ammo counts are always shown
on the HUD. Ammo is collected automatically when you walk near it. Jump while
moving at a low crate or bench to vault over it, walk through automatic doors,
and press E at a searchable crate for extra loot. Rivals investigate gunshots,
lead moving targets, fire in bursts and recover from stuck paths.

Movement
--------
Sprint with Shift (or push the stick full forward). Tap Ctrl while sprinting to
slide: the capsule shrinks, the camera rolls, the FOV widens and you keep your
momentum. Jumping during a slide carries that momentum into the jump.

Shooting
--------
Shots fire in a circular cone from the centre of the camera. Headshots deal
75% extra damage, body hits 100% and leg hits 80%. Every weapon has its own
spread, bloom recovery, recoil and distance falloff: aim to tighten spread,
crouch or slide for extra accuracy, and pause between bursts to let bloom
recover.

Weapons
-------
Pepper Pistol     common sidearm, light ammo
Zippy SMG         fast fire rate, light ammo
Ranger AR         balanced automatic rifle, medium ammo
Boomstick         eight-pellet shotgun, shells
Starlight Sniper  high damage, slow fire, heavy ammo

Each weapon has its own range falloff (sniper keeps most damage at distance,
shotgun loses the most) and a circular spread cone so shots land where the
crosshair points.

Every weapon drops in five rarities: Common, Uncommon, Rare, Epic and
Legendary. Rarity raises damage and changes the glow colour.

Loot
----
Weapons, ammo, medkits, bandages and shield potions spawn around the island:
160 loot spawns, including extra open-world spots between landmarks.
Landmarks (14): Sunny Side (town), Bolt Works (industrial), Cluck Farm, Pinewood
(forest), Lake Lumo, Crest Mountain, Old Watch (ruins), Mossy Hollow, the two
hidden loot spots (Sky Dock and Hidden Grove), Driftwood Bay beach, Signal
Station outpost, Crystal Cavern and Storm Spire tower. The map also has road
shoulders and wheel ruts, glowing lamp posts, benches, barrels, clouds, bush
and flower patches, furnished house interiors and a turning windmill.

AI rivals
---------
30 rivals use NavigationAgent3D with avoidance enabled and a small state
machine: explore, loot, combat, retreat, cover and storm. Each has a body
capsule plus a head hitbox, and animated legs, arms, aim pose, weapon recoil
and muzzle smoke. They find cover
points behind buildings and crates, and the pause / main-menu AI difficulty
setting scales accuracy, damage, fire rate and speed. Each one has a personality:
  Aggressive  pushes fights and prefers close range
  Defensive   keeps distance and heals early
  Explorer    roams widely and fights when close
  Scavenger   hunts loot first and fights at short range

Open the project
----------------
1. Install Godot 4.7 or newer from godotengine.org.
2. Open Godot, choose Import, and pick project.godot in this folder.
3. Press F5. The main menu appears. Click Play, then Drop In.
4. Press F5 with F6 to run a single scene if you want to test one part.

Project layout
--------------
project.godot              engine settings (Compatibility renderer, autoloads)
scenes/main.tscn           main menu
scenes/game.tscn           match root (builds the island, player, AI, loot, storm)
scenes/player.tscn         first-person ranger
scenes/enemy.tscn          AI rival
scenes/loot.tscn           one loot pickup
scripts/settings.gd        sensitivity, aim, FOV, invert Y, toggle aim, volume, render scale, AI difficulty (autoload)
scripts/sound.gd           pooled effects, footsteps, heartbeat, storm ambience loop (autoload)
scripts/weapons.gd         all five weapons and the five rarities
scripts/world.gd           procedural island, buildings, props, loot points, navigation
scripts/player.gd          movement, mouse look, shooting, reloading, inventory
scripts/enemy.gd           AI personalities, states, navigation, shooting
scripts/loot.gd            loot visual and pickup text
scripts/loot_manager.gd    random loot spawning and drops
scripts/storm.gd           shrinking storm, damage, safe-zone maths
scripts/hud.gd             HUD, briefing, pause, inventory, victory / defeat
scripts/minimap.gd         island map with safe zone and storm circle
scripts/overlay.gd         crosshair, hit marker, damage flash, sniper scope, damage direction arc
scripts/game.gd            match flow, stats, victory / defeat
assets/audio/*.wav         small synthesised sound effects
tests/smoke.gd             headless smoke test
tests/full_match.gd        full-match pacing, door pathing and victory simulation
build_web.ps1              export and brand the browser build
tools/brand-web.cjs        adds loading note, fullscreen button and workshop link

Export for the browser
----------------------
1. In Godot open Editor > Manage Export Templates and install the Web
   templates for your Godot version (once per computer).
2. Run the helper from a terminal in this folder:

     .\build_web.ps1

   Or use Project > Export > Web in the editor.
3. The export appears in build\web. The build uses the Compatibility renderer
   and has threads disabled, so it does not need special COOP/COEP headers.
4. Test over a local web server, not by double-clicking index.html:

     python -m http.server 8000 --directory build\web

   Then open http://localhost:8000/ in Chrome, Edge or Firefox.

What to try next
----------------
- Play with the pause settings: sensitivity, aim sensitivity, volume, render
  scale and AI difficulty all save between runs.
- Add a sixth weapon in scripts/weapons.gd, then add a model in
  player.gd (_rebuild_viewmodel) and a sound in sound.gd.
- Change the storm timings in scripts/storm.gd (STAGES).
- Move a landmark in scripts/world.gd (POI_DEFS) or change a building colour.
- Give the AI a new personality in scripts/enemy.gd (PERSONALITIES).
- Improve loot odds in scripts/loot_manager.gd (RARITY_WEIGHTS).

See START_HERE.md for a guided tour and NOTES.md for technical notes.
