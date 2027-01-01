NOVA SIEGE 3D - WEB BUILD (Godot 4.8, WebGL2)
=================================================

WHAT THIS IS
A complete, self-contained HTML5 build of Nova Siege 3D. Everything needed
to run the game on a website is in this folder.

FILES (keep them together in the same folder, do not rename)
  index.html                       Game page (entry point)
  index.js                         Engine loader
  index.wasm                       Godot engine binary (~32 MB)
  index.pck                        Game content and scripts (~0.5 MB)
  index.audio.worklet.js           Audio worklet
  index.audio.position.worklet.js  Audio worklet
  index.png                        Loading/splash image
  index.icon.png                   Favicon
  index.apple-touch-icon.png       Apple touch icon
  README.txt                       This file (safe to leave out when publishing)

HOW TO ADD IT TO YOUR WEBSITE
1. Upload the files above (not this README) into a folder on your site,
   for example:  /games/nova-siege/
   You can also upload the ZIP itself to a static host that accepts ZIP
   drops (Netlify Drop, Cloudflare Pages direct upload, etc.).
2. Link to it:   https://your-site.com/games/nova-siege/
   Or embed it in an existing page:

   <iframe src="/games/nova-siege/" title="Nova Siege 3D"
           style="width:100%;aspect-ratio:16/9;border:0;"
           allow="autoplay; fullscreen"></iframe>

3. Nothing else is required - all asset paths are relative, so it works
   at the site root or in any subfolder.

HOSTING REQUIREMENTS
  - Any static web host (GitHub Pages, Netlify, Cloudflare Pages, Vercel,
    itch.io, cPanel, etc.). No Node, PHP, or database needed.
  - HTTPS (or localhost) is required for the browser to allow audio.
  - The server must deliver .wasm files as application/wasm (all major
    hosts do this by default). .pck files may be served as
    application/octet-stream.
  - No special COOP/COEP response headers are needed (single-threaded build).
  - Works in current Chrome, Edge, Firefox and Safari (WebGL2 required).

CONTROLS
  Hangar:  click/tap hull cards and weapon cards, then LAUNCH.
  Flight:  WASD / arrows or left stick to steer, Space / Shift to dodge,
           auto-fire is on by default, T toggles it, Esc / P pauses.
  Also supports gamepad and touch controls.
