# Workshop Page Standard

One definition of a good workshop page. The audit board had about twenty separate
cards asking for the same four things on every workshop page. Run one at a time
they were twenty passes over the same pages, and each pass could undo the last.
This document defines the four things once. A series slice then rolls the same
pattern out to a group of workshops.

- Owner card: A2191.
- Reference page: `workshops/my-first-browser-game.html`.
- Companions: `QUALITY_STANDARD.md` (a page is finished when owner, checklist and
  evidence agree), `WORKSHOP_QA.md` (the release checklist), `DESIGN_SYSTEM.md`
  (voice, characters and colour).

Keep this file next to the other workshop docs. It is the single source the
rollout slices point at.

## The four blocks

Every published workshop page carries these four things, in this order, after the
hero.

| Order | Block | Marker | Class | Purpose |
|---|---|---|---|---|
| 1 | Outcome panel | `WS-OUTCOME` | `.ws-outcome` | What the learner makes, learns and finishes |
| 2 | Stuck? Try this | `WS-STUCK` | `.ws-stuck` | Recovery for the mistakes this workshop actually causes |
| 3 | Creative extension | part of the outcome panel | `.ws-outcome` | One open-ended task so the work becomes the learner's own |
| 4 | Next step | `WS-NEXT` | `.next-route` | One clear next workshop in the same pathway |

The markers are HTML comments:

```html
<!-- WS-OUTCOME:START --> ... <!-- WS-OUTCOME:END -->
<!-- WS-STUCK:START --> ... <!-- WS-STUCK:END -->
<!-- WS-NEXT:START --> ... <!-- WS-NEXT:END -->
```

Each block also carries a data attribute with the workshop id, so a page can be
checked on its own:

```html
<section class="ws-stuck" data-workshop-stuck="my-first-browser-game">
<nav class="next-route" data-workshop-next="my-first-browser-game">
```

### 1. Outcome panel

The learner sees, before the first step, what they will be able to make, do or
explain. A catalogue blurb is not an outcome.

Required labels, in this order:

- `Your project` - the thing being built, named the way a learner would name it.
- `You'll learn` - the concept and why it works, in plain language.
- `Finish with` - the deliverable a learner can keep or show.
- `Then extend it` - the creative extension (block 3).

Implementation:

- Data lives in `content/workshop-outcomes.json`.
- `scripts/apply-workshop-outcomes.js` stamps the `WS-OUTCOME` block.
- `scripts/validate-workshop-outcomes.js` checks every published workshop.
- `tests/workshop-outcomes.js` renders sample pages at 390px and 1440px.

### 2. Stuck? Try this

Recovery is part of teaching, not a fallback. Name the mistakes this workshop
actually causes, then give the learner a way back without asking an adult or
opening a developer console.

Required content:

- The heading `Stuck? Try this`.
- At least three real mistakes, phrased as the symptom the learner sees.
- Each mistake is a `details.ws-stuck-item` with a `summary`, a
  `What you'll see:` line and a `Fix:` line.
- A note pointing at a cheat sheet, the step again, or an adult.
- Plain English. Do not assume installs, file paths or a developer console.

Implementation:

- The shared pattern is the `.ws-stuck` CSS in `style-shared.css`.
- Reference markup is the `WS-STUCK` block in `workshops/my-first-browser-game.html`.
- `content/workshop-debugging.json` and `scripts/apply-workshop-debugging.js`
  stamp the deeper `WS-DEBUG` challenge on engine hub pages. That is the
  hint-first debugging task, and it can sit alongside `WS-STUCK`.
- `tests/workshop-debugging.js` guards the debugging task where it is used.

### 3. Creative extension

A learner who finishes the guided path is offered one further task: something to
customise, break or extend independently. This is the difference between a
copy-paste exercise and a creative one.

Required content:

- The `Then extend it` field in the outcome panel.
- One concrete extension, tied to this workshop, not a generic "add a feature".

Implementation:

- The extension is part of `content/workshop-outcomes.json` (`extend`) and the
  outcome panel. Do not add a second extension list.

