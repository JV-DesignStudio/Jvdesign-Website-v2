const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19263;
const pageUrl = '/workshops/terraria-mod-ep1-setup.html';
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
let failures = 0;
const check = (name, ok, detail='') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if(!ok) failures++; };
(async()=>{
  await new Promise(resolve=>server.listen(port, resolve));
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
    await page.goto('http://127.0.0.1:' + port + pageUrl, {waitUntil:'domcontentloaded', timeout:15000});
    await new Promise(resolve=>setTimeout(resolve, 700));
    const state = await page.evaluate(()=>({
      title: document.title,
      main: !!document.getElementById('main-content'),
      outcome: !!document.querySelector('.ws-outcome'),
      outcomeItems: document.querySelectorAll('.ws-outcome-item dt').length,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }));
    check(width + ': title loads', state.title.includes('Terraria'), state.title);
    check(width + ': main target exists', state.main);
    check(width + ': outcome block present', state.outcome);
    check(width + ': all four outcome rows', state.outcomeItems === 4, String(state.outcomeItems));
    check(width + ': no horizontal overflow', state.scrollWidth <= state.clientWidth + 2, state.scrollWidth + '/' + state.clientWidth);
  }
  check('zero runtime errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  server.close();
  if(failures){console.log('\n' + failures + ' FAILURE(S)');process.exit(1);}
  console.log('\nALL TERRARIA MOD EP1 WORKSHOP CHECKS PASSED');
})().catch(e=>{console.error(e);server.close();process.exit(1);});
