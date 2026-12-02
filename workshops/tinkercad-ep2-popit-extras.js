/* tinkercad-ep2-popit-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Starting a new design in TinkerCAD gives you a fresh workplane. Using a descriptive name (\u0027Pop-It Sensory Toy\u0027) rather than the default \u0027Design 1\u0027 means you can find it in your projects list later. TinkerCAD auto-saves every change  -  you never need to press Save manually.',
      mistake: 'Naming the design only at the end. TinkerCAD auto-saves with the current name  -  if the browser crashes while it\u0027s called \u0027Design 1\u0027, you\u0027ll struggle to identify it among other unnamed projects.'
    },
    2: {
      why: 'The base plate is a flat <strong>Box</strong> shape. For a 4×3 bubble grid with 12 mm bubbles and 2 mm gaps, the base should be approximately 60 mm × 46 mm × 2 mm. Getting the base size right now prevents needing to rescale later when the bubbles are aligned.',
      mistake: 'Making the base plate too thin (under 1.5 mm). A 1 mm base plate will be fragile and may warp during printing, especially with flexible TPU filament. Keep the base at least 2 mm for rigidity.'
    },
    3: {
      why: 'One bubble is a <strong>Sphere</strong> scaled to roughly 10 mm × 10 mm × 6 mm (slightly squashed). Spheres in TinkerCAD are perfect by default  -  squashing them makes them look like real pop-it bubbles. The slight squash also reduces print height and makes the design more printable.',
      mistake: 'Using a full sphere (10 mm height) for each bubble. Full spheres need supports underneath when printing because of the overhanging curve. A squashed sphere (height ≈ 60% of diameter) can often print without supports because the bottom is flatter.'
    },
    4: {
      why: 'Duplicating in TinkerCAD (Ctrl+D) copies the shape at the same position. After duplicating, drag the copy to the right by the bubble diameter plus the gap (12 mm total). Duplicating a second time and dragging again gives you 3 bubbles in a row. For the 4th, duplicate and drag once more.',
      mistake: 'Measuring each copy by eye. Even 1 mm inconsistency between bubble gaps is obvious when printed. Use the ruler (press R) or type exact coordinates in the position boxes to ensure equal spacing.'
    },
    5: {
      why: 'To create a full 4×3 grid, group the 4 bubbles in one row (Ctrl+G), then duplicate the row group and move it down by one bubble pitch (12 mm). Duplicate again for the third row. This technique  -  build one, duplicate the unit  -  is the core design pattern for any repeated pattern in TinkerCAD.',
      mistake: 'Placing all 12 bubbles individually without grouping by row. Placing 12 items one by one takes 12× as long as placing 4 and duplicating. The row-group-duplicate technique scales to any grid size.'
    },
    6: {
      why: 'To make bubbles push downward into the base, select all bubble shapes and change them to <strong>Hole</strong> using the Hole button (the inspector panel on the right, or the dropdown on the shape). Hole shapes subtract material when grouped. Before grouping, the holes appear as transparent spheres floating on the base  -  that is correct.',
      mistake: 'Changing bubbles to holes before positioning them. Once a shape is set to Hole, it becomes slightly transparent and harder to see. Keep bubbles as solid shapes, position them all, then switch them all to Hole in one selection before grouping.'
    },
    7: {
      why: 'Use TinkerCAD\u0027s <strong>Align</strong> tool (top toolbar) to snap all bubble holes to the exact vertical centre of the base plate (Align → Y axis → middle). Without alignment, some bubbles may protrude above the base or not go deep enough  -  both cause print failures.',
      mistake: 'Grouping before aligning. Once grouped, the align tool treats the whole group as one object. Align individual components first, then group.'
    },
    8: {
      why: 'Grouping with Ctrl+G (all selected: base + all bubble holes) cuts the holes. The result is a base plate with dome-shaped impressions on top. Run TinkerCAD\u0027s <strong>View from Top</strong> check to confirm all holes are circular and evenly spaced before exporting.',
      mistake: 'Only grouping some shapes. If you accidentally miss selecting one bubble hole before grouping, it stays as a floating solid sphere on top of the design. Always use Ctrl+A to select all before grouping to avoid missed holes.'
    },
    9: {
      why: 'A border rim is a hollow Box  -  an outer Box minus an inner Box (Hole). The rim raises the edges of the base plate, making the pop-it more rigid and giving it a finished look. The rim height should match the base plate height so it merges flush.',
      mistake: 'Making the border rim too tall. A rim taller than the bubbles looks odd and prevents the bubbles from being pressed. The rim height should match the base plate thickness, not extend above the bubble height.'
    },
    10: {
      why: 'Adding your name uses the <strong>Text</strong> shape in TinkerCAD\u0027s shape library. Set the depth to 0.4 mm (one print layer) for raised text, or convert to Hole for engraved text. The font \u0027Multilanguage\u0027 works well for legibility at small sizes.',
      mistake: 'Using a very small font size on a keychain-sized object. Text smaller than 4 mm height becomes illegible after printing because the nozzle cannot trace the letterforms accurately. Keep text at 5 mm height minimum.'
    },
    11: {
      why: 'TPU (Thermoplastic Polyurethane) is a flexible filament that makes the pop-it actually poppable. Its Shore hardness rating (95A is fairly firm, 85A is very flexible) affects how satisfying the pop feels. Standard PLA will print the same shape but won\u0027t flex  -  it will crack under pressure.',
      mistake: 'Printing a pop-it in PLA. PLA is rigid  -  the bubbles will not flex and will snap instead of pop. This is the most common beginner mistake. Use TPU filament or choose a printing service that offers flexible materials.'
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
