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

    function geometry(kind) {
      switch (kind) {
        case 'cube': return A.RoundedBoxGeometry ? new A.RoundedBoxGeometry(2, 2, 2, 2, 0.02) : new T.BoxGeometry(2, 2, 2);
        case 'sphere': return new T.SphereGeometry(1, 48, 24);
        case 'cylinder': return new T.CylinderGeometry(1, 1, 2, 48).rotateX(Math.PI / 2);
        case 'cone': return new T.ConeGeometry(1, 2, 48).rotateX(Math.PI / 2);
        case 'torus': return new T.TorusGeometry(1, 0.25, 24, 64);
        case 'plane': return new T.PlaneGeometry(2, 2);
        case 'ico': return new T.IcosahedronGeometry(1, 1);
      }
    }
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
        const mat = new T.MeshStandardMaterial({ color: o.color, roughness: 0.55, metalness: 0.05, side: o.kind === 'plane' ? T.DoubleSide : T.FrontSide, transparent: true });
        const mesh = new T.Mesh(geometry(o.kind), mat); node.add(mesh); node.userData.mesh = mesh;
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
        if (!(dragging && gizmo.object === n)) {
          n.position.set(s.x, s.y, s.z); n.rotation.set(s.rx * D2R, s.ry * D2R, s.rz * D2R, 'ZYX');   // Blender's XYZ Euler = three's ZYX
          n.scale.set(s.sx || 1e-4, s.sy || 1e-4, s.sz || 1e-4);
        }
        n.visible = !o.hidden;
        const u = n.userData, sel = o.id === selId;
        if (u.mesh) { u.mesh.material.color.set(o.color); u.mesh.material.opacity = Math.max(0, Math.min(1, s.op)); u.outline.visible = sel; u.outline.scale.setScalar(1 + 0.035 / Math.max(0.2, Math.max(n.scale.x, n.scale.y, n.scale.z))); }
        if (u.sprite) u.sprite.material.opacity = Math.max(0, Math.min(1, s.op));
        if (u.lines) u.lines.material.color.set(sel ? '#ffa028' : '#111111');
        if (u.light) u.light.color.set(o.color);
        if (u.cam) { u.cam.userData.lens = o.lens || 50; }
      }
      for (const [id, e] of nodes) if (!seen.has(id)) { world.remove(e.node); nodes.delete(id); }
      const sel = selId && nodes.get(selId);
      if (sel && !sel.node.visible) gizmo.detach();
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
    // click to select (a click, not a drag that orbits)
    const ray = new T.Raycaster(); ray.layers.enableAll(); ray.params.Line.threshold = 0.08;
    let down = null;
    canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, b: e.button }; });
    canvas.addEventListener('pointerup', e => {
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
    return { render, resize, renderTo, setView, setMode: m => gizmo.setMode(m), get camView() { return camView; }, get dragging() { return dragging; } };
  }
  window.View3D = { create, make3, defaultScene, KINDS3, COLORS3 };
})();
