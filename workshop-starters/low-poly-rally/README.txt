LOW POLY RALLY - greybox teaching build
JVDesignStudio workshop
Workshop: https://jvdesignstudio.co.uk/workshops/godot-rally-workshop.html

NEW TO THE PROJECT? Open START_HERE.md first. It has a student-friendly
quickstart, exercises, recovery steps and a teacher handoff checklist.

A rally game with a drivable car, surface grip, a DiRT-style camera, stage
timing, low-poly roadside scenery, physics ragdoll spectators and a car that
breaks into its own physics ragdoll when it is wrecked. There are six main
stages (sprint, hill loop, dusk switchback, coastal loop, alpine pass and desert
dash) plus a custom starter map you can build on. Start at A, cross the
sectors, finish at B. Your best time is saved for each stage.

PLAYABLE MODES IN THIS BUILD
- Stage select -> Car Setup -> race. Tune suspension, brake bias and turbo
  before a stage, or open Car Setup directly from the main menu.
- Championship: race every stage back-to-back with a saved total time.
- Career: 4 tiers x 4 events, medal targets, credit rewards and a garage with
  engine/tire/turbo upgrades. Progress is saved to user://rally_career.cfg.
- Music: two procedural 4-second loops (calm menu / driving race) that
  crossfade, plus countdown beeps and a finish sting. Music volume is in the
  pause options.
- Car detail pass: metallic paint, grille, glowing taillights, side skirts,
  mirrors and a roof scoop, all low-poly primitives.
- Pause menu: Esc now offers Resume, Restart Stage, Quit and the full options.
- Presentation pass: a shared dark UI theme, fade transitions between scenes,
  controller/keyboard focus in every menu, and rally-style on-screen pacenotes
  ("LEFT 3   42 m") that can be toggled in the options.
- AI rival: each main stage has a translucent rival car and a live gap readout
  under the progress bar.
- Weather: Hill Loop starts dry and turns to rain mid-stage. Dusk Switchback
  has an ice patch and a dirt shortcut.
- Nitro on Shift / gamepad LB; collect green canisters on the Sandbox for a
  free refill.

WHAT IS NEW IN THIS BUILD
- All stages are now fully editable and longer. Drag Path3D points in the
  editor, raise Y to build hills, and the road, shoulders, gates and scenery
  rebuild live. Bezier handles are smoothed automatically, so you only need to
  drag the points. The main sprint is now a 2.1 km flowing course.
- scenes/rally_stage_custom.tscn is a ready-to-edit starter map. Duplicate it
  and build your own stage from the Path3D route and Decorations node.
- Greybox world dressing: pine trees, rocks, hay bales, fences, marker posts
  and distant mountains. All made from Godot primitives, so there are still no
  external art files to import.
- Ragdoll spectators made from eleven RigidBody3D blocks joined with PinJoint3D.
  They stand frozen until the car knocks them over, then flop with physics.
- The car has a short "ragdoll tumble" mode after a heavy crash: grip is cut,
  the body rolls, and grip returns when the tumble ends.
- The car now has a full ragdoll wreck: at 0 health (or a single huge impact)
  the body, glass, spoiler and wheels break off as RigidBody3D debris, catch
  fire and tumble away. Wheels can also tear off earlier as damage builds.
  Press R to put the car and its parts back together.
- Driving upgrades: speed-sensitive steering, engine braking, downforce,
  a five-speed automatic gearbox with a shift cut, and a punchier first gear.
- Damage and health: crashes cost health and the damage is visible: the paint
  darkens, the body squashes, the glass fogs, sparks burst on impact, and
  engine smoke has three stages. A damaged car is slower.
- Deep damage: below 65% health the sump leaks oil, below 55% the car pulls to
  one side, below 50% a headlight fails, and below 35% the engine misfires.
- Procedural audio: engine note, road/gravel hiss, wind, impact crunch and a
  fire crackle after a wreck. No audio files to import; car_audio.gd builds
  the waveforms in code.
- Checkpoint recovery: sectors are checkpoints. A wreck repairs the car at the
  last sector after a short delay, and T respawns there instantly. The clock
  keeps running, so a crash still costs time.
