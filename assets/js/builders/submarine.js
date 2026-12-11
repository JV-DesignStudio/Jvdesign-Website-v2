/* assets/js/builders/submarine.js
 * Submarine preset module for the 3D Builder shell (workshops/3d-builder.html).
 * Extracted from workshops/submarine-builder.html: mount(container) injects the
 * builder markup + CSS, runs the original builder core in a guarded scope
 * (window/document listeners and animation frames are tracked so unmount() can
 * tear it down), and exposes only the data-on/data-action handlers the shared
 * delegation needs. No other builder internals leak (module scope).
 */
export const ID = 'submarine';
export const LABEL = 'Submarine';
export const STYLES = ['../style-workshop-submarine-builder.css?v=17'];
const HTML = "<div id=\"app\">\n\n  <header class=\"hdr\">\n    <h1 class=\"logo\">⭐ Submarine Builder</h1>\n<div class=\"callout tip\" style=\"border-left:3px solid #22c55e;background:rgba(34,197,94,.07);\"><div class=\"callout-icon\">📦</div><div><strong>Workshop reference pack:</strong> download an offline copy of every step in this workshop: <a href=\"/downloads/submarine-builder-reference.zip\" download style=\"color:#16a34a;font-weight:800;text-decoration:underline;\">⬇ submarine-builder-reference.zip</a>. Every code block also has a <strong>Copy</strong> button.</div></div>\n\n    <div class=\"hdr-right\">\n      <a href=\"../pages/workshop.html\" class=\"back-link\">? Workshop</a><a href=\"../pages/3d-builders.html\" class=\"back-link\" style=\"margin-left:8px\">🏗️ All Builders</a>\n      <button class=\"quick-btn\" data-on=\"randomSub\" data-on-plain style=\"background:linear-gradient(135deg,#7c3aed,#4c1d95);box-shadow:0 3px 0 #3b0764\">🎲 Random</button>\n      <button class=\"quick-btn\" data-on=\"downloadSubPNG\" data-on-plain style=\"background:linear-gradient(135deg,#059669,#065f46);box-shadow:0 3px 0 #064e3b\">🖼️ PNG</button>\n      <button class=\"quick-btn\" data-on=\"openCardModal\" data-on-plain style=\"background:linear-gradient(135deg,#0891b2,#155e75);box-shadow:0 3px 0 #164e63\">💳 Card</button>\n      <button class=\"quick-btn\" data-on=\"openSaveModal\" data-on-plain style=\"background:linear-gradient(135deg,#b45309,#78350f);box-shadow:0 3px 0 #451a03\">💾 Save</button>\n      <button class=\"quick-btn\" data-on=\"openLoadModal\" data-on-plain style=\"background:linear-gradient(135deg,#92400e,#713f12);box-shadow:0 3px 0 #422006\">📂 Load</button>\n      <button class=\"quick-btn\" data-on=\"downloadSub\" data-on-plain style=\"background:linear-gradient(135deg,#2d6a4f,#1a4035);box-shadow:0 3px 0 #0d2e24\">⭐ OBJ</button>\n      <button class=\"quick-btn\" data-on=\"quickBuild\" data-on-plain>⚡ Quick Build</button>\n    </div>\n  </header>\n  <!-- ── Ember Tip Bar ── -->\n  <div class=\"ember-builder-bar\" id=\"emberBar\" style=\"--ca-rgb:14,165,233\">\n    <svg viewBox=\"0 0 80 90\" width=\"26\" height=\"29\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n      <path d=\"M20 52 Q10 80 15 88 H65 Q70 80 60 52 Q50 60 40 60 Q30 60 20 52Z\" fill=\"#12102a\"/>\n      <ellipse cx=\"40\" cy=\"36\" rx=\"16\" ry=\"17\" fill=\"#8B5CF6\"/>\n      <polygon points=\"24,22 19,8 30,18\" fill=\"#7C3AED\"/>\n      <polygon points=\"56,22 61,8 50,18\" fill=\"#7C3AED\"/>\n      <ellipse cx=\"40\" cy=\"40\" rx=\"10\" ry=\"8\" fill=\"#DDD6FE\"/>\n      <ellipse cx=\"35\" cy=\"34\" rx=\"3.5\" ry=\"4\" fill=\"#1e1a40\"/>\n      <ellipse cx=\"45\" cy=\"34\" rx=\"3.5\" ry=\"4\" fill=\"#1e1a40\"/>\n      <circle cx=\"36\" cy=\"33\" r=\"1.2\" fill=\"#fff\"/>\n      <circle cx=\"46\" cy=\"33\" r=\"1.2\" fill=\"#fff\"/>\n      <ellipse cx=\"40\" cy=\"39\" rx=\"2\" ry=\"1.4\" fill=\"#7C3AED\"/>\n    </svg>\n    <span><strong style=\"color:#0ea5e9\">Ember says:</strong> <strong>Hull length</strong> is step 1 , a longer hull gives more room for torpedo tubes and stabiliser fins. The dive animation triggers at the end!</span>\n    <button class=\"ember-bar-dismiss\" aria-label=\"Dismiss tip\" data-session-set=\"ember-bar-submarine-builder:1\" data-remove-id=\"emberBar\">✕</button>\n  </div>\n\n  <!-- ── /Ember Tip Bar ── -->\n\n  <div id=\"sidebar\">\n    <div class=\"prog-section\">\n      <div class=\"prog-lbl\">Build Progress</div>\n      <div class=\"prog-track\"><div class=\"prog-fill\" id=\"progFill\" style=\"width:3%\"></div></div>\n      <div class=\"prog-ct\" id=\"progCt\">0 / 16 steps</div>\n    </div>\n    <div class=\"slist\" id=\"stepList\"></div>\n    <div class=\"cpan\" id=\"stepBody\"></div>\n    <div class=\"snav\">\n      <button class=\"btn-p\" id=\"navPrev\" data-on=\"goPrev\" data-on-plain disabled aria-label=\"Previous step\">← Back</button>\n      <button class=\"btn-n\" id=\"navNext\" data-on=\"goNext\" data-on-plain aria-label=\"Next step\">Next ?</button>\n    </div>\n  </div>\n\n  <div id=\"viewport\">\n    <div class=\"scene-top\">\n      <span class=\"scene-top-l\">⭐ Live 3D Preview</span>\n      <div class=\"scene-top-r\">\n        <div class=\"live-wrap\"><span class=\"live-dot\"></span><span id=\"liveStatus\" aria-live=\"polite\">Apply Step 1 to begin</span></div>\n      </div>\n    </div>\n    <div class=\"scene-wrap\">\n      <canvas id=\"subCanvas\" role=\"application\" aria-label=\"3D submarine preview viewport\"></canvas>\n      <div class=\"sub-stats\" id=\"subStats\"></div>\n      <div class=\"vhint\" id=\"sceneHint\">Drag to orbit · Scroll to zoom</div>\n      <div class=\"dims\" id=\"dimsOverlay\">\n        <div style=\"font-family:'Bebas Neue',sans-serif;font-size:.95rem;letter-spacing:.06em;color:#fff;margin-bottom:2px\" id=\"sName\">NAUTILUS</div>\n        <div>Hull&nbsp;&nbsp;&nbsp;<span id=\"sHull\">-</span></div>\n        <div>Length&nbsp;<span id=\"sLen\">-</span></div>\n        <div>Tower&nbsp;&nbsp;<span id=\"sTower\">-</span></div>\n        <div>Props&nbsp;&nbsp;<span id=\"sProps\">-</span></div>\n        <div>Fins&nbsp;&nbsp;&nbsp;<span id=\"sFins\">-</span></div>\n      </div>\n    </div>\n    <div class=\"obar\" id=\"obar\" aria-live=\"polite\">Choose a hull shape to start building</div>\n  </div>\n\n  <div id=\"rightbar\" aria-label=\"Quick controls\">\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Colors</div>\n      <div class=\"rb-row\"><label for=\"rb-prim\">Body</label><input type=\"color\" id=\"rb-prim\" value=\"#1a3a5a\" data-bind=\"P.primaryCol\" data-bind-type=\"value\" data-then=\"buildSub\"></div>\n      <div class=\"rb-row\"><label for=\"rb-accent\">Accent</label><input type=\"color\" id=\"rb-accent\" value=\"#0ea5e9\" data-bind=\"P.accentCol\" data-bind-type=\"value\" data-then=\"buildSub\"></div>\n      <div class=\"rb-row\"><label for=\"rb-light\">Light</label><input type=\"color\" id=\"rb-light\" value=\"#ffdd44\" data-bind=\"P.lightCol\" data-bind-type=\"value\" data-then=\"buildSub\"></div>\n      <div class=\"rb-row\"><label for=\"rb-stripe-col\">Stripe</label><input type=\"color\" id=\"rb-stripe-col\" value=\"#ffffff\" data-bind=\"P.stripeCol\" data-bind-type=\"value\" data-then=\"buildSub\"></div>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Hull</div>\n      <div class=\"rb-row\"><label for=\"rb-hull\">Shape</label><select id=\"rb-hull\" data-bind=\"P.hullStyle\" data-bind-type=\"value\" data-then=\"buildSub\"><option value=\"cylinder\">Cylinder</option><option value=\"teardrop\">Teardrop</option><option value=\"flat\">Flat</option></select></div>\n      <div class=\"rb-row\"><label for=\"rb-hlen\">Length</label><input type=\"range\" min=\"4\" max=\"14\" step=\"0.5\" value=\"8\" id=\"rb-hlen\" data-bind=\"P.hullLen\" data-bind-type=\"float\" data-bind-display=\"rb-hlv\" data-bind-fmt=\"0.0m\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-hlv\">8.0m</span></div>\n      <div class=\"rb-row\"><label for=\"rb-hrad\">Radius</label><input type=\"range\" min=\"0.6\" max=\"2.0\" step=\"0.1\" value=\"1.2\" id=\"rb-hrad\" data-bind=\"P.hullRad\" data-bind-type=\"float\" data-bind-display=\"rb-hrv\" data-bind-fmt=\"0.0\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-hrv\">1.2</span></div>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐? Tower</div>\n      <label class=\"rb-toggle\"><input type=\"checkbox\" id=\"rb-tower\" data-bind=\"P.conningTower\" data-bind-type=\"checked\" data-then=\"buildSub\">Conning tower</label>\n      <div class=\"rb-row\"><label for=\"rb-th\">Height</label><input type=\"range\" min=\"3\" max=\"15\" step=\"1\" value=\"8\" id=\"rb-th\" data-bind=\"P.towerH\" data-bind-type=\"nval\" data-bind-scale=\"0.1\" data-bind-display=\"rb-thv\" data-bind-fmt=\"0.0\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-thv\">0.8</span></div>\n      <div class=\"rb-row\"><label for=\"rb-tw\">Width</label><input type=\"range\" min=\"3\" max=\"10\" step=\"1\" value=\"6\" id=\"rb-tw\" data-bind=\"P.towerW\" data-bind-type=\"nval\" data-bind-scale=\"0.1\" data-bind-display=\"rb-twv\" data-bind-fmt=\"0.0\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-twv\">0.6</span></div>\n      <label class=\"rb-toggle\"><input type=\"checkbox\" id=\"rb-scope\" data-bind=\"P.periscope\" data-bind-type=\"checked\" data-then=\"buildSub\">Periscope</label>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Propulsion</div>\n      <div class=\"rb-row\"><label for=\"rb-pblades\">Blades</label><select id=\"rb-pblades\" data-bind=\"P.propellerBlades\" data-bind-type=\"int\" data-then=\"buildSub\"><option value=\"3\">3</option><option value=\"4\" selected>4</option><option value=\"5\">5</option><option value=\"6\">6</option></select></div>\n      <div class=\"rb-row\"><label for=\"rb-pr\">Radius</label><input type=\"range\" min=\"3\" max=\"10\" step=\"1\" value=\"5\" id=\"rb-pr\" data-bind=\"P.propellerR\" data-bind-type=\"nval\" data-bind-scale=\"0.1\" data-bind-display=\"rb-prv\" data-bind-fmt=\"0.0\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-prv\">0.5</span></div>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Fins</div>\n      <div class=\"rb-row\"><label for=\"rb-fcount\">Count</label><select id=\"rb-fcount\" data-bind=\"P.finCount\" data-bind-type=\"int\" data-then=\"buildSub\"><option value=\"2\">2</option><option value=\"3\">3</option><option value=\"4\" selected>4</option></select></div>\n      <div class=\"rb-row\"><label for=\"rb-fsize\">Size</label><input type=\"range\" min=\"3\" max=\"12\" step=\"1\" value=\"6\" id=\"rb-fsize\" data-bind=\"P.finSize\" data-bind-type=\"nval\" data-bind-scale=\"0.1\" data-bind-display=\"rb-fsv\" data-bind-fmt=\"0.0\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-fsv\">0.6</span></div>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Details</div>\n      <div class=\"rb-row\"><label for=\"rb-phole\">Portholes</label><input type=\"range\" min=\"0\" max=\"12\" step=\"1\" value=\"6\" id=\"rb-phole\" data-bind=\"P.portholeCount\" data-bind-type=\"int\" data-bind-display=\"rb-phv\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-phv\">6</span></div>\n      <div class=\"rb-row\"><label for=\"rb-phr\">PH R</label><input type=\"range\" min=\"5\" max=\"30\" step=\"1\" value=\"15\" id=\"rb-phr\" data-bind=\"P.portholeR\" data-bind-type=\"nval\" data-bind-scale=\"0.01\" data-bind-display=\"rb-phrv\" data-bind-fmt=\"0.00\" data-then=\"buildSub\"><span class=\"rv\" id=\"rb-phrv\">0.15</span></div>\n      <label class=\"rb-toggle\"><input type=\"checkbox\" id=\"rb-sonar\" data-bind=\"P.sonarDome\" data-bind-type=\"checked\" data-then=\"buildSub\">Sonar dome</label>\n      <label class=\"rb-toggle\"><input type=\"checkbox\" id=\"rb-antenna\" data-bind=\"P.antenna\" data-bind-type=\"checked\" data-then=\"buildSub\">Antenna</label>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Weapons</div>\n      <div class=\"rb-row\"><label for=\"rb-tubes\">Tubes</label><select id=\"rb-tubes\" data-bind=\"P.torpedoTubes\" data-bind-type=\"int\" data-then=\"buildSub\"><option value=\"0\">None</option><option value=\"1\">1</option><option value=\"2\" selected>2</option><option value=\"4\">4</option></select></div>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⭐ Extras</div>\n      <label class=\"rb-toggle\"><input type=\"checkbox\" id=\"rb-tint\" data-bind=\"P.windowTint\" data-bind-type=\"checked\" data-then=\"buildSub\">Window tint</label>\n      <label class=\"rb-toggle\"><input type=\"checkbox\" id=\"rb-stripe-on\" data-bind=\"P.stripeOn\" data-bind-type=\"checked\" data-then=\"buildSub\">Stripe band</label>\n    </div>\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⚓ Presets</div>\n      <div style=\"display:grid;grid-template-columns:1fr 1fr;gap:4px\">\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"nautilus\" data-on-plain>⭐ Nautilus</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"attack\" data-on-plain>⭐ Attack</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"explorer\" data-on-plain>⭐ Explorer</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"deepsea\" data-on-plain>⭐ Deep Sea</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"stealth\" data-on-plain>⭐ Stealth</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"vintage\" data-on-plain>⚓ Vintage</button>\n      </div>\n    </div>\n    <div style=\"padding:4px 2px\">\n      <button class=\"run-btn\" style=\"font-size:.78rem;padding:9px;margin-top:0\" data-on=\"dive\" data-on-plain>⭐ DIVE!</button>\n    </div>\n  </div>\n\n</div>\n<div id=\"modalOverlay\" style=\"display:none;position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:300;align-items:center;justify-content:center;backdrop-filter:blur(4px)\"><div id=\"modalContent\" style=\"background:linear-gradient(145deg,#081424,#040e1a);border:1px solid rgba(14,165,233,.3);border-radius:12px;padding:22px;width:380px;max-width:90vw\"></div></div>\n";
const CSS = "/* ── Ember builder tip strip ─────────────── */\n.hdr-step-chip {\n  display: inline-flex;\n  align-items: center;\n  font-family: 'Nunito', sans-serif;\n  font-size: .72rem;\n  font-weight: 800;\n  letter-spacing: .05em;\n  padding: 3px 10px;\n  border-radius: 999px;\n  background: rgba(var(--ca-rgb, 255,255,255), .12);\n  border: 1px solid rgba(var(--ca-rgb, 255,255,255), .25);\n  color: rgba(255,255,255,.85);\n  margin-left: 10px;\n  vertical-align: middle;\n  flex-shrink: 0;\n}\n.ember-builder-bar {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 8px 16px;\n  background: rgba(var(--ca-rgb,139,92,246), .07);\n  border-bottom: 1px solid rgba(var(--ca-rgb,139,92,246), .18);\n  position: relative;\n  font-size: .8rem;\n  line-height: 1.45;\n  color: rgba(255,255,255,.65);\n}\n.ember-builder-bar strong { color: rgba(255,255,255,.9); }\n.ember-builder-bar svg { flex-shrink: 0; margin-top: 1px; }\n.ember-bar-dismiss {\n  position: absolute;\n  right: 10px;\n  top: 50%;\n  transform: translateY(-50%);\n  background: none;\n  border: none;\n  color: rgba(255,255,255,.3);\n  cursor: pointer;\n  font-size: 1rem;\n  line-height: 1;\n  padding: 2px 6px;\n  border-radius: 4px;\n  transition: color .2s;\n}\n.ember-bar-dismiss:hover { color: rgba(255,255,255,.7); }\n";
const ACTIONS = ["applyPreset","applyStep","closeModal","dive","doSubDel","doSubLoad","doSubSave","downloadSub","downloadSubPNG","goNext","goPrev","openCardModal","openLoadModal","openSaveModal","quickBuild","randomSub","selectOpt","selectSwatch"];

