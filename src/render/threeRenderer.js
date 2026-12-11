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

const PRINT_FS = `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform int uPrintMode; // 0: pressed, 1: cyanotype, 2: riso, 3: plate
uniform float uInkWeight;
uniform float uGrain;
uniform vec3 uInkA;
uniform vec3 uInkB;
uniform vec3 uPaperCol;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

float edgeDetect(vec2 uv, vec2 px) {
  vec4 n = texture2D(tDiffuse, uv + vec2(0.0, px.y));
  vec4 s = texture2D(tDiffuse, uv - vec2(0.0, px.y));
  vec4 e = texture2D(tDiffuse, uv + vec2(px.x, 0.0));
  vec4 w = texture2D(tDiffuse, uv - vec2(px.x, 0.0));
  vec3 dc = abs(n.rgb - s.rgb) + abs(e.rgb - w.rgb);
  float da = abs(n.a - s.a) + abs(e.a - w.a);
  return clamp(luma(dc) * 1.85 + da * 1.15, 0.0, 1.0);
}

void main() {
  vec2 px = 1.0 / max(uRes, vec2(1.0));
  vec2 coord = vUv * uRes;
  float fineNoise = hash12(floor(coord));
  float fiber = noise2(coord * 0.065) * 0.65 + noise2(coord * 0.22) * 0.35;
  float edge = edgeDetect(vUv, px * 1.2);
  vec4 c = texture2D(tDiffuse, vUv);
  vec3 srgb = pow(max(c.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  float a = clamp(c.a, 0.0, 1.0);

  if (uPrintMode == 0) {
    // 0: Pressed Folio (Herbarium translucency, dried rims, 1.5px contact shadow & cotton paper)
    vec3 paper = vec3(0.953, 0.932, 0.882) - (fiber - 0.5) * 0.038 * uGrain - (fineNoise - 0.5) * 0.015 * uGrain;
    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    if (edgeDist < 0.018) paper *= 0.955 + 0.03 * sin(coord.x * 0.15 + coord.y * 0.15);
    float frameLine = smoothstep(0.002, 0.0, abs(edgeDist - 0.032));
    paper = mix(paper, vec3(0.76, 0.72, 0.65), frameLine * 0.45);

    float shA = texture2D(tDiffuse, vUv + vec2(-2.2, 2.6) * px).a;
    paper *= 1.0 - 0.13 * shA * (1.0 - a);

    // Translucent pressed dye & dried ochre petal border
    float pressLum = luma(srgb);
    vec3 pressedCol = mix(srgb * 0.86 + vec3(0.08, 0.05, 0.02), vec3(0.78, 0.72, 0.62), 0.14);
    pressedCol = mix(pressedCol, vec3(0.46, 0.32, 0.20), smoothstep(0.16, 0.65, edge) * (0.45 + 0.4 * uInkWeight));
    pressedCol -= vec3(0.03 * (1.0 - pressLum)) * (1.0 - fiber);
    vec3 outCol = mix(paper, pressedCol, a * (0.84 + 0.10 * (1.0 - pressLum)));
    gl_FragColor = vec4(outCol, 1.0);
    return;
  }

  if (uPrintMode == 1) {
    // 1: Prussian Cyanotype Sun-Print
    vec3 prussianDeep = vec3(0.055, 0.228, 0.468);
    vec3 prussianMid = vec3(0.092, 0.310, 0.575);
    vec3 paper = mix(prussianDeep, prussianMid, fiber * 0.62 + (fineNoise - 0.5) * 0.08 * uGrain);

    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float deckle = edgeDist + (fiber - 0.5) * 0.012;
    if (deckle < 0.026) {
      vec3 ragMargin = vec3(0.935, 0.945, 0.955) - (fiber - 0.5) * 0.03;
      gl_FragColor = vec4(mix(ragMargin, paper, smoothstep(0.021, 0.026, deckle)), 1.0);
      return;
    }

    // UV X-ray translucency: bright cores & edges expose crisp white, mid-petals glow ice-blue
    float lum = luma(srgb);
    float uvBlock = clamp(a * (0.46 + 0.56 * lum + 0.42 * edge) + 0.04 * (1.0 - fiber) * a, 0.0, 1.0);
    vec3 iceBlue = vec3(0.42, 0.66, 0.87);
    vec3 chalkWhite = vec3(0.94, 0.97, 0.99);
    vec3 floralTint = uvBlock < 0.58
      ? mix(paper, iceBlue, smoothstep(0.05, 0.58, uvBlock))
      : mix(iceBlue, chalkWhite, smoothstep(0.58, 0.98, uvBlock));
    floralTint = mix(floralTint, chalkWhite, smoothstep(0.28, 0.72, edge) * a * 0.65);
    gl_FragColor = vec4(floralTint, 1.0);
    return;
  }

  if (uPrintMode == 2) {
    // 2: 2-Color Risograph (halftone angles + slight plate misregistration + multiply overprint)
    vec3 paper = uPaperCol - (fiber - 0.5) * 0.03 * uGrain - (fineNoise - 0.5) * 0.014 * uGrain;
    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float border = smoothstep(0.0022, 0.0, abs(edgeDist - 0.028));
    paper = mix(paper, mix(uInkA, uInkB, 0.5), border * 0.45);

    vec4 cB = texture2D(tDiffuse, vUv + vec2(2.6, -1.8) * px);
    vec3 rgbB = pow(max(cB.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    float edgeB = edgeDetect(vUv + vec2(2.6, -1.8) * px, px * 1.2);

    // Channel A: blooms & warm tones; Channel B: green foliage, shadows, wraps & crisp contour edges
    float greenMask = smoothstep(0.0, 0.14, srgb.g - srgb.r * 0.85);
    float greenMaskB = smoothstep(0.0, 0.14, rgbB.g - rgbB.r * 0.85);
    float warmFlower = (1.0 - greenMask) * clamp(srgb.r - srgb.b * 0.25 + 0.32, 0.0, 1.0);
    float wA = clamp(a * (0.14 + 0.68 * warmFlower * (1.05 - luma(srgb) * 0.45)) + edge * a * 0.18, 0.0, 0.85);
    float wB = clamp(cB.a * (0.10 + 0.65 * greenMaskB + 0.36 * (1.0 - warmFlower) * (1.0 - luma(rgbB) * 0.6)) + edgeB * cB.a * (0.48 + 0.38 * uInkWeight), 0.0, 0.78);

    // Angled line/dot halftone screens (45 deg for A, -18 deg for B)
    float radA = (coord.x * 0.707 + coord.y * 0.707) * 0.48;
    float radA2 = (-coord.x * 0.707 + coord.y * 0.707) * 0.48;
    float screenA = 0.5 + 0.28 * sin(radA) + 0.22 * sin(radA2);
    float covA = smoothstep(0.06, 0.94, clamp(wA * 1.12 - (screenA - 0.5) * 0.42 * uGrain + (fineNoise - 0.5) * 0.09, 0.0, 1.0));

    float radB = (coord.x * 0.95 - coord.y * 0.31) * 0.54;
    float screenB = 0.5 + 0.45 * sin(radB);
    float covB = smoothstep(0.06, 0.94, clamp(wB * 1.10 - (screenB - 0.5) * 0.38 * uGrain + (fineNoise - 0.5) * 0.08, 0.0, 1.0));

    vec3 passA = mix(vec3(1.0), uInkA, covA * 0.86);
    vec3 passB = mix(vec3(1.0), uInkB, covB * 0.80);
    gl_FragColor = vec4(paper * passA * passB, 1.0);
    return;
  }

  // 3: Botanical Engraving Plate (watercolor wash + sepia ink contours + double hairline frame)
  vec2 centered = (vUv - 0.5) * 2.0;
  float vig = dot(centered, centered);
  vec3 paper = mix(vec3(0.945, 0.905, 0.822), vec3(0.868, 0.812, 0.705), clamp(vig * 0.28, 0.0, 1.0))
             - (fiber - 0.5) * 0.045 * uGrain - (fineNoise - 0.5) * 0.018 * uGrain;
  float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float fOut = smoothstep(0.0022, 0.0, abs(edgeDist - 0.025));
  float fIn = smoothstep(0.0016, 0.0, abs(edgeDist - 0.032));
  vec3 sepia = vec3(0.24, 0.16, 0.12);
  paper = mix(paper, sepia, clamp(fOut + fIn * 0.7, 0.0, 1.0) * 0.58);

  vec3 washCol = mix(srgb * 0.86 + vec3(0.09, 0.06, 0.03), paper, 0.16);
  float wetRim = smoothstep(0.05, 0.35, edge) * (1.0 - smoothstep(0.35, 0.75, edge));
  washCol = mix(washCol, washCol * 0.84, wetRim * 0.55);
  float hatch = (sin((coord.x + coord.y) * 1.45) * 0.5 + 0.5) * (1.0 - luma(srgb));
  vec3 engraved = mix(washCol, sepia, clamp(edge * (0.75 + uInkWeight * 0.85) + hatch * 0.22 * uInkWeight, 0.0, 0.88));
  gl_FragColor = vec4(mix(paper, engraved, a), 1.0);
}`;

