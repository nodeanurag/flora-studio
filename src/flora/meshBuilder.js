import {
  TAU, GA, clamp, smooth, mix3, norm, cross, dist3, frame, createRng, hashString, hexToRgb, shiftColor,
} from '../core/math.js';
import { LAYOUTS, SPECIES } from '../core/spec.js';
import { petalSurface } from './surface.js';
import { emitSpecies } from './species.js';
import {
  buildRadialEnvelope, getCoverRecipe, evalWrapSheetPoint, evalWrapSheetNormal, evalWrapSheetColor, evalVesselPoint, evalBowLoopFrame,
} from './wraps.js';

function makeAcc() {
  return { pos: [], norm: [], col: [], idx: [], wirePos: [], wireCol: [] };
}

function pushVert(acc, x, y, z, nx, ny, nz, r, g, b) {
  const nl = Math.hypot(nx, ny, nz);
  if (!(nl > 1e-5)) {
    nx = 0; ny = 1; nz = 0;
  } else if (Math.abs(nl - 1) > 1e-3) {
    nx /= nl; ny /= nl; nz /= nl;
  }
  const vi = acc.pos.length / 3;
  acc.pos.push(x, y, z);
  acc.norm.push(nx, ny, nz);
  acc.col.push(r, g, b);
  return vi;
}

function pushWireSeg(acc, a, b, ca, cb) {
  acc.wirePos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  acc.wireCol.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2]);
}

function addPetalMesh(acc, fr, o, style, nu, nv, rng, coarse) {
  const S = petalSurface(o);
  const { X, Y, Z, center } = fr;
  const P = [0, 0, 0], Pu = [0, 0, 0], Pv = [0, 0, 0], ni = [0, 0, 0];
  const spots = [];
  if (style.spots && style.spots.n > 0) {
    const count = Math.min(28, style.spots.n);
    for (let i = 0; i < count; i++) {
      spots.push([0.10 + 0.58 * Math.pow(rng.rand(), 1.15), rng.rnd(-0.72, 0.72), rng.rnd(0.012, 0.024) * o.L]);
    }
  }

  const baseIdx = acc.pos.length / 3;
  const gridPts = [];
  const gridCols = [];

  for (let iu = 0; iu <= nu; iu++) {
    const u = iu / nu;
    for (let iv = 0; iv <= nv; iv++) {
      const v = -1 + (2 * iv) / nv;
      const av = Math.abs(v);
      const e = 0.004;
      S.posInto(u, v, P);
      const un = clamp(u, 0.015, 0.985);
      const Pn = un === u ? P : S.posInto(un, v, [0, 0, 0]);
      S.posInto(Math.min(1, un + e), v, Pu);
      S.posInto(un, Math.min(1, v + e), Pv);
      let ux = Pu[0] - Pn[0], uy = Pu[1] - Pn[1], uz = Pu[2] - Pn[2];
      let vx = Pv[0] - Pn[0], vy = Pv[1] - Pn[1], vz = Pv[2] - Pn[2];
      if (v + e > 1) {
        S.posInto(un, Math.max(-1, v - e), Pv);
        vx = Pn[0] - Pv[0]; vy = Pn[1] - Pv[1]; vz = Pn[2] - Pv[2];
      }
      let nlx = uy * vz - uz * vy;
      let nly = uz * vx - ux * vz;
      let nlz = ux * vy - uy * vx;
      const nlLen = Math.hypot(nlx, nly, nlz);
      S.innerInto(un, ni);
      if (nlLen > 1e-5) {
        nlx /= nlLen; nly /= nlLen; nlz /= nlLen;
        if (nlx * ni[0] + nly * ni[1] + nlz * ni[2] < 0) {
          nlx = -nlx; nly = -nly; nlz = -nlz;
        }
      } else {
        nlx = ni[0]; nly = ni[1]; nlz = ni[2];
      }

      const wx = center[0] + X[0] * P[0] + Y[0] * P[1] + Z[0] * P[2];
      const wy = center[1] + X[1] * P[0] + Y[1] * P[1] + Z[1] * P[2];
      const wz = center[2] + X[2] * P[0] + Y[2] * P[1] + Z[2] * P[2];
      const nx = X[0] * nlx + Y[0] * nly + Z[0] * nlz;
      const ny = X[1] * nlx + Y[1] * nly + Z[1] * nlz;
      const nz = X[2] * nlx + Y[2] * nly + Z[2] * nlz;

      let c = style.color(u, v, av, true);
      if (spots.length) {
        const w = S.width(u);
        for (let s = 0; s < spots.length; s++) {
          const sp = spots[s];
          const du = (u - sp[0]) * o.L;
          const dv = (v - sp[1]) * w;
          if (du * du * 0.5 + dv * dv < sp[2] * sp[2]) {
            c = mix3(c, style.spots.col, style.spots.amt * 0.72);
            break;
          }
        }
      }
      const shade = 0.68 + 0.32 * smooth(0, 0.25, u);
      const col = [Math.min(1, c[0] * shade), Math.min(1, c[1] * shade), Math.min(1, c[2] * shade)];
      pushVert(acc, wx, wy, wz, nx, ny, nz, col[0], col[1], col[2]);
      gridPts.push([wx, wy, wz]);
      gridCols.push(col);
    }
  }

  const stride = nv + 1;
  for (let iu = 0; iu < nu; iu++) {
    for (let iv = 0; iv < nv; iv++) {
      const a = baseIdx + iu * stride + iv;
      const b = baseIdx + (iu + 1) * stride + iv;
      const c = baseIdx + iu * stride + (iv + 1);
      const d = baseIdx + (iu + 1) * stride + (iv + 1);
      acc.idx.push(a, b, c, b, d, c);

      const la = iu * stride + iv;
      const lb = (iu + 1) * stride + iv;
      const lc = iu * stride + (iv + 1);
      const ld = (iu + 1) * stride + (iv + 1);
      if (coarse) {
        // Every facet edge for Stained Glass leading
        pushWireSeg(acc, gridPts[la], gridPts[lb], gridCols[la], gridCols[lb]);
        pushWireSeg(acc, gridPts[la], gridPts[lc], gridCols[la], gridCols[lc]);
        pushWireSeg(acc, gridPts[lb], gridPts[lc], gridCols[lb], gridCols[lc]);
        if (iu === nu - 1) pushWireSeg(acc, gridPts[lb], gridPts[ld], gridCols[lb], gridCols[ld]);
        if (iv === nv - 1) pushWireSeg(acc, gridPts[lc], gridPts[ld], gridCols[lc], gridCols[ld]);
      } else {
        // Architectural rib lines along edge, midrib, and cross-contours
        if (iv === 0 || iv === nv || iv === (nv >> 1) || iv % 3 === 0) {
          pushWireSeg(acc, gridPts[la], gridPts[lb], gridCols[la], gridCols[lb]);
          if (iv === nv - 1) pushWireSeg(acc, gridPts[lc], gridPts[ld], gridCols[lc], gridCols[ld]);
        }
        if (iu % 3 === 0 || iu === nu - 1) {
          const target = iu === nu - 1 ? [lb, ld] : [la, lc];
          pushWireSeg(acc, gridPts[target[0]], gridPts[target[1]], gridCols[target[0]], gridCols[target[1]]);
        }
      }
    }
  }
}

