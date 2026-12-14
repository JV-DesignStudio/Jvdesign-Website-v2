/* Shared HTTP/smoke runner for converted canvas build-along workshop pages.
   Each tests/<page>-http.js wrapper calls run(page, opts). */
const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.zip':'application/zip'};

async function run(pagePath, opts) {
  opts = opts || {};
  const minSteps = opts.steps || 6;
  let failures=0;
  function check(name,ok,detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
  const server=http.createServer((req,res)=>{
    const u=decodeURIComponent(new URL(req.url,'http://x').pathname);
    const f=path.join(root,u);
    if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('missing '+u);}
    res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});
    fs.createReadStream(f).pipe(res);
  });
  server.listen(0);
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());
    await page.setViewport({width:1440,height:900});
    await page.goto(base+pagePath,{waitUntil:'load'});
    if(await page.$('#cookie-decline'))await page.click('#cookie-decline');
    await page.waitForFunction(()=>window.CW&&document.querySelectorAll('.cw-step').length>0,{timeout:8000});
    const info=await page.evaluate(()=>{
      const frame=document.getElementById('gameFrame');
      return {
        steps:document.querySelectorAll('.cw-step').length,
        activeSteps:document.querySelectorAll('.cw-step.active').length,
        editors:document.querySelectorAll('.cw-editor').length,
        hasFrame:!!frame,
        frameHost:!!(frame&&/canvas-preview\.html/.test(frame.getAttribute('src')||'')),
        xpLabel:(document.getElementById('xpLabel')||{}).textContent||'',
        progressCount:(document.getElementById('progressCount')||{}).textContent||'',
        dashCount:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
        scrollWidth:document.documentElement.scrollWidth
      };
    });
    check('build steps render',info.steps>=minSteps,'steps '+info.steps);
    check('one active step',info.activeSteps===1,'active '+info.activeSteps);
    check('each step has an editor',info.editors===info.steps,'editors '+info.editors);
    check('live canvas iframe is present and rendered',info.hasFrame&&info.frameHost);
    check('XP bar is wired',/XP/.test(info.xpLabel),info.xpLabel);
    check('shared progress counter reads the step total',new RegExp('\\/ '+info.steps+' steps').test(info.progressCount),info.progressCount);
    check('page has no em or en dashes',info.dashCount===0,'dashes '+info.dashCount);
    check('desktop no overflow',info.scrollWidth<=1440+2,info.scrollWidth+'');

    if(/js-breakout-workshop\.html$/.test(pagePath)){
      const inter=await page.evaluate(()=>{
        const s=window.CW_CONFIG.steps[0];
        const ed=document.getElementById('editor-'+s.num);
        const gut=document.getElementById('gutter-'+s.num);
        const play=document.querySelector('.breakout-play-frame');
        const hint=document.getElementById('canvasHint');
        const before=hint?hint.textContent:'';
        const run=document.querySelector('.cw-btn-run');
        if(run)run.click();
        return {
          hasPredict:!!s.predict,
          hasParsons:!!s.parsons,
          predictBlocks:document.querySelectorAll('.cw-predict').length,
          parsonsBlocks:document.querySelectorAll('.cw-parsons').length,
          parsonsLines:document.querySelectorAll('[data-cw-parsons="'+s.num+'"] .cw-parsons-line').length,
          cfgLines:s.parsons?s.parsons.lines.length:0,
          correctInRange:!!(s.predict&&Array.isArray(s.predict.options)&&Number.isInteger(s.predict.correct)&&s.predict.correct>=0&&s.predict.correct<s.predict.options.length),
          studioBlocks:document.querySelectorAll('.cw-studio').length,
          gutterLines:gut?gut.children.length:0,
          editorLines:ed?String(ed.value||'').split('\n').length:0,
          runClicked:!!run,
          hintBefore:before,
          playFrame:!!play,
          playSrc:play?(play.getAttribute('src')||''):''
        };
      });
      await new Promise(r=>setTimeout(r,200));
      const runHint=await page.evaluate(()=>(document.getElementById('canvasHint')||{}).textContent||'');
      check('breakout shows a predict-first prompt',inter.hasPredict&&inter.predictBlocks>=1,'blocks '+inter.predictBlocks);
      check('breakout predict has a valid answer option',inter.correctInRange);
      check('breakout shows a drag-to-order task',inter.hasParsons&&inter.parsonsBlocks>=1&&inter.parsonsLines===inter.cfgLines,'lines '+inter.parsonsLines+'/'+inter.cfgLines);
      check('breakout studio shows numbered lines',inter.studioBlocks>=1&&inter.gutterLines>0&&inter.gutterLines===inter.editorLines,'gutter '+inter.gutterLines+' editor '+inter.editorLines);
      check('breakout Run button re-runs the canvas',inter.runClicked&&/finished step|Running your code/.test(runHint),runHint);
      check('breakout embeds the finished game to play first',inter.playFrame&&/demos\/js-breakout-workshop\.html$/.test(inter.playSrc||''),inter.playSrc||'');
      // A3502: a broken Run must show an error line, and a fix must clear it.
      await page.evaluate(()=>{
        const s=window.CW_CONFIG.steps[0];
        const ta=document.getElementById('editor-'+s.num);
        ta.disabled=false; ta.readOnly=false;
        ta.value='notDefinedAnywhere();';
        const run=document.querySelector('.cw-btn-run');
        if(run)run.click();
      });
      await new Promise(r=>setTimeout(r,900));
      const errState=await page.evaluate(()=>{const h=document.getElementById('canvasHint');return {text:h?h.textContent:'',cls:h?h.className:''};});
      check('breakout Run shows a learner-code error',/cw-hint-error/.test(errState.cls)&&/Error/.test(errState.text),errState.text);
      await page.evaluate(()=>{
        const s=window.CW_CONFIG.steps[0];
        const ta=document.getElementById('editor-'+s.num);
        ta.value=s.solution;
        const run=document.querySelector('.cw-btn-run');
        if(run)run.click();
      });
      await new Promise(r=>setTimeout(r,600));
      const fixedState=await page.evaluate(()=>{const h=document.getElementById('canvasHint');return {text:h?h.textContent:'',cls:h?h.className:''};});
      check('breakout Run clears the error after a fix',!/cw-hint-error/.test(fixedState.cls),fixedState.text);
    }

    if(/pico8-/.test(pagePath)){
      const cta=await page.evaluate(()=>{
        const sections=[...document.querySelectorAll('section[aria-label="Two ways to follow along"]')];
        const top=sections[0];
        const panel=document.getElementById('canvasPanel');
        return {
          sections:sections.length,
          play:!!(top&&top.querySelector('a[href="#canvasPanel"]')),
          studio:!!(top&&top.querySelector('a[href^="pico8-studio.html?game="]')),
          build:[...document.querySelectorAll('span')].filter(s=>(s.textContent||'').trim()==='Now build your own version').length,
          scroll:panel?(getComputedStyle(panel).scrollMarginTop||''):''
        };
      });
      check('two-path CTA present once',cta.sections===1,'count '+cta.sections);
      check('top CTA links canvas and studio',cta.play&&cta.studio,JSON.stringify({play:cta.play,studio:cta.studio}));
      check('bottom build-your-own CTA present',cta.build===1,'count '+cta.build);
      check('canvas panel has a scroll offset',/\d/.test(cta.scroll),cta.scroll);
    }

    if(/gdevelop-/.test(pagePath)){
      const cta=await page.evaluate(()=>{
        const sections=[...document.querySelectorAll('section[aria-label="Two ways to follow along"]')];
        const top=sections[0];
        const panel=document.getElementById('canvasPanel');
        return {
          sections:sections.length,
          play:!!(top&&top.querySelector('a[href="#canvasPanel"]')),
          build:!!(top&&top.querySelector('a[href="https://editor.gdevelop.io"]')),
          bottom:[...document.querySelectorAll('span')].filter(s=>(s.textContent||'').trim()==='Now build your own version').length,
          bottomLink:[...document.querySelectorAll('a[href="https://editor.gdevelop.io"]')].length,
          fullScreen:!!document.querySelector('.ws-two-path-note a[href^="demos/"]'),
          radius:(()=>{const el=document.querySelector('.ws-two-path-card');return el?getComputedStyle(el).borderTopLeftRadius:'0px';})(),
          school:/school and library computer/i.test(document.body.innerText),
          scroll:panel?(getComputedStyle(panel).scrollMarginTop||''):''
        };
      });
      check('two-path CTA present once',cta.sections===1,'count '+cta.sections);
      check('top CTA links canvas and browser editor',cta.play&&cta.build,JSON.stringify({play:cta.play,build:cta.build}));
      check('bottom build-your-own CTA present',cta.bottom===1&&cta.bottomLink>=2,'count '+cta.bottom+' links '+cta.bottomLink);
      check('full-screen finished demo link present',cta.fullScreen);
      check('two-path CTA uses the shared stylesheet',cta.radius!=='0px',cta.radius);
      check('school-computer browser note present',cta.school);
      check('canvas panel has a scroll offset',/\d/.test(cta.scroll),cta.scroll);
    }

    if(/defold-.*-workshop\.html$/.test(pagePath)){
      const cta=await page.evaluate(()=>{
        const sections=[...document.querySelectorAll('section[aria-label="Two ways to follow along"]')];
        const top=sections[0];
        const panel=document.getElementById('canvasPanel');
        return {
          sections:sections.length,
          play:!!(top&&top.querySelector('a[href^="demos/defold-"][href$="-workshop.html"]')),
          build:!!(top&&top.querySelector('a[href="https://defold.com/download/"]')),
          bottom:[...document.querySelectorAll('span')].filter(s=>(s.textContent||'').trim()==='Now build your own version').length,
          bottomLink:[...document.querySelectorAll('a[href="https://defold.com/download/"]')].length,
          school:/school and library computer/i.test(document.body.innerText),
          radius:(()=>{const el=document.querySelector('.ws-two-path-card');return el?getComputedStyle(el).borderTopLeftRadius:'0px';})(),
          scroll:panel?(getComputedStyle(panel).scrollMarginTop||''):''
        };
      });
      check('two-path CTA present once',cta.sections===1,'count '+cta.sections);
      check('top CTA plays the finished demo and links the Defold download',cta.play&&cta.build,JSON.stringify({play:cta.play,build:cta.build}));
      check('bottom build-your-own CTA present',cta.bottom===1&&cta.bottomLink>=2,'count '+cta.bottom+' links '+cta.bottomLink);
      check('two-path CTA uses the shared stylesheet',cta.radius!=='0px',cta.radius);
      check('school-computer browser note present',cta.school);
      check('canvas panel has a scroll offset',/\d/.test(cta.scroll),cta.scroll);
    }

    const before=await page.evaluate(()=>document.getElementById('xpLabel').textContent);
    await page.evaluate(()=>{
      const s=window.CW_CONFIG.steps[0];
      document.getElementById('editor-'+s.num).value=s.solution;
      CW.checkStep(s.num);
      if(s.quiz){CW.selectQuiz(s.num,s.quiz.correct);CW.checkQuiz(s.num);}
    });
    await new Promise(r=>setTimeout(r,300));
    const after=await page.evaluate(()=>({xp:document.getElementById('xpLabel').textContent,count:document.getElementById('progressCount').textContent}));
    check('completing a step awards XP through the shared engine',before!==after.xp,before+' -> '+after.xp);
    check('completing a step advances the shared progress bar',/1 \//.test(after.count),after.count);

    /* Drive EVERY step with its solution (and quiz) and confirm each rendered
       template runs without throwing inside the sandboxed preview iframe. */
    errors.length=0;
    const stepTotal=await page.evaluate(()=>window.CW_CONFIG.steps.length);
    await page.evaluate(()=>{window.__cwQuizDone={};});
    for(let guard=0;guard<stepTotal*8;guard++){
      const complete=await page.evaluate(()=>{
        const t=document.getElementById('progressCount').textContent||'';
        const m=t.match(/(\d+)\s*\/\s*(\d+)/);
        return !!m&&Number(m[1])>=Number(m[2]);
      });
      if(complete)break;
      const progressed=await page.evaluate(()=>{
        const active=document.querySelector('.cw-step.active');
        if(!active)return false;
        const num=Number(active.id.replace('card-',''));
        const step=window.CW_CONFIG.steps.find(s=>s.num===num);
        if(!step)return false;
        const ta=document.getElementById('editor-'+step.num);
        if(!ta)return false;
        ta.disabled=false; ta.readOnly=false;
        ta.value=step.solution;
        window.CW.checkStep(step.num);
        if(step.quiz&&!window.__cwQuizDone[step.num]){
          const opts=document.getElementById('quiz-opts-'+step.num);
          if(opts){
            const els=opts.querySelectorAll('.cw-quiz-opt');
            if(els[step.quiz.correct])els[step.quiz.correct].click();
            window.CW.checkQuiz(step.num);
            window.__cwQuizDone[step.num]=true;
          }
        }
        return true;
      });
      if(!progressed)break;
      await new Promise(r=>setTimeout(r,150));
    }
    await new Promise(r=>setTimeout(r,400));
    const done=await page.evaluate(()=>document.getElementById('progressCount').textContent);
    check('all steps complete when solved',new RegExp(stepTotal+' \\/ '+stepTotal+'|'+stepTotal+' / '+stepTotal).test(done),done);
    check('no runtime errors while running every step template',errors.length===0,errors.join(' | '));

    for(const width of [390,320]){
      await page.setViewport({width,height:844,isMobile:true});
      await page.goto(base+pagePath,{waitUntil:'load'});
      await page.waitForFunction(()=>window.CW,{timeout:8000});
      const over=await page.evaluate(()=>document.documentElement.scrollWidth);
      check('no overflow at '+width+'px',over<=width+2,over+'');
    }
    check('zero runtime errors',errors.length===0,errors.join(' | '));
  }finally{await browser.close();server.close();}
  if(failures){console.log('\n'+failures+' FAILURE(S)');process.exit(1);}
  console.log('\nPASS: '+pagePath+' canvas build-along');
}

module.exports={run};
