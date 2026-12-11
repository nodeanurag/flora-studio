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

export function addPetal(fr, o, style, nPts, nHair, rng, outPts, outHair, outSamples) {
  const { rand, rnd } = rng;
  const S = petalSurface(o);
  const spots = [];
  if (style.spots && style.spots.n > 0) {
    for (let i = 0; i < style.spots.n; i++) {
      spots.push([0.07 + 0.62 * Math.pow(rand(), 1.2), rnd(-0.78, 0.78), rnd(0.005, 0.013) * o.L]);
    }
  }
  const step = style.sampleStep || 18;
  const P = [0, 0, 0], Pu = [0, 0, 0], Pv = [0, 0, 0], ni = [0, 0, 0];
  const { X, Y, Z, center } = fr;

  for (let i = 0; i < nPts; i++) {
    const u = Math.pow(rand(), 0.85);
    const v = rnd(-1, 1);
    const av = Math.abs(v);
    const e = 0.004;
    S.posInto(u, v, P);
    S.posInto(u + e, v, Pu);
    S.posInto(u, v + e, Pv);
    const ux = Pu[0] - P[0], uy = Pu[1] - P[1], uz = Pu[2] - P[2];
    const vx = Pv[0] - P[0], vy = Pv[1] - P[1], vz = Pv[2] - P[2];
    let nlx = uy * vz - uz * vy;
    let nly = uz * vx - ux * vz;
    let nlz = ux * vy - uy * vx;
    const nlLen = Math.hypot(nlx, nly, nlz) || 1;
    nlx /= nlLen; nly /= nlLen; nlz /= nlLen;

    S.innerInto(u, ni);
    if (nlx * ni[0] + nly * ni[1] + nlz * ni[2] < 0) {
      nlx = -nlx; nly = -nly; nlz = -nlz;
    }
    const front = nlz > 0;
    if (!front) {
      nlx = -nlx; nly = -nly; nlz = -nlz;
    }

    const nx = X[0] * nlx + Y[0] * nly + Z[0] * nlz;
    const ny = X[1] * nlx + Y[1] * nly + Z[1] * nlz;
    const nz = X[2] * nlx + Y[2] * nly + Z[2] * nlz;

    const wx = center[0] + X[0] * P[0] + Y[0] * P[1] + Z[0] * P[2];
    const wy = center[1] + X[1] * P[0] + Y[1] * P[1] + Z[1] * P[2];
    const wz = center[2] + X[2] * P[0] + Y[2] * P[1] + Z[2] * P[2];

    let c = style.color(u, v, av, front, rand);
    if (spots.length && front) {
      const w = S.width(u);
      for (let s = 0; s < spots.length; s++) {
        const sp = spots[s];
        const du = (u - sp[0]) * o.L;
        const dv = (v - sp[1]) * w;
        if (du * du * 0.5 + dv * dv < sp[2] * sp[2]) {
          c = mix3(c, style.spots.col, style.spots.amt);
          break;
        }
      }
    }

    const diff = lightAt(nx, ny, nz);
    let sh = (0.40 + 0.74 * diff) * (0.58 + 0.42 * smooth(0, 0.28, u)) * rnd(0.85, 1.13);
    if (rand() < 0.04) sh *= 1.48;
    const r = Math.min(1, c[0] * sh);
    const g = Math.min(1, c[1] * sh);
    const b = Math.min(1, c[2] * sh);
    put(outPts, wx, wy, wz, r, g, b, 0, 0, 0, rand(), 0);
    if (outSamples && i % step === 0) outSamples.push([wx, wy, wz]);
  }

  const hScale = style.hairScale ?? 1;
  const hBase = style.hairBase || [0.97, 0.85, 0.90];
  const hTip = style.hairTip || [1, 0.97, 0.98];
  const Q = [0, 0, 0];
  for (let i = 0; i < nHair; i++) {
    const u = 0.06 + 0.94 * Math.pow(rand(), 0.8);
    const v = rand() < 0.5 ? -1 : 1;
    S.posInto(u, v, P);
    S.posInto(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.3, Q);
    let dx = Q[0] - P[0], dy = Q[1] - P[1], dz = Q[2] - P[2];
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx = dx / dl + rnd(-0.45, 0.45);
    dy = dy / dl + rnd(-0.45, 0.45);
    dz = dz / dl + rnd(-0.45, 0.45);
    const dl2 = Math.hypot(dx, dy, dz) || 1;
    const len = o.L * rnd(0.025, 0.070) * (rand() < 0.08 ? 2.0 : 1) * hScale / dl2;
    dx *= len; dy *= len; dz *= len;

    const wx = center[0] + X[0] * P[0] + Y[0] * P[1] + Z[0] * P[2];
    const wy = center[1] + X[1] * P[0] + Y[1] * P[1] + Z[1] * P[2];
    const wz = center[2] + X[2] * P[0] + Y[2] * P[1] + Z[2] * P[2];
    const vx = X[0] * dx + Y[0] * dy + Z[0] * dz;
    const vy = X[1] * dx + Y[1] * dy + Z[1] * dz;
    const vz = X[2] * dx + Y[2] * dy + Z[2] * dz;
    const seed = rand();
    put(outHair, wx, wy, wz, hBase[0], hBase[1], hBase[2], vx, vy, vz, seed, 0);
    put(outHair, wx, wy, wz, hTip[0], hTip[1], hTip[2], vx, vy, vz, seed, 1);
  }
}

