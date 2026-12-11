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

];
