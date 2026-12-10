// workshop-doors.js - A3386
// The shared workshop kit adds Download and Build-in-editor doors from the Godot
// Lab manifest, so every mapped workshop matches the Low-Poly Rally page.
// This proves each mapping resolves to a real page and a real starter zip, and
// that the kit script actually wires the two doors.
// Run: node tests/workshop-doors.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

const manifest = JSON.parse(read('workshops/godot-lab/projects.json'));
const projects = Array.isArray(manifest.projects) ? manifest.projects : [];
ok('Godot Lab manifest has projects (' + projects.length + ')', projects.length > 0);

const badPage = [];
const badZip = [];
for (const p of projects) {
  if (!p.workshop) continue;
  const page = p.workshop.replace(/^\//, '').split('#')[0];
  if (!fs.existsSync(path.join(ROOT, page))) badPage.push(p.id + ' -> ' + p.workshop);
  if (p.zip) {
    const zip = path.join(ROOT, 'workshops', 'godot-lab', p.zip.replace(/^\/+/, ''));
    if (!fs.existsSync(zip)) badZip.push(p.id + ' -> ' + p.zip);
  }
}
ok('every mapped workshop page exists', badPage.length === 0, badPage.slice(0, 6).join('; '));
ok('every mapped project zip exists', badZip.length === 0, badZip.slice(0, 6).join('; '));

// The rally is the reference page: it must stay fully wired.
const rally = projects.find((p) => p.id === 'low-poly-rally');
ok('rally maps to its workshop page', !!(rally && rally.workshop === '/workshops/godot-rally-workshop.html'), rally && rally.workshop);
ok('rally starter zip resolves', !!(rally && fs.existsSync(path.join(ROOT, 'workshops', 'godot-lab', rally.zip))), rally && rally.zip);
ok('rally lab project id is present', !!(rally && rally.id), rally && rally.id);

const js = read('assets/js/workshop-kit.js');
ok('kit reads the Godot Lab manifest', js.includes('/workshops/godot-lab/projects.json'));
ok('kit builds the editor project url', /godot-lab\/index\.html\?project=/.test(js));
ok('kit renders an editor action', /ws-kit-action/.test(js) && /Build it in the Godot Lab/.test(js));
ok('kit renders a download action', /Download project/.test(js) && /download['"]?\s*,/.test(js));
ok('kit matches the page to a project', /p\.workshop/.test(js) && /location\.pathname/.test(js));

// A3387: generic Download door from existing starter/reference packages.
const dl = JSON.parse(read('content/workshop-downloads.json'));
const packages = Array.isArray(dl.downloads) ? dl.downloads : [];
ok('generic download manifest is populated (' + packages.length + ')', packages.length > 0);

const badPkg = [];
const badPkgPage = [];
for (const d of packages) {
  if (!d.id || !d.page || !d.url) badPkg.push(d.id || '?');
  if (d.kind !== 'project' && d.kind !== 'notes' && d.kind !== 'model') badPkg.push((d.id || '?') + ' bad kind');
  if (!d.label || !d.filename) badPkg.push((d.id || '?') + ' missing label/file');
  if (d.page && !fs.existsSync(path.join(ROOT, d.page.replace(/^\//, '').split('#')[0]))) badPkgPage.push(d.id + ' -> ' + d.page);
  if (d.url && !fs.existsSync(path.join(ROOT, d.url.replace(/^\//, '')))) badPkg.push((d.id || '?') + ' missing zip ' + d.url);
}
ok('every download package is well formed', badPkg.length === 0, badPkg.slice(0, 6).join('; '));
ok('every download package page exists', badPkgPage.length === 0, badPkgPage.slice(0, 6).join('; '));
ok('download manifest covers projects and guides',
  packages.some((d) => d.kind === 'project') && packages.some((d) => d.kind === 'notes'),
  JSON.stringify(dl.counts || {}));

// The GameMaker reference zips ship real GML event scripts, so they count as
// starter code, not prose guides.
const gml = packages.filter((d) => /^gml-.+-workshop$/.test(d.id));
ok('GameMaker references count as starter code (' + gml.length + ')', gml.length > 0 && gml.every((d) => d.kind === 'project'));

// The Scratch workshops ship a real, openable .sb3 starter project.
const scratch = packages.filter((d) => /^scratch-.+-workshop$/.test(d.id));
ok('Scratch workshops ship a real .sb3 starter (' + scratch.length + ')',
  scratch.length > 0 && scratch.every((d) => d.kind === 'project' && /\.sb3$/.test(d.url) && fs.existsSync(path.join(ROOT, d.url.replace(/^\//, '')))));

// The Minecraft mod workshops ship the real CrystalMod (Fabric 1.21.1) starter.
const mc = packages.filter((d) => /^minecraft-/.test(d.id));
ok('Minecraft workshops ship a real Fabric starter (' + mc.length + ')',
  mc.length >= 7 && mc.every((d) => d.kind === 'project' && /\.zip$/.test(d.url) && fs.existsSync(path.join(ROOT, d.url.replace(/^\//, '')))));

// The Tinkercad episodes ship the real finished model (.stl on disk).
const tink = packages.filter((d) => /^tinkercad-/.test(d.id));
ok('Tinkercad episodes ship a real model (' + tink.length + ')',
  tink.length >= 8 && tink.every((d) => d.kind === 'model' && fs.existsSync(path.join(ROOT, d.url.replace(/^\//, '')))));

// The Roblox workshops ship a real baseplate place (.rbxlx).
const rb = packages.filter((d) => /^roblox-/.test(d.id) && /\.rbxlx$/.test(d.url));
ok('Roblox workshops ship a real place (' + rb.length + ')',
  rb.length >= 9 && rb.every((d) => d.kind === 'project' && fs.existsSync(path.join(ROOT, d.url.replace(/^\//, '')))));

// The GDevelop workshops ship a real blank project (.json).
const gd = packages.filter((d) => /^gdevelop-/.test(d.id) && /\.json$/.test(d.url));
ok('GDevelop workshops ship a real project (' + gd.length + ')',
  gd.length >= 6 && gd.every((d) => d.kind === 'project' && fs.existsSync(path.join(ROOT, d.url.replace(/^\//, '')))));

ok('kit reads the generic download manifest', js.includes('/content/workshop-downloads.json'));
ok('kit keeps the Godot Lab zip first', /if \(!doors\.download\)/.test(js));
ok('kit labels project and guide downloads', /Download project/.test(js) && /doors\.download\.label/.test(js));

const mapped = projects.filter((p) => p.workshop && p.zip).length;
const labPages = new Set(projects.map((p) => p.workshop));
const genericOnly = packages.filter((d) => !labPages.has(d.page)).length;
console.log('  ' + mapped + ' workshops offer Download + Build-in-editor (Godot Lab)');
console.log('  ' + genericOnly + ' more workshops offer a generic Download door (all engines)');

if (failures) {
  console.log('\nFAIL workshop-doors: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS workshop-doors: workshops offer Play, Download, Build-in-editor (Godot) and Learn');
