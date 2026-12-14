# Who Goes There? 3D - Start Here

A small Godot 4.7+ checkpoint game you can play, read and change. You are the
gatekeeper: read the day's rule, scan each visitor, then admit or deny them.
Wrong calls cost base health, and rent is due every night. Survive 10 days.

Everything is built from code and simple shapes, so there are no art files to
install. It runs on a normal school computer or Chromebook.

## 1. Open and play

1. Install **Godot 4.7 or newer** from godotengine.org.
2. Open Godot, choose **Import**, and pick `project.godot` in this folder.
3. Press **F5**. The title screen appears.
4. Press **Play** (or Enter / Space).

Controls:

| Key | Action |
| --- | --- |
| W A S D or arrow keys | walk around |
| Space | jump |
| E | scan the visitor's temperature (thermometer) |
| F | inspect the visitor for green spots (magnifying glass) |
| Q | admit the visitor (green gate) |
| X | deny the visitor (red gate) |
| Space / Enter | next day when a day ends |

Walk close to the gate first. Scan with E and F, then press Q or X.

If you cannot play the game in a browser, the finished build is on the workshop
page ("Play the finished game").

## 1b. Play with a friend (same Wi-Fi)

1. One player clicks **Host co-op**. The game opens and listens on port 7777.
2. Find the host's local IP (Windows: run `ipconfig` and look for the IPv4 Address).
3. The other player types that IP in the box and clicks **Join co-op**.
4. Allow port 7777 through the host's firewall if Windows asks.

Everyone shares the same checkpoint: the same visitors, credits, base health and
day. Each player has their own guard to walk around. This works on a home or
school network and does not use the internet. To test on one PC, join 127.0.0.1.

## 2. How a round works

- Each day has a **rule**. Read the sign inside the booth, or the "TODAY:" line
  at the top of the screen.
- A visitor walks to the gate. The card on the right shows their district and
  whether they have a permit.
- Use the **thermometer (E)** and the **magnifying glass (F)** to reveal their
  temperature and spots.
- Press **Q** to admit or **X** to deny. A correct call earns credits. A wrong
  call costs 20 base health.
- When the queue is empty or the clock hits zero, the day ends. Rent is taken
  from your credits. If you cannot pay rent, the shortfall costs health.
- Every day the rule gets a little harder. Survive day 10 to win.
- Sounds: a stamp when you make the right call, a buzzer for a mistake, and a
  fanfare when you win. In the browser, audio starts after your first click.

## 3. What is in the project

```
project.godot            # project settings and the GameManager autoload
Menu.tscn                # title screen
scenes/world.tscn        # the playable game
scenes/player.tscn       # the little guard you move
scenes/survivor_3d.tscn  # one visitor
scripts/game_manager.gd  # shared health, credits, day, rules (Autoload)
scripts/rule_generator.gd# makes each day's rule
scripts/world.gd         # builds the base and runs a day
scripts/player.gd        # movement and camera
scripts/survivor_3d.gd   # visitor walking and leaving
scripts/gate_controller.gd # gate lift and alarm
scripts/thermometer.gd   # reads temperature
scripts/magnifying_glass.gd # reads spots
scripts/rulebook.gd      # the 3D rule board
scripts/day_manager.gd   # the day clock
scripts/hud.gd           # labels, buttons and the end-of-day panel
tests/smoke_test.tscn    # headless check of the rules
```

## 4. Easy changes to try

1. **Make days longer.** In `scripts/world.gd`, change `DAY_SECONDS`.
2. **Make visitors come faster or slower.** In `scripts/survivor_3d.gd`,
   change `walk_speed`.
3. **Make the rules gentler or harsher.** In `scripts/rule_generator.gd`,
   move the `day >=` numbers, or change `max_temp`.
4. **Change the reward.** In `scripts/game_manager.gd`, edit `reward_for()`.
5. **Change starting health or rent.** In `scripts/game_manager.gd`, edit
   `MAX_HEALTH`, `FIRST_RENT` or `RENT_STEP`.
6. **Make the gate lift faster.** In `scripts/gate_controller.gd`, change the
   `0.35` tween time or the `3.0` lift height.
7. **Add a new rule type.** Add a key to the rule dictionary in
   `rule_generator.gd` and check it in `GameManager.is_safe()`.

After an edit, press **F5** to play again.

## 5. Check it still works

Run the rules test without opening the editor:

```bash
godot --headless --path . res://tests/smoke_test.tscn
```

You should see `PASS: all logic checks passed`.

## 6. Export your own copy

1. In Godot open **Project > Export**, click **Download Export Templates** if
   asked.
2. Add a **Windows Desktop** or **Web** preset.
3. Choose **Export Project**.

For the web build there is a helper script:

```bash
# Windows PowerShell, needs Godot 4.7+ with Web export templates
.\build_web.ps1
```

The build lands in `build/web`. Serve it over HTTP (not by double-clicking the
file) so the `.wasm` loads:

```bash
python -m http.server 8000 --directory build/web
```

## 7. If something looks wrong

- **The visitor never arrives:** check `survivor.stop_z` and that `world.gd`
  spawns a survivor in `_spawn_next()`.
- **Q and X do nothing:** walk closer to the gate. You must be near it to act.
- **The temperature says "??" after E:** make sure the visitor has reached the
  gate (state "waiting") before scanning.
- **The scene is empty:** open `scenes/world.tscn` and press F6, or check the
  main scene is set to `Menu.tscn` in Project Settings.
- **I broke a script:** this folder is the reset source. Make a copy before you
  start editing, or keep the project in Git.

## 8. For a grown-up running the session

- Use Godot 4.7 or newer.
- Open the project once before the lesson so the import cache is built.
- Duplicate the folder per student, or put it in Git.
- The game is single-player by default. The workshop steps describe the co-op
  idea (ENet multiplayer and `MultiplayerSpawner`); adding that is an advanced
  extension, not required to play or finish.
- All art is primitive meshes, so there is nothing to license and nothing to
  download.