- New HUD: speed, gear, health bar, stage progress bar and distance covered.
  A red flash warns you when the car takes a hit.
- Two JUMP ramps on the road, plus mud and gravel patches with lower grip.
- Gate posts, sector signs and a warmer sky/lighting setup.
- Editor helpers: route presets, a stretch-route button and per-point road
  widths, all in the TrackBuilder inspector.
- Profiles: CarProfile, AudioProfile and StageProfile resources now hold the
  tuning. Swap a .tres, not a script. StageProfile also drives sky, sun, fog
  and per-stage surface grip.
- Environment presets: Day, Dusk, Rain, Fog and Night. Pick one in a
  StageProfile, or tick override_colors and paint your own sky.
- Car customisation: livery colour, optional body texture, wheel colour/size,
  engine/audio profile and assists.
- Options menu (Esc): damage multiplier, steering sensitivity, traction/ABS
  assists, HUD toggle, default camera and full key rebinding. Saved to
  user://rally_settings.cfg.
- Debug overlay (F3): teleport to checkpoint, repair, wreck, rebuild track and
  a stage browser.
- Asset hooks: optional audio streams in AudioProfile, livery Texture2D and
  swappable PropPack resources.
- Rally Track Tools editor dock: undo-friendly insert/delete/flatten/lengthen,
  checkpoint placement and route JSON import/export.
- CheckpointFlag.tscn is a draggable 3D checkpoint that snaps to the nearest
  point on TrackPath.
- New main menu (F5) with live stage names, lengths and best times, plus a
  finish results panel with Retry, Next Stage and Main Menu buttons.
- Gamepad support: left stick/D-pad, triggers, face buttons, Start/Back.
- More roadside props: bushes, tire stacks and barrels join the trees, rocks,
  bales and fences. Prop counts are up across every stage.
- Dedicated reverse on Q / gamepad Y, plus the existing brake-to-reverse.
- Visible crash damage: dents appear, the hood lifts and the bumper bends as
  health drops, then those parts fly off when the car wrecks.
- A labelled Sandbox stage, START_HERE.md, and default profile backups for
  safe classroom recovery.
- Every script is commented for teaching, with the "why" explained.

HOW TO OPEN
1. Install Godot 4.7 or newer from godotengine.org.
2. Unzip this folder somewhere you can find it.
3. Open Godot, choose Import, and pick project.godot in this folder.
4. Press F5 to open the main menu, then choose a stage.

WEB / WEBSITE BUILD
The project is set up for HTML5 export so it can run on the JVDesignStudio site.
- Install the Web export templates in Godot: Editor > Manage Export Templates.
- A "Web" preset already exists in export_presets.cfg and writes to build/web.
- Build from a terminal:  .\build_web.ps1
  (or pass the editor path: .\build_web.ps1 -Godot "C:\path\Godot_v4.7-stable_win64.exe")
- Or use the editor: Project > Export > Web > Export Project, target build/web/index.html.
- The build script wraps the export with a branded workshop landing page:
  the Godot shell becomes game.html, and index.html is the landing page that
  opens it in a full-screen player. build/web is the complete folder to upload.
- Upload the CONTENTS of build/web (index.html, game.html, .js, .wasm, .pck,
  icons and the hosting config) to a static host or the site's web root. Keep the
  files together and serve .wasm as application/wasm.
- Host configs for correct MIME types and caching are included and copied into
  the build: _headers + netlify.toml (Netlify/Cloudflare), vercel.json (Vercel),
  and .htaccess (Apache/cPanel). See web/README-DEPLOY.md in the build.
- The web preset uses the GL Compatibility renderer and no threads, so it does
  not need special COOP/COEP headers. It works on GitHub Pages, Netlify, Vercel
  and ordinary shared hosting.
- To drop it into an existing web page, upload build/web to a subfolder and use
  an iframe, for example:
  <iframe src="/rally/index.html" title="Low Poly Rally"
          style="width:100%;aspect-ratio:16/9;border:0" allowfullscreen></iframe>
- The debug overlay (F1/F3/F9) and the Quit buttons are disabled in the web
  build. Window/fullscreen controls are hidden too; the browser manages those.
