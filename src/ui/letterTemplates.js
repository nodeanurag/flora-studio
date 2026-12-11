import { SPECIES, WAX_SEALS, LETTER_FONTS, createDefaultLetter } from '../core/spec.js';
import { ART_W, buildStationerySvg, writeRectFor, waxSealInner } from './stationeryArt.js';
import { isSafePhotoDataUrl } from '../core/photo.js';

export const LETTER_CATEGORIES = [
  { id: 'all', name: 'All 22' },
  { id: 'bows', name: 'Bows' },
  { id: 'botanical', name: 'Botanical' },
  { id: 'postcard', name: 'Postcard' },
  { id: 'plaid', name: 'Plaid' },
  { id: 'editorial', name: 'Editorial' },
  { id: 'minimal', name: 'Minimal' },
];

/*
 * Each template is a layered collage on a 600 x 800 artboard:
 * mat -> under-layers (scraps peeking out) -> textured paper -> over-layers -> corner stickers.
 * `pad` insets the writing area from the paper; stickers must stay outside that area.
 */
export const LETTER_TEMPLATES = [
  // Bows & Romance
  {
    id: 'burgundy-cherries', name: 'Burgundy & Cherries', category: 'bows', accentHex: '#961522',
    mat: { c: '#4a0610', c2: '#33030a', p: 'hearts', pc: '#f2b8c4' },
    under: [
      { k: 'newsItalic', x: 250, y: -30, w: 400, h: 330, r: 2, c: '#e6dcc8', e: 'torn' },
      { k: 'newsItalic', x: -40, y: 600, w: 420, h: 240, r: -3, c: '#e6dcc8', e: 'torn', flip: true },
    ],
    paper: { x: 64, y: 118, w: 416, h: 600, edge: 'torn', tex: 'cotton', c: '#e3d6be' },
    stickers: [
      { k: 'bow', x: 78, y: 148, s: 1, r: -14, c: '#8e101d' },
      { k: 'heartsTag', x: 272, y: 116, s: 0.9 },
      { k: 'cherries', x: 432, y: 650, s: 0.82, r: 8 },
      { k: 'heartsTag', x: 352, y: 724, s: 0.9, r: -2 },
      { k: 'bow', x: 506, y: 714, s: 0.52, r: 10, c: '#b0182a' },
    ],
    pad: { t: 74, r: 40, b: 112, l: 46 },
  },
  {
    id: 'satin-deckle', name: 'Crimson Satin & Deckle', category: 'bows', accentHex: '#9e1320',
    mat: { c: '#6b0e17', c2: '#4d0910' },
    paper: { x: 40, y: 72, w: 520, h: 686, edge: 'feather', tex: 'cotton', c: '#ede4d0', halo: '#d9a3a6' },
    stickers: [{ k: 'bow', x: 300, y: 82, s: 1.12, c: '#8a1220' }],
    pad: { t: 100, r: 54, b: 58, l: 54 },
  },
  {
    id: 'burgundy-vine', name: 'Burgundy Vine & Bow', category: 'bows', accentHex: '#b31f3a',
    mat: { c: '#560c16', p: 'dots', pc: '#e7a1ad' },
    under: [{ k: 'script', x: 34, y: 96, w: 232, h: 620, r: -4, c: '#f3ece0', text: 'my darling,' }],
    paper: { x: 98, y: 70, w: 440, h: 668, edge: 'rounded', tex: 'fine', c: '#f2eadb' },
    stickers: [
      { k: 'tape', x: 476, y: 76, s: 0.8, r: 24, c: '#e9c6c9' },
      { k: 'bow', x: 112, y: 92, s: 0.78, r: -18, c: '#a3182b' },
      { k: 'roseSprig', x: 502, y: 692, s: 1, r: -10 },
    ],
    pad: { t: 82, r: 44, b: 100, l: 48 },
  },
  {
    id: 'sakura-pearl', name: 'Sakura & Pearl Lace', category: 'bows', accentHex: '#e38ca8',
    mat: { c: '#f6dbe4', p: 'gingham', pc: '#eeb0c2', vig: 0.12 },
    under: [{ k: 'lace', x: 20, y: 18, w: 270, h: 270, c: '#fffafc' }],
    paper: { x: 70, y: 82, w: 460, h: 650, edge: 'rounded', tex: 'fine', c: '#fdf7f8', border: 'double', bc: '#e59ab2' },
    stickers: [
      { k: 'sakura', x: 98, y: 102, s: 1, r: -8 },
      { k: 'sakura', x: 498, y: 704, s: 0.9, r: 170 },
    ],
    pad: { t: 88, r: 50, b: 92, l: 52 },
  },

  // Botanical & Pressed
  {
    id: 'white-lily-news', name: 'White Lily & Newsprint', category: 'botanical', accentHex: '#849678',
    mat: { c: '#d2c9b8', p: 'news', pc: '#8f8576', vig: 0.16 },
    under: [
      { k: 'newsColumns', x: 16, y: 22, w: 330, h: 420, r: -5, c: '#ece6d8', e: 'torn' },
      { k: 'newsColumns', x: 288, y: 428, w: 300, h: 350, r: 4, c: '#e8e1d1', e: 'torn', cols: 3 },
    ],
    paper: { x: 72, y: 84, w: 456, h: 640, edge: 'clean', tex: 'fine', c: '#f7f3e9' },
    stickers: [
      { k: 'tape', x: 300, y: 84, s: 0.9, r: -3, c: '#d8cfbd' },
      { k: 'lily', x: 100, y: 118, s: 1, r: -20 },
      { k: 'lily', x: 498, y: 690, s: 0.85, r: 150 },
    ],
    pad: { t: 92, r: 46, b: 94, l: 58 },
  },
  {
    id: 'espresso-monarch', name: 'Espresso & Monarch', category: 'botanical', accentHex: '#c76c2a',
    mat: { c: '#3d281e', c2: '#2a1a12' },
    under: [
      { k: 'postcard', x: 330, y: 22, w: 250, h: 180, r: 7, c: '#e8dcc3' },
      { k: 'script', x: 18, y: 520, w: 262, h: 262, r: -6, c: '#e4d3b0', text: 'mon amour', e: 'torn' },
    ],
    paper: { x: 60, y: 92, w: 470, h: 640, edge: 'torn', tex: 'cotton', c: '#efe6d4', border: 'inner', bc: '#7a5a3e' },
    stickers: [
      { k: 'stamp', x: 108, y: 120, s: 0.72, r: -8, c: '#9b4a24' },
      { k: 'butterfly', x: 502, y: 120, s: 0.9, r: 14, c: '#c96828' },
      { k: 'fern', x: 84, y: 700, s: 0.95, r: -25, c: '#6f784c' },
    ],
    pad: { t: 92, r: 64, b: 98, l: 50 },
    pm: { x: 420, y: 196 },
  },
  {
    id: 'olive-herbarium', name: 'Olive Herbarium', category: 'botanical', accentHex: '#4f5d38', defaultFooter: 'SPECIMEN FOLIO',
    mat: { c: '#8e896b', p: 'linen', pc: '#5b573f' },
    under: [{ k: 'grid', x: 36, y: 40, w: 528, h: 720, r: -2, c: '#ece6d2' }],
    paper: { x: 72, y: 78, w: 456, h: 646, edge: 'clean', tex: 'fine', c: '#ddd5bd', border: 'inner', bc: '#4f5d38' },
    stickers: [
      { k: 'tape', x: 116, y: 84, s: 0.7, r: -38, c: '#cfc7a2' },
      { k: 'tape', x: 484, y: 84, s: 0.7, r: 38, c: '#cfc7a2' },
      { k: 'fern', x: 112, y: 150, s: 1.25, r: -30, c: '#55673d' },
      { k: 'label', x: 440, y: 694, lines: ['PRESSED FLORA', 'No. 0214'], s: 0.8, r: -2, bg: '#efe8d2', fg: '#3b4a2a' },
    ],
    pad: { t: 98, r: 46, b: 104, l: 64 },
  },
  {
    id: 'mauve-babys', name: "Mauve Bow & Baby's Breath", category: 'botanical', accentHex: '#a97e87',
    mat: { c: '#dcc1c6', p: 'gingham', pc: '#b88f97', vig: 0.14 },
    under: [{ k: 'script', x: 330, y: 470, w: 270, h: 330, r: 4, c: '#f6efe9', text: 'with love', ink: '#6d4c55' }],
    paper: { x: 64, y: 80, w: 452, h: 652, edge: 'deckle', tex: 'cotton', c: '#f5ece8' },
    stickers: [
      { k: 'bow', x: 94, y: 104, s: 0.8, r: -16, c: '#a97e87' },
      { k: 'babys', x: 100, y: 690, s: 1.05, r: 10 },
    ],
    pad: { t: 84, r: 44, b: 98, l: 52 },
  },
  {
    id: 'prussian-cyanotype', name: 'Prussian Cyanotype', category: 'botanical', accentHex: '#1d5da8', defaultFooter: 'CYANOTYPE · BOTANICAL PRINT',
    mat: { c: '#0e3b77', c2: '#0a2d5c', p: 'dots', pc: '#5d8fd0' },
    under: [{ k: 'cyanotype', x: 328, y: 440, w: 262, h: 340, r: 5, c: '#1d4f91' }],
    paper: { x: 56, y: 62, w: 470, h: 660, edge: 'stamp', tex: 'fine', c: '#f4f2ea' },
    stickers: [
      { k: 'tape', x: 122, y: 64, s: 0.8, r: -12, c: '#b9cde6' },
      { k: 'stamp', x: 524, y: 100, s: 0.8, r: 6, c: '#1d5da8' },
    ],
    pad: { t: 78, r: 46, b: 62, l: 48 },
  },

  // Vintage Postcard & Mail
  {
    id: 'favorite-postcard', name: 'Favorite Person Card', category: 'postcard', accentHex: '#a31c29',
    mat: { c: '#e6dccd', vig: 0.1 },
    paper: { x: 0, y: 0, w: 600, h: 800, edge: 'none', tex: 'cotton', c: '#e9dfd1' },
    over: [
      { k: 'postcard', x: -24, y: -12, w: 310, h: 176, r: -3, c: '#e2d6bf', e: 'torn' },
      { k: 'script', x: 440, y: 560, w: 200, h: 280, c: '#efe1c3', text: 'yours, always', e: 'torn', fs: 26 },
    ],
    stickers: [
      { k: 'favTitle', x: 158, y: 74, s: 0.9, r: -2 },
      { k: 'camera', x: 70, y: 160, s: 0.7, r: -4 },
      { k: 'seal', x: 336, y: 52, s: 0.9, r: 8 },
      { k: 'heart', x: 520, y: 44, s: 0.62, r: 8 },
      { k: 'heart', x: 474, y: 96, s: 0.55, r: -10 },
      { k: 'heart', x: 528, y: 142, s: 0.6, r: 12 },
      { k: 'heart', x: 482, y: 192, s: 0.52, r: -6 },
      { k: 'envelopeMini', x: 104, y: 722, s: 0.95, r: -9 },
      { k: 'roses', x: 300, y: 712, s: 1.05 },
      { k: 'vinyl', x: 448, y: 712, s: 0.9 },
    ],
    write: { x: 60, y: 236, w: 400, h: 400 },
  },
  {
    id: 'antique-watch', name: 'Antique Watch & Roses', category: 'postcard', accentHex: '#8d2431',
    mat: { c: '#b39876', p: 'stripesDiag', pc: '#7a5f3e' },
    under: [
      { k: 'postcard', x: 18, y: 18, w: 280, h: 190, r: -8, c: '#e0d2b4' },
      { k: 'postcard', x: 320, y: 600, w: 280, h: 190, r: 6, c: '#d9c8a6' },
    ],
    paper: { x: 70, y: 88, w: 460, h: 638, edge: 'torn', tex: 'cotton', c: '#e6d7ba', burn: true },
    stickers: [
      { k: 'butterfly', x: 502, y: 120, s: 0.75, r: 18, c: '#be893c' },
      { k: 'watch', x: 100, y: 690, s: 1, r: -12 },
      { k: 'roseSprig', x: 518, y: 702, s: 0.8, r: -30, c: '#9c2b3c' },
    ],
    pad: { t: 86, r: 58, b: 112, l: 52 },
  },
  {
    id: 'par-avion', name: 'Par Avion Airmail', category: 'postcard', accentHex: '#c2313c',
    mat: { c: '#ded7c7', p: 'linen', pc: '#8e8470', vig: 0.14 },
    under: [{ k: 'airmail', x: 24, y: 36, w: 540, h: 360, r: -4 }],
    paper: { x: 70, y: 120, w: 460, h: 630, edge: 'clean', tex: 'smooth', c: '#f8f5ec', border: 'airmail' },
    stickers: [
      { k: 'label', x: 196, y: 150, lines: ['PAR AVION'], s: 0.8, r: -3, bg: '#264b8c', fg: '#f7f3e8' },
      { k: 'stamp', x: 470, y: 176, s: 0.8, r: 5, c: '#c2313c' },
    ],
    pad: { t: 112, r: 50, b: 56, l: 52 },
    pm: { x: 438, y: 200 },
  },
  {
    id: 'french-toile', name: 'French Toile & Music', category: 'postcard', accentHex: '#35517a',
    mat: { c: '#cad3df', p: 'toile', pc: '#35517a', vig: 0.16 },
    under: [{ k: 'music', x: 340, y: 22, w: 240, h: 330, r: 6, c: '#f1ece0' }],
    paper: { x: 60, y: 78, w: 470, h: 658, edge: 'clean', tex: 'fine', c: '#f6f2e8', border: 'double', bc: '#35517a' },
    stickers: [
      { k: 'tape', x: 112, y: 82, s: 0.75, r: -30, c: '#c9d4e6' },
      { k: 'butterfly', x: 506, y: 112, s: 0.8, r: 16, c: '#3c5884' },
    ],
    pad: { t: 88, r: 60, b: 64, l: 56 },
  },

  // Cozy Scrapbook & Plaid
  {
    id: 'oxblood-gingham', name: 'Oxblood Gingham & Pin', category: 'plaid', accentHex: '#a81c24',
    mat: { c: '#3a0509', vig: 0.28 },
    under: [
      { k: 'gingham', x: 44, y: 96, w: 354, h: 444, c: '#fbf4ea', pc: '#b3202b' },
      { k: 'script', x: 236, y: 336, w: 292, h: 414, c: '#e2c48c', text: 'I love you.', ink: '#2b1a10' },
    ],
    paper: { x: 80, y: 118, w: 408, h: 582, edge: 'clean', tex: 'cotton', c: '#efe1ba' },
    stickers: [
      { k: 'pin', x: 92, y: 100, s: 1, r: -28 },
      { k: 'label', x: 346, y: 690, lines: ['I love you,', 'forever and always'], s: 0.82, bg: '#a68a68', fg: '#1e140e' },
      { k: 'thumbHeart', x: 478, y: 692, s: 0.9, r: -8 },
    ],
    pad: { t: 62, r: 40, b: 82, l: 44 },
  },
  {
    id: 'crimson-gingham-lily', name: 'Crimson Plaid & Lily', category: 'plaid', accentHex: '#961224',
    mat: { c: '#4a0810', p: 'dots', pc: '#9a3240' },
    under: [{ k: 'gingham', x: 330, y: 26, w: 250, h: 300, r: 6, c: '#fbf4ea', pc: '#b3202b' }],
    paper: { x: 60, y: 86, w: 460, h: 650, edge: 'clean', tex: 'cotton', c: '#f3ead6' },
    stickers: [
      { k: 'pin', x: 86, y: 74, s: 0.9, r: -30 },
      { k: 'bow', x: 498, y: 104, s: 0.68, r: 14, c: '#961224' },
      { k: 'lily', x: 490, y: 692, s: 0.95, r: 150 },
    ],
    pad: { t: 74, r: 58, b: 100, l: 48 },
  },
  {
    id: 'tartan-grid', name: 'Tartan & Graph Grid', category: 'plaid', accentHex: '#8f1b2e',
    mat: { c: '#8a6648', p: 'tartan', pc: '#5e4330' },
    paper: { x: 64, y: 82, w: 470, h: 650, edge: 'clean', tex: 'smooth', c: '#f5f0e3', grid: true },
    stickers: [
      { k: 'tape', x: 300, y: 84, s: 1, r: -2, c: '#d9b48a' },
      { k: 'clip', x: 104, y: 96, s: 0.8, r: -6 },
      { k: 'roseSprig', x: 506, y: 692, s: 0.9, r: -20, c: '#8f1b2e' },
    ],
    pad: { t: 76, r: 48, b: 100, l: 52 },
  },
  {
    id: 'newsprint-kittens', name: 'Newsprint & Kittens', category: 'plaid', accentHex: '#4c7394',
    mat: { c: '#2c4752', vig: 0.2 },
    under: [{ k: 'newsColumns', x: 8, y: 8, w: 584, h: 500, c: '#e9e4da', e: 'torn' }],
    paper: { x: 36, y: 46, w: 500, h: 660, edge: 'torn', tex: 'cotton', c: '#efebe3' },
    over: [{ k: 'postcard', x: 360, y: 580, w: 250, h: 230, r: -2, c: '#d9d3c3', e: 'torn' }],
    stickers: [
      { k: 'star', x: 72, y: 60, s: 0.9, r: -10, c: '#3c5a86' },
      { k: 'star', x: 40, y: 134, s: 0.62, r: 14, c: '#6c8fbf' },
      { k: 'kittens', x: 118, y: 704, s: 1.15 },
    ],
    pad: { t: 76, r: 44, b: 152, l: 64 },
  },

  // Dark Editorial & Night
  {
    id: 'crumpled-crimson', name: 'Crumpled Crimson', category: 'editorial', accentHex: '#f3dec8', darkPaper: true,
    mat: { c: '#c8b7a2', p: 'linen', pc: '#7d6b54', vig: 0.18 },
    paper: { x: 64, y: 78, w: 470, h: 650, edge: 'deckle', tex: 'crumpled', c: '#5c121c' },
    stickers: [
      { k: 'tape', x: 482, y: 82, s: 0.8, r: 28, c: '#e7d9c6' },
      { k: 'pin', x: 94, y: 82, s: 0.9, r: -24 },
      { k: 'lily', x: 500, y: 692, s: 0.9, r: 150, c: '#f2e0ae' },
    ],
    pad: { t: 78, r: 48, b: 100, l: 50 },
  },
  {
    id: 'starlit-midnight', name: 'Starlit Night & Gold', category: 'editorial', accentHex: '#e6c88a', darkPaper: true,
    mat: { c: '#0d101b', p: 'stars', pc: '#e6c88a' },
    paper: { x: 60, y: 72, w: 480, h: 660, edge: 'clean', tex: 'fine', c: '#1a2031', border: 'gold', bc: '#d9b872' },
    stickers: [
      { k: 'moon', x: 492, y: 112, s: 0.9, r: -8 },
      { k: 'butterfly', x: 100, y: 700, s: 0.7, r: -14, c: '#d4b46a' },
    ],
    pad: { t: 90, r: 62, b: 88, l: 58 },
  },

  // Minimal Handmade
  {
    id: 'burlap-stars', name: 'Burlap & Crimson Stars', category: 'minimal', accentHex: '#8a2321',
    mat: { c: '#7e1c23', c2: '#a5393f' },
    under: [{ k: 'script', x: 20, y: 46, w: 460, h: 710, c: '#f1ede4', text: "je t'aime", ink: '#3a2a22' }],
    paper: { x: 52, y: 70, w: 470, h: 660, edge: 'clean', tex: 'linen', c: '#d8cab6' },
    stickers: [
      { k: 'star', x: 62, y: 74, s: 1, r: -14, c: '#8a2321' },
      { k: 'star', x: 150, y: 62, s: 0.8, r: 12, c: '#8a2321' },
      { k: 'star', x: 62, y: 170, s: 0.85, r: 6, c: '#8a2321' },
      { k: 'star', x: 520, y: 664, s: 0.9, r: 10, c: '#8a2321' },
      { k: 'star', x: 430, y: 742, s: 0.8, r: -10, c: '#8a2321' },
      { k: 'star', x: 540, y: 752, s: 1, r: 20, c: '#8a2321' },
    ],
    pad: { t: 122, r: 44, b: 112, l: 62 },
  },
  {
    id: 'paperclip-kraft', name: 'Paperclip & Kraft', category: 'minimal', accentHex: '#8b6f47', defaultFooter: 'there is beauty in small things',
    mat: { c: '#bfa587', p: 'scriptMat', pc: '#5e4630', vig: 0.16 },
    under: [{ k: 'kraftTag', x: 380, y: 30, w: 190, h: 250, r: 9, c: '#a98454' }],
    paper: { x: 60, y: 80, w: 470, h: 650, edge: 'deckle', tex: 'cotton', c: '#f4eee1' },
    stickers: [
      { k: 'clip', x: 472, y: 86, s: 1, r: 4 },
      { k: 'lily', x: 94, y: 690, s: 0.9, r: 20, c: '#ffffff' },
    ],
    pad: { t: 86, r: 52, b: 98, l: 50 },
  },
  {
    id: 'matcha-wax', name: 'Matcha Linen & Seal', category: 'minimal', accentHex: '#5b6e50',
    mat: { c: '#cfdac9', p: 'linen', pc: '#6d7f63', vig: 0.14 },
    paper: { x: 64, y: 76, w: 470, h: 652, edge: 'feather', tex: 'cotton', c: '#f7f4ec', halo: '#b8c7ad' },
    stickers: [
      { k: 'tape', x: 300, y: 78, s: 0.85, r: -2, c: '#c8d6bd' },
      { k: 'fern', x: 98, y: 690, s: 1, r: 20, c: '#5c7250' },
      { k: 'seal', x: 488, y: 700, s: 0.8, r: -6 },
    ],
    pad: { t: 80, r: 50, b: 112, l: 52 },
  },
].map(t => ({ ...t, matHex: t.mat.c, paperHex: t.paper.c }));

