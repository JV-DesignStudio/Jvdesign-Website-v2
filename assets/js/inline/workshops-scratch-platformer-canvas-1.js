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
    .replace(/change x by \[([^\]]+)\]/g, 'px+=$1;')
    .replace(/change y by \[([^\]]+)\]/g, 'py+=$1;')
    .replace(/set x to \[([^\]]+)\]/g, 'px=$1;')
    .replace(/set y to \[([^\]]+)\]/g, 'py=$1;')
    .replace(/go to x: \[([^\]]+)\] y: \[([^\]]+)\]/g, 'px=$1;py=$2;')
    .replace(/set \[([^\]]+)\] to \[([^\]]+)\]/g, function (m, name, val) {
      var v = String(val).trim();
      if (/^-?\d+(\.\d+)?$/.test(v)) return name + '=' + v + ';';
      if (/^(true|false|null)$/i.test(v)) return name + '=' + v.toLowerCase() + ';';
      if (/^[A-Za-z][A-Za-z0-9_ ]*[!?]?$/.test(v)) return name + '="' + v.replace(/"/g, '\\"') + '";';
      return name + '=' + v + ';';
    })
    .replace(/change \[([^\]]+)\] by \[([^\]]+)\]/g, '$1+=$2;')
    .replace(/if <touching \[Edge\]\?> then/g, 'if(px<0||px>456||py<0||py>336){')
    .replace(/if <touching color \[([^\]]+)\]\?> then/g, 'if(onPlatform(px,py)){')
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
   IFRAME BUILDING BLOCKS (Scratch Platformer)
   =================================================== */

var CSS_GAME = '<style>body{display:flex;flex-direction:column;align-items:center;background:#1e1b4b;margin:0;overflow:hidden}canvas{display:block;cursor:pointer}</style>';

var CANVAS_TAG = '<canvas id="game" width="480" height="360"></canvas>';

var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

var PLAYER_VARS = 'let px=40,py=280,pw=24,ph=24,pvx=0,pvy=0,pSpeed=4,gravity=-0.5,jumpForce=9,onGround=false;';

var COIN_VARS = 'let coins=[{x:160,y:250},{x:280,y:180},{x:400,y:120},{x:120,y:140},{x:350,y:250}];let coinSize=14;';

var SCORE_VARS = 'let score=0;';

var STATE_VARS = 'let gameState="play";';

var PLATFORMS = 'var plats=[' +
  '{x:0,y:320,w:480,h:40},' +
  '{x:100,y:270,w:100,h:16},' +
  '{x:240,y:210,w:100,h:16},' +
  '{x:370,y:150,w:100,h:16},' +
  '{x:60,y:160,w:100,h:16},' +
  '{x:200,y:100,w:120,h:16}' +
  '];';

var KEYS = 'let leftHeld=false,rightHeld=false,upHeld=false,spaceHeld=false;' +
  'document.addEventListener("keydown",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=true;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=true;' +
    'if(e.code==="ArrowUp"||e.code==="KeyW")upHeld=true;' +
    'if(e.code==="Space")spaceHeld=true;' +
    'e.preventDefault()});' +
  'document.addEventListener("keyup",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=false;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=false;' +
    'if(e.code==="ArrowUp"||e.code==="KeyW")upHeld=false;' +
    'if(e.code==="Space")spaceHeld=false});';

var PLAT_CHECK = 'function onPlatform(nx,ny){for(var i=0;i<plats.length;i++){var p=plats[i];if(nx+pw>p.x&&nx<p.x+p.w&&ny+ph>=p.y&&ny+ph<=p.y+8)return p}return null}';

var PLAT_COLLIDE = 'function platBelow(nx,ny){for(var i=0;i<plats.length;i++){var p=plats[i];if(nx+pw>p.x&&nx<p.x+p.w&&ny+ph>p.y&&ny<p.y+p.h)return p}return null}';

var DRAW_BG = 'ctx.fillStyle="#1e1b4b";ctx.fillRect(0,0,480,360);';

var DRAW_PLATS = 'ctx.fillStyle="#34d399";for(var i=0;i<plats.length;i++){var p=plats[i];ctx.fillRect(p.x,p.y,p.w,p.h)}';

