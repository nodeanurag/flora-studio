import { TAU, GA, smooth, mix3, norm, frame, hexToRgb, shiftColor } from '../core/math.js';
import { SPECIES } from '../core/spec.js';
import { petalSurface, addPetal, addStamens, put } from './surface.js';

function emitLily(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const mid = mix3(P.primary, P.rim, 0.45);
  const deep = shiftColor(P.primary, 0.56);
  const backCol = mix3(P.primary, [0.76, 0.78, 0.68], 0.35);
  const backRib = [0.68, 0.74, 0.42];
  const style = {
    spots: { n: 65, col: deep, amt: 0.80 },
    hairBase: mix3(P.primary, P.rim, 0.65),
    hairTip: mix3(P.rim, [1, 1, 1], 0.5),
    color: (u, _v, av, front) => {
      if (!front) {
        const c = mix3(backCol, backRib, (1 - smooth(0, 0.35, av)) * 0.72);
        return mix3(c, P.rim, smooth(0.80, 1, av) * 0.7);
      }
      let c = mix3(P.primary, mid, smooth(0.28, 0.84, av));
      if (av < 0.13 && u > 0.22) c = mix3(c, deep, 0.35 * (1 - av / 0.13));
      c = mix3(c, P.rim, Math.max(smooth(0.78, 1, av), smooth(0.85, 1, u) * 0.65));
      const nect = (1 - smooth(0.11, 0.48, u)) * (1 - smooth(0.08, 0.29 + 0.19 * (1 - u), av));
      return mix3(c, P.accent, nect);
    },
  };
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 3; i++) {
      const az = base + i * TAU / 3 + (k ? TAU / 6 : 0) + rnd(-0.1, 0.1);
      em.petal({
        L: L * rnd(0.92, 1.05),
        W: L * (k ? rnd(0.20, 0.23) : rnd(0.15, 0.18)),
        az, phi0: rnd(0.72, 0.90), a1: rnd(0.90, 1.22), a2: rnd(1.2, 2.2),
        tw: rnd(-0.7, 0.7), bend: rnd(-0.14, 0.14), k: rnd(0.24, 0.38),
        ruf: rnd(0.16, 0.28), fr: rnd(16, 24), ph: rnd(0, TAU),
      }, style, k ? 3400 : 2800, 220);
    }
  }
  em.stamens(L, 6, true, { filPts: 200, tipPts: 150 });
}

function emitPeony(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const mid = mix3(P.primary, P.rim, 0.52);
  const backCol = shiftColor(P.primary, 0.72);
  const rings = [
    { n: 4, r0: 0.05, l: 0.72, w: 0.44, phi0: 0.16, a1: 0.24, a2: -0.06, k: -0.52, ruf: 0.20, pts: 1200 },
    { n: 5, r0: 0.10, l: 0.85, w: 0.48, phi0: 0.36, a1: 0.34, a2: 0.14, k: -0.38, ruf: 0.22, pts: 1350 },
    { n: 7, r0: 0.15, l: 1.00, w: 0.50, phi0: 0.64, a1: 0.50, a2: 0.45, k: -0.20, ruf: 0.23, pts: 1550 },
  ];
  rings.forEach((rg, ri) => {
    const style = {
      hairBase: mix3(P.primary, P.rim, 0.65),
      hairTip: P.rim,
      hairScale: 0.65,
      color: (u, _v, av, front) => {
        let c = mix3(P.primary, mid, smooth(0.12, 0.76, u));
        if (ri === 0) c = mix3(c, P.accent, (1 - smooth(0, 0.45, u)) * 0.50);
        c = mix3(c, P.rim, Math.max(smooth(0.76, 1, u) * 0.78, smooth(0.74, 1, av) * 0.52));
        if (!front) c = mix3(c, backCol, 0.38);
        return c;
      },
    };
    for (let i = 0; i < rg.n; i++) {
      const az = base + ri * 0.6 + i * TAU / rg.n + rnd(-0.14, 0.14);
      em.petal({
        L: L * rg.l * rnd(0.94, 1.05), W: L * rg.w * rnd(0.93, 1.07), az,
        r0: rg.r0, p1: 0.56, p2: 0.46, keel: 0.02,
        phi0: rg.phi0 + rnd(-0.04, 0.04), a1: rg.a1, a2: rg.a2,
        tw: rnd(-0.24, 0.24), bend: rnd(-0.06, 0.06), k: rg.k, ruf: rg.ruf, fr: rnd(16, 22), ph: rnd(0, TAU),
      }, style, rg.pts, 80, em.coarse ? 5 : 12, em.coarse ? 3 : 7);
    }
  });
  em.stamens(L * 0.65, em.mesh ? 8 : 10, false, {
    spread: [0.10, 0.22], lenScale: 0.72, filPts: 60, tipPts: 75,
    filA: [0.98, 0.72, 0.25], filB: [1.0, 0.92, 0.45],
    antA: [0.96, 0.76, 0.16], antB: [1.0, 0.94, 0.40], antherL: 0.04, antherR: 0.018,
  });
}

