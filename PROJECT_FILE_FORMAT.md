# The .jvds project file

A `.jvds` file is one project you can keep, move and open again. It is a plain
text file (JSON) made in the browser, so it needs no account, no install and no
special software.

## What it can hold

- **Art** from Pixel Studio or Sprite Animator: a PNG sprite sheet with frame size and count.
- **Sound** from Arcade Game Maker: your music track and any custom sound effects.
- **Level** from Level Designer: the tile map and the coins, enemies, spawn and goal.
- **Game data** from Arcade Game Maker: title, genre, settings, story, cutscenes, achievements and your code editor text.
- **The tool's own project** so the file reopens exactly where it was made.

You do not need every part. A Pixel Studio file usually carries art only.

## How to make one

- Pixel Studio: Save, then **Download project (.jvds)**.
- Sprite Animator: **Download project (.jvds)**.
- Arcade Game Maker: **Project file**.

## How to open one

Open the same tool and choose **Open project** (or drag the file into the file
picker). A file made in another studio still opens: Game Maker takes its art,
sound and level, and Pixel Studio takes the art.

## Format

```json
{
  "app": "jvds-tool-bundle",
  "v": 2,
  "tool": "pixel-studio | sprite-animator | arcade-game-maker",
  "name": "My project",
  "createdAt": "2026-11-14T10:00:00.000Z",
  "project": { "native project data for that tool" },
  "sprite": { "dataUrl": "data:image/png;base64,...", "frameW": 16, "frameH": 16, "frameCount": 4 },
  "sound": { "name": "My track", "music": "data:audio/wav;base64,...", "buffers": {}, "sounds": {} },
  "level": { "map": [0, 1, 2], "entities": { "coins": [], "enemies": [], "spawn": null, "goal": null } },
  "preview": "data:image/png;base64,..."
}
```

- `sprite`, `sound`, `level` and `preview` may be `null`.
- `project` is what the tool needs to reopen the file exactly.
- Version 1 files still open. They are upgraded on load with empty `sound` and `level`.

## Limits and safety

- The file is read in the browser. Nothing is uploaded.
- Images and sound are embedded, so very large projects make a large file.
- Only open a `.jvds` file from someone you trust. Imported text is cleaned before
  it reaches the page, and imported code never runs until you click **Apply & Run**.

## Studio backup (.jvds from My Stuff)

My Stuff uses the same `.jvds` extension for a full studio backup. It adds the
handoff keys and the IndexedDB asset bus so sprites, sounds, levels, palettes,
design docs and stories survive a move to another device.

```json
{
  "app": "jvds-asset-store",
  "v": 1,
  "exportedAt": "2026-12-15T11:50:00.000Z",
  "handoff": {
    "jvds_sprite_player": "data:image/png;base64,...",
    "jvds_palette_last": "{\"name\":\"Meadow\",\"cols\":[\"#7fb069\"]}"
  },
  "assets": [
    { "id": "a...", "kind": "sprite", "name": "Big sprite sheet", "tool": "pixel-studio", "payload": { "dataUrl": "..." } }
  ]
}
```

The My Stuff wrapper is `{ "v": 1, "app": "jvds-my-stuff", "items": { ... }, "store": { ... } }`.
Import merges matching keys and asset ids, replaces the matching saved item from
the same tool, and leaves unrelated items alone. A store quota error shows a
recoverable prompt with Save .jvds backup, Free old pieces, Try again and Dismiss.

## Tool inputs, outputs and destinations

Every studio tool card on the Create hub states what it produces and where the
output can be used. `content/tool-integration-map.json` holds the same map in
machine-readable form with the handoff keys and the tests that prove each
transfer; `tests/cross-tool-integration.js` checks the table and map stay in
step and runs the live bundle, asset-bus and audio handoffs.

| Tool | Main outputs | Goes into |
| --- | --- | --- |
| Pixel Studio | PNG, GIF, Spritesheet, JSON, `.jvds` | Sprite Animator, Arcade Game Maker, Trading Card Designer, Game Design Studio, My Studio |
| Sprite Animator | GIF, PNG, JSON, ZIP, `.jvds` | Pixel Studio, Arcade Game Maker, My Studio |
| Bitmap Font Maker | PNG, JSON, BMFont, ZIP | Godot, Unity, Phaser and LibGDX via BMFont |
| Trading Card Designer | PNG, Print, JSON | Print, gallery, My Studio |
| Minecraft Skin Editor | PNG | Minecraft |
| Palette Studio | PNG, CSS, HEX, JSON, GPL, Godot `.tres` | Pixel Studio, Arcade Game Maker, Godot, Aseprite |
| Sound Studio (Audio Studio) | WAV, OGG, MP3 input, Loop, game pack | Arcade Game Maker, Godot, Unity, Scratch |
| BuildLab | OBJ, GLTF, RBXM | Roblox Studio, Blender, Godot, Unity, Unreal Engine |
| World Builder | JSON, Tilemap, PNG, Tiled `.tmj`, Godot data | Arcade Game Maker, Tiled, Godot |
| Tileset Builder | PNG, JSON, Tiled, Godot | World Builder, Tiled, Godot |
| Tabletop Studio | PNG, JSON, SVG, playable HTML | Print, table play, 3D print, My Studio |
| Particle Designer | JSON, Godot, Unity, PNG | Godot 3 or 4, Unity, GameMaker Engine |
| Game Design Studio | PDF, JSON, GDD | Arcade Game Maker, My Studio |
| Story Editor | JSON, Dialog, Export | Story Player, Arcade Game Maker, Godot, Unity, Ink |
| Arcade Game Maker | Share, HTML, Phaser, `.jvds` | Play links, gallery, My Studio, My Stuff |
| Code Snippet Generator | Snippet, JS, Copy | Any game engine or code editor |
| Game Planner | Quests, JSON, Plan | QuestLog app, My Stuff |
| Icon Generator | PNG, Icon, 32x32 | Apps and games |
| Export Doctor | Fix, Guide | Any exported file |
| Launch Studio | PNG, Copy | Store pages and releases |
| 3D Builder | OBJ, GLB, FBX, STL | Game engines, Blender, 3D printing |
| Story Player | Play, Read | Classroom and share links |
| Sprite Frame Playground | JSON, PNG | Pixel Studio, Sprite Animator, Arcade Game Maker |
| Mini Park Logic | Progress on this device | Saved on this device and My Stuff backup |
| Save File Lab | Progress on this device | Saved on this device and My Stuff backup |
| Godot Starter Arcade | ZIP starters, Browser previews | Godot 4 editor and the Godot workshops |

Sprites, sounds, levels, palettes, docs and stories also travel in the
`JVDS_AssetStore` IndexedDB store (`jvds_asset_store`) so a large asset does not
depend on the small localStorage quota. Small handoff keys still mirror into
localStorage (`jvds_sprite_player`, `jvds_palette_last`, `jvds_level_handoff`,
`jvds_music_last`, `jvds_sfx_last`, `jvds_gdd_last`, `jvds_story_last`,
`jvds_tool_bundle`) so older readers and cross-tab listeners keep working.
