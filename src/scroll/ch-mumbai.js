// Chapter 1 — Mumbai. Marine Drive at golden hour → the Gateway of India ("About me").
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { clamp, lerp, sm, seg, rand, reseed, V, UP, std, DS, strip, wall, asphaltTexture, pavingTexture, letters, traffic,
  placeLandmark, instanceModel, mergeGeometries } from './kit.js';
import { landMaterial } from './materials.js';

const P = (r, th, y = 0) => V(r * Math.cos(th), y, r * Math.sin(th));
const R_EDGE = 200, R_ROAD0 = 210, R_ROAD1 = 226, R_LANE = 214, TH0 = -1.0, TH_GATE = 1.08;
const arc = (r, t0, t1, n = 200, y = 0) => Array.from({ length: n + 1 }, (_, i) => P(r, lerp(t0, t1, i / n), y));

export function buildMumbai(scene, ctx) {
  reseed(11);
  const root = new THREE.Group(); scene.add(root);
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; root.add(m); return m; };
  const T0 = TH0 - .25, T1 = TH_GATE + .2;

  // ground: textured paving, asphalt road with lanes, footpath, city ground
  const pave = pavingTexture('#dcc8b1', 'rgba(110,85,65,.3)');
  add(strip(arc(205, T0, TH_GATE - .02), 10, .02, 3), std('#ffffff', { map: pave, ...DS }));
  add(strip(arc(218, T0, T1), 16, 0, 8), std('#ffffff', { map: asphaltTexture(), roughness: .8, ...DS }));
  add(strip(arc(229.5, T0, T1), 7, .14, 3), std('#ffffff', { map: pavingTexture('#cdbba6', 'rgba(90,70,55,.3)'), ...DS }));
  add(strip(arc(560, TH0 - .4, TH_GATE + .5, 120), 660, .12, 40), std('#b9a58f', DS));
  for (const r of [R_ROAD0, R_ROAD1]) add(wall(arc(r, T0, T1), 0, .14), std('#e7dccd', DS));
  { const g = new THREE.BoxGeometry(.16, .02, 3.2), n = 260, im = new THREE.InstancedMesh(g, std('#f4efe6'), n * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let k = 0;
    for (const r of [218, 222]) for (let i = 0; i < n; i++) { const t = lerp(T0, T1 - .02, i / n); q.setFromAxisAngle(UP, -t); M.compose(P(r, t, .02), q, V(1, 1, 1)); im.setMatrixAt(k++, M); }
    root.add(im); }
  // sea wall + the parapet people sit on
  add(wall(arc(R_EDGE, T0, TH_GATE - .02), -3, .02), std('#bba68e', DS));
  add(strip(arc(R_EDGE + .25, T0, TH_GATE - .02), .9, .62), std('#e9dccb', DS));
  for (const r of [R_EDGE - .2, R_EDGE + .7]) add(wall(arc(r, T0, TH_GATE - .02), 0, .62), std('#ded0bd', DS));

  // tetrapods (breakwater)
  { const legs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(d => { const v = V(...d).normalize(); const c = new THREE.CylinderGeometry(.24, .5, 1.5, 8);
      c.translate(0, .75, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v)); return c; });
    const geo = mergeGeometries(legs); geo.computeVertexNormals();
    const N = 900, im = new THREE.InstancedMesh(geo, std('#a79c90'), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < N; i++) { const t = lerp(T0, TH_GATE - .14, rand()), r = R_EDGE - 1.2 - rand() * 6;
      q.setFromEuler(e.set(rand() * 6, rand() * 6, rand() * 6)); M.compose(P(r, t, -1.6 + rand() * 1.1), q, V(1, 1, 1).multiplyScalar(.9 + rand() * .4)); im.setMatrixAt(i, M); }
    im.castShadow = im.receiveShadow = true; root.add(im); }

  // the sea
  const water = new Water(new THREE.CircleGeometry(4000, 64), { textureWidth: ctx.mobile ? 512 : 1024, textureHeight: ctx.mobile ? 512 : 1024,
    waterNormals: ctx.waterNormals, sunDirection: V(-1, .1, 0), sunColor: '#ffd3a1', waterColor: '#24495c', distortionScale: 2.2, fog: true });
  water.rotation.x = -Math.PI / 2; water.position.y = -1.3; water.material.uniforms.size.value = 1.4; root.add(water);

  // Art Deco frontage (pastel), several rows deep, and the far skyline across the bay
  const DECO = [{ n: 'deco_a', w: 16 }, { n: 'deco_b', w: 20 }, { n: 'deco_c', w: 14 }, { n: 'deco_d', w: 22 }, { n: 'deco_e', w: 18 }, { n: 'deco_f', w: 26 }, { n: 'deco_g', w: 24 }];
  const PASTELS = ['#f1d9c3', '#e9c4b8', '#cfdccf', '#f0dcaa', '#ddd0e6', '#f5e8d6', '#e8cfa6', '#d7e3ea'];
  const plots = DECO.map(() => []);
  for (const [r0, tall] of [[238, false], [262, true], [292, true], [322, true], [352, false]]) {
    let t = TH0 - .2; while (t < TH_GATE + .4) { const vi = (rand() * DECO.length) | 0, v = DECO[vi];
      if (tall && v.w < 22) continue; const w = v.w * (1 + rand() * .1), r = r0 + (tall ? rand() * 8 : 0), tc = t + w / 2 / r;
      plots[vi].push({ pos: P(r + 8, tc), yaw: Math.atan2(-Math.cos(tc), -Math.sin(tc)), s: w / v.w, col: PASTELS[(rand() * PASTELS.length) | 0] });
      t += (w + 2 + rand() * 4) / r; } }
  DECO.forEach((v, i) => instanceModel(root, './models/world/' + v.n, plots[i]));
  { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const N = 70, im = new THREE.InstancedMesh(g, std('#c9a7a3', { roughness: .5, metalness: .25 }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) { const t = lerp(-2.25, -1.35, rand()), r = 260 + rand() * 260; q.setFromAxisAngle(UP, rand() * 3);
      M.compose(P(r, t), q, V(14 + rand() * 18, 30 + rand() * 120, 14 + rand() * 18)); im.setMatrixAt(i, M); }
    root.add(im); add(strip(arc(380, -2.4, -1.2, 40), 360, .1, 30), std('#b49a8a', DS)); }

  // the Queen's Necklace: lamps (glow at dusk/night) + palms
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffb45c', emissiveIntensity: 1.2 });
  { const pole = new THREE.CylinderGeometry(.09, .14, 7.5, 8); pole.translate(0, 3.75, 0);
    const armG = new THREE.TorusGeometry(.9, .06, 6, 16, Math.PI * .65); armG.rotateZ(Math.PI * .1); armG.translate(-.9, 7.2, 0);
    const geo = mergeGeometries([pole, armG]), N = 70;
    const im = new THREE.InstancedMesh(geo, std('#2b2730', { roughness: .5, metalness: .6 }), N), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.18, 12, 8), bulbMat, N);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) { const t = lerp(TH0 - .2, TH_GATE - .1, i / (N - 1)); q.setFromAxisAngle(UP, -t + Math.PI);
      M.compose(P(R_ROAD0 - 1.2, t), q, V(1, 1, 1)); im.setMatrixAt(i, M); M.compose(P(R_ROAD0 - 2.75, t, 7.55), q, V(1, 1, 1)); bulbs.setMatrixAt(i, M); }
    im.castShadow = true; root.add(im, bulbs); }
  { const parts = []; for (let i = 0; i < 7; i++) { const c = new THREE.CylinderGeometry(.22 - i * .015, .25 - i * .015, 1.35, 8); c.translate(Math.pow(i / 7, 2) * .9, .67 + i * 1.3, 0); parts.push(c); }
    const trunk = mergeGeometries(parts);
    const fr = []; for (let k = 0; k < 11; k++) { const f = new THREE.ConeGeometry(.5, 4.4, 4, 1); f.scale(1, 1, .16); f.translate(0, 2.2, 0); f.rotateZ(-1.0 - rand() * .55);
      f.rotateY(k / 11 * Math.PI * 2); f.translate(.9, 9.2, 0); fr.push(f); }
    const N = 60, ti = new THREE.InstancedMesh(trunk, std('#7a5a44'), N), fi = new THREE.InstancedMesh(mergeGeometries(fr), std('#4e7a3f', { side: THREE.DoubleSide, roughness: .8 }), N);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) { const t = lerp(TH0 - .18, TH_GATE - .12, (i + .5) / N); q.setFromAxisAngle(UP, rand() * 6); const s = .85 + rand() * .35;
      M.compose(P(R_ROAD1 + 3.5, t), q, V(s, s, s)); ti.setMatrixAt(i, M); fi.setMatrixAt(i, M); }
    ti.castShadow = fi.castShadow = true; root.add(ti, fi); }

  // Gateway of India on its plaza + "ABOUT ME"
  const GATE_POS = P(178, TH_GATE), GATE_YAW = Math.atan2(Math.cos(TH_GATE), Math.sin(TH_GATE));
  { const plaza = new THREE.Mesh(new THREE.BoxGeometry(70, 1.4, 64), std('#ffffff', { map: pavingTexture('#d8c6af', 'rgba(100,80,60,.3)', [8, 8]) }));
    plaza.position.copy(P(190, TH_GATE, -.68)); plaza.rotation.y = GATE_YAW; plaza.receiveShadow = true; root.add(plaza); }
  placeLandmark(root, './models/land/gateway', GATE_POS, GATE_YAW);

  // route along the drive and into the plaza
  const route = new THREE.CatmullRomCurve3([...Array.from({ length: 24 }, (_, i) => P(R_LANE, lerp(TH0 - .1, TH_GATE - .12, i / 23))),
    P(212, TH_GATE - .06), P(207, TH_GATE - .025), P(204.5, TH_GATE + .005)], false, 'catmullrom', .5);
  const end = route.getPointAt(1), toGate = GATE_POS.clone().sub(end).setY(0).normalize(), perp = V(toGate.z, 0, -toGate.x);
  const camEnd = end.clone().addScaledVector(toGate, -13).addScaledVector(perp, 3.2);
  const about = letters('ABOUT ME'); about.position.copy(end).addScaledVector(toGate, 7.5).addScaledVector(perp, 4.6); about.position.y = .02;
  about.rotation.y = Math.atan2(camEnd.x - about.position.x, camEnd.z - about.position.z); root.add(about);

  // traffic on the far carriageway (oncoming) and behind us: Mumbai's black-and-yellow taxis among other cars
  const lane = new THREE.CatmullRomCurve3(arc(223.5, TH0 - .2, TH_GATE - .1, 60));
  const cols = ['#f2c230', '#f2c230', '#f2c230', '#d9d6cf', '#2f4b6e', '#9aa0a6', '#6d1f2b', '#f2c230', '#e9e4da', '#1f3a2e'];
  const runTraffic = traffic(root, lane, cols.map((c, i) => ({ kind: c === '#f2c230' ? 'taxi' : 'sedan', color: c === '#f2c230' ? '#191919' : c, roof: c === '#f2c230' ? '#f2c230' : null,
    t0: i / cols.length, speed: 9 + rand() * 4, reverse: true, lane: 0 })));
  const lane2 = new THREE.CatmullRomCurve3(arc(R_LANE + .3, TH0 - .2, TH_GATE - .14, 60));
  const runTraffic2 = traffic(root, lane2, [0, 1, 2, 3].map(i => ({ kind: i === 2 ? 'bus' : (i % 2 ? 'taxi' : 'sedan'), color: i % 2 ? '#191919' : ['#c7c2b8', '#3a6075'][i / 2 | 0], roof: i % 2 ? '#f2c230' : null,
    t0: .12 + i * .23, speed: 4, lane: 3.6 })));

  /* ---------------- timeline (q: 0..1 inside the chapter) ---------------- */
  const carT = q => sm(seg(q, .1, .9)) * .985 + seg(q, .9, .95) * .015;
  function carState(q) { const t = clamp(carT(q), 0, 1); const pos = route.getPointAt(t), tan = route.getTangentAt(Math.min(t, .999));
    return { pos, yaw: Math.atan2(tan.x, tan.z), fwd: tan.clone().setY(0).normalize(), t, len: route.getLength() }; }
  const seaSide = c => V(-Math.cos(Math.atan2(c.pos.z, c.pos.x)), 0, -Math.sin(Math.atan2(c.pos.z, c.pos.x)));
  const shots = [
    { from: -1, to: .07, f: () => ({ pos: P(80, -.15, 120), look: P(205, .2, 10) }) },
    { from: .07, to: .12, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -14).addScaledVector(seaSide(c), 6).setY(7), look: c.pos.clone().setY(1.2) }) },
    { from: .12, to: .3, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -8.5).setY(2.6), look: c.pos.clone().addScaledVector(c.fwd, 6).setY(1.1) }) },
    { from: .3, to: .46, f: c => ({ pos: c.pos.clone().addScaledVector(seaSide(c), 7.5).addScaledVector(c.fwd, 1).setY(1.1), look: c.pos.clone().setY(.8) }) },
    { from: .46, to: .6, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, 11).addScaledVector(seaSide(c), 2.4).setY(.9), look: c.pos.clone().setY(.9) }) },
    { from: .6, to: .78, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -24).addScaledVector(seaSide(c), 22).setY(26), look: c.pos.clone().addScaledVector(c.fwd, 30) }) },
    { from: .78, to: .9, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -10).setY(4), look: GATE_POS.clone().setY(12) }) },
    { from: .9, to: 2, f: c => { const tg = GATE_POS.clone().sub(c.pos).setY(0).normalize(), pp = V(tg.z, 0, -tg.x);
        const nar = clamp(1.6 - innerWidth / innerHeight, 0, 1); // portrait screens pull back so the whole word fits
        return { pos: c.pos.clone().addScaledVector(tg, -16 - nar * 14).addScaledVector(pp, 2.6 + nar * 2).setY(3 + nar * 3), look: c.pos.clone().addScaledVector(tg, 9).addScaledVector(pp, .4 + nar * 3.4).setY(4.4) }; } },
  ];

  return {
    id: 'mumbai', root, water, preset: 'gold',
    titles: [{ el: 'name', a: -.1, b: .07 }, { el: 'mumbai', a: .085, b: .16 }],
    label: q => q < .9 ? 'Mumbai · Marine Drive' : 'Mumbai · Gateway of India',
    card: q => q > .955 ? 'about' : null,
    car: carState,
    shots,
    sid: q => { if (q < .92) return null; const c = carState(q); return { pos: c.pos.clone().addScaledVector(seaSide(c), -1.9).addScaledVector(c.fwd, .6) }; },
    update(q, time) { runTraffic(time); runTraffic2(time); bulbMat.emissiveIntensity = ctx.lampLevel * 2.2 + .3; },
  };
}
