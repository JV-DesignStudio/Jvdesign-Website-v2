# Arcade Maker modules , contract

The Arcade Game Maker is one page, `tools/arcade-game-maker.html`, but its reusable
data and pure logic live here as native ES modules. This file is the contract: read it
before adding a module or editing the maker's script.

## Why modules, and why native ESM

The old maker was a single ~21,000 line file. Splitting it lets the data be unit-tested
and stops the same map being copy-pasted three times. The website must keep working with
**no build step** (School-Computer Rule: no install, no admin, open and create), so the
modules are plain ES modules loaded by the browser, not a Vite/Rollup bundle.

The Vite path (`vite.config.js`) belongs to the sibling `jvds-game-maker-app` repo only.
Never make `jvdesignstudio.co.uk` depend on `npx vite build`.

## The modules

| File | Exports | What it is |
|---|---|---|
| `liveConfig.js` | `liveConfig` (default too), `gameState`, `touchInput`, `gameTheme`, `themeInt`, `themeHex`, `_themeData`, `_lcDefaults`, `_clearTouchInput` | All tunable game config, run state, theme data and Tower Defence defaults |
| `GameAudio.js` | `GameAudio` (default too) | Web Audio SFX synthesis, music, custom buffers |
| `genres.js` | `GENRE_LIST`, `GENRE_DESCS`, `GENRE_ICONS`, `GENRE_LABELS`, `GENRE_RECOMMENDED` | The 23-genre roster, the six "start here" genres, and the description/icon/label maps |
| `achievements.js` | `ACH_TOAST` | Achievement toast labels |

`GENRE_LIST` is the single roster. The `#genreMode` select, the picker grid and every
`for (const g of …)` loop should agree with it. `tests/arcade-game-maker-all-genres.js`
reads the select at runtime, so adding a genre to the maker automatically gets it tested.

`templates.js` is deliberately a **classic** data script, not ESM: it sets
`window._TEMPLATES` before the big app script runs, because the starter grid and
difficulty variants read it synchronously. `_buildExportHtml()` inlines it into
downloaded games so the single file still has its templates offline.

`balance.js` follows the same pattern: it publishes `window._DIFFICULTY`,
`window._BALANCE`, `window._STARTERS` and `window._templateDifficulty` before the
app runs. It must load after `templates.js` because `_templateDifficulty` reads
`_TEMPLATES`.

`GENRE_RECOMMENDED` (A2140) is the six genres the Build tab shows first. They must stay
in `GENRE_LIST` and be marked `READY`; `tests/arcade-game-maker-genre-data.js` guards
both. Everything else opens from "Show all 23 genres", so a newcomer meets a small,
confident choice rather than the whole roster at once.

`CUSTOM` (A2157) is the Custom Sandbox: a blank top-down arena with a star target,
chasing enemies and enemy speed. It is the first make-your-own-mechanic genre; its
scene is `sceneCustom` in the maker, not a module, because it shares the same globals.

## How the HTML consumes them

A small deferred module near the top of `tools/arcade-game-maker.html` imports everything
and publishes it on `window`:

```html
<script type="module">
import { liveConfig, … } from '../src/arcade-maker/liveConfig.js';
import { GameAudio } from '../src/arcade-maker/GameAudio.js';
import { GENRE_LIST, … } from '../src/arcade-maker/genres.js';
import { ACH_TOAST } from '../src/arcade-maker/achievements.js';
const _GENRE_DESCS = GENRE_DESCS, _GENRE_ICONS = GENRE_ICONS, _ACH_TOAST = ACH_TOAST;
Object.assign(window, { liveConfig, …, _GENRE_DESCS, _GENRE_ICONS, _ACH_TOAST });
</script>
```

Then the big **classic** `<script>` below runs as it always did.

### Why not convert the whole script to a module

A module has its own scope. Converting the classic script to `type="module"` would hide
every top-level function and variable from the page's inline `onclick="pickGenre(…)"`
handlers and from the other classic scripts. Publishing the imported values on `window`
from a small deferred module keeps all of that working while still removing the duplicate
definitions. Modules are deferred, so this runs after HTML parsing but before any user
interaction; nothing in the classic script reads these values at parse time.

### Legacy global names

The classic code reads some globals with a leading underscore (`_GENRE_DESCS`,
`_GENRE_ICONS`, `_ACH_TOAST`) because that is what it always used. The modules export the
clean names and the bootstrap publishes both, so neither naming style breaks.

## Adding a module

1. Create `src/arcade-maker/<name>.js` with `export`s. Keep it DOM-free if you want it
   unit-testable; if it touches the DOM, that is fine but note it.
2. Import it in the bootstrap and add it to the `Object.assign(window, …)` list (plus a
   legacy alias if existing code expects one).
3. Delete the inline definition from `tools/arcade-game-maker.html`.
4. Add a check to `tests/arcade-maker-modules-sync.js` (see below) and run the gate.

## The gate (run before review)

