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
  getExpiry,
  setExpiry,
  getSentGifts,
  onCopySentGift,
  onUpdateSentGift,
  onDeleteSentGift,
  onExportPoster,
  onPreviewGift,
  onOpenLetter,
  onRefreshLetter,
  onSyncGiftControls,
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

  function getActiveSlot() {
    if (selectedSlot === 'all') return spec.slots[0];
    return spec.slots[selectedSlot] || spec.slots[0];
  }

  function mutateSelectedSlots(fn) {
    spec.preset = 'custom';
    if (selectedSlot === 'all') {
      spec.slots.forEach(fn);
    } else if (spec.slots[selectedSlot]) {
      fn(spec.slots[selectedSlot]);
    }
    update();
  }

  function renderFlowersTab(root) {
    const active = getActiveSlot();
    const sSlot = makeSection('Bloom Target', selectedSlot === 'all' ? `All (${spec.slots.length})` : active.label);
    const strip = el('div', 'slot-strip');

    const allBtn = el('button', `slot-chip is-wide${selectedSlot === 'all' ? ' is-active' : ''}`, 'All');
    allBtn.type = 'button';
    allBtn.addEventListener('click', () => { selectedSlot = 'all'; renderTabBody(); });
    strip.append(allBtn);

    spec.slots.forEach((sl, idx) => {
      const b = el('button', `slot-chip${selectedSlot === idx ? ' is-active' : ''}`, String(idx + 1).padStart(2, '0'));
      b.type = 'button';
      b.title = `${sl.label} (${SPECIES[sl.species]?.name || sl.species})`;
      b.addEventListener('click', () => { selectedSlot = idx; renderTabBody(); });
      strip.append(b);
    });
    sSlot.append(strip);
    root.append(sSlot);

    const sSp = makeSection('Species');
    const gSp = el('div', 'grid-3');
    const SPECIES_SHORT = {
      lily: 'Lily', peony: 'Peony', rose: 'Rose',
      iris: 'Iris', dahlia: 'Dahlia', anemone: 'Anemone',
      orchid: 'Orchid', tulip: 'Tulip', sunflower: 'Sunflower',
    };
    const allMatchSpecies = selectedSlot === 'all'
      ? spec.slots.every(s => s.species === spec.slots[0].species)
      : false;
    SPECIES_LIST.forEach(sp => {
      const isActive = selectedSlot === 'all' ? (allMatchSpecies && active.species === sp.id) : active.species === sp.id;
      const b = el('button', `opt-btn is-center is-compact${isActive ? ' is-active' : ''}`, SPECIES_SHORT[sp.id] || sp.name);
      b.type = 'button';
      b.title = `${sp.name} (${sp.latin})`;
      b.addEventListener('click', () => {
        mutateSelectedSlots(sl => { sl.species = sp.id; });
      });
      gSp.append(b);
    });
    sSp.append(gSp);
    root.append(sSp);

    const sCol = makeSection('Petal Colors');
    const cRow = el('div', 'color-row');
    [
      ['primary', 'Heart'],
      ['rim', 'Edge'],
      ['accent', 'Center'],
    ].forEach(([key, label]) => {
      const wrap = el('label', 'color-well');
      const inp = el('input');
      inp.type = 'color';
      inp.value = active[key];
      inp.addEventListener('input', e => {
        const val = e.target.value;
        mutateSelectedSlots(sl => { sl[key] = val; });
      });
      wrap.append(inp, el('span', '', label));
      cRow.append(wrap);
    });
    sCol.append(cRow);

    if (selectedSlot !== 'all') {
      const row = el('div', 'slider-row');
      row.style.marginTop = '10px';
      const head = el('div', 'slider-head');
      head.append(el('span', '', 'Bloom Scale'), el('span', '', `${active.scale.toFixed(2)}×`));
      const rng = el('input');
      rng.type = 'range';
      rng.min = '0.70';
      rng.max = '1.40';
      rng.step = '0.02';
      rng.value = String(active.scale);
      rng.addEventListener('input', e => {
        const v = parseFloat(e.target.value);
        mutateSelectedSlots(sl => { sl.scale = v; });
      });
      row.append(head, rng);
      sCol.append(row);
    }
    root.append(sCol);

    const sFil = makeSection('Fillers & Greenery');
    const gFil = el('div', 'grid-2');
    [
      ['buds', 'Ribbed Buds'],
      ['babys', "Baby's Breath"],
      ['leaves', 'Foliage Leaves'],
      ['eucalyptus', 'Eucalyptus'],
      ['lavender', 'Lavender Spikes'],
      ['fern', 'Pressed Fern'],
    ].forEach(([key, label]) => {
      const b = el('button', `opt-btn${spec.fillers[key] ? ' is-active' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => {
        spec.preset = 'custom';
        spec.fillers[key] = !spec.fillers[key];
        update();
      });
      gFil.append(b);
    });
    sFil.append(gFil);
    root.append(sFil);
  }

  function renderCoverTab(root) {
    const sCov = makeSection('Cover / Vessel');
    addOptionGrid(sCov, Object.values(COVERS), {
      spanFirst: true,
      center: false,
      isActive: c => spec.cover === c.id,
      labelOf: c => (c.id === 'none' ? 'Hand-Tied (No Wrap)' : c.name),
      onPick: c => {
        spec.preset = 'custom';
        spec.cover = c.id;
        update();
      },
    });
    root.append(sCov);

    if (spec.cover !== 'none' && spec.cover !== 'glass-vase') {
      const sTint = makeSection(spec.cover === 'ceramic-vase' ? 'Vessel Glaze' : 'Wrap Tints');
      const tintPairs = spec.cover === 'ceramic-vase'
        ? [['wrapTint', 'Glaze Tone']]
        : [['wrapTint', 'Outer'], ['wrapInner', 'Inner']];
      const row = el('div', tintPairs.length > 1 ? 'grid-2' : '');
      tintPairs.forEach(([key, lbl]) => {
        const w = el('label', 'color-well');
        const inp = el('input');
        inp.type = 'color';
        inp.value = spec[key];
        inp.addEventListener('input', e => {
          spec.preset = 'custom';
          spec[key] = e.target.value;
          update();
        });
        w.append(inp, el('span', '', lbl));
        row.append(w);
      });
      sTint.append(row);
      root.append(sTint);
    }

    const sRib = makeSection('Ribbon Style');
    addOptionGrid(sRib, Object.values(RIBBONS), {
      isActive: r => spec.ribbon === r.id,
      onPick: r => {
        spec.preset = 'custom';
        spec.ribbon = r.id;
        update();
      },
    });

    if (spec.ribbon !== 'none') {
      const w = el('label', 'color-well');
      w.style.marginTop = '8px';
      const inp = el('input');
      inp.type = 'color';
      inp.value = spec.ribbonTint;
      inp.addEventListener('input', e => {
        spec.preset = 'custom';
        spec.ribbonTint = e.target.value;
        update();
      });
      w.append(inp, el('span', '', 'Ribbon Color'));
      sRib.append(w);
    }
    root.append(sRib);
  }

  function renderStyleTab(root) {
    const PRINT_IDS = new Set(['pressed', 'cyanotype', 'riso', 'plate']);
    const studioStyles = Object.values(STYLES).filter(s => !PRINT_IDS.has(s.id));
    const printStyles = Object.values(STYLES).filter(s => PRINT_IDS.has(s.id));

    const pickStyle = st => {
      spec.style = st.id;
      update();
      onToast(`Style: ${st.name}`);
    };

    const sStyle = makeSection('Studio Renderers');
    addOptionGrid(sStyle, studioStyles, {
      spanFirst: true,
      isActive: st => spec.style === st.id,
      labelOf: st => (st.id === 'point-line' ? 'Point-Line WebGL' : st.name),
      onPick: pickStyle,
    });
    root.append(sStyle);

    const sPrint = makeSection('Botanical Prints');
    addOptionGrid(sPrint, printStyles, {
      isActive: st => spec.style === st.id,
      onPick: pickStyle,
    });
    root.append(sPrint);

    const fxGroups = {
      'velvet-3d': ['Lighting Mood', Object.values(LIGHTING_MOODS), 'mood', 3],
      pixel: ['Pixel Palette', Object.values(PIXEL_PALETTES), 'pixelPalette', 2],
      ascii: ['Sky ASCII Palette', Object.values(ASCII_MODES), 'asciiMode', 3],
      riso: ['Risograph Ink Pair', Object.values(RISO_PALETTES), 'risoPalette', 2],
    };
    const fxSpec = fxGroups[spec.style];
    if (fxSpec) {
      const [label, items, key, cols] = fxSpec;
      const sOpt = makeSection(label);
      addOptionGrid(sOpt, items, {
        cols,
        isActive: item => spec.fx[key] === item.id,
        onPick: item => {
          spec.fx[key] = item.id;
          onChange(spec, { fxOnly: true });
          renderTabBody();
          scheduleDraftSave(spec);
        },
      });
      root.append(sOpt);
    }

    const slidersByStyle = {
      'point-line': [
        ['pointScale', 'Point Size', 0.65, 1.50, 0.05, v => `${v.toFixed(2)}×`],
        ['hairAmp', 'Rim Filaments', 0.0, 1.80, 0.05, v => `${Math.round(v * 100)}%`],
        ['connAlpha', 'Constellation Web', 0.0, 0.35, 0.01, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Breeze Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      'velvet-3d': [
        ['bloom', 'Bloom Glow', 0.0, 0.90, 0.05, v => `${Math.round(v * 100)}%`],
        ['sheen', 'Petal Sheen', 0.0, 1.20, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Breeze Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      pixel: [
        ['pixelSize', 'Pixel Size', 2, 8, 1, v => `${Math.round(v)}px`],
        ['pixelDither', 'Bayer Dither', 0.0, 1.5, 0.1, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Breeze Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      ascii: [
        ['asciiCols', 'Grid Columns', 64, 150, 4, v => `${Math.round(v)}ch`],
        ['flowSpeed', 'Sky Drift Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      paper: [
        ['inkStrength', 'Ink Line Weight', 0.0, 0.90, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Breeze Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      pressed: [
        ['inkStrength', 'Pressed Edge', 0.0, 1.00, 0.05, v => `${Math.round(v * 100)}%`],
        ['printGrain', 'Cotton Grain', 0.0, 1.20, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Gentle Drift', 0.0, 1.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      cyanotype: [
        ['printGrain', 'Wash Texture', 0.0, 1.20, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Gentle Drift', 0.0, 1.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      riso: [
        ['inkStrength', 'Overprint Ink', 0.0, 1.00, 0.05, v => `${Math.round(v * 100)}%`],
        ['printGrain', 'Halftone Grain', 0.2, 1.30, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Gentle Drift', 0.0, 1.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      plate: [
        ['inkStrength', 'Etching Ink', 0.0, 1.00, 0.05, v => `${Math.round(v * 100)}%`],
        ['printGrain', 'Paper Aging', 0.0, 1.20, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Gentle Drift', 0.0, 1.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      wireframe: [
        ['bloom', 'Line Glow', 0.0, 0.90, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Breeze Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
      crystal: [
        ['bloom', 'Facet Specular', 0.0, 0.90, 0.05, v => `${Math.round(v * 100)}%`],
        ['flowSpeed', 'Breeze Speed', 0.0, 2.00, 0.05, v => `${v.toFixed(2)}×`],
      ],
    };

    const sFx = makeSection('Style Tuning');
    (slidersByStyle[spec.style] || slidersByStyle['point-line']).forEach(([key, label, min, max, step, fmt]) => {
      const row = el('div', 'slider-row');
      const head = el('div', 'slider-head');
      const valSpan = el('span', '', fmt(spec.fx[key] ?? 1));
      head.append(el('span', '', label), valSpan);
      const inp = el('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(spec.fx[key] ?? 1);
      inp.addEventListener('input', e => {
        spec.fx[key] = parseFloat(e.target.value);
        valSpan.textContent = fmt(spec.fx[key]);
        onChange(spec, { fxOnly: true });
        scheduleDraftSave(spec);
      });
      row.append(head, inp);
      sFx.append(row);
    });
    root.append(sFx);

    const sNote = makeSection('Gift Note');
    const inp = el('input', 'text-input');
    inp.type = 'text';
    inp.maxLength = 140;
    inp.placeholder = 'Optional note shown on stage...';
    inp.value = spec.note || '';
    inp.addEventListener('input', e => {
      spec.note = e.target.value;
      noteOverlay.textContent = spec.note;
      scheduleDraftSave(spec);
    });
    sNote.append(inp);
    root.append(sNote);

    const sExp = makeSection('Share & Export');
    const stack = el('div', 'stack');
    const bGift = el('button', 'opt-btn is-center is-active', 'Copy Shareable Gift Link');
    bGift.type = 'button';
    bGift.addEventListener('click', () => onCopyGiftLink?.());

    const row = el('div', 'grid-2');
    const bCopy = el('button', 'opt-btn is-center', 'Copy PNG');
    bCopy.type = 'button';
    bCopy.addEventListener('click', onCopyPng);
    const bDl = el('button', 'opt-btn is-center', 'Download PNG');
    bDl.type = 'button';
    bDl.addEventListener('click', onDownloadPng);
    row.append(bCopy, bDl);
    stack.append(bGift, row);
    if (spec.style === 'ascii' && onCopyAscii) {
      const bAsc = el('button', 'opt-btn is-center is-active', 'Copy ASCII Text');
      bAsc.type = 'button';
      bAsc.addEventListener('click', onCopyAscii);
      stack.append(bAsc);
    }
    sExp.append(stack);
    root.append(sExp);
  }

  function makeFieldLabel(text, inputEl) {
    const wrap = el('label', 'field-group');
    wrap.append(el('span', 'field-label', text), inputEl);
    return wrap;
  }

  function buildPhotoSection(lt, syncLetter) {
    const sPhoto = makeSection('Photo', lt.photo ? `${Math.round(photoBytes(lt.photo) / 1024)} KB` : 'Optional');
    const file = el('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;

    const takeFile = async f => {
      if (!f) return;
      if (!/^image\//.test(f.type || '')) { onToast('That file is not an image'); return; }
      onToast('Shrinking your photo…');
      try {
        const out = await compressPhoto(f);
        lt.photo = out.dataUrl;
        syncLetter(true);
        onToast(`Photo added · ${Math.round(out.bytes / 1024)} KB in the link`);
      } catch {
        onToast('Could not read that photo. Try a JPG or PNG.');
      }
    };
    file.addEventListener('change', () => { takeFile(file.files?.[0]); file.value = ''; });

    const ICON_IMG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></g></svg>';
    const ICON_SWAP = '<svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8a6 6 0 0 1 10.5-3.5L16 6"/><path d="M16 2.5V6h-3.5"/><path d="M16 12a6 6 0 0 1-10.5 3.5L4 14"/><path d="M4 17.5V14h3.5"/></g></svg>';
    const ICON_TRASH = '<svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 5.5h13M8 5.5V4h4v1.5M5.5 5.5l.7 10.2a1.5 1.5 0 0 0 1.5 1.3h4.6a1.5 1.5 0 0 0 1.5-1.3l.7-10.2"/></g></svg>';

    const wireDrop = target => {
      target.addEventListener('dragover', e => { e.preventDefault(); target.classList.add('is-over'); });
      target.addEventListener('dragleave', () => target.classList.remove('is-over'));
      target.addEventListener('drop', e => {
        e.preventDefault();
        target.classList.remove('is-over');
        takeFile(e.dataTransfer?.files?.[0]);
      });
    };

    if (!lt.photo) {
      const drop = el('button', 'photo-drop');
      drop.type = 'button';
      const icon = el('span', 'photo-drop-icon');
      icon.innerHTML = ICON_IMG;
      const copy = el('span', 'photo-drop-copy');
      copy.append(el('span', 'photo-drop-title', 'Add a photo'), el('span', 'photo-drop-sub', 'Click or drop an image'));
      drop.append(icon, copy, el('span', 'photo-drop-chip', 'Browse'));
      drop.addEventListener('click', () => file.click());
      wireDrop(drop);
      sPhoto.append(drop, file, el('p', 'photo-hint', 'It appears beside the bouquet and taped to the letter.'));
      return sPhoto;
    }

    const card = el('div', 'photo-card');
    const img = el('img');
    img.src = lt.photo;
    img.alt = lt.photoCaption || 'Attached photo';
    const actions = el('div', 'photo-card-actions');
    const iconBtn = (svg, label, fn) => {
      const b = el('button', 'photo-card-btn');
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.innerHTML = svg;
      b.addEventListener('click', fn);
      return b;
    };
    actions.append(
      iconBtn(ICON_SWAP, 'Replace photo', () => file.click()),
      iconBtn(ICON_TRASH, 'Remove photo', () => {
        lt.photo = '';
        lt.photoCaption = '';
        syncLetter(true);
        onToast('Photo removed');
      }),
    );
    card.append(img, actions);
    wireDrop(card);

    const cap = el('input', 'text-input photo-caption');
    cap.type = 'text';
    cap.maxLength = 60;
    cap.placeholder = 'Add a caption…';
    cap.value = lt.photoCaption || '';
    cap.setAttribute('aria-label', 'Photo caption');
    cap.addEventListener('input', e => {
      lt.photoCaption = e.target.value;
      syncLetter(false);
    });
    sPhoto.append(card, cap, file, el('p', 'photo-hint', 'Sent inside the gift link. Very long links can break in Discord or SMS.'));    return sPhoto;
  }

  function renderLetterTab(root) {
    if (!spec.letter) spec.letter = createDefaultLetter();
    const lt = spec.letter;
    const syncLetter = (redrawDock = false) => {
      scheduleDraftSave(spec);
      onRefreshLetter?.();
      if (redrawDock) renderTabBody();
    };

    const sHero = makeSection('Keepsake Letter', lt.enabled ? 'Attached' : 'Off');
    const heroBtns = el('div', 'grid-2');
    const bAttach = el('button', `opt-btn is-center${lt.enabled ? ' is-active' : ''}`, lt.enabled ? 'Letter: On' : 'Attach Letter');
    bAttach.type = 'button';
    bAttach.addEventListener('click', () => {
      lt.enabled = !lt.enabled;
      syncLetter(true);
    });
    const bOpenSheet = el('button', 'opt-btn is-center is-active', 'Write on Page');
    bOpenSheet.type = 'button';
    bOpenSheet.addEventListener('click', () => {
      lt.enabled = true;
      syncLetter(true);
      onOpenLetter?.(true);
    });
    heroBtns.append(bAttach, bOpenSheet);
    sHero.append(heroBtns);

    const subBar = el('div', 'subtabs');
    [
      ['paper', 'Paper'],
      ['write', 'Write'],
      ['seal', 'Seal & Send'],
    ].forEach(([id, label]) => {
      const b = el('button', `subtab-btn${activeLetterSubTab === id ? ' is-active' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => {
        activeLetterSubTab = id;
        renderTabBody();
      });
      subBar.append(b);
    });
    sHero.append(subBar);
    root.append(sHero);

    if (activeLetterSubTab === 'paper') {
      const sCat = makeSection('Stationery Sheets', `${LETTER_TEMPLATES.length} pages`);
      const catRow = el('div', 'slot-strip');
      LETTER_CATEGORIES.forEach(cat => {
        const b = el('button', `slot-chip${activeLetterCat === cat.id ? ' is-active' : ''}`, cat.name);
        b.type = 'button';
        b.addEventListener('click', () => {
          activeLetterCat = cat.id;
          renderTabBody();
        });
        catRow.append(b);
      });
      sCat.append(catRow);

      const filtered = activeLetterCat === 'all'
        ? LETTER_TEMPLATES
        : LETTER_TEMPLATES.filter(t => t.category === activeLetterCat);
      const gTpl = el('div', 'lt-tpl-grid');
      filtered.forEach(tpl => {
        const b = el('button', `opt-btn lt-tpl-btn${lt.template === tpl.id ? ' is-active' : ''}`);
        b.type = 'button';
        b.title = tpl.name;
        const thumb = el('span', 'lt-tpl-thumb');
        thumb.innerHTML = buildTemplateThumb(tpl, lt);
        b.append(thumb, el('span', 'lt-tpl-lbl', tpl.name));
        b.addEventListener('click', () => {
          lt.enabled = true;
          lt.template = tpl.id;
          syncLetter(true);
        });
        gTpl.append(b);
      });
      sCat.append(gTpl);
      root.append(sCat);

      const sRul = makeSection('Page Ruling');
      addOptionGrid(sRul, Object.values(LETTER_RULINGS), {
        cols: 3,
        compact: true,
        isActive: rl => lt.ruling === rl.id,
        onPick: rl => { lt.ruling = rl.id; syncLetter(true); },
      });
      root.append(sRul);
      return;
    }

    if (activeLetterSubTab === 'write') {
      const sMsg = makeSection('Message Draft');
      const starters = el('div', 'grid-2');
      LETTER_STARTERS.forEach(st => {
        const b = el('button', 'opt-btn is-center is-compact', st.name);
        b.type = 'button';
        b.title = `Insert "${st.name}" starter`;
        b.addEventListener('click', () => {
          lt.enabled = true;
          lt.to = st.to;
          lt.body = st.body;
          lt.from = st.from;
          syncLetter(true);
          onToast(`Inserted ${st.name} draft`);
        });
        starters.append(b);
      });
      sMsg.append(starters);

      const fStack = el('div', 'stack');
      fStack.style.marginTop = '10px';
      const inTitle = el('input', 'text-input lt-sync-input');
      inTitle.type = 'text';
      inTitle.maxLength = 60;
      inTitle.dataset.ltField = 'headerText';
      inTitle.placeholder = resolveTemplate(lt.template).defaultHeader || 'Optional title at the top';
      inTitle.value = lt.headerText || '';
      inTitle.addEventListener('input', e => {
        lt.headerText = e.target.value;
        syncLetter(false);
      });
      const inTo = el('input', 'text-input lt-sync-input');
      inTo.type = 'text';
      inTo.dataset.ltField = 'to';
      inTo.placeholder = 'My favorite person,';
      inTo.value = lt.to || '';
      inTo.addEventListener('input', e => {
        lt.enabled = true;
        lt.to = e.target.value;
        syncLetter(false);
      });
      const inBody = el('textarea', 'text-input lt-sidebar-area lt-sync-input');
      inBody.rows = 4;
      inBody.dataset.ltField = 'body';
      inBody.placeholder = 'Type your message or click "Write on Page"...';
      inBody.value = lt.body || '';
      inBody.addEventListener('input', e => {
        lt.enabled = true;
        lt.body = e.target.value;
        syncLetter(false);
      });
      const inFrom = el('input', 'text-input lt-sync-input');
      inFrom.type = 'text';
      inFrom.dataset.ltField = 'from';
      inFrom.placeholder = 'Always yours';
      inFrom.value = lt.from || '';
      inFrom.addEventListener('input', e => {
        lt.enabled = true;
        lt.from = e.target.value;
        syncLetter(false);
      });
      const inFooter = el('input', 'text-input lt-sync-input');
      inFooter.type = 'text';
      inFooter.maxLength = 60;
      inFooter.dataset.ltField = 'footerText';
      inFooter.placeholder = 'Optional ribbon caption';
      inFooter.value = lt.footerText || '';
      inFooter.addEventListener('input', e => {
        lt.footerText = e.target.value;
        syncLetter(false);
      });
      fStack.append(
        makeFieldLabel('Title', inTitle),
        makeFieldLabel('Recipient Greeting', inTo),
        makeFieldLabel('Letter Body', inBody),
        makeFieldLabel('Sign-Off', inFrom),
        makeFieldLabel('Ribbon Caption', inFooter),
      );
      sMsg.append(fStack);
      root.append(sMsg);
      root.append(buildPhotoSection(lt, syncLetter));

      const sTypo = makeSection('Typography & Ink');
      addOptionGrid(sTypo, Object.values(LETTER_FONTS), {
        spanFirst: true,
        isActive: fn => lt.font === fn.id,
        decorate: (b, fn) => {
          b.textContent = fn.name;
          b.style.fontFamily = fn.css;
          if (fn.style) b.style.fontStyle = fn.style;
        },
        onPick: fn => { lt.font = fn.id; syncLetter(true); },
      });

      const inkRow = el('div', 'ink-row');
      inkRow.style.marginTop = '10px';
      const paperTpl = resolveTemplate(lt.template);
      Object.values(LETTER_INKS).forEach(ik => {
        const readable = inkWorksOn(ik.hex, paperTpl);
        const b = el('button', `ink-dot-btn${lt.ink === ik.hex && readable ? ' is-active' : ''}`);
        b.type = 'button';
        b.disabled = !readable;
        b.title = readable ? ik.name : `${ik.name} is too faint on ${paperTpl.name}`;
        b.setAttribute('aria-label', b.title);
        b.style.background = ik.hex;
        b.addEventListener('click', () => {
          lt.ink = ik.hex;
          syncLetter(true);
        });
        inkRow.append(b);
      });
      const bMatch = el('button', 'opt-btn is-center lt-match-btn', 'Match Bouquet Palette');
      bMatch.type = 'button';
      bMatch.addEventListener('click', () => {
        const th = COLOR_THEMES[spec.theme] || COLOR_THEMES['garden-crimson'];
        lt.sealColor = spec.slots[0]?.primary || th.ribbonTint || '#8c1722';
        lt.envelope = spec.theme === 'moonlight' ? 'midnight' : (spec.theme === 'bridal' ? 'sage' : (spec.theme === 'pink-white' ? 'ivory' : 'kraft'));
        syncLetter(true);
        onToast('Matched seal & envelope to bouquet');
      });
      inkRow.append(bMatch);
      sTypo.append(inkRow);
      if (!inkWorksOn(lt.ink || '#2c1d18', paperTpl)) {
        sTypo.append(el('div', 'ink-note', 'Your ink was too faint for this paper, so a readable one is used instead.'));
      }
      root.append(sTypo);
      return;
    }

    const sEnv = makeSection('Envelope & Wax Seal');
    addOptionGrid(sEnv, Object.values(ENVELOPE_STOCKS), {
      spanFirst: true,
      center: false,
      isActive: ev => lt.envelope === ev.id,
      onPick: ev => { lt.enabled = true; lt.envelope = ev.id; syncLetter(true); },
    });
    addOptionGrid(sEnv, Object.values(WAX_SEALS), {
      spanFirst: true,
      marginTop: '8px',
      isActive: sl => lt.seal === sl.id,
      onPick: sl => { lt.enabled = true; lt.seal = sl.id; syncLetter(true); },
    });

    const sealFields = el('div', 'stack');
    sealFields.style.marginTop = '10px';
    const inMono = el('input', 'text-input');
    inMono.type = 'text';
    inMono.maxLength = 6;
    inMono.placeholder = 'e.g. A & S';
    inMono.value = lt.monogram || '';
    inMono.addEventListener('input', e => {
      lt.monogram = e.target.value;
      syncLetter(false);
    });
    const inCity = el('input', 'text-input');
    inCity.type = 'text';
    inCity.maxLength = 24;
    inCity.placeholder = 'HAND-DELIVERED';
    inCity.value = lt.postmarkCity || 'HAND-DELIVERED';
    inCity.addEventListener('input', e => {
      lt.postmarkCity = e.target.value;
      syncLetter(false);
    });
    sealFields.append(
      makeFieldLabel('Wax Seal Monogram', inMono),
      makeFieldLabel('Postmark Location', inCity),
    );
    sEnv.append(sealFields);

    const togRow = el('div', 'grid-2');
    togRow.style.marginTop = '8px';
    const bPm = el('button', `opt-btn is-center${lt.postmark ? ' is-active' : ''}`, lt.postmark ? 'Postmark: On' : 'Postmark: Off');
    bPm.type = 'button';
    bPm.addEventListener('click', () => { lt.postmark = !lt.postmark; syncLetter(true); });
    const bAud = el('button', `opt-btn is-center${lt.audio ? ' is-active' : ''}`, lt.audio ? 'Unfold Chime: On' : 'Unfold Chime: Off');
    bAud.type = 'button';
    bAud.addEventListener('click', () => { lt.audio = !lt.audio; syncLetter(true); });
    togRow.append(bPm, bAud);
    sEnv.append(togRow);

    const lockFields = el('div', 'stack');
    lockFields.style.marginTop = '10px';
    const inLockQ = el('input', 'text-input');
    inLockQ.type = 'text';
    inLockQ.maxLength = 70;
    inLockQ.placeholder = 'e.g. Where did we first meet?';
    inLockQ.value = lt.lockQuestion || '';
    const inLockA = el('input', 'text-input');
    inLockA.type = 'text';
    inLockA.maxLength = 40;
    inLockA.placeholder = lt.lockHash ? 'Answer saved (type to change)' : 'Secret answer to unlock seal...';
    inLockQ.addEventListener('input', e => { lt.lockQuestion = e.target.value; syncLetter(false); });
    inLockA.addEventListener('input', e => {
      lt.lockHash = hashPasscode(e.target.value);
      syncLetter(false);
    });
    lockFields.append(
      makeFieldLabel('Secret Unlock Question (Optional)', inLockQ),
      makeFieldLabel('Secret Answer', inLockA),
    );
    sEnv.append(lockFields);
    root.append(sEnv);

    const sSend = makeSection('Send Bouquet & Letter');
    const sendStack = el('div', 'stack');
    const bGift = el('button', 'opt-btn is-center is-active', 'Copy Shareable Gift Link');
    bGift.type = 'button';
    bGift.addEventListener('click', () => {
      lt.enabled = true;
      syncLetter(false);
      onCopyGiftLink?.();
    });
    const exRow = el('div', 'grid-2');
    const bPrev = el('button', 'opt-btn is-center', 'Preview Gift View');
    bPrev.type = 'button';
    bPrev.addEventListener('click', () => {
      lt.enabled = true;
      syncLetter(false);
      onPreviewGift?.();
    });
    const bPost = el('button', 'opt-btn is-center', 'Save Poster PNG');
    bPost.type = 'button';
    bPost.addEventListener('click', () => onExportPoster?.());
    exRow.append(bPrev, bPost);
    sendStack.append(bGift, exRow);
    sSend.append(sendStack);
    root.append(sSend);

    const sent = getSentGifts?.() || [];
    if (sent.length) {
      const sSent = makeSection('Sent Links', `${sent.length}`);
      const list = el('div', 'sent-list');
      sent.forEach(item => {
        const row = el('div', 'sent-item');
        const top = el('div', 'sent-item-head');
        const info = el('div', 'sent-item-meta');
        info.append(
          el('span', 'sent-item-title', item.label || 'Bouquet'),
          el('span', 'sent-item-id', `/g/${item.id} · ${item.expiry === 'never' ? 'No expiry' : (item.expiry === '30d' ? '30 days' : '1 year')}`),
        );
        top.append(info);
        const acts = el('div', 'sent-item-actions');
        const bCopy = el('button', 'sent-btn', 'Copy');
        bCopy.type = 'button';
        bCopy.addEventListener('click', () => onCopySentGift?.(item.id));
        const bUpd = el('button', 'sent-btn', 'Update');
        bUpd.type = 'button';
        bUpd.title = 'Overwrite this link with your current bouquet and letter';
        bUpd.addEventListener('click', async () => {
          bUpd.disabled = true;
          await onUpdateSentGift?.(item.id);
          bUpd.disabled = false;
        });
        const bDel = el('button', 'sent-btn is-danger', 'Delete');
        bDel.type = 'button';
        bDel.addEventListener('click', async () => {
          bDel.disabled = true;
          await onDeleteSentGift?.(item.id);
          bDel.disabled = false;
        });
        acts.append(bCopy, bUpd, bDel);
        row.append(top, acts);
        list.append(row);
      });
      sSent.append(list);
      root.append(sSent);
    }
  }

  function renderTabBody() {
    bodyEl.innerHTML = '';
    if (activeTab === 'bouquet') renderBouquetTab(bodyEl);
    else if (activeTab === 'flowers') renderFlowersTab(bodyEl);
    else if (activeTab === 'cover') renderCoverTab(bodyEl);
    else if (activeTab === 'letter') renderLetterTab(bodyEl);
    else renderStyleTab(bodyEl);
  }

  // Wire header, tabs & transport controls
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b === btn));
      renderTabBody();
    });
  });

  document.getElementById('btnShuffle').addEventListener('click', () => {
    const layouts = Object.keys(LAYOUTS);
    const themes = Object.keys(COLOR_THEMES);
    const covers = Object.keys(COVERS);
    const ribbons = Object.keys(RIBBONS);
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    spec.preset = 'custom';
    applyLayoutToSpec(spec, pick(layouts));
    applyThemeToSpec(spec, pick(themes));
    spec.cover = pick(covers);
    spec.ribbon = pick(ribbons);
    selectedSlot = 'all';
    update();
    onToast('Shuffled bouquet');
  });

  document.getElementById('btnCloseDock').addEventListener('click', () => {
    dockOpen = false;
    syncBodyFlags();
  });

  document.getElementById('btnDockPreview')?.addEventListener('click', () => onPreviewGift?.());
  document.getElementById('btnDockShare')?.addEventListener('click', () => onCopyGiftLink?.());

  const dockFoot = dockEl.querySelector('.dock-foot');
  const dockCta = dockFoot?.querySelector('.dock-cta');
  const EXPIRY_OPTS = [
    { id: '30d', label: '30d' },
    { id: '1y', label: '1 yr' },
    { id: 'never', label: 'Never' },
  ];
  let syncExpiryPills = () => {};
  if (dockFoot && dockCta && setExpiry) {
    const expRow = el('div', 'dock-expiry');
    expRow.append(el('span', 'dock-expiry-lbl', 'Link lasts'));
    const expSeg = el('div', 'dock-expiry-seg');
    const btns = EXPIRY_OPTS.map(opt => {
      const b = el('button', 'dock-expiry-btn', opt.label);
      b.type = 'button';
      b.dataset.expiry = opt.id;
      b.addEventListener('click', () => {
        setExpiry(opt.id);
        syncExpiryPills();
      });
      expSeg.append(b);
      return b;
    });
    syncExpiryPills = () => {
      const cur = getExpiry?.() || '1y';
      btns.forEach(b => b.classList.toggle('is-active', b.dataset.expiry === cur));
    };
    syncExpiryPills();
    expRow.append(expSeg);
    dockFoot.insertBefore(expRow, dockCta);
  }

  btnDockToggle.addEventListener('click', () => {
    dockOpen = !dockOpen;
    syncBodyFlags();
  });

  btnCoverToggle.addEventListener('click', () => {
    spec.preset = 'custom';
    spec.cover = spec.cover === 'none' ? lastCover : 'none';
    update();
    onToast(spec.cover === 'none' ? 'Wrap off · full 360°' : `Wrap: ${COVERS[spec.cover].name}`);
  });

  btnTurn.addEventListener('click', () => {
    const on = viewport.toggleAutoSpin();
    syncTransport();
    onToast(on ? 'Turntable ON' : 'Turntable OFF');
  });

  btnPause.addEventListener('click', () => {
    const p = viewport.togglePaused();
    syncTransport();
    onToast(p ? 'Paused' : 'Resumed');
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    viewport.reset();
    onToast('View reset');
  });

  document.getElementById('btnCopyPng').addEventListener('click', onCopyPng);

  window.addEventListener('keydown', e => {
    if (document.body.classList.contains('mode-landing')) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const inGiftPreview = document.body.classList.contains('mode-gift');
    const inLetterModal = document.body.classList.contains('letter-open');
    const k = e.key.toLowerCase();
    if (e.key === ' ') {
      e.preventDefault();
      const p = viewport.togglePaused();
      syncTransport();
      onSyncGiftControls?.();
      onToast(p ? 'Paused' : 'Resumed');
    } else if (k === 'h' && !inGiftPreview && !inLetterModal) {
      dockOpen = !dockOpen;
      syncBodyFlags();
    } else if (k === 'w' && !inGiftPreview) {
      btnCoverToggle.click();
    } else if (k === 'a') {
      const on = viewport.toggleAutoSpin();
      syncTransport();
      onSyncGiftControls?.();
      onToast(on ? 'Turntable ON' : 'Turntable OFF');
    } else if (k === 'r') {
      viewport.reset();
      onToast('View reset');
    } else if (k === 's' && !inGiftPreview) {
      const keys = Object.keys(STYLES);
      const next = keys[(keys.indexOf(spec.style) + 1) % keys.length];
      spec.style = next;
      update();
      onToast(`Style: ${STYLES[next].name}`);
    } else if (k === 'c' && !e.ctrlKey && !e.metaKey) {
      onCopyPng();
    }
  });

  syncBodyFlags();
  syncTransport();
  renderTabBody();
  window.addEventListener('resize', () => {
    syncBodyFlags();
    syncTransport();
  });

  return {
    setPointCount(n, unit = 'pts') {
      countEl.textContent = `${Math.round(n / 1000)}k ${unit}`;
    },
    refreshTransport() {
      dockOpen = !document.body.classList.contains('dock-hidden') && document.body.classList.contains('dock-open');
      syncBodyFlags();
      syncTransport();
    },
    setTab(tabName) {
      activeTab = tabName;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tabName));
      renderTabBody();
    },
    setDockOpen(open) {
      dockOpen = open;
      syncBodyFlags();
      syncTransport();
    },
    syncLetterFields() {
      const lt = spec.letter || {};
      bodyEl.querySelectorAll('.lt-sync-input').forEach(inp => {
        const f = inp.dataset.ltField;
        if (f && document.activeElement !== inp) inp.value = lt[f] || '';
      });
    },
    refreshSentGifts() {
      if (activeTab === 'letter' && activeLetterSubTab === 'seal') renderTabBody();
    },
  };
}
