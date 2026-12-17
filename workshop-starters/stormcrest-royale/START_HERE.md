# Stormcrest Royale - Start Here

Stormcrest Royale is a complete low-poly Battle Royale FPS for Godot 4 and the
browser. This guide is for learners who want to open the project, play it, and
then change it.

## 1. Play the finished browser game (no install)

You can play the finished game in a browser without Godot. It runs on a normal
school laptop with WebGL 2. Open the workshop page and press Play, or open the
browser demo directly.

You only need Godot on your computer if you want to open the project, edit the
code, or export your own version.

## 2. Open the project in Godot

1. Install Godot 4.7 or newer from godotengine.org (free, no account).
2. Open Godot, click Import, and pick `project.godot` from this folder.
3. Press F5. The main menu appears.
4. Click Play, then click Drop In. Press Esc to pause and free your mouse.

Controls are listed on the briefing screen and in README.txt. Press M for the
full island map, Q swaps weapon and Ctrl or C crouches or slides. Sprint and tap
Ctrl or C to slide, jump near low crates to vault, walk through automatic doors
and press E at crates to search them, and watch how shots tighten when you aim
or crouch. Gamepad D-pad right opens the map, D-pad left slides, Start pauses,
and touch controls work in the Firing Range and Duel Arena too. Finishing matches earns XP, medals and daily contracts on a
local profile saved only on this device. Try the Warm-up Range on the main menu
for a five-rival match with no storm, or the Firing Range for just you and a
still bot to shoot at with unlimited ammo and six weapons. Nothing in the
Firing Range shoots back; the still bot shows its HP and respawns when knocked
down. Use the main Settings panel to equip
unlocked banners, hats and reticle palettes. On a phone or
tablet, touch controls appear after the first tap with a short first-run hint.
A gamepad works too. Settings also has touch/gamepad sensitivity, aim assist,
screen shake, reduced motion, crosshair size, colour-blind palettes,
left-handed touch controls, a compact HUD, touch HUD size and rebindable keys
in Settings > Key bindings. Menus pass focus
with the D-pad or left stick, A or Enter selects and B or Esc goes back,
including the pause, briefing and result panels.

The main menu also has a Character / Loadout screen. Set your name, character,
outfit colour palette, hat and banner and choose weapon skins. Every battle
royale match starts with the Pepper Pistol only; loot the rest on the island.
Guns have tier perks, recoil and hipfire spread: higher tiers hit harder, hold more rounds, kick less, reload faster and reward headshots more (up to 2.7x at Legendary). Rivals pick up better weapons and higher-tier upgrades, and eliminated rivals drop their guns. Headshots deal 2x damage at Common and stagger rivals. Melee is on V (L3 on a controller or
the touch MELEE button). All five attachments have real effects: Extended Mag,
Tactical Grip, Laser Sight, Muzzle Brake and Speed Loader. The HUD shows your
name, stance, weapon chips, active attachments, reload bar and health numbers.
In Classroom Lobby there is no server needed on the
public website: Create Room starts Direct P2P and gives an invite link. A
student opens the link and joins automatically, then sends the reply link back
for the host to paste and press Connect Reply. The host presses Start Match
once everyone is in; up to four browsers can join with Invite Another Player.
Online matches share shots and PvP damage; your first death puts you down for a
quick respawn, your second eliminates you, and PvP eliminations count as kills.
If a student disconnects, the host presses Invite Another Player for a new
link; a fifth player sees a room-full message.
The optional teacher relay (`npm run relay:stormcrest -- --open`) can give
short room codes for a class on one network; nothing needs Cloudflare or any
hosted service. If students cannot connect through a local teacher relay,
allow Node through the Windows firewall on private networks. After a match,
Return to Lobby resets the room for a rematch; Leave Room disconnects. For
slower school laptops, first-run defaults are Low (fast) with a 60 FPS browser
cap, or choose lower Render scale in Settings, or press F3 to see FPS and render
scale; the game also lowers render scale by itself when the frame rate stays
low. The minimap is a small whole-island overview: red dots are gunfire and your
marker turns into a red dot while you shoot. Right click aims and zooms (wheel
changes zoom while aiming); sprint then press Ctrl or C to slide, and jump out
of a slide to keep your speed.

## 3. Follow the workshop

