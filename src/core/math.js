export const TAU = Math.PI * 2;
export const GA = Math.PI * (3 - Math.sqrt(5));

export function createRng(seed = 20261205) {
  let s = (seed >>> 0) || 1;
  function rand() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  }
  const rnd = (a, b) => a + rand() * (b - a);
  return { rand, rnd };
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function mix3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

export function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function shiftColor(rgb, mul, add = 0) {
  return [
    clamp(rgb[0] * mul + add),
    clamp(rgb[1] * mul + add),
    clamp(rgb[2] * mul + add),
  ];
}

const LIGHT1 = norm([-0.32, 0.62, 0.72]);
const LIGHT2 = norm([0.35, 0.55, -0.75]);

export function lightAt(nx, ny, nz) {
  const d1 = Math.max(0, nx * LIGHT1[0] + ny * LIGHT1[1] + nz * LIGHT1[2]);
  const d2 = Math.max(0, nx * LIGHT2[0] + ny * LIGHT2[1] + nz * LIGHT2[2]);
  const up = Math.max(0, ny);
  const v = d1 * 0.74 + d2 * 0.60 + up * 0.20;
  return v > 1.12 ? 1.12 : v;
}

export function frame(center, axis) {
  const Z = norm(axis);
  let X = cross([0, 1, 0], Z);
  if (Math.hypot(X[0], X[1], X[2]) < 1e-3) X = [1, 0, 0];
  X = norm(X);
  const Y = cross(Z, X);
  return {
    X, Y, Z, center,
    pt: p => [
      center[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
      center[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
      center[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
    ],
    dir: p => [
      X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
      X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
      X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
    ],
  };
}
