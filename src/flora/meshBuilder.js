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

