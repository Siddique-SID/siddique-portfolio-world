import * as THREE from 'three';
import '@fontsource/big-shoulders-display/800';
import '@fontsource/big-shoulders-display/600';
import '@fontsource/dm-sans/400';
import '@fontsource/dm-sans/600';
import '@fontsource/bangers/400';
import './styles.css';
import { characterFromGLTF, driveCharacter } from './character-glb.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/* =====================================================================
   CONFIG: edit content here. Nothing below invents projects or links.
   ===================================================================== */
const CONFIG = {
  // Leave '' to hide. Add real URLs when ready.
  links: { cv: '', github: '', linkedin: '', email: '' },
  // The Necklace coursework: add {title, summary, link} entries when Siddique supplies them.
  mumbaiCoursework: [],
  // Portfolio cards. Facts only from Siddique's brief; "body" text is placeholder he can replace.
  projects: [
    { id:'pif', title:'Product Image Finder', place:'Riverlight Docks', status:'Demo in build', kind:'soon', art:'match', goto:'liv-pif',
      summary:'A Python tool that matches product photos against a catalogue and flags uncertain matches for human review.',
      body:'Planned interactive stop at Riverlight Docks: pick between two candidate catalogue photos, then see why the tool flags the match as uncertain and hands it to a person.' },
    { id:'msc', title:'MSc research', place:'Riverlight Docks', status:'Write-up coming', kind:'soon', art:'research', goto:'liv-msc',
      summary:'Research from the MSc in Advanced Data Science & AI at the University of Liverpool.', body:'Details to be added by Siddique.' },
    { id:'alrahma', title:'Al-Rahma', place:'Riverlight Docks', status:'Details coming', kind:'soon', art:'code', goto:'liv-alrahma',
      summary:'Software work for Al-Rahma.', body:'Details to be added by Siddique.' },
    { id:'payslay', title:'Pay & Slay AI', place:'Riverlight Docks', status:'Details coming', kind:'soon', art:'spark', goto:'liv-payslay',
      summary:'Pay & Slay AI.', body:'Details to be added by Siddique.' },
    { id:'mumbai', title:'BSc coursework', place:'The Necklace', status:'Open in the world', kind:'open', art:'notebook', goto:'bench',
      summary:'BSc AI & ML coursework, kept in the notebook in his purse on The Necklace.', body:'The pages are blank on purpose. Siddique will add each coursework project himself.' },
    { id:'planned', title:'Agents, RAG & LLMs', place:'Planned', status:'Planned', kind:'planned', art:'planned',
      summary:'Proposed AI agent, RAG and LLM projects.', body:'Each one stays marked planned until it is actually built.' },
  ],
  character: { keepPurseWithModel: true, // keep the stand-in purse if your model has none
    // stand-in colours, easy to tune once a photo reference arrives
    skin: '#a8714f', hair: '#151012', beard: '#1d1512', shirt: '#211f24', trousers: '#6b6d58',
    shoe: '#eeeeea', leather: '#7d4a28', leatherDark: '#5b321a', strap: '#6a3d20',
  },
};

/* ===================== utilities ===================== */
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const damp=(a,b,l,dt)=>lerp(a,b,1-Math.exp(-l*dt));
const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return d;};
const sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const seg=(t,a,b)=>sm((t-a)/(b-a));
const approach=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
let _seed=1337; const rand=()=>(_seed=(_seed*16807)%2147483647,(_seed-1)/2147483646);
const P=(r,th,y=0)=>new THREE.Vector3(r*Math.sin(th),y,r*Math.cos(th));
const polar=(v)=>({r:Math.hypot(v.x,v.z),th:Math.atan2(v.x,v.z)});
const $=(id)=>document.getElementById(id);

const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints>0);
if(isTouch) document.body.classList.add('touch');

/* ===================== world constants ===================== */
const R_PARA=120.2, R_KERB=128.0, R_LAMP_A=127.35, R_LAMP_B=134.6;
const TH_MIN=-0.355, TH_MAX=0.42;          // walkable stretch (~93 m of promenade)
const TH_V0=-0.8, TH_V1=2.42;               // visible sweep of the bay
const TH_SPAWN=-0.318, TH_BENCH=-0.168, TH_GATE=0.072;
const WALK=1.95, RUN=5.2, PR=0.28;
const TH_C=-0.03, CROSS_H=.022, STREET_H=.044, R_STREET_END=243;   // zebra crossing -> street -> Gatehouse Station
const REGIONS=[ {r0:R_PARA+PR,r1:R_KERB-PR,t0:TH_MIN,t1:TH_MAX},          // promenade
  {r0:R_PARA+PR,r1:147.2,t0:TH_C-CROSS_H,t1:TH_C+CROSS_H},                  // crossing
  {r0:141.3+PR,r1:147.2,t0:TH_C-.085,t1:TH_C+.085},                          // far footpath
  {r0:146.0,r1:R_STREET_END,t0:TH_C-STREET_H,t1:TH_C+STREET_H} ];           // street to Gatehouse Station

/* ===================== renderer / scene ===================== */
await Promise.race([document.fonts.ready, new Promise(r=>setTimeout(r,1800))]);
const canvas=$('world');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch?1.6:2));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;

const scene=new THREE.Scene();
scene.fog=new THREE.Fog('#4a2238',55,430);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,0.1,2500);

const spawnYaw=TH_SPAWN+Math.PI/2+0.3;
const sunDir=(()=>{ const f=new THREE.Vector3(Math.sin(spawnYaw),0,Math.cos(spawnYaw));
  const w=P(1,TH_SPAWN).negate(); const a=0.48; return f.multiplyScalar(Math.cos(a)).addScaledVector(w,Math.sin(a)).setY(-0.015).normalize(); })();

/* lights */
const hemi=new THREE.HemisphereLight('#c9a6a8','#262033',1.0); scene.add(hemi);
const sunL=new THREE.DirectionalLight('#ffa860',1.6); sunL.position.copy(sunDir).setY(0.18).multiplyScalar(100); scene.add(sunL);
sunL.castShadow=true; sunL.shadow.mapSize.set(isTouch?1024:2048,isTouch?1024:2048); sunL.shadow.bias=-.0004; sunL.shadow.normalBias=.035;
{ const sc=sunL.shadow.camera; sc.left=-26; sc.right=26; sc.top=26; sc.bottom=-26; sc.near=1; sc.far=240; } scene.add(sunL.target); sunL.userData.dir=new THREE.Vector3(0,1,0);
const fillL=new THREE.DirectionalLight('#7b5bb5',0.55); fillL.position.set(-sunDir.x*100,60,-sunDir.z*100); scene.add(fillL);

/* toon ramp */
const ramp=(()=>{const t=new THREE.DataTexture(new Uint8Array([70,150,255]),3,1,THREE.RedFormat);
  t.minFilter=t.magFilter=THREE.NearestFilter; t.needsUpdate=true; return t;})();
const toon=(color,o={})=>new THREE.MeshToonMaterial({color,gradientMap:ramp,...o});
const glowMats=[], poolMats=[], buildMats=[], LAMP={};

/* canvas texture helper */
function canvasTex(w,h,draw,{repeat=false,srgb=true}={}){
  const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c); if(srgb) t.colorSpace=THREE.SRGBColorSpace;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;} t.anisotropy=4; return t;
}
const glowTex=canvasTex(128,128,(g,w)=>{const r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,240,210,.85)');r.addColorStop(.45,'rgba(255,190,110,.25)');r.addColorStop(1,'rgba(255,160,80,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);});
const poolTex=canvasTex(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,200,120,.95)');r.addColorStop(.5,'rgba(255,170,80,.35)');r.addColorStop(1,'rgba(255,150,60,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);});
const blobTex=canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(10,3,8,.75)');r.addColorStop(1,'rgba(10,3,8,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});

/* arc geometry helpers: everything follows the curve of the bay */
function arcGeo(faces,a0,a1,segs){
  const pos=[],nor=[],uv=[],idx=[]; let base=0;
  for(const f of faces){
    for(let i=0;i<=segs;i++){ const th=a0+(a1-a0)*i/segs, s=Math.sin(th), c=Math.cos(th);
      for(let k=0;k<2;k++){ const [r,y]=f.pts[k]; pos.push(r*s,y,r*c);
        if(f.n==='up')nor.push(0,1,0); else if(f.n==='in')nor.push(-s,0,-c); else nor.push(s,0,c);
        uv.push(th*f.um,k); } }
    for(let i=0;i<segs;i++){const a=base+i*2; idx.push(a,a+2,a+1,a+1,a+2,a+3);} base+=(segs+1)*2;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); return g;
}
const arcStrip=(r0,r1,y,a0,a1,segs=220)=>arcGeo([{pts:[[r0,y],[r1,y]],n:'up',um:(r0+r1)/2}],a0,a1,segs);
const arcBox=(r0,r1,y0,y1,a0,a1,segs=220)=>arcGeo([
  {pts:[[r0,y1],[r1,y1]],n:'up',um:(r0+r1)/2},{pts:[[r0,y0],[r0,y1]],n:'in',um:r0},{pts:[[r1,y0],[r1,y1]],n:'out',um:r1}],a0,a1,segs);
function mergeGeos(list){ // tiny non-indexed merge (position+normal)
  const gs=list.map(g=>g.index?g.toNonIndexed():g); let n=0; gs.forEach(g=>n+=g.attributes.position.count);
  const p=new Float32Array(n*3), q=new Float32Array(n*3); let o=0;
  gs.forEach(g=>{p.set(g.attributes.position.array,o*3); q.set(g.attributes.normal.array,o*3); o+=g.attributes.position.count;});
  const m=new THREE.BufferGeometry(); m.setAttribute('position',new THREE.BufferAttribute(p,3)); m.setAttribute('normal',new THREE.BufferAttribute(q,3)); return m;
}
const tmpM=new THREE.Matrix4(), tmpQ=new THREE.Quaternion(), tmpS=new THREE.Vector3(1,1,1), tmpV=new THREE.Vector3(), UP=new THREE.Vector3(0,1,0);

