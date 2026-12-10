const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');
const root = path.join(__dirname, '..');
const port = 19251;
const mime = {'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const server = http.createServer((req,res)=>{let url=decodeURIComponent(req.url.split('?')[0]);if(url==='/')url='/index.html';const file=path.normalize(path.join(root,url));if(!file.startsWith(path.normalize(root))){res.writeHead(403);res.end('Forbidden');return;}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return;}res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream'});res.end(data);});});
function listen(){return new Promise(resolve=>server.listen(port, resolve));}
let failures=0;function check(name, ok, detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
(async()=>{
 await listen();
 const browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error'){const text=m.text();if(!/ERR_NETWORK_ACCESS_DENIED|Failed to load resource/.test(text))errors.push('console: '+text);}});
 await page.setViewport({width:390,height:844,isMobile:true});
 await page.goto(`http://127.0.0.1:${port}/tools/story-editor.html`,{waitUntil:'domcontentloaded',timeout:15000});
 await new Promise(r=>setTimeout(r,1000));
 const flow=await page.evaluate(()=>{
   closeStoryWelcome();
   selectedNode='n2';
   buildEditPanel();
   updateNodeField('text','Ember helps write the first scene.');
   addNode('end');
   const endId=selectedNode;
   updateNodeField('text','The story ends cleanly.');
   selectedNode='n2';
   buildEditPanel();
   updateNodeField('to',endId);
   openPreview();
   previewGo('n2');
   const firstPreview=document.getElementById('previewScene').innerText;
   previewGo(endId);
   const endPreview=document.getElementById('previewScene').innerText;
   saveToSlot(0);
   return {
     typedCard:[...document.querySelectorAll('.story-node')].some(n=>n.innerText.includes('Ember helps write the first scene.')),
     firstPreview:firstPreview.includes('Ember helps write the first scene.'),
     endPreview:endPreview.includes('The story ends cleanly.') && endPreview.includes('The End'),
     savedSlot:(document.getElementById('saveSlots')?.innerText||'').includes('My Story'),
     selectedNode:endId
   };
 });
 const data=await page.evaluate(()=>{
   try{localStorage.setItem('jvds_story_slots', JSON.stringify([{name:'<img src=x onerror=alert(1)>',nodeCount:2,date:'today',data:{nodes:[],chars:[],vars:[]}}])); renderSaveSlots();}catch(e){}
   return {
     title:document.title,
     skipLinks:document.querySelectorAll('.skip-link').length,
     main:!!document.getElementById('main-content'),
     nodes:document.querySelectorAll('.story-node').length,
     nodeList:document.querySelectorAll('.node-list-item').length,
     cleanText:!/â|Ã|ï|�/.test(document.body.innerText),
     previewBtn:[...document.querySelectorAll('button')].some(b=>b.textContent.includes('▶ Preview')),
     exportFns: ['exportJSON','exportScript','exportGodot','exportUnity','copyPlayLink','sendToGameMaker'].every(k=>typeof window[k]==='function'),
      escapedSlot:(document.getElementById('saveSlots')?.textContent||'').includes('<img src=x') && !document.getElementById('saveSlots')?.querySelector('img'),
      keepState:(document.querySelector('[data-keep-pill]')?.textContent||''),
      keepNote:(document.querySelector('[data-keep-state]')?.textContent||''),
      scrollWidth:document.documentElement.scrollWidth,
      clientWidth:document.documentElement.clientWidth
    };
  });
  const mobileFlow=await page.evaluate(()=>{
    const out=[];const rec=(name,cond,detail='')=>out.push({name,ok:!!cond,detail:String(detail)});
    const shown=el=>!!el&&getComputedStyle(el).display!=='none';

    rec('passage button visible on mobile', shown(document.getElementById('storyDrawerBtn')));
    openStoryDrawer();
    const drawer=document.getElementById('storyDrawer');
    rec('passage drawer opens', drawer.classList.contains('open'));
    const count=document.querySelectorAll('#drawerList .drawer-item').length;
    rec('drawer lists every passage', count===nodes.length, count+'/'+nodes.length);
    const item=document.querySelector('#drawerList .drawer-item');
    const itemId=item&&item.dataset.id;
    if(item) item.click();
    rec('picking a passage closes the drawer', !drawer.classList.contains('open'));
    rec('picking a passage selects it', selectedNode===itemId, selectedNode+' vs '+itemId);
    rec('mobile switches to the Edit tab', document.getElementById('bb1').classList.contains('on'));
    const ta=document.querySelector('#bbEditPanel textarea');
    rec('mobile editor uses readable type', ta && parseFloat(getComputedStyle(ta).fontSize)>=13.5, ta?getComputedStyle(ta).fontSize:'no textarea');

    // add-next: one tap makes a connected node to the right
    selectedNode=null;
    addNode('dialogue');
    const base=nodes.find(n=>n.id===selectedNode);
    const before=nodes.length;
    addNextNode('dialogue');
    const added=nodes[nodes.length-1];
    rec('add-next creates a node', nodes.length===before+1);
    rec('add-next connects from the selected node', base&&base.to===added.id, base?base.to+' vs '+added.id:'no base');
    rec('add-next lands to the right', added.x>base.x, added.x+' > '+base.x);
    rec('add-next selects it and opens Edit', selectedNode===added.id && document.getElementById('bb1').classList.contains('on'));
    return out;
  });
  mobileFlow.forEach(r=>check(r.name,r.ok,r.detail));

  check('title loads', data.title.includes('Story Editor'), data.title);
 check('single skip link', data.skipLinks===1, String(data.skipLinks));
 check('main target exists', data.main);
 check('starter nodes render', data.nodes>=1, String(data.nodes));
 check('node list renders', data.nodeList>=1, String(data.nodeList));
 check('visible text has no mojibake', data.cleanText);
 check('preview button clean', data.previewBtn);
 check('export/handoff functions exist', data.exportFns);
 check('authoring flow keeps typed text on node card', flow.typedCard);
 check('preview shows edited dialogue', flow.firstPreview);
 check('preview reaches a clean ending', flow.endPreview);
 check('save slot records the story', flow.savedSlot);
 check('save state is visible and updates', data.keepState==='Kept on this device' && /browser/i.test(data.keepNote), data.keepState);
  check('saved slot name escaped', data.escapedSlot);
  check('mobile does not overflow viewport', data.scrollWidth<=data.clientWidth+2, `${data.scrollWidth}/${data.clientWidth}`);
  // Starter templates, keepsake, accessible labels and the Pip quest
  const extras = await page.evaluate(async () => {
    const origDlgConfirm = JVDSDialog.confirm;
    JVDSDialog.confirm = () => Promise.resolve(true);
    const out = {};
    out.templateBtns = document.querySelectorAll('[data-on="applyStoryTemplate"]').length;
    await applyStoryTemplate('mystery');
    out.mysteryName = storyName;
    out.mysteryNodes = nodes.length;
    out.hasChoice = nodes.some(n => n.type === 'choice');
    await applyStoryTemplate('blank');
    out.blankNodes = nodes.length;
    out.emptyShown = document.getElementById('canvasEmptyState').classList.contains('show');
    await applyStoryTemplate('forest');
    out.forestNodes = nodes.length;
    const nodeEl = document.querySelector('.node-list-item');
    out.nodeRole = nodeEl && nodeEl.getAttribute('role');
    out.connectLabel = document.getElementById('connectBtn').getAttribute('aria-label');
    out.connectPressed = document.getElementById('connectBtn').getAttribute('aria-pressed');
    storyName = 'Keepsake Test';
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {};
    exportJSON();
    HTMLAnchorElement.prototype.click = orig;
    out.keepsake = JSON.parse(localStorage.getItem('jvds_story_keepsake') || '[]');
    out.keepsakeText = document.getElementById('keepsakeList').textContent;
    out.pip = typeof pipQuestCheck === 'function';
    try { localStorage.setItem('jvds_tool_export_story-editor', '1'); } catch (e) {}
    pipQuestCheck();
    out.questDone = /unlocked/i.test(document.getElementById('pipQuestStatus').textContent);
    JVDSDialog.confirm = origDlgConfirm;
    return out;
  });
  check('starter template buttons are present', extras.templateBtns >= 4, String(extras.templateBtns));
  check('mystery template loads with choices', extras.mysteryName === 'The Mystery Door' && extras.mysteryNodes >= 5 && extras.hasChoice, JSON.stringify({ name: extras.mysteryName, nodes: extras.mysteryNodes }));
  check('blank template shows the empty-state prompt', extras.blankNodes === 0 && extras.emptyShown === true);
  check('forest template restores a full story', extras.forestNodes >= 10, String(extras.forestNodes));
  check('toolbar and node list carry accessible labels', extras.connectLabel === 'Connect nodes' && extras.connectPressed === 'false' && extras.nodeRole === 'button', JSON.stringify({ connect: extras.connectLabel, role: extras.nodeRole }));
  check('export records a keepsake', extras.keepsake.some(k => k.title === 'Keepsake Test') && /Keepsake Test/.test(extras.keepsakeText), extras.keepsakeText.slice(0, 60));
  check('Pip quest check is wired', extras.pip);
  check('Pip quest completes after an export', extras.questDone === true);

  // Story Check, duplicate node/branch, play-from-here, stats, keyboard nudge
  const feats = await page.evaluate(async () => {
    const out = {};
    const origDlgConfirm = JVDSDialog.confirm;
    JVDSDialog.confirm = () => Promise.resolve(true);
    await applyStoryTemplate('forest');
    JVDSDialog.confirm = origDlgConfirm;
    out.stats = (document.getElementById('storyStats') || {}).textContent || '';
    out.hasGroup = !!document.querySelector('details.lgroup');
    checkStory();
    out.checkOpened = document.getElementById('checkModal').classList.contains('open');
    out.checkErrors = document.querySelectorAll('#checkResults .check-item.error').length;
    closeModal('checkModal');
    const n2 = nodes.find(n => n.id === 'n2');
    n2.to = 'missing';
    renderAll();
    checkStory();
    out.checkBroken = document.querySelectorAll('#checkResults .check-item.error').length;
    closeModal('checkModal');
    n2.to = 'n3';
    const before = nodes.length;
    duplicateNode('n2');
    out.dupCount = nodes.length - before;
    const dup = nodes.find(n => n.id === selectedNode);
    out.dupNoLink = !!dup && !dup.to && (dup.choices || []).every(c => !c.to);
    out.dupNewId = !!dup && dup.id !== 'n2';
    const before2 = nodes.length;
    duplicateBranch('n2');
    out.branchCount = nodes.length - before2;
    previewFrom('n3');
    out.previewOpen = document.getElementById('previewModal').classList.contains('open');
    out.previewText = (document.getElementById('previewScene') || {}).textContent || '';
    closeModal('previewModal');
    selectNode('n2');
    const x0 = nodes.find(n => n.id === 'n2').x;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    out.nudged = nodes.find(n => n.id === 'n2').x > x0;
    return out;
  });
  check('stats line shows counts', /\d+ passages/.test(feats.stats) && /words/.test(feats.stats), feats.stats);
  check('export panel is collapsible', feats.hasGroup === true);
  check('Story Check opens and reports a clean story', feats.checkOpened === true && feats.checkErrors === 0, JSON.stringify({ opened: feats.checkOpened, errors: feats.checkErrors }));
  check('Story Check finds a broken link', feats.checkBroken >= 1, String(feats.checkBroken));
  check('duplicate node makes an unlinked copy', feats.dupCount === 1 && feats.dupNoLink === true && feats.dupNewId === true, JSON.stringify({ count: feats.dupCount, noLink: feats.dupNoLink, newId: feats.dupNewId }));
  check('duplicate branch copies downstream passages', feats.branchCount >= 2, String(feats.branchCount));
  check('Play from here opens preview at the passage', feats.previewOpen === true && /Wizard|riddle|Halt/.test(feats.previewText), feats.previewText.slice(0, 60));
  check('arrow key nudges the selected passage', feats.nudged === true);

 // A3063: standalone playable HTML export
 const playable = await page.evaluate(async () => {
   nodes = [
     {id:'s1',type:'choice',char:'Ember',text:'Start here.',tag:'',to:'',fx:[],choices:[{text:'Go to the end',to:'e1',cond:null,fx:[]}]},
     {id:'e1',type:'end',char:'Narrator',text:'All done.',tag:'',to:'',fx:[],choices:[]}
   ];
   storyName = 'Playable Test';
   const orig = HTMLAnchorElement.prototype.click;
   let anchor = null;
   HTMLAnchorElement.prototype.click = function(){ anchor = this; };
   exportPlayable();
   HTMLAnchorElement.prototype.click = orig;
   if (!anchor) return {ok:false};
   const res = await fetch(anchor.href);
   return {ok:true, name:anchor.download, text:await res.text()};
 });
 check('playable story exports one HTML file', playable.ok && /-playable\.html$/.test(playable.name||''), playable.name);
 check('playable story is self-contained', !/(?:src|href)\s*=\s*"(?:https?:|\/)/i.test(playable.text||''));
 const playPage = await browser.newPage();
 const playErrors = [];
 playPage.on('pageerror', e => playErrors.push(e.message));
 for (const [width, height] of [[390,844],[1440,900]]) {
   await playPage.setViewport({width,height,isMobile:width===390,hasTouch:width===390});
   await playPage.setContent(playable.text,{waitUntil:'domcontentloaded'});
   const startInfo = await playPage.evaluate(() => ({
     title: document.title,
     text: document.body.innerText,
     overflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
     choices: document.querySelectorAll('.choice').length
   }));
   check('playable opens at '+width, /Playable Test/.test(startInfo.title) && /Start here/.test(startInfo.text) && startInfo.overflow && startInfo.choices>=1, JSON.stringify(startInfo));
   const btn = await playPage.$('.choice');
   if (btn) await btn.click();
   const after = await playPage.evaluate(() => document.body.innerText);
   check('playable reaches an ending at '+width, /The End/.test(after), after.slice(0,80));
   const again = await playPage.$('[data-restart]');
   if (again) await again.click();
   const restarted = await playPage.evaluate(() => document.body.innerText);
   check('playable restarts at '+width, /Start here/.test(restarted));
 }
 check('playable has no runtime errors', playErrors.length===0, playErrors.join(' | '));
 await playPage.close();
 check('zero runtime errors', errors.length===0, errors.join(' | '));
 await browser.close(); server.close();
 if(failures){console.log(`\n${failures} FAILURE(S)`);process.exit(1);} console.log('\nALL STORY EDITOR CHECKS PASSED');
})().catch(e=>{console.error(e);server.close();process.exit(1);});






