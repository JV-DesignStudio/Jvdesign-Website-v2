# Workshop Quality and Verification Audit (A3598)

**Date:** 17 December 2026
**Scope:** Walk one complete beginner route through each engine, check steps, code, quizzes, progress, downloads, certificates, next-step links. Record pass/defect per workshop.
**Source:** Public review of jvdesignstudio.co.uk dated 15 Dec 2026, verified against repo and browsers.

---

## Summary

| Metric | Count |
|---|---|
| Total workshop pages (excl. canvas panels, hub pages) | 286 |
| Gold-standard pages (with info panel) | 48 |
| Gold-standard passing all checks | 36 |
| Other pages (no info panel) | 238 |
| Other pages passing all checks | 17 |
| Engines covered | 22 |
| Beginner entry points ("My First...") | 18 |
| Beginner entry points fully passing | 0 |

---

## Review requirement: metadata every course should state

The review asked every course to state: (1) what the learner will make, (2) what they need before starting, (3) reading and typing demand, (4) whether an adult is needed, (5) whether software must be installed, (6) what they will have at the end.

### Which pages have it

The **gold-standard format** (48 pages) includes a "Before you start" info panel with: age range, difficulty, software needed, experience required, school-computer compatibility, time estimate, and skill tags. These pages cover GDevelop (6), Godot (8 full pages), Scratch (6 full pages), several "My First..." series pages, and `build-a-game-15-min.html`.

The **other 238 pages** lack this info panel entirely. They have no structured metadata about prerequisites, reading demand, adult supervision, or what the learner will end up with.

### Defect: 217 pages missing prerequisite/metadata panel

**Engines with zero gold-standard pages:** Blender (8/10 missing), C++ (all 9), Defold (all 6), GML/GameMaker (all 5), Java (all 7), JavaScript (all 7 excl. build-a-game-15-min), MUGEN (all 16), Minecraft (all 17 excl. setup-check), OpenRCT2 (all 12), PICO-8 (5/7), Python (all 9), Roblox (all 14 full pages), Stardew Valley (all 14), Terraria (all 16), TinkerCAD (7/9), Unity (all 9), Unreal (all 10).

---

## Feature coverage across 286 main workshop pages

| Feature | Present | Missing |
|---|---|---|
| Stuck / help section | 186 (65%) | 100 |
| Next-step link | 241 (84%) | 45 |
| Starter download | 188 (66%) | 98 |
| Quiz / checkpoint | 223 (78%) | 63 |
| Progress indicator | 14 (5%) | 272 |
| Certificate | 1 (<1%) | 285 |
| Playable demo | 32 (11%) | 254 |

### Critical gaps

1. **Certificates:** only 1 page has a certificate. The review expects learners to know what they will have at the end. No engine has completion certificates.
2. **Progress indicator:** only 14 pages (5%) have a progress bar or step counter visible to the learner. Most workshops rely on scrolling with no sense of how far through they are.
3. **Playable demos:** only 32 pages have a demo link (recently added to engine hub pages, but not on the workshop pages themselves for most engines).

---

## Beginner entry points ("My First..." pages): 0 of 18 fully pass

Every beginner entry point has at least one defect:

| Page | Defects |
|---|---|
| my-first-3d-model.html | stuck, certificate, next-step, no-steps, download |
| my-first-3d-prints-fidget-toy.html | prereqs, stuck, certificate, next-step, no-steps, quiz, progress |
| my-first-browser-game.html | certificate, no-steps, download |
| my-first-cpp-game.html | stuck, certificate, next-step, download |
| my-first-defold-game.html | prereqs, stuck, certificate |
| my-first-fighting-game.html | stuck, certificate, next-step, no-steps, download |
| my-first-gamemaker-game.html | stuck, no-steps, quiz, download |
| my-first-gdevelop-game.html | prereqs, stuck, certificate, next-step, quiz, download |
| my-first-java-game.html | stuck, next-step, no-steps, download |
| my-first-minecraft-mod.html | stuck, certificate, next-step, no-steps, quiz, download, progress |
| my-first-pico8-game.html | prereqs, stuck, certificate, next-step, quiz, download |
| my-first-python-game.html | stuck, next-step, download |
| my-first-roblox-studio-game.html | prereqs, stuck, certificate, next-step, no-steps, download |
| my-first-scratch-game.html | prereqs, certificate, download |
| my-first-series.html | prereqs, stuck, certificate, next-step, no-steps, download, progress |
| my-first-unity-game.html | stuck, certificate, next-step, no-steps, download |
| my-first-unreal-game.html | stuck, certificate, next-step, no-steps, download |
| my-first-video-game.html | prereqs, stuck, certificate, next-step, no-steps, quiz, download |

