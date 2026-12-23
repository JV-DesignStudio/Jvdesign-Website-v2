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
      // Numbers stay numbers; a bare word is a string ("over"), not a variable.
      if (/^-?\d+(\.\d+)?$/.test(val) || /[^\w$.\s]/.test(val)) return name + '=' + val + ';';
      return name + '="' + val + '";';
    })
    .replace(/change \[([^\]]+)\] by \[([^\]]+)\]/g, '$1+=$2;')
    .replace(/if <touching \[Edge\]\?> then/g, 'if(sprite.x<0||sprite.x>460||sprite.y<0||sprite.y>340){')
    .replace(/if <([^>]+)> then/g, 'if($1){')
    .replace(/repeat \[([^\]]+)\]/g, 'for(let i=0;i<$1;i++){')
    .replace(/say \[([^\]]+)\]/g, 'sayText="$1";')
    .replace(/move \[([^\]]+)\] steps/g, 'sprite.x+=$1*Math.cos(sprite.dir*Math.PI/180);sprite.y+=$1*Math.sin(sprite.dir*Math.PI/180);')
    .replace(/turn right \[([^\]]+)\] degrees/g, 'sprite.dir+=$1;')
    .replace(/pick random \[([^\]]+)\] to \[([^\]]+)\]/g, '(Math.floor(Math.random()*($2-$1+1))+$1)')
    // Anything left like "set [fx] to pick random ..." is an expression, not a bracket pair.
    .replace(/set \[([^\]]+)\] to ([^\n;]+)/g, function (m, name, expr) { return name + '=' + expr.trim() + ';'; })
    .replace(/\/\/.*$/gm, '');
}

/* ===================================================
   IFRAME BUILDING BLOCKS (Scratch Catch)
   =================================================== */

var CSS_GAME = '<style>body{display:flex;flex-direction:column;align-items:center;background:#2b1f5e;margin:0;overflow:hidden}canvas{display:block;cursor:pointer}</style>';

var CANVAS_TAG = '<canvas id="game" width="480" height="360"></canvas>';

var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

var BASKET_VARS = 'let bx=200,by=320,bw=80,bh=20,speed=6;';

var FRUIT_VARS = 'let fx=Math.floor(Math.random()*440)+20,fy=-20,fw=20,fh=20,fallSpeed=3;';

var SCORE_VARS = 'let score=0,lives=3;';

var STATE_VARS = 'let gameState="play";';

var SPRITE = 'var sprite={x:200,y:320,dir:0};';

var KEYS = 'let leftHeld=false,rightHeld=false;' +
  'document.addEventListener("keydown",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=true;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=true;' +
    'e.preventDefault()});' +
  'document.addEventListener("keyup",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=false;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=false});';

var MOVE_BASKET = 'if(leftHeld)bx-=speed;if(rightHeld)bx+=speed;bx=Math.max(0,Math.min(480-bw,bx));';

var DRAW_BG = 'ctx.fillStyle="#2b1f5e";ctx.fillRect(0,0,480,360);';

var DRAW_BASKET = 'ctx.fillStyle="#fbbf24";ctx.fillRect(bx,by,bw,bh);';

var DRAW_FRUIT = 'ctx.fillStyle="#f43f5e";ctx.beginPath();ctx.arc(fx+fw/2,fy+fh/2,fw/2,0,Math.PI*2);ctx.fill();';

var DRAW_SCORE = 'ctx.fillStyle="#fff";ctx.font="bold 20px monospace";ctx.textAlign="left";ctx.fillText("Score: "+score,12,28);';

var DRAW_LIVES = 'ctx.textAlign="right";ctx.fillText("Lives: "+lives,468,28);';

var FRUIT_FALL = 'fy+=fallSpeed;';

var FRUIT_RESET = 'function resetFruit(){fx=Math.floor(Math.random()*440)+20;fy=-20}';

var FRUIT_CATCH = 'if(fy+fh>=by&&fy<=by+bh&&fx+fw>=bx&&fx<=bx+bw){score++;resetFruit()}';

var FRUIT_MISS = 'if(fy>370){lives--;if(lives<=0){gameState="over"}else{resetFruit()}}';

function wrap(code) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '<\/head><body>' + CANVAS_TAG + '<script>' + code + '<\/script><\/body><\/html>';
}