- Saves (best times, career, options, ghosts) go to the browser's IndexedDB via
  user:// and are per-browser, not on the server.

STAGES
- scenes/rally_stage.tscn .... 2.1 km flowing A-to-B sprint with three sectors
                                and two jumps.
- scenes/rally_stage_2.tscn .. 1.66 km flowing hill loop with three sectors,
                                two jumps and a mid-stage rain transition.
- scenes/rally_stage_3.tscn .. dusk forest switchback: four connected legs,
                                three U-turns, 1.86 km of hilly track, an ice
                                patch and a dirt shortcut.
- scenes/rally_stage_coastal.tscn .. 2.42 km editable coastal loop with water
                                and long sweepers.
- scenes/rally_stage_alpine.tscn .. 2.27 km editable foggy alpine pass with tight
                                corners and an ice section.
- scenes/rally_stage_desert.tscn .. 2.32 km editable fast desert dash with dust
                                and wide open corners.
- scenes/rally_stage_custom.tscn .. your own long editable starter map.
                                Duplicate it, rename it, and build what you want.
- scenes/sandbox.tscn ......... labelled teaching map with width changes,
                                checkpoints, ramps and mud.
- scenes/main_menu.tscn ....... F5 stage picker, options and quit.

Open any stage scene and press F6 to run it. To make a stage the F5 scene, open
Project > Project Settings > Application > Run and change Main Scene.

EDITING THE MAPS
All stages are fully editable. Open the stage, select TrackPath in the
Scene panel, then drag its points in the 3D view. Raise a point's Y value to
make a hill; the road, grass shoulders, gates, ramps and scenery rebuild live
in the editor. Add a point with the Path3D toolbar and drag it to lengthen the
stage. The TrackBuilder smooths the Bezier handles for you, and auto_rebuild
updates the preview when you change an inspector value. Turn those off in the
Editor group if you want to shape every handle by hand.

The road preview is built by the TrackBuilder script and is not saved in
the scene. To add your own scenery, drag prop scenes from scenes/props/ into
the Decorations node. Those props are saved with the map.

MAKING YOUR OWN MAP FROM SCRATCH
1. Open scenes/rally_stage_custom.tscn. It has a ready-made loop, car, camera,
   HUD, timer and an editable Path3D.
2. Select TrackPath and drag its points. Add points with the Path3D toolbar,
   delete points you do not want, and raise Y to make hills.
3. Change the TrackBuilder settings in the inspector:
   road_width, shoulder_width, tree_count, rock_count, fence_count, world_seed,
   sector_fractions, checkpoint_fractions, ramp_fractions, the gravel/mud
   fractions, route_preset and point_width_scales.
4. Add your own props under the Decorations node.
5. Change the StageTimer stage_id to a new name so your best time is separate.
6. Save the scene with a new name (Scene > Save As). Press F6 to test it.
7. To add it to the F5 main menu, add its path to STAGE_PATHS at the top of
   scripts/stage_catalog.gd.

The easiest way to start is to duplicate rally_stage_custom.tscn and edit the
copy. If you want a simpler shape, delete most of the Path3D points and add your
own. The builder needs at least two points; if the Path3D is empty it creates a
default route so the stage still works.

SANDBOX MAP
scenes/sandbox.tscn is a duplicate of the custom map with a Sandbox
StageProfile. It has floating labels for a narrow section, wide hairpin,
checkpoint flags, a ramp and a mud patch. It uses point_width_scales to show
how the road can pinch and widen, and its labels are placed by
scripts/sandbox_signs.gd. Students can wreck it freely; restore profiles from
the Rally Track Tools dock if needed.

FIRST OPEN NOTE
If Godot says "Can't open file 'rally_stage.tscn'" the very first time, click
OK and let the editor finish scanning. If the scenes and scripts folders are
still missing from the FileSystem panel, close Godot and reopen the project.
The first open builds a cache, and this can take a few seconds.

HOW A RUN WORKS
1. The car starts at A and a 3, 2, 1, GO countdown runs.
2. The clock starts on GO.
3. Pass the three yellow sector gates for split times. Each one also becomes
   a checkpoint.
