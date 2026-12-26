(function(){
'use strict';
/* ============================ PIXEL FONT ============================
   A compact 5x7 bitmap font so the in-game HUD and title match the chunky
   green arcade type of the original. No external font needed. */
var FONT={
'A':['.###.','#...#','#...#','#####','#...#','#...#','#...#'],
'B':['####.','#...#','#...#','####.','#...#','#...#','####.'],
'C':['.###.','#...#','#....','#....','#....','#...#','.###.'],
'D':['####.','#...#','#...#','#...#','#...#','#...#','####.'],
'E':['#####','#....','#....','####.','#....','#....','#####'],
'F':['#####','#....','#....','####.','#....','#....','#....'],
'G':['.###.','#...#','#....','#.###','#...#','#...#','.###.'],
'H':['#...#','#...#','#...#','#####','#...#','#...#','#...#'],
'I':['#####','..#..','..#..','..#..','..#..','..#..','#####'],
'J':['..###','...#.','...#.','...#.','...#.','#..#.','.##..'],
'K':['#...#','#..#.','#.#..','##...','#.#..','#..#.','#...#'],
'L':['#....','#....','#....','#....','#....','#....','#####'],
'M':['#...#','##.##','#.#.#','#.#.#','#...#','#...#','#...#'],
'N':['#...#','##..#','##..#','#.#.#','#..##','#..##','#...#'],
'O':['.###.','#...#','#...#','#...#','#...#','#...#','.###.'],
'P':['####.','#...#','#...#','####.','#....','#....','#....'],
'Q':['.###.','#...#','#...#','#...#','#.#.#','#..#.','.##.#'],
'R':['####.','#...#','#...#','####.','#.#..','#..#.','#...#'],
'S':['.####','#....','#....','.###.','....#','....#','####.'],
'T':['#####','..#..','..#..','..#..','..#..','..#..','..#..'],
'U':['#...#','#...#','#...#','#...#','#...#','#...#','.###.'],
'V':['#...#','#...#','#...#','#...#','#...#','.#.#.','..#..'],
'W':['#...#','#...#','#...#','#.#.#','#.#.#','##.##','#...#'],
'X':['#...#','#...#','.#.#.','..#..','.#.#.','#...#','#...#'],
'Y':['#...#','#...#','.#.#.','..#..','..#..','..#..','..#..'],
'Z':['#####','....#','...#.','..#..','.#...','#....','#####'],
'0':['.###.','#...#','#..##','#.#.#','##..#','#...#','.###.'],
'1':['..#..','.##..','..#..','..#..','..#..','..#..','.###.'],
'2':['.###.','#...#','....#','...#.','..#..','.#...','#####'],
'3':['####.','....#','....#','.###.','....#','....#','####.'],
'4':['...#.','..##.','.#.#.','#..#.','#####','...#.','...#.'],
'5':['#####','#....','####.','....#','....#','#...#','.###.'],
'6':['..##.','.#...','#....','####.','#...#','#...#','.###.'],
'7':['#####','....#','...#.','..#..','.#...','.#...','.#...'],
'8':['.###.','#...#','#...#','.###.','#...#','#...#','.###.'],
'9':['.###.','#...#','#...#','.####','....#','...#.','.##..'],
' ' :['.....','.....','.....','.....','.....','.....','.....'],
'!':['..#..','..#..','..#..','..#..','..#..','.....','..#..'],
'.':['.....','.....','.....','.....','.....','.....','..#..'],
':':['.....','..#..','..#..','.....','..#..','..#..','.....'],
'-':['.....','.....','.....','#####','.....','.....','.....'],
'+':['.....','..#..','..#..','#####','..#..','..#..','.....'],
'/':['....#','...#.','...#.','..#..','.#...','.#...','#....'],
'?':['.###.','#...#','....#','...#.','..#..','.....','..#..'],
',' :['.....','.....','.....','.....','..#..','.#...','#....'],
'=' :['.....','.....','#####','.....','#####','.....','.....'],
'\u00b7':['.....','.....','.....','..#..','.....','.....','.....']
};
function ptext(c,str,x,y,s,fill,outline,align){
  str=String(str).toUpperCase();
  var gw=6*s, w=str.length*gw - s;
  if(align==='right')x-=w; else if(align==='center')x-=Math.round(w/2);
  var ox=0,oy=0,dx,dy;
  function blit(col,ox,oy){c.fillStyle=col;for(var i=0;i<str.length;i++){var g=FONT[str[i]]||FONT['?'];for(var r=0;r<7;r++){for(var q=0;q<5;q++){if(g[r][q]==='#')c.fillRect(x+i*gw+q*s+ox,y+r*s+oy,s,s);}}}}
  if(outline){for(dx=-1;dx<=1;dx++)for(dy=-1;dy<=1;dy++){if(dx||dy)blit(outline,dx*s,dy*s);}}
  blit(fill,0,0);
  return w;
}
/* ============================ SPRITES ============================
   String grids with a colour legend, pre-rendered to offscreen canvases at
   one pixel per cell, then drawn scaled with smoothing off. */
function build(rows,legend){
  var map={};if(Array.isArray(legend)){for(var i=0;i<legend.length;i++)map[legend[i][0]]=legend[i][1];}else map=legend;
  var h=rows.length,w=rows[0].length,cv=document.createElement('canvas');cv.width=w;cv.height=h;
  var x=cv.getContext('2d');
  for(var r=0;r<h;r++)for(var q=0;q<w;q++){var col=map[rows[r][q]];if(col){x.fillStyle=col;x.fillRect(q,r,1,1);}}
  return cv;
}
var SHIP_LEG=[['t','#2fa9c4'],['l','#66d9ee'],['d','#12606f'],['w','#ffffff'],['c','#bfeef7'],['o','#ff8c1a'],['y','#ffd166']];
var SHIP_ROWS=[
'....llll....',
'...lttttl...',
'..lttttttl..',
'..lttttttl..',
'.ltttwwtttl.',
'.lttwwwwttl.',
'.lttwccwttl.',
'.lttwccwttl.',
'.ltttwwtttl.',
'lttttttttttl',
'lttttttttttl',
'.dtttttttd..',
'....oooo....',
'.....yy.....'];
var UFO_ROWS=[
'...ggggg...',
'..ggGGGgg..',
'.ggGGwGGgg.',
'rggGwwwGggr',
'oggGwwwGggo',
'.ggGGwGGgg.',
'..ggGGGgg..',
'...ggggg...'];
var UFO_LEG=[['r','#8b1a1a'],['g','#3fae3f'],['G','#7fe07f'],['w','#ffffff'],['o','#ff8c1a']];
var DART_ROWS=[
'....o....','...oyo...','..oyyyo..','.oyyyyyo.','oyyywyyyo','.oyyyyyo.','..oyyyo..','.bo.o.ob.','b...o...b'];
var DART_LEG=[['o','#ff9f2e'],['y','#ffd166'],['w','#ffffff'],['b','#a55a1e']];
var PURP_ROWS=['...ppp...','..pPPPp..','.pPPwPPp.','pPPPwPPPp','pPPPPPPPp','.pPPPPPp.','..ppppp..','...ppp...','....p....'];
var PURP_LEG=[['p','#c02ac0'],['P','#e96fe9'],['w','#ffffff']];
var STAR_ROWS=['.....b.....','....bBb....','...bbBbb...','..bbBwBbb..','.bbBBwBBbb.','bbBBBwBBBbb','.bbBBwBBbb.','..bbBwBbb..','...bbBbb...','....bBb....','.....b.....'];
var STAR_LEG=[['b','#1a3aa0'],['B','#4a8aff'],['w','#ffffff']];
var ORB_ROWS=['..bbbbb..','.bBBBBBb.','bBBwwwBBb','bBwwwwwBb','bBwwwwwBb','bBBwwwBBb','.bBBBBBb.','..bbbbb..'];
var ORB_LEG=[['b','#1c4fb0'],['B','#4a8aff'],['w','#ffffff']];
var PLUS_ROWS=['...ggg...','...gGg...','...gGg...','ggggggggg','gggGGGggg','ggggggggg','...gGg...','...gGg...','...ggg...'];
var PLUS_LEG=[['g','#2fbf2f'],['G','#a6ffa6']];
var BOSS_ROWS=[
'......dddddddd......','....ddrrrrrrrrd.....','...drrrrrrrrrrrd....','..drrrrRRRRrrrrd....','.drrrrRRwwRRrrrrd...','.drrrrRwwwwRrrrrd...','drrrrrRRwwRRrrrrrd..','drrrrrrrrrrrrrrrrd..','drrRRrrrrrrrrRRrrd..','drrRddrrrrrrddRrrd..','drrRddrrrrrrddRrrd..','.drrrrrrrrrrrrrrd...','..drrRRrrrrRRrrd....','...drrrrrrrrrrd.....','....ddrrrrrrdd......','......dddddd........'];
var BOSS_LEG=[['d','#3a0808'],['r','#a01818'],['R','#e04040'],['w','#ffffff'],['o','#ff8c1a']];
/* A970 new enemy types: a homing diver, a turret gunner and a splitter tank. */
var DIVER_ROWS=['....o....','...oRo...','..oRRRo..','.oRwwwRo.','oRRwwwRRo','..oR.Ro..','...o.o...'];
var DIVER_LEG=[['o','#a03010'],['R','#ff5030'],['w','#ffd166']];
var GUNNER_ROWS=['..g...g..','.gGg.gGg.','gGGGGGGGg','gGwGGGwGg','gGGGwGGGg','.gGGGGGg.','..gG.Gg..'];
var GUNNER_LEG=[['g','#1e6b4a'],['G','#4fd6a0'],['w','#ffffff']];
var SPLIT_ROWS=['..ssssss..','.sSSSSSSs.','sSSwwwwSSs','sSwWWWWwSs','sSwWWWWwSs','sSSwwwwSSs','.sSSSSSSs.','..ssssss..'];
var SPLIT_LEG=[['s','#3a3a4a'],['S','#7a7a90'],['w','#cfe0ff'],['W','#ff9ec0']];
/* A1629 a bomber that drifts down and drops drifting mines. */
var BOMBER_ROWS=['..ooooo..','.oBBBBBo.','oBBBBBBBo','oBBOOOBBo','oBBBBBBBo','.bBBBBBb.','..o...o..'];
var BOMBER_LEG=[['o','#5a3208'],['B','#c88a2a'],['O','#ffd166'],['b','#ff8c1a']];
/* New enemies: raider (fast zigzagger, stage 3+) and cruiser (heavy tank, stage 8+). */
var RAIDER_ROWS=['....r....','..rrRrr..','..rRRRr..','rrrRwRrrr','..rRRRr..','...r.r...'];
var RAIDER_LEG=[['r','#cc2233'],['R','#ff4455'],['w','#ffffff']];
var CRUISER_ROWS=['..cccccc..','cCCCCCCCCc','cCCwwwwCCc','cCwCCCCwCc','cCwCCCCwCc','cCCwwwwCCc','cCCCCCCCCc','..cccccc..'];
var CRUISER_LEG=[['c','#1a3a60'],['C','#2a6aaa'],['w','#88bbdd']];
/* Update: shielder carries a front plate that soaks the first two hits. */
var SHIELDER_ROWS=['..ssssss..','.sSSSSSSs.','sSSwwwwSSs','sSwWWWWwSs','sSwWccWwSs','sSSwwwwSSs','.sSSSSSSs.','..ssssss..'];
var SHIELDER_LEG=[['s','#123a4a'],['S','#2a7a9a'],['w','#bfeef7'],['W','#4cc9f0'],['c','#0a2030']];
/* A970 extra bosses: a purple spinner and a green hive. */
var BOSS2_ROWS=['.....dd.....','...ddppdd...','..dppPPPPpd..','.dpPPwwwwPPpd.','dpPPwwwwwwPPpd','dppPwwwwwwPppd','dppPwwwwwwPppd','.dpPPwwwwPPpd.','..dppPPPPpd..','...ddppdd...','.....dd.....'];
var BOSS2_LEG=[['d','#3a0850'],['p','#7a2ac0'],['P','#c060ff'],['w','#ffffff']];
var BOSS3_ROWS=['...gggggg...','..gGGGGGGg..','.gGGwwwwGGg.','gGGwGGGGwGGg','gGwGGGGGGwGg','gGwGGGGGGwGg','gGGwGGGGwGGg','.gGGwwwwGGg.','..gGGGGGGg..','...gggggg...'];
var BOSS3_LEG=[['g','#124a1e'],['G','#3fae3f'],['w','#a6ffa6']];
/* Boss 4: Solar Striker - gold pinwheel that fires a faster 4-way sweep. */
var BOSS4_ROWS=['.....ssss.....','...ssSSSSss...','..sSSSwwwSSs..','..sSSwwwwwSSs.','.sSSwSSSSSswSS','sSSwSSwwSSswSSs','sSSwSSwwSSswSSs','.sSSwSSSSSswSS','..sSSwwwwwSSs.','..sSSSwwwSSs..','...ssSSSSss...','.....ssss.....'];
var BOSS4_LEG=[['s','#4a2c00'],['S','#e09000'],['w','#fff088']];
/* Update: Ion Serpent boss, a coiled electric worm with a sweeping volley. */
var BOSS5_ROWS=['..iiiiii..','.iIIIIIIi.','iIIwwwwIIi','iIwWccWwIi','iIIwwwwIIi','.iIIIIIIi.','..iiiiii..','.iIIIIIIi.','iIIwwwwIIi','iIwWccWwIi','iIIwwwwIIi','.iIIIIIIi.','..iiiiii..'];
var BOSS5_LEG=[['i','#0a2a3a'],['I','#2a9ac0'],['w','#bfefff'],['W','#7ef0ff'],['c','#ffffff']];
/* Boss 6: Void Prism - a crystal hex that fires rotating shards plus a tracking
   crystal every third volley. First appearance stage 10 (see spawnBoss type
   selector). Phase 2 fires more shards per volley. */
var BOSS6_ROWS=['....dppd....','...dpPPpd...','..dpPPPPpd..','.dpPwwwwPpd.','dpPwccccwPpd','dpPwcCCCcwPd','dpPwcCCCcwPd','dpPwccccwPpd','.dpPwwwwPpd.','..dpPPPPpd..','...dpPPpd...','....dppd....'];
var BOSS6_LEG=[['d','#1a0540'],['p','#4a1a80'],['P','#8a42ff'],['w','#d0a0ff'],['c','#4ad5ff'],['C','#b0f5ff']];
/* A3363 harder pass: a quick weaving drone, a fast kamikaze charger and a
   tanky hovering sentinel that fires a spread. */
var WEAVER_ROWS=['..p...p..','.pPp.pPp.','pPPp.pPPp','pPPPwPPPp','.pPPPPPp.','..pPPPp..','...pPp...','....p....'];
var WEAVER_LEG=[['p','#7a1450'],['P','#e040a0'],['w','#ffd6f0']];
var CHARGER_ROWS=['....y....','...yYy...','..yYYYy..','.yYRRRYy.','yYRRwRRYy','.yY.R.Yy.','..y...y..','...y.y...'];
var CHARGER_LEG=[['y','#c85a08'],['Y','#ff8c1a'],['R','#a03010'],['w','#fff6d6']];
var SENTINEL_ROWS=['..ttttt..','.tTTTTTt.','tTTwwwTTt','tTwRTRwTt','tTwRTRwTt','tTTwwwTTt','.tTTTTTt.','..t.t.t..'];
var SENTINEL_LEG=[['t','#08303a'],['T','#1f8fa0'],['w','#bfefff'],['R','#ff6b6b']];
/* A3363 mini-boss: a wide crimson guard that holds the wave before the boss. */
var MINI_ROWS=['..m.....m..','..mm...mm..','.mMMMmMMMm.','mMMwwMwwMMm','mMwWMMMWwMm','mMMwwMwwMMm','.mMMMmMMMm.','..mm...mm..','...m...m...'];
var MINI_LEG=[['m','#4a0a10'],['M','#b02030'],['w','#ffd166'],['W','#ffffff']];
var HULLS=[
 {name:'Starter',t:'#2fa9c4',l:'#66d9ee',d:'#12606f',cost:0,perk:'Balanced all-rounder',bonus:{}},
 {name:'Crimson',t:'#d8388a',l:'#ff8ac4',d:'#7a1444',cost:900,perk:'+0.8 engine speed',bonus:{speed:0.8}},
 {name:'Verdant',t:'#4fc74f',l:'#a6f0a6',d:'#1e6b1e',cost:1600,perk:'+1 starting health',bonus:{health:1}},
 {name:'Royal',t:'#7a5cff',l:'#b3a0ff',d:'#3a2a99',cost:2600,perk:'+1 blaster damage',bonus:{damage:1}},
 {name:'Solaris',t:'#e0a020',l:'#ffd777',d:'#8a5a00',cost:4200,perk:'+1 extra cannon',bonus:{shots:1}},
 {name:'Voidcraft',t:'#2a0a6a',l:'#7744cc',d:'#0a0428',cost:6500,perk:'+2 blaster damage',bonus:{damage:2}},
 {name:'Phoenix',t:'#cc3300',l:'#ff8833',d:'#661100',cost:9500,perk:'Revive once per run at 1 HP',bonus:{revive:1}},
 {name:'Nebula',t:'#1a4a6a',l:'#44aacc',d:'#0a1e44',cost:14000,perk:'+2 extra cannons',bonus:{shots:2}},
 {name:'Specter',t:'#4a4a66',l:'#9a9ac0',d:'#20203a',cost:18000,perk:'+1 shot pierce',bonus:{pierce:1}},
 /* Aurora Prime: late-game crit hull for players chasing high-stage scores.
    Hull crit stacks with the roguelike Overcharge crit upgrade and the Railgun
    evolution, so it shines when combined with either but is not strictly
    required to beat the Classic run. */
 {name:'Aurora',t:'#ff4fb3',l:'#ffb3dd',d:'#7a1f58',cost:25000,perk:'+20% crit chance (2x hit damage)',bonus:{crit:0.2}}];
function shipSprite(h){
  var leg=SHIP_LEG.map(function(p){return p;});
  var l=[];for(var i=0;i<SHIP_LEG.length;i++){l.push([SHIP_LEG[i][0],SHIP_LEG[i][1]]);}
  l[0][1]=h.t;l[1][1]=h.l;l[2][1]=h.d;
  return build(SHIP_ROWS,l);
}
var SPR={ufo:build(UFO_ROWS,UFO_LEG),dart:build(DART_ROWS,DART_LEG),purp:build(PURP_ROWS,PURP_LEG),star:build(STAR_ROWS,STAR_LEG),orb:build(ORB_ROWS,ORB_LEG),plus:build(PLUS_ROWS,PLUS_LEG),boss:build(BOSS_ROWS,BOSS_LEG),diver:build(DIVER_ROWS,DIVER_LEG),gunner:build(GUNNER_ROWS,GUNNER_LEG),splitter:build(SPLIT_ROWS,SPLIT_LEG),bomber:build(BOMBER_ROWS,BOMBER_LEG),boss2:build(BOSS2_ROWS,BOSS2_LEG),boss3:build(BOSS3_ROWS,BOSS3_LEG),raider:build(RAIDER_ROWS,RAIDER_LEG),cruiser:build(CRUISER_ROWS,CRUISER_LEG),boss4:build(BOSS4_ROWS,BOSS4_LEG),shielder:build(SHIELDER_ROWS,SHIELDER_LEG),boss5:build(BOSS5_ROWS,BOSS5_LEG),boss6:build(BOSS6_ROWS,BOSS6_LEG),weaver:build(WEAVER_ROWS,WEAVER_LEG),charger:build(CHARGER_ROWS,CHARGER_LEG),sentinel:build(SENTINEL_ROWS,SENTINEL_LEG),miniboss:build(MINI_ROWS,MINI_LEG)};
var BOSS_SPR=[SPR.boss,SPR.boss2,SPR.boss3,SPR.boss4,SPR.boss5,SPR.boss6];
var BOSS_NAME=['GATE WARDEN','NOVA SPINNER','SWARM HIVE','SOLAR STRIKER','ION SERPENT','VOID PRISM'];
var SHIPS=HULLS.map(shipSprite);
/* ============================ SAVE / META ============================ */
var KEY='jvds-nova-siege-v1';
var MODES={classic:{name:'Classic'},daily:{name:'Daily Challenge'},bossrush:{name:'Boss Rush'},zen:{name:'Zen Practice'}};
var MODE_IDS=['classic','daily','bossrush','zen'];
var DIFFS={assist:{name:'Assist',spd:0.78,fire:1.34,hp:2,ehp:-1,bspd:0.78,shield:1},cadet:{name:'Cadet',spd:0.9,fire:1.06,hp:0,ehp:0,bspd:0.9},pilot:{name:'Pilot',spd:1.06,fire:0.88,hp:0,ehp:0,bspd:1.06},ace:{name:'Ace',spd:1.2,fire:0.76,hp:0,ehp:1,bspd:1.18}};
var DIFF_IDS=['assist','cadet','pilot','ace'];
function fresh(){return{credits:0,hull:0,up:{damage:0,rate:0,multishot:0,speed:0,shield:0,magnet:0,life:0},quests:{kills:0,bosses:0,waves:0,best:0,runs:0,powerups:0,bestCombo:0,bestStage:0},completed:{},hulls:[0],tutDone:false,cb:prefersContrast(),mode:'classic',diff:'assist',mute:false,showTut:true,firstShopDone:false,shake:true,contrast:false,oneHand:false,dailyBest:0,dailyDate:'',leaderboard:[],prestige:0};}
/* Prestige layer: at PRESTIGE_THRESHOLD credits the player can trade in
   their total credits for a permanent +5% credit-earn bonus per prestige
   level. Credits reset but all unlocked hulls stay. Multiplier applies to
   every credit source (kills, waves, bosses, drops, ad 2x). */
var PRESTIGE_THRESHOLD=50000;
function prestigeMult(){return 1+(meta.prestige||0)*0.05;}
function loadMeta(){
 try{
  var s=JSON.parse(localStorage.getItem(KEY));if(!s||typeof s!=='object')return fresh();
  var f=fresh(),k;
  for(k in f){if(s[k]===undefined)s[k]=f[k];}
  s.up=Object.assign({},f.up,s.up||{});
  s.quests=Object.assign({},f.quests,s.quests||{});
  s.completed=Object.assign({},s.completed||{});
  s.hulls=Array.isArray(s.hulls)&&s.hulls.length?s.hulls.slice():[0];
  s.hull=Math.max(0,Math.min(HULLS.length-1,(s.hull|0)||0));
  if(s.hulls.indexOf(0)<0)s.hulls.push(0);
  if(s.hulls.indexOf(s.hull)<0)s.hulls.push(s.hull);
  if(!Array.isArray(s.leaderboard))s.leaderboard=[];
  if(MODE_IDS.indexOf(s.mode)<0)s.mode='classic';
  if(DIFF_IDS.indexOf(s.diff)<0)s.diff='pilot';
  if(typeof s.mute!=='boolean')s.mute=false;
  if(typeof s.showTut!=='boolean')s.showTut=!s.tutDone;
  if(typeof s.dailyBest!=='number')s.dailyBest=0;
  if(typeof s.dailyDate!=='string')s.dailyDate='';
  if(typeof s.prestige!=='number'||s.prestige<0)s.prestige=0;
  return s;
 }catch(e){return fresh()}
}
function saveMeta(){try{localStorage.setItem(KEY,JSON.stringify(meta))}catch(e){}}
var meta=loadMeta();
try{document.documentElement.classList.toggle('hc',!!meta.contrast);}catch(e){}
/* Update: a seeded RNG makes the Daily Challenge reproducible. Nothing uses it
   unless a seed is set, so Classic stays fully random. */
var _seed=null,_rand=null;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function rng(){return _rand?_rand():Math.random();}
function setSeed(n){if(n==null||!isFinite(n)){_seed=null;_rand=null;}else{_seed=n>>>0;_rand=mulberry32(_seed);}}
function diffCfg(){return DIFFS[meta.diff]||DIFFS.pilot;}
function todaySeed(){var d=new Date();return (d.getUTCFullYear()*10000+(d.getUTCMonth()+1)*100+d.getUTCDate())>>>0;}
function todayKey(){var d=new Date();return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');}
var UPGRADES=[
 {id:'damage',name:'Blaster Damage',max:5,base:120,info:'+1 damage per shot per level.',cost:function(l){return this.base+Math.round(this.base*0.8*l)}},
 {id:'rate',name:'Fire Rate',max:5,base:130,info:'Shots come out faster.',cost:function(l){return this.base+Math.round(this.base*0.85*l)}},
 {id:'multishot',name:'Extra Cannons',max:4,base:220,info:'Add a side cannon per level.',cost:function(l){return this.base+Math.round(this.base*1.0*l)}},
 {id:'speed',name:'Engine Speed',max:4,base:110,info:'Fly and dodge quicker.',cost:function(l){return this.base+Math.round(this.base*0.7*l)}},
 {id:'shield',name:'Shield Plating',max:4,base:160,info:'Start each life with a shield.',cost:function(l){return this.base+Math.round(this.base*0.9*l)}},
 {id:'magnet',name:'Credit Magnet',max:3,base:150,info:'Pull drops toward you.',cost:function(l){return this.base+Math.round(this.base*0.9*l)}},
  {id:'life',name:'Extra Health',max:3,base:280,info:'Begin with one more health.',cost:function(l){return this.base+Math.round(this.base*1.1*l)}}];
/* A987 roguelike: run-only upgrades. These are drafted mid-run (never bought
   with permanent credits) and reset every launch, so each run builds a
   different ship. `rarity` weights how often a card is offered. */
var RUN_UPGRADES=[
 {id:'damage',name:'Overcharge',desc:'+1 blaster damage',rarity:'common',max:8},
 {id:'rate',name:'Rapid Fire',desc:'Shots fire faster',rarity:'common',max:6},
 {id:'multishot',name:'Wing Cannons',desc:'+1 cannon per volley',rarity:'rare',max:5},
 {id:'speed',name:'Thrusters',desc:'Fly and dodge quicker',rarity:'common',max:5},
 {id:'shield',name:'Aegis Cell',desc:'+1 shield charge (absorbs a hit)',rarity:'rare',max:4},
 {id:'magnet',name:'Tractor Beam',desc:'Pull drops toward you',rarity:'common',max:3},
 {id:'life',name:'Hull Patch',desc:'+1 health now',rarity:'rare',max:4},
 {id:'pierce',name:'Photon Lance',desc:'Shots pierce +1 enemy',rarity:'epic',max:3},
 {id:'crit',name:'Targeting Chip',desc:'+15% chance to crit for x2',rarity:'rare',max:4},
 {id:'homing',name:'Seeker Rounds',desc:'Shots curve toward enemies',rarity:'epic',max:2},
 {id:'drone',name:'Wingman Drone',desc:'An orbiting drone fires for you',rarity:'epic',max:3},
 {id:'explosive',name:'Explosive Rounds',desc:'Kills blast nearby enemies',rarity:'rare',max:3},
 {id:'vampire',name:'Leech Core',desc:'Kills can repair your hull',rarity:'rare',max:3},
 {id:'luck',name:'Salvage Scanner',desc:'Enemies drop pickups more often',rarity:'common',max:3}];
/* A987 station shop: spend credits earned THIS run for instant upgrades. */
var SHOP_POOL=[
 {id:'heal',name:'Repair Kit',desc:'+1 health now',cost:35},
 {id:'shield',name:'Shield Cell',desc:'+1 shield charge',cost:60},
 {id:'damage',name:'Weapon Core',desc:'+1 blaster damage',cost:70},
 {id:'rate',name:'Coolant Coil',desc:'Shots fire faster',cost:70},
 {id:'multishot',name:'Wing Mount',desc:'+1 cannon per volley',cost:120},
 {id:'life',name:'Hull Plating',desc:'+1 health now',cost:95},
 {id:'magnet',name:'Tractor Coil',desc:'+1 credit magnet',cost:45},
 {id:'pierce',name:'Lance Rounds',desc:'Shots pierce +1 enemy',cost:130},
 {id:'crit',name:'Targeting Suite',desc:'+15% crit chance',cost:85},
 {id:'drone',name:'Drone Bay',desc:'+1 orbiting wingman',cost:140},
 {id:'explosive',name:'Blast Rounds',desc:'Kills blast nearby enemies',cost:100},
 {id:'vampire',name:'Leech Core',desc:'Kills can repair your hull',cost:90},
 {id:'luck',name:'Salvage Scanner',desc:'Enemies drop pickups more often',cost:55},
 {id:'reload',name:'Power Reload',desc:'Reactivate your last collected power',cost:55}];
var QUESTS=[
 {id:'kills50',name:'Swatter',text:'Destroy 50 swarm ships (total)',goal:50,key:'kills',reward:200},
 {id:'waves10',name:'Holding the Line',text:'Clear 10 waves',goal:10,key:'waves',reward:180},
 {id:'boss1',name:'Gate Crasher',text:'Defeat your first boss',goal:1,key:'bosses',reward:400},
 {id:'score10k',name:'Nova Ace',text:'Reach 10,000 score in one run',goal:10000,key:'best',reward:500},
 {id:'power3',name:'Overcharged',text:'Collect 3 power stars in one run',goal:3,key:'powerups',reward:250},
 {id:'runs10',name:'Veteran Pilot',text:'Launch 10 runs',goal:10,key:'runs',reward:300},
 {id:'combo15',name:'Chain Reaction',text:'Hit a 15-kill combo in one run',goal:15,key:'bestCombo',reward:350},
 {id:'stage5',name:'Deep Space',text:'Reach stage 5',goal:5,key:'bestStage',reward:600},
 {id:'runs25',name:'Ace Pilot',text:'Launch 25 runs',goal:25,key:'runs',reward:500},
 {id:'kills200',name:'Exterminator',text:'Destroy 200 ships (total)',goal:200,key:'kills',reward:400},
 {id:'boss5',name:'Nova Slayer',text:'Defeat 5 bosses (total)',goal:5,key:'bosses',reward:700}];
/* ============================ WAVE MODIFIERS ============================ */
var WAVE_MODS=[
 {id:'bonus',name:'BONUS WAVE',tag:'2x CREDITS',col:'#ffd166'},
 {id:'elite',name:'ELITE WAVE',tag:'BUFFED ENEMIES',col:'#ff4d5e'},
 {id:'dark',name:'DARK ZONE',tag:'NO HEALTH DROPS',col:'#c060ff'},
 {id:'rush',name:'RUSH WAVE',tag:'FASTER SPAWNS',col:'#ff9f2e'},
 {id:'swarm',name:'SWARM WAVE',tag:'DOUBLE ENEMIES',col:'#7ef27e'},
 {id:'hunter',name:'HUNTER WAVE',tag:'AIMED VOLLEYS',col:'#ff6f6f'}];
/* ============================ STORY + SYSTEM ============================ */
var storyRun=window.__storyRun=new StoryRun({id:'nova-siege',character:'Pip',title:'Pip and the Nova Gate',open:'The Swarm is streaming out of the Nova gate and Pip needs a pilot: fly the defence ship and hold the line.',objective:'Dodge the swarm, shoot the galactic army and bank credits to upgrade your ship.',cap:300,beats:[{at:0,text:'First wave inbound. Fly and fire!'},{at:0.4,text:'The swarm thickens and a boss is closing.'},{at:0.8,text:'The Nova gate glows: one last push to hold the line.'}],result:{success:'The gate collapses and Pip tees up a bigger ship for next time.',partial:'You hold most of the line; the swarm regroups, but the credits are banked.',fail:'The swarm breaks through this time, but your upgrades are still there for the next launch.'},onBeat:function(b){if(typeof run!=='undefined'&&run){run.beat=b.text;run.beatT=170;}},onRestart:function(){startRun()}});
function storyBegin(){if(window.__storyRun&&!window.__storyRun.running)window.__storyRun.begin()}
function storyScore(){if(window.__storyRun)window.__storyRun.setScore(run.score)}
var gameSystem=null;try{gameSystem=new GameSystem('nova-siege','Nova Siege','pip');gameSystem.trackScore({xpDivisor:12,tiers:[[1,'firstLaunch'],[5000,'score5k'],[10000,'score10k']]});}catch(e){}
/* A795 shared auto-pause: backgrounding a run stops the rAF loop and the
   engine shows the standard tap-to-resume overlay (styled in game-system.css). */
try{if(typeof GameUI!=='undefined'&&GameUI.autoPause)GameUI.autoPause({pause:function(){if(typeof run==='undefined'||!run||run.over||run.paused)return false;cancelAnimationFrame(raf);return true;},resume:function(){if(typeof run==='undefined'||!run||run.over||run.paused)return;lastT=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);}});}catch(e){}
var sfxAudio=null;
function sfx(k){if(meta&&meta.mute)return;try{sfxAudio=sfxAudio||new AudioEffects(0.35);if(!sfxAudio)return;if(k==='win')sfxAudio.playSuccess();else if(k==='bad')sfxAudio.playError();else if(k==='boss')sfxAudio.playLevelUp();else if(k==='kill')sfxAudio.playTap(520+Math.min(12,(typeof run!=='undefined'&&run?run.combo:0)||0)*70);else if(k==='hit'&&sfxAudio.playHit)sfxAudio.playHit();else sfxAudio.playTap();}catch(e){}}
/* ============================ GAME ============================ */
var cv=document.getElementById('cv'),ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;
var vsScale=1; // logical -> backing-store scale, set by nsFit; render() must re-apply it every frame
var cssScale=1; // logical -> CSS-pixel scale, so on-screen text can clear the Exit control
var LW=540,LH=960; // A986/A1612 play-field: the logical width is fixed, the height adapts to the screen
var VS=LH/720; // vertical speed scale so a taller field keeps the original pace
var W=LW,H=LH;
/* A1612 fullscreen app-in-app: the logical field fills the available stage.
   Width stays fixed at 540 so horizontal gameplay is identical on every device;
   the height is chosen from the stage aspect (clamped to a portrait range) so a
   phone fills the screen edge to edge and a desktop gets a bigger field. VS is
   recomputed so the original vertical pace is kept however tall the field is. */
function nsFit(){try{var d=Math.min(window.devicePixelRatio||1,2);var wrap=cv.parentElement;var availW=Math.max(200,(wrap&&wrap.clientWidth)||LW);var availH=Math.max(260,(wrap&&wrap.clientHeight)||window.innerHeight);var h=Math.round(LW*(availH/availW));h=Math.max(680,Math.min(1400,h));W=LW;H=h;VS=H/720;var s=Math.min(availW/LW,availH/H);var cssW=LW*s,cssH=H*s;if(window.HiDPI&&HiDPI.fit){HiDPI.fit(cv,Math.round(cssW),Math.round(cssH));}else{cv.style.width=cssW+'px';cv.style.height=cssH+'px';cv.width=Math.round(cssW*d);cv.height=Math.round(cssH*d);}cv.height=Math.round(cv.width*H/LW);cssScale=cssW/LW;vsScale=cv.width/LW;ctx.setTransform(vsScale,0,0,vsScale,0,0);ctx.imageSmoothingEnabled=false;}catch(e){}}
nsFit();window.addEventListener('resize',nsFit);
var STARCOL=['#ffffff','#ff6ec7','#7CFC00','#4aa8ff','#ffaa33','#66e0ff'];
var nowMs=0; // A1612 frame clock for star twinkle
function hexA(h,a){var n=parseInt(h.slice(1),16);return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')';}
/* A970 endless parallax space: three star layers, drifting nebulae and slow
   planets, each scrolling at its own speed behind the play field. A1612 layers
   on a denser brighter field, twinkling stars and soft gradient nebulae. */
var bg={far:[],mid:[],near:[],neb:[],planets:[],comets:[]};
var NEB_COLS=['#3a1f7e','#12504f','#5a1828','#103a57','#2a1a62','#1e4a2a','#4a280a','#3a0a3a','#0a2a4a','#1f3a1f'];
function newPlanet(y){var r=rnd(40,82),k=(Math.random()*5)|0;return{x:rnd(60,W-60),y:y,r:r,c:['#3a2a6a','#2a4a3a','#5a2a3a','#2a3a5a','#4a3a1a'][k],hi:['#8a7ae0','#6ad0a0','#e080a0','#6ab0e0','#d0a840'][k],sp:rnd(0.14,0.28),ring:Math.random()<0.6};}
function newComet(){return{x:rnd(-40,W+40),y:rnd(-80,-20),vx:rnd(-1.2,1.2),vy:rnd(10,22),life:rnd(22,44),maxLife:44,len:rnd(28,64),c:STARCOL[(Math.random()*STARCOL.length)|0]};}
function bgReset(){
  bg.far=[];bg.mid=[];bg.near=[];bg.neb=[];bg.planets=[];bg.comets=[];
  var i;
  for(i=0;i<200;i++)bg.far.push({x:Math.random()*W,y:Math.random()*H,s:1,c:STARCOL[(Math.random()*STARCOL.length)|0],sp:rnd(0.2,0.5),a:0.7,ph:Math.random()*6.28});
  for(i=0;i<110;i++)bg.mid.push({x:Math.random()*W,y:Math.random()*H,s:1,c:Math.random()<0.25?'#bcdcff':'#eaf4ff',sp:rnd(0.55,0.9),a:0.9,ph:Math.random()*6.28});
  for(i=0;i<55;i++)bg.near.push({x:Math.random()*W,y:Math.random()*H,s:2,c:'#ffffff',sp:rnd(1.1,1.8),a:1,ph:Math.random()*6.28});
  for(i=0;i<10;i++)bg.neb.push({x:Math.random()*W,y:Math.random()*H,r:rnd(180,360),c:NEB_COLS[i%NEB_COLS.length],sp:rnd(0.08,0.18),a:rnd(0.45,0.72)});
  for(i=0;i<4;i++)bg.planets.push(newPlanet(Math.random()*H-H));
  var ACC=['#4cc9f0','#c060ff','#ffd166','#ff6080','#7CFC00'];
  bg.acc=[];for(i=0;i<80;i++)bg.acc.push({x:Math.random()*W,y:Math.random()*H,c:ACC[(Math.random()*ACC.length)|0],s:2});
}
function scrollBg(dt,mult){
  if(bg.acc)for(var ai=0;ai<bg.acc.length;ai++){var ac=bg.acc[ai];ac.y+=0.35*mult*dt;if(ac.y>H+4){ac.y=-4-Math.random()*60;ac.x=Math.random()*W;}}
  var layers=[[bg.far,4],[bg.mid,4],[bg.near,4],[bg.neb,280]];
  for(var l=0;l<layers.length;l++){var arr=layers[l][0],pad=layers[l][1];for(var i=0;i<arr.length;i++){var o=arr[i];o.y+=o.sp*mult*dt;if(o.y>H+pad){o.y=-pad-Math.random()*60;o.x=Math.random()*W;}}}
  for(var p=0;p<bg.planets.length;p++){var pl=bg.planets[p];pl.y+=pl.sp*mult*dt;if(pl.y>H+pl.r+30)bg.planets[p]=newPlanet(-pl.r-40-Math.random()*220);}
  /* occasional shooting stars */
  if(!reduceMotion&&Math.random()<0.004*dt)bg.comets.push(newComet());
  for(var ci=bg.comets.length-1;ci>=0;ci--){var cm=bg.comets[ci];cm.x+=cm.vx*dt;cm.y+=cm.vy*dt;cm.life-=dt;if(cm.life<=0)bg.comets.splice(ci,1);}
}
function drawStars(arr){for(var i=0;i<arr.length;i++){var s=arr[i];var a=s.a*(0.4+0.6*Math.min(1,s.y/H))*(reduceMotion?1:(0.7+0.3*Math.sin(nowMs*0.004+s.ph)));ctx.globalAlpha=a;ctx.fillStyle=s.c;ctx.fillRect(s.x|0,s.y|0,s.s,s.s);}ctx.globalAlpha=1;}
bgReset();
var run,raf,keys={},drag={active:false,sx:0,sy:0,ox:0,oy:0,tx:0,ty:0},lastT=0;
var SS=3; // A1612 sprite zoom: ship and enemies read bigger on a phone
/* A1617/A1629 accessibility: honour reduced motion (live, so a mid-session OS
   change applies) and a high-contrast preference for the colourblind bullet
   shapes. */
var reduceMotion=false;
try{if(window.matchMedia){var rmq=window.matchMedia('(prefers-reduced-motion: reduce)');reduceMotion=rmq.matches;if(rmq.addEventListener)rmq.addEventListener('change',function(e){reduceMotion=e.matches;});}}catch(e){}
function prefersContrast(){try{return !!(window.matchMedia&&(window.matchMedia('(prefers-contrast: more)').matches||window.matchMedia('(forced-colors: active)').matches));}catch(e){return false;}}
var LASTKEY='jvds-nova-last-run';
var powerTimer=0,powerKind=null,fireSfxT=0,killSfxT=0,a11yT=0;
/* Closest distance from point to segment, used for swept bullet collision so
   fast shots never tunnel through a small enemy between frames. */
function segHit(x1,y1,x2,y2,px,py,r){var dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy;var t=l2?Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l2)):0;var cx=x1+t*dx,cy=y1+t*dy;return Math.hypot(px-cx,py-cy)<=r;}
function hullBonus(k){var h=HULLS[meta.hull]||HULLS[0];return (h.bonus&&h.bonus[k])||0}
function baseHealth(){return 3+(meta.up.life||0)+hullBonus('health')}
/* A987 run-only stat readers: permanent meta + hull + drafted run upgrades. */
function upLv(id){return (run&&run.runUps&&run.runUps[id])||0}
function runDamage(){return 1+(meta.up.damage||0)+hullBonus('damage')+upLv('damage')}
function runRate(){return Math.max(4,10-(meta.up.rate||0)-upLv('rate'))}
function runShots(){return 1+(meta.up.multishot||0)+hullBonus('shots')+upLv('multishot')+(hasEvo('spread')?2:0)}
function runSpeed(){return 3.4+((meta.up.speed||0)+upLv('speed'))*0.5+hullBonus('speed')}
function runMagnet(){return (meta.up.magnet||0)+upLv('magnet')}
function runCrit(){var hb=(HULLS[meta.hull]||HULLS[0]).bonus;var hullCrit=(hb&&hb.crit)||0;return upLv('crit')*0.15+(hasEvo('railgun')?0.1:0)+hullCrit}
function runPierce(){return upLv('pierce')+hullBonus('pierce')+(hasEvo('railgun')?1:0)}
/* A1617 evolutions: taking certain run upgrades together unlocks a stronger
   synergy. Each one is a real mechanical change, announced once per run. */
