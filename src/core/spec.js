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
};
