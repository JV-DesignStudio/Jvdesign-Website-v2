/* assets/js/builders/robot.js (A1619)
 * Robot preset module for the 3D Builder shell (workshops/3d-builder.html).
 * Extracted from workshops/robot-builder.html: mount(container) injects the
 * builder markup + CSS, runs the original builder core in a guarded scope
 * (window/document listeners and animation frames are tracked so unmount() can
 * tear it down), and exposes only the data-on/data-action handlers the shared
 * delegation needs. No other builder internals leak (module scope).
 */
export const ID = 'robot';
export const LABEL = 'Robot';
export const STYLES = ['../style-workshop-robot-builder.css?v=17'];
const HTML = "<div id=\"app\">\n\n  <!-- HEADER -->\n  <header class=\"hdr\">\n    <h1 class=\"logo\">⭐ Robot Builder</h1>\n<div class=\"callout tip\" style=\"border-left:3px solid #22c55e;background:rgba(34,197,94,.07);\"><div class=\"callout-icon\">📦</div><div><strong>Workshop reference pack:</strong> download an offline copy of every step in this workshop: <a href=\"/downloads/robot-builder-reference.zip\" download style=\"color:#16a34a;font-weight:800;text-decoration:underline;\">⬇ robot-builder-reference.zip</a>. Every code block also has a <strong>Copy</strong> button.</div></div>\n\n    <div class=\"hdr-right\">\n      <a href=\"../pages/workshop.html\" class=\"back-link\">? Workshop</a><a href=\"../pages/3d-builders.html\" class=\"back-link\" style=\"margin-left:8px\">🏗️ All Builders</a>\n      <button class=\"quick-btn\" data-on=\"randomRobot\" data-on-plain style=\"background:linear-gradient(135deg,#7c3aed,#4c1d95);box-shadow:0 3px 0 #3b0764\">🎲 Random</button>\n      <button class=\"quick-btn\" data-on=\"downloadPNG\" data-on-plain style=\"background:linear-gradient(135deg,#0e7490,#164e63);box-shadow:0 3px 0 #083344\">🖼️ PNG</button>\n      <button class=\"quick-btn\" data-on=\"showProfileCard\" data-on-plain style=\"background:linear-gradient(135deg,#7c3aed,#1e1b4b);box-shadow:0 3px 0 #312e81\">💳 Card</button>\n      <button class=\"quick-btn\" data-on=\"downloadRobot\" data-on-plain style=\"background:linear-gradient(135deg,#2d6a4f,#1a4035);color:#fff;box-shadow:0 3px 0 #0d2e24\">⬇ OBJ</button>\n      <button class=\"quick-btn\" data-on=\"openSaveModal\" data-on-plain style=\"background:linear-gradient(135deg,#b45309,#78350f);box-shadow:0 3px 0 #451a03\">💾 Save</button>\n      <button class=\"quick-btn\" data-on=\"openLoadModal\" data-on-plain style=\"background:linear-gradient(135deg,#92400e,#713f12);box-shadow:0 3px 0 #422006\">📂 Load</button>\n      <button class=\"quick-btn\" data-on=\"quickBuild\" data-on-plain>⚡ Quick Build</button>\n    </div>\n  </header>\n  <!-- ── Ember Tip Bar ── -->\n  <div class=\"ember-builder-bar\" id=\"emberBar\" style=\"--ca-rgb:56,189,248\">\n    <svg viewBox=\"0 0 80 90\" width=\"26\" height=\"29\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n      <path d=\"M20 52 Q10 80 15 88 H65 Q70 80 60 52 Q50 60 40 60 Q30 60 20 52Z\" fill=\"#12102a\"/>\n      <ellipse cx=\"40\" cy=\"36\" rx=\"16\" ry=\"17\" fill=\"#8B5CF6\"/>\n      <polygon points=\"24,22 19,8 30,18\" fill=\"#7C3AED\"/>\n      <polygon points=\"56,22 61,8 50,18\" fill=\"#7C3AED\"/>\n      <ellipse cx=\"40\" cy=\"40\" rx=\"10\" ry=\"8\" fill=\"#DDD6FE\"/>\n      <ellipse cx=\"35\" cy=\"34\" rx=\"3.5\" ry=\"4\" fill=\"#1e1a40\"/>\n      <ellipse cx=\"45\" cy=\"34\" rx=\"3.5\" ry=\"4\" fill=\"#1e1a40\"/>\n      <circle cx=\"36\" cy=\"33\" r=\"1.2\" fill=\"#fff\"/>\n      <circle cx=\"46\" cy=\"33\" r=\"1.2\" fill=\"#fff\"/>\n      <ellipse cx=\"40\" cy=\"39\" rx=\"2\" ry=\"1.4\" fill=\"#7C3AED\"/>\n    </svg>\n    <span><strong style=\"color:#38bdf8\">Ember says:</strong> Robots look best with <strong>contrasting arm and leg colours</strong>. Hit <strong>🎲 Random</strong> for a randomised build you can tweak!</span>\n    <button class=\"ember-bar-dismiss\" aria-label=\"Dismiss tip\" data-session-set=\"ember-bar-robot-builder:1\" data-remove-id=\"emberBar\">✕</button>\n  </div>\n\n  <!-- ── /Ember Tip Bar ── -->\n\n  <!-- SIDEBAR -->\n  <div id=\"sidebar\">\n    <div class=\"prog-section\">\n      <div class=\"prog-lbl\">Build Progress</div>\n      <div class=\"prog-track\"><div class=\"prog-fill\" id=\"progFill\" style=\"width:3%\"></div></div>\n      <div class=\"prog-ct\" id=\"progCt\">0 / 16 steps</div>\n    </div>\n    <div class=\"slist\" id=\"stepList\"></div>\n    <div class=\"cpan\" id=\"stepBody\"></div>\n    <div class=\"snav\">\n      <button class=\"btn-p\" id=\"navPrev\" data-on=\"goPrev\" data-on-plain disabled aria-label=\"Previous step\">← Back</button>\n      <button class=\"btn-n\" id=\"navNext\" data-on=\"goNext\" data-on-plain aria-label=\"Next step\">>→</button></button>\n    </div>\n  </div>\n\n  <!-- VIEWPORT -->\n  <div id=\"viewport\">\n    <div class=\"scene-top\">\n      <span class=\"scene-top-l\">🤖, Live 3D Preview</span>\n      <div class=\"scene-top-r\">\n        <div class=\"live-wrap\"><span class=\"live-dot\"></span><span id=\"liveStatus\" aria-live=\"polite\">Apply Step 1 to begin</span></div>\n      </div>\n    </div>\n    <div class=\"scene-wrap\">\n      <canvas id=\"robotCanvas\" role=\"application\" aria-label=\"3D robot preview viewport\"></canvas>\n      <div class=\"vhint\" id=\"sceneHint\">Drag to orbit · Scroll to zoom</div>\n      <div class=\"dims\" id=\"dimsOverlay\">\n        <div style=\"font-family:'Bebas Neue',sans-serif;font-size:.95rem;letter-spacing:.06em;color:#fff;margin-bottom:2px\" id=\"sName\">UNNAMED</div>\n        <div>Head&nbsp;&nbsp;&nbsp;<span id=\"sHead\">-</span></div>\n        <div>Body&nbsp;&nbsp;&nbsp;<span id=\"sBody\">-</span></div>\n        <div>Arms&nbsp;&nbsp;&nbsp;<span id=\"sArms\">-</span></div>\n        <div>Legs&nbsp;&nbsp;&nbsp;<span id=\"sLegs\">-</span></div>\n        <div>Weapon&nbsp;<span id=\"sWeapon\">-</span></div>\n        <div style=\"margin-top:6px;border-top:1px solid rgba(56,189,248,.15);padding-top:5px\">\n          <div class=\"stat-row\" id=\"statSpeed\"><div class=\"stat-lbl\">Speed</div><div class=\"stat-track\"><div class=\"stat-fill\"></div></div><div class=\"stat-val\">-</div></div>\n          <div class=\"stat-row\" id=\"statPower\"><div class=\"stat-lbl\">Power</div><div class=\"stat-track\"><div class=\"stat-fill\"></div></div><div class=\"stat-val\">-</div></div>\n          <div class=\"stat-row\" id=\"statArmour\"><div class=\"stat-lbl\">Armour</div><div class=\"stat-track\"><div class=\"stat-fill\"></div></div><div class=\"stat-val\">-</div></div>\n          <div class=\"stat-row\" id=\"statTech\"><div class=\"stat-lbl\">Tech</div><div class=\"stat-track\"><div class=\"stat-fill\"></div></div><div class=\"stat-val\">-</div></div>\n        </div>\n      </div>\n    </div>\n    <div class=\"obar\" id=\"obar\" aria-live=\"polite\">🤖, Choose a head shape to start building</div>\n  </div>\n\n  <!-- RIGHT BAR, live quick controls -->\n  <div id=\"rightbar\" aria-label=\"Quick controls\">\n\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">🎨 Colours</div>\n      <div class=\"rb-row\">\n        <label for=\"rb-prim\">Chassis</label>\n        <input type=\"color\" id=\"rb-prim\" value=\"#9ca3af\" data-bind=\"R.primaryCol\" data-bind-type=\"value\" data-then=\"buildRobot\">\n      </div>\n      <div class=\"rb-row\">\n        <label for=\"rb-sec\">Accent</label>\n        <input type=\"color\" id=\"rb-sec\" value=\"#374151\" data-bind=\"R.secondaryCol\" data-bind-type=\"value\" data-then=\"buildRobot\">\n      </div>\n      <div class=\"rb-row\">\n        <label for=\"rb-eye\">Eye Glow</label>\n        <input type=\"color\" id=\"rb-eye\" value=\"#38bdf8\" data-bind=\"R.eyeCol\" data-bind-type=\"value\" data-then=\"buildRobot\">\n      </div>\n      <div class=\"rb-row\">\n        <label for=\"rb-stripe-col\">Stripe</label>\n        <input type=\"color\" id=\"rb-stripe-col\" value=\"#f5c842\" data-bind=\"R.stripeCol\" data-bind-type=\"value\" data-then=\"buildRobot\">\n      </div>\n    </div>\n\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">🤖, Body</div>\n      <div class=\"rb-row\">\n        <label for=\"rb-height\">Height</label>\n        <select id=\"rb-height\" data-bind=\"R.bodyHeight\" data-bind-type=\"float\" data-then=\"buildRobot\">\n          <option value=\"0.9\">Compact</option>\n          <option value=\"1.2\">Standard</option>\n          <option value=\"1.5\">Heavy</option>\n        </select>\n      </div>\n      <div class=\"rb-row\">\n        <label for=\"rb-torso\">Torso</label>\n        <select id=\"rb-torso\" data-bind=\"R.torsoStyle\" data-bind-type=\"value\" data-then=\"buildRobot\">\n          <option value=\"box\">Standard</option>\n          <option value=\"barrel\">Barrel</option>\n          <option value=\"slim\">Slim</option>\n        </select>\n      </div>\n    </div>\n\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">👤 Head</div>\n      <div class=\"rb-row\">\n        <label for=\"rb-headstyle\">Style</label>\n        <select id=\"rb-headstyle\" data-bind=\"R.headStyle\" data-bind-type=\"value\" data-then=\"buildRobot\">\n          <option value=\"dome\">Dome</option>\n          <option value=\"visor\">Visor</option>\n          <option value=\"box\">Box Head</option>\n          <option value=\"round\">Round</option>\n          <option value=\"skull\">Skull</option>\n          <option value=\"cyclops\">Cyclops</option>\n          <option value=\"catears\">Cat Ears</option>\n        </select>\n      </div>\n      <label class=\"rb-toggle\">\n        <input type=\"checkbox\" id=\"rb-antenna\" data-bind=\"R.antenna\" data-bind-type=\"checked\" data-then=\"buildRobot\">\n        Antenna\n      </label>\n    </div>\n\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">💪 Arms &amp; Legs</div>\n      <div class=\"rb-row\">\n        <label for=\"rb-arms\">Arms</label>\n        <select id=\"rb-arms\" data-bind=\"R.armStyle\" data-bind-type=\"value\" data-then=\"buildRobot\">\n          <option value=\"straight\">Standard</option>\n          <option value=\"claw\">Claw Hands</option>\n          <option value=\"blaster\">Blaster Arms</option>\n        </select>\n      </div>\n      <div class=\"rb-row\">\n        <label for=\"rb-legs\">Legs</label>\n        <select id=\"rb-legs\" data-bind=\"R.legStyle\" data-bind-type=\"value\" data-then=\"buildRobot\">\n          <option value=\"biped\">Biped</option>\n          <option value=\"tank\">Tank Treads</option>\n          <option value=\"hover\">Hover</option>\n        </select>\n      </div>\n      <label class=\"rb-toggle\">\n        <input type=\"checkbox\" id=\"rb-shoulders\" data-bind=\"R.shoulderPads\" data-bind-type=\"checked\" data-then=\"buildRobot\">\n        Shoulder Armor\n      </label>\n    </div>\n\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">⚙️ Extras</div>\n      <div class=\"rb-row\">\n        <label for=\"rb-backpack\">Backpack</label>\n        <select id=\"rb-backpack\" data-bind=\"R.backpack\" data-bind-type=\"value\" data-then=\"buildRobot\">\n          <option value=\"none\">None</option>\n          <option value=\"jetpack\">Jetpack</option>\n          <option value=\"cargo\">Cargo Pod</option>\n        </select>\n      </div>\n      <div class=\"rb-row\">\n        <label for=\"rb-weapon\">Weapon</label>\n        <select id=\"rb-weapon\" data-bind=\"R.weapon\" data-bind-type=\"value\" data-then=\"buildRobot\">\n          <option value=\"none\">None</option>\n          <option value=\"blaster\">Blaster</option>\n          <option value=\"sword\">Sword</option>\n          <option value=\"shield\">Shield</option>\n        </select>\n      </div>\n      <label class=\"rb-toggle\">\n        <input type=\"checkbox\" id=\"rb-chest\" data-bind=\"R.chestPanel\" data-bind-type=\"checked\" data-then=\"buildRobot\">\n        Chest Reactor\n      </label>\n      <label class=\"rb-toggle\">\n        <input type=\"checkbox\" id=\"rb-stripe-on\" data-bind=\"R.stripeOn\" data-bind-type=\"checked\" data-then=\"buildRobot\">\n        Stripe Decal\n      </label>\n    </div>\n\n    <div class=\"rb-section\">\n      <div class=\"rb-title\">🎨 Liveries</div>\n      <div style=\"display:grid;grid-template-columns:1fr 1fr;gap:4px\">\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"steel\" data-on-plain>⚙️ Steel</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"crimson\" data-on-plain>🔴 Crimson</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"stealth\" data-on-plain>🌑 Stealth</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"cyber\" data-on-plain>💜 Cyber</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"gold\" data-on-plain>🟡 Gold</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"toxic\" data-on-plain>☢️ Toxic</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"arctic\" data-on-plain>⚪ Arctic</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"inferno\" data-on-plain>🔥 Inferno</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"arcticwolf\" data-on-plain>⭐ Arctic Wolf</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"volcanic\" data-on-plain>⭐ Volcanic</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"jadedragon\" data-on-plain>⭐ Jade Dragon</button>\n        <button class=\"preset-btn\" data-on=\"applyPreset\" data-on-arg=\"phantom\" data-on-plain>⭐ Phantom</button>\n      </div>\n    </div>\n\n    <div style=\"padding:4px 2px\">\n      <button class=\"run-btn\" style=\"font-size:.78rem;padding:9px;margin-top:0\" data-on=\"powerUp\" data-on-plain>⚡ POWER UP</button>\n    </div>\n\n  </div>\n\n</div>\n\n<!-- Profile Card Modal -->\n<div id=\"profileCard\">\n  <div class=\"pcard-box\">\n    <div class=\"pcard-head\">\n      <span class=\"pcard-title\">🃏 Unit Profile Card</span>\n      <button class=\"pcard-close\" data-cls-remove-id=\"profileCard:show\">✕</button>\n    </div>\n    <img loading=\"lazy\" decoding=\"async\" id=\"pcardImg\" src=\"\" alt=\"Robot profile card\">\n    <button class=\"pcard-dl\" id=\"pcardDl\">⬇ Download Profile Card</button>\n  </div>\n</div>\n<canvas id=\"pcardOffscreen\" style=\"display:none;position:absolute\"></canvas>\n<div id=\"modalOverlay\" style=\"display:none;position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:300;align-items:center;justify-content:center;backdrop-filter:blur(4px)\"><div id=\"modalContent\" style=\"background:linear-gradient(145deg,#0c1018,#070b12);border:1px solid rgba(56,189,248,.3);border-radius:12px;padding:22px;width:380px;max-width:90vw\"></div></div>\n\n";
const CSS = "/* ── Ember builder tip strip ─────────────── */\n.hdr-step-chip {\n  display: inline-flex;\n  align-items: center;\n  font-family: 'Nunito', sans-serif;\n  font-size: .72rem;\n  font-weight: 800;\n  letter-spacing: .05em;\n  padding: 3px 10px;\n  border-radius: 999px;\n  background: rgba(var(--ca-rgb, 255,255,255), .12);\n  border: 1px solid rgba(var(--ca-rgb, 255,255,255), .25);\n  color: rgba(255,255,255,.85);\n  margin-left: 10px;\n  vertical-align: middle;\n  flex-shrink: 0;\n}\n.ember-builder-bar {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 8px 16px;\n  background: rgba(var(--ca-rgb,139,92,246), .07);\n  border-bottom: 1px solid rgba(var(--ca-rgb,139,92,246), .18);\n  position: relative;\n  font-size: .8rem;\n  line-height: 1.45;\n  color: rgba(255,255,255,.65);\n}\n.ember-builder-bar strong { color: rgba(255,255,255,.9); }\n.ember-builder-bar svg { flex-shrink: 0; margin-top: 1px; }\n.ember-bar-dismiss {\n  position: absolute;\n  right: 10px;\n  top: 50%;\n  transform: translateY(-50%);\n  background: none;\n  border: none;\n  color: rgba(255,255,255,.3);\n  cursor: pointer;\n  font-size: 1rem;\n  line-height: 1;\n  padding: 2px 6px;\n  border-radius: 4px;\n  transition: color .2s;\n}\n.ember-bar-dismiss:hover { color: rgba(255,255,255,.7); }\n";
const ACTIONS = ["applyPreset","applyStep","closeModal","doRobotDel","doRobotLoad","doRobotSave","downloadPNG","downloadRobot","goNext","goPrev","openLoadModal","openSaveModal","powerUp","quickBuild","randomRobot","selectOpt","selectSwatch","showProfileCard"];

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

