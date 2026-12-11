import {
  SPECIES, LAYOUTS, LETTER_STARTERS, createSpecFromPreset, decodeHashStateAsync, encodeGiftHashAsync, loadDraft,
} from './core/spec.js';
import {
  keepStudioHash, loadSentGifts, removeSentGift, saveSentGift, scheduleDraftSave,
} from './core/draft.js';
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
// Replaced by scripts/build.mjs with the CF_TURNSTILE_SITE_KEY build variable, so the
// key ships in dist/ but never lives in this repository. Local builds keep the placeholder
// and skip Turnstile; the app then copies long gift links.
const TURNSTILE_SITE_KEY = '__TURNSTILE_SITE_KEY__';
const TURNSTILE_MAX_AGE_MS = 240_000;
let shortGiftFailed = false;
let giftExpiry = '1y';
let lastShared = null;
let tsScriptPromise = null;
let tsWidgetId = null;
let tsHost = null;
let tsBox = null;
let tsCachedToken = null;
let tsCachedAt = 0;
let tsInteractive = false;
let tsWaiter = null;

async function fetchWithTimeout(url, options = {}, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal, credentials: 'same-origin' });
  } finally {
    clearTimeout(timer);
  }
}

function loadTurnstileApi() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (tsScriptPromise) return tsScriptPromise;
  tsScriptPromise = new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve(window.turnstile || null);
    s.onerror = () => resolve(null);
    document.head.append(s);
  });
  return tsScriptPromise;
}

function setTurnstileInteractive(on) {
  tsInteractive = on;
  tsHost?.classList.toggle('is-interactive', Boolean(on));
}

function ensureTurnstileWidget(ts) {
  if (!tsHost) {
    tsHost = document.createElement('div');
    tsHost.className = 'turnstile-host';
    const lbl = document.createElement('div');
    lbl.className = 'turnstile-lbl';
    lbl.textContent = 'Quick check for short links';
    tsBox = document.createElement('div');
    tsHost.append(lbl, tsBox);
    document.body.append(tsHost);
  }
  if (tsWidgetId == null) {
    tsWidgetId = ts.render(tsBox, {
      sitekey: TURNSTILE_SITE_KEY,
      action: 'gift',
      appearance: 'interaction-only',
      theme: 'dark',
      callback: token => {
        setTurnstileInteractive(false);
        if (tsWaiter) {
          tsWaiter.resolve(token);
        } else {
          tsCachedToken = token;
          tsCachedAt = Date.now();
        }
      },
      'before-interactive-callback': () => {
        setTurnstileInteractive(true);
        tsWaiter?.onInteractive?.();
      },
      'after-interactive-callback': () => setTurnstileInteractive(false),
      'error-callback': () => {
        setTurnstileInteractive(false);
        tsCachedToken = null;
        tsWaiter?.resolve(null);
      },
      'expired-callback': () => {
        tsCachedToken = null;
        if (tsWaiter) tsWaiter.resolve(null);
        else try { ts.reset(tsWidgetId); } catch {}
      },
    });
  }
  return tsWidgetId;
}

function warmupTurnstile() {
  if (TURNSTILE_SITE_KEY.startsWith('__') || tsWidgetId != null) return;
  loadTurnstileApi().then(ts => {
    if (ts && !isLanding && !isGiftMode) ensureTurnstileWidget(ts);
  });
}

async function getTurnstileToken() {
  if (TURNSTILE_SITE_KEY.startsWith('__')) return null;
  if (tsCachedToken && Date.now() - tsCachedAt < TURNSTILE_MAX_AGE_MS) {
    const tok = tsCachedToken;
    tsCachedToken = null;
    if (window.turnstile && tsWidgetId != null) {
      setTimeout(() => { try { window.turnstile.reset(tsWidgetId); } catch {} }, 50);
    }
    return tok;
  }
  const ts = await Promise.race([
    loadTurnstileApi(),
    new Promise(r => setTimeout(() => r(null), 5000)),
  ]);
  if (!ts) return null;
  ensureTurnstileWidget(ts);
  if (tsInteractive) showToast('Complete the quick check to create a short link');

  return new Promise(resolve => {
    let timer = 0;
    const finish = tok => {
      clearTimeout(timer);
      if (tsWaiter?.resolve === finish) tsWaiter = null;
      if (tok) {
        setTimeout(() => { try { ts.reset(tsWidgetId); } catch {} }, 50);
      }
      resolve(tok || null);
    };
    const armTimer = ms => {
      clearTimeout(timer);
      timer = setTimeout(() => finish(null), ms);
    };
    tsWaiter = {
      resolve: finish,
      onInteractive: () => {
        armTimer(45_000);
        showToast('Complete the quick check to create a short link');
      },
    };
    armTimer(tsInteractive ? 45_000 : 18_000);
  });
}