### 4. Next step

Every workshop ends with one relevant next step, not a wall of unrelated links.
It should be the next workshop in the same pathway.

Required content:

- The kicker `Up next in the series`.
- One real local link to the next workshop in the same series.
- The pathway hub as a secondary link.
- Links must resolve (`validate-links.js` reports zero broken).

Implementation:

- The shared pattern is `.next-route` in `style-shared.css`.
- Reference markup is the `WS-NEXT` block in `workshops/my-first-browser-game.html`.
- `tracks.js` and the finish-banner code can also surface the next track item.
  When they do, the `WS-NEXT` block is still the visible, static fallback.

## Engine parity (the fifth block)

A canvas build-along is the preview, not the product. Every build-along must
also be followable with the real engine open on another screen, and both routes
must end with the exact same project.

Required:

- `CW_CONFIG.engineProject` points at a downloadable starter project that opens
  in the engine. The file must exist in the repo.
- Every step has an `engine` block with the engine name, the exact file, at
  least three ordered actions, and a checkpoint the learner can see.
- The code in the canvas editor is the code that goes into the engine. Do not
  keep a second engine-only code sample that can drift.
- The starter project has the scene, nodes and signals pre-wired, so a beginner
  only fills the functions each step names.
- A test proves the lane exists and the starter downloads.

Schema:

```js
engineProject: { href: '/my-starter.zip', label: 'Download the starter project' },
// inside a step
engine: {
  name: 'Godot 4',
  file: 'res://my-script.gd',
  intro: 'The scene and signals are already wired.',
  do: ['Open my-script.gd', 'Find func on_tap()', 'Add ...', 'Press F5'],
  check: 'Click the button and the label should count up.'
}
```

Machine checks:

- `tests/workshop-content-integrity.js` requires the starter and a lane on
every step for configs not listed in
`content/workshop-engine-parity-baseline.json`. A lane needs a name, the exact
file, at least three ordered actions and a checkpoint. The starter must exist and
must not be an empty placeholder.
- `tests/workshop-engine-parity.js` enforces the same schema and reports the
baseline progress. It also fails a stale baseline key, a config that already
passes but is still on the baseline, and any baseline growth beyond `max`.
- `tests/engine-parity-lane-http.js` proves a ready non-Godot page renders the
panel and downloads its starter. `tests/godot-autoclicker-godot-lane.js` does the
same for a Godot page.

Rollout: the baseline lists the configs that existed before the standard. Each
engine slice removes its configs from the baseline as it adds the lanes. A new
build-along is never added to the baseline: `max` is the frozen size, and adding
an entry fails the gate. Remove a config as soon as it passes, because a ready
config left on the baseline also fails the gate.

## Layout and accessibility

- Blocks are max 960px wide, centred, with 20px side padding, and collapse under
  640px.
- Blocks render at 390px and 1440px with no horizontal overflow.
- Use a real `<section>` or `<nav>` with `aria-labelledby` or `aria-label` and a
  real `<h2>`.
- Disclosure summaries must be keyboard reachable and announce their state.
- Decorative mascot images use `alt=""`. The character name is in the copy.
- No duplicate element ids. Keep one id per page.

## Machine checks

Run these before a slice reaches review:

```bash
node validate-workshops.js
node scripts/validate-workshop-outcomes.js
node tests/workshop-page-standard.js
node validate-a11y.js --area=workshops --strict
node validate-links.js
```

`validate-workshops.js` checks the reference page for the `WS-STUCK` and
`WS-NEXT` markers, at least three recovery items, and a real local next-step
link. `tests/workshop-page-standard.js` renders the reference page at 390px and
1440px and checks the outcome labels, the recovery items, the next href, no
duplicate ids, no unnamed images and no page errors.

When a slice finishes a page, add it to `tests/workshop-page-standard.js` so the
guarantee grows with the rollout.

## Rollout in eight series slices

The audit children are grouped into eight slices. Each slice owns a disjoint set
of files, so two open cards never edit the same workshop. Every slice depends on
A2191, the standard, and reuses the shared CSS and markers above. Do not redefine
the blocks per page.

