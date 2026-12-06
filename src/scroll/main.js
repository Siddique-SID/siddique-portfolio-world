/* Siddique Sayed — scroll-driven journey.
   Chapter 1: Mumbai. Marine Drive at golden hour, the Queen's Necklace, his cherry-red coupe,
   arriving at the Gateway of India for "About me".
   Scrolling moves one progress value (0..1); everything (car, camera, titles, card) is a function of it. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import fontJson from 'three/examples/fonts/helvetiker_bold.typeface.json';
import { carMaterial, landMaterial } from './materials.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const isMobile = matchMedia('(max-width: 720px)').matches || /Mobi|Android/i.test(navigator.userAgent);

/* ---------------- renderer, scene, camera ---------------- */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .78;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(isMobile ? 62 : 48, innerWidth / innerHeight, .3, 6000);
scene.fog = new THREE.Fog('#f4c29b', 420, 2800);

/* ---------------- golden hour: Sky + sun + environment for reflections ---------------- */
const SUN_EL = 4.5, SUN_AZ = 255;   // degrees: low sun over the Arabian Sea (west)
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - SUN_EL), THREE.MathUtils.degToRad(SUN_AZ));
const sky = new Sky(); sky.scale.setScalar(5000); scene.add(sky);
sky.material.uniforms.turbidity.value = 8; sky.material.uniforms.rayleigh.value = 3.2;
sky.material.uniforms.mieCoefficient.value = .009; sky.material.uniforms.mieDirectionalG.value = .9;
sky.material.uniforms.sunPosition.value.copy(sunDir);
const pmrem = new THREE.PMREMGenerator(renderer);
{ const envScene = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(5000); s2.material.uniforms.sunPosition.value.copy(sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = sky.material.uniforms[k].value;
  envScene.add(s2); scene.environment = pmrem.fromScene(envScene, 0, .1, 6000).texture; }
const sun = new THREE.DirectionalLight('#ffb27a', 4.2); sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 600 });
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#ffd6bd', '#6a4c52', .8));

/* ---------------- layout: Marine Drive is an arc around the bay ---------------- */
const P = (r, th, y = 0) => new THREE.Vector3(r * Math.cos(th), y, r * Math.sin(th));
const R_EDGE = 200, R_ROAD0 = 210, R_ROAD1 = 226, R_LANE = 214, TH0 = -1.0, TH1 = 1.0, TH_GATE = 1.08;

function arcStrip(r0, r1, t0, t1, y, n = 160) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n);
    pos.push(r0 * Math.cos(t), y, r0 * Math.sin(t), r1 * Math.cos(t), y, r1 * Math.sin(t)); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function arcWall(r, t0, t1, y0, y1, n = 160) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n); pos.push(r * Math.cos(t), y0, r * Math.sin(t), r * Math.cos(t), y1, r * Math.sin(t)); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
const DS = { side: THREE.DoubleSide };
function add(geo, mat, shadow = true) { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; scene.add(m); return m; }

// ground: promenade paving, road, footpath, city ground
add(arcStrip(R_EDGE, R_ROAD0, TH0 - .25, TH_GATE - .02, .02), std('#d9c4ad', DS));
add(arcStrip(R_ROAD0, R_ROAD1, TH0 - .25, TH_GATE + .2, 0), std('#3a3a40', { roughness: .75, ...DS }));
add(arcStrip(R_ROAD1, R_ROAD1 + 7, TH0 - .25, TH_GATE + .2, .14), std('#cdbba6', DS));
add(arcStrip(R_ROAD1 + 7, 900, TH0 - .4, TH_GATE + .5, .12, 80), std('#b9a58f', DS));
for (const r of [R_ROAD0, R_ROAD1]) add(arcWall(r, TH0 - .25, TH_GATE + .25, 0, .14), std('#e7dccd', DS));
// lane markings (dashed)
{ const g = new THREE.BoxGeometry(.16, .02, 3.2); const n = 260; const im = new THREE.InstancedMesh(g, std('#f4efe6'), n * 2); const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0; for (const r of [218, 222]) for (let i = 0; i < n; i++) { const t = lerp(TH0 - .25, TH_GATE + .2, i / n); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -t);
    M.compose(P(r, t, .02), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k++, M); } scene.add(im); }
