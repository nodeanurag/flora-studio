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

