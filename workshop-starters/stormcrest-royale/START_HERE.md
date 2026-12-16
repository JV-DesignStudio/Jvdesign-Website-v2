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
full island map. Sprint and tap Ctrl to slide, jump near low crates to vault, walk through
automatic doors and press E at crates to search them, and watch how shots
tighten when you aim or crouch. Finishing matches earns XP, medals and daily contracts on a
local profile saved only on this device. Try the Warm-up Range on the main menu
for a five-rival match with no storm, and use the main Settings panel to equip
unlocked banners, hats and reticle palettes. On a phone or
tablet, touch controls appear after the first tap with a short first-run hint.
A gamepad works too. Settings also has touch/gamepad sensitivity, aim assist,
screen shake, reduced motion, crosshair size and colour-blind palettes.

## 3. Follow the workshop

The nine-stage workshop on JVDesignStudio walks you through building each
system: the island, the player, your first weapon, AI rivals, the full island,
loot, the storm, bringing it together, and making it your own. An Advance
section after the stages covers hit feedback, audio polish and extra settings.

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
- `scripts/training.gd` and `scripts/target.gd` - the Target Range training area.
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
page. For the Target Range and Bot Lobby, run:

```
godot --headless --path . -s tests/modes.gd
```

## 6. Quick balance playtest

Play three full matches on desktop and two on a phone or tablet. Note match length,
when the first pickup and first elimination happened, how much loot you found,
whether the storm forced movement, how the slide and touch controls felt, and the
FPS at the end. A good target is 3 to 6 minutes per match, a first pickup inside
30 seconds and a first fight inside a minute. If matches are much shorter or
longer, tune STAGES in scripts/storm.gd, weapon falloff/bloom in scripts/weapons.gd
or the loot target in scripts/game.gd.

## 7. Classroom lobby

On the teacher machine run:

```
npm run relay:stormcrest
```

Open the printed `http://<teacher-ip>:8789/workshops/demos/stormcrest-royale/`
address on each classroom device. Choose Classroom Lobby, create a room as the
teacher and share the room code (or the link ending `?room=CODE`). Students
join, the teacher presses Start Match, and everyone gets the same seeded
island and loot while results fill the class leaderboard. It needs the relay
running on the local network. No accounts or history are stored.

## 8. Export your version to the browser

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
