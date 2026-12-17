STORMCREST ROYALE - Low-Poly Battle Royale FPS (Godot 4)
=======================================================

A complete, original low-poly Battle Royale FPS that runs in the browser.
You drop onto Crestfall Island with up to 60 AI rivals, loot weapons, ammo, shields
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
1 - 6        switch weapon slot
Q            quick swap to the next weapon
V            melee strike (close range, no ammo)
R            reload
E            pick up loot / interact / search a crate
H            use best healing item
G            drink a shield potion
Shift        sprint
Ctrl / C     crouch or slide while sprinting
Space        jump / vault low obstacles
Tab          open / close the ranger backpack
M            open / close the full island map
F3           FPS and render-scale overlay
Esc          pause (also frees the mouse in the browser)
Pause menu   sensitivity, aim, FOV, invert Y, toggle aim, volume, render scale, AI difficulty
Settings     Key bindings lets you rebind reload, interact, heal, shield, bag, map, jump, sprint, crouch, swap and melee
Ammo         picked up automatically when you walk near it
Doors        swing open automatically when you approach

The browser demo shows a control briefing before you drop in. Click Drop In
to lock the mouse, and press Esc to pause and get the pointer back.

Phone and tablet
----------------
On a touch screen the game shows on-screen controls after the first touch,
including in the Firing Range and Duel Arena. The left stick moves, drag the
right side of the screen to look, and the buttons fire, aim, jump, reload,
swap weapon, melee, heal, shield, crouch/slide, open the map and pause. The II button
at the bottom centre opens the pause menu and settings. In the pause menu you
can turn on Left-handed touch (stick right, buttons left), Compact HUD and
Touch HUD size, or pick a colour-blind reticle palette. Menu focus works with
the D-pad or left stick, A or Enter selects and B or Esc goes back.

Gamepad
-------
Plug in a controller: left stick moves, right stick looks, right trigger fires,
left trigger aims, A jumps or vaults, X reloads, Y picks up loot, B swaps
weapon, L3 (left stick click) does a melee strike, D-pad up heals, D-pad down
drinks a shield, D-pad left slides or crouches, D-pad right opens the map and
Start pauses. The Duel Arena supports
left stick movement, right stick aim and right trigger fire. Settings has touch
look sensitivity, gamepad look sensitivity, stick dead zone and aim assist.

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
coach marks explain move, look, shoot and loot. The Firing Range button opens a
separate practice scene: it is just you and a STILL BOT standing straight ahead
that never moves or shoots back, with a live HP nameplate, body and headshot
hit zones, and a short respawn when knocked down. Behind it are static targets
at 10 m, 25 m and 50 m plus a moving target, all six weapons, unlimited ammo and
live damage, DPS, accuracy and headshot stats (press T to reset, B starts a 30
second drill with a saved best score). Weapon mastery points from
damage unlock five skins per gun (Gilded, Crimson Edge, Arctic Camo and
Stormforged); choose them in Settings > Cosmetics.

Match setup and training
------------------------
The Firing Range (Target Range) opens a training scene with a still bot, distance targets and live stats. Nothing in the range moves toward you or shoots back.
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
The browser demo works on the website alone with Direct P2P: no relay server,
no Cloudflare and no account are needed. Open Classroom Lobby and press Create
Room. The host gets an invite link shown in the lobby, with a Copy Invite Link
button (auto-copy is attempted when ready). Send that link to a student: opening it joins
automatically and creates a reply link. Send the reply link back to the host,
paste it into the reply box and press Connect Reply. Both browsers connect
directly, join the same seeded match and see each other's ranger as a named
remote avatar with live positions and health. Each online player gets a
separate spawn seat, and shots, tracers, muzzle flashes and PvP hits are shared:
a remote hit sends damage to that player, including headshots. Online matches
give each player one downed/respawn (2.5 seconds) on their first death; the
second death eliminates them. Downing and eliminating a classmate shows in the
kill feed, and the final elimination is credited as a kill on the result
scoreboard. A dropped P2P student can be re-invited with a fresh link from the
host, and a full room explains the 4-player limit. Remote health and movement
interpolate smoothly between sync packets. Each device still runs its own
seeded bots and results fill the direct standings. After connecting, the host can press
Invite Another Player to add up to four browsers in total (one invite/reply
link pair per student). Start P2P Duel Arena for a 2-4 player free-for-all, Start
Co-op Bot Waves for 1-4 players against three waves of rift bots, or Start
Co-op Island Survival for endless scaling waves on Island Cove. The arena has
three maps (Courtyard, Depot and Twin Towers), health pads, weapon pads (Pulse
Rifle, Scatter Blaster, Rail Sniper), synced shot tracers, host-authoritative
damage, first to 3 eliminations, a rematch series score and map cycling on
rematch. Touch screens get a move stick, look drag and a FIRE button.

