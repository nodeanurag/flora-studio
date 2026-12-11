import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LAYOUTS, LIGHTING_MOODS, PIXEL_PALETTES, RISO_PALETTES } from '../core/spec.js';
import { buildBouquetMeshes } from '../flora/meshBuilder.js';

function srgbToLinearBuffer(arr) {
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = Math.pow(arr[i], 2.2);
  return out;
}

function makeTriGeometry(part) {
  if (!part || part.pos.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(part.pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(part.norm, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(srgbToLinearBuffer(part.col), 3));
  geom.setIndex(new THREE.BufferAttribute(part.idx, 1));
  return geom;
}

function makeWireGeometry(part, tintFn) {
  if (!part || part.wirePos.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(part.wirePos, 3));
  const raw = part.wireCol;
  const cols = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i += 3) {
    const [r, g, b] = tintFn(raw[i], raw[i + 1], raw[i + 2]);
    cols[i] = Math.pow(r, 2.2);
    cols[i + 1] = Math.pow(g, 2.2);
    cols[i + 2] = Math.pow(b, 2.2);
  }
  geom.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geom;
}

const PIXEL_VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

