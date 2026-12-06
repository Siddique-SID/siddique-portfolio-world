// Clip-driven character slot (for outside models such as a Mixamo export, loaded with ?model=).
// Siddique's own model (tools/blender/build_character.py) does not use this: it binds to the
// game's procedural joints instead (bindRig in main.js).
// Clips are matched by name (case-insensitive), so Mixamo exports work as they are:
//   idle · walk · run · wave · sit
// Any clip that's missing falls back to idle. See docs/CHARACTER-PIPELINE.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CLIP_NAMES = {
  idle: ['idle', 'stand', 'breathing'],
  walk: ['walk'],
  run: ['run', 'jog', 'sprint'],
  wave: ['wave', 'waving', 'greet', 'hello', 'agree'],
  sit: ['sit', 'seated'],
};

export async function loadCharacter(url, { height = 1.63 } = {}) {
  try {
    const head = await fetch(url, { method: 'HEAD' });
    if (!head.ok || (head.headers.get('content-type') || '').includes('text/html')) return null;
  } catch (e) { return null; }

  return characterFromGLTF(await new GLTFLoader().loadAsync(url), { height });
}

// Build the clip-driven character from an already-loaded glTF.
export function characterFromGLTF(gltf, { height = 1.63 } = {}) {
  const model = gltf.scene;
  model.traverse(o => { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

  // scale to the real height and stand the feet on the ground
  const box = new THREE.Box3().setFromObject(model);
  const s = height / Math.max(1e-3, box.max.y - box.min.y);
  model.scale.setScalar(s);
  model.position.y = -box.min.y * s;
  const root = new THREE.Group(); root.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const [key, keys] of Object.entries(CLIP_NAMES)) {
    const clip = gltf.animations.find(c => keys.some(k => c.name.toLowerCase().includes(k)));
    if (clip) { const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); actions[key] = a; }
  }
  return { root, model, mixer, actions, clips: gltf.animations.map(c => c.name) };
}

// Blend clips from the controller's state. Called on the same "on twos" tick as the stand-in.
export function driveCharacter(c, { speed, walk, run, wave, sit, dt }) {
  const a = Math.min(1, speed / walk);
  const r = THREE.MathUtils.clamp((speed - walk) / (run - walk), 0, 1);
  const w = { idle: 1 - a, walk: a * (1 - r), run: a * r, wave: 0, sit: 0 };
  if (wave > 0.01 && c.actions.wave) { for (const k of ['idle', 'walk', 'run']) w[k] *= 1 - wave; w.wave = wave; }
  if (sit > 0.01 && c.actions.sit) { for (const k of ['idle', 'walk', 'run', 'wave']) w[k] *= 1 - sit; w.sit = sit; }
  let missing = 0;
  for (const k in w) if (!c.actions[k]) { missing += w[k]; w[k] = 0; }
  if (c.actions.idle) w.idle += missing;
  for (const k in c.actions) c.actions[k].setEffectiveWeight(w[k] || 0);
  // match stride to ground speed so feet don't slide
  if (c.actions.walk) c.actions.walk.timeScale = Math.max(0.6, speed / walk);
  if (c.actions.run) c.actions.run.timeScale = Math.max(0.7, speed / run);
  c.mixer.update(dt);
}
