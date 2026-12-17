#!/usr/bin/env node
/* Brand the Godot web export shell for JVDesignStudio.
   Usage: node tools/brand-web.cjs build/web/index.html                     */
'use strict';
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', 'build', 'web', 'index.html');
if (!fs.existsSync(file)) {
  console.error('Missing ' + file + ' - run the Godot Web export first.');
  process.exit(1);
}
let html = fs.readFileSync(file, 'utf8');

html = html.replace(/<title>[^<]*<\/title>/, [
  '<title>Stormcrest Royale - play the browser Battle Royale | JVDesignStudio</title>',
  '<meta name="description" content="Play Stormcrest Royale, a colourful low-poly 3D Battle Royale FPS that runs in your browser. Drop onto Crestfall Island, loot weapons and outlast the storm. Free browser demo, no install.">',
  '<meta name="robots" content="noindex, follow">',
  '<link rel="canonical" href="https://jvdesignstudio.co.uk/workshops/demos/stormcrest-royale/">',
  '<link id="-gd-engine-icon" rel="icon" type="image/png" href="index.icon.png">',
  '<link rel="apple-touch-icon" href="index.apple-touch-icon.png">'
].join('\n\t\t'));

const css = `
html, body, #status { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
#status {
	background: radial-gradient(circle at 50% 34%, #2a3f86 0%, #131a35 68%, #080c1a 100%);
	gap: 14px;
}
#status-splash {
	max-height: 38vh;
	max-width: 46vw;
	width: auto;
	height: auto;
	border-radius: 20px;
	box-shadow: 0 20px 60px rgba(0,0,0,.45);
	margin-bottom: 6px;
}
#status-progress {
	accent-color: #ffd447;
	height: 10px;
	border-radius: 999px;
	overflow: hidden;
}
#status-notice { max-width: 560px; font-size: 14px; }
#load-note {
	position: absolute;
	bottom: calc(10% + 26px);
	left: 16px;
	right: 16px;
	text-align: center;
	color: #cfd8e3;
	font: 500 14px/1.45 'Segoe UI', system-ui, sans-serif;
}
#sc-fullscreen {
	position: fixed;
	top: 50%;
	right: 8px;
	transform: translateY(-50%);
	z-index: 2147483646;
	padding: 8px 13px;
	border-radius: 999px;
	border: 1px solid rgba(255,255,255,.28);
	background: rgba(8,12,26,.62);
	color: #fff;
	font: 700 12px/1 'Segoe UI', system-ui, sans-serif;
	cursor: pointer;
}
#sc-fullscreen:hover { background: rgba(8,12,26,.85); }
#sc-fullscreen:focus-visible, #sc-back:focus-visible {
	outline: 2px solid #38BDF8;
	outline-offset: 2px;
}
#sc-back {
	position: fixed;
	right: 8px;
	top: calc(50% + 22px);
	z-index: 2147483647;
	padding: 9px 13px;
	border-radius: 8px;
	background: rgba(8,12,26,.75);
	color: #fff;
	font: 700 .8rem 'Segoe UI', system-ui, sans-serif;
	text-decoration: none;
	opacity: .86;
	transition: opacity .15s, background .15s;
}
#sc-back:hover, #sc-back:focus-visible { opacity: 1; background: rgba(8,12,26,.92); }
#sc-controls {
	position: fixed;
	left: 50%;
	bottom: 4px;
	transform: translateX(-50%);
	z-index: 2147483640;
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 3px 6px;
	max-width: 96vw;
	padding: 4px 8px;
	border-radius: 8px;
	border: 1px solid rgba(255,255,255,.16);
	background: rgba(8,12,26,.62);
	color: #cfd8e3;
	font: 600 10px/1.25 'Segoe UI', system-ui, sans-serif;
	pointer-events: none;
	opacity: 0;
	transition: opacity .25s;
}
body.sc-loaded #sc-controls { opacity: .92; }
body.sc-map-open #sc-controls { opacity: 0 !important; }
#sc-controls span { white-space: nowrap; }
#sc-controls b { color: #ffd447; font-weight: 800; margin-right: 3px; }
.fallback-warning {
	position: fixed;
	inset: 0;
	z-index: 2147483647;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 28px;
	text-align: center;
	background: #131a35;
	color: #eef2ff;
	font: 500 15px/1.5 'Segoe UI', system-ui, sans-serif;
}
.fallback-warning h3 { margin: 0 0 8px; font-size: 1.2rem; color: #ffd447; }
.fallback-warning p { margin: 0; max-width: 520px; }
#rotate-hint { display: none; }
@media screen and (max-width: 900px) and (orientation: portrait) {
	#sc-fullscreen { display: none; }
	#rotate-hint, #orientation-banner {
		display: flex;
		position: fixed;
		inset: 0;
		z-index: 2147483647;
		align-items: center;
		justify-content: center;
		padding: 32px;
		text-align: center;
		background: rgba(6,9,18,.96);
		color: #fff;
		font: 700 18px/1.5 'Segoe UI', system-ui, sans-serif;
	}
}
@media (pointer: coarse) {
	#sc-controls { display: none; }
}
`;
if (!html.includes('sc-fullscreen')) {
  html = html.replace('</style>', css + '\t\t</style>');
}

