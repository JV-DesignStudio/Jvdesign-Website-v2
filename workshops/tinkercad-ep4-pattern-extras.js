/* tinkercad-ep4-pattern-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Drawing your design on paper before opening TinkerCAD is the fastest way to plan. Sketch the outline, mark where bubbles or holes go, and decide on overall dimensions. This turns the CAD session from exploration into execution  -  you know what you are building before you start.',
      mistake: 'Opening TinkerCAD and experimenting before having a plan. Freeform exploration works for art projects but not for precision design. For a patterned object that must print well, knowing your shapes and dimensions ahead of time produces better results in less time.'
    },
    2: {
      why: 'A custom outline shape is built from TinkerCAD\u0027s <strong>Box</strong> and <strong>Cylinder</strong> shapes combined. For a rounded rectangle: start with a Box, then place a Cylinder at each corner (same height, with radius = rounding amount) and Group all shapes. The result is a smooth-cornered outline with precise dimensions.',
      mistake: 'Trying to draw a custom shape with the <strong>Scribble</strong> tool. Scribble creates freehand SVG-like paths that are hard to control precisely and often create non-watertight meshes. Use primitive shapes (Box + Cylinder) combined via Boolean union for clean, printable outlines.'
    },
    3: {
      why: 'TinkerCAD\u0027s <strong>Ruler</strong> tool (press R) snaps your cursor to exact millimetre grid positions. Enabling it shows coordinates as you drag, making it easy to place shapes at precise offsets from each other. For a repeating pattern, the Ruler is essential for consistent spacing.',
      mistake: 'Moving shapes by dragging without the Ruler. Free-drag placement looks approximate in the editor but becomes obviously uneven when printed. For any repeating pattern, type exact coordinate values or use the Ruler to snap to defined positions.'
    },
    4: {
      why: 'Bubbles in a pattern follow a grid. Place one bubble, duplicate it, move it one pitch to the right, duplicate again, etc. After completing row 1, group the row and duplicate the group downward. This group-and-duplicate workflow is TinkerCAD\u0027s most powerful repetition technique.',
      mistake: 'Placing each bubble manually without duplicating from a master. 20 bubbles placed one-by-one with manually typed coordinates takes 20× longer than duplicating a row group 5 times. Use the duplicate-and-drag pattern religiously.'
    },
    5: {
      why: 'Mixing bubble sizes adds visual interest. Use a standard bubble (10 mm sphere) alongside small accents (6 mm) or feature bubbles (14 mm). Keeping all bubbles on the same Z-level (depth) ensures they all press consistently when printed in flexible material.',
      mistake: 'Using more than 3 different bubble sizes in one design. Too many size variations make the pattern look random rather than designed. Pick 2 - 3 sizes and distribute them deliberately (e.g. large bubbles at corners, medium bubbles in rows, small accent bubbles at intersections).'
    },
    6: {
      why: 'The hole technique (shape → Hole → Group with base) creates impressions. It is the same technique used in the Pop-It workshop. The key insight is that <strong>any solid shape can become a void</strong>  -  a star, a letter, a custom silhouette  -  giving you full creative freedom for the pattern.',
      mistake: 'Forgetting to group before moving on. If you change a shape to Hole but do not group it with the base plate, the hole has no effect  -  it floats as an invisible void. Group immediately after setting a shape (or group of shapes) to Hole.'
    },
    7: {
      why: 'Decorative elements (a border line, a central logo, engraved initials) are added as either raised solids or Hole voids. Raised elements (depth +0.4 mm) print without issues. Very small decorative details (under 1 mm wide) may not resolve at standard print resolutions  -  keep decorative lines at least 1.2 mm wide.',
      mistake: 'Adding decorative detail to the bottom face. The bottom face is the first layer printed  -  it is pressed against the bed and often has the highest surface quality. Decorative detail on the bottom face can get crushed by the first-layer squish. Put decoration on the top face.'
    },
    8: {
      why: 'TinkerCAD\u0027s colour selector changes the preview colour only. For a physical colour-themed object, design for one filament colour and use post-print painting, or use a slicer colour-change plugin at a specific layer height for a two-tone effect. Decide whether colour is in the design or in the printing process.',
      mistake: 'Designing separate parts for each colour and expecting the slicer to colour-match them. Without a multi-material printer, the slicer prints everything in the loaded filament. Plan for one-filament printing unless your printer has multi-material capability.'
    },
    9: {
      why: 'Wall thickness minimum is 1.2 mm for structural walls (3 × 0.4 mm nozzle width) and 0.8 mm for decorative detail. Overhangs beyond 45° need supports, which add print time and leave marks. TinkerCAD\u0027s <strong>Top View</strong> and <strong>Side View</strong> help identify walls that might be too thin or overhangs that might need supports.',
      mistake: 'Ignoring wall thickness until after exporting. Thin walls that look fine in TinkerCAD (which renders everything solid) become holes in the actual print. Check wall thickness before exporting and add material anywhere that falls below 1.2 mm.'
    },
    10: {
      why: 'TinkerCAD designs can be shared via a public link  -  no account needed to view. Click the design name, choose \u0027Share\u0027, and copy the view link. Recipients can inspect the 3D model in their browser. For collaboration, \u0027Copy and Tinker\u0027 lets others edit their own copy of your design.',
      mistake: 'Sharing the TinkerCAD edit link (the full URL in your browser bar). The edit link gives full editing access to your design  -  anyone with it can modify your work. Always share via the official Share dialog which generates a read-only view link.'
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
