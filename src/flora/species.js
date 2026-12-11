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