/* ═══════════════════════════════
   THREE.JS SCENE
═══════════════════════════════ */
const canvas = document.getElementById('robotCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.JVBuilderQuality ? JVBuilderQuality.antialias : true), alpha: false, preserveDrawingBuffer: true });
renderer.useLegacyLights = true; // r160: keep the original r128 lighting look
renderer.setPixelRatio(window.JVBuilderQuality ? JVBuilderQuality.pixelRatio : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = (window.JVBuilderQuality ? JVBuilderQuality.shadows : true);
renderer.setClearColor(0x070b12);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x070b12, 14, 40);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.set(0, 2, 6);

// Lights
const ambient = new THREE.AmbientLight(0x445566, 0.6);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff5ee, 1.4);
sun.position.set(5, 10, 6);
sun.castShadow = true;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x4466aa, 0.45);
fill.position.set(-6, 2, -4);
scene.add(fill);

// Lab floor grid
const grid = new THREE.GridHelper(20, 20, 0x1d4e6e, 0x141c2a);
grid.position.y = -0.01;
scene.add(grid);

// Charging pad
const padGeo = new THREE.CylinderGeometry(1.6, 1.6, 0.08, 32);
const padMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.7, metalness: 0.3 });
const pad = new THREE.Mesh(padGeo, padMat);
pad.position.y = -0.04;
pad.receiveShadow = true;
scene.add(pad);
const padRingGeo = new THREE.TorusGeometry(1.5, 0.03, 8, 32);
const padRingMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.6, roughness: 0.4 });
const padRing = new THREE.Mesh(padRingGeo, padRingMat);
padRing.rotation.x = Math.PI / 2;
padRing.position.y = 0.01;
scene.add(padRing);

// Reflective puddle under robot
const puddleGeo = new THREE.CircleGeometry(2.2, 40);
const puddleMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.95, roughness: 0.04, transparent: true, opacity: 0.14 });
const puddle = new THREE.Mesh(puddleGeo, puddleMat);
puddle.rotation.x = -Math.PI / 2;
puddle.position.y = 0.001;
scene.add(puddle);

/* ═══════════════════════════════
   ROBOT STATE
═══════════════════════════════ */
const R = {
  name: 'UNNAMED',
  headStyle: 'dome',
  torsoStyle: 'box',
  bodyHeight: 1.2,
  primaryCol: '#9ca3af',
  secondaryCol: '#374151',
  eyeCol: '#38bdf8',
  armStyle: 'straight',
  legStyle: 'biped',
  antenna: false,
  shoulderPads: false,
  backpack: 'none',
  chestPanel: false,
  weapon: 'none',
  stripeOn: false,
  stripeCol: '#f5c842',
  activated: false,
};
window.R = R;

let robotGroup = null;
let particles = null, particleVels = [], particleLife = 0;

function hexToThree(hex) {
  return new THREE.Color(hex);
}