export class ThreeBouquetRenderer {
  constructor(canvas) {
    this.cv = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.bgColor = new THREE.Color('#050508');
    this.scene.background = this.bgColor;

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.2, 40);
    this.camera.position.set(0, -0.25, 6.0);

    // 360-degree dual-hemisphere studio lighting
    this.hemiLight = new THREE.HemisphereLight('#fff5f8', '#22182b', 0.9);
    this.keyLight = new THREE.DirectionalLight('#fff8f5', 1.65);
    this.keyLight.position.set(-2.5, 4.6, 5.2);
    this.rimLight = new THREE.DirectionalLight('#c4d8ff', 1.35);
    this.rimLight.position.set(2.8, 3.8, -5.0);
    this.fillLight = new THREE.DirectionalLight('#ffe4ee', 0.65);
    this.fillLight.position.set(0.0, -3.5, 2.5);
    this.scene.add(this.hemiLight, this.keyLight, this.rimLight, this.fillLight);

    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.scene.add(this.group);

    this.sharedUniforms = {
      uTime: { value: 0 },
      uFlowAmp: { value: 1.0 },
    };

    const injectFlow = (mat, extraFrag) => {
      mat.onBeforeCompile = shader => {
        shader.uniforms.uTime = this.sharedUniforms.uTime;
        shader.uniforms.uFlowAmp = this.sharedUniforms.uFlowAmp;
        shader.vertexShader =
          `uniform float uTime, uFlowAmp;\n` +
          `vec3 floraFlow(vec3 p, float t){\n` +
          `  return vec3(\n` +
          `    sin(p.y * 1.9 + t * 0.55) + 0.6 * sin(p.z * 3.1 + p.x * 1.3 + t * 0.37),\n` +
          `    sin(p.x * 2.2 + t * 0.47 + 1.7) + 0.6 * sin(p.z * 2.7 - t * 0.41 + p.y * 0.9),\n` +
          `    sin(p.x * 2.9 + p.y * 1.1 + t * 0.43) + 0.6 * sin(p.y * 2.5 - t * 0.52)\n` +
          `  );\n` +
          `}\n` +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>\n` +
            `transformed += (0.024 * floraFlow(transformed, uTime) + 0.006 * floraFlow(transformed * 3.4 + 4.0, uTime * 1.8)) * uFlowAmp;`
          );
        if (extraFrag) shader.fragmentShader = extraFrag(shader.fragmentShader);
      };
      return mat;
    };

    this.materials = {
      velvet: injectFlow(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.56,
        metalness: 0.02,
        sheen: 0.85,
        sheenRoughness: 0.42,
        sheenColor: new THREE.Color('#ffdce8'),
        clearcoat: 0.06,
      })),
      glass: injectFlow(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        depthWrite: false,
      })),
      frost: injectFlow(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.74,
        roughness: 0.58,
        metalness: 0.02,
        sheen: 0.65,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#ffffff'),
        depthWrite: true,
      })),
      crystal: injectFlow(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        flatShading: true,
        roughness: 0.22,
        metalness: 0.14,
        iridescence: 0.45,
        clearcoat: 0.65,
      })),
      crystalFrost: injectFlow(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        flatShading: true,
        transparent: true,
        opacity: 0.66,
        roughness: 0.35,
        metalness: 0.08,
        depthWrite: true,
      })),
      crystalGlass: injectFlow(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        flatShading: true,
        transparent: true,
        opacity: 0.42,
        roughness: 0.12,
        metalness: 0.15,
        depthWrite: false,
      })),
      paperWash: injectFlow(new THREE.MeshLambertMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
      }), fs => fs.replace(
        '#include <opaque_fragment>',
        `vec3 paperCream = vec3(0.955, 0.925, 0.875);\n` +
        `outgoingLight = mix(paperCream, outgoingLight * 0.92 + 0.10, 0.78);\n` +
        `#include <opaque_fragment>`
      )),
      paperGlass: injectFlow(new THREE.MeshLambertMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })),
      paperInk: injectFlow(new THREE.LineBasicMaterial({
        color: '#2d221e',
        transparent: true,
        opacity: 0.45,
      })),
      wireMask: injectFlow(new THREE.MeshBasicMaterial({
        color: '#040914',
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      })),
      wireLine: injectFlow(new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
      })),
      leadLine: injectFlow(new THREE.LineBasicMaterial({
        color: '#0e0b14',
        transparent: true,
        opacity: 0.82,
      })),
    };

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.55, 0.72);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Offscreen targets for Pixel Art and Sky ASCII sampling
    this.pixelTarget = new THREE.WebGLRenderTarget(160, 120, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
    });
    this.pixelScene = new THREE.Scene();
    this.pixelCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.pixelMat = new THREE.ShaderMaterial({
      vertexShader: PIXEL_VS,
      fragmentShader: PIXEL_FS,
      uniforms: {
        tDiffuse: { value: this.pixelTarget.texture },
        uTexSize: { value: new THREE.Vector2(160, 120) },
        uDither: { value: 1.0 },
        uPalMode: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.pixelScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pixelMat));

    this.asciiTarget = new THREE.WebGLRenderTarget(120, 60, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.asciiBuffer = new Uint8Array(120 * 60 * 4);

    this.printTarget = new THREE.WebGLRenderTarget(160, 120, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.printScene = new THREE.Scene();
    this.printMat = new THREE.ShaderMaterial({
      vertexShader: PIXEL_VS,
      fragmentShader: PRINT_FS,
      uniforms: {
        tDiffuse: { value: this.printTarget.texture },
        uRes: { value: new THREE.Vector2(800, 600) },
        uPrintMode: { value: 0 },
        uInkWeight: { value: 0.45 },
        uGrain: { value: 0.65 },
        uInkA: { value: new THREE.Color('#eb4d3d') },
        uInkB: { value: new THREE.Color('#1e3fa8') },
        uPaperCol: { value: new THREE.Color('#f5f0e6') },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.printScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.printMat));

    this._lastMeshKey = '';
    this._cachedSmooth = null;
    this._cachedCoarse = null;
    this._activeObjects = [];
    this.triCount = 0;
    this.resize();
  }

  _clearGroup() {
    for (const obj of this._activeObjects) {
      this.group.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
    }
    this._activeObjects = [];
  }

  syncScene(spec) {
    const meshKey = JSON.stringify({
      l: spec.layout,
      c: spec.cover,
      wt: spec.wrapTint,
      wi: spec.wrapInner,
      r: spec.ribbon,
      rt: spec.ribbonTint,
      f: spec.fillers,
      s: spec.slots,
    });
    if (this._lastMeshKey !== meshKey) {
      this._lastMeshKey = meshKey;
      this._cachedSmooth = null;
      this._cachedCoarse = null;
    }

    const style = spec.style;
    const isCoarse = style === 'crystal';
    const data = isCoarse
      ? (this._cachedCoarse || (this._cachedCoarse = buildBouquetMeshes(spec, true)))
      : (this._cachedSmooth || (this._cachedSmooth = buildBouquetMeshes(spec, false)));

    this._clearGroup();

    const gOpaque = makeTriGeometry(data.opaque);
    const gFrost = makeTriGeometry(data.frost);
    const gGlass = makeTriGeometry(data.glass);
    this.triCount = (data.opaque.idx.length + (data.frost?.idx.length || 0) + data.glass.idx.length) / 3;

    if (style === 'velvet-3d' || style === 'pixel' || style === 'ascii' || style === 'riso') {
      if (gOpaque) {
        const m = new THREE.Mesh(gOpaque, this.materials.velvet);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (gFrost) {
        const m = new THREE.Mesh(gFrost, this.materials.frost);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (gGlass) {
        const m = new THREE.Mesh(gGlass, this.materials.glass);
        this.group.add(m);
        this._activeObjects.push(m);
      }
    } else if (style === 'paper' || style === 'pressed' || style === 'cyanotype' || style === 'plate') {
      if (gOpaque) {
        const m = new THREE.Mesh(gOpaque, this.materials.paperWash);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (gFrost) {
        const m = new THREE.Mesh(gFrost, this.materials.frost);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (gGlass) {
        const m = new THREE.Mesh(gGlass, this.materials.paperGlass);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (style === 'paper' || style === 'plate') {
        const wOp = makeWireGeometry(data.opaque, () => [0, 0, 0]);
        if (wOp) {
          const ls = new THREE.LineSegments(wOp, this.materials.paperInk);
          this.group.add(ls);
          this._activeObjects.push(ls);
        }
      }
    } else if (style === 'crystal') {
      if (gOpaque) {
        const m = new THREE.Mesh(gOpaque, this.materials.crystal);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (gFrost) {
        const m = new THREE.Mesh(gFrost, this.materials.crystalFrost);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      if (gGlass) {
        const m = new THREE.Mesh(gGlass, this.materials.crystalGlass);
        this.group.add(m);
        this._activeObjects.push(m);
      }
      const wOp = makeWireGeometry(data.opaque, () => [0, 0, 0]);
      if (wOp) {
        const ls = new THREE.LineSegments(wOp, this.materials.leadLine);
        this.group.add(ls);
        this._activeObjects.push(ls);
      }
    } else if (style === 'wireframe') {
      if (gOpaque) {
        const mask = new THREE.Mesh(gOpaque, this.materials.wireMask);
        this.group.add(mask);
        this._activeObjects.push(mask);
      }
      const tintWire = (r, g, b) => [
        Math.min(1, r * 0.45 + 0.35),
        Math.min(1, g * 0.55 + 0.45),
        Math.min(1, b * 0.65 + 0.55),
      ];
      for (const part of [data.opaque, data.frost]) {
        const wPart = makeWireGeometry(part, tintWire);
        if (wPart) {
          const ls = new THREE.LineSegments(wPart, this.materials.wireLine);
          this.group.add(ls);
          this._activeObjects.push(ls);
        }
      }
      const wGl = makeWireGeometry(data.glass, () => [0.55, 0.85, 1.0]);
      if (wGl) {
        const ls = new THREE.LineSegments(wGl, this.materials.wireLine);
        this.group.add(ls);
        this._activeObjects.push(ls);
      }
    }
  }

  resize() {
    const w = this.cv.clientWidth || window.innerWidth;
    const h = this.cv.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  _updateCameraAndPose(t, view, spec, w, h) {
    const layout = LAYOUTS[spec.layout] || LAYOUTS.dome;
    const fx = spec.fx || {};
    this.sharedUniforms.uTime.value = t * (fx.flowSpeed ?? 1);
    this.sharedUniforms.uFlowAmp.value = (fx.flowSpeed ?? 1) > 0 ? 1.0 : 0.0;

    const asp = w / Math.max(1, h);
    const [divY, divX] = layout.fovDiv;
    const uF = Math.min(6 / divY, 6 * asp / divX) * view.zoom;
    const isFlatPrint = spec.style === 'pressed' || spec.style === 'cyanotype' || spec.style === 'riso';
    const camZ = isFlatPrint ? 13.5 : 6.0;

    this.camera.fov = (2 * Math.atan(6.0 / (camZ * uF)) * 180) / Math.PI;
    this.camera.aspect = asp;
    this.camera.position.set(0, -layout.yOffset, camZ);
    this.camera.lookAt(0, -layout.yOffset, 0);

    const dockPx = (view.xOff || 0) * w;
    const dockPy = (view.yOff || 0) * h;
    if (Math.abs(dockPx) > 0.5 || Math.abs(dockPy) > 0.5) {
      this.camera.setViewOffset(w, h, -dockPx * 0.5, dockPy * 0.5, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();

    const cy = Math.cos(view.ay), sy = Math.sin(view.ay);
    const cx = Math.cos(view.ax), sx = Math.sin(view.ax);
    this.group.matrix.set(
      cy, 0, sy, 0,
      sx * sy, cx, -sx * cy, 0,
      -cx * sy, sx, cx * cy, 0,
      0, 0, 0, 1
    );
  }

  readAsciiPixels(t, view, spec, cols, rows, canvasW, canvasH) {
    if (this.asciiTarget.width !== cols || this.asciiTarget.height !== rows) {
      this.asciiTarget.setSize(cols, rows);
      this.asciiBuffer = new Uint8Array(cols * rows * 4);
    }
    this._updateCameraAndPose(t, view, spec, canvasW, canvasH);
    this.keyLight.color.set('#ffffff');
    this.rimLight.color.set('#e8efff');
    this.hemiLight.intensity = 1.15;
    this.materials.velvet.sheen = 0.7;

    const prevBg = this.scene.background;
    const prevClearAlpha = this.renderer.getClearAlpha();
    this.scene.background = null;
    this.renderer.setRenderTarget(this.asciiTarget);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, true);
    this.renderer.render(this.scene, this.camera);
    this.renderer.readRenderTargetPixels(this.asciiTarget, 0, 0, cols, rows, this.asciiBuffer);
    this.renderer.setRenderTarget(null);
    this.renderer.setClearAlpha(prevClearAlpha);
    this.scene.background = prevBg;
    this.hemiLight.intensity = 0.9;
    return this.asciiBuffer;
  }

  render(t, view, spec) {
    const w = this.cv.clientWidth || window.innerWidth;
    const h = this.cv.clientHeight || window.innerHeight;
    const fx = spec.fx || {};
    const style = spec.style;

    this._updateCameraAndPose(t, view, spec, w, h);

    if (style === 'pixel') {
      const pxSize = Math.max(2, Math.round(fx.pixelSize ?? 4));
      const tw = Math.max(64, Math.floor(w / pxSize));
      const th = Math.max(48, Math.floor(h / pxSize));
      if (this.pixelTarget.width !== tw || this.pixelTarget.height !== th) {
        this.pixelTarget.setSize(tw, th);
        this.pixelMat.uniforms.uTexSize.value.set(tw, th);
      }
      this.keyLight.color.set('#fff8f5');
      this.rimLight.color.set('#c4d8ff');
      this.hemiLight.intensity = 1.1;
      this.materials.velvet.sheen = 0.65;

      const prevBg = this.scene.background;
      this.scene.background = null;
      this.renderer.setRenderTarget(this.pixelTarget);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.clear(true, true, true);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.scene.background = prevBg;
      this.hemiLight.intensity = 0.9;

      this.pixelMat.uniforms.uDither.value = fx.pixelDither ?? 1.0;
      this.pixelMat.uniforms.uPalMode.value = PIXEL_PALETTES[fx.pixelPalette]?.mode ?? 0;
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.render(this.pixelScene, this.pixelCam);
      return;
    }

    if (style === 'pressed' || style === 'cyanotype' || style === 'riso' || style === 'plate') {
      const dpr = this.renderer.getPixelRatio();
      const pw = Math.max(64, Math.round(w * dpr));
      const ph = Math.max(64, Math.round(h * dpr));
      if (this.printTarget.width !== pw || this.printTarget.height !== ph) {
        this.printTarget.setSize(pw, ph);
      }
      this.printMat.uniforms.uRes.value.set(pw, ph);
      this.printMat.uniforms.uPrintMode.value = style === 'pressed' ? 0 : (style === 'cyanotype' ? 1 : (style === 'riso' ? 2 : 3));
      this.printMat.uniforms.uInkWeight.value = fx.inkStrength ?? 0.45;
      this.printMat.uniforms.uGrain.value = fx.printGrain ?? 0.65;
      if (style === 'riso') {
        const pal = RISO_PALETTES[fx.risoPalette] || RISO_PALETTES['coral-cobalt'];
        this.printMat.uniforms.uInkA.value.set(pal.inkA);
        this.printMat.uniforms.uInkB.value.set(pal.inkB);
        this.printMat.uniforms.uPaperCol.value.set(pal.paper);
      }

      this.keyLight.color.set('#fffbf5');
      this.rimLight.color.set(style === 'riso' ? '#d8e4ff' : '#f2ece1');
      this.hemiLight.intensity = style === 'riso' ? 1.05 : 1.50;
      this.materials.paperInk.opacity = style === 'plate' ? (fx.inkStrength ?? 0.45) : 0.0;
      this.materials.velvet.sheen = style === 'riso' ? 0.5 : 0.85;

      const prevBg = this.scene.background;
      this.scene.background = null;
      this.renderer.setRenderTarget(this.printTarget);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.clear(true, true, true);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.scene.background = prevBg;
      this.hemiLight.intensity = 0.9;

      this.renderer.setClearColor(0x000000, 1);
      this.renderer.render(this.printScene, this.pixelCam);
      return;
    }

    if (style === 'paper') {
      this.bgColor.set('#f6f1e7');
      this.scene.background = this.bgColor;
      this.keyLight.color.set('#fffbf5');
      this.rimLight.color.set('#f2ece1');
      this.hemiLight.intensity = 1.35;
      this.materials.paperInk.opacity = fx.inkStrength ?? 0.45;
      this.renderer.setClearColor(0xf6f1e7, 1);
      this.renderer.render(this.scene, this.camera);
      this.hemiLight.intensity = 0.9;
      return;
    }

    this.scene.background = this.bgColor;
    if (style === 'wireframe') {
      this.bgColor.set('#040914');
      this.bloomPass.strength = Math.max(0.25, (fx.bloom ?? 0.35) * 1.45);
      this.bloomPass.threshold = 0.35;
    } else if (style === 'crystal') {
      this.bgColor.set('#08070d');
      this.bloomPass.strength = (fx.bloom ?? 0.35) * 0.55;
      this.bloomPass.threshold = 0.78;
    } else {
      const mood = LIGHTING_MOODS[fx.mood] || LIGHTING_MOODS.studio;
      this.bgColor.set(mood.bg);
      this.keyLight.color.set(mood.keyCol);
      this.rimLight.color.set(mood.rimCol);
      this.materials.velvet.sheen = fx.sheen ?? 0.85;
      this.bloomPass.strength = fx.bloom ?? 0.35;
      this.bloomPass.threshold = 0.72;
    }

    this.composer.render();
  }
}
