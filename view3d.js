/* view3d.js: the live model. Parts come from the plan itself, so what turns on screen is what gets cut. */
const V3 = { explode: 0, open: 0, book: 1, yaw: -0.62, pitch: 0.36, zoom: 1, ok: false };
{
let ren, scene, cam, root, host, lab, size = [1, 1], d = null, radius = 20, mid, queued = 0, parts = [];
const tex = {};
const grain = w => tex[w] ||= (() => {
  const c = document.createElement('canvas'), W = M.WOODS[w]; c.width = 1024; c.height = 512; const g = c.getContext('2d');
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = W.a; g.fillRect(0, 0, 1024, 512);
  if (w !== 'white') for (let i = 0; i < 260; i++) { // long wavy fibres, seamless along the grain
    const y = r() * 512, a = 2 + r() * 9, f = 1 + (r() * 2 | 0), ph = r() * 6.28, big = r() < 0.18;
    g.strokeStyle = W.b; g.globalAlpha = big ? 0.28 : 0.07 + r() * 0.12; g.lineWidth = big ? 1.5 + r() * 3 : 0.6 + r() * 1.4; g.beginPath();
    for (let x = 0; x <= 1024; x += 16) { const t = x / 1024 * 6.2832; g.lineTo(x, y + a * Math.sin(t * f + ph) + a * 0.4 * Math.sin(t * (f + 2) + ph * 2)); } g.stroke(); }
  if (w === 'pine') for (let i = 0; i < 4; i++) { const x = r() * 1024, y = r() * 512; for (let k = 5; k > 0; k--) { g.globalAlpha = 0.16; g.fillStyle = W.b; g.beginPath(); g.ellipse(x, y, k * 5, k * 2.6, 0, 0, 7); g.fill(); } }
  g.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.MirroredRepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; })();

V3.init = (el, labels) => {
  host = el; lab = labels;
  try { ren = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return false; }
  ren.outputEncoding = THREE.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  host.prepend(ren.domElement); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(20, 1, 1, 1000); mid = new THREE.Vector3();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8172, 0.6));
  const sun = new THREE.DirectionalLight(0xfff3e0, 0.78); sun.position.set(-26, 46, 34); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3; scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); V3.floor = floor;
  const c = ren.domElement, ptr = new Map(); let pinch = 0;
  c.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return;
    if (ptr.size === 2) { ptr.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptr.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V3.zoomBy(q / pinch); pinch = q; return; }
    V3.yaw -= (e.clientX - o[0]) * 0.008; V3.pitch = Math.max(-0.15, Math.min(1.45, V3.pitch + (e.clientY - o[1]) * 0.006)); ptr.set(e.pointerId, [e.clientX, e.clientY]); V3.draw(); });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; });
  c.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); V3.zoomBy(Math.exp(-e.deltaY * 0.01)); }, { passive: false });
  V3.ro = new ResizeObserver(() => { size = [host.clientWidth, host.clientHeight]; ren.setSize(...size); V3.draw(); }); V3.ro.observe(host);
  return V3.ok = true;
};
V3.zoomBy = f => { V3.zoom = Math.max(0.5, Math.min(3, V3.zoom * f)); V3.draw(); };

