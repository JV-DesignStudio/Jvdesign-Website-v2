# Low Poly Rally - Project Notes

- Last updated: 2026-12-03
- Engine target: Godot 4.7.x (validated with 4.7.2 stable)
- Main scene: `scenes/main_menu.tscn`
- Use this as the builder/teacher log; `START_HERE.md` stays the student guide.

## Current state

- 8 playable stages: Sprint, Hill Loop, Dusk Switchback, Coastal Loop, Alpine Pass, Desert Dash, Custom Starter, Sandbox.
- All 8 store an editable Curve3D in the scene; none rely on a built-in route preset.
- Every stage loads and runs headlessly with no script or scene errors.
- Web export is configured (`export_presets.cfg` + `build_web.ps1`).
- Stage IDs bumped with `_v2` so old best times/ghosts do not carry over.

## Current map metrics

- Sprint: 28 points, 2.10 km, 0-6.2 m, 0 crossings.
- Hill Loop: 18 points, 1.66 km, 0-9.2 m, 0 crossings.
- Switchback: 56 points, 1.86 km, 0-5.0 m, 0 crossings.
- Alpine Pass: 22 points, 2.27 km, 0-14.0 m, 0 crossings.
- Coastal Loop: 19 points, 2.42 km, 0-4.1 m, 0 crossings.
- Desert Dash: 18 points, 2.32 km, 0-2.5 m, 0 crossings.
- Custom Starter: 19 points, 1.87 km, 0-6.6 m, 0 crossings.
- Sandbox: 19 points, 1.21 km, 0-2.5 m, 0 crossings.

## Fixed - gameplay and systems

- Ghost replay: added `frame_count()`, matched recorded/loaded frame format, ghost stops at the end.
- F7 rebuild: `TrackBuilder` emits `rebuilt`; `StageTimer` re-binds sector/finish gates.
- `checkpoint_respawn = false` now shows a WRECKED results panel via `stage_failed`.
- Livery "Default" restores the original paint instead of the last tint.
- Crash panel deformation works on box meshes now.
- `tumble_grip` actually cuts grip (was doubling it).
- Dust/mud no longer emit while airborne.
- Visible camber is mirrored in road collision.
- Per-point width/camber arrays stay aligned when inserting, deleting or moving points.

## Fixed - menus and UI

- Main menu scrolls (8 stages were clipped on 720p).
- Main menu abandons a championship run so a normal pick cannot advance it.
- "Show race HUD" hides dynamically built bars, minimap and overlays.
- Options key rebinding clears when the menu closes.
- Car Setup stays open and reports a missing stage instead of vanishing.
- F9 browser includes Coastal, Alpine and Desert.
- Added missing `DistanceLabel` to `hud.tscn`; HUD node lookups are null-safe.
- Restore Defaults copies every `.tres` in `defaults/` (was missing three).

## Fixed - runtime errors found with Godot

- "Parent node is busy setting up children": pacenotes, ghost and rain were added to the stage root during `_ready`; those adds are now deferred.
- Thumbnail capture aimed a camera before it was in the tree and saved a null image; fixed order, waits for a rendered frame, checks null, skips headless.

## Fixed - maps and editor data

- Rebuilt Sprint, Hill Loop, Custom and Sandbox; old routes were 6.5-10.3 km and flat.
- Baked editable curves into Coastal, Alpine and Desert; removed `builtin_route`.
- Fixed Alpine self-intersections.
- Centred/resized every Ground box to its route and removed the Ground mesh offset.
- Cleaned malformed `point_cambers` arrays.
- Updated live and `defaults/` profiles with road/shoulder widths: Sprint 13/14, Hill 12/15, Switchback 11/12, Custom 16/14, Sandbox 15/14, Coastal 14/14, Alpine 10/12, Desert 14/14.
- Sandbox: removed stale hand-placed props, added two nitro canisters on the new route, updated sign text.
- Routes now rise from ground level so nothing sits under the ground slab.

## Fixed - web export

- `export_presets.cfg`: Web preset, GL Compatibility, threads off, output `build/web/index.html`, excludes `addons/*`.
- `build_web.ps1`: finds Godot, checks 4.x, exports, prints hosting steps.
- `project.godot`: explicit `renderer/rendering_method.web="gl_compatibility"`.
- Debug hotkeys and Quit are disabled in the web build.
- `README.txt` has a WEB / WEBSITE BUILD section and an iframe snippet.

## Verified

- Imported the project headlessly with Godot 4.7.2.
- Ran main menu, all 8 stages, campaign, career and car setup headlessly.
- Result: no script errors, no parse errors, no missing-node errors.
- Confirmed all `.tscn` resource references, scene parents and script node lookups resolve.
- Confirmed the Web preset is recognised; export only stops because Web export templates are not installed locally.
- Routes checked for length, elevation, minimum radius and self-intersections with a separate analyser.

## Caveats

- Headless tests cannot judge feel, handling or visuals; a real playtest is still needed.
- Profiles override scene values for widths, fractions and prop counts; edit the `.tres` for live behaviour.
- Best times now start fresh under `_v2` IDs; old `user://` saves remain but are unused.
- Sandbox canisters are hand-placed; move them if the sandbox route is edited again.
- Web saves go to browser IndexedDB (per browser, not per server).

## Next - before sharing

- [ ] Playtest every stage: start, countdown, sectors, finish, respawn, wreck recovery, ramps, AI rival, pacenotes.
- [ ] Tune difficulty/feel via profile `road_width`, `shoulder_width`, `sector_fractions`, `ramp_fractions`, prop counts.
- [ ] Run each stage on desktop once so `_v2` thumbnails regenerate.
- [ ] Check career medal targets still feel fair after the length changes.
- [ ] Install Web export templates, run `.\build_web.ps1`, test on the host (serve `.wasm` as `application/wasm`).

## Next - polish

- [ ] Add subtle banking to corners (`point_cambers` is empty; collision supports camber).
- [ ] Raise Switchback elevation if it feels flat.
- [ ] Enable guard rails on Alpine/Coastal if roads feel exposed.
- [ ] Tune AI `target_time` per stage after a timed run.
- [ ] Re-check Hill Loop and Alpine weather transitions in a real render.
- [ ] Verify the WRECKED panel with `checkpoint_respawn` off.
- [ ] Consider touch controls if the web build targets phones/tablets.
- [ ] Optional PWA/offline support for the site.

## Next - housekeeping

- [ ] Decide whether `_map_backup_before_route_rework` stays on disk or moves to storage/version control.
- [ ] Consider putting the project in Git; `build/` is already ignored.
- [ ] Keep `scenes/profiles/defaults/` in sync when profiles change (this pass updated both).
- [ ] Remove the DebugOverlay autoload for a clean public desktop build (web already disables it).
