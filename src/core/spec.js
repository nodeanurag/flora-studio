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

