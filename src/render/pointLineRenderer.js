import { LAYOUTS } from '../core/spec.js';

const VS = `
attribute vec3 aPos, aCol, aVec;
attribute vec2 aSF;
uniform mat3 uR;
uniform float uT, uF, uXOff, uYOff, uYShift, uAsp, uPs, uAlpha, uBias, uHair;
varying vec4 vC;
vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.9 + t * 0.55) + 0.6 * sin(p.z * 3.1 + p.x * 1.3 + t * 0.37),
    sin(p.x * 2.2 + t * 0.47 + 1.7) + 0.6 * sin(p.z * 2.7 - t * 0.41 + p.y * 0.9),
    sin(p.x * 2.9 + p.y * 1.1 + t * 0.43) + 0.6 * sin(p.y * 2.5 - t * 0.52)
  );
}
void main() {
  float s = aSF.x, tip = aSF.y;
  vec3 p = aPos;
  p += 0.036 * flow(p, uT);
  p += 0.010 * flow(p * 3.7 + 4.0, uT * 1.9);
  p += 0.0030 * vec3(sin(uT * 2.3 + s * 90.0), cos(uT * 2.9 + s * 70.0), sin(uT * 1.7 + s * 50.0));
  vec3 hv = aVec * uHair * (0.7 + 0.5 * sin(uT * 1.4 + s * 40.0));
  hv += length(aVec) * 0.4 * vec3(sin(uT * 2.1 + s * 61.0), cos(uT * 1.7 + s * 47.0), sin(uT * 1.3 + s * 29.0));
  p += tip * hv;
  vec3 q = uR * p;
  float w = 6.0 - q.z;
  gl_Position = vec4(q.x * uF / uAsp + uXOff * w, (q.y + uYOff) * uF + uYShift * w, (-q.z * 0.15 - uBias) * w, w);
  gl_PointSize = uPs * 6.0 / w;
  vC = vec4(aCol, uAlpha * (1.0 - 0.45 * tip));
}`;

const FS = `precision mediump float; varying vec4 vC; void main() { gl_FragColor = vC; }`;