const loadNote = '<p id="load-note">Loading Stormcrest Royale... First load downloads the Godot runtime engine (~40 MB, smaller with gzip or Brotli compression). Your browser caches these files automatically, so future replays start fast. Tip: toggle Fullscreen, and turn handheld tablets to landscape.</p>';
if (!html.includes('id="load-note"')) {
  html = html.replace('</div>\n\n\t\t<script src="index.js"></script>', loadNote + '\n\t\t</div>\n\n\t\t<script src="index.js"></script>');
  if (!html.includes('id="load-note"')) {
    html = html.replace('</div>\n\n\t\t<script src="index.js">', loadNote + '\n\t\t</div>\n\n\t\t<script src="index.js">');
  }
}


const extras = `
		<div id="sc-controls" aria-label="Quick controls">
			<span><b>WASD</b>Move</span>
			<span><b>Shift</b>Sprint</span>
			<span><b>Ctrl</b>Crouch / Slide</span>
			<span><b>Space</b>Jump / Vault</span>
			<span><b>LMB</b>Fire</span>
			<span><b>RMB</b>Aim</span>
			<span><b>R</b>Reload</span>
			<span><b>1-3</b>Weapons</span>
			<span><b>E</b>Interact</span>
			<span><b>H</b>Heal</span>
			<span><b>G</b>Shield</span>
			<span><b>M</b>Map</span>
			<span><b>Tab</b>Backpack</span>
			<span><b>Esc</b>Pause</span>
		</div>
		<button id="sc-fullscreen" type="button">Fullscreen</button>
		<div id="rotate-hint"><div id="orientation-banner" role="status">Rotate your device to landscape for the best view.</div></div>
		<a id="sc-back" href="/workshops/stormcrest-royale-workshop.html" aria-label="Back to the Stormcrest Royale workshop">&larr; Workshop</a>
		<script>
		(function () {
			var button = document.getElementById('sc-fullscreen');
			if (!button) return;
			if (!document.documentElement.requestFullscreen) { button.style.display = 'none'; return; }
			var canvas = document.getElementById('canvas');
			function focusCanvas() {
				if (canvas && typeof canvas.focus === 'function') {
					try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
				}
			}
			function sync() {
				button.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
				if (document.fullscreenElement) focusCanvas();
			}
			button.addEventListener('click', function () {
				if (document.fullscreenElement) {
					if (document.exitFullscreen) document.exitFullscreen();
				} else {
					document.documentElement.requestFullscreen().then(focusCanvas).catch(function () {});
				}
			});
			document.addEventListener('fullscreenchange', sync);
			document.addEventListener('keydown', function (event) {
				if (event.key === 'Escape' && document.fullscreenElement) focusCanvas();
			});
			sync();
		}());
		</script>
`;
if (!html.includes('id="sc-fullscreen"')) {
  html = html.replace('</body>', extras + '\t</body>');
}

