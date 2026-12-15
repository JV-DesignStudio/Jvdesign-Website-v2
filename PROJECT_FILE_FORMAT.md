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

| Tool | Main outputs | Goes into |
| --- | --- | --- |
| Pixel Studio | PNG, GIF, spritesheet, JSON, `.jvds` | Sprite Animator, Arcade Game Maker, Trading Card Designer, Game Design Studio |
| Sprite Animator | PNG sheet, GIF, JSON, ZIP, `.jvds` | Arcade Game Maker, Pixel Studio |
| Audio Studio | WAV, OGG, loop, game pack | Arcade Game Maker |
| World Builder | Level JSON, tilemap PNG, Godot data, handoff JSON | Arcade Game Maker |
| Tileset Builder | PNG, JSON, Tiled `.tsx/.tsj`, Godot `.tres`, per-tile ZIP | World Builder |
| Palette Studio | HEX, CSS, PNG, GPL, `.tres` | Pixel Studio, Arcade Game Maker |
| Game Design Studio | PDF, JSON, `.jvds` game data | Arcade Game Maker |
| Story Editor | Story JSON, playable HTML | Story Player, Arcade Game Maker |
| Bitmap Font Maker | PNG atlas, BMFont XML, JSON | Game engines and Arcade Game Maker |
| Trading Card Designer | PNG, 300 DPI print PNG, JSON | Print, gallery |
| Minecraft Skin Editor | 64x64 PNG skin | Minecraft |
| BuildLab | OBJ, GLTF, RBXM | 3D tools and Roblox |
| Particle Designer | Godot, Unity, raw JSON, PNG, WebM | Game engines |
| Arcade Game Maker | `.jvds`, HTML export, share link | Play, gallery, My Stuff |
| Icon Generator | 32x32 PNG icon | Apps and games |
| Launch Studio | Logo PNG, screenshots, store copy | Store pages and releases |
| Export Doctor | Check report and fix list | Any exported file |

Sprites, sounds, levels, palettes, docs and stories also travel in the
`JVDS_AssetStore` IndexedDB store (`jvds_asset_store`) so a large asset does not
depend on the small localStorage quota.