| Slice | Card | Series | File family |
|---|---|---|---|
| 1 | A1851 | Scratch | `workshops/scratch-*.html`, `workshops/my-first-scratch-game*.html` |
| 2 | A1859 | Python and JavaScript browser games | `workshops/python-*.html`, `workshops/js-*.html`, `workshops/my-first-browser-game.html`, `workshops/build-a-game-15-min.html` |
| 3 | A1867 | Roblox and Minecraft | `workshops/roblox-*.html`, `workshops/minecraft-*.html` |
| 4 | A1888 | Godot, Unity and Unreal | `workshops/godot-*.html`, `workshops/unity-*.html`, `workshops/unreal-*.html` |
| 5 | A1903 | GameMaker, GDevelop, Defold and PICO-8 | `workshops/gml-*.html`, `workshops/gdevelop-*.html`, `workshops/defold-*.html`, `workshops/pico8-*.html` |
| 6 | A1917 | 3D Builders and 3D Design and Print | `workshops/3d-*.html`, `workshops/blender-*.html`, `workshops/tinkercad-*.html`, `workshops/castle-*.html`, `workshops/phone-stand-builder.html` |
| 7 | A1951 | Learning Lab and Learning Tools | the Learning Lab and Learning Tools resource pages and their worksheets |
| 8 | A2033 | Cross-series support and the written standard | this document and the shared `.ws-stuck` / `.next-route` pattern |

The reference page `my-first-browser-game.html` belongs to slice 2 (A1859). Slice
8 keeps the written standard and the shared pattern in sync and reviews the
slices, but it does not edit a page owned by a series slice.

If a slice needs a new file family, add it to the table and name it on the card
before starting. A card must never edit a file owned by another open card.

## Definition of done for a slice

A slice is done when:

1. Every public workshop page in its family renders all four blocks.
2. Each block uses the shared marker, class and required labels.
3. A page sample from the slice passes at 390px and 1440px with no overflow.
4. `validate-workshops.js` and `scripts/validate-workshop-outcomes.js` pass.
5. `tests/workshop-page-standard.js` passes on the pages changed.
6. `validate-a11y.js --area=workshops --strict` passes on the pages changed.
7. The card evidence names the files and the test results.

## Canvas retirement (the sixth block) - A3828 decision

> Decision note added 23 December 2026. This section replaces the duplicate
> preview canvas with a leaner step-only layout. The playable demo at the top
> of each workshop page already carries the see-it and change-it moment; the
> right-hand step canvas duplicates it, fakes each language through JS
> transpilers, and has drifted from the page steps. It goes.

### What stays

The interactive **lesson widgets** inside `workshop-canvas-engine.js` stay and
become standalone:

| Widget | Purpose | Keep |
|---|---|---|
| Step cards (goal, explain, checkpoint, time) | Guided build-along | Yes |
| Code editor (`<textarea>` per step) | Type / paste code | Yes |
| Check my code / `runStepTest` | Verify learner code against `checks[]` | Yes |
| Fill-in-the-blanks (`fills`) | Active recall | Yes |
| Predict-before-you-run (`renderPredict`) | Metacognition | Yes |
| Quiz gate (`renderQuiz` / `checkQuiz`) | Concept check | Yes |
| Parsons problems (`renderParsons`) | Reorder shuffled lines | Yes |
| Worked example (`<details>` with solution) | Compare after trying | Yes |
| Explain-it-back (`saveExplain`) | Retrieval practice | Yes |
| Spaced review (`mountReviewBlock`) | Revision cards | Yes |
| XP, progress, passport, resume | Motivation and state | Yes |
| Hint tiers (nudge → concept → next step) | Scaffolded help | Yes |
| Engine parity panel (`renderEngine`) | Side-by-side real-engine steps | Yes |
| Step images (`injectStepImages`) | Visual anchors per step | Yes |

### What goes

