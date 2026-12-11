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

/* ---------- Sticker art (centred on 0,0, roughly 100 units wide) ---------- */

function bowArt(c) {
  const dark = shade(c, -0.38), hi = shade(c, 0.42);
  const half = `
    <path d="M2 -2 C-10 -30 -54 -46 -62 -20 C-68 0 -40 8 -4 4 Z" fill="${c}"/>
    <path d="M-4 2 C-22 -10 -44 -14 -52 -6 C-40 -4 -22 0 -4 6 Z" fill="${dark}" opacity="0.55"/>
    <path d="M-54 -24 C-44 -38 -22 -32 -8 -12" fill="none" stroke="${hi}" stroke-width="3.2" stroke-linecap="round" opacity="0.6"/>
    <path d="M-2 4 C-10 22 -22 44 -38 66 L-25 63 L-19 76 C-6 54 2 30 4 8 Z" fill="${c}"/>
    <path d="M-6 12 C-12 28 -20 44 -30 60" fill="none" stroke="${hi}" stroke-width="2" opacity="0.4"/>`;
  return `<g>${half}</g><g transform="scale(-1 1) rotate(4)">${half}</g>
    <ellipse cx="0" cy="1" rx="11" ry="10" fill="${dark}"/>
    <ellipse cx="-1" cy="-1" rx="8.5" ry="7.5" fill="${c}"/>
    <path d="M-6 -4 Q0 -8 5 -4" stroke="${hi}" stroke-width="2" fill="none" opacity="0.7"/>`;
}

function roseHead(cx, cy, r, c) {
  const d = shade(c, -0.28);
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>
    <path d="M${r1(cx - r * 0.6)} ${cy} a${r1(r * 0.6)} ${r1(r * 0.55)} 0 1 1 ${r1(r * 1.2)} 0 a${r1(r * 0.42)} ${r1(r * 0.38)} 0 1 1 ${r1(-r * 0.84)} 0 a${r1(r * 0.22)} ${r1(r * 0.2)} 0 1 1 ${r1(r * 0.44)} 0" fill="none" stroke="${d}" stroke-width="${r1(r * 0.15)}" stroke-linecap="round"/>`;
}

function fernArt(c) {
  let o = `<path d="M-21 42 Q-7 -2 21 -42" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
  for (let i = 0; i < 7; i++) {
    const t = 0.1 + i * 0.125;
    const px = quad(-21, -7, 21, t), py = quad(42, -2, -42, t);
    const w = (1 - t * 0.62) * 22;
    o += `<ellipse cx="${r1(px - w * 0.5)}" cy="${r1(py - 2)}" rx="${r1(w * 0.55)}" ry="3.7" transform="rotate(-30 ${r1(px)} ${r1(py)})" fill="${c}" opacity="${r1(0.92 - i * 0.04)}"/>` +
      `<ellipse cx="${r1(px + w * 0.5)}" cy="${r1(py + 3)}" rx="${r1(w * 0.5)}" ry="3.4" transform="rotate(22 ${r1(px)} ${r1(py)})" fill="${c}" opacity="${r1(0.92 - i * 0.04)}"/>`;
  }
  return o;
}

function lilyArt(c = '#fbf8f0', leaf = '#5d7a4e') {
  const petal = 'M0 0 C-7 -9 -6 -24 0 -34 C6 -24 7 -9 0 0Z';
  const stamens = [20, 80, 140, 200, 260, 320].map(a => {
    const rad = a * Math.PI / 180;
    const ex = r1(Math.sin(rad) * 15), ey = r1(-Math.cos(rad) * 15);
    return `<line x1="0" y1="0" x2="${ex}" y2="${ey}" stroke="#9fae66" stroke-width="1"/><ellipse cx="${ex}" cy="${ey}" rx="2.4" ry="1.4" fill="#b8752a"/>`;
  }).join('');
  return `<path d="M-32 48 Q-12 18 8 -8" fill="none" stroke="${leaf}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-20 26 Q-28 12 -30 0" fill="none" stroke="${leaf}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M-22 34 C-40 26 -46 12 -42 2 C-32 8 -25 18 -22 34Z" fill="${leaf}"/>
    <path d="M-14 22 C-2 20 8 26 13 35 C2 35 -8 30 -14 22Z" fill="${leaf}" opacity="0.9"/>
    <ellipse cx="-31" cy="-6" rx="4.6" ry="10" transform="rotate(-12 -31 -6)" fill="${c}" stroke="#d6cbb8" stroke-width="0.8"/>
    <g transform="translate(10 -12)">${[0, 60, 120, 180, 240, 300].map(a => `<path d="${petal}" transform="rotate(${a})" fill="${c}" stroke="#d6cbb8" stroke-width="0.8"/>`).join('')}
    ${stamens}<circle r="3" fill="#ddc86c"/></g>`;
}

function sakuraArt(col = '#ffd8e6') {
  return `<path d="M-44 -18 Q-8 2 34 -6" fill="none" stroke="#7d594b" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M-10 -4 Q0 12 -6 26" fill="none" stroke="#7d594b" stroke-width="1.8" stroke-linecap="round"/>
    ${[[-18, -8, 1.15], [18, -6, 1], [-4, 22, 0.85], [38, -12, 0.6]].map(([cx, cy, s]) =>
      `<g transform="translate(${cx} ${cy}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="5" ry="8" transform="rotate(${a})" fill="${col}" stroke="#e394ae" stroke-width="0.7"/>`).join('')}<circle r="3" fill="#e1859c"/></g>`).join('')}`;
}