export function mount(container) {
  var ac = new AbortController();
  var rafs = [];
  var winAdd = window.addEventListener.bind(window);
  var docAdd = document.addEventListener.bind(document);
  var origRaf = window.requestAnimationFrame.bind(window);
  function opt(o) { return Object.assign({}, (o && typeof o === 'object') ? o : {}, { signal: ac.signal }); }
  window.addEventListener = function (t, fn, o) { return winAdd(t, fn, opt(o)); };
  document.addEventListener = function (t, fn, o) { return docAdd(t, fn, opt(o)); };
  window.requestAnimationFrame = function (fn) { var id = origRaf(fn); rafs.push(id); return id; };

  var stage = document.createElement('div');
  stage.id = 'bsStage';
  stage.className = 'bs-stage';
  stage.innerHTML = HTML;
  container.appendChild(stage);
  var sheet = document.createElement('style');
  sheet.setAttribute('data-bs-css', ID);
  sheet.textContent = CSS;
  document.head.appendChild(sheet);

  try {
'use strict';

const canvas = document.getElementById('subCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.JVBuilderQuality ? JVBuilderQuality.antialias : true), alpha: false });
renderer.useLegacyLights = true; // r160: keep the original r128 lighting look
renderer.setPixelRatio(window.JVBuilderQuality ? JVBuilderQuality.pixelRatio : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = (window.JVBuilderQuality ? JVBuilderQuality.shadows : true);
renderer.setClearColor(0x040e1a);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x040e1a, 20, 60);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.set(0, 3, 12);

const ambient = new THREE.AmbientLight(0x223344, 0.7);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff5ee, 1.2);
sun.position.set(5, 10, 6);
sun.castShadow = true;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x2266aa, 0.5);
fill.position.set(-6, 2, -4);
scene.add(fill);
const deepLight = new THREE.PointLight(0x0066aa, 0.8, 20);
deepLight.position.set(0, -5, 0);
scene.add(deepLight);

let underwaterParticles = [];
(function(){
  const geo = new THREE.BufferGeometry();
  const verts = [];
  for (let i = 0; i < 600; i++) {
    verts.push((Math.random()-0.5)*40, (Math.random()-0.5)*20, (Math.random()-0.5)*40);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const mat = new THREE.PointsMaterial({ color: 0x4488aa, size: 0.08, transparent: true, opacity: 0.4 });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  underwaterParticles.push(pts);
})();

const padGeo = new THREE.CylinderGeometry(3, 3, 0.15, 32);
const padMat = new THREE.MeshStandardMaterial({ color: 0x0c1a30, roughness: 0.9 });
const pad = new THREE.Mesh(padGeo, padMat);
pad.position.y = -0.075;
pad.receiveShadow = true;
scene.add(pad);

(function(){
  const gridMat = new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.15 });
  for (let i = -3; i <= 3; i += 0.6) {
    const g1 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(i, 0.01, -3), new THREE.Vector3(i, 0.01, 3)]);
    scene.add(new THREE.Line(g1, gridMat));
    const g2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-3, 0.01, i), new THREE.Vector3(3, 0.01, i)]);
    scene.add(new THREE.Line(g2, gridMat));
  }
})();

const P = {
  subName: 'Nautilus',
  hullStyle: 'cylinder',
  hullLen: 8, hullRad: 1.2,
  primaryCol: '#1a3a5a',
  accentCol: '#0ea5e9',
  conningTower: true, towerH: 0.8, towerW: 0.6,
  periscope: true,
  propellerBlades: 4, propellerR: 0.5,
  finCount: 4, finSize: 0.6,
  portholeCount: 6, portholeR: 0.15,
  sonarDome: true,
  torpedoTubes: 2,
  antenna: true,
  lightCol: '#ffdd44',
  windowTint: false,
  stripeOn: false, stripeCol: '#ffffff',
  depth: 0,
  diving: false,
  diveY: 0,
};
window.P = P;

let subGroup = null;
let bubbleParticles = [];

function hexToThree(hex) { return new THREE.Color(hex); }

function downloadSub() {
  if (!subGroup) { sout('Build your submarine first!'); return; }
  if(window.builderTrack)builderTrack('export',{format:'obj'});
  subGroup.updateMatrixWorld(true);
  const name = (P.subName || 'submarine').replace(/\s+/g, '-').toLowerCase();
  sout('Preparing OBJ export...');
  let obj = '# ' + P.subName + ', JV Submarine Builder\n# jvdesignstudio.co.uk\nmtllib ' + name + '-submarine.mtl\n';
  let mtl = '# Materials for ' + P.subName + '\n# jvdesignstudio.co.uk\n';
  const matMap = {};
  let matIdx = 0, vOff = 1, meshIdx = 0;
  subGroup.traverse(function(node) {
    if (!node.isMesh) return;
    const col = node.material.color ? node.material.color : new THREE.Color(0x888888);
    const hex = col.getHexString();
    if (!matMap[hex]) {
      const mName = 'm' + (matIdx++);
      matMap[hex] = mName;
      mtl += '\nnewmtl ' + mName + '\n';
      mtl += 'Kd ' + col.r.toFixed(4) + ' ' + col.g.toFixed(4) + ' ' + col.b.toFixed(4) + '\n';
      mtl += 'Ka 0.05 0.05 0.05\nKs 0.2 0.2 0.2\nNs 25\n';
    }
    const g = node.geometry.clone();
    g.applyMatrix4(node.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const idx = g.index;
    const n = pos.count;
    obj += '\ng mesh' + (meshIdx++) + '\nusemtl ' + matMap[hex] + '\n';
    for (let i = 0; i < n; i++) obj += 'v ' + pos.getX(i).toFixed(5) + ' ' + pos.getY(i).toFixed(5) + ' ' + pos.getZ(i).toFixed(5) + '\n';
    for (let i = 0; i < n; i++) obj += 'vn ' + nor.getX(i).toFixed(5) + ' ' + nor.getY(i).toFixed(5) + ' ' + nor.getZ(i).toFixed(5) + '\n';
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i) + vOff, b = idx.getX(i+1) + vOff, c = idx.getX(i+2) + vOff;
        obj += 'f ' + a + '//' + a + ' ' + b + '//' + b + ' ' + c + '//' + c + '\n';
      }
    } else {
      for (let i = 0; i < n; i += 3) {
        const a = i + vOff, b = i+1 + vOff, c = i+2 + vOff;
        obj += 'f ' + a + '//' + a + ' ' + b + '//' + b + ' ' + c + '//' + c + '\n';
      }
    }
    vOff += n;
  });
  const objBlob = new Blob([obj], { type: 'text/plain' });
  const objUrl = URL.createObjectURL(objBlob);
  const la = document.createElement('a');
  la.href = objUrl; la.download = name + '-submarine.obj'; la.click();
  URL.revokeObjectURL(objUrl);
  setTimeout(function() {
    const mtlBlob = new Blob([mtl], { type: 'text/plain' });
    const mtlUrl = URL.createObjectURL(mtlBlob);
    const lb = document.createElement('a');
    lb.href = mtlUrl; lb.download = name + '-submarine.mtl'; lb.click();
    URL.revokeObjectURL(mtlUrl);
  }, 300);
  sout('Downloaded ' + name + '-submarine.obj + .mtl!');
}