/* ===================== sky ===================== */
const sky=new THREE.Mesh(new THREE.SphereGeometry(1200,48,24),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uSun:{value:sunDir},uTop:{value:new THREE.Color('#150b2b')},uMid:{value:new THREE.Color('#5e1d42')},
    uLow:{value:new THREE.Color('#cf5a4c')},uHor:{value:new THREE.Color('#ffaa5c')},uGlow:{value:new THREE.Color('#ffd590')},uStars:{value:.5},uGlowAmt:{value:1}},
  vertexShader:`varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`uniform vec3 uSun,uTop,uMid,uLow,uHor,uGlow; uniform float uStars,uGlowAmt; varying vec3 vDir;
    float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    void main(){ vec3 d=normalize(vDir); float h=d.y;
      vec3 sh=normalize(vec3(uSun.x,0.,uSun.z)); float az=max(dot(normalize(vec3(d.x,0.,d.z)),sh),0.);
      vec3 col=mix(uHor,uLow,smoothstep(0.,.10,h)); col=mix(col,uMid,smoothstep(.08,.30,h)); col=mix(col,uTop,smoothstep(.26,.8,h));
      vec3 away=mix(mix(uLow,uMid,.55),uMid,smoothstep(0.,.32,h));
      col=mix(away,col,.3+.7*pow(az,1.4));
      float g=max(dot(d,normalize(uSun)),0.);
      col+=uGlow*pow(g,5.)*.6*uGlowAmt*(1.-smoothstep(-.02,.4,h));
      col+=uGlow*pow(g,90.)*.5*uGlowAmt;
      if(h<0.) col=mix(col,uLow*.45,smoothstep(0.,-.06,h));
      float s=step(.9986,hash(floor(d*380.)))*smoothstep(.28,.6,h); col+=vec3(s)*1.3*uStars;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
sky.renderOrder=-10; scene.add(sky);

/* ===================== water ===================== */
const waterMat=new THREE.ShaderMaterial({ fog:true,
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uTime:{value:0},uSun:{value:sunDir},
    uDeep:{value:new THREE.Color('#140b1e')},uNear:{value:new THREE.Color('#221329')},uSky:{value:new THREE.Color('#8e3d48')},uGlow:{value:new THREE.Color('#ffb76a')}}]),
  vertexShader:`varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader:`uniform float uTime; uniform vec3 uSun,uDeep,uNear,uSky,uGlow; varying vec3 vW;
    #include <fog_pars_fragment>
    void main(){ vec3 V=normalize(cameraPosition-vW); float fres=pow(1.-max(V.y,0.),3.);
      float t=uTime;
      float w1=sin(vW.x*.33+vW.z*.17+t*.9), w2=sin(-vW.x*.21+vW.z*.43-t*1.15), w3=sin((vW.x-vW.z)*1.25+t*2.1)*.5, w4=sin((vW.x*.8+vW.z)*2.7-t*2.8)*.25;
      float wv=(w1+w2+w3+w4)/2.75;
      vec3 n=normalize(vec3(wv*.14,1.,(w1-w2)*.11));
      vec3 R=reflect(-V,n); vec3 sh=normalize(vec3(uSun.x,.07,uSun.z));
      float spec=pow(max(dot(R,sh),0.),36.);
      float band=smoothstep(.5,.95,wv);
      float dist=length(cameraPosition.xz-vW.xz);
      vec3 col=mix(uNear,uDeep,smoothstep(20.,260.,dist));
      col=mix(col,uSky,fres*.45);
      col+=uGlow*spec*(.5+band*1.3);
      col+=uGlow*band*.035;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`});
const water=new THREE.Mesh(new THREE.PlaneGeometry(12000,12000,1,1).rotateX(-Math.PI/2),waterMat);
water.position.y=-2.0; scene.add(water);

/* ===================== promenade, seawall, road ===================== */
const pavingTex=canvasTex(256,256,(g,w,h)=>{
  g.fillStyle='#a3a09b';g.fillRect(0,0,w,h);
  for(let i=0;i<2600;i++){const v=150+rand()*40|0; g.fillStyle=`rgba(${v},${v-3},${v-6},.25)`; g.fillRect(rand()*w,rand()*h,2,2);}
  g.strokeStyle='rgba(60,40,40,.45)';g.lineWidth=3; g.strokeRect(1.5,1.5,w-3,h-3);
  g.strokeStyle='rgba(60,40,40,.22)';g.lineWidth=2; g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
},{repeat:true});
pavingTex.repeat.set(1/2.4,(R_KERB-R_PARA)/2.4);
const prom=new THREE.Mesh(arcStrip(R_PARA,R_KERB,0,TH_V0,TH_V1),toon('#ffffff',{map:pavingTex,side:THREE.DoubleSide}));
scene.add(prom);

const concrete=toon('#b9a493',{side:THREE.DoubleSide});
scene.add(new THREE.Mesh(arcBox(119.55,R_PARA,-2.8,0.62,TH_V0,TH_V1),concrete));   // sea wall / parapet
const railPaint=toon('#8a2340',{side:THREE.DoubleSide});
scene.add(new THREE.Mesh(arcBox(119.82,119.98,1.04,1.13,TH_V0,TH_V1),railPaint));  // top rail
scene.add(new THREE.Mesh(arcBox(119.86,119.94,0.84,0.89,TH_V0,TH_V1),railPaint));  // mid rail
{ // rail posts
  const n=Math.floor((TH_V1-TH_V0)*119.9/2.2); const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035,0.035,0.52,6),railPaint,n);
  for(let i=0;i<n;i++){const th=TH_V0+i*2.2/119.9; tmpM.compose(P(119.9,th,0.86),tmpQ.identity(),tmpS.set(1,1,1)); im.setMatrixAt(i,tmpM);} scene.add(im);
}
{ const km=toon('#d6c5b5',{side:THREE.DoubleSide}); for(const [a,b] of [[TH_V0,TH_C-CROSS_H-.003],[TH_C+CROSS_H+.003,TH_V1]]) scene.add(new THREE.Mesh(arcBox(R_KERB,R_KERB+0.32,-0.14,0.13,a,b,120),km)); } // kerb, with a gap at the crossing
const roadTex=canvasTex(512,256,(g,w,h)=>{g.fillStyle='#2c2531';g.fillRect(0,0,w,h);
  for(let i=0;i<4000;i++){const v=40+rand()*25|0; g.fillStyle=`rgba(${v},${v-6},${v+4},.5)`; g.fillRect(rand()*w,rand()*h,2,2);}
  g.fillStyle='rgba(240,225,200,.75)'; g.fillRect(0,4,w,5); g.fillRect(0,h-9,w,5);
  for(const y of [.24,.76]) g.fillRect(0,h*y-3,w*.45,6);
},{repeat:true});
roadTex.repeat.set(1/14,1);
scene.add(new THREE.Mesh(arcStrip(R_KERB+0.32,141,-0.12,TH_V0,TH_V1),toon('#ffffff',{map:roadTex,side:THREE.DoubleSide})));
{ const mm=toon('#6d6a52',{side:THREE.DoubleSide}); for(const [a,b] of [[TH_V0,TH_C-CROSS_H-.003],[TH_C+CROSS_H+.003,TH_V1]]) scene.add(new THREE.Mesh(arcBox(133.9,135.3,-0.12,0.2,a,b,120),mm)); } // median
scene.add(new THREE.Mesh(arcBox(141,147,-0.12,0.1,TH_V0,TH_V1),toon('#8f7f78',{side:THREE.DoubleSide})));
scene.add(new THREE.Mesh(arcStrip(147,215,0.1,TH_V0-.1,TH_V1+.15,120),toon('#2b1a28',{side:THREE.DoubleSide})));
{ // bollards along kerb
  const n=Math.floor((TH_V1-TH_V0)*127.8/3.2); const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09,0.11,0.55,8),toon('#f1e6d6'),n);
  for(let i=0;i<n;i++){const th=TH_V0+(i+.5)*3.2/127.8; const g=Math.abs(th-TH_C)<CROSS_H+.012?0:1; tmpM.compose(P(127.82,th,0.27),tmpQ.identity(),tmpS.set(g,g,g)); im.setMatrixAt(i,tmpM);} scene.add(im);
}

/* tetrapods */
{
  const legs=[]; const dirs=[[0,1,0],[.943,-.333,0],[-.471,-.333,.816],[-.471,-.333,-.816]];
  for(const d of dirs){ const c=new THREE.CylinderGeometry(0.2,0.36,0.95,7).translate(0,0.475,0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,new THREE.Vector3(...d).normalize())); legs.push(c);}
  const geo=mergeGeos(legs); const rows=[[118.7,-1.0],[117.3,-1.45],[115.9,-1.85],[114.6,-2.15]];
  const per=Math.floor((TH_V1-TH_V0)*117/1.75); const im=new THREE.InstancedMesh(geo,toon('#8c7d74'),per*rows.length); let k=0;
  for(const [r,y] of rows) for(let i=0;i<per;i++){ const th=TH_V0+(i+rand()*.6)*1.75/117;
    tmpQ.setFromEuler(new THREE.Euler(rand()*6.3,rand()*6.3,rand()*6.3)); const s=1.0+rand()*.35;
    tmpM.compose(P(r+rand()*.5,th,y+rand()*.3),tmpQ,tmpS.set(s,s,s)); im.setMatrixAt(k++,tmpM);}
  scene.add(im);
}

/* ===================== street lamps: the necklace ===================== */
const lampGeo=(()=>{ const parts=[ new THREE.CylinderGeometry(0.07,0.12,7,8).translate(0,3.5,0),
  new THREE.CylinderGeometry(0.05,0.05,1.5,6).rotateX(Math.PI/2).translate(0,6.95,0.72),
  new THREE.CylinderGeometry(0.05,0.05,0.5,6).rotateX(0.9).translate(0,6.78,0.1),
  new THREE.BoxGeometry(0.42,0.14,0.6).translate(0,6.88,1.45),
  new THREE.CylinderGeometry(0.2,0.24,0.35,10).translate(0,0.17,0)]; return mergeGeos(parts); })();
const lamps=[];
function addLampRow(r,spacing,offset,armIn){ const n=Math.floor((TH_V1-TH_V0)*r/spacing);
  for(let i=0;i<n;i++){ const th=TH_V0+(i+offset)*spacing/r; const yaw=armIn?th+Math.PI:th;
    const bulb=P(r+(armIn?-1.45:1.45),th,6.72); lamps.push({th,r,yaw,bulb}); } }
addLampRow(R_LAMP_A,10,0.5,true); addLampRow(R_LAMP_B,12,0.0,true);
for(let i=lamps.length-1;i>=0;i--){ const L=lamps[i]; if(L.r>130&&Math.abs(L.th-TH_C)<CROSS_H+.012) lamps.splice(i,1); }
for(const sd of [-1,1]) for(let r=153;r<244;r+=14){ const th=TH_C+sd*(STREET_H*r+.25)/r; const yaw=sd>0?th-Math.PI/2:th+Math.PI/2;
  const bulb=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(1.45).add(P(r,th,6.72)); lamps.push({th,r,yaw,bulb,street:true}); }
{
  const im=new THREE.InstancedMesh(lampGeo,toon('#2a1c26'),lamps.length); (LAMP.ims||(LAMP.ims=[])).push(im);
  const glowMat=new THREE.SpriteMaterial({map:glowTex,color:'#ffc56e',blending:THREE.AdditiveBlending,depthWrite:false,fog:false,transparent:true}); glowMat.userData.base=1; glowMats.push(glowMat);
  const poolMat=new THREE.MeshBasicMaterial({map:poolTex,color:'#ffb35c',blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.42}); poolMats.push(poolMat); LAMP.poolMat=poolMat; LAMP.glowMat=glowMat;
  const pools=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),poolMat,lamps.length);
  lamps.forEach((L,i)=>{ tmpQ.setFromAxisAngle(UP,L.yaw); tmpM.compose(P(L.r,L.th,0),tmpQ,tmpS.set(1,1,1)); im.setMatrixAt(i,tmpM);
    const s1=new THREE.Sprite(glowMat); s1.position.copy(L.bulb); s1.scale.setScalar(1.3); scene.add(s1);
    const s2=new THREE.Sprite(glowMat); s2.position.copy(L.bulb); s2.scale.setScalar(4.2); s2.material=glowMat.clone(); s2.material.opacity=.38; s2.material.userData.base=.38; glowMats.push(s2.material); scene.add(s2);
    const gp=L.bulb.clone(); gp.y=L.street?0.13:(L.r>130?0.21:0.025); const s=L.street?13:(L.r>130?8:10.5);
    tmpM.compose(gp,tmpQ.identity(),tmpS.set(s,1,s)); pools.setMatrixAt(i,tmpM); });
  scene.add(im); scene.add(pools);
}
/* lamp reflections on the water: streaks that turn to face the viewer */
const streakTex=canvasTex(32,256,(g,w,h)=>{ const gr=g.createLinearGradient(0,0,0,h);
  gr.addColorStop(0,'rgba(255,190,110,0)');gr.addColorStop(.15,'rgba(255,200,120,.9)');gr.addColorStop(.6,'rgba(255,160,80,.35)');gr.addColorStop(1,'rgba(255,140,60,0)');
  for(let y=0;y<h;y+=6){ g.fillStyle=gr; const ww=w*(.35+.65*Math.abs(Math.sin(y*.37))); g.fillRect((w-ww)/2,y,ww,4);} },{repeat:true});
const streaks=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,-.5),
  new THREE.MeshBasicMaterial({map:streakTex,color:'#ffb060',blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:.75}),lamps.length);
scene.add(streaks);
let wetNow=0;
const wetStreaks=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,-.5),
  new THREE.MeshBasicMaterial({map:streakTex,color:'#ffbf70',blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}),160);
wetStreaks.frustumCulled=false; scene.add(wetStreaks);
function updateWet(){ wetStreaks.material.opacity=.6*wetNow; wetStreaks.visible=wetNow>.02; if(!wetStreaks.visible) return; let n=0;
  for(const L of lamps){ if(n>=wetStreaks.count) break; const gx=L.bulb.x, gz=L.bulb.z; const dx=camera.position.x-gx, dz=camera.position.z-gz, d=Math.hypot(dx,dz); if(d>70) continue;
    tmpQ.setFromAxisAngle(UP,Math.atan2(dx,dz)+Math.PI); tmpM.compose(tmpV.set(gx,(L.r>130&&!L.street)?.215:(L.liv?.035:L.street?.135:.035),gz),tmpQ,tmpS.set(.55,1,clamp(d*.11,1.2,8))); wetStreaks.setMatrixAt(n++,tmpM); }
  wetStreaks.count=n; wetStreaks.instanceMatrix.needsUpdate=true; }
function updateStreaks(t){ updateWet();
  streakTex.offset.y=-t*0.12;
  lamps.forEach((L,i)=>{ if(i>=streaks.count) return; if(L.street){ tmpM.makeScale(0,0,0); streaks.setMatrixAt(i,tmpM); return; } const w=P(117.2,L.th,-1.95); const dx=camera.position.x-w.x, dz=camera.position.z-w.z; const d=Math.hypot(dx,dz);
    tmpQ.setFromAxisAngle(UP,Math.atan2(dx,dz)+Math.PI); const len=clamp(d*.16,3,34), wid=0.5+d*.006;
    tmpM.compose(w,tmpQ,tmpS.set(wid,1,len)); streaks.setMatrixAt(i,tmpM); });
  streaks.instanceMatrix.needsUpdate=true;
}
/* dynamic point-light pool: the closest lamps actually light the scene */
const pool=[]; for(let i=0;i<6;i++){ const l=new THREE.PointLight('#ffb050',30,17,1.5); scene.add(l); pool.push(l); }
function updateLightPool(p){ const s=lamps.map(L=>[L.bulb.distanceToSquared(p),L]).sort((a,b)=>a[0]-b[0]);
  pool.forEach((l,i)=>{ l.position.copy(s[i][1].bulb).add(tmpV.set(0,-0.35,0)); }); }

/* ===================== Art Deco frontage + far shore ===================== */
const winCanvas=(lit)=>canvasTex(512,512,(g,w,h)=>{ const bw=w/8,bh=h/8;
  g.fillStyle=lit?'#000':'#fff'; g.fillRect(0,0,w,h);
  for(let y=0;y<8;y++) for(let x=0;x<8;x++){ const on=rand()<.42; const warm=rand();
    if(!lit){ g.fillStyle='#3a2e3c'; g.fillRect(x*bw+bw*.2,y*bh+bh*.25,bw*.6,bh*.5); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(x*bw,y*bh+bh*.86,bw,bh*.1);}
    else if(on){ g.fillStyle=warm<.75?'#ffbf6a':'#ffe3b0'; g.fillRect(x*bw+bw*.2,y*bh+bh*.25,bw*.6,bh*.5);} } },{repeat:true});
_seed=99; const facadeMap=winCanvas(false); _seed=99; const facadeLit=winCanvas(true);
const decoCols=['#d9c7ab','#c9a39a','#a9bcae','#d6b981','#bfb0c4','#e3d5bf'];
const SHOP_WORDS=['CHAI','IRANI CAFÉ','BOOKS','TAILOR','CHEMIST','VADA PAV','STATIONERY','XEROX','JUICE CENTRE','SWEETS','OPTICIANS','BAKERY','PAAN','HARDWARE'];
const SHOP_COLS=[['#c43a3a','#ffe9b0'],['#1f5f6b','#ffd84a'],['#d6a12a','#2a1220'],['#7c1e37','#ffd48f'],['#2f6a3a','#fff1d0'],['#23356e','#ffd84a']];
const signCache={};
function signTex(word,bg,fg){ const k=word+bg; if(signCache[k]) return signCache[k];
  return signCache[k]=canvasTex(512,128,(c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.lineWidth=6;c.strokeRect(9,9,w-18,h-18);
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='800 72px "Big Shoulders Display", Impact, sans-serif';c.fillText(word,w/2,h/2+4);}); }
function shopfront(g,w,d){ const z=-d/2; const [bg,fg]=SHOP_COLS[(rand()*SHOP_COLS.length)|0];
  const inside=new THREE.Mesh(new THREE.BoxGeometry(w*.86,2.9,.24),new THREE.MeshBasicMaterial({color:rand()<.6?'#ffb86a':'#ffe0a8'})); inside.position.set(0,1.55,z-.02); g.add(inside);
  const shut=new THREE.Mesh(new THREE.BoxGeometry(w*.9,.38,.34),toon('#5a4a50')); shut.position.set(0,3.15,z-.12); g.add(shut);
  const aw=new THREE.Mesh(new THREE.BoxGeometry(w*.9,.1,1.5),toon(bg)); aw.position.set(0,3.4,z-.75); aw.rotation.x=-.28; g.add(aw);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w*.75,9),1.1),new THREE.MeshBasicMaterial({map:signTex(SHOP_WORDS[(rand()*SHOP_WORDS.length)|0],bg,fg)}));
  sign.position.set(0,4.2,z-.1); sign.rotation.y=Math.PI; g.add(sign); }
const DECO_RECS=[];
function building(pos,yaw,w,d,h,col,shop){
  const g=new THREE.Group(); g.position.copy(pos); g.rotation.y=yaw;
  const map=facadeMap.clone(), em=facadeLit.clone(); map.repeat.set(w/30,h/26); em.repeat.copy(map.repeat); map.needsUpdate=em.needsUpdate=true;
  const m=toon(col,{map,emissive:'#ffb35a',emissiveMap:em,emissiveIntensity:1.0}); buildMats.push(m);
  const main=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); main.position.y=h/2; g.add(main);
  const trim=toon('#f4ead8');
  const crown=new THREE.Mesh(new THREE.BoxGeometry(w*.55,2.4,d*.55),trim); crown.position.y=h+1.2; g.add(crown);
  if(rand()<.7){ const fin=new THREE.Mesh(new THREE.BoxGeometry(.9,5.5,.9),trim); fin.position.set(0,h+2.6,-d*.25); g.add(fin); }
  for(let y=3.4;y<h-1;y+=3.4*(rand()<.5?1:2)){ const b=new THREE.Mesh(new THREE.BoxGeometry(w+.4,.22,.7),trim); b.position.set(0,y,-d/2-.2); g.add(b); }
  if(rand()<.55){ const cyl=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.4,h-1.5,20),m); cyl.position.set((rand()<.5?-1:1)*w/2,(h-1.5)/2,-d/2+2.4); g.add(cyl); }
  if(shop){ const n0=g.children.length; shopfront(g,w,d); g.children.slice(n0).forEach(c=>c.userData.shop=true); }
  scene.add(g); DECO_RECS.push({g,pos:pos.clone(),yaw,w,d,h,col}); return g;
}
_seed=4242;
for(let th=TH_V0; th<TH_V1;){ const w=14+rand()*10, h=13+rand()*8, rf=150+rand()*2, d=13+rand()*5, thc=th+w/2/rf, col=decoCols[(rand()*decoCols.length)|0];
  if(Math.abs(thc-TH_C)>(w/2+STREET_H*rf+1)/rf) building(P(rf+d/2,thc),thc,w,d,h,col); th+=(w+1.5+rand()*3)/rf; }
for(let th=TH_V0+.03; th<TH_V1;){ const w=16+rand()*14, h=22+rand()*20, rf=190+rand()*14, thc=th+w/2/rf, col=decoCols[(rand()*decoCols.length)|0];
  if(Math.abs(thc-TH_C)>(w/2+STREET_H*(rf+60)+18)/rf) building(P(rf+8,thc),thc,w,16,h,col); th+=(w+10+rand()*16)/rf; }
/* ---------- the street to Gatehouse Station: shops both sides ---------- */
_seed=777;
for(const sd of [-1,1]) for(let r=172; r<247;){ const w=10+rand()*7, d=12, h=12+rand()*12, rc=r+w/2;
  const th=TH_C+sd*(STREET_H*rc+.6+d/2)/rc; building(P(rc,th), sd>0?th+Math.PI/2:th-Math.PI/2, w,d,h,decoCols[(rand()*decoCols.length)|0],true); r+=w+.5; }
scene.add(new THREE.Mesh(arcStrip(212,266,0.1,TH_C-.1,TH_C+.1,16),toon('#2b1a28',{side:THREE.DoubleSide})));
scene.add(new THREE.Mesh(arcStrip(146.6,253,.12,TH_C-.034,TH_C+.034,12),toon('#6a5a62',{side:THREE.DoubleSide})));
for(const sd of [-1,1]) scene.add(new THREE.Mesh(arcBox(146.6,253,.1,.24,sd>0?TH_C+.034:TH_C-.047,sd>0?TH_C+.047:TH_C-.034,8),toon('#a08f86',{side:THREE.DoubleSide})));
{ // zebra crossing
  const rs=[]; for(let r=128.9;r<141;r+=1.0){ if(r>133.5&&r<135.7) continue; rs.push(r); }
  const im=new THREE.InstancedMesh(new THREE.BoxGeometry(4.6,.03,.5),toon('#f4ede0'),rs.length);
  rs.forEach((r,i)=>{ tmpQ.setFromAxisAngle(UP,TH_C); tmpM.compose(P(r,TH_C,-.1),tmpQ,tmpS.set(1,1,1)); im.setMatrixAt(i,tmpM); }); scene.add(im); }
function blueSign(pos,yaw,l1,l2){ const g=new THREE.Group(); g.position.copy(pos); g.rotation.y=yaw;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.9,8),toon('#3a3a44')); pole.position.y=1.45; g.add(pole);
  const tex=canvasTex(512,200,(c,w,h)=>{c.fillStyle='#1d4f9a';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(10,10,w-20,h-20);
    c.fillStyle='#fff';c.textAlign='center';c.font='800 74px "Big Shoulders Display", Impact, sans-serif';c.fillText(l1,w/2,100);
    c.font='600 32px "DM Sans", sans-serif';c.fillText(l2,w/2,152);});
  const face=new THREE.MeshBasicMaterial({map:tex}), edge=toon('#1d4f9a');
  const sign=new THREE.Mesh(new THREE.BoxGeometry(1.5,.6,.05),[edge,edge,edge,edge,face,face]); sign.position.y=2.6; g.add(sign); scene.add(g); addCol(pos,.2); }
/* ---------- Gatehouse Station station (end of the street) ---------- */
const STATION={pos:P(259,TH_C)};
{ const g=new THREE.Group(); g.position.copy(STATION.pos); g.rotation.y=TH_C;
  const stone=toon('#dccbb0'), trim=toon('#f4ead8'), burg=toon('#7c1e37');
  const main=new THREE.Mesh(new THREE.BoxGeometry(46,15,10),stone); main.position.y=7.5; g.add(main);
  const glow=new THREE.MeshBasicMaterial({color:'#ffc77a'});
  for(let i=-3;i<=3;i++){ const op=new THREE.Mesh(new THREE.BoxGeometry(4.2,5.2,.3),glow); op.position.set(i*5.8,2.7,-5.05); g.add(op);
    const pil=new THREE.Mesh(new THREE.BoxGeometry(1.2,6,.8),trim); pil.position.set(i*5.8+2.9,3,-5.2); g.add(pil); }
  const canopy=new THREE.Mesh(new THREE.BoxGeometry(44,.45,3.2),burg); canopy.position.set(0,6.1,-6.6); canopy.rotation.x=.08; g.add(canopy);
  const boardTex=canvasTex(1024,190,(c,w,h)=>{c.fillStyle='#ffd23a';c.fillRect(0,0,w,h);c.strokeStyle='#111';c.lineWidth=10;c.strokeRect(10,10,w-20,h-20);
    c.fillStyle='#111';c.textAlign='center';c.font='800 104px "Big Shoulders Display", Impact, sans-serif';c.fillText('GATEHOUSE',w/2,112);
    c.font='600 30px "DM Sans", sans-serif';c.fillText('STATION · LOCAL TRAINS',w/2,160);});
  const board=new THREE.Mesh(new THREE.PlaneGeometry(13,2.4),new THREE.MeshBasicMaterial({map:boardTex})); board.position.set(0,9.4,-5.06); board.rotation.y=Math.PI; g.add(board);
  const tower=new THREE.Mesh(new THREE.BoxGeometry(6,9,6),trim); tower.position.set(0,19,0); g.add(tower);
  const clock=new THREE.Mesh(new THREE.CircleGeometry(1.7,28),new THREE.MeshBasicMaterial({color:'#fff3d6'})); clock.position.set(0,20,-3.02); clock.rotation.y=Math.PI; g.add(clock);
  const ledTex=canvasTex(512,128,(c,w,h)=>{c.fillStyle='#120a10';c.fillRect(0,0,w,h);c.fillStyle='#ffb347';c.font='800 48px "Big Shoulders Display", Impact, sans-serif';
    c.textAlign='center';c.fillText('LOCAL LINE',w/2,56);c.font='600 30px "DM Sans", sans-serif';c.fillStyle='#ff8a6a';c.fillText('NEXT TRAIN: COMING SOON',w/2,100);});
  const led=new THREE.Mesh(new THREE.BoxGeometry(4,1,.15),[burg,burg,burg,burg,burg,new THREE.MeshBasicMaterial({map:ledTex})]); led.position.set(-8.5,4.3,-8.5); g.add(led);
  led.rotation.y=Math.PI; const ledPost=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,3.8,8),toon('#2a1a24')); ledPost.position.set(-8.5,1.9,-8.5); g.add(ledPost);
  const pl1=new THREE.PointLight('#ffb35a',40,22,1.4); pl1.position.set(0,4,-9); g.add(pl1);
  STATION.group=g; STATION.keep=[board,led,ledPost]; STATION.board=board; STATION.led=led; STATION.ledPost=ledPost;
  scene.add(g); }
{ // Malabar-style hill closing the far end of the bay, with scattered lights
  const hill=new THREE.Mesh(new THREE.SphereGeometry(80,32,16,0,Math.PI*2,0,Math.PI/2),toon('#2f1832'));
  hill.scale.set(1.7,.55,1.1); hill.position.copy(P(215,2.62,-4)); scene.add(hill);
  const pts=[]; for(let i=0;i<420;i++){ const a=rand()*Math.PI*2, u=Math.sqrt(rand())*.95; const x=Math.cos(a)*u*80*1.7, z=Math.sin(a)*u*80*1.1;
    const y=Math.sqrt(Math.max(0,1-u*u))*80*.55; pts.push(hill.position.x+x,y-4+0.6,hill.position.z+z); }
  const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  scene.add(new THREE.Points(pg,new THREE.PointsMaterial({color:'#ffcf86',size:2.2,sizeAttenuation:false,fog:false})));
}

/* traffic: moving head and tail lights along The Necklace */
const cars=[]; { const N=26; _seed=7;
  for(let i=0;i<N;i++){ const dir=i%2?1:-1; const lane=dir>0?(129.8+(i%4<2?0:2.1)):(136.6+(i%4<2?0:2.1));
    cars.push({th:TH_V0+rand()*(TH_V1-TH_V0),r:lane,dir,v:(9+rand()*6)}); } }
const carBody=new THREE.InstancedMesh(new THREE.BoxGeometry(1.7,.75,4.0).translate(0,-.2,0),toon('#1c1a1f'),cars.length);
const carCab=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,.55,2.1).translate(0,.42,-.2),toon('#f2c230'),cars.length); scene.add(carCab);
const carHead=new THREE.InstancedMesh(new THREE.BoxGeometry(1.6,.22,.1),new THREE.MeshBasicMaterial({color:'#fff3d6'}),cars.length);
const carTail=new THREE.InstancedMesh(new THREE.BoxGeometry(1.6,.2,.1),new THREE.MeshBasicMaterial({color:'#ff3a3a'}),cars.length);
scene.add(carBody,carHead,carTail);
let carWait=0;
function updateCars(dt){ const pp=polar(pl.pos); const onRoad=pp.r>R_KERB-.4&&pp.r<141.6&&Math.abs(pp.th-TH_C)<CROSS_H+.02; let waiting=null;
  cars.forEach(c=>{ if(c.cur===undefined)c.cur=c.v; const d=angDiff(c.th,TH_C)*c.dir*c.r; let want=c.v;
    if(onRoad&&d>4&&d<20) want=0;
    for(const o of cars){ if(o!==c&&o.r===c.r){ const gap=angDiff(c.th,o.th)*c.dir*c.r; if(gap>0&&gap<7.5) want=Math.min(want,o.cur*.8); } }
    c.cur=approach(c.cur,want,(want<c.cur?14:4)*dt); if(want===0&&c.cur<.4) waiting=c;
    c.th+=c.dir*c.cur*dt/c.r; if(c.th>TH_V1)c.th=TH_V0; if(c.th<TH_V0)c.th=TH_V1; });
  if(waiting){ carWait+=dt; if(carWait>2.4){ carWait=-3-Math.random()*4; audio.horn(.05); bam('HONK!',P(waiting.r,waiting.th,2.2),'honk',4,true); } } else carWait=0;
  cars.forEach((c,i)=>{
  const yaw=c.th+Math.PI/2+(c.dir<0?Math.PI:0); tmpQ.setFromAxisAngle(UP,yaw); const p=P(c.r,c.th,0.62);
  tmpM.compose(p,tmpQ,tmpS.set(1,1,1)); carBody.setMatrixAt(i,tmpM); carCab.setMatrixAt(i,tmpM);
  const f=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  tmpM.compose(tmpV.copy(p).addScaledVector(f,2.12).setY(.55),tmpQ,tmpS); carHead.setMatrixAt(i,tmpM);
  tmpM.compose(tmpV.copy(p).addScaledVector(f,-2.12).setY(.62),tmpQ,tmpS); carTail.setMatrixAt(i,tmpM); });
  carCab.instanceMatrix.needsUpdate=carBody.instanceMatrix.needsUpdate=carHead.instanceMatrix.needsUpdate=carTail.instanceMatrix.needsUpdate=true; }

/* ===================== props + colliders ===================== */
const colliders=[]; // {x,z,r}
const addCol=(v,r)=>colliders.push({x:v.x,z:v.z,r});
blueSign(P(127.45,TH_C-CROSS_H-.006),TH_C-Math.PI/2+.9,'GATEHOUSE','Station · cross here →');

lamps.forEach(L=>{ if(L.street || (L.r<130 && L.th>TH_MIN-.05 && L.th<TH_MAX+.05)) addCol(P(L.r,L.th),0.24); });

function palm(pos,h,lean){
  const g=new THREE.Group(); g.position.copy(pos); const trunk=toon('#4a3326'), leaf=toon('#2c4a3a',{side:THREE.DoubleSide});
  let y=0,x=0; const n=7; for(let i=0;i<n;i++){ const sh=h/n; const c=new THREE.Mesh(new THREE.CylinderGeometry(.13-i*.008,.16-i*.008,sh*1.04,7),trunk);
    const nx=lean*Math.pow((i+1)/n,2)*h*.25; c.position.set((x+nx)/2,y+sh/2,0); c.rotation.z=-Math.atan2(nx-x,sh); g.add(c); x=nx; y+=sh; }
  for(let i=0;i<8;i++){ const lg=new THREE.PlaneGeometry(.55,2.8,1,6); const p=lg.attributes.position;
    for(let k=0;k<p.count;k++){ const yy=p.getY(k)+1.4; p.setZ(k,-yy*yy*.11); p.setX(k,p.getX(k)*(1-Math.abs(yy-1.2)/1.8)); p.setY(k,yy);} lg.computeVertexNormals();
    const l=new THREE.Mesh(lg,leaf); l.position.set(x,y,0); l.rotation.set(-1.05,i*Math.PI/4+.2,0,'YXZ'); g.add(l);}
  scene.add(g); return g;
}
_seed=31;
for(const th of [-0.285,-0.05,0.2,0.37]){ const p=P(127.25,th); palm(p,6.2+rand()*1.6,.6); addCol(p,0.26); }
for(let th=TH_V0+.02;th<TH_V1;th+=22/R_LAMP_B) if(Math.abs(th+.04-TH_C)>.035) palm(P(R_LAMP_B,th+.04,0.2),6+rand()*2.5,rand()-.5);

/* planters at each end of the playable stretch (bougainvillea) */
function planter(p,yaw){ const g=new THREE.Group(); g.position.copy(p); g.rotation.y=yaw;
  const box=new THREE.Mesh(new THREE.BoxGeometry(2.2,.7,1),toon('#7c1e37')); box.position.y=.35; g.add(box);
  const fl=toon('#c43a78'), lf=toon('#3c5a3a');
  for(let i=0;i<14;i++){ const s=new THREE.Mesh(new THREE.IcosahedronGeometry(.22+rand()*.16,0),rand()<.65?fl:lf); s.position.set((rand()-.5)*2,.8+rand()*.45,(rand()-.5)*.7); g.add(s);} scene.add(g);
  for(const dx of [-.75,0,.75]){ addCol(tmpV.set(dx,0,0).applyAxisAngle(UP,yaw).add(p),.62); } }
for(const th of [TH_MIN-.012,TH_MAX+.012]) for(const r of [121.4,124.0,126.6]) planter(P(r,th),th+Math.PI/2);

/* The Necklace street sign near spawn */
{ const th=TH_SPAWN+.035, p=P(127.0,th); const g=new THREE.Group(); g.position.copy(p); g.rotation.y=th-Math.PI/2+0.9;
  { const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.9,8),toon('#3a3a44')); pole.position.y=1.45; g.add(pole); }
  const tex=canvasTex(512,200,(c,w,h)=>{c.fillStyle='#1d4f9a';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(10,10,w-20,h-20);
    c.fillStyle='#fff';c.textAlign='center';c.font='800 78px "Big Shoulders Display", Impact, sans-serif';c.fillText('THE NECKLACE',w/2,104);
    c.font='600 30px "DM Sans", sans-serif';c.fillText('Bay Promenade',w/2,152);});
  const sign=new THREE.Mesh(new THREE.BoxGeometry(1.5,.6,.05),[toon('#1d4f9a'),toon('#1d4f9a'),toon('#1d4f9a'),toon('#1d4f9a'),new THREE.MeshBasicMaterial({map:tex}),new THREE.MeshBasicMaterial({map:tex})]);
  sign.position.y=2.6; g.add(sign); scene.add(g); addCol(p,.2); }

/* corn cart (bhutta) with glowing coals */
{ const th=-0.075, p=P(126.1,th); const g=new THREE.Group(); g.position.copy(p); g.rotation.y=th+Math.PI/2;
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.6,.7,.9),toon('#2f6a6a')); body.position.y=.75; g.add(body);
  const coal=new THREE.Mesh(new THREE.BoxGeometry(.7,.12,.5),new THREE.MeshBasicMaterial({color:'#ff6a2a'})); coal.position.set(.3,1.16,0); g.add(coal);
  for(const x of [-.6,.6]){ const wh=new THREE.Mesh(new THREE.TorusGeometry(.28,.05,6,14),toon('#222')); wh.position.set(x,.3,.47); g.add(wh); }
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1.6,6),toon('#333')); pole.position.set(-.4,1.9,0); g.add(pole);
  const um=new THREE.Mesh(new THREE.ConeGeometry(1.2,.5,10,1,true),toon('#c8962a',{side:THREE.DoubleSide})); um.position.set(-.4,2.7,0); g.add(um);
  const emb=new THREE.PointLight('#ff7a30',4,4,2); emb.position.set(.3,1.5,0); g.add(emb);
  scene.add(g); addCol(p,1.0); }

/* ---------- The sea-facing bench ---------- */
const BENCH={th:TH_BENCH, r:121.62}; BENCH.pos=P(BENCH.r,BENCH.th); BENCH.yaw=BENCH.th+Math.PI; // faces the sea
{ const g=new THREE.Group(); g.position.copy(BENCH.pos); g.rotation.y=BENCH.yaw;
  const stone=toon('#cdb9a6'), wood=toon('#7c1e37');
  const seat=new THREE.Mesh(new THREE.BoxGeometry(1.9,.1,.46),stone); seat.position.y=.42; g.add(seat);
  for(const x of [-.75,.75]){ const leg=new THREE.Mesh(new THREE.BoxGeometry(.14,.4,.42),stone); leg.position.set(x,.2,0); g.add(leg);}
  for(let i=0;i<3;i++){ const s=new THREE.Mesh(new THREE.BoxGeometry(1.9,.09,.04),wood); s.position.set(0,.62+i*.13,-.24); s.rotation.x=-.12; g.add(s);}
  for(const x of [-.82,.82]){ const p=new THREE.Mesh(new THREE.BoxGeometry(.07,.5,.06),toon('#3a2a30')); p.position.set(x,.7,-.25); g.add(p);}
  scene.add(g); BENCH.group=g;
  for(const dx of [-.62,0,.62]) addCol(tmpV.set(dx,0,-.02).applyAxisAngle(UP,BENCH.yaw).add(BENCH.pos),.34);
}
BENCH.approach=P(120.86,BENCH.th); // standing spot between bench and railing

/* ---------- Departures entrance ---------- */
const GATE={th:TH_GATE}; GATE.pos=P(121.95,GATE.th); GATE.yaw=GATE.th-Math.PI/2+0.62; // front faces back down the promenade, toward spawn
const gateParts={};
{ const g=new THREE.Group(); g.position.copy(GATE.pos); g.rotation.y=GATE.yaw; GATE.group=g;
  const burg=toon('#7c1e37'), cream=toon('#efe1c8'), dark=toon('#24131d');
  const base=new THREE.Mesh(new THREE.BoxGeometry(4.6,.16,2.8),cream); base.position.set(0,.08,-.2); g.add(base);
  for(const x of [-1.95,1.95]){ const pil=new THREE.Mesh(new THREE.BoxGeometry(.6,3.7,.7),burg); pil.position.set(x,1.85,.3); g.add(pil);
    const strip=new THREE.Mesh(new THREE.BoxGeometry(.1,3.1,.02),new THREE.MeshBasicMaterial({color:'#ffc26b'})); strip.position.set(x,1.85,.66); g.add(strip);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(.8,.3,.9),cream); cap.position.set(x,3.85,.3); g.add(cap); }
  const lint=new THREE.Mesh(new THREE.BoxGeometry(4.8,.95,.8),burg); lint.position.set(0,4.15,.3); g.add(lint);
  for(let i=0;i<3;i++){ const st=new THREE.Mesh(new THREE.BoxGeometry(3.2-i*.9,.36,.6),i%2?burg:cream); st.position.set(0,4.8+i*.36,.25); g.add(st);}
  const signTex=canvasTex(1024,200,(c,w,h)=>{ c.fillStyle='#5a1027';c.fillRect(0,0,w,h);
    c.fillStyle='#ffc26b';c.textAlign='center';c.textBaseline='middle';c.font='800 132px "Big Shoulders Display", Impact, sans-serif';
    c.fillText('DEPARTURES',w/2-40,h/2+8);
    c.save(); c.translate(w-120,h/2); c.rotate(-.6); c.beginPath(); // simple plane glyph
    c.moveTo(0,-56);c.lineTo(10,-20);c.lineTo(52,6);c.lineTo(52,18);c.lineTo(10,6);c.lineTo(8,36);c.lineTo(22,48);c.lineTo(22,56);c.lineTo(0,48);
    c.lineTo(-22,56);c.lineTo(-22,48);c.lineTo(-8,36);c.lineTo(-10,6);c.lineTo(-52,18);c.lineTo(-52,6);c.lineTo(-10,-20);c.closePath();c.fill(); c.restore(); });
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.5,.88),new THREE.MeshBasicMaterial({map:signTex,toneMapped:false})); sign.position.set(0,4.15,.71); g.add(sign);
  const back=new THREE.Mesh(new THREE.BoxGeometry(3.4,3.5,.25),dark); back.position.set(0,1.85,-1.35); g.add(back);
  for(const x of [-1.75,1.75]){ const side=new THREE.Mesh(new THREE.BoxGeometry(.2,3.5,1.7),dark); side.position.set(x,1.85,-.55); g.add(side);}
  const roof=new THREE.Mesh(new THREE.BoxGeometry(3.6,.2,1.9),dark); roof.position.set(0,3.65,-.5); g.add(roof);
  const glowTexV=canvasTex(64,256,(c,w,h)=>{const gr=c.createLinearGradient(0,h,0,0);gr.addColorStop(0,'#ffd08a');gr.addColorStop(1,'#ff8a3c');c.fillStyle=gr;c.fillRect(0,0,w,h);});
  const inner=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.3),new THREE.MeshBasicMaterial({map:glowTexV,toneMapped:false})); inner.position.set(0,1.8,-1.2); g.add(inner);
  const glass=new THREE.MeshStandardMaterial({color:'#ffd9a0',transparent:true,opacity:.35,roughness:.1,metalness:.1,emissive:'#ff9a40',emissiveIntensity:.35});
  gateParts.doors=[];
  for(const s of [-1,1]){ const d=new THREE.Mesh(new THREE.BoxGeometry(1.62,3.1,.06),glass); d.position.set(s*.81,1.72,.15); g.add(d);
    const fr=new THREE.Mesh(new THREE.BoxGeometry(.06,3.1,.08),toon('#c9a24a')); fr.position.set(s*.78,0,0); d.add(fr); gateParts.doors.push({m:d,s}); }
  // flip board
  const boardC=document.createElement('canvas'); boardC.width=512; boardC.height=256;
  const boardTex=new THREE.CanvasTexture(boardC); boardTex.colorSpace=THREE.SRGBColorSpace;
  gateParts.drawBoard=(status)=>{ const c=boardC.getContext('2d'); c.fillStyle='#120a10';c.fillRect(0,0,512,256);
    c.font='600 26px "DM Sans", monospace'; c.textBaseline='top';
    const row=(y,a,b,col)=>{c.fillStyle='rgba(255,194,107,.55)';c.fillText(a,22,y);c.fillStyle=col||'#ffc26b';c.font='800 40px "Big Shoulders Display", Impact, sans-serif';c.fillText(b,22,y+28);c.font='600 26px "DM Sans", monospace';};
    row(16,'DESTINATION','GREYFIELD · GRF'); row(98,'THEN BY ROAD','RIVERLIGHT DOCKS'); row(180,'STATUS',status,'#ff8a6a'); boardTex.needsUpdate=true; };
  gateParts.drawBoard('GATE NOT OPEN YET');
  const bpost=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.9,8),dark); bpost.position.set(2.85,.95,.9); g.add(bpost);
  const board=new THREE.Mesh(new THREE.BoxGeometry(1.5,.78,.1),[dark,dark,dark,dark,new THREE.MeshBasicMaterial({map:boardTex,toneMapped:false}),dark]);
  board.position.set(2.85,2.2,.9); board.rotation.y=-.35; g.add(board);
  // beacon so it reads from spawn
  const beamTex=canvasTex(16,256,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(255,190,110,0)');gr.addColorStop(1,'rgba(255,180,100,.28)');c.fillStyle=gr;c.fillRect(0,0,w,h);});
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,1.1,26,24,1,true),new THREE.MeshBasicMaterial({map:beamTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  beam.position.set(0,18.4,-.3); g.add(beam);
  const gl=new THREE.PointLight('#ffb35a',16,12,1.4); gl.position.set(0,2.4,1.4); g.add(gl); gateParts.light=gl;
  GATE.keep=[sign,inner,beam,board,bpost,...gateParts.doors.map(d=>d.m)];
  scene.add(g);
  const toW=(x,z)=>new THREE.Vector3(x,0,z).applyAxisAngle(UP,GATE.yaw).add(GATE.pos);
  for(const x of [-1.9,-.95,0,.95,1.9]) addCol(toW(x,-.35),.72);
  addCol(toW(2.85,.9),.25);
  GATE.approach=toW(0,2.05); GATE.front=new THREE.Vector3(0,0,1).applyAxisAngle(UP,GATE.yaw); GATE.toW=toW;
}

/* waypoint markers */
const markerMat=new THREE.MeshBasicMaterial({color:'#ffc66e',toneMapped:false});
const markers=[{obj:new THREE.Mesh(new THREE.OctahedronGeometry(.16),markerMat),at:BENCH.pos.clone().setY(1.55),id:'bench'},
               {obj:new THREE.Mesh(new THREE.OctahedronGeometry(.35),markerMat),at:GATE.pos.clone().setY(6.6),id:'gate'}];
markers.forEach(m=>{m.obj.position.copy(m.at); m.obj.scale.y=1.6; scene.add(m.obj);});

/* ===================== the character (stand-in) ===================== */
function buildCharacter(){
  const C=CONFIG.character;
  const M={skin:toon(C.skin),hair:toon(C.hair),beard:toon(C.beard,{side:THREE.DoubleSide}),shirt:toon(C.shirt),trousers:toon(C.trousers),
    shoe:toon(C.shoe),sole:toon('#3b3030'),silver:toon('#cdd2d8'),silverHi:toon('#eef1f4'),cushion:toon('#2b2b30'),
    leather:toon(C.leather),leatherDark:toon(C.leatherDark),brass:toon('#d1a64b'),strap:toon(C.strap),eye:new THREE.MeshBasicMaterial({color:'#140c0a'})};
  const OL=new THREE.MeshBasicMaterial({color:'#170911',side:THREE.BackSide});
  const ol=(m,s=1.07)=>{const o=new THREE.Mesh(m.geometry,OL); o.scale.setScalar(s); m.add(o); return m;};
  const mk=(geo,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); return m;};
  const grp=(parent,x=0,y=0,z=0)=>{const g=new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g;};
  const J={}; const root=new THREE.Group();
  J.hips=grp(root,0,0.89,0);
  const pelvis=mk(new THREE.CapsuleGeometry(.135,.06,6,14),M.trousers); pelvis.scale.set(1.12,1,.78); J.hips.add(ol(pelvis,1.06));
  J.spine=grp(J.hips,0,.05,0); J.chest=grp(J.spine,0,.20,0);
  const torso=mk(new THREE.CapsuleGeometry(.15,.2,6,16),M.shirt); torso.scale.set(1.12,1,.74); J.chest.add(ol(torso,1.05));
  const collar=mk(new THREE.CylinderGeometry(.068,.08,.05,12),M.shirt,0,.235,0); J.chest.add(collar);
  J.neck=grp(J.chest,0,.26,0); J.neck.add(mk(new THREE.CylinderGeometry(.045,.05,.1,10),M.skin,0,.03,0));
  J.head=grp(J.neck,0,.09,0);
  const head=mk(new THREE.SphereGeometry(.105,24,18),M.skin,0,.03,0); head.scale.set(.9,1.12,1); J.head.add(ol(head,1.06));
  for(const s of [-1,1]){ J.head.add(mk(new THREE.SphereGeometry(.014,8,6),M.eye,s*.034,.042,.09));
    const brow=mk(new THREE.BoxGeometry(.042,.011,.012),M.hair,s*.035,.07,.094); brow.rotation.z=s*.12; J.head.add(brow);
    const ear=mk(new THREE.SphereGeometry(.025,8,8),M.skin,s*.094,.025,0); ear.scale.set(.5,1,.8); J.head.add(ear); }
  const nose=mk(new THREE.ConeGeometry(.017,.045,8),M.skin,0,.018,.104); nose.rotation.x=Math.PI/2; J.head.add(nose);
  const beard=mk(new THREE.SphereGeometry(.109,28,14,0.12,Math.PI-0.24,1.86,1.05),M.beard,0,.03,0); beard.scale.set(.95,1.14,1.05); J.head.add(beard);
  for(const sx of [-1,1]){ const sb=mk(new THREE.SphereGeometry(.109,10,10,sx>0?0.02:Math.PI-0.42,0.4,1.25,0.75),M.beard,0,.03,0); sb.scale.set(.95,1.14,1.05); J.head.add(sb); }
  const chin=mk(new THREE.SphereGeometry(.06,14,10),M.beard,0,-.072,.052); chin.scale.set(1.25,.95,1.0); J.head.add(ol(chin,1.08));
  const mous=mk(new THREE.CapsuleGeometry(.012,.052,4,8),M.beard,0,-.016,.1); mous.rotation.z=Math.PI/2; J.head.add(mous);
  // curls: icosahedra packed over the scalp (tight, voluminous)
  { const dirs=[]; const N=230; for(let i=0;i<N;i++){ const y=1-2*(i+.5)/N, r=Math.sqrt(1-y*y), a=i*2.39996; const d=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
      const ok=(d.z>0.35)? d.y>0.42 : (d.z>-0.25? d.y>0.02 : d.y>-0.42); if(ok) dirs.push(d); }
    const geo=new THREE.IcosahedronGeometry(.031,0); const im=new THREE.InstancedMesh(geo,M.hair,dirs.length), imo=new THREE.InstancedMesh(geo,OL,dirs.length);
    dirs.forEach((d,i)=>{ const p=new THREE.Vector3(d.x*.098*.9,d.y*.112*1.12,d.z*.103).multiplyScalar(1.08).add(new THREE.Vector3(0,.03+.012,0));
      const s=.85+rand()*.45; tmpQ.setFromEuler(new THREE.Euler(rand()*6,rand()*6,rand()*6));
      tmpM.compose(p,tmpQ,tmpS.set(s,s,s)); im.setMatrixAt(i,tmpM); tmpM.compose(p,tmpQ,tmpS.set(s*1.28,s*1.28,s*1.28)); imo.setMatrixAt(i,tmpM); });
    J.head.add(im,imo); }
  // AirPods Max resting around the neck
  { const band=mk(new THREE.TorusGeometry(.102,.013,8,30,Math.PI*1.22).rotateX(Math.PI/2).rotateY(Math.PI*1.11),M.silver,0,.262,-.012); band.rotation.x=.42; J.chest.add(band);
    for(const s of [-1,1]){ const cup=mk(new THREE.CapsuleGeometry(.034,.028,4,14),M.silver,s*.1,.232,.092); cup.scale.set(1,1,.62); cup.rotation.set(-1.05,s*.55,0);
      const cush=mk(new THREE.CapsuleGeometry(.03,.024,4,12),M.cushion,0,0,-.022); cush.scale.set(.95,.95,.5); cup.add(cush);
      const cap=mk(new THREE.CapsuleGeometry(.026,.02,4,10),M.silverHi,0,0,.022); cap.scale.set(1,1,.3); cup.add(cap);
      J.chest.add(ol(cup,1.1)); } }
  // crossbody strap
  { const front=new THREE.CatmullRomCurve3([new THREE.Vector3(-.15,.25,.03),new THREE.Vector3(-.09,.14,.118),new THREE.Vector3(.06,-.04,.122),new THREE.Vector3(.17,-.2,.08),new THREE.Vector3(.215,-.25,.035)]);
    const back=new THREE.CatmullRomCurve3([new THREE.Vector3(-.15,.25,.03),new THREE.Vector3(-.14,.22,-.07),new THREE.Vector3(.02,0,-.118),new THREE.Vector3(.17,-.2,-.07),new THREE.Vector3(.215,-.25,.0)]);
    J.chest.add(new THREE.Mesh(new THREE.TubeGeometry(front,24,.011,5),M.strap), new THREE.Mesh(new THREE.TubeGeometry(back,24,.011,5),M.strap)); }
  // arms
  for(const [k,s] of [['L',1],['R',-1]]){
    const sh=J['sh'+k]=grp(J.chest,s*.215,.19,0);
    const ua=mk(new THREE.CapsuleGeometry(.052,.17,4,10),M.shirt,0,-.13,0); sh.add(ol(ua,1.07));
    const el=J['el'+k]=grp(sh,0,-.27,0);
    el.add(mk(new THREE.CylinderGeometry(.053,.05,.05,10),M.shirt,0,-.005,0));
    el.add(ol(mk(new THREE.CapsuleGeometry(.042,.15,4,10),M.skin,0,-.11,0),1.08));
    const hand=mk(new THREE.SphereGeometry(.046,10,8),M.skin,0,-.25,.004); hand.scale.set(.82,1.15,.66); el.add(ol(hand,1.1)); J['hand'+k]=hand;
  }
  // legs
  for(const [k,s] of [['L',1],['R',-1]]){
    const hp=J['hip'+k]=grp(J.hips,s*.088,-.03,0);
    hp.add(ol(mk(new THREE.CapsuleGeometry(.072,.27,4,10),M.trousers,0,-.2,0),1.06));
    const kn=J['kn'+k]=grp(hp,0,-.41,0);
    kn.add(ol(mk(new THREE.CapsuleGeometry(.058,.27,4,10),M.trousers,0,-.2,0),1.07));
    const an=J['an'+k]=grp(kn,0,-.385,0);
    const shoe=mk(new THREE.CapsuleGeometry(.05,.13,4,10),M.shoe,0,-.03,.045); shoe.rotation.x=Math.PI/2; shoe.scale.set(1.05,1,.82); an.add(ol(shoe,1.09));
    const sole=mk(new THREE.BoxGeometry(.1,.018,.22),M.sole,0,-.068,.045); an.add(sole);
  }
  // leather travel purse on the left hip
  J.purse=grp(J.hips,.205,.0,.03);
  const pb=J.purseBody=grp(J.purse,.035,-.125,0);
  pb.add(ol(mk(new THREE.BoxGeometry(.055,.16,.21),M.leather),1.05));
  for(const z of [-.098,.098]) pb.add(mk(new THREE.CylinderGeometry(.028,.028,.16,10),M.leather,0,0,z));
  const flapP=J.flap=grp(pb,.03,.078,0);
  const flap=mk(new THREE.BoxGeometry(.012,.11,.22),M.leatherDark,0,-.055,0); flapP.add(flap);
  flapP.add(mk(new THREE.BoxGeometry(.01,.03,.036),M.brass,.008,-.09,0));
  flapP.add(mk(new THREE.BoxGeometry(.003,.004,.19),toon('#c9a27a'),.0075,-.015,0));
  root.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; } });
  return {root,J};
}
const hero=buildCharacter(); scene.add(hero.root);
// rest pose of every joint, used to bind the Blender-built mesh to this skeleton
const REST=new Map(); for(const [k,o] of Object.entries(hero.J)) if(o.isGroup) REST.set(k,{p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()});
const blob=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false}));
scene.add(blob);

/* The Necklace notebook (appears from the purse) */
const notebook=(()=>{ const g=new THREE.Group(); const cover=toon('#6f1a32'); const W=.3,H=.4;
  const coverTex=canvasTex(300,400,(c,w,h)=>{c.fillStyle='#6f1a32';c.fillRect(0,0,w,h);c.fillStyle='#e9d6b8';c.fillRect(30,70,w-60,150);
    c.strokeStyle='#6f1a32';c.lineWidth=2;c.strokeRect(38,78,w-76,134);c.fillStyle='#4a0f22';c.textAlign='center';
    c.font='800 40px "Big Shoulders Display", Impact, sans-serif';c.fillText('NOTEBOOK',w/2,128);c.font='600 22px "DM Sans", sans-serif';
    c.fillText('BSc AI & ML',w/2,162);c.fillText('Coursework',w/2,192);c.fillStyle='#ffb347';c.fillRect(0,h-60,w,10);});
  const pageTex=canvasTex(300,400,(c,w,h)=>{c.fillStyle='#fbf3e2';c.fillRect(0,0,w,h);c.strokeStyle='#c9d4e6';c.lineWidth=2;
    for(let y=60;y<h;y+=26){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();} c.strokeStyle='#c0405c';c.beginPath();c.moveTo(40,0);c.lineTo(40,h);c.stroke();
    c.fillStyle='#6f1a32';c.font='600 21px "DM Sans", sans-serif';c.fillText('Pages waiting for',54,105);c.fillText('Siddique’s coursework',54,131);});
  const back=new THREE.Mesh(new THREE.BoxGeometry(W,H,.012),cover); g.add(back);
  const pages=new THREE.Mesh(new THREE.BoxGeometry(W*.96,H*.96,.024),[toon('#f3e7cf'),toon('#f3e7cf'),toon('#f3e7cf'),toon('#f3e7cf'),new THREE.MeshBasicMaterial({map:pageTex}),toon('#f3e7cf')]);
  pages.position.z=.018; g.add(pages);
  const hinge=new THREE.Group(); hinge.position.set(-W/2,0,.036); g.add(hinge);
  const front=new THREE.Mesh(new THREE.BoxGeometry(W,H,.012),[cover,cover,cover,cover,new THREE.MeshBasicMaterial({map:coverTex}),cover]); front.position.x=W/2; hinge.add(front);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:'#ffcf80',blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.0}));
  halo.scale.setScalar(1.4); halo.position.z=-.05; g.add(halo);
  g.visible=false; scene.add(g); return {g,hinge,halo}; })();


/* ===================== people of The Necklace ===================== */
const NPC_STYLES=[{shirt:'#2f7f86',pants:'#2b2a33',skin:'#8a5a3e',hair:'#16100d'},{shirt:'#e1b83f',pants:'#3a3340',skin:'#a8714f',hair:'#1b120e'},
  {shirt:'#f2ece0',pants:'#5a4b3d',skin:'#7a4b32',hair:'#120c0a',kurta:true},{shirt:'#b2304a',pants:'#22202a',skin:'#9b6646',hair:'#2a1a12'},
  {shirt:'#5a5fae',pants:'#2b2a33',skin:'#8e5d40',hair:'#100b09'},{shirt:'#e98a3b',pants:'#e98a3b',skin:'#a06a4a',hair:'#140e0b',kurta:true,long:true},
  {shirt:'#3e7a4a',pants:'#2d2a30',skin:'#86553b',hair:'#1a120e'},{shirt:'#c95a8a',pants:'#2a2430',skin:'#94603f',hair:'#120c0a',kurta:true,long:true}];
function makeNPC(st,scale){
  const root=new THREE.Group(), J={};
  const mk=(geo,mat,x,y,z,p)=>{const o=new THREE.Mesh(geo,mat); o.position.set(x,y,z); p.add(o); return o;};
  const grp=(p,x,y,z)=>{const g=new THREE.Group(); g.position.set(x,y,z); p.add(g); return g;};
  const shirt=toon(st.shirt), pants=toon(st.pants), skin=toon(st.skin), hair=toon(st.hair), shoe=toon('#2a2226');
  J.hips=grp(root,0,.92,0); mk(new THREE.CapsuleGeometry(.13,.05,4,10),pants,0,0,0,J.hips).scale.set(1.1,1,.8);
  J.chest=grp(J.hips,0,.24,0); const tor=mk(new THREE.CapsuleGeometry(.145,st.kurta?.42:.22,4,12),shirt,0,st.kurta?-.08:.02,0,J.chest); tor.scale.set(1.08,1,.75);
  J.head=grp(J.chest,0,.36,0); mk(new THREE.SphereGeometry(.1,14,10),skin,0,0,0,J.head).scale.set(.92,1.1,1);
  const hc=mk(new THREE.SphereGeometry(.108,14,8,0,Math.PI*2,0,st.long?2.25:1.35),hair,0,.015,-.008,J.head); hc.scale.set(.95,1.12,1.04);
  for(const [k,sg] of [['L',1],['R',-1]]){
    J['sh'+k]=grp(J.chest,sg*.2,.2,0); mk(new THREE.CapsuleGeometry(.045,.42,4,8),shirt,0,-.25,0,J['sh'+k]); mk(new THREE.SphereGeometry(.042,8,6),skin,0,-.52,0,J['sh'+k]);
    J['hp'+k]=grp(J.hips,sg*.085,-.03,0); mk(new THREE.CapsuleGeometry(.065,.28,4,8),pants,0,-.2,0,J['hp'+k]);
    J['kn'+k]=grp(J['hp'+k],0,-.42,0); mk(new THREE.CapsuleGeometry(.055,.3,4,8),pants,0,-.2,0,J['kn'+k]); mk(new THREE.BoxGeometry(.09,.06,.2),shoe,0,-.42,.04,J['kn'+k]); }
  root.scale.setScalar(scale); scene.add(root); return {root,J};
}
const npcs=[]; _seed=2024;
function addNPC(o){ const st=NPC_STYLES[o.style%NPC_STYLES.length]; const n=Object.assign({phase:rand()*6,anim:0,cur:0,pos:new THREE.Vector3(),yaw:o.face||0,s:o.s0??rand(),dir:1,wait:0},o,makeNPC(st,o.scale||(.95+rand()*.12)));
  if(o.at){ n.pos.copy(o.at); addCol(o.at,.3); } else n.pos.copy(npcPos(n,n.s));
  if(o.at) npcStatic.push(n); else npcs.push(n); return n; }
const npcStatic=[];
function npcPos(n,s){ if(n.kind==='line') return n.A.clone().lerp(n.B,s); return n.kind==='arc'?P(n.r,lerp(n.t0,n.t1,s)):P(lerp(n.r0,n.r1,s),n.th); }
// strollers and a jogger on the promenade (paths chosen to clear the bench, gate, cart and lamps)
addNPC({kind:'arc',r:125.2,t0:-.33,t1:.4,v:1.2,style:0});
addNPC({kind:'arc',r:122.7,t0:-.33,t1:.02,v:1.3,style:5,s0:.45});
addNPC({kind:'arc',r:124.0,t0:-.33,t1:.0,v:1.05,style:1,s0:.8});
addNPC({kind:'arc',r:126.75,t0:-.33,t1:.4,v:3.1,style:6,s0:.15});
// people leaning on the railing, watching the sunset
for(const [th,st,talk] of [[-.256,3,1],[-.251,7,1],[.168,4,1],[.173,2,1],[.31,1,0]]) addNPC({kind:'lean',at:P(120.48,th),face:th+Math.PI,style:st,talk});
// the corn seller fanning his coals
addNPC({kind:'vendor',at:P(126.1,-.075+1.25/126.1),face:-.075+1.25/126.1-Math.PI/2,style:2});
// street life towards Gatehouse Station
addNPC({kind:'radial',th:TH_C+.04,r0:150,r1:246,v:1.15,style:3,s0:.2});
addNPC({kind:'radial',th:TH_C-.04,r0:150,r1:246,v:1.0,style:7,s0:.55});
addNPC({kind:'radial',th:TH_C-.038,r0:160,r1:240,v:1.3,style:4,s0:.85});
addNPC({kind:'radial',th:TH_C+.038,r0:160,r1:240,v:1.1,style:5,s0:.4});
function updateNPCs(dt){ for(const n of npcs){
  const L=n.kind==='line'?n.A.distanceTo(n.B):n.kind==='arc'?n.r*Math.abs(n.t1-n.t0):Math.abs(n.r1-n.r0); let v=n.v;
  if(n.wait>0){ n.wait-=dt; v=0; }
  const tx=pl.pos.x-n.pos.x, tz=pl.pos.z-n.pos.z; if(Math.hypot(tx,tz)<1.6 && (Math.sin(n.yaw)*tx+Math.cos(n.yaw)*tz)>.2) v=0; // give way
  n.cur=approach(n.cur,v,3*dt);
  n.s+=n.dir*n.cur*dt/L; if(n.s>1){n.s=1;n.dir=-1;n.wait=1+rand()*2.5;} if(n.s<0){n.s=0;n.dir=1;n.wait=1+rand()*2.5;}
  const p=npcPos(n,n.s), p2=npcPos(n,clamp(n.s+n.dir*.004,0,1)); if(p2.distanceToSquared(p)>1e-8) n.yaw+=angDiff(n.yaw,Math.atan2(p2.x-p.x,p2.z-p.z))*(1-Math.exp(-6*dt));
  n.pos.copy(p); n.anim=n.cur; n.phase+=n.cur*dt/(n.v>2.5?2.2:1.3)*Math.PI*2; } }
function poseNPCs(t){ for(const n of [...npcs,...npcStatic]){ const J=n.J, a=clamp(n.anim,0,1), run=n.v>2.5?1:0, s=Math.sin(n.phase), c=Math.cos(n.phase);
  const legA=(run?.8:.45)*a, armA=(run?.7:.35)*a;
  J.hpL.rotation.x=-legA*s; J.hpR.rotation.x=legA*s; J.knL.rotation.x=(run?1.3:.7)*a*Math.max(0,c)+.05; J.knR.rotation.x=(run?1.3:.7)*a*Math.max(0,-c)+.05;
  J.shL.rotation.x=armA*s; J.shR.rotation.x=-armA*s; J.shL.rotation.z=.08; J.shR.rotation.z=-.08;
  J.hips.position.y=.92-(run?.05:.025)*a*Math.abs(s); J.chest.rotation.x=run?.18:.03; J.head.rotation.set(0,0,0);
  if(n.kind==='lean'){ J.shL.rotation.x=J.shR.rotation.x=-1.25; J.shL.rotation.z=.16; J.shR.rotation.z=-.16; J.chest.rotation.x=.22; J.head.rotation.x=-.14;
    J.chest.scale.y=1+.012*Math.sin(t*1.5+n.phase); if(n.talk) J.head.rotation.y=Math.sin(t*.6+n.phase)*.55; }
  if(n.kind==='vendor'){ J.shR.rotation.x=-1.0; J.shR.rotation.z=-.4+Math.sin(t*9)*.35; J.chest.rotation.x=.25; J.head.rotation.x=.3; }
  n.root.position.copy(n.pos); n.root.rotation.y=n.yaw; } }

/* ===================== sound: generated live, no audio files ===================== */
const audio={ctx:null,on:true}; try{ audio.on=localStorage.getItem('md-sound')!=='off'; }catch(e){}
function initAudio(){ if(audio.ctx){ if(audio.ctx.state==='suspended') audio.ctx.resume(); return; }
  try{ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; const ctx=new AC(); audio.ctx=ctx; const sr=ctx.sampleRate;
    const master=ctx.createGain(); master.gain.value=audio.on?.9:0; master.connect(ctx.destination); audio.master=master;
    const white=ctx.createBuffer(1,sr*3,sr), wd=white.getChannelData(0); for(let i=0;i<wd.length;i++) wd[i]=Math.random()*2-1;
    const brown=ctx.createBuffer(1,sr*3,sr), bd=brown.getChannelData(0); let last=0; for(let i=0;i<bd.length;i++){ last=(last+.02*(Math.random()*2-1))/1.02; bd[i]=last*3.5; }
    audio.white=white; audio.brown=brown;
    const loop=(buf,freq,type,name)=>{ const s=ctx.createBufferSource(); s.buffer=buf; s.loop=true; const f=ctx.createBiquadFilter(); f.type=type; f.frequency.value=freq;
      const g=ctx.createGain(); g.gain.value=0; s.connect(f); f.connect(g); g.connect(master); s.start(); audio[name]=g; return f; };
    const seaF=loop(white,520,'lowpass','seaG'); const lfo=ctx.createOscillator(); lfo.frequency.value=.09; const lg=ctx.createGain(); lg.gain.value=280; lfo.connect(lg); lg.connect(seaF.frequency); lfo.start();
    loop(brown,230,'lowpass','trafG'); loop(brown,900,'bandpass','cityG'); loop(white,2400,'highpass','rainG');
    setTimeout(loadSoundFiles,0);
  }catch(e){ audio.ctx=null; } }
function burst({dur=.08,f0=1200,f1=600,vol=.1,type='bandpass',q=1.2,buf='white'}={}){ const ctx=audio.ctx; if(!ctx||!audio.on) return; const t=ctx.currentTime;
  const s=ctx.createBufferSource(); s.buffer=audio[buf]; const f=ctx.createBiquadFilter(); f.type=type; f.Q.value=q;
  f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);
  const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(vol,.0002),t+Math.min(.02,dur*.3)); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f); f.connect(g); g.connect(audio.master); s.start(t,Math.random()*2,dur+.1); }
function tone(fr,dur,vol){ const ctx=audio.ctx; if(!ctx||!audio.on) return; const t=ctx.currentTime; const o=ctx.createOscillator(); o.type='square'; o.frequency.value=fr;
  const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1500; const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+.02);
  g.gain.setValueAtTime(vol,t+dur-.04); g.gain.exponentialRampToValueAtTime(.0001,t+dur); o.connect(f); f.connect(g); g.connect(audio.master); o.start(t); o.stop(t+dur+.05); }
audio.step=v=>burst({dur:.05,f0:1800,f1:700,vol:.025+.03*clamp((v-2)/3,0,1)});
audio.whoosh=(k=1)=>burst({dur:.45*k,f0:300,f1:2400,vol:.07,q:.8});
audio.skid=()=>burst({dur:.35,f0:3200,f1:1200,vol:.06,q:4});
audio.thump=()=>burst({dur:.18,f0:220,f1:80,vol:.14,type:'lowpass',buf:'brown'});
audio.click=()=>burst({dur:.035,f0:4200,f1:3000,vol:.09,q:6});
audio.door=()=>burst({dur:.7,f0:600,f1:3000,vol:.05,q:.7});
audio.splash=d=>burst({dur:.9,f0:1800,f1:380,vol:.13*clamp(1-d/30,0,1)+.0002,type:'lowpass'});
audio.horn=(v=.05)=>{ tone(415,.26,v); tone(523,.26,v*.8); setTimeout(()=>{ tone(415,.2,v); tone(523,.2,v*.8); },320); };
let hornT=9;
function updateAudio(dt){ if(!audio.ctx) return; const r=area==='liverpool'?126:polar(pl.pos).r, t=audio.ctx.currentTime;
  const seaV=r<147?clamp(1-(r-120)/26,.06,1)*.5:.035, trafV=clamp(1-Math.abs(r-134)/26,.1,1)*(r>175?.3:1)*.35;
  const fset=(slot,v)=>{ const g=audio['file_'+slot]; if(g){ g.gain.setTargetAtTime(v,t,.5); return true; } return false; };
  const seaFile=fset(area==='liverpool'?'liverpool':'sea',seaV*1.6); if(area==='liverpool') fset('sea',0); else fset('liverpool',0);
  const trafFile=fset('traffic',area==='liverpool'?0:trafV*1.6); fset('rain',weather.rain*.6);
  audio.rainG.gain.setTargetAtTime(audio.file_rain?0:weather.rain*.22,t,.5);
  audio.seaG.gain.setTargetAtTime(seaFile?0:seaV,t,.4);
  audio.trafG.gain.setTargetAtTime(trafFile?0:trafV,t,.4);
  audio.cityG.gain.setTargetAtTime(r>141?.12:.05,t,.6);
  hornT-=dt; if(hornT<=0){ hornT=7+Math.random()*12; if(r>124&&r<200) audio.horn(.018); } }
function setSound(v){ audio.on=v; try{localStorage.setItem('md-sound',v?'on':'off');}catch(e){} if(audio.master) audio.master.gain.value=v?.9:0;
  $('btn-sound').textContent=v?'Sound: on':'Sound: off'; $('btn-sound').setAttribute('aria-pressed',v); }
addEventListener('pointerdown',initAudio); addEventListener('keydown',initAudio);
$('btn-sound').addEventListener('click',()=>{ initAudio(); setSound(!audio.on); });
setSound(audio.on);

/* ===================== comic sound words ===================== */
const sfxCool={};
function bam(text,world,key,cool=2,hot=false){ if(!post.on) return; if(key){ if(elapsed-(sfxCool[key]??-99)<cool) return; sfxCool[key]=elapsed; }
  const v=world.clone().project(activeCam); if(v.z>1||Math.abs(v.x)>1.1||Math.abs(v.y)>1.1) return;
  const el=document.createElement('div'); el.className='sfx'+(hot?' hot':''); el.textContent=text;
  el.style.left=((v.x*.5+.5)*innerWidth)+'px'; el.style.top=((-v.y*.5+.5)*innerHeight)+'px'; el.style.setProperty('--r',(Math.random()*26-13).toFixed(1)+'deg');
  $('sfx').appendChild(el); setTimeout(()=>el.remove(),1250); }

/* ===================== sea spray on the tetrapods ===================== */
const sprayParts=[]; { const mat=new THREE.SpriteMaterial({map:glowTex,color:'#fff4e6',transparent:true,depthWrite:false,opacity:.9});
  for(let i=0;i<48;i++){ const sp=new THREE.Sprite(mat.clone()); sp.visible=false; scene.add(sp); sprayParts.push({s:sp,v:new THREE.Vector3(),life:0,max:1}); } }
let sprayT=1.5, sprayIdx=0;
function updateSpray(dt){ sprayT-=dt; const pp=polar(pl.pos);
  if(sprayT<=0&&pp.r<147){ sprayT=1.4+Math.random()*2.6; const th=clamp(pp.th,TH_V0,TH_V1)+(Math.random()-.5)*.16; const o=P(118.4,th,-.7), n=P(1,th);
    for(let k=0;k<12;k++){ const p=sprayParts[sprayIdx++%sprayParts.length]; p.s.position.copy(o).add(tmpV.set((Math.random()-.5)*1.6,Math.random()*.3,(Math.random()-.5)*1.6));
      p.v.set(n.x*(.4+Math.random()*1.2)+(Math.random()-.5)*1.2,3+Math.random()*3.5,n.z*(.4+Math.random()*1.2)+(Math.random()-.5)*1.2); p.life=p.max=1.1+Math.random()*.5; p.s.visible=true; }
    const d=o.distanceTo(pl.pos); audio.splash(d); if(d<9) bam('SPLSSH!',o.clone().setY(1.7),'splash',9); }
  for(const p of sprayParts){ if(p.life<=0) continue; p.life-=dt; p.v.y-=9.8*dt; p.s.position.addScaledVector(p.v,dt); const k=Math.max(p.life,0)/p.max;
    p.s.material.opacity=.85*k; p.s.scale.setScalar(.5+(1-k)*1.3); if(p.life<=0) p.s.visible=false; } }

/* ===================== comic ink + print pass ===================== */
const post={on:true}; let postSpeed=0;
const pSize=new THREE.Vector2(); renderer.getDrawingBufferSize(pSize);
const rt=new THREE.WebGLRenderTarget(pSize.x,pSize.y,{type:THREE.HalfFloatType,samples:isTouch?0:4});
rt.depthTexture=new THREE.DepthTexture(pSize.x,pSize.y);
const postMat=new THREE.ShaderMaterial({ depthTest:false, depthWrite:false,
  uniforms:{tColor:{value:rt.texture},tDepth:{value:rt.depthTexture},uRes:{value:pSize.clone()},uDpr:{value:renderer.getPixelRatio()},
    uNear:{value:camera.near},uFar:{value:camera.far},uStep:{value:0},uSpeed:{value:0},uGrade:{value:.6},uBloom:{value:.8},uAO:{value:1},tBloom:{value:null},uInk:{value:new THREE.Color('#1a0716')}},
  vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader:`uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uDpr,uNear,uFar,uStep,uSpeed,uGrade,uBloom,uAO; uniform sampler2D tBloom; uniform vec3 uInk; varying vec2 vUv;
    float lin(vec2 uv){ float z=texture2D(tDepth,uv).x; float ndc=z*2.-1.; return (2.*uNear*uFar)/(uFar+uNear-ndc*(uFar-uNear)); }
    float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
    float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec2 px=1./uRes; float dC=lin(vUv); float isSky=step(uFar*.8,dC);
      // misregistered print: colour plates drift apart with distance and speed
      float mis=(.5+1.8*smoothstep(25.,260.,dC)+uSpeed*1.6)*uDpr; vec2 o=vec2(1.,.35)*mis*px;
      vec3 base=texture2D(tColor,vUv).rgb; vec3 c=base; c.r=texture2D(tColor,vUv+o).r; c.b=texture2D(tColor,vUv-o).b;
      float l=lum(c);
      // comic grade: violet-magenta shadows, amber highlights, punchier colour
      float shd=1.-smoothstep(0.,.12,l); c=mix(c,c*vec3(1.04,.86,1.16)+vec3(.006,0.,.014),shd*.75*uGrade);
      c+=vec3(.03,.015,-.008)*smoothstep(.25,1.,l)*uGrade; float g=lum(c); c=max(mix(vec3(g),c,1.+.14*uGrade),0.);
      // crease ambient occlusion: darken concave corners and contact points (inverse depth is planar in screen space)
      if(isSky<.5){ float occ=0.; float rad=clamp(30./dC,1.5,10.)*uDpr; float iC0=1./dC;
        for(int k=0;k<4;k++){ float a=float(k)*.7854+.39; vec2 o2=vec2(cos(a),sin(a))*rad*px;
          float i1=1./lin(vUv+o2), i2=1./lin(vUv-o2); float dv=((i1+i2)*.5-iC0)/iC0; occ+=smoothstep(.002,.03,dv)*(1.-smoothstep(.12,.35,dv)); }
        c*=1.-.42*uAO*occ/4.; }
      // Ben-Day halftone in the shadows, light dots in skies and glows
      vec2 p=gl_FragCoord.xy/uDpr; vec2 q=mat2(.7071,-.7071,.7071,.7071)*p/5.; vec2 f=fract(q)-.5; float dd=length(f);
      float dark=1.-smoothstep(.004,.085,l); float rad=.62*sqrt(dark); float ht=1.-smoothstep(rad-.07,rad+.03,dd);
      c*=mix(1.,.58,ht*dark);
      float lite=smoothstep(.3,1.3,l)*(1.-dark); float ht2=1.-smoothstep(.15,.21,dd); c+=vec3(.07,.045,0.)*ht2*lite*mix(.35,1.,isSky);
      // cross-hatching in the deepest shadow
      float deep=1.-smoothstep(0.,.012,l); float hl=step(.6,fract((p.x+p.y)/4.5)); c*=mix(1.,.68,hl*deep);
      // ink: silhouettes and creases from depth, plus colour edges; line weight wobbles like a pen
      float w=(1.+.7*h21(floor(p/9.)+uStep))*uDpr;
      float iC=1./dC, iL=1./lin(vUv-vec2(w,0.)*px), iR=1./lin(vUv+vec2(w,0.)*px), iU=1./lin(vUv+vec2(0.,w)*px), iD=1./lin(vUv-vec2(0.,w)*px);
      float e=(abs(iL+iR-2.*iC)+abs(iU+iD-2.*iC))/iC; float edge=smoothstep(.03,.09,e);
      vec3 cL=texture2D(tColor,vUv-vec2(w,0.)*px).rgb, cR=texture2D(tColor,vUv+vec2(w,0.)*px).rgb, cU=texture2D(tColor,vUv+vec2(0.,w)*px).rgb, cD=texture2D(tColor,vUv-vec2(0.,w)*px).rgb;
      float ce=length(vec2(lum(cR)-lum(cL),lum(cU)-lum(cD)))/(lum(base)+.06); edge=max(edge,smoothstep(.7,1.4,ce)*.55);
      edge*=(1.-smoothstep(60.,320.,dC))*(1.-isSky); c=mix(c,uInk,edge*.92);
      // bloom: light spills around lamps, windows and signs
      c+=texture2D(tBloom,vUv).rgb*uBloom;
      // paper grain, re-drawn on twos
      c*=.95+.08*h21(floor(p)+uStep*13.1);
      // speed lines when sprinting
      vec2 cc=(vUv-.5)*vec2(uRes.x/uRes.y,1.); float ang=atan(cc.y,cc.x); float rr=length(cc);
      float sl=step(.9,h21(vec2(floor(ang*110.),uStep)))*smoothstep(.5,.85,rr); c=mix(c,vec3(1.,.92,.78),sl*uSpeed*.38);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
const postScene=new THREE.Scene(), postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),postMat); quad.frustumCulled=false; postScene.add(quad);
const FSV=`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const bloomA=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType}), bloomB=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType});
const brightMat=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:FSV,uniforms:{tColor:{value:rt.texture}},
  fragmentShader:`uniform sampler2D tColor; varying vec2 vUv; void main(){ vec3 c=texture2D(tColor,vUv).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.95,2.1,l),1.); }`});
const blurMat=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:FSV,uniforms:{tSrc:{value:null},uDir:{value:new THREE.Vector2()}},
  fragmentShader:`uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 c=texture2D(tSrc,vUv).rgb*.227;
    c+=(texture2D(tSrc,vUv+uDir*1.385).rgb+texture2D(tSrc,vUv-uDir*1.385).rgb)*.316; c+=(texture2D(tSrc,vUv+uDir*3.23).rgb+texture2D(tSrc,vUv-uDir*3.23).rgb)*.07; gl_FragColor=vec4(c,1.); }`});
function sizeBloom(){ const w=Math.max(2,pSize.x>>2), h=Math.max(2,pSize.y>>2); bloomA.setSize(w,h); bloomB.setSize(w,h); }
sizeBloom(); postMat.uniforms.tBloom.value=bloomA.texture;
function fs(mat,target){ quad.material=mat; renderer.setRenderTarget(target); renderer.render(postScene,postCam); }
function renderBloom(){ fs(brightMat,bloomA); const w=bloomA.width, h=bloomA.height;
  for(const sc of [1,2.5]){ blurMat.uniforms.tSrc.value=bloomA.texture; blurMat.uniforms.uDir.value.set(sc/w,0); fs(blurMat,bloomB);
    blurMat.uniforms.tSrc.value=bloomB.texture; blurMat.uniforms.uDir.value.set(0,sc/h); fs(blurMat,bloomA); }
  quad.material=postMat; }
function sizePost(){ renderer.getDrawingBufferSize(pSize); rt.setSize(pSize.x,pSize.y); sizeBloom(); postMat.uniforms.uRes.value.copy(pSize); postMat.uniforms.uDpr.value=renderer.getPixelRatio(); }
function setComic(v){ post.on=v; $('btn-look').textContent=v?'Comic look: on · C':'Comic look: off · C'; $('btn-look').setAttribute('aria-pressed',v); }
$('btn-look').addEventListener('click',()=>setComic(!post.on));

/* ===================== player state + controller ===================== */
const pl={ pos:P(124.3,TH_SPAWN), yaw:spawnYaw, speed:0, anim:0, phase:0, yawRate:0, mode:'free', vel:new THREE.Vector3(), velS:new THREE.Vector3(),
  lean:0, leanV:0, dip:0, dipV:0, purse:{x:0,vx:0,z:0,vz:0}, wave:0, waveT:0, sit:0, hold:0, nbOut:0, idleT:0, fidget:0, fidgetT:0,
  look:0, auto:null, seq:null, stamina:0 };
const keys=new Set(); let runLock=false; const joy={on:false,id:null,ox:0,oy:0,x:0,y:0};
const look={id:null,lx:0,ly:0};

function readInput(){
  let x=0,y=0; const k=c=>keys.has(c);
  if(k('KeyW')||k('ArrowUp'))y+=1; if(k('KeyS')||k('ArrowDown'))y-=1; if(k('KeyD')||k('ArrowRight'))x+=1; if(k('KeyA')||k('ArrowLeft'))x-=1;
  let run=k('ShiftLeft')||k('ShiftRight')||runLock;
  if(joy.on){ x=joy.x; y=joy.y; if(Math.hypot(x,y)>.88) run=true; }
  if(!x&&!y&&scrollWalk.t>0) return {x:0,y:1,run:false,mag:1,pathYaw:pathYaw(scrollWalk.dir)};
  const m=Math.hypot(x,y); if(m>1){x/=m;y/=m;}
  return {x,y,run,mag:Math.min(1,m)};
}

function resolve(p){
  for(let it=0;it<3;it++){
    for(const c of colliders){ const dx=p.x-c.x, dz=p.z-c.z, d=Math.hypot(dx,dz), m=c.r+PR; if(d<m&&d>1e-5){ p.x=c.x+dx/d*m; p.z=c.z+dz/d*m; } }
    for(const n of npcs){ const dx=p.x-n.pos.x, dz=p.z-n.pos.z, d=Math.hypot(dx,dz), m=.28+PR; if(d<m&&d>1e-5){ p.x=n.pos.x+dx/d*m; p.z=n.pos.z+dz/d*m; } }
    const {r,th}=polar(p); let inside=false, best=null, bd=1e9;
    for(const G of REGIONS){ let x,z; if(G.rect){ x=clamp(p.x,G.x0,G.x1); z=clamp(p.z,G.z0,G.z1); if(x===p.x&&z===p.z){inside=true;break;} }
      else { const rr=clamp(r,G.r0,G.r1), tt=clamp(th,G.t0,G.t1); if(rr===r&&tt===th){inside=true;break;} x=rr*Math.sin(tt); z=rr*Math.cos(tt); }
      const d=(x-p.x)**2+(z-p.z)**2; if(d<bd){bd=d;best=[x,z];} }
    if(!inside){ p.x=best[0]; p.z=best[1]; }
  }
}

const cam={yaw:spawnYaw,pitch:.16,dist:5.3,manual:-10,shot:null,pos:new THREE.Vector3(),look:new THREE.Vector3(),fov:55,intro:1};
function layoutCam(){ const portrait=innerWidth/innerHeight<.85; cam.fov=portrait?66:55; cam.dist=portrait?6.0:4.9;
  camera.fov=cam.fov; camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); }
layoutCam();

let elapsed=0;
function updatePlayer(dt){
  const inp=(pl.mode==='free'&&!ui.open)?readInput():{x:0,y:0,run:false,mag:0};
  let tSpeed=0, tYaw=pl.yaw;
  if(pl.mode==='free'){
    scrollWalk.t=Math.max(0,scrollWalk.t-dt);
    if(inp.pathYaw!==undefined){ tYaw=inp.pathYaw; tSpeed=WALK; }
    else if(inp.mag>.08){ const fx=Math.sin(cam.yaw), fz=Math.cos(cam.yaw); const dx=fx*inp.y-fz*inp.x, dz=fz*inp.y+fx*inp.x;
      tYaw=Math.atan2(dx,dz); tSpeed=(inp.run?RUN:WALK)*(joy.on?clamp(inp.mag*1.25,0.35,1):1); }
  } else if(pl.mode==='auto'){
    const a=pl.auto; const tgt=a.pts[0]; const dx=tgt.x-pl.pos.x, dz=tgt.z-pl.pos.z, d=Math.hypot(dx,dz);
    if(d>.07){ tYaw=Math.atan2(dx,dz); tSpeed=Math.min(WALK*.9, d*2.6+.25); }
    else if(a.pts.length>1){ a.pts.shift(); }
    else { tYaw=a.yaw; if(Math.abs(angDiff(pl.yaw,a.yaw))<.04 && pl.speed<.05){ pl.mode='busy'; const cb=a.done; pl.auto=null; cb(); } }
  }
  // turning: quick, but with a limit, so direction changes carry weight
  const rn=sm((pl.anim-WALK)/(RUN-WALK));
  const diff=angDiff(pl.yaw,tYaw); const maxT=lerp(12,7.5,rn)*dt;
  const turn=clamp(diff*(1-Math.exp(-14*dt)),-maxT,maxT); pl.yaw+=turn; pl.yawRate=damp(pl.yawRate,turn/Math.max(dt,1e-4),10,dt);
  if(Math.abs(diff)>1.9 && pl.speed>1) tSpeed*=.3; // plant and pivot on hard reversals
  const acc=tSpeed>pl.speed?(tSpeed>WALK+.2?8.5:10):13; pl.speed=approach(pl.speed,tSpeed,acc*dt);
  // move + collide
  const prev=pl.pos.clone();
  if(pl.mode==='free'||pl.mode==='auto'){ pl.pos.x+=Math.sin(pl.yaw)*pl.speed*dt; pl.pos.z+=Math.cos(pl.yaw)*pl.speed*dt; if(pl.mode==='free') resolve(pl.pos); }
  pl.vel.copy(pl.pos).sub(prev).divideScalar(Math.max(dt,1e-4));
  const prevVel=pl.velS.clone(); pl.velS.lerp(pl.vel,1-Math.exp(-12*dt));
  const real=Math.hypot(pl.vel.x,pl.vel.z); const prevAnim=pl.anim; pl.anim=damp(pl.anim,real,12,dt);
  const accel=(pl.anim-prevAnim)/Math.max(dt,1e-4);
  // gait phase locked to distance travelled: no foot sliding
  const stride=lerp(1.32,2.35,sm((pl.anim-WALK)/(RUN-WALK)));
  pl.phase+=pl.anim*dt/stride*Math.PI*2;
  // body springs: lean into acceleration, dip on a hard stop
  const baseLean=.05*sm(pl.anim/WALK)+.15*sm((pl.anim-WALK)/(RUN-WALK));
  const leanT=baseLean+clamp(accel*.022,-.12,.12)+(accel<-3?clamp(-accel*.012,0,.12):0);
  pl.leanV+=(-(pl.lean-leanT)*140-pl.leanV*13)*dt; pl.lean+=pl.leanV*dt;
  const dipT=accel<-4?-.035:0; pl.dipV+=(-(pl.dip-dipT)*160-pl.dipV*12)*dt; pl.dip+=pl.dipV*dt;
  // purse pendulum driven by hip acceleration in local frame
  const aw=pl.velS.clone().sub(prevVel).divideScalar(Math.max(dt,1e-4));
  const fwd=Math.sin(pl.yaw)*aw.x+Math.cos(pl.yaw)*aw.z, right=-Math.cos(pl.yaw)*aw.x+Math.sin(pl.yaw)*aw.z;
  const pu=pl.purse, k=36, c=lerp(3.2,9,pl.hold);
  const gait=Math.sin(pl.phase*2)*pl.anim*.9;
  pu.vx+=(-k*pu.x-c*pu.vx+clamp(fwd,-25,25)*1.6+gait*.4)*dt; pu.x+=pu.vx*dt;
  pu.vz+=(-k*(pu.z-.07)-c*pu.vz+clamp(right,-25,25)*1.4+Math.cos(pl.phase)*pl.anim*1.1)*dt; pu.z+=pu.vz*dt;
  pu.x=clamp(pu.x,-.8,.8); pu.z=clamp(pu.z,-.1,.8);
  // idle fidget: hand to the strap now and then
  if(pl.mode==='free' && pl.anim<.05 && pl.wave<.05){ pl.idleT+=dt; if(pl.idleT>6 && pl.fidgetT<=0){ pl.fidgetT=1.9; pl.idleT=0; } } else pl.idleT=0;
  pl.fidgetT=Math.max(0,pl.fidgetT-dt); pl.fidget=damp(pl.fidget,pl.fidgetT>.35?1:0,7,dt);
  // wave
  pl.waveT=Math.max(0,pl.waveT-dt); pl.wave=damp(pl.wave,pl.waveT>0?1:0,9,dt);
  pl.hold=damp(pl.hold,rn,6,dt);
  if(pl.mode==='free'){
    if(pl.anim>RUN*.78&&!pl.runFx){ pl.runFx=true; bam('WHOOSH!',pl.pos.clone().add(tmpV.set(-Math.sin(pl.yaw)*.9,1.5,-Math.cos(pl.yaw)*.9)),'run',3); audio.whoosh(); }
    if(pl.anim<2) pl.runFx=false;
    if(accel<-9&&prevAnim>3.6){ bam('SKRRT!',pl.pos.clone().setY(.5),'stop',1.6,true); audio.skid(); }
  }
  const stepIdx=Math.floor(pl.phase/Math.PI); if(stepIdx!==pl.stepIdx){ pl.stepIdx=stepIdx; if(pl.anim>.4) audio.step(pl.anim); }
}
function doWave(){ if(pl.mode==='seated') return; pl.waveT=1.9; bam('HEY!',pl.pos.clone().setY(2.15),'wave',1.2); }

const J=hero.J; const tgt={};
function poseCharacter(dt){
  const a=sm(pl.anim/1.1), rn=sm((pl.anim-WALK)/(RUN-WALK)), ph=pl.phase, s=Math.sin(ph), c=Math.cos(ph), t=elapsed;
  const legA=lerp(.44,.82,rn)*a, kneeA=lerp(.72,1.5,rn)*a, armA=lerp(.34,.7,rn)*a;
  const T={};
  T.hLx=-legA*s; T.hRx=legA*s;
  T.kLx=.05+kneeA*Math.max(0,c)+.22*rn*a; T.kRx=.05+kneeA*Math.max(0,-c)+.22*rn*a;
  T.aLx=-(T.hLx+T.kLx)*.75+.25*a*Math.max(0,-s); T.aRx=-(T.hRx+T.kRx)*.75+.25*a*Math.max(0,s);
  T.hipsY=.89-lerp(.028,.055,rn)*a*Math.abs(s)+.012*a-.04*rn+pl.dip;
  T.hipsYaw=.09*a*s; T.hipsZ=clamp(-pl.yawRate*pl.anim*.03,-.3,.3)+(1-a)*.012*Math.sin(t*.9);
  T.chX=pl.lean; T.chYaw=-.14*a*s; T.chZ=-T.hipsZ*.4;
  T.sLx=armA*s; T.sRx=-armA*s; T.sLz=.08+.08*rn; T.sRz=-.08-.08*rn;
  T.eLx=-(.18+.2*a+1.05*rn)-.18*a*Math.max(0,-s); T.eRx=-(.18+.2*a+1.05*rn)-.18*a*Math.max(0,s); T.eLz=0; T.eRz=0;
  T.headX=-pl.lean*.7+.03; T.headYaw=0;
  // running: left hand steadies the purse
  const h=pl.hold*(pl.mode==='free'?1:0); T.sLx=lerp(T.sLx,-.08,h*.9); T.sLz=lerp(T.sLz,.34,h*.9); T.eLx=lerp(T.eLx,-.55,h*.9);
  // idle fidget: right hand adjusts the strap
  const f=pl.fidget; T.sRx=lerp(T.sRx,-.55,f); T.sRz=lerp(T.sRz,.38,f); T.eRx=lerp(T.eRx,-1.75,f); T.headX=lerp(T.headX,.18,f*.6);
  // wave layer (works while walking)
  const w=pl.wave; T.sRz=lerp(T.sRz,-2.55,w); T.sRx=lerp(T.sRx,-.3,w); T.eRx=lerp(T.eRx,-.25,w); T.eRz=lerp(0,.25+.5*Math.sin(t*12),w);
  if(w>.01){ const toCam=Math.atan2(camera.position.x-pl.pos.x,camera.position.z-pl.pos.z); T.headYaw=clamp(angDiff(pl.yaw,toCam),-1,1)*w*.8; }
  // sitting + handling the purse
  const st=pl.sit, ho=pl.nbOut;
  T.hLx=lerp(T.hLx,-1.52,st); T.hRx=lerp(T.hRx,-1.52,st); T.kLx=lerp(T.kLx,1.5,st); T.kRx=lerp(T.kRx,1.5,st); T.aLx=lerp(T.aLx,0,st); T.aRx=lerp(T.aRx,0,st);
  T.hipsY=lerp(T.hipsY,.5,st); T.chX=lerp(T.chX,.16-ho*.08,st); T.headX=lerp(T.headX,.32-ho*.25,st);
  T.sLx=lerp(T.sLx,-.62-ho*.5,st); T.sRx=lerp(T.sRx,-.62-ho*.5,st); T.sLz=lerp(T.sLz,.05,st); T.sRz=lerp(T.sRz,-.05,st);
  T.eLx=lerp(T.eLx,-.85-ho*.35,st); T.eRx=lerp(T.eRx,-.85-ho*.35,st);
  // apply with a light smoothing so layers never snap
  const L=22, d=(o,p,v)=>{o[p]=damp(o[p],v,L,dt);};
  d(J.hipL.rotation,'x',T.hLx); d(J.hipR.rotation,'x',T.hRx); d(J.knL.rotation,'x',T.kLx); d(J.knR.rotation,'x',T.kRx);
  d(J.anL.rotation,'x',T.aLx); d(J.anR.rotation,'x',T.aRx);
  d(J.hips.position,'y',T.hipsY); d(J.hips.rotation,'y',T.hipsYaw); d(J.hips.rotation,'z',T.hipsZ);
  d(J.chest.rotation,'x',T.chX); d(J.chest.rotation,'y',T.chYaw); d(J.chest.rotation,'z',T.chZ);
  d(J.shL.rotation,'x',T.sLx); d(J.shR.rotation,'x',T.sRx); d(J.shL.rotation,'z',T.sLz); d(J.shR.rotation,'z',T.sRz);
  d(J.elL.rotation,'x',T.eLx); d(J.elR.rotation,'x',T.eRx); d(J.elR.rotation,'z',T.eRz);
  d(J.head.rotation,'x',T.headX); d(J.head.rotation,'y',T.headYaw);
  const br=1+(1-a)*.012*Math.sin(t*1.7); J.chest.scale.set(1,br,1);
  // purse: hanging pendulum blended to lap pose when seated
  const hang=new THREE.Quaternion().setFromEuler(new THREE.Euler(pl.purse.x,0,pl.purse.z));
  const lapQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,Math.PI/2));
  const pk=sm(pl.seq&&pl.seq.name==='bench'?seg(pl.seq.t,.05,.75):0);
  J.purse.quaternion.copy(hang).slerp(lapQ,pk);
  J.purse.position.set(lerp(.205,-.13,pk),lerp(0,.05,pk),lerp(.03,.25,pk));
  J.flap.rotation.z=pl.seq&&pl.seq.name==='bench'?seg(pl.seq.t,.6,1.1)*2.3:damp(J.flap.rotation.z,0,8,dt);
  hero.root.position.copy(pl.pos); hero.root.rotation.y=pl.yaw;
  if(glbHero){ glbHero.root.position.copy(pl.pos); glbHero.root.rotation.y=pl.yaw; driveCharacter(glbHero,{speed:pl.anim,walk:WALK,run:RUN,wave:pl.wave,sit:pl.sit,dt}); }
  blob.position.set(pl.pos.x,.03,pl.pos.z); blob.scale.setScalar(lerp(.95,1.25,pl.sit));
}

/* ===================== sequences: bench + departures ===================== */
function startBench(){
  if(pl.mode!=='free') return; visit('bench');
  const {r}=polar(pl.pos); const pts=[]; const side=Math.sign(angDiff(BENCH.th,polar(pl.pos).th))||-1;
  if(r>BENCH.r-.15) pts.push(P(BENCH.r-0.05,BENCH.th+side*1.35/BENCH.r), P(120.9,BENCH.th+side*1.2/BENCH.r));
  pts.push(BENCH.approach.clone());
  pl.mode='auto'; pl.auto={pts,yaw:BENCH.th+Math.PI,done:()=>{ pl.seq={name:'bench',t:0,dir:1,from:pl.pos.clone()}; pl.mode='seated'; }};
  setInteract(null);
}
function startGate(){
  if(pl.mode!=='free') return; visit('gate');
  const lx=new THREE.Vector3().copy(pl.pos).sub(GATE.pos).applyAxisAngle(UP,-GATE.yaw);
  const pts=[]; if(lx.z<1.2) pts.push(GATE.toW(Math.sign(lx.x||1)*3.4,2.4)); pts.push(GATE.approach.clone());
  pl.mode='auto'; pl.auto={pts,yaw:GATE.yaw+Math.PI,done:()=>{ pl.seq={name:'gate',t:0,dir:1}; pl.mode='seated'; gateParts.drawBoard('BOARDING SOON · SECTION IN BUILD'); }};
  setInteract(null);
}
function endSequence(){ if(pl.seq) pl.seq.dir=-1; }
const seatPos=P(BENCH.r+.02,BENCH.th);
function updateSeq(dt){
  const q=pl.seq; if(!q) return;
  q.t=clamp(q.t+dt*(q.dir>0?1:-1.8),0,q.name==='bench'?2.6:1.6);
  if(q.name==='bench'){
    const sitT=sm(q.dir>0?clamp(q.t/.55,0,1):clamp(q.t/.55,0,1));
    pl.sit=sitT; pl.pos.copy(q.from).lerp(seatPos,sitT);
    pl.nbOut=seg(q.t,1.0,1.8);
    if(q.dir>0){ if(q.t>.35&&!q.f1){q.f1=1;bam('FLOMP.',seatPos.clone().setY(1.0));audio.thump();}
      if(q.t>.75&&!q.f2){q.f2=1;bam('CLICK!',seatPos.clone().setY(1.3));audio.click();}
      if(q.t>1.15&&!q.f3){q.f3=1;bam('FWIP!',seatPos.clone().setY(1.7),null,0,true);audio.whoosh(.6);} }
    const nbv=pl.nbOut>.001; notebook.g.visible=nbv;
    if(nbv){ const lap=new THREE.Vector3(); J.purseBody.getWorldPosition(lap);
      const fly=hero.root.localToWorld(new THREE.Vector3(0,1.02,.46));
      notebook.g.position.copy(lap).lerp(fly,sm(pl.nbOut)); notebook.g.scale.setScalar(lerp(.25,1,sm(pl.nbOut)));
      notebook.g.lookAt(camera.position); notebook.hinge.rotation.y=-seg(q.t,1.8,2.4)*2.5; notebook.halo.material.opacity=.55*pl.nbOut; }
    if(q.dir>0 && q.t>2.2 && !ui.open && !q.shown){ q.shown=true; openPanel('notebook'); }
    const fwd=new THREE.Vector3(Math.sin(pl.yaw),0,Math.cos(pl.yaw)), rt=new THREE.Vector3(-fwd.z,0,fwd.x);
    cam.shot={pos:seatPos.clone().addScaledVector(fwd,1.05).addScaledVector(rt,-2.3).setY(1.5),look:seatPos.clone().addScaledVector(fwd,.42).setY(1.0)};
    if(q.dir<0 && q.t<=0){ pl.seq=null; pl.sit=0; notebook.g.visible=false; pl.pos.copy(q.from); pl.mode='free'; cam.shot=null; cam.yaw=pl.yaw+Math.PI*.0; }
  } else if(q.name==='gate'){
    if(q.dir>0&&q.t>.12&&!q.f1){q.f1=1;bam('SHHHK!',GATE.pos.clone().setY(2.8));audio.door();}
    const o=seg(q.t,.1,1.0); gateParts.doors.forEach(d=>{d.m.position.x=d.s*(.81+o*1.2);}); gateParts.light.intensity=28+o*40;
    cam.shot={pos:GATE.approach.clone().addScaledVector(GATE.front,4.6).add(new THREE.Vector3(-GATE.front.z,0,GATE.front.x).multiplyScalar(1.6)).setY(2.0),
              look:GATE.pos.clone().setY(2.2)};
    if(q.dir>0 && q.t>1.1 && !ui.open && !q.shown){ q.shown=true; openPanel('gate'); }
    if(q.dir<0 && q.t<=0){ pl.seq=null; pl.mode='free'; cam.shot=null; cam.manual=-10; gateParts.drawBoard('GATE NOT OPEN YET'); }
  }
}

/* ===================== camera ===================== */
const desiredPos=new THREE.Vector3(), desiredLook=new THREE.Vector3();
function updateCamera(dt){
  if(cam.shot){ desiredPos.copy(cam.shot.pos); desiredLook.copy(cam.shot.look);
    cam.pos.lerp(desiredPos,1-Math.exp(-3.2*dt)); cam.look.lerp(desiredLook,1-Math.exp(-4*dt)); }
  else {
    const moving=pl.anim>.3; if(moving && elapsed-cam.manual>1.4) cam.yaw+=angDiff(cam.yaw,pl.yaw)*(1-Math.exp(-(1.1+pl.anim*.35)*dt));
    cam.intro=Math.max(0,cam.intro-dt*.55);
    const dist=cam.dist+cam.intro*3.5, pitch=cam.pitch+cam.intro*.18;
    desiredPos.set(pl.pos.x-Math.sin(cam.yaw)*Math.cos(pitch)*dist, 1.15+Math.sin(pitch)*dist, pl.pos.z-Math.cos(cam.yaw)*Math.cos(pitch)*dist);
    desiredLook.set(pl.pos.x+Math.sin(pl.yaw)*1.2*sm(pl.anim/RUN),1.55,pl.pos.z+Math.cos(pl.yaw)*1.2*sm(pl.anim/RUN));
    cam.pos.lerp(desiredPos,1-Math.exp(-7*dt)); cam.look.lerp(desiredLook,1-Math.exp(-9*dt));
  }
  cam.pos.y=Math.max(cam.pos.y,.5);
  camera.position.copy(cam.pos); camera.lookAt(cam.look); sky.position.copy(camera.position);
}

/* ===================== UI ===================== */
const ui={open:null}; const visited={bench:false,gate:false};
function visit(id){ visited[id]=true; const m=markers.find(m=>m.id===id); if(m) m.obj.visible=false; }
const panels={notebook:$('panel-notebook'),gate:$('panel-gate'),projects:$('panel-projects')};
function openPanel(name){ if(ui.open===name) return; Object.values(panels).forEach(p=>p.classList.remove('show'));
  ui.prev=ui.open; ui.open=name; panels[name].classList.add('show'); $('scrim').classList.toggle('show',name==='projects');
  const f=panels[name].querySelector('.btn.primary,.btn'); setTimeout(()=>f&&f.focus({preventScroll:true}),60); setInteract(null); }
function closePanel(){ const was=ui.open; if(!was) return; panels[was].classList.remove('show'); $('scrim').classList.remove('show'); ui.open=null;
  if(was==='projects' && pl.seq){ ui.open=pl.seq.name==='bench'?'notebook':'gate'; panels[ui.open].classList.add('show'); return; }
  if(was==='notebook'||was==='gate') endSequence(); canvas.focus({preventScroll:true}); }
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closePanel));
document.querySelectorAll('[data-open-projects]').forEach(b=>b.addEventListener('click',()=>openPanel('projects')));
$('btn-projects').addEventListener('click',()=>ui.open==='projects'?closePanel():openPanel('projects'));
$('scrim').addEventListener('click',closePanel);
// fill projects panel from CONFIG
{ const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const L=CONFIG.links, out=[]; if(L.cv)out.push(`<a href="${esc(L.cv)}" target="_blank" rel="noopener">CV</a>`); if(L.github)out.push(`<a href="${esc(L.github)}" target="_blank" rel="noopener">GitHub</a>`);
  if(L.linkedin)out.push(`<a href="${esc(L.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`); if(L.email)out.push(`<a href="mailto:${esc(L.email)}">${esc(L.email)}</a>`);
  $('pj-links').innerHTML=out.join(''); $('sh-contact').hidden=!out.length;
  if(CONFIG.mumbaiCoursework.length) $('nb-projects').innerHTML=CONFIG.mumbaiCoursework.map(p=>`<p><b>${esc(p.title)}</b>${p.summary?' — '+esc(p.summary):''}${p.link?` · <a href="${esc(p.link)}" target="_blank" rel="noopener">link</a>`:''}</p>`).join('');
}
let interactTarget=null;
function setInteract(target){ interactTarget=target; const b=$('btn-interact');
  if(!target){ b.classList.remove('show'); return; } $('interact-label').textContent=target.label; b.classList.add('show'); }