4. Cross the white FINISH B gate to stop the clock and open the results panel.
   From there choose Retry, Next Stage or Main Menu.
5. A wreck recovers at the last checkpoint automatically; T does it instantly.
   R restarts from A. The best time stays saved and appears on the main menu.

CONTROLS
W or Up ............... accelerate
S or Down ............. brake and reverse
Q ..................... dedicated reverse
A / D or Left / Right . steer
Space ................. handbrake
Shift ................. nitro boost
C / V ................. next / previous camera
T ..................... respawn at the last sector checkpoint
R ..................... restart the sprint from A
Esc ................... pause menu: resume, restart, quit and options
F3 .................... debug overlay (F1 respawn, F2 repair, F4 wreck,
                        F7 rebuild track, F9 stage browser)

Gamepad ............... left stick / D-pad steer, A or RT accelerate,
                        B or LT brake, Y reverse, X or RB handbrake,
                        LB nitro, Start reset, Back respawn,
                        D-pad up / down camera

Touch ................. on phones and tablets, on-screen buttons appear
                        automatically: steer left/right, GAS, BRAKE, handbrake,
                        nitro, pause, respawn and camera. BRAKE also reverses
                        once the car has stopped.

WHAT IS IN THE BOX
scenes/rally_stage.tscn ....... 2.1 km editable sprint with a saved Path3D
scenes/rally_stage_2.tscn ..... editable 1.66 km hill loop with a saved Path3D
scenes/rally_stage_3.tscn ..... editable 1.86 km switchback with a saved Path3D
scenes/rally_stage_coastal.tscn  editable 2.42 km coastal loop with a saved Path3D
scenes/rally_stage_alpine.tscn   editable 2.27 km alpine pass with a saved Path3D
scenes/rally_stage_desert.tscn   editable 2.32 km desert dash with a saved Path3D
scenes/rally_stage_custom.tscn  your own long editable starter map to duplicate
scenes/sandbox.tscn ........... labelled map for learning by doing
scenes/main_menu.tscn ......... F5 stage picker
scenes/campaign.tscn .......... championship screen (stage order and totals)
scenes/career.tscn ............ career tiers, medals, credits and garage
scenes/car_setup.tscn ......... pre-stage car tuning screen
scenes/ai_car.tscn ............ reusable AI rival ghost
START_HERE.md ................. student quickstart, exercises and recovery
scenes/hud.tscn ............... reusable HUD scene (health, speed, gear,
                                progress and timing)
scenes/car.tscn ............... VehicleBody3D with four wheels
scenes/camera_rig.tscn ........ SpringArm3D, shake pivot and Camera3D
scenes/ragdoll.tscn ........... blocky spectator body with pin joints
scenes/props/ ................. pine tree, rock, bush, tire stack, barrel,
                                hay bale, fence, marker post, mountain, ramp,
                                checkpoint flag
scenes/profiles/ .............. car_default.tres, audio_default.tres,
                                default_prop_pack.tres and one .tres per stage
scenes/profiles/defaults/ ..... untouched copies for student recovery
addons/rally_editor/ .......... Rally Track Tools dock (undo-friendly editing)
scripts/car.gd ................ driving, gearbox, damage, tumble, wreck, respawn
scripts/car_audio.gd .......... procedural engine, surface, impact and fire audio
scripts/camera_rig.gd ......... chase, bonnet and cockpit cameras
scripts/stage_timer.gd ........ countdown, splits, checkpoints, finish, best time
scripts/hud.gd ................ timer, speed, gear, health, progress, recovery
scripts/campaign.gd ........... championship save, ordering and cumulative time
scripts/career.gd ............. career hub UI (tiers, medals, garage)
scripts/career_catalog.gd ..... 16 career events and medal target maths
scripts/progression.gd ........ autoload: credits, medals, upgrades and save
scripts/audio_manager.gd ...... procedural music loop, countdown beeps, finish sting
scripts/scene_router.gd ....... autoload: fade transitions between scenes
scripts/car_setup.gd .......... pre-race suspension, brake bias and turbo tuning
scripts/ai_car.gd ............. path-following ghost rival and progress reporting
scripts/world_decorator.gd .... optional flat-scenery example (kept for teaching)
scripts/track_builder.gd ...... builds the curved road, gates, props and ramps
scripts/track_builder_3.gd .... subclass that only changes the switchback route
scripts/ragdoll.gd ............ freezes, knocks over and resets the spectators
scripts/track_checkpoint.gd ... draggable 3D checkpoint flag
scripts/game_settings.gd ...... autoload: saved options and keybinds
scripts/options_menu.gd ....... autoload: the Esc menu
scripts/debug_overlay.gd ...... autoload: F-key developer overlay

