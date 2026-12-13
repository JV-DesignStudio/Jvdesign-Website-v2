'use strict';

function wbWrap(presetup, blobSrc, afterBlob) {
  return cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob);
}


/* ===================================================
   Scratch-to-JS transpiler (block notation to JS)
   =================================================== */
function scratchToJs(code) {
  return code
    .replace(/when green flag clicked/g, '')
    .replace(/forever/g, '')
    .replace(/end/g, '}')
    .replace(/if <key \[right arrow\] pressed\?> then/g, 'if(rightHeld){')
    .replace(/if <key \[left arrow\] pressed\?> then/g, 'if(leftHeld){')
    .replace(/if <key \[up arrow\] pressed\?> then/g, 'if(upHeld){')
    .replace(/if <key \[down arrow\] pressed\?> then/g, 'if(downHeld){')
    .replace(/if <key \[space\] pressed\?> then/g, 'if(spaceHeld){')
    .replace(/change x by \[([^\]]+)\]/g, 'sprite.x+=$1;')
    .replace(/change y by \[([^\]]+)\]/g, 'sprite.y+=$1;')
    .replace(/set x to \[([^\]]+)\]/g, 'sprite.x=$1;')
    .replace(/set y to \[([^\]]+)\]/g, 'sprite.y=$1;')
    .replace(/go to x: \[([^\]]+)\] y: \[([^\]]+)\]/g, 'sprite.x=$1;sprite.y=$2;')
    .replace(/set \[([^\]]+)\] to \[([^\]]+)\]/g, function (m, name, val) {
      var v = String(val).trim();
      if (/^-?\d+(\.\d+)?$/.test(v)) return name + '=' + v + ';';
      if (/^(true|false|null)$/i.test(v)) return name + '=' + v.toLowerCase() + ';';
      if (/^[A-Za-z][A-Za-z0-9_ ]*[!?]?$/.test(v)) return name + '="' + v.replace(/"/g, '\\"') + '";';
      return name + '=' + v + ';';
    })
    .replace(/change \[([^\]]+)\] by \[([^\]]+)\]/g, '$1+=$2;')
    .replace(/if <touching \[Edge\]\?> then/g, 'if(sprite.x<0||sprite.x>460||sprite.y<0||sprite.y>340){')
    .replace(/if <([^>]+)> then/g, function (m, expr) {
      return 'if(' + String(expr).replace(/([^=!<>])=([^=])/g, '$1===$2') + '){';
    })
    .replace(/repeat \[([^\]]+)\]/g, 'for(let i=0;i<$1;i++){')
    .replace(/say \[([^\]]+)\]/g, 'sayText="$1";')
    .replace(/pick random \[([^\]]+)\] to \[([^\]]+)\]/g, '(Math.floor(Math.random()*($2-$1+1))+$1)')
    .replace(/set \[([^\]]+)\] to ([^\n;]+)/g, function (m, name, expr) { return name + '=' + expr.trim() + ';'; })
    .replace(/\/\/.*$/gm, '');
}

/* ===================================================
   IFRAME BUILDING BLOCKS (Scratch Clicker)
   =================================================== */

var CSS_GAME = '<style>body{display:flex;flex-direction:column;align-items:center;background:#1a1a2e;margin:0;overflow:hidden}canvas{display:block;cursor:pointer}</style>';

var CANVAS_TAG = '<canvas id="game" width="480" height="360"></canvas>';

var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

var TARGET_VARS = 'let tx=200,ty=140,tr=35;';

var SCORE_VARS = 'let score=0;';

var TIMER_VARS = 'let timeLeft=30,lastTick=Date.now();';

var STATE_VARS = 'let gameState="play";';

var CLICK_HANDLER = 'let clicked=false,clickX=0,clickY=0;' +
  'canvas.addEventListener("click",function(e){' +
    'var r=canvas.getBoundingClientRect();' +
    'clickX=(e.clientX-r.left)*(canvas.width/r.width);' +
    'clickY=(e.clientY-r.top)*(canvas.height/r.height);clicked=true});';