The nine-stage workshop on JVDesignStudio walks you through building each
system: the island, the player, your first weapon, AI rivals, the full island,
loot, the storm, bringing it together, and making it your own. It is split into
a course hub, nine stage pages, a Build labs page and an Advance and debugging
page. The Build labs page has six live browser labs including the Weapon Mastery
and Skin Picker and the Classroom Lobby Simulator. The Advance and debugging
page covers hit feedback, audio polish, extra settings, the new systems and
Echo's five debugging challenges.

Each stage points at the exact file in this project, so you can compare your
code with a working version at any time.

## 4. A quick tour of the code

Start with these three files:

- `scripts/weapons.gd` - one dictionary per weapon. Try changing a damage or
  magazine number and press F5.
- `scripts/player.gd` - movement, mouse look, firing and reloading. Look for
  `_physics_process` and `_fire`.
- `scripts/storm.gd` - the six storm stages in `STAGES`. Change a wait time or
  radius, then run the game again.

Then look at:

- `scripts/world.gd` - builds the island from code. `POI_DEFS` is the landmark
  list. `_house` and `_warehouse` build the buildings.
- `scripts/enemy.gd` - the AI state machine and the four personalities.
- `scripts/loot_manager.gd` - random loot and rarity weights.
- `scripts/game.gd` - starts the match, assigns fair spawns, tracks eliminations and decides victory.
- `scripts/training.gd`, `scripts/target.gd` and `scripts/still_bot.gd` - the Firing Range (Target Range) training area and its still bot.
- `scripts/classroom_lobby.gd` - the shared-seed classroom lobby relay client.

## 5. Test your changes

You can run the headless smoke test from a terminal in this folder:

```
godot --headless --path . -s tests/smoke.gd
```

It checks movement, shooting, reloading, pickups, healing, shields, crouch,
zoom/scope, settings, AI navigation, avoidance, cover search, storm damage,
victory and defeat. A green `RESULT ... checks passed, 0 failed` means the main
systems still work. You can also run the full-match simulation:

```
godot --headless --fixed-fps 60 --path . -s tests/full_match.gd
```

You can also play the game with F5 and try the debug challenges on the workshop
page. For the Firing Range, the still bot and Bot Lobby, run:

```
godot --headless --path . -s tests/modes.gd
godot --headless --fixed-fps 60 --path . -s tests/firing_range.gd
```

## 6. Quick balance playtest

Play three full matches on desktop and two on a phone or tablet. Note match length,
when the first pickup and first elimination happened, how much loot you found,
whether the storm forced movement, how the slide and touch controls felt, and the
FPS at the end. A good target is 3 to 6 minutes per match, a first pickup inside
30 seconds and a first fight inside a minute. If matches are much shorter or
longer, tune STAGES in scripts/storm.gd, weapon falloff/bloom in scripts/weapons.gd
or the loot target in scripts/game.gd.

Difficulty presets:

- Easy: slower reactions (x1.15), damage x0.75, smaller squad share (0.45) and longer quiet wandering (pressure 0.75).
- Normal: balanced 1.0 scales and a 0.75 squad share.
- Hard: faster reactions (x0.8), damage x1.35, wider engage range (x1.15), squad share 1.0 and pressure 1.25.

Nearby rivals within 22 metres share sightings and flank. In the last 9 rangers they hunt the nearest opponent, and a rival that has wandered quietly for 9 seconds heads toward the nearest fight so matches keep moving.

## 7. World, rivals and guns

The island has 18 landmarks: the original 15 plus Breezy Bluff, Stonewater
Quarry and Dewdrop Orchard. Four hills are real walkable terrain with flags and
loot at the top, and the map and minimap show the hills, lake, roads and storm
rings. Spawns are spread across the island with farthest-point sampling and 900
candidate points, the first storm waits 120 seconds and rivals start calmer so
the early game is about looting, not instant fights. Rivals search loose loot
and crates, rest and heal when hurt, then call nearby allies to flank later on.
Match sizes run up to 60 rivals (try the Mega Island preset), and the arsenal
has six guns including the new Crestfall DMR (key 6 in the Target Range).

## 8. Weather, landmark props and gun attachments