/* ═══════════════════════════════
   OBJ EXPORT
═══════════════════════════════ */
function downloadRobot() {
  if (!robotGroup) { sout('Build your robot first!'); return; }
  if(window.builderTrack)builderTrack('export',{format:'obj'});
  robotGroup.updateMatrixWorld(true);

  const name = (R.name && R.name !== 'UNNAMED' ? R.name : 'robot').replace(/\s+/g, '-').toLowerCase();
  sout('⏳ Preparing OBJ export…');

  let obj = '# ' + R.name + ', JV Robot Builder\n# jvdesignstudio.co.uk\nmtllib ' + name + '-robot.mtl\n';
  let mtl = '# Materials for ' + R.name + '\n# jvdesignstudio.co.uk\n';

  const matMap = {};
  let matIdx = 0;
  let vOff = 1; // OBJ is 1-indexed
  let meshIdx = 0;

  robotGroup.traverse(function(node) {
    if (!node.isMesh) return;

    // --- material ---
    const col = node.material.color ? node.material.color : new THREE.Color(0x888888);
    const hex = col.getHexString();
    if (!matMap[hex]) {
      const mName = 'm' + (matIdx++);
      matMap[hex] = mName;
      mtl += '\nnewmtl ' + mName + '\n';
      mtl += 'Kd ' + col.r.toFixed(4) + ' ' + col.g.toFixed(4) + ' ' + col.b.toFixed(4) + '\n';
      mtl += 'Ka 0.05 0.05 0.05\nKs 0.2 0.2 0.2\nNs 25\n';
      if (node.material.transparent) {
        mtl += 'd ' + (node.material.opacity != null ? node.material.opacity : 1).toFixed(4) + '\n';
      }
    }

    // --- geometry ---
    const g = node.geometry.clone();
    g.applyMatrix4(node.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();

    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const idx = g.index;
    const n = pos.count;

    obj += '\ng mesh' + (meshIdx++) + '\nusemtl ' + matMap[hex] + '\n';

    for (let i = 0; i < n; i++) {
      obj += 'v ' + pos.getX(i).toFixed(5) + ' ' + pos.getY(i).toFixed(5) + ' ' + pos.getZ(i).toFixed(5) + '\n';
    }
    for (let i = 0; i < n; i++) {
      obj += 'vn ' + nor.getX(i).toFixed(5) + ' ' + nor.getY(i).toFixed(5) + ' ' + nor.getZ(i).toFixed(5) + '\n';
    }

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

  // Download .obj
  const objBlob = new Blob([obj], { type: 'text/plain' });
  const objUrl = URL.createObjectURL(objBlob);
  const la = document.createElement('a');
  la.href = objUrl; la.download = name + '-robot.obj'; la.click();
  URL.revokeObjectURL(objUrl);

  // Download .mtl (slight delay so browser doesn't block second download)
  setTimeout(function() {
    const mtlBlob = new Blob([mtl], { type: 'text/plain' });
    const mtlUrl = URL.createObjectURL(mtlBlob);
    const lb = document.createElement('a');
    lb.href = mtlUrl; lb.download = name + '-robot.mtl'; lb.click();
    URL.revokeObjectURL(mtlUrl);
  }, 300);

  sout('✅ ' + name + '-robot.obj + .mtl downloaded! Open in Blender: File → Import → Wavefront (.obj)');
}


function buildRobot() {
  if (robotGroup) scene.remove(robotGroup);
  robotGroup = new THREE.Group();
  robotGroup.name = 'robot';
  const part = (mesh, name) => { mesh.name = name; return mesh; };

  const pMat = new THREE.MeshStandardMaterial({ color: hexToThree(R.primaryCol), roughness: 0.4, metalness: 0.6 });
  const sMat = new THREE.MeshStandardMaterial({ color: hexToThree(R.secondaryCol), roughness: 0.45, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22252e, roughness: 0.6, metalness: 0.4 });
  const eyeInt = R.activated ? 1.8 : 0.5;
  const eyeMat = new THREE.MeshStandardMaterial({ color: hexToThree(R.eyeCol), emissive: hexToThree(R.eyeCol), emissiveIntensity: eyeInt, roughness: 0.3, metalness: 0.2 });

  const bh = R.bodyHeight;
  const torsoW = R.torsoStyle === 'slim' ? 0.62 : (R.torsoStyle === 'barrel' ? 0.85 : 0.95);
  const torsoD = R.torsoStyle === 'slim' ? 0.4 : (R.torsoStyle === 'barrel' ? 0.85 : 0.58);
  const legH = R.legStyle === 'hover' ? bh * 0.42 : bh * 0.8;
  const torsoY = legH + bh / 2;
  const torsoTop = legH + bh;
  const eyeGlow = [];

  /* ---- LEGS ---- */
  if (R.legStyle === 'biped') {
    const legW = torsoW * 0.24;
    [-1, 1].forEach(function(side) {
      const leg = part(new THREE.Mesh(new THREE.BoxGeometry(legW, legH * 0.92, legW * 1.05), pMat), side < 0 ? 'leg_left' : 'leg_right');
      leg.position.set(side * torsoW * 0.24, legH * 0.46, 0);
      leg.castShadow = true;
      robotGroup.add(leg);
      const foot = part(new THREE.Mesh(new THREE.BoxGeometry(legW * 1.6, legH * 0.12, legW * 2.2), darkMat), side < 0 ? 'foot_left' : 'foot_right');
      foot.position.set(side * torsoW * 0.24, legH * 0.06, legW * 0.4);
      robotGroup.add(foot);
      const knee = part(new THREE.Mesh(new THREE.SphereGeometry(legW * 0.55, 12, 12), sMat), side < 0 ? 'knee_left' : 'knee_right');
      knee.position.set(side * torsoW * 0.24, legH * 0.5, 0);
      robotGroup.add(knee);
    });
  } else if (R.legStyle === 'tank') {
    const base = part(new THREE.Mesh(new THREE.BoxGeometry(torsoW * 1.05, legH * 0.5, torsoD * 1.1), sMat), 'tank_base');
    base.position.set(0, legH * 0.55, 0);
    base.castShadow = true;
    robotGroup.add(base);
    [-1, 1].forEach(function(side) {
      const tread = part(new THREE.Mesh(new THREE.CylinderGeometry(legH * 0.36, legH * 0.36, torsoD * 1.7, 16), darkMat), side < 0 ? 'tread_left' : 'tread_right');
      tread.rotation.z = Math.PI / 2;
      tread.position.set(side * (torsoW * 0.62), legH * 0.36, 0);
      tread.castShadow = true;
      robotGroup.add(tread);
    });
  } else { // hover
    const pod = part(new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.32, torsoW * 0.5, legH * 0.7, 20), sMat), 'hover_pod');
    pod.position.set(0, legH * 0.6, 0);
    pod.castShadow = true;
    robotGroup.add(pod);
    const ring = part(new THREE.Mesh(new THREE.TorusGeometry(torsoW * 0.55, 0.05, 8, 24), eyeMat), 'hover_glow_ring');
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, legH * 0.18, 0);
    robotGroup.add(ring);
    eyeGlow.push(ring.material);
  }

  /* ---- TORSO ---- */
  let torso;
  if (R.torsoStyle === 'barrel') {
    torso = part(new THREE.Mesh(new THREE.CylinderGeometry(torsoW / 2, torsoW / 2, bh, 20), pMat), 'torso');
  } else {
    torso = part(new THREE.Mesh(new THREE.BoxGeometry(torsoW, bh, torsoD), pMat), 'torso');
  }
  torso.position.y = torsoY;
  torso.castShadow = true;
  robotGroup.add(torso);

  /* Stripe */
  if (R.stripeOn) {
    const stripeMat = new THREE.MeshStandardMaterial({ color: hexToThree(R.stripeCol), roughness: 0.4, metalness: 0.5 });
    const stripeGeo = R.torsoStyle === 'barrel'
      ? new THREE.CylinderGeometry(torsoW / 2 + 0.01, torsoW / 2 + 0.01, bh * 0.16, 20)
      : new THREE.BoxGeometry(torsoW + 0.02, bh * 0.16, torsoD + 0.02);
    const stripe = part(new THREE.Mesh(stripeGeo, stripeMat), 'torso_stripe');
    stripe.position.y = legH + bh * 0.32;
    robotGroup.add(stripe);
  }

  /* Chest reactor panel */
  if (R.chestPanel) {
    const panel = part(new THREE.Mesh(new THREE.CircleGeometry(torsoW * 0.18, 16), eyeMat), 'chest_reactor');
    panel.position.set(0, torsoY + bh * 0.1, torsoD / 2 + 0.01);
    robotGroup.add(panel);
    const rim = part(new THREE.Mesh(new THREE.TorusGeometry(torsoW * 0.18, 0.02, 8, 20), darkMat), 'chest_reactor_rim');
    rim.position.copy(panel.position);
    robotGroup.add(rim);
    eyeGlow.push(panel.material);
  }

  /* ---- HEAD ---- */
  const headR = torsoW * 0.32;
  const neckH = 0.08;
  const neck = part(new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.4, headR * 0.4, neckH, 12), darkMat), 'neck');
  neck.position.y = torsoTop + neckH / 2;
  robotGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  const headCenterY = torsoTop + neckH + headR;
  headGroup.position.set(0, headCenterY, 0);

  let headMesh;
  if (R.headStyle === 'round') {
    headMesh = part(new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 20), pMat), 'head_shell');
  } else if (R.headStyle === 'box' || R.headStyle === 'catears') {
    headMesh = part(new THREE.Mesh(new THREE.BoxGeometry(headR * 1.7, headR * 1.6, headR * 1.7), pMat), 'head_shell');
  } else if (R.headStyle === 'visor') {
    headMesh = part(new THREE.Mesh(new THREE.BoxGeometry(headR * 1.7, headR * 1.5, headR * 1.6), pMat), 'head_shell');
  } else if (R.headStyle === 'skull') {
    headMesh = part(new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 16), pMat), 'head_shell');
    headMesh.scale.y = 0.84;
  } else if (R.headStyle === 'cyclops') {
    headMesh = part(new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 20), pMat), 'head_shell');
  } else { // dome
    headMesh = part(new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 20, 0, Math.PI * 2, 0, Math.PI / 1.7), pMat), 'head_shell');
  }
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Eyes / visor
  if (R.headStyle === 'visor') {
    const visor = part(new THREE.Mesh(new THREE.BoxGeometry(headR * 1.5, headR * 0.5, 0.05), eyeMat), 'head_visor');
    visor.position.set(0, headR * 0.05, headR * 0.85);
    headGroup.add(visor);
    eyeGlow.push(visor.material);
  } else if (R.headStyle === 'skull') {
    [-1, 1].forEach(function(side) {
      const socket = part(new THREE.Mesh(new THREE.SphereGeometry(headR * 0.22, 10, 10), darkMat), side < 0 ? 'head_eye_socket_left' : 'head_eye_socket_right');
      socket.position.set(side * headR * 0.36, headR * 0.06, headR * 0.78);
      headGroup.add(socket);
      const skullEye = part(new THREE.Mesh(new THREE.SphereGeometry(headR * 0.12, 8, 8), eyeMat), side < 0 ? 'head_eye_left' : 'head_eye_right');
      skullEye.position.set(side * headR * 0.36, headR * 0.06, headR * 0.82);
      headGroup.add(skullEye);
      eyeGlow.push(skullEye.material);
    });
    [-1, 1].forEach(function(side) {
      const cheek = part(new THREE.Mesh(new THREE.BoxGeometry(headR * 0.28, headR * 0.18, headR * 0.22), sMat), side < 0 ? 'head_cheek_left' : 'head_cheek_right');
      cheek.position.set(side * headR * 0.6, -headR * 0.18, headR * 0.58);
      headGroup.add(cheek);
    });
  } else if (R.headStyle === 'cyclops') {
    const bigEye = part(new THREE.Mesh(new THREE.SphereGeometry(headR * 0.3, 12, 12), eyeMat), 'head_eye');
    bigEye.position.set(0, headR * 0.06, headR * 0.92);
    headGroup.add(bigEye);
    eyeGlow.push(bigEye.material);
    const eyeRim = part(new THREE.Mesh(new THREE.TorusGeometry(headR * 0.3, 0.025, 8, 20), darkMat), 'head_eye_rim');
    eyeRim.position.copy(bigEye.position);
    headGroup.add(eyeRim);
  } else {
    [-1, 1].forEach(function(side) {
      const eye = part(new THREE.Mesh(new THREE.SphereGeometry(headR * 0.16, 10, 10), eyeMat), side < 0 ? 'head_eye_left' : 'head_eye_right');
      eye.position.set(side * headR * 0.42, headR * 0.05, headR * 0.88);
      headGroup.add(eye);
      eyeGlow.push(eye.material);
    });
  }

  // Cat ears
  if (R.headStyle === 'catears') {
    [-1, 1].forEach(function(side) {
      const ear = part(new THREE.Mesh(new THREE.ConeGeometry(headR * 0.22, headR * 0.52, 8), pMat), side < 0 ? 'head_ear_left' : 'head_ear_right');
      ear.position.set(side * headR * 0.52, headR * 0.95, 0);
      headGroup.add(ear);
      const earInner = part(new THREE.Mesh(new THREE.ConeGeometry(headR * 0.1, headR * 0.34, 8), sMat), side < 0 ? 'head_ear_inner_left' : 'head_ear_inner_right');
      earInner.position.set(side * headR * 0.52, headR * 0.92, 0.01);
      headGroup.add(earInner);
    });
  }

  // Antenna
  if (R.antenna) {
    const stalk = part(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, headR * 0.9, 8), darkMat), 'antenna_stalk');
    stalk.position.set(0, headR + headR * 0.45, 0);
    headGroup.add(stalk);
    const tip = part(new THREE.Mesh(new THREE.SphereGeometry(headR * 0.12, 10, 10), eyeMat), 'antenna_tip');
    tip.position.set(0, headR + headR * 0.9, 0);
    headGroup.add(tip);
    eyeGlow.push(tip.material);
  }

  robotGroup.add(headGroup);

  /* ---- ARMS ---- */
  const armGroups = [];
  const armX = torsoW / 2 + 0.06;
  const shoulderY = torsoTop - bh * 0.08;
  const upperLen = bh * 0.42, lowerLen = bh * 0.38, armRad = torsoW * 0.09;

  [-1, 1].forEach(function(side) {
    const shoulderGroup = new THREE.Group();
  shoulderGroup.name = side < 0 ? 'arm_left' : 'arm_right';
    shoulderGroup.position.set(side * armX, shoulderY, 0);

    const shoulder = part(new THREE.Mesh(new THREE.SphereGeometry(armRad * 1.4, 12, 12), sMat), 'shoulder');
    shoulderGroup.add(shoulder);

    if (R.shoulderPads) {
      const pad = part(new THREE.Mesh(new THREE.BoxGeometry(armRad * 2.6, armRad * 1.6, armRad * 2.6), sMat), 'shoulder_pad');
      pad.position.set(0, armRad * 1.0, 0);
      shoulderGroup.add(pad);
    }

    const upperArm = part(new THREE.Mesh(new THREE.CylinderGeometry(armRad, armRad * 0.9, upperLen, 12), pMat), 'upper_arm');
    upperArm.position.set(0, -upperLen / 2, 0);
    upperArm.castShadow = true;
    shoulderGroup.add(upperArm);

    const elbow = part(new THREE.Mesh(new THREE.SphereGeometry(armRad * 1.05, 10, 10), sMat), 'elbow');
    elbow.position.set(0, -upperLen, 0);
    shoulderGroup.add(elbow);

    const lowerArm = part(new THREE.Mesh(new THREE.CylinderGeometry(armRad * 0.85, armRad * 0.75, lowerLen, 12), pMat), 'lower_arm');
    lowerArm.position.set(0, -upperLen - lowerLen / 2, 0);
    lowerArm.castShadow = true;
    shoulderGroup.add(lowerArm);

    const handY = -upperLen - lowerLen;
    if (R.armStyle === 'claw') {
      [-1, 1].forEach(function(p) {
        const pincer = part(new THREE.Mesh(new THREE.BoxGeometry(armRad * 0.5, armRad * 1.6, armRad * 0.5), darkMat), 'hand_pincer_' + (side < 0 ? 'left_' : 'right_') + (p < 0 ? 'left' : 'right'));
        pincer.position.set(p * armRad * 0.4, handY - armRad * 0.7, 0);
        pincer.rotation.z = p * 0.25;
        shoulderGroup.add(pincer);
      });
    } else if (R.armStyle === 'blaster') {
      const gunBody = part(new THREE.Mesh(new THREE.BoxGeometry(armRad * 1.8, armRad * 1.4, armRad * 2.6), darkMat), 'hand_gun');
      gunBody.position.set(0, handY - armRad * 0.7, armRad * 0.4);
      shoulderGroup.add(gunBody);
      const barrel = part(new THREE.Mesh(new THREE.CylinderGeometry(armRad * 0.4, armRad * 0.4, armRad * 1.6, 10), darkMat), 'hand_gun_barrel');
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, handY - armRad * 0.7, armRad * 1.7);
      shoulderGroup.add(barrel);
    } else { // straight
      const hand = part(new THREE.Mesh(new THREE.SphereGeometry(armRad * 0.9, 10, 10), sMat), 'hand');
      hand.position.set(0, handY - armRad * 0.6, 0);
      shoulderGroup.add(hand);
    }

    // Weapon attachment: sword/blaster on right arm, shield on left arm
    if (R.weapon !== 'none') {
      if (side === 1 && R.weapon === 'sword') {
        const blade = part(new THREE.Mesh(new THREE.BoxGeometry(0.05, lowerLen * 0.9, 0.18), darkMat), 'hand_blade');
        blade.position.set(0, handY - lowerLen * 0.5, 0.1);
        shoulderGroup.add(blade);
      } else if (side === 1 && R.weapon === 'blaster') {
        const blaster = part(new THREE.Mesh(new THREE.CylinderGeometry(armRad * 0.5, armRad * 0.5, lowerLen * 0.7, 10), darkMat), 'hand_blaster');
        blaster.rotation.x = Math.PI / 2;
        blaster.position.set(0, handY - armRad * 0.6, lowerLen * 0.35);
        shoulderGroup.add(blaster);
        const tip = part(new THREE.Mesh(new THREE.SphereGeometry(armRad * 0.4, 8, 8), eyeMat), 'hand_blaster_tip');
        tip.position.set(0, handY - armRad * 0.6, lowerLen * 0.7);
        shoulderGroup.add(tip);
        eyeGlow.push(tip.material);
      } else if (side === -1 && R.weapon === 'shield') {
        const shield = part(new THREE.Mesh(new THREE.BoxGeometry(0.06, lowerLen, lowerLen * 0.8), sMat), 'hand_shield');
        shield.position.set(0, handY - lowerLen * 0.5, 0);
        shoulderGroup.add(shield);
      }
    }

    robotGroup.add(shoulderGroup);
    armGroups.push(shoulderGroup);
  });

  /* ---- BACKPACK ---- */
  if (R.backpack === 'jetpack') {
    [-1, 1].forEach(function(side) {
      const jet = part(new THREE.Mesh(new THREE.CylinderGeometry(armRad * 1.1, armRad * 1.3, bh * 0.7, 12), sMat), side < 0 ? 'jetpack_left' : 'jetpack_right');
      jet.position.set(side * torsoW * 0.22, torsoY, -torsoD / 2 - armRad * 1.3);
      jet.castShadow = true;
      robotGroup.add(jet);
      const flame = part(new THREE.Mesh(new THREE.ConeGeometry(armRad * 1.0, bh * 0.25, 10), eyeMat), side < 0 ? 'jetpack_flame_left' : 'jetpack_flame_right');
      flame.rotation.x = Math.PI;
      flame.position.set(side * torsoW * 0.22, torsoY - bh * 0.45, -torsoD / 2 - armRad * 1.3);
      robotGroup.add(flame);
      eyeGlow.push(flame.material);
    });
  } else if (R.backpack === 'cargo') {
    const cargo = part(new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.8, bh * 0.7, torsoD * 0.4), sMat), 'cargo_pod');
    cargo.position.set(0, torsoY, -torsoD / 2 - torsoD * 0.2);
    cargo.castShadow = true;
    robotGroup.add(cargo);
  }

  robotGroup.userData = { armGroups: armGroups, headGroup: headGroup, eyeGlow: eyeGlow };

  // Tag all parts for scale-in bounce animation
  let _pi = 0;
  robotGroup.traverse(function(m) {
    if (!m.isMesh) return;
    m.userData.born = frame;
    m.userData.birthIdx = _pi++;
    m.scale.setScalar(0.001);
  });

  scene.add(robotGroup);
  fitView();
  updateSpecCard();
  syncRightBar();
}

