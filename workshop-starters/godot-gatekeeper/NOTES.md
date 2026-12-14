# Who Goes There? 3D - Project Notes

- Last updated: 2026-12-14
- Engine target: Godot 4.7.x (validated with 4.7.2 stable)
- Main scene: `Menu.tscn`
- Use this as the builder/teacher log; `START_HERE.md` stays the student guide.

## What this is

The full, playable reference project for the two Who Goes There? 3D workshops.
It replaces the old 61-line "time the guard" starter and the scripts-only
reference ZIPs, which learners could not open or match to the 17 workshop steps.

The build is asset-free: every mesh is a Godot primitive built in code, so it
runs on a locked-down school machine and needs no downloads.

## Features

- Title screen with controls.
- 3D checkpoint: floor, walls, path, gate and a rule board.
- Player movement with a follow camera.
- Visitor queue that spawns each day and walks to the gate.
- Thermometer (E) and magnifying glass (F) reveal hidden stats.
- Green/red gate decisions with credits and a mistake penalty.
- Shared base health with a red alarm flash.
- Day clock, end-of-day rent, escalating rules and a 10-day win/lose.
- HUD with health, credits, day, clock, rule, visitor card and action buttons
  (buttons make the game playable with a mouse or touch).
- Sound: a stamp on a correct call, a buzzer on a mistake, and a short fanfare
  when the team survives. The three small WAVs live in `sfx/`.
- LAN co-op: Host / Join on the menu shares one checkpoint and economy. The host
  is the authority; clients send their admit/deny calls over ENet (port 7777).

## File map

| File | Job |
| --- | --- |
| `scripts/game_manager.gd` | Autoload. Health, credits, day, rent, rules, decisions. |
| `scripts/rule_generator.gd` | Builds each day's rule and its text. |
| `scripts/world.gd` | Builds the base, spawns visitors, runs a day. |
| `scripts/player.gd` | Movement, gravity, follow camera. |
| `scripts/survivor_3d.gd` | One visitor: walks in, waits, leaves. |
| `scripts/gate_controller.gd` | Gate lift and alarm light. |
| `scripts/thermometer.gd` | Reads a visitor's temperature. |
| `scripts/magnifying_glass.gd` | Reads a visitor's spots. |
| `scripts/rulebook.gd` | The 3D rule board. |
| `scripts/day_manager.gd` | The per-day clock. |
| `scripts/hud.gd` | All on-screen labels, buttons and panels. |
| `scripts/net.gd` | ENet host/join peer and the offline/host/client role. |
| `scripts/menu.gd` | Title screen. |
| `tests/smoke_test.gd` | Headless rules test. |

## Verified

- Imported headlessly with Godot 4.7.2; no parse errors.
- Ran the world scene headless; no runtime errors.
- `tests/smoke_test.tscn`: 19 logic checks pass (decisions, credits, health,
  rent, day advance, win and lose).
- Web export built with `build_web.ps1` / the Web preset; boots in Chrome,
  shows the title screen, enters the world on Play, moves, spawns a visitor,
  scans with E/F and resolves a decision with Q/X. The site test
  `tests/godot-gatekeeper-3d-part2-demo-http.js` boots the export and checks it
  paints.

## Caveats

- Co-op is LAN only (ENet on port 7777). It does not use the internet, and the
  host's firewall must allow the port. The host + client handshake and world load
  are tested headlessly (`tests/net_world_host.gd` + `net_world_client.gd`); a
  two-device playtest is still worth doing for feel.
- Web audio only starts after a user gesture. The Play button supplies that, so
  sounds play during play.
- Headless tests cannot judge feel or visuals; do a real playtest.
- On the web build, the very first lone keypress the instant the world loads can
  be swallowed by browser focus. Normal play (holding a movement key first)
  is unaffected. Buttons work for mouse/touch.

## Build and packaging

- Web build: `.\build_web.ps1` (writes `build/web`). `build/` and `.godot/` are
  ignored by Git.
- Reference ZIPs: `node scripts/build-godot-gatekeeper-zip.js` (from the site
  repo root) writes `downloads/godot-gatekeeper-3d-part1-reference.zip` and
  `...-part2-reference.zip`.
- Godot Lab ZIPs: `node scripts/build-godot-lab-projects.js` rebuilds
  `workshops/godot-lab/projects/gatekeeper-1.zip` and `gatekeeper-2.zip` plus
  `projects.json` from this folder.

## Next

- Two-device co-op playtest for feel and latency.
- Add camera presets or a free-look camera.
- Add touch controls for tablets (admit/deny/scan buttons already exist on the HUD).
