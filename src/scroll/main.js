/* Siddique Sayed — scroll-driven journey, Mumbai → Liverpool.
   One progress value (0..1) drives everything. Five chapters, each a function of its local progress:
     1 Mumbai (golden hour) · 2 the flight (sunset) · 3 Liverpool (day) · 4 My work (dusk) · 5 Roadmap + wordmark (night)
   Chapter changes happen under a painted brush-stroke transition. */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, sm, seg, V, loads, loadModel } from './kit.js';
import { carMaterial, landMaterial } from './materials.js';
import { buildMumbai } from './ch-mumbai.js';
import { buildFlight } from './ch-flight.js';
import { buildLiverpool } from './ch-liverpool.js';

const $ = id => document.getElementById(id);
const mobile = matchMedia('(max-width: 720px)').matches || /Mobi|Android/i.test(navigator.userAgent);

/* ---------------- content (facts only; same source as the free-roam portfolio) ---------------- */
const CONTENT = {
  projects: [
    { id: 'pif', title: 'Product Image Finder', place: 'Liverpool', status: 'Demo in build', summary: 'A Python tool that matches product photos against a catalogue and flags uncertain matches for human review.' },
    { id: 'msc', title: 'MSc research', place: 'Liverpool', status: 'Write-up coming', summary: 'Research from the MSc in Advanced Data Science & AI at the University of Liverpool.' },
    { id: 'alrahma', title: 'Al-Rahma', place: 'Liverpool', status: 'Details coming', summary: 'Software work for Al-Rahma.' },
    { id: 'payslay', title: 'Pay & Slay AI', place: 'Liverpool', status: 'Details coming', summary: 'Pay & Slay AI.' },
    { id: 'mumbai', title: 'BSc coursework', place: 'Mumbai', status: 'Coming soon', summary: 'Coursework from the BSc in Artificial Intelligence & Machine Learning in Mumbai.' },
  ],
  roadmap: [
    { kicker: 'Mumbai', title: 'BSc AI & Machine Learning', status: 'Completed', body: 'BSc in Artificial Intelligence & Machine Learning, Mumbai.' },
    { kicker: 'Liverpool', title: 'MSc Advanced Data Science & AI', status: 'Completed', body: 'MSc at the University of Liverpool.' },
    { kicker: 'Next', title: 'Career roadmap', status: 'Coming soon', body: 'The next stop on the journey. Details coming soon.' },
    { kicker: 'Planned', title: 'Agents, RAG & LLMs', status: 'Planned', body: 'Proposed AI agent, RAG and LLM projects. Each one stays marked planned until it is actually built.' },
  ],
};