// sea wall + the low parapet people sit on
add(arcWall(R_EDGE, TH0 - .25, TH_GATE + .25, -3, .02), std('#bba68e', DS));
add(arcStrip(R_EDGE - .2, R_EDGE + .7, TH0 - .25, TH_GATE + .25, .62), std('#e9dccb', DS));
add(arcWall(R_EDGE - .2, TH0 - .25, TH_GATE + .25, 0, .62), std('#ded0bd', DS));
add(arcWall(R_EDGE + .7, TH0 - .25, TH_GATE + .25, 0, .62), std('#ded0bd', DS));

// tetrapods along the sea wall (Marine Drive's breakwater)
{ const legs = []; const dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  for (const d of dirs) { const v = new THREE.Vector3(...d).normalize(); const c = new THREE.CylinderGeometry(.24, .5, 1.5, 8);
    c.translate(0, .8, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); legs.push(c); }
  const geo = mergeGeometries(legs); geo.computeVertexNormals();
  const N = 900, im = new THREE.InstancedMesh(geo, std('#a79c90'), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) { const t = lerp(TH0 - .25, TH_GATE - .14, rand()), r = R_EDGE - 1.2 - rand() * 6;
    q.setFromEuler(e.set(rand() * 6, rand() * 6, rand() * 6)); M.compose(P(r, t, -1.6 + rand() * 1.1), q, new THREE.Vector3(1, 1, 1).multiplyScalar(.9 + rand() * .4)); im.setMatrixAt(i, M); }
  im.castShadow = true; im.receiveShadow = true; scene.add(im); }

/* ---------------- the sea (reflective, with a generated ripple normal map) ---------------- */
function rippleNormals(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const img = g.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let o = 0; o < 4; o++) { const f = 2 ** o, amp = 1 / (o + 1);
    const ph = [rand() * 6, rand() * 6, rand() * 6, rand() * 6];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
      h[y * size + x] += amp * (Math.sin(u * f + ph[0]) * Math.cos(v * f * .7 + ph[1]) + Math.sin((u + v) * f * .6 + ph[2]) * .6 + Math.cos((u - v) * f * .8 + ph[3]) * .4); } }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = h[y * size + (x + 1) % size] - h[y * size + (x - 1 + size) % size], dy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
    const n = new THREE.Vector3(-dx * .9, -dy * .9, 1).normalize(); const i = (y * size + x) * 4;
    img.data[i] = (n.x * .5 + .5) * 255; img.data[i + 1] = (n.y * .5 + .5) * 255; img.data[i + 2] = (n.z * .5 + .5) * 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const water = new Water(new THREE.CircleGeometry(4000, 64), { textureWidth: isMobile ? 512 : 1024, textureHeight: isMobile ? 512 : 1024,
  waterNormals: rippleNormals(), sunDirection: sunDir.clone(), sunColor: '#ffd3a1', waterColor: '#24495c', distortionScale: 2.2, fog: true });
water.rotation.x = -Math.PI / 2; water.position.y = -1.3; water.material.uniforms.size.value = 1.4; scene.add(water);

/* ---------------- loaders ---------------- */
const loader = new GLTFLoader(); const loads = { done: 0, total: 0 };
function load(url, alt) { loads.total++;
  return new Promise(res => { const go = u => loader.load(u, g => { loads.done++; onProgress(); res(g); }, undefined,
    () => { if (alt && u !== alt) go(alt); else { loads.done++; onProgress(); res(null); } }); go(url); }); }
const gltfUrl = p => [p + '.glb', p + '.gltf.json'];
function onProgress() { const pct = Math.round(100 * loads.done / Math.max(1, loads.total)); $('load-pct').textContent = pct;
  if (loads.done >= loads.total) { $('start').disabled = false; $('start-label').textContent = 'Start'; } }