$('btn-interact').addEventListener('click',()=>doInteract());
function doInteract(){ if(ui.open){ if(ui.open!=='projects') closePanel(); return; } if(interactTarget) interactTarget.fn(); }
const interactables=[
  {id:'bench',at:BENCH.pos,r:2.7,label:'Sit and open the purse',fn:startBench},
  {id:'gate',at:GATE.approach,r:3.6,label:'Enter Departures',fn:startGate},
];
let toastTimer=0; const toastShown={}; const CROSS_PT=P(126.3,TH_C);
function toast(b,a){ $('toast-b').textContent=b; $('toast-a').textContent=a; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800); }
function updateUI(){
  if(pl.mode==='free' && !ui.open){ let best=null,bd=1e9; for(const it of interactables){ const d=Math.hypot(pl.pos.x-it.at.x,pl.pos.z-it.at.z); if(d<it.r&&d<bd){bd=d;best=it;} }
    if(best!==interactTarget) setInteract(best); }
  const dg=Math.hypot(pl.pos.x-GATE.approach.x,pl.pos.z-GATE.approach.z), db=Math.hypot(pl.pos.x-BENCH.pos.x,pl.pos.z-BENCH.pos.z);
  if(db<9&&!toastShown.bench){toastShown.bench=1;toast('A place to stop','The Sea-Facing Bench');}
  if(dg<13&&!toastShown.gate){toastShown.gate=1;toast('The Necklace','Departures');}
  if(area==='liverpool'){ const o='Explore the waterfront · <b>The Workbench</b> is open'; if(o!==updateUI.last){updateUI.last=o;$('obj-text').innerHTML=o;} return; }
  const pp=polar(pl.pos), dc=Math.hypot(pl.pos.x-CROSS_PT.x,pl.pos.z-CROSS_PT.z);
  if(dc<6.5&&!toastShown.cross){toastShown.cross=1;toast('This way','Gatehouse Station');}
  if(pp.r>226&&!toastShown.station){toastShown.station=1;toast('Gatehouse Station','Local trains: coming soon');}
  const obj= pp.r>226? 'Local trains from <b>Gatehouse</b> · coming soon'
    : pp.r>R_KERB+.5? `Up the street to <b>Gatehouse Station</b> · ${Math.max(0,Math.round(244-pp.r))} m`
    : visited.liverpool? 'Riverlight Docks is open · board again at <b>Departures</b>'
    : visited.gate? 'Board the flight at <b>Departures</b> → Riverlight Docks'
    : `Follow the lights to <b>Departures</b> · ${Math.max(0,Math.round(dg))} m`;
  if(obj!==updateUI.last){ updateUI.last=obj; $('obj-text').innerHTML=obj; }
}

