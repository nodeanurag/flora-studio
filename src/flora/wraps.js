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

/** Evaluates a sculpted bouquet sheet surface at (s in [0,1], v in [-1,1]). */
export function evalWrapSheetPoint(sheet, s, v, waist, coverScale, envAt, out) {
  const wy = waist[1];
  const rPinch = 0.144 * Math.max(0.62, coverScale);
  const pleat = Math.sin(v * (sheet.pleatFreq || 8.0) + (sheet.seed || 0) * 1.7);
  const av = Math.abs(v);
  let y, r, rollAz = 0;

  if (s <= WAIST_RATIO) {
    const u = 1 - s / WAIST_RATIO; // 0 at waist pinch, 1 at flared skirt bottom
    y = wy - (wy - Y_BOT) * u;
    r = rPinch + (0.27 * Math.pow(u, 0.86) + 0.018 * pleat * u) * coverScale + (sheet.rOff || 0) * 0.55;
  } else {
    const t = (s - WAIST_RATIO) / (1 - WAIST_RATIO);
    let yPeak;
    let rollCurl = 0;
    if (sheet.kind === 'diamond') {
      const peakCorner = Math.pow(Math.max(0, 1 - av), 0.72);
      yPeak = sheet.yShoulder + sheet.peakBoost * coverScale * peakCorner;
      rollCurl = smooth(0.72, 1.0, av) * 0.04 * t * coverScale;
    } else if (sheet.kind === 'roll') {
      yPeak = sheet.yShoulder + sheet.peakBoost * coverScale * Math.cos(v * 1.15);
      rollCurl = smooth(0.55, 1.0, av) * 0.085 * t * coverScale;
      rollAz = Math.sign(v) * smooth(0.55, 1.0, av) * 0.06 * t;
    } else if (sheet.kind === 'apron') {
      const vNotch = Math.pow(av, 0.80);
      yPeak = sheet.yDip + sheet.wingRise * coverScale * vNotch;
    } else {
      const scallop = 0.032 * Math.sin(v * (sheet.scallopFreq || 13.0));
      yPeak = sheet.yBase + (sheet.amp || 0.12) * Math.cos(v * 1.15) + scallop;
    }

    y = wy + (yPeak - wy) * Math.pow(t, 0.84);
    const flareT = 0.24 * t + 0.76 * Math.pow(t, 0.58);
    const baseR = rPinch + sheet.rFlare * coverScale * flareT + (sheet.pleatAmp ?? 0.020) * pleat * t + (sheet.rOff || 0) + rollCurl;
    const minClear = y < 0.28 ? envAt(y) + (sheet.clearance ?? 0.048) + (sheet.rOff || 0) : 0;
    r = Math.max(baseR, minClear);
  }

  const az = sheet.az + v * sheet.span + rollAz;
  const ca = Math.cos(az), sa = Math.sin(az);
  out[0] = waist[0] + ca * r;
  out[1] = y;
  out[2] = waist[2] + sa * r;
  return pleat;
}

export function evalWrapSheetNormal(sheet, s, v, waist, coverScale, envAt, pCenter) {
  const ds = 0.014, dv = 0.03;
  const ps = [0, 0, 0], pv = [0, 0, 0];
  const s2 = s + ds <= 1 ? s + ds : s - ds;
  const sSign = s + ds <= 1 ? 1 : -1;
  const v2 = v + dv <= 1 ? v + dv : v - dv;
  const vSign = v + dv <= 1 ? 1 : -1;
  evalWrapSheetPoint(sheet, s2, v, waist, coverScale, envAt, ps);
  evalWrapSheetPoint(sheet, s, v2, waist, coverScale, envAt, pv);
  const ux = (ps[0] - pCenter[0]) * sSign, uy = (ps[1] - pCenter[1]) * sSign, uz = (ps[2] - pCenter[2]) * sSign;
  const vx = (pv[0] - pCenter[0]) * vSign, vy = (pv[1] - pCenter[1]) * vSign, vz = (pv[2] - pCenter[2]) * vSign;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-5) {
    const radial = norm([pCenter[0] - waist[0], 0.15, pCenter[2] - waist[2]]);
    return radial;
  }
  nx /= len; ny /= len; nz /= len;
  // Ensure outward-facing normal away from bouquet axis
  const rx = pCenter[0] - waist[0], rz = pCenter[2] - waist[2];
  if (nx * rx + nz * rz < 0) {
    nx = -nx; ny = -ny; nz = -nz;
  }
  return [nx, ny, nz];
}

export function evalWrapSheetColor(sheet, s, v, pleat) {
  let c = mix3(sheet.colA, sheet.colB, smooth(0.28, 0.96, s));
  if (pleat < -0.15) {
    c = mix3(c, sheet.foldCol, (-pleat - 0.15) * (sheet.foldAmt ?? 0.24));
  }
  if (sheet.hasNewsprint && s > 0.36) {
    const colLine = Math.abs(Math.sin(s * 62.0)) > 0.72 && Math.abs(Math.sin(v * 9.5)) < 0.88;
    const banner = s > 0.78 && s < 0.83 && Math.abs(v) < 0.78;
    if (banner) c = mix3(c, [0.16, 0.15, 0.18], 0.65);
    else if (colLine) c = mix3(c, [0.22, 0.20, 0.22], 0.42);
  }
  if (s > 0.88) {
    c = mix3(c, sheet.rimCol || [0.99, 0.98, 0.97], smooth(0.88, 1.0, s) * (sheet.rimMix ?? 0.42));
  }
  return c;
}