function downloadSubPNG() {
  if (!subGroup) { toast('Build your submarine first!'); return; }
  if(window.builderTrack)builderTrack('export',{format:'png'});
  renderer.render(scene, camera);
  canvas.toBlob(function(blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = P.subName.toLowerCase().replace(/\s+/g, '-') + '-submarine.png';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('PNG saved!');
  }, 'image/png');
}

function buildSub() {
  if (subGroup) scene.remove(subGroup);
  bubbleParticles = [];
  subGroup = new THREE.Group();
  subGroup.name = 'submarine';
  const part = (mesh, name) => { mesh.name = name; return mesh; };
  subGroup.position.y = P.diveY;

  const bodyMat = new THREE.MeshStandardMaterial({ color: hexToThree(P.primaryCol), roughness: 0.35, metalness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: hexToThree(P.accentCol), roughness: 0.4, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.6, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x88ccff, roughness: 0.1, metalness: 0.1, transparent: true, opacity: P.windowTint ? 0.5 : 0.75, emissive: new THREE.Color(0x224466), emissiveIntensity: 0.3 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.5, metalness: 0.7 });
  const lightMat = new THREE.MeshStandardMaterial({ color: hexToThree(P.lightCol), emissive: hexToThree(P.lightCol), emissiveIntensity: 0.8, roughness: 0.2 });

  const hl = P.hullLen;
  const hr = P.hullRad;
  const baseY = 0.4;

  // HULL
  if (P.hullStyle === 'cylinder') {
    const hullGeo = new THREE.CylinderGeometry(hr, hr, hl, 24);
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.rotation.z = Math.PI / 2;
    hull.position.set(0, baseY, 0);
    hull.castShadow = true;
    subGroup.add(part(hull, 'hull'));
    const endGeo = new THREE.SphereGeometry(hr, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const bowEnd = new THREE.Mesh(endGeo, bodyMat);
    bowEnd.rotation.x = Math.PI / 2;
    bowEnd.position.set(hl / 2, baseY, 0);
    subGroup.add(part(bowEnd, 'hull_bow_cap'));
    const sternEnd = new THREE.Mesh(endGeo.clone(), bodyMat);
    sternEnd.rotation.x = -Math.PI / 2;
    sternEnd.position.set(-hl / 2, baseY, 0);
    subGroup.add(part(sternEnd, 'hull_stern_cap'));
  } else if (P.hullStyle === 'teardrop') {
    const pts = [];
    const segs = 20;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      let r;
      if (t < 0.15) {
        r = hr * Math.pow(t / 0.15, 0.5) * 0.95;
      } else if (t < 0.7) {
        const mt = (t - 0.15) / 0.55;
        r = hr * (0.95 + 0.05 * Math.sin(mt * Math.PI));
      } else {
        const st = (t - 0.7) / 0.3;
        r = hr * (1.0 - 0.6 * st * st);
      }
      pts.push(new THREE.Vector2(r, (t - 0.5) * hl));
    }
    const latheGeo = new THREE.LatheGeometry(pts, 24);
    const hull = new THREE.Mesh(latheGeo, bodyMat);
    hull.rotation.x = Math.PI / 2;
    hull.position.set(0, baseY, 0);
    hull.castShadow = true;
    subGroup.add(part(hull, 'hull'));
  } else {
    const hullGeo = new THREE.BoxGeometry(hl, hr * 1.6, hr * 1.6);
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.position.set(0, baseY, 0);
    hull.castShadow = true;
    subGroup.add(part(hull, 'hull'));
    const bowGeo = new THREE.ConeGeometry(hr * 1.6 * 0.7, hr * 1.2, 4);
    const bow = new THREE.Mesh(bowGeo, bodyMat);
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(hl / 2 + hr * 0.6, baseY, 0);
    subGroup.add(part(bow, 'hull_bow_cone'));
    const sternGeo = new THREE.ConeGeometry(hr * 1.6 * 0.7, hr * 0.8, 4);
    const stern = new THREE.Mesh(sternGeo, bodyMat);
    stern.rotation.z = Math.PI / 2;
    stern.position.set(-hl / 2 - hr * 0.4, baseY, 0);
    subGroup.add(part(stern, 'hull_stern_cone'));
  }

  // STRIPE
  if (P.stripeOn) {
    const stripeGeo = new THREE.TorusGeometry(hr + 0.01, 0.06, 8, 24);
    const stripeMat = new THREE.MeshStandardMaterial({ color: hexToThree(P.stripeCol), roughness: 0.4, metalness: 0.5 });
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.set(0, baseY, 0);
    subGroup.add(part(stripe, 'hull_stripe_0'));
    const stripe2 = new THREE.Mesh(stripeGeo.clone(), stripeMat);
    stripe2.rotation.y = Math.PI / 2;
    stripe2.position.set(hl * 0.2, baseY, 0);
    subGroup.add(part(stripe2, 'hull_stripe_1'));
  }

  // CONNING TOWER
  if (P.conningTower) {
    const tw = P.towerW, th = P.towerH;
    const towerGeo = new THREE.BoxGeometry(tw * 2, th, tw * 1.2);
    const tower = new THREE.Mesh(towerGeo, bodyMat);
    tower.position.set(-hl * 0.05, baseY + hr + th / 2, 0);
    tower.castShadow = true;
    subGroup.add(part(tower, 'conning_tower'));
    const edgeGeo = new THREE.BoxGeometry(tw * 2.1, 0.06, tw * 1.3);
    const edge = new THREE.Mesh(edgeGeo, accentMat);
    edge.position.set(-hl * 0.05, baseY + hr + th, 0);
    subGroup.add(part(edge, 'conning_tower_edge'));

    if (P.periscope) {
      const scopeGeo = new THREE.CylinderGeometry(0.04, 0.04, th * 1.5, 8);
      const scope = new THREE.Mesh(scopeGeo, accentMat);
      scope.position.set(-hl * 0.05 + tw * 0.4, baseY + hr + th + th * 0.75, 0);
      subGroup.add(part(scope, 'periscope'));
      const headGeo = new THREE.BoxGeometry(0.08, 0.06, 0.12);
      const head = new THREE.Mesh(headGeo, darkMat);
      head.position.set(-hl * 0.05 + tw * 0.4, baseY + hr + th * 1.5 + 0.06, 0);
      subGroup.add(part(head, 'periscope_head'));
    }

    if (P.antenna) {
      const antGeo = new THREE.CylinderGeometry(0.02, 0.015, th * 2, 6);
      const ant = new THREE.Mesh(antGeo, accentMat);
      ant.position.set(-hl * 0.05 - tw * 0.5, baseY + hr + th + th, 0);
      subGroup.add(part(ant, 'antenna'));
      const tipGeo = new THREE.SphereGeometry(0.04, 8, 8);
      const tip = new THREE.Mesh(tipGeo, lightMat);
      tip.position.set(-hl * 0.05 - tw * 0.5, baseY + hr + th * 2 + 0.02, 0);
      subGroup.add(part(tip, 'antenna_tip'));
    }
  }

  // SONAR DOME
  if (P.sonarDome) {
    const domeGeo = new THREE.SphereGeometry(hr * 0.3, 16, 12);
    const dome = new THREE.Mesh(domeGeo, accentMat);
    dome.position.set(hl / 2 + hr * 0.15, baseY - hr * 0.15, 0);
    subGroup.add(part(dome, 'sonar_dome'));
  }

  // TORPEDO TUBES
  if (P.torpedoTubes > 0) {
    const tubeGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10);
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.4, metalness: 0.6 });
    const tubesPerSide = Math.ceil(P.torpedoTubes / 2);
    for (let s = -1; s <= 1; s += 2) {
      for (let t = 0; t < tubesPerSide; t++) {
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        const yOff = t === 0 ? 0.12 : -0.12;
        tube.rotation.z = Math.PI / 2;
        tube.position.set(hl / 2 + 0.2, baseY + yOff, s * hr * 0.45);
        subGroup.add(part(tube, `torpedo_tube_${s>0?'starboard':'port'}_${t}`));
        const ringGeo = new THREE.TorusGeometry(0.09, 0.02, 8, 16);
        const ring = new THREE.Mesh(ringGeo, darkMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(hl / 2 + 0.46, baseY + yOff, s * hr * 0.45);
        subGroup.add(part(ring, `torpedo_ring_${s>0?'starboard':'port'}_${t}`));
      }
    }
  }

  // FINS
  const finAngles = [];
  for (let i = 0; i < P.finCount; i++) finAngles.push((i / P.finCount) * Math.PI * 2);
  const fs = Math.max(0.2, P.finSize);
  finAngles.forEach(function(angle, fi) {
    const finGroup = new THREE.Group();
    const finGeo = new THREE.BoxGeometry(hl * 0.2 * fs, 0.06, hr * 0.8 * fs);
    const fin = new THREE.Mesh(finGeo, bodyMat);
    fin.position.set(-hl * 0.38, baseY, 0);
    fin.castShadow = true;
    finGroup.add(part(fin, `fin_blade_${fi}`));
    const tipGeo = new THREE.BoxGeometry(hl * 0.08 * fs, 0.08, hr * 0.3 * fs);
    const tipMesh = new THREE.Mesh(tipGeo, accentMat);
    tipMesh.position.set(-hl * 0.38 - hl * 0.06 * fs, baseY, 0);
    finGroup.add(part(tipMesh, `fin_tip_${fi}`));
    finGroup.rotation.y = angle;
    subGroup.add(part(finGroup, 'finGroup'));
  });

  // PROPELLER
  if (P.propellerBlades > 0) {
    const propGroup = new THREE.Group();
    const pr = P.propellerR;
    const hubGeo = new THREE.CylinderGeometry(pr * 0.25, pr * 0.25, 0.2, 10);
    const hub = new THREE.Mesh(hubGeo, darkMat);
    hub.rotation.z = Math.PI / 2;
    propGroup.add(part(hub, 'prop_hub'));
    for (let i = 0; i < P.propellerBlades; i++) {
      const a = (i / P.propellerBlades) * Math.PI * 2;
      const bladeGeo = new THREE.BoxGeometry(0.04, pr * 0.8, pr * 0.3);
      const blade = new THREE.Mesh(bladeGeo, accentMat);
      blade.position.set(0, Math.sin(a) * pr * 0.45, Math.cos(a) * pr * 0.45);
      blade.rotation.x = a;
      propGroup.add(part(blade, `prop_blade_${i}`));
    }
    const shaftGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6);
    const shaft = new THREE.Mesh(shaftGeo, darkMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(-0.4, 0, 0);
    propGroup.add(part(shaft, 'prop_shaft'));
    propGroup.position.set(-hl / 2 - 0.5, baseY, 0);
    subGroup.add(part(propGroup, 'propGroup'));
  }

  // PORTHOLES
  if (P.portholeCount > 0) {
    const phCount = P.portholeCount;
    const phR = P.portholeR;
    for (let i = 0; i < phCount; i++) {
      const angle = (i / phCount) * Math.PI * 2;
      const yPos = baseY;
      const zPos = Math.sin(angle) * (hr + 0.01);
      const xPos = Math.cos(angle) * hl * 0.3;
      const rimGeo = new THREE.TorusGeometry(phR, phR * 0.15, 8, 18);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(xPos, yPos, zPos);
      rim.lookAt(xPos, yPos, zPos * 5);
      subGroup.add(part(rim, `porthole_rim_${i}`));
      const glassGeo = new THREE.CircleGeometry(phR * 0.8, 16);
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(xPos, yPos, zPos);
      glass.lookAt(xPos, yPos, zPos * 5);
      subGroup.add(part(glass, `porthole_glass_${i}`));
    }
    const sideCount = Math.min(phCount, 4);
    for (let i = 0; i < sideCount; i++) {
      const xPos = -hl * 0.1 + (i / (sideCount - 1 || 1)) * hl * 0.3;
      [-1, 1].forEach(function(side) {
        const zPos = side * (hr + 0.01);
        const rimGeo = new THREE.TorusGeometry(phR, phR * 0.15, 8, 18);
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.set(xPos, baseY, zPos);
        rim.lookAt(xPos, baseY, zPos * 5);
        subGroup.add(part(rim, `porthole_side_rim_${i}_${side>0?'starboard':'port'}`));
        const glassGeo = new THREE.CircleGeometry(phR * 0.8, 16);
        const glass = new THREE.Mesh(glassGeo, glassMat);
        glass.position.set(xPos, baseY, zPos);
        glass.lookAt(xPos, baseY, zPos * 5);
        subGroup.add(part(glass, `porthole_side_glass_${i}_${side>0?'starboard':'port'}`));
      });
    }
  }

  // LIGHTS
  const lightGeo = new THREE.SphereGeometry(0.12, 10, 10);
  const light1 = new THREE.Mesh(lightGeo, lightMat);
  light1.position.set(hl / 2 + 0.15, baseY + 0.3, 0);
  subGroup.add(part(light1, 'bow_light_upper'));
  const light2 = new THREE.Mesh(lightGeo.clone(), lightMat);
  light2.position.set(hl / 2 + 0.15, baseY - 0.3, 0);
  subGroup.add(part(light2, 'bow_light_lower'));

  scene.add(subGroup);
  fitView();
  updateSpecCard();
  updateStats();
  syncRightBar();
}
let orbit = { theta: 0.3, phi: 1.1, radius: 12, dragging: false, lastX: 0, lastY: 0 };

