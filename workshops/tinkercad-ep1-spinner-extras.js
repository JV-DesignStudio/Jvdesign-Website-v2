/* tinkercad-ep1-spinner-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'TinkerCAD runs entirely in the browser  -  no install, no admin rights. Creating an Autodesk account saves your designs to the cloud so they\u0027re accessible from any computer. The free tier is permanent for personal and educational use.',
      mistake: 'Using a shared school computer without logging in. If you work without an account, your design is lost when you close the tab. Always sign in before starting so TinkerCAD auto-saves your progress.'
    },
    2: {
      why: 'The TinkerCAD workspace has three key panels: the <strong>Shape Library</strong> (right), the <strong>Workplane</strong> (the flat grid you build on), and the <strong>Top toolbar</strong> (undo, group, align). The <strong>View cube</strong> top-right lets you switch between perspective and orthographic views. Getting comfortable here saves time on every future project.',
      mistake: 'Zooming all the way out to see the whole grid before placing your first shape. Start zoomed in at a comfortable working scale (the default view)  -  if you zoom out too much, small shapes become impossible to click and drag precisely.'
    },
    3: {
      why: 'The central hub is a <strong>Cylinder</strong> set to a small diameter (e.g. 20 mm × 8 mm). Cylinders in TinkerCAD are defined by diameter and height. The hub is the structural core of the spinner  -  getting its dimensions right now prevents asymmetry problems when you attach the arms.',
      mistake: 'Using a Box for the hub instead of a Cylinder. A box hub creates sharp corners that can catch on fingers during spin. A cylinder is aerodynamically balanced and visually cleaner for a spinner body.'
    },
    4: {
      why: 'Resizing in TinkerCAD uses the white handle squares around the shape. Clicking a shape and dragging a corner scales it. For precise sizes, click the measurement label that appears (e.g. \u002720.00\u0027) and type the exact value. Precision matters for 3D printing  -  a spinner that is 2 mm thicker than planned won\u0027t fit its bearing.',
      mistake: 'Dragging a corner handle to resize freehand. Freehand dragging rarely produces round numbers, which makes aligning arms later difficult. Always type exact dimensions in the measurement boxes for components that must be symmetrical.'
    },
    5: {
      why: 'Spinner arms are elongated shapes (Boxes or Rounded Boxes) attached to the central hub. Each arm should be long enough to create centrifugal weight during spin (20 - 30 mm beyond the hub edge) but not so long that they flex under rotation. Using a Rounded Box (Fillet = 2) prevents sharp edges.',
      mistake: 'Making arms too thin. A 2 mm thick arm will likely snap at the junction with the hub after a few drops. Keep arms at least 4 - 5 mm thick, especially where they meet the hub  -  this is the highest-stress point.'
    },
    6: {
      why: '120-degree spacing means three arms each separated by exactly one-third of a full rotation. TinkerCAD\u0027s <strong>Ruler</strong> and the rotation handle (curved arrow) let you snap rotation to 1-degree increments by holding Shift while rotating. Duplicate arm 1 and rotate the duplicate by 120°, then duplicate again and rotate by 240°.',
      mistake: 'Placing arms by eye rather than using exact rotation values. Even a 5-degree error in arm placement creates an unbalanced spinner that wobbles and doesn\u0027t spin smoothly. Use the rotation input field (click the angle value and type 120) for precision.'
    },
    7: {
      why: 'The center hole is a <strong>Cylinder</strong> shape set to <strong>Hole</strong> (orange colour in TinkerCAD). Set its diameter to match your bearing (most 608 bearings need a 22 mm hole, but measure yours first). Position it at the exact centre of the hub and <strong>Group</strong> hub + hole to cut the hole.',
      mistake: 'Making the hole too tight for the bearing. If the hole is exactly 22 mm and the bearing is 22 mm, the bearing won\u0027t press in  -  there\u0027s no clearance. Add 0.2 - 0.4 mm to the hole diameter for a snug press fit. This is called a <strong>tolerance</strong>.'
    },
    8: {
      why: 'Grouping (Ctrl+G) in TinkerCAD combines all selected shapes into one object, applying all Holes as subtractions. Before grouping, TinkerCAD shows holes as transparent orange  -  they don\u0027t subtract yet. After grouping, holes become real voids. <strong>Always group before exporting</strong>  -  ungrouped holes will not be subtracted in the STL.',
      mistake: 'Grouping before positioning everything correctly. Once grouped, editing individual parts requires ungrouping (which can break hole assignments). Finalise all positions, sizes and rotations before grouping.'
    },
    9: {
      why: 'STL is the universal 3D printing format. TinkerCAD exports a watertight STL (no gaps in the mesh) automatically, which is what slicers (Cura, PrusaSlicer) need. Download the file and open it in your slicer software to set layer height, infill and supports before sending to the printer.',
      mistake: 'Exporting OBJ instead of STL. OBJ is for rendering software (Blender, Maya). 3D printers expect STL. Some slicers accept OBJ, but STL is the universal standard  -  always export STL for printing.'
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
