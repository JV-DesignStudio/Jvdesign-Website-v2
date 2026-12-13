'use strict';

/* ===================================================
   C++-to-JS transpiler (light transform so C+
   syntax runs in the canvas iframe)
   =================================================== */
function cppToJs(code) {
  return code
    .replace(/\b(int|float|double|bool|char|auto|unsigned|long)\s+/g, 'let ')
    .replace(/\bconst\s+let\s+/g, 'const ')
    .replace(/\bstd::string\s+/g, 'let ')
    .replace(/\bstd::cout\s*<<\s*/g, 'console.log(')
    .replace(/\bstd::endl/g, '"\\n")')
    .replace(/\bstd::abs\(/g, 'Math.abs(')
    .replace(/\bstd::max\(/g, 'Math.max(')
    .replace(/\bstd::min\(/g, 'Math.min(')
    .replace(/\.f\b/g, '')
    .replace(/\bfor\s*\(\s*let\s+(\w+)\s*:\s*(\w+)\s*\)/g, 'for (const $1 of $2)')
    .replace(/\.size\(\)/g, '.length')
    .replace(/\.push_back\(/g, '.push(');
}

/* ===================================================
   IFRAME BUILDING BLOCKS (C++ Breakout)
   =================================================== */

var CSS_GAME = '<style>body{display:flex;flex-direction:column;align-items:center;background:#0f1220;margin:0;overflow:hidden}canvas{display:block;cursor:none}</style>';

var CANVAS_TAG = '<canvas id="game" width="600" height="400"></canvas>';

var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

var PADDLE_VARS = 'let px=250;const padW=100,padH=12,padSpeed=6,padY=375;';

var BALL_VARS = 'let bx=295,by=300,bs=10,bvx=3,bvy=-3;';

var SCORE_VARS = 'let score=0,lives=3;';

var STATE_VARS = 'let gameState="play";';

var BRICK_COLORS = 'var brickColors=["#f87171","#fb923c","#facc15","#4ade80"];';

var BRICK_SETUP = 'var bricks=[];var brickW=65,brickH=18,brickPad=6,brickRows=4,brickCols=8,brickTop=40;' +
  'for(var r=0;r<brickRows;r++){for(var c=0;c<brickCols;c++){bricks.push({x:c*(brickW+brickPad)+14,y:r*(brickH+brickPad)+brickTop,w:brickW,h:brickH,alive:true,row:r})}}';

var KEYS = 'let leftHeld=false,rightHeld=false,mouseX=-1;' +
  'document.addEventListener("keydown",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=true;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=true;' +
    'e.preventDefault()});' +
  'document.addEventListener("keyup",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=false;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=false});' +
  'canvas.addEventListener("mousemove",function(e){mouseX=e.offsetX});';

var MOVE_PADDLE = 'if(leftHeld)px-=padSpeed;if(rightHeld)px+=padSpeed;if(mouseX>=0)px=mouseX-padW/2;px=Math.max(0,Math.min(600-padW,px));';

var DRAW_BG = 'CWArt.bg(ctx,600,400,"#16203c","#0a0d18");CWArt.grid(ctx,600,400,40);';

var DRAW_PADDLE = 'CWArt.glow(ctx,"rgba(255,138,30,.9)",16,function(c){c.fillStyle="#ff8a1e";CWArt.roundRect(c,px,padY,padW,padH,6);c.fill();});';

var DRAW_BALL = 'CWArt.glow(ctx,"rgba(255,255,255,.95)",18,function(c){c.fillStyle="#ffffff";c.beginPath();c.arc(bx+bs/2,by+bs/2,bs/2,0,Math.PI*2);c.fill();});';

var DRAW_BRICKS = BRICK_COLORS + 'for(var i=0;i<bricks.length;i++){var b=bricks[i];if(b.alive){var bc=brickColors[b.row%brickColors.length];ctx.save();ctx.shadowColor=bc;ctx.shadowBlur=10;ctx.fillStyle=bc;CWArt.roundRect(ctx,b.x,b.y,b.w,b.h,4);ctx.fill();ctx.restore();}}';

var DRAW_SCORE = 'ctx.save();ctx.shadowColor="rgba(255,209,102,.8)";ctx.shadowBlur=10;ctx.fillStyle="#ffe6b0";ctx.font="bold 16px monospace";ctx.textAlign="left";' +
  'ctx.fillText("Score: "+score,10,18);ctx.textAlign="right";ctx.fillText("Lives: "+lives,590,18);ctx.restore();';

var BALL_MOVE = 'bx+=bvx;by+=bvy;';

var WALL_BOUNCE = 'if(bx<=0||bx+bs>=600)bvx=-bvx;if(by<=0)bvy=-bvy;';

var PADDLE_HIT = 'if(by+bs>=padY&&by+bs<=padY+padH&&bx+bs>=px&&bx<=px+padW&&bvy>0){' +
  'bvy=-bvy;var hitPos=((bx+bs/2)-(px+padW/2))/(padW/2);bvx=hitPos*5;' +
  'if(Math.abs(bvx)<1)bvx=bvx<0?-1:1}';

var BRICK_COLLISION = 'for(var i=0;i<bricks.length;i++){var b=bricks[i];if(!b.alive)continue;' +
  'if(bx+bs>b.x&&bx<b.x+b.w&&by+bs>b.y&&by<b.y+b.h){' +
  'b.alive=false;score+=(brickRows-b.row)*10;' +
  'var overlapX=Math.min(bx+bs-b.x,b.x+b.w-bx);var overlapY=Math.min(by+bs-b.y,b.y+b.h-by);' +
  'if(overlapX<overlapY)bvx=-bvx;else bvy=-bvy;break}}';

var SERVE_FN = 'function serve(){bx=295;by=300;bvx=3*(Math.random()<0.5?1:-1);bvy=-3}';

var REBUILD_BRICKS = 'function rebuildBricks(){bricks=[];for(var r=0;r<brickRows;r++){for(var c=0;c<brickCols;c++){bricks.push({x:c*(brickW+brickPad)+14,y:r*(brickH+brickPad)+brickTop,w:brickW,h:brickH,alive:true,row:r})}}}';

/* Reference implementation of cwBlobWrap pattern (A1786).
 * Steps where user code runs once before the loop use blobSrc = cppToJs(u).
 * Steps where user code runs every frame use blobSrc = 'window.cwStep=function(){'+cppToJs(u)+'};'
 * and the afterBlob game-loop calls cwStep() in place of the old eval().
 * cwBlobWrap is defined in workshop-canvas-engine.js. */
function wbWrap(presetup, blobSrc, afterBlob) {
  return cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob);
}

/* ===================================================
   CW_CONFIG - C++ Breakout steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-cpp-breakout-canvas',
  downloadName: 'my-cpp-breakout.html',
engineProject: { href: '/downloads/cpp-breakout-workshop-reference.zip', label: 'Download the reference project' },

  hints: [
    'An orange paddle at the bottom of a dark court',
    'A white ball bouncing off the top and side walls',
    'The ball rebounds off the paddle with angled spin',
    'A colourful grid of bricks fills the top of the screen',
    'Bricks vanish when the ball hits them and the score climbs',
    'Three lives, a win screen, and a restart key'
  ],

  templates: {
    1: function(u) {
      // user code runs once before loop: sets paddle var values
      return wbWrap(
        SETUP + PADDLE_VARS + KEYS,
        cppToJs(u),
        'function loop(){' +
        MOVE_PADDLE +
        DRAW_BG + DRAW_PADDLE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      );
    },
    2: function(u) {
      // user code runs every frame: defines in-loop movement
      return wbWrap(
        SETUP + PADDLE_VARS + BALL_VARS + KEYS,
        'window.cwStep=function(){' + cppToJs(u) + '};',
        'function loop(){' +
        MOVE_PADDLE +
        'if(window.cwStep)cwStep();' +
        DRAW_BG + DRAW_PADDLE + DRAW_BALL +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      );
    },
    3: function(u) {
      // user code runs every frame: paddle rebound logic
      return wbWrap(
        SETUP + PADDLE_VARS + BALL_VARS + KEYS,
        'window.cwStep=function(){' + cppToJs(u) + '};',
        'function loop(){' +
        MOVE_PADDLE +
        BALL_MOVE + WALL_BOUNCE +
        'if(window.cwStep)cwStep();' +
        'if(by>410){bx=295;by=300;bvx=3*(Math.random()<0.5?1:-1);bvy=-3}' +
        DRAW_BG + DRAW_PADDLE + DRAW_BALL +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      );
    },
    4: function(u) {
      // user code runs once before loop: sets up brick layout vars
      return wbWrap(
        SETUP + PADDLE_VARS + BALL_VARS + KEYS +
        BRICK_SETUP,
        cppToJs(u),
        'function loop(){' +
        MOVE_PADDLE +
        BALL_MOVE + WALL_BOUNCE + PADDLE_HIT +
        'if(by>410){bx=295;by=300;bvx=3*(Math.random()<0.5?1:-1);bvy=-3}' +
        DRAW_BG + DRAW_BRICKS + DRAW_PADDLE + DRAW_BALL +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      );
    },
    5: function(u) {
      // user code runs every frame: brick collision
      return wbWrap(
        SETUP + PADDLE_VARS + BALL_VARS + SCORE_VARS + KEYS +
        BRICK_SETUP +
        SERVE_FN,
        'window.cwStep=function(){' + cppToJs(u) + '};',
        'function loop(){' +
        MOVE_PADDLE +
        BALL_MOVE + WALL_BOUNCE + PADDLE_HIT +
        'if(window.cwStep)cwStep();' +
        'if(by>410){lives--;serve();if(lives<=0){bx=-100;by=-100}}' +
        DRAW_BG + DRAW_BRICKS + DRAW_PADDLE + DRAW_BALL + DRAW_SCORE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      );
    },
    6: function(u) {
      // user code runs every frame: win/lose state transitions
      return wbWrap(
        SETUP + PADDLE_VARS + BALL_VARS + SCORE_VARS + STATE_VARS + KEYS +
        BRICK_SETUP +
        SERVE_FN + REBUILD_BRICKS +
        'document.addEventListener("keydown",function(e){if(e.code==="KeyR"&&gameState!=="play"){rebuildBricks();score=0;lives=3;serve();gameState="play"}});',
        'window.cwStep=function(){' + cppToJs(u) + '};',
        'function loop(){' +
        'if(gameState==="play"){' +
        MOVE_PADDLE +
        BALL_MOVE + WALL_BOUNCE + PADDLE_HIT +
        BRICK_COLLISION +
        'if(window.cwStep)cwStep();' +
        '}' +
        DRAW_BG + DRAW_BRICKS + DRAW_PADDLE + DRAW_BALL + DRAW_SCORE +
        'if(gameState==="win"){ctx.fillStyle="#4ade80";ctx.font="bold 36px monospace";ctx.textAlign="center";' +
        'ctx.fillText("YOU WIN!",300,200);ctx.font="18px monospace";ctx.fillText("Score: "+score,300,235);' +
        'ctx.fillStyle="#fff";ctx.fillText("Press R to play again",300,270)}' +
        'if(gameState==="over"){ctx.fillStyle="#f87171";ctx.font="bold 36px monospace";ctx.textAlign="center";' +
        'ctx.fillText("GAME OVER",300,200);ctx.font="18px monospace";ctx.fillText("Score: "+score,300,235);' +
        'ctx.fillStyle="#fff";ctx.fillText("Press R to play again",300,270)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      );
    }
  },

  steps: [
    {
      num: 1,
      title: 'Paddle & Controls',
      goal: 'Draw an orange paddle at the bottom and move it with arrow keys or the mouse.',
      checkpoint: 'You should see an orange paddle sitting at the bottom of the dark court. Press the arrow keys and it slides left and right.',
      engine: {
        name: 'C++17 with SFML',
        file: 'breakout.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open breakout.cpp in C++17 with SFML.',
          'Find the code that does: Write the paddle movement logic in C++.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Draw an orange paddle at the bottom and move it with arrow keys or the mouse.'
        ],
        check: 'Draw an orange paddle at the bottom and move it with arrow keys or the mouse.'
      },
      points: [
        'The court is 600x400 pixels with a dark background',
        'The paddle is 100 wide, 12 tall, drawn in orange at y=375',
        'Arrow keys (or A/D) move the paddle at speed 6; the mouse gives instant position control',
        'Clamp the paddle between 0 and 500 (court width 600 minus paddle width 100)'
      ],
      challenge: '⚙️ Write the paddle movement logic in C++:',
      starter: '// Move the paddle with arrow keys\nif (leftHeld)  px -= ___;\nif (rightHeld) px += ___;\n\n// Clamp so the paddle stays on court\npx = std::max(0, std::min(___, px));',
      solution: '// Move the paddle with arrow keys\nif (leftHeld)  px -= padSpeed;\nif (rightHeld) px += padSpeed;\n\n// Clamp so the paddle stays on court\npx = std::max(0, std::min(500, px));',
      checks: ['leftheld', 'rightheld', 'px', '500'],
      height: 160,
      fills: {
        text: 'The paddle moves left when ___ is held. Clamping to 500 prevents the paddle leaving the ___ side of the court.',
        answers: ['leftHeld', 'right']
      },
      quiz: {
        question: 'Why is the clamp maximum 500 instead of 600?',
        options: [
          'It is a random nice number',
          'Court width (600) minus paddle width (100) = 500, so the paddle right edge never leaves the court',
          'Paddles must stay in the left half'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'Ball & Bouncing',
      goal: 'Add a ball that moves each frame and bounces off the top, left and right walls.',
      checkpoint: 'A white ball should move across the court and bounce off the left, right and top walls. It disappears past the bottom.',
      engine: {
        name: 'C++17 with SFML',
        file: 'breakout.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open breakout.cpp in C++17 with SFML.',
          'Find the code that does: Write the ball movement and wall bounce.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Add a ball that moves each frame and bounces off the top, left and right walls.'
        ],
        check: 'Add a ball that moves each frame and bounces off the top, left and right walls.'
      },
      points: [
        'The ball has position (<code>float bx, by</code>) and velocity (<code>float bvx, bvy</code>)',
        'Each frame: <code>bx += bvx; by += bvy;</code> moves the ball',
        'When the ball hits the left wall (<code>bx &lt;= 0</code>) or right wall (<code>bx + bs &gt;= 600</code>), flip bvx',
        'When the ball hits the top (<code>by &lt;= 0</code>), flip bvy  -  the bottom is death, not a wall'
      ],
      challenge: '⚙️ Write the ball movement and wall bounce:',
      starter: '// Move the ball each frame\nbx += bvx;\nby += ___;\n\n// Bounce off left and right walls\nif (bx <= 0 || bx + bs >= ___)\n    bvx = -bvx;\n\n// Bounce off the top wall only\nif (by <= 0)\n    bvy = ___;',
      solution: '// Move the ball each frame\nbx += bvx;\nby += bvy;\n\n// Bounce off left and right walls\nif (bx <= 0 || bx + bs >= 600)\n    bvx = -bvx;\n\n// Bounce off the top wall only\nif (by <= 0)\n    bvy = -bvy;',
      checks: ['bvx', 'bvy', '600'],
      height: 220,
      fills: {
        text: 'The ball moves by adding ___ to its position each frame. The bottom wall is missing because falling off the ___ costs a life.',
        answers: ['velocity', 'bottom']
      },
      quiz: {
        question: 'Why bounce off three walls but NOT the bottom?',
        options: [
          'The canvas only has three walls',
          'The bottom is where the paddle lives  -  missing the ball should cost a life, not bounce back',
          'Vertical bouncing would be too fast'
        ],
        correct: 1
      }
    },
    {
      num: 3,
      title: 'Paddle Hit & Spin',
      goal: 'Make the ball rebound off the paddle with a launch angle based on where it strikes.',
      checkpoint: 'Hit the ball with the paddle and it bounces back up. A hit near the paddle edge should send it off at a sharper angle.',
      engine: {
        name: 'C++17 with SFML',
        file: 'breakout.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open breakout.cpp in C++17 with SFML.',
          'Find the code that does: Write the paddle rebound with spin.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Make the ball rebound off the paddle with a launch angle based on where it strikes.'
        ],
        check: 'Make the ball rebound off the paddle with a launch angle based on where it strikes.'
      },
      points: [
        'Check if the ball overlaps the paddle (y padY..padY+padH, x px..px+padW) AND is moving down',
        'On hit: flip <code>bvy</code> so the ball heads back up',
        'Add spin: <code>bvx = ((ballCentreX - paddleCentreX) / halfPadW) * 5</code>  -  hit the edge for sharp angles',
        'In real SFML this would use <code>getGlobalBounds().findIntersection()</code>  -  the logic is identical'
      ],
      challenge: '⚙️ Write the paddle rebound with spin:',
      starter: '// Paddle rebound with angle control\nif (by + bs >= padY && by + bs <= padY + padH &&\n    bx + bs >= px && bx <= px + padW &&\n    bvy > 0) {\n    bvy = ___;\n    float hitPos = ((bx + bs/2) - (px + padW/2)) / (padW/2);\n    bvx = hitPos * ___;\n}',
      solution: '// Paddle rebound with angle control\nif (by + bs >= padY && by + bs <= padY + padH &&\n    bx + bs >= px && bx <= px + padW &&\n    bvy > 0) {\n    bvy = -bvy;\n    float hitPos = ((bx + bs/2) - (px + padW/2)) / (padW/2);\n    bvx = hitPos * 5;\n}',
      checks: ['-bvy', 'hitpos', 'padw', '5'],
      height: 240,
      fills: {
        text: 'The spin is controlled by where the ball hits the ___. Hitting the edge produces a ___ angle.',
        answers: ['paddle', 'sharp']
      },
      quiz: {
        question: 'What would happen without the <code>bvy &gt; 0</code> direction check?',
        options: [
          'The ball would phase through the paddle',
          'The ball could get stuck inside the paddle, flipping direction every frame and vibrating',
          'Nothing different would happen'
        ],
        correct: 1
      }
    },
    {
      num: 4,
      title: 'Brick Grid',
      goal: 'Build a grid of colourful bricks using nested loops and an array.',
      checkpoint: 'Rows of brightly coloured bricks should fill the top of the court, ready to be knocked out.',
      engine: {
        name: 'C++17 with SFML',
        file: 'breakout.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open breakout.cpp in C++17 with SFML.',
          'Find the code that does: Write the nested loop to build the brick wall.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Build a grid of colourful bricks using nested loops and an array.'
        ],
        check: 'Build a grid of colourful bricks using nested loops and an array.'
      },
      points: [
        'The wall is 8 columns by 4 rows  -  32 bricks in total',
        'Each brick has x, y, width, height, alive (bool), and a row index for colour',
        'Use nested for-loops: outer for rows, inner for columns',
        'Colour by row using an array of colours  -  each row gets its own shade'
      ],
      challenge: '⚙️ Write the nested loop to build the brick wall:',
      starter: '// Build the brick wall (8 cols x 4 rows)\nfor (int r = 0; r < ___; r++) {\n    for (int c = 0; c < ___; c++) {\n        // Each brick: x, y, width, height, alive, row\n        bricks.push_back({c * 71 + 14, r * 24 + 40,\n                          65, 18, ___, r});\n    }\n}',
      solution: '// Build the brick wall (8 cols x 4 rows)\nfor (int r = 0; r < 4; r++) {\n    for (int c = 0; c < 8; c++) {\n        // Each brick: x, y, width, height, alive, row\n        bricks.push_back({c * 71 + 14, r * 24 + 40,\n                          65, 18, true, r});\n    }\n}',
      checks: ['4', '8', 'true', 'push_back'],
      height: 220,
      fills: {
        text: 'The wall has ___ rows and 8 columns. Each brick starts with alive set to ___ so it appears on screen.',
        answers: ['4', 'true']
      },
      quiz: {
        question: 'Why store bricks in an array instead of drawing them with 32 separate variables?',
        options: [
          'Arrays are colourful',
          'An array lets you loop over all bricks for collision, drawing and removal without repeating code 32 times',
          'C++ requires arrays for rectangles'
        ],
        correct: 1
      }
    },
    {
      num: 5,
      title: 'Brick Collision',
      goal: 'Detect when the ball hits a brick, remove it and add to the score.',
      checkpoint: 'When the ball strikes a brick, that brick should vanish and the score in the corner should go up.',
      engine: {
        name: 'C++17 with SFML',
        file: 'breakout.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open breakout.cpp in C++17 with SFML.',
          'Find the code that does: Write the brick collision loop.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Detect when the ball hits a brick, remove it and add to the score.'
        ],
        check: 'Detect when the ball hits a brick, remove it and add to the score.'
      },
      points: [
        'Loop through all bricks; skip dead ones (<code>if (!b.alive) continue</code>)',
        'Axis-aligned bounding box (AABB) test: the ball and brick rectangles overlap',
        'On hit: mark <code>alive = false</code>, add points (top rows score more), bounce the ball',
        'Use overlap-depth to decide: side hit flips bvx, top/bottom hit flips bvy  -  then <code>break</code>'
      ],
      challenge: '⚙️ Write the brick collision loop:',
      starter: '// Check every brick for a hit\nfor (auto& b : bricks) {\n    if (!b.alive) continue;\n    if (bx+bs > b.x && bx < b.x+b.w &&\n        by+bs > b.y && by < b.y+b.h) {\n        b.alive = ___;\n        score += (brickRows - b.row) * 10;\n        // Bounce off the correct side\n        float overlapX = std::min(bx+bs - b.x, b.x+b.w - bx);\n        float overlapY = std::min(by+bs - b.y, b.y+b.h - by);\n        if (overlapX < overlapY) ___ = -bvx;\n        else                     ___ = -bvy;\n        ___;\n    }\n}',
      solution: '// Check every brick for a hit\nfor (auto& b : bricks) {\n    if (!b.alive) continue;\n    if (bx+bs > b.x && bx < b.x+b.w &&\n        by+bs > b.y && by < b.y+b.h) {\n        b.alive = false;\n        score += (brickRows - b.row) * 10;\n        // Bounce off the correct side\n        float overlapX = std::min(bx+bs - b.x, b.x+b.w - bx);\n        float overlapY = std::min(by+bs - b.y, b.y+b.h - by);\n        if (overlapX < overlapY) bvx = -bvx;\n        else                     bvy = -bvy;\n        break;\n    }\n}',
      checks: ['false', 'bvx', 'bvy', 'break'],
      height: 340,
      fills: {
        text: 'The overlap-depth test compares horizontal and vertical penetration  -  the ___ overlap reveals which side was hit. We break after the first hit so the ball only destroys ___ brick per frame.',
        answers: ['smaller', 'one']
      },
      quiz: {
        question: 'Why break after the first brick collision instead of checking them all?',
        options: [
          'Loops can only run once',
          'The ball should bounce once per frame  -  hitting multiple bricks could flip the velocity back and tunnel through',
          'Breaking is faster than continuing'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Win, Lose & Polish',
      goal: 'Add lives, game over, win detection and a restart key to complete the game.',
      checkpoint: 'Miss the ball and a life should drop. At zero lives a GAME OVER screen shows, and R starts a fresh game.',
      engine: {
        name: 'C++17 with SFML',
        file: 'breakout.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open breakout.cpp in C++17 with SFML.',
          'Find the code that does: Write the lose-life, win and game-over logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Add lives, game over, win detection and a restart key to complete the game.'
        ],
        check: 'Add lives, game over, win detection and a restart key to complete the game.'
      },
      points: [
        'Ball below the screen (<code>by &gt; 410</code>): lose a life and re-serve from centre',
        '0 lives: set <code>gameState = "over"</code> and freeze physics',
        'All bricks dead: set <code>gameState = "win"</code>  -  check with a loop or <code>std::none_of</code>',
        'Press R to rebuild the wall, reset score/lives, and play again'
      ],
      challenge: '⚙️ Write the lose-life, win and game-over logic:',
      starter: '// Ball fell off the bottom\nif (by > 410) {\n    ___--;\n    serve();\n    if (lives <= 0) gameState = "___";\n}\n\n// Win check: are all bricks dead?\nbool anyAlive = false;\nfor (auto& b : bricks)\n    if (b.alive) anyAlive = true;\nif (!anyAlive) gameState = "___";',
      solution: '// Ball fell off the bottom\nif (by > 410) {\n    lives--;\n    serve();\n    if (lives <= 0) gameState = "over";\n}\n\n// Win check: are all bricks dead?\nbool anyAlive = false;\nfor (auto& b : bricks)\n    if (b.alive) anyAlive = true;\nif (!anyAlive) gameState = "win";',
      checks: ['lives', 'over', 'anyalive', 'win'],
      height: 300,
      fills: {
        text: 'The game ends in a loss when lives reaches ___. The win check loops through all bricks to see if ___ are still alive.',
        answers: ['0', 'any']
      },
      quiz: {
        question: 'Which pattern from Breakout appears in almost every commercial game?',
        options: [
          'The coloured bricks',
          'The PLAY / WIN / GAME_OVER state machine and restart loop',
          'The bouncing ball'
        ],
        correct: 1
      }
    }
  ]
};