/* ---------------- Art Deco frontage (Blender variants, instanced, pastel) ---------------- */
const DECO = [{ n: 'deco_a', w: 16 }, { n: 'deco_b', w: 20 }, { n: 'deco_c', w: 14 }, { n: 'deco_d', w: 22 }, { n: 'deco_e', w: 18 }, { n: 'deco_f', w: 26 }, { n: 'deco_g', w: 24 }];
const PASTELS = ['#f1d9c3', '#e9c4b8', '#cfdccf', '#f0dcaa', '#ddd0e6', '#f5e8d6', '#e8cfa6', '#d7e3ea'];
const plots = [];
for (const [r0, tall] of [[238, false], [262, true], [292, true], [322, true], [352, false]]) {
  let t = TH0 - .2; while (t < TH_GATE + .4) { const v = DECO[(rand() * DECO.length) | 0];
    if (tall && v.w < 22) continue; const w = v.w * (1 + rand() * .1); const r = r0 + (tall ? rand() * 8 : 0); const tc = t + w / 2 / r;
    plots.push({ v, pos: P(r + 8, tc), yaw: Math.atan2(-Math.cos(tc), -Math.sin(tc)), s: w / v.w, col: PASTELS[(rand() * PASTELS.length) | 0] });
    t += (w + 2 + rand() * 4) / r; } }
for (const v of DECO) { const mine = plots.filter(p => p.v === v); if (!mine.length) continue;
  load(...gltfUrl('./models/world/' + v.n)).then(g => { if (!g) return; g.scene.updateMatrixWorld(true);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    g.scene.traverse(o => { if (!o.isMesh) return; const name = (o.material.name || '').replace(/\.\d+$/, '');
      const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
      const mat = name === 'wall' ? std('#ffffff', { roughness: .92 }) : landMaterial(name);
      const im = new THREE.InstancedMesh(geo, mat, mine.length); im.castShadow = im.receiveShadow = true;
      mine.forEach((p, i) => { Q.setFromAxisAngle(up, p.yaw); M.compose(p.pos, Q, S.setScalar(p.s)); im.setMatrixAt(i, M); if (name === 'wall') im.setColorAt(i, new THREE.Color(p.col)); });
      im.computeBoundingSphere(); scene.add(im); }); }); }

// distant high-rises across the bay (the skyline at the far tip)
{ const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const N = 60; const im = new THREE.InstancedMesh(g, std('#c9a7a3', { roughness: .6, metalness: .2 }), N);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) { const t = lerp(-2.25, -1.35, rand()), r = 260 + rand() * 260; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 3);
    M.compose(P(r, t, 0), q, new THREE.Vector3(14 + rand() * 18, 30 + rand() * 120, 14 + rand() * 18)); im.setMatrixAt(i, M); }
  scene.add(im); add(arcStrip(200, 560, -2.4, -1.2, .1, 40), std('#b49a8a', DS)); }

/* ---------------- the Queen's Necklace: lamps + palms along the promenade ---------------- */
const lampHeads = [];
{ const pole = new THREE.CylinderGeometry(.09, .14, 7.5, 8); pole.translate(0, 3.75, 0);
  const arm = new THREE.TorusGeometry(.9, .06, 6, 16, Math.PI * .65); arm.rotateZ(Math.PI * .1); arm.translate(-.9, 7.2, 0);
  const geo = mergeGeometries([pole, arm]); const N = 70;
  const im = new THREE.InstancedMesh(geo, std('#2b2730', { roughness: .5, metalness: .6 }), N); const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.18, 12, 8),
    new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffb45c', emissiveIntensity: 1.4 }), N);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) { const t = lerp(TH0 - .2, TH_GATE - .1, i / (N - 1)); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -t + Math.PI);
    M.compose(P(R_ROAD0 - 1.2, t), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M);
    const b = P(R_ROAD0 - 1.2 - 1.55, t, 7.55); M.compose(b, q, new THREE.Vector3(1, 1, 1)); bulbs.setMatrixAt(i, M); lampHeads.push(b); }
  im.castShadow = true; scene.add(im, bulbs); }
{ // palms: curved trunk + drooping fronds
  const parts = []; const segs = 7;
  for (let i = 0; i < segs; i++) { const c = new THREE.CylinderGeometry(.22 - i * .015, .25 - i * .015, 1.35, 8); c.translate(Math.pow(i / segs, 2) * .9, .67 + i * 1.3, 0); parts.push(c); }
  const trunk = mergeGeometries(parts);
  const fr = []; for (let k = 0; k < 9; k++) { const f = new THREE.ConeGeometry(.55, 4.2, 4, 1); f.scale(1, 1, .18); f.translate(0, 2.1, 0); f.rotateZ(-1.05 - rand() * .5);
    f.rotateY(k / 9 * Math.PI * 2); f.translate(.9, 9.2, 0); fr.push(f); }
  const fronds = mergeGeometries(fr); const N = 60;
  const ti = new THREE.InstancedMesh(trunk, std('#7a5a44'), N), fi = new THREE.InstancedMesh(fronds, std('#4e7a3f', { side: THREE.DoubleSide, roughness: .8 }), N);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) { const t = lerp(TH0 - .18, TH_GATE - .12, (i + .5) / N); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6);
    const s = .85 + rand() * .35; M.compose(P(R_ROAD1 + 3.5, t), q, new THREE.Vector3(s, s, s)); ti.setMatrixAt(i, M); fi.setMatrixAt(i, M); }
  ti.castShadow = fi.castShadow = true; scene.add(ti, fi); }

