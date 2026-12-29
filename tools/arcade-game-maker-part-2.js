 // A2454: paint the first-run starter picker before the big maker script below.
 // The overlay used to stay display:none until that script reached
 // _showWelcomeOverlay(), which pushed the largest text paint past the 5.7s
 // school-device budget. Returning visitors skip this and keep the old path.
 // A2949: #gameWrap uses contain/will-change for performance, which makes it the
 // containing block for fixed children. Move the overlay to <body> so it covers
 // the whole viewport instead of being clipped inside the game box.
 try {
  var _wo = document.getElementById('welcome-overlay');
  if (_wo) {
   document.body.appendChild(_wo);
   if (!localStorage.getItem('jv_arcade_visited')) _wo.classList.add('show');
  }
 } catch (e) {}
 