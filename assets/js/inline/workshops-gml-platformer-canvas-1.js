'use strict';

function wbWrap(presetup, blobSrc, afterBlob) {
  return cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob);
}


/* ===================================================
   GML-to-JS transpiler
   =================================================== */
function gmlToJs(code) {
  return code
    .replace(/\/\/\/.*/g, '//')
    .replace(/\bvar\b/g, 'let')
    .replace(/\bkeyboard_check\(vk_left\)/gi, 'leftHeld')
    .replace(/\bkeyboard_check\(vk_right\)/gi, 'rightHeld')
    .replace(/\bkeyboard_check\(vk_up\)/gi, 'upHeld')
    .replace(/\bkeyboard_check\(vk_down\)/gi, 'downHeld')
    .replace(/\bkeyboard_check_pressed\(vk_space\)/gi, 'spacePressed')
    .replace(/\bkeyboard_check\(ord\("(\w)"\)\)/g, function(_, k) { return k.toLowerCase() + 'Held'; })
    .replace(/\bplace_meeting\(([^,]+),\s*([^,]+),\s*\w+\)/g, 'placeMeeting($1,$2)')
    .replace(/\bclamp\(([^,]+),\s*([^,]+),\s*([^)]+)\)/g, 'Math.max($2, Math.min($3, $1))')
    .replace(/\babs\(/g, 'Math.abs(')
    .replace(/\bsign\(/g, 'Math.sign(')
    .replace(/\blerp\(([^,]+),\s*([^,]+),\s*([^)]+)\)/g, '($1+($2-$1)*$3)')
    .replace(/\broom_height\b/g, '400')
    .replace(/\broom_width\b/g, '800')
    .replace(/\bglobal\.(\w+)/g, '$1')
    .replace(/\binstance_destroy\(\)/g, '/*destroy*/')
    .replace(/\broom_goto_next\(\)/g, '/*next room*/')
    .replace(/\broom_goto\([^)]*\)/g, '/*goto room*/');
}

/* ===================================================
   IFRAME BUILDING BLOCKS (GML Platformer)
   =================================================== */

var CSS_GAME = '<style>body{margin:0;overflow:hidden;background:#1a1a2e}canvas{display:block}</style>';
var CANVAS_TAG = '<canvas id="game" width="800" height="400"></canvas>';
var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

var LEVEL = 'var walls=[{x:0,y:368,w:800,h:32},{x:0,y:0,w:800,h:16},{x:0,y:16,w:16,h:384},{x:784,y:16,w:16,h:384},' +
  '{x:120,y:300,w:120,h:16},{x:300,y:240,w:120,h:16},{x:500,y:280,w:140,h:16},{x:660,y:200,w:120,h:16},' +
  '{x:200,y:170,w:100,h:16}];' +
  'var coins=[{x:160,y:270,r:8},{x:340,y:210,r:8},{x:550,y:250,r:8},{x:700,y:170,r:8},{x:240,y:140,r:8}];' +
  'var spikes=[{x:420,y:352,w:40,h:16}];' +
  'var flag={x:730,y:168,w:16,h:32};';

var PLAYER_VARS = 'var px=60,py=340,pw=32,ph=48,hsp=0,vsp=0,moveSpeed=4,jumpForce=-11,grav=0.5,coyote=0,buffer=0,coinCount=0,spawnX=60,spawnY=340;';

var KEYS = 'var leftHeld=false,rightHeld=false,spacePressed=false,spaceJustPressed=false;' +
  'document.addEventListener("keydown",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=true;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=true;' +
    'if(e.code==="Space"){spacePressed=true;spaceJustPressed=true}' +
    'e.preventDefault()});' +
  'document.addEventListener("keyup",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=false;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=false;' +
    'if(e.code==="Space")spacePressed=false});';

var PLACE_MEETING = 'function placeMeeting(tx,ty){for(var i=0;i<walls.length;i++){var w=walls[i];if(tx+pw/2>w.x&&tx-pw/2<w.x+w.w&&ty+ph/2>w.y&&ty-ph/2<w.y+w.h)return true}return false}';

var PHYSICS_H = 'if(placeMeeting(px+hsp,py)){while(!placeMeeting(px+Math.sign(hsp),py))px+=Math.sign(hsp);hsp=0}px+=hsp;';
var PHYSICS_V = 'if(placeMeeting(px,py+vsp)){while(!placeMeeting(px,py+Math.sign(vsp)))py+=Math.sign(vsp);vsp=0}py+=vsp;';