The teacher relay is optional for a class on one network: run
`npm run relay:stormcrest -- --open` (or `npm run relay:stormcrest:open`) from
the Jvdesign-Website-v2 folder when you want short 4-letter room codes instead
of P2P links. The relay
serves the demo and the WebSocket lobby on port 8789 and adds the teacher's LAN
address to the page. The teacher link opens with `relay=auto&host=1`, so the
game creates a room automatically and copies the class link. Students just open
that link: `?room=CODE` joins the room on load. The host presses Start Match when
everyone is in; the button is at the top of the lobby and the join/create cards
hide once connected. After a match, Return to Lobby resets the room for a
rematch; Leave Room disconnects. You can also add
`?relay=https://your-relay.example` to point the demo at another relay. If
students cannot connect, allow Node through the Windows firewall on private
networks. Names, live positions and results stay in memory only; there are no
accounts.

Performance on school laptops
-----------------------------
First-run defaults are Low (fast): 0.6 render scale, no sun shadows and a 60
FPS cap in the browser. Low quality uses one short shadow split when shadows are
on, about a third of the weather particles and no rival avoidance. If the game
stays under 55 FPS for 1 second, performance mode steps render scale down by
10% at a time to 45%, turns shadows off and saves it. The world batches 1,442
static meshes into 2 vertex-coloured draw batches, each rival's body and limbs
merge into about 7 meshes, and each loot pickup merges into one model mesh. Loot and
rivals still cull with distance; the minimap redraws 20 times a second; the
ammo pickup check no longer copies the whole loot list every frame; and a full
60-rival match spawns 190 pickups instead of 280. Distant rivals run their AI
state at 20-30 Hz while still moving every tick; Low quality hides consumable
loot rings and beams and shortens loot/rival visibility. Press F3 to see FPS,
render scale and draw calls.

Game feel, minimap and online shots
-----------------------------------
Mouse look is applied against the rendered frame (not held to the physics
tick), clamped against pointer-lock spikes and uses a calmer 0.0017 sensitivity.
Movement is a little snappier, sprint-to-slide gives an instant lunge, keeps
momentum for 0.30 seconds after the slide and carries speed into a slide jump.
Aim-down-sights zooms harder on every gun (and the sniper and DMR scopes zoom
further), the mouse wheel changes zoom only while aiming, and the HUD shows the
real magnification. Rifles gained a top rail and glowing front sight.

The minimap is now a compact 132px whole-island overview with clear biome
patches, landmark dots, lake, hills, storm rings and classmates. Gunfire appears
as fading red dots like a COD minimap, and your own marker turns into a red
firing dot while you shoot. The full map has bigger landmark markers, larger
readable labels, gunfire dots and a red-dot legend. Online matches share shot
events too: classmates see tracers and muzzle flashes, hear distant shots and
get red gunfire dots.

Weapon tiers, headshots and gun feel
-------------------------------------
Every weapon drops in five tiers and every tier now changes the gun, not just
its damage number. Common is Standard (x1.00 damage, 1.0x mag, 1.0x recoil and
spread, 1.0x reload, 2.0x headshot). Uncommon is Steady (x1.12 damage, +8% mag,
5% less recoil, 4% less spread, 5% faster reload, 2.1x headshot). Rare is
Precise (x1.25, +18% mag, 12% less recoil, 10% less spread, 10% faster reload,
2.24x headshot). Epic is High Caliber (x1.42, +32% mag, 20% less recoil, 18%
less spread, 16% faster reload, 2.44x headshot). Legendary is Mythic (x1.65,
+50% mag, 30% less recoil, 28% less spread, 22% faster reload, 2.7x headshot).
The HUD shows the tier perk beside the gun name, loot beams grow with tier, and
Extended Mag multiplies the tiered magazine (for example a Legendary pistol is
18 rounds, 27 with Extended Mag).

