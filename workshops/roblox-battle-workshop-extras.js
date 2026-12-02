/* roblox-battle-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The arena is a symmetrical flat Part with identical spawn pads for each team. Symmetry is critical for fairness  -  if one side has height advantage, the team that spawns there will almost always win. Using <strong>SpawnLocation.TeamColor</strong> ensures each team spawns on its correct side.',
      mistake: 'Making the arena too large. In a Roblox battle game, players who can\u0027t see enemies feel bored, not tense. Keep the arena at most 100×100 studs  -  close enough that players encounter each other within 10 seconds of spawning.'
    },
    2: {
      why: 'Kill leaderboard uses <code>player.leaderstats.Kills</code> (IntValue) and <code>player.leaderstats.Deaths</code> (IntValue) created in a ServerScript on <code>PlayerAdded</code>. The Roblox engine automatically shows leaderstats in the built-in scoreboard. Sorting by Kills gives a natural kill-feed ranking.',
      mistake: 'Using a custom SurfaceGui scoreboard and skipping leaderstats. The custom scoreboard is extra work and doesn\u0027t appear in the standard leaderboard. Use the built-in leaderstats system first  -  it is free, automatic and familiar to Roblox players.'
    },
    3: {
      why: 'Giving players a sword uses <strong>StarterPack</strong> (a folder in Explorer). Any Tool placed in StarterPack is automatically given to every player on spawn. The standard Roblox Sword model (Classic Sword from the Toolbox) is well-balanced and includes handle animations.',
      mistake: 'Putting the sword Tool directly in Workspace. Players who die don\u0027t get the sword back on respawn because StarterPack is not in the loop. Only Tools in StarterPack (or cloned into the player\u0027s Backpack from a Script on PlayerAdded) are restored on respawn.'
    },
    4: {
      why: 'Track kills by listening to <code>Humanoid.Died</code> on each character. When it fires, check the last attacker stored in a <code>player.leaderstats</code> value and increment their Kills. Increment Deaths on the dying player. Store the last attacker reference in a dictionary keyed by player name, updated on every sword hit.',
      mistake: 'Only incrementing kills when health reaches 0. By the time Humanoid.Died fires, the last hit\u0027s attacker reference may already be cleared. Store the attacker on every damage event (the sword\u0027s Handle.Touched Script), not only on death.'
    },
    5: {
      why: 'Auto respawn uses a <strong>Script</strong> that listens to <code>character.Humanoid.Died</code>, waits 3 seconds (<code>task.wait(3)</code>), then calls <code>player:LoadCharacter()</code> to spawn a fresh character. Setting <code>Players.RespawnTime = 0</code> in the Players service and using a custom respawn script gives you full control over respawn timing.',
      mistake: 'Using <code>Players.RespawnTime = 3</code> in Properties and relying on the default respawn. The default respawn teleports the player to a random SpawnLocation  -  which may be the enemy\u0027s spawn. A custom respawn script can ensure the player always returns to their team\u0027s SpawnLocation.'
    },
    6: {
      why: 'The weapon shop is a <strong>Part</strong> with a ProximityPrompt. When triggered, a client-side ScreenGui opens showing available upgrades (sword → spear → axe). The buy button fires a <code>RemoteEvent</code> to the server, which validates the purchase (enough coins), deducts coins and clones the new weapon into the player\u0027s Backpack (removing the old one first).',
      mistake: 'Swapping weapons directly in a LocalScript. LocalScript changes to the Backpack are replicated but can be overridden by the server. All Backpack modifications should go through a RemoteEvent → ServerScript to ensure they are authoritative and anti-cheat safe.'
    },
    7: {
      why: 'Health bar GUI uses a <strong>Frame</strong> with a nested Frame whose <code>Size.X.Scale</code> equals <code>Humanoid.Health / Humanoid.MaxHealth</code>. A <strong>LocalScript</strong> listens to <code>Humanoid.HealthChanged</code> and tweens the inner Frame\u0027s width for smooth animation. Colour the inner Frame red when health is below 25%.',
      mistake: 'Using a TextLabel to show health as text (\u0027100/100\u0027) instead of a visual bar. Text numbers require reading; a visual bar is processed instantly. Use both  -  a bar for immediate feedback and a number for precision.'
    },
    8: {
      why: 'Kill announcements use a <strong>RemoteEvent</strong> fired to all clients (<code>RemoteEvent:FireAllClients(killer, victim)</code>). A LocalScript appends a line to a TextLabel in a ScreenGui with \u0027KillerName eliminated VictimName\u0027. Lines older than 5 seconds are removed by a cleanup loop. Using a ScrollingFrame keeps the feed from overflowing.',
      mistake: 'Sending kill announcements as chat messages. The Roblox chat is global and persistent  -  mixing kill events with player chat creates noise. Use a dedicated on-screen feed that auto-clears so it stays legible during intense fights.'
    },
    9: {
      why: 'Arena decoration should not impede gameplay. Use low, flat props (crates, barrels) as cover objects  -  they give tactical value. Avoid pillars taller than the player (creates camping spots). Add broken walls, stains and debris at <code>Transparency = 0</code> so the arena reads as a battle-worn space rather than a clean test box.',
      mistake: 'Adding decorative Parts with CanCollide = true when they are purely visual. Invisible collision surfaces catch players and sword swings, breaking the combat feel. Any Part that is not intended as cover or a walkable surface should have CanCollide = false.'
    },
    10: {
      why: 'Power-up pads are <strong>Parts</strong> with a Touched Script. Types: Speed Boost (WalkSpeed = 32 for 5 s), Shield (Humanoid.MaxHealth temporarily raised), Health Pack (restores 50 HP). Each pad has a 15-second respawn cooldown (Transparency = 1, CanCollide = false while cooling down). Pads should spawn at the arena centre to encourage players to fight for them.',
      mistake: 'Placing power-ups near spawns. Players who just spawned instantly grab power-ups before entering combat  -  the pad rewards spawning, not fighting. Place high-value pads at the most contested area of the map (the centre) to create deliberate engagement.'
    },
    11: {
      why: 'Battle music uses a looping Sound in Workspace with <code>RollOffMinDistance = 9999</code> (effectively global) and <code>Volume = 0.3</code>. Using a LocalScript to play music avoids all players having to hear it at the same volume  -  a LocalScript in StarterPlayerScripts creates a Sound in SoundService, which is non-positional and consistent.',
      mistake: 'Playing music from a Sound in Workspace without setting RollOffMinDistance. By default, Roblox sounds fade with distance. If the sound Part is at the centre of the arena, players at the edges hear it at reduced volume or not at all. Use SoundService for non-positional music.'
    },
    12: {
      why: 'Final test: join with 2 clients, have one kill the other, verify kills and deaths increment, respawn fires correctly, the weapon shop deducts coins, and the kill announcement appears. Run for 5 minutes to check performance  -  a battle game with 10 active swords and particles should stay above 60 FPS.',
      mistake: 'Publishing a battle game without multiplayer testing. Single-player testing misses the most common battle-game bugs: kill attribution going to the wrong player, spawn-killing at team spawns, and RemoteEvent data arriving out of order. Always test with at least 2 clients before going public.'
    },
  };

  function injectAllFoldouts() {
    document.querySelectorAll('.step-card[data-step]').forEach(function (card) {
      var stepNum = parseInt(card.getAttribute('data-step'), 10);
      var d = INSIGHTS[stepNum];
      if (!d) return;
      var body = card.querySelector('.step-body');
      if (!body) return;
      if (body.querySelector('.step-insights')) return;
      var anchor = body.querySelector('.quiz-gate') || body.querySelector('.concept-fill') ||
        body.querySelector('.order-challenge') || body.querySelector('.code-challenge') || body.querySelector('.tf-round');
      var html = '<div class="step-insights">' +
        (d.why ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">&#x1F4A1;</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>' : '') +
        (d.mistake ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">&#x26A0;&#xFE0F;</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>' : '') +
        '</div>';
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      if (anchor) body.insertBefore(tmp.firstChild, anchor);
      else body.appendChild(tmp.firstChild);
    });
  }
  document.addEventListener('DOMContentLoaded', injectAllFoldouts);
})();