/* ===================== input ===================== */
addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  if(e.repeat){ keys.add(e.code); return; } keys.add(e.code);
  if(e.code==='KeyQ') doWave();
  if(e.code==='KeyC') setComic(!post.on);
  if(e.code==='KeyT') cycleTime();
  if(e.code==='KeyR') setWeather(weather.target<.5);
  if(cine.on) return;
  if(e.code==='KeyE'||(e.code==='Enter'&&document.activeElement===canvas)) doInteract();
  if(e.code==='KeyP') ui.open==='projects'?closePanel():openPanel('projects');
  if(e.code==='Escape'){ if($('detail').classList.contains('show')) closeDetail(); else if(cine.on) skipCine(); else closePanel(); }
  if(/Key[WASD]|Arrow/.test(e.code)) $('hint').style.opacity=.55;
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
canvas.addEventListener('pointerdown',e=>{
  canvas.focus({preventScroll:true});
  if(e.pointerType==='touch' && e.clientX<innerWidth*.45 && !joy.on){ joy.on=true; joy.id=e.pointerId; joy.ox=e.clientX; joy.oy=e.clientY; joy.x=joy.y=0;
    const j=$('joy'); j.style.left=e.clientX+'px'; j.style.top=e.clientY+'px'; j.classList.add('on'); $('joy-ghost').style.display='none'; }
  else if(look.id===null){ look.id=e.pointerId; look.lx=e.clientX; look.ly=e.clientY; }
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(joy.on&&e.pointerId===joy.id){ let dx=e.clientX-joy.ox, dy=e.clientY-joy.oy; const m=Math.hypot(dx,dy), R=55; if(m>R){dx*=R/m;dy*=R/m;}
    joy.x=dx/R; joy.y=-dy/R; $('joy-knob').style.transform=`translate(${dx}px,${dy}px)`; }
  else if(e.pointerId===look.id){ const dx=e.clientX-look.lx, dy=e.clientY-look.ly; look.lx=e.clientX; look.ly=e.clientY;
    cam.yaw-=dx*.0065; cam.pitch=clamp(cam.pitch+dy*.004,.02,.85); cam.manual=elapsed; }
});
const endPtr=e=>{ if(e.pointerId===joy.id){ joy.on=false; joy.id=null; joy.x=joy.y=0; $('joy').classList.remove('on'); $('joy-knob').style.transform=''; }
  if(e.pointerId===look.id) look.id=null; };