Rivals now pick up weapons and higher-tier copies of the gun they already hold
when the tier is a real upgrade, and eliminated rivals drop their non-Common
gun for anyone to loot. AI weapon scoring includes damage, magazine, recoil
control, headshot bonus and range, so tiers matter to their choices too. Base
headshots deal 2x damage and up to 2.7x at Legendary, stagger the target with a
stronger flinch and interrupt bursts; player headshot kills show HEADSHOT! in
the kill feed and earn headshot XP/contracts.

Gun feel was tightened: every weapon uses tier recoil/spread/reload values,
hipfire climbs with a per-shot left/right pattern and larger bloom while ADS
steadies recoil and tightens spread, and the wheel still changes zoom only
while aiming.

AI difficulty
-------------
Pick Easy, Normal or Hard in the pause menu or Bot Lobby.
Easy: slower reactions (x1.15), lighter hits (x0.75), smaller squad share (0.45) and a longer quiet wander before a hunt (0.75).
Normal: balanced 1.0 scales and a 0.75 squad share.
Hard: faster reactions (x0.8), heavier hits (x1.35), wider engage range (x1.15), every nearby rival answers a squad call (1.0) and a stronger late-game hunt (1.25).
Rivals within 22 metres share sightings and flank while fighting. In the last 9 rangers they hunt the nearest opponent, and an exploring rival that has wandered for 9 seconds heads toward the nearest fight.

Island weather, bridge and landmark props
----------------------------------------
Each match picks a weather preset (Clear Skies, Golden Hour, Misty Dawn or
Storm Front) that changes sky, sun, fog and ambient light, particles (pollen,
leaves, mist motes or rain) and looping weather ambience; Storm Front adds
lightning flashes. A plank bridge with
railings crosses Lake Lumo to the shrine island, Driftwood Bay has a fishing
pier and boats, and every landmark has its own themed props: market stalls,
storage tanks, chicken coops and fences, log piles, a well, radar dish, glowing
crystal clusters and standing stones.

Guns
----
Gun feel now changes per weapon: coloured tracers with different widths, sized
and tinted muzzle flashes, distinct sound pitch, a scoped DMR ADS view and a
proper DMR ground model. Three attachment pickups (Extended Mag, Tactical Grip
and Laser Sight) can roll as loose loot and improve every carried gun.
Six weapons now fill the island: Pepper Pistol, Zippy SMG, Ranger AR, Boomstick
shotgun, Starlight Sniper and the new Crestfall DMR (46 damage, 190 metre range,
8-round magazine, heavy ammo, semi-auto, scoped view). Each has its own
first-person model, HUD icon and sound. Rivals start with at least one heal,
search loot crates, rest and heal when wounded, and up to 60 rivals can join a
match (Standard 30, Big Island 40 or Mega Island 60 preset). Spawns are spread by
farthest-point sampling with more candidate points, the first storm waits 120
seconds and Ranger Camp adds a 15th landmark with roads to Storm Spire and
Signal Station. Breezy Bluff, Stonewater Quarry and Dewdrop Orchard bring the
island to 18 landmarks.

Character / Loadout and online rooms
------------------------------------
The Character / Loadout button on the main menu opens a dedicated screen. Set
your player name (saved on this device and used as your lobby name), choose one
of the seven characters, pick an outfit colour palette, hat and banner, and
choose weapon skins with live mastery progress. Every battle royale match starts
with only the Pepper Pistol and light ammo; SMGs, rifles, shotguns, snipers,
the Crestfall DMR, attachments and supplies are found on the island. The Firing
Range still carries all six guns, and the Duel Arena starts on the pistol with
weapon pads. Outfit palettes unlock through levels, matches, wins and daily
contracts.

Guns have real kick and hipfire spread. Firing moves the camera with vertical
recoil and horizontal drift, hipfire spreads wider than aiming, bloom grows
while holding fire and running or jumping adds spread. Aiming down sights
tightens the cone. Melee (V, L3 or the touch MELEE button) is a close-range
strike that costs no ammo and has a short cooldown.

Attachments now all change gameplay and show in the HUD: Extended Mag adds 50%
to every magazine, Tactical Grip cuts recoil and bloom, Laser Sight tightens
spread, Muzzle Brake cuts recoil by 40%, and Speed Loader shortens reloads by
32%. Pickups apply to every carried gun and add small visible parts to the
first-person weapon.

