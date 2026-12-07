# OpenCode Workshop Improvement Prompts

> Paste each prompt into OpenCode one at a time. Work from the website repo
> (`F:\Website\Jvdesign-Website-v2`). The Godot workshops are already done
> (committed in `097adaea`) - use them as the reference pattern.

---

## Already written (previous batch)

1. **Unity** - CTA consolidation + Unity Studio links
2. **Unreal** - CTA consolidation + Unreal Studio links
3. **Minecraft** - setup-check flow + starter-files integration
4. **Consistency pass** - cross-engine audit

---

## Prompt 5 - Python (has Python Studio)

```
TASK: Improve Python workshop CTA flow - consolidate duplicate call-to-action
blocks, same pattern as the Godot workshops (committed 097adaea).

CONTEXT:
- Python has its own browser-based studio: `workshops/python-studio.html`
- Python workshops: glob `workshops/python-*.html` (8 workshops + canvas pages)
- Engine hub: `workshops/engine-python.html`
- Canvas pages (`*-canvas.html`) are playable demos
- The Godot pattern: ONE "Two ways to follow along" card near the top (play
  canvas + open studio), ONE "Now build your own version" CTA at the bottom
  pointing to the studio. Remove any duplicate callout/tip blocks.
- Read the Godot tutorial (`workshops/godot_tutorial.html`) lines 1-80 for
  the reference HTML pattern.

RULES:
- School-Computer Rule: no install, no admin, no account required
- Do NOT touch content/lesson text - only restructure CTA blocks
- Keep download links as small secondary text where zip files exist
- Each workshop's canvas page (if it has one) gets the "Play the finished
  game" button; the studio gets the "Build in the Python editor" button
- Bottom CTA should say "Now build your own version" linking to the studio
- On `engine-python.html`, simplify the getting-started steps to a clear
  2-path layout: browser studio vs desktop install

Commit with: "Consolidate Python workshop CTAs to two-path pattern"
```

---

## Prompt 6 - Scratch (has Scratch Studio)

```
TASK: Improve Scratch workshop CTA flow - consolidate duplicate call-to-action
blocks using the same two-path pattern as Godot (097adaea).

CONTEXT:
- Scratch has a browser studio: `workshops/scratch-studio.html`
- Scratch workshops: glob `workshops/scratch-*.html` (7 workshops + canvas pages)
- Engine hub: `workshops/engine-scratch.html`
- Canvas pages are playable demos of the finished project
- Reference pattern: read `workshops/godot_tutorial.html` lines 1-80

APPROACH:
- Top CTA: "Two ways to follow along" - Play canvas demo + Open Scratch Studio
- Bottom CTA: "Now build your own version" → Scratch Studio link
- Remove duplicate callout/tip blocks between top and lesson content
- On `engine-scratch.html`, simplify getting-started to 2-path layout
- Keep any download links as small secondary text

RULES:
- School-Computer Rule applies
- Do NOT edit lesson content, only CTA structure
- Scratch is aimed at younger learners - keep language simple and encouraging

Commit with: "Consolidate Scratch workshop CTAs to two-path pattern"
```

---

## Prompt 7 - PICO-8 (has PICO-8 Studio)

```
TASK: Improve PICO-8 workshop CTA flow - consolidate duplicate CTAs using the
two-path pattern from Godot (097adaea).

CONTEXT:
- PICO-8 has a browser studio: `workshops/pico8-studio.html`
- PICO-8 workshops: glob `workshops/pico8-*.html` (7 workshops + canvas pages)
- Engine hub: `workshops/engine-pico-8.html`
- Canvas pages are playable demos
- Reference: `workshops/godot_tutorial.html` lines 1-80

APPROACH:
- Top CTA: "Two ways to follow along" - Play canvas + Open PICO-8 Studio
- Bottom CTA: "Now build your own version" → PICO-8 Studio
- Remove duplicate callout blocks
- On `engine-pico-8.html`, simplify to 2-path: browser studio vs desktop
- PICO-8 is a fantasy console - keep the retro/pixel vibe in CTA copy

RULES:
- School-Computer Rule applies
- Only restructure CTAs, do not edit lesson text

Commit with: "Consolidate PICO-8 workshop CTAs to two-path pattern"
```

---

## Prompt 8 - Roblox (canvas pages, no studio)

