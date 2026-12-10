# Low Poly Rally - Student Start Here

A small Godot 4.7 rally game you can play, edit and break safely. The project is
designed so you can change tracks, cars, scenery, sound and rules without
touching lots of code.

## 1. Open and play

1. Install **Godot 4.7 or newer** from godotengine.org.
2. Open Godot, choose **Import**, and pick `project.godot` in this folder.
3. Press **F5**. The main menu appears.
4. Pick a stage and drive.

Controls:

| Key | Action |
| --- | --- |
| W / Up | accelerate |
| S / Down | brake and reverse |
| Q | dedicated reverse |
| A / D or Left / Right | steer |
| Space | handbrake |
| Shift | nitro boost (when charged) |
| C / V | next / previous camera |
| T | respawn at the last checkpoint |
| R | restart from the start |
| Esc | options / pause menu |
| F3 | debug overlay |
| Gamepad | left stick / D-pad steer, A or RT accelerate, B or LT brake, Y reverse, X or RB handbrake, LB nitro, Start reset, Back respawn, D-pad up/down cameras |
| Touch | on-screen buttons appear automatically on phones/tablets: steer, GAS, BRAKE, handbrake, nitro, pause, respawn, camera |

If the **Rally Track Tools** dock is missing, open **Project > Project
Settings > Plugins** and enable it, then reopen the project.

## 2. Pick your path

### Path A - I just want to play

- Try **Sprint**, **Hill Loop** (mid-stage rain), **Dusk Switchback** (ice + shortcut),
  **Coastal Loop**, **Alpine Pass** (fog + ice) and **Desert Dash**.
- Picking a stage opens **Car Setup**. Tune the car, then press **Race!**.
- Press **T** after a crash to recover at the last checkpoint.
- **Esc** opens the pause menu: Resume, Restart Stage, Quit, plus the assist,
  HUD, camera, volume, window and key options.
- Finishing a stage opens a results panel with **Retry, Next Stage and Main
  Menu**. Career events show your medal and credits instead.
- **Championship** runs every stage back-to-back and saves your total time.
- **Career** is the long game: 4 tiers x 4 events. Finish events to unlock the
  next one, win medals (gold/silver/bronze) to open the next tier, and spend
  credits in the garage on engine, tires and turbo upgrades.
- The orange marker on the progress bar is your AI rival; the label shows how
  far ahead or behind you are.
- On-screen pacenotes call the next corner ("LEFT 3   42 m"). Toggle them in
  the pause menu options.
- Menus, results and the pause screen support keyboard and gamepad focus.
- The main menu shows the current best time for every stage.
- Drive at the ragdoll spectators and watch the car break apart.
- A gamepad works too: left stick/D-pad steer, A/RT accelerate, B/LT brake,
  Y reverse, X/RB handbrake, Start reset, Back respawn, D-pad up/down cameras.
- Press **Map Maker** on the main menu to draw your own track in the browser,
  then press **Test Drive** to race it.

### Path B - I want to edit a stage

1. Open a stage scene such as `scenes/rally_stage_2.tscn`.
2. Select **TrackBuilder** in the Scene panel.
3. Drag the blue **TrackPath** points in the 3D view. Raise Y to make hills.
4. Watch the road, gates, checkpoints, shoulders, ramps and scenery rebuild.
5. Use the **Rally Track Tools** dock to insert/delete points, flatten hills,
   lengthen the route, add checkpoints, and import/export JSON.
6. Change the stage look by editing the assigned **StageProfile** `.tres` in
   `scenes/profiles/`, or change the environment preset inside it.

**Important:** if `stage_profile` is assigned, the profile controls the
TrackBuilder values. Inspector edits may be overwritten when the scene reloads.
Tick **detach_stage_profile_now** to copy the profile values into the builder
and keep editing inline.

### Path C - I want to change the car

1. Open `scenes/profiles/car_default.tres`.
2. Change engine, grip, gearbox, damage, assists, livery or wheel size.
3. Or duplicate it, rename it, and assign your copy to `Car.profile`.
4. The car's `audio_profile` points at `audio_default.tres`. Duplicate that too
   if you want a different engine note or your own `.ogg` loops.