function babysArt() {
  const centers = [[-26, -20], [-6, -36], [16, -24], [28, -4], [-14, -2], [6, -8], [-30, 6]];
  const off = [[0, 0], [5, -3], [-4, -4], [3, 5], [-5, 3], [7, 2], [-1, -7]];
  let o = centers.map(([x, y]) => `<path d="M0 46 Q${r1(x * 0.4)} ${r1((46 + y) / 2)} ${x} ${y}" fill="none" stroke="#7f8f74" stroke-width="1.2"/>`).join('');
  centers.forEach(([x, y], i) => {
    off.forEach(([dx, dy], j) => {
      if ((i + j) % 3 === 2) return;
      o += `<circle cx="${x + dx}" cy="${y + dy}" r="${(2.2 + ((i * 7 + j) % 4) * 0.4).toFixed(1)}" fill="#fffdf8" stroke="#ddd5c8" stroke-width="0.5"/>`;
    });
  });
  return o;
}

function roseSprigArt(c = '#c4475e') {
  return `<path d="M-22 46 Q-6 10 4 -16" fill="none" stroke="#56703f" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-12 18 C-30 14 -38 2 -36 -6 C-24 -2 -16 6 -12 18Z" fill="#5f7d48"/>
    <path d="M-6 6 C8 0 20 4 26 12 C14 16 2 14 -6 6Z" fill="#5f7d48" opacity="0.9"/>
    <path d="M-16 30 Q-26 22 -28 10" fill="none" stroke="#56703f" stroke-width="1.6"/>
    <ellipse cx="-28" cy="6" rx="5" ry="8" fill="${shade(c, 0.12)}"/>
    ${roseHead(6, -22, 16, c)}`;
}

