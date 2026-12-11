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

export const LAYOUTS = {
  dome: {
    id: 'dome',
    name: '360° Dome',
    waist: [0.0, -1.04, 0.0],
    coverScale: 1.0,
    yOffset: 0.25,
    fovDiv: [2.48, 2.28],
    slots: [
      { label: 'Front Left', pos: [-0.52, 0.38, 0.34], axis: [-0.50, 0.28, 0.82], scale: 1.0, defaultSpecies: 'lily' },
      { label: 'Front Right', pos: [0.48, 0.36, 0.34], axis: [0.46, 0.26, 0.85], scale: 0.98, defaultSpecies: 'peony' },
      { label: 'Front Heart', pos: [0.00, 0.08, 0.48], axis: [0.00, 0.14, 0.99], scale: 0.96, defaultSpecies: 'rose' },
      { label: 'Front Low L', pos: [-0.46, -0.10, 0.30], axis: [-0.52, 0.08, 0.85], scale: 0.90, defaultSpecies: 'dahlia' },
      { label: 'Front Low R', pos: [0.46, -0.10, 0.30], axis: [0.52, 0.08, 0.85], scale: 0.90, defaultSpecies: 'anemone' },
      { label: 'Back Right', pos: [0.50, 0.38, -0.34], axis: [0.48, 0.28, -0.83], scale: 0.98, defaultSpecies: 'lily' },
      { label: 'Back Left', pos: [-0.44, 0.42, -0.34], axis: [-0.46, 0.34, -0.82], scale: 0.94, defaultSpecies: 'iris' },
      { label: 'Back Heart', pos: [-0.02, 0.08, -0.48], axis: [-0.02, 0.14, -0.99], scale: 0.96, defaultSpecies: 'rose' },
      { label: 'Back Low R', pos: [0.46, -0.10, -0.30], axis: [0.52, 0.08, -0.85], scale: 0.90, defaultSpecies: 'dahlia' },
      { label: 'Back Low L', pos: [-0.46, -0.10, -0.30], axis: [-0.52, 0.08, -0.85], scale: 0.90, defaultSpecies: 'anemone' },
      { label: 'Top Crown', pos: [0.02, 0.88, 0.08], axis: [0.04, 0.82, 0.56], scale: 1.0, defaultSpecies: 'iris' },
      { label: 'Back Crown', pos: [-0.08, 0.76, -0.26], axis: [-0.10, 0.74, -0.66], scale: 0.94, defaultSpecies: 'peony' },
      { label: 'Left Flank', pos: [-0.56, 0.14, 0.00], axis: [-0.94, 0.34, 0.00], scale: 0.90, defaultSpecies: 'peony' },
      { label: 'Right Flank', pos: [0.56, 0.14, 0.00], axis: [0.94, 0.34, 0.00], scale: 0.92, defaultSpecies: 'rose' },
    ],
    buds: [
      { pos: [-0.36, 0.94, 0.24], axis: [-0.30, 0.86, 0.42], L: 0.44, bot: [0.06, -1.76, -0.05] },
      { pos: [0.40, 0.86, 0.14], axis: [0.34, 0.88, 0.34], L: 0.42, bot: [-0.06, -1.76, -0.04] },
      { pos: [0.36, 0.92, -0.24], axis: [0.30, 0.86, -0.42], L: 0.44, bot: [-0.06, -1.76, 0.05] },
      { pos: [-0.42, 0.82, -0.14], axis: [-0.34, 0.88, -0.34], L: 0.42, bot: [0.06, -1.76, 0.04] },
    ],
    babys: [
      { pos: [-0.58, 0.68, 0.28], axis: [-0.62, 0.60, 0.50], L: 0.50 },
      { pos: [0.58, 0.66, 0.26], axis: [0.62, 0.58, 0.52], L: 0.50 },
      { pos: [0.56, 0.66, -0.28], axis: [0.60, 0.58, -0.54], L: 0.50 },
      { pos: [-0.56, 0.66, -0.28], axis: [-0.60, 0.58, -0.54], L: 0.50 },
    ],
    leaves: 8,
    eucalyptus: [
      { p0: [0.22, -0.28, 0.22], ctrl: [0.64, 0.16, 0.40], p2: [0.98, 0.58, 0.42] },
      { p0: [-0.22, -0.28, 0.22], ctrl: [-0.64, 0.16, 0.40], p2: [-0.98, 0.58, 0.42] },
      { p0: [0.22, -0.28, -0.22], ctrl: [0.64, 0.16, -0.40], p2: [0.98, 0.58, -0.42] },
      { p0: [-0.22, -0.28, -0.22], ctrl: [-0.64, 0.16, -0.40], p2: [-0.98, 0.58, -0.42] },
    ],
    lavender: [
      { pos: [-0.26, 0.88, -0.10], axis: [-0.24, 0.90, 0.36], L: 0.60 },
      { pos: [0.28, 0.84, -0.14], axis: [0.26, 0.88, -0.40], L: 0.58 },
      { pos: [0.00, 0.96, -0.22], axis: [0.02, 0.94, -0.34], L: 0.62 },
    ],
    fern: [
      { p0: [0.16, -0.30, -0.14], ctrl: [0.60, 0.22, -0.32], p2: [0.96, 0.66, -0.38] },
      { p0: [-0.16, -0.30, -0.14], ctrl: [-0.60, 0.22, -0.32], p2: [-0.96, 0.66, -0.38] },
    ],
  },
  'korean-fan': {
    id: 'korean-fan',
    name: 'Korean Fan',
    waist: [0.0, -1.04, 0.0],
    coverScale: 0.92,
    yOffset: 0.24,
    fovDiv: [2.40, 2.22],
    slots: [
      { label: 'Tall Crown', pos: [-0.16, 0.84, -0.06], axis: [-0.14, 0.48, 0.86], scale: 1.04, defaultSpecies: 'orchid' },
      { label: 'Upper Right', pos: [0.36, 0.62, 0.08], axis: [0.32, 0.38, 0.87], scale: 0.98, defaultSpecies: 'tulip' },
      { label: 'Left Wing', pos: [-0.50, 0.32, 0.18], axis: [-0.48, 0.24, 0.84], scale: 1.02, defaultSpecies: 'peony' },
      { label: 'Center Heart', pos: [0.04, 0.16, 0.38], axis: [0.04, 0.16, 0.99], scale: 1.06, defaultSpecies: 'rose' },
      { label: 'Right Accent', pos: [0.48, 0.10, 0.22], axis: [0.48, 0.12, 0.87], scale: 0.96, defaultSpecies: 'anemone' },
      { label: 'Front Dip', pos: [-0.22, -0.16, 0.36], axis: [-0.22, -0.06, 0.97], scale: 0.92, defaultSpecies: 'tulip' },
      { label: 'Back Halo', pos: [0.10, 0.44, -0.26], axis: [0.10, 0.46, -0.88], scale: 0.96, defaultSpecies: 'lily' },
    ],
    buds: [
      { pos: [0.22, 0.96, -0.12], axis: [0.20, 0.92, 0.32], L: 0.48, bot: [-0.04, -1.76, -0.03] },
      { pos: [-0.46, 0.72, -0.08], axis: [-0.38, 0.86, 0.34], L: 0.46, bot: [0.05, -1.76, -0.03] },
    ],
    babys: [
      { pos: [-0.58, 0.54, 0.04], axis: [-0.58, 0.56, 0.58], L: 0.50 },
      { pos: [0.56, 0.42, 0.08], axis: [0.58, 0.48, 0.64], L: 0.48 },
    ],
    leaves: 5,
    eucalyptus: [
      { p0: [-0.14, -0.28, -0.04], ctrl: [-0.58, 0.28, -0.02], p2: [-0.94, 0.78, 0.04] },
      { p0: [0.14, -0.28, -0.02], ctrl: [0.56, 0.22, 0.08], p2: [0.92, 0.64, 0.16] },
    ],
    lavender: [
      { pos: [0.06, 0.98, -0.18], axis: [0.08, 0.94, 0.32], L: 0.64 },
      { pos: [-0.34, 0.80, -0.14], axis: [-0.32, 0.88, 0.36], L: 0.58 },
    ],
    fern: [
      { p0: [-0.12, -0.32, -0.16], ctrl: [-0.56, 0.18, -0.28], p2: [-0.96, 0.62, -0.32] },
      { p0: [0.18, -0.36, -0.12], ctrl: [0.64, 0.06, -0.22], p2: [0.98, 0.38, -0.26] },
    ],
  },
  cascade: {
    id: 'cascade',
    name: 'Front Cascade',
    waist: [0.0, -1.04, 0.0],
    coverScale: 0.94,
    yOffset: 0.22,
    fovDiv: [2.36, 2.15],
    slots: [
      { label: 'Crown Peak', pos: [0.00, 0.84, 0.08], axis: [0.00, 0.45, 0.89], scale: 1.04, defaultSpecies: 'iris' },
      { label: 'Upper Left', pos: [-0.46, 0.48, 0.22], axis: [-0.36, 0.30, 0.88], scale: 1.00, defaultSpecies: 'lily' },
      { label: 'Upper Right', pos: [0.46, 0.46, 0.22], axis: [0.36, 0.28, 0.89], scale: 0.98, defaultSpecies: 'peony' },
      { label: 'Center Focal', pos: [-0.02, 0.14, 0.42], axis: [-0.02, 0.12, 0.99], scale: 1.05, defaultSpecies: 'rose' },
      { label: 'Mid Left', pos: [-0.52, -0.02, 0.26], axis: [-0.50, 0.06, 0.86], scale: 0.92, defaultSpecies: 'dahlia' },
      { label: 'Mid Right', pos: [0.50, -0.04, 0.26], axis: [0.48, 0.04, 0.88], scale: 0.92, defaultSpecies: 'anemone' },
      { label: 'Cascade Low', pos: [0.02, -0.30, 0.42], axis: [0.04, -0.18, 0.98], scale: 0.96, defaultSpecies: 'lily' },
      { label: 'Side Left', pos: [-0.36, 0.18, -0.16], axis: [-0.72, 0.36, 0.58], scale: 0.88, defaultSpecies: 'peony' },
      { label: 'Side Right', pos: [0.36, 0.18, -0.16], axis: [0.72, 0.36, 0.58], scale: 0.88, defaultSpecies: 'rose' },
    ],
    buds: [
      { pos: [-0.34, 0.96, -0.04], axis: [-0.26, 0.90, 0.34], L: 0.46, bot: [0.06, -1.76, -0.04] },
      { pos: [0.36, 0.92, -0.04], axis: [0.28, 0.88, 0.36], L: 0.44, bot: [-0.06, -1.76, -0.04] },
    ],
    babys: [
      { pos: [-0.62, 0.68, 0.08], axis: [-0.62, 0.56, 0.54], L: 0.52 },
      { pos: [0.62, 0.64, 0.08], axis: [0.62, 0.54, 0.56], L: 0.52 },
      { pos: [-0.56, -0.22, 0.12], axis: [-0.68, -0.10, 0.72], L: 0.46 },
    ],
    leaves: 6,
    eucalyptus: [
      { p0: [0.16, -0.34, 0.06], ctrl: [0.62, 0.14, 0.18], p2: [0.96, 0.62, 0.22] },
      { p0: [-0.16, -0.34, 0.06], ctrl: [-0.62, 0.14, 0.18], p2: [-0.96, 0.62, 0.22] },
      { p0: [0.06, -0.46, 0.12], ctrl: [0.46, -0.40, 0.32], p2: [0.84, -0.26, 0.44] },
    ],
    lavender: [
      { pos: [-0.22, 0.92, -0.12], axis: [-0.20, 0.92, 0.34], L: 0.58 },
      { pos: [0.24, 0.90, -0.12], axis: [0.22, 0.92, 0.34], L: 0.58 },
    ],
    fern: [
      { p0: [-0.14, -0.38, -0.06], ctrl: [-0.58, 0.04, -0.18], p2: [-0.92, 0.46, -0.24] },
      { p0: [0.14, -0.38, -0.06], ctrl: [0.58, 0.04, -0.18], p2: [0.92, 0.46, -0.24] },
    ],
  },
  quintet: {
    id: 'quintet',
    name: 'Sculptural Trio+',
    waist: [0.0, -1.04, 0.0],
    coverScale: 0.86,
    yOffset: 0.20,
    fovDiv: [2.25, 2.05],
    slots: [
      { label: 'Crown', pos: [-0.04, 0.72, 0.06], axis: [-0.06, 0.42, 0.90], scale: 1.08, defaultSpecies: 'iris' },
      { label: 'Left Hero', pos: [-0.46, 0.24, 0.24], axis: [-0.44, 0.22, 0.87], scale: 1.06, defaultSpecies: 'lily' },
      { label: 'Right Hero', pos: [0.44, 0.20, 0.24], axis: [0.42, 0.18, 0.89], scale: 1.02, defaultSpecies: 'peony' },
      { label: 'Center Low', pos: [0.00, -0.08, 0.40], axis: [0.00, 0.06, 0.99], scale: 1.02, defaultSpecies: 'rose' },
      { label: 'Back Accent', pos: [0.02, 0.34, -0.28], axis: [0.04, 0.38, -0.92], scale: 0.98, defaultSpecies: 'anemone' },
    ],
    buds: [
      { pos: [-0.30, 0.86, -0.06], axis: [-0.24, 0.90, 0.34], L: 0.48, bot: [0.04, -1.76, -0.03] },
      { pos: [0.34, 0.80, -0.06], axis: [0.28, 0.88, 0.38], L: 0.45, bot: [-0.04, -1.76, -0.03] },
    ],
    babys: [
      { pos: [-0.56, 0.56, 0.06], axis: [-0.58, 0.56, 0.58], L: 0.50 },
      { pos: [0.54, 0.54, 0.06], axis: [0.58, 0.54, 0.60], L: 0.50 },
    ],
    leaves: 5,
    eucalyptus: [
      { p0: [0.10, -0.34, 0.04], ctrl: [0.54, 0.12, 0.14], p2: [0.84, 0.56, 0.18] },
      { p0: [-0.10, -0.34, 0.04], ctrl: [-0.54, 0.12, 0.14], p2: [-0.84, 0.56, 0.18] },
    ],
    lavender: [
      { pos: [0.16, 0.84, -0.16], axis: [0.16, 0.92, 0.34], L: 0.56 },
    ],
    fern: [
      { p0: [0.12, -0.32, -0.12], ctrl: [0.52, 0.12, -0.24], p2: [0.86, 0.52, -0.28] },
      { p0: [-0.12, -0.32, -0.12], ctrl: [-0.52, 0.12, -0.24], p2: [-0.86, 0.52, -0.28] },
    ],
  },
  single: {
    id: 'single',
    name: 'Single Stem',
    waist: [0.0, -1.04, 0.0],
    coverScale: 0.72,
    yOffset: 0.22,
    fovDiv: [2.15, 1.90],
    slots: [
      { label: 'Statement', pos: [0.00, 0.24, 0.14], axis: [-0.08, 0.22, 0.97], scale: 1.32, defaultSpecies: 'lily' },
    ],
    buds: [
      { pos: [0.26, 0.74, -0.10], axis: [0.22, 0.90, 0.38], L: 0.46, bot: [-0.03, -1.76, -0.02] },
    ],
    babys: [
      { pos: [-0.34, 0.48, -0.06], axis: [-0.42, 0.66, 0.62], L: 0.44 },
    ],
    leaves: 3,
    eucalyptus: [
      { p0: [-0.08, -0.44, 0.02], ctrl: [-0.44, 0.04, 0.08], p2: [-0.62, 0.42, 0.12] },
    ],
    lavender: [
      { pos: [-0.18, 0.72, -0.18], axis: [-0.16, 0.94, 0.30], L: 0.52 },
    ],
    fern: [
      { p0: [0.06, -0.42, -0.08], ctrl: [0.40, 0.08, -0.18], p2: [0.64, 0.48, -0.22] },
    ],
  },
};