/* ---------------- Gateway of India on its plaza ---------------- */
const GATE_POS = P(178, TH_GATE), GATE_YAW = Math.atan2(Math.cos(TH_GATE), Math.sin(TH_GATE));
{ const plaza = new THREE.Mesh(new THREE.BoxGeometry(70, 1.4, 64), std('#d8c6af')); plaza.position.copy(P(190, TH_GATE, -.68)); plaza.rotation.y = GATE_YAW; plaza.receiveShadow = true; scene.add(plaza); }
load(...gltfUrl('./models/land/gateway')).then(g => { if (!g) return;
  g.scene.traverse(o => { if (o.isMesh) { o.material = landMaterial(o.material.name); o.castShadow = o.receiveShadow = true; } });
  g.scene.position.copy(GATE_POS); g.scene.rotation.y = GATE_YAW; scene.add(g.scene); });

/* ---------------- the car ---------------- */
const car = { root: new THREE.Group(), wheels: [], loaded: false, dist: 0 };
scene.add(car.root);
load(...gltfUrl('./models/car')).then(g => { if (!g) return;
  g.scene.traverse(o => { if (o.isMesh) { o.material = carMaterial(o.material.name); o.castShadow = true; o.receiveShadow = true; } });
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) { const w = g.scene.getObjectByName(n); if (w) car.wheels.push(w); }
  car.root.add(g.scene); car.loaded = true;
  // headlight glow + a soft light pool in front of the car
  const head = new THREE.SpotLight('#fff3dd', 30, 40, .55, .6, 1.5); head.position.set(0, .7, 2.2); head.target.position.set(0, 0, 14); car.root.add(head, head.target); });

// the route: along Marine Drive, then into the Gateway plaza
const route = new THREE.CatmullRomCurve3([
  ...Array.from({ length: 24 }, (_, i) => P(R_LANE, lerp(TH0 - .1, TH_GATE - .12, i / 23))),
  P(212, TH_GATE - .06), P(207, TH_GATE - .025), P(204.5, TH_GATE + .005)], false, 'catmullrom', .5);
const ROUTE_LEN = route.getLength();