canvas.addEventListener('pointerup',endPtr); canvas.addEventListener('pointercancel',endPtr);
addEventListener('touchstart',()=>document.body.classList.add('touch'),{once:true,passive:true});
$('btn-wave').addEventListener('click',doWave);
$('btn-run').addEventListener('click',e=>{ runLock=!runLock; e.currentTarget.classList.toggle('on',runLock); e.currentTarget.setAttribute('aria-pressed',runLock); });
addEventListener('resize',()=>{ renderer.setSize(innerWidth,innerHeight); layoutCam(); sizePost(); if(cine.cam){ cine.cam.aspect=innerWidth/innerHeight; cine.cam.updateProjectionMatrix(); } });
canvas.addEventListener('wheel',e=>{ if(ui.open||pl.mode!=='free'||cine.on) return; scrollWalk.t=.38; scrollWalk.dir=e.deltaY<0?-1:1; },{passive:true});


/* ===================== time of day: day / dusk / night, eased ===================== */
const TIMES={
  day:  {top:'#2c6dbd',mid:'#6aa3da',low:'#b6d2e8',hor:'#e8e3d4',glow:'#fff3d6',glowAmt:.3,stars:0,
         hemiSky:'#d4e6ff',hemiGround:'#7a756e',hemi:1.9,sun:'#fff6ea',sunI:2.4,sunY:1.7,fill:'#a9c2e0',fillI:.45,
         fog:'#b8cde0',fogNear:90,fogFar:650,wDeep:'#1d4767',wNear:'#2d617f',wSky:'#9ec2da',wGlow:'#fff6e4',exposure:.95,lamps:0,windows:.06,pool:0,grade:.22,bloom:.22,shadow:.72,wet:0},
  dusk: {top:'#121d47',mid:'#3f3b6c',low:'#c9715c',hor:'#f3a96d',glow:'#ffd39a',glowAmt:1,stars:.45,
         hemiSky:'#cfaeb0',hemiGround:'#2a2333',hemi:1.05,sun:'#ffb274',sunI:1.35,sunY:.12,fill:'#5e70b2',fillI:.5,
         fog:'#3c3453',fogNear:60,fogFar:460,wDeep:'#10152a',wNear:'#1d243b',wSky:'#6f5b7b',wGlow:'#ffb66c',exposure:1.05,lamps:1,windows:1,pool:.42,grade:.6,bloom:.8,shadow:.5,wet:.25},
  night:{top:'#03060f',mid:'#0a1129',low:'#1b2142',hor:'#323858',glow:'#93a4dc',glowAmt:.22,stars:1,
         hemiSky:'#4c5a80',hemiGround:'#0b0b14',hemi:.62,sun:'#a9bcff',sunI:.3,sunY:.6,fill:'#33437e',fillI:.35,
         fog:'#0e1226',fogNear:50,fogFar:420,wDeep:'#04070f',wNear:'#0b1020',wSky:'#1f2846',wGlow:'#ffcf8a',exposure:1.18,lamps:1.25,windows:1.3,pool:.58,grade:.62,bloom:1.1,shadow:.3,wet:.7}};
