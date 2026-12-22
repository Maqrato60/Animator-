// 3D viewport (three.js, bundled offline in vendor/three-bundle.js).
// Objects live in the project like 2D ones (P.objects, o.d3 = true) with Blender-style values:
// x, y, z in metres (Z up), rx, ry, rz in degrees (XYZ Euler), sx, sy, sz scale, op opacity.
// A root group turned -90° around X makes three.js (Y up) read Blender coordinates directly.
(() => {
  const T = window.THREE, A = window.THREE_ADDONS;
  if (!T || !A) return;
  const D2R = Math.PI / 180;
  const KINDS3 = ['cube', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'ico', 'thing3', 'text3', 'gp3', 'camera', 'light'];
  const COLORS3 = { cube: '#c8c8c8', sphere: '#4772b3', cylinder: '#e8a33d', cone: '#e8345a', torus: '#2f9e44', plane: '#9a9a9a', ico: '#7b5cff', thing3: '#ffffff', text3: '#ffffff', gp3: '#000000', camera: '#000000', light: '#ffffff' };

  function make3(kind, opts = {}) {
    const o = window.AnimObjects.make(kind, { color: opts.color || COLORS3[kind] || '#c8c8c8' });
    o.d3 = true; o.name = opts.name || '';
    o.base = { x: opts.x ?? 0, y: opts.y ?? 0, z: opts.z ?? 0, rx: opts.rx ?? 0, ry: opts.ry ?? 0, rz: opts.rz ?? 0, sx: 1, sy: 1, sz: 1, op: 1 };
    if (kind === 'camera') o.lens = opts.lens || 50;
    if (kind === 'gp3') o.strokes = [];
    if (kind === 'thing3' || kind === 'text3') { o.emoji = opts.emoji || null; o.text = opts.text || ''; }
    return o;
  }
  // Blender's startup scene: a cube, a camera and a light
  function defaultScene() {
    return [
      make3('light', { x: 4.08, y: 1.01, z: 5.9, rx: 37.3, ry: 3.16, rz: 106.9 }),
      make3('camera', { x: 7.36, y: -6.93, z: 4.96, rx: 63.6, ry: 0, rz: 46.7 }),
      make3('cube', { z: 0 })
    ];
  }

  // ---- real meshes (vertices, edges, faces), like Blender's primitives; values in Blender space (Z up) ----
  const MESH_KINDS = ['cube', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'ico'];
  function fixWinding(m) {   // closed convex shapes: every face looks outwards
    for (const f of m.f) {
      const n = faceNormal(m, f), c = faceCenter(m, f);
      if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) f.reverse();
    }
    return m;
  }
  function prim(kind) {
    const v = [], f = [], R = (x, n = 5) => +x.toFixed(n);
    const ring = (n, r, z, off = 0) => { const s = v.length; for (let j = 0; j < n; j++) { const a = (j + off) / n * Math.PI * 2; v.push([R(r * Math.cos(a)), R(r * Math.sin(a)), R(z)]); } return s; };
    switch (kind) {
      case 'cube':
        v.push([-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]);
        f.push([0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [3, 0, 4, 7], [1, 2, 6, 5]); break;
      case 'plane': v.push([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]); f.push([0, 1, 2, 3]); break;
      case 'sphere': {
        const S = 32, RG = 16; v.push([0, 0, 1]);
        for (let i = 1; i < RG; i++) ring(S, Math.sin(Math.PI * i / RG), Math.cos(Math.PI * i / RG));
        v.push([0, 0, -1]); const at = (i, j) => 1 + (i - 1) * S + (j % S), bot = v.length - 1;
        for (let j = 0; j < S; j++) f.push([0, at(1, j), at(1, j + 1)], [bot, at(RG - 1, j + 1), at(RG - 1, j)]);
        for (let i = 1; i < RG - 1; i++) for (let j = 0; j < S; j++) f.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
        break;
      }
      case 'cylinder': {
        const S = 32, b = ring(S, 1, -1), t = ring(S, 1, 1);
        for (let j = 0; j < S; j++) f.push([b + j, b + (j + 1) % S, t + (j + 1) % S, t + j]);
        f.push([...Array(S).keys()].map(j => t + j), [...Array(S).keys()].map(j => b + S - 1 - j)); break;
      }
      case 'cone': {
        const S = 32, b = ring(S, 1, -1); v.push([0, 0, 1]); const ap = v.length - 1;
        for (let j = 0; j < S; j++) f.push([b + j, b + (j + 1) % S, ap]);
        f.push([...Array(S).keys()].map(j => b + S - 1 - j)); break;
      }
      case 'torus': {
        const M = 48, N = 12, at = (i, j) => (i % M) * N + (j % N);
        for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) {
          const p = i / M * Math.PI * 2, q = j / N * Math.PI * 2, rr = 1 + 0.25 * Math.cos(q);
          v.push([R(rr * Math.cos(p)), R(rr * Math.sin(p)), R(0.25 * Math.sin(q))]);
        }
        for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) f.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
        return { v, f, e: [] };
      }
      case 'ico': {
        const t = (1 + Math.sqrt(5)) / 2, base = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
        let tris = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
        const nv = p => { const l = Math.hypot(...p); return p.map(c => R(c / l)); };
        base.forEach(p => v.push(nv(p)));
        const mid = {}, md = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (mid[k] == null) { v.push(nv(v[a].map((c, i) => (c + v[b][i]) / 2))); mid[k] = v.length - 1; } return mid[k]; };
        const out = []; for (const [a, b, c] of tris) { const ab = md(a, b), bc = md(b, c), ca = md(c, a); out.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
        tris = out; f.push(...tris); break;
      }
    }
    return fixWinding({ v, f, e: [] });
  }
  function faceNormal(m, f) {   // Newell's method
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < f.length; i++) { const a = m.v[f[i]], b = m.v[f[(i + 1) % f.length]]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
  }
  function faceCenter(m, f) { const c = [0, 0, 0]; for (const i of f) for (let k = 0; k < 3; k++) c[k] += m.v[i][k] / f.length; return c; }
  const primCache = {};
  const meshOf = o => o.mesh || (primCache[o.kind] ||= prim(o.kind));
  function edgesOf(m) {   // every edge once: [a, b] with a < b
    const seen = new Set(), out = [];
    const add = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!seen.has(k)) { seen.add(k); out.push(a < b ? [a, b] : [b, a]); } };
    for (const f of m.f) for (let i = 0; i < f.length; i++) add(f[i], f[(i + 1) % f.length]);
    for (const [a, b] of m.e || []) add(a, b);
    return out;
  }
  // ---- modifiers (non-destructive, like Blender's stack): subsurf, mirror, array ----
  function catmullClark(m) {
    const V = m.v, F = m.f, nv = V.length, out = { v: [], f: [], e: [] };
    const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    const fp = F.map(f => faceCenter(m, f));
    const eMap = new Map(), key = (a, b) => a < b ? a + '_' + b : b + '_' + a;
    F.forEach((f, fi) => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = key(a, b); const e = eMap.get(k) || { a, b, fs: [] }; e.fs.push(fi); eMap.set(k, e); }));
    const vF = Array.from({ length: nv }, () => []), vE = Array.from({ length: nv }, () => []);
    F.forEach((f, fi) => f.forEach(a => vF[a].push(fi)));
    for (const e of eMap.values()) { vE[e.a].push(e); vE[e.b].push(e); }
    // new positions of the old vertices
    for (let i = 0; i < nv; i++) {
      const P = V[i], bnd = vE[i].filter(e => e.fs.length < 2);
      if (bnd.length >= 2) { let s = [P[0] * 6, P[1] * 6, P[2] * 6]; for (const e of bnd.slice(0, 2)) s = add(s, V[e.a === i ? e.b : e.a], 1); out.v.push(s.map(x => x / 8)); continue; }
      const n = vF[i].length; if (!n) { out.v.push(P.slice()); continue; }
      let Fa = [0, 0, 0], Ra = [0, 0, 0];
      for (const fi of vF[i]) Fa = add(Fa, fp[fi], 1 / n);
      for (const e of vE[i]) Ra = add(Ra, V[e.a].map((x, k) => (x + V[e.b][k]) / 2), 1 / vE[i].length);
      out.v.push([0, 1, 2].map(k => (Fa[k] + 2 * Ra[k] + (n - 3) * P[k]) / n));
    }
    const fIdx = fp.map(p => { out.v.push(p); return out.v.length - 1; });
    const eIdx = new Map();
    for (const [k, e] of eMap) {
      const mid = V[e.a].map((x, j) => (x + V[e.b][j]) / 2);
      out.v.push(e.fs.length === 2 ? [0, 1, 2].map(j => (V[e.a][j] + V[e.b][j] + fp[e.fs[0]][j] + fp[e.fs[1]][j]) / 4) : mid);
      eIdx.set(k, out.v.length - 1);
    }
    F.forEach((f, fi) => f.forEach((a, i) => { const n = f.length; out.f.push([a, eIdx.get(key(a, f[(i + 1) % n])), fIdx[fi], eIdx.get(key(f[(i + n - 1) % n], a))]); }));
    return out;
  }
  function mirrorMesh(m, axis) {
    const k = { x: 0, y: 1, z: 2 }[axis] ?? 0, n = m.v.length, map = [], v = m.v.map(p => p.slice());
    m.v.forEach((p, i) => { if (Math.abs(p[k]) < 1e-4) map[i] = i; else { const q = p.slice(); q[k] = -q[k]; v.push(q); map[i] = v.length - 1; } });
    return { v, f: m.f.concat(m.f.map(f => f.map(i => map[i]).reverse())), e: (m.e || []).concat((m.e || []).map(e => e.map(i => map[i]))) };
  }
  function arrayMesh(m, count, rel) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.v.forEach(p => p.forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }));
    const off = [0, 1, 2].map(k => (rel[k] || 0) * (hi[k] - lo[k])), out = { v: [], f: [], e: [] };
    for (let c = 0; c < Math.max(1, Math.min(50, count)); c++) {
      const base = out.v.length; m.v.forEach(p => out.v.push(p.map((x, k) => x + off[k] * c)));
      m.f.forEach(f => out.f.push(f.map(i => i + base))); (m.e || []).forEach(e => out.e.push(e.map(i => i + base)));
    }
    return out;
  }
  let BEVEL = null;
  function solidify(m, th) {     // give a surface thickness: an inner shell plus a rim on open edges
    const n = m.v.length, vn = m.v.map(() => [0, 0, 0]);
    m.f.forEach(f => { const fn = faceNormal(m, f); f.forEach(i => { vn[i][0] += fn[0]; vn[i][1] += fn[1]; vn[i][2] += fn[2]; }); });
    const v = m.v.map(p => p.slice());
    m.v.forEach((p, i) => { const q = vn[i], l = Math.hypot(...q) || 1; v.push([p[0] - q[0] / l * th, p[1] - q[1] / l * th, p[2] - q[2] / l * th].map(x => Math.round(x * 1e5) / 1e5)); });
    const f = m.f.map(x => x.slice()).concat(m.f.map(x => x.map(i => i + n).reverse()));
    const cnt = new Map(); m.f.forEach(x => x.forEach((a, i) => { const b = x[(i + 1) % x.length], k = a < b ? a + '_' + b : b + '_' + a; cnt.set(k, (cnt.get(k) || 0) + 1); }));
    m.f.forEach(x => x.forEach((a, i) => { const b = x[(i + 1) % x.length], k = a < b ? a + '_' + b : b + '_' + a; if (cnt.get(k) === 1) f.push([b, a, a + n, b + n]); }));
    return { v, f, e: [] };
  }
  function applyMods(m, mods) {
    let r = m;
    for (const md of mods || []) {
      if (md.show === false) continue;
      if (md.type === 'subsurf') for (let i = 0; i < Math.max(0, Math.min(3, md.levels ?? 1)); i++) { if (r.f.reduce((s, f) => s + f.length, 0) > 60000) break; r = catmullClark(r); }
      if (md.type === 'mirror') r = mirrorMesh(r, md.axis || 'x');
      if (md.type === 'array') r = arrayMesh(r, md.count ?? 2, [md.ox ?? 1, md.oy ?? 0, md.oz ?? 0]);
      if (md.type === 'solidify') r = solidify(r, md.th ?? 0.1);
      if (md.type === 'bevel' && BEVEL && r.v.length < 5000) r = BEVEL(r, md.w ?? 0.1, md.limit ?? 30);
    }
    return r;
  }
  function geomOf(m, smooth) {   // flat shaded triangles (Blender's default look) or smooth; tri -> face map for picking
    const triFace = [];
    if (smooth) {
      const idx = []; m.f.forEach((f, fi) => { for (let i = 1; i < f.length - 1; i++) { idx.push(f[0], f[i], f[i + 1]); triFace.push(fi); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(m.v.flat(), 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.triFace = triFace;
      return g;
    }
    const pos = [];
    m.f.forEach((f, fi) => { for (let i = 1; i < f.length - 1; i++) { for (const k of [f[0], f[i], f[i + 1]]) pos.push(...m.v[k]); triFace.push(fi); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.userData.triFace = triFace;
    return g;
  }

  function create(canvas, api) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(); scene.background = new T.Color('#393939');
    const world = new T.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);
    const hemi = new T.HemisphereLight('#ffffff', '#555560', 0.9); scene.add(hemi);
    let envTex = null; if (A.RoomEnvironment) { const pm = new T.PMREMGenerator(renderer); envTex = pm.fromScene(new A.RoomEnvironment(), 0.04).texture; }
    const fill = new T.DirectionalLight('#ffffff', 0.5); fill.position.set(-4, 6, 8); scene.add(fill);
    // viewport shading, like Blender's header buttons (Z): wireframe, solid, material preview, rendered
    let shading = 'solid';
    function applyShading(mode) {
      const rendered = mode === 'rendered';
      hemi.intensity = rendered ? 0.25 : mode === 'material' ? 0.5 : 0.9; fill.visible = !rendered;
      scene.environment = mode === 'material' || rendered ? envTex : null; scene.environmentIntensity = rendered ? 0.35 : 0.8;
      for (const e of nodes.values()) {
        const u = e.node.userData;
        if (u.light) { u.light.visible = rendered; u.light.castShadow = rendered; }
        if (u.mesh) { u.mesh.material.wireframe = mode === 'wire'; u.mesh.castShadow = u.mesh.receiveShadow = rendered; }
      }
    }
    // floor grid and the red X / green Y axes, viewport only (layer 1)
    const helpers = new T.Group(); scene.add(helpers);
    const grid = new T.GridHelper(40, 40, '#555555', '#474747'); helpers.add(grid);
    const axis = (a, b, c) => { const g = new T.BufferGeometry().setFromPoints([a, b]); return new T.Line(g, new T.LineBasicMaterial({ color: c })); };
    helpers.add(axis(new T.Vector3(-20, 0.001, 0), new T.Vector3(20, 0.001, 0), '#d14a4a'));
    helpers.add(axis(new T.Vector3(0, 0.001, 20), new T.Vector3(0, 0.001, -20), '#6ea53b'));
    helpers.traverse(o => o.layers.set(1));

    const view = new T.PerspectiveCamera(40, 1, 0.05, 500); view.layers.enable(1);
    view.position.set(4, 9, 16);
    const orbit = new A.OrbitControls(view, canvas);
    orbit.target.set(0, 0.5, 0); orbit.enableDamping = false; orbit.zoomSpeed = 1.2;
    orbit.mouseButtons = { LEFT: null, MIDDLE: T.MOUSE.ROTATE, RIGHT: T.MOUSE.ROTATE };   // Shift + drag pans
    orbit.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN };
    orbit.addEventListener('change', () => { if (!rendering) render(); });
    const gizmo = new A.TransformControls(view, canvas);
    gizmo.setSize(1.1); gizmo.setSpace('local');   // local axes = Blender's: red X, green Y, blue Z up
    const gh = gizmo.getHelper ? gizmo.getHelper() : gizmo; scene.add(gh);
    let dragging = false;
    gizmo.addEventListener('dragging-changed', e => {
      orbit.enabled = !e.value; dragging = e.value;
      if (e.value) api.snapshot(); else { readBack(); api.changed(); }
    });
    gizmo.addEventListener('objectChange', () => { readBack(); api.changed(true); });

    const nodes = new Map();   // object id -> { node, kind, sig }
    let camView = false, rendering = false;

    function spriteTex(o) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (o.emoji) { g.font = '200px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.fillText(o.emoji, 128, 140); }
      else { g.font = '800 64px "Segoe UI", system-ui, sans-serif'; g.fillStyle = o.color || '#fff'; g.fillText((o.text || '?').slice(0, 12), 128, 128); }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    }
    // what the viewport shows: the modifier result, or the bare mesh while editing / sculpting it
    const bare = o => (ed.on && ed.id === o.id) || (sc.on && sc.id === o.id);
    const gkey = o => (o.mv || 0) + '|' + JSON.stringify(o.mods || []) + '|' + !!o.smooth + '|' + bare(o);
    const rgeom = o => geomOf(bare(o) ? meshOf(o) : applyMods(meshOf(o), o.mods), !!o.smooth);
    const sc = { on: false, id: null };
    const lineMat = c => new T.LineBasicMaterial({ color: c });
    function build(o) {
      let node;
      if (o.kind === 'camera') {
        node = new T.Group();
        const cam = new T.PerspectiveCamera(40, 4 / 3, 0.05, 500); node.add(cam); node.userData.cam = cam;
        const s = 0.6, d = 1.1, pts = [[0, 0, 0], [-s, -s * 0.75, -d], [0, 0, 0], [s, -s * 0.75, -d], [0, 0, 0], [s, s * 0.75, -d], [0, 0, 0], [-s, s * 0.75, -d],
          [-s, -s * 0.75, -d], [s, -s * 0.75, -d], [s, -s * 0.75, -d], [s, s * 0.75, -d], [s, s * 0.75, -d], [-s, s * 0.75, -d], [-s, s * 0.75, -d], [-s, -s * 0.75, -d],
          [-s * 0.5, s * 0.85, -d], [0, s * 1.3, -d], [0, s * 1.3, -d], [s * 0.5, s * 0.85, -d], [s * 0.5, s * 0.85, -d], [-s * 0.5, s * 0.85, -d]].map(p => new T.Vector3(...p));
        const ln = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), lineMat('#111111')); ln.layers.set(1); node.add(ln); node.userData.lines = ln;
        const hit = new T.Mesh(new T.ConeGeometry(0.8, 1.1, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.55), new T.MeshBasicMaterial({ visible: false })); hit.layers.set(1); node.add(hit);
      } else if (o.kind === 'light') {
        node = new T.Group();
        const L = new T.DirectionalLight('#ffffff', 2.6); L.position.set(0, 0, 0); const tg = new T.Object3D(); tg.position.set(0, 0, -1); node.add(L, tg); L.target = tg; node.userData.light = L;
        L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.1, far: 60 }); L.shadow.bias = -0.0005; L.shadow.normalBias = 0.02;
        const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0), new T.Vector3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0)); }
        pts.push(new T.Vector3(0, 0, 0), new T.Vector3(0, 0, -2.5));
        const ln = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), lineMat('#111111')); ln.layers.set(1); node.add(ln); node.userData.lines = ln;
        const ball = new T.Mesh(new T.SphereGeometry(0.2, 16, 8), new T.MeshBasicMaterial({ color: '#ffe066' })); ball.layers.set(1); node.add(ball);
      } else if (o.kind === 'gp3') {
        node = new T.Group(); const inner = new T.Group(); node.add(inner); node.userData.gp = inner; node.userData.mv = o.mv || 0; gpBuild(inner, o);
      } else if (o.kind === 'thing3' || o.kind === 'text3') {
        node = new T.Group();
        const sp = new T.Sprite(new T.SpriteMaterial({ map: spriteTex(o), transparent: true })); sp.scale.set(2, 2, 2); node.add(sp); node.userData.sprite = sp;
      } else {
        node = new T.Group();
        const mat = new T.MeshStandardMaterial({ color: o.color, roughness: 0.55, metalness: 0.05, side: T.DoubleSide, transparent: true, flatShading: !o.smooth, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        const mesh = new T.Mesh(rgeom(o), mat); node.add(mesh); node.userData.mesh = mesh; node.userData.gk = gkey(o);
        const out = new T.Mesh(mesh.geometry, new T.MeshBasicMaterial({ color: '#ffa028', side: T.BackSide })); out.layers.set(1); out.visible = false; node.add(out); node.userData.outline = out;
      }
      node.userData.id = o.id; node.traverse(n => n.userData.id = o.id);
      return node;
    }
    const sigOf = o => o.kind + '|' + (o.emoji || '') + '|' + (o.text || '') + '|' + (o.kind === 'text3' ? o.color : '');
    function sync(frame) {
      const P = api.project(), objs = P.objects.filter(o => o.d3), seen = new Set(), selId = api.selected();
      for (const o of objs) {
        seen.add(o.id);
        let e = nodes.get(o.id);
        if (!e || e.sig !== sigOf(o)) { if (e) e.node.removeFromParent(); e = { node: build(o), sig: sigOf(o) }; nodes.set(o.id, e); world.add(e.node); }
        const n = e.node, s = window.AnimObjects.stateAt(o, frame);
        if (!(dragging && gizmo.object === n) && !(modal && modal.node === n)) {
          n.position.set(s.x, s.y, s.z); n.rotation.set(s.rx * D2R, s.ry * D2R, s.rz * D2R, 'ZYX');   // Blender's XYZ Euler = three's ZYX
          n.scale.set(s.sx || 1e-4, s.sy || 1e-4, s.sz || 1e-4);
        }
        n.visible = !o.hidden;
        const u = n.userData, sel = o.id === selId;
        if (u.gp && u.mv !== (o.mv || 0)) { gpBuild(u.gp, o); u.mv = o.mv || 0; }
        if (u.mesh && u.gk !== gkey(o)) { const g = rgeom(o); u.mesh.geometry.dispose(); u.mesh.geometry = g; u.outline.geometry = g; u.gk = gkey(o); u.mesh.material.flatShading = !o.smooth; u.mesh.material.needsUpdate = true; }
        if (u.mesh) { const M = o.mat || {}; u.mesh.material.metalness = M.metal ?? 0; u.mesh.material.roughness = M.rough ?? 0.5; u.mesh.material.emissive.set(o.color); u.mesh.material.emissiveIntensity = M.emit ?? 0; }
        if (u.mesh) { u.mesh.material.color.set(o.color); u.mesh.material.opacity = Math.max(0, Math.min(1, s.op)); u.outline.visible = sel && !(ed.on && ed.id === o.id); u.outline.scale.setScalar(1 + 0.035 / Math.max(0.2, Math.max(n.scale.x, n.scale.y, n.scale.z))); }
        if (u.sprite) u.sprite.material.opacity = Math.max(0, Math.min(1, s.op));
        if (u.lines) u.lines.material.color.set(sel ? '#ffa028' : '#111111');
        if (u.light) u.light.color.set(o.color);
        if (u.cam) { u.cam.userData.lens = o.lens || 50; }
      }
      for (const [id, e] of nodes) if (!seen.has(id)) { e.node.removeFromParent(); nodes.delete(id); }
      for (const o of objs) {   // parenting (Ctrl+P): a child's values are relative to its parent, like Blender
        const n = nodes.get(o.id).node, want = (o.parent && nodes.get(o.parent)?.node) || world;
        if (n.parent !== want) { let p = want, loop = false; while (p) { if (p === n) loop = true; p = p.parent; } (loop ? world : want).add(n); }
      }
      const sel = selId && nodes.get(selId);
      if (ed.on || modal || dr.on || sc.on) { if (gizmo.object) gizmo.detach(); }
      else if (sel && !sel.node.visible) gizmo.detach();
      else if (sel && gizmo.object !== sel.node) gizmo.attach(sel.node);
      else if (!sel && gizmo.object) gizmo.detach();
    }
    // gizmo moved something: write it back as Blender values (keys if that property is animated)
    function readBack() {
      const n = gizmo.object; if (!n) return;
      const o = api.project().objects.find(x => x.id === n.userData.id); if (!o) return;
      const f = api.frame(), O = window.AnimObjects, r = n.rotation, R = v => Math.round(v * 1000) / 1000;
      const vals = { x: n.position.x, y: n.position.y, z: n.position.z, rx: r.x / D2R, ry: r.y / D2R, rz: r.z / D2R, sx: n.scale.x, sy: n.scale.y, sz: n.scale.z };
      const mode = gizmo.getMode(), use = mode === 'translate' ? ['x', 'y', 'z'] : mode === 'rotate' ? ['rx', 'ry', 'rz'] : ['sx', 'sy', 'sz'];
      for (const p of use) O.setProp(o, p, f, R(vals[p]));
    }
    function sceneCam() {
      const P = api.project(), c = P.objects.find(o => o.d3 && o.kind === 'camera' && !o.hidden);
      const e = c && nodes.get(c.id); return e ? e.node.userData.cam : null;
    }
    function lensFov(cam, aspect) {   // Blender: 36 mm sensor across the wider side
      const lens = cam.userData.lens || 50, half = Math.atan(18 / lens);
      cam.fov = (aspect >= 1 ? 2 * Math.atan(Math.tan(half) / aspect) : 2 * half) / D2R; cam.aspect = aspect; cam.updateProjectionMatrix();
    }
    let W = 1, H = 1;
    function resize() {
      const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      renderer.setSize(W, H, false); view.aspect = W / H; view.updateProjectionMatrix(); render();
    }
    function render() {
      if (!api.active()) return;
      rendering = true; sync(api.frame()); applyShading(shading);
      if (ed.on) { const o = curO(), n = nodeOf(o); if (o?.mesh && n) drawOverlay(o, n); else overlay.visible = false; }
      const P = api.project(), cam = camView && sceneCam();
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.setClearColor('#393939'); renderer.clear();
      if (cam) {
        // camera view: the shot in the middle, darkened passepartout around it
        const a = P.width / P.height; let w = W - 40, h = w / a; if (h > H - 70) { h = H - 70; w = h * a; }
        const x = (W - w) / 2, y = (H - h) / 2 - 10;
        lensFov(cam, a); cam.layers.set(0); scene.background = new T.Color('#5a5a5a');
        renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
        gh.visible = false; renderer.render(scene, cam); gh.visible = true; renderer.setScissorTest(false);
        scene.background = new T.Color('#393939');
      } else {
        renderer.render(scene, view);
      }
      rendering = false;
    }
    // a frame of the final animation (export): through the scene camera, no helpers
    const off = { r: null };
    function reparent(o, pid) {   // keep the object where it is on screen (Blender's Keep Transform)
      const n = nodeOf(o); if (!n) return; world.updateMatrixWorld(true); const wm = n.matrixWorld.clone();
      if (pid) o.parent = pid; else delete o.parent;
      sync(api.frame()); world.updateMatrixWorld(true);
      const pn = n.parent || world, lm = pn.matrixWorld.clone().invert().multiply(wm);
      const pos = new T.Vector3(), q = new T.Quaternion(), sc3 = new T.Vector3(); lm.decompose(pos, q, sc3);
      const eu = new T.Euler().setFromQuaternion(q, 'ZYX'), O = window.AnimObjects, f = api.frame(), R = v => Math.round(v * 1000) / 1000;
      const vals = { x: pos.x, y: pos.y, z: pos.z, rx: eu.x / D2R, ry: eu.y / D2R, rz: eu.z / D2R, sx: sc3.x, sy: sc3.y, sz: sc3.z };
      for (const p in vals) O.setProp(o, p, f, R(vals[p]));
      render();
    }
    function renderTo(frame, w, h) {
      sync(frame); applyShading('rendered');
      const cam = sceneCam() || view;
      if (!off.r) { off.c = document.createElement('canvas'); off.r = new T.WebGLRenderer({ canvas: off.c, antialias: true, preserveDrawingBuffer: true }); off.r.outputColorSpace = T.SRGBColorSpace; off.r.shadowMap.enabled = true; off.r.shadowMap.type = T.PCFSoftShadowMap; }
      off.r.setPixelRatio(1); off.r.setSize(w, h, false);
      const keep = cam.layers.mask; if (cam !== view) lensFov(cam, w / h); else { view.aspect = w / h; view.updateProjectionMatrix(); }
      cam.layers.set(0); gh.visible = false;
      scene.background = new T.Color(api.project().background3 || '#5a5a5a');
      off.r.render(scene, cam);
      scene.background = new T.Color('#393939'); gh.visible = true; cam.layers.mask = keep;
      if (cam === view) { view.aspect = W / H; view.updateProjectionMatrix(); }
      applyShading(shading);
      return off.c;
    }
    const ray = new T.Raycaster(); ray.layers.enableAll(); ray.params.Line.threshold = 0.08;
    // ---- Edit Mode (meshes) and Blender-style modal G / R / S / E ----
    const ed = { on: false, id: null, mode: 1, sel: new Set() };   // mode 1 vertices, 2 edges, 3 faces
    const curO = () => api.project().objects.find(o => o.id === (ed.on ? ed.id : api.selected()));
    const nodeOf = o => o && nodes.get(o.id)?.node;
    const BL = v3 => world.worldToLocal(v3.clone());     // three world -> Blender space
    const TW = v3 => world.localToWorld(v3.clone());     // Blender space -> three world
    let mouse = { x: 0, y: 0 }, modal = null;
    const prop = { on: false, r: 1 };   // proportional editing (O), radius in metres; wheel changes it while transforming
    const ndc = (x, y) => { const r = canvas.getBoundingClientRect(); return new T.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); };
    const toScreen = wv => { const p = wv.clone().project(view), r = canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, z: p.z }; };
    const vWorld = (node, p) => node.localToWorld(new T.Vector3(p[0], p[1], p[2]));
    function snap() { const o = curO(); if (ed.on && o?.mesh) o.mesh.s = [...ed.sel]; api.snapshot(); }   // undo brings the selection back too
    function setEdit(on) {
      const o = api.project().objects.find(x => x.id === api.selected());
      if (on && !(o && o.d3 && MESH_KINDS.includes(o.kind))) return false;
      if (on) {
        if (!o.mesh) o.mesh = JSON.parse(JSON.stringify(prim(o.kind)));
        if (ed.on && ed.id === o.id) ed.sel = new Set((o.mesh.s || [...ed.sel]).filter(i => i < o.mesh.v.length));   // still editing (after undo)
        else ed.sel = new Set(o.mesh.v.map((_, i) => i));
        ed.on = true; ed.id = o.id;   // Blender enters with everything selected (new mesh)
        gizmo.detach();
      } else { ed.on = false; ed.id = null; overlay.visible = false; }
      render(); return true;
    }
    // overlay: vertices, edges and selected faces of the mesh being edited
    const overlay = new T.Group(); overlay.visible = false; overlay.renderOrder = 5;
    function bump(o) { o.mv = (o.mv || 0) + 1; }
    function drawOverlay(o, node) {
      overlay.clear(); if (overlay.parent !== node) node.add(overlay);
      overlay.visible = true;
      const m = o.mesh, S = ed.sel, vs = [], vc = [], es = [], ec = [], fp = [];
      const on = '#ff8a00', off = '#000000', cOn = new T.Color(on), cOff = new T.Color(off);
      if (ed.mode === 1) m.v.forEach((p, i) => { vs.push(...p); const c = S.has(i) ? cOn : cOff; vc.push(c.r, c.g, c.b); });
      for (const [a, b] of edgesOf(m)) { es.push(...m.v[a], ...m.v[b]); const c = S.has(a) && S.has(b) ? cOn : cOff; ec.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      for (const f of m.f) if (f.every(i => S.has(i))) for (let i = 1; i < f.length - 1; i++) for (const k of [f[0], f[i], f[i + 1]]) fp.push(...m.v[k]);
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(es, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(ec, 3));
      overlay.add(new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true })));
      if (vs.length) { const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(vs, 3)); pg.setAttribute('color', new T.Float32BufferAttribute(vc, 3)); overlay.add(new T.Points(pg, new T.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true }))); }
      if (fp.length) { const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); overlay.add(new T.Mesh(fg, new T.MeshBasicMaterial({ color: on, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false }))); }
      if (ed.mode === 3) {   // face dots
        const dp = [], dc = []; m.f.forEach(f => { dp.push(...faceCenter(m, f)); const c = f.every(i => S.has(i)) ? cOn : cOff; dc.push(c.r, c.g, c.b); });
        const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); dg.setAttribute('color', new T.Float32BufferAttribute(dc, 3));
        overlay.add(new T.Points(dg, new T.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true })));
      }
      overlay.traverse(n => n.layers.set(1));
    }
    // picking a vertex / edge / face under the mouse
    function pick(x, y) {
      const o = curO(), node = nodeOf(o); if (!o?.mesh || !node) return null;
      const m = o.mesh;
      if (ed.mode === 1) {
        let best = null, bd = 14 * 14;
        m.v.forEach((p, i) => { const s = toScreen(vWorld(node, p)), d = (s.x - x) ** 2 + (s.y - y) ** 2; if (s.z < 1 && d < bd) { bd = d; best = [i]; } });
        return best;
      }
      if (ed.mode === 2) {
        let best = null, bd = 10;
        for (const [a, b] of edgesOf(m)) {
          const A = toScreen(vWorld(node, m.v[a])), B = toScreen(vWorld(node, m.v[b]));
          const dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / l2));
          const d = Math.hypot(A.x + t * dx - x, A.y + t * dy - y); if (d < bd) { bd = d; best = [a, b]; }
        }
        return best;
      }
      ray.setFromCamera(ndc(x, y), view);
      const mesh = node.userData.mesh, h = ray.intersectObject(mesh, false)[0];
      if (!h) return null;
      return m.f[mesh.geometry.userData.triFace[h.faceIndex]].slice();
    }
    function selectClick(x, y, add) {
      const hit = pick(x, y);
      if (!add) ed.sel.clear();
      if (hit) { const all = hit.every(i => ed.sel.has(i)); for (const i of hit) if (add && all) ed.sel.delete(i); else ed.sel.add(i); }
      render(); api.changed(true);
    }
    function boxSelect(r0, r1, mode) {
      const o = curO(), node = nodeOf(o); if (!o?.mesh) return;
      const x0 = Math.min(r0.x, r1.x), x1 = Math.max(r0.x, r1.x), y0 = Math.min(r0.y, r1.y), y1 = Math.max(r0.y, r1.y);
      const inside = p => { const s = toScreen(vWorld(node, p)); return s.z < 1 && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1; };
      if (mode === 'set') ed.sel.clear();
      if (ed.mode === 3) { for (const f of o.mesh.f) if (inside(faceCenter(o.mesh, f))) for (const i of f) mode === 'sub' ? ed.sel.delete(i) : ed.sel.add(i); }
      else o.mesh.v.forEach((p, i) => { if (inside(p)) mode === 'sub' ? ed.sel.delete(i) : ed.sel.add(i); });
      render(); api.changed(true);
    }
    // mesh operations
    function selFaces(m) { return m.f.map((f, i) => f.every(k => ed.sel.has(k)) ? i : -1).filter(i => i >= 0); }
    function cleanup(m) {   // drop unused vertices and renumber
      const used = new Set(); m.f.forEach(f => f.forEach(i => used.add(i))); (m.e || []).forEach(e => e.forEach(i => used.add(i)));
      const map = new Map(), v = []; m.v.forEach((p, i) => { if (used.has(i)) { map.set(i, v.length); v.push(p); } });
      m.v = v; m.f = m.f.map(f => f.map(i => map.get(i))); m.e = (m.e || []).map(e => e.map(i => map.get(i)));
      ed.sel = new Set([...ed.sel].filter(i => map.has(i)).map(i => map.get(i)));
    }
    function opSeparate() {   // P: the selected faces become a new object
      const o = curO(); if (!ed.on || !o) return null;
      const m = o.mesh, isSel = f => f.every(i => ed.sel.has(i)), fs = m.f.filter(isSel); if (!fs.length) return null;
      snap();
      const pick = faces => { const map = new Map(), v = []; return { v, e: [], f: faces.map(x => x.map(i => { if (!map.has(i)) { map.set(i, v.length); v.push(m.v[i].slice()); } return map.get(i); })) }; };
      const out = pick(fs); o.mesh = pick(m.f.filter(f => !isSel(f))); ed.sel.clear(); bump(o); render();
      return out;
    }
    function opDelete() {
      const o = curO(), m = o.mesh; if (!ed.sel.size) return;
      snap();
      if (ed.mode === 3) { const fs = new Set(selFaces(m)); m.f = m.f.filter((_, i) => !fs.has(i)); }
      else if (ed.mode === 2) { const es = new Set(edgesOf(m).filter(([a, b]) => ed.sel.has(a) && ed.sel.has(b)).map(([a, b]) => a + '_' + b)); const has = f => f.some((a, i) => { const b = f[(i + 1) % f.length]; return es.has(Math.min(a, b) + '_' + Math.max(a, b)); }); m.f = m.f.filter(f => !has(f)); m.e = (m.e || []).filter(([a, b]) => !es.has(Math.min(a, b) + '_' + Math.max(a, b))); }
      else { m.f = m.f.filter(f => !f.some(i => ed.sel.has(i))); m.e = (m.e || []).filter(e => !e.some(i => ed.sel.has(i))); m.v.forEach((_, i) => { if (ed.sel.has(i)) m.v[i] = null; }); m.f = m.f.filter(f => f.every(i => m.v[i])); }
      if (ed.mode === 1) { const keep = m.v.map(p => !!p); const map = new Map(), v = []; m.v.forEach((p, i) => { if (keep[i]) { map.set(i, v.length); v.push(p); } }); m.v = v; m.f = m.f.map(f => f.map(i => map.get(i))); m.e = m.e.map(e => e.map(i => map.get(i))); ed.sel.clear(); }
      else { ed.sel.clear(); cleanup(m); }
      bump(o); render(); api.changed();
    }
    function opFace() {   // F: face from the selected vertices (2 vertices: an edge)
      const o = curO(), m = o.mesh, ids = [...ed.sel]; if (ids.length < 2) return false;
      snap();
      if (ids.length === 2) { (m.e ||= []).push(ids); bump(o); render(); api.changed(); return true; }
      const c = [0, 0, 0]; ids.forEach(i => m.v[i].forEach((x, k) => c[k] += x / ids.length));
      const n = faceNormal(m, ids); let ax = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      const u = new T.Vector3(...ax).cross(new T.Vector3(...n)).normalize(), w = new T.Vector3(...n).cross(u);
      ids.sort((a, b) => { const pa = new T.Vector3(...m.v[a]).sub(new T.Vector3(...c)), pb = new T.Vector3(...m.v[b]).sub(new T.Vector3(...c)); return Math.atan2(pa.dot(w), pa.dot(u)) - Math.atan2(pb.dot(w), pb.dot(u)); });
      const f = ids, fc = faceCenter(m, f), on = faceNormal(m, f), mc = m.v.reduce((s, p) => s.map((x, k) => x + p[k] / m.v.length), [0, 0, 0]);
      if ((fc[0] - mc[0]) * on[0] + (fc[1] - mc[1]) * on[1] + (fc[2] - mc[2]) * on[2] < 0) f.reverse();
      m.f.push(f); bump(o); render(); api.changed(); return true;
    }
    function opMerge() {   // M: merge at center
      const o = curO(), m = o.mesh, ids = [...ed.sel]; if (ids.length < 2) return;
      snap();
      const c = [0, 0, 0]; ids.forEach(i => m.v[i].forEach((x, k) => c[k] += x / ids.length));
      const keep = ids[0]; m.v[keep] = c.map(x => +x.toFixed(5));
      const rm = new Set(ids.slice(1)), re = i => rm.has(i) ? keep : i;
      m.f = m.f.map(f => f.map(re).filter((x, i, a) => x !== a[(i + 1) % a.length])).filter(f => f.length >= 3);
      m.e = (m.e || []).map(e => e.map(re)).filter(([a, b]) => a !== b);
      ed.sel = new Set([keep]); cleanup(m); bump(o); render(); api.changed();
    }
    function opExtrude() {   // E: faces as one region, else edges, else vertices; then move
      const o = curO(), m = o.mesh; if (!ed.sel.size) return;
      snap();
      const fsel = selFaces(m), dup = new Map(), nv = i => { if (!dup.has(i)) { m.v.push(m.v[i].slice()); dup.set(i, m.v.length - 1); } return dup.get(i); };
      let normal = null;
      if (fsel.length) {
        const cnt = new Map(), key = (a, b) => Math.min(a, b) + '_' + Math.max(a, b);
        for (const fi of fsel) { const f = m.f[fi]; f.forEach((a, i) => { const k = key(a, f[(i + 1) % f.length]); cnt.set(k, (cnt.get(k) || 0) + 1); }); }
        const nn = [0, 0, 0]; for (const fi of fsel) faceNormal(m, m.f[fi]).forEach((x, k) => nn[k] += x);
        const sides = [];
        for (const fi of fsel) { const f = m.f[fi]; f.forEach((a, i) => { const b = f[(i + 1) % f.length]; if (cnt.get(key(a, b)) === 1) sides.push([a, b, nv(b), nv(a)]); }); }
        for (const fi of fsel) m.f[fi] = m.f[fi].map(nv);
        m.f.push(...sides);
        normal = new T.Vector3(...nn).normalize();
      } else {
        const es = edgesOf(m).filter(([a, b]) => ed.sel.has(a) && ed.sel.has(b));
        if (es.length) for (const [a, b] of es) m.f.push([a, b, nv(b), nv(a)]);
        else for (const i of ed.sel) (m.e ||= []).push([i, nv(i)]);
      }
      ed.sel = new Set(dup.values()); bump(o); render();
      startModal('move', { extrude: true, normal, noSnap: true });
    }
    // ---- modal transform: the mouse moves / turns / sizes, X Y Z lock an axis, click or Enter confirms, right click or Esc cancels
    const AX = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };   // Blender space
    const toW = vB => vB.clone().applyQuaternion(world.quaternion);                 // a direction, Blender -> three world
    const toB = vW => vW.clone().applyQuaternion(world.quaternion.clone().invert()); // a direction, three world -> Blender
    function startModal(type, opt = {}) {
      const o = curO(), node = nodeOf(o); if (!o || !node || o.hidden) return false;
      if (ed.on && !ed.sel.size) return false;
      if (!opt.noSnap) snap();
      const md = { type, o, node, axis: opt.normal ? 'n' : null, extrude: !!opt.extrude, m0: { ...mouse } };
      node.updateMatrixWorld(true);
      if (ed.on) {
        md.ids = [...ed.sel]; md.orig = md.ids.map(i => o.mesh.v[i].slice());
        const cL = new T.Vector3(); md.ids.forEach(i => cL.add(new T.Vector3(...o.mesh.v[i]))); cL.divideScalar(md.ids.length);
        md.pivot = node.localToWorld(cL.clone());
        if (opt.normal) md.normalW = node.localToWorld(cL.clone().add(opt.normal)).sub(md.pivot).normalize();
        if (prop.on && !opt.extrude) propWeights(md);
      } else {
        md.pos = node.position.clone(); md.quat = node.quaternion.clone(); md.scale = node.scale.clone();
        md.pivot = node.getWorldPosition(new T.Vector3());
      }
      md.ps = toScreen(md.pivot);
      modal = md; orbit.enabled = false; gizmo.enabled = false; hint(); return true;
    }
    function propWeights(md) {      // unselected vertices near the selection follow it, with a smooth falloff
      const sel = new Set(md.ids), W = md.ids.map((i, k) => md.node.localToWorld(new T.Vector3(...md.orig[k])));
      md.pIds = []; md.pOrig = []; md.pW = [];
      md.o.mesh.v.forEach((p, i) => {
        if (sel.has(i)) return;
        const w = md.node.localToWorld(new T.Vector3(...p)); let d = Infinity; for (const q of W) d = Math.min(d, w.distanceTo(q));
        if (d >= prop.r) return; const t = 1 - d / prop.r;
        md.pIds.push(i); md.pOrig.push(md.pOrig0?.[i] || p.slice()); md.pW.push(t * t * (3 - 2 * t));
      });
    }
    const AXN = { x: 'X', y: 'Y', z: 'Z', n: 'Normal' };
    function hint() { api.hint?.(modal ? { type: modal.type, axis: (modal.axis ? AXN[modal.axis] : '') + (prop.on && ed.on && modal.pIds ? (modal.axis ? ' · ' : '') + 'O ' + prop.r.toFixed(2) + ' m' : '') } : null); }
    function planeHit(x, y, pivot) {
      ray.setFromCamera(ndc(x, y), view);
      const n = view.getWorldDirection(new T.Vector3()), pl = new T.Plane().setFromNormalAndCoplanarPoint(n, pivot);
      return ray.ray.intersectPlane(pl, new T.Vector3());
    }
    function alongAxis(x, y, p, dir) {   // where the mouse ray passes closest to the line p + s * dir
      ray.setFromCamera(ndc(x, y), view);
      const r = ray.ray, w0 = p.clone().sub(r.origin), b = dir.dot(r.direction), d = dir.dot(w0), e = r.direction.dot(w0), den = 1 - b * b;
      return Math.abs(den) > 1e-6 ? (b * e - d) / den : 0;
    }
    function modalUpdate() {
      const md = modal; if (!md) return;
      if (md.type === 'slide') { slideUpdate(md); render(); api.changed(true); return; }
      const { node, o } = md;
      const axW = md.axis === 'n' ? md.normalW : md.axis ? toW(AX[md.axis]) : null;
      let dW = new T.Vector3(), ang = 0, fac = 1;
      if (md.type === 'move') {
        if (axW) dW = axW.clone().multiplyScalar(alongAxis(mouse.x, mouse.y, md.pivot, axW) - alongAxis(md.m0.x, md.m0.y, md.pivot, axW));
        else { const a = planeHit(md.m0.x, md.m0.y, md.pivot), b = planeHit(mouse.x, mouse.y, md.pivot); if (!a || !b) return; dW = b.sub(a); }
      } else {
        const v0x = md.m0.x - md.ps.x, v0y = md.m0.y - md.ps.y, v1x = mouse.x - md.ps.x, v1y = mouse.y - md.ps.y;
        if (md.type === 'rot') ang = -(Math.atan2(v1y, v1x) - Math.atan2(v0y, v0x));
        else fac = Math.hypot(v1x, v1y) / Math.max(1, Math.hypot(v0x, v0y));
      }
      const toViewer = view.getWorldDirection(new T.Vector3()).negate();
      const rW = axW ? (axW.dot(toViewer) < 0 ? axW.clone().negate() : axW.clone()) : toViewer;
      // Ctrl snaps like Blender's increments: 1 m (Shift+Ctrl 0.1 m), 5° (Shift 1°), scale 0.1
      if (mouse.ctrl) {
        const st = mouse.shift ? 0.1 : 1;
        if (md.type === 'move') { if (axW) { const L = dW.dot(axW); dW = axW.clone().multiplyScalar(Math.round(L / st) * st); } else dW.set(Math.round(dW.x / st) * st, Math.round(dW.y / st) * st, Math.round(dW.z / st) * st); }
        else if (md.type === 'rot') { const s5 = (mouse.shift ? 1 : 5) * Math.PI / 180; ang = Math.round(ang / s5) * s5; }
        else fac = Math.round(fac * (mouse.shift ? 100 : 10)) / (mouse.shift ? 100 : 10);
      }
      md.live = { dW: dW.clone(), ang, fac };
      if (ed.on) {
        const put = (i, base, k) => {
          const w = node.localToWorld(new T.Vector3(...base)).add(dW.clone().multiplyScalar(k));
          if (md.type === 'rot') w.sub(md.pivot).applyQuaternion(new T.Quaternion().setFromAxisAngle(rW, ang * k)).add(md.pivot);
          if (md.type === 'scale') { const f = 1 + (fac - 1) * k, r = w.clone().sub(md.pivot); if (axW) r.add(axW.clone().multiplyScalar(r.dot(axW) * (f - 1))); else r.multiplyScalar(f); w.copy(md.pivot).add(r); }
          const l = node.worldToLocal(w); o.mesh.v[i] = [+l.x.toFixed(5), +l.y.toFixed(5), +l.z.toFixed(5)];
        };
        md.ids.forEach((i, k) => put(i, md.orig[k], 1));
        (md.pIds || []).forEach((i, k) => put(i, md.pOrig[k], md.pW[k]));
        bump(o);
      } else {
        node.position.copy(md.pos).add(toB(dW)); node.quaternion.copy(md.quat); node.scale.copy(md.scale);
        if (md.type === 'rot') node.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(toB(rW), ang));
        if (md.type === 'scale') { if (md.axis && md.axis !== 'n') node.scale[md.axis] = md.scale[md.axis] * fac; else node.scale.copy(md.scale).multiplyScalar(fac); }
      }
      render(); api.changed(true);
    }
    function endModal(ok) {
      const md = modal; if (!md) return; modal = null; orbit.enabled = true; gizmo.enabled = true;
      if (!ok) {
        if (ed.on) { md.ids.forEach((i, k) => { md.o.mesh.v[i] = md.orig[k]; }); (md.pIds || []).forEach((i, k) => { md.o.mesh.v[i] = md.pOrig[k]; }); bump(md.o); }
        if (md.extrude) api.undo?.();
      } else if (!ed.on) {
        const n = md.node, O = window.AnimObjects, f = api.frame(), R = v => Math.round(v * 1000) / 1000;
        n.rotation.setFromQuaternion(n.quaternion, 'ZYX');
        const vals = { x: n.position.x, y: n.position.y, z: n.position.z, rx: n.rotation.x / D2R, ry: n.rotation.y / D2R, rz: n.rotation.z / D2R, sx: n.scale.x, sy: n.scale.y, sz: n.scale.z };
        const use = md.type === 'move' ? ['x', 'y', 'z'] : md.type === 'rot' ? ['rx', 'ry', 'rz'] : ['sx', 'sy', 'sz'];
        for (const p of use) O.setProp(md.o, p, f, R(vals[p]));
      }
      hint(); render(); api.changed();
    }
    addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }; if (modal) modalUpdate(); else if (tool2) tool2Update(); else if (box) drawBox(e); });
    canvas.addEventListener('pointerdown', e => {
      if (tool2) { e.preventDefault(); e.stopImmediatePropagation(); endTool2(e.button === 0 && (tool2.kind !== 'loopcut' || !!tool2.fresh)); return; }
      if (!modal) return;
      e.preventDefault(); e.stopImmediatePropagation(); endModal(e.button === 0);
    }, true);
    // left drag in Edit Mode: box select (Shift adds, Ctrl removes)
    let box = null; const boxEl = document.createElement('div'); boxEl.className = 'boxsel'; boxEl.hidden = true; document.body.append(boxEl);
    function drawBox(e) { const x0 = Math.min(box.x, e.clientX), y0 = Math.min(box.y, e.clientY); Object.assign(boxEl.style, { left: x0 + 'px', top: y0 + 'px', width: Math.abs(e.clientX - box.x) + 'px', height: Math.abs(e.clientY - box.y) + 'px' }); if (Math.hypot(e.clientX - box.x, e.clientY - box.y) > 5) boxEl.hidden = false; }
    canvas.addEventListener('pointerdown', e => { if (ed.on && e.button === 0 && !modal && !tool2) box = { x: e.clientX, y: e.clientY, mode: e.shiftKey ? 'add' : e.ctrlKey ? 'sub' : 'set' }; });
    addEventListener('pointerup', e => {   // released outside the viewport
      if (!box) return; const b = box; box = null; if (!boxEl.hidden) boxSelect(b, { x: e.clientX, y: e.clientY }, b.mode); boxEl.hidden = true;
    });
    // ---- stage 2: loop cut (Ctrl+R), bevel (Ctrl+B), inset (I) ----
    const ekey = (a, b) => a < b ? a + '_' + b : b + '_' + a;
    const V3 = p => new T.Vector3(p[0], p[1], p[2]);
    const R5 = v => [+v.x.toFixed(5), +v.y.toFixed(5), +v.z.toFixed(5)];
    function edgeFaces(m) { const map = new Map(); m.f.forEach((f, fi) => f.forEach((a, i) => { const k = ekey(a, f[(i + 1) % f.length]); (map.get(k) || map.set(k, []).get(k)).push(fi); })); return map; }
    // the ring of edges across quads, starting at edge a-b; each entry is an oriented edge [p, q] (all parallel)
    function edgeRing(m, a, b) {
      const ef = edgeFaces(m), ring = [[a, b]], quads = [], seen = new Set([ekey(a, b)]);
      const walk = (p, q, from) => {
        for (;;) {
          const fs = (ef.get(ekey(p, q)) || []).filter(fi => fi !== from && m.f[fi].length === 4 && !quads.some(x => x.fi === fi));
          if (!fs.length) return;
          const fi = fs[0], f = m.f[fi], i = f.indexOf(p), j = f.indexOf(q);
          // opposite edge, oriented the same way as p -> q
          let np, nq;
          if ((i + 1) % 4 === j) { np = f[(i + 3) % 4]; nq = f[(j + 1) % 4]; } else { np = f[(i + 1) % 4]; nq = f[(j + 3) % 4]; }
          quads.push({ fi, e1: [p, q], e2: [np, nq] });
          if (seen.has(ekey(np, nq))) return;
          seen.add(ekey(np, nq)); ring.push([np, nq]); p = np; q = nq; from = fi;
        }
      };
      walk(a, b, -1); walk(a, b, quads.length ? quads[0].fi : -1);
      return { ring, quads };
    }
    function loopCut(m0, a, b, cuts) {
      const m = JSON.parse(JSON.stringify(m0)), { ring, quads } = edgeRing(m, a, b);
      if (!quads.length) return null;
      const pts = new Map();   // undirected edge -> new vertex ids from its first end to its second (as in ring)
      for (const [p, q] of ring) { const ids = []; for (let k = 1; k <= cuts; k++) { m.v.push(R5(V3(m.v[p]).lerp(V3(m.v[q]), k / (cuts + 1)))); ids.push(m.v.length - 1); } pts.set(ekey(p, q), { p, ids }); }
      const along = (p, q) => { const e = pts.get(ekey(p, q)); return e.p === p ? e.ids : [...e.ids].reverse(); };
      const split = new Set(quads.map(x => x.fi)), newF = [];
      for (const { fi, e1, e2 } of quads) {
        const f = m.f[fi], i = f.indexOf(e1[0]);
        // rotate the quad so it starts at a vertex of e1 and runs along e1 first
        let r = [...f.slice(i), ...f.slice(0, i)];
        if (r[1] !== e1[1]) { const s = f.indexOf(e1[1]); r = [...f.slice(s), ...f.slice(0, s)]; }
        const [p0, p1, p2, p3] = r, A = [p0, ...along(p0, p1), p1], B = [p3, ...along(p3, p2), p2];
        for (let k = 0; k < A.length - 1; k++) newF.push([A[k], A[k + 1], B[k + 1], B[k]]);
      }
      m.f = m.f.map((f, fi) => {
        if (split.has(fi)) return null;
        const out = []; f.forEach((x, i) => { out.push(x); const y = f[(i + 1) % f.length]; if (pts.has(ekey(x, y))) out.push(...along(x, y)); });
        return out;
      }).filter(Boolean).concat(newF);
      const fresh = []; for (const { ids } of pts.values()) fresh.push(...ids);
      return { m, fresh };
    }
    BEVEL = (m, w, limit) => {   // the Bevel modifier: every edge sharper than the angle limit
      const lim = Math.cos((limit ?? 30) * Math.PI / 180);
      try { const r = bevel(m, new Set(m.v.map((_, i) => i)), w, (mm, fs) => { const a = faceNormal(mm, mm.f[fs[0]]), b = faceNormal(mm, mm.f[fs[1]]); return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < lim; }); return r ? r.m : m; } catch { return m; }
    };
    function bevel(m0, sel, w, edgeOk) {
      const m = JSON.parse(JSON.stringify(m0)), bev = new Set(), ef = edgeFaces(m);
      for (const [a, b] of edgesOf(m)) if (sel.has(a) && sel.has(b) && (ef.get(ekey(a, b)) || []).length === 2 && (!edgeOk || edgeOk(m, ef.get(ekey(a, b))))) bev.add(ekey(a, b));
      if (!bev.size) return null;
      const touched = new Set(); for (const k of bev) k.split('_').forEach(x => touched.add(+x));
      const slideId = new Map(), add = p => { m.v.push(R5(p)); return m.v.length - 1; };
      const dir = (a, b) => V3(m0.v[b]).sub(V3(m0.v[a])).normalize();
      const ang = (u, v) => Math.max(0.05, Math.sin(Math.acos(Math.max(-1, Math.min(1, u.dot(v))))));
      const ptIn = new Map();   // face index + vertex -> new vertex id (for the strips)
      m.f = m0.f.map((f, fi) => {
        const out = [];
        f.forEach((a, i) => {
          const p = f[(i + f.length - 1) % f.length], n = f[(i + 1) % f.length];
          if (!touched.has(a)) { out.push(a); return; }
          const bp = bev.has(ekey(a, p)), bn = bev.has(ekey(a, n)), up = dir(a, p), un = dir(a, n), s = ang(up, un);
          if (bp && bn) { const id = add(V3(m0.v[a]).add(up.clone().add(un).multiplyScalar(w / s))); out.push(id); ptIn.set(fi + ':' + a, id); return; }
          const slide = (x, other) => { const k = a + '>' + x; if (!slideId.has(k)) slideId.set(k, add(V3(m0.v[a]).add(dir(a, x).multiplyScalar(w / ang(dir(a, x), dir(a, other)))))); return slideId.get(k); };
          if (bp) { const id = slide(n, p); out.push(id); ptIn.set(fi + ':' + a, id); return; }
          if (bn) { const id = slide(p, n); out.push(id); ptIn.set(fi + ':' + a, id); return; }
          out.push(slide(p, n), slide(n, p));
        });
        return out;
      });
      for (const k of bev) {
        const [a, b] = k.split('_').map(Number), [f1, f2] = ef.get(k), face = m0.f[f1], i = face.indexOf(a);
        const fw = face[(i + 1) % face.length] === b;   // a -> b runs along face f1's winding
        const s = fw ? [ptIn.get(f1 + ':' + b), ptIn.get(f1 + ':' + a), ptIn.get(f2 + ':' + a), ptIn.get(f2 + ':' + b)] : [ptIn.get(f1 + ':' + a), ptIn.get(f1 + ':' + b), ptIn.get(f2 + ':' + b), ptIn.get(f2 + ':' + a)];
        m.f.push(s);
      }
      // corners where three or more bevelled edges meet
      const fresh = new Set();
      for (const a of touched) {
        const ids = [...new Set(m0.f.map((f, fi) => f.includes(a) ? ptIn.get(fi + ':' + a) : null).filter(x => x != null))];
        const nb = edgesOf(m0).filter(([x, y]) => x === a || y === a), allBev = nb.every(([x, y]) => bev.has(ekey(x, y)));
        if (allBev && ids.length >= 3) m.f.push(orderLoop(m, ids, V3(m0.v[a])));
      }
      cleanUnused(m);
      return { m };
    }
    function orderLoop(m, ids, outside) {   // sort points around their centre, facing away from the mesh
      const c = new T.Vector3(); ids.forEach(i => c.add(V3(m.v[i]))); c.divideScalar(ids.length);
      const n = new T.Vector3(...faceNormal(m, ids)); if (n.lengthSq() < 1e-9) n.copy(outside.clone().sub(c));
      const u = new T.Vector3(Math.abs(n.x) < 0.9 ? 1 : 0, Math.abs(n.x) < 0.9 ? 0 : 1, 0).cross(n).normalize(), w = n.clone().cross(u);
      const out = ids.slice().sort((x, y) => { const px = V3(m.v[x]).sub(c), py = V3(m.v[y]).sub(c); return Math.atan2(px.dot(w), px.dot(u)) - Math.atan2(py.dot(w), py.dot(u)); });
      const meshC = new T.Vector3(); m.v.forEach(p => meshC.add(V3(p))); meshC.divideScalar(m.v.length);
      if (new T.Vector3(...faceNormal(m, out)).dot(c.clone().sub(meshC)) < 0) out.reverse();
      return out;
    }
    function cleanUnused(m) {
      const used = new Set(); m.f.forEach(f => f.forEach(i => used.add(i))); (m.e || []).forEach(e => e.forEach(i => used.add(i)));
      const map = new Map(), v = []; m.v.forEach((p, i) => { if (used.has(i)) { map.set(i, v.length); v.push(p); } });
      m.v = v; m.f = m.f.map(f => f.map(i => map.get(i))); m.e = (m.e || []).map(e => e.map(i => map.get(i)));
      return map;
    }
    function inset(m0, faces, t) {   // each selected face gets a smaller copy inside it, joined by side faces
      const m = JSON.parse(JSON.stringify(m0)), fresh = [];
      for (const fi of faces) {
        const f = m0.f[fi], c = V3(faceCenter(m0, f)), ids = f.map(i => { m.v.push(R5(V3(m0.v[i]).lerp(c, t))); fresh.push(m.v.length - 1); return m.v.length - 1; });
        m.f[fi] = ids; f.forEach((a, i) => { const j = (i + 1) % f.length; m.f.push([a, f[j], ids[j], ids[i]]); });
      }
      return { m, fresh };
    }
    // the modal tools that rebuild the mesh from a saved copy while the mouse moves
    let tool2 = null;
    function startTool2(kind) {
      const o = curO(), node = nodeOf(o); if (!o?.mesh || !node) return false;
      const m0 = JSON.parse(JSON.stringify(o.mesh));
      if (kind === 'bevel' && ![...edgesOf(m0)].some(([a, b]) => ed.sel.has(a) && ed.sel.has(b))) return false;
      if (kind === 'inset' && !selFaces(m0).length) return false;
      snap();
      tool2 = { kind, o, node, m0, sel0: new Set(ed.sel), cuts: 1, edge: null, m0s: { ...mouse } };
      const c = new T.Vector3(); let n = 0; ed.sel.forEach(i => { c.add(V3(m0.v[i])); n++; }); if (n) c.divideScalar(n);
      tool2.ps = toScreen(node.localToWorld(c)); orbit.enabled = false;
      api.hint?.({ type: kind, axis: '' }); tool2Update(); return true;
    }
    function tool2Update() {
      const T2 = tool2; if (!T2) return;
      const { o, m0 } = T2;
      if (T2.kind === 'loopcut') {
        // the edge under the mouse picks the loop
        let best = null, bd = 30;
        for (const [a, b] of edgesOf(m0)) {
          const A = toScreen(vWorld(T2.node, m0.v[a])), B = toScreen(vWorld(T2.node, m0.v[b]));
          const dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((mouse.x - A.x) * dx + (mouse.y - A.y) * dy) / l2));
          const d = Math.hypot(A.x + t * dx - mouse.x, A.y + t * dy - mouse.y); if (d < bd) { bd = d; best = [a, b]; }
        }
        const r = best && loopCut(m0, best[0], best[1], T2.cuts);
        o.mesh = r ? r.m : JSON.parse(JSON.stringify(m0)); T2.fresh = r ? r.fresh : null;
        ed.sel = new Set(r ? r.fresh : []);
      } else {
        const d0 = Math.hypot(T2.m0s.x - T2.ps.x, T2.m0s.y - T2.ps.y), d1 = Math.hypot(mouse.x - T2.ps.x, mouse.y - T2.ps.y);
        if (T2.kind === 'bevel') {
          let minE = Infinity; for (const [a, b] of edgesOf(m0)) if (T2.sel0.has(a) || T2.sel0.has(b)) minE = Math.min(minE, V3(m0.v[a]).distanceTo(V3(m0.v[b])));
          const w = Math.max(0.001, Math.min(minE * 0.49, Math.abs(d1 - d0) / 300 * (minE || 1)));
          const r = bevel(m0, T2.sel0, w); if (r) { o.mesh = r.m; ed.sel.clear(); }
        } else {
          const t = Math.max(0.01, Math.min(0.95, Math.abs(d0 - d1) / Math.max(40, d0)));
          const r = inset(m0, m0.f.map((f, fi) => f.every(k => T2.sel0.has(k)) ? fi : -1).filter(fi => fi >= 0), t);
          o.mesh = r.m; ed.sel = new Set(r.fresh);
        }
      }
      bump(o); render(); api.changed(true);
    }
    function endTool2(ok) {
      const T2 = tool2; if (!T2) return; tool2 = null; orbit.enabled = true;
      if (!ok) { T2.o.mesh = T2.m0; ed.sel = T2.sel0; bump(T2.o); api.undo?.(); }
      api.hint?.(null); render(); api.changed();
    }
    canvas.addEventListener('wheel', e => {
      if (modal && prop.on && ed.on && modal.pIds) { e.preventDefault(); e.stopImmediatePropagation();
        modal.pIds.forEach((i, k) => { modal.o.mesh.v[i] = modal.pOrig[k]; }); modal.pOrig0 = {}; modal.pIds.forEach((i, k) => { modal.pOrig0[i] = modal.pOrig[k]; });
        prop.r = Math.max(0.05, Math.min(100, prop.r * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); propWeights(modal); modalUpdate(); hint(); return; }
    }, { capture: true, passive: false });
    canvas.addEventListener('wheel', e => { if (tool2?.kind === 'loopcut') { e.preventDefault(); e.stopImmediatePropagation(); tool2.cuts = Math.max(1, Math.min(32, tool2.cuts + (e.deltaY < 0 ? 1 : -1))); tool2Update(); } }, { capture: true, passive: false });
    // N panel helpers: centre of the selection (object space) and the object's size
    function median() { const o = curO(); if (!o?.mesh || !ed.sel.size) return null; const c = [0, 0, 0]; ed.sel.forEach(i => o.mesh.v[i].forEach((x, k) => c[k] += x / ed.sel.size)); return c.map(x => +x.toFixed(4)); }
    function setMedian(c) { const o = curO(), m0 = median(); if (!m0) return; snap(); const d = c.map((x, k) => x - m0[k]); ed.sel.forEach(i => { o.mesh.v[i] = o.mesh.v[i].map((x, k) => +(x + d[k]).toFixed(5)); }); bump(o); render(); api.changed(); }
    function dims(o) { const m = meshOf(o); if (!m?.v?.length) return null; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.v.forEach(p => p.forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); })); return hi.map((x, k) => x - lo[k]); }
    // ---- stage 3: subdivide, edge / vertex slide (G G) ----
    function opSubdivide() {
      const o = curO(), m = o?.mesh; if (!m) return false;
      const fs = selFaces(m); if (!fs.length) return false;
      snap();
      const mid = new Map(), md = (a, b) => { const k = ekey(a, b); if (!mid.has(k)) { m.v.push(R5(V3(m.v[a]).lerp(V3(m.v[b]), 0.5))); mid.set(k, m.v.length - 1); } return mid.get(k); };
      const sel = new Set(fs), out = [];
      for (const fi of fs) {
        const f = m.f[fi], n = f.length, ms = f.map((a, i) => md(a, f[(i + 1) % n]));
        if (n === 3) out.push([f[0], ms[0], ms[2]], [f[1], ms[1], ms[0]], [f[2], ms[2], ms[1]], [ms[0], ms[1], ms[2]]);
        else { m.v.push(R5(V3(faceCenter(m, f)))); const c = m.v.length - 1; f.forEach((a, i) => out.push([a, ms[i], c, ms[(i + n - 1) % n]])); }
      }
      m.f = m.f.map((f, fi) => {
        if (sel.has(fi)) return null;
        const r = []; f.forEach((a, i) => { r.push(a); const k = ekey(a, f[(i + 1) % f.length]); if (mid.has(k)) r.push(mid.get(k)); });
        return r;
      }).filter(Boolean).concat(out);
      out.forEach(f => f.forEach(i => ed.sel.add(i)));
      bump(o); render(); api.changed(); return true;
    }
    function startSlide() {   // G pressed twice: the selected vertices slide along their edges
      const md = modal; if (!md || !ed.on || md.type !== 'move') return;
      const m = md.o.mesh, nb = new Map();
      for (const [a, b] of edgesOf(m)) { (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); }
      md.ids.forEach((i, k) => { m.v[i] = md.orig[k]; });
      md.slide = md.ids.map((i, k) => (nb.get(i) || []).filter(j => !ed.sel.has(j)).map(j => ({ j, d: V3(m.v[j]).sub(V3(md.orig[k])) })));
      md.type = 'slide'; md.m0 = { ...mouse }; md.axis = null; modalUpdate(); hint();
    }
    function slideUpdate(md) {
      const a = planeHit(md.m0.x, md.m0.y, md.pivot), b = planeHit(mouse.x, mouse.y, md.pivot); if (!a || !b) return;
      const node = md.node, dW = b.sub(a);
      md.ids.forEach((i, k) => {
        const p0 = node.localToWorld(V3(md.orig[k])), opts = md.slide[k]; if (!opts.length) return;
        let best = null, bs = -Infinity;
        for (const s of opts) { const dw = node.localToWorld(V3(md.orig[k]).add(s.d)).sub(p0), l = dw.length() || 1, t = dW.dot(dw) / (l * l); if (t > bs) { bs = t; best = s; } }
        const t = Math.max(0, Math.min(1, bs));
        md.o.mesh.v[i] = R5(V3(md.orig[k]).add(best.d.clone().multiplyScalar(t)));
      });
      bump(md.o);
    }
    // ---- Grease Pencil in 3D: strokes drawn on the view plane through the object's origin ----
    const dr = { on: false, id: null, cur: null, prev: null };
    function gpBuild(node, o) {
      for (const c of [...node.children]) { node.remove(c); c.geometry?.dispose(); }
      for (const st of o.strokes || []) {
        const pts = st.pts.map(V3), mat = new T.MeshBasicMaterial({ color: st.color || '#000' }), r = st.r || 0.02;
        if (pts.length >= 2) node.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), Math.min(400, pts.length * 3), r, 6, false), mat));
        for (const p of pts.length >= 2 ? [pts[0], pts[pts.length - 1]] : pts) { const b = new T.Mesh(new T.SphereGeometry(r, 8, 6), mat); b.position.copy(p); node.add(b); }
      }
      node.traverse(n => n.userData.id = o.id);
    }
    function setDraw(on) {
      const o = api.project().objects.find(x => x.id === api.selected());
      if (on && !(o && o.kind === 'gp3')) return false;
      dr.on = on; dr.id = on ? o.id : null; dr.cur = null; if (on) gizmo.detach();
      render(); return true;
    }
    function wpp(p) { const d = view.position.distanceTo(p); return 2 * d * Math.tan(view.fov * D2R / 2) / H; }
    function drawPoint(x, y, node) {
      const c = node.getWorldPosition(new T.Vector3());
      ray.setFromCamera(ndc(x, y), view);
      const pl = new T.Plane().setFromNormalAndCoplanarPoint(view.getWorldDirection(new T.Vector3()), c);
      return ray.ray.intersectPlane(pl, new T.Vector3());
    }
    const preview = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#ffa028' })); preview.layers.set(1); preview.visible = false; scene.add(preview);
    function eraseAt(x, y, o, node, rad) {
      let any = false; const out = [];
      for (const st of o.strokes) {
        let cur = [];
        for (const p of st.pts) {
          const s = toScreen(node.localToWorld(V3(p)));
          if (Math.hypot(s.x - x, s.y - y) <= rad) { any = true; if (cur.length) out.push({ ...st, pts: cur }); cur = []; }
          else cur.push(p);
        }
        if (cur.length) out.push({ ...st, pts: cur });
      }
      if (any) { o.strokes = out.filter(s => s.pts.length > 1 || out.length < 50); bump(o); }
      return any;
    }
    canvas.addEventListener('pointerdown', e => {
      if (!dr.on || e.button !== 0 || modal || tool2) return;
      const o = curGP(), node = nodeOf(o); if (!o || !node) return;
      e.preventDefault(); e.stopImmediatePropagation(); canvas.setPointerCapture?.(e.pointerId);
      const b = api.brush(); api.snapshot();
      dr.cur = { tool: b.tool, color: b.color, size: b.size, w: [], any: false, o, node, x0: e.clientX, y0: e.clientY };
      if (b.tool === 'eraser') { dr.cur.any = eraseAt(e.clientX, e.clientY, o, node, b.size * 1.5); render(); return; }
      const p = drawPoint(e.clientX, e.clientY, node); if (p) dr.cur.w.push(p);
    }, true);
    canvas.addEventListener('pointermove', e => {
      const c = dr.cur; if (!c) return;
      if (c.tool === 'eraser') { if (eraseAt(e.clientX, e.clientY, c.o, c.node, c.size * 1.5)) { c.any = true; render(); } return; }
      const p = drawPoint(e.clientX, e.clientY, c.node); if (!p) return;
      if (c.tool === 'line') c.w = [c.w[0], p];
      else { const last = toScreen(c.w[c.w.length - 1]), s = toScreen(p); if (Math.hypot(s.x - last.x, s.y - last.y) < 3) return; c.w.push(p); }
      preview.geometry.dispose(); preview.geometry = new T.BufferGeometry().setFromPoints(c.w); preview.material.color.set(c.color); preview.visible = true; render();
    });
    const finishDraw = () => {
      const c = dr.cur; if (!c) return; dr.cur = null; preview.visible = false;
      if (c.tool === 'eraser') { if (!c.any) api.dropSnapshot?.(); render(); api.changed(); return; }
      if (!c.w.length) { api.dropSnapshot?.(); return; }
      const r = Math.max(0.002, c.size / 2 * wpp(c.w[0])) / Math.max(1e-6, c.node.getWorldScale(new T.Vector3()).x);
      c.o.strokes = c.o.strokes || []; c.o.strokes.push({ pts: c.w.map(p => R5(c.node.worldToLocal(p.clone()))), color: c.color, r: +r.toFixed(5) });
      bump(c.o); render(); api.changed();
    };
    addEventListener('pointerup', finishDraw);
    const curGP = () => api.project().objects.find(o => o.id === dr.id);
    // ---- Sculpt Mode: brushes push the surface around under the mouse ----
    const cursorEl = document.createElement('div'); cursorEl.className = 'sculptcur'; cursorEl.hidden = true; document.body.append(cursorEl);
    function setSculpt(on) {
      const o = api.project().objects.find(x => x.id === api.selected());
      if (on && !(o && o.d3 && MESH_KINDS.includes(o.kind))) return false;
      if (on && !o.mesh) o.mesh = JSON.parse(JSON.stringify(prim(o.kind)));
      sc.on = on; sc.id = on ? o.id : null; sc.stroke = null; cursorEl.hidden = !on; if (on) gizmo.detach();
      render(); return true;
    }
    function topo(m) {   // vertex normals and neighbours
      const n = m.v.map(() => [0, 0, 0]), nb = m.v.map(() => new Set());
      for (const f of m.f) {
        let x = 0, y = 0, z = 0;
        for (let i = 0; i < f.length; i++) { const a = m.v[f[i]], b = m.v[f[(i + 1) % f.length]]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); nb[f[i]].add(f[(i + 1) % f.length]); nb[f[(i + 1) % f.length]].add(f[i]); }
        for (const i of f) { n[i][0] += x; n[i][1] += y; n[i][2] += z; }
      }
      return { n: n.map(v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }), nb };
    }
    function hitSurface(x, y, node) {
      ray.setFromCamera(ndc(x, y), view);
      const h = ray.intersectObject(node.userData.mesh, false)[0]; return h ? h.point : null;
    }
    function sculptDab(x, y, first) {
      const S = sc.stroke, o = S.o, node = S.node, m = o.mesh, b = S.b;
      if (b.brush === 'grab') {
        const a = planeHit(S.x0, S.y0, S.hitW), c = planeHit(x, y, S.hitW); if (!a || !c) return;
        const d = node.worldToLocal(c.clone()).sub(node.worldToLocal(a.clone()));
        S.grab.forEach(([i, w, p]) => { m.v[i] = R5(V3(p).add(d.clone().multiplyScalar(w))); });
        bump(o); return;
      }
      const hitW = hitSurface(x, y, node); if (!hitW) return;
      const hit = node.worldToLocal(hitW.clone()), sx = node.getWorldScale(new T.Vector3()).x || 1;
      const r = Math.max(1e-4, b.radius * wpp(hitW) / sx), { n, nb } = topo(m), str = b.strength * (b.invert ? -1 : 1);
      const inR = []; m.v.forEach((p, i) => { const d = V3(p).distanceTo(hit); if (d < r) { const t = 1 - d / r; inR.push([i, t * t * (3 - 2 * t)]); } });
      if (!inR.length) return;
      const an = new T.Vector3(); inR.forEach(([i, w]) => an.add(V3(n[i]).multiplyScalar(w))); an.normalize();
      const step = r * 0.08 * str;
      if (b.brush === 'smooth') {
        const nv = inR.map(([i, w]) => { const s = [...nb[i]]; if (!s.length) return null; const avg = s.reduce((acc, j) => acc.add(V3(m.v[j])), new T.Vector3()).divideScalar(s.length); return [i, V3(m.v[i]).lerp(avg, Math.min(1, Math.abs(b.strength) * w))]; });
        nv.forEach(e => { if (e) m.v[e[0]] = R5(e[1]); });
      } else if (b.brush === 'flatten') {
        const c = new T.Vector3(); let ws = 0; inR.forEach(([i, w]) => { c.add(V3(m.v[i]).multiplyScalar(w)); ws += w; }); c.divideScalar(ws || 1);
        inR.forEach(([i, w]) => { const p = V3(m.v[i]), d = p.clone().sub(c).dot(an); m.v[i] = R5(p.sub(an.clone().multiplyScalar(d * w * Math.min(1, Math.abs(b.strength))))); });
      } else {
        inR.forEach(([i, w]) => { const dir = b.brush === 'inflate' ? V3(n[i]) : an; m.v[i] = R5(V3(m.v[i]).add(dir.clone().multiplyScalar(step * w))); });
      }
      bump(o);
    }
    canvas.addEventListener('pointerdown', e => {
      if (!sc.on || e.button !== 0 || modal || tool2) return;
      const o = api.project().objects.find(x => x.id === sc.id), node = nodeOf(o); if (!o?.mesh || !node) return;
      const b = api.sculptBrush(); b.invert = e.ctrlKey; if (e.shiftKey) b.brush = 'smooth';
      const hitW = hitSurface(e.clientX, e.clientY, node); if (!hitW) return;   // drags off the mesh still orbit with the other buttons
      e.preventDefault(); e.stopImmediatePropagation(); canvas.setPointerCapture?.(e.pointerId);
      api.snapshot();
      sc.stroke = { o, node, b, x0: e.clientX, y0: e.clientY, hitW, lx: e.clientX, ly: e.clientY };
      if (b.brush === 'grab') {
        const hit = node.worldToLocal(hitW.clone()), sx = node.getWorldScale(new T.Vector3()).x || 1, r = b.radius * wpp(hitW) / sx;
        sc.stroke.grab = []; o.mesh.v.forEach((p, i) => { const d = V3(p).distanceTo(hit); if (d < r) { const t = 1 - d / r; sc.stroke.grab.push([i, t * t * (3 - 2 * t), p.slice()]); } });
      } else sculptDab(e.clientX, e.clientY, true);
      render(); api.changed(true);
    }, true);
    canvas.addEventListener('pointermove', e => {
      if (sc.on) { const r = api.sculptBrush().radius; Object.assign(cursorEl.style, { left: e.clientX - r + 'px', top: e.clientY - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' }); cursorEl.hidden = false; }
      const S = sc.stroke; if (!S) return;
      if (S.b.brush !== 'grab' && Math.hypot(e.clientX - S.lx, e.clientY - S.ly) < Math.max(2, S.b.radius * 0.15)) return;
      S.lx = e.clientX; S.ly = e.clientY; sculptDab(e.clientX, e.clientY); render(); api.changed(true);
    });
    canvas.addEventListener('pointerleave', () => { if (!sc.stroke) cursorEl.hidden = true; });
    addEventListener('pointerup', () => { if (sc.stroke) { sc.stroke = null; api.changed(); } });
    function key(e) {   // returns true when the 3D view used the key
      const k = e.key.toLowerCase();
      if (tool2) { if (k === 'escape') endTool2(false); else if (k === 'enter' || k === ' ') endTool2(!!(tool2.kind !== 'loopcut' || tool2.fresh)); return true; }
      if (modal) {
        if (k === 'control' || k === 'meta') { mouse.ctrl = true; modalUpdate(); return true; }
        if (k === 'escape') endModal(false);
        else if (k === 'enter' || k === ' ') endModal(true);
        else if ('xyz'.includes(k) && k.length === 1 && modal.type !== 'slide') { modal.axis = modal.axis === k ? (modal.normal ? 'n' : null) : k; modalUpdate(); hint(); }
        else if (k === 'g' && modal.type === 'move' && ed.on && !modal.extrude) startSlide();
        else if (['g', 'r', 's'].includes(k) && modal.type !== 'slide') { const t = { g: 'move', r: 'rot', s: 'scale' }[k]; if (modal.type !== t) { modal.type = t; modal.m0 = { ...mouse }; modalUpdate(); hint(); } }
        return true;
      }
      if (k === 'o' && ed.on && !e.ctrlKey && !e.altKey && !e.shiftKey) { prop.on = !prop.on; api.propChanged?.(prop.on); return true; }
      if (e.ctrlKey || e.metaKey) {
        if (ed.on && k === 'r') { startTool2('loopcut'); return true; }
        if (ed.on && k === 'b') { startTool2('bevel'); return true; }
        if (ed.on && k === 'i') { const o = curO(); ed.sel = new Set(o.mesh.v.map((_, i) => i).filter(i => !ed.sel.has(i))); render(); return true; }
        return false;
      }
      if (sc.on) return false;
      if (k === 'g' && !e.altKey) return startModal('move');
      if (k === 'r' && !e.altKey) return startModal('rot');
      if (k === 's' && !e.altKey) return startModal('scale');
      if (!ed.on) return false;
      const o = curO(); if (!o?.mesh) return false;
      if (['1', '2', '3'].includes(e.key) && !e.code.startsWith('Numpad')) { ed.mode = +e.key; api.selMode?.(ed.mode); render(); return true; }
      if (k === 'a' && e.altKey) { ed.sel.clear(); render(); api.changed(true); return true; }
      if (k === 'a' && !e.shiftKey) { ed.sel = new Set(o.mesh.v.map((_, i) => i)); render(); api.changed(true); return true; }
      if (k === 'e') { opExtrude(); return true; }
      if (k === 'x' || k === 'delete') { opDelete(); return true; }
      if (k === 'f') { opFace(); return true; }
      if (k === 'm') { opMerge(); return true; }
      if (k === 'i') { startTool2('inset'); return true; }
      if (k === 'h') return true;
      return false;
    }
    // click to select (a click, not a drag that orbits)
    let down = null;
    canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, b: e.button }; });
    canvas.addEventListener('pointerup', e => {
      if (box) { const b = box; box = null; const wasBox = !boxEl.hidden; boxEl.hidden = true; if (wasBox) { boxSelect(b, { x: e.clientX, y: e.clientY }, b.mode); down = null; return; } }
      if (ed.on && down && down.b === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5) { down = null; selectClick(e.clientX, e.clientY, e.shiftKey); return; }
      if (down && down.b === 2 && ed.on && !modal && !tool2 && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5) { down = null; api.editMenu?.(e.clientX, e.clientY); return; }
      if (!down || dragging || down.b !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down = null; return; }
      down = null; if (gizmo.axis) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), view);
      const hits = ray.intersectObjects(world.children, true).sort((a, b) => (a.object.isLine ? 1 : 0) - (b.object.isLine ? 1 : 0) || a.distance - b.distance);
      const id = hits.find(h => h.object.userData.id && (h.object.visible || h.object.material?.visible === false))?.object.userData.id || null;
      api.select(id);
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    // Blender numpad views: 1 front, 3 right, 7 top, 0 camera
    function setView(which) {
      const t = orbit.target, d = view.position.distanceTo(t) || 12;
      camView = which === 'camera' ? !camView : false;
      if (which === 'front') view.position.set(t.x, t.y, t.z + d);
      if (which === 'right') view.position.set(t.x + d, t.y, t.z);
      if (which === 'top') view.position.set(t.x, t.y + d, t.z + 0.001);
      if (which === 'home') { orbit.target.set(0, 0.5, 0); view.position.set(4, 9, 16); }
      view.lookAt(orbit.target); orbit.update(); render();
    }
    return {
      render, resize, renderTo, setView, setMode: m => gizmo.setMode(m), key, setEdit, setDraw, setSculpt, startModal, startTool2, subdivide: opSubdivide, separate: opSeparate, extrude: () => opExtrude(), merge: opMerge, del: opDelete, face: opFace, median, setMedian, dims: o => dims(o),
      get camView() { return camView; }, get dragging() { return dragging; }, get editing() { return ed.on; }, get drawing() { return dr.on; }, get sculpting() { return sc.on; }, reparent, get shading() { return shading; }, get prop() { return prop.on; }, set prop(v) { prop.on = !!v; }, get propR() { return prop.r; }, set shading(m) { shading = m; render(); },
      stats: () => { let v = 0, f = 0, sv = 0; for (const o of api.project().objects) if (o.d3 && MESH_KINDS.includes(o.kind) && !o.hidden) { const m = applyMods(meshOf(o), o.mods); v += m.v.length; f += m.f.length; } if (ed.on) sv = ed.sel.size; return { v, f, sv, ev: ed.on ? (curO()?.mesh?.v.length || 0) : 0 }; }, get modal() { return !!(modal || tool2); },
      get selMode() { return ed.mode; }, set selMode(n) { ed.mode = n; render(); }, get selCount() { return ed.sel.size; },
      screenOf: (id, p) => { const n = nodes.get(id)?.node; return n ? toScreen(n.localToWorld(new T.Vector3(...p))) : null; }
    };
  }
  window.View3D = { create, make3, defaultScene, KINDS3, COLORS3, MESH_KINDS, prim, applyMods, meshOf: o => meshOf(o) };
})();
