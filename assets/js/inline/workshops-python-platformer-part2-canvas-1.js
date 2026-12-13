'use strict';

function wbWrap(presetup, blobSrc, afterBlob) {
  return cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob);
}


/* ===================================================
   Python-to-JS transpiler (light transform so Python
   syntax runs in the canvas iframe)
   =================================================== */
function pyToJs(code) {
  var pre = String(code)
    .replace(/\bdef\s+(\w+)\s*\(([^)]*)\)\s*:/g, 'func $1($2):')
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null')
    .replace(/\.append\s*\(/g, '.push(')
    .replace(/\blen\s*\(([^)]*)\)/g, '($1).length')
    .replace(/\brandom\.randint\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)/g, '(Math.floor(Math.random()*($2-$1+1))+$1)')
    .replace(/\bself\./g, 'this.')
    .replace(/([A-Za-z0-9_."'\[\]]+)\s+if\s+([^,\n]+?)\s+else\s+([-A-Za-z0-9_."'\[\]]+)/g, '$2 ? $1 : $3');
  pre = joinBrackets(pre);
  var out = window.CWTranspileGDScript ? window.CWTranspileGDScript(pre) : pre;
  return out.replace(/Math\.Math\./g, 'Math.');
}
function joinBrackets(s) {
  var out = '', depth = 0;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (ch === '[' || ch === '{' || ch === '(') depth++;
    else if (ch === ']' || ch === '}' || ch === ')') depth = Math.max(0, depth - 1);
    if (ch === '\n' && depth > 0) { out += ' '; continue; }
    out += ch;
  }
  return out;
}

/* ===================================================
   IFRAME BUILDING BLOCKS (Python Platformer Part 2)
   =================================================== */

var CSS_GAME = '<style>body{display:flex;flex-direction:column;align-items:center;background:#111827;margin:0;overflow:hidden}canvas{display:block;cursor:pointer}</style>';

var CANVAS_TAG = '<canvas id="game" width="600" height="400"></canvas>';

var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

/* --- Player from Part 1 --- */
var PLAYER_VARS = 'let px=60,py=300,pw=24,ph=32,vx=0,vy=0,onGround=false,jumpsLeft=2;';

var KEYS = 'let leftHeld=false,rightHeld=false,jumpPressed=false;' +
  'document.addEventListener("keydown",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=true;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=true;' +
    'if((e.code==="ArrowUp"||e.code==="Space"||e.code==="KeyW")&&!jumpPressed){jumpPressed=true;' +
      'if(jumpsLeft>0){vy=jumpsLeft===2?-10:-8;jumpsLeft--;onGround=false}}' +
    'e.preventDefault()});' +
  'document.addEventListener("keyup",function(e){' +
    'if(e.code==="ArrowLeft"||e.code==="KeyA")leftHeld=false;' +
    'if(e.code==="ArrowRight"||e.code==="KeyD")rightHeld=false;' +
    'if(e.code==="ArrowUp"||e.code==="Space"||e.code==="KeyW")jumpPressed=false});';

/* --- Platforms --- */
var PLATFORMS = 'var platforms=[{x:0,y:370,w:600,h:30},{x:120,y:290,w:100,h:14},{x:300,y:240,w:120,h:14},{x:480,y:310,w:100,h:14},{x:50,y:200,w:90,h:14},{x:220,y:150,w:100,h:14},{x:420,y:180,w:110,h:14}];';

var WIDE_PLATFORMS = 'var platforms=[{x:0,y:370,w:1800,h:30},{x:120,y:290,w:100,h:14},{x:300,y:240,w:120,h:14},{x:480,y:310,w:100,h:14},{x:50,y:200,w:90,h:14},{x:220,y:150,w:100,h:14},{x:420,y:180,w:110,h:14},{x:650,y:260,w:100,h:14},{x:820,y:200,w:120,h:14},{x:1000,y:280,w:100,h:14},{x:1150,y:220,w:110,h:14},{x:1350,y:300,w:100,h:14},{x:1500,y:240,w:120,h:14}];';

/* --- Moving platforms --- */
var MOVING_PLATS = 'var movingPlats=[{x:350,y:280,w:80,h:14,vx:0,vy:1,minY:220,maxY:320},{x:700,y:250,w:80,h:14,vx:1.5,vy:0,minX:650,maxX:820}];';

var MOVING_PLATS_WIDE = 'var movingPlats=[{x:350,y:280,w:80,h:14,vx:0,vy:1,minY:220,maxY:320},{x:700,y:250,w:80,h:14,vx:1.5,vy:0,minX:650,maxX:820},{x:1050,y:300,w:80,h:14,vx:0,vy:1.2,minY:230,maxY:340}];';

/* --- Player movement & physics --- */
var PLAYER_MOVE = 'vx=0;if(leftHeld)vx=-4;if(rightHeld)vx=4;px+=vx;vy+=0.45;py+=vy;';

var PLAYER_CLAMP = 'if(px<0)px=0;if(px+pw>600)px=600-pw;';

var PLAYER_CLAMP_WIDE = 'if(px<0)px=0;';

/* --- Platform collision --- */
var PLAT_COLLIDE = 'onGround=false;for(var i=0;i<platforms.length;i++){var p=platforms[i];' +
  'if(px+pw>p.x&&px<p.x+p.w&&py+ph>p.y&&py<p.y+p.h){' +
    'if(vy>0&&py+ph-vy<=p.y+4){py=p.y-ph;vy=0;onGround=true;jumpsLeft=2}' +
    'else if(vy<0&&py-vy>=p.y+p.h-4){py=p.y+p.h;vy=0}}}' +
  'if(py>420){py=300;px=60;vy=0;vx=0}';

var PLAT_COLLIDE_RESPAWN = 'onGround=false;for(var i=0;i<platforms.length;i++){var p=platforms[i];' +
  'if(px+pw>p.x&&px<p.x+p.w&&py+ph>p.y&&py<p.y+p.h){' +
    'if(vy>0&&py+ph-vy<=p.y+4){py=p.y-ph;vy=0;onGround=true;jumpsLeft=2}' +
    'else if(vy<0&&py-vy>=p.y+p.h-4){py=p.y+p.h;vy=0}}}' +
  'if(py>420)respawn();';

/* --- Enemy data --- */
var ENEMY_VARS = 'var enemies=[{x:300,y:346,w:24,h:24,vx:1.5,minX:260,maxX:420,alive:true},{x:480,y:286,w:24,h:24,vx:1,minX:460,maxX:560,alive:true}];';

var ENEMY_VARS_WIDE = 'var enemies=[{x:300,y:346,w:24,h:24,vx:1.5,minX:260,maxX:420,alive:true},{x:480,y:286,w:24,h:24,vx:1,minX:460,maxX:560,alive:true},{x:700,y:346,w:24,h:24,vx:1.2,minX:650,maxX:820,alive:true},{x:1050,y:346,w:24,h:24,vx:1.8,minX:1000,maxX:1200,alive:true}];';

/* --- Enemy patrol --- */
var ENEMY_PATROL = 'for(var i=0;i<enemies.length;i++){var en=enemies[i];if(!en.alive)continue;en.x+=en.vx;if(en.x<en.minX||en.x>en.maxX)en.vx=-en.vx}';

/* --- Stomp logic --- */
var STOMP_LOGIC = 'for(var i=0;i<enemies.length;i++){var en=enemies[i];if(!en.alive)continue;' +
  'if(px+pw>en.x&&px<en.x+en.w&&py+ph>en.y&&py<en.y+en.h){' +
    'if(vy>0&&py+ph-en.y<16){en.alive=false;vy=-8;score+=50}' +
    'else{respawn()}}}';

/* --- Score & lives --- */
var SCORE_VAR = 'let score=0;';

/* --- Respawn --- */
var RESPAWN_FN_SIMPLE = 'function respawn(){px=60;py=300;vx=0;vy=0}';

/* --- Camera --- */
var CAMERA_VARS = 'var camX=0;const LEVEL_W=1800;';

var CAMERA_UPDATE = 'camX=px-280;if(camX<0)camX=0;if(camX>LEVEL_W-600)camX=LEVEL_W-600;';

/* --- Spikes --- */
var SPIKE_DATA = 'var spikes=[{x:200,y:356,w:30,h:14},{x:550,y:356,w:40,h:14},{x:900,y:356,w:30,h:14},{x:1250,y:356,w:40,h:14}];';

/* --- Checkpoints --- */
var CHECKPOINT_DATA = 'var checkpoints=[{x:500,y:320,w:10,h:50,reached:false},{x:1100,y:320,w:10,h:50,reached:false}];';

/* ===================================================
   DRAWING HELPERS
   =================================================== */

var DRAW_BG = 'ctx.fillStyle="#111827";ctx.fillRect(0,0,600,400);';

var DRAW_PLATFORMS = 'ctx.fillStyle="#374151";for(var i=0;i<platforms.length;i++){var p=platforms[i];ctx.fillRect(p.x,p.y,p.w,p.h)}';

var DRAW_PLATFORMS_CAM = 'ctx.fillStyle="#374151";for(var i=0;i<platforms.length;i++){var p=platforms[i];ctx.fillRect(p.x-camX,p.y,p.w,p.h)}';

var DRAW_MOVING_PLATS = 'ctx.fillStyle="#6366f1";for(var i=0;i<movingPlats.length;i++){var mp=movingPlats[i];ctx.fillRect(mp.x,mp.y,mp.w,mp.h)}';

var DRAW_MOVING_PLATS_CAM = 'ctx.fillStyle="#6366f1";for(var i=0;i<movingPlats.length;i++){var mp=movingPlats[i];ctx.fillRect(mp.x-camX,mp.y,mp.w,mp.h)}';

var DRAW_PLAYER = 'ctx.fillStyle="#34d399";ctx.fillRect(px,py,pw,ph);';

var DRAW_PLAYER_CAM = 'ctx.fillStyle="#34d399";ctx.fillRect(px-camX,py,pw,ph);';

var DRAW_ENEMIES = 'ctx.fillStyle="#f87171";for(var i=0;i<enemies.length;i++){var en=enemies[i];if(en.alive)ctx.fillRect(en.x,en.y,en.w,en.h)}';

var DRAW_ENEMIES_CAM = 'ctx.fillStyle="#f87171";for(var i=0;i<enemies.length;i++){var en=enemies[i];if(en.alive)ctx.fillRect(en.x-camX,en.y,en.w,en.h)}';

var DRAW_SCORE = 'ctx.fillStyle="#fff";ctx.font="bold 16px monospace";ctx.textAlign="left";ctx.fillText("Score: "+score,10,24);';

var DRAW_SPIKES_CAM = 'ctx.fillStyle="#ff5470";for(var i=0;i<spikes.length;i++){var s=spikes[i];' +
  'ctx.beginPath();ctx.moveTo(s.x-camX,s.y+s.h);ctx.lineTo(s.x-camX+s.w/2,s.y);ctx.lineTo(s.x-camX+s.w,s.y+s.h);ctx.fill()}';

var DRAW_CHECKPOINTS_CAM = 'for(var i=0;i<checkpoints.length;i++){var cp=checkpoints[i];' +
  'ctx.fillStyle=cp.reached?"#4ade80":"#2dd4bf";' +
  'ctx.fillRect(cp.x-camX,cp.y,cp.w,cp.h);' +
  'ctx.fillRect(cp.x-camX-6,cp.y,22,12)}';

var DRAW_DOOR_CAM = 'ctx.fillStyle="#a78bfa";ctx.fillRect(door.x-camX,door.y,door.w,door.h);' +
  'ctx.fillStyle="#c4b5fd";ctx.fillRect(door.x-camX+4,door.y+4,16,20);';

var DRAW_HUD = 'ctx.fillStyle="#fff";ctx.font="bold 16px monospace";ctx.textAlign="left";' +
  'ctx.fillText("Score: "+score,10,24);ctx.fillText("Deaths: "+deaths,10,44);';

function wrap(code) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '<\/head><body>' + CANVAS_TAG + '<script>' + code + '<\/script><\/body><\/html>';
}