/* ═══════════════════════════════
   ORBIT CONTROLS
═══════════════════════════════ */
let orbit = { theta: 0.4, phi: 1.2, radius: 5.5, dragging: false, lastX: 0, lastY: 0 };

function fitView() {
  if (!window.BuilderGestures || !BuilderGestures.fitRadius || !robotGroup) return;
  if (canvas.clientWidth && canvas.clientHeight) {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }
  const fitR = BuilderGestures.fitRadius(camera, robotGroup, { x: 0, y: R.bodyHeight * 0.5, z: 0 }, 1.16);
  if (fitR > 0) orbit.radius = Math.max(2.5, Math.min(200, fitR));
}

function updateCamera() {
  orbit.phi = Math.max(0.2, Math.min(Math.PI - 0.2, orbit.phi));
  orbit.radius = Math.max(2.5, Math.min(200, orbit.radius));
  const lookY = R.bodyHeight * 0.95;
  camera.position.x = orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta);
  camera.position.y = orbit.radius * Math.cos(orbit.phi) + lookY * 0.4;
  camera.position.z = orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta);
  camera.lookAt(0, lookY, 0);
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

BuilderGestures.attachTapSelect(canvas, camera, function () { return robotGroup; }, {
  onOrbit: function (dx, dy) { orbit.theta -= dx * 0.007; orbit.phi -= dy * 0.007; },
  onPinch: function (ratio) { orbit.radius *= ratio; },
  onDragStart: function () { orbit.dragging = true; },
  onDragEnd: function () { orbit.dragging = false; }
});

/* ═══════════════════════════════
   RESIZE + RENDER LOOP
═══════════════════════════════ */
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

  // Scale-in bounce tween for freshly built parts
  if (robotGroup) {
    robotGroup.traverse(function(m) {
      if (!m.isMesh || m.userData.born === undefined) return;
      const delay = m.userData.birthIdx * 1.4;
      const elapsed = frame - m.userData.born - delay;
      if (elapsed <= 0) { m.scale.setScalar(0.001); return; }
      const t = Math.min(1, elapsed / 11);
      if (t >= 1) { m.scale.setScalar(1); delete m.userData.born; return; }
      // Ease-out-back curve
      const c1 = 1.7, c3 = c1 + 1;
      const s = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      m.scale.setScalar(Math.max(0.001, s));
    });
  }

  if (robotGroup && R.activated) {
    const t = frame * 0.05;
    robotGroup.position.y = Math.sin(t) * 0.04;
    if (robotGroup.userData.headGroup) robotGroup.userData.headGroup.rotation.y = Math.sin(t * 0.5) * 0.25;
    (robotGroup.userData.armGroups || []).forEach(function(g, i) {
      g.rotation.x = Math.sin(t + i * Math.PI) * 0.15 - 0.1;
    });
    (robotGroup.userData.eyeGlow || []).forEach(function(m) {
      m.emissiveIntensity = 1.4 + Math.sin(t * 2) * 0.5;
    });
  }

  // Particle burst update
  if (particles && particleLife > 0) {
    particleLife--;
    particles.material.opacity = Math.pow(particleLife / 60, 0.6);
    const pos = particles.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) + particleVels[i].x, pos.getY(i) + particleVels[i].y, pos.getZ(i) + particleVels[i].z);
      particleVels[i].y -= 0.0012;
    }
    pos.needsUpdate = true;
    if (particleLife <= 0) { scene.remove(particles); particles = null; }
  }

  padRing.material.emissiveIntensity = 0.4 + Math.sin(frame * 0.04) * 0.25;
  // Puddle pulses with eye colour when activated
  puddleMat.opacity = R.activated ? 0.18 + Math.sin(frame * 0.06) * 0.07 : 0.14;
  puddleMat.color.set(R.eyeCol || '#38bdf8');

  resize();
  renderer.render(scene, camera);
}
animate();

/* ═══════════════════════════════
   SPEC OVERLAY
═══════════════════════════════ */
function updateSpecCard() {
  document.getElementById('sName').textContent = R.name || 'UNNAMED';
  document.getElementById('sHead').textContent = {dome:'Dome',visor:'Visor',box:'Box Head',round:'Round',skull:'Skull',cyclops:'Cyclops',catears:'Cat Ears'}[R.headStyle] || '-';
  document.getElementById('sBody').textContent = {0.9:'Compact',1.2:'Standard',1.5:'Heavy'}[R.bodyHeight] || (R.bodyHeight + 'm');
  document.getElementById('sArms').textContent = {straight:'Standard',claw:'Claw',blaster:'Blaster'}[R.armStyle] || '-';
  document.getElementById('sLegs').textContent = {biped:'Biped',tank:'Tank Treads',hover:'Hover'}[R.legStyle] || '-';
  document.getElementById('sWeapon').textContent = R.weapon === 'none' ? 'Unarmed' : ({blaster:'Blaster',sword:'Sword',shield:'Shield'}[R.weapon] || '-');
  updateStats();
}

function sout(m) { document.getElementById('obar').textContent = m; }

/* ═══════════════════════════════
   RIGHT BAR SYNC
═══════════════════════════════ */
function syncRightBar() {
  function sv(id, val) { const e = document.getElementById(id); if (e) e.value = val; }
  function sc(id, val) { const e = document.getElementById(id); if (e) e.checked = val; }
  sv('rb-prim', R.primaryCol);
  sv('rb-sec', R.secondaryCol);
  sv('rb-eye', R.eyeCol);
  sv('rb-stripe-col', R.stripeCol);
  sv('rb-height', R.bodyHeight);
  sv('rb-torso', R.torsoStyle);
  sv('rb-headstyle', R.headStyle);
  sc('rb-antenna', R.antenna);
  sv('rb-arms', R.armStyle);
  sv('rb-legs', R.legStyle);
  sc('rb-shoulders', R.shoulderPads);
  sv('rb-backpack', R.backpack);
  sv('rb-weapon', R.weapon);
  sc('rb-chest', R.chestPanel);
  sc('rb-stripe-on', R.stripeOn);
}

