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

export const ENVELOPE_STOCKS = {
  kraft: { id: 'kraft', name: 'Warm Kraft', bg: '#c9aa88', flap: '#be9b76', inner: '#f3eadc', border: '#9c7b58', text: '#3a2719' },
  burgundy: { id: 'burgundy', name: 'Velvet Oxblood', bg: '#5a0e18', flap: '#470911', inner: '#ebd5c7', border: '#7e1a28', text: '#fbe8e4' },
  ivory: { id: 'ivory', name: 'Cotton Ivory', bg: '#f2ece0', flap: '#e7dfd0', inner: '#ffffff', border: '#cbc0ad', text: '#2f2520' },
  sage: { id: 'sage', name: 'Botanical Sage', bg: '#b4c2ae', flap: '#a3b39c', inner: '#f4f5ee', border: '#81917b', text: '#243123' },
  midnight: { id: 'midnight', name: 'Midnight Indigo', bg: '#182238', flap: '#11192b', inner: '#e5e0d4', border: '#314162', text: '#edf2fa' },
};

export const WAX_SEALS = {
  heart: { id: 'heart', name: 'Heart Crest', color: '#8c1722' },
  rose: { id: 'rose', name: 'Pressed Rose', color: '#9a2335' },
  celestial: { id: 'celestial', name: 'Moon & Star', color: '#6b4d1d' },
  butterfly: { id: 'butterfly', name: 'Butterfly', color: '#5c2c44' },
  monogram: { id: 'monogram', name: 'Monogram', color: '#861824' },
};

export const LETTER_FONTS = {
  script: { id: 'script', name: 'Handwritten', css: "'Caveat', 'Segoe Script', cursive", weight: '500', lineH: '1.52', sizeU: 24, lhU: 33 },
  calligraphy: { id: 'calligraphy', name: 'Calligraphy', css: "'Cormorant Garamond', Georgia, serif", style: 'italic', weight: '600', lineH: '1.58', sizeU: 23, lhU: 34 },
  serif: { id: 'serif', name: 'Literary Serif', css: "'Playfair Display', Georgia, serif", weight: '400', lineH: '1.62', sizeU: 19, lhU: 32 },
  typewriter: { id: 'typewriter', name: 'Typewriter', css: "'Special Elite', 'Courier New', monospace", weight: '400', lineH: '1.60', sizeU: 18, lhU: 31 },
  sans: { id: 'sans', name: 'Atelier Sans', css: "'DM Sans', system-ui, sans-serif", weight: '400', lineH: '1.62', sizeU: 19, lhU: 31 },
};

export const LETTER_INKS = {
  espresso: { id: 'espresso', name: 'Espresso', hex: '#2c1d18' },
  oxblood: { id: 'oxblood', name: 'Oxblood', hex: '#5f0f1c' },
  navy: { id: 'navy', name: 'Slate Navy', hex: '#1b3145' },
  charcoal: { id: 'charcoal', name: 'Charcoal', hex: '#1e2126' },
  moonlight: { id: 'moonlight', name: 'Moonlight', hex: '#f4ead6' },
  gilt: { id: 'gilt', name: 'Gilt', hex: '#ecd39a' },
};

export const LETTER_RULINGS = {
  none: { id: 'none', name: 'Unruled' },
  lines: { id: 'lines', name: 'Faint Lines' },
  grid: { id: 'grid', name: 'Dot Grid' },
};

export const LETTER_STARTERS = [
  { id: 'love', name: 'Love Note', to: 'My favorite person,', body: 'I tucked a piece of today into these stems — every bloom here reminded me of the quiet warmth you bring into my world.\n\nNo big occasion needed, just wanted to remind you how deeply you are appreciated and loved.', from: 'Always yours' },
  { id: 'anniversary', name: 'Anniversary', to: 'Dearest,', body: 'Another turn around the sun beside you, and somehow my favorite moments are still the smallest ones — slow mornings, shared laughs, and building our days side by side.\n\nHere is a small bouquet that never wilts.', from: 'With all my heart' },
  { id: 'thank-you', name: 'Thank You', to: 'Thank you,', body: 'Words never feel quite spacious enough for genuine kindness, so I folded a letter inside this bouquet instead.\n\nThank you for showing up, for listening, and for making everything lighter just by being there.', from: 'Gratefully' },
  { id: 'thinking', name: 'Thinking of You', to: 'Hey you,', body: 'This little arrangement popped into my head today and would not leave until I sent it along.\n\nTake a deep breath, let the world slow down for a minute, and keep this close whenever you need a soft moment.', from: 'Thinking of you' },
];

export function createDefaultLetter() {
  return {
    enabled: false,
    template: 'burgundy-cherries',
    font: 'script',
    ink: '#2c1d18',
    sealColor: '#8c1722',
    ruling: 'none',
    envelope: 'kraft',
    seal: 'heart',
    monogram: 'A & S',
    postmark: true,
    postmarkCity: 'HAND-DELIVERED',
    headerText: '',
    footerText: '',
    lockQuestion: '',
    lockHash: '',
    audio: false,
    to: '',
    body: '',
    from: '',
    photo: '',
    photoCaption: '',
  };
}

export function hashPasscode(answer) {
  const clean = String(answer || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return clean ? hashString(clean).toString(16) : '';
}

export const PIXEL_PALETTES = {
  full: { id: 'full', name: 'Rich 16-Bit', mode: 0 },
  sakura: { id: 'sakura', name: 'Sakura', mode: 1 },
  gameboy: { id: 'gameboy', name: 'Pocket LCD', mode: 2 },
  twilight: { id: 'twilight', name: 'Twilight', mode: 3 },
};

export const ASCII_MODES = {
  flora: { id: 'flora', name: 'Flora Color' },
  sky: { id: 'sky', name: 'Sky Cyan' },
  amber: { id: 'amber', name: 'Amber' },
};

export const LIGHTING_MOODS = {
  studio: { id: 'studio', name: 'Studio', keyCol: '#fff8f5', rimCol: '#c4d8ff', bg: '#050508' },
  golden: { id: 'golden', name: 'Golden', keyCol: '#ffd199', rimCol: '#ff94b8', bg: '#0a0506' },
  moonlight: { id: 'moonlight', name: 'Moonlight', keyCol: '#d6e4ff', rimCol: '#9980ff', bg: '#04060d' },
};