function addTubeMesh(acc, points, radii, sides, colAt, includeWire = true) {
  const segs = points.length - 1;
  if (segs < 1) return;
  const ringStarts = [];
  for (let i = 0; i <= segs; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(segs, i + 1)];
    const T = norm([pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]]);
    let U = cross([0, 0, 1], T);
    if (Math.hypot(U[0], U[1], U[2]) < 1e-3) U = cross([1, 0, 0], T);
    U = norm(U);
    const V = cross(T, U);
    const r = radii[i];
    const c = colAt(i / segs);
    const start = acc.pos.length / 3;
    ringStarts.push(start);
    for (let s = 0; s < sides; s++) {
      const th = (s / sides) * TAU;
      const ct = Math.cos(th), st = Math.sin(th);
      const nx = U[0] * ct + V[0] * st;
      const ny = U[1] * ct + V[1] * st;
      const nz = U[2] * ct + V[2] * st;
      pushVert(acc, p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, c[0], c[1], c[2]);
    }
  }
  for (let i = 0; i < segs; i++) {
    const r0 = ringStarts[i], r1 = ringStarts[i + 1];
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      acc.idx.push(r0 + s, r1 + s, r0 + sn, r1 + s, r1 + sn, r0 + sn);
      if (includeWire && s % 2 === 0) {
        const i0 = (r0 + s) * 3, i1 = (r1 + s) * 3;
        pushWireSeg(
          acc,
          [acc.pos[i0], acc.pos[i0 + 1], acc.pos[i0 + 2]],
          [acc.pos[i1], acc.pos[i1 + 1], acc.pos[i1 + 2]],
          [acc.col[i0], acc.col[i0 + 1], acc.col[i0 + 2]],
          [acc.col[i1], acc.col[i1 + 1], acc.col[i1 + 2]]
        );
      }
    }
  }
}

function addEllipsoidMesh(acc, center, axA, axB, axC, ra, rb, rc, col, segU = 6, segV = 5) {
  const base = acc.pos.length / 3;
  for (let iu = 0; iu <= segU; iu++) {
    const phi = (iu / segU) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let iv = 0; iv <= segV; iv++) {
      const th = (iv / segV) * TAU;
      const ct = Math.cos(th), st = Math.sin(th);
      const lx = sp * ct * ra, ly = sp * st * rb, lz = cp * rc;
      const wx = center[0] + axA[0] * lx + axB[0] * ly + axC[0] * lz;
      const wy = center[1] + axA[1] * lx + axB[1] * ly + axC[1] * lz;
      const wz = center[2] + axA[2] * lx + axB[2] * ly + axC[2] * lz;
      const n = norm([axA[0] * sp * ct + axB[0] * sp * st + axC[0] * cp,
                      axA[1] * sp * ct + axB[1] * sp * st + axC[1] * cp,
                      axA[2] * sp * ct + axB[2] * sp * st + axC[2] * cp]);
      pushVert(acc, wx, wy, wz, n[0], n[1], n[2], col[0], col[1], col[2]);
    }
  }
  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = base + iu * stride + iv;
      const b = base + (iu + 1) * stride + iv;
      const c = base + iu * stride + (iv + 1);
      const d = base + (iu + 1) * stride + (iv + 1);
      acc.idx.push(a, b, c, b, d, c);
    }
  }
}

