/* tinkercad-ep3-blocks-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Planning block dimensions before modeling saves significant rework. A standard building block is 32 mm × 32 mm × 32 mm  -  large enough for children to handle easily and small enough to build in quantity. Write down: block size, peg diameter, peg height and magnet hole diameter before opening TinkerCAD.',
      mistake: 'Starting with \u0027any size\u0027 blocks. When you later try to make two blocks connect, you discover the pegs are misaligned because the block sizes were rounded differently. Plan dimensions on paper first  -  it takes 5 minutes and prevents 30 minutes of rework.'
    },
    2: {
      why: 'Rounding edges (using TinkerCAD\u0027s <strong>Rounded Box</strong> or a Boolean-subtract cylinder trick at corners) makes blocks safer for children and reduces the chance of layer separation during printing. A 2 mm fillet is enough to remove sharpness without significantly weakening the block.',
      mistake: 'Skipping edge rounding to save time. Sharp cubic edges are uncomfortable to hold and can irritate children\u0027s hands. The <strong>Rounded Box</strong> shape in TinkerCAD\u0027s basic library creates rounded edges automatically  -  there is no reason to use a plain Box for a handheld toy.'
    },
    3: {
      why: 'Magnet holes are cylindrical voids. For a 10 mm × 3 mm disc magnet, the hole should be 10.3 mm diameter × 3.1 mm deep (0.3 mm tolerance all round). Position holes at the exact centre of each face. Magnets are inserted after printing and secured with a dab of glue.',
      mistake: 'Making magnet holes too tight. A 10 mm hole for a 10 mm magnet requires force-pressing the magnet in, which can crack the printed block. Add at least 0.2 - 0.3 mm to each dimension for a comfortable press fit.'
    },
    4: {
      why: 'Tolerance is the deliberate gap between two mating parts. For 3D printing, parts that must fit together (peg into socket) need 0.2 - 0.5 mm clearance depending on printer calibration. Too tight = won\u0027t connect. Too loose = falls apart. The standard for a press-fit joint is 0.3 mm clearance on the radius.',
      mistake: 'Designing parts at their nominal size with no tolerance. A 10 mm peg into a 10 mm hole will never go in  -  3D-printed surfaces have a slight roughness and expansion. Always add clearance to mating parts.'
    },
    5: {
      why: 'Aligning six holes (one per face) symmetrically uses TinkerCAD\u0027s <strong>Align</strong> tool. Place each hole at the face centre by: (1) dragging the hole to approximately the right position, (2) selecting the hole + the block and using Align → Center to snap the hole to the block\u0027s midpoint on that axis.',
      mistake: 'Placing magnet holes by typing coordinates manually without using Align. Calculating the exact centre of a 32 mm block is easy (16 mm), but on more complex shapes, the Align tool is far faster and eliminates arithmetic errors.'
    },
    6: {
      why: 'Mirroring a block saves building the other half separately. TinkerCAD doesn\u0027t have a native mirror tool, but you can duplicate the block and scale it by -1 on the axis you want to mirror (e.g. X scale = -1 to flip left-right). This works correctly for symmetric shapes like a rectangular block.',
      mistake: 'Duplicating and manually repositioning instead of mirroring for symmetric shapes. For a symmetric block, duplication without mirroring gives you two identical copies  -  not a mirror image. When pegs on one face must connect to sockets on the opposite face of another block, mirroring ensures the geometry matches.'
    },
    7: {
      why: 'Pegs are small cylinders (8 mm diameter × 4 mm tall) on one face; sockets are cylindrical holes on the opposite face, 0.4 mm larger in diameter. Modelling a peg and its matching socket together on one block makes it easy to verify they align before duplicating to other blocks.',
      mistake: 'Making pegs and sockets on different blocks with no cross-check. If peg diameter is 8 mm on Block A and the socket is 8.1 mm on Block B, they may work. But if peg is 8 mm on Block A and 8.3 mm on Block C (designed separately), the system is inconsistent. Design one master block and duplicate from it.'
    },
    8: {
      why: 'Print a single block and test the fit before printing a full set. Check: do the pegs connect firmly? Do the sockets grip? Do the magnets attract through the wall? One test print (10 minutes) saves printing 20 blocks that don\u0027t connect. Adjust tolerances in the design and reprint if needed.',
      mistake: 'Printing 20 blocks before testing one. If the peg tolerance is wrong, all 20 are wasted. Always print a prototype, test the fit and validate the magnet placement before a production run.'
    },
    9: {
      why: 'Colour coding in TinkerCAD uses the colour swatch on each shape (or the group). Colour only affects the visual preview  -  3D printers don\u0027t use TinkerCAD colours. For a physical colour-coded set, either use different coloured filaments for different block types, or paint blocks after printing.',
      mistake: 'Assuming TinkerCAD\u0027s colour palette will produce coloured prints. Unless your printer has multi-filament capability, every part prints in one colour (the filament loaded). TinkerCAD colours are purely for visualization during design.'
    },
    10: {
      why: 'Exporting individual blocks means exporting each distinct shape separately (e.g. Corner Block STL, Edge Block STL, Centre Block STL). In your slicer, you can arrange multiple copies of each type on the bed and batch-print them. Naming STL files clearly (\u0027magnetic-block-corner-v2.stl\u0027) avoids confusion.',
      mistake: 'Exporting the entire set as one STL with all blocks grouped. A multi-block STL places all blocks at their TinkerCAD positions, which often includes overlapping geometry. Always export individual blocks separately for clean, isolated print files.'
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
