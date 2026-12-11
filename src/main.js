import {
  SPECIES, LETTER_STARTERS, createSpecFromPreset, decodeHashStateAsync, encodeGiftHashAsync, loadDraft,
} from './core/spec.js';
import { keepStudioHash, scheduleDraftSave } from './core/draft.js';
import { BouquetDataStore } from './flora/bouquetBuilder.js';
import { createViewportController } from './render/viewport.js';
import { PointLineRenderer } from './render/pointLineRenderer.js';
import { ThreeBouquetRenderer } from './render/threeRenderer.js';
import { SkyAsciiRenderer } from './render/asciiRenderer.js';
import { mountStudio } from './ui/studio.js';
import { createLetterOverlay, hasAttachedLetter } from './ui/letterOverlay.js';
import { buildPolaroid, exportKeepsakePosterPng } from './ui/letterTemplates.js';
import { isSafePhotoDataUrl } from './core/photo.js';
import { mountLandingPage } from './ui/landing.js';
import { visitCount } from './core/visits.js';

const stageEl = document.getElementById('stage');
const canvasGL = document.getElementById('gl');
const canvas3D = document.getElementById('gl3');
const canvasAscii = document.getElementById('cvAscii');
const landingEl = document.getElementById('landingPage');
const specimenTagEl = document.getElementById('specimenTag');
const letterStageEl = document.getElementById('letterStage');
const giftBannerEl = document.getElementById('giftBanner');
const toastEl = document.getElementById('toast');

let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 1800);
}

// Counted on every entry point (landing, studio, gift links); only the landing page displays it.
visitCount();

const decoded = await decodeHashStateAsync(location.hash);
const startDraft = !decoded && /^#studio\b/i.test(location.hash || '') ? loadDraft() : null;
const initialSpec = decoded?.spec || startDraft || createSpecFromPreset('mixed-360');
let landingBaseline = '';
const isGiftMode = Boolean(decoded?.viewOnly);
const hasDirectHash = Boolean(decoded) || /^#(g=|g0=|b=|studio\b)/i.test(location.hash || '');
let isLanding = !isGiftMode && !hasDirectHash;

const store = new BouquetDataStore();
let pointRenderer = null;
let threeRenderer = null;
let asciiRenderer = null;
const currentLod = () => (window.innerWidth < 720 ? 0.72 : 1.0);
let activeLod = currentLod();

const getRenderer = {
  point: () => (pointRenderer ??= new PointLineRenderer(canvasGL)),
  three: () => (threeRenderer ??= new ThreeBouquetRenderer(canvas3D)),
  ascii: () => (asciiRenderer ??= new SkyAsciiRenderer(canvasAscii)),
};

let uiApi = null;
const viewport = createViewportController(stageEl, kind => {
  if (kind === 'reset') showToast('View reset');
  uiApi?.refreshTransport();
});

function countPoints() {
  let total = 0;
  for (const s of store.slots) total += s.pts.length / 11;
  if (store.stems) total += store.stems.pts.length / 11;
  if (store.fillers) total += store.fillers.pts.length / 11;
  if (store.ribbon) total += store.ribbon.pts.length / 11;
  if (store.wrap) total += store.wrap.pts.length / 11;
  return total;
}

function activeCanvas() {
  if (initialSpec.style === 'point-line') return canvasGL;
  if (initialSpec.style === 'ascii') return canvasAscii;
  return canvas3D;
}

const LIGHT_PAPER_STYLES = new Set(['paper', 'pressed', 'riso', 'plate']);
const PRINT_KICKERS = {
  pressed: 'Herbarium Specimen',
  cyanotype: 'Cyanotype Sun-Print',
  riso: 'Risograph Edition',
  plate: 'Botanical Engraving',
};

function updateSpecimenTag(spec) {
  if (!specimenTagEl) return;
  const kicker = PRINT_KICKERS[spec.style];
  if (!kicker) {
    specimenTagEl.innerHTML = '';
    return;
  }
  const uniqueLatin = [...new Set(spec.slots.map(sl => SPECIES[sl.species]?.latin).filter(Boolean))];
  const names = uniqueLatin.slice(0, 4).join(' · ');
  specimenTagEl.replaceChildren();
  const kEl = document.createElement('span');
  kEl.className = 'spec-kicker';
  kEl.textContent = kicker;
  const nEl = document.createElement('em');
  nEl.textContent = names;
  specimenTagEl.append(kEl, nEl);
}

