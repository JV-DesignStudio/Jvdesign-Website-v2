#!/usr/bin/env node
// tests/quest-builder-sandbox.js (A3248): learner code must run only in a
// sandboxed iframe, never on the page. This checks no main-thread eval remains,
// then runs code through the real evaluator and proves it cannot reach the page.
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const port = 19279;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(root, url));
  if (!file.startsWith(path.normalize(root))) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}

const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const evaluator = read('jvdesignstudio/assets/js/core/evaluator.js');
const questBuilder = read('jvdesignstudio/tools/quest-builder.html');
const runner = read('jvdesignstudio/sandbox/runner.html');

check('evaluator has no main-thread eval', !/new Function/.test(evaluator));
check('quest-builder has no main-thread eval', !/new Function/.test(questBuilder));
check('runner owns the eval, isolated', /new Function/.test(runner) && /unsafe-eval/.test(runner) && /connect-src 'none'/.test(runner));
check('quest-builder imports the shared sandbox evaluator', /CodeEvaluator\.run/.test(questBuilder));
check('quest-builder allows the same-origin sandbox frame', /frame-src[^;]*'self'/.test(questBuilder));

(async () => {
  await new Promise(r => server.listen(port, r));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    const csp = [];
    page.on('console', m => { const t = m.text(); if (/Content Security Policy|Refused to (evaluate|frame|load)/i.test(t)) csp.push(t); });
    page.on('pageerror', e => csp.push('pageerror: ' + e.message));
    await page.goto('http://127.0.0.1:' + port + '/jvdesignstudio/tools/quest-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 500));

    const out = await page.evaluate(async () => {
      const mod = await import('/jvdesignstudio/assets/js/core/evaluator.js');
      const good = await mod.CodeEvaluator.run('function add(a, b) { return a + b; }', [{ description: 'adds', assertion: 'add(2, 3) === 5' }], 4000);
      const hostile = await mod.CodeEvaluator.run(
        'window.__leak = (function () { try { return parent.document.title; } catch (e) { return "blocked"; } })();',
        [{ description: 'cannot read parent DOM', assertion: 'window.__leak === "blocked"' }], 4000);
      const frame = document.querySelector('iframe[sandbox]');
      let sandboxAttr = frame ? frame.getAttribute('sandbox') : null;
      let crossOrigin = true;
      if (frame) { try { crossOrigin = frame.contentDocument === null; } catch (e) { crossOrigin = true; } }
      return { good, hostile, sandboxAttr, crossOrigin };
    });

    check('learner code runs and tests pass', out.good.results && out.good.results[0] && out.good.results[0].passed === true, JSON.stringify(out.good));
    check('learner code cannot read the parent page', out.hostile.results && out.hostile.results[0] && out.hostile.results[0].passed === true, JSON.stringify(out.hostile));
    check('iframe is sandboxed without allow-same-origin', out.sandboxAttr === 'allow-scripts', String(out.sandboxAttr));
    check('parent cannot read the sandbox document', out.crossOrigin === true);
    check('no CSP blocks or page errors', csp.length === 0, csp.slice(0, 2).join(' | '));
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  console.log('');
  if (failures) { console.log(failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('QUEST BUILDER SANDBOX CHECKS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