const TC=['top','mid','low','hor','glow','hemiSky','hemiGround','sun','fill','fog','wDeep','wNear','wSky','wGlow'];
const TN=['glowAmt','stars','hemi','sunI','sunY','fillI','fogNear','fogFar','exposure','lamps','windows','pool','grade','bloom','shadow','wet'];
const mkTime=p=>{ const o={}; TC.forEach(k=>o[k]=new THREE.Color(p[k])); TN.forEach(k=>o[k]=p[k]); return o; };
let timeName='dusk'; try{ const v=localStorage.getItem('md-time'); if(TIMES[v]) timeName=v; }catch(e){}
const todCur=mkTime(TIMES[timeName]); let todTgt=mkTime(TIMES[timeName]);
function setTime(name){ timeName=name; todTgt=mkTime(TIMES[name]); try{localStorage.setItem('md-time',name);}catch(e){}
  document.documentElement.dataset.theme=name==='day'?'light':'dark'; $('btn-time').textContent=`Time: ${name} · T`; }
function cycleTime(){ setTime({day:'dusk',dusk:'night',night:'day'}[timeName]); toast('Time of day',{day:'Daylight',dusk:'Dusk',night:'Night'}[timeName]); }
function updateTime(dt){ const k=1-Math.exp(-1.5*dt); TC.forEach(c=>todCur[c].lerp(todTgt[c],k)); TN.forEach(n=>todCur[n]=lerp(todCur[n],todTgt[n],k));
  const T=Object.assign({},todCur), rn=weather.rain;
  if(rn>.001){ T.fogFar=lerp(T.fogFar,T.fogFar*.5,rn); T.fogNear=lerp(T.fogNear,20,rn); T.sunI*=1-.75*rn; T.glowAmt*=1-.8*rn; T.stars*=1-rn; T.hemi*=1-.25*rn; T.shadow*=1-.8*rn;
    T.fog=todCur.fog.clone().lerp(new THREE.Color('#5d6474').multiplyScalar(T.exposure<1?1:.45),rn*.6); T.top=todCur.top.clone().lerp(T.fog,rn*.6); T.mid=todCur.mid.clone().lerp(T.fog,rn*.7); T.hor=todCur.hor.clone().lerp(T.fog,rn*.6); }
  T.wet=Math.max(T.wet,rn*.95); wetNow=T.wet;
  const su=sky.material.uniforms;
  su.uTop.value.copy(T.top); su.uMid.value.copy(T.mid); su.uLow.value.copy(T.low); su.uHor.value.copy(T.hor); su.uGlow.value.copy(T.glow); su.uStars.value=T.stars; su.uGlowAmt.value=T.glowAmt;
  for(const [hm,sl,fl] of [[hemi,sunL,fillL],cine.lightsSet||[]]){ if(!hm) continue; hm.color.copy(T.hemiSky); hm.groundColor.copy(T.hemiGround); hm.intensity=T.hemi;
    sl.color.copy(T.sun); sl.intensity=T.sunI; (sl.userData.dir||(sl.userData.dir=new THREE.Vector3())).set(sunDir.x,T.sunY,sunDir.z).normalize(); sl.position.copy(sl.userData.dir).multiplyScalar(100); fl.color.copy(T.fill); fl.intensity=T.fillI; }
  scene.fog.color.copy(T.fog); scene.fog.near=T.fogNear; scene.fog.far=T.fogFar;
  const wu=waterMat.uniforms; wu.uDeep.value.copy(T.wDeep); wu.uNear.value.copy(T.wNear); wu.uSky.value.copy(T.wSky); wu.uGlow.value.copy(T.wGlow);
  renderer.toneMappingExposure=T.exposure;
  glowMats.forEach(m=>m.opacity=m.userData.base*Math.min(1,T.lamps)); poolMats.forEach(m=>m.opacity=T.pool);
  pool.forEach(l=>l.intensity=30*T.lamps); streaks.material.opacity=.75*Math.min(1,T.lamps); buildMats.forEach(m=>m.emissiveIntensity=m.userData.nightOnly?Math.max(0,(T.windows-.3)/.7):T.windows);
  postMat.uniforms.uGrade.value=T.grade; postMat.uniforms.uBloom.value=T.bloom; sunL.shadow.intensity=T.shadow; }
$('btn-time').addEventListener('click',cycleTime);
setTime(timeName);

/* ===================== scroll to stroll (follows the path) ===================== */
const scrollWalk={t:0,dir:1};
function pathYaw(dir){ if(area==='liverpool') return dir>0?Math.PI/2:-Math.PI/2;
  const {r,th}=polar(pl.pos); if(r>R_KERB+.3) return dir>0?th:th+Math.PI; return th+Math.PI/2+(dir>0?0:Math.PI); }

/* ===================== comic page-turn between places ===================== */
let wiping=false;
function wipe(label,mid){ if(wiping) return; wiping=true; const w=$('wipe'); $('wipe-cap').textContent=label; w.classList.remove('out'); w.classList.add('in');
  setTimeout(()=>{ mid(); setTimeout(()=>{ w.classList.remove('in'); w.classList.add('out'); setTimeout(()=>{ w.classList.remove('out'); wiping=false; },720); },380); },640); }

/* ===================== portfolio sheet ===================== */
let artN=0;
function coverArt(kind,a,b){ const id='d'+(artN++); const ink='#170911';
  const dots=`<pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4.5" cy="4.5" r="1.9" fill="rgba(0,0,0,.16)"/></pattern>`;
  const art={
    match:`<g transform="rotate(-6 100 100)"><rect x="48" y="44" width="92" height="112" rx="8" fill="#fff8ec" stroke="${ink}" stroke-width="5"/><rect x="60" y="56" width="68" height="62" fill="${b}"/><path d="M74 108 q20 -40 40 0 z" fill="${ink}" opacity=".85"/></g>
      <g transform="rotate(7 220 100)"><rect x="180" y="44" width="92" height="112" rx="8" fill="#fff8ec" stroke="${ink}" stroke-width="5"/><rect x="192" y="56" width="68" height="62" fill="${b}"/><path d="M206 110 q20 -34 40 0 z" fill="${ink}" opacity=".6"/></g>
      <path d="M140 100 L180 100" stroke="${ink}" stroke-width="4" stroke-dasharray="7 6"/><circle cx="160" cy="100" r="25" fill="#ffd84a" stroke="${ink}" stroke-width="5"/><text x="160" y="113" font-family="Bangers,Impact" font-size="36" text-anchor="middle" fill="${ink}">?</text>
      <g transform="rotate(-8 160 172)"><rect x="112" y="158" width="96" height="28" fill="none" stroke="#c43a3a" stroke-width="4"/><text x="160" y="180" font-family="Bangers,Impact" font-size="20" text-anchor="middle" fill="#c43a3a">REVIEW</text></g>`,
    research:`<rect x="64" y="46" width="124" height="120" rx="6" fill="#fff8ec" stroke="${ink}" stroke-width="5"/>${[0,1,2,3].map(i=>`<rect x="${82+i*24}" y="${140-[30,58,44,80][i]}" width="16" height="${[30,58,44,80][i]}" fill="${i===3?b:ink}"/>`).join('')}
      <circle cx="222" cy="92" r="34" fill="none" stroke="${ink}" stroke-width="8"/><path d="M246 116 L276 148" stroke="${ink}" stroke-width="12" stroke-linecap="round"/>`,
    code:`<rect x="58" y="42" width="204" height="122" rx="10" fill="#1c1420" stroke="${ink}" stroke-width="5"/><rect x="58" y="42" width="204" height="22" rx="10" fill="${b}"/>
      <circle cx="74" cy="53" r="4" fill="#fff8ec"/><circle cx="88" cy="53" r="4" fill="#fff8ec"/><text x="160" y="132" font-family="Bangers,Impact" font-size="56" text-anchor="middle" fill="#ffd84a">&lt;/&gt;</text>`,
    spark:`<path d="M160 22 L182 78 L240 62 L200 106 L246 146 L186 140 L172 186 L150 142 L92 160 L124 112 L78 72 L138 80 Z" fill="#ffd84a" stroke="${ink}" stroke-width="5"/>
      <text x="164" y="124" font-family="Bangers,Impact" font-size="44" text-anchor="middle" fill="${ink}">AI</text>`,
    notebook:`<g transform="rotate(-5 160 100)"><rect x="92" y="30" width="136" height="150" rx="6" fill="#6f1a32" stroke="${ink}" stroke-width="5"/><rect x="110" y="62" width="100" height="48" fill="#efdcbc"/>
      <text x="160" y="94" font-family="Bangers,Impact" font-size="26" text-anchor="middle" fill="#4a0f22">NOTES</text><rect x="92" y="150" width="136" height="9" fill="#ffb347"/></g>`,
    planned:`<g stroke="rgba(255,255,255,.35)" stroke-width="1">${Array.from({length:16},(_,i)=>`<path d="M${i*20} 0 V200"/>`).join('')}${Array.from({length:10},(_,i)=>`<path d="M0 ${i*20} H320"/>`).join('')}</g>
      <rect x="84" y="50" width="152" height="100" rx="10" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 9"/>
      <g transform="rotate(-9 160 100)"><rect x="96" y="80" width="128" height="40" fill="none" stroke="#ffd84a" stroke-width="5"/><text x="160" y="111" font-family="Bangers,Impact" font-size="30" text-anchor="middle" fill="#ffd84a">PLANNED</text></g>`};
  return `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${dots}</defs><rect width="320" height="200" fill="${a}"/><rect width="320" height="200" fill="url(#${id})"/>${art[kind]||''}</svg>`; }
const ART_COL={match:['#e98a3b','#2f7f86'],research:['#2f6a8a','#ffb347'],code:['#7c1e37','#e98a3b'],spark:['#c95a8a','#ffd84a'],notebook:['#e3c98f','#6f1a32'],planned:['#2b3a6e','#ffd84a']};
const esc2=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sheetFilter='All';
function renderSheet(){
  const places=['All','Riverlight Docks','The Necklace','Planned'];
  $('sh-chips').innerHTML=places.map(p=>`<button class="chip" data-f="${p}" aria-pressed="${p===sheetFilter}">${p}</button>`).join('');
  $('sh-grid').innerHTML=CONFIG.projects.map((p,i)=>`<button class="card" data-id="${p.id}" style="--i:${i}" ${sheetFilter!=='All'&&p.place!==sheetFilter?'hidden':''}>
    <span class="cover">${coverArt(p.art,...(ART_COL[p.art]||['#333','#999']))}</span>
    <span class="bd"><span class="place">${esc2(p.place)}</span><h4>${esc2(p.title)}</h4><p>${esc2(p.summary)}</p>
    <span class="ft"><span class="tag ${p.kind}">${esc2(p.status)}</span><span>Open →</span></span></span></button>`).join('');
}
$('sh-chips').addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b) return; sheetFilter=b.dataset.f;
  document.querySelectorAll('#sh-chips .chip').forEach(c=>c.setAttribute('aria-pressed',c.dataset.f===sheetFilter));
  document.querySelectorAll('#sh-grid .card').forEach(c=>{ const p=CONFIG.projects.find(q=>q.id===c.dataset.id); c.hidden=sheetFilter!=='All'&&p.place!==sheetFilter; }); });
$('sh-grid').addEventListener('click',e=>{ const c=e.target.closest('.card'); if(c) openDetail(c.dataset.id); });
function openSheet(filter){ sheetFilter=filter||'All'; renderSheet(); openPanel('projects'); }
function openProject(id){ openSheet('All'); setTimeout(()=>openDetail(id),420); }
function openDetail(id){ const p=CONFIG.projects.find(q=>q.id===id); if(!p) return; const d=$('detail');
  d.innerHTML=`<span class="cover">${coverArt(p.art,...(ART_COL[p.art]||['#333','#999']))}</span><div class="dt-bd">
    <div class="place">${esc2(p.place)}</div><h3 class="dt-title" style="font-size:40px;margin:6px 0 10px">${esc2(p.title)}</h3><span class="tag ${p.kind}">${esc2(p.status)}</span>
    <h5>What it is</h5><p>${esc2(p.summary)}</p><h5>More</h5><p>${esc2(p.body)}</p>
    ${p.goto?`<h5>In the world</h5><p>${p.goto==='bench'?'On The Necklace, inside the purse at the sea-facing bench.':'At Riverlight Docks, as a stop you can walk up to.'}</p>`:''}
    <div class="dt-actions">${p.goto?`<button class="go" data-go="${p.goto}">Go there in the world →</button>`:''}<button data-dclose>Back to projects</button></div></div>`;
  d.classList.add('show'); d.querySelector('button').focus({preventScroll:true}); }
function closeDetail(){ $('detail').classList.remove('show'); }
$('detail').addEventListener('click',e=>{ if(e.target.closest('[data-dclose]')) closeDetail();
  const g=e.target.closest('[data-go]'); if(g){ closeDetail(); closePanel(); goTo(g.dataset.go); } });
function goTo(where){ if(where==='bench') wipe('Back on The Necklace…',()=>enterMumbai(P(121.0,BENCH.th+.03),BENCH.th+Math.PI/2+Math.PI));
  else { const k=LIV_KIOSKS.find(k=>k.goto===where); wipe(area==='liverpool'?'Over here…':'Meanwhile, at Riverlight Docks…',()=>enterLiverpool(k?k.stand:null)); } }
renderSheet();