function addStamensMesh(acc, fr, L, count, hasPistil, cfg, rng) {
  const base = rng.rnd(0, TAU);
  const total = count + (hasPistil ? 1 : 0);
  const spreadBase = cfg.spread || [0.28, 0.42];
  const lenScale = cfg.lenScale || 1;
  for (let i = 0; i < total; i++) {
    const pist = hasPistil && i === total - 1;
    const a = pist ? rng.rnd(0, TAU) : base + i * TAU / count + rng.rnd(-0.2, 0.2);
    const len = L * lenScale * (pist ? 0.78 : rng.rnd(0.52, 0.68));
    const spread = pist ? 0.10 : rng.rnd(spreadBase[0], spreadBase[1]);
    const ca = Math.cos(a), sa = Math.sin(a);
    const pts = [], radii = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const r = spread * len * t * t;
      const z = len * t * (1 - 0.15 * t);
      pts.push(fr.pt([ca * r, sa * r, z]));
      radii.push(0.008 * L * (1.2 - 0.4 * t));
    }
    addTubeMesh(acc, pts, radii, 4, t => (
      pist ? [0.72, 0.80, 0.42] : mix3(cfg.filA || [0.80, 0.86, 0.36], cfg.filB || [0.97, 0.80, 0.20], t)
    ), true);

    const tip = pts[pts.length - 1], t0 = pts[pts.length - 2];
    const ax = norm([tip[0] - t0[0], tip[1] - t0[1], tip[2] - t0[2]]);
    const side = norm(cross(ax, fr.dir([ca, sa, 0.3])));
    const o2 = norm(cross(ax, side));
    const antCol = pist ? [0.48, 0.56, 0.24] : (cfg.antB || [0.96, 0.58, 0.18]);
    if (pist) {
      addEllipsoidMesh(acc, tip, side, o2, ax, 0.025 * L, 0.025 * L, 0.024 * L, antCol, 5, 6);
    } else {
      addEllipsoidMesh(acc, tip, side, o2, ax, (cfg.antherL || 0.068) * L, (cfg.antherR || 0.02) * L, (cfg.antherR || 0.02) * L, antCol, 5, 6);
    }
  }
}

function buildSlotMesh(acc, slot, lSlot, coarse, rng) {
  const sp = SPECIES[slot.species] || SPECIES.lily;
  const L = sp.baseScale * (slot.scale || lSlot.scale || 1);
  const fr = frame(lSlot.pos, lSlot.axis);
  const P = {
    primary: hexToRgb(slot.primary),
    rim: hexToRgb(slot.rim),
    accent: hexToRgb(slot.accent),
  };
  const nu = coarse ? 6 : 16;
  const nv = coarse ? 4 : 8;

  emitSpecies(sp.id, fr, L, P, rng, {
    mesh: true,
    coarse,
    petal: (o, style, _pt, _hair, mNu, mNv) => addPetalMesh(acc, fr, o, style, mNu ?? nu, mNv ?? nv, rng, coarse),
    stamens: (stL, count, hasPistil, cfg) => addStamensMesh(acc, fr, stL, count, hasPistil, cfg, rng),
    center: (kind, arg) => {
      if (kind === 'dahlia') {
        addEllipsoidMesh(acc, fr.center, fr.X, fr.Y, fr.Z, 0.16 * L, 0.16 * L, 0.08 * L, P.accent, 6, 8);
      } else if (kind === 'anemone') {
        addEllipsoidMesh(acc, fr.center, fr.X, fr.Y, fr.Z, 0.15 * L, 0.15 * L, 0.11 * L, shiftColor(P.accent, 0.72), 6, 10);
      } else if (kind === 'orchid') {
        const cx = Math.cos(arg), cy = Math.sin(arg);
        const colPos = fr.pt([cx * 0.07 * L, cy * 0.07 * L, 0.09 * L]);
        addEllipsoidMesh(acc, colPos, fr.dir([cx, cy, 0.3]), fr.dir([-cy, cx, 0]), fr.Z, 0.085 * L, 0.06 * L, 0.055 * L, mix3(P.rim, [0.98, 0.88, 0.42], 0.4), 5, 7);
      } else if (kind === 'sunflower') {
        addEllipsoidMesh(acc, fr.pt([0, 0, 0.02 * L]), fr.X, fr.Y, fr.Z, 0.26 * L, 0.26 * L, 0.085 * L, shiftColor(P.accent, 0.52), 7, 14);
        addEllipsoidMesh(acc, fr.center, fr.X, fr.Y, fr.Z, 0.33 * L, 0.33 * L, 0.065 * L, mix3(P.accent, P.primary, 0.65), 6, 14);
      }
    },
  });
}

