// "Animated real world" materials: physically based, soft, clean. Blender exports material NAMES;
// these functions turn them into real three.js materials.
import * as THREE from 'three';

export const CHERRY = '#7d0a19';   // British cherry red, deep and glossy

const cache = {};
export function carMaterial(name) {
  name = (name || '').replace(/\.\d+$/, '');
  if (cache['car:' + name]) return cache['car:' + name];
  let m;
  switch (name) {
    case 'paint': m = new THREE.MeshPhysicalMaterial({ color: CHERRY, metalness: .55, roughness: .28, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.3 }); break;
    case 'carbon': m = new THREE.MeshPhysicalMaterial({ color: '#16171a', metalness: .3, roughness: .35, clearcoat: .8, clearcoatRoughness: .1 }); break;
    case 'glass': m = new THREE.MeshPhysicalMaterial({ color: '#0d1116', metalness: .1, roughness: .02, clearcoat: 1, envMapIntensity: 1.6 }); break;
    case 'trim': case 'grille': m = new THREE.MeshStandardMaterial({ color: '#0b0b0d', metalness: .4, roughness: .45 }); break;
    case 'chrome': m = new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 1, roughness: .12 }); break;
    case 'lightW': m = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e9f3ff', emissiveIntensity: 2.2 }); break;
    case 'lightR': m = new THREE.MeshStandardMaterial({ color: '#ff1a1a', emissive: '#ff0d1f', emissiveIntensity: 2.4 }); break;
    case 'tire': m = new THREE.MeshStandardMaterial({ color: '#141416', roughness: .92 }); break;
    case 'rim': m = new THREE.MeshStandardMaterial({ color: '#2a2c30', metalness: .85, roughness: .3 }); break;
    case 'caliper': m = new THREE.MeshStandardMaterial({ color: '#d0141f', metalness: .2, roughness: .35 }); break;
    case 'disc': m = new THREE.MeshStandardMaterial({ color: '#8c8f93', metalness: .9, roughness: .4 }); break;
    case 'plate': m = new THREE.MeshStandardMaterial({ color: '#f2d64b', roughness: .4 }); break;
    case 'plateF': m = new THREE.MeshStandardMaterial({ color: '#f4f4ef', roughness: .4 }); break;
    default: m = new THREE.MeshStandardMaterial({ color: '#888888' });
  }
  return cache['car:' + name] = m;
}

// landmark / city materials (stone, basalt, brick...). Colours are tuned for soft sunrise light.
const LAND = {
  basalt: '#d2b083', basaltDark: '#b08c62', stone: '#e3d2b4', stoneDark: '#c2ab88', dome: '#d9c09a',
  brick: '#9a3b2a', brickDark: '#6a2a20', slate: '#5f6670', lead: '#8f989f', copper: '#6fb3a0',
  wall: '#ffffff', trim: '#f3ead9', frame: '#efe6d6', glass: '#33414e', glassLit: '#33414e',
  brass: '#c9a24a', dark: '#5e5559', rail: '#3a3942', road: '#3b3b40', kerb: '#cfc7bb', paving: '#c9b9a4',
  gold: '#d8b04a', wood: '#5b3a28', green: '#4f7a4a', clock: '#f4ecd8', white: '#f5f3ef', iron: '#2c2f35', cherry: '#7d0a19', tire: '#151517',
};
export function landMaterial(name) {
  name = (name || '').replace(/\.\d+$/, '');
  if (cache['land:' + name]) return cache['land:' + name];
  const c = LAND[name] || '#bbbbbb';
  const m = name === 'glass' || name === 'glassLit'
    ? new THREE.MeshStandardMaterial({ color: c, metalness: .6, roughness: .12, emissive: name === 'glassLit' ? '#ffa94d' : '#000000', emissiveIntensity: 0 })
    : name === 'gold' || name === 'brass' ? new THREE.MeshStandardMaterial({ color: c, metalness: .85, roughness: .3 })
    : new THREE.MeshStandardMaterial({ color: c, roughness: .85, metalness: 0 });
  if (name === 'glassLit') m.userData.lit = true;
  return cache['land:' + name] = m;
}