/* ===================== Riverlight Docks waterfront ===================== */
let area='mumbai';
const WB={};
const LIV=new THREE.Vector3(0,0,-3400), LV=(x,y,z)=>new THREE.Vector3(LIV.x+x,LIV.y+y,LIV.z+z);
REGIONS.push({rect:true,x0:LIV.x-68,x1:LIV.x+68,z0:LIV.z+1.4,z1:LIV.z+15},{rect:true,x0:LIV.x-8,x1:LIV.x+8,z0:LIV.z+14,z1:LIV.z+24});
const LIV_KIOSKS=[{id:'pif',x:-44,goto:'liv-pif'},{id:'msc',x:-22,goto:'liv-msc'},{id:'alrahma',x:22,goto:'liv-alrahma'},{id:'payslay',x:44,goto:'liv-payslay'}];
{
  const quayTex=pavingTex.clone(); quayTex.repeat.set(1,1); quayTex.needsUpdate=true;
  const quay=new THREE.Mesh(new THREE.BoxGeometry(180,3,32),[toon('#6c6866'),toon('#6c6866'),toon('#ffffff',{map:(()=>{const t=pavingTex.clone(); t.repeat.set(180/2.4,32/2.4); t.needsUpdate=true; return t;})()}),toon('#6c6866'),toon('#5d5856'),toon('#6c6866')]);
  quay.position.copy(LV(0,-1.5,16)); scene.add(quay);
  { const gnd=new THREE.Mesh(new THREE.PlaneGeometry(600,400).rotateX(-Math.PI/2),toon('#2a2430')); gnd.position.copy(LV(0,.01,232)); scene.add(gnd); }
  const iron=toon('#1b1a20');
  { const n=88, im=new THREE.InstancedMesh(new THREE.CylinderGeometry(.04,.04,1.05,6),iron,n); for(let i=0;i<n;i++){ tmpM.makeTranslation(LIV.x-87+i*2,LIV.y+.52,LIV.z+.7); im.setMatrixAt(i,tmpM);} scene.add(im); }
  for(const y of [.82,1.05]){ const r=new THREE.Mesh(new THREE.BoxGeometry(176,.06,.06),iron); r.position.copy(LV(0,y,.7)); scene.add(r); }
  // lamps (they also feed the shared light pool)
  const xs=[]; for(let x=-66;x<=66;x+=12) xs.push(x);
  const im=new THREE.InstancedMesh(lampGeo,iron,xs.length); LAMP.ims.push(im); const _p0=0, pools=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),LAMP.poolMat,xs.length);
  xs.forEach((x,i)=>{ const base=LV(x,0,1.2); tmpQ.identity(); tmpM.compose(base,tmpQ,tmpS.set(1,1,1)); im.setMatrixAt(i,tmpM);
    const bulb=LV(x,6.72,2.65); lamps.push({th:0,r:0,yaw:0,bulb,street:true,liv:true});
    const s1=new THREE.Sprite(LAMP.glowMat); s1.position.copy(bulb); s1.scale.setScalar(1.3); scene.add(s1);
    tmpM.compose(LV(x,.03,2.65),tmpQ,tmpS.set(10,1,10)); pools.setMatrixAt(i,tmpM); addCol(base,.24); });
  scene.add(im,pools);
  // red-brick dock warehouses with colonnades
  const brick=toon('#8b3d2e',{map:facadeMap.clone(),emissive:'#ffb35a',emissiveMap:facadeLit.clone(),emissiveIntensity:1}); brick.map.repeat.set(2.2,.7); brick.emissiveMap.repeat.set(2.2,.7); brick.map.needsUpdate=brick.emissiveMap.needsUpdate=true; buildMats.push(brick);
  const cream=toon('#e7dcc8');
  for(const [x0,x1] of [[-88,-14],[14,88]]){ const w=x1-x0, cx=(x0+x1)/2;
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,15,20),brick); b.position.copy(LV(cx,7.5,48)); scene.add(b);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(w,1,21),toon('#3b3a40')); roof.position.copy(LV(cx,15.4,48)); scene.add(roof);
    const ncol=Math.floor(w/4.6); const cols=new THREE.InstancedMesh(new THREE.CylinderGeometry(.55,.6,5.2,12),cream,ncol);
    for(let i=0;i<ncol;i++){ tmpM.makeTranslation(LIV.x+x0+2.3+i*4.6,LIV.y+2.6,LIV.z+37.4); cols.setMatrixAt(i,tmpM);} scene.add(cols);
    const arch=new THREE.Mesh(new THREE.BoxGeometry(w,.9,1.4),cream); arch.position.copy(LV(cx,5.6,37.6)); scene.add(arch); }
  // three grand waterfront buildings further along (stylised, original)
  const stone=toon('#d6cbb8',{map:facadeMap.clone(),emissive:'#ffcf8a',emissiveMap:facadeLit.clone(),emissiveIntensity:1}); stone.map.repeat.set(2,2); stone.emissiveMap.repeat.set(2,2); stone.map.needsUpdate=stone.emissiveMap.needsUpdate=true; buildMats.push(stone);
  const ga=new THREE.Mesh(new THREE.BoxGeometry(34,34,26),stone); ga.position.copy(LV(118,17,40)); scene.add(ga);
  for(const dx of [-12,12]){ const tw=new THREE.Mesh(new THREE.BoxGeometry(8,22,8),stone); tw.position.copy(LV(118+dx,45,34)); scene.add(tw);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(4.2,16,10,0,Math.PI*2,0,Math.PI/2),toon('#5f8a7a')); dome.position.copy(LV(118+dx,56,34)); scene.add(dome);
    const face=new THREE.Mesh(new THREE.CircleGeometry(2.6,24),new THREE.MeshBasicMaterial({color:'#fff1cf'})); face.position.copy(LV(118+dx,48,29.95)); face.rotation.y=Math.PI; scene.add(face); }
  const gb=new THREE.Mesh(new THREE.BoxGeometry(30,24,26),stone); gb.position.copy(LV(156,12,44)); scene.add(gb);
  const gd=new THREE.Mesh(new THREE.SphereGeometry(9,20,12,0,Math.PI*2,0,Math.PI/2),toon('#6f8f86')); gd.position.copy(LV(156,24,44)); scene.add(gd);
  // The Workbench: the engineering workspace
  const wb=new THREE.Group(); wb.position.copy(LV(0,0,36));
  const frame=toon('#1f1b24'); const glow=new THREE.MeshBasicMaterial({color:'#ffd9a0'});
  const box=new THREE.Mesh(new THREE.BoxGeometry(18,10,14),frame); box.position.y=5; wb.add(box);
  const itex=canvasTex(1024,480,(c,w,h)=>{ const gr=c.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#ffcf8f'); gr.addColorStop(1,'#d9874a'); c.fillStyle=gr; c.fillRect(0,0,w,h);
    c.fillStyle='rgba(60,25,30,.85)'; for(let i=0;i<5;i++){ const x=60+i*195; c.fillRect(x,300,150,16); c.fillRect(x+12,316,10,90); c.fillRect(x+128,316,10,90);
      c.fillStyle='#1d1820'; c.fillRect(x+30,214,90,70); c.fillStyle='#7fd4c8'; for(let l=0;l<5;l++) c.fillRect(x+38,226+l*11,30+((i*7+l*13)%45),5); c.fillStyle='rgba(60,25,30,.85)'; c.fillRect(x+70,284,10,16); }
    c.fillStyle='rgba(60,25,30,.7)'; for(const x of [140,560,820]){ c.beginPath(); c.arc(x,236,22,0,7); c.fill(); c.fillRect(x-26,258,52,90); }
    c.fillStyle='rgba(255,255,255,.9)'; c.fillRect(380,40,260,120); c.fillStyle='#7c1e37'; c.font='700 30px "DM Sans", sans-serif'; c.fillText('same product?',410,95); c.fillText('→ human review',410,135); });
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(16,7.5),new THREE.MeshBasicMaterial({map:itex})); glass.position.set(0,4.2,-7.02); glass.rotation.y=Math.PI; wb.add(glass);
  for(let i=-3;i<=3;i++){ const m=new THREE.Mesh(new THREE.BoxGeometry(.25,7.6,.3),frame); m.position.set(i*2.3,4.2,-7.1); wb.add(m); }
  const wtex=canvasTex(1024,170,(c,w,h)=>{c.fillStyle='#7c1e37';c.fillRect(0,0,w,h);c.fillStyle='#ffd48f';c.textAlign='center';c.textBaseline='middle';
    c.font='800 112px "Big Shoulders Display", Impact, sans-serif';c.fillText('THE WORKBENCH',w/2,h/2+6);});
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(14,2.3),new THREE.MeshBasicMaterial({map:wtex})); sign.position.set(0,9.1,-7.05); sign.rotation.y=Math.PI; wb.add(sign);
  const wl=new THREE.PointLight('#ffc78a',40,24,1.4); wl.position.set(0,4,-9); wb.add(wl);
  scene.add(wb); WB.group=wb; WB.keep=[glass,sign]; WB.sign=sign;
  // project kiosks along the promenade: comic posters
  LIV_KIOSKS.forEach(k=>{ const p=CONFIG.projects.find(q=>q.id===k.id); const g=new THREE.Group(); g.position.copy(LV(k.x,0,13.4)); g.rotation.y=Math.PI;
    const tex=canvasTex(512,640,(c,w,h)=>{ const [a,b]=ART_COL[p.art]; c.fillStyle=a;c.fillRect(0,0,w,h);
      c.fillStyle='rgba(0,0,0,.16)'; for(let y=0;y<h;y+=14) for(let x=(y/14%2)*7;x<w;x+=14){ c.beginPath(); c.arc(x,y,3,0,7); c.fill(); }
      c.fillStyle='#fff8ec';c.fillRect(30,30,w-60,250);c.strokeStyle='#170911';c.lineWidth=8;c.strokeRect(30,30,w-60,250);
      c.fillStyle='#170911';c.textAlign='center';c.font='800 30px "DM Sans", sans-serif';c.fillText(p.place.toUpperCase()+' · PROJECT',w/2,80);
      c.font='800 64px "Big Shoulders Display", Impact, sans-serif'; const words=p.title.toUpperCase().split(' '); let line='',y=150; const lines=[];
      for(const wd of words){ const t=line?line+' '+wd:wd; if(c.measureText(t).width>w-110){ lines.push(line); line=wd; } else line=t; } lines.push(line); lines.slice(0,2).forEach((l,i)=>c.fillText(l,w/2,150+i*66));
      c.fillStyle='#ffd84a';c.fillRect(60,330,w-120,70);c.strokeRect(60,330,w-120,70);c.fillStyle='#170911';c.font='700 34px "DM Sans", sans-serif';c.fillText(p.status,w/2,377);
      c.fillStyle='#fff8ec';c.font='600 30px "DM Sans", sans-serif';c.fillText('Press E to read',w/2,470); });
    const board=new THREE.Mesh(new THREE.BoxGeometry(2.2,2.75,.12),[frame,frame,frame,frame,new THREE.MeshBasicMaterial({map:tex}),frame]); board.position.y=2.2; g.add(board);
    for(const dx of [-.95,.95]){ const leg=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1,6),frame); leg.position.set(dx,.5,0); g.add(leg); }
    scene.add(g); addCol(g.position,.6); k.stand=LV(k.x,0,10.6); });
  // arrivals sign: fly home
  { const tex=canvasTex(512,220,(c,w,h)=>{c.fillStyle='#ffd23a';c.fillRect(0,0,w,h);c.fillStyle='#111';c.textAlign='center';c.font='800 84px "Big Shoulders Display", Impact, sans-serif';
      c.fillText('ARRIVALS',w/2,100);c.font='600 34px "DM Sans", sans-serif';c.fillText('Fly back to The Necklace →',w/2,168);});
    const g=new THREE.Group(); g.position.copy(LV(-62,0,13)); g.rotation.y=Math.PI;
    const b=new THREE.Mesh(new THREE.BoxGeometry(3.2,1.4,.12),[iron,iron,iron,iron,new THREE.MeshBasicMaterial({map:tex}),iron]); b.position.y=2.6; g.add(b);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2.6,8),iron); post.position.y=1.3; g.add(post); scene.add(g); addCol(g.position,.3); }
  // a ferry crossing the river, and the far shore's lights
  const ferry=new THREE.Group(); const hull=new THREE.Mesh(new THREE.BoxGeometry(30,4,9),toon('#20222c')); hull.position.y=-.4; ferry.add(hull);
  const deck=new THREE.Mesh(new THREE.BoxGeometry(18,3.4,7),toon('#e9e2d5')); deck.position.y=3.3; ferry.add(deck);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(18.2,.6,7.2),new THREE.MeshBasicMaterial({color:'#ffcf86'})); stripe.position.y=3.5; ferry.add(stripe);
  const fun=new THREE.Mesh(new THREE.CylinderGeometry(1,1.1,3,12),toon('#c43a3a')); fun.position.set(-3,6.4,0); ferry.add(fun);
  ferry.position.copy(LV(0,-1.6,-90)); scene.add(ferry); LIV.ferry=ferry;
  const pts=[]; for(let i=0;i<500;i++){ pts.push(LIV.x-1600+Math.random()*3200, Math.random()*14, LIV.z-1150-Math.random()*120); }
  const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  scene.add(new THREE.Points(pg,new THREE.PointsMaterial({color:'#ffd9a0',size:2,sizeAttenuation:false,fog:false})));
  // waterfront walkers
  addNPC({kind:'line',A:LV(-60,0,5),B:LV(60,0,5),v:1.2,style:1,s0:.3});
  addNPC({kind:'line',A:LV(-55,0,9),B:LV(55,0,9),v:1.05,style:7,s0:.75});
  addNPC({kind:'line',A:LV(-60,0,3.2),B:LV(60,0,3.2),v:3.0,style:6,s0:.5});
  for(const [x,st] of [[-30,3],[-29.4,5],[30,4]]) addNPC({kind:'lean',at:LV(x,0,1.75),face:Math.PI,style:st,talk:1});
}
interactables.push(
  {id:'workbench',at:LV(0,0,26),r:4.5,label:'Enter The Workbench',fn:()=>openSheet('Riverlight Docks')},
  {id:'arrivals',at:LV(-62,0,10.6),r:3,label:'Fly back to The Necklace',fn:()=>wipe('Back to The Necklace…',()=>enterMumbai())},
  ...LIV_KIOSKS.map(k=>({id:'k-'+k.id,at:LV(k.x,0,11),r:2.8,label:'Read: '+CONFIG.projects.find(q=>q.id===k.id).title,fn:()=>openProject(k.id)})));
function placePlayer(at,yaw){ pl.pos.copy(at); pl.yaw=yaw; pl.speed=pl.anim=0; pl.mode='free'; pl.seq=null; pl.sit=0; notebook.g.visible=false;
  cam.yaw=yaw; cam.shot=null; cam.intro=.6; cam.pos.set(at.x-Math.sin(yaw)*7,4,at.z-Math.cos(yaw)*7); cam.look.set(at.x,1.4,at.z); poseAcc=1; }
function enterLiverpool(at){ area='liverpool'; visited.liverpool=true; placePlayer(at||LV(-50,0,8),Math.PI/2+.25);
  document.body.classList.remove('cine'); document.querySelector('#nameplate .kicker').textContent='Riverlight Docks · waterfront';
  setTimeout(()=>toast('Riverlight Docks.','Control is yours'),700); }
function enterMumbai(at,yaw){ area='mumbai'; placePlayer(at||P(124.3,TH_SPAWN),yaw??spawnYaw); document.body.classList.remove('cine');
  document.querySelector('#nameplate .kicker').textContent='The Necklace · bay promenade'; gateParts.doors.forEach(d=>d.m.position.x=d.s*.81); }

/* ===================== the flight: The Necklace → Greyfield → Millstone → Riverlight Docks ===================== */
const cine={on:false,t:0,built:false,flags:{}};
let activeCam=camera; const CINE_END=25;
function buildPlane(){
  const g=new THREE.Group(); const white=toon('#f3f0ea'), burg=toon('#7c1e37'), amber=toon('#e2a13b'), grey=toon('#8b9099'), dark=toon('#1c1a22');
  g.add(new THREE.Mesh(new THREE.CapsuleGeometry(2,30,10,24).rotateZ(Math.PI/2),white));
  const st1=new THREE.Mesh(new THREE.BoxGeometry(31,.42,4.08),burg); st1.position.y=-.45; g.add(st1);
  const st2=new THREE.Mesh(new THREE.BoxGeometry(31,.14,4.1),amber); st2.position.y=-.1; g.add(st2);
  for(const sd of [-1,1]){ const w=new THREE.Mesh(new THREE.BoxGeometry(6.5,.4,17),white); w.position.set(-1,-1,sd*9.8); w.rotation.y=sd>0?-.42:.42; g.add(w);
    const eng=new THREE.Mesh(new THREE.CylinderGeometry(1.05,.9,4.2,16).rotateZ(Math.PI/2),grey); eng.position.set(1.2,-2.2,sd*7); g.add(eng);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.02,.14,8,18).rotateY(Math.PI/2),dark); ring.position.set(3.3,-2.2,sd*7); g.add(ring);
    const hs=new THREE.Mesh(new THREE.BoxGeometry(3.4,.25,6.5),white); hs.position.set(-15.2,.8,sd*3.6); hs.rotation.y=sd>0?-.35:.35; g.add(hs); }
  const fin=new THREE.Mesh(new THREE.BoxGeometry(5.2,6.4,.36),burg); fin.position.set(-14.4,4.6,0); fin.rotation.z=.45; g.add(fin);
  const band=new THREE.Mesh(new THREE.BoxGeometry(5.3,.6,.4),amber); band.position.set(-14.1,4.2,0); band.rotation.z=.45; g.add(band);
  const cock=new THREE.Mesh(new THREE.BoxGeometry(1.1,.45,2.6),dark); cock.position.set(16.2,.75,0); cock.rotation.z=-.35; g.add(cock);
  // cabin windows, some lit
  const winGeo=new THREE.BoxGeometry(.5,.7,.12); const xsW=[]; for(let x=-12;x<=12.4;x+=1.05) xsW.push(x);
  for(const sd of [-1,1]){ const im=new THREE.InstancedMesh(winGeo,new THREE.MeshBasicMaterial({color:'#ffffff'}),xsW.length);
    xsW.forEach((x,i)=>{ tmpQ.identity(); tmpM.compose(new THREE.Vector3(x,.5,sd*1.97),tmpQ,tmpS.set(1,1,1)); im.setMatrixAt(i,tmpM); im.setColorAt(i,new THREE.Color(Math.random()<.55?'#ffcf86':'#2b2533')); }); g.add(im); }
  // seat 23A: the window with Siddique in it
  const win=new THREE.Group(); win.position.set(3.25,.42,2.03); g.add(win);
  const cabin=new THREE.Mesh(new THREE.PlaneGeometry(.95,1.15),new THREE.MeshBasicMaterial({color:'#ffcf8f'})); win.add(cabin);
  { const hood=toon('#211f24'); const sh=new THREE.Mesh(new THREE.SphereGeometry(.5,24,14),hood); sh.scale.set(.62,.34,.42); sh.position.set(-.04,-.6,-.02); win.add(sh);
    const nk=new THREE.Mesh(new THREE.CylinderGeometry(.062,.068,.2,14),toon('#a8714f')); nk.position.set(-.04,-.34,.04); win.add(nk);
    const col=new THREE.Mesh(new THREE.TorusGeometry(.1,.035,8,20),hood); col.rotation.x=Math.PI/2; col.position.set(-.04,-.42,.03); win.add(col); }
  const head=(windowHead||hero.J.head).clone(true); head.position.set(-.04,-.2,.06); head.scale.setScalar(1.25); head.rotation.set(0,-.35,0); win.add(head);
  const frameM=toon('#d9d4cc'); for(const [w,h,x,y] of [[1.15,.12,0,.6],[1.15,.12,0,-.6],[.12,1.3,.54,0],[.12,1.3,-.54,0]]){ const f=new THREE.Mesh(new THREE.BoxGeometry(w,h,.34),frameM); f.position.set(x,y,.14); win.add(f); }
  const fl=new THREE.PointLight('#ffd9a8',6,3,1.2); fl.position.set(.2,.2,.9); win.add(fl);
  cine.face=head; return g; }
function buildCine(){
  const S=new THREE.Scene(); S.fog=new THREE.Fog('#000',300,2200); cine.scene=S;
  cine.cam=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.1,6000);
  cine.sky=new THREE.Mesh(sky.geometry,sky.material); cine.sky.renderOrder=-10; S.add(cine.sky);
  const h=new THREE.HemisphereLight(), sl=new THREE.DirectionalLight(), fl=new THREE.DirectionalLight(); S.add(h,sl,fl); cine.lightsSet=[h,sl,fl];
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(14000,14000).rotateX(-Math.PI/2),toon('#1c2620')); ground.position.y=-.06; S.add(ground);
  const rw=new THREE.Mesh(new THREE.PlaneGeometry(2600,46).rotateX(-Math.PI/2),toon('#2d2b32')); rw.position.set(1200,0,0); S.add(rw);
  { const im=new THREE.InstancedMesh(new THREE.BoxGeometry(14,.03,.8),toon('#ece6d8'),78); for(let i=0;i<78;i++){ tmpM.makeTranslation(i*32,.02,0); im.setMatrixAt(i,tmpM);} S.add(im); }
  // edge lights: they start as The Necklace's necklace and straighten into the runway
  const N=120; cine.N=N; cine.arc=[]; cine.line=[];
  for(let i=0;i<N;i++){ const sd=i%2?1:-1, u=Math.floor(i/2)/(N/2-1);
    cine.line.push(new THREE.Vector3(u*1900-60,.6,sd*24));
    const th=lerp(-1.1,1.6,u), R=sd>0?330:300; cine.arc.push(new THREE.Vector3(700+Math.sin(th)*R,.6,-260+Math.cos(th)*R)); }
  const lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(N*3),3));
  cine.lights=new THREE.Points(lg,new THREE.PointsMaterial({map:glowTex,color:'#ffc46a',size:14,sizeAttenuation:false,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})); cine.lights.frustumCulled=false; S.add(cine.lights);
  // Greyfield: city lights around the airport + a sign by the runway
  { const pts=[]; for(let i=0;i<2600;i++){ const a=Math.random()*6.28, d=200+Math.random()*2400; pts.push(900+Math.cos(a)*d,1+Math.random()*3,Math.sin(a)*d*.8); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    cine.city=new THREE.Points(g,new THREE.PointsMaterial({color:'#ffd9a0',size:2.2,sizeAttenuation:false,fog:false})); cine.city.visible=false; S.add(cine.city);
    const tex=canvasTex(1024,200,(c,w,h)=>{c.fillStyle='#161417';c.fillRect(0,0,w,h);c.fillStyle='#ffd23a';c.textAlign='center';c.font='800 120px "Big Shoulders Display", Impact, sans-serif';c.fillText('GREYFIELD AIRPORT',w/2,140);});
    cine.lhr=new THREE.Mesh(new THREE.BoxGeometry(26,5,.4),[toon('#161417'),toon('#161417'),toon('#161417'),toon('#161417'),new THREE.MeshBasicMaterial({map:tex}),toon('#161417')]);
    cine.lhr.position.set(1010,5,-44); cine.lhr.visible=false; S.add(cine.lhr);
    const leg=new THREE.Mesh(new THREE.BoxGeometry(.6,2.5,.6),toon('#333')); leg.position.set(0,-3.7,0); cine.lhr.add(leg); }
  // cloud deck for the cruise
  { const geo=new THREE.IcosahedronGeometry(1,1), n=420, im=new THREE.InstancedMesh(geo,toon('#e8e2f0'),n);
    for(let i=0;i<n;i++){ const s=12+Math.random()*26; tmpQ.setFromEuler(new THREE.Euler(Math.random(),Math.random(),Math.random()));
      tmpM.compose(new THREE.Vector3(2600+Math.random()*1400,1150+Math.random()*22,(Math.random()-.5)*700),tmpQ,tmpS.set(s,s*.45,s)); im.setMatrixAt(i,tmpM); } S.add(im); }
  // the plane
  cine.plane=buildPlane(); S.add(cine.plane);
  // touchdown smoke
  cine.puffs=[]; for(let i=0;i<14;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:'#e9e2da',transparent:true,depthWrite:false,opacity:0})); S.add(sp); cine.puffs.push({s:sp,v:new THREE.Vector3(),life:0}); }
  // Millstone, through the cab window
  { const MZ=-5000; const road=new THREE.Mesh(new THREE.PlaneGeometry(800,14).rotateX(-Math.PI/2),toon('#2b2830')); road.position.set(0,.01,MZ); S.add(road);
    const barrier=new THREE.Mesh(new THREE.BoxGeometry(800,.8,.3),toon('#8d8b88')); barrier.position.set(0,.4,MZ+16); S.add(barrier);
    _seed=99; for(let x=-260;x<120;){ const w=14+rand()*18, h=18+rand()*58, d=16, col=['#5a4a52','#6d5a4f','#4a4f62','#7a6656'][(rand()*4)|0];
      const m=toon(col,{map:facadeMap.clone(),emissive:'#ffcf8a',emissiveMap:facadeLit.clone(),emissiveIntensity:1.2}); m.map.repeat.set(w/30,h/26); m.emissiveMap.repeat.copy(m.map.repeat); m.map.needsUpdate=m.emissiveMap.needsUpdate=true;
      const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); b.position.set(x+w/2,h/2,MZ+60+rand()*40); S.add(b); x+=w+2+rand()*6; }
    const tower=new THREE.Mesh(new THREE.BoxGeometry(14,150,14),toon('#3d4a63',{emissive:'#9fd0ff',emissiveIntensity:.15})); tower.position.set(-60,75,MZ+140); S.add(tower);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(16,8,6),toon('#3d4a63')); cap.position.set(-60,152,MZ+140); cap.rotation.z=.25; S.add(cap);
    const sign=(txt,sub,x)=>{ const t=canvasTex(512,256,(c,w,h)=>{c.fillStyle='#1d4f9a';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(10,10,w-20,h-20);c.fillStyle='#fff';c.textAlign='center';
        c.font='800 82px "Big Shoulders Display", Impact, sans-serif';c.fillText(txt,w/2,118);c.font='600 40px "DM Sans", sans-serif';c.fillText(sub,w/2,190);});
      const b=new THREE.Mesh(new THREE.PlaneGeometry(9,4.5),new THREE.MeshBasicMaterial({map:t})); b.position.set(x,5.5,MZ+14); b.rotation.y=Math.PI; S.add(b);
      const p=new THREE.Mesh(new THREE.BoxGeometry(.3,4,.3),toon('#555')); p.position.set(x,2,MZ+14); S.add(p); };
    sign('MILLSTONE','City centre',-150); sign('LONG ROAD','Riverlight Docks →',-20);
    for(let x=-300;x<200;x+=22){ const l=new THREE.Sprite(LAMP.glowMat); l.position.set(x,7,MZ+11); l.scale.setScalar(3); S.add(l); } }
  cine.built=true; }
function startCine(){ if(!cine.built) buildCine(); if(cine.on) return;
  wipe('Now boarding…',()=>{ pl.seq=null; cam.shot=null; pl.mode='cine'; cine.on=true; cine.t=0; cine.flags={}; activeCam=cine.cam; document.body.classList.add('cine'); }); }
function endCine(){ if(cine.ending) return; cine.ending=true;
  wipe('Meanwhile, at Riverlight Docks…',()=>{ cine.on=false; cine.ending=false; activeCam=camera; $('cab').classList.remove('on'); enterLiverpool(); }); }
function skipCine(){ endCine(); }
$('btn-skip').addEventListener('click',skipCine);
document.querySelectorAll('[data-board]').forEach(b=>b.addEventListener('click',()=>{ closePanel(); setTimeout(startCine,200); }));
function once(k,fn){ if(!cine.flags[k]){ cine.flags[k]=1; fn(); } }
function updateCine(dt){
  const t=(cine.t+=dt), C=cine.cam, PL=cine.plane, N=cine.N; let speed=0;
  if(t<10){ const m=sm(seg(t,.6,3.8)), pos=cine.lights.geometry.attributes.position;
    for(let i=0;i<N;i++){ tmpV.copy(cine.arc[i]).lerp(cine.line[i],m); pos.setXYZ(i,tmpV.x,tmpV.y,tmpV.z); } pos.needsUpdate=true; }
  cine.city.visible=cine.lhr.visible=t>15.5&&t<20; $('cab').classList.toggle('on',t>=20);
  if(t<4.5){ PL.position.set(14,3.1,0); PL.rotation.set(0,0,0); const k=sm(t/4.5);
    C.position.set(lerp(260,-34,k),lerp(120,8,k),lerp(-760,24,k)); C.lookAt(lerp(700,40,k),lerp(-20,2,k),lerp(-120,0,k));
    once('c1',()=>toast('Boarding.','The Necklace becomes a runway')); }
  else if(t<9.5){ const u=t-4.5, x=14+9.5*u*u, lift=Math.max(0,x-150); PL.position.set(x,3.1+Math.pow(lift,1.35)*.05,0); PL.rotation.set(0,0,Math.min(.2,lift*.0025));
    C.position.set(x-24,5+(PL.position.y-3.1)*.65,28); C.lookAt(x+6,PL.position.y,0); speed=clamp(u/2.5,0,1);
    once('c2',()=>{ toast('Take-off','The Necklace → Greyfield'); audio.whoosh(2); }); if(u>.8) once('b1',()=>bam('VRRROOOM!',PL.position.clone().add(tmpV.set(-12,3,0)),null,0,true)); }
  else if(t<15.5){ const u=t-9.5; PL.position.set(3000+u*18,1200,0); PL.rotation.set(0,0,0);
    const rx=lerp(-17,3.6,sm(u/4.2)), d=lerp(6.5,4.7,sm((u-3.4)/2)); C.position.set(PL.position.x+rx,1200.7,d); C.lookAt(PL.position.x+rx-.25+(u>4.2?0:1.2),1200.45,0);
    once('c3',()=>toast('Seat 23A','Somewhere over the sea')); if(u>4.6) once('b2',()=>bam('ZZZ…',PL.position.clone().add(tmpV.set(3.6,1.3,2.4)),null,0)); }
  else if(t<20){ const u=t-15.5, x=640+u*58, y=Math.max(3.1,42-u*10.5); PL.position.set(x,y,0); PL.rotation.set(0,0,y>3.2?.07:.02);
    C.position.set(880,2.6,36); C.lookAt(x,y,0);
    once('c4',()=>toast('Greyfield Airport','Touchdown'));
    if(y<=3.1) once('td',()=>{ bam('SCREECH!',PL.position.clone().setY(1),null,0,true); audio.skid(); cine.puffs.forEach(p=>{ p.s.position.copy(PL.position).add(tmpV.set(-1,-2.6,(Math.random()-.5)*14)); p.v.set(-6-Math.random()*6,1+Math.random()*2,(Math.random()-.5)*3); p.life=1.4; }); }); }
  else { const u=t-20; C.position.set(-240+u*34,1.6,-5000); C.lookAt(-240+u*34+3,2.6,-4990); speed=.35;
    once('c5',()=>toast('Through Millstone','The Long Road to Riverlight Docks')); }
  for(const p of cine.puffs){ if(p.life<=0){ p.s.material.opacity=0; continue; } p.life-=dt; p.s.position.addScaledVector(p.v,dt); p.s.material.opacity=Math.max(0,p.life/1.4)*.8; p.s.scale.setScalar(2+(1.4-p.life)*5); }
  cine.sky.position.copy(C.position); cine.speed=speed;
  if(t>=CINE_END) endCine(); }


