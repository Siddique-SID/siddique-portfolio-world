// Shared building blocks for the scroll journey: maths, geometry helpers, generated textures,
// big 3D lettering, simple traffic vehicles, gulls, and a GLB loader with the .gltf.json fallback.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import fontJson from 'three/examples/fonts/helvetiker_bold.typeface.json';
import { landMaterial } from './materials.js';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
let _seed = 7; export const rand = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
export const reseed = s => { _seed = s; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);

/* ---------- loading ---------- */
const loader = new GLTFLoader();
export const loads = { done: 0, total: 0, onChange: null };
export function loadModel(path) {
  loads.total++;
  return new Promise(res => {
    const tries = [path + '.glb', path + '.gltf.json'];
    const go = i => loader.load(tries[i], g => { loads.done++; loads.onChange && loads.onChange(); res(g); }, undefined,
      () => { if (i + 1 < tries.length) go(i + 1); else { loads.done++; loads.onChange && loads.onChange(); res(null); } });
    go(0);
  });
}
/** add a landmark GLB to a parent, with land materials and shadows */
export function placeLandmark(parent, path, pos, yaw = 0, scale = 1) {
  return loadModel(path).then(g => { if (!g) return null;
    g.scene.traverse(o => { if (o.isMesh) { o.material = landMaterial(o.material.name); o.castShadow = o.receiveShadow = true; } });
    g.scene.position.copy(pos); g.scene.rotation.y = yaw; g.scene.scale.setScalar(scale); parent.add(g.scene); return g.scene; });
}
/** instance every primitive of a GLB at many transforms; tint = per-instance colour for material 'wall' */
export function instanceModel(parent, path, items, matFn = landMaterial, tintMat = 'wall') {
  if (!items.length) return Promise.resolve();
  return loadModel(path).then(g => { if (!g) return; g.scene.updateMatrixWorld(true);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V();
    g.scene.traverse(o => { if (!o.isMesh) return; const name = (o.material.name || '').replace(/\.\d+$/, '');
      const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
      const mat = name === tintMat ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .92 }) : matFn(name);
      const im = new THREE.InstancedMesh(geo, mat, items.length); im.castShadow = im.receiveShadow = true;
      items.forEach((it, i) => { Q.setFromAxisAngle(UP, it.yaw); M.compose(it.pos, Q, S.setScalar(it.s || 1)); im.setMatrixAt(i, M);
        if (name === tintMat) im.setColorAt(i, new THREE.Color(it.col || '#ffffff')); });
      im.computeBoundingSphere(); parent.add(im); }); });
}