var COIN_CHECK = 'for(var ci=coins.length-1;ci>=0;ci--){var c=coins[ci];if(Math.abs(px-c.x)<20&&Math.abs(py-c.y)<20){coins.splice(ci,1);coinCount++}}';
var SPIKE_CHECK = 'for(var si=0;si<spikes.length;si++){var s=spikes[si];if(px+pw/2>s.x&&px-pw/2<s.x+s.w&&py+ph/2>s.y&&py-ph/2<s.y+s.h){px=spawnX;py=spawnY;vsp=0}}';
var FLAG_CHECK = 'if(px+pw/2>flag.x&&px-pw/2<flag.x+flag.w&&py+ph/2>flag.y&&py-ph/2<flag.y+flag.h){ctx.fillStyle="#fff";ctx.font="bold 32px monospace";ctx.textAlign="center";ctx.fillText("LEVEL COMPLETE!",400,200);ctx.font="16px monospace";ctx.fillText("Coins: "+coinCount+"/"+5,400,240);return}';

var DRAW_BG = 'ctx.fillStyle="#1a1a2e";ctx.fillRect(0,0,800,400);';
var DRAW_WALLS = 'ctx.fillStyle="#22c55e";walls.forEach(function(w){ctx.fillRect(w.x,w.y,w.w,w.h)});';
var DRAW_COINS = 'ctx.fillStyle="#fbbf24";coins.forEach(function(c){ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,Math.PI*2);ctx.fill()});';
var DRAW_SPIKES = 'ctx.fillStyle="#ef4444";spikes.forEach(function(s){ctx.beginPath();for(var i=0;i<s.w;i+=10){ctx.moveTo(s.x+i,s.y+s.h);ctx.lineTo(s.x+i+5,s.y);ctx.lineTo(s.x+i+10,s.y+s.h)}ctx.fill()});';
var DRAW_FLAG = 'ctx.fillStyle="#60a5fa";ctx.fillRect(flag.x,flag.y,flag.w,flag.h);ctx.fillStyle="#fff";ctx.fillRect(flag.x,flag.y,12,8);';
var DRAW_PLAYER = 'ctx.fillStyle="#fb923c";ctx.fillRect(px-pw/2,py-ph/2,pw,ph);';
var DRAW_HUD = 'ctx.fillStyle="#fff";ctx.font="bold 16px monospace";ctx.textAlign="left";ctx.fillText("Coins: "+coinCount,20,36);';

function wrap(code) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '<\/head><body>' + CANVAS_TAG + '<script>' + code + '<\/script><\/body><\/html>';
}