/* ===================== weather: monsoon rain / Riverlight Docks drizzle ===================== */
const weather={rain:0,target:0};
try{ if(localStorage.getItem('md-weather')==='rain') weather.target=weather.rain=1; }catch(e){}
const RAIN_N=isTouch?1400:3000, rainPos=new Float32Array(RAIN_N*6), drops=[];
for(let i=0;i<RAIN_N;i++) drops.push({x:(Math.random()-.5)*44,y:Math.random()*18,z:(Math.random()-.5)*44,v:15+Math.random()*7});
const rainGeo=new THREE.BufferGeometry(); rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rainMat=new THREE.LineBasicMaterial({color:'#c9d4ee',transparent:true,opacity:0,depthWrite:false});
const rainLines=new THREE.LineSegments(rainGeo,rainMat); rainLines.frustumCulled=false; scene.add(rainLines);
function setWeather(r){ weather.target=r?1:0; try{localStorage.setItem('md-weather',r?'rain':'clear');}catch(e){}
  $('btn-weather').textContent=r?'Weather: rain · R':'Weather: clear · R'; $('btn-weather').setAttribute('aria-pressed',!!r); }
function updateRain(dt){ weather.rain=damp(weather.rain,weather.target,.7,dt); rainMat.opacity=.5*weather.rain; rainLines.visible=weather.rain>.02&&!cine.on; if(!rainLines.visible) return;
  const cx=camera.position.x, cz=camera.position.z, base=camera.position.y-8;
  for(let i=0;i<RAIN_N;i++){ const d=drops[i]; d.y-=d.v*dt; if(d.y<0||Math.abs(d.x-cx)>24||Math.abs(d.z-cz)>24){ d.y=14+Math.random()*6; d.x=cx+(Math.random()-.5)*44; d.z=cz+(Math.random()-.5)*44; }
    const k=i*6, y=base+d.y; rainPos[k]=d.x; rainPos[k+1]=y; rainPos[k+2]=d.z; rainPos[k+3]=d.x-.05; rainPos[k+4]=y+.6; rainPos[k+5]=d.z; }
  rainGeo.attributes.position.needsUpdate=true; }
$('btn-weather').addEventListener('click',()=>setWeather(weather.target<.5));
setWeather(weather.target>.5);

/* ===================== birds: crows on The Necklace, gulls in Riverlight Docks ===================== */
function makeBird(kind){ const g=new THREE.Group(); const body=toon(kind==='gull'?'#f1efe9':'#1d1b22'), wing=toon(kind==='gull'?'#9aa1ab':'#141218');
  const b=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),body); b.scale.set(1,.85,1.7); g.add(b);
  const h=new THREE.Mesh(new THREE.SphereGeometry(.058,10,8),body); h.position.set(0,.08,.14); g.add(h);
  const bk=new THREE.Mesh(new THREE.ConeGeometry(.022,.07,6),toon(kind==='gull'?'#e8b23c':'#2a2830')); bk.rotation.x=Math.PI/2; bk.position.set(0,.07,.21); g.add(bk);
  const t=new THREE.Mesh(new THREE.BoxGeometry(.09,.015,.14),wing); t.position.set(0,.02,-.18); g.add(t);
  const wl=new THREE.Group(), wr=new THREE.Group(); wl.position.set(.07,.04,0); wr.position.set(-.07,.04,0);
  const w1=new THREE.Mesh(new THREE.BoxGeometry(.24,.012,.13),wing); w1.position.x=.12; wl.add(w1); const w2=w1.clone(); w2.position.x=-.12; wr.add(w2); g.add(wl,wr);
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); scene.add(g); return {g,wl,wr}; }
const perchesM=[], perchesL=[]; for(let th=TH_MIN+.02; th<TH_MAX-.02; th+=.035) perchesM.push({p:P(119.9,th,1.15),yaw:th+Math.PI+(Math.random()-.5)});
for(let x=-80;x<=80;x+=7) perchesL.push({p:LV(x,1.12,.7),yaw:Math.PI+(Math.random()-.5)});
const birds=[]; _seed=55;
for(let i=0;i<9;i++) birds.push({kind:'crow',perches:perchesM,...makeBird('crow')});
for(let i=0;i<7;i++) birds.push({kind:'gull',perches:perchesL,...makeBird('gull')});
function perch(b,far){ const list=b.perches.filter(q=>!far||q.p.distanceTo(pl.pos)>10); const q=list[(Math.random()*list.length)|0]||b.perches[0];
  b.mode='perch'; b.g.position.copy(q.p); b.g.rotation.set(0,q.yaw,0); b.t=Math.random()*3; b.wl.rotation.z=b.wr.rotation.z=0; }
birds.forEach(b=>perch(b,false));
function updateBirds(dt){ for(const b of birds){ b.t+=dt;
  if(b.mode==='perch'){ b.g.children[1].position.y=.08+Math.max(0,Math.sin(b.t*3))*.015;
    const d=b.g.position.distanceTo(pl.pos); if(d<2.6&&pl.anim>.2||d<1.4){ b.mode='fly'; b.t=0; const away=b.g.position.clone().sub(pl.pos).setY(0).normalize();
      b.v=away.multiplyScalar(4+Math.random()*2).setY(3.2+Math.random()*1.5); b.g.rotation.y=Math.atan2(b.v.x,b.v.z);
      bam(b.kind==='crow'?'CAW!':'SKREE!',b.g.position.clone().setY(b.g.position.y+.8),'bird'+b.kind,5); audio.caw&&audio.caw(b.kind); } }
  else { b.g.position.addScaledVector(b.v,dt); b.v.y+=.6*dt; const f=Math.sin(b.t*22)*.9; b.wl.rotation.z=f; b.wr.rotation.z=-f; if(b.t>5) perch(b,true); } } }

/* ===================== real sound: drop recordings into public/audio (see docs/SOUND.md) ===================== */
async function loadSoundFiles(){ if(!audio.ctx||audio.filesTried) return; audio.filesTried=true;
  let list=[]; try{ const r=await fetch('./audio/manifest.json'); if(r.ok) list=(await r.json()).files||[]; }catch(e){}
  for(const f of list){ try{ const r=await fetch('./audio/'+f.file); if(!r.ok) continue; const buf=await audio.ctx.decodeAudioData(await r.arrayBuffer());
    const s=audio.ctx.createBufferSource(); s.buffer=buf; s.loop=true; const g=audio.ctx.createGain(); g.gain.value=0; s.connect(g); g.connect(audio.master); s.start(); audio['file_'+f.slot]=g; }catch(e){} } }
audio.caw=k=>burst({dur:k==='crow'?.22:.35,f0:k==='crow'?900:2600,f1:k==='crow'?500:1800,vol:.05,q:6});

/* ===================== real character (public/models/siddique.glb, built by tools/blender/build_character.py) ===================== */
// Siddique's own model is rigged with this game's joint names, so it binds straight to the
// procedural skeleton above and keeps every move (walk, run, wave, sit, purse handling).
// Any other rigged GLB (e.g. a Mixamo export, via ?model=) falls back to its own animation clips.
let glbHero=null, windowHead=null;
const CHAR_PALETTE={skin:'#a8714f',hair:'#2b211c',hairFade:'#3b2c25',brow:'#1d1512',beard:'#221814',beardFade:'#5a3f31',hoodie:'#211f24',hoodieDark:'#18171b',logo:'#e9e6df',trousers:'#6b6d58',
  shoe:'#eeeeea',shoeAccent:'#c9ccc8',sole:'#f7f6f1',soleAccent:'#9aa2a3',collar:'#5d6366',lace:'#d9dad5',lip:'#7d4a3d',
  frame:'#56684a',rivet:'#dfe3e6',silver:'#8d949c',cushion:'#2a2a2f',strap:'#6a3d20'};
const CHAR_BASIC={eyeWhite:'#efe9e0',iris:'#1a0f0b',glint:'#ffffff'};
const charMats={};
function charMaterial(name){ name=(name||'').replace(/\.\d+$/,''); if(charMats[name]) return charMats[name];
  let m; if(name==='lens') m=new THREE.MeshBasicMaterial({color:'#d8efe6',transparent:true,opacity:.13,depthWrite:false});
  else if(CHAR_BASIC[name]) m=new THREE.MeshBasicMaterial({color:CHAR_BASIC[name]});
  else m=toon(CHAR_PALETTE[name]||'#888888');
  return charMats[name]=m; }
const HULL_SKIP=new Set(['lens','glint','iris','eyeWhite','lace','rivet','lip','logo']);
const hullMat=new THREE.MeshBasicMaterial({color:'#170911',side:THREE.BackSide});
hullMat.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed = vec3( position ) + normal * 0.0062;'); };
function bindRig(gltf){
  const skinned=[]; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o=>{ if(o.isSkinnedMesh) skinned.push(o); });
  if(!skinned.length||!skinned[0].skeleton.bones.every(b=>J[b.name]&&REST.has(b.name))) return null;
  // put the joints in their rest pose while binding
  const saved=[...REST.keys()].map(k=>[k,J[k].position.clone(),J[k].quaternion.clone(),J[k].scale.clone()]);
  const rp=hero.root.position.clone(), rq=hero.root.quaternion.clone();
  REST.forEach((r,k)=>{ J[k].position.copy(r.p); J[k].quaternion.copy(r.q); J[k].scale.copy(r.s); });
  hero.root.position.set(0,0,0); hero.root.quaternion.identity();
  hero.root.traverse(o=>{ if(o.isMesh) o.visible=false; });
  if(CONFIG.character.keepPurseWithModel!==false) J.purse.traverse(o=>{ if(o.isMesh) o.visible=true; });
  const rig=new THREE.Group(); rig.name='SiddiqueRig'; hero.root.add(rig); hero.root.updateMatrixWorld(true);
  const sk=new THREE.Skeleton(skinned[0].skeleton.bones.map(b=>J[b.name]));
  for(const m of skinned){
    const geo=m.geometry.clone(); geo.applyMatrix4(m.matrixWorld);
    const name=(m.material.name||'').replace(/\.\d+$/,'');
    const sm=new THREE.SkinnedMesh(geo,charMaterial(name)); sm.castShadow=true; sm.receiveShadow=false; // no self-shadow stair-steps on the face sm.frustumCulled=false;
    rig.add(sm); sm.bind(sk,rig.matrixWorld);
    if(!HULL_SKIP.has(name)){ const h=new THREE.SkinnedMesh(geo,hullMat); h.frustumCulled=false; rig.add(h); h.bind(sk,rig.matrixWorld); } }
  saved.forEach(([k,p,q,s])=>{ J[k].position.copy(p); J[k].quaternion.copy(q); J[k].scale.copy(s); });
  hero.root.position.copy(rp); hero.root.quaternion.copy(rq); hero.root.updateMatrixWorld(true);
  return {rig,skeleton:sk,meshes:skinned.length};
}
function prepWindowHead(gltf){ const src=gltf.scene.getObjectByName('WindowHead'); if(!src) return null;
  const g=new THREE.Group(); src.updateMatrixWorld(true);
  const add=m=>{ const geo=m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); const n=(m.material.name||'').replace(/\.\d+$/,'');
    g.add(new THREE.Mesh(geo,charMaterial(n))); if(!HULL_SKIP.has(n)) g.add(new THREE.Mesh(geo,hullMat)); };
  src.traverse(o=>{ if(o.isMesh) add(o); }); return g; }
function setWindowFace(){ if(!cine.face||!windowHead) return; const old=cine.face, f=windowHead.clone(true);
  f.position.copy(old.position); f.rotation.copy(old.rotation); f.scale.copy(old.scale); old.parent.add(f); old.parent.remove(old); cine.face=f; }
const MODEL_URL=new URLSearchParams(location.search).get('model');
(async()=>{
  const urls=MODEL_URL?[MODEL_URL]:['./models/siddique.glb','./models/siddique.gltf.json'];
  let gltf=null, used=null; for(const u of urls){ try{ gltf=await new GLTFLoader().loadAsync(u); used=u; break; }catch(e){} }
  if(!gltf) return;
  const rig=bindRig(gltf);
  if(rig){ windowHead=prepWindowHead(gltf); setWindowFace();
    $('standin').textContent='Character: Siddique · Blender model on the game rig';
    window.__md.glb={rig:true,url:used,meshes:rig.meshes,mats:charMats,group:rig.rig}; return; }
  const c=characterFromGLTF(gltf); glbHero=c; scene.add(c.root);
  hero.root.traverse(o=>{ if(o.isMesh) o.visible=false; });
  if(CONFIG.character.keepPurseWithModel!==false) J.purse.traverse(o=>{ if(o.isMesh) o.visible=true; });
  $('standin').textContent='Character: '+used.split('/').pop()+' · '+(c.clips.length?c.clips.length+' animations':'no animations');
  window.__md.glb=c;
})().catch(e=>console.warn('character model failed to load',e));

/* ===================== hero props modelled in Blender (tools/blender/build_world.py) ===================== */
const WORLD_PALETTE={burg:'#7c1e37',cream:'#efe1c8',stone:'#d9cbb3',dark:'#24131d',brass:'#c9a24a',iron:'#1f1b24',wood:'#7c1e37',brick:'#8b3d2e',steel:'#3a3942'};
const WORLD_GLOW={glow:'#ffc26b',glowwarm:'#ffd9a0'};
const propMats={}; const propMat=n=>propMats[n]||(propMats[n]=WORLD_GLOW[n]?new THREE.MeshBasicMaterial({color:WORLD_GLOW[n]}):toon(WORLD_PALETTE[n]||'#9a9a9a'));
const propLoader=new GLTFLoader();
function loadProp(name,onload,alt){ propLoader.load('./models/world/'+name+(alt?'.gltf.json':'.glb'),g=>{
    g.scene.traverse(o=>{ if(!o.isMesh) return; const n=((o.material&&o.material.name)||'').replace(/\.\d+$/,''); o.material=propMat(n);
      if(!WORLD_GLOW[n]){ o.castShadow=true; o.receiveShadow=true; } });
    onload(g.scene); window.__md.props=(window.__md.props||0)+1; },undefined,e=>{ if(!alt) loadProp(name,onload,true); else console.warn('prop',name,e); }); }
const swapIn=(group,keep,model)=>{ group.children.forEach(c=>{ if(c.isMesh&&!(keep||[]).includes(c)) c.visible=false; }); group.add(model); };
loadProp('departures',m=>swapIn(GATE.group,GATE.keep,m));
loadProp('bench',m=>swapIn(BENCH.group,[],m));
loadProp('station',m=>{ swapIn(STATION.group,STATION.keep,m); STATION.board.position.set(0,11.2,-5.62); STATION.led.position.x=STATION.ledPost.position.x=-11.5; });
loadProp('workbench',m=>{ swapIn(WB.group,WB.keep,m); WB.sign.position.set(0,9.95,-7.3); });
loadProp('lamp',m=>{ m.updateMatrixWorld(true); const geos=[]; m.traverse(o=>{ if(o.isMesh){ const g=o.geometry.clone(); g.applyMatrix4(o.matrixWorld); geos.push(g); } });
  const merged=mergeGeos(geos); merged.computeBoundingSphere(); LAMP.ims.forEach(im=>{ im.geometry=merged; }); });

/* ===================== Art Deco frontage modelled in Blender (tools/blender/build_deco.py) ===================== */
// Each building placed above picks the closest variant; every variant is drawn as instances
// with the wall tinted per building, so the whole frontage is a few dozen draw calls.
const DECO_VARIANTS=[{n:'deco_a',w:16,d:14,h:14.9},{n:'deco_b',w:20,d:15,h:18.3},{n:'deco_c',w:14,d:13,h:14.9},{n:'deco_d',w:22,d:16,h:21.7},
  {n:'deco_e',w:18,d:14,h:18.3},{n:'deco_f',w:26,d:16,h:31.9},{n:'deco_g',w:24,d:16,h:28.5}];
const DECO_MATS={wall:toon('#ffffff'),trim:toon('#f4ead8'),frame:toon('#efe6d6'),glass:toon('#2c3440'),brass:toon('#c9a24a'),dark:toon('#2a2430'),rail:toon('#3a3942'),
  glassLit:toon('#2c3440',{emissive:'#ffa94d',emissiveIntensity:1})}; DECO_MATS.glassLit.userData.nightOnly=true; buildMats.push(DECO_MATS.glassLit);
(function(){
  DECO_RECS.forEach(r=>{ let best=null,bs=1e9; for(const v of DECO_VARIANTS){ const sc=Math.abs(v.w-r.w)/r.w+.6*Math.abs(v.h-r.h)/r.h+rand()*.12; if(sc<bs){bs=sc;best=v;} }
    r.v=best; r.s=clamp(r.w/best.w,.85,1.2); });
  let loaded=0;
  for(const v of DECO_VARIANTS){ const recs=DECO_RECS.filter(r=>r.v===v); if(!recs.length) continue;
    const go=(alt)=>propLoader.load('./models/world/'+v.n+(alt?'.gltf.json':'.glb'),g=>{ g.scene.updateMatrixWorld(true);
      const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), S=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
      g.scene.traverse(o=>{ if(!o.isMesh) return; const name=((o.material&&o.material.name)||'').replace(/\.\d+$/,'');
        const geo=o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
        const im=new THREE.InstancedMesh(geo,DECO_MATS[name]||DECO_MATS.trim,recs.length); im.castShadow=name==='wall'; im.receiveShadow=true;
        recs.forEach((r,i)=>{ Q.setFromAxisAngle(up,r.yaw+Math.PI); M.compose(r.pos,Q,S.setScalar(r.s)); im.setMatrixAt(i,M);
          if(name==='wall') im.setColorAt(i,new THREE.Color(r.col)); });
        im.computeBoundingSphere(); scene.add(im); });
      recs.forEach(r=>{ const shift=(r.d-r.v.d*r.s)/2; r.g.children.forEach(c=>{ if(c.userData.shop) c.position.z+=shift; else c.visible=false; }); });
      window.__md.deco=(window.__md.deco||0)+1; },undefined,e=>{ if(!alt) go(true); else console.warn('deco',v.n,e); });
    go(false); }
})();

/* ===================== loop ===================== */
scene.traverse(o=>{ if(!(o.isMesh||o.isInstancedMesh)) return; const m=Array.isArray(o.material)?o.material[0]:o.material;
  if(!m||m.transparent||m.side===THREE.BackSide||o===water||o===sky) return; o.castShadow=true; o.receiveShadow=true; });
const clock=new THREE.Clock();
cam.pos.set(pl.pos.x-Math.sin(cam.yaw)*9,4.5,pl.pos.z-Math.cos(cam.yaw)*9); cam.look.set(pl.pos.x,1.3,pl.pos.z);
let poseAcc=1, poseTick=0;
function step(dt){ elapsed+=dt; if(cine.on) updateCine(dt); updatePlayer(dt); updateSeq(dt); updateNPCs(dt); if(LIV.ferry) LIV.ferry.position.x=LIV.x+((elapsed*4)%400)-200;
  poseAcc+=dt; if(!post.on||poseAcc>=1/12){ poseCharacter(Math.min(poseAcc,.2)); poseNPCs(elapsed); poseAcc=0; poseTick++; postMat.uniforms.uStep.value=poseTick%97; } // characters animate on twos
  updateCamera(dt); updateCars(dt); updateSpray(dt); updateAudio(dt); updateUI();
  postSpeed=damp(postSpeed,cine.on?cine.speed||0:pl.mode==='free'?sm((pl.anim-WALK-.6)/(RUN-WALK-.6)):0,5,dt); postMat.uniforms.uSpeed.value=postSpeed; }
function frame(){
  const dt=Math.min(clock.getDelta(),1/20);
  if(!window.__mdManual) step(dt);
  updateLightPool(pl.pos); updateStreaks(elapsed); waterMat.uniforms.uTime.value=elapsed;
  markers.forEach((m,i)=>{ m.obj.position.y=m.at.y+Math.sin(elapsed*2+i)*.12; m.obj.rotation.y=elapsed*1.5; });
  updateTime(dt);
  if(!cine.on){ sunL.target.position.copy(pl.pos); sunL.position.copy(pl.pos).addScaledVector(sunL.userData.dir,90); }
  updateRain(dt); updateBirds(dt);
  const SC=cine.on?cine.scene:scene, CM=cine.on?cine.cam:camera; if(cine.on){ cine.scene.fog.color.copy(scene.fog.color); }
  postMat.uniforms.uNear.value=CM.near; postMat.uniforms.uFar.value=CM.far;
  if(post.on){ renderer.setRenderTarget(rt); renderer.render(SC,CM); renderBloom(); renderer.setRenderTarget(null); renderer.render(postScene,postCam); }
  else renderer.render(SC,CM);
}
renderer.setAnimationLoop(frame);
setTimeout(()=>toast('Dusk.','The Necklace'),500);

/* small hook so automated browser tests can read state (no effect on play) */
window.__md={buildMats,pl,cam,visited,ui,BENCH,GATE,polar,interact:doInteract,cine,startCine,setTime,enterLiverpool,enterMumbai,openProject,get area(){return area;},LV,post,setComic,npcs,TH_C,STATION,cars,
  pose(){ poseCharacter(1/12); poseNPCs(elapsed); },
  portrait(){ const f=new THREE.Vector3(Math.sin(pl.yaw),0,Math.cos(pl.yaw)); cam.shot={pos:pl.pos.clone().addScaledVector(f,1.25).add(new THREE.Vector3(f.z*.35,1.52,-f.x*.35)),look:pl.pos.clone().setY(1.38)}; },
  orbit(d,a,h,lh){ const y=pl.yaw+a; cam.shot={pos:pl.pos.clone().add(new THREE.Vector3(Math.sin(y)*d,h,Math.cos(y)*d)),look:pl.pos.clone().setY(lh)}; },
  freeCam(){ cam.shot=null; },
  advance(sec){ window.__mdManual=true; const n=Math.round(sec*60); for(let i=0;i<n;i++) step(1/60); },
  get info(){ const p=polar(pl.pos); return {x:+pl.pos.x.toFixed(2),z:+pl.pos.z.toFixed(2),r:+p.r.toFixed(3),th:+p.th.toFixed(4),mode:pl.mode,speed:+pl.anim.toFixed(2),
    yaw:+pl.yaw.toFixed(3),open:ui.open,interact:interactTarget&&interactTarget.id,seq:pl.seq&&pl.seq.name,wave:+pl.wave.toFixed(2),sit:+pl.sit.toFixed(2)}; },
  teleport(r,th,yaw){ pl.pos.copy(P(r,th)); if(yaw!==undefined){pl.yaw=yaw;cam.yaw=yaw;} cam.intro=0; cam.pos.copy(pl.pos).add(new THREE.Vector3(-Math.sin(cam.yaw)*5,2.5,-Math.cos(cam.yaw)*5)); } };
window.__mdReady=true;
if(new URLSearchParams(location.search).has('projects')) setTimeout(()=>openSheet(),600); // deep link from the scroll journey
