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

    return dirty;
  }
}
