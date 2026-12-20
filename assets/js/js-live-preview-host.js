/* js-live-preview-host.js (A3931)
   Hosts the sandboxed stage for the JavaScript live pad. The outer pad frame
   posts { jlpRender: { seq, html, js } }; this host rebuilds the stage document
   and the stage runs the learner code as a blob script from inside its own
   opaque origin. Results are forwarded back to the workshop page. */
(function () {
  'use strict';

  var stage = document.getElementById('jlp-stage');

  var PREVIEW_CSS = [
    'html,body{margin:0;padding:0;background:#0b1220;color:#e8eaf2;font-family:system-ui,sans-serif}',
    'body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box}',
    'canvas{display:block;max-width:100%;height:auto;border-radius:8px;border:2px solid #1e293b;background:#0f172a}',
    'button,input{font:inherit}'
  ].join('');

  function toParent(message) {
    try { parent.postMessage(message, '*'); } catch (e) {}
  }

  function buildStage(html, js, seq) {
    var code = JSON.stringify(String(js == null ? '' : js)).replace(/<\//g, '<\\/');
    var boot = [
      'var seq=' + Number(seq || 0) + ';',
      'function tell(m){try{parent.postMessage(m,"*");}catch(e){}}',
      'try{',
      'var b=new Blob([' + code + '],{type:"text/javascript"});',
      'var u=URL.createObjectURL(b);',
      'var s=document.createElement("script");',
      's.onload=function(){URL.revokeObjectURL(u);tell({jlpStage:{seq:seq,ok:true}});};',
      's.onerror=function(){URL.revokeObjectURL(u);tell({jlpStage:{seq:seq,ok:false,message:"That JavaScript has a syntax error. Check the brackets and spelling."}});};',
      's.src=u;',
      'document.head.appendChild(s);',
      '}catch(err){tell({jlpStage:{seq:seq,ok:false,message:String((err&&err.message)||err)}});}'
    ].join('');
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<style>' + PREVIEW_CSS + '</style></head><body>' +
      String(html == null ? '' : html) +
      '<script>' + boot.replace(/<\//g, '<\\/') + '<\/script></body></html>';
  }

  window.addEventListener('message', function (event) {
    if (!event.data || !event.data.jlpRender) return;
    if (event.source !== parent) return;
    var data = event.data.jlpRender;
    try { stage.srcdoc = buildStage(data.html, data.js, data.seq); } catch (e) {}
  });

  window.addEventListener('message', function (event) {
    if (!event.data || !event.data.jlpStage) return;
    if (!stage || event.source !== stage.contentWindow) return;
    toParent({ jlpStage: event.data.jlpStage });
  });

  toParent({ jlpHostReady: true });
})();