function fitView() {
  if (!window.BuilderGestures || !BuilderGestures.fitRadius || !subGroup) return;
  if (canvas.clientWidth && canvas.clientHeight) {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }
  const fitR = BuilderGestures.fitRadius(camera, subGroup, { x: 0, y: 0.4, z: 0 }, 1.16);
  if (fitR > 0) orbit.radius = Math.max(4, Math.min(200, fitR));
}

function updateCamera() {
  orbit.phi = Math.max(0.2, Math.min(Math.PI - 0.2, orbit.phi));
  orbit.radius = Math.max(4, Math.min(200, orbit.radius));
  camera.position.x = orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta);
  camera.position.y = orbit.radius * Math.cos(orbit.phi) + 1;
  camera.position.z = orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta);
  camera.lookAt(0, 0.4, 0);
}

canvas.addEventListener('mousedown', function(e) { orbit.dragging = true; orbit.lastX = e.clientX; orbit.lastY = e.clientY; });
window.addEventListener('mouseup', function() { orbit.dragging = false; });
window.addEventListener('mousemove', function(e) {
  if (!orbit.dragging) return;
  orbit.theta -= (e.clientX - orbit.lastX) * 0.007;
  orbit.phi   -= (e.clientY - orbit.lastY) * 0.007;
  orbit.lastX = e.clientX; orbit.lastY = e.clientY;
});
canvas.addEventListener('wheel', function(e) { orbit.radius += e.deltaY * 0.012; e.preventDefault(); }, { passive: false });

BuilderGestures.polishScene(scene, renderer);

BuilderGestures.attachTapSelect(canvas, camera, function () { return subGroup; }, {
  onOrbit: function (dx, dy) { orbit.theta -= dx * 0.007; orbit.phi -= dy * 0.007; },
  onPinch: function (ratio) { orbit.radius *= ratio; },
  onDragStart: function () { orbit.dragging = true; },
  onDragEnd: function () { orbit.dragging = false; }
});

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (w === 0 || h === 0) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

let frame = 0;
function animate() {
  requestAnimationFrame(animate);
  frame++;
  if (!orbit.dragging) orbit.theta += 0.003;
  updateCamera();
  underwaterParticles.forEach(function(p) {
    const pos = p.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, pos.getY(i) + 0.002);
      if (pos.getY(i) > 10) pos.setY(i, -10);
    }
    pos.needsUpdate = true;
  });
  bubbleParticles.forEach(function(b) {
    b.mesh.position.y += b.speed;
    b.mesh.material.opacity -= 0.005;
    if (b.mesh.material.opacity <= 0 || b.mesh.position.y > 5) {
      if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
      b.dead = true;
    }
  });
  bubbleParticles = bubbleParticles.filter(function(b) { return !b.dead; });
  if (P.diving && P.diveY > -3) {
    P.diveY -= 0.02;
    if (subGroup) subGroup.position.y = P.diveY;
  }
  resize();
  renderer.render(scene, camera);
}
animate();

function updateSpecCard() {
  document.getElementById('sName').textContent = P.subName || 'NAUTILUS';
  document.getElementById('sHull').textContent = {cylinder:'Cylinder',teardrop:'Teardrop',flat:'Flat'}[P.hullStyle] || '-';
  document.getElementById('sLen').textContent = P.hullLen ? P.hullLen.toFixed(1)+'m' : '-';
  document.getElementById('sTower').textContent = P.conningTower ? (P.periscope ? 'Tower+Scope' : 'Tower') : 'None';
  document.getElementById('sProps').textContent = P.propellerBlades + ' blades';
  document.getElementById('sFins').textContent = P.finCount + ' fins';
}

function sout(m) { document.getElementById('obar').textContent = m; }

function syncRightBar() {
  function sv(id, val) { const e = document.getElementById(id); if (e) e.value = val; }
  function sc(id, val) { const e = document.getElementById(id); if (e) e.checked = val; }
  function st(id, txt) { const e = document.getElementById(id); if (e) e.textContent = txt; }
  sv('rb-prim', P.primaryCol);
  sv('rb-accent', P.accentCol);
  sv('rb-light', P.lightCol);
  sv('rb-stripe-col', P.stripeCol);
  sv('rb-hull', P.hullStyle);
  sv('rb-hlen', P.hullLen); st('rb-hlv', parseFloat(P.hullLen).toFixed(1) + 'm');
  sv('rb-hrad', P.hullRad); st('rb-hrv', parseFloat(P.hullRad).toFixed(1));
  sc('rb-tower', P.conningTower);
  sv('rb-th', Math.round(P.towerH * 10)); st('rb-thv', P.towerH.toFixed(1));
  sv('rb-tw', Math.round(P.towerW * 10)); st('rb-twv', P.towerW.toFixed(1));
  sc('rb-scope', P.periscope);
  sv('rb-pblades', P.propellerBlades);
  sv('rb-pr', Math.round(P.propellerR * 10)); st('rb-prv', P.propellerR.toFixed(1));
  sv('rb-fcount', P.finCount);
  sv('rb-fsize', Math.round(P.finSize * 10)); st('rb-fsv', P.finSize.toFixed(1));
  sv('rb-phole', P.portholeCount); st('rb-phv', P.portholeCount);
  sv('rb-phr', Math.round(P.portholeR * 100)); st('rb-phrv', P.portholeR.toFixed(2));
  sc('rb-sonar', P.sonarDome);
  sc('rb-antenna', P.antenna);
  sv('rb-tubes', P.torpedoTubes);
  sc('rb-tint', P.windowTint);
  sc('rb-stripe-on', P.stripeOn);
}

const PRESETS = {
  nautilus:  { primaryCol:'#1a3a5a', accentCol:'#0ea5e9', hullStyle:'cylinder', hullLen:8, hullRad:1.2, conningTower:true, towerH:0.8, towerW:0.6, periscope:true, propellerBlades:4, propellerR:0.5, finCount:4, finSize:0.6, portholeCount:6, portholeR:0.15, sonarDome:true, torpedoTubes:2, antenna:true, lightCol:'#ffdd44', windowTint:false, stripeOn:false },
  attack:    { primaryCol:'#2d3748', accentCol:'#e53e3e', hullStyle:'teardrop', hullLen:10, hullRad:1.0, conningTower:true, towerH:0.5, towerW:0.4, periscope:true, propellerBlades:6, propellerR:0.4, finCount:4, finSize:0.5, portholeCount:2, portholeR:0.1, sonarDome:true, torpedoTubes:4, antenna:false, lightCol:'#ff4444', windowTint:true, stripeOn:true, stripeCol:'#e53e3e' },
  explorer:  { primaryCol:'#2d6a4f', accentCol:'#95d5b2', hullStyle:'cylinder', hullLen:12, hullRad:1.4, conningTower:true, towerH:1.0, towerW:0.7, periscope:true, propellerBlades:4, propellerR:0.6, finCount:4, finSize:0.8, portholeCount:8, portholeR:0.2, sonarDome:true, torpedoTubes:0, antenna:true, lightCol:'#ffffff', windowTint:false, stripeOn:true, stripeCol:'#f5c842' },
  deepsea:   { primaryCol:'#0d1b2a', accentCol:'#1b4965', hullStyle:'teardrop', hullLen:6, hullRad:1.0, conningTower:false, towerH:0.6, towerW:0.5, periscope:false, propellerBlades:3, propellerR:0.4, finCount:3, finSize:0.4, portholeCount:3, portholeR:0.12, sonarDome:true, torpedoTubes:0, antenna:false, lightCol:'#00ffff', windowTint:true, stripeOn:false },
  stealth:   { primaryCol:'#1a1a2e', accentCol:'#16213e', hullStyle:'teardrop', hullLen:9, hullRad:0.9, conningTower:true, towerH:0.4, towerW:0.35, periscope:false, propellerBlades:4, propellerR:0.35, finCount:4, finSize:0.4, portholeCount:0, portholeR:0.1, sonarDome:false, torpedoTubes:2, antenna:false, lightCol:'#333333', windowTint:true, stripeOn:false },
  vintage:   { primaryCol:'#8b4513', accentCol:'#daa520', hullStyle:'cylinder', hullLen:7, hullRad:1.1, conningTower:true, towerH:0.9, towerW:0.65, periscope:true, propellerBlades:4, propellerR:0.5, finCount:2, finSize:0.5, portholeCount:4, portholeR:0.18, sonarDome:true, torpedoTubes:1, antenna:true, lightCol:'#ffdd44', windowTint:false, stripeOn:true, stripeCol:'#daa520' },
};

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  Object.assign(P, p);
  buildSub();
  const labels = { nautilus:'Nautilus Classic', attack:'Attack Sub', explorer:'Deep Explorer', deepsea:'Deep Sea Probe', stealth:'Stealth Black', vintage:'Vintage Brass' };
  sout((labels[name] || name) + ' preset applied!');
  document.getElementById('liveStatus').textContent = labels[name] || name;
}
let currentStep = 0;
const stepDone = new Array(16).fill(false);

