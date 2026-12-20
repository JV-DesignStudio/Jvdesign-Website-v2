/* cpp-syntax-warmup.js (A3932)
   In-browser C++ syntax warm-up. Four quick fixes with instant feedback,
   shown before the learner compiles anything locally. Vanilla JS, no network. */
(function () {
  'use strict';

  var QUESTIONS = [
    {
      prompt: 'Which symbol is missing at the end of this statement?',
      code: 'std::cout << "Hello from C++!"',
      options: [':', ';', '}'],
      answer: 1,
      why: 'Every C++ statement ends with a semicolon. The compiler will say expected ; if it is missing.'
    },
    {
      prompt: 'Which type stores a whole number?',
      code: '___ score = 0;',
      options: ['string', 'bool', 'int'],
      answer: 2,
      why: 'int is for whole numbers. string holds text and bool holds true or false.'
    },
    {
      prompt: 'Which header lets you print with std::cout?',
      code: '#include ___',
      options: ['<vector>', '<iostream>', '<string>'],
      answer: 1,
      why: 'iostream gives you std::cout and std::cin. vector is for lists and string is for text.'
    },
    {
      prompt: 'What does this loop do?',
      code: 'for (int i = 0; i < 3; i++) {\n    std::cout << i << "\\n";\n}',
      options: ['Runs once', 'Runs forever', 'Runs the body 3 times'],
      answer: 2,
      why: 'i starts at 0 and stops when it reaches 3, so the body runs for i = 0, 1 and 2.'
    }
  ];
  var LETTERS = ['A', 'B', 'C', 'D'];

  function init(root) {
    var box = root.querySelector('.tuc-wu');
    if (!box) return;
    var progressEl = box.querySelector('[data-wu-progress]');
    var promptEl = box.querySelector('[data-wu-prompt]');
    var codeEl = box.querySelector('[data-wu-code]');
    var optionsEl = box.querySelector('[data-wu-options]');
    var feedbackEl = box.querySelector('[data-wu-feedback]');
    var checkBtn = box.querySelector('[data-wu-check]');
    var nextBtn = box.querySelector('[data-wu-next]');
    var resetBtn = box.querySelector('[data-wu-reset]');
    if (!progressEl || !promptEl || !codeEl || !optionsEl || !feedbackEl || !checkBtn || !nextBtn) return;

    var index = 0;
    var selected = -1;
    var solved = false;
    var finished = false;
    var score = 0;
    var tried = false;

    function setFeedback(text, kind) {
      feedbackEl.textContent = text || '';
      feedbackEl.classList.remove('is-good', 'is-bad');
      if (kind === 'good') feedbackEl.classList.add('is-good');
      if (kind === 'bad') feedbackEl.classList.add('is-bad');
    }

    function renderOptions(q) {
      optionsEl.textContent = '';
      q.options.forEach(function (label, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tuc-wu-opt';
        btn.setAttribute('data-wu-opt', String(i));
        btn.setAttribute('aria-pressed', selected === i ? 'true' : 'false');
        if ((solved || tried) && selected === i && i !== q.answer) btn.classList.add('is-wrong');
        if (solved && i === q.answer) btn.classList.add('is-correct');
        btn.textContent = LETTERS[i] + '. ' + label;
        optionsEl.appendChild(btn);
      });
    }

    function render() {
      var q = QUESTIONS[index];
      if (finished) {
        progressEl.textContent = 'Warm-up complete: ' + score + ' of ' + QUESTIONS.length + ' on the first try';
        promptEl.textContent = 'Nice work. You are ready to read and fix short C++ snippets before compiling.';
        codeEl.hidden = true;
        optionsEl.textContent = '';
        nextBtn.hidden = true;
        checkBtn.hidden = true;
        setFeedback(score === QUESTIONS.length
          ? 'Perfect warm-up. Open the browser compiler and try the same code with a real compiler next.'
          : 'Good start. Replay the warm-up to practise the ones that caught you out, then compile your first program.', 'good');
        return;
      }
      checkBtn.hidden = false;
      codeEl.hidden = false;
      progressEl.textContent = 'Question ' + (index + 1) + ' of ' + QUESTIONS.length;
      promptEl.textContent = q.prompt;
      codeEl.textContent = q.code;
      if (!solved) {
        if (!feedbackEl.textContent) setFeedback('', '');
        nextBtn.hidden = true;
      }
      renderOptions(q);
    }

    function resetQuestion() {
      selected = -1;
      solved = false;
      tried = false;
      setFeedback('', '');
      nextBtn.hidden = true;
    }

    optionsEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-wu-opt]') : null;
      if (!btn || solved || finished) return;
      var value = Number(btn.getAttribute('data-wu-opt'));
      if (isNaN(value)) return;
      selected = value;
      setFeedback('', '');
      renderOptions(QUESTIONS[index]);
      Array.prototype.forEach.call(optionsEl.querySelectorAll('[data-wu-opt]'), function (el) {
        el.setAttribute('aria-pressed', Number(el.getAttribute('data-wu-opt')) === selected ? 'true' : 'false');
      });
    });

    checkBtn.addEventListener('click', function () {
      if (finished) return;
      if (solved) return;
      var q = QUESTIONS[index];
      if (selected < 0) {
        setFeedback('Pick an answer first, then press Check answer.', 'bad');
        return;
      }
      if (!tried && selected === q.answer) score++;
      tried = true;
      if (selected === q.answer) {
        solved = true;
        setFeedback('Correct. ' + q.why, 'good');
        nextBtn.hidden = false;
        nextBtn.textContent = index === QUESTIONS.length - 1 ? 'Finish warm-up' : 'Next question';
        renderOptions(q);
      } else {
        setFeedback('Not quite. ' + q.why, 'bad');
        renderOptions(q);
      }
    });

    nextBtn.addEventListener('click', function () {
      if (!solved) return;
      if (index === QUESTIONS.length - 1) {
        finished = true;
      } else {
        index++;
        resetQuestion();
      }
      render();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        index = 0;
        score = 0;
        finished = false;
        resetQuestion();
        render();
      });
    }

    render();
  }

  function boot() {
    var roots = document.querySelectorAll('[data-cpp-warmup]');
    Array.prototype.forEach.call(roots, init);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
