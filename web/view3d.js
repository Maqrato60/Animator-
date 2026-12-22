// 3D viewport (three.js, bundled offline in vendor/three-bundle.js).
// Objects live in the project like 2D ones (P.objects, o.d3 = true) with Blender-style values:
// x, y, z in metres (Z up), rx, ry, rz in degrees (XYZ Euler), sx, sy, sz scale, op opacity.
// A root group turned -90° around X makes three.js (Y up) read Blender coordinates directly.
(() => {
  const T = window.THREE, A = window.THREE_ADDONS;
  if (!T || !A) return;
  const D2R = Math.PI / 180;
  const KINDS3 = ['cube', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'ico', 'thing3', 'text3', 'camera', 'light'];
  const COLORS3 = { cube: '#c8c8c8', sphere: '#4772b3', cylinder: '#e8a33d', cone: '#e8345a', torus: '#2f9e44', plane: '#9a9a9a', ico: '#7b5cff', thing3: '#ffffff', text3: '#ffffff', camera: '#000000', light: '#ffffff' };

  function make3(kind, opts = {}) {
    const o = window.AnimObjects.make(kind, { color: opts.color || COLORS3[kind] || '#c8c8c8' });
    o.d3 = true; o.name = opts.name || '';
    o.base = { x: opts.x ?? 0, y: opts.y ?? 0, z: opts.z ?? 0, rx: opts.rx ?? 0, ry: opts.ry ?? 0, rz: opts.rz ?? 0, sx: 1, sy: 1, sz: 1, op: 1 };
    if (kind === 'camera') o.lens = opts.lens || 50;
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
  function geomOf(m) {   // flat shaded triangles (Blender's default look); tri -> face map for picking
    const pos = [], triFace = [];
    m.f.forEach((f, fi) => { for (let i = 1; i < f.length - 1; i++) { for (const k of [f[0], f[i], f[i + 1]]) pos.push(...m.v[k]); triFace.push(fi); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.userData.triFace = triFace;
    return g;
  }

  function create(canvas, api) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(); scene.background = new T.Color('#393939');
    const world = new T.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);
    scene.add(new T.HemisphereLight('#ffffff', '#555560', 1.3));
    const fill = new T.DirectionalLight('#ffffff', 0.5); fill.position.set(-4, 6, 8); scene.add(fill);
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
        const L = new T.DirectionalLight('#ffffff', 2.2); L.position.set(0, 0, 0); const tg = new T.Object3D(); tg.position.set(0, 0, -1); node.add(L, tg); L.target = tg; node.userData.light = L;
        const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0), new T.Vector3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0)); }
        pts.push(new T.Vector3(0, 0, 0), new T.Vector3(0, 0, -2.5));
        const ln = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), lineMat('#111111')); ln.layers.set(1); node.add(ln); node.userData.lines = ln;
        const ball = new T.Mesh(new T.SphereGeometry(0.2, 16, 8), new T.MeshBasicMaterial({ color: '#ffe066' })); ball.layers.set(1); node.add(ball);
      } else if (o.kind === 'thing3' || o.kind === 'text3') {
        node = new T.Group();
        const sp = new T.Sprite(new T.SpriteMaterial({ map: spriteTex(o), transparent: true })); sp.scale.set(2, 2, 2); node.add(sp); node.userData.sprite = sp;
      } else {
        node = new T.Group();
        const mat = new T.MeshStandardMaterial({ color: o.color, roughness: 0.55, metalness: 0.05, side: T.DoubleSide, transparent: true, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        const mesh = new T.Mesh(geomOf(meshOf(o)), mat); node.add(mesh); node.userData.mesh = mesh; node.userData.mv = o.mv || 0;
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
        if (!e || e.sig !== sigOf(o)) { if (e) world.remove(e.node); e = { node: build(o), sig: sigOf(o) }; nodes.set(o.id, e); world.add(e.node); }
        const n = e.node, s = window.AnimObjects.stateAt(o, frame);
        if (!(dragging && gizmo.object === n) && !(modal && modal.node === n)) {
          n.position.set(s.x, s.y, s.z); n.rotation.set(s.rx * D2R, s.ry * D2R, s.rz * D2R, 'ZYX');   // Blender's XYZ Euler = three's ZYX
          n.scale.set(s.sx || 1e-4, s.sy || 1e-4, s.sz || 1e-4);
        }
        n.visible = !o.hidden;
        const u = n.userData, sel = o.id === selId;
        if (u.mesh && u.mv !== (o.mv || 0)) { const g = geomOf(meshOf(o)); u.mesh.geometry.dispose(); u.mesh.geometry = g; u.outline.geometry = g; u.mv = o.mv || 0; }
        if (u.mesh) { u.mesh.material.color.set(o.color); u.mesh.material.opacity = Math.max(0, Math.min(1, s.op)); u.outline.visible = sel && !(ed.on && ed.id === o.id); u.outline.scale.setScalar(1 + 0.035 / Math.max(0.2, Math.max(n.scale.x, n.scale.y, n.scale.z))); }
        if (u.sprite) u.sprite.material.opacity = Math.max(0, Math.min(1, s.op));
        if (u.lines) u.lines.material.color.set(sel ? '#ffa028' : '#111111');
        if (u.light) u.light.color.set(o.color);
        if (u.cam) { u.cam.userData.lens = o.lens || 50; }
      }
      for (const [id, e] of nodes) if (!seen.has(id)) { world.remove(e.node); nodes.delete(id); }
      const sel = selId && nodes.get(selId);
      if (ed.on || modal) { if (gizmo.object) gizmo.detach(); }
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
      rendering = true; sync(api.frame());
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
    function renderTo(frame, w, h) {
      sync(frame);
      const cam = sceneCam() || view;
      if (!off.r) { off.c = document.createElement('canvas'); off.r = new T.WebGLRenderer({ canvas: off.c, antialias: true, preserveDrawingBuffer: true }); off.r.outputColorSpace = T.SRGBColorSpace; }
      off.r.setPixelRatio(1); off.r.setSize(w, h, false);
      const keep = cam.layers.mask; if (cam !== view) lensFov(cam, w / h); else { view.aspect = w / h; view.updateProjectionMatrix(); }
      cam.layers.set(0); gh.visible = false;
      scene.background = new T.Color(api.project().background3 || '#5a5a5a');
      off.r.render(scene, cam);
      scene.background = new T.Color('#393939'); gh.visible = true; cam.layers.mask = keep;
      if (cam === view) { view.aspect = W / H; view.updateProjectionMatrix(); }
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
    const ndc = (x, y) => { const r = canvas.getBoundingClientRect(); return new T.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); };
    const toScreen = wv => { const p = wv.clone().project(view), r = canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, z: p.z }; };
    const vWorld = (node, p) => node.localToWorld(new T.Vector3(p[0], p[1], p[2]));
    function setEdit(on) {
      const o = api.project().objects.find(x => x.id === api.selected());
      if (on && !(o && o.d3 && MESH_KINDS.includes(o.kind))) return false;
      if (on) {
        if (!o.mesh) o.mesh = JSON.parse(JSON.stringify(prim(o.kind)));
        if (ed.on && ed.id === o.id) ed.sel = new Set([...ed.sel].filter(i => i < o.mesh.v.length));   // still editing (after undo)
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
    function opDelete() {
      const o = curO(), m = o.mesh; if (!ed.sel.size) return;
      api.snapshot();
      if (ed.mode === 3) { const fs = new Set(selFaces(m)); m.f = m.f.filter((_, i) => !fs.has(i)); }
      else if (ed.mode === 2) { const es = new Set(edgesOf(m).filter(([a, b]) => ed.sel.has(a) && ed.sel.has(b)).map(([a, b]) => a + '_' + b)); const has = f => f.some((a, i) => { const b = f[(i + 1) % f.length]; return es.has(Math.min(a, b) + '_' + Math.max(a, b)); }); m.f = m.f.filter(f => !has(f)); m.e = (m.e || []).filter(([a, b]) => !es.has(Math.min(a, b) + '_' + Math.max(a, b))); }
      else { m.f = m.f.filter(f => !f.some(i => ed.sel.has(i))); m.e = (m.e || []).filter(e => !e.some(i => ed.sel.has(i))); m.v.forEach((_, i) => { if (ed.sel.has(i)) m.v[i] = null; }); m.f = m.f.filter(f => f.every(i => m.v[i])); }
      if (ed.mode === 1) { const keep = m.v.map(p => !!p); const map = new Map(), v = []; m.v.forEach((p, i) => { if (keep[i]) { map.set(i, v.length); v.push(p); } }); m.v = v; m.f = m.f.map(f => f.map(i => map.get(i))); m.e = m.e.map(e => e.map(i => map.get(i))); ed.sel.clear(); }
      else { ed.sel.clear(); cleanup(m); }
      bump(o); render(); api.changed();
    }
    function opFace() {   // F: face from the selected vertices (2 vertices: an edge)
      const o = curO(), m = o.mesh, ids = [...ed.sel]; if (ids.length < 2) return false;
      api.snapshot();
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
      api.snapshot();
      const c = [0, 0, 0]; ids.forEach(i => m.v[i].forEach((x, k) => c[k] += x / ids.length));
      const keep = ids[0]; m.v[keep] = c.map(x => +x.toFixed(5));
      const rm = new Set(ids.slice(1)), re = i => rm.has(i) ? keep : i;
      m.f = m.f.map(f => f.map(re).filter((x, i, a) => x !== a[(i + 1) % a.length])).filter(f => f.length >= 3);
      m.e = (m.e || []).map(e => e.map(re)).filter(([a, b]) => a !== b);
      ed.sel = new Set([keep]); cleanup(m); bump(o); render(); api.changed();
    }
    function opExtrude() {   // E: faces as one region, else edges, else vertices; then move
      const o = curO(), m = o.mesh; if (!ed.sel.size) return;
      api.snapshot();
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
      if (!opt.noSnap) api.snapshot();
      const md = { type, o, node, axis: opt.normal ? 'n' : null, extrude: !!opt.extrude, m0: { ...mouse } };
      node.updateMatrixWorld(true);
      if (ed.on) {
        md.ids = [...ed.sel]; md.orig = md.ids.map(i => o.mesh.v[i].slice());
        const cL = new T.Vector3(); md.ids.forEach(i => cL.add(new T.Vector3(...o.mesh.v[i]))); cL.divideScalar(md.ids.length);
        md.pivot = node.localToWorld(cL.clone());
        if (opt.normal) md.normalW = node.localToWorld(cL.clone().add(opt.normal)).sub(md.pivot).normalize();
      } else {
        md.pos = node.position.clone(); md.quat = node.quaternion.clone(); md.scale = node.scale.clone();
        md.pivot = node.getWorldPosition(new T.Vector3());
      }
      md.ps = toScreen(md.pivot);
      modal = md; orbit.enabled = false; gizmo.enabled = false; hint(); return true;
    }
    const AXN = { x: 'X', y: 'Y', z: 'Z', n: 'Normal' };
    function hint() { api.hint?.(modal ? { type: modal.type, axis: modal.axis ? AXN[modal.axis] : '' } : null); }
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
      const qW = new T.Quaternion().setFromAxisAngle(rW, ang);
      if (ed.on) {
        md.ids.forEach((i, k) => {
          const w = node.localToWorld(new T.Vector3(...md.orig[k])).add(dW);
          if (md.type === 'rot') w.sub(md.pivot).applyQuaternion(qW).add(md.pivot);
          if (md.type === 'scale') { const r = w.clone().sub(md.pivot); if (axW) r.add(axW.clone().multiplyScalar(r.dot(axW) * (fac - 1))); else r.multiplyScalar(fac); w.copy(md.pivot).add(r); }
          const l = node.worldToLocal(w); o.mesh.v[i] = [+l.x.toFixed(5), +l.y.toFixed(5), +l.z.toFixed(5)];
        });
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
        if (ed.on) { md.ids.forEach((i, k) => { md.o.mesh.v[i] = md.orig[k]; }); bump(md.o); }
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
    addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; if (modal) modalUpdate(); else if (box) drawBox(e); });
    canvas.addEventListener('pointerdown', e => {
      if (!modal) return;
      e.preventDefault(); e.stopImmediatePropagation(); endModal(e.button === 0);
    }, true);
    // left drag in Edit Mode: box select (Shift adds, Ctrl removes)
    let box = null; const boxEl = document.createElement('div'); boxEl.className = 'boxsel'; boxEl.hidden = true; document.body.append(boxEl);
    function drawBox(e) { const x0 = Math.min(box.x, e.clientX), y0 = Math.min(box.y, e.clientY); Object.assign(boxEl.style, { left: x0 + 'px', top: y0 + 'px', width: Math.abs(e.clientX - box.x) + 'px', height: Math.abs(e.clientY - box.y) + 'px' }); if (Math.hypot(e.clientX - box.x, e.clientY - box.y) > 5) boxEl.hidden = false; }
    canvas.addEventListener('pointerdown', e => { if (ed.on && e.button === 0 && !modal) box = { x: e.clientX, y: e.clientY, mode: e.shiftKey ? 'add' : e.ctrlKey ? 'sub' : 'set' }; });
    addEventListener('pointerup', e => {   // released outside the viewport
      if (!box) return; const b = box; box = null; if (!boxEl.hidden) boxSelect(b, { x: e.clientX, y: e.clientY }, b.mode); boxEl.hidden = true;
    });
    function key(e) {   // returns true when the 3D view used the key
      const k = e.key.toLowerCase();
      if (modal) {
        if (k === 'escape') endModal(false);
        else if (k === 'enter' || k === ' ') endModal(true);
        else if ('xyz'.includes(k) && k.length === 1) { modal.axis = modal.axis === k ? (modal.normal ? 'n' : null) : k; modalUpdate(); hint(); }
        else if (['g', 'r', 's'].includes(k)) { const t = { g: 'move', r: 'rot', s: 'scale' }[k]; if (modal.type !== t) { modal.type = t; modal.m0 = { ...mouse }; modalUpdate(); hint(); } }
        return true;
      }
      if (e.ctrlKey || e.metaKey) {
        if (ed.on && k === 'i') { const o = curO(); ed.sel = new Set(o.mesh.v.map((_, i) => i).filter(i => !ed.sel.has(i))); render(); return true; }
        return false;
      }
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
      if (k === 'h' || k === 'i') return true;
      return false;
    }
    // click to select (a click, not a drag that orbits)
    let down = null;
    canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, b: e.button }; });
    canvas.addEventListener('pointerup', e => {
      if (box) { const b = box; box = null; const wasBox = !boxEl.hidden; boxEl.hidden = true; if (wasBox) { boxSelect(b, { x: e.clientX, y: e.clientY }, b.mode); down = null; return; } }
      if (ed.on && down && down.b === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5) { down = null; selectClick(e.clientX, e.clientY, e.shiftKey); return; }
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
      render, resize, renderTo, setView, setMode: m => gizmo.setMode(m), key, setEdit, startModal,
      get camView() { return camView; }, get dragging() { return dragging; }, get editing() { return ed.on; }, get modal() { return !!modal; },
      get selMode() { return ed.mode; }, set selMode(n) { ed.mode = n; render(); }, get selCount() { return ed.sel.size; }
    };
  }
  window.View3D = { create, make3, defaultScene, KINDS3, COLORS3, MESH_KINDS, prim };
})();