var MOVE_TARGET = 'function moveTarget(){tx=Math.floor(Math.random()*380)+50;ty=Math.floor(Math.random()*260)+50}';

var DRAW_BG = 'ctx.fillStyle="#1a1a2e";ctx.fillRect(0,0,480,360);';

var DRAW_TARGET = 'ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.arc(tx,ty,tr,0,Math.PI*2);ctx.fill();' +
  'ctx.fillStyle="#f43f5e";ctx.beginPath();ctx.arc(tx,ty,tr*0.6,0,Math.PI*2);ctx.fill();' +
  'ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(tx,ty,tr*0.25,0,Math.PI*2);ctx.fill();';

var DRAW_SCORE = 'ctx.fillStyle="#fff";ctx.font="bold 20px monospace";ctx.textAlign="left";ctx.fillText("Score: "+score,12,28);';

var DRAW_TIMER = 'ctx.textAlign="right";ctx.fillText("Time: "+timeLeft,468,28);';

var CHECK_CLICK = 'if(clicked){var dx=clickX-tx,dy=clickY-ty;if(dx*dx+dy*dy<=tr*tr){score++;moveTarget()}clicked=false}';

var TICK_TIMER = 'if(Date.now()-lastTick>=1000){timeLeft--;lastTick=Date.now();if(timeLeft<=0)gameState="over"}';

function wrap(code) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '<\/head><body>' + CANVAS_TAG + '<script>' + code + '<\/script><\/body><\/html>';
}