var RUN_ABBR={damage:'DMG',rate:'RATE',multishot:'CAN',speed:'SPD',shield:'SHD',magnet:'MAG',life:'HP',pierce:'PRC',crit:'CRT',homing:'HOM',drone:'DRN',explosive:'EXP',vampire:'LCH',luck:'LCK'};
var EVOLUTIONS=[
 {id:'spread',name:'Nova Spread',info:'Cannons fan out (+2 shots)',need:function(){return upLv('multishot')>=3&&upLv('rate')>=2;}},
 {id:'nova',name:'Nova Blast',info:'Explosions are bigger',need:function(){return upLv('pierce')>=2&&upLv('explosive')>=1;}},
  {id:'swarm',name:'Drone Swarm',info:'Wingmen fire much faster',need:function(){return upLv('drone')>=2;}},
  {id:'guard',name:'Aegis Field',info:'Shields absorb two hits',need:function(){return upLv('shield')>=2;}},
  {id:'railgun',name:'Railgun',info:'Shots pierce +1 and crit +10%',need:function(){return upLv('pierce')>=2&&upLv('crit')>=2;}},
  {id:'bulwark',name:'Bulwark',info:'Shields hold three hits and repair 1 hull',need:function(){return upLv('shield')>=2&&upLv('life')>=2;}}];
