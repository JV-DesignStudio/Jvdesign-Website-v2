/* roblox-sim-lockdown-2-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Giving each map a <strong>theme table</strong> (colour palette, sky colour, material list, obstacle weights) makes procedural generation art-directable. A Lua table like <code>Themes.Volcano = { sky="#ff4400", materials={"Neon","SmoothPlastic"}, ... }</code> separates the data from the generation logic  -  adding a new theme requires only adding a new table entry.',
      mistake: 'Hard-coding theme-specific colours and materials inside the generation function using long if/else chains. When the third theme is added, the function doubles in length. Use a theme table and index it by theme name so the generation code stays identical for every theme.'
    },
    2: {
      why: 'A <strong>path of nodes</strong> (an ordered array of <code>Vector3</code> waypoints) decouples the course layout from the obstacle placement. The generator walks the node array and places obstacles at each waypoint, rotating them to face the next node. Nodes make the path re-randomisable without changing the obstacle code.',
      mistake: 'Defining the path as absolute world positions hardcoded in the script. When the seed changes you want a different path, not the same one every time. Generate node positions algorithmically from the seed so every new round has a unique path.'
    },
    3: {
      why: 'Layout archetypes (Straight, S-Curve, Zigzag, Wide, Narrow) are named templates that choose node patterns. Picking one at random with <code>archetypes[math.random(1,#archetypes)]()</code> gives infinite variety while guaranteeing every layout is playable  -  the archetypes are all pre-tested for a fun run. Five archetypes × random parameters = effectively unlimited maps.',
      mistake: 'Trying to generate a fully random path without archetypes. Random nodes often create impassable geometry (nodes inside walls, nodes too far apart to jump). Archetypes constrain randomness to the fun design space  -  a small set of known-good shapes with random variation within each.'
    },
    4: {
      why: 'Obstacle weights in the theme table (<code>{ ["Lava"] = 0.5, ["ToxicPool"] = 0.3, ... }</code>) control how often each obstacle type appears. Jittering the sky colour (small random offset from the theme base) adds visual freshness. The sky change is purely cosmetic  -  a good reminder that the visual and mechanical systems are separate.',
      mistake: 'Setting obstacle weights equally for all types. Equal weights give a statistically uniform but visually boring map. Theme-specific weights (a Volcano theme that skews heavily toward fire obstacles) make each theme feel distinctive and teach players to adapt their strategy per theme.'
    },
    5: {
      why: 'Deleting the old course first (<code>OldCourse:Destroy()</code>) before building the new one prevents object accumulation between rounds. Building from a new random seed ensures each round is unique. Wrapping the whole operation in a named function (<code>BuildCourse(seed)</code>) makes it callable from the round loop without exposing the internals.',
      mistake: 'Not destroying old course parts between rounds. After 10 rounds, 10 layers of obstacles overlap in the same space  -  collision becomes unpredictable, parts leak memory, and the server frame rate drops. Always destroy previous instances before creating new ones.'
    },
    6: {
      why: 'Playing the generated course twice (or with two different seeds back-to-back) lets you verify that the generation code handles different seeds correctly and that round transitions are clean. It also surfaces subtle bugs like objects from round 1 persisting into round 2.',
      mistake: 'Only testing with the default seed. A script that works with seed 1 may crash with seed 42 if boundary conditions aren\'t handled. Test with at least 3 different seeds, including extreme values, before publishing.'
    }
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
