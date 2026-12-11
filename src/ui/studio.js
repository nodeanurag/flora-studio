import {
  SPECIES, SPECIES_LIST, COLOR_THEMES, COVERS, RIBBONS, LAYOUTS, PRESETS, STYLES, LIGHTING_MOODS,
  PIXEL_PALETTES, ASCII_MODES, RISO_PALETTES,
  ENVELOPE_STOCKS, WAX_SEALS, LETTER_FONTS, LETTER_INKS, LETTER_RULINGS, LETTER_STARTERS,
  createSpecFromPreset, createDefaultLetter, hashPasscode, applyThemeToSpec, applyLayoutToSpec,
} from '../core/spec.js';
import { scheduleDraftSave } from '../core/draft.js';
import { compressPhoto, photoBytes } from '../core/photo.js';
import { LETTER_CATEGORIES, LETTER_TEMPLATES, buildTemplateThumb, inkWorksOn, resolveTemplate } from './letterTemplates.js';

export function mountStudio({
  spec,
  onChange,
  viewport,
  onCopyPng,
  onDownloadPng,
  onCopyAscii,
  onCopyGiftLink,
  onExportPoster,
  onPreviewGift,
  onOpenLetter,
  onRefreshLetter,
  onToast,
}) {
  let activeTab = 'bouquet';
  let activeLetterCat = 'all';
  let activeLetterSubTab = 'paper';
  let selectedSlot = 'all'; // 'all' or numeric slot index
  let lastCover = spec.cover !== 'none' ? spec.cover : 'kraft-pleat';
  let dockOpen = window.innerWidth >= 720;

  const dockEl = document.getElementById('dock');
  const bodyEl = document.getElementById('dockBody');
  const countEl = document.getElementById('pointCount');
  const noteOverlay = document.getElementById('giftNote');
  const btnDockToggle = document.getElementById('btnDock');
  const btnCoverToggle = document.getElementById('btnCover');
  const btnTurn = document.getElementById('btnTurn');
  const btnPause = document.getElementById('btnPause');

  const isNarrow = () => window.innerWidth < 720;

  function syncBodyFlags() {
    dockEl.classList.toggle('is-collapsed', !dockOpen);
    document.body.classList.toggle('dock-hidden', !dockOpen);
    document.body.classList.toggle('dock-open', dockOpen);
    setPillLabel(btnDockToggle, dockOpen ? 'Hide studio' : 'Studio', isNarrow() ? (dockOpen ? 'Close' : 'Studio') : null);
    btnDockToggle.classList.toggle('is-active', dockOpen);
    btnDockToggle.setAttribute('aria-pressed', String(dockOpen));
  }

  // Buttons hold a .pill-lbl span plus a <kbd> hint; only the label text changes.
  return {};
}
