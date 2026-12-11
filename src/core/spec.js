import { clamp, hashString } from './math.js';
import { isSafePhotoDataUrl, photoFromLinkParts, photoToLinkParts } from './photo.js';

export const SPECIES = {
  lily: { id: 'lily', name: 'Oriental Lily', latin: 'Lilium orientalis', baseScale: 0.76 },
  peony: { id: 'peony', name: 'Ruffled Peony', latin: 'Paeonia lactiflora', baseScale: 0.54 },
  rose: { id: 'rose', name: 'Garden Rose', latin: 'Rosa hybrida', baseScale: 0.48 },
  iris: { id: 'iris', name: 'Royal Iris', latin: 'Iris germanica', baseScale: 0.68 },
  dahlia: { id: 'dahlia', name: 'Dahlia Burst', latin: 'Dahlia pinnata', baseScale: 0.52 },
  anemone: { id: 'anemone', name: 'Pearl Anemone', latin: 'Anemone coronaria', baseScale: 0.52 },
  orchid: { id: 'orchid', name: 'Moth Orchid', latin: 'Phalaenopsis', baseScale: 0.62 },
  tulip: { id: 'tulip', name: 'Garden Tulip', latin: 'Tulipa gesneriana', baseScale: 0.68 },
  sunflower: { id: 'sunflower', name: 'Sunflower', latin: 'Helianthus annuus', baseScale: 0.64 },
};

export const SPECIES_LIST = Object.values(SPECIES);

export const COLOR_THEMES = {
  'garden-crimson': {
    id: 'garden-crimson',
    name: 'Crimson & Blush',
    swatches: ['#d61746', '#ff9db8', '#4626c7', '#fa7a1e', '#f7f4fc'],
    wrapTint: '#e2cbb8',
    wrapInner: '#f7c2cf',
    ribbonTint: '#eab09a',
    bySpecies: {
      lily: { primary: '#d61448', rim: '#ffe2eb', accent: '#e6d63d' },
      peony: { primary: '#ea4870', rim: '#ffebef', accent: '#fa8a5c' },
      rose: { primary: '#a80934', rim: '#fa759e', accent: '#61021f' },
      iris: { primary: '#3817a3', rim: '#cfc2ff', accent: '#ffcc2e' },
      dahlia: { primary: '#f56918', rim: '#ffe057', accent: '#b82410' },
      anemone: { primary: '#f5f2fc', rim: '#fab0c9', accent: '#330b4a' },
      orchid: { primary: '#f5dce8', rim: '#ffffff', accent: '#c9185c' },
      tulip: { primary: '#eb3666', rim: '#ffc2d1', accent: '#f7d654' },
      sunflower: { primary: '#f7a81b', rim: '#ffe770', accent: '#3d1d09' },
    },
  },
  'pink-white': {
    id: 'pink-white',
    name: 'Baby Pink & White',
    swatches: ['#f78fb8', '#ffffff', '#ffd6e6', '#e8a2bd'],
    wrapTint: '#ede6ea',
    wrapInner: '#ffbfd6',
    ribbonTint: '#f7b8ce',
    byIndex: [
      { primary: '#f78fb8', rim: '#fff5f9', accent: '#e5eb8a' },
      { primary: '#fce6ef', rim: '#ffffff', accent: '#e0eb85' },
    ],
  },
  moonlight: {
    id: 'moonlight',
    name: 'Moonlight Lavender',
    swatches: ['#6b4de6', '#cfc4ff', '#f2efff', '#38228a'],
    wrapTint: '#cbc7d9',
    wrapInner: '#e6e0ff',
    ribbonTint: '#b8b0e0',
    byIndex: [
      { primary: '#5b3cd9', rim: '#ede8ff', accent: '#ffd966' },
      { primary: '#9f8cf2', rim: '#f8f6ff', accent: '#d4c4ff' },
      { primary: '#ebe6ff', rim: '#ffffff', accent: '#3c258f' },
    ],
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Apricot',
    swatches: ['#f25c2a', '#ffb84d', '#ffe3a3', '#d9384a'],
    wrapTint: '#e3c7ad',
    wrapInner: '#ffd4b8',
    ribbonTint: '#eb9d71',
    byIndex: [
      { primary: '#ed5328', rim: '#ffe399', accent: '#9e1919' },
      { primary: '#fa8946', rim: '#fff2d1', accent: '#d9384a' },
      { primary: '#ffbf66', rim: '#fff8eb', accent: '#c94318' },
    ],
  },
  bridal: {
    id: 'bridal',
    name: 'Ivory & Sage',
    swatches: ['#fffdf7', '#f2e8dc', '#f5d9dc', '#c9d6be'],
    wrapTint: '#efe8de',
    wrapInner: '#faf7f2',
    ribbonTint: '#e8ddd1',
    byIndex: [
      { primary: '#f7efe9', rim: '#ffffff', accent: '#d8e39a' },
      { primary: '#f5dce0', rim: '#fffcfa', accent: '#c9d494' },
    ],
  },
};

export const COVERS = {
  none: { id: 'none', name: 'Hand-Tied' },
  'kraft-pleat': { id: 'kraft-pleat', name: 'Kraft Diamond' },
  'korean-fold': { id: 'korean-fold', name: 'Seoul Frosted' },
  newsprint: { id: 'newsprint', name: 'Newsprint Wrap' },
  'tulle-veil': { id: 'tulle-veil', name: 'Organza Veil' },
  'ceramic-vase': { id: 'ceramic-vase', name: 'Fluted Ceramic' },
  'glass-vase': { id: 'glass-vase', name: 'Crystal Vase' },
};

export const RIBBONS = {
  satin: { id: 'satin', name: 'Satin Bow' },
  organza: { id: 'organza', name: 'Organza Bow' },
  twine: { id: 'twine', name: 'Rustic Twine' },
  none: { id: 'none', name: 'None' },
};

export const STYLES = {
  'point-line': { id: 'point-line', name: 'Point-Line' },
  'velvet-3d': { id: 'velvet-3d', name: 'Velvet 3D' },
  pixel: { id: 'pixel', name: 'Pixel Art' },
  ascii: { id: 'ascii', name: 'Sky ASCII' },
  paper: { id: 'paper', name: 'Ink & Paper' },
  pressed: { id: 'pressed', name: 'Pressed Folio' },
  cyanotype: { id: 'cyanotype', name: 'Cyanotype' },
  riso: { id: 'riso', name: 'Risograph' },
  plate: { id: 'plate', name: 'Botanical Plate' },
  wireframe: { id: 'wireframe', name: 'Wireframe' },
  crystal: { id: 'crystal', name: 'Stained Glass' },
};

export const RISO_PALETTES = {
  'coral-cobalt': { id: 'coral-cobalt', name: 'Coral & Cobalt', inkA: '#eb4d3d', inkB: '#1e3fa8', paper: '#f5f0e6' },
  'emerald-scarlet': { id: 'emerald-scarlet', name: 'Rose & Emerald', inkA: '#d9264e', inkB: '#0f755d', paper: '#f7f3e8' },
  'plum-gold': { id: 'plum-gold', name: 'Plum & Ochre', inkA: '#54206b', inkB: '#d68227', paper: '#f4efe2' },
};