if (html.includes('<canvas id="canvas">')) {
  html = html.replace('<canvas id="canvas">', '<canvas id="canvas" tabindex="0">');
  html = html.replace('Your browser does not support the canvas tag.\n\t\t</canvas>', 'Your browser does not support the canvas tag.\n\t\t</canvas>');
}
html = html.replace(/<noscript>\s*Your browser does not support JavaScript\.\s*<\/noscript>/, '<noscript>\n\t\t\t<div class="fallback-warning">\n\t\t\t\t<h3>JavaScript Required</h3>\n\t\t\t\t<p>Stormcrest Royale requires JavaScript and WebGL 2 to run in the browser. Please enable JavaScript or use an updated Chromium, Firefox or Safari browser.</p>\n\t\t\t</div>\n\t\t</noscript>');
if (!html.includes("classList.add('sc-loaded')")) {
  html = html.replace('statusOverlay.remove();\n\t\t\tinitializing = false;', "statusOverlay.remove();\n\t\t\tinitializing = false;\n\t\t\tdocument.body.classList.add('sc-loaded');");
}

function addFileGuard(source) {
  if (source.includes('// sc-file-guard')) return source;
  return source.replace(/(\s*<script>\s*)(const GODOT_CONFIG[\s\S]*?)(<\/script>)/, function (m, open, body, close) {
    var guard = [
      '// sc-file-guard',
      "if (window.location.protocol === 'file:') {",
      "  var statusEl = document.getElementById('status');",
      "  var progressEl = document.getElementById('status-progress');",
      "  var noticeEl = document.getElementById('status-notice');",
      "  var noteEl = document.getElementById('load-note');",
      "  if (statusEl) statusEl.style.visibility = 'visible';",
      "  if (progressEl) progressEl.style.display = 'none';",
      '  if (noticeEl) {',
      "    noticeEl.style.display = 'block';",
      "    noticeEl.style.whiteSpace = 'pre-line';",
      "    noticeEl.style.background = 'transparent';",
      "    noticeEl.textContent = 'This game needs to be opened from a web address.\\n\\nDouble-clicking index.html stops the browser loading the Godot engine files.\\n\\nOpen the workshop page and press Play Stormcrest Royale, or run:\\npython -m http.server 8000\\nin the Jvdesign-Website-v2 folder and visit:\\nhttp://localhost:8000/workshops/demos/stormcrest-royale/';",
      '  }',
      "  if (noteEl) noteEl.textContent = 'Stormcrest Royale needs a web address, not a double-clicked file.';",
      '} else {',
      body,
      '}'
    ].join('\n');
    return open + guard + '\n' + close;
  });
}

html = addFileGuard(html);

const HOSTED_RELAY = '';
const relayScript = [
  '<script>',
  '/* Stormcrest relay configuration: ?relay=auto or ?relay=https://host:port */',
  '(function () {',
  '  var hosted = ' + JSON.stringify(HOSTED_RELAY) + ';',
  "  var raw = '';",
  '  try {',
  '    var params = new URLSearchParams(window.location.search);',
  "    var requested = (params.get('relay') || '').trim();",
  "    if (requested.toLowerCase() === 'auto') { raw = ''; }",
  '    else if (requested && /^(https?|wss?):\\/\\/[^\\s"\'<>]+$/i.test(requested)) { raw = requested; }',
  "    else if (!params.has('relay')) {",
  "      if (String(window.location.port) === '8789') { raw = ''; }",
  '      else { raw = hosted; }',
  '    }',
  '  } catch (err) { raw = \'\'; }',
  '  window.STORMCREST_RELAY = raw;',
  '}());',
  '</script>'
].join('\n');
if (!html.includes('Stormcrest relay configuration')) {
  html = html.replace('</head>', '\t\t' + relayScript + '\n\t</head>');
}
if (!html.includes('stormcrest-p2p.js')) {
  html = html.replace('</head>', '\t\t<script src="stormcrest-p2p.js"></script>\n\t</head>');
}
const p2pSource = path.join(__dirname, 'stormcrest-p2p.js');
const p2pTarget = path.join(path.dirname(file), 'stormcrest-p2p.js');
if (fs.existsSync(p2pSource) && path.resolve(p2pSource) !== path.resolve(p2pTarget)) {
  fs.copyFileSync(p2pSource, p2pTarget);
}

fs.writeFileSync(file, html);
console.log('Branded web shell -> ' + file);