function emitRose(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const deepCore = shiftColor(P.primary, 0.48);
  const mid = mix3(P.primary, P.rim, 0.35);
  const backCol = shiftColor(P.primary, 0.68);
  const rings = [
    { n: 4, r0: 0.03, l: 0.72, w: 0.48, phi0: 0.12, a1: 0.24, a2: -0.08, k: -0.56, pts: 740 },
    { n: 5, r0: 0.08, l: 0.86, w: 0.52, phi0: 0.32, a1: 0.34, a2: 0.14, k: -0.40, pts: 840 },
    { n: 6, r0: 0.14, l: 1.00, w: 0.54, phi0: 0.64, a1: 0.50, a2: 0.56, k: -0.18, pts: 920 },
  ];
  rings.forEach((rg, ri) => {
    const style = {
      hairBase: mix3(P.primary, P.rim, 0.4),
      hairTip: P.rim,
      hairScale: 0.6,
      color: (u, _v, av, front) => {
        let c = mix3(deepCore, mid, smooth(0.15, 0.85, u) * (0.45 + 0.25 * ri));
        c = mix3(c, P.rim, Math.max(smooth(0.80, 1, u) * 0.75, smooth(0.84, 1, av) * 0.6));
        if (!front) c = mix3(c, backCol, 0.4);
        return c;
      },
    };
    for (let i = 0; i < rg.n; i++) {
      const az = base + ri * 0.7 + i * TAU / rg.n + rnd(-0.1, 0.1);
      em.petal({
        L: L * rg.l * rnd(0.94, 1.06), W: L * rg.w, az,
        r0: rg.r0, p1: 0.52, p2: 0.42, keel: 0.015,
        phi0: rg.phi0, a1: rg.a1, a2: rg.a2,
        tw: 0.38 + rnd(-0.12, 0.12), bend: 0.06, k: rg.k,
        ruf: 0.14 + 0.04 * ri, fr: 14, ph: rnd(0, TAU),
      }, style, rg.pts, 70, em.coarse ? 5 : 12, em.coarse ? 3 : 7);
    }
  });
}

function emitIris(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const stdBase = mix3(P.primary, P.rim, 0.42);
  const fallMid = mix3(P.primary, P.rim, 0.32);
  const deepSpot = shiftColor(P.primary, 0.45);
  const stdStyle = {
    hairBase: mix3(stdBase, P.rim, 0.5), hairTip: P.rim, hairScale: 0.75,
    color: (u, _v, av) => {
      const c = mix3(stdBase, P.rim, smooth(0.15, 0.85, u) * 0.75);
      return mix3(c, P.rim, smooth(0.75, 1, av) * 0.5);
    },
  };
  const fallStyle = {
    spots: { n: 48, col: deepSpot, amt: 0.85 },
    hairBase: mix3(P.primary, P.rim, 0.45), hairTip: P.rim, hairScale: 0.9,
    color: (u, _v, av, front) => {
      let c = mix3(P.primary, fallMid, smooth(0.25, 0.9, av));
      c = mix3(c, P.rim, smooth(0.84, 1, av) * 0.55);
      if (front) {
        const beard = (1 - smooth(0.12, 0.52, u)) * (1 - smooth(0.06, 0.28, av));
        c = mix3(c, P.accent, beard);
      }
      return c;
    },
  };
  for (let i = 0; i < 3; i++) {
    em.petal({
      L: L * 0.82, W: L * 0.28, az: base + i * TAU / 3 + TAU / 6, p1: 0.65, p2: 0.52, keel: 0.04,
      phi0: 0.16, a1: 0.26, a2: -0.22, tw: rnd(-0.3, 0.3), bend: 0, k: -0.34, ruf: 0.28, fr: 20, ph: rnd(0, TAU),
    }, stdStyle, 2200, 140);

    const fallOpts = {
      L: L * 0.94, W: L * 0.31, az: base + i * TAU / 3, p1: 0.64, p2: 0.55, keel: 0.07,
      phi0: 0.84, a1: 1.15, a2: 1.55, tw: rnd(-0.2, 0.2), bend: 0, k: 0.26, ruf: 0.34, fr: 22, ph: rnd(0, TAU),
    };
    em.petal(fallOpts, fallStyle, 2800, 190);
    em.center('irisBeard', fallOpts);
  }
}

