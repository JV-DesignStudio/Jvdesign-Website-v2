(function () {
  'use strict';
  var stage = document.getElementById('cw-stage');

  // A2267: the stage is sandboxed with allow-scripts only, which gives it an
  // opaque origin and makes window.localStorage throw. Steps that teach saving
  // (best score, high score) still need somewhere to write inside the preview.
  // Give the stage a private, in-memory store when real storage is unavailable.
  // This never reaches the workshop page storage or cookies.
  var STORAGE_SHIM = '(function(){' +
    'try{window.localStorage.setItem("__jvds","1");window.localStorage.removeItem("__jvds");return;}catch(e){}' +
    'var m={};function k(x){return String(x)}' +
    'var s={getItem:function(x){x=k(x);return Object.prototype.hasOwnProperty.call(m,x)?m[x]:null},' +
    'setItem:function(x,v){m[k(x)]=String(v)},removeItem:function(x){delete m[k(x)]},clear:function(){m={}},' +
    'key:function(i){var ks=Object.keys(m);return i>=0&&i<ks.length?ks[i]:null},' +
    'get length(){return Object.keys(m).length}};' +
    'try{Object.defineProperty(window,"localStorage",{configurable:true,value:s});}catch(_){try{window.localStorage=s}catch(__){}}' +
    '})();';

  // A3531: mirror console output from the stage to the workshop page. Learner
  // code runs in the stage, so wrapping its console is the only way to show a
  // real console pane. Failures never break the game.
  function consoleWrap() {
    return '(function(){var send=function(level){return function(){try{var args=Array.prototype.slice.call(arguments).map(function(x){try{return typeof x==="object"?JSON.stringify(x):String(x);}catch(e){return String(x);}});parent.postMessage({cwConsole:{level:level,text:args.join(" ")}},"*");}catch(e){}};};var c=window.console;["log","info","warn","error"].forEach(function(k){var orig=c[k];c[k]=function(){send(k).apply(null,arguments);try{orig.apply(c,arguments);}catch(e){}};});})();';
  }

  function injectConsole(html) {
    if (html.indexOf('__cwConsoleWrap') !== -1) return html;
    var src = '<script>/*__cwConsoleWrap*/' + consoleWrap().replace(/<\//g, '<\\/') + '<\/script>';
    if (/<body[^>]*>/i.test(html)) return html.replace(/<body[^>]*>/i, function (m) { return m + src; });
    return src + html;
  }

  function injectStorageShim(html) {
    if (html.indexOf('__jvdsStorageShim') !== -1) return html;
    var src = '<script>/*__jvdsStorageShim*/' + STORAGE_SHIM.replace(/<\//g, '<\\/') + '<\/script>';
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, function (m) { return m + src; });
    if (/<body[^>]*>/i.test(html)) return html.replace(/<body[^>]*>/i, function (m) { return m + src; });
    return src + html;
  }

  // A2264: an optional executable test runs after the learner's code has
  // loaded, inside this same sandboxed stage. The test body gets a done()
  // callback and must call done(true|false, detail); a timeout fails it.
  function testSource(test) {
    var num = JSON.stringify(test.num == null ? 0 : test.num);
    var delay = Math.max(0, Number(test.delay) || 350);
    var timeout = Math.max(delay + 500, Number(test.timeout) || 3000);
    return '(function(){var _done=false;' +
      'function _finish(pass,detail){if(_done)return;_done=true;' +
      'parent.postMessage({cwTestResult:{num:' + num + ',pass:!!pass,detail:String(detail||"")}},"*");}' +
      'setTimeout(function(){try{(function(done){' + test.src + '})(_finish);}' +
      'catch(e){_finish(false,(e&&e.message)||"The test could not run.");}},' + delay + ');' +
      'setTimeout(function(){_finish(false,"The test timed out.");},' + timeout + ');})();';
  }

  // A2956: a learner can save a share card of the running game. The stage has
  // an opaque origin, so the workshop page cannot read its canvas. Capture from
  // inside the stage and hand the PNG back through the host.
  var CAPTURE = '(function(){' +
    'function reply(msg){try{parent.postMessage(msg,"*");}catch(e){}}' +
    'window.addEventListener("message",function(e){' +
    'if(!e.data||!e.data.cwCapture)return;' +
    'try{' +
    'var c=document.querySelector("canvas");' +
    'if(!c){reply({cwCaptureResult:{ok:false,reason:"no-canvas"}});return;}' +
    'var d=c.toDataURL("image/png");' +
    'if(!d||d.length<64){reply({cwCaptureResult:{ok:false,reason:"empty"}});return;}' +
    'reply({cwCaptureResult:{ok:true,data:d}});' +
    '}catch(err){reply({cwCaptureResult:{ok:false,reason:String((err&&err.message)||err)}});}' +
    '});' +
    '})();';

  // The stage is a sandboxed srcdoc frame, so its origin is opaque and the
  // host cannot read stage.contentDocument. Instead the stage gets a small
  // bootstrap that creates and loads the code blobs from inside its own
  // origin. Blob URLs work there without allow-same-origin, and learner code
  // still cannot reach the workshop page.
  function buildStage(cfg) {
    var parts = {
      artKit: cfg.artKit || '',
      presetup: cfg.presetup || '',
      blobSrc: cfg.blobSrc || '',
      afterBlob: cfg.afterBlob ? '(function(){' + cfg.afterBlob + '})();' : ''
    };
    if (cfg.cwTest && cfg.cwTest.src) parts.test = testSource(cfg.cwTest);
    // Escape closing tags so learner code cannot end the bootstrap script early.
    var json = JSON.stringify(parts).replace(/<\//g, '<\\/');
    var boot = (cfg.debugPane ? consoleWrap() : '') + 'var _p=' + json + ';' +
      // A3502: report learner-code errors back to the workshop page so Run and
      // Check can show a real message instead of a silent blank canvas. Only the
      // first error is sent, so a later generated part cannot hide the real one.
      'var _err=false;function _report(m,l){if(_err)return;_err=true;try{parent.postMessage({cwPreviewError:{message:String(m||"Your code stopped with an error."),line:l||0}},"*");}catch(_){}}' +
      'window.addEventListener("error",function(e){_report((e&&e.message)||"Your code stopped with an error.",(e&&e.lineno)||0);});' +
      'var _q=["artKit","presetup","blobSrc","afterBlob","test"];' +
      'function _run(i){' +
      'if(i>=_q.length)return;' +
      'var c=_p[_q[i]];' +
      'if(!c){_run(i+1);return;}' +
      'var b=new Blob([c],{type:"text/javascript"});' +
      'var u=URL.createObjectURL(b);' +
      'var s=document.createElement("script");' +
      's.src=u;' +
      's.onload=function(){URL.revokeObjectURL(u);_run(i+1);};' +
      's.onerror=function(){URL.revokeObjectURL(u);_report("That code has a syntax error. Check the brackets and spelling.",0);_run(i+1);};' +
      'document.head.appendChild(s);' +
      '}' +
      '_run(0);' +
      // A1981: Escape leaves the preview so keyboard users are never trapped.
      'document.addEventListener("keydown",function(e){if(e.key==="Escape"){parent.postMessage({cwPreviewEscape:true},"*");}});' +
      CAPTURE;
    return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + (cfg.css || '') +
      '</head><body>' + (cfg.canvas || '') + (cfg.fxOverlay || '') +
      '<script>' + boot + '</script></body></html>';
  }

  // A3502: templates often wrap learner code in an empty catch so the game keeps
  // running. For studio pages, turn each empty catch into one that reports the
  // error to the workshop page, so a broken Run is not silent.
  function reportCaughtErrors(code) {
    return String(code).replace(/catch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\{\s*\}/g, function (m, name) {
      return 'catch(' + name + '){try{parent.postMessage({cwPreviewError:{message:String((' + name +
        '&&' + name + '.message)||' + name + '),line:0}},"*");}catch(_){}}';
    });
  }

  // Older templates return a complete HTML string instead of cwParts. Append
  // the test as its own script so those pages get executable checks too.
  function injectTest(html, test) {
    var src = '<script>' + testSource(test).replace(/<\//g, '<\\/') + '<\/script>';
    return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, src + '</body>') : html + src;
  }

  // A2956: give the legacy complete-HTML path the same capture listener.
  function injectCapture(html) {
    if (html.indexOf('cwCaptureResult') !== -1) return html;
    var src = '<script>' + CAPTURE + '<\/script>';
    return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, src + '</body>') : html + src;
  }

  // Tell the workshop page this host is ready. Pages that queue a test while
  // the iframe is still loading can send it now instead of retrying.
  // The host runs in a sandbox with an opaque origin, so replies are targeted at
  // the parent origin learned from the referrer (falling back to '*').
  var parentOrigin = '*';
  try { if (document.referrer) parentOrigin = new URL(document.referrer).origin; } catch (err) {}

  try { parent.postMessage({ cwHostReady: true }, parentOrigin); } catch (err) {}

  window.addEventListener('message', function (e) {
    if (!e.data) return;
    // A3247: commands come only from the workshop page that embeds this host,
    // and results only from the sandboxed stage. e.source is the reliable check
    // because both frames can have opaque origins.
    var fromParent = e.source === parent;
    var fromStage = !!stage && e.source === stage.contentWindow;

    if (e.data.cwParts) {
      if (!fromParent) return;
      if (e.origin && e.origin !== 'null') parentOrigin = e.origin;
      var cfg = e.data.cwParts;
      if (e.data.cwTest) cfg.cwTest = e.data.cwTest;
      if (e.data.debugPane) cfg.debugPane = true;
      if (e.data.reportErrors && cfg.blobSrc) cfg.blobSrc = reportCaughtErrors(cfg.blobSrc);
      stage.srcdoc = injectStorageShim(buildStage(cfg));
    } else if (typeof e.data.cwPreview === 'string') {
      if (!fromParent) return;
      if (e.origin && e.origin !== 'null') parentOrigin = e.origin;
      var html = e.data.cwTest ? injectTest(e.data.cwPreview, e.data.cwTest) : e.data.cwPreview;
      if (e.data.reportErrors) html = reportCaughtErrors(html);
      if (e.data.debugPane) html = injectConsole(html);
      stage.srcdoc = injectStorageShim(injectCapture(html));
    } else if (e.data.cwCapture) {
      if (!fromParent) return;
      try { stage.contentWindow.postMessage({ cwCapture: true }, '*'); } catch (err) {}
    } else if (e.data.cwCaptureResult) {
      if (!fromStage) return;
      // Forward the captured PNG to the workshop page.
      parent.postMessage(e.data, parentOrigin);
    } else if (e.data.cwTestResult) {
      if (!fromStage) return;
      // A test ran inside the sandboxed stage. Forward its verdict to the
      // workshop page, which is this host's parent.
      parent.postMessage(e.data, parentOrigin);
    } else if (e.data.cwPreviewError) {
      if (!fromStage) return;
      // A3502: forward the first learner-code error to the workshop page.
      parent.postMessage({ cwPreviewError: e.data.cwPreviewError }, parentOrigin);
    } else if (e.data.cwConsole) {
      if (!fromStage) return;
      // A3531: forward a console line from learner code.
      parent.postMessage({ cwConsole: e.data.cwConsole }, parentOrigin);
    } else if (e.data.cwState) {
      if (!fromStage) return;
      // A3531: forward the live game state snapshot.
      parent.postMessage({ cwState: e.data.cwState }, parentOrigin);
    } else if (e.data.cwPreviewEscape) {
      if (!fromStage) return;
      parent.postMessage({ cwPreviewEscape: true }, parentOrigin);
    } else if (e.data.cwPreviewFocus) {
      if (!fromParent) return;
      try { stage.focus(); } catch (err) {}
    }
  });
})();