```
TASK: Improve Roblox workshop CTA flow. Roblox has canvas demo pages but no
browser studio (Roblox Studio requires a desktop install).

CONTEXT:
- Roblox workshops: glob `workshops/roblox-*.html` (13 workshops + canvas pages)
- Engine hub: `workshops/engine-roblox.html`
- Also: `workshops/roblox-creator-journey.html`, `workshops/roblox-cheatsheet.html`
- Canvas pages are playable HTML5 demos of the finished project
- Roblox Studio is a free desktop app (needs install + account)
- Reference: Godot pattern in `workshops/godot_tutorial.html` lines 1-80

APPROACH:
- Since there is no browser studio, the two paths are:
  1. "Play the finished version" → canvas page (browser, instant)
  2. "Build it in Roblox Studio" → link to roblox.com/create with setup note
- Top CTA: "Two ways to follow along" with both paths
- Bottom CTA: "Ready to remix?" or "Now make it your own" → Roblox Studio
  download/setup link
- Remove any duplicate callout/tip blocks
- On `engine-roblox.html`, make the setup path clear: what to install, where
  to start, then link to first workshop
- Note: Roblox requires an account - acknowledge this honestly but keep tone
  encouraging ("free to create")

RULES:
- School-Computer Rule: canvas demos work anywhere; acknowledge Studio needs
  install but position it as the "next step" not a barrier
- Do NOT edit lesson content
- Keep creator-journey and cheatsheet pages untouched

Commit with: "Consolidate Roblox workshop CTAs to two-path pattern"
```

---

## Prompt 9 - JavaScript (canvas pages, workshops)

```
TASK: Improve JavaScript workshop CTA flow. JS workshops have canvas demo
pages but no dedicated studio.

CONTEXT:
- JS workshops: glob `workshops/js-*.html` (7 workshops + 5 canvas pages)
- Engine hub: `workshops/engine-javascript.html`
- Cheatsheet: `workshops/js-cheatsheet.html`
- Canvas pages are playable browser demos of each finished game
- No browser studio - JS runs natively in any browser dev tools

APPROACH:
- Two paths: "Play the finished game" (canvas) + "Build it yourself" (the
  workshop walks through code in any text editor / browser console)
- Top CTA: "Two ways to follow along" - canvas demo + "open your browser's
  developer tools" (Ctrl+F12 / Cmd+Option+J)
- Bottom CTA: "Now experiment" → link back to canvas with encouragement to
  view source / remix
- Remove duplicate callout blocks
- On `engine-javascript.html`, position JS as the "already installed"
  engine - every browser has it, no setup needed

RULES:
- School-Computer Rule: JS is the ultimate zero-install engine - lean into it
- Do NOT edit lesson content
- Keep cheatsheet untouched

Commit with: "Consolidate JavaScript workshop CTAs to two-path pattern"
```

---

## Prompt 10 - Java (canvas pages, no studio)

```
TASK: Improve Java workshop CTA flow. Java workshops have canvas demo pages
but no browser studio.

CONTEXT:
- Java workshops: glob `workshops/java-*.html` (7 workshops + canvas pages)
- Engine hub: `workshops/engine-java.html`
- Canvas pages are playable HTML5 demos
- Java needs JDK installed to code (or an online IDE like replit)

APPROACH:
- Two paths: "Play the finished game" (canvas) + "Code along" (workshop text
  with an online IDE suggestion or local JDK)
- Top CTA: "Two ways to follow along" - canvas + coding setup
- Bottom CTA: "Now build your own version" → suggest remixing
- Remove duplicate callout blocks
- On `engine-java.html`, provide a clear setup path: recommend a free online
  IDE for school computers, JDK install for home

RULES:
- School-Computer Rule: canvas demos work everywhere; coding path should
  suggest a browser-based option first (no install)
- Do NOT edit lesson content

Commit with: "Consolidate Java workshop CTAs to two-path pattern"
```

---

## Prompt 11 - C++ (canvas pages, no studio)