/* ---------- materials + generated textures ---------- */
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
function canvasTexture(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function asphaltTexture(repeat) {
  return canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#3f3f45'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 50 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},${Math.random() * .5})`; g.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4); }
    for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(25,25,28,.25)'; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (Math.random() - .5) * 60; y += (Math.random() - .5) * 60; g.lineTo(x, y); } g.stroke(); } }, repeat);
}
export function pavingTexture(base = '#d9c4ad', joint = 'rgba(90,70,55,.28)', repeat = [1, 1], n = 4) {
  return canvasTexture(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    const s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = (Math.random() - .5) * 18;
      g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 100})`; g.fillRect(x * s + (y % 2 ? s / 2 : 0), y * s, s, s); }
    g.strokeStyle = joint; g.lineWidth = 3;
    for (let y = 0; y <= n; y++) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke();
      for (let x = 0; x <= n; x++) { const ox = (y % 2 ? s / 2 : 0); g.beginPath(); g.moveTo(x * s + ox, y * s); g.lineTo(x * s + ox, (y + 1) * s); g.stroke(); } }
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, repeat);
}
export function cobbleTexture(repeat) {
  return canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#6d625b'; g.fillRect(0, 0, w, h);
    const s = 32; for (let y = 0; y < h / s; y++) for (let x = 0; x < w / (s * 1.4); x++) {
      const v = 120 + Math.random() * 45 | 0; g.fillStyle = `rgb(${v},${v - 12},${v - 22})`;
      g.beginPath(); g.roundRect(x * s * 1.4 + (y % 2 ? s * .7 : 0) + 2, y * s + 2, s * 1.4 - 4, s - 4, 7); g.fill(); } }, repeat);
}

/* ---------- strips along arcs or straight lines ---------- */
export function strip(points, width, y, uvScale = 4) {
  // points: array of Vector3 along a centre line; builds a ribbon of the given width at height y
  const pos = [], uv = [], idx = []; let acc = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const t = b.clone().sub(a).setY(0).normalize(), n = V(-t.z, 0, t.x);
    if (i > 0) acc += points[i].distanceTo(points[i - 1]);
    const l = points[i].clone().addScaledVector(n, width / 2), r = points[i].clone().addScaledVector(n, -width / 2);
    pos.push(l.x, y, l.z, r.x, y, r.z); uv.push(0, acc / uvScale, width / uvScale, acc / uvScale);
  }
  for (let i = 0; i < points.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function wall(points, y0, y1) {
  const pos = [], idx = [];
  for (const p of points) pos.push(p.x, y0, p.z, p.x, y1, p.z);
  for (let i = 0; i < points.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const DS = { side: THREE.DoubleSide };

/* ---------- big lettering ---------- */
const font = new FontLoader().parse(fontJson);
export function letters(text, { size = 2.6, depth = .9, color = '#c8425a', emissive = null } = {}) {
  const geo = new TextGeometry(text, { font, size, depth, curveSegments: 6, bevelEnabled: true, bevelThickness: .12, bevelSize: .08, bevelSegments: 3 });
  geo.computeBoundingBox(); geo.translate(-(geo.boundingBox.max.x + geo.boundingBox.min.x) / 2, 0, -depth / 2);
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .6, ...(emissive ? { emissive, emissiveIntensity: 1 } : {}) });
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}

/* ---------- simple traffic vehicles (generic shapes, no real makes) ---------- */
function box(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function wheelGeo(x, z, r = .34) { const g = new THREE.CylinderGeometry(r, r, .26, 14); g.rotateZ(Math.PI / 2); g.translate(x, r, z); return g; }
export function vehicleKinds() {
  const wheels = s => mergeGeometries([wheelGeo(.82 * s, 1.3), wheelGeo(-.82 * s, 1.3), wheelGeo(.82 * s, -1.3), wheelGeo(-.82 * s, -1.3)]);
  return {
    sedan: { body: mergeGeometries([box(1.8, .62, 4.3, 0, .62, 0)]), cabin: box(1.55, .55, 2.2, 0, 1.2, -.2), wheels: wheels(1), len: 4.3 },
    taxi: { body: mergeGeometries([box(1.7, .7, 4.0, 0, .66, 0)]), cabin: box(1.55, .6, 2.1, 0, 1.3, -.1), wheels: wheels(.97), len: 4.0 },
    cab: { body: mergeGeometries([box(1.75, .8, 4.4, 0, .72, 0)]), cabin: box(1.6, .85, 2.6, 0, 1.55, -.3), wheels: wheels(1), len: 4.4 },
    bus: { body: box(2.5, 4.0, 10.5, 0, 2.35, 0), cabin: box(2.52, .8, 9.6, 0, 3.4, .2), wheels: mergeGeometries([wheelGeo(1.1, 3.6, .5), wheelGeo(-1.1, 3.6, .5), wheelGeo(1.1, -3.4, .5), wheelGeo(-1.1, -3.4, .5)]), len: 10.5 },
  };
}
/** a lane of traffic along a curve: returns update(t) to animate */
export function traffic(parent, curve, items) {
  const kinds = vehicleKinds(); const groups = [];
  const glass = std('#1b2027', { roughness: .15, metalness: .5 }), tyre = std('#121214');
  for (const it of items) { const k = kinds[it.kind]; const g = new THREE.Group();
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: it.color, roughness: .35, metalness: .3, clearcoat: .7 });
    const b = new THREE.Mesh(k.body, bodyMat), c = new THREE.Mesh(k.cabin, it.kind === 'bus' ? glass : (it.roof ? std(it.roof) : glass)), w = new THREE.Mesh(k.wheels, tyre);
    if (it.kind === 'taxi' && it.roof) { c.material = std(it.roof, { roughness: .5 }); const win = new THREE.Mesh(box(1.58, .38, 1.9, 0, 1.3, -.1), glass); g.add(win); }
    if (it.kind === 'bus') { const top = new THREE.Mesh(box(2.5, .2, 10.4, 0, 4.42, 0), bodyMat); const w2 = new THREE.Mesh(box(2.54, .7, 9.6, 0, 1.6, .2), glass); g.add(top, w2); }
    [b, c, w].forEach(m => { m.castShadow = true; g.add(m); }); parent.add(g); groups.push({ g, it, len: curve.getLength() }); }
  return (time) => { for (const { g, it, len } of groups) { let t = ((it.t0 + time * it.speed / len) % 1 + 1) % 1; if (it.reverse) t = 1 - t;
      const p = curve.getPointAt(t), tan = curve.getTangentAt(t); if (it.reverse) tan.negate();
      const n = V(-tan.z, 0, tan.x); g.position.copy(p).addScaledVector(n, it.lane || 0); g.rotation.y = Math.atan2(tan.x, tan.z); } };
}

/* ---------- gulls ---------- */
export function gulls(parent, center, n = 14, radius = 60, height = 25) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0, .25, 0, 0, -.2, 1, 0, 0, 0, 0, .25, 0, 0, -.2], 3));
  const mat = new THREE.MeshBasicMaterial({ color: '#f4f2ee', side: THREE.DoubleSide, fog: true });
  const birds = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo.clone(), mat); m.scale.setScalar(.8 + rand() * .5); parent.add(m);
    birds.push({ m, a: rand() * 6.28, r: radius * (.5 + rand() * .7), h: height + rand() * 15, sp: .12 + rand() * .1, ph: rand() * 6 }); }
  return (time) => { for (const b of birds) { const a = b.a + time * b.sp; b.m.position.set(center.x + Math.cos(a) * b.r, center.y + b.h + Math.sin(time * .7 + b.ph) * 2, center.z + Math.sin(a) * b.r);
      b.m.rotation.y = -a; const f = Math.sin(time * 9 + b.ph) * .5; const p = b.m.geometry.attributes.position; p.setY(0, f); p.setY(3, f); p.needsUpdate = true; } };
}
export { mergeGeometries };
