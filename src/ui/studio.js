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
  function setPillLabel(btn, label, narrowLabel = null) {
    const lbl = btn.querySelector('.pill-lbl');
    const textValue = narrowLabel ?? label;
    if (lbl) lbl.textContent = textValue;
    else btn.textContent = textValue;
  }

  function syncTransport() {
    const hasCover = spec.cover !== 'none';
    const narrow = isNarrow();
    btnCoverToggle.classList.toggle('is-active', hasCover);
    btnCoverToggle.setAttribute('aria-pressed', String(hasCover));
    btnTurn.classList.toggle('is-active', viewport.state.autoSpin);
    btnTurn.setAttribute('aria-pressed', String(viewport.state.autoSpin));
    setPillLabel(btnPause, viewport.state.paused ? 'Play' : 'Pause');
    btnPause.classList.toggle('is-active', viewport.state.paused);
    setPillLabel(document.getElementById('btnCopyPng'), 'Copy PNG', narrow ? 'PNG' : null);
    noteOverlay.textContent = spec.note ? spec.note : '';
  }

  function update(syncUrl = true) {
    if (spec.cover !== 'none') lastCover = spec.cover;
    onChange(spec);
    if (syncUrl) {
      scheduleDraftSave(spec);
    }
    syncTransport();
    renderTabBody();
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function makeSection(label, rightText) {
    const sec = el('div', 'section');
    const lbl = el('div', 'section-label');
    lbl.append(el('span', '', label));
    if (rightText !== undefined) lbl.append(el('span', 'section-value', rightText));
    sec.append(lbl);
    return sec;
  }

  function addOptionGrid(parent, items, {
    cols = 2,
    spanFirst = false,
    center = true,
    compact = false,
    btnClass = '',
    marginTop = '',
    isActive = () => false,
    labelOf = item => item.name,
    decorate,
    onPick,
  }) {
    const grid = el('div', `grid-${cols}`);
    if (marginTop) grid.style.marginTop = marginTop;
    items.forEach((item, idx) => {
      const spanCls = spanFirst && idx === 0 ? ' is-span' : '';
      const centerCls = (center || (spanFirst && idx === 0)) ? ' is-center' : '';
      const compactCls = compact ? ' is-compact' : '';
      const extraCls = btnClass ? ` ${btnClass}` : '';
      const actCls = isActive(item, idx) ? ' is-active' : '';
      const b = el('button', `opt-btn${spanCls}${centerCls}${compactCls}${extraCls}${actCls}`);
      b.type = 'button';
      if (decorate) decorate(b, item, idx);
      else b.textContent = labelOf(item, idx);
      b.addEventListener('click', () => onPick(item, idx));
      grid.append(b);
    });
    parent.append(grid);
    return grid;
  }

  function renderBouquetTab(root) {
    const sPres = makeSection('Curated Recipes');
    addOptionGrid(sPres, PRESETS, {
      spanFirst: true,
      center: false,
      isActive: p => spec.preset === p.id,
      onPick: p => {
        const next = createSpecFromPreset(p.id);
        next.note = spec.note;
        next.style = spec.style;
        next.fx = { ...spec.fx };
        next.letter = { ...(spec.letter || createDefaultLetter()) };
        Object.assign(spec, next);
        selectedSlot = 'all';
        update();
        onToast(p.name);
      },
    });
    root.append(sPres);

    const sLay = makeSection('Arrangement');
    addOptionGrid(sLay, Object.values(LAYOUTS), {
      spanFirst: true,
      isActive: l => spec.layout === l.id,
      onPick: l => {
        spec.preset = 'custom';
        applyLayoutToSpec(spec, l.id);
        if (typeof selectedSlot === 'number' && selectedSlot >= spec.slots.length) selectedSlot = 'all';
        update();
      },
    });
    root.append(sLay);

    const sTh = makeSection('Color Harmony');
    const stackT = el('div', 'stack');
    Object.values(COLOR_THEMES).forEach(th => {
      const b = el('button', `opt-btn theme-row${spec.theme === th.id ? ' is-active' : ''}`);
      b.type = 'button';
      b.append(el('span', '', th.name));
      const strip = el('span', 'swatch-strip');
      th.swatches.forEach(hex => {
        const dot = el('span', 'swatch-dot');
        dot.style.background = hex;
        strip.append(dot);
      });
      b.append(strip);
      b.addEventListener('click', () => {
        spec.preset = 'custom';
        applyThemeToSpec(spec, th.id);
        update();
      });
      stackT.append(b);
    });
    sTh.append(stackT);
    root.append(sTh);
  }

  return {};
}
