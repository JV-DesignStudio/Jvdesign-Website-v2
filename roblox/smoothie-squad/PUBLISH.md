# Smoothie Squad: Roblox game notes

This folder holds the source for `downloads/roblox-smoothie-shop.rbxlx`.
The place is a full shop game, not just the workshop demo:

- Prep, shift and results loop with a daily special.
- NPC customers with faces, order bubbles and a real queue.
- Customers walk in from the door with swinging arms and legs, plus footstep audio and a gentle shop chime.
- Customer patience bars, angry walk-outs and gold VIP customers who pay more.
- Reputation that matters: high reputation brings more VIPs, faster arrivals and bigger speed tips, while angry walk-outs drag it down.
- Recipes unlock in tiers as your level rises, so shifts grow from simple blends to complex orders.
- Speed tips for quick serves, a combo streak and a 1-3 star rating at the end of each shift.
- A visible smoothie cup for the last served smoothie, plus a personal cup for your current mix.
- Serve juice: camera shake, combo pulse, screen flash and a cup that fills as you add fruit.
- Client HUD with cash, level, XP, orders, mix, queue, trophies and a shop.
- A Jobs panel (J) and world job stations, a fruit picker (F) and an "Open the shop now" button for the prep wait.
- A rebuilt shop layout: staff work area at the back, customers queuing at the front counter, warm ceiling lights, floor zones and decor.
- Six upgrades, eleven cosmetics, levels and twelve achievements.
- A tutorial that highlights the counter, fruit, blender and shop until the first order is served and an upgrade is bought.
- A title menu that opens on join with shop select, career stars, how to play and sound.
- Four career shops (HQ, Beach Bar, Cosmic Cooler, Legend Lounge) with their own room colours, sign, difficulty, patience and recipe tier, unlocked by earning stars.
- A global top-cash leaderboard through `OrderedDataStore`, plus a server board.
- Jobs, co-op teamwork tips, the Lucky Pad and cleaner spills.
- DataStore progress with `UpdateAsync`, retry and a session fallback when API services are off.
- Keyboard, gamepad and touch controls, plus sound on/off and tutorial replay in the help panel.
- Layered procedural shop music that speeds up during rush hour when `Config.MUSIC_ID` is empty.
- Optional Roblox badges for achievements and best-effort `AnalyticsService` events, both config gated.
- No Robux purchases, gamepasses or external links.

## Career shops

The title menu appears when a player joins. Players pick a shop, press **Open the
shop now**, and the world re-colours and swaps in that shop's decor. Four shops
live in `Config.SHOPS` (`src/GameConfig.lua`):

| Shop | Unlock | Pace | Tier cap |
|---|---|---|---|
| Smoothie Squad HQ | free | normal | 1 |
| Beach Bar | 2 stars | a little faster | 2 |
| Cosmic Cooler | 5 stars | fast, short patience | 3 |
| Legend Lounge | 9 stars | fastest, shortest patience | 3 |

Each shop changes the room itself, not just the colours. The Beach Bar opens the
ceiling and adds a striped awning, sand, string lights and surf racks. The Cosmic
Cooler adds a glowing dais, a portal arch and a floor grid under a dark neon
ceiling. The Legend Lounge adds a marble pillar hall, gold rails and chandeliers.
They still share the same decor props: parasols and surfboards at the Beach Bar,
neon stars and a planet at the Cosmic Cooler, and gold pillars at the Legend
Lounge. The menu shows a career map of shop nodes with star marks, locks and a
highlight on the shop you are playing.

A shift earns up to 3 stars. Best stars are kept per shop, and career stars are the
sum, so a good shift unlocks the next shop. Stars save with the rest of the progress.
During a shift the shop is locked; pick a new one during **Get ready**. The shift
board and the sign show the active shop.

## Rebuild and check

Run from `Jvdesign-Website-v2/`:

```bash
npm run build:smoothie
npm run build:smoothie-art
node tests/roblox-smoothie-shop-place.js
node tests/roblox-smoothie-squad-build.js
node tests/roblox-smoothie-store-art.js
```

`base.rbxlx` keeps the room and parts. `src/` holds the Lua. `build.js`
replaces the old demo scripts, adds `GameConfig` and `SmoothieClient`, and
writes `downloads/roblox-smoothie-shop.rbxlx`. The build is deterministic, so
the build test fails when the place is out of date.

## Open it in Roblox Studio

1. Open Roblox Studio.
2. File > Open from File and pick `downloads/roblox-smoothie-shop.rbxlx`.
3. Press Play. The HUD appears after the server starts.

### Turn on saving

In Studio: Home > Game Settings > Security > Enable Studio Access to API
Services. Then restart Play. Without it the game still runs, but cash and
levels last only for that session and the HUD shows a saving-off warning.

For the live experience, API services must also be on. The game saves on
purchases, cosmetic changes, tutorial changes, shift end, leaving and a
periodic autosave. It uses `UpdateAsync` so owned upgrades, cosmetics and
trophies are merged instead of overwritten.

### Global leaderboard

The game writes cash to the `SmoothieSquadCash_v1` ordered store and refreshes
the top ten every 60 seconds. It needs API services on. The Trophies tab and
the global board near the back wall show the result. The first scores appear
after players have joined and saved once.

### Badges and analytics

The game can award a Roblox badge for each achievement. Badges have to exist in
the Creator Dashboard first. Create them there, then copy each badge id into
`Config.BADGES` in `src/GameConfig.lua` (`first`, `combo3`, `combo5`, `special`,
`ten`, `fifty`, `milestone`, `spender`, `restocker`, `spotless`, `level5`,
`lucky`). A badge id of `0` means "in-game only" and is skipped safely. On
publish, enable badges on the experience.

