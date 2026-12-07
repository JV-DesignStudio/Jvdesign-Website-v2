const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19261;
const mime = {'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.avif':'image/avif','.ico':'image/x-icon'};
const server = http.createServer((req,res)=>{
  let url = decodeURIComponent(req.url.split('?')[0]);
  if(url === '/') url = '/index.html';
  const file = path.normalize(path.join(root, url));
  if(!file.startsWith(path.normalize(root))){res.writeHead(403);res.end('Forbidden');return;}
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream'});
    res.end(data);
  });
});
function listen(){return new Promise(resolve=>server.listen(port, resolve));}
function check(name, ok, detail=''){
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if(!ok) failures++;
}
let failures = 0;
(async()=>{
  await listen();
  const browser = await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
  const page = await browser.newPage();
  const errors=[];
  page.on('pageerror', e=>errors.push('pageerror: '+e.message));
  page.on('console', m=>{
    if(m.type() !== 'error') return;
    const text = m.text();
    if(/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|ERR_ABORTED|ERR_FILE|ERR_FAILED|googletagmanager|google-analytics/.test(text)) return;
    errors.push('console: '+text);
  });
  await page.setRequestInterception(true);
  page.on('request', r => r.url().startsWith('http://127.0.0.1:' + port) || r.url().startsWith('data:') ? r.continue() : r.abort());
  await page.evaluateOnNewDocument(()=>{try{localStorage.setItem('jvds_studio_settings',JSON.stringify({seenWalkthrough:true,seenTour:true}));localStorage.setItem('jvds_mascot_coach_dismissed','1');localStorage.setItem('jvds-cookie-consent','accepted');}catch(e){}});
  for (const width of [1440, 390]) {
    await page.setViewport({ width, height: width === 390 ? 844 : 900 });
    await page.goto('http://127.0.0.1:' + port + '/workshops/make-a-trading-card.html', {waitUntil:'domcontentloaded', timeout:15000});
    await new Promise(resolve=>setTimeout(resolve, 900));
    const state = await page.evaluate(()=>({
      title: document.title,
      skipLinks: document.querySelectorAll('.skip-link').length,
      main: !!document.getElementById('main-content'),
      steps: document.querySelectorAll('[data-step]').length,
      quiz: !!document.getElementById('tcQuizBtn'),
      toolLink: !!document.querySelector('a[href="../tools/trading-card-designer.html"]'),
      cleanText: !/[âÃï�]/.test(document.body.innerText),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }));
    check(width + ': title loads', state.title.includes('Trading Card'), state.title);
    check(width + ': single skip link', state.skipLinks === 1, String(state.skipLinks));
    check(width + ': main target exists', state.main);
    check(width + ': four steps render', state.steps === 4, String(state.steps));
    check(width + ': quiz renders', state.quiz);
    check(width + ': links to the card maker', state.toolLink);
    check(width + ': no visible mojibake', state.cleanText);
    check(width + ': no horizontal overflow', state.scrollWidth <= state.clientWidth + 2, state.scrollWidth + '/' + state.clientWidth);
  }
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:' + port + '/workshops/make-a-trading-card.html', {waitUntil:'domcontentloaded', timeout:15000});
  await new Promise(resolve=>setTimeout(resolve, 700));
  const progress = await page.evaluate(()=>{
    const first = document.querySelector('[data-step="1"]');
    first.checked = true;
    first.dispatchEvent(new Event('change', { bubbles: true }));
    return document.getElementById('tcProgress').textContent;
  });
  check('step checkbox updates progress', /1 of 4/.test(progress), progress);
  const quizNone = await page.evaluate(()=>{
    document.getElementById('tcQuizBtn').click();
    return document.getElementById('tcQuizResult').textContent;
  });
  check('quiz asks for all answers first', /Answer all three/.test(quizNone), quizNone);
  const quiz = await page.evaluate(()=>{
    const set=(name,value)=>{const el=document.querySelector('input[name="'+name+'"][value="'+value+'"]');el.checked=true;};
    set('q1','b');set('q2','c');set('q3','a');
    document.getElementById('tcQuizBtn').click();
    return document.getElementById('tcQuizResult').textContent;
  });
  check('quiz marks three correct answers', /All three right/.test(quiz), quiz);
  check('zero runtime errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  server.close();
  if(failures){console.log('\n' + failures + ' FAILURE(S)');process.exit(1);}
  console.log('\nALL TRADING CARD WORKSHOP CHECKS PASSED');
})().catch(e=>{console.error(e);server.close();process.exit(1);});
