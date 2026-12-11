import { createRng } from '../core/math.js';

const RAMP = ' .,:;+*?%S#@';

export class SkyAsciiRenderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.lastLines = [];

    const rng = createRng(90210);
    this.stars = [];
    const starGlyphs = ['.', '·', '·', '+', '*', '✦', '✧'];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        u: rng.rand(),
        v: rng.rand() * 0.88,
        glyph: starGlyphs[Math.floor(rng.rand() * starGlyphs.length)],
        phase: rng.rnd(0, Math.PI * 2),
        speed: rng.rnd(0.9, 2.8),
        tint: rng.rand() < 0.35 ? '#ffdce8' : '#b9d8ff',
      });
    }

    this.drifters = [];
    const driftGlyphs = ['✿', '❀', '~', '·', '*'];
    for (let i = 0; i < 22; i++) {
      this.drifters.push({
        u0: rng.rand(),
        v0: rng.rand(),
        vx: rng.rnd(0.012, 0.032),
        vy: rng.rnd(0.008, 0.022),
        sway: rng.rnd(0.5, 2.0),
        glyph: driftGlyphs[Math.floor(rng.rand() * driftGlyphs.length)],
        col: i % 2 === 0 ? 'rgba(255, 200, 224, 0.68)' : 'rgba(190, 226, 255, 0.62)',
      });
    }
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth || window.innerWidth;
    const h = this.cv.clientHeight || window.innerHeight;
    this.cv.width = Math.max(1, Math.round(w * dpr));
    this.cv.height = Math.max(1, Math.round(h * dpr));
    this.dpr = dpr;
    this.cssW = w;
    this.cssH = h;
  }

}