/* ═══════════════════════════════
   LIVERY PRESETS
═══════════════════════════════ */
const PRESETS = {
  steel:   { primaryCol:'#9ca3af', secondaryCol:'#4b5563', eyeCol:'#38bdf8', headStyle:'dome',  torsoStyle:'box',    legStyle:'biped', armStyle:'straight', weapon:'none',    backpack:'none',    shoulderPads:false, chestPanel:true,  antenna:true,  stripeOn:false, stripeCol:'#38bdf8' },
  crimson: { primaryCol:'#dc2626', secondaryCol:'#1f2937', eyeCol:'#fbbf24', headStyle:'visor', torsoStyle:'box',    legStyle:'biped', armStyle:'blaster',  weapon:'blaster', backpack:'jetpack', shoulderPads:true,  chestPanel:true,  antenna:false, stripeOn:true,  stripeCol:'#fbbf24' },
  stealth: { primaryCol:'#18181b', secondaryCol:'#3f3f46', eyeCol:'#ef4444', headStyle:'visor', torsoStyle:'slim',   legStyle:'biped', armStyle:'claw',     weapon:'sword',   backpack:'none',    shoulderPads:false, chestPanel:false, antenna:false, stripeOn:false, stripeCol:'#ef4444' },
  cyber:   { primaryCol:'#1e1b4b', secondaryCol:'#4c1d95', eyeCol:'#a78bfa', headStyle:'round', torsoStyle:'barrel', legStyle:'hover', armStyle:'straight', weapon:'none',    backpack:'none',    shoulderPads:false, chestPanel:true,  antenna:true,  stripeOn:true,  stripeCol:'#a78bfa' },
  gold:    { primaryCol:'#f5c842', secondaryCol:'#78350f', eyeCol:'#38bdf8', headStyle:'box',   torsoStyle:'box',    legStyle:'biped', armStyle:'straight', weapon:'shield',  backpack:'cargo',   shoulderPads:true,  chestPanel:true,  antenna:false, stripeOn:false, stripeCol:'#f5c842' },
  toxic:   { primaryCol:'#4d7c0f', secondaryCol:'#1a2e05', eyeCol:'#84cc16', headStyle:'dome',  torsoStyle:'slim',   legStyle:'hover', armStyle:'claw',     weapon:'none',    backpack:'none',    shoulderPads:false, chestPanel:false, antenna:true,  stripeOn:true,  stripeCol:'#84cc16' },
  arctic:  { primaryCol:'#f0f4f8', secondaryCol:'#94a3b8', eyeCol:'#38bdf8', headStyle:'round', torsoStyle:'box',    legStyle:'tank',  armStyle:'straight', weapon:'none',    backpack:'cargo',   shoulderPads:true,  chestPanel:false, antenna:false, stripeOn:true,  stripeCol:'#38bdf8' },
  inferno: { primaryCol:'#ea580c', secondaryCol:'#1c1917', eyeCol:'#fbbf24', headStyle:'visor', torsoStyle:'box',    legStyle:'tank',  armStyle:'blaster',  weapon:'blaster', backpack:'jetpack', shoulderPads:true,  chestPanel:true,  antenna:false, stripeOn:true,  stripeCol:'#fbbf24' },
  arcticwolf: { primaryCol:'#f0f0f0', secondaryCol:'#d0d0d8', eyeCol:'#3b82f6', headStyle:'round', torsoStyle:'box',    legStyle:'biped', armStyle:'straight', weapon:'none',    backpack:'none',    shoulderPads:false, chestPanel:false, antenna:true,  stripeOn:true,  stripeCol:'#3b82f6' },
  volcanic:  { primaryCol:'#6b1010', secondaryCol:'#1a0a0a', eyeCol:'#ff6600', headStyle:'visor', torsoStyle:'barrel', legStyle:'tank',  armStyle:'blaster',  weapon:'blaster', backpack:'jetpack', shoulderPads:true,  chestPanel:true,  antenna:false, stripeOn:true,  stripeCol:'#ff6600' },
  jadedragon:{ primaryCol:'#0d6b4f', secondaryCol:'#14533a', eyeCol:'#f5c842', headStyle:'dome',  torsoStyle:'box',    legStyle:'biped', armStyle:'claw',     weapon:'sword',   backpack:'none',    shoulderPads:true,  chestPanel:true,  antenna:true,  stripeOn:true,  stripeCol:'#f5c842' },
  phantom:   { primaryCol:'#2e1065', secondaryCol:'#1a0a3a', eyeCol:'#c0c0c0', headStyle:'skull', torsoStyle:'slim',   legStyle:'hover', armStyle:'claw',     weapon:'shield',  backpack:'none',    shoulderPads:false, chestPanel:false, antenna:false, stripeOn:false, stripeCol:'#c0c0c0' },
};

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  Object.assign(R, p);
  buildRobot();
  const labels = { steel:'Classic Steel', crimson:'Crimson Guard', stealth:'Stealth Ops', cyber:'Neon Cyber', gold:'Gold Elite', toxic:'Toxic Drone', arctic:'Arctic White', inferno:'Inferno', arcticwolf:'Arctic Wolf', volcanic:'Volcanic', jadedragon:'Jade Dragon', phantom:'Phantom' };
  sout('🎨 ' + (labels[name] || name) + ' livery applied!');
  document.getElementById('liveStatus').textContent = labels[name] || name;
}

/* ═══════════════════════════════
   PARTICLE BURST
═══════════════════════════════ */
function spawnParticles() {
  if (particles) { scene.remove(particles); particles = null; }
  const count = 90;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  particleVels = [];
  const eyeC = new THREE.Color(R.eyeCol || '#38bdf8');
  const accC = new THREE.Color(0xfbbf24);
  const spawnY = R.bodyHeight * 0.9;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const elev = (Math.random() - 0.3) * Math.PI * 0.7;
    pos[i*3] = 0; pos[i*3+1] = spawnY * (0.4 + Math.random() * 0.6); pos[i*3+2] = 0;
    const spd = 0.035 + Math.random() * 0.075;
    particleVels.push({ x: Math.cos(angle) * Math.cos(elev) * spd, y: Math.abs(Math.sin(elev)) * spd + 0.02, z: Math.sin(angle) * Math.cos(elev) * spd });
    const useEye = Math.random() > 0.35;
    col[i*3]   = useEye ? eyeC.r : accC.r;
    col[i*3+1] = useEye ? eyeC.g : accC.g;
    col[i*3+2] = useEye ? eyeC.b : accC.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, opacity: 1, depthWrite: false });
  particles = new THREE.Points(geo, mat);
  scene.add(particles);
  particleLife = 60;
}

/* ═══════════════════════════════
   ROBOT STATS
═══════════════════════════════ */
function computeStats() {
  let speed = 48, power = 48, armour = 48, tech = 48;
  if (R.legStyle === 'hover')      { speed += 28; tech += 18; }
  else if (R.legStyle === 'tank')  { speed -= 16; armour += 22; power += 8; }
  else                              { speed += 6; }
  if (R.bodyHeight === 0.9)        { speed += 12; }
  else if (R.bodyHeight === 1.5)   { armour += 16; power += 6; speed -= 12; }
  if (R.torsoStyle === 'barrel')   { armour += 12; power += 6; speed -= 6; }
  else if (R.torsoStyle === 'slim'){ speed += 10; }
  if (R.shoulderPads)  { armour += 16; speed -= 4; }
  if (R.backpack === 'jetpack')    { speed += 22; tech += 10; }
  else if (R.backpack === 'cargo') { armour += 6; }
  if (R.weapon === 'blaster')      { power += 22; tech += 6; }
  else if (R.weapon === 'sword')   { power += 16; }
  else if (R.weapon === 'shield')  { armour += 22; }
  if (R.armStyle === 'blaster')    { power += 16; tech += 10; }
  else if (R.armStyle === 'claw')  { power += 10; armour += 6; }
  if (R.antenna)   { tech += 16; }
  if (R.chestPanel){ tech += 12; power += 6; }
  if (R.headStyle === 'visor')    tech += 10;
  if (R.headStyle === 'cyclops')  tech += 8;
  if (R.headStyle === 'skull')    power += 8;
  if (R.activated) { power += 12; tech += 8; }
  return {
    speed: Math.min(100, Math.max(0, Math.round(speed))),
    power: Math.min(100, Math.max(0, Math.round(power))),
    armour: Math.min(100, Math.max(0, Math.round(armour))),
    tech:  Math.min(100, Math.max(0, Math.round(tech))),
  };
}

function updateStats() {
  const s = computeStats();
  function setBar(rowId, val, color) {
    const row = document.getElementById(rowId);
    if (!row) return;
    row.querySelector('.stat-fill').style.width = val + '%';
    row.querySelector('.stat-fill').style.background = color;
    row.querySelector('.stat-val').textContent = val;
  }
  setBar('statSpeed',  s.speed,  '#38bdf8');
  setBar('statPower',  s.power,  '#fb923c');
  setBar('statArmour', s.armour, '#4ade80');
  setBar('statTech',   s.tech,   '#a78bfa');
}

/* ═══════════════════════════════
   PNG / PROFILE CARD EXPORT
═══════════════════════════════ */
function downloadPNG() {
  if (!robotGroup) { sout('Build your robot first!'); return; }
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a'); a.href = url; a.download = (R.name || 'robot').toLowerCase() + '-robot.png'; a.click();
  sout('📸 Screenshot saved as ' + a.download);
}

function _drawStatBar(ctx, x, y, w, label, val, color) {
  ctx.fillStyle = 'rgba(232,238,248,0.4)';
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 9);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 58, y, w - 58, 7);
  ctx.fillStyle = color;
  ctx.fillRect(x + 58, y, (w - 58) * val / 100, 7);
  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  ctx.fillText(val, x + w, y + 9);
}

function showProfileCard() {
  if (!robotGroup) { sout('Build your robot first!'); return; }
  renderer.render(scene, camera);
  const snapshot = canvas.toDataURL('image/png');
  const stats = computeStats();
  const oc = document.getElementById('pcardOffscreen');
  oc.width = 400; oc.height = 540;
  const ctx = oc.getContext('2d');

  // Background
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, 400, 540);
  // Subtle glow bg
  const grd = ctx.createRadialGradient(200, 130, 10, 200, 130, 160);
  grd.addColorStop(0, 'rgba(56,189,248,0.12)');
  grd.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 400, 280);
  // Border
  ctx.strokeStyle = 'rgba(56,189,248,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, 398, 538);

  const img = new Image();
  img.onload = function() {
    ctx.drawImage(img, 40, 16, 320, 240);
    // Name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Bebas Neue, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(R.name || 'ROBOT', 200, 284);
    // Tag line
    ctx.fillStyle = '#38bdf8';
    ctx.font = '10px monospace';
    ctx.fillText('UNIT PROFILE  ·  JVDESIGNSTUDIO.CO.UK', 200, 302);
    // Divider
    ctx.fillStyle = 'rgba(56,189,248,0.3)';
    ctx.fillRect(40, 312, 320, 1);
    // Stats
    _drawStatBar(ctx, 40, 326, 320, 'SPEED',  stats.speed,  '#38bdf8');
    _drawStatBar(ctx, 40, 352, 320, 'POWER',  stats.power,  '#fb923c');
    _drawStatBar(ctx, 40, 378, 320, 'ARMOUR', stats.armour, '#4ade80');
    _drawStatBar(ctx, 40, 404, 320, 'TECH',   stats.tech,   '#a78bfa');
    // Footer
    ctx.fillStyle = 'rgba(232,238,248,0.22)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('jvdesignstudio.co.uk  ·  Robot Builder  ·  Free', 200, 520);

    const cardUrl = oc.toDataURL('image/png');
    document.getElementById('pcardImg').src = cardUrl;
    document.getElementById('pcardDl').onclick = function() {
      const a = document.createElement('a'); a.href = cardUrl;
      a.download = (R.name || 'robot').toLowerCase() + '-profile-card.png'; a.click();
    };
    document.getElementById('profileCard').classList.add('show');
  };
  img.src = snapshot;
}

