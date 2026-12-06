// Chapter 2 — the flight. Mumbai runway at sunset → take-off → above the clouds → seat 23A.
import * as THREE from 'three';
import { seg, rand, reseed, V, UP, std, asphaltTexture, loadModel, mergeGeometries } from './kit.js';
import { landMaterial } from './materials.js';

export const AIR = V(0, 0, 9000);          // the airport
export const SKY = V(0, 1400, 26000);      // where the cruise happens

export function buildFlight(scene, ctx) {
  reseed(23);
  const root = new THREE.Group(); scene.add(root);
  // airfield: grass, runway with markings and edge lights, taxiway, terminal
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), std('#9c9466')); ground.rotation.x = -Math.PI / 2; ground.position.copy(AIR).setY(-.05); ground.receiveShadow = true; root.add(ground);
  const RW = 3200;
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(RW, 46), std('#ffffff', { map: asphaltTexture([6, 80]), roughness: .8 })); rw.rotation.x = -Math.PI / 2; rw.position.copy(AIR).setY(.02); rw.receiveShadow = true; root.add(rw);
  { const g = new THREE.PlaneGeometry(30, 1); g.rotateX(-Math.PI / 2); const n = 70, im = new THREE.InstancedMesh(g, std('#f2f0ea'), n), M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { M.makeTranslation(AIR.x - RW / 2 + 60 + i * (RW - 120) / n, .05, AIR.z); im.setMatrixAt(i, M); } root.add(im);
    const th = new THREE.PlaneGeometry(2, 30); th.rotateX(-Math.PI / 2); const ti = new THREE.InstancedMesh(th, std('#f2f0ea'), 24);
    for (let i = 0; i < 24; i++) { const e = i < 12 ? -1 : 1; M.makeTranslation(AIR.x + e * (RW / 2 - 25), .05, AIR.z - 19 + (i % 12) * 3.4); ti.setMatrixAt(i, M); } root.add(ti); }
  const lightMat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: 2 });
  { const n = 120, im = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 8, 6), lightMat, n * 2), M = new THREE.Matrix4(); let k = 0;
    for (const z of [-24, 24]) for (let i = 0; i < n; i++) { M.makeTranslation(AIR.x - RW / 2 + i * RW / (n - 1), .3, AIR.z + z); im.setMatrixAt(k++, M); } root.add(im); }
  const taxiway = new THREE.Mesh(new THREE.PlaneGeometry(RW * .8, 24), std('#ffffff', { map: asphaltTexture([5, 60]) })); taxiway.rotation.x = -Math.PI / 2; taxiway.position.copy(AIR).add(V(0, .02, 140)); root.add(taxiway);
  // terminal: long glass hall under a flat roof on columns (generic, original)
  { const T = new THREE.Group(); T.position.copy(AIR).add(V(-200, 0, 330));
    const hall = new THREE.Mesh(new THREE.BoxGeometry(520, 22, 70), new THREE.MeshStandardMaterial({ color: '#3f5868', metalness: .7, roughness: .15 })); hall.position.y = 11; T.add(hall);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(540, 2.2, 86), std('#e9e3d8')); roof.position.y = 25; T.add(roof);
    for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.7, .9, 24, 10), std('#d9d2c6')); c.position.set(-260 + i * 20.8, 12, 38); T.add(c); }
    T.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); root.add(T); }

  // the aircraft (+ parked ones at the gates)
  const plane = new THREE.Group(); root.add(plane);
  loadModel('./models/land/plane').then(g => { if (!g) return;
    g.scene.traverse(o => { if (o.isMesh) { o.material = landMaterial((o.material.name || '').replace(/\.\d+$/, '')); o.castShadow = o.receiveShadow = true; } });
    plane.add(g.scene);
    for (let i = 0; i < 4; i++) { const c = g.scene.clone(); c.position.copy(AIR).add(V(-420 + i * 90, 0, 250)); c.rotation.y = Math.PI; root.add(c); } });

  // seat 23A: a hero window with a warm cabin and Siddique's head (added when his model loads)
  const win = new THREE.Group(); win.position.set(2.05, 3.05, 3.0); win.rotation.y = Math.PI / 2; plane.add(win);
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(.62, .82), new THREE.MeshBasicMaterial({ color: '#ffcf8f' })));
  const frame = new THREE.Mesh(new THREE.TorusGeometry(.36, .045, 8, 32), std('#e4e0d8')); frame.scale.set(.95, 1.22, 1); frame.position.z = .03; win.add(frame);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(.62, .82), new THREE.MeshPhysicalMaterial({ color: '#cfe3ff', transparent: true, opacity: .18, roughness: .05 })); pane.position.z = .06; win.add(pane);
  ctx.onWindowHead = head => { const h = head.clone(true); h.scale.setScalar(1.05); h.position.set(.02, -.17, .015); h.rotation.y = -.35; win.add(h); };

  // the cloud deck (a dense carpet) with a soft floor under it so no gaps show the ground
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), std('#f3e7dc', { roughness: 1 })); deck.rotation.x = -Math.PI / 2; deck.position.set(SKY.x, SKY.y - 300, SKY.z); root.add(deck);
  { const puffs = []; for (let k = 0; k < 9; k++) { const s = 30 + rand() * 45; const g = new THREE.IcosahedronGeometry(s, 2); g.translate((rand() - .5) * 140, (rand() - .2) * 30, (rand() - .5) * 90); puffs.push(g); }
    const geo = mergeGeometries(puffs); geo.computeVertexNormals();
    const N = 520, im = new THREE.InstancedMesh(geo, std('#ffffff', { roughness: 1 }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) { q.setFromAxisAngle(UP, rand() * 6); M.compose(V(SKY.x - 4200 + rand() * 8400, SKY.y - 230 - rand() * 70, SKY.z - 3000 + rand() * 6000), q, V(1.3, .5, 1.3).multiplyScalar(.8 + rand() * 1.0)); im.setMatrixAt(i, M); }
    root.add(im); }

  /* ---------------- timeline ---------------- */
  const RUN0 = AIR.x - RW / 2 + 120;
  function planeAt(f) {
    if (f < .48) { // take-off roll + climb at the airport
      const u = seg(f, .02, .48), x = RUN0 + 2600 * u * u, lift = Math.max(0, u - .55) / .45;
      return { pos: V(x, Math.pow(lift, 1.6) * 260, AIR.z), pitch: lift > 0 ? Math.min(.2, lift * .9) : 0, speed: u };
    }
    const u = seg(f, .48, 1), x = SKY.x - 2400 + u * 3200;   // cruise above the clouds, then down into them
    return { pos: V(x, SKY.y + Math.sin(u * 3) * 6 - seg(f, .86, 1) * 260, SKY.z), pitch: -seg(f, .86, 1) * .08, speed: 1 };
  }
  const shots = [
    { from: -1, to: .2, f: s => ({ pos: V(s.pos.x + 150, 2.2, AIR.z + 62), look: s.pos.clone().setY(4) }) },                          // low by the runway lights
    { from: .2, to: .34, f: s => ({ pos: s.pos.clone().add(V(-48, 7, 18)), look: s.pos.clone().add(V(10, 3, 0)) }) },                 // chase
    { from: .34, to: .5, f: s => ({ pos: V(RUN0 + 2900, 3, AIR.z - 70), look: s.pos.clone().add(V(0, 4, 0)) }) },                     // runway end, she climbs past
    { from: .5, to: .62, f: s => ({ pos: s.pos.clone().add(V(40, 30, 95)), look: s.pos.clone().add(V(-5, 2, 0)) }) },                 // wide, above the clouds
    { from: .62, to: .76, f: () => ({ pos: plane.localToWorld(V(3.25, 3.12, 3.0)), look: plane.localToWorld(V(2.05, 3.05, 3.0)) }) }, // seat 23A
    { from: .76, to: 2, f: s => ({ pos: s.pos.clone().add(V(-70, 18, -60)), look: s.pos.clone().add(V(30, -10, 0)) }) },              // she descends into the clouds
  ];
  return {
    id: 'flight', root, preset: 'sunset',
    titles: [{ el: 'flight', a: .02, b: .14 }, { el: 'seat', a: .63, b: .75 }],
    label: f => f < .48 ? 'Mumbai · take-off' : 'Over the sea',
    card: () => null,
    focus: f => planeAt(f).pos,
    shotState: planeAt,
    shots,
    update(f) { const s = planeAt(f); plane.position.copy(s.pos); plane.rotation.set(0, Math.PI / 2, 0); plane.rotateX(-s.pitch); plane.updateMatrixWorld(true);
      lightMat.emissiveIntensity = 1.2 + ctx.lampLevel * 1.5; ctx.engine = f < .48 ? .3 + .7 * s.speed : .5; },
  };
}