/* ===================================================
   CW_CONFIG - Scratch Catch steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-scratch-catch-canvas',
  downloadName: 'my-scratch-catch.html',
  previewSolutionWhenBlank: true,
  engineProject: {
    href: '/downloads/scratch-catch-workshop-reference.zip',
    label: 'Download the Scratch reference project'
  },

  hints: [
    'An orange basket at the bottom of the Scratch stage',
    'The basket slides left and right with arrow keys',
    'A red fruit falls from the top of the stage',
    'Catching the fruit adds a point and spawns a new one',
    'Missing the fruit costs a life',
    'Game over at zero lives, with speed ramp and restart'
  ],

  templates: {
    1: function(u) {
      return wbWrap(
        
        SETUP + BASKET_VARS + SPRITE + KEYS,
        scratchToJs(u),
        'function loop(){' +
        MOVE_BASKET +
        DRAW_BG + DRAW_BASKET +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    2: function(u) {
      return wbWrap(
        
        SETUP + BASKET_VARS + SPRITE + KEYS,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(window.cwStep)cwStep();' +
        'bx=Math.max(0,Math.min(480-bw,bx));' +
        DRAW_BG + DRAW_BASKET +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    3: function(u) {
      return wbWrap(
        
        SETUP + BASKET_VARS + FRUIT_VARS + SPRITE + KEYS +
        FRUIT_RESET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        MOVE_BASKET +
        'if(window.cwStep)cwStep();' +
        'if(fy>370)resetFruit();' +
        DRAW_BG + DRAW_BASKET + DRAW_FRUIT +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    4: function(u) {
      return wbWrap(
        
        SETUP + BASKET_VARS + FRUIT_VARS + SCORE_VARS + SPRITE + KEYS +
        FRUIT_RESET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        MOVE_BASKET + FRUIT_FALL +
        'if(window.cwStep)cwStep();' +
        'if(fy>370)resetFruit();' +
        DRAW_BG + DRAW_BASKET + DRAW_FRUIT + DRAW_SCORE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    5: function(u) {
      return wbWrap(
        
        SETUP + BASKET_VARS + FRUIT_VARS + SCORE_VARS + SPRITE + KEYS +
        FRUIT_RESET,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        MOVE_BASKET + FRUIT_FALL + FRUIT_CATCH +
        'if(window.cwStep)cwStep();' +
        DRAW_BG + DRAW_BASKET + DRAW_FRUIT + DRAW_SCORE + DRAW_LIVES +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    6: function(u) {
      return wbWrap(
        
        SETUP + BASKET_VARS + FRUIT_VARS + SCORE_VARS + STATE_VARS + SPRITE + KEYS +
        FRUIT_RESET +
        'document.addEventListener("keydown",function(e){if(e.code==="KeyR"&&gameState==="over"){score=0;lives=3;fallSpeed=3;resetFruit();gameState="play"}});',
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(gameState==="play"){' +
        MOVE_BASKET + FRUIT_FALL + FRUIT_CATCH + FRUIT_MISS +
        'if(window.cwStep)cwStep();' +
        '}' +
        DRAW_BG + DRAW_BASKET + DRAW_FRUIT + DRAW_SCORE + DRAW_LIVES +
        'if(gameState==="over"){ctx.fillStyle="#fff";ctx.font="bold 32px monospace";ctx.textAlign="center";' +
        'ctx.fillText("GAME OVER",240,160);ctx.font="18px monospace";ctx.fillText("Score: "+score,240,195);' +
        'ctx.fillText("Press R to play again",240,225)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    }
  },

  steps: [
    {
      num: 1,
      title: 'The Basket Sprite',
      goal: 'Put an orange basket at the bottom of the stage.',
      checkpoint: 'You should see an orange basket sitting at the bottom of the stage.',
      engine: {
        name: 'Scratch 3',
        file: 'basket sprite',
        intro: 'Open scratch.mit.edu or the Scratch app next to this page. Each step matches blocks you can drag in Scratch.',
        do: [
          'Open scratch.mit.edu in a new tab and pick a sprite for the basket.',
          'Go to the Variables panel and make bx, by, bw and bh.',
          'Set bx to 200, by to 320, bw to 80 and bh to 20.',
          'Add a go to block so the basket appears at the right spot.'
        ],
        check: 'The basket sits near the bottom middle of the stage.'
      },
      points: [
        'The Scratch stage is 480 pixels wide and 360 tall. Our canvas is the same size.',
        'The basket is a bright orange box: 80 wide, 20 tall, near the bottom.',
        'In Scratch you place a sprite with <code>go to x: 200 y: 320</code>.',
        'x = 200 puts it in the middle. That is halfway across the stage.'
      ],
      challenge: '🐱 Set the basket position and size:',
      starter: '// Set the basket starting position\nset [bx] to [___]\nset [by] to [320]\nset [bw] to [___]\nset [bh] to [20]',
      solution: '// Set the basket starting position\nset [bx] to [200]\nset [by] to [320]\nset [bw] to [80]\nset [bh] to [20]',
      checks: ['200', '320', '80', '20'],
      height: 120,
      fills: {
        text: 'The basket starts at x = ___ so it is in the middle. It is ___ pixels wide so there is room to catch fruit.',
        answers: ['200', '80']
      },
      quiz: {
        question: 'Why is the Scratch stage 480 by 360?',
        options: [
          'It is a random size',
          'It is the same size every Scratch project uses, so games look right',
          'Bigger sizes break the browser'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'Arrow Key Movement',
      goal: 'Use the arrow keys to slide the basket left and right.',
      checkpoint: 'Press the arrow keys. The basket should slide left and right without leaving the stage.',
      engine: {
        name: 'Scratch 3',
        file: 'basket sprite',
        do: [
          'Stay in the basket script.',
          'Add an if block: when left arrow is pressed, change bx by -6.',
          'Add another if block: when right arrow is pressed, change bx by +6.',
          'Stop the basket at the edges so it cannot slide off the stage.'
        ],
        check: 'Left and right arrows slide the basket. It stops at both edges.'
      },
      points: [
        'In Scratch you check a key with <code>if &lt;key [right arrow] pressed?&gt; then</code>.',
        'The basket moves 6 pixels each time the game updates.',
        'It stops at the edges so it cannot slide off the stage.',
        'Checking the keys inside a forever loop makes the movement smooth.'
      ],
      challenge: '🐱 Write the basket movement blocks:',
      starter: '// Move basket with arrow keys\nif <key [left arrow] pressed?> then\n  change x by [___]\nend\nif <key [right arrow] pressed?> then\n  change x by [___]\nend',
      solution: '// Move basket with arrow keys\nif <key [left arrow] pressed?> then\n  change x by [-6]\nend\nif <key [right arrow] pressed?> then\n  change x by [6]\nend',
      checks: ['left arrow', 'right arrow', '-6', '6'],
      height: 180,
      fills: {
        text: 'The basket moves ___ pixels each time. A negative number moves it to the ___.',
        answers: ['6', 'left']
      },
      quiz: {
        question: 'Why use "key pressed?" inside forever instead of "when key pressed"?',
        options: [
          '"When key pressed" fires once. "Key pressed?" checks every frame, so holding the key gives smooth movement.',
          'They do the same thing.',
          '"When key pressed" is broken in Scratch.'
        ],
        correct: 0
      }
    },
    {
      num: 3,
      title: 'Falling Fruit',
      goal: 'Make a fruit appear at a random spot and fall down the stage.',
      checkpoint: 'A fruit should appear at a random spot near the top and fall down.',
      engine: {
        name: 'Scratch 3',
        file: 'fruit sprite',
        do: [
          'Make three variables: fx, fy and fallSpeed.',
          'In a forever loop, change fy by fallSpeed so the fruit drops.',
          'When the fruit reaches the bottom, move it to a new random spot at the top.'
        ],
        check: 'The fruit falls, then appears again at a random spot along the top.'
      },
      points: [
        'The fruit starts just above the stage (fy = -20) so it slides in smoothly.',
        '<code>change [fy] by [fallSpeed]</code> moves it down a little each frame.',
        'A higher number in fallSpeed makes the fruit fall faster.',
        'When the fruit goes past the bottom, it jumps back to the top at a new random x.'
      ],
      challenge: '🐱 Write the fruit falling blocks:',
      starter: '// Move fruit downward\nchange [fy] by [___]\n\n// Reset when off stage\nset [fx] to pick random [20] to [440]\nset [fy] to [___]',
      solution: '// Move fruit downward\nchange [fy] by [fallSpeed]\n\n// Reset when off stage\nset [fx] to pick random [20] to [440]\nset [fy] to [-20]',
      checks: ['fallspeed', '-20', '440'],
      height: 140,
      fills: {
        text: 'The fruit drops ___ pixels each frame. Starting at fy = ___ puts it just above the stage so it slides in.',
        answers: ['3', '-20']
      },
      quiz: {
        question: 'Why start the fruit above the stage where you cannot see it?',
        options: [
          'It needs time to speed up.',
          'It slides smoothly into view instead of popping in at the edge.',
          'Scratch needs negative numbers.'
        ],
        correct: 1
      }
    },
    {
      num: 4,
      title: 'Catching Fruit',
      goal: 'Score a point when the fruit lands in the basket.',
      checkpoint: 'Move the basket under the fruit. The score should go up when they touch.',
      engine: {
        name: 'Scratch 3',
        file: 'fruit sprite',
        do: [
          'Add a touching basket block to the fruit script.',
          'When they touch, change score by 1.',
          'Send the fruit back to the top at a new random spot.'
        ],
        check: 'Catching the fruit with the basket adds one to the score.'
      },
      points: [
        'In Scratch you check if two sprites bump into each other with <code>if &lt;touching [Basket]?&gt;</code>.',
        'The game checks this every frame. If they touch, you score!',
        'After a catch: <code>change [score] by [1]</code> and send the fruit back to the top.',
        'This "are they touching?" check is how almost every 2D game works.'
      ],
      challenge: '🐱 Write the catch detection:',
      starter: '// Check if fruit touches basket\nchange [score] by [___]\nset [fx] to pick random [20] to [___]\nset [fy] to [-20]',
      solution: '// Check if fruit touches basket\nchange [score] by [1]\nset [fx] to pick random [20] to [440]\nset [fy] to [-20]',
      checks: ['score', '1', '440', '-20'],
      height: 120,
      fills: {
        text: 'The game checks ___ edges to see if two sprites overlap. Each catch adds ___ to the score.',
        answers: ['four', '1']
      },
      quiz: {
        question: 'Why does Scratch use "touching" blocks instead of doing the maths yourself?',
        options: [
          'Doing the maths yourself is wrong.',
          'The "touching" block does the same maths for you, but it is easier to read and use.',
          'Scratch sprites are circles.'
        ],
        correct: 1
      }
    },
    {
      num: 5,
      title: 'Lives and Missing',
      goal: 'Lose a life when fruit hits the ground. At zero lives, game over!',
      checkpoint: 'Let the fruit hit the ground. You should lose a life. At zero lives the game ends.',
      engine: {
        name: 'Scratch 3',
        file: 'fruit sprite',
        do: [
          'If the fruit reaches the bottom without being caught, change lives by -1.',
          'If lives reaches 0, set gameState to "over".',
          'Show a Game Over message on the stage.'
        ],
        check: 'Missing a fruit costs one life. The game ends at zero lives.'
      },
      points: [
        'If the fruit reaches the bottom: <code>change [lives] by [-1]</code>.',
        'When lives hit 0, the game is over.',
        'If you still have lives, the fruit resets and you try again.',
        'The lives number shows in the top-right corner next to the score.'
      ],
      challenge: '🐱 Write the miss penalty:',
      starter: '// Fruit missed!\nchange [lives] by [___]\n\n// Check for game over\nset [gameState] to [___]',
      solution: '// Fruit missed!\nchange [lives] by [-1]\n\n// Check for game over\nset [gameState] to [over]',
      checks: ['lives', '-1', 'over'],
      height: 120,
      fills: {
        text: 'You start with ___ lives. When lives reach ___, the game is over.',
        answers: ['3', '0']
      },
      quiz: {
        question: 'Why use a gameState variable instead of "stop all"?',
        options: [
          '"Stop all" is permanent.',
          'A variable lets you show "Game Over" and restart. "Stop all" shuts everything down with no way back.',
          'Scratch does not have "stop all".'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Speed Ramp and Restart',
      goal: 'Make the fruit fall faster as your score grows. Press R to play again.',
      checkpoint: 'Catch a few fruit and they should start falling faster. Press R to restart.',
      engine: {
        name: 'Scratch 3',
        file: 'fruit sprite',
        do: [
          'Set fallSpeed to 3 + score / 5. Cap it at 8 so it stays fair.',
          'When R is pressed, set score to 0, lives to 3 and gameState to "play".',
          'Send the fruit back to the top to start a new game.'
        ],
        check: 'The fruit speeds up as you score. R starts a fresh game.'
      },
      points: [
        'Every few catches the fruit gets faster: <code>set [fallSpeed] to [3 + score / 5]</code>.',
        'The top speed is 8 so the game stays fair.',
        'Press R to reset the score, lives and speed for a fresh game.',
        'Games like Tetris use this same trick: start easy, get harder.'
      ],
      challenge: '🐱 Write the speed ramp:',
      starter: '// Speed up as score grows\nset [fallSpeed] to [3 + score / ___]\n\n// Cap the speed\nset [maxSpeed] to [___]',
      solution: '// Speed up as score grows\nset [fallSpeed] to [3 + score / 5]\n\n// Cap the speed\nset [maxSpeed] to [8]',
      checks: ['fallspeed', 'score', '5', '8'],
      height: 100,
      fills: {
        text: 'The fruit gets faster every ___ points. The top speed of ___ keeps it possible to catch.',
        answers: ['5', '8']
      },
      quiz: {
        question: 'Why set a top speed instead of letting it grow forever?',
        options: [
          'The canvas breaks at high speeds.',
          'Without a limit the fruit becomes impossible to catch. Players need a fair chance.',
          'Scratch variables break at 10.'
        ],
        correct: 1
      }
    }
  ]
};
