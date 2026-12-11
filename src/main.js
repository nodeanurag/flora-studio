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

const SHORT_GIFT_PATH = /^\/g\/([A-Za-z0-9_-]{8,12})\/?$/;
const GIFT_ID = /^[A-Za-z0-9_-]{8,12}$/;
let shortGiftFailed = false;

async function fetchWithTimeout(url, options = {}, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal, credentials: 'same-origin' });
  } finally {
    clearTimeout(timer);
  }
}

/** Opens a short link (/g/:id) by loading the stored gift fragment from the Worker. */
async function loadShortGift() {
  const m = SHORT_GIFT_PATH.exec(location.pathname);
  if (!m) return null;
  try {
    const res = await fetchWithTimeout(`/api/gift/${m[1]}`, { headers: { Accept: 'text/plain' } });
    if (res.ok) {
      const found = await decodeHashStateAsync(`#${(await res.text()).trim()}`);
      if (found) return found;
    }
  } catch {}
  shortGiftFailed = true;
  try { history.replaceState(null, '', '/'); } catch {}
  return null;
}

/** Saves the gift on the Worker and returns its short URL, or null if that isn't possible right now. */
async function createShortGiftUrl(hash) {
  if (!hash.startsWith('#g2=')) return null;
  try {
    const res = await fetchWithTimeout('/api/gift', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: hash.slice(1),
    }, 6000);
    if (!res.ok) return null;
    const { id } = await res.json();
    return typeof id === 'string' && GIFT_ID.test(id) ? `${location.origin}/g/${id}` : null;
  } catch {
    return null;
  }
}

/**
 * Safari only allows clipboard writes during the click itself. Handing it a ClipboardItem that
 * holds a promise keeps that permission while the short link is being created.
 */
