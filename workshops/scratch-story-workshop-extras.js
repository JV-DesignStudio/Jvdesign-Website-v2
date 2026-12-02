/* scratch-story-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Planning a branching story means deciding the structure before writing any dialogue. A simple structure: one opening scene → one choice → two paths → two endings. Draw it as a flowchart. Each box is a scene; each arrow is a \u0027when flag clicked\u0027 or \u0027broadcast\u0027 message.',
      mistake: 'Starting to code without a story plan. Branching stories get complex quickly  -  after 3 unplanned branches, you lose track of which sprite is in which scene. A one-page flowchart (even hand-drawn) lets you code each branch systematically.'
    },
    2: {
      why: 'Backdrops in Scratch are like scene changes in a film. Use the <strong>switch backdrop to</strong> block to change scenes. Each scene should be visually distinct so the player immediately knows they are in a new location. 2 - 3 backdrops for a beginner story is enough  -  focus on character, not scenery.',
      mistake: 'Drawing every backdrop from scratch. Scratch has a library of backdrops (city, forest, underwater, space)  -  use them and modify them. Drawing 5 custom backdrops takes hours; picking 5 from the library takes minutes. Save your art energy for the character designs.'
    },
    3: {
      why: 'Your main character sprite controls story progression  -  it broadcasts messages to trigger scene changes, choice buttons and animations. Using one central sprite as the \u0027director\u0027 (even if it stays invisible) keeps your event flow predictable. Create it first and name it clearly (\u0027MainCharacter\u0027 or \u0027Director\u0027).',
      mistake: 'Using multiple sprites as story controllers. If Sprite1 broadcasts \u0027scene2\u0027 and Sprite2 also broadcasts \u0027scene2\u0027 at different times, the story triggers twice or at the wrong moment. Have one sprite own all story progression broadcasts.'
    },
    4: {
      why: 'Dialogue in Scratch uses the <strong>say [text] for [2] seconds</strong> block or <strong>say [text]</strong> (which shows until the next block clears it). For a story, \u0027say for seconds\u0027 is cleaner  -  it auto-advances without needing a click. Keep each dialogue bubble to 1 - 2 short sentences (under 80 characters) for readability.',
      mistake: 'Writing dialogue in long paragraphs inside a single \u0027say\u0027 block. Scratch\u0027s say bubble doesn\u0027t word-wrap cleanly at all screen sizes. Break dialogue into short lines and use multiple \u0027say for\u0027 blocks in sequence  -  it also creates natural dramatic pacing.'
    },
    5: {
      why: 'Choice buttons are sprites (a coloured rounded rectangle with text drawn on them). When clicked (<strong>when this sprite clicked</strong>), they broadcast a message (\u0027choiceA\u0027 or \u0027choiceB\u0027) and hide themselves. The story sprites wait for these broadcasts using <strong>when I receive</strong> blocks.',
      mistake: 'Using keyboard input (press A for path A) for choices instead of clickable buttons. Keyboard shortcuts are invisible  -  players don\u0027t know the options exist. Visual button sprites make the choice clear and work on touchscreens and tablets too.'
    },
    6: {
      why: 'Path A is a sequence of <strong>when I receive [choiceA]</strong> scripts that change backdrops, show/hide sprites and display dialogue in order. Each step uses <strong>wait [1] seconds</strong> between events to create pacing. The path ends by showing Path A\u0027s ending buttons or broadcasting an ending message.',
      mistake: 'Putting Path A and Path B code in the same sprite\u0027s scripts without \u0027when I receive\u0027 separation. If both paths run simultaneously (both scripts start), the story plays both paths at once and becomes incoherent. Each path must start from its own distinct broadcast message.'
    },
    7: {
      why: 'Path B is built identically to Path A but triggered by \u0027choiceB\u0027. Because the structure is the same, you can duplicate Path A\u0027s scripts, change the trigger broadcast and edit the dialogue. Use Scratch\u0027s right-click → Duplicate on a script stack to copy it.',
      mistake: 'Building Path B completely from scratch instead of duplicating Path A. Duplicating saves 50% of the work and ensures the structure is consistent. Edit only the content (dialogue text, backdrop names) while keeping the structure identical.'
    },
    8: {
      why: 'Animate characters by switching costumes. Create 2 - 3 costume frames (idle, talking, surprised) for the main character. Use <strong>switch costume to</strong> and <strong>next costume</strong> blocks in loops for idle animation, and switch to \u0027talking\u0027 costume for dialogue scenes. Even 2 costumes create significantly more life than a static sprite.',
      mistake: 'Adding too many animation frames before the story is complete. Polishing animation before the story is fully coded means animating scenes that might be changed or deleted. Build the full story skeleton first, then add animation polish.'
    },
    9: {
      why: 'Sound effects add enormous atmosphere. Use Scratch\u0027s sound library: footsteps, doors, coins, and ambient loops. The <strong>play sound [name] until done</strong> block pauses the script until the sound finishes  -  useful for one-shot sounds. For background music, use <strong>start sound</strong> (non-blocking) and loop it with a <strong>forever</strong> block.',
      mistake: 'Using the same looping music track for every scene. Different scenes should have different sonic identities  -  a tense scene needs different music than a happy ending. Even swapping between two tracks for the two paths reinforces the narrative difference.'
    },
    10: {
      why: 'A second character sprite can be a guide, antagonist or companion. It reacts to broadcasts (appearing in some scenes, disappearing in others) using <strong>show</strong> and <strong>hide</strong>. Keep the second character\u0027s scripts simple  -  it should react to story events, not drive them.',
      mistake: 'Giving the second character its own broadcast system parallel to the main character. Two parallel broadcast chains quickly fall out of sync. The second character should respond to the main character\u0027s broadcasts, never send its own competing story-control messages.'
    },
    11: {
      why: 'More branching choices follow the same pattern: a \u0027choice\u0027 broadcast → show buttons → wait for button click → broadcast path message. Each additional branch doubles the story tree. For a 14-step workshop, 2 branches is usually enough  -  3 branches means 8 possible story paths to write and test.',
      mistake: 'Adding more branches than you have content for. An empty branch (a choice that leads to \u0027TODO\u0027 dialogue) is worse than no branch at all. Only add a branch when you have fully written both outcomes  -  a placeholder leaves players stuck.'
    },
    12: {
      why: 'Each story ending should feel conclusive. Use a <strong>stop all</strong> block at the end of each ending script to prevent other scripts from firing after the story closes. Add an ending backdrop that is distinct from all scene backdrops  -  a black screen with white text or a credits-style backdrop works well.',
      mistake: 'Ending with a \u0027stop all\u0027 in the wrong place. <strong>Stop all</strong> stops every script immediately  -  including any sound that is still playing. If you use it mid-sequence, the last sound cuts off. Place <strong>stop all</strong> only after all sounds and animations have completed.'
    },
    13: {
      why: 'Testing means: play through every branch of the story, checking all choices lead somewhere, all backdrops appear in the right order, and all sounds play correctly. Use Scratch\u0027s <strong>See Project Page</strong> to test as a viewer (the experience other users will have). Share via the project link.',
      mistake: 'Only testing the happy path you coded first. The whole point of a branching story is that different players take different paths. Test every branch from start to finish, including rare paths. Bugs in untested branches are the most common story game failure.'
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