const STICKERS = {
  bow: st => bowArt(st.c || '#8e111f'),
  heartsTag: () => `<rect x="-54" y="-17" width="108" height="34" rx="17" fill="#fffaf5"/>
    <path d="${heartD(-30, 1, 1.32)}" fill="#8a4450"/><path d="${heartD(0, 1, 1.32)}" fill="#b8394c"/><path d="${heartD(30, 1, 1.32)}" fill="#e0707c"/>`,
  heart: st => `<path d="${heartD(0, 0, 2.1)}" fill="${st.c || '#c01f2e'}"/><path d="M-14 -12 Q-10 -18 -4 -16" stroke="#fff" stroke-width="2" fill="none" opacity="0.45" stroke-linecap="round"/>`,
  thumbHeart: () => `<path d="${heartD(0, 0, 2.3)}" fill="#8a1626" opacity="0.85"/>` +
    [0.82, 0.64, 0.46, 0.28].map(k => `<path d="${heartD(0, 0, 2.3 * k)}" fill="none" stroke="#c0505e" stroke-width="0.9" opacity="0.55"/>`).join(''),
  cherries: () => `<g transform="translate(-44 -46) scale(1.4)">
    <path d="M26 36 Q31 18 39 8 M45 39 Q43 22 39 8" fill="none" stroke="#4f6d31" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="32" cy="11" rx="6" ry="3" transform="rotate(-24 32 11)" fill="#63873e"/>
    <circle cx="24" cy="42" r="11" fill="#8b0d1b"/><ellipse cx="20" cy="38" rx="3.2" ry="1.8" transform="rotate(-30 20 38)" fill="#f6a6b0" opacity="0.7"/>
    <circle cx="44" cy="44" r="10.5" fill="#9c1121"/><ellipse cx="40" cy="40" rx="3" ry="1.8" transform="rotate(-30 40 40)" fill="#f6a6b0" opacity="0.7"/></g>`,
  pin: () => `<g transform="translate(-54 -24) scale(1.6)">
    <path d="M12 15 A7 7 0 1 1 19 8 L55 8 A6 6 0 1 1 55 20 L18 20" fill="none" stroke="#c9d0d9" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M12 15 A7 7 0 1 1 19 8 L55 8" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.85"/>
    <rect x="49" y="5" width="11" height="14" rx="4" fill="#b2bcc9" stroke="#6f7a88" stroke-width="1"/></g>`,
  clip: () => `<g transform="translate(-28 -54) scale(1.5)">
    <path d="M13 18 L13 54 A9 9 0 0 0 31 54 L31 15 A7 7 0 0 0 17 15 L17 48 A4.5 4.5 0 0 0 26 48 L26 20" fill="none" stroke="#c39a4a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M13 18 L13 54" fill="none" stroke="#fff3cf" stroke-width="0.9" opacity="0.7"/></g>`,
  star: st => {
    const c = st.c || '#8a2321';
    return `<path d="${starD(40)}" fill="${c}" stroke="${shade(c, 0.18)}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="${starD(31)}" fill="none" stroke="${shade(c, 0.55)}" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.7"/>
      <path d="${starD(14)}" fill="${shade(c, -0.18)}" opacity="0.55"/>`;
  },
  seal: (st, ctx) => `<g transform="translate(-48 -48) scale(2)">${waxSealInner(ctx.seal.id, ctx.seal.color, ctx.seal.monogram)}</g>`,
  camera: () => `<rect x="-48" y="-26" width="96" height="60" rx="8" fill="#1d1c1c"/>
    <rect x="-48" y="-14" width="96" height="12" fill="#323131"/>
    <rect x="-38" y="-36" width="22" height="12" rx="3" fill="#1d1c1c"/>
    <rect x="-10" y="-34" width="30" height="10" rx="2" fill="#3a3939"/>
    <circle cx="6" cy="6" r="24" fill="#ebe7df"/><circle cx="6" cy="6" r="19" fill="#1d1c1c"/>
    <circle cx="6" cy="6" r="12" fill="#3d4a56"/><circle cx="2" cy="2" r="4" fill="#cfd8e0" opacity="0.85"/>
    <rect x="33" y="-22" width="10" height="6" rx="1" fill="#ebe7df"/>`,
  vinyl: () => `<circle r="48" fill="#141414"/>
    ${[42, 36, 30, 24].map(r => `<circle r="${r}" fill="none" stroke="#2c2c2c" stroke-width="1.2"/>`).join('')}
    <path d="M-30 -30 A42 42 0 0 1 10 -41" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.1" stroke-linecap="round"/>
    <circle r="15" fill="#dcd5c6"/><circle r="15" fill="none" stroke="#a49a86" stroke-width="1"/><circle r="2.6" fill="#0b0b0b"/>`,
  roses: () => `<path d="M-6 54 Q-10 24 -20 -6 M-6 54 Q0 20 10 -18 M-6 54 Q8 30 22 4 M-6 54 Q-4 30 -6 10" fill="none" stroke="#5c7a45" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-12 30 C-30 26 -36 14 -34 6 C-22 10 -14 18 -12 30Z" fill="#5f7d48"/>
    <path d="M2 26 C16 20 28 24 32 32 C20 36 8 34 2 26Z" fill="#5f7d48"/>
    ${roseHead(-20, -12, 15, '#e7a0ae')}${roseHead(10, -24, 17, '#eeb2be')}${roseHead(23, 0, 14, '#e391a1')}${roseHead(-5, 8, 14, '#f0bcc6')}`,
  envelopeMini: () => `<rect x="-42" y="-28" width="84" height="58" rx="3" fill="#d8c3a0"/>
    <path d="M-42 -28 L0 8 L42 -28" fill="none" stroke="#a88d66" stroke-width="1.6"/>
    <path d="M-42 30 L-8 2 M42 30 L8 2" fill="none" stroke="#b49a72" stroke-width="1.2"/>
    <path d="${heartD(0, 2, 1.5)}" fill="#c01f2e"/>`,
  butterfly: st => {
    const c = st.c || '#d17b39';
    return `<g transform="translate(-50 -41) scale(1.8)">
      <path d="M28 22 C16 6,4 8,6 22 C8 30,20 29,27 25 Z" fill="${c}" stroke="#3b261b" stroke-width="1"/>
      <path d="M28 22 C40 6,52 8,50 22 C48 30,36 29,29 25 Z" fill="${c}" stroke="#3b261b" stroke-width="1"/>
      <path d="M27 26 C18 28,12 37,19 41 C24 43,27 34,27 27 Z" fill="${c}" opacity="0.88" stroke="#3b261b" stroke-width="0.9"/>
      <path d="M29 26 C38 28,44 37,37 41 C32 43,29 34,29 27 Z" fill="${c}" opacity="0.88" stroke="#3b261b" stroke-width="0.9"/>
      <circle cx="14" cy="18" r="1.6" fill="#fff" opacity="0.7"/><circle cx="42" cy="18" r="1.6" fill="#fff" opacity="0.7"/>
      <line x1="28" y1="15" x2="28" y2="36" stroke="#2c1d18" stroke-width="2" stroke-linecap="round"/></g>`;
  },
  watch: () => `<g transform="translate(-45 -52) scale(1.4)">
    <path d="M32 5 C20 -6 4 2 2 -10" fill="none" stroke="#b69148" stroke-width="1.6" stroke-dasharray="2.5 1.5"/>
    <circle cx="32" cy="11" r="6" fill="none" stroke="#b69148" stroke-width="2.2"/>
    <rect x="28" y="15" width="8" height="5" rx="1" fill="#b69148"/>
    <circle cx="32" cy="44" r="22" fill="#e5d09b" stroke="#9d7933" stroke-width="3.2"/>
    <circle cx="32" cy="44" r="17" fill="#faf4e4" stroke="#b89858" stroke-width="1"/>
    ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => { const rd = a * Math.PI / 180; return `<line x1="${r1(32 + Math.sin(rd) * 14)}" y1="${r1(44 - Math.cos(rd) * 14)}" x2="${r1(32 + Math.sin(rd) * 16)}" y2="${r1(44 - Math.cos(rd) * 16)}" stroke="#6b5530" stroke-width="1"/>`; }).join('')}
    <path d="M32 44 L32 32 M32 44 L41 44" stroke="#3a2a1d" stroke-width="1.8" stroke-linecap="round"/></g>`,
  fern: st => fernArt(st.c || '#5f7a4e'),
  lily: st => lilyArt(st.c || '#fbf8f0', st.leaf || '#5d7a4e'),
  sakura: st => sakuraArt(st.c || '#ffd8e6'),
  babys: () => babysArt(),
  roseSprig: st => roseSprigArt(st.c || '#c4475e'),
  moon: st => {
    const c = st.c || '#e6c88a';
    return `<path d="M6 -38 A38 38 0 1 0 38 10 A29 29 0 1 1 6 -38Z" fill="${c}"/>
      <path d="${sparkleD(30, -30, 9)}" fill="${c}"/><path d="${sparkleD(44, -6, 5)}" fill="${c}"/><path d="${sparkleD(-30, -34, 4)}" fill="${c}" opacity="0.8"/>`;
  },
  stamp: st => {
    const c = st.c || '#c2313c';
    let perf = '';
    for (let x = -30; x <= 30; x += 10) perf += `<circle cx="${x}" cy="-37" r="4.2" fill="#fbf8f2"/><circle cx="${x}" cy="37" r="4.2" fill="#fbf8f2"/>`;
    for (let y = -27; y <= 27; y += 9) perf += `<circle cx="-30" cy="${y}" r="4.2" fill="#fbf8f2"/><circle cx="30" cy="${y}" r="4.2" fill="#fbf8f2"/>`;
    return `<rect x="-30" y="-37" width="60" height="74" fill="#fbf8f2"/>${perf}
      <rect x="-23" y="-30" width="46" height="60" fill="${c}"/>
      <g transform="translate(0 -6)">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-7" rx="4.2" ry="7" transform="rotate(${a})" fill="#fdf3ea" opacity="0.88"/>`).join('')}<circle r="3" fill="${shade(c, -0.3)}"/></g>
      <text x="-18" y="25" font-family="Georgia,serif" font-size="10" fill="#fdf3ea">25</text>
      <text x="18" y="25" text-anchor="end" font-family="Georgia,serif" font-size="6.5" letter-spacing="1" fill="#fdf3ea">POSTE</text>`;
  },
  tape: st => {
    const c = st.c || '#e8dcc4';
    const pts = [];
    for (let i = 0; i <= 7; i++) pts.push(`${-56 - (i % 2 ? 3 : 0)} ${-14 + i * 4}`);
    for (let i = 7; i >= 0; i--) pts.push(`${56 + (i % 2 ? 3 : 0)} ${-14 + i * 4}`);
    return `<polygon points="${pts.join(' ')}" fill="${c}" opacity="0.72"/>
      <rect x="-54" y="-9" width="108" height="3" fill="#ffffff" opacity="0.22"/>`;
  },
  label: st => {
    const lines = st.lines || ['I love you'];
    const fs = st.fs || 18;
    const bg = st.bg || '#c2a684', fg = st.fg || '#1e140e';
    let o = '';
    lines.forEach((ln, i) => {
      const w = Math.max(40, ln.length * fs * 0.52 + 18);
      const y = i * (fs + 9) - (lines.length - 1) * (fs + 9) / 2;
      const x = -w / 2 + (i % 2 ? 10 : -6);
      o += `<rect x="${r1(x)}" y="${r1(y - fs * 0.62)}" width="${r1(w)}" height="${fs + 6}" fill="${bg}"/>` +
        `<text x="${r1(x + w / 2)}" y="${r1(y + fs * 0.4)}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="${fs}" fill="${fg}">${escXml(ln)}</text>`;
    });
    return o;
  },
  favTitle: () => `<text x="-46" y="-34" font-family="Georgia,'Times New Roman',serif" font-size="25" fill="#1f1a17">you are my</text>
    <text x="0" y="16" text-anchor="middle" font-family="'Playfair Display',Georgia,serif" font-size="60" fill="#1f1a17">favorite</text>
    <text x="34" y="52" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-size="34" fill="#1f1a17">person</text>`,
  kittens: () => `<g transform="translate(-69 -60) scale(1.5)">
    <ellipse cx="36" cy="56" rx="22" ry="16" fill="#7c7d82"/><circle cx="32" cy="34" r="14" fill="#8b8c92"/>
    <path d="M24 30 L30 34 M24 37 L29 37" stroke="#5f6066" stroke-width="1.2"/>
    <polygon points="20,26 19,12 29,21" fill="#7c7d82"/><polygon points="36,21 43,12 45,26" fill="#7c7d82"/>
    <ellipse cx="58" cy="57" rx="20" ry="15" fill="#df9954"/><circle cx="57" cy="37" r="13" fill="#e6a663"/>
    <path d="M50 27 L52 31 M57 25 L57 30 M64 27 L62 31" stroke="#c97c35" stroke-width="1.6" stroke-linecap="round"/>
    <polygon points="46,28 47,15 54,24" fill="#df9954"/><polygon points="61,24 68,15 69,28" fill="#df9954"/>
    <path d="M26 35 Q28 33 30 35 M35 35 Q37 33 39 35" stroke="#1e1c20" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M51 38 Q53 36 55 38 M59 38 Q61 36 63 38" stroke="#2c1d18" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M40 48 Q48 54 56 47" fill="none" stroke="#616168" stroke-width="5" stroke-linecap="round"/></g>`,
};