/* ---------------- renderer + post ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#f4c29b', 420, 2800);
const camera = new THREE.PerspectiveCamera(mobile ? 62 : 48, innerWidth / innerHeight, .3, 7000);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .45, .6, .82); if (!mobile) composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------------- light presets (one per chapter) ---------------- */
const PRESETS = {
  gold:   { el: 6, az: 255, tu: 7, ra: 2.6, mi: .007, mg: .88, sun: '#ffb27a', si: 3.8, hs: '#ffd6bd', hg: '#6a4c52', hi: .75, fog: '#f2c4a2', fn: 420, ff: 2800, ex: .66, lamp: .35 },
  sunset: { el: 5, az: 250, tu: 6, ra: 2.2, mi: .008, mg: .9, sun: '#ffa066', si: 3.4, hs: '#ffd3b8', hg: '#5a4652', hi: .75, fog: '#f4c0a0', fn: 900, ff: 6000, ex: .68, lamp: .6 },
  day:    { el: 28, az: 200, tu: 3, ra: 1.2, mi: .004, mg: .8, sun: '#fff2de', si: 3.2, hs: '#dfe9ff', hg: '#7a6f66', hi: .9, fog: '#cfdbe6', fn: 500, ff: 3600, ex: .6, lamp: 0 },
  dusk:   { el: 2.5, az: 235, tu: 6, ra: 2.4, mi: .008, mg: .9, sun: '#ff8f5e', si: 2.6, hs: '#d4bfe0', hg: '#3d3040', hi: .8, fog: '#d3a9ad', fn: 300, ff: 2600, ex: .78, lamp: .9 },
  night:  { el: -5, az: 220, tu: 2, ra: .6, mi: .003, mg: .8, sun: '#9fb4ff', si: .55, hs: '#3a4a78', hg: '#120c18', hi: .55, fog: '#1a2140', fn: 220, ff: 2200, ex: 1.05, lamp: 1, moon: true },
};
const sky = new Sky(); sky.scale.setScalar(6000); scene.add(sky);
const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 700 });
const hemi = new THREE.HemisphereLight('#fff', '#000', .8); scene.add(sun, sun.target, hemi);
const pmrem = new THREE.PMREMGenerator(renderer);
function setSky(s, pr) { const u = s.material.uniforms; u.turbidity.value = pr.tu; u.rayleigh.value = pr.ra; u.mieCoefficient.value = pr.mi; u.mieDirectionalG.value = pr.mg; u.sunPosition.value.copy(pr.dir); }
for (const pr of Object.values(PRESETS)) {
  pr.dir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - pr.el), THREE.MathUtils.degToRad(pr.az));
  pr.light = pr.moon ? new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(140)) : pr.dir;
  const es = new THREE.Scene(), s2 = new Sky(); s2.scale.setScalar(5000); setSky(s2, pr); es.add(s2);
  pr.env = pmrem.fromScene(es, 0, .1, 6000).texture;
}
// stars for the night
const stars = (() => { const n = 1600, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * .9 + .05; v.normalize().multiplyScalar(5200); pos.set([v.x, v.y, v.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: .85 })); p.visible = false; scene.add(p); return p; })();

const nightSky = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#050816'); gr.addColorStop(.55, '#111a3a'); gr.addColorStop(.8, '#2b2c55'); gr.addColorStop(1, '#4a3d5e'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

/* ---------------- shared context ---------------- */
function rippleNormals(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), img = g.createImageData(size, size), h = new Float32Array(size * size);
  for (let o = 0; o < 4; o++) { const f = 2 ** o, amp = 1 / (o + 1), ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6, Math.random() * 6];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
      h[y * size + x] += amp * (Math.sin(u * f + ph[0]) * Math.cos(v * f * .7 + ph[1]) + Math.sin((u + v) * f * .6 + ph[2]) * .6 + Math.cos((u - v) * f * .8 + ph[3]) * .4); } }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = h[y * size + (x + 1) % size] - h[y * size + (x - 1 + size) % size], dy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
    const n = new THREE.Vector3(-dx * .9, -dy * .9, 1).normalize(), i = (y * size + x) * 4; img.data.set([(n.x * .5 + .5) * 255, (n.y * .5 + .5) * 255, (n.z * .5 + .5) * 255, 255], i); }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const ctx = { mobile, waterNormals: rippleNormals(), lampLevel: 0, engine: 0, speed: 0, onWindowHead: null };
let activePreset = null;
function applyPreset(name) { if (activePreset === name) return; activePreset = name; const pr = PRESETS[name];
  setSky(sky, pr); scene.environment = pr.env; sun.color.set(pr.sun); sun.intensity = pr.si; hemi.color.set(pr.hs); hemi.groundColor.set(pr.hg); hemi.intensity = pr.hi;
  scene.fog.color.set(pr.fog); scene.fog.near = pr.fn; scene.fog.far = pr.ff; renderer.toneMappingExposure = pr.ex; ctx.lampLevel = pr.lamp;
  stars.visible = !!pr.moon; bloom.strength = pr.moon ? .6 : pr.lamp > .5 ? .3 : .18; bloom.threshold = pr.moon ? .72 : .95;
  sky.visible = !pr.moon; scene.background = pr.moon ? nightSky : null;
  const g = landMaterial('glass'); g.emissive.set('#ffb35a'); g.emissiveIntensity = pr.moon ? .35 : 0;
  landMaterial('glassLit').emissiveIntensity = pr.lamp > .5 ? 1.4 * pr.lamp : 0; }