function emitDahlia(fr, L, P, rng, em) {
  const { rnd } = rng;
  const count = em.mesh ? (em.coarse ? 24 : 34) : 36;
  const style = {
    hairBase: mix3(P.primary, P.rim, 0.5), hairTip: P.rim, hairScale: 0.55,
    color: (u, _v, av) => {
      const c = mix3(P.accent, P.primary, smooth(0.1, 0.65, u));
      return mix3(c, P.rim, Math.max(smooth(0.65, 1, u), smooth(0.75, 1, av) * 0.5));
    },
  };
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    em.petal({
      L: L * (0.42 + 0.58 * t), W: L * (0.14 + 0.10 * t), az: i * GA,
      r0: 0.03 + 0.16 * Math.sqrt(t), p1: 0.72, p2: 0.68, keel: 0.04,
      phi0: 0.22 + 0.95 * t, a1: 0.28 + 0.50 * t, a2: 0.10 + 0.45 * t,
      tw: rnd(-0.15, 0.15), bend: 0, k: -0.48 + 0.36 * t, ruf: 0.06, fr: 14, ph: rnd(0, TAU),
    }, style, 540, 16, em.coarse ? 4 : 8, em.coarse ? 2 : 4);
  }
  em.center('dahlia');
}

function emitAnemone(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const mid = mix3(P.primary, P.rim, 0.65);
  const backCol = shiftColor(P.primary, 0.80);
  const style = {
    hairBase: mix3(P.primary, P.rim, 0.7), hairTip: P.rim, hairScale: 0.7,
    color: (u, _v, _av, front) => {
      let c = mix3(P.primary, mid, smooth(0.08, 0.48, u));
      c = mix3(c, P.rim, smooth(0.82, 1, u) * 0.65);
      if (!front) c = mix3(c, backCol, 0.25);
      return c;
    },
  };
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 5; i++) {
      em.petal({
        L: L * (k ? 0.92 : 1.0), W: L * 0.44, az: base + i * TAU / 5 + (k ? TAU / 10 : 0) + rnd(-0.08, 0.08),
        r0: k ? 0.06 : 0.08, p1: 0.54, p2: 0.44, keel: 0.02,
        phi0: k ? 0.68 : 0.88, a1: 0.44, a2: 0.16,
        tw: rnd(-0.14, 0.14), bend: 0, k: -0.22, ruf: 0.15, fr: 14, ph: rnd(0, TAU),
      }, style, 1850, 90, em.coarse ? 5 : 13, em.coarse ? 3 : 7);
    }
  }
  em.center('anemone');
  em.stamens(L * 0.68, em.mesh ? 12 : 18, false, {
    spread: [0.34, 0.50], lenScale: 0.68, filPts: 50, tipPts: 70,
    filA: P.accent, filB: [0.98, 0.84, 0.28],
    antA: [0.96, 0.72, 0.12], antB: [1.0, 0.96, 0.48], antherL: 0.038, antherR: 0.020,
  });
}

