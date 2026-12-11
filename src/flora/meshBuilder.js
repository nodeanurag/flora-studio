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