function resolveThemeColors(themeId, species, idx) {
  const th = COLOR_THEMES[themeId] || COLOR_THEMES['garden-crimson'];
  if (th.bySpecies && th.bySpecies[species]) return { ...th.bySpecies[species] };
  if (th.byIndex && th.byIndex.length) return { ...th.byIndex[idx % th.byIndex.length] };
  return { ...COLOR_THEMES['garden-crimson'].bySpecies[species] };
}

function buildSlotsForLayout(layoutId, themeId, forceSpecies = null) {
  const layout = LAYOUTS[layoutId] || LAYOUTS.dome;
  return layout.slots.map((s, idx) => {
    const species = forceSpecies || s.defaultSpecies;
    const cols = resolveThemeColors(themeId, species, idx);
    return {
      index: idx,
      label: s.label,
      species,
      scale: s.scale,
      primary: cols.primary,
      rim: cols.rim,
      accent: cols.accent,
    };
  });
}

export const PRESETS = [
  {
    id: 'mixed-360',
    name: 'Mixed Garden 360°',
    layout: 'dome',
    theme: 'garden-crimson',
    cover: 'kraft-pleat',
    ribbon: 'satin',
    forceSpecies: null,
    fillers: { buds: true, babys: true, leaves: true, eucalyptus: true },
  },
  {
    id: 'pink-white-lilies',
    name: 'Pink & White Lilies',
    layout: 'dome',
    theme: 'pink-white',
    cover: 'korean-fold',
    ribbon: 'satin',
    forceSpecies: 'lily',
    fillers: { buds: true, babys: false, leaves: true, eucalyptus: false },
  },
  {
    id: 'moonlight-cascade',
    name: 'Moonlight Iris',
    layout: 'cascade',
    theme: 'moonlight',
    cover: 'tulle-veil',
    ribbon: 'satin',
    forceSpecies: null,
    fillers: { buds: true, babys: true, leaves: true, eucalyptus: true },
  },
  {
    id: 'sunset-glass',
    name: 'Sunset Vase',
    layout: 'quintet',
    theme: 'sunset',
    cover: 'glass-vase',
    ribbon: 'twine',
    forceSpecies: null,
    fillers: { buds: true, babys: true, leaves: true, eucalyptus: true },
  },
  {
    id: 'single-lily',
    name: 'Single Oriental Lily',
    layout: 'single',
    theme: 'pink-white',
    cover: 'none',
    ribbon: 'twine',
    forceSpecies: 'lily',
    fillers: { buds: true, babys: false, leaves: true, eucalyptus: false },
  },
  {
    id: 'sunlit-meadow',
    name: 'Orchid, Tulip & Sun',
    layout: 'quintet',
    theme: 'garden-crimson',
    cover: 'kraft-pleat',
    ribbon: 'twine',
    forceSpecies: null,
    slotSpecies: ['orchid', 'sunflower', 'tulip', 'tulip', 'orchid'],
    fillers: { buds: true, babys: true, leaves: true, eucalyptus: true, lavender: true, fern: true },
  },
  {
    id: 'seoul-frosted',
    name: 'Seoul Frosted Fan',
    layout: 'korean-fan',
    theme: 'pink-white',
    cover: 'korean-fold',
    ribbon: 'organza',
    forceSpecies: null,
    slotSpecies: ['orchid', 'tulip', 'peony', 'rose', 'anemone', 'tulip', 'lily'],
    fillers: { buds: true, babys: true, leaves: true, eucalyptus: true, lavender: true, fern: true },
  },
];