/* ---------------- chapters ---------------- */
const mum = buildMumbai(scene, ctx), fly = buildFlight(scene, ctx), liv = buildLiverpool(scene, ctx, CONTENT);
const CH = [{ c: mum, a: 0, b: .22 }, { c: fly, a: .22, b: .36 }, { c: liv.ch3, a: .36, b: .57 }, { c: liv.ch4, a: .57, b: .81 }, { c: liv.ch5, a: .81, b: 1.0001 }];
const BOUNDS = CH.slice(1).map(x => x.a);

/* ---------------- the car + Siddique ---------------- */
const car = { root: new THREE.Group(), wheels: [], dist: 0 }; scene.add(car.root);
loadModel('./models/car').then(g => { if (!g) return;
  g.scene.traverse(o => { if (o.isMesh) { o.material = carMaterial(o.material.name); o.castShadow = o.receiveShadow = true; } });
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) { const w = g.scene.getObjectByName(n); if (w) car.wheels.push(w); }
  car.root.add(g.scene);
  const head = new THREE.SpotLight('#fff3dd', 30, 40, .55, .6, 1.5); head.position.set(0, .7, 2.2); head.target.position.set(0, 0, 14); car.root.add(head, head.target); car.head = head; });
const CHAR = { skin: '#a8714f', hair: '#2b211c', hairFade: '#4a352b', brow: '#1d1512', beard: '#221814', beardFade: '#5a3f31', hoodie: '#211f24', hoodieDark: '#18171b',
  logo: '#e9e6df', trousers: '#6b6d58', shoe: '#eeeeea', shoeAccent: '#c9ccc8', sole: '#f7f6f1', soleAccent: '#9aa2a3', collar: '#5d6366', lace: '#d9dad5',
  lip: '#7d4a3d', frame: '#56684a', rivet: '#dfe3e6', silver: '#a9b0b8', cushion: '#2a2a2f', strap: '#6a3d20', eyeWhite: '#efe9e0', iris: '#1a0f0b', glint: '#ffffff' };
const charMat = n => n === 'lens' ? new THREE.MeshPhysicalMaterial({ color: '#d8efe6', transparent: true, opacity: .15, roughness: .05 })
  : new THREE.MeshStandardMaterial({ color: CHAR[n] || '#888', roughness: n === 'silver' || n === 'rivet' ? .3 : .8, metalness: n === 'silver' || n === 'rivet' ? .8 : 0 });
const sid = { root: new THREE.Group(), bones: {} }; sid.root.visible = false; scene.add(sid.root);
loadModel('./models/siddique').then(g => { if (!g) return;
  g.scene.traverse(o => { if (o.isMesh) { o.material = charMat((o.material.name || '').replace(/\.\d+$/, '')); o.castShadow = true; o.frustumCulled = false; } if (o.isBone) sid.bones[o.name] = o; });
  const wh = g.scene.getObjectByName('WindowHead'); if (wh) { wh.removeFromParent(); ctx.onWindowHead && ctx.onWindowHead(wh); }
  sid.root.add(g.scene); });

/* ---------------- scroll ---------------- */
const S = { target: 0, p: 0, started: false };
const SCROLL_LEN = 46000;
const nudge = px => { if (S.started) S.target = clamp(S.target + px / SCROLL_LEN, 0, 1); };
addEventListener('wheel', e => { e.preventDefault(); nudge(e.deltaY * (e.deltaMode === 1 ? 32 : 1)); }, { passive: false });
let touchY = null;
addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { if (touchY == null) return; const y = e.touches[0].clientY; nudge((touchY - y) * 3.4); touchY = y; }, { passive: true });
addEventListener('touchend', () => { touchY = null; });
addEventListener('keydown', e => { if (['ArrowDown', 'PageDown', ' '].includes(e.key)) nudge(460); if (['ArrowUp', 'PageUp'].includes(e.key)) nudge(-460); });