function hasEvo(id){return !!(run&&run.evos&&run.evos.indexOf(id)>=0)}
function shieldMax(){return hasEvo('bulwark')?3:hasEvo('guard')?2:1}
function buildLabel(){
  if(!run||!run.runUps)return'';
  var out=[],id;for(id in run.runUps){if(run.runUps[id]>0)out.push((RUN_ABBR[id]||id.toUpperCase())+run.runUps[id]);}
  if(run.evos&&run.evos.length)out.push('EVO'+run.evos.length);
  return out.join(' ');
}
function checkEvolutions(){
  if(!run||!run.evos)return;
  for(var i=0;i<EVOLUTIONS.length;i++){var ev=EVOLUTIONS[i];
    if(run.evos.indexOf(ev.id)<0&&ev.need()){run.evos.push(ev.id);if(ev.id==='bulwark')run.health=Math.min(9,run.health+1);float(W/2,H*0.5,'EVOLUTION: '+ev.name,'#4cc9f0');shake(10);sfx('win');announce('Evolution: '+ev.name+'.');}}
}
function hitR(sp){return sp===SPR.boss?33:Math.max(12,Math.round(sp.width*1.15))}
function startRun(){
  var cfg=diffCfg();
  run={score:0,stage:1,wave:1,health:Math.max(1,baseHealth()+cfg.hp),credits:0,px:W/2,py:H-80,fireT:0,shield:((meta.up.shield||0)>0||cfg.shield)?1:0,inv:90,waveKills:0,waveEscaped:0,waveTarget:6,kills:0,runPower:0,over:false,hint:210,combo:0,comboT:0,bestCombo:0,bossActive:false,pendingBoss:false,bullets:[],enemies:[],drops:[],parts:[],floats:[],flame:0,shakeT:0,shakeMag:0,runUps:{},evos:[],tut:((meta.tutDone||!meta.showTut)?0:330),beat:'',beatT:0,introMain:'',introSub:'',introT:0,paused:false,drones:[],level:1,upCount:0,blasts:[],rings:[],waveMod:null,laserT:0,reviveUsed:false,hitFlash:0,waveHits:0,waveCredits:0,bossCredits:0,lastPower:null,killCredits:0,mode:meta.mode||'classic',seed:null,dailyKey:'',zen:(meta.mode==='zen'),a11yHold:0};
  powerTimer=0;powerKind=null;hidePauseMenu();
  spawnT=36;boss=null;spawnQueue=0;shopStock=[];killSfxT=0;
  document.getElementById('shopOverlay').classList.add('hidden');
  showMenuMain();var rcb=document.getElementById('runCardBtn');if(rcb)rcb.style.display='none';
  updatePauseBtn();
  meta.quests.runs++;saveMeta();qUpdate();
  document.getElementById('titleFont').style.display='';fireSfxT=0;
  document.getElementById('overlay').classList.add('hidden');
  cancelAnimationFrame(raf);lastT=0;raf=requestAnimationFrame(loop);
  if(run.mode==='daily'){var ds=todaySeed();run.seed=ds;run.dailyKey=todayKey();setSeed(ds);}else setSeed(null);
  if(run.mode==='bossrush'){run.stage=1;run.wave=1;spawnBoss();}
}
var spawnT=36,boss=null,spawnQueue=0,uidc=1,shopStock=[];
function endRun(win){
  if(run.over)return;  run.over=true;cancelAnimationFrame(raf);run.paused=false;hidePauseMenu();
  document.getElementById('shopOverlay').classList.add('hidden');
  showMenuMain();
  updatePauseBtn();
  meta.credits+=run.credits;meta.quests.best=Math.max(meta.quests.best||0,run.score);meta.quests.bestStage=Math.max(meta.quests.bestStage||0,run.stage);
  if(run.mode==='daily'){var dk=run.dailyKey||todayKey();if(meta.dailyDate!==dk){meta.dailyDate=dk;meta.dailyBest=0;}if(run.score>(meta.dailyBest||0))meta.dailyBest=run.score;}
  if(run.mode!=='zen')recordLeaderboard();
  saveMeta();
  if(window.GameSystem&&window.GameSystem.saveScore)window.GameSystem.saveScore('nova-siege',run.score,{level:run.stage});
  try{if(window.jvdsCheckNewBest)window.jvdsCheckNewBest()}catch(e){}
  try{if(gameSystem){gameSystem.state.score=run.score;if(run.score>(gameSystem.state.highScore||0))gameSystem.state.highScore=run.score;gameSystem.recordGamePlay(Date.now());gameSystem.addCoins(run.credits);gameSystem.saveState();}}catch(e){}
  try{var pp=window.playerProfile;if(pp&&pp.addXP)pp.addXP(Math.round(run.score/12),'game:nova-siege')}catch(e){}
  qUpdate();renderUpgrades();renderCredits();
  document.getElementById('titleFont').style.display='none';
  document.getElementById('ovText').innerHTML=runReportHTML(win?'success':(run.stage>1?'partial':'fail'));
  document.getElementById('startBtn').textContent='Launch Again';
  var rcb=document.getElementById('runCardBtn');if(rcb)rcb.style.display='';
  saveLastRun();renderTitleStats();
  document.getElementById('overlay').classList.remove('hidden');
  /* Wire the rewarded-ad 2x-credits button if the report rendered one.
     Must happen each time the report re-renders (one-shot per run). */
  var adDbl=document.getElementById('adDoubleBtn');
  if(adDbl){
    adDbl.onclick=function(){
      if(run.credits2xUsed||!window.JVDS||!window.JVDS.ads)return;
      adDbl.disabled=true;adDbl.textContent='Loading ad\u2026';
      window.JVDS.ads.rewarded('nova-siege-2x',function(granted){
        if(granted){
          run.credits2xUsed=true;
          var bonus=run.credits|0;meta.credits+=bonus;saveMeta();
          renderCredits();renderTitleStats();
          // Re-render the report so the +bonus total and the "✓ Credits doubled" line show.
          document.getElementById('ovText').innerHTML=runReportHTML(win?'success':(run.stage>1?'partial':'fail'));
        } else {
          adDbl.disabled=false;adDbl.textContent='\ud83d\udcfa Ad not finished \u2014 try again';
        }
      });
    };
  }
  /* A1617: the game's own end screen (with the run report and run card) is the
     death screen, so the shared story modal would only duplicate it. Show the
     story result inside the report and drop the modal. */
  if(window.__storyRun){window.__storyRun.finish(win?'success':(run.stage>1?'partial':'fail'),run.score);var sm=document.querySelector('.storyrun.sr-modal');if(sm&&sm.parentNode)sm.parentNode.removeChild(sm);}
}
/* Rewarded-ad continue flow: shows a short overlay offering to revive at 1 HP
   in return for watching a rewarded video. On grant we resume the run; on
   dismiss or failure we fall through to the normal end-run so the game never
   gets stuck. Only called from hurtPlayer() when JVDS.ads is available. */