export function createSpecFromPreset(presetId = 'mixed-360') {
  const p = PRESETS.find(x => x.id === presetId) || PRESETS[0];
  const th = COLOR_THEMES[p.theme];
  const slots = buildSlotsForLayout(p.layout, p.theme, p.forceSpecies);
  if (Array.isArray(p.slotSpecies)) {
    slots.forEach((sl, idx) => {
      const sp = p.slotSpecies[idx % p.slotSpecies.length];
      if (SPECIES[sp]) {
        sl.species = sp;
        const cols = resolveThemeColors(p.theme, sp, idx);
        sl.primary = cols.primary;
        sl.rim = cols.rim;
        sl.accent = cols.accent;
      }
    });
  }
  return {
    preset: p.id,
    layout: p.layout,
    theme: p.theme,
    cover: p.cover,
    wrapTint: th.wrapTint,
    wrapInner: th.wrapInner,
    ribbon: p.ribbon,
    ribbonTint: th.ribbonTint,
    fillers: { buds: true, babys: true, leaves: true, eucalyptus: true, lavender: false, fern: false, ...p.fillers },
    slots,
    fx: {
      pointScale: 1.0,
      hairAmp: 1.0,
      connAlpha: 0.15,
      flowSpeed: 1.0,
      bloom: 0.35,
      sheen: 0.85,
      mood: 'studio',
      pixelSize: 4,
      pixelPalette: 'full',
      pixelDither: 1.0,
      asciiCols: 112,
      asciiMode: 'flora',
      inkStrength: 0.45,
      risoPalette: 'coral-cobalt',
      printGrain: 0.65,
    },
    style: 'point-line',
    note: '',
    letter: createDefaultLetter(),
  };
}