```bash
npm run test:arcade          # core smoke: page loads, 3 genres boot, patches present
npm run test:arcade-all      # every genre in #genreMode boots Phaser with no JS errors
npm run test:arcade-modules  # single source of truth: no inline duplicates; modules load
npm run test:arcade-onboarding  # one first-run flow; no welcome + tour stack
npm run test:arcade-genre-data  # every genre has label/icon/desc/hook; picker matches
npm run test:arcade-audit-fixes # progressive Build tab, buttons, checklist, code copy
npm run test:arcade-export-fidelity # exported game keeps code, achs, cuts, boss, entities
npm run test:arcade-custom # Custom Sandbox settings, star win, chaser hit
npm run validate:links
```

`test:arcade-modules` is the boundary guard. It fails if:
- the HTML defines `const liveConfig = {`, `const GameAudio = {`, `_GENRE_DESCS`,
  `_GENRE_ICONS` or `_ACH_TOAST` inline again, OR
- the HTML stops importing a module, OR
- any module fails to parse or load cleanly under native ESM.

Add the same style of check when you extract something new, so it cannot silently creep back.

## Retired: the extractor

`scripts/sync-arcade-maker-modules.js` was the one-time extractor (A759) that pulled the
inline definitions into modules. Since A760 the modules are the source of truth and there
is nothing left to extract, so the script detects the inline block is gone and no-ops. It
is kept for historical reference only and is **not** part of the edit workflow. Do not use
it to regenerate modules; edit the module files directly.

## Guardrails

- The website loads with **no build step**. Native ESM only; Vite is app-repo-only.
- One source of truth per value. Never leave an inline copy alongside a module export.
- Keep the `liveConfig._base` accessor trick (`speed` / `fireCooldown` fold in RunMods
  multipliers) until every call site uses the getters.
- There is no `www/` or `sync-maker.mjs` in this repo; those live in `jvds-game-maker-app`.
- **Export size (A2163/A2168):** the player payload gzips Phaser and the engine
  script and inflates them into Blob scripts. The studio panel is replaced with a
  hidden minimal form and maker-only mascot/guide CSS is dropped, so a download is
  ~1.0 MB (359 KB + 356 KB base64 payloads, 203 KB CSS, 43 KB markup). The raw
  inline fallback is ~2.4 MB. `tests/arcade-game-maker-export-boot.js` prints the
  breakdown and enforces 1.5 MB. The payload still carries the engine code, so the
  tree-shaken player-only runtime (A2160) remains the next size win.

## History

- **A758**: all-genre headless boot test (`tests/arcade-game-maker-all-genres.js`), the
  safety net that made this refactor possible.
- **A759**: reconciled the dead `liveConfig.js` / `GameAudio.js` scaffolds against the live
  source; added the drift seal.
- **A760**: wired the modules into the page (the bootstrap above) and deleted the inline
  `liveConfig` / `GameAudio` / state / theme helpers.
- **A763**: extracted `genres.js` and `achievements.js`; deduplicated `ACH_LABELS` and the
  title-screen maps.
- **A761**: this contract document.
- **A2140**: one first-run flow, six recommended genres by default, real button cards,
  honest describe-your-game copy, visible `onUpdate` errors, slimmer export, genre-data
  guard, Echo's prototype checklist.
- **A2154**: export and project-JSON round-trip now keep user code, custom achievements,
  cutscenes, boss phases and placed level entities; exported eval is allowed only when
  the project has custom code.
- **A2157**: added the Custom Sandbox genre: star target, chasing enemies, enemy speed,
  imported art and placed entities, with its own scene and test.
- **A2163**: exported players gzip Phaser and the engine script into Blob scripts, cutting
  a download from ~2.4 MB to ~1.1 MB while keeping the full offline game.
- **A2165**: Custom Sandbox v2: collect/score/time win modes, gold stars and fast chasers
  every third, user variables, and ALL/ANY rules with multiple actions.
- **A2168**: player-only export shell: the studio panel becomes a hidden minimal form,
  studio init is skipped in export mode, and maker-only CSS is dropped.
- **A2170**: in-maker sandbox entity placement: star, chaser, spawn and goal on the
  tilemap canvas, a spawn start and a "Reach the goal" win mode.
- **A2171**: sandbox checkpoints: save a run from the pause menu and continue it with
  score, lives, remaining stars/chasers, goal, player position, elapsed time and variables.
- **A2172**: exported Custom Sandbox test, and a `v:1` schema marker on project saves,
  share payloads and the export config.
- **A2179**: the roguelike win is intrinsic (the dungeon's final boss), so a saved
  score/time target cannot end a run on a room clear, and the Power Picks loadout
  waits until the first room is cleared.
- **A2173**: sandbox rules v2. A rule can now repeat (`repeat`: `1`, `N` or `-1`
  for endless), wait a `cooldown` between fires, start after `after` seconds, and
  carry nested `groups` (`{ match:'all'|'any', conds:[...] }`) beside the leaf
  `conds`. Actions add `setVar` (set, not add). Legacy rules without the new
  fields still fire once. The shared Event Rules tab stays separate on purpose:
  it is genre-agnostic and runs on top of every genre scene, while sandbox
  variables only exist in CUSTOM. Export and save carry the whole rule object.