// "ABOUT ME" in big letters on the plaza, between the parked car and the Gateway, facing the arrival camera
const aboutText = (() => { const font = new FontLoader().parse(fontJson);
  const geo = new TextGeometry('ABOUT ME', { font, size: 2.6, depth: .9, curveSegments: 6, bevelEnabled: true, bevelThickness: .12, bevelSize: .08, bevelSegments: 3 });
  geo.computeBoundingBox(); geo.translate(-(geo.boundingBox.max.x + geo.boundingBox.min.x) / 2, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#c8425a', roughness: .35, clearcoat: .6 })); m.castShadow = m.receiveShadow = true;
  const end = route.getPointAt(1), toGate = GATE_POS.clone().sub(end).setY(0).normalize(), perp = new THREE.Vector3(toGate.z, 0, -toGate.x);
  m.position.copy(end).addScaledVector(toGate, 7.5).addScaledVector(perp, 4.6); m.position.y = .02;
  const camEnd = end.clone().addScaledVector(toGate, -13).addScaledVector(perp, 3.2); m.rotation.y = Math.atan2(camEnd.x - m.position.x, camEnd.z - m.position.z);
  scene.add(m); return m; })();


/* ---------------- Siddique (Blender model), standing by the car at the Gateway ---------------- */
const CHAR = { skin: '#a8714f', hair: '#2b211c', hairFade: '#4a352b', brow: '#1d1512', beard: '#221814', beardFade: '#5a3f31', hoodie: '#211f24', hoodieDark: '#18171b',
  logo: '#e9e6df', trousers: '#6b6d58', shoe: '#eeeeea', shoeAccent: '#c9ccc8', sole: '#f7f6f1', soleAccent: '#9aa2a3', collar: '#5d6366', lace: '#d9dad5',
  lip: '#7d4a3d', frame: '#56684a', rivet: '#dfe3e6', silver: '#a9b0b8', cushion: '#2a2a2f', strap: '#6a3d20', eyeWhite: '#efe9e0', iris: '#1a0f0b', glint: '#ffffff' };
const sid = { root: new THREE.Group(), bones: {} }; sid.root.visible = false; scene.add(sid.root);
load(...gltfUrl('./models/siddique')).then(g => { if (!g) return;
  const wh = g.scene.getObjectByName('WindowHead'); if (wh) wh.visible = false;
  g.scene.traverse(o => { if (o.isMesh) { const n = (o.material.name || '').replace(/\.\d+$/, '');
      o.material = n === 'lens' ? new THREE.MeshPhysicalMaterial({ color: '#d8efe6', transparent: true, opacity: .15, roughness: .05 })
        : new THREE.MeshStandardMaterial({ color: CHAR[n] || '#888', roughness: n === 'silver' || n === 'rivet' ? .3 : .8, metalness: n === 'silver' || n === 'rivet' ? .8 : 0 });
      o.castShadow = true; o.frustumCulled = false; }
    if (o.isBone) sid.bones[o.name] = o; });
  sid.root.add(g.scene); });

/* ---------------- scroll → progress ---------------- */
const S = { target: 0, p: 0, started: false };
const SCROLL_LEN = 9000;   // pixels of wheel travel for the chapter
function nudge(px) { if (!S.started) return; S.target = clamp(S.target + px / SCROLL_LEN, 0, 1); }
addEventListener('wheel', e => { e.preventDefault(); nudge(e.deltaY * (e.deltaMode === 1 ? 32 : 1)); }, { passive: false });
let touchY = null;
addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { if (touchY == null) return; const y = e.touches[0].clientY; nudge((touchY - y) * 3.2); touchY = y; }, { passive: true });
addEventListener('touchend', () => { touchY = null; });
addEventListener('keydown', e => { if (['ArrowDown', 'PageDown', ' '].includes(e.key)) nudge(420); if (['ArrowUp', 'PageUp'].includes(e.key)) nudge(-420); });

/* ---------------- sound: sea + engine, generated live ---------------- */
const audio = { on: true };
function initAudio() { try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); audio.ctx = ctx;
  const master = ctx.createGain(); master.gain.value = .7; master.connect(ctx.destination); audio.master = master;
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const sea = ctx.createBufferSource(); sea.buffer = noise; sea.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
  const sg = ctx.createGain(); sg.gain.value = .12; sea.connect(lp); lp.connect(sg); sg.connect(master); sea.start(); audio.sea = sg;
  const lfo = ctx.createOscillator(); lfo.frequency.value = .09; const lg = ctx.createGain(); lg.gain.value = .06; lfo.connect(lg); lg.connect(sg.gain); lfo.start();
  const eg = ctx.createGain(); eg.gain.value = 0; const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 380; ef.connect(eg); eg.connect(master);
  audio.osc = [55, 55.7, 110.3].map((f, i) => { const o = ctx.createOscillator(); o.type = i === 2 ? 'square' : 'sawtooth'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = i === 2 ? .15 : .5; o.connect(g); g.connect(ef); o.start(); return o; });
  audio.eng = eg; audio.ef = ef; } catch (e) { audio.ctx = null; } }