export function applyThemeToSpec(spec, themeId) {
  const th = COLOR_THEMES[themeId] || COLOR_THEMES['garden-crimson'];
  spec.theme = th.id;
  spec.wrapTint = th.wrapTint;
  spec.wrapInner = th.wrapInner;
  spec.ribbonTint = th.ribbonTint;
  spec.slots.forEach((sl, idx) => {
    const cols = resolveThemeColors(th.id, sl.species, idx);
    sl.primary = cols.primary;
    sl.rim = cols.rim;
    sl.accent = cols.accent;
  });
}

export function applyLayoutToSpec(spec, layoutId) {
  const layout = LAYOUTS[layoutId] || LAYOUTS.dome;
  const oldSlots = spec.slots || [];
  const allSame = oldSlots.length > 1 && oldSlots.every(s => s.species === oldSlots[0].species);
  const forced = allSame ? oldSlots[0].species : null;
  spec.layout = layout.id;
  spec.slots = buildSlotsForLayout(layout.id, spec.theme, forced);
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function serializeSpecCompact(spec, viewOnly = false, inlinePhoto = false) {
  const lt = spec.letter || createDefaultLetter();
  const includeLetter = lt.enabled || lt.body || lt.to || lt.from || lt.photo || viewOnly;
  const compact = {
    l: spec.layout,
    t: spec.theme,
    c: spec.cover,
    wt: spec.wrapTint,
    wi: spec.wrapInner,
    r: spec.ribbon,
    rt: spec.ribbonTint,
    f: spec.fillers,
    s: spec.slots.map(x => [x.species, x.primary, x.rim, x.accent, +x.scale.toFixed(2)]),
    x: spec.fx,
    st: spec.style || 'point-line',
    n: spec.note || '',
  };
  if (includeLetter) {
    compact.lt = {
      en: !!lt.enabled,
      tp: lt.template,
      fn: lt.font,
      ik: lt.ink,
      sc: lt.sealColor || '',
      rl: lt.ruling,
      ev: lt.envelope,
      sl: lt.seal,
      mg: (lt.monogram || '').slice(0, 6),
      pm: !!lt.postmark,
      pc: (lt.postmarkCity || '').slice(0, 28),
      ht: (lt.headerText || '').slice(0, 60),
      ft: (lt.footerText || '').slice(0, 80),
      lq: (lt.lockQuestion || '').slice(0, 80),
      lh: lt.lockHash || '',
      au: !!lt.audio,
      to: (lt.to || '').slice(0, 80),
      bd: (lt.body || '').slice(0, 4000),
      fr: (lt.from || '').slice(0, 80),
      pcap: (lt.photoCaption || '').slice(0, 60),
    };
    if (inlinePhoto && isSafePhotoDataUrl(lt.photo)) compact.lt.pd = lt.photo;
  }
  if (viewOnly) compact.vo = 1;
  return compact;
}

function hydrateCompactSpec(raw) {
  const layout = LAYOUTS[raw.l] ? raw.l : 'dome';
  const base = createSpecFromPreset('mixed-360');
  base.preset = 'custom';
  base.layout = layout;
  base.theme = COLOR_THEMES[raw.t] ? raw.t : 'garden-crimson';
  base.cover = COVERS[raw.c] ? raw.c : 'kraft-pleat';
  base.wrapTint = raw.wt || base.wrapTint;
  base.wrapInner = raw.wi || base.wrapInner;
  base.ribbon = RIBBONS[raw.r] ? raw.r : 'satin';
  base.ribbonTint = raw.rt || base.ribbonTint;
  if (raw.f) base.fillers = { lavender: false, fern: false, ...base.fillers, ...raw.f };
  if (raw.x) base.fx = { ...base.fx, ...raw.x };
  if (raw.st && STYLES[raw.st]) base.style = raw.st;
  if (typeof raw.n === 'string') base.note = raw.n.slice(0, 140);
  if (raw.lt && typeof raw.lt === 'object') {
    const l = raw.lt;
    base.letter = {
      ...createDefaultLetter(),
      enabled: l.en !== false,
      template: typeof l.tp === 'string' ? l.tp : 'burgundy-cherries',
      font: LETTER_FONTS[l.fn] ? l.fn : 'script',
      ink: typeof l.ik === 'string' ? l.ik : '#2c1d18',
      sealColor: typeof l.sc === 'string' ? l.sc : '',
      ruling: LETTER_RULINGS[l.rl] ? l.rl : 'none',
      envelope: ENVELOPE_STOCKS[l.ev] ? l.ev : 'kraft',
      seal: WAX_SEALS[l.sl] ? l.sl : 'heart',
      monogram: typeof l.mg === 'string' ? l.mg.slice(0, 6) : 'A & S',
      postmark: !!l.pm,
      postmarkCity: typeof l.pc === 'string' ? l.pc.slice(0, 28) : 'HAND-DELIVERED',
      headerText: typeof l.ht === 'string' ? l.ht.slice(0, 60) : '',
      footerText: typeof l.ft === 'string' ? l.ft.slice(0, 80) : '',
      lockQuestion: typeof l.lq === 'string' ? l.lq.slice(0, 80) : '',
      lockHash: typeof l.lh === 'string' ? l.lh : '',
      audio: !!l.au,
      to: typeof l.to === 'string' ? l.to : '',
      body: typeof l.bd === 'string' ? l.bd : '',
      from: typeof l.fr === 'string' ? l.fr : '',
      photo: isSafePhotoDataUrl(l.pd) ? l.pd : '',
      photoCaption: typeof l.pcap === 'string' ? l.pcap.slice(0, 60) : '',
    };
  }
  const templateSlots = LAYOUTS[layout].slots;
  if (Array.isArray(raw.s)) {
    base.slots = templateSlots.map((tpl, idx) => {
      const item = raw.s[idx];
      const sp = item && SPECIES[item[0]] ? item[0] : tpl.defaultSpecies;
      const fallback = resolveThemeColors(base.theme, sp, idx);
      return {
        index: idx,
        label: tpl.label,
        species: sp,
        primary: item?.[1] || fallback.primary,
        rim: item?.[2] || fallback.rim,
        accent: item?.[3] || fallback.accent,
        scale: clamp(Number(item?.[4]) || tpl.scale, 0.65, 1.5),
      };
    });
  }
  return base;
}

/** Hash shown in the address bar while editing; the draft itself lives in localStorage. */
export const STUDIO_HASH = '#studio';
const DRAFT_KEY = 'flora-studio:draft:v1';

export function saveDraft(spec) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(serializeSpecCompact(spec, false, true)));
    return true;
  } catch {
    // Quota errors are most likely from the photo, so keep everything else.
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(serializeSpecCompact(spec, false, false)));
    } catch {}
    return false;
  }
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? hydrateCompactSpec(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/*
 * '#g2=' packs the bouquet into a positional array instead of a keyed object, then deflates it.
 * Enum values travel as their index in the tables below. Only ever append to these tables:
 * reordering or removing an entry changes what existing links mean.
 *
 * Layout: [layout, theme, cover, wrapTint, wrapInner, ribbon, ribbonTint, fillerBits, slots,
 *          fxPairs, style, note, letterPairs, photoCode?]
 * Slots are [species, scale%, primary, rim, accent] with 0 for "same as the default" and
 * trailing zeros dropped. fxPairs and letterPairs are flat [index, value, ...] lists holding
 * only the values that differ from the defaults. Colours drop their '#'.
 */
const G2_LAYOUTS = ['dome', 'korean-fan', 'cascade', 'quintet', 'single'];
const G2_THEMES = ['garden-crimson', 'pink-white', 'moonlight', 'sunset', 'bridal'];
const G2_COVERS = ['none', 'kraft-pleat', 'korean-fold', 'newsprint', 'tulle-veil', 'ceramic-vase', 'glass-vase'];
const G2_RIBBONS = ['satin', 'organza', 'twine', 'none'];
const G2_STYLES = ['point-line', 'velvet-3d', 'pixel', 'ascii', 'paper', 'pressed', 'cyanotype', 'riso', 'plate', 'wireframe', 'crystal'];
const G2_SPECIES = ['lily', 'peony', 'rose', 'iris', 'dahlia', 'anemone', 'orchid', 'tulip', 'sunflower'];
const G2_FILLERS = ['buds', 'babys', 'leaves', 'eucalyptus', 'lavender', 'fern'];
const G2_FX = ['pointScale', 'hairAmp', 'connAlpha', 'flowSpeed', 'bloom', 'sheen', 'mood', 'pixelSize', 'pixelPalette', 'pixelDither', 'asciiCols', 'asciiMode', 'inkStrength', 'risoPalette', 'printGrain'];
const G2_LETTER = ['enabled', 'template', 'font', 'ink', 'sealColor', 'ruling', 'envelope', 'seal', 'monogram', 'postmark', 'postmarkCity', 'headerText', 'footerText', 'lockQuestion', 'lockHash', 'audio', 'to', 'body', 'from', 'photoCaption'];
const G2_LETTER_ENUMS = {
  font: ['script', 'calligraphy', 'serif', 'typewriter', 'sans'],
  ruling: ['none', 'lines', 'grid'],
  envelope: ['kraft', 'burgundy', 'ivory', 'sage', 'midnight'],
  seal: ['heart', 'rose', 'celestial', 'butterfly', 'monogram'],
};
const G2_LETTER_COLORS = new Set(['ink', 'sealColor']);
const LETTER_LIMITS = { monogram: 6, postmarkCity: 28, headerText: 60, footerText: 80, lockQuestion: 80, to: 80, body: 4000, from: 80, photoCaption: 60 };

const packEnum = (table, v) => {
  const i = table.indexOf(v);
  return i >= 0 ? i : v;
};
const unpackEnum = (table, v) => (typeof v === 'number' ? table[v] : v);
const packColor = v => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.slice(1) : v);
const unpackColor = v => (typeof v === 'string' && /^[0-9a-fA-F]{6}$/.test(v) ? `#${v}` : v);