HOW THE RAGDOLL WORKS
Open scenes/ragdoll.tscn. Each body part is a RigidBody3D. The PinJoint3D
nodes at the neck, waist, shoulders, elbows, hips and knees hold the parts
together but let them swing. The parts start frozen so the figure stands up.
An Area3D trigger watches for the car. When the car arrives, ragdoll.gd
unfreezes the parts and pushes them, then real physics does the rest.

HOW THE CAR RAGDOLL WORKS
When the health bar reaches zero, or one impact is faster than
wreck_impact_speed, car.gd calls _wreck(). The visible Body, Cabin and Spoiler
meshes are copied into RigidBody3D debris, and each wheel is torn off too. The
parts inherit the car's speed, get an outward shove, then normal physics takes
over. The invisible VehicleBody3D hull stays in the world, so the camera still
has something to follow. A fire particle appears on the bonnet and wheels can
tear off earlier as health drops. R rebuilds the car, clears the debris and
resets the stage. Tune break_into_debris, debris_force and wreck_impact_speed
in the car's inspector. With checkpoint_respawn on (the default) StageTimer
repairs the car at the last sector gate after wreck_recover_delay seconds, or
immediately when you press T. Set checkpoint_respawn to false if you want a
wreck to end the run.

HOW THE AUDIO WORKS
Open scripts/car_audio.gd. The car creates this node itself in _ready().
Every sound is a short AudioStreamWAV generated from maths in
_make_engine_loop(), _make_surface_loop(), _make_wind_loop(), _make_impact()
and _make_fire_loop(). The script then smoothly changes pitch and volume from
the car's speed, throttle, gear, surface grip, health and wreck state. This
keeps the template asset-free, and it is a good first look at procedural audio.

HOW THE DEEP DAMAGE WORKS
Open scripts/car.gd and find the "Deep damage" group in the inspector. Health
drives four extra systems: _setup_oil_leak() and the oil emission show a
damaged sump; steering_pull_health adds a constant tug to the steering;
misfire_health schedules short power cuts; and _update_damage_lights() breaks
the two headlights at different health levels. _update_visible_damage() also
shows side/front dents, lifts the hood and bends the bumper as health drops.
The hood and bumper become wreck debris too. All of them reset in
_repair_state(), which both R and checkpoint respawn use.

HOW THE WORLD IS BUILT
Every stage now uses scripts/track_builder.gd. It spawns the prop scenes in
_ready() using a fixed random seed, so the same forest appears every run and
lap times stay fair. The props are chosen with the exported counts in the
inspector. scripts/world_decorator.gd is kept as a simpler example of the same
idea for anyone who wants a flat, straight map.

HOW THE TRACKS ARE BUILT
Open scripts/track_builder.gd. It is a @tool script, so it builds a live
preview in the editor. It reads the TrackPath's Curve3D and builds the road
ribbon, its collision, grass shoulders, white edge lines, gravel/mud patches,
gates, ramps and scenery along that curve. StageTimer follows the same Path3D
to measure progress around the corners.

Every stage now stores its own Curve3D inside the scene file, so you can edit
the route by dragging Path3D points. Y is height: raise points for hills. The
shoulder_width setting controls how wide the grass slopes are on each side of
the road. _make_curve() and the built-in presets are only fallbacks used when
the Path3D is empty, so new stages still work if you start from a blank route.

The TrackBuilder inspector also has three quick editing tools. route_preset
replaces the route with a ready-made sprint, hill loop or straight test.
stretch_route_now scales the current route outwards from its first point and
resizes the Ground box to match. point_width_scales gives you one width
multiplier per Path3D point, so a track can pinch into a narrow hairpin and
open out again. The white edge lines and collision follow the same profile.
checkpoint_fractions controls the blue recovery flags; sector gates are also
checkpoints, so the car always has somewhere safe to restart from.

