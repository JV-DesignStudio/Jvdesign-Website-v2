#!/usr/bin/env node
// tests/canvas-step-tests.js (A2267)
// Proves a build-along step's executable `test` actually discriminates:
//   - the reference solution makes the test PASS
//   - an incomplete/wrong solution makes the same test FAIL
//
// Each step may carry `test` (a function body run in the sandboxed preview with
// a done(pass, detail) callback) and optionally `testWrong` (a deliberately
// wrong implementation). When testWrong is absent the step's `starter` is used.
//
// The preview is built through the same polishPreview + canvas-preview-host
// pipeline the learner sees, and run inside sandbox="allow-scripts" (opaque
// origin) so anything that depends on real origin storage surfaces here too.
//
// Run:
//   node tests/canvas-step-tests.js --match=flappy
//   node tests/canvas-step-tests.js --match=js-          # whole browser-game series
//   node tests/canvas-step-tests.js                       # python + scratch default
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const INLINE = path.join(ROOT, 'assets', 'js', 'inline');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const argv = process.argv.slice(2);
const ALL = argv.includes('--all');
const REQUIRE_ALL = argv.includes('--require-all');
const matchArg = (argv.find((a) => a.startsWith('--match=')) || '').split('=')[1];
const DEFAULT = /^(python-|scratch-|my-first-python|my-first-scratch)/;
function wanted(name) {
  if (ALL) return true;
  if (matchArg) return new RegExp(matchArg).test(name);
  return DEFAULT.test(name);
}

const inlineFiles = fs.readdirSync(INLINE);
const units = [];
for (const f of inlineFiles) {
  if (/^workshops-.*-canvas-1\.js$/.test(f)) {
    const name = f.replace(/^workshops-/, '').replace(/-canvas-1\.js$/, '');
    if (wanted(name)) units.push({ name, scripts: [f] });
  }
}
// JS build-alongs split helpers/config across -1.js / -2.js (or a bare -2.js).
const jsGroups = {};
for (const f of inlineFiles) {
  const m = f.match(/^workshops-(js-.+?)(?:-workshop)?-(\d+)\.js$/);
  if (m) (jsGroups[m[1]] = jsGroups[m[1]] || []).push(f);
}
for (const slug of Object.keys(jsGroups)) {
  if (!wanted(slug)) continue;
  const scripts = jsGroups[slug].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!scripts.some((f) => fs.readFileSync(path.join(INLINE, f), 'utf8').includes('CW_CONFIG'))) continue;
  units.push({ name: slug, scripts });
}
units.sort((a, b) => a.name.localeCompare(b.name));

function harness(cfg) {
  const tags = String(cfg || '').split(',')
    .map((s) => s.replace(/[^a-z0-9._-]/gi, '')).filter(Boolean)
    .map((f) => '<script src="/assets/js/inline/' + f + '"></script>')
    .join('');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>step test audit</title></head><body>'
    + '<div class="cw-header"><h2>audit</h2></div>'
    + '<div class="cw-layout">'
    + '<div class="cw-steps" id="stepsPanel"></div>'
    + '<div class="cw-canvas-panel" id="canvasPanel">'
    + '<div class="cw-progress"><span id="cwProgressText">Step 1</span>'
    + '<div class="cw-progress-bar"><div class="cw-progress-fill" id="cwProgressFill"></div></div></div>'
    + '<div class="cw-canvas-frame"><iframe id="gameFrame" sandbox="allow-scripts" title="preview"></iframe></div>'
    + '<div class="cw-canvas-hint" id="canvasHint"></div>'
    + '</div></div>'
    + tags
    + '<script src="/workshop-canvas-engine.js"></script>'
    + '</body></html>';
}