/* ---------------- sound ---------------- */
const audio = { on: true };
function initAudio() { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); audio.ctx = ac;
  const master = ac.createGain(); master.gain.value = .7; master.connect(ac.destination); audio.master = master;
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const sea = ac.createBufferSource(); sea.buffer = nb; sea.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
  const sg = ac.createGain(); sg.gain.value = .1; sea.connect(lp); lp.connect(sg); sg.connect(master); sea.start(); audio.sea = sg;
  const jet = ac.createBufferSource(); jet.buffer = nb; jet.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .6;
  const jg = ac.createGain(); jg.gain.value = 0; jet.connect(bp); bp.connect(jg); jg.connect(master); jet.start(); audio.jet = jg; audio.jetF = bp;
  const eg = ac.createGain(); eg.gain.value = 0; const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 380; ef.connect(eg); eg.connect(master);
  audio.osc = [55, 55.7, 110.3].map((f, i) => { const o = ac.createOscillator(); o.type = i === 2 ? 'square' : 'sawtooth'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = i === 2 ? .15 : .5; o.connect(g); g.connect(ef); o.start(); return o; });
  audio.eng = eg; audio.ef = ef; } catch (e) { audio.ctx = null; } }
$('btn-sound').addEventListener('click', () => { audio.on = !audio.on; $('btn-sound').textContent = audio.on ? 'Sound on' : 'Sound off';
  if (audio.master) audio.master.gain.value = audio.on ? .7 : 0; });

/* ---------------- start ---------------- */
loads.onChange = () => { const pct = Math.round(100 * loads.done / Math.max(1, loads.total)); $('load-pct').textContent = pct;
  if (loads.done >= loads.total) { $('start').disabled = false; $('start-label').textContent = 'Start'; } };
$('start').addEventListener('click', () => { S.started = true; document.body.classList.add('started'); $('intro').classList.add('gone'); initAudio(); });

/* ---------------- brush-stroke transition ---------------- */
const brush = $('brush'), bctx = brush.getContext('2d');
const strokes = Array.from({ length: 16 }, (_, i) => ({ y: (i + .5) / 16, a: (Math.random() - .5) * .35, w: .13 + Math.random() * .06, d: i % 2 ? 1 : -1, j: Math.random() }));
let lastCover = -1; const reduceMotionBrush = matchMedia('(prefers-reduced-motion: reduce)').matches;
function drawBrush(c) {
  if (c === lastCover) return; lastCover = c;
  if (reduceMotionBrush) { brush.style.opacity = c > 0 ? Math.min(1, c * 1.1) : 0; if (c > 0) { brush.width = brush.height = 1; bctx.fillStyle = '#f6ead9'; bctx.fillRect(0, 0, 1, 1); } return; }
  brush.style.opacity = c > 0 ? 1 : 0; if (c <= 0) return;
  const W = brush.width = Math.round(innerWidth * Math.min(devicePixelRatio, 1.5)), H = brush.height = Math.round(innerHeight * Math.min(devicePixelRatio, 1.5));
  bctx.clearRect(0, 0, W, H); bctx.lineCap = 'round'; const n = strokes.length;
  strokes.forEach((s, i) => { const t = clamp(c * n * 1.25 - i * .8, 0, 1); if (t <= 0) return;
    const y = s.y * H, x0 = s.d > 0 ? -.1 * W : 1.1 * W, x1 = x0 + s.d * 1.2 * W * t;
    for (let k = 0; k < 4; k++) { bctx.strokeStyle = k ? 'rgba(246,234,217,.55)' : '#f6ead9'; bctx.lineWidth = s.w * H * (1 - k * .18);
      bctx.beginPath(); bctx.moveTo(x0, y + k * 6); bctx.bezierCurveTo(x0 + s.d * W * .3 * t, y + s.a * H, x1 - s.d * W * .3 * t, y - s.a * H, x1, y + (s.j - .5) * 40); bctx.stroke(); } });
  if (c >= .999) { bctx.fillStyle = '#f6ead9'; bctx.fillRect(0, 0, W, H); }
}