const NO_OUTLINE = new Set(['pin', 'clip', 'seal', 'watch', 'stamp', 'label', 'fern', 'lily', 'sakura', 'babys', 'roseSprig', 'moon']);
const FLAT = new Set(['tape', 'thumbHeart']);

function stickerMarkup(st, C, ctx) {
  const art = STICKERS[st.k]?.(st, ctx);
  if (!art) return '';
  const tr = `translate(${st.x} ${st.y}) rotate(${st.r || 0}) scale(${st.s || 1})`;
  if (FLAT.has(st.k)) return `<g transform="${tr}">${art}</g>`;
  const filter = NO_OUTLINE.has(st.k) ? 'drop' : 'stk';
  return `<g filter="url(#${C.u}-${filter})"><g transform="${tr}">${art}</g></g>`;
}

/* ---------- Under/over layers ---------- */

const LOREM = [
  'euismod lacinia at quis risus sed vulputate odio.', 'Ut tellus elementum sagittis vitae et leo duis ut diam.',
  'Cras ornare arcu dui vivamus arcu felis bibendum.', 'Magna fermentum iaculis eu non diam phasellus.',
  'Eget sit amet tellus cras adipiscing enim eu turpis.', 'Viverra justo nec ultrices dui sapien eget mi proin.',
  'Curabitur gravida arcu ac tortor dignissim convallis.', 'Faucibus pulvinar elementum integer enim neque volutpat.',
];

function wavyRow(x0, y, len, amp = 3.5, seg = 9) {
  let d = `M${r1(x0)} ${r1(y)} q${seg / 2} ${-amp * 2} ${seg} 0`;
  for (let i = seg; i < len; i += seg) d += ` t${seg} 0`;
  return d;
}

