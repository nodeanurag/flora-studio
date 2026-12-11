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

export function getCoverRecipe(coverId, wrapTintHex, wrapInnerHex, coverScale) {
  if (coverId === 'none') return null;

  const baseOuter = hexToRgb(wrapTintHex || '#e2cbb8');
  const colOuterA = mix3(baseOuter, [0.98, 0.96, 0.93], 0.16);
  const colOuterB = mix3(baseOuter, [1.0, 0.99, 0.97], 0.44);
  const foldOuter = shiftColor(baseOuter, 0.84);

  const baseInner = hexToRgb(wrapInnerHex || '#f7c2cf');
  const colInnerA = mix3(baseInner, [1.0, 0.98, 0.99], 0.22);
  const colInnerB = mix3(baseInner, [1.0, 0.99, 1.0], 0.62);
  const foldInner = mix3(baseInner, colOuterB, 0.35);

  if (coverId === 'ceramic-vase' || coverId === 'glass-vase') {
    return {
      type: 'vessel',
      kind: coverId,
      baseCol: baseOuter,
      rimCol: colOuterB,
      scale: Math.max(0.68, coverScale),
    };
  }

  if (coverId === 'korean-fold') {
    const frostA = mix3(baseOuter, [0.96, 0.97, 1.0], 0.45);
    const frostB = mix3(baseOuter, [0.99, 0.99, 1.0], 0.78);
    const frostFold = mix3(frostA, baseInner, 0.20);
    return {
      type: 'sheets',
      translucent: true,
      sheets: [
        // Staggered back diamond peaks
        { kind: 'diamond', az: -2.02, span: 0.72, yShoulder: -0.26, peakBoost: 0.90, rFlare: 0.88, rOff: 0.036, pleatFreq: 5.5, pleatAmp: 0.016, clearance: 0.056, seed: 1, colA: frostA, colB: frostB, foldCol: frostFold, foldAmt: 0.16, rimMix: 0.58, pts: 4200, hair: 110, isGlass: true },
        { kind: 'diamond', az: -1.10, span: 0.72, yShoulder: -0.30, peakBoost: 0.82, rFlare: 0.86, rOff: 0.008, pleatFreq: 5.5, pleatAmp: 0.016, clearance: 0.050, seed: 2, colA: frostA, colB: frostB, foldCol: frostFold, foldAmt: 0.16, rimMix: 0.58, pts: 4000, hair: 110, isGlass: true },
        // Rolled lateral wings
        { kind: 'roll', az: 2.84, span: 0.64, yShoulder: -0.18, peakBoost: 0.24, rFlare: 0.88, rOff: 0.058, pleatFreq: 6.5, pleatAmp: 0.014, clearance: 0.052, seed: 3, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.18, rimMix: 0.48, pts: 3400, hair: 95, isGlass: false },
        { kind: 'roll', az: 0.30, span: 0.64, yShoulder: -0.20, peakBoost: 0.22, rFlare: 0.88, rOff: 0.058, pleatFreq: 6.5, pleatAmp: 0.014, clearance: 0.052, seed: 4, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.18, rimMix: 0.48, pts: 3400, hair: 95, isGlass: false },
        // Plunging front V-apron collar
        { kind: 'apron', az: 1.57, span: 0.96, yDip: -0.48, wingRise: 0.36, rFlare: 0.90, rOff: 0.092, pleatFreq: 8.0, pleatAmp: 0.016, clearance: 0.058, seed: 5, colA: frostA, colB: frostB, foldCol: frostFold, foldAmt: 0.15, rimMix: 0.55, pts: 4000, hair: 110, isGlass: true },
        // Inner soft silk collar ruffles
        { kind: 'ruffle', az: -1.57, span: 1.48, yBase: -0.02, amp: 0.14, scallopFreq: 13.0, rFlare: 0.78, rOff: -0.036, pleatFreq: 11.0, pleatAmp: 0.018, clearance: 0.034, seed: 6, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.16, rimMix: 0.45, pts: 3000, hair: 90, isGlass: false },
        { kind: 'ruffle', az: 1.57, span: 1.44, yBase: -0.22, amp: 0.10, scallopFreq: 14.0, rFlare: 0.76, rOff: -0.064, pleatFreq: 11.0, pleatAmp: 0.018, clearance: 0.030, seed: 7, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.16, rimMix: 0.45, pts: 2800, hair: 85, isGlass: false },
      ],
    };
  }

  if (coverId === 'newsprint') {
    const newsA = [0.86, 0.83, 0.77];
    const newsB = [0.95, 0.93, 0.88];
    const newsFold = [0.72, 0.69, 0.63];
    const inkCharcoal = [0.18, 0.17, 0.21];
    return {
      type: 'sheets',
      sheets: [
        { kind: 'diamond', az: -1.62, span: 0.88, yShoulder: -0.26, peakBoost: 0.78, rFlare: 0.88, rOff: 0.012, pleatFreq: 5.5, pleatAmp: 0.015, clearance: 0.054, seed: 1, hasNewsprint: true, colA: newsA, colB: newsB, foldCol: newsFold, foldAmt: 0.22, rimMix: 0.30, pts: 4600, hair: 110, isGlass: false },
        { kind: 'roll', az: 2.86, span: 0.64, yShoulder: -0.20, peakBoost: 0.26, rFlare: 0.88, rOff: 0.044, pleatFreq: 6.0, pleatAmp: 0.015, clearance: 0.050, seed: 2, hasNewsprint: true, colA: newsA, colB: newsB, foldCol: newsFold, foldAmt: 0.22, rimMix: 0.30, pts: 3400, hair: 95, isGlass: false },
        { kind: 'roll', az: 0.28, span: 0.64, yShoulder: -0.22, peakBoost: 0.24, rFlare: 0.88, rOff: 0.044, pleatFreq: 6.0, pleatAmp: 0.015, clearance: 0.050, seed: 3, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.22, rimMix: 0.38, pts: 3200, hair: 90, isGlass: false },
        { kind: 'apron', az: 1.57, span: 0.96, yDip: -0.46, wingRise: 0.35, rFlare: 0.92, rOff: 0.080, pleatFreq: 7.5, pleatAmp: 0.016, clearance: 0.056, seed: 4, hasNewsprint: true, colA: newsA, colB: newsB, foldCol: newsFold, foldAmt: 0.20, rimMix: 0.30, pts: 3800, hair: 95, isGlass: false },
        { kind: 'ruffle', az: -1.57, span: 1.48, yBase: -0.06, amp: 0.12, scallopFreq: 12.0, rFlare: 0.78, rOff: -0.036, pleatFreq: 10.0, pleatAmp: 0.018, clearance: 0.034, seed: 5, colA: inkCharcoal, colB: colInnerB, foldCol: inkCharcoal, foldAmt: 0.15, rimMix: 0.45, pts: 2800, hair: 85, isGlass: false },
        { kind: 'ruffle', az: 1.57, span: 1.44, yBase: -0.24, amp: 0.10, scallopFreq: 12.0, rFlare: 0.76, rOff: -0.064, pleatFreq: 10.0, pleatAmp: 0.018, clearance: 0.030, seed: 6, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.18, rimMix: 0.45, pts: 2600, hair: 80, isGlass: false },
      ],
    };
  }

  if (coverId === 'tulle-veil') {
    return {
      type: 'sheets',
      translucent: true,
      sheets: [
        { kind: 'ruffle', az: -1.57, span: 1.62, yBase: 0.02, amp: 0.14, scallopFreq: 16.0, rFlare: 0.96, rOff: 0.015, pleatFreq: 12.0, pleatAmp: 0.024, clearance: 0.056, seed: 1, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.14, rimMix: 0.65, pts: 4200, hair: 140, isGlass: true },
        { kind: 'ruffle', az: 1.57, span: 1.62, yBase: -0.24, amp: 0.14, scallopFreq: 16.0, rFlare: 0.96, rOff: 0.015, pleatFreq: 12.0, pleatAmp: 0.024, clearance: 0.056, seed: 2, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.14, rimMix: 0.65, pts: 4200, hair: 140, isGlass: true },
        { kind: 'apron', az: 1.57, span: 1.15, yDip: -0.44, wingRise: 0.28, rFlare: 0.92, rOff: -0.022, pleatFreq: 11.0, pleatAmp: 0.020, clearance: 0.036, seed: 3, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.16, rimMix: 0.55, pts: 3000, hair: 95, isGlass: true },
      ],
    };
  }

  // Default: 'kraft-pleat' (Architectural Kraft Diamond Wrap)
  return {
    type: 'sheets',
    sheets: [
      { kind: 'diamond', az: -1.57, span: 0.82, yShoulder: -0.26, peakBoost: 0.72, rFlare: 0.86, rOff: 0.004, pleatFreq: 6.5, pleatAmp: 0.015, clearance: 0.050, seed: 1, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.22, rimMix: 0.42, pts: 4400, hair: 110, isGlass: false },
      { kind: 'diamond', az: -2.68, span: 0.66, yShoulder: -0.28, peakBoost: 0.52, rFlare: 0.85, rOff: 0.036, pleatFreq: 6.5, pleatAmp: 0.015, clearance: 0.048, seed: 2, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.22, rimMix: 0.42, pts: 3400, hair: 90, isGlass: false },
      { kind: 'diamond', az: -0.46, span: 0.66, yShoulder: -0.28, peakBoost: 0.52, rFlare: 0.85, rOff: 0.036, pleatFreq: 6.5, pleatAmp: 0.015, clearance: 0.048, seed: 3, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.22, rimMix: 0.42, pts: 3400, hair: 90, isGlass: false },
      { kind: 'apron', az: 2.12, span: 0.72, yDip: -0.42, wingRise: 0.30, rFlare: 0.88, rOff: 0.068, pleatFreq: 7.0, pleatAmp: 0.015, clearance: 0.052, seed: 4, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.20, rimMix: 0.42, pts: 3200, hair: 85, isGlass: false },
      { kind: 'apron', az: 1.02, span: 0.72, yDip: -0.42, wingRise: 0.30, rFlare: 0.88, rOff: 0.104, pleatFreq: 7.0, pleatAmp: 0.015, clearance: 0.056, seed: 5, colA: colOuterA, colB: colOuterB, foldCol: foldOuter, foldAmt: 0.20, rimMix: 0.42, pts: 3200, hair: 85, isGlass: false },
      { kind: 'ruffle', az: -1.57, span: 1.48, yBase: -0.06, amp: 0.12, scallopFreq: 13.0, rFlare: 0.78, rOff: -0.034, pleatFreq: 10.5, pleatAmp: 0.018, clearance: 0.034, seed: 6, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.16, rimMix: 0.48, pts: 2800, hair: 85, isGlass: false },
      { kind: 'ruffle', az: 1.57, span: 1.44, yBase: -0.22, amp: 0.10, scallopFreq: 13.0, rFlare: 0.76, rOff: -0.064, pleatFreq: 10.5, pleatAmp: 0.018, clearance: 0.030, seed: 7, colA: colInnerA, colB: colInnerB, foldCol: foldInner, foldAmt: 0.16, rimMix: 0.48, pts: 2600, hair: 80, isGlass: false },
    ],
  };
}