function addBudMesh(acc, fr, L, colBase, colTip, coarse) {
  const su = coarse ? 6 : 12, sv = coarse ? 8 : 14;
  const base = acc.pos.length / 3;
  for (let i = 0; i <= su; i++) {
    const s = i / su;
    const baseRad = 0.18 * L * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.72)), 0.8);
    for (let j = 0; j <= sv; j++) {
      const th = (j / sv) * TAU;
      const rib = Math.cos(3 * th);
      const rad = baseRad * (1 + 0.1 * rib);
      const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), s * L]);
      const n = fr.dir(norm([Math.cos(th), Math.sin(th), 0.25 - s * 0.5]));
      let c = mix3(colBase, colTip, smooth(0.08, 0.62, s));
      if (rib < -0.65) c = mix3(c, [0.24, 0.38, 0.12], 0.45);
      pushVert(acc, p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
    }
  }
  const stride = sv + 1;
  for (let i = 0; i < su; i++) {
    for (let j = 0; j < sv; j++) {
      const a = base + i * stride + j, b = base + (i + 1) * stride + j;
      const c = base + i * stride + (j + 1), d = base + (i + 1) * stride + (j + 1);
      acc.idx.push(a, b, c, b, d, c);
      if (coarse || i % 2 === 0 || j % 2 === 0) {
        const ia = a * 3, ib = b * 3, ic = c * 3;
        pushWireSeg(acc, [acc.pos[ia], acc.pos[ia + 1], acc.pos[ia + 2]], [acc.pos[ib], acc.pos[ib + 1], acc.pos[ib + 2]],
          [acc.col[ia], acc.col[ia + 1], acc.col[ia + 2]], [acc.col[ib], acc.col[ib + 1], acc.col[ib + 2]]);
        pushWireSeg(acc, [acc.pos[ia], acc.pos[ia + 1], acc.pos[ia + 2]], [acc.pos[ic], acc.pos[ic + 1], acc.pos[ic + 2]],
          [acc.col[ia], acc.col[ia + 1], acc.col[ia + 2]], [acc.col[ic], acc.col[ic + 1], acc.col[ic + 2]]);
      }
    }
  }
}

function addStemMesh(acc, p0, p1, p2, rad, segs = 12) {
  const d01 = dist3(p0, p1), d12 = dist3(p1, p2);
  const t1 = clamp(d01 / (d01 + d12), 0.45, 0.82);
  const pts = [], radii = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const L0 = ((t - t1) * (t - 1)) / ((-t1) * (-1));
    const L1 = (t * (t - 1)) / (t1 * (t1 - 1));
    const L2 = (t * (t - t1)) / (1 - t1);
    pts.push([0, 1, 2].map(q => L0 * p0[q] + L1 * p1[q] + L2 * p2[q]));
    radii.push(rad);
  }
  addTubeMesh(acc, pts, radii, 6, () => [0.22, 0.46, 0.18], true);
}

function addLavenderMesh(acc, fr, L, coarse) {
  const pts = [fr.pt([0, 0, 0]), fr.pt([0, 0, L * 0.48]), fr.pt([0, 0, L * 0.96])];
  addTubeMesh(acc, pts, [0.011 * L, 0.009 * L, 0.006 * L], 4, t => mix3([0.24, 0.40, 0.22], [0.38, 0.56, 0.36], t), true);
  const whorls = coarse ? 5 : 8;
  for (let w = 0; w < whorls; w++) {
    const wt = 0.46 + 0.50 * (w / (whorls - 1));
    const zBase = wt * L;
    const fRad = 0.044 * L * (1.15 - 0.55 * (w / whorls));
    const nBuds = coarse ? 4 : 6;
    const col = mix3([0.44, 0.30, 0.72], [0.74, 0.62, 0.94], w / whorls);
    for (let b = 0; b < nBuds; b++) {
      const az = w * 0.7 + b * TAU / nBuds;
      const wp = fr.pt([Math.cos(az) * fRad, Math.sin(az) * fRad, zBase + 0.025 * L]);
      addEllipsoidMesh(acc, wp, fr.X, fr.Y, fr.Z, 0.018 * L, 0.018 * L, 0.032 * L, col, 3, 5);
    }
  }
}

function addFernMesh(acc, p0, ctrl, p2, coarse, rng) {
  const pts = [], radii = [];
  const segs = coarse ? 5 : 8;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, m = 1 - t;
    pts.push([0, 1, 2].map(q => m * m * p0[q] + 2 * m * t * ctrl[q] + t * t * p2[q]));
    radii.push(0.009 * (1 - 0.45 * t));
  }
  addTubeMesh(acc, pts, radii, 4, () => [0.16, 0.34, 0.12], true);
  const pinnae = coarse ? 7 : 11;
  const fStyle = { color: u => mix3([0.15, 0.36, 0.14], [0.42, 0.64, 0.28], u * 0.8) };
  for (let k = 1; k <= pinnae; k++) {
    const t = 0.18 + 0.78 * (k / pinnae), m = 1 - t;
    const pos = [0, 1, 2].map(q => m * m * p0[q] + 2 * m * t * ctrl[q] + t * t * p2[q]);
    const tan = norm([0, 1, 2].map(q => 2 * m * (ctrl[q] - p0[q]) + 2 * t * (p2[q] - ctrl[q])));
    let side = cross(tan, [0, 1, 0]);
    if (Math.hypot(side[0], side[1], side[2]) < 1e-3) side = [1, 0, 0];
    side = norm(side);
    const pLen = 0.20 * Math.sin(Math.PI * Math.pow(k / (pinnae + 1), 0.72));
    for (const sgn of [-1, 1]) {
      const fr = frame(pos, [side[0] * sgn * 0.92 + tan[0] * 0.38, side[1] * sgn + tan[1] * 0.35 + 0.12, side[2] * sgn * 0.92 + tan[2] * 0.38]);
      addPetalMesh(acc, fr, {
        L: pLen, W: pLen * 0.24, az: 0, p1: 0.45, p2: 0.50, keel: 0.02,
        phi0: 1.25, a1: 0.18, a2: 0.08, tw: 0, bend: 0, k: 0.12, ruf: 0.02, fr: 6, ph: k,
      }, fStyle, coarse ? 3 : 5, coarse ? 2 : 3, rng, coarse);
    }
  }
}