Custom analytics are best effort through `AnalyticsService:LogCustomEvent` and
never block gameplay. `Config.ANALYTICS = false` turns them off. Tracked events
are `join`, `serve_perfect`, `lucky_double`, `level_up`, `buy_upgrade`,
`buy_cosmetic`, `shift_end` and `achievement_<id>`. Roblox also needs analytics
turned on for the experience in the Creator Dashboard to collect them.

## Playtest checklist

- One player: take an order, add the three fruit, blend, get paid, see the
  customer leave and the queue move up.
- Patience: let a customer's bar run out and check they leave angry, the combo
  resets and reputation drops.
- VIP: a gold customer appears now and then and pays more.
- Reputation: let a customer walk out and check reputation and speed tips drop; serve perfect orders and check they recover and VIPs get more common.
- Level ramp: at level 3 and level 6 the queue starts offering the more complex recipes.
- Juice: a perfect serve shakes the camera, pulses the combo label, flashes the screen and adds a layer to the personal cup.
- Badges: set a test badge id in `Config.BADGES`, earn that achievement and check the badge is awarded.
- Results: finish a shift and check the star rating and missed-customer count.
- Tutorial: the gold hint moves from the counter to a fruit station, then the
  blender, then the shop after the first serve.
- Shops: open the menu, try a locked shop (it should say how many stars are
  needed), earn stars in HQ, then check the next shop unlocks.
- Theme: pick Beach Bar and confirm the room colours, sign, pace and patience all
  change, and that the shop cannot switch during a shift.
- Wrong mix: the order stays and the combo resets.
- Daily special: the recipe board names it and the order pays double.
- Shop: buy an upgrade, buy and equip a trail or hat, respawn and check the
  cosmetic returns.
- Trophies tab: global top cash and all twelve achievements appear.
- Shift end: the results panel appears and the next prep countdown runs.
- Two players: each can hold a different order from the same queue, and a
  nearby helper gets a teamwork tip when a perfect order is served.
- Mobile emulator: the on-screen buttons work, the HUD is clear in portrait
  and landscape, and the E prompts are tappable.
- Gamepad: Y takes an order, B blends, L2 clears, L1 opens the shop.
- Rejoin: cash, level, upgrades, trophies and cosmetics are still there.
- Sound: turn sound off in the help panel and check the world and UI go quiet.

## Publish checklist

1. Set the place name to `Smoothie Squad`.
2. Add a short description. Keep it learner-facing and do not promise Robux.
3. Genre: Town and City or Simulation.
4. Max players: 12 or fewer while testing.
5. Upload `store/icon-512.png` as the icon and
   `store/thumbnail-1920x1080.png` as the main thumbnail. They are generated,
   so replace them with painted art when it is ready.
6. Turn on API services for the live experience.
7. Publish, test the live link on a phone and a desktop, then add the link to
   the Smoothie Squad workshop page.
8. Optional: create badges in the Creator Dashboard and add their ids to
   `Config.BADGES`, and turn analytics on in the dashboard. The game sends
   best-effort `AnalyticsService` events when `Config.ANALYTICS` is true.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Take order | T or counter prompt | Y | Take Order button / prompt |
| Add fruit | E at a station, or F | X at a station, or X | Tap the prompt or Fruit button |
| Blend | B or blender prompt | B | Blend button / prompt |
| Clear blender | C | L2 | Clear button |
| Shop | U | L1 | Shop button / Buy Pad |
| Jobs | J | R3 | Jobs button / job plaque |
| Help | H | R1 | Help button |
| Open shop early | G | - | Open the shop now button |
| Close panel | Esc or M | B | X button |
| Main menu | Esc (no panel open) | - | Menu button |

## Sound

The game uses Roblox built-in `rbxasset://sounds/...` files for the UI click,
blender, cash, wrong-mix, customer-arrival and footstep cues. It also plays a
soft built-in chime melody when `Config.MUSIC_ID` is empty. Set `Config.MUSIC_ID`
in `src/GameConfig.lua` to a track you have rights to and the server loops it
instead of the chime. There is no bundled third-party music.

## Safety and limits

- The game does not sell anything for Robux. Cash is earned by playing.
- DataStore stores only game progress: cash, XP, level, upgrades, cosmetics and
  trophies. There is no chat, account or external link in the game code.
- Customers are simple multi-part study characters with hair, brows, shoes and
  swinging limbs. They run on any device, but they still do not use humanoid
  walk animations. A later version can swap in R15 customer rigs without
  changing the order code.
- The store art is generated SVG, richer than the first flat placeholders but
  still not final painted character art.
- The game has not been play-tested in Roblox Studio from this environment.
  The Studio checklist above is the launch gate.

## Files

| File | Job |
|---|---|
| `base.rbxlx` | Room, parts, folder layout and service scaffolding |
| `src/ShopServer.lua` | Server game loop, customers, cash, jobs, upgrades, saving, leaderboard, sounds |
| `src/SmoothieClient.lua` | Client HUD, tutorial, shop, trophies, toasts, controls, local cup |
| `src/GameConfig.lua` | Shared tunables, upgrades, cosmetics, levels, recipes, reputation, badges, sounds |
| `src/SmoothieRecipes.lua` | Fourteen recipes, tiers and ingredient matching |
| `src/BuyPadScript.lua` | Opens the shop when a player steps on the Buy Pad |
| `src/LuckyPadScript.lua` | Buys a Lucky Blend charge for the next smoothie |
| `build.js` | Rebuilds the downloadable place from the files above |
| `store/build-store-art.js` | Builds the icon and thumbnail SVG art |
| `store/icon-512.png` | Store icon placeholder |
| `store/thumbnail-1920x1080.png` | Store thumbnail placeholder |