/** Evaluates sculpted Ceramic & Stepped Crystal vases from s in [0,1], az in [0,TAU]. */
export function evalVesselPoint(vessel, s, az, waist, out) {
  const sc = vessel.scale;
  const yBot = -1.84, yTop = -0.30;
  const y = yBot + (yTop - yBot) * s;
  let r, col;

  if (vessel.kind === 'ceramic-vase') {
    const neckBlend = smooth(0.68, 0.84, s);
    const belly = 0.29 + 0.14 * Math.sin(Math.PI * Math.pow(clamp(s / 0.80, 0, 1), 0.78));
    const neckR = 0.30 + smooth(0.88, 1.0, s) * 0.032;
    const baseR = belly * (1 - neckBlend) + neckR * neckBlend;
    const fluteAmp = 0.022 * (1 - neckBlend) * smooth(0.02, 0.12, s);
    const fluteWave = Math.cos(az * 20);
    r = (baseR + fluteAmp * fluteWave) * sc;
    const stoneA = mix3(vessel.baseCol, [0.88, 0.85, 0.80], 0.55);
    const stoneB = mix3(stoneA, [0.98, 0.96, 0.92], 0.55);
    col = mix3(stoneA, stoneB, 0.4 + 0.4 * fluteWave * (1 - neckBlend) + 0.3 * s);
  } else {
    // Stepped 32-flute Crystal Vase
    const stepT = smooth(0.53, 0.59, s);
    const baseR = 0.43 * (1 - stepT) + 0.355 * stepT;
    const rib = Math.cos(az * 32);
    r = (baseR + 0.009 * rib) * sc;
    col = mix3([0.74, 0.90, 0.98], [0.97, 0.99, 1.0], smooth(0.88, 1.0, s) * 0.7 + 0.18 * Math.max(0, rib));
  }

  out[0] = waist[0] + Math.cos(az) * r;
  out[1] = y;
  out[2] = waist[2] + Math.sin(az) * r;
  return col;
}