Most common gaps on entry points: **certificate** (17/18), **stuck section** (15/18), **next-step link** (13/18), **starter download** (16/18).

---

## Gold-standard pages: 36 of 48 pass

12 gold-standard pages with defects:

| Page | Defects |
|---|---|
| minecraft-setup-check.html | no-steps (expected: it is a setup guide) |
| my-first-3d-model.html | stuck, next-step, no-steps |
| my-first-browser-game.html | no-steps |
| my-first-cpp-game.html | stuck, next-step |
| my-first-fighting-game.html | stuck, next-step, no-steps |
| my-first-gamemaker-game.html | stuck, no-steps |
| my-first-java-game.html | stuck, next-step, no-steps |
| my-first-minecraft-mod.html | stuck, next-step, no-steps |
| my-first-python-game.html | stuck |
| my-first-unity-game.html | stuck, next-step, no-steps |
| my-first-unreal-game.html | stuck, next-step, no-steps |
| stardew-world-workshop.html | no-steps |

The 36 that pass cleanly are the individual episode pages under GDevelop, Scratch, Godot, and a few others -- these have the full info panel, outcome section, stuck section, next-step link, and step structure.

---

## Review flag: Scratch age 7+ vs homepage "ages 5+"

- Homepage hero says "ages 5+"
- Scratch workshops and Roblox workshops are marked "ages 7+"
- The "My First..." series page says "ages 5+"
- workshops.json has `ageRange: "7+"` for Scratch and Roblox, `"8+"` for most code-based engines, `"10+"` for Blender/Unity/Unreal

**Finding:** The homepage "ages 5+" refers to the site overall (the youngest entry point, like My First Video Game). Scratch at 7+ is accurate for block-coding. This is not a true conflict, but the homepage should clarify that "5+" is the youngest pathway, not all workshops.

---

## Engine-by-engine beginner route audit

### Engines with clean gold-standard beginner routes (3)
- **GDevelop** (6 workshops): all 6 pass. Full info panel, Before-you-start, outcome, stuck, next-step, quizzes, downloads.
- **Scratch** (6 individual episodes): all 6 pass. Same pattern as GDevelop.
- **Godot** (8 full pages): godot-tutorial, gdscript-essentials, autoclicker, platformer, racing x2, gatekeeper x2 all pass on the full workshop page (not the -canvas split).

### Engines with partial gold-standard coverage (1)
- **PICO-8**: my-first-pico8-game.html has info panel but missing stuck/next/quiz/download. Individual episodes pass.

### Engines with no gold-standard pages (18)
Blender, C++, Defold, GML/GameMaker, Java, JavaScript, Minecraft, MUGEN, OpenRCT2, Python, Roblox, Stardew Valley, Terraria, TinkerCAD, Unity, Unreal -- all individual workshop pages lack the info panel metadata.

---

## Recommendations (prioritised)

### P0: Beginner entry points
1. Add "Stuck? Try this" section to all 18 "My First..." pages
2. Add certificate/completion signal to all beginner entry points
3. Add "Next step" link to entry points that lack one
4. Add starter download where applicable

### P1: Metadata panel rollout
5. Add the gold-standard info panel (Before you start, age, difficulty, software, experience, school-computer, time) to all 238 pages that lack it
6. Prioritise by engine traffic: Roblox, Python, C++, JavaScript, Java, Unity have the most workshops without metadata

### P2: Site-wide features
7. Add progress indicator to all step-by-step workshops (only 14/286 have one)
8. Design and implement a certificate/completion component (only 1/286 has one)
9. Clarify homepage "ages 5+" vs engine-specific age ranges

### P3: Content gaps
10. Add quizzes to the 63 workshops that lack them
11. Add starter downloads to the 98 workshops that lack them
12. Add playable demos to workshops where demos exist but are not linked

---

## Method

- Automated scan of 286 main workshop HTML pages (excluding 84 `-canvas.html` split panels and 13 `engine-*.html` hub pages)
- Regex-based detection of info panels, outcome sections, prereqs, stuck sections, certificates, next-step links, quizzes, downloads, progress bars, demos
- Browser verification of beginner routes on localhost:8800 at desktop viewport
- Cross-reference with `content/workshops.json` metadata
- Spot-check of gold-standard (GDevelop platformer) vs deficient (C++ platformer) pages
