#!/usr/bin/env node
// tests/canvas-reference-runs.js (A3202)
// Proves each canvas build-along step actually runs, not just matches tokens.
//
// Every build-along config stores a reference solution AND a template for each
// step. This loads the config + engine on a CSP-free harness, renders
// template[num](solution) for every step in a real browser, and fails if that
// step's preview throws, logs a blob load error, or paints no canvas. It is the
// gate that answers "does following the steps produce the game the page
// promises?", and it points at the exact step that breaks.
//
// Run:
//   node tests/canvas-reference-runs.js                 # flagship Python + Scratch
//   node tests/canvas-reference-runs.js --all           # every *-canvas-1 config
//   node tests/canvas-reference-runs.js --match=python  # a subset by name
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
const BROWSER = argv.includes('--browser');
const matchArg = (argv.find((a) => a.startsWith('--match=')) || '').split('=')[1];
const DEFAULT = /^(python-|scratch-|my-first-python|my-first-scratch)/;
// The browser-native build-alongs whose steps are meant to run for real. The
// install-engine canvases are honest previews, so they are not gated here.
const BROWSER_RE = /^(js-|python-|my-first-python|scratch-|my-first-scratch|roblox-)/;
function wanted(name) {
  if (ALL) return true;
  if (BROWSER) return BROWSER_RE.test(name);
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
// JS build-alongs split their config across -1.js (helpers) and -2.js (CW_CONFIG).
const jsGroups = {};
for (const f of inlineFiles) {
  const m = f.match(/^workshops-(js-.+)-workshop-(\d+)\.js$/);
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
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>reference audit</title></head><body>'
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

const CATCHER = '<script>window.__cwErr=[];'
  + 'window.addEventListener("error",function(e){window.__cwErr.push(String((e&&e.message)||e));});'
  + 'window.addEventListener("unhandledrejection",function(e){window.__cwErr.push("rej:"+String(e&&e.reason));});'
  + 'var _cw=console.warn;console.warn=function(){if(String(arguments[0]).indexOf("cwBlobWrap")>-1)window.__cwErr.push("blob:"+Array.prototype.join.call(arguments," "));_cw.apply(console,arguments)};'
  + '<\/script>';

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

  let pass = 0, fail = 0;
  const failures = [];
  try {
    for (const unit of units) {
      const name = unit.name;
      const page = await browser.newPage();
      page.on('pageerror', () => {}); // harness init noise, not step previews
      await page.setViewport({ width: 800, height: 600 });
      try {
        await page.goto(base + '/__harness?cfg=' + encodeURIComponent(unit.scripts.join(',')), { waitUntil: 'load', timeout: 15000 });
        await page.waitForFunction(() => window.CW_CONFIG && window.CW_CONFIG.steps
          && window.CW_CONFIG.templates && window.cwBlobWrap, { timeout: 10000 });
      } catch (e) {
        console.log('FAIL ' + name + ' (harness did not load: ' + e.message + ')');
        fail++; failures.push(name + ' [harness]'); await page.close(); continue;
      }
      const result = await page.evaluate(async (catcher) => {
        const cfg = window.CW_CONFIG;
        // Mirror canvas-preview-host.js so the audit runs the same pipeline the
        // learner sees: ordered blobs (artKit, presetup, blobSrc, afterBlob),
        // with the art kit applied exactly like polishPreview decides it.
        function buildStage(p) {
          const parts = {
            artKit: p.artKit || '',
            presetup: p.presetup || '',
            blobSrc: p.blobSrc || '',
            afterBlob: p.afterBlob ? '(function(){' + p.afterBlob + '})();' : ''
          };
          const json = JSON.stringify(parts).replace(/<\//g, '<\\/');
          const boot = 'var _p=' + json + ';' +
            'var _q=["artKit","presetup","blobSrc","afterBlob"];' +
            'function _run(i){if(i>=_q.length)return;var c=_p[_q[i]];if(!c){_run(i+1);return;}' +
            'var b=new Blob([c],{type:"text/javascript"});var u=URL.createObjectURL(b);' +
            'var s=document.createElement("script");s.src=u;' +
            's.onload=function(){URL.revokeObjectURL(u);_run(i+1);};' +
            's.onerror=function(){URL.revokeObjectURL(u);if(window.__cwErr)window.__cwErr.push("blob-failed:"+_q[i]);_run(i+1);};' +
            'document.head.appendChild(s);}_run(0);';
          return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + (p.css || '') +
            '</head><body>' + (p.canvas || '') + (p.fxOverlay || '') +
            '<script>' + boot + '</script></body></html>';
        }
        const out = [];
        for (const s of cfg.steps) {
          let html = '';
          try {
            const r = cfg.templates[s.num](s.solution);
            const polished = window.polishPreview ? window.polishPreview(r) : r;
            if (polished && polished.cwParts) html = buildStage(polished.cwParts);
            else html = typeof polished === 'string' ? polished : (r && r.html) || '';
          } catch (e) { out.push({ num: s.num, ok: false, errs: ['template: ' + e.message] }); continue; }
          if (!html) { out.push({ num: s.num, ok: false, errs: ['no html'] }); continue; }
          let doc = html;
          if (/<\/head>/i.test(doc)) doc = doc.replace(/<\/head>/i, catcher + '</head>');
          else if (/<body[^>]*>/i.test(doc)) doc = doc.replace(/<body[^>]*>/i, (m) => m + catcher);
          else doc = catcher + doc;
          const f = document.createElement('iframe');
          f.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px;height:480px;border:0';
          f.title = 'step ' + s.num;
          document.body.appendChild(f);
          await new Promise((res) => { f.onload = res; f.srcdoc = doc; setTimeout(res, 1400); });
          await new Promise((res) => setTimeout(res, 550));
          let errs = [], canvas = false, w = 0, h = 0, dom = 0;
          try {
            const win = f.contentWindow;
            errs = (win.__cwErr || []).slice(0, 3);
            const c = win.document.querySelector('canvas');
            if (c) { canvas = true; w = c.width; h = c.height; }
            // Some games (for example the memory cards) draw with DOM, not a
            // canvas, so count real rendered elements as "painted" too.
            const kids = win.document.body ? win.document.body.querySelectorAll('*') : [];
            for (let k = 0; k < kids.length; k++) if (kids[k].tagName !== 'SCRIPT' && kids[k].tagName !== 'STYLE') dom++;
          } catch (e) { errs.push('read: ' + e.message); }
          f.remove();
          const painted = (canvas && w > 0 && h > 0) || dom >= 3;
          out.push({ num: s.num, ok: errs.length === 0 && painted, errs, canvas, w, h, dom });
        }
        return out;
      }, CATCHER);

      const bad = result.filter((r) => !r.ok);
      if (bad.length) {
        fail++;
        failures.push(name + ' step ' + bad.map((b) => b.num).join(','));
        console.log('FAIL ' + name + ' (' + result.length + ' steps, broken: ' + bad.map((b) => b.num).join(',') + ')');
        for (const b of bad) console.log('     step ' + b.num + ': ' + (b.errs.join(' | ') || 'no canvas painted'));
      } else {
        pass++;
        console.log('PASS ' + name + ' (' + result.length + ' steps render)');
      }
      await page.close();
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }

  console.log('\n=== ' + pass + ' pass, ' + fail + ' fail (' + units.length + ' build-alongs) ===');
  if (failures.length) console.log('FAILED: ' + failures.join(' ; '));
  if (fail) process.exit(1);
})().catch((e) => { console.error('Harness error:', e); process.exit(1); });