function emitOrchid(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const mid = mix3(P.primary, P.rim, 0.55);
  const backCol = shiftColor(P.primary, 0.76);
  const petalStyle = {
    hairBase: mix3(P.primary, P.rim, 0.65),
    hairTip: P.rim,
    hairScale: 0.62,
    color: (u, _v, av, front) => {
      let c = mix3(P.primary, mid, smooth(0.10, 0.75, u));
      c = mix3(c, P.accent, (1 - smooth(0, 0.24, u)) * 0.36);
      c = mix3(c, P.rim, Math.max(smooth(0.74, 1, u) * 0.75, smooth(0.76, 1, av) * 0.55));
      if (!front) c = mix3(c, backCol, 0.34);
      return c;
    },
  };
  em.petal({
    L: L * 0.88, W: L * 0.27, az: base + Math.PI * 0.5, r0: 0.06, p1: 0.58, p2: 0.56, keel: 0.03,
    phi0: 0.44, a1: 0.36, a2: 0.14, tw: 0, bend: 0, k: -0.22, ruf: 0.08, fr: 14, ph: rnd(0, TAU),
  }, petalStyle, 2200, 110);
  for (const sgn of [-1, 1]) {
    em.petal({
      L: L * 0.94, W: L * 0.47, az: base + (sgn > 0 ? 0.12 : Math.PI - 0.12), r0: 0.07,
      p1: 0.50, p2: 0.44, keel: 0.02, phi0: 0.72, a1: 0.46, a2: 0.16,
      tw: sgn * 0.16, bend: 0, k: -0.18, ruf: 0.14, fr: 16, ph: rnd(0, TAU),
    }, petalStyle, 2600, 130);
    em.petal({
      L: L * 0.84, W: L * 0.24, az: base - Math.PI * 0.5 + sgn * 0.72, r0: 0.06,
      p1: 0.64, p2: 0.58, keel: 0.03, phi0: 0.76, a1: 0.50, a2: 0.22,
      tw: -sgn * 0.14, bend: 0, k: -0.14, ruf: 0.08, fr: 14, ph: rnd(0, TAU),
    }, petalStyle, 1900, 95);
  }
  const lipMid = mix3(P.accent, P.primary, 0.35);
  const lipStyle = {
    spots: { n: 28, col: P.rim, amt: 0.65 },
    hairBase: P.accent, hairTip: P.rim, hairScale: 0.72,
    color: (u, _v, av, front) => {
      let c = mix3(shiftColor(P.accent, 0.75), lipMid, smooth(0.18, 0.82, u));
      if (av < 0.22 && u < 0.55) c = mix3(c, [0.98, 0.82, 0.28], (1 - av / 0.22) * 0.65);
      c = mix3(c, P.rim, smooth(0.84, 1, av) * 0.65);
      if (!front) c = mix3(c, P.primary, 0.45);
      return c;
    },
  };
  em.petal({
    L: L * 0.58, W: L * 0.30, az: base - Math.PI * 0.5, r0: 0.03, z0: 0.04,
    p1: 0.48, p2: 0.50, keel: 0.08, phi0: 0.44, a1: 0.72, a2: 0.68,
    tw: 0, bend: 0, k: -0.44, ruf: 0.28, fr: 18, ph: rnd(0, TAU),
  }, lipStyle, 2100, 120);
  em.center('orchid', base - Math.PI * 0.5);
}

function emitTulip(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  const mid = mix3(P.primary, P.rim, 0.45);
  const flameBase = mix3(shiftColor(P.primary, 0.78), [0.80, 0.86, 0.45], 0.35);
  const backCol = mix3(P.primary, [0.76, 0.82, 0.62], 0.30);
  for (let k = 0; k < 2; k++) {
    const style = {
      hairBase: mix3(P.primary, P.rim, 0.65), hairTip: P.rim, hairScale: 0.45,
      color: (u, _v, av, front) => {
        let c = mix3(flameBase, P.primary, smooth(0.05, 0.28, u));
        c = mix3(c, mid, smooth(0.45, 0.90, u) * 0.55);
        c = mix3(c, P.rim, Math.max(smooth(0.84, 1, u) * 0.82, smooth(0.80, 1, av) * 0.60));
        if (!front) c = mix3(c, backCol, k ? 0.35 : 0.22);
        return c;
      },
    };
    for (let i = 0; i < 3; i++) {
      em.petal({
        L: L * (k ? 1.00 : 0.92) * rnd(0.96, 1.04),
        W: L * (k ? 0.38 : 0.35),
        az: base + i * TAU / 3 + (k ? TAU / 6 : 0) + rnd(-0.07, 0.07),
        r0: k ? 0.065 : 0.04, p1: 0.62, p2: 0.56, keel: 0.04,
        phi0: (k ? 0.30 : 0.20) + rnd(-0.03, 0.03),
        a1: k ? 0.28 : 0.22, a2: k ? -0.22 : -0.24,
        tw: rnd(-0.08, 0.08), bend: 0, k: k ? -0.50 : -0.55, ruf: 0.05, fr: 12, ph: rnd(0, TAU),
      }, style, k ? 2600 : 2300, 70);
    }
  }
  em.stamens(L * 0.58, 6, true, {
    spread: [0.06, 0.14], lenScale: 0.56, filPts: 65, tipPts: 80,
    filA: P.accent, filB: [0.22, 0.14, 0.10], antA: [0.18, 0.10, 0.08], antB: [0.95, 0.82, 0.25], antherL: 0.045, antherR: 0.018,
  });
}