function packGiftV2(spec, photoCode) {
  const layout = LAYOUTS[spec.layout] || LAYOUTS.dome;
  const fxDefaults = createSpecFromPreset('mixed-360').fx;
  const fx = [];
  G2_FX.forEach((k, i) => {
    const v = spec.fx?.[k];
    if (v !== undefined && v !== fxDefaults[k]) fx.push(i, v);
  });
  let fillerBits = 0;
  G2_FILLERS.forEach((k, i) => { if (spec.fillers?.[k]) fillerBits |= 1 << i; });

  const slots = spec.slots.map((sl, idx) => {
    const def = resolveThemeColors(spec.theme, sl.species, idx);
    const scale = Math.round(Number(sl.scale) * 100);
    const tplScale = layout.slots[idx] ? Math.round(layout.slots[idx].scale * 100) : null;
    const item = [
      packEnum(G2_SPECIES, sl.species),
      scale === tplScale ? 0 : scale,
      sl.primary === def.primary ? 0 : packColor(sl.primary),
      sl.rim === def.rim ? 0 : packColor(sl.rim),
      sl.accent === def.accent ? 0 : packColor(sl.accent),
    ];
    while (item.length > 1 && item[item.length - 1] === 0) item.pop();
    return item.length === 1 ? item[0] : item;
  });

  const lt = spec.letter || createDefaultLetter();
  const letterDefaults = createDefaultLetter();
  const letter = [];
  G2_LETTER.forEach((k, i) => {
    let v = lt[k];
    if (v == null) return;
    if (typeof letterDefaults[k] === 'boolean') v = !!v;
    else if (typeof v === 'string' && LETTER_LIMITS[k]) v = v.slice(0, LETTER_LIMITS[k]);
    if (v === letterDefaults[k]) return;
    if (typeof v === 'boolean') v = v ? 1 : 0;
    else if (G2_LETTER_ENUMS[k]) v = packEnum(G2_LETTER_ENUMS[k], v);
    else if (G2_LETTER_COLORS.has(k)) v = packColor(v);
    letter.push(i, v);
  });

  const packed = [
    packEnum(G2_LAYOUTS, spec.layout),
    packEnum(G2_THEMES, spec.theme),
    packEnum(G2_COVERS, spec.cover),
    packColor(spec.wrapTint),
    packColor(spec.wrapInner),
    packEnum(G2_RIBBONS, spec.ribbon),
    packColor(spec.ribbonTint),
    fillerBits,
    slots,
    fx,
    packEnum(G2_STYLES, spec.style || 'point-line'),
    (spec.note || '').slice(0, 140),
    letter,
  ];
  if (photoCode) packed.push(photoCode);
  return packed;
}

