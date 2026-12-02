/* tinkercad-ep5-phonestand-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Planning a phone stand requires knowing your phone\u0027s dimensions: width, height, thickness, and how much of the bottom you want supported. Measure your phone before modelling. A good stand holds the phone at a 65 - 70-degree angle for comfortable viewing while lying flat or sitting at a desk.',
      mistake: 'Designing for a specific phone model only. If the stand works only for a 6.1-inch phone and your friend has a 6.7-inch phone, the design is useless to others. Build with a universal lip (25 mm wide, 10 mm tall) that holds phones from 60 mm to 80 mm wide.'
    },
    2: {
      why: 'The base plate is the foundation  -  it must be wide enough to prevent tipping. For a phone stand, the base should extend at least 60% of the phone\u0027s height behind the rear support. A 100 mm × 70 mm × 3 mm base provides stability for most phones.',
      mistake: 'Making the base too narrow (under 50 mm depth). A narrow base tips backward under the weight of the phone, especially for large phones. The centre of mass of the phone+stand system must be above the base footprint  -  make the base generously wide.'
    },
    3: {
      why: 'The back support is a tilted rectangular wall that the phone leans against. Use TinkerCAD\u0027s rotation handle to tilt a Box by 20 - 25 degrees (from vertical). The support height should exceed the phone\u0027s height by 10 mm so the top of the phone doesn\u0027t hang over the support edge.',
      mistake: 'Making the back support vertical (90 degrees). A vertical support forces the phone to stand straight up  -  which is unstable and uncomfortable to view. Tilt the support 20 - 25 degrees backward so the phone sits at a comfortable viewing angle.'
    },
    4: {
      why: 'The lip is a small horizontal ledge at the base of the support that stops the phone from sliding down. It is a Box (20 mm wide × 5 mm tall × 3 mm deep) fused to the junction between the base plate and the back support. Without the lip, the phone slides off the stand.',
      mistake: 'Making the lip too tall. A lip taller than 10 mm covers the phone\u0027s charging port and home button. Keep it at 5 - 8 mm  -  just enough to catch the bottom edge of the phone without obstructing anything important.'
    },
    5: {
      why: 'Hollowing the back support removes material (and print time) without losing structural strength. Use a Box Hole (the same dimensions as the support but 2 mm smaller on each side) placed inside the support and grouped. This leaves a 2 mm thick shell  -  structurally strong while reducing filament use by 30 - 40%.',
      mistake: 'Hollowing the back support all the way to 0 wall thickness. The shell needs at least 1.5 - 2 mm wall thickness to be structurally sound. A 1 mm wall will flex under the weight of a phone and may crack. Keep walls at a minimum of 2 mm.'
    },
    6: {
      why: 'The cable slot is a rectangular void (8 mm wide × 4 mm tall) at the centre bottom of the lip, allowing a USB-C or Lightning cable to pass through while the phone sits in the stand. Creating it as a Box Hole grouped with the lip cuts a clean channel.',
      mistake: 'Placing the cable slot off-centre. Most charging ports are centred on the phone\u0027s bottom edge. If the slot is off-centre by more than 5 mm, the cable will push the phone sideways in the stand. Centre the slot precisely.'
    },
    7: {
      why: 'Rounding edges uses the <strong>Rounded Box</strong> shape (a base shape in TinkerCAD\u0027s library with an adjustable fillet radius) or the subtract-cylinder trick at corners. For a stand, round all outer edges to 2 mm  -  it looks more professional, is safer to handle, and reduces sharp stress points that could crack.',
      mistake: 'Rounding edges as the first step, before the design is finalised. If you later need to change the base dimensions, you must redo the rounding. Add edge rounding as the final step, after all functional geometry is complete.'
    },
    8: {
      why: 'Before exporting, test the design by placing your actual phone against the TinkerCAD design on screen (take a photo of your phone against a ruler and import it as a reference). Check the angle, the lip height and the cable slot alignment. Better: print a low-infill prototype first.',
      mistake: 'Exporting and printing without a visual check. The TinkerCAD viewer shows the design from multiple angles but doesn\u0027t substitute for a physical test. If you can\u0027t print a prototype, at least view the design from the exact angles your phone will approach it and check for obvious fit problems.'
    },
    9: {
      why: 'Infill (the internal structure percentage) affects weight and strength. For a phone stand, 20 - 30% infill is sufficient  -  a gyroid or honeycomb pattern provides strength in all directions without excessive material. Higher infill (50%+) is overkill for a static display stand.',
      mistake: 'Printing at 100% infill to \u0027make it stronger\u0027. 100% infill uses 3 - 5× more filament and takes 3× longer to print  -  with almost no practical strength benefit for a static stand that never experiences impact loads. 20% infill is structurally fine for this use case.'
    },
  };

  function injectAllFoldouts() {
    document.querySelectorAll('.step-card[data-step]').forEach(function (card) {
      var stepNum = parseInt(card.getAttribute('data-step'), 10);
      var d = INSIGHTS[stepNum];
      if (!d) return;
      var body = card.querySelector('.step-body');
      if (!body) return;
      if (body.querySelector('.step-insights')) return;
      var anchor = body.querySelector('.quiz-gate') || body.querySelector('.concept-fill') ||
        body.querySelector('.order-challenge') || body.querySelector('.code-challenge') || body.querySelector('.tf-round');
      var html = '<div class="step-insights">' +
        (d.why ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">&#x1F4A1;</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>' : '') +
        (d.mistake ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">&#x26A0;&#xFE0F;</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>' : '') +
        '</div>';
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      if (anchor) body.insertBefore(tmp.firstChild, anchor);
      else body.appendChild(tmp.firstChild);
    });
  }
  document.addEventListener('DOMContentLoaded', injectAllFoldouts);
})();