function paramPath(src) {
  var m = /([A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*)\s*=/.exec(String(src || ''));
  return m ? m[1] : '';
}

function paramParse(src) {
  if (/parseFloat/.test(src)) return 'float';
  if (/parseInt/.test(src)) return 'int';
  return 'raw';
}

function opts(id, options, currentVal, onChange) {
  var path = paramPath(onChange), parse = paramParse(onChange);
  return '<div class="opt-grid">' + options.map(function(o) {
    return '<button class="opt-btn' + (currentVal === o.val ? ' sel' : '') + '" data-action="selectOpt" data-arg="' + o.val + '" data-arg2="this" data-arg3="' + path + '" data-arg4="' + parse + '"><span class="opt-icon">' + o.icon + '</span>' + o.label + '</button>';
  }).join('') + '</div>';
}

function swatchRow(id, colours, currentVal, onChange) {
  var path = paramPath(onChange);
  return '<div class="swatch-row">' + colours.map(function(c) {
    return '<div class="swatch' + (currentVal === c ? ' sel' : '') + '" style="background:' + c + '" data-action="selectSwatch" data-arg="' + c + '" data-arg2="this" data-arg3="' + path + '"></div>';
  }).join('') + '</div><div class="custom-colour"><span>Custom:</span><input type="color" value="' + currentVal + '" data-action-input="selectSwatch" data-arg="' + path + '"></div>';
}

function setBuilderParam(path, value) {
  var parts = String(path).split('.');
  var obj = window[parts[0]];
  if (!obj) return;
  for (var i = 1; i < parts.length - 1; i++) obj = obj[parts[i]];
  obj[parts[parts.length - 1]] = value;
}

function selectOpt(val, el, path, parse) {
  if (parse === 'float') val = parseFloat(val);
  else if (parse === 'int') val = parseInt(val, 10);
  setBuilderParam(path, val);
  if (el && el.closest) {
    var grid = el.closest('.opt-grid');
    if (grid) grid.querySelectorAll('.opt-btn').forEach(function(b) { b.classList.remove('sel'); });
    el.classList.add('sel');
  }
  buildSub();
}

function selectSwatch(col, el, path) {
  setBuilderParam(path, col);
  if (el && el.closest) {
    var row = el.closest('.swatch-row');
    if (row) row.querySelectorAll('.swatch').forEach(function(s) { s.classList.remove('sel'); });
    if (row && el.classList.contains('swatch')) el.classList.add('sel');
  }
  buildSub();
}

const STEPS = [
{
  title: 'Name Your Sub',
  tag: 'STEP 01 \u2014 IDENTITY',
  intro: 'Every submarine needs a name. From the <strong>Nautilus</strong> to the <strong>USS Missouri</strong>. Famous subs have names that evoke mystery, power, or the deep ocean. What will yours be called?',
  boxes: [
    { t:'box-c', tx:'Submarine names often reference mythology, sea creatures, or military tradition. The USS Tennessee, HMS Dreadnought, K-19 the Widowmaker. Pick something that fits your mission.' },
    { t:'box-t', tx:'Keep it under 12 characters for the best look on the spec overlay.' },
  ],
  tasks: ['Enter a submarine name', 'Press Apply to lock it in'],
  html: function() { return '<input class="name-input" id="subName" aria-label="Submarine name" maxlength="14" placeholder="E.G. NAUTILUS" value="' + (P.subName === 'Nautilus' ? '' : P.subName) + '">'; },
  onApply: function() { P.subName = document.getElementById('subName')?.value?.trim() || 'Nautilus'; buildSub(); sout(P.subName + ' is registered. Now choose a hull shape.'); document.getElementById('liveStatus').textContent = 'Named!'; }
},
{
  title: 'Hull Shape',
  tag: 'STEP 02 \u2014 HYDRODYNAMICS',
  intro: 'The hull is the main body. <strong>Cylinder</strong> is classic and strong. <strong>Teardrop</strong> is the most hydrodynamic. <strong>Flat</strong> gives a more industrial look.',
  boxes: [
    { t:'box-c', tx:'Teardrop hulls are the most hydrodynamic, reducing drag by up to 60% compared to flat hulls. Modern attack submarines use teardrop shapes for speed and stealth.' },
    { t:'box-t', tx:'For maximum style, try Teardrop \u2014 it gives the most realistic submarine silhouette.' },
  ],
  tasks: ['Choose a hull shape', 'See how it changes the silhouette'],
  html: function() {
    var o = "(function(v,el){P.hullStyle=v;el.closest('.opt-grid').querySelectorAll('.opt-btn').forEach(function(b){b.classList.remove('sel')});if(el)el.classList.add('sel');buildSub();})";
    return opts('hull', [
      { val:'cylinder', icon:'\uD83D\uDD35', label:'Cylinder' },
      { val:'teardrop', icon:'\uD83D\uDCA7', label:'Teardrop' },
      { val:'flat', icon:'\u25AC', label:'Flat' },
    ], P.hullStyle, o);
  },
  onApply: function() { buildSub(); sout('Hull: ' + P.hullStyle + '. Looking seaworthy!'); document.getElementById('liveStatus').textContent = 'Hull set!'; }
},
{
  title: 'Hull Size',
  tag: 'STEP 03 \u2014 SCALE',
  intro: 'How big is your submarine? A small research sub might be 6m. A nuclear attack sub is over 100m. <strong>Length</strong> affects range and capacity. <strong>Radius</strong> affects interior space.',
  boxes: [
    { t:'box-c', tx:'Larger hulls carry more crew and equipment, but require more power. The pressure hull must withstand immense deep-sea forces.' },
    { t:'box-t', tx:'Try Medium (8m x 1.2) for a balanced look.' },
  ],
  tasks: ['Set hull length', 'Set hull radius'],
  html: function() {
    return '<div style="padding:6px 0"><div class="slider-row"><span class="slider-lbl">Length</span><input type="range" min="4" max="14" step="0.5" value="' + P.hullLen + '" data-param="P.hullLen" data-parse="float" data-display="sLenVal" data-fmt="f1m" data-rebuild="buildSub"><span class="slider-val" id="sLenVal">' + P.hullLen.toFixed(1) + 'm</span></div><div class="slider-row"><span class="slider-lbl">Radius</span><input type="range" min="6" max="20" step="1" value="' + Math.round(P.hullRad*10) + '" data-param="P.hullRad" data-parse="float" data-divisor="10" data-display="sRadVal" data-fmt="f1" data-rebuild="buildSub"><span class="slider-val" id="sRadVal">' + P.hullRad.toFixed(1) + '</span></div></div>';
  },
  onApply: function() { buildSub(); sout('Hull: ' + P.hullLen.toFixed(1) + 'm x ' + P.hullRad.toFixed(1) + ' radius.'); document.getElementById('liveStatus').textContent = 'Hull sized!'; }
},
{
  title: 'Body Color',
  tag: 'STEP 04 \u2014 LIVERY',
  intro: 'The main hull colour. <strong>Dark grey</strong> is stealthy. <strong>Navy blue</strong> is classic. <strong>Black</strong> is ominous.',
  boxes: [
    { t:'box-c', tx:'Most military submarines use dark hull colours for camouflage underwater. Research subs sometimes use brighter colours for visibility.' },
    { t:'box-t', tx:'Pick a bold colour \u2014 you\'ll add a contrasting accent in the next step.' },
  ],
  tasks: ['Choose a body colour'],
  html: function() {
    var o = "(function(c,el){P.primaryCol=c;el.closest('.swatch-row').querySelectorAll('.swatch').forEach(function(s){s.classList.remove('sel')});if(el)el.classList.add('sel');buildSub();})";
    return swatchRow('pc', ['#1a3a5a','#2d3748','#0d1b2a','#1a1a2e','#2d6a4f','#8b4513','#4a5568','#1a202c'], P.primaryCol, o);
  },
  onApply: function() { buildSub(); sout('Body colour applied!'); document.getElementById('liveStatus').textContent = 'Colour set!'; }
},
{
  title: 'Accent Color',
  tag: 'STEP 05 \u2014 CONTRAST',
  intro: 'The accent colour appears on <strong>conning tower details</strong>, <strong>fins</strong>, <strong>propeller</strong>, and <strong>lights</strong>.',
  boxes: [
    { t:'box-t', tx:'Classic combos: dark hull + teal accent (military). Dark hull + gold accent (vintage). Black hull + red accent (attack).' },
  ],
  tasks: ['Choose an accent colour'],
  html: function() {
    var o = "(function(c,el){P.accentCol=c;el.closest('.swatch-row').querySelectorAll('.swatch').forEach(function(s){s.classList.remove('sel')});if(el)el.classList.add('sel');buildSub();})";
    return swatchRow('ac', ['#0ea5e9','#e53e3e','#95d5b2','#daa520','#a78bfa','#16213e','#4ade80','#fb923c'], P.accentCol, o);
  },
  onApply: function() { buildSub(); sout('Accent colour applied!'); document.getElementById('liveStatus').textContent = 'Accent set!'; }
},
{
  title: 'Conning Tower',
  tag: 'STEP 06 \u2014 COMMAND',
  intro: 'The <strong>conning tower</strong> (sail) houses the periscope, navigation equipment, and serves as the command centre.',
  boxes: [
    { t:'box-c', tx:'The conning tower is also called the "sail". It contains the periscope, radio antennas, and bridge.' },
    { t:'box-t', tx:'Toggle the tower on, then adjust height and width to match your hull proportions.' },
  ],
  tasks: ['Toggle conning tower', 'Adjust height and width'],
  html: function() {
    return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><span style="font-size:.82rem;color:var(--muted)">Conning Tower:</span><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)"><input type="checkbox" ' + (P.conningTower ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:var(--acc)" data-param="P.conningTower" data-parse="checked" data-rebuild="buildSub">Add command tower</label></div><div style="padding:6px 0"><div class="slider-row"><span class="slider-lbl">Height</span><input type="range" min="3" max="15" step="1" value="' + Math.round(P.towerH*10) + '" data-param="P.towerH" data-parse="float" data-divisor="10" data-display="tHeightVal" data-fmt="f1" data-rebuild="buildSub"><span class="slider-val" id="tHeightVal">' + P.towerH.toFixed(1) + '</span></div><div class="slider-row"><span class="slider-lbl">Width</span><input type="range" min="3" max="10" step="1" value="' + Math.round(P.towerW*10) + '" data-param="P.towerW" data-parse="float" data-divisor="10" data-display="tWidthVal" data-fmt="f1" data-rebuild="buildSub"><span class="slider-val" id="tWidthVal">' + P.towerW.toFixed(1) + '</span></div></div>';
  },
  onApply: function() { buildSub(); sout(P.conningTower ? 'Conning tower added!' : 'No conning tower, sleek profile.'); document.getElementById('liveStatus').textContent = P.conningTower ? 'Tower added!' : 'No tower'; }
},
{
  title: 'Periscope',
  tag: 'STEP 07 \u2014 OBSERVATION',
  intro: 'The <strong>periscope</strong> lets the crew see above the waterline while submerged. It extends from the conning tower.',
  boxes: [
    { t:'box-c', tx:'A periscope uses mirrors and lenses to redirect light from above the surface. Modern subs use photonics masts with cameras instead.' },
    { t:'box-t', tx:'The periscope only appears if you have a conning tower enabled.' },
  ],
  tasks: ['Toggle periscope on or off'],
  html: function() {
    return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><span style="font-size:.82rem;color:var(--muted)">Periscope:</span><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)"><input type="checkbox" ' + (P.periscope ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:var(--acc)" data-param="P.periscope" data-parse="checked" data-rebuild="buildSub">Deploy periscope</label></div>';
  },
  onApply: function() { buildSub(); sout(P.periscope ? 'Periscope deployed!' : 'No periscope, running silent.'); document.getElementById('liveStatus').textContent = P.periscope ? 'Scope up!' : 'No scope'; }
},
{
  title: 'Propeller',
  tag: 'STEP 08 \u2014 PROPULSION',
  intro: 'The <strong>propeller</strong> drives the submarine through water. More blades = smoother, quieter operation.',
  boxes: [
    { t:'box-c', tx:'Modern submarine propellers have 5-7 blades for quiet operation. The shape is designed to minimise cavitation (bubbles on blades) which creates noise.' },
    { t:'box-t', tx:'6 blades is the quietest option. 3 blades is the simplest.' },
  ],
  tasks: ['Choose blade count', 'Set propeller radius'],
  html: function() {
    return '<div style="padding:6px 0"><div class="slider-row"><span class="slider-lbl">Blades</span><input type="range" min="3" max="6" step="1" value="' + P.propellerBlades + '" data-param="P.propellerBlades" data-parse="int" data-display="pBladeVal" data-rebuild="buildSub"><span class="slider-val" id="pBladeVal">' + P.propellerBlades + '</span></div><div class="slider-row"><span class="slider-lbl">Radius</span><input type="range" min="3" max="10" step="1" value="' + Math.round(P.propellerR*10) + '" data-param="P.propellerR" data-parse="float" data-divisor="10" data-display="pRadiusVal" data-fmt="f1" data-rebuild="buildSub"><span class="slider-val" id="pRadiusVal">' + P.propellerR.toFixed(1) + '</span></div></div>';
  },
  onApply: function() { buildSub(); sout(P.propellerBlades + '-blade propeller installed.'); document.getElementById('liveStatus').textContent = 'Prop set!'; }
},
{
  title: 'Fins',
  tag: 'STEP 09 \u2014 STABILITY',
  intro: 'Fins at the rear <strong>stabilise and steer</strong> the submarine. They work like rudders.',
  boxes: [
    { t:'box-c', tx:'Submarine fins (hydroplanes) control pitch and yaw. Most subs have 4 fins in a cross pattern.' },
    { t:'box-t', tx:'4 fins in a cross pattern is the most stable. 2 fins is the most streamlined.' },
  ],
  tasks: ['Choose fin count', 'Set fin size'],
  html: function() {
    return '<div style="padding:6px 0"><div class="slider-row"><span class="slider-lbl">Fins</span><input type="range" min="2" max="4" step="1" value="' + P.finCount + '" data-param="P.finCount" data-parse="int" data-display="fCountVal" data-rebuild="buildSub"><span class="slider-val" id="fCountVal">' + P.finCount + '</span></div><div class="slider-row"><span class="slider-lbl">Size</span><input type="range" min="3" max="12" step="1" value="' + Math.round(P.finSize*10) + '" data-param="P.finSize" data-parse="float" data-divisor="10" data-display="fSizeVal" data-fmt="f1" data-rebuild="buildSub"><span class="slider-val" id="fSizeVal">' + P.finSize.toFixed(1) + '</span></div></div>';
  },
  onApply: function() { buildSub(); sout(P.finCount + ' fins, size ' + P.finSize.toFixed(1) + '.'); document.getElementById('liveStatus').textContent = 'Fins set!'; }
},
{
  title: 'Portholes',
  tag: 'STEP 10 \u2014 OBSERVATION',
  intro: 'Portholes are <strong>circular windows</strong> along the hull. More portholes = more visibility but less structural strength.',
  boxes: [
    { t:'box-c', tx:'Real submarines have very few portholes because each one weakens the pressure hull. Deep-sea subs use thick acrylic windows.' },
    { t:'box-t', tx:'More portholes look great visually but reduce stealth. 4-6 is a good balance.' },
  ],
  tasks: ['Set porthole count', 'Set porthole radius'],
  html: function() {
    return '<div style="padding:6px 0"><div class="slider-row"><span class="slider-lbl">Count</span><input type="range" min="0" max="12" step="1" value="' + P.portholeCount + '" data-param="P.portholeCount" data-parse="int" data-display="phCountVal" data-rebuild="buildSub"><span class="slider-val" id="phCountVal">' + P.portholeCount + '</span></div><div class="slider-row"><span class="slider-lbl">Radius</span><input type="range" min="5" max="30" step="1" value="' + Math.round(P.portholeR*100) + '" data-param="P.portholeR" data-parse="float" data-divisor="100" data-display="phRadVal" data-fmt="f2" data-rebuild="buildSub"><span class="slider-val" id="phRadVal">' + P.portholeR.toFixed(2) + '</span></div></div>';
  },
  onApply: function() { buildSub(); sout(P.portholeCount + ' portholes installed.'); document.getElementById('liveStatus').textContent = 'Portholes set!'; }
},
{
  title: 'Sonar Dome',
  tag: 'STEP 11 \u2014 DETECTION',
  intro: 'The <strong>sonar dome</strong> at the bow houses the active/passive sonar array. It bounces sound waves off objects to detect vessels and obstacles.',
  boxes: [
    { t:'box-c', tx:'Sonar works by emitting sound pulses and listening for echoes. "Active sonar" sends pings. "Passive sonar" just listens.' },
    { t:'box-t', tx:'The sonar dome adds a distinctive bulb at the bow.' },
  ],
  tasks: ['Toggle sonar dome on or off'],
  html: function() {
    return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><span style="font-size:.82rem;color:var(--muted)">Sonar Dome:</span><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)"><input type="checkbox" ' + (P.sonarDome ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:var(--acc)" data-param="P.sonarDome" data-parse="checked" data-rebuild="buildSub">Add sonar dome</label></div>';
  },
  onApply: function() { buildSub(); sout(P.sonarDome ? 'Sonar dome installed!' : 'No sonar dome.'); document.getElementById('liveStatus').textContent = P.sonarDome ? 'Sonar on!' : 'No sonar'; }
},
{
  title: 'Torpedo Tubes',
  tag: 'STEP 12 \u2014 FIREPOWER',
  intro: 'Torpedo tubes launch <strong>underwater missiles</strong> at targets. More tubes = more firepower.',
  boxes: [
    { t:'box-c', tx:'Torpedo tubes use compressed air or water pressure to launch torpedoes. Some tubes can also launch cruise missiles.' },
    { t:'box-t', tx:'2 tubes is standard. 4 tubes makes a serious attack sub.' },
  ],
  tasks: ['Choose torpedo tube count'],
  html: function() {
    var o = "(function(v,el){P.torpedoTubes=parseInt(v);el.closest('.opt-grid').querySelectorAll('.opt-btn').forEach(function(b){b.classList.remove('sel')});if(el)el.classList.add('sel');buildSub();})";
    return opts('tubes', [
      { val:'0', icon:'\uD83D\uDEAB', label:'None' },
      { val:'1', icon:'\uD83D\uDD39', label:'1 Tube' },
      { val:'2', icon:'\uD83D\uDD38', label:'2 Tubes' },
      { val:'4', icon:'\u2694\uFE0F', label:'4 Tubes' },
    ], String(P.torpedoTubes), o);
  },
  onApply: function() { buildSub(); sout(P.torpedoTubes ? P.torpedoTubes + ' torpedo tube(s) armed!' : 'No torpedo tubes.'); document.getElementById('liveStatus').textContent = P.torpedoTubes + ' tubes!'; }
},
{
  title: 'Antenna',
  tag: 'STEP 13 \u2014 COMMUNICATION',
  intro: 'The <strong>antenna</strong> extends from the conning tower for communication when surfaced or at periscope depth.',
  boxes: [
    { t:'box-c', tx:'Submarines communicate via VLF radio when surfaced. The antenna mast is retractable.' },
    { t:'box-t', tx:'The antenna adds a nice vertical detail to the conning tower.' },
  ],
  tasks: ['Toggle antenna on or off'],
  html: function() {
    return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><span style="font-size:.82rem;color:var(--muted)">Antenna:</span><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)"><input type="checkbox" ' + (P.antenna ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:var(--acc)" data-param="P.antenna" data-parse="checked" data-rebuild="buildSub">Deploy antenna mast</label></div>';
  },
  onApply: function() { buildSub(); sout(P.antenna ? 'Antenna deployed!' : 'No antenna, running dark.'); document.getElementById('liveStatus').textContent = P.antenna ? 'Antenna up!' : 'No antenna'; }
},
{
  title: 'Details',
  tag: 'STEP 14 \u2014 FINISHING TOUCHES',
  intro: 'Add the final details: <strong>light colour</strong> for bow lights, <strong>window tint</strong> for darker portholes, and a <strong>stripe band</strong>.',
  boxes: [
    { t:'box-t', tx:'Lights appear at the bow. Window tint darkens the glass. A stripe band wraps around the hull.' },
  ],
  tasks: ['Set light colour', 'Toggle window tint', 'Toggle stripe'],
  html: function() {
    var o = "(function(c,el){P.lightCol=c;el.closest('.swatch-row').querySelectorAll('.swatch').forEach(function(s){s.classList.remove('sel')});if(el)el.classList.add('sel');buildSub();})";
    return '<div style="display:flex;align-items:center;gap:12px;padding:8px 0"><span style="font-size:.82rem;color:var(--muted)">Window Tint:</span><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)"><input type="checkbox" ' + (P.windowTint ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:var(--acc)" data-param="P.windowTint" data-parse="checked" data-rebuild="buildSub">Dark tinted glass</label></div><div style="display:flex;align-items:center;gap:12px;padding:8px 0"><span style="font-size:.82rem;color:var(--muted)">Stripe Band:</span><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)"><input type="checkbox" ' + (P.stripeOn ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:var(--acc)" data-param="P.stripeOn" data-parse="checked" data-rebuild="buildSub">Show stripe band</label></div><div style="margin-top:6px"><div style="font-family:\'JetBrains Mono\',monospace;font-size:.56rem;color:var(--muted);margin-bottom:4px">LIGHT COLOUR</div>' + swatchRow('lc', ['#ffdd44','#ffffff','#ff4444','#00ffff','#44ff44','#ff88ff'], P.lightCol, o) + '</div>';
  },
  onApply: function() { buildSub(); sout('Details applied!'); document.getElementById('liveStatus').textContent = 'Details set!'; }
},
{
  title: 'Stats & Preview',
  tag: 'STEP 15 \u2014 EVALUATION',
  intro: 'Check your submarine\'s <strong>performance stats</strong>. Depth rating, stealth, firepower, and range are calculated from your design choices.',
  boxes: [
    { t:'box-c', tx:'Your stats are computed from hull shape, size, equipment, and details. Teardrop hulls improve stealth. More torpedo tubes boost firepower.' },
    { t:'box-t', tx:'Use the sliders and toggles to fine-tune your stats before the final dive.' },
  ],
  tasks: ['Review your stats', 'Make any final adjustments'],
  html: function() { return ''; },
  onApply: function() { buildSub(); sout('Stats reviewed. Ready to dive!'); document.getElementById('liveStatus').textContent = 'Stats reviewed!'; }
},
{
  title: 'Dive!',
  tag: 'STEP 16 \u2014 DIVE!',
  intro: 'All systems are go. Your submarine is fully designed. Hit the dive button to submerge.',
  boxes: [
    { t:'box-r', tx: '3... 2... 1... Dive! The ballast tanks flood, the sub descends, and bubbles rise from the propeller.' },
    { t:'box-c', tx: 'A complete submarine needs: hull, conning tower, propulsion, fins, and details. You\'ve built all of them.' },
    { t:'box-t', tx: 'Hit the header buttons to download your sub as .obj or .glb, or try a Quick Build.' },
  ],
  tasks: ['Press Dive and watch it go!'],
  html: function() {
    return '<div style="text-align:center;padding:8px 0"><div style="font-size:2.4rem;margin-bottom:7px">\uD83E\uDD3F</div><div style="font-family:\'Bebas Neue\',sans-serif;font-size:1.5rem;color:var(--acc-lt);letter-spacing:.1em;margin-bottom:6px">' + (P.subName || 'YOUR SUBMARINE') + '</div><div style="font-size:.76rem;color:var(--muted);margin-bottom:14px;line-height:1.7">All systems nominal.<br>Ready for deep dive.</div></div><button class="run-btn" style="font-size:1rem;padding:12px" data-action="applyStep" data-arg="' + currentStep + '">\uD83E\uDD3F DIVE, DIVE, DIVE!</button>';
  },
  onApply: function() { dive(); }
},
];
function dive() {
  P.diving = true;
  if(window.builderTrack)builderTrack('activate');
  P.diveY = 0;
  buildSub();
  sout((P.subName || 'SUBMARINE') + ' is diving!');
  document.getElementById('liveStatus').textContent = 'DIVE!';
  document.getElementById('sceneHint').textContent = 'Drag to follow the sub';
  stepDone[STEPS.length - 1] = true;
  updateProgress();
  renderStep();
  setInterval(function() {
    if (!P.diving) return;
    if (subGroup) {
      var propX = -P.hullLen / 2 - 0.5;
      var propY = 0.4 + P.diveY;
      for (var i = 0; i < 3; i++) {
        var bGeo = new THREE.SphereGeometry(0.04 + Math.random() * 0.06, 6, 6);
        var bMat = new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.6 });
        var bubble = new THREE.Mesh(bGeo, bMat);
        bubble.position.set(propX + Math.random() * 0.3 - 0.15, propY + Math.random() * 0.2, Math.random() * 0.4 - 0.2);
        scene.add(bubble);
        bubbleParticles.push({ mesh: bubble, speed: 0.02 + Math.random() * 0.03, dead: false });
      }
    }
  }, 200);
}