/* ===================================================
   CW_CONFIG - Python Platformer Part 2 steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-python-platformer2-canvas',
  downloadName: 'my-python-platformer-2.html',
engineProject: { href: '/downloads/python-platformer-part2-workshop-reference.zip', label: 'Download the reference project' },

  hints: [
    'A green player on platforms with a red patrolling enemy',
    'Stomp enemies from above to score points; touch their side and respawn',
    'The camera follows the player through the wider level',
    'Purple moving platforms carry the player along their path',
    'Red spike triangles kill on touch; teal flags save your respawn point',
    'Reach the purple door to beat each level and see YOU WIN'
  ],

  templates: {
    1: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + PLATFORMS + ENEMY_VARS + KEYS,
        pyToJs(u),
        'function loop(){' +
        PLAYER_MOVE + PLAYER_CLAMP + PLAT_COLLIDE +
        ENEMY_PATROL +
        DRAW_BG + DRAW_PLATFORMS + DRAW_ENEMIES + DRAW_PLAYER +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    2: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + PLATFORMS + ENEMY_VARS + SCORE_VAR + KEYS +
        RESPAWN_FN_SIMPLE,
        'window.cwStep=function(){' + pyToJs(u) + '};',
        'function loop(){' +
        PLAYER_MOVE + PLAYER_CLAMP + PLAT_COLLIDE +
        ENEMY_PATROL +
        'if(window.cwStep)cwStep();' +
        DRAW_BG + DRAW_PLATFORMS + DRAW_ENEMIES + DRAW_PLAYER + DRAW_SCORE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    3: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + WIDE_PLATFORMS + ENEMY_VARS_WIDE + SCORE_VAR + KEYS +
        RESPAWN_FN_SIMPLE +
        CAMERA_VARS,
        'window.cwStep=function(){' + pyToJs(u) + '};',
        'function loop(){' +
        PLAYER_MOVE + PLAYER_CLAMP_WIDE + PLAT_COLLIDE_RESPAWN +
        ENEMY_PATROL + STOMP_LOGIC +
        'if(window.cwStep)cwStep();' +
        DRAW_BG + DRAW_PLATFORMS_CAM + DRAW_ENEMIES_CAM + DRAW_PLAYER_CAM + DRAW_SCORE +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    4: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + WIDE_PLATFORMS + ENEMY_VARS_WIDE + SCORE_VAR + KEYS +
        MOVING_PLATS_WIDE +
        'let deaths=0;var respawnX=60,respawnY=300;function respawn(){px=respawnX;py=respawnY;vx=0;vy=0;deaths++}' +
        CAMERA_VARS,
        'window.cwStep=function(){' + pyToJs(u) + '};',
        'function loop(){' +
        PLAYER_MOVE + PLAYER_CLAMP_WIDE + PLAT_COLLIDE_RESPAWN +
        ENEMY_PATROL + STOMP_LOGIC +
        CAMERA_UPDATE +
        'if(window.cwStep)cwStep();' +
        'for(var i=0;i<movingPlats.length;i++){var mp=movingPlats[i];' +
          'if(px+pw>mp.x&&px<mp.x+mp.w&&py+ph>mp.y&&py<mp.y+mp.h&&vy>=0&&py+ph-vy<=mp.y+4){py=mp.y-ph;vy=0;onGround=true;jumpsLeft=2;px+=mp.vx;py+=mp.vy}}' +
        DRAW_BG + DRAW_PLATFORMS_CAM + DRAW_MOVING_PLATS_CAM + DRAW_ENEMIES_CAM + DRAW_PLAYER_CAM +
        DRAW_HUD +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    5: function(u) {
      return wbWrap(
        
        SETUP + PLAYER_VARS + WIDE_PLATFORMS + ENEMY_VARS_WIDE + SCORE_VAR + KEYS +
        MOVING_PLATS_WIDE +
        'let deaths=0;var respawnX=60,respawnY=300;function respawn(){px=respawnX;py=respawnY;vx=0;vy=0;deaths++}' +
        CAMERA_VARS + SPIKE_DATA + CHECKPOINT_DATA,
        'window.cwStep=function(){' + pyToJs(u) + '};',
        'function loop(){' +
        PLAYER_MOVE + PLAYER_CLAMP_WIDE + PLAT_COLLIDE_RESPAWN +
        ENEMY_PATROL + STOMP_LOGIC +
        'for(var i=0;i<movingPlats.length;i++){var mp=movingPlats[i];mp.x+=mp.vx;mp.y+=mp.vy;if(mp.vy!==0){if(mp.y<mp.minY||mp.y>mp.maxY)mp.vy=-mp.vy}if(mp.vx!==0){if(mp.x<mp.minX||mp.x>mp.maxX)mp.vx=-mp.vx}' +
          'if(px+pw>mp.x&&px<mp.x+mp.w&&py+ph>mp.y&&py<mp.y+mp.h&&vy>=0&&py+ph-vy<=mp.y+4){py=mp.y-ph;vy=0;onGround=true;jumpsLeft=2;px+=mp.vx;py+=mp.vy}}' +
        CAMERA_UPDATE +
        'if(window.cwStep)cwStep();' +
        DRAW_BG + DRAW_PLATFORMS_CAM + DRAW_MOVING_PLATS_CAM + DRAW_SPIKES_CAM + DRAW_CHECKPOINTS_CAM + DRAW_ENEMIES_CAM + DRAW_PLAYER_CAM +
        DRAW_HUD +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    6: function(u) {
      return wbWrap(
        
        SETUP + KEYS + SCORE_VAR +
        'let deaths=0,gameWon=false;' +
        'var levels=[' +
          '{platforms:[{x:0,y:370,w:1200,h:30},{x:120,y:290,w:100,h:14},{x:300,y:240,w:120,h:14},{x:480,y:310,w:100,h:14},{x:700,y:260,w:100,h:14},{x:900,y:220,w:100,h:14}],' +
          'enemies:[{x:300,y:346,w:24,h:24,vx:1.5,minX:260,maxX:420,alive:true},{x:700,y:346,w:24,h:24,vx:1.2,minX:650,maxX:820,alive:true}],' +
          'movingPlats:[{x:350,y:280,w:80,h:14,vx:0,vy:1,minY:220,maxY:320}],' +
          'spikes:[{x:200,y:356,w:30,h:14},{x:550,y:356,w:40,h:14}],' +
          'checkpoints:[{x:500,y:320,w:10,h:50,reached:false}],' +
          'door:{x:1080,y:320,w:24,h:50},width:1200},' +
          '{platforms:[{x:0,y:370,w:1600,h:30},{x:150,y:280,w:110,h:14},{x:350,y:220,w:120,h:14},{x:550,y:290,w:100,h:14},{x:750,y:230,w:110,h:14},{x:950,y:270,w:100,h:14},{x:1150,y:210,w:120,h:14},{x:1350,y:280,w:100,h:14}],' +
          'enemies:[{x:350,y:346,w:24,h:24,vx:1.8,minX:300,maxX:470,alive:true},{x:750,y:346,w:24,h:24,vx:2,minX:700,maxX:870,alive:true},{x:1150,y:346,w:24,h:24,vx:1.5,minX:1100,maxX:1280,alive:true}],' +
          'movingPlats:[{x:450,y:260,w:80,h:14,vx:0,vy:1.2,minY:200,maxY:310},{x:850,y:240,w:80,h:14,vx:1.5,vy:0,minX:800,maxX:960}],' +
          'spikes:[{x:250,y:356,w:30,h:14},{x:650,y:356,w:40,h:14},{x:1050,y:356,w:30,h:14}],' +
          'checkpoints:[{x:600,y:320,w:10,h:50,reached:false},{x:1000,y:320,w:10,h:50,reached:false}],' +
          'door:{x:1480,y:320,w:24,h:50},width:1600}' +
        '];' +
        'var currentLevel=0,platforms,enemies,movingPlats,spikes,checkpoints,door,LEVEL_W;' +
        'var px=60,py=300,pw=24,ph=32,vx=0,vy=0,onGround=false,jumpsLeft=2;' +
        'var camX=0,respawnX=60,respawnY=300;' +
        'function respawn(){px=respawnX;py=respawnY;vx=0;vy=0;deaths++}' +
        'function loadLevel(n){var L=levels[n];platforms=L.platforms;enemies=JSON.parse(JSON.stringify(L.enemies));movingPlats=JSON.parse(JSON.stringify(L.movingPlats));spikes=L.spikes;checkpoints=JSON.parse(JSON.stringify(L.checkpoints));door=L.door;LEVEL_W=L.width;px=60;py=300;respawnX=60;respawnY=300;vx=0;vy=0}' +
        'loadLevel(0);' +
        'document.addEventListener("keydown",function(e){if(e.code==="KeyR"&&gameWon){deaths=0;score=0;gameWon=false;currentLevel=0;loadLevel(0)}});',
        pyToJs(u),
        'function loop(){' +
        'if(!gameWon){' +
        'vx=0;if(leftHeld)vx=-4;if(rightHeld)vx=4;px+=vx;vy+=0.45;py+=vy;if(px<0)px=0;' +
        'onGround=false;for(var i=0;i<platforms.length;i++){var p=platforms[i];if(px+pw>p.x&&px<p.x+p.w&&py+ph>p.y&&py<p.y+p.h){if(vy>0&&py+ph-vy<=p.y+4){py=p.y-ph;vy=0;onGround=true;jumpsLeft=2}else if(vy<0&&py-vy>=p.y+p.h-4){py=p.y+p.h;vy=0}}}' +
        'if(py>420)respawn();' +
        'for(var i=0;i<enemies.length;i++){var en=enemies[i];if(!en.alive)continue;en.x+=en.vx;if(en.x<en.minX||en.x>en.maxX)en.vx=-en.vx;' +
          'if(px+pw>en.x&&px<en.x+en.w&&py+ph>en.y&&py<en.y+en.h){if(vy>0&&py+ph-en.y<16){en.alive=false;vy=-8;score+=50}else respawn()}}' +
        'for(var i=0;i<movingPlats.length;i++){var mp=movingPlats[i];mp.x+=mp.vx;mp.y+=mp.vy;if(mp.vy!==0){if(mp.y<mp.minY||mp.y>mp.maxY)mp.vy=-mp.vy}if(mp.vx!==0){if(mp.x<mp.minX||mp.x>mp.maxX)mp.vx=-mp.vx}' +
          'if(px+pw>mp.x&&px<mp.x+mp.w&&py+ph>mp.y&&py<mp.y+mp.h&&vy>=0&&py+ph-vy<=mp.y+4){py=mp.y-ph;vy=0;onGround=true;jumpsLeft=2;px+=mp.vx;py+=mp.vy}}' +
        'for(var i=0;i<spikes.length;i++){var s=spikes[i];if(px+pw>s.x&&px<s.x+s.w&&py+ph>s.y&&py<s.y+s.h)respawn()}' +
        'for(var i=0;i<checkpoints.length;i++){var cp=checkpoints[i];if(!cp.reached&&px+pw>cp.x&&px<cp.x+cp.w&&py+ph>cp.y&&py<cp.y+cp.h){cp.reached=true;respawnX=cp.x;respawnY=cp.y-ph}}' +
        'if(px+pw>door.x&&px<door.x+door.w&&py+ph>door.y&&py<door.y+door.h){if(currentLevel<levels.length-1){currentLevel++;loadLevel(currentLevel)}else{gameWon=true}}' +
        'camX=px-280;if(camX<0)camX=0;if(camX>LEVEL_W-600)camX=LEVEL_W-600;' +
        '}' +
        DRAW_BG +
        'ctx.fillStyle="#374151";for(var i=0;i<platforms.length;i++){var p=platforms[i];ctx.fillRect(p.x-camX,p.y,p.w,p.h)}' +
        'ctx.fillStyle="#6366f1";for(var i=0;i<movingPlats.length;i++){var mp=movingPlats[i];ctx.fillRect(mp.x-camX,mp.y,mp.w,mp.h)}' +
        'ctx.fillStyle="#ff5470";for(var i=0;i<spikes.length;i++){var s=spikes[i];ctx.beginPath();ctx.moveTo(s.x-camX,s.y+s.h);ctx.lineTo(s.x-camX+s.w/2,s.y);ctx.lineTo(s.x-camX+s.w,s.y+s.h);ctx.fill()}' +
        'for(var i=0;i<checkpoints.length;i++){var cp=checkpoints[i];ctx.fillStyle=cp.reached?"#4ade80":"#2dd4bf";ctx.fillRect(cp.x-camX,cp.y,cp.w,cp.h);ctx.fillRect(cp.x-camX-6,cp.y,22,12)}' +
        'ctx.fillStyle="#a78bfa";ctx.fillRect(door.x-camX,door.y,door.w,door.h);ctx.fillStyle="#c4b5fd";ctx.fillRect(door.x-camX+4,door.y+4,16,20);' +
        'ctx.fillStyle="#f87171";for(var i=0;i<enemies.length;i++){var en=enemies[i];if(en.alive)ctx.fillRect(en.x-camX,en.y,en.w,en.h)}' +
        'ctx.fillStyle="#34d399";ctx.fillRect(px-camX,py,pw,ph);' +
        'ctx.fillStyle="#fff";ctx.font="bold 16px monospace";ctx.textAlign="left";ctx.fillText("Score: "+score,10,24);ctx.fillText("Deaths: "+deaths,10,44);' +
        'ctx.fillText("Level: "+(currentLevel+1)+"/"+levels.length,10,64);' +
        'if(gameWon){ctx.fillStyle="rgba(17,24,39,0.85)";ctx.fillRect(0,0,600,400);' +
        'ctx.fillStyle="#34d399";ctx.font="bold 36px monospace";ctx.textAlign="center";ctx.fillText("YOU WIN!",300,160);' +
        'ctx.fillStyle="#fff";ctx.font="bold 20px monospace";' +
        'ctx.fillText("Score: "+score,300,210);ctx.fillText("Deaths: "+deaths,300,245);' +
        'ctx.font="16px monospace";ctx.fillText("Press R to play again",300,290)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    }
  },

  steps: [
    {
      num: 1,
      title: 'Patrolling Enemies',
      goal: 'Add enemies that walk back and forth between two patrol points.',
      checkpoint: 'Red enemies should pace back and forth between two patrol points.',
      engine: {
        name: 'Python 3',
        file: 'game.py',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open game.py in Python 3.',
          'Find the code that does: Write the enemy patrol logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Add enemies that walk back and forth between two patrol points.'
        ],
        check: 'Add enemies that walk back and forth between two patrol points.'
      },
      points: [
        'Each enemy is a red rectangle (24x24) with a velocity <code>vx</code> and patrol bounds <code>min_x</code>, <code>max_x</code>',
        'Each frame: <code>enemy.x += enemy.vx</code> moves the enemy sideways',
        'When the enemy reaches min_x or max_x, flip its direction: <code>enemy.vx = -enemy.vx</code>',
        'In Pygame you would store enemies in a list of dicts and loop through them each frame'
      ],
      challenge: '\uD83D\uDC0D Write the enemy patrol logic:',
      starter: '# Move each enemy and flip at patrol bounds\nfor en in enemies:\n    if not en.alive:\n        continue\n    en.x += en.___\n    if en.x < en.minX or en.x > en.___:\n        en.vx = ___',
      solution: '# Move each enemy and flip at patrol bounds\nfor en in enemies:\n    if not en.alive:\n        continue\n    en.x += en.vx\n    if en.x < en.minX or en.x > en.maxX:\n        en.vx = -en.vx',
      checks: ['vx', 'maxx', '-en.vx'],
      height: 180,
      fills: {
        text: 'The enemy moves by adding ___ each frame. When it reaches its patrol bounds it ___ direction by negating vx.',
        answers: ['vx', 'reverses']
      },
      quiz: {
        question: 'Why give each enemy its own minX and maxX instead of one shared patrol zone?',
        options: [
          'Shared bounds are harder to code',
          'Individual bounds let you place enemies on ledges, pits, or narrow platforms  -  each patrols its own territory',
          'Python lists only hold unique values'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'The Stomp',
      goal: 'Destroy enemies by landing on them from above. Touch the side and you respawn.',
      checkpoint: 'Land on an enemy from above and it should vanish. Touch its side and the player respawns.',
      engine: {
        name: 'Python 3',
        file: 'game.py',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open game.py in Python 3.',
          'Find the code that does: Write the stomp detection.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Destroy enemies by landing on them from above. Touch the side and you respawn.'
        ],
        check: 'Destroy enemies by landing on them from above. Touch the side and you respawn.'
      },
      points: [
        'For each living enemy that overlaps the player: check if the player is <strong>falling</strong> (vy > 0) and feet hit the enemy top',
        'Stomp: set <code>alive = False</code>, bounce player up (<code>vy = -8</code>), add 50 to score',
        'Side hit: call <code>respawn()</code> to reset the player position',
        'This is the same stomp mechanic from classic platformers  -  falling onto a top surface'
      ],
      challenge: '\uD83D\uDC0D Write the stomp detection:',
      starter: '# Check each living enemy\nfor en in enemies:\n    if not en.alive:\n        continue\n    # If overlapping and falling onto enemy top\n    if vy > 0 and py + ph - en.y < 16:\n        en.alive = ___\n        vy = ___\n        score += 50\n    else:\n        ___()',
      solution: '# Check each living enemy\nfor en in enemies:\n    if not en.alive:\n        continue\n    # If overlapping and falling onto enemy top\n    if vy > 0 and py + ph - en.y < 16:\n        en.alive = False\n        vy = -8\n        score += 50\n    else:\n        respawn()',
      checks: ['false', '-8', 'respawn'],
      height: 260,
      fills: {
        text: 'The stomp checks if the player is ___ and landing on the enemy top. The bounce sets vy to ___ so the player pops upward after the kill.',
        answers: ['falling', '-8']
      },
      quiz: {
        question: 'Why bounce the player upward after a stomp?',
        options: [
          'It looks cooler',
          'The bounce gives the player height to chain stomps or reach platforms  -  rewarding skilled play',
          'Without it the player clips through the enemy'
        ],
        correct: 1
      }
    },
    {
      num: 3,
      title: 'The Scrolling Camera',
      goal: 'Add a camera offset so the level can be wider than the screen.',
      checkpoint: 'The level should be wider than the screen, and the view should scroll to follow the player.',
      engine: {
        name: 'Python 3',
        file: 'game.py',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open game.py in Python 3.',
          'Find the code that does: Write the camera follow logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Add a camera offset so the level can be wider than the screen.'
        ],
        check: 'Add a camera offset so the level can be wider than the screen.'
      },
      points: [
        'Compute <code>camera_x = player_x - 280</code> to keep the player near the centre of the 600px view',
        'Clamp: <code>camera_x = max(0, min(LEVEL_W - 600, camera_x))</code> so it never shows past the level edges',
        'Every draw call subtracts camera_x from the x position  -  in Pygame you would use <code>screen.blit(sprite, (x - cam_x, y))</code>',
        'HUD text (score, deaths) does NOT subtract camera_x  -  it stays fixed on screen'
      ],
      challenge: '\uD83D\uDC0D Write the camera follow logic:',
      starter: '# Centre camera on the player\ncamX = px - ___\n\n# Clamp so camera stays within level bounds\ncamX = max(0, min(___ - 600, camX))',
      solution: '# Centre camera on the player\ncamX = px - 280\n\n# Clamp so camera stays within level bounds\ncamX = max(0, min(LEVEL_W - 600, camX))',
      checks: ['280', 'level_w', '600'],
      height: 150,
      fills: {
        text: 'The camera centres on the player with an offset of ___ pixels. Clamping prevents showing past the level ___.',
        answers: ['280', 'edges']
      },
      quiz: {
        question: 'Why subtract 280 instead of 300 to centre the player?',
        options: [
          '280 accounts for the player width (24px / 2 = 12, and 300 - 12 ~ 280)  -  centring the player sprite, not its left edge',
          '280 is a random choice',
          'The canvas is only 560 pixels wide'
        ],
        correct: 0
      }
    },
    {
      num: 4,
      title: 'Moving Platforms',
      goal: 'Add platforms that move vertically or horizontally, carrying the player with them.',
      checkpoint: 'Platforms should move up and down or side to side, carrying the player along.',
      engine: {
        name: 'Python 3',
        file: 'game.py',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open game.py in Python 3.',
          'Find the code that does: Write the moving platform logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Add platforms that move vertically or horizontally, carrying the player with them.'
        ],
        check: 'Add platforms that move vertically or horizontally, carrying the player with them.'
      },
      points: [
        'Each moving platform has position, velocity (<code>vx</code>, <code>vy</code>), and travel bounds',
        'Update: add velocity each frame, flip when reaching min/max  -  the same patrol pattern as enemies',
        'When the player stands on a moving platform, add the platform velocity to the player position',
        'This creates the illusion of riding  -  the player "sticks" to the platform surface'
      ],
      challenge: '\uD83D\uDC0D Write the moving platform logic:',
      starter: '# Update each moving platform\nfor mp in movingPlats:\n    mp.x += mp.vx\n    mp.y += mp.vy\n    # Flip vertical direction at bounds\n    if mp.vy != 0:\n        if mp.y < mp.minY or mp.y > mp.___:\n            mp.vy = ___\n    # Flip horizontal direction at bounds\n    if mp.vx != 0:\n        if mp.x < mp.minX or mp.x > mp.maxX:\n            mp.vx = -mp.vx',
      solution: '# Update each moving platform\nfor mp in movingPlats:\n    mp.x += mp.vx\n    mp.y += mp.vy\n    # Flip vertical direction at bounds\n    if mp.vy != 0:\n        if mp.y < mp.minY or mp.y > mp.maxY:\n            mp.vy = -mp.vy\n    # Flip horizontal direction at bounds\n    if mp.vx != 0:\n        if mp.x < mp.minX or mp.x > mp.maxX:\n            mp.vx = -mp.vx',
      checks: ['maxy', '-mp.vy', 'maxx'],
      height: 280,
      fills: {
        text: 'Moving platforms reuse the same ___ pattern as enemies. When the player stands on one, their position is adjusted by the platform ___.',
        answers: ['patrol', 'velocity']
      },
      quiz: {
        question: 'Why add the platform velocity to the player instead of just checking collision?',
        options: [
          'Collision alone positions the player on top but does not move them sideways or up  -  they slide off',
          'Adding velocity is faster',
          'Python requires it for list iteration'
        ],
        correct: 0
      }
    },
    {
      num: 5,
      title: 'Spikes & Checkpoints',
      goal: 'Add deadly spike hazards and checkpoint flags that update the respawn point.',
      checkpoint: 'Red spikes should line the floor. Touch them and the player respawns at the last checkpoint flag.',
      engine: {
        name: 'Python 3',
        file: 'game.py',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open game.py in Python 3.',
          'Find the code that does: Write the spike and checkpoint logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Add deadly spike hazards and checkpoint flags that update the respawn point.'
        ],
        check: 'Add deadly spike hazards and checkpoint flags that update the respawn point.'
      },
      points: [
        'Spikes: red triangles on the ground. Touching one calls <code>respawn()</code>  -  same function as enemy death',
        'Checkpoints: flag shapes. When the player touches one, update <code>respawn_x</code> and <code>respawn_y</code>',
        'One <code>respawn()</code> function used by spikes, enemies, AND pits  -  single source of truth',
        'Place checkpoints before hard sections so death feels fair, not punishing'
      ],
      challenge: '\uD83D\uDC0D Write the spike and checkpoint logic:',
      starter: '# Spikes kill on contact\nfor sp in spikes:\n    if px + pw > sp.x and px < sp.x + sp.w and py + ph > sp.y and py < sp.y + sp.h:\n        ___()\n\n# Checkpoints update the respawn point\nfor cp in checkpoints:\n    if not cp.reached and px + pw > cp.x and px < cp.x + cp.w and py + ph > cp.y and py < cp.y + cp.h:\n        cp.reached = ___\n        respawnX = cp.x\n        respawnY = cp.y - ___',
      solution: '# Spikes kill on contact\nfor sp in spikes:\n    if px + pw > sp.x and px < sp.x + sp.w and py + ph > sp.y and py < sp.y + sp.h:\n        respawn()\n\n# Checkpoints update the respawn point\nfor cp in checkpoints:\n    if not cp.reached and px + pw > cp.x and px < cp.x + cp.w and py + ph > cp.y and py < cp.y + cp.h:\n        cp.reached = True\n        respawnX = cp.x\n        respawnY = cp.y - ph',
      checks: ['respawn', 'true', 'ph'],
      height: 300,
      fills: {
        text: 'Every death path calls one ___ function. Checkpoints set respawnY to the flag top minus ___ so the player spawns standing on it.',
        answers: ['respawn', 'ph']
      },
      quiz: {
        question: 'Why use one shared respawn() function for all death types?',
        options: [
          'Python only allows one function per file',
          'One function means one place to edit  -  add a death sound, screen shake, or life counter in respawn() and every death gets it automatically',
          'Multiple functions use more memory'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Levels & The Finale',
      goal: 'Define multiple levels as data and transition between them. The final door shows YOU WIN.',
      checkpoint: 'Finish the last level and a YOU WIN screen should appear.',
      engine: {
        name: 'Python 3',
        file: 'game.py',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open game.py in Python 3.',
          'Find the code that does: Write the door check and level transition.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Define multiple levels as data and transition between them. The final door shows YOU WIN.'
        ],
        check: 'Define multiple levels as data and transition between them. The final door shows YOU WIN.'
      },
      points: [
        'Each level is a dict with platforms, enemies, moving platforms, spikes, checkpoints, a door, and a width',
        'A <code>load_level(n)</code> function copies the dict into the live game arrays and resets the player',
        'Reaching the door loads level n+1; reaching the door on the final level sets <code>game_won = True</code>',
        'New levels need zero new logic  -  eventually data can come from files or a level editor'
      ],
      challenge: '\uD83D\uDC0D Write the door check and level transition:',
      starter: '# Player reaches the door\nif px + pw > door.x and px < door.x + door.w and py + ph > door.y and py < door.y + door.h:\n    if currentLevel < len(levels) - 1:\n        currentLevel += ___\n        loadLevel(___)\n    else:\n        gameWon = ___',
      solution: '# Player reaches the door\nif px + pw > door.x and px < door.x + door.w and py + ph > door.y and py < door.y + door.h:\n    if currentLevel < len(levels) - 1:\n        currentLevel += 1\n        loadLevel(currentLevel)\n    else:\n        gameWon = True',
      checks: ['1', 'currentlevel', 'true'],
      height: 220,
      fills: {
        text: 'Separating level ___ from game logic means new levels need zero new code. The final level sets gameWon to ___ instead of loading another level.',
        answers: ['data', 'True']
      },
      quiz: {
        question: 'Why store levels as data instead of coding each one as its own function?',
        options: [
          'Functions cannot hold platform lists',
          'Data-driven levels let you add content without touching game logic  -  eventually load from JSON files or a level editor',
          'Python dicts are faster than functions'
        ],
        correct: 1
      }
    }
  ]
};