(async () => {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/__harness') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(harness(u.searchParams.get('cfg') || ''));
    }
    const file = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('missing');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  let pass = 0, fail = 0, skipped = 0;
  let totalSteps = 0, testedSteps = 0;
  const uncovered = [];
  const failures = [];
  try {
    for (const unit of units) {
      const page = await browser.newPage();
      await page.setViewport({ width: 800, height: 600 });
      try {
        await page.goto(base + '/__harness?cfg=' + encodeURIComponent(unit.scripts.join(',')), { waitUntil: 'load', timeout: 15000 });
        await page.waitForFunction(() => window.CW_CONFIG && window.CW_CONFIG.steps && window.CW_CONFIG.templates, { timeout: 10000 });
      } catch (e) {
        console.log('FAIL ' + unit.name + ' (harness did not load: ' + e.message + ')');
        fail++; failures.push(unit.name + ' [harness]'); await page.close(); continue;
      }

      // Collect the step metadata once.
      const meta = await page.evaluate(() => (window.CW_CONFIG.steps || []).map((s) => ({
        num: s.num, test: s.test || '', wrong: s.testWrong || s.starter || '',
        delay: s.testDelay, timeout: s.testTimeout
      })));
      const withTest = meta.filter((s) => s.test);
      totalSteps += meta.length;
      testedSteps += withTest.length;
      const missing = meta.filter((s) => !s.test).map((s) => s.num);
      if (missing.length) uncovered.push(unit.name + ' [' + missing.join(',') + ']');
      if (!withTest.length) { await page.close(); continue; }

      const results = await page.evaluate(async (steps) => {
        const cfg = window.CW_CONFIG;
        // Mirror the storage shim canvas-preview-host.js injects into the
        // sandboxed stage, so storage steps behave here as they do in production.
        const SHIM = '(function(){try{window.localStorage.setItem("__jvds","1");window.localStorage.removeItem("__jvds");return;}catch(e){}' +
          'var m={};function k(x){return String(x)}' +
          'var s={getItem:function(x){x=k(x);return Object.prototype.hasOwnProperty.call(m,x)?m[x]:null},' +
          'setItem:function(x,v){m[k(x)]=String(v)},removeItem:function(x){delete m[k(x)]},clear:function(){m={}},' +
          'key:function(i){var ks=Object.keys(m);return i>=0&&i<ks.length?ks[i]:null},' +
          'get length(){return Object.keys(m).length}};' +
          'try{Object.defineProperty(window,"localStorage",{configurable:true,value:s});}catch(_){try{window.localStorage=s}catch(__){}}' +
          '})();';
        function injectShim(html) {
          if (html.indexOf('__jvdsStorageShim') !== -1) return html;
          const src = '<script>/*__jvdsStorageShim*/' + SHIM.replace(/<\//g, '<\\/') + '<\/script>';
          if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + src);
          if (/<body[^>]*>/i.test(html)) return html.replace(/<body[^>]*>/i, (m) => m + src);
          return src + html;
        }
        // Mirror canvas-preview-host.js so the audit runs the same pipeline the
        // learner sees (artKit/presetup/blobSrc/afterBlob, then the test).
        function buildStage(p) {
          const parts = {
            artKit: p.artKit || '', presetup: p.presetup || '',
            blobSrc: p.blobSrc || '', afterBlob: p.afterBlob ? '(function(){' + p.afterBlob + '})();' : ''
          };
          const json = JSON.stringify(parts).replace(/<\//g, '<\\/');
          const boot = 'var _p=' + json + ';' +
            'var _q=["artKit","presetup","blobSrc","afterBlob"];' +
            'function _run(i){if(i>=_q.length)return;var c=_p[_q[i]];if(!c){_run(i+1);return;}' +
            'var b=new Blob([c],{type:"text/javascript"});var u=URL.createObjectURL(b);' +
            'var s=document.createElement("script");s.src=u;' +
            's.onload=function(){URL.revokeObjectURL(u);_run(i+1);};' +
            's.onerror=function(){URL.revokeObjectURL(u);_run(i+1);};' +
            'document.head.appendChild(s);}_run(0);';
          return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + (p.css || '') +
            '</head><body>' + (p.canvas || '') + (p.fxOverlay || '') +
            '<script>' + boot + '</script></body></html>';
        }

        function reportScript(token, src, delay, timeout) {
          const body = '(function(){var _d=false;function done(p,d){if(_d)return;_d=true;' +
            'parent.postMessage({__st:' + JSON.stringify(token) + ',pass:!!p,detail:String(d||"")},"*");}' +
            'setTimeout(function(){try{(function(done){' + src + '})(done);}catch(e){done(false,(e&&e.message)||"test error");}},' +
            (Math.max(0, Number(delay) || 60)) + ');' +
            'setTimeout(function(){done(false,"timeout");},' + (Math.max(800, Number(timeout) || 3000)) + ');})();';
          return '<script>' + body.replace(/<\//g, '<\\/') + '<\/script>';
        }

        function buildHtml(num, code) {
          let html = '';
          try {
            const r = cfg.templates[num](code);
            const polished = window.polishPreview ? window.polishPreview(r) : r;
            if (polished && polished.cwParts) html = buildStage(polished.cwParts);
            else html = typeof polished === 'string' ? polished : (r && r.html) || '';
          } catch (e) { return { err: 'template: ' + e.message }; }
          return { html };
        }

        function runOne(num, code, src, delay, timeout) {
          const b = buildHtml(num, code);
          if (b.err) return Promise.resolve({ pass: false, detail: b.err, build: false });
          const token = 'st' + Math.random().toString(36).slice(2) + num;
          let doc = injectShim(b.html);
          const rep = reportScript(token, src, delay, timeout);
          doc = /<\/body>/i.test(doc) ? doc.replace(/<\/body>/i, rep + '</body>') : doc + rep;
          return new Promise((resolve) => {
            const f = document.createElement('iframe');
            f.setAttribute('sandbox', 'allow-scripts');
            f.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px;height:480px;border:0';
            f.title = 'step ' + num;
            const timer = setTimeout(() => { cleanup(); resolve({ pass: false, detail: 'no result (harness timeout)' }); }, Math.max(1200, (Number(timeout) || 3000) + 1200));
            function onMsg(e) {
              if (!e.data || e.data.__st !== token) return;
              cleanup(); resolve({ pass: !!e.data.pass, detail: String(e.data.detail || '') });
            }
            function cleanup() {
              clearTimeout(timer);
              window.removeEventListener('message', onMsg);
              f.remove();
            }
            window.addEventListener('message', onMsg);
            f.srcdoc = doc;
            document.body.appendChild(f);
          });
        }

        const out = [];
        for (const s of steps) {
          const good = await runOne(s.num, (cfg.steps.find((x) => x.num === s.num) || {}).solution || '', s.test, s.delay, s.timeout);
          const bad = await runOne(s.num, s.wrong, s.test, s.delay, s.timeout);
          out.push({ num: s.num, good: good.pass, goodDetail: good.detail, bad: bad.pass, badDetail: bad.detail });
        }
        return out;
      }, withTest);

      for (const r of results) {
        const ok = r.good && !r.bad;
        if (ok) { pass++; }
        else {
          fail++;
          const why = !r.good ? ('reference FAILED: ' + (r.goodDetail || '')) : ('wrong code PASSED');
          failures.push(unit.name + ' step ' + r.num + ' (' + why + ')');
          console.log('FAIL ' + unit.name + ' step ' + r.num + ' -> ' + why);
        }
      }
      const good = results.filter((r) => r.good && !r.bad).length;
      console.log((good === results.length ? 'PASS ' : 'FAIL ') + unit.name + ' (' + good + '/' + results.length + ' tested steps discriminate, coverage ' + withTest.length + '/' + meta.length + ')');
      await page.close();
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }

  const tested = pass + fail + skipped;
  console.log('\n=== ' + pass + ' pass, ' + fail + ' fail, ' + skipped + ' skipped (' + units.length + ' units, coverage ' + testedSteps + '/' + totalSteps + ' steps) ===');
  if (uncovered.length) {
    console.log('UNCOVERED: ' + uncovered.join(' ; '));
    if (REQUIRE_ALL) { fail += uncovered.length; failures.push('uncovered steps in ' + uncovered.length + ' unit(s)'); }
  }
  if (failures.length) console.log('FAILED: ' + failures.join(' ; '));
  if (fail) process.exit(1);
})().catch((e) => { console.error('Harness error:', e); process.exit(1); });