/* ---------------- titles + cards ---------------- */
const titleEls = {}; document.querySelectorAll('#titles .title').forEach(el => { titleEls[el.dataset.t] = el; });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function setTitle(el, k) { el.style.opacity = k; el.style.transform = reduceMotion ? 'translate(-50%, -50%)' : `translate(-50%, calc(-50% + ${(1 - k) * 20}px))`; }
const card = $('card'); let cardKey = null;
function showCard(key) { if (key === cardKey) return; cardKey = key; if (!key) { card.hidden = true; card.inert = true; return; }
  let kicker = '', title = '', body = '', actions = '';
  if (key === 'about') { kicker = 'About me'; title = "Hi, I'm Siddique";
    body = `<p>I'm an <b>AI Engineer</b> from Mumbai, and I work as a full stack and software engineer too.</p>
      <p>I did my BSc in Artificial Intelligence &amp; Machine Learning here in Mumbai, then moved to Liverpool for an MSc in Advanced Data Science &amp; AI.</p><p>Keep scrolling: we're flying to Liverpool.</p>`;
    actions = `<a class="btn primary" href="./play.html?projects=1">View projects</a>`; }
  else if (key === 'education') { kicker = 'My education'; title = 'Two degrees, two cities';
    body = `<ul><li><b>BSc Artificial Intelligence &amp; Machine Learning</b><br>Mumbai · Completed</li><li><b>MSc Advanced Data Science &amp; AI</b><br>University of Liverpool · Completed</li></ul><p>Next stop: the dock, where the work lives.</p>`; }
  else if (key.startsWith('project:')) { const pj = CONTENT.projects.find(x => x.id === key.slice(8)); kicker = 'My work · ' + pj.place; title = pj.title;
    body = `<p>${pj.summary}</p><p class="chip">${pj.status}</p>`; actions = `<a class="btn primary" href="./play.html?projects=1">All projects</a>`; }
  else if (key.startsWith('road:')) { const r = CONTENT.roadmap[+key.slice(5)]; kicker = 'Roadmap · ' + r.kicker; title = r.title; body = `<p>${r.body}</p><p class="chip">${r.status}</p>`; }
  else if (key === 'end') { kicker = 'Thanks for riding along'; title = 'Siddique Sayed'; body = `<p><b>AI Engineer</b> · Full Stack Engineer · Software Engineer</p><p>Mumbai → Liverpool, and what comes next.</p>`;
    actions = `<a class="btn primary" href="./play.html?projects=1">View projects</a><a class="btn" href="./play.html">Free roam</a><button class="btn" id="btn-replay">Replay</button>`; }
  $('card-meta').textContent = kicker; $('card-title').textContent = title; $('card-body').innerHTML = body; $('card-actions').innerHTML = actions;
  const rp = $('btn-replay'); if (rp) rp.onclick = () => { S.target = 0; };
  card.classList.toggle('end', key === 'end'); card.hidden = false; card.inert = false; }

/* ---------------- camera shots ---------------- */
function cameraFor(ch, q, arg) { const BL = .035; const pos = V(), look = V(); let w = 0;
  for (const s of ch.shots) { const k = sm(seg(q, s.from - BL, s.from + BL)) * (1 - sm(seg(q, s.to - BL, s.to + BL))); if (k <= 0) continue;
    const r = s.f(arg, q); pos.addScaledVector(r.pos, k); look.addScaledVector(r.look, k); w += k; }
  if (w > 0) { pos.multiplyScalar(1 / w); look.multiplyScalar(1 / w); } return { pos, look }; }