```
TASK: Improve C++ workshop CTA flow. C++ workshops have canvas demo pages
but no browser studio.

CONTEXT:
- C++ workshops: glob `workshops/cpp-*.html` (9 workshops + canvas pages)
- Engine hub: `workshops/engine-cpp.html`
- Also: `workshops/cpp-cheatsheet.html`, `workshops/cpp-tower-defence-builder.html`
- Canvas pages are playable HTML5 demos

APPROACH:
- Two paths: "Play the finished game" (canvas) + "Code along" with online
  compiler suggestion (e.g. compiler-explorer or similar)
- Top CTA: "Two ways to follow along"
- Bottom CTA: "Now build your own version"
- Remove duplicate callouts
- On `engine-cpp.html`, make setup clear: browser-based compiler for school
  computers, local IDE for home

RULES:
- School-Computer Rule: canvas demos work everywhere; coding setup should
  suggest browser-based option first
- Do NOT edit lesson content
- Keep cheatsheet and tower-defence-builder untouched

Commit with: "Consolidate C++ workshop CTAs to two-path pattern"
```

---

## Prompt 12 - GDevelop (canvas pages, no studio)

```
TASK: Improve GDevelop workshop CTA flow. GDevelop workshops have canvas
demo pages but no dedicated studio page.

CONTEXT:
- GDevelop workshops: glob `workshops/gdevelop-*.html` (7 workshops + canvas)
- Engine hub: `workshops/engine-gdevelop.html`
- Canvas pages are playable demos
- GDevelop has a free browser-based editor at editor.gdevelop.io

APPROACH:
- Two paths: "Play the finished game" (canvas) + "Build in GDevelop" (link
  to the official free browser editor)
- Top CTA: "Two ways to follow along"
- Bottom CTA: "Now build your own version" → GDevelop browser editor
- Remove duplicate callouts
- On `engine-gdevelop.html`, highlight that GDevelop runs in the browser
  with no install - perfect for school computers

RULES:
- School-Computer Rule: GDevelop's browser editor is a great fit - emphasise
  this
- Do NOT edit lesson content

Commit with: "Consolidate GDevelop workshop CTAs to two-path pattern"
```

---

## Prompt 13 - Defold (canvas pages, no studio)

```
TASK: Improve Defold workshop CTA flow. Defold workshops have canvas demo
pages but no dedicated studio page.

CONTEXT:
- Defold workshops: glob `workshops/defold-*.html` (7 workshops + canvas)
- Engine hub: `workshops/engine-defold.html`
- Canvas pages are playable demos
- Defold editor is a free desktop download

APPROACH:
- Two paths: "Play the finished game" (canvas) + "Build in Defold" (link to
  defold.com download)
- Top CTA: "Two ways to follow along"
- Bottom CTA: "Now build your own version" → Defold download
- Remove duplicate callouts
- On `engine-defold.html`, clear setup: download link + first workshop

RULES:
- School-Computer Rule: canvas demos work anywhere; Defold editor needs
  install - position as "next step at home"
- Do NOT edit lesson content

Commit with: "Consolidate Defold workshop CTAs to two-path pattern"
```

---

## Prompt 14 - GML / GameMaker (canvas pages, no studio)

```
TASK: Improve GML/GameMaker workshop CTA flow. Workshops have canvas demo
pages but no browser studio.

CONTEXT:
- GML workshops: glob `workshops/gml-*.html` (5 workshops + canvas pages)
- Engine hub: `workshops/engine-gml-gamemaker.html`
- Also: `workshops/gml-cheatsheet.html`
- Canvas pages are playable demos
- GameMaker has a free tier (desktop install required)

APPROACH:
- Two paths: "Play the finished game" (canvas) + "Build in GameMaker"
- Top CTA: "Two ways to follow along"
- Bottom CTA: "Now build your own version" → GameMaker download
- Remove duplicate callouts
- On `engine-gml-gamemaker.html`, setup: free download + first workshop

RULES:
- School-Computer Rule: canvas works anywhere; GameMaker needs install
- Do NOT edit lesson content
- Keep cheatsheet untouched

Commit with: "Consolidate GML/GameMaker workshop CTAs to two-path pattern"
```

---

## Prompt 15 - Minecraft (modding series, setup-check)

> (Already in previous batch - included here for completeness)

---

## Prompt 16 - MUGEN (text/modding series, no demos)