const basis = q => { const m = new THREE.Matrix4(); m.makeBasis(new THREE.Vector3(...q.u), new THREE.Vector3(...q.v), new THREE.Vector3(...q.n)); m.setPosition(...q.o); return m; };
const geo = (q, seed) => {
  const sh = new THREE.Shape(q.poly.map(([a, b]) => new THREE.Vector2(a, b))); q.holes.forEach(h => sh.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))));
  const b = q.edge && q.edge !== 'square' ? 0.14 : 0.03, g = new THREE.ExtrudeGeometry(sh, { depth: q.t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: q.edge === 'round' ? 4 : 1 });
  g.translate(0, 0, b); const P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, ou = (seed * 0.37) % 1, ov = (seed * 0.61) % 1;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
    if (nx > ny && nx > nz) uv.setXY(i, z / 40 + ou, y / 9 + ov); else if (ny > nz) uv.setXY(i, x / 34 + ou, z / 14 + ov); else uv.setXY(i, x / 34 + ou, y / 14 + ov); }
  return g;
};
V3.decalCanvas = (a, ppi, ink) => { // the ornament at a given resolution: also the PDF's full-size template
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (a.k === 'motif') { const w = a.s * 1.3, h = a.s * 1.06; c.width = Math.ceil(w * ppi); c.height = Math.ceil(h * ppi); g.strokeStyle = ink; g.lineWidth = Math.max(0.045 * a.s, 0.07) * ppi * (ppi > 100 ? 0.35 : 1); g.lineJoin = g.lineCap = 'round';
    M.motif(a.m).forEach(l => { g.beginPath(); l.forEach(([x, y]) => g.lineTo(c.width / 2 + x * a.s * ppi, c.height / 2 - y * a.s * ppi)); g.stroke(); }); return { c, w, h }; }
  const h = D2.textH(a), fs = h * 1.35 * ppi, font = `700 ${fs}px ${D2.HEB}`; g.font = font; const w = g.measureText(a.text).width / ppi + 0.3; c.width = Math.ceil(w * ppi); c.height = Math.ceil(h * 1.9 * ppi);
  const k = c.getContext('2d'); k.font = font; k.fillStyle = ink; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.fillText(a.text, c.width / 2, c.height * 0.5 + fs * 0.27); return { c, w, h: h * 1.9 };
};
const bookTex = () => tex.book ||= (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 680; const g = c.getContext('2d'); g.fillStyle = '#f3ecd8'; g.fillRect(0, 0, 512, 680); g.fillStyle = '#4b443a';
  const col = (x, y, w, h, st, th) => { for (let k = y; k < y + h; k += st) g.fillRect(x, k, w * (0.93 + 0.07 * Math.sin(k * 7)), th); };
  col(210, 50, 92, 14, 20, 12); col(160, 96, 192, 430, 15, 6); col(48, 90, 98, 540, 10, 3.4); col(366, 90, 98, 540, 10, 3.4); col(160, 545, 192, 84, 10, 3.4); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; })();
const pivot = (h, amount) => { const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z); return T(...h.o).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...h.axis), h.a * amount)).multiply(T(...h.o.map(v => -v))); };