function giftLabelFor(spec) {
  const to = spec.letter?.enabled && spec.letter?.to?.trim();
  if (to) return `To ${to.slice(0, 22)}`;
  return LAYOUTS[spec.layout]?.name || 'Custom Bouquet';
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

/** Saves the gift on the Worker and returns its short URL, or null if unavailable. */
async function createShortGiftUrl(hash, spec) {
  if (!hash.startsWith('#g2=')) return null;
  if (lastShared && lastShared.hash === hash && lastShared.expiry === giftExpiry) {
    return `${location.origin}/g/${lastShared.id}`;
  }
  try {
    const turnstile = await getTurnstileToken();
    const res = await fetchWithTimeout('/api/gift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      body: JSON.stringify({ gift: hash.slice(1), expiry: giftExpiry, turnstile }),
    }, 8000);
    if (!res.ok) return null;
    const { id, editToken, expiresAt } = await res.json();
    if (typeof id !== 'string' || !GIFT_ID.test(id)) return null;
    if (typeof editToken === 'string' && editToken) {
      saveSentGift({
        id,
        editToken,
        createdAt: Math.floor(Date.now() / 1000),
        expiresAt: expiresAt ?? null,
        expiry: giftExpiry,
        label: giftLabelFor(spec),
      });
      uiApi?.refreshSentGifts?.();
    }
    lastShared = { hash, expiry: giftExpiry, id };
    return `${location.origin}/g/${id}`;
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

let giftCornerEl = null;
let giftCornerAbort = null;

function syncGiftSidebar() {
  const bTurn = document.getElementById('btnGiftTurn');
  if (bTurn) bTurn.classList.toggle('is-active', viewport.state.autoSpin);
  const bPause = document.getElementById('btnGiftPause');
  if (bPause) {
    const p = viewport.state.paused;
    bPause.classList.toggle('is-active', p);
    const lbl = bPause.querySelector('.pill-lbl');
    if (lbl) lbl.textContent = p ? 'Play' : 'Pause';
  }
}

function unmountGiftSidebar() {
  giftCornerAbort?.abort();
  giftCornerAbort = null;
  giftCornerEl?.remove();
  giftCornerEl = null;
}

function mountGiftSidebar() {
  unmountGiftSidebar();
  giftCornerAbort = new AbortController();
  const { signal } = giftCornerAbort;

  const wrap = document.createElement('div');
  wrap.className = 'gift-corner';
  wrap.setAttribute('data-ui', '');

  const toggle = document.createElement('button');
  toggle.id = 'btnGiftMenu';
  toggle.type = 'button';
  toggle.className = 'gift-menu-btn';
  toggle.setAttribute('aria-label', 'Bouquet controls');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.title = 'Controls';
  toggle.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 6h13M3.5 10h13M3.5 14h13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  const panel = document.createElement('div');
  panel.className = 'gift-sidebar';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'Bouquet controls');

  const mk = (id, text, cls, fn, key = '') => {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.className = `pill-btn gift-side-btn${cls ? ` ${cls}` : ''}`;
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

  panel.append(
    mk('btnGiftTurn', 'Turn', `is-toggle${viewport.state.autoSpin ? ' is-active' : ''}`, toggleGiftTurn, 'A'),
    mk('btnGiftPause', viewport.state.paused ? 'Play' : 'Pause', viewport.state.paused ? 'is-active' : '', toggleGiftPause, 'Space'),
    mk('btnGiftReset', 'Reset', '', () => viewport.reset(), 'R'),
    mk('btnGiftPng', 'Copy PNG', '', copyPng, 'C'),
  );

  const setOpen = open => {
    wrap.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', e => {
    e.stopPropagation();
    setOpen(!wrap.classList.contains('is-open'));
  });
  document.addEventListener('pointerdown', e => {
    if (giftCornerEl === wrap && wrap.classList.contains('is-open') && !wrap.contains(e.target)) {
      setOpen(false);
    }
  }, { signal });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && giftCornerEl === wrap && wrap.classList.contains('is-open')) {
      setOpen(false);
    }
  }, { signal });

  wrap.append(toggle, panel);
  document.body.append(wrap);
  giftCornerEl = wrap;
  syncGiftSidebar();
}

function toggleGiftTurn() {
  viewport.toggleAutoSpin();
  syncGiftSidebar();
}

function toggleGiftPause() {
  viewport.togglePaused();
  syncGiftSidebar();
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
  warmupTurnstile();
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
    onToggleOpen: opened => {
      if (!isGiftMode && !previewGift) {
        if (opened) mountGiftSidebar();
        else unmountGiftSidebar();
      }
      uiApi?.refreshTransport?.();
    },
    onExportPoster: exportPoster,
    onToast: showToast,
  });
}

mountLetterOverlay(isGiftMode);

