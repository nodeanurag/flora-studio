import { createRng, hashString, norm, frame, hexToRgb, mix3, TAU } from '../core/math.js';
import { LAYOUTS } from '../core/spec.js';
import { addStem3, addBud, addLeaf, addEucalyptus, addBabysBreath, addLavender, addFern, buildConnections } from './surface.js';
import { buildSpeciesSlot } from './species.js';
import { buildRibbon, buildCover } from './wraps.js';

export class BouquetDataStore {
  constructor() {
    this.layoutId = null;
    this.slots = []; // { key, pts: Float32Array, hair: Float32Array, samples: [] }
    this.stems = null;
    this.fillers = null;
    this.ribbon = null;
    this.wrap = null;
    this.conn = null;
    this._keys = { stems: '', fillers: '', ribbon: '', wrap: '', conn: '' };
  }

  sync(spec, lodScale = 1) {
    const layout = LAYOUTS[spec.layout] || LAYOUTS.dome;
    const layoutChanged = this.layoutId !== layout.id;
    const dirty = { slots: [], stems: false, fillers: false, ribbon: false, wrap: false, conn: false };

    if (layoutChanged) {
      this.layoutId = layout.id;
      this.slots = [];
      this._keys = { stems: '', fillers: '', ribbon: '', wrap: '', conn: '' };
    }

    // 1. Flower Slots (rebuild only modified slots)
    let anyFlowerChanged = false;
    spec.slots.forEach((slot, idx) => {
      const lSlot = layout.slots[idx];
      const key = `${layout.id}|${idx}|${slot.species}|${slot.primary}|${slot.rim}|${slot.accent}|${slot.scale}|${lodScale}`;
      if (!this.slots[idx] || this.slots[idx].key !== key) {
        const pts = [], hair = [], samples = [];
        const rng = createRng(hashString(`slot:${layout.id}:${idx}:${slot.species}`));
        buildSpeciesSlot(slot, lSlot, rng, pts, hair, samples, lodScale);
        this.slots[idx] = {
          key,
          pts: new Float32Array(pts),
          hair: new Float32Array(hair),
          samples,
        };
        dirty.slots.push(idx);
        anyFlowerChanged = true;
      }
    });
    if (this.slots.length > spec.slots.length) {
      this.slots.length = spec.slots.length;
      anyFlowerChanged = true;
    }

    // 2. Stems
    const stemsKey = `${layout.id}|${spec.fillers.buds}`;
    if (this._keys.stems !== stemsKey) {
      const pts = [], samples = [];
      const rng = createRng(hashString(`stems:${stemsKey}`));
      const waist = layout.waist;
      layout.slots.forEach(s => {
        const ax = norm(s.axis);
        const top = [s.pos[0] - ax[0] * 0.14, s.pos[1] - ax[1] * 0.14, s.pos[2] - ax[2] * 0.14];
        const tie = [waist[0] + rng.rnd(-0.04, 0.04), waist[1], waist[2] + rng.rnd(-0.04, 0.04)];
        const bot = [s.pos[0] * -0.22, -1.78, s.pos[2] * -0.18];
        addStem3(top, tie, bot, 0.021, 750, rng, pts, samples);
      });
      if (spec.fillers.buds && layout.buds) {
        layout.buds.forEach(bd => {
          const tie = [waist[0] + rng.rnd(-0.03, 0.03), waist[1], waist[2] + rng.rnd(-0.03, 0.03)];
          addStem3(bd.pos, tie, bd.bot, 0.017, 600, rng, pts, samples);
        });
      }
      this.stems = { pts: new Float32Array(pts), samples };
      this._keys.stems = stemsKey;
      dirty.stems = true;
    }

    // 3. Fillers (buds, baby's breath, leaves, eucalyptus)
    const primaryHex = spec.slots[0]?.primary || '#d61448';
    const rimHex = spec.slots[0]?.rim || '#ffe2eb';
    const fillersKey = `${layout.id}|${JSON.stringify(spec.fillers)}|${primaryHex}|${rimHex}`;
    if (this._keys.fillers !== fillersKey) {
      const pts = [], hair = [], samples = [];
      const rng = createRng(hashString(`fillers:${fillersKey}`));
      const budBase = [0.28, 0.46, 0.14];
      const budTipA = hexToRgb(primaryHex);
      const budTipB = mix3(hexToRgb(rimHex), budTipA, 0.35);

      if (spec.fillers.buds && layout.buds) {
        layout.buds.forEach((bd, bi) => {
          const fr = frame(bd.pos, bd.axis);
          addBud(fr, bd.L, budBase, bi % 2 === 0 ? budTipA : budTipB, rng, pts, hair, samples);
        });
      }
      if (spec.fillers.babys && layout.babys) {
        layout.babys.forEach(bb => {
          const fr = frame(bb.pos, bb.axis);
          addBabysBreath(fr, bb.L, rng, pts, hair, samples);
        });
      }
      if (spec.fillers.leaves && layout.leaves > 0) {
        for (let i = 0; i < layout.leaves; i++) {
          const a = i * TAU / layout.leaves + 0.18;
          const ca = Math.cos(a), sa = Math.sin(a);
          const fr = frame([ca * 0.42 * layout.coverScale, -0.15, sa * 0.42 * layout.coverScale], [ca * 0.80, 0.50, sa * 0.80]);
          addLeaf(fr, a, 0.52 * Math.max(0.85, layout.coverScale), rng, pts, hair, samples);
        }
      }
      if (spec.fillers.eucalyptus && layout.eucalyptus) {
        layout.eucalyptus.forEach(eu => {
          addEucalyptus(eu.p0, eu.ctrl, eu.p2, rng, pts, hair, samples);
        });
      }
      if (spec.fillers.lavender && layout.lavender) {
        layout.lavender.forEach(lv => {
          addLavender(frame(lv.pos, lv.axis), lv.L, rng, pts, hair, samples);
        });
      }
      if (spec.fillers.fern && layout.fern) {
        layout.fern.forEach(fn => {
          addFern(fn.p0, fn.ctrl, fn.p2, rng, pts, hair, samples);
        });
      }
      this.fillers = { pts: new Float32Array(pts), hair: new Float32Array(hair), samples };
      this._keys.fillers = fillersKey;
      dirty.fillers = true;
    }

    // 4. Ribbon
    const ribbonKey = `${layout.id}|${spec.ribbon}|${spec.ribbonTint}`;
    if (this._keys.ribbon !== ribbonKey) {
      const pts = [], hair = [];
      const rng = createRng(hashString(`ribbon:${ribbonKey}`));
      buildRibbon(layout.waist, spec.ribbon, spec.ribbonTint, layout.coverScale, rng, pts, hair);
      this.ribbon = { pts: new Float32Array(pts), hair: new Float32Array(hair) };
      this._keys.ribbon = ribbonKey;
      dirty.ribbon = true;
    }

    // 5. Wrap / Cover
    const wrapKey = `${layout.id}|${spec.cover}|${spec.wrapTint}|${spec.wrapInner}`;
    if (this._keys.wrap !== wrapKey || anyFlowerChanged || dirty.fillers) {
      const pts = [], hair = [];
      const rng = createRng(hashString(`wrap:${wrapKey}`));
      const flowerPtsList = this.slots.map(s => s.pts);
      if (this.fillers?.pts.length) flowerPtsList.push(this.fillers.pts);
      buildCover(layout.waist, spec.cover, spec.wrapTint, spec.wrapInner, layout.coverScale, flowerPtsList, rng, pts, hair);
      this.wrap = { pts: new Float32Array(pts), hair: new Float32Array(hair) };
      this._keys.wrap = wrapKey;
      dirty.wrap = true;
    }

    // 6. Constellation Echo Lines (CONN)
    if (anyFlowerChanged || dirty.stems || dirty.fillers || !this.conn) {
      const allSamples = [];
      for (const s of this.slots) for (let i = 0; i < s.samples.length; i++) allSamples.push(s.samples[i]);
      if (this.stems) for (let i = 0; i < this.stems.samples.length; i++) allSamples.push(this.stems.samples[i]);
      if (this.fillers) for (let i = 0; i < this.fillers.samples.length; i++) allSamples.push(this.fillers.samples[i]);
      const rng = createRng(hashString(`conn:${layout.id}`));
      const maxConn = Math.min(4200, Math.max(800, layout.slots.length * 320));
      this.conn = new Float32Array(buildConnections(allSamples, maxConn, rng));
      dirty.conn = true;
    }

    return dirty;
  }
}
