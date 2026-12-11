/* JVExporter, shared 3D export for every JVDS 3D builder.
   Loaded as ../workshops/jv-exporter.js from workshops/*-builder.html.

   HOUSE RULE, taken from the learners: whatever they built on the page is what
   they get. So this module never silently rescales, re-pivots, merges or
   renames anything. It bakes the world transform the builder authored, keeps
   the part names the builder gave its meshes, and writes the builder's native
   units into the file. The two things it will change are opt-in and labelled:
     pivotToBase  moves the model so it sits on min-Y = 0 (translation only)
     units        only ever used as a label, never as a conversion factor

   Formats: OBJ (+MTL), GLB, STL (ASCII), FBX (ASCII 7.4).
   Axes: the data is Y-up (Three.js native) by default and every writer declares
   that, so no importer rotates the model. An engine profile (Unreal, Roblox,
   Godot, Unity) is the one opt-in exception: it bakes the engine's unit scale
   and, for Unreal, a Z-up rotation, and says so in the file header. The default
   "generic" profile changes nothing and keeps UnitScaleFactor at 1.0 so FBX
   matches OBJ and GLB scale exactly instead of FBX's usual cm.
*/
(function (global) {
  'use strict';

  /* ---------- small helpers ---------- */

  function round(n, p) {
    var f = Math.pow(10, p);
    var v = Math.round(n * f) / f;
    if (Object.is) { if (Object.is(v, -0)) v = 0; }
    else if (v === 0) { v = 0; }
    return v;
  }

  // Shortest sensible text for an FBX/OBJ number: fixed precision, no trailing
  // zeros, no exponent. Keeps ASCII FBX from doubling in size for nothing.
  function num(n, p) {
    if (!isFinite(n)) n = 0;
    var s = round(n, p === undefined ? 5 : p).toFixed(p === undefined ? 5 : p);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }

  function safeName(s, fallback) {
    var t = String(s == null ? '' : s).replace(/[\r\n\t"]+/g, ' ').replace(/\s+/g, '_').trim();
    if (!t) t = fallback || 'part';
    return t;
  }

  function fileSafe(s, fallback) {
    var t = String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return t || (fallback || 'model');
  }

  function colOf(mat) {
    if (!mat) return { r: 0.5, g: 0.5, b: 0.5, opacity: 1, metalness: 0, roughness: 0.6, transparent: false };
    var c = mat.color;
    return {
      r: c ? c.r : 0.5,
      g: c ? c.g : 0.5,
      b: c ? c.b : 0.5,
      opacity: mat.opacity != null ? mat.opacity : 1,
      metalness: mat.metalness != null ? mat.metalness : 0,
      roughness: mat.roughness != null ? mat.roughness : 0.6,
      transparent: !!mat.transparent
    };
  }

  /* ---------- engine export profiles ----------
     A profile only ever changes two things, and both are labelled in the file:
       1. the unit scale baked into the vertices, converting the authoring unit
          (metres, or millimetres for the 3D-print builders) into the engine's
          unit: Unreal centimetres, Roblox studs, Godot/Unity metres;
       2. the up axis, so a Z-up engine (Unreal) gets a Z-up model without the
          learner rotating anything.
     The default "generic" profile changes nothing, so a plain export stays
     exactly what it always was. */

  var PROFILES = [
    { id: 'generic', label: 'As built (any engine)', engine: 'Any engine',      target: null,   axis: 'y' },
    { id: 'roblox',  label: 'Roblox (studs)',        engine: 'Roblox Studio',   target: 'studs', axis: 'y' },
    { id: 'unreal',  label: 'Unreal (cm, Z-up)',     engine: 'Unreal Engine',   target: 'cm',   axis: 'z' },
    { id: 'godot',   label: 'Godot (metres)',        engine: 'Godot',           target: 'm',    axis: 'y' },
    { id: 'unity',   label: 'Unity (metres)',        engine: 'Unity',           target: 'm',    axis: 'y' }
  ];

  var TARGET_METRES = { m: 1, cm: 0.01, mm: 0.001, studs: 0.28 };
  var TARGET_LABEL = { m: 'metres', cm: 'centimetres', mm: 'millimetres', studs: 'studs' };

  function profileById(id) {
    for (var i = 0; i < PROFILES.length; i++) if (PROFILES[i].id === id) return PROFILES[i];
    return PROFILES[0];
  }

  // Scale from the authoring unit to the profile's target unit. Generic = 1.
  function profileScale(profile, authoredUnit) {
    if (!profile || !profile.target) return 1;
    var from = TARGET_METRES[authoredUnit] || 1;
    var to = TARGET_METRES[profile.target] || 1;
    return from / to;
  }

  /* ---------- collect ----------
     Walks the builder's group, bakes matrixWorld into a clone of each geometry
     and returns flat triangle data. Nothing is moved or resized. */

  function collect(root, opts) {
    opts = opts || {};
    if (!root) throw new Error('JVExporter: nothing built yet.');
    var units = opts.units === 'mm' ? 'mm' : 'm';
    var profile = opts.profile ? profileById(opts.profile) : PROFILES[0];
    // opts.name is the name the learner typed, so it has to win over the
    // group name, which is only an internal label like "castle".
    var model = (opts.name || root.name || 'model');

    var parts = [];
    var min = [Infinity, Infinity, Infinity];
    var max = [-Infinity, -Infinity, -Infinity];
    var tris = 0, verts = 0;

    root.updateWorldMatrix(true, true);

    root.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      // Skip anything the builder itself has flagged as not part of the model
      // (helper grids, ground planes, glow shells used only for the preview).
      if (node.userData && node.userData.jvExcludeFromExport) return;

      var g = node.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(node.matrixWorld);

      var pos = g.attributes.position;
      var nor = g.attributes.normal;
      var uv = g.attributes.uv || null;
      var idx = g.index;

      // Flatten to triangles. Three's primitives are already triangles; if a
      // builder ever hands us a polygon we fan it rather than emit garbage.
      var ti = [];
      if (idx) {
        for (var i = 0; i < idx.count; i++) ti.push(idx.getX(i));
        if (ti.length % 3 !== 0) ti = fanTriangles(pos.count);
      } else {
        ti = fanTriangles(pos.count);
      }

      var P = new Float32Array(ti.length * 3);
      var N = new Float32Array(ti.length * 3);
      var U = new Float32Array(ti.length * 2);
      var hasUV = !!uv;
      for (var t = 0; t < ti.length; t++) {
        var vi = ti[t];
        var x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi);
        P[t * 3] = x; P[t * 3 + 1] = y; P[t * 3 + 2] = z;
        N[t * 3] = nor.getX(vi); N[t * 3 + 1] = nor.getY(vi); N[t * 3 + 2] = nor.getZ(vi);
        if (hasUV) { U[t * 2] = uv.getX(vi); U[t * 2 + 1] = uv.getY(vi); }
        if (x < min[0]) min[0] = x; if (x > max[0]) max[0] = x;
        if (y < min[1]) min[1] = y; if (y > max[1]) max[1] = y;
        if (z < min[2]) min[2] = z; if (z > max[2]) max[2] = z;
      }

      var mat = node.material;
      if (Array.isArray(mat)) mat = mat[0];
      var col = colOf(mat);

      parts.push({
        name: safeName(node.name, 'part_' + parts.length),
        authored: !!(node.name && String(node.name).trim()),
        P: P, N: N, U: U, hasUV: hasUV,
        colour: col
      });
      tris += ti.length / 3;
      verts += pos.count;
      g.dispose();
    });

    if (!parts.length) throw new Error('JVExporter: no mesh parts found in the build.');

    // Apply the engine profile: scale each vertex into the engine's unit and,
    // for Z-up engines, rotate Y-up to Z-up (a proper rotation, so the model is
    // never mirrored). The default profile does neither, so nothing changes.
    var scale = profileScale(profile, units);
    var axis = profile && profile.axis === 'z' ? 'z' : 'y';
    if (scale !== 1 || axis === 'z') {
      min = [Infinity, Infinity, Infinity];
      max = [-Infinity, -Infinity, -Infinity];
      for (var pi = 0; pi < parts.length; pi++) {
        var pt = parts[pi];
        for (var vi = 0; vi < pt.P.length; vi += 3) {
          var px = pt.P[vi] * scale, py = pt.P[vi + 1] * scale, pz = pt.P[vi + 2] * scale;
          var ox, oy, oz;
          if (axis === 'z') { ox = px; oy = -pz; oz = py; }
          else { ox = px; oy = py; oz = pz; }
          pt.P[vi] = ox; pt.P[vi + 1] = oy; pt.P[vi + 2] = oz;
          if (ox < min[0]) min[0] = ox; if (ox > max[0]) max[0] = ox;
          if (oy < min[1]) min[1] = oy; if (oy > max[1]) max[1] = oy;
          if (oz < min[2]) min[2] = oz; if (oz > max[2]) max[2] = oz;
        }
        if (axis === 'z') {
          for (var ni = 0; ni < pt.N.length; ni += 3) {
            var nx = pt.N[ni], ny = pt.N[ni + 1], nz = pt.N[ni + 2];
            pt.N[ni] = nx; pt.N[ni + 1] = -nz; pt.N[ni + 2] = ny;
          }
        }
      }
    }

    var size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    var centre = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];

    // Opt-in only. Translation, never scale, so the model keeps its proportions.
    var offset = [0, 0, 0];
    if (opts.pivotToBase) offset = [-centre[0], -min[1], -centre[2]];

    var outUnit = profile.target ? profile.target : units;

    return {
      name: model,
      fileBase: fileSafe(model, 'model'),
      units: outUnit,
      unitLabel: profile.target ? TARGET_LABEL[profile.target] : (units === 'mm' ? 'millimetres' : 'metres'),
      authoredUnits: units,
      profile: profile.id,
      engine: profile.engine,
      axis: axis,
      pivotToBase: !!opts.pivotToBase,
      offset: offset,
      parts: parts,
      min: min, max: max, size: size, centre: centre,
      stats: { parts: parts.length, triangles: tris, vertices: verts, named: parts.filter(function (p) { return p.authored; }).length }    };
  }

  function fanTriangles(count) {
    var out = [];
    for (var i = 0; i + 2 < count; i += 3) out.push(i, i + 1, i + 2);
    return out;
  }

  function applyOffset(m, i, offset) {
    return m[i] + offset[0] + ' ' + (m[i + 1] + offset[1]) + ' ' + (m[i + 2] + offset[2]);
  }

  function header(model, tool) {
    return [
      '; Exported from ' + tool + ' on jvdesignstudio.co.uk',
      '; Model: ' + model.name,
      '; Units: ' + model.unitLabel + ' (1 unit = 1 ' + model.units + ')',
      '; Engine profile: ' + model.engine + ' \u00b7 ' + (model.axis === 'z' ? 'Z-up' : 'Y-up') +
        (model.profile === 'generic' ? ' (as built)' : ' (converted from the page for this engine)'),
      '; Pivot: ' + (model.pivotToBase ? 'moved to base centre (chosen at export)' : 'as built on the page'),
      '; Triangles: ' + model.stats.triangles + ' across ' + model.stats.parts + ' parts',
      '; Nothing was rescaled, merged or renamed beyond the unit/axis conversion your engine profile asked for.'
    ].join('\n') + '\n';
  }

  /* ---------- OBJ + MTL ---------- */

  function obj(model, tool) {
    var name = model.fileBase;
    var out = header(model, tool || 'the 3D builder');
    out += 'mtllib ' + name + '.mtl\n';

    var mtl = header(model, tool || 'the 3D builder');
    var matName = {};
    var matList = [];
    var vOff = 1;

    for (var p = 0; p < model.parts.length; p++) {
      var part = model.parts[p];
      var c = part.colour;
      var key = [c.r, c.g, c.b, c.opacity].join(',');
      if (!matName[key]) {
        var mn = 'mat_' + matList.length;
        matName[key] = mn;
        matList.push({ name: mn, c: c });
      }

      var corners = part.P.length / 3;
      out += '\no ' + part.name + '\ng ' + part.name + '\nusemtl ' + matName[key] + '\n';
      for (var v = 0; v < corners; v++) {
        out += 'v ' + applyOffset(part.P, v * 3, model.offset) + '\n';
      }
      if (part.hasUV) {
        for (var u = 0; u < corners; u++) {
          out += 'vt ' + num(part.U[u * 2]) + ' ' + num(part.U[u * 2 + 1]) + '\n';
        }
      }
      for (var w = 0; w < corners; w++) {
        out += 'vn ' + num(part.N[w * 3]) + ' ' + num(part.N[w * 3 + 1]) + ' ' + num(part.N[w * 3 + 2]) + '\n';
      }
      // P is already flattened to triangle corners, so step three at a time.
      for (var f = 0; f + 2 < corners; f += 3) {
        var a = f + vOff, b = f + 1 + vOff, cc = f + 2 + vOff;
        out += part.hasUV
          ? 'f ' + a + '/' + a + '/' + a + ' ' + b + '/' + b + '/' + b + ' ' + cc + '/' + cc + '/' + cc + '\n'
          : 'f ' + a + '//' + a + ' ' + b + '//' + b + ' ' + cc + '//' + cc + '\n';
      }
      vOff += corners;
    }

    for (var mi = 0; mi < matList.length; mi++) {
      var m = matList[mi], cc2 = m.c;
      mtl += '\nnewmtl ' + m.name + '\n';
      mtl += 'Kd ' + num(cc2.r, 4) + ' ' + num(cc2.g, 4) + ' ' + num(cc2.b, 4) + '\n';
      mtl += 'Ka 0 0 0\n';
      mtl += 'Ks ' + num(0.15 + cc2.metalness * 0.4, 3) + ' ' + num(0.15 + cc2.metalness * 0.4, 3) + ' ' + num(0.15 + cc2.metalness * 0.4, 3) + '\n';
      mtl += 'Ns ' + num(Math.max(1, Math.round((1 - cc2.roughness) * 220)), 0) + '\n';
      mtl += 'Ni 1.45\n';
      mtl += 'illum 2\n';
      if (cc2.opacity < 1) mtl += 'd ' + num(cc2.opacity, 4) + '\n';
    }

    return { obj: out, mtl: mtl, name: name + '.obj', mtlName: name + '.mtl' };
  }

  /* ---------- framework-free mesh input (canvas builders) ----------
     Voxel Studio and the 3D World Builder draw with canvas-2D and never load
     Three.js, so they cannot hand collect() a live scene graph. fromParts takes
     plain triangle parts ({ name, positions:[x,y,z,...], colour }) and runs the
     same unit / axis / pivot pass collect() uses, so every builder exports the
     same way. Normals are computed flat per triangle. */

  function fromParts(parts, opts) {
    opts = opts || {};
    if (!parts || !parts.length) throw new Error('JVExporter: nothing built yet.');
    var units = opts.units === 'mm' ? 'mm' : 'm';
    var profile = opts.profile ? profileById(opts.profile) : PROFILES[0];
    var model = (opts.name || 'model');
    var prepped = [];
    var tris = 0, verts = 0;
    var min = [Infinity, Infinity, Infinity];
    var max = [-Infinity, -Infinity, -Infinity];

    for (var i = 0; i < parts.length; i++) {
      var src = parts[i];
      var pos = src.positions || src.P || [];
      if (pos.length < 9) continue;
      var n = pos.length - (pos.length % 9);
      var P = new Float32Array(n), N = new Float32Array(n);
      var us = src.uvs || null;
      var corners = n / 3;
      var U = (us && us.length >= corners * 2) ? new Float32Array(corners * 2) : null;
      if (U) { for (var uu = 0; uu < corners * 2; uu++) U[uu] = us[uu]; }
      for (var t = 0; t < n; t += 9) {
        var ax = pos[t], ay = pos[t + 1], az = pos[t + 2];
        var bx = pos[t + 3], by = pos[t + 4], bz = pos[t + 5];
        var cx = pos[t + 6], cy = pos[t + 7], cz = pos[t + 8];
        var ux = bx - ax, uy = by - ay, uz = bz - az;
        var vx = cx - ax, vy = cy - ay, vz = cz - az;
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len; ny /= len; nz /= len;
        P[t] = ax; P[t + 1] = ay; P[t + 2] = az;
        P[t + 3] = bx; P[t + 4] = by; P[t + 5] = bz;
        P[t + 6] = cx; P[t + 7] = cy; P[t + 8] = cz;
        N[t] = nx; N[t + 1] = ny; N[t + 2] = nz;
        N[t + 3] = nx; N[t + 4] = ny; N[t + 5] = nz;
        N[t + 6] = nx; N[t + 7] = ny; N[t + 8] = nz;
        if (ax < min[0]) min[0] = ax; if (ax > max[0]) max[0] = ax;
        if (ay < min[1]) min[1] = ay; if (ay > max[1]) max[1] = ay;
        if (az < min[2]) min[2] = az; if (az > max[2]) max[2] = az;
        if (bx < min[0]) min[0] = bx; if (bx > max[0]) max[0] = bx;
        if (by < min[1]) min[1] = by; if (by > max[1]) max[1] = by;
        if (bz < min[2]) min[2] = bz; if (bz > max[2]) max[2] = bz;
        if (cx < min[0]) min[0] = cx; if (cx > max[0]) max[0] = cx;
        if (cy < min[1]) min[1] = cy; if (cy > max[1]) max[1] = cy;
        if (cz < min[2]) min[2] = cz; if (cz > max[2]) max[2] = cz;
        tris++;
      }
      var c = src.colour || {};
      prepped.push({
        name: safeName(src.name, 'part_' + prepped.length),
        authored: !!(src.name && String(src.name).trim()),
        P: P, N: N, U: U || new Float32Array(0), hasUV: !!U,
        colour: {
          r: c.r != null ? c.r : 0.6, g: c.g != null ? c.g : 0.6, b: c.b != null ? c.b : 0.6,
          opacity: c.opacity != null ? c.opacity : 1,
          metalness: c.metalness != null ? c.metalness : 0,
          roughness: c.roughness != null ? c.roughness : 0.6,
          transparent: false
        }
      });
      verts += n / 3;
    }
    if (!prepped.length) throw new Error('JVExporter: no mesh parts found in the build.');

    // Apply the engine profile exactly like collect(): scale, Z-up rotation.
    var scale = profileScale(profile, units);
    var axis = profile && profile.axis === 'z' ? 'z' : 'y';
    if (scale !== 1 || axis === 'z') {
      min = [Infinity, Infinity, Infinity];
      max = [-Infinity, -Infinity, -Infinity];
      for (var pi = 0; pi < prepped.length; pi++) {
        var pt = prepped[pi];
        for (var vi = 0; vi < pt.P.length; vi += 3) {
          var px = pt.P[vi] * scale, py = pt.P[vi + 1] * scale, pz = pt.P[vi + 2] * scale;
          var ox, oy, oz;
          if (axis === 'z') { ox = px; oy = -pz; oz = py; } else { ox = px; oy = py; oz = pz; }
          pt.P[vi] = ox; pt.P[vi + 1] = oy; pt.P[vi + 2] = oz;
          if (ox < min[0]) min[0] = ox; if (ox > max[0]) max[0] = ox;
          if (oy < min[1]) min[1] = oy; if (oy > max[1]) max[1] = oy;
          if (oz < min[2]) min[2] = oz; if (oz > max[2]) max[2] = oz;
        }
        if (axis === 'z') {
          for (var ni = 0; ni < pt.N.length; ni += 3) {
            var nx = pt.N[ni], ny = pt.N[ni + 1], nz = pt.N[ni + 2];
            pt.N[ni] = nx; pt.N[ni + 1] = -nz; pt.N[ni + 2] = ny;
          }
        }
      }
    }

    var size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    var centre = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    var offset = [0, 0, 0];
    if (opts.pivotToBase) offset = [-centre[0], -min[1], -centre[2]];
    var outUnit = profile.target ? profile.target : units;

    return {
      name: model,
      fileBase: fileSafe(model, 'model'),
      units: outUnit,
      unitLabel: profile.target ? TARGET_LABEL[profile.target] : (units === 'mm' ? 'millimetres' : 'metres'),
      authoredUnits: units,
      profile: profile.id,
      engine: profile.engine,
      axis: axis,
      pivotToBase: !!opts.pivotToBase,
      offset: offset,
      parts: prepped,
      min: min, max: max, size: size, centre: centre,
      stats: { parts: prepped.length, triangles: tris, vertices: verts, named: prepped.filter(function (p) { return p.authored; }).length }
    };
  }

  /* ---------- welded OBJ ----------
     Same OBJ data as obj(), but vertices are shared across the whole model and
     faces are grouped by colour material. The canvas builders emit a cube face
     at a time, so without this every cube would carry its own 8 corners and the
     shared edges would double up. This writes one watertight-ish vertex pool. */

  function objWelded(model, tool) {
    if (model.palette && model.palette.imageName &&
        model.parts.length && model.parts.every(function (p) { return p.hasUV; })) {
      return objWeldedPalette(model, tool);
    }
    var name = model.fileBase;
    var out = header(model, tool || 'the 3D builder');
    out += 'mtllib ' + name + '.mtl\n';
    out += '# Welded mesh: shared vertices, faces grouped by colour material.\n';
    var mtl = header(model, tool || 'the 3D builder');
    var ox = model.offset[0], oy = model.offset[1], oz = model.offset[2];
    var verts = [], vmap = {}, order = [], cols = {}, keyOf = {}, faces = [];

    function vid(x, y, z) {
      var k = Math.round(x * 1e5) + ',' + Math.round(y * 1e5) + ',' + Math.round(z * 1e5);
      if (vmap[k] === undefined) { vmap[k] = verts.length / 3; verts.push(x, y, z); }
      return vmap[k];
    }

    for (var p = 0; p < model.parts.length; p++) {
      var part = model.parts[p], c = part.colour;
      var key = [c.r, c.g, c.b, c.opacity].join(',');
      if (keyOf[key] === undefined) { keyOf[key] = order.length; order.push(key); cols[key] = c; faces.push([]); }
      var mi = keyOf[key], P = part.P;
      for (var t = 0; t + 8 < P.length; t += 9) {
        faces[mi].push([
          vid(P[t] + ox, P[t + 1] + oy, P[t + 2] + oz),
          vid(P[t + 3] + ox, P[t + 4] + oy, P[t + 5] + oz),
          vid(P[t + 6] + ox, P[t + 7] + oy, P[t + 8] + oz)
        ]);
      }
    }

    out += 'o ' + safeName(model.name, 'model') + '\n';
    for (var v = 0; v < verts.length; v += 3) {
      out += 'v ' + num(verts[v]) + ' ' + num(verts[v + 1]) + ' ' + num(verts[v + 2]) + '\n';
    }
    for (var m = 0; m < order.length; m++) {
      var cc = cols[order[m]];
      out += 'usemtl mat_' + m + '\n';
      var fl = faces[m];
      for (var f = 0; f < fl.length; f++) {
        out += 'f ' + (fl[f][0] + 1) + ' ' + (fl[f][1] + 1) + ' ' + (fl[f][2] + 1) + '\n';
      }
      mtl += '\nnewmtl mat_' + m + '\n';
      mtl += 'Kd ' + num(cc.r, 4) + ' ' + num(cc.g, 4) + ' ' + num(cc.b, 4) + '\n';
      mtl += 'Ka 0 0 0\n';
      var sp = num(0.15 + (cc.metalness || 0) * 0.4, 3);
      mtl += 'Ks ' + sp + ' ' + sp + ' ' + sp + '\n';
      mtl += 'Ns ' + num(Math.max(1, Math.round((1 - (cc.roughness != null ? cc.roughness : 0.6)) * 220)), 0) + '\n';
      mtl += 'Ni 1.45\nillum 2\n';
      if (cc.opacity < 1) mtl += 'd ' + num(cc.opacity, 4) + '\n';
    }

    return { obj: out, mtl: mtl, name: name + '.obj', mtlName: name + '.mtl' };
  }

  // One texture, one material: every face samples its colour from a palette
  // atlas, so a blocky model drops into a voxel/art workflow as a single
  // textured mesh instead of a material per colour.
  function objWeldedPalette(model, tool) {
    var name = model.fileBase;
    var imageName = model.palette.imageName;
    var out = header(model, tool || 'the 3D builder');
    out += 'mtllib ' + name + '.mtl\n';
    out += '# Textured mesh: one palette atlas, shared vertices.\n';
    var mtl = header(model, tool || 'the 3D builder');
    mtl += '\nnewmtl palette\nKd 1 1 1\nKa 0 0 0\nKs 0 0 0\nNs 1\nillum 2\n';
    mtl += 'map_Kd ' + imageName + '\n';

    var ox = model.offset[0], oy = model.offset[1], oz = model.offset[2];
    var verts = [], vmap = {}, uvs = [], faceLines = [];
    function vid(x, y, z) {
      var k = Math.round(x * 1e5) + ',' + Math.round(y * 1e5) + ',' + Math.round(z * 1e5);
      if (vmap[k] === undefined) { vmap[k] = verts.length / 3; verts.push(x, y, z); }
      return vmap[k];
    }
    for (var p = 0; p < model.parts.length; p++) {
      var part = model.parts[p], P = part.P, U = part.U;
      for (var t = 0; t + 8 < P.length; t += 9) {
        var fv = [], ft = [];
        for (var j = 0; j < 3; j++) {
          var po = t + j * 3;
          fv.push(vid(P[po] + ox, P[po + 1] + oy, P[po + 2] + oz) + 1);
          var ci = t / 3 + j;
          uvs.push(U[ci * 2], 1 - U[ci * 2 + 1]);
          ft.push(uvs.length / 2);
        }
        faceLines.push('f ' + fv[0] + '/' + ft[0] + ' ' + fv[1] + '/' + ft[1] + ' ' + fv[2] + '/' + ft[2]);
      }
    }
    out += 'o ' + safeName(model.name, 'model') + '\n';
    for (var v = 0; v < verts.length; v += 3) out += 'v ' + num(verts[v]) + ' ' + num(verts[v + 1]) + ' ' + num(verts[v + 2]) + '\n';
    for (var w = 0; w < uvs.length; w += 2) out += 'vt ' + num(uvs[w]) + ' ' + num(uvs[w + 1]) + '\n';
    out += 'usemtl palette\n';
    out += faceLines.join('\n') + (faceLines.length ? '\n' : '');
    return { obj: out, mtl: mtl, name: name + '.obj', mtlName: name + '.mtl' };
  }

  /* ---------- collision proxy + manifest ----------
     One axis-aligned box per part (same profile units as the model) and a
     machine-readable manifest. Cheap extras that let an export drop into a
     game pipeline without hand-measuring anything. */
  function collisionOBJ(model, tool) {
    var out = header(model, tool || 'the 3D builder');
    out += '# Collision proxy: one axis-aligned box per part.\n';
    var ox = model.offset[0], oy = model.offset[1], oz = model.offset[2];
    var vOff = 1;
    var faces = [
      [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
      [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2],
      [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]
    ];
    for (var p = 0; p < model.parts.length; p++) {
      var P = model.parts[p].P;
      var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (var i = 0; i < P.length; i += 3) {
        var x = P[i] + ox, y = P[i + 1] + oy, z = P[i + 2] + oz;
        if (x < mn[0]) mn[0] = x; if (x > mx[0]) mx[0] = x;
        if (y < mn[1]) mn[1] = y; if (y > mx[1]) mx[1] = y;
        if (z < mn[2]) mn[2] = z; if (z > mx[2]) mx[2] = z;
      }
      out += '\no collision_' + safeName(model.parts[p].name, 'part' + p) + '\n';
      var pts = [[mn[0], mn[1], mn[2]], [mx[0], mn[1], mn[2]], [mx[0], mn[1], mx[2]], [mn[0], mn[1], mx[2]],
        [mn[0], mx[1], mn[2]], [mx[0], mx[1], mn[2]], [mx[0], mx[1], mx[2]], [mn[0], mx[1], mx[2]]];
      for (var q = 0; q < 8; q++) out += 'v ' + num(pts[q][0]) + ' ' + num(pts[q][1]) + ' ' + num(pts[q][2]) + '\n';
      for (var f = 0; f < faces.length; f++) out += 'f ' + (faces[f][0] + vOff) + ' ' + (faces[f][1] + vOff) + ' ' + (faces[f][2] + vOff) + '\n';
      vOff += 8;
    }
    return { text: out, name: model.fileBase + '_collision.obj' };
  }

  function manifest(model, extra) {
    var s = summary(model);
    var r3 = function (n) { return round(n, 3); };
    return {
      tool: (extra && extra.tool) || 'JVDesignStudio',
      name: model.name,
      units: model.units,
      unitLabel: model.unitLabel,
      profile: model.profile,
      engine: model.engine,
      axis: model.axis,
      pivotToBase: model.pivotToBase,
      counts: { parts: s.parts, triangles: s.triangles, vertices: s.corners },
      bounds: { min: model.min.map(r3), max: model.max.map(r3), size: model.size.map(r3) },
      palette: model.palette && model.palette.json ? model.palette.json : null,
      parts: model.parts.map(function (p) {
        return {
          name: p.name,
          triangles: Math.round(p.P.length / 9),
          colour: p.colour ? [r3(p.colour.r), r3(p.colour.g), r3(p.colour.b)] : null
        };
      }),
      extra: (extra && extra.extra) || null
    };
  }

  /* ---------- STL (ASCII) ----------
     STL has no materials and no part names, so it is the one format where a
     named build cannot survive. The UI says so rather than pretending. */

  function stl(model, tool) {
    var out = model.name.replace(/\s+/g, '_');
    out = out.slice(0, 79);
    var body = '';
    for (var p = 0; p < model.parts.length; p++) {
      var part = model.parts[p];
      for (var t = 0; t < part.P.length / 9; t++) {
        var i = t * 9;
        var ax = part.P[i] + model.offset[0], ay = part.P[i + 1] + model.offset[1], az = part.P[i + 2] + model.offset[2];
        var bx = part.P[i + 3] + model.offset[0], by = part.P[i + 4] + model.offset[1], bz = part.P[i + 5] + model.offset[2];
        var cx = part.P[i + 6] + model.offset[0], cy = part.P[i + 7] + model.offset[1], cz = part.P[i + 8] + model.offset[2];
        var ux = bx - ax, uy = by - ay, uz = bz - az;
        var vx = cx - ax, vy = cy - ay, vz = cz - az;
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len; ny /= len; nz /= len;
        body += '  facet normal ' + num(nx) + ' ' + num(ny) + ' ' + num(nz) + '\n    outer loop\n';
        body += '      vertex ' + num(ax) + ' ' + num(ay) + ' ' + num(az) + '\n';
        body += '      vertex ' + num(bx) + ' ' + num(by) + ' ' + num(bz) + '\n';
        body += '      vertex ' + num(cx) + ' ' + num(cy) + ' ' + num(cz) + '\n';
        body += '    endloop\n  endfacet\n';
      }
    }
    return { text: 'solid ' + out + '\n' + body + 'endsolid ' + out + '\n', name: model.fileBase + '.stl' };
  }

  /* ---------- GLB ----------
     Handed to Three's own GLTFExporter, so PBR, UVs and node names come out
     the way an engine expects. The opt-in pivot becomes a wrapper group with a
     translation, which keeps the original hierarchy untouched. */

  function glb(root, model, GLTFExporterCtor) {
    // Back-compat: glb(root, model[, Ctor]) and glb(model[, Ctor]) both work.
    // The model is what carries the engine profile (baked scale + axis), so the
    // GLB is rebuilt from it rather than from the live scene group. That also
    // means exporting never reparents the learner's model.
    if (root && root.parts && root.stats) { GLTFExporterCtor = model; model = root; }
    var Exporter = GLTFExporterCtor || (global.THREE && global.THREE.GLTFExporter);
    if (!Exporter) return Promise.reject(new Error('GLTF exporter not loaded yet. Try again in a moment.'));
    var THREE = global.THREE;
    if (!THREE) return Promise.reject(new Error('Three.js is not loaded.'));
    var sceneRoot = new THREE.Group();
    sceneRoot.name = model.name;
    for (var i = 0; i < model.parts.length; i++) {
      var part = model.parts[i];
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(part.P), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(part.N), 3));
      if (part.hasUV) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(part.U), 2));
      var c = part.colour;
      var matOpts = {
        metalness: c.metalness, roughness: c.roughness,
        transparent: c.opacity < 1, opacity: c.opacity
      };
      if (model.paletteTexture && part.hasUV) {
        matOpts.color = 0xffffff;
        matOpts.map = model.paletteTexture;
      } else {
        matOpts.color = new THREE.Color(c.r, c.g, c.b);
      }
      var mat = new THREE.MeshStandardMaterial(matOpts);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.name = part.name;
      sceneRoot.add(mesh);
    }
    // Base-pivot offset is a translation only; zero unless the learner asked.
    sceneRoot.position.set(model.offset[0], model.offset[1], model.offset[2]);
    sceneRoot.updateMatrixWorld(true, true);
    return new Promise(function (resolve, reject) {
      var exp = new Exporter();
      // Three r160: parse(input, onDone, onError, options). The older r128 order
      // was parse(input, onDone, options) with no onError.
      exp.parse(sceneRoot, function (result) {
        resolve({ buffer: result, name: model.fileBase + '.glb' });
      }, function (err) { reject(err || new Error('GLB export failed.')); }, { binary: true, onlyVisible: false });
    });
  }

  /* ---------- FBX (ASCII 7.4) ---------- */

  function fbx(model, tool) {
    var GEO = 100000, MOD = 200000, MAT = 300000;
    var lines = [];
    var matIndex = {};
    var mats = [];

    function matId(c) {
      var key = [c.r, c.g, c.b, c.opacity].join(',');
      if (matIndex[key] == null) {
        matIndex[key] = mats.length;
        mats.push(c);
      }
      return matIndex[key];
    }

    var geoIds = [];
    lines.push('; FBX 7.4.0 project file');
    lines.push('; ' + (tool || 'the 3D builder') + ' on jvdesignstudio.co.uk');
    lines.push('; Model: ' + model.name);
    lines.push('; Units: ' + model.unitLabel + ' (UnitScaleFactor 1.0 so FBX matches OBJ and GLB exactly)');
    lines.push('; Pivot: ' + (model.pivotToBase ? 'moved to base centre (chosen at export)' : 'as built on the page'));
    lines.push('; Triangles: ' + model.stats.triangles + ' across ' + model.stats.parts + ' named parts');
    lines.push('; Axes declared ' + (model.axis === 'z' ? 'Z-up (Unreal profile)' : 'Y-up') + ' to match the data, so importers do not rotate the model.');
    lines.push('');
    lines.push('FBXHeaderExtension:  {');
    lines.push('\tFBXHeaderVersion: 1003');
    lines.push('\tFBXVersion: 7400');
    lines.push('\tCreator: "JVDesignStudio 3D Builder"');
    lines.push('}');
    lines.push('GlobalSettings:  {');
    lines.push('\tVersion: 1000');
    lines.push('\tProperties70:  {');
    lines.push('\t\tP: "UpAxis", "int", "Integer", "",' + (model.axis === 'z' ? 2 : 1));
    lines.push('\t\tP: "UpAxisSign", "int", "Integer", "",1');
    lines.push('\t\tP: "FrontAxis", "int", "Integer", "",' + (model.axis === 'z' ? 1 : 2));
    lines.push('\t\tP: "FrontAxisSign", "int", "Integer", "",-1');
    lines.push('\t\tP: "CoordAxis", "int", "Integer", "",' + (model.axis === 'z' ? 1 : 0));
    lines.push('\t\tP: "CoordAxisSign", "int", "Integer", "",1');
    lines.push('\t\tP: "OriginalUpAxis", "int", "Integer", "",-1');
    lines.push('\t\tP: "OriginalUpAxisSign", "int", "Integer", "",1');
    lines.push('\t\tP: "OriginalFrontAxis", "int", "Integer", "",-1');
    lines.push('\t\tP: "OriginalFrontAxisSign", "int", "Integer", "",1');
    lines.push('\t\tP: "OriginalCoordAxis", "int", "Integer", "",-1');
    lines.push('\t\tP: "OriginalCoordAxisSign", "int", "Integer", "",1');
    lines.push('\t\tP: "UnitScaleFactor", "double", "Number", "",1');
    lines.push('\t}');
    lines.push('}');

    // Everything pushed from here to the end of the object loop is an FBX
    // object, and FBX ASCII only accepts those inside the Objects: block, so
    // the block is cut out again and re-inserted in the right place below.
    var objStart = lines.length;
    var conns = [];
    var usedMats = {};

    for (var p = 0; p < model.parts.length; p++) {
      var part = model.parts[p];
      var gid = GEO + p;
      var mid = MOD + p;
      var mi = matId(part.colour);
      usedMats[mi] = true;
      geoIds.push(gid);

      var vc = part.P.length / 3;
      var vlist = new Array(vc);
      for (var i = 0; i < vc; i++) vlist[i] = applyOffset(part.P, i * 3, model.offset);
      var nlist = new Array(vc);
      for (var j = 0; j < vc; j++) nlist[j] = num(part.N[j * 3]) + ' ' + num(part.N[j * 3 + 1]) + ' ' + num(part.N[j * 3 + 2]);

      lines.push('Geometry: ' + gid + ', "Geometry::' + part.name + '", "Mesh" {');
      lines.push('\tVertices: *' + (vc * 3) + ' {');
      lines.push('\t\ta: ' + vlist.join(','));
      lines.push('\t}');
      // FBX marks the final index of each polygon with its bitwise complement.
      var poly = new Array(vc);
      for (var k = 0; k < vc; k++) poly[k] = (k % 3 === 2) ? (~k) : k;
      lines.push('\tPolygonVertexIndex: *' + vc + ' {');
      lines.push('\t\ta: ' + poly.join(','));
      lines.push('\t}');
      lines.push('\tGeometryVersion: 124');
      lines.push('\tLayerElementNormal: 0 {');
      lines.push('\t\tVersion: 101');
      lines.push('\t\tName: ""');
      lines.push('\t\tMappingInformationType: "ByPolygonVertex"');
      lines.push('\t\tReferenceInformationType: "Direct"');
      lines.push('\t\tNormals: *' + (vc * 3) + ' {');
      lines.push('\t\ta: ' + nlist.join(','));
      lines.push('\t\t}');
      lines.push('\t}');
      lines.push('\tLayerElementMaterial: 0 {');
      lines.push('\t\tVersion: 101');
      lines.push('\t\tName: ""');
      lines.push('\t\tMappingInformationType: "AllSame"');
      lines.push('\t\tReferenceInformationType: "IndexToDirect"');
      lines.push('\t\tMaterials: *1 {');
      lines.push('\t\t\ta: ' + mi);
      lines.push('\t\t}');
      lines.push('\t}');
      if (part.hasUV) {
        var ul = new Array(vc);
        for (var u = 0; u < vc; u++) ul[u] = num(part.U[u * 2]) + ' ' + num(part.U[u * 2 + 1]);
        lines.push('\tLayerElementUV: 0 {');
        lines.push('\t\tVersion: 101');
        lines.push('\t\tName: "UVMap"');
        lines.push('\t\tMappingInformationType: "ByPolygonVertex"');
        lines.push('\t\tReferenceInformationType: "Direct"');
        lines.push('\t\tUV: *' + (vc * 2) + ' {');
        lines.push('\t\ta: ' + ul.join(','));
        lines.push('\t\t}');
        lines.push('\t}');
      }
      lines.push('\tLayer: 0 {');
      lines.push('\t\tVersion: 100');
      lines.push('\t\tLayerElement:  { Type: "LayerElementNormal", TypedIndex: 0 }');
      lines.push('\t\tLayerElement:  { Type: "LayerElementMaterial", TypedIndex: 0 }');
      if (part.hasUV) lines.push('\t\tLayerElement:  { Type: "LayerElementUV", TypedIndex: 0 }');
      lines.push('\t}');
      lines.push('}');

      lines.push('Model: ' + mid + ', "Model::' + part.name + '", "Mesh" {');
      lines.push('\tVersion: 232');
      lines.push('\tProperties70:  {');
      lines.push('\t\tP: "Lcl Translation", "Lcl Translation", "", "A",0,0,0');
      lines.push('\t\tP: "Lcl Rotation", "Lcl Rotation", "", "A",0,0,0');
      lines.push('\t\tP: "Lcl Scaling", "Lcl Scaling", "", "A",1,1,1');
      lines.push('\t}');
      lines.push('\tShading: T');
      lines.push('\tCulling: "CullingOff"');
      lines.push('}');

      conns.push('\tC: "OO",' + gid + ',' + mid);
      conns.push('\tC: "OO",' + mid + ',0');
    }

    var matIds = [];
    for (var mk in usedMats) {
      if (!Object.prototype.hasOwnProperty.call(usedMats, mk)) continue;
      var idx = parseInt(mk, 10);
      var c = mats[idx];
      var id = MAT + idx;
      matIds.push(id);
      lines.push('Material: ' + id + ', "Material::mat_' + idx + '", "" {');
      lines.push('\tVersion: 102');
      lines.push('\tShadingModel: "phong"');
      lines.push('\tMultiLayer: 0');
      lines.push('\tProperties70:  {');
      lines.push('\t\tP: "DiffuseColor", "Color", "", "A",' + num(c.r, 4) + ',' + num(c.g, 4) + ',' + num(c.b, 4));
      var sp = num(0.15 + c.metalness * 0.4, 3);
      lines.push('\t\tP: "SpecularColor", "Color", "", "A",' + sp + ',' + sp + ',' + sp);
      lines.push('\t\tP: "EmissiveColor", "Color", "", "A",0,0,0');
      lines.push('\t\tP: "TransparencyFactor", "double", "Number", "",' + num(c.opacity, 4));
      lines.push('\t\tP: "Shininess", "double", "Number", "",' + num(Math.max(1, Math.round((1 - c.roughness) * 220)), 0));
      lines.push('\t}');
      lines.push('}');
      for (var q = 0; q < model.parts.length; q++) {
        if (matId(model.parts[q].colour) === idx) conns.push('\tC: "OO",' + id + ',' + (MOD + q));
      }
    }

    var objBody = lines.splice(objStart);

    lines.push('Definitions:  {');
    lines.push('\tVersion: 100');
    lines.push('\tCount: ' + (model.parts.length * 2 + matIds.length));
    lines.push('\tObjectType: "GlobalSettings" { Count: 1 }');
    lines.push('\tObjectType: "Geometry" { Count: ' + model.parts.length + ' }');
    lines.push('\tObjectType: "Model" { Count: ' + model.parts.length + ' }');
    lines.push('\tObjectType: "Material" { Count: ' + matIds.length + ' }');
    lines.push('}');

    lines.push('Objects:  {');
    lines.push(objBody.join('\n'));
    lines.push('}');
    lines.push('');
    lines.push('Connections:  {');
    lines.push(conns.join('\n'));
    lines.push('}');

    return { text: lines.join('\n') + '\n', name: model.fileBase + '.fbx' };
  }

  /* ---------- public helpers ---------- */

  function download(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  // Filename carries the unit so a folder of exports is never ambiguous.
  function tagged(model, ext) {
    return model.fileBase + '__' + model.units + '.' + ext;
  }

  function summary(model) {
    var s = model.stats;
    return {
      parts: s.parts,
      named: s.named,
      triangles: s.triangles,
      corners: s.vertices,
      units: model.units,
      unitLabel: model.unitLabel,
      profile: model.profile,
      engine: model.engine,
      axis: model.axis,
      pivotToBase: model.pivotToBase,
      size: model.size.map(function (n) { return round(n, 2); }),
      // minY as authored, and minY as it will land in the file once the
      // opt-in pivot shift is applied. The UI shows both so nobody is
      // surprised by a model sitting below the floor.
      minYAsBuilt: round(model.min[1], 3),
      minYInFile: round(model.min[1] + model.offset[1], 3)
    };
  }

  /* ---------- print check ----------
     An STL download only proves a file exists. This checks the shape the file
     will contain before the learner opens a slicer: closed edges, degenerate
     faces, real size, bed fit, a flat base and how much overhang needs support.
     It can never replace the slicer preview, so the wording keeps "exported"
     and "ready to print" as two different claims. */

  function printCheck(model) {
    var checks = [];
    function add(id, label, status, detail) {
      checks.push({ id: id, label: label, status: status, detail: detail || '' });
    }
    var unitToMm = { mm: 1, cm: 10, m: 1000, studs: 280 };
    var mmPer = unitToMm[model.units] || 1;
    var sizeMm = model.size.map(function (n) { return round(n * mmPer, 1); });

    if (model.profile !== 'generic' || model.axis !== 'y') {
      add('profile', 'As built for printing', 'fail',
        'This file was converted for ' + model.engine + '. Choose "As built (any engine)" so the STL keeps millimetres and Y-up.');
    } else {
      add('profile', 'As built for printing', 'pass', 'No engine conversion was applied.');
    }

    if (model.authoredUnits !== 'mm') {
      add('units', 'Millimetre build', 'fail',
        'This builder works in ' + (model.authoredUnits === 'm' ? 'metres' : model.authoredUnits) +
        '. STL has no units, so a slicer reads 1 unit as 1 mm and the print would be the wrong size.');
    } else {
      add('units', 'Millimetre build', 'pass', 'The file is already in millimetres.');
    }

    var bed = [220, 220, 250];
    var fitsBed = sizeMm[0] <= bed[0] && sizeMm[2] <= bed[1] && sizeMm[1] <= bed[2];
    add('bed', 'Fits a common print bed', fitsBed ? 'pass' : 'fail',
      sizeMm[0] + ' x ' + sizeMm[2] + ' mm footprint, ' + sizeMm[1] + ' mm tall. Bed limit: ' +
      bed[0] + ' x ' + bed[1] + ' mm footprint and ' + bed[2] + ' mm tall.');

    var boundary = 0, nonmanifold = 0, degenerate = 0, shells = 0, volume = 0;
    var areaTotal = 0, baseArea = 0, overhangArea = 0;
    var minY = model.min[1] + model.offset[1];
    var eps = 0.05 / mmPer;
    var q = 100000;
    var ox = model.offset[0], oy = model.offset[1], oz = model.offset[2];

    for (var p = 0; p < model.parts.length; p++) {
      var P = model.parts[p].P;
      var map = {}, pos = [], idx = [];
      for (var v = 0; v < P.length; v += 3) {
        var vx = P[v] + ox, vy = P[v + 1] + oy, vz = P[v + 2] + oz;
        var k = Math.round(vx * q) + ',' + Math.round(vy * q) + ',' + Math.round(vz * q);
        if (map[k] === undefined) {
          map[k] = pos.length / 3;
          pos.push(vx, vy, vz);
        }
        idx.push(map[k]);
      }

      var parent = [];
      for (var n = 0; n < pos.length / 3; n++) parent.push(n);
      function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
      function unit(a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; }

      var edges = {};
      for (var t = 0; t < idx.length; t += 3) {
        var a = idx[t], b = idx[t + 1], c = idx[t + 2];
        var ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
        var bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
        var cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
        var ux1 = bx - ax, uy1 = by - ay, uz1 = bz - az;
        var vx1 = cx - ax, vy1 = cy - ay, vz1 = cz - az;
        var nx = uy1 * vz1 - uz1 * vy1;
        var ny = uz1 * vx1 - ux1 * vz1;
        var nz = ux1 * vy1 - uy1 * vx1;
        var ar = 0.5 * Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (a === b || b === c || a === c || ar < 1e-9) {
          degenerate++;
        } else {
          areaTotal += ar;
          volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
          var normalY = ny / (2 * ar);
          if (normalY < -0.65 && Math.min(ay, by, cy) > minY + eps) overhangArea += ar;
          if (normalY < -0.5 && Math.max(ay, by, cy) <= minY + eps) baseArea += ar;
        }
        function edge(i, j) {
          var lo = Math.min(i, j), hi = Math.max(i, j);
          var ek = lo + ':' + hi;
          edges[ek] = (edges[ek] || 0) + 1;
          unit(i, j);
        }
        edge(a, b); edge(b, c); edge(c, a);
      }

      for (var ek in edges) {
        if (!Object.prototype.hasOwnProperty.call(edges, ek)) continue;
        if (edges[ek] === 1) boundary++;
        else if (edges[ek] > 2) nonmanifold++;
      }

      var roots = {};
      for (var r = 0; r < parent.length; r++) roots[find(r)] = 1;
      shells += Object.keys(roots).length;
    }

    var closed = boundary === 0 && nonmanifold === 0;
    add('watertight', 'Closed, watertight shape', closed ? 'pass' : 'fail',
      closed ? 'Every edge is shared by exactly two faces.' :
        boundary + ' open edges and ' + nonmanifold + ' edges shared by more than two faces.');
    add('degenerate', 'No broken triangles', degenerate === 0 ? 'pass' : 'fail',
      degenerate === 0 ? 'All triangles have a real area.' : degenerate + ' triangles have no area.');

    var baseMm2 = baseArea * mmPer * mmPer;
    add('base', 'Sits flat on the bed', baseMm2 > 0.01 ? 'pass' : 'fail',
      baseMm2 > 0.01 ? 'Flat contact area: ' + round(baseMm2, 1) + ' mm2.' :
        'No flat bottom face at the lowest point. The slicer may balance it on a corner or need supports.');

    var overhangPct = areaTotal > 0 ? overhangArea / areaTotal * 100 : 0;
    add('overhang', 'Manageable overhang', overhangPct > 35 ? 'warn' : 'pass',
      round(overhangPct, 1) + '% of the surface faces downward. Most slicers add supports automatically; check the preview.');

    add('shells', 'Separate pieces', shells > 1 ? 'warn' : 'pass',
      shells + ' closed piece' + (shells === 1 ? '' : 's') + '. A slicer merges them where they overlap; check the preview.');

    var volumeCm3 = Math.abs(volume) * Math.pow(mmPer, 3) / 1000;
    add('material', 'Solid volume', 'pass', round(volumeCm3, 1) + ' cm3 before infill. Actual filament depends on your slicer settings.');

    var fails = 0, warns = 0;
    for (var ci = 0; ci < checks.length; ci++) {
      if (checks[ci].status === 'fail') fails++;
      else if (checks[ci].status === 'warn') warns++;
    }
    return {
      ok: fails === 0,
      verdict: fails ? 'not-ready' : (warns ? 'ready-check' : 'ready'),
      sizeMm: sizeMm,
      watertight: closed,
      boundaryEdges: boundary,
      nonManifoldEdges: nonmanifold,
      degenerateTriangles: degenerate,
      shells: shells,
      baseAreaMm2: round(baseMm2, 1),
      overhangPct: round(overhangPct, 1),
      volumeCm3: round(volumeCm3, 1),
      checks: checks
    };
  }

  /* ---------- shared export UI ----------
     One Export button and one dialog, byte-for-byte the same on every builder.
     A builder calls installUI() with where its model lives and nothing else;
     the dialog reads the live group every time it opens, so what the learner
     is looking at is always what leaves the page. */

  var UI = null;
  var STYLE_ID = 'jv-export-style';

  var FORMATS = [
    { id: 'bundle', icon: '&#128194;', label: 'Asset bundle', sub: 'Model + README + preview (zip)' },
    { id: 'obj', icon: '&#8681;', label: 'OBJ + MTL', sub: 'Blender, Tinkercad import' },
    { id: 'glb', icon: '&#128230;', label: 'GLB', sub: 'Unity, Godot, Roblox Studio' },
    { id: 'fbx', icon: '&#127916;', label: 'FBX', sub: 'Unreal, Blender, Maya' },
    { id: 'stl', icon: '&#128424;', label: 'STL', sub: '3D printing (shape only)' },
    { id: 'png', icon: '&#128444;', label: 'PNG', sub: 'A picture of your build', needsPng: true }
  ];

  function fmtNum(n) {
    var r = Math.round(n * 100) / 100;
    return Object.is(r, -0) ? '0' : String(r);
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = [
      '.jv-x-btn{display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap}',
      '.jv-export-backdrop{position:fixed;inset:0;background:rgba(4,6,12,.78);backdrop-filter:blur(5px);z-index:400;display:flex;align-items:center;justify-content:center;padding:18px}',
      '.jv-export-sheet{width:min(560px,100%);max-height:90vh;overflow:auto;background:linear-gradient(150deg,#12162a,#0a0d18);border:1px solid rgba(120,140,255,.28);border-radius:16px;padding:20px 22px 22px;box-shadow:0 26px 70px rgba(0,0,0,.6);color:#e7ecff;font:400 14px/1.5 Inter,system-ui,sans-serif}',
      '.jv-export-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}',
      '.jv-export-head h2{margin:0;font:700 1.15rem/1.2 Bebas Neue,Inter,sans-serif;letter-spacing:.06em;color:var(--jv-acc,#8ea8ff)}',
      '.jv-export-x{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#cfd8ff;border-radius:8px;width:30px;height:30px;font-size:.9rem;cursor:pointer;line-height:1}',
      '.jv-export-x:hover{background:rgba(255,255,255,.15)}',
      '.jv-export-rule{margin:0 0 12px;font-size:.78rem;color:#9fb0e0;border-left:3px solid var(--jv-acc,#8ea8ff);padding-left:9px}',
      '.jv-export-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px;margin-bottom:12px}',
      '.jv-fact{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);border-radius:9px;padding:7px 9px}',
      '.jv-fact b{display:block;font:700 1.02rem/1.15 Bebas Neue,Inter,sans-serif;color:#fff;letter-spacing:.03em}',
      '.jv-fact span{display:block;font-size:.66rem;text-transform:uppercase;letter-spacing:.09em;color:#8fa2d4;margin-top:2px}',
      '.jv-print{margin-bottom:12px;border:1px solid rgba(120,140,255,.22);border-radius:10px;padding:10px 12px;background:rgba(14,18,34,.55)}',
      '.jv-print[hidden]{display:none}',
      '.jv-print-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}',
      '.jv-print-head h3{margin:0;font:700 .9rem/1.2 Inter,system-ui,sans-serif;color:#e7ecff}',
      '.jv-print-head strong{font:700 .7rem/1 Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em}',
      '.jv-print-lead{margin:0 0 7px;font-size:.72rem;color:#9fb0e0}',
      '.jv-print-list{list-style:none;margin:0;padding:0;display:grid;gap:3px}',
      '.jv-print-list li{font-size:.76rem;line-height:1.4;color:#c3cdf0}',
      '.jv-print-list b{display:inline-block;min-width:44px;font-weight:800}',
      '.jv-print-list span{color:#8fa2d4}',
      '.jv-pc-ok{color:#7ee2a8}',
      '.jv-pc-warn{color:#f5c842}',
      '.jv-pc-fail{color:#ff8b8b}',
      '.jv-export-pivot{display:flex;gap:8px;align-items:flex-start;font-size:.79rem;color:#c3cdf0;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:9px;padding:9px 11px;margin-bottom:13px;cursor:pointer}',
      '.jv-export-pivot input{margin-top:2px;accent-color:var(--jv-acc,#8ea8ff)}',
      '.jv-export-profile{display:flex;align-items:center;gap:9px;font-size:.79rem;color:#c3cdf0;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:9px;padding:8px 11px;margin-bottom:10px}',
      '.jv-export-profile span{font-weight:600;color:#e7ecff}',
      '.jv-export-profile select{flex:1;min-width:0;background:rgba(8,10,20,.85);color:#eef2ff;border:1px solid rgba(120,140,255,.3);border-radius:7px;padding:6px 8px;font:600 .82rem Inter,system-ui,sans-serif}',
      '.jv-export-profile-note{margin:-4px 0 12px;font-size:.72rem;color:#9fb0e0}',
      '.jv-export-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:9px}',
      '.jv-fmt{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:10px 12px;border-radius:11px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.06);color:#eef2ff;cursor:pointer;font:600 .85rem/1.2 Inter,system-ui,sans-serif}',
      '.jv-fmt:hover:not(:disabled){background:rgba(255,255,255,.13);border-color:var(--jv-acc,#8ea8ff);transform:translateY(-1px)}',
      '.jv-fmt:disabled{opacity:.4;cursor:not-allowed}',
      '.jv-fmt i{font-style:normal;font-size:1.05rem}',
      '.jv-fmt u{text-decoration:none;font-weight:400;font-size:.7rem;color:#9db0e2}',
      '.jv-export-status{min-height:20px;margin-top:12px;font-size:.79rem;color:var(--jv-acc,#a9c0ff)}',
      '.jv-share-code{margin-top:11px;width:100%;padding:9px 12px;border-radius:10px;border:1px dashed rgba(120,140,255,.4);background:rgba(120,140,255,.08);color:#c7d3ff;font:600 .8rem Inter,system-ui,sans-serif;cursor:pointer}',
      '.jv-share-code:hover{background:rgba(120,140,255,.16)}',
      '.jv-next{margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.1)}',
      '.jv-next h3{margin:0 0 4px;font:700 .95rem/1.2 Inter,system-ui,sans-serif;color:#e7ecff}',
      '.jv-next-lead{margin:0 0 8px;font-size:.74rem;color:#9fb0e0}',
      '.jv-next-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px}',
      '.jv-next-card{display:flex;flex-direction:column;gap:2px;padding:9px 11px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);text-decoration:none;color:#eef2ff}',
      '.jv-next-card b{font:700 .85rem/1.2 Inter,system-ui,sans-serif}',
      '.jv-next-card span{font-size:.72rem;line-height:1.4;color:#9db0e2}',
      '.jv-next-card:hover{background:rgba(255,255,255,.12);border-color:var(--jv-acc,#8ea8ff)}',
      '.jv-next-note{margin:8px 0 0;font-size:.7rem;line-height:1.5;color:#8fa2d4}',
      '.jv-export-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:11px}',
      '.jv-export-row .jv-share-code{margin-top:0;flex:1 1 160px;width:auto}',
      '@media(max-width:480px){.jv-export-grid{grid-template-columns:repeat(auto-fit,minmax(124px,1fr))}}'
    ].join('');
    document.head.appendChild(s);
  }

  function mountButton() {
    if (!UI || UI.buttonMounted) return;
    var host = null;
    var sel = UI.mount || '.hdr-right, .hdr-btns, .hb';
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].offsetParent !== null || nodes[i].getClientRects().length) { host = nodes[i]; break; }
    }
    if (!host && nodes.length) host = nodes[0];
    if (!host) return;

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'jv-x-btn' + (host.classList.contains('hdr-right') ? ' quick-btn' : '');
    b.setAttribute('data-jv-export', '1');
    b.title = 'Download exactly what you built: a zip bundle, OBJ, GLB, FBX or STL, or a share code';
    b.innerHTML = '&#8681; Export';
    if (host.classList.contains('hdr-right')) {
      b.style.cssText = 'background:linear-gradient(135deg,#2d6a4f,#1a4035);box-shadow:0 3px 0 #0d2e24;color:#fff';
    }
    b.addEventListener('click', function (e) { e.preventDefault(); openDialog(); });
    host.appendChild(b);
    UI.buttonMounted = true;
  }

  function root() { return UI && UI.getGroup ? UI.getGroup() : null; }

  function profileOptions() {
    var html = '';
    for (var i = 0; i < PROFILES.length; i++) {
      html += '<option value="' + PROFILES[i].id + '">' + PROFILES[i].label + '</option>';
    }
    return html;
  }

  function currentProfileId() {
    var s = document.getElementById('jvProfileSelect');
    return s && s.value ? s.value : 'generic';
  }

  function modelOf(pivot) {
    var g = root();
    if (!g) throw new Error('Nothing to export yet - build something first.');
    return collect(g, {
      units: (UI && UI.units) || 'm',
      pivotToBase: !!pivot,
      profile: currentProfileId(),
      name: (UI && UI.getName ? UI.getName() : '') || (UI && UI.tool) || 'model'
    });
  }

  /* ---------- asset bundle (model + README + preview, as one zip) ----------
     One download a learner can keep on a school computer: the model in the
     profile's best format, a README that names the units and how to open it,
     and a preview picture. For locked-down devices that block downloads,
     shareCode() hands back a copy and paste code instead. */

  function strBytes(s) { return new TextEncoder().encode(String(s)); }

  function dataURLBytes(url) {
    var bin = atob(url.slice(url.indexOf(',') + 1));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function crc32(data) {
    var t = crc32.table;
    if (!t) {
      t = crc32.table = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < data.length; i++) crc = (crc >>> 8) ^ t[(crc ^ data[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function u16(n) { return [n & 0xFF, (n >>> 8) & 0xFF]; }
  function u32(n) { return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; }

  // Store only (no compression): every unzip tool reads it and the writer stays
  // small enough to ship with the page. Same method used across the site.
  function zip(files) {
    var enc = new TextEncoder(), chunks = [], central = [], off = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var nb = enc.encode(f.name), data = f.data, crc = crc32(data);
      var loc = [].concat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(nb.length), u16(0));
      var h = new Uint8Array(loc.length + nb.length); h.set(loc, 0); h.set(nb, loc.length);
      chunks.push(h); chunks.push(data);
      var cd = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(nb.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off));
      var cdh = new Uint8Array(cd.length + nb.length); cdh.set(cd, 0); cdh.set(nb, cd.length);
      central.push(cdh); off += h.length + data.length;
    }
    var cdSize = 0, total = 0;
    for (var a = 0; a < chunks.length; a++) total += chunks[a].length;
    for (var b = 0; b < central.length; b++) { cdSize += central[b].length; total += central[b].length; }
    var eocd = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(off), u16(0)));
    total += eocd.length;
    var out = new Uint8Array(total), p = 0;
    for (var m = 0; m < chunks.length; m++) { out.set(chunks[m], p); p += chunks[m].length; }
    for (var q = 0; q < central.length; q++) { out.set(central[q], p); p += central[q].length; }
    out.set(eocd, p);
    return out;
  }

  function importSteps(profile) {
    var id = profile ? profile.id : 'generic';
    var steps = {
      generic: 'Open it in any 3D app. In Blender: File, then Import, then glTF 2.0 (.glb).',
      roblox: 'In Roblox Studio: Home, then Import 3D, then pick the .glb. Distances are in studs.',
      unreal: 'In Unreal: Import, then choose the .glb. Distances are in centimetres and the model is Z-up.',
      godot: 'Drag the .glb into your Godot scene. Distances are in metres.',
      unity: 'Drop the .glb into your Unity Assets folder. Distances are in metres.'
    };
    return steps[id] || steps.generic;
  }

  function readmeText(model, tool, modelFile, hasPreview) {
    var s = summary(model);
    var profile = profileById(model.profile);
    var lines = [];
    lines.push('# ' + (model.name || 'my model'));
    lines.push('');
    lines.push('Made in the JVDesignStudio ' + (tool || '3D builder') + ' (jvdesignstudio.co.uk).');
    lines.push('It runs in the browser with no install, so this bundle is everything you need to keep it.');
    lines.push('');
    lines.push('## What is in this bundle');
    lines.push('- ' + modelFile + ': your model');
    if (hasPreview) lines.push('- preview.png: a picture of your build');
    lines.push('- README.md: this file');
    lines.push('');
    lines.push('## What it is');
    lines.push('- Parts: ' + s.parts);
    lines.push('- Triangles: ' + s.triangles);
    lines.push('- Size: ' + fmtNum(s.size[0]) + ' x ' + fmtNum(s.size[1]) + ' x ' + fmtNum(s.size[2]) + ' ' + s.units);
    lines.push('- Units in the file: 1 unit = 1 ' + s.units);
    lines.push('- Engine profile: ' + profile.engine + ', ' + (model.axis === 'z' ? 'Z-up' : 'Y-up'));
    lines.push('');
    lines.push('## How to open it');
    lines.push(importSteps(profile));
    lines.push('');
    lines.push('Keep building at jvdesignstudio.co.uk.');
    return lines.join('\n') + '\n';
  }

  // A picture of the build, drawn off screen so it never disturbs the model the
  // learner is looking at (the group is cloned, not moved).
  function previewPNG() {
    try {
      var THREE = global.THREE;
      var g = root();
      if (!THREE || !THREE.WebGLRenderer || !g) return null;
      var size = 512;
      var ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      ren.setPixelRatio(1); ren.setSize(size, size);
      ren.setClearColor(0x0d1220, 1);
      var scene = new THREE.Scene();
      var clone = g.clone(true);
      scene.add(clone);
      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      var key = new THREE.DirectionalLight(0xffffff, 0.85); key.position.set(3, 6, 4); scene.add(key);
      var fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(-4, 2, -3); scene.add(fill);
      clone.updateWorldMatrix(true, true);
      var box = new THREE.Box3().setFromObject(clone);
      var centre = box.getCenter(new THREE.Vector3());
      var dim = box.getSize(new THREE.Vector3());
      var span = Math.max(dim.x, dim.y, dim.z) || 1;
      var cam = new THREE.PerspectiveCamera(35, 1, span / 100, span * 100);
      var dir = new THREE.Vector3(1, 0.65, 1).normalize();
      cam.position.copy(centre).addScaledVector(dir, span * 2.4);
      cam.lookAt(centre);
      ren.render(scene, cam);
      var url = ren.domElement.toDataURL('image/png');
      ren.dispose();
      if (ren.forceContextLoss) { try { ren.forceContextLoss(); } catch (e) { /* optional */ } }
      return dataURLBytes(url);
    } catch (e) {
      return null;
    }
  }

  function finishBundle(model, tool, primary, extras) {
    var files = [{ name: primary.name, data: primary.data }];
    if (extras) for (var i = 0; i < extras.length; i++) files.push(extras[i]);
    var preview = previewPNG();
    if (preview) files.push({ name: 'preview.png', data: preview });
    files.push({ name: 'README.md', data: strBytes(readmeText(model, tool, primary.name, !!preview)) });
    var bytes = zip(files);
    return {
      name: model.fileBase + '-bundle.zip',
      entries: files.map(function (f) { return f.name; }),
      bytes: bytes,
      blob: new Blob([bytes], { type: 'application/zip' })
    };
  }

  // Model first (GLB when the exporter is ready, otherwise OBJ + MTL), then the
  // preview and README. Always resolves to a bundle a learner can keep.
  function makeBundle(model, tool) {
    var toolName = tool || (UI && UI.tool) || 'the 3D builder';
    return new Promise(function (resolve) {
      glb(root(), model).then(function (r) {
        var bytes = r && r.buffer ? new Uint8Array(r.buffer) : null;
        if (!bytes) throw new Error('no glb');
        resolve(finishBundle(model, toolName, { name: tagged(model, 'glb'), data: bytes }));
      }, function () {
        var o = obj(model, toolName);
        resolve(finishBundle(model, toolName,
          { name: tagged(model, 'obj'), data: strBytes(o.obj) },
          [{ name: tagged(model, 'mtl'), data: strBytes(o.mtl) }]));
      });
    });
  }

  // No download allowed? Copy this and paste it anywhere. It carries the model
  // and the same facts the README would.
  function shareCode(model, tool) {
    var toolName = tool || (UI && UI.tool) || 'the 3D builder';
    // Prefer the builder's own compact state: it reloads the exact build and is
    // small enough to paste anywhere. Not every builder exposes one yet, so fall
    // back to a portable code that carries the model itself.
    if (global._builderGetState) {
      try {
        var st = global._builderGetState();
        if (st && typeof st === 'object') return 'JVDS1S.' + btoa(unescape(encodeURIComponent(JSON.stringify(st))));
      } catch (e) { /* fall through to the portable code */ }
    }
    var o = obj(model, toolName);
    var payload = { v: 1, tool: toolName, name: model.name, units: model.units, profile: model.profile, obj: o.obj };
    return 'JVDS1M.' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  }

  // Decode a share code back to either the builder's own state (JVDS1S) or a
  // portable model (JVDS1M). Copies may have picked up whitespace or line
  // wrapping, so strip all whitespace before decoding.
  function decodeShareCode(code) {
    var s = String(code == null ? '' : code).replace(/\s+/g, '');
    var body, kind;
    if (s.indexOf('JVDS1S.') === 0) { kind = 'state'; body = s.slice(7); }
    else if (s.indexOf('JVDS1M.') === 0) { kind = 'model'; body = s.slice(7); }
    else { kind = 'state'; body = s; }
    var json;
    try { json = decodeURIComponent(escape(atob(body))); }
    catch (e) { throw new Error('That does not look like a JVDS share code.'); }
    var data;
    try { data = JSON.parse(json); }
    catch (e) { throw new Error('That share code is damaged and cannot be read.'); }
    if (kind === 'state') return { kind: 'state', state: data };
    return { kind: 'model', payload: data };
  }

  // Minimal OBJ reader for the portable (JVDS1M) code: positions + faces only,
  // enough to show the shared model back in the builder. Rebuilds one mesh.
  function objToMesh(objText, THREE) {
    if (!objText || typeof objText !== 'string' || !THREE) return null;
    var verts = [], faces = [];
    var lines = objText.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (l.charAt(0) === 'v' && l.charAt(1) === ' ') {
        var a = l.slice(2).trim().split(/\s+/);
        verts.push(parseFloat(a[0]) || 0, parseFloat(a[1]) || 0, parseFloat(a[2]) || 0);
      } else if (l.charAt(0) === 'f' && l.charAt(1) === ' ') {
        var idx = l.slice(2).trim().split(/\s+/).map(function (t) { return parseInt(t, 10) - 1; });
        for (var k = 1; k + 1 < idx.length; k++) faces.push(idx[0], idx[k], idx[k + 1]);
      }
    }
    if (!verts.length || !faces.length) return null;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial({ color: 0x9aa7c7, metalness: 0.1, roughness: 0.8 });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'shared_model';
    return mesh;
  }

  // Reopen a build from a share code. State codes restore the exact build via
  // the builder's own setter; model codes drop the shared mesh into the scene.
  function applyShareCode(code) {
    var d = decodeShareCode(code);
    if (d.kind === 'state') {
      var set = global._builderSetState || global._builderApplyState;
      if (typeof set !== 'function') throw new Error('This builder cannot reload a share code yet.');
      set(d.state);
      if (typeof global._builderSetState !== 'function' && typeof global._builderApplyState === 'function') {
        global._builderSetState = global._builderApplyState;
      }
      return 'Reopened the build from your share code.';
    }
    var g = root();
    if (!g || !global.THREE) throw new Error('This model code cannot be loaded in this builder.');
    var mesh = objToMesh(d.payload && d.payload.obj, global.THREE);
    if (!mesh) throw new Error('The model in that code could not be read.');
    g.add(mesh);
    if (global.builderScheduleAutoSave) { try { global.builderScheduleAutoSave(); } catch (e) { /* optional */ } }
    return 'Loaded the shared model into the scene.';
  }

  // Share code for whatever is built right now (used by the UI and tests).
  function shareCodeNow() {
    return shareCode(modelOf(false), (UI && UI.tool) || 'the 3D builder');
  }

  function copyText(txt) {
    var big = txt.length > 20000;
    var done = big ? 'Share code copied. It is large, so the zip bundle above may be easier to keep.'
                   : 'Share code copied. Paste it anywhere.';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { say(done); },
          function () { say('Copy was blocked. Your share code is ready below.'); try { window.prompt('Share code', txt); } catch (e) { /* optional */ } });
      } else {
        say('Share code ready. Copy it below.');
        window.prompt('Share code', txt);
      }
    } catch (e) { try { window.prompt('Share code', txt); } catch (e2) { /* optional */ } }
  }

  function factsHTML(model) {
    var s = summary(model);
    var cells = [
      [s.parts, 'parts'],
      [s.triangles, 'triangles'],
      [fmtNum(s.size[0]) + ' \u00d7 ' + fmtNum(s.size[1]) + ' \u00d7 ' + fmtNum(s.size[2]), 'size in ' + s.units],
      ['1 unit = 1 ' + s.units, 'units in the file']
    ];
    var html = '';
    for (var i = 0; i < cells.length; i++) {
      html += '<div class="jv-fact"><b>' + cells[i][0] + '</b><span>' + cells[i][1] + '</span></div>';
    }
    return html;
  }

  function buildSheet() {
    var back = document.createElement('div');
    back.className = 'jv-export-backdrop';
    back.id = 'jvExportBackdrop';
    back.innerHTML =
      '<div class="jv-export-sheet" role="dialog" aria-modal="true" aria-labelledby="jvExportTitle">' +
        '<div class="jv-export-head">' +
          '<h2 id="jvExportTitle">&#8681; Export your ' + ((UI && UI.tool) || 'model') + '</h2>' +
          '<button class="jv-export-x" type="button" aria-label="Close export">&#10005;</button>' +
        '</div>' +
        '<p class="jv-export-rule">Exactly what is on screen: same parts, same names. The Engine choice below only converts units and up-axis for that engine.</p>' +
        '<div class="jv-export-facts" id="jvExportFacts"></div>' +
        '<div class="jv-print" id="jvPrintPanel" hidden></div>' +
        '<label class="jv-export-pivot"><input type="checkbox" id="jvPivotToggle">' +
          '<span>Sit it flat on the floor (moves the pivot to the base centre - a nudge, never a resize)</span></label>' +
        '<label class="jv-export-profile"><span>Engine</span>' +
          '<select id="jvProfileSelect" aria-label="Which engine is this for?">' + profileOptions() + '</select></label>' +
        '<p class="jv-export-profile-note" id="jvProfileNote"></p>' +
        '<div class="jv-export-grid" id="jvExportGrid"></div>' +
        '<div class="jv-export-row">' +
          '<button type="button" class="jv-share-code" id="jvShareCode">Copy share code (no download needed)</button>' +
          '<button type="button" class="jv-share-code" id="jvImportCode">Paste a share code to reopen a build</button>' +
        '</div>' +
        '<div class="jv-export-status" id="jvExportStatus" aria-live="polite"></div>' +
        '<div class="jv-next">' +
          '<h3>Take it further</h3>' +
          '<p class="jv-next-lead">Your file is ready to import. Open it in one of these:</p>' +
          '<div class="jv-next-grid">' +
            '<a class="jv-next-card" href="/workshops/engine-blender.html"><b>Blender</b><span>File &gt; Import &gt; glTF 2.0 (GLB) or Wavefront (OBJ)</span></a>' +
            '<a class="jv-next-card" href="/tools/buildlab.html"><b>BuildLab</b><span>Drag the GLB or OBJ in and keep building blocks</span></a>' +
            '<a class="jv-next-card" href="/workshops/world-builder-3d.html"><b>World Builder 3D</b><span>Block out a level around your model</span></a>' +
            '<a class="jv-next-card" href="/workshops/engine-godot.html"><b>Godot</b><span>Set the Engine menu to Godot, then drop the GLB in</span></a>' +
          '</div>' +
          '<p class="jv-next-note">Use the Engine menu above first so the units and up-axis match. An STL is a print file, not a game asset, so check it with the print check.</p>' +
        '</div>' +
      '</div>';
    back.querySelector('.jv-export-x').addEventListener('click', closeDialog);
    back.addEventListener('mousedown', function (e) { if (e.target === back) closeDialog(); });
    back.querySelector('#jvPivotToggle').addEventListener('change', refreshFacts);
    back.querySelector('#jvProfileSelect').addEventListener('change', refreshFacts);
    back.querySelector('#jvShareCode').addEventListener('click', function () {
      var pb = back.querySelector('#jvPivotToggle');
      var m; try { m = modelOf(pb && pb.checked); } catch (e) { say(e.message || String(e)); return; }
      copyText(shareCode(m, (UI && UI.tool) || 'the 3D builder'));
    });
    back.querySelector('#jvImportCode').addEventListener('click', function () {
      var code = '';
      try { code = window.prompt('Paste your JVDS share code to reopen that build:', '') || ''; } catch (e) { code = ''; }
      if (!code.trim()) return;
      try { say(applyShareCode(code)); }
      catch (e) { say(e && e.message ? e.message : 'That share code could not be loaded.'); }
    });
    document.body.appendChild(back);

    var grid = back.querySelector('#jvExportGrid');
    for (var i = 0; i < FORMATS.length; i++) {
      (function (f) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'jv-fmt';
        b.dataset.fmt = f.id;
        b.innerHTML = '<i>' + f.icon + '</i>' + f.label + '<u>' + f.sub + '</u>';
        b.addEventListener('click', function () { runFormat(f.id); });
        grid.appendChild(b);
      })(FORMATS[i]);
    }
    refreshFacts();
    return back;
  }

  function printPanelHTML(model) {
    var pc = printCheck(model);
    var verdict = pc.verdict === 'ready' ? 'Ready to print' :
      (pc.verdict === 'ready-check' ? 'Ready, with notes' : 'Not ready to print');
    var rows = '';
    for (var i = 0; i < pc.checks.length; i++) {
      var c = pc.checks[i];
      var cls = c.status === 'pass' ? 'ok' : (c.status === 'warn' ? 'warn' : 'fail');
      var word = c.status === 'pass' ? 'OK' : (c.status === 'warn' ? 'Check' : 'Fix');
      rows += '<li><b class="jv-pc-' + cls + '">' + word + '</b> ' + c.label +
        (c.detail ? ' <span>' + c.detail + '</span>' : '') + '</li>';
    }
    return '<div class="jv-print-head"><h3>Print check (STL)</h3>' +
      '<strong class="jv-pc-' + (pc.ok ? 'ok' : 'fail') + '">' + verdict + '</strong></div>' +
      '<p class="jv-print-lead">A finished STL download is not the same as a file that is ready to print. This checks the shape first.</p>' +
      '<ul class="jv-print-list">' + rows + '</ul>';
  }

  function refreshFacts() {
    var back = document.getElementById('jvExportBackdrop');
    if (!back) return;
    var facts = back.querySelector('#jvExportFacts');
    var pivot = back.querySelector('#jvPivotToggle');
    var btns = back.querySelectorAll('.jv-fmt');
    var status = back.querySelector('#jvExportStatus');
    var model = null, err = null;
    try { model = modelOf(pivot && pivot.checked); } catch (e) { err = e.message || String(e); }

    if (!model) {
      facts.innerHTML = '<div class="jv-fact"><b>&#8212;</b><span>nothing built yet</span></div>';
      status.textContent = err || 'Build something first.';
      for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
      return;
    }
    for (var j = 0; j < btns.length; j++) {
      btns[j].disabled = !!(FORMATS[j].needsPng && !(UI && UI.png));
    }
    facts.innerHTML = factsHTML(model);
    var pp = back.querySelector('#jvPrintPanel');
    if (pp) {
      if (model.authoredUnits === 'mm') {
        pp.hidden = false;
        pp.innerHTML = printPanelHTML(model);
      } else {
        pp.hidden = true;
        pp.innerHTML = '';
      }
    }
    var s = summary(model);
    var pc = model.authoredUnits === 'mm' ? printCheck(model) : null;
    status.textContent = model.name + ' \u00b7 ' + (s.minYAsBuilt === 0
      ? 'already sitting on the floor'
      : 'sits at Y ' + s.minYAsBuilt + ' as built') +
      (pc ? ' \u00b7 print check: ' + (pc.verdict === 'ready' ? 'ready' : pc.verdict === 'ready-check' ? 'ready, with notes' : 'not ready') : '');
    var note = back.querySelector('#jvProfileNote');
    if (note) {
      note.textContent = model.profile === 'generic'
        ? 'As built: ' + model.unitLabel + ', ' + (model.axis === 'z' ? 'Z-up' : 'Y-up') + '. Nothing is changed.'
        : model.engine + ': vertices converted to ' + model.unitLabel + ' and set ' +
          (model.axis === 'z' ? 'Z-up' : 'Y-up') + ' so it drops straight in without rotating.';
    }
  }

  function say(msg) {
    var back = document.getElementById('jvExportBackdrop');
    if (back) { var s = back.querySelector('#jvExportStatus'); if (s) s.textContent = msg; }
    if (UI && UI.say) { try { UI.say(msg); } catch (e) { /* status line is optional */ } }
  }

  function runFormat(format) {
    var pivotBox = document.getElementById('jvPivotToggle');
    var model;
    try { model = modelOf(pivotBox && pivotBox.checked); }
    catch (e) { say(e.message || String(e)); return; }
    var tool = (UI && UI.tool) || 'the 3D builder';
    say('Preparing ' + format.toUpperCase() + '\u2026');
    try {
      if (format === 'obj') {
        var r = obj(model, tool);
        download(tagged(model, 'obj'), new Blob([r.obj], { type: 'text/plain' }));
        setTimeout(function () { download(tagged(model, 'mtl'), new Blob([r.mtl], { type: 'text/plain' })); }, 300);
        say('Downloaded ' + tagged(model, 'obj') + ' + .mtl. Import both together in Blender.');
      } else if (format === 'stl') {
        var s = stl(model, tool);
        download(tagged(model, 'stl'), new Blob([s.text], { type: 'text/plain' }));
        var pc = printCheck(model);
        if (pc.ok) {
          say('Downloaded ' + tagged(model, 'stl') + '. Export complete. Print check: ' +
            (pc.verdict === 'ready' ? 'ready to print.' : 'ready, with notes. Read the list before slicing.'));
        } else {
          var first = '';
          for (var fi = 0; fi < pc.checks.length; fi++) {
            if (pc.checks[fi].status === 'fail') { first = pc.checks[fi].label + '. ' + pc.checks[fi].detail; break; }
          }
          say('Downloaded ' + tagged(model, 'stl') + '. Export complete, but the print check says not ready. ' + first);
        }
      } else if (format === 'fbx') {
        var f = fbx(model, tool);
        download(tagged(model, 'fbx'), new Blob([f.text], { type: 'application/octet-stream' }));
        say('Downloaded ' + tagged(model, 'fbx') + '. Y-up, 1 unit = 1 ' + (model.units === 'mm' ? 'mm' : 'm') + '.');
      } else if (format === 'bundle') {
        say('Packing your asset bundle, one moment...');
        makeBundle(model, tool).then(function (b) {
          download(b.name, b.blob);
          say('Downloaded ' + b.name + ' with the model, a README and a preview picture.');
        }, function (e) {
          say('Bundle failed: ' + (e && e.message ? e.message : 'unknown error'));
        });
        return;
      } else if (format === 'png') {
        if (!UI || !UI.png) { say('PNG is not available in this builder.'); return; }
        UI.png();
        say('Picture downloaded.');
      } else {
        glb(root(), model).then(function (r) {
          download(tagged(model, 'glb'), new Blob([r.buffer], { type: 'application/octet-stream' }));
          say('Downloaded ' + tagged(model, 'glb') + '. Best all-rounder for engines.');
        }, function (e) {
          say('GLB export failed: ' + (e && e.message ? e.message : 'unknown error'));
        });
      }
      if (UI && UI.track) { try { UI.track('export', { format: format }); } catch (e) { /* analytics optional */ } }
    } catch (e) {
      say('Export failed: ' + (e && e.message ? e.message : e));
    }
  }

  function openDialog() {
    ensureStyle();
    if (!document.getElementById('jvExportBackdrop')) buildSheet();
    var back = document.getElementById('jvExportBackdrop');
    back.style.display = 'flex';
    refreshFacts();
    var x = back.querySelector('.jv-export-x');
    if (x) x.focus();
  }

  function closeDialog() {
    var back = document.getElementById('jvExportBackdrop');
    if (back) back.style.display = 'none';
  }

  function installUI(cfg) {
    UI = cfg || {};
    if (UI.accent) {
      document.documentElement.style.setProperty('--jv-acc', UI.accent);
    }
    ensureStyle();
    // The header can render after this script, so give the DOM a moment.
    mountButton();
    if (!UI.buttonMounted) setTimeout(mountButton, 300);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDialog();
    });
    // A share link can carry the build: #jvshare=<code> reopens it on load.
    try {
      var m = /[#&]jvshare=([^&]+)/.exec(global.location ? global.location.hash : '');
      if (m) {
        var code = decodeURIComponent(m[1]);
        setTimeout(function () {
          try { applyShareCode(code); if (UI.say) UI.say('Reopened the shared build.'); } catch (e) { /* ignore a bad link */ }
        }, 500);
      }
    } catch (e) { /* optional */ }
    if (UI.ready) { try { UI.ready(); } catch (e) { /* optional handshake */ } }
    return true;
  }

  // One entry point. No argument opens the dialog; a format exports straight
  // through, which is what the older per-builder buttons call.
  global.jvExport = function (format) {
    if (!UI) UI = {};
    if (format) { runFormat(String(format).toLowerCase()); return; }
    openDialog();
  };

  global.JVExporter = {
    collect: collect,
    fromParts: fromParts,
    obj: obj,
    objWelded: objWelded,
    collisionOBJ: collisionOBJ,
    manifest: manifest,
    stl: stl,
    glb: glb,
    fbx: fbx,
    download: download,
    tagged: tagged,
    summary: summary,
    printCheck: printCheck,
    fileSafe: fileSafe,
    profiles: PROFILES,
    profileById: profileById,
    installUI: installUI,
    openDialog: openDialog,
    exportFormat: runFormat,
    currentGroup: root,
    currentModel: modelOf,
    zip: zip,
    makeBundle: makeBundle,
    readmeText: readmeText,
    previewPNG: previewPNG,
    shareCode: shareCode,
    shareCodeNow: shareCodeNow,
    decodeShareCode: decodeShareCode,
    importShareCode: applyShareCode,
    version: '1.5.0'
  };
})(typeof window !== 'undefined' ? window : this);