if (isGiftMode) {
  landingEl?.remove();
  document.body.classList.add('mode-gift', 'dock-hidden');
  document.getElementById('dock')?.remove();
  document.querySelector('.transport')?.remove();
  mountGiftSidebar();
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
    } else if (k === 'c' && !e.ctrlKey && !e.metaKey) {
      copyPng();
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
    letterOverlay?.close();
    previewGift = true;
    document.body.classList.remove('dock-open');
    document.body.classList.add('mode-gift', 'is-preview', 'dock-hidden');
    mountLetterOverlay(true);
    mountGiftSidebar();
    giftBannerEl.replaceChildren();
    const msg = document.createElement('span');
    msg.className = 'gift-banner-msg';
    const dot = document.createElement('span');
    dot.className = 'gift-banner-dot';
    dot.setAttribute('aria-hidden', 'true');
    const strong = document.createElement('strong');
    strong.textContent = 'Preview';
    const sub = document.createElement('span');
    sub.className = 'gift-banner-sub';
    sub.textContent = 'This is what your recipient sees';
    msg.append(dot, strong, sub);
    const ex = document.createElement('button');
    ex.type = 'button';
    ex.className = 'pill-btn is-primary';
    ex.textContent = 'Back to studio';
    ex.addEventListener('click', () => {
      previewGift = false;
      letterOverlay?.close();
      unmountGiftSidebar();
      document.body.classList.remove('mode-gift', 'is-preview', 'letter-open');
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
      let resolvedShortUrl = null;
      const urlPromise = hashPromise.then(async hash => {
        const shortUrl = await createShortGiftUrl(hash, initialSpec);
        if (shortUrl) resolvedShortUrl = shortUrl;
        return shortUrl || `${location.origin}/${hash}`;
      });
      try {
        const url = await copyTextAsync(urlPromise);
        showToast(url.includes('#') ? 'Copied the long gift link · short links are unavailable right now' : 'Gift link copied · paste it anywhere to send');
        return url.length;
      } catch {
        if (resolvedShortUrl) {
          showToast('Short link ready · click Copy gift link once more');
          return resolvedShortUrl.length;
        }
        const hash = await hashPromise;
        location.hash = hash;
        showToast('Gift link is in the address bar · copy it to send');
        return location.href.length;
      }
    },
    getExpiry: () => giftExpiry,
    setExpiry: next => { giftExpiry = next; },
    getSentGifts: loadSentGifts,
    onCopySentGift: async id => {
      const url = `${location.origin}/g/${id}`;
      try {
        await copyTextAsync(Promise.resolve(url));
        showToast('Gift link copied');
      } catch {
        showToast(url);
      }
    },
    onUpdateSentGift: async id => {
      const entry = loadSentGifts().find(g => g.id === id);
      if (!entry) return false;
      const hashPromise = encodeGiftHashAsync(initialSpec);
      const urlPromise = hashPromise.then(async hash => {
        const res = await fetchWithTimeout(`/api/gift/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json;charset=UTF-8',
            Authorization: `Bearer ${entry.editToken}`,
          },
          body: JSON.stringify({ gift: hash.slice(1), expiry: giftExpiry }),
        }, 8000);
        if (res.status === 404) {
          removeSentGift(id);
          uiApi?.refreshSentGifts?.();
          throw new Error('not-found');
        }
        if (!res.ok) throw new Error('update-failed');
        const data = await res.json();
        saveSentGift({ ...entry, expiresAt: data.expiresAt ?? null, expiry: giftExpiry, label: giftLabelFor(initialSpec) });
        lastShared = { hash, expiry: giftExpiry, id };
        uiApi?.refreshSentGifts?.();
        return `${location.origin}/g/${id}`;
      });
      try {
        await copyTextAsync(urlPromise);
        showToast('Updated gift link and copied');
        return true;
      } catch (err) {
        showToast(err?.message === 'not-found' ? 'That gift expired or was removed' : 'Could not update that gift right now');
        return false;
      }
    },
    onDeleteSentGift: async id => {
      const entry = loadSentGifts().find(g => g.id === id);
      if (!entry) return false;
      try {
        const res = await fetchWithTimeout(`/api/gift/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${entry.editToken}` },
        }, 8000);
        if (!res.ok && res.status !== 404) {
          showToast('Could not delete that gift right now');
          return false;
        }
        removeSentGift(id);
        if (lastShared?.id === id) lastShared = null;
        uiApi?.refreshSentGifts?.();
        showToast('Gift link deleted');
        return true;
      } catch {
        showToast('Could not delete that gift right now');
        return false;
      }
    },
    onExportPoster: exportPoster,
    onPreviewGift: () => enterRecipientPreview(false),
    onOpenLetter: composerMode => letterOverlay?.open(composerMode),
    onRefreshLetter: () => {
      letterOverlay?.refresh();
      syncPhotoFrame();
    },
    onSyncGiftControls: syncGiftSidebar,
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
    warmupTurnstile();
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