function go(i) {
  if (i < 0 || i >= STEPS.length) return;
  currentStep = i;
  renderStep();
  updateProgress();
  var items = document.querySelectorAll('.si');
  if (items[i]) items[i].scrollIntoView({ block: 'nearest' });
  document.getElementById('navPrev').disabled = (i === 0);
  document.getElementById('navNext').disabled = (i === STEPS.length - 1);
  toast(STEPS[i].title);
}

function renderStep() {
  var s = STEPS[currentStep];
  var body = document.getElementById('stepBody');
  var html = '<div class="step-tag">' + s.tag + '</div><div class="step-title">' + s.title + '</div><div class="step-intro">' + s.intro + '</div>';
  (s.boxes || []).forEach(function(b) { html += '<div class="box ' + b.t + '">' + b.tx + '</div>'; });
  html += s.html ? s.html() : '';
  if (s.tasks) {
    html += '<div class="task-list">' + s.tasks.map(function(t) {
      var done = stepDone[currentStep];
      return '<div class="task-item' + (done ? ' done' : '') + '"><div class="task-dot"></div>' + t + '</div>';
    }).join('') + '</div>';
  }
  if (!s.html || !s.html().includes('run-btn')) {
    html += '<button class="run-btn" data-action="applyStep" data-arg="' + currentStep + '">Apply to Submarine</button>';
  }
  body.innerHTML = html;
  document.querySelectorAll('.si').forEach(function(el, i) { el.classList.toggle('active', i === currentStep); });
}

