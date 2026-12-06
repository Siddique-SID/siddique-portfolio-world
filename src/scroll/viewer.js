// Dev viewer: viewer.html?m=models/car.glb&kind=car&yaw=0.6&pitch=0.15&dist=7
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { carMaterial, landMaterial } from './materials.js';
const q = new URLSearchParams(location.search);
const R = new THREE.WebGLRenderer({ antialias: true }); R.setSize(innerWidth, innerHeight); R.setPixelRatio(1);
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(R.domElement);
const S = new THREE.Scene(); S.background = new THREE.Color('#cfd8e3');
S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
const sun = new THREE.DirectionalLight('#fff1dc', 2.2); sun.position.set(6, 10, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, far: 60 }); S.add(sun, new THREE.HemisphereLight('#dfe9ff', '#a08a70', .6));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#b8b2a8', roughness: .9 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
const cam = new THREE.PerspectiveCamera(+(q.get('fov') || 35), innerWidth / innerHeight, .05, 2000);
const mf = q.get('kind') === 'car' ? carMaterial : landMaterial;
new GLTFLoader().load(q.get('m'), g => {
  g.scene.traverse(o => { if (o.isMesh) { o.material = mf(o.material.name); o.castShadow = o.receiveShadow = true; } });
  S.add(g.scene);
  const box = new THREE.Box3().setFromObject(g.scene), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
  const d = +(q.get('dist') || sz * 1.2), yaw = +(q.get('yaw') || .6), pitch = +(q.get('pitch') || .15);
  cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
  cam.lookAt(c); R.render(S, cam); window.__ready = true;
});
