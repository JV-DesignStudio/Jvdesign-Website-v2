/* tinkercad-ep6-marblerun-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A marble run needs gravity-fed ramps  -  plan each section\u0027s height so the marble accelerates enough to reach the next one. A 10 - 15° ramp angle works for a standard 16 mm marble. Sketch the layout from top to finish, noting the height drop per section and the total drop available.',
      mistake: 'Starting with a straight vertical drop. If the marble just falls straight down, it\u0027s not a marble run  -  it\u0027s a hole. Each section should redirect and control the marble\u0027s energy. Plan at least 3 direction changes (left, right, left) in the layout.'
    },
    2: {
      why: 'The back plate is a flat surface all ramp sections attach to. Making it one flat <strong>Box</strong> (200 mm × 300 mm × 3 mm) gives you a consistent mounting surface. Holes in the back plate (for wall mounting or joining plates) can be added with Cylinder Holes.',
      mistake: 'Skipping the back plate and building free-standing ramps. Free-standing ramps need independent supports for each section, tripling the support structure. A single back plate simplifies everything  -  all sections share one stable foundation.'
    },
    3: {
      why: 'A ramp is a tilted flat Box (3 mm thick, 25 mm wide, 100 mm long) rotated 10 - 15° along its length axis. The ramp surface needs side walls (channel walls) to keep the marble on track. Build the ramp flat first, add walls, then tilt the whole assembly to the correct angle.',
      mistake: 'Tilting the ramp before adding walls. Modelling tilted objects in TinkerCAD is awkward because the grid doesn\u0027t rotate with the object. Build everything flat, group it, then apply the tilt rotation to the group as the final step.'
    },
    4: {
      why: 'Channel walls are thin Box shapes (2 mm × ramp_width × ramp_height) placed on each long side of the ramp. They must be tall enough to prevent the marble from bouncing out  -  for a 16 mm marble, walls at least 10 mm tall work. Keep wall thickness at 2 mm to minimise print weight.',
      mistake: 'Making walls too low. If the walls are only 6 mm tall and the marble (16 mm diameter) bounces, it clears the wall and falls off. Test wall height against the marble diameter: wall height should exceed half the marble diameter plus a 4 mm safety margin.'
    },
    5: {
      why: 'A funnel at the top guides the marble onto the first ramp. It is built from two angled walls (or a hollow cone) that converge to the ramp width. The funnel opening should be wider than the marble by 20 mm each side to allow easy loading.',
      mistake: 'Making the funnel opening exactly the marble diameter. If the opening is 16 mm for a 16 mm marble, the marble barely fits  -  a slight misalignment and it gets stuck. The funnel is a loading aid, not a precision gate. Make it generously wide.'
    },
    6: {
      why: 'Connecting ramp sections uses a curved or angled transition piece  -  a small Box or arc that redirects the marble from one ramp to the next. The transition must have no sharp 90° redirects (the marble\u0027s momentum carries it into the wall and stalls). Use 30 - 45° transitions for smooth flow.',
      mistake: 'Connecting ramps with a 90-degree horizontal turn. A marble travelling down a ramp at speed cannot navigate a sharp 90° corner  -  it hits the outer wall, loses energy and stops. Use curves (quarter-circles) or gradual angled transitions.'
    },
    7: {
      why: 'A drop section is a vertical tube or angled chute where the marble free-falls a short distance, adding speed before the next ramp. The tube inner diameter should be 20 mm for a 16 mm marble (4 mm clearance). Too tight and the marble jams; too loose and it rattles noisily.',
      mistake: 'Making the drop tube exactly 16 mm (the marble diameter) in inner diameter. The marble will get stuck, especially after any slight plastic warping. Add at least 2 - 3 mm clearance (18 - 19 mm inner diameter) to account for print tolerances and marble variation.'
    },
    8: {
      why: 'Landing pads are small platforms below drop sections. They redirect the marble onto the next ramp rather than letting it hit at full speed and bounce. A curved landing pad (a quarter-circle profile) is more effective than a flat one  -  it gently redirects momentum.',
      mistake: 'Using a sharp-edged flat landing pad directly below a drop. The marble hits the flat surface at full speed and bounces unpredictably in all directions. A curved landing pad (quarter-circle) redirects the energy forward rather than upward.'
    },
    9: {
      why: 'Side supports brace the ramp sections against the back plate. Use 2 mm thick × 10 mm wide Box strips running from the back plate to the underside of each ramp. Place a support at each end and one in the middle for ramps longer than 100 mm.',
      mistake: 'Skipping supports for \u0027simplicity\u0027. An unsupported ramp longer than 80 mm will flex or sag under the marble\u0027s weight after a few runs, changing the angle and potentially stalling the marble. Brief support structures prevent this permanently.'
    },
    10: {
      why: 'Marble clearance means ensuring the marble\u0027s 16 mm diameter fits through every section with at least 2 mm to spare on all sides. Use TinkerCAD\u0027s measurement tool to verify every channel width and tube diameter. A marble that fits in CAD but not in print (due to tolerances) fails the whole run.',
      mistake: 'Testing clearance only in one plane. A ramp that is 20 mm wide (fine) but has a wall that narrows at a join to 14 mm (too tight) will stop the marble at that join. Check clearance at every section junction, not just the mid-section.'
    },
    11: {
      why: 'Decorative elements: rounded corners on the back plate, a nameplate at the top, and coloured material selections in TinkerCAD for visualization. For multi-colour printing, plan which sections are printed in which colour and export separate STL files for each colour zone.',
      mistake: 'Adding decorative elements that protrude into the marble\u0027s path. A decorative trim piece 2 mm inside the channel is 2 mm narrower  -  the marble may jam on it. Keep all decorative elements outside the marble\u0027s path (back face, outer walls) only.'
    },
    12: {
      why: 'Supports in slicers (Cura, PrusaSlicer) are automatically generated structures that hold up overhanging geometry during printing. The ramp sections have overhangs  -  the slicer will add supports underneath. After printing, supports are manually removed. <strong>Tree supports</strong> in PrusaSlicer are easier to remove than standard grid supports for this type of design.',
      mistake: 'Printing the entire marble run as one piece. The overhangs in a marble run require extensive supports that are hard to remove from enclosed channels. Print each ramp section separately and join them with pegs or glue  -  far cleaner results.'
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