| Feature | Reason |
|---|---|
| Preview iframe (`#canvasPanel` / `.cw-canvas-panel`) | Duplicates the top demo; fakes languages via transpilers |
| `showPreview` / `updateCanvas` / `updateLive` | Drives the preview iframe |
| `transpileGDScript` / `cwLuaFix` / `cwLuaTablesFix` | Fake transpilers for install engines |
| `polishPreview` / `injectHead` / `injectBody` / `withArtKit` | Preview HTML assembly |
| `downloadGame` / `gameHtml` / `takeHome` | Download My Game / Take it home (the demo page serves this) |
| `showPreviewError` / `ensureDebugPanel` / `cwConsoleLine` | Preview-only debug UI |
| `cwCapturePreview` / `cwSettleCapture` | Screenshot capture of preview |
| `ensureCanvasDesc` / `ensureWhat` / `updateWhat` | Preview description panel |
| `offerRemix` / `ensurePreviewKeyboardExit` | Preview interaction helpers |
| `runStage` / `expandStage` / `ensureStageTools` | Stage/prototype chip (moves to top demo) |
| `.cw-layout` two-column CSS | Side-by-side step + canvas layout |
| `CW_CONFIG.templates` (per-step HTML generators) | Only needed by the preview iframe |
| `CANVAS_GUIDE_MAP` (canvas → workshop redirect) | Canvas pages become redirects or are retired |

### New step layout

After the hero and outcome panel, the page has:

1. **Playable demo** (already exists at the top of most pages). Links to the
   standalone `demos/*` page. This is the see-it moment.
2. **Interactive steps** (the lesson widgets above). Full width, no second
   column. The code editor, Check my code, fill-in-the-blanks, predict, quiz
   and explain-it-back all render inline in the step card.
3. **Engine parity panel** (where applicable). The real-engine lane stays
   inside each step card, as it does today.
4. **Outcome, Stuck, Creative extension, Next step** (blocks 1-4 from above).

The `.cw-layout` two-column class is replaced by a single-column
`.cw-steps-layout` class. Steps expand to full content width.

### Code-to-result path per engine

The preview canvas was the only place a learner could "run" code. Each engine
replaces it with its real tool:

| Engine family | Code-to-result path | Existing asset |
|---|---|---|
| **JavaScript** (browser games) | The demo page IS the result; devtools console | `demos/js-*.html` |
| **Python** | Python Studio (browser) | `tools/python-studio.html` |
| **Scratch** | Scratch Studio (browser) or scratch.mit.edu | `tools/scratch-studio.html` |
| **Roblox** | Roblox Studio (installed) | Reference `.rbxl` projects |
| **Godot** | Godot Lab (browser) or Godot editor | `tools/godot-lab.html`, starter `.zip` |
| **PICO-8** | PICO-8 Education Edition (browser) or local | Starter `.p8` carts |
| **C++** | Browser compiler (Compiler Explorer) or local | Reference source `.zip` |
| **Java** | Java Tuning Bay (browser) or local JDK | `tools/java-tuning-bay.html` |
| **Defold** | Defold editor (installed) | Reference project `.zip` |
| **GDevelop** | GDevelop editor (browser or installed) | Reference `.json` projects |
| **GML/GameMaker** | GameMaker editor (installed) | Reference `.yyp` projects |

Each workshop page links its code-to-result tool at the top (beside the demo)
and in step 1. The step text says "open your code in [tool]" not "click Run in
the canvas".

### Canvas page disposition

The 60+ `*-canvas.html` pages in `CANVAS_GUIDE_MAP` become one of:

- **Redirect** to the workshop page (most cases). A `<meta refresh>` and a
  visible link. The canvas URL stays indexed briefly, then the redirect
  settles.
- **Retired** if no external links point to it (check `validate-links.js` and
  Search Console). Remove from sitemap and add `noindex`.

Do not keep canvas pages as a parallel experience. One page per workshop.

### Resolution of related cards

**A3204 (engine transpilers):** stays parked. The transpilers
(`transpileGDScript`, `cwLuaFix`, etc.) are removed with the preview iframe.
True code execution per engine (a real Lua VM, a GDScript parser) is a future
project unrelated to the workshop page standard. A3204 can be closed or kept
parked as a someday/maybe.