function offerAdRevive(){
  run.paused=true;cancelAnimationFrame(raf);updatePauseBtn();
  var ov=document.getElementById('adReviveOverlay');
  if(!ov){endRun(false);return;}
  var btn=document.getElementById('adReviveYes');
  if(btn){btn.disabled=false;btn.textContent='\ud83d\udcfa Watch ad to continue';}
  ov.classList.remove('hidden');
}
function hideAdRevive(){var ov=document.getElementById('adReviveOverlay');if(ov)ov.classList.add('hidden');}
function resumeAfterAdRevive(){
  run.health=1;run.inv=200;run.paused=false;
  burst(run.px,run.py,'#4cc9f0',60);deathRing(run.px,run.py,'#4cc9f0',80);
  float(run.px,run.py-30,'CONTINUE!','#4cc9f0');shake(14);sfx('boss');
  lastT=0;raf=requestAnimationFrame(loop);updatePauseBtn();
}
function rnd(a,b){return a+Math.random()*(b-a)}
/* A1617 run report, saved run summary and shareable run card. */
function runUpsText(){var out=[];for(var uk in run.runUps){if(run.runUps[uk]>0){var ur=null;for(var uq=0;uq<RUN_UPGRADES.length;uq++)if(RUN_UPGRADES[uq].id===uk)ur=RUN_UPGRADES[uq];out.push((ur?ur.name:uk)+' x'+run.runUps[uk]);}}return out.join(', ');}
function runEvosText(){var out=[];for(var i=0;i<EVOLUTIONS.length;i++)if(hasEvo(EVOLUTIONS[i].id))out.push(EVOLUTIONS[i].name);return out.join(', ');}
function bestScore(){try{return (window.GameSystem&&window.GameSystem.getBestScore)?window.GameSystem.getBestScore('nova-siege'):0}catch(e){return 0}}
function runReportHTML(outcome){
  var hull=(HULLS[meta.hull]||HULLS[0]).name,ups=runUpsText(),evos=runEvosText(),story='';
  try{if(window.__storyRun&&window.__storyRun.result)story=window.__storyRun.result[outcome]||'';}catch(e){}
  var kcr=run.killCredits||0,wcr=run.waveCredits||0,bcr=run.bossCredits||0,qcr=Math.max(0,run.credits-kcr-wcr-bcr);
  /* Ad-rewarded 2x credits: one chance per run, only when JVDS.ads is wired
     and the run actually earned something. Falls out entirely on the public
     website, where window.JVDS.ads is undefined. */
  var canDouble=!run.credits2xUsed&&run.credits>0&&window.JVDS&&window.JVDS.ads&&window.JVDS.ads.isAvailable();
  var dblBtn=canDouble?'<br><button class="btn primary" id="adDoubleBtn" type="button" style="margin-top:8px">\ud83d\udcfa Watch ad: double this run\'s credits (+'+run.credits+')</button>':(run.credits2xUsed?'<br><small style="color:#7fe3f2">\u2713 Credits doubled</small>':'');
  return '<b>Run report</b><br>Score <b>'+run.score.toLocaleString()+'</b> &middot; Stage '+run.stage+' &middot; Wave '+run.wave+' &middot; Level '+(run.level||1)+'<br>Hull '+hull+' &middot; Credits banked <b>'+run.credits+'</b> &middot; Total <b>'+meta.credits+'</b>'+'<br><small>Credits: kills '+kcr+' + waves '+wcr+(bcr?' + bosses '+bcr:'')+(qcr>0?' + quests/other '+qcr:'')+'</small>'+(ups?'<br>Upgrades: '+ups+'.':'')+(evos?'<br>Evolutions: <b>'+evos+'</b>.':'')+(story?'<br><em>'+story+'</em>':'')+'<br>Best '+(Number(bestScore())||0).toLocaleString()+'.'+dblBtn;
}
function saveLastRun(){try{localStorage.setItem(LASTKEY,JSON.stringify({score:run.score,stage:run.stage,wave:run.wave,level:run.level||1,hull:(HULLS[meta.hull]||HULLS[0]).name,credits:run.credits,evos:run.evos.slice(),ups:run.runUps,date:new Date().toISOString()}));}catch(e){}}
function recordLeaderboard(){try{var l=(meta.leaderboard||[]).slice();l.push({score:run.score|0,mode:run.mode||'classic',stage:run.stage||1,date:new Date().toISOString().slice(0,10)});l.sort(function(a,b){return (b.score|0)-(a.score|0)});if(l.length>5)l.length=5;meta.leaderboard=l;}catch(e){}}
function renderLeaderboard(){
  var el=document.getElementById('leaderboard');if(!el)return;
  var list=(meta.leaderboard||[]).slice(0,5),html='<span class="lb-title">LOCAL TOP 5</span>';
  if(!list.length)html+='<span>No runs yet. Launch to set the first score.</span>';
  else for(var i=0;i<list.length;i++){var e=list[i]||{};html+='<div>'+(i+1)+'. <b>'+(Number(e.score)||0).toLocaleString()+'</b> \u00b7 '+(MODES[e.mode]?MODES[e.mode].name:'Classic')+' \u00b7 Stage '+(e.stage||1)+'</div>';}
  el.innerHTML=html;
}
function renderDaily(){var el=document.getElementById('dailyStats');if(!el)return;var key=todayKey();el.textContent=(meta.dailyDate===key&&meta.dailyBest)?('Daily '+key+': best '+Number(meta.dailyBest).toLocaleString()):('Daily challenge '+key+': not played yet');}
function renderModes(){document.querySelectorAll('.modebtn').forEach(function(b){var on=b.dataset.mode===(meta.mode||'classic');b.classList.toggle('active',on);b.setAttribute('aria-pressed',on?'true':'false');});}
function renderDiff(){var b=document.getElementById('diffBtn');if(!b)return;var d=DIFFS[meta.diff]||DIFFS.pilot;b.textContent='Difficulty: '+d.name;b.title='Assist is gentlest, Ace is fastest and shoots more.';}
function renderMute(){var b=document.getElementById('pauseMute');if(b)b.textContent='Sound: '+(meta.mute?'Off':'On');}
function renderSettings(){var s=document.getElementById('pauseShake');if(s)s.textContent='Screen shake: '+(meta.shake?'On':'Off');var h=document.getElementById('pauseContrast');if(h)h.textContent='High contrast: '+(meta.contrast?'On':'Off');var o=document.getElementById('pauseOne');if(o)o.textContent='One-handed: '+(meta.oneHand?'On':'Off');try{document.documentElement.classList.toggle('hc',!!meta.contrast);}catch(e){}}
function toggleSetting(key){meta[key]=!meta[key];saveMeta();renderSettings();sfx('tap');}
function renderTitleStats(){
  var el=document.getElementById('titleStats');if(!el)return;
  var line='Best '+(Number(bestScore())||0).toLocaleString()+'  \u00b7  Credits '+meta.credits.toLocaleString()+'  \u00b7  Hulls '+meta.hulls.length+'/'+HULLS.length;
  /* Prestige line appears once the player has prestiged OR has enough to.
     Shows the current multiplier so the perk stays visible after it's earned. */
  if((meta.prestige|0)>0){line+='  \u00b7  Prestige '+meta.prestige+' (+'+(meta.prestige*5)+'% credits)';}
  el.textContent=line;
  var pb=document.getElementById('prestigeBtn');
  if(pb)pb.style.display=(meta.credits>=PRESTIGE_THRESHOLD)?'':'none';
  renderModes();renderDiff();renderDaily();renderLeaderboard();renderMute();
}
function makeRunCard(){
  var cw=540,ch=760,c=document.createElement('canvas');c.width=cw;c.height=ch;var g=c.getContext('2d');
  var grd=g.createLinearGradient(0,0,0,ch);grd.addColorStop(0,'#0b1c34');grd.addColorStop(1,'#05070d');g.fillStyle=grd;g.fillRect(0,0,cw,ch);
  for(var i=0;i<170;i++){g.globalAlpha=0.3+Math.random()*0.6;g.fillStyle=STARCOL[(Math.random()*STARCOL.length)|0];var sz=Math.random()<0.15?2:1;g.fillRect((Math.random()*cw)|0,(Math.random()*ch)|0,sz,sz);}
  g.globalAlpha=1;g.strokeStyle='#1e3a52';g.lineWidth=2;g.strokeRect(16,16,cw-32,ch-32);
  ptext(g,'NOVA',cw/2,50,7,'#7CFC00','#04120a','center');
  ptext(g,'SIEGE',cw/2,112,7,'#7CFC00','#04120a','center');
  ptext(g,'RUN REPORT',cw/2,190,2,'#8fe36a','#04120a','center');
  ptext(g,'SCORE',cw/2,236,2,'#8fe36a','#04120a','center');
  ptext(g,String(run.score),cw/2,266,6,'#ffffff','#04120a','center');
  ptext(g,'STAGE '+run.stage+'   WAVE '+run.wave+'   LVL '+(run.level||1),cw/2,360,2,'#bfe9ff','#04120a','center');
  var rch=(HULLS[meta.hull]||HULLS[0]);ptext(g,'HULL '+rch.name,cw/2,398,2,'#bfe9ff','#04120a','center');
  ptext(g,rch.perk,cw/2,420,1,'#8fe36a','#04120a','center');
  g.drawImage(SHIPS[meta.hull]||SHIPS[0],cw/2-50,444,100,116);
  var ups=runUpsText(),evos=runEvosText(),yy=596;
  if(evos){ptext(g,'EVOLUTIONS: '+evos,cw/2,yy,2,'#4cc9f0','#04120a','center');yy+=34;}
  if(ups){ptext(g,'BUILD: '+ups,cw/2,yy,1,'#8fe36a','#04120a','center');}
  ptext(g,'JVDesignStudio  \u00b7  '+new Date().toLocaleDateString(),cw/2,ch-48,1,'#6f93a8','#04120a','center');
  return c;
}
function downloadRunCard(){try{var c=makeRunCard(),a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='nova-siege-run-'+run.score+'.png';document.body.appendChild(a);a.click();document.body.removeChild(a);}catch(e){}}
function shake(m){if(!meta.shake)return;run.shakeMag=Math.max(run.shakeMag,m);run.shakeT=12}
function deathRing(x,y,col,size){if(run.rings)run.rings.push({x:x,y:y,r:4,maxR:size||40,col:col,life:18,maxLife:18});}
function burst(x,y,col,n){for(var i=0;i<(n||8);i++){var a=Math.random()*Math.PI*2,s=rnd(1.5,5.5);run.parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(20,42),c:col})}}
function float(x,y,t,c){run.floats.push({x:x,y:y,t:t,c:c,life:38})}
/* A991 combo: kills build a streak that multiplies score, with escalating
   feedback at milestones and a reset if the player takes a hit. */