function applyStep(i) {
  STEPS[i].onApply();
  stepDone[i] = true;
  renderStep();
  updateProgress();
}

function updateProgress() {
  var done = stepDone.filter(Boolean).length;
  var pct = Math.max(3, Math.round((done / STEPS.length) * 100));
  document.getElementById('progFill').style.width = pct + '%';
  document.getElementById('progCt').textContent = done + ' / 16 steps';
  document.querySelectorAll('.si').forEach(function(el, i) {
    el.classList.toggle('done', stepDone[i]);
    el.classList.toggle('active', i === currentStep);
    var sn = el.querySelector('.sn');
    if (sn) sn.textContent = stepDone[i] ? '\u2713' : (i + 1);
  });
}

function quickBuild() {
  P.subName = 'ABYSS-7'; P.hullStyle = 'teardrop'; P.hullLen = 10; P.hullRad = 1.1;
  P.primaryCol = '#1a3a5a'; P.accentCol = '#0ea5e9'; P.conningTower = true; P.towerH = 0.7; P.towerW = 0.5;
  P.periscope = true; P.propellerBlades = 6; P.propellerR = 0.5; P.finCount = 4; P.finSize = 0.6;
  P.portholeCount = 4; P.portholeR = 0.15; P.sonarDome = true; P.torpedoTubes = 2; P.antenna = true;
  P.lightCol = '#ffdd44'; P.windowTint = false; P.stripeOn = true; P.stripeCol = '#0ea5e9';
  P.depth = 0; P.diving = false; P.diveY = 0;
  buildSub();
  sout('Quick build: ABYSS-7 loaded. Press Dive at Step 16!');
  document.getElementById('liveStatus').textContent = 'Quick build active!';
  toast('Quick build: ABYSS-7 loaded!');
}

window._builderGetState = function() { return { params: JSON.parse(JSON.stringify(P)), step: currentStep }; };
window._builderApplyState = function(s) {
  if (s.params) Object.assign(P, s.params);
  if (typeof s.step === 'number') currentStep = s.step;
  P.diving = false; P.diveY = 0;
  buildSub(); renderStep(); updateProgress(); syncRightBar(); updateStats();
  if (window.builderScheduleAutoSave) builderScheduleAutoSave();
};

function toast(m) {
  var t = document.getElementById('subToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'subToast';
    t.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);background:rgba(4,14,26,.92);border:1px solid rgba(14,165,233,.35);padding:8px 22px;font-family:Bebas Neue,sans-serif;font-size:.9rem;letter-spacing:.06em;color:var(--acc-lt);border-radius:8px;pointer-events:none;opacity:0;transition:opacity .3s;z-index:200;white-space:nowrap';
    document.body.appendChild(t);
  }
  t.textContent = m;
  t.style.opacity = '1';
  clearTimeout(t._h);
  t._h = setTimeout(function() { t.style.opacity = '0'; }, 1800);
}

function computeStats() {
  var depth = 5, stealth = 5, firepower = 5, range = 5;
  if (P.hullStyle === 'teardrop') { stealth += 2; range += 1; }
  if (P.hullStyle === 'flat') { depth += 2; }
  if (P.hullLen > 10) { range += 3; firepower += 1; }
  if (P.hullLen < 6) { stealth += 2; }
  if (P.torpedoTubes >= 4) { firepower += 3; }
  else if (P.torpedoTubes >= 2) { firepower += 1; }
  if (P.sonarDome) { stealth += 2; }
  if (P.portholeCount > 4) { stealth -= 1; }
  if (P.conningTower) { stealth -= 1; depth += 1; }
  if (P.propellerBlades >= 6) { range += 1; }
  return { depth: Math.max(1,Math.min(10,depth)), stealth: Math.max(1,Math.min(10,stealth)), firepower: Math.max(1,Math.min(10,firepower)), range: Math.max(1,Math.min(10,range)) };
}

function updateStats() {
  var s = computeStats();
  var el = document.getElementById('subStats');
  if (!el) return;
  var bar = function(v, c) { return '<div class="stat-track"><div class="stat-fill" style="width:' + (v * 10) + '%;background:' + c + '"></div></div>'; };
  el.innerHTML = '<div class="stat-title">Submarine Stats</div>' +
    '<div class="stat-row"><span class="stat-lbl">Depth</span>' + bar(s.depth, '#0ea5e9') + '<span class="stat-val">' + s.depth + '</span></div>' +
    '<div class="stat-row"><span class="stat-lbl">Stealth</span>' + bar(s.stealth, '#4ade80') + '<span class="stat-val">' + s.stealth + '</span></div>' +
    '<div class="stat-row"><span class="stat-lbl">Firepower</span>' + bar(s.firepower, '#e53e3e') + '<span class="stat-val">' + s.firepower + '</span></div>' +
    '<div class="stat-row"><span class="stat-lbl">Range</span>' + bar(s.range, '#f5c842') + '<span class="stat-val">' + s.range + '</span></div>';
}

function randomSub() {
  var rnd = function(mn, mx, s) { var v = mn + Math.random() * (mx - mn); return s ? Math.round(v / s) * s : Math.round(v * 100) / 100; };
  var hulls = ['cylinder', 'teardrop', 'flat'];
  Object.assign(P, {
    subName: 'SUB-' + Math.round(100 + Math.random() * 900),
    hullStyle: hulls[Math.floor(Math.random() * hulls.length)],
    hullLen: rnd(5, 13, 0.5), hullRad: rnd(0.7, 1.8, 0.1),
    primaryCol: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
    accentCol: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
    conningTower: Math.random() > 0.2,
    towerH: rnd(0.4, 1.2, 0.1), towerW: rnd(0.3, 0.8, 0.05),
    periscope: Math.random() > 0.3,
    propellerBlades: Math.round(3 + Math.random() * 3),
    propellerR: rnd(0.3, 0.8, 0.05),
    finCount: Math.round(2 + Math.random() * 2),
    finSize: rnd(0.3, 0.9, 0.05),
    portholeCount: Math.round(Math.random() * 10),
    portholeR: rnd(0.08, 0.25, 0.01),
    sonarDome: Math.random() > 0.3,
    torpedoTubes: Math.round(Math.random() * 4),
    antenna: Math.random() > 0.3,
    lightCol: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
    windowTint: Math.random() > 0.5,
    stripeOn: Math.random() > 0.5,
    stripeCol: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
    depth: 0, diving: false, diveY: 0,
  });
  buildSub(); updateStats(); syncRightBar(); toast('Random submarine generated!');
  if(window.builderTrack)builderTrack('random_build');
}

function openCardModal() {
  var modal = document.getElementById('modalOverlay');
  var content = document.getElementById('modalContent');
  if (!modal || !content) return;
  var s = computeStats();
  content.innerHTML = '<h2 style="font-family:Bebas Neue,sans-serif;color:var(--acc-lt);margin-bottom:12px;font-size:1.3rem;letter-spacing:.06em">Profile Card</h2><div style="background:linear-gradient(135deg,#0c1a30,#040e1a);border:1px solid rgba(14,165,233,.3);border-radius:10px;padding:16px;text-align:center"><div style="font-family:\'Bebas Neue\',sans-serif;font-size:1.8rem;color:var(--acc-lt);letter-spacing:.08em;margin-bottom:4px">' + (P.subName || 'NAUTILUS') + '</div><div style="font-family:\'JetBrains Mono\',monospace;font-size:.6rem;color:var(--muted);margin-bottom:12px;letter-spacing:.1em">' + P.hullStyle.toUpperCase() + ' HULL &middot; ' + P.hullLen + 'm &middot; ' + P.finCount + ' FINS</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left"><div><div style="font-family:\'JetBrains Mono\',monospace;font-size:.55rem;color:var(--muted);margin-bottom:2px">DEPTH</div><div style="display:flex;align-items:center;gap:4px"><div style="flex:1;height:4px;background:rgba(255,255,255,.1);border-radius:2px"><div style="width:' + (s.depth*10) + '%;height:100%;background:#0ea5e9;border-radius:2px"></div></div><span style="font-family:\'JetBrains Mono\',monospace;font-size:.6rem;color:var(--acc-lt)">' + s.depth + '</span></div></div><div><div style="font-family:\'JetBrains Mono\',monospace;font-size:.55rem;color:var(--muted);margin-bottom:2px">STEALTH</div><div style="display:flex;align-items:center;gap:4px"><div style="flex:1;height:4px;background:rgba(255,255,255,.1);border-radius:2px"><div style="width:' + (s.stealth*10) + '%;height:100%;background:#4ade80;border-radius:2px"></div></div><span style="font-family:\'JetBrains Mono\',monospace;font-size:.6rem;color:var(--acc-lt)">' + s.stealth + '</span></div></div><div><div style="font-family:\'JetBrains Mono\',monospace;font-size:.55rem;color:var(--muted);margin-bottom:2px">FIREPOWER</div><div style="display:flex;align-items:center;gap:4px"><div style="flex:1;height:4px;background:rgba(255,255,255,.1);border-radius:2px"><div style="width:' + (s.firepower*10) + '%;height:100%;background:#e53e3e;border-radius:2px"></div></div><span style="font-family:\'JetBrains Mono\',monospace;font-size:.6rem;color:var(--acc-lt)">' + s.firepower + '</span></div></div><div><div style="font-family:\'JetBrains Mono\',monospace;font-size:.55rem;color:var(--muted);margin-bottom:2px">RANGE</div><div style="display:flex;align-items:center;gap:4px"><div style="flex:1;height:4px;background:rgba(255,255,255,.1);border-radius:2px"><div style="width:' + (s.range*10) + '%;height:100%;background:#f5c842;border-radius:2px"></div></div><span style="font-family:\'JetBrains Mono\',monospace;font-size:.6rem;color:var(--acc-lt)">' + s.range + '</span></div></div></div></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button data-on="closeModal" data-on-plain style="padding:7px 16px;background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:6px;cursor:pointer;font-size:.8rem">Close</button></div>';
  modal.classList.add('open');
}

