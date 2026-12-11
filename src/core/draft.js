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
