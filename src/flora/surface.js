import { clamp, smooth, mix3, norm, cross, dist3, lightAt, TAU } from '../core/math.js';

export function put(arr, px, py, pz, cr, cg, cb, vx, vy, vz, seed, flag) {
  arr.push(px, py, pz, cr, cg, cb, vx, vy, vz, seed, flag);
}

export function petalSurface(o) {
  const N = 120;
  const R = new Float32Array(N + 1);
  const Zt = new Float32Array(N + 1);
  const PH = new Float32Array(N + 1);
  let r = (o.r0 ?? 0.03) * o.L;
  let z = (o.z0 ?? 0) * o.L;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const ph = o.phi0 + o.a1 * u + o.a2 * u * u * u;
    R[i] = r;
    Zt[i] = z;
    PH[i] = ph;
    r += Math.sin(ph) * o.L / N;
    z += Math.cos(ph) * o.L / N;
  }
  const ca = Math.cos(o.az);
  const sa = Math.sin(o.az);
  const p1 = o.p1 ?? 0.78;
  const p2 = o.p2 ?? 0.72;
  const keel = o.keel ?? 0.10;
  const width = u => o.W * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), p1)), p2);

  function posInto(u, v, out) {
    const uc = clamp(u, 0, 1);
    const f = uc * N;
    const i = Math.min(N - 1, f | 0);
    const t = f - i;
    const rr = R[i] + (R[i + 1] - R[i]) * t;
    const zz = Zt[i] + (Zt[i + 1] - Zt[i]) * t;
    const ph = PH[i] + (PH[i + 1] - PH[i]) * t;
    const w = width(uc);
    const nr = -Math.cos(ph);
    const nz = Math.sin(ph);
    const tw = o.tw * uc;
    const ct = Math.cos(tw);
    const st = Math.sin(tw);
    const off = w * (
      -o.k * v * v
      + o.ruf * Math.sin(uc * o.fr + o.ph + v * 1.3) * v * v * smooth(0.15, 0.6, uc)
      + o.ruf * 0.5 * Math.sin(uc * o.fr * 2.3 + o.ph * 2 - v * 2.0) * Math.abs(v) * v * v * uc
      - keel * Math.exp(-(v * v) / 0.02)
    );
    const sv = v * w;
    const sideAmt = sv * ct - off * st;
    const nAmt = sv * st + off * ct;
    const rad = rr + nr * nAmt;
    const zloc = zz + nz * nAmt;
    const tang = sideAmt + o.bend * uc * uc * o.L;
    out[0] = ca * rad - sa * tang;
    out[1] = sa * rad + ca * tang;
    out[2] = zloc;
    return out;
  }

  const pos = (u, v) => posInto(u, v, [0, 0, 0]);

  function innerInto(u, out) {
    const i = Math.round(clamp(u, 0, 1) * N);
    const ph = PH[i];
    out[0] = -Math.cos(ph) * ca;
    out[1] = -Math.cos(ph) * sa;
    out[2] = Math.sin(ph);
    return out;
  }

  return { pos, posInto, width, innerInto, inner: u => innerInto(u, [0, 0, 0]) };
}

