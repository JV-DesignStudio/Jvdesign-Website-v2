WHO GOES THERE? 3D
==================

A full, playable Godot 4.7+ checkpoint game made for the JVDesignStudio
Who Goes There? workshops.

OPEN IT
  1. Install Godot 4.7 or newer from godotengine.org.
  2. Godot > Import > pick project.godot in this folder.
  3. Press F5, then click Play.

CONTROLS
  W A S D / arrows : walk        Space : jump
  E : scan temperature           F : inspect for spots
  Q : admit (green gate)         X : deny (red gate)
  Space / Enter : next day

The game is built from code and primitive meshes, so there are no art files to
download. See START_HERE.md for the full guide and NOTES.md for build notes.

Exported web build can be made with:

  .\build_web.ps1        (PowerShell, needs Web export templates)

and tested with:

  godot --headless --path . res://tests/smoke_test.tscn
