import { TAU, clamp, smooth, mix3, norm, lightAt, hexToRgb, shiftColor } from '../core/math.js';
import { put } from './surface.js';

const WAIST_RATIO = 0.34;
const Y_BOT = -1.78;

export function buildRadialEnvelope(ptArrays, stride = 11) {
  const N = 40;
  const yMin = -0.84, yMax = 0.36;
  const raw = new Float32Array(N);
  for (const arr of ptArrays) {
    for (let i = 0; i < arr.length; i += stride) {
      const y = arr[i + 1];
      if (y <= yMin || y >= yMax) continue;
      const r = Math.hypot(arr[i], arr[i + 2]);
      if (r < 0.20) continue;
      const b = Math.min(N - 1, Math.max(0, Math.floor(((y - yMin) / (yMax - yMin)) * N)));
      if (r > raw[b]) raw[b] = r;
    }
  }
  // Dilate + monotonically taper + Gaussian smooth so wrap collar is C1-continuous without shelf steps
  let bins = new Float32Array(N);
  for (let b = 0; b < N; b++) {
    let m = 0;
    for (let d = -3; d <= 3; d++) {
      const k = clamp(b + d, 0, N - 1);
      if (raw[k] > m) m = raw[k];
    }
    bins[b] = m;
  }
  for (let pass = 0; pass < 4; pass++) {
    const next = new Float32Array(N);
    for (let b = 0; b < N; b++) {
      const prev = bins[Math.max(0, b - 1)];
      const curr = bins[b];
      const nxt = bins[Math.min(N - 1, b + 1)];
      next[b] = 0.25 * prev + 0.5 * curr + 0.25 * nxt;
    }
    bins = next;
  }
  return y => {
    if (y <= yMin) return 0.22;
    const f = clamp(((y - yMin) / (yMax - yMin)) * (N - 1), 0, N - 1);
    const i0 = Math.floor(f), i1 = Math.min(N - 1, i0 + 1);
    const t = f - i0;
    return bins[i0] * (1 - t) + bins[i1] * t;
  };
}