/* ===================================================
   CW_CONFIG - GML Platformer steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-gml-platformer-canvas',
  downloadName: 'my-gml-platformer.html',
engineProject: { href: '/downloads/gml-platformer-workshop-reference.zip', label: 'Download the reference guide' },

  hints: [
    'Orange player and green platforms in a dark room',
    'The player walks left and right and slides flush against walls',
    'Jump with coyote time - even late jumps work!',
    'The camera smoothly follows the player through a wider level',
    'Gold coins to collect and red spikes to avoid',
    'Reach the blue flag to complete the level'
  ],

  templates: {
    1: function(u) {
      return wbWrap(
        
        SETUP + LEVEL + PLAYER_VARS + KEYS + PLACE_MEETING,
        gmlToJs(u),
        'function loop(){' +
        'hsp=0;vsp=0;' +
        DRAW_BG + DRAW_WALLS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    2: function(u) {
      return wbWrap(
        
        SETUP + LEVEL + PLAYER_VARS + KEYS + PLACE_MEETING,
        'window.cwStep=function(){' + gmlToJs(u) + '};',
        'function loop(){' +
        'hsp=(rightHeld?1:0)-(leftHeld?1:0);hsp*=moveSpeed;' +
        'vsp+=grav;' +
        'if(window.cwStep)cwStep();' +
        PHYSICS_H + PHYSICS_V +
        DRAW_BG + DRAW_WALLS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    3: function(u) {
      return wbWrap(
        
        SETUP + LEVEL + PLAYER_VARS + KEYS + PLACE_MEETING,
        'window.cwStep=function(){' + gmlToJs(u) + '};',
        'function loop(){' +
        'hsp=(rightHeld?1:0)-(leftHeld?1:0);hsp*=moveSpeed;' +
        'vsp+=grav;' +
        'var onGround=placeMeeting(px,py+1);' +
        'if(window.cwStep)cwStep();' +
        PHYSICS_H + PHYSICS_V +
        'spaceJustPressed=false;' +
        DRAW_BG + DRAW_WALLS + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    4: function(u) {
      return wbWrap(
        
        SETUP + LEVEL + PLAYER_VARS + KEYS + PLACE_MEETING +
        'var camX=0;',
        gmlToJs(u),
        'function loop(){' +
        'hsp=(rightHeld?1:0)-(leftHeld?1:0);hsp*=moveSpeed;' +
        'vsp+=grav;' +
        'var onGround=placeMeeting(px,py+1);' +
        'if(onGround)coyote=6;else coyote--;' +
        'if(spaceJustPressed)buffer=6;else buffer--;' +
        'if(buffer>0&&coyote>0){vsp=jumpForce;coyote=0;buffer=0}' +
        PHYSICS_H + PHYSICS_V +
        'spaceJustPressed=false;' +
        'var target=Math.max(0,Math.min(0,px-400));' +
        'camX+=(target-camX)*0.1;' +
        'ctx.save();ctx.translate(-camX,0);' +
        DRAW_BG + DRAW_WALLS + DRAW_PLAYER +
        'ctx.restore();' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    5: function(u) {
      return wbWrap(
        
        SETUP + LEVEL + PLAYER_VARS + KEYS + PLACE_MEETING,
        'window.cwStep=function(){' + gmlToJs(u) + '};',
        'function loop(){' +
        'hsp=(rightHeld?1:0)-(leftHeld?1:0);hsp*=moveSpeed;' +
        'vsp+=grav;' +
        'var onGround=placeMeeting(px,py+1);' +
        'if(onGround)coyote=6;else coyote--;' +
        'if(spaceJustPressed)buffer=6;else buffer--;' +
        'if(buffer>0&&coyote>0){vsp=jumpForce;coyote=0;buffer=0}' +
        PHYSICS_H + PHYSICS_V +
        'spaceJustPressed=false;' +
        'if(window.cwStep)cwStep();' +
        COIN_CHECK + SPIKE_CHECK +
        DRAW_BG + DRAW_WALLS + DRAW_COINS + DRAW_SPIKES + DRAW_PLAYER + DRAW_HUD +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    6: function(u) {
      return wbWrap(
        
        SETUP + LEVEL + PLAYER_VARS + KEYS + PLACE_MEETING +
        'var won=false;',
        'window.cwStep=function(){' + gmlToJs(u) + '};',
        'function loop(){' +
        'if(won){' + DRAW_BG + DRAW_WALLS + DRAW_COINS + DRAW_FLAG + DRAW_PLAYER + DRAW_HUD +
        'ctx.fillStyle="#fff";ctx.font="bold 32px monospace";ctx.textAlign="center";ctx.fillText("LEVEL COMPLETE!",400,180);ctx.font="16px monospace";ctx.fillText("Coins: "+coinCount+" / 5",400,220);' +
        'requestAnimationFrame(loop);return}' +
        'hsp=(rightHeld?1:0)-(leftHeld?1:0);hsp*=moveSpeed;' +
        'vsp+=grav;' +
        'var onGround=placeMeeting(px,py+1);' +
        'if(onGround)coyote=6;else coyote--;' +
        'if(spaceJustPressed)buffer=6;else buffer--;' +
        'if(buffer>0&&coyote>0){vsp=jumpForce;coyote=0;buffer=0}' +
        PHYSICS_H + PHYSICS_V +
        'spaceJustPressed=false;' +
        COIN_CHECK + SPIKE_CHECK +
        'if(window.cwStep)cwStep();' +
        'if(px+pw/2>flag.x&&px-pw/2<flag.x+flag.w&&py+ph/2>flag.y&&py-ph/2<flag.y+flag.h)won=true;' +
        DRAW_BG + DRAW_WALLS + DRAW_COINS + DRAW_SPIKES + DRAW_FLAG + DRAW_PLAYER + DRAW_HUD +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    }
  },

  steps: [
    {
      num: 1,
      title: 'Player, Wall & the Grid',
      goal: 'Create the player and wall objects, build a room with platforms, and set up movement variables.',
      checkpoint: 'A player stands on a platform in a room with walls. Movement variables are set.',
      engine: {
        name: 'GameMaker (GML)',
        file: 'README.txt',
        intro: 'The reference guide is in the download. Open it beside the engine and follow the step.',
        do: [
          'Download the reference guide and open README.txt.',
          'Find the section that does: Write the player Create event variables in GML.',
          'Open the downloaded event code and add the same GML to your object.',
          'Run the project and check: Set up the player and wall objects, lay out a room with platforms, and declare the movement variables.'
        ],
        check: 'Set up the player and wall objects, lay out a room with platforms, and declare the movement variables.'
      },
      points: [
        'Sprites: spr_player (32 by 48, orange) and spr_wall (32 by 32, green). Set the player origin to Middle Centre.',
        'Build a room with a dark background, a floor, and platforms made from obj_wall.',
        'In obj_player Create, set <code>move_speed, jump_force, grav, vsp, hsp</code> - these drive all movement.',
        'We use our own hsp/vsp instead of the built-in ones so we can check for walls before moving.'
      ],
      challenge: '🎯 Write the player Create event variables in GML:',
      starter: 'move_speed = ___;\njump_force  = -11;\ngrav        = ___;\nvsp = 0;\nhsp = 0;',
      solution: 'move_speed = 4;\njump_force  = -11;\ngrav        = 0.5;\nvsp = 0;\nhsp = 0;',
      checks: ['move_speed', 'jump_force', 'grav', 'vsp', 'hsp'],
      height: 140,
      fills: {
        text: 'Solid level pieces are instances of obj____. The sprite ___ is set to Middle Centre for simpler collision maths.',
        answers: ['wall', 'origin']
      },
      quiz: {
        question: 'Why use our OWN hsp/vsp instead of built-in hspeed/vspeed?',
        options: [
          'The built-ins are broken.',
          'We need to check for collisions before moving. Custom variables let us do that.',
          'They are faster to type.'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'place_meeting Movement',
      goal: 'Add collision-safe movement - the most famous 10 lines in GameMaker.',
      checkpoint: 'The player moves left and right without sinking into walls or platforms.',
      engine: {
        name: 'GameMaker (GML)',
        file: 'README.txt',
        intro: 'The reference guide is in the download. Open it beside the engine and follow the step.',
        do: [
          'Download the reference guide and open README.txt.',
          'Find the section that does: Write the horizontal collision block in GML.',
          'Open the downloaded event code and add the same GML to your object.',
          'Run the project and check: Add collision-safe movement  -  the most famous 10 lines in GameMaker.'
        ],
        check: 'Add collision-safe movement  -  the most famous 10 lines in GameMaker.'
      },
      points: [
        '<code>place_meeting(x, y, obj)</code> asks: "would I overlap that object at this position?" It checks before you move.',
        'Horizontal: work out hsp from input. If a wall is ahead, inch pixel-by-pixel then set speed to 0.',
        'Vertical: add gravity to vsp first, then use the same place_meeting pattern.',
        'This exact code is used in thousands of published games. Learn it by heart!'
      ],
      challenge: '🎯 Write the horizontal collision block in GML:',
      starter: 'if (place_meeting(x + hsp, y, obj_wall)) {\n    while (!place_meeting(x + ___(hsp), y, obj_wall))\n        x += sign(hsp);\n    hsp = ___;\n}\nx += hsp;',
      solution: 'if (place_meeting(x + hsp, y, obj_wall)) {\n    while (!place_meeting(x + sign(hsp), y, obj_wall))\n        x += sign(hsp);\n    hsp = 0;\n}\nx += hsp;',
      checks: ['place_meeting', 'sign', 'hsp'],
      height: 180,
      fills: {
        text: 'The while-loop inches toward the wall giving ___-perfect landing. The function ___ returns -1, 0 or 1 for the movement direction.',
        answers: ['pixel', 'sign']
      },
      quiz: {
        question: 'The while-loop that inches toward the wall gives you...',
        options: [
          'Slower movement.',
          'Pixel-perfect landing right against the wall - no gaps, no overlaps, at any speed.',
          'Wall destruction.'
        ],
        correct: 1
      }
    },
    {
      num: 3,
      title: 'Jumping & Coyote Time',
      goal: 'Add jumping with coyote time and jump buffering so jumps feel perfectly timed.',
      checkpoint: 'The player jumps on Space, with a small grace window after leaving a ledge.',
      engine: {
        name: 'GameMaker (GML)',
        file: 'README.txt',
        intro: 'The reference guide is in the download. Open it beside the engine and follow the step.',
        do: [
          'Download the reference guide and open README.txt.',
          'Find the section that does: Write the coyote time and jump logic in GML.',
          'Open the downloaded event code and add the same GML to your object.',
          'Run the project and check: Add jumping with coyote time and jump buffering - the pro-level polish that makes jumps feel psychic.'
        ],
        check: 'Add jumping with coyote time and jump buffering - the pro-level polish that makes jumps feel psychic.'
      },
      points: [
        'Ground check: <code>place_meeting(x, y + 1, obj_wall)</code> - is there floor one pixel below?',
        'Coyote time: set to 6 on the ground, count down in the air. You can still jump for 6 frames after leaving a ledge.',
        'Jump buffering: remember a Space press for 6 frames. Pressing just before you land still counts.',
        'Both timers together make jumps feel perfectly timed. Pro platformers use the same trick.'
      ],
      challenge: '🎯 Write the coyote time and jump logic in GML:',
      starter: 'var on_ground = place_meeting(x, y + 1, obj_wall);\nif (on_ground) coyote = ___; else coyote--;\n\nif (keyboard_check_pressed(vk_space)) buffer = ___; else buffer--;\n\nif (buffer > 0 && coyote > 0) {\n    vsp = ___;\n    coyote = 0;\n    buffer = 0;\n}',
      solution: 'var on_ground = place_meeting(x, y + 1, obj_wall);\nif (on_ground) coyote = 6; else coyote--;\n\nif (keyboard_check_pressed(vk_space)) buffer = 6; else buffer--;\n\nif (buffer > 0 && coyote > 0) {\n    vsp = jump_force;\n    coyote = 0;\n    buffer = 0;\n}',
      checks: ['place_meeting', 'coyote', 'buffer', 'jump_force'],
      height: 220,
      fills: {
        text: 'The grounded check looks one pixel ___ the player. Coyote time forgives ___ jumps; jump buffering forgives early ones.',
        answers: ['below', 'late']
      },
      quiz: {
        question: 'Jump buffering handles the case where the player presses jump...',
        options: [
          'Twice quickly.',
          'Slightly before landing. The press is saved and fires when you touch down instead of being lost.',
          'While paused.'
        ],
        correct: 1
      }
    },
    {
      num: 4,
      title: 'Camera & A Bigger World',
      goal: 'Make the room bigger and add a smooth camera that follows the player using lerp.',
      checkpoint: 'The room is wider than the screen, and the camera smoothly follows the player.',
      engine: {
        name: 'GameMaker (GML)',
        file: 'README.txt',
        intro: 'The reference guide is in the download. Open it beside the engine and follow the step.',
        do: [
          'Download the reference guide and open README.txt.',
          'Find the section that does: Write the smooth-follow camera in GML.',
          'Open the downloaded event code and add the same GML to your object.',
          'Run the project and check: Expand the room and add a smooth-follow camera using lerp.'
        ],
        check: 'Expand the room and add a smooth-follow camera using lerp.'
      },
      points: [
        'Resize the room to 2400x500 and add more platforms to fill the extra space.',
        'Turn on Viewport 0 in the Room editor with a camera size of 800x500.',
        '<code>lerp(a, b, 0.1)</code> moves a tenth of the way each frame. Smooth chase, no snapping.',
        'Clamp the target inside the room so the camera never shows empty space.'
      ],
      challenge: '🎯 Write the smooth-follow camera in GML:',
      starter: 'var cam = view_camera[0];\nvar cx = camera_get_view_x(cam);\nvar target = clamp(obj_player.x - ___, 0, room_width - 800);\ncamera_set_view_pos(cam, ___(cx, target, 0.1),\n    camera_get_view_y(cam));',
      solution: 'var cam = view_camera[0];\nvar cx = camera_get_view_x(cam);\nvar target = clamp(obj_player.x - 400, 0, room_width - 800);\ncamera_set_view_pos(cam, lerp(cx, target, 0.1),\n    camera_get_view_y(cam));',
      checks: ['clamp', 'lerp', 'camera'],
      height: 180,
      fills: {
        text: 'lerp moves a ___ of the remaining distance each frame. The camera target is clamped to keep it inside the ___.',
        answers: ['fraction', 'room']
      },
      quiz: {
        question: 'lerp(cx, target, 0.1) each frame produces...',
        options: [
          'Instant snapping.',
          'A smooth chase - fast when far away, gentle when close, like a real camera operator.',
          'A shaking camera.'
        ],
        correct: 1
      }
    },
    {
      num: 5,
      title: 'Coins, Spikes & Respawn',
      goal: 'Add coins to collect and spikes that send you back to a respawn point.',
      checkpoint: 'Coins disappear when collected. Touching a spike moves the player back to the start.',
      engine: {
        name: 'GameMaker (GML)',
        file: 'README.txt',
        intro: 'The reference guide is in the download. Open it beside the engine and follow the step.',
        do: [
          'Download the reference guide and open README.txt.',
          'Find the section that does: Write the coin and spike collision events in GML.',
          'Open the downloaded event code and add the same GML to your object.',
          'Run the project and check: Add collectable coins and deadly spikes with a respawn point.'
        ],
        check: 'Add collectable coins and deadly spikes with a respawn point.'
      },
      points: [
        'Coin collision: <code>instance_destroy()</code> removes the coin and <code>global.coins++</code> adds to the count.',
        'Spike collision: move the player back to the respawn point and set vsp to 0.',
        'Inside the spike collision, <code>other</code> is the player because the event belongs to the spike.',
        'What takes loops and lists in other engines is one event in GameMaker.'
      ],
      challenge: '🎯 Write the coin and spike collision events in GML:',
      starter: '/// obj_coin Collision with obj_player\nglobal.coins += 1;\n___();\n\n/// obj_spike Collision with obj_player\nother.x = global.rx;\nother.y = global.ry;\nother.___ = 0;',
      solution: '/// obj_coin Collision with obj_player\nglobal.coins += 1;\ninstance_destroy();\n\n/// obj_spike Collision with obj_player\nother.x = global.rx;\nother.y = global.ry;\nother.vsp = 0;',
      checks: ['instance_destroy', 'global', 'other'],
      height: 180,
      fills: {
        text: 'A pickup deletes itself with ___. Inside the spike collision event, ___ refers to the player who touched it.',
        answers: ['instance_destroy', 'other']
      },
      quiz: {
        question: 'In obj_spike\'s collision event, why is the player "other"?',
        options: [
          'Players are always other.',
          'The event belongs to the spike. Self is the spike, other is whoever touched it.',
          'A GML quirk.'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'The Goal & Multiple Rooms',
      goal: 'Add a goal flag that takes the player to the next level.',
      checkpoint: 'Touching the flag loads the next room. The last room shows a win screen.',
      engine: {
        name: 'GameMaker (GML)',
        file: 'README.txt',
        intro: 'The reference guide is in the download. Open it beside the engine and follow the step.',
        do: [
          'Download the reference guide and open README.txt.',
          'Find the section that does: Write the flag collision and room flow in GML.',
          'Open the downloaded event code and add the same GML to your object.',
          'Run the project and check: Add a goal flag that advances to the next room, completing the game loop.'
        ],
        check: 'Add a goal flag that advances to the next room, completing the game loop.'
      },
      points: [
        'Flag collision: <code>room_goto_next()</code> loads the next room. GameMaker rooms are your level system.',
        'Copy rm_level1 to make rm_level2. The order in the asset browser sets the level order.',
        'The last room is rm_win. Show victory text, coin count, and press R to restart with <code>room_goto(rm_level1)</code>.',
        'Set each room\'s respawn point in a Room Start event so the player starts in the right place.'
      ],
      challenge: '🎯 Write the flag collision and room flow in GML:',
      starter: '/// obj_flag Collision with obj_player\nif (room != room_last) {\n    ___();\n} else {\n    room_goto(___);\n}',
      solution: '/// obj_flag Collision with obj_player\nif (room != room_last) {\n    room_goto_next();\n} else {\n    room_goto(rm_win);\n}',
      checks: ['room_goto', 'room_last'],
      height: 160,
      fills: {
        text: 'Advancing a level is one call: ___. The room order in the asset ___ defines the level order.',
        answers: ['room_goto_next', 'browser']
      },
      quiz: {
        question: 'GameMaker rooms map naturally onto...',
        options: [
          'Save files.',
          'Levels and screens. The engine gives you a level system for free - other tools need custom load code.',
          'Sprites.'
        ],
        correct: 1
      }
    }
  ]
};