function comboMult(){var c=run.combo||0;return 1+Math.min(2,Math.floor(c/5)*0.5);}
function addCombo(x,y){
  run.combo=(run.combo||0)+1;run.comboT=110;
  if(run.combo>(run.bestCombo||0))run.bestCombo=run.combo;
  meta.quests.bestCombo=Math.max(meta.quests.bestCombo||0,run.combo);
  var c=run.combo;
  if(c===5||c===10||c===20||c===40){
    var t=c>=20?3:c>=10?2:1,m=Math.round(comboMult()*10)/10;
    shake(4+t*4);
    float(x,y-26,'COMBO x'+m,t>=2?'#ffd166':'#7CFC00');
    try{navigator.vibrate&&navigator.vibrate(8*t)}catch(e){}
    sfx(t>=2?'win':'hit');
  }
  return comboMult();
}
function addCredits(n,x,y){if(powerKind==='double')n*=2;n=Math.max(1,Math.round(n*prestigeMult()));run.credits+=n;if(x!=null)float(x,y,'+'+n,'#ffd166')}
function shieldOn(){return run.shield>0}
/* ----- spawn ----- */
function gr(a,b){return a+rng()*(b-a);}
function pickKind(){
  var t=rng(),st=run.stage;
  if(st>=9&&t>0.985)return 'shielder';
  if(st>=8&&t>0.97)return 'cruiser';
  if(st>=7&&t>0.95)return 'sentinel';
  if(st>=6&&t>0.93)return 'bomber';
  if(st>=5&&t>0.89)return 'splitter';
  if(st>=4&&t>0.83)return 'gunner';
  if(st>=3&&t>0.76)return 'raider';
  if(st>=2&&t>0.71)return 'diver';
  if(st>=3&&t>0.60)return 'purp';
  if(st>=2&&t>0.50)return 'weaver';
  if(st>=2&&t>0.40)return 'dart';
  if(st>=4&&t>0.33)return 'charger';
  if(t>0.25&&rng()>0.6)return 'orb';
  return 'ufo';
}
function enemyPattern(kind){
  if(kind==='diver')return 'dive';
  if(kind==='gunner'||kind==='shielder')return 'hover';
  if(kind==='bomber')return 'bomber';
  if(kind==='splitter'||kind==='cruiser')return 'straight';
  if(kind==='raider')return 'raider';
  if(kind==='weaver')return 'weave';
  if(kind==='charger')return 'charge';
  if(kind==='sentinel')return 'sentinel';
  return rng()<0.45?'sine':(rng()<0.5?'swoop':'straight');
}
function buildEnemy(kind,x,y){
  var cfg=diffCfg(),elite=(run.waveMod&&run.waveMod.id==='elite')?1:0;
  var stageHp=Math.floor(Math.max(0,run.stage-1)*0.8);
  var hp=Math.max(1,(kind==='cruiser'?6:kind==='sentinel'?5:kind==='splitter'?4:kind==='shielder'?4:kind==='gunner'?3:kind==='bomber'?3:kind==='orb'?2:1)+elite+cfg.ehp+stageHp);
  var bv;
  if(kind==='diver')bv=gr(1.7,2.4)+run.stage*0.16;
  else if(kind==='charger')bv=gr(2.3,3.1)+run.stage*0.16;
  else if(kind==='weaver')bv=gr(1.2,1.9)+run.stage*0.14;
  else if(kind==='cruiser'||kind==='sentinel')bv=gr(0.4,0.6);
  else if(kind==='shielder')bv=gr(0.5,0.7);
  else if(kind==='raider')bv=gr(1.5,2.2)+run.stage*0.18;
  else if(kind==='splitter')bv=gr(0.5,0.8);
  else if(kind==='bomber')bv=gr(0.6,0.9);
  else bv=gr(0.8,1.5)+run.stage*0.13;
  var e={kind:kind,pattern:enemyPattern(kind),x:x,y:y,vy:bv*VS*cfg.spd,t:0,hp:hp,maxhp:hp,r:kind==='splitter'?21:kind==='cruiser'?22:kind==='sentinel'?20:kind==='shielder'?18:hitR(SPR[kind]),spr:SPR[kind],dir:rng()<0.5?-1:1,amp:gr(24,60),freq:gr(0.02,0.05),fire:Math.max(26,gr(50,110)-run.stage*3)*cfg.fire};
  if(kind==='shielder')e.shield=2;
  if(run.waveMod&&run.waveMod.id==='hunter')e.hunter=true;
  return e;
}
function spawnEnemy(){run.enemies.push(buildEnemy(pickKind(),gr(40,W-40),-30));}
function makeEnemy(x,y){return buildEnemy(pickKind(),x,y);}
var FORMATIONS=['v','line','pincer','arrow'];
var nextFormation=0,formationCooldown=0;
function spawnFormation(){
  var type=FORMATIONS[nextFormation%FORMATIONS.length];nextFormation++;
  var cx=gr(W*0.2,W*0.8),pts=[];
  if(type==='v'){pts=[[cx,0],[cx-50,35],[cx+50,35],[cx-100,70],[cx+100,70]];}
  else if(type==='line'){for(var i=0;i<6;i++)pts.push([W*0.1+i*(W*0.8/5),-20]);}
  else if(type==='pincer'){for(var i=0;i<3;i++)pts.push([W*0.06+i*42,-i*28]);for(var i=0;i<3;i++)pts.push([W*0.94-i*42,-i*28]);}
  else{pts=[[cx,-10],[cx-44,-40],[cx+44,-40],[cx-88,-70],[cx+88,-70],[cx,-70]];}
  float(W/2,H*0.32,type.toUpperCase()+' FORMATION','#8fe36a');sfx('hit');
  for(var i=0;i<pts.length;i++)run.enemies.push(makeEnemy(pts[i][0],pts[i][1]));
}
function spawnBoss(){
  run.bossActive=true;
  /* Boss roster. Stage 1-8 cycles types 0..3 (the original quartet). Stage 9+
     rotates through all six, with Ion Serpent (4) at stage 9 and Void Prism (5)
     introducing at stage 10, then the cycle starts over. */
  var type=run.stage>=9?[4,5,0,1,2,3][(run.stage-9)%6]:(run.stage-1)%4;
  var fire=70*diffCfg().fire;
  boss={x:W/2,y:-70,vy:0.9*VS*Math.max(0.75,diffCfg().spd),hp:38+run.stage*22,maxhp:38+run.stage*22,t:0,dir:1,fire:fire,r:type===5?28:type===4?26:type===3?24:22,type:type,ang:0,grace:45};
  float(W/2,H/2-58,BOSS_NAME[type],'#ff4d5e');float(W/2,H/2-40,'WARNING!','#ff4d5e');announce('Boss incoming: '+BOSS_NAME[type]+'.');sfx('boss');
}
/* A3363: a mid-stage mini-boss that guards the wave before the boss. */
function spawnMiniBoss(){
  var hp=16+run.stage*6;
  run.enemies.push({kind:'miniboss',pattern:'miniboss',x:W/2,y:-40,vy:0.5*VS,t:0,hp:hp,maxhp:hp,r:30,spr:SPR.miniboss,dir:1,amp:30,freq:0.03,fire:80,hfire:0,phase:0,charging:false,chargeT:0,mini:true});
  float(W/2,H*0.32,'MINI BOSS','#ff4d5e');shake(8);sfx('boss');
}
/* ----- update ----- */
function loop(ts){raf=requestAnimationFrame(loop);nowMs=ts||nowMs;if(run.over)return;if(run.paused){render();return;}if(!lastT)lastT=ts;var dt=Math.min(2.2,(ts-lastT)/16.667);lastT=ts;update(dt);render();}
function update(dt){
  var spd=runSpeed();
  if(drag.active){run.px+=(drag.tx-run.px)*0.5;run.py+=(drag.ty-run.py)*0.5;}
  if(keys.left)run.px-=spd;if(keys.right)run.px+=spd;
  if(keys.up)run.py-=spd;if(keys.down)run.py+=spd;
  run.px=Math.max(20,Math.min(W-20,run.px));run.py=clampPY(run.py);
  if(!reduceMotion&&Math.random()<0.7){var ea=Math.PI*0.5+rnd(-0.22,0.22),es=rnd(0.8,2.2);run.parts.push({x:run.px+rnd(-5,5),y:run.py+18,vx:Math.cos(ea)*es,vy:Math.sin(ea)*es,life:rnd(8,16),c:Math.random()<0.5?'#ff8c1a':'#ffd166'});}
  if(run.hint>0)run.hint-=dt;if(fireSfxT>0)fireSfxT-=dt;if(killSfxT>0)killSfxT-=dt;if(run.hitFlash>0)run.hitFlash-=dt;
  if(run.tut>0){run.tut-=dt;if(run.tut<=0){meta.tutDone=true;saveMeta();}}
  if(run.beatT>0)run.beatT-=dt;if(run.introT>0)run.introT-=dt;
  if(run.combo>0){run.comboT-=dt;if(run.comboT<=0)run.combo=0;}
  run.flame=(run.flame+dt)%6;
  if(run.inv>0)run.inv-=dt;
  /* fire upward, paired orbs like the original */
  run.fireT-=dt;
  var rate=runRate();if(powerTimer>0&&(powerKind==='rapid'||powerKind==='triple'))rate*=0.45;
  if(run.fireT<=0){
    run.fireT=rate;var dmg=runDamage();if(powerTimer>0&&powerKind==='overdrive')dmg*=2;
    var shots=runShots()+((powerTimer>0&&(powerKind==='spread'||powerKind==='triple'))?2:0);
    var pr=runPierce();
    for(var i=0;i<shots;i++){var off=(i-(shots-1)/2)*16;run.bullets.push({x:run.px+off,y:run.py-24,vx:off*0.05,vy:-8*VS,dmg:dmg,pierce:pr,hit:{}});}
    if(fireSfxT<=0){sfx('tap');fireSfxT=9;}
  }
  if(powerTimer>0){powerTimer-=dt;if(powerTimer<=0)powerKind=null}
  for(var b=run.bullets.length-1;b>=0;b--){var sb=run.bullets[b];
    if(!sb.eb&&upLv('homing')){var ht=nearestTarget(sb.x,sb.y);if(ht){var hd=Math.atan2(ht.y-sb.y,ht.x-sb.x),hc=Math.atan2(sb.vy,sb.vx),dd=Math.atan2(Math.sin(hd-hc),Math.cos(hd-hc)),tn=0.05*upLv('homing')*dt;hc+=Math.max(-tn,Math.min(tn,dd));var hs=Math.hypot(sb.vx,sb.vy)||8;sb.vx=Math.cos(hc)*hs;sb.vy=Math.sin(hc)*hs;}}
    sb.x+=sb.vx*dt;sb.y+=sb.vy*dt;if(sb.y<-16||sb.y>H+40||sb.x<-40||sb.x>W+40)run.bullets.splice(b,1)}
  /* A987 wingman drones orbit the ship and fire at the nearest target */
  for(var dn0=0;dn0<run.drones.length;dn0++){var dno=run.drones[dn0];dno.ang+=0.028*dt;dno.x=run.px+Math.cos(dno.ang)*dno.r;dno.y=run.py+Math.sin(dno.ang)*dno.r;dno.fire-=dt;if(dno.fire<=0){var dnt=nearestTarget(dno.x,dno.y);if(dnt){var dna=Math.atan2(dnt.y-dno.y,dnt.x-dno.x);run.bullets.push({x:dno.x,y:dno.y,vx:Math.cos(dna)*7*VS,vy:Math.sin(dna)*7*VS,dmg:1,hit:{}});dno.fire=hasEvo('swarm')?28:46;}else dno.fire=14;}}
  /* spawn */
  spawnT-=dt;
  if(run.mode!=='bossrush'&&!run.bossActive&&spawnT<=0&&(run.waveKills+run.waveEscaped)<run.waveTarget){
    formationCooldown-=dt;
    if(formationCooldown<=0&&run.wave>1&&rng()<0.22&&run.enemies.length<7){spawnFormation();formationCooldown=140;}
    else{spawnEnemy();if(run.waveMod&&run.waveMod.id==='swarm')spawnEnemy();}
    spawnT=Math.max(5,18-run.stage*2.2)*(run.waveMod&&run.waveMod.id==='rush'?0.55:1);
  }
  var slowMult=(powerKind==='slow'||powerKind==='frost')?0.35:1;
  /* boss */
  if(boss){
    boss.t+=dt;if(boss.flash>0)boss.flash-=dt;if(boss.grace>0)boss.grace-=dt;
    if(!boss.phase2&&boss.hp<=boss.maxhp*0.5){boss.phase2=true;boss.fire=Math.min(boss.fire,20);float(boss.x,boss.y-30,'RAGE!','#ffd166');shake(10);for(var rz=0;rz<12;rz++){var rza=rz*Math.PI/6;run.bullets.push({eb:1,x:boss.x,y:boss.y,vx:Math.cos(rza)*2.3*VS,vy:Math.sin(rza)*2.3*VS,dmg:1});}sfx('boss');}
    if(boss.y<96*VS)boss.y+=boss.vy*slowMult*dt;
    else{boss.x+=boss.dir*(0.9+run.stage*0.12)*(boss.phase2?1.35:1)*slowMult*dt;if(boss.x>W-60)boss.dir=-1;if(boss.x<60)boss.dir=1;}
    boss.fire-=dt;
    if(boss.fire<=0&&boss.y>=90*VS&&!(boss.grace>0)){
      if(boss.type===1){ /* Nova Spinner: rotating radial ring */
        boss.fire=Math.max(30,64-run.stage*4);boss.ang+=0.5;
        for(var rk=0;rk<8;rk++){var ra=boss.ang+rk*Math.PI/4;run.bullets.push({eb:1,x:boss.x,y:boss.y+10,vx:Math.cos(ra)*2.6*VS,vy:Math.sin(ra)*2.6*VS+0.6*VS,dmg:1});}
      }else if(boss.type===2){ /* Swarm Hive: aimed burst + minions */
        boss.fire=Math.max(20,42-run.stage*4);
        var ha=Math.atan2(run.py-boss.y,run.px-boss.x);
        for(var hk=-1;hk<=1;hk++){run.bullets.push({eb:1,x:boss.x,y:boss.y+18,vx:Math.cos(ha+hk*0.16)*3.4*VS,vy:Math.sin(ha+hk*0.16)*3.4*VS,dmg:1});}
        if(rng()<0.35&&run.enemies.length<10){run.enemies.push({kind:'diver',pattern:'dive',x:boss.x,y:boss.y,vy:1.8*VS,t:0,hp:1,r:hitR(SPR.diver),spr:SPR.diver,dir:1,amp:20,freq:0.03,fire:80});}
      }else if(boss.type===3){ /* Solar Striker: fast 4-way pinwheel */
        boss.fire=Math.max(13,28-run.stage*3);boss.ang+=0.85;
        for(var sk=0;sk<4;sk++){var sa=boss.ang+sk*Math.PI/2;run.bullets.push({eb:1,x:boss.x,y:boss.y+10,vx:Math.cos(sa)*3.2*VS,vy:Math.sin(sa)*3.2*VS+0.5*VS,dmg:1});}
      }else if(boss.type===4){ /* Ion Serpent: waving aimed fan */
        boss.fire=Math.max(16,38-run.stage*3);boss.ang+=0.55;
        var ba=Math.atan2(run.py-boss.y,run.px-boss.x);
        for(var ik=0;ik<5;ik++){var ia=ba+Math.sin(boss.t*0.07+ik*0.9)*0.32;run.bullets.push({eb:1,x:boss.x,y:boss.y+14,vx:Math.cos(ia)*3*VS,vy:Math.sin(ia)*3*VS,dmg:1});}
      }else if(boss.type===5){ /* Void Prism: rotating hex ring, plus a tracking shard every third volley. Phase 2 fattens the ring. */
        boss.fire=Math.max(16,36-run.stage*3);boss.ang+=0.42;
        boss.vol=((boss.vol||0)+1)%3;
        var vn=boss.phase2?8:6;
        for(var vk=0;vk<vn;vk++){var va=boss.ang+vk*(Math.PI*2/vn);run.bullets.push({eb:1,x:boss.x,y:boss.y+10,vx:Math.cos(va)*2.1*VS,vy:Math.sin(va)*2.1*VS+0.35*VS,dmg:1});}
        if(boss.vol===2){var vba=Math.atan2(run.py-boss.y,run.px-boss.x);run.bullets.push({eb:1,x:boss.x,y:boss.y+14,vx:Math.cos(vba)*3.6*VS,vy:Math.sin(vba)*3.6*VS,dmg:1});}
      }else{ /* Gate Warden: 3-way spread */
        boss.fire=Math.max(24,58-run.stage*4);
        for(var k=-1;k<=1;k++){run.bullets.push({eb:1,x:boss.x,y:boss.y+22,vx:k*1.6,vy:3.2*VS,dmg:1});}
      }
      if(boss.phase2)boss.fire*=0.6;
      boss.fire*=diffCfg().fire;
    }
  }
  /* laser beam damage */
  if(powerKind==='laser'){run.laserT-=dt;if(run.laserT<=0){run.laserT=5;for(var le=run.enemies.length-1;le>=0;le--){var len=run.enemies[le];if(Math.abs(len.x-run.px)<22&&len.y<run.py){len.hp-=2;len.flash=4;burst(len.x,len.y,'#4cc9f0',3);if(len.hp<=0)killEnemy(len,len.x,len.y);}}}if(boss&&Math.abs(boss.x-run.px)<22){boss.hp-=0.6;boss.flash=3;}}
  /* enemies */
  for(var e=run.enemies.length-1;e>=0;e--){
    var en=run.enemies[e];en.t+=dt;en.y+=en.vy*slowMult*dt;if(en.flash>0)en.flash-=dt;
    if(en.pattern==='sine')en.x+=Math.sin(en.t*en.freq)*en.amp*0.05;
    else if(en.pattern==='swoop')en.x+=en.dir*1.1*dt;
    else if(en.pattern==='dive')en.x+=Math.max(-1.9,Math.min(1.9,(run.px-en.x)*0.03))*dt;
    else if(en.pattern==='hover'){if(en.y>118*VS){en.vy=0;en.fire-=dt;if(en.fire<=0){en.fire=95;var ga=Math.atan2(run.py-en.y,run.px-en.x);run.bullets.push({eb:1,x:en.x,y:en.y+10,vx:Math.cos(ga)*3.1*VS,vy:Math.sin(ga)*3.1*VS,dmg:1});sfx('tap');}}}
    else if(en.pattern==='bomber'){if(en.y>70&&en.y<H*0.62){en.fire-=dt;if(en.fire<=0){en.fire=110;run.bullets.push({eb:1,mine:1,x:en.x,y:en.y+14,vx:0,vy:1.1*VS,dmg:1});}}}
    else if(en.pattern==='raider'){en.x+=en.dir*3.2*dt;if(en.x<30||en.x>W-30){en.dir=-en.dir;en.y+=10;}}
    else if(en.pattern==='weave')en.x+=Math.sin(en.t*en.freq*2.2)*en.amp*0.11;
    else if(en.pattern==='charge')en.x+=Math.max(-3.4,Math.min(3.4,(run.px-en.x)*0.06))*dt;
    else if(en.pattern==='sentinel'){if(en.y>118*VS){en.vy=0;en.fire-=dt;if(en.fire<=0){en.fire=120;var sga=Math.atan2(run.py-en.y,run.px-en.x);for(var sc2=-1;sc2<=1;sc2++)run.bullets.push({eb:1,x:en.x,y:en.y+10,vx:Math.cos(sga+sc2*0.22)*2.9*VS,vy:Math.sin(sga+sc2*0.22)*2.9*VS,dmg:1});sfx('tap');}}}
    else if(en.pattern==='miniboss'){
      if(en.charging){en.chargeT-=dt;en.x+=Math.max(-4.4,Math.min(4.4,(run.px-en.x)*0.08))*dt;if(en.chargeT<=0){en.charging=false;en.vy=0;float(en.x,en.y-18,'EXPOSED','#ffd166');}}
      else if(en.y>150*VS){en.vy=0;en.fire-=dt;if(en.fire<=0){en.fire=95;
        if(en.phase===0){en.phase=1;var mga=Math.atan2(run.py-en.y,run.px-en.x);for(var m=-2;m<=2;m++)run.bullets.push({eb:1,x:en.x,y:en.y+10,vx:Math.cos(mga+m*0.14)*3.1*VS,vy:Math.sin(mga+m*0.14)*3.1*VS,dmg:1});float(en.x,en.y-18,'VOLLEY','#ff7a4d');sfx('tap');}
        else{en.phase=0;en.charging=true;en.chargeT=42;en.vy=3.6*VS;float(en.x,en.y-18,'CHARGE!','#ff7a4d');shake(5);}
      }}
    }
    if(en.hunter&&en.y>60&&en.y<H*0.82){en.hfire=(en.hfire||70)-dt;if(en.hfire<=0){en.hfire=85;var hga=Math.atan2(run.py-en.y,run.px-en.x);run.bullets.push({eb:1,x:en.x,y:en.y+8,vx:Math.cos(hga)*2.8*VS,vy:Math.sin(hga)*2.8*VS,dmg:1});}}
    if(en.x<16||en.x>W-16)en.dir=-en.dir;
    if(en.y>H+30){run.enemies.splice(e,1);run.waveEscaped=(run.waveEscaped||0)+1;if(run.mode!=='bossrush'&&!run.bossActive&&(run.waveKills+run.waveEscaped)>=run.waveTarget)nextWave();continue}
    if(run.inv<=0&&Math.hypot(en.x-run.px,en.y-run.py)<en.r+10){hurtPlayer();burst(en.x,en.y,'#ff9f2e',12);run.enemies.splice(e,1);continue}
    for(var s=run.bullets.length-1;s>=0;s--){var bb=run.bullets[s];if(bb.eb)continue;var py=bb.y-bb.vy*dt;if(segHit(bb.x-bb.vx*dt,py,bb.x,bb.y,en.x,en.y,en.r+4)){if(en.uid==null)en.uid=uidc++;bb.hit=bb.hit||{};if(bb.hit[en.uid])continue;if(en.shield>0){en.shield--;en.flash=5;float(en.x,en.y-14,'SHIELD','#4cc9f0');burst(bb.x,bb.y,'#4cc9f0',6);if(bb.pierce>0){bb.pierce--;bb.hit[en.uid]=1;}else{run.bullets.splice(s,1);}break;}var bd=bb.dmg;if(runCrit()&&rng()<runCrit()){bd*=2;float(en.x,en.y-14,'CRIT','#ffd166');}en.hp-=bd;en.flash=6;if(bb.pierce>0){bb.pierce--;bb.hit[en.uid]=1;if(en.hp<=0)killEnemy(en,en.x,en.y);else burst(bb.x,bb.y,'#9fe6ff',4);}else{run.bullets.splice(s,1);if(en.hp<=0)killEnemy(en,en.x,en.y);else burst(bb.x,bb.y,'#9fe6ff',4);}break;}}
  }
  /* boss bullets vs boss handled via shared hit below */
  if(boss){
    for(var s2=run.bullets.length-1;s2>=0;s2--){var b2=run.bullets[s2];if(b2.eb)continue;var py2=b2.y-b2.vy*dt;if(segHit(b2.x-b2.vx*dt,py2,b2.x,b2.y,boss.x,boss.y,boss.r+4)){var bd2=b2.dmg;if(runCrit()&&rng()<runCrit()){bd2*=2;float(boss.x,boss.y-20,'CRIT','#ffd166');}boss.hp-=bd2;boss.flash=6;run.bullets.splice(s2,1);burst(b2.x,b2.y,'#ffd166',3)}}
    if(run.inv<=0&&Math.hypot(boss.x-run.px,boss.y-run.py)<boss.r+13)hurtPlayer();
    if(boss.hp<=0)killBoss();
  }
  /* drops */
  for(var d=run.drops.length-1;d>=0;d--){
    var dr=run.drops[d];dr.y+=1.3*VS*dt;
    if(runMagnet()){var mx=run.px-dr.x,my=run.py-dr.y,md=Math.hypot(mx,my)||1;if(md<150+runMagnet()*30){dr.x+=mx/md*(2.2+runMagnet()*0.6)*dt;dr.y+=my/md*(2.2+runMagnet()*0.6)*dt}}
    if(dr.y>H+16){run.drops.splice(d,1);continue}
    if(Math.hypot(dr.x-run.px,dr.y-run.py)<36){
      if(dr.type==='health'){run.health=Math.min(9,run.health+1);float(dr.x,dr.y,'+1 HP','#7CFC00');}
      else if(dr.type==='credit'){addCredits(dr.v,dr.x,dr.y);}
      else{
        if(dr.w==='shield'){run.shield=Math.max(run.shield,1);}
        else if(dr.w==='nova'){/* Nova Bomb: nuke all on-screen enemies */
          var toKill=run.enemies.slice();shake(22);
          for(var nk=0;nk<toKill.length;nk++)killEnemy(toKill[nk],toKill[nk].x,toKill[nk].y,true);
          burst(W/2,H/2,'#ff4d5e',80);deathRing(W/2,H/2,'#ff4d5e',W*0.7);
          if(boss){boss.hp=Math.max(1,boss.hp-40);boss.flash=20;burst(boss.x,boss.y,'#ff4d5e',40);}
        }
        else if(dr.w==='emp'){powerKind='emp';powerTimer=220;for(var ebx=run.bullets.length-1;ebx>=0;ebx--){if(run.bullets[ebx].eb){burst(run.bullets[ebx].x,run.bullets[ebx].y,'#7ef0ff',6);run.bullets.splice(ebx,1);}}shake(14);float(W/2,H*0.35,'EMP BLAST','#7ef0ff');}
        else if(dr.w==='laser'){powerKind='laser';powerTimer=280;run.laserT=0;}
        else if(dr.w==='slow'){powerKind='slow';powerTimer=360;}
        else{powerKind=dr.w;powerTimer=440;}
        run.runPower++;meta.quests.powerups=Math.max(meta.quests.powerups||0,run.runPower);float(dr.x,dr.y,dr.label,dr.c);run.lastPower={w:dr.w,label:dr.label,c:dr.c};
      }
      sfx('win');run.drops.splice(d,1);
    }
  }
  /* the "eb" boss bullets live in run.bullets too; update all non-player ones */
  for(var eb=run.bullets.length-1;eb>=0;eb--){var ebl=run.bullets[eb];if(!ebl.eb)continue;
    var dnBlocked=false;for(var dni=0;dni<run.drones.length;dni++){if(Math.hypot(ebl.x-run.drones[dni].x,ebl.y-run.drones[dni].y)<22){dnBlocked=true;burst(ebl.x,ebl.y,'#7fe3f2',5);break;}}
    if(dnBlocked){run.bullets.splice(eb,1);continue;}
    var ebSpd=(diffCfg().bspd||1)*(1+Math.min(0.45,Math.max(0,run.stage-1)*0.03));
    ebl.x+=ebl.vx*dt*ebSpd;ebl.y+=ebl.vy*dt*ebSpd;if(ebl.y>H+16||ebl.x<-16||ebl.x>W+16){run.bullets.splice(eb,1);continue}if(run.inv<=0&&Math.hypot(ebl.x-run.px,ebl.y-run.py)<16){hurtPlayer();run.bullets.splice(eb,1)}}
  for(var p=run.parts.length-1;p>=0;p--){var pa=run.parts[p];pa.x+=pa.vx*dt;pa.y+=pa.vy*dt;pa.vy+=0.05*dt;pa.life-=dt;if(pa.life<=0)run.parts.splice(p,1)}
  for(var f=run.floats.length-1;f>=0;f--){var fa=run.floats[f];fa.y-=0.7*dt;fa.life-=dt;if(fa.life<=0)run.floats.splice(f,1)}
  resolveBlasts();
  for(var bi=run.blasts.length-1;bi>=0;bi--){run.blasts[bi].life-=dt;if(run.blasts[bi].life<=0)run.blasts.splice(bi,1);}
  if(run.rings)for(var ri=run.rings.length-1;ri>=0;ri--){var rg=run.rings[ri];rg.r+=(rg.maxR-rg.r)*0.22*dt;rg.life-=dt;if(rg.life<=0)run.rings.splice(ri,1);}
  scrollBg(dt,1+run.stage*0.04);
  if(run.shakeT>0){run.shakeT-=dt;if(run.shakeT<=0)run.shakeMag=0}
  hud();
}
function killEnemy(en,x,y,noBlast){
  var idx=run.enemies.indexOf(en);if(idx>=0)run.enemies.splice(idx,1);
  var col=en.kind==='ufo'?'#7fe07f':en.kind==='dart'?'#ffd166':en.kind==='purp'?'#e96fe9':en.kind==='diver'?'#ff5030':en.kind==='gunner'?'#4fd6a0':en.kind==='splitter'?'#7a7a90':en.kind==='bomber'?'#c88a2a':en.kind==='raider'?'#ff4455':en.kind==='cruiser'?'#2a6aaa':en.kind==='weaver'?'#e040a0':en.kind==='charger'?'#ff8c1a':en.kind==='sentinel'?'#1f8fa0':en.kind==='miniboss'?'#ff7a4d':'#4a8aff';
  burst(x,y,col,en.kind==='miniboss'?90:en.kind==='cruiser'?60:en.kind==='splitter'?42:22);
  deathRing(x,y,col,en.kind==='miniboss'?100:en.kind==='cruiser'?72:en.kind==='splitter'?56:36);
  if(killSfxT<=0){sfx('kill');killSfxT=3;}
  if(!noBlast&&upLv('explosive'))run.blasts.push({x:x,y:y,r:hasEvo('nova')?84:60,dmg:upLv('explosive'),life:16,resolved:false});
  var pts=en.kind==='miniboss'?300:en.kind==='cruiser'?200:en.kind==='sentinel'?160:en.kind==='splitter'?150:en.kind==='bomber'?100:en.kind==='gunner'?90:en.kind==='raider'?70:en.kind==='diver'?60:en.kind==='orb'?80:en.kind==='weaver'?55:en.kind==='charger'?55:40;
  var gained=Math.round(pts*addCombo(x,y));run.score+=gained;float(x,y,'+'+gained,'#bfe9ff');
  var crMult=run.waveMod&&run.waveMod.id==='bonus'?2:1;
  var kc=(en.kind==='miniboss'?45:en.kind==='cruiser'?35:en.kind==='sentinel'?28:en.kind==='splitter'?22:en.kind==='bomber'?16:en.kind==='raider'?12:en.kind==='orb'?14:en.kind==='weaver'?10:en.kind==='charger'?10:8)*crMult;run.killCredits=(run.killCredits||0)+kc;addCredits(kc);
  if(en.kind==='splitter'){run.waveTarget=Math.min(40,run.waveTarget+2);for(var sc=0;sc<2;sc++){run.enemies.push({kind:'ufo',pattern:'swoop',x:Math.max(24,Math.min(W-24,x+(sc?26:-26))),y:y,vy:1.4,t:0,hp:1,r:hitR(SPR.ufo),spr:SPR.ufo,dir:sc?1:-1,amp:24,freq:0.03,fire:80});}}
  meta.quests.kills++;run.waveKills++;run.kills++;
  if(upLv('vampire')&&run.health<9&&rng()<upLv('vampire')*0.08){run.health++;float(x,y,'+1 HP','#7CFC00');}
  var luck=upLv('luck')*0.06,roll=rng();
  var darkZone=run.waveMod&&run.waveMod.id==='dark';
  if(!darkZone&&roll<0.14+luck)run.drops.push({x:x,y:y,type:'health'});
  else if(roll<(darkZone?0.42:0.3)+luck)run.drops.push({x:x,y:y,type:'credit',v:25});
  else if(roll<(darkZone?0.50:0.36)+luck){var pw=[['rapid','RAPID','#ffd166'],['spread','SPREAD','#7ef27e'],['shield','SHIELD','#4cc9f0'],['nova','NOVA BOMB','#ff4d5e'],['emp','EMP BLAST','#7ef0ff'],['laser','LASER','#4cc9f0'],['slow','TIME SLOW','#c060ff'],['triple','TRIPLE FIRE','#ff9933'],['overdrive','OVERDRIVE','#ff4d5e'],['frost','CRYO BLAST','#88ddff'],['double','DOUBLE CR','#ffd166']][(rng()*11)|0];run.drops.push({x:x,y:y,type:'power',w:pw[0],label:pw[1],c:pw[2]});}
  qUpdate();
  if(run.mode!=='bossrush'&&!run.bossActive&&(run.waveKills+run.waveEscaped)>=run.waveTarget)nextWave();
}
/* A987 explosive rounds: blasts are queued on kill and resolved after the entity
   loops so splicing enemies can never skip or double-process one. */