```
TASK: Improve MUGEN workshop flow. MUGEN workshops are a text-based modding
series with no canvas demos or browser studio.

CONTEXT:
- MUGEN workshops: glob `workshops/mugen-*.html` (11 workshops: basics + 
  10-episode world series)
- Engine hub: `workshops/engine-mugen.html`
- Also: `workshops/mugen-cheatsheet.html`
- MUGEN is a free fighting game engine (desktop download)
- No canvas pages, no browser studio

APPROACH:
- Since there are no playable demos, the CTA pattern is simpler:
  1. Top: "What you will need" - MUGEN download link + any starter files
  2. Bottom: "Keep building" → next workshop in the series
- Add clear episode navigation between parts (Prev / Next links)
- On `engine-mugen.html`, make setup crystal clear: where to download,
  what to extract, how to verify it works
- Ensure each workshop links clearly to the next episode
- Add a "What you will make" preview image/description at the top of each
  workshop if not already present

RULES:
- MUGEN requires desktop install - be upfront about this
- Do NOT edit lesson content
- Keep cheatsheet untouched
- Series navigation (prev/next) is the key UX improvement here

Commit with: "Improve MUGEN workshop navigation and setup flow"
```

---

## Prompt 17 - Stardew Valley (12-episode modding series)

```
TASK: Improve Stardew Valley workshop flow. This is a 12-episode modding
series with no canvas demos.

CONTEXT:
- Stardew workshops: glob `workshops/stardew-*.html` (13 pages: 12 episodes
  + possible extras)
- Engine hub: `workshops/engine-stardew-valley.html`
- Also: `workshops/stardew-cheatsheet.html`
- Stardew Valley modding uses SMAPI (free mod loader)
- No canvas pages, no browser studio

APPROACH:
- Top CTA: "What you will need" - Stardew Valley (paid game), SMAPI download
- Bottom CTA: "Next episode" → series navigation
- Ensure clear Prev / Next episode links on every workshop page
- On `engine-stardew-valley.html`, honest setup: requires owning the game
  + installing SMAPI; link to both
- Add episode progress indicator if not present (Episode 3 of 12)

RULES:
- Stardew Valley is a paid game - state this honestly
- Do NOT edit lesson content
- Keep cheatsheet untouched
- Focus on series navigation and clear setup instructions

Commit with: "Improve Stardew Valley workshop navigation and setup flow"
```

---

## Prompt 18 - Terraria (12-episode modding series)

```
TASK: Improve Terraria workshop flow. This is a 12-episode modding series
with no canvas demos.

CONTEXT:
- Terraria workshops: glob `workshops/terraria-*.html` (13 pages: 12 episodes
  + possible extras)
- Engine hub: `workshops/engine-terraria.html`
- Also: `workshops/terraria-cheatsheet.html`
- Terraria modding uses tModLoader (free on Steam)
- No canvas pages, no browser studio

APPROACH:
- Top CTA: "What you will need" - Terraria (paid game) + tModLoader (free)
- Bottom CTA: "Next episode" → series navigation
- Clear Prev / Next episode links on every page
- On `engine-terraria.html`, honest setup: game + tModLoader
- Episode progress indicator (Episode N of 12)

RULES:
- Terraria is a paid game - state honestly
- Do NOT edit lesson content
- Keep cheatsheet untouched
- Focus on navigation and setup clarity

Commit with: "Improve Terraria workshop navigation and setup flow"
```

---

## Prompt 19 - Blender (workshop series, no demos)

```
TASK: Improve Blender workshop flow. Blender workshops teach 3D modelling
with no canvas demos.

CONTEXT:
- Blender workshops: glob `workshops/blender-*.html` (10 workshops)
- Engine hub: `workshops/engine-blender.html`
- Also: `workshops/blender-cheatsheet.html`
- Blender is free and open source (desktop download)
- No canvas pages, no browser studio

APPROACH:
- Top CTA: "What you will need" - Blender download (free, works on most PCs)
- Bottom CTA: "Next workshop" or "Keep creating" → next in sequence
- Clear navigation between workshops
- On `engine-blender.html`, setup: download link, minimum specs (Blender
  runs on modest hardware), link to first workshop
- Consider adding a "What you will make" preview at top of each workshop

RULES:
- Blender is free but needs a decent GPU - mention minimum specs honestly
- Do NOT edit lesson content
- Keep cheatsheet untouched

Commit with: "Improve Blender workshop navigation and setup flow"
```

---

## Prompt 20 - Tinkercad (episode series)