export function addStamens(fr, L, count, hasPistil, cfg, rng, outPts) {
  const { rand, rnd } = rng;
  const base = rnd(0, TAU);
  const total = count + (hasPistil ? 1 : 0);
  const spreadBase = cfg.spread || [0.28, 0.42];
  const lenScale = cfg.lenScale || 1;
  for (let i = 0; i < total; i++) {
    const pist = hasPistil && i === total - 1;
    const a = pist ? rnd(0, TAU) : base + i * TAU / count + rnd(-0.2, 0.2);
    const len = L * lenScale * (pist ? 0.78 : rnd(0.52, 0.68));
    const spread = pist ? 0.10 : rnd(spreadBase[0], spreadBase[1]);
    const ca = Math.cos(a), sa = Math.sin(a);
    const at = t => [ca * spread * len * t * t, sa * spread * len * t * t, len * t * (1 - 0.15 * t)];
    const filPts = cfg.filPts || 220;
    for (let k = 0; k < filPts; k++) {
      const t = rand(), p = at(t), j = 0.007 * L;
      const c = pist ? [0.72, 0.80, 0.42] : mix3(cfg.filA || [0.80, 0.86, 0.36], cfg.filB || [0.97, 0.80, 0.20], t);
      const sh = rnd(0.75, 1.15);
      const wp = fr.pt([p[0] + rnd(-j, j), p[1] + rnd(-j, j), p[2] + rnd(-j, j)]);
      put(outPts, wp[0], wp[1], wp[2], Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
    }
    const tip = at(1), t0 = at(0.96);
    const ax = norm([tip[0] - t0[0], tip[1] - t0[1], tip[2] - t0[2]]);
    const side = norm(cross(ax, [ca, sa, 0.3]));
    const tipPts = pist ? 100 : (cfg.tipPts || 170);
    for (let k = 0; k < tipPts; k++) {
      const s = rnd(-1, 1), th = rnd(0, TAU), rr = (pist ? 0.024 : (cfg.antherR || 0.02)) * L * Math.sqrt(1 - s * s);
      const along = pist ? ax : side;
      const o2 = cross(along, pist ? side : ax);
      const hl = (pist ? 0.022 : (cfg.antherL || 0.072)) * L;
      const other = pist ? side : ax;
      const lp = [
        tip[0] + along[0] * s * hl + (o2[0] * Math.cos(th) + other[0] * Math.sin(th)) * rr,
        tip[1] + along[1] * s * hl + (o2[1] * Math.cos(th) + other[1] * Math.sin(th)) * rr,
        tip[2] + along[2] * s * hl + (o2[2] * Math.cos(th) + other[2] * Math.sin(th)) * rr,
      ];
      const c = pist ? [0.45, 0.54, 0.22] : mix3(cfg.antA || [0.64, 0.24, 0.06], cfg.antB || [0.96, 0.60, 0.20], rand());
      const wp = fr.pt(lp);
      put(outPts, wp[0], wp[1], wp[2], c[0], c[1], c[2], 0, 0, 0, rand(), 0);
    }
  }
}

export function addBud(fr, L, colBase, colTip, rng, outPts, outHair, outSamples) {
  const { rand, rnd } = rng;
  for (let i = 0; i < 2400; i++) {
    const s = rand(), th = rnd(0, TAU), rib = Math.cos(3 * th);
    const rad = 0.18 * L * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.72)), 0.8) * (1 + 0.1 * rib);
    const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), s * L]);
    const n = fr.dir(norm([Math.cos(th), Math.sin(th), 0.25 - s * 0.5]));
    let c = mix3(colBase, colTip, smooth(0.08, 0.62, s));
    if (rib < -0.75) c = mix3(c, [0.24, 0.38, 0.12], 0.55);
    const sh = (0.36 + 0.76 * lightAt(n[0], n[1], n[2])) * rnd(0.85, 1.14);
    put(outPts, p[0], p[1], p[2], Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
    if (outSamples && i % 20 === 0) outSamples.push(p);
    if (i % 34 === 0) {
      const d = fr.dir(norm([Math.cos(th) + rnd(-0.4, 0.4), Math.sin(th) + rnd(-0.4, 0.4), rnd(-0.3, 0.5)]));
      const len = L * rnd(0.02, 0.05);
      const seed = rand();
      put(outHair, p[0], p[1], p[2], colTip[0], colTip[1], colTip[2], d[0] * len, d[1] * len, d[2] * len, seed, 0);
      put(outHair, p[0], p[1], p[2], 1, 1, 0.94, d[0] * len, d[1] * len, d[2] * len, seed, 1);
    }
  }
}

