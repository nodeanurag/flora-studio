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

  render(t, view, spec, threeRenderer) {
    const fx = spec.fx || {};
    const cols = Math.max(54, Math.min(160, Math.round(fx.asciiCols ?? 112)));
    const w = this.cssW || window.innerWidth;
    const h = this.cssH || window.innerHeight;
    const cellW = w / cols;
    const cellH = Math.max(8, cellW * 1.85);
    const rows = Math.max(22, Math.floor(h / cellH));

    const rgba = threeRenderer.readAsciiPixels(t, view, spec, cols, rows, w, h);
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Night sky vertical gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#030612');
    sky.addColorStop(0.55, '#070e21');
    sky.addColorStop(1, '#0c1630');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const fontPx = Math.max(8, Math.floor(cellH * 0.92));
    ctx.font = `500 ${fontPx}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
    ctx.textBaseline = 'top';

    // Grid buffer for text export
    const grid = new Array(rows);
    for (let r = 0; r < rows; r++) grid[r] = new Array(cols).fill(' ');

    const isOccupied = (c, r) => {
      if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
      const py = rows - 1 - r;
      return rgba[(py * cols + c) * 4 + 3] > 24;
    };

    // 1. Twinkling ASCII night sky stars
    for (const st of this.stars) {
      const c = Math.floor(st.u * cols);
      const r = Math.floor(st.v * rows);
      if (isOccupied(c, r)) continue;
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.globalAlpha = tw;
      ctx.fillStyle = st.tint;
      ctx.fillText(st.glyph, c * cellW, r * cellH);
      grid[r][c] = st.glyph;
    }

    // Crescent ASCII moon at upper right sky
    const moonC = Math.floor(cols * 0.86);
    const moonR = Math.floor(rows * 0.14);
    const moonArt = ['_..', '(`)', ' ˉ '];
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#e6efff';
    for (let dy = 0; dy < moonArt.length; dy++) {
      for (let dx = 0; dx < moonArt[dy].length; dx++) {
        const ch = moonArt[dy][dx];
        if (ch === ' ') continue;
        const cc = moonC + dx, rr = moonR + dy;
        if (!isOccupied(cc, rr) && cc < cols && rr < rows) {
          ctx.fillText(ch, cc * cellW, rr * cellH);
          grid[rr][cc] = ch;
        }
      }
    }

    // 2. Drifting ASCII sky petals
    const speed = fx.flowSpeed ?? 1;
    ctx.globalAlpha = 1;
    for (const dr of this.drifters) {
      const u = ((dr.u0 + t * dr.vx * speed + Math.sin(t * dr.sway + dr.v0 * 6) * 0.015) % 1 + 1) % 1;
      const v = ((dr.v0 + t * dr.vy * speed) % 1 + 1) % 1;
      const c = Math.floor(u * cols);
      const r = Math.floor(v * rows);
      if (isOccupied(c, r) || c < 0 || c >= cols || r < 0 || r >= rows) continue;
      ctx.fillStyle = dr.col;
      ctx.fillText(dr.glyph, c * cellW, r * cellH);
      grid[r][c] = dr.glyph;
    }

    // 3. Bouquet 3D ASCII characters
    const mode = fx.asciiMode || 'flora';
    const lumAt = (c, r) => {
      const cc = Math.max(0, Math.min(cols - 1, c));
      const rr = Math.max(0, Math.min(rows - 1, r));
      const py = rows - 1 - rr;
      const idx = (py * cols + cc) * 4;
      const a = rgba[idx + 3] / 255;
      if (a < 0.05) return 0;
      const rrS = Math.pow(rgba[idx] / 255, 1 / 2.2);
      const ggS = Math.pow(rgba[idx + 1] / 255, 1 / 2.2);
      const bbS = Math.pow(rgba[idx + 2] / 255, 1 / 2.2);
      return (0.299 * rrS + 0.587 * ggS + 0.114 * bbS) * a;
    };

    for (let r = 0; r < rows; r++) {
      const py = rows - 1 - r;
      for (let c = 0; c < cols; c++) {
        const idx = (py * cols + c) * 4;
        const a = rgba[idx + 3];
        if (a < 24) continue;

        const rS = Math.pow(rgba[idx] / 255, 1 / 2.2);
        const gS = Math.pow(rgba[idx + 1] / 255, 1 / 2.2);
        const bS = Math.pow(rgba[idx + 2] / 255, 1 / 2.2);
        const lum = Math.min(1, 0.299 * rS + 0.587 * gS + 0.114 * bS);

        // Edge direction for botanical contour lines
        const gx = lumAt(c + 1, r) - lumAt(c - 1, r);
        const gy = lumAt(c, r + 1) - lumAt(c, r - 1);
        const gMag = Math.hypot(gx, gy);

        let ch;
        if (gMag > 0.22) {
          const ang = Math.atan2(gy, gx);
          const absA = Math.abs(ang);
          if (absA < 0.4 || absA > 2.74) ch = '|';
          else if (absA > 1.17 && absA < 1.97) ch = '-';
          else ch = (gx * gy > 0) ? '\\' : '/';
        } else {
          const rIdx = Math.min(RAMP.length - 1, Math.max(1, Math.floor(lum * (RAMP.length - 1))));
          ch = RAMP[rIdx];
        }

        if (mode === 'sky') {
          const v = Math.round(135 + lum * 120);
          ctx.fillStyle = `rgb(${Math.round(v * 0.68)}, ${Math.round(v * 0.88)}, ${v})`;
        } else if (mode === 'amber') {
          const v = Math.round(125 + lum * 130);
          ctx.fillStyle = `rgb(${v}, ${Math.round(v * 0.72)}, ${Math.round(v * 0.36)})`;
        } else {
          const boost = 1.15;
          const R = Math.min(255, Math.round(rS * 255 * boost + 24));
          const G = Math.min(255, Math.round(gS * 255 * boost + 22));
          const B = Math.min(255, Math.round(bS * 255 * boost + 26));
          ctx.fillStyle = `rgb(${R},${G},${B})`;
        }

        ctx.fillText(ch, c * cellW, r * cellH);
        grid[r][c] = ch;
      }
    }

    this.lastLines = grid.map(row => row.join(''));
  }

  getTextFrame() {
    return this.lastLines.join('\n');
  }
}
