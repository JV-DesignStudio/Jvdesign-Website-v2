/* js-live-pad.js (A3931)
   Split-pane live editor for JavaScript workshops: HTML and JavaScript on the
   left, a real HTML5 canvas preview on the right, and instant reset.
   Vanilla JS, no network, no account, no dependency on the step engine.
   The preview runs inside /assets/js-live-preview.html so learner code stays
   sandboxed and the workshop page Content-Security-Policy is respected. */
(function () {
  'use strict';

  var PREVIEW_HOST = '/assets/js-live-preview.html';

  function initPad(pad) {
    var htmlBox = pad.querySelector('[data-jlp-html]');
    var jsBox = pad.querySelector('[data-jlp-js]');
    var frame = pad.querySelector('[data-jlp-frame]');
    var resetBtn = pad.querySelector('[data-jlp-reset]');
    var status = pad.querySelector('[data-jlp-status]');
    if (!htmlBox || !jsBox || !frame) return;

    var timer = null;
    var seq = 0;
    var hostReady = false;
    var pending = null;

    function setStatus(text) {
      if (status) status.textContent = text;
    }

    function post(payload) {
      if (!hostReady) { pending = payload; return; }
      try { frame.contentWindow.postMessage(payload, '*'); }
      catch (e) { pending = payload; }
    }

    function render() {
      seq += 1;
      var payload = { jlpRender: { seq: seq, html: htmlBox.value, js: jsBox.value } };
      post(payload);
    }

    function scheduleRender() {
      clearTimeout(timer);
      setStatus('Updating...');
      timer = setTimeout(function () {
        render();
      }, 160);
    }

    window.addEventListener('message', function (event) {
      if (!frame.contentWindow || event.source !== frame.contentWindow) return;
      var data = event.data;
      if (!data) return;
      if (data.jlpHostReady) {
        hostReady = true;
        if (pending) {
          var queued = pending;
          pending = null;
          post(queued);
        } else {
          render();
        }
        return;
      }
      if (data.jlpStage && data.jlpStage.seq === seq) {
        if (data.jlpStage.ok) setStatus('Live');
        else setStatus(data.jlpStage.message || 'Check your JavaScript');
      }
    });

    htmlBox.addEventListener('input', scheduleRender);
    jsBox.addEventListener('input', scheduleRender);

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        clearTimeout(timer);
        htmlBox.value = htmlBox.defaultValue;
        jsBox.value = jsBox.defaultValue;
        render();
        setStatus('Reset to starter code');
      });
    }

    frame.src = PREVIEW_HOST;
  }

  function boot() {
    var pads = document.querySelectorAll('[data-js-live-pad]');
    for (var i = 0; i < pads.length; i++) initPad(pads[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