var DRAW_PLAYER = 'ctx.fillStyle="#fbbf24";ctx.fillRect(px,py,pw,ph);' +
  'ctx.fillStyle="#1e1b4b";ctx.fillRect(px+6,py+6,4,4);ctx.fillRect(px+14,py+6,4,4);';

var DRAW_COINS = 'ctx.fillStyle="#f59e0b";for(var i=0;i<coins.length;i++){var c=coins[i];ctx.beginPath();ctx.arc(c.x,c.y,coinSize/2,0,Math.PI*2);ctx.fill()}';

var DRAW_SCORE = 'ctx.fillStyle="#fff";ctx.font="bold 20px monospace";ctx.textAlign="left";ctx.fillText("Coins: "+score+" / "+5,12,28);';

function wrap(code) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '<\/head><body>' + CANVAS_TAG + '<script>' + code + '<\/script><\/body><\/html>';
}

/* ===================================================
   CW_CONFIG - Scratch Platformer steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-scratch-platformer-canvas',
  downloadName: 'my-scratch-platformer.html',
  previewSolutionWhenBlank: true,
  engineProject: {
    href: '/downloads/scratch-platformer-workshop-reference.zip',
    label: 'Download the Scratch reference project'
  },

  hints: [
    'A yellow player sprite standing on a green ground platform',
    'The player runs left and right with arrow keys',
    'Gravity pulls the player down, platforms catch them',
    'Pressing space or up arrow makes the player jump',
    'Gold coins float above the platforms waiting to be collected',
    'Collect all 5 coins to win, with restart on R'
  ],

  templates: {
    1: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + PLATFORMS + KEYS,
        scratchToJs(u),
        'function loop(){' +
        DRAW_BG + DRAW_PLATS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    2: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + PLATFORMS + KEYS,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(window.cwStep)cwStep();' +
        'px=Math.max(0,Math.min(456,px));' +
        DRAW_BG + DRAW_PLATS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    3: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + PLATFORMS + KEYS + PLAT_CHECK + PLAT_COLLIDE,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(leftHeld)pvx=-pSpeed;else if(rightHeld)pvx=pSpeed;else pvx=0;' +
        'pvy+=gravity;px+=pvx;py-=pvy;' +
        'var hit=platBelow(px,py);if(hit&&pvy<=0){py=hit.y-ph;pvy=0;onGround=true}else{onGround=false}' +
        'if(py>360){py=280;px=40;pvy=0}' +
        'if(window.cwStep)cwStep();' +
        'px=Math.max(0,Math.min(456,px));' +
        DRAW_BG + DRAW_PLATS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    4: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + PLATFORMS + KEYS + PLAT_CHECK + PLAT_COLLIDE,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(leftHeld)pvx=-pSpeed;else if(rightHeld)pvx=pSpeed;else pvx=0;' +
        'pvy+=gravity;' +
        'if(window.cwStep)cwStep();' +
        'px+=pvx;py-=pvy;' +
        'var hit=platBelow(px,py);if(hit&&pvy<=0){py=hit.y-ph;pvy=0;onGround=true}else{onGround=false}' +
        'if(py>360){py=280;px=40;pvy=0}' +
        'px=Math.max(0,Math.min(456,px));' +
        DRAW_BG + DRAW_PLATS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    5: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + COIN_VARS + SCORE_VARS + PLATFORMS + KEYS + PLAT_CHECK + PLAT_COLLIDE,
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(leftHeld)pvx=-pSpeed;else if(rightHeld)pvx=pSpeed;else pvx=0;' +
        'pvy+=gravity;' +
        'if((upHeld||spaceHeld)&&onGround){pvy=jumpForce}' +
        'px+=pvx;py-=pvy;' +
        'var hit=platBelow(px,py);if(hit&&pvy<=0){py=hit.y-ph;pvy=0;onGround=true}else{onGround=false}' +
        'if(py>360){py=280;px=40;pvy=0}' +
        'if(window.cwStep)cwStep();' +
        'px=Math.max(0,Math.min(456,px));' +
        DRAW_BG + DRAW_PLATS + DRAW_COINS + DRAW_PLAYER + DRAW_SCORE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    6: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + COIN_VARS + SCORE_VARS + STATE_VARS + PLATFORMS + KEYS + PLAT_CHECK + PLAT_COLLIDE +
        'var origCoins=coins.map(function(c){return{x:c.x,y:c.y}});' +
        'document.addEventListener("keydown",function(e){if(e.code==="KeyR"){px=40;py=280;pvx=0;pvy=0;score=0;coins=origCoins.map(function(c){return{x:c.x,y:c.y}});gameState="play"}});',
        'window.cwStep=function(){' + scratchToJs(u) + '};',
        'function loop(){' +
        'if(gameState==="play"){' +
        'if(leftHeld)pvx=-pSpeed;else if(rightHeld)pvx=pSpeed;else pvx=0;' +
        'pvy+=gravity;' +
        'if((upHeld||spaceHeld)&&onGround){pvy=jumpForce}' +
        'px+=pvx;py-=pvy;' +
        'var hit=platBelow(px,py);if(hit&&pvy<=0){py=hit.y-ph;pvy=0;onGround=true}else{onGround=false}' +
        'if(py>360){py=280;px=40;pvy=0}' +
        'for(var ci=coins.length-1;ci>=0;ci--){var c=coins[ci];if(px+pw>c.x-coinSize/2&&px<c.x+coinSize/2&&py+ph>c.y-coinSize/2&&py<c.y+coinSize/2){coins.splice(ci,1);score++}}' +
        'if(score>=5)gameState="win";' +
        'if(window.cwStep)cwStep();' +
        '}' +
        'px=Math.max(0,Math.min(456,px));' +
        DRAW_BG + DRAW_PLATS + DRAW_COINS + DRAW_PLAYER + DRAW_SCORE +
        'if(gameState==="win"){ctx.fillStyle="rgba(0,0,0,0.7)";ctx.fillRect(0,0,480,360);' +
        'ctx.fillStyle="#fbbf24";ctx.font="bold 32px monospace";ctx.textAlign="center";' +
        'ctx.fillText("ALL COINS COLLECTED!",240,160);ctx.fillStyle="#fff";ctx.font="18px monospace";' +
        'ctx.fillText("Press R to play again",240,195)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    }
  },

  steps: [
    {
      num: 1,
      title: 'The Player Sprite',
      goal: 'Draw a yellow player on the green ground platform.',
      checkpoint: 'A yellow player should stand on a green ground platform.',
      engine: {
        name: 'Scratch 3',
        file: 'player sprite',
        intro: 'Open scratch.mit.edu or the Scratch app next to this page. Every step here maps to blocks you drag, so you can build both at once.',
        do: [
          'Open scratch.mit.edu and draw a yellow square costume.',
          'Make pw and ph variables, then set them to 24.',
          'Place the player with x equal to 40 minus 240 and y equal to 180 minus 280.'
        ],
        check: 'The yellow player stands on the green ground platform.'
      },
      points: [
        'The player is a 24x24 yellow square with two tiny eye dots',
        'It starts on the ground platform at position (40, 280)',
        'The ground spans the full width at y=320, 40 pixels tall',
        'In Scratch you would create a sprite and place it with <code>go to x: [-200] y: [-100]</code>'
      ],
      challenge: '🐱 Set the player starting position:',
      starter: '// Place the player on the ground\ngo to x: [___] y: [___]\nset [pw] to [24]\nset [ph] to [24]',
      solution: '// Place the player on the ground\ngo to x: [40] y: [280]\nset [pw] to [24]\nset [ph] to [24]',
      checks: ['40', '280', '24'],
      height: 120,
      fills: {
        text: 'The player starts at x=___ near the left edge. Its size of ___ pixels makes it easy to see.',
        answers: ['40', '24']
      },
      quiz: {
        question: 'Why start the player near the left edge?',
        options: [
          'Left is the only valid starting side',
          'Starting at the left gives a natural left-to-right progression - the player explores rightward to find platforms and coins',
          'The ground only exists on the left'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'Left and Right Running',
      goal: 'Move the player left and right with arrow keys.',
      checkpoint: 'Press the arrow keys and the player should run left and right.',
      engine: {
        name: 'Scratch 3',
        file: 'player sprite',
        do: [
          'Add a forever loop with an if block for the left arrow.',
          'Change x by -4 when left is pressed and by 4 when right is pressed.',
          'Use a costume flip or point in direction so the player faces the way it runs.'
        ],
        check: 'Left and right arrows run the player along the ground.'
      },
      points: [
        'In Scratch: <code>if &lt;key [right arrow] pressed?&gt; then change x by [4]</code>',
        'The player moves at 4 pixels per frame - fast enough to feel responsive',
        'Releasing both keys stops horizontal movement immediately',
        'The player stays within the stage bounds (0 to 456)'
      ],
      challenge: '🐱 Write horizontal movement:',
      starter: '// Move left and right\nif <key [left arrow] pressed?> then\n  change x by [___]\nend\nif <key [right arrow] pressed?> then\n  change x by [___]\nend',
      solution: '// Move left and right\nif <key [left arrow] pressed?> then\n  change x by [-4]\nend\nif <key [right arrow] pressed?> then\n  change x by [4]\nend',
      checks: ['left arrow', 'right arrow', '-4', '4'],
      height: 180,
      fills: {
        text: 'The player moves ___ pixels per frame. Negative x goes ___ on screen.',
        answers: ['4', 'left']
      },
      quiz: {
        question: 'Why stop the player instantly when keys are released?',
        options: [
          'Gradual stopping is too complex',
          'Instant stop gives tight control needed for precise platforming - missing a jump because of slide feels unfair',
          'Scratch cannot do gradual stopping'
        ],
        correct: 1
      }
    },
    {
      num: 3,
      title: 'Gravity and Platforms',
      goal: 'Add gravity that pulls the player down and platforms that catch them.',
      checkpoint: 'Gravity should pull the player down, and platforms should catch it.',
      engine: {
        name: 'Scratch 3',
        file: 'player sprite',
        do: [
          'Make a pvy variable.',
          'Change pvy by -0.5 inside the forever loop, then change y by pvy.',
          'Draw the platforms as colours and use a touching colour block to land.',
          'On landing, set pvy to 0 and onGround to true.'
        ],
        check: 'The player falls and stops on each platform instead of dropping through.'
      },
      points: [
        'Gravity subtracts 0.5 from vertical speed each frame: <code>change [pvy] by [-0.5]</code>',
        'When the player lands on a platform, stop falling: <code>set [pvy] to [0]</code>',
        'Six platforms at different heights create a climbing path',
        'If the player falls off screen, reset to the ground - no lives lost'
      ],
      challenge: '🐱 Write the gravity logic:',
      starter: '// Apply gravity each frame\nchange [pvy] by [___]\n\n// When landing on a platform\nset [pvy] to [___]\nset [onGround] to [true]',
      solution: '// Apply gravity each frame\nchange [pvy] by [-0.5]\n\n// When landing on a platform\nset [pvy] to [0]\nset [onGround] to [true]',
      checks: ['pvy', '-0.5', '0', 'onground', 'true'],
      height: 140,
      fills: {
        text: 'Gravity changes the vertical speed by ___ each frame. This creates smooth acceleration, not constant falling speed. Landing sets onGround to ___.',
        answers: ['-0.5', 'true']
      },
      quiz: {
        question: 'Why use acceleration (0.5 per frame) instead of constant fall speed?',
        options: [
          'Constant speed is too slow',
          'Acceleration creates a natural parabolic arc - the player rises slowly, hangs at the peak, then falls faster, which feels like real jumping',
          'Scratch only supports acceleration'
        ],
        correct: 1
      }
    },
    {
      num: 4,
      title: 'Jumping',
      goal: 'Press space or up arrow to jump - but only when on the ground.',
      checkpoint: 'Press Space or Up and the player should jump, but only from the ground.',
      engine: {
        name: 'Scratch 3',
        file: 'player sprite',
        do: [
          'Add an if block for the space key pressed.',
          'Only jump when onGround is true.',
          'Set pvy to 9 so the player rises, then let gravity pull it back down.'
        ],
        check: 'Space jumps from a platform, and pressing it in mid-air does nothing.'
      },
      points: [
        'Jump by setting a positive vertical speed: <code>set [pvy] to [9]</code>',
        'Only allow jumping when <code>onGround</code> is true - no double jumps',
        'In Scratch: <code>if &lt;key [space] pressed?&gt; and &lt;onGround = true&gt; then</code>',
        'The jump force of 9 combined with gravity of -0.5 creates a nice arc'
      ],
      challenge: '🐱 Write the jump logic:',
      starter: '// Jump when on ground\nif <key [space] pressed?> then\n  set [pvy] to [___]\nend',
      solution: '// Jump when on ground\nif <key [space] pressed?> then\n  set [pvy] to [9]\nend',
      checks: ['space', 'pvy', '9'],
      height: 120,
      fills: {
        text: 'The jump force is ___ (positive means upward). Checking onGround prevents ___ jumping in mid-air.',
        answers: ['9', 'double']
      },
      quiz: {
        question: 'Why is the jump force positive?',
        options: [
          'Positive numbers are stronger',
          'In Scratch, y increases upward - a positive velocity moves up, and gravity gradually reverses it for a smooth arc',
          'Scratch requires positive jumps'
        ],
        correct: 1
      }
    },
    {
      num: 5,
      title: 'Collectible Coins',
      goal: 'Add gold coins on platforms that the player can collect.',
      checkpoint: 'Gold coins should sit on the platforms, and touching one should collect it.',
      engine: {
        name: 'Scratch 3',
        file: 'coin sprite',
        do: [
          'Add a gold coin sprite and place copies on the platforms.',
          'When the player touches a coin, change score by 1 and hide that coin.',
          'Set totalCoins to 5 so the game knows when every coin is gone.'
        ],
        check: 'Touching a coin adds one to the score and the coin disappears.'
      },
      points: [
        'Five gold coins float above different platforms',
        'In Scratch: <code>if &lt;touching [Coin]?&gt; then hide, change score by 1</code>',
        'When the player touches a coin, it disappears and score increases by 1',
        'The coin counter shows "Coins: 0 / 5" in the top-left corner'
      ],
      challenge: '🐱 Write the coin collection:',
      starter: '// When touching a coin\nchange [score] by [___]\n\n// Total coins to collect\nset [totalCoins] to [___]',
      solution: '// When touching a coin\nchange [score] by [1]\n\n// Total coins to collect\nset [totalCoins] to [5]',
      checks: ['score', '1', '5'],
      height: 100,
      fills: {
        text: 'Each coin adds ___ to the score. There are ___ coins total placed on different platforms.',
        answers: ['1', '5']
      },
      quiz: {
        question: 'Why place coins on platforms instead of random positions?',
        options: [
          'Random positions look messy',
          'Coins on platforms reward exploration and guide the player upward - they show where to go next',
          'Scratch sprites must touch platforms'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Win Screen and Restart',
      goal: 'Collect all 5 coins to win. Press R to reset and play again.',
      checkpoint: 'Collect all 5 coins and a win screen should show. Press R to reset.',
      engine: {
        name: 'Scratch 3',
        file: 'player sprite',
        do: [
          'When score equals 5, set gameState to win and show a You win message.',
          'Stop the movement scripts so the player cannot keep running.',
          'On key R, set score to 0, show every coin again and go back to the start.'
        ],
        check: 'Collecting the fifth coin shows the win message, and R starts a fresh game.'
      },
      points: [
        'When score reaches 5: <code>set [gameState] to [win]</code>',
        'Display "ALL COINS COLLECTED!" in gold text',
        'Pressing R resets player position, score, and respawns all coins',
        'Try to collect all coins in the fewest jumps possible'
      ],
      challenge: '🐱 Write the win condition:',
      starter: '// Check if all coins collected\nif <score = ___> then\n  set [gameState] to [___]\nend\n\n// Reset on R\nset [score] to [0]\ngo to x: [40] y: [280]',
      solution: '// Check if all coins collected\nif <score = 5> then\n  set [gameState] to [win]\nend\n\n// Reset on R\nset [score] to [0]\ngo to x: [40] y: [280]',
      checks: ['5', 'win', 'score', '0', '40', '280'],
      height: 160,
      fills: {
        text: 'The game is won when ___ coins are collected. The player resets to position (40,___).',
        answers: ['5', '280']
      },
      quiz: {
        question: 'What makes platformers fun to replay?',
        options: [
          'More platforms',
          'Mastering the physics - each replay you jump better, find faster routes, and collect coins more efficiently',
          'Changing the colours'
        ],
        correct: 1
      }
    }
  ]
};
