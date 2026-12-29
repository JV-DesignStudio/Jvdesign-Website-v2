// devlog-data.js , single source of truth for all dev log posts
// Edit this file to add, update, or remove posts.
// Both devlog.html and newsletter.html load this automatically.
// Public posts only: hand-written for learners and parents. Never publish ticket titles or evidence text.
// Internal/auto-generated entries are kept in the private archive, not here.

const POSTS = [
    {
        id: 745,
        date: '29 December 2026',
        tag: 'workshops',
        emoji: '🛠️',
        title: 'Workshop catalogue overhaul: new tracks, clearer cards and a Godot Fix-It arc',
        excerpt: 'Every workshop now shows who it suits, what you need and how long it takes, and there are two new tracks: Design, Print and Play Your First Card Game, and Pip\'s Cozy Cove in Godot and JavaScript.',
        image: '/assets/devlog/745-workshops-tabletop-card-game-track.webp',
        content: 'The workshop pages and tools are now sorted into Workshops, Tools and Guides, so you can pick the right next step faster. Every workshop card shows the reading demand, typing needs, grown-up help and whether it runs on a Chromebook or needs a desktop install, plus five clear stages with Pip, Lumo, Ember, Echo and Stardust. Two brand new tracks have arrived: Design, Print and Play Your First Card Game, with a printable card pack, and Pip\'s Cozy Cove, a cosy mini-game series in Godot 4 and JavaScript covering fishing, inventory, a day and night cycle and particle polish. TinkerCAD fans can follow the new TinkerCAD to Bambu Studio track for three models that are ready to slice, and the Godot Fix-It arc lets you break and repair real GDScript bugs in the browser.'
    },

    {
        id: 744,
        date: '18 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Crestfall Royale (Stormcrest): rename, menu/HUD overhaul, character customisation, models, grenades, ammo, healing and bag',
        excerpt: 'The game is now Crestfall Royale, with a calmer menu, a cleaner bag and HUD, more character and crosshair options, better models, a warmer island look and stronger grenades.',
        image: '/assets/devlog/2026-12-18-workshops-stormcrest-royale-game-html.webp',
        content: 'Crestfall Royale now has compact control badges, clearer damage direction and vignette, weapon chips, NEW cosmetic pulses, mantle and ledge grab, grenade arc preview and cooking, f'
    },

    {
        id: 742,
        date: '17 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Stormcrest Royale: visuals pass - HUD, compass, minimap, map, zoom, attachments and world polish',
        excerpt: 'Stormcrest Royale looks sharper with taller pines, grounded landmark signs, a clearer HUD, compass and map, proper aiming for every weapon, and a laser beam you can actually see.',
        image: '/assets/devlog/2026-12-17-workshops-demos-stormcrest-royale-index-html.webp',
        content: 'The Stormcrest Royale menus are cleaner and clearer, your ranger name and outfit now travel with you into online rooms, and a host can open a 32-player group room with one copy'
    },

    {
        id: 741,
        date: '17 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Stormcrest Royale: online sync, touch bag, guided onboarding, content and release pass',
        excerpt: 'Stormcrest Royale version 1.1.0 adds synced grenades and dropped gear online, a touch bag button, a five-step first-match guide, new music and effects, two new modifiers and a stan',
        image: '/assets/devlog/2026-12-17-pages-workshop-html.webp',
        content: 'Stormcrest Royale version 1.1.0 adds synced grenades and dropped gear online, a touch bag button, a five-step first-match guide, new music and effects, two new modifiers and a stan'
    },

    {
        id: 740,
        date: '17 December 2026',
        tag: 'workshops',
        emoji: '??',
        title: 'Stormcrest Royale: weapon tiers, website P2P lobby and a faster island',
        excerpt: 'Stormcrest Royale now has meaningful weapon tiers, recoil and headshot rewards, a website-only invite-link lobby for up to four players, and a faster rendering pass. Lumo also split the giant advance page into five focused guides.',
        image: '/assets/devlog/2026-12-17-workshops-stormcrest-royale-workshop-html.webp',
        content: 'Stormcrest Royale got a big play and learn update. Every weapon now drops in five tiers with real perks: higher tiers hit harder, hold more rounds, kick less, reload faster and reward headshots more, up to 2.7x at Legendary. Rivals pick up better guns and higher-tier upgrades, headshots stagger them and show HEADSHOT! in the kill feed, and hipfire recoil and bloom now climb while aiming steadies the gun. The classroom lobby works on the website alone: Create Room makes an invite link, opening it auto-joins a student and makes a reply link, and up to four browsers can play together with shared shots, PvP hits and a quick respawn. The island is also faster, with static world meshes batched into two draw calls, merged rival and loot models, and lighter default performance settings. Lumo turned the long advance page into five focused guides: inside the code, gameplay and accessibility, world and rivals, online play and training, and Echo\'s debugging challenges.',
        links: [
            { label: 'Play Stormcrest Royale', href: '/workshops/demos/stormcrest-royale/index.html' },
            { label: 'Open the workshop', href: '/workshops/stormcrest-royale-workshop.html' },
            { label: 'Read the advance guides', href: '/workshops/stormcrest-royale-advance.html' }
        ]
    },

    {
        id: 739,
        date: '15 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'V6 checklist: Every individual tool',
        excerpt: 'Every Create tool page is now accounted for in one audit list, including the older merged and moved tool links, so learners do not hit dead or confusing entries.',
        image: '/assets/devlog/2026-12-15-v6-audit-create.webp',
        content: 'Sprite Animator buttons now say exactly what they do for screen readers, and the Create hub and main studios were checked from 320px phones up to 1440px desktops with no sideways s'
    },

    {
        id: 738,
        date: '10 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Creative loop: extend cross-tool handoff beyond Pixel, Sprite and Arcade Maker',
        excerpt: 'Palette Studio, Game Design Studio and Story Editor now hand work to Arcade Game Maker alongside Pixel Studio and Audio Studio, through one shared studio handoff store.',
        image: '/assets/devlog/2026-12-10-2027-reset.webp',
        content: 'Palette Studio, Game Design Studio and Story Editor now hand work to Arcade Game Maker alongside Pixel Studio and Audio Studio, through one shared studio handoff store.'
    },

    {
        id: 737,
        date: '10 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Godot Gatekeeper Part 1: make the 2D guard canvas an optional warm-up, not the build',
        excerpt: 'Part 1 now leads with the ten real 3D build steps, and the 2D guard canvas is a clearly labelled optional warm-up below them, pointing the browser banner at the Godot Lab.',
        image: '/assets/devlog/2026-12-10-workshops-godot-gatekeeper-3d-part1-html.webp',
        content: 'Part 1 now leads with the ten real 3D build steps, and the 2D guard canvas is a clearly labelled optional warm-up below them, pointing the browser banner at the Godot Lab.'
    },

    {
        id: 736,
        date: '11 December 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'Terms and Privacy pages: visual overhaul to match current site',
        excerpt: 'the Terms and Privacy pages now match the rest of the studio and put the short version first.',
        image: '/assets/devlog/2026-12-11-pages-terms-of-service-html.webp',
        content: 'the Terms and Privacy pages now match the rest of the studio and put the short version first.'
    },

    {
        id: 735,
        date: '11 December 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'Per-app privacy pages: match the current site shell',
        excerpt: 'the app privacy pages now match the rest of the studio, with Echo and the short version first.',
        image: '/assets/devlog/2026-12-11-pages-arcade-privacy-html.webp',
        content: 'the app privacy pages now match the rest of the studio, with Echo and the short version first.'
    },

    {
        id: 734,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Audio Studio: keep music controls and helpers usable on a phone',
        excerpt: 'Audio Studio passes 35 of 36 tests, but sound-studio-widgets fails at 390x844 in music mode: the Quick music helpers bar (#kid-bar) wraps to 352px, pushing the transport (Play) to',
        image: '/assets/devlog/2026-12-14-tools-sound-studio-html.webp',
        content: 'On a phone the Audio Studio helpers bar now stays on one scrollable row, so the Play controls are visible straight away instead of sitting just below the screen. The Quick music helpers bar was 352px tall at 390 and pushed the transport to y=872, 28px past the fold. A max-width:560px rule keeps it on one row with internal horizontal scroll. Also made wait for a control to scroll into view before the hit test, removing a flake seen under load. keeps inline styles allowed by its CSP (style-src unsafe-inline).'
    },

    {
        id: 733,
        date: '7 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Sound Studio: stop tour overlap, keep patterns and song in autosave/exports, song MIDI, CI',
        excerpt: 'Sound Studio still lost work and had a shared tour over it.',
        image: '/assets/devlog/2026-12-07-tools-sound-studio-html.webp',
        content: 'Sound Studio now has loop start and end points, can send the song to a MIDI instrument, trims microphone silence from recordings, and keeps the page responsive while a long song renders. Open . Work is on worktree (branch agent/loop-sound). OfflineAudioContext is not exposed in a Worker, so the long-render fix yields between blocks instead of moving to a Worker; the audio render itself already runs off the main thread. --apply was run after the inline script change.'
    },

    {
        id: 732,
        date: '16 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Creative Tools: build one connected creator journey across all tools',
        excerpt: 'The Create page now has a clear My Stuff link in the popular shortcuts and four guided paths, with the 15-minute quest and search leading into the catalogue.',
        image: '/assets/devlog/2026-12-16-create.webp',
        content: 'The Create page now has a clear My Stuff link in the popular shortcuts and four guided paths, with the 15-minute quest and search leading into the catalogue.'
    },

    {
        id: 731,
        date: '15 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Stormcrest Royale: mobile hardening, accessibility and demo sync',
        excerpt: 'Stormcrest Royale now plays on phones and with a gamepad, with aim assist, accessibility settings, character previews and an unlockable Champion, plus a refreshed browser demo.',
        image: '/assets/devlog/2026-12-15-workshops-stormcrest-royale-workshop-html.webp',
        content: 'Stormcrest Royale now plays on phones and with a gamepad, with aim assist, accessibility settings, character previews and an unlockable Champion, plus a refreshed browser demo.'
    },

    {
        id: 728,
        date: '11 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Catalogue: refresh Tileset Builder card + search keywords',
        excerpt: 'The Create hub now describes the Tileset Builder properly, with autotile, Tiled and Godot exports, collision and projects.',
        image: '/assets/devlog/2026-12-11-pages-dev-tools-html.webp',
        content: 'The Create hub now describes the Tileset Builder properly, with autotile, Tiled and Godot exports, collision and projects.'
    },

    {
        id: 727,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Create hub: sync tool partials, reconcile counts, fix animate step',
        excerpt: 'The Create page now shows honest tool counts and sends learners to Pixel Studio to animate a character.',
        image: '/assets/devlog/2026-12-14-pages-dev-tools-html.webp',
        content: 'The Create page now shows honest tool counts and sends learners to Pixel Studio to animate a character.'
    },

    {
        id: 726,
        date: '15 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Create hub: reconcile stats, restore Tileset Builder card and fix naming',
        excerpt: 'The Create page now counts its tools honestly (22 studio tools, 14 quick references, 14 merged tools), gives Tileset Builder its own card next to World Builder, uses the full Studi',
        image: '/assets/devlog/2026-12-15-pages-dev-tools-html.webp',
        content: 'The Create page now counts its tools honestly (22 studio tools, 14 quick references, 14 merged tools), gives Tileset Builder its own card next to World Builder, uses the full Studi'
    },

    {
        id: 725,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Complete the release registry and its missing blocks (WA-10)',
        excerpt: 'Rebuild the gradual-release registry so the four missing tutorials appear, add the three missing release blocks, and write the family rules into the generated registry: tutorial ge',
        image: '/assets/devlog/2026-12-14-workshops-make-a-trading-card-html.webp',
        content: 'The trading card and both Terraria workshops now show the five learning moves, so learners can see, understand, build, fix and own the project. The registry now states the tutorial, canvas, builder and reference rules explicitly.'
    },

    {
        id: 724,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Port Run/See/Tweak step pattern into Gatekeeper Part 1',
        excerpt: 'Part 2 already gives every step a Goal, Do, Run it, You should see, One tweak, hint and Copy button ( ).',
        image: '/assets/devlog/2026-12-14-workshops-godot-gatekeeper-3d-part1-html.webp',
        content: 'The Part 1 Play the finished game button now opens the real 3D Godot game, and the game page back button returns to the workshop you came from. Page to'
    },

    {
        id: 723,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Python workshops: explain-it-back and per-episode Debug It',
        excerpt: 'The seven My First Python Game episode workshops explain each step and have a Stuck FAQ, but unlike Low-Poly Rally they never ask the learner to explain a step in their own words,',
        image: '/assets/devlog/2026-12-14-workshops-python-catch-workshop-html.webp',
        content: 'every Python game workshop now asks you to explain each new idea in your own words, and gives you a gentle Debug It challenge to find and fix a real bug before you move to installed Python. Added Lumo explain-it-back (six prompts per episode, saved on this device with model answers) and Echo Debug It (broken Pygame snippet, three hint levels, full answer) to all seven Python episodes. New and are shared by the seven pages.'
    },

    {
        id: 722,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Rally crash replay and a fresh garage dev-log image',
        excerpt: 'Add a slow-mo replay to the Tuning Bay so a learner can watch the last run of their silly setup and see what the car did.',
        image: '/assets/devlog/2026-12-14-workshops-godot-rally-workshop-html.webp',
        content: 'the Low-Poly Rally Tuning Bay now has a slow-mo replay, so you can watch your silly setup and see exactly what the car did, and the dev log picture now shows the gold Rally Garage. Replay records the last 90 frames, plays at quarter speed with a SLOW-MO overlay, restores live state and clears on reset. Builds on , , and in the same working tree, so review last as the combined final page.'
    },

    {
        id: 721,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Ship a real playable Who Goes There? 3D starter project + web build',
        excerpt: 'The Godot Lab gatekeeper-1/2 zips are a 61-line toy and the reference zips are loose scripts with no project.godot, so the 17-step workshop has no matching openable project.',
        image: '/assets/devlog/2026-12-14-workshops-demos-godot-gatekeeper-3d-part2-index-html.webp',
        content: 'Who Goes There? now has real LAN co-op. Host a game from the menu, friends join with the host IP, and everyone shares one checkpoint, economy and 10-day run. Page to'
    },

    {
        id: 720,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Tabletop Studio: show first steps again when a child starts a fresh board',
        excerpt: 'fails its first steps appear after starting check.',
        image: '/assets/devlog/2026-12-14-tools-tabletop-studio-html.webp',
        content: 'On the Tabletop Studio, starting a blank board now brings back the three first-steps hints, so a child always sees paint, add a piece, then roll. applyTemplate now resets firstSteps only for a blank start, so the guide reappears on Start blank but a named starter in an existing session does not push the board down or block touch painting. and are unchanged; the fix is in the deferred that the page loads.'
    },

    {
        id: 719,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Tileset Builder: restore the full tool a stale redirect overwrote',
        excerpt: 'was rebuilt as a full tool on 11 Dec ( / ), but a Dec 8 entry in redirects.json still marks it merged into World Builder.',
        image: '/assets/devlog/2026-12-14-tools-tileset-builder-html.webp',
        content: 'Tileset Builder is back as a full tool, so the Make an atlas link from World Builder opens the real sheet slicer again instead of bouncing back. Restored from HEAD (92KB app from and ) after an uncommitted redirect stub overwrote it. Removed the stale entry from redirects.json, the 301 from _redirects and the redirect entry from . generate-redirect-stubs --check still reports pre-existing drift for other files, but tileset-builder is no longer listed.'
    },

    {
        id: 718,
        date: '13 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Breakout: touch and keyboard paddle controls',
        excerpt: 'Breakout only listens for mousemove, so the paddle does not move on tablets or for keyboard users.',
        image: '/assets/devlog/2026-12-13-workshops-demos-js-breakout-workshop-html.webp',
        content: 'you can now play Breakout with a mouse, a finger or the arrow keys, so it works on tablets and school Chromebooks too.'
    },

    {
        id: 717,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Godot racing workshop: rebuild to the Low-Poly Rally page bar',
        excerpt: 'The Zoom Zoom racing workshop ) is the top-down racing build in the Godot section but its page shell is cluttered and missing the Low-Poly Rall',
        image: '/assets/devlog/2026-12-11-workshops-godot-racing-workshop-html.webp',
        content: 'The Godot racing workshop now has a clear seven-step roadmap, a Stuck? Try this panel and a proper finish line, so you can follow it start to end and drive a car you built.'
    },

    {
        id: 716,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Neutralise keep-card leads on the clean pages (WA-05b)',
        excerpt: '126 workshop pages still say the project lives in the engine.',
        image: '/assets/devlog/2026-12-11-workshops-add-your-own-stage-html.webp',
        content: 'Workshop keep cards now ask you to record what you made and learned, instead of saying your work is stored in the engine. Cleaned 112 clean pages; 40 pages with unlanded work, reference status or active review are allowlisted for a follow-up. validate-workshops has one pre-existing failure on an excluded page.'
    },

    {
        id: 715,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Replace 23 generic workshop outcomes (WA-05)',
        excerpt: 'content/workshop-outcomes.json still gives 23 pages the fallback learn line \'This project lives in the engine...\'.',
        image: '/assets/devlog/2026-12-11-workshops-blender-cheatsheet-html.webp',
        content: '23 workshop pages now say what you will actually learn instead of the generic engine fallback, and the keep card no longer claims your work is saved in an engine when it is not. Follow-up WA-05b: 126 other keep cards still carry the old generic lead; the shared source is neutral now, so they clear on the next keep-card rollout. Note: nuclear-blueprint and make-your-first-board-game also carry pre-existing uncommitted changes; review those before landing.'
    },

    {
        id: 714,
        date: '10 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Traffic Dash: play-first web demo and build-it Godot workshop',
        excerpt: 'Traffic Dash is loadable in the Godot Lab ) but its workshop link points at the Zoom Zoom racing lesson, so learners can play and edit the project',
        image: '/assets/devlog/2026-12-10-workshops-traffic-dash-play-html.webp',
        content: 'Traffic Dash now has a browser demo to play first and a Godot workshop that shows how the 45-second run is built, and the Lab workshop link is fixed. Page to The sitemap is left to the active sitemap lane; both pages are indexable and will be picked up by the next full build. A pre-existing low-poly-rally manifest drift remains outside this card.'
    },

    {
        id: 713,
        date: '7 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'BuildLab: fix dead exports and tour, add Level Designer/Godot handoff and Echo next steps, expand CI, split app into cacheable JS',
        excerpt: 'BuildLab work from audit.',
        image: '/assets/devlog/2026-12-07-tools-buildlab-html.webp',
        content: 'BuildLab now guides your first build to the finish, points you to the right engine workshop, and loads its import/export tools only when you use them. First-build tips tick off and stay done, and the shared intro tour no longer covers the canvas. Page to Folding the CI lane into the main site workflow is blocked by an in-review card. Known load-dependent flakes (pre-existing, not this change): buildlab-mesh-cull and the buildlab-controls export-preview thumbnail.'
    },

    {
        id: 712,
        date: '7 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Code Snippet Generator: cover every workshop engine and deepen existing languages',
        excerpt: 'The generator has 63 snippets across 12 languages, mostly Movement/Collision/Score/Saving, while workshops cover ~21 engines.',
        image: '/assets/devlog/2026-12-07-tools-code-snippet-generator-html.webp',
        content: 'The code generator now has starter code for every engine in the workshop, from Unreal to Minecraft.'
    },

    {
        id: 711,
        date: '7 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Game Planner: fix first-run tour and add starter onboarding',
        excerpt: 'The Game Planner\'s Ember tour could not be advanced because the highlighted board painted over the Next/Skip buttons.',
        image: '/assets/devlog/2026-12-07-tools-quest-board-html.webp',
        content: 'The Game Planner now gives new makers a ready first plan, shows Today next steps with one-tap check-off, and finished workshops can add their next step to the plan. . Phase 1 (c1b11488) fixed the shared Ember tour layering, added starter templates with tool links, Today-first view, simpler copy, saved-on-device indicator, print and Help, and linked the arcade and workshop hub to template=first-game. Phase 2 (7fd34c73) added the shared GamePlannerBridge and the Add my next step to the Game Planner finish action. Phase 3 (d028d4e9) bumps the service worker cache to v71 so returning and offline visitors get the refreshed planner and tour. Pre-existing validate-workshops engine-surface config issue (minecraft/unity/unreal legacy flags) is unrelated to this card.'
    },

    {
        id: 710,
        date: '7 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Planner loop: game-over handoff, unblock arcade and workshop suites, CI coverage',
        excerpt: 'Finish the Game Planner next-step loop outside workshops: add a planner handoff to the shared game-over Echo tip, fix the two pre-existing test failures (call-of-cards session labe',
        image: '/assets/devlog/2026-12-07-games-echo-casebook-html.webp',
        content: 'When you finish an arcade game, Echo now offers to add your next game idea to the Game Planner. . Also unblocks two pre-existing failing suites: call-of-cards session label now 5-10 min, and minecraft/unity/unreal engine hubs are marked legacy. Echo Casebook and Pip Bakery Rush now load the shared onboarding. CI runs the planner onboarding and workshop handoff tests.'
    },

    {
        id: 709,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Pixel Studio: verify child usability and green stale device/atlas tests',
        excerpt: 'First tool in the child-usability pass.',
        image: '/assets/devlog/2026-12-14-tools-pixel-studio-html.webp',
        content: 'skip. Internal test-quality change, no visible difference for learners. The full-storage test now awaits the async save and asserts the work is kept by the IndexedDB fallback; the atlas test now asserts the centre pivot matches every frame instead of the old bottom pivot. is unchanged. The child-polish, workflow, mobile, http and storage suites still pass.'
    },

    {
        id: 708,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'GDD Builder: update studio IP count and service-worker version in upgrade test',
        excerpt: 'fails 4 checks: it expects six studio vibes and six studio IPs, but GDD Builder uses the five canonical characters (Pip, Lumo, Echo, Ember, Stardust), so the vibe gallery, IP picke',
        image: '/assets/devlog/2026-12-14-tools-gdd-builder-html.webp',
        content: 'skip. Internal test-quality change; GDD Builder uses the five canonical characters and its export assets are still precached. Updated from six vibes/IPs to five and replaced the hard-coded jvds-v50 cache version with a versionless jvds-v check. is unchanged; the QR helper, Fredoka font and echo-badge precache assertions still pass.'
    },

    {
        id: 707,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Finish the clean keep-card leads (WA-05b follow-up)',
        excerpt: 'to are landed. Replace the old engine-storage lead on the clean Roblox pages, sync the three clean out-of-date keep cards, and leave the eight dirty pages allowlisted so their unco',
        image: '/assets/devlog/2026-12-14-workshops-roblox-adventure-workshop-html.webp',
        content: 'The last clean Roblox and Unreal keep cards now ask you to record what you made and learned, instead of saying your work is stored in the engine. Eight pages still carry the old lead because they have uncommitted work; they stay allowlisted in . validate-workshops has a pre-existing failure on a dirty page that is not part of this card.'
    },

    {
        id: 706,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Create hub: refresh tool readiness data and green stale Create tests',
        excerpt: 'After the / Create redesign the readiness data and limit tests lagged.',
        image: '/assets/devlog/2026-12-14-workshops-3d-builder-html.webp',
        content: 'Every card on the Create page now shows how big it is and whether it works offline, including Export Doctor and 3D Builder. now adds the combined and regeneration also picks up export-doctor, so all 35 hub cards get readiness. Refreshed four stale tests to the / IA: card-level limits, tileset accept string, open the paths panel before measuring, and the current offline wording. Adjacent drift not fixed here: does not list 5 sw-cached tools (error-guide, minecraft-skin-editor, quest-board, store-page-builder, tabletop-studio) and is stale (old copy and jvds-v65).'
    },

    {
        id: 705,
        date: '14 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Bring Part 2 to parity: Night Ledger, Shift Check, quick checks, journal, no-JS',
        excerpt: 'Part 2 already has Run/See/Tweak steps but lacks the Part 1 practice loop.',
        image: '/assets/devlog/2026-12-14-workshops-godot-gatekeeper-3d-part2-html.webp',
        content: 'Part 2 now has Echo Night Ledger (break the economy then fix it), Lumo Shift Check (write end_day yourself), quick checks in the steps, a saving build journal and a no-JS fallback. Page to'
    },

    {
        id: 704,
        date: '14 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Arcade product proof: offline/PWA, XP/streak, Play to Create bridge',
        excerpt: 'Prove the three Arcade product promises on the live code.',
        image: '/assets/devlog/2026-12-14-pages-search-html.webp',
        content: 'every game page now shows a Learn how link to the workshop or tool that teaches it, and the Arcade proves offline play, install and one shared XP profile.'
    },

    {
        id: 703,
        date: '14 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Arcade Game Maker: verify exported pathfinding and fix flaky path-worker test',
        excerpt: 'Arcade Game Maker passes the full suite except , which intermittently reports exported game carries findBatch ok:false.',
        image: '/assets/devlog/2026-12-14-tools-arcade-game-maker-html.webp',
        content: 'skip. Internal test-quality change; exported games already carry map pathfinding, the check just raced the 1.18MB export runtime. The exported page sets __exportMode in head before the runtime defines ArcadePaths, so the test now waits for ArcadePaths.findBatch before reading it. A direct probe of the exported game returns an 11-step path, so no change to is needed.'
    },

    {
        id: 702,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Godot section: add Stuck and finish parity to remaining workshops',
        excerpt: 'Bring the remaining Godot workshops to the Low-Poly Rally bar.',
        image: '/assets/devlog/2026-12-11-workshops-godot-rally-workshop-html.webp',
        content: 'The low-poly rally build now has a quick check that asks which Godot node gives the car real wheel physics, with the answer hidden until you need it. Two of the three pages already had checks: godot-creator-brief has a finished-work checklist and make-a-trading-card has a three-question quiz. The new coverage test records all three.'
    },

    {
        id: 701,
        date: '11 December 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'Known Issues page: visual overhaul to match current site design',
        excerpt: 'now matches the current site look, but its status is still hand-maintained.',
        image: '/assets/devlog/2026-12-11-pages-known-issues-html.webp',
        content: 'the Known Issues page now keeps itself current and makes reporting a problem one tap. Screenshot /known-issues. Live status comes from /board-data.json (generated date, sw.version, validate.broken); added an If a page looks stuck card and a copy-details helper. Also finished the visual overhaul (hero + Echo callout + cards, dark theme).'
    },

    {
        id: 700,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Fix Terraria engine hub regression (WA-01)',
        excerpt: 'The Terraria engine hub lost the paid-game/tModLoader setup note, the Start Episode 1 primary CTA, coursePrerequisites and the correct episode count after the hub redesign.',
        image: '/assets/devlog/2026-12-11-workshops-engine-terraria-html.webp',
        content: 'The Terraria hub now says up front that Terraria is a paid game and the tools are free, then starts with a clear Episode 1 button. Related blocker fixed: the shared workshop lanes script no longer requests the retired Stardew lane data. The full 294-page workshop browser suite also passed locally (540 loads, 0 console errors, 0 overflow).'
    },

    {
        id: 699,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Defold cluster: add Stuck? recovery panels',
        excerpt: 'Add a tailored Stuck?',
        image: '/assets/devlog/2026-12-11-workshops-defold-dungeon-workshop-html.webp',
        content: 'The Defold workshops now have a Stuck? Try this panel, so you can fix the common movement, collision and input problems and finish the game.'
    },

    {
        id: 697,
        date: '11 December 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'Contact page: second visual overhaul to match the modern site',
        excerpt: 'Rebuild and on the current JVDS design system so Contact matches the modern homepage and About look: a warm two-column hero with crew artwork a',
        image: '/assets/devlog/2026-12-11-pages-contact-html.webp',
        content: 'The contact page has a fresh, warmer look that matches the rest of the studio, with clearer routes to get in touch and a quicker message form.'
    },

    {
        id: 696,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Blender cluster: add Stuck? recovery panels to the remaining workshops',
        excerpt: 'The Blender workshops are the biggest cluster with no Stuck?',
        image: '/assets/devlog/2026-12-11-workshops-blender-workshop-html.webp',
        content: 'The Blender workshops now have a Stuck? Try this rescue panel, so you can fix the common modelling, render and rigging problems without giving up.'
    },

    {
        id: 695,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Add the WA-13 checkpoint to the two audit-named Unreal pages',
        excerpt: 'The WA-13 report names unreal-fighter-workshop and unreal-zombie-survivor as the 20-30 step builds.',
        image: '/assets/devlog/2026-12-11-workshops-unreal-fighter-workshop-html.webp',
        content: 'The Unreal fighter and zombie builds now tell you where to stop at step 10 and check the preview before carrying on. This follows , which covered the other three long Unreal builds.'
    },

    {
        id: 694,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Add halfway checkpoints to the overlong builds (WA-13)',
        excerpt: 'The 20-30 step Unreal builds have no break, and the audit listed the Gatekeeper and MUGEN pages as two-in-one.',
        image: '/assets/devlog/2026-12-11-workshops-unreal-2d-platformer-html.webp',
        content: 'The long Unreal builds now tell you where to stop at step 10, test the preview and check what you understand before carrying on. The Gatekeeper pages already have separate Part 1/Part 2 URLs and a labelled warm-up, and MUGEN already has part headings, so no new URLs were created.'
    },

    {
        id: 693,
        date: '13 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Breakout workshop: predict-first and drag-to-order tasks',
        excerpt: 'The JS Breakout canvas workshop steps in only ask learners to fill in code.',
        image: '/assets/devlog/2026-12-13-workshops-js-breakout-workshop-html.webp',
        content: 'the Breakout workshop now lets you play the finished game first, then build it in a numbered editor with a Run button at every step.'
    },

    {
        id: 692,
        date: '13 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Low-Poly Rally: a smoother first drive',
        excerpt: 'The rally car now lets go of the handbrake, launches without crashing, and the camera and timer steps explain every click.',
        image: '/assets/devlog/2026-12-13-workshops-godot-rally-workshop-html.webp',
        content: 'The Low-Poly Rally workshop is easier to finish on the first try. The handbrake now gives the rear tyres their grip back when you let go, the car starts with the right mass and engine force so it does not fire into the sky, and the steps now spell out the scene tree, the camera target and the timer gates. There is also a quick test car you can build in Godot if you want to try driving before opening Blender.'
    },

    {
        id: 691,
        date: '11 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Add paid-app and account labels to workshops (WA-06)',
        excerpt: 'PICO-8 is paid software but only one page says so.',
        image: '/assets/devlog/2026-12-11-pages-workshop-html.webp',
        content: 'Workshop cards now show a more accurate time based on the real number of steps, so a 12-step build no longer looks like a 6-step one. Screenshot: /workshop. The lesson count behind each workshop card is now accurate; 77 catalogue step counts were synced from WORKSHOP_TOTAL, data-workshop-total, step cards or STEPS arrays; the two Gatekeeper pages use 16 and 13, and the long-form Space Invaders, Dot Smash and trading-card pages use 11, 4 and 4.'
    },

    {
        id: 688,
        date: '11 December 2026',
        tag: 'games',
        emoji: '🧱',
        title: 'Don\'t Fall: Collapse, a ready-to-play obby',
        excerpt: 'Two of our Roblox obby workshops are now one free template place you can open, play and remix in Studio.',
        image: '/assets/devlog/662-workshops-roblox-obby-workshop.webp',
        links: [
            { label: 'Build the first obby', href: '/workshops/roblox-obby-workshop.html' },
            { label: 'Build the collapse obby', href: '/workshops/roblox-collapse-obby-workshop.html' }
        ],
        content: 'We took the two Roblox obby workshops and joined them into one template place. You get a safe zone, a run of platforms across three colour-coded worlds, a collapse wall that chases you, checkpoints, coins and relics, jump and boost pads, a pause pickup, enemies, and a timer bar that turns red when the wall gets close. Touch the final pad and your best time is saved.\n\nThere is also an endless runner mode in the same place. Your character is carried forward automatically, new jump sections spawn ahead, and the collapse wall stays behind you as the fail pressure. Pip likes this one because you can keep going until you fall, then try again straight away.\n\nEverything is tuned from one Config file, so you can make the wall faster, the jumps higher, or the freeze longer without hunting through scripts. Open the place in Roblox Studio, press Play, and change one number to see what happens. Lumo\'s workshop pages walk you through the original builds step by step if you want to make your own version from scratch.'
    },

    {
        id: 687,
        date: '11 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Echo\'s Swim has more to chase',
        excerpt: 'Chain gates for combos, collect pearls and fill the Tide for double score.',
        image: '/assets/devlog/680-games-echos-flight.webp',
        content: 'Clean gates now build a combo worth up to x3. Every seventh gate carries a pearl that heals Echo, and three bubbles fill the Tide meter. Tide Rush doubles your score and wraps Echo in a bubble shield. Later corals slide their gaps, and fish drift through the lagoon.'
    },

    {
        id: 686,
        date: '11 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Nova Siege gets tougher',
        excerpt: 'Enemies scale with the stage, bosses enrage and a new Hunter wave fires aimed shots.',
        image: '/assets/devlog/678-games-nova-siege.webp',
        content: 'Nova Siege is harder in a fairer way. Swarms gain more health as the stages climb, the mini-boss now charges at you between volleys, and bosses release a shockwave when they enrage. There is a new Hunter wave too, where enemies fire aimed shots. Shop upgrades cost a little more, so every credit matters.'
    },

    {
        id: 685,
        date: '11 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Highway Dodge: the Gauntlet',
        excerpt: 'A new 75-second mode with three waves of thickening traffic.',
        image: '/assets/devlog/681-games-highway-dodge.webp',
        content: 'Gauntlet runs for 75 seconds and steps up every 25. Each wave tightens the gaps, lifts near-miss score to x1.25 and then x1.5, and pays a wave bonus. The finish bonus grows with the wave you reach, so a late run is worth the risk.'
    },

    {
        id: 684,
        date: '11 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Ember Smash: charge the Blast',
        excerpt: 'Smash bricks to charge a flame column, then fire it through the wall.',
        image: '/assets/devlog/682-games-ember-smash.webp',
        content: 'Every brick you hit charges Ember\'s Blast. When the button lights up, press Space or tap Blast to fire a flame column through the wall. It deals two damage to every brick above the paddle, and the beam, debris and shake make it feel huge.'
    },

    {
        id: 683,
        date: '11 December 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Call of the Cards gets a table makeover',
        excerpt: 'A velvet table, framed card art and a hand that reads clearly on a phone.',
        image: '/assets/devlog/679-games-call-of-the-cards.webp',
        content: 'The card duel now sits on a warm velvet table with a rune crest and a carved fortress centrepiece. Every card has a framed art window, a gem cost badge and text you can read at a glance. On a phone the hand wraps into two rows, so names and effects stay visible.'
    },

    {
        id: 677,
        date: '11 December 2026',
        tag: 'site',
        emoji: '🔎',
        title: 'Search: find your next creation faster',
        excerpt: 'The search page has a fresh look that matches the rest of the studio, a Start here row for first-timers, live filter counts, results as you type, and a friendly "did you mean" when a word is misspelled.',
        image: '/assets/devlog/677-pages-search.webp',
        content: 'Search now looks and feels like the rest of the studio. There is a clear starting point at the top, and a Start here row with three first steps: draw a character, follow a workshop, or play a quick game. Results appear as you type, and each type filter shows how many things are inside it. If you spell a word slightly wrong, search offers the right one. Press the slash key to jump straight to the search box, and use the arrow keys to move through the results.'
    },

    {
        id: 676,
        date: '11 December 2026',
        tag: 'site',
        emoji: '📰',
        title: 'A fresh look for the Press and Media Kit',
        excerpt: 'The press page now matches the rest of the studio, with a clearer brand section and a one-click download for our logo and preview image.',
        image: '/assets/devlog/676-pages-press.webp',
        links: [
            { label: 'Open the Press Kit', href: '/pages/press.html' }
        ],
        content: 'The Press and Media Kit has a new look that matches the rest of the studio. The page is easier to read, with quick facts, ready-to-use bios, books and games, brand colours and typefaces all in one place. There is a new Logos and Downloads section, so a journalist, librarian or grown-up can grab our logo and preview image in one click. Stardust is there too, to say hello at the top. Everything that was on the page before is still here, and it works on a phone as well as a big screen.'
    },

    {
        id: 675,
        date: '11 December 2026',
        tag: 'site',
        emoji: '✨',
        title: 'My Studio gets a warmer, brighter look',
        excerpt: 'My Studio, My Progress and My Achievements now share the warm paper and teal look of the rest of the site, with clearer text and bigger, calmer cards.',
        image: '/assets/devlog/675-me.webp',
        content: 'My Studio now feels like the rest of JVDesignStudio. The dark hero is gone, replaced by a soft warm background and a clear ring that shows your level at a glance. The cards for your two makers, your badge card and your saved work now sit on clean white panels with easy to read text.\n\nMy Progress and My Achievements were nudged to match. Your XP, streaks, badges, certificates and next step use the same warm colours, and the smaller labels are darker so they are simpler to read on a school screen or a phone.\n\nStardust helped pick the colours: a little gold for the sparks, soft teal for the calm parts, and plenty of space so the page never feels crowded. Your work still stays in this browser, and the backpack download works the same way.'
    },

    {
        id: 674,
        date: '10 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Godot Lab: add a fullscreen button for the embedded editor',
        excerpt: 'The Godot Lab embeds the official web editor in an iframe sized to the page column (height calc(100vh - 250px), max-width 1140px), so the editor and its Game tab only fill that box',
        image: '/assets/devlog/2026-12-10-workshops-godot-lab-index-html.webp',
        content: 'The Godot Lab now has a Fullscreen button, so you can build and play in the real editor across the whole screen. Added a Fullscreen toggle that expands the editor frame to the viewport via :fullscreen CSS, hides on the phone handoff, and flips to Exit fullscreen. Pre-existing, unrelated: the Godot Lab project-library check flags the low-poly-rally archive as out of date from uncommitted changes already in the tree before this card.'
    },

    {
        id: 672,
        date: '7 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Trading Card Designer: deck, print, art and share polish',
        excerpt: 'Finish the remaining Trading Card Designer audit gaps: deck-sheet card count and progress with a safe fallback, print bleed/crop and tarot/mini sizing, copy-image resolution, dupli',
        image: '/assets/devlog/2026-12-07-tools-trading-card-designer-html.webp',
        content: 'The card maker now has a custom frame, a faster deck sheet, and a Make a Trading Card workshop. The workshop is listed on the workshop hub and linked from the board game workshop. Trading card visual baselines refreshed.'
    },

    {
        id: 671,
        date: '9 December 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Trading Card Designer: real crew frames, stat line and art pack',
        excerpt: 'Make the trading cards read like game pieces: crew frames with a name banner and crest gem, an energy cost gem plus power/toughness corner, a built-in crew art pack, and cohesive f',
        image: '/assets/devlog/2026-12-09-tools-trading-card-designer-html.webp',
        content: 'trading cards now get real crew frames, an energy cost gem, power/toughness and a built-in crew art pack.'
    },

    {
        id: 670,
        date: '7 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Low Poly Rally: ship the full Godot build and a playable web export',
        excerpt: 'The godot-rally-workshop page ships a minimal 10-file A-to-B starter, but the real LowPolyRally project (8 stages, career, campaign, car setup, AI rivals, ghosts) lives on the Desk',
        image: '/assets/devlog/2026-12-07-workshops-godot-rally-workshop-html.webp',
        content: 'The Low Poly Rally workshop now comes with the full eight-stage game, so you can race a championship, build a career and tune your car, and play it right here in the browser.'
    },

    {
        id: 669,
        date: '7 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Improve OpenRCT2 workshop navigation and setup flow',
        excerpt: 'The OpenRCT2 World Workshop series needs a clear learner path: every episode should open with a What you will need card naming the free OpenRCT2 app and the paid RCT2 Triple Thrill',
        image: '/assets/devlog/2026-12-07-workshops-engine-openrct2-html.webp',
        content: 'The OpenRCT2 episodes now open with a plain What you will need card (free OpenRCT2 plus your own paid RCT2 Triple Thrill Pack) and clear Previous and Next episode buttons. The OpenRCT2 hub explains where to get the game files from GOG or Steam and how to point OpenRCT2 at them.'
    },

    {
        id: 668,
        date: '10 December 2026',
        tag: 'update',
        emoji: '🚗',
        title: 'Traffic Dash: play first, then build it in Godot',
        excerpt: 'Traffic Dash has a browser demo to try first and a step-by-step Godot workshop to build the same 45-second game.',
        image: '/assets/devlog/2026-12-10-pages-workshop-html.webp',
        links: [
            { label: 'Build Traffic Dash in Godot', href: '/workshops/traffic-dash-workshop.html' },
            { label: 'Play the browser demo', href: '/workshops/traffic-dash-play.html' }
        ],
        content: 'Traffic Dash is now easier to start. Open the workshop and press Play it first to try the game in your browser, with no install. Then follow the steps to build the same 45-second traffic dodger in the Godot Lab. You will steer between three lanes, score for every car you pass and bank a finish bonus when the clock runs out. Every script is explained, so you can change the run time, add a lane or draw new cars.'
    },

    {
        id: 666,
        date: '29 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Sprite Animator works properly on a phone',
        excerpt: 'Tap Play, zoom, draw and save on a phone without the side panel covering the buttons.',
        image: '/assets/devlog/2026-11-29-tools-sprite-animator-html.webp',
        content: 'Sprite Animator is much better on a phone. The side panel no longer covers the playback bar, the canvas or the restore banner, so every tap reaches the right button. You can tap Play, pinch to zoom, draw on the frame, bring back your autosave and export a frame as a picture, all without a keyboard or a mouse.'
    },

    {
        id: 665,
        date: '7 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Roblox workshops: play first, then open Studio',
        excerpt: 'Roblox workshops now open with one clear choice: play the finished build in your browser, or take it into Roblox Studio.',
        image: '/assets/devlog/2026-12-07-workshops-engine-roblox-html.webp',
        content: 'Roblox workshops now start with one clear choice. You can play the finished build right in your browser, or take it into Roblox Studio and build it yourself. The two paths are marked at the top and the bottom of each page, with a school-laptop note and a child-safety note, so it is easier to pick the way that fits you.'
    },

    {
        id: 664,
        date: '7 December 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Unreal workshops: one clear way to start',
        excerpt: 'Every Unreal workshop and the Unreal hub now point to the browser Studio first, with one path to follow along.',
        image: '/assets/devlog/2026-12-07-workshops-unreal-studio-html.webp',
        content: 'The Unreal workshops are tidier to start. Each one and the Unreal hub now make the browser Studio the clear first step, with one way to follow along and a single download if you want the full engine. The extra buttons that competed at the top of the page are gone, so you can see where to begin.'
    },

    {
        id: 657,
        date: '4 December 2026',
        tag: 'games',
        emoji: '🃏',
        title: 'Call of the Cards: play a friend anywhere, and longer duels',
        excerpt: 'Online Friend now connects different browsers and devices, and the fortress takes longer to storm so every duel has more back and forth.',
        image: '/assets/devlog/657-games-call-of-the-cards.webp',
        links: [
            { label: 'Play Call of the Cards', href: '/games/call_of_the_cards.html' }
        ],
        content: 'Two changes make the card duel better. Online Friend now works between different browsers and devices. The host shares a link, the friend sends back one short reply code, and the table opens on both screens. If you play in two tabs of the same browser, the reply code swaps over on its own.\n\nThe fortress also takes longer to fall. You now hold 18 Power at the start of your turn before you can storm it, instead of reaching 8 Power partway through a turn. Rally and Fortify also carry over into your next turn now, so a well-timed push can tip the race. That gives the other player turns to fight back, so duels last longer and your tricks and artifacts have time to matter.'
    },

    {
        id: 656,
        date: '19 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Godot Lab: load and play every starter project',
        excerpt: 'Godot Lab now has a playable starter for every template, so learners can press play before changing any code.',
        image: '/assets/devlog/2026-11-19-a3112.webp',
        content: 'Open a starter, hit play and see it run in the browser. Each template is ready to tweak, with Lumo pointing at the part worth changing first.'
    },

    {
        id: 655,
        date: '20 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Traffic Dash is now in Godot Lab',
        excerpt: 'A new Traffic Dash project waits in Godot Lab, ready to open, play and change.',
        image: '/assets/devlog/2026-11-20-workshops-godot-lab-index-html.webp',
        content: 'Load it, press play and dodge the traffic, then look at how it works. It is a friendly next project once you know your way around a scene.'
    },

    {
        id: 654,
        date: '20 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Browser workshops that grow with you',
        excerpt: 'JavaScript now has a builder-level path, so learners can keep going after their first game.',
        image: '/assets/devlog/2026-11-20-workshops-js-builder-second-level-html.webp',
        content: 'Start with the basics, then take on a second level that builds a bigger game step by step. Everything runs in the browser with no setup.'
    },

    {
        id: 653,
        date: '20 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Godot workshops for builders and creators',
        excerpt: 'New Godot briefs fill the gap between a first scene and a finished game, with a clear step up.',
        image: '/assets/devlog/2026-11-20-workshops-godot-creator-brief-html.webp',
        content: 'The earlier workshops get you moving; these show what to build next. Lumo explains each new idea once, then hands you something small to try.'
    },

    {
        id: 652,
        date: '20 November 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'The site now speaks to parents and children first',
        excerpt: 'Pages are written for families rather than classrooms, so it is clearer who the studio is for.',
        image: '/assets/devlog/2026-11-20-pages-trust-html.webp',
        content: 'The trust page explains plainly what is saved, where it stays and why there is no account to make. Stardust keeps the welcome warm and easy to follow.'
    },

    {
        id: 651,
        date: '20 November 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'The homepage points straight at your first creation',
        excerpt: 'The home hero now leads with one clear button, so the first thing you see is how to start making something.',
        image: '/assets/devlog/2026-11-20-a3131.webp',
        content: 'No long menu to read first. The main button takes you into a tool where you can make something small and real within a few minutes.'
    },

    {
        id: 650,
        date: '20 November 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'A newsletter sign-up that works when the form is blocked',
        excerpt: 'Parents can still join the newsletter on school computers, even when the sign-up form cannot load.',
        image: '/assets/devlog/2026-11-20-a3133.webp',
        content: 'If the form is blocked, a direct link opens it in a new tab. Grown-ups can follow new tools, workshops and books without installing anything.'
    },

    {
        id: 649,
        date: '26 November 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'More games are now in the arcade',
        excerpt: 'Fifteen finished games that were hidden are now on the arcade shelf, with honest Ready and Beta labels.',
        image: '/assets/devlog/2026-11-26-pages-press-html.webp',
        content: 'Browse a much bigger shelf, from quick clickers to longer adventures. Each game says how finished it is, so you know what to expect before you play.'
    },

    {
        id: 648,
        date: '26 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'The workshop hub remembers where you stopped',
        excerpt: 'The workshop hub now shows a course map, progress badges and one clear next step.',
        image: '/assets/devlog/2026-11-26-pages-workshop-html.webp',
        content: 'Your saved place is waiting when you come back, with Done and In progress marks on each course. The main button picks up right where you left off.'
    },

    {
        id: 647,
        date: '20 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Lap Pad: a first drawing tool for ages 5 to 6',
        excerpt: 'Ember built a Lap Pad with two big doors and a simple pad, and nothing to install.',
        image: '/assets/devlog/2026-11-20-tools-lap-pad-html.webp',
        content: 'Pick a door and start drawing or stamping straight away. Big buttons, calm screens and saving on the device make it easy for little hands.'
    },

    {
        id: 646,
        date: '27 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Lumo helps when a quiz answer is wrong',
        excerpt: 'Get a question wrong and a friendly ladder nudges you, then removes one wrong option, then narrows the choice to two.',
        image: '/assets/devlog/2026-11-27-a3187.webp',
        content: 'At the end of the lesson a short recall check asks three questions and saves your score. No account, no pressure, and you can try again as often as you like.'
    },

    {
        id: 645,
        date: '29 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'A Stuck? panel on every first-game workshop',
        excerpt: 'When a step will not work, the new Stuck? panel lists the usual causes and the fix for each.',
        image: '/assets/devlog/2026-11-29-workshops-my-first-scratch-game-html.webp',
        content: 'It sits at the end of the workshop with four common symptoms, so you can find your way out without leaving the page. Lumo wrote them in plain words.'
    },

    {
        id: 644,
        date: '29 November 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Echo\'s Casebook and Pip\'s Bakery Rush join the arcade',
        excerpt: 'Two tested games are now easy to find and play, with no download and no account.',
        image: '/assets/devlog/2026-11-29-games-echo-casebook-html.webp',
        content: 'Solve a short mystery in Echo\'s Casebook, or keep up with a busy bakery morning in Pip\'s Bakery Rush. Both are marked Beta while they get their last polish.'
    },

    {
        id: 643,
        date: '30 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'Smoothie Squad: build a Roblox job-shop game',
        excerpt: 'A new Roblox workshop where you take smoothie orders, blend and serve customers, and buy upgrades.',
        image: '/assets/devlog/2026-11-30-workshops-roblox-smoothie-shop-workshop-html.webp',
        content: 'Add fruit to the blender and the mix picks the smoothie you serve, with fourteen recipes, a daily special and combo streaks. Follow twelve steps, then download the place and play it.'
    },

    {
        id: 642,
        date: '13 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Tabletop Studio: starter boards and clearer hints',
        excerpt: 'Starter-board previews and clearer hints make it quicker to pick a world and play.',
        image: '/assets/devlog/2026-11-13-tools-tabletop-studio-html.webp',
        content: 'Tabletop Studio now shows starter-board previews and clearer hints, so picking a world and starting to play feels quicker. Choose a meadow, a dungeon, an island or a surprise, then start placing pieces.'
    },

    {
        id: 641,
        date: '14 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Invite a friend to BuildLab with a QR code',
        excerpt: 'Build Together hosts can show an invite as a QR code, with keyboard access too.',
        image: '/assets/devlog/2026-11-14-tools-buildlab-html.webp',
        content: 'Build Together hosts can now show their invite as a QR code. Keyboard users can Tab into the radial menu, and Escape closes the QR and radial overlays. BuildLab also waits until you ask before downloading the QR or WebGPU modules, so the page opens faster.'
    },

    {
        id: 640,
        date: '14 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Tabletop Studio: rotate the board and draw straight lines',
        excerpt: 'Boards can turn, and the paint tools now draw straight lines and rectangles.',
        image: '/assets/devlog/2026-11-14-tabletop-studio-real-game-prototyping.webp',
        content: 'Tabletop Studio can rotate a board and paint straight lines and rectangles. It makes a tidy map or a quick dungeon much faster to draw, and the board still saves on your device as you go.'
    },

    {
        id: 639,
        date: '14 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'The Tool Gallery remembers your filters',
        excerpt: 'The Tool Gallery keeps your filter, shares it with one link and has a Back button.',
        image: '/assets/devlog/2026-11-14-tool-parity.webp',
        content: 'The Tool Gallery now remembers your filter, shares a filtered view with one link, and has a Back button. The filter tabs work with the arrow keys, the choice autosaves, and Ember has a touchpoint on the page.'
    },

    {
        id: 638,
        date: '16 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Launch Studio installs like the rest of the studio',
        excerpt: 'Launch Studio now says when your logo, screenshot or store page is saved, and installs as an app.',
        image: '/assets/devlog/2026-11-16-tools-store-page-builder-html.webp',
        content: 'Launch Studio now tells screen readers when a logo, screenshot or store page is saved or exported, so the work is easier to follow with a keyboard or a screen reader. Each mode has a manifest, so Launch Studio installs like the rest of the studio and opens without a connection.'
    },

    {
        id: 637,
        date: '15 November 2026',
        tag: 'games',
        emoji: '🎮',
        title: 'Sound is back in the arcade',
        excerpt: 'Eight arcade games have their sound back, and every cabinet shows a how-to card first.',
        image: '/assets/devlog/2026-11-15-games-pips-cozy-cove-html.webp',
        content: 'Eight arcade games have their sound back, and every cabinet now shows a clear how-to card before you play. Pick a game, read the card, then jump in. The how-to follows the same steps on every game, so you always know where to start.'
    },

    {
        id: 636,
        date: '7 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'A quick-actions menu for BuildLab on touch',
        excerpt: 'Long-press a part or tap the toolbox to get Move, Scale, Turn, Paint and Delete at your finger.',
        image: '/assets/devlog/2026-11-07-buildlab-learner-ux.webp',
        content: 'BuildLab has a quick-actions radial menu on touch. Long-press a part or tap the toolbox to get Move, Scale, Turn, Paint and Delete right at your finger, so building on a tablet is much quicker.'
    },

    {
        id: 635,
        date: '11 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Arcade Game Maker: one clear next step',
        excerpt: 'Every tab in Arcade Game Maker now ends with one clear next step.',
        image: '/assets/devlog/2026-11-11-tools-arcade-game-maker-html.webp',
        content: 'The Arcade Game Maker now ends every tab with one clear next step. The Build tab has three quick changes: make it faster, change the hero, add a sound. Play still returns to Make it yours and Play Again, so a game keeps improving.'
    },

    {
        id: 634,
        date: '16 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Five more makers work offline',
        excerpt: 'Minecraft Skin Editor, Game Planner, Launch Studio, Game Logo Maker and Screenshot Mode now open without a connection.',
        image: '/assets/devlog/2026-11-16-a3061.webp',
        content: 'Five more makers now open without a connection: Minecraft Skin Editor, Game Planner, Launch Studio, Game Logo Maker and Screenshot Mode. If the school wifi drops, you can keep making.'
    },

    {
        id: 633,
        date: '16 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Turn your story into a playable page',
        excerpt: 'Story Editor now downloads one playable story file you can keep or share.',
        image: '/assets/devlog/2026-11-16-tools-story-editor-html.webp',
        content: 'Story Editor now downloads one playable story file, so a learner can keep or hand in their branching story without the site. Pick a path, make a choice and the story plays on its own.'
    },

    {
        id: 632,
        date: '19 November 2026',
        tag: 'update',
        emoji: '📚',
        title: 'A clearer way into Godot',
        excerpt: 'The Godot path starts with one clear workshop and ends in a challenge you finish in the Godot Lab.',
        image: '/assets/devlog/2026-11-19-workshops-engine-godot-html.webp',
        content: 'The Godot lesson now ends in a rainy day challenge you finish in the Godot Lab. The movement step has a drag-to-order code task that makes the order of code easier to see. The download game button moved into the stage toolbar, and every workshop has a For grown-ups note. The old Godot Studio page is unpromoted and stays only for old links.'
    },

    {
        id: 631,
        date: '16 November 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Play your World Builder level on its own',
        excerpt: 'One click downloads a playable level file that runs without the site.',
        image: '/assets/devlog/2026-11-16-tools-level-designer-html.webp',
        content: 'World Builder now downloads one playable level file, so a learner can keep or hand in a level that runs without the site. It is a simple way to take a design out of the browser and show it to someone.'
    },

    {
        id: 630,
        date: '19 November 2026',
        tag: 'site',
        emoji: '⚙️',
        title: 'The crew now guides Discovery Session',
        excerpt: 'Every slide in the Discovery Session now has its own character guide.',
        image: '/assets/devlog/2026-11-19-pages-discovery-session-html.webp',
        content: 'The Discovery Session now introduces the crew up front and gives every slide its own guide. Stardust, Lumo, Ember, Pip and Echo walk you through the studio instead of appearing on just one slide, so there is always someone to show you the next step.'
    },

    {
        id: 536,
        date: '19 November 2026',
        tag: 'site',
        emoji: '🎨',
        title: 'The whole crew is on the homepage',
        excerpt: 'New group artwork puts all five studio characters together at the top of the page, with Echo, Lumo, Pip, Ember and Stardust ready to guide you.',
        image: '/assets/devlog/536-home-new-crew-art.webp',
        links: [
            { label: 'Visit the homepage', href: '/' }
        ],
        content: 'The studio homepage has a new piece of artwork at the top. All five characters are together: Echo the pink axolotl, Lumo the purple fox, Pip the green turtle, Ember the pink tiger holding a star wand, and Stardust the golden dream spirit floating above the group. It is the same crew that guides you through every workshop and tool, now standing together so you can see everyone before you start.\n\nThe homepage is a little calmer too, with a clearer space for the crew and one easy first step. Pick a workshop, make your first character, or say hello to the crew at the top of the page.'
    },

    {
        id: 535,
        date: '12 November 2026',
        tag: 'tools',
        emoji: '🎲',
        title: 'Tabletop Studio: paint a board, add characters and play',
        excerpt: 'A new browser studio lets you paint a square or hex board, place characters and cards, roll dice, then print or 3D print your game.',
        image: '/assets/devlog/535-tools-tabletop-studio.webp',
        links: [
            { label: 'Open Tabletop Studio', href: '/tools/tabletop-studio.html' },
            { label: 'Make a 3D piece in World Builder', href: '/workshops/world-builder-3d.html' }
        ],
        content: 'Tabletop Studio is a new home for the games you invent on paper. Paint a board, add characters, cards and counters, then play it right there in the browser. Everything saves on your device as you go, so you can stop and come back later.\n\nStart with a one tap board: a meadow with grass and trees, a dungeon with stone and lava, an island with water and sand, or a surprise. Then paint your own tiles with friendly symbols, or fill a whole area at once. The board can be square or hex, and you can zoom in to place small pieces exactly where you want them.\n\nThe characters came to play too. Stardust, Lumo, Ember, Pip, Echo and Barnaby can stand on the board as pieces, and a castle, a counter and a star are ready to join them. You can draw your own cards, invent new ones with a name and a rule, and keep a deck beside the board. Dice cover d4 to d20, and every roll shows a big result and lands in a short roll history.\n\nWhen you have made something, Save keeps the board and My Stuff collects it with your other work. You can import a board file, undo and redo your moves, print a play sheet for the table, or export the whole board as JSON. The Make it real panel saves an SVG of the board or a sheet of every piece, sized at 20 mm per cell. Open it in Tinkercad, extrude the shapes and you can 3D print your game. World Builder 3D is linked for anyone who wants to design a custom piece.\n\nIt all runs in a browser on a school computer, with nothing to install and no account.'
    },

    {
        id: 530,
        date: '11 November 2026',
        tag: 'tools',
        emoji: '🚀',
        title: 'Every 3D model in frame, softer light and a calmer screen',
        excerpt: 'Models now open fully in view, the light is warmer, and the builders feel like the rest of the studio.',
        image: '/assets/devlog/530-pages-3d-builders.webp',
        links: [
            { label: 'Open the 3D Builders', href: '/pages/3d-builders.html' },
            { label: 'Try BuildLab', href: '/tools/buildlab.html' }
        ],
        content: 'The 3D builders are a place to make something real: a rocket, a robot, a castle, a ship, then take the model into Blender, Unity or Godot. This week is mostly about seeing what you made and feeling steady while you make it.\n\nModels used to open at whatever size the camera happened to be. A castle could fill the screen, a submarine could lose its nose off the edge, and a cannon could look cut in half. Now every builder frames the whole model when it opens, and again whenever you pick a template or apply a step, so it sits in view with a little room around it.\n\nThe light is softer. A gentle fill from above, soft shadows and a calmer tone make shapes easier to read on a school laptop. The header is calmer too: the duplicate workshop links and the reference banner are gone, so the model is the main thing on screen.\n\nYou can use the keyboard now. Tab to the canvas, use the arrow keys to orbit and plus or minus to zoom. When a step works, the preview pulses so you know it landed.\n\nThe 3D Builders hub has been rebuilt with the same header, footer, colours and fonts as the rest of the studio. All eleven guided projects are still there, plus the four browser studios, the age levels, the search and the Explore, Improve and Invent path.\n\nStart with the rocket and press a few steps. When you like it, download the model as OBJ, GLB, STL or FBX and keep it.'
    },

    {
        id: 531,
        date: '11 November 2026',
        tag: 'tools',
        emoji: '🧱',
        title: 'BuildLab: drag, stack, frame and print a model',
        excerpt: 'BuildLab now moves whole templates, paints and deletes by dragging, and exports a print-ready STL in real millimetres.',
        image: '/assets/devlog/531-tools-buildlab.webp',
        links: [
            { label: 'Open BuildLab', href: '/tools/buildlab.html' }
        ],
        content: 'BuildLab is the free block builder that takes your model into Roblox Studio, Blender or Unreal. This update is about the small things that make a build feel steady in your hands.\n\nTemplates now arrive selected. You can move the whole thing as one piece, or resize it with scale handles, without losing your selection. Turning the grid off is safe, the floor stays finite, and blocks drop to the floor or stack on top of each other when you let go. Dragging paints blocks and dragging with the other button removes them. Hovering shows an outline and a small label with the size of the block.\n\nOn a trackpad, Alt or Space drags the camera and your usual gestures orbit. On a touch screen, a handle turns the build. Arrow keys nudge a block, Escape clears the selection and F frames everything. A three-step coach walks you through your first paint, resize and export, so the panels never feel like a wall.\n\nExport is clearer. You see a thumbnail and the real size of the build before you download. The new STL export is made for 3D printing: millimetres, centred on the print bed and sitting flat at zero height. Echo warns you if the build is too big to print, Ember cheers the download and Lumo has a starter tip.\n\nYour build still saves as you go, and there is a fast mode for older laptops. Open BuildLab and make a small tower. It takes about a minute.'
    },

    {
        id: 532,
        date: '11 November 2026',
        tag: 'tools',
        emoji: '🎵',
        title: 'Game music, start to finish, in the Audio Studio',
        excerpt: 'Cues, chords, jam mode, guided missions, a mix doctor and one-click game packs turn the sound studio into a full music room.',
        image: '/assets/devlog/532-tools-sound-studio.webp',
        links: [
            { label: 'Open Audio Studio', href: '/tools/sound-studio.html' }
        ],
        content: 'Audio Studio began as a place to make a tune. This update makes it a place to finish one.\n\nStart with the 60-second guided run, or with a cue template for a menu, a jump, a win or a boss. A chord progression builder and arpeggiator give you an idea, and a bar-based timeline lets you move whole sections instead of single notes. Jam mode adds a metronome, a count-in and live recording. The loop library keeps every loop at the same tempo, so pieces fit together without maths.\n\nWhen you have a track, the Mix Doctor listens and tells you what to change in plain words. You can layer and blend takes, and the characters react to the beat while you play.\n\nExport is built for game makers. Choose an intro plus a loop, name the pack, pick mono or stereo and 44.1 or 48 kHz, and Audio Studio writes the audio with a sound.json file and a ready snippet for Unity, Godot, Defold or Scratch. A play-only share page lets a friend hear the track and remix it.\n\nThere are also badges for your first sound, guided missions, remix styles and a game jam challenge. Everything works offline after the page loads, and nothing needs an account.'
    },

    {
        id: 533,
        date: '11 November 2026',
        tag: 'tools',
        emoji: '🎮',
        title: 'The Game Maker now starts with three simple choices',
        excerpt: 'Pick jump and run, fly and blast, or dodge and collect, choose easy or tricky, then press one button to build and play a real game.',
        image: '/assets/devlog/533-tools-arcade-game-maker.webp',
        links: [
            { label: 'Open the Game Maker', href: '/tools/arcade-game-maker.html' }
        ],
        content: 'Open a game maker and see twenty-two genres. Exciting if you already know what you want, a lot if you do not. The first screen now asks one small question instead.\n\nPick an idea in plain words: jump and run, fly and blast, or dodge and collect. Pick a difficulty in friendly words. Press Build and Play. The maker loads a finished game from your choice and starts it, so the first thing you do is play something you made.\n\nThe four example templates are still there as a second option, and the 30-second tour only appears if you ask for it. Returning makers keep their projects and saves, and nothing changes about how the maker works after the first screen.\n\nThe flow uses real buttons and labels, works with a keyboard and a screen reader, and stays readable on a phone. There is no sideways scrolling at 390px, and the game boots without console errors.\n\nTry it with a class: choose jump and run, press Start, and let everyone play for a minute before changing anything. The first game is the hardest part. After that, every change makes sense.'
    },

    {
        id: 534,
        date: '11 November 2026',
        tag: 'games',
        emoji: '🎣',
        title: 'New in the arcade: a fishing cove, two Lumo games and fresh art',
        excerpt: 'Pip\'s Cozy Cove is a calm fishing game, the two Lumo games now play completely differently, and every arcade card has new art.',
        image: '/assets/devlog/534-games-pips-cozy-cove.webp',
        links: [
            { label: 'Fish at Cozy Cove', href: '/games/pips-cozy-cove.html' },
            { label: 'Play Lumo\'s Hive Strike', href: '/games/lumo-hive.html' },
            { label: 'Play Firefly Shooter', href: '/games/lumo_firefly_night.html' }
        ],
        content: 'Three things landed in the arcade this week: a new fishing game, two Lumo games that no longer feel like twins, and a fresh set of covers and thumbnails.\n\nPip\'s Cozy Cove is a calm fishing game. Cast, wait for a bite, then reel at the right moment. The tide changes which fish are about, and your bucket keeps your catches on this device. There is a photo mode that turns a catch into a postcard, an aquarium that grows as you keep fish, a bait bench for making bait, a trophy shelf for your best weights and a sound mixer for waves, gulls and music. Stardust sets three small treasure goals, and a catch link lets you show a friend exactly what you found.\n\nThe two Lumo games have found their own voices. Lumo\'s Hive Strike is now a tactical defence game: link hives to mark priority targets, spend honey, build turrets between waves, draft a boon after each wave and fight bosses in phases. Firefly Shooter is a cosy hex match puzzle: launch fireflies, match three, rescue trapped fireflies and meet daily objectives. Each has its own first-run coach and its own look.\n\nThe art got a pass too. Both Lumo games have new covers and arcade thumbnails that show what they actually are, the Cozy Cove card has its own art, and the arcade prefers a real gameplay picture on each cabinet. Garden Defense also had a big week: a crash fix, a visual overhaul and 25 changes to how it plays and reads. Crossy Crew had a fairness and performance pass.\n\nOpen the arcade and pick one you have not tried. Cozy Cove is the calmest place to start.'
    },

    {
        id: 529,
        date: '7 November 2026',
        tag: 'apps',
        emoji: '⚙️',
        title: 'Rustfall: a fairer fight, a clearer screen, a safer save',
        excerpt: 'Boss doors now ask before you descend, the final boss no longer hides forty thousand health, and quitting mid-run keeps your place.',
        image: '/assets/devlog/529-games-rustfall.webp',
        content: 'Rustfall has had a large quality pass, and almost all of it is about trust: trusting that the game is fair, that you can read what is happening, and that your progress is safe.\n\nBoss doors now ask. Walking into the exit used to sweep you into the next zone the instant you touched it, sometimes before you had picked up the boss loot. Now a card asks Descend or Stay, names the next zone and biome, and warns that anything left on the floor is lost. Stay moves you off the door so you can look around first.\n\nThe fight reads more clearly. Rare and legendary drops throw a coloured light beam into the air, damage arrows remember which way you were hit from, and enemy attacks that are winding up show an orange warning. Bullets leave trails that match their element, and fire, ice, acid and shock leave matching marks on the walls. Heavy guns, submachine guns and melee each have their own impact, so you can feel what you are holding without opening a menu.\n\nThe balance is fairer. The final boss was quietly carrying about forty thousand health; it now sits near nine thousand, and the early bosses are unchanged. Fire rates are capped per weapon type, so a submachine gun feels like one and Rapid is a real upgrade instead of a trap. Every enemy family gained a weaker ranged enemy and a support enemy, so the first floors no longer send the same five clones.\n\nAccessibility and sound grew up too. A new Reduce Motion setting turns off screen shake, dash trails, footstep dust and biome weather. Colourblind mode adds a shape or symbol to every element and rarity cue. Menu sounds now have their own volume, separate from the world, and the music dips under boss entrances and deaths.\n\nFinally, the game keeps your place. Quitting in the middle of a run, or in the middle of the opening prologue, resumes exactly where you left off. A level-up choice you have not picked yet is still waiting when you come back. On Android, the Back button no longer leaves you staring at a blank screen after a death or a win.\n\nTry a run this week and tell us which biome feels best with its new weather.'
    },

    {
        id: 522,
        date: '1 November 2026',
        tag: 'tools',
        emoji: '🎮',
        title: 'Deeper rules, a fairer roguelike and a faster start in the Game Maker',
        excerpt: 'Build games with repeating rules, variables and timers. The roguelike now ends when you clear the dungeon, and the maker opens faster while every game still exports as one small file you can keep.',
        image: '/assets/devlog/522-tools-arcade-game-maker.webp',
        links: [
            { label: 'Open the Game Maker', href: '/tools/arcade-game-maker.html' }
        ],
        content: 'The Game Maker is where you pick a genre, press Start and get a real game you can change, save and download. This update makes the parts you touch most feel stronger, without changing how any of it works.\n\nRules can do a lot more. A rule can repeat, wait for a cooldown, start after a timer, or set a variable instead of only adding to it. You can group conditions with ALL and ANY, so a door can open only when two things are true at once. Older projects still open, and their rules still fire once, exactly as before.\n\nThe roguelike plays more like a dungeon should. Clearing a room no longer ends the run by accident, because the win now comes from clearing the dungeon itself. Power Picks wait until you have cleared the first room, so you meet the room before you meet a card menu.\n\nThe maker also opens faster. The game engine loads when you press Start instead of while the welcome screen is still drawing, which matters on a school laptop. When you export, your game is still one file, under 1.5 MB, and it still opens offline with your code, achievements, cutscenes, boss fights and placed objects inside.\n\nThere are quieter improvements too. You can place and move objects on the map, continue from a checkpoint, undo and redo your changes, and save the whole project. Captions, reduced motion and an assist option help more players follow what is happening, and every genre can export and start again.\n\nTry a small idea this week: make a key that opens a door only after you have collected two stars. That is a rule with a condition group and a variable, and it takes about a minute to build.'
    },

    {
        id: 521,
        date: '20 October 2026',
        tag: 'tools',
        emoji: '🚀',
        title: 'Eleven 3D build projects, now in one friendly home',
        excerpt: 'The 3D builders live in one place, load faster, work better on a phone, and share their models as a ready-to-open bundle.',
        image: '/assets/devlog/521-workshops-3d-builder.webp',
        links: [
            { label: 'Start building', href: '/workshops/3d-builder.html' },
            { label: 'Try the Voxel Studio', href: '/workshops/voxel-studio.html' }
        ],
        content: 'The 3D builders have moved into one home. Pick a project such as a rocket, a robot, a castle or a ship and build it in your browser, then export a real model as OBJ, GLB, STL or FBX. Everything that used to be spread across many pages now sits together, and your saved work loads straight back in.\n\nOn a phone the builder now shows the preview first, with clear step buttons and controls you can actually reach. We also moved onto a newer 3D engine underneath, so scenes load faster and look cleaner. Every model can be downloaded as a bundle with the model, a short readme and a preview picture, ready to drop into Godot, Unity or Blender.\n\nTwo new makers join the family. The Voxel Studio lets you build with cubes and export a Minecraft setblock file. The 3D World Builder lets you block out walls, floors, ramps and pillars on a ground grid and export a level you can open in a real engine.\n\nNothing here needs an install or an account to start.'
    },

    {
        id: 520,
        date: '20 October 2026',
        tag: 'update',
        emoji: '🧭',
        title: 'A home for every engine, and workshops that cheer you on',
        excerpt: 'New engine hubs gather every workshop for Godot, Scratch, Roblox and more, plus hints, sound, streaks and a new Cyber Defender workshop.',
        image: '/assets/devlog/520-workshops-engine-godot.webp',
        links: [
            { label: 'See the Godot hub', href: '/workshops/engine-godot.html' },
            { label: 'Play Cyber Defender', href: '/workshops/cyber-security.html' }
        ],
        content: 'Every engine now has a home. There is a hub page for Godot, Scratch, Roblox, Unity, Python, JavaScript and more, and each one gathers every workshop for that engine in one place, with a difficulty badge and a progress bar to show how far you have come.\n\nThe workshops themselves are friendlier. If you get stuck, a hint now appears in tiers, so you get a nudge before the full answer. You can bookmark a step and leave yourself a note. A quiz can be undone if you change your mind. There are gentle sound effects, a read-aloud option for any step and a streak counter for the days you keep learning. A new My Achievements page collects your badges, milestones and collectibles in one place.\n\nThere is also a brand new workshop. Cyber Defender is a Lumo-led cyber security workshop where you learn what cyber crime is, who the attackers are and how to stay safe online, with quizzes and a password strength builder along the way.\n\nAll of it runs in a browser on a school computer, with nothing to install.'
    },

    {
        id: 519,
        date: '20 October 2026',
        tag: 'site',
        emoji: '🍎',
        title: 'For Grown-ups: a curriculum map and a safeguarding sheet',
        excerpt: 'A new For Grown-ups home gathers free, no-install lessons, maps workshops to the KS2 and KS3 curriculum, and adds a printable safeguarding sheet.',
        links: [],
        content: 'Grown-ups now have a home of their own. The For Grown-ups page gathers ready-made lesson plans, each with an age range, a time estimate and a printable copy, and links straight into the workshop it uses.\n\nAlongside the plans there is a curriculum map that lines each workshop up against the KS2 and KS3 computing curriculum, so it is quick to see where a session fits. There is also a printable safeguarding sheet for the IT lead or DSL, in plain language. It sets out exactly what the site does and does not do: no accounts, no personal data needed to learn, work saved in the browser only, and no adverts on the website.\n\nThe For Grown-ups link now sits in the main menu, and a parent and grown-up guide covers how to get started at home or in a group. As ever, everything is free and works on school computers with no install and no admin rights.'
    },

    {
        id: 484,
        date: '18 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'First make: carry the homepage doodle into Pixel Studio\'s guided mission',
        excerpt: 'index.html: the Start making link now carries the homepage doodle. first-make.js: encodes the 8x8 grid into /tools/pixel',
        content: 'The homepage first-make canvas is a dead end: paint a doodle, click Start making, and you land on a blank Pixel Studio. Pixel Studio already reads a base64 #art= grid, but its first-mission mode skips that import and the parser only matches \'#art=\'. Make the homepage encode its 8x8 grid into the Start making link as \'#first-mission&art=<b64>\\'
    },

    {
        id: 445,
        date: '17 October 2026',
        tag: 'site',
        emoji: '🔎',
        title: 'Press Ctrl and K to jump anywhere in the studio',
        excerpt: 'A quick-switcher hops straight to any tool, game or workshop, and the Story Player can now be dropped into other pages and games.',
        image: '/assets/devlog/445-tools-story-editor.webp',
        links: [
            { label: 'Try the Story Player', href: '/tools/story-player.html' },
            { label: 'Write a story first', href: '/tools/story-editor.html' }
        ],
        content: 'There is now a quick way to move around the studio. Press Ctrl and K together (Cmd and K on a Mac) on any page and a search box opens. Start typing and it finds any tool, game, workshop or page. Press Enter to go straight there. It is the fastest way to reach what you want without hunting through menus.\n\nStories can travel too. The Story Player has a new embed mode, so a branching story you wrote in the Story Editor can be dropped into another page or into a game you are making. You can also export your story to Ink or Yarn Spinner, two formats that real game engines understand, if you want to build on it later.\n\nBoth work in a plain browser on a school computer, with nothing to install.'
    },

    {
        id: 444,
        date: '17 October 2026',
        tag: 'games',
        emoji: '🐍',
        title: 'Stardust Snake arrives, and the arcade gets a polish pass',
        excerpt: 'A classic snake game rebuilt for Stardust, plus smoother first runs and richer scenery across Highway Dodge, Crossy Crew and Nova Siege.',
        image: '/assets/devlog/444-games-stardust-snake.webp',
        links: [
            { label: 'Play Stardust Snake', href: '/games/stardust-snake.html' },
            { label: 'Browse the arcade', href: '/arcade.html' }
        ],
        content: 'Stardust Snake is a new game in the arcade. You guide a trail of stardust through the night sky, collect fallen stars and grow your constellation. It is the classic snake game you know, dressed for our universe, and it runs in the browser with nothing to install.\n\nA few arcade favourites had a careful polish at the same time. Highway Dodge now has missions to chase, a car shop and a gentler first run, so a new player gets a fair start. Crossy Crew has richer scenery and more variety on every road. Nova Siege has bigger sprites and a proper fullscreen field. We also fixed a crash that could stop Highway Dodge loading on some screens.\n\nEverything still saves on the device, so you can close the tab and pick up where you left off with no account.'
    },

    {
        id: 446,
        date: '16 October 2026',
        tag: 'tools',
        emoji: '🧰',
        title: 'Save it once, open it anywhere: the tools start talking to each other',
        excerpt: 'A shared save format and a new Minecraft Skin Editor, so your work can move between the Pixel Studio, Sprite Animator, Arcade Game Maker and more.',
        image: '/assets/devlog/446-tools-pixel-studio.webp',
        links: [
            { label: 'Open the Minecraft Skin Editor', href: '/tools/minecraft-skin-editor.html' },
            { label: 'Open the Pixel Studio', href: '/tools/pixel-studio.html' }
        ],
        content: 'The making tools now share a common save format. Each tool exports a small file that any other tool can read, so a sprite you draw in the Pixel Studio can go straight into the Arcade Game Maker, and your work is never trapped in one place. There is one downloadable project bundle with an Open in button that hands your project to another tool in a single click.\n\nThere is also a brand new tool. The Minecraft Skin Editor lets you paint a 64x64 skin pixel by pixel, preview it on a spinning 3D player and export a PNG, all in the browser.\n\nSeveral tools grew up. The Pixel Studio can export for real engines such as GameMaker, Defold and Phaser, and it holds much bigger sprites and tilesets. The Audio Studio exports OGG files and exact loop lengths. The Particle Designer exports effects for more engines. The Code Snippet Generator now speaks Phaser and GameMaker as well as JavaScript, Python and C++. The Icon, Logo, Palette and Screenshot tools save and reimport their files.\n\nEvery tool also autosaves, keeps a share code and starts you off with a ready-made template. As always, it all runs in the browser with no install and no account.'
    },

    {
        id: 443,
        date: '13 October 2026',
        tag: 'games',
        emoji: '🐹',
        title: 'Critter Whack arrives, and the arcade gets a polish pass',
        excerpt: 'There is a new game in the arcade, plus friendlier first runs, clearer goals and calmer controls across some firm favourites.',
        image: '/assets/devlog/443-games-critter-whack-page.webp',
        links: [
            { label: 'Play Critter Whack', href: '/games/critter-whack.html' },
            { label: 'Browse the arcade', href: '/arcade.html' }
        ],
        content: 'There is a new game in the arcade. Critter Whack asks you to read the ranger clue, then send each critter to the right home. It is quick to learn and runs in the browser with nothing to install.\n\nAlongside it, some favourites had a careful polish pass. Arcane Citadel now has a pause button, a gentler Calm mode and a first-run coach, so a new player gets a fair start. Nova Siege, Ember Smash, Echo\'s Swim and Highway Dodge each got a smoother opening, clearer goals and larger, calmer controls for phones and tablets.\n\nEverything still saves on the device, so a learner can pick up where they left off with no account.'
    },

    {
        id: 442,
        date: '13 October 2026',
        tag: 'update',
        emoji: '🛠️',
        title: 'Build in the browser, then edit the real code',
        excerpt: 'The game studios now let you change the code while the game runs, and drag pieces straight into the world.',
        image: '/assets/devlog/442-tools-arcade-game-maker.webp',
        links: [
            { label: 'Open the Arcade Game Maker', href: '/tools/arcade-game-maker.html' }
        ],
        content: 'The browser game studios have grown up. You can now edit the code while the game is running and watch your change happen straight away, so you can make the player faster, add a jump or try a new idea without starting over.\n\nThere is also a drag-and-drop world, so you can place platforms, blocks and scenery with your mouse or finger and see them appear in the game. It is the same making, just with more room to experiment.\n\nAs always, it works in a plain browser on a school computer, and nothing needs to be installed to begin.'
    },

    {
        id: 441,
        date: '13 October 2026',
        tag: 'site',
        emoji: '🖼️',
        title: 'Publish your game to the Community Gallery',
        excerpt: 'Finish a game in the Arcade Game Maker and you can now send it in. A new Community Gallery brings learner games together in one place.',
        image: '/assets/devlog/441-pages-gallery.webp',
        links: [
            { label: 'Visit the Community Gallery', href: '/pages/gallery.html' },
            { label: 'Make a game to share', href: '/tools/arcade-game-maker.html' }
        ],
        content: 'When you finish a game in the Arcade Game Maker, there is a new Publish button. Send your game in and it can appear in the Community Gallery, a new page that gathers games made by young creators in one place.\n\nEvery game is looked at before it goes up, so the gallery stays friendly and safe. You can browse what other people have made, play their games and borrow an idea or two for your own.\n\nEvery game starts with one small idea. Yours could be next.'
    },

    {
        id: 440,
        date: '12 October 2026',
        tag: 'site',
        emoji: '🧭',
        title: 'Guides for every engine, and the best free tools',
        excerpt: 'New beginner guides for GameMaker, Pico-8, C++ and Java, plus a roundup of the best free game making tools, so every young maker can find the right starting point.',
        image: '/assets/devlog/440-learn-index.webp',
        links: [
            { label: 'See all the guides', href: '/learn/' },
            { label: 'Best free tools for kids', href: '/learn/best-free-game-making-tools-for-kids.html' }
        ],
        content: 'Step into any game engine and there is now a friendly guide waiting. Alongside the existing guides for Scratch, Minecraft, Roblox, Python, Godot and Unity, we have added GameMaker, Pico-8, C++ and Java. Each one starts with a single small game you can finish, then builds up from there.\n\nWe have also added a roundup of the best free game making tools for kids, and a single Guides hub that gathers everything in one place. If you are not sure where to begin, the roundup ranks the options by age and interest, and the hub lets you browse them all.\n\nEvery guide links straight into real workshops on the site, so a reader can go from reading to making in a couple of clicks. Nothing needs an account to start.'
    },

    {
        id: 439,
        date: '12 October 2026',
        tag: 'site',
        emoji: '✉️',
        title: 'Share what you make, and get a new idea each week',
        excerpt: 'You can now share a finished workshop with one tap, and there is a simple newsletter sign-up on the home page if you would like a fresh project idea every week.',
        content: 'When you finish a workshop, there is a new Share button on the finish screen. Tap it and you can send the workshop to a friend, or copy a link to show someone what you built. On a shared school computer, that link is the easiest way to keep a record of what you made.\n\nWe have also added a newsletter sign-up to the home page. One short email a week, with a fresh workshop, an idea to try, and a look at what is new in the studio. It is free, there is nothing to install, and you can unsubscribe whenever you like.\n\nFinally, the menu and the footer now have a Guides link, which takes you straight to every beginner guide on the site.'
    },

    {
        id: 438,
        date: '12 October 2026',
        tag: 'site',
        emoji: '📚',
        title: 'New beginner guides: Minecraft, Roblox, Unity and more',
        excerpt: 'Five new free guides help a complete beginner build their first real game, from Scratch and Minecraft to Roblox, Python, Godot and Unity.',
        content: 'We have added a set of free beginner guides, each one taking a complete beginner from a blank screen to something they can play. There is a guide for Minecraft modding, one for Roblox Studio, and one for Unity, plus a friendly guide called How to Make a Game for Kids that helps a parent or grown-up choose a first step.\n\nThere is also Coding for Kids, which shows the path from drag-and-drop blocks in Scratch all the way to real code in Python and C#. And if you cannot decide between the two big ones, Roblox vs Minecraft explains how they differ and which to try first.\n\nAll of the guides now live together on one page. Open the Guides link in the menu, or visit the Guides hub, and pick the path that matches what you already love. No installs, and no account needed to start.'
    },

    {
        id: 435,
        date: '10 October 2026',
        tag: 'games',
        emoji: '🚀',
        title: 'VoidRush: a chase-the-sun rebuild',
        excerpt: 'VoidRush has been rebuilt as a chase-the-sun runner with five handcrafted sectors, a first-run coach, a sunlight bar and a void tide.',
        image: '/assets/devlog/435-games-voidrush.webp',
        links: [
            { label: 'Play VoidRush', href: '/games/voidrush.html' }
        ],
        content: 'VoidRush has been rebuilt as a chase-the-sun runner. Instead of a fuel tank and a monster in the dark, you fly through five handcrafted sectors, steering around void blocks, chaining boost gates and collecting sun shards to keep your light alive. The run ends at the Dawn Gate, and how you play on the way decides your rank.\n\nWe made the first go friendlier. New players get a short welcome card that explains steering, floor-skimming and sunlight before they set off. A sunlight bar shows your light dipping, and a grade meter shows how close you are to the next rank. When your light runs low a void tide rises from the bottom of the screen, so staying low gets risky and climbing becomes the smart move.\n\nIt works better on the devices learners actually have. On phones and tablets an on-screen pad lets you steer without dragging, the game respects reduced-motion and high-contrast settings, and it does less work each frame so older school laptops keep a steady pace. Progress still saves on the device, no account needed.'
    },

    {
        id: 358,
        date: '3 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Nova Siege: a remastered space shooter for the Arcade',
        excerpt: 'A classic arcade space shooter rebuilt for the browser, with touch controls, stage bosses and permanent ship upgrades.',
        image: '/assets/devlog/358-games-nova-siege.webp',
        links: [
            { label: 'Play Nova Siege', href: '/games/nova-siege.html' }
        ],
        content: 'Nova Siege began as a tribute to the old top-down space shooters and grew into one of the fullest games in the Arcade. You pilot a pixel ship with a drag of your finger or the arrow keys, dodge incoming waves and hold the line against a galactic army. Every few waves a stage boss blocks the gate. The new part is what you carry forward: credits you bank each run pay for permanent ship upgrades, and there are unlockable hulls, skins and weapons to work toward. Pip calls you in as pilot. No download, no account, just open the page and fly.'
    },

    {
        id: 357,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'One shared engine behind every interactive workshop',
        excerpt: 'The step-by-step workshop format now runs on a single reusable engine, so every lesson has the same canvas, quizzes and code editors.',
        content: 'Our workshops all follow the same shape: read a step, try the code, see it run in a live canvas, then answer a quick check before moving on. That shape was written fresh in each workshop, which made it slow to fix and easy to let drift. We pulled it into one shared engine. Now each workshop only supplies its steps, and the engine handles the layout, the progress bar, the code editors, the fill-in-the-blank exercises, the quiz gates and the download button. One fix now improves every workshop at once, and new workshops can be built in a fraction of the time.'
    },

    {
        id: 356,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'Biscuit Tin: a bigger, safer quality update',
        excerpt: 'Save-code hardening, three new systems and a full test pass for the Biscuit Tin Clicker app.',
        content: 'This update made Biscuit Tin Clicker sturdier and more fun at the same time. On the safety side we fixed a risk where a shared save code could be used to tamper with a save, closed an exploit in an event reward, and stopped prestige prizes from being paid for a season that was never played. On the fun side we added three systems: Starter Kits that let you pick a patron at the start of each New Season, Rush Hour bursts that reward steady tapping, and Wishes as a sparkle sink unlocked through Goals. The whole app now runs a full automated test pass before every release.'
    },

    {
        id: 355,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'Cozy Cafe Match: cafe days, weather and a daily special',
        excerpt: 'A cosy update that gives each day its own mood, a rotating special order and a tidier mobile layout.',
        content: 'Cozy Cafe Match now feels more like a real little cafe. Each day is a session with its own rhythm, and the cafe follows your actual local time and weather, so a rainy Tuesday looks like one. There is a new Today\'s Special to build toward each day, friend unlocks with their own story pages, and Prestige perks that stack as you play on. We also rebuilt the mobile play screen so everything you need sits comfortably within reach. It stays gentle: no timers that rush you, no account needed.'
    },

    {
        id: 354,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'A first hands-on puzzle in every workshop track',
        excerpt: 'Every language track now opens with a drag-to-order coding puzzle so the very first step is active, not reading.',
        content: 'The hardest part of following a coding workshop is staying awake through the first explanation. So we changed how each track begins. The opening workshop for every language now starts with a Parsons puzzle: you drag scrambled lines of code into the right order and watch it click. It is a gentle way to meet the syntax before writing any, and it gives that first small win quickly. This covers the opening episode for JavaScript, Python, C++, GameMaker, Java, MUGEN, Unreal, Scratch, Roblox, Godot, GDevelop, Defold, PICO-8, Unity and Minecraft.'
    },

    {
        id: 353,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'New interactive lesson parts: playground, puzzle and demo',
        excerpt: 'Workshops gained a live code playground, drag-to-order puzzles and embedded demos built on a shared, dependency-free engine.',
        content: 'We added three new ways to learn inside a workshop. A live code playground lets you run and change code right on the page. A Parsons puzzle asks you to drag lines into order. Demo embeds drop a playable example beside the lesson so you can see the goal before building toward it. All three live in one small shared file with no external dependencies, and they are backward compatible, so nothing already published had to change.'
    },

    {
        id: 352,
        date: '2 October 2026',
        tag: 'tools',
        emoji: '🔧',
        title: 'Pixel Studio gets a calmer desktop workspace',
        excerpt: 'The PC layout of Pixel Studio is decluttered so the drawing tools sit front and centre instead of fighting for space.',
        image: '/assets/devlog/352-tools-pixel-studio.webp',
        links: [
            { label: 'Open Pixel Studio', href: '/tools/pixel-studio.html' }
        ],
        content: 'Pixel Studio was getting cramped on desktop: the left panel held far more than its space allowed and repeated export buttons that already lived elsewhere. We tidied it. Duplicate save and export controls are gone, secondary groups fold away until you need them, the top bars are tighter, and the first-visit welcome no longer stacks on top of the guide and mission bars. Everything works exactly as before, it just breathes. The mobile layout is unchanged.'
    },

    {
        id: 351,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'Biscuit Tin Clicker heads to the store',
        excerpt: 'The first full store submission build for Biscuit Tin Clicker, packaged, tested and ready.',
        content: 'Biscuit Tin Clicker is now a proper app, not just a web page. We prepared the first real store release: a signed build, fresh screenshots and an updated store listing, plus a privacy page that explains what the app does and does not collect. The rewarded ad unit is a real one and the game stays playable with ads switched off. It carries the save data and progress you would expect, entirely on your own device.'
    },

    {
        id: 350,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'RustFall: every perk now actually does something',
        excerpt: 'A deep audit found eight upgrades that quietly did nothing, and all eight are fixed.',
        content: 'Players trust upgrades to change how a run feels, so we checked every one. A full audit of RustFall\'s shop items, relics, perks, mutations and combos found eight that were doing nothing at all, including Retaliator, Phantom Cloak, Frost Nova and several others. All eight are now wired up and working. We also gave the game a proper rewarded-ad setup for test builds and added a check that fails the build if a future upgrade is defined but never used, so this cannot quietly happen again.'
    },

    {
        id: 349,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'Sky High With Friends: the v4.2 release',
        excerpt: 'A polish release with a parallax sky, weightier steering and new cosmetics, stamped and shipped.',
        content: 'This release rounded up a visual and feel pass into one clean version. The sky now has layered floating islands that drift at different depths, steering has a touch more weight so climbing feels deliberate, and there are new hats and skins to unlock. We bumped the version and rebuilt every release artifact in step, so the number you see in game matches the store and the website. It is the same friendly climb, just nicer to look at and nicer to control.'
    },

    {
        id: 348,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'Sky High With Friends: parallax, steering and cosmetics',
        excerpt: 'A visual and feel pass adding depth to the sky, better steering and new things to wear.',
        content: 'We spent this pass on how the game feels moment to moment. The background gained multi-depth floating islands with a different tint per zone, so the climb reads as moving through places rather than past a flat colour. Steering got an ease-in response and smoother velocity, which makes small corrections easier. On top of that we added platform shadows, coin glints and a set of hats and skins. All of it is cosmetic or feel: the game plays the same, it just looks and handles better.'
    },

    {
        id: 347,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'Making sure the privacy page matches the app',
        excerpt: 'A check that the public privacy page is live and accurately describes what the app collects.',
        content: 'Before an app reaches a store, its privacy page has to be reachable and has to tell the truth about the app. We made sure the Sky High With Friends privacy page is live and that its wording matches what the game actually does: rewarded ads, saves kept on your own device, and no accounts. The page was also renamed to match the game\'s final name so the two are easy to connect.'
    },

    {
        id: 346,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'A store page that matches the game you play',
        excerpt: 'The store listing and screenshots were refreshed so they show the current release, not an old one.',
        content: 'A store page that shows an old version is a quiet way to lose trust, so we refreshed it. The listing now names the current release, points to the right upload, and carries new screenshots taken from the latest build so the parallax sky and new cosmetics are visible before anyone installs. The written description was updated to match too.'
    },

    {
        id: 345,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'The website game catches up with the app',
        excerpt: 'The browser version of Sky High With Friends now matches the latest app release.',
        content: 'The app build is the source of truth for Sky High With Friends, which means the website version can fall behind if it is not synced. It had drifted a version or two, so we reverse-synced it from the latest build. Players who open the game in a browser now get the same parallax sky, steering feel and cosmetics as the app, and the version number matches.'
    },

    {
        id: 344,
        date: '2 October 2026',
        tag: 'apps',
        emoji: '🔧',
        title: 'One name everywhere: Sky High With Friends',
        excerpt: 'Every part of the release now uses the game\'s final name, from the store page to the app itself.',
        content: 'The game had picked up a couple of names along the way, which is confusing for anyone trying to find it. We settled on Sky High With Friends and aligned everything to it: the store page, the release files, the app name inside the game and the privacy page. One game, one name, wherever you meet it.'
    },

    {
        id: 343,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Cozy Cafe Match: a kinder story and pace',
        excerpt: 'The app\'s story was restructured into a clear arc with gentler late-game pacing and a calmer mode.',
        content: 'Cozy Cafe Match is a story as much as a game, so this update focused on the reading experience. The 20-chapter main arc stays numbered, and the 10 discovery chapters now appear as unnumbered Interludes, with the big reveal kept near the end. The late-game goals were eased so the ending is reachable without grinding, a calm mode turns down the pressure, and the app now supports older Android phones. It is the same cosy cafe, told more clearly.'
    },

    {
        id: 342,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'A newsletter signup you can actually find',
        excerpt: 'The newsletter signup now appears in the shared footer and homepage instead of being quietly reachable by direct link only.',
        content: 'The newsletter worked, but you could only find it if you already knew where to look. We added a signup to the shared footer so it appears across the whole site, including the homepage, and rebuilt the newsletter page on the same shared layout as everything else. One email a week, no spam, and you can unsubscribe any time.'
    },

    {
        id: 341,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Fixing garbled text on the games hub',
        excerpt: 'Every emoji and separator on the games page had turned into broken characters. Now they read properly.',
        content: 'The games hub had a text encoding problem: emoji and the small dot separators were showing up as a mess of broken characters across the hero, the filter buttons and the game cards. We re-saved the page with the correct encoding so every symbol reads the way it should. It is a small thing that made the whole page look broken, and now it does not.'
    },

    {
        id: 340,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Fixing a dead menu button in Gem Match',
        excerpt: 'The hamburger menu on Gem Match threw an error on mobile. Now it opens.',
        content: 'On phones the Gem Match menu button did nothing when tapped, because it was looking for a page element under the wrong name and failing quietly. That meant mobile players could not navigate away from the game. We pointed it at the right element and checked the menu opens and closes on a phone.'
    },

    {
        id: 339,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Fixing the buy buttons in Biscuit Tin Clicker',
        excerpt: 'The x10, x100 and Max buttons in the clicker game were broken, so you could only ever buy one helper at a time.',
        content: 'In Biscuit Tin Clicker the quantity buttons were quietly damaged: a stray label had been spliced into their value, so the game read a nonsense number whenever you pressed x10, x100 or Max. The result was that you could only ever buy one helper at a time, which breaks the whole scaling part of an idle game. We repaired the buttons and confirmed each quantity buys the number it says.'
    },

    {
        id: 338,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'Repairing broken code in four Roblox workshops',
        excerpt: 'A ghost that never chased, a boss that stopped early and other broken examples in the Roblox lessons, all fixed.',
        content: 'The Roblox workshops are meant to hand learners working code, so a broken example is worse than no example. An audit found several: a horror-workshop ghost whose chase code was missing a minus sign so it never moved, an adventure boss with the same problem, a tycoon example with a broken value assignment and a pirate cannon with duplicated code. We fixed each one so the lesson code runs as the notes describe.'
    },

    {
        id: 337,
        date: '2 October 2026',
        tag: 'tools',
        emoji: '🔧',
        title: 'Making the Design Worksheet work on tablets',
        excerpt: 'The Design Worksheet only responded to a mouse. It now works with touch too.',
        content: 'The Design Worksheet is a drag-based planning tool, but it only listened for mouse events. On a phone or tablet the controls did nothing, which rules out most school devices. We switched it to pointer events, which cover mouse, touch and stylus, and checked it at phone width.'
    },

    {
        id: 361,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'The little icons that make a site feel finished',
        excerpt: 'Adding the standard favicon and home-screen icon so bookmarks and saved pages look right.',
        content: 'Small touches matter for trust. The site did not have the standard favicon or the home-screen icon that phones look for, so bookmarks and saved web pages showed a blank or generic tile. We added them so a page you save looks like JVDesignStudio wherever it lands.'
    },

    {
        id: 360,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Making the offline and 404 pages light',
        excerpt: 'The error and offline pages were downloading multi-megabyte images. They now use small ones.',
        content: 'The offline and 404 pages are the ones people see when something has gone wrong, and they were quietly heavy: each pulled a multi-megabyte character image. On a weak school connection that is exactly the wrong time to be slow. We swapped them to the small web versions of the same art, with the big file only as a fallback, so these pages load instantly.'
    },

    {
        id: 334,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Call of the Cards: one fortress, one crown',
        excerpt: 'The tabletop card game was reshaped into a single finished quest you can complete in one sitting.',
        content: 'Call of the Cards was built as a full tabletop campaign, racing to five victory points across a rotating quest board. That is great at a table over an evening, but too long for a quick browser session. We reshaped it into one quest, Storm the Fortress: a single goal, a pre-dealt hand, and a clean win or loss in a few minutes. The strategy is still there, you just reach the ending instead of reading a rulebook first.'
    },

    {
        id: 333,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Arcane Citadel: hold one night at the gate',
        excerpt: 'The endless roguelite was cut back to one complete night with a real ending.',
        content: 'Arcane Citadel had grown into an endless tower defence with a huge upgrade shop and boss after boss. That depth is fun, but it also meant a run had no obvious finish. We cut it to one night: a fixed element, one arena, three waves, then Malgrath at the gate. Win and you see the Citadel hold. Lose and you see exactly what gave way. Same spells, same tension, now with a beginning, a middle and an end.'
    },

    {
        id: 332,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Theme Park: one festival night',
        excerpt: 'The park simulator was refocused into a single festival night with a clear verdict at closing time.',
        content: 'The Theme Park builder was a five-day season with a research tree and a stack of goals. We reshaped it into one Festival Night: the paths and a ride are already there, you have a small budget and three build choices, and you press Open Gates once. At closing you get a verdict on how the night went and a chance to try again. It keeps the planning and the guests without asking for a whole week.'
    },

    {
        id: 331,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Keeping the numbers on the site honest',
        excerpt: 'The counts shown across the site were out of step with the real files. They now match.',
        content: 'Several pages quote how many workshops, games and tools we have, and those numbers had drifted from what is actually on the site. We rebuilt the generated data that feeds those counts so every page agrees with the real files, and set it up so the numbers refresh when the site is built rather than being typed by hand.'
    },

    {
        id: 330,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Pastry Match: one order, served and closed',
        excerpt: 'The bakery shift was reshaped into a single order you can fill, finish and walk away from.',
        content: 'Pastry Match played like a never-ending shift, with a patience bar and a queue that pushed you to keep serving. We reshaped it into one order: read the customer\'s box, swap the pastries into the shape they asked for, watch the combo build, and hand it over. Then it is done, with a result screen and a reason to try for a better one. A few minutes, a small win.'
    },

    {
        id: 329,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Stardust Ruins: one ruin, one relic, one way out',
        excerpt: 'The ten-room puzzle ladder became one complete ruin you can solve and leave.',
        content: 'Stardust Ruins was built as a ladder of ten symbol rooms with unlocks between them, which meant finishing it took several sessions. We cut it to one ruin: read the clues, work the switch room in the right order, take the relic and open the way out. It is the same quiet puzzle thinking, delivered as one complete thing.'
    },

    {
        id: 328,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Echo\'s Casebook: one case, solved and closed',
        excerpt: 'The six-case deduction ladder became one complete mystery with a real conclusion.',
        content: 'Echo\'s Casebook was a ladder of six cases with unlocks between them. We reshaped it into one case you can open, read and close: the evidence is on the board, the suspects are listed, you cross out what the clues rule out, and you accuse only when the clues agree. A satisfying conclusion in a few minutes instead of a long commitment.'
    },

    {
        id: 327,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Garden Defense: five waves and a saved garden',
        excerpt: 'The open-ended wave ladder was cut to five waves with a clear, saved-garden ending.',
        content: 'Lumo\'s Garden Defense was a wave ladder that asked you to survive ten waves and then pushed you into an endless high-score chase. We cut it to five waves with a real ending: hold the line, and at dawn the garden is saved. The plant choices and the sunlight juggling are all still there. It is the same strategy, now with a finish line a child can actually reach.'
    },

    {
        id: 326,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Backpack Quest: one dungeon run with a boss ending',
        excerpt: 'The roguelite was reshaped into a single dungeon run that ends with a boss you can beat.',
        content: 'Backpack Quest was a roguelite with a run ladder, relics and room choices. We reshaped it into one short dungeon run: pack what fits into the shaped slots, build your adjacency combos, open one door and face the Ancient Golem. Win or lose, you get a clear result and a reason to repack and try again. The planning is intact, the endless ladder is gone.'
    },

    {
        id: 325,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Bubble Pop Galaxy: one tiny colour mission',
        excerpt: 'The star-ranked sector climb became a single complete colour mission.',
        content: 'Bubble Pop Galaxy was a sector climb with saved star progress, which is a lot to ask of a five-minute break. We shaped it into one colour mission: read the goal, clear the board using the one special bubble the mission calls for, see your stars and score. It keeps the cascades and the satisfying pops, and gives you a finished mission instead of an open climb.'
    },

    {
        id: 359,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Candy Kingdom: one complete first adventure',
        excerpt: 'The kids tabletop RPG was trimmed into a single finished adventure under five minutes.',
        content: 'Candy Kingdom is a gentle tabletop roleplay for younger players, but the browser version asked for five scenes at once. We cut it to one finished adventure: a single problem to solve, a hero choice that matters because the clue names a stat, one dice roll with a small bonus, then a clear ending with stars and a replay. The party spirit stays, the long sitting does not.'
    },

    {
        id: 323,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Marble Run Lab: a five-minute story run',
        excerpt: 'The 3D marble builder was reshaped into a single mission course with a clear finish.',
        content: 'Marble Run Lab now plays as one small story. You orbit a 3D track with Lumo, place ramps, turns, drops and boosters, then launch the marble through one mission course against a five-minute timer. When it reaches the catcher you get a clear finish screen. The building and the physics are the point, and you get to see your course work without grinding for parts.'
    },

    {
        id: 322,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Pixel Pet Arena: a five-minute story run',
        excerpt: 'The pet creator and battler became a single short league you can win in one sitting.',
        content: 'Pixel Pet Arena is our creator-meets-battler: draw a pixel pet, look after its mood and energy, train one stat, then battle. We shaped it into one short league, three rivals and a clear finish in about five minutes, with Pip cheering you on. Your drawing choices matter to how the battles go. Draw, care, train, battle, done, and a reason to build a better pet next time.'
    },

    {
        id: 320,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'A five-minute promise on every arcade card',
        excerpt: 'Every arcade game now says what you do and when it finishes, and fifteen action games were rebuilt to keep that promise.',
        content: 'The Arcade had grown to forty games, and too many of them did not tell you what you were about to do or how long it would take. So we set one promise across the whole catalogue: every game card shows a short story hook, what you actually do, which character guides you, and that it finishes in five minutes or less. Then we made it true. Fifteen action games were rebuilt into small, finishable stories with a clear beginning, a guiding character and a real ending, trimming the endless and grind-heavy parts. A new player now always knows how to start, what they are doing, and when they are done.'
    },

    {
        id: 310,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Tidying the last arcade rough edges',
        excerpt: 'A final pass closing the remaining arcade issues: a missing printable, a canvas overflow and some curation drift.',
        content: 'This was a cleanup pass on the last loose ends in the Arcade. We fixed a card game that offered a printable that was not actually there, stopped a shooter canvas from overflowing its frame by a few pixels, and corrected some games that had drifted out of the curated order. Small fixes, but they are the kind that make the whole arcade feel cared for.'
    },

    {
        id: 306,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'Stress-testing the workshops from a blank start',
        excerpt: 'The Godot and Roblox guides were tested end to end, and Pixel Studio was hardened for offline school use.',
        content: 'A workshop is only as good as its ability to be followed by someone starting from nothing. We replayed the Godot and Roblox guides from a blank slate, fixing anything that assumed knowledge or skipped a step, and hardened Pixel Studio so it caches for offline use and exports reliably across desktop and tablet browsers. The goal is simple: a beginner should be able to finish without hitting a wall.'
    },

    {
        id: 305,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Clearing the unfinished things off the front page',
        excerpt: 'Broken or half-finished games and tools were hidden, and the homepage was stripped back to one clear idea.',
        content: 'The homepage had become a drawer of half-finished experiments, which made it hard to see what the site was actually for. We hid the broken and unfinished games and tools, reduced the homepage to one clear message about learning to make games, and moved the progress trackers and dev log out of the main journey. Fewer things, each of them done.'
    },

    {
        id: 304,
        date: '2 October 2026',
        tag: 'tools',
        emoji: '🔧',
        title: 'Making Pixel Studio reliable on school networks',
        excerpt: 'Pixel Studio was hardened so it works first click, offline and with a clean export on restricted machines.',
        content: 'Pixel Studio is often the first thing a learner opens, so it has to work on the locked-down computers schools actually use. We made sure it loads on first click with no install or admin rights, caches so it keeps working when the network drops, and exports your work cleanly on desktop and tablet. Anything that did not hold up was fixed or removed until it did.'
    },

    {
        id: 303,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'Beginner-proof workshop guides',
        excerpt: 'The Godot and Roblox guides were rebuilt so a complete beginner cannot get stuck.',
        content: 'For many families the workshops are the front door to the studio, so they have to be followable by someone who has never coded. We rebuilt the Godot and Roblox guides step by step, tested them with a fresh eye, and made sure the value for parents is clear on the page. If a step could confuse a beginner, it was rewritten.'
    },

    {
        id: 302,
        date: '2 October 2026',
        tag: 'brand',
        emoji: '🔧',
        title: 'Leading with what we do best',
        excerpt: 'The site now leads with coding and game-dev workshops, with books and mini-games grouped as a JV Universe.',
        content: 'Mixing games, workshops, art tools and picture books on equal footing left visitors unsure what the studio was for. We decided to lead with our strongest offer, coding and game development workshops, and gather the books and mini-games into a JV Universe section that acts as rewards and lore around that core. A clearer front door for everyone arriving.'
    },

    {
        id: 301,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'One clear thing to do on the homepage',
        excerpt: 'The homepage was cut back to a single primary action instead of a pile of competing ones.',
        content: 'The homepage was trying to offer everything at once: a quiz pop-up, daily challenges, several learning paths and the dev log, all competing for the same click. We cut it back to one primary action, start your first free workshop, and moved the extras to their own pages. It is now obvious what to do first.'
    },

    {
        id: 300,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'A clear path for kids, and a clear path for parents',
        excerpt: 'The site now splits its two audiences instead of talking to children and adults on the same page.',
        content: 'The homepage was speaking to children and to parents in the same breath, which served neither. We forked the journey: a Kids Hub that talks to the learner, and a Parents and Educators portal that covers safety, cost and fit. Each visitor now lands somewhere written for them.'
    },

    {
        id: 299,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Which engine should I start with?',
        excerpt: 'A plain-language page that compares the beginner engines and points you to the right first one.',
        content: 'The most common beginner question is which engine to learn first, so we answered it properly. The new page compares Godot, PICO-8, Defold, Roblox and Scratch in plain language: what age each suits, how hard it is, and what you end up making. It then walks you to a recommendation instead of leaving you to guess.'
    },

    {
        id: 297,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'Fixing the streak feedback across the workshops',
        excerpt: 'Thirty-two workshops showed the same feedback no matter how long your streak was. Now the streak shows.',
        content: 'Doing well in a workshop builds a streak that boosts your XP, but thirty-two of the workshops were showing the same on-screen message whether your streak was two or twenty. We moved them onto the shared engine so the streak is visible and the praise matches the effort. Small thing, but it is the difference between a reward and a decoration.'
    },

    {
        id: 296,
        date: '2 October 2026',
        tag: 'games',
        emoji: '🔧',
        title: 'Making two arcade games readable by screen readers',
        excerpt: 'Garden Defense and Star Connect now announce what is happening out loud, not just on the canvas.',
        content: 'Two of our canvas games were completely silent to screen readers: wave changes, wins, losses and level completions happened only as pixels. We added hidden live regions so a screen reader announces each wave and the final result, and gave the games proper labels on their controls. It is the last piece of the site\'s first accessibility pass, and it means these games can be played by ear, not just by eye.'
    },

    {
        id: 295,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Ember shows you around every creator tool',
        excerpt: 'Each creator tool now greets you once with a quick guide to its real controls, and a Help button to see it again.',
        content: 'Opening a new tool and not knowing where to start is the fastest way to give up. So Ember now gives a short first-visit tour on every creator tool, pointing at the controls that matter, with a Help button to bring it back if you forget. It shows once and then leaves you alone, which matters on a shared school computer where nobody wants a pop-up every time.'
    },

    {
        id: 294,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'Double-checking the Defold and PICO-8 example projects',
        excerpt: 'Verifying that the downloadable example projects actually run in their engines.',
        content: 'Some of our workshops ship a ready-made example project you can open in the engine. We had only verified the on-page lessons, not the native projects, so we went back and checked them properly, including whether the Defold save code uses a real save file and whether the PICO-8 examples match the engine\'s API. Several small fixes followed so the projects you download work when you open them.'
    },

    {
        id: 293,
        date: '2 October 2026',
        tag: 'tools',
        emoji: '🔧',
        title: 'Tidying the Bitmap Font Maker',
        excerpt: 'The font tool got clean labels, a proper skip link and a better mobile and export experience.',
        content: 'The Bitmap Font Maker is for turning letters into pixel fonts for game UI, but it had rough edges: garbled labels, a missing skip link and a cramped mobile layout. We cleaned all of it up and tightened the export so the font it hands you is ready to drop into a project. It now feels like a small, real piece of a developer pipeline rather than a demo.'
    },

    {
        id: 291,
        date: '2 October 2026',
        tag: 'tools',
        emoji: '🔧',
        title: 'Showing what each tool produces',
        excerpt: 'Every tool card now says what you get out of it, like a sprite sheet or a JSON file.',
        content: 'The Tools hub was organised by what each tool is for, but you still had to open one to find out what it actually gives you. Each card now carries a small badge naming its output, such as a PNG, a spritesheet, a GIF or a JSON file. It turns the hub into something you can scan and pick from rather than click through.'
    },

    {
        id: 290,
        date: '2 October 2026',
        tag: 'tools',
        emoji: '🔧',
        title: 'Pointing workshops at the right tool',
        excerpt: 'Workshop pages now surface the companion tool at the moment you need it.',
        content: 'We already mapped which JVDS tool pairs with which workshop, but the link only lived on the Tools hub. Now the individual workshop pages carry a small callout with the companion tool right where it helps, so when a lesson says "draw a sprite" the sprite tool is one tap away instead of a hunt across the site.'
    },

    {
        id: 289,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'One Pixel Studio, one place to start',
        excerpt: 'The two Pixel Studio pages were reconciled so there is a single clear entry point.',
        content: 'Pixel Studio had a working creator page and a separate landing page, and it was not obvious which one to start from. We made the live creator page the canonical one, checked the landing page for stale claims and duplicate metadata, and pointed the hub at the real thing. One tool, one doorway.'
    },

    {
        id: 288,
        date: '2 October 2026',
        tag: 'update',
        emoji: '🔧',
        title: 'Repairing the C++ workshop series',
        excerpt: 'The C++ series was missing from the catalog and four example solutions contradicted their own lessons.',
        content: 'The C++ game workshop series had two problems: it was not listed in the workshop catalog at all, so learners could not find it, and four of the "finished" example solutions did not match what their lessons taught. We added the series where it belongs and corrected the solutions so they agree with the lessons that lead to them. What you are shown and what you build are the same thing again.'
    },

    {
        id: 287,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Fixing low-contrast headings across the site',
        excerpt: 'A real contrast audit found many headings that were hard to read, and they are being fixed.',
        content: 'Some headings around the site were set in colours too close to their background, which makes them hard to read, especially for anyone with low vision. We ran a proper contrast check rather than guessing, and worked through the findings, adjusting headings and theme colours so text meets a readable standard on both light and dark backgrounds.'
    },

    {
        id: 285,
        date: '2 October 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Fixing the cookie and privacy links',
        excerpt: 'The cookie banner pointed at a page that did not exist, and analytics loaded before a choice was made.',
        content: 'Two consent problems: the cookie settings link pointed at an address that returned a not-found page, and some analytics loaded before a visitor had actually chosen. We pointed the links at the real privacy page, added a Cookie settings control to the shared footer, and made sure nothing that tracks you loads until you have said yes.'
    },

{
        id: 279,
        date: '1 October 2026',
        tag: 'games',
        emoji: '☕',
        title: 'Cozy Cafe Match v2.4: a bigger, cosier update',
        excerpt: 'Cafe days you can pause, real London weather in the window, a new Special to pick each day, and perks that make every fresh cafe play a little differently.',
        image: '/assets/devlog/cozy-cafe-match-v24-special.png',
        content: 'We just gave Cozy Cafe Match its biggest update yet, and the whole cafe feels calmer and warmer for it.\n\nA cafe day is now a proper little visit of about fifteen minutes, and the clock only runs while you are actually playing. Serve a guest or land a big combo and the day stretches out a little; put your phone down and it simply waits for you. There are still no fail states and no pressure.\n\nNew friends wander in during the back half of each week, and each one arrives with a new snack to match and a page of their story to read. The cafe light follows the real time over London, and the little window now shows the real weather there too. Tap the weather chip for a closer look at the day outside.\n\nEvery day now opens with a choice: a Today\'s Special. Pick one of three gentle twists, like Golden Hour that pays more but ends sooner, a Slow Morning that stretches a lazy day out, or a Feast Day with room for more guests. Prefer no twist at all? Just play it straight.\n\nAnd when you prestige into a brand new cafe, you now choose a permanent perk that stacks, so every cafe you run plays a little differently.\n\nWe also tidied the whole top of the screen, so your coins, your day and the weather are easy to read at a glance, and made Calm mode genuinely smooth for anyone who prefers less movement.'
    },

    {
        id: 147,
        date: '28 September 2026',
        tag: 'site',
        emoji: '🔧',
        title: 'Studio page refresh: accurate numbers, new sections, images, dev log post #78',
        excerpt: 'The studio page now shows accurate numbers, a refreshed timeline, cover art on the shelf, and a link to Discovery Sessions.',
        content: 'The About page has been updated with accurate workshop and game counts, a rewritten timeline, seven cover images on the shelf, a stats bar, a dev log preview and a new Discovery Sessions call-to-action. The Press page hero tags and Quick Facts have been brought up to date. The homepage and arcade now reflect the current game count, and stale references have been cleaned across the site.'
    },

    {
        "id": 336,
        "date": "16 September 2026",
        "tag": "update",
        "emoji": "🔮",
        "title": "CORRUPTED: A Roblox Workshop Where the Level Destroys Itself",
        "excerpt": "The ninth Roblox workshop is built around one idea: the level should not be there when you need it. Platforms disappear as you leave them, a neon wall closes...",
        "image": "",
        "url": "../workshops/roblox-corruption-obby-workshop.html",
        "content": "Every obstacle course asks two questions: can you reach the end, and can you do it fast enough? CORRUPTED adds a third one: will the level still be there when you get there?\n\nThis is the ninth episode in the My First Roblox Studio Game series, and it is aimed at students who have already done some Lua scripting and want to try something with real moving parts. The central mechanic is that platforms are not permanent. As you move forward through the course, each platform far enough behind you gets faded out using TweenService and then removed from the game. The course is eating itself as you run.\n\nWhat makes this work as a learning project is that it introduces one of the most useful patterns in Roblox development: the CollectionService tag system. Instead of writing one script for each platform, you give every destroyable platform a tag called Destroyable and write one script that finds and watches all of them. Add a platform to your level, give it the tag, and it automatically joins the destruction system. That is a very different way of thinking about code than beginners usually start with, and once it clicks it changes how you design everything.\n\nThe second mechanic is the Corruption Zone, a large glowing wall that moves toward you at a constant speed using TweenService. It does not teleport. It does not appear suddenly. It closes in. The tension that creates is different from a countdown timer because you can see exactly how far away it is. When it reaches you, a RemoteEvent fires from the server to your LocalScript, which flickers the screen between purple and cyan with a warning message before you respawn at the last checkpoint.\n\nThat connection between the wall and the screen effect is the most important concept in the workshop. The wall is a server-side object: everyone in the game sees it. The screen glitch is a client-side experience: only the caught player sees it. They talk to each other through a RemoteEvent, which is how Roblox separates things that all players share from things that only one player experiences. This distinction trips up a lot of intermediate Roblox developers and the workshop builds it into the mechanic so students encounter it naturally.\n\nThe final steps cover Heartbeat-driven movement with delta time, which is the correct way to make things move at the same speed on every device regardless of frame rate. There are also flickering platforms that randomly lose their collision, adding unpredictability to the back half of the course.\n\nThe visual style is entirely up to the student. The scripts work with any colours. But the workshop suggests a neon aesthetic, deep space colours and bright edges, because the premise of a glitching simulation suits it. Surfaces that look like they are about to fail.\n\nThe series now runs to nine episodes and covers the whole path from a blank baseplate to a working obstacle course with checkpoints, a leaderboard, destructive environments, and corruption effects."
    },
    {
        "id": 335,
        "date": "16 September 2026",
        "tag": "update",
        "emoji": "🛡️",
        "title": "New Workshop: Who Goes There? Build a 3D Co-op Game in Godot",
        "excerpt": "A brand new two-part Godot 4 workshop for ages 8 and up. Build a real 3D checkpoint game with a grown-up - scan visitors, manage the gate, and survive 10 day...",
        "image": "",
        "url": "../workshops/godot-gatekeeper-3d-part1.html",
        "cta": "Open Part 1",
        "content": "The newest workshop is here, and it's a big one.\n\nWho Goes There? is a two-part Godot 4 project for ages 8 and up, designed to be built with a grown-up. Over 17 steps across both parts, you go from an empty 3D scene to a fully working co-op checkpoint game. Visitors walk up to your gate. You scan their temperature, check if they look unwell, and decide: let them in or turn them away. Get it wrong and your checkpoint fails.\n\nPart 1 covers all the foundations: your first 3D scene, walking around in 3D space, connecting two players over a local network, building the scanning mechanic, and wiring up the gate levers. By the end you have a playable prototype you can hand to a sibling or parent and actually play together.\n\nPart 2 adds the game layer: a coin bank shared between both players, daily rent to pay, rules that get stricter as the days go on, and a proper win or lose ending on day 10. There is also a magnifying glass tool that reveals hidden clues the thermometer misses.\n\nThe workshop fixes several things that trip up beginners in Godot 4. The survivor character uses CharacterBody3D so Godot's area detection actually works. The gate checks both directions so letting a sick visitor through is penalised, not just blocking a healthy one. The game state that both players need to read lives in an Autoload so there are no cross-scene variable errors.\n\nBoth parts are free, no account needed, and work on any computer that can run Godot 4. The progress bar saves where you are so you can come back to it across sessions.\n\nFind Part 1 and Part 2 in the Godot section of the Workshops page."
    },
    {
        "id": 84,
        "date": "8 September 2026",
        "tag": "update",
        "emoji": "✳",
        "title": "A clearer welcome to the studio",
        "excerpt": "A warmer homepage with four clear starting points: Learn, Play, Create and Read.",
        "content": "The homepage now has one introduction and four clear destinations, with guidance for younger learners kept together below. Larger type, warm paper colours, soft green backgrounds and studio artwork give the page a more welcoming feel.\n\nRemoved repeated catalogue counts and broad free-content claims around books. Daily challenges, returning-learner progress and studio updates remain available. The mobile header and smaller content panels now fit narrow screens.\n\nChecked at 320, 390 and 1440 pixels, including the mobile menu, primary link, reduced-motion styling and browser errors. This is the first homepage design pass; the wider catalogue pages remain the next stage."
    },
    {
        "id": 83,
        "date": "7 September 2026",
        "tag": "update",
        "emoji": "🔄",
        "title": "Safer offline updates",
        "excerpt": "Website updates now preserve other apps’ caches and respect new script and stylesheet versions.",
        "content": "Improved the website service worker so an update removes only obsolete website caches. It also reads only its own cache, keeping other apps’ offline resources separate.\n\nNew script and stylesheet version URLs now fetch the requested version instead of matching an older cached file. Background refreshes remain active until their cache update completes. Pages without a .html extension now use the same fresh-page and offline-fallback behaviour as other website pages.\n\nA real-browser regression test reproduced the old cache-deletion problem and passed after the repair. It checks unrelated-cache preservation, versioned assets, background refresh, fresh navigation and offline fallback. Production rollout and checks with installed apps remain separate release checks."
    },
    {
        "id": 82,
        "date": "7 September 2026",
        "tag": "update",
        "emoji": "📚",
        "title": "Correct answers, smoother workshop progress",
        "excerpt": "Repaired quiz keys and fill-in answers across 12 Defold and PICO-8 workshops, with automated completion and saved-progress checks.",
        "content": "Reviewed all 119 quizzes across twelve Defold and PICO-8 workshops and corrected 109 answer keys. Six fill-in answers were also repaired, including the project filename, script component, collision operator and _init callback.\n\nClarified misleading question wording and related examples, including direction checks, button repeats and matching three gems.\n\nThe focused browser regression checks correct and incorrect answers, completes every step through the lesson controls, and verifies completion and XP after reloading. All twelve workshops passed, covering 119 quizzes and 57 blanks. This verifies the website lesson flow; running the example projects in their game engines remains a separate review."
    },
    {
        "id": 81,
        "date": "7 September 2026",
        "tag": "update",
        "emoji": "🔧",
        "title": "Keeping shared website features connected",
        "excerpt": "Progress tracking restored on 17 reference pages, shared challenge logic loading again, and press email links that work without a hosting-specific script.",
        "content": "This website update restores the shared weekly challenge helper and reconnects progress tracking on 17 reference pages, including the coding cheat sheets and starter guides.\n\nSky High now loads without requesting its native-app diagnostic helpers. The press page uses ordinary email links, and two leftover hosting-specific script requests have been removed.\n\nThe link checker now checks external script sources as well as other page links. Browser checks cover all 17 reference pages and the affected games and press page. Challenge rewards were checked for one-time awarding, persistence after reload and resetting an old weekly progress record.\n\nThe app bundles are a separate workstream; these changes are to the website."
    },
    {
        "id": 80,
        "date": "7 September 2026",
        "tag": "games",
        "emoji": "💥",
        "title": "World Collapse! A new Roblox glitch obby , from GDD to playable",
        "excerpt": "From a one-page GDD to a full 10-step workshop: a 30-second collapsing world, 3 worlds, coins & relics, enemies, trampolines and a time-freeze to save it. Pl...",
        "content": "A GDD landed as a PDF: a Roblox obstacle course where the world crumbles 30 seconds behind you. Today it is a real workshop you can build from start to finish.\n\nWorld Collapse! is now Episode 8 of My First Roblox Studio Game: 10 steps from empty Baseplate to a published glitch world. Step 4 is the heart , a moving Collapse Wall (Heartbeat + dt + Config.COLLAPSE_SPEED), Step 5 crumbles platforms behind it with TweenService and CollectionService tags, Steps 6-8 add enemies, boost/trampoline/pause-time, and a RenderStepped timer bar with screen shake. Win at the final green pad stops the wall and saves BestTime via OrderedDataStore.\n\nTo make it as easy as possible, every code block has a Copy button and the whole script pack is downloadable: 10 individual .lua files plus a ZIP at /downloads/roblox-collapse-scripts/. The workshop page, series hub and main workshop grid are updated, OG image is in place, search-index and sitemap are rebuilt, and dev-board counts now show 183 workshops.\n\nNext is playtesting with the actual 5-8 audience , if 30s is too savage, Config.COLLAPSE_SPEED 11 gives a gentle 45s. Build notes: Enable Studio Access to API Services for the leaderboard, test on the phone emulator, and keep Platforms Anchored until they are meant to fall."
    },
    {
        "id": 79,
        "date": "7 September 2026",
        "tag": "games",
        "emoji": "🫧",
        "title": "Bubble Pop Galaxy: a smoother start",
        "excerpt": "A smoother first visit, Help that keeps your game intact, and clearer mobile controls.",
        "content": "Bubble Pop Galaxy now waits until its tutorial is ready before starting. New players can read the instructions and jump straight into their first board.\n\nReopening How to Play keeps the current score, moves and bubbles intact. The mobile layout also leaves room for the shared controls, so the Help button stays within reach.\n\nThe checks cover a fresh visit, a real scoring tap, reopening Help, returning without repeating the tutorial, and continuing a saved level with its stars preserved.\n\nBehind the scenes, the website development setup now uses Node 24 and a synchronized dependency set. A clean installation and website build have passed. We are continuing through the website one verified change at a time, with app work handled separately."
    },
    {
        "id": 78,
        "date": "1 September 2026",
        "tag": "update",
        "emoji": "🏛️",
        "title": "September Studio Update",
        "excerpt": "A new month, a refreshed studio page, and a look at where everything stands. 6 books, 32 games, 160 workshops, 37 tools, and seven apps heading to the Play S...",
        "content": "New month, new page. The studio/about page has been refreshed with accurate numbers and a clearer picture of where the studio actually is right now. The old page was written when some of these numbers were half what they are now, and it showed.\n\nThe quick version: 6 picture books and activity kits (Lumo is out, Echo is close, and the back catalogue keeps growing), 32 browser games in the arcade, 160 coding and creative workshops, and 37 free browser tools. Everything is still free, no accounts, no paywalls.\n\nOn the app side, all seven signed builds are ready for Google Play. Biscuit Tin Clicker, Cozy Cafe Match, the JVDS Arcade, Sky High Squirt, Pocket Crew, QuestLog and the Game Maker each have their own privacy policy page, a store listing, and a signed release build waiting on the two-week closed testing window. None of this changes the website experience, every game and tool still works the same way in a browser tab, free and instant.\n\nThe secret project from a couple of weeks ago is still in private testing and still not announced. It's a proper roguelite twin-stick shooter, the most ambitious thing the studio has built, and it's getting closer. More on that when it's ready to show.\n\nThe dev log has been quiet for a week because most of the actual work has been housekeeping: the CSS audit from August closed out its last open items, the workshop series hubs all agree with their real episode counts now, and the games catalog numbers are honest again. Quiet weeks are still progress.\n\nAs always, the dev log is the place to follow along in real time."
    },
    {
        "id": 77,
        "date": "24 August 2026",
        "tag": "update",
        "emoji": "🔧",
        "title": "The Level Designer Levels Up",
        "excerpt": "The Level Designer has been quietly broken in a way that mattered: every save, every export, every hand-off to the Game Maker crashed the moment you used it....",
        "content": "Here's an embarrassing one worth being honest about. The Level Designer looked finished. It had ten tools, layers, enemy paths, a play mode, save slots, PNG and JSON export. But somewhere along the way, a level-name input field got lost from the page markup, and almost every feature that touched it , saving to a slot, exporting PNG or JSON, autosave, sending a level to the Game Maker , was quietly throwing an error the moment anyone pressed the button. The buttons were there. The features just didn't work. Automated browser tests found it in one run, which is exactly why every tool on this site is getting them.\n\nWhile fixing it, the tool got the full product treatment. It's now installable , its own app manifest and icons, so you can add it to a phone or desktop home screen and it works offline. There's a proper landing page at /tools/level-designer-landing.html explaining what it does. And the old \"AI critic\" feature, which used to call a cloud API that could never work from a browser, has been replaced with the Level Doctor: a local analyser that checks your level for real design problems in a heartbeat , missing goals, hazards sitting on top of the spawn, floors full of instant-death pits, enemies without patrol routes , and suggests fixes. It runs entirely on your machine.\n\nAlso fixed along the way: the site's sitemap and search index had been quietly listing pages from the packaged app bundle as if they were real site pages, which search engines tend to hold against you. Cleaned up. The whole launch , positioning, store listing copy, a QA checklist and the test suite , is written up in the launch doc, because a tool isn't a product until shipping it is written down."
    },
    {
        "id": 76,
        "date": "19 August 2026",
        "tag": "games",
        "emoji": "⚔️",
        "title": "The Secret Project",
        "excerpt": "For a couple of weeks now, most of the studio's time hasn't gone into the site at all. It's gone into something bigger, a proper roguelite built from the gro...",
        "content": "Everything on the site so far, the arcade games, the Learning Lab, the workshops, shares a family resemblance: quick, cosy, pick-up-and-put-down, the kind of thing you play for two minutes on a train. This one is deliberately not that. It's a full roguelite twin-stick shooter, the sort of game you sink a real run into: descend through a run of zones, fight a boss at the bottom of each, pick mutations that reshape how you play, die, and start again a little stronger and a lot wiser. Every run is different, and losing is part of the loop rather than the end of it.\n\nThe honest reason it's taken over the schedule is that a game like this only works if it has depth, and depth is a lot of small systems that all have to agree with each other. There are handfuls of playable characters that each level up and unlock their own perks the more you play them; dozens of weapons across proper archetypes, plus a melee class that deflects incoming fire; a mutation-and-combo system where two picks together do something neither does alone; per-biome enemies and bosses that fight in real multi-stage phases; a global skill tree you spend a hard-won currency in; ascension tiers for people who beat it and want it meaner; a daily seeded challenge; and now separate Boss Rush and Endless modes on top of the main campaign. None of that is hard to describe. Getting it all to feel fair at once is the actual work.\n\nMost of the last stretch has been exactly that kind of unglamorous tuning. A real playthrough turned up that the deepest floors were quietly one-shotting a fully-levelled character, a scaling bug where two difficulty multipliers were compounding when they should have been additive, so the fix was a gentler damage curve plus a hard cap that guarantees no single hit can ever take more than a set fraction of your health. The melee weapons felt useless, so they got more damage, far more of their regenerating \"charges,\" and lifesteal so that closing in actually pays you back. The bosses needed to be scarier without being cheap, so they got more health and faster, denser attack patterns rather than bigger individual hits. This is the invisible half of game-making: the part players only notice when it's wrong.\n\nIt's not announced, it doesn't have a store page, and it's very much still in private testing, hence \"secret project.\" But it's real, it's playable end to end, and it's the most ambitious thing the studio has built. When it's ready to show properly, you'll hear about it here first."
    },
    {
        "id": 75,
        "date": "12 August 2026",
        "tag": "process",
        "emoji": "🔧",
        "title": "Twelve More Places the Same Brace Went Missing",
        "excerpt": "A full site health check turned up the tiger_smash/candy_kingdom/stardust_collection CSS bug again, twelve more times, in pages and tools I'd never have thou...",
        "content": "Three separate times this session, a game's entire colour theme turned out to be broken because a CSS rule had lost its opening selector, either a bare list of custom properties with no :root { in front of it, or a class name that fused into the next rule's name and produced a selector that could never match anything real. Each time it looked like a one-off. After a full site-wide health check came back with a list of twelve more files carrying what looked like the identical bug, it stopped being a coincidence and started being a pattern worth actually closing out.\n\nThe instinct with twelve files and one known bug shape is to write a script, grep for the pattern, patch them all the same way, done. Tried that mentally and talked myself out of it almost immediately, because the corruption wasn't actually identical everywhere. pages/about.html was missing a :root wrapper in one spot and a completely different, unrelated selector (.section-tag) in another, plus a bizarre duplicated fragment, \".shelf- .shelf-\", that had merged into .shelf-title and quietly killed every project-shelf card title's styling sitewide. pages/freebies.html and pages/search.html had a different flavour entirely: a dark-mode override selector, [data-theme=\"dark\"] .card-, fused into the next rule down and silently dropped the whole dark-mode treatment for result cards. Six of the nine tools pages had the simple missing-:root version. One, icon-generator.html, had something else again, a literal duplicated line sitting in the stylesheet with no selector in front of it at all.\n\ndrum-pad.html was the one that made the \"just script it\" instinct look actively dangerous in hindsight. Past the missing :root, there was an entire dead ruleset, five rules deep, that had lost every single one of its selectors: a stray @keyframes fragment with no name, a sticky-header rule with no selector, a mobile-menu-toggle rule with no selector, on and on. Read it that way with the file open and it doesn't take much to know it's dead code, because the header and mobile menu on that page are actually styled by the shared jvds-site-nav partial in style-shared.css, not by anything local. Blindly restoring plausible-looking selectors for that ruleset would have resurrected five rules of long-dead CSS that don't correspond to any real class in the page. Deleted it instead. Its footer rule had the same problem in miniature, just one missing selector, and that one was worth keeping, so it got matched back to the real class the page's own markup actually uses.\n\nTwo files the original survey flagged turned out to be false positives once actually opened: quest-board-page.html doesn't use CSS custom properties at all, and icon-generator.html's specific \":root\" absence wasn't the bug, the real bug there was the duplicated line a few lines below it. Worth noting for anyone tempted to trust a grep count over an actual read.\n\nWhat still isn't answered is the thing that matters most here: what keeps doing this. Four unrelated fix sessions now, thirteen files total (six of tonight's twelve technically were just the plain missing-:root case, but the shape recurring six times independently across a codebase this size stops reading as coincidence at some point), and no theory yet for the mechanism. Filed as still-open rather than pretending a root cause was found. node test-site.js came back clean across all 271 pages, and the dark-mode override, the custom properties, and drum-pad's footer were all confirmed live rather than assumed."
    },
    {
        "id": 74,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "📚",
        "title": "The Third Place With the Same Gap",
        "excerpt": "Asked what else needed juicing after Learning Lab. Games and apps were the obvious catalogs to check, but the ~150 coding workshops turned out to have the ex...",
        "content": "After closing out the Learning Lab combo mechanics, the honest next question was whether the games catalog and Learning Lab were the only two places this pattern lived. The workshops seemed like a stretch at first, they're step-by-step coding tutorials, not arcade games, so \"juice\" didn't obviously apply. But workshops have quizzes, code-challenge fill-ins, and concept checks scattered through them, and wherever there's a repeated correct-or-wrong interaction, the same question is worth asking: does getting it right five times in a row feel any different from getting it right once?\n\nFound the answer fast because the workshop library, unlike the games catalog, is mostly one shared file. workshops/workshop-engine.js powers 48 of the roughly 150 workshops, and it already had real streak tracking, a bestStreak, an XP bonus at 3 in a row, even a \"hot\" pulsing colour state on the streak counter once it kicked in. What it didn't have was anything that actually scaled. A correct answer at streak 3 and a correct answer at streak 15 produced the exact same XP toast, same size, same colour, same everything except the number inside it. The \"hot\" state was binary, on or off, not a dial.\n\nAll three of the engine's success paths, a quiz answer, a fill-in-the-blank code challenge, a concept-fill exercise, already funnelled through one shared awardXp() function before doing their own thing. That made this the cleanest possible fix: one change, one function, and all 48 workshops get it at once, the same leverage the quizStreakFx fix had for six Learning Lab subjects. Added a particle burst that grows with streak tier plus a body-shake once it's genuinely hot, both firing from inside awardXp() itself rather than being duplicated across three call sites.\n\nOne deliberate difference from every other juice fix this session: no sound. Every game and every Learning Lab subject already has audio as part of its identity, adding tones there was extending an existing language. Workshops are reading material with graded exercises woven in, currently and intentionally silent, and having a lesson page start making noise because you got three questions right in a row would be a different kind of change than \"more juice,\" it'd be an unannounced feature nobody asked for. Kept this one purely visual.\n\nVerification ran into a real limit of the tooling rather than a bug: this session's browser preview won't reliably force a fresh JavaScript context on a file:// reload, even navigating to a URL with a bumped query string, so the streak counter kept climbing across what were supposed to be fresh test runs instead of resetting to zero. Rather than fight the tool further, checked correctness a different way, the particle count and shake-activation observed across the accumulated runs matched the tier math exactly (a steady +7 particles once past the threshold, shake flipping on precisely at the tier-2 boundary), and node test-site.js, which loads genuinely fresh instances of all 271 pages including all 48 affected workshops, came back clean.\n\nStatus: ✅ Shared workshop quiz engine now escalates feedback with streak, reaching 48 workshops from one function. Juice pass is now complete across every interactive surface on the site: games, Learning Lab, and workshops. node test-site.js (271/271) clean."
    },
    {
        "id": 73,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "⚡",
        "title": "Designing the Last Three Streaks",
        "excerpt": "Three Learning Lab subjects were flagged, not flat, missing: no streak or combo concept in the code at all. Building one for a meteor-blaster, a beat sequenc...",
        "content": "The juice pass left one open item: Pip's Tables, Melody and Logic Lab didn't have a flat streak to fix, they had none. Every other subject in the Learning Lab, and every game in the arcade catalog, has some version of the same shape: a clear success event and a clear failure event, so a streak just counts one and resets on the other. These three don't fit that shape, which is exactly why they'd been skipped twice now.\n\nPip's Tables was the easy one. It's a meteor-blaster, tap the meteor with the right times-table answer before it lands. That's already a quiz with a timer, correct and wrong are both single unambiguous events, a streak just slots straight in: consecutive correct blasts, reset by one miss, particle burst and a rising tone that gets louder every three in a row.\n\nMelody is a step sequencer, place notes on an 8-step grid to match a target pattern, then press Play to check it. There's no wrong button here, adjusting the grid before playing is just composing, not failing. So \"streak\" had to mean something else: solved on the very first Play press, not the third or fourth after some trial and error. That's not a new idea for this file, Pip's Bakery Empire already tracks \"first-try\" correct answers the exact same way a few thousand lines earlier, so this reused that idiom rather than inventing a new one. Stopping to nudge a note before playing again resets it, nailing it in one press builds it.\n\nLogic Lab is the interesting one, because flipping switches to explore an AND/OR/NOT circuit is the entire point of the puzzle. Punishing that would punish the intended way to play. So the streak here tracks something closer to a golfer's par: solved close to the minimum number of switch-flips a puzzle actually needs, not after a lot of back-and-forth flipping trying combinations. A puzzle solved cleanly keeps the streak building; one that took a lot of fiddling resets it, without ever telling the player they did anything \"wrong\" along the way, because they didn't.\n\nSame verification discipline as every other fix this session: called the real game functions from the console, forced a first-try success, forced a multi-attempt failure, forced an efficient solve and an inefficient one, and checked the streak counter, the score bonus, and the particle count all landed on the exact numbers the code should produce, not just that nothing threw an error.\n\nStatus: ✅ All 16 Learning Lab subjects now have a real streak or combo mechanic, and every one of them has real escalating feedback behind it, closing out the juice-pass backlog completely. node test-site.js (271/271) clean."
    },
    {
        "id": 72,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "🧪",
        "title": "Same Gap, Different File",
        "excerpt": "Asked what else needed juicing after the games catalog. The honest answer was the Learning Lab, its own 16-subject rehaul back in August added streak mechani...",
        "content": "Straight after finishing the games juice pass, the obvious next question was whether the same gap existed anywhere else on the site. The Learning Lab was the clear candidate, it's the other 16-subject \"arcade catalog\" on the site, went through its own visual rehaul in the same week as the workshop audits, and 7 of its subjects got a streak/combo mechanic added during that rehaul, the exact same shape of change that caused 5 of the 8 games-catalog gaps.\n\nSurveyed all 16 subjects before touching anything, same discipline as the games pass, two parallel read-only checks rather than assuming. The finding was worse than the games catalog: zero of 16 subjects had real escalating juice, not 23-of-30 like the games had. But it broke down into something very fixable. Six subjects, Chronicle, Palette, Vitality, Inventor's Workshop, Orbit, and Habitat, all route through one shared function, quizStreakFx(), the Learning Lab's version of the engine-level fixes made to game-system.js earlier. It only fired at fixed intensity, same sound, same size toast, every three correct answers, streak 3 and streak 15 looked and sounded identical. Fixed it once: pitch, toast size, particle count and a body-level shake now all step up through four tiers as the streak climbs, and all six subjects got the benefit from that one change.\n\nThe other 7, the ones that got a streak mechanic added directly in the August rehaul, needed individual attention, and threw up two real surprises along the way. First: Echo, the subject a prior summary explicitly named as having gotten a streak mechanic, doesn't actually have one anywhere in its code, grepped the full file for streak or combo inside Echo's section and found nothing. Old notes aren't ground truth, the code is. Second, and worse: Something Strange's memory-match game had no feedback of any kind on a successful match, no sound, no particle, no shake, just a silent CSS glow on the card. Not flat, not partial, completely silent. That's now fixed with the same tiered particle-and-tone treatment as everything else.\n\nThe most interesting individual case was Echo & Friends. It already had a working canvas shake system, shakeT, wired into the render loop, everything a proper juice system needs. It was reserved entirely for misses, a letter hitting the ground or a wrong click. The success path, catching the right falling letter, called a particle pop and nothing else, not even a sound. The infrastructure for a great feeling game already existed and was pointed exclusively at punishment. Wired the exact same shake mechanism into success too, scaled by combo.\n\nTwo subjects, Atlas and Stardust, don't have a canvas at all, they're pure DOM: a flag-matching button grid and a potion-mixing panel. Neither had any shake mechanism to reuse, a correct match was a static colour swap or a CSS bounce, same every time. Built a small DOM-based particle pop for both, reusing the CSS keyframe already added for quizStreakFx rather than inventing a second pattern, plus a rising tone once the streak gets hot.\n\nThree subjects, Pip's Tables, Melody, and Logic Lab, turned out not to be \"flat,\" they simply have no streak or combo concept in their code at all. That's not a bug to fix, it's a design question, what should a streak even represent in an 8-step music sequencer or a logic-gate puzzle. Left those on the backlog rather than bolting on a generic counter that wouldn't actually fit the game.\n\nVerified every one of the 7 individual fixes the same way as the games pass, calling the real game functions directly from the console (this file isn't wrapped in an IIFE at the top level) and confirming particle counts and shake state matched the exact expected numbers at each streak tier, not just reading the code and trusting it.\n\nStatus: ✅ 13 of 16 Learning Lab subjects given real escalating feedback (1 shared engine fix covering 6, 7 individual fixes). 3 subjects flagged as needing a from-scratch mechanic, not a juice pass. node test-site.js (271/271) clean throughout."
    },
    {
        "id": 71,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "🎆",
        "title": "A Number Going Up Isn't a Feeling",
        "excerpt": "Asked what else would make the games better, now that they're all bug-free and visually rehauled. The answer was juice, screen shake, particle bursts, sound ...",
        "content": "With the correctness audit and the visual rehaul both done, the next honest question was: what actually makes a game feel better to play, not just more correct? The answer is juice, the stuff that makes a hit feel like a hit: screen shake, particle bursts, a sound that gets bigger and more excited the better a run is going. It's the difference between a combo counter ticking up silently in the corner and a combo counter ticking up while the screen kicks and the game gets louder.\n\nRather than assume every game needed this, ran a proper survey first, 4 parallel passes across all 30 real games checking for exactly this: does the core moment (a kill, a match, a catch, a good landing) already scale its feedback with how well the run is going, or does success #1 look identical to success #50? The result was better than expected. 23 of 30 already had it, several from a July pass that specifically juiced the bakery-themed games, several others that turned out to have built equally strong bespoke systems on their own without anyone calling it a \"juice pass.\" Real work doesn't always need doing twice.\n\nThe 8 that didn't were the interesting part, because 5 of them were games that had a streak mechanic added earlier in this exact session (Echo's Flight, PiP's Star Connect, Dungeon Delve, Stack Attack, Quiz Quest). The streak counter itself worked fine, ticking up, resetting on failure, granting bonus score. What none of them did was make the moment of hitting a hot streak feel any different from hitting a cold one. The number went up. Nothing else happened. That's a bookkeeping system wearing a game-feel costume.\n\nFixed each one in its own genre's terms rather than pasting the same combo effect everywhere. Arcane Citadel, the site's biggest single engine at 2500-plus lines, had no kill-streak concept at all, added one that resets the instant the tower or player takes a hit and escalates particle count, shake, and pitch every 5 kills. Dungeon Delve had literally zero particle system anywhere in the file despite being a full turn-based RPG, built a small DOM-based burst that reuses the game's existing floating-damage-number CSS pattern rather than importing something foreign to it. Stack Attack turned out to have excellent streak infrastructure already, toasts, bonus score at 3/5/10, and simply no screen shake anywhere, one line fixed most of it, though the topple/game-over moment needed its own separate CSS-keyframe shake on the canvas element itself, because the render loop stops calling draw() the instant a run ends, so any shake living inside the canvas's own render logic would never actually get painted.\n\nThe best find was Lumo Dash's combo system. It's a real mechanic, a running counter of near-missed obstacles cleared in a row, correctly named \"combo\" in the code and everything. It had been completely silent since the day it shipped: no sound, no particles, just a UI badge quietly updating a number nobody's ear or eye ever got told to notice. Same fix as the streak-mechanic gaps, an escalating beep and a particle sparkle tied to combo tier.\n\nVerification followed the same discipline as the rest of this pass: 6 of the 8 files aren't wrapped in an IIFE, so their actual functions got called directly from the console, streak logic exercised, particle counts checked, shake values confirmed against exact expected math. The 2 that are IIFE-wrapped (Stack Attack, Lumo Dash) got a real playthrough instead, watching the console stay silent through the exact code paths that changed.\n\nStatus: ✅ 8 games given real escalating feedback, 23 already had it and were correctly left alone. node test-site.js (271/271) clean throughout."
    },
    {
        "id": 70,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "🍬",
        "title": "The Game That Wasn't a Game",
        "excerpt": "Last item on the games-audit backlog: 4 games with no streak mechanic. Went to add one to Candy Kingdom Adventure and found there was nothing to add it to, i...",
        "content": "The backlog had one item left from the games audit: 4 games, Candy Kingdom Adventure, Crypt Crawlers, Dungeon Delve and PiP's Star Connect, had no streak or combo mechanic. Sat down to add one to each, starting with Candy Kingdom since its card promises \"swap candies, clear the board, chain up tasty combos.\"\n\nThere's no board. games/candy_kingdom.html is a tabletop RPG promo page, hero picker, a \"Roll & React\" section explaining physical dice mechanics, a PDF download pitch. No canvas, no swap logic, nothing resembling a match-3 puzzle anywhere in the file. The games.html card had been advertising a \"Match-3\" tag and a \"Play Now\" button pointing at a page that was never going to load a game, because it never had one to begin with.\n\nThe fix wasn't to build a match-3 game from scratch to match a promise nobody meant to make, it was to stop making the promise. The site already has exactly one other piece of tabletop content, call_of_the_cards.html, and it's deliberately never been in the games.html catalog, it lives on the freebies and content-hub pages instead, where \"here's a free tabletop RPG\" is the actual pitch. Candy Kingdom is already linked from those same pages. Removed its card from the games catalog to match, rather than leave a \"Play Now\" button that can't.\n\nThat left 3 real games, and each got a mechanic shaped around what it actually is rather than a copy-pasted combo counter. Crypt Crawlers is a twin-stick shooter, so a kill streak broken by taking a hit fit naturally, three in a row banks a small coin bonus. Dungeon Delve is turn-based, and a fight there is several rounds of trading hits, so \"any damage resets it\" would reset almost every single turn and never actually build. Broke it on a critical hit landing on you instead, a real close call rather than routine chip damage. PiP's Star Connect has no combat at all, it's tap-the-stars-in-order, so the natural streak is consecutive constellations solved without a wrong tap, broken by one mistake rather than by taking your time.\n\nAll 3 verified the same way as the earlier streak work, by driving the actual game functions from the console rather than trusting a read-through: started a real run in Crypt Crawlers and confirmed the kill counter increments, the coin bonus lands at 3, and a real hurtPlayer() call resets it. Same for Dungeon Delve's crit-reset and PiP's Star Connect's perfect-clear bonus, including waiting out the actual setTimeout the celebration overlay uses before checking the streak text landed.\n\nStatus: ✅ Games-audit backlog fully closed. 1 catalog mismatch fixed (Candy Kingdom removed from the digital games grid, still discoverable via freebies/content hub), 3 real streak mechanics added and verified live. node test-site.js clean throughout."
    },
    {
        "id": 69,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "🧹",
        "title": "Closing Out the Backlog",
        "excerpt": "Six items that had been sitting on the dev board's backlog column, some for weeks, cleared in one pass. The most interesting one: the 'Your Progress' dashboa...",
        "content": "After the games audit, went through what was actually left sitting in the backlog column rather than starting something new. Most of it turned out to be quick once actually looked at.\n\nThe most surprising fix was in games.html's own \"Your Progress\" dashboard. It aggregates XP, achievements and plays across every game by reading a hardcoded list of storage ids, and that list turned out to be wrong in a way nobody would have noticed from playing normally. Four games, VoidRush, Echo's Flight, Echo's Fruit Catch and PiP's Star Connect, had their id typo'd in the list ('voidrush' instead of the real 'void-rush', and similar), so the dashboard had never once counted their XP, not since the day each one shipped. On top of that, ten newer games weren't in the list at all. Rebuilt it against every game's actual registered id and confirmed live by seeding two of the previously-invisible games with fake progress and watching the dashboard total pick them up.\n\nDeleted games/cozy-creatures-game.html, an older prototype build with zero links pointing to it anywhere on the site, fully superseded by the real cozy_creatures.html that ages 3-8 kids actually reach through the catalog. Removed its sitemap entry too, no reason to keep advertising a page nothing links to.\n\nvalidate-workshops.js had been flagging the same 22 files as broken on every single run for a while now, \"Missing Functions.\" They weren't broken, they're the site's \"design it live\" builder-style workshops (castles, ships, rockets, Unity/Unreal builders), and they track progress with a different, deliberate pattern than the checkbox-driven workshops the script was written to check. A false alarm that fires every time is worse than no alarm, it trains you to stop reading the output. Split the script into two categories so it can actually tell you when something real breaks.\n\nClosed out the last two recordGamePlay double-counting cases from the games audit too. The engine-level fix from that pass only catches two calls landing within 4 seconds of each other; Candy Kingdom and Quiz Quest had a real gap between their two call sites (first-interaction vs. tab-close, results-screen vs. tab-close), so they needed their own small guard on top.\n\nAnd a handful of the smaller, previously-deferred items: Lumo Dash's jump-buffer timer now actually expires instead of sitting armed forever, Critter Whack's landing page copy matches what the game actually is (endless waves, not a 30-second timer), and three games' \"Best\" stat now refreshes right after a new high score instead of waiting for a full reload to catch up.\n\nOne thing looked at and deliberately left alone: docs/DEV_LOG_2026.md and PARALLEL_TRACKS_STATUS.md, the pre-devlog project history. Both already carry a clear \"archived, see the real thing\" banner and nothing live links to them, so there was no actual problem to fix, just old history sitting where old history belongs.\n\nStatus: ✅ 6 backlog items closed (GAME_IDS rebuild, 1 orphan file removed, 1 tooling false-positive fixed, 2 double-count guards, 4 small game fixes). 1 item reviewed and left as-is with reasoning. 1 item remaining (4 games still without a streak/combo mechanic, a real design task rather than a bug fix). node test-site.js clean throughout."
    },
    {
        "id": 68,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "🔍",
        "title": "31 Games, One Fresh Look: The Games Correctness Audit",
        "excerpt": "The last games audit was in early August, 38 bugs across 29 games. Went back in with fresh eyes anyway, and found a real XP-farming exploit, six games whose ...",
        "content": "Straight after the card rehaul, went back through every one of the 31 catalog games looking for bugs, this time split across 4 parallel research passes (one per genre grouping) rather than one file at a time, so a lot of ground got covered fast. Two of those passes hit the session's spend limit partway through and had to be re-run from scratch; the rest came back clean on the first try.\n\nThe worst find was in Pip's Bakery Empire: a beforeunload handler was granting global XP based on the game's absolute cumulative XP total, not a delta since the last time it fired, capped at +100 but with no daily limit. Once that cumulative total passed 1000 (which doesn't take long in an idle clicker), every single tab close or reload handed out another +100 XP for free, forever. Echo's Fruit Catch had a smaller version of the same mistake, leftover manual XP reporting duplicating the automatic system that already covers it correctly. Both deleted outright, the engine's own XP bridge was already doing the real job.\n\nBigger in scope: six games, Lumo's Firefly Shooter, PiP's Star Connect, Arcane Citadel, Gem Match, Cozy Cafe Match and Biscuit Tin Clicker, never called the one function that actually updates a game's high score on the shared leaderboard. Score, XP, and achievements all worked fine in every one of them; the \"your best score\" row on the leaderboard page just silently stayed at zero no matter how well anyone played, because nothing was calling gameSystem.addScore(). Wired it in at each game's real scoring moment. While in there, found Gem Match's \"🌍 Global\" leaderboard tab was calling a window.storage API that doesn't exist anywhere in the codebase, silently swallowed by a try/catch, always empty. The personal \"Mine\" tab worked fine, so removed the dead Global one rather than leave something that looks broken sitting next to something that works.\n\nThree pages, Tiger Smash, Candy Kingdom, and Stardust Collector, had the identical CSS defect: a style block's custom-property declarations with no \":root {\" wrapper, so every colour variable those pages defined silently evaluated to nothing. Confirmed live in the browser: Candy Kingdom's entire page, title colour, the \"100% FREE\" pill, the download button's background, was rendering plain black-on-beige before the fix. Stardust Collector had it worse, three separate rules in a row had lost their selectors the same way. All three now render with their actual intended colours.\n\nAlso found and fixed: a wallet-loss bug in three different games where quitting mid-run through a pause menu (rather than dying or finishing normally) discarded that run's coins entirely, because only the death path called the save function; a death-detection ordering bug in Lumo's Firefly Shooter that let one \"free\" shot happen after the board was already past the death line; a permanently-broken \"new best\" badge in VoidRush caused by mutating the stored best score before comparing against it; a genuinely broken mobile menu in Quiz Quest, two competing click handlers on the same button were cancelling each other out on every tap; and a CSS layout bug in Quiz Quest's own new streak pill (added earlier this session) fighting the money-prize pill for space.\n\nTwo of the bugs were systemic enough to fix once in the shared engine instead of file-by-file. Most games call recordGamePlay() twice per finished session, once at the real game-over, again unconditionally from a beforeunload safety net for mobile, which was double-counting games-played and total-time-played stats, double-firing the GA4 game_end event, and unlocking play-count achievements roughly twice as fast as intended. Now debounced at the engine level: a second call within 4 seconds of the first is treated as the same run's safety net firing, not a new run. And any game-specific achievement whose id wasn't registered in the engine's global achievement list was showing a generic \"Achievement unlocked!\" toast instead of naming what actually happened, now falls back to a readable version of the id itself (score100 becomes \"Score 100!\") instead of the generic string.\n\nStatus: ✅ 19 games plus the shared game-system.js touched, roughly 25 distinct bugs fixed across correctness, data integrity, and visuals. node test-site.js (272/272) clean throughout; the most severe fixes (the XP exploit, both engine-level changes, the CSS colour breakage, the streak-pill layout, and Quiz Quest's mobile nav) verified live by driving the actual game state in-browser, not just read from the code."
    },
    {
        "id": 67,
        "date": "11 August 2026",
        "tag": "process",
        "emoji": "🕹️",
        "title": "Sixteen Faces, Take Two: The Games Catalog Rehaul",
        "excerpt": "The Learning Lab's icon-in-a-circle problem had a twin on the Games page: 16 of the 31 catalog games were still a flat gradient with a single emoji sitting o...",
        "content": "Straight follow-on from the Learning Lab rehaul two posts back, the same visual gap, just on the other catalog page. Games had already been through a correctness pass in early August, 38 real bugs fixed, but that was never a visual or engagement pass. Checked, and it showed: zero of the site's 31 catalog games had a hand-illustrated card. 15 already had a real cover-image screenshot or promo shot, decent as-is. The other 16 were a CSS gradient background and one emoji glyph, the exact same problem the Learning Lab subjects had before their rehaul.\n\nSame architecture as before, adapted rather than copied: games.html's cards are plain static HTML, not templated from a JS data array like the Learning Lab's subject grid, so there was no need for a CUSTOM_CARD_RENDERERS-style runtime dispatch map, each card's gradient-plus-emoji thumb was replaced directly with a hand-written inline SVG scene, 400×160 to match the existing thumbnail height, palette pulled from that card's own existing gradient so the visual identity carries over rather than resetting. Sixteen bespoke scenes: a sunflower holding the line in Garden Defense's lane-defense grid, a cosmic collapse-puzzle bubble cluster, a quiz-show spotlight with a lit-up \"B\" answer for Quiz Quest, a critter mid-pop out of its burrow for Critter Whack. Four batches of four, one commit each, screenshot-verified in the browser preview after every batch, both desktop width and a real 375px mobile viewport.\n\nChecked streak/combo coverage while at it, the same way the Learning Lab rehaul split \"card only\" from \"card plus mechanic.\" 25 of 31 games already had one. Of the 6 that didn't, two, Echo's Flight and Quiz Quest, were in this batch of 16 anyway, so they got a real mechanic alongside their new card rather than art only. Echo's Flight now tracks consecutive dead-center pipe passes, a live \"🔥 N streak\" indicator and a bonus point once it hits 3 in a row, reset the moment a pass isn't centered. Quiz Quest tracks consecutive correct answers the same way, shown live in the quiz topbar, and folds the run's best streak into a small XP bonus on the results screen. The other four no-streak games, Candy Kingdom, Crypt Crawlers, Dungeon Delve and PiP's Star Connect, already have real cover art and weren't touched this pass, flagged on the dev board instead of scope-creeping them in.\n\nVerified both mechanics against the real game state rather than just reading the code: Echo's Flight isn't wrapped in an IIFE, so its scoring block was exercised directly from the browser console, center-pass, center-pass, center-pass (streak hits 3, bonus point applies), then an off-center pass (streak drops back to 0, indicator hides). Quiz Quest got the same treatment by driving its actual click handlers, four real answers through the DOM, three correct in a row then a miss, confirming the topbar pill, the in-panel \"in a row\" note, and the results-screen XP bonus all agreed with each other. node test-site.js came back clean across all 272 pages afterward.\n\nStatus: ✅ All 16 emoji-only game cards now have a hand-illustrated SVG scene. Echo's Flight and Quiz Quest also gained a real streak mechanic with a score/XP bonus. node test-site.js (272/272) clean, 6 commits."
    },
    {
        "id": 64,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "☕",
        "title": "The Java Series' Bugs Were All in the Reference Code",
        "excerpt": "The lessons themselves were solid, correct chains, correct quizzes, correct XP reporting. The bugs were all hiding in the \"here is the finished code\" referen...",
        "content": "Java's 7-episode series turned out to be the healthiest one audited yet in the places that actually break a workshop, the shared quiz/XP engine was wired up correctly everywhere, every chain link pointed at the right next episode, every quiz answer key matched what was taught. No dead code, nothing unpassable.\n\nThe bugs that were there all shared one shape: a step's caption or lesson explicitly states one thing, and the \"here's the finished code\" reference block a few steps later quietly does something else. Six of the seven episodes had a starter-code box captioned with the exact right window size for that game, Breakout at 700x520, the Space Shooter at 600x650, and so on, sitting right above a code sample that actually used a generic leftover size copied from Episode 1. Anyone using that box as their actual starting point would build a game sized wrong for every calculation the rest of the lesson makes.\n\nThe RPG trilogy (Episodes 5 to 7) had a sharper version of the same problem: the lessons teach the literal state name \"GAME_OVER\" for a dead hero and \"VICTORY\" for beating the dragon, spelled out in the actual code students are meant to type. The \"complete finished RPG, all three parts assembled\" reference block on Episode 7, meant to be the answer key for the whole trilogy, used \"GAMEOVER\" and \"WIN\" instead, different literal strings that would silently never match if a student's own game state used the taught names. Fixed the reference code in both files to use the state names actually taught.\n\nStatus: ✅ 6 window-size mismatches fixed, 2 state-name mismatches fixed across the RPG trilogy's reference code, 7 JSON-LD time estimates corrected."
    },
    {
        "id": 63,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "🎡",
        "title": "A True/False Quiz That Could Never Be Passed",
        "excerpt": "Two OpenRCT2 modding workshops, one small bug that made a whole quiz format permanently unbeatable, and a bit of detective work that stopped a false alarm fr...",
        "content": "Smaller pair of workshops this time, modding OpenRCT2 with real Python and JavaScript plugin code, but one genuinely nasty bug hiding in a quiz type the site hasn't used much: a three-statement True/False round.\n\nThe checking function was reading its answer key off the wrong element, the container that holds all three statements, instead of each individual statement. That value never existed, so the comparison was always \"your answer\" against \"nothing\", which can never match. No matter what a student picked, right or wrong, the round would never register as correct. On top of that, picking an answer for one statement was wiping out whatever you'd already picked for the other two, since the \"which button is selected\" tracking wasn't scoped to the individual statement either. Found a working version of the exact same quiz type already live elsewhere on the site, used it as the template, rebuilt both functions properly scoped per statement, and verified live: three correct answers now pass, one wrong answer correctly still fails.\n\nBoth workshops were also invisible to the site's achievement and quest system, neither loaded the shared player-profile script at all, so finishing either one, even the True/False round now that it can actually be won, counted for nothing. Fixed. Also cleaned up a few stale step-counts that didn't match the workshops' real length.\n\nOne thing that did NOT make the cut: a flagged concern that an early step taught a fake API method that a later step silently contradicted. Went looking for it directly in the code and it isn't there, the method in question doesn't appear anywhere in the file. Worth saying out loud: not every flagged issue survives a second look, and shipping a \"fix\" for something that was never broken would have been worse than leaving it alone.\n\nStatus: ✅ 1 unpassable quiz type fixed and verified live, sitewide XP reporting restored on both workshops, a handful of stale step-counts corrected."
    },
    {
        "id": 62,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "🌐",
        "title": "Episode 5 Was Quietly Losing Everything on Every Reload",
        "excerpt": "The JavaScript series' Platformer Builder episode saved nothing, reported nothing, and its own hub didn't even list Episode 5 as a real stop, players followi...",
        "content": "Fourth workshop audit in a row, fourth real bug found. The JavaScript browser-game series is 6 episodes, and Episode 5, the live Platformer Builder, had a one-word typo that broke everything downstream of it: the function that saves your progress referenced a variable that was never actually declared anywhere in the file. Every single save silently failed and got swallowed by an empty error handler, so no matter how far anyone got, reloading the page wiped it back to zero.\n\nThat alone would have been the top finding on its own, but Episode 5 had a second, compounding problem: it never told the site's shared player-profile system it existed at all, no script tag, no completion call, nothing. So even on a browser session that never reloaded, finishing the whole thing still wouldn't count toward achievements or quests.\n\nAnd then a third: Episode 4's own \"next episode\" button skipped Episode 5 completely and sent players straight to Episode 6, while Episode 5's own finish screen dead-ended at a \"Keep Building\" grid of unrelated courses instead of pointing at Episode 6. So even a determined player who found Episode 5 by digging through the hub had no way back into the sequence. Also fixed a flappy-bird quiz whose marked-correct answer was actually the wrong one, verified by answering it \"wrong\" and watching the correct explanation get rejected before the fix, then accepted after.\n\nStatus: ✅ Progress-saving bug fixed, sitewide XP reporting restored, both broken chain links fixed, 1 wrong quiz answer corrected, all verified live."
    },
    {
        "id": 61,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "🐍",
        "title": "The Python Series Was Mostly Fine, Which Made the Bugs Stand Out",
        "excerpt": "After Unity and Godot's tangled hubs, the Python series' hub, tracker and episodes all actually agreed with each other. But a mislabeled window size and a si...",
        "content": "Went in expecting another hub-vs-tracker mess like the last two audits. Didn't find one, the Python series' hub, the site's progress tracker, and all 7 episodes' own chain links agree on the exact same lineup. Genuinely reassuring, and a good reminder that not every series is secretly broken.\n\nStill found two real ones. The Breakout episode's starter-code box was labelled, in its own caption, \"the Episode 1 template (700×520)\", sized specifically for Breakout, but the actual code inside it read 700 pixels wide by a leftover 480 tall from a different episode's template. Follow the label exactly as written and the paddle renders below the bottom of the window, invisible, and the ball bounces off a wall that isn't where the wall actually is.\n\nThe second one was sneakier. A code-challenge blank in the final episode was supposed to accept the answer [\"vx\"], but somewhere along the way a stray quote mark inside the answer's hidden encoding had accidentally closed the HTML tag early. The practical effect: typing the objectively correct answer failed the check, while typing a single stray bracket character passed it. Tested it directly, typed the actual correct code by hand, watched it fail, fixed the encoding, watched the exact same input pass.\n\nAlso cleaned up two quiz questions that referenced \"the Space Invaders episode\" as something students should remember, there is no Space Invaders game anywhere in this 7-episode series, that's leftover text from a different course entirely. Swapped both for real earlier episodes that actually exist. Plus the usual copy-pasted 45-minute time estimate on all 7 episodes, corrected to match what the hub itself already says each one really takes.\n\nStatus: ✅ 1 window-size bug, 1 broken answer-key encoding (verified fixed live), 2 wrong quiz references, and 7 JSON-LD time estimates corrected."
    },
    {
        "id": 60,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "🕹️",
        "title": "Three Different Pages, Three Different Godot Series",
        "excerpt": "The hub, the progress tracker, and the episodes themselves each told a different story about what the Godot series even was. Two finished Night Watch episode...",
        "content": "This one took a bit of detective work. The Godot hub said 7 episodes. The site's own progress tracker said 9, but with a different lineup, it counted \"Racing Part 2\" as a real episode and left Fairy Survivors out entirely. Meanwhile every episode file has its own little badge that says exactly where it sits, \"Episode 4 of 6\", \"Episode 8\", and so on. None of the three fully agreed with each other.\n\nCross-referencing all of it against what each episode says about itself sorted out the real order: Zoom Zoom Racing, Jump Jump Platformer, Bang Bang Shooter, Fairy Survivors, Barrel Blast, Pixel Quest, then the three-part Night Watch horror finale. Nine real episodes. \"Racing Part 2\" turned out to be exactly what it sounds like, a bonus continuation of Episode 1, not a numbered slot of its own, it had just mislabelled itself as \"Episode 1\" a second time by mistake.\n\nThe real cost of the mixup: Night Watch Part 2 and Part 3, two fully finished episodes, were completely unreachable from the hub, which stopped at Part 1. Rebuilt the hub around the true 9-episode lineup, fixed the progress tracker to match, corrected the bonus episode's mislabelled banner, and while in there found the hub's own progress-tracking code was quietly ignoring two of its seven existing episodes too, Bang Bang and Fairy Survivors could be completed a hundred times over and their progress badges would never move.\n\nStatus: ✅ Hub rebuilt around the real 9 episodes, progress tracker fixed to match, a pre-existing progress-tracking bug fixed on 2 more episodes."
    },
    {
        "id": 59,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "🔷",
        "title": "The Unity Series Had Five Invisible Episodes",
        "excerpt": "Pong, Breakout, Action RPG, UI & Menus and Multiplayer were fully built and finished, just never linked from anywhere. Plus a 25-step flagship episode that a...",
        "content": "Went looking for the next series to audit and Unity turned out to be the biggest find yet. The hub page confidently advertised \"3 Episodes\", Top-Down Shooter, 2D Platformer, 3D Platformer. Five more fully built, finished episodes, Pong, Breakout, Action RPG, UI & Menus, and Multiplayer, each one correctly labeled \"Episode X of 8\" on itself, existed on the site with zero links in from the hub or anywhere else. The real series was always 8 episodes long. The hub just never knew.\n\nThe worse bug was hiding inside the 3D Platformer, the flagship 25-step episode. It shipped with a complete quiz-and-XP engine, functions, styling, all of it, except the actual quiz questions were never added to any of the 25 steps. That meant the one function that could ever award XP or show the \"you finished\" screen was dead code with nothing to call it. Someone could complete all 25 steps, perfectly, and the page would just sit there giving no sign anything had happened. Same root issue, smaller scale, in the Top-Down Shooter: progress saved correctly, but the finish banner never got the CSS class that makes it visible.\n\nRebuilt the hub around the real 8-episode order (Pong, 2D Platformer, Breakout, Top-Down Shooter, 3D Platformer, Action RPG, UI & Menus, Multiplayer), added the missing \"Episode X of 8\" strip and hub link to the three oldest episodes so they match the other five, wired up three broken forward-links so the whole series chains start to finish, and fixed three episodes that quietly never reported their XP to the site's shared player profile, so completing them counted for nothing toward achievements or quests. Also gave the 3D Platformer's quiz engine actual XP payouts and a working finish screen, verified live by scripting a full 25-step run through the browser.\n\nStatus: ✅ Hub rebuilt around the real 8 episodes, dead XP/completion engine fixed and verified, sitewide progress reporting restored on 3 episodes."
    },
    {
        "id": 58,
        "date": "8 August 2026",
        "tag": "games",
        "emoji": "🍯",
        "title": "New Cozy Cafe Tiles, and a Round of Visual Polish",
        "excerpt": "A hazard tile that needs two matches to clear, a sixth ingredient, tile swaps that finally animate, plus a batch of smaller fixes across five apps found by g...",
        "content": "Cozy Cafe Match got two new tile types. Honey is a plain sixth ingredient, nobody's favourite, nobody's hated, just more variety in the mix. Frosted is the game's first hazard: it matches like normal, but the first clear only thaws it, no score, tile stays put, a second match actually clears it. It leans into the winter chapters that landed in the story a few days ago, and it seeds in on fresh boards with a small ongoing chance during refills.\n\nWhile in there, tile swaps got an actual animation. They used to just teleport into place with nothing in between, now they slide, and an invalid swap snaps back with a little shake instead of silently doing nothing. Combos also picked up a tiered badge to match the visual language Biscuit Tin already uses for its own escalating combos.\n\nThe rest was a straight \"go looking for what's broken or missing\" pass. Cozy Cafe had 8 shop accessories you could buy and that counted toward achievements, but only one of them, the hat, actually had anything drawn on screen for it, the rest were invisible after purchase, fixed. A JVDS Arcade quest was pointing its reward at a cosmetic that flat out doesn't exist, which crashed the completion screen, repointed it at a real one. Sky High Squirt turned out to be the only one of its seven sibling apps with no custom font loaded at all, quietly falling back to the system default this whole time, now matches its siblings. QuestLog's kanban card edit/delete buttons only ever appeared on hover, which is not a thing touchscreens have, so on the app itself they were simply unreachable, now they show by default and only hide-behind-hover on devices that actually have a mouse.\n\nStatus: ✅ 2 new tile types, swap animations, and 6 separate rendering/interaction bugs fixed across 5 apps."
    },
    {
        "id": 57,
        "date": "8 August 2026",
        "tag": "games",
        "emoji": "🪑",
        "title": "The Fifth Chair, and the Sixth",
        "excerpt": "Biscuit Tin and Cozy Cafe both had a story thread that was never paid off, a hinted-at guest who never showed up. Both now do, if you come back a year to the...",
        "content": "Two stories, sitting there unfinished for weeks. Biscuit Tin's chapter 8 promised that \"on very quiet nights, a fifth chair appears at the table\" and then never mentioned it again. Cozy Cafe's chapter 10 had an unnamed visitor leave a note, \"Saving my place. Back soon.\", and never came back. Neither game actually had a mechanic that could pay either one off.\n\nThey do now, and it's the same secret in both: come back exactly a year to the day after you first opened the game. Biscuit Tin gets a new chapter 9 for it, a new prestige-25 cosmetic tier, and a new achievement. Cozy Cafe gets its own new chapter and a matching secret achievement. Both games now also send a rare, low-frequency hint notification (roughly once a week, only while the secret's still unfound) so it's discoverable without needing to already know the trick.\n\nObviously nobody's actually waited a year yet, so this got verified by staging a fake first-play timestamp exactly 365 days back and confirming both secrets, both achievements and both new chapters fire correctly.\n\nStatus: ✅ Both hidden anniversary secrets live, tested, and verified end to end."
    },
    {
        "id": 56,
        "date": "8 August 2026",
        "tag": "update",
        "emoji": "📋",
        "title": "Closing Out the App Store Paperwork",
        "excerpt": "Pocket Crew finally got its privacy policy page (the one app that had none), and a sweep found 16 pages across the site quietly missing analytics entirely.",
        "content": "Two bits of housekeeping that don't change what anyone sees while playing, but both had to happen before other things could move.\n\nPocket Crew, the newest studio app, had no privacy policy page anywhere on the site, which blocks Play Store submission outright. It's actually the easiest privacy policy of any of the seven apps to write, because it's true: no accounts, no ads, no analytics, not even the permission to reach the internet. Nothing leaves the device, full stop.\n\nSeparately, a sweep of every page on the site for the analytics tag turned up 16 that didn't have it: the arcade app hub, a couple of stray game pages, the game template, the offline page, all six of the other apps' privacy policy pages (a bit ironic, a privacy page that itself wasn't being measured), and a few tool pages. All fixed, so the picture of what people actually use across the site should be a lot more complete going forward.\n\nStatus: ✅ Pocket Crew's privacy page live, 16 pages of analytics gaps closed."
    },
    {
        "id": 55,
        "date": "8 August 2026",
        "tag": "process",
        "emoji": "⚙️",
        "title": "The C++ Workshop Series Gets Its Audit",
        "excerpt": "The 7-episode C++/SFML series wasn't even listed in the main Workshop catalog, and its reference code was quietly contradicting the lessons it was supposed t...",
        "content": "Same drill as the other workshop series lately: go through it properly and see what's actually broken. The C++/SFML series turned out to have a discoverability problem first, it was live and finished but not linked from the main Workshop catalog or the \"My First\" series overview, so the only way in was already knowing the URL.\n\nThe more interesting problems were in the reference code itself. Pong's \"finished code\" example ignored its own delta-time lesson. Snake's reference used a vector with insert/pop instead of the deque the lesson is specifically about. Breakout's reference was keyboard-controlled when the lesson and the finish banner both promise mouse control. The Platformer's reference was flat procedural code sitting right next to a lesson that builds a proper Player class. All four now actually demonstrate what they teach.\n\nSmaller stuff: a wrong quiz answer key, an undeclared field referenced in Tower Defence Part 2, an SFML2-only cheatsheet living inside an SFML3 series, and a copy-pasted 45-minute time estimate on all 7 episodes that had nothing to do with how long any of them actually take.\n\nStatus: ✅ 14 issues fixed, series added to the main catalog, verified with node test-site.js."
    },
    {
        "id": 54,
        "date": "7 August 2026",
        "tag": "process",
        "emoji": "🔍",
        "title": "A 28-Issue Audit Across Five Workshop Series",
        "excerpt": "MUGEN's Episode 4 threw an error on the very first click and was completely unfinishable. Blender's series was invisible from the catalog. Minecraft had a st...",
        "content": "Went through Blender, Minecraft, Scratch, TinkerCad and MUGEN one at a time. MUGEN was the big one: Episode 4 called three functions that didn't exist anywhere in the file, so clicking \"next\" on the very first step threw an error and the episode was unfinishable, full stop. It also had roughly 330 lines of leftover content from a botched merge just sitting dead in the page, plus a broken Episode 2→3→4→5 chain. All rewired, the dead content removed, the chain fixed, and the series linked into the main catalog for the first time.\n\nMinecraft had a step that told students to rename a folder in a way that breaks every later episode's code if you follow it literally, since the later lessons expect a subfolder, not a rename. Fixed to match what the rest of the series actually needs.\n\nScratch's catch-workshop quiz had a question where, if you read it literally, none of the three answer options were actually correct, contradicted by the game's own rules taught three steps earlier. Reworded so the right answer is unambiguous. Also found 5 of 6 Scratch episodes never reported completion to the site's XP system, only Episode 1 did, now all six do.\n\nBlender's old standalone page had a leftover navigation strip that pointed at four completely unrelated Godot episodes, copy-pasted from the wrong template. Removed. The real 7-episode Blender series was fully built already but had zero links from anywhere on the site, added it to the catalog.\n\nTinkerCad had 4 of 8 episodes mislabeled with the wrong age range compared to what each episode's own page said.\n\nStatus: ✅ 28 issues fixed across 5 series, MUGEN Episode 4 playable end-to-end for the first time."
    },
    {
        "id": 53,
        "date": "6 August 2026",
        "tag": "process",
        "emoji": "🔧",
        "title": "Three Workshop Hubs Rebuilt Around What They Actually Are",
        "excerpt": "The GameMaker hub called itself a 3-episode series while linking to the wrong engine entirely. The Unreal hub only listed 3 of its real 9 episodes. The Roblo...",
        "content": "A run through the game-making workshop hubs turned up the same shape of bug three times: a hub page that didn't actually describe the series sitting behind it.\n\nThe GameMaker hub called itself a 3-episode series and linked two of those slots to files that were actually Godot workshops, a leftover mix-up. Meanwhile the real GameMaker files were already sitting there self-titled Episode 1 through 5 (Pong, Platformer, Breakout, a live shooter trainer, RPG), just never linked from the hub itself. Rebuilt around the real 5-episode arc. Its Breakout episode also had a camera-shake bug that only worked by accident because the room's viewport was never enabled by an earlier step, the same \"assumes a skeleton nobody set up\" bug already fixed in the JS/Python series a few weeks back.\n\nThe Unreal hub only listed 3 episodes when the site's own progress dashboard already knew about 9, so three built, finished episodes (basics, advanced, multiplayer) sat completely unreachable with zero incoming links. Rebuilt the hub around the real 9-episode roadmap. Also found the Fighter and 2D Platformer episodes were teaching Unreal 5's legacy input system while claiming UE5, which actually defaults to Enhanced Input, the pattern the site's own Blueprint and C++ shooter workshops already use correctly. Fixed the terminology throughout.\n\nRoblox's pirate episode was fully built, 7 steps, finished, and linked nowhere. The hub only advertised 6 episodes. Added it as the real Episode 7 with the same hub wiring every other episode gets.\n\nStatus: ✅ 3 hubs rebuilt, 3 previously-unreachable episodes made navigable, 1 camera bug fixed."
    },
    {
        "id": 52,
        "date": "6 August 2026",
        "tag": "games",
        "emoji": "🐛",
        "title": "A 29-Game Correctness Audit",
        "excerpt": "38 bugs found and fixed across the arcade, from a crash on every brick break in Tiger Smash to four unreachable bosses, a \"Reset Journey\" button that was wip...",
        "content": "Spent a stretch going through every game in the arcade on purpose, looking for exactly this kind of thing, and found 38 real bugs across 29 games. Split roughly into three flavours.\n\nCrashes and lost progress, the worst kind: Tiger Smash threw an error on every single brick break because a sound effect object was referenced but never actually created, permanently zeroing coin rewards for the rest of any run. Little Steps' \"Reset Journey\" button called the browser's full storage-clear instead of just its own save, wiping every other game's progress and the shared player profile along with it. VoidRush had a CSS rule missing its wrapper, silently dropping key on-screen text to invisible.\n\nBroken progression: Dungeon Delve and Crypt Crawlers both had boss-selection formulas that mathematically could never reach 4 of their own 5 defined bosses. Millionaire Quiz calculated your prize from the single highest question you'd ever gotten right anywhere in the quiz, rather than a real sequential climb, so getting an early question wrong didn't actually cost you anything. Gem Match's board stopped responding to clicks after any \"Play Again\" because old click listeners were never removed before new ones got attached.\n\nDead content: Arcane Citadel had 5 of 15 relics that set an internal flag nothing ever read, so buying them did precisely nothing, now all five have real effects. Pip's Bakery Empire had 8 of 15 goal-progress bars hardcoded to always show 0% right up until the exact instant they completed.\n\nAlso went through and added a \"← Games\" link back to the hub on 12 pages that had no way back except the browser's own back button.\n\nStatus: ✅ 38 bugs fixed across 29 games, all verified with real playthroughs, not just page-load checks."
    },
    {
        "id": 51,
        "date": "5 August 2026",
        "tag": "games",
        "emoji": "🧪",
        "title": "The Learning Lab Gets a Real Overhaul",
        "excerpt": "A broken XP formula meant some subjects paid out 15x more than others. Fixed across all 16, plus the six quiz subjects that all felt identical now each play ...",
        "content": "Went looking for one bug in the Learning Lab and found nine. Echo, the coding-puzzle game, was quietly handing out 500-750 XP for a full clear when everything else on the page maxes out around 50, a stale number left over from an earlier version of the game meant the maths never got updated when the game grew from a shorter prototype to its full 10 levels.\n\nThat was worth checking everywhere, so every one of the 16 subjects got its actual maximum score traced through its real game code by hand. Seven more had the same class of bug, some paying out way too much, one or two barely paying out at all. All nine are fixed now, so a perfect run of any subject earns a fair, consistent amount, and the little star ratings on each subject card (which used the same broken numbers) are honest again too.\n\nWhile in there: History, Art, PE & Health, Inventions, Space and Nature & Animals were all the same multiple-choice quiz wearing six different skins, same progress dots, same everything. They've each got a real distinct feel now, History has a timeline you walk along, Art fills in a mosaic painting, Health pulses like a heart monitor, Inventions builds a little machine on a workbench piece by piece, Space flies a rocket round an orbit ring, and Nature grows a little terrarium. Same solid quiz content underneath, just a lot more personality on top. Times Tables also finally got the \"pick a table to practise\" option its own card had been promising for a while.\n\nStatus: ✅ 9 XP bugs fixed across every subject, 6 quiz games given real distinct identities."
    },
    {
        "id": 50,
        "date": "5 August 2026",
        "tag": "games",
        "emoji": "🎨",
        "title": "A Fun-Factor Pass on Four Games",
        "excerpt": "Biscuit Tin, Sky High Squirt, Cozy Cafe and Pocket Crew each got a round of \"what would make this more fun\" fixes, from a genuinely missing jump mechanic to ...",
        "content": "Four games, four different kinds of TLC.\n\nSky High Squirt was missing something every game in its genre leans on: a reason to be careful. There were no hazards to dodge and nothing to collect except plain coins. Added gust hazards that knock you down (a real setback, not an instant game over, this is still meant to be a cozy game) plus two pickups, a jetpack for a burst of free flight and a shield that soaks up one hit.\n\nBiscuit Tin's helpers and upgrades bought completely silently, no sound at all, while a plain tap got a little chime. Fixed, plus the big jackpot moments (golden biscuits, the 2x rush) now get proper particles and screen shake. The prestige system also stopped handing out anything new after your second reset, even though the achievements clearly expect you to reset up to twenty times, so two new helpers, three new upgrades and a \"Beyond the Stars\" cosmetic set now unlock the further you push.\n\nCozy Cafe had a real, if rare, way to get stuck: the two booster power-ups could occasionally leave a board with zero valid moves left and nothing to tell you. It now quietly reshuffles itself the moment that happens.\n\nPocket Crew's companions ran out of things to say once you reached the highest bond level, the well just went dry. Wrote fifteen new story moments, three per companion, so maxing out a friendship isn't the end of new content, it's the start of a new chapter.\n\nStatus: ✅ All four games rebuilt, signed and verified, live on site and in their apps."
    },
    {
        "id": 49,
        "date": "5 August 2026",
        "tag": "update",
        "emoji": "🔧",
        "title": "QuestLog Slims Down",
        "excerpt": "Ten navigation tabs cut down to four, five tutorial cards merged into one, and a first level-up that no longer ambushes brand new players with a full-screen ...",
        "content": "QuestLog's nav bar had grown to ten separate tabs, Quest Board, Dashboard, Notes, Calendar, Character, Raids, Dungeon, Habits, Daily Life, Market, which is a lot to take in before you've written a single task. Cut it down to four: Home, Quests, Calendar and a new More menu holding everything else, same features, just not all shouting for attention at once. The five separate \"welcome\" tutorial cards seeded on a fresh board also got merged into one, and the very first time you level up now gets a gentle toast instead of the full screen-shaking confetti celebration, that one's still there for every level after, just not sprung on you before you know what leveling even means.\n\nAlso gave Biscuit Tin's crew art a clean-up, Lumo, Ember, Pip and Echo all had faint grey guide lines left over from the original character sheet, visible if you looked closely at their sprites. Gone now.\n\nStatus: ✅ Live on the website, synced to the QuestLog app, and rebuilt into every app that shares Biscuit Tin's crew art."
    },
    {
        "id": 48,
        "date": "5 August 2026",
        "tag": "update",
        "emoji": "✅",
        "title": "Six Apps, All Signed and Store-Ready",
        "excerpt": "Biscuit Tin, Cozy Cafe, the JVDS Arcade, Sky High Squirt, Pocket Crew, QuestLog and the Game Maker all now have a signed release build, a privacy policy, and...",
        "content": "Two weeks ago the plan was six apps heading into testing, with the honest caveat that the code was the easy part and the paperwork was not. That paperwork is now done.\n\nEvery app in the lineup, Biscuit Tin Clicker, Cozy Cafe Match, the JVDS Arcade, Sky High Squirt, Pocket Crew, QuestLog and the newest addition, the Game Maker, now has a properly signed release build, its own privacy policy page, and a Play Store listing with a title, description, icon and feature graphic ready to upload. QuestLog's was the trickiest, since it reads your phone calendar to turn events into quests, so its policy had to spell out exactly what that does and does not send anywhere (short version: nothing, it never leaves your device).\n\nThe Game Maker also picked up a proper fix along the way, a cookie banner was sitting directly on top of the mobile \"Build\" button on first visit, so a brand new mobile user literally could not tap the one button that starts everything. Fixed and re-verified.\n\nNone of this changes what you can already do on the website today, every one of these still works exactly the same in a browser tab, free, no install needed. This is purely about getting the installable versions over the line so they can start their two-week Google Play testing clock.\n\nStatus: ✅ All seven apps signed and store-ready, upload and closed testing next."
    },
    {
        "id": 47,
        "date": "4 August 2026",
        "tag": "games",
        "emoji": "🎮",
        "title": "Frame Rate Fixes Across the Arcade",
        "excerpt": "Five games were quietly running too fast on newer high refresh rate phones. An audit of every animation-driven game found and fixed the ones affected.",
        "content": "A few of the games had a bug that only showed up on newer phones, the kind with a 90Hz or 120Hz screen instead of the usual 60Hz. If a game's movement was tied directly to how often the screen redraws rather than to real elapsed time, it would run visibly faster on those phones, sometimes uncomfortably so.\n\nRather than wait for more reports to trickle in, every animation-driven game on the site got audited, twenty-one in total. Five needed fixing. They now measure real time between frames and move at the same speed no matter what refresh rate your screen runs at, tested down to a locked, verified frame-independent pace.\n\nThis is the same class of bug that showed up in Sky High Squirt a couple of weeks ago when it was still being wrapped as an app, turns out it was worth checking everywhere else too.\n\nStatus: ✅ 21 games audited, 5 fixed and verified frame-rate independent."
    },
    {
        "id": 46,
        "date": "30 July 2026",
        "tag": "update",
        "emoji": "📱",
        "title": "The Studio Goes Mobile: Six Free Apps in the Making",
        "excerpt": "Six of the studio's games and tools are becoming real installable apps, Biscuit Tin, Cozy Cafe, the JVDS Arcade, Sky High Squirt, Pocket Crew and the Game Ma...",
        "content": "For most of this year everything the studio made lived in a browser tab. That is great for \"click and play instantly,\" but it means nothing sits on your home screen, nothing works on the train with no signal, and nothing pings you to come back tomorrow. So the last few weeks have been about changing that: taking the games and tools that people actually keep coming back to and turning them into proper apps.\n\nSix are in the pipeline. Biscuit Tin Clicker, the cosy bakery idle game, is the furthest along and the first heading to Google Play. Cozy Cafe Match, Sky High Squirt (an endless jumper), Pocket Crew (a brand new calm-down companion built from scratch), the JVDS Arcade (one app that holds nearly thirty of the browser games behind a single profile) and the Game Maker tool are all being wrapped up the same way.\n\nUnder the hood each one is the same web game you can already play here, packaged with Capacitor so it installs like a native Android app: works offline, saves your progress on the device, keeps the screen awake while you play, and adds little touches a browser cannot, like a gentle buzz of haptic feedback. Nothing was rebuilt from zero, which means a fix on the website is a fix in the app too.\n\nThe honest part: apps do not just appear on the store the day they are finished. Google Play now asks new studios to run a closed test with a group of real testers for two full weeks before anything can go public, so the long pole here is not the code, it is the waiting. Sky High Squirt already has its first signed build ready to upload. The rest are close behind.\n\nEverything stays free. If you would like to be one of the early testers, the best place to shout is Instagram.\n\nStatus: 🚧 Six apps built and heading into testing, Biscuit Tin first in the queue."
    },
    {
        "id": 45,
        "date": "24 July 2026",
        "tag": "update",
        "emoji": "🔥",
        "title": "Daily Challenge + Streaks: A Reason to Come Back Tomorrow",
        "excerpt": "A new Daily Challenge and a loud streak counter now live on the Games, Arcade and Learn hubs, one fresh pick every day, and a flame that grows the more days ...",
        "content": "The site had a lot to do and no reason to do it today rather than next month. This update adds the missing nudge: a Daily Challenge.\n\nEvery day the Games, Arcade and Learn hubs surface one hand-picked thing to try, a game, a workshop, a tool, so there is always an obvious \"start here\" instead of a wall of choices. Come back the next day and it has changed.\n\nAlongside it is a streak counter, the little flame you have seen in every app that wants you to keep a habit going. Play or learn something on consecutive days and the number climbs; miss a day and it resets. It is deliberately gentle, there is no punishment for stopping and picking it back up, but seeing a 5 next to the flame turns out to be a surprisingly good reason to open the site one more time.\n\nFor the Arcade app specifically, the streak also hooks into a friendly notification, an optional daily nudge so the habit survives even when the tab is closed.\n\nNone of this gates anything. Everything on the site is still free and open the moment you arrive. The Daily Challenge is just a warmer front door.\n\nStatus: ✅ Live on three hubs, streak tracking and daily rotation tested."
    },
    {
        "id": 44,
        "date": "22 July 2026",
        "tag": "process",
        "emoji": "📣",
        "title": "Share Your Score: Proper Share Cards, SEO and Honest Numbers",
        "excerpt": "Every page now generates a real branded preview when you share it, beating your best score offers a one-tap share, and the studio finally has analytics that ...",
        "content": "This one is less shiny and more foundational. If nobody can find the site, none of the games matter.\n\nShare cards. Until now, sharing a link to any page, on Messages, Discord, Facebook, anywhere, showed the same plain logo. Those platforms do not render the fancy SVG previews the site used, so every share looked identical and generic. There is now a single generator that draws a real branded card for each page, carrying that page's actual title, tagline and colour. Fifty-five pages were switched over in one pass, plus proper cards for fifteen arcade games that had been showing blank previews.\n\nShare your score. Beat your personal best in an arcade game and a share button now appears, ready to post your new high score as one of those cards. It is the small viral loop every good little game has: do a good thing, brag about it in one tap.\n\nSEO clean-up. A sweep fixed missing canonical tags, a wrong web address that had crept into some meta tags, and gaps that were quietly hurting how the site shows up in search.\n\nHonest analytics. The studio's visitor tracking had been installed but was not actually recording which games got played or which workshops got finished. That is now fixed and consolidated into one loader, so decisions about what to build next can be based on what people really use, not guesswork. It only counts anonymous usage, and the cookie banner still lets you decline.\n\nStatus: ✅ 55 share cards, score sharing, SEO gaps closed, analytics reporting real data."
    },
    {
        "id": 43,
        "date": "21 July 2026",
        "tag": "games",
        "emoji": "🕹️",
        "title": "The Arcade Engine Overhaul: Reliable Saves + Honest Progress",
        "excerpt": "The shared engine behind the arcade games was rebuilt: scores now save reliably on phones, streaks and play-time count correctly, dead achievements work agai...",
        "content": "All the arcade games share one engine, the code that tracks your score, your XP, your achievements and your streaks. It had drifted into a state where a lot of it quietly did not work, and this update was a proper repair job.\n\nThe biggest fix is saving. On phones especially, scores were sometimes lost between sessions. The engine now saves reliably on mobile, so your best runs actually stick.\n\nUnder that, a pile of smaller things that had gone wrong: streaks that never counted up, play-time that never accumulated, achievements that could never unlock because their trigger was broken, and sound that had stopped firing. All working again.\n\nThe way games report their score was also rebuilt. Instead of every game running its own timer to check \"has the score changed yet,\" there is now one clean call a game makes the moment the score moves. It replaced the old polling across nineteen games, which is both faster and far less likely to miss an update.\n\nAnd the progress page got honest. It used to imply achievements and totals that were not really being tracked. It now shows only what the engine genuinely records, your real games played, real time, real best scores. Less impressive-looking, completely true.\n\nStatus: ✅ 19 games on the new reporting API, mobile saving fixed, progress page made honest."
    },
    {
        "id": 42,
        "date": "18 July 2026",
        "tag": "games",
        "emoji": "☕",
        "title": "Cozy Cafe: A Year at the Cafe, Plus a Big Biscuit Tin Glow-Up",
        "excerpt": "Cozy Cafe Match gained an 8-chapter story, a named crew, night mode, daily and weekly challenges and hidden secrets. Biscuit Tin got painted characters, a bo...",
        "content": "Two of the cosy games got the deep, slow kind of update that is more about warmth than features.\n\nCozy Cafe Match now tells a story. \"A Year at the Cafe\" runs across eight chapters that unfold as you play, following the crew through a year of seasons. The crew were renamed and given real personalities, each with their own quests. There is a proper night mode with a warmer palette for evening play, a much clearer coin counter, power-up boosters, and daily and weekly challenges to give returning players something fresh. And there are secrets tucked away for the curious, including a cat you can pet and a little something that appears on the cafe's anniversary.\n\nBiscuit Tin Clicker had a full glow-up in parallel. The crew, Lumo, Ember, Pip and Echo, are now hand-painted character sprites instead of plain shapes. There is a style boutique for cosmetics, prestige content for long-term players, a pantry and bulk buying to smooth out the grind, and a settings screen with a proper reset. The economy was tuned more than once to keep it feeling generous but never pointless: gentler helper costs, sensible offline earnings, and rewards that scale as you grow.\n\nBoth games stayed free and browser-first, and both are among the titles now being wrapped as mobile apps.\n\nStatus: ✅ Cozy Cafe story and challenges live, Biscuit Tin overhaul and economy tuning shipped."
    },
    {
        "id": 41,
        "date": "6 July 2026",
        "tag": "update",
        "emoji": "🔧",
        "title": "Every Workshop Now Counts: Builders Series, Full Progress Tracking + Site-Wide Polish",
        "excerpt": "A new Builders & Blueprints series, quizzes and XP added to 8 build-and-play workshops, and a big typography clean-up across the whole site.",
        "content": "This update closes the gap between what the workshops promised and what they actually did.\n\nBuilders & Blueprints , a brand new series on the My Progress dashboard collecting 8 build-and-play workshops: Castle Siege, Hellfire Descent ARPG, Pirate Cannon Forge, Pirate Ship Shipyard, Steampunk Airship, Robot Builder, Rocket Builder and Sci-Fi Endless Runner. Each one now has a real Knowledge Check quiz with per-question feedback, XP, streaks and a completion that feeds straight into your dashboard and printable certificate.\n\nFull progress tracking , several workshops built their own custom progress systems that never showed up on My Progress. They now all report in a shared format, so the dashboard tracks 119 workshops across 17 series. Also folded in the Blender Beginners course, C++ Tower Defence Builder, Python Dodge & Collect Builder and GDScript Essentials, and made the badge requirements calculate themselves from the series list so they can never drift out of sync again.\n\nBug squashed , the Unreal Zombie Survivor workshop had a subtle JavaScript initialisation error that stopped its quizzes AND its live game from ever loading. Fixed, both are back.\n\nTypography clean-up , swept the entire site (books, games, tools, workshops) and replaced thousands of stray dashes with proper punctuation so text reads cleanly everywhere. Also repaired a character-encoding issue on this very Dev Log page.\n\nThree new Instagram graphics were produced to go with the launch.\n\nStatus: ✅ 119 workshops tracked, 8 builders gamified, site-wide text cleaned, all tested in-browser."
    },

    {
        "id": 36,
        "date": "23 June 2026",
        "tag": "process",
        "emoji": "🔧",
        "title": "My First 3D Print, A Blender Workshop for Beginners",
        "excerpt": "New workshop teaching Blender basics by designing a fidget toy for 3D printing. Part of the My First series, tangible output from day one.",
        "url": "../workshops/my-first-3d-prints-fidget-toy.html",
        "content": "Most of the workshops on the site end with something on screen, a game, a mod, a character. That's fine for older students, but the younger ones and the complete beginners often want something they can hold. 3D printing was the obvious next step: design a thing in Blender, export it, print it, done. The fidget toy was chosen because it's small, forgiving of dimensional errors, and genuinely useful, kids actually want one.\n\nThe workshop teaches Blender fundamentals through the lens of a single practical project. You start with navigating the viewport and understanding the 3D cursor, then move through basic mesh operations, extruding, scaling, loop cuts, booleans, all in service of building the toy. Nothing is abstract. Every tool is introduced because the next step of the fidget toy needs it. By the end you have an STL file ready for slicing.\n\nIt sits in the My First series alongside Scratch, Roblox, Minecraft and Video Game. The idea behind that series is always the same: one focused project, no assumed knowledge, a finished thing at the end. The 3D print workshop is the first one where the finished thing exists outside the computer, which changes the motivation curve entirely. Kids who stall on step 8 of a coding tutorial will push through step 12 if there's a physical object waiting at the end.\n\nThe workshop uses the same interactive quiz and XP system as every other workshop on the site, gated steps, five quiz types, streak tracking, XP bar, level-up overlays, and a printable certificate at the end. The only difference is the final deliverable isn't a playable game, it's a file you send to a printer."
    },
    {
        "id": 324,
        "date": "17 June 2026",
        "tag": "process",
        "emoji": "📊",
        "title": "My Progress Dashboard and the My First Series Hub",
        "excerpt": "Built a central dashboard tracking XP, levels, badges and streaks across all workshops, plus a new beginner series hub page.",
        "url": "../workshops/my-progress.html",
        "content": "Every workshop on the site saves its own progress to localStorage, XP earned, steps completed, quiz accuracy, streak data. That works fine per-workshop, but there was no way to see the big picture. The My Progress dashboard fixes that. It reads every workshop's localStorage keys, aggregates the numbers, and shows a single global view: total XP, current level, best streak, overall accuracy, and a per-series progress bar for each workshop category.\n\nThere are 16 unlockable badges, things like \"Complete 5 workshops,\" \"Hit a 10-question streak,\" \"Earn 1000 XP,\" \"Finish every My First workshop.\" The badge grid updates live as you work through the site. Below that, each series (Scratch, Roblox, Godot, Unity, Unreal, etc.) gets its own progress bar showing how many workshops you've completed out of the total. A printable certificate section lets you generate a PDF-style summary of everything you've achieved.\n\nThe My First Series hub (my-first-series.html) is a landing page for complete beginners. Instead of dumping them on the full workshop grid, it routes them to the right starting point based on age and interest, Scratch for younger kids, Roblox or Minecraft for the Roblox/Minecraft generation, the video game or 3D print workshops for the ones who want something different. It's the page I'd send to a parent who emails asking \"where should my kid start?\"\n\nWorkshop.html also got an overhaul. Four filter buttons, All Courses, Interactive Builders, Full Courses, Behind the Scenes, let you narrow the grid. Each workshop card now shows a completion badge: a green tick for done, a yellow progress indicator for in-progress, or nothing if you haven't started. The status is pulled from the same localStorage data the dashboard reads."
    },
    {
        "id": 35,
        "date": "10 June 2026",
        "tag": "update",
        "emoji": "🧪",
        "title": "Interactive Workshop System, XP, Quizzes and Progression Across 39 Workshops",
        "excerpt": "Converted all 39 workshops from read-only guides to interactive boot.dev-style courses with quiz gates, XP, levels, streaks and certificates.",
        "url": "workshop.html",
        "content": "Up until this update, every workshop on the site was a long scrollable page of steps, read step one, scroll to step two, keep going until you're done. There was no way to know if anyone was actually following along or just skimming. The entire system has now been rebuilt around interaction. Every step is gated behind a quiz question. You can't move to step 4 until you've answered the question at the end of step 3.\n\nFive quiz types rotate throughout: fill-in-the-blank (type the missing keyword), true/false, order-the-steps (drag or tap items into sequence), predict-what-happens (read a code snippet and pick the output), and standard multiple choice. The variety matters, the same quiz type repeated 15 times in a row kills engagement. Mixing them keeps students thinking differently at each gate.\n\nXP is awarded for every correct answer. A streak bonus multiplies the XP when you get consecutive questions right, three in a row earns 1.5x, five in a row earns 2x. The XP bar sits at the top of each workshop and fills as you progress. When you cross a level threshold, a full-screen level-up overlay fires with confetti and a sound effect. All of this is saved to localStorage per workshop, so you can close the tab and come back exactly where you left off.\n\nFinishing a workshop triggers a completion banner with your final stats, total XP, accuracy percentage, best streak, time taken, plus a confetti burst and a printable certificate you can save as a PDF. The certificate includes the workshop name, your score, and the date.\n\nThe engine behind all of this is workshop-enhancements.js. It handles quiz validation, XP calculation, streak tracking, step locking and unlocking, the level-up animation, progress persistence, and the finish banner. Every workshop includes the same script and the same markup patterns, so adding a new workshop means writing the content and the quiz questions, the progression system comes for free. A series strip at the top of each workshop shows the episode number and links to the other workshops in the same series. All 39 workshops now follow this pattern consistently."
    },
    {
        "id": 34,
        "date": "2 June 2026",
        "tag": "update",
        "emoji": "🧪",
        "title": "Learning Lab Upgraded, 11 Subjects, XP Levels, Study Guides and Sound",
        "excerpt": "The Learning Lab went from 7 subjects to 11, gained a full XP progression system, per-subject study guides, sound effects throughout, star ratings on every c...",
        "url": "../workshops/learning-lab.html",
        "content": "The Learning Lab has been running on 7 subjects since launch. This update takes it to 11, adds a proper progression system, and fixes the thing that was always missing: actual teaching content woven throughout, not just a learn panel bolted on at the end.\n\nFour new subjects: Times Tables (Pip's Tables, speed quiz with streak bonus, table selector from 2× to 12× or mixed), History (Chronicle, 20-question pool covering Ancient, Medieval, Industrial, Modern and Science & Discovery, with a real explanation on every wrong answer), Music (Melody, instruments, composers, notation and theory, timed like Science), and Coding Logic (Logic Lab, variables, loops, if/else, boolean operators, with live code snippets rendered in the browser).\n\nThe XP system tracks total XP across all subjects in localStorage. Five levels: Cadet (0-100), Explorer (100-300), Scholar (300-600), Champion (600-1000), Master (1000+). An XP bar sits in the hero section and shows immediately on first load. A floating \"+XP\" pop animation fires on every game completion. XP is weighted to score, you get more for higher performance.\n\nThe study guides are the part I'm most pleased with. Every subject card now has a \"· Study Guide first\" button. Clicking it opens a full-screen study splash before the game: a character intro, a one-paragraph summary, and four rich learning facts, each with an icon, a title, and a real explanation. The idea is that kids (and parents) can choose to read first or jump straight in. After the study splash, \"Got it, Play Now!\" drops you directly into the game with no extra navigation.\n\nWrong-answer explanations are now in all four new subjects and History. Instead of \"❌ The answer was: Britain\" you get \"❌ Britain, Britain had coal, iron, rivers, and empire trade, the perfect conditions for industrialisation to begin.\" Every question in the History, Music and Logic banks has a custom explain field.\n\nSound effects (Web Audio API, no files required) now fire throughout all 11 games, correct answer chime, wrong buzz, and a win fanfare on completion.\n\nStar ratings replaced the old \"Best: X\" badge on cards. One star for any play, two for 50%+ score, three for 80%+. Much more motivating at a glance.\n\nThe homepage had linked to learn.html for over a year, a page that doesn't exist. Fixed to learning-lab.html. Both Learning Lab and Tiny Learners are now in the main nav."
    },
    {
        "id": 33,
        "date": "2 June 2026",
        "tag": "process",
        "emoji": "🌟",
        "title": "Tiny Learners, A Drawing Studio and Ten Tap-to-Play Activities for Ages 4-6",
        "excerpt": "Built from scratch for the youngest end of the audience, tap-only, no typing, big buttons, instant feedback. A drawing studio plus ten activities: counting, ...",
        "url": "../workshops/tiny-learners.html",
        "content": "The Learning Lab was already targeting ages 6-12 well. The newer book characters, especially Echo, Pip and Stardust, are written for ages 3-7. There was a gap: nothing on the site was genuinely designed for 4-6 year olds. Tiny Learners was built to fill it.\n\nThe design constraints were strict. No typing, ever. Buttons must be large enough for small fingers (minimum 80px tap target, most much larger). Feedback must be instant, clear, and celebratory. Wrong answers must not be discouraging. The visual language must be warm and bright, not the dark theme of the Learning Lab.\n\nThe Drawing Studio is the centrepiece. A touch-and-mouse canvas with twelve colours, three brush sizes, eraser, stamp mode (16 emoji stamps), undo stack up to 15 states, clear, and save as PNG. Every tool works with both mouse and touch, with pointer events normalised so an iPad Pro in landscape behaves identically to desktop. The stamp mode was a late addition, kids on tablets kept asking to \"put the turtle on the picture\" during testing.\n\nThe ten activities cover the key early years learning areas: Count with Pip (counting 1-10, objects rendered as emoji grids, tap-to-highlight objects before answering), Colour Explorer (recognise colour names, tap the right swatch), Shape Spotter (8 shapes rendered as SVG with colour labels), Letter Sounds (phonics, which picture starts with this letter, 15 letter pool), Simple Adding (two emoji groups, visual addition), Pattern Play (ABAB/ABC sequences, tap the next item), Big or Small? (visual size comparison with emoji scaled to represent relative size), Odd One Out (categorisation, which doesn't belong), Rhyme Time (which word rhymes with the given word), and Story Order (tap pictures into the right sequence, 7 four-step stories).\n\nAll activities use the same structure: 10 questions, progress dots, correct/wrong colour feedback (green/red), sound effects (Web Audio), confetti and win fanfare on a perfect score, and a star rating saved to localStorage.\n\nThe learning content is aimed at nursery and early primary, all the activities align to early years foundations: number, literacy, shape/space, and understanding the world."
    },

    {
        "id": 29,
        "date": "15 May 2026",
        "tag": "process",
        "emoji": "🥊",
        "title": "Arena Fighter Blueprint A 2-Player Fighting Game in UE5",
        "excerpt": "Wire Blueprints to build a local 2-player fighting game characters, attacks, health bars, knockback and a round system. One of the more complex Blueprint wor...",
        "url": "../workshops/unreal-fighter-workshop.html",
        "content": "Arena Fighter is the most mechanically complex Blueprint workshop so far. A fighting game requires two independent character controllers running simultaneously, an input system that separates player 1 and player 2 on the same keyboard, hit detection that applies to the opponent (not the self), knockback physics, a health system per player, and a round system that resets state. Every one of those is a Blueprint problem.\n\nThe workshop builds the full stack across its steps: character Blueprint with movement and idle animation, attack Blueprint with a collision box that activates on input and deactivates after the swing, a hit detection interface that allows any actor to receive damage, the health component shared between both characters, HUD widgets for each player's health bar, knockback using AddImpulse on the mesh, round reset logic triggered when health reaches zero, and a best-of-three round counter.\n\nThe live preview is a 2D canvas simulation of the fight two rectangles, health bars, attack flash, round counter, running in the browser. Students can play it with keyboard controls (WASD vs arrow keys) while wiring the real Blueprint version. The simulation is intentionally lo-fi; the point is to understand the logic before worrying about art."
    },
    {
        "id": 28,
        "date": "15 May 2026",
        "tag": "process",
        "emoji": "🔧",
        "title": "Blueprint Clicker The Gentlest Entry Point to Unreal Blueprints",
        "excerpt": "A 25-step Blueprint workshop built around a clicker game coins, upgrades, idle income and unlockable content. The simplest possible loop for teaching Bluepri...",
        "url": "../workshops/unreal-clicker-builder.html",
        "content": "The clicker format was chosen deliberately as the entry point for UE5 Blueprints. Every other Blueprint workshop on the site the shooter, the roguelite, the zombie survivor, the racer, assumes you can already read a Blueprint graph. The clicker workshop assumes nothing. A clicker game reduces the logic surface area to almost zero: click button, number goes up, spend number, other number goes faster. That simplicity means every Blueprint node we add has one clear job and one visible result.\n\nThe 25 steps move from \"what is a Blueprint\" to a complete idle clicker with four upgrade tiers, an idle income system, and a visual unlock sequence. Every step adds exactly one node or one system. The live preview panel shows a working clicker in the browser click the coin, watch the count rise, buy an upgrade, watch the income tick. Students follow the same logic in UE5 alongside the browser simulation.\n\nKey Blueprint concepts covered: Event Graph vs Construction Script, variables and their types, Event Tick for idle income, Button OnClicked events, Branch nodes for conditional upgrades, Format Text for HUD display, and Save Game for persistence. By step 25 students have used every fundamental Blueprint node type."
    },
    {
        "id": 27,
        "date": "14 May 2026",
        "tag": "process",
        "emoji": "🏎️",
        "title": "Racing Blueprint Build a Racing Game in Unreal Engine 5",
        "excerpt": "A Blueprint workshop for UE5 that mirrors the Race Builder format car physics, rival AI, lap counter, boost pads and a finish line but wired with Blueprint n...",
        "url": "../workshops/racing-blueprint.html",
        "content": "Racing Blueprint is the Unreal Engine companion to the JavaScript Race Builder workshop. The same systems car physics, rival AI, lap detection, boost pads, finish line but built entirely with Blueprint visual scripting in UE5. The pairing was deliberate: students who start with the JS version understand the logic, and the Blueprint version shows them how the same ideas are expressed in a professional engine.\n\nThe Blueprint version goes deeper on the physics side. Instead of arcade angular velocity we use UE5's Vehicle Physics component, which gives proper weight transfer, tyre grip, and suspension. The first several steps are about understanding what the engine gives you for free versus what you need to wire yourself. Spoiler: UE5 handles a lot, but lap counting, boost pads, rival spawning, and the HUD are all Blueprint work.\n\nRival AI uses a spline-following behaviour each rival has a racing line spline placed around the track, and their AI controller walks them along it at a speed that scales with the player's current pace. It's not reactive racing AI, but it creates convincing pressure and gives students a clean introduction to splines and AI controllers without needing a full behaviour tree.\n\nThe live preview panel runs a canvas simulation of the race at each step same oval track, same boost pad logic, same lap counter so students can see the race running before they've touched Unreal. It's a learning scaffold: understand the system first, then wire it in the engine."
    },
    {
        "id": 26,
        "date": "14 May 2026",
        "tag": "process",
        "emoji": "🧟",
        "title": "Zombie Survivor Blueprint A Wave Survival Game in UE5",
        "excerpt": "A new 30-step Blueprint workshop for Unreal Engine 5 fixed overhead camera, AI zombie hordes, weapons, barricades, wave escalation, and a score system. No C+...",
        "url": "../workshops/unreal-zombie-survivor.html",
        "content": "Zombie Survivor came from wanting a Blueprint workshop that teaches AI behaviour in a way students can immediately see and feel. The Nuclear Blueprint workshop covers AI in the context of a roguelite enemies approach, they shoot, you dodge. But a wave survival game isolates the AI question and makes it the whole game. How many? How fast? How do I stop them? Those are the three tensions and they drive every decision in the design.\n\nThe 30 steps cover the full stack: setting up the overhead camera, building the player pawn with Blueprint movement, spawning the first zombie and wiring its AI with a simple behaviour tree (seek player, close distance, attack), adding weapons with hit detection, placing barricades, wiring the wave system (each wave increases spawn count and zombie speed), adding night vision as a limited resource, connecting a score multiplier to wave number, and a final polish pass on the HUD.\n\nThe live preview panel shows a top-down canvas simulation that mirrors the Blueprint logic at each step. Students see zombie count, wave number, player health, and score update in real time as they wire each system. The simulation isn't Unreal it's a lightweight JS canvas version of the same logic so it runs in any browser with no install.\n\nThe workshop is aimed at students who've completed Nuclear Blueprint or the Unreal Blueprint Shooter and want to push into AI systems and survival game design. It assumes familiarity with the Blueprint editor but not with behaviour trees."
    },
    {
        "id": 25,
        "date": "14 May 2026",
        "tag": "process",
        "emoji": "🏎️",
        "title": "Race Builder A Step-by-Step Top-Down Racing Workshop",
        "excerpt": "A new Live Builder workshop in the Nuclear Blueprint style 10 steps, a live canvas preview, and a complete top-down car racer by the end. Design your car, wi...",
        "url": "../workshops/race-builder.html",
        "content": "The idea came from a student who likes racing games. The workshop library had runners and platformers and shooters but nothing with a track, rivals, or a lap counter. A top-down oval racer is a surprisingly clean fit for the step-by-step Live Builder format because every mechanic is genuinely additive: you start with just a car on a grid, and each step makes it more of a game.\n\nThe structure follows Nuclear Blueprint exactly. Left column has numbered steps with a tab bar at the top. Right column is the live canvas, sticky at viewport height, updating as soon as you click Apply. A HUD shows position, current lap, speed, and race time. A progress bar tracks how far through the build you are.\n\nThe 10 steps cover: naming and colouring the car (first object in the engine), top speed, acceleration, handling (angular velocity and arcade car physics), drawing the oval track with off-track slowdown, adding AI rivals with a simple steering behaviour, setting total laps with angle-based detection, placing boost pads with a recharge timer, wiring the finish line with position ranking, and a final open tuning step.\n\nEvery value the student sets changes something real. Handling 0.055 vs 0.075 is the difference between understeer and snap oversteer. Boost multiplier 1.4 vs 2.0 is the difference between a helpful shove and a rocket launch. The design intention is that students tune it until they enjoy driving it then hand it to someone else and see if they can beat the lap time.\n\nThe game engine is vanilla JS and Canvas API: no libraries, no build step. Rivals use a single steering behaviour read the track angle 0.15 radians ahead of current position, steer toward the midpoint. It looks convincing enough to race against. The boost pads are positioned at four points around the oval and disable for 3 seconds after collection. The finish line is a chequered strip rendered at the top of the oval; laps are counted by detecting the wrap from ~π to ~-π in the car's angular position."
    },
    {
        "id": 24,
        "date": "11 April 2026",
        "tag": "process",
        "emoji": "☕",
        "title": "Cozy Cafe Match A Match-3 with No Timer and No Pressure",
        "excerpt": "Most match-3 games are stressful a timer ticking down, lives running out, ads after every loss. Cozy Cafe Match is the opposite. No timer, no fail state, no ...",
        "url": "../games/cozy-cafe-match-game.html",
        "content": "Match-3 is a really overworked genre, but almost all of them lean on the same handful of stress mechanics a timer at the top of the screen, a heart counter that depletes when you lose, an interstitial ad every two minutes. The fun gets squeezed out by the monetisation hooks.\n\nCozy Cafe Match is the version I wanted to play. The board sits on a cream-and-rose pastel background. The pieces are little drawn snacks pastries, tea, coffee, cake. There's no timer. There's no lose state. Customers come in with a craving for one of the snack types, and matching that snack fills their order. That's the whole loop.\n\nThe whole game is a single self-contained HTML file no build step, no dependencies, no external assets. It works on a phone in portrait, a tablet in landscape, and a desktop browser. The match-3 logic is hand-rolled (cascade detection, special pieces, animation queue) so it can run smoothly without a game engine.\n\nThe aesthetic comes from a small palette cream, rose, mint, cocoa, sun yellow, lavender and Fraunces for headings paired with Nunito for body text. It's deliberately the opposite of the neon-saturated mobile match-3 norm."
    },
    {
        "id": 22,
        "date": "28 March 2026",
        "tag": "process",
        "emoji": "🕹️",
        "title": "Building the JavaScript Platformer Builder A Live Coding Course",
        "excerpt": "A Mario-style platformer that students build by filling in numbers. Gravity, jump force, enemies, health, attack range every value is a design decision they ...",
        "url": "../workshops/js-platformer-builder.html",
        "content": "The idea was simple: instead of teaching JavaScript by having students read code, put the student in the designer seat. They fill in the blanks gravity, jump height, how many enemies, how fast they fall and the game runs live on the same page.\n\nThe platformer itself is a full canvas game with gravity physics, collision detection, coin collection, stomp mechanics, a Z-key attack with cooldown, health hearts, and a win condition. The student never touches the engine. They just tune the values.\n\nEach of the 10 steps introduces one concept with a real code block showing how that variable is used. Step 5 introduces the for loop that's how enemies are spawned. Step 7 introduces array.every() that's the win condition. The JavaScript concepts come in naturally as side effects of the design decisions."
    },
    {
        "id": 21,
        "date": "25 March 2026",
        "tag": "process",
        "emoji": "🐍",
        "title": "The Python Game Builder Fill in the Values, Watch the Game Change",
        "excerpt": "A live dodge-and-collect game where every design decision belongs to the student. Player size, speed, lives, hazard speed fill in the boxes and press Run.",
        "url": "../workshops/python-game-builder.html",
        "content": "The Python Game Builder works differently to the other courses. There is no writing code from scratch. Instead the student fills in yellow input boxes embedded directly inside the code block player size, player colour, movement speed, number of lives, hazard size and speed, spawn rate.\n\nEach value they change is reflected live in the game canvas on the right. The game runs in pure JavaScript, no Pyodide required, which means it loads instantly and works on any device. The Python-style code blocks are there to teach syntax and the logic of variables, but the instant feedback comes from the canvas.\n\nWhat makes this work for an 11-year-old is that every decision has an immediately visible consequence. Set speed to 2 and the player crawls. Set it to 12 and it's barely controllable. That gap is the lesson."
    },
    {
        "id": 20,
        "date": "22 March 2026",
        "tag": "update",
        "emoji": "🔧",
        "title": "Reshuffling the Site One Learn Page, Clear Sections",
        "excerpt": "Workshop and Learn were confusing because the same content kept appearing on both. Merged into one organised Learn page with two clear sections: Interactive ...",
        "url": "../workshops/learn.html",
        "content": "The site had a navigation problem. Workshop and Learn were listed as separate items but contained the same courses. A visitor who clicked both would see the same cards twice and wonder what the difference was.\n\nThe fix: one Learn page with two clearly labelled sections. Interactive Courses at the top all the builders and guided tutorials. Behind the Scenes below, the devlog-style articles about how games and books were made. The Workshop page still exists as a dedicated course hub, but the main navigation sends most visitors through Learn.\n\nThe index homepage got a proper Books section with flip cards (hover to see title, theme, and age range), a Workshop section showcasing the interactive courses, and the Games section now uses real cover images instead of emoji placeholders."
    },
    {
        "id": 18,
        "date": "22 March 2026",
        "tag": "process",
        "emoji": "✨",
        "title": "Building a Discovery Session Showing Students Who I Am in 15 Minutes",
        "excerpt": "A discovery session is the first thing a new student sees. I built mine as a full-screen interactive presentation 7 slides, live game links, and a final slid...",
        "image": "/assets/devlog/18-pages-discovery-session.webp",
        "url": "discovery_session.html",
        "content": "A discovery session has one job: make someone feel something in the first few minutes. Either they want to know more or they don't.\n\nThe format is a seven-slide full-screen presentation built in raw HTML, CSS, and JavaScript. No PowerPoint, no Google Slides, no dependencies. It runs in any browser, works on a projector, and every slide links directly to the real things it describes you can click a game tile on slide four and play the game immediately, without leaving the presentation.\n\nThe slides follow a specific arc. Slide one is purely about presence: the name, the characters, the feeling. Slide two answers \"who are you?\" in four honest sentences. Slide three shows the books as a physical bookshelf. Slide four is the one students usually respond to most six clickable game tiles, each one a door into something they can play right now.\n\nSlide five covers what I actually teach: game design, web development, storytelling, design thinking, building and shipping, and the bit nobody else teaches making work that cares about people. Slide six is the mission. Slide seven hands control back to the student entirely, with six options including the Godot guide, the devlog, and the full content hub.\n\nThe technical details: custom cursor with blend-mode exclusion, CSS star field animation, smooth slide transitions using cubic-bezier easing, keyboard and touch swipe navigation, a progress bar, dot navigation. One HTML file, no external assets except Google Fonts.\n\nThe session runs about 15 minutes. The rest of the hour belongs to the student."
    },
    {
        "id": 19,
        "date": "20 March 2026",
        "tag": "process",
        "emoji": "⚔",
        "title": "Building the MUGEN Workshop Sprite Editors, File Types, and Fighting Game Logic",
        "excerpt": "A complete free course for building MUGEN characters and stages from scratch. Three parts: MUGEN basics, Fighter Factory 3, and a custom dungeon arena stage.",
        "url": "../workshops/mugen-workshop.html",
        "content": "MUGEN is a free fighting game engine from the late 1990s that still has an active community. The barrier to entry is high six different file types, a sprite packer, an animation editor, and a code system that most tutorials explain poorly.\n\nThe workshop breaks it into three interactive sections, each with a sidebar of numbered steps. Part one covers MUGEN basics: what the files are, how they connect, how to get a character on the select screen. Part two covers Fighter Factory 3, the standard community tool for building characters visually. Part three is stage creation: parallax layers, delta values, animated torch elements.\n\nTen downloadable files are included: slide guides for each section, cheat sheets, project briefs for students, a quiz, and a complete dungeon.def template ready to use."
    },
    {
        "id": 16,
        "date": "18 March 2026",
        "tag": "games",
        "emoji": "🌙",
        "title": "Pip's Night Sky Building a Constellation Game from a Children's Book",
        "excerpt": "A drag-and-connect constellation builder tied directly to Pip & The Great Dark. The lantern mechanic moving your cursor reveals hidden starsturned out to be ...",
        "image": "/assets/devlog/16-books-pip-and-the-night-sky.webp",
        "url": "../books/Pip_and_the_night_sky.html",
        "content": "The starting point for Pip's Night Sky was a single question: what would a browser game feel like if it grew directly out of a book rather than just being themed after one?\n\nPip & The Great Dark is a story about a turtle who overcomes his fear of the dark by going outside with his Dad and discovering that the night is full of wonder. The emotional core is about moving from fear to curiosity. That gave me the mechanic: the player holds up Pip's Brave Light lantern and uses it to reveal hidden stars, then connects them into constellations.\n\nThe lantern reveal is the piece I spent the most time on. Moving your cursor around the dark sky lights up an area around it, and stars that fall within that glow become visible and clickable. Stars outside the lantern's reach are completely dark or nearly so. There's a very faint ambient twinkle on undiscovered stars so you have something to aim for, but you genuinely have to explore. That mirrors the emotional journey in the book: the dark isn't empty, it's full of things worth finding, but you have to be willing to move into it.\n\nThere are eight constellations, all named after things from the story: The Turtle, The Brave Light, The Firefly, The Great Dark, Stardust, Dad's Hand, The Moon, and The Shadow. Each one has a quote from the book that appears when you complete it. Connecting the stars requires finding the right edges, wrong connections shake the screen, and right-click undoes the last line.\n\nEight constellations means the game has a natural arc without feeling endless. The names are specific enough to tie the game to the book without requiring the player to have read it first."
    },
    {
        "id": 17,
        "date": "12 March 2026",
        "tag": "process",
        "emoji": "⚙️",
        "title": "The Godot 4 Guide 8 Modules, Free PDF, and What I Learned Writing It",
        "excerpt": "The Godot 4 beginner guide covers everything from installation to exporting your finished game across 8 modules and a bonus particle effects chapter. Writing...",
        "image": "/assets/devlog/17-workshops-godot-tutorial.webp",
        "url": "../workshops/godot_tutorial.html",
        "content": "The Godot guide exists because I kept starting tutorials online and hitting walls not because the content was wrong, but because it assumed I already knew things I didn't.\n\nThe guide covers 8 modules: setting up your project, creating a player with CharacterBody2D, movement and jumping physics, building levels with TileMaps, enemy AI using RayCast2D, collectibles and HUD, finishing touches with sound and menus, and finally exporting your game to PC and HTML5. There's also a bonus chapter on particle effects for dust trails and landing impacts.\n\nEach module builds directly on the last. By the end you have a complete, exportable 2D platformer not a toy prototype but something you could actually share.\n\nThe node-and-scene architecture is Godot's most distinctive feature and the thing that trips beginners up most. I spent more time on that section than any other, because if you don't understand it, the rest of the engine doesn't make sense. GDScript is genuinely approachable for anyone who has done any Python the syntax is clean, readable, and event-driven in a way that becomes intuitive quickly.\n\nThe thing I didn't expect: writing the guide taught me Godot better than actually using it did. When you have to produce a complete sentence about how something works, the gaps in your understanding become immediately obvious. I found about a third of what I thought I knew about Godot while writing the sections about it.\n\nThe full guide is a free PDF download on the tutorial page."
    },
    {
        "id": 15,
        "date": "12 March 2026",
        "tag": "games",
        "emoji": "🦊",
        "title": "Lumo's Firefly Shooter Building a Bubble Shooter from a Book Character",
        "excerpt": "A hex-grid bubble shooter where you play as Lumo, shooting coloured fireflies to clear the board completely. The hardest part wasn't the grid maths it was ge...",
        "image": "/assets/devlog/15-books-lumo-and-the-grumble-grit.webp",
        "url": "../books/lumo_and_the_grumble_grit.html",
        "content": "Lumo's Firefly Shooter started as a simple idea: take the Bust-A-Move bubble shooter format and build it around Lumo. A hex grid of coloured fireflies at the top, Lumo standing at the bottom holding his aim arrow, shoot to match three or more.\n\nThe grid maths for a hexagonal arrangement is more involved than a square grid. Cells in odd rows are offset by half a cell width, and neighbours depend on row parity. The flood-fill for matching groups has to handle rainbow bubbles that match everything, and floating disconnected clusters that drop when their support is removed.\n\nThe core design problem was making the game feel winnable. The original version cleared when four or fewer bubbles remained. Changing it to zero board must be completely empty immediately made the game feel more purposeful. But it also made it possible to get stuck with unmatchable colours. The solution was to bias the bubble queue heavily toward colours currently on the board: the next bubble is weighted four-to-one toward whatever's still up there, so you almost always have something useful.\n\nFive special bubble types ended up in the game: Rainbow (matches any colour), Bomb (clears an area with screen shake), Star (grants a power-up), Freeze (stops penalty rows for several shots), and Scatter (plants three random bubbles at the landing site). The power-ups Multi-shot, Bomb, Slow-mo, Ghost, and Freeze stack on top of those.\n\nLumo himself is drawn in canvas from an embedded image with the background removed. He bobs gently and throws a brief excitement animation whenever a match lands. The sound engine uses the Web Audio API exclusively with harmonic chord pops that grow richer with larger matches."
    },
    {
        "id": 10,
        "date": "3 March 2026",
        "tag": "games",
        "emoji": "🚀",
        "title": "VoidRush Building a Neon Space Runner with a Monster in It",
        "excerpt": "Three lanes, a dwindling fuel tank, and a void creature made of tentacles and glowing eyes. Here's how VoidRush went from a scrapped fox runner to something ...",
        "image": "",
        "url": "../games/voidrush.html",
        "content": "VoidRush has a weird origin story. The HTML file was originally called Barnaby's Big Run a side-scrolling fox runner that never quite worked. The controls felt off, the art direction was muddy, and I couldn't figure out what made it fun rather than just fast. So I scrapped everything except the file name and started again with a completely different concept.\n\nThe new idea came pretty quickly: three-lane endless runner, deep space, cyberpunk neon aesthetic, and instead of a timer or lives system, you survive on fuel. You're constantly burning through it. Collect canisters or you die. That one mechanic changes how the whole game feels, it's not about dodging forever, it's about managing a resource under pressure.\n\nThe void creature was always part of the plan. I wanted something that felt like a consequence rather than a timer a thing that actually hunts you. The further you fly and the lower your fuel, the more it wakes up. At low proximity it's just a purple glow at the bottom of the screen. At high proximity it has eyes. The eyes blink. Then the tentacles start reaching up. I spent a disproportionate amount of time on the tentacle math they use bezier curves now, with each one independently phased so they move like they're breathing.\n\nThe ship is drawn entirely in canvas: hull, cockpit, swept wings, thruster flame. The flame changes colour and length on the space bar boost it goes from cyan to green and doubles in height. Took a few iterations to get right without it looking like a birthday candle.\n\nSound design was the last thing I added and made the biggest single difference to how it feels. Fuel pickups get a rising chime. Credits get a triple ping. Hits get a noise burst lowpass filtered to sound crunchy rather than harsh. The void groan a distorted sawtooth that drops in pitch plays whenever the proximity meter gets high and has a cooldown so it doesn't loop annoyingly. Before sound it felt clinical. After sound it felt like a game.\n\nThe page wrapper went through a full redesign to match the rest of the site. The hero section has a live canvas the same void creature animation, but slower and less threatening, running in the background before you even click play. The game launches as a fullscreen overlay so it doesn't feel like a browser iframe.\n\nOne thing I'd still like to add: a proper upgrade shop between runs, using the credits you collect. The infrastructure is there credits are tracked and saved. Just needs the shop screen."
    },
    {
        "id": 9,
        "date": "3 March 2026",
        "tag": "games",
        "emoji": "🦎",
        "title": "Echo's Fruit Catch Making a Browser Game for Very Young Children",
        "excerpt": "Designing a game for ages 3-8 is a completely different problem to designing for anyone else. Simple controls, big targets, forgiving hitboxes, tilt support,...",
        "image": "",
        "url": "../games/echo_fruit_catch.html",
        "content": "I wanted to make a game that a three-year-old could actually play. Not \"kids can probably figure this out\", genuinely playable by small hands with small attention spans. That constraint shaped every single decision.\n\nThe control scheme is arrow keys on desktop, phone tilt via the DeviceOrientation API, and swipe as a fallback. Tilt controls feel natural for young children because there's nothing to learn you physically move the phone and the character moves. On iOS 13+ you have to explicitly request permission for device orientation, so the start button triggers that request automatically. Swipe works as a backup for tablets or for kids who haven't quite got the tilt motion yet.\n\nEcho is drawn entirely in canvas. She's a simplified version of the sticker art pink axolotl body, green cape, little gills, tail that wags as you move, and eyes with a white shine dot. I kept the shapes chunky and readable because the game renders at full screen size and small children will be playing on phones held at arm's length.\n\nThe hitboxes are deliberately generous. If you're anywhere near a fruit, you catch it. If you're anywhere near a rock, you take damage. Young children don't have the fine motor precision to thread through small gaps, so I made the catch radius bigger than it looks and the damage radius roughly the same. Three hits and game over enough forgiveness that a mistake doesn't feel instant but not so many lives that the game never ends.\n\nThe level system ramps gradually. Every 10 fruit caught, fruit falls a little faster and rocks become slightly more frequent. The ramp is gentle enough that a child can stay in a comfortable zone for a while before it gets genuinely hard. There's a visual flash and a fanfare sound on level up the screen briefly goes gold because kids love feedback. Every catch pops a little floating score number and particles. Rocks explode with a \"💥 Ouch!\" text. Stars get a four-note twinkle.\n\nThe background is all canvas too parallax clouds drifting across a sky gradient, a sun with rotating rays, a scrolling grass ground. It runs smoothly on older phones because none of it is particularly expensive to render.\n\nOne thing I'm happy with: the game over screen adapts its message to your score. Under 5 you get \"Good try!\" Under 15 you get \"Good try, keep going!\" Over 30 you get \"Amazing Echo caught SO much fruit!\" Small children respond really well to personalised positive feedback, even if they can read it."
    },
    {
        "id": 8,
        "date": "26 February 2026",
        "tag": "games",
        "emoji": "⚡",
        "title": "Building Arcane Citadel From Broken Spells to Chain Lightning",
        "excerpt": "What started as a quick tower defence prototype turned into a full roguelite with chain lightning, a wave shop, screen shake, and a minimap. Here's how it ca...",
        "image": "",
        "url": "../games/arcane_citadel.html",
        "content": "Arcane Citadel started as a pretty simple idea you control a mage, protect a tower, enemies come in, you shoot. Clean premise. The first version worked, mostly, but had some rough edges that made it feel unfinished to play.\n\nThe biggest issue was the shooting. Spells fired in whatever direction the player was moving so if you stood still, everything shot to the right. That's not a game, that's a confetti cannon. The fix was straightforward: at the moment of firing, find the nearest enemy and calculate the angle to them. The mage now auto-aims, which feels much better and lets you focus on positioning rather than fiddling with aim.\n\nThere was also a nasty splice-inside-forEach bug. When an enemy died mid-loop, it got removed from the array, which shifted all the indices enemies after it would get skipped. The fix was to collect all the things that need removing into a Set during the loop, then filter them out afterwards in one pass. Boring fix, but it matters.\n\nThe chain lightning is what makes the game feel distinct. The visual is a jagged multi-point arc I generate 10-12 random intermediate points along the straight line between caster and target, offset each one sideways, and connect them. Fire twice and draw a bright white core on top of the glow arc. The chain mechanic hits the nearest enemy, then bounces to the nearest unchained enemy within range, then again, with a short delay at each hop so you can watch it travel.\n\nFor the shop, I wanted upgrades that changed how the weapon worked, not just made numbers bigger. Prismatic Fork splits the bolt into three. Thunder Burst adds AOE splash. Frost Veil slows hit enemies to 40%. Crimson Pact heals the tower on every kill. Storm Surge halves bounce delay. These layer a bolt can fork three ways, each with AOE, each slowing, each healing. That compound feeling is the roguelite loop I was going for.\n\nA few small things that made a big difference: screen shake scaled to damage, a minimap showing enemy positions colour-coded by type, enemy HP bars that appear after first hit, and a proper end screen with score, wave, kills, and coins. WASD was a late addition but honestly should have been day one."
    },
    {
        "id": 7,
        "date": "10 February 2026",
        "tag": "games",
        "emoji": "💎",
        "title": "Gem Match Building a Match-3 That Feels Good in Two Minutes",
        "excerpt": "A browser match-3 with a global leaderboard, bomb gems, wild gems, fever mode, and cascading combos. The hard part wasn't the matching it was making the two-...",
        "image": "",
        "url": "../games/gem_match.html",
        "content": "Match-3 is one of those genres where the core mechanic is obvious and everything else is design. Swap two adjacent gems, if three or more of the same colour line up they clear, the board refills. That part took about an hour to build. Making it actually feel good took considerably longer.\n\nThe two-minute timer was a deliberate choice. Short enough that you're always in one more game territory, long enough that a skilled run can get genuinely complex. The challenge was making the countdown feel exciting rather than anxiety-inducing. The answer was fever mode a multiplier system that activates when you chain matches quickly. In fever mode the board border glows, the score multiplier ticks up, and the time bar pulses. It reframes the last 30 seconds as opportunity rather than panic.\n\nCascades were the most satisfying thing to implement. When cleared gems are replaced, the new ones can create new matches, which clear and refill again. Each cascade level adds a multiplier so a 3x cascade on a wild gem in fever mode can produce a ridiculous single-turn score. I spent a lot of time tuning how often cascades naturally occur. Too rare and the game feels dry. Too common and skill stops mattering.\n\nBomb gems (created by matching 5 in a row) clear a 3x3 area and are the most tactically interesting element. You can hold one in position and deliberately build matches around it to detonate it in the densest cluster. Wild gems (matching 4 in an L or T shape) match any colour, which creates interesting decisions when you're trying to build a chain.\n\nThe leaderboard uses localStorage for personal best and a simple shared storage API for the global board. It shows the top 10 scores with names, which adds a small but meaningful social dimension seeing that someone scored 8,400 when your best is 4,200 is motivating in a way a solo best-score tracker isn't.\n\nVisual polish ended up being important. Gems have a slight 3D appearance with a white shine dot. Cleared gems burst into particles in their own colour. The board has a subtle scanline overlay. None of these are technically interesting but together they make the game feel considered rather than functional."
    },
    {
        "id": 6,
        "date": "28 January 2026",
        "tag": "games",
        "emoji": "✨",
        "title": "Stardust Collector The First Browser Game, and What It Taught Me",
        "excerpt": "Stardust Collector was the first game I built for the site. A simple space shooter where you collect glowing stardust and dodge hazards. It's not the most co...",
        "image": "",
        "url": "../games/stardust_collection.html",
        "content": "Stardust Collector was the first real browser game I built for this site, and like most first things, it's both rougher and more important than anything that came after.\n\nThe concept is straightforward: you're a small spaceship in deep space, stardust drifts across the screen in glowing particles, you collect it, hazards appear, you dodge them, the pace increases. No lives, no timer just you and a score counter and the question of how long you can keep going.\n\nThe canvas setup was the first thing I had to actually understand. You need a game loop a function that clears the canvas, updates all the positions, draws everything, and then calls itself on the next animation frame using requestAnimationFrame. That loop runs at roughly 60 times per second on most devices. Everything in the game the ship, the stardust, the hazards, the particle effects is just state that gets updated and redrawn every frame. Once that clicked, the rest followed naturally.\n\nThe ship is a simple polygon drawn in canvas path commands a nose point, two wing points, a thruster point. Not complicated, but I was pleased with how readable it stayed at small sizes. The stardust particles are circles with a glow shadow, colour-shifted through gold and white and soft blue depending on their \"value\" tier. Nova stardust the rare golden ones still makes a satisfying pop when you collect it.\n\nSound was where I first started playing with the Web Audio API. Stardust pickups use a short sine wave tone that gets higher as your combo builds. Hazard hits use filtered noise. It's rough compared to what I'd build now but the principle synthesising sound procedurally rather than loading audio files is the same technique I've used in every game since.\n\nThe high score system uses localStorage, which is fine for a personal best but doesn't create any social comparison. Later with Gem Match I added a shared leaderboard and immediately noticed how much more replayable it made things. That's probably the main thing I'd go back and add here.\n\nLooking at it now, the code is messier than I'd write today variables scattered at the top level, a few magic numbers, some logic in the wrong place. But it works, and it was the project that made everything else possible."
    },
    {
        "id": 5,
        "date": "15 January 2026",
        "tag": "games",
        "emoji": "🃏",
        "title": "Three Tabletop Games and What Each One Was Really About",
        "excerpt": "Candy Kingdom, Cozy Creatures, and Call of the Cards are three very different games that share one origin: I wanted to make things people could physically ho...",
        "image": "",
        "url": "../games/candy_kingdom.html",
        "content": "Before I built anything for a browser, I designed tabletop games. There's something about physical game design that forces clarity in a way digital design doesn't you can't patch a card game after someone's already bought it, and you can't add a tutorial button to a rulebook. The constraints are good ones.\n\nCandy Kingdom Adventure was the most ambitious of the three. It's a tabletop RPG full adventure game design document, map, character types, quest structure, the works. The setting is a sugary fantasy world where the Candy Kingdom has fallen under threat and a group of small adventurers has to restore it. It started as a thing I was designing for younger players who hadn't played D&D and found the rulebooks intimidating. The goal was a game that felt rich enough for adults who love the genre but approachable enough that a nine-year-old could run a session. Whether I hit that target is genuinely hard to say I'm too close to it. But the design document is thorough and the world is one I still enjoy thinking about.\n\nCozy Creatures: The Ultimate Snuggle is a cooperative card game for 1-4 players. Everyone plays a creature trying to build the perfect snuggle pile matching comfort types, managing temperature cards, avoiding the one grumpy creature who keeps showing up and disrupting everything. It's deliberately low-stakes and cosy in tone, which turned out to be harder to design for than competitive tension. Making something feel warm and gentle without being boring required careful attention to the rhythm of turns there had to be just enough decision-making to feel engaged without ever feeling stressed.\n\nCall of the Cards is the sharpest of the three a fast two-player fantasy card game built for quick sessions. Draw cards, play attacks, manage your hand, try to out-think the person across from you. It's the game that most clearly shows my love of tight, efficient card games where every decision matters. The prototype has been playtested more than the others and the feedback shaped it significantly: the original hand size was too large (decisions took too long), the rare legendary cards were too swingy (one draw could just win), and the mana curve needed flattening in the mid-game. All of those things are fixed in the current version.\n\nThe thing all three share: they were made to be played with other people in the same room. That specific intention shapes the design in ways that are hard to articulate but easy to feel when you're playing."
    },
    {
        "id": 4,
        "date": "5 January 2026",
        "tag": "books",
        "emoji": "🐢",
        "title": "Writing Pip & The Great Dark, A Book About Fear That Isn't Scary",
        "excerpt": "Pip is a turtle who's brave in the daytime and terrified at night. Writing a book about fear for young children turned out to be one of the harder creative p...",
        "image": "/assets/devlog/4-books-pip-and-the-night-sky.webp",
        "url": "../books/Pip_and_the_night_sky.html",
        "content": "Pip came from a real observation: children who are completely fearless in daylight can become genuinely distressed at bedtime, and the standard adult response \"there's nothing to be scared of\" doesn't help and arguably makes things worse. It dismisses the feeling rather than validating it.\n\nSo the first decision in writing Pip was to let the fear be real. Pip is brave. He's described as brave in the very first line. But that bravery doesn't extend to the dark, and the book doesn't treat that as a contradiction or a failing. \"The dark feels large,\" he says, which I still think is one of the most accurate descriptions of childhood night fear I've come across. It's not about monsters. It's about the feeling that familiar space has become vast and unpredictable.\n\nThe structure is simple: Pip's father introduces the Brave Light a small lantern and together they go outside into the dark. What they find there isn't scary. It's beautiful. The Great Dark is hiding stars, and fireflies, and the sound of the world breathing at night. The fear doesn't disappear, exactly, but it gets context. The dark isn't a threat; it's just a different kind of space.\n\nWriting in rhyme for picture books is a technical skill I had to work at. The metre has to be consistent enough that a parent reading aloud finds a natural rhythm, but not so sing-songy that it feels cheap. The rhymes should feel inevitable rather than forced when you land on the right word, you feel it, and when you're reaching for one that almost works, you feel that too. I rewrote several spreads multiple times to get the cadence right.\n\nThe Brave Light prop in the story is deliberate. Young children often respond well to physical objects that give them a sense of agency over their fear a torch, a nightlight, a special toy. The book doesn't prescribe any of those specifically; it uses the lantern as a symbol that parents can adapt to whatever works for their child.\n\nPip ended up being the project that most clearly defined what I want the books to do: start from something emotionally true, treat the child's experience with respect, and end somewhere genuinely hopeful rather than dismissively reassuring."
    },
    {
        "id": 3,
        "date": "10 December 2025",
        "tag": "books",
        "emoji": "🏔️",
        "title": "Echo and the Mountain of Choices Writing a Book About Trying",
        "excerpt": "Echo is a pink-gilled axolotl who wants to climb a mountain. The story is really about the courage it takes to try something when you're not sure you can do ...",
        "image": "",
        "url": "../books/Echo_and_the_mountain_of_choice.html",
        "content": "Echo started with a phrase I kept coming back to: \"try a small try.\" It's the kind of thing you say to a child who's standing at the bottom of something overwhelming a climbing frame, a swimming pool, a new school and it works because it makes the task smaller without dismissing it. You're not saying it's easy. You're saying you only have to do the smallest possible version of it right now.\n\nThe mountain as a metaphor felt right immediately. Mountains are universally understood as hard, high, and worth reaching the top of. And they're genuinely climbable not by leaping to the summit, but by taking a series of steps. The lesson isn't \"believe in yourself and anything is possible,\" which is both vague and occasionally untrue. It's more specific: big things are made of small things, and you can do the small thing in front of you.\n\nEcho is a junior scout swimmer from the Sunken Valley who's never climbed anything higher than a pebble. The mountain she wants to climb has a legendary flower at the top that changes colour wherever you go. That detail matters it's a reason to want the thing, not just a symbol of achievement. Echo wants that specific flower.\n\nShelly the Snail is the book's secondary character and ended up being my favourite to write. She's patient, slow, and full of quiet wisdom \"a mountain is just steps stacked so\" and she doesn't carry Echo up anything. She just reminds her what she already knows. I wanted to avoid the pattern of the wise adult who solves the child's problem. Shelly observes, encourages, and then gets out of the way.\n\nThe repetition in the text \"try a small try\" appearing at key moments is structural. Picture books use repetition to build rhythm and allow children to participate: once they've heard it twice, they'll say it the third time. That's the intent. By the end I want children to feel like they own that phrase.\n\nThe book is still in the illustration phase, which is its own creative process. The challenge with an axolotl protagonist is making her immediately readable as determined and nervous at the same time, those are subtle emotional states to convey in a character design."
    },
    {
        "id": 2,
        "date": "20 November 2025",
        "tag": "books",
        "emoji": "🦊",
        "title": "Lumo and the Grumble Grit Writing About Anxiety Without the Word Anxiety",
        "excerpt": "Lumo is a young fox who wakes up with a heavy, grey, prickly feeling he can't explain. The Grumble Grit. Writing this book was about finding a way to name so...",
        "image": "/assets/devlog/2-books-lumo-and-the-grumble-grit.webp",
        "url": "../books/lumo_and_the_grumble_grit.html",
        "content": "Lumo came from a very specific problem: children often experience anxiety, low mood, or just the particular heaviness of a bad day without having language for it. They can't say \"I'm feeling anxious today\" because they don't know that word yet, and even if they did, it might not be accurate. What they can say is: \"I feel like there's something heavy and grey and prickly on me.\" And adults often don't know what to do with that.\n\nThe Grumble Grit is that feeling given a name and a shape. It's not a monster it's not something that attacks Lumo or chases him. It just sits on him. Heavy and uncomfortable and impossible to shake with willpower alone. I was deliberate about not making it something to be defeated because that's not how that feeling works, and children know it. You can't defeat a bad mood by trying harder.\n\nThe resolution isn't that the Grumble Grit goes away. It's that Lumo finds small things that make it lighter. Watching fireflies. Painting. Noticing a snail wobble along a leaf. The courage the book talks about is quiet, patient courage \"not loud, not fast, solid as brick.\" Standing at your own steady pace. That's the line I'm most attached to in the whole book.\n\nI wanted the language to feel slightly otherworldly Zingle-Zangs and Ouchy-Oofs appear alongside the Grumble Grit because giving unfamiliar names to familiar feelings creates a useful distance. It makes the feeling discussable. After reading the book, a child can say \"I've got a Grumble Grit today\" and a parent immediately knows what that means and what kind of response is likely to help.\n\n24 pages is a constraint I gave myself based on typical picture book length and what I think the story needs. Lumo is short enough to read at one sitting without dragging, and long enough that the emotional arc has room to breathe. The illustration brief for the cover concepts I've been working through prioritises purple and silver Lumo's colours and a sense of soft light emerging through the grit, which is the visual metaphor I keep coming back to."
    },
    {
        "id": 1,
        "date": "1 November 2025",
        "tag": "books",
        "emoji": "🌌",
        "title": "Stardust's Cosmic Adventure Writing a Book About Belonging",
        "excerpt": "A tiny speck of stardust who feels too small to matter goes on a journey through the cosmos and discovers that everything everything is connected. This one s...",
        "image": "",
        "url": "../books/Stardust.html",
        "content": "Stardust started with the question every parent eventually faces: how do you make a child feel genuinely significant rather than just told they're special? \"You're special and unique\" lands differently to \"you are literally made of the same stuff as stars, and always will be.\"\n\nThe second version is true. That's the difference. The book leans into that truth not as a metaphor or a comfort, but as an actual description of how the universe works. The carbon in your body was forged in stellar cores. The iron in your blood came from supernovae. You are, in the most literal sense, made of the cosmos, and you'll eventually return to it. That's not sad. It's extraordinary.\n\nThe challenge was making that concept land for a child under eight. The word \"stardust\" does a lot of work it's already half-magical in how children hear it, so using it as a character name rather than a phenomenon means the science is embedded in the story rather than explained alongside it. The protagonist is tiny, curious, uncertain of their place, and ultimately discovers that being small is compatible with being enormously important. That emotional arc mirrors the scientific truth without needing to explain stellar nucleosynthesis.\n\nThe prose style here is lyrical rather than rhyming longer, flowing sentences that feel dreamlike and cosmic. I wanted it to read like a bedtime book where the sound of the words matters as much as the meaning. The illustrations in this book have to do a lot of heavy lifting: depicting scale across the cosmos, warmth within that scale, and a tiny protagonist who feels significant rather than lost. That's a genuinely hard brief for an illustrator.\n\nThe connected browser game Stardust Collector came after the book and is basically the same emotional territory in interactive form: you're small, space is enormous, your job is to collect stardust before it disperses. The game doesn't explain the book's themes; it just exists in the same world."
    },
    {
        "id": 11,
        "date": "15 October 2025",
        "tag": "books",
        "emoji": "🔧",
        "title": "Elara & The Wire-Web Key Why I Wrote a Cybersafety Book",
        "excerpt": "Elara's tablet opens a portal to the Wire-Web, a vivid digital world where shadowy Snatchers collect secrets and passwords are literal keys. The goal was to ...",
        "image": "/assets/devlog/11-books-elara.webp",
        "url": "../books/Elara.html",
        "content": "The problem with most cybersafety content for children is that it's built around fear. Don't do this. Watch out for that. Strangers are dangerous. Which is all true, but it's also paralyzing it makes the internet sound like a minefield that should ideally be avoided, rather than a genuinely interesting place that has specific hazards you can learn to navigate.\n\nI wanted to write the opposite of that. A book where the online world is vivid and exciting and worth being in, and where the skills you need to stay safe strong passwords, careful sharing, trusting your instincts are presented as tools for adventure rather than shields against danger.\n\nThe Wire-Web as a setting grew out of thinking about how to visualise the internet for a child who's never had to think about infrastructure. It's tangled, it's vast, it's full of pathways that connect unexpected things, and things in it have both a surface appearance and a hidden truth. The Snatcher the villain doesn't attack Elara. It collects information quietly, which is actually more accurate to how online harm tends to work.\n\nThe password mechanic is the one I'm happiest with narratively. In the Wire-Web, passwords are literal keys. Having a weak one means the doors in the Wire-Web are flimsy and easy to push through. Having a strong one long, unusual, made of words that mean something only to you means your doors are heavy and hard to breach. That's not a metaphor for effect; it's structurally accurate. Children who understand that explanation tend to remember it.\n\nThe book is coming soon to Amazon and Etsy. The page is live with a full story description, character detail, and a sample spread. I'm excited about this one. The subject matter feels genuinely important and the adventure framing feels right."
    },
    {
        "id": 12,
        "date": "5 September 2025",
        "tag": "process",
        "emoji": "⚙️",
        "title": "Writing a Godot 4 Beginner's Guide And What I Actually Learned",
        "excerpt": "I wrote a beginner's guide to Godot 4 while learning it myself. That turns out to be a surprisingly good way to learn something writing it down forces you to...",
        "image": "/assets/devlog/12-workshops-godot-tutorial.webp",
        "url": "../workshops/godot_tutorial.html",
        "content": "The Godot guide exists because I kept starting tutorials online and hitting walls not because the content was wrong, but because it assumed I already knew things I didn't. What's a node? What's a scene? What does \"export a variable\" actually mean in practice? The beginner tutorials often skip the conceptual scaffolding and go straight to code examples, which works if you've used another engine before but not if you haven't.\n\nSo I wrote the guide I wanted to find. It starts from genuinely zero: what is Godot, why is it interesting, how do you install it, and crucially what is the mental model you need before any of the specific features make sense. The node-and-scene architecture is Godot's most distinctive characteristic and the thing that trips beginners up most. I spent more time on that section than any other.\n\nThere's a specific kind of understanding that comes from writing something down rather than just reading about it. When you read, your brain can pattern-match and feel like it understands without actually stress-testing the understanding. When you write, you have to produce a complete sentence about the thing, and if there's a gap in your mental model, the sentence breaks. I found maybe a third of what I thought I understood about Godot while writing the sections about it.\n\nGDScript is genuinely approachable for people who've done any Python. The syntax is clean and readable. The main adjustment is that code in Godot lives inside nodes and fires in response to signals it's event-driven in a specific way that takes a bit of getting used to if you're coming from a more linear scripting background.\n\nThe guide covers installation, the interface, creating your first scene, adding a character, basic movement, and signals. It's a starting point, not a complete reference. The complete reference is the official documentation, which is excellent. The guide's job is to get you to a place where the official documentation makes sense."
    },
    {
        "id": 13,
        "date": "1 September 2025",
        "tag": "process",
        "emoji": "🌐",
        "title": "Building JVDesignStudio Why I Built the Site from Scratch",
        "excerpt": "I could have used Squarespace or Wix. I built it in raw HTML, CSS, and JavaScript instead. Here's why that was the right call, what I learned along the way, ...",
        "image": "",
        "url": "sitemap.html",
        "content": "The honest answer to \"why build it from scratch\" is that I wanted to understand what I was building. A template gives you a site that works until it doesn't, or until you want something it wasn't designed to do, and then you're either wrestling with the platform's constraints or paying for a developer to work around them.\n\nThe design language came together fairly quickly. Warm beige as the base, terracotta-rose as the accent, teal as the secondary. Fredoka for display headings it's friendly and legible and has enough personality to feel designed. Inter for body copy neutral, clean, good at every size. The colour system is defined as CSS variables on the root element so every page pulls from the same palette and changes cascade everywhere.\n\nThe header was the first real component: sticky, blurred on scroll, contains a logo, navigation links, and a CTA. Then the card grid for projects, the filter bar that shows/hides by category, the reveal animations triggered by IntersectionObserver. Each of those is a solved problem if you know how to approach it, but getting from \"I want the cards to fade in as you scroll\" to working code involves understanding observers, thresholds, root margins, and what \"intersecting\" actually means.\n\nThe pages all share a consistent structure header, hero, content sections, footer but each project page has its own colour theme and layout personality. The Pip page is dark blue and lantern-warm. The Lumo page is purple and silver. VoidRush is neon on near-black. Each one should feel distinct while reading as the same site.\n\nThings I'd do differently: I would have set up a consistent naming convention for HTML files from the start the inconsistency between Pip_and_the_night_sky.html and voidrush.html is just untidiness. I'd also have thought more carefully about the search and sitemap pages earlier, rather than retroactively maintaining them as the project count grew.\n\nThe dev log, the search page, and the sitemap are the infrastructure pieces I'm most glad exist. A site with 20+ pages needs signposting. Without those three pages, the content hub would be doing all the work and the whole thing would feel harder to navigate."
    },
    {
        "id": 14,
        "date": "25 August 2025",
        "tag": "process",
        "emoji": "🎨",
        "title": "Why Books and Games The Creative Philosophy Behind JVDesignStudio",
        "excerpt": "People sometimes ask why the studio makes both children's books and browser games. The answer is that they're solving the same problem from different angles:...",
        "image": "",
        "url": "about.html",
        "content": "When I describe JVDesignStudio to people, the combination children's books and browser games sometimes gets a puzzled reaction. They feel like different industries. In some ways they are. The skills involved overlap less than you'd think.\n\nBut the underlying problem is the same: how do you make something that creates an experience in another person? A picture book and a browser game are both delivery mechanisms for feeling. The picture book creates it through language, imagery, and the physical rhythm of reading aloud at bedtime. The game creates it through feedback loops, sound design, visual language, and the moment-to-moment choices the player makes. The tools are different. The goal is identical.\n\nChildren's books in particular are weirdly rigorous as a form. You have 32 pages. Maybe 500-800 words total. Every sentence has to earn its place. The illustrations carry most of the emotional weight and you have to brief for them in a way that's precise without being prescriptive. A bad rhyme in a picture book is more disruptive than a bad sentence in a novel because the audience is tracking metre and sound they notice when it breaks. You can't hide behind complexity.\n\nGames push back differently. Mechanics have to be learnable within a few seconds or people quit. Visual feedback has to be immediate and unambiguous. Difficulty curves have to be gradual enough to keep novices engaged but steep enough to give experienced players something to work at. Sound design does things that visuals can't a crunchy hit sound communicates weight in a way that no amount of animation quite matches.\n\nThe best version of both forms does something I find genuinely difficult to describe: they make the person experiencing them feel like something that's worth feeling. Pip working up the courage to go outside in the dark. A chain lightning bolt clearing a wave of enemies you weren't sure you'd survive. Those are obviously different experiences. But the moment of landing them as a creator feels the same.\n\nThat's why both. Not because I couldn't pick one. Because they're both interesting problems to solve."
    }
];
