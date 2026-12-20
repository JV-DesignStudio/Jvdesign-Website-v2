/* track-upgrades.js (A3930)
   Scratch block-preview cards for the canvas build-along lessons, plus the
   print buttons used on the unplugged planning sheets. Vanilla JS, no network,
   no account. Works alongside workshop-canvas-engine.js. */
(function () {
  'use strict';

  var CATS = {
    events: { label: 'Events', cls: 'sbp-cat-events' },
    motion: { label: 'Motion', cls: 'sbp-cat-motion' },
    looks: { label: 'Looks', cls: 'sbp-cat-looks' },
    control: { label: 'Control', cls: 'sbp-cat-control' },
    sensing: { label: 'Sensing', cls: 'sbp-cat-sensing' },
    operators: { label: 'Operators', cls: 'sbp-cat-operators' },
    variables: { label: 'Variables', cls: 'sbp-cat-variables' },
    sound: { label: 'Sound', cls: 'sbp-cat-sound' },
    blocks: { label: 'Blocks', cls: 'sbp-cat-blocks' }
  };

  function categoryFor(line) {
    var l = line.toLowerCase();
    if (/^when\s+green\s+flag/.test(l) || /^when\s+/.test(l) || /^broadcast\s+/.test(l)) return 'events';
    if (/^forever/.test(l) || /^repeat\s+/.test(l) || /^if\s+</.test(l) || /^else/.test(l) || /^wait\s+/.test(l) || /^stop\s+/.test(l)) return 'control';
    if (/^move\s+/.test(l) || /^turn\s+/.test(l) || /^change\s+x\s+by/.test(l) || /^change\s+y\s+by/.test(l) ||
        /^set\s+x\s+to/.test(l) || /^set\s+y\s+to/.test(l) || /^go\s+to\s+x:/.test(l) || /^glide\s+/.test(l)) return 'motion';
    if (/^say\s+/.test(l) || /^think\s+/.test(l) || /^switch\s+costume/.test(l) || /^switch\s+backdrop/.test(l) ||
        /^show$/.test(l) || /^hide$/.test(l) || /^set\s+size/.test(l) || /^change\s+.*effect/.test(l) || /^next\s+costume/.test(l)) return 'looks';
    if (/^ask\s+/.test(l) || /^answer$/.test(l) || /^timer$/.test(l) || /touching\s+/.test(l)) return 'sensing';
    if (/^play\s+sound/.test(l) || /^start\s+sound/.test(l) || /^stop\s+all\s+sounds/.test(l) || /volume/.test(l)) return 'sound';
    if (/^set\s+\[/.test(l) || /^change\s+\[/.test(l) || /^show\s+variable/.test(l) || /^hide\s+variable/.test(l)) {
      if (/^set\s+\[[^\]]*\]\s+to\s+pick\s+random/.test(l)) return 'operators';
      return 'variables';
    }
    if (/pick\s+random/.test(l) || /^\(/.test(l) || /mod\s+/.test(l) || /round\s+/.test(l)) return 'operators';
    if (/key\s+\[/.test(l) && /pressed\?/.test(l)) return 'sensing';
    return 'blocks';
  }

  function explainFor(line, cat) {
    var l = line.toLowerCase();
    if (/^when\s+green\s+flag/.test(l)) return 'Starts this script when the green flag is clicked.';
    if (/^when\s+i\s+receive/.test(l)) return 'Starts a script when it hears a broadcast message.';
    if (/^when\s+this\s+sprite\s+clicked/.test(l)) return 'Starts a script when the player clicks the sprite.';
    if (/^when\s+/.test(l)) return 'A hat block. It starts the blocks under it when its event happens.';
    if (/^forever/.test(l)) return 'Repeats the blocks inside it forever, about 30 times a second.';
    if (/^repeat\s+/.test(l)) return 'Repeats the blocks inside it the number of times you set.';
    if (/^if\s+</.test(l)) return 'Only runs the blocks inside when the condition in the hexagon is true.';
    if (/^else/.test(l)) return 'Runs when the if check just above it was false.';
    if (/^wait\s+/.test(l)) return 'Pauses the script for the number of seconds you set.';
    if (/^broadcast\s+/.test(l)) return 'Sends a message to every sprite so another script can start.';
    if (/^change\s+x\s+by/.test(l)) return 'Slides the sprite left or right. A minus number moves left.';
    if (/^change\s+y\s+by/.test(l)) return 'Moves the sprite up or down. A minus number moves up on the Scratch stage.';
    if (/^set\s+x\s+to/.test(l)) return 'Puts the sprite at a fixed left or right position on the stage.';
    if (/^set\s+y\s+to/.test(l)) return 'Puts the sprite at a fixed up or down position on the stage.';
    if (/^move\s+/.test(l)) return 'Moves the sprite forward in the direction it is facing.';
    if (/^turn\s+/.test(l)) return 'Turns the sprite clockwise or anticlockwise by the number of degrees you set.';
    if (/^go\s+to\s+x:/.test(l)) return 'Sends the sprite straight to one spot on the stage.';
    if (/^say\s+/.test(l)) return 'Shows a speech bubble above the sprite.';
    if (/^switch\s+backdrop/.test(l)) return 'Changes the scene behind all the sprites.';
    if (/^switch\s+costume/.test(l)) return 'Changes which costume the sprite is showing.';
    if (/^show$/.test(l)) return 'Makes the sprite visible on the stage.';
    if (/^hide$/.test(l)) return 'Makes the sprite invisible without deleting it.';
    if (/^play\s+sound|^start\s+sound/.test(l)) return 'Plays a sound effect from the Sounds tab.';
    if (/^ask\s+/.test(l)) return 'Shows a question box and stores the answer in the answer block.';
    if (/^set\s+\[/.test(l)) return 'Puts a new value into a variable so later blocks can use it.';
    if (/^change\s+\[/.test(l)) return 'Adds to the value stored in a variable.';
    if (/pick\s+random/.test(l)) return 'Picks a random whole number between the two numbers you choose.';
    if (/key\s+\[.*pressed\?/.test(l)) return 'Checks whether a key is held down right now.';
    if (/touching\s+/.test(l)) return 'Checks whether the sprite is touching another sprite, colour or the edge.';
    if (cat === 'control') return 'Controls when and how often the blocks inside this script run.';
    if (cat === 'motion') return 'Moves or turns the sprite on the Scratch stage.';
    if (cat === 'looks') return 'Changes what the sprite or stage looks like.';
    if (cat === 'events') return 'An event block. It starts a script when something happens.';
    if (cat === 'sensing') return 'Checks something about the game, such as a key, a touch or the timer.';
    if (cat === 'operators') return 'Works with numbers or text to make a value.';
    if (cat === 'variables') return 'Stores a value your game can remember and change.';
    if (cat === 'sound') return 'Plays a sound or changes the volume.';
    return 'A Scratch block. Snap it under another block to make your script.';
  }

  function blockLines(solution) {
    return String(solution || '').split(/\r?\n/).map(function (line) {
      return line.trim();
    }).filter(function (line) {
      return line && !/^\/\//.test(line);
    }).slice(0, 16);
  }

  function buildPreview(step) {
    var lines = blockLines(step.solution);
    if (!lines.length) return null;
    var wrap = document.createElement('div');
    wrap.className = 'sbp-wrap';
    wrap.setAttribute('data-sbp-wrap', '');
    var head = document.createElement('p');
    head.className = 'sbp-head';
    var strong = document.createElement('strong');
    strong.textContent = 'Block preview';
    var span = document.createElement('span');
    span.textContent = 'Tap or click each block card to see what it does in Scratch.';
    head.appendChild(strong);
    head.appendChild(span);
    wrap.appendChild(head);
    var list = document.createElement('div');
    list.className = 'sbp-list';
    lines.forEach(function (line, index) {
      var cat = categoryFor(line);
      var meta = CATS[cat] || CATS.blocks;
      var details = document.createElement('details');
      details.className = 'sbp-block ' + meta.cls;
      if (index === 0) details.className += ' is-first';
      var summary = document.createElement('summary');
      var badge = document.createElement('span');
      badge.className = 'sbp-cat';
      badge.textContent = meta.label;
      var code = document.createElement('span');
      code.className = 'sbp-code';
      code.textContent = line;
      summary.appendChild(badge);
      summary.appendChild(code);
      var body = document.createElement('p');
      body.className = 'sbp-explain';
      body.textContent = explainFor(line, cat);
      details.appendChild(summary);
      details.appendChild(body);
      list.appendChild(details);
    });
    wrap.appendChild(list);
    return wrap;
  }

  var enhancing = false;
  function enhanceAll() {
    if (enhancing) return;
    var cfg = window.CW_CONFIG;
    if (!cfg || !Array.isArray(cfg.steps)) return;
    var cards = document.querySelectorAll('#stepsPanel .cw-step');
    if (!cards.length) return;
    enhancing = true;
    try {
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.querySelector('[data-sbp-wrap]')) continue;
        var num = Number(String(card.id || '').replace('card-', ''));
        var step = null;
        for (var j = 0; j < cfg.steps.length; j++) {
          if (cfg.steps[j].num === num) { step = cfg.steps[j]; break; }
        }
        if (!step || !step.solution) continue;
        var preview = buildPreview(step);
        if (!preview) continue;
        var anchor = card.querySelector('.cw-explain') || card.querySelector('.cw-goal') || card.querySelector('.cw-step-head');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(preview, anchor.nextSibling);
        else card.appendChild(preview);
      }
    } finally {
      enhancing = false;
    }
  }

  function wrapRenderSteps() {
    if (typeof window.renderSteps !== 'function' || window.renderSteps.__sbpWrapped) return false;
    var orig = window.renderSteps;
    var wrapped = function () {
      var result = orig.apply(this, arguments);
      try { enhanceAll(); } catch (e) {}
      return result;
    };
    wrapped.__sbpWrapped = true;
    try { window.renderSteps = wrapped; } catch (e) { return false; }
    return true;
  }

  function initScratchPreviews() {
    if (!window.CW_CONFIG) return;
    wrapRenderSteps();
    enhanceAll();
    var panel = document.getElementById('stepsPanel');
    if (panel && window.MutationObserver) {
      var pending = false;
      var observer = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        window.requestAnimationFrame(function () {
          pending = false;
          wrapRenderSteps();
          enhanceAll();
        });
      });
      observer.observe(panel, { childList: true });
    }
    window.addEventListener('load', function () {
      wrapRenderSteps();
      enhanceAll();
    });
  }

  function initPrintButtons() {
    if (document.__tuPrintBound) return;
    document.__tuPrintBound = true;
    document.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('[data-tu-print]') : null;
      if (!target) return;
      e.preventDefault();
      window.print();
    });
  }

  function boot() {
    initPrintButtons();
    initScratchPreviews();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