```
TASK: Improve Tinkercad workshop flow. Tinkercad workshops are a series
teaching 3D design in the browser.

CONTEXT:
- Tinkercad workshops: glob `workshops/tinkercad-*.html` (8 episodes)
- Engine hub: `workshops/engine-tinkercad.html`
- Also: `workshops/tinkercad-cheatsheet.html`
- Tinkercad is FREE and runs entirely in the browser (tinkercad.com)
- Requires an Autodesk account (free)
- No canvas pages on our site - but Tinkercad itself IS browser-based

APPROACH:
- Top CTA: "Open Tinkercad" → link to tinkercad.com (runs in browser!)
- Bottom CTA: "Next episode" → series navigation
- Clear Prev / Next episode links
- On `engine-tinkercad.html`, highlight that Tinkercad is browser-based
  and free - perfect for school computers (just needs an account)
- Episode progress indicator

RULES:
- School-Computer Rule: Tinkercad is browser-native - celebrate this!
- Note: requires free Autodesk account - mention honestly
- Do NOT edit lesson content
- Keep cheatsheet untouched

Commit with: "Improve Tinkercad workshop navigation and setup flow"
```

---

## Prompt 21 - OpenRCT2 (8-episode world series)

```
TASK: Improve OpenRCT2 workshop flow. This is an 8-episode world-building
series plus a modding builder.

CONTEXT:
- OpenRCT2 workshops: glob `workshops/openrct2-*.html` (9 workshops: 
  8-episode series + modding-builder)
- Engine hub: `workshops/engine-openrct2.html`
- Also: `workshops/openrct2-cheatsheet.html`, 
  `workshops/openrct2-modding-builder.html`
- OpenRCT2 is free but requires original RollerCoaster Tycoon 2 game files
- No canvas pages, no browser studio

APPROACH:
- Top CTA: "What you will need" - OpenRCT2 download + RCT2 game files
- Bottom CTA: "Next episode" → series navigation
- Clear Prev / Next links on every episode
- On `engine-openrct2.html`, setup: where to get OpenRCT2, where to get
  RCT2 files (GOG/Steam), how to point OpenRCT2 at them
- Modding builder page: ensure it links clearly from the hub

RULES:
- Requires paid base game files - state honestly
- Do NOT edit lesson content
- Keep cheatsheet and modding-builder untouched structurally

Commit with: "Improve OpenRCT2 workshop navigation and setup flow"
```

---

## Prompt 22 - General hub page

```
TASK: Review and improve the General engine hub page.

CONTEXT:
- Hub page: `workshops/engine-general.html`
- This is a catch-all hub - no workshops of its own
- Should serve as a good landing page that routes learners to the right
  engine for them

APPROACH:
- Read the current page and assess: does it clearly help a learner pick
  their first engine?
- Ensure it links to all 20 other engine hubs
- Consider adding a simple decision helper: "What do you want to make?"
  → game type → recommended engine
- Make sure the page works well on school computers (no heavy JS needed)

RULES:
- Do NOT create new workshop content
- Only improve navigation and routing to other engines
- Keep it simple and welcoming for first-time visitors

Commit with: "Improve general engine hub page navigation"
```

---

## Prompt 23 - Final consistency pass (ALL engines)

```
TASK: Cross-engine consistency audit across all 21 engine hubs.

CONTEXT:
- All engine hubs: glob `workshops/engine-*.html` (21 files)
- Godot was done first (097adaea) and is the reference standard
- Previous prompts have updated individual engines

CHECKS:
1. Every engine hub has a clear "getting started" section
2. CTA button classes are consistent (`glc-btn`, `ef-btn`, or whatever
   pattern each engine already uses - do not mix)
3. Every workshop page with a canvas demo links to it in the top CTA
4. Every workshop page in a series has Prev/Next navigation
5. No duplicate callout/tip blocks on any page
6. All links work: run `npm run validate:links` and fix any breakage
7. Download links use the `download` attribute where appropriate
8. School-Computer Rule is respected: browser-first options are always
   presented before desktop install options

OUTPUT:
- Fix any inconsistencies found
- Run `npm run validate:links` at the end
- List any issues that need manual review (broken external links, missing
  assets, etc.)

Commit with: "Cross-engine workshop consistency pass"
```