const SCRAP_ART = {
  newsItalic: (s) => {
    const fs = s.fs || 21;
    let o = '';
    let i = 0;
    for (let yy = s.y + fs + 2; yy < s.y + s.h + fs; yy += fs * 1.22, i++) {
      o += `<text x="${r1(s.x + 8 - (i % 3) * 24)}" y="${r1(yy)}" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-size="${fs}" fill="${s.ink || '#4a3a2c'}" opacity="0.8">${LOREM[i % LOREM.length]} ${LOREM[(i + 3) % LOREM.length]}</text>`;
    }
    return s.flip ? `<g transform="rotate(180 ${s.x + s.w / 2} ${s.y + s.h / 2})">${o}</g>` : o;
  },
  newsColumns: (s, C) => {
    const cols = s.cols || 4, gap = 12, pad = 14;
    const cw = (s.w - pad * 2 - gap * (cols - 1)) / cols;
    let d = '';
    let heads = '';
    for (let c = 0; c < cols; c++) {
      const x0 = s.x + pad + c * (cw + gap);
      let yy = s.y + pad + 30;
      while (yy < s.y + s.h - 4) {
        if (C.rand() < 0.05) {
          heads += `<rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(cw * (0.6 + C.rand() * 0.4))}" height="8" fill="#2b2622" opacity="0.62"/>`;
          yy += 16;
        } else {
          d += `M${r1(x0)} ${r1(yy)}h${r1(cw * (0.7 + C.rand() * 0.3))}v2.6h${r1(-cw)}z`;
          yy += 6.5;
        }
      }
    }
    return `<rect x="${s.x + pad}" y="${s.y + pad}" width="${s.w - pad * 2}" height="15" fill="#2b2622" opacity="0.7"/>
      <path d="${d}" fill="#3a3430" opacity="0.42"/>${heads}`;
  },
  script: (s, C) => {
    const fs = s.fs || 30;
    const txt = escXml(s.text || 'I love you.');
    let o = '';
    for (let yy = s.y + fs; yy < s.y + s.h + fs; yy += fs * 1.12) {
      o += `<text x="${r1(s.x + 6 - C.rand() * 40)}" y="${r1(yy)}" font-family="'Caveat','Segoe Script','Brush Script MT',cursive" font-size="${fs}" fill="${s.ink || '#2c2018'}" opacity="0.82">${Array(9).fill(txt).join('  ')}</text>`;
    }
    return o;
  },
  gingham: (s, C) => {
    const id = `${C.u}-gp${C.n++}`;
    const c = s.pc || '#b3202b';
    const g = s.size || 14;
    C.defs.push(`<pattern id="${id}" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><rect width="${g}" height="${g}" fill="${s.c || '#fbf6ef'}"/><rect width="${g / 2}" height="${g}" fill="${c}" opacity="0.5"/><rect width="${g}" height="${g / 2}" fill="${c}" opacity="0.5"/></pattern>`);
    return `<rect x="${s.x - 20}" y="${s.y - 20}" width="${s.w + 40}" height="${s.h + 40}" fill="url(#${id})"/>`;
  },
  postcard: (s) => {
    const { x, y, w, h } = s;
    const ink = '#5b4a3a';
    let o = `<text x="${x + 18}" y="${y + 34}" font-family="Georgia,serif" font-size="19" letter-spacing="4" fill="${ink}" opacity="0.7">POST CARD</text>`;
    o += `<rect x="${x + w - 62}" y="${y + 14}" width="44" height="54" fill="none" stroke="${ink}" stroke-dasharray="3 3" opacity="0.5"/>`;
    o += `<line x1="${r1(x + w * 0.52)}" y1="${y + 50}" x2="${r1(x + w * 0.52)}" y2="${y + h - 16}" stroke="${ink}" opacity="0.32"/>`;
    for (let i = 0; i < 4; i++) {
      const ly = r1(y + h * 0.45 + i * 22);
      o += `<line x1="${r1(x + w * 0.56)}" y1="${ly}" x2="${x + w - 18}" y2="${ly}" stroke="${ink}" opacity="0.3"/>`;
    }
    let paths = '';
    for (let yy = y + 64; yy < y + h - 14; yy += 18) paths += wavyRow(x + 18, yy, w * 0.52 - 30);
    o += `<path d="${paths}" fill="none" stroke="#3d3027" stroke-width="1.3" opacity="0.5"/>`;
    o += `<circle cx="${x + w - 74}" cy="${y + 58}" r="22" fill="none" stroke="${ink}" stroke-width="1.4" opacity="0.4"/>`;
    return o;
  },
  music: (s) => {
    let o = '';
    let notes = '';
    for (let gy = s.y + 30; gy < s.y + s.h - 20; gy += 48) {
      for (let k = 0; k < 5; k++) o += `M${s.x + 12} ${gy + k * 6}H${s.x + s.w - 12}`;
      for (let nx = s.x + 30; nx < s.x + s.w - 20; nx += 26) {
        const ny = gy + ((nx * 7) % 5) * 3;
        notes += `<ellipse cx="${nx}" cy="${ny}" rx="4" ry="3" transform="rotate(-20 ${nx} ${ny})" fill="#2b3550" opacity="0.6"/><line x1="${nx + 3.6}" y1="${ny}" x2="${nx + 3.6}" y2="${ny - 18}" stroke="#2b3550" stroke-width="1" opacity="0.6"/>`;
      }
    }
    return `<path d="${o}" stroke="#2b3550" stroke-width="0.8" opacity="0.45"/>${notes}`;
  },
  airmail: (s, C) => {
    const id = `${C.u}-am${C.n++}`;
    C.defs.push(`<pattern id="${id}" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="36" fill="#c2313c"/><rect x="9" width="9" height="36" fill="#f7f3e8"/><rect x="18" width="9" height="36" fill="#264b8c"/><rect x="27" width="9" height="36" fill="#f7f3e8"/></pattern>`);
    return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="url(#${id})"/>
      <rect x="${s.x + 12}" y="${s.y + 12}" width="${s.w - 24}" height="${s.h - 24}" fill="#f4efe2"/>
      <text x="${s.x + 30}" y="${s.y + 46}" font-family="Georgia,serif" font-size="15" letter-spacing="3" fill="#264b8c" opacity="0.8">PAR AVION · BY AIR MAIL</text>`;
  },
  grid: (s, C) => {
    const id = `${C.u}-gd${C.n++}`;
    C.defs.push(`<pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#7d8a5c" stroke-width="0.8" opacity="0.35"/></pattern>`);
    return `<rect x="${s.x - 10}" y="${s.y - 10}" width="${s.w + 20}" height="${s.h + 20}" fill="url(#${id})"/>`;
  },
  cyanotype: (s) => {
    let o = '';
    [[0.3, 0.35, -20, 1.4], [0.72, 0.55, 18, 1.2], [0.4, 0.82, -6, 1]].forEach(([fx, fy, r, sc]) => {
      o += `<g transform="translate(${r1(s.x + s.w * fx)} ${r1(s.y + s.h * fy)}) rotate(${r}) scale(${sc})" opacity="0.82">${fernArt('#eef5ff')}</g>`;
    });
    return o;
  },
};