function getSaves() { try { return JSON.parse(localStorage.getItem('subSaves') || '{}'); } catch(e) { return {}; } }
function setSaves(s) { localStorage.setItem('subSaves', JSON.stringify(s)); }

function openSaveModal() {
  var modal = document.getElementById('modalOverlay');
  var content = document.getElementById('modalContent');
  if (!modal || !content) return;
  content.innerHTML = '<h2 style="font-family:Bebas Neue,sans-serif;color:var(--acc-lt);margin-bottom:12px">Save Submarine</h2><input type="text" id="subSaveName" placeholder="Name your sub..." style="width:100%;padding:8px 12px;background:var(--bg3);border:1px solid rgba(14,165,233,.3);border-radius:7px;color:var(--acc-lt);font-family:Bebas Neue,sans-serif;font-size:1rem;letter-spacing:.06em;outline:none;margin-bottom:12px"><div style="display:flex;gap:8px;justify-content:flex-end"><button data-on="closeModal" data-on-plain style="padding:7px 16px;background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:6px;cursor:pointer;font-size:.8rem">Cancel</button><button data-action="doSubSave" style="padding:7px 16px;background:var(--acc);color:#fff;border:none;border-radius:6px;cursor:pointer;font-family:Bebas Neue,sans-serif;font-size:.85rem;letter-spacing:.06em">Save</button></div>';
  modal.classList.add('open');
  setTimeout(function() { var inp = document.getElementById('subSaveName'); if (inp) inp.focus(); }, 100);
}

function openLoadModal() {
  var modal = document.getElementById('modalOverlay');
  var content = document.getElementById('modalContent');
  if (!modal || !content) return;
  var sv = getSaves(), ks = Object.keys(sv);
  var h = '';
  if (!ks.length) h = '<p style="color:var(--muted);font-size:.8rem;padding:8px 0">No saved submarines yet.</p>';
  else h = '<div style="max-height:180px;overflow-y:auto;margin-bottom:12px">' + ks.map(function(k) {
    var d = new Date(sv[k].date).toLocaleDateString();
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 8px;border-bottom:1px solid var(--border);cursor:pointer;transition:background .2s" data-hover="background:rgba(14,165,233,.05)" data-hover-out="background:transparent" data-action="doSubLoad" data-arg="' + k.replace(/'/g, '&#39;') + '"><div><div style="font-size:.82rem;color:var(--text)">' + k + '</div><div style="font-family:JetBrains Mono,monospace;font-size:.55rem;color:var(--muted)">' + d + '</div></div><button data-action="doSubDel" data-arg="' + k.replace(/'/g, '&#39;') + '" data-stop style="background:none;border:none;color:#f87171;cursor:pointer;font-size:.9rem;padding:2px 5px">x</button></div>';
  }).join('') + '</div>';
  content.innerHTML = '<h2 style="font-family:Bebas Neue,sans-serif;color:var(--acc-lt);margin-bottom:12px">Load Submarine</h2>' + h + '<div style="display:flex;justify-content:flex-end"><button data-on="closeModal" data-on-plain style="padding:7px 16px;background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:6px;cursor:pointer;font-size:.8rem">Close</button></div>';
  modal.classList.add('open');
}

function closeModal() {
  var modal = document.getElementById('modalOverlay');
  if (modal) modal.classList.remove('open');
}

function doSubSave() {
  var inp = document.getElementById('subSaveName');
  if (!inp) return;
  var n = inp.value.trim();
  if (!n) return;
  var sv = getSaves();
  sv[n] = { params: JSON.parse(JSON.stringify(P)), step: currentStep, date: Date.now() };
  setSaves(sv);
  closeModal();
  if(window.builderTrack)builderTrack('save');
  toast('Submarine saved!');
}

function doSubLoad(n) {
  var sv = getSaves();
  if (!sv[n]) return;
  Object.assign(P, sv[n].params);
  currentStep = sv[n].step || 0;
  P.diving = false; P.diveY = 0;
  closeModal();
  buildSub();
  renderStep();
  updateProgress();
  syncRightBar();
  toast('Loaded: ' + n);
}

function doSubDel(n) {
  var sv = getSaves();
  delete sv[n];
  setSaves(sv);
  openLoadModal();
}

document.addEventListener('keydown', function(e) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); if (currentStep < STEPS.length - 1) go(currentStep + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); if (currentStep > 0) go(currentStep - 1); }
  if (e.key === 'Escape') closeModal();
});

function init() {
  var listEl = document.getElementById('stepList');
  STEPS.forEach(function(s, i) {
    var item = document.createElement('div');
    item.className = 'si' + (i === 0 ? ' active' : '');
    item.innerHTML = '<div class="sn">' + (i + 1) + '</div><div class="sl">' + s.title + '</div>';
    item.onclick = function() { go(i); };
    listEl.appendChild(item);
  });
  document.getElementById('navPrev').disabled = true;
  document.getElementById('navNext').disabled = false;
  buildSub();
  renderStep();
  updateStats();
  updateSpecCard();
  syncRightBar();
  var modal = document.getElementById('modalOverlay');
  if (modal) modal.addEventListener('click', function(e) { if (e.target === e.currentTarget) closeModal(); });
}

init();

/* -------------------------------
   TEMPLATES + EXPORT
   Both are shared modules. This block only says where the model lives, so
   the dialog always reads the model that is actually on screen.
------------------------------- */
const SUB_TEMPLATES = [
  { id: 'abyss7', emoji: '🌊', name: 'Abyss-7', note: 'Teardrop hull and four fins  -  the quick-build.',
    data: { subName: 'ABYSS-7', hullStyle: 'teardrop', hullLen: 10, hullRad: 1.1, primaryCol: '#1a3a5a', accentCol: '#0ea5e9', finCount: 4, portholeCount: 4, propellerBlades: 6 } },
  { id: 'nautilus', emoji: '🐙', name: 'Nautilus', note: 'Classic cylinder with six portholes.',
    data: { subName: 'Nautilus', hullStyle: 'cylinder', hullLen: 8, hullRad: 1.2, primaryCol: '#1a3a5a', accentCol: '#0ea5e9', finCount: 4, portholeCount: 6, propellerBlades: 4 } },
  { id: 'stingray', emoji: '🦈', name: 'Stingray', note: 'Wide, flat hull and big fins.',
    data: { subName: 'Stingray', hullStyle: 'cylinder', hullLen: 9, hullRad: 1.4, primaryCol: '#0f172a', accentCol: '#06b6d4', finCount: 2, finSize: 0.8, propellerBlades: 5 } },
  { id: 'triton', emoji: '🔱', name: 'Triton', note: 'Long hull, no sonar dome  -  stealthy.',
    data: { subName: 'Triton', hullStyle: 'teardrop', hullLen: 11, hullRad: 1.0, primaryCol: '#334155', accentCol: '#eab308', finCount: 4, sonarDome: false, periscope: true } },
  { id: 'kraken', emoji: '🦑', name: 'Kraken', note: 'Dark hull, red accents and many torpedoes.',
    data: { subName: 'Kraken', hullStyle: 'cylinder', hullLen: 9, hullRad: 1.3, primaryCol: '#1e1a40', accentCol: '#ef4444', finCount: 4, torpedoTubes: 4, stripeOn: true, stripeCol: '#ef4444' } },
  { id: 'coral', emoji: '🪸', name: 'Coral', note: 'Bright teal and extra portholes  -  research sub.',
    data: { subName: 'Coral', hullStyle: 'cylinder', hullLen: 8, hullRad: 1.1, primaryCol: '#0e7490', accentCol: '#fbbf24', finCount: 4, portholeCount: 8, conningTower: true } }
];

function loadSubTemplate(t) {
  Object.assign(P, t.data);
  if (typeof buildSub === 'function') buildSub(); if (typeof updateStats === 'function') updateStats();
  if (typeof sout === 'function') sout('Template loaded: ' + t.data.subName);
  if (typeof toast === 'function') toast('Template: ' + t.data.subName);
  if (window.builderTrack) builderTrack('quick_build');
}

if (window.BuilderTemplates) {
  BuilderTemplates.install({
    mount: '.hdr-right',
    templates: SUB_TEMPLATES.map(function (t) { return { id: t.id, emoji: t.emoji, name: t.name, note: t.note, apply: function () { loadSubTemplate(t); } }; }),
    random: randomSub,
    onApply: function () { if (typeof go === 'function') go(0); else if (typeof renderStep === 'function') renderStep(); }
  });
}
window._builderSetState = window._builderSetState || window._builderApplyState;
if (window.JVExporter) {
  JVExporter.installUI({
    tool: 'Submarine Builder',
    units: 'm',
    accent: '#0ea5e9',
    getGroup: function () { return subGroup; },
    getName: function () { return P.subName || 'submarine'; },
    say: sout,

    track: function () { if (window.builderTrack) window.builderTrack.apply(null, arguments); }
  });
}
function goPrev(){go(currentStep-1)}
function goNext(){go(currentStep+1)}

  try { window.randomSub = randomSub; } catch (e) { /* not a local handler */ }
  try { window.downloadSubPNG = downloadSubPNG; } catch (e) { /* not a local handler */ }
  try { window.openCardModal = openCardModal; } catch (e) { /* not a local handler */ }
  try { window.openSaveModal = openSaveModal; } catch (e) { /* not a local handler */ }
  try { window.openLoadModal = openLoadModal; } catch (e) { /* not a local handler */ }
  try { window.downloadSub = downloadSub; } catch (e) { /* not a local handler */ }
  try { window.quickBuild = quickBuild; } catch (e) { /* not a local handler */ }
  try { window.goPrev = goPrev; } catch (e) { /* not a local handler */ }
  try { window.goNext = goNext; } catch (e) { /* not a local handler */ }
  try { window.applyPreset = applyPreset; } catch (e) { /* not a local handler */ }
  try { window.dive = dive; } catch (e) { /* not a local handler */ }
  try { window.closeModal = closeModal; } catch (e) { /* not a local handler */ }
  try { window.selectOpt = selectOpt; } catch (e) { /* not a local handler */ }
  try { window.selectSwatch = selectSwatch; } catch (e) { /* not a local handler */ }
  try { window.applyStep = applyStep; } catch (e) { /* not a local handler */ }
  try { window.doSubSave = doSubSave; } catch (e) { /* not a local handler */ }
  try { window.doSubLoad = doSubLoad; } catch (e) { /* not a local handler */ }
  try { window.doSubDel = doSubDel; } catch (e) { /* not a local handler */ }
  } finally {
    window.addEventListener = winAdd;
    document.addEventListener = docAdd;
    window.requestAnimationFrame = origRaf;
  }

  return function unmount() {
    try { ac.abort(); } catch (e) {}
    rafs.forEach(function (id) { try { cancelAnimationFrame(id); } catch (e) {} });
    window._builderGetState = null;
    window._builderApplyState = null;
    window._builderSetState = null;
    try { delete window.randomSub; } catch (e) {}
    try { delete window.downloadSubPNG; } catch (e) {}
    try { delete window.openCardModal; } catch (e) {}
    try { delete window.openSaveModal; } catch (e) {}
    try { delete window.openLoadModal; } catch (e) {}
    try { delete window.downloadSub; } catch (e) {}
    try { delete window.quickBuild; } catch (e) {}
    try { delete window.goPrev; } catch (e) {}
    try { delete window.goNext; } catch (e) {}
    try { delete window.applyPreset; } catch (e) {}
    try { delete window.dive; } catch (e) {}
    try { delete window.closeModal; } catch (e) {}
    try { delete window.selectOpt; } catch (e) {}
    try { delete window.selectSwatch; } catch (e) {}
    try { delete window.applyStep; } catch (e) {}
    try { delete window.doSubSave; } catch (e) {}
    try { delete window.doSubLoad; } catch (e) {}
    try { delete window.doSubDel; } catch (e) {}
    try { delete window.P; } catch (e) {}
    stage.remove();
    sheet.remove();
  };
}