export const LETTER_TEMPLATES_BY_ID = Object.fromEntries(LETTER_TEMPLATES.map(t => [t.id, t]));

export function resolveTemplate(id) {
  return LETTER_TEMPLATES_BY_ID[id] || LETTER_TEMPLATES_BY_ID['burgundy-cherries'];
}

export function createWaxSealSvg(sealId = 'heart', color = '#8c1722', monogram = 'A & S', cls = 'lt-seal') {
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${waxSealInner(sealId, color, monogram)}</svg>`;
}

/* ---------- Ink contrast ---------- */

function luminance(hex) {
  const n = parseInt(String(hex || '#000').replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const lin = v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const MIN_INK_CONTRAST = 4.5;

export function inkWorksOn(hex, tpl) {
  return contrastRatio(hex, tpl.paperHex) >= MIN_INK_CONTRAST;
}

/** The ink actually used on the page: the chosen ink, or a readable fallback if it is too faint on this paper. */
export function resolveInk(letter, tpl) {
  const want = letter.ink || '#2c1d18';
  if (inkWorksOn(want, tpl)) return want;
  return tpl.darkPaper ? '#f4ead6' : '#1f1612';
}

function hexToRgba(hex, a) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ---------- Shared art inputs ---------- */

function sealFor(letter, tpl) {
  const sealSpec = WAX_SEALS[letter.seal] || WAX_SEALS.heart;
  return { id: sealSpec.id, color: letter.sealColor || tpl.accentHex || sealSpec.color, monogram: letter.monogram || 'A & S' };
}

function postmarkFor(letter) {
  if (!letter.postmark) return null;
  const date = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase();
  return { city: letter.postmarkCity || 'HAND-DELIVERED', date };
}

function headerFor(letter, tpl) { return letter.headerText || tpl.defaultHeader || ''; }
function footerFor(letter, tpl) { return letter.footerText || tpl.defaultFooter || ''; }

export function buildTemplateThumb(tpl, letter = {}) {
  return buildStationerySvg(tpl, { thumb: true, seal: sealFor(letter, tpl) });
}

/* ---------- DOM: write directly on the paper ---------- */

/** Shrinks the handwriting (and its ruling) until a long letter fits the page, down to a readable floor. */
function fitReadingText(card) {
  const body = card.querySelector('.lt-body');
  if (!body || typeof ResizeObserver === 'undefined') return;
  let lastW = 0;
  const fit = () => {
    if (!card.isConnected) return;
    if (!body.clientHeight) return;
    let k = 1;
    card.style.setProperty('--lt-k', '1');
    while (k > 0.7 && body.scrollHeight > body.clientHeight + 1) {
      k -= 0.04;
      card.style.setProperty('--lt-k', k.toFixed(2));
    }
  };
  // Web fonts load lazily on first use, so the first fit may run against a wider fallback face.
  const onFonts = () => {
    if (!card.isConnected) { document.fonts.removeEventListener('loadingdone', onFonts); return; }
    fit();
  };
  document.fonts?.addEventListener('loadingdone', onFonts);
  const ro = new ResizeObserver(entries => {
    if (!card.isConnected) { ro.disconnect(); document.fonts?.removeEventListener('loadingdone', onFonts); return; }
    const w = Math.round(entries[0].contentRect.width);
    if (w && w !== lastW) { lastW = w; fit(); }
  });
  ro.observe(card);
  document.fonts?.ready.then(fit);
}

/** Builds the editable (readOnly=false) or keepsake (readOnly=true) letter card inside container. */
export function renderLetterSheetDOM(container, { letter, readOnly = false, onEdit }) {
  const tpl = resolveTemplate(letter.template);
  const font = LETTER_FONTS[letter.font] || LETTER_FONTS.script;
  const ink = resolveInk(letter, tpl);
  const wr = writeRectFor(tpl);
  const headerVal = headerFor(letter, tpl);
  const footerVal = footerFor(letter, tpl);
  const ruling = letter.ruling || 'none';

  container.replaceChildren();
  const card = document.createElement('div');
  card.className = `lt-card ${readOnly ? 'is-reading' : 'is-composing'} rule-${ruling}${tpl.darkPaper ? ' is-dark-paper' : ''}${letter.postmark ? ' has-postmark' : ''}`;
  card.style.setProperty('--lt-ink', ink);
  card.style.setProperty('--lt-font', font.css);
  card.style.setProperty('--lt-font-style', font.style || 'normal');
  card.style.setProperty('--lt-font-weight', font.weight || '400');
  card.style.setProperty('--lt-fs', String(font.sizeU || 22));
  card.style.setProperty('--lt-lh', String(font.lhU || 36));

  const art = document.createElement('div');
  art.className = 'lt-art';
  art.innerHTML = buildStationerySvg(tpl, { seal: sealFor(letter, tpl), postmark: postmarkFor(letter) });

  const writing = document.createElement('div');
  writing.className = 'lt-writing';
  writing.style.left = `${(wr.x / ART_W) * 100}%`;
  writing.style.top = `${(wr.y / 800) * 100}%`;
  writing.style.width = `${(wr.w / ART_W) * 100}%`;
  writing.style.height = `${(wr.h / 800) * 100}%`;

  const field = (tag, cls, { value, placeholder, maxLength, key, label }) => {
    if (readOnly) {
      const d = document.createElement('div');
      d.className = cls;
      d.textContent = value;
      return d;
    }
    const inp = document.createElement(tag);
    inp.className = `${cls} lt-field is-editable`;
    if (tag === 'input') inp.type = 'text';
    inp.maxLength = maxLength;
    inp.placeholder = placeholder;
    inp.value = value;
    inp.spellcheck = true;
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', e => onEdit?.(key, e.target.value));
    return inp;
  };

  if (headerVal) {
    writing.append(field('input', 'lt-header', { value: headerVal, placeholder: 'Title', maxLength: 60, key: 'headerText', label: 'Letter title' }));
  }
  if (!readOnly || letter.to) {
    writing.append(field('input', 'lt-to', { value: letter.to || '', placeholder: 'Dear…', maxLength: 80, key: 'to', label: 'Greeting' }));
  }
  writing.append(field('textarea', 'lt-body', {
    value: readOnly ? (letter.body || 'With love, folded inside these blooms.') : (letter.body || ''),
    placeholder: 'Write your letter right here on the page…',
    maxLength: 4000,
    key: 'body',
    label: 'Letter',
  }));
  if (!readOnly || letter.from) {
    writing.append(field('input', 'lt-from', { value: letter.from || '', placeholder: 'With love, your name', maxLength: 80, key: 'from', label: 'Sign-off' }));
  }
  if (footerVal) {
    const f = document.createElement('div');
    f.className = 'lt-footer';
    f.textContent = footerVal;
    writing.append(f);
  }

  card.append(art, writing);
  container.append(card);
  const hasPhoto = isSafePhotoDataUrl(letter.photo);
  container.classList.toggle('has-photo', hasPhoto);
  if (hasPhoto) container.append(buildPolaroid(letter.photo, letter.photoCaption, 'lt-polaroid'));
  if (readOnly) fitReadingText(card);
  return { card, tpl };
}

/** A taped instant-photo print; the sheet clips its overflow, so it sits beside the card. */
export function buildPolaroid(src, caption = '', cls = 'lt-polaroid') {
  const fig = document.createElement('figure');
  fig.className = cls;
  const tape = document.createElement('span');
  tape.className = 'polaroid-tape';
  tape.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.src = src;
  img.alt = caption || 'A photo from the sender';
  img.decoding = 'async';
  fig.append(tape, img);
  if (caption) {
    const cap = document.createElement('figcaption');
    cap.textContent = caption;
    fig.append(cap);
  }
  return fig;
}

/* ---------- Canvas: keepsake poster ---------- */

async function loadSvgImage(svg) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  return img;
}

function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    if (!para.trim()) { out.push(''); continue; }
    let line = '';
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > maxW) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

/** Paints the letter card (artwork + text) into a 3:4 rect; body text shrinks to fit the page. */
export async function drawLetterCardToCanvas(ctx, x, y, w, letter) {
  const tpl = resolveTemplate(letter.template);
  const h = Math.round(w * 4 / 3);
  const s = w / ART_W;
  const svg = buildStationerySvg(tpl, { seal: sealFor(letter, tpl), postmark: postmarkFor(letter), pxW: w, pxH: h });
  const img = await loadSvgImage(svg);

  const font = LETTER_FONTS[letter.font] || LETTER_FONTS.script;
  const ital = font.style === 'italic' ? 'italic ' : '';
  const fontStr = px => `${ital}${font.weight || 400} ${px.toFixed(1)}px ${font.css}`;
  try {
    await Promise.all([document.fonts.load(fontStr(30)), document.fonts.load("italic 600 20px 'Cormorant Garamond'")]);
  } catch {}

  ctx.save();
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, 10 * s) : ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x, y, w, h);

  const ink = resolveInk(letter, tpl);
  const wr = writeRectFor(tpl);
  const wx = x + wr.x * s, wy = y + wr.y * s, ww = wr.w * s, wh = wr.h * s;
  const fs = (font.sizeU || 22) * s;
  const lh = (font.lhU || 36) * s;
  const pad = 4 * s;
  const header = headerFor(letter, tpl);
  const footer = footerFor(letter, tpl);
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';

  let cy = wy;
  if (header) {
    ctx.font = `italic 600 ${(19 * s).toFixed(1)}px 'Cormorant Garamond', Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.8;
    ctx.fillText(header, wx + ww / 2, cy + 19 * s, ww);
    ctx.globalAlpha = 1;
    cy += 32 * s;
  }
  if (letter.to) {
    ctx.font = fontStr(fs * 1.12);
    ctx.textAlign = 'left';
    ctx.fillText(letter.to, wx + pad, cy + lh * 0.74, ww - (letter.postmark ? 84 * s : pad * 2));
    cy += lh;
  }

  const footerH = footer ? 26 * s : 0;
  const fromH = letter.from ? lh + 4 * s : 0;
  const bodyTop = cy;
  const bodyBottom = wy + wh - fromH - footerH;
  const body = letter.body || 'With love, folded inside these blooms.';
  let k = 1;
  let lines = [];
  for (; k >= 0.6; k -= 0.05) {
    ctx.font = fontStr(fs * k);
    lines = wrapLines(ctx, body, ww - pad * 2);
    if (lines.length * lh * k <= bodyBottom - bodyTop) break;
  }
  k = Math.max(k, 0.6);
  ctx.font = fontStr(fs * k);
  const blh = lh * k;
  const rows = Math.max(1, Math.floor((bodyBottom - bodyTop) / blh));

  if (letter.ruling === 'lines') {
    ctx.strokeStyle = hexToRgba(ink, 0.22);
    ctx.lineWidth = Math.max(1, s);
    for (let r = 1; r <= rows; r++) {
      const ly = Math.round(bodyTop + r * blh) - 0.5;
      ctx.beginPath();
      ctx.moveTo(wx, ly);
      ctx.lineTo(wx + ww, ly);
      ctx.stroke();
    }
  } else if (letter.ruling === 'grid') {
    ctx.fillStyle = hexToRgba(ink, 0.34);
    for (let r = 1; r <= rows; r++) {
      for (let gx = wx + blh / 2; gx < wx + ww; gx += blh) {
        ctx.beginPath();
        ctx.arc(gx, bodyTop + r * blh, 1.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = ink;
  }

  ctx.textAlign = 'left';
  lines.slice(0, rows).forEach((ln, i) => {
    let t = ln;
    if (i === rows - 1 && lines.length > rows) t = `${ln.replace(/\s*\S*$/, '')}…`;
    ctx.fillText(t, wx + pad, bodyTop + i * blh + blh * 0.74);
  });

  if (letter.from) {
    ctx.font = fontStr(fs * 1.06);
    ctx.textAlign = 'right';
    ctx.fillText(letter.from, wx + ww - pad, wy + wh - footerH - lh * 0.26, ww);
  }
  if (footer) {
    ctx.font = `600 ${(12.5 * s).toFixed(1)}px 'Cormorant Garamond', Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.62;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(2.2 * s).toFixed(1)}px`;
    ctx.fillText(footer.toUpperCase(), wx + ww / 2, wy + wh - 6 * s, ww);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawImageCoverCrop(ctx, src, dx, dy, dw, dh) {
  const sw = src.width || 1, sh = src.height || 1;
  const sAsp = sw / sh, dAsp = dw / dh;
  let sx = 0, sy = 0, cw = sw, ch = sh;
  if (sAsp > dAsp) {
    cw = Math.round(sh * dAsp);
    sx = Math.round((sw - cw) * 0.5);
  } else {
    ch = Math.round(sw / dAsp);
    sy = Math.round((sh - ch) * 0.5);
  }
  ctx.drawImage(src, sx, sy, cw, ch, dx, dy, dw, dh);
}

async function drawPolaroidToCanvas(ctx, src, caption, x, y, w, angle) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const pad = w * 0.06;
  const capH = w * 0.2;
  const iw = w - pad * 2;
  const h = pad + iw + capH;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fbf8f1';
  ctx.fillRect(0, 0, w, h);
  ctx.shadowColor = 'transparent';
  drawImageCoverCrop(ctx, img, pad, pad, iw, iw);
  if (caption) {
    ctx.fillStyle = '#3b2c24';
    ctx.font = `600 ${(w * 0.085).toFixed(1)}px Caveat, 'Segoe Script', cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, w / 2, pad + iw + capH / 2, iw);
  }
  ctx.fillStyle = 'rgba(236, 226, 196, 0.78)';
  ctx.translate(w / 2, 0);
  ctx.rotate(0.05);
  ctx.fillRect(-w * 0.18, -w * 0.05, w * 0.36, w * 0.1);
  ctx.restore();
}

/** Exports a framed bouquet + letter side-by-side poster PNG. */
export async function exportKeepsakePosterPng(bouquetCanvas, spec, onToast) {
  const lt = spec.letter || createDefaultLetter();
  const tpl = resolveTemplate(lt.template);
  const W = 1600, H = 1020;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  const isLightStage = ['paper', 'pressed', 'riso', 'plate'].includes(spec.style);
  const bg = isLightStage ? '#f5efe3' : '#0b0c12';
  const textCol = isLightStage ? '#2f2520' : '#f0ebe3';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = isLightStage ? 'rgba(47,37,32,0.14)' : 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, W - 52, H - 52);

  // The bouquet canvas is only centred for this synchronous call, so copy it before any await.
  const bx = 60, by = 64, bw = 800, bh = 840;
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();
  ctx.fillStyle = isLightStage ? '#f5efe3' : '#050508';
  ctx.fillRect(bx, by, bw, bh);
  drawImageCoverCrop(ctx, bouquetCanvas, bx, by, bw, bh);
  ctx.restore();
  ctx.strokeStyle = isLightStage ? 'rgba(47,37,32,0.16)' : 'rgba(255,255,255,0.12)';
  ctx.strokeRect(bx, by, bw, bh);

  const uniqueLatin = [...new Set(spec.slots.map(sl => SPECIES[sl.species]?.latin).filter(Boolean))];
  ctx.fillStyle = textCol;
  ctx.globalAlpha = 0.72;
  ctx.font = 'italic 500 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Flora Studio Keepsake  ·  ${uniqueLatin.slice(0, 4).join(' · ')}`, 60, 956);
  ctx.textAlign = 'right';
  ctx.font = '12px ui-monospace, monospace';
  ctx.fillText(tpl.name.toUpperCase(), 1540, 954);
  ctx.globalAlpha = 1;

  try {
    await drawLetterCardToCanvas(ctx, 910, 64, 630, lt);
    if (isSafePhotoDataUrl(lt.photo)) await drawPolaroidToCanvas(ctx, lt.photo, lt.photoCaption, 96, 610, 250, -0.07);
    const blob = await new Promise((resolve, reject) => cv.toBlob(b => (b ? resolve(b) : reject(new Error('empty'))), 'image/png'));
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `bouquet-letter-${tpl.id}.png`;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    onToast?.(`Saved bouquet-letter-${tpl.id}.png`);
  } catch (err) {
    console.warn('Poster export failed', err);
    onToast?.('Could not save the poster in this browser');
  }
}