const CUSTOM_SHAPE = {
  lace: (s, C) => {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2, R = s.w / 2 - 12;
    const n = 30;
    let sc = '';
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      sc += `<circle cx="${r1(cx + Math.cos(a) * R)}" cy="${r1(cy + Math.sin(a) * R)}" r="12" fill="${s.c || '#fffafc'}"/>`;
    }
    let holes = '';
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      holes += `<circle cx="${r1(cx + Math.cos(a) * (R - 18))}" cy="${r1(cy + Math.sin(a) * (R - 18))}" r="3.4" fill="none" stroke="#efc3d1" stroke-width="1"/>`;
    }
    return `<g filter="url(#${C.u}-sh)"><circle cx="${cx}" cy="${cy}" r="${R}" fill="${s.c || '#fffafc'}"/>${sc}</g>
      ${holes}<circle cx="${cx}" cy="${cy}" r="${R - 32}" fill="none" stroke="#efc3d1" stroke-width="1" stroke-dasharray="2 4"/>`;
  },
  kraftTag: (s, C) => {
    const { x, y, w, h } = s;
    return `<g filter="url(#${C.u}-sh)"><path d="M${x + 26} ${y} H${x + w - 26} L${x + w} ${y + 30} V${y + h} H${x} V${y + 30} Z" fill="${s.c || '#b08a5c'}"/></g>
      <circle cx="${x + w / 2}" cy="${y + 26}" r="7" fill="#7a5f3e"/><circle cx="${x + w / 2}" cy="${y + 26}" r="4" fill="#d9c4a3"/>
      <path d="M${x + w / 2} ${y + 26} C${x + w / 2 - 30} ${y - 30} ${x - 40} ${y - 10} ${x - 70} ${y + 20}" fill="none" stroke="#efe6d4" stroke-width="2"/>`;
  },
};

function scrapMarkup(s, C) {
  if (CUSTOM_SHAPE[s.k]) {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    return `<g transform="rotate(${s.r || 0} ${cx} ${cy})">${CUSTOM_SHAPE[s.k](s, C)}</g>`;
  }
  const { x, y, w, h, r = 0 } = s;
  const cx = x + w / 2, cy = y + h / 2;
  const id = `${C.u}-sc${C.n++}`;
  const shp = shapeEls(s.e || 'clean', x, y, w, h, C.rand);
  C.defs.push(`<clipPath id="${id}">${shp('')}</clipPath>`);
  const inner = SCRAP_ART[s.k]?.(s, C) || '';
  const grain = C.thumb ? '' : `<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" filter="url(#${C.u}-gr)"/>`;
  return `<g transform="rotate(${r} ${cx} ${cy})"><g filter="url(#${C.u}-sh)">${shp(`fill="${s.c || '#ece5d6'}"`)}</g><g clip-path="url(#${id})">${inner}${grain}</g></g>`;
}

/* ---------- Mat ---------- */

