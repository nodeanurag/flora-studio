import { createRng, hashString } from '../core/math.js';

export const ART_W = 600;
export const ART_H = 800;
let uidSeq = 0;

const XML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escXml = s => String(s ?? '').replace(/[&<>"']/g, c => XML_ESC[c]);
const r1 = n => Math.round(n * 10) / 10;
const quad = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;

export function shade(hex, amt) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const target = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const mix = v => Math.round((target - v) * p + v);
  const r = mix(n >> 16), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const heartD = (cx, cy, s) =>
  `M${r1(cx)} ${r1(cy + 9 * s)} C${r1(cx - 13 * s)} ${r1(cy)} ${r1(cx - 12 * s)} ${r1(cy - 10 * s)} ${r1(cx - 6 * s)} ${r1(cy - 10 * s)} ` +
  `C${r1(cx - 2 * s)} ${r1(cy - 10 * s)} ${r1(cx)} ${r1(cy - 7 * s)} ${r1(cx)} ${r1(cy - 5 * s)} ` +
  `C${r1(cx)} ${r1(cy - 7 * s)} ${r1(cx + 2 * s)} ${r1(cy - 10 * s)} ${r1(cx + 6 * s)} ${r1(cy - 10 * s)} ` +
  `C${r1(cx + 12 * s)} ${r1(cy - 10 * s)} ${r1(cx + 13 * s)} ${r1(cy)} ${r1(cx)} ${r1(cy + 9 * s)} Z`;

const sparkleD = (cx, cy, r) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r}Z`;

function starD(r, ri = r * 0.46) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? ri : r;
    pts.push(`${r1(Math.cos(a) * rr)} ${r1(Math.sin(a) * rr)}`);
  }
  return `M${pts.join('L')}Z`;
}

/* Torn edge: a slow wave plus fibre jitter and the occasional inward bite. */
function tornD(x, y, w, h, rand, amp = 6, step = 8) {
  const pts = [];
  const side = (x0, y0, x1, y1, nx, ny) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(3, Math.round(len / step));
    const ph = rand() * 6.283;
    const fr = 1.5 + rand() * 2.5;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      let j = amp * (0.45 * Math.sin(t * fr * 6.283 + ph) + 0.55 * (rand() * 2 - 1));
      if (rand() < 0.07) j -= amp * 1.1;
      pts.push(`${r1(x0 + (x1 - x0) * t + nx * j)} ${r1(y0 + (y1 - y0) * t + ny * j)}`);
    }
  };
  side(x, y, x + w, y, 0, -1);
  side(x + w, y, x + w, y + h, 1, 0);
  side(x + w, y + h, x, y + h, 0, 1);
  side(x, y + h, x, y, -1, 0);
  return `M${pts.join('L')}Z`;
}

/* Returns attrs => markup so random edges are generated once and reused for fill and clip. */
function shapeEls(edge, x, y, w, h, rand) {
  if (edge === 'torn') { const d = tornD(x, y, w, h, rand, 6, 8); return a => `<path d="${d}" ${a}/>`; }
  if (edge === 'deckle') { const d = tornD(x, y, w, h, rand, 2.2, 5); return a => `<path d="${d}" ${a}/>`; }
  if (edge === 'feather') { const d = tornD(x, y, w, h, rand, 4, 6); return a => `<path d="${d}" ${a}/>`; }
  if (edge === 'rounded') return a => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" ${a}/>`;
  if (edge === 'stamp') {
    const c = [];
    const R = 6, gap = 18;
    for (let px = x + gap / 2; px < x + w; px += gap) c.push([px, y], [px, y + h]);
    for (let py = y + gap / 2; py < y + h; py += gap) c.push([x, py], [x + w, py]);
    return a => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>` +
      c.map(([cx, cy]) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${R}" ${a}/>`).join('');
  }
  return a => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`;
}