/* ═══════════════════════════════
   RANDOM ROBOT
═══════════════════════════════ */
function randomRobot() {
  const pick = function(arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  R.headStyle   = pick(['dome','visor','box','round','skull','cyclops','catears']);
  R.torsoStyle  = pick(['box','barrel','slim']);
  R.bodyHeight  = pick([0.9, 1.2, 1.5]);
  R.primaryCol  = pick(['#9ca3af','#dc2626','#38bdf8','#4ade80','#a78bfa','#fb923c','#f5c842','#18181b','#e879f9','#14b8a6','#fbbf24']);
  R.secondaryCol= pick(['#374151','#18181b','#1e3a5f','#3f3f46','#1c1917','#064e3b','#312e81']);
  R.eyeCol      = pick(['#38bdf8','#ef4444','#84cc16','#a78bfa','#fbbf24','#ffffff','#e879f9','#4ade80']);
  R.armStyle    = pick(['straight','claw','blaster']);
  R.legStyle    = pick(['biped','tank','hover']);
  R.antenna     = Math.random() > 0.48;
  R.shoulderPads= Math.random() > 0.48;
  R.backpack    = pick(['none','none','jetpack','cargo']);
  R.chestPanel  = Math.random() > 0.42;
  R.weapon      = pick(['none','none','blaster','sword','shield']);
  R.stripeOn    = Math.random() > 0.38;
  R.stripeCol   = pick(['#f5c842','#38bdf8','#4ade80','#dc2626','#a78bfa','#ffffff','#fb923c']);
  R.activated   = false;
  buildRobot();
  if(window.builderTrack)builderTrack('random_build');
  sout('🎲 Random robot generated, hit Power Up at Step 16 to bring it to life!');
  document.getElementById('liveStatus').textContent = 'Randomised!';
}

/* ═══════════════════════════════
   STEP HELPERS
═══════════════════════════════ */
function paramPath(src) {
  const m = /([A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*)\s*=/.exec(String(src || ''));
  return m ? m[1] : '';
}

function paramParse(src) {
  if (/parseFloat/.test(src)) return 'float';
  if (/parseInt/.test(src)) return 'int';
  return 'raw';
}

function opts(id, options, currentVal, onChange) {
  const path = paramPath(onChange), parse = paramParse(onChange);
  return `<div class="opt-grid">${options.map(o =>
    `<button class="opt-btn${currentVal===o.val?' sel':''}" data-action="selectOpt" data-arg="${o.val}" data-arg2="this" data-arg3="${path}" data-arg4="${parse}">
      <span class="opt-icon">${o.icon}</span>${o.label}</button>`
  ).join('')}</div>`;
}

function swatchRow(id, colours, currentVal, onChange) {
  const path = paramPath(onChange);
  return `<div class="swatch-row">${colours.map(c =>
    `<div class="swatch${currentVal===c?' sel':''}" style="background:${c}" data-action="selectSwatch" data-arg="${c}" data-arg2="this" data-arg3="${path}"></div>`
  ).join('')}</div>
  <div class="custom-colour">
    <span>Custom:</span>
    <input type="color" value="${currentVal}" data-action-input="selectSwatch" data-arg="${path}">
  </div>`;
}

function setBuilderParam(path, value) {
  const parts = String(path).split('.');
  let obj = window[parts[0]];
  if (!obj) return;
  for (let i = 1; i < parts.length - 1; i++) obj = obj[parts[i]];
  obj[parts[parts.length - 1]] = value;
}

function selectOpt(val, el, path, parse) {
  if (parse === 'float') val = parseFloat(val);
  else if (parse === 'int') val = parseInt(val, 10);
  setBuilderParam(path, val);
  if (el && el.closest) {
    const grid = el.closest('.opt-grid');
    if (grid) grid.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('sel'));
    el.classList.add('sel');
  }
  buildRobot();
}

function selectSwatch(col, el, path) {
  setBuilderParam(path, col);
  if (el && el.closest) {
    const row = el.closest('.swatch-row');
    if (row) row.querySelectorAll('.swatch').forEach(s => s.classList.remove('sel'));
    if (row && el.classList.contains('swatch')) el.classList.add('sel');
  }
  buildRobot();
}

/* ═══════════════════════════════
   STEPS
═══════════════════════════════ */
let currentStep = 0;
const stepDone = new Array(16).fill(false);

const STEPS = [

/* 1 */ {
  title: 'Name Your Robot',
  tag: 'STEP 01 · IDENTITY',
  intro: `Every robot needs a name. R2-D2. WALL-E. Atlas. Optimus. A good name tells you something about what your robot does or how it behaves.`,
  boxes: [
    { t:'box-c', tx:'Real robots are often named after their job or design series ASIMO stands for "Advanced Step in Innovative MObility". Spot, Atlas and Stretch are all Boston Dynamics robots named for how they move.' },
    { t:'box-t', tx:'Keep it under 12 characters it looks best on the spec overlay.' },
  ],
  tasks: ['Enter a robot name', 'Press Apply to lock it in'],
  html() { return `<input class="name-input" id="robotName" aria-label="Robot name" maxlength="14" placeholder="E.G. UNIT-7" value="${R.name==='UNNAMED'?'':R.name}">`; },
  onApply() { R.name = document.getElementById('robotName')?.value?.trim().toUpperCase() || 'UNIT-7'; buildRobot(); sout('✅ ' + R.name + ' is registered. Now choose a head shape.'); document.getElementById('liveStatus').textContent = 'Named!'; }
},

/* 2 */ {
  title: 'Head Shape',
  tag: 'STEP 02 · HEAD UNIT',
  intro: `The head houses the sensors and "brain". A Dome looks friendly and classic. A Visor gives a sleek glowing eye-strip. A Box Head looks industrial. Round gives a smooth android look.`,
  boxes: [
    { t:'box-c', tx:'WALL-E has a binocular box head. Boston Dynamics\' Atlas barely has a "head" at all just a sensor box. R2-D2 has a dome. The shape gives a robot personality before it even moves.' },
    { t:'box-t', tx:'Try Visor for a sci-fi soldier look it adds a glowing eye-strip across the face.' },
  ],
  tasks: ['Choose a head shape'],
  html() {
    const o = `(function(v,el){R.headStyle=v;el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('head', [
      { val:'dome',    icon:'🛸', label:'Dome' },
      { val:'visor',   icon:'🕶️', label:'Visor' },
      { val:'box',     icon:'📦', label:'Box Head' },
      { val:'round',   icon:'⚪', label:'Round' },
      { val:'skull',   icon:'💀', label:'Skull' },
      { val:'cyclops', icon:'👁️', label:'Cyclops' },
      { val:'catears', icon:'🐱', label:'Cat Ears' },
    ], R.headStyle, o);
  },
  onApply() { buildRobot(); sout('Head: ' + R.headStyle + '. Looking sharp!'); document.getElementById('liveStatus').textContent = 'Head set!'; }
},

/* 3 */ {
  title: 'Body Type',
  tag: 'STEP 03 · CHASSIS',
  intro: `The torso houses the power core and main processors. Standard is a balanced box shape. Barrel is round and bulky like an industrial bot. Slim is narrow and agile.`,
  boxes: [
    { t:'box-c', tx:'A wider chassis can carry more battery and armour but is slower. A slim chassis is lighter and quicker industrial and service robots often use slim frames to fit through doorways.' },
  ],
  tasks: ['Choose a body type'],
  html() {
    const o = `(function(v,el){R.torsoStyle=v;el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('torso', [
      { val:'box',    icon:'📦', label:'Standard' },
      { val:'barrel', icon:'🛢️', label:'Barrel' },
      { val:'slim',   icon:'📏', label:'Slim' },
    ], R.torsoStyle, o);
  },
  onApply() { buildRobot(); sout('Chassis: ' + R.torsoStyle + ' torso fitted.'); document.getElementById('liveStatus').textContent = 'Chassis set!'; }
},

/* 4 */ {
  title: 'Body Height',
  tag: 'STEP 04 · SCALE',
  intro: `How tall is your robot? Compact robots are nimble and good at squeezing into small spaces. Standard is balanced. Heavy robots are intimidating, slow, and built for power.`,
  boxes: [
    { t:'box-c', tx:'Height affects how everything else looks arms, legs and the head all scale with body height. Taller robots look more imposing but can seem top-heavy on hover legs.' },
    { t:'box-t', tx:'Try Standard first you can always come back and change it.' },
  ],
  tasks: ['Pick a body height'],
  html() {
    const o = `(function(v,el){R.bodyHeight=parseFloat(v);el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('height', [
      { val:'0.9', icon:'📦', label:'Compact' },
      { val:'1.2', icon:'📦', label:'Standard' },
      { val:'1.5', icon:'📏', label:'Heavy' },
    ], String(R.bodyHeight), o);
  },
  onApply() { buildRobot(); sout('Body height set.'); document.getElementById('liveStatus').textContent = 'Height set!'; }
},

/* 5 */ {
  title: 'Chassis Colour',
  tag: 'STEP 05 · LIVERY',
  intro: `The main body colour. Greyand whiteare classic robotic colours, but your robot can be any colour you like. This will be the main colour on the torso, legs and arms.`,
  boxes: [
    { t:'box-t', tx:'Pick a bold colour you\'ll add a contrasting accent colour in the next step.' },
  ],
  tasks: ['Choose a chassis colour'],
  html() {
    const o = `(function(c,el){R.primaryCol=c;el?.closest('.swatch-row')?.querySelectorAll('.swatch').forEach(s=>s.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return swatchRow('pc', ['#9ca3af','#dc2626','#38bdf8','#4ade80','#a78bfa','#fb923c','#f5c842','#18181b'], R.primaryCol, o);
  },
  onApply() { buildRobot(); sout('Chassis colour applied!'); document.getElementById('liveStatus').textContent = 'Colour set!'; }
},

/* 6 */ {
  title: 'Accent Colour',
  tag: 'STEP 06 · CONTRAST',
  intro: `The accent colour appears on the shoulders, knees, hands and joints. A contrasting colour makes the robot look more designed and helps the moving parts stand out.`,
  boxes: [
    { t:'box-t', tx:'Classic combos: grey body + dark joints. Red body + black accents. Or try matching colours for a sleek monochrome look.' },
  ],
  tasks: ['Choose an accent colour'],
  html() {
    const o = `(function(c,el){R.secondaryCol=c;el?.closest('.swatch-row')?.querySelectorAll('.swatch').forEach(s=>s.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return swatchRow('sc', ['#374151','#18181b','#dc2626','#f5c842','#38bdf8','#4ade80','#a78bfa','#c0c0c0'], R.secondaryCol, o);
  },
  onApply() { buildRobot(); sout('Accent colour applied!'); document.getElementById('liveStatus').textContent = 'Colour set!'; }
},

/* 7 */ {
  title: 'Eye / Visor Glow',
  tag: 'STEP 07 · OPTICS',
  intro: `Choose the glow colour for your robot's eyes (and visor, if you picked one). Blue feels calm and helpful. Red feels aggressive. Green and purple feel more alien or futuristic.`,
  boxes: [
    { t:'box-c', tx:'In films, glowing red eyes almost always signal a villain robot think the Terminator while blue or green often signals a friendly helper. You can use this trick to give your robot instant personality.' },
    { t:'box-t', tx:'The glow gets brighter once you power up your robot in the final step!' },
  ],
  tasks: ['Pick an eye glow colour'],
  html() {
    const o = `(function(c,el){R.eyeCol=c;el?.closest('.swatch-row')?.querySelectorAll('.swatch').forEach(s=>s.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return swatchRow('ec', ['#38bdf8','#ef4444','#84cc16','#a78bfa','#fbbf24','#ffffff','#ff88ff','#4ade80'], R.eyeCol, o);
  },
  onApply() { buildRobot(); sout('Eye glow set to ' + R.eyeCol + '.'); document.getElementById('liveStatus').textContent = 'Eyes set!'; }
},

/* 8 */ {
  title: 'Arm Style',
  tag: 'STEP 08 · MANIPULATORS',
  intro: `What do the hands look like? Standard hands are simple and rounded good for general tasks. Claw Hands are mechanical pincers, great for gripping. Blaster Arms swap the hand for a built-in weapon.`,
  boxes: [
    { t:'box-c', tx:'Real robot "end effectors" (hand attachments) are chosen for the job warehouse robots use grippers or suction cups, while combat or industrial robots may use claws or specialised tools.' },
  ],
  tasks: ['Choose an arm/hand style'],
  html() {
    const o = `(function(v,el){R.armStyle=v;el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('arms', [
      { val:'straight', icon:'🦾‍♂️', label:'Standard' },
      { val:'claw',     icon:'🦾', label:'Claw Hands' },
      { val:'blaster',  icon:'🔫', label:'Blaster Arms' },
    ], R.armStyle, o);
  },
  onApply() { buildRobot(); sout('Arms: ' + R.armStyle + ' style fitted.'); document.getElementById('liveStatus').textContent = 'Arms set!'; }
},

/* 9 */ {
  title: 'Leg Style',
  tag: 'STEP 09 · LOCOMOTION',
  intro: `How does your robot move? Biped legs walk like a human great for stairs and rough ground. Tank Treads are stable and powerful but can't climb steps. Hover thrusters let it float above the ground entirely.`,
  boxes: [
    { t:'box-c', tx:'Boston Dynamics\' Atlas and Asimo use biped legs because legs can step over obstacles. Tanks and some Mars rovers use treads for stability on rough terrain. Hover propulsion only exists in fiction so far but it\'s a fan favourite!' },
    { t:'box-t', tx:'Tank treads and hover thrusters both look great with the Heavy body size from Step 4.' },
  ],
  tasks: ['Choose a leg/locomotion style', 'See how it changes the stance'],
  html() {
    const o = `(function(v,el){R.legStyle=v;el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('legs', [
      { val:'biped', icon:'🚶', label:'Biped' },
      { val:'tank',  icon:'🚜', label:'Tank Treads' },
      { val:'hover', icon:'🛸', label:'Hover' },
    ], R.legStyle, o);
  },
  onApply() { buildRobot(); sout('Legs: ' + R.legStyle + ' locomotion fitted.'); document.getElementById('liveStatus').textContent = 'Legs set!'; }
},

/* 10 */ {
  title: 'Antenna',
  tag: 'STEP 10 · COMMS',
  intro: `Add an antenna to the top of the head a classic robot communications array, used for sending and receiving radio signals.`,
  boxes: [
    { t:'box-t', tx:'An antenna with a glowing tip adds a nice extra light source that matches your eye colour.' },
  ],
  tasks: ['Toggle the antenna on or off'],
  html() {
    return `<div style="display:flex;align-items:center;gap:12px;padding:10px 0">
      <span style="font-size:.82rem;color:var(--muted)">Antenna:</span>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)">
        <input type="checkbox" ${R.antenna?'checked':''} style="width:18px;height:18px;accent-color:var(--acc)" data-param="R.antenna" data-parse="checked" data-rebuild="buildRobot">
        Fit a communications antenna
      </label>
    </div>`;
  },
  onApply() { buildRobot(); sout(R.antenna ? '📡 Antenna fitted receiving signal.' : 'No antenna, offline unit.'); document.getElementById('liveStatus').textContent = R.antenna ? 'Antenna fitted!' : 'No antenna'; }
},

/* 11 */ {
  title: 'Shoulder Armor',
  tag: 'STEP 11 · PROTECTION',
  intro: `Add chunky armour plates over the shoulders. They protect the shoulder joints the most vulnerable part of any robot arm and give a bulkier, tougher silhouette.`,
  boxes: [
    { t:'box-c', tx:'Shoulder joints take huge stress every time an arm lifts something. Armouring them is common on combat and heavy-industrial robot designs.' },
  ],
  tasks: ['Toggle shoulder armour on or off'],
  html() {
    return `<div style="display:flex;align-items:center;gap:12px;padding:10px 0">
      <span style="font-size:.82rem;color:var(--muted)">Shoulder Armor:</span>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)">
        <input type="checkbox" ${R.shoulderPads?'checked':''} style="width:18px;height:18px;accent-color:var(--acc)" data-param="R.shoulderPads" data-parse="checked" data-rebuild="buildRobot">
        Fit shoulder armour plates
      </label>
    </div>`;
  },
  onApply() { buildRobot(); sout(R.shoulderPads ? '🛡️ Shoulder armour fitted.' : 'No shoulder armour, lighter build.'); document.getElementById('liveStatus').textContent = R.shoulderPads ? 'Armour fitted!' : 'No armour'; }
},

/* 12 */ {
  title: 'Backpack',
  tag: 'STEP 12 · UTILITY',
  intro: `Choose a backpack module. A Jetpack adds twin thrusters with a glowing exhaust for extra mobility. A Cargo Pod gives your robot a storage container for carrying equipment. Or leave the back clear.`,
  boxes: [
    { t:'box-t', tx:'The jetpack flames will glow brighter once you power up your robot at the end.' },
  ],
  tasks: ['Choose a backpack module or none'],
  html() {
    const o = `(function(v,el){R.backpack=v;el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('backpack', [
      { val:'none',    icon:'❌', label:'None' },
      { val:'jetpack', icon:'🚀', label:'Jetpack' },
      { val:'cargo',   icon:'📦', label:'Cargo Pod' },
    ], R.backpack, o);
  },
  onApply() { buildRobot(); sout(R.backpack === 'none' ? 'No backpack, clean profile.' : 'Backpack: ' + R.backpack + ' fitted.'); document.getElementById('liveStatus').textContent = 'Backpack set!'; }
},

/* 13 */ {
  title: 'Chest Reactor',
  tag: 'STEP 13 · POWER CORE',
  intro: `Add a glowing reactor panel to the chest a power core that lights up in your eye-glow colour. It's the classic "heart" of a robot.`,
  boxes: [
    { t:'box-c', tx:'A visible power core is a common sci-fi design choice it shows the robot is alive and powered, and gives a clear "weak point" for storytelling.' },
  ],
  tasks: ['Toggle the chest reactor on or off'],
  html() {
    return `<div style="display:flex;align-items:center;gap:12px;padding:10px 0">
      <span style="font-size:.82rem;color:var(--muted)">Chest Reactor:</span>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:.85rem;color:var(--text)">
        <input type="checkbox" ${R.chestPanel?'checked':''} style="width:18px;height:18px;accent-color:var(--acc)" data-param="R.chestPanel" data-parse="checked" data-rebuild="buildRobot">
        Fit a glowing chest reactor
      </label>
    </div>`;
  },
  onApply() { buildRobot(); sout(R.chestPanel ? '⚡ Chest reactor online.' : 'No chest reactor.'); document.getElementById('liveStatus').textContent = R.chestPanel ? 'Reactor fitted!' : 'No reactor'; }
},

/* 14 */ {
  title: 'Weapon',
  tag: 'STEP 14 · ARMAMENT',
  intro: `Equip a weapon. A Blaster attaches to the right arm with a glowing muzzle. A Sword is a long blade for melee combat. A Shield protects the left arm. Or stay unarmed.`,
  boxes: [
    { t:'box-t', tx:'Combine a Shield with Claw Hands for a defensive bodyguard look, or a Sword with Blaster Arms for an all-out combat unit.' },
  ],
  tasks: ['Choose a weapon or stay unarmed'],
  html() {
    const o = `(function(v,el){R.weapon=v;el?.closest('.opt-grid')?.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return opts('weapon', [
      { val:'none',    icon:'🚫', label:'Unarmed' },
      { val:'blaster', icon:'🔫', label:'Blaster' },
      { val:'sword',   icon:'⚔️', label:'Sword' },
      { val:'shield',  icon:'🛡️', label:'Shield' },
    ], R.weapon, o);
  },
  onApply() { buildRobot(); sout(R.weapon === 'none' ? 'Unarmed configuration.' : 'Weapon equipped: ' + R.weapon + '.'); document.getElementById('liveStatus').textContent = 'Weapon set!'; }
},

/* 15 */ {
  title: 'Stripe Decal',
  tag: 'STEP 15 · MARKINGS',
  intro: `Add a stripe band around the torso a paint marking used to show a robot's faction, unit number, or just for style.`,
  boxes: [
    { t:'box-t', tx:'A bright stripe in your eye-glow colour ties the whole design together.' },
  ],
  tasks: ['Toggle the stripe on/off', 'Choose a stripe colour'],
  html() {
    const o = `(function(c,el){R.stripeCol=c;el?.closest('.swatch-row')?.querySelectorAll('.swatch').forEach(s=>s.classList.remove('sel'));if(el)el.classList.add('sel');buildRobot();})`;
    return `<div style="display:flex;align-items:center;gap:9px;margin:8px 0">
      <span style="font-size:.78rem;color:var(--muted)">Stripe:</span>
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:.78rem;color:var(--text)">
        <input type="checkbox" ${R.stripeOn?'checked':''} style="width:16px;height:16px;accent-color:var(--acc)" data-param="R.stripeOn" data-parse="checked" data-rebuild="buildRobot">
        Show stripe band
      </label>
    </div>` + swatchRow('stc', ['#f5c842','#38bdf8','#4ade80','#dc2626','#a78bfa','#ffffff','#fb923c','#84cc16'], R.stripeCol, o);
  },
  onApply() { buildRobot(); sout(R.stripeOn ? '🎨 Stripe added in ' + R.stripeCol : 'No stripe, clean chassis.'); document.getElementById('liveStatus').textContent = 'Markings set!'; }
},

/* 16 */ {
  title: 'Power Up!',
  tag: 'STEP 16 · ACTIVATION',
  intro: `All systems are ready. Hit the power button to bring your robot to life its eyes will glow brighter, the reactor will pulse, and it will start scanning the room.`,
  boxes: [
    { t:'box-r', tx: 'Initialising… Power core online. Optics calibrated. Servos active. Your robot is awake.' },
    { t:'box-c', tx: 'A complete robot needs: a head (sensors), a torso (power and processing), arms (manipulation), legs (locomotion), and a power source. You\'ve built all of them.' },
    { t:'box-t', tx: 'Hit ⬇ the Export button in the header to download your robot as an OBJ, GLB or STL file, open it in Blender, MeshLab, or any 3D app. Hit ⚡ Quick Buildto reset and try a completely different design.' },
  ],
  tasks: ['Press Power Up and watch it activate!'],
  html() {
    return `<div style="text-align:center;padding:8px 0">
      <div style="font-size:2.4rem;margin-bottom:7px">🤖</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:1.5rem;color:var(--acc-lt);letter-spacing:.1em;margin-bottom:6px">${R.name || 'YOUR ROBOT'}</div>
      <div style="font-size:.76rem;color:var(--muted);margin-bottom:14px;line-height:1.7">All systems nominal.<br>Ready for activation.</div>
    </div>
    <button class="run-btn" style="font-size:1rem;padding:12px" data-action="applyStep" data-arg="${currentStep}">⚡ INITIATE, POWER UP!</button>`;
  },
  onApply() { powerUp(); }
},

];

function powerUp() {
  R.activated = true;
  if(window.builderTrack)builderTrack('activate');
  buildRobot();
  spawnParticles();
  sout('⚡ POWER UP! ' + (R.name || 'ROBOT') + ' is online!');
  document.getElementById('liveStatus').textContent = 'ONLINE! 🤖';
  document.getElementById('sceneHint').textContent = 'Drag to orbit your active robot';
  stepDone[STEPS.length - 1] = true;
  updateProgress();
  renderStep();
}

function go(i) {
  if (i < 0 || i >= STEPS.length) return;
  currentStep = i;
  renderStep();
  updateProgress();
  const items = document.querySelectorAll('.si');
  if (items[i]) items[i].scrollIntoView({ block: 'nearest' });
  document.getElementById('navPrev').disabled = (i === 0);
  document.getElementById('navNext').disabled = (i === STEPS.length - 1);
  toast(STEPS[i].title);
}

function renderStep() {
  const s = STEPS[currentStep];
  const body = document.getElementById('stepBody');
  let html = `<div class="step-tag">${s.tag}</div>
    <div class="step-title">${s.title}</div>
    <div class="step-intro">${s.intro}</div>`;
  (s.boxes || []).forEach(b => { html += `<div class="box ${b.t}">${b.tx}</div>`; });
  const stepHtml = s.html ? s.html() : '';
  html += stepHtml;
  if (s.tasks) {
    html += `<div class="task-list">${s.tasks.map(t => {
      const done = stepDone[currentStep];
      return `<div class="task-item${done?' done':''}"><div class="task-dot"></div>${t}</div>`;
    }).join('')}</div>`;
  }
  // Add apply button unless the step provides its own run-btn
  if (!stepHtml.includes('run-btn')) {
    html += `<button class="run-btn" data-action="applyStep" data-arg="${currentStep}">⚙️ Apply to Robot</button>`;
  }
  body.innerHTML = html;
  document.querySelectorAll('.si').forEach((el, i) => el.classList.toggle('active', i === currentStep));
}

function applyStep(i) {
  STEPS[i].onApply();
  stepDone[i] = true;
  renderStep();
  updateProgress();
}

function updateProgress() {
  const done = stepDone.filter(Boolean).length;
  const pct = Math.max(3, Math.round((done / STEPS.length) * 100));
  document.getElementById('progFill').style.width = pct + '%';
  document.getElementById('progCt').textContent = done + ' / ' + STEPS.length + ' steps';
  document.querySelectorAll('.si').forEach((el, i) => {
    el.classList.toggle('done', stepDone[i]);
    el.classList.toggle('active', i === currentStep);
    const sn = el.querySelector('.sn');
    if (sn) sn.textContent = stepDone[i] ? '✓' : (i + 1);
  });
}

function quickBuild() {
  R.name = 'UNIT-7'; R.headStyle = 'visor'; R.torsoStyle = 'box'; R.bodyHeight = 1.2;
  R.primaryCol = '#9ca3af'; R.secondaryCol = '#374151'; R.eyeCol = '#38bdf8';
  R.armStyle = 'claw'; R.legStyle = 'biped'; R.antenna = true; R.shoulderPads = true;
  R.backpack = 'jetpack'; R.chestPanel = true; R.weapon = 'blaster';
  R.stripeOn = true; R.stripeCol = '#f5c842';
  R.activated = false;
  buildRobot();
  sout('\u26a1 Quick build: UNIT-7 is ready. Press Power Up at Step 16!');
  document.getElementById('liveStatus').textContent = 'Quick build active!';
  toast('Quick build: UNIT-7 loaded!');
}

// STATE HOOKS (for share/undo)
window._builderGetState = function() { return { params: { ...R }, step: currentStep }; };
window._builderApplyState = function(s) {
  if (s.params) Object.assign(R, s.params);
  if (typeof s.step === 'number') currentStep = s.step;
  buildRobot(); renderStep(); updateProgress(); syncRightBar(); updateStats();
  if (window.builderScheduleAutoSave) builderScheduleAutoSave();
};

// ---------------------------------------
// TOAST NOTIFICATIONS
// ---------------------------------------
function toast(m) {
  let t = document.getElementById('robotToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'robotToast';
    t.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);background:rgba(7,11,18,.92);border:1px solid rgba(56,189,248,.35);padding:8px 22px;font-family:Bebas Neue,sans-serif;font-size:.9rem;letter-spacing:.06em;color:var(--acc-lt);border-radius:8px;pointer-events:none;opacity:0;transition:opacity .3s;z-index:200;white-space:nowrap';
    document.body.appendChild(t);
  }
  t.textContent = m;
  t.style.opacity = '1';
  clearTimeout(t._h);
  t._h = setTimeout(() => { t.style.opacity = '0'; }, 1800);
}

// ---------------------------------------
// SAVE / LOAD
// ---------------------------------------
function getSaves() { try { return JSON.parse(localStorage.getItem('robotSaves') || '{}'); } catch { return {}; } }
function setSaves(s) { localStorage.setItem('robotSaves', JSON.stringify(s)); }

function openSaveModal() {
  const modal = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  if (!modal || !content) return;
  content.innerHTML = `<h2 style="font-family:Bebas Neue,sans-serif;color:var(--acc-lt);margin-bottom:12px">Save Robot</h2><input type="text" id="robotSaveName" placeholder="Name your robot..." style="width:100%;padding:8px 12px;background:var(--bg3);border:1px solid rgba(56,189,248,.3);border-radius:7px;color:var(--acc-lt);font-family:Bebas Neue,sans-serif;font-size:1rem;letter-spacing:.06em;outline:none;margin-bottom:12px"><div style="display:flex;gap:8px;justify-content:flex-end"><button data-on="closeModal" data-on-plain style="padding:7px 16px;background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:6px;cursor:pointer;font-size:.8rem">Cancel</button><button data-action="doRobotSave" style="padding:7px 16px;background:var(--acc);color:#07101a;border:none;border-radius:6px;cursor:pointer;font-family:Bebas Neue,sans-serif;font-size:.85rem;letter-spacing:.06em">Save</button></div>`;
  modal.classList.add('open');
  setTimeout(() => { const inp = document.getElementById('robotSaveName'); if (inp) inp.focus(); }, 100);
}

function openLoadModal() {
  const modal = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  if (!modal || !content) return;
  const sv = getSaves(), ks = Object.keys(sv);
  let h = '';
  if (!ks.length) h = '<p style="color:var(--muted);font-size:.8rem;padding:8px 0">No saved robots yet.</p>';
  else h = '<div style="max-height:180px;overflow-y:auto;margin-bottom:12px">' + ks.map(k => {
    const d = new Date(sv[k].date).toLocaleDateString();
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 8px;border-bottom:1px solid var(--border);cursor:pointer;transition:background .2s" data-hover="background:rgba(56,189,248,.05)" data-hover-out="background:transparent" data-action="doRobotLoad" data-arg="${k.replace(/'/g, '&#39;')}"><div><div style="font-size:.82rem;color:var(--text)">${k}</div><div style="font-family:JetBrains Mono,monospace;font-size:.55rem;color:var(--muted)">${d}</div></div><button data-action="doRobotDel" data-arg="${k.replace(/'/g, '&#39;')}" data-stop style="background:none;border:none;color:#f87171;cursor:pointer;font-size:.9rem;padding:2px 5px">\u2715</button></div>`;
  }).join('') + '</div>';
  content.innerHTML = `<h2 style="font-family:Bebas Neue,sans-serif;color:var(--acc-lt);margin-bottom:12px">Load Robot</h2>${h}<div style="display:flex;justify-content:flex-end"><button data-on="closeModal" data-on-plain style="padding:7px 16px;background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:6px;cursor:pointer;font-size:.8rem">Close</button></div>`;
  modal.classList.add('open');
}

function closeModal() {
  const modal = document.getElementById('modalOverlay');
  if (modal) modal.classList.remove('open');
}

function doRobotSave() {
  const inp = document.getElementById('robotSaveName');
  if (!inp) return;
  const n = inp.value.trim();
  if (!n) return;
  const sv = getSaves();
  sv[n] = { params: { ...R }, step: currentStep, date: Date.now() };
  setSaves(sv);
  closeModal();
  if(window.builderTrack)builderTrack('save');
  toast('Robot saved!');
}

function doRobotLoad(n) {
  const sv = getSaves();
  if (!sv[n]) return;
  Object.assign(R, sv[n].params);
  currentStep = sv[n].step || 0;
  closeModal();
  buildRobot();
  renderStep();
  updateProgress();
  syncRightBar();
  toast('Loaded: ' + n);
}

function doRobotDel(n) {
  const sv = getSaves();
  delete sv[n];
  setSaves(sv);
  openLoadModal();
}

// ---------------------------------------
// KEYBOARD NAVIGATION
// ---------------------------------------
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); if (currentStep < STEPS.length - 1) go(currentStep + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); if (currentStep > 0) go(currentStep - 1); }
  if (e.key === 'Escape') closeModal();
});

function init() {
  const listEl = document.getElementById('stepList');
  STEPS.forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'si' + (i === 0 ? ' active' : '');
    item.innerHTML = `<div class="sn">${i + 1}</div><div class="sl">${s.title}</div>`;
    item.onclick = () => go(i);
    listEl.appendChild(item);
  });

  document.getElementById('navPrev').disabled = true;
  document.getElementById('navNext').disabled = false;

  buildRobot();
  renderStep();
  updateSpecCard();
  syncRightBar();
  // Modal click-to-close
  const modal = document.getElementById('modalOverlay');
  if (modal) modal.addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();

/* -------------------------------
   TEMPLATES + EXPORT
   Both are shared modules. This block only says where the model lives, so
   the dialog always reads the model that is actually on screen.
------------------------------- */
const ROBOT_TEMPLATES = [
  { id: 'unit7', emoji: '🤖', name: 'UNIT-7', note: 'Visor head, claw arms and a jetpack  -  the quick-build star.',
    data: { name: 'UNIT-7', headStyle: 'visor', torsoStyle: 'box', bodyHeight: 1.2, primaryCol: '#9ca3af', secondaryCol: '#374151', eyeCol: '#38bdf8', armStyle: 'claw', legStyle: 'biped', antenna: true, shoulderPads: true, backpack: 'jetpack', chestPanel: true, weapon: 'blaster', stripeOn: true, stripeCol: '#f5c842', activated: false } },
  { id: 'scout', emoji: '🔭', name: 'Scout', note: 'Light dome head, straight arms  -  quick to print.',
    data: { name: 'SCOUT', headStyle: 'dome', torsoStyle: 'box', bodyHeight: 1.0, primaryCol: '#e5e7eb', secondaryCol: '#6b7280', eyeCol: '#22c55e', armStyle: 'straight', legStyle: 'biped', antenna: false, shoulderPads: false, backpack: 'none', chestPanel: false, weapon: 'none', stripeOn: true, stripeCol: '#22c55e', activated: false } },
  { id: 'titan', emoji: '🦾', name: 'Titan', note: 'Tank treads, cannon and heavy plating.',
    data: { name: 'TITAN', headStyle: 'dome', torsoStyle: 'heavy', bodyHeight: 1.4, primaryCol: '#4b5563', secondaryCol: '#1f2937', eyeCol: '#ef4444', armStyle: 'cannon', legStyle: 'tank', antenna: true, shoulderPads: true, backpack: 'none', chestPanel: true, weapon: 'cannon', stripeOn: true, stripeCol: '#ef4444', activated: false } },
  { id: 'sentry', emoji: '🛡️', name: 'Sentry', note: 'Box head, shield arm and biped legs.',
    data: { name: 'SENTRY', headStyle: 'box', torsoStyle: 'box', bodyHeight: 1.3, primaryCol: '#fbbf24', secondaryCol: '#92400e', eyeCol: '#38bdf8', armStyle: 'shield', legStyle: 'biped', antenna: false, shoulderPads: true, backpack: 'none', chestPanel: true, weapon: 'none', stripeOn: false, stripeCol: '#fbbf24', activated: false } },
  { id: 'jetter', emoji: '🚀', name: 'Jetter', note: 'Jetpack, visor and claw  -  built for the sky.',
    data: { name: 'JETTER', headStyle: 'visor', torsoStyle: 'slim', bodyHeight: 1.1, primaryCol: '#38bdf8', secondaryCol: '#0c4a6e', eyeCol: '#f5c842', armStyle: 'claw', legStyle: 'biped', antenna: true, shoulderPads: false, backpack: 'jetpack', chestPanel: true, weapon: 'blaster', stripeOn: true, stripeCol: '#ffffff', activated: false } },
  { id: 'bulwark', emoji: '⚙️', name: 'Bulwark', note: 'Heavy torso, straight arms and quadruped stance.',
    data: { name: 'BULWARK', headStyle: 'dome', torsoStyle: 'heavy', bodyHeight: 1.2, primaryCol: '#a3a3a3', secondaryCol: '#52525b', eyeCol: '#a78bfa', armStyle: 'straight', legStyle: 'quad', antenna: false, shoulderPads: true, backpack: 'none', chestPanel: true, weapon: 'none', stripeOn: true, stripeCol: '#a78bfa', activated: false } }
];

function loadRobotTemplate(t) {
  Object.assign(R, t.data, { activated: false });
  buildRobot(); updateStats(); updateSpecCard(); syncRightBar();
  sout('Template loaded: ' + t.data.name + '. Change anything, then export.');
  toast('Template: ' + t.data.name);
  if (window.builderTrack) builderTrack('quick_build');
}

if (window.BuilderTemplates) {
  BuilderTemplates.install({
    mount: '.hdr-right',
    templates: ROBOT_TEMPLATES.map(function (t) { return { id: t.id, emoji: t.emoji, name: t.name, note: t.note, apply: function () { loadRobotTemplate(t); } }; }),
    random: randomRobot,
    onApply: function () { if (typeof go === 'function') go(0); else if (typeof renderStep === 'function') renderStep(); }
  });
}
window._builderSetState = window._builderSetState || window._builderApplyState;
if (window.JVExporter) {
  JVExporter.installUI({
    tool: 'Robot Builder',
    units: 'm',
    accent: '#38bdf8',
    getGroup: function () { return robotGroup; },
    getName: function () { return (window.R && R.name && R.name !== 'UNNAMED') ? R.name : 'robot'; },
    say: sout,
    png: downloadPNG,
    track: function () { if (window.builderTrack) window.builderTrack.apply(null, arguments); }
  });
}
function goPrev(){go(currentStep-1)}
function goNext(){applyStep(currentStep);go(currentStep+1)}

  try { window.randomRobot = randomRobot; } catch (e) { /* not a local handler */ }
  try { window.downloadPNG = downloadPNG; } catch (e) { /* not a local handler */ }
  try { window.showProfileCard = showProfileCard; } catch (e) { /* not a local handler */ }
  try { window.downloadRobot = downloadRobot; } catch (e) { /* not a local handler */ }
  try { window.openSaveModal = openSaveModal; } catch (e) { /* not a local handler */ }
  try { window.openLoadModal = openLoadModal; } catch (e) { /* not a local handler */ }
  try { window.quickBuild = quickBuild; } catch (e) { /* not a local handler */ }
  try { window.goPrev = goPrev; } catch (e) { /* not a local handler */ }
  try { window.goNext = goNext; } catch (e) { /* not a local handler */ }
  try { window.applyPreset = applyPreset; } catch (e) { /* not a local handler */ }
  try { window.powerUp = powerUp; } catch (e) { /* not a local handler */ }
  try { window.closeModal = closeModal; } catch (e) { /* not a local handler */ }
  try { window.selectOpt = selectOpt; } catch (e) { /* not a local handler */ }
  try { window.selectSwatch = selectSwatch; } catch (e) { /* not a local handler */ }
  try { window.applyStep = applyStep; } catch (e) { /* not a local handler */ }
  try { window.doRobotSave = doRobotSave; } catch (e) { /* not a local handler */ }
  try { window.doRobotLoad = doRobotLoad; } catch (e) { /* not a local handler */ }
  try { window.doRobotDel = doRobotDel; } catch (e) { /* not a local handler */ }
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
    try { delete window.randomRobot; } catch (e) {}
    try { delete window.downloadPNG; } catch (e) {}
    try { delete window.showProfileCard; } catch (e) {}
    try { delete window.downloadRobot; } catch (e) {}
    try { delete window.openSaveModal; } catch (e) {}
    try { delete window.openLoadModal; } catch (e) {}
    try { delete window.quickBuild; } catch (e) {}
    try { delete window.goPrev; } catch (e) {}
    try { delete window.goNext; } catch (e) {}
    try { delete window.applyPreset; } catch (e) {}
    try { delete window.powerUp; } catch (e) {}
    try { delete window.closeModal; } catch (e) {}
    try { delete window.selectOpt; } catch (e) {}
    try { delete window.selectSwatch; } catch (e) {}
    try { delete window.applyStep; } catch (e) {}
    try { delete window.doRobotSave; } catch (e) {}
    try { delete window.doRobotLoad; } catch (e) {}
    try { delete window.doRobotDel; } catch (e) {}
    try { delete window.R; } catch (e) {}
    stage.remove();
    sheet.remove();
  };
}