function emitSunflower(fr, L, P, rng, em) {
  const { rnd } = rng;
  const base = rnd(0, TAU);
  em.center('sunflower');
  const rayStyle = {
    hairBase: P.primary, hairTip: P.rim, hairScale: 0.55,
    color: (u, _v, av, front) => {
      let c = mix3(mix3(P.accent, P.primary, 0.35), P.primary, smooth(0.05, 0.28, u));
      c = mix3(c, P.rim, Math.max(smooth(0.68, 1, u) * 0.78, smooth(0.72, 1, av) * 0.45));
      if (!front) c = mix3(c, shiftColor(P.primary, 0.74), 0.32);
      return c;
    },
  };
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 16; i++) {
      em.petal({
        L: L * (k ? 0.68 : 0.74) * rnd(0.94, 1.06), W: L * 0.135,
        az: base + i * TAU / 16 + (k ? TAU / 32 : 0) + rnd(-0.04, 0.04),
        r0: 0.30, p1: 0.72, p2: 0.68, keel: 0.04,
        phi0: (k ? 0.94 : 1.12) + rnd(-0.06, 0.06),
        a1: k ? 0.28 : 0.36, a2: 0.16,
        tw: rnd(-0.14, 0.14), bend: rnd(-0.04, 0.04),
        k: 0.12, ruf: 0.05, fr: 14, ph: rnd(0, TAU),
      }, rayStyle, 460, 18, em.coarse ? 5 : 9, em.coarse ? 2 : 4);
    }
  }
}

const SPECIES_EMITTERS = {
  lily: emitLily,
  peony: emitPeony,
  rose: emitRose,
  iris: emitIris,
  dahlia: emitDahlia,
  anemone: emitAnemone,
  orchid: emitOrchid,
  tulip: emitTulip,
  sunflower: emitSunflower,
};

/** Emits parametric species petals, stamens, and centers into a Point-Line or Mesh adapter. */
export function emitSpecies(speciesId, fr, L, P, rng, emitter) {
  (SPECIES_EMITTERS[speciesId] || emitLily)(fr, L, P, rng, emitter);
}

