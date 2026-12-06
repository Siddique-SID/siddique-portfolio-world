// Chapters 3–5 — Liverpool.
//  3 (day):   along the waterfront past the Three Graces, up to the University's Victoria Building ("My education")
//  4 (dusk):  Albert Dock, his projects on lit panels along the quay ("My work")
//  5 (night): Pier Head at night, roadmap stops, then the giant SIDDIQUE wordmark
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { clamp, lerp, sm, seg, rand, reseed, V, UP, std, DS, strip, wall, asphaltTexture, pavingTexture, cobbleTexture, letters, traffic, gulls,
  placeLandmark, instanceModel, loadModel, mergeGeometries } from './kit.js';
import { landMaterial } from './materials.js';

export const LIV = V(0, 0, -14000);
const L = (x, y, z) => V(LIV.x + x, LIV.y + y, LIV.z + z);
const line = (x0, z0, x1, z1, n = 40, y = 0) => Array.from({ length: n + 1 }, (_, i) => L(lerp(x0, x1, i / n), y, lerp(z0, z1, i / n)));

export function buildLiverpool(scene, ctx, content) {
  reseed(31);
  const root = new THREE.Group(); scene.add(root);
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; root.add(m); return m; };

  // the Mersey
  const water = new Water(new THREE.PlaneGeometry(9000, 3000), { textureWidth: ctx.mobile ? 512 : 1024, textureHeight: ctx.mobile ? 512 : 1024,
    waterNormals: ctx.waterNormals, sunDirection: V(.3, .5, -.8).normalize(), sunColor: '#fff4e0', waterColor: '#3b5560', distortionScale: 3, fog: true });
  water.rotation.x = -Math.PI / 2; water.position.copy(L(0, -1.6, -1500)); water.material.uniforms.size.value = 1.6; root.add(water);
  // the Wirral shore across the river
  add(new THREE.BoxGeometry(9000, 6, 400).translate(LIV.x, LIV.y - 2, LIV.z - 1450), std('#7f8a6a'));
  { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const N = 90, im = new THREE.InstancedMesh(g, std('#b7aca3'), N), M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { M.compose(L(-2000 + rand() * 4500, 1, -1350 + rand() * 200), new THREE.Quaternion(), V(10 + rand() * 30, 6 + rand() * 22, 10 + rand() * 20)); im.setMatrixAt(i, M); } root.add(im); }

  // land, river wall, promenade (Pier Head), waterfront road, boulevard up to the University
  add(new THREE.BoxGeometry(2600, 2, 1600).translate(LIV.x + 200, LIV.y - 1, LIV.z + 800), std('#a39b8d'));
  add(strip(line(-700, 6, 900, 6), 12, .02, 3), std('#ffffff', { map: pavingTexture('#c8c2b8', 'rgba(70,70,75,.3)'), ...DS }));
  add(wall(line(-700, 0, 900, 0), -3, .02), std('#8e8a84', DS));
  add(strip(line(-700, .4, 900, .4), .6, .9), std('#3a3c40', DS));
  add(strip(line(-700, 21, 900, 21), 14, .03, 8), std('#ffffff', { map: asphaltTexture(), roughness: .8, ...DS }));
  add(strip(line(420, 21, 420, 560), 14, .035, 8), std('#ffffff', { map: asphaltTexture(), roughness: .8, ...DS }));
  add(strip(line(-700, 33, 900, 33), 10, .1, 3), std('#ffffff', { map: pavingTexture('#cfc8bd', 'rgba(70,70,75,.3)'), ...DS }));
  // Pier Head plaza in front of the Three Graces
  add(new THREE.PlaneGeometry(260, 60).rotateX(-Math.PI / 2).translate(LIV.x - 70, LIV.y + .05, LIV.z + 68), std('#ffffff', { map: pavingTexture('#d2ccc2', 'rgba(70,70,75,.25)', [10, 3]) }));

  // the Three Graces (north → south): Royal Liver Building, Cunard Building, Port of Liverpool Building
  placeLandmark(root, './models/land/liver', L(-170, 0, 118), Math.PI);
  placeLandmark(root, './models/land/cunard', L(-85, 0, 112), 0);
  placeLandmark(root, './models/land/port', L(0, 0, 115), 0);
  // the University's Victoria Building at the top of the boulevard (front faces the arriving car)
  const VIC = L(420, 0, 610); placeLandmark(root, './models/land/victoria', VIC, Math.PI);
  add(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2).translate(VIC.x, VIC.y + .06, VIC.z - 40), std('#ffffff', { map: pavingTexture('#cbc3b8', 'rgba(70,70,75,.25)', [6, 3]) }));

  // Albert Dock: red-brick warehouses with colonnades around a basin
  const BX0 = 130, BX1 = 310, BZ0 = 70, BZ1 = 200;
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(BX1 - BX0, BZ1 - BZ0), new THREE.MeshStandardMaterial({ color: '#1d3a45', metalness: .55, roughness: .06, envMapIntensity: 1.6 }));
  basin.rotation.x = -Math.PI / 2; basin.position.copy(L((BX0 + BX1) / 2, -1.2, (BZ0 + BZ1) / 2)); root.add(basin);
  { const sh = new THREE.Shape([new THREE.Vector2(BX0 - 30, BZ0 - 30), new THREE.Vector2(BX1 + 30, BZ0 - 30), new THREE.Vector2(BX1 + 30, BZ1 + 30), new THREE.Vector2(BX0 - 30, BZ1 + 30)]);
    sh.holes.push(new THREE.Path([new THREE.Vector2(BX0, BZ0), new THREE.Vector2(BX0, BZ1), new THREE.Vector2(BX1, BZ1), new THREE.Vector2(BX1, BZ0)]));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 12, uv.getY(i) / 12);
    const quay = new THREE.Mesh(g, std('#ffffff', { map: cobbleTexture([1, 1]), side: THREE.DoubleSide })); quay.position.copy(L(0, .04, 0)); quay.receiveShadow = true; root.add(quay);
    add(wall([L(BX0, 0, BZ0), L(BX1, 0, BZ0), L(BX1, 0, BZ1), L(BX0, 0, BZ1), L(BX0, 0, BZ0)], -1.4, .04), std('#7d6f64', DS)); }
  const docks = [];
  for (let i = 0; i < 4; i++) { docks.push({ pos: L(BX0 + 22.5 + i * 45, 0, BZ0 - 22), yaw: 0 }); docks.push({ pos: L(BX0 + 22.5 + i * 45, 0, BZ1 + 22), yaw: Math.PI }); }
  for (let i = 0; i < 3; i++) { docks.push({ pos: L(BX0 - 22, 0, BZ0 + 21.7 + i * 43.3), yaw: Math.PI / 2, s: .96 }); docks.push({ pos: L(BX1 + 22, 0, BZ0 + 21.7 + i * 43.3), yaw: -Math.PI / 2, s: .96 }); }
  instanceModel(root, './models/land/dock', docks, landMaterial, '__none__');

  // the rest of the city: brick + stone blocks (reusing the deco variants, tinted), and some glass towers
  const DECO = ['deco_a', 'deco_b', 'deco_c', 'deco_d', 'deco_e', 'deco_f', 'deco_g'], W = [16, 20, 14, 22, 18, 26, 24];
  const TINTS = ['#a65a45', '#9b4b3a', '#c9b9a2', '#d8cdbd', '#8f4a3c', '#b88f72', '#c4bdb3'];
  const plots = DECO.map(() => []);
  const free = (x, z) => !(x > BX0 - 50 && x < BX1 + 50 && z < BZ1 + 50) && !(Math.abs(x - 420) < 26) && !(x > 340 && x < 500 && z > 540) && !(x > -240 && x < 40 && z < 150);
  for (let z = 60; z < 900; z += 46 + rand() * 14) for (let x = -640; x < 880; ) { const i = (rand() * DECO.length) | 0, w = W[i] * (1 + rand() * .1);
    const cx = x + w / 2; if (z > 45 && free(cx, z)) plots[i].push({ pos: L(cx, 0, z + 8), yaw: Math.PI, s: w / W[i], col: TINTS[(rand() * TINTS.length) | 0] }); x += w + 8 + rand() * 14; }
  DECO.forEach((n, i) => instanceModel(root, './models/world/' + n, plots[i]));
  { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const N = 14, im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#5d7584', metalness: .8, roughness: .12 }), N), M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { M.compose(L(-560 + rand() * 300, 0, 180 + rand() * 260), new THREE.Quaternion(), V(22 + rand() * 14, 50 + rand() * 70, 22 + rand() * 14)); im.setMatrixAt(i, M); }
    im.castShadow = true; root.add(im); }
  // lamps along the river (lit at dusk / night)
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffc479', emissiveIntensity: .2 });
  { const pole = new THREE.CylinderGeometry(.1, .14, 6, 8); pole.translate(0, 3, 0); const N = 60, im = new THREE.InstancedMesh(pole, std('#1d2230', { metalness: .6, roughness: .4 }), N);
    const b = new THREE.InstancedMesh(new THREE.SphereGeometry(.32, 10, 8), bulbMat, N), M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { const x = -680 + i * 26; M.makeTranslation(LIV.x + x, LIV.y, LIV.z + 11); im.setMatrixAt(i, M); M.makeTranslation(LIV.x + x, LIV.y + 6.2, LIV.z + 11); b.setMatrixAt(i, M); }
    im.castShadow = true; root.add(im, b); }
  // trees along the boulevard
  { const tr = new THREE.CylinderGeometry(.2, .3, 4, 6); tr.translate(0, 2, 0); const cr = new THREE.IcosahedronGeometry(2.6, 1); cr.translate(0, 5.6, 0);
    const N = 36, ti = new THREE.InstancedMesh(tr, std('#5b4636'), N), ci = new THREE.InstancedMesh(cr, std('#56743f', { flatShading: true }), N), M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { const side = i % 2 ? 1 : -1, z = 60 + (i >> 1) * 26; M.makeTranslation(LIV.x + 420 + side * 11, LIV.y, LIV.z + z); ti.setMatrixAt(i, M); ci.setMatrixAt(i, M); }
    ti.castShadow = ci.castShadow = true; root.add(ti, ci); }
  // a ferry on the river, gulls over the Pier Head, traffic incl. black cabs and a double-decker
  const ferry = new THREE.Group(); { const hull = new THREE.Mesh(new THREE.BoxGeometry(34, 4, 9), std('#1d2a38')); hull.position.y = 1; const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 4, 8), std('#e9e5dc')); deck.position.y = 5;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 4, 10), std('#c33a2f')); stack.position.set(-4, 9, 0); ferry.add(hull, deck, stack); ferry.traverse(o => o.castShadow = true); root.add(ferry); }
  const runGulls = gulls(root, L(-120, 0, 30), 18, 90, 24);
  const road = new THREE.CatmullRomCurve3(line(-700, 21, 900, 21, 30));
  const runTraffic = traffic(root, road, [['cab', '#141414'], ['bus', '#b5262b'], ['sedan', '#5d6b78'], ['cab', '#141414'], ['sedan', '#e8e4dc'], ['cab', '#141414'], ['sedan', '#284a3a']]
    .map(([kind, color], i) => ({ kind, color, t0: i / 7, speed: kind === 'bus' ? 6 : 9, reverse: i % 2 === 0, lane: i % 2 === 0 ? 3.5 : -3.5 })));

  // big letters
  const edu = letters('MY EDUCATION', { size: 2.6 }); edu.position.copy(L(404, 0, 568)); edu.rotation.y = Math.atan2(398 - 404, 520 - 568); root.add(edu);
  const work = letters('MY WORK', { size: 4.2, color: '#d9563f' }); work.position.copy(L(BX0 - 6.5, 0, 135)); work.rotation.y = Math.PI / 2; root.add(work);
  const word = new THREE.Group(); root.add(word);
  { const s = letters('SIDDIQUE', { size: 13, depth: 4, color: '#f2e6d4', emissive: '#ffb45c' }); s.material.emissiveIntensity = 0; s.position.copy(L(-85, 0, 46)); s.rotation.y = Math.PI; word.add(s); word.userData.mat = s.material; }

  // project panels on the north quay of the dock, roadmap totems on the promenade
  const panelMats = [];
  function cardTexture(kicker, title, status, body, accent = '#7d0a19') {
    const c = document.createElement('canvas'); c.width = 768; c.height = 1024; const g = c.getContext('2d');
    g.fillStyle = '#fbf4ec'; g.fillRect(0, 0, 768, 1024); g.fillStyle = accent; g.fillRect(0, 0, 768, 16);
    g.fillStyle = '#7b6f6a'; g.font = '600 28px "DM Sans", sans-serif'; g.fillText(kicker.toUpperCase(), 56, 96);
    g.fillStyle = '#23131c'; g.font = '800 84px "Big Shoulders Display", Impact, sans-serif';
    wrap(g, title.toUpperCase(), 56, 200, 660, 84);
    g.font = '600 28px "DM Sans", sans-serif'; const w = g.measureText(status).width + 40; g.fillStyle = accent; roundRect(g, 56, 430, w, 50, 25); g.fill();
    g.fillStyle = '#fff'; g.fillText(status, 76, 465);
    g.fillStyle = '#3b2b33'; g.font = '400 34px "DM Sans", sans-serif'; wrap(g, body, 56, 560, 660, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function wrap(g, text, x, y, maxW, lh) { const words = text.split(' '); let line = ''; for (const w of words) { const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = test; } g.fillText(line, x, y); }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function panel(pos, yaw, tex, w = 4.2, h = 5.6) {
    const grp = new THREE.Group(); grp.position.copy(pos); grp.rotation.y = yaw;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(w + .5, .25, .6), std('#2c2f35', { metalness: .6 })); legs.position.y = .12;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + .3, h + .3, .25), std('#2c2f35', { metalness: .6, roughness: .4 })); frame.position.y = .3 + h / 2 + .4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .15, roughness: .7 }); panelMats.push(mat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); face.position.set(0, .3 + h / 2 + .4, .14);
    const lamp = new THREE.PointLight('#ffd9a8', 0, 9, 1.6); lamp.position.set(0, h + 1.6, 2.2);
    [legs, frame, face].forEach(m => { m.castShadow = true; grp.add(m); }); grp.add(lamp); root.add(grp); grp.userData.lamp = lamp; return grp;
  }
  // five projects along the dock's north quay (facing the basin, i.e. +z), visited in order by the camera
  const quayZ = BZ0 - 8.5, projects = content.projects.filter(p => p.id !== 'planned');
  const panels = projects.map((p, i) => { const x = BX0 + 22 + i * 34; return { p, g: panel(L(x, 0, quayZ), 0, cardTexture(p.place === 'Riverlight Docks' ? 'Liverpool' : p.place, p.title, p.status, p.summary)), x }; });
  // roadmap totems on the promenade (night)
  const road_ = content.roadmap;
  const totems = road_.map((r, i) => { const x = -330 + i * 52; return { r, g: panel(L(x, 0, 3.5), 0, cardTexture(r.kicker, r.title, r.status, r.body, r.status === 'Planned' ? '#5a4c8c' : '#7d0a19'), 3.6, 4.8), x }; });

  /* ---------------- timelines ---------------- */
  // chapter 3: car route along the waterfront, then up the boulevard to the University
  const route = new THREE.CatmullRomCurve3([L(-330, 0, 17.5), L(-200, 0, 17.5), L(0, 0, 17.5), L(300, 0, 17.5), L(395, 0, 18), L(416, 0, 34), L(417.5, 0, 120),
    L(417.5, 0, 400), L(417.5, 0, 540)], false, 'catmullrom', .4);
  const carT = q => sm(seg(q, .1, .9)) * .99 + seg(q, .9, .95) * .01;
  const carState = q => { const t = clamp(carT(q), 0, 1), pos = route.getPointAt(t), tan = route.getTangentAt(Math.min(t, .999));
    return { pos, yaw: Math.atan2(tan.x, tan.z), fwd: tan.clone().setY(0).normalize(), t, len: route.getLength() }; };
  const river = V(0, 0, -1), city = V(0, 0, 1);
  const s3 = [
    { from: -1, to: .08, f: () => ({ pos: L(-420, 70, -420), look: L(-90, 30, 100) }) },
    { from: .08, to: .14, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -16).addScaledVector(river, 8).setY(8), look: c.pos.clone().setY(1.2) }) },
    { from: .14, to: .3, f: c => ({ pos: c.pos.clone().addScaledVector(river, 14.5).addScaledVector(c.fwd, -3).setY(1.7), look: c.pos.clone().addScaledVector(city, 40).setY(18) }) },   // Liver Building behind the car
    { from: .3, to: .44, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -9).setY(2.7), look: c.pos.clone().addScaledVector(c.fwd, 7).setY(1.2) }) },
    { from: .44, to: .58, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, 13).addScaledVector(river, 3).setY(1.0), look: c.pos.clone().setY(1) }) },
    { from: .58, to: .76, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -28).add(V(18, 20, 0)), look: c.pos.clone().addScaledVector(c.fwd, 25).setY(4) }) },
    { from: .76, to: .9, f: c => ({ pos: c.pos.clone().addScaledVector(c.fwd, -11).setY(3.5), look: VIC.clone().setY(24) }) },
    { from: .9, to: 2, f: () => ({ pos: L(398, 2.8, 520), look: L(424, 9, 600) }) },
  ];
  const ch3 = { id: 'liverpool', root, water, preset: 'day',
    titles: [{ el: 'liverpool', a: .02, b: .12 }],
    label: q => q < .6 ? 'Liverpool · Pier Head' : 'Liverpool · University', card: q => q > .955 ? 'education' : null,
    car: carState, shots: s3,
    sid: q => q < .92 ? null : { pos: carState(q).pos.clone().add(V(-2.1, 0, 1.2)) },
    update(q, time) { common(time); word.visible = false; },
  };
  // chapter 4: Albert Dock at dusk, the camera walks the quay past each project panel
  const parked = { pos: L(250, 0, 40), yaw: Math.PI / 2, fwd: V(1, 0, 0), t: 0, len: 1 };
  const nP = panels.length, k4 = q => clamp((q - .16) / .8 * nP, 0, nP - .001);
  const s4 = [
    { from: -1, to: .1, f: () => ({ pos: L(260, 42, 250), look: L(BX0, 4, 125) }) },
    { from: .1, to: .16, f: () => ({ pos: L(BX0 + 10, 4, quayZ + 30), look: L(BX0 + 40, 4, quayZ) }) },
    { from: .16, to: 2, f: q => { const k = k4(q), i = Math.floor(k), fr = k - i, x = panels[i].x, nx = panels[Math.min(nP - 1, i + 1)].x;
        const hold = sm(seg(fr, .0, .55)), move = sm(seg(fr, .62, 1)); const cx = lerp(x, nx, move);
        return { pos: L(cx - 1.2, 3.4, quayZ + 9.5 - hold * 1.2), look: L(cx + .6, 3.6, quayZ) }; } },
  ];
  const ch4 = { id: 'work', root, water, preset: 'dusk',
    titles: [{ el: 'work', a: .02, b: .12 }],
    label: q => q < .16 ? 'Liverpool · Albert Dock' : 'My work · ' + panels[Math.floor(k4(q))].p.title,
    card: q => q < .16 ? null : 'project:' + panels[Math.floor(k4(q))].p.id,
    car: () => parked, shots: s4, shotArg: q => q,
    sid: q => q < .12 ? null : { pos: L(panels[Math.floor(k4(q))].x - 3, 0, quayZ + 3.5) },
    update(q, time) { common(time); word.visible = false; panels.forEach(pn => { pn.g.userData.lamp.intensity = 14 * ctx.lampLevel; }); },
  };
  // chapter 5: night at the Pier Head, roadmap totems, then the SIDDIQUE wordmark
  const nT = totems.length, k5 = q => clamp((q - .08) / .6 * nT, 0, nT - .001);
  const s5 = [
    { from: -1, to: .08, f: () => ({ pos: L(-330, 18, -70), look: L(-200, 6, 3) }) },
    { from: .08, to: .7, f: q => { const k = k5(q), i = Math.floor(k), fr = k - i, x = totems[i].x, nx = totems[Math.min(nT - 1, i + 1)].x;
        const cx = lerp(x, nx, sm(seg(fr, .6, 1))); return { pos: L(cx + 1, 2.9, 12.5), look: L(cx - .4, 3.2, 3.5) }; } },
    { from: .7, to: 2, f: q => { const u = sm(seg(q, .7, 1)); return { pos: L(-85 + Math.sin(u * 1.2) * 30, lerp(6, 34, u), lerp(-30, -150, u)), look: L(-48, lerp(8, 30, u), 70) }; } },
  ];
  const ch5 = { id: 'night', root, water, preset: 'night',
    titles: [{ el: 'roadmap', a: .01, b: .08 }],
    label: q => q < .7 ? 'Roadmap · ' + totems[Math.floor(k5(q))].r.title : 'Siddique Sayed',
    card: q => q < .08 ? null : q < .7 ? 'road:' + Math.floor(k5(q)) : (q > .86 ? 'end' : null),
    car: () => ({ pos: L(-60, 0, 26.5), yaw: -Math.PI / 2, fwd: V(-1, 0, 0), t: 0, len: 1 }), shots: s5, shotArg: q => q,
    sid: q => q < .7 ? null : { pos: L(-56, 0, 29) },
    update(q, time) { common(time); word.visible = true; totems.forEach(t => t.g.userData.lamp.intensity = 4); word.userData.mat.emissiveIntensity = sm(seg(q, .7, .9)) * 1.6; },
  };
  function common(time) { runGulls(time); runTraffic(time); ferry.position.copy(L(-1200 + ((time * 6) % 2400), -1.2, -380)); bulbMat.emissiveIntensity = ctx.lampLevel * 2.6 + .15;
    panelMats.forEach(m => m.emissiveIntensity = .05 + ctx.lampLevel * .22); }
  return { ch3, ch4, ch5, panels, totems };
}