/* ===================================================
   CW_CONFIG - Scratch Clicker steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-scratch-clicker-canvas',
  downloadName: 'my-scratch-clicker.html',
  previewSolutionWhenBlank: true,
  engineProject: {
    href: '/downloads/scratch-clicker-workshop-reference.zip',
    label: 'Download the Scratch reference project'
  },

  hints: [
    'A colourful circle target in the centre of the stage',
    'Click the target and it jumps to a random position',
    'The score goes up each time you click the target',
    'A countdown timer ticks down from 30 seconds',
    'The target gets smaller as your score grows',
    'Game over screen with final score and restart'
  ],

  templates: {
    1: function(u) {
      return wbWrap(
        
        SETUP + TARGET_VARS + CLICK_HANDLER,
        scratchToJs(u),
        'function loop(){' +
        DRAW_BG + DRAW_TARGET +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    2: function(u) {
      return wbWrap(
        
        SETUP + TARGET_VARS + CLICK_HANDLER + MOVE_TARGET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(window.cwStep)cwStep();' +
        'clicked=false;' +
        DRAW_BG + DRAW_TARGET +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    3: function(u) {
      return wbWrap(
        
        SETUP + TARGET_VARS + SCORE_VARS + CLICK_HANDLER + MOVE_TARGET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        CHECK_CLICK +
        'if(window.cwStep)cwStep();' +
        DRAW_BG + DRAW_TARGET + DRAW_SCORE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    4: function(u) {
      return wbWrap(
        
        SETUP + TARGET_VARS + SCORE_VARS + TIMER_VARS + STATE_VARS + CLICK_HANDLER + MOVE_TARGET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(gameState==="play"){' +
        CHECK_CLICK +
        'if(window.cwStep)cwStep();' +
        '}' +
        DRAW_BG + DRAW_TARGET + DRAW_SCORE + DRAW_TIMER +
        'if(gameState==="over"){ctx.fillStyle="#fff";ctx.font="bold 32px monospace";ctx.textAlign="center";' +
        'ctx.fillText("TIME UP!",240,160);ctx.font="18px monospace";ctx.fillText("Score: "+score,240,195)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    5: function(u) {
      return wbWrap(
        
        SETUP + TARGET_VARS + SCORE_VARS + TIMER_VARS + STATE_VARS + CLICK_HANDLER + MOVE_TARGET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(gameState==="play"){' +
        CHECK_CLICK + TICK_TIMER +
        'if(window.cwStep)cwStep();' +
        '}' +
        DRAW_BG + DRAW_TARGET + DRAW_SCORE + DRAW_TIMER +
        'if(gameState==="over"){ctx.fillStyle="#fff";ctx.font="bold 32px monospace";ctx.textAlign="center";' +
        'ctx.fillText("TIME UP!",240,160);ctx.font="18px monospace";ctx.fillText("Score: "+score,240,195)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    6: function(u) {
      return wbWrap(
        
        SETUP + TARGET_VARS + SCORE_VARS + TIMER_VARS + STATE_VARS + CLICK_HANDLER + MOVE_TARGET +
        'document.addEventListener("keydown",function(e){if(e.code==="KeyR"&&gameState==="over"){score=0;timeLeft=30;tr=35;moveTarget();gameState="play"}});',
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(gameState==="play"){' +
        CHECK_CLICK + TICK_TIMER +
        'if(window.cwStep)cwStep();' +
        '}' +
        DRAW_BG + DRAW_TARGET + DRAW_SCORE + DRAW_TIMER +
        'if(gameState==="over"){ctx.fillStyle="#fff";ctx.font="bold 32px monospace";ctx.textAlign="center";' +
        'ctx.fillText("TIME UP!",240,160);ctx.font="18px monospace";ctx.fillText("Final Score: "+score,240,195);' +
        'ctx.fillText("Press R to play again",240,225)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    }
  },

  steps: [
    {
      num: 1,
      title: 'The Target Sprite',
      goal: 'Draw a colourful bullseye target in the centre of the stage.',
      checkpoint: 'A colourful bullseye target should sit in the centre of the stage.',
      engine: {
        name: 'Scratch 3',
        file: 'target sprite',
        intro: 'Open scratch.mit.edu or the Scratch app next to this page. Every step here maps to blocks you drag, so you can build both at once.',
        do: [
          'Open scratch.mit.edu in a new tab and draw a small bullseye costume.',
          'Make tx, ty and tr variables.',
          'Set tx to 200, ty to 140 and tr to 35.',
          'Scratch x is tx minus 240 and y is 180 minus ty, so use those sums in a go to block.'
        ],
        check: 'The bullseye sits in the middle of the stage.'
      },
      points: [
        'The target is three circles layered: gold outer, red middle, white centre',
        'In Scratch this would be a sprite with a bullseye costume',
        'The target starts at the centre: x=200, y=140 on a 480x360 stage',
        'The outer radius is 35 pixels - big enough to click easily'
      ],
      challenge: '🐱 Set the target position and size:',
      starter: '// Place the target sprite\nset [tx] to [___]\nset [ty] to [___]\nset [tr] to [35]',
      solution: '// Place the target sprite\nset [tx] to [200]\nset [ty] to [140]\nset [tr] to [35]',
      checks: ['200', '140', '35'],
      height: 100,
      fills: {
        text: 'The target starts at x=___ which is near the centre. The radius of ___ pixels makes it easy to click.',
        answers: ['200', '35']
      },
      quiz: {
        question: 'Why use three layered circles for the target?',
        options: [
          'One circle is too hard to draw',
          'Layered circles create a bullseye effect that gives clear visual feedback on what to click',
          'Scratch requires three sprites minimum'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'Click to Move',
      goal: 'When clicked, the target jumps to a random position on stage.',
      checkpoint: 'Click the target and it should jump to a random spot on the stage.',
      engine: {
        name: 'Scratch 3',
        file: 'target sprite',
        do: [
          'Add a when this sprite clicked hat block.',
          'Set tx to pick random 50 to 430 and ty to pick random 50 to 310.',
          'Move the sprite with the same go to sums you used in step 1.'
        ],
        check: 'Clicking the target makes it jump somewhere new on the stage.'
      },
      points: [
        'In Scratch: <code>when this sprite clicked</code> starts the click handler',
        'Use <code>go to x: (pick random -180 to 180) y: (pick random -120 to 120)</code> to move randomly',
        'On canvas we check if the click is inside the circle using distance formula',
        'The target stays within bounds: x from 50 to 430, y from 50 to 310'
      ],
      challenge: '🐱 Write the random movement:',
      starter: '// When target clicked, move to random spot\nset [tx] to pick random [50] to [___]\nset [ty] to pick random [50] to [___]',
      solution: '// When target clicked, move to random spot\nset [tx] to pick random [50] to [430]\nset [ty] to pick random [50] to [310]',
      checks: ['430', '310', 'random'],
      height: 100,
      fills: {
        text: 'The target moves to a random x between 50 and ___. The margin of 50 pixels keeps it fully ___ on stage.',
        answers: ['430', 'visible']
      },
      quiz: {
        question: 'Why add a 50-pixel margin instead of using the full stage?',
        options: [
          'The edges are broken',
          'A margin ensures the target circle is always fully visible and clickable, never cut off by the edge',
          'Scratch does not allow edge positions'
        ],
        correct: 1
      }
    },
    {
      num: 3,
      title: 'Score Counter',
      goal: 'Add 1 to the score each time you successfully click the target.',
      checkpoint: 'Each successful click should add 1 to the score.',
      engine: {
        name: 'Scratch 3',
        file: 'target sprite',
        do: [
          'On the green flag, set score to 0.',
          'Inside the when this sprite clicked script, change score by 1.',
          'Show the score with a variable readout or a label sprite.'
        ],
        check: 'Every click adds one to the score, and the green flag resets it.'
      },
      points: [
        'In Scratch: <code>change [score] by [1]</code> inside the click handler',
        'The score displays in the top-left corner in white text',
        'The score variable starts at 0 when the green flag is clicked',
        'Only clicks inside the target circle count - clicking empty space does nothing'
      ],
      challenge: '🐱 Write the scoring blocks:',
      starter: '// When green flag clicked\nset [score] to [___]\n\n// When target clicked\nchange [score] by [___]',
      solution: '// When green flag clicked\nset [score] to [0]\n\n// When target clicked\nchange [score] by [1]',
      checks: ['score', '0', '1'],
      height: 120,
      fills: {
        text: 'The score starts at ___ and increases by ___ with each successful click.',
        answers: ['0', '1']
      },
      quiz: {
        question: 'Why only count clicks inside the circle?',
        options: [
          'The canvas ignores other clicks',
          'Counting only accurate clicks rewards aim and makes the game a test of skill, not random clicking',
          'Scratch cannot detect clicks outside sprites'
        ],
        correct: 1
      }
    },
    {
      num: 4,
      title: 'Countdown Timer',
      goal: 'Add a 30-second countdown. Game over when time runs out.',
      checkpoint: 'A 30-second countdown should tick down on screen.',
      engine: {
        name: 'Scratch 3',
        file: 'Stage',
        do: [
          'Make a timeLeft variable.',
          'On the green flag set timeLeft to 30.',
          'Add a repeat 30 block with wait 1 second and change timeLeft by -1.',
          'When timeLeft reaches 0, set gameState to over and stop the other scripts.'
        ],
        check: 'The timer counts from 30 to 0 and the round ends at zero.'
      },
      points: [
        'In Scratch: use a <code>repeat until [timer > 30]</code> or a custom countdown variable',
        'The timer ticks down once per second from 30 to 0',
        'When time hits 0: <code>set [gameState] to [over]</code>',
        'The timer displays in the top-right corner opposite the score'
      ],
      challenge: '🐱 Set up the timer:',
      starter: '// When green flag clicked\nset [timeLeft] to [___]\n\n// Each second\nchange [timeLeft] by [___]',
      solution: '// When green flag clicked\nset [timeLeft] to [30]\n\n// Each second\nchange [timeLeft] by [-1]',
      checks: ['timeleft', '30', '-1'],
      height: 120,
      fills: {
        text: 'The timer starts at ___ seconds. Each second it changes by ___, counting down to zero.',
        answers: ['30', '-1']
      },
      quiz: {
        question: 'Why use a countdown instead of counting up?',
        options: [
          'Counting up is harder to code',
          'A countdown creates urgency - the player sees time running out and clicks faster, which is more exciting',
          'Scratch timers only go down'
        ],
        correct: 1
      }
    },
    {
      num: 5,
      title: 'Shrinking Target',
      goal: 'Make the target smaller as the score grows for increasing difficulty.',
      checkpoint: 'The target should shrink as the score grows, making clicks harder.',
      engine: {
        name: 'Scratch 3',
        file: 'target sprite',
        do: [
          'Set tr to 35 - score each time the score changes.',
          'Keep tr at least 15 with a minimum block.',
          'Set the sprite size to tr times a sensible scale so it shrinks on screen.'
        ],
        check: 'The target gets smaller as your score climbs and never disappears.'
      },
      points: [
        'In Scratch: <code>set size to (100 - score * 2) %</code> shrinks the costume',
        'On canvas we reduce the radius: tr = 35 - score (minimum 15)',
        'Smaller target = harder to click = more satisfying when you hit it',
        'Capping at 15 pixels ensures it is always visible and clickable'
      ],
      challenge: '🐱 Write the shrinking logic:',
      starter: '// Shrink target as score grows\nset [tr] to [35 - score]\n\n// But never smaller than\nset [minSize] to [___]',
      solution: '// Shrink target as score grows\nset [tr] to [35 - score]\n\n// But never smaller than\nset [minSize] to [15]',
      checks: ['tr', '35', 'score', '15'],
      height: 120,
      fills: {
        text: 'The target starts at radius ___ and shrinks by 1 pixel per point. The minimum size of ___ keeps it clickable.',
        answers: ['35', '15']
      },
      quiz: {
        question: 'Why does a shrinking target make the game better?',
        options: [
          'Big targets use too much memory',
          'Dynamic difficulty keeps the game challenging as the player improves - each click is harder than the last',
          'Scratch sprites must change size'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Game Over and Restart',
      goal: 'Show the final score when time runs out, press R to play again.',
      checkpoint: 'When the timer hits zero, the final score should show and R should play again.',
      engine: {
        name: 'Scratch 3',
        file: 'Stage',
        do: [
          'When gameState becomes over, show a Game Over sprite with the final score.',
          'Add a when key R pressed script.',
          'Set score to 0, timeLeft to 30, tr to 35 and gameState to play.'
        ],
        check: 'The final score is shown at the end, and R starts a fresh round.'
      },
      points: [
        'When gameState is "over": display "TIME UP!" and the final score',
        'Pressing R resets score to 0, time to 30, target size to 35',
        'The target moves back to centre on restart',
        'This play-again loop is what makes a game replayable'
      ],
      challenge: '🐱 Write the restart logic:',
      starter: '// Reset everything for a new game\nset [score] to [___]\nset [timeLeft] to [___]\nset [tr] to [___]\nset [gameState] to [play]',
      solution: '// Reset everything for a new game\nset [score] to [0]\nset [timeLeft] to [30]\nset [tr] to [35]\nset [gameState] to [play]',
      checks: ['score', '0', '30', '35', 'play'],
      height: 120,
      fills: {
        text: 'On restart the score resets to ___ and the timer resets to ___. This is called the game loop.',
        answers: ['0', '30']
      },
      quiz: {
        question: 'What makes a clicker game replayable?',
        options: [
          'More sprites',
          'The score gives you a number to beat - "one more try" to do better creates the replay hook',
          'Longer timers'
        ],
        correct: 1
      }
    }
  ]
};
