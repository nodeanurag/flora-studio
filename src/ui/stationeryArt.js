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

export function waxSealInner(sealId = 'heart', color = '#8c1722', monogram = 'A & S') {
  const mono = escXml(String(monogram || 'A').slice(0, 6));
  const glyphs = {
    heart: `<path d="M24 31 C16 25,15 17,20 15.5 C22.5 14.8,24 18,24 19 C24 18,25.5 14.8,28 15.5 C33 17,32 25,24 31 Z" fill="rgba(255,235,230,0.62)"/>`,
    rose: `<circle cx="24" cy="24" r="6" fill="none" stroke="rgba(255,235,230,0.7)" stroke-width="1.8"/><path d="M19 21 Q24 15 29 21 Q29 28 24 29 Q19 28 19 21 Z" fill="none" stroke="rgba(255,235,230,0.6)" stroke-width="1.5"/>`,
    celestial: `<path d="M25 16 A8 8 0 1 0 32 28 A6.2 6.2 0 1 1 25 16 Z" fill="rgba(255,242,200,0.78)"/><circle cx="30" cy="19" r="1.7" fill="rgba(255,242,200,0.85)"/>`,
    butterfly: `<path d="M24 23 C18 15,12 17,15 24 C17 28,22 27,24 25 C26 27,31 28,33 24 C36 17,30 15,24 23 Z" fill="rgba(255,235,230,0.7)"/>`,
    monogram: `<text x="24" y="27.6" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="${mono.length > 3 ? '9.5' : '11.5'}" font-weight="700" fill="rgba(255,238,224,0.88)">${mono}</text>`,
  };
  return `<path d="M24 2.5 C30 1.5,35 4,39.5 8.5 C44 12,46.5 18,45.5 25 C46 32,42 39,36 43 C30 46.5,22 47,16 44.5 C9.5 42,4 36,2.8 29 C1.5 22,3.5 14,8 9 C12.5 4.5,18 2.8,24 2.5 Z" fill="${color}"/>
    <circle cx="24" cy="24" r="15.5" fill="rgba(0,0,0,0.16)"/>
    <circle cx="24" cy="24" r="15.5" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.4"/>
    <path d="M9.5 16 C12.5 9.5,18.5 6,25 6" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="2" stroke-linecap="round"/>
    ${glyphs[sealId] || glyphs.heart}`;
}