Each island match rolls a weather preset (Clear Skies, Golden Hour, Misty Dawn
or Storm Front) with matching particles (pollen, leaves, mist motes or rain),
lightning in Storm Front and looping weather ambience. A plank bridge links
Lake Lumo to the shrine island, Driftwood Bay has a fishing pier, and
landmarks carry themed props. Loose loot can drop
one of three gun attachments: Extended Mag (+50% magazine), Tactical Grip
(less recoil and bloom) and Laser Sight (tighter spread). Guns also get their
own tracer colours, muzzle flash sizes and sound pitch.

## 9. Online lobby, map visuals and the arena

The Classroom Lobby uses rounded cards for the live status pill, big room code,
room form, Direct P2P codes, Players and Class standings lists and the host game
buttons. Copy Share Link copies the room link or the current P2P code. During a
shared match an online HUD card shows the room or Direct P2P mode, your host or
guest role and each player's health. Classmates appear as animated remote
rangers with a team ring, foot shadow and nameplate, and every online friend is
shown by name on the full map and by colour on the minimap. Map visuals now
include the real coastline, shallows, beach rim, biome washes, the lake bridge,
hill contours with summit markers, shaped POI glyphs, a storm glow, dashed safe
zone, compass rose, live match stats and a legend. The P2P arena gets a gradient
sky, fog, trees or cove water, floor paths, wall trims, corner lantern towers
and glass HUD cards.

## 10. Classroom lobby

The browser demo includes Direct P2P, which needs no relay server or account.
Open Classroom Lobby, press Host P2P and send the invite code to your friend.
They paste it into Invite code, press Join P2P and send back the reply code.
Paste the reply code into Reply code and press Connect Reply. Both browsers
join the same seeded match, see each other's ranger move live, and fill the
direct standings when the match ends.

Once connected, the host can press Invite Another Player to add up to 4 browsers
in total. Start P2P Duel Arena for a 2 to 4 player free-for-all, Start
Co-op Bot Waves for 1 to 4 players against 3 waves of rift bots, or Start
Co-op Island Survival for endless waves on Island Cove. Duels have 4
maps (Courtyard, Depot, Twin Towers and Island Cove), health pads, weapon pads (Pulse Rifle,
Scatter Blaster and Rail Sniper), synced shot tracers, first to 3 eliminations
and a rematch series score. Rematch keeps the series and cycles the map; Co-op
waves progress from 2 to 4 bots. The host owns movement validation, shots,
damage, loot, waves and the winner; guests mirror snapshots. WASD moves, the
mouse looks, left click fires and Esc frees the mouse; on touch screens a
stick moves, dragging the other side looks and the FIRE button shoots. Leave
returns to the main menu.

Tests: `godot --headless --path . -s tests/duel.gd` covers maps, weapons,
series, co-op waves, four-player spawns and touch input;
`node tests/stormcrest-p2p-multi.js` checks the 4-browser host-star transport.

For a class on one network (or offline), run:

```
npm run relay:stormcrest
```

Open the printed
`http://<teacher-ip>:8789/workshops/demos/stormcrest-royale/index.html?relay=auto`
address on each classroom device. The `?relay=auto` part tells the demo to use
that same local relay; `?relay=https://your-relay.example` points at another
one. Choose Classroom Lobby, create a room as the teacher and share the room
code (or the link ending `?room=CODE`, which keeps the relay setting). Students
join, the teacher presses Start Match, and everyone gets the same seeded
island and loot while live ranger positions and results fill the class
leaderboard. No accounts or history are stored.

## 11. Export your version to the browser

1. Open Editor > Manage Export Templates and install the Web templates once.
2. Run `.\build_web.ps1` in a terminal from this folder (or use
   Project > Export > Web in Godot).
3. The exported game is written to `build\web`.
4. Test it through a local server:

```
python -m http.server 8000 --directory build\web
```

Open `http://localhost:8000/` in Chrome, Edge or Firefox. The Compatibility
renderer and single-threaded export mean no special server headers are needed.

## 7. Make it yours

Ideas to try after the workshop:

- Add a new weapon (for example a burst rifle or a paint blaster).
- Build a secret island base with its own loot crate.
- Create a new AI personality that hunts loot and avoids fights.
- Change the storm so the final circle is bigger, or add a lucky-dip stage.
- Reskin the island with your own colour palette.

Keep a backup of a working version before you experiment. Have fun!
