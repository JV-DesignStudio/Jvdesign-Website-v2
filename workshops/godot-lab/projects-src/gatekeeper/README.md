# Who Goes There? 3D starter

This is the starter project for the 3D gatekeeper workshops. It is already a
small playable game: time the guard, get the gate open and run through.

## Open it

1. Download the project from the Godot Lab.
2. Unzip it.
3. In Godot 4, choose Import, pick `project.godot`, and open it.
4. Press Play. Use WASD or the arrow keys, and Space to jump.

## How to play

The guard sweeps across the path in front of the gate. When it reaches the ends
of its patrol it turns away and the gate opens. Run through while it is open.
Touch the guard and you are caught. Make it past the gate to win, then press
Space to play again.

## What is in the scene

- `Main` (Node3D) with `main.gd`, which runs the gate, win and lose rules
  - `Camera3D` looking down at the floor
  - `Sun` directional light with shadows
  - `Floor` with a box collision
  - `Player` (CharacterBody3D) with a sphere body
  - `Gate` (StaticBody3D) that lifts and unlocks while the guard is looking away
  - `Guard` (Node3D) pacing across the path, green when it is safe to pass
  - `UI` with the status line, result message and control hint

## Follow the workshop

Part 1 builds the checkpoint room: player movement, the gate, the guard and the
first rule. Part 2 adds the shared coin bank, daily rent, the 10-day challenge
and the win or lose ending.

## Make it yours

Select `Player` and change `Speed` in the Inspector. Select `Guard` and change
`Patrol Distance`, `Speed` or `Catch Range`. Change the gate lift in `gate.gd`
and the safe window in `guard.gd`.