export function addLeaf(fr, az, L, rng, outPts, outHair, outSamples) {
  const { rnd } = rng;
  addPetal(fr, {
    L, W: L * 0.135, az, phi0: rnd(0.74, 1.05), a1: rnd(0.24, 0.55), a2: rnd(0.05, 0.38),
    tw: rnd(-0.45, 0.45), bend: rnd(-0.1, 0.1), k: 0.44, ruf: 0.05, fr: 9, ph: rnd(0, TAU),
  }, {
    sampleStep: 24, hairBase: [0.46, 0.64, 0.34], hairTip: [0.74, 0.86, 0.58], hairScale: 0.55,
    color: (u, v, av, _f, r) => {
      const c = mix3([0.10, 0.26, 0.09], [0.32, 0.52, 0.20], 0.25 + 0.5 * r() * u);
      return av < 0.06 ? mix3(c, [0.40, 0.62, 0.28], 0.58) : c;
    },
  }, 1600, 55, rng, outPts, outHair, outSamples);
}

export function addEucalyptus(p0, ctrl, p2, rng, outPts, outHair, outSamples) {
  const { rand, rnd } = rng;
  for (let i = 0; i < 420; i++) {
    const t = rand(), m = 1 - t, th = rnd(0, TAU), r = 0.011;
    const cx = m * m * p0[0] + 2 * m * t * ctrl[0] + t * t * p2[0];
    const cy = m * m * p0[1] + 2 * m * t * ctrl[1] + t * t * p2[1];
    const cz = m * m * p0[2] + 2 * m * t * ctrl[2] + t * t * p2[2];
    const sh = rnd(0.8, 1.15);
    put(outPts, cx + Math.cos(th) * r, cy, cz + Math.sin(th) * r, 0.22 * sh, 0.38 * sh, 0.32 * sh, 0, 0, 0, rand(), 0);
  }
  for (let k = 1; k <= 7; k++) {
    const t = 0.20 + 0.76 * (k / 7), m = 1 - t;
    const pos = [0, 1, 2].map(q => m * m * p0[q] + 2 * m * t * ctrl[q] + t * t * p2[q]);
    const tan = norm([0, 1, 2].map(q => 2 * m * (ctrl[q] - p0[q]) + 2 * t * (p2[q] - ctrl[q])));
    const side = norm(cross(tan, [0, 1, 0]));
    const lSize = 0.15 * (1.15 - 0.55 * t);
    for (const sgn of [-1, 1]) {
      const dir = norm([side[0] * sgn + tan[0] * 0.4, 0.35, side[2] * sgn + tan[2] * 0.4]);
      const fr = {
        ...(() => {
          const Z = dir;
          let X = cross([0, 1, 0], Z);
          if (Math.hypot(X[0], X[1], X[2]) < 1e-3) X = [1, 0, 0];
          X = norm(X);
          return { X, Y: cross(Z, X), Z, center: pos };
        })(),
      };
      addPetal(fr, {
        L: lSize, W: lSize * 0.52, az: 0, p1: 0.52, p2: 0.44, keel: 0.02,
        phi0: 0.9, a1: 0.2, a2: 0, tw: sgn * 0.25, bend: 0, k: -0.15, ruf: 0.04, fr: 8, ph: 0,
      }, {
        sampleStep: 28, hairBase: [0.5, 0.72, 0.65], hairTip: [0.78, 0.92, 0.85], hairScale: 0.4,
        color: (u, _v, av) => mix3([0.18, 0.38, 0.34], [0.54, 0.74, 0.66], 0.3 + 0.5 * u + 0.2 * av),
      }, 200, 12, rng, outPts, outHair, outSamples);
    }
  }
}