/** Turns a '#g2=' array back into the keyed shape that hydrateCompactSpec reads. */
function unpackGiftV2(a) {
  if (!Array.isArray(a) || !Array.isArray(a[8])) throw new Error('not a g2 gift');
  const fx = {};
  const fxPairs = Array.isArray(a[9]) ? a[9] : [];
  for (let i = 0; i + 1 < fxPairs.length; i += 2) {
    const k = G2_FX[fxPairs[i]];
    if (k) fx[k] = fxPairs[i + 1];
  }
  const bits = Number(a[7]) || 0;
  const fillers = {};
  G2_FILLERS.forEach((k, i) => { fillers[k] = Boolean(bits & (1 << i)); });

  const d = createDefaultLetter();
  const lt = { ...d };
  const letterPairs = Array.isArray(a[12]) ? a[12] : [];
  for (let i = 0; i + 1 < letterPairs.length; i += 2) {
    const k = G2_LETTER[letterPairs[i]];
    if (!k) continue;
    let v = letterPairs[i + 1];
    if (typeof d[k] === 'boolean') v = Boolean(v);
    else if (G2_LETTER_ENUMS[k]) v = unpackEnum(G2_LETTER_ENUMS[k], v);
    else if (G2_LETTER_COLORS.has(k)) v = unpackColor(v);
    lt[k] = v;
  }

  return {
    l: unpackEnum(G2_LAYOUTS, a[0]),
    t: unpackEnum(G2_THEMES, a[1]),
    c: unpackEnum(G2_COVERS, a[2]),
    wt: unpackColor(a[3]),
    wi: unpackColor(a[4]),
    r: unpackEnum(G2_RIBBONS, a[5]),
    rt: unpackColor(a[6]),
    f: fillers,
    s: a[8].map(item => {
      const x = Array.isArray(item) ? item : [item];
      return [unpackEnum(G2_SPECIES, x[0]), unpackColor(x[2]) || undefined, unpackColor(x[3]) || undefined, unpackColor(x[4]) || undefined, x[1] ? x[1] / 100 : undefined];
    }),
    x: fx,
    st: unpackEnum(G2_STYLES, a[10]),
    n: typeof a[11] === 'string' ? a[11] : '',
    lt: {
      en: lt.enabled, tp: lt.template, fn: lt.font, ik: lt.ink, sc: lt.sealColor, rl: lt.ruling,
      ev: lt.envelope, sl: lt.seal, mg: lt.monogram, pm: lt.postmark, pc: lt.postmarkCity,
      ht: lt.headerText, ft: lt.footerText, lq: lt.lockQuestion, lh: lt.lockHash, au: lt.audio,
      to: lt.to, bd: lt.body, fr: lt.from, pcap: lt.photoCaption, ph: typeof a[13] === 'string' ? a[13] : undefined,
    },
  };
}