function addRibbonMesh(opaqueAcc, frostAcc, waist, ribbonId, ribbonHex, coverScale, coarse) {
  if (ribbonId === 'none') return;
  const isOrganza = ribbonId === 'organza';
  const isTwine = ribbonId === 'twine';
  const target = isOrganza ? frostAcc : opaqueAcc;
  const baseCol = hexToRgb(ribbonHex || '#eab09a');
  const lightCol = mix3(baseCol, [1, 0.98, 0.99], isOrganza ? 0.65 : 0.48);
  const darkCol = shiftColor(baseCol, isTwine ? 0.68 : 0.78);
  const sc = Math.max(0.64, coverScale);
  const rWaist = 0.148 * Math.max(0.62, coverScale) + 0.016;
  const hHalf = isTwine ? 0.055 : 0.068;

  // 1. Gathered waist collar
  const segR = coarse ? 16 : 28, base = target.pos.length / 3;
  for (let i = 0; i <= 2; i++) {
    const s = i / 2;
    const y = waist[1] + (s * 2 - 1) * hHalf;
    for (let j = 0; j <= segR; j++) {
      const az = (j / segR) * TAU;
      const ca = Math.cos(az), sa = Math.sin(az);
      const r = rWaist + 0.008 * Math.sin(az * 2);
      const c = i === 1 ? lightCol : mix3(darkCol, baseCol, 0.5);
      pushVert(target, waist[0] + ca * r, y, waist[2] + sa * r, ca, 0, sa, c[0], c[1], c[2]);
    }
  }
  const stride = segR + 1;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < segR; j++) {
      const a = base + i * stride + j, b = base + (i + 1) * stride + j, c = a + 1, d = b + 1;
      target.idx.push(a, b, c, b, d, c);
      if (i === 0 && j % 2 === 0) {
        const ia = a * 3, ic = c * 3;
        pushWireSeg(target, [target.pos[ia], target.pos[ia + 1], target.pos[ia + 2]], [target.pos[ic], target.pos[ic + 1], target.pos[ic + 2]], baseCol, lightCol);
      }
    }
  }

  // 2. Central Knot Cushion
  const knotPos = [waist[0], waist[1], waist[2] + rWaist + 0.022];
  addEllipsoidMesh(
    target, knotPos, [1, 0, 0], [0, 1, 0], [0, 0, 1],
    (isTwine ? 0.032 : 0.050) * sc, (isTwine ? 0.028 : 0.044) * sc, (isTwine ? 0.022 : 0.036) * sc,
    mix3(baseCol, lightCol, 0.4), coarse ? 4 : 6, coarse ? 6 : 10
  );

  // 3. Puffy Sculpted Teardrop Bow Loops & 4. Swallowtail Tails
  const loopLen = (isTwine ? 0.14 : 0.24) * sc;
  const loopWid = (isTwine ? 0.015 : 0.056) * sc;
  const nu = coarse ? 8 : 16, nv = coarse ? 3 : 6;
  const pt = [0, 0, 0];

  for (const side of [-1, 1]) {
    const lBase = target.pos.length / 3;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      for (let iv = 0; iv <= nv; iv++) {
        const v = -1 + (2 * iv) / nv;
        const n = evalBowLoopFrame(side, u, v, waist, rWaist, sc, loopLen, loopWid, pt);
        const c = mix3(baseCol, lightCol, isOrganza ? 0.45 + 0.4 * Math.abs(v) : 0.25 + 0.5 * Math.sin(Math.PI * u));
        pushVert(target, pt[0], pt[1], pt[2], n[0], n[1], n[2], c[0], c[1], c[2]);
      }
    }
    const lStr = nv + 1;
    for (let iu = 0; iu < nu; iu++) {
      for (let iv = 0; iv < nv; iv++) {
        const a = lBase + iu * lStr + iv, b = lBase + (iu + 1) * lStr + iv, c = a + 1, d = b + 1;
        target.idx.push(a, b, c, b, d, c);
        if (iv === 0 || iv === nv - 1 || iu % 4 === 0) {
          const ia = a * 3, ib = b * 3;
          pushWireSeg(target, [target.pos[ia], target.pos[ia + 1], target.pos[ia + 2]], [target.pos[ib], target.pos[ib + 1], target.pos[ib + 2]], baseCol, lightCol);
        }
      }
    }

    // Draped V-notched ribbon tails
    const tBase = target.pos.length / 3;
    const tSteps = coarse ? 6 : 12;
    const tGrid = [-1, 0, 1]; // 3 verts across width to capture crisp fishtail V-notch
    for (let i = 0; i <= tSteps; i++) {
      const f = i / tSteps;
      for (const v of tGrid) {
        const maxT = isTwine ? 1.0 : 1.0 - 0.14 * (1 - Math.abs(v));
        const t = f * maxT;
        const hw = (isTwine ? 0.010 : 0.028 * (1 + 0.42 * t)) * sc;
        const cx = waist[0] + side * (0.045 * sc + 0.22 * sc * Math.pow(t, 0.85)) + 0.015 * Math.sin(t * 7);
        const cy = waist[1] - 0.03 - (isTwine ? 0.44 : 0.64) * sc * t + 0.02 * Math.sin(t * 6);
        const cz = waist[2] + rWaist + 0.025 + 0.13 * sc * Math.pow(t, 0.75) + 0.018 * Math.sin(t * 5);
        const c = mix3(baseCol, lightCol, Math.abs(v) * 0.55 + t * 0.3);
        pushVert(target, cx + v * hw, cy, cz, side * 0.18, 0.18, 0.96, c[0], c[1], c[2]);
      }
    }
    for (let i = 0; i < tSteps; i++) {
      for (let j = 0; j < 2; j++) {
        const a = tBase + i * 3 + j, b = tBase + (i + 1) * 3 + j, c = a + 1, d = b + 1;
        target.idx.push(a, b, c, b, d, c);
        if (j === 0 || i === tSteps - 1) {
          const ia = a * 3, ib = b * 3, id = d * 3;
          pushWireSeg(target, [target.pos[ia], target.pos[ia + 1], target.pos[ia + 2]], [target.pos[ib], target.pos[ib + 1], target.pos[ib + 2]], baseCol, lightCol);
          if (i === tSteps - 1) {
            pushWireSeg(target, [target.pos[ib], target.pos[ib + 1], target.pos[ib + 2]], [target.pos[id], target.pos[id + 1], target.pos[id + 2]], baseCol, lightCol);
          }
        }
      }
    }
  }
}