async function copyTextAsync(textPromise) {
  if (window.ClipboardItem && navigator.clipboard?.write) {
    try {
      const blob = textPromise.then(t => new Blob([t], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      return await textPromise;
    } catch {}
  }
  const text = await textPromise;
  await navigator.clipboard.writeText(text);
  return text;
}

const decoded = (await loadShortGift()) || await decodeHashStateAsync(location.hash);
const startDraft = !decoded && /^#studio\b/i.test(location.hash || '') ? loadDraft() : null;
const initialSpec = decoded?.spec || startDraft || createSpecFromPreset('mixed-360');
let landingBaseline = '';
const isGiftMode = Boolean(decoded?.viewOnly);
const hasDirectHash = Boolean(decoded) || /^#(g2=|g=|g0=|b=|studio\b)/i.test(location.hash || '');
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

function syncScene(spec, opts = {}) {
  const st = spec.style;
  const isPoint = st === 'point-line';
  const isAscii = st === 'ascii';

  canvasGL.style.display = isPoint ? 'block' : 'none';
  canvasAscii.style.display = isAscii ? 'block' : 'none';
  canvas3D.style.display = (!isPoint && !isAscii) ? 'block' : 'none';

  document.body.classList.toggle('theme-paper', LIGHT_PAPER_STYLES.has(st));
  document.body.classList.toggle('theme-cyan', st === 'cyanotype');
  canvas3D.classList.toggle('is-pixel', st === 'pixel');
  updateSpecimenTag(spec);

  if (isPoint) {
    const r = getRenderer.point();
    if (!opts.fxOnly) {
      activeLod = currentLod();
      const dirty = store.sync(spec, activeLod);
      r.syncBuffers(store, dirty);
      uiApi?.setPointCount(countPoints(), 'pts');
    }
    r.resize();
  } else {
    const r = getRenderer.three();
    if (!opts.fxOnly) {
      r.syncScene(spec);
      uiApi?.setPointCount(r.triCount, 'tris');
    }
    r.resize();
    if (isAscii) getRenderer.ascii().resize();
  }
}

let t = 0;
let xOff = isLanding && window.innerWidth >= 720
  ? 0.34
  : (!isGiftMode && !isLanding && window.innerWidth >= 720 ? 312 / Math.max(720, window.innerWidth) : 0);
let yOff = isLanding && window.innerWidth < 720 ? -0.46 : 0;

function renderCurrentRenderer(view) {
  if (initialSpec.style === 'point-line') {
    pointRenderer?.render(t, view, initialSpec);
  } else if (initialSpec.style === 'ascii') {
    if (threeRenderer && asciiRenderer) asciiRenderer.render(t, view, initialSpec, threeRenderer);
  } else {
    threeRenderer?.render(t, view, initialSpec);
  }
}

function captureCenteredSnapshot(fn) {
  const view = viewport.step(0, t);
  const prevX = view.xOff;
  const prevY = view.yOff;
  view.xOff = 0;
  view.yOff = 0;
  renderCurrentRenderer(view);
  try {
    return fn(activeCanvas());
  } finally {
    view.xOff = prevX;
    view.yOff = prevY;
    renderCurrentRenderer(view);
  }
}

async function copyPng() {
  let blobPromise = null;
  captureCenteredSnapshot(cv => {
    if (navigator.clipboard && window.ClipboardItem) {
      blobPromise = new Promise((resolve, reject) =>
        cv.toBlob(b => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/png')
      );
    }
  });
  if (blobPromise) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
      showToast('Copied PNG to clipboard');
      return;
    } catch {}
  }
  downloadPng();
}

function downloadPng() {
  captureCenteredSnapshot(cv => {
    const a = document.createElement('a');
    a.download = `bouquet-${initialSpec.style}-${initialSpec.layout}.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
    showToast(`Saved bouquet-${initialSpec.style}-${initialSpec.layout}.png`);
  });
}

async function copyAscii() {
  if (!asciiRenderer) return;
  const txt = asciiRenderer.getTextFrame();
  if (!txt) return;
  try {
    await navigator.clipboard.writeText(txt);
    showToast('Copied ASCII art to clipboard');
    return;
  } catch {}
  const a = document.createElement('a');
  a.download = 'bouquet-ascii.txt';
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
  a.click();
  showToast('Saved bouquet-ascii.txt');
}

let letterOverlay = null;
let previewGift = false;

function exportPoster() {
  captureCenteredSnapshot(cv => exportKeepsakePosterPng(cv, initialSpec, showToast));
}

let photoFrameEl = null;
let photoLightboxEl = null;

function openPhotoLightbox(src, caption) {
  if (!photoLightboxEl) {
    photoLightboxEl = document.createElement('div');
    photoLightboxEl.className = 'photo-lightbox';
    photoLightboxEl.setAttribute('role', 'dialog');
    photoLightboxEl.setAttribute('aria-modal', 'true');
    photoLightboxEl.setAttribute('aria-label', 'Photo');
    photoLightboxEl.addEventListener('click', closePhotoLightbox);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') closePhotoLightbox(); });
    document.body.append(photoLightboxEl);
  }
  photoLightboxEl.replaceChildren(buildPolaroid(src, caption, 'photo-lightbox-print'));
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'photo-lightbox-close';
  close.setAttribute('aria-label', 'Close photo');
  close.textContent = '×';
  photoLightboxEl.append(close);
  photoLightboxEl.classList.add('is-open');
  close.focus();
}

function closePhotoLightbox() {
  photoLightboxEl?.classList.remove('is-open');
}

/** Framed photo standing beside the bouquet; only recipients (and the preview) see it. */
function syncPhotoFrame() {
  const lt = initialSpec.letter;
  const show = document.body.classList.contains('mode-gift') && isSafePhotoDataUrl(lt?.photo);
  if (!show) {
    photoFrameEl?.remove();
    photoFrameEl = null;
    return;
  }
  if (!photoFrameEl) {
    photoFrameEl = document.createElement('button');
    photoFrameEl.type = 'button';
    photoFrameEl.className = 'photo-frame';
    photoFrameEl.setAttribute('data-ui', '');
    photoFrameEl.addEventListener('click', () => openPhotoLightbox(initialSpec.letter.photo, initialSpec.letter.photoCaption));
    document.body.append(photoFrameEl);
  }
  photoFrameEl.setAttribute('aria-label', lt.photoCaption ? `Open photo: ${lt.photoCaption}` : 'Open photo');
  photoFrameEl.replaceChildren(buildPolaroid(lt.photo, lt.photoCaption, 'photo-frame-print'));
}

function mountGiftTransport() {
  const tr = document.querySelector('.transport');
  if (!tr) return;
  tr.replaceChildren();
  const mk = (id, text, cls, fn, key = '') => {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.className = `pill-btn${cls ? ` ${cls}` : ''}`;
    const lbl = document.createElement('span');
    lbl.className = 'pill-lbl';
    lbl.textContent = text;
    b.append(lbl);
    if (key) {
      const k = document.createElement('kbd');
      k.textContent = key;
      b.append(k);
    }
    b.addEventListener('click', fn);
    return b;
  };
  const sep = () => {
    const s = document.createElement('span');
    s.className = 'transport-sep';
    s.setAttribute('aria-hidden', 'true');
    return s;
  };
  const narrow = window.innerWidth < 720;
  const nodes = [];
  if (hasAttachedLetter(initialSpec)) {
    nodes.push(mk('btnGiftEnv', narrow ? 'Letter' : 'Open letter', 'is-primary', () => letterOverlay?.open(false)), sep());
  }
  const bTurn = mk('btnGiftTurn', 'Turn', `is-toggle${viewport.state.autoSpin ? ' is-active' : ''}`, toggleGiftTurn, 'A');
  const bPause = mk('btnGiftPause', 'Pause', '', toggleGiftPause, 'Space');
  const bReset = mk('btnGiftReset', 'Reset', '', () => viewport.reset(), 'R');
  const bPng = mk('btnGiftPng', narrow ? 'PNG' : 'Save PNG', '', downloadPng);
  const bPoster = mk('btnGiftPoster', 'Poster', '', exportPoster);
  nodes.push(bTurn, bPause, bReset, sep(), bPng);
  if (hasAttachedLetter(initialSpec)) nodes.push(bPoster);
  tr.append(...nodes);
}

function toggleGiftTurn() {
  const on = viewport.toggleAutoSpin();
  document.getElementById('btnGiftTurn')?.classList.toggle('is-active', on);
}

function toggleGiftPause() {
  const p = viewport.togglePaused();
  const b = document.getElementById('btnGiftPause');
  if (!b) return;
  b.classList.toggle('is-active', p);
  const lbl = b.querySelector('.pill-lbl');
  if (lbl) lbl.textContent = p ? 'Play' : 'Pause';
}

let stageHintTimer = 0;
function showStageHint() {
  const hint = document.getElementById('stageHint');
  if (!hint || hint.dataset.shown) return;
  hint.dataset.shown = '1';
  const touch = window.matchMedia('(pointer: coarse)').matches;
  hint.textContent = touch ? 'Drag to turn · pinch to zoom' : 'Drag to turn · scroll to zoom';
  hint.classList.add('is-visible');
  const hide = () => {
    clearTimeout(stageHintTimer);
    hint.classList.remove('is-visible');
    stageEl.removeEventListener('pointerdown', hide);
  };
  stageEl.addEventListener('pointerdown', hide);
  stageHintTimer = setTimeout(hide, 5200);
}

syncScene(initialSpec);

function syncLandingScrollFade() {
  if (!isLanding) {
    stageEl.style.opacity = '';
    return;
  }
  const vh = Math.max(360, window.innerHeight);
  const fade = Math.max(0.08, Math.min(1, 1 - window.scrollY / (vh * 0.65)));
  stageEl.style.opacity = fade.toFixed(3);
}

function leaveLandingToStudio({ tab = 'bouquet', style = null } = {}) {
  // Only bring back the saved draft if the visitor didn't pick something on the landing page.
  const draft = landingBaseline && JSON.stringify(initialSpec) === landingBaseline ? loadDraft() : null;
  if (draft) {
    Object.assign(initialSpec, draft);
    letterOverlay?.refresh();
    showToast('Welcome back · your draft is restored');
  }
  if (style && initialSpec.style !== style) initialSpec.style = style;
  if (draft || style) {
    syncScene(initialSpec);
    uiApi?.refreshTransport();
  }
  isLanding = false;
  document.body.classList.remove('mode-landing');
  stageEl.style.opacity = '';
  if (landingEl) landingEl.style.display = 'none';
  window.scrollTo(0, 0);
  uiApi?.setTab(tab);
  uiApi?.setDockOpen(window.innerWidth >= 720);
  keepStudioHash();
  showStageHint();
}

function mountLetterOverlay(giftView) {
  letterStageEl.replaceChildren();
  letterOverlay = createLetterOverlay({
    rootEl: letterStageEl,
    spec: initialSpec,
    isGiftMode: giftView,
    onLetterMutate: giftView ? undefined : () => {
      scheduleDraftSave(initialSpec);
      uiApi?.syncLetterFields?.();
    },
    onToggleOpen: () => uiApi?.refreshTransport?.(),
    onExportPoster: exportPoster,
    onToast: showToast,
  });
}

mountLetterOverlay(isGiftMode);

if (isGiftMode) {
  landingEl?.remove();
  document.body.classList.add('mode-gift', 'dock-hidden');
  document.getElementById('dock')?.remove();
  mountGiftTransport();
  syncPhotoFrame();
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (e.key === ' ') {
      e.preventDefault();
      toggleGiftPause();
    } else if (k === 'r') {
      viewport.reset();
    } else if (k === 'a') {
      toggleGiftTurn();
    }
  });
  showStageHint();
} else {
  function enterRecipientPreview(autoOpenLetter = false) {
    if (isLanding) {
      isLanding = false;
      document.body.classList.remove('mode-landing');
      stageEl.style.opacity = '';
      if (landingEl) landingEl.style.display = 'none';
      window.scrollTo(0, 0);
    }
    previewGift = true;
    document.body.classList.add('mode-gift');
    letterOverlay?.close();
    mountLetterOverlay(true);
    giftBannerEl.replaceChildren();
    const msg = document.createElement('span');
    msg.className = 'gift-banner-msg';
    const dot = document.createElement('span');
    dot.className = 'gift-banner-dot';
    dot.setAttribute('aria-hidden', 'true');
    const strong = document.createElement('strong');
    strong.textContent = 'Preview';
    msg.append(dot, strong, document.createTextNode(' This is what your recipient sees'));
    const ex = document.createElement('button');
    ex.type = 'button';
    ex.className = 'pill-btn is-primary';
    ex.textContent = 'Back to studio';
    ex.addEventListener('click', () => {
      previewGift = false;
      letterOverlay?.close();
      document.body.classList.remove('mode-gift', 'letter-open');
      giftBannerEl.style.display = 'none';
      closePhotoLightbox();
      syncPhotoFrame();
      mountLetterOverlay(false);
      uiApi?.setDockOpen(window.innerWidth >= 720);
      uiApi?.refreshTransport();
    });
    giftBannerEl.append(msg, ex);
    giftBannerEl.style.display = 'flex';
    syncPhotoFrame();
    if (autoOpenLetter) letterOverlay?.open(false);
  }

  uiApi = mountStudio({
    spec: initialSpec,
    onChange: spec => {
      syncScene(spec);
      letterOverlay?.refresh();
    },
    viewport,
    onCopyPng: copyPng,
    onDownloadPng: downloadPng,
    onCopyAscii: copyAscii,
    onCopyGiftLink: async () => {
      // No await before copyTextAsync: Safari needs the clipboard call inside the click.
      const hashPromise = encodeGiftHashAsync(initialSpec);
      const urlPromise = hashPromise.then(async hash => (await createShortGiftUrl(hash)) || `${location.origin}/${hash}`);
      try {
        const url = await copyTextAsync(urlPromise);
        showToast(url.includes('#') ? 'Copied the long gift link · short links are unavailable right now' : 'Gift link copied · paste it anywhere to send');
        return url.length;
      } catch {
        const hash = await hashPromise;
        location.hash = hash;
        showToast('Gift link is in the address bar · copy it to send');
        return location.href.length;
      }
    },
    onExportPoster: exportPoster,
    onPreviewGift: () => enterRecipientPreview(false),
    onOpenLetter: composerMode => letterOverlay?.open(composerMode),
    onRefreshLetter: () => {
      letterOverlay?.refresh();
      syncPhotoFrame();
    },
    onToast: showToast,
  });

  if (initialSpec.style === 'point-line') uiApi.setPointCount(countPoints(), 'pts');
  else uiApi.setPointCount(threeRenderer?.triCount || 0, 'tris');

  if (isLanding && landingEl) {
    document.body.classList.add('mode-landing');
    landingEl.style.display = 'block';
    mountLandingPage({
      rootEl: landingEl,
      spec: initialSpec,
      onSelectPreset: presetId => {
        const next = createSpecFromPreset(presetId);
        next.letter = { ...(initialSpec.letter || {}) };
        Object.assign(initialSpec, next);
        syncScene(initialSpec);
        uiApi?.refreshTransport();
      },
      onEnterStudio: opts => leaveLandingToStudio(opts),
      onPreviewSampleGift: () => {
        const next = createSpecFromPreset('seoul-frosted');
        const starter = LETTER_STARTERS[0];
        next.letter = {
          ...next.letter,
          enabled: true,
          template: 'burgundy-cherries',
          to: initialSpec.letter?.to || starter.to,
          body: initialSpec.letter?.body || starter.body,
          from: initialSpec.letter?.from || starter.from,
          monogram: initialSpec.letter?.monogram || 'A & S',
        };
        Object.assign(initialSpec, next);
        syncScene(initialSpec);
        enterRecipientPreview(true);
      },
    });
    landingBaseline = JSON.stringify(initialSpec);
    window.addEventListener('scroll', syncLandingScrollFade, { passive: true });
    syncLandingScrollFade();
  } else {
    showStageHint();
  }
}

document.body.classList.remove('is-booting');
if (shortGiftFailed) showToast("Couldn't open that gift link · check it was copied in full");

window.addEventListener('resize', () => {
  syncLandingScrollFade();
  if (initialSpec.style === 'point-line') {
    const nextLod = currentLod();
    if (nextLod !== activeLod) syncScene(initialSpec);
    else pointRenderer?.resize();
  } else {
    threeRenderer?.resize();
    if (initialSpec.style === 'ascii') asciiRenderer?.resize();
  }
});

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!viewport.state.paused) t += dt;
  const view = viewport.step(dt, t);

  const narrow = window.innerWidth < 720;
  const letterOpen = document.body.classList.contains('letter-open');
  const dockOpenDesktop = !isGiftMode && !previewGift && !isLanding && !letterOpen && !narrow && document.body.classList.contains('dock-open');

  let xOffTarget = 0;
  let yOffTarget = 0;
  if (isLanding) {
    xOffTarget = narrow ? 0 : 0.34;
    yOffTarget = narrow ? -0.46 : 0;
  } else if (letterOpen) {
    xOffTarget = narrow ? 0 : -0.48;
    yOffTarget = narrow ? 0.50 : 0;
  } else if (dockOpenDesktop) {
    xOffTarget = 312 / Math.max(720, window.innerWidth);
  }

  xOff += (xOffTarget - xOff) * 0.14;
  yOff += (yOffTarget - yOff) * 0.14;
  view.xOff = xOff;
  view.yOff = yOff;

  renderCurrentRenderer(view);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
