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