function addCoverMesh(opaqueAcc, frostAcc, glassAcc, waist, coverId, wrapTintHex, wrapInnerHex, coverScale, envAt, coarse) {
  const recipe = getCoverRecipe(coverId, wrapTintHex, wrapInnerHex, coverScale);
  if (!recipe) return;

  if (recipe.type === 'vessel') {
    const isGlass = recipe.kind === 'glass-vase';
    const target = isGlass ? glassAcc : opaqueAcc;
    const segs = isGlass ? (coarse ? 18 : 36) : (coarse ? 20 : 40);
    const rows = isGlass ? 10 : 14;
    const base = target.pos.length / 3;
    const pt = [0, 0, 0];

    for (let i = 0; i <= rows; i++) {
      const s = i / rows;
      for (let j = 0; j <= segs; j++) {
        const az = (j / segs) * TAU;
        const c = evalVesselPoint(recipe, s, az, waist, pt);
        const ca = Math.cos(az), sa = Math.sin(az);
        pushVert(target, pt[0], pt[1], pt[2], ca, 0.12 * (s > 0.7 ? -1 : 0.2), sa, c[0], c[1], c[2]);
      }
    }
    const stride = segs + 1;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < segs; j++) {
        const a = base + i * stride + j, b = base + (i + 1) * stride + j, c = a + 1, d = b + 1;
        target.idx.push(a, b, c, b, d, c);
        if (i === 0 || i === rows - 1 || (!isGlass && i === Math.round(rows * 0.72)) || (isGlass && i === Math.round(rows * 0.56)) || j % 4 === 0) {
          const ia = a * 3, ib = b * 3, ic = c * 3;
          const colA = isGlass ? [0.76, 0.90, 0.98] : recipe.baseCol;
          const colB = isGlass ? [1, 1, 1] : recipe.rimCol;
          pushWireSeg(target, [target.pos[ia], target.pos[ia + 1], target.pos[ia + 2]], [target.pos[ic], target.pos[ic + 1], target.pos[ic + 2]], colA, colB);
          if (j % 4 === 0) pushWireSeg(target, [target.pos[ia], target.pos[ia + 1], target.pos[ia + 2]], [target.pos[ib], target.pos[ib + 1], target.pos[ib + 2]], colA, colB);
        }
      }
    }

    // Closed base disc + Water surface meniscus for Glass
    const sc = recipe.scale;
    const rings = isGlass
      ? [{ y: -1.84, r: 0.43 * sc, col: [0.82, 0.93, 1.0] }, { y: -0.92, r: 0.355 * sc, col: [0.78, 0.93, 1.0] }]
      : [{ y: -1.84, r: 0.30 * sc, col: recipe.baseCol }];
    rings.forEach(rg => {
      const centerIdx = pushVert(target, waist[0], rg.y, waist[2], 0, 1, 0, rg.col[0], rg.col[1], rg.col[2]);
      const rStart = target.pos.length / 3;
      for (let j = 0; j <= segs; j++) {
        const az = (j / segs) * TAU;
        pushVert(target, waist[0] + Math.cos(az) * rg.r, rg.y, waist[2] + Math.sin(az) * rg.r, 0, 1, 0, rg.col[0], rg.col[1], rg.col[2]);
      }
      for (let j = 0; j < segs; j++) target.idx.push(centerIdx, rStart + j, rStart + j + 1);
    });
    return;
  }

  // Sheets mode: derive mesh grids directly from wraps.js shared parameterization
  const nu = coarse ? 9 : 18, nv = coarse ? 8 : 16;
  const pt = [0, 0, 0];
  for (const sheet of recipe.sheets) {
    const acc = sheet.isGlass ? frostAcc : opaqueAcc;
    const bIdx = acc.pos.length / 3;
    for (let iu = 0; iu <= nu; iu++) {
      const s = iu / nu;
      for (let iv = 0; iv <= nv; iv++) {
        const v = -1 + (2 * iv) / nv;
        const pleat = evalWrapSheetPoint(sheet, s, v, waist, coverScale, envAt, pt);
        const nr = evalWrapSheetNormal(sheet, s, v, waist, coverScale, envAt, pt);
        const c = evalWrapSheetColor(sheet, s, v, pleat);
        pushVert(acc, pt[0], pt[1], pt[2], nr[0], nr[1], nr[2], c[0], c[1], c[2]);
      }
    }
    const stride = nv + 1;
    for (let iu = 0; iu < nu; iu++) {
      for (let iv = 0; iv < nv; iv++) {
        const a = bIdx + iu * stride + iv, b = bIdx + (iu + 1) * stride + iv, c = a + 1, d = b + 1;
        acc.idx.push(a, b, c, b, d, c);
        if (coarse || iu === nu - 1 || iv === 0 || iv === nv - 1 || iv % 3 === 0 || iu % 5 === 0) {
          const ia = a * 3, ib = b * 3, ic = c * 3, id = d * 3;
          pushWireSeg(acc, [acc.pos[ia], acc.pos[ia + 1], acc.pos[ia + 2]], [acc.pos[ib], acc.pos[ib + 1], acc.pos[ib + 2]], sheet.colA, sheet.colB);
          if (iu === nu - 1) pushWireSeg(acc, [acc.pos[ib], acc.pos[ib + 1], acc.pos[ib + 2]], [acc.pos[id], acc.pos[id + 1], acc.pos[id + 2]], sheet.colB, sheet.colB);
          if (iu % 5 === 0 || coarse) pushWireSeg(acc, [acc.pos[ia], acc.pos[ia + 1], acc.pos[ia + 2]], [acc.pos[ic], acc.pos[ic + 1], acc.pos[ic + 2]], sheet.colA, sheet.colB);
        }
      }
    }
  }
}

