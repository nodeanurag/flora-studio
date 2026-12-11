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

