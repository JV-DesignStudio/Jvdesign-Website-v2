(function () {
  'use strict';

  var cards = document.querySelectorAll('.garage-card[data-challenge]');
  var fillCards = document.querySelectorAll('.garage-card[data-fill]');
  var signalCards = document.querySelectorAll('.garage-card[data-signals]');
  var progressEl = document.getElementById('garage-progress');
  if (!cards.length && !fillCards.length && !signalCards.length) return;

  var MESSAGES = {
    handbrake: {
      good: 'Yes! Put the grip back in an else branch so the tyres bite again when you let go. That is the real fix.',
      bad: 'Ha, not quite. Picture letting go of the handbrake. What should the rear tyres do next?'
    },
    mass: {
      good: 'Exactly. Set Mass to 1200 and the car stays on the road. At 1 kg the push throws it into the sky.',
      bad: 'Nope. A bigger engine is not the cure here. Look at how heavy the car is.'
    },
    camera: {
      good: 'That is it. Drag Car into the car slot and the rig has something to follow.',
      bad: 'Close, but the rig is not even looking at the car. Check its car slot.'
    }
  };

  function updateProgress() {
    if (!progressEl) return;
    var solved = document.querySelectorAll('.garage-card.solved').length;
    var total = cards.length + fillCards.length + signalCards.length;
    progressEl.textContent = solved + ' of ' + total + ' cleared';
  }

  Array.prototype.forEach.call(cards, function (card) {
    var key = card.getAttribute('data-challenge');
    var buttons = card.querySelectorAll('.garage-options button');
    var feedback = card.querySelector('.garage-feedback');
    var msg = MESSAGES[key] || { good: 'That is it.', bad: 'Not that one. Try again.' };

    Array.prototype.forEach.call(buttons, function (button) {
      button.addEventListener('click', function () {
        if (card.classList.contains('solved')) return;
        if (button.getAttribute('data-ok') === '1') {
          button.classList.add('correct');
          button.classList.remove('wrong');
          Array.prototype.forEach.call(buttons, function (b) { b.disabled = true; });
          card.classList.add('solved');
          if (feedback) {
            feedback.textContent = msg.good;
            feedback.className = 'garage-feedback good';
          }
          updateProgress();
        } else {
          button.classList.add('wrong');
          if (feedback) {
            feedback.textContent = msg.bad;
            feedback.className = 'garage-feedback bad';
          }
          setTimeout(function () { button.classList.remove('wrong'); }, 1200);
        }
      });
    });
  });

  var CHOICES = ['boost', 'surface_grip', 'reverse_power', 'brake_power', 'rocket_fuel', 'tyre_squeak'];

  Array.prototype.forEach.call(fillCards, function (card) {
    var selects = card.querySelectorAll('.garage-blank');
    var feedback = card.querySelector('.garage-feedback');

    Array.prototype.forEach.call(selects, function (select) {
      var blank = document.createElement('option');
      blank.value = '';
      blank.textContent = 'pick';
      select.appendChild(blank);
      CHOICES.forEach(function (choice) {
        var option = document.createElement('option');
        option.value = choice;
        option.textContent = choice;
        select.appendChild(option);
      });

      select.addEventListener('change', function () {
        if (card.classList.contains('solved')) return;
        if (select.value === select.getAttribute('data-answer')) {
          select.classList.remove('no');
          select.classList.add('ok');
          select.disabled = true;
          var allDone = true;
          Array.prototype.forEach.call(selects, function (s) {
            if (!s.classList.contains('ok')) allDone = false;
          });
          if (allDone) {
            card.classList.add('solved');
            if (feedback) {
              feedback.textContent = 'Line complete. boost adds the launch punch, surface_grip decides how much the road holds, and reverse_power rolls you back.';
              feedback.className = 'garage-feedback good';
            }
            updateProgress();
          } else if (feedback) {
            feedback.textContent = 'Good. That one is right. Keep going.';
            feedback.className = 'garage-feedback good';
          }
        } else {
          select.classList.remove('ok');
          select.classList.add('no');
          if (feedback) {
            feedback.textContent = 'Not that one. Think about what makes the push bigger, what the road gives you, and what sends you backwards.';
            feedback.className = 'garage-feedback bad';
          }
        }
      });
    });
  });

  updateProgress();
})();