Rivals now start with just a pistol and loot for better weapons, all five
attachments, healing and shield items. They sprint on long runs, crouch to
heal, jump, vault low obstacles and slide into a retreat, and their picked-up
attachments change their magazines, reload speed and accuracy. Extra menu
music plays quietly in the main menu, and the HUD and control lists use the
same keyboard, controller and touch bindings in every mode.

The in-match HUD now shows your player name and stance, shield and health
numbers with colour feedback, a reload progress bar, weapon slot chips and the
online lobby roster. Rival models gained shoulder pads, chest plates, visors,
knee pads, gloves and backpack detail. Remote online rangers now take their
character, outfit palette and hat from the synced data, and the 2D character
preview draws a fuller animated ranger with banner stripe and weapon.

Create Room and Join Room work without a relay server. On the public website
there is no WebSocket server, so Create Room starts a Direct P2P session and
shows an invite link; Join Room accepts that link (or the raw invite code) in
the room field or Invite box. Opening the invite link joins automatically. The
student sends back the reply link (or code) and the host presses Connect Reply.
When the optional teacher relay is running (?relay=auto or port 8789), Create
Room and Join Room use short room codes instead. The lobby explains which flow
is active.

Online lobby and map visuals
----------------------------
The Classroom Lobby is split into rounded cards: a live status pill and room
header, Copy/Start/Leave actions at the top, a compact join form, the Direct P2P
invite/reply link exchange, side-by-side Players and Class standings lists, and
the host game buttons. A Copy Share Link
button copies the room link or the current P2P invite/reply code. During a live
match an online HUD card shows the room or Direct P2P mode, whether you are host
or guest, and each player's health. Classmates appear as animated remote
rangers with walking limbs, a team colour ring, a soft foot shadow and a
nameplate that turns red when hurt. Sync packets carry the chosen character so
every screen shows the right colour, and the P2P host passes guest positions to
the rest of the room.

The full map now draws the real coastline, turquoise shallows, a beach rim,
biome colour washes around every landmark, the lake bridge and shrine island,
layered hill contours with summit markers, shaped landmark markers with small
type glyphs, a storm glow and dashed safe-zone ring, a compass rose, a live
match stats header and a legend that includes the online friend marker. Online
friends are drawn by name on the full map and by colour on the minimap. The
minimap also gains coastline layers, biome tints, the lake bridge, layered hills,
compass ticks and a layered storm glow. The island water has a bright shallows
ring, and the P2P duel arena gets a gradient sky, fog, fill light, exterior
trees or cove water, floor paths, a centre ring, wall trims, corner towers with
glowing lanterns and flags, and glass-style HUD cards.

Island life update
------------------
The four hills are now real walkable terrain. Each hill is a smooth mound mesh
with a matching sloped collider, summits have a flag and a loot reward, and the
spawn field, summit props and safe-zone drops sit on the hill height. The full
map and minimap now draw hills, the lake, roads, storm rings, shaped landmark
markers, a north marker, a scale bar and a legend, with the live landmark and
ranger counts. HUD panels, buttons and the main menu got a cleaner glass look
with health and shield numbers, and the main menu shows the new island features.
Physics interpolation, cached mesh resources and two-split sun shadows keep
movement and the 60-rival matches smoother.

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
Landmarks (18): Sunny Side (town), Bolt Works (industrial), Cluck Farm, Pinewood
(forest), Lake Lumo, Crest Mountain, Old Watch (ruins), Mossy Hollow, the two
hidden loot spots (Sky Dock and Hidden Grove), Driftwood Bay beach, Signal
Station outpost, Crystal Cavern, Storm Spire tower, Ranger Camp, Breezy Bluff,
Stonewater Quarry and Dewdrop Orchard. The map also has four walkable hills
with summit flags and loot, road shoulders and wheel ruts, glowing lamp posts,
benches, barrels, clouds, bush and flower patches, furnished house interiors
and a turning windmill.

AI rivals
---------
up to 60 rivals use NavigationAgent3D with avoidance enabled and a small state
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
scripts/weapons.gd         all six weapons and the five rarities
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

Visual polish
-------------
Pine trees are taller and grounded, landmark signs stand on the ground, the
compass and minimap have richer ticks and markers, and the full map (M) shows
safe-zone routes, a view cone and a wider legend. The Laser Sight attachment
draws a visible beam, aiming with non-scope guns frames a sight while the gun
sits lower-right, and the HUD shows weapon stats and attachment effects.

See START_HERE.md for a guided tour and NOTES.md for technical notes.