V3.build = nd => {
  d = nd; if (!V3.ok) return;
  if (root) { scene.remove(root); root.traverse(o => { o.geometry?.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } }); }
  root = new THREE.Group(); scene.add(root); parts = [];
  const W = M.WOODS[d.p.wood], mat = V3.mats?.[d.p.wood] || ((V3.mats ||= {})[d.p.wood] = new THREE.MeshStandardMaterial({ map: grain(d.p.wood), roughness: 0.55, metalness: 0 }));
  d.parts.forEach((q, i) => {
    const m = new THREE.Mesh(geo(q, i + 1), mat), g = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.applyMatrix4(basis(q)); g.add(m);
    q.decals.forEach(a => { const { c, w, h } = V3.decalCanvas(a, 90, W.dark ? '#e0c391' : '#33200f'), t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); pl.userData.own = 1; pl.receiveShadow = true;
      const mx = v => new THREE.Vector3(...[0, 1, 2].map(k => q.u[k] * v[0] + q.v[k] * v[1])), X = mx(a.ax), Y = mx(a.ay), mm = new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)); mm.setPosition(...M.at(q, a.cl, a.cw, a.face > 0 ? q.t + 0.012 : -0.012)); pl.applyMatrix4(mm); g.add(pl); });
    root.add(g); parts.push({ g, q, c: new THREE.Vector3(...M.at(q, q.l / 2, q.w / 2, q.t / 2)) });
  });
  const brass = V3.brass ||= new THREE.MeshStandardMaterial({ color: 0xc79a45, roughness: 0.35, metalness: 0.55 }), dark = V3.dark ||= new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.6 });
  d.extra.forEach(e => { const m = new THREE.Mesh(e.k === 'knob' ? new THREE.SphereGeometry(0.42, 20, 14) : e.k === 'barrel' ? new THREE.CylinderGeometry(0.13, 0.13, 1.7, 14) : new THREE.CylinderGeometry(0.8, 0.6, 1.5, 24), e.k === 'foot' ? dark : brass);
    if (e.ax === 'x') m.rotation.z = Math.PI / 2; m.position.set(...e.at); m.castShadow = true; const g = new THREE.Group(); g.add(m); root.add(g); parts.push({ g, q: { ex: e.hinge ? [0, 0, 11] : e.k === 'foot' ? [0, -5, 0] : [0, 0, 0], hinge: e.hinge }, x: 1, hideEx: e.k === 'barrel' }); });
  if (d.ok) { // the sefer, open on the stand
    const t = d.top, g = new THREE.Group(), bw = d.p.bo / 2, bh = d.p.bh, page = V3.page ||= new THREE.MeshStandardMaterial({ map: bookTex(), roughness: 0.9 }), cover = V3.cover ||= new THREE.MeshStandardMaterial({ color: 0x5b1420, roughness: 0.6 });
    for (const s of [-1, 1]) { const pg = new THREE.PlaneGeometry(bw, bh, 24, 1), a = pg.attributes.position; for (let i = 0; i < a.count; i++) { const u = (a.getX(i) * s + bw / 2) / bw; a.setZ(i, 0.16 + 0.95 * Math.pow(Math.sin(Math.min(1, u * 1.35 + 0.08) * Math.PI), 0.8) * (1 - u * 0.75)); } pg.computeVertexNormals();
      const m = new THREE.Mesh(pg, page); m.position.set(s * bw / 2, bh / 2 + 0.12, 0); m.castShadow = m.receiveShadow = true; g.add(m);
      const c = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.15, bh + 0.24, 0.14), cover); c.position.set(s * (bw + 0.15) / 2, bh / 2 + 0.12, 0.07); c.castShadow = true; g.add(c); }
    g.applyMatrix4(basis({ u: t.u, v: t.v, n: t.n, o: M.at(t, t.l / 2, 0, t.t + 0.01) })); const o = new THREE.Group(); o.add(g); root.add(o); parts.push({ g: o, q: { ex: [0, 11, 0], hinge: t.hinge }, x: 1, book: 1 });
  }
  V3.draw();
};
const pose = (ex, op, book) => parts.forEach(({ g, q, book: bk, hideEx }) => { g.matrixAutoUpdate = false; g.matrix.makeTranslation(...q.ex.map(v => v * ex)); if (q.hinge && op) g.matrix.multiply(pivot(q.hinge, op)); g.visible = bk ? !!book && (d.p.bh > 0) && ex < 0.02 && !(q.hinge && op > 0.02) : !(hideEx && ex > 0.02); });
/** Centre and radius of everything as posed now, so an open lid or an exploded view stays in frame. */
const fit = () => { const b = new THREE.Box3(), v = new THREE.Vector3(); parts.forEach(({ g, q, x }) => { if (x) return; for (const l of [0, q.l]) for (const w of [0, q.w]) for (const t of [0, q.t]) b.expandByPoint(v.set(...M.at(q, l, w, t)).applyMatrix4(g.matrix)); }); b.getCenter(mid); radius = b.getSize(v).length() / 2; };
const aim = (yaw, pitch, zoom, ex, w, h) => { fit(); const R = radius * (1 + 0.04 * ex) / zoom, f = Math.min(1, w / h * 0.98), dist = R / Math.sin(cam.fov / 2 * Math.PI / 180) / f * 0.93, c = mid.clone(); cam.aspect = w / h; cam.position.set(c.x + dist * Math.sin(yaw) * Math.cos(pitch), c.y + dist * Math.sin(pitch), c.z + dist * Math.cos(yaw) * Math.cos(pitch)); cam.lookAt(c); cam.far = dist * 5; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
const spots = (ex, w, h) => { const seen = {}; return parts.filter(a => !a.x && !seen[a.q.id] && (seen[a.q.id] = 1)).map(a => { const v = a.c.clone().applyMatrix4(a.g.matrix).project(cam); return { id: a.q.id, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; }); };
const floorAt = ex => { V3.floor.position.y = -0.01 - 5.4 * ex; V3.floor.visible = ex < 0.02; };
V3.draw = () => { if (!V3.ok || !d || queued) return; queued = requestAnimationFrame(() => { queued = 0; const [w, h] = size; if (!w || !h) return;
  pose(V3.explode, V3.open, V3.book); floorAt(V3.explode); aim(V3.yaw, V3.pitch, V3.zoom, V3.explode, w, h); ren.setClearColor(0, 0); ren.render(scene, cam);
  lab.innerHTML = V3.explode > 0.25 ? spots(V3.explode, w, h).map(s => `<b style="left:${s.x.toFixed(0)}px;top:${s.y.toFixed(0)}px">${s.id}</b>`).join('') : ''; }); };
/** A picture for the PDF on white, with label positions as fractions. */
V3.shot = (w, h, { yaw = -0.62, pitch = 0.36, ex = 0, open = 0, book = 0 }) => { if (!V3.ok) return null; const pr = ren.getPixelRatio(); ren.setPixelRatio(1); ren.setSize(w, h, false); pose(ex, open, book); floorAt(ex); aim(yaw, pitch, 1, ex, w, h); ren.setClearColor(0xffffff, 1); ren.render(scene, cam);
  const url = ren.domElement.toDataURL('image/jpeg', 0.92), s = spots(ex, 1, 1); ren.setPixelRatio(pr); ren.setSize(...size); V3.draw(); return { url, s }; };
}
