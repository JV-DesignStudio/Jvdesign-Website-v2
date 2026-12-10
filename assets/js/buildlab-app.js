/* BuildLab app module, extracted from tools/buildlab.html for caching (A3252/A3276).
   Edit this file, not an inline block in the HTML. CSP allows same-origin module scripts. */

import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CSM } from 'three/addons/csm/CSM.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
// Attach BVH to THREE for accelerated raycast
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
// expose for inline handlers and non-module scripts
window.THREE = THREE;
window.CSM = CSM;
window.TransformControls = TransformControls;

// -------------------------------------------------------
// STATE
// -------------------------------------------------------
let scene, camera, renderer, raycaster, pointer;
let perspCamera = null, orthoCamera = null, orthoMode = false, viewAspect = 1.5;
let multiPivot = null, multiStart = null;
let csm = null;
let rendererKind = 'webgl';

function updateRendererBadge(capability) {
  window._webgpuCapability = capability;
  window._buildLabRenderer = rendererKind;
  const el = document.getElementById('rendererBadge');
  if (!el) return;
  el.textContent = rendererKind === 'webgpu' ? 'WebGPU' : 'WebGL';
  el.title = rendererKind === 'webgpu'
    ? 'WebGPU renderer active (larger scenes, compute ready). Click for WebGL.'
    : (capability && capability.supported
      ? 'WebGL renderer. WebGPU is available - click to switch.'
      : 'WebGL renderer' + (capability && capability.reason ? ' - ' + capability.reason : ''));
  el.setAttribute('data-renderer', rendererKind);
}

function rendererCapability() {
  return { kind: rendererKind, capability: window._webgpuCapability || null };
}

// Feature-detected renderer choice. WebGPU is used only when an adapter is
// available and the vendored WebGPURenderer starts; any failure keeps the
// proven WebGL path so school devices never lose the tool.
async function chooseRenderer(opts) {
  let capability = { supported: false, reason: 'WebGL fallback' };
  const params = new URLSearchParams(location.search);
  const forced = params.get('webgpu');
  let stored = null;
  try { stored = localStorage.getItem('buildlab_renderer'); } catch (e) {}
  const wantGpu = forced === '1' || (forced !== '0' && stored === 'webgpu');
  const waitMs = forced === '1' ? 8000 : 2500;
  if (wantGpu) {
    try {
      if (!(navigator.gpu && navigator.gpu.requestAdapter)) throw new Error('No WebGPU');
      const adapter = await Promise.race([
        navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
        new Promise(resolve => setTimeout(() => resolve(null), waitMs))
      ]);
      if (!adapter) throw new Error('No adapter');
      const mod = await import('/assets/vendor/three-0.160.0/build/three.webgpu.bundle.js');
      const GPURenderer = mod.default || mod.WebGPURenderer;
      const gpuRenderer = new GPURenderer(opts);
      await gpuRenderer.init();
      rendererKind = 'webgpu';
      capability = { supported: true, reason: 'WebGPU renderer active' };
      return { renderer: gpuRenderer, kind: 'webgpu', capability };
    } catch (error) {
      capability = { supported: false, reason: 'WebGPU unavailable; using WebGL' };
      try { localStorage.removeItem('buildlab_renderer'); } catch (e) {}
      console.warn('BuildLab WebGPU path unavailable:', error);
    }
  } else {
    capability = navigator.gpu
      ? { supported: true, reason: 'WebGPU ready; click the badge to switch' }
      : { supported: false, reason: 'WebGL (no WebGPU)' };
  }
  rendererKind = 'webgl';
  return { renderer: new THREE.WebGLRenderer(opts), kind: 'webgl', capability };
}

function toggleRendererPath() {
  if (rendererKind === 'webgpu') {
    try { localStorage.removeItem('buildlab_renderer'); } catch (e) {}
  } else {
    try { localStorage.setItem('buildlab_renderer', 'webgpu'); } catch (e) {}
  }
  location.reload();
}
let blocks = []; // {mesh, data:{x,y,z,w,h,d,colour,shape,rot}}
let currentTool = 'add';
let measurePoints = [];
let measureVisual = null;
let mobileMulti = false;
let currentColour = '#e94560';
let currentShape = 'box';
let selectedBlock = null;
let selectedBlocks = []; // multi-select array
let humanScaleRef = null;
let humanScaleOn = localStorage.getItem('buildlab_human_scale') === '1';
// Walk mode (A2729): first-person scale check with gravity and block collision.
let walkMode = false;
let walkPlayer = null;
let walkKeys = new Set();
let walkYaw = 0, walkPitch = 0, walkLast = 0, walkTouchX = 0, walkTouchY = 0, walkLookDrag = null;
let walkBoxes = [];
let clipboard = []; // for copy/paste
let buildName = 'My Build';
let toastTimer = null;
const materialCache = new Map();
function getPooledMaterial(colour, metalness=0.1, roughness=0.55, opacity=1) {
  const key = colour + '|' + metalness.toFixed(2) + '|' + roughness.toFixed(2) + '|' + opacity.toFixed(2);
  let m = materialCache.get(key);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colour),
    roughness: roughness,
    metalness: metalness,
    transparent: opacity < 1,
    opacity: opacity,
    polygonOffset: false
  });
  m.name = 'mat_' + String(colour).replace('#', '');
  // BVH: compute bounds for raycast acceleration
  // (geometry bounds are per-shape, not material)
  materialCache.set(key, m);
  return m;
}

// Instanced rendering. The logical block meshes stay the source of truth for
// selection, export and walk mode; repeated identical blocks are drawn through
// one InstancedMesh per geometry/material so weak GPUs skip thousands of draw
// calls. Small scenes keep normal meshes.
const INSTANCE_THRESHOLD = 120;
let instancedLayer = null;
let instancedHidden = new Set();
let instancingEnabled = true;
try { instancingEnabled = localStorage.getItem('buildlab_instancing') !== '0'; } catch (e) {}
let _instanceTimer = null;
window._instanceStats = { batches: 0, hidden: 0, blocks: 0 };

function markInstancesDirty() {
  if (!scene) return;
  if (_instanceTimer) return;
  _instanceTimer = setTimeout(() => { _instanceTimer = null; rebuildInstancedLayer(); }, 80);
}

function rebuildInstancedLayer() {
  if (!scene || !instancedLayer) return;
  instancedHidden.forEach(mesh => {
    if (mesh && mesh.parent) mesh.visible = !mesh.userData.hidden;
  });
  instancedHidden.clear();
  instancedLayer.children.slice().forEach(child => {
    instancedLayer.remove(child);
    if (child.dispose) { try { child.dispose(); } catch (e) {} }
  });
  if (!instancingEnabled || blocks.length < INSTANCE_THRESHOLD) {
    window._instanceStats = { batches: 0, hidden: 0, blocks: blocks.length };
    requestRender();
    return;
  }
  const skip = new Set(selectedBlocks);
  if (selectedBlock) skip.add(selectedBlock);
  const buckets = new Map();
  blocks.forEach(mesh => {
    const d = mesh.userData;
    if (d.isImported || d.hidden || mesh.parent !== scene || skip.has(mesh)) return;
    const metal = d.metalness !== undefined ? d.metalness : (mesh.material ? (mesh.material.metalness || 0) : 0.1);
    const rough = d.roughness !== undefined ? d.roughness : (mesh.material && mesh.material.roughness !== undefined ? mesh.material.roughness : 0.55);
    const opacity = d.opacity !== undefined ? d.opacity : 1;
    const key = [d.shape || 'box', d.w || 1, d.h || 1, d.d || 1, d.colour || '', metal, rough, opacity].join('|');
    let bucket = buckets.get(key);
    if (!bucket) { bucket = []; buckets.set(key, bucket); }
    bucket.push(mesh);
  });
  let batches = 0;
  buckets.forEach(list => {
    if (list.length < 2) return;
    const first = list[0];
    const inst = new THREE.InstancedMesh(first.geometry, first.material, list.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    list.forEach((mesh, i) => {
      mesh.updateWorldMatrix(true, false);
      inst.setMatrixAt(i, mesh.matrixWorld);
      mesh.visible = false;
      instancedHidden.add(mesh);
    });
    inst.instanceMatrix.needsUpdate = true;
    instancedLayer.add(inst);
    batches++;
  });
  window._instanceStats = { batches, hidden: instancedHidden.size, blocks: blocks.length };
  requestRender();
}

function setInstancingEnabled(on) {
  instancingEnabled = !!on;
  try { localStorage.setItem('buildlab_instancing', instancingEnabled ? '1' : '0'); } catch (e) {}
  rebuildInstancedLayer();
}

// Gizmo/Transform controls
let transformControls = null;
let gizmoMode = 'translate'; // translate, rotate, scale
let isMobileRender = false; // set in init(); gates gizmos, shadows, antialias
let fastMode = localStorage.getItem('buildlab_fastmode') === '1';
let spaceHeld = false;
let hoveredBlock = null;
let dragAction = null;       // 'paint' | 'delete' while the mouse is held
let dragActionPushed = false;
let _actionDidHit = false;
let _cameraHelpTimer = null;

// Orbit controls state
let isRightDrag = false, isMidDrag = false;
let prevMX = 0, prevMY = 0;
let camTheta = 0.6, camPhi = 0.8, camDist = 18;
let camTarget = null;
// Zoom range. The old 3..60 clamp made big builds hard to inspect and let the
// camera slip so close that a wheel notch threw the view across the scene.
const CAM_MIN_DIST = 2.5, CAM_MAX_DIST = 60;
function clampCamDist(value) {
  return Math.max(CAM_MIN_DIST, Math.min(CAM_MAX_DIST, value));
}

// Grid & snap
let GRID = 1;
const ROTATION_SNAP = Math.PI / 12; // 15 degrees
let _shiftSnapBypass = false;

function updateGizmoSnaps() {
  if (!transformControls) return;
  const grid = GRID > 0 ? GRID : null;
  transformControls.translationSnap = _shiftSnapBypass ? null : grid;
  transformControls.rotationSnap = _shiftSnapBypass ? null : ROTATION_SNAP;
  transformControls.scaleSnap = _shiftSnapBypass ? null : 0.1;
}

function gizmoSnapState() {
  return {
    grid: GRID,
    bypass: _shiftSnapBypass,
    translation: transformControls ? transformControls.translationSnap : null,
    rotation: transformControls ? transformControls.rotationSnap : null,
    scale: transformControls ? transformControls.scaleSnap : null
  };
}

function setGridSize(val) {
  GRID = parseFloat(val);
  document.getElementById('gridSizeVal').textContent = GRID > 0 ? GRID : 'Off';
  updateGizmoSnaps();
  toast('Grid snap: ' + (GRID > 0 ? GRID : 'Off'));
}

// Older school machines can drop to a low-cost render path in one tap.
function applyFastMode(on, silent) {
  fastMode = !!on;
  try { localStorage.setItem('buildlab_fastmode', fastMode ? '1' : '0'); } catch (e) {}
  if (renderer) {
    renderer.setPixelRatio(fastMode ? 0.75 : 1);
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = !fastMode;
      renderer.shadowMap.needsUpdate = true;
    }
  }
  if (csm) { try { csm.enabled = !fastMode; } catch (e) {} }
  const btn = document.getElementById('fastModeBtn');
  if (btn) {
    btn.classList.toggle('active', fastMode);
    btn.setAttribute('aria-pressed', fastMode ? 'true' : 'false');
  }
  if (!silent) toast(fastMode ? 'Fast mode on: shadows off, lighter graphics' : 'Fast mode off: full graphics');
  requestRender(250);
}
function toggleFastMode() { applyFastMode(!fastMode); }
const COLOURS = [
  '#e94560','#f5a623','#f9f900','#00d4aa','#5bc0f8',
  '#9b59b6','#ff6b6b','#ffd93d','#6bcb77','#4d96ff',
  '#ff922b','#f06595','#ffffff','#aaaaaa','#403B33',
];
// Okabe-Ito palette: high contrast for protanopia and deuteranopia, so the
// colours stay distinguishable for red-green colour vision deficiency.
const COLOURS_SAFE = [
  '#e69f00','#56b4e9','#009e73','#f0e442',
  '#0072b2','#d55e00','#cc79a7','#000000',
];
const COLOUR_NAMES = {
  '#e94560':'Red','#f5a623':'Orange','#f9f900':'Yellow',
  '#00d4aa':'Teal','#5bc0f8':'Sky Blue','#9b59b6':'Purple',
  '#ff6b6b':'Coral','#ffd93d':'Gold','#6bcb77':'Green',
  '#4d96ff':'Blue','#ff922b':'Amber','#f06595':'Pink',
  '#ffffff':'White','#aaaaaa':'Silver','#403B33':'Brown',
  '#e69f00':'Safe Orange','#56b4e9':'Safe Sky Blue','#009e73':'Safe Green',
  '#f0e442':'Safe Yellow','#0072b2':'Safe Blue','#d55e00':'Safe Red',
  '#cc79a7':'Safe Purple','#000000':'Black',
};

// -------------------------------------------------------
// THREE SETUP
// -------------------------------------------------------
function setEngineStatus(message) {
  const status = document.getElementById('engineStatus');
  if (status) status.textContent = message;
}

function showEngineError(message) {
  setEngineStatus(message);
  const vp = document.getElementById('viewport');
  if (!vp) return;
  vp.classList.add('engine-error');
  if (document.getElementById('engineErrorPanel')) return;

  const panel = document.createElement('div');
  panel.id = 'engineErrorPanel';
  panel.className = 'engine-error-panel';
  panel.innerHTML = `
    <strong>3D engine did not start</strong>
    <span>${message}</span>
    <button type="button" data-on="location.reload" data-on-plain>Try again</button>
  `;
  vp.appendChild(panel);
}

async function init() {
  const vp = document.getElementById('viewport');
  if (!THREE || !THREE.WebGLRenderer) {
    showEngineError('The 3D engine could not load. Check the connection and refresh this page.');
    return false;
  }
  if (!TransformControls) {
    showEngineError('The 3D editing controls could not load. Refresh the page, then try again.');
    return false;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1a2e);
  instancedLayer = new THREE.Group();
  instancedLayer.name = 'InstancedBlocks';
  instancedLayer.userData.isInstancedLayer = true;
  scene.add(instancedLayer);
  scene.fog = new THREE.FogExp2(0x1a1a2e, (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ? 0.018 : 0.025);

  viewAspect = (vp.clientWidth || 800) / (vp.clientHeight || 600);
  perspCamera = new THREE.PerspectiveCamera(45, viewAspect, 0.1, 500);
  orthoCamera = new THREE.OrthographicCamera(-7 * viewAspect, 7 * viewAspect, 7, -7, 0.1, 1000);
  camera = perspCamera;
  camTarget = new THREE.Vector3(0, 1, 0);
  updateCamera();

  // Mobile GPUs choke on large soft-shadow maps (and can fail to allocate two
  // of them, blanking the canvas), so scale rendering down on touch/narrow
  // devices: one small hard shadow + no antialias instead of two big soft ones.
  isMobileRender = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 600;
  window._isMobileRender = isMobileRender;
  try {
    const choice = await chooseRenderer({ antialias: !isMobileRender });
    renderer = choice.renderer;
    rendererKind = choice.kind;
    updateRendererBadge(choice.capability);
  } catch (error) {
    console.error('BuildLab renderer startup failed:', error);
    showEngineError('Your browser could not start the 3D engine for this tool.');
    return false;
  }
  renderer.setSize(vp.clientWidth||800, vp.clientHeight||600);
  renderer.setPixelRatio(1); // Keep at 1 so canvas CSS size === pixel size for reliable raycasting on mobile
  if (renderer.shadowMap) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isMobileRender ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  }
  renderer.domElement.style.display = 'block';
  vp.appendChild(renderer.domElement);

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();
  initGestureVectors();

  // Gizmo/Transform controls (desktop only  on touch they fight tap-to-place,
  // and the mobile drawer already has Move/Resize tools)
  transformControls = new TransformControls(camera, renderer.domElement);
  transformControls.addEventListener('change', () => {
    if (multiStart) applyMultiTransform();
    try { syncPositionInputs(); } catch (e) {}
    requestRender();
  });
  transformControls.addEventListener('dragging-changed', (e) => {
    if (e.value) {
      if (selectedBlock && selectedBlock.userData.locked) { transformControls.detach(); toast('Locked'); return; }
      pushHistory('gizmo');
      if (multiSelectionActive()) beginMultiTransform();
    } else if (multiStart) {
      setTimeout(() => { try { endMultiTransform(); } catch (err) { console.warn('multi transform failed', err); } }, 0);
    } else {
      // Commit rotate/scale back into the block data so RBXM, save slots and
      // share codes agree with the live GLB/OBJ transforms.
      setTimeout(() => { try { bakeGizmoTransform(); } catch (err) { console.warn('gizmo bake failed', err); } }, 0);
    }
    markInstancesDirty();
    requestRender();
  });
  scene.add(transformControls);
  multiPivot = new THREE.Object3D();
  multiPivot.name = 'MultiSelectionPivot';
  multiPivot.visible = false;
  scene.add(multiPivot);
  updateGizmoSnaps();
  setEngineStatus('3D engine ready. Place a block to begin.');

  // Lighting (enhanced)
  const ambLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambLight);

  // Single shadow caster (the warm 'sun' still lights the scene from a near
  // identical angle but no longer casts, halving shadow cost on all devices).
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
  dirLight.position.set(10, 15, 10);
  dirLight.castShadow = true;
  const shadowRes = isMobileRender ? 512 : 2048; // 512 is plenty at phone screen sizes and safe to allocate on weak GPUs
  dirLight.shadow.mapSize.width = shadowRes;
  dirLight.shadow.mapSize.height = shadowRes;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 500;
  dirLight.shadow.camera.left = -30;
  dirLight.shadow.camera.right = 30;
  dirLight.shadow.camera.top = 30;
  dirLight.shadow.camera.bottom = -30;
  scene.add(dirLight);
  // CSM - cascaded shadows for large builds (replaces single shadow map at distance)
  try {
    if (CSM && !isMobileRender && rendererKind !== 'webgpu') {
      csm = new CSM({
        maxFar: 60,
        cascades: 3,
        mode: 'practical',
        parent: scene,
        shadowMapSize: 1024,
        lightDirection: new THREE.Vector3(-0.5, -1, -0.5).normalize(),
        lightIntensity: 0.5,
        camera: camera
      });
      csm.lightDirection = new THREE.Vector3(-0.5, -1, -0.5).normalize();
    }
  } catch(e) { console.warn('CSM init failed', e); }
  const sun = new THREE.DirectionalLight(0xfff5e0, 1.2);
  sun.position.set(10, 20, 10);
  sun.castShadow = false;
  scene.add(sun);
  const fillLight = new THREE.DirectionalLight(0x5bc0f8, 0.3);
  fillLight.position.set(-10, 5, -8);
  scene.add(fillLight);

  // Environment map  a small sky?ground gradient baked into a PMREM cube.
  // Without this, MeshStandardMaterial metalness has nothing to reflect and
  // metallic blocks render near-black; now the Metallic slider reads as metal.
  try {
    if (rendererKind === 'webgpu') throw new Error('PMREM is WebGL only');
    const pmrem = new THREE.PMREMGenerator(renderer);
    const ec = document.createElement('canvas'); ec.width = 8; ec.height = 64;
    const eg = ec.getContext('2d');
    const grad = eg.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, '#e8f0fb'); // bright sky
    grad.addColorStop(0.45, '#aab4c8');
    grad.addColorStop(0.55, '#8b90a4');
    grad.addColorStop(1.0, '#454552'); // lit ground (kept off-black so metals never read as pure black)
    eg.fillStyle = grad; eg.fillRect(0, 0, 8, 64);
    const envTex = new THREE.CanvasTexture(ec);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    envTex.dispose();
    pmrem.dispose();
  } catch (e) { /* env map is a nicety  ignore if PMREM unsupported */ }

  // Ground grid
  const gridHelper = new THREE.GridHelper(40, 40, 0x2a2a4a, 0x222235);
  gridHelper.material.opacity = 0.85; gridHelper.material.transparent = true;
  gridHelper.position.y = 0.004; // sit just above the ground plane to stop z-fighting
  scene.add(gridHelper);
  const axes = new THREE.AxesHelper(3);
  axes.position.y = 0.02;
  scene.add(axes);

  // Visible ground plane so learners have a clear spatial floor reference
  const groundGeo = new THREE.PlaneGeometry(80, 80);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x14142a,
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.55,
    visible: true
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  ground.userData.isGround = true;
  scene.add(ground);

  // Ghost block (placement preview)
  window.ghost = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xe94560, transparent: true, opacity: 0.35, depthWrite: false, emissive: new THREE.Color(0x222222), polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 })
  );
  window.ghost.visible = false;
  window.ghost.userData._shape = 'box';
  scene.add(window.ghost);

  // Highlight outline
  window.highlight = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.05, 1.05),
    new THREE.MeshBasicMaterial({ color: 0xffd93d, wireframe: true })
  );
  window.highlight.visible = false;
  scene.add(window.highlight);

  // Soft outline that follows the block under the cursor.
  window.hoverHighlight = new THREE.Mesh(
    new THREE.BoxGeometry(1.015, 1.015, 1.015),
    new THREE.MeshBasicMaterial({ color: 0x8ad4ff, wireframe: true, transparent: true, opacity: 0.7, depthTest: false })
  );
  window.hoverHighlight.renderOrder = 998;
  window.hoverHighlight.visible = false;
  scene.add(window.hoverHighlight);

  setupEvents();
  buildColourPalette();
  restoreKidMode();
  applyFastMode(fastMode, true);
  // A2308: the shared low-power setting forces fast mode on slower machines.
  let lowForced = false;
  function syncLowPower() {
    const on = !!(window.JVDSStudio && JVDSStudio.lowPower && JVDSStudio.lowPower.enabled());
    if (on && !lowForced) { lowForced = true; applyFastMode(true, true); }
    else if (!on && lowForced) { lowForced = false; applyFastMode(false, true); }
  }
  syncLowPower();
  document.addEventListener('jvds:lowpower', syncLowPower);
  renderSaveSlots();
  initLighting();
  requestRender(600); // draw the opening frames while the scene settles
  animate();

  function handleViewportResize() {
    const w = vp.clientWidth || 800;
    const h = vp.clientHeight || 600;
    viewAspect = w / h;
    if (camera.isPerspectiveCamera) {
      camera.aspect = viewAspect;
      camera.updateProjectionMatrix();
    } else {
      updateCamera();
    }
    renderer.setSize(w, h);
    requestRender(200);
  }
  window.addEventListener('resize', handleViewportResize);
  window.addEventListener('load', handleViewportResize);
  // ResizeObserver catches layout shifts from async CSS or drawer toggles
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(handleViewportResize);
    ro.observe(vp);
  } else {
    // Fallback: re-check shortly after init in case CSS was still loading (old preload path)
    setTimeout(handleViewportResize, 400);
    setTimeout(handleViewportResize, 1200);
  }
  return true;
}

// -------------------------------------------------------
// CAMERA
// -------------------------------------------------------
function updateCamera() {
  const x = camTarget.x + camDist * Math.sin(camPhi) * Math.sin(camTheta);
  const y = camTarget.y + camDist * Math.cos(camPhi);
  const z = camTarget.z + camDist * Math.sin(camPhi) * Math.cos(camTheta);
  camera.position.set(x, y, z);
  camera.lookAt(camTarget);
  if (camera.isOrthographicCamera) {
    // Match the 45 degree perspective framing at the same orbit distance, so
    // toggling ortho keeps the apparent size stable.
    const half = Math.max(0.5, camDist * Math.tan(22.5 * Math.PI / 180));
    camera.left = -half * viewAspect;
    camera.right = half * viewAspect;
    camera.top = half;
    camera.bottom = -half;
    camera.near = 0.1;
    camera.far = 1000;
    camera.updateProjectionMatrix();
  }
  if (typeof requestRender === 'function') requestRender();
}

// -------------------------------------------------------
// GEOMETRY HELPERS
// -------------------------------------------------------
function makeGeometry(shape, w, h, d) {
  const mobile = !!window._isMobileRender;
  switch(shape) {
    case 'cylinder': return new THREE.CylinderGeometry(w*0.5, w*0.5, h, mobile ? 10 : 16);
    case 'sphere':   return new THREE.SphereGeometry(Math.min(w,h,d)*0.5, mobile ? 10 : 16, mobile ? 8 : 12);
    case 'cone':     return new THREE.ConeGeometry(w*0.5, h, mobile ? 8 : 12);
    case 'wedge': {
      // Wedge with per-face vertices for sharp normals (no smoothing artifacts).
      // Every triangle must wind counter-clockwise when seen from outside, or
      // the face is culled and the wedge looks hollow and cannot be clicked.
      const hw=w/2, hh=h/2, hd=d/2;
      // 5 faces, each with own vertices: back(2 tris), bottom(2), left(1),
      // right(1), slope(2) = 8 tris / 24 verts. The slope is a quad, so it
      // needs both triangles; the old single triangle left a hole.
      const verts = new Float32Array([
        // Back face (-z)
        -hw,-hh,-hd,  -hw,hh,-hd,  hw,hh,-hd,
        -hw,-hh,-hd,  hw,hh,-hd,  hw,-hh,-hd,
        // Bottom face (-y)
        -hw,-hh,-hd,  hw,-hh,-hd,  hw,-hh,hd,
        -hw,-hh,-hd,  hw,-hh,hd,  -hw,-hh,hd,
        // Left face (-x)
        -hw,-hh,-hd,  -hw,-hh,hd,  -hw,hh,-hd,
        // Right face (+x)
        hw,-hh,-hd,  hw,hh,-hd,  hw,-hh,hd,
        // Top slope, back-top edge down to front-bottom edge (+y/+z)
        -hw,hh,-hd,  -hw,-hh,hd,  hw,-hh,hd,
        -hw,hh,-hd,  hw,-hh,hd,  hw,hh,-hd
      ]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return geo;
    }
     case 'pyramid': {
      // Square base with an apex at the top centre, per-face vertices for sharp normals
      const hw=w/2, hh=h/2, hd=d/2;
      const verts = new Float32Array([
        // Base (2 tris, winding gives a downward normal)
        -hw,-hh,-hd,  hw,-hh,-hd,  hw,-hh, hd,
        -hw,-hh,-hd,  hw,-hh, hd,  -hw,-hh, hd,
        // Front (+z)
        -hw,-hh, hd,  hw,-hh, hd,  0,hh,0,
        // Right (+x)
         hw,-hh, hd,  hw,-hh,-hd,  0,hh,0,
        // Back (-z)
         hw,-hh,-hd,  -hw,-hh,-hd,  0,hh,0,
        // Left (-x)
        -hw,-hh,-hd,  -hw,-hh, hd,  0,hh,0
      ]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return geo;
    }
     case 'flat':     return new THREE.BoxGeometry(w, h*0.3, d);
    default:         return new THREE.BoxGeometry(w, h, d);
  }
}
const geoCache = new Map();
function getCachedGeometry(shape,w,h,d){
  const key = shape + '|' + w + '|' + h + '|' + d;
  let g = geoCache.get(key);
  if (g) return g;
  g = makeGeometry(shape,w,h,d);
  if (g.computeBoundsTree && !g.boundsTree) { try{ g.computeBoundsTree(); }catch(e){} }
  geoCache.set(key, g);
  if (geoCache.size > 64) { const first = geoCache.keys().next().value; geoCache.delete(first); }
  return g;
}

function snap(v) {
  // Grid Off is a valid choice (GRID = 0). Dividing by it returned NaN and the
  // block vanished, so fall back to a lightly rounded free position instead.
  if (!(GRID > 0)) return Math.round(v * 1000) / 1000;
  return Math.round(v / GRID) * GRID;
}

// -------------------------------------------------------
// EXPORT PART COLLECTOR
// One source of truth for every exporter, save slot and share code. It reads
// world transforms, so grouped, moved and gizmo-edited parts agree everywhere.
// The build is authored with 1 unit = 1 metre; RBXM converts to Roblox studs.
// -------------------------------------------------------
const ROBLOX_STUDS_PER_UNIT = 1 / 0.28;
let mergeExport = localStorage.getItem('buildlab_merge') === '1';
let cullExport = localStorage.getItem('buildlab_cull') !== '0';
let blockMetres = parseFloat(localStorage.getItem('buildlab_block_m') || '1');
if (!isFinite(blockMetres) || blockMetres <= 0) blockMetres = 1;

function syncBlockScaleUI() {
  const sel = document.getElementById('blockScaleSelect');
  if (sel) sel.value = String(blockMetres);
  const mob = document.getElementById('mobBlockScale');
  if (mob) mob.value = String(blockMetres);
  const note = document.getElementById('blockUnitValue');
  if (note) note.textContent = blockMetres;
}

function setBlockScale(value) {
  const v = parseFloat(value);
  blockMetres = (isFinite(v) && v > 0) ? v : 1;
  try { localStorage.setItem('buildlab_block_m', String(blockMetres)); } catch (e) {}
  syncBlockScaleUI();
  updateStats();
  toast('1 block = ' + blockMetres + ' m');
}

function worldRotationDegrees(quat) {
  const e = new THREE.Euler().setFromQuaternion(quat, 'XYZ');
  const deg = v => {
    let x = v * 180 / Math.PI;
    x = ((x % 360) + 360) % 360;
    return +x.toFixed(2);
  };
  return { x: deg(e.x), y: deg(e.y), z: deg(e.z) };
}

function collectExportParts(opts) {
  opts = opts || {};
  return blocks.filter(b => (opts.includeHidden || !b.userData.hidden) && !(opts.excludeImported && b.userData.isImported))
    .map((mesh, i) => {
      mesh.updateWorldMatrix(true, false);
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      mesh.matrixWorld.decompose(pos, quat, scl);
      const d = mesh.userData;
      const material = mesh.material;
      return {
        mesh,
        index: i,
        position: pos,
        quaternion: quat,
        scale: scl,
        rotation: worldRotationDegrees(quat),
        width: Math.max(0.001, (d.w || 1) * Math.abs(scl.x)),
        height: Math.max(0.001, (d.h || 1) * Math.abs(scl.y)),
        depth: Math.max(0.001, (d.d || 1) * Math.abs(scl.z)),
        name: d.blockName || '',
        shape: d.shape || 'box',
        colour: d.colour || '#aaaaaa',
        metalness: material ? (material.metalness || 0) : 0,
        roughness: (material && material.roughness !== undefined) ? material.roughness : 0.55,
        opacity: d.opacity !== undefined ? d.opacity : ((material && material.opacity !== undefined) ? material.opacity : 1),
        hidden: !!d.hidden,
        imported: !!d.isImported
      };
    });
}

function exportPartLabel(part, i) {
  const raw = part && part.name ? part.name : ((part && part.shape ? part.shape : 'part') + '_' + (i + 1));
  const safe = String(raw).replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '');
  return safe || ('part_' + (i + 1));
}

function partMaterialKey(part) {
  return part.colour + '|' + part.metalness.toFixed(2) + '|' + part.roughness.toFixed(2) + '|' + part.opacity.toFixed(2);
}

// Merge visible parts that share a colour and finish into one geometry per
// material. Used by the optional "fewer parts" export for GLB and OBJ.
function mergedExportGroups(offset) {
  offset = offset || new THREE.Vector3(0, 0, 0);
  const map = new Map();
  collectExportParts().forEach((part, i) => {
    const key = partMaterialKey(part);
    if (!map.has(key)) {
      map.set(key, {
        key,
        material: part.mesh.material,
        colour: part.colour,
        metalness: part.metalness,
        roughness: part.roughness,
        opacity: part.opacity,
        name: 'Merged_' + String(part.colour).replace('#', ''),
        geometries: [],
        names: []
      });
    }
    const entry = map.get(key);
    const geo = part.mesh.geometry.clone();
    geo.applyMatrix4(part.mesh.matrixWorld);
    geo.translate(offset.x, offset.y, offset.z);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    if (!flat.attributes.normal) flat.computeVertexNormals();
    if (!flat.attributes.uv) {
      flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
    }
    Object.keys(flat.attributes).forEach(attr => {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') flat.deleteAttribute(attr);
    });
    flat.clearGroups();
    entry.geometries.push(flat);
    entry.names.push(exportPartLabel(part, i));
  });

  const out = [];
  map.forEach(entry => {
    let merged = null;
    try { merged = mergeGeometries(entry.geometries, false); } catch (e) { merged = null; }
    if (!merged) merged = entry.geometries[0];
    if (merged) {
      out.push({
        geometry: merged,
        material: entry.material,
        name: entry.name,
        colour: entry.colour,
        metalness: entry.metalness,
        roughness: entry.roughness,
        opacity: entry.opacity,
        count: entry.names.length
      });
    }
    entry.geometries.forEach(g => { if (g !== merged) g.dispose(); });
  });
  return out;
}

// -------------------------------------------------------
// VOXEL FACE CULLING (A2731)
// Free-built walls are made of hundreds of touching blocks, so every internal
// face is normally exported. For axis-aligned box parts we emit only the faces
// that are actually visible and greedily merge coplanar faces into larger
// quads. Rotated, non-box and imported parts keep their exact geometry.
// -------------------------------------------------------
const CULL_EPS = 1e-4;

function cullNearly(a, b) { return Math.abs(a - b) <= CULL_EPS; }

function isAxisAlignedPart(part) {
  const q = part && part.quaternion;
  if (!q) return false;
  return Math.abs(q.x) < CULL_EPS && Math.abs(q.y) < CULL_EPS && Math.abs(q.z) < CULL_EPS
    && Math.abs(Math.abs(q.w) - 1) < CULL_EPS;
}

function isBoxPart(part) { return !!part && part.shape === 'box' && isAxisAlignedPart(part); }

function isBoxOccluder(part) {
  return isBoxPart(part) && (part.opacity === undefined || part.opacity >= 0.999);
}

// The 6 faces of a world-space axis-aligned box. u/v are the two axes
// perpendicular to the face normal, kept in a fixed order so faces on the same
// plane can be compared and merged.
function boxFaces(part) {
  const c = part.position;
  const hw = part.width / 2, hh = part.height / 2, hd = part.depth / 2;
  return [
    {axis:0, sign: 1, plane:c.x + hw, u0:c.y - hh, u1:c.y + hh, v0:c.z - hd, v1:c.z + hd},
    {axis:0, sign:-1, plane:c.x - hw, u0:c.y - hh, u1:c.y + hh, v0:c.z - hd, v1:c.z + hd},
    {axis:1, sign: 1, plane:c.y + hh, u0:c.x - hw, u1:c.x + hw, v0:c.z - hd, v1:c.z + hd},
    {axis:1, sign:-1, plane:c.y - hh, u0:c.x - hw, u1:c.x + hw, v0:c.z - hd, v1:c.z + hd},
    {axis:2, sign: 1, plane:c.z + hd, u0:c.x - hw, u1:c.x + hw, v0:c.y - hh, v1:c.y + hh},
    {axis:2, sign:-1, plane:c.z - hd, u0:c.x - hw, u1:c.x + hw, v0:c.y - hh, v1:c.y + hh}
  ];
}

function rectContains(outer, inner) {
  return outer.u0 <= inner.u0 + CULL_EPS && outer.u1 >= inner.u1 - CULL_EPS
    && outer.v0 <= inner.v0 + CULL_EPS && outer.v1 >= inner.v1 - CULL_EPS;
}

function faceIsCovered(face, part, occluders, faceCache) {
  for (let i = 0; i < occluders.length; i++) {
    const other = occluders[i];
    if (other === part) continue;
    let otherFaces = faceCache.get(other);
    if (!otherFaces) { otherFaces = boxFaces(other); faceCache.set(other, otherFaces); }
    for (let j = 0; j < otherFaces.length; j++) {
      const g = otherFaces[j];
      if (g.axis !== face.axis || g.sign !== -face.sign || !cullNearly(g.plane, face.plane)) continue;
      if (rectContains(g, face)) return true;
    }
  }
  return false;
}

function visibleBoxFaces(part, occluders, faceCache) {
  return boxFaces(part).filter(face => !faceIsCovered(face, part, occluders, faceCache));
}

// Greedy merge of coplanar rectangles that share a full edge. Two rectangles
// only merge when their union is still a rectangle, so normals stay correct.
function mergeCoplanarRects(rects) {
  const list = rects.map(r => ({u0:r.u0, u1:r.u1, v0:r.v0, v1:r.v1}));
  let changed = true;
  let guard = list.length * 2 + 10;
  while (changed && guard-- > 0) {
    changed = false;
    for (let i = 0; i < list.length && !changed; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (cullNearly(a.v0, b.v0) && cullNearly(a.v1, b.v1)
          && (cullNearly(a.u1, b.u0) || cullNearly(b.u1, a.u0))) {
          list[i] = {u0: Math.min(a.u0, b.u0), u1: Math.max(a.u1, b.u1), v0: a.v0, v1: a.v1};
          list.splice(j, 1); changed = true; break;
        }
        if (cullNearly(a.u0, b.u0) && cullNearly(a.u1, b.u1)
          && (cullNearly(a.v1, b.v0) || cullNearly(b.v1, a.v0))) {
          list[i] = {u0: a.u0, u1: a.u1, v0: Math.min(a.v0, b.v0), v1: Math.max(a.v1, b.v1)};
          list.splice(j, 1); changed = true; break;
        }
      }
    }
  }
  return list;
}

function appendQuad(positions, normals, uvs, face) {
  const axis = face.axis, sign = face.sign, plane = face.plane;
  const uAxis = axis === 0 ? 1 : 0;
  const vAxis = axis === 2 ? 1 : 2;
  const corners = [[face.u0, face.v0], [face.u1, face.v0], [face.u1, face.v1], [face.u0, face.v1]];
  const pts = corners.map(c => {
    const p = [0, 0, 0];
    p[axis] = plane; p[uAxis] = c[0]; p[vAxis] = c[1];
    return p;
  });
  const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
  const e2 = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
  const cross = [e1[1]*e2[2] - e1[2]*e2[1], e1[2]*e2[0] - e1[0]*e2[2], e1[0]*e2[1] - e1[1]*e2[0]];
  const n = [0, 0, 0]; n[axis] = sign;
  const flip = (cross[0]*n[0] + cross[1]*n[1] + cross[2]*n[2]) < 0;
  const tris = flip ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3];
  const quadUvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    positions.push(pts[t][0], pts[t][1], pts[t][2]);
    normals.push(n[0], n[1], n[2]);
    uvs.push(quadUvs[t][0], quadUvs[t][1]);
  }
}

function buildFaceGeometry(faces, offset) {
  if (!faces.length) return null;
  const positions = [], normals = [], uvs = [];
  faces.forEach(face => appendQuad(positions, normals, uvs, face));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (offset) geo.translate(offset.x, offset.y, offset.z);
  return geo;
}

function mergedFacesForPart(part, occluders, faceCache) {
  const visible = visibleBoxFaces(part, occluders, faceCache);
  const byPlane = new Map();
  visible.forEach(face => {
    const key = face.axis + '|' + face.sign + '|' + face.plane.toFixed(4);
    if (!byPlane.has(key)) byPlane.set(key, {axis: face.axis, sign: face.sign, plane: face.plane, rects: []});
    byPlane.get(key).rects.push(face);
  });
  const out = [];
  byPlane.forEach(pl => {
    mergeCoplanarRects(pl.rects).forEach(r => {
      out.push({axis: pl.axis, sign: pl.sign, plane: pl.plane, u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1});
    });
  });
  return out;
}

function cloneWorldGeometry(part) {
  const geo = part.mesh.geometry.clone();
  geo.applyMatrix4(part.mesh.matrixWorld);
  return geo;
}

function flattenForMerge(geo) {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  if (!flat.attributes.normal) flat.computeVertexNormals();
  if (!flat.attributes.uv) {
    flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
  }
  Object.keys(flat.attributes).forEach(attr => {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') flat.deleteAttribute(attr);
  });
  flat.clearGroups();
  return flat;
}

// Culled geometry kept one group per visible part, so GLB nodes and OBJ
// objects keep their original names. Each geometry stays local to the part
// centre and carries `center`, so the node keeps a real world translation.
function culledPartGroups() {
  const parts = collectExportParts();
  const occluders = parts.filter(isBoxOccluder);
  const faceCache = new Map();
  const out = [];
  parts.forEach((part, i) => {
    let geo;
    if (isBoxPart(part)) {
      geo = buildFaceGeometry(mergedFacesForPart(part, occluders, faceCache), null);
      if (!geo) return;
    } else {
      geo = flattenForMerge(cloneWorldGeometry(part));
    }
    geo.translate(-part.position.x, -part.position.y, -part.position.z);
    out.push({
      geometry: geo, center: part.position.clone(), material: part.mesh.material, name: exportPartLabel(part, i),
      colour: part.colour, metalness: part.metalness, roughness: part.roughness, opacity: part.opacity, count: 1
    });
  });
  return out;
}

// Culled geometry merged by material (and coplanar faces merged into bigger
// quads). Used when "Merge blocks by material" is on.
function culledExportGroups(offset) {
  offset = offset || new THREE.Vector3(0, 0, 0);
  const parts = collectExportParts();
  const occluders = parts.filter(isBoxOccluder);
  const faceCache = new Map();
  const map = new Map();
  function entryFor(part) {
    const key = partMaterialKey(part);
    if (!map.has(key)) {
      map.set(key, {
        key, material: part.mesh.material, colour: part.colour,
        metalness: part.metalness, roughness: part.roughness, opacity: part.opacity,
        name: 'Merged_' + String(part.colour).replace('#', ''),
        faces: [], extras: [], names: [], count: 0
      });
    }
    return map.get(key);
  }
  parts.forEach((part, i) => {
    const entry = entryFor(part);
    entry.count++;
    entry.names.push(exportPartLabel(part, i));
    if (isBoxPart(part)) {
      mergedFacesForPart(part, occluders, faceCache).forEach(face => entry.faces.push(face));
    } else {
      const geo = flattenForMerge(cloneWorldGeometry(part));
      geo.translate(offset.x, offset.y, offset.z);
      entry.extras.push(geo);
    }
  });
  const out = [];
  map.forEach(entry => {
    const byPlane = new Map();
    entry.faces.forEach(face => {
      const key = face.axis + '|' + face.sign + '|' + face.plane.toFixed(4);
      if (!byPlane.has(key)) byPlane.set(key, {axis: face.axis, sign: face.sign, plane: face.plane, rects: []});
      byPlane.get(key).rects.push(face);
    });
    const faces = [];
    byPlane.forEach(pl => {
      mergeCoplanarRects(pl.rects).forEach(r => {
        faces.push({axis: pl.axis, sign: pl.sign, plane: pl.plane, u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1});
      });
    });
    const pieces = [];
    const faceGeo = buildFaceGeometry(faces, offset);
    if (faceGeo) pieces.push(faceGeo);
    entry.extras.forEach(geo => pieces.push(geo));
    if (!pieces.length) return;
    let merged = pieces.length === 1 ? pieces[0] : null;
    if (!merged) { try { merged = mergeGeometries(pieces, false); } catch (e) { merged = null; } }
    if (!merged) merged = pieces[0];
    pieces.forEach(geo => { if (geo !== merged) { try { geo.dispose(); } catch (e) {} } });
    out.push({
      geometry: merged, material: entry.material, name: entry.name,
      colour: entry.colour, metalness: entry.metalness, roughness: entry.roughness, opacity: entry.opacity, count: entry.count
    });
  });
  return out;
}

// Triangle counts before and after the culling step, for the export preview.
function getMeshCullStats() {
  const before = getPolyStats();
  if (!cullExport) {
    return {enabled: false, before: before, after: {tris: before.tris, verts: before.verts}, removed: 0};
  }
  const empty = new THREE.Vector3(0, 0, 0);
  const groups = mergeExport ? culledExportGroups(empty) : culledPartGroups();
  let tris = 0, verts = 0;
  groups.forEach(group => {
    const geo = group.geometry;
    const pos = geo && geo.attributes && geo.attributes.position;
    if (pos) {
      verts += pos.count;
      tris += geo.index ? geo.index.count / 3 : pos.count / 3;
    }
    if (geo) { try { geo.dispose(); } catch (e) {} }
  });
  tris = Math.round(tris);
  verts = Math.round(verts);
  return {enabled: true, before: before, after: {tris: tris, verts: verts}, removed: Math.max(0, before.tris - tris)};
}

function getPolyStats() {
  let tris = 0;
  let verts = 0;
  blocks.forEach(b => {
    if (b.userData.hidden) return;
    const g = b.geometry;
    if (!g || !g.attributes.position) return;
    const count = g.attributes.position.count;
    verts += count;
    tris += g.index ? g.index.count / 3 : count / 3;
  });
  return { tris: Math.round(tris), verts: Math.round(verts) };
}

// -------------------------------------------------------
// IMPORTED GEOMETRY ROUND-TRIP
// Imported meshes are baked to world space and stored as compact typed arrays
// so save slots, share codes, autosave and project files can restore them.
// -------------------------------------------------------
function typedArrayToBase64(arr) {
  const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function base64ToTypedArray(b64, Type) {
  const bin = atob(b64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Type(bytes.buffer);
}

function serializeImportedPart(mesh) {
  mesh.updateWorldMatrix(true, false);
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  const posAttr = geo.attributes.position;
  const count = posAttr.count;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = posAttr.getX(i);
    pos[i * 3 + 1] = posAttr.getY(i);
    pos[i * 3 + 2] = posAttr.getZ(i);
  }
  let normals = null;
  if (geo.attributes.normal) {
    const nAttr = geo.attributes.normal;
    normals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      normals[i * 3] = nAttr.getX(i);
      normals[i * 3 + 1] = nAttr.getY(i);
      normals[i * 3 + 2] = nAttr.getZ(i);
    }
  }
  let uvs = null;
  if (geo.attributes.uv) {
    const uvAttr = geo.attributes.uv;
    uvs = new Float32Array(uvAttr.count * 2);
    for (let i = 0; i < uvAttr.count; i++) {
      uvs[i * 2] = uvAttr.getX(i);
      uvs[i * 2 + 1] = uvAttr.getY(i);
    }
  }
  let indices = null;
  if (geo.index) {
    indices = new Uint32Array(geo.index.count);
    for (let i = 0; i < geo.index.count; i++) indices[i] = geo.index.getX(i);
  }
  const bbox = new THREE.Box3().setFromBufferAttribute(posAttr);
  const size = bbox.getSize(new THREE.Vector3());
  const d = mesh.userData;
  const data = {
    p: typedArrayToBase64(pos),
    n: normals ? typedArrayToBase64(normals) : null,
    u: uvs ? typedArrayToBase64(uvs) : null,
    i: indices ? typedArrayToBase64(indices) : null,
    w: +size.x.toFixed(4),
    h: +size.y.toFixed(4),
    d: +size.z.toFixed(4),
    colour: d.colour || (mesh.material && mesh.material.color ? '#' + mesh.material.color.getHexString() : '#aaaaaa'),
    metalness: mesh.material ? (mesh.material.metalness || 0) : 0,
    roughness: mesh.material && mesh.material.roughness !== undefined ? mesh.material.roughness : 0.55,
    opacity: d.opacity !== undefined ? d.opacity : 1,
    name: d.blockName || '',
    hidden: !!d.hidden,
    tex: d.textureData || null
  };
  geo.dispose();
  return data;
}

function serializeImportedParts() {
  return blocks.filter(b => b.userData.isImported).map(serializeImportedPart);
}

// Share codes are pasted text, so a painted texture travels as a small JPEG
// instead of the full 512px PNG used for the local save.
function shrinkPaintCanvas(canvas) {
  try {
    const small = document.createElement('canvas');
    small.width = 256;
    small.height = 256;
    small.getContext('2d').drawImage(canvas, 0, 0, 256, 256);
    return small.toDataURL('image/jpeg', 0.82);
  } catch (e) {
    return canvas.toDataURL('image/png');
  }
}

// -------------------------------------------------------
// CORS-SAFE TEXTURES (A2751)
// A cross-origin texture without CORS taints the canvas and permanently blocks
// toDataURL and the GLB exporter. Every adopted texture is converted to a local
// data URL first, and export refuses to use a non-local texture.
// -------------------------------------------------------
function isLocalTextureUrl(src) {
  return typeof src === 'string' && (src.indexOf('data:') === 0 || src.indexOf('blob:') === 0);
}

async function localTextureDataUrl(src) {
  if (isLocalTextureUrl(src)) return src;
  const response = await fetch(src, { mode: 'cors', credentials: 'omit' });
  if (!response.ok) throw new Error('Texture fetch failed with ' + response.status);
  const blob = await response.blob();
  if (!/^image\//.test(blob.type || '')) throw new Error('That file is not an image');
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Could not read texture'));
    reader.readAsDataURL(blob);
  });
}

function attachTextureData(mesh, dataUrl) {
  if (!mesh || !mesh.material || !isLocalTextureUrl(dataUrl)) return false;
  const img = new Image();
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    mesh.material.map = tex;
    mesh.material.color.set(0xffffff);
    mesh.material.needsUpdate = true;
    mesh.userData.textureData = dataUrl;
    requestRender(200);
  };
  img.src = dataUrl;
  return true;
}

async function prepareTexturesForExport() {
  let converted = 0;
  for (const mesh of blocks.slice()) {
    const tex = mesh.userData.textureData;
    if (!tex || isLocalTextureUrl(tex)) continue;
    try {
      const local = await localTextureDataUrl(tex);
      mesh.userData.textureData = local;
      attachTextureData(mesh, local);
      converted++;
    } catch (e) {
      mesh.userData.textureData = null;
      if (mesh.material) {
        mesh.material.map = null;
        mesh.material.color.set(new THREE.Color(mesh.userData.colour || currentColour));
        mesh.material.needsUpdate = true;
      }
    }
  }
  return converted;
}

async function adoptTextureUrl(url) {
  let mesh = selectedBlock || selectedBlocks[0] || null;
  if (!mesh) throw new Error('Select a part first');
  const dataUrl = await localTextureDataUrl(url);
  if (!mesh.userData.isImported) {
    pushHistory();
    const copy = editableImportedCopy(mesh);
    if (!copy) throw new Error('Could not prepare that part');
    deleteBlock(mesh);
    mesh = copy;
    selectedBlocks = [copy];
    selectedBlock = copy;
    selectBlock(copy);
    updateMultiHighlights();
  }
  attachTextureData(mesh, dataUrl);
  updateStats();
  return dataUrl;
}

function addImportedPartFromData(data) {
  if (!data || !data.p) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base64ToTypedArray(data.p, Float32Array), 3));
  if (data.n) {
    geo.setAttribute('normal', new THREE.BufferAttribute(base64ToTypedArray(data.n, Float32Array), 3));
  } else {
    geo.computeVertexNormals();
  }
  if (data.i) {
    geo.setIndex(new THREE.BufferAttribute(base64ToTypedArray(data.i, Uint32Array), 1));
  }
  if (data.u) {
    geo.setAttribute('uv', new THREE.BufferAttribute(base64ToTypedArray(data.u, Float32Array), 2));
  }
  const colour = data.colour || currentColour;
  const opacity = data.opacity !== undefined ? data.opacity : 1;
  const material = new THREE.MeshStandardMaterial({
    color: data.tex && isLocalTextureUrl(data.tex) ? 0xffffff : new THREE.Color(colour),
    metalness: data.metalness !== undefined ? data.metalness : 0.1,
    roughness: data.roughness !== undefined ? data.roughness : 0.55,
    transparent: opacity < 1,
    opacity: opacity
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = {
    isBlock: true,
    isImported: true,
    shape: 'imported',
    colour: colour,
    w: data.w || 1,
    h: data.h || 1,
    d: data.d || 1,
    rot: 0,
    rotX: 0,
    rotZ: 0,
    opacity: opacity,
    hidden: !!data.hidden,
    blockName: data.name || '',
    blockId: 'b_' + Math.random().toString(36).slice(2, 9),
    textureData: isLocalTextureUrl(data.tex) ? data.tex : null
  };
  mesh.visible = !data.hidden;
  scene.add(mesh);
  blocks.push(mesh);
  if (data.tex && isLocalTextureUrl(data.tex)) attachTextureData(mesh, data.tex);
  else if (data.tex) {
    localTextureDataUrl(data.tex)
      .then(local => attachTextureData(mesh, local))
      .catch(() => {});
  }
  return mesh;
}

function loadImportedParts(list) {
  if (!Array.isArray(list) || !list.length) return 0;
  let added = 0;
  list.forEach(data => { if (addImportedPartFromData(data)) added++; });
  return added;
}

function groupIndexForBlock(mesh) {
  return groups.findIndex(g => g.blockIds.includes(mesh.userData.blockId));
}

function rebuildGroups(names, entries) {
  groups = [];
  groupObjects = [];
  if (!Array.isArray(names) || !names.length || !Array.isArray(entries)) return;
  const byIndex = new Map();
  entries.forEach(entry => {
    if (!entry || !entry.mesh || entry.gi === undefined || entry.gi === null || entry.gi < 0) return;
    if (!byIndex.has(entry.gi)) byIndex.set(entry.gi, []);
    byIndex.get(entry.gi).push(entry.mesh);
  });
  byIndex.forEach((meshes, gi) => {
    if (!meshes.length) return;
    const name = names[gi] || ('Group ' + (gi + 1));
    const blockIds = meshes.map(m => m.userData.blockId);
    groups.push({name, blockIds});
    const gObj = new THREE.Group();
    gObj.name = name;
    gObj.userData.isGroup = true;
    gObj.userData.blockIds = blockIds.slice();
    scene.add(gObj);
    meshes.forEach(m => { scene.remove(m); gObj.add(m); });
    groupObjects.push(gObj);
  });
  try { renderGroupsList(); } catch (e) {}
  try { renderOutliner(); } catch (e) {}
}

function syncMergeToggles() {
  document.querySelectorAll('[data-merge-toggle]').forEach(el => { el.checked = mergeExport; });
}

function toggleMergeExport(value) {
  mergeExport = !!value;
  try { localStorage.setItem('buildlab_merge', mergeExport ? '1' : '0'); } catch (e) {}
  syncMergeToggles();
  toast(mergeExport ? 'Merge by material on: fewer parts on export' : 'Merge by material off');
}

function syncCullToggles() {
  document.querySelectorAll('[data-cull-toggle]').forEach(el => { el.checked = cullExport; });
}

function toggleCullExport(value) {
  cullExport = !!value;
  try { localStorage.setItem('buildlab_cull', cullExport ? '1' : '0'); } catch (e) {}
  syncCullToggles();
  toast(cullExport ? 'Hidden-face culling on: lighter exports' : 'Hidden-face culling off: exact blocks');
}

// -------------------------------------------------------
// CENTRE AND PIVOT
// -------------------------------------------------------
function topLevelBuildObjects() {
  const tops = new Set();
  blocks.forEach(b => {
    if (b.parent && b.parent !== scene) tops.add(b.parent);
    else if (b.parent === scene) tops.add(b);
  });
  return Array.from(tops);
}

function buildWorldBox() {
  const visible = blocks.filter(b => !b.userData.hidden);
  if (!visible.length) return null;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  visible.forEach(b => box.expandByObject(b));
  if (box.isEmpty()) return null;
  return box;
}

// -------------------------------------------------------
// HUMAN SCALE REFERENCE + SIZE READOUT (A2739)
// A 1.8 m figure beside the build so learners can judge real size. It lives in
// the scene, not in `blocks`, so it is never exported.
// -------------------------------------------------------
function buildHumanScaleRef() {
  const H = 1.8 / blockMetres; // block units for 1.8 metres
  const g = new THREE.Group();
  g.name = 'HumanScaleReference';
  g.userData.notExport = true;
  const mat = new THREE.MeshStandardMaterial({
    color: 0x8fa6c4, roughness: 0.85, metalness: 0.05,
    transparent: true, opacity: 0.55, depthWrite: false
  });
  const parts = [
    { w: H * 0.14, h: H * 0.45, d: H * 0.16, x: -H * 0.08, y: H * 0.225 }, // left leg
    { w: H * 0.14, h: H * 0.45, d: H * 0.16, x:  H * 0.08, y: H * 0.225 }, // right leg
    { w: H * 0.34, h: H * 0.34, d: H * 0.20, x: 0, y: H * 0.62 },            // torso
    { w: H * 0.08, h: H * 0.30, d: H * 0.10, x: -H * 0.23, y: H * 0.64 },    // left arm
    { w: H * 0.08, h: H * 0.30, d: H * 0.10, x:  H * 0.23, y: H * 0.64 },    // right arm
    { w: H * 0.21, h: H * 0.21, d: H * 0.21, x: 0, y: H * 0.895 }            // head
  ];
  parts.forEach(p => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), mat);
    mesh.position.set(p.x, p.y, p.z);
    g.add(mesh);
  });
  return g;
}

function positionHumanScaleRef() {
  if (!humanScaleRef) return;
  const box = buildWorldBox();
  if (box) {
    humanScaleRef.position.set(box.min.x - 2, box.min.y, (box.min.z + box.max.z) / 2);
  } else {
    humanScaleRef.position.set(-3, 0, 0);
  }
  humanScaleRef.updateMatrixWorld(true);
}

function updateHumanScaleButton() {
  const btn = document.getElementById('humanScaleBtn');
  if (!btn) return;
  btn.textContent = '\u{1F464} Human scale reference: ' + (humanScaleOn ? 'on' : 'off');
  btn.setAttribute('aria-pressed', humanScaleOn ? 'true' : 'false');
  btn.style.background = humanScaleOn ? 'rgba(0,212,170,.16)' : '';
  btn.style.borderColor = humanScaleOn ? 'rgba(0,212,170,.45)' : '';
}

function setHumanScale(on, silent) {
  humanScaleOn = !!on;
  try { localStorage.setItem('buildlab_human_scale', humanScaleOn ? '1' : '0'); } catch (e) {}
  if (humanScaleOn) {
    if (!humanScaleRef) humanScaleRef = buildHumanScaleRef();
    if (humanScaleRef.parent !== scene) scene.add(humanScaleRef);
    humanScaleRef.visible = true;
    positionHumanScaleRef();
  } else if (humanScaleRef) {
    humanScaleRef.visible = false;
  }
  updateHumanScaleButton();
  updateScaleReadout();
  requestRender();
  if (!silent) toast(humanScaleOn ? 'Human scale reference on (1.8 m)' : 'Human scale reference off');
}

function toggleHumanScale() {
  setHumanScale(!humanScaleOn);
}

function updateScaleReadout() {
  const el = document.getElementById('scaleReadout');
  if (!el) return;
  const studsPerMetre = ROBLOX_STUDS_PER_UNIT;
  const fmt = (blocks) => {
    const m = blocks * blockMetres;
    return m.toFixed(m < 10 ? 2 : 1) + ' m';
  };
  const fmtStuds = (blocks) => (blocks * blockMetres * studsPerMetre).toFixed(1) + ' studs';
  const box = buildWorldBox();
  let buildText = 'Build: no visible parts';
  if (box) {
    const s = box.getSize(new THREE.Vector3());
    buildText = 'Build: ' + fmt(s.x) + ' x ' + fmt(s.y) + ' x ' + fmt(s.z)
      + ' (' + fmtStuds(s.x) + ' x ' + fmtStuds(s.y) + ' x ' + fmtStuds(s.z) + ')';
  }
  let selText = 'Selection: nothing selected';
  const selBox = selectionWorldBox();
  if (selBox) {
    const s = selBox.getSize(new THREE.Vector3());
    selText = 'Selection: ' + fmt(s.x) + ' x ' + fmt(s.y) + ' x ' + fmt(s.z)
      + ' (' + fmtStuds(s.x) + ' x ' + fmtStuds(s.y) + ' x ' + fmtStuds(s.z) + ')';
  } else if (selectedBlock) {
    const u = selectedBlock.userData || {};
    const w = u.w || 1, h = u.h || 1, d = u.d || 1;
    selText = 'Selection: ' + fmt(w) + ' x ' + fmt(h) + ' x ' + fmt(d)
      + ' (' + fmtStuds(w) + ' x ' + fmtStuds(h) + ' x ' + fmtStuds(d) + ')';
  }
  el.innerHTML = buildText + '<br>' + selText + '<br>Human reference: 1.8 m ' + (humanScaleOn ? '(shown)' : '(off)');
}

function shiftBuild(dx, dy, dz) {
  if (!blocks.length || (!dx && !dy && !dz)) return;
  pushHistory('pivot');
  topLevelBuildObjects().forEach(obj => {
    obj.position.x += dx;
    obj.position.y += dy;
    obj.position.z += dz;
  });
  scene.updateMatrixWorld(true);
  updateStats();
  try { renderOutliner(); } catch (e) {}
  try { syncPositionInputs(); } catch (e) {}
  requestRender();
}

function centreBuildAtOrigin() {
  const box = buildWorldBox();
  if (!box) { toast('Nothing to centre yet'); return; }
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  shiftBuild(-cx, 0, -cz);
  toast('Centred on X and Z at the origin');
}

function pivotBuildToBase() {
  const box = buildWorldBox();
  if (!box) { toast('Nothing to ground yet'); return; }
  shiftBuild(0, -box.min.y, 0);
  toast('Base moved to 0: pivot sits at the base');
}

// Optional non-destructive export origin: move the whole model so its base
// centre becomes 0,0,0 in the exported file without moving the scene.
let exportOriginBase = localStorage.getItem('buildlab_origin_base') === '1';

function exportOriginOffset() {
  if (!exportOriginBase) return new THREE.Vector3(0, 0, 0);
  const box = buildWorldBox();
  if (!box) return new THREE.Vector3(0, 0, 0);
  return new THREE.Vector3(
    -(box.min.x + box.max.x) / 2,
    -box.min.y,
    -(box.min.z + box.max.z) / 2
  );
}

function syncOriginToggles() {
  document.querySelectorAll('[data-origin-toggle]').forEach(el => { el.checked = exportOriginBase; });
}

function toggleOriginBase(value) {
  exportOriginBase = !!value;
  try { localStorage.setItem('buildlab_origin_base', exportOriginBase ? '1' : '0'); } catch (e) {}
  syncOriginToggles();
  toast(exportOriginBase ? 'Exports will use the base centre as 0,0,0' : 'Exports keep the build position');
}

function pivotStatus() {
  const box = buildWorldBox();
  if (!box) return {text: 'Pivot: no visible parts', centred: false, grounded: false};
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const centred = Math.abs(cx) <= 0.01 && Math.abs(cz) <= 0.01;
  const grounded = Math.abs(box.min.y) <= 0.01;
  let text;
  if (centred && grounded) text = 'Pivot: centred on X/Z, base at 0';
  else {
    const bits = [];
    if (!centred) bits.push('X/Z off by ' + (cx * blockMetres).toFixed(2) + ', ' + (cz * blockMetres).toFixed(2) + ' m');
    if (!grounded) bits.push('base at ' + (box.min.y * blockMetres).toFixed(2) + ' m');
    text = 'Pivot: ' + bits.join(' · ');
  }
  return {text, centred, grounded, centre: {x: cx, z: cz}, minY: box.min.y};
}

// -------------------------------------------------------
// BLOCK MANAGEMENT
// -------------------------------------------------------
function addBlock(x, y, z, w=1, h=1, d=1, colour=currentColour, shape=currentShape, rot=0, rotX=0, rotZ=0) {
  const geo = getCachedGeometry(shape, w, h, d);
  const mat = getPooledMaterial(colour, 0.1, 0.55, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y + h/2, z);
  mesh.rotation.set(rotX * Math.PI / 180, rot * Math.PI / 180, rotZ * Math.PI / 180);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { w, h, d, colour, shape, rot, rotX: rotX||0, rotZ: rotZ||0, isBlock: true, blockId: 'b_' + Math.random().toString(36).slice(2,9) };
  scene.add(mesh);
  blocks.push(mesh);
  updateStats();
  requestRender();
  return mesh;
}

// A2558: project the top-down block layout into a grid World Builder can paste.
function buildLabGridData() {
  const cell = Math.max(0.5, Number(GRID) || 1);
  const list = blocks.filter(b => !b.userData.hidden && b.visible !== false && b.parent);
  if (!list.length) return { app: 'jvds-buildlab-grid', version: 1, cell, cols: 1, rows: 1, cells: [null] };
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  list.forEach(b => {
    const p = b.position, u = b.userData;
    const w = Number(u.w) || 1, d = Number(u.d) || 1;
    minX = Math.min(minX, p.x - w / 2); maxX = Math.max(maxX, p.x + w / 2);
    minZ = Math.min(minZ, p.z - d / 2); maxZ = Math.max(maxZ, p.z + d / 2);
  });
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell));
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const cells = new Array(cols * rows).fill(null);
  list.forEach(b => {
    const p = b.position, u = b.userData;
    const w = Number(u.w) || 1, d = Number(u.d) || 1, h = Number(u.h) || 1;
    const top = p.y + h / 2;
    const x0 = Math.floor((p.x - w / 2 - minX) / cell);
    const x1 = Math.ceil((p.x + w / 2 - minX) / cell);
    const z0 = Math.floor((p.z - d / 2 - minZ) / cell);
    const z1 = Math.ceil((p.z + d / 2 - minZ) / cell);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      if (x < 0 || z < 0 || x >= cols || z >= rows) continue;
      const i = z * cols + x;
      if (!cells[i] || cells[i].h < top) cells[i] = { h: Math.round(top * 100) / 100, color: u.colour || '#888888', shape: u.shape || 'box' };
    }
  });
  return { app: 'jvds-buildlab-grid', version: 1, cell, cols, rows, cells };
}

function exportBuildLabGrid() {
  try { coachStep('export'); } catch (e) {}
  const data = buildLabGridData();
  const text = JSON.stringify(data);
  try { localStorage.setItem('jvds_buildlab_grid', text); } catch (e) {}
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => toast('Grid copied. Open the Level Designer and paste it.'),
      () => toast('Grid saved. Open the Level Designer and use BuildLab grid.')
    );
  } else {
    toast('Grid saved. Open the Level Designer and use BuildLab grid.');
  }
  return data;
}

try { window.JVDSBuildLabGrid = { data: buildLabGridData, export: exportBuildLabGrid }; } catch (e) {}
window.exportBuildLabGrid = exportBuildLabGrid;
// A3276: save the grid and open the Level Designer that consumes it in one click.
function exportGridToLevelDesigner() {
  exportBuildLabGrid();
  try { window.open('/tools/level-designer.html', '_blank', 'noopener'); } catch (e) {}
}
window.exportGridToLevelDesigner = exportGridToLevelDesigner;

function deleteBlock(mesh) {
  if (!mesh) return;
  if (!mesh.userData.modOwner && mesh.userData.mods) {
    modifierClonesOf(mesh).forEach(clone => deleteBlock(clone));
  }
  scene.remove(mesh);
  if (!mesh.userData.isImported) {
    if (mesh.geometry.disposeBoundsTree) try{ mesh.geometry.disposeBoundsTree(); }catch(e){}
    mesh.geometry.dispose();
    // pooled materials are shared - do not dispose
  }
  // Imported geometry is kept alive so undo can re-add the mesh reference.
  blocks = blocks.filter(b => b !== mesh);
  if (selectedBlock === mesh) {
    selectedBlock = null;
    window.highlight.visible = false;
    document.getElementById('propPanel').style.display = 'none';
  }
  updateStats();
  requestRender();
}

function multiSelectionActive() {
  return selectedBlocks.length > 1 && !!multiPivot;
}

function selectionWorldBox() {
  if (!selectedBlocks.length) return null;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  selectedBlocks.forEach(mesh => box.expandByObject(mesh));
  return box.isEmpty() ? null : box;
}

function attachSelectionGizmo() {
  if (!transformControls) return;
  if (multiSelectionActive()) {
    const box = selectionWorldBox();
    if (box) {
      const centre = box.getCenter(new THREE.Vector3());
      multiPivot.position.copy(centre);
      multiPivot.rotation.set(0, 0, 0);
      multiPivot.scale.set(1, 1, 1);
      multiPivot.updateMatrixWorld(true);
      transformControls.attach(multiPivot);
      return;
    }
  }
  if (selectedBlock) transformControls.attach(selectedBlock);
  else transformControls.detach();
}

function beginMultiTransform() {
  if (!multiSelectionActive()) return;
  multiPivot.updateMatrixWorld(true);
  multiStart = {
    pivotInverse: multiPivot.matrixWorld.clone().invert(),
    items: selectedBlocks.map(mesh => {
      mesh.updateWorldMatrix(true, false);
      const parent = mesh.parent || scene;
      parent.updateMatrixWorld(true);
      return {
        mesh,
        world: mesh.matrixWorld.clone(),
        parentInverse: parent.matrixWorld.clone().invert()
      };
    })
  };
}

function applyMultiTransform() {
  if (!multiStart || !multiPivot) return;
  multiPivot.updateMatrixWorld(true);
  const delta = new THREE.Matrix4().multiplyMatrices(multiPivot.matrixWorld, multiStart.pivotInverse);
  multiStart.items.forEach(item => {
    const target = new THREE.Matrix4().multiplyMatrices(delta, item.world);
    const local = new THREE.Matrix4().multiplyMatrices(item.parentInverse, target);
    local.decompose(item.mesh.position, item.mesh.quaternion, item.mesh.scale);
    item.mesh.updateMatrixWorld(true);
  });
  updateMultiHighlights();
  requestRender();
}

function endMultiTransform() {
  if (!multiStart) return;
  // Multi-scale is relative to the shared pivot, so do not re-anchor each part
  // to its own base (that would collapse the group's new spacing).
  multiStart.items.forEach(item => bakeMeshTransform(item.mesh, false));
  multiStart = null;
  attachSelectionGizmo();
  syncSelectedInputs();
  updateStats();
  requestRender();
}

function syncSelectedInputs() {
  const m = selectedBlock;
  if (!m) return;
  const d = m.userData;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  [['W', d.w], ['H', d.h], ['D', d.d], ['Rot', d.rot || 0], ['RotX', d.rotX || 0], ['RotZ', d.rotZ || 0]]
    .forEach(pair => {
      setVal('prop' + pair[0], pair[1]);
      setVal('prop' + pair[0] + 'Num', pair[1]);
      setTxt('prop' + pair[0] + 'Val', pair[1]);
    });
  setTxt('propYVal', +(m.position.y - (d.h || 1) / 2).toFixed(2));
}

function bakeMeshTransform(mesh, anchorBase = true) {
  if (!mesh || mesh.userData.isImported) return;
  const d = mesh.userData;
  const s = mesh.scale;
  if (Math.abs(s.x - 1) > 1e-4 || Math.abs(s.y - 1) > 1e-4 || Math.abs(s.z - 1) > 1e-4) {
    // Scale happens around the block centre, which pushed a grounded block
    // through the floor. Keep its base where it was and grow upwards.
    const baseY = mesh.position.y - (d.h || 1) / 2;
    d.w = Math.max(0.1, +(d.w * Math.abs(s.x)).toFixed(3));
    d.h = Math.max(0.1, +(d.h * Math.abs(s.y)).toFixed(3));
    d.d = Math.max(0.1, +(d.d * Math.abs(s.z)).toFixed(3));
    mesh.scale.set(1, 1, 1);
    mesh.geometry = getCachedGeometry(d.shape, d.w, d.h, d.d);
    if (anchorBase) mesh.position.y = baseY + d.h / 2;
    try { coachStep('resize'); } catch (e) {}
  }
  const e = new THREE.Euler().setFromQuaternion(mesh.quaternion, 'XYZ');
  const deg = v => {
    let x = v * 180 / Math.PI;
    x = ((x % 360) + 360) % 360;
    return +x.toFixed(2);
  };
  d.rotX = deg(e.x);
  d.rot = deg(e.y);
  d.rotZ = deg(e.z);
  mesh.rotation.set(e.x, e.y, e.z);
}

function bakeGizmoTransform() {
  if (!selectedBlock) return;
  bakeMeshTransform(selectedBlock);
  if (window.highlight) {
    selectedBlock.updateWorldMatrix(true, false);
    window.highlight.position.setFromMatrixPosition(selectedBlock.matrixWorld);
    window.highlight.quaternion.setFromRotationMatrix(selectedBlock.matrixWorld);
    window.highlight.scale.set(
      (selectedBlock.userData.w || 1) * 1.05,
      (selectedBlock.userData.h || 1) * 1.05,
      (selectedBlock.userData.d || 1) * 1.05
    );
  }
  syncSelectedInputs();
  updateStats();
  requestRender();
}

function selectBlock(mesh) {
  if (mesh && mesh.userData && mesh.userData.modOwner) {
    const owner = blocks.find(b => b.userData.blockId === mesh.userData.modOwner);
    if (owner) mesh = owner;
  }
  clearArrayPreview();
  hideHoverInfo();
  selectedBlock = mesh;
  markInstancesDirty();
  mesh.updateWorldMatrix(true, false);
  window.highlight.position.setFromMatrixPosition(mesh.matrixWorld);
  window.highlight.quaternion.setFromRotationMatrix(mesh.matrixWorld);
  window.highlight.scale.set(
    (mesh.userData.w||1) * 1.05,
    (mesh.userData.h||1) * 1.05,
    (mesh.userData.d||1) * 1.05
  );
  window.highlight.visible = true;

  const pp = document.getElementById('propPanel');
  pp.style.display = 'block';

  // Populate block name
  const nameInput = document.getElementById('propBlockName');
  if (nameInput) nameInput.value = mesh.userData.blockName || '';

  if (mesh.userData.isImported) {
    // Imported OBJ, disable all sliders, show info label
    ['propW','propH','propD','propRot','propRotX','propRotZ','propWNum','propHNum','propDNum','propRotNum','propRotXNum','propRotZNum'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = true;
    });
    document.getElementById('propWVal').textContent = (mesh.userData.w||1).toFixed(1);
    document.getElementById('propHVal').textContent = (mesh.userData.h||1).toFixed(1);
    document.getElementById('propDVal').textContent = (mesh.userData.d||1).toFixed(1);
    document.getElementById('propRotVal').textContent = '';
    document.getElementById('propYVal').textContent = Math.round(mesh.position.y - (mesh.userData.h||1)/2);
    // Show imported badge if not already there
    if (!document.getElementById('importedNote')) {
      const note = document.createElement('div');
      note.id = 'importedNote';
      note.style.cssText = 'font-size:.6rem;color:var(--accent3);margin-bottom:8px;';
      note.textContent = '✅ Imported mesh, sliders locked';
      pp.insertBefore(note, pp.querySelector('.prop-row'));
    }
  } else {
    // Native block, enable sliders, remove any imported note
    ['propW','propH','propD','propRot','propRotX','propRotZ','propWNum','propHNum','propDNum','propRotNum','propRotXNum','propRotZNum'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = false;
    });
    const note = document.getElementById('importedNote');
    if (note) note.remove();
    syncSelectedInputs();

    // Update material sliders
    if (mesh.material) {
      const metallic = mesh.material.metalness || 0;
      const roughness = mesh.material.roughness !== undefined ? mesh.material.roughness : 0.5;
      const opacity = mesh.userData.opacity !== undefined ? mesh.userData.opacity : 1;
      document.getElementById('propMetallic').value = metallic;
      document.getElementById('propMetallicVal').textContent = metallic.toFixed(1);
      document.getElementById('propRoughness').value = roughness;
      document.getElementById('propRoughnessVal').textContent = roughness.toFixed(1);
      document.getElementById('propOpacity').value = opacity;
      document.getElementById('propOpacityVal').textContent = opacity.toFixed(1);
    }
  }

  // Attach gizmo to selected block (desktop only  on touch the gizmo handles
  // fight tap-to-place; mobile uses the drawer's Move/Resize tools instead)
  if (transformControls && !isMobileRender) {
    attachSelectionGizmo();
    transformControls.setMode(gizmoMode);
    updateGizmoUI();
  }
  requestRender();
  try { renderOutliner(); } catch(e) {}
  try { syncPositionInputs(); } catch(e) {}
  updateScaleReadout();
  updateSelectionBar();
}

function moveBlockY(dir) {
  if (!selectedBlock) return;
  pushHistory('moveY');
  selectedBlock.position.y += dir;
  window.highlight.position.copy(selectedBlock.position);
  const yBase = Math.round(selectedBlock.position.y - (selectedBlock.userData.h||1)/2);
  document.getElementById('propYVal').textContent = yBase;
  markInstancesDirty();
  requestRender();
  toast(dir > 0 ? '⬆ Moved up' : '⬇ Moved down');
}

function deselectBlock() {
  clearArrayPreview();
  markInstancesDirty();
  selectedBlock = null;
  selectedBlocks = [];
  clearMultiHighlights();
  multiStart = null;
  if (transformControls) {
    transformControls.detach();
  }
  if (multiPivot) {
    multiPivot.position.set(0, 0, 0);
    multiPivot.rotation.set(0, 0, 0);
    multiPivot.scale.set(1, 1, 1);
  }
  document.getElementById('propPanel').style.display = 'none';
  try { renderOutliner(); } catch(e) {}
  updateScaleReadout();
  updateSelectionBar();
}

// Multi-select highlight meshes
let _multiHighlights = [];

function clearMultiHighlights() {
  _multiHighlights.forEach(h => {
    scene.remove(h);
    h.geometry.dispose();
    h.material.dispose();
  });
  _multiHighlights = [];
}

function toggleMultiSelect(mesh) {
  if (selectedBlocks.length === 0 && selectedBlock && selectedBlock !== mesh) {
    selectedBlocks = [selectedBlock];
  }
  const idx = selectedBlocks.indexOf(mesh);
  if (idx >= 0) {
    selectedBlocks.splice(idx, 1);
  } else {
    selectedBlocks.push(mesh);
  }
  // Set selectedBlock to last one for property panel
  selectedBlock = selectedBlocks.length > 0 ? selectedBlocks[selectedBlocks.length - 1] : null;
  updateMultiHighlights();
  if (selectedBlock) {
    selectBlock(selectedBlock); // refresh property panel
  } else {
    document.getElementById('propPanel').style.display = 'none';
    if (transformControls) transformControls.detach();
  }
}

function toggleMobileMulti() {
  mobileMulti = !mobileMulti;
  const btn = document.querySelector('[data-on="toggleMobileMulti"]');
  if (btn) {
    btn.classList.toggle('active', mobileMulti);
    btn.setAttribute('aria-pressed', mobileMulti ? 'true' : 'false');
    btn.style.background = mobileMulti ? 'rgba(0,212,170,.25)' : '';
    btn.style.borderColor = mobileMulti ? 'var(--accent3)' : '';
  }
  toast(mobileMulti ? 'Multi-select on: tap blocks to add or remove' : 'Multi-select off');
}

function mobileSelection() {
  if (selectedBlocks.length) return selectedBlocks.slice();
  return selectedBlock ? [selectedBlock] : [];
}

function nudgeSelection(dx, dy, dz) {
  const sel = mobileSelection();
  if (!sel.length) { toast('Select blocks first'); return; }
  pushHistory('nudge');
  const delta = new THREE.Vector3(dx, dy, dz);
  sel.forEach(mesh => {
    const parent = mesh.parent || scene;
    parent.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const local = delta.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(inverse));
    mesh.position.add(local);
    mesh.updateMatrixWorld(true);
  });
  updateMultiHighlights();
  if (selectedBlock) selectBlock(selectedBlock);
  updateStats();
  requestRender();
}

function rotateSelectionY() {
  const sel = mobileSelection();
  if (!sel.length) { toast('Select blocks first'); return; }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  sel.forEach(mesh => box.expandByObject(mesh));
  if (box.isEmpty()) return;
  const centre = box.getCenter(new THREE.Vector3());
  pushHistory('rotate-selection');
  const delta = new THREE.Matrix4().makeTranslation(centre.x, centre.y, centre.z)
    .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))
    .multiply(new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
  sel.forEach(mesh => {
    mesh.updateWorldMatrix(true, false);
    const parent = mesh.parent || scene;
    parent.updateMatrixWorld(true);
    const target = new THREE.Matrix4().multiplyMatrices(delta, mesh.matrixWorld);
    const local = new THREE.Matrix4().multiplyMatrices(parent.matrixWorld.clone().invert(), target);
    local.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.updateMatrixWorld(true);
  });
  sel.forEach(mesh => bakeMeshTransform(mesh));
  updateMultiHighlights();
  if (selectedBlock) selectBlock(selectedBlock);
  updateStats();
  requestRender();
  toast('Rotated selection 90 degrees');
}

function deleteSelectionMobile() {
  if (selectedBlocks.length) { deleteSelectedBlocks(); return; }
  if (selectedBlock) { deleteSelected(); return; }
  toast('Select blocks first');
}

function nudgeStep() {
  return GRID > 0 ? GRID : 1;
}

// Floating selection toolbar: nudge, rotate, duplicate, drop, stack, delete.
function updateSelectionBar() {
  const bar = document.getElementById('selectionBar');
  if (!bar) return;
  const sel = mobileSelection();
  bar.classList.toggle('show', sel.length > 0);
  const count = document.getElementById('selectionBarCount');
  if (count) count.textContent = sel.length + (sel.length === 1 ? ' block' : ' blocks');
}

function selectionNudge(dx, dy, dz) {
  const step = nudgeStep();
  nudgeSelection(dx * step, dy * step, dz * step);
  updateSelectionBar();
}

function selectionRotate() {
  rotateSelectionY();
  updateSelectionBar();
}

function selectionDuplicate() {
  if (selectedBlocks.length === 0 && selectedBlock) selectedBlocks = [selectedBlock];
  if (!selectedBlocks.length) { toast('Select blocks first'); return; }
  duplicateSelectedBlocks();
  updateSelectionBar();
}

function selectionDelete() {
  if (selectedBlocks.length === 0 && selectedBlock) selectedBlocks = [selectedBlock];
  if (selectedBlocks.length > 1) { deleteSelectedBlocks(); }
  else if (selectedBlock) { deleteSelected(); }
  else { toast('Select blocks first'); return; }
  updateSelectionBar();
}

function selectionDeselect() {
  deselectBlock();
  updateSelectionBar();
}

function selectionDropToGround() {
  const sel = mobileSelection();
  if (!sel.length) { toast('Select blocks first'); return; }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  sel.forEach(mesh => box.expandByObject(mesh));
  if (box.isEmpty()) return;
  const dy = -box.min.y;
  if (Math.abs(dy) < 0.005) { toast('Already on the floor'); return; }
  pushHistory('drop-floor');
  sel.forEach(mesh => { mesh.position.y += dy; mesh.updateMatrixWorld(true); });
  updateMultiHighlights();
  if (selectedBlock) selectBlock(selectedBlock);
  updateStats();
  requestRender();
  toast('Dropped to the floor');
}

function selectionStack() {
  const sel = mobileSelection();
  if (!sel.length) { toast('Select blocks first'); return; }
  scene.updateMatrixWorld(true);
  const selectedSet = new Set(sel);
  let moved = 0;
  sel.forEach(mesh => {
    const box = new THREE.Box3().setFromObject(mesh);
    let top = -Infinity;
    blocks.forEach(other => {
      if (selectedSet.has(other)) return;
      const ob = new THREE.Box3().setFromObject(other);
      const overX = box.min.x < ob.max.x - 1e-4 && box.max.x > ob.min.x + 1e-4;
      const overZ = box.min.z < ob.max.z - 1e-4 && box.max.z > ob.min.z + 1e-4;
      if (overX && overZ && ob.max.y <= box.min.y + 0.05 && ob.max.y > top) top = ob.max.y;
    });
    if (top > -Infinity && Math.abs(top - box.min.y) > 0.005) {
      if (!moved) pushHistory('stack');
      mesh.position.y += top - box.min.y;
      mesh.updateMatrixWorld(true);
      moved++;
    }
  });
  if (!moved) { toast('Nothing underneath to stack on'); return; }
  updateMultiHighlights();
  if (selectedBlock) selectBlock(selectedBlock);
  updateStats();
  requestRender();
  toast('Stacked on the blocks below');
}

// Complete one step in the post-template coaching panel.
function firstBuildDone() {
  try { return localStorage.getItem('buildlab_firstbuild_done') === '1'; } catch (e) { return false; }
}

function completeFirstBuild() {
  const el = document.getElementById('quickCoach');
  if (!el || firstBuildDone()) return;
  const steps = el.querySelectorAll('.qc-step');
  if (!steps.length) return;
  for (const s of steps) { if (!s.classList.contains('done')) return; }
  try { localStorage.setItem('buildlab_firstbuild_done', '1'); } catch (e) {}
  setTimeout(() => toast('Echo says: first build done. Now change one thing and export it again, or share the link.'), 900);
  setTimeout(dismissQuickCoach, 2400);
}

function coachStep(name) {
  const step = document.querySelector('#quickCoach .qc-step[data-qc="' + name + '"]');
  if (step) step.classList.add('done');
  completeFirstBuild();
}

function showQuickCoach() {
  const el = document.getElementById('quickCoach');
  if (!el || firstBuildDone()) return;
  el.querySelectorAll('.qc-step').forEach(s => s.classList.remove('done'));
  el.classList.add('show');
}

function dismissQuickCoach() {
  const el = document.getElementById('quickCoach');
  if (el) el.classList.remove('show');
}

function updateMultiHighlights() {
  markInstancesDirty();
  clearMultiHighlights();
  selectedBlocks.forEach(mesh => {
    const box = new THREE.BoxGeometry(
      (mesh.userData.w||1) * 1.05,
      (mesh.userData.h||1) * 1.05,
      (mesh.userData.d||1) * 1.05
    );
    const mat = new THREE.MeshBasicMaterial({ color: 0x00d4aa, wireframe: true, transparent: true, opacity: 0.5 });
    const hl = new THREE.Mesh(box, mat);
    mesh.updateWorldMatrix(true, false);
    hl.position.setFromMatrixPosition(mesh.matrixWorld);
    hl.quaternion.setFromRotationMatrix(mesh.matrixWorld);
    scene.add(hl);
    _multiHighlights.push(hl);
  });
  updateSelectionBar();
}

function selectAllBlocks() {
  selectedBlocks = [...blocks];
  if (selectedBlocks.length > 0) {
    selectedBlock = selectedBlocks[0];
    selectBlock(selectedBlock);
  }
  updateMultiHighlights();
  toast('Selected ' + selectedBlocks.length + ' blocks');
}

function deleteSelectedBlocks() {
  if (selectedBlocks.length === 0) return;
  pushHistory();
  const count = selectedBlocks.length;
  [...selectedBlocks].forEach(b => deleteBlock(b));
  selectedBlocks = [];
  toast('Deleted ' + count + ' blocks');
}

// -------------------------------------------------------
// RADIAL QUICK MENU (A2747)
// Long-press a part or tap the quick-actions button to get move, scale,
// rotate, paint and delete at the finger. Actions use the same tool paths as
// the main toolbar, and the menu closes as soon as one is picked.
// -------------------------------------------------------
let radialEl = null;
let radialBackdrop = null;
let radialTarget = null;
const RADIAL_ACTIONS = [
  { id: 'move', label: 'Move', icon: '✋' },
  { id: 'scale', label: 'Scale', icon: '↔️' },
  { id: 'rotate', label: 'Turn', icon: '🔄' },
  { id: 'paint', label: 'Paint', icon: '🎨' },
  { id: 'delete', label: 'Delete', icon: '🗑️' }
];

function ensureRadialMenu() {
  if (radialEl) return radialEl;
  radialBackdrop = document.createElement('div');
  radialBackdrop.id = 'radialBackdrop';
  radialBackdrop.style.cssText = 'display:none;position:fixed;inset:0;z-index:59;background:rgba(6,8,20,.45);';
  radialBackdrop.addEventListener('pointerdown', closeRadialMenu);
  document.body.appendChild(radialBackdrop);
  radialEl = document.createElement('div');
  radialEl.id = 'radialMenu';
  radialEl.setAttribute('role', 'menu');
  radialEl.setAttribute('aria-hidden', 'true');
  radialEl.style.cssText = 'display:none;position:fixed;z-index:60;width:210px;height:210px;transform:translate(-50%,-50%);pointer-events:none;';
  RADIAL_ACTIONS.forEach((action, i) => {
    const angle = (-90 + i * (360 / RADIAL_ACTIONS.length)) * Math.PI / 180;
    const bx = 105 + Math.cos(angle) * 74;
    const by = 105 + Math.sin(angle) * 74;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'radial-item';
    btn.dataset.radial = action.id;
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('aria-label', action.label);
    btn.innerHTML = '<span aria-hidden="true" style="font-size:1.15rem;">' + action.icon + '</span><span style="font-size:.58rem;font-weight:800;">' + action.label + '</span>';
    btn.style.cssText = 'position:absolute;left:' + bx + 'px;top:' + by + 'px;transform:translate(-50%,-50%);pointer-events:auto;width:62px;height:62px;border-radius:50%;border:2px solid rgba(0,212,170,.6);background:rgba(17,20,40,.94);color:#eafff9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.45);';
    btn.addEventListener('click', () => radialAction(action.id));
    radialEl.appendChild(btn);
  });
  const hub = document.createElement('div');
  hub.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:46px;height:46px;border-radius:50%;background:rgba(0,212,170,.14);border:1px solid rgba(0,212,170,.35);display:flex;align-items:center;justify-content:center;color:#00d4aa;font-size:1rem;pointer-events:none;';
  hub.textContent = '🧰';
  radialEl.appendChild(hub);
  document.body.appendChild(radialEl);
  return radialEl;
}

function radialMenuState() {
  const items = radialEl ? Array.from(radialEl.querySelectorAll('.radial-item')).map(b => b.dataset.radial) : [];
  return {
    open: !!(radialEl && radialEl.style.display !== 'none'),
    actions: items,
    target: radialTarget ? (radialTarget.userData.blockId || 'part') : null
  };
}

function openRadialMenu(e) {
  ensureRadialMenu();
  radialTarget = selectedBlock || selectedBlocks[0] || null;
  if (e && typeof e.clientX === 'number') {
    const x = Math.min(Math.max(105, e.clientX), window.innerWidth - 105);
    const y = Math.min(Math.max(105, e.clientY), window.innerHeight - 105);
    radialEl.style.left = x + 'px';
    radialEl.style.top = y + 'px';
  } else {
    radialEl.style.left = (window.innerWidth / 2) + 'px';
    radialEl.style.top = (window.innerHeight / 2) + 'px';
  }
  radialBackdrop.style.display = 'block';
  radialEl.style.display = 'block';
  radialEl.setAttribute('aria-hidden', 'false');
  const firstItem = radialEl.querySelector('.radial-item');
  if (firstItem) { try { firstItem.focus(); } catch (e) {} }
  requestRender(150);
  return radialEl;
}

function closeRadialMenu() {
  if (!radialEl) return;
  radialEl.style.display = 'none';
  radialEl.setAttribute('aria-hidden', 'true');
  if (radialBackdrop) radialBackdrop.style.display = 'none';
  radialTarget = null;
}

function radialAction(action) {
  let target = radialTarget || selectedBlock;
  if (target) {
    selectedBlocks = selectedBlocks.includes(target) ? selectedBlocks : [target];
    selectedBlock = target;
    selectBlock(target);
    updateMultiHighlights();
  }
  closeRadialMenu();
  if (action === 'move') { setTool('move'); toast('Move: drag the arrows'); return true; }
  if (action === 'scale') { setTool('resize'); toast('Scale: drag the handles'); return true; }
  if (action === 'rotate') { rotateSelectionY(); return true; }
  if (action === 'paint') { setTool('paint'); toast('Paint: tap a block'); return true; }
  if (action === 'delete') {
    if (selectedBlocks.length) deleteSelectedBlocks();
    else if (selectedBlock) { pushHistory(); deleteBlock(selectedBlock); }
    return true;
  }
  return false;
}

let _radialPressTimer = null;
let _radialPressX = 0;
let _radialPressY = 0;
let _radialPressFired = false;

function cancelRadialPress() {
  if (_radialPressTimer) { clearTimeout(_radialPressTimer); _radialPressTimer = null; }
}

function startRadialPress(clientX, clientY) {
  _radialPressX = clientX;
  _radialPressY = clientY;
  _radialPressFired = false;
  cancelRadialPress();
  _radialPressTimer = setTimeout(() => {
    _radialPressTimer = null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(blocks);
    if (hits.length) {
      const mesh = hits[0].object;
      const owner = mesh.userData.modOwner ? blocks.find(b => b.userData.blockId === mesh.userData.modOwner) : mesh;
      if (owner) {
        selectedBlocks = [owner];
        selectedBlock = owner;
        selectBlock(owner);
        updateMultiHighlights();
      }
    }
    _radialPressFired = true;
    openRadialMenu({ clientX, clientY, fromTouch: true });
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) {} }
  }, 550);
}

function duplicateSelectedBlocks() {
  if (selectedBlocks.length === 0) return;
  pushHistory();
  const newSelection = [];
  selectedBlocks.forEach(b => {
    const d = b.userData;
    const m = addBlock(
      b.position.x + 1, b.position.y - d.h/2, b.position.z,
      d.w, d.h, d.d, d.colour, d.shape, d.rot, d.rotX, d.rotZ
    );
    if (m.material && b.material) {
      m.material.metalness = b.material.metalness;
      m.material.roughness = b.material.roughness;
    }
    if (d.opacity !== undefined && d.opacity < 1) {
      m.material.transparent = true;
      m.material.opacity = d.opacity;
      m.material.needsUpdate = true;
      m.userData.opacity = d.opacity;
    }
    if (d.blockName) m.userData.blockName = d.blockName;
    if (d.robloxMaterial) m.userData.robloxMaterial = d.robloxMaterial;
    newSelection.push(m);
  });
  selectedBlocks = newSelection;
  selectedBlock = newSelection[0] || null;
  updateMultiHighlights();
  updateSelectionBar();
  toast('Duplicated ' + newSelection.length + ' blocks');
}

function updateProp(prop, val) {
  if (!selectedBlock || selectedBlock.userData.isImported) return;
  let n = parseFloat(val);
  if (!isFinite(n)) return;
  pushHistory('resize');
  const d = selectedBlock.userData;
  const block = selectedBlock;
  const baseY = block.position.y - (d.h || 1) / 2;
  if (prop === 'w' || prop === 'h' || prop === 'd') {
    n = Math.max(0.1, Math.min(50, n));
    d[prop] = +n.toFixed(3);
    // pooled geometries are shared - do not dispose the old one
    block.geometry = getCachedGeometry(d.shape, d.w, d.h, d.d);
    block.position.y = baseY + d.h / 2;
    coachStep('resize');
  } else if (prop === 'rot' || prop === 'rotX' || prop === 'rotZ') {
    n = ((n % 360) + 360) % 360;
    d[prop] = +n.toFixed(2);
    block.rotation.set((d.rotX || 0) * Math.PI / 180, (d.rot || 0) * Math.PI / 180, (d.rotZ || 0) * Math.PI / 180);
  }
  if (window.highlight) {
    window.highlight.scale.set((d.w || 1) * 1.05, (d.h || 1) * 1.05, (d.d || 1) * 1.05);
  }
  syncSelectedInputs();
  updateStats();
  requestRender();
}

function duplicateSelected() {
  if (!selectedBlock) return;
  pushHistory();
  const d = selectedBlock.userData;
  addBlock(
    selectedBlock.position.x + 1,
    selectedBlock.position.y - d.h/2,
    selectedBlock.position.z,
    d.w, d.h, d.d, d.colour, d.shape, d.rot, d.rotX, d.rotZ
  );
  toast('Block duplicated!');
}

function deleteSelected() {
  if (!selectedBlock) return;
  pushHistory();
  deleteBlock(selectedBlock);
  toast('Block deleted');
}

// -------------------------------------------------------
// QUICK BUILDS & TEMPLATES
// -------------------------------------------------------
// Drop the whole build onto the ground using accurate world bounds. The old
// centre-minus-half-height maths ignored rotations, so turned parts (wheels,
// angled wings) sat below the floor after grounding.
function groundAllBlocks() {
  if (!blocks.length) return;
  scene.updateMatrixWorld(true);
  let minY = Infinity;
  blocks.forEach(b => {
    const box = new THREE.Box3().setFromObject(b);
    if (box.min.y < minY) minY = box.min.y;
  });
  if (Number.isFinite(minY) && Math.abs(minY) > 0.001) {
    blocks.forEach(b => { b.position.y -= minY; });
  }
}

function quickBuild(type) {
  pushHistory();
  clearAll(true);
  const B = (x,y,z,w,h,d,c,s,r,rotX,rotZ) => addBlock(x,y,z,w,h,d,c,s||'box',r||0,rotX||0,rotZ||0);

  if (type === 'sword') {
    // Blade - starts on the guard top and tapers to the tip
    B(0,1.1,0, 0.3,4,0.3, '#d0d0d0', 'box');
    B(0,5.1,0, 0.25,0.6,0.25, '#d0d0d0', 'box');
    B(0,5.7,0, 0.15,0.4,0.15, '#d0d0d0', 'box');
    // Fuller (groove) stays inside the blade
    B(0,1.6,0.17, 0.15,3.2,0.05, '#b0b0b0', 'box');
    // Guard
    B(0,0.8,0, 2.2,0.3,0.6, '#c9a84c', 'box');
    B(0,0.8,0, 0.4,0.3,1.2, '#c9a84c', 'box');
    // Handle wrap
    B(0,-0.5,0, 0.45,1.8,0.45, '#6b4a2a', 'cylinder');
    B(0,-0.2,0, 0.5,0.15,0.5, '#5a3a1a', 'box');
    B(0,0.1,0, 0.5,0.15,0.5, '#5a3a1a', 'box');
    // Pommel (now touches handle bottom)
    B(0,-0.8,0, 0.55,0.3,0.55, '#c9a84c', 'sphere');
    buildName = 'Sword';
  } else if (type === 'house') {
    // Foundation (sits on the ground; walls overlap its top so there is no seam)
    B(0,0,0, 7,0.3,6, '#888888', 'box');
    // Walls (snapped into the foundation top)
    B(0,0.15,0, 6,3,5, '#e8d5b0', 'box');
    // Door frame
    B(0,0.8,2.6, 1.6,2,0.2, '#4a3520', 'box');
    B(0,0.8,2.6, 1.2,1.8,0.1, '#3a2510', 'box');
    // Door knob (touches the door face)
    B(0.4,0.8,2.68, 0.12,0.12,0.12, '#c9a84c', 'sphere');
    // Windows
    B(-1.5,1.5,2.6, 1,1,0.15, '#87ceeb', 'box');
    B(-1.5,1.5,2.6, 1.05,0.08,0.15, '#5a3a1a', 'box');
    B(-1.5,1.5,2.6, 0.08,1.05,0.15, '#5a3a1a', 'box');
    B(1.5,1.5,2.6, 1,1,0.15, '#87ceeb', 'box');
    B(1.5,1.5,2.6, 1.05,0.08,0.15, '#5a3a1a', 'box');
    B(1.5,1.5,2.6, 0.08,1.05,0.15, '#5a3a1a', 'box');
    // Roof (two wedges forming proper A-frame, split depth)
    B(0,3.15,1.5, 7,2,3, '#e94560', 'wedge');
    B(0,3.15,-1.5, 7,2,3, '#e94560', 'wedge', 180);
    // Roof ridge (sits on peak)
    B(0,5.0,0, 0.4,0.3,6.2, '#c03040', 'box');
    // Chimney
    B(2,4,0, 0.8,2,0.8, '#8b4513', 'box');
    B(2,5.2,0, 0.9,0.2,0.9, '#7a3a0a', 'box');
    // Porch (meets the ground and the foundation front)
    B(0,0,3.2, 3,0.15,1.5, '#8b6914', 'box');
    buildName = 'House';
  } else if (type === 'tower') {
    // Base platform
    B(0,-0.2,0, 5,0.4,5, '#555555', 'box');
    // Main tower body (5 layers)
    for(let i=0;i<5;i++) B(0,0.2+i*2.2,0, 3.5,2.2,3.5, '#aaaaaa', 'box');
    // Stone detail lines
    for(let i=0;i<5;i++) B(0,0.2+i*2.2+1.1,1.76, 3.5,0.1,0.05, '#999999', 'box');
    // Top rim (sits flush on tower top 11.2)
    B(0,11.2,0, 3.8,0.3,3.8, '#888888', 'box');
    // Battlements (crenellations) sit on rim
    B(-1.5,11.5,0, 0.6,1,0.6, '#888888', 'box');
    B(1.5,11.5,0, 0.6,1,0.6, '#888888', 'box');
    B(0,11.5,-1.5, 0.6,1,0.6, '#888888', 'box');
    B(0,11.5,1.5, 0.6,1,0.6, '#888888', 'box');
    // Corner pillars (full height from platform top)
    B(-1.6,0.2, -1.6, 0.5,11.3,0.5, '#777777', 'box');
    B(1.6,0.2, -1.6, 0.5,11.3,0.5, '#777777', 'box');
    B(-1.6,0.2, 1.6, 0.5,11.3,0.5, '#777777', 'box');
    B(1.6,0.2, 1.6, 0.5,11.3,0.5, '#777777', 'box');
    // Window slits
    B(0,4,1.77, 0.4,1.2,0.1, '#333333', 'box');
    B(0,8,1.77, 0.4,1.2,0.1, '#333333', 'box');
    // Door
    B(0,1,1.77, 1.2,2,0.1, '#4a3520', 'box');
    buildName = 'Tower';
  } else if (type === 'car') {
    // Chassis
    B(0,0.1,0, 4.5,0.5,2.2, '#333333', 'box');
    // Body
    B(0,0.7,0, 4.2,0.8,2, '#e94560', 'box');
    // Cabin
    B(-0.2,1.5,0, 2.2,0.9,1.8, '#e94560', 'box');
    // Windshield (angled)
    B(0.9,1.5,0, 0.15,0.85,1.7, '#87ceeb', 'box', 15);
    // Rear window
    B(-1.2,1.5,0, 0.12,0.7,1.7, '#87ceeb', 'box', -10);
    // Side windows
    B(-0.2,1.65,0.92, 1.8,0.6,0.05, '#87ceeb', 'box');
    B(-0.2,1.65,-0.92, 1.8,0.6,0.05, '#87ceeb', 'box');
    // Headlights
    B(2.1,0.6,0.6, 0.15,0.2,0.3, '#ffff88', 'box');
    B(2.1,0.6,-0.6, 0.15,0.2,0.3, '#ffff88', 'box');
    // Tail lights
    B(-2.1,0.6,0.6, 0.15,0.2,0.3, '#ff3333', 'box');
    B(-2.1,0.6,-0.6, 0.15,0.2,0.3, '#ff3333', 'box');
    // Wheels (cylinders turned upright about X so they roll along the car)
    const wc = '#222222';
    B(-1.4,0.15,-1.2, 0.7,0.4,0.7, wc, 'cylinder', 0, 90, 0);
    B(1.4,0.15,-1.2, 0.7,0.4,0.7, wc, 'cylinder', 0, 90, 0);
    B(-1.4,0.15,1.2, 0.7,0.4,0.7, wc, 'cylinder', 0, 90, 0);
    B(1.4,0.15,1.2, 0.7,0.4,0.7, wc, 'cylinder', 0, 90, 0);
    // Hubcaps (discs on the outer face of each wheel)
    B(-1.4,0.325,-1.42, 0.35,0.05,0.35, '#cccccc', 'cylinder', 0, 90, 0);
    B(1.4,0.325,-1.42, 0.35,0.05,0.35, '#cccccc', 'cylinder', 0, 90, 0);
    B(-1.4,0.325,1.42, 0.35,0.05,0.35, '#cccccc', 'cylinder', 0, 90, 0);
    B(1.4,0.325,1.42, 0.35,0.05,0.35, '#cccccc', 'cylinder', 0, 90, 0);
    // Bumper
    B(2.25,0.35,0, 0.1,0.2,2, '#cccccc', 'box');
    B(-2.25,0.35,0, 0.1,0.2,2, '#cccccc', 'box');
    buildName = 'Car';
  } else if (type === 'robot') {
    // Feet (on ground)
    B(-0.6,0,0, 0.8,0.6,1, '#555555', 'box');
    B(0.6,0,0, 0.8,0.6,1, '#555555', 'box');
    // Legs (sit flush on feet)
    B(-0.6,0.6,0, 0.6,1.8,0.6, '#888888', 'box');
    B(0.6,0.6,0, 0.6,1.8,0.6, '#888888', 'box');
    // Knee joints (centered on leg/feet junction)
    B(-0.6,0.45,0, 0.5,0.3,0.5, '#5bc0f8', 'sphere');
    B(0.6,0.45,0, 0.5,0.3,0.5, '#5bc0f8', 'sphere');
    // Hips (sit flush on legs)
    B(0,2.4,0, 2.2,0.6,1.2, '#666666', 'box');
    // Torso (flush on hips)
    B(0,3.0,0, 2,1.8,1.2, '#e94560', 'box');
    // Chest plate
    B(0,3.4,0.62, 1.4,1.2,0.1, '#f5a623', 'box');
    // Core (arc reactor)
    B(0,3.4,0.7, 0.4,0.4,0.2, '#00d4aa', 'sphere');
    // Shoulders (tucked into the torso sides so the arms connect)
    B(-1.25,4.2,0, 0.6,0.5,0.6, '#666666', 'sphere');
    B(1.25,4.2,0, 0.6,0.5,0.6, '#666666', 'sphere');
    // Arms
    B(-1.4,3.1,0, 0.5,1.8,0.5, '#888888', 'box');
    B(1.4,3.1,0, 0.5,1.8,0.5, '#888888', 'box');
    // Hands (flush under the arms)
    B(-1.4,2.7,0, 0.45,0.4,0.5, '#555555', 'box');
    B(1.4,2.7,0, 0.45,0.4,0.5, '#555555', 'box');
    // Neck (on torso top)
    B(0,4.8,0, 0.4,0.3,0.4, '#888888', 'cylinder');
    // Head (on neck)
    B(0,5.1,0, 1.2,1,1, '#e94560', 'box');
    // Face visor
    B(0,5.2,0.52, 0.9,0.5,0.1, '#87ceeb', 'box');
    // Eyes
    B(-0.25,5.25,0.58, 0.15,0.12,0.1, '#00ff88', 'box');
    B(0.25,5.25,0.58, 0.15,0.12,0.1, '#00ff88', 'box');
    // Antenna
    B(0,5.85,0, 0.1,0.5,0.1, '#cccccc', 'cylinder');
    B(0,6.15,0, 0.2,0.2,0.2, '#ff3333', 'sphere');
    buildName = 'Robot';
  } else if (type === 'tree') {
    // Trunk (on ground)
    B(0,0,0, 0.8,2.5,0.8, '#6b4a2a', 'cylinder');
    B(0,2.5,0, 0.6,1.2,0.6, '#6b4a2a', 'cylinder');
    // Branches (attached to trunk)
    B(-0.8,1.9,0, 1.2,0.3,0.3, '#5a3a1a', 'box');
    B(0.8,2.3,0, 1,0.3,0.3, '#5a3a1a', 'box');
    // Foliage layers (bottom to top) stacked on trunk top
    B(0,2.9,0, 3,1.5,3, '#2d8a4e', 'sphere');
    B(0,3.9,0, 2.5,1.3,2.5, '#34a853', 'sphere');
    B(0,4.7,0, 1.8,1.1,1.8, '#4caf50', 'sphere');
    B(0,5.4,0, 1,0.8,1, '#66bb6a', 'sphere');
    buildName = 'Tree';
  } else if (type === 'chest') {
    // Bottom box (on ground)
    B(0,0,0, 1.6,0.8,1, '#8b6914', 'box');
    // Lid (flush on bottom)
    B(0,0.8,0, 1.6,0.3,1, '#a07818', 'box');
    // Metal bands
    B(0,0.4,0.52, 1.6,0.15,0.05, '#888888', 'box');
    B(0,0.4,-0.52, 1.6,0.15,0.05, '#888888', 'box');
    B(0,0.4,0, 1.6,0.15,0.05, '#888888', 'box');
    // Corner brackets
    B(-0.75,0.4,0.48, 0.15,0.6,0.15, '#888888', 'box');
    B(0.75,0.4,0.48, 0.15,0.6,0.15, '#888888', 'box');
    B(-0.75,0.4,-0.48, 0.15,0.6,0.15, '#888888', 'box');
    B(0.75,0.4,-0.48, 0.15,0.6,0.15, '#888888', 'box');
    // Lock
    B(0,0.4,0.53, 0.3,0.3,0.1, '#c9a84c', 'box');
    B(0,0.4,0.6, 0.15,0.15,0.1, '#c9a84c', 'sphere');
    buildName = 'Chest';
  } else if (type === 'chair') {
    // Seat (on legs)
    B(0,0.9,0, 1.5,0.2,1.5, '#8b6914', 'box');
    // Back (flush on seat)
    B(0,1.1,-0.65, 1.5,1.8,0.2, '#8b6914', 'box');
    // Back slats
    B(-0.4,1.3,-0.65, 0.15,1.4,0.1, '#a07818', 'box');
    B(0.4,1.3,-0.65, 0.15,1.4,0.1, '#a07818', 'box');
    // Legs (on ground)
    B(-0.6,0,-0.6, 0.15,0.9,0.15, '#6b4a2a', 'box');
    B(0.6,0,-0.6, 0.15,0.9,0.15, '#6b4a2a', 'box');
    B(-0.6,0,0.6, 0.15,0.9,0.15, '#6b4a2a', 'box');
    B(0.6,0,0.6, 0.15,0.9,0.15, '#6b4a2a', 'box');
    // Arm rests (on seat)
    B(-0.72,1.1,-0.15, 0.15,0.6,1, '#a07818', 'box');
    B(0.72,1.1,-0.15, 0.15,0.6,1, '#a07818', 'box');
    buildName = 'Chair';
  } else if (type === 'creature') {
    // Body (on legs)
    B(0,0.6,0, 2,1.5,1.2, '#4caf50', 'box');
    // Head (flush on body)
    B(0,2.1,0.6, 1,0.8,0.8, '#4caf50', 'box');
    // Eyes
    B(-0.25,2.3,1.02, 0.2,0.2,0.1, '#ffffff', 'sphere');
    B(0.25,2.3,1.02, 0.2,0.2,0.1, '#ffffff', 'sphere');
    B(-0.25,2.3,1.08, 0.1,0.1,0.05, '#111111', 'sphere');
    B(0.25,2.3,1.08, 0.1,0.1,0.05, '#111111', 'sphere');
    // Horns
    B(-0.35,2.5,0.4, 0.12,0.5,0.12, '#c9a84c', 'cone');
    B(0.35,2.5,0.4, 0.12,0.5,0.12, '#c9a84c', 'cone');
    // Mouth (on the front of the head)
    B(0,2.25,1.02, 0.6,0.15,0.05, '#ff6b6b', 'box');
    // Legs (on ground)
    B(-0.6,0,-0.3, 0.4,0.6,0.4, '#388e3c', 'box');
    B(0.6,0,-0.3, 0.4,0.6,0.4, '#388e3c', 'box');
    B(-0.6,0,0.3, 0.4,0.6,0.4, '#388e3c', 'box');
    B(0.6,0,0.3, 0.4,0.6,0.4, '#388e3c', 'box');
    // Tail (aligned to body rear)
    B(0,0.9,-1, 0.3,0.3,1, '#4caf50', 'box');
    B(0,1.0,-1.8, 0.2,0.2,0.6, '#4caf50', 'box');
    B(0,1.1,-2.3, 0.15,0.15,0.4, '#388e3c', 'box');
    // Wings (on body sides)
    B(-1.2,1.5,0, 1,0.6,0.15, '#66bb6a', 'box', 20);
    B(1.2,1.5,0, 1,0.6,0.15, '#66bb6a', 'box', -20);
    buildName = 'Creature';
  } else if (type === 'spaceship') {
    // Main hull (fuselage) on wings
    B(0,0.25,0, 1.2,0.8,4, '#cccccc', 'box');
    B(0,0.65,0.5, 0.9,0.5,2.5, '#5bc0f8', 'box');
    // Cockpit dome
    B(0,1.05,1.5, 0.7,0.7,0.7, '#87ceeb', 'sphere');
    // Wings (inner edge meets the hull)
    B(-2.35,0.3,0.2, 3.5,0.2,1.5, '#aaaaaa', 'box');
    B(2.35,0.3,0.2, 3.5,0.2,1.5, '#aaaaaa', 'box');
    // Wing tips (angled)
    B(-4,0.4,0, 0.5,0.3,1, '#e94560', 'box');
    B(4,0.4,0, 0.5,0.3,1, '#e94560', 'box');
    // Rear engines
    B(-0.6,0.4,-1.8, 0.5,0.5,0.6, '#333333', 'cylinder');
    B(0.6,0.4,-1.8, 0.5,0.5,0.6, '#333333', 'cylinder');
    // Engine glow (touches the rear of each nozzle)
    B(-0.6,0.4,-2.15, 0.35,0.35,0.2, '#f5a623', 'sphere');
    B(0.6,0.4,-2.15, 0.35,0.35,0.2, '#f5a623', 'sphere');
    // Nose
    B(0,0.7,2.2, 0.6,0.5,0.6, '#dddddd', 'cone');
    // Fin (grows out of the hull top)
    B(0,1.0,-0.8, 0.15,1.2,1.5, '#aaaaaa', 'box');
    // Laser cannons (hang under the wings)
    B(-1.4,0.15,0.4, 0.15,0.15,1, '#ff3333', 'cylinder');
    B(1.4,0.15,0.4, 0.15,0.15,1, '#ff3333', 'cylinder');
    buildName = 'Spaceship';
  } else if (type === 'castle') {
    // Base ground
    B(0,-0.2,0, 10,0.4,10, '#999999', 'box');
    // Main keep walls (flush on ground)
    B(0,0.2,0, 6,4,6, '#aaaaaa', 'box');
    // Keep battlements (on wall top 4.2)
    B(-2,4.2,0, 0.8,1.2,6.5, '#999999', 'box');
    B(2,4.2,0, 0.8,1.2,6.5, '#999999', 'box');
    B(0,4.2,-2, 6.5,1.2,0.8, '#999999', 'box');
    B(0,4.2,2, 6.5,1.2,0.8, '#999999', 'box');
    // Corner towers (full height from ground)
    B(-4,0.2,-4, 2,6,2, '#888888', 'cylinder');
    B(4,0.2,-4, 2,6,2, '#888888', 'cylinder');
    B(-4,0.2,4, 2,6,2, '#888888', 'cylinder');
    B(4,0.2,4, 2,6,2, '#888888', 'cylinder');
    // Tower cone roofs (on tower top 6.2)
    B(-4,6.2,-4, 2.2,1.5,2.2, '#e94560', 'cone');
    B(4,6.2,-4, 2.2,1.5,2.2, '#e94560', 'cone');
    B(-4,6.2,4, 2.2,1.5,2.2, '#e94560', 'cone');
    B(4,6.2,4, 2.2,1.5,2.2, '#e94560', 'cone');
    // Gate (flush on ground)
    B(0,0.2,3.1, 2,3,0.3, '#333333', 'box');
    // Drawbridge (on ground)
    B(0,0,4, 2,0.2,1.5, '#8b6914', 'box');
    // Flag pole rises from the keep roof, flag touches the pole
    B(0,4.2,0, 0.1,2.5,0.1, '#888888', 'cylinder');
    B(0.55,5.2,0, 1,0.6,0.1, '#e94560', 'box');
    buildName = 'Castle';
  } else if (type === 'dinosaur') {
    // Tail (each segment overlaps the one before it)
    B(-2.5,1.0,0, 1.5,0.8,0.8, '#4caf50', 'box');
    B(-3.85,0.7,0, 1.2,0.6,0.6, '#4caf50', 'box');
    B(-4.85,0.5,0, 0.8,0.4,0.4, '#4caf50', 'box');
    // Body (on legs)
    B(-0.5,1.6,0, 2.5,1.8,1.5, '#4caf50', 'box');
    // Back spines (on body top 3.4)
    B(-1.5,2.7,0, 0.2,0.8,0.2, '#f5a623', 'cone');
    B(-0.5,2.9,0, 0.2,1,0.2, '#f5a623', 'cone');
    B(0.5,2.8,0, 0.2,0.8,0.2, '#f5a623', 'cone');
    // Neck (overlaps the body, then the head)
    B(1.1,2.2,0, 0.9,1.5,0.9, '#388e3c', 'box');
    B(1.7,3.2,0, 0.8,1.2,0.8, '#388e3c', 'box');
    // Head (on neck)
    B(2.5,3.6,0, 1.5,0.9,1, '#4caf50', 'box');
    // Mouth / snout
    B(3.3,3.4,0, 0.8,0.5,0.8, '#388e3c', 'box');
    // Eyes
    B(2.5,4.1,0.45, 0.2,0.2,0.15, '#ffff00', 'sphere');
    B(2.5,4.1,-0.45, 0.2,0.2,0.15, '#ffff00', 'sphere');
    // Legs (back) on feet
    B(-0.8,0.4,0.7, 0.7,1.2,0.7, '#388e3c', 'box');
    B(-0.8,0.4,-0.7, 0.7,1.2,0.7, '#388e3c', 'box');
    // Feet (on ground)
    B(-0.8,0,0.7, 1,0.4,1, '#2e7d32', 'box');
    B(-0.8,0,-0.7, 1,0.4,1, '#2e7d32', 'box');
    // Arms (tiny, tucked into the body sides)
    B(0.9,1.4,0.7, 0.4,0.6,0.4, '#388e3c', 'box');
    B(0.9,1.4,-0.7, 0.4,0.6,0.4, '#388e3c', 'box');
    buildName = 'Dinosaur';
  } else if (type === 'rocket') {
    // Fins (touch the hull and run up its sides)
    B(-0.6,0.6,0, 0.3,1.2,0.3, '#e94560', 'box');
    B(0.6,0.6,0, 0.3,1.2,0.3, '#e94560', 'box');
    B(0,0.6,-0.6, 0.3,1.2,0.3, '#e94560', 'box');
    B(0,0.6,0.6, 0.3,1.2,0.3, '#e94560', 'box');
    // Main body (stack of cylinders)
    B(0,1,0, 1,4,1, '#eeeeee', 'cylinder');
    // Red band
    B(0,1,0, 1.05,0.4,1.05, '#e94560', 'cylinder');
    // Window (set into the hull side)
    B(0,2,0.45, 0.5,0.5,0.2, '#87ceeb', 'sphere');
    // Nose cone
    B(0,3.5,0, 0.8,2,0.8, '#e94560', 'cone');
    // Engine nozzles (flush under body)
    B(0,0.4,0, 0.8,0.6,0.8, '#888888', 'cylinder');
    B(-0.5,0,0.3, 0.35,0.4,0.35, '#555555', 'cylinder');
    B(0.5,0,0.3, 0.35,0.4,0.35, '#555555', 'cylinder');
    B(0,0,-0.5, 0.35,0.4,0.35, '#555555', 'cylinder');
    // Exhaust glow (sits on the ground under the nozzles)
    B(0,0,0, 0.5,0.4,0.5, '#f5a623', 'sphere');
    buildName = 'Rocket';
  } else if (type === 'pizza') {
    // Crust (outer ring)
    B(0,0,0, 4,0.25,4, '#c9a84c', 'cylinder');
    // Sauce layer (slightly smaller)
    B(0,0.16,0, 3.4,0.12,3.4, '#e94560', 'cylinder');
    // Cheese layer
    B(0,0.3,0, 3.2,0.1,3.2, '#ffd93d', 'cylinder');
    // Pepperoni slices
    B(-0.8,0.42,0.8, 0.5,0.1,0.5, '#c0392b', 'cylinder');
    B(0.8,0.42,0.8, 0.5,0.1,0.5, '#c0392b', 'cylinder');
    B(-0.8,0.42,-0.8, 0.5,0.1,0.5, '#c0392b', 'cylinder');
    B(0.8,0.42,-0.8, 0.5,0.1,0.5, '#c0392b', 'cylinder');
    B(0,0.42,0, 0.5,0.1,0.5, '#c0392b', 'cylinder');
    // Olives
    B(-1.5,0.42,0, 0.3,0.15,0.3, '#333333', 'sphere');
    B(1.5,0.42,0, 0.3,0.15,0.3, '#333333', 'sphere');
    B(0,0.42,1.5, 0.3,0.15,0.3, '#333333', 'sphere');
    // Basil
    B(1,0.42,-1, 0.4,0.08,0.3, '#4caf50', 'box');
    B(-1,0.42,1, 0.4,0.08,0.3, '#4caf50', 'box');
    buildName = 'Pizza';
  } else if (type === 'pickaxe') {
    // Handle
    B(0,0,0, 0.3,4,0.3, '#6b4a2a', 'cylinder');
    // Head horizontal bar
    B(0,2.2,0, 2.5,0.4,0.4, '#888888', 'box');
    // Left pick point
    B(-1.5,2.5,0, 0.5,0.8,0.3, '#aaaaaa', 'box');
    B(-1.9,2.8,0, 0.25,0.5,0.2, '#cccccc', 'box');
    // Right point (blunt)
    B(1.5,2.2,0, 0.6,0.5,0.5, '#888888', 'box');
    B(1.9,2.2,0, 0.3,0.4,0.4, '#999999', 'box');
    // Metal shine
    B(0,2.2,0.22, 2.4,0.15,0.05, '#dddddd', 'box');
    // Handle grip wrap (both on handle)
    B(0,0.5,0, 0.38,0.2,0.38, '#5a3a1a', 'box');
    B(0,0.0,0, 0.38,0.2,0.38, '#5a3a1a', 'box');
    B(0,1.5,0, 0.38,0.15,0.38, '#7a5a3a', 'box');
    buildName = 'Pickaxe';
  }
    // Auto-ground: use real world bounds so rotated parts (car wheels) land too.
    groundAllBlocks();
    document.getElementById('buildNameInput').value = buildName;
  // Select the whole template so it can be moved as one piece straight away.
  selectedBlocks = blocks.slice();
  selectedBlock = selectedBlocks[0] || null;
  if (selectedBlock) {
    selectBlock(selectedBlock);
    updateMultiHighlights();
  }
  showQuickCoach();
  toast('Template loaded! Drag any part to move the whole thing, or click Select to edit one part.');
  updateStats();
  setTimeout(() => frameAll(true), 80);
}

// -------------------------------------------------------
// EVENTS
// -------------------------------------------------------
function setupEvents() {
  const canvas = renderer.domElement;
  const vp = document.getElementById('viewport');

  // Mouse events
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseleave', hideHoverInfo);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // Any pointer interaction opens the render window so the viewport stays live
  // during hover/drag/zoom and idles shortly after (on-demand rendering).

  // Mobile swipe between panel tabs
  (function(){
    const tabBar = document.querySelector('.mob-toolbar');
    if (!tabBar) return;
    const tabs = Array.from(tabBar.querySelectorAll('.mob-tab'));
    let swipeStartX = 0, swipeStartY = 0;
    const vp = document.getElementById('viewport');
    if (!vp) return;
    vp.addEventListener('touchstart', e => {
      if (e.target && e.target.closest && e.target.closest('#touchGizmo')) return;
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
    }, {passive:true});
    vp.addEventListener('touchend', e => {
      if (e.target && e.target.closest && e.target.closest('#touchGizmo')) return;
      const dx = e.changedTouches[0].clientX - swipeStartX;
      const dy = e.changedTouches[0].clientY - swipeStartY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)*2) {
        // horizontal swipe
        const activeIdx = tabs.findIndex(t => t.classList.contains('active'));
        if (activeIdx < 0) return;
        const next = dx < 0 ? Math.min(activeIdx+1, tabs.length-1) : Math.max(activeIdx-1, 0);
        if (next !== activeIdx) tabs[next].click();
      }
    }, {passive:true});
  })();

  ['pointerdown','pointermove','pointerup','wheel','touchstart','touchmove']
    .forEach(ev => canvas.addEventListener(ev, () => requestRender(300), { passive: true }));

  // Touch events
  let lastTouchDist = 0;
  let lastTouchX = 0, lastTouchY = 0;
  let startTouchX = 0, startTouchY = 0;
  let touchMoved = false;
  const TAP_SLOP = 10; // px of finger jitter still counted as a tap, not a drag

  canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    touchMoved = false;
    if (walkMode) {
      if (e.touches.length === 1) { walkTouchX = e.touches[0].clientX; walkTouchY = e.touches[0].clientY; }
      return;
    }
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      lastTouchX = touch.clientX;
      lastTouchY = touch.clientY;
      startTouchX = touch.clientX;
      startTouchY = touch.clientY;

      if (currentTool === 'draw') { startDrawStroke(touch); return; }
      if (texturePaint.active) { texturePaintDown(touch); return; }
      startRadialPress(touch.clientX, touch.clientY);

      // Initiate move drag on touch
      if (currentTool === 'move') {
        const rect = canvas.getBoundingClientRect();
        // Use rect dimensions (CSS size) for normalised coords, matches how mouse events work
        pointer.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((touch.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(blocks);
        if (hits.length > 0) {
          const mesh = hits[0].object;
          if (selectedBlocks.includes(mesh) && selectedBlocks.length > 1) {
            selectedBlock = mesh;
            selectBlock(mesh);
          } else {
            selectedBlocks = [mesh];
            selectBlock(mesh);
            updateMultiHighlights();
          }
          moveTargets = mobileSelection();
          isMoveDrag = true;
          moveDidMove = false;
          const baseY = mesh.position.y - (mesh.userData.h || 1) / 2;
          movePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -baseY);
          const target = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(movePlane, target)) {
            moveOffset.subVectors(mesh.position, target);
            moveOffset.y = 0;
          } else {
            moveOffset.set(0, 0, 0);
          }
        } else {
          deselectBlock();
        }
      }
    } else if (e.touches.length === 2) {
      // Cancel any move drag if second finger added
      isMoveDrag = false;
      movePlane = null;
      lastTouchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (walkMode) {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        walkYaw -= (t.clientX - walkTouchX) * 0.005;
        walkPitch = Math.max(-1.2, Math.min(1.2, walkPitch - (t.clientY - walkTouchY) * 0.005));
        walkTouchX = t.clientX;
        walkTouchY = t.clientY;
        requestRender();
      }
      return;
    }
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();

      if (isDrawDrag) { extendDrawStroke(touch); return; }
      if (texturePaint.active && texturePaint.painting) { texturePaintMove(touch); return; }

      // Move drag, must check FIRST before any camera movement
      if (isMoveDrag && selectedBlock && movePlane) {
        touchMoved = true;
        pointer.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((touch.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const target = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(movePlane, target)) {
          const newX = snap(target.x + moveOffset.x);
          const newZ = snap(target.z + moveOffset.z);
          const dx = newX - selectedBlock.position.x;
          const dz = newZ - selectedBlock.position.z;
          if (dx !== 0 || dz !== 0) {
            if (!moveDidMove) { pushHistory('move'); moveDidMove = true; }
            (moveTargets && moveTargets.length ? moveTargets : [selectedBlock]).forEach(mesh => {
              mesh.position.x += dx;
              mesh.position.z += dz;
              mesh.updateMatrixWorld(true);
            });
            _multiHighlights.forEach(h => { h.position.x += dx; h.position.z += dz; });
            if (multiPivot && multiSelectionActive()) { multiPivot.position.x += dx; multiPivot.position.z += dz; }
            window.highlight.position.copy(selectedBlock.position);
            try { syncPositionInputs(); } catch (err) {}
            requestRender(400);
          }
        }
        lastTouchX = touch.clientX;
        lastTouchY = touch.clientY;
        return; // block camera orbit entirely
      }

      // Ignore sub-threshold finger jitter so a still tap still places a block.
      // Only once the finger travels past TAP_SLOP do we treat it as an orbit drag.
      if (!touchMoved) {
        const dist = Math.hypot(touch.clientX - startTouchX, touch.clientY - startTouchY);
        if (dist < TAP_SLOP) return;      // still a tap in progress
        cancelRadialPress();
        touchMoved = true;                // commit to a drag
        lastTouchX = touch.clientX;       // reset reference so we don't jump by the slop
        lastTouchY = touch.clientY;
      }

      // Drag-paint and drag-delete with one finger.
      if (currentTool === 'paint' || currentTool === 'delete') {
        pointer.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((touch.clientY - rect.top) / rect.height) * 2 + 1;
        mouseButton = 0;
        if (!dragAction) { dragAction = currentTool; dragActionPushed = false; }
        performDragAction();
        lastTouchX = touch.clientX;
        lastTouchY = touch.clientY;
        return;
      }

      // In Build Mode, suppress camera orbit so tapping/placing stays accurate.
      // In Orbit Mode (or when the drawer/toolbar has focus), allow it.
      if (window.mobMode === 'build') {
        lastTouchX = touch.clientX;
        lastTouchY = touch.clientY;
        return;
      }

      // Camera orbit (only when NOT in move drag, Orbit Mode only)
      const dx = touch.clientX - lastTouchX;
      const dy = touch.clientY - lastTouchY;
      camTheta -= dx * 0.008;
      camPhi = Math.max(0.1, Math.min(Math.PI * 0.9, camPhi + dy * 0.008));
      lastTouchX = touch.clientX;
      lastTouchY = touch.clientY;
      updateCamera();
      if (currentTool === 'add') updateGhost();
    } else if (e.touches.length === 2) {
      touchMoved = true;
      const t0 = e.touches[0], t1 = e.touches[1];
      const newDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;

      // Detect pan vs pinch: if distance change is small, it's a pan
      if (lastTouchDist > 0 && Math.abs(newDist - lastTouchDist) < 15) {
        if (window._lastMidX !== undefined) {
          const panDx = midX - window._lastMidX;
          const panDy = midY - window._lastMidY;
          camera.getWorldDirection(_panDir);
          _panRight.crossVectors(_panDir, _panUp).normalize();
          camTarget.addScaledVector(_panRight, -panDx * 0.015);
          camTarget.y += panDy * 0.015;
          updateCamera();
        }
        window._lastMidX = midX;
        window._lastMidY = midY;
      } else {
        // Pinch: proportional zoom, so a small pinch close in stays gentle.
        if (lastTouchDist > 0) camDist = clampCamDist(camDist * (lastTouchDist / newDist));
        window._lastMidX = undefined;
        window._lastMidY = undefined;
        updateCamera();
      }
      lastTouchDist = newDist;
    }
  }, { passive: false });

  canvas.addEventListener('touchend', e => {
    e.preventDefault();
    if (_radialPressFired) { _radialPressFired = false; cancelRadialPress(); return; }
    cancelRadialPress();
    if (isDrawDrag) { finishDrawStroke(); return; }
    if (texturePaint.painting) { texturePaintUp(); return; }
    if (dragAction) {
      const mode = dragAction;
      const changed = dragActionPushed;
      dragAction = null;
      dragActionPushed = false;
      mouseButton = -1;
      if (changed) {
        updateStats();
        toast(mode === 'paint' ? 'Painted!' : 'Blocks removed');
      }
    }
    if (isMoveDrag) {
      isMoveDrag = false;
      movePlane = null;
      if (moveDidMove) {
        markInstancesDirty();
        try { syncSelectedInputs(); } catch (err) {}
        try { renderOutliner(); } catch (err) {}
        updateStats();
        moveDidMove = false;
        const movedCount = moveTargets ? moveTargets.length : 1;
        moveTargets = null;
        if (touchMoved) { toast(movedCount > 1 ? 'Moved ' + movedCount + ' parts!' : 'Moved!'); return; }
      }
      moveTargets = null;
      moveDidMove = false;
    }
    if (!touchMoved && e.changedTouches.length === 1) {
      const touch = e.changedTouches[0];
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((touch.clientY - rect.top) / rect.height) * 2 + 1;
      handleAction();
    }
  }, { passive: false });

  setupTouchGizmo();
}

let mouseButton = -1;
let isMoveDrag = false;
let moveDidMove = false;
let movePlane = null;
let moveOffset = null;
let moveTargets = null;
let marqueeStart = null;
let marqueeActive = false;
// Pre-allocated vectors for pan gesture (avoids GC thrash in touch handlers)
let _panRight = null;
let _panDir = null;
let _panUp = null;
// Pre-allocated vectors for mouse pan handler
let _midRight = null;
let _midDir = null;
let _midUp = null;

function initGestureVectors() {
  moveOffset = new THREE.Vector3();
  _panRight = new THREE.Vector3();
  _panDir = new THREE.Vector3();
  _panUp = new THREE.Vector3(0, 1, 0);
  _midRight = new THREE.Vector3();
  _midDir = new THREE.Vector3();
  _midUp = new THREE.Vector3(0, 1, 0);
}

// -------------------------------------------------------
// MOBILE BUILD / ORBIT MODE CONTROLLER
//
// mobMode === 'build'  → single-finger drag is suppressed so the camera stays
//                        still; a tap still places / selects blocks.
// mobMode === 'orbit'  → single-finger drag rotates the camera as normal.
// The user switches modes with the toggle pill shown over the viewport.
// -------------------------------------------------------
window.mobMode = 'build';
(function(){
  const toggle = document.getElementById('mobModeToggle');
  if (!toggle) return;
  toggle.addEventListener('click', function(e){
    const btn = e.target.closest('.mob-mode-btn');
    if (!btn) return;
    const mode = btn.dataset.mobMode;
    if (!mode || mode === window.mobMode) return;
    window.mobMode = mode;
    toggle.querySelectorAll('.mob-mode-btn').forEach(function(b){
      const active = b.dataset.mobMode === mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    // Quick visual toast so learners know the mode changed
    if (typeof toast === 'function') {
      toast(mode === 'build' ? '👆 Build Mode - tap to place' : '🔄 Orbit Mode - drag to rotate');
    }
  });
})();

// -------------------------------------------------------
// TOUCH TRANSFORM GIZMO  (phones and tablets)
//
// On a touch device the desktop TransformControls gizmo is intentionally
// off, because its handles fight tap-to-place. Instead a learner selects a
// block, picks the Move or Resize tool, and drags a big, obvious on-screen
// handle: MOVE follows the finger on a camera-facing plane, the arrow changes
// height, and SIZE grows or shrinks the block. This is the touch equivalent of
// "click the arrows to reposition it".
// -------------------------------------------------------
const _tgProjVec = new THREE.Vector3();
const _tgWorldVec = new THREE.Vector3();
const _tgTarget = new THREE.Vector3();
const _tgNormal = new THREE.Vector3();
let _tgDrag = null;
let _tgBound = false;

function isTouchUI() {
  return !!(window._isMobileRender ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
}

function tgActive() {
  return isTouchUI() && !!selectedBlock && !selectedBlock.userData.locked &&
    (currentTool === 'move' || currentTool === 'resize');
}

// Project a world point to canvas pixels (client space).
function tgProjectClient(worldVec) {
  const rect = renderer.domElement.getBoundingClientRect();
  _tgProjVec.copy(worldVec).project(camera);
  return {
    x: rect.left + (_tgProjVec.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-_tgProjVec.y * 0.5 + 0.5) * rect.height,
    behind: _tgProjVec.z > 1
  };
}

function setupTouchGizmo() {
  const el = document.getElementById('touchGizmo');
  if (!el || _tgBound) return;
  _tgBound = true;
  el.querySelectorAll('.tg-handle').forEach(h => {
    h.addEventListener('pointerdown', tgPointerDown, { passive: false });
  });
  window.addEventListener('pointermove', tgPointerMove, { passive: false });
  window.addEventListener('pointerup', tgPointerUp, { passive: false });
  window.addEventListener('pointercancel', tgPointerUp, { passive: false });
}

function updateTouchGizmo() {
  const el = document.getElementById('touchGizmo');
  if (!el) return;
  if (!tgActive()) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
  const vp = document.getElementById('viewport');
  const vpRect = vp.getBoundingClientRect();
  const cRect = renderer.domElement.getBoundingClientRect();
  selectedBlock.getWorldPosition(_tgWorldVec);
  const c = tgProjectClient(_tgWorldVec);
  if (c.behind) { el.style.display = 'none'; return; }

  // Canvas pixels -> viewport-relative pixels (the overlay sits inside #viewport).
  const cx = (cRect.left - vpRect.left) + (c.x - cRect.left);
  const cy = (cRect.top - vpRect.top) + (c.y - cRect.top);
  const isMove = currentTool === 'move';
  el.style.display = 'block';
  const moveH = el.querySelector('[data-tg="move"]');
  const upH = el.querySelector('[data-tg="up"]');
  const rsH = el.querySelector('[data-tg="resize"]');
  const rotH = el.querySelector('[data-tg="rotate"]');
  moveH.style.display = isMove ? 'block' : 'none';
  upH.style.display = isMove ? 'block' : 'none';
  rotH.style.display = isMove ? 'block' : 'none';
  rsH.style.display = isMove ? 'none' : 'block';
  moveH.style.left = cx + 'px'; moveH.style.top = cy + 'px';
  upH.style.left = cx + 'px'; upH.style.top = (cy - 60) + 'px';
  rotH.style.left = (cx - 46) + 'px'; rotH.style.top = (cy + 46) + 'px';
  rsH.style.left = (cx + 46) + 'px'; rsH.style.top = (cy + 46) + 'px';
}

function tgPointerDown(e) {
  if (!tgActive()) return;
  e.preventDefault();
  e.stopPropagation();
  const handle = e.currentTarget.dataset.tg;
  const b = selectedBlock;
  pushHistory('gizmo');
  b.getWorldPosition(_tgWorldVec);
  const c = tgProjectClient(_tgWorldVec);
  _tgDrag = {
    pointerId: e.pointerId,
    handle: handle,
    startClientX: e.clientX,
    startClientY: e.clientY,
    startBottom: b.position.y - (b.userData.h || 1) / 2,
    startW: b.userData.w || 1, startH: b.userData.h || 1, startD: b.userData.d || 1,
    startSize: Math.max(b.userData.w || 1, b.userData.h || 1, b.userData.d || 1),
    startRot: b.userData.rot || 0,
    plane: null,
    offset: null,
    cx: c.x, cy: c.y,
    startDist: Math.hypot(e.clientX - c.x, e.clientY - c.y) || 48
  };
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
  if (typeof toast === 'function') {
    toast(handle === 'resize' ? 'Drag out to grow, in to shrink'
      : handle === 'rotate' ? 'Drag left or right to turn'
      : 'Drag to move');
  }
}

function tgPointerMove(e) {
  if (!_tgDrag || e.pointerId !== _tgDrag.pointerId) return;
  const b = selectedBlock;
  if (!b) { _tgDrag = null; return; }
  e.preventDefault();

  if (_tgDrag.handle === 'rotate') {
    const dx = e.clientX - _tgDrag.startClientX;
    const step = Math.round(dx / 12) * 15;
    const deg = ((_tgDrag.startRot + step) % 360 + 360) % 360;
    b.userData.rot = deg;
    b.rotation.y = deg * Math.PI / 180;
    window.highlight.rotation.copy(b.rotation);
    try { syncSelectedInputs(); } catch (err) {}
    requestRender(400);
    return;
  }

  if (_tgDrag.handle === 'up') {
    const dy = _tgDrag.startClientY - e.clientY;
    const steps = Math.round(dy / 26);
    const newBottom = snap(_tgDrag.startBottom + steps * GRID);
    b.position.y = newBottom + (b.userData.h || 1) / 2;
    window.highlight.position.copy(b.position);
    window.highlight.rotation.copy(b.rotation);
    try { syncPositionInputs(); } catch (err) {}
    try { renderOutliner(); } catch (err) {}
    requestRender(400);
    return;
  }

  if (_tgDrag.handle === 'move') {
    // Move on the floor plane only. The height arrow owns Y, so dragging MOVE
    // must never sink a block through the ground.
    if (!_tgDrag.plane) {
      _tgDrag.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -_tgDrag.startBottom);
      const rect = renderer.domElement.getBoundingClientRect();
      // Anchor the move on the finger-down point, not the first move point,
      // otherwise the initial drag delta is swallowed.
      pointer.x = ((_tgDrag.startClientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((_tgDrag.startClientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(_tgDrag.plane, hit)) {
        _tgDrag.offset = b.position.clone().sub(hit);
        _tgDrag.offset.y = 0;
      } else {
        _tgDrag.offset = new THREE.Vector3();
      }
    }
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(_tgDrag.plane, _tgTarget)) {
      b.position.x = snap(_tgTarget.x + (_tgDrag.offset ? _tgDrag.offset.x : 0));
      b.position.z = snap(_tgTarget.z + (_tgDrag.offset ? _tgDrag.offset.z : 0));
      // Keep the existing height; the up/down handle changes it deliberately.
    }
    window.highlight.position.copy(b.position);
    window.highlight.rotation.copy(b.rotation);
    try { syncPositionInputs(); } catch (err) {}
    requestRender(400);
    return;
  }

  if (_tgDrag.handle === 'resize') {
    const dist = Math.hypot(e.clientX - _tgDrag.cx, e.clientY - _tgDrag.cy);
    const f = Math.max(0.1, dist / _tgDrag.startDist);
    const quantise = (v) => {
      const step = GRID > 0 ? GRID : 0.1;
      return Math.max(0.1, Math.min(50, Math.round(v / step) * step));
    };
    const d = b.userData;
    const baseY = b.position.y - (d.h || 1) / 2;
    d.w = quantise(_tgDrag.startW * f);
    d.h = quantise(_tgDrag.startH * f);
    d.d = quantise(_tgDrag.startD * f);
    b.geometry = getCachedGeometry(d.shape, d.w, d.h, d.d);
    b.position.y = baseY + d.h / 2;
    window.highlight.scale.set(d.w * 1.05, d.h * 1.05, d.d * 1.05);
    try { syncSelectedInputs(); } catch (err) {}
    coachStep('resize');
    requestRender(400);
  }
}

function tgPointerUp(e) {
  if (!_tgDrag || e.pointerId !== _tgDrag.pointerId) return;
  _tgDrag = null;
  markInstancesDirty();
  try { syncSelectedInputs(); } catch (err) {}
  try { renderOutliner(); } catch (err) {}
  updateStats();
  if (typeof toast === 'function') toast('Updated');
}

function onMouseDown(e) {
  if (walkMode) { walkLookDrag = { x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
  // Let TransformControls own clicks on its axes. The old path raycast only the
  // blocks, missed the gizmo and ran deselectBlock(), which detached the gizmo
  // the learner was about to drag.
  if (transformControls && (transformControls.axis || transformControls.dragging)) return;
  mouseButton = e.button;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  // Trackpad-friendly camera gestures: Alt + drag orbits, Space + drag pans.
  // Shift + right-drag also pans for mice without a middle button.
  const orbitGesture = (e.button === 2 && !e.shiftKey) || (e.button === 0 && e.altKey);
  const panGesture = e.button === 1 || (e.button === 2 && e.shiftKey) || (e.button === 0 && spaceHeld);
  if (orbitGesture || panGesture) {
    isRightDrag = orbitGesture;
    isMidDrag = panGesture;
    prevMX = e.clientX;
    prevMY = e.clientY;
    if (e.button === 0) e.preventDefault();
    return;
  }

  if (e.button === 0 && vertexEdit.active) {
    vertexEditDown(e);
    e.preventDefault();
    return;
  }

  if (e.button === 0 && texturePaint.active) {
    texturePaintDown(e);
    e.preventDefault();
    return;
  }

  if (e.button === 0 && currentTool === 'draw') {
    startDrawStroke(e);
    e.preventDefault();
    return;
  }

  if (e.button === 0) {
    // Shift-drag → marquee box select (works in any tool except add/paint)
    if (e.shiftKey && currentTool !== 'add' && currentTool !== 'paint') {
      const vp = document.getElementById('viewport');
      const vRect = vp.getBoundingClientRect();
      marqueeStart = { x: e.clientX - vRect.left, y: e.clientY - vRect.top };
      marqueeActive = true;
      const mb = document.getElementById('marqueeBox');
      if (mb) { mb.style.left = marqueeStart.x + 'px'; mb.style.top = marqueeStart.y + 'px'; mb.style.width='0px'; mb.style.height='0px'; mb.style.display='block'; }
      e.preventDefault();
      return;
    }
    if (currentTool === 'move') {
      // Try to grab a block
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(blocks);
      if (hits.length > 0) {
        const mesh = hits[0].object;
        // If the clicked part is part of the current multi-selection, drag the
        // whole selection rather than collapsing back to one block.
        if (selectedBlocks.includes(mesh) && selectedBlocks.length > 1) {
          selectedBlock = mesh;
          selectBlock(mesh);
        } else {
          selectedBlocks = [mesh];
          selectBlock(mesh);
          updateMultiHighlights();
        }
        moveTargets = mobileSelection();
        isMoveDrag = true;
        moveDidMove = false;
        // Horizontal drag plane at the block's base, so dragging stays put on
        // the floor even when the camera looks nearly straight down.
        const baseY = mesh.position.y - (mesh.userData.h || 1) / 2;
        movePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -baseY);
        // Offset from block centre to hit point on that plane
        const target = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(movePlane, target)) {
          moveOffset.subVectors(mesh.position, target);
          moveOffset.y = 0;
        } else {
          moveOffset.set(0, 0, 0);
        }
        renderer.domElement.style.cursor = 'grabbing';
      } else {
        deselectBlock();
      }
    } else {
      if (currentTool === 'paint' || currentTool === 'delete') {
        dragAction = currentTool;
        dragActionPushed = false;
      }
      handleAction();
      if (dragAction && _actionDidHit) dragActionPushed = true;
    }
  }

  if (e.button === 1 || e.button === 2) {
    isRightDrag = e.button === 2;
    isMidDrag = e.button === 1;
    prevMX = e.clientX;
    prevMY = e.clientY;
  }
}

const SHAPE_LABELS = { box:'Block', cylinder:'Cylinder', sphere:'Sphere', cone:'Cone', pyramid:'Pyramid', wedge:'Wedge', flat:'Plate' };

function hideHoverInfo() {
  if (window.hoverHighlight) window.hoverHighlight.visible = false;
  const chip = document.getElementById('hoverChip');
  if (chip) chip.style.display = 'none';
  hoveredBlock = null;
}

function updateHoverInfo(e) {
  if (walkMode || isMoveDrag || isRightDrag || isMidDrag || dragAction || marqueeActive || (transformControls && transformControls.axis)) {
    hideHoverInfo();
    return;
  }
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(blocks);
  const mesh = hits.length ? hits[0].object : null;
  hoveredBlock = mesh;
  const chip = document.getElementById('hoverChip');
  if (!mesh || mesh === selectedBlock) {
    if (window.hoverHighlight) window.hoverHighlight.visible = false;
    if (chip) chip.style.display = 'none';
    return;
  }
  mesh.updateWorldMatrix(true, false);
  if (window.hoverHighlight) {
    window.hoverHighlight.visible = true;
    window.hoverHighlight.position.setFromMatrixPosition(mesh.matrixWorld);
    window.hoverHighlight.quaternion.setFromRotationMatrix(mesh.matrixWorld);
    const d = mesh.userData;
    window.hoverHighlight.scale.set(
      (d.w || 1) * Math.abs(mesh.scale.x) * 1.015,
      (d.h || 1) * Math.abs(mesh.scale.y) * 1.015,
      (d.d || 1) * Math.abs(mesh.scale.z) * 1.015
    );
  }
  if (chip) {
    const d = mesh.userData;
    const vp = document.getElementById('viewport');
    const vr = vp ? vp.getBoundingClientRect() : renderer.domElement.getBoundingClientRect();
    const name = (d.blockName && d.blockName.trim()) || SHAPE_LABELS[d.shape] || 'Block';
    chip.textContent = name + '  ' + (d.w || 1) + ' x ' + (d.h || 1) + ' x ' + (d.d || 1);
    chip.style.display = 'block';
    const cx = (e && e.clientX) || (vr.left + vr.width / 2);
    const cy = (e && e.clientY) || (vr.top + vr.height / 2);
    const x = Math.min(Math.max(8, cx - vr.left + 14), Math.max(8, vr.width - chip.offsetWidth - 8));
    const y = Math.min(Math.max(8, cy - vr.top + 16), Math.max(8, vr.height - chip.offsetHeight - 8));
    chip.style.left = x + 'px';
    chip.style.top = y + 'px';
  }
  requestRender(120);
}

// Keep painting or deleting while the left mouse button is held down.
function performDragAction() {
  if (!dragAction || mouseButton !== 0) return;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(blocks);
  if (!hits.length) return;
  const mesh = hits[0].object;
  if (dragAction === 'paint') {
    const existing = String(mesh.userData.colour || '').toLowerCase();
    if (existing === String(currentColour).toLowerCase()) return;
    if (!dragActionPushed) { pushHistory('paint-drag'); dragActionPushed = true; }
    mesh.material.color.set(new THREE.Color(currentColour));
    mesh.userData.colour = currentColour;
    coachStep('paint');
    requestRender(300);
  } else if (dragAction === 'delete') {
    if (!dragActionPushed) { pushHistory('delete-drag'); dragActionPushed = true; }
    deleteBlock(mesh);
    requestRender(300);
  }
}

function onMouseMove(e) {
  if (walkMode) {
    if (walkLookDrag) {
      const dx = e.clientX - walkLookDrag.x, dy = e.clientY - walkLookDrag.y;
      walkYaw -= dx * 0.005;
      walkPitch = Math.max(-1.2, Math.min(1.2, walkPitch - dy * 0.005));
      walkLookDrag.x = e.clientX;
      walkLookDrag.y = e.clientY;
      requestRender();
    }
    return;
  }
  if (vertexEdit.active && vertexEdit.drag) {
    vertexEditMove(e);
    return;
  }
  if (texturePaint.active && texturePaint.painting) {
    texturePaintMove(e);
    return;
  }
  if (isDrawDrag) {
    extendDrawStroke(e);
    return;
  }
  // Marquee update
  if (marqueeActive && marqueeStart) {
    const vp = document.getElementById('viewport');
    const vRect = vp.getBoundingClientRect();
    const curX = e.clientX - vRect.left;
    const curY = e.clientY - vRect.top;
    const mb = document.getElementById('marqueeBox');
    if (mb) {
      const x = Math.min(marqueeStart.x, curX);
      const y = Math.min(marqueeStart.y, curY);
      const w = Math.abs(curX - marqueeStart.x);
      const h = Math.abs(curY - marqueeStart.y);
      mb.style.left = x + 'px'; mb.style.top = y + 'px'; mb.style.width = w + 'px'; mb.style.height = h + 'px';
    }
    return;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  updateHoverInfo(e);

  if (dragAction) { performDragAction(); return; }

  // Move drag
  if (isMoveDrag && selectedBlock && movePlane) {
    raycaster.setFromCamera(pointer, camera);
    const target = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(movePlane, target)) {
      const newX = snap(target.x + moveOffset.x);
      const newZ = snap(target.z + moveOffset.z);
      const dx = newX - selectedBlock.position.x;
      const dz = newZ - selectedBlock.position.z;
      if (dx !== 0 || dz !== 0) {
        // Only record undo once the block actually moves, not on every click.
        if (!moveDidMove) { pushHistory('move'); moveDidMove = true; }
        (moveTargets && moveTargets.length ? moveTargets : [selectedBlock]).forEach(mesh => {
          mesh.position.x += dx;
          mesh.position.z += dz;
          mesh.updateMatrixWorld(true);
        });
        // Slide the multi-select outlines and gizmo pivot with the parts.
        _multiHighlights.forEach(h => { h.position.x += dx; h.position.z += dz; });
        if (multiPivot && multiSelectionActive()) { multiPivot.position.x += dx; multiPivot.position.z += dz; }
        // Keep highlight and the X/Z inputs in sync
        window.highlight.position.copy(selectedBlock.position);
        try { syncPositionInputs(); } catch (err) {}
        requestRender(400);
      }
    }
    prevMX = e.clientX;
    prevMY = e.clientY;
    return; // don't orbit while moving
  }

  if (isRightDrag) {
    const dx = e.clientX - prevMX;
    const dy = e.clientY - prevMY;
    camTheta -= dx * 0.006;
    camPhi = Math.max(0.05, Math.min(Math.PI * 0.9, camPhi + dy * 0.006));
    updateCamera();
  }
  if (isMidDrag) {
    const dx = e.clientX - prevMX;
    const dy = e.clientY - prevMY;
    camera.getWorldDirection(_midDir);
    _midRight.crossVectors(_midDir, _midUp).normalize();
    camTarget.addScaledVector(_midRight, -dx * 0.02);
    camTarget.y += dy * 0.02;
    updateCamera();
  }
  prevMX = e.clientX;
  prevMY = e.clientY;

  // Ghost preview
  if (currentTool === 'add') updateGhost();

  // Cursor hint. Leave the gizmo's own cursor alone while an axis is hovered.
  if (!isMoveDrag && !(transformControls && transformControls.axis)) {
    if (currentTool === 'move' || currentTool === 'resize' || currentTool === 'select') {
      renderer.domElement.style.cursor = hoveredBlock
        ? (currentTool === 'resize' ? 'nwse-resize' : 'grab')
        : 'default';
    } else if (currentTool === 'delete') {
      renderer.domElement.style.cursor = 'not-allowed';
    } else if (currentTool === 'paint') {
      renderer.domElement.style.cursor = 'copy';
    } else if (currentTool === 'add' || currentTool === 'measure' || currentTool === 'draw') {
      renderer.domElement.style.cursor = 'crosshair';
    }
  }
}

document.addEventListener('mouseup', (e) => {
  if (walkMode) { walkLookDrag = null; return; }
  if (vertexEdit.drag) { vertexEditUp(); return; }
  if (texturePaint.painting) { texturePaintUp(); return; }
  if (isDrawDrag) { finishDrawStroke(); return; }
  // finalize marquee
  if (marqueeActive && marqueeStart) {
    const vp = document.getElementById('viewport');
    const vRect = vp.getBoundingClientRect();
    const endX = (e.clientX || (vRect.left + vRect.width/2)) - vRect.left;
    const endY = (e.clientY || (vRect.top + vRect.height/2)) - vRect.top;
    const x1 = Math.min(marqueeStart.x, endX), x2 = Math.max(marqueeStart.x, endX);
    const y1 = Math.min(marqueeStart.y, endY), y2 = Math.max(marqueeStart.y, endY);
    const mb = document.getElementById('marqueeBox');
    if (mb) mb.style.display='none';
    // if tiny drag, ignore
    if (Math.abs(x2-x1) > 8 && Math.abs(y2-y1) > 8) {
      performMarqueeSelect(x1,y1,x2,y2, e.ctrlKey || e.metaKey);
    }
    marqueeActive=false; marqueeStart=null;
  }
  if (dragAction) {
    const mode = dragAction;
    const changed = dragActionPushed;
    dragAction = null;
    dragActionPushed = false;
    if (changed) {
      updateStats();
      toast(mode === 'paint' ? 'Painted!' : 'Blocks removed');
    }
  }
  isRightDrag = false;
  isMidDrag = false;
  if (isMoveDrag) {
    isMoveDrag = false;
    movePlane = null;
    renderer.domElement.style.cursor = 'grab';
    if (moveDidMove) {
      // Commit the move: refresh the panel/outliner, mark autosave dirty and
      // redraw the instanced copy so a refresh cannot lose the new position.
      markInstancesDirty();
      try { syncSelectedInputs(); } catch (err) {}
      try { renderOutliner(); } catch (err) {}
      updateStats();
      toast(moveTargets && moveTargets.length > 1 ? 'Moved ' + moveTargets.length + ' parts!' : 'Moved!');
    }
    moveTargets = null;
    moveDidMove = false;
  }
});
function performMarqueeSelect(x1,y1,x2,y2, additive) {
  const vp = document.getElementById('viewport');
  const vRect = vp.getBoundingClientRect();
  const cam = camera;
  const selected = [];
  blocks.forEach(mesh=>{
    if (mesh.userData.hidden) return;
    const pos = mesh.position.clone();
    pos.project(cam);
    const sx = (pos.x * 0.5 + 0.5) * vRect.width;
    const sy = (-pos.y * 0.5 + 0.5) * vRect.height;
    if (sx >= x1 && sx <= x2 && sy >= y1 && sy <= y2 && pos.z < 1) selected.push(mesh);
  });
  if (!selected.length) { if(!additive) deselectBlock(); toast('No blocks in marquee'); return; }
  if (additive) {
    selected.forEach(m=>{ if(!selectedBlocks.includes(m)) selectedBlocks.push(m); });
  } else {
    selectedBlocks = selected;
  }
  selectedBlock = selectedBlocks[0];
  selectBlock(selectedBlock);
  updateMultiHighlights();
  renderOutliner();
  toast('Selected ' + selected.length + ' blocks');
}

function onWheel(e) {
  e.preventDefault();
  if (walkMode) return;
  let delta = e.deltaY;
  if (e.deltaMode === 1) delta *= 16;        // lines
  else if (e.deltaMode === 2) delta *= 100;  // pages
  // Proportional zoom: a notch changes distance by a percentage, so it feels
  // the same up close and far away. Trackpad pinch arrives as ctrl+wheel with
  // tiny deltas, so it gets a bigger step.
  const step = e.ctrlKey ? 0.018 : 0.0022;
  camDist = clampCamDist(camDist * Math.exp(delta * step));
  updateCamera();
}

function zoomBy(factor) {
  camDist = clampCamDist(camDist * factor);
  updateCamera();
  if (typeof requestRender === 'function') requestRender(300);
}

function toggleCameraHelp(force) {
  const el = document.getElementById('cameraHelp');
  if (!el) return;
  const show = typeof force === 'boolean' ? force : !el.classList.contains('show');
  el.classList.toggle('show', show);
  el.setAttribute('aria-hidden', show ? 'false' : 'true');
}

function zoomIn() {
  zoomBy(1 / 1.22);
}

function zoomOut() {
  zoomBy(1.22);
}

function updateGhost() {
  if (currentTool !== 'add') {
    if (window.ghost) window.ghost.visible = false;
    return;
  }
  raycaster.setFromCamera(pointer, camera);
  const targets = [...blocks, ...scene.children.filter(c => c.userData.isGround)];
  const hits = raycaster.intersectObjects(targets);
  if (hits.length > 0) {
    const hit = hits[0];
    let px, py, pz;
    if (hit.object.userData.isGround) {
      px = snap(hit.point.x);
      py = 0;
      pz = snap(hit.point.z);
    } else {
      // Place on top of hit block
      const n = hit.face.normal.clone().applyQuaternion(hit.object.quaternion);
      px = snap(hit.object.position.x + n.x * 0.5);
      py = hit.object.position.y + (hit.object.userData.h||1)/2 * Math.sign(n.y + 0.01);
      pz = snap(hit.object.position.z + n.z * 0.5);
      if (Math.abs(n.y) > 0.5) py = snap(py);
    }
    window.ghost.position.set(px, py + 0.5, pz);
    window.ghost.material.color.set(new THREE.Color(currentColour));
    // Sync shape only when changed - avoids disposing geometry every frame
    if (window.ghost.userData._shape !== currentShape) {
      window.ghost.geometry.dispose();
      window.ghost.geometry = makeGeometry(currentShape, 1, 1, 1);
      window.ghost.userData._shape = currentShape;
    }
    window.ghost.visible = true;
    // show snap coords in hint
    const hint = document.getElementById('vpHint');
    if (hint && currentTool === 'add') {
      hint.textContent = 'Snap ' + GRID + ' · ' + px.toFixed(1) + ', ' + py.toFixed(1) + ', ' + pz.toFixed(1) + '  │  Right-drag: orbit  Scroll: zoom  Middle-drag: pan';
    }
  } else {
    window.ghost.visible = false;
    const hint = document.getElementById('vpHint');
    if (hint && currentTool === 'add') hint.textContent = 'Left-click: place  │  Right-drag: orbit  Scroll: zoom  Middle-drag: pan';
  }
}

function clearMeasure() {
  measurePoints = [];
  if (measureVisual) {
    scene.remove(measureVisual);
    measureVisual.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    measureVisual = null;
  }
  const hud = document.getElementById('measureHud');
  if (hud) { hud.style.display = 'none'; hud.textContent = ''; }
}

function measureDistance(a, b) {
  return a.distanceTo(b) * blockMetres;
}

function addMeasurePoint(point) {
  if (!point) return 0;
  const hud = document.getElementById('measureHud');
  if (measurePoints.length === 1) {
    const first = measurePoints[0];
    const dist = measureDistance(first, point);
    const group = new THREE.Group();
    const lineGeo = new THREE.BufferGeometry().setFromPoints([first, point]);
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({color: 0x00d4aa, depthTest: false}));
    line.renderOrder = 999;
    group.add(line);
    [first, point].forEach(p => {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshBasicMaterial({color: 0x00d4aa, depthTest: false})
      );
      dot.position.copy(p);
      dot.renderOrder = 1000;
      group.add(dot);
    });
    scene.add(group);
    measureVisual = group;
    measurePoints = [];
    if (hud) {
      hud.style.display = '';
      hud.textContent = 'Measure: ' + dist.toFixed(2) + ' m';
    }
    toast('Distance: ' + dist.toFixed(2) + ' m');
    requestRender();
    return dist;
  }

  if (measureVisual) {
    scene.remove(measureVisual);
    measureVisual.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    measureVisual = null;
  }
  measurePoints = [point];
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 10, 8),
    new THREE.MeshBasicMaterial({color: 0x00d4aa, depthTest: false})
  );
  marker.position.copy(point);
  marker.renderOrder = 1000;
  scene.add(marker);
  measureVisual = marker;
  if (hud) {
    hud.style.display = '';
    hud.textContent = 'Measure: click a second point';
  }
  toast('First point set. Click a second point.');
  requestRender();
  return 0;
}

function handleAction() {
  _actionDidHit = false;
  raycaster.setFromCamera(pointer, camera);
  const blockHits = raycaster.intersectObjects(blocks);
  const groundHits = raycaster.intersectObjects(scene.children.filter(c => c.userData.isGround));

  if (currentTool === 'measure') {
    const hit = blockHits[0] || groundHits[0];
    if (hit) addMeasurePoint(hit.point.clone());
    return;
  }

  if (currentTool === 'add') {
    let px, py, pz;
    if (blockHits.length > 0) {
      const hit = blockHits[0];
      const n = hit.face.normal.clone().applyQuaternion(hit.object.quaternion);
      const b = hit.object;
      px = snap(b.position.x + n.x);
      pz = snap(b.position.z + n.z);
      if (Math.abs(n.y) > 0.5 && n.y > 0) {
        py = (b.position.y - (b.userData.h||1)/2) + (b.userData.h||1);
      } else {
        py = b.position.y - (b.userData.h||1)/2;
      }
    } else if (groundHits.length > 0) {
      px = snap(groundHits[0].point.x);
      py = 0;
      pz = snap(groundHits[0].point.z);
    } else return;
    pushHistory();
    addBlock(px, py, pz);
    toast('Block added!');

  } else if (currentTool === 'paint') {
    if (blockHits.length > 0) {
      pushHistory();
      blockHits[0].object.material.color.set(new THREE.Color(currentColour));
      blockHits[0].object.userData.colour = currentColour;
      _actionDidHit = true;
      coachStep('paint');
      toast('Painted!');
    }

  } else if (currentTool === 'delete') {
    if (blockHits.length > 0) {
      pushHistory();
      deleteBlock(blockHits[0].object);
      _actionDidHit = true;
      toast('Block removed');
    }

  } else if (currentTool === 'select' || currentTool === 'resize' || currentTool === 'move') {
    if (blockHits.length > 0) {
      const mesh = blockHits[0].object;
      if (window._ctrlHeld || mobileMulti) {
        // Ctrl+click or mobile Multi mode: toggle in/out of multi-selection
        toggleMultiSelect(mesh);
      } else {
        selectedBlocks = [mesh];
        selectBlock(mesh);
        updateMultiHighlights();
      }
    } else {
      deselectBlock();
    }
  }
}

// -------------------------------------------------------
// UI HELPERS
// -------------------------------------------------------
function setTool(tool) {
  currentTool = tool;
  cancelDrawStroke();
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  const activeBtn = document.querySelector(`[data-tool="${tool}"]`);
  if (activeBtn) activeBtn.classList.add('active');
  window.ghost.visible = false;
  if (tool !== 'select' && tool !== 'resize' && tool !== 'move') deselectBlock();
  // The Resize tool must show scale handles, not the translate arrows it used
  // to inherit. Move forces translate so the gizmo and the drag agree.
  if (tool === 'resize' || tool === 'move') {
    gizmoMode = tool === 'resize' ? 'scale' : 'translate';
    if (transformControls) transformControls.setMode(gizmoMode);
    updateGizmoUI();
  }
  clearMeasure();
  const drawOptions = document.getElementById('drawOptions');
  if (drawOptions) drawOptions.style.display = tool === 'draw' ? 'flex' : 'none';
  const hint = document.getElementById('vpHint');
  if (hint) {
    const hints = {
      add: 'Left-click: place  -  Right-drag: orbit  -  Scroll: zoom  -  Middle-drag: pan',
      paint: 'Click a block to paint it  -  Right-drag: orbit  -  Scroll: zoom',
      move: 'Click a block, then drag it or use the arrows  -  Right-drag: orbit',
      resize: 'Click a block, then drag the size handles  -  Right-drag: orbit',
      delete: 'Click a block to delete it  -  Ctrl+Z to undo',
      select: 'Click to select, Ctrl+click to add  -  Shift-drag: box select',
      measure: 'Click two points to measure a distance',
      draw: 'Drag on the floor to sketch a loop  -  release to extrude it'
    };
    if (hints[tool]) hint.textContent = hints[tool];
  }
  if (tool === 'measure') toast('Click two points to measure a distance');
}

function setShape(shape) {
  currentShape = shape;
  document.querySelectorAll('.shape-btn').forEach(b => b.classList.remove('selected'));
  document.querySelector(`[data-shape="${shape}"]`).classList.add('selected');
  // Rebuild ghost to match new shape
  if (window.ghost) {
    window.ghost.geometry.dispose();
    window.ghost.geometry = makeGeometry(shape, 1, 1, 1);
  }
}

function buildColourPalette() {
  buildSwatchGrid('colourGrid', COLOURS);
  buildSwatchGrid('colourSafeGrid', COLOURS_SAFE);
}

function buildSwatchGrid(gridId, colours) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  colours.forEach(c => {
    const sw = document.createElement('div');
    sw.className = 'colour-swatch' + (c === currentColour ? ' selected' : '');
    sw.style.background = c;
    sw.title = (COLOUR_NAMES[c] || c);
    sw.setAttribute('aria-label', COLOUR_NAMES[c] || c);
    sw.setAttribute('role', 'button');
    sw.onclick = () => {
      currentColour = c;
      document.querySelectorAll('.colour-swatch').forEach(s => s.classList.remove('selected'));
      sw.classList.add('selected');
    };
    grid.appendChild(sw);
  });
}

function setCustomColour(val) {
  currentColour = val;
  document.querySelectorAll('.colour-swatch').forEach(s => s.classList.remove('selected'));
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}
window.showToast = toast;

function escapeHTML(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

let _echoWarned = false;
function updateStats() {
  document.getElementById('blockCount').textContent = blocks.length;
  if (typeof checkMilestone === 'function') checkMilestone(blocks.length);
  const colours = new Set(blocks.map(b => b.userData.colour)).size;
  const shapes = new Set(blocks.map(b => b.userData.shape)).size;
  document.getElementById('colourCount').textContent = colours;
  document.getElementById('shapeCount').textContent = shapes;
  const poly = getPolyStats();
  const polyEl = document.getElementById('polyStats');
  if (polyEl) polyEl.textContent = poly.tris.toLocaleString() + ' triangles · ' + poly.verts.toLocaleString() + ' vertices';
  const pivotEl = document.getElementById('pivotStatus');
  if (pivotEl) {
    const ps = pivotStatus();
    pivotEl.textContent = ps.text;
    pivotEl.style.color = (ps.centred && ps.grounded) ? 'var(--accent3)' : 'var(--accent2)';
  }
  // Performance warning
  const countEl = document.getElementById('blockCount');
  if (blocks.length > 500) {
    countEl.style.color = '#e94560';
    countEl.title = 'Performance may degrade above 500 blocks';
    if (!_echoWarned) {
      _echoWarned = true;
      toast('Echo says: that is a lot of blocks. Your game might run slowly.');
    }
  } else if (blocks.length > 300) {
    countEl.style.color = '#f5a623';
    countEl.title = 'Getting heavy - consider grouping or exporting';
  } else {
    countEl.style.color = '';
    countEl.title = '';
    _echoWarned = false;
  }
  autosave();
  syncModifiers();
  if (window._p2pReady) p2pQueueState();
  updateExportFileNames();
  updateScaleReadout();
  if (humanScaleOn) positionHumanScaleRef();
  // Keep the outliner in sync, but coalesce bulk changes (templates, arrays,
  // undo restores) into one render instead of one per block.
  if (typeof scheduleOutlinerRender === 'function') scheduleOutlinerRender();
  if (typeof updateSelectionBar === 'function') updateSelectionBar();
  if (typeof markInstancesDirty === 'function') markInstancesDirty();
  // update measurement badge
  const meas = document.getElementById('vpMeasure');
  if (meas) {
    if (!blocks.length) { meas.style.display='none'; }
    else {
      const b = new THREE.Box3(); blocks.forEach(m=>{ if(!m.userData.hidden) b.expandByObject(m); });
      const sz = b.getSize(new THREE.Vector3());
      const visibleCount = blocks.filter(m => !m.userData.hidden).length;
      meas.textContent = visibleCount + ' blocks · ' + (sz.x * blockMetres).toFixed(2) + '×' + (sz.y * blockMetres).toFixed(2) + '×' + (sz.z * blockMetres).toFixed(2) + ' m';
      meas.title = '1 block = ' + blockMetres + ' m. Exports convert to studs for Roblox or cm for Unreal.';
      meas.style.display='';
    }
  }
}

async function clearAll(silent=false) {
  if (!silent && blocks.length && !(await JVDSDialog.confirm('Delete all ' + blocks.length + ' blocks? You can undo with Ctrl+Z.',{title:'Delete all blocks?',okLabel:'Delete',danger:true}))) return;
  if (blocks.length) pushHistory();
  [...blocks].forEach(b => {
    scene.remove(b);
    if (!b.userData.isImported) { b.geometry.dispose(); b.material.dispose(); }
  });
  blocks = [];
  if (typeof animationData !== 'undefined') animationData = {};
  if (typeof renderKeyframeList === 'function') renderKeyframeList();
  deselectBlock();
  updateStats();
  requestRender();
  if (!silent) toast('Cleared!');
}

// -------------------------------------------------------
// SAVE / LOAD
// -------------------------------------------------------
function openNameModal() {
  document.getElementById('buildNameInput').value = buildName;
  blOpenModal('nameModal');
}
function saveName() {
  buildName = document.getElementById('buildNameInput').value.trim() || 'My Build';
  updateExportFileNames();
  closeModal('nameModal');
  toast('Named: ' + buildName);
}
function saveSlotOpen() {
  renderModalSaveSlots();
  blOpenModal('saveModal');
}
// Hide the global helper widgets (keepsake strip, feedback, share) whenever a
// modal or the mobile drawer is open, so they do not sit on top of the controls.
function blSyncModalClass() {
  document.body.classList.toggle('bl-modal-open', !!document.querySelector('.modal-overlay.open'));
}
function blOpenModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('open');
  blSyncModalClass();
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove('open');
  blSyncModalClass();
}

// localStorage has a small hard cap (~5 MB). Small builds still go there so a
// refresh is instant, but every save is also mirrored into IndexedDB. If the
// browser refuses the localStorage copy, the IndexedDB copy still holds the
// build, so work is not silently lost.
const BUILD_DB_NAME = 'jvds-buildlab';
const BUILD_DB_STORE = 'kv';
let _buildDbPromise = null;

function buildDb() {
  if (!('indexedDB' in window)) return Promise.resolve(null);
  if (_buildDbPromise) return _buildDbPromise;
  _buildDbPromise = new Promise(resolve => {
    let req;
    try { req = indexedDB.open(BUILD_DB_NAME, 1); } catch (e) { resolve(null); return; }
    req.onupgradeneeded = () => { try { req.result.createObjectStore(BUILD_DB_STORE); } catch (e) {} };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return _buildDbPromise;
}

async function idbSet(key, value) {
  const db = await buildDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(BUILD_DB_STORE, 'readwrite');
      tx.objectStore(BUILD_DB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch (e) { resolve(false); }
  });
}

async function idbGet(key) {
  const db = await buildDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(BUILD_DB_STORE, 'readonly');
      const req = tx.objectStore(BUILD_DB_STORE).get(key);
      req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}

async function idbDel(key) {
  const db = await buildDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(BUILD_DB_STORE, 'readwrite');
      tx.objectStore(BUILD_DB_STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) { resolve(false); }
  });
}

let _slotsFallback = null; // IndexedDB copy used only when localStorage is full
function getSlots() {
  if (_slotsFallback) return _slotsFallback;
  try { return JSON.parse(localStorage.getItem('jvds_builder_saves') || '[]'); } catch { return []; }
}
// On boot, pull the IndexedDB copy when localStorage previously refused a save.
async function hydrateSlotsFromIdb() {
  let marker = null;
  try { marker = localStorage.getItem('jvds_builder_saves_idb'); } catch (e) {}
  if (marker !== '1' || _slotsFallback) return;
  try {
    const stored = await idbGet('slots');
    if (Array.isArray(stored) && stored.length) {
      _slotsFallback = stored;
      renderSaveSlots();
    }
  } catch (e) {}
}
function setSlots(slots) {
  let localOk = false;
  try {
    localStorage.setItem('jvds_builder_saves', JSON.stringify(slots));
    localOk = true;
    try { localStorage.removeItem('jvds_builder_saves_idb'); } catch (e) {}
  } catch (e) {
    try { localStorage.setItem('jvds_builder_saves_idb', '1'); } catch (_) {}
  }
  _slotsFallback = localOk ? null : slots;
  idbSet('slots', slots);
  return localOk;
}

function saveToSlot(idx) {
  const slots = getSlots();
  while (slots.length <= idx) slots.push(null);
  const parts = collectExportParts({includeHidden: true, excludeImported: true});
  const imports = serializeImportedParts();
  slots[idx] = {
    name: buildName,
    date: new Date().toLocaleDateString(),
    count: parts.length + imports.length,
    groups: groups.map(g => g.name),
    imports: imports,
    camera: cameraBookmarks.slice(),
    blocks: parts.map(p => ({
      x: +p.position.x.toFixed(3),
      y: +(p.position.y - p.height / 2).toFixed(3),
      z: +p.position.z.toFixed(3),
      w: +p.width.toFixed(3), h: +p.height.toFixed(3), d: +p.depth.toFixed(3),
      colour: p.colour, shape: p.shape,
      rot: p.rotation.y, rotX: p.rotation.x, rotZ: p.rotation.z,
      name: p.name, hidden: p.hidden,
      gi: groupIndexForBlock(p.mesh),
      m: p.metalness, r: p.roughness, o: p.opacity
    }))
  };
  const saved = setSlots(slots);
  if (!saved && !_slotsFallback) {
    toast('This build is too large for browser save. Export .buildlab instead.');
    return;
  }
  renderSaveSlots();
  closeModal('saveModal');
  toast('Saved to slot ' + (idx+1) + '!');
}

function loadSlot(idx) {
  const slots = getSlots();
  const slot = slots[idx];
  if (!slot) return;
  pushHistory();
  clearAll(true);
  buildName = slot.name;
  const loaded = [];
  slot.blocks.forEach(b => {
    const mesh = addBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
    loaded.push(mesh || null);
    if (mesh && mesh.material) {
      if (b.name) mesh.userData.blockName = b.name;
      if (b.hidden) { mesh.visible = false; mesh.userData.hidden = true; }
      if (b.m !== undefined) mesh.material.metalness = b.m;
      if (b.r !== undefined) mesh.material.roughness = b.r;
      if (b.o !== undefined) {
        mesh.material.transparent = b.o < 1;
        mesh.material.opacity = b.o;
        mesh.material.needsUpdate = true;
        mesh.userData.opacity = b.o;
      }
    }
  });
  rebuildGroups(slot.groups || [], slot.blocks.map((b, i) => ({mesh: loaded[i], gi: b.gi})));
  loadImportedParts(slot.imports);
  if (Array.isArray(slot.camera) && slot.camera.length) {
    cameraBookmarks = slot.camera.slice();
    saveCameraBookmarks();
    renderBookmarkList();
  }
  updateStats();
  toast('Loaded: ' + buildName);
}

function renderSaveSlots() {
  const slots = getSlots();
  const container = document.getElementById('saveSlots');
  container.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const slot = slots[i];
    const el = document.createElement('div');
    el.className = 'save-slot' + (slot ? ' filled' : '');
    el.innerHTML = slot
      ? `<div class="slot-name">${escapeHTML(slot.name)}</div><div class="slot-count">${slot.count} blocks  ${escapeHTML(slot.date)}</div>`
      : `<div>Slot ${i+1}</div><div style="font-size:.6rem">Empty</div>`;
    el.onclick = () => slot ? loadSlot(i) : null;
    container.appendChild(el);
  }
}

function renderModalSaveSlots() {
  const slots = getSlots();
  const container = document.getElementById('modalSaveSlots');
  container.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const slot = slots[i];
    const el = document.createElement('div');
    el.className = 'save-slot' + (slot ? ' filled' : '');
    el.innerHTML = slot
      ? `<div class="slot-name">Overwrite ${escapeHTML(slot.name)}</div><div class="slot-count">${slot.count} blocks</div>`
      : `<div>Save to Slot ${i+1}</div>`;
    el.onclick = () => saveToSlot(i);
    container.appendChild(el);
  }
}

// -------------------------------------------------------
// EXPORT OBJ
// -------------------------------------------------------
function exportOBJ() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }
  // Accurate OBJ for every size. The old >150 block path silently replaced
  // every shape with a box, which is worse than a short pause.
  const count = collectExportParts().length;
  if (count > 150) {
    toast('Building OBJ: 0%');
    buildOBJTextAsync(percent => {
      if (percent % 10 === 0) toast('Building OBJ: ' + percent + '%');
    }).then(downloadOBJText);
  } else {
    exportOBJFallback();
  }
}
function objGeometryText(geo, label, profile, vOffset) {
  let text = `\no ${label}\n`;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = profilePoint(profile, pos.getX(i), pos.getY(i), pos.getZ(i));
    text += `v ${v[0].toFixed(3)} ${v[1].toFixed(3)} ${v[2].toFixed(3)}\n`;
  }
  const idx = geo.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      text += `f ${idx.getX(i)+vOffset} ${idx.getX(i+1)+vOffset} ${idx.getX(i+2)+vOffset}\n`;
    }
  } else {
    // Non-indexed geometry (common for imported GLTF/GLB or merged meshes):
    // emit one triangle face per three vertices.
    for (let i = 0; i + 2 < pos.count; i += 3) {
      text += `f ${i+vOffset} ${i+1+vOffset} ${i+2+vOffset}\n`;
    }
  }
  return {text, vOffset: vOffset + pos.count};
}

function objHeaderText(profile) {
  return `# JVDesignStudio BuildLab, ${buildName}\n# Units: 1 block = ${blockMetres} m = ${(profile.scale * blockMetres).toFixed(3)} ${profile.unitShort}${profile.axis === 'z' ? ', Z-up (converted from Y-up)' : ''}${exportOriginBase ? '\n# Origin: base centre at 0,0,0' : ''}\n`;
}

function buildOBJText(){
  const profile = currentExportProfile();
  const origin = exportOriginOffset();
  let obj = objHeaderText(profile);
  let vOffset = 1;
  if (cullExport && !mergeExport) {
    culledPartGroups().forEach((entry, i) => {
      entry.geometry.translate(entry.center.x + origin.x, entry.center.y + origin.y, entry.center.z + origin.z);
      const piece = objGeometryText(entry.geometry, entry.name, profile, vOffset);
      obj += piece.text;
      vOffset = piece.vOffset;
      entry.geometry.dispose();
    });
  } else if (cullExport) {
    culledExportGroups(origin).forEach((entry, i) => {
      const piece = objGeometryText(entry.geometry, exportPartLabel({name: entry.name, shape: 'merged'}, i), profile, vOffset);
      obj += piece.text;
      vOffset = piece.vOffset;
      entry.geometry.dispose();
    });
  } else if (mergeExport) {
    mergedExportGroups(origin).forEach((entry, i) => {
      const part = objGeometryText(entry.geometry, exportPartLabel({ name: entry.name, shape: 'merged' }, i), profile, vOffset);
      obj += part.text;
      vOffset = part.vOffset;
      entry.geometry.dispose();
    });
  } else {
    collectExportParts().forEach((part, i) => {
      const geo = part.mesh.geometry.clone();
      geo.applyMatrix4(part.mesh.matrixWorld);
      geo.translate(origin.x, origin.y, origin.z);
      const piece = objGeometryText(geo, exportPartLabel(part, i), profile, vOffset);
      obj += piece.text;
      vOffset = piece.vOffset;
      geo.dispose();
    });
  }
  return obj;
}

// Chunked OBJ build for large scenes: yields to the browser between groups of
// parts so the page keeps painting and the progress toast updates.
function buildOBJTextAsync(onProgress) {
  return new Promise(resolve => {
    const profile = currentExportProfile();
    const origin = exportOriginOffset();
    const header = objHeaderText(profile);
    let vOffset = 1;
    const items = [];
    if (cullExport && !mergeExport) {
      culledPartGroups().forEach((entry, i) => {
        entry.geometry.translate(entry.center.x + origin.x, entry.center.y + origin.y, entry.center.z + origin.z);
        items.push({geo: entry.geometry, label: entry.name});
      });
    } else if (cullExport) {
      culledExportGroups(origin).forEach((entry, i) => {
        items.push({geo: entry.geometry, label: exportPartLabel({name: entry.name, shape: 'merged'}, i)});
      });
    } else if (mergeExport) {
      mergedExportGroups(origin).forEach((entry, i) => {
        items.push({geo: entry.geometry, label: exportPartLabel({ name: entry.name, shape: 'merged' }, i)});
      });
    } else {
      collectExportParts().forEach((part, i) => {
        const geo = part.mesh.geometry.clone();
        geo.applyMatrix4(part.mesh.matrixWorld);
        geo.translate(origin.x, origin.y, origin.z);
        items.push({geo, label: exportPartLabel(part, i)});
      });
    }
    if (!items.length) { resolve(header); return; }
    let index = 0;
    const pieces = [];
    function tick() {
      const end = Math.min(items.length, index + 12);
      for (; index < end; index++) {
        const item = items[index];
        const piece = objGeometryText(item.geo, item.label, profile, vOffset);
        pieces.push(piece.text);
        vOffset = piece.vOffset;
        item.geo.dispose();
      }
      if (onProgress) onProgress(Math.round(index / items.length * 100));
      if (index < items.length) setTimeout(tick, 0);
      else resolve(header + pieces.join(''));
    }
    tick();
  });
}

function downloadOBJText(text) {
  const profile = currentExportProfile();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = buildName.replace(/\s+/g,'_') + '.obj';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('Ember says: your OBJ is ready. ' + buildName + '.obj (' + profile.unitShort + ')');
}
function exportOBJFallback(){
  downloadOBJText(buildOBJText());
}

// -------------------------------------------------------
// EXPORT, RBXM (Roblox Model XML)
// -------------------------------------------------------
function exportRBXM() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }

  // Bake any live gizmo rotate/scale into block data first so RBXM, save slots
  // and share codes all describe the same transforms as the GLB and OBJ paths.
  blocks.forEach(b => bakeMeshTransform(b));
  const RBX_SCALE = ROBLOX_STUDS_PER_UNIT * blockMetres;
  const origin = exportOriginOffset();

  // Convert hex colour to Roblox Color3 floats
  function hexToRgb(hex) {
    hex = hex.replace(/^#/, '');
    if (hex.length === 3) hex = hex.split('').map(c => c+c).join('');
    const n = parseInt(hex, 16);
    return {
      r: ((n >> 16) & 255) / 255,
      g: ((n >>  8) & 255) / 255,
      b: ((n      ) & 255) / 255
    };
  }

  // Full Roblox BrickColor palette (64 colors) with RGB values
  const BRICK_PALETTE = [
    {name:'White',r:242,g:243,b:243},{name:'Smooth plastic',r:163,g:162,b:165},
    {name:'Medium stone grey',r:163,g:162,b:165},{name:'Dark stone grey',r:99,g:95,b:98},
    {name:'Black',r:27,g:42,b:53},{name:'Really black',r:13,g:13,b:13},
    {name:'Really red',r:200,g:18,b:18},{name:'Bright red',r:233,g:69,b:96},
    {name:'Firebrick',r:180,g:60,b:40},{name:'Brick yellow',r:200,g:170,b:110},
    {name:'Nougat',r:180,g:130,b:90},{name:'Light orange',r:224,g:178,b:124},
    {name:'Bright orange',r:245,g:166,b:35},{name:'Bright yellow',r:255,g:200,b:55},
    {name:'Gold',r:210,g:170,b:50},{name:'Earth yellow',r:160,g:120,b:60},
    {name:'Bright green',r:76,g:175,b:80},{name:'Bright lime green',r:75,g:150,b:55},
    {name:'Medium green',r:80,g:150,b:80},{name:'Brick green',r:60,g:100,b:55},
    {name:'Dark green',r:40,g:127,b:71},{name:'Forest green',r:50,g:100,b:50},
    {name:'Dark green',r:20,g:80,b:50},{name:'Teal',r:0,g:212,b:170},
    {name:'Cyan',r:0,g:200,b:255},{name:'Bright blue',r:91,g:192,b:248},
    {name:'Medium blue',r:70,g:130,b:200},{name:'Pastel blue-green',r:120,g:200,b:200},
    {name:'Pastel blue',r:140,g:180,b:220},{name:'Pastel violet',r:180,g:160,b:220},
    {name:'Pastel purple',r:170,g:130,b:200},{name:'Lilac',r:150,g:110,b:180},
    {name:'Medium purple',r:130,g:80,b:160},{name:'Bright violet',r:155,g:50,b:200},
    {name:'Deep blue',r:40,g:60,b:150},{name:'Navy',r:20,g:40,b:100},
    {name:'Dark blue',r:10,g:20,b:60},{name:'Hot pink',r:255,g:80,b:140},
    {name:'Magenta',r:230,g:50,b:150},{name:'Bright pink',r:255,g:100,b:160},
    {name:'Medium rose',r:200,g:100,b:140},{name:'Salmon',r:255,g:150,b:150},
    {name:'Light salmon',r:255,g:180,b:150},{name:'Pastel orange',r:245,g:190,b:140},
    {name:'Pastel yellow',r:255,g:230,b:150},{name:'Institutional white',r:240,g:240,b:240},
    {name:'Pastel light green',r:180,g:220,b:180},{name:'Lime green',r:130,g:200,b:60},
    {name:'Pastel red',r:255,g:150,b:150},{name:'Peach',r:255,g:200,b:180},
    {name:'Light grey',r:200,g:200,b:200},{name:'Medium grey',r:130,g:130,b:130},
    {name:'Dark grey',r:80,g:80,b:80},{name:'Earth orange',r:150,g:100,b:50},
    {name:'Grey',r:128,g:128,b:128},{name:'Dark orange',r:180,g:100,b:30},
    {name:'Deep orange',r:200,g:80,b:20},{name:'Rust',r:160,g:60,b:30},
    {name:'Reddish brown',r:107,g:74,b:42},{name:'Brown',r:120,g:80,b:50},
    {name:'Mahogany',r:100,g:50,b:30},{name:'Cocoa',r:80,g:50,b:30},
    {name:'Sand',r:200,g:180,b:140},{name:'Curry',r:200,g:160,b:50},
  ];

  // Euclidean distance in RGB space for nearest-color matching
  function nearestBrick(hex) {
    hex = hex.replace(/^#/, '');
    if (hex.length === 3) hex = hex.split('').map(c => c+c).join('');
    const n = parseInt(hex, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    let best = 'Medium stone grey', bestDist = Infinity;
    BRICK_PALETTE.forEach(c => {
      const d = (r-c.r)**2 + (g-c.g)**2 + (b-c.b)**2;
      if (d < bestDist) { bestDist = d; best = c.name; }
    });
    return best;
  }

  // Roblox CFrame: position + rotation matrix (identity rotation)
  function cframe(x, y, z, rot) {
    const a = (rot || 0) * Math.PI / 180;
    const cos = Math.cos(a), sin = Math.sin(a);
    // Row-major rotation matrix around Y axis
    return [
      x, y, z,
       cos, 0,  sin,
       0,   1,  0,
      -sin, 0,  cos
    ].map(n => n.toFixed(6)).join(', ');
  }

  // Build parts, organizing grouped blocks into nested Models
  const groupedBlockIds = new Set();
  let groupParts = '';
  groups.forEach((g, gi) => {
    const innerParts = [];
    // Resolve blockIds to meshes
    const groupMeshes = g.blockIds.map(id => blocks.find(b => b.userData.blockId === id)).filter(Boolean);
    let gPartIdx = 0;
    groupMeshes.forEach(mesh => {
      if (mesh.userData.hidden) return;
      groupedBlockIds.add(mesh.userData.blockId);
      const d = mesh.userData;
      const w = (d.w || 1) * RBX_SCALE, h = (d.h || 1) * RBX_SCALE, depth = (d.d || 1) * RBX_SCALE;
      const wp = new THREE.Vector3();
      mesh.getWorldPosition(wp);
      const px = ((wp.x + origin.x) * RBX_SCALE).toFixed(3);
      const py = ((wp.y + origin.y) * RBX_SCALE).toFixed(3);
      const pz = ((wp.z + origin.z) * RBX_SCALE).toFixed(3);
      const rgb = hexToRgb(d.colour || '#aaaaaa');
      const brick = nearestBrick(d.colour || '#aaaaaa');
      const rx = (d.rotX || 0) * Math.PI / 180;
      const ry = (d.rot  || 0) * Math.PI / 180;
      const rz = (d.rotZ || 0) * Math.PI / 180;
      const cx2 = Math.cos(rx), sx3 = Math.sin(rx);
      const cy2 = Math.cos(ry), sy2 = Math.sin(ry);
      const cz2 = Math.cos(rz), sz2 = Math.sin(rz);
      const rr00 = cy2*cz2 + sx3*sy2*sz2,  rr01 = cz2*sx3*sy2 - cy2*sz2,  rr02 = cx2*sy2;
      const rr10 = cx2*sz2,                  rr11 = cx2*cz2,                  rr12 = -sx3;
      const rr20 = -cz2*sy2 + cy2*sx3*sz2,  rr21 = sy2*sz2 + cy2*cz2*sx3,   rr22 = cy2*cx2;
      const shapeToken = d.shape === 'sphere' ? 0 : d.shape === 'cylinder' ? 2 : 1;
      const isCyl = d.shape === 'cylinder';
      const sx = (isCyl ? h : w).toFixed(3);
      const sy = (isCyl ? w : h).toFixed(3);
      const sz = (isCyl ? w : depth).toFixed(3);
      innerParts.push(`
      <Item class="Part" referent="RBXGI${gPartIdx}">
        <Properties>
          <string name="Name">${(d.blockName || (g.name + ' Part ' + (gPartIdx+1))).replace(/[<>&"]/g,'')}</string>
          <CoordinateFrame name="CFrame">
            <X>${px}</X><Y>${py}</Y><Z>${pz}</Z>
            <R00>${rr00.toFixed(6)}</R00><R01>${rr01.toFixed(6)}</R01><R02>${rr02.toFixed(6)}</R02>
            <R10>${rr10.toFixed(6)}</R10><R11>${rr11.toFixed(6)}</R11><R12>${rr12.toFixed(6)}</R12>
            <R20>${rr20.toFixed(6)}</R20><R21>${rr21.toFixed(6)}</R21><R22>${rr22.toFixed(6)}</R22>
          </CoordinateFrame>
          <Vector3 name="Size"><X>${sx}</X><Y>${sy}</Y><Z>${sz}</Z></Vector3>
          <Color3 name="Color"><R>${rgb.r.toFixed(6)}</R><G>${rgb.g.toFixed(6)}</G><B>${rgb.b.toFixed(6)}</B></Color3>
          <BrickColor name="BrickColor">${brick}</BrickColor>
          <bool name="Anchored">true</bool><bool name="CastShadow">true</bool>
          <float name="Reflectance">${(d.m || 0).toFixed(2)}</float><float name="Transparency">${(1 - (d.o !== undefined ? d.o : 1)).toFixed(2)}</float>
          <token name="Shape">${shapeToken}</token>
          <string name="Material">${d.robloxMaterial || 'SmoothPlastic'}</string>
        </Properties>
      </Item>`);
      gPartIdx++;
    });
    if (innerParts.length > 0) {
      groupParts += `
    <Item class="Model" referent="RBXGROUP${gi}">
      <Properties><string name="Name">${g.name.replace(/[<>&"]/g,'')}</string></Properties>
      ${innerParts.join('')}
    </Item>`;
    }
  });

  let parts = '';
  blocks.forEach((mesh, i) => {
    if (groupedBlockIds.has(mesh.userData.blockId)) return; // skip grouped parts
    if (mesh.userData.hidden) return;
    const d = mesh.userData;
    const w = (d.w || 1) * RBX_SCALE, h = (d.h || 1) * RBX_SCALE, depth = (d.d || 1) * RBX_SCALE;
    const wp = new THREE.Vector3();
    mesh.getWorldPosition(wp);
    const px = ((wp.x + origin.x) * RBX_SCALE).toFixed(3);
    const py = ((wp.y + origin.y) * RBX_SCALE).toFixed(3);
    const pz = ((wp.z + origin.z) * RBX_SCALE).toFixed(3);
    const rgb = hexToRgb(d.colour || '#aaaaaa');
    const brick = nearestBrick(d.colour || '#aaaaaa');
    const rx = (d.rotX || 0) * Math.PI / 180;
    const ry = (d.rot  || 0) * Math.PI / 180;
    const rz = (d.rotZ || 0) * Math.PI / 180;
    const cx2 = Math.cos(rx), sx3 = Math.sin(rx);
    const cy2 = Math.cos(ry), sy2 = Math.sin(ry);
    const cz2 = Math.cos(rz), sz2 = Math.sin(rz);
    const rr00 = cy2*cz2 + sx3*sy2*sz2,  rr01 = cz2*sx3*sy2 - cy2*sz2,  rr02 = cx2*sy2;
    const rr10 = cx2*sz2,                  rr11 = cx2*cz2,                  rr12 = -sx3;
    const rr20 = -cz2*sy2 + cy2*sx3*sz2,  rr21 = sy2*sz2 + cy2*cz2*sx3,   rr22 = cy2*cx2;
    const shapeToken = d.shape === 'sphere' ? 0 : d.shape === 'cylinder' ? 2 : 1;
    const isCyl = d.shape === 'cylinder';
    const sx = (isCyl ? h : w).toFixed(3);
    const sy = (isCyl ? w : h).toFixed(3);
    const sz = (isCyl ? w : depth).toFixed(3);

    parts += `
    <Item class="Part" referent="RBX${i}">
      <Properties>
        <string name="Name">${d.blockName || (buildName + ' Part ' + (i+1))}</string>
        <CoordinateFrame name="CFrame">
          <X>${px}</X><Y>${py}</Y><Z>${pz}</Z>
          <R00>${rr00.toFixed(6)}</R00><R01>${rr01.toFixed(6)}</R01><R02>${rr02.toFixed(6)}</R02>
          <R10>${rr10.toFixed(6)}</R10><R11>${rr11.toFixed(6)}</R11><R12>${rr12.toFixed(6)}</R12>
          <R20>${rr20.toFixed(6)}</R20><R21>${rr21.toFixed(6)}</R21><R22>${rr22.toFixed(6)}</R22>
        </CoordinateFrame>
        <Vector3 name="Size"><X>${sx}</X><Y>${sy}</Y><Z>${sz}</Z></Vector3>
        <Color3 name="Color"><R>${rgb.r.toFixed(6)}</R><G>${rgb.g.toFixed(6)}</G><B>${rgb.b.toFixed(6)}</B></Color3>
        <BrickColor name="BrickColor">${brick}</BrickColor>
        <bool name="Anchored">true</bool><bool name="CastShadow">true</bool>
        <float name="Reflectance">${(d.m || 0).toFixed(2)}</float><float name="Transparency">${(1 - (d.o !== undefined ? d.o : 1)).toFixed(2)}</float>
        <token name="Shape">${shapeToken}</token>
        <string name="Material">${d.robloxMaterial || 'SmoothPlastic'}</string>
      </Properties>
    </Item>`;
  });

  const rbxm = `<!-- JVDesignStudio BuildLab. Units: 1 block = ${blockMetres} m = ${RBX_SCALE.toFixed(3)} studs. -->
<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">
  <Meta name="ExplicitAutoJoints">true</Meta>
  <Item class="Model" referent="RBXROOT">
    <Properties>
      <string name="Name">${buildName.replace(/[<>&"]/g,'')}</string>
    </Properties>
    ${groupParts}
    ${parts}
  </Item>
</roblox>`;

  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rbxm], { type: 'application/xml' }));
  a.download = buildName.replace(/\s+/g,'_') + '.rbxm';
  a.click();
  toast('Ember says: your RBXM is ready. Import it in Roblox Studio!');
}

// -------------------------------------------------------
// EXPORT GLTF (Professional format with materials)
// -------------------------------------------------------
function exportGLTF() {
  prepareTexturesForExport().catch(() => {}).then(() => exportGLTFNow());
}
async function exportGLTFNow() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }
  blocks.forEach(b => { if (b.material && b.material.map) ensureMeshUVs(b); });

  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  window.GLTFExporter = GLTFExporter;
  const exporter = new GLTFExporter();
  const profile = currentExportProfile();

  // A throwaway group carrying the engine profile (unit scale + up-axis). Parts
  // are placed with world transforms so grouped and moved builds stay put, and
  // each one keeps its part name in the GLB node.
  const exportGroup = new THREE.Group();
  exportGroup.name = buildName || 'BuildLab';
  exportGroup.rotation.x = profile.axis === 'z' ? Math.PI / 2 : 0;
  exportGroup.scale.setScalar(profile.scale * blockMetres);
  const origin = exportOriginOffset();
  const tempGeometries = [];
  if (cullExport && !mergeExport) {
    culledPartGroups().forEach((entry, i) => {
      const clone = new THREE.Mesh(entry.geometry, entry.material);
      clone.position.copy(entry.center).add(origin);
      clone.name = entry.name || ('part_' + (i + 1));
      tempGeometries.push(entry.geometry);
      exportGroup.add(clone);
    });
  } else if (cullExport) {
    const groups = culledExportGroups(origin);
    groups.forEach((entry, i) => {
      const clone = new THREE.Mesh(entry.geometry, entry.material);
      clone.name = entry.name || ('Merged_' + (i + 1));
      tempGeometries.push(entry.geometry);
      exportGroup.add(clone);
    });
  } else if (mergeExport) {
    mergedExportGroups(origin).forEach((entry, i) => {
      const clone = new THREE.Mesh(entry.geometry, entry.material);
      clone.name = entry.name || ('Merged_' + (i + 1));
      tempGeometries.push(entry.geometry);
      exportGroup.add(clone);
    });
  } else {
    collectExportParts().forEach((part, i) => {
      const clone = new THREE.Mesh(part.mesh.geometry, part.mesh.material);
      clone.position.copy(part.position).add(origin);
      clone.quaternion.copy(part.quaternion);
      clone.scale.copy(part.scale);
      clone.name = part.name || (part.shape + '_' + (i + 1));
      exportGroup.add(clone);
    });
  }
  exportGroup.updateMatrixWorld(true);
  const disposeTempGeometries = () => {
    tempGeometries.forEach(g => { try { g.dispose(); } catch (e) {} });
    tempGeometries.length = 0;
  };

  const onDone = (result) => {
    disposeTempGeometries();
    // With binary:true the exporter returns an ArrayBuffer (.glb); otherwise a
    // JSON object (.gltf). Handle both so a partial result still downloads.
    let blob, ext;
    if (result instanceof ArrayBuffer) {
      blob = new Blob([result], { type: 'model/gltf-binary' });
      ext = '.glb';
    } else {
      blob = new Blob([JSON.stringify(result)], { type: 'model/gltf+json' });
      ext = '.gltf';
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildName.replace(/\s+/g, '_') + ext;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('Ember says: your ' + ext + ' is ready (' + profile.unitShort + ')');
  };

  // Export the profile group (not lights/grid/gizmo). This GLTFExporter build
  // uses parse(input, onDone, onError, options), so binary is passed correctly.
  try {
    exporter.parse(exportGroup, onDone, (err) => {
      disposeTempGeometries();
      console.error('GLTF export error:', err);
      toast('Export failed  see console');
    }, { binary: true, onlyVisible: true });
  } catch (e) {
    disposeTempGeometries();
    console.error('GLTF export error:', e);
    toast('Export failed  see console');
  }
}

// -------------------------------------------------------
// EXPORT OBJ with MTL (Materials)
// -------------------------------------------------------
function exportOBJWithMTL() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }

  const profile = currentExportProfile();
  const origin = exportOriginOffset();
  let obj = `# JVDesignStudio BuildLab, ${buildName}\n# Exported with materials\n# Units: 1 block = ${blockMetres} m = ${(profile.scale * blockMetres).toFixed(3)} ${profile.unitShort}${profile.axis === 'z' ? ', Z-up (converted from Y-up)' : ''}${exportOriginBase ? '\n# Origin: base centre at 0,0,0' : ''}\nmtllib ${buildName.replace(/\s+/g, '_')}.mtl\n`;
  let mtl = `# Materials for ${buildName}\n`;
  let vOffset = 1;
  const materials = new Map();

  function materialFor(color, metallic, roughness, opacity) {
    const matKey = color + '|' + metallic.toFixed(2) + '|' + roughness.toFixed(2) + '|' + opacity.toFixed(2);
    if (!materials.has(matKey)) {
      const matName = `mat_${materials.size + 1}`;
      const hex = color.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      // Ks tracks metalness (metals throw a bright specular), Ns tracks roughness.
      // d carries opacity; Pr/Pm are the PBR companion tokens that importer tools
      // (Blender/three) read for roughness and metalness.
      const ks = (0.2 + 0.8 * metallic).toFixed(3);
      mtl += `\nnewmtl ${matName}\nKd ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}\nKs ${ks} ${ks} ${ks}\nNs ${(1000 * (1 - roughness)).toFixed(0)}\nd ${opacity.toFixed(3)}\nPr ${roughness.toFixed(3)}\nPm ${metallic.toFixed(3)}\n`;
      materials.set(matKey, matName);
    }
    return materials.get(matKey);
  }

  function writePiece(geo, label, color, metallic, roughness, opacity) {
    const matName = materialFor(color, metallic, roughness, opacity);
    obj += `\no ${label}\nusemtl ${matName}\n`;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = profilePoint(profile, pos.getX(i), pos.getY(i), pos.getZ(i));
      obj += `v ${v[0].toFixed(4)} ${v[1].toFixed(4)} ${v[2].toFixed(4)}\n`;
    }
    const idx = geo.index;
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        obj += `f ${idx.getX(i) + vOffset} ${idx.getX(i + 1) + vOffset} ${idx.getX(i + 2) + vOffset}\n`;
      }
    } else {
      for (let i = 0; i + 2 < pos.count; i += 3) {
        obj += `f ${i + vOffset} ${i + 1 + vOffset} ${i + 2 + vOffset}\n`;
      }
    }
    vOffset += pos.count;
  }

  if (cullExport && !mergeExport) {
    culledPartGroups().forEach((entry, i) => {
      entry.geometry.translate(entry.center.x + origin.x, entry.center.y + origin.y, entry.center.z + origin.z);
      writePiece(entry.geometry, entry.name, entry.colour, entry.metalness, entry.roughness, entry.opacity);
      entry.geometry.dispose();
    });
  } else if (cullExport) {
    culledExportGroups(origin).forEach((entry, i) => {
      const label = exportPartLabel({ name: entry.name, shape: 'merged' }, i);
      writePiece(entry.geometry, label, entry.colour, entry.metalness, entry.roughness, entry.opacity);
      entry.geometry.dispose();
    });
  } else if (mergeExport) {
    mergedExportGroups(origin).forEach((entry, i) => {
      writePiece(entry.geometry, exportPartLabel({ name: entry.name, shape: 'merged' }, i), entry.colour, entry.metalness, entry.roughness, entry.opacity);
      entry.geometry.dispose();
    });
  } else {
    collectExportParts().forEach((part, i) => {
      const geo = part.mesh.geometry.clone();
      geo.applyMatrix4(part.mesh.matrixWorld);
      geo.translate(origin.x, origin.y, origin.z);
      writePiece(geo, exportPartLabel(part, i), part.colour, part.metalness, part.roughness, part.opacity);
      geo.dispose();
    });
  }

  // Download OBJ
  const objBlob = new Blob([obj], { type: 'text/plain' });
  const objUrl = URL.createObjectURL(objBlob);
  const objLink = document.createElement('a');
  objLink.href = objUrl;
  objLink.download = buildName.replace(/\s+/g, '_') + '.obj';
  objLink.click();
  URL.revokeObjectURL(objUrl);

  // Download MTL
  const mtlBlob = new Blob([mtl], { type: 'text/plain' });
  const mtlUrl = URL.createObjectURL(mtlBlob);
  const mtlLink = document.createElement('a');
  mtlLink.href = mtlUrl;
  mtlLink.download = buildName.replace(/\s+/g, '_') + '.mtl';
  setTimeout(() => { mtlLink.click(); URL.revokeObjectURL(mtlUrl); }, 100);

  toast('Ember says: your OBJ and MTL are ready with full materials!');
}
// Build a binary STL for 3D printing. Vertices are scaled from the builder's
// block size to millimetres, centred on X/Z and dropped onto the print bed
// (lowest Y at 0) so the model rotates and slices correctly in any slicer.
function buildSTLBinary(opts) {
  opts = opts || {};
  const parts = collectExportParts();
  if (!parts.length) return null;
  const scale = (opts.scale || blockMetres || 1) * 1000;
  const triangles = [];
  const v = new THREE.Vector3();
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  parts.forEach(part => {
    const geo = part.mesh.geometry.clone();
    geo.applyMatrix4(part.mesh.matrixWorld);
    const pos = geo.attributes.position;
    const idx = geo.index;
    const count = idx ? idx.count : pos.count;
    const readVertex = (i, out) => {
      const k = idx ? idx.getX(i) : i;
      out.set(pos.getX(k) * scale, pos.getY(k) * scale, pos.getZ(k) * scale);
      return out;
    };
    for (let i = 0; i + 2 < count; i += 3) {
      const a = readVertex(i, new THREE.Vector3());
      const b = readVertex(i + 1, new THREE.Vector3());
      const c = readVertex(i + 2, new THREE.Vector3());
      triangles.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      min.min(a).min(b).min(c);
      max.max(a).max(b).max(c);
    }
    geo.dispose();
  });
  if (!triangles.length) return null;
  const cx = (min.x + max.x) / 2;
  const cz = (min.z + max.z) / 2;
  const count = triangles.length / 9;
  const buffer = new ArrayBuffer(84 + count * 50);
  const dv = new DataView(buffer);
  dv.setUint32(80, count, true);
  let offset = 84;
  const ax = new THREE.Vector3(), bx = new THREE.Vector3(), cxv = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const base = i * 9;
    ax.set(triangles[base] - cx, triangles[base + 1] - min.y, triangles[base + 2] - cz);
    bx.set(triangles[base + 3] - cx, triangles[base + 4] - min.y, triangles[base + 5] - cz);
    cxv.set(triangles[base + 6] - cx, triangles[base + 7] - min.y, triangles[base + 8] - cz);
    ab.subVectors(bx, ax);
    ac.subVectors(cxv, ax);
    normal.crossVectors(ab, ac).normalize();
    dv.setFloat32(offset, normal.x, true); offset += 4;
    dv.setFloat32(offset, normal.y, true); offset += 4;
    dv.setFloat32(offset, normal.z, true); offset += 4;
    [ax, bx, cxv].forEach(point => {
      dv.setFloat32(offset, point.x, true); offset += 4;
      dv.setFloat32(offset, point.y, true); offset += 4;
      dv.setFloat32(offset, point.z, true); offset += 4;
    });
    dv.setUint16(offset, 0, true); offset += 2;
  }
  return {
    buffer,
    triangles: count,
    scale,
    size: { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z }
  };
}

function exportSTL() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }
  try { coachStep('export'); } catch (e) {}
  let stl;
  try { stl = buildSTLBinary(); } catch (e) { toast('Could not build the STL. Try a smaller model.'); return; }
  if (!stl) { toast('Nothing to export!'); return; }
  const blob = new Blob([stl.buffer], { type: 'model/stl' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildName.replace(/\s+/g, '_') + '.stl';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('Ember says: your 3D print file is ready. 1 block = ' + Math.round(stl.scale) + ' mm.');
}

// Worker path for large builds (>200 blocks) - keeps UI responsive
let _exportWorker = null;
function getExportWorker(){
  if(_exportWorker) return _exportWorker;
  const code = `
    function rotateXYZ(v, rx, ry, rz){
      let x=v[0], y=v[1], z=v[2];
      let c=Math.cos(rx), s=Math.sin(rx); let y1=y*c - z*s, z1=y*s + z*c; y=y1; z=z1;
      c=Math.cos(ry); s=Math.sin(ry); let x1=x*c + z*s, z2=-x*s + z*c; x=x1; z=z2;
      c=Math.cos(rz); s=Math.sin(rz); let x2=x*c - y*s, y2=x*s + y*c; x=x2; y=y2;
      return [x,y,z];
    }
    self.onmessage = function(e){
      const { blocks, name, scale, axis } = e.data;
      let obj = '# JVDesignStudio BuildLab, ' + name + ' (worker, box-approx)\\n# Units: 1 unit = 1 ' + (axis==='z'?'cm':'m') + (axis==='z'?', Z-up':'') + '\\n';
      let vOff=1;
      for(let i=0;i<blocks.length;i++){
        const b=blocks[i];
        const hw=b.w/2, hh=b.h/2, hd=b.d/2;
        const cx=b.x, cy=b.y, cz=b.z;
        const rx=(b.rotX||0)*Math.PI/180, ry=(b.rot||0)*Math.PI/180, rz=(b.rotZ||0)*Math.PI/180;
        const local = [[-hw,-hh,-hd],[hw,-hh,-hd],[hw,hh,-hd],[-hw,hh,-hd],[-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]];
        const verts=[];
        for(const lv of local){ const rv=rotateXYZ(lv,rx,ry,rz); verts.push([rv[0]+cx, rv[1]+cy, rv[2]+cz]); }
        for(const v of verts){
          let t = axis==='z' ? [v[0]*scale, -v[2]*scale, v[1]*scale] : [v[0]*scale, v[1]*scale, v[2]*scale];
          obj += 'v '+t[0].toFixed(4)+' '+t[1].toFixed(4)+' '+t[2].toFixed(4)+'\\n';
        }
        const f=[[1,2,3],[1,3,4],[5,8,7],[5,7,6],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,8],[3,8,4],[4,8,5],[4,5,1]];
        for(const tri of f) obj += 'f '+(tri[0]+vOff)+' '+(tri[1]+vOff)+' '+(tri[2]+vOff)+'\\n';
        vOff+=8;
      }
      self.postMessage({ obj });
    };
  `;
  try { _exportWorker = new Worker(URL.createObjectURL(new Blob([code],{type:'application/javascript'}))); } catch(e){ return null; }
  return _exportWorker;
}
function exportOBJViaWorkerOrFallback(fallbackFn){
  if(blocks.length > 200 && window.Worker){
    const w = getExportWorker();
    if(w){
      toast('Exporting in background…');
      const data = blocks.filter(b=>!b.userData.isImported).map(m=>({x:m.position.x, y:m.position.y, z:m.position.z, w:m.userData.w, h:m.userData.h, d:m.userData.d}));
      w.onmessage = (e)=>{
        const blob=new Blob([e.data.obj],{type:'text/plain'});
        const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=buildName.replace(/\\s+/g,'_')+'.obj'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),3000);
        toast('Exported via worker');
      };
      w.onerror = ()=>{ fallbackFn(); };
      w.postMessage({ blocks: data, name: buildName, scale: currentExportProfile().scale, axis: currentExportProfile().axis });
      return true;
    }
  }
  return false;
}

// -------------------------------------------------------
// IMPORT OBJ
// -------------------------------------------------------
function triggerImportOBJ() {
  document.getElementById('importOBJInput').value = '';
  document.getElementById('importOBJInput').click();
}

function handleImportOBJ(input) {
  const file = input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function(e) {
    const text = e.target.result;

    let OBJLoader;
    try {
      ({ OBJLoader } = await import('three/addons/loaders/OBJLoader.js'));
      window.OBJLoader = OBJLoader;
    } catch (err) {
      toast('OBJ import could not load, check connection');
      return;
    }

    const loader = new OBJLoader();
    let group;
    try {
      group = loader.parse(text);
    } catch(err) {
      toast('Could not parse OBJ file');
      return;
    }

    if (!group || group.children.length === 0) {
      toast('OBJ file appears empty');
      return;
    }

    // Compute bounding box of entire import to centre it
    const bbox = new THREE.Box3().setFromObject(group);
    const centre = new THREE.Vector3();
    bbox.getCenter(centre);
    const size = new THREE.Vector3();
    bbox.getSize(size);

    // Scale down if very large (normalise longest axis to ~10 units)
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = maxDim > 10 ? 10 / maxDim : 1;

    let importedCount = 0;
    group.children.forEach(child => {
      if (!(child instanceof THREE.Mesh)) return;

      const mesh = child.clone();
      mesh.scale.setScalar(scale);

      // Offset so base sits on ground, centred at origin
      mesh.position.set(
        (mesh.position.x - centre.x) * scale,
        (mesh.position.y - bbox.min.y) * scale,
        (mesh.position.z - centre.z) * scale
      );

      // Assign a neutral material using the current colour
      mesh.material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(currentColour),
        roughness: 0.55,
        metalness: 0.1,
      });

      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Mark as an imported OBJ block, no w/h/d sliders
      mesh.userData = {
        isBlock: true,
        isImported: true,
        shape: 'obj',
        colour: currentColour,
        w: size.x * scale,
        h: size.y * scale,
        d: size.z * scale,
        rot: 0,
        rotX: 0,
        rotZ: 0,
        blockId: 'b_' + Math.random().toString(36).slice(2,9)
      };

      scene.add(mesh);
      blocks.push(mesh);
      importedCount++;
    });

    if (importedCount === 0) {
      toast('No meshes found in OBJ');
      return;
    }

    // Name the build after the file
    const baseName = file.name.replace(/\.obj$/i, '').replace(/_/g, ' ');
    buildName = baseName || buildName;
    const nameInput = document.getElementById('buildNameInput');
    if (nameInput) nameInput.value = buildName;

    updateStats();
    toast('Imported ' + importedCount + ' mesh' + (importedCount > 1 ? 'es' : '') + ' from ' + file.name + ' ✅');
  };

  reader.onerror = () => toast('Failed to read file');
  reader.readAsText(file);
}

// -------------------------------------------------------
// IMPORT GLTF/GLB
// -------------------------------------------------------
function triggerImportGLTF() {
  document.getElementById('importGLTFInput').value = '';
  document.getElementById('importGLTFInput').click();
}

function handleImportGLTF(input) {
  const file = input.files[0];
  if (!file) return;

  // .glb is a binary container; .gltf is JSON text (often with embedded data
  // URIs). GLTFLoader.parse only treats an ArrayBuffer as GLB binary, so a
  // .gltf read as binary fails. Pick the reader from the extension/type.
  const isGlb = /\.glb$/i.test(file.name) || file.type === 'model/gltf-binary';

  // First material colour, tolerating multi-material meshes (material is an
  // array) and materials without a colour.
  function firstColour(material) {
    const m = Array.isArray(material) ? material[0] : material;
    if (m && m.color && m.color.isColor) return m.color.clone();
    try { return new THREE.Color(currentColour); } catch (e) { return new THREE.Color(0x9e9e9e); }
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    let GLTFLoader;
    try {
      ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'));
      window.GLTFLoader = GLTFLoader;
    } catch (err) {
      toast('GLTF import could not load, check connection');
      return;
    }
    const loader = new GLTFLoader();
    let payload = e.target.result;
    if (!isGlb && typeof payload === 'string') {
      // A .gltf often embeds its buffer as a data: URI, which the site CSP
      // blocks for fetch (connect-src has no data:). Swap each data: buffer for
      // a blob: URL, which connect-src already allows, before parsing.
      try {
        const json = JSON.parse(payload);
        (json.buffers || []).forEach(function(b) {
          if (b && typeof b.uri === 'string' && /^data:/i.test(b.uri)) {
            // Decode the data URI ourselves (self-contained, no shared helper)
            // so the buffer can be fetched from a blob: URL.
            try {
              const parts = b.uri.split(',');
              const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'application/octet-stream';
              const bin = atob(parts[1] || '');
              const bytes = new Uint8Array(bin.length);
              for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
              b.uri = URL.createObjectURL(new Blob([bytes], { type: mime }));
            } catch (err) {}
          }
        });
        payload = JSON.stringify(json);
      } catch (err) {
        toast('Could not parse GLTF file');
        return;
      }
    }
    loader.parse(payload, '', function(gltf) {
      const root = gltf.scene;
      root.updateMatrixWorld(true);

      // Collect meshes first: adding/moving children while traversing the same
      // tree can skip siblings.
      const sourceMeshes = [];
      root.traverse(function(o) { if (o.isMesh && o.geometry) sourceMeshes.push(o); });
      if (sourceMeshes.length === 0) {
        toast('No meshes found in GLTF file');
        return;
      }

      // Normalise the whole model the same way the OBJ import does: centre it
      // on X/Z, sit its base on the ground, and scale the longest axis to ~10.
      const modelBox = new THREE.Box3().setFromObject(root);
      const modelCentre = modelBox.getCenter(new THREE.Vector3());
      const modelSize = modelBox.getSize(new THREE.Vector3());
      const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z);
      const scale = maxDim > 10 ? 10 / maxDim : 1;

      let importedCount = 0;
      sourceMeshes.forEach(function(src) {
        // Bake the source world transform into a fresh geometry so each part
        // keeps the pose it had in the file, then re-centre its own origin.
        const geo = src.geometry.clone();
        geo.applyMatrix4(src.matrixWorld);
        geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const c = bb.getCenter(new THREE.Vector3());
        const s = bb.getSize(new THREE.Vector3());
        geo.translate(-c.x, -c.y, -c.z);

        const colour = firstColour(src.material);
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
          color: colour,
          roughness: 0.55,
          metalness: 0.1,
        }));
        mesh.position.set(
          (c.x - modelCentre.x) * scale,
          (c.y - modelBox.min.y) * scale,
          (c.z - modelCentre.z) * scale
        );
        mesh.scale.setScalar(scale);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = {
          isBlock: true,
          isImported: true,
          shape: 'gltf',
          colour: '#' + colour.getHexString(),
          w: (s.x || 1) * scale,
          h: (s.y || 1) * scale,
          d: (s.z || 1) * scale,
          rot: 0,
          rotX: 0,
          rotZ: 0,
          blockName: src.name || '',
          blockId: 'b_' + Math.random().toString(36).slice(2,9)
        };

        scene.add(mesh);
        blocks.push(mesh);
        importedCount++;
      });

      // Name the build after the file (matches the OBJ import behaviour) and
      // add to the scene rather than clearing it, so imports can be remixed
      // with what is already on the grid.
      buildName = file.name.replace(/\.(glb|gltf)$/i, '').replace(/_/g, ' ');
      const nameInput = document.getElementById('buildNameInput');
      if (nameInput) nameInput.value = buildName;

      updateStats();
      toast('Imported ' + importedCount + ' mesh' + (importedCount > 1 ? 'es' : '') + ' from ' + file.name);
    }, function(error) {
      console.error('GLTF parse error:', error);
      toast('Failed to parse GLTF file');
    });
  };
  if (isGlb) reader.readAsArrayBuffer(file); else reader.readAsText(file);
}

// -------------------------------------------------------
// IMPORT RBLX
// -------------------------------------------------------
function triggerImportRBLX() {
  document.getElementById('importRBLXInput').value = '';
  document.getElementById('importRBLXInput').click();
}

function handleImportRBLX(input) {
  const file = input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const text = e.target.result;

    let doc;
    try {
      const parser = new DOMParser();
      doc = parser.parseFromString(text, 'application/xml');
    } catch(err) {
      toast('Could not parse RBLX file');
      return;
    }

    // Check it's a Roblox model file
    const root = doc.querySelector('roblox');
    if (!root) {
      toast('Not a valid RBLX file');
      return;
    }

    const parts = doc.querySelectorAll('Item[class="Part"]');
    if (parts.length === 0) {
      toast('No parts found in RBLX file');
      return;
    }

    clearAll(true);

    let importedCount = 0;
    parts.forEach(part => {
      // Position
      const cf = part.querySelector('CoordinateFrame[name="CFrame"]');
      const px = parseFloat(cf?.querySelector('X')?.textContent || '0');
      const py = parseFloat(cf?.querySelector('Y')?.textContent || '0');
      const pz = parseFloat(cf?.querySelector('Z')?.textContent || '0');

      // Rotation around Y (extract from R00/R02)
      const r00 = parseFloat(cf?.querySelector('R00')?.textContent || '1');
      const r02 = parseFloat(cf?.querySelector('R02')?.textContent || '0');
      const rot = Math.round(Math.atan2(r02, r00) * 180 / Math.PI);

      // Size
      const sv = part.querySelector('Vector3[name="Size"]');
      const w = parseFloat(sv?.querySelector('X')?.textContent || '1');
      const h = parseFloat(sv?.querySelector('Y')?.textContent || '1');
      const d = parseFloat(sv?.querySelector('Z')?.textContent || '1');

      // Colour, read Color3 R/G/B floats, convert to hex
      const col = part.querySelector('Color3[name="Color"]');
      let colour = currentColour;
      if (col) {
        const r = Math.round(parseFloat(col.querySelector('R')?.textContent || '0.67') * 255);
        const g = Math.round(parseFloat(col.querySelector('G')?.textContent || '0.67') * 255);
        const b = Math.round(parseFloat(col.querySelector('B')?.textContent || '0.67') * 255);
        colour = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
      }

      // Shape, token 0=block, 1=sphere, 2=cylinder
      const shapeToken = parseInt(part.querySelector('token[name="Shape"]')?.textContent || '0');
      const shapeMap = { 0: 'box', 1: 'sphere', 2: 'cylinder' };
      const shape = shapeMap[shapeToken] || 'box';

      // RBLX CFrame Y is centre, addBlock expects base Y
      addBlock(px, py - h / 2, pz, w, h, d, colour, shape, rot);
      importedCount++;
    });

    // Try to read model name
    const modelName = doc.querySelector('Item[class="Model"] > Properties > string[name="Name"]')?.textContent;
    if (modelName) {
      buildName = modelName;
      const nameInput = document.getElementById('buildNameInput');
      if (nameInput) nameInput.value = buildName;
    }

    updateStats();
    toast('Imported ' + importedCount + ' part' + (importedCount > 1 ? 's' : '') + ' from ' + file.name + ' ✅');
  };

  reader.onerror = () => toast('Failed to read file');
  reader.readAsText(file);
}

// -------------------------------------------------------
// ANIMATE (on-demand  idles when nothing is changing to save battery/GPU)
// -------------------------------------------------------
let _renderUntil = 0;

// Bump the render window. Any interaction or state change calls this; the loop
// only actually draws while the window is open (or during playback/gizmo drag).
function requestRender(ms = 250) {
  _renderUntil = Math.max(_renderUntil, performance.now() + ms);
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  if (walkMode) {
    updateWalk(now);
    renderer.render(scene, camera);
    return;
  }
  const active = now < _renderUntil ||
                 (transformControls && transformControls.dragging) ||
                 isMoveDrag || isRightDrag || isMidDrag;
  if (!active) return;

  // Keep the highlight glued to the selected block, including live gizmo
  // rotation/scale and any parent group transform.
  if (selectedBlock && window.highlight.visible) {
    selectedBlock.updateWorldMatrix(true, false);
    window.highlight.position.setFromMatrixPosition(selectedBlock.matrixWorld);
    window.highlight.quaternion.setFromRotationMatrix(selectedBlock.matrixWorld);
    const d = selectedBlock.userData;
    const sc = selectedBlock.scale;
    window.highlight.scale.set(
      (d.w || 1) * Math.abs(sc.x) * 1.05,
      (d.h || 1) * Math.abs(sc.y) * 1.05,
      (d.d || 1) * Math.abs(sc.z) * 1.05
    );
  }
  if (typeof updateTouchGizmo === 'function') updateTouchGizmo();
  if (csm && !fastMode) { if (blocks.length < 30) { /* small scenes: skip CSM, single shadow map is enough */ } else try{ csm.update(); }catch(e){} }
  renderer.render(scene, camera);
}

// -- CLOSE MODALS ON OVERLAY CLICK --
document.querySelectorAll('.modal-overlay').forEach(o => {
  o.addEventListener('click', e => { if (e.target === o) { o.classList.remove('open'); blSyncModalClass(); } });
});

// -------------------------------------------------------
// LIGHTING CONTROLS
// -------------------------------------------------------
let ambientLight = null;
let directionalLight = null;

function initLighting() {
  // Find the main directional light (first one = shadow caster) and ambient
  let foundMain = false;
  scene.children.forEach(child => {
    if (child instanceof THREE.AmbientLight && !ambientLight) ambientLight = child;
    if (child instanceof THREE.DirectionalLight && !foundMain) {
      directionalLight = child;
      foundMain = true;
    }
  });
}

function updateAmbientLight(val) {
  if (!ambientLight) return;
  ambientLight.intensity = parseFloat(val);
  document.getElementById('ambLightVal').textContent = parseFloat(val).toFixed(1);
  renderer.render(scene, camera);
}

function updateDirectionalLight(val) {
  if (!directionalLight) return;
  directionalLight.intensity = parseFloat(val);
  document.getElementById('dirLightVal').textContent = parseFloat(val).toFixed(1);
  renderer.render(scene, camera);
}

function resetLighting() {
  if (ambientLight) ambientLight.intensity = 0.6;
  if (directionalLight) directionalLight.intensity = 0.8;
  document.getElementById('ambLightSlider').value = '0.6';
  document.getElementById('dirLightSlider').value = '0.8';
  document.getElementById('ambLightVal').textContent = '0.6';
  document.getElementById('dirLightVal').textContent = '0.8';
  renderer.render(scene, camera);
  toast('Lighting reset');
}
function toggleShadows(on) {
  if (renderer && renderer.shadowMap) renderer.shadowMap.enabled = !!on;
  if (directionalLight) directionalLight.castShadow = !!on;
  blocks.forEach(m=>{ m.castShadow=!!on; m.receiveShadow=!!on; });
  if (instancedLayer) instancedLayer.children.forEach(m=>{ m.castShadow=!!on; m.receiveShadow=!!on; });
  requestRender(300);
  toast(on ? 'Shadows on' : 'Shadows off');
}
function toggleEnv(on) {
  if (!scene) return;
  if (!on) {
    if (scene.environment && scene.environment.dispose) scene.environment.dispose();
    scene.environment = null;
  } else {
    const p = ENV_PRESETS[currentEnvPreset] || ENV_PRESETS.studio;
    buildEnvironment(p.envTop, p.envBot);
  }
  blocks.forEach(m=>{ if(m.material) m.needsUpdate=true; });
  requestRender(300);
  toast(on ? 'Background reflections on' : 'Background reflections off');
}

// -------------------------------------------------------
// ENVIRONMENT PRESETS  (scene look)
//
// One tap changes the whole mood: background, fog, ambient and directional
// light colour/intensity, and the reflection map. Kept cheap so it stays smooth
// on a locked-down school PC (mobile fog density is reduced).
// -------------------------------------------------------
const ENV_PRESETS = {
  studio:  { name:'Studio',  bg:'#1a1a2e', fog:'#1a1a2e', fogDensity:0.025, ambColor:'#ffffff', amb:0.6,  dirColor:'#ffffff', dir:0.8,  envTop:'#e8f0fb', envBot:'#454552' },
  day:     { name:'Day',     bg:'#8ecae6', fog:'#bfe0ea', fogDensity:0.016, ambColor:'#ffffff', amb:0.85, dirColor:'#fff4d6', dir:1.35, envTop:'#d6ecff', envBot:'#7f8f9e' },
  sunset:  { name:'Sunset',  bg:'#2a1a2e', fog:'#3a2233', fogDensity:0.030, ambColor:'#ffb27a', amb:0.55, dirColor:'#ff8c5a', dir:1.10, envTop:'#ffd9a0', envBot:'#3a2233' },
  night:   { name:'Night',   bg:'#0b0f1e', fog:'#0b0f1e', fogDensity:0.035, ambColor:'#6a7bd0', amb:0.40, dirColor:'#9fb4ff', dir:0.55, envTop:'#2a3350', envBot:'#080a14' },
  cartoon: { name:'Toon',    bg:'#ffe9b8', fog:'#ffe9b8', fogDensity:0.010, ambColor:'#ffffff', amb:1.05, dirColor:'#ffffff', dir:0.60, envTop:'#ffffff', envBot:'#ffd9a0' }
};
let currentEnvPreset = 'studio';

function buildEnvironment(top, bot) {
  if (!renderer || !scene) return;
  if (rendererKind === 'webgpu') return;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const ec = document.createElement('canvas'); ec.width = 8; ec.height = 64;
    const eg = ec.getContext('2d');
    const grad = eg.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, top); grad.addColorStop(0.5, top); grad.addColorStop(1, bot);
    eg.fillStyle = grad; eg.fillRect(0, 0, 8, 64);
    const envTex = new THREE.CanvasTexture(ec); envTex.mapping = THREE.EquirectangularReflectionMapping;
    const prev = scene.environment;
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    envTex.dispose(); pmrem.dispose();
    if (prev && prev.dispose) prev.dispose();
  } catch (e) {}
}

function applyEnvPreset(id) {
  const known = !!ENV_PRESETS[id];
  const p = ENV_PRESETS[id] || ENV_PRESETS.studio;
  currentEnvPreset = known ? id : 'studio';
  const mobile = !!window._isMobileRender;
  if (scene) {
    scene.background = new THREE.Color(p.bg);
    scene.fog = new THREE.FogExp2(new THREE.Color(p.fog), p.fogDensity * (mobile ? 0.72 : 1));
  }
  if (ambientLight) { ambientLight.color.set(p.ambColor); ambientLight.intensity = p.amb; }
  if (directionalLight) { directionalLight.color.set(p.dirColor); directionalLight.intensity = p.dir; }
  const envOn = document.getElementById('envToggle');
  if (!envOn || envOn.checked) buildEnvironment(p.envTop, p.envBot);
  const as = document.getElementById('ambLightSlider');
  if (as) { as.value = p.amb; const v = document.getElementById('ambLightVal'); if (v) v.textContent = p.amb.toFixed(1); }
  const ds = document.getElementById('dirLightSlider');
  if (ds) { ds.value = p.dir; const v = document.getElementById('dirLightVal'); if (v) v.textContent = p.dir.toFixed(1); }
  document.querySelectorAll('.scene-preset-btn').forEach(b => {
    const on = b.dataset.env === currentEnvPreset;
    b.style.background = on ? 'rgba(0,212,170,.22)' : '';
    b.style.borderColor = on ? 'var(--accent3)' : '';
  });
  try { localStorage.setItem('buildlab_env', currentEnvPreset); } catch (e) {}
  if (renderer && scene && camera) renderer.render(scene, camera);
  toast('Scene: ' + p.name);
}

// Read-only snapshot of the current scene look (used by tests and future UI).
function envState() {
  return {
    preset: currentEnvPreset,
    bg: scene && scene.background ? '#' + scene.background.getHexString() : null,
    amb: ambientLight ? ambientLight.intensity : null,
    dir: directionalLight ? directionalLight.intensity : null,
    ambColor: ambientLight ? '#' + ambientLight.color.getHexString() : null,
    dirColor: directionalLight ? '#' + directionalLight.color.getHexString() : null,
    fog: scene && scene.fog ? scene.fog.density : null
  };
}

// -------------------------------------------------------
// MATERIAL SYSTEM
// -------------------------------------------------------
function updateBlockName(val) {
  if (!selectedBlock) return;
  selectedBlock.userData.blockName = val;
  try { renderOutliner(); } catch(e) {}
}

function updateMaterial(prop, val) {
  if (!selectedBlock || !selectedBlock.material) return;
  pushHistory('material');
  val = parseFloat(val);
  const d = selectedBlock.userData;
  // current pooled values
  let curM = d.metalness !== undefined ? d.metalness : (selectedBlock.material.metalness || 0);
  let curR = d.roughness !== undefined ? d.roughness : (selectedBlock.material.roughness ?? 0.55);
  let curO = d.opacity !== undefined ? d.opacity : 1;
  if (prop === 'metallic') curM = val;
  if (prop === 'roughness') curR = val;
  if (prop === 'opacity') curO = val;
  d.metalness = curM; d.roughness = curR; d.opacity = curO;
  const pooled = getPooledMaterial(d.colour, curM, curR, curO);
  selectedBlock.material = pooled;
  if (prop === 'metallic') {
    document.getElementById('propMetallicVal').textContent = curM.toFixed(1);
    const mp = document.getElementById('mobPropMetallicVal'); if (mp) mp.textContent = curM.toFixed(1);
  } else if (prop === 'roughness') {
    document.getElementById('propRoughnessVal').textContent = curR.toFixed(1);
    const mp = document.getElementById('mobPropRoughnessVal'); if (mp) mp.textContent = curR.toFixed(1);
  } else if (prop === 'opacity') {
    document.getElementById('propOpacityVal').textContent = curO.toFixed(1);
    const mp = document.getElementById('mobPropOpacityVal'); if (mp) mp.textContent = curO.toFixed(1);
  }
  markInstancesDirty();
  renderer.render(scene, camera);
}

const PRESETS = {
  metal:   { metalness: 1,   roughness: 0.2, opacity: 1, robloxMat: 'Metal' },
  glass:   { metalness: 0,   roughness: 0,   opacity: 0.3, robloxMat: 'Glass' },
  wood:    { metalness: 0,   roughness: 0.8, opacity: 1, robloxMat: 'Wood' },
  plastic: { metalness: 0,   roughness: 0.4, opacity: 1, robloxMat: 'Plastic' },
  rubber:  { metalness: 0,   roughness: 1,   opacity: 1, robloxMat: 'Rubber' },
  stone:   { metalness: 0,   roughness: 0.9, opacity: 1, robloxMat: 'Rock' },
};

function applyPreset(name) {
  if (!selectedBlock || !selectedBlock.material) { toast('Select a block first'); return; }
  const p = PRESETS[name];
  if (!p) return;
  pushHistory('material');
  selectedBlock.userData.metalness = p.metalness;
  selectedBlock.userData.roughness = p.roughness;
  selectedBlock.userData.opacity = p.opacity;
  selectedBlock.userData.robloxMaterial = p.robloxMat;
  selectedBlock.material = getPooledMaterial(selectedBlock.userData.colour, p.metalness, p.roughness, p.opacity);
  // Sync sliders
  document.getElementById('propMetallic').value = p.metalness;
  document.getElementById('propMetallicVal').textContent = p.metalness.toFixed(1);
  document.getElementById('propRoughness').value = p.roughness;
  document.getElementById('propRoughnessVal').textContent = p.roughness.toFixed(1);
  document.getElementById('propOpacity').value = p.opacity;
  document.getElementById('propOpacityVal').textContent = p.opacity.toFixed(1);
  // Mobile sync
  const mm = document.getElementById('mobPropMetallic'); if (mm) mm.value = p.metalness;
  const mr = document.getElementById('mobPropRoughness'); if (mr) mr.value = p.roughness;
  const mo = document.getElementById('mobPropOpacity'); if (mo) mo.value = p.opacity;
  renderer.render(scene, camera);
  toast('Applied ' + name + ' preset');
}

// -------------------------------------------------------
// UNDO / REDO HISTORY (delta/command history)
// -------------------------------------------------------
// Each step stores only what changed since the previous step (diffStates).
// One full snapshot is kept as the base, so a big build can keep deep history
// without cloning every block record for every action.
let redoStack = []; // full snapshots, only populated while undoing
let historyBase = null; // full state at the oldest retained step
let historyDeltas = []; // diffs between consecutive pushed states
let historyLastState = null; // full state at the last push (diff source)
let undoLabels = [];
const HISTORY_MAX = 30;
let _lastHistoryKey = null, _lastHistoryTime = 0;

function historyEnsureId(mesh) {
  if (!mesh.userData.blockId) mesh.userData.blockId = 'b_' + Math.random().toString(36).slice(2, 9);
  return mesh.userData.blockId;
}

function historyRecordKey(record, fallbackIndex) {
  return record.blockId || (record.ud && record.ud.blockId) || ('__i' + fallbackIndex);
}

// Compare only the serialisable fields: imported records carry a live mesh
// reference, which must not make every snapshot look changed.
function historyRecordSig(record) {
  const copy = {};
  for (const key in record) { if (key !== 'mesh') copy[key] = record[key]; }
  return JSON.stringify(copy);
}

function historyIndex(state) {
  const map = new Map();
  state.blocks.forEach((record, i) => map.set(historyRecordKey(record, i), record));
  return map;
}

function diffStates(prev, next) {
  const prevMap = historyIndex(prev);
  const nextMap = historyIndex(next);
  const changed = [];
  nextMap.forEach((record, id) => {
    const old = prevMap.get(id);
    if (!old || historyRecordSig(old) !== historyRecordSig(record)) changed.push(record);
  });
  const removed = [];
  prevMap.forEach((_record, id) => { if (!nextMap.has(id)) removed.push(id); });
  const prevOrder = prev.blocks.map((r, i) => historyRecordKey(r, i));
  const nextOrder = next.blocks.map((r, i) => historyRecordKey(r, i));
  const orderChanged = prevOrder.length !== nextOrder.length
    || prevOrder.some((id, i) => id !== nextOrder[i]);
  const groupsChanged = JSON.stringify(prev.groups) !== JSON.stringify(next.groups);
  return {
    changed,
    removed,
    order: orderChanged ? nextOrder : undefined,
    groups: groupsChanged ? next.groups : undefined
  };
}

function applyStateDiff(state, diff) {
  if (!diff) return state;
  const map = historyIndex(state);
  (diff.removed || []).forEach(id => map.delete(id));
  (diff.changed || []).forEach(record => map.set(historyRecordKey(record, 0), record));
  const order = diff.order || state.blocks.map((r, i) => historyRecordKey(r, i));
  const blocks = order.map(id => map.get(id)).filter(Boolean);
  return { blocks, groups: diff.groups !== undefined ? diff.groups : state.groups };
}

// Rebuild the full state at history slot `index` by replaying the small diffs.
function historyState(index) {
  let state = historyBase;
  for (let i = 1; i <= index; i++) state = applyStateDiff(state, historyDeltas[i - 1]);
  return state;
}

// Append one pushed state. The newest delta is the effect of the previous
// action, so only changed blocks are retained.
function historyAppend(state, label) {
  if (!historyBase) {
    historyBase = state;
    historyLastState = state;
    undoLabels.push(label);
    return;
  }
  historyDeltas.push(diffStates(historyLastState, state));
  historyLastState = state;
  undoLabels.push(label);
  while (undoLabels.length > HISTORY_MAX) {
    undoLabels.shift();
    const first = historyDeltas.shift();
    if (first) historyBase = applyStateDiff(historyBase, first);
  }
}

// Drop the newest pushed state and point the diff source at the new top.
function historyPop() {
  undoLabels.pop();
  if (historyDeltas.length) historyDeltas.pop();
  if (!undoLabels.length) {
    historyBase = null;
    historyLastState = null;
    return;
  }
  historyLastState = historyState(undoLabels.length - 1);
}

function historyLabel(key) {
  const labels = {
    gizmo: 'Transform with gizmo',
    pivot: 'Move pivot or build',
    moveY: 'Move up or down',
    nudge: 'Nudge selection',
    'rotate-selection': 'Rotate selection',
    resize: 'Resize block',
    move: 'Move block',
    material: 'Change material',
    pos: 'Change position',
    moveGroup: 'Move group'
  };
  return labels[key] || 'Place or change a block';
}

// Populate both the desktop and mobile history lists. Clicking a row restores
// that point in the undo stack instead of pressing Ctrl+Z repeatedly.
function renderHistoryList() {
  const containers = [document.getElementById('historyList'), document.getElementById('mobHistoryList')];
  const shown = undoLabels.slice(-20);
  const startIndex = undoLabels.length - shown.length;
  containers.forEach(el => {
    if (!el) return;
    if (!shown.length) {
      el.innerHTML = '<div style="font-size:.65rem;color:var(--muted);padding:4px 2px;">No changes yet.</div>';
      return;
    }
    let html = '';
    shown.forEach((label, i) => {
      const idx = startIndex + i;
      html += '<button type="button" class="history-item" data-on="jumpToHistory" data-on-arg="' + idx + '" data-on-num data-on-plain title="Restore this step">'
        + '<span class="history-dot"></span><span>' + escapeHTML(label) + '</span></button>';
    });
    html += '<div class="history-item history-current"><span class="history-dot"></span><span>Current</span></div>';
    el.innerHTML = html;
  });
}

// Serialize current blocks. Native blocks store rebuild data; imported meshes
// (arbitrary geometry addBlock can't reconstruct) are kept alive by reference.
function captureState() {
  return {
    blocks: blocks.map(b => {
      historyEnsureId(b);
      if (b.userData.isImported) {
        return {
          imported: true,
          mesh: b,
          position: b.position.toArray(),
          quaternion: b.quaternion.toArray(),
          scale: b.scale.toArray(),
          visible: b.visible,
          ud: {
            blockName: b.userData.blockName || '',
            hidden: !!b.userData.hidden,
            locked: !!b.userData.locked,
            opacity: b.userData.opacity !== undefined ? b.userData.opacity : 1,
            blockId: b.userData.blockId || ''
          }
        };
      }
      return {
        x: b.position.x, y: b.position.y - (b.userData.h||1)/2, z: b.position.z,
        w: b.userData.w||1, h: b.userData.h||1, d: b.userData.d||1,
        colour: b.userData.colour, shape: b.userData.shape, rot: b.userData.rot||0,
        rotX: b.userData.rotX||0, rotZ: b.userData.rotZ||0,
        metalness: b.userData.metalness !== undefined ? b.userData.metalness : (b.material ? (b.material.metalness||0) : 0.1),
        roughness: b.userData.roughness !== undefined ? b.userData.roughness : (b.material ? (b.material.roughness ?? 0.55) : 0.55),
        opacity: b.userData.opacity !== undefined ? b.userData.opacity : 1,
        blockName: b.userData.blockName || '',
        robloxMat: b.userData.robloxMaterial || '',
        blockId: b.userData.blockId || '',
        mods: b.userData.mods ? JSON.parse(JSON.stringify(b.userData.mods)) : null,
        modOwner: b.userData.modOwner || '',
        modKind: b.userData.modKind || '',
        locked: !!b.userData.locked,
        hidden: !!b.userData.hidden
      };
    }),
    groups: JSON.parse(JSON.stringify(groups))
  };
}

// Record the pre-mutation state. `key` coalesces rapid repeats (e.g. slider
// drags) so an entire drag becomes a single undo step. Only the delta from the
// previous step is retained; see diffStates.
function pushHistory(key) {
  const now = Date.now();
  if (key && key === _lastHistoryKey && (now - _lastHistoryTime) < 900) {
    _lastHistoryTime = now;
    return;
  }
  _lastHistoryKey = key || null;
  _lastHistoryTime = now;
  historyAppend(captureState(), historyLabel(key));
  redoStack = [];
  renderHistoryList();
}

// Update a live block mesh from a history record in place. Reusing the mesh is
// what keeps a 1,000-block undo cheap: only the blocks that actually changed are
// touched, instead of rebuilding the whole scene.
function applyRecordToMesh(mesh, r) {
  const d = mesh.userData;
  d.w = r.w || 1; d.h = r.h || 1; d.d = r.d || 1;
  if (r.colour) d.colour = r.colour;
  if (r.shape) d.shape = r.shape;
  d.rot = r.rot || 0; d.rotX = r.rotX || 0; d.rotZ = r.rotZ || 0;
  d.metalness = r.metalness !== undefined ? r.metalness : 0.1;
  d.roughness = r.roughness !== undefined ? r.roughness : 0.55;
  d.opacity = r.opacity !== undefined ? r.opacity : 1;
  d.blockName = r.blockName || '';
  d.robloxMaterial = r.robloxMat || '';
  d.locked = !!r.locked;
  d.hidden = !!r.hidden;
  d.mods = r.mods ? JSON.parse(JSON.stringify(r.mods)) : null;
  d.modOwner = r.modOwner || '';
  d.modKind = r.modKind || '';
  d._modSig = '';
  if (r.blockId) d.blockId = r.blockId;
  mesh.position.set(r.x, r.y + d.h / 2, r.z);
  mesh.rotation.set(d.rotX * Math.PI / 180, d.rot * Math.PI / 180, d.rotZ * Math.PI / 180);
  mesh.geometry = getCachedGeometry(d.shape, d.w, d.h, d.d);
  mesh.material = getPooledMaterial(d.colour, d.metalness, d.roughness, d.opacity);
  mesh.visible = !d.hidden;
}

function restoreState(state) {
  _restoringHistory = true;
  deselectBlock();

  // Handle both old format (array) and new format ({blocks, groups})
  const records = Array.isArray(state) ? state : state.blocks;
  const savedGroups = Array.isArray(state) ? null : state.groups;

  // Separate imported vs native records
  const importedRecords = records.filter(r => r.imported);
  const nativeRecords = records.filter(r => !r.imported);
  const wantedIds = new Set(nativeRecords.map((r, i) => r.blockId || ('__i' + i)));
  const wantedImported = new Set(importedRecords.map(r => r.mesh).filter(Boolean));

  // Remove only native blocks that are absent from the target state.
  blocks.slice().forEach(b => {
    if (b.userData.isImported || wantedIds.has(b.userData.blockId)) return;
    if (b.parent && b.parent !== scene) b.parent.remove(b);
    scene.remove(b);
    blocks = blocks.filter(x => x !== b);
  });
  // Remove imported meshes that are absent from the target state.
  blocks.slice().forEach(b => {
    if (!b.userData.isImported || wantedImported.has(b)) return;
    if (b.parent && b.parent !== scene) b.parent.remove(b);
    scene.remove(b);
    blocks = blocks.filter(x => x !== b);
  });

  // Update existing meshes in place; create only blocks that are new.
  nativeRecords.forEach((r, i) => {
    const id = r.blockId || ('__i' + i);
    let mesh = blocks.find(b => !b.userData.isImported && b.userData.blockId === id);
    if (!mesh) {
      mesh = addBlock(r.x, r.y, r.z, r.w, r.h, r.d, r.colour, r.shape, r.rot, r.rotX, r.rotZ);
      if (mesh && r.blockId) mesh.userData.blockId = r.blockId;
    }
    if (mesh) applyRecordToMesh(mesh, r);
  });

  // Re-add imported meshes that were deleted since the snapshot, and restore
  // their transform (they are referenced, not rebuilt, so undo stays cheap).
  importedRecords.forEach(r => {
    const b = r.mesh;
    if (!b) return;
    if (b.parent && b.parent !== scene) b.parent.remove(b);
    if (!blocks.includes(b)) blocks.push(b);
    scene.add(b);
    if (Array.isArray(r.position)) b.position.fromArray(r.position);
    if (Array.isArray(r.quaternion)) b.quaternion.fromArray(r.quaternion);
    if (Array.isArray(r.scale)) b.scale.fromArray(r.scale);
    if (r.ud) Object.assign(b.userData, r.ud);
    b.visible = r.visible !== undefined ? r.visible : !b.userData.hidden;
    b.updateMatrixWorld(true);
  });

  // Restore the block order from the snapshot (used by the outliner and export).
  if (blocks.length === records.length) {
    const byId = new Map();
    blocks.forEach(b => byId.set(b.userData.blockId, b));
    const ordered = records.map((r, i) => byId.get(r.blockId || (r.ud && r.ud.blockId) || ('__i' + i))).filter(Boolean);
    if (ordered.length === records.length) blocks = ordered;
  }

  // Restore groups if available - rebuild true THREE.Group hierarchy
  // clear old groups
  groupObjects.forEach(gObj=>{ try{ const kids=[...gObj.children]; kids.forEach(m=>{ gObj.remove(m); scene.add(m); }); scene.remove(gObj);}catch(e){} });
  groupObjects = [];
  if (savedGroups) {
    // Clone so restoring a history step cannot mutate the stored snapshot.
    groups = JSON.parse(JSON.stringify(savedGroups));
    // rebuild THREE.Groups
    groups.forEach(g=>{
      const gObj = new THREE.Group();
      gObj.name = g.name;
      gObj.userData.isGroup = true;
      gObj.userData.blockIds = g.blockIds.slice();
      scene.add(gObj);
      g.blockIds.forEach(id=>{
        const m = blocks.find(b=>b.userData.blockId===id);
        if(m){ try{ scene.remove(m); }catch(e){} gObj.add(m); }
      });
      groupObjects.push(gObj);
    });
    renderGroupsList();
  } else {
    groups = [];
    renderGroupsList();
  }

  updateStats();
  _restoringHistory = false;
  syncModifiers();
  if (vertexEdit.active) finishVertexEdit();
  if (texturePaint.active) finishTexturePaint();
  requestRender();
}

function undo() {
  if (!undoLabels.length) { toast('Nothing to undo'); return; }
  redoStack.push(captureState());
  const label = undoLabels[undoLabels.length - 1];
  const state = historyState(undoLabels.length - 1);
  historyPop();
  restoreState(state);
  _lastHistoryKey = null;
  renderHistoryList();
  toast('↩ Undo' + (label ? ': ' + label : ''));
}

function redo() {
  if (redoStack.length === 0) { toast('Nothing to redo'); return; }
  const target = redoStack.pop();
  // Mirror the old snapshot stack: push the current state, then restore the
  // redo target. The pushed state becomes the next undo step.
  historyAppend(captureState(), 'Redo');
  restoreState(target);
  _lastHistoryKey = null;
  renderHistoryList();
  toast('↪ Redo');
}

function jumpToHistory(index) {
  if (!Number.isFinite(index) || index < 0 || index >= undoLabels.length) return;
  // Save the current state, then move every later state onto the redo stack so
  // undo/redo still step correctly from the restored point.
  redoStack.push(captureState());
  while (undoLabels.length - 1 > index) {
    redoStack.push(historyState(undoLabels.length - 1));
    historyPop();
  }
  const state = historyState(undoLabels.length - 1);
  historyPop();
  restoreState(state);
  _lastHistoryKey = null;
  renderHistoryList();
  toast('History: restored step ' + (index + 1));
}

// -------------------------------------------------------
// GIZMO & TRANSFORM CONTROLS
// -------------------------------------------------------
function setGizmoMode(mode) {
  if (!transformControls) return;
  gizmoMode = mode;
  transformControls.setMode(mode);
  updateGizmoUI();
  toast(`Gizmo: ${mode.toUpperCase()}`);
}

function updateGizmoUI() {
  document.querySelectorAll('.gizmo-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.mode === gizmoMode) btn.classList.add('active');
  });
}
let gizmoAxis = { x:true, y:true, z:true };
let gizmoSpace = 'local';
function toggleGizmoAxis(ax) {
  gizmoAxis[ax] = !gizmoAxis[ax];
  const btn = document.querySelector('.axis-btn[data-axis="'+ax+'"]');
  if (btn) {
    btn.classList.toggle('active', gizmoAxis[ax]);
    btn.style.opacity = gizmoAxis[ax] ? '1' : '0.35';
  }
  if (transformControls) {
    if (ax==='x') transformControls.showX = gizmoAxis.x;
    if (ax==='y') transformControls.showY = gizmoAxis.y;
    if (ax==='z') transformControls.showZ = gizmoAxis.z;
  }
  toast('Axis ' + ax.toUpperCase() + (gizmoAxis[ax] ? ' on' : ' off'));
}
function toggleGizmoSpace() {
  gizmoSpace = gizmoSpace === 'local' ? 'world' : 'local';
  if (transformControls) transformControls.setSpace(gizmoSpace);
  const btn = document.getElementById('gizmoSpaceBtn');
  if (btn) btn.textContent = gizmoSpace === 'local' ? 'Local' : 'World';
  toast('Space: ' + gizmoSpace);
}
function updatePosition(ax, val) {
  if (!selectedBlock) return;
  if (selectedBlock.userData.locked) { toast('Locked'); return; }
  pushHistory('pos');
  const v = parseFloat(val);
  if (isNaN(v)) return;
  if (ax==='x') selectedBlock.position.x = snap(v);
  if (ax==='y') selectedBlock.position.y = snap(v) + (selectedBlock.userData.h||1)/2;
  if (ax==='z') selectedBlock.position.z = snap(v);
  window.highlight.position.copy(selectedBlock.position);
  if (transformControls) transformControls.updateMatrixWorld();
  renderOutliner();
  requestRender(200);
}
function syncPositionInputs() {
  if (!selectedBlock) return;
  const elX=document.getElementById('propX'), elY=document.getElementById('propY'), elZ=document.getElementById('propZ');
  if (elX) elX.value = selectedBlock.position.x.toFixed(1);
  if (elY) elY.value = (selectedBlock.position.y - (selectedBlock.userData.h||1)/2).toFixed(1);
  if (elZ) elZ.value = selectedBlock.position.z.toFixed(1);
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (walkMode) return;

  window._ctrlHeld = e.ctrlKey || e.metaKey;
  const mod = e.ctrlKey || e.metaKey;

  // Space + drag is a camera pan, so keep Space from scrolling the page.
  if (e.code === 'Space' && !mod) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (!['input', 'textarea', 'select', 'button', 'a'].includes(tag) && !e.target.isContentEditable) {
      spaceHeld = true;
      e.preventDefault();
    }
    return;
  }

  // Escape closes an open modal, then clears the selection.
  if (e.key === 'Escape') {
    if (radialEl && radialEl.style.display !== 'none') { closeRadialMenu(); e.preventDefault(); return; }
    const open = document.querySelector('.modal-overlay.open');
    if (open) { closeModal(open.id); e.preventDefault(); return; }
    const help = document.getElementById('cameraHelp');
    if (help && help.classList.contains('show')) { toggleCameraHelp(false); e.preventDefault(); return; }
    if (selectedBlock || selectedBlocks.length) { deselectBlock(); toast('Selection cleared'); }
    e.preventDefault(); return;
  }

  // ? opens help
  if (e.key === '?') { openWelcome(); e.preventDefault(); return; }
  if (e.altKey && /^[1-9]$/.test(e.key)) { restoreCameraBookmark(+e.key - 1); e.preventDefault(); return; }
  if (e.key === 'p' || e.key === 'P') { toggleWalkMode(); e.preventDefault(); return; }

  // Undo / Redo
  if (mod && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) { undo(); e.preventDefault(); return; }
  if (mod && ((e.key === 'y' || e.key === 'Y') || ((e.key === 'z' || e.key === 'Z') && e.shiftKey))) { redo(); e.preventDefault(); return; }

  // Ctrl+A: Select all
  if (mod && (e.key === 'a' || e.key === 'A')) { selectAllBlocks(); e.preventDefault(); return; }

  // Ctrl+C: Copy
  if (mod && (e.key === 'c' || e.key === 'C') && selectedBlocks.length > 0) {
    clipboard = selectedBlocks.map(b => ({
      x: b.position.x, y: b.position.y - (b.userData.h||1)/2, z: b.position.z,
      w: b.userData.w, h: b.userData.h, d: b.userData.d,
      colour: b.userData.colour, shape: b.userData.shape,
      rot: b.userData.rot, rotX: b.userData.rotX, rotZ: b.userData.rotZ,
      metalness: b.material ? b.material.metalness : 0,
      roughness: b.material ? b.material.roughness : 0.55,
      opacity: b.userData.opacity !== undefined ? b.userData.opacity : 1,
      blockName: b.userData.blockName || '',
      robloxMat: b.userData.robloxMaterial || ''
    }));
    toast('Copied ' + clipboard.length + ' blocks');
    e.preventDefault(); return;
  }

  // Ctrl+V: Paste
  if (mod && (e.key === 'v' || e.key === 'V') && clipboard.length > 0) {
    pushHistory();
    deselectBlock();
    selectedBlocks = [];
    clipboard.forEach(b => {
      const m = addBlock(b.x + 2, b.y, b.z + 2, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
      if (m.material) {
        m.material.metalness = b.metalness || 0;
        m.material.roughness = b.roughness !== undefined ? b.roughness : 0.55;
      }
      if (b.opacity !== undefined && b.opacity < 1) {
        m.material.transparent = true;
        m.material.opacity = b.opacity;
        m.material.needsUpdate = true;
        m.userData.opacity = b.opacity;
      }
      if (b.blockName) m.userData.blockName = b.blockName;
      if (b.robloxMat) m.userData.robloxMaterial = b.robloxMat;
      selectedBlocks.push(m);
    });
    selectedBlock = selectedBlocks[0];
    updateMultiHighlights();
    toast('Pasted ' + clipboard.length + ' blocks');
    e.preventDefault(); return;
  }

  // Ctrl+D: Duplicate
  if (mod && (e.key === 'd' || e.key === 'D') && selectedBlocks.length > 0) {
    duplicateSelectedBlocks();
    e.preventDefault(); return;
  }

  // Ctrl+G: Group selected blocks
  if (mod && (e.key === 'g' || e.key === 'G') && selectedBlocks.length >= 2) {
    groupSelectedBlocks();
    e.preventDefault(); return;
  }

  // F: frame the selected block(s), or the whole build when nothing is selected
  if (e.key === 'f' || e.key === 'F') {
    if (!mod) { frameSelectionOrAll(); e.preventDefault(); return; }
  }

  // Arrow keys nudge the selection; Shift makes a larger step.
  if (!mod && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
    const sel = mobileSelection();
    if (!sel.length) return;
    const step = nudgeStep() * (e.shiftKey ? 5 : 1);
    if (e.key === 'ArrowLeft') nudgeSelection(-step, 0, 0);
    else if (e.key === 'ArrowRight') nudgeSelection(step, 0, 0);
    else if (e.key === 'ArrowUp') nudgeSelection(0, 0, -step);
    else nudgeSelection(0, 0, step);
    e.preventDefault(); return;
  }
  if (!mod && (e.key === 'PageUp' || e.key === 'PageDown')) {
    if (!mobileSelection().length) return;
    const step = nudgeStep() * (e.shiftKey ? 5 : 1);
    nudgeSelection(0, e.key === 'PageUp' ? step : -step, 0);
    e.preventDefault(); return;
  }

  // + / -: zoom in and out from the keyboard
  if (!mod && (e.key === '+' || e.key === '=')) { zoomIn(); e.preventDefault(); return; }
  if (!mod && (e.key === '-' || e.key === '_')) { zoomOut(); e.preventDefault(); return; }

  // Tab: Cycle tools
  if (e.key === 'Tab') {
    const tools = ['add','paint','move','resize','select','delete','measure','draw'];
    const idx = tools.indexOf(currentTool);
    setTool(tools[(idx + 1) % tools.length]);
    e.preventDefault(); return;
  }

  // 1/3/5/7: View presets, O: orthographic
  if (!mod) {
    if (e.key === '1') { setCameraView('front'); e.preventDefault(); return; }
    if (e.key === '3') { setCameraView('right'); e.preventDefault(); return; }
    if (e.key === '7') { setCameraView('top'); e.preventDefault(); return; }
    if (e.key === '5') { setCameraView('perspective'); e.preventDefault(); return; }
    if (e.key === 'o' || e.key === 'O') { toggleOrtho(); e.preventDefault(); return; }
  }

  // Delete / Backspace
  if (selectedBlocks.length > 0 && (e.key === 'x' || e.key === 'X' || e.key === 'Delete' || e.key === 'Backspace')) {
    if (selectedBlocks.length > 1) { deleteSelectedBlocks(); }
    else { pushHistory(); deleteBlock(selectedBlock); }
    e.preventDefault(); return;
  }

  // Gizmo modes (single selection only)
  if (!selectedBlock || mod) return;
  if (e.key === 'g' || e.key === 'G') { setGizmoMode('translate'); e.preventDefault(); }
  if (e.key === 'r' || e.key === 'R') { setGizmoMode('rotate'); e.preventDefault(); }
  if (e.key === 's' || e.key === 'S') { setGizmoMode('scale'); e.preventDefault(); }
});

document.addEventListener('keyup', (e) => {
  window._ctrlHeld = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') spaceHeld = false;
});
window.addEventListener('blur', () => { spaceHeld = false; });

// Hold Shift while dragging the gizmo to move, rotate or scale freely.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Shift' && !_shiftSnapBypass) {
    _shiftSnapBypass = true;
    updateGizmoSnaps();
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'Shift' && _shiftSnapBypass) {
    _shiftSnapBypass = false;
    updateGizmoSnaps();
  }
});

// Camera view presets
function toggleOrtho() {
  if (!perspCamera || !orthoCamera) return;
  orthoMode = !orthoMode;
  camera = orthoMode ? orthoCamera : perspCamera;
  if (camera.isPerspectiveCamera) {
    camera.aspect = viewAspect;
    camera.updateProjectionMatrix();
  }
  if (transformControls) transformControls.camera = camera;
  if (csm && 'camera' in csm) { try { csm.camera = camera; } catch (e) {} }
  updateCamera();
  const btn = document.getElementById('vpOrtho');
  if (btn) {
    btn.classList.toggle('active', orthoMode);
    btn.setAttribute('aria-pressed', orthoMode ? 'true' : 'false');
  }
  toast(orthoMode ? 'Orthographic view' : 'Perspective view');
  requestRender();
}

function setCameraView(view) {
  if (view === 'front')      { camTheta = 0;          camPhi = Math.PI / 2; }
  else if (view === 'back')  { camTheta = Math.PI;    camPhi = Math.PI / 2; }
  else if (view === 'right') { camTheta = -Math.PI/2; camPhi = Math.PI / 2; }
  else if (view === 'left')  { camTheta = Math.PI/2;  camPhi = Math.PI / 2; }
  else if (view === 'top')   { camTheta = 0;          camPhi = 0.1; }
  else if (view === 'bottom'){ camTheta = 0;          camPhi = Math.PI * 0.9; }
  else if (view === 'perspective') { camTheta = 0.6;  camPhi = 0.8; }
  updateCamera();
  toast('View: ' + view);
}

// -------------------------------------------------------
// WALK MODE (A2729)
// First-person scale check: WASD to move, drag to look, Space to jump, with
// gravity and AABB collision against visible blocks.
// -------------------------------------------------------
function walkDims() {
  return {
    radius: 0.35 / blockMetres,
    height: 1.7 / blockMetres,
    eye: 1.6 / blockMetres
  };
}

function buildWalkColliders() {
  walkBoxes = blocks.filter(b => !b.userData.hidden).map(b => new THREE.Box3().setFromObject(b));
}

function walkHits(px, py, pz) {
  const d = walkDims();
  const minX = px - d.radius, maxX = px + d.radius;
  const minY = py + 0.02, maxY = py + d.height;
  const minZ = pz - d.radius, maxZ = pz + d.radius;
  for (const b of walkBoxes) {
    if (maxX > b.min.x && minX < b.max.x && maxY > b.min.y && minY < b.max.y && maxZ > b.min.z && minZ < b.max.z) return b;
  }
  return null;
}

function updateWalkButton() {
  const btn = document.getElementById('walkToggleBtn');
  if (!btn) return;
  btn.setAttribute('aria-pressed', walkMode ? 'true' : 'false');
  btn.title = walkMode ? 'Exit walk mode (Esc)' : 'Walk around your build (P)';
}

function enterWalkMode() {
  if (walkMode) return;
  if (!blocks.some(b => !b.userData.hidden)) { toast('Build something first, then walk around it.'); return; }
  deselectBlock();
  if (camera.isOrthographicCamera && typeof toggleOrtho === 'function') toggleOrtho();
  buildWalkColliders();
  const box = buildWorldBox();
  const centre = box ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3();
  let sx = centre.x;
  let sz = (box ? box.max.z : 0) + Math.max(3, 2 / blockMetres);
  let tries = 0;
  while (walkHits(sx, 0, sz) && tries < 12) { sz += Math.max(2, 2 / blockMetres); tries++; }
  walkPlayer = { pos: new THREE.Vector3(sx, 0, sz), vel: new THREE.Vector3(), onGround: true };
  walkYaw = 0;      // face -Z, toward the build
  walkPitch = 0;
  walkLast = 0;
  walkKeys.clear();
  walkMode = true;
  document.body.classList.add('walk-mode');
  updateWalkButton();
  requestRender();
  toast('Walk mode: WASD to move, drag to look, Space to jump');
}

function exitWalkMode() {
  if (!walkMode) return;
  walkMode = false;
  walkPlayer = null;
  walkKeys.clear();
  walkLookDrag = null;
  document.body.classList.remove('walk-mode');
  updateWalkButton();
  updateCamera();
  requestRender();
  toast('Back to building');
}

function toggleWalkMode() {
  if (walkMode) exitWalkMode();
  else enterWalkMode();
}

function updateWalk(now) {
  if (!walkMode || !walkPlayer) return;
  if (!walkLast) walkLast = now;
  const dt = Math.min(0.05, (now - walkLast) / 1000 || 0.016);
  walkLast = now;
  const d = walkDims();
  const speed = ((walkKeys.has('ShiftLeft') || walkKeys.has('ShiftRight')) ? 7 : 4) / blockMetres;

  let mx = 0, mz = 0;
  if (walkKeys.has('KeyW') || walkKeys.has('ArrowUp')) mz += 1;
  if (walkKeys.has('KeyS') || walkKeys.has('ArrowDown')) mz -= 1;
  if (walkKeys.has('KeyA') || walkKeys.has('ArrowLeft')) mx -= 1;
  if (walkKeys.has('KeyD') || walkKeys.has('ArrowRight')) mx += 1;
  const sin = Math.sin(walkYaw), cos = Math.cos(walkYaw);
  const vx = (-sin * mz + cos * mx) * speed;
  const vz = (-cos * mz - sin * mx) * speed;

  const p = walkPlayer.pos;
  const stepUp = 1.1 / blockMetres;

  const prevX = p.x;
  p.x += vx * dt;
  if (walkHits(p.x, p.y, p.z)) {
    if (walkPlayer.onGround && !walkHits(p.x, p.y + stepUp, p.z)) p.y += stepUp;
    else p.x = prevX;
  }

  const prevZ = p.z;
  p.z += vz * dt;
  if (walkHits(p.x, p.y, p.z)) {
    if (walkPlayer.onGround && !walkHits(p.x, p.y + stepUp, p.z)) p.y += stepUp;
    else p.z = prevZ;
  }

  // Gravity and jump
  if (walkPlayer.onGround) {
    walkPlayer.vel.y = 0;
    if (walkKeys.has('Space') || walkKeys.has('jump')) {
      walkPlayer.vel.y = 5.4 / blockMetres;
      walkPlayer.onGround = false;
    }
  }
  walkPlayer.vel.y -= 9.8 / blockMetres * dt;
  p.y += walkPlayer.vel.y * dt;

  if (walkPlayer.vel.y > 0) {
    const ceiling = walkHits(p.x, p.y, p.z);
    if (ceiling) { p.y = ceiling.min.y - d.height; walkPlayer.vel.y = 0; }
  } else {
    const ground = walkHits(p.x, p.y - 0.08 / blockMetres, p.z);
    if (ground) { p.y = ground.max.y; walkPlayer.vel.y = 0; walkPlayer.onGround = true; }
    else if (p.y <= 0) { p.y = 0; walkPlayer.vel.y = 0; walkPlayer.onGround = true; }
    else { walkPlayer.onGround = false; }
  }

  camera.position.set(p.x, p.y + d.eye, p.z);
  camera.rotation.set(walkPitch, walkYaw, 0, 'YXZ');
}

function bindWalkControls() {
  document.querySelectorAll('[data-walk-key]').forEach(btn => {
    if (btn.dataset.walkBound) return;
    btn.dataset.walkBound = '1';
    const key = btn.getAttribute('data-walk-key');
    const down = e => { e.preventDefault(); walkKeys.add(key); requestRender(); };
    const up = e => { e.preventDefault(); walkKeys.delete(key); };
    btn.addEventListener('pointerdown', down, { passive: false });
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  });
}

document.addEventListener('keydown', (e) => {
  if (!walkMode) return;
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (e.code === 'Escape') { exitWalkMode(); e.preventDefault(); return; }
  if (['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight'].includes(e.code)) {
    walkKeys.add(e.code);
    e.preventDefault();
  }
});
document.addEventListener('keyup', (e) => {
  if (walkMode) walkKeys.delete(e.code);
});

// -------------------------------------------------------
// CAMERA BOOKMARKS (A2748)
// Save and restore viewing angles by click or Alt + number. Stored locally and
// carried with save slots.
// -------------------------------------------------------
const BOOKMARK_KEY = 'buildlab_camera_bookmarks';
let cameraBookmarks = [];

function defaultCameraBookmarks() {
  return [
    { name: 'Overview', theta: 0.7, phi: 0.75, dist: 18, target: [0, 1, 0] },
    { name: 'Front', theta: 0, phi: Math.PI / 2, dist: 18, target: [0, 1, 0] },
    { name: 'Top', theta: 0, phi: 0.1, dist: 18, target: [0, 1, 0] }
  ];
}

function loadCameraBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        cameraBookmarks = arr.filter(b => b && typeof b.name === 'string' && Number.isFinite(b.theta) && Number.isFinite(b.phi) && Number.isFinite(b.dist) && Array.isArray(b.target));
      }
    }
  } catch (e) {}
  if (!cameraBookmarks.length) cameraBookmarks = defaultCameraBookmarks();
  renderBookmarkList();
}

function saveCameraBookmarks() {
  try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(cameraBookmarks)); } catch (e) {}
}

function captureCameraBookmark() {
  return { theta: camTheta, phi: camPhi, dist: camDist, target: [camTarget.x, camTarget.y, camTarget.z] };
}

function saveCameraBookmark() {
  const desk = document.getElementById('bookmarkName');
  const mob = document.getElementById('mobBookmarkName');
  const typed = ((desk && desk.value.trim()) || (mob && mob.value.trim()) || '').slice(0, 24);
  const name = typed || ('View ' + (cameraBookmarks.length + 1));
  const b = captureCameraBookmark();
  b.name = name;
  cameraBookmarks.push(b);
  if (cameraBookmarks.length > 12) cameraBookmarks.shift();
  if (desk) desk.value = '';
  if (mob) mob.value = '';
  saveCameraBookmarks();
  renderBookmarkList();
  toast('Saved view: ' + name);
}

function restoreCameraBookmark(index) {
  const b = cameraBookmarks[index];
  if (!b) return;
  camTheta = b.theta;
  camPhi = b.phi;
  camDist = b.dist;
  if (Array.isArray(b.target)) camTarget.set(b.target[0], b.target[1], b.target[2]);
  updateCamera();
  toast('View: ' + b.name);
}

function deleteCameraBookmark(index) {
  if (index < 0 || index >= cameraBookmarks.length) return;
  const name = cameraBookmarks[index].name;
  cameraBookmarks.splice(index, 1);
  saveCameraBookmarks();
  renderBookmarkList();
  toast('Removed view: ' + name);
}

function renderBookmarkList() {
  const containers = [document.getElementById('bookmarkList'), document.getElementById('mobBookmarkList')];
  containers.forEach(el => {
    if (!el) return;
    if (!cameraBookmarks.length) {
      el.innerHTML = '<div style="font-size:.65rem;color:var(--muted);padding:4px 2px;">No saved views yet.</div>';
      return;
    }
    let html = '';
    cameraBookmarks.forEach((b, i) => {
      html += '<div class="bookmark-row">'
        + '<button type="button" class="history-item" data-on="restoreCameraBookmark" data-on-arg="' + i + '" data-on-num data-on-plain title="Restore ' + escapeHTML(b.name) + '">'
        + '<span class="history-dot"></span><span>' + escapeHTML(b.name) + '</span>'
        + (i < 9 ? '<span class="bookmark-key">Alt+' + (i + 1) + '</span>' : '')
        + '</button>'
        + '<button type="button" class="bookmark-del" data-on="deleteCameraBookmark" data-on-arg="' + i + '" data-on-num data-on-plain title="Remove this view" aria-label="Remove ' + escapeHTML(b.name) + '">&#x2715;</button>'
        + '</div>';
    });
    el.innerHTML = html;
  });
}

function frameSelectionOrAll() {
  const sel = mobileSelection();
  if (!sel.length) { frameAll(); return; }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  sel.forEach(mesh => box.expandByObject(mesh));
  if (box.isEmpty()) { frameAll(); return; }
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.length() / 2, 0.75);
  const isOrtho = !!camera.isOrthographicCamera;
  const vFov = (isOrtho ? 45 : camera.fov) * Math.PI / 180;
  const aspect = isOrtho ? viewAspect : (camera.aspect || 1);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const fitFov = Math.max(0.2, Math.min(vFov, hFov));
  camTarget.copy(center);
  camDist = clampCamDist((radius / Math.sin(fitFov / 2)) * 1.35);
  updateCamera();
  toast('Framed ' + (sel.length > 1 ? sel.length + ' parts' : 'selection'));
}

function frameAll(silent) {
  if (blocks.length === 0) { camTheta = 0.6; camPhi = 0.8; camDist = 18; camTarget.set(0,1,0); updateCamera(); return; }
  const box = new THREE.Box3();
  blocks.forEach(b => box.expandByObject(b));
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  // Fit the bounding sphere to whichever field of view is tighter. Portrait
  // phones have a narrow horizontal FOV, so width drives the distance there.
  const radius = Math.max(size.length() / 2, 0.75);
  const isOrtho = !!camera.isOrthographicCamera;
  const vFov = (isOrtho ? 45 : camera.fov) * Math.PI / 180;
  const aspect = isOrtho ? viewAspect : (camera.aspect || 1);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const fitFov = Math.max(0.2, Math.min(vFov, hFov));
  camTarget.copy(center);
  camDist = clampCamDist((radius / Math.sin(fitFov / 2)) * 1.35);
  // Always reset to a clear 3/4-view angle so the model is actually visible
  camTheta = 0.7;
  camPhi = 0.75;
  updateCamera();
  if (!silent) toast('Framed all blocks');
}

// -------------------------------------------------------
// ASSET LIBRARY (Model Organization)
// -------------------------------------------------------
function getAssetLibrary() {
  return JSON.parse(localStorage.getItem('assetLibrary') || '[]');
}

function saveAssetLibrary(assets) {
  localStorage.setItem('assetLibrary', JSON.stringify(assets));
  markAssetLibraryDirty();
}

// -------------------------------------------------------
// LAZY LIBRARY (A2746)
// Nothing in the template or asset library is read or painted during first
// paint. Asset rows render when the panel opens, and a template preview is
// drawn (and cached locally) the first time that template is hovered or
// focused. Templates themselves stay inline, so they work offline.
// -------------------------------------------------------
const TEMPLATE_EMOJI = {
  robot: '🤖', creature: '🐉', house: '🏠', car: '🚗', tower: '🏰', tree: '🌳',
  sword: '⚔️', chest: '📦', chair: '🪑', spaceship: '🚀', castle: '🏰',
  dinosaur: '🦕', rocket: '🛸', pizza: '🍕', pickaxe: '⛏️'
};
let _assetLibraryLoaded = false;
let _assetLibraryDirty = true;

function templatePreviewDataUrl(type) {
  const cacheKey = 'buildlab_template_previews_v1';
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(cacheKey) || '{}'); } catch (e) { cache = {}; }
  if (cache[type]) return cache[type];
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 100;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 160, 100);
  grad.addColorStop(0, '#23305a');
  grad.addColorStop(1, '#3a2240');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 160, 100);
  let seed = 0;
  for (let i = 0; i < type.length; i++) seed += type.charCodeAt(i);
  const colours = ['#e94560', '#00d4aa', '#f5a623', '#5bc0f8', '#c4b5fd'];
  for (let i = 0; i < 4; i++) {
    const x = 22 + ((seed >> i) & 1) * 40 + (i % 2) * 18;
    const y = 72 - Math.floor(i / 2) * 24;
    const s = 30;
    ctx.fillStyle = colours[(seed + i) % colours.length];
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(x, y, s, 6);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fillRect(x + s - 6, y, 6, s);
  }
  ctx.font = '30px serif';
  ctx.textAlign = 'center';
  ctx.fillText(TEMPLATE_EMOJI[type] || '🧱', 128, 34);
  const url = canvas.toDataURL('image/png');
  cache[type] = url;
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch (e) {}
  return url;
}

function ensureTemplatePreview(btn) {
  if (!btn || btn.querySelector('.tmpl-prev')) return null;
  const type = btn.getAttribute('data-on-arg') || '';
  const img = document.createElement('img');
  img.className = 'tmpl-prev';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = '';
  img.src = templatePreviewDataUrl(type);
  img.style.cssText = 'width:100%;height:34px;object-fit:cover;border-radius:5px;margin-bottom:3px;display:block;';
  const span = btn.querySelector('span');
  btn.insertBefore(img, span || btn.firstChild);
  window._templatePreviewsLoaded = true;
  return img;
}

function lazyRenderAssetLibrary(force) {
  const details = document.getElementById('assetLibraryDetails');
  if (!force && details && !details.open && !_assetLibraryLoaded) return false;
  if (!force && _assetLibraryLoaded && !_assetLibraryDirty) return true;
  _assetLibraryDirty = false;
  _assetLibraryLoaded = true;
  renderAssetLibrary();
  window._assetLibraryLoaded = true;
  return true;
}

function markAssetLibraryDirty() {
  _assetLibraryDirty = true;
  const details = document.getElementById('assetLibraryDetails');
  if (details && details.open) lazyRenderAssetLibrary(true);
}

function setupLazyLibrary() {
  const holder = document.getElementById('assetLibrary');
  if (holder && !_assetLibraryLoaded) {
    holder.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:10px;color:var(--muted);font-size:.7rem;">Open the library to load your saved parts.</div>';
  }
  const details = document.getElementById('assetLibraryDetails');
  if (details && !details.dataset.lazyBound) {
    details.dataset.lazyBound = '1';
    details.addEventListener('toggle', () => { if (details.open) lazyRenderAssetLibrary(); });
  }
  document.querySelectorAll('.tmpl-btn').forEach(btn => {
    if (btn.dataset.lazyBound) return;
    btn.dataset.lazyBound = '1';
    const load = () => ensureTemplatePreview(btn);
    btn.addEventListener('mouseenter', load, { once: true });
    btn.addEventListener('focus', load, { once: true });
    btn.addEventListener('touchstart', load, { once: true, passive: true });
  });
}

function lazyLibraryState() {
  return {
    assetLoaded: _assetLibraryLoaded,
    assetDirty: _assetLibraryDirty,
    templatePreviews: document.querySelectorAll('.tmpl-prev').length,
    cachedPreviews: !!(function () { try { return localStorage.getItem('buildlab_template_previews_v1'); } catch (e) { return null; } })()
  };
}

async function addToAssetLibrary() {
  if (blocks.length === 0) { toast('Nothing to save to library!'); return; }
  const assets = getAssetLibrary();
  const name = await JVDSDialog.prompt('Asset name:', buildName || 'Asset ' + (assets.length + 1), {title:'Save to asset library'});
  if (!name) return;

  const asset = {
    name,
    blocks: blocks.map(b => ({
      x: b.position.x,
      // Store the base (bottom) Y like the save slots do  addBlock() re-adds
      // h/2 on load, so storing centre-Y here made assets reload half a block high.
      y: b.position.y - (b.userData.h || 1) / 2,
      z: b.position.z,
      w: b.userData.w,
      h: b.userData.h,
      d: b.userData.d,
      colour: b.userData.colour,
      shape: b.userData.shape,
      rot: b.userData.rot,
      rotX: b.userData.rotX||0,
      rotZ: b.userData.rotZ||0,
      m: b.material ? (b.material.metalness||0) : 0,
      r: b.material ? (b.material.roughness ?? 0.55) : 0.55,
      o: b.userData.opacity !== undefined ? b.userData.opacity : 1
    })),
    timestamp: Date.now()
  };

  assets.push(asset);
  saveAssetLibrary(assets);
  toast('✨ Saved to asset library!');
}

function bLoadAsset(i,e){e.stopPropagation();loadAssetFromLibrary(i);}
function bInsertAsset(i,e){e.stopPropagation();insertAssetFromLibrary(i);}
function bTutPrev(){currentStep--;showTutorialStep();}
function bTutNext(){currentStep++;showTutorialStep();}
function bTutClose(){currentTutorial=null;document.getElementById('tutorialStep').style.display='none';}
function loadAssetFromLibrary(idx) {
  const assets = getAssetLibrary();
  const asset = assets[idx];
  if (!asset) return;

  pushHistory();
  clearAll(true);
  buildName = asset.name;
  asset.blocks.forEach(b => {
    const mesh = addBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
    if (mesh && mesh.material) {
      if (b.m !== undefined) mesh.material.metalness = b.m;
      if (b.r !== undefined) mesh.material.roughness = b.r;
      if (b.o !== undefined && b.o < 1) {
        mesh.material.transparent = true;
        mesh.material.opacity = b.o;
        mesh.material.needsUpdate = true;
        mesh.userData.opacity = b.o;
      }
    }
  });
  toast('Loaded: ' + asset.name);
}

async function deleteAssetFromLibrary(idx) {
  if (!(await JVDSDialog.confirm('Delete this asset from library?',{title:'Delete asset?',okLabel:'Delete',danger:true}))) return;
  const assets = getAssetLibrary();
  assets.splice(idx, 1);
  saveAssetLibrary(assets);
  toast('Asset deleted');
}

function renderAssetLibrary() {
  const assets = getAssetLibrary();
  const container = document.getElementById('assetLibrary');
  if (!container) return;

  container.innerHTML = '';
  assets.forEach((asset, i) => {
    const el = document.createElement('div');
    el.style.cssText = 'background:var(--panel3);border:1px solid var(--border);border-radius:6px;padding:6px;cursor:pointer;font-size:.65rem;transition:0.2s;';
    el.innerHTML = `<div style="font-weight:600;margin-bottom:2px;">${escapeHTML(asset.name)}</div><div style="color:var(--muted);font-size:.6rem;">${asset.blocks.length} blocks</div>
      <div style="margin-top:4px;display:flex;gap:3px;">
        <button data-on="bLoadAsset" data-on-args="${i}|event" style="font-size:.55rem;padding:2px 4px;background:rgba(0,212,170,.2);color:var(--accent3);border:1px solid rgba(0,212,170,.3);border-radius:3px;cursor:pointer;">Load</button>
        <button data-on="bInsertAsset" data-on-args="${i}|event" style="font-size:.55rem;padding:2px 4px;background:rgba(91,192,248,.2);color:#5bc0f8;border:1px solid rgba(91,192,248,.3);border-radius:3px;cursor:pointer;">Insert</button>
      </div>`;
    el.onmouseover = () => el.style.background = 'var(--accent-dk)';
    el.onmouseout = () => el.style.background = 'var(--panel3)';
    el.onclick = () => loadAssetFromLibrary(i);
    el.oncontextmenu = (e) => { e.preventDefault(); deleteAssetFromLibrary(i); };
    container.appendChild(el);
  });

  if (assets.length === 0) {
    container.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:10px;color:var(--muted);font-size:.7rem;">No assets saved yet</div>';
  }
}

async function clearAssetLibrary() {
  if (!(await JVDSDialog.confirm('Clear all assets from library? This cannot be undone.',{title:'Clear asset library?',okLabel:'Clear',danger:true}))) return;
  localStorage.setItem('assetLibrary', '[]');
  markAssetLibraryDirty();
  toast('Asset library cleared');
}

// -------------------------------------------------------
// GROUPING / HIERARCHY
// -------------------------------------------------------
let groups = []; // [{name: string, blockIds: [id, ...]}]
let groupObjects = []; // parallel THREE.Group instances for true hierarchy

async function groupSelectedBlocks() {
  if (selectedBlocks.length < 2) { toast('Select 2+ blocks to group'); return; }
  pushHistory();
  const name = await JVDSDialog.prompt('Group name:', 'Group ' + (groups.length + 1), {title:'Name this group'});
  if (!name) return;
  const blockIds = selectedBlocks.map(b => b.userData.blockId).filter(Boolean);
  // A block can only live in one group. Remove it from any old group first so
  // RBXM and the outliner do not list the same part twice.
  const moving = new Set(blockIds);
  for (let i = groups.length - 1; i >= 0; i--) {
    const old = groups[i];
    old.blockIds = old.blockIds.filter(id => !moving.has(id));
    if (!old.blockIds.length) {
      const oldObj = groupObjects[i];
      if (oldObj) {
        [...oldObj.children].forEach(child => { oldObj.remove(child); scene.add(child); });
        scene.remove(oldObj);
      }
      groups.splice(i, 1);
      groupObjects.splice(i, 1);
    }
  }
  groups.push({ name, blockIds });
  // true THREE.Group - attach meshes so group transform moves children
  try {
    const gObj = new THREE.Group();
    gObj.name = name;
    gObj.userData.isGroup = true;
    gObj.userData.blockIds = blockIds.slice();
    // add to scene, then move meshes into group preserving world position
    scene.add(gObj);
    selectedBlocks.forEach(m=>{
      // keep world position: group is at 0,0,0 so local = world
      scene.remove(m);
      gObj.add(m);
    });
    groupObjects.push(gObj);
  } catch(e) { console.warn('Group attach failed', e); }
  renderGroupsList();
  renderOutliner();
  toast('Grouped ' + blockIds.length + ' blocks as "' + name + '"');
}

function ungroupBlock(mesh) {
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    const idx = g.blockIds.indexOf(mesh.userData.blockId);
    if (idx >= 0) {
      g.blockIds.splice(idx, 1);
      if (g.blockIds.length === 0) groups.splice(i, 1);
      renderGroupsList();
      toast('Removed from group "' + g.name + '"');
      return;
    }
  }
}

function ungroupAll() {
  if (groups.length === 0) { toast('No groups to ungroup'); return; }
  pushHistory();
  // detach children back to scene
  groupObjects.forEach(gObj=>{
    const children = [...gObj.children];
    children.forEach(m=>{ gObj.remove(m); scene.add(m); });
    scene.remove(gObj);
  });
  groups = [];
  groupObjects = [];
  renderGroupsList();
  renderOutliner();
  requestRender();
  toast('All groups dissolved');
}

function moveGroup(groupIdx, dx, dy, dz) {
  const g = groups[groupIdx];
  if (!g) return;
  const gObj = groupObjects[groupIdx];
  pushHistory('moveGroup');
  if (gObj) {
    gObj.position.x += dx;
    gObj.position.y += dy;
    gObj.position.z += dz;
  } else {
    g.blockIds.forEach(id => {
      const mesh = blocks.find(b => b.userData.blockId === id);
      if (mesh) {
        mesh.position.x += dx;
        mesh.position.y += dy;
        mesh.position.z += dz;
      }
    });
  }
  requestRender();
}

function renderGroupsList() {
  const el = document.getElementById('groupsList');
  if (!el) return;
  if (groups.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:8px;color:var(--muted);font-size:.7rem;">No groups. Select blocks, then click Group.</div>';
    return;
  }
  el.innerHTML = '';
  groups.forEach((g, i) => {
    // Resolve blockIds to current blocks (handles deletions gracefully)
    g.blockIds = g.blockIds.filter(id => blocks.some(b => b.userData.blockId === id));
    if (g.blockIds.length === 0) return; // skip empty groups
    const div = document.createElement('div');
    div.style.cssText = 'display:flex;align-items:center;gap:4px;margin-bottom:4px;';
    div.innerHTML = `<span style="flex:1;font-size:.7rem;color:var(--text);cursor:pointer;" data-on="highlightGroup" data-on-args="${i}">${g.name} (${g.blockIds.length})</span>
      <button data-on="moveGroup" data-on-args="${i}|0|1|0" style="font-size:.6rem;padding:2px 4px;background:rgba(255,255,255,.08);border:1px solid var(--border);border-radius:3px;color:var(--text);cursor:pointer;">&#x25B2;</button>
      <button data-on="moveGroup" data-on-args="${i}|0|-1|0" style="font-size:.6rem;padding:2px 4px;background:rgba(255,255,255,.08);border:1px solid var(--border);border-radius:3px;color:var(--text);cursor:pointer;">&#x25BC;</button>`;
    el.appendChild(div);
  });
}

function highlightGroup(idx) {
  const g = groups[idx];
  if (!g) return;
  deselectBlock();
  selectedBlocks = g.blockIds.map(id => blocks.find(b => b.userData.blockId === id)).filter(Boolean);
  selectedBlock = selectedBlocks[0] || null;
  updateMultiHighlights();
  if (selectedBlock) selectBlock(selectedBlock);
  toast('Group "' + g.name + '" selected');
}

// -------------------------------------------------------
// OUTLINER - Scene Hierarchy v2
// -------------------------------------------------------
let _outlinerTimer = null;
function scheduleOutlinerRender() {
  if (_outlinerTimer) return;
  _outlinerTimer = setTimeout(() => {
    _outlinerTimer = null;
    try { renderOutliner(); } catch (e) {}
  }, 16);
}

function renderOutliner() {
  const list = document.getElementById('outlinerList');
  const gList = document.getElementById('outlinerGroups');
  const empty = document.getElementById('outlinerEmpty');
  const count = document.getElementById('outlinerCount');
  const searchEl = document.getElementById('outlinerSearch');
  if (!list) return;
  bindOutlinerEvents();
  const shapeIcon = { box:'🟦', cylinder:'🛢️', sphere:'🔵', cone:'🔶', pyramid:'🔺', wedge:'📐', flat:'◻️' };
  const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
  if (count) count.textContent = blocks.length + (blocks.length===1 ? ' block' : ' blocks');
  // groups header
  if (gList) {
    gList.innerHTML = '';
    if (groups.length) {
      groups.forEach((g, i) => {
        g.blockIds = g.blockIds.filter(id => blocks.some(b => b.userData.blockId === id));
        if (!g.blockIds.length) return;
        const div = document.createElement('div');
        div.style.cssText = 'display:flex;align-items:center;gap:4px;padding:4px 6px;border-radius:8px;background:rgba(124,58,237,.12);border:1px solid rgba(124,58,237,.25);';
        const isGroupSel = g.blockIds.every(id => selectedBlocks.some(b=>b.userData.blockId===id));
        div.innerHTML = `<span style="flex:1;font-size:.66rem;font-weight:700;color:#c4b5fd;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-on="highlightGroup" data-on-args="${i}" title="Select group">📁 ${escapeHTML(g.name)} (${g.blockIds.length})</span>
          <button data-on="toggleGroupVisibility" data-on-args="${i}" title="Hide/Show group" style="padding:2px 5px;border-radius:5px;border:1px solid var(--border);background:rgba(255,255,255,.06);font-size:.62rem;cursor:pointer;">👁️</button>
          <button data-on="duplicateGroup" data-on-args="${i}" title="Duplicate group" style="padding:2px 5px;border-radius:5px;border:1px solid var(--border);background:rgba(255,255,255,.06);font-size:.62rem;cursor:pointer;">⎘</button>
          <button data-on="deleteGroup" data-on-args="${i}" title="Delete group" style="padding:2px 5px;border-radius:5px;border:1px solid rgba(233,69,96,.25);background:rgba(233,69,96,.08);font-size:.62rem;cursor:pointer;">🗑️</button>`;
        if (isGroupSel) div.style.borderColor = 'rgba(0,212,170,.4)';
        gList.appendChild(div);
      });
    }
  }
  if (!blocks.length) {
    list.innerHTML = '';
    if (empty) { empty.textContent = 'No blocks yet. Click the grid to add one. Lumo says start small, then build outward.'; empty.style.display = ''; }
    return;
  }
  // filter
  let filtered = [...blocks].filter(b => !b.userData.modOwner).reverse();
  if (q) {
    filtered = filtered.filter(m=>{
      const d=m.userData;
      const hay = ((d.blockName||'') + ' ' + (d.shape||'') + ' ' + (d.colour||'') + ' ' + d.w+'x'+d.h+'x'+d.d).toLowerCase();
      return hay.includes(q);
    });
  }
  if (!filtered.length) {
    list.innerHTML = '';
    if (empty) { empty.textContent = q ? 'No match for "'+escapeHTML(q)+'"' : 'No blocks'; empty.style.display=''; }
    return;
  }
  if (empty) empty.style.display = 'none';
  list.innerHTML = '';
  filtered.forEach((mesh) => {
    const d = mesh.userData;
    const id = d.blockId;
    const isSel = (selectedBlock && selectedBlock.userData.blockId === id) || selectedBlocks.some(b=>b.userData.blockId===id);
    const name = d.blockName ? d.blockName : (d.shape || 'box') + ' · ' + d.colour;
    const vis = d.hidden ? '0.32' : '1';
    const locked = !!d.locked;
    const row = document.createElement('div');
    row.draggable = true;
    row.dataset.blockId = id;
    row.style.cssText = 'display:flex;align-items:center;gap:3px;padding:4px 5px;border-radius:8px;cursor:pointer;border:1px solid ' + (isSel ? 'rgba(0,212,170,.38)' : 'transparent') + ';background:' + (isSel ? 'rgba(0,212,170,.10)' : 'rgba(255,255,255,.03)') + ';opacity:' + vis + ';transition:background .12s;';
    row.title = (d.blockName ? d.blockName + ' , ' : '') + d.shape + ' ' + d.w+'×'+d.h+'×'+d.d + ' @ ' + mesh.position.x.toFixed(1)+','+(mesh.position.y-(d.h||1)/2).toFixed(1)+','+mesh.position.z.toFixed(1);
    const swatch = `<span style="width:10px;height:10px;border-radius:3px;flex-shrink:0;background:${escapeHTML(d.colour)};border:1px solid rgba(255,255,255,.18);display:inline-block;"></span>`;
    const icon = `<span style="font-size:.7rem;">${shapeIcon[d.shape]||'🟦'}</span>`;
    const label = `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.66rem;color:var(--text);">${escapeHTML(name)}${locked ? ' 🔒' : ''}</span>`;
    const visBtn = `<button data-on="toggleBlockVisibility" data-on-args="s:${encodeURIComponent(id)}" title="${d.hidden ? 'Show' : 'Hide'}" style="padding:2px 5px;border-radius:5px;border:1px solid var(--border);background:rgba(255,255,255,.06);font-size:.62rem;cursor:pointer;flex-shrink:0;">${d.hidden ? '🚫' : '👁️'}</button>`;
    const lockBtn = `<button data-on="toggleBlockLock" data-on-args="s:${encodeURIComponent(id)}" title="${locked ? 'Unlock' : 'Lock'}" style="padding:2px 5px;border-radius:5px;border:1px solid ${locked ? 'rgba(245,166,35,.4)' : 'var(--border)'};background:${locked ? 'rgba(245,166,35,.12)' : 'rgba(255,255,255,.06)'};font-size:.62rem;cursor:pointer;flex-shrink:0;">${locked ? '🔒' : '🔓'}</button>`;
    const dupBtn = `<button data-on="duplicateSingleBlock" data-on-args="s:${encodeURIComponent(id)}" title="Duplicate" style="padding:2px 5px;border-radius:5px;border:1px solid var(--border);background:rgba(255,255,255,.06);font-size:.62rem;cursor:pointer;flex-shrink:0;">⎘</button>`;
    row.innerHTML = swatch + icon + label + visBtn + lockBtn + dupBtn;
    list.appendChild(row);
  });
}

// One delegated listener set for every outliner row. Rendering thousands of
// rows no longer creates thousands of separate click and drag handler closures.
function bindOutlinerEvents() {
  const list = document.getElementById('outlinerList');
  if (!list || list.dataset.delegated === '1') return;
  list.dataset.delegated = '1';
  const rowOf = target => (target && target.closest ? target.closest('#outlinerList [data-block-id]') : null);
  const meshOf = row => blocks.find(b => b.userData.blockId === row.dataset.blockId);
  list.addEventListener('click', e => {
    const row = rowOf(e.target);
    if (!row || (e.target.closest && e.target.closest('button'))) return;
    const mesh = meshOf(row);
    if (!mesh) return;
    if (mesh.userData.locked && !window._ctrlHeld) { toast('Locked - Ctrl+click to override'); return; }
    if (window._ctrlHeld) toggleMultiSelect(mesh);
    else { selectedBlocks = [mesh]; selectBlock(mesh); updateMultiHighlights(); }
    renderOutliner();
  });
  list.addEventListener('dblclick', async e => {
    const row = rowOf(e.target);
    if (!row || (e.target.closest && e.target.closest('button'))) return;
    const mesh = meshOf(row);
    if (!mesh) return;
    const nv = await JVDSDialog.prompt('Rename block:', mesh.userData.blockName || '', {title:'Rename block'});
    if (nv !== null) { mesh.userData.blockName = nv.slice(0, 32); updateBlockName(mesh.userData.blockName); selectBlock(mesh); renderOutliner(); }
  });
  list.addEventListener('dragstart', e => {
    const row = rowOf(e.target);
    if (!row) return;
    e.dataTransfer.setData('text/plain', row.dataset.blockId);
    row.style.opacity = '0.4';
  });
  list.addEventListener('dragend', e => {
    const row = rowOf(e.target);
    if (row) row.style.opacity = '';
  });
  list.addEventListener('dragover', e => {
    const row = rowOf(e.target);
    if (!row) return;
    e.preventDefault();
    row.style.outline = '1px dashed var(--accent3)';
  });
  list.addEventListener('dragleave', e => {
    const row = rowOf(e.target);
    if (row) row.style.outline = '';
  });
  list.addEventListener('drop', e => {
    const row = rowOf(e.target);
    if (!row) return;
    e.preventDefault();
    row.style.outline = '';
    const srcId = e.dataTransfer.getData('text/plain');
    const id = row.dataset.blockId;
    if (!srcId || srcId === id) return;
    const srcIdx = blocks.findIndex(b => b.userData.blockId === srcId);
    const dstIdx = blocks.findIndex(b => b.userData.blockId === id);
    if (srcIdx < 0 || dstIdx < 0) return;
    pushHistory();
    const [m] = blocks.splice(srcIdx, 1);
    const newDst = blocks.findIndex(b => b.userData.blockId === id);
    blocks.splice(newDst, 0, m);
    renderOutliner();
    toast('Reordered');
  });
}

function toggleBlockVisibility(blockId) {
  const mesh = blocks.find(b=>b.userData.blockId===blockId);
  if (!mesh) return;
  mesh.userData.hidden = !mesh.userData.hidden;
  mesh.visible = !mesh.userData.hidden;
  if (mesh.userData.hidden && selectedBlock === mesh) deselectBlock();
  updateStats();
  renderOutliner();
  requestRender(300);
  toast(mesh.userData.hidden ? 'Hidden' : 'Shown');
}
function toggleBlockLock(blockId) {
  const m = blocks.find(b=>b.userData.blockId===blockId);
  if (!m) return;
  m.userData.locked = !m.userData.locked;
  if (m.userData.locked && selectedBlock===m) { deselectBlock(); if (transformControls) transformControls.detach(); }
  renderOutliner();
  toast(m.userData.locked ? 'Locked' : 'Unlocked');
}
function duplicateSingleBlock(blockId) {
  const b = blocks.find(x=>x.userData.blockId===blockId);
  if (!b) return;
  pushHistory();
  const d=b.userData;
  const m=addBlock(b.position.x+1, b.position.y - d.h/2, b.position.z, d.w,d.h,d.d,d.colour,d.shape,d.rot,d.rotX,d.rotZ);
  if (m && b.material) { m.material.metalness=b.material.metalness; m.material.roughness=b.material.roughness; if(d.opacity<1){m.material.transparent=true; m.material.opacity=d.opacity; m.userData.opacity=d.opacity;}}
  if (d.blockName) m.userData.blockName = d.blockName + ' copy';
  selectedBlocks=[m]; selectBlock(m); updateMultiHighlights();
  toast('Duplicated');
}
function toggleGroupVisibility(idx){
  const g=groups[idx]; if(!g) return;
  const anyHidden = g.blockIds.some(id=>{const m=blocks.find(b=>b.userData.blockId===id); return m && m.visible;});
  g.blockIds.forEach(id=>{const m=blocks.find(b=>b.userData.blockId===id); if(m){m.visible=!anyHidden; m.userData.hidden=!m.visible;}});
  renderOutliner(); requestRender(300);
}
function duplicateGroup(idx){
  const g=groups[idx]; if(!g) return;
  pushHistory();
  const newIds=[];
  const newMeshes=[];
  g.blockIds.forEach(id=>{
    const b=blocks.find(x=>x.userData.blockId===id); if(!b) return;
    const d=b.userData;
    const m=addBlock(b.position.x+1, b.position.y - d.h/2 +1, b.position.z+1, d.w,d.h,d.d,d.colour,d.shape,d.rot,d.rotX,d.rotZ);
    if (m && b.material){ const mat=getPooledMaterial(d.colour, b.userData.metalness??b.material.metalness, b.userData.roughness??b.material.roughness, b.userData.opacity??1); m.material=mat; }
    newIds.push(m.userData.blockId);
    newMeshes.push(m);
  });
  groups.push({name: g.name+' copy', blockIds:newIds});
  // create THREE.Group for duplicated
  try{
    const gObj=new THREE.Group(); gObj.name=g.name+' copy'; gObj.userData.isGroup=true; gObj.userData.blockIds=newIds.slice();
    scene.add(gObj);
    newMeshes.forEach(m=>{ scene.remove(m); gObj.add(m); });
    groupObjects.push(gObj);
  }catch(e){}
  renderGroupsList(); renderOutliner();
}
async function deleteGroup(idx){
  if (!(await JVDSDialog.confirm('Delete group "'+groups[idx].name+'" blocks?',{title:'Delete group?',okLabel:'Delete',danger:true}))) return;
  pushHistory();
  const g=groups[idx];
  g.blockIds.slice().forEach(id=>{const m=blocks.find(b=>b.userData.blockId===id); if(m) deleteBlock(m);});
  // remove THREE.Group
  if (groupObjects[idx]) { try{ scene.remove(groupObjects[idx]); }catch(e){} groupObjects.splice(idx,1); }
  groups.splice(idx,1); renderGroupsList(); renderOutliner();
}
function isolateSelection(){
  if (!selectedBlock && !selectedBlocks.length) {
    // show all
    blocks.forEach(m=>{m.visible=true; m.userData.hidden=false;});
    renderOutliner(); requestRender(300); toast('All shown'); return;
  }
  const keep = new Set((selectedBlocks.length?selectedBlocks:[selectedBlock]).map(b=>b.userData.blockId));
  let hidden=0;
  blocks.forEach(m=>{
    const shouldShow = keep.has(m.userData.blockId);
    if(!shouldShow) hidden++;
    m.visible = shouldShow;
    m.userData.hidden = !shouldShow;
  });
  renderOutliner(); requestRender(300);
  toast(hidden? 'Isolated ('+hidden+' hidden). Click again to show all' : 'Isolated');
}

async function deleteSelectedOrAll() {
  if (selectedBlocks.length) { deleteSelectedBlocks(); return; }
  if (selectedBlock) { pushHistory(); deleteBlock(selectedBlock); renderOutliner(); return; }
  if (blocks.length && await JVDSDialog.confirm('Delete all ' + blocks.length + ' blocks?',{title:'Delete all blocks?',okLabel:'Delete',danger:true})) { pushHistory(); clearAll(true); }
}

function focusOutlinerSelection() {
  if (!selectedBlock && !selectedBlocks.length) { frameAll(); return; }
  const t = selectedBlock || selectedBlocks[0];
  if (!t) return;
  camTarget.copy(t.position);
  camTarget.y = t.position.y;
  updateCamera();
  toast('Focused');
}
function buildProjectData() {
  return {
    v: 3,
    name: buildName,
    created: new Date().toISOString(),
    blocks: encodeBuildData(),
    groups: groups.map(group => group.name),
    imports: serializeImportedParts(),
    origin: exportOriginBase,
    thumb: null
  };
}
function saveProjectFile() {
  if (!blocks.length) { toast('Nothing to save'); return; }
  const payload = buildProjectData();
  // try thumbnail via canvas
  try {
    requestRender(100); renderer.render(scene,camera);
    payload.thumb = renderer.domElement.toDataURL('image/png').slice(0, 40000); // truncated
  } catch(e) {}
  const blob = new Blob([JSON.stringify(payload,null,2)], {type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download=(buildName||'buildlab').replace(/\s+/g,'_') + '.buildlab.json';
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  toast('💾 Project saved');
}
function loadProjectFile(){ document.getElementById('projectFileInput').click(); }
function handleProjectFile(input){
  const f=input.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload = e=>{
    try {
      const data=JSON.parse(e.target.result);
      const arr = Array.isArray(data.blocks) ? data.blocks : (Array.isArray(data.b) ? data.b : null);
      if (!arr) throw new Error('no blocks');
      pushHistory();
      clearAll(true);
      buildName = data.name || data.n || 'Loaded Build';
      document.getElementById('buildNameInput').value = buildName;
      const decoded = decodeBuildData(arr.map(b=>({ ...b, c: (b.c||'e94560').replace('#',''), s: b.s||'b' })));
      // decode handles shape codes; if already colour hex, pass through
      const src = data.blocks || data.b;
      // if v2 with full blocks, use as is
      if (data.v===2 && Array.isArray(data.blocks)) {
        decodeBuildData(data.blocks).forEach(b=>{
          const m=addBlock(b.x,b.y,b.z,b.w,b.h,b.d,b.colour,b.shape,b.rot,b.rotX,b.rotZ);
          if(m && m.material){ m.material.metalness=b.metalness||0; m.material.roughness=b.roughness??0.55; }
        });
      } else {
        decoded.forEach(b=>{
          const m=addBlock(b.x,b.y,b.z,b.w,b.h,b.d,b.colour,b.shape,b.rot,b.rotX,b.rotZ);
          if(m && m.material){ m.material.metalness=b.metalness||0; m.material.roughness=b.roughness??0.55; }
        });
      }
      // Ground after the blocks exist, so the newest save sits on the floor too.
      groundAllBlocks();
      if (Array.isArray(data.groups)) { groups = data.groups; renderGroupsList(); }
      input.value='';
      toast('📂 Loaded ' + (arr.length) + ' blocks');
    } catch(err){ toast('Failed to load: ' + err.message); }
  };
  r.readAsText(f);
}

// v3 project loader: blocks, groups, imported geometry and export origin.
function loadProjectData(data) {
  const arr = Array.isArray(data.blocks) ? data.blocks : (Array.isArray(data.b) ? data.b : []);
  const imports = Array.isArray(data.imports) ? data.imports : (Array.isArray(data.im) ? data.im : []);
  if (!arr.length && !imports.length) throw new Error('no blocks');
  pushHistory();
  clearAll(true);
  _restoringHistory = true;
  buildName = data.name || data.n || 'Loaded Build';
  document.getElementById('buildNameInput').value = buildName;
  if (typeof data.origin === 'boolean') {
    exportOriginBase = data.origin;
    syncOriginToggles();
  }
  const decoded = decodeBuildData(arr);
  const loaded = [];
  decoded.forEach(b => {
    const m = addBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
    loaded.push(m || null);
    if (m) {
      if (b.name) m.userData.blockName = b.name;
      if (b.hidden) { m.visible = false; m.userData.hidden = true; }
      if (m.material) {
        m.material.metalness = b.metalness || 0;
        m.material.roughness = b.roughness !== undefined ? b.roughness : 0.55;
        if (b.opacity !== undefined && b.opacity < 1) {
          m.material.transparent = true;
          m.material.opacity = b.opacity;
          m.material.needsUpdate = true;
          m.userData.opacity = b.opacity;
        }
      }
    }
  });
  const groupNames = Array.isArray(data.groups)
    ? data.groups.map(g => (typeof g === 'string' ? g : (g && g.name) || ''))
    : [];
  rebuildGroups(groupNames, decoded.map((b, i) => ({mesh: loaded[i], gi: b.gi})));
  const imported = loadImportedParts(imports);
  wireDecodedModifiers(decoded, loaded);
  _restoringHistory = false;
  syncModifiers();
  updateStats();
  toast('Loaded ' + (arr.length + imported) + ' parts');
  return arr.length + imported;
}
function handleProjectFileV3(input) {
  const f = input.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      loadProjectData(JSON.parse(e.target.result));
      input.value = '';
    } catch (err) { toast('Failed to load: ' + err.message); }
  };
  reader.readAsText(f);
}

// -------------------------------------------------------
// MIRROR / SYMMETRY
// -------------------------------------------------------
let mirrorAxis = 'x'; // 'x', 'y', or 'z'

function setMirrorAxis(axis) {
  mirrorAxis = axis;
  document.querySelectorAll('.mirror-axis-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector('.mirror-axis-btn[data-axis="'+axis+'"]');
  if (btn) btn.classList.add('active');
  const live = document.getElementById('mirrorLive');
  const hasLive = modifierSelection().some(m => m.userData.mods && m.userData.mods.mirror && m.userData.mods.mirror.on);
  if ((live && live.checked) || hasLive) applyModifierToSelection('mirror', true);
  toast('Mirror axis: ' + axis.toUpperCase());
}

function mirrorSelected() {
  if (selectedBlocks.length === 0) { toast('Select blocks to mirror'); return; }
  pushHistory();
  const newBlocks = [];
  selectedBlocks.forEach(b => {
    const d = b.userData;
    let mx = b.position.x, my = b.position.y, mz = b.position.z;
    if (mirrorAxis === 'x') mx = -mx;
    else if (mirrorAxis === 'y') my = -my + d.h;
    else if (mirrorAxis === 'z') mz = -mz;
    let mrot = d.rot || 0, mrotX = d.rotX || 0, mrotZ = d.rotZ || 0;
    if (mirrorAxis === 'x') { mrot = -mrot; mrotZ = -mrotZ; }
    else if (mirrorAxis === 'z') { mrot = -mrot; mrotX = -mrotX; }
    else if (mirrorAxis === 'y') { mrotX = -mrotX; mrotZ = -mrotZ; }
    const m = addBlock(mx, my - d.h/2, mz, d.w, d.h, d.d, d.colour, d.shape, ((mrot % 360) + 360) % 360, ((mrotX % 360) + 360) % 360, ((mrotZ % 360) + 360) % 360);
    if (m && m.material && b.material) {
      m.material.metalness = b.material.metalness;
      m.material.roughness = b.material.roughness;
      if (b.userData.opacity !== undefined && b.userData.opacity < 1) {
        m.material.transparent = true;
        m.material.opacity = b.userData.opacity;
        m.material.needsUpdate = true;
        m.userData.opacity = b.userData.opacity;
      }
    }
    newBlocks.push(m);
  });
  selectedBlocks = newBlocks;
  updateMultiHighlights();
  toast('Mirrored ' + newBlocks.length + ' blocks across ' + mirrorAxis.toUpperCase() + ' axis');
}

// -------------------------------------------------------
// ARRAY / REPEAT
// -------------------------------------------------------
let arrayAxis = 'x';

function setArrayAxis(axis) {
  arrayAxis = axis;
  document.querySelectorAll('.array-axis-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector('.array-axis-btn[data-axis="' + axis + '"]');
  if (btn) btn.classList.add('active');
  const live = document.getElementById('arrayLive');
  const hasLive = modifierSelection().some(m => m.userData.mods && m.userData.mods.array && m.userData.mods.array.on);
  if ((live && live.checked) || hasLive) applyModifierToSelection('array', true);
  else updateArrayPreview();
  toast('Array axis: ' + axis.toUpperCase());
}

function cloneBlockAtWorld(mesh, position) {
  const d = mesh.userData;
  if (d.isImported) return null;
  mesh.updateWorldMatrix(true, false);
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  mesh.matrixWorld.decompose(p, q, s);
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  const deg = v => { let x = v * 180 / Math.PI; x = ((x % 360) + 360) % 360; return +x.toFixed(2); };
  const w = (d.w || 1) * Math.abs(s.x);
  const h = (d.h || 1) * Math.abs(s.y);
  const depth = (d.d || 1) * Math.abs(s.z);
  const m = addBlock(position.x, position.y - h / 2, position.z, w, h, depth, d.colour, d.shape, deg(e.y), deg(e.x), deg(e.z));
  if (m) {
    if (mesh.material) {
      m.material.metalness = mesh.material.metalness || 0;
      m.material.roughness = mesh.material.roughness !== undefined ? mesh.material.roughness : 0.55;
      if (mesh.userData.opacity !== undefined && mesh.userData.opacity < 1) {
        m.material.transparent = true;
        m.material.opacity = mesh.userData.opacity;
        m.material.needsUpdate = true;
        m.userData.opacity = mesh.userData.opacity;
      }
    }
    if (d.blockName) m.userData.blockName = d.blockName;
  }
  return m;
}

// Lightweight wireframe ghosts show what the array will add before a learner
// commits. Thousands of real blocks are only created when they press Apply.
let arrayPreviewGroup = null;
let arrayPreviewMat = null;

function clearArrayPreview() {
  if (!arrayPreviewGroup) return;
  arrayPreviewGroup.children.slice().forEach(child => {
    if (child.geometry) child.geometry.dispose();
  });
  arrayPreviewGroup.clear();
  if (arrayPreviewMat) { arrayPreviewMat.dispose(); arrayPreviewMat = null; }
  arrayPreviewGroup.visible = false;
  requestRender();
}

function arrayParams() {
  const countEl = document.getElementById('arrayCount');
  const stepEl = document.getElementById('arrayStep');
  return {
    sel: selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : []),
    count: Math.max(1, Math.min(20, parseInt(countEl ? countEl.value : '3', 10) || 3)),
    step: Math.max(0.1, parseFloat(stepEl ? stepEl.value : '1') || 1)
  };
}

function updateArrayPreview() {
  const live = document.getElementById('arrayLive');
  const hasLive = modifierSelection().some(m => m.userData.mods && m.userData.mods.array && m.userData.mods.array.on);
  if ((live && live.checked) || hasLive) {
    clearArrayPreview();
    if (modifierSelection().length) applyModifierToSelection('array', true);
    return;
  }
  const { sel, count, step } = arrayParams();
  if (!sel.length || sel.length > 60) { clearArrayPreview(); return; }
  if (!arrayPreviewGroup) {
    arrayPreviewGroup = new THREE.Group();
    arrayPreviewGroup.name = 'arrayPreview';
    scene.add(arrayPreviewGroup);
  }
  arrayPreviewGroup.children.slice().forEach(child => { if (child.geometry) child.geometry.dispose(); });
  arrayPreviewGroup.clear();
  if (arrayPreviewMat) arrayPreviewMat.dispose();
  arrayPreviewMat = new THREE.MeshBasicMaterial({ color: 0x00d4aa, wireframe: true, transparent: true, opacity: 0.5, depthWrite: false });
  sel.forEach(mesh => {
    mesh.updateWorldMatrix(true, false);
    const base = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    const w = mesh.userData.w || 1, h = mesh.userData.h || 1, d = mesh.userData.d || 1;
    for (let i = 1; i <= count; i++) {
      const offset = new THREE.Vector3();
      if (arrayAxis === 'x') offset.x = step * i;
      else if (arrayAxis === 'y') offset.y = step * i;
      else offset.z = step * i;
      const ghost = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), arrayPreviewMat);
      ghost.position.copy(base).add(offset);
      ghost.castShadow = false;
      ghost.receiveShadow = false;
      arrayPreviewGroup.add(ghost);
    }
  });
  arrayPreviewGroup.visible = true;
  requestRender(400);
}

function arraySelected() {
  clearArrayPreview();
  const sel = selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : []);
  if (!sel.length) { toast('Select blocks first'); return; }
  const countEl = document.getElementById('arrayCount');
  const stepEl = document.getElementById('arrayStep');
  const count = Math.max(1, Math.min(20, parseInt(countEl ? countEl.value : '3', 10) || 3));
  const step = Math.max(0.1, parseFloat(stepEl ? stepEl.value : '1') || 1);
  pushHistory();
  const created = [];
  sel.slice().forEach(mesh => {
    mesh.updateWorldMatrix(true, false);
    const base = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    for (let i = 1; i <= count; i++) {
      const offset = new THREE.Vector3();
      if (arrayAxis === 'x') offset.x = step * i;
      else if (arrayAxis === 'y') offset.y = step * i;
      else offset.z = step * i;
      const copy = cloneBlockAtWorld(mesh, base.clone().add(offset));
      if (copy) {
        if (copy.userData.blockName) copy.userData.blockName = copy.userData.blockName + ' ' + i;
        created.push(copy);
      }
    }
  });
  if (!created.length) { toast('Array skipped imported parts'); return; }
  selectedBlocks = created;
  selectedBlock = created[0];
  selectBlock(selectedBlock);
  updateMultiHighlights();
  updateStats();
  toast('Created ' + created.length + ' array copies');
}

// -------------------------------------------------------
// LIVE MODIFIERS (A2735)
// Mirror and Array can stay attached to their source part. The generated
// blocks are normal parts (so export, walk mode and instancing already work),
// but they carry modOwner so the outliner can hide them and a source edit can
// rebuild them. Toggling the modifier off deletes only those generated parts.
// -------------------------------------------------------
let _syncingModifiers = false;
let _restoringHistory = false;

function modifierSources() {
  return blocks.filter(b => !b.userData.modOwner && !b.userData.isImported && b.userData.mods);
}

function modifierClonesOf(source) {
  if (!source || !source.userData.blockId) return [];
  return blocks.filter(b => b.userData.modOwner === source.userData.blockId);
}

function removeModifierClones(source) {
  modifierClonesOf(source).forEach(b => deleteBlock(b));
}

function modifierSignature(source) {
  const d = source.userData;
  return [source.position.x, source.position.y, source.position.z, d.w, d.h, d.d, d.rot, d.rotX, d.rotZ, JSON.stringify(d.mods || null)].join('|');
}

function tagModifierClone(mesh, source, kind, index) {
  if (!mesh) return null;
  mesh.userData.modOwner = source.userData.blockId;
  mesh.userData.modKind = kind;
  mesh.userData.modIndex = index;
  mesh.userData.mods = null;
  return mesh;
}

function copyModifierLook(from, to) {
  if (!from || !to) return;
  if (from.material && to.material) {
    to.material = getPooledMaterial(to.userData.colour,
      from.userData.metalness !== undefined ? from.userData.metalness : from.material.metalness,
      from.userData.roughness !== undefined ? from.userData.roughness : from.material.roughness,
      to.userData.opacity);
  }
  if (from.userData.opacity !== undefined && from.userData.opacity < 1) {
    to.material.transparent = true;
    to.material.opacity = from.userData.opacity;
    to.material.needsUpdate = true;
    to.userData.opacity = from.userData.opacity;
  }
  if (from.userData.blockName) to.userData.blockName = from.userData.blockName;
  if (from.userData.robloxMaterial) to.userData.robloxMaterial = from.userData.robloxMaterial;
}

function createMirrorClone(source, axis) {
  const d = source.userData;
  let mx = source.position.x, my = source.position.y, mz = source.position.z;
  if (axis === 'x') mx = -mx;
  else if (axis === 'y') my = -my + d.h;
  else if (axis === 'z') mz = -mz;
  let rot = d.rot || 0, rotX = d.rotX || 0, rotZ = d.rotZ || 0;
  if (axis === 'x') { rot = -rot; rotZ = -rotZ; }
  else if (axis === 'z') { rot = -rot; rotX = -rotX; }
  else if (axis === 'y') { rotX = -rotX; rotZ = -rotZ; }
  const m = addBlock(mx, my - d.h/2, mz, d.w, d.h, d.d, d.colour, d.shape,
    ((rot % 360) + 360) % 360, ((rotX % 360) + 360) % 360, ((rotZ % 360) + 360) % 360);
  copyModifierLook(source, m);
  return tagModifierClone(m, source, 'mirror', 0);
}

function createArrayClones(source, mod) {
  if (!mod) return [];
  source.updateWorldMatrix(true, false);
  const base = new THREE.Vector3().setFromMatrixPosition(source.matrixWorld);
  const count = Math.max(1, Math.min(20, parseInt(mod.count, 10) || 3));
  const step = Math.max(0.1, parseFloat(mod.step) || 1);
  const out = [];
  for (let i = 1; i <= count; i++) {
    const offset = new THREE.Vector3();
    if (mod.axis === 'y') offset.y = step * i;
    else if (mod.axis === 'z') offset.z = step * i;
    else offset.x = step * i;
    const copy = cloneBlockAtWorld(source, base.clone().add(offset));
    if (copy) {
      copyModifierLook(source, copy);
      if (source.userData.blockName) copy.userData.blockName = source.userData.blockName + ' ' + i;
      out.push(tagModifierClone(copy, source, 'array', i));
    }
  }
  return out;
}

function rebuildModifiers(source) {
  if (!source || source.userData.isImported) return;
  removeModifierClones(source);
  const mods = source.userData.mods;
  if (!mods) { source.userData._modSig = modifierSignature(source); return; }
  if (mods.mirror && mods.mirror.on) createMirrorClone(source, mods.mirror.axis || 'x');
  if (mods.array && mods.array.on) createArrayClones(source, mods.array);
  source.userData._modSig = modifierSignature(source);
}

function syncModifiers() {
  if (_syncingModifiers || _restoringHistory) return;
  _syncingModifiers = true;
  try {
    const sources = modifierSources();
    const ownerIds = new Set(sources.map(b => b.userData.blockId));
    blocks.slice().forEach(b => {
      if (b.userData.modOwner && !ownerIds.has(b.userData.modOwner)) deleteBlock(b);
    });
    let changed = false;
    sources.forEach(src => {
      const mods = src.userData.mods || {};
      const wants = !!((mods.mirror && mods.mirror.on) || (mods.array && mods.array.on));
      const clones = modifierClonesOf(src);
      const sig = modifierSignature(src);
      if (!wants) {
        if (clones.length) { removeModifierClones(src); changed = true; }
        src.userData._modSig = sig;
        return;
      }
      if (src.userData._modSig === sig && clones.length) return;
      rebuildModifiers(src);
      changed = true;
    });
    if (changed) { updateStats(); requestRender(); }
  } finally {
    _syncingModifiers = false;
  }
}

function liveArraySettings() {
  const countEl = document.getElementById('arrayCount');
  const stepEl = document.getElementById('arrayStep');
  return {
    count: Math.max(1, Math.min(20, parseInt(countEl ? countEl.value : '3', 10) || 3)),
    step: Math.max(0.1, parseFloat(stepEl ? stepEl.value : '1') || 1)
  };
}

function modifierSelection() {
  return (selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : []))
    .filter(m => m && !m.userData.isImported && !m.userData.modOwner);
}

function applyModifierToSelection(kind, on, record) {
  const sel = modifierSelection();
  if (!sel.length) { toast('Select blocks first'); return 0; }
  if (record !== false) pushHistory(kind === 'mirror' ? 'mirror-modifier' : 'array-modifier');
  const live = liveArraySettings();
  sel.forEach(src => {
    const mods = src.userData.mods || (src.userData.mods = {});
    if (kind === 'mirror') {
      mods.mirror = { on: !!on, axis: mirrorAxis };
    } else {
      mods.array = { on: !!on, axis: arrayAxis, count: live.count, step: live.step };
    }
    src.userData._modSig = '';
  });
  syncModifiers();
  return sel.length;
}

function setLiveMirror(on) {
  applyModifierToSelection('mirror', on);
  toast(on ? 'Live mirror on - change X/Y/Z any time' : 'Live mirror off');
}

function setLiveArray(on) {
  applyModifierToSelection('array', on);
  toast(on ? 'Live array on - change copies, step or axis any time' : 'Live array off');
}

function mobLiveMirror() {
  const sel = modifierSelection();
  if (!sel.length) { toast('Select blocks first'); return; }
  const on = !sel.every(s => s.userData.mods && s.userData.mods.mirror && s.userData.mods.mirror.on);
  applyModifierToSelection('mirror', on);
  const cb = document.getElementById('mirrorLive');
  if (cb) cb.checked = on;
}

function mobLiveArray() {
  const sel = modifierSelection();
  if (!sel.length) { toast('Select blocks first'); return; }
  const on = !sel.every(s => s.userData.mods && s.userData.mods.array && s.userData.mods.array.on);
  applyModifierToSelection('array', on);
  const cb = document.getElementById('arrayLive');
  if (cb) cb.checked = on;
}

// -------------------------------------------------------
// SCULPT / SMOOTH (A2733)
// Turn selected native blocks into one welded, subdivided and smoothed mesh.
// Undo restores the original blocks because they are removed through the normal
// history path.
// -------------------------------------------------------
function selectedNativeParts() {
  return (selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : []))
    .filter(m => m && !m.userData.isImported && !m.userData.modOwner);
}

function collectWorldTriangles(parts) {
  const positions = [], indices = [];
  parts.forEach(mesh => {
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    const p = geo.attributes.position;
    const offset = positions.length / 3;
    for (let i = 0; i < p.count; i++) positions.push(p.getX(i), p.getY(i), p.getZ(i));
    for (let i = 0; i < p.count; i++) indices.push(offset + i);
    geo.dispose();
  });
  return { positions, indices };
}

function weldTriangles(positions, indices) {
  const map = new Map();
  const out = [];
  const outIndex = new Uint32Array(indices.length);
  const key = (x, y, z) => Math.round(x * 1000) + ',' + Math.round(y * 1000) + ',' + Math.round(z * 1000);
  for (let i = 0; i < indices.length; i++) {
    const vi = indices[i] * 3;
    const x = positions[vi], y = positions[vi + 1], z = positions[vi + 2];
    const k = key(x, y, z);
    let ni = map.get(k);
    if (ni === undefined) { ni = out.length / 3; out.push(x, y, z); map.set(k, ni); }
    outIndex[i] = ni;
  }
  return { positions: new Float32Array(out), indices: outIndex };
}

function subdivideTriangles(positions, indices, passes) {
  let pos = positions, idx = indices;
  for (let pass = 0; pass < passes; pass++) {
    const map = new Map();
    const out = Array.from(pos);
    const edgeKey = (a, b) => a < b ? a + '_' + b : b + '_' + a;
    const midpoint = (a, b) => {
      const k = edgeKey(a, b);
      if (map.has(k)) return map.get(k);
      const n = out.length / 3;
      out.push((pos[a * 3] + pos[b * 3]) / 2, (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2);
      map.set(k, n);
      return n;
    };
    const next = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    pos = new Float32Array(out);
    idx = new Uint32Array(next);
  }
  return { positions: pos, indices: idx };
}

function smoothTriangles(positions, indices, iterations, factor, pinY) {
  const count = positions.length / 3;
  const neighbours = Array.from({ length: count }, () => new Set());
  const link = (a, b) => { if (a !== b) { neighbours[a].add(b); neighbours[b].add(a); } };
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    link(a, b); link(b, c); link(c, a);
  }
  let pos = positions;
  for (let it = 0; it < iterations; it++) {
    const next = new Float32Array(pos);
    for (let i = 0; i < count; i++) {
      const ns = neighbours[i];
      if (!ns.size) continue;
      if (pinY !== undefined && Math.abs(pos[i * 3 + 1] - pinY) < 1e-3) continue;
      let sx = 0, sy = 0, sz = 0;
      ns.forEach(j => { sx += pos[j * 3]; sy += pos[j * 3 + 1]; sz += pos[j * 3 + 2]; });
      const inv = 1 / ns.size;
      next[i * 3] = pos[i * 3] + (sx * inv - pos[i * 3]) * factor;
      next[i * 3 + 1] = pos[i * 3 + 1] + (sy * inv - pos[i * 3 + 1]) * factor;
      next[i * 3 + 2] = pos[i * 3 + 2] + (sz * inv - pos[i * 3 + 2]) * factor;
    }
    pos = next;
  }
  return pos;
}

function sculptSelected() {
  const parts = selectedNativeParts();
  if (!parts.length) { toast('Select blocks to sculpt'); return null; }
  pushHistory('sculpt');
  const tri = collectWorldTriangles(parts);
  if (!tri.indices.length) { toast('Nothing to sculpt'); return null; }
  let welded = weldTriangles(tri.positions, tri.indices);
  welded = subdivideTriangles(welded.positions, welded.indices, 1);
  let minY = Infinity;
  for (let i = 1; i < welded.positions.length; i += 3) minY = Math.min(minY, welded.positions[i]);
  const strengthEl = document.getElementById('sculptStrength');
  const strength = strengthEl ? Math.max(0, Math.min(100, parseInt(strengthEl.value, 10) || 0)) : 45;
  const factor = 0.1 + (strength / 100) * 0.55;
  let smooth = smoothTriangles(welded.positions, welded.indices, 2, factor, minY);
  smooth = smoothTriangles(smooth, welded.indices, 1, factor * 0.55, minY);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(smooth, 3));
  geo.setIndex(new THREE.BufferAttribute(welded.indices, 1));
  geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  const colour = parts[0].userData.colour || currentColour;
  const temp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(colour) }));
  temp.userData.colour = colour;
  temp.userData.blockName = 'Sculpted mesh';
  temp.updateWorldMatrix(true, false);
  const data = serializeImportedPart(temp);
  temp.geometry.dispose();
  temp.material.dispose();
  const count = parts.length;
  parts.forEach(mesh => deleteBlock(mesh));
  const mesh = addImportedPartFromData(Object.assign({}, data, { colour, name: 'Sculpted mesh' }));
  if (mesh) {
    selectedBlocks = [mesh];
    selectedBlock = mesh;
    selectBlock(mesh);
    updateMultiHighlights();
    updateStats();
    requestRender();
    toast('Sculpted ' + count + ' blocks into one smooth mesh');
  }
  return mesh;
}

// -------------------------------------------------------
// BOOLEAN COMBINE (A2741)
// A compact BSP CSG implementation. Two selected parts become one imported
// mesh for union, subtract or intersect, so the result saves, shares and
// exports like any other imported geometry.
// -------------------------------------------------------
const CSG_EPS = 1e-5;

function csgPlaneFromPoints(a, b, c) {
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  return { normal: n, w: n.dot(a) };
}

function csgMakePolygon(vertices) {
  return { vertices, plane: csgPlaneFromPoints(vertices[0].pos, vertices[1].pos, vertices[2].pos) };
}

function csgInterpolateVertex(a, b, t) {
  return {
    pos: new THREE.Vector3().lerpVectors(a.pos, b.pos, t),
    normal: a.normal && b.normal ? new THREE.Vector3().lerpVectors(a.normal, b.normal, t).normalize() : null,
    uv: a.uv && b.uv ? new THREE.Vector2().lerpVectors(a.uv, b.uv, t) : new THREE.Vector2(0, 0)
  };
}

function csgCloneVertex(v) {
  return {
    pos: v.pos.clone(),
    normal: v.normal ? v.normal.clone() : null,
    uv: v.uv ? v.uv.clone() : new THREE.Vector2(0, 0)
  };
}

function csgSplitPolygon(plane, polygon, coplanarFront, coplanarBack, front, back) {
  const COPLANAR = 0, FRONT = 1, BACK = 2, SPANNING = 3;
  let polygonType = 0;
  const types = polygon.vertices.map(v => {
    const t = plane.normal.dot(v.pos) - plane.w;
    const type = t < -CSG_EPS ? BACK : (t > CSG_EPS ? FRONT : COPLANAR);
    polygonType |= type;
    return type;
  });
  if (polygonType === COPLANAR) {
    if (plane.normal.dot(polygon.plane.normal) > 0) coplanarFront.push(polygon);
    else coplanarBack.push(polygon);
    return;
  }
  if (polygonType === FRONT) { front.push(polygon); return; }
  if (polygonType === BACK) { back.push(polygon); return; }
  const f = [], b = [];
  const n = polygon.vertices.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ti = types[i], tj = types[j];
    const vi = polygon.vertices[i], vj = polygon.vertices[j];
    if (ti !== BACK) f.push(vi);
    if (ti !== FRONT) b.push(ti !== BACK ? csgCloneVertex(vi) : vi);
    if ((ti | tj) === SPANNING) {
      const denom = plane.normal.dot(new THREE.Vector3().subVectors(vj.pos, vi.pos));
      if (Math.abs(denom) > 1e-9) {
        const t = (plane.w - plane.normal.dot(vi.pos)) / denom;
        const v = csgInterpolateVertex(vi, vj, t);
        f.push(v);
        b.push(csgCloneVertex(v));
      }
    }
  }
  if (f.length >= 3) front.push(csgMakePolygon(f));
  if (b.length >= 3) back.push(csgMakePolygon(b));
}

function csgFlipPolygon(polygon) {
  polygon.vertices.forEach(v => { if (v.normal) v.normal.negate(); });
  polygon.vertices.reverse();
  polygon.plane.normal.negate();
  polygon.plane.w = -polygon.plane.w;
}

function csgNode(polygons) {
  const node = { plane: null, front: null, back: null, polygons: [] };
  if (polygons && polygons.length) csgBuildNode(node, polygons);
  return node;
}

function csgBuildNode(node, polygons) {
  if (!polygons.length) return;
  if (!node.plane) node.plane = polygons[0].plane;
  const front = [], back = [];
  polygons.forEach(polygon => csgSplitPolygon(node.plane, polygon, node.polygons, node.polygons, front, back));
  if (front.length) { if (!node.front) node.front = csgNode(); csgBuildNode(node.front, front); }
  if (back.length) { if (!node.back) node.back = csgNode(); csgBuildNode(node.back, back); }
}

function csgCloneNode(node) {
  const out = { plane: node.plane, front: node.front ? csgCloneNode(node.front) : null, back: node.back ? csgCloneNode(node.back) : null, polygons: node.polygons };
  return out;
}

function csgInvertNode(node) {
  node.polygons.forEach(csgFlipPolygon);
  if (node.plane) { node.plane.normal.negate(); node.plane.w = -node.plane.w; }
  if (node.front) csgInvertNode(node.front);
  if (node.back) csgInvertNode(node.back);
  const tmp = node.front; node.front = node.back; node.back = tmp;
}

function csgClipPolygons(node, polygons) {
  if (!node.plane) return polygons.slice();
  let front = [], back = [];
  polygons.forEach(polygon => csgSplitPolygon(node.plane, polygon, front, back, front, back));
  if (node.front) front = csgClipPolygons(node.front, front);
  if (node.back) back = csgClipPolygons(node.back, back);
  else back = [];
  return front.concat(back);
}

function csgClipTo(node, other) {
  node.polygons = csgClipPolygons(other, node.polygons);
  if (node.front) csgClipTo(node.front, other);
  if (node.back) csgClipTo(node.back, other);
}

function csgAllPolygons(node) {
  let polygons = node.polygons.slice();
  if (node.front) polygons = polygons.concat(csgAllPolygons(node.front));
  if (node.back) polygons = polygons.concat(csgAllPolygons(node.back));
  return polygons;
}

function csgUnionPolygons(a, b) {
  const A = csgNode(a), B = csgNode(b);
  csgClipTo(A, B);
  csgClipTo(B, A);
  csgInvertNode(B);
  csgClipTo(B, A);
  csgInvertNode(B);
  csgBuildNode(A, csgAllPolygons(B));
  return csgAllPolygons(A);
}

function csgSubtractPolygons(a, b) {
  const A = csgNode(a), B = csgNode(b);
  csgInvertNode(A);
  csgClipTo(A, B);
  csgClipTo(B, A);
  csgInvertNode(B);
  csgClipTo(B, A);
  csgInvertNode(B);
  csgBuildNode(A, csgAllPolygons(B));
  csgInvertNode(A);
  return csgAllPolygons(A);
}

function csgIntersectPolygons(a, b) {
  const A = csgNode(a), B = csgNode(b);
  csgInvertNode(A);
  csgClipTo(B, A);
  csgInvertNode(B);
  csgClipTo(A, B);
  csgClipTo(B, A);
  csgBuildNode(A, csgAllPolygons(B));
  csgInvertNode(A);
  return csgAllPolygons(A);
}

function meshToCsgPolygons(mesh) {
  mesh.updateWorldMatrix(true, false);
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const polygons = [];
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const vertices = [];
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      vertices.push({
        pos: new THREE.Vector3(pos.getX(idx), pos.getY(idx), pos.getZ(idx)),
        normal: nor ? new THREE.Vector3(nor.getX(idx), nor.getY(idx), nor.getZ(idx)) : null,
        uv: uv ? new THREE.Vector2(uv.getX(idx), uv.getY(idx)) : new THREE.Vector2(0, 0)
      });
    }
    polygons.push(csgMakePolygon(vertices));
  }
  geo.dispose();
  return polygons;
}

function csgPolygonsToGeometry(polygons) {
  const positions = [], normals = [], uvs = [];
  polygons.forEach(polygon => {
    for (let i = 2; i < polygon.vertices.length; i++) {
      [0, i - 1, i].forEach(k => {
        const v = polygon.vertices[k];
        positions.push(v.pos.x, v.pos.y, v.pos.z);
        if (v.normal) normals.push(v.normal.x, v.normal.y, v.normal.z);
        if (v.uv) uvs.push(v.uv.x, v.uv.y);
      });
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length === positions.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  else geo.computeVertexNormals();
  if (uvs.length === positions.length / 3 * 2) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  else geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
  return geo;
}

function booleanSelected(op) {
  const selection = (selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : []))
    .filter(m => m && !m.userData.modOwner);
  if (selection.length < 2) { toast('Select two parts first'); return null; }
  const a = selection[0], b = selection[1];
  pushHistory('boolean');
  let polygons;
  try {
    const pa = meshToCsgPolygons(a), pb = meshToCsgPolygons(b);
    polygons = op === 'union' ? csgUnionPolygons(pa, pb)
      : op === 'subtract' ? csgSubtractPolygons(pa, pb)
      : csgIntersectPolygons(pa, pb);
  } catch (err) {
    toast('Combine failed: ' + err.message);
    return null;
  }
  if (!polygons || !polygons.length) { toast('That ' + op + ' left nothing behind'); return null; }
  const geo = csgPolygonsToGeometry(polygons);
  geo.computeBoundingBox();
  const colour = a.userData.colour || currentColour;
  const temp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(colour) }));
  temp.userData.colour = colour;
  temp.userData.blockName = 'Combined part';
  temp.updateWorldMatrix(true, false);
  const data = serializeImportedPart(temp);
  temp.geometry.dispose();
  temp.material.dispose();
  deleteBlock(a);
  deleteBlock(b);
  const mesh = addImportedPartFromData(Object.assign({}, data, { colour, name: 'Combined ' + op }));
  if (mesh) {
    mesh.userData.blockName = 'Combined ' + op;
    selectedBlocks = [mesh];
    selectedBlock = mesh;
    selectBlock(mesh);
    updateMultiHighlights();
    updateStats();
    requestRender();
    toast('Combined: ' + op + ' (' + polygons.length + ' faces)');
  }
  return mesh;
}

function booleanUnion() { return booleanSelected('union'); }
function booleanSubtract() { return booleanSelected('subtract'); }
function booleanIntersect() { return booleanSelected('intersect'); }

// -------------------------------------------------------
// VERTEX / EDGE EDIT (A2742)
// Opt-in Pro mode. The selected part becomes a private imported mesh, then
// draggable handles move welded vertices (or both ends of an edge) with grid
// snapping. Each drag replaces the mesh through history so undo is exact.
// -------------------------------------------------------
const vertexEdit = { active: false, mode: 'vertex', mesh: null, group: null, drag: null };

function ensureMeshUVs(mesh) {
  if (!mesh || !mesh.geometry) return false;
  const geo = mesh.geometry;
  const uv = geo.attributes.uv;
  if (uv && uv.count) {
    for (let i = 0; i < Math.min(uv.count, 32); i++) {
      if (Math.abs(uv.getX(i)) > 1e-6 || Math.abs(uv.getY(i)) > 1e-6) return false;
    }
  }
  const source = geo.index ? geo.toNonIndexed() : geo;
  const pos = source.attributes.position;
  source.computeBoundingBox();
  const box = source.boundingBox;
  const sizeX = Math.max(1e-6, box.max.x - box.min.x);
  const sizeY = Math.max(1e-6, box.max.y - box.min.y);
  const sizeZ = Math.max(1e-6, box.max.z - box.min.z);
  const uvs = new Float32Array(pos.count * 2);
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    ab.set(pos.getX(i + 1) - ax, pos.getY(i + 1) - ay, pos.getZ(i + 1) - az);
    ac.set(pos.getX(i + 2) - ax, pos.getY(i + 2) - ay, pos.getZ(i + 2) - az);
    n.copy(ab).cross(ac);
    const nx = Math.abs(n.x), ny = Math.abs(n.y), nz = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const x = pos.getX(i + k), y = pos.getY(i + k), z = pos.getZ(i + k);
      let u, v;
      if (nx >= ny && nx >= nz) { u = (z - box.min.z) / sizeZ; v = (y - box.min.y) / sizeY; }
      else if (ny >= nx && ny >= nz) { u = (x - box.min.x) / sizeX; v = (z - box.min.z) / sizeZ; }
      else { u = (x - box.min.x) / sizeX; v = (y - box.min.y) / sizeY; }
      uvs[(i + k) * 2] = u;
      uvs[(i + k) * 2 + 1] = v;
    }
  }
  if (source !== geo) {
    geo.setIndex(null);
    geo.setAttribute('position', source.attributes.position);
    if (source.attributes.normal) geo.setAttribute('normal', source.attributes.normal);
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.attributes.uv.needsUpdate = true;
  return true;
}

function editableImportedCopy(mesh) {
  mesh.updateWorldMatrix(true, false);
  const geo = mesh.geometry.clone();
  if (!mesh.userData.isImported) geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const colour = mesh.userData.colour || currentColour;
  const temp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(colour) }));
  temp.userData.colour = colour;
  temp.userData.blockName = mesh.userData.blockName || 'Editable part';
  temp.updateWorldMatrix(true, false);
  const data = serializeImportedPart(temp);
  temp.geometry.dispose();
  temp.material.dispose();
  data.w = +size.x.toFixed(4);
  data.h = +size.y.toFixed(4);
  data.d = +size.z.toFixed(4);
  if (mesh.userData.textureData) data.tex = mesh.userData.textureData;
  const copy = addImportedPartFromData(Object.assign({}, data, { colour, name: temp.userData.blockName }));
  if (copy) {
    copy.userData.blockName = temp.userData.blockName;
    if (mesh.userData.paintCanvas) {
      const canvas = document.createElement('canvas');
      canvas.width = mesh.userData.paintCanvas.width;
      canvas.height = mesh.userData.paintCanvas.height;
      canvas.getContext('2d').drawImage(mesh.userData.paintCanvas, 0, 0);
      copy.userData.paintCanvas = canvas;
      copy.userData.textureData = canvas.toDataURL('image/png');
      copy.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.1 });
      copy.material.map = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace) copy.material.map.colorSpace = THREE.SRGBColorSpace;
      copy.material.needsUpdate = true;
    }
  }
  return copy;
}

function editMeshGeometryData(mesh) {
  const pos = mesh.geometry.attributes.position;
  const unique = new Map();
  const lists = [];
  const key = v => Math.round(v.x * 1000) + ',' + Math.round(v.y * 1000) + ',' + Math.round(v.z * 1000);
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
    const k = key(v);
    if (!unique.has(k)) { unique.set(k, { pos: v, indices: [] }); lists.push(unique.get(k)); }
    unique.get(k).indices.push(i);
  }
  const edges = [];
  const seen = new Set();
  const idx = mesh.geometry.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < triCount; t++) {
    const tri = [];
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
      tri.push(key(new THREE.Vector3(pos.getX(vi), pos.getY(vi), pos.getZ(vi))));
    }
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3];
      const ek = a < b ? a + '|' + b : b + '|' + a;
      if (seen.has(ek)) continue;
      seen.add(ek);
      edges.push([a, b]);
    }
  }
  return { unique, lists, edges };
}

function clearVertexHandles() {
  if (vertexEdit.group) {
    vertexEdit.group.children.slice().forEach(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    scene.remove(vertexEdit.group);
    vertexEdit.group = null;
  }
}

function rebuildVertexHandles() {
  clearVertexHandles();
  if (!vertexEdit.active || !vertexEdit.mesh) return;
  const data = editMeshGeometryData(vertexEdit.mesh);
  const group = new THREE.Group();
  group.name = 'vertexHandles';
  const mat = new THREE.MeshBasicMaterial({ color: 0xf5a623, depthTest: false, transparent: true, opacity: 0.95 });
  const size = 0.07;
  const handles = [];
  if (vertexEdit.mode === 'edge') {
    data.edges.forEach(([a, b]) => {
      const va = data.unique.get(a), vb = data.unique.get(b);
      if (!va || !vb) return;
      handles.push({ refs: va.indices.concat(vb.indices), pos: va.pos.clone().add(vb.pos).multiplyScalar(0.5) });
    });
  } else {
    data.lists.forEach(entry => handles.push({ refs: entry.indices, pos: entry.pos.clone() }));
  }
  handles.forEach((handle, i) => {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), mat);
    sphere.position.copy(handle.pos);
    sphere.renderOrder = 1200;
    sphere.userData.handleIndex = i;
    sphere.userData.refs = handle.refs;
    group.add(sphere);
  });
  group.userData.handles = handles;
  scene.add(group);
  vertexEdit.group = group;
  requestRender(200);
}

function vertexHandleList() {
  return vertexEdit.group && vertexEdit.group.userData.handles ? vertexEdit.group.userData.handles : [];
}

function vertexEditState() {
  const handles = vertexHandleList();
  return {
    active: vertexEdit.active,
    mode: vertexEdit.mode,
    handles: handles.length,
    handlePositions: handles.slice(0, 8).map(h => [h.pos.x, h.pos.y, h.pos.z].map(v => +v.toFixed(3)))
  };
}

function startVertexEdit(mode) {
  if (window.innerWidth < 700) { toast('Vertex edit works best on a bigger screen'); return null; }
  const sel = (selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : [])).filter(m => m && !m.userData.modOwner);
  if (!sel.length) { toast('Select a part to edit'); return null; }
  finishVertexEdit();
  const original = sel[0];
  pushHistory();
  const copy = editableImportedCopy(original);
  if (!copy) { toast('Could not prepare that part'); return null; }
  const name = original.userData.blockName;
  deleteBlock(original);
  if (name) copy.userData.blockName = name;
  vertexEdit.active = true;
  vertexEdit.mode = mode === 'edge' ? 'edge' : 'vertex';
  vertexEdit.mesh = copy;
  vertexEdit.drag = null;
  selectedBlocks = [copy];
  selectedBlock = copy;
  selectBlock(copy);
  rebuildVertexHandles();
  toast(vertexEdit.mode === 'edge' ? 'Edge edit: drag the orange handles' : 'Vertex edit: drag the orange handles');
  return copy;
}

function startEdgeEdit() { return startVertexEdit('edge'); }

function finishVertexEdit() {
  clearVertexHandles();
  vertexEdit.active = false;
  vertexEdit.drag = null;
  vertexEdit.mesh = null;
  requestRender(200);
  return true;
}

function vertexEditCloneForDrag() {
  const current = vertexEdit.mesh;
  if (!current) return null;
  pushHistory();
  const copy = editableImportedCopy(current);
  if (!copy) return null;
  copy.userData.blockName = current.userData.blockName;
  deleteBlock(current);
  vertexEdit.mesh = copy;
  selectedBlocks = [copy];
  selectedBlock = copy;
  selectBlock(copy);
  rebuildVertexHandles();
  return copy;
}

function moveEditHandle(index, dx, dy, dz) {
  if (!vertexEdit.active) return null;
  const mesh = vertexEditCloneForDrag();
  if (!mesh) return null;
  const pos = mesh.geometry.attributes.position;
  const data = editMeshGeometryData(mesh);
  const handles = vertexEdit.mode === 'edge'
    ? data.edges.map(([a, b]) => ({ refs: data.unique.get(a).indices.concat(data.unique.get(b).indices) }))
    : data.lists.map(entry => ({ refs: entry.indices }));
  const handle = handles[index];
  if (!handle) return null;
  handle.refs.forEach(i => {
    const x = snap(pos.getX(i) + dx);
    const y = snap(pos.getY(i) + dy);
    const z = snap(pos.getZ(i) + dz);
    pos.setXYZ(i, x, y, z);
  });
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
  const centre = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
  mesh.userData.w = +size.x.toFixed(4);
  mesh.userData.h = +size.y.toFixed(4);
  mesh.userData.d = +size.z.toFixed(4);
  mesh.position.set(0, 0, 0);
  mesh.updateMatrixWorld(true);
  const colour = mesh.userData.colour || currentColour;
  mesh.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(colour), roughness: 0.55, metalness: 0.1 });
  mesh.material.name = 'mat_' + String(colour).replace('#', '');
  rebuildVertexHandles();
  updateStats();
  requestRender(200);
  return mesh;
}

function vertexEditDown(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = vertexEdit.group ? raycaster.intersectObjects(vertexEdit.group.children) : [];
  if (!hits.length) return;
  const sphere = hits[0].object;
  const mesh = vertexEditCloneForDrag();
  if (!mesh) return;
  const data = editMeshGeometryData(mesh);
  const handle = vertexEdit.mode === 'edge'
    ? data.edges.map(([a, b]) => ({ refs: data.unique.get(a).indices.concat(data.unique.get(b).indices) }))[sphere.userData.handleIndex]
    : data.lists.map(entry => ({ refs: entry.indices }))[sphere.userData.handleIndex];
  if (!handle) return;
  const normal = new THREE.Vector3();
  camera.getWorldDirection(normal);
  const start = new THREE.Vector3();
  raycaster.ray.intersectPlane(new THREE.Plane(normal, -normal.dot(sphere.position)), start);
  const pos = mesh.geometry.attributes.position;
  const startPos = handle.refs.map(i => new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  vertexEdit.drag = { refs: handle.refs, plane: new THREE.Plane(normal, -normal.dot(sphere.position)), start: start, startPos };
}

function vertexEditMove(e) {
  if (!vertexEdit.drag) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(vertexEdit.drag.plane, hit)) return;
  const delta = hit.sub(vertexEdit.drag.start);
  const pos = vertexEdit.mesh.geometry.attributes.position;
  vertexEdit.drag.refs.forEach((i, k) => {
    const base = vertexEdit.drag.startPos[k];
    pos.setXYZ(i, snap(base.x + delta.x), snap(base.y + delta.y), snap(base.z + delta.z));
  });
  pos.needsUpdate = true;
  vertexEdit.mesh.geometry.computeVertexNormals();
  vertexEdit.mesh.geometry.computeBoundingBox();
  if (vertexEdit.group) {
    vertexEdit.group.children.forEach(sphere => {
      const refs = sphere.userData.refs || [];
      if (!refs.length) return;
      const v = new THREE.Vector3();
      refs.forEach(i => v.add(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i))));
      v.multiplyScalar(1 / refs.length);
      sphere.position.copy(v);
    });
  }
  requestRender(200);
}

function vertexEditUp() {
  if (!vertexEdit.drag) return;
  vertexEdit.drag = null;
  const mesh = vertexEdit.mesh;
  if (mesh) {
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
    mesh.userData.w = +size.x.toFixed(4);
    mesh.userData.h = +size.y.toFixed(4);
    mesh.userData.d = +size.z.toFixed(4);
    mesh.updateMatrixWorld(true);
  }
  rebuildVertexHandles();
  updateStats();
  requestRender(200);
}

// -------------------------------------------------------
// TEXTURE PAINT (A2743) + AUTO UV (A2744)
// Paint mode gives the selected part a private 512px canvas texture. Strokes
// replace the mesh through history so undo is exact, and the texture is carried
// as a data URL through save, share and autosave. Textured parts get automatic
// box-projected UVs before export so GLB readers show the painted colours.
// -------------------------------------------------------
const texturePaint = { active: false, mesh: null, canvas: null, ctx: null, texture: null, painting: false, last: null, size: 512 };

function texturePaintState() {
  const mesh = texturePaint.mesh;
  return {
    active: texturePaint.active,
    hasMap: !!(mesh && mesh.material && mesh.material.map),
    tex: !!(mesh && mesh.userData.textureData),
    uv: !!(mesh && mesh.geometry.attributes.uv),
    canvas: !!texturePaint.canvas
  };
}

function markTextureDirty() {
  if (texturePaint.texture) texturePaint.texture.needsUpdate = true;
  requestRender(200);
}

function texturePaintDab(u, v, radius, colour) {
  if (!texturePaint.active || !texturePaint.ctx) return;
  const size = texturePaint.canvas.width;
  const colourEl = document.getElementById('textureColour');
  const brushEl = document.getElementById('textureBrush');
  const paintColour = colour || (colourEl ? colourEl.value : null) || currentColour;
  const r = Math.max(1, radius || parseInt(brushEl ? brushEl.value : '12', 10) || 12);
  const ctx = texturePaint.ctx;
  ctx.fillStyle = paintColour;
  ctx.beginPath();
  ctx.arc(u * size, (1 - v) * size, r, 0, Math.PI * 2);
  ctx.fill();
  markTextureDirty();
}

function commitTexturePaint() {
  if (!texturePaint.mesh || !texturePaint.canvas) return;
  texturePaint.mesh.userData.textureData = texturePaint.canvas.toDataURL('image/png');
  texturePaint.mesh.userData.paintCanvas = texturePaint.canvas;
}

function setupPaintSurface(mesh, baseColour) {
  const size = texturePaint.size;
  let canvas = mesh.userData.paintCanvas;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseColour || '#e94560';
    ctx.fillRect(0, 0, size, size);
  }
  mesh.userData.paintCanvas = canvas;
  if (!mesh.material || !mesh.material.map) {
    mesh.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.1 });
    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    mesh.material.map = tex;
    mesh.material.needsUpdate = true;
  }
  texturePaint.canvas = canvas;
  texturePaint.ctx = canvas.getContext('2d');
  texturePaint.texture = mesh.material.map;
  texturePaint.mesh = mesh;
  mesh.userData.textureData = canvas.toDataURL('image/png');
}

function startTexturePaint() {
  const sel = (selectedBlocks.length ? selectedBlocks : (selectedBlock ? [selectedBlock] : [])).filter(m => m && !m.userData.modOwner);
  if (!sel.length) { toast('Select a part to paint'); return null; }
  finishTexturePaint();
  const original = sel[0];
  pushHistory();
  const copy = editableImportedCopy(original);
  if (!copy) { toast('Could not prepare that part'); return null; }
  ensureMeshUVs(copy);
  const name = original.userData.blockName;
  const base = original.userData.colour || currentColour;
  deleteBlock(original);
  if (name) copy.userData.blockName = name;
  setupPaintSurface(copy, base);
  texturePaint.active = true;
  texturePaint.painting = false;
  texturePaint.last = null;
  selectedBlocks = [copy];
  selectedBlock = copy;
  selectBlock(copy);
  updateMultiHighlights();
  updateStats();
  requestRender();
  toast('Texture paint: drag on the part to paint');
  return copy;
}

function finishTexturePaint() {
  if (texturePaint.active) commitTexturePaint();
  texturePaint.active = false;
  texturePaint.painting = false;
  texturePaint.last = null;
  texturePaint.mesh = null;
  texturePaint.canvas = null;
  texturePaint.ctx = null;
  texturePaint.texture = null;
  requestRender(200);
  return true;
}

function texturePaintCloneForStroke() {
  const current = texturePaint.mesh;
  if (!current) return null;
  pushHistory();
  const copy = editableImportedCopy(current);
  if (!copy) return null;
  copy.userData.blockName = current.userData.blockName;
  deleteBlock(current);
  selectedBlocks = [copy];
  selectedBlock = copy;
  selectBlock(copy);
  setupPaintSurface(copy, copy.userData.colour || currentColour);
  return copy;
}

function texturePaintHit(e) {
  if (!texturePaint.mesh) return null;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(texturePaint.mesh, false);
  if (!hits.length || !hits[0].uv) return null;
  return { uv: hits[0].uv.clone() };
}

function texturePaintDown(e) {
  if (!texturePaint.active) return false;
  const hit = texturePaintHit(e);
  if (!hit) return false;
  const copy = texturePaintCloneForStroke();
  if (!copy) return false;
  texturePaint.painting = true;
  texturePaint.last = hit.uv;
  texturePaintDab(hit.uv.x, hit.uv.y);
  return true;
}

function texturePaintMove(e) {
  if (!texturePaint.active || !texturePaint.painting) return;
  const hit = texturePaintHit(e);
  if (!hit) return;
  const last = texturePaint.last || hit.uv;
  const dx = hit.uv.x - last.x, dy = hit.uv.y - last.y;
  const steps = Math.max(1, Math.min(40, Math.ceil(Math.hypot(dx, dy) * 80)));
  for (let i = 1; i <= steps; i++) {
    texturePaintDab(last.x + dx * i / steps, last.y + dy * i / steps);
  }
  texturePaint.last = hit.uv;
}

function texturePaintUp() {
  if (!texturePaint.painting) return;
  texturePaint.painting = false;
  texturePaint.last = null;
  commitTexturePaint();
  updateStats();
  requestRender(200);
}

function beginTextureStroke() {
  if (!texturePaint.active) return null;
  texturePaint.painting = true;
  texturePaint.last = null;
  return texturePaintCloneForStroke();
}

function texturePaintPixel(x, y) {
  if (!texturePaint.ctx) return null;
  const d = texturePaint.ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
  return [d[0], d[1], d[2], d[3]];
}

// -------------------------------------------------------
// DRAW TO EXTRUDE (A2734)
// Sketch an outline on the floor, close the loop and the outline is extruded
// into a solid mesh. The shape becomes an imported part so it saves, shares and
// exports like any import.
// -------------------------------------------------------
let drawOutline = [];
let drawPreviewLine = null;
let isDrawDrag = false;

function drawGroundPoint(e) {
  if (!renderer) return null;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, hit) ? hit : null;
}

function updateDrawPreview() {
  if (!drawOutline.length) {
    if (drawPreviewLine) drawPreviewLine.visible = false;
    return;
  }
  if (!drawPreviewLine) {
    drawPreviewLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(drawOutline),
      new THREE.LineBasicMaterial({ color: 0x00d4aa, depthTest: false })
    );
    drawPreviewLine.renderOrder = 999;
    drawPreviewLine.userData.isDrawPreview = true;
    scene.add(drawPreviewLine);
  }
  drawPreviewLine.geometry.dispose();
  drawPreviewLine.geometry = new THREE.BufferGeometry().setFromPoints(drawOutline.concat(drawOutline[0]));
  drawPreviewLine.visible = true;
  requestRender(200);
}

function startDrawStroke(e) {
  const p = drawGroundPoint(e);
  if (!p) return;
  drawOutline = [new THREE.Vector3(p.x, 0.02, p.z)];
  isDrawDrag = true;
  updateDrawPreview();
}

function extendDrawStroke(e) {
  if (!isDrawDrag) return;
  const p = drawGroundPoint(e);
  if (!p) return;
  const last = drawOutline[drawOutline.length - 1];
  if (Math.hypot(p.x - last.x, p.z - last.z) < 0.2) return;
  drawOutline.push(new THREE.Vector3(p.x, 0.02, p.z));
  updateDrawPreview();
}

function cancelDrawStroke() {
  isDrawDrag = false;
  drawOutline = [];
  if (drawPreviewLine) {
    scene.remove(drawPreviewLine);
    drawPreviewLine.geometry.dispose();
    drawPreviewLine.material.dispose();
    drawPreviewLine = null;
    requestRender();
  }
}

function finishDrawStroke() {
  if (!isDrawDrag) return null;
  isDrawDrag = false;
  const pts = drawOutline.slice();
  drawOutline = [];
  if (drawPreviewLine) {
    scene.remove(drawPreviewLine);
    drawPreviewLine.geometry.dispose();
    drawPreviewLine.material.dispose();
    drawPreviewLine = null;
  }
  if (pts.length < 3) { requestRender(); toast('Draw a bigger loop'); return null; }
  return extrudeFromOutline(pts.map(p => ({ x: p.x, z: p.z })));
}

function extrudeFromOutline(outline, height) {
  if (!Array.isArray(outline) || outline.length < 3) return null;
  const depthEl = document.getElementById('drawDepth');
  const rawDepth = height !== undefined ? height : (depthEl ? parseFloat(depthEl.value) : 1);
  const depth = Math.max(0.05, Math.min(50, parseFloat(rawDepth) || 1));
  const shape = new THREE.Shape();
  outline.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) geo.translate(0, -minY, 0);
  pushHistory('draw-extrude');
  const colour = currentColour;
  const temp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(colour) }));
  temp.userData.colour = colour;
  temp.userData.blockName = 'Drawn shape';
  temp.updateWorldMatrix(true, false);
  const data = serializeImportedPart(temp);
  temp.geometry.dispose();
  temp.material.dispose();
  const mesh = addImportedPartFromData(Object.assign({}, data, { colour, name: 'Drawn shape' }));
  if (mesh) {
    selectedBlocks = [mesh];
    selectedBlock = mesh;
    selectBlock(mesh);
    updateMultiHighlights();
    updateStats();
    requestRender();
    toast('Drawn shape made - use the Move tool to place it');
  }
  return mesh;
}

// Mobile copy/paste (no keyboard needed)
function mobCopy() {
  if (selectedBlocks.length === 0) { toast('Select blocks first'); return; }
  clipboard = selectedBlocks.map(b => ({
    x: b.position.x, y: b.position.y - (b.userData.h||1)/2, z: b.position.z,
    w: b.userData.w, h: b.userData.h, d: b.userData.d,
    colour: b.userData.colour, shape: b.userData.shape,
    rot: b.userData.rot, rotX: b.userData.rotX, rotZ: b.userData.rotZ,
    metalness: b.material ? b.material.metalness : 0,
    roughness: b.material ? b.material.roughness : 0.55,
    opacity: b.userData.opacity !== undefined ? b.userData.opacity : 1,
    blockName: b.userData.blockName || '',
    robloxMat: b.userData.robloxMaterial || ''
  }));
  toast('Copied ' + clipboard.length + ' blocks');
}

function mobPaste() {
  if (clipboard.length === 0) { toast('Nothing to paste'); return; }
  pushHistory();
  deselectBlock();
  selectedBlocks = [];
  clipboard.forEach(b => {
    const m = addBlock(b.x + 2, b.y, b.z + 2, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
    if (m.material) {
      m.material.metalness = b.metalness || 0;
      m.material.roughness = b.roughness !== undefined ? b.roughness : 0.55;
    }
    if (b.opacity !== undefined && b.opacity < 1) {
      m.material.transparent = true;
      m.material.opacity = b.opacity;
      m.material.needsUpdate = true;
      m.userData.opacity = b.opacity;
    }
    if (b.blockName) m.userData.blockName = b.blockName;
    if (b.robloxMat) m.userData.robloxMaterial = b.robloxMat;
    selectedBlocks.push(m);
  });
  selectedBlock = selectedBlocks[0];
  updateMultiHighlights();
  toast('Pasted ' + clipboard.length + ' blocks');
}

// Insert asset without clearing
function insertAssetFromLibrary(idx) {
  const assets = getAssetLibrary();
  const asset = assets[idx];
  if (!asset) return;
  pushHistory();
  const newBlocks = [];
  asset.blocks.forEach(b => {
    const m = addBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
    newBlocks.push(m);
  });
  selectedBlocks = newBlocks;
  updateMultiHighlights();
  toast('Inserted "' + asset.name + '" (' + newBlocks.length + ' blocks)');
}

// -------------------------------------------------------
// SHARE LINKS, SCREENSHOT & AUTOSAVE
// -------------------------------------------------------
const SHARE_SHAPE_CODES = { box:'b', cylinder:'c', sphere:'s', cone:'k', pyramid:'p', wedge:'w', flat:'f' };
const SHARE_CODE_SHAPES = { b:'box', c:'cylinder', s:'sphere', k:'cone', p:'pyramid', w:'wedge', f:'flat' };

function encodeBuildData() {
  const parts = collectExportParts({ excludeImported: true, includeHidden: true });
  const indexById = new Map();
  parts.forEach((p, i) => {
    if (p.mesh && p.mesh.userData.blockId) indexById.set(p.mesh.userData.blockId, i);
  });
  return parts.map(p => {
    const u = p.mesh ? p.mesh.userData : {};
    const rec = {
      x: +p.position.x.toFixed(2),
      y: +(p.position.y - p.height / 2).toFixed(2),
      z: +p.position.z.toFixed(2),
      w: +p.width.toFixed(2), h: +p.height.toFixed(2), d: +p.depth.toFixed(2),
      c: (p.colour || '#aaaaaa').replace('#', ''),
      s: SHARE_SHAPE_CODES[p.shape] || 'b',
      r: +p.rotation.y.toFixed(1),
      rx: +p.rotation.x.toFixed(1),
      rz: +p.rotation.z.toFixed(1),
      mt: +p.metalness.toFixed(2),
      rh: +p.roughness.toFixed(2),
      op: +p.opacity.toFixed(2),
      nm: p.name || undefined,
      hd: p.hidden || undefined,
      gi: groupIndexForBlock(p.mesh)
    };
    if (u.mods) rec.mf = u.mods;
    if (u.modOwner && indexById.has(u.modOwner)) {
      rec.mo = indexById.get(u.modOwner);
      rec.md = u.modKind || 'array';
    }
    return rec;
  });
}

function decodeBuildData(arr) {
  return (arr || []).map(b => ({
    x: b.x, y: b.y, z: b.z,
    w: b.w || 1, h: b.h || 1, d: b.d || 1,
    colour: '#' + String(b.c || 'e94560').replace('#', ''),
    shape: SHARE_CODE_SHAPES[b.s] || 'box',
    rot: b.r || 0,
    rotX: b.rx || 0,
    rotZ: b.rz || 0,
    metalness: b.mt !== undefined ? b.mt : 0,
    roughness: b.rh !== undefined ? b.rh : 0.55,
    opacity: b.op !== undefined ? b.op : 1,
    name: b.nm || '',
    hidden: !!b.hd,
    gi: b.gi !== undefined ? b.gi : -1,
    mods: b.mf || null,
    modOwnerIndex: b.mo !== undefined ? b.mo : null,
    modKind: b.md || ''
  }));
}

function wireDecodedModifiers(decoded, loaded) {
  decoded.forEach((b, i) => {
    const mesh = loaded[i];
    if (!mesh) return;
    if (b.mods) {
      mesh.userData.mods = b.mods;
      mesh.userData._modSig = '';
    }
    if (b.modOwnerIndex !== null && b.modOwnerIndex !== undefined && loaded[b.modOwnerIndex]) {
      mesh.userData.modOwner = loaded[b.modOwnerIndex].userData.blockId;
      mesh.userData.modKind = b.modKind || 'array';
      mesh.userData.mods = null;
    }
  });
}

// A2752: byte-level LZW with fixed 12-bit codes. 256 is the clear code, 257+
// are dictionary entries. The decoder mirrors the encoder exactly, including the
// dictionary reset at 4096 entries, so a compressed link restores byte-for-byte.
function _b64urlFromBytes(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function _bytesFromB64url(code) {
  const bin = atob(String(code).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function _lzwEncode(bytes) {
  const out = [];
  let acc = 0, bits = 0;
  const push = (code) => {
    acc |= code << bits; bits += 12;
    while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; }
  };
  push(256);
  if (!bytes.length) { if (bits > 0) out.push(acc & 255); return out; }
  let dict = new Map();
  let next = 257;
  let w = bytes[0];
  for (let i = 1; i < bytes.length; i++) {
    const c = bytes[i];
    const key = w * 256 + c;
    if (dict.has(key)) { w = dict.get(key); continue; }
    push(w);
    if (next < 4096) { dict.set(key, next++); }
    else { push(256); dict = new Map(); next = 257; }
    w = c;
  }
  push(w);
  if (bits > 0) out.push(acc & 255);
  return out;
}
function _lzwDecode(bytes) {
  const out = [];
  let acc = 0, bits = 0, pos = 0;
  const read = () => {
    while (bits < 12) {
      if (pos >= bytes.length) return -1;
      acc |= bytes[pos++] << bits; bits += 8;
    }
    const code = acc & 0xFFF; acc >>>= 12; bits -= 12; return code;
  };
  let dict = [];
  let next = 257;
  let prev = null;
  const reset = () => {
    dict = [];
    for (let i = 0; i < 256; i++) dict[i] = [i];
    dict[256] = null;
    next = 257;
    prev = null;
  };
  reset();
  let code;
  while ((code = read()) !== -1) {
    if (code === 256) { reset(); continue; }
    let entry;
    if (code < next && dict[code]) entry = dict[code];
    else if (code === next && prev) entry = prev.concat(prev[0]);
    else return null;
    for (let i = 0; i < entry.length; i++) out.push(entry[i]);
    if (prev && next < 4096) dict[next++] = prev.concat(entry[0]);
    prev = entry;
  }
  return Uint8Array.from(out);
}
function _compressSharePayload(payload) {
  try {
    return '~' + _b64urlFromBytes(_lzwEncode(new TextEncoder().encode(JSON.stringify(payload))));
  } catch (e) { return null; }
}
function _decompressShareCode(code) {
  const bytes = _lzwDecode(_bytesFromB64url(String(code).slice(1)));
  if (!bytes) return null;
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Compact share payload shared by the link, the copy/paste share code and
// the asset bundle. Returns { code, compressed, count, url } or null when empty.
function buildSharePayload() {
  const data = encodeBuildData();
  const imports = blocks.filter(b => b.userData.isImported).map(b => {
    const entry = serializeImportedPart(b);
    if (b.userData.paintCanvas) entry.tex = shrinkPaintCanvas(b.userData.paintCanvas);
    return entry;
  });
  if (!data.length && !imports.length) return null;
  function encodeLegacy(payload) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const payload = {n: buildName, v: 2, b: data, g: groups.map(group => group.name), im: imports};
  let code = _compressSharePayload(payload) || encodeLegacy(payload);
  // Share codes are pasted text. If imported geometry makes the code too big,
  // drop the imports and tell the receiver to ask for a .buildlab file.
  if (code.length > 7000 && imports.length) {
    payload.im = [];
    payload.ib = true;
    code = _compressSharePayload(payload) || encodeLegacy(payload);
  }
  // A tiny build can be shorter uncompressed. Keep whichever is smaller.
  let legacyLen = code.length;
  if (code.charAt(0) === '~') {
    const legacy = encodeLegacy(payload);
    legacyLen = legacy.length;
    if (legacy.length < code.length) code = legacy;
  }
  return { code, compressed: code.charAt(0) === '~', count: data.length + payload.im.length, legacyLen, url: location.origin + location.pathname + '#b=' + code };
}
function decodeShareCode(code) {
  try {
    const raw = String(code).trim();
    const data = raw.charAt(0) === '~'
      ? _decompressShareCode(raw)
      : JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/')))));
    if (!data) return null;
    if (!Array.isArray(data.blocks) && !Array.isArray(data.b) && !Array.isArray(data.im)) return null;
    if (!Array.isArray(data.b) && Array.isArray(data.blocks)) data.b = data.blocks;
    if (!Array.isArray(data.b)) data.b = [];
    return data;
  } catch (e) { return null; }
}
// Load a decoded share payload into the scene. Used by the link loader and
// the paste-a-code importer alike. Returns the block count, or 0 on failure.
function importShareCodeData(data) {
  const arr = data && (Array.isArray(data.blocks) ? data.blocks : (Array.isArray(data.b) ? data.b : null));
  const imports = data && Array.isArray(data.im) ? data.im : [];
  if ((!arr || !arr.length) && !imports.length) return 0;
  clearAll(true);
  _restoringHistory = true;
  buildName = data.n || data.name || 'Shared Build';
  const nameInput = document.getElementById('buildNameInput');
  if (nameInput) nameInput.value = buildName;
  const decoded = decodeBuildData(arr);
  const loaded = [];
  decoded.forEach(b => {
    const mesh = addBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
    loaded.push(mesh || null);
    if (mesh) {
      if (b.name) mesh.userData.blockName = b.name;
      if (b.hidden) { mesh.visible = false; mesh.userData.hidden = true; }
      if (mesh.material) {
        mesh.material.metalness = b.metalness || 0;
        mesh.material.roughness = b.roughness !== undefined ? b.roughness : 0.55;
        if (b.opacity !== undefined && b.opacity < 1) {
          mesh.material.transparent = true;
          mesh.material.opacity = b.opacity;
          mesh.material.needsUpdate = true;
          mesh.userData.opacity = b.opacity;
        }
      }
    }
  });
  rebuildGroups(data.g || [], decoded.map((b, i) => ({mesh: loaded[i], gi: b.gi})));
  const imported = loadImportedParts(imports);
  wireDecodedModifiers(decoded, loaded);
  _restoringHistory = false;
  syncModifiers();
  updateStats();
  if (data.ib) toast('Imported models were too large for this share code. Ask for the .buildlab file.');
  return (arr ? arr.length : 0) + imported;
}
// -------------------------------------------------------
// WEBRTC BUILD SESSIONS (A2749)
// No signalling server: the host copies an invite code out of band, the partner
// returns an answer, and block changes then travel peer-to-peer over a data
// channel. The host sends the current build when the channel opens.
// -------------------------------------------------------
const _p2p = { pc: null, dc: null, role: null, connected: false, applying: false, timer: null };
window._p2pReady = true;

function p2pStatus(text) {
  const el = document.getElementById('p2pStatus');
  if (el) el.textContent = text;
}

function p2pState() {
  return {
    role: _p2p.role,
    connected: _p2p.connected,
    dataState: _p2p.dc ? _p2p.dc.readyState : null,
    pcState: _p2p.pc ? _p2p.pc.connectionState : null,
    status: (document.getElementById('p2pStatus') || {}).textContent || '',
    hasOffer: !!((document.getElementById('p2pOffer') || {}).value),
    hasAnswer: !!((document.getElementById('p2pAnswerOut') || {}).value)
  };
}

function p2pEncode(payload) {
  return _compressSharePayload(payload) || btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function p2pDecode(code) {
  const raw = String(code || '').trim();
  if (!raw) throw new Error('Session code is empty');
  const data = raw.charAt(0) === '~'
    ? _decompressShareCode(raw)
    : JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/')))));
  if (!data || !data.sdp) throw new Error('That is not a session code');
  return data;
}

function p2pWaitForIce(pc) {
  return new Promise(resolve => {
    if (pc.iceGatheringState === 'complete') { resolve(); return; }
    const done = () => {
      if (pc.iceGatheringState === 'complete') {
        pc.removeEventListener('icegatheringstatechange', done);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', done);
    setTimeout(resolve, 4000);
  });
}

function p2pSetupChannel(channel) {
  _p2p.dc = channel;
  channel.onopen = () => {
    _p2p.connected = true;
    p2pStatus('Connected. Changes sync live.');
    if (_p2p.role === 'host') p2pSendState();
  };
  channel.onclose = () => {
    _p2p.connected = false;
    p2pStatus('Session ended.');
  };
  channel.onerror = () => p2pStatus('Connection error. Start a new session.');
  channel.onmessage = event => {
    try {
      const message = JSON.parse(event.data);
      if (message.t === 'state') p2pApplyState(message);
    } catch (e) {}
  };
}

function p2pSendState() {
  if (!_p2p.connected || !_p2p.dc || _p2p.dc.readyState !== 'open' || _p2p.applying) return false;
  const message = {
    t: 'state',
    n: buildName,
    b: encodeBuildData(),
    im: serializeImportedParts(),
    g: groups.map(group => group.name)
  };
  try { _p2p.dc.send(JSON.stringify(message)); return true; } catch (e) { return false; }
}

function p2pQueueState() {
  if (!_p2p.connected || _p2p.applying) return;
  clearTimeout(_p2p.timer);
  _p2p.timer = setTimeout(() => { _p2p.timer = null; p2pSendState(); }, 300);
}

function p2pApplyState(message) {
  if (!message || !Array.isArray(message.b)) return false;
  _p2p.applying = true;
  try {
    importShareCodeData({ n: message.n, b: message.b, im: message.im || [], g: message.g || [] });
  } finally {
    _p2p.applying = false;
  }
  p2pStatus('Updated from your partner.');
  return true;
}

async function webrtcHost() {
  if (!(await JVDSDialog.confirm('Build Together connects two browsers directly. Nothing is stored on a server or sent to JVDesignStudio. Continue?',{title:'Build Together',okLabel:'Continue'}))) return null;
  webrtcLeave();
  const box = document.getElementById('p2pHostBox');
  const joinBox = document.getElementById('p2pJoinBox');
  if (box) box.style.display = 'block';
  if (joinBox) joinBox.style.display = 'none';
  const pc = new RTCPeerConnection({ iceServers: [] });
  _p2p.pc = pc;
  _p2p.role = 'host';
  p2pSetupChannel(pc.createDataChannel('buildlab', { ordered: true }));
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') p2pStatus('Could not connect. Check the codes.'); };
  p2pStatus('Making an invite...');
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await p2pWaitForIce(pc);
  const code = p2pEncode({ t: 'offer', sdp: pc.localDescription.sdp });
  const field = document.getElementById('p2pOffer');
  if (field) field.value = code;
  p2pStatus('Send the invite, then paste the answer back.');
  return code;
}

async function webrtcJoin(offerCode) {
  if (!(await JVDSDialog.confirm('Build Together connects two browsers directly. Nothing is stored on a server or sent to JVDesignStudio. Continue?',{title:'Build Together',okLabel:'Continue'}))) return null;
  const data = p2pDecode(offerCode);
  if (data.t !== 'offer') throw new Error('That is not an invite code');
  webrtcLeave();
  const box = document.getElementById('p2pHostBox');
  const joinBox = document.getElementById('p2pJoinBox');
  if (box) box.style.display = 'none';
  if (joinBox) joinBox.style.display = 'block';
  const pc = new RTCPeerConnection({ iceServers: [] });
  _p2p.pc = pc;
  _p2p.role = 'join';
  pc.ondatachannel = event => p2pSetupChannel(event.channel);
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') p2pStatus('Could not connect. Check the codes.'); };
  p2pStatus('Joining...');
  await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await p2pWaitForIce(pc);
  const code = p2pEncode({ t: 'answer', sdp: pc.localDescription.sdp });
  const field = document.getElementById('p2pAnswerOut');
  if (field) field.value = code;
  p2pStatus('Send the answer back to finish connecting.');
  return code;
}

async function webrtcJoinPrompt() {
  const offer = await JVDSDialog.prompt('Paste your partner\'s invite code:', '', {title:'Join a build', okLabel:'Join', inputLabel:'Invite code'});
  if (!offer) return null;
  return webrtcJoin(offer).catch(err => { p2pStatus('Join failed: ' + err.message); return null; });
}

async function webrtcAcceptAnswer(answerCode) {
  const data = p2pDecode(answerCode);
  if (data.t !== 'answer') throw new Error('That is not an answer code');
  if (!_p2p.pc) throw new Error('Start a host session first');
  await _p2p.pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
  p2pStatus('Connecting...');
  return true;
}

function webrtcAcceptPaste() {
  const field = document.getElementById('p2pAnswer');
  if (!field || !field.value.trim()) { toast('Paste the answer code first'); return null; }
  return webrtcAcceptAnswer(field.value.trim()).catch(err => { p2pStatus('Connect failed: ' + err.message); return null; });
}

function webrtcJoinPaste() {
  const field = document.getElementById('p2pOfferPaste');
  if (!field || !field.value.trim()) { toast('Paste the invite code first'); return null; }
  return webrtcJoin(field.value.trim()).catch(err => { p2pStatus('Join failed: ' + err.message); return null; });
}

function copyP2PCode(id) {
  const field = document.getElementById(id || 'p2pOffer');
  if (!field || !field.value) { toast('Nothing to copy yet'); return false; }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(field.value).then(() => toast('Code copied')).catch(() => JVDSDialog.copyFallback(field.value,'Code copied'));
  } else {
    JVDSDialog.copyFallback(field.value,'Code copied');
  }
  return true;
}

function webrtcLeave() {
  clearTimeout(_p2p.timer);
  _p2p.timer = null;
  if (_p2p.dc) { try { _p2p.dc.close(); } catch (e) {} }
  if (_p2p.pc) { try { _p2p.pc.close(); } catch (e) {} }
  _p2p.pc = null;
  _p2p.dc = null;
  _p2p.role = null;
  _p2p.connected = false;
  _p2p.applying = false;
  const hostBox = document.getElementById('p2pHostBox');
  const joinBox = document.getElementById('p2pJoinBox');
  if (hostBox) hostBox.style.display = 'none';
  if (joinBox) joinBox.style.display = 'none';
  ['p2pOffer', 'p2pAnswer', 'p2pOfferPaste', 'p2pAnswerOut'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  p2pStatus('Not connected.');
  return true;
}

// -------------------------------------------------------
// QR HANDOFF (A2750)
// The QR encoder is a local ES module loaded only when the learner asks for a
// code, so first paint never pays for it. Large builds fall back to the copy
// link because a QR code cannot hold them.
// -------------------------------------------------------
let _qrLibPromise = null;
let _lastQr = null;

function loadQrLibrary() {
  if (!_qrLibPromise) {
    _qrLibPromise = import('/assets/vendor/qrcode/qrcode.mjs').catch(err => {
      _qrLibPromise = null;
      throw err;
    });
  }
  return _qrLibPromise;
}

function qrState() {
  const modal = document.getElementById('qrModal');
  return { open: !!(modal && modal.classList.contains('open')), last: _lastQr };
}

function closeQrModal() { closeModal('qrModal'); }

function qrFocusTarget() {
  const btn = document.getElementById('qrCopyBtn');
  if (btn) { try { btn.focus(); } catch (e) {} }
}

async function showQrCode(text, title, copyLabel, maxLen, kind) {
  const modal = document.getElementById('qrModal');
  const holder = document.getElementById('qrHolder');
  const fallback = document.getElementById('qrFallback');
  const hint = document.getElementById('qrHint');
  const heading = document.getElementById('qrTitle');
  const copyBtn = document.getElementById('qrCopyBtn');
  if (!modal || !holder || !fallback) return null;
  if (heading) heading.textContent = title || 'Scan to move your build';
  if (copyBtn) copyBtn.textContent = copyLabel || 'Copy link';
  modal.classList.add('open');
  blSyncModalClass();
  holder.innerHTML = '<div style="color:#666;font-size:.72rem;padding:20px;">Building QR code...</div>';
  fallback.style.display = 'none';
  if (hint) hint.textContent = '';
  _lastQr = null;
  if (!text) {
    holder.innerHTML = '';
    fallback.textContent = 'Nothing to share yet.';
    fallback.style.display = 'block';
    qrFocusTarget();
    return null;
  }
  const limit = maxLen || 2900;
  if (text.length > limit) {
    holder.innerHTML = '';
    fallback.textContent = 'This is too big for a QR code. Use the copy button instead.';
    fallback.style.display = 'block';
    if (hint) hint.textContent = 'Tip: Save the build to a slot, or use Share to copy a link.';
    _lastQr = { ready: false, fallback: true, payload: text, kind: kind || 'share' };
    qrFocusTarget();
    return _lastQr;
  }
  try {
    const mod = await loadQrLibrary();
    const qr = mod.qrcode(0, 'L');
    qr.addData(text);
    qr.make();
    const modules = qr.getModuleCount();
    let dark = 0;
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) if (qr.isDark(r, c)) dark++;
    }
    holder.innerHTML = qr.createSvgTag(4, 4, 'QR code', title || 'Scan this code');
    const svg = holder.querySelector('svg');
    if (svg) {
      // Draw as large as the dialog allows so dense codes stay scannable.
      const maxPx = Math.min(Math.round(window.innerWidth * 0.88), 420);
      svg.style.width = '100%';
      svg.style.height = 'auto';
      svg.style.maxWidth = maxPx + 'px';
      svg.setAttribute('shape-rendering', 'crispEdges');
    }
    if (hint) hint.textContent = modules > 90
      ? 'Dense code: hold the phone steady, and move a little closer if it will not scan.'
      : 'Open your camera app and point it at the code.';
    _lastQr = { ready: true, modules, dark, payload: text, kind: kind || 'share' };
    qrFocusTarget();
    return _lastQr;
  } catch (err) {
    holder.innerHTML = '';
    fallback.textContent = 'QR code could not be made here. Use the copy button instead.';
    fallback.style.display = 'block';
    if (hint) hint.textContent = '';
    _lastQr = { ready: false, fallback: true, payload: text, kind: kind || 'share', error: String(err && err.message || err) };
    qrFocusTarget();
    return _lastQr;
  }
}

async function showShareQR(maxLen) {
  const payload = buildSharePayload();
  if (!payload) return showQrCode('', 'Scan to move your build', 'Copy link', maxLen, 'share');
  const state = await showQrCode(payload.url, 'Scan to move your build', 'Copy link', maxLen, 'share');
  if (state) state.code = payload.code;
  return state;
}

async function showP2PInviteQR() {
  const field = document.getElementById('p2pOffer');
  const code = field ? field.value.trim() : '';
  if (!code) { toast('Start a host session first'); return null; }
  return showQrCode(code, 'Scan to join this build', 'Copy invite', 2900, 'invite');
}

async function copyQrContent() {
  const payload = _lastQr && _lastQr.payload;
  if (!payload) { toast('Nothing to copy yet'); return false; }
  try {
    await navigator.clipboard.writeText(payload);
    toast('Copied');
    return true;
  } catch (e) {
    await JVDSDialog.copyFallback(payload,'Copied');
    return false;
  }
}

async function copyShareLink() {
  const payload = buildSharePayload();
  if (!payload) { toast('Nothing to share yet'); return false; }
  try {
    await navigator.clipboard.writeText(payload.url);
    toast('Link copied');
    return true;
  } catch (e) {
    await JVDSDialog.copyFallback(payload.url,'Link copied');
    return false;
  }
}

function shareBuild() {
  const p = buildSharePayload();
  if (!p) { toast('Nothing to share yet!'); return { ok: false, reason: 'empty' }; }
  const url = p.url;

  if (url.length > (window.JVDS_SHARE_URL_MAX || 8000)) {
    // A2752: the link is too long for chat or a QR, so use the copy/paste code.
    const message = 'This build is too big for a link (' + p.count + ' blocks). Using a share code instead.';
    toast(message);
    copyShareCode();
    return { ok: false, fallback: 'code', message, count: p.count, urlLen: url.length };
  }
  if (p.count > 150) {
    toast('Large build (' + p.count + ' blocks) - link may break on some apps');
  }

  const fallback = () => JVDSDialog.copyFallback(url,'Share link copied');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => toast('🔗 Share link copied!')).catch(fallback);
  } else {
    fallback();
  }
  return { ok: true, code: p.code, url, count: p.count };
}

// Copy/paste share code (A1401 pattern) for locked-down school devices where
// downloads and long links are blocked: copy the short code here, paste it
// into Import code on another device. No download, no account, no install.
function getShareCode() {
  const p = buildSharePayload();
  return p ? p.code : '';
}
function copyShareCode() {  const code = getShareCode();
  if (!code) { toast('Nothing to share yet!'); return; }
  if (code.length > 8000) { toast('Build too large for a share code. Save to a slot instead.'); return; }
  const fallback = () => JVDSDialog.copyFallback(code,'Share code copied');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => toast('📋 Share code copied! Paste it into Import code.')).catch(fallback);
  } else {
    fallback();
  }
}
async function importShareCode() {
  const code = await JVDSDialog.prompt('Paste a BuildLab share code:', '', {title:'Import share code', okLabel:'Import', inputLabel:'Share code'});
  if (!code) return;
  const n = importShareCodeData(decodeShareCode(code.trim()));
  toast(n ? ('📥 Loaded ' + n + ' blocks from share code') : 'That code did not open. Check it and try again.');
}

function loadFromHash() {
  const m = location.hash.match(/#b=([~A-Za-z0-9\-_]+)/);
  if (!m) return false;
  const data = decodeShareCode(m[1]);
  if (!data) return false;
  importShareCodeData(data);
  history.replaceState(null, '', location.pathname); // clean URL once loaded
  return true;
}

let _autosaveTimer = null;
let _savedAt = null;
// Autosaves older than this get a Restore/Discard prompt on load instead of
// silently loading, so a build from a previous session is never a surprise.
const RECOVERY_AGE_MS = 60000;

function paintSaveStatus(iso) {
  _savedAt = iso || null;
  const el = document.getElementById('autosaveStatus');
  if (!el) return;
  if (!iso) { el.textContent = 'Not saved yet'; paintLastSaved(null); return; }
  const d = new Date(iso);
  if (isNaN(d.getTime())) { el.textContent = 'Not saved yet'; paintLastSaved(null); return; }
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  el.textContent = 'Saved locally at ' + hh + ':' + mm;
  el.title = 'This build is saved in your browser on this device only.';
  paintLastSaved(iso);
}

// Subtle relative text ("Saved just now", "Saved 3 min ago") so learners get
// peace of mind without reading the clock.
function paintLastSaved(iso) {
  const rel = document.getElementById('lastSavedNotice');
  if (!rel) return;
  if (!iso) { rel.textContent = ''; return; }
  const at = new Date(iso).getTime();
  if (isNaN(at)) { rel.textContent = ''; return; }
  const age = Date.now() - at;
  const mins = Math.max(0, Math.floor(age / 60000));
  if (mins < 1) rel.textContent = 'Saved just now';
  else if (mins < 60) rel.textContent = 'Saved ' + mins + ' min ago';
  else {
    const d = new Date(iso);
    rel.textContent = 'Saved ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  rel.title = 'Autosaved in this browser. Close the tab and it is kept on this device.';
}
setInterval(() => { if (_savedAt) paintLastSaved(_savedAt); }, 30000);
function buildAutosavePayload() {
  return {
    name: buildName,
    blocks: encodeBuildData(),
    groups: groups.map(group => group.name),
    imports: serializeImportedParts(),
    savedAt: new Date().toISOString()
  };
}

function autosave() {
  clearTimeout(_autosaveTimer);
  _autosaveTimer = setTimeout(async () => {
    let payload;
    try {
      payload = buildAutosavePayload();
    } catch (e) {
      const el = document.getElementById('autosaveStatus');
      if (el) { el.textContent = 'Could not save on this device'; el.title = 'Storage is full or blocked.'; }
      toast('Could not save. Export a .buildlab file to keep this build.', 5000);
      return;
    }
    _savedAt = payload.savedAt;
    paintSaveStatus(_savedAt);
    let localOk = false;
    try { localStorage.setItem('buildlab_autosave', JSON.stringify(payload)); localOk = true; } catch (e) {}
    const idbOk = await idbSet('autosave', payload);
    try {
      if (localOk) localStorage.removeItem('buildlab_autosave_idb');
      else if (idbOk) localStorage.setItem('buildlab_autosave_idb', '1');
    } catch (e) {}
    if (!localOk && !idbOk) {
      const el = document.getElementById('autosaveStatus');
      if (el) { el.textContent = 'Could not save on this device'; el.title = 'Storage is full or blocked. Export a .buildlab file to keep this build.'; }
      toast('Storage full or blocked. Export a .buildlab file to keep this build.', 5000);
    }
  }, 800);
}

function applyAutosaveData(d) {
  try {
    const hasBlocks = d && Array.isArray(d.blocks) && d.blocks.length;
    const hasImports = d && Array.isArray(d.imports) && d.imports.length;
    if (!d || (!hasBlocks && !hasImports)) return false;
    buildName = d.name || buildName;
    const nameInput = document.getElementById('buildNameInput');
    if (nameInput) nameInput.value = buildName;
    const decoded = decodeBuildData(d.blocks || []);
    _restoringHistory = true;
    const loaded = [];
    decoded.forEach(b => {
      const mesh = addBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.colour, b.shape, b.rot, b.rotX, b.rotZ);
      loaded.push(mesh || null);
      if (mesh) {
        if (b.name) mesh.userData.blockName = b.name;
        if (b.hidden) { mesh.visible = false; mesh.userData.hidden = true; }
        if (mesh.material) {
          mesh.material.metalness = b.metalness || 0;
          mesh.material.roughness = b.roughness !== undefined ? b.roughness : 0.55;
          if (b.opacity !== undefined && b.opacity < 1) {
            mesh.material.transparent = true;
            mesh.material.opacity = b.opacity;
            mesh.material.needsUpdate = true;
            mesh.userData.opacity = b.opacity;
          }
        }
      }
    });
    rebuildGroups(d.groups || [], decoded.map((b, i) => ({mesh: loaded[i], gi: b.gi})));
    loadImportedParts(d.imports);
    wireDecodedModifiers(decoded, loaded);
    _restoringHistory = false;
    syncModifiers();
    updateStats();
    paintSaveStatus(d.savedAt);
    return true;
  } catch (e) { return false; }
}

function restoreAutosave() {
  try { return applyAutosaveData(JSON.parse(localStorage.getItem('buildlab_autosave') || 'null')); } catch (e) { return false; }
}

async function restoreAutosaveAsync() {
  if (restoreAutosave()) return true;
  // Only use the IndexedDB copy when localStorage could not hold the autosave.
  let marker = null;
  try { marker = localStorage.getItem('buildlab_autosave_idb'); } catch (e) {}
  if (marker !== '1') return false;
  try { return applyAutosaveData(await idbGet('autosave')); } catch (e) { return false; }
}

function autosaveMetaFrom(d) {
  if (!d) return null;
  const parts = (Array.isArray(d.blocks) ? d.blocks.length : 0) + (Array.isArray(d.imports) ? d.imports.length : 0);
  if (!parts) return null;
  const at = d.savedAt ? new Date(d.savedAt).getTime() : 0;
  return {
    name: d.name || 'your build',
    parts,
    savedAt: d.savedAt || null,
    age: at ? (Date.now() - at) : Infinity
  };
}

function peekAutosave() {
  try { return autosaveMetaFrom(JSON.parse(localStorage.getItem('buildlab_autosave') || 'null')); } catch (e) { return null; }
}

async function peekAutosaveAsync() {
  const local = peekAutosave();
  if (local) return local;
  let marker = null;
  try { marker = localStorage.getItem('buildlab_autosave_idb'); } catch (e) {}
  if (marker !== '1') return null;
  try { return autosaveMetaFrom(await idbGet('autosave')); } catch (e) { return null; }
}

function recoveryAgeText(meta) {
  if (!meta.savedAt) return 'earlier';
  const at = new Date(meta.savedAt).getTime();
  if (isNaN(at)) return 'earlier';
  const mins = Math.max(0, Math.floor((Date.now() - at) / 60000));
  if (mins < 60) return mins <= 1 ? 'a minute ago' : mins + ' minutes ago';
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? 'an hour ago' : hours + ' hours ago';
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : days + ' days ago';
}

function showRecoveryPrompt(meta) {
  const sum = document.getElementById('recoverySummary');
  if (sum) {
    sum.textContent = '"' + meta.name + '" with ' + meta.parts + ' part' + (meta.parts === 1 ? '' : 's')
      + ' was saved ' + recoveryAgeText(meta) + '. Restore it or start fresh?';
  }
  paintSaveStatus(meta.savedAt);
  blOpenModal('recoveryModal');
}

async function restoreRecovery() {
  closeModal('recoveryModal');
  if (await restoreAutosaveAsync()) toast('🔄 Restored your last build');
  else { paintSaveStatus(null); toast('Could not restore that build.'); }
}

function discardRecovery() {
  try { localStorage.removeItem('buildlab_autosave'); localStorage.removeItem('buildlab_autosave_idb'); } catch (e) {}
  idbDel('autosave');
  paintSaveStatus(null);
  closeModal('recoveryModal');
  toast('Started fresh.');
}

function openWelcome() {
  setRemixButtonLabel(); blOpenModal('welcomeModal'); }

// First-run guided start: pick a starter from the welcome modal, then land the
// learner on a real model with a clear next step (add blocks, then Export).
function pickStarter(type) {
  closeModal('welcomeModal');
  quickBuild(type);
  toast('Loaded! Tap the grid to add blocks, then Export to save it.');
}

// -------------------------------------------------------
// ENGINE CONTEXT MODE
// -------------------------------------------------------
let _engineContext = localStorage.getItem('jvds_buildlab_engine') || '';

const ENGINE_INFO = {
  roblox: {
    label: '🔵 Roblox Studio',
    hint: 'Best export: <strong>RBXM</strong>. In Roblox Studio: Model tab &rarr; Insert &rarr; From Local File &rarr; pick your .rbxm. Colours and shapes are preserved.',
    bestExport: 'rbxm',
    workshopUrl: '/workshops/my-first-roblox-studio-game.html'
  },
  godot: {
    label: '🤖 Godot',
    hint: 'Best export: <strong>GLTF (.glb)</strong>. In Godot: drag the .glb file into the FileSystem panel. It imports automatically as a 3D scene.',
    bestExport: 'gltf',
    workshopUrl: '/workshops/godot-gatekeeper-3d-part1.html'
  },
  unity: {
    label: '⬜ Unity',
    hint: 'Best export: <strong>GLTF (.glb)</strong>. In Unity: Assets &rarr; Import New Asset &rarr; pick the .glb. Requires the GLTFUtility or UniGLTF package (free on Asset Store).',
    bestExport: 'gltf',
    workshopUrl: '/workshops/my-first-unity-game.html'
  },
  unreal: {
    label: '🔷 Unreal Engine',
    hint: 'Best export: <strong>OBJ+MTL</strong>. In Unreal: File &rarr; Import Into Level &rarr; pick the .obj. Materials import automatically with the .mtl.',
    bestExport: 'objmtl',
    workshopUrl: '/workshops/my-first-unreal-game.html'
  }
};

// Export profiles: the chosen engine decides the units and up-axis baked into
// OBJ and GLB exports, so the model drops into that engine without the learner
// scaling or rotating it by hand. Generic/Godot/Unity are 1:1 metres and Y-up;
// Roblox is studs (1 stud = 0.28 m); Unreal is centimetres and Z-up. RBXM is
// already Roblox studs and is left untouched.
const EXPORT_PROFILES = {
  '':      { id: 'generic', label: 'As built', unitShort: 'm',     scale: 1,        axis: 'y' },
  godot:   { id: 'godot',   label: 'Godot',    unitShort: 'm',     scale: 1,        axis: 'y' },
  unity:   { id: 'unity',   label: 'Unity',    unitShort: 'm',     scale: 1,        axis: 'y' },
  roblox:  { id: 'roblox',  label: 'Roblox',   unitShort: 'studs', scale: 1 / 0.28, axis: 'y' },
  unreal:  { id: 'unreal',  label: 'Unreal',   unitShort: 'cm',    scale: 100,      axis: 'z' }
};

function currentExportProfile() { return EXPORT_PROFILES[_engineContext] || EXPORT_PROFILES['']; }

// Scale a world point into the engine's unit and, for Z-up engines, rotate the
// page's Y-up into Z-up (a proper rotation, so nothing is mirrored).
function profilePoint(profile, x, y, z) {
  const scale = profile.scale * blockMetres;
  const sx = x * scale, sy = y * scale, sz = z * scale;
  return profile.axis === 'z' ? [sx, -sz, sy] : [sx, sy, sz];
}

// The exact file(s) each export will download, shown in the quick-export panel
// and in the preview so learners know what to look for in their Downloads folder.
function exportFileLabel(format) {
  const base = String(buildName || 'My_Build').trim().replace(/\s+/g, '_') || 'My_Build';
  if (format === 'objmtl') return base + '.obj + ' + base + '.mtl';
  if (format === 'rbxm') return base + '.rbxm';
  if (format === 'gltf') return base + '.glb';
  return base + '.obj';
}

function updateExportFileNames() {
  document.querySelectorAll('[data-export-file]').forEach(el => {
    el.textContent = exportFileLabel(el.getAttribute('data-export-file'));
  });
}

function setEngineContext(engine) {
  _engineContext = engine;
  try { localStorage.setItem('jvds_buildlab_engine', engine); } catch(e) {}

  // Update button styles
  document.querySelectorAll('.engine-ctx-btn').forEach(btn => {
    const active = btn.dataset.engine === engine;
    btn.style.background = active ? 'rgba(91,192,248,.28)' : 'rgba(91,192,248,.08)';
    btn.style.borderColor = active ? '#5bc0f8' : 'rgba(91,192,248,.3)';
    btn.style.color = active ? '#fff' : '#5bc0f8';
  });

  const info = ENGINE_INFO[engine];
  if (!info) return;

  // Show hint under picker
  const hintEl = document.getElementById('engineCtxHint');
  if (hintEl) {
    hintEl.style.display = 'block';
    hintEl.style.background = 'rgba(91,192,248,.08)';
    hintEl.style.border = '1px solid rgba(91,192,248,.2)';
    hintEl.style.color = 'var(--text)';
    hintEl.innerHTML = info.hint + (info.workshopUrl
      ? ' <a href="' + info.workshopUrl + '" target="_blank" rel="noopener" style="color:#8ad4ff;font-weight:700;text-decoration:none;white-space:nowrap;">Open the workshop &rarr;</a>'
      : '');
  }

  // Update the export guide in the quick-export panel
  const guideEl = document.getElementById('engineExportGuide');
  if (guideEl) {
    guideEl.innerHTML = '<strong style="color:' + (engine === 'roblox' ? 'var(--accent3)' : '#5bc0f8') + '">' + info.label + '</strong>: ' + info.hint;
  }

  toast('Engine set: ' + info.label);
}

// Restore engine context on load
(function restoreEngineContext() {
  if (_engineContext && ENGINE_INFO[_engineContext]) {
    // Run after DOM is ready
    setTimeout(() => setEngineContext(_engineContext), 200);
  }
})();

// -------------------------------------------------------
// EXPORT PREVIEW (enhanced with engine-specific instructions)
// -------------------------------------------------------
// -------------------------------------------------------
// PRE-EXPORT PREFLIGHT
// Warn about the things that make a game asset need cleanup later.
// -------------------------------------------------------
function buildPreflight(format) {
  const rows = [];
  const visible = blocks.filter(b => !b.userData.hidden);
  if (!visible.length) rows.push({level: 'error', text: 'No visible blocks to export.'});

  const box = buildWorldBox();
  if (box) {
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const off = Math.abs(cx) > 0.01 || Math.abs(cz) > 0.01;
    const floating = Math.abs(box.min.y) > 0.01;
    if (off || floating) {
      const bits = [];
      if (off) bits.push('footprint centre x ' + (cx * blockMetres).toFixed(2) + ' m, z ' + (cz * blockMetres).toFixed(2) + ' m');
      if (floating) bits.push('base y ' + (box.min.y * blockMetres).toFixed(2) + ' m');
      rows.push({level: 'warn', text: 'Pivot is off the origin: ' + bits.join(', ') + '. Use Centre X/Z and Base to 0, or turn on export origin.'});
    }
    if (exportOriginBase) {
      rows.push({level: 'info', text: 'Export origin: base centre will be 0,0,0. The scene itself will not move.'});
    }
  }

  const hiddenCount = blocks.length - visible.length;
  if (hiddenCount > 0) {
    rows.push({level: 'info', text: hiddenCount + ' hidden block' + (hiddenCount === 1 ? '' : 's') + ' will be left out.'});
  }

  const names = new Map();
  visible.forEach(b => {
    const n = (b.userData.blockName || '').trim();
    if (n) names.set(n, (names.get(n) || 0) + 1);
  });
  const duplicates = Array.from(names.entries()).filter(pair => pair[1] > 1).map(pair => pair[0] + ' (' + pair[1] + ')');
  if (duplicates.length) {
    rows.push({level: 'warn', text: 'Duplicate part names: ' + duplicates.slice(0, 5).join(', ') + '. Rename them so the import is not ambiguous.'});
  }

  const poly = getPolyStats();
  if (poly.tris > 150000) {
    rows.push({level: 'warn', text: poly.tris.toLocaleString() + ' triangles is very heavy for one prop. Check the budget or simplify shapes.'});
  } else if (poly.tris > 50000) {
    rows.push({level: 'info', text: poly.tris.toLocaleString() + ' triangles. Fine for a hero prop, heavy for a small pickup.'});
  }

  const tiny = visible.filter(b => Math.min(b.userData.w || 1, b.userData.h || 1, b.userData.d || 1) < 0.05);
  if (tiny.length) {
    rows.push({level: 'warn', text: tiny.length + ' part' + (tiny.length === 1 ? ' is' : 's are') + ' thinner than 0.05 blocks. They may disappear at game scale.'});
  }

  if (GRID > 0) {
    const offGrid = visible.filter(b => {
      const p = new THREE.Vector3();
      b.getWorldPosition(p);
      const snapAxis = v => Math.abs(v - Math.round(v / GRID) * GRID) > 0.01;
      return snapAxis(p.x) || snapAxis(p.z);
    });
    if (offGrid.length) {
      rows.push({level: 'info', text: offGrid.length + ' part' + (offGrid.length === 1 ? ' is' : 's are') + ' off the ' + GRID + ' m grid. Use the gizmo snap or type the position.'});
    }
  }

  if (visible.length > 1 && visible.length <= 400) {
    const boxes = visible.map(b => new THREE.Box3().setFromObject(b));
    const inter = new THREE.Box3();
    const size = new THREE.Vector3();
    let overlaps = 0;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        if (!boxes[i].intersectsBox(boxes[j])) continue;
        inter.copy(boxes[i]).intersect(boxes[j]);
        inter.getSize(size);
        if (size.x * size.y * size.z > 0.001) overlaps++;
      }
    }
    if (overlaps > 0) {
      rows.push({level: 'warn', text: overlaps + ' pair' + (overlaps === 1 ? '' : 's') + ' of parts overlap. Interior faces may be hidden but still exported.'});
    }
  }

  const mergeable = format === 'gltf' || format === 'obj' || format === 'objmtl';
  if (visible.length > 20) {
    if (mergeable && !mergeExport) {
      rows.push({level: 'warn', text: visible.length + ' separate meshes will be exported. Turn on Merge by material for fewer draw calls.'});
    } else if (!mergeable) {
      rows.push({level: 'info', text: visible.length + ' separate parts will be exported. Roblox treats each one as a Part.'});
    }
  }

  if (format === 'rbxm') {
    const loss = {};
    visible.forEach(b => {
      const shape = b.userData.shape;
      if (shape && shape !== 'box' && shape !== 'cylinder' && shape !== 'sphere') {
        loss[shape] = (loss[shape] || 0) + 1;
      }
    });
    const parts = Object.entries(loss).map(pair => pair[1] + ' ' + pair[0]);
    if (parts.length) {
      rows.push({level: 'warn', text: 'RBXM has no Part shape for ' + parts.join(', ') + '. Those parts export as Blocks. Use GLB if the silhouette matters.'});
    }
  }

  if (format === 'obj' && visible.length > 150) {
    rows.push({level: 'info', text: 'Large OBJ: built in chunks with a progress toast, so the page stays responsive.'});
  }

  return rows;
}

let _lastExportPreview = null;
let _exportThumbUrl = null;
function refreshExportPreview() {
  if (_lastExportPreview) showExportPreview(_lastExportPreview.format, _lastExportPreview.fn);
}

function showExportPreview(format, exportFn) {
  _lastExportPreview = {format, fn: exportFn};
  const visibleBlocks = blocks.filter(b => !b.userData.hidden);
  const count = visibleBlocks.length;
  const hiddenCount = blocks.length - count;
  const colours = new Set(visibleBlocks.map(b => b.userData.colour)).size;
  const groupsCount = groups.filter(g => g.blockIds.some(id => visibleBlocks.some(b => b.userData.blockId === id))).length;
  const poly = getPolyStats();
  const estKB = Math.max(1, Math.round(count * 1.2));
  const mergeable = (format === 'gltf' || format === 'obj' || format === 'objmtl');
  const cullStats = mergeable ? getMeshCullStats() : null;
  const worldBox = buildWorldBox();
  const buildSize = worldBox ? worldBox.getSize(new THREE.Vector3()) : null;
  const prof = currentExportProfile();
  const mergedPartCount = mergeable && mergeExport
    ? new Set(visibleBlocks.map(b => (b.userData.colour || '') + '|' + (b.material ? (b.material.metalness || 0).toFixed(2) : '0') + '|' + (b.material ? (b.material.roughness ?? 0.55).toFixed(2) : '0.55') + '|' + (b.userData.opacity !== undefined ? b.userData.opacity : 1))).size
    : count;
  const preflight = buildPreflight(format);
  const hasError = preflight.some(row => row.level === 'error');

  const engineSteps = {
    roblox: {
      rbxm: '1. Open Roblox Studio\n2. Model tab &rarr; Insert &rarr; From Local File\n3. Pick the downloaded .rbxm file\n4. Your build appears in the Explorer!',
      gltf: '1. Use the RBXM format instead for better Roblox support.\n2. Or: open Roblox Studio &rarr; use a plugin like "Qblock" to import GLB.',
      objmtl: '1. In Roblox Studio, use a 3D import plugin.\n2. RBXM export is recommended for Roblox.',
      obj: 'RBXM is recommended for Roblox. OBJ needs a plugin to import.'
    },
    godot: {
      gltf: '1. Save the .glb file\n2. Drag it into Godot\'s FileSystem panel\n3. It auto-imports as a MeshInstance3D node',
      rbxm: 'Use GLTF (.glb) for Godot - better support.',
      objmtl: '1. Save the .obj and .mtl files together\n2. In Godot: drag the .obj into FileSystem\n3. Import settings appear automatically',
      obj: 'Drag the .obj into Godot\'s FileSystem panel.'
    },
    unity: {
      gltf: '1. Save the .glb file\n2. In Unity: Assets &rarr; Import New Asset\n3. Pick the .glb (needs GLTFUtility or UniGLTF package)',
      objmtl: '1. Save both .obj and .mtl files to the same folder\n2. In Unity: drag the folder into the Project panel\n3. Unity imports mesh and materials automatically',
      rbxm: 'Use GLTF (.glb) or OBJ+MTL for Unity.',
      obj: 'Drag the .obj file into the Unity Project panel.'
    },
    unreal: {
      objmtl: '1. Save both .obj and .mtl to the same folder\n2. In Unreal: File &rarr; Import Into Level\n3. Pick the .obj &mdash; materials load from the .mtl automatically',
      gltf: '1. Save the .glb file\n2. In Unreal: Content Browser &rarr; Import &rarr; pick the .glb\n3. Accepts GLB in Unreal 5.x natively',
      rbxm: 'Use OBJ+MTL or GLTF for Unreal Engine.',
      obj: 'File &rarr; Import Into Level &rarr; pick the .obj'
    }
  };

  const formatNames = {
    rbxm: 'Roblox (.rbxm)',
    gltf: 'GLTF (.glb)',
    obj: 'OBJ',
    objmtl: 'OBJ + MTL'
  };

  let steps = '';
  if (_engineContext && engineSteps[_engineContext] && engineSteps[_engineContext][format]) {
    steps = '<div style="margin-top:10px;padding:8px 10px;background:rgba(0,212,170,.08);border:1px solid rgba(0,212,170,.2);border-radius:6px;font-size:.75rem;line-height:1.7;white-space:pre-line;">'
      + '<strong style="color:var(--accent3);">How to import into ' + (ENGINE_INFO[_engineContext] ? ENGINE_INFO[_engineContext].label : _engineContext) + ':</strong>\n'
      + engineSteps[_engineContext][format] + '</div>';
  }

  let html = '<div style="text-align:left;">';
  html += '<div style="margin-bottom:10px;padding:6px;border-radius:8px;background:rgba(0,0,0,.22);border:1px solid rgba(255,255,255,.1);text-align:center;">'
    + '<div id="exportPreviewThumbMsg" style="font-size:.7rem;color:var(--muted);padding:34px 0;">Rendering preview...</div>'
    + '<img id="exportPreviewThumb" alt="Preview of this build" style="display:none;max-width:100%;max-height:144px;border-radius:6px;">'
    + '</div>';
  html += '<div style="margin-bottom:2px;"><strong>' + (formatNames[format] || format) + '</strong></div>';
  html += '<div style="margin-bottom:8px;">Downloads as <strong style="color:var(--accent3);">' + escapeHTML(exportFileLabel(format)) + '</strong></div>';
  html += '<div>' + count + ' blocks';
  if (mergedPartCount !== count) html += ' &middot; ' + mergedPartCount + ' merged parts';
  html += ' &middot; ' + colours + ' colours &middot; ~' + estKB + 'KB</div>';
  html += '<div>' + poly.tris.toLocaleString() + ' triangles &middot; ' + poly.verts.toLocaleString() + ' vertices</div>';
  if (cullStats && cullStats.enabled) {
    html += '<div style="color:var(--accent3);">After face culling: ' + cullStats.after.tris.toLocaleString() + ' triangles &middot; ' + cullStats.after.verts.toLocaleString() + ' vertices'
      + (cullStats.removed > 0 ? ' (' + cullStats.removed.toLocaleString() + ' removed)' : '') + '</div>';
  }
  if (mergeable) {
    html += '<div style="margin-top:4px;color:#9fb0e0;">Hidden-face culling is ' + (cullExport ? 'on' : 'off (exact blocks)') + '.</div>';
  }
  if (groupsCount > 0) {
    html += '<div>' + groupsCount + ' group' + (groupsCount === 1 ? '' : 's')
      + (format === 'rbxm' ? ' (exported as nested Models)' : ' (flattened on export)') + '</div>';
  }
  if (format === 'rbxm') {
    html += '<div style="margin-top:4px;color:#9fb0e0;">Units: 1 block = ' + blockMetres + ' m = ' + (ROBLOX_STUDS_PER_UNIT * blockMetres).toFixed(3) + ' studs</div>';
  } else if (format === 'obj' || format === 'objmtl' || format === 'gltf') {
    html += '<div style="margin-top:4px;color:#9fb0e0;">Units: 1 block = ' + blockMetres + ' m = ' + (prof.scale * blockMetres).toFixed(3) + ' ' + prof.unitShort
      + (prof.axis === 'z' ? ', Z-up (rotated from the page for ' + prof.label + ')' : ', Y-up')
      + '</div>';
  }
  if (buildSize) {
    const wM = buildSize.x * blockMetres;
    const hM = buildSize.y * blockMetres;
    const dM = buildSize.z * blockMetres;
    let unitLine = '';
    if (format === 'rbxm') {
      unitLine = ' (' + (wM * ROBLOX_STUDS_PER_UNIT).toFixed(1) + ' x ' + (hM * ROBLOX_STUDS_PER_UNIT).toFixed(1) + ' x ' + (dM * ROBLOX_STUDS_PER_UNIT).toFixed(1) + ' studs)';
    } else if (mergeable) {
      unitLine = ' (' + (wM * prof.scale).toFixed(1) + ' x ' + (hM * prof.scale).toFixed(1) + ' x ' + (dM * prof.scale).toFixed(1) + ' ' + prof.unitShort + ')';
    }
    html += '<div style="margin-top:4px;">Build size: ' + wM.toFixed(2) + ' x ' + hM.toFixed(2) + ' x ' + dM.toFixed(2) + ' m' + unitLine + '</div>';
  }
  if (mergeable && mergeExport) {
    html += '<div style="margin-top:4px;color:#9fb0e0;">Merge by material is on: one mesh per material</div>';
  }
  if (preflight.length) {
    html += '<div style="margin-top:10px;padding:8px 10px;border:1px solid rgba(255,255,255,.14);border-radius:8px;background:rgba(0,0,0,.18);">'
      + '<div style="font-size:.65rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:6px;">Preflight</div>';
    preflight.forEach(row => {
      const color = row.level === 'error' ? '#ff7a8a' : row.level === 'warn' ? 'var(--accent2)' : '#9fb0e0';
      const mark = row.level === 'error' ? '\u2716' : row.level === 'warn' ? '\u26A0' : 'i';
      html += '<div style="display:flex;gap:6px;margin:3px 0;font-size:.72rem;line-height:1.45;color:' + color + ';"><span>' + mark + '</span><span>' + escapeHTML(row.text) + '</span></div>';
    });
    html += '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">'
      + '<button type="button" class="modal-cancel" style="flex:0 0 auto;padding:6px 10px;font-size:.7rem;" data-on="centreBuildAtOrigin" data-on-plain>Centre X/Z</button>'
      + '<button type="button" class="modal-cancel" style="flex:0 0 auto;padding:6px 10px;font-size:.7rem;" data-on="pivotBuildToBase" data-on-plain>Base to 0</button>'
      + '<button type="button" class="modal-cancel" style="flex:0 0 auto;padding:6px 10px;font-size:.7rem;" data-on="refreshExportPreview" data-on-plain>Refresh check</button>'
      + '</div></div>';
  }
  if (steps) html += steps;
  if (count > 300) {
    html += '<div style="margin-top:8px;padding:6px 8px;background:rgba(245,166,35,.1);border:1px solid rgba(245,166,35,.3);border-radius:6px;font-size:.75rem;color:var(--accent2);">&#x26A0; Large build, some apps may slow down with this many parts</div>';
  }
  html += '</div>';

  document.getElementById('exportPreviewContent').innerHTML = html;
  const thumb = document.getElementById('exportPreviewThumb');
  if (thumb && visibleBlocks.length) {
    renderCleanPreviewBlob().then(blob => {
      if (!blob) return;
      try {
        if (_exportThumbUrl) URL.revokeObjectURL(_exportThumbUrl);
        _exportThumbUrl = URL.createObjectURL(blob);
        thumb.src = _exportThumbUrl;
        thumb.style.display = 'block';
        const msg = document.getElementById('exportPreviewThumbMsg');
        if (msg) msg.style.display = 'none';
      } catch (e) {}
    });
  }
  const confirm = document.getElementById('exportPreviewConfirm');
  if (hasError) {
    confirm.disabled = true;
    confirm.textContent = 'Fix errors first';
    confirm.onclick = null;
  } else {
    confirm.disabled = false;
    confirm.textContent = 'Export';
    confirm.onclick = function() {
      closeModal('exportPreviewModal');
      coachStep('export');
      exportFn();
    };
  }
  blOpenModal('exportPreviewModal');
}

function dataURLtoBlob(dataUrl){
  const parts = String(dataUrl).split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(parts[1] || '');
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
// Fresh viewport photo as a PNG blob (no download). Shared by the Photo
// button and the asset bundle so both capture exactly the same frame.
function renderPreviewBlob(){
  requestRender(50);
  renderer.render(scene, camera); // fresh frame so the canvas has pixels to grab
  if (renderer.domElement.toBlob) {
    return new Promise(res => renderer.domElement.toBlob(b => res(b || null), 'image/png'));
  }
  try {
    return Promise.resolve(dataURLtoBlob(renderer.domElement.toDataURL('image/png')));
  } catch (e) { return Promise.resolve(null); }
}
// A clean frame for the export modal: hide selection outlines and gizmos so
// the learner sees the model, not the editing furniture.
function renderCleanPreviewBlob() {
  const hidden = [];
  const hide = (obj) => { if (obj) { hidden.push([obj, obj.visible]); obj.visible = false; } };
  hide(transformControls);
  hide(window.highlight);
  hide(window.hoverHighlight);
  _multiHighlights.forEach(hide);
  return renderPreviewBlob().then(blob => {
    hidden.forEach(([obj, visible]) => { obj.visible = visible; });
    requestRender(200);
    return blob;
  });
}

function exportScreenshot() {
  try { coachStep('export'); } catch (e) {}
  renderPreviewBlob().then(blob => {
    if (!blob) { toast('Screenshot failed'); return; }
    coachStep('export');
    const name = (buildName || 'buildlab').replace(/\s+/g, '_') + '.png';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast('📸 Screenshot saved!');
  });
}

// -------------------------------------------------------
// ASSET BUNDLE EXPORT (A1479): one click, one zip.
// The model schools already export (.obj, profile units baked in), plus a
// short README (what it is, units/profile, how to import into the picked
// engine) and a preview PNG. The vendored zip writer is lazy-loaded so the
// page stays light; no CDN, nothing to install.
function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = '/assets/vendor/jszip/jszip.min.js';
    s.onload = () => res(window.JSZip);
    s.onerror = () => rej(new Error('JSZip failed to load'));
    document.head.appendChild(s);
  });
}
function bundleSafeName() { return (buildName || 'buildlab').replace(/\s+/g, '_'); }
function bundlePlainText(html) {
  return String(html).replace(/<[^>]+>/g, '')
    .replace(/&rarr;/g, '->').replace(/&mdash;/g, '--').replace(/&middot;/g, '-')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
}
function buildBundleReadme() {
  const safe = bundleSafeName();
  const profile = currentExportProfile();
  const count = blocks.filter(b => !b.userData.hidden).length;
  const colours = new Set(blocks.filter(b => !b.userData.hidden).map(b => b.userData.colour)).size;
  const poly = getPolyStats();
  const lines = [];
  lines.push(buildName + ' - BuildLab asset bundle');
  lines.push('Made with JVDesignStudio BuildLab (jvdesignstudio.co.uk)');
  lines.push('');
  lines.push('Files in this zip:');
  lines.push('- ' + safe + '.obj - the 3D model (' + count + ' blocks, ' + colours + ' colours, ' + poly.tris + ' triangles)');
  lines.push('- ' + safe + '_collision.obj - one collision box per part');
  lines.push('- preview.png - a photo of the finished model');
  lines.push('- manifest.json - parts, names, bounds, materials and triangle counts');
  lines.push('- README.txt - this file');
  lines.push('');
  lines.push('Model profile: ' + profile.label + ' - 1 block = ' + blockMetres + ' m = ' + (profile.scale * blockMetres).toFixed(3) + ' ' + profile.unitShort
    + (profile.axis === 'z' ? ', Z-up (rotated from Y-up for ' + profile.label + ')' : ', Y-up'));
  lines.push('');
  const info = (_engineContext && ENGINE_INFO[_engineContext]) || null;
  if (info) {
    lines.push('How to import into ' + bundlePlainText(info.label) + ':');
    lines.push(bundlePlainText(info.hint));
  } else {
    lines.push('How to import (pick your engine):');
    lines.push('- Blender: File > Import > Wavefront (.obj), pick the .obj file.');
    lines.push('- Godot: drag the .obj into the FileSystem panel.');
    lines.push('- Unity: drag the .obj into the Project panel.');
    lines.push('- Unreal: File > Import Into Level, pick the .obj.');
    lines.push('- Roblox: use the RBXM export in BuildLab instead (Studio opens it directly).');
  }
  lines.push('');
  lines.push('Tip: keep the .obj with this README. The photo shows what the model should look like.');
  return lines.join('\n');
}

// Machine-readable asset report for a game pipeline.
function buildManifest() {
  const profile = currentExportProfile();
  const parts = collectExportParts();
  const box = buildWorldBox();
  const poly = getPolyStats();
  const materialKeys = new Set();
  const m = blockMetres;
  const partRows = parts.map((part, i) => {
    materialKeys.add(partMaterialKey(part));
    const g = part.mesh.geometry;
    const tris = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    const groupIndex = groupIndexForBlock(part.mesh);
    return {
      name: part.name || exportPartLabel(part, i),
      shape: part.shape,
      imported: part.imported,
      group: groupIndex >= 0 ? (groups[groupIndex] && groups[groupIndex].name) || '' : '',
      position: [ +(part.position.x * m).toFixed(3), +(part.position.y * m).toFixed(3), +(part.position.z * m).toFixed(3) ],
      rotation: [ part.rotation.x, part.rotation.y, part.rotation.z ],
      size: [ +(part.width * m).toFixed(3), +(part.height * m).toFixed(3), +(part.depth * m).toFixed(3) ],
      colour: part.colour,
      metalness: +part.metalness.toFixed(2),
      roughness: +part.roughness.toFixed(2),
      opacity: +part.opacity.toFixed(2),
      triangles: Math.round(tris)
    };
  });
  return {
    tool: 'JVDesignStudio BuildLab',
    name: buildName,
    generated: new Date().toISOString(),
    units: {
      scene: 'metres',
      blockMetres: m,
      blocks: '1 block = ' + m + ' m',
      exportProfile: profile.id,
      exportUnit: profile.unitShort,
      studsPerMetre: +ROBLOX_STUDS_PER_UNIT.toFixed(4),
      upAxis: profile.axis === 'z' ? 'Z' : 'Y'
    },
    origin: {
      mode: exportOriginBase ? 'base-centre' : 'scene-position',
      bounds: box ? {
        min: box.min.toArray().map(v => +(v * m).toFixed(3)),
        max: box.max.toArray().map(v => +(v * m).toFixed(3))
      } : null
    },
    counts: {
      blocks: parts.length,
      hidden: blocks.length - parts.length,
      triangles: poly.tris,
      vertices: poly.verts,
      materials: materialKeys.size,
      groups: groups.length
    },
    groups: groups.map(group => ({name: group.name, parts: group.blockIds.length})),
    parts: partRows
  };
}

function exportManifest() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }
  const blob = new Blob([JSON.stringify(buildManifest(), null, 2)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = bundleSafeName() + '_manifest.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('Manifest exported');
}

// One collision box per part, in the same units as the model export. Cheap
// enough for blocky props and far more useful than no collision at all.
function buildCollisionOBJText() {
  const profile = currentExportProfile();
  const origin = exportOriginOffset();
  let obj = `# JVDesignStudio BuildLab collision proxy\n# Units: 1 block = ${blockMetres} m = ${(profile.scale * blockMetres).toFixed(3)} ${profile.unitShort}\n`;
  let vOffset = 1;
  collectExportParts().forEach((part, i) => {
    const geo = new THREE.BoxGeometry(part.width, part.height, part.depth);
    const matrix = new THREE.Matrix4().compose(part.position, part.quaternion, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(matrix);
    geo.translate(origin.x, origin.y, origin.z);
    obj += `\no collision_${exportPartLabel(part, i)}\n`;
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const p = profilePoint(profile, pos.getX(v), pos.getY(v), pos.getZ(v));
      obj += `v ${p[0].toFixed(3)} ${p[1].toFixed(3)} ${p[2].toFixed(3)}\n`;
    }
    const idx = geo.index;
    for (let f = 0; f < idx.count; f += 3) {
      obj += `f ${idx.getX(f) + vOffset} ${idx.getX(f + 1) + vOffset} ${idx.getX(f + 2) + vOffset}\n`;
    }
    vOffset += pos.count;
    geo.dispose();
  });
  return obj;
}

function exportCollisionProxy() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return; }
  const text = buildCollisionOBJText();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type: 'text/plain'}));
  a.download = bundleSafeName() + '_collision.obj';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('Collision proxy exported');
}

// Build the zip without downloading (test-friendly). Returns
// { blob, files } or null when there is nothing to pack.
async function buildBundleZip() {
  if (!blocks.length) return null;
  const safe = bundleSafeName();
  const modelName = safe + '.obj';
  const collisionName = safe + '_collision.obj';
  const [JSZipCtor, png] = await Promise.all([loadJSZip(), renderPreviewBlob()]);
  if (!png) { toast('Photo failed, so the bundle is missing its preview.'); return null; }
  const zip = new JSZipCtor();
  zip.file(modelName, buildOBJText());
  zip.file(collisionName, buildCollisionOBJText());
  zip.file('README.txt', buildBundleReadme());
  zip.file('preview.png', png);
  zip.file('manifest.json', JSON.stringify(buildManifest(), null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, files: [modelName, collisionName, 'README.txt', 'preview.png', 'manifest.json'] };
}
// A2302: a runnable Godot 4 starter project with the learner's model.
async function buildGodotGLB() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  window.GLTFExporter = GLTFExporter;
  return new Promise((resolve, reject) => {
    const group = new THREE.Group();
    group.name = buildName || 'BuildLab';
    blocks.filter(b => !b.userData.hidden && b.visible !== false && b.parent).forEach((b, i) => {
      b.updateMatrixWorld(true);
      const clone = new THREE.Mesh(b.geometry, b.material);
      clone.position.setFromMatrixPosition(b.matrixWorld);
      clone.quaternion.setFromRotationMatrix(b.matrixWorld);
      clone.scale.setFromMatrixScale(b.matrixWorld);
      clone.name = 'Part_' + (i + 1);
      group.add(clone);
    });
    new GLTFExporter().parse(group, result => resolve(result), reject, { binary: true });
  });
}

async function buildGodotStarterZip() {
  if (!blocks.some(b => !b.userData.hidden)) return null;
  const [JSZipCtor, glb] = await Promise.all([loadJSZip(), buildGodotGLB()]);
  const name = (buildName || 'My Build').replace(/[^A-Za-z0-9_-]+/g, '_') || 'My_Build';
  const zip = new JSZipCtor();
  zip.file('project.godot', '; Engine configuration file.\nconfig_version=5\n\n[application]\n\nconfig/name="' + name + '"\nrun/main_scene="res://main.tscn"\n');
  zip.file('main.tscn', '[gd_scene load_steps=3 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n[ext_resource type="PackedScene" path="res://assets/model.glb" id="2"]\n\n[node name="Main" type="Node3D"]\nscript = ExtResource("1")\n\n[node name="Model" parent="." instance=ExtResource("2")]\n\n[node name="Camera3D" type="Camera3D" parent="."]\ntransform = Transform3D(1, 0, 0, 0, 0.8, 0.6, 0, -0.6, 0.8, 0, 3.5, 6)\n\n[node name="Sun" type="DirectionalLight3D" parent="."]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 5, 0)\n');
  zip.file('main.gd', 'extends Node3D\n\nfunc _process(delta: float) -> void:\n\t$Model.rotate_y(delta * 0.5)\n');
  zip.file('assets/model.glb', glb);
  zip.file('README.txt', 'Godot 4 starter made in BuildLab.\n\n1. Open Godot 4 and choose Import.\n2. Pick project.godot in this folder.\n3. Press Play. The model turns slowly; edit main.gd or main.tscn to make it yours.\n\nThe model is in assets/model.glb. All paths inside this project are relative.\n');
  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, name, files: ['project.godot', 'main.tscn', 'main.gd', 'assets/model.glb', 'README.txt'] };
}

async function exportGodotStarter() {
  if (!blocks.some(b => !b.userData.hidden)) { toast('Nothing to export!'); return null; }
  try { coachStep('export'); } catch (e) {}
  toast('Packing Godot starter...');
  try {
    const pack = await buildGodotStarterZip();
    if (!pack) return null;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pack.blob);
    a.download = pack.name + '_godot_starter.zip';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Godot starter downloaded. Open project.godot in Godot 4.');
    return pack;
  } catch (e) {
    toast('Godot starter failed: ' + (e && e.message ? e.message : e));
    return null;
  }
}

try { window.JVDSBuildLabStarter = { build: buildGodotStarterZip, export: exportGodotStarter }; } catch (e) {}
window.exportGodotStarter = exportGodotStarter;

async function exportBundle() {
  if (!blocks.length) { toast('Nothing to export!'); return null; }
  try { coachStep('export'); } catch (e) {}
  toast('Packing asset bundle…');
  try {
    const pack = await buildBundleZip();
    if (!pack) return null;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pack.blob);
    a.download = bundleSafeName() + '_asset_bundle.zip';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('📦 Asset bundle exported!');
    return pack;
  } catch (e) {
    console.error('Bundle export failed:', e);
    toast('Bundle failed. Try the single OBJ export instead.');
    return null;
  }
}

// -- START --
let _builderBooted = false;
function bootBuilder() {
  if (_builderBooted) return; // guard against double-init
  _builderBooted = true;
  requestAnimationFrame(async () => {
    let started = false;
    try {
      started = await init();
    } catch (error) {
      console.error('BuildLab startup failed:', error);
      showEngineError('BuildLab hit a startup error. Refresh the page, then try again.');
    }
    if (!started) return;

    setupLazyLibrary();
    syncMergeToggles();
    syncCullToggles();
    syncOriginToggles();
    syncBlockScaleUI();
    updateExportFileNames();
    updateHumanScaleButton();
    if (humanScaleOn) setHumanScale(true, true);
    renderHistoryList();
    hydrateSlotsFromIdb();
    const instancingToggle = document.getElementById('instancingToggle');
    if (instancingToggle) instancingToggle.checked = instancingEnabled;
    loadCameraBookmarks();
    bindWalkControls();
    updateWalkButton();
    if (loadFromHash()) {
      toast('🔗 Loaded shared build');
    } else {
      const meta = await peekAutosaveAsync();
      if (meta && meta.age > RECOVERY_AGE_MS) {
        showRecoveryPrompt(meta);
      } else if (await restoreAutosaveAsync()) {
        toast('🔄 Restored your last session');
      } else if (!localStorage.getItem('jvds_buildlab_seen_v1')) {
        localStorage.setItem('jvds_buildlab_seen_v1', '1');
        openWelcome();
      } else {
        toast('Welcome! Click the grid to start building 🚀');
      }
    }
  });
}
// Run whether or not DOMContentLoaded has already fired (e.g. deferred/late scripts)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootBuilder);
} else {
  bootBuilder();
}
// -- expose globals for inline handlers (module scope -> window) - core
window.setEngineContext = setEngineContext;
window.pickStarter = pickStarter;
window.updateExportFileNames = updateExportFileNames;
window.exportFileLabel = exportFileLabel;
window.getCameraAngles = () => ({ theta: camTheta, phi: camPhi });
window.toggleHumanScale = toggleHumanScale;
window.setHumanScale = setHumanScale;
window.getHumanScale = () => {
  if (!humanScaleRef) return { on: humanScaleOn, inScene: false, visible: false, heightM: 0 };
  const box = new THREE.Box3().setFromObject(humanScaleRef);
  const h = box.getSize(new THREE.Vector3()).y;
  return { on: humanScaleOn, inScene: humanScaleRef.parent === scene, visible: humanScaleRef.visible, heightM: h * blockMetres, position: humanScaleRef.position.toArray() };
};
window.getScaleReadout = () => (document.getElementById('scaleReadout')?.textContent || '');
window.jumpToHistory = jumpToHistory;
window.renderHistoryList = renderHistoryList;
window.getHistoryLabels = () => undoLabels.slice();
window.getHistoryStats = () => ({
  steps: undoLabels.length,
  entryBytes: JSON.stringify(historyDeltas).length,
  baseBytes: JSON.stringify(historyBase || { blocks: [], groups: [] }).length
});
window.getHistoryDebug = () => ({
  baseBlocks: historyBase ? historyBase.blocks.length : 0,
  lastBlocks: historyLastState ? historyLastState.blocks.length : 0,
  labels: undoLabels.slice(),
  deltas: historyDeltas.map(d => ({ changed: d.changed.length, removed: d.removed.length, order: d.order ? d.order.length : null }))
});
window.toggleWalkMode = toggleWalkMode;
window.enterWalkMode = enterWalkMode;
window.exitWalkMode = exitWalkMode;
window.saveCameraBookmark = saveCameraBookmark;
window.restoreCameraBookmark = restoreCameraBookmark;
window.deleteCameraBookmark = deleteCameraBookmark;
window.getCameraBookmarks = () => cameraBookmarks.map(b => ({ name: b.name, theta: b.theta, phi: b.phi, dist: b.dist, target: b.target.slice() }));
window.getCameraBookmarkState = () => ({ theta: camTheta, phi: camPhi, dist: camDist, target: [camTarget.x, camTarget.y, camTarget.z] });
window.saveToSlot = saveToSlot;
window.loadSlot = loadSlot;
window.getWalkState = () => {
  if (!walkMode || !walkPlayer) return { on: walkMode, player: null };
  return {
    on: true,
    x: walkPlayer.pos.x,
    y: walkPlayer.pos.y,
    z: walkPlayer.pos.z,
    yaw: walkYaw,
    pitch: walkPitch,
    onGround: walkPlayer.onGround,
    inside: !!walkHits(walkPlayer.pos.x, walkPlayer.pos.y, walkPlayer.pos.z),
    eyeY: walkPlayer.pos.y + walkDims().eye
  };
};

// -------------------------------------------------------
// BUILD CHALLENGE MODE
// -------------------------------------------------------
const CHALLENGES = [
  {emoji:'🚀',title:'Into Space!',desc:'Build a rocket or spaceship ready for launch!'},
  {emoji:'🏰',title:'Medieval Kingdom',desc:'Create a castle with towers and a gate!'},
  {emoji:'🌲',title:'Forest Scene',desc:'Build a magical forest with trees and creatures!'},
  {emoji:'🤖',title:'Robot Army',desc:'Design a super robot with cool gadgets!'},
  {emoji:'🏠',title:'Dream Home',desc:'Build your dream house , make it huge!'},
  {emoji:'🦕',title:'Dino World',desc:'Bring a dinosaur to life with blocks!'},
  {emoji:'🚗',title:'Speed Racer',desc:'Design a car, truck or racing vehicle!'},
  {emoji:'⚔️',title:'Legendary Weapon',desc:'Forge a legendary sword, axe or pickaxe!'},
  {emoji:'🍕',title:'Giant Snack',desc:'Build an oversized slice of pizza or cake!'},
  {emoji:'🌊',title:'Ocean Creature',desc:'Create something that lives under the sea!'},
  {emoji:'🎪',title:'Big Top',desc:'Build a circus tent or theme park ride!'},
  {emoji:'🏔️',title:'Mountain Base',desc:'Build a camp or fortress on a mountain!'},
  {emoji:'🌙',title:'Moon Base',desc:'Design a moon or space station base!'},
  {emoji:'🐉',title:'Dragon!',desc:'Build the most epic dragon you can imagine!'},
];
let challengeTimer = null;
let challengeSeconds = 0;

function startChallenge() {
  const c = CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
  document.getElementById('challengeEmoji').textContent = c.emoji;
  document.getElementById('challengeTitle').textContent = c.title;
  document.getElementById('challengeDesc').textContent = c.desc;
  document.getElementById('challengeTimerBox').style.display = 'none';
  document.getElementById('challengeTimerBtn').style.display = '';
  if (challengeTimer) { clearInterval(challengeTimer); challengeTimer = null; }
  document.getElementById('challengeModal').style.display = 'flex';
}

function startChallengeTimer() {
  challengeSeconds = 300;
  document.getElementById('challengeTimerBox').style.display = 'block';
  document.getElementById('challengeTimerBtn').style.display = 'none';
  updateChallengeTimerDisplay();
  if (challengeTimer) clearInterval(challengeTimer);
  challengeTimer = setInterval(() => {
    challengeSeconds--;
    updateChallengeTimerDisplay();
    if (challengeSeconds <= 0) {
      clearInterval(challengeTimer); challengeTimer = null;
      document.getElementById('challengeTimer').textContent = "Time's up!";
      toast("⏱️ Time's up! How did you do?");
      showMilestone("⏱️ Time's up! Check your build!", '#f5a623');
    }
  }, 1000);
  closeModal('challengeModal');
  toast('⏱️ Challenge started , 5 minutes! Go!');
}

function updateChallengeTimerDisplay() {
  const m = Math.floor(challengeSeconds / 60);
  const s = challengeSeconds % 60;
  const el = document.getElementById('challengeTimer');
  if (el) el.textContent = m + ':' + String(s).padStart(2,'0');
}

// -------------------------------------------------------
// MILESTONE CELEBRATIONS
// -------------------------------------------------------
const MILESTONES_HIT = new Set();

function checkMilestone(count) {
  const milestones = [
    {n:10, msg:'🎉 10 blocks! You\'re on a roll!', color:'#00d4aa'},
    {n:25, msg:'⭐ 25 blocks! Amazing progress!', color:'#f5a623'},
    {n:50, msg:'🔥 50 blocks! Master builder!', color:'#f5a623'},
    {n:100, msg:'🏆 100 blocks! LEGENDARY!!', color:'#e94560'},
    {n:200, msg:'🌟 200 blocks! Incredible!!', color:'#9b59b6'},
  ];
  for (const m of milestones) {
    if (count >= m.n && !MILESTONES_HIT.has(m.n)) {
      MILESTONES_HIT.add(m.n);
      showMilestone(m.msg, m.color);
      launchConfetti(m.color);
      break;
    }
  }
}

function showMilestone(msg, color) {
  const el = document.createElement('div');
  el.className = 'milestone-toast';
  el.style.cssText = `position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0);
    background:${color};color:#fff;padding:18px 28px;border-radius:16px;font-size:1.2rem;
    font-weight:700;z-index:9999;text-align:center;pointer-events:none;font-family:'Fredoka',sans-serif;
    box-shadow:0 8px 32px rgba(0,0,0,.4);transition:transform .3s cubic-bezier(.34,1.56,.64,1);`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.style.transform = 'translate(-50%,-50%) scale(1)', 10);
  setTimeout(() => {
    el.style.transform = 'translate(-50%,-50%) scale(0)';
    setTimeout(() => el.remove(), 400);
  }, 2500);
}

function launchConfetti(color) {
  const count = 60;
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      const p = document.createElement('div');
      const hue = Math.floor(Math.random()*360);
      const cx = Math.random()*window.innerWidth;
      const cy = Math.random()*window.innerHeight*0.5;
      const size = 6 + Math.random()*10;
      const dur = 1000 + Math.random()*1500;
      p.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:${size}px;height:${size}px;
        background:hsl(${hue},90%,60%);border-radius:${Math.random()>.5?'50%':'2px'};
        z-index:9998;pointer-events:none;opacity:1;
        animation:confettiFall ${dur}ms linear forwards;`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), dur + 100);
    }, i * 30);
  }
}

// -------------------------------------------------------
// REMIX WELCOME , random template each visit
// -------------------------------------------------------
const REMIX_TEMPLATES = [
  {type:'robot', label:'🤖 Try Robot'},
  {type:'creature', label:'🐉 Try Creature'},
  {type:'house', label:'🏠 Try House'},
  {type:'car', label:'🚗 Try Car'},
  {type:'tower', label:'🏰 Try Tower'},
  {type:'tree', label:'🌳 Try Tree'},
  {type:'sword', label:'⚔️ Try Sword'},
  {type:'spaceship', label:'🚀 Try Spaceship'},
  {type:'rocket', label:'🛸 Try Rocket'},
  {type:'dinosaur', label:'🦕 Try Dino'},
];

function remixTemplate() {
  const t = REMIX_TEMPLATES[Math.floor(Math.random() * REMIX_TEMPLATES.length)];
  quickBuild(t.type);
  closeModal('welcomeModal');
}

function setRemixButtonLabel() {
  const t = REMIX_TEMPLATES[Math.floor(Math.random() * REMIX_TEMPLATES.length)];
  const btn = document.getElementById('remixBtn');
  if (btn) {
    btn.setAttribute('data-remix-type', t.type);
    btn.textContent = t.label.replace(/^[^ ]+ /, '🎲 ').replace(t.label.split(' ')[1]+' ', '');
    btn.innerHTML = t.label;
  }
}

// -------------------------------------------------------
// SIMPLE MODE (A2727)
// First-time visitors start in Simple mode. Simple hides exact coordinates,
// materials, lighting, groups, mirror, array and advanced export, leaving
// tools, colour, shape, templates and basic export. Layers stays visible so a
// learner can always pick a block that is behind another one. Pro shows all.
// -------------------------------------------------------
let kidMode = false;

function markProOnly(el) {
  if (el) el.setAttribute('data-pro-only', '');
}

function markProSections() {
  // Whole right-panel sections that are more than a first-time learner needs.
  // Save & Share stays visible for everyone; the heavier Export & Import section
  // is collapsed for everyone instead of being hidden.
  const wanted = ['Stats', 'History', 'Lighting & Rendering', 'Asset Library', 'Groups', 'Mirror', 'Array / Repeat', 'Sculpt', 'Combine', 'Vertex Edit', 'Texture Paint'];
  document.querySelectorAll('#right-panel .panel-section').forEach(sec => {
    const title = (sec.querySelector('.panel-title')?.textContent || '').trim().toLowerCase();
    if (wanted.some(w => title.startsWith(w.toLowerCase()))) sec.setAttribute('data-pro-only', '');
  });
  // Inside the selected-block panel, keep name, size sliders, move and delete,
  // hide exact coordinates, rotation numbers, materials and presets.
  markProOnly(document.getElementById('propX')?.closest('.prop-row'));
  markProOnly(document.getElementById('propRot')?.closest('.prop-row'));
  markProOnly(document.getElementById('propMetallic')?.closest('.prop-row'));
  markProOnly(document.getElementById('propRoughness')?.closest('.prop-row'));
  markProOnly(document.getElementById('propOpacity')?.closest('.prop-row'));
  markProOnly(document.getElementById('propWNum'));
  markProOnly(document.getElementById('propHNum'));
  markProOnly(document.getElementById('propDNum'));
  markProOnly(document.getElementById('propRotXNum'));
  markProOnly(document.getElementById('propRotNum'));
  markProOnly(document.getElementById('propRotZNum'));
  markProOnly(document.querySelector('#propPanel [data-mode="translate"]')?.closest('div'));
  markProOnly(document.getElementById('gizmoSpaceBtn')?.parentElement);
  markProOnly(document.querySelector('#propPanel [data-on="applyPreset"]')?.closest('.prop-row'));
}

function updateKidModeButtons() {
  const btn = document.getElementById('kidModeBtn');
  if (btn) {
    btn.textContent = kidMode ? 'Simple mode: on' : 'Simple mode: off';
    btn.title = kidMode ? 'Showing the simple view. Click for Pro controls.' : 'Showing Pro controls. Click for the simple view.';
    btn.setAttribute('aria-pressed', kidMode ? 'true' : 'false');
    btn.style.background = kidMode ? 'rgba(0,212,170,.28)' : '';
    btn.style.borderColor = kidMode ? 'var(--accent3)' : '';
  }
  const mob = document.getElementById('kidModeBtnMobile');
  if (mob) {
    mob.textContent = kidMode ? 'Simple mode: on' : 'Simple mode: off';
    mob.setAttribute('aria-pressed', kidMode ? 'true' : 'false');
    mob.style.background = kidMode ? 'rgba(0,212,170,.28)' : '';
    mob.style.borderColor = kidMode ? 'var(--accent3)' : '';
  }
}

function applyKidMode(on, silent) {
  kidMode = !!on;
  document.body.classList.toggle('kid-mode', kidMode);
  updateKidModeButtons();
  if (!silent) toast(kidMode ? 'Simple mode on' : 'Pro mode on, all controls visible');
}

function toggleKidMode() {
  applyKidMode(!kidMode, false);
  try { localStorage.setItem('buildlab_kidmode', kidMode ? '1' : '0'); } catch (e) {}
}

function restoreKidMode() {
  markProSections();
  let stored = null;
  try { stored = localStorage.getItem('buildlab_kidmode'); } catch (e) {}
  const on = stored === null ? true : stored === '1'; // first visit starts simple
  applyKidMode(on, true);
  if (stored === null) { try { localStorage.setItem('buildlab_kidmode', '1'); } catch (e) {} }
}

Object.assign(window, {
  setTool, setShape, setGridSize, setCustomColour, setGizmoMode, toggleGizmoAxis, toggleGizmoSpace, updatePosition, syncPositionInputs,
  updateProp, updateBlockName, updateMaterial, applyPreset, moveBlockY, duplicateSelected, deleteSelected,
  updateSelectionBar, selectionNudge, selectionRotate, selectionDuplicate, selectionDelete, selectionDeselect,
  selectionDropToGround, selectionStack, coachStep, showQuickCoach, dismissQuickCoach,
  frameSelectionOrAll, toggleCameraHelp, toggleFastMode, applyFastMode, hideHoverInfo, updateHoverInfo,
  undo, redo, selectAllBlocks, deleteSelectedBlocks, duplicateSelectedBlocks, groupSelectedBlocks, ungroupAll, mirrorSelected, setMirrorAxis, moveGroup,
  openNameModal, saveName, closeModal, saveSlotOpen, renderSaveSlots, renderGroupsList, highlightGroup, toggleGroupVisibility, duplicateGroup, deleteGroup,
  quickBuild, setCameraView, frameAll, zoomIn, zoomOut, openWelcome, clearAll, addToAssetLibrary, clearAssetLibrary, renderAssetLibrary, insertAssetFromLibrary, loadAssetFromLibrary,
  centreBuildAtOrigin, pivotBuildToBase, toggleMergeExport, collectExportParts, mergedExportGroups, getPolyStats, bakeGizmoTransform,
  toggleCullExport, syncCullToggles, culledPartGroups, culledExportGroups, getMeshCullStats,
  setInstancingEnabled, rebuildInstancedLayer, markInstancesDirty,
  toggleOriginBase, exportOriginOffset, pivotStatus, gizmoSnapState, updateGizmoSnaps,
  buildPreflight, refreshExportPreview,
  buildManifest, exportManifest, buildCollisionOBJText, exportCollisionProxy, serializeImportedParts, loadImportedParts, rebuildGroups, groupIndexForBlock,
  buildProjectData, loadProjectData, addImportedPartFromData,
  setupLazyLibrary, lazyRenderAssetLibrary, ensureTemplatePreview, templatePreviewDataUrl, lazyLibraryState, markAssetLibraryDirty,
  restoreAutosave, restoreAutosaveAsync, autosave, pushHistory, getSlots, hydrateSlotsFromIdb,
  setBlockScale, syncBlockScaleUI,
  toggleOrtho,
  multiSelectionActive, beginMultiTransform, applyMultiTransform, endMultiTransform, attachSelectionGizmo,
  toggleMobileMulti, toggleMultiSelect, mobileSelection, nudgeSelection, rotateSelectionY, deleteSelectionMobile,
  setArrayAxis, arraySelected, cloneBlockAtWorld, updateArrayPreview, clearArrayPreview,
  setLiveMirror, setLiveArray, mobLiveMirror, mobLiveArray, applyModifierToSelection, modifierClonesOf, syncModifiers, rebuildModifiers,
  sculptSelected, extrudeFromOutline, booleanSelected, booleanUnion, booleanSubtract, booleanIntersect,
  startVertexEdit, startEdgeEdit, finishVertexEdit, vertexEditState, moveEditHandle, editableImportedCopy,
  startTexturePaint, finishTexturePaint, texturePaintState, texturePaintDab, texturePaintPixel, texturePaintUp, ensureMeshUVs, beginTextureStroke,
  isLocalTextureUrl, localTextureDataUrl, prepareTexturesForExport, adoptTextureUrl,
  clearMeasure, addMeasurePoint, measureDistance,
  saveProjectFile, loadProjectFile, handleProjectFile: handleProjectFileV3, handleImportOBJ, handleImportGLTF, handleImportRBLX, triggerImportOBJ, triggerImportGLTF, triggerImportRBLX,
  showExportPreview, exportRBXM, exportGLTF, exportOBJ, exportOBJWithMTL, exportOBJFallback, exportSTL, buildSTLBinary, exportScreenshot, shareBuild, renderOutliner, toggleBlockVisibility, toggleBlockLock, duplicateSingleBlock, isolateSelection, deleteSelectedOrAll, focusOutlinerSelection,
  buildOBJText, dataURLtoBlob, renderPreviewBlob, loadJSZip, bundleSafeName, bundlePlainText, buildBundleReadme, buildBundleZip, exportBundle,
  buildSharePayload, decodeShareCode, importShareCodeData, getShareCode, copyShareCode, importShareCode, loadFromHash,
  showShareQR, qrState, closeQrModal, copyShareLink, showQrCode, showP2PInviteQR, copyQrContent,
  webrtcHost, webrtcJoin, webrtcJoinPrompt, webrtcAcceptAnswer, webrtcAcceptPaste, webrtcJoinPaste, webrtcLeave, p2pState, p2pSendState, p2pApplyState, copyP2PCode,
  updateAmbientLight, updateDirectionalLight, resetLighting, toggleShadows, toggleEnv, applyEnvPreset, envState,
  addBlock, deleteBlock, selectBlock, deselectBlock, updateStats, raycaster, rendererCapability, toggleRendererPath,
  isTouchUI, tgActive, updateTouchGizmo,
  openRadialMenu, closeRadialMenu, radialAction, radialMenuState,
  currentExportProfile, profilePoint, setEngineContext
});
try{
  Object.defineProperty(window,'blocks',{get:()=>blocks, set:v=>{ blocks=v; }, configurable:true});
  Object.defineProperty(window,'selectedBlock',{get:()=>selectedBlock, configurable:true});
  Object.defineProperty(window,'selectedBlocks',{get:()=>selectedBlocks, configurable:true});
  Object.defineProperty(window,'groups',{get:()=>groups, set:v=>{ groups=v; }, configurable:true});
  Object.defineProperty(window,'groupObjects',{get:()=>groupObjects, configurable:true});
  Object.defineProperty(window,'scene',{get:()=>scene, configurable:true});
  Object.defineProperty(window,'camera',{get:()=>camera, configurable:true});
  Object.defineProperty(window,'multiPivot',{get:()=>multiPivot, configurable:true});
  Object.defineProperty(window,'transformControls',{get:()=>transformControls, configurable:true});
  Object.defineProperty(window,'renderer',{get:()=>renderer, configurable:true});
  Object.defineProperty(window,'csm',{get:()=>csm, configurable:true});
  Object.defineProperty(window,'materialCache',{get:()=>materialCache, configurable:true});
  Object.defineProperty(window,'geoCache',{get:()=>geoCache, configurable:true});
}catch(e){}

/* -- TUTORIAL SYSTEM ---------------------------------- */
const TUTORIALS = {
  cube: [
    { title: 'Welcome!', text: 'Let\'s build your first 3D object. A cube is the simplest shape in 3D.' },
    { title: 'Step 1', text: 'Make sure the <strong>Add</strong> tool is selected (left panel). Click anywhere on the grid to place a block.' },
    { title: 'Step 2', text: 'Switch to the <strong>Select</strong> tool and click your block. Notice the sliders on the right - you can change Width, Height, Depth.' },
    { title: 'Step 3', text: 'Try the <strong>Paint</strong> tool. Pick a colour, then click your block to recolour it.' },
    { title: 'Step 4', text: 'Try the <strong>Rotate</strong> buttons in the properties panel, or press <strong>R</strong> for the rotation gizmo.' },
    { title: 'Done!', text: 'You just built a 3D object! Try the <strong>Mirror</strong> tool or <strong>Ctrl+D</strong> to duplicate it.' }
  ],
  house: [
    { title: 'Build a House', text: 'We\'ll build a simple house using blocks. This teaches stacking and positioning.' },
    { title: 'Step 1', text: 'Click the grid to place a block. This is your foundation.' },
    { title: 'Step 2', text: 'Select the block, set Width=6, Height=3, Depth=5 in the properties. Pick a wall colour.' },
    { title: 'Step 3', text: 'Place another block on TOP of the first one (the ghost shows where). Set it to a roof colour, use the Wedge shape.' },
    { title: 'Step 4', text: 'Add a door: place a thin block (W=1.5, H=2, D=0.2) on the front face. Colour it brown.' },
    { title: 'Step 5', text: 'Add windows: place small blue blocks (W=1, H=1, D=0.2) on the front face.' },
    { title: 'Done!', text: 'Export your house! Try <strong>Export GLTF</strong> to open it in Blender, or <strong>Export RBLX</strong> for Roblox Studio.' }
  ],
  character: [
    { title: 'Simple Character', text: 'We\'ll build a basic humanoid character. This teaches grouping and symmetry.' },
    { title: 'Step 1', text: 'Place a block for the body (W=2, H=2, D=1). Pick a shirt colour.' },
    { title: 'Step 2', text: 'Place a block on top for the head (W=1.5, H=1.5, D=1.5). Pick a skin colour.' },
    { title: 'Step 3', text: 'Add arms: place thin blocks on each side (W=0.5, H=2, D=0.5). Use <strong>Mirror</strong> (X axis) to copy the left arm to the right!' },
    { title: 'Step 4', text: 'Add legs: place blocks below the body. Again use <strong>Mirror</strong> for symmetry.' },
    { title: 'Step 5', text: 'Add eyes: place tiny black blocks on the face (W=0.2, H=0.2, D=0.1).' },
    { title: 'Step 6', text: 'Select all parts (Ctrl+A), then click <strong>Group Selected</strong> to group them. Name it "Character".' },
    { title: 'Done!', text: 'You built a character! Try <strong>Ctrl+C / Ctrl+V</strong> to duplicate it, or animate it with the Animation panel.' }
  ]
};

let currentTutorial = null;
let currentStep = 0;

function startTutorial(name) {
  currentTutorial = TUTORIALS[name];
  currentStep = 0;
  showTutorialStep();
}

function showTutorialStep() {
  if (!currentTutorial || currentStep >= currentTutorial.length) {
    document.getElementById('tutorialStep').style.display = 'none';
    currentTutorial = null;
    toast('Tutorial complete!');
    return;
  }
  const step = currentTutorial[currentStep];
  const el = document.getElementById('tutorialStep');
  el.style.display = 'block';
  el.innerHTML = '<div style="font-weight:700;color:var(--accent3);margin-bottom:4px;">' + step.title + '</div>' +
    '<div>' + step.text + '</div>' +
    '<div style="margin-top:6px;display:flex;gap:4px;">' +
    '<button data-on="bTutPrev" style="padding:3px 8px;font-size:.7rem;background:rgba(255,255,255,.08);border:1px solid var(--border);border-radius:4px;color:var(--text);cursor:pointer;' + (currentStep === 0 ? 'display:none' : '') + '">&#x25C0; Back</button>' +
    '<button data-on="bTutNext" style="padding:3px 8px;font-size:.7rem;background:var(--accent3);color:#0f3460;border:none;border-radius:4px;cursor:pointer;font-weight:700;">' +
    (currentStep < currentTutorial.length - 1 ? 'Next &#x25B6;' : 'Finish &#x2713;') + '</button>' +
    '<button data-on="bTutClose" style="padding:3px 8px;font-size:.7rem;background:rgba(255,255,255,.05);border:1px solid var(--border);border-radius:4px;color:var(--muted);cursor:pointer;">Skip</button>' +
    '</div>';
}

/* -- MOBILE DRAWER SYSTEM ---------------------------------- */
(function(){
  var currentTab = 'tools';
  var drawerOpen = false;

  window.mobTab = function(tab) {
    var drawer = document.getElementById('mobDrawer');
    // If same tab tapped again ? toggle close
    if (currentTab === tab && drawerOpen) {
      mobClose(); return;
    }
    currentTab = tab;
    drawerOpen = true;

    // Activate tab button
    document.querySelectorAll('.mob-tab').forEach(function(t){t.classList.remove('active');});
    var btn = document.getElementById('mtab-' + tab);
    if (btn) btn.classList.add('active');

    // Show correct panel
    ['tools','colour','shape','layers','props','actions'].forEach(function(p){
      var el = document.getElementById('mob-panel-' + p);
      if (el) el.style.display = p === tab ? '' : 'none';
    });

    drawer.classList.add('open');
    document.body.classList.add('bl-drawer-open');

    // Sync prop sliders when opening edit panel
    if (tab === 'props') syncMobProps();

    // Sync the layer list when opening it
    if (tab === 'layers' && typeof window.renderMobLayers === 'function') window.renderMobLayers();

    // Sync save slots when opening actions
    if (tab === 'actions') syncMobSaveSlots();
  };

  window.mobClose = function() {
    drawerOpen = false;
    document.getElementById('mobDrawer').classList.remove('open');
    document.body.classList.remove('bl-drawer-open');
    document.querySelectorAll('.mob-tab').forEach(function(t){t.classList.remove('active');});
  };

  window.mobSetTool = function(tool) {
    setTool(tool); // call existing function
    // Sync mob tool buttons
    document.querySelectorAll('.mob-tool-btn:not([data-on="toggleMobileMulti"])').forEach(function(b){b.classList.remove('active');});
    var btn = document.querySelector('[data-mob-tool="'+tool+'"]');
    if (btn) btn.classList.add('active');
    // Update tab icon hint
    var icons = {add:'➕',paint:'🎨',move:'✋',resize:'↔️',delete:'🗑️',select:'👆'};
    var tabEl = document.getElementById('mtab-tools');
    if (tabEl) tabEl.querySelector('.mt-ico').textContent = icons[tool] || '⚙️';
    mobClose();
  };

  window.mobSetShape = function(shape) {
    setShape(shape); // call existing function
    document.querySelectorAll('.mob-shape-btn').forEach(function(b){b.classList.remove('selected');});
    var btn = document.querySelector('[data-mob-shape="'+shape+'"]');
    if (btn) btn.classList.add('selected');
    mobClose();
  };

  // The mobile Layers tab mirrors the desktop list. Every row selects one
  // block by id, so a wedge or any other part behind another can be picked.
  var MOB_SHAPE_ICON = { box:'🟦', cylinder:'🛢️', sphere:'🔵', cone:'🔶', pyramid:'🔺', wedge:'📐', flat:'◻️', imported:'📦' };
  window.renderMobLayers = function() {
    var list = document.getElementById('mobLayersList');
    var empty = document.getElementById('mobLayersEmpty');
    if (!list) return;
    var all = (window.blocks || blocks || []).slice().reverse();
    list.innerHTML = '';
    if (!all.length) { if (empty) empty.style.display = ''; return; }
    if (empty) empty.style.display = 'none';
    all.forEach(function(mesh) {
      var d = mesh.userData || {};
      var id = d.blockId;
      if (!id) return;
      var isSel = (window.selectedBlock && window.selectedBlock === mesh) ||
        (window.selectedBlocks || []).indexOf(mesh) !== -1;
      var name = d.blockName || ((SHAPE_LABELS[d.shape] || d.shape || 'Block') + ' · ' + (d.colour || ''));
      var row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('data-on', 'mobSelectLayer');
      row.setAttribute('data-on-args', 's:' + encodeURIComponent(id));
      row.setAttribute('data-on-plain', '');
      row.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;padding:8px 9px;border-radius:9px;cursor:pointer;text-align:left;font:inherit;' +
        'border:1px solid ' + (isSel ? 'rgba(0,212,170,.45)' : 'var(--border)') + ';' +
        'background:' + (isSel ? 'rgba(0,212,170,.14)' : 'rgba(255,255,255,.04)') + ';color:var(--text);' +
        'opacity:' + (d.hidden ? '.45' : '1') + ';';
      row.innerHTML = '<span style="width:12px;height:12px;border-radius:3px;flex-shrink:0;background:' + escapeHTML(d.colour || '#888') + ';border:1px solid rgba(255,255,255,.2);display:inline-block;"></span>' +
        '<span style="font-size:.9rem;flex-shrink:0;">' + (MOB_SHAPE_ICON[d.shape] || '🟦') + '</span>' +
        '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.78rem;">' + escapeHTML(name) + '</span>' +
        (d.hidden ? '<span style="font-size:.62rem;color:var(--muted);">hidden</span>' : '') +
        (d.locked ? '<span style="font-size:.62rem;color:var(--accent2);">locked</span>' : '');
      list.appendChild(row);
    });
  };

  window.mobSelectLayer = function(id) {
    var mesh = (window.blocks || blocks || []).find(function(b) { return b.userData && b.userData.blockId === id; });
    if (!mesh) return;
    if (mesh.userData.locked) { toast('Locked - unlock it in Layers first'); return; }
    selectedBlocks = [mesh];
    selectBlock(mesh);
    updateMultiHighlights();
    if (typeof scheduleOutlinerRender === 'function') scheduleOutlinerRender();
    mobClose();
  };

  function syncMobProps() {
    var pp = document.getElementById('propPanel');
    var hasBlock = pp && pp.style.display !== 'none';
    document.getElementById('mob-no-selection').style.display = hasBlock ? 'none' : '';
    document.getElementById('mob-prop-controls').style.display = hasBlock ? '' : 'none';
    if (!hasBlock) return;
    if (selectedBlock && selectedBlock.userData.isImported) return;
    // Sync block name
    var nameInput = document.getElementById('mobPropBlockName');
    if (nameInput && selectedBlock) nameInput.value = selectedBlock.userData.blockName || '';
    ['W','H','D','Rot','RotX','RotZ'].forEach(function(prop){
      var src = document.getElementById('prop'+prop);
      var dst = document.getElementById('mobProp'+prop);
      var val = document.getElementById('mobProp'+prop+'Val');
      if (src && dst) { dst.value = src.value; }
      if (val && src) { val.textContent = src.value; }
    });
    var yv = document.getElementById('propYVal');
    var myv = document.getElementById('mobPropYVal');
    if (yv && myv) myv.textContent = yv.textContent;
  }

  // Keep mob prop panel in sync when block is selected
  var origSelectBlock = window.selectBlock;
  if (origSelectBlock) {
    window.selectBlock = function(mesh) {
      origSelectBlock.apply(this, arguments);
      syncMobProps();
    };
  }

  function syncMobSaveSlots() {
    // Clone save slots into mobile panel
    var src = document.getElementById('saveSlots');
    var dst = document.getElementById('mobSaveSlots');
    if (src && dst) dst.innerHTML = src.innerHTML;
  }

  // Build mobile colour grid once page is ready
  function buildMobColours() {
    var src = document.getElementById('colourGrid');
    var safe = document.getElementById('colourSafeGrid');
    var dst = document.getElementById('mobColourGrid');
    if (!src || !dst) { setTimeout(buildMobColours, 200); return; }
    // Clone swatches (including the colourblind-safe row) and re-wire onclick
    dst.innerHTML = '';
    [src, safe].forEach(function(grid){
      if (!grid) return;
      grid.querySelectorAll('.colour-swatch').forEach(function(sw){
        var clone = sw.cloneNode(true);
        clone.className = clone.className.replace('colour-swatch','mob-colour-swatch');
        var col = sw.style.background;
        clone.onclick = function(){
          // Set colour via existing function
          var hex = rgbToHex(col) || col;
          currentColour = hex;
          document.querySelectorAll('.mob-colour-swatch').forEach(function(s){s.classList.remove('selected');});
          clone.classList.add('selected');
          document.querySelectorAll('.colour-swatch').forEach(function(s){
            s.classList.toggle('selected', s.style.background === col);
          });
          mobClose();
        };
        dst.appendChild(clone);
      });
    });
  }

  function rgbToHex(rgb){
    var m = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!m) return null;
    return '#'+[1,2,3].map(function(i){return parseInt(m[i]).toString(16).padStart(2,'0');}).join('');
  }

  // Tap outside drawer to close
  document.addEventListener('touchstart', function(e){
    if (!drawerOpen) return;
    var drawer = document.getElementById('mobDrawer');
    var toolbar = document.getElementById('mobToolbar');
    if (!drawer.contains(e.target) && !toolbar.contains(e.target)) mobClose();
  }, {passive:true});

  // Init after scene builds colour palette
  setTimeout(buildMobColours, 800);
  setTimeout(syncMobSaveSlots, 800);

})();
// expose tutorial + mobile globals (now inside same module)
Object.assign(window, { startTutorial, showTutorialStep, mobTab: window.mobTab, mobClose: window.mobClose, mobSetTool: window.mobSetTool, mobSetShape: window.mobSetShape });
// A1682: module scope hides these from the data-on delegate; expose them like the rest.
Object.assign(window, { toggleKidMode, startChallenge, startChallengeTimer, mobCopy, mobPaste, remixTemplate });

// --- Delegate wrappers (replaces inline onclick/oninput handlers) ---
function _mobPropSync(prop, v) { updateProp(prop, v); var el = document.getElementById('prop' + prop.charAt(0).toUpperCase() + prop.slice(1)); if (el) el.value = v; }
function _mobMatSync(prop, v) { updateMaterial(prop, v); var el = document.getElementById('prop' + prop.charAt(0).toUpperCase() + prop.slice(1)); if (el) el.value = v; }
Object.assign(window, {
  exportPreviewRBXM:  function() { showExportPreview('rbxm', exportRBXM); },
  exportPreviewGLTF:  function() { showExportPreview('gltf', exportGLTF); },
  exportPreviewOBJMTL:function() { showExportPreview('objmtl', exportOBJWithMTL); },
  exportPreviewOBJ:   function() { showExportPreview('obj', exportOBJ); },
  restoreRecovery: restoreRecovery,
  discardRecovery: discardRecovery,
  peekAutosave: peekAutosave,
  showRecoveryPrompt: showRecoveryPrompt,
  openWelcome: openWelcome,
  onMobCustomColour:  function(v) { setCustomColour(v); document.getElementById('customColour').value = v; },
  onMobPropW:    function(v) { _mobPropSync('w', v); },
  onMobPropH:    function(v) { _mobPropSync('h', v); },
  onMobPropD:    function(v) { _mobPropSync('d', v); },
  onMobPropRotX: function(v) { _mobPropSync('rotX', v); },
  onMobPropRot:  function(v) { _mobPropSync('rot', v); },
  onMobPropRotZ: function(v) { _mobPropSync('rotZ', v); },
  onMobMatMetallic:  function(v) { _mobMatSync('metallic', v); },
  onMobMatRoughness: function(v) { _mobMatSync('roughness', v); },
  onMobMatOpacity:   function(v) { _mobMatSync('opacity', v); },
  mobCamView:    function(view) { setCameraView(view); window.mobClose(); },
  mobFrameAll:   function() { frameAll(); window.mobClose(); },
  mobShareBuild: function() { shareBuild(); window.mobClose(); },
  mobExportBundle: function() { exportBundle(); window.mobClose(); },
  mobCopyShareCode: function() { copyShareCode(); window.mobClose(); },
  mobImportShareCode: function() { importShareCode(); window.mobClose(); },
  mobQuickBuild: function(name) { quickBuild(name); window.mobClose(); },
  mobArrayX: function() { setArrayAxis('x'); arraySelected(); window.mobClose(); },
  nudgeXMinus: function() { nudgeSelection(-nudgeStep(), 0, 0); },
  nudgeXPlus: function() { nudgeSelection(nudgeStep(), 0, 0); },
  nudgeYMinus: function() { nudgeSelection(0, -nudgeStep(), 0); },
  nudgeYPlus: function() { nudgeSelection(0, nudgeStep(), 0); },
  nudgeZMinus: function() { nudgeSelection(0, 0, -nudgeStep()); },
  nudgeZPlus: function() { nudgeSelection(0, 0, nudgeStep()); },
  rotateSelectionY: rotateSelectionY,
  deleteSelectionMobile: deleteSelectionMobile
});

// Restore the learner's chosen scene look once the scene is ready.
setTimeout(function () {
  try {
    const saved = localStorage.getItem('buildlab_env');
    if (saved && ENV_PRESETS[saved]) applyEnvPreset(saved);
  } catch (e) {}
}, 800);

// --- Ember guide for BuildLab (Create sidekick) ---
(function(){
  function emberBuildLabInit(){
    if(!window.EmberGuide) return setTimeout(emberBuildLabInit, 400);
    EmberGuide.init({
      id:'buildlab',
      steps:[
        {target:'.tools', title:'Tools', text:'Add places blocks, Paint recolours, Move/Resize use the gizmo, Select groups them. Try Tab to cycle. Start with Add + click the grid.', fallback:['#left-panel']},
        {target:'.colour-grid', title:'Colour & Shape', text:'Pick a colour then a shape: Block, Cylinder, Sphere, Cone, Wedge, Plate. Your choices apply to the next block you place.', fallback:['#left-panel']},
        {target:'.template-grid', title:'Start with a Template', text:'15 game-ready templates - Robot, House, Castle, Car etc. Tap one, it loads instantly. Then repaint or resize to make it yours.', fallback:['#right-panel']},
        {target:'#viewport', title:'3D View', text:'Left-click grid to place. Right-drag to orbit, scroll to zoom, middle-drag to pan. Shift-drag to box-select. Press F to frame all.'},
        {target:'#right-panel details', title:'Save & Export', text:'Saves stay in this browser (no account). Export RBXM for Roblox, GLTF for Blender/Unreal, OBJ+MTL for everything. Share copies a link.'},
        {target:'#right-panel', title:'QoL fixes & tips', text:'Fixed: templates now sit flush on ground, House roof is a clean A-frame, Tower pillars full-height, Robot/Tree/Chair legs no longer float, Car wheels on ground, auto-ground snaps every template. Tip: use Snap Grid 0.25 for fine detail, mirror on X for symmetry.'}
      ]
    });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', emberBuildLabInit);
  else emberBuildLabInit();
})();

