(function () {
  'use strict';
  var STORE = 'jvds_rally_explain_v1';
  var blocks = document.querySelectorAll('.explain');
  if (!blocks.length) return;

  var answers = {};
  try { answers = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (error) { answers = {}; }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(answers)); } catch (error) { /* private mode */ }
  }

  Array.prototype.forEach.call(blocks, function (block) {
    var step = block.getAttribute('data-explain');
    var input = block.querySelector('.explain-input');
    var show = block.querySelector('.explain-show');
    var model = block.querySelector('.explain-model');
    var status = block.querySelector('.explain-status');
    if (!input) return;

    if (answers[step]) input.value = answers[step];
    var timer = null;
    input.addEventListener('input', function () {
      answers[step] = input.value;
      if (status) status.textContent = 'Saving...';
      clearTimeout(timer);
      timer = setTimeout(function () {
        save();
        if (status) status.textContent = 'Saved on this device.';
      }, 500);
    });

    if (show && model) {
      show.addEventListener('click', function () {
        var hidden = model.hasAttribute('hidden');
        if (hidden) model.removeAttribute('hidden');
        else model.setAttribute('hidden', '');
        show.setAttribute('aria-expanded', hidden ? 'true' : 'false');
        show.textContent = hidden ? 'Hide model answer' : 'Model answer';
      });
    }
  });
})();
