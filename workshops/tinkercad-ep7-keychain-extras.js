/* tinkercad-ep7-keychain-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Popular keychain shapes: rounded rectangle (classic tag), heart, star, animal silhouette, or shield. Choose one that leaves room for text and a keyring hole without the design becoming too thin at any point. For a first keychain, a rounded rectangle (40 mm × 25 mm) is the most reliable shape to work with.',
      mistake: 'Choosing a shape with very thin protrusions (like a claw or spike). Thin printed sections under 2 mm break easily when keychains are in a pocket or bag. If your design has fine details, make them thicker than you think necessary  -  keychains take a lot of physical abuse.'
    },
    2: {
      why: 'A keychain should be 40 - 55 mm in its longest dimension  -  large enough to find easily but small enough for a pocket. Thickness should be 4 - 6 mm: thick enough to be strong, thin enough to not bulk up a pocket. Set these dimensions early before adding detail.',
      mistake: 'Making the keychain too large (over 60 mm). A large keychain is cumbersome and annoying in a pocket or bag. Keep it pocket-friendly.'
    },
    3: {
      why: 'The keyring hole is a <strong>Cylinder Hole</strong>, 6 - 8 mm in diameter, placed 3 - 4 mm from the top edge. The wall between the hole and the edge must be at least 2 mm thick (so: if the keychain is 40 mm wide and the hole is 7 mm, centre the hole at X = 20 mm to maintain equal wall thickness on both sides).',
      mistake: 'Placing the keyring hole too close to the edge (less than 2 mm wall thickness). Keychains experience constant pulling force through the ring hole. A 1 mm wall will crack within days. Keep at least 3 mm of material around the hole in all directions.'
    },
    4: {
      why: 'TinkerCAD\u0027s <strong>Text</strong> shape (in the shape library) creates 3D text from a string input. Set depth to 0.8 - 1.2 mm for raised text, or convert to Hole for engraved text. Use a sans-serif font (the default \u0027Arial\u0027 works well) for clarity at small sizes. Set letter height to at least 5 mm.',
      mistake: 'Using a decorative font at small sizes. Cursive or ornate fonts at 4 - 5 mm letter height become unreadable after printing because the nozzle cannot trace the complex curves. Use simple fonts (Arial, Multilanguage) for text under 8 mm height.'
    },
    5: {
      why: 'After placing text, use TinkerCAD\u0027s <strong>Align</strong> tool to centre it horizontally on the keychain. Then position it vertically to leave balanced margins above and below. Using Align → Center X on both the text and the keychain body ensures perfect horizontal centering in one click.',
      mistake: 'Centering text by eye. Text that looks centered in a perspective view is often slightly off. Use the Align tool (top toolbar) to snap the text to exact center  -  it takes 2 seconds and is always precise.'
    },
    6: {
      why: 'Raised text (solid, positive) prints reliably and is easier to read by touch. Engraved text (Hole, negative) is harder to clean (filament can fill fine grooves) and requires a smooth top surface. For keychains, raised text is generally more durable and legible. Choose based on aesthetic preference, not technical necessity.',
      mistake: 'Using very shallow raised text (under 0.4 mm). One print layer (0.2 mm) of raised text may not adhere to the layer below after surface contact wear  -  the text rubs off. Keep raised text at least 0.6 mm height (3 print layers).'
    },
    7: {
      why: 'Group the keychain base and text before exporting. In TinkerCAD, solid shapes and Holes that are not grouped cannot be exported correctly  -  ungrouped elements are treated as separate objects in the STL. After grouping, the colour swatch for the group becomes your design\u0027s display colour.',
      mistake: 'Exporting without grouping. TinkerCAD STL export exports grouped models as one watertight mesh. Ungrouped, the base and text are two separate STLs in the export  -  most slicers will treat them as separate objects and may print them at separate locations.'
    },
    8: {
      why: 'Layer height affects surface quality and print time. For a keychain: 0.2 mm layer height balances quality and speed. 0.1 mm gives smoother curves (better for text and organic shapes) at 2× the print time. 0.3 mm is fast but text edges look stepped. Set layer height based on how much time you have and how much surface quality matters.',
      mistake: 'Using the same layer height for every project. A keychain with fine text benefits from 0.1 mm layers; a large structural bracket is fine at 0.3 mm. Match layer height to the project\u0027s detail level.'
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