function pointCenterEmitter(fr, L, P, rng, outPts, outHair) {
  const { rand, rnd } = rng;
  return (kind, arg) => {
    if (kind === 'irisBeard') {
      const Sfall = petalSurface(arg);
      const beardTip = mix3(P.accent, [1, 1, 0.75], 0.45);
      for (let b = 0; b < 105; b++) {
        const u = 0.08 + 0.36 * rand(), v = rnd(-0.14, 0.14);
        const Ppt = Sfall.pos(u, v), ni = Sfall.inner(u);
        const d = norm([ni[0] + rnd(-0.3, 0.3), ni[1] + rnd(-0.3, 0.3), ni[2] + rnd(-0.2, 0.3)]);
        const W = fr.pt(Ppt), V = fr.dir(d).map(x => x * L * rnd(0.035, 0.075)), seed = rand();
        put(outHair, W[0], W[1], W[2], P.accent[0], P.accent[1], P.accent[2], V[0], V[1], V[2], seed, 0);
        put(outHair, W[0], W[1], W[2], beardTip[0], beardTip[1], beardTip[2], V[0], V[1], V[2], seed, 1);
      }
    } else if (kind === 'dahlia') {
      const coreCol = shiftColor(P.accent, 0.75);
      for (let i = 0; i < 1400; i++) {
        const r = L * 0.17 * Math.sqrt(rand()), th = rnd(0, TAU);
        const z = 0.07 * L * Math.cos(r / (L * 0.17) * 1.3);
        const p = fr.pt([r * Math.cos(th), r * Math.sin(th), z]);
        const c = mix3(coreCol, P.rim, rand() * 0.65);
        put(outPts, p[0], p[1], p[2], c[0], c[1], c[2], 0, 0, 0, rand(), 0);
      }
    } else if (kind === 'anemone') {
      const darkCenter = shiftColor(P.accent, 0.55);
      for (let i = 0; i < 1400; i++) {
        const r = L * 0.16 * Math.sqrt(rand()), th = rnd(0, TAU);
        const z = 0.11 * L * Math.sqrt(Math.max(0, 1 - (r / (L * 0.16)) ** 2));
        const c = mix3(darkCenter, P.accent, rand());
        const wp = fr.pt([r * Math.cos(th), r * Math.sin(th), z]);
        put(outPts, wp[0], wp[1], wp[2], c[0], c[1], c[2], 0, 0, 0, rand(), 0);
      }
    } else if (kind === 'orchid') {
      const cx = Math.cos(arg), cy = Math.sin(arg);
      for (let i = 0; i < 700; i++) {
        const s = rand(), th = rnd(0, TAU);
        const rr = 0.065 * L * Math.sin(Math.PI * Math.pow(s, 0.65));
        const wp = fr.pt([cx * s * 0.14 * L + rr * Math.cos(th), cy * s * 0.14 * L + rr * Math.sin(th), (0.04 + 0.09 * Math.sin(Math.PI * s)) * L]);
        const c = mix3(P.rim, [0.98, 0.88, 0.42], smooth(0.55, 1, s) * 0.75);
        put(outPts, wp[0], wp[1], wp[2], c[0], c[1], c[2], 0, 0, 0, rand(), 0);
      }
    } else if (kind === 'sunflower') {
      const darkDisc = shiftColor(P.accent, 0.45);
      const pollenRing = mix3(P.accent, P.primary, 0.72);
      const N = 2600, Rdisc = 0.34 * L;
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N, r = Rdisc * Math.sqrt(t), th = i * GA, u = Math.sqrt(t);
        const z = (0.095 * (1 - 0.85 * u * u) + 0.008 * Math.sin(u * 26)) * L;
        const wp = fr.pt([r * Math.cos(th), r * Math.sin(th), z]);
        let c = mix3(darkDisc, P.accent, smooth(0.15, 0.68, u));
        if (u > 0.68) c = mix3(c, pollenRing, smooth(0.68, 0.96, u));
        const sh = rnd(0.80, 1.20);
        put(outPts, wp[0], wp[1], wp[2], Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh), 0, 0, 0, rand(), 0);
      }
    }
  };
}

export function buildSpeciesSlot(slot, layoutSlot, rng, outPts, outHair, outSamples, lod = 1) {
  const sp = SPECIES[slot.species] || SPECIES.lily;
  const L = sp.baseScale * (slot.scale || 1);
  const fr = frame(layoutSlot.pos, layoutSlot.axis);
  const palette = {
    primary: hexToRgb(slot.primary),
    rim: hexToRgb(slot.rim),
    accent: hexToRgb(slot.accent),
  };
  const emit = (ptsTarget, hairTarget) => emitSpecies(sp.id, fr, L, palette, rng, {
    mesh: false,
    coarse: false,
    petal: (o, style, ptC, hairC) => addPetal(fr, o, style, ptC, hairC, rng, ptsTarget, hairTarget, outSamples),
    stamens: (stL, count, hasPistil, cfg) => addStamens(fr, stL, count, hasPistil, cfg, rng, ptsTarget),
    center: pointCenterEmitter(fr, L, palette, rng, ptsTarget, hairTarget),
  });

  if (lod >= 0.99) {
    emit(outPts, outHair);
    return;
  }
  const tmpPts = [], tmpHair = [];
  emit(tmpPts, tmpHair);
  let accP = 0;
  for (let i = 0; i < tmpPts.length; i += 11) {
    accP += lod;
    if (accP >= 1) {
      accP -= 1;
      for (let k = 0; k < 11; k++) outPts.push(tmpPts[i + k]);
    }
  }
  let accH = 0;
  for (let i = 0; i < tmpHair.length; i += 22) {
    accH += lod;
    if (accH >= 1) {
      accH -= 1;
      for (let k = 0; k < 22; k++) outHair.push(tmpHair[i + k]);
    }
  }
}
