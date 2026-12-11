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

const PIXEL_FS = `
precision mediump float;
uniform sampler2D tDiffuse;
uniform vec2 uTexSize;
uniform float uDither;
uniform int uPalMode;
varying vec2 vUv;

float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = y * 4 + x;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}
`;