function matMarkup(m, C) {
  let o = `<rect width="${ART_W}" height="${ART_H}" fill="${m.c}"/>`;
  if (m.c2) {
    C.defs.push(`<linearGradient id="${C.u}-mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.c}"/><stop offset="1" stop-color="${m.c2}"/></linearGradient>`);
    o += `<rect width="${ART_W}" height="${ART_H}" fill="url(#${C.u}-mg)"/>`;
  }
  const pc = m.pc || '#ffffff';
  const pat = (id, w, h, inner, extra = '') => {
    C.defs.push(`<pattern id="${C.u}-${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" ${extra}>${inner}</pattern>`);
    return `<rect width="${ART_W}" height="${ART_H}" fill="url(#${C.u}-${id})"/>`;
  };
  switch (m.p) {
    case 'hearts':
      for (let i = 0; i < 30; i++) {
        o += `<path d="${heartD(C.rand() * ART_W, C.rand() * ART_H, 0.6 + C.rand() * 0.5)}" fill="${pc}" opacity="${r1(0.55 + C.rand() * 0.4)}"/>`;
      }
      break;
    case 'dots': o += pat('dt', 26, 26, `<circle cx="13" cy="13" r="1.6" fill="${pc}" opacity="0.45"/>`); break;
    case 'stars':
      for (let i = 0; i < 46; i++) {
        o += `<path d="${sparkleD(r1(C.rand() * ART_W), r1(C.rand() * ART_H), r1(1.5 + C.rand() * 4.5))}" fill="${pc}" opacity="${r1(0.25 + C.rand() * 0.6)}"/>`;
      }
      break;
    case 'gingham': o += pat('gm', 22, 22, `<rect width="11" height="22" fill="${pc}" opacity="0.4"/><rect width="22" height="11" fill="${pc}" opacity="0.4"/>`); break;
    case 'tartan': o += pat('tt', 46, 46, `<rect width="16" height="46" fill="${pc}" opacity="0.45"/><rect width="46" height="16" fill="${pc}" opacity="0.45"/><rect x="28" width="3" height="46" fill="#efe2c8" opacity="0.35"/><rect y="28" width="46" height="3" fill="#efe2c8" opacity="0.35"/>`); break;
    case 'linen': o += pat('ln', 5, 5, `<path d="M0 0.5H5M0.5 0V5" stroke="${pc}" stroke-width="1" opacity="0.18"/>`); break;
    case 'news': o += pat('nw', 16, 16, `<path d="M16 0H0V16" fill="none" stroke="${pc}" stroke-width="0.8" opacity="0.25"/>`); break;
    case 'stripesDiag': o += pat('sd', 14, 14, `<rect width="2" height="14" fill="${pc}" opacity="0.28"/>`, 'patternTransform="rotate(45)"'); break;
    case 'toile':
      o += pat('to', 70, 70, `<g transform="translate(20 22) scale(0.22)" opacity="0.32">${fernArt(pc)}</g><circle cx="55" cy="55" r="2" fill="${pc}" opacity="0.3"/><path d="M45 12 q5 -6 10 0 t10 0" fill="none" stroke="${pc}" opacity="0.25"/>`);
      break;
    case 'scriptMat': {
      for (let yy = 30; yy < ART_H + 30; yy += 34) {
        o += `<text x="${r1(-C.rand() * 60)}" y="${yy}" font-family="'Caveat','Segoe Script',cursive" font-size="28" fill="${pc}" opacity="0.2">${Array(10).fill('with love &amp; gratitude').join('  ')}</text>`;
      }
      break;
    }
    default: break;
  }
  C.defs.push(`<radialGradient id="${C.u}-vg" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${m.vig ?? 0.32}"/></radialGradient>`);
  o += `<rect width="${ART_W}" height="${ART_H}" fill="url(#${C.u}-vg)"/>`;
  if (!C.thumb) o += `<rect width="${ART_W}" height="${ART_H}" filter="url(#${C.u}-gr)"/>`;
  return o;
}

/* ---------- Paper ---------- */

const TEXTURES = {
  cotton: { bf: '0.045', oct: 4, ss: 2.4 },
  fine: { bf: '0.09', oct: 3, ss: 1.3 },
  crumpled: { bf: '0.012', oct: 4, ss: 6.5 },
  linen: { bf: '0.11', oct: 2, ss: 1 },
  smooth: { bf: '0.14', oct: 2, ss: 0.6 },
};

function texFilter(id, kind) {
  const t = TEXTURES[kind] || TEXTURES.cotton;
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${t.bf}" numOctaves="${t.oct}" seed="4" result="n"/>
    <feDiffuseLighting in="n" surfaceScale="${t.ss}" lighting-color="#ffffff" diffuseConstant="1" result="l"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting>
    <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.16" k2="0" k3="0" k4="0"/>
  </filter>`;
}

function paperMarkup(p, C) {
  const { x, y, w, h } = p;
  const clipId = `${C.u}-pc`;
  let o = '';
  if (p.edge === 'none') {
    C.defs.push(`<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`);
    o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${p.c}"/>`;
  } else {
    const shp = shapeEls(p.edge, x, y, w, h, C.rand);
    C.defs.push(`<clipPath id="${clipId}">${shp('')}</clipPath>`);
    if (p.edge === 'feather') {
      const halo = shapeEls('torn', x - 10, y - 10, w + 20, h + 20, C.rand);
      o += `<g filter="url(#${C.u}-bl)" opacity="0.75">${halo(`fill="${p.halo || '#d8a8a8'}"`)}</g>`;
      o += shp(`fill="${p.c}"`);
    } else if (p.edge === 'torn') {
      const core = shapeEls('torn', x - 4, y - 4, w + 8, h + 8, C.rand);
      o += `<g filter="url(#${C.u}-sh)">${core('fill="#fbf8f1"')}</g>`;
      o += shp(`fill="${p.c}"`);
    } else {
      o += `<g filter="url(#${C.u}-sh)">${shp(`fill="${p.c}"`)}</g>`;
    }
  }
  let inner = '';
  if (!C.thumb) {
    C.defs.push(texFilter(`${C.u}-tx`, p.tex));
    inner += `<rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${h + 24}" fill="${p.c}" filter="url(#${C.u}-tx)"/>`;
  }
  if (p.tex === 'linen') {
    C.defs.push(`<pattern id="${C.u}-lw" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0.5H4M0.5 0V4" stroke="#3b2a1a" stroke-width="1" opacity="0.13"/><path d="M0 2.5H4" stroke="#ffffff" stroke-width="0.8" opacity="0.18"/></pattern>`);
    inner += `<rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${h + 24}" fill="url(#${C.u}-lw)"/>`;
  }
  if (p.grid) {
    C.defs.push(`<pattern id="${C.u}-pg" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#8a7a62" stroke-width="0.8" opacity="0.28"/></pattern>`);
    inner += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${C.u}-pg)"/>`;
  }
  if (p.burn) {
    C.defs.push(`<radialGradient id="${C.u}-bn" cx="0.5" cy="0.5" r="0.72"><stop offset="0.6" stop-color="#7a4e24" stop-opacity="0"/><stop offset="1" stop-color="#7a4e24" stop-opacity="0.42"/></radialGradient>`);
    inner += `<rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${h + 24}" fill="url(#${C.u}-bn)"/>`;
  }
  if (!C.thumb) inner += `<rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${h + 24}" filter="url(#${C.u}-gr)" opacity="0.8"/>`;
  o += `<g clip-path="url(#${clipId})">${inner}</g>`;

  const bc = p.bc || '#6b4a35';
  if (p.border === 'inner') o += `<rect x="${x + 16}" y="${y + 16}" width="${w - 32}" height="${h - 32}" fill="none" stroke="${bc}" stroke-width="1.2" opacity="0.42"/>`;
  if (p.border === 'double') {
    o += `<rect x="${x + 14}" y="${y + 14}" width="${w - 28}" height="${h - 28}" fill="none" stroke="${bc}" stroke-width="1.4" opacity="0.5"/>`;
    o += `<rect x="${x + 20}" y="${y + 20}" width="${w - 40}" height="${h - 40}" fill="none" stroke="${bc}" stroke-width="0.8" opacity="0.38"/>`;
  }
  if (p.border === 'gold') {
    o += `<rect x="${x + 18}" y="${y + 18}" width="${w - 36}" height="${h - 36}" fill="none" stroke="${bc}" stroke-width="1.2" opacity="0.7"/>`;
    [[x + 18, y + 18], [x + w - 18, y + 18], [x + 18, y + h - 18], [x + w - 18, y + h - 18]].forEach(([cx, cy]) => {
      o += `<path d="${sparkleD(cx, cy, 7)}" fill="${bc}" opacity="0.85"/>`;
    });
  }
  if (p.border === 'airmail') {
    const rect = `x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" fill="none" stroke-width="7"`;
    o += `<rect ${rect} stroke="#c2313c" stroke-dasharray="22 22" opacity="0.9"/><rect ${rect} stroke="#264b8c" stroke-dasharray="22 22" stroke-dashoffset="22" opacity="0.9"/>`;
  }
  return o;
}