async function deflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflateRawText(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

/**
 * Gift link: '#g2=' + deflated packed array, then optionally '~' + the photo bytes.
 * The photo is kept outside the deflated JSON so it is base64-encoded only once.
 * Browsers without CompressionStream get the older, uncompressed '#g0=' form.
 */
export async function encodeGiftHashAsync(spec) {
  const photo = photoToLinkParts(spec.letter?.photo);
  const tail = photo ? `~${photo.b64url}` : '';
  if (typeof CompressionStream === 'function') {
    try {
      const packed = packGiftV2(spec, photo?.code);
      return '#g2=' + toBase64Url(await deflateRaw(new TextEncoder().encode(JSON.stringify(packed)))) + tail;
    } catch {}
  }
  const compact = serializeSpecCompact(spec, true);
  if (photo && compact.lt) compact.lt.ph = photo.code;
  return '#g0=' + toBase64Url(new TextEncoder().encode(JSON.stringify(compact))) + (photo && compact.lt ? tail : '');
}

function attachLinkPhoto(spec, raw, photoPart) {
  if (!photoPart || !spec?.letter || !raw?.lt?.ph) return spec;
  spec.letter.photo = photoFromLinkParts(raw.lt.ph, photoPart);
  return spec;
}

/** Matches every gift fragment this app has ever produced: '#g2=', '#g=', '#g0=' and legacy '#b='. */
export const GIFT_HASH_RE = /^#(g2|g0|g|b)=([A-Za-z0-9_-]+)(?:~([A-Za-z0-9_-]+))?/;

/** Every link that carries a bouquet opens as a view-only gift, including legacy '#b=' edit links. */
export async function decodeHashStateAsync(hash) {
  if (!hash) return null;
  try {
    const m = GIFT_HASH_RE.exec(hash);
    if (!m) return null;
    const [, kind, body, photoPart] = m;
    let raw;
    if (kind === 'g2' || kind === 'g') {
      if (typeof DecompressionStream !== 'function') return null;
      const parsed = JSON.parse(await inflateRawText(fromBase64Url(body)));
      raw = kind === 'g2' ? unpackGiftV2(parsed) : parsed;
    } else {
      raw = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    }
    const spec = attachLinkPhoto(hydrateCompactSpec(raw), raw, photoPart);
    return { spec, viewOnly: true };
  } catch {}
  return null;
}
