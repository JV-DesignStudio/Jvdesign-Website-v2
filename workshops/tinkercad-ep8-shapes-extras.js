/* tinkercad-ep8-shapes-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Planning the full set before modelling prevents inconsistency. Decide on a consistent scale (e.g. all shapes fit within a 40 mm bounding cube), a consistent colour code (cube = red, sphere = blue, etc.) and a consistent label style (number on each shape). Planning this once applies uniformly to all 10 shapes.',
      mistake: 'Modelling each shape independently with no size constraints. After 15 shapes, some will be 30 mm and some 50 mm  -  the \u0027set\u0027 won\u0027t look like a set. Define a maximum bounding box before modelling shape 1 and enforce it for all subsequent shapes.'
    },
    2: {
      why: 'A perfect cube in TinkerCAD is a Box with all three dimensions equal. Use 35 mm × 35 mm × 35 mm. The key point: use the width, depth and height fields (not the corner drag handle) to ensure all three dimensions are exactly equal, not approximately equal.',
      mistake: 'Using the corner drag handle to make the cube \u0027look equal\u0027. Visual equality in TinkerCAD\u0027s perspective view is deceptive  -  a shape that appears cubic may be 35 × 35 × 36 mm. Always type dimensions numerically for a perfect cube.'
    },
    3: {
      why: 'A sphere in TinkerCAD\u0027s basic shape library is perfect by default. Scale it to 35 mm diameter uniformly (hold Shift while dragging, or type equal values in all three dimension fields). The sphere\u0027s smooth surface demonstrates the fundamental difference between planar-faced and curved surfaces.',
      mistake: 'Using a low-polygon approximation for the sphere. TinkerCAD\u0027s sphere is already a smooth mesh  -  there is no option to lower polygon count. If you are designing your own sphere in CAD, more polygons = smoother sphere, up to the resolution of the printer.'
    },
    4: {
      why: 'A cylinder has two circular faces and one curved surface. Create it with TinkerCAD\u0027s Cylinder shape, set radius = 17 mm and height = 35 mm. The cylinder demonstrates how 2D circles extruded in one direction create a 3D form  -  the foundation of parametric design.',
      mistake: 'Using a very low number of sides for the cylinder (TinkerCAD allows you to set the number of sides). The default 64-side cylinder looks smooth and cylindrical. Reducing to 8 sides makes it look octagonal. Keep the default for a shape set meant to teach geometry.'
    },
    5: {
      why: 'A cone is a Cylinder with one end scaled to zero (a point). In TinkerCAD, use the <strong>Cone</strong> shape from the basic library. Scale it to 35 mm diameter at the base, 35 mm height. The cone demonstrates tapering  -  a key concept in architectural, automotive and product design.',
      mistake: 'Confusing a cone with a pyramid. A cone has a circular base; a pyramid has a polygonal base. For a geometry shape set, both should be distinct and correctly labelled.'
    },
    6: {
      why: 'A pyramid is a Box with its top face scaled to a point. In TinkerCAD use the <strong>Pyramid</strong> shape from the basic library. Scale it to 35 mm × 35 mm base and 35 mm height. The pyramid demonstrates triangular faces converging to an apex  -  it appears in architecture, packaging and mathematics.',
      mistake: 'Scaling the pyramid so it looks flat (very wide base, very short height). A flat pyramid is not recognisable as a pyramid at a glance. Keep the aspect ratio close to 1:1:1 (base width ≈ height) for instant visual recognition.'
    },
    7: {
      why: 'A triangular prism is a shape with two triangular faces and three rectangular faces. TinkerCAD does not have a native triangular prism  -  build it by creating a Box and subtracting a diagonal Wedge shape (available in the basic library). Scale to 35 mm × 35 mm × 35 mm.',
      mistake: 'Trying to build a triangular prism from three separate Box shapes. Joining three boxes is structurally possible but creates alignment headaches. Use the TinkerCAD <strong>Wedge</strong> shape (a triangular prism by another name) directly from the basic library.'
    },
    8: {
      why: 'A hexagonal prism is a Cylinder with 6 sides (set the side count to 6 in TinkerCAD\u0027s shape inspector). Scale to 35 mm across flats and 35 mm height. The hexagonal prism introduces regular polygons beyond squares and triangles  -  found in honeycomb structures, bolts and architectural tiles.',
      mistake: 'Trying to build a hexagonal prism by placing six rectangular boxes in a ring. This is tedious and imprecise. TinkerCAD\u0027s Cylinder shape has a \u0027sides\u0027 parameter  -  set it to 6 for an instant hexagonal prism.'
    },
    9: {
      why: 'A torus is a doughnut shape  -  a circle rotated around an axis. TinkerCAD\u0027s basic library includes a Torus shape. Set the outer radius (tube centre circle) and inner radius (tube thickness) to give a recognisable doughnut proportion. Scale to fit within the 40 mm bounding box.',
      mistake: 'Making the torus tube too thin. A very thin-walled torus (tube radius under 2 mm) is fragile when printed, especially at the bottom where it contacts the print bed. Keep the tube radius at least 4 mm for a durable printable torus.'
    },
    10: {
      why: 'Adding numbers to each shape (1 - 10) makes them into a counting set as well as a geometry set. Use TinkerCAD\u0027s Text shape in a simple font (Arial, 6 mm height). Place each number on the flattest face of the corresponding shape. For the sphere and torus (no flat face), create a small flat platform for the number.',
      mistake: 'Placing numbers on curved surfaces. Text on a curved surface in TinkerCAD prints well only if the text depth matches the surface curvature  -  otherwise the text floats above or sinks into the surface. For curved shapes, add a small flat pad first and place the text on the pad.'
    },
    11: {
      why: 'The storage tray is a rectangular box with individual compartments for each shape. Measure the largest shape in the set (likely the cube at 35 mm) and make each compartment 36 mm × 36 mm × 36 mm (1 mm clearance per side). The tray wall between compartments should be 2 mm thick.',
      mistake: 'Making compartments exactly the shape dimensions with no clearance. If the cube is 35 mm and the compartment is 35 mm, the cube will not fit after printing  -  friction and tolerances guarantee it. Add 1 - 2 mm clearance per side.'
    },
    12: {
      why: 'Size compartments by measuring your largest shape first. TinkerCAD\u0027s measurement tool (ruler icon) gives you the exact bounding box of any selected object. Use these measurements + 1 mm clearance per side for each compartment. Having a consistent compartment size (all 37 mm × 37 mm) makes the tray easier to design and manufacture.',
      mistake: 'Using different compartment sizes for each shape. While the shapes vary, standardising compartment size (to fit the largest shape) simplifies the tray design and allows any shape to be stored in any compartment  -  a more flexible and practical tray.'
    },
    13: {
      why: 'Labels in the compartments use TinkerCAD\u0027s Text shape (small, 4 mm height, 0.4 mm depth) placed on the bottom face of each compartment. Labels help children identify where each shape belongs  -  an important educational feature for a sorting tray.',
      mistake: 'Placing labels on the inside walls instead of the floor. Text on a vertical wall is harder to read when looking down into the tray. Place labels on the compartment floor for easy top-down readability.'
    },
    14: {
      why: 'Colour coding in TinkerCAD is for visualization only  -  a blue sphere in the editor prints in whatever filament is loaded. For a physical colour-coded set, you have three options: (1) paint shapes after printing, (2) print each shape in a different filament colour (swap filament between prints), or (3) use a slicer colour-change command at layer height 0.',
      mistake: 'Presenting the TinkerCAD colour-coded rendering to students as the final product without explaining that printing requires separate filament. Manage expectations early: the colours in TinkerCAD are design-time markers, not print instructions.'
    },
    15: {
      why: 'Batch printing means arranging multiple shapes on the print bed in the slicer to print in one job. Group shapes of similar height together (all 35 mm cubes on one plate, the tray on a separate plate). Printing efficiency: a plate of 4 cubes takes only slightly longer than printing 1 cube alone  -  the printer moves to each one in the same session.',
      mistake: 'Printing all 10 shapes one at a time, one per print job. Each job requires you to be present for startup. Batch printing (3 - 4 shapes per plate) reduces your total time at the printer by 60 - 70%. Arrange shapes with 5 mm spacing between them and confirm in the slicer\u0027s preview that none overlap.'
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