export function addBabysBreath(fr, L, rng, outPts, outHair, outSamples) {
  const { rand, rnd } = rng;
  const tips = [
    [0, 0, L], [0.28 * L, 0.18 * L, 0.84 * L], [-0.26 * L, 0.20 * L, 0.78 * L],
    [0.14 * L, -0.26 * L, 0.72 * L], [-0.18 * L, -0.20 * L, 0.62 * L],
  ];
  tips.forEach(tip => {
    const ctrl = [tip[0] * 0.4, tip[1] * 0.4, tip[2] * 0.55];
    for (let i = 0; i < 200; i++) {
      const t = rand(), m = 1 - t, th = rnd(0, TAU), r = 0.006 * L;
      const lp = [
        2 * m * t * ctrl[0] + t * t * tip[0] + r * Math.cos(th),
        2 * m * t * ctrl[1] + t * t * tip[1] + r * Math.sin(th),
        2 * m * t * ctrl[2] + t * t * tip[2],
      ];
      const wp = fr.pt(lp), sh = rnd(0.8, 1.15);
      put(outPts, wp[0], wp[1], wp[2], 0.26 * sh, 0.46 * sh, 0.22 * sh, 0, 0, 0, rand(), 0);
    }
    const worldTip = fr.pt(tip);
    const dir = fr.dir(norm([tip[0] * 0.5, tip[1] * 0.5, L]));
    const Z = norm(dir);
    let X = cross([0, 1, 0], Z);
    if (Math.hypot(X[0], X[1], X[2]) < 1e-3) X = [1, 0, 0];
    X = norm(X);
    const Y = cross(Z, X);
    const fl = L * rnd(0.11, 0.15);
    for (let p = 0; p < 5; p++) {
      const az = p * TAU / 5 + rnd(-0.15, 0.15);
      const ca = Math.cos(az), sa = Math.sin(az);
      for (let k = 0; k < 58; k++) {
        const u = Math.pow(rand(), 0.8), v = rnd(-1, 1);
        const w = fl * 0.42 * Math.sin(Math.PI * u);
        const rr = 0.15 * fl + u * fl * 0.85, tt = v * w;
        const lx = ca * rr - sa * tt, ly = sa * rr + ca * tt, lz = u * 0.25 * fl - 0.1 * fl * v * v;
        const wx = worldTip[0] + X[0] * lx + Y[0] * ly + Z[0] * lz;
        const wy = worldTip[1] + X[1] * lx + Y[1] * ly + Z[1] * lz;
        const wz = worldTip[2] + X[2] * lx + Y[2] * ly + Z[2] * lz;
        const c = mix3([0.96, 0.92, 0.75], [1.0, 0.98, 1.0], smooth(0.15, 0.5, u));
        const sh = rnd(0.85, 1.18);
        put(outPts, wx, wy, wz, Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
        if (outSamples && k % 14 === 0) outSamples.push([wx, wy, wz]);
      }
      const ex = worldTip[0] + (X[0] * ca + Y[0] * sa) * fl + Z[0] * 0.22 * fl;
      const ey = worldTip[1] + (X[1] * ca + Y[1] * sa) * fl + Z[1] * 0.22 * fl;
      const ez = worldTip[2] + (X[2] * ca + Y[2] * sa) * fl + Z[2] * 0.22 * fl;
      const d = norm([X[0] * ca + Y[0] * sa + Z[0] * 0.4, X[1] * ca + Y[1] * sa + Z[1] * 0.4, X[2] * ca + Y[2] * sa + Z[2] * 0.4]);
      const hLen = fl * 0.35, seed = rand();
      put(outHair, ex, ey, ez, 0.95, 0.95, 1.0, d[0] * hLen, d[1] * hLen, d[2] * hLen, seed, 0);
      put(outHair, ex, ey, ez, 1, 1, 1, d[0] * hLen, d[1] * hLen, d[2] * hLen, seed, 1);
    }
  });
}

export function addStem3(p0, p1, p2, rad, nPts, rng, outPts, outSamples) {
  const { rand, rnd } = rng;
  const d01 = dist3(p0, p1), d12 = dist3(p1, p2);
  const t1 = clamp(d01 / (d01 + d12), 0.45, 0.82);
  for (let i = 0; i < nPts; i++) {
    const t = rand(), th = rnd(0, TAU);
    const L0 = ((t - t1) * (t - 1)) / ((-t1) * (-1));
    const L1 = (t * (t - 1)) / (t1 * (t1 - 1));
    const L2 = (t * (t - t1)) / (1 - t1);
    const cx = L0 * p0[0] + L1 * p1[0] + L2 * p2[0];
    const cy = L0 * p0[1] + L1 * p1[1] + L2 * p2[1];
    const cz = L0 * p0[2] + L1 * p1[2] + L2 * p2[2];
    const nx = Math.cos(th), nz = Math.sin(th);
    const px = cx + nx * rad, pz = cz + nz * rad;
    const sh = (0.28 + 0.75 * lightAt(nx, 0, nz)) * rnd(0.82, 1.14);
    put(outPts, px, cy, pz, 0.20 * sh, 0.41 * sh, 0.15 * sh, 0, 0, 0, rand(), 0);
    if (outSamples && i % 55 === 0) outSamples.push([px, cy, pz]);
  }
}

export function addLavender(fr, L, rng, outPts, outHair, outSamples) {
  const { rand, rnd } = rng;
  const stemCols = [[0.24, 0.40, 0.22], [0.38, 0.56, 0.36]];
  const tipCols = [[0.44, 0.30, 0.72], [0.74, 0.62, 0.94]];
  for (let i = 0; i < 420; i++) {
    const t = rand(), th = rnd(0, TAU), r = 0.009 * L;
    const wp = fr.pt([r * Math.cos(th), r * Math.sin(th), t * L * 0.96]);
    const c = mix3(stemCols[0], stemCols[1], t);
    const sh = rnd(0.82, 1.15);
    put(outPts, wp[0], wp[1], wp[2], c[0] * sh, c[1] * sh, c[2] * sh, 0, 0, 0, rand(), 0);
  }
  const whorls = 9;
  for (let w = 0; w < whorls; w++) {
    const wt = 0.46 + 0.50 * (w / (whorls - 1));
    const zBase = wt * L;
    const fRad = 0.044 * L * (1.15 - 0.55 * (w / whorls));
    const nBuds = 7;
    for (let b = 0; b < nBuds; b++) {
      const az = (w * 0.7 + b * TAU / nBuds) + rnd(-0.18, 0.18);
      const bx = Math.cos(az) * fRad, by = Math.sin(az) * fRad;
      for (let p = 0; p < 22; p++) {
        const s = rand(), th = rnd(0, TAU), rr = 0.017 * L * Math.sin(Math.PI * s);
        const wp = fr.pt([bx + rr * Math.cos(th), by + rr * Math.sin(th), zBase + s * 0.055 * L]);
        const c = mix3(tipCols[0], tipCols[1], (w / whorls) * 0.5 + s * 0.5);
        const sh = rnd(0.84, 1.20);
        put(outPts, wp[0], wp[1], wp[2], Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
        if (outSamples && p === 0 && b % 2 === 0) outSamples.push(wp);
      }
      if (b % 2 === 0 && outHair) {
        const seed = rand();
        const wp = fr.pt([bx, by, zBase + 0.03 * L]);
        const d = fr.dir(norm([Math.cos(az), Math.sin(az), 0.7]));
        put(outHair, wp[0], wp[1], wp[2], tipCols[1][0], tipCols[1][1], tipCols[1][2], d[0] * 0.03 * L, d[1] * 0.03 * L, d[2] * 0.03 * L, seed, 0);
        put(outHair, wp[0], wp[1], wp[2], 0.96, 0.92, 1.0, d[0] * 0.03 * L, d[1] * 0.03 * L, d[2] * 0.03 * L, seed, 1);
      }
    }
  }
}

export function addFern(p0, ctrl, p2, rng, outPts, outHair, outSamples) {
  const { rand, rnd } = rng;
  for (let i = 0; i < 380; i++) {
    const t = rand(), m = 1 - t, th = rnd(0, TAU), r = 0.008;
    const cx = m * m * p0[0] + 2 * m * t * ctrl[0] + t * t * p2[0];
    const cy = m * m * p0[1] + 2 * m * t * ctrl[1] + t * t * p2[1];
    const cz = m * m * p0[2] + 2 * m * t * ctrl[2] + t * t * p2[2];
    const sh = rnd(0.80, 1.15);
    put(outPts, cx + Math.cos(th) * r, cy, cz + Math.sin(th) * r, 0.16 * sh, 0.34 * sh, 0.12 * sh, 0, 0, 0, rand(), 0);
  }
  const pinnae = 11;
  for (let k = 1; k <= pinnae; k++) {
    const t = 0.18 + 0.78 * (k / pinnae), m = 1 - t;
    const pos = [0, 1, 2].map(q => m * m * p0[q] + 2 * m * t * ctrl[q] + t * t * p2[q]);
    const tan = norm([0, 1, 2].map(q => 2 * m * (ctrl[q] - p0[q]) + 2 * t * (p2[q] - ctrl[q])));
    let side = cross(tan, [0, 1, 0]);
    if (Math.hypot(side[0], side[1], side[2]) < 1e-3) side = [1, 0, 0];
    side = norm(side);
    const pLen = 0.20 * Math.sin(Math.PI * Math.pow(k / (pinnae + 1), 0.72));
    for (const sgn of [-1, 1]) {
      const dir = norm([side[0] * sgn * 0.92 + tan[0] * 0.38, side[1] * sgn + tan[1] * 0.35 + 0.12, side[2] * sgn * 0.92 + tan[2] * 0.38]);
      const X = norm(tan), Z = dir, Y = cross(Z, X);
      const fr = { X, Y, Z, center: pos, pt: l => [pos[0] + X[0] * l[0] + Y[0] * l[1] + Z[0] * l[2], pos[1] + X[1] * l[0] + Y[1] * l[1] + Z[1] * l[2], pos[2] + X[2] * l[0] + Y[2] * l[1] + Z[2] * l[2]] };
      addPetal(fr, {
        L: pLen, W: pLen * 0.24, az: 0, p1: 0.45, p2: 0.50, keel: 0.02,
        phi0: 1.25, a1: 0.18, a2: 0.08, tw: 0, bend: 0, k: 0.12, ruf: 0.02, fr: 6, ph: k,
      }, {
        sampleStep: 26, hairBase: [0.34, 0.56, 0.22], hairTip: [0.58, 0.76, 0.38], hairScale: 0.35,
        color: u => mix3([0.15, 0.36, 0.14], [0.42, 0.64, 0.28], u * 0.8),
      }, 110, 6, rng, outPts, outHair, outSamples);
    }
  }
}

export function buildConnections(samples, maxLines, rng) {
  const out = [];
  if (samples.length < 2) return out;
  const { rand, rnd } = rng;
  const bh = 0.024, minD = 0.30, maxD = 1.40;
  const bins = new Map();
  for (let i = 0; i < samples.length; i++) {
    const k = Math.floor(samples[i][1] / bh);
    let arr = bins.get(k);
    if (!arr) { arr = []; bins.set(k, arr); }
    arr.push(i);
  }
  let made = 0, guard = 0;
  while (made < maxLines && guard++ < maxLines * 35) {
    const a = samples[rand() * samples.length | 0];
    const row = bins.get(Math.floor(a[1] / bh) + (rand() * 3 | 0) - 1);
    if (!row) continue;
    const b = samples[row[rand() * row.length | 0]];
    const d = Math.hypot(a[0] - b[0], a[2] - b[2]);
    if (d < minD || d > maxD) continue;
    const pull = rnd(0.70, 0.88), g = rnd(0.30, 0.86);
    const cr = g, cg = g * 0.94, cb = g * 0.95;
    put(out, a[0] * pull, a[1], a[2] * pull, cr, cg, cb, 0, 0, 0, rand(), 0);
    put(out, b[0] * pull, b[1], b[2] * pull, cr, cg, cb, 0, 0, 0, rand(), 0);
    made++;
  }
  return out;
}
