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

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 nearestSakura(vec3 c) {
  vec3 pal[10];
  pal[0] = vec3(0.05, 0.03, 0.07);
  pal[1] = vec3(0.16, 0.28, 0.14);
  pal[2] = vec3(0.32, 0.52, 0.24);
  pal[3] = vec3(0.42, 0.08, 0.22);
  pal[4] = vec3(0.82, 0.22, 0.44);
  pal[5] = vec3(0.96, 0.54, 0.70);
  pal[6] = vec3(0.99, 0.80, 0.88);
  pal[7] = vec3(0.98, 0.96, 0.98);
  pal[8] = vec3(0.96, 0.78, 0.34);
  pal[9] = vec3(0.54, 0.42, 0.84);
  float best = 999.0;
  vec3 outC = pal[0];
  for (int i = 0; i < 10; i++) {
    vec3 d = c - pal[i];
    float dist = dot(d, d);
    if (dist < best) { best = dist; outC = pal[i]; }
  }
  return outC;
}

vec3 nearestTwilight(vec3 c) {
  vec3 pal[8];
  pal[0] = vec3(0.04, 0.05, 0.12);
  pal[1] = vec3(0.16, 0.14, 0.36);
  pal[2] = vec3(0.36, 0.28, 0.72);
  pal[3] = vec3(0.72, 0.32, 0.62);
  pal[4] = vec3(0.95, 0.52, 0.54);
  pal[5] = vec3(0.99, 0.80, 0.52);
  pal[6] = vec3(0.28, 0.54, 0.52);
  pal[7] = vec3(0.94, 0.94, 0.99);
  float best = 999.0;
  vec3 outC = pal[0];
  for (int i = 0; i < 8; i++) {
    vec3 d = c - pal[i];
    float dist = dot(d, d);
    if (dist < best) { best = dist; outC = pal[i]; }
  }
  return outC;
}

vec3 gameboy(float lum) {
  if (lum < 0.22) return vec3(0.06, 0.22, 0.06);
  if (lum < 0.48) return vec3(0.19, 0.38, 0.19);
  if (lum < 0.75) return vec3(0.55, 0.67, 0.06);
  return vec3(0.61, 0.74, 0.06);
}

void main() {
  vec2 cell = floor(vUv * uTexSize);
  vec2 pxUv = (cell + 0.5) / uTexSize;
  vec2 dx = vec2(1.0 / uTexSize.x, 0.0);
  vec2 dy = vec2(0.0, 1.0 / uTexSize.y);

  vec4 c = texture2D(tDiffuse, pxUv);
  float aC = c.a;
  float aL = texture2D(tDiffuse, pxUv - dx).a;
  float aR = texture2D(tDiffuse, pxUv + dx).a;
  float aD = texture2D(tDiffuse, pxUv - dy).a;
  float aU = texture2D(tDiffuse, pxUv + dy).a;

  // Background sky for non-bouquet pixels
  if (aC < 0.05) {
    bool isBorder = (aL > 0.25 || aR > 0.25 || aD > 0.25 || aU > 0.25);
    if (isBorder) {
      gl_FragColor = uPalMode == 2 ? vec4(0.04, 0.12, 0.04, 1.0) : vec4(0.14, 0.10, 0.18, 1.0);
      return;
    }
    vec3 bg = uPalMode == 2 ? vec3(0.04, 0.15, 0.04) : (uPalMode == 3 ? vec3(0.03, 0.04, 0.09) : vec3(0.02, 0.02, 0.04));
    gl_FragColor = vec4(bg, 1.0);
    return;
  }

  float b = (bayer4(cell) - 0.5) * 0.22 * uDither;
  vec3 srgb = pow(max(c.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  vec3 col = clamp(srgb + b, 0.0, 1.0);

  if (uPalMode == 0) {
    col = floor(col * 7.0 + 0.5) / 7.0;
  } else if (uPalMode == 1) {
    col = nearestSakura(col);
  } else if (uPalMode == 2) {
    col = gameboy(luma(col));
  } else {
    col = nearestTwilight(col);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