/** Shared volumetric ribbon loop centerline + strip sample */
export function evalBowLoopFrame(side, u, v, waist, rWaist, coverScale, loopLen, loopWid, out) {
  const th = u * Math.PI;
  const sinTh = Math.sin(th);
  const cx = waist[0] + side * loopLen * Math.pow(sinTh, 0.82);
  const cy = waist[1] + 0.055 * coverScale * Math.sin(2 * th) * (1 - 0.18 * u) + 0.015 * coverScale * Math.sin(th);
  const cz = waist[2] + rWaist + 0.024 + 0.115 * coverScale * Math.pow(sinTh, 0.9);
  const widthHalf = loopWid * (0.28 + 0.72 * Math.pow(sinTh, 0.65));
  const puffZ = 0.014 * coverScale * Math.cos(v * 1.45) * sinTh;
  out[0] = cx;
  out[1] = cy + v * widthHalf;
  out[2] = cz + puffZ;
  return [side * 0.25, v * 0.45, 0.88];
}

export function buildRibbon(waist, ribbonId, ribbonHex, coverScale, rng, outPts, outHair) {
  if (ribbonId === 'none') return;
  const { rand, rnd } = rng;
  const isOrganza = ribbonId === 'organza';
  const isTwine = ribbonId === 'twine';
  const baseCol = hexToRgb(ribbonHex || '#eab09a');
  const lightCol = mix3(baseCol, [1, 0.98, 0.99], isOrganza ? 0.68 : 0.48);
  const darkCol = shiftColor(baseCol, isTwine ? 0.68 : 0.78);
  const rWaist = 0.148 * Math.max(0.62, coverScale) + 0.016;
  const sc = Math.max(0.64, coverScale);

  // 1. Gathered waist tie wrap
  const collarPts = isTwine ? 2000 : 2400;
  const turns = isTwine ? 5.0 : 2.5;
  const bandHalfH = isTwine ? 0.055 : 0.068;
  for (let i = 0; i < collarPts; i++) {
    const turn = rand() * turns * TAU;
    const s = rand();
    const h = (s * 2 - 1) * bandHalfH + (isTwine ? rnd(-0.005, 0.005) : 0);
    const r = rWaist + 0.008 * Math.sin(turn * 2) + (isTwine ? 0.004 * Math.sin(turn * 5) : 0);
    const ca = Math.cos(turn), sa = Math.sin(turn);
    const sh = (0.42 + 0.68 * lightAt(ca, 0.18, sa)) * rnd(0.86, 1.14);
    const c = mix3(darkCol, lightCol, isTwine ? 0.4 + 0.4 * Math.sin(turn * 6) : 0.4 + 0.45 * Math.cos(h * 26));
    put(outPts, waist[0] + ca * r, waist[1] + h, waist[2] + sa * r, Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
    if (isTwine && i % 24 === 0) {
      const seed = rand();
      put(outHair, waist[0] + ca * r, waist[1] + h, waist[2] + sa * r, baseCol[0], baseCol[1], baseCol[2], ca * 0.022, rnd(-0.02, 0.02), sa * 0.022, seed, 0);
      put(outHair, waist[0] + ca * r, waist[1] + h, waist[2] + sa * r, lightCol[0], lightCol[1], lightCol[2], ca * 0.022, rnd(-0.02, 0.02), sa * 0.022, seed, 1);
    }
  }

  // 2. Center Knot Pillow (front +Z tie)
  const kPts = isTwine ? 260 : 520;
  for (let i = 0; i < kPts; i++) {
    const th = rnd(0, TAU), u = rnd(-1, 1);
    const rr = Math.sqrt(Math.max(0, 1 - u * u));
    const kx = waist[0] + rr * Math.cos(th) * (isTwine ? 0.032 : 0.048) * sc;
    const ky = waist[1] + u * (isTwine ? 0.026 : 0.042) * sc;
    const kz = waist[2] + rWaist + 0.022 + Math.abs(rr * Math.sin(th)) * (isTwine ? 0.022 : 0.036) * sc;
    const c = mix3(baseCol, lightCol, 0.35 + 0.4 * (1 - Math.abs(u)));
    const sh = rnd(0.86, 1.15);
    put(outPts, kx, ky, kz, Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
  }

  // 3. Left & Right Puffy Teardrop Bow Loops
  const loopLen = (isTwine ? 0.14 : 0.24) * sc;
  const loopWid = (isTwine ? 0.015 : 0.056) * sc;
  const loopPts = isTwine ? 420 : (isOrganza ? 780 : 920);
  const p = [0, 0, 0];
  for (const side of [-1, 1]) {
    for (let i = 0; i < loopPts; i++) {
      const u = rand(), v = rnd(-1, 1);
      const n = evalBowLoopFrame(side, u, v, waist, rWaist, sc, loopLen, loopWid, p);
      const rim = smooth(0.65, 1.0, Math.abs(v));
      const c = mix3(baseCol, lightCol, isOrganza ? 0.45 + 0.45 * rim : 0.25 + 0.5 * Math.sin(Math.PI * u));
      const sh = (0.45 + 0.65 * lightAt(n[0], n[1], n[2])) * rnd(0.86, 1.14);
      put(outPts, p[0], p[1], p[2], Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
      if (i % 26 === 0 && (isOrganza || Math.abs(v) > 0.72)) {
        const seed = rand();
        put(outHair, p[0], p[1], p[2], lightCol[0], lightCol[1], lightCol[2], side * 0.025, 0.012, 0.02, seed, 0);
        put(outHair, p[0], p[1], p[2], 1, 1, 1, side * 0.025, 0.012, 0.02, seed, 1);
      }
    }

    // 4. Draped Swallowtail Ribbon Tails (V-notched tips)
    const tailPts = isTwine ? 320 : 620;
    for (let i = 0; i < tailPts; i++) {
      const v = rnd(-1, 1);
      const maxT = isTwine ? 1.0 : 1.0 - 0.14 * (1 - Math.abs(v));
      const t = rand() * maxT;
      const hw = (isTwine ? 0.010 : 0.028 * (1 + 0.42 * t)) * sc;
      const cx = waist[0] + side * (0.045 * sc + 0.22 * sc * Math.pow(t, 0.85)) + 0.015 * Math.sin(t * 7);
      const cy = waist[1] - 0.03 - (isTwine ? 0.44 : 0.64) * sc * t + 0.02 * Math.sin(t * 6);
      const cz = waist[2] + rWaist + 0.025 + 0.13 * sc * Math.pow(t, 0.75) + 0.018 * Math.sin(t * 5);
      const c = mix3(baseCol, lightCol, Math.abs(v) * 0.6 + t * 0.3);
      const sh = rnd(0.86, 1.15);
      put(outPts, cx + v * hw, cy, cz, Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
      if (i % 24 === 0) {
        const seed = rand();
        put(outHair, cx + v * hw, cy, cz, baseCol[0], baseCol[1], baseCol[2], side * 0.02, -0.03, 0.02, seed, 0);
        put(outHair, cx + v * hw, cy, cz, lightCol[0], lightCol[1], lightCol[2], side * 0.02, -0.03, 0.02, seed, 1);
      }
    }
  }
}

export function buildCover(waist, coverId, wrapTintHex, wrapInnerHex, coverScale, flowerPtsList, rng, outPts, outHair) {
  const recipe = getCoverRecipe(coverId, wrapTintHex, wrapInnerHex, coverScale);
  if (!recipe) return;
  const { rand, rnd } = rng;
  const envAt = buildRadialEnvelope(flowerPtsList);

  if (recipe.type === 'vessel') {
    const pt = [0, 0, 0];
    const totalPts = recipe.kind === 'glass-vase' ? 14000 : 16500;
    for (let i = 0; i < totalPts; i++) {
      const s = rand(), az = rand() * TAU;
      const c = evalVesselPoint(recipe, s, az, waist, pt);
      const ca = Math.cos(az), sa = Math.sin(az);
      let sh;
      if (recipe.kind === 'glass-vase') {
        const spec = Math.pow(Math.max(0, Math.cos(az - 0.85)), 5) + 0.55 * Math.pow(Math.max(0, Math.cos(az + 2.1)), 5);
        const rim = smooth(0.90, 1.0, s) + smooth(0.06, 0.0, s) * 0.9 + smooth(0.52, 0.56, s) * (1 - smooth(0.56, 0.62, s)) * 0.7;
        sh = (0.22 + 0.65 * spec + 0.55 * rim) * rnd(0.86, 1.14);
      } else {
        sh = (0.48 + 0.64 * lightAt(ca, 0.15, sa)) * rnd(0.90, 1.10);
      }
      put(outPts, pt[0], pt[1], pt[2], Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
    }

    // Water meniscus & lip/base highlights for Crystal Vase; lip chamfer ring for Ceramic Vase
    if (recipe.kind === 'glass-vase') {
      const sc = recipe.scale;
      const rings = [
        { y: -1.84, rMax: 0.43 * sc, count: 2200, col: [0.92, 0.97, 1.0], fill: true },
        { y: -0.92, rMax: 0.355 * sc, count: 2400, col: [0.76, 0.93, 1.0], fill: true },
        { y: -0.30, rMax: 0.355 * sc, count: 2000, col: [1.0, 1.0, 1.0], fill: false },
      ];
      rings.forEach(rg => {
        for (let i = 0; i < rg.count; i++) {
          const az = rand() * TAU;
          const rr = rg.fill ? rg.rMax * Math.sqrt(rand()) : rg.rMax * rnd(0.97, 1.01);
          const bri = (rg.fill ? 0.38 + 0.42 * (rr / rg.rMax) ** 2 : 0.88) * rnd(0.9, 1.1);
          put(outPts, waist[0] + Math.cos(az) * rr, rg.y + rnd(-0.006, 0.006), waist[2] + Math.sin(az) * rr, Math.min(1, rg.col[0] * bri), Math.min(1, rg.col[1] * bri), Math.min(1, rg.col[2] * bri), 0, 0, 0, rand(), 0);
        }
      });
      for (let i = 0; i < 48; i++) {
        const az = (i % 2 === 0 ? 0.85 : -2.1) + rnd(-0.35, 0.35);
        const s0 = rand() * 0.72, len = rnd(0.20, 0.45);
        evalVesselPoint(recipe, s0, az, waist, pt);
        const seed = rand();
        put(outHair, pt[0], pt[1], pt[2], 0.75, 0.90, 1.0, 0, len, 0, seed, 0);
        put(outHair, pt[0], pt[1], pt[2], 1, 1, 1, 0, len, 0, seed, 1);
      }
    }
    return;
  }

  // Sheets mode: sample points biased slightly toward upper sculpted collars + crisp edge hairs
  const pt = [0, 0, 0];
  for (const sheet of recipe.sheets) {
    for (let i = 0; i < sheet.pts; i++) {
      // Focus 76% of density above waist pinch so collars stay crisp and luminous
      const s = rand() < 0.76 ? WAIST_RATIO + (1 - WAIST_RATIO) * Math.pow(rand(), 0.78) : rand() * WAIST_RATIO;
      const v = rnd(-1, 1);
      const pleat = evalWrapSheetPoint(sheet, s, v, waist, coverScale, envAt, pt);
      const nr = evalWrapSheetNormal(sheet, s, v, waist, coverScale, envAt, pt);
      const c = evalWrapSheetColor(sheet, s, v, pleat);
      let shade = (0.50 + 0.62 * lightAt(nr[0], nr[1], nr[2])) * rnd(0.90, 1.10);
      if (s > 0.94 || Math.abs(v) > 0.94) shade *= 1.18;
      put(outPts, pt[0], pt[1], pt[2], Math.min(1, c[0] * shade), Math.min(1, c[1] * shade), Math.min(1, c[2] * shade), 0, 0, 0, rand(), 0);
    }
    for (let i = 0; i < sheet.hair; i++) {
      const v = rnd(-1, 1);
      evalWrapSheetPoint(sheet, 0.99, v, waist, coverScale, envAt, pt);
      const nr = evalWrapSheetNormal(sheet, 0.99, v, waist, coverScale, envAt, pt);
      const cA = sheet.colB;
      const cB = [1.0, 0.99, 0.98];
      const d = norm([nr[0] * 0.65 + rnd(-0.22, 0.22), 0.75 + rnd(-0.18, 0.18), nr[2] * 0.65 + rnd(-0.22, 0.22)]);
      const len = rnd(0.022, 0.055), seed = rand();
      put(outHair, pt[0], pt[1], pt[2], cA[0], cA[1], cA[2], d[0] * len, d[1] * len, d[2] * len, seed, 0);
      put(outHair, pt[0], pt[1], pt[2], cB[0], cB[1], cB[2], d[0] * len, d[1] * len, d[2] * len, seed, 1);
    }
  }
}