Track 3 uses scripts/track_builder_3.gd. It extends TrackBuilder and only
replaces _make_curve() with the default switchback points. This is a small
example of inheritance: one changed function makes a different default track.
The scene's saved Path3D is what you edit.

HOW PROFILES MAKE CUSTOMISING EASY
Everything tunable now lives in a Resource:
- CarProfile (scenes/profiles/car_default.tres) holds engine, grip, gearbox,
  damage, assists, livery colours, wheel size and the AudioProfile.
- AudioProfile (audio_default.tres) holds the generated waveform parameters,
  mix gains, pitch range and optional AudioStream asset hooks.
- StageProfile (stage_*.tres) holds the road, prop, gate, checkpoint and ramp
  settings, the prop pack, surface grip and the environment preset. New stages
  can also pick a generated route with TrackBuilder.builtin_route.
- PropPack (default_prop_pack.tres) points at the tree, rock, bale, fence,
  marker, mountain, ramp and ragdoll scenes used on a stage.

To make a new car: duplicate car_default.tres, change values, assign it to
Car.profile. To make a new stage style: duplicate a stage .tres, change the
environment preset or counts, assign it to TrackBuilder.stage_profile. The
Path3D curve stays in the scene unless you set StageProfile.route.

ENVIRONMENT AND SURFACE PRESETS
StageProfile has Day, Dusk, Rain, Fog and Night presets. It applies sky, sun,
fill light, ambient and fog colours to the stage. Tick override_colors to type
your own colours. The same profile has grip_tarmac, grip_gravel, grip_mud,
grip_grass and grip_air, pushed onto the car at runtime.

OPTIONS AND KEY REBINDING
Esc opens the options menu. Master volume, fullscreen/window size, damage
multiplier, steering sensitivity, traction and ABS assists, HUD visibility,
default camera and every gameplay key can be changed. GameSettings saves
everything to user://rally_settings.cfg and applies it on the next launch.

