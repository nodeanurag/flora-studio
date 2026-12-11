import { saveDraft, STUDIO_HASH } from './spec.js';

let timer = 0;
let pending = null;

export function flushDraftSave() {
  clearTimeout(timer);
  if (!pending) return;
  saveDraft(pending);
  pending = null;
}

/** Keeps the address bar on #studio so a copied URL never exposes an editable bouquet. */
export function keepStudioHash() {
  if (location.hash === STUDIO_HASH) return;
  try { history.replaceState(null, '', STUDIO_HASH); } catch {}
}

export function scheduleDraftSave(spec) {
  pending = spec;
  keepStudioHash();
  clearTimeout(timer);
  timer = setTimeout(flushDraftSave, 300);
}

window.addEventListener('pagehide', flushDraftSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushDraftSave();
});

const SENT_KEY = 'flora-studio:sent:v1';
const SENT_MAX = 20;

/** Reads saved { id, editToken, createdAt, expiresAt, label } records for sent gifts. */
export function loadSentGifts() {
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    const now = Math.floor(Date.now() / 1000);
    return raw
      .filter(g => g && typeof g.id === 'string' && typeof g.editToken === 'string'
        && (g.expiresAt == null || g.expiresAt > now))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, SENT_MAX);
  } catch {
    return [];
  }
}

export function saveSentGift(entry) {
  if (!entry?.id || !entry?.editToken) return loadSentGifts();
  const next = [entry, ...loadSentGifts().filter(g => g.id !== entry.id)].slice(0, SENT_MAX);
  try { localStorage.setItem(SENT_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function removeSentGift(id) {
  const next = loadSentGifts().filter(g => g.id !== id);
  try { localStorage.setItem(SENT_KEY, JSON.stringify(next)); } catch {}
  return next;
}