$('btn-sound').addEventListener('click', () => { audio.on = !audio.on; $('btn-sound').textContent = audio.on ? 'Sound on' : 'Sound off';
  $('btn-sound').setAttribute('aria-pressed', audio.on); if (audio.master) audio.master.gain.value = audio.on ? .7 : 0; });

/* ---------------- start ---------------- */
$('start').addEventListener('click', () => { S.started = true; document.body.classList.add('started'); $('intro').classList.add('gone'); initAudio(); });

/* ---------------- the timeline ---------------- */
// car travel along the route, as a function of progress
const carT = p => sm(seg(p, .1, .9)) * .985 + seg(p, .9, .95) * .015;
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function carState(p) { const t = clamp(carT(p), 0, 1); const pos = route.getPointAt(t); const tan = route.getTangentAt(Math.min(t, .999));
  return { pos, yaw: Math.atan2(tan.x, tan.z), fwd: tan.clone().setY(0).normalize(), t }; }
// camera shots: each returns {pos, look}; blended by progress windows
const shots = [
  { from: 0, to: .07, f: () => ({ pos: P(80, -.15, 120), look: P(205, .2, 10) }) },                                                  // aerial over the bay
  { from: .07, to: .12, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -14).add(tmp.set(0, 7, 0)).addScaledVector(side(c), -6), look: c.pos.clone().setY(1.2) }) }, // descend to the car
  { from: .12, to: .3, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -8.5).add(tmp.set(0, 2.6, 0)), look: c.pos.clone().addScaledVector(c.fwd, 6).setY(1.1) }) }, // chase
  { from: .3, to: .46, f: c => ({ pos: c.pos.clone().addScaledVector(side(c), 7.5).addScaledVector(c.fwd, 1).setY(1.1), look: c.pos.clone().setY(.8) }) },              // side, sea side, low
  { from: .46, to: .6, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, 11).addScaledVector(side(c), 2.4).setY(.9), look: c.pos.clone().setY(.9) }) },             // front, low
  { from: .6, to: .78, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -24).addScaledVector(side(c), 22).setY(26), look: c.pos.clone().addScaledVector(c.fwd, 30) }) }, // drone
  { from: .78, to: .9, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -10).add(tmp.set(0, 4, 0)), look: GATE_POS.clone().setY(12) }) },                            // Gateway reveal
  { from: .9, to: 1.01, f: c => finalShot(c) },                                                              // arrival: car, Siddique, letters, Gateway
];
// arrival framing: car and Siddique in the foreground, the Gateway behind them
function finalShot(c) { const toGate = GATE_POS.clone().sub(c.pos).setY(0).normalize(); const perp = new THREE.Vector3(toGate.z, 0, -toGate.x);
  return { pos: c.pos.clone().addScaledVector(toGate, -13).addScaledVector(perp, 3.2).setY(2.6), look: c.pos.clone().addScaledVector(toGate, 9).addScaledVector(perp, -2.5).setY(4.2) }; }
function side(c) { return tmp2.set(c.fwd.z, 0, -c.fwd.x).clone().multiplyScalar(-1); }   // sea side of the car's heading
function cameraAt(p, c) {
  const BL = .035; let pos = new THREE.Vector3(), look = new THREE.Vector3(), wsum = 0;
  for (const s of shots) { const w = sm(seg(p, s.from - BL, s.from + BL)) * (1 - sm(seg(p, s.to - BL, s.to + BL)));
    if (w <= 0) continue; const r = s.f(c); pos.addScaledVector(r.pos, w); look.addScaledVector(r.look, w); wsum += w; }
  if (wsum > 0) { pos.multiplyScalar(1 / wsum); look.multiplyScalar(1 / wsum); }
  return { pos, look };
}