RALLY TRACK TOOLS DOCK
The addons/rally_editor plugin adds a dock to the right side of the editor.
Select a TrackBuilder, then use it to insert/delete points, flatten hills,
lengthen the route, add checkpoints, and import/export the route as JSON.
Insert, delete, flatten, lengthen and add-checkpoint are wrapped in undo/redo.
The JSON file stores the curve points, handles, point widths and layout
settings, so routes are easy to share. A file picker handles import/export.
The dock also has Restore Default Profile Files, which copies
scenes/profiles/defaults/*.tres back over the live profiles.

DEBUG OVERLAY
F3 shows FPS, speed, health, position, stage state and checkpoint distance.
F1 respawns at the last checkpoint, F2 repairs, F4 wrecks, F7 rebuilds the
generated track and F9 opens the stage browser. Remove the DebugOverlay
autoload if you want a clean release build.

TEACHING PATH - THINGS TO TRY
1. Drive a clean run. Then drive through the gravel and mud and compare grip.
2. Open scripts/car.gd and change engine_power, base_grip and tumble_time.
3. Change gear_speeds_kmh in car.gd to make the gearbox shift earlier or later.
4. Change damage_per_mps in car.gd to make crashes hurt more or less.
5. Open a TrackBuilder in the inspector and change world_seed, tree_count or
   fence_count to grow a different roadside forest.
6. Open scenes/ragdoll.tscn and move a RigidBody3D part. The physics does the
   rest. Try changing a joint position or a part's mass.
7. Change the ragdoll force in ragdoll.gd and see how far the spectators fly.
8. Change ramp_fractions on a TrackBuilder to move the jumps around a stage.
9. Crash into a tree at speed to trigger the car's tumble mode, then wreck the
   car at 0 health to watch the body and wheels fly off.
10. Tune wheel_loss_health to pop wheels earlier, or wreck_impact_speed to make
    one huge crash end the run instantly.
11. Open any stage, select TrackPath and drag its points to design your own
    track. Raise Y to add hills. The handles smooth themselves.
12. Add points to the TrackPath to make the stage longer, or delete points to
    shorten it. The road, shoulders, gates, ramps and scenery all follow it.
13. Change the sector_fractions, ramp_fractions and gravel/mud fractions on a
    TrackBuilder in the inspector to move gates and hazards around.
14. Drag props from scenes/props/ into the Decorations node to hand-place
    scenery that is saved with the map.
15. Pick a route_preset in the TrackBuilder inspector, then tick
    stretch_route_now to make it longer. The Ground resizes to follow.
16. Fill point_width_scales with one value per Path3D point to create pinches
    and wide hairpins. 1.0 is normal, 0.6 is tight, 1.5 is wide.
17. Open car_audio.gd and change the waveform maths or the volume/pitch curves.
18. Set health to 30 in the inspector while testing to hear the misfire and see
    the oil leak, steering pull and broken headlights.
19. Wreck the car, then press T to test checkpoint recovery. Change
    wreck_recover_delay and checkpoint_respawn on StageTimer.
20. Duplicate a stage, change its stage_id, and give the copy its own best
    time and route.
21. Duplicate car_default.tres and make a rally car with more power, less
    grip, a new livery and a different AudioProfile.
22. Duplicate stage_sprint.tres and switch environment_preset to Rain or Night.
    The sky, sun, ambient and fog change without touching the scene.
23. Swap default_prop_pack.tres for a pack that points at your own tree and
    rock scenes.
24. Use the Rally Track Tools dock to export a route, edit the JSON, and
    import it again. Try Ctrl+Z after inserting a point.
25. Press Esc and rebind the handbrake, then check that the change is saved in
    user://rally_settings.cfg.
26. Open scenes/sandbox.tscn and follow the floating labels to find the narrow
    section, hairpin, checkpoints, ramp and mud.
27. Change Master Volume and Fullscreen in the options menu, restart, and check
    they were remembered.
28. Open START_HERE.md and complete one exercise from each path.

NOTES
- VehicleBody3D treats +Z as forward. The car is rotated 180 degrees to face
  down the stage.
- If the steering turns the wrong way, flip the sign on steering in car.gd.
- The best time is stored in user://low_poly_rally_best.cfg, outside the
  project folder.
- If the car ends up on its roof, press R to restart the sprint.
- Trees, rocks, fences, tire stacks and barrels are hazards. Spectators and
  ramps never damage the car, so you can jump and bump them for fun.
- Health only drops from those hazards. R repairs the car, clears any broken
  parts and resets the stage.
- At 0 health the car wrecks. By default it respawns at the last sector after
  a short delay. T respawns there immediately; R always restarts from A.
- The clock keeps running through a wreck and recovery, so a crash costs time.
- Audio is generated at runtime, so there are still no sound files in the
  project. Add your own .ogg or .wav loops in AudioProfile if you prefer.
- If a TrackBuilder has a stage_profile assigned, the profile wins over the
  values in the inspector. Tick detach_stage_profile_now to copy the values
  into the builder and edit inline. The Scene panel also shows a warning.
- scenes/profiles/defaults/ holds untouched copies. Use the Rally Track Tools
  dock to restore them if a student edits a profile into a corner.
- The Rally Track Tools dock and checkpoint flag need Godot 4.7 or newer.
- The debug overlay and options menu are autoloads. Remove them from Project
  Settings > Autoload for a release build.
- Plugin: enable or disable addons/rally_editor from Project Settings >
  Plugins. It adds editor-only dock tools, but the edits it makes are saved into
  your scenes and profiles, so they still affect the game you run.
- The car is made from simple boxes. Replace the Body, Cabin and Spoiler meshes
  with your own low-poly car when you are ready.
- The camera is the point of the workshop. Try all three views on the same
  corner, then drive at the spectators in each view.
- Stage lengths are read live from each route, so the main menu always shows the
  current distance. Custom and sandbox were lengthened after the original
  tutorial text, so trust the menu length over older notes.
- The live editor preview is rebuilt by the TrackBuilder script. auto_rebuild
  updates it when you change a value, and auto_smooth_handles keeps corners
  smooth while you drag points. Preview nodes are not saved; only the Path3D
  and your Decorations are saved with the scene.