5. To test damage quickly, set the car's health in the inspector while the game
   is paused, or use the debug overlay (F4 wrecks the car).

### Path D - I want to change the world

- **PropPack** (`default_prop_pack.tres`) chooses the tree, rock, bale, fence,
  marker, mountain, ramp and ragdoll scenes.
- **StageProfile** chooses Day, Dusk, Rain, Fog or Night, plus surface grip.
- Drag `scenes/props/checkpoint_flag.tscn` into a stage and move it in 3D to add
  a hand-placed recovery point.
- Add your own props under the **Decorations** node so they save with the map.

## 3. Sandbox

Open `scenes/sandbox.tscn` from the main menu or the FileSystem panel. It has
floating labels for:

- narrow and wide road sections
- a hairpin
- checkpoint flags
- a jump ramp
- a mud patch

Use it as your test map. Change it freely - the default profiles are backed up.

The main menu **Map Maker** button opens a route editor at runtime: click the
ground to add points, drag a point to move it, then set width, hills and
checkpoints. **Save** keeps the route on the device and **Test Drive** races it.
This is the same project running in the browser, so it works in the web build
too, with no Godot editor or install.

## 4. If you break something

- **Restore default profiles:** Rally Track Tools dock > **Restore Default
  Profile Files**. This copies `scenes/profiles/defaults/*.tres` back over the
  live profile files.
- **Undo a route edit:** Ctrl+Z after using the Rally Track Tools dock.
- **Reset all options:** press Esc and use **Reset All Options**, or delete
  `user://rally_settings.cfg` from the Godot user data folder.
- **Start over safely:** duplicate the whole project folder before a lesson,
  or keep it in Git. Students cannot destroy the original that way.
- **Empty route:** a TrackBuilder with fewer than 2 points shows a warning in
  the Scene panel. Add points or pick a `route_preset`.

## 5. Exercises

1. Make the Sprint 30% longer. Use **Lengthen Route** and test the best time.
2. Create a narrow hairpin. Set `point_width_scales` on the TrackBuilder or use
   a StageProfile with a low value at one point.
3. Build a Night stage. Duplicate a StageProfile, set environment preset to
   Night and assign it to the TrackBuilder.
4. Make a fragile car. Duplicate `car_default.tres`, lower `max_health` and
   `wheel_loss_health`, then wreck it.
5. Add three hand-placed checkpoints. Drag `checkpoint_flag.tscn` into the map.
6. Export a route to JSON, edit one point in a text editor, import it again.
7. Rebind the handbrake to a different key and confirm it is saved after
   restarting the game.
8. Swap the PropPack for a pack that uses different tree and rock scenes.

## 6. Handoff checklist for a teacher

- Use Godot 4.7 or newer.
- Open the project once before the lesson so the import cache is built.
- Enable **Rally Track Tools** under Project Settings > Plugins if it is off.
- Duplicate the project per student or put it in Git.
- Keep `scenes/profiles/defaults/` untouched - it is the reset source.
- Agree whether students may use the debug overlay (F3) and stage browser (F9).
- Run each stage once with F6 before handing over the machine.
- Delete `user://rally_settings.cfg` before a fresh class if you want default
  options.
- The game is asset-free: audio is generated in code and all props are Godot
  primitives. Students can add their own `.ogg`, `.png` and `.glb` files later.

## 7. Safe and advanced files

Safe to edit:

- `scenes/profiles/*.tres`
- `scenes/sandbox.tscn`
- `scenes/props/`
- `scenes/rally_stage*.tscn` (route points, decorations)
- `scripts/track_builder.gd` (tuning, not needed for most edits)

Advanced:

- `scripts/car.gd`
- `scripts/car_audio.gd`
- `scripts/stage_timer.gd`
- `scripts/resources/*.gd`
- `addons/rally_editor/plugin.gd`

If you are unsure, copy the file first, or duplicate the project.