function postmarkMarkup(cx, cy, city, date, col) {
  const label = escXml(String(city || 'HAND-DELIVERED').toUpperCase().slice(0, 18));
  const fs = label.length > 13 ? 6.8 : 8.4;
  let waves = '';
  for (let i = 0; i < 3; i++) waves += wavyRow(cx + 38, cy - 9 + i * 9, 34, 2.6, 8);
  return `<g opacity="0.6" transform="rotate(-12 ${cx} ${cy})">
    <circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="${col}" stroke-width="1.6"/>
    <circle cx="${cx}" cy="${cy}" r="27" fill="none" stroke="${col}" stroke-width="0.9"/>
    <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" font-size="${fs}" letter-spacing="1" fill="${col}">${label}</text>
    <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" font-size="7.4" letter-spacing="0.8" fill="${col}">${escXml(date)}</text>
    <path d="${waves}" fill="none" stroke="${col}" stroke-width="1.3"/>
  </g>`;
}

const DEFAULT_PAD = { t: 72, r: 46, b: 72, l: 48 };

export function writeRectFor(tpl) {
  if (tpl.write) return tpl.write;
  const p = tpl.paper;
  const pad = { ...DEFAULT_PAD, ...(tpl.pad || {}) };
  return { x: p.x + pad.l, y: p.y + pad.t, w: p.w - pad.l - pad.r, h: p.h - pad.t - pad.b };
}

/**
 * Full stationery artwork (mat, under-layers, textured paper, stickers, postmark) as one SVG.
 * The same markup is inlined in the DOM composer and rasterised for the poster export.
 */
export function buildStationerySvg(tpl, { thumb = false, seal, postmark = null, pxW, pxH, className = '' } = {}) {
  const C = { u: `st${++uidSeq}`, n: 0, rand: createRng(hashString(tpl.id)).rand, defs: [], thumb };
  C.defs.push(
    `<filter id="${C.u}-sh" x="-15%" y="-15%" width="130%" height="135%"><feGaussianBlur in="SourceAlpha" stdDeviation="7"/><feOffset dy="7" result="o"/><feComponentTransfer in="o"><feFuncA type="linear" slope="0.38"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    `<filter id="${C.u}-stk" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="d"/><feFlood flood-color="#fffdf7"/><feComposite in2="d" operator="in" result="o"/><feGaussianBlur in="d" stdDeviation="3" result="b"/><feOffset in="b" dx="1" dy="4" result="bo"/><feFlood flood-color="#1a0d08" flood-opacity="0.34"/><feComposite in2="bo" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    `<filter id="${C.u}-drop" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4"/><feOffset dx="1" dy="3" result="o"/><feComponentTransfer in="o"><feFuncA type="linear" slope="0.4"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    `<filter id="${C.u}-bl" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.4"/></filter>`,
    `<filter id="${C.u}-gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.18  0 0 0 0 0.12  0 0 0 0 0.08  0.3 0 0 0 -0.09"/></filter>`,
  );
  const ctx = { seal: seal || { id: 'heart', color: tpl.accentHex || '#8c1722', monogram: 'A & S' } };
  const parts = [
    matMarkup(tpl.mat, C),
    ...(tpl.under || []).map(s => scrapMarkup(s, C)),
    paperMarkup(tpl.paper, C),
    ...(tpl.over || []).map(s => scrapMarkup(s, C)),
    ...(tpl.stickers || []).map(st => stickerMarkup(st, C, ctx)),
  ];
  if (postmark && !thumb) {
    const wr = writeRectFor(tpl);
    const pm = tpl.pm || { x: wr.x + wr.w - 40, y: wr.y + 32 };
    parts.push(postmarkMarkup(pm.x, pm.y, postmark.city, postmark.date, tpl.darkPaper ? '#efe3c8' : '#7a2b2b'));
  }
  const size = pxW ? ` width="${pxW}" height="${pxH}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART_W} ${ART_H}"${size} preserveAspectRatio="xMidYMid slice"${className ? ` class="${className}"` : ''} aria-hidden="true" focusable="false"><defs>${C.defs.join('')}</defs>${parts.join('')}</svg>`;
}