export function buildBouquetMeshes(spec, coarse = false) {
  const layout = LAYOUTS[spec.layout] || LAYOUTS.dome;
  const opaque = makeAcc();
  const frost = makeAcc();
  const glass = makeAcc();
  const waist = layout.waist;

  // 1. Flowers
  spec.slots.forEach((slot, idx) => {
    const lSlot = layout.slots[idx];
    const rng = createRng(hashString(`mesh:${layout.id}:${idx}:${slot.species}:${coarse}`));
    buildSlotMesh(opaque, slot, lSlot, coarse, rng);
  });

  // 2. Stems
  const stemRng = createRng(hashString(`meshStems:${layout.id}`));
  layout.slots.forEach(s => {
    const ax = norm(s.axis);
    const top = [s.pos[0] - ax[0] * 0.14, s.pos[1] - ax[1] * 0.14, s.pos[2] - ax[2] * 0.14];
    const tie = [waist[0] + stemRng.rnd(-0.04, 0.04), waist[1], waist[2] + stemRng.rnd(-0.04, 0.04)];
    const bot = [s.pos[0] * -0.22, -1.78, s.pos[2] * -0.18];
    addStemMesh(opaque, top, tie, bot, 0.021, coarse ? 6 : 12);
  });
  if (spec.fillers.buds && layout.buds) {
    layout.buds.forEach(bd => {
      const tie = [waist[0] + stemRng.rnd(-0.03, 0.03), waist[1], waist[2] + stemRng.rnd(-0.03, 0.03)];
      addStemMesh(opaque, bd.pos, tie, bd.bot, 0.017, coarse ? 6 : 10);
    });
  }

  // 3. Fillers
  const primaryCol = hexToRgb(spec.slots[0]?.primary || '#d61448');
  const rimCol = hexToRgb(spec.slots[0]?.rim || '#ffe2eb');
  const fillerRng = createRng(hashString(`meshFillers:${layout.id}`));
  if (spec.fillers.buds && layout.buds) {
    layout.buds.forEach((bd, bi) => {
      addBudMesh(opaque, frame(bd.pos, bd.axis), bd.L, [0.28, 0.46, 0.14], bi % 2 === 0 ? primaryCol : mix3(rimCol, primaryCol, 0.35), coarse);
    });
  }
  if (spec.fillers.leaves && layout.leaves > 0) {
    const leafStyle = {
      color: (u, _v, av) => {
        const c = mix3([0.10, 0.28, 0.10], [0.34, 0.56, 0.22], 0.3 + 0.5 * u);
        return av < 0.08 ? mix3(c, [0.45, 0.68, 0.32], 0.55) : c;
      },
    };
    for (let i = 0; i < layout.leaves; i++) {
      const a = i * TAU / layout.leaves + 0.18;
      const ca = Math.cos(a), sa = Math.sin(a);
      const fr = frame([ca * 0.42 * layout.coverScale, -0.15, sa * 0.42 * layout.coverScale], [ca * 0.80, 0.50, sa * 0.80]);
      addPetalMesh(opaque, fr, {
        L: 0.52 * Math.max(0.85, layout.coverScale), W: 0.52 * Math.max(0.85, layout.coverScale) * 0.14, az: a,
        phi0: 0.88, a1: 0.36, a2: 0.18, tw: 0.2 * (i % 2 ? 1 : -1), bend: 0, k: 0.42, ruf: 0.04, fr: 8, ph: i,
      }, leafStyle, coarse ? 5 : 10, coarse ? 2 : 4, fillerRng, coarse);
    }
  }
  if (spec.fillers.eucalyptus && layout.eucalyptus) {
    const euStyle = { color: (u, _v, av) => mix3([0.18, 0.40, 0.35], [0.54, 0.74, 0.66], 0.3 + 0.5 * u + 0.2 * av) };
    layout.eucalyptus.forEach(eu => {
      const pts = [], radii = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, m = 1 - t;
        pts.push([0, 1, 2].map(q => m * m * eu.p0[q] + 2 * m * t * eu.ctrl[q] + t * t * eu.p2[q]));
        radii.push(0.011);
      }
      addTubeMesh(opaque, pts, radii, 4, () => [0.22, 0.38, 0.32], true);
      for (let k = 1; k <= 7; k++) {
        const t = 0.20 + 0.76 * (k / 7), m = 1 - t;
        const pos = [0, 1, 2].map(q => m * m * eu.p0[q] + 2 * m * t * eu.ctrl[q] + t * t * eu.p2[q]);
        const tan = norm([0, 1, 2].map(q => 2 * m * (eu.ctrl[q] - eu.p0[q]) + 2 * t * (eu.p2[q] - eu.ctrl[q])));
        const side = norm(cross(tan, [0, 1, 0]));
        const lSize = 0.15 * (1.15 - 0.55 * t);
        for (const sgn of [-1, 1]) {
          const fr = frame(pos, [side[0] * sgn + tan[0] * 0.4, 0.35, side[2] * sgn + tan[2] * 0.4]);
          addPetalMesh(opaque, fr, {
            L: lSize, W: lSize * 0.52, az: 0, p1: 0.52, p2: 0.44, keel: 0.02,
            phi0: 0.9, a1: 0.2, a2: 0, tw: sgn * 0.25, bend: 0, k: -0.15, ruf: 0.04, fr: 8, ph: 0,
          }, euStyle, coarse ? 3 : 5, coarse ? 2 : 3, fillerRng, coarse);
        }
      }
    });
  }
  if (spec.fillers.babys && layout.babys) {
    layout.babys.forEach(bb => {
      const fr = frame(bb.pos, bb.axis);
      const L = bb.L;
      const tips = [[0, 0, L], [0.28 * L, 0.18 * L, 0.84 * L], [-0.26 * L, 0.20 * L, 0.78 * L], [0.14 * L, -0.26 * L, 0.72 * L], [-0.18 * L, -0.20 * L, 0.62 * L]];
      tips.forEach(tip => {
        const ctrl = [tip[0] * 0.4, tip[1] * 0.4, tip[2] * 0.55];
        const pts = [], radii = [];
        for (let i = 0; i <= 4; i++) {
          const t = i / 4, m = 1 - t;
          pts.push(fr.pt([2 * m * t * ctrl[0] + t * t * tip[0], 2 * m * t * ctrl[1] + t * t * tip[1], 2 * m * t * ctrl[2] + t * t * tip[2]]));
          radii.push(0.006 * L);
        }
        addTubeMesh(opaque, pts, radii, 3, () => [0.28, 0.48, 0.24], true);
        const wTip = fr.pt(tip);
        const fFr = frame(wTip, fr.dir([tip[0] * 0.5, tip[1] * 0.5, L]));
        addEllipsoidMesh(opaque, wTip, fFr.X, fFr.Y, fFr.Z, L * 0.09, L * 0.09, L * 0.045, [0.99, 0.97, 1.0], 4, 5);
      });
    });
  }

  if (spec.fillers.lavender && layout.lavender) {
    layout.lavender.forEach(lv => {
      addLavenderMesh(opaque, frame(lv.pos, lv.axis), lv.L, coarse);
    });
  }
  if (spec.fillers.fern && layout.fern) {
    layout.fern.forEach(fn => {
      addFernMesh(opaque, fn.p0, fn.ctrl, fn.p2, coarse, fillerRng);
    });
  }

  // 4. Ribbon & Cover
  addRibbonMesh(opaque, frost, waist, spec.ribbon, spec.ribbonTint, layout.coverScale, coarse);
  const envAt = buildRadialEnvelope([opaque.pos], 3);
  addCoverMesh(opaque, frost, glass, waist, spec.cover, spec.wrapTint, spec.wrapInner, layout.coverScale, envAt, coarse);

  const toTyped = accObj => ({
    pos: new Float32Array(accObj.pos),
    norm: new Float32Array(accObj.norm),
    col: new Float32Array(accObj.col),
    idx: new Uint32Array(accObj.idx),
    wirePos: new Float32Array(accObj.wirePos),
    wireCol: new Float32Array(accObj.wireCol),
  });

  return {
    opaque: toTyped(opaque),
    frost: toTyped(frost),
    glass: toTyped(glass),
  };
}