function resolveBlasts(){
  for(var b=0;b<run.blasts.length;b++){
    var bl=run.blasts[b];if(bl.resolved)continue;bl.resolved=true;burst(bl.x,bl.y,'#ffb03a',16);
    var hits=[];for(var i=0;i<run.enemies.length;i++){var en=run.enemies[i];if(Math.hypot(en.x-bl.x,en.y-bl.y)<bl.r)hits.push(en);}
    for(var h=0;h<hits.length;h++){var e2=hits[h];e2.hp-=bl.dmg;if(e2.hp<=0)killEnemy(e2,e2.x,e2.y,true);else burst(e2.x,e2.y,'#ffd166',4);}
  }
}
function nextWave(){
  run.waveKills=0;run.waveEscaped=0;run.wave++;meta.quests.waves++;run.waveTarget=Math.min(60,Math.round(10+run.stage*2.4+run.wave*2.6));
  /* roll a wave modifier on ~40% of waves (not wave 1) */
  run.waveMod=null;
  if(run.wave>1&&rng()<0.4){run.waveMod=WAVE_MODS[(rng()*WAVE_MODS.length)|0];float(W/2,H*0.45,run.waveMod.name,run.waveMod.col);float(W/2,H*0.5,run.waveMod.tag,run.waveMod.col);shake(6);}
  var bonus=15+run.wave*5;if(run.waveHits===0){var fb=30+run.wave*10;bonus+=fb;float(W/2,H*0.5,'FLAWLESS +'+fb,'#ffd166');}run.waveHits=0;run.waveCredits=(run.waveCredits||0)+bonus;addCredits(bonus,W/2,H*0.6);float(W/2,H*0.6-22,'WAVE BONUS','#ffd166');
  var bossNext=run.wave%4===0&&!run.bossActive;
  /* A3363: one station shop per stage, on the boss wave. Shops open after the
     last normal wave and the boss launches when the player departs. */
  run.pendingBoss=false;
  var firstShop=!meta.firstShopDone&&run.mode==='classic'&&run.stage===1&&run.wave===2&&!run.bossActive;
  if(bossNext){run.pendingBoss=true;openShop('Station shop open. Stage '+run.stage+', boss on depart.');}
  else if(firstShop){meta.firstShopDone=true;saveMeta();openShop('Wave '+run.wave+' begins. First shop open, take a look.');}
  else if(run.wave===3&&!run.bossActive){spawnMiniBoss();announce('Wave '+run.wave+' begins. Mini-boss incoming.');}
  else announce('Wave '+run.wave+' begins. Stage '+run.stage+'.');
  qUpdate();
}
function nextThreat(stage){
  if(stage===2)return 'NEW THREAT: DIVERS AND WEAVERS';
  if(stage===3)return 'NEW THREAT: PURPLE RAIDERS';
  if(stage===4)return 'NEW THREAT: GUNNERS AND CHARGERS';
  if(stage===5)return 'NEW THREAT: SPLITTERS';
  if(stage===6)return 'NEW THREAT: BOMBERS';
  if(stage===7)return 'NEW THREAT: SENTINELS AND RAIDERS';
  if(stage===8)return 'NEW THREAT: CRUISERS';
  return 'HOLD THE LINE';
}
function showIntro(main,sub){run.introMain=main;run.introSub=sub||'';run.introT=170;}
function killBoss(){
  var bx=boss.x,by=boss.y,bt=boss.type||0;
  var bossCol=bt===1?'#c060ff':bt===2?'#3fae3f':bt===3?'#e09000':bt===4?'#2a9ac0':bt===5?'#8a42ff':'#e04040';
  burst(bx,by,bossCol,90);deathRing(bx,by,bossCol,120);var bCr=150+run.stage*60;run.bossCredits=(run.bossCredits||0)+bCr;addCredits(bCr,bx,by);
  run.score+=1200+run.stage*400;float(bx,by,'BOSS DOWN!','#ffd166');
  run.beat=BOSS_NAME[bt]+' DEFEATED!';run.beatT=130;announce(BOSS_NAME[bt]+' defeated. Stage '+run.stage+'.');
  meta.quests.bosses++;meta.quests.bestStage=Math.max(meta.quests.bestStage||0,run.stage);boss=null;run.bossActive=false;
  run.stage++;run.wave=1;run.waveKills=0;run.waveTarget=Math.min(32,10+run.stage*2);
  showIntro('STAGE '+run.stage,nextThreat(run.stage));sfx('win');shake(16);qUpdate();
  /* Boss Rush still opens the shop between bosses; leaveShop spawns the next one. */
  if(run.mode==='bossrush')openShop();
}
/* ============================ ROGUELIKE RUN ============================
   A1527: after every wave the run pauses and the station shop opens so run
   credits can be spent mid-run. The loop freezes (render only) until the
   player departs. Permanent ship upgrades live on the main menu instead. */
function nearestTarget(x,y){var best=null,bd=1e9,i;for(i=0;i<run.enemies.length;i++){var e=run.enemies[i],d=Math.hypot(e.x-x,e.y-y);if(d<bd){bd=d;best=e;}}if(boss){var db=Math.hypot(boss.x-x,boss.y-y);if(db<bd){bd=db;best=boss;}}return best;}
function applyRunUpgrade(id){
  run.runUps[id]=(run.runUps[id]||0)+1;
  run.upCount=(run.upCount||0)+1;
  /* A3363: levelling takes longer. A run level now needs two upgrades. */
  run.level=1+Math.floor(run.upCount/2);
  if(id==='shield')run.shield=Math.min(shieldMax(),(run.shield||0)+1);
  if(id==='life')run.health=Math.min(9,run.health+1);
  if(id==='drone')run.drones.push({ang:(run.drones.length*2.1),r:30+run.drones.length*11,fire:24,x:run.px,y:run.py});
  checkEvolutions();
}
function showPauseMenu(){var p=document.getElementById('pauseOverlay');if(p)p.classList.remove('hidden');renderMute();renderSettings();}
function hidePauseMenu(){var p=document.getElementById('pauseOverlay');if(p)p.classList.add('hidden');}
function resumeGame(){run.paused=false;hidePauseMenu();lastT=0;updatePauseBtn();}
function pauseModalOpen(){var s=document.getElementById('shopOverlay');return !!(s&&!s.classList.contains('hidden'));}
function updatePauseBtn(){var b=document.getElementById('pauseBtn');if(b){b.textContent=(run&&run.paused)?'Resume':'Pause';b.style.display=(run&&!run.over)?'':'none';}var c=document.getElementById('cbBtn');if(c)c.style.display=(run&&!run.over)?'':'none';}
function togglePause(){if(!run||run.over||pauseModalOpen())return;if(run.paused)resumeGame();else{run.paused=true;lastT=0;updatePauseBtn();showPauseMenu();}sfx('tap');}
function quitToTitle(){if(!run)return;run.over=true;cancelAnimationFrame(raf);run.paused=false;hidePauseMenu();document.getElementById('shopOverlay').classList.add('hidden');showMenuMain();document.getElementById('titleFont').style.display='';document.getElementById('overlay').classList.remove('hidden');updatePauseBtn();renderTitleStats();announce('Run ended. Title screen.');}
function toggleMute(){meta.mute=!meta.mute;saveMeta();renderMute();if(!meta.mute)sfx('tap');}
function setMode(m){if(MODE_IDS.indexOf(m)<0)m='classic';meta.mode=m;saveMeta();renderModes();renderDaily();sfx('tap');announce('Mode: '+MODES[m].name+'.');}
function cycleDiff(){var i=DIFF_IDS.indexOf(meta.diff);if(i<0)i=1;meta.diff=DIFF_IDS[(i+1)%DIFF_IDS.length];saveMeta();renderDiff();sfx('tap');}
function helpOpen(){var h=document.getElementById('helpOverlay');return !!(h&&!h.classList.contains('hidden'));}
function toggleHelp(force){var h=document.getElementById('helpOverlay');if(!h)return;var show=typeof force==='boolean'?force:!helpOpen();h.classList.toggle('hidden',!show);sfx('tap');}
var REROLL_COST=20;
function openShop(msg){
  if(run.over||run.paused)return;
  rollShop();
  run.paused=true;lastT=0;updatePauseBtn();
  renderShop();
  document.getElementById('shopOverlay').classList.remove('hidden');
  announce(msg||('Station shop open. '+run.credits+' credits.'));
  sfx('win');
}
function rollShop(){
  var pool=SHOP_POOL.slice();shopStock=[];
  while(shopStock.length<5&&pool.length){var i=(rng()*pool.length)|0;shopStock.push({item:pool[i],sold:false});pool.splice(i,1);}
  /* A3363: shops are rarer now, so guarantee an affordable pick when possible. */
  var affordable=false,cheapest=null,cheapAffordable=null,k;
  for(k=0;k<shopStock.length;k++){if(shopStock[k].item.cost<=run.credits)affordable=true;}
  if(!affordable){
    for(k=0;k<SHOP_POOL.length;k++){var c=SHOP_POOL[k];if(!cheapest||c.cost<cheapest.cost)cheapest=c;if(c.cost<=run.credits&&(!cheapAffordable||c.cost<cheapAffordable.cost))cheapAffordable=c;}
    var pick=cheapAffordable||cheapest,exists=false;
    if(pick){for(k=0;k<shopStock.length;k++){if(shopStock[k].item.id===pick.id){exists=true;break;}}}
    if(pick&&!exists&&shopStock.length)shopStock[shopStock.length-1]={item:pick,sold:false};
  }
}
function renderShop(){
  var el=document.getElementById('shopList');if(!el)return;
  el.innerHTML='';document.getElementById('shopCredits').textContent=run.credits;
  var waveHint=document.createElement('div');waveHint.className='shop-hint';waveHint.style.cssText='font-size:11px;color:#8fe36a;text-align:center;padding:4px 0 8px;opacity:0.8;';waveHint.textContent='Stage '+run.stage+' - shop open before the boss. Spend up!';el.appendChild(waveHint);
  shopStock.forEach(function(s,idx){
    var row=document.createElement('div');row.className='shop-row';
    row.innerHTML='<div><b>'+s.item.name+'</b><small>'+s.item.desc+'</small></div>';
    var btn=document.createElement('button');btn.type='button';btn.className='buy';
    btn.textContent=s.sold?'SOLD':(s.item.cost+' cr');
    btn.disabled=s.sold||run.credits<s.item.cost;
    btn.onclick=function(){buyShop(idx);};
    row.appendChild(btn);el.appendChild(row);
  });
  var rb=document.getElementById('shopReroll');if(rb){rb.textContent='Reroll ('+REROLL_COST+' cr)';rb.disabled=run.credits<REROLL_COST;}
}
function buyShop(idx){
  var s=shopStock[idx];if(!s||s.sold||run.credits<s.item.cost)return;
  run.credits-=s.item.cost;
  if(s.item.id==='heal')run.health=Math.min(9,run.health+1);else if(s.item.id==='reload'){if(run.lastPower){powerKind=run.lastPower.w;powerTimer=400;float(run.px,run.py-30,run.lastPower.label+' RELOAD',run.lastPower.c);sfx('win');}}else applyRunUpgrade(s.item.id);
  s.sold=true;renderShop();renderCredits();sfx('win');
}
function rerollShop(){
  if(run.credits<REROLL_COST)return;
  run.credits-=REROLL_COST;rollShop();renderShop();renderCredits();sfx('tap');
}
function leaveShop(){
  document.getElementById('shopOverlay').classList.add('hidden');
  resumeGame();
  if(run.mode==='bossrush'&&!run.bossActive&&!run.over){spawnBoss();return;}
  /* A3363: the pre-boss shop launches the boss as soon as you depart. */
  if(run.pendingBoss&&!run.bossActive&&!run.over){run.pendingBoss=false;spawnBoss();}
}
function hurtPlayer(){
  run.combo=0;run.comboT=0;
  if(run.zen){run.inv=70;burst(run.px,run.py,'#7ef0ff',18);float(run.px,run.py-20,'ZEN','#7ef0ff');return;}
  if(shieldOn()){run.shield=Math.max(0,run.shield-1);run.inv=70;burst(run.px,run.py,'#4cc9f0',22);float(run.px,run.py,'SHIELD','#4cc9f0');try{navigator.vibrate&&navigator.vibrate(20)}catch(e){}return}
  run.health--;run.inv=110;run.hitFlash=14;run.waveHits=(run.waveHits||0)+1;burst(run.px,run.py,'#ff4d5e',44);shake(18);sfx('bad');try{navigator.vibrate&&navigator.vibrate(35)}catch(e){};
  if(run.health<=0){
    if(!run.reviveUsed&&(HULLS[meta.hull]||HULLS[0]).bonus&&(HULLS[meta.hull]||HULLS[0]).bonus.revive){run.reviveUsed=true;run.health=1;run.inv=200;burst(run.px,run.py,'#ff8833',60);deathRing(run.px,run.py,'#ff8833',80);float(run.px,run.py-30,'PHOENIX REVIVE!','#ff8833');shake(14);sfx('boss');return;}
    /* Ad-rewarded continue: one chance per run, only when JVDS.ads is wired
       (arcade app, native build). Pauses the field and shows the offer; the
       Yes/No buttons wire up at the bottom of the file alongside other menus.
       On the public website window.JVDS.ads is undefined and this falls
       through to the normal end-run, so the game plays identically there. */
    if(!run.adRevived&&window.JVDS&&window.JVDS.ads&&window.JVDS.ads.isAvailable()){run.adRevived=true;offerAdRevive();return;}
    endRun(false);
  }
}
/* ----- render ----- */
function drawSpr(sp,cx,cy){var w=sp.width*SS,h=sp.height*SS;ctx.drawImage(sp,Math.round(cx-w/2),Math.round(cy-h/2),w,h)}
/* A1629 perf: background gradients are built once and reused (in local space,
   then translated into place) so low-end devices stop allocating several radial
   gradients every frame. They are rebuilt only when an object respawns. */
