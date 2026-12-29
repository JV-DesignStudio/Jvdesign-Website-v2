/* Load a starter blueprint from ?template=<key> (or ?game=<key>) so the
   JavaScript hub and workshop CTAs can open the maker with a game preselected. */
window.addEventListener('load', function () {
  try {
    var params = new URLSearchParams(location.search);
    var key = params.get('template') || params.get('game');
    var play = params.get('play') === '1' || params.get('play') === 'true';
    var remix = params.get('remix') === '1' || params.get('remix') === 'true';
    if (key === 'random') {
      var keys = ['ocean_shooter','forest_platform','star_dodge','brick_blitz','dino_runner','sky_flap','glow_serpent','neon_grand_prix','crate_shift','tower_guard'];
      key = keys[Math.floor(Math.random()*keys.length)];
    }
    if (key && typeof _loadTemplate === 'function') {
      setTimeout(function () {
        try {
          // A deep link is a deliberate arrival: skip the first-run wizard and
          // get any overlay out of the way.
          try { localStorage.setItem('jv_arcade_visited', '1'); localStorage.setItem('jv_tutorial_done', '1'); } catch (e) {}
          var _closeWelcome = function () {
            var w = document.getElementById('welcome-overlay'); if (w) w.classList.remove('show');
            var t = document.getElementById('tutOverlay'); if (t) t.classList.remove('show');
            document.body.classList.remove('overlay-active');
          };
          _closeWelcome();
          _loadTemplate(key);
          _closeWelcome();
          setTimeout(_closeWelcome, 700);
          var title = (document.getElementById('gameTitle') || {}).value || key;
          if (remix && !play) showToast('🎨 Remix: ' + title + ', make it yours', 'success', 5000);
          if (play) {
            // "Play now" from the landing should actually play: boot, then close
            // the title card once it appears instead of dropping into the editor.
            setTimeout(function () {
              try { compileAndBootEngine(); } catch (e) {}
              var tries = 0;
              var iv = setInterval(function () {
                tries++;
                var io = document.getElementById('introOverlay');
                if (io && io.classList.contains('show')) {
                  clearInterval(iv);
                  try { if (typeof closeIntro === 'function') closeIntro(); } catch (e) {}
                }
                if (tries > 60) clearInterval(iv);
              }, 100);
            }, 150);
          }
        } catch (e) {}
      }, 400);
    }
  } catch (e) {}
});