/* ---------------- titles + card ---------------- */
const tName = document.querySelector('.t-name'), tPlace = document.querySelector('.t-place');
function fadeTitle(el, p, a, b) { const k = sm(seg(p, a, a + .02)) * (1 - sm(seg(p, b - .02, b))); el.style.opacity = k; el.style.transform = `translate(-50%, calc(-50% + ${(1 - k) * 20}px))`; }
const card = $('card'); let cardShown = null;
function showCard(on) { if (cardShown === on) return; cardShown = on;
  if (on) { $('card-kicker').textContent = 'About me'; $('card-title').textContent = "Hi, I'm Siddique";
    $('card-body').innerHTML = `<p>I'm an <b>AI Engineer</b> from Mumbai, and I work as a full stack and software engineer too.</p>
      <p>I studied a BSc in Artificial Intelligence &amp; Machine Learning here in Mumbai, then moved to Liverpool for my MSc in Data Science and Artificial Intelligence.</p>
      <p>Keep scrolling to fly with me to Liverpool and see what I've built.</p>`;
    $('card-actions').innerHTML = `<a class="btn primary" href="./play.html?projects=1">View projects</a><span class="btn" aria-disabled="true">Next: Liverpool · coming soon</span>`; }
  card.hidden = !on; }

/* ---------------- loop ---------------- */
let last = performance.now(), prevT = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camInit = false;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  S.p += (S.target - S.p) * (1 - Math.exp(-dt * 3.2));
  const p = S.p, c = carState(p);
  // car
  car.root.position.copy(c.pos); car.root.rotation.y = c.yaw;
  const dist = c.t * ROUTE_LEN, ds = dist - prevT; prevT = dist; car.dist += ds;
  for (const w of car.wheels) w.rotation.x = car.dist / .35;
  const speed = Math.abs(ds) / Math.max(dt, 1e-3);
  car.root.children[0] && (car.root.children[0].position.y = Math.sin(now * .012) * .004 * Math.min(1, speed / 10));
  // Siddique steps out at the Gateway
  const arrive = sm(seg(p, .92, .96)); sid.root.visible = arrive > .01;
  if (sid.root.visible) { const sp = c.pos.clone().addScaledVector(side(c), -1.9).addScaledVector(c.fwd, .6); sid.root.position.copy(sp);
    sid.root.rotation.y = Math.atan2(camera.position.x - sp.x, camera.position.z - sp.z);
    const b = sid.bones; if (b.chest) b.chest.scale.y = 1 + .012 * Math.sin(now * .0017); }
  // camera
  const cam = cameraAt(p, c);
  if (!camInit) { camPos.copy(cam.pos); camLook.copy(cam.look); camInit = true; }
  camPos.lerp(cam.pos, 1 - Math.exp(-dt * 6)); camLook.lerp(cam.look, 1 - Math.exp(-dt * 6));
  camera.position.copy(camPos); camera.lookAt(camLook);
  // sun + shadows follow the action
  sun.target.position.copy(c.pos); sun.position.copy(c.pos).addScaledVector(sunDir, 300); sun.target.updateMatrixWorld();
  water.material.uniforms.time.value += dt * .35;
  // UI
  fadeTitle(tName, p, -.1, .07); fadeTitle(tPlace, p, .085, .16);
  showCard(p > .955);
  $('progress-bar').style.width = (p * 100).toFixed(2) + '%';
  $('scroll-cue').classList.toggle('hide', p > .02);
  $('chapter-label').textContent = p < .9 ? 'Mumbai · Marine Drive' : 'Mumbai · Gateway of India';
  // audio follows the car
  if (audio.ctx && audio.on) { const sp = clamp(speed / 22, 0, 1); audio.eng.gain.value = lerp(audio.eng.gain.value, .05 + .22 * sp, .1);
    audio.osc.forEach((o, i) => o.frequency.value = (i === 2 ? 110 : 55 + i * .7) * (1 + sp * 1.6)); audio.ef.frequency.value = 300 + 900 * sp; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// test hooks
window.__sc = { S, set(p) { S.target = S.p = p; camInit = false; }, start() { $('start').click(); }, get loaded() { return loads.done >= loads.total; } };