var gradBuilds=0,vigGrad=null,vigKey='',edgeVig=null,edgeVigKey='';
function nebGrad(ne){if(!ne.g||ne.gr!==ne.r){var g=ctx.createRadialGradient(0,0,ne.r*0.05,0,0,ne.r);g.addColorStop(0,hexA(ne.c,1));g.addColorStop(0.45,hexA(ne.c,0.75));g.addColorStop(1,hexA(ne.c,0));ne.g=g;ne.gr=ne.r;gradBuilds++;}return ne.g;}
function planetGrad(pl){if(!pl.g||pl.gr!==pl.r){var g=ctx.createRadialGradient(-pl.r*0.32,-pl.r*0.32,pl.r*0.1,0,0,pl.r);g.addColorStop(0,pl.hi);g.addColorStop(0.55,pl.c);g.addColorStop(1,'#05070d');pl.g=g;pl.gr=pl.r;gradBuilds++;}return pl.g;}
function render(){
  ctx.setTransform(vsScale,0,0,vsScale,0,0);
  if(run.shakeMag)ctx.translate(rnd(-run.shakeMag,run.shakeMag),rnd(-run.shakeMag,run.shakeMag));
  ctx.fillStyle='#05070d';ctx.fillRect(-20,-20,W+40,H+40);
  var stageTints=['rgba(0,0,0,0)','rgba(30,0,50,0.06)','rgba(0,20,50,0.07)','rgba(50,10,0,0.07)','rgba(0,40,20,0.08)','rgba(60,0,20,0.09)'];if(run.stage>0){ctx.globalAlpha=1;ctx.fillStyle=stageTints[run.stage%stageTints.length]||'rgba(40,0,60,0.1)';ctx.fillRect(-20,-20,W+40,H+40);}
  for(var nb=0;nb<bg.neb.length;nb++){var ne=bg.neb[nb];var ng=nebGrad(ne);ctx.globalAlpha=ne.a;ctx.save();ctx.translate(ne.x,ne.y);ctx.fillStyle=ng;ctx.beginPath();ctx.arc(0,0,ne.r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=ne.a*0.55;ctx.beginPath();ctx.arc(0,0,ne.r*0.28,0,Math.PI*2);ctx.fill();ctx.restore();}
  ctx.globalAlpha=1;
  if(bg.acc){for(var ai2=0;ai2<bg.acc.length;ai2++){var ac2=bg.acc[ai2];ctx.globalAlpha=0.55;ctx.fillStyle=ac2.c;ctx.fillRect(ac2.x|0,ac2.y|0,ac2.s,ac2.s);}ctx.globalAlpha=1;}
  for(var pp=0;pp<bg.planets.length;pp++){var pl=bg.planets[pp];
    if(pl.ring){ctx.globalAlpha=0.45;ctx.strokeStyle=pl.hi;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(pl.x,pl.y,pl.r*1.5,pl.r*0.5,0.5,0,Math.PI*2);ctx.stroke();}
    var pg=planetGrad(pl);ctx.globalAlpha=1;ctx.save();ctx.translate(pl.x,pl.y);ctx.fillStyle=pg;ctx.beginPath();ctx.arc(0,0,pl.r,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  /* shooting star comets */
  if(!reduceMotion){for(var ci2=0;ci2<bg.comets.length;ci2++){var cm2=bg.comets[ci2];var ca=cm2.life/cm2.maxLife;ctx.globalAlpha=ca*0.85;ctx.strokeStyle=cm2.c;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(cm2.x,cm2.y);ctx.lineTo(cm2.x-cm2.vx*cm2.len*0.12,cm2.y-cm2.vy*cm2.len*0.12);ctx.stroke();}ctx.globalAlpha=1;}
  drawStars(bg.far);drawStars(bg.mid);drawStars(bg.near);
  ctx.globalAlpha=1;
  /* drops */
  for(var d=0;d<run.drops.length;d++){var dr=run.drops[d];var dpulse=0.45+0.35*Math.sin(nowMs*0.005+d*1.9);ctx.globalAlpha=dpulse;ctx.strokeStyle=dr.type==='health'?'#7CFC00':dr.type==='power'?'#4cc9f0':'#ffd166';ctx.lineWidth=2;ctx.beginPath();ctx.arc(dr.x,dr.y,14+4*Math.sin(nowMs*0.007+d),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;if(dr.type==='health')drawSpr(SPR.plus,dr.x,dr.y);else if(dr.type==='power')drawSpr(SPR.star,dr.x,dr.y);else{ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(dr.x,dr.y,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7a5200';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillText('C',dr.x,dr.y+4)}}
  /* enemies */
  for(var e=0;e<run.enemies.length;e++){var en=run.enemies[e];drawSpr(en.spr,en.x,en.y);if(en.shield>0){ctx.globalAlpha=0.35+0.2*Math.abs(Math.sin(nowMs*0.008+e));ctx.strokeStyle='#4cc9f0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(en.x,en.y,en.r+8,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}if(en.flash>0){var ew=en.spr.width*SS,eh=en.spr.height*SS;ctx.globalAlpha=Math.min(0.85,en.flash/6*0.85);ctx.fillStyle='#fff';ctx.fillRect(Math.round(en.x-ew/2),Math.round(en.y-eh/2),ew,eh);ctx.globalAlpha=1;}if(en.pattern==='hover'&&en.fire<18){ctx.globalAlpha=0.45+0.55*Math.abs(Math.sin(en.t*0.7));ctx.strokeStyle='#4fd6a0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(en.x,en.y,en.r+10,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}if(en.maxhp>1&&en.hp>0&&en.hp<en.maxhp){var bw2=28,bx2=en.x-bw2/2,by2=en.y+en.r+4;ctx.fillStyle='#1a1a2a';ctx.fillRect(bx2,by2,bw2,4);ctx.fillStyle=en.hp/en.maxhp>0.5?'#7CFC00':'#ff4d5e';ctx.fillRect(bx2,by2,bw2*(en.hp/en.maxhp),4);}}
  /* boss (with an attack telegraph ring in the last ~0.3s before it fires) */
  if(boss){var tel=boss.fire<18&&boss.y>=90*VS;if(tel){
    if(boss.type===1){/* Nova Spinner: show outgoing ray directions */ctx.globalAlpha=0.5;ctx.strokeStyle='#c060ff';ctx.lineWidth=2;for(var rkt=0;rkt<8;rkt++){var rat=boss.ang+rkt*Math.PI/4;ctx.beginPath();ctx.moveTo(boss.x,boss.y);ctx.lineTo(boss.x+Math.cos(rat)*60,boss.y+Math.sin(rat)*60);ctx.stroke();}ctx.globalAlpha=1;}
    else if(boss.type===2){/* Swarm Hive: aim line to player */ctx.globalAlpha=0.5;ctx.strokeStyle='#3fae3f';ctx.lineWidth=1.5;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(boss.x,boss.y+18);ctx.lineTo(run.px,run.py);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;}
    else if(boss.type===3){/* Solar Striker: 4-spoke preview */ctx.globalAlpha=0.5;ctx.strokeStyle='#e09000';ctx.lineWidth=2;for(var st4=0;st4<4;st4++){var sa4=boss.ang+st4*Math.PI/2;ctx.beginPath();ctx.moveTo(boss.x,boss.y);ctx.lineTo(boss.x+Math.cos(sa4)*56,boss.y+Math.sin(sa4)*56);ctx.stroke();}ctx.globalAlpha=1;}
    else if(boss.type===4){/* Ion Serpent: fan preview toward the ship */ctx.globalAlpha=0.5;ctx.strokeStyle='#2a9ac0';ctx.lineWidth=2;var ba4=Math.atan2(run.py-boss.y,run.px-boss.x);for(var ik4=0;ik4<5;ik4++){var ia4=ba4+Math.sin(boss.t*0.07+ik4*0.9)*0.32;ctx.beginPath();ctx.moveTo(boss.x,boss.y+14);ctx.lineTo(boss.x+Math.cos(ia4)*54,boss.y+14+Math.sin(ia4)*54);ctx.stroke();}ctx.globalAlpha=1;}
    else if(boss.type===5){/* Void Prism: hex-ring preview */ctx.globalAlpha=0.5;ctx.strokeStyle='#8a42ff';ctx.lineWidth=2;var vn5=boss.phase2?8:6;for(var vk5=0;vk5<vn5;vk5++){var va5=boss.ang+vk5*(Math.PI*2/vn5);ctx.beginPath();ctx.moveTo(boss.x,boss.y);ctx.lineTo(boss.x+Math.cos(va5)*58,boss.y+Math.sin(va5)*58);ctx.stroke();}ctx.globalAlpha=1;}
    else{ctx.globalAlpha=0.45+0.55*Math.abs(Math.sin(boss.t*0.7));ctx.strokeStyle='#ff4d5e';ctx.lineWidth=3;ctx.beginPath();ctx.arc(boss.x,boss.y,boss.r+16,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
  }
    if(boss.phase2){ctx.globalAlpha=0.3+0.25*Math.abs(Math.sin(nowMs*0.006));ctx.strokeStyle='#ff1a1a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(boss.x,boss.y,boss.r+28+6*Math.abs(Math.sin(nowMs*0.008)),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
    var bsp=BOSS_SPR[boss.type||0];drawSpr(bsp,boss.x,boss.y);if(boss.flash>0){var bw=bsp.width*SS,bh=bsp.height*SS;ctx.globalAlpha=Math.min(0.8,boss.flash/6*0.8);ctx.fillStyle='#fff';ctx.fillRect(Math.round(boss.x-bw/2),Math.round(boss.y-bh/2),bw,bh);ctx.globalAlpha=1;}ctx.fillStyle='#2a0505';ctx.fillRect(boss.x-84,boss.y-78,168,11);ctx.fillStyle=(boss.type===1?'#c060ff':boss.type===2?'#3fae3f':boss.type===3?'#e09000':boss.type===4?'#2a9ac0':boss.type===5?'#8a42ff':'#ff4d5e');ctx.fillRect(boss.x-84,boss.y-78,168*Math.max(0,boss.hp/boss.maxhp),11)}
  /* player bullets: paired cyan orbs with glow trail */
  for(var b=0;b<run.bullets.length;b++){var sb=run.bullets[b];
    if(!sb.eb){ctx.globalAlpha=0.18;ctx.fillStyle='#8fe6ff';ctx.beginPath();ctx.arc(sb.x,sb.y,10,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    if(sb.eb){
      if(sb.mine){ctx.fillStyle='#8a5a1e';ctx.beginPath();ctx.arc(sb.x,sb.y,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#3a2408';ctx.lineWidth=2;for(var mk=0;mk<6;mk++){var mka=mk*Math.PI/3;ctx.beginPath();ctx.moveTo(sb.x+Math.cos(mka)*5,sb.y+Math.sin(mka)*5);ctx.lineTo(sb.x+Math.cos(mka)*9,sb.y+Math.sin(mka)*9);ctx.stroke();}ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(sb.x,sb.y,2.4,0,Math.PI*2);ctx.fill();continue;}
      if(meta.cb){ctx.save();ctx.translate(sb.x,sb.y);ctx.rotate(Math.PI/4);ctx.fillStyle='#ff4d5e';ctx.fillRect(-6,-6,12,12);ctx.fillStyle='#05070d';ctx.fillRect(-2.5,-2.5,5,5);ctx.restore();continue;}
      ctx.fillStyle='#ff4d5e';ctx.beginPath();ctx.arc(sb.x,sb.y,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2a0505';ctx.beginPath();ctx.arc(sb.x,sb.y,3.5,0,Math.PI*2);ctx.fill();continue;
    }
    if(meta.cb){ctx.fillStyle='#8fe6ff';ctx.strokeStyle='#0a2a33';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(sb.x-3,sb.y,4,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(sb.x+3,sb.y,4,0,Math.PI*2);ctx.fill();ctx.stroke();continue;}
    ctx.fillStyle='#8fe6ff';ctx.beginPath();ctx.arc(sb.x-3,sb.y,4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(sb.x+3,sb.y,4,0,Math.PI*2);ctx.fill();}
  /* laser beam */
  if(powerKind==='laser'){var la=Math.min(1,powerTimer/280);ctx.globalAlpha=la*0.9;ctx.strokeStyle='#4cc9f0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(run.px,run.py-24);ctx.lineTo(run.px,0);ctx.stroke();ctx.globalAlpha=la*0.35;ctx.strokeStyle='#ffffff';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(run.px,run.py-24);ctx.lineTo(run.px,0);ctx.stroke();ctx.globalAlpha=1;}
  /* slow tint overlay */
  if(powerKind==='slow'){ctx.globalAlpha=0.12;ctx.fillStyle='#c060ff';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
  if(powerKind==='frost'){ctx.globalAlpha=0.15;ctx.fillStyle='#88ddff';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
  if(powerKind==='overdrive'){ctx.globalAlpha=0.08+0.06*Math.abs(Math.sin(nowMs*0.008));ctx.fillStyle='#ff4400';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
  if(powerKind==='emp'){ctx.globalAlpha=0.05+0.05*Math.abs(Math.sin(nowMs*0.01));ctx.fillStyle='#7ef0ff';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
  /* hit flash: full-screen red burst when player takes damage */
  if(run.hitFlash>0){ctx.globalAlpha=Math.min(0.48,run.hitFlash/14*0.48);ctx.fillStyle='#ff0000';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
  /* player + flame */
  if(!(run.inv>0&&Math.floor(run.inv/5)%2===0)){var fl=run.flame<3?run.py+14:run.py+19;ctx.fillStyle=run.flame<3?'#ff8c1a':'#ffd166';ctx.fillRect(run.px-6,fl,12,7);drawSpr(SHIPS[meta.hull]||SHIPS[0],run.px,run.py);}
  if(shieldOn()||run.shield>0){ctx.strokeStyle='#4cc9f0';ctx.lineWidth=3;ctx.beginPath();ctx.arc(run.px,run.py,30,0,Math.PI*2);ctx.stroke()}
  /* A987 wingman drones + explosive blast rings */
  for(var dnr=0;dnr<run.drones.length;dnr++){var drn=run.drones[dnr];ctx.strokeStyle='#7fe3f2';ctx.lineWidth=1;ctx.beginPath();ctx.arc(drn.x,drn.y,16,0,Math.PI*2);ctx.stroke();drawSpr(SPR.orb,drn.x,drn.y);}
  for(var blr=0;blr<run.blasts.length;blr++){var blp=run.blasts[blr];ctx.globalAlpha=Math.max(0,blp.life/16)*0.7;ctx.strokeStyle='#ffb03a';ctx.lineWidth=3;ctx.beginPath();ctx.arc(blp.x,blp.y,blp.r*(1-blp.life/16),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
  /* death rings */
  if(run.rings){for(var rrd=0;rrd<run.rings.length;rrd++){var rg2=run.rings[rrd];ctx.globalAlpha=Math.max(0,rg2.life/rg2.maxLife)*0.75;ctx.strokeStyle=rg2.col;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(rg2.x,rg2.y,rg2.r,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;}
  if(run.hint>0){ctx.globalAlpha=Math.min(1,run.hint/70);ptext(ctx,'DRAG ANYWHERE TO FLY',W/2,H*0.8,2,'#bfe9ff','#04070c','center');ctx.globalAlpha=1}
  if(run.paused&&!pauseModalOpen()){ctx.fillStyle='rgba(3,6,12,.72)';ctx.fillRect(0,0,W,H);ptext(ctx,'PAUSED',W/2,H*0.4,3,'#7CFC00','#04070c','center');ptext(ctx,'DRAG OR ARROW KEYS TO FLY',W/2,H*0.47,1,'#bfe9ff','#04070c','center');ptext(ctx,'GUNS FIRE ON THEIR OWN',W/2,H*0.495,1,'#bfe9ff','#04070c','center');ptext(ctx,'GREEN = HEALTH   BLUE = POWER',W/2,H*0.52,1,'#8fe36a','#04070c','center');ptext(ctx,'PRESS P OR TAP PAUSE TO RESUME',W/2,H*0.575,1,'#7CFC00','#04070c','center');}
  /* particles */
  for(var p=0;p<run.parts.length;p++){var pa=run.parts[p];ctx.globalAlpha=Math.max(0,pa.life/42);ctx.fillStyle=pa.c;ctx.fillRect(pa.x|0,pa.y|0,3,3)}ctx.globalAlpha=1;
  /* floats */
  for(var f=0;f<run.floats.length;f++){var fa=run.floats[f];ctx.globalAlpha=Math.max(0,fa.life/38);ptext(ctx,fa.t,fa.x,fa.y,1,fa.c,'#05070d','center')}ctx.globalAlpha=1;
  /* A1617 low-health warning vignette (gradient cached per field size). */
  if(run.health<=1&&!run.over){var vk=W+'x'+H;if(vigKey!==vk){vigGrad=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.24,W/2,H/2,Math.max(W,H)*0.62);vigGrad.addColorStop(0,'rgba(255,0,40,0)');vigGrad.addColorStop(1,'rgba(255,0,40,1)');vigKey=vk;}ctx.globalAlpha=0.22+0.2*Math.abs(Math.sin(nowMs*0.004));ctx.fillStyle=vigGrad;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
  /* A1617 wave-1 onboarding: a short Pip banner plus a legend, non-blocking. */
  if(run.tut>0)drawTutorial();
  /* A1629 story beats surface in-canvas while immersive (the DOM strip is hidden). */
  if(document.documentElement.classList.contains('jvds-immersive')&&run.beatT>0){ctx.globalAlpha=Math.min(1,run.beatT/50);ptext(ctx,run.beat,W/2,H*0.2,1,'#bfe9ff','#04070c','center');ctx.globalAlpha=1;}
  if(run.introT>0)drawIntro();
  /* permanent edge vignette */
  var evk=W+'x'+H;if(edgeVigKey!==evk){edgeVig=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.3,W/2,H/2,Math.max(W,H)*0.72);edgeVig.addColorStop(0,'rgba(0,0,0,0)');edgeVig.addColorStop(1,'rgba(0,0,0,0.72)');edgeVigKey=evk;}ctx.globalAlpha=1;ctx.fillStyle=edgeVig;ctx.fillRect(0,0,W,H);
  /* retro scanlines */
  if(!reduceMotion){ctx.globalAlpha=0.05;ctx.fillStyle='#000';for(var sl=0;sl<H;sl+=3){ctx.fillRect(0,sl,W,1);}ctx.globalAlpha=1;}
  /* In-canvas HUD bar: SCORE top-left, HEALTH top-right, WAVE/STAGE below-left.
     In immersive mode this is the only HUD, inset below the shell Exit control
     so it never sits under the button. */
  var pad=7,s=2,sp=6*s,hudY=document.documentElement.classList.contains('jvds-immersive')?Math.round(48/Math.max(0.35,cssScale)):pad;
  var hc=!!meta.contrast,hl=hc?'#ffffff':'#7CFC00',hw=hc?'#ffffff':'#8fe36a',hv=hc?'#ffffff':'#ff4d5e',hb=hc?'#ffffff':'#4cc9f0';
  ptext(ctx,'SCORE',pad,hudY,s,hl,'#04070c');
  ptext(ctx,String(run.score),pad+ptextW('SCORE',s)+sp,hudY,s,'#ffffff','#04070c');
  var lw2=ptextW('HEALTH',s),nw2=ptextW(String(run.health),s),x1=W-pad-(lw2+sp+nw2);
  ptext(ctx,'HEALTH',x1,hudY,s,hl,'#04070c');
  ptext(ctx,String(run.health),x1+lw2+sp,hudY,s,hv,'#04070c');
  ptext(ctx,'WAVE '+run.wave+'  STAGE '+run.stage+'  LVL '+(run.level||1),pad,hudY+16,s,hw,'#04070c');
  var wp=run.waveTarget?Math.min(1,(run.waveKills+run.waveEscaped)/run.waveTarget):0,pw=118;
  ctx.fillStyle='#12301a';ctx.fillRect(pad,hudY+27,pw,4);
  ctx.fillStyle=run.bossActive?'#ff4d5e':'#7CFC00';ctx.fillRect(pad,hudY+27,Math.round(pw*wp),4);
  if(run.bossActive)ptext(ctx,'BOSS',pad+pw+6,hudY+25,1,hc?'#ffffff':'#ff4d5e','#04070c');
  var bl=buildLabel();if(bl)ptext(ctx,bl,pad,hudY+37,1,hb,'#04070c');
  if(run.waveMod)ptext(ctx,run.waveMod.tag,W-pad,hudY+16,1,hc?'#ffffff':run.waveMod.col,'#04070c','right');
  if((run.combo||0)>=1){var cm=Math.round(comboMult()*10)/10;ptext(ctx,'COMBO x'+cm,W/2,hudY,2,hc?'#ffffff':(cm>=2?'#ffd166':cm>=1.5?'#ff9f2e':'#7CFC00'),'#04070c','center');var cbw=60,cbx=W/2-cbw/2,cby=hudY+16;ctx.fillStyle='#1a2a1a';ctx.fillRect(cbx,cby,cbw,4);ctx.fillStyle=cm>=2?'#ffd166':cm>=1.5?'#ff9f2e':'#7CFC00';ctx.fillRect(cbx,cby,cbw*Math.min(1,(run.combo%5)/5),4);}
  ctx.setTransform(vsScale,0,0,vsScale,0,0);
}
/* A1617 wave-1 onboarding: a Pip banner with a three-row legend that fades out. */
function drawTutorial(){
  var a=Math.min(1,run.tut/60);ctx.globalAlpha=a;
  var cx=W/2,pw=Math.min(W-48,380),ph=138,px=cx-pw/2,py=H*0.27;
  ctx.fillStyle='rgba(6,12,22,.84)';ctx.strokeStyle='#1e5a72';ctx.lineWidth=1;ctx.beginPath();ctx.rect(px,py,pw,ph);ctx.fill();ctx.stroke();
  ptext(ctx,'PIP SAYS: DRAG ANYWHERE TO FLY',cx,py+13,1,'#7CFC00','#04070c','center');
  var rows=[['ufo','SHOOT THE SWARM'],['plus','GRAB GREEN = HEALTH'],['star','GRAB BLUE = POWER']];
  for(var i=0;i<rows.length;i++){var yy=py+52+i*30;var sp=SPR[rows[i][0]],sw=sp.width*2,sh=sp.height*2;ctx.drawImage(sp,px+24,yy-sh/2,sw,sh);ptext(ctx,rows[i][1],px+54,yy-7,2,'#bfe9ff','#04070c');}
  ctx.globalAlpha=1;
}
/* A1629 stage intro: a short card naming the next threat, non-blocking. */
function drawIntro(){
  var a=Math.min(1,run.introT/50);ctx.globalAlpha=a;
  var cx=W/2,by=H*0.42,pw=Math.min(W-60,380),px=cx-pw/2;
  ctx.fillStyle='rgba(6,12,22,.84)';ctx.strokeStyle='#1e5a72';ctx.lineWidth=1;ctx.beginPath();ctx.rect(px,by-26,pw,76);ctx.fill();ctx.stroke();
  ptext(ctx,run.introMain,cx,by-10,3,'#7CFC00','#04070c','center');
  if(run.introSub)ptext(ctx,run.introSub,cx,by+30,1,'#bfe9ff','#04070c','center');
  ctx.globalAlpha=1;
}
function ptextW(str,s){return Math.max(0,String(str).length*6*s-s);}
function pnumW(v,s){return String(v).length*6*s}
/* Update: event announcements take priority over the once-a-second state read. */
function announce(t){try{var ae=document.getElementById('jvds-announce');if(ae)ae.textContent=t;if(run)run.a11yHold=100;}catch(e){}}
var _hudCache={};
function hud(){
  var set=function(id,v){var el=document.getElementById(id);if(!el)return;if(_hudCache[id]===v)return;_hudCache[id]=v;el.textContent=v;};
  set('hScore',run.score.toLocaleString());set('hStage',run.stage);set('hWave',run.wave);set('hLives',run.health);set('hCredits',run.credits);set('hBest',(window.GameSystem?window.GameSystem.getBestScore('nova-siege'):0).toLocaleString());storyScore();
  /* A1629 screen readers: a throttled polite announcement of the live run state. */
  if(run.a11yHold>0)run.a11yHold-=1;
  else{a11yT-=1;if(a11yT<=0){a11yT=60;var ae=document.getElementById('jvds-announce');if(ae)ae.textContent='Score '+run.score+'. Health '+run.health+'. Wave '+run.wave+'. Stage '+run.stage+'.';}}
}
/* ============================ UI ============================ */
document.querySelectorAll('.tab').forEach(function(t){t.onclick=function(){document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('active')});document.querySelectorAll('.tabpane').forEach(function(x){x.classList.remove('active')});t.classList.add('active');document.getElementById('pane-'+t.dataset.tab).classList.add('active');if(t.dataset.tab==='up')renderUpgrades();if(t.dataset.tab==='quest')renderQuests();if(t.dataset.tab==='skin')renderSkins();sfx('tap');}});
function renderCredits(){document.getElementById('credBank').textContent=meta.credits.toLocaleString();if(document.getElementById('hCredits'))document.getElementById('hCredits').textContent=(run?run.credits:0);}
function renderUpgrades(){var el=document.getElementById('upList');el.innerHTML='';UPGRADES.forEach(function(u){var lvl=meta.up[u.id]||0,maxed=lvl>=u.max,cost=maxed?0:u.cost(lvl);var row=document.createElement('div');row.className='up-row';var pips='';for(var i=0;i<u.max;i++)pips+='<span class="pip '+(i<lvl?'on':'')+'"></span>';row.innerHTML='<div><b>'+u.name+'</b><small>'+u.info+'</small><div class="pips">'+pips+'</div></div>';var btn=document.createElement('button');btn.type='button';btn.className='buy';btn.textContent=maxed?'MAX':(cost+' cr');btn.disabled=maxed||meta.credits<cost;btn.onclick=function(){if(meta.credits>=cost&&!maxed){meta.credits-=cost;meta.up[u.id]=lvl+1;saveMeta();renderUpgrades();renderCredits();sfx('win');document.getElementById('quote').textContent=u.name+' upgraded to level '+(lvl+1)+'.';}};row.appendChild(btn);el.appendChild(row);});}
function renderQuests(){var el=document.getElementById('questList');el.innerHTML='';QUESTS.forEach(function(q){var cur=Math.min(q.goal,meta.quests[q.key]||0),done=!!meta.completed[q.id]||cur>=q.goal,pct=Math.round(cur/q.goal*100);var row=document.createElement('div');row.className='quest-row '+(done?'done':'');row.innerHTML='<b>'+(done?'[X] ':'[ ] ')+q.name+'</b><small>'+q.text+'</small>'+(done?'<small>Reward banked: '+q.reward+' cr</small>':'<div class="meter"><span style="width:'+pct+'%"></span></div><small>'+cur+' / '+q.goal+'</small>');el.appendChild(row);});}
function qUpdate(){var changed=false;QUESTS.forEach(function(q){if(meta.completed[q.id])return;if((meta.quests[q.key]||0)>=q.goal){meta.completed[q.id]=true;meta.credits+=q.reward;changed=true;try{var pp=window.playerProfile;if(pp&&pp.addXP)pp.addXP(Math.round(q.reward/2),'game:nova-siege-quest');}catch(e){}if(run&&!run.over)float(W/2,140,'QUEST: '+q.name+' +'+q.reward+'cr','#7CFC00');announce('Quest complete: '+q.name+'. +'+q.reward+' credits.');}});if(changed){saveMeta();renderQuests();renderCredits();}}
function renderSkins(){var el=document.getElementById('skinList');el.innerHTML='';HULLS.forEach(function(h,idx){var owned=h.cost===0||meta.hulls.indexOf(idx)>=0;var d=document.createElement('div');d.className='skin '+(meta.hull===idx?'sel':'')+(owned?'':' locked');var sc=document.createElement('canvas');sc.width=SHIP_ROWS[0].length;sc.height=SHIP_ROWS.length;sc.getContext('2d').drawImage(SHIPS[idx],0,0);d.appendChild(sc);if(!owned){var c=document.createElement('span');c.className='cost';c.textContent=h.cost;d.appendChild(c);}d.title=h.name+' - '+h.perk+(owned?'':' - '+h.cost+' cr');d.onclick=function(){if(owned){meta.hull=idx;saveMeta();renderSkins();document.getElementById('skinInfo').textContent=h.name+' hull equipped. '+h.perk+'.';sfx('win');}else if(meta.credits>=h.cost){meta.credits-=h.cost;meta.hulls.push(idx);meta.hull=idx;saveMeta();renderSkins();renderCredits();document.getElementById('skinInfo').textContent=h.name+' hull unlocked and equipped! '+h.perk+'.';sfx('win');}else{document.getElementById('skinInfo').textContent='You need '+(h.cost-meta.credits)+' more credits for the '+h.name+' hull ('+h.perk+').';}};el.appendChild(d);});}
/* A1527: the main menu (title screen and death screen) is where permanent ship
   upgrades live now; the play field owns the whole screen during a run. */
function showMenuMain(){var m=document.getElementById('menuMain'),p=document.getElementById('menuPanel');if(m)m.classList.remove('hidden');if(p)p.classList.add('hidden');}
function openMenu(){var m=document.getElementById('menuMain'),p=document.getElementById('menuPanel');if(m)m.classList.add('hidden');if(p)p.classList.remove('hidden');renderUpgrades();renderQuests();renderSkins();renderCredits();sfx('tap');}
function closeMenu(){showMenuMain();sfx('tap');}
/* A1629 colourblind bullet-shape toggle (auto-on when the OS asks for contrast). */
function renderCB(){var b=document.getElementById('cbBtn');if(!b)return;b.textContent='Bullet shapes: '+(meta.cb?'On':'Off');b.setAttribute('aria-pressed',meta.cb?'true':'false');}
function toggleCB(){meta.cb=!meta.cb;saveMeta();renderCB();sfx('tap');}
/* ============================ INPUT ============================ */
function canvasX(clientX){var r=cv.getBoundingClientRect();return (clientX-r.left)/r.width*W}
function canvasY(clientY){var r=cv.getBoundingClientRect();return (clientY-r.top)/r.height*H}
function clampPY(v){return Math.max(H*0.18,Math.min(H-34,v))}
var stage=document.querySelector('.stage-wrap');
function dragStart(e){if(e.target&&e.target.closest&&e.target.closest('button,a,input,select,textarea,label,.overlay'))return;e.preventDefault();drag.active=true;drag.sx=canvasX(e.clientX);drag.sy=canvasY(e.clientY);drag.ox=run.px;drag.oy=run.py;drag.tx=run.px;drag.ty=run.py;try{stage.setPointerCapture(e.pointerId)}catch(x){}}
function dragMove(e){if(!drag.active)return;drag.tx=Math.max(20,Math.min(W-20,drag.ox+(canvasX(e.clientX)-drag.sx)));drag.ty=meta.oneHand?clampPY(H-80):clampPY(drag.oy+(canvasY(e.clientY)-drag.sy))}
function dragEnd(){drag.active=false}
stage.addEventListener('pointerdown',dragStart);
stage.addEventListener('pointermove',dragMove);
stage.addEventListener('pointerup',dragEnd);
stage.addEventListener('pointercancel',dragEnd);
window.addEventListener('keydown',function(e){
  var k=(e.key||'').toLowerCase();
  if(k==='arrowleft'||k==='a')keys.left=1;
  if(k==='arrowright'||k==='d')keys.right=1;
  if(k==='arrowup'||k==='w')keys.up=1;
  if(k==='arrowdown'||k==='s')keys.down=1;
  if(k==='arrowleft'||k==='arrowright'||k==='arrowup'||k==='arrowdown'||k===' ')e.preventDefault();
  if(k==='p'||k===' ')togglePause();
  if(k==='escape'){
    if(helpOpen())toggleHelp(false);
    else if(pauseModalOpen())leaveShop();
    else if(!document.getElementById('menuPanel').classList.contains('hidden'))closeMenu();
    else if(run&&!run.over)togglePause();
  }
});
window.addEventListener('keyup',function(e){
  var k=(e.key||'').toLowerCase();
  if(k==='arrowleft'||k==='a')keys.left=0;
  if(k==='arrowright'||k==='d')keys.right=0;
  if(k==='arrowup'||k==='w')keys.up=0;
  if(k==='arrowdown'||k==='s')keys.down=0;
});
document.addEventListener('visibilitychange',function(){
  if(!document.hidden)return;
  if(run&&!run.over){saveLastRun();saveMeta();if(!run.paused&&!pauseModalOpen()){run.paused=true;lastT=0;updatePauseBtn();showPauseMenu();}}
});
window.addEventListener('pagehide',function(){if(run&&!run.over){saveLastRun();saveMeta();}});
document.getElementById('startBtn').onclick=function(){
  if(helpOpen())toggleHelp(false);
  var go=function(){storyBegin();startRun();};
  /* Interstitial between runs only: first launch of a session runs straight.
     The facade enforces its own cooldown + session warm-up, so we just call
     it and continue regardless of outcome. On the public site this is a
     straight no-op (window.JVDS.ads is undefined). */
  if((meta.quests&&meta.quests.runs>0)&&window.JVDS&&window.JVDS.ads&&window.JVDS.ads.isAvailable()){
    try{window.JVDS.ads.interstitial('nova-siege-run-start').then(go).catch(go);}catch(e){go();}
  } else { go(); }
};
/* Ad-rewarded continue button handlers. The overlay element itself is
   injected by nova-siege.html; these handlers wire its two buttons. The
   existence check lets the game still boot on older site builds that
   haven't been re-deployed with the new overlay. */
var adReviveYesEl=document.getElementById('adReviveYes');
if(adReviveYesEl)adReviveYesEl.onclick=function(){
  if(!window.JVDS||!window.JVDS.ads||!window.JVDS.ads.isAvailable()){hideAdRevive();endRun(false);return;}
  adReviveYesEl.disabled=true;adReviveYesEl.textContent='Loading ad\u2026';
  window.JVDS.ads.rewarded('nova-siege-continue',function(granted){
    hideAdRevive();
    if(granted)resumeAfterAdRevive();
    else endRun(false);
  });
};
var adReviveNoEl=document.getElementById('adReviveNo');
if(adReviveNoEl)adReviveNoEl.onclick=function(){hideAdRevive();endRun(false);};
/* Prestige button: trades all current credits for a permanent +5% earn
   bonus per level. Confirms before wiping credits. Hulls and upgrades
   stay, so only the credit bank resets. */
var prestigeBtnEl=document.getElementById('prestigeBtn');
if(prestigeBtnEl)prestigeBtnEl.onclick=function(){
  if(meta.credits<PRESTIGE_THRESHOLD){sfx('tap');return;}
  var next=(meta.prestige|0)+1;
  var msg='Trade '+meta.credits.toLocaleString()+' credits for Prestige '+next+'?\n\nYour hulls and upgrades stay. All credits go back to zero, and every future credit earns +'+(next*5)+'% from now on.';
  if(!window.confirm(msg)){return;}
  meta.prestige=next;meta.credits=0;saveMeta();
  renderUpgrades();renderCredits();renderTitleStats();renderSkins();
  sfx('boss');
};
document.getElementById('menuUpBtn').onclick=openMenu;
document.getElementById('menuBack').onclick=closeMenu;
document.getElementById('shopLeave').onclick=leaveShop;
document.getElementById('shopReroll').onclick=rerollShop;
document.getElementById('pauseBtn').onclick=togglePause;
document.getElementById('runCardBtn').onclick=downloadRunCard;
document.getElementById('cbBtn').onclick=toggleCB;
document.querySelectorAll('.modebtn').forEach(function(b){b.onclick=function(){setMode(b.dataset.mode);};});
document.getElementById('diffBtn').onclick=cycleDiff;
document.getElementById('helpBtn').onclick=function(){toggleHelp(true);};
document.getElementById('helpClose').onclick=function(){toggleHelp(false);};
document.getElementById('pauseResume').onclick=function(){resumeGame();sfx('tap');};
document.getElementById('pauseRestart').onclick=function(){startRun();};
document.getElementById('pauseMute').onclick=toggleMute;
document.getElementById('pauseShake').onclick=function(){toggleSetting('shake');};
document.getElementById('pauseContrast').onclick=function(){toggleSetting('contrast');};
document.getElementById('pauseOne').onclick=function(){toggleSetting('oneHand');};
document.getElementById('pauseQuit').onclick=quitToTitle;
/* ============================ BOOT ============================ */
function drawTitle(){var tcanvas=document.getElementById('titleFont'),tc=tcanvas.getContext('2d');tc.clearRect(0,0,tcanvas.width,tcanvas.height);var ol='#04120a';ptext(tc,'NOVA',tcanvas.width/2,10,6,'#7CFC00',ol,'center');ptext(tc,'SIEGE',tcanvas.width/2,58,6,'#7CFC00',ol,'center');ptext(tc,"PIP'S ARCADE REMASTER",tcanvas.width/2,118,2,'#8fe36a',ol,'center');}
drawTitle();
renderUpgrades();renderQuests();renderSkins();renderCredits();renderTitleStats();renderCB();
run={score:0,stage:1,wave:1,health:baseHealth(),credits:0,px:W/2,py:H-80,over:true,hint:0,combo:0,comboT:0,bestCombo:0,bullets:[],enemies:[],drops:[],parts:[],floats:[],flame:0,shakeT:0,shakeMag:0,inv:0,bossActive:false,pendingBoss:false,shield:0,runPower:0,kills:0,waveKills:0,waveEscaped:0,waveTarget:6,fireT:0,runUps:{},evos:[],tut:0,beat:'',beatT:0,introMain:'',introSub:'',introT:0,paused:false,drones:[],level:1,upCount:0,blasts:[],rings:[],waveMod:null,laserT:0,mode:meta.mode||'classic',seed:null,dailyKey:'',zen:(meta.mode==='zen'),a11yHold:0};
window.__nova={get run(){return run},get meta(){return meta},get boss(){return boss},get sprites(){return SPR},get ships(){return SHIPS},get bg(){return bg},get bossType(){return boss?boss.type:null},get enemyKinds(){return run.enemies.map(function(e){return e.kind})},get stage(){return run.stage},get scale(){return vsScale},get lw(){return LW},get lh(){return H},get sprZoom(){return SS},get cssScale(){return cssScale},get hulls(){return HULLS},get combo(){return run.combo||0},get comboMult(){return comboMult()},get bossFire(){return boss?boss.fire:null},get runUps(){return run.runUps},get tutorialActive(){return !!(run&&run.tut>0)},get evolutions(){return (run&&run.evos)?run.evos.slice():[]},get reduceMotion(){return reduceMotion},get buildLabel(){return buildLabel()},makeRunCard:function(){return makeRunCard().toDataURL('image/png')},get lastRunSaved(){try{return !!localStorage.getItem(LASTKEY)}catch(e){return false}},get paused(){return !!run.paused},get menuOpen(){var e=document.getElementById('menuPanel');return !!e&&!e.classList.contains('hidden')},get shopOpen(){var e=document.getElementById('shopOverlay');return !!e&&!e.classList.contains('hidden')},get runCritChance(){return runCrit()},get runPierce(){return runPierce()},get runDamage(){return runDamage()},get runShots(){return runShots()},get runRate(){return runRate()},get runSpeed(){return runSpeed()},get runDrones(){return run.drones.length},get runLevel(){return run.level||1},get blasts(){return run.blasts.length},get gradBuilds(){return gradBuilds},get bossPhase(){return boss?(boss.phase2?2:1):0},get cb(){return !!meta.cb},get beat(){return run?run.beat:''},get beatActive(){return !!(run&&run.beatT>0)},get introActive(){return !!(run&&run.introT>0)},forceBoss:function(){spawnBoss();return boss?boss.type:null},openMenu:function(){openMenu()},closeMenu:function(){return closeMenu()},forceShop:function(){openShop()},forceWave:function(){nextWave()},refreshShop:function(){renderShop()},applyRunUpgrade:function(id){applyRunUpgrade(id);},pickKind:function(){return pickKind();},forceEnd:function(){run.shield=0;run.combo=0;run.health=0;endRun(false);},setSeed:function(n){setSeed(n);return _seed;},get seed(){return _seed;},get mode(){return (run&&!run.over)?run.mode:meta.mode;},get diff(){return meta.diff;},get leaderboard(){return (meta.leaderboard||[]).slice();},get dailyBest(){return meta.dailyBest||0;},get waveProgress(){return run&&run.waveTarget?Math.min(1,(run.waveKills+run.waveEscaped)/run.waveTarget):0;},get waveEscaped(){return (run&&run.waveEscaped)||0;},get shieldMax(){return shieldMax();},get helpOpen(){return helpOpen();},get mute(){return !!meta.mute;},get hullCount(){return HULLS.length;},get powerKind(){return powerKind;},get powerTimer(){return powerTimer;},hurt:function(){hurtPlayer();},spawnOne:function(){spawnEnemy();return run.enemies.length;},setMode:function(m){setMode(m);},cycleDiff:function(){cycleDiff();},toggleMute:function(){toggleMute();},toggleHelp:function(f){toggleHelp(f);}};
hud();
})();