/* ---------------- loop ---------------- */
let last = performance.now(), prevDist = null, prevCh = null, time = 0;
const camPos = V(), camLook = V(); let camInit = false;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
  S.p += (S.target - S.p) * (1 - Math.exp(-dt * 3.2));
  const p = S.p, entry = CH.find(x => p >= x.a && p < x.b) || CH[CH.length - 1], ch = entry.c, q = seg(p, entry.a, entry.b);
  if (prevCh !== ch) { camInit = false; prevCh = ch; prevDist = null; }
  applyPreset(ch.preset);
  mum.water.visible = ch === mum; liv.ch3.water.visible = ['liverpool', 'work', 'night'].includes(ch.id);
  ch.update(q, time);
  // car
  let focus;
  if (ch.car) { const c = ch.car(q); car.root.visible = true; car.root.position.copy(c.pos); car.root.rotation.y = c.yaw;
    const dist = c.t * c.len; if (prevDist == null) prevDist = dist; const ds = dist - prevDist; prevDist = dist; car.dist += ds;
    for (const w of car.wheels) w.rotation.x = car.dist / .35; ctx.speed = Math.abs(ds) / Math.max(dt, 1e-3);
    if (car.head) car.head.intensity = 10 + 40 * ctx.lampLevel; focus = c.pos; }
  else { car.root.visible = false; ctx.speed = 0; focus = ch.focus(q); }
  // Siddique
  const sp = ch.sid ? ch.sid(q) : null; sid.root.visible = !!sp;
  if (sp) { sid.root.position.copy(sp.pos); sid.root.rotation.y = Math.atan2(camera.position.x - sp.pos.x, camera.position.z - sp.pos.z);
    if (sid.bones.chest) sid.bones.chest.scale.y = 1 + .012 * Math.sin(now * .0017); }
  // camera
  const arg = ch.shotArg ? ch.shotArg(q) : ch.shotState ? ch.shotState(q) : ch.car(q);
  const cam = S.debugCam || cameraFor(ch, q, arg);
  if (!camInit) { camPos.copy(cam.pos); camLook.copy(cam.look); camInit = true; }
  const k = 1 - Math.exp(-dt * 6); camPos.lerp(cam.pos, k); camLook.lerp(cam.look, k);
  camera.position.copy(camPos); camera.lookAt(camLook); sky.position.copy(camera.position); stars.position.copy(camera.position);
  // sun/moon + shadows follow the action
  const pr = PRESETS[activePreset]; sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(pr.light, 320); sun.target.updateMatrixWorld();
  for (const w of [mum.water, liv.ch3.water]) if (w.visible) { w.material.uniforms.time.value += dt * .35; w.material.uniforms.sunDirection.value.copy(pr.light); w.material.uniforms.sunColor.value.set(pr.sun); }
  // UI
  for (const el of Object.values(titleEls)) el.style.opacity = 0;
  for (const t of ch.titles) { const el = titleEls[t.el]; if (el) setTitle(el, sm(seg(q, t.a, t.a + .02)) * (1 - sm(seg(q, t.b - .02, t.b)))); }
  showCard(ch.card(q));
  $('progress-bar').style.width = (p * 100).toFixed(2) + '%'; $('chapter-label').textContent = ch.label(q);
  $('scroll-cue').classList.toggle('hide', p > .01);
  let cover = 0; for (const b of BOUNDS) cover = Math.max(cover, clamp((1 - Math.abs(p - b) / .009) * 1.6, 0, 1)); drawBrush(Math.round(cover * 60) / 60);
  // audio
  if (audio.ctx && audio.on) { const sp2 = clamp(ctx.speed / 22, 0, 1), inFlight = ch.id === 'flight';
    audio.eng.gain.value = lerp(audio.eng.gain.value, inFlight ? 0 : .05 + .22 * sp2, .1);
    audio.osc.forEach((o, i) => o.frequency.value = (i === 2 ? 110 : 55 + i * .7) * (1 + sp2 * 1.6)); audio.ef.frequency.value = 300 + 900 * sp2;
    audio.jet.gain.value = lerp(audio.jet.gain.value, inFlight ? .08 + .22 * ctx.engine : 0, .05); audio.jetF.frequency.value = 500 + 900 * ctx.engine;
    audio.sea.gain.value = inFlight ? .02 : .1; }
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); lastCover = -1; });

window.__sc = { S, camera, fly, V, dbg(px, py, pz, lx, ly, lz) { S.debugCam = { pos: V(px, py, pz), look: V(lx, ly, lz) }; camInit = false; }, set(p) { S.target = S.p = p; camInit = false; }, start() { $('start').click(); }, get loaded() { return loads.total > 0 && loads.done >= loads.total; } };