**A3394 (Roblox canvas alignment):** resolved by retirement. The 12 Roblox
canvas pages become redirects to their workshop pages. The drift between
canvas steps and page steps is eliminated by removing the canvas steps. No
alignment pass is needed; A3394 can be closed.

### Refactor plan (A3829)

`workshop-canvas-engine.js` (3,833 lines) is split into two modules:

1. **`workshop-steps.js`** - the lesson widgets, progress, XP, hints, review,
   engine parity, passport, step images. Everything in the "What stays" table.
   Loads on every workshop page.
2. **`workshop-canvas-legacy.js`** - the preview iframe, transpilers, download,
   stage tools, debug panel, preview capture. Everything in the "What goes"
   table. Loaded only by pages that have not yet been migrated, behind a
   `CW_CONFIG.canvas: true` flag.

The split is a refactor with no behaviour change. Pages load one or both
scripts depending on migration status. Once all three waves (A3830-A3832) are
done, `workshop-canvas-legacy.js` is deleted.

### Migration waves

| Wave | Card | Pages | Engine families |
|---|---|---|---|
| 1 | A3830 | 7 | Java |
| 2 | A3831 | 24 | C++, Defold, GDevelop, JavaScript |
| 3 | A3832 | 23 | Python, PICO-8, Scratch, GML |
| 4 | A3833 | 25 | Godot, Roblox, my-first-* hubs, Night Watch |

A3835 closes the epic: it retires the stale preview-era tests, trims
`tests/workshop-page-standard.js` CASES to the legacy four-block shell, and
adds `tests/workshop-no-preview-canvas.js` as the standing guard.

Each wave: remove `.cw-layout` / `#canvasPanel` / `CW_CONFIG.templates`,
leave `workshop-canvas-engine.js` loaded on dynamic pages (it still renders
`cw-step` from `CW_CONFIG.steps` with `canvas:false`), surface the matching
`workshops/demos/<slug>.html` demo via a top-level `ws-play-first` block,
and keep every interactive step gating + saving progress.

### Machine checks (post-A3835)

The post-canvas standard is enforced by three tests that run on every live
workshop page:

- `tests/workshop-no-preview-canvas.js` (A3835) fails if any live
  `workshops/*.html` still renders `.cw-layout`, `#canvasPanel`, `#gameFrame`,
  `#canvasHint` or the `.cw-btn-dl` download button, and fails if a page's
  `data-workshop-total` disagrees with its `0 / N steps` progress label.
- `tests/workshop-post-canvas-suite.js` (A3831/A3832/A3833) is the shared
  runner behind every C++, Defold, GML, PICO-8, Python, Scratch, GDevelop,
  JavaScript, Godot and Night Watch `*-workshop-http.js` wrapper. At 1440 and
  390 it checks step cards render (>= 6 `.cw-step` or `.step-card`), no
  gameFrame / canvasPanel / cw-layout / canvasHint, the Play-finished-game
  CTA points at `demos/<slug>`, the progress counter matches the step total,
  no em / en dashes, and no horizontal overflow.
- `tests/workshop-page-standard.js` keeps the four-block contract on the
  legacy workshop shell (17 pages). The modern gs-page workshops live on the
  gold-standard shell with its own stuck / next affordances and are guarded
  by the two tests above.

The retired canvas-era tests (`tests/canvas-checkstep-case.js` and the
`tests/canvas-workshops*.js` family) moved to `tests/archive/` after A3835.
They do not run from `npm test`.

## Anti-patterns

- A new one-off panel per page. Use the shared classes.
- Recovery text that says "read the error" without saying where to look.
- An extension that is just "add a feature". Name the feature and the test.
- A next step that is a list of ten unrelated links.
- Editing a page owned by another open card.
- Redefining the standard in a second document. Change this file instead.
- Keeping a preview canvas "just in case". The demo page is the preview.
- Adding a new transpiler. Use the real engine tool instead.
